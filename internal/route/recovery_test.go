package route

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func TestStalledPrimaryDoesNotBlockAlternate(t *testing.T) {
	for _, host := range []string{"github.com", "api.github.com"} {
		t.Run(host, func(t *testing.T) {
			t.Parallel()
			r := New("direct", 0, true)
			stale := netip.MustParseAddr("20.205.243.168")
			extra := r.backups(host, []netip.Addr{stale}, 2)
			if len(extra) < 2 {
				t.Skip("temporary DNS snapshot expired")
			}
			release := make(chan struct{})
			r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return []netip.Addr{stale}, nil }
			r.retry = func(context.Context, string, bool) ([]netip.Addr, error) {
				t.Error("full retry on working standby")
				return nil, nil
			}
			r.probe = func(ctx context.Context, name string, addr netip.AddrPort) error {
				if name != host {
					t.Error("wrong certificate name", name)
				}
				switch addr.Addr() {
				case stale:
					select {
					case <-ctx.Done():
					case <-release:
					}
					return &probeError{"TCP", context.DeadlineExceeded}
				case extra[0]:
					return &probeError{"TLS", &tls.CertificateVerificationError{Err: errors.New("untrusted")}}
				case extra[1]:
					return nil
				default:
					t.Error("unknown address", addr)
					return errors.New("unexpected probe")
				}
			}
			r.connect = func(_ context.Context, _, addr string) (net.Conn, error) {
				if addr != netip.AddrPortFrom(extra[1], 443).String() {
					t.Error("untrusted address", addr)
				}
				return pipe(), nil
			}
			ctx, cancel := context.WithTimeout(context.Background(), 2800*time.Millisecond)
			defer cancel()
			start := time.Now()
			c, err := r.Dial(ctx, host)
			close(release)
			if err != nil {
				t.Fatal(err)
			}
			c.Close()
			t.Logf("verified alternate available in %v while primary still stalled", time.Since(start))
			<-r.cache[host].finished
		})
	}
}

func TestFailedChecksUseFreshRoutesImmediately(t *testing.T) {
	const host = "api.github.com"
	r := New("direct", 0, true)
	old := netip.MustParseAddrPort("20.205.243.168:443")
	r.recordOutcomeLocked(host, old, false)
	if len(r.backups(host, []netip.Addr{old.Addr()}, 2)) == 0 {
		t.Skip("temporary DNS snapshot expired")
	}
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return []netip.Addr{old.Addr()}, nil }
	r.probe = func(_ context.Context, _ string, addr netip.AddrPort) error {
		if addr == old {
			t.Error("known failure retried ahead of fresh options")
		}
		return nil
	}
	r.connect = func(_ context.Context, _, addr string) (net.Conn, error) {
		if addr == old.String() {
			t.Error("untrusted address", addr)
		}
		return pipe(), nil
	}
	c, err := r.Dial(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}
	c.Close()
	<-r.cache[host].finished
	if len(r.failureSnapshot("github.com")) > 0 {
		t.Fatal("cross-host penalty")
	}
	r.failures[host][old] = time.Now().Add(-time.Second)
	if len(r.failureSnapshot(host)) != 0 {
		t.Fatal("expired penalty retained")
	}
	for i := 0; i < 100; i++ {
		r.recordOutcomeLocked(host, old, false)
		old = netip.AddrPortFrom(old.Addr().Next(), 443)
	}
	if len(r.failureSnapshot(host)) > 32 {
		t.Fatal("unbounded history")
	}
}

func TestRetryNeverCrossesNetworkOrRepeats(t *testing.T) {
	const host = "github.com"
	a, b := netip.MustParseAddrPort("20.247.166.64:443"), netip.MustParseAddrPort("20.205.243.166:443")
	for _, at := range []string{"before", "during", "unchanged", "received"} {
		t.Run(at, func(t *testing.T) {
			m := Manage("auto", 0, 17891, false)
			defer m.Close()
			var changed atomic.Bool
			m.detect = func() winproxy.State {
				if changed.Load() {
					return winproxy.State{Mode: "blocked", Detail: "proxy change"}
				}
				return winproxy.State{Mode: "direct"}
			}
			r, _ := m.Snapshot()
			r.cache[host] = verifiedEntry(a, b)
			var calls atomic.Int32
			r.connect = func(_ context.Context, _, addr string) (net.Conn, error) {
				if calls.Add(1) == 2 && at == "during" {
					changed.Store(true)
				}
				return endpointConn{pipe(), netip.MustParseAddrPort(addr)}, nil
			}
			conn, err := m.Dial(context.Background(), host)
			if err != nil {
				t.Fatal(err)
			}
			conn.Close()
			first := conn.(*meteredConn)
			if at == "before" {
				changed.Store(true)
			}
			if at == "received" {
				first.observe(download, 1, time.Now())
			}
			alt, err := first.RetryHello(context.Background())
			if at == "unchanged" {
				if err != nil {
					t.Fatal(err)
				}
				alt.Close()
				if alt.(*meteredConn).addr != b || alt.(*meteredConn).CanRetryHello() {
					t.Fatal("wrong replacement")
				}
				if again, err := first.RetryHello(context.Background()); err == nil || again != nil {
					t.Fatal("second retry permitted")
				}
			} else if err == nil || alt != nil {
				t.Fatal("unsafe retry")
			}
			if (at == "before" || at == "received") && calls.Load() != 1 {
				t.Fatal("unexpected dial")
			}
		})
	}
}

func TestDownloadHandshakeFailoverBeforeHTTPOnly(t *testing.T) {
	const host = "api.github.com"
	a, b := netip.MustParseAddrPort("20.205.243.168:443"), netip.MustParseAddrPort("20.27.177.116:443")
	pub, key, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	leaf := &x509.Certificate{SerialNumber: big.NewInt(1), DNSNames: []string{host}, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	der, err := x509.CreateCertificate(rand.Reader, leaf, leaf, pub, key)
	if err != nil {
		t.Fatal(err)
	}
	origin := httptest.NewUnstartedServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { t.Error("no GET expected") }))
	origin.TLS = &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}}}
	origin.StartTLS()
	defer origin.Close()
	certs := x509.NewCertPool()
	certs.AddCert(origin.Certificate())
	for _, test := range []string{"silent", "alert", "bad-cert"} {
		t.Run(test, func(t *testing.T) {
			m := Manage("direct", 0, 0, false)
			defer m.Close()
			r, _ := m.Snapshot()
			r.cache[host] = verifiedEntry(a, b)
			var calls atomic.Int32
			r.connect = func(ctx context.Context, _, addr string) (net.Conn, error) {
				calls.Add(1)
				target := netip.MustParseAddrPort(addr)
				if target == a && test != "bad-cert" {
					c, s := net.Pipe()
					go func() {
						defer s.Close()
						s.SetDeadline(time.Now().Add(2 * time.Second))
						if _, err := s.Read(make([]byte, 32<<10)); err == nil && test == "alert" {
							s.Write([]byte{21, 3, 3, 0, 2, 2, 40})
						}
					}()
					return endpointConn{c, a}, nil
				}
				c, err := (&net.Dialer{}).DialContext(ctx, "tcp", origin.Listener.Addr().String())
				if err != nil {
					return nil, err
				}
				return endpointConn{c, target}, nil
			}
			ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
			defer cancel()
			raw, err := m.Dial(ctx, host)
			if err != nil {
				t.Fatal(err)
			}
			cfg := &tls.Config{ServerName: host, RootCAs: certs, MinVersion: tls.VersionTLS12}
			if test == "bad-cert" {
				cfg.RootCAs = x509.NewCertPool()
			}
			live, err := handshakeDownload(ctx, raw, cfg)
			if test == "silent" {
				if err != nil {
					t.Fatal(err)
				}
				live.Close()
				if calls.Load() != 2 {
					t.Fatal("missing failover")
				}
			} else if err == nil || live != nil || errors.Is(err, io.EOF) || calls.Load() != 1 {
				t.Fatal("ignored alert or certificate", err)
			}
		})
	}
}

func TestConnectRetiresOnlySentButUnanswered(t *testing.T) {
	const host = "github.com"
	addr := netip.MustParseAddrPort("20.247.166.64:443")
	for _, scenario := range []string{"idle", "silent", "reply"} {
		t.Run(scenario, func(t *testing.T) {
			m := Manage("direct", 0, 0, false)
			defer m.Close()
			r, _ := m.Snapshot()
			r.cache[host] = verifiedEntry(addr)
			local, peer := net.Pipe()
			defer peer.Close()
			r.connect = func(context.Context, string, string) (net.Conn, error) { return endpointConn{local, addr}, nil }
			conn, err := m.Dial(WithUpload(context.Background()), host)
			if err != nil {
				t.Fatal(err)
			}
			defer conn.Close()
			conn.SetDeadline(time.Now().Add(2 * time.Second))
			if conn.(*meteredConn).CanRetryHello() {
				t.Fatal("single system-only candidate should retain client timeout")
			}
			go func() {
				defer peer.Close()
				if scenario != "idle" {
					io.CopyN(io.Discard, peer, 3)
				}
				if scenario == "reply" {
					peer.Write([]byte{21})
				}
			}()
			if scenario != "idle" {
				if _, err := conn.Write([]byte{1, 2, 3}); err != nil {
					t.Fatal(err)
				}
			}
			if _, err := io.ReadAll(conn); err != nil {
				t.Fatal(err)
			}
			if _, ok := r.cache[host].results[addr]; ok == (scenario == "silent") {
				t.Fatal("unexpected eviction", scenario)
			}
		})
	}
}
