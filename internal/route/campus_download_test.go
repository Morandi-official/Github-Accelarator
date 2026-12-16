// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func TestCampusDownloadFollowsProxyWithoutLocalDNS(t *testing.T) {
	m := ManageCampusDownload()
	defer m.Close()
	if m.campus == nil {
		t.Fatal("missing desktop lookup")
	}
	var lookups atomic.Int32
	m.campus = func(context.Context, string, bool) []Candidate { lookups.Add(1); return nil }
	state := winproxy.State{Mode: "direct"}
	m.detect = func() winproxy.State { return state }
	initial, _ := m.Snapshot()
	if !initial.campus || !initial.doh {
		t.Fatal("direct download missing campus resolver")
	}
	state = winproxy.State{Mode: "flclash", Port: fakeMixedPort(t, "proxy")}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	conn, err := m.Dial(ctx, "github.com")
	if err != nil {
		t.Fatal(err)
	}
	conn.Close()
	if initial.lifetime.Err() == nil {
		t.Fatal("stale route retained")
	}
	for _, mode := range []string{"flclash", "tun", "blocked"} {
		state.Mode = mode
		if r, _ := m.Snapshot(); r.campus || r.doh {
			t.Fatalf("local discovery active in %s mode", mode)
		}
	}
	if lookups.Load() != 0 {
		t.Fatal("proxy performed local discovery")
	}
	state = winproxy.State{Mode: "direct"}
	if r, _ := m.Snapshot(); !r.campus || r == initial {
		t.Fatal("lost campus lookup on proxy exit")
	}
	cli := Manage("direct", 0, 0, true)
	defer cli.Close()
	if r, _ := cli.Snapshot(); r.campus {
		t.Fatal("changed CLI lookup")
	}
}

func TestCampusDownloadSharesLookupAcrossRangeWorkers(t *testing.T) {
	const host = "release-assets.githubusercontent.com"
	target := netip.MustParseAddrPort("185.199.109.133:443")
	m := ManageCampusDownload()
	defer m.Close()
	m.detect = func() winproxy.State { return winproxy.State{Mode: "direct"} }
	var dns, probes, sockets atomic.Int32
	m.campus = func(_ context.Context, h string, _ bool) []Candidate {
		dns.Add(1)
		if h != host {
			t.Errorf("unexpected host %s", h)
		}
		return []Candidate{
			{netip.MustParseAddr("127.0.0.73"), "本机"},
			{target.Addr(), "系统 DNS"},
			{target.Addr(), "内置"},
		}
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
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	var wg sync.WaitGroup
	for range 4 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			conn, err := m.Dial(WithBulk(ctx), host)
			if err != nil {
				t.Error(err)
				return
			}
			conn.Close()
		}()
	}
	wg.Wait()
	select {
	case <-r.selection(host, nil).finished:
	case <-ctx.Done():
		t.Fatal("lookup did not finish")
	}
	if dns.Load() != 1 || probes.Load() != 1 || sockets.Load() != 4 {
		t.Fatalf("queries=%d probes=%d transfers=%d", dns.Load(), probes.Load(), sockets.Load())
	}
}

func TestCampusDownloadRetryPreservesFamilyAndTLS(t *testing.T) {
	for _, dual := range []bool{false, true} {
		r := New("direct", 0, true)
		a := netip.MustParseAddr("20.205.243.166")
		b := netip.MustParseAddr("2606:50c0:8001::154")
		var calls atomic.Int32
		r.useCampus(dual, func(_ context.Context, host string, ipv6 bool) []Candidate {
			if ipv6 != dual || host != "github.com" {
				t.Error("wrong network")
			}
			calls.Add(1)
			return []Candidate{{a, "系统 DNS"}, {b, "AliDNS"}}
		})
		r.probe = func(_ context.Context, _ string, addr netip.AddrPort) error {
			if addr.Addr() != a && (!dual || addr.Addr() != b) {
				t.Errorf("unexpected probe %s", addr)
			}
			return errors.New("TLS failed")
		}
		r.connect = func(context.Context, string, string) (net.Conn, error) {
			t.Error("unverified peer used")
			return nil, errors.New("unexpected dial")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		if conn, err := r.Dial(WithBulk(ctx), "github.com"); conn != nil || err == nil {
			t.Fatal("unverified transfer")
		}
		cancel()
		if calls.Load() != 2 {
			t.Fatalf("expected campus lookup on both passes, got %d", calls.Load())
		}
	}
}
