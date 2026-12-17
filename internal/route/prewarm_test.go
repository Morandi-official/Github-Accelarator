// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"net"
	"net/netip"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Prewarm must start discovery for the attachment host immediately so the
// later redirect does not pay DNS and certificate probing after the API
// metadata requests finish. It must not block the caller and the next Dial
// must reuse the same discovery.
func TestPrewarmStartsDiscoveryBeforeFirstDial(t *testing.T) {
	const host = "release-assets.githubusercontent.com"
	target := netip.MustParseAddrPort("185.199.109.133:443")
	m := ManageCampusDownload()
	defer m.Close()
	m.detect = func() winproxy.State { return winproxy.State{Mode: "direct"} }
	var dns, probes, sockets atomic.Int32
	started := make(chan struct{})
	gate := make(chan struct{})
	m.campus = func(_ context.Context, h string, _ bool) []Candidate {
		dns.Add(1)
		close(started)
		if h != host {
			t.Errorf("unexpected lookup %s", h)
		}
		<-gate
		return []Candidate{{target.Addr(), "AliDNS"}}
	}
	r, _ := m.Snapshot()
	r.probe = func(_ context.Context, h string, a netip.AddrPort) error {
		if h != host || a != target {
			t.Errorf("unexpected probe %s %s", h, a)
		}
		probes.Add(1)
		return nil
	}
	r.connect = func(_ context.Context, _, address string) (net.Conn, error) {
		sockets.Add(1)
		if address != target.String() {
			t.Errorf("unexpected dial %s", address)
		}
		return endpointConn{pipe(), target}, nil
	}
	m.Prewarm(host)
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("prewarm did not start lookup")
	}
	e := r.selection(host, nil)
	select {
	case <-e.ready:
		t.Fatal("prewarm waited for discovery")
	default:
	}
	if dns.Load() != 1 {
		t.Fatalf("prewarm lookups=%d", dns.Load())
	}
	close(gate)
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	select {
	case <-e.finished:
	case <-ctx.Done():
		t.Fatal("prewarm discovery did not finish")
	}
	if probes.Load() != 1 {
		t.Fatalf("prewarm probes=%d", probes.Load())
	}
	conn, err := m.Dial(WithBulk(ctx), host)
	if err != nil {
		t.Fatal(err)
	}
	conn.Close()
	if dns.Load() != 1 || probes.Load() != 1 || sockets.Load() != 1 {
		t.Fatalf("dial repeated discovery: queries=%d probes=%d transfers=%d", dns.Load(), probes.Load(), sockets.Load())
	}
}

func TestPrewarmSkipsProxyModesAndUnknownHosts(t *testing.T) {
	const host = "release-assets.githubusercontent.com"
	m := ManageCampusDownload()
	defer m.Close()
	m.detect = func() winproxy.State {
		return winproxy.State{Mode: "flclash", Port: fakeMixedPort(t, "proxy")}
	}
	var lookups atomic.Int32
	m.campus = func(context.Context, string, bool) []Candidate {
		lookups.Add(1)
		return nil
	}
	m.Prewarm(host)
	r, _ := m.Snapshot()
	r.mu.Lock()
	_, cached := r.cache[host]
	r.mu.Unlock()
	if cached || lookups.Load() != 0 {
		t.Fatal("proxy mode started direct discovery")
	}
	r.mu.Lock()
	r.cache = map[string]*entry{}
	r.mu.Unlock()
	r.Prewarm("example.com")
	r.mu.Lock()
	_, cached = r.cache["example.com"]
	r.mu.Unlock()
	if cached || lookups.Load() != 0 {
		t.Fatal("prewarm accepted an unlisted host")
	}
}
