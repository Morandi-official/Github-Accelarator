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
	// Keep the exact probe count independent of expiring DNS snapshots.
	const target = "gist.github.com"
	a, b := netip.MustParseAddr("140.82.112.3"), netip.MustParseAddr("140.82.112.4")
	r := New("direct", 0, true)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		return []netip.Addr{a}, nil
	}
	var retries atomic.Int32
	r.retry = func(_ context.Context, host string, doh bool) ([]netip.Addr, error) {
		if host != target || !doh {
			t.Error(host, doh)
		}
		retries.Add(1)
		return []netip.Addr{b, b, netip.MustParseAddr("10.0.0.1")}, nil
	}
	var attempts atomic.Int32
	r.probe = func(ctx context.Context, host string, addr netip.AddrPort) error {
		deadline, ok := ctx.Deadline()
		if !ok || host != target || addr.Port() != 443 {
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
	c, err := r.Dial(context.Background(), target)
	if err != nil {
		t.Fatal(err)
	}
	c.Close()
	<-r.cache[target].finished
	if retries.Load() != 1 || attempts.Load() != 3 {
		t.Fatal(retries.Load(), attempts.Load())
	}
}

func TestSystemOnlyAndNegativeCache(t *testing.T) {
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
	entry := r.cache[host]
	if entry.attempted != 1 || n.Load() != 2 || entry.detail != "TCP 超时 1 次 · TLS 中断 1 次" {
		t.Fatal(entry.detail, entry.attempted, n.Load())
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
	_, err := r.Dial(context.Background(), "github.com")
	if err == nil || !strings.Contains(err.Error(), "证书") || r.cache["github.com"].detail != "证书验证失败 2 次" {
		t.Fatal(err, r.cache["github.com"].detail)
	}
	if failureKind(&probeError{"TCP", context.DeadlineExceeded}) != "TCP 超时" || failureKind(&probeError{"TLS", io.EOF}) != "TLS 中断" {
		t.Fatal("missing failure attribution")
	}
}

func TestScopedExpiringFallback(t *testing.T) {
	now := time.Date(2026, 12, 14, 0, 0, 0, 0, time.UTC)
	for host, count := range map[string]int{
		"github.com": 6, "api.github.com": 5,
		"raw.githubusercontent.com": 8, "release-assets.githubusercontent.com": 4,
		"gist.github.com": 0, "example.org": 0, "github.com.example.org": 0,
	} {
		ips := bootstrap(host, now)
		if len(ips) != count || !slices.Equal(candidates(ips), ips) {
			t.Errorf("unexpected, duplicate or non-public candidates for %s: %v", host, ips)
		}
		if len(bootstrap(host, now.AddDate(0, 3, 0))) != 0 || len(bootstrap(host, now.AddDate(0, 0, -2))) != 0 {
			t.Errorf("out-of-date candidates for %s", host)
		}
	}
	// A campus resolver may return only one address for each host.
	// Keep independent alternatives even when that answer is repeated.
	web, api := bootstrap("github.com", now), bootstrap("api.github.com", now)
	for _, addr := range web {
		if slices.Contains(api, addr) {
			t.Errorf("web and API responses conflated: %s", addr)
		}
	}
	only := netip.MustParseAddr("20.205.243.168")
	if got := candidates([]netip.Addr{only, only}, api); len(got) < 3 || got[0] != only || got[1] == only {
		t.Errorf("missing API alternatives: %v", got)
	}
	a := netip.MustParseAddr("185.199.108.133")
	b := netip.MustParseAddr("185.199.109.133")
	got := candidates([]netip.Addr{a, netip.MustParseAddr("::ffff:185.199.108.133")}, []netip.Addr{b, netip.MustParseAddr("127.0.0.1")})
	if !slices.Equal(got, []netip.Addr{a, b}) {
		t.Fatal(got)
	}
}
