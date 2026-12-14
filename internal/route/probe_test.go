package route

import (
	"context"
	"crypto/tls"
	"errors"
	"io"
	"net"
	"net/netip"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestRetryVerifiedOnly(t *testing.T) {
	a, b := netip.MustParseAddr("140.82.112.3"), netip.MustParseAddr("140.82.112.4")
	r := New("direct", 0, true)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		return []netip.Addr{a}, nil
	}
	var retries atomic.Int32
	r.retry = func(_ context.Context, host string, doh bool) ([]netip.Addr, error) {
		if host != "github.com" || !doh {
			t.Error(host, doh)
		}
		retries.Add(1)
		return []netip.Addr{b, b, netip.MustParseAddr("10.0.0.1")}, nil
	}
	var attempts atomic.Int32
	r.probe = func(ctx context.Context, host string, addr netip.AddrPort) error {
		deadline, ok := ctx.Deadline()
		if !ok || host != "github.com" || addr.Port() != 443 {
			t.Error(host, addr)
		}
		if attempts.Add(1) == 1 {
			if time.Until(deadline) > 4*time.Second || addr.Addr() != a {
				t.Error("unexpected first pass", addr)
			}
		} else if time.Until(deadline) < 5*time.Second {
			t.Error("missing extended retry")
		}
		if addr.Addr() == b {
			return nil
		}
		return &probeError{"TCP", context.DeadlineExceeded}
	}
	r.connect = func(_ context.Context, _, addr string) (net.Conn, error) {
		if addr != netip.AddrPortFrom(b, 443).String() {
			t.Error("unverified address", addr)
		}
		return pipe(), nil
	}
	c, err := r.Dial(context.Background(), "github.com")
	if err != nil {
		t.Fatal(err)
	}
	c.Close()
	<-r.cache["github.com"].finished
	if retries.Load() != 1 || attempts.Load() != 3 {
		t.Fatal(retries.Load(), attempts.Load())
	}
}

func TestSystemOnlyAndImmediateRecheck(t *testing.T) {
	r := New("direct", 0, false)
	a := netip.MustParseAddr("185.199.108.133")
	var lookups atomic.Int32
	r.lookup = func(_ context.Context, _ string, doh bool) ([]netip.Addr, error) {
		if doh {
			t.Error("DoH enabled")
		}
		lookups.Add(1)
		return []netip.Addr{a}, nil
	}
	r.retry = func(context.Context, string, bool) ([]netip.Addr, error) {
		t.Error("unexpected supplemental lookup")
		return nil, nil
	}
	var n atomic.Int32
	r.probe = func(_ context.Context, _ string, addr netip.AddrPort) error {
		if addr.Addr() != a {
			t.Error("unexpected fallback", addr)
		}
		if n.Add(1) == 1 {
			return &probeError{"TCP", context.DeadlineExceeded}
		}
		return &probeError{"TLS", io.ErrUnexpectedEOF}
	}
	host := "raw.githubusercontent.com"
	for i := range 2 {
		if _, err := r.Dial(context.Background(), host); err == nil {
			t.Fatal("accepted failed probe", i)
		}
	}
	if lookups.Load() != 1 {
		t.Fatal("negative cache not used")
	}
	report := Report{start: time.Now()}
	if _, err := r.dial(context.Background(), host, &report); err == nil || lookups.Load() != 2 || n.Load() != 4 || report.Attempted != 1 || report.Detail != "TLS 中断 2 次" {
		t.Fatal(err, report, lookups.Load(), n.Load())
	}
}

func TestCertificateAndNetworkDetails(t *testing.T) {
	r := New("direct", 0, false)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("140.82.112.4")}, nil
	}
	r.probe = func(context.Context, string, netip.AddrPort) error {
		return &probeError{"TLS", &tls.CertificateVerificationError{Err: errors.New("untrusted")}}
	}
	res := Report{start: time.Now()}
	if _, err := r.dial(context.Background(), "github.com", &res); err == nil || !strings.Contains(err.Error(), "证书") || res.Detail != "证书验证失败 2 次" {
		t.Fatal(err, res)
	}
	if failureKind(&probeError{"TCP", context.DeadlineExceeded}) != "TCP 超时" || failureKind(&probeError{"TLS", io.EOF}) != "TLS 中断" {
		t.Fatal("missing failure attribution")
	}
}

func TestScopedExpiringFallback(t *testing.T) {
	now := time.Date(2026, 12, 14, 0, 0, 0, 0, time.UTC)
	raw, release := "raw.githubusercontent.com", "release-assets.githubusercontent.com"
	if len(bootstrap(raw, now)) != 8 || len(bootstrap(release, now)) != 4 || len(bootstrap("github.com", now)) != 0 || len(bootstrap(raw, now.AddDate(0, 3, 0))) != 0 || len(bootstrap(raw, now.AddDate(0, 0, -2))) != 0 {
		t.Fatal("fallback scope or expiry")
	}
	a := netip.MustParseAddr("185.199.108.133")
	b := netip.MustParseAddr("185.199.109.133")
	got := candidates([]netip.Addr{a, netip.MustParseAddr("::ffff:185.199.108.133")}, []netip.Addr{b, netip.MustParseAddr("127.0.0.1")})
	if !slices.Equal(got, []netip.Addr{a, b}) {
		t.Fatal(got)
	}
}
