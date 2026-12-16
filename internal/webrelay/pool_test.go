// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net"
	"net/netip"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

type reportEvent struct {
	host    string
	ip      netip.Addr
	elapsed time.Duration
	ok      bool
}

type reports chan reportEvent

func (r reports) record(host string, ip netip.Addr, elapsed time.Duration, ok bool) {
	r <- reportEvent{host, ip, elapsed, ok}
}

func (r reports) check(t *testing.T, host string, ip netip.Addr, ok bool) time.Duration {
	t.Helper()
	select {
	case e := <-r:
		if e.host != host || e.ip != ip || e.ok != ok || e.elapsed < 0 {
			t.Fatalf("unexpected report %+v, want %q %v %v", e, host, ip, ok)
		}
		return e.elapsed
	default:
		t.Fatalf("missing report %q %v %v", host, ip, ok)
	}
	return 0
}

func localPool(t *testing.T, pick func(string) []netip.Addr, events reports, dial dialFunc) (*Server, map[string]string) {
	t.Helper()
	byIP := map[netip.Addr]string{}
	s, err := startPool(context.Background(), pick, events.record, func(_ context.Context, ip netip.Addr) (net.Listener, error) {
		l, err := net.Listen("tcp4", ip.String()+":0")
		if err == nil {
			byIP[ip] = l.Addr().String()
		}
		return l, err
	}, dial)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.Close)
	addrs := map[string]string{}
	for _, name := range tunnel.Hosts() {
		ip := hostfile.RelayAddr(name)
		if byIP[ip] == "" || !ip.IsLoopback() {
			t.Fatalf("missing distinct loopback for %s", name)
		}
		addrs[name] = byIP[ip]
		delete(byIP, ip)
	}
	if len(byIP) != 0 {
		t.Fatal("unrelated bindings")
	}
	return s, addrs
}

func TestPoolRejectsUnknownHostsAndNonPublicTargets(t *testing.T) {
	if s, err := StartPool(context.Background(), nil, nil); s != nil || err == nil {
		t.Fatal("missing selection function accepted")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := StartPool(ctx, func(string) []netip.Addr { return nil }, nil); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	events := make(reports, 10)
	var picked, dialed atomic.Int32
	s, addrs := localPool(t, func(host string) []netip.Addr {
		picked.Add(1)
		switch host {
		case "github.com":
			return nil
		case "api.github.com":
			return []netip.Addr{verified[0], netip.MustParseAddr("127.0.0.73")}
		case "github.githubassets.com":
			return []netip.Addr{netip.MustParseAddr("::ffff:10.0.0.3")}
		default:
			return verified
		}
	}, events, func(context.Context, string, string) (net.Conn, error) {
		dialed.Add(1)
		return nil, errors.New("unexpected dial")
	})
	for _, name := range []string{"github.com.org", "other.github.com", "example.org", "github.io", "127.0.0.1", "github.com", "api.github.com", "github.githubassets.com"} {
		addr := addrs[name]
		if addr == "" {
			addr = addrs["github.com"]
		}
		c := connect(t, addr)
		c.Write(helloFor(t, name))
		wantClosed(t, c)
	}
	s.Close()
	if picked.Load() != 3 || dialed.Load() != 0 || len(events) != 0 || s.Count() != 0 {
		t.Fatal("unexpected selection, dial, or event", picked.Load(), dialed.Load(), len(events), s.Count())
	}
}

func replyHello(t *testing.T, remote, client net.Conn) {
	t.Helper()
	reply := []byte{22, 3, 3, 0, 4, 2, 0, 0, 0}
	if _, err := remote.Write(reply); err != nil {
		t.Fatal(err)
	}
	got := make([]byte, len(reply))
	if _, err := io.ReadFull(client, got); err != nil || !bytes.Equal(got, reply) {
		t.Fatal(err, got)
	}
}

func TestPoolSelectionAndHitCountsPerSNI(t *testing.T) {
	out := make(attempts, 4)
	events := make(reports, 4)
	var index atomic.Int32
	s, addrs := localPool(t, func(host string) []netip.Addr {
		return []netip.Addr{verified[index.Load()]}
	}, events, out.dial)
	count := uint64(0)
	for i, name := range append(tunnel.Hosts(), "RAW.GITHUBUSERCONTENT.COM") {
		ip := verified[i%len(verified)].Unmap()
		index.Store(int32(i % len(verified)))
		c := connect(t, addrs[strings.ToLower(name)])
		h := helloFor(t, name)
		c.Write(h)
		if name == "RAW.GITHUBUSERCONTENT.COM" {
			name = "raw.githubusercontent.com"
		}
		before := s.CountHost(name)
		a := out.receive(t, h)
		if a.target != netip.AddrPortFrom(ip, 443).String() {
			t.Fatal("wrong endpoint for", name, a.target)
		}
		replyHello(t, a.remote, c)
		count++
		if s.CountHost(name) != before+1 || s.Count() != count || s.CountHost("other.github.com") != 0 {
			t.Fatal("wrong counter", name, s.CountHost(name), s.Count())
		}
		events.check(t, name, ip, true)
		c.Close()
		a.remote.Close()
	}
	if s.CountHost("raw.githubusercontent.com") != 2 || s.CountHost("github.com") != 1 {
		t.Fatal("cross-domain count")
	}
}

func TestPoolChoosesOneEncryptedStream(t *testing.T) {
	out, events := make(attempts, 4), make(reports, 4)
	s, addrs := localPool(t, func(string) []netip.Addr { return verified }, events, out.dial)
	name := "release-assets.githubusercontent.com"
	c := connect(t, addrs[name])
	hello := helloFor(t, name)
	payload := []byte{23, 3, 3, 0, 4, 10, 20, 30, 40}
	c.Write(append(hello[:len(hello):len(hello)], payload...))
	lost, winner := out.receive(t, hello), out.receive(t, hello)
	replyHello(t, winner.remote, c)
	wantClosed(t, lost.remote)
	events.check(t, name, netip.MustParseAddrPort(winner.target).Addr(), true)
	body := make([]byte, len(payload))
	if _, err := io.ReadFull(winner.remote, body); err != nil || !bytes.Equal(body, payload) {
		t.Fatal(err, body)
	}
	s.Close()
	if len(events) != 0 || s.CountHost(name) != 1 {
		t.Fatal("canceled upstream reported as a failure")
	}
	for len(out) > 0 {
		wantClosed(t, (<-out).remote)
	}
}

func TestPoolShutdownDoesNotPenalizeInFlightDials(t *testing.T) {
	started := make(chan struct{}, 3)
	events := make(reports, 4)
	s, addrs := localPool(t, func(string) []netip.Addr { return verified }, events, func(ctx context.Context, _, _ string) (net.Conn, error) {
		started <- struct{}{}
		<-ctx.Done()
		return nil, ctx.Err()
	})
	c := connect(t, addrs["avatars.githubusercontent.com"])
	c.Write(helloFor(t, "avatars.githubusercontent.com"))
	select {
	case <-started:
	case <-time.After(3 * time.Second):
		t.Fatal("selection did not start")
	}
	s.Close()
	wantClosed(t, c)
	if len(events) != 0 || s.Count() != 0 {
		t.Fatal("penalized clients on shutdown")
	}
}

// Valid names on another listener must be rejected before even asking
// for a route. This catches stale caches and misdirected connections.
func TestPoolRejectsCrossDomainHello(t *testing.T) {
	var picks, dials atomic.Int32
	s, addrs := localPool(t, func(string) []netip.Addr {
		picks.Add(1)
		return verified
	}, make(reports, 4), func(context.Context, string, string) (net.Conn, error) {
		dials.Add(1)
		return nil, errors.New("unexpected dial")
	})
	for _, pair := range [][2]string{
		{"raw.githubusercontent.com", "github.com"},
		{"github.com", "raw.githubusercontent.com"},
		{"api.github.com", "github.com"},
		{"release-assets.githubusercontent.com", "avatars.githubusercontent.com"},
	} {
		c := connect(t, addrs[pair[0]])
		if _, err := c.Write(helloFor(t, pair[1])); err != nil {
			t.Fatal(err)
		}
		wantClosed(t, c)
	}
	s.Close()
	if picks.Load() != 0 || dials.Load() != 0 || s.Count() != 0 {
		t.Fatal("misdirected handshake attempted to select upstream")
	}
}

func TestPoolPartialBindCleanup(t *testing.T) {
	for _, mode := range []string{"bind failure", "cancellation", "normal close"} {
		t.Run(mode, func(t *testing.T) {
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			var bound []string
			busy := errors.New("port occupied")
			bind := func(_ context.Context, ip netip.Addr) (net.Listener, error) {
				if len(bound) == 3 && mode == "bind failure" {
					return nil, busy
				}
				l, err := net.Listen("tcp4", ip.String()+":0")
				if err == nil {
					bound = append(bound, l.Addr().String())
					if mode == "cancellation" && len(bound) == 3 {
						cancel()
					}
				}
				return l, err
			}
			s, err := startPool(ctx, func(string) []netip.Addr { return nil }, nil, bind, nil)
			if s != nil {
				s.Close()
			}
			if mode == "normal close" {
				if s == nil || err != nil || len(bound) != len(tunnel.Hosts()) {
					t.Fatal(err, len(bound))
				}
			} else if s != nil || len(bound) != 3 || mode == "bind failure" && !errors.Is(err, busy) || mode == "cancellation" && !errors.Is(err, context.Canceled) {
				t.Fatal("partial pool published or wrong failure", err, len(bound))
			}
			for _, addr := range bound {
				l, err := net.Listen("tcp4", addr)
				if err != nil {
					t.Fatal("listener leaked", addr, err)
				}
				l.Close()
			}
		})
	}
}

func TestPoolSharesSessionLimitAcrossBindings(t *testing.T) {
	started := make(chan struct{}, maxSessions+1)
	s, addrs := localPool(t, func(string) []netip.Addr { return verified[:1] }, make(reports, maxSessions+1), func(ctx context.Context, _, _ string) (net.Conn, error) {
		started <- struct{}{}
		<-ctx.Done()
		return nil, ctx.Err()
	})
	names := tunnel.Hosts()
	clients := make([]net.Conn, 0, maxSessions)
	for i := range maxSessions {
		name := names[i%len(names)]
		c := connect(t, addrs[name])
		clients = append(clients, c)
		if _, err := c.Write(helloFor(t, name)); err != nil {
			t.Fatal(err)
		}
		select {
		case <-started:
		case <-time.After(3 * time.Second):
			t.Fatal("session did not start")
		}
	}
	extra := connect(t, addrs["raw.githubusercontent.com"])
	wantClosed(t, extra)
	s.Close()
	for _, c := range clients {
		wantClosed(t, c)
	}
}
