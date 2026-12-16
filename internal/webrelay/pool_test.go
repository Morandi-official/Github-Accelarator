// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net"
	"net/netip"
	"sync/atomic"
	"testing"
	"time"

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

func localPool(t *testing.T, pick func(string) []netip.Addr, events reports, dial dialFunc) (*Server, string) {
	t.Helper()
	var addr string
	s, err := startPool(context.Background(), pick, events.record, func(context.Context) (net.Listener, error) {
		l, err := net.Listen("tcp4", "127.0.0.1:0")
		if err == nil {
			addr = l.Addr().String()
		}
		return l, err
	}, dial)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.Close)
	return s, addr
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
	s, addr := localPool(t, func(host string) []netip.Addr {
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
	s, addr := localPool(t, func(host string) []netip.Addr {
		return []netip.Addr{verified[index.Load()]}
	}, events, out.dial)
	count := uint64(0)
	for i, name := range append(tunnel.Hosts(), "RAW.GITHUBUSERCONTENT.COM") {
		ip := verified[i%len(verified)].Unmap()
		index.Store(int32(i % len(verified)))
		c := connect(t, addr)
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
	s, addr := localPool(t, func(string) []netip.Addr { return verified }, events, out.dial)
	c := connect(t, addr)
	name := "release-assets.githubusercontent.com"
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
	s, addr := localPool(t, func(string) []netip.Addr { return verified }, events, func(ctx context.Context, _, _ string) (net.Conn, error) {
		started <- struct{}{}
		<-ctx.Done()
		return nil, ctx.Err()
	})
	c := connect(t, addr)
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
