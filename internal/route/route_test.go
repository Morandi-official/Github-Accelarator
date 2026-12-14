package route

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
)

func pipe() net.Conn {
	a, b := net.Pipe()
	b.Close()
	return a
}

func TestConcurrentColdStartAndFiltering(t *testing.T) {
	r := New("direct", 0, true)
	public := netip.MustParseAddr("140.82.112.4")
	var lookups, count atomic.Int32
	r.lookup = func(ctx context.Context, host string, doh bool) ([]netip.Addr, error) {
		lookups.Add(1)
		if host != "github.com" || !doh {
			t.Error(host, doh)
		}
		return []netip.Addr{public, netip.MustParseAddr("198.18.1.2"), netip.MustParseAddr("::1")}, nil
	}
	last := make(chan struct{})
	r.probe = func(_ context.Context, host string, a netip.AddrPort) error {
		if a.Addr() != public || a.Port() != 443 {
			t.Errorf("probed %s", a)
		}
		if count.Add(1) == 2 {
			close(last)
		}
		return nil
	}
	r.connect = func(ctx context.Context, netw, address string) (net.Conn, error) {
		if address != "140.82.112.4:443" {
			t.Error(address)
		}
		return pipe(), nil
	}
	var wg sync.WaitGroup
	for range 30 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			c, err := r.Dial(context.Background(), "github.com")
			if err != nil {
				t.Error(err)
				return
			}
			c.Close()
		}()
	}
	wg.Wait()
	select {
	case <-last:
	case <-time.After(time.Second):
		t.Fatal("missing background probe")
	}
	if lookups.Load() != 1 || count.Load() != 2 {
		t.Fatal(lookups.Load(), count.Load())
	}
}

func TestRejectUnverified(t *testing.T) {
	r := New("direct", 0, false)
	var total atomic.Int32
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		total.Add(1)
		return []netip.Addr{netip.MustParseAddr("140.82.112.4")}, nil
	}
	r.probe = func(context.Context, string, netip.AddrPort) error { return errors.New("bad certificate") }
	r.connect = func(context.Context, string, string) (net.Conn, error) {
		t.Fatal("dialed an unverified address")
		return nil, nil
	}
	for _, name := range []string{"bad.example", "github.com", "github.com"} {
		if c, err := r.Dial(context.Background(), name); c != nil || err == nil {
			t.Fatal(name)
		}
	}
	if total.Load() != 1 {
		t.Fatal("allowlist or negative cache failure")
	}
}

func TestFallbackAndEviction(t *testing.T) {
	r := New("direct", 0, true)
	a := netip.MustParseAddrPort("140.82.112.3:443")
	b := netip.MustParseAddrPort("140.82.112.4:443")
	e := &entry{expires: time.Now().Add(time.Minute), ready: make(chan struct{}), results: map[netip.AddrPort]rank.Result{
		a: {Endpoint: a, Delay: 90 * time.Millisecond}, b: {Endpoint: b, Loss: 0.5, Delay: time.Millisecond},
	}}
	close(e.ready)
	r.cache["github.com"] = e
	var order []string
	r.connect = func(ctx context.Context, netw, address string) (net.Conn, error) {
		order = append(order, address)
		if address == a.String() {
			return nil, errors.New("connection refused")
		}
		return pipe(), nil
	}
	for range 2 {
		c, err := r.Dial(context.Background(), "github.com")
		if err != nil {
			t.Fatal(err)
		}
		c.Close()
	}
	if len(order) != 3 || order[0] != a.String() || order[1] != b.String() || order[2] != b.String() {
		t.Fatal(order)
	}
}

func TestProxyNeverFallsBack(t *testing.T) {
	p := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(407) }))
	defer p.Close()
	r := New("flclash", p.Listener.Addr().(*net.TCPAddr).Port, true)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		t.Error("DNS leak")
		return nil, errors.New("unexpected lookup")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	for _, report := range r.Check(ctx) {
		if report.Error == "" {
			t.Fatal(report)
		}
	}
	if len(r.cache) != 0 {
		t.Fatal("direct cache populated")
	}
}

func TestTLSRejectsUntrustedCertificates(t *testing.T) {
	server := httptest.NewTLSServer(http.NotFoundHandler())
	defer server.Close()
	c, err := net.Dial("tcp", server.Listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	if handshake(ctx, "github.com", c) == nil {
		t.Fatal("accepted wrong certificate")
	}
}
