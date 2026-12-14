package route

import (
	"context"
	"errors"
	"io"
	"net"
	"net/netip"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
)

// A completed diagnostic may publish a ready entry with no update channel.
func verifiedEntry(addrs ...netip.AddrPort) *entry {
	e := &entry{ready: make(chan struct{}), finished: make(chan struct{}),
		results: make(map[netip.AddrPort]rank.Result), expires: time.Now().Add(time.Minute)}
	for n, addr := range addrs {
		e.results[addr] = rank.Result{Endpoint: addr, Delay: time.Duration(n) * time.Millisecond}
	}
	close(e.ready)
	close(e.finished)
	return e
}

func TestConcurrentTCPFailuresShareRefresh(t *testing.T) {
	const clients = 12
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	r := New("direct", 0, false)
	old := netip.MustParseAddrPort("140.82.112.3:443")
	fresh := netip.MustParseAddrPort("140.82.112.4:443")
	r.cache["github.com"] = verifiedEntry(old)
	var lookups, stale atomic.Int32
	release := make(chan struct{})
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		lookups.Add(1)
		return []netip.Addr{fresh.Addr()}, nil
	}
	r.probe = func(context.Context, string, netip.AddrPort) error { return nil }
	r.connect = func(ctx context.Context, _, addr string) (net.Conn, error) {
		if addr == fresh.String() {
			return pipe(), nil
		}
		if addr != old.String() {
			t.Errorf("unexpected endpoint %s", addr)
		}
		// Make all clients start on the same entry before it goes stale.
		if stale.Add(1) == clients {
			close(release)
		}
		select {
		case <-release:
			return nil, errors.New("old endpoint gone")
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	var wg sync.WaitGroup
	for range clients {
		wg.Add(1)
		go func() {
			defer wg.Done()
			c, err := r.Dial(ctx, "github.com")
			if err != nil {
				t.Error(err)
				return
			}
			c.Close()
		}()
	}
	wg.Wait()
	if lookups.Load() != 1 || stale.Load() != clients {
		t.Fatalf("lookups %d, stale calls %d", lookups.Load(), stale.Load())
	}
}

func TestTCPRefreshOnceAndCoolDown(t *testing.T) {
	r := New("direct", 0, false)
	var lookups, calls atomic.Int32
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		lookups.Add(1)
		return []netip.Addr{netip.MustParseAddr("140.82.112.4")}, nil
	}
	r.probe = func(context.Context, string, netip.AddrPort) error { return nil }
	r.connect = func(context.Context, string, string) (net.Conn, error) {
		calls.Add(1)
		return nil, errors.New("disconnected")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	for range 2 {
		if c, err := r.Dial(ctx, "github.com"); err == nil || c != nil || ctx.Err() != nil {
			t.Fatalf("unexpected result %v %v", c, err)
		}
	}
	if lookups.Load() != 2 || calls.Load() != 2 {
		t.Fatalf("lookups %d, TCP calls %d", lookups.Load(), calls.Load())
	}
}

func TestNewCandidateWinsBeforeLastProbeAndClosesLoser(t *testing.T) {
	r := New("direct", 0, false)
	a := netip.MustParseAddrPort("140.82.112.3:443")
	b := netip.MustParseAddrPort("140.82.112.4:443")
	slow := netip.MustParseAddrPort("140.82.112.5:443")
	started := make(chan struct{})
	gate := make(chan struct{})
	defer close(gate)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		return []netip.Addr{a.Addr(), b.Addr(), slow.Addr()}, nil
	}
	r.probe = func(ctx context.Context, _ string, addr netip.AddrPort) error {
		switch addr {
		case a:
			return nil
		case b:
			select {
			case <-started:
			case <-ctx.Done():
				return ctx.Err()
			}
			// This endpoint appears after the 350 ms head start. The
			// caller must wake up on discovery while the last probe waits.
			select {
			case <-time.After(500 * time.Millisecond):
				return nil
			case <-gate:
				return nil
			case <-ctx.Done():
				return ctx.Err()
			}
		default:
			select {
			case <-gate:
			case <-ctx.Done():
			}
			return errors.New("slow endpoint")
		}
	}
	loser, peer := net.Pipe()
	defer peer.Close()
	winner := pipe()
	r.connect = func(ctx context.Context, _, addr string) (net.Conn, error) {
		if addr == a.String() {
			close(started)
			<-ctx.Done()
			// The dial and cancellation happened concurrently.
			return loser, nil
		}
		if addr != b.String() {
			t.Error(addr)
		}
		return winner, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	start := time.Now()
	c, err := r.Dial(ctx, "github.com")
	if err != nil || c != winner || time.Since(start) < 300*time.Millisecond {
		t.Fatalf("wrong race result: %v, %v", c, err)
	}
	c.Close()
	peer.SetReadDeadline(time.Now().Add(time.Second))
	if _, err := peer.Read(make([]byte, 1)); err != io.EOF {
		t.Fatalf("losing socket was not closed: %v", err)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if _, ok := r.cache["github.com"].results[a]; !ok {
		t.Fatal("canceled address was evicted")
	}
}

func TestDialCancellationKeepsCandidate(t *testing.T) {
	r := New("direct", 0, false)
	a := netip.MustParseAddrPort("140.82.112.3:443")
	e := verifiedEntry(a)
	r.cache["github.com"] = e
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	r.connect = func(ctx context.Context, _, _ string) (net.Conn, error) {
		cancel()
		<-ctx.Done()
		return nil, ctx.Err()
	}
	if c, err := r.Dial(ctx, "github.com"); !errors.Is(err, context.Canceled) || c != nil {
		t.Fatalf("unexpected dial result: %v, %v", c, err)
	}
	if r.cache["github.com"] != e || len(e.results) != 1 {
		t.Fatal("cancellation altered cache")
	}
}

func TestTCPBoundedRaceLeavesUnusedBackup(t *testing.T) {
	r := New("direct", 0, false)
	var addresses []netip.AddrPort
	a := netip.MustParseAddr("140.82.112.2")
	for range 5 {
		addresses = append(addresses, netip.AddrPortFrom(a, 443))
		a = a.Next()
	}
	e := verifiedEntry(addresses...)
	r.cache["github.com"] = e
	var calls, active atomic.Int32
	start := time.Now()
	release := make(chan struct{})
	r.connect = func(ctx context.Context, _, addr string) (net.Conn, error) {
		if active.Add(1) > 2 {
			t.Error("too many concurrent TCP attempts")
		}
		defer active.Add(-1)
		switch calls.Add(1) {
		case 1:
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-release:
			}
		case 2:
			if time.Since(start) < 300*time.Millisecond {
				t.Error("second TCP attempt started too early")
			}
			close(release)
		}
		return nil, errors.New("TCP disconnected")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if c, err := r.Dial(ctx, "github.com"); c != nil || err == nil || ctx.Err() != nil {
		t.Fatalf("unexpected result: %v, %v", c, err)
	}
	if _, ok := e.results[addresses[4]]; !ok || len(e.results) != 1 || calls.Load() != 4 {
		t.Fatalf("lost remaining endpoint: %v, calls %d", e.results, calls.Load())
	}
}
