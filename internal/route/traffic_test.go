package route

import (
	"bytes"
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
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

type endpointConn struct {
	net.Conn
	addr netip.AddrPort
}

func (c endpointConn) RemoteAddr() net.Addr { return net.TCPAddrFromAddrPort(c.addr) }

func TestBulkLearnsUploadAndDownloadSeparately(t *testing.T) {
	const host = "github.com"
	a := netip.MustParseAddrPort("140.82.112.3:443")
	b := netip.MustParseAddrPort("140.82.112.4:443")
	m := Manage("direct", 0, 0, false)
	defer m.Close()
	r, _ := m.Snapshot()
	r.cache[host] = verifiedEntry(a, b) // a has the lower TLS latency
	r.connect = func(_ context.Context, _, target string) (net.Conn, error) {
		return endpointConn{pipe(), netip.MustParseAddrPort(target)}, nil
	}
	open := func(ctx context.Context, want netip.AddrPort) *meteredConn {
		t.Helper()
		conn, err := m.Dial(ctx, host)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { conn.Close() })
		c := conn.(*meteredConn)
		if c.addr != want {
			t.Fatalf("expected %v, got %v", want, c.addr)
		}
		return c
	}
	ctx := context.Background()
	// Concurrent cold requests spread over verified addresses. Add real-sized
	// timed samples while both streams are still open. Choose b for downloads
	// and a for uploads. Normal browsing still prioritizes the lower latency.
	first, second := open(WithBulk(ctx), a), open(WithBulk(ctx), b)
	start := time.Now().Add(-time.Second)
	for _, kind := range []transfer{download, upload} {
		first.observe(kind, 8192, start)
		second.observe(kind, 8192, start)
	}
	end := start.Add(time.Second)
	first.observe(download, 128<<10, end)
	first.observe(upload, 6<<20, end)
	second.observe(download, 8<<20, end)
	second.observe(upload, 256<<10, end)
	open(WithBulk(ctx), b)
	open(WithUpload(ctx), a)
	open(ctx, a)
	rows := []rank.Result{{Endpoint: a}, {Endpoint: b}}
	if got := r.traffic.choose("api.github.com", download, rows, end); got != a {
		t.Fatal("history leaked to another host", got)
	}
	if got := r.traffic.choose(host, download, rows, end.Add(6*time.Minute)); got != a {
		t.Fatal("old speed did not expire", got)
	}
	if got := r.traffic.choose(host, download, rows[:1], end); got != a {
		t.Fatal("restored an unverified address", got)
	}
}

func TestTransferPurposeAndReliability(t *testing.T) {
	ctx := context.Background()
	if purpose(ctx, "github.com") != browsing || purpose(ctx, "uploads.github.com") != upload || purpose(ctx, "release-assets.githubusercontent.com") != download || purpose(ctx, "codeload.github.com") != download || purpose(WithUpload(ctx), "github.com") != upload || purpose(WithBulk(ctx), "api.github.com") != download {
		t.Fatal("wrong transfer class")
	}
	var meter traffic
	a := netip.MustParseAddrPort("140.82.112.3:443")
	b := netip.MustParseAddrPort("140.82.112.4:443")
	rows := []rank.Result{{Endpoint: a}, {Endpoint: b, Loss: .5}}
	now := time.Now()
	meter.save(pathKey{"github.com", a, upload}, estimate{rate: 2 << 20, measured: now})
	meter.save(pathKey{"github.com", b, upload}, estimate{rate: 4 << 20, measured: now})
	if got := meter.choose("github.com", upload, rows, now); got != a {
		t.Fatal("loss was ignored", got)
	}
	// A lone very slow sample should let the next reliable peer compete.
	meter.save(pathKey{"github.com", a, download}, estimate{rate: 32 << 10, measured: now})
	rows[1].Loss = 0
	if got := meter.choose("github.com", download, rows, now); got != b {
		t.Fatal("failed to explore unknown candidate", got)
	}
}

func TestTrafficStatsAndNoise(t *testing.T) {
	c := &meteredConn{traffic: &traffic{}, host: "github.com", addr: netip.MustParseAddrPort("140.82.112.3:443")}
	now := time.Now()
	c.observe(upload, 256, now)
	c.observe(download, 512, now)
	c.observe(upload, 1024, now.Add(time.Second))
	c.observe(download, 2048, now.Add(time.Second))
	want := TrafficStats{Downloaded: 2560, Uploaded: 1280, DownBps: 2560, UpBps: 1280}
	if got := c.traffic.stats(now.Add(time.Second)); got != want {
		t.Fatal(got)
	}
	want.DownBps, want.UpBps = 0, 0
	if got := c.traffic.stats(now.Add(4 * time.Second)); got != want {
		t.Fatal("idle rates", got)
	}
	c.observe(upload, 4<<20, now.Add(8*time.Second))
	c.observe(upload, 4<<20, now.Add(8*time.Second+time.Millisecond))
	if len(c.traffic.paths) != 0 {
		t.Fatal("small reply, idle gap or instant buffer burst recorded")
	}
	c.observe(download, 256, now.Add(11*time.Second))
	c.observe(download, 1<<20, now.Add(12*time.Second))
	c.observe(download, 3<<20, now.Add(13*time.Second))
	rate := c.traffic.paths[pathKey{c.host, c.addr, download}].rate
	if rate <= 1<<20 || rate >= 3<<20 {
		t.Fatal("expected smoothed measurement", rate)
	}
	for i := 0; i < maxRateRecords+50; i++ {
		c.addr = netip.AddrPortFrom(c.addr.Addr().Next(), 443)
		c.observe(download, 1<<20, now.Add(time.Duration(14+i)*time.Second))
	}
	if len(c.traffic.paths) > maxRateRecords {
		t.Fatal("history is unbounded")
	}
}

func TestManagerCountsBothWaysAndPreservesHalfClose(t *testing.T) {
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	m := Manage("auto", 0, 0, false)
	defer m.Close()
	if m.Traffic() != (TrafficStats{}) {
		t.Fatal("non-empty before first use")
	}
	state := winproxy.State{Mode: "direct"}
	m.detect = func() winproxy.State { return state }
	r, _ := m.Snapshot()
	r.cache["github.com"] = verifiedEntry(netip.MustParseAddrPort("140.82.112.3:443"))
	r.connect = func(ctx context.Context, _, _ string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "tcp4", listener.Addr().String())
	}
	conn, err := m.Dial(context.Background(), "github.com")
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	remote, err := listener.Accept()
	if err != nil {
		t.Fatal(err)
	}
	defer remote.Close()
	d := time.Now().Add(5 * time.Second)
	conn.SetDeadline(d)
	remote.SetDeadline(d)
	req, res := bytes.Repeat([]byte("request"), 256<<10), bytes.Repeat([]byte("response"), 128<<10)
	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		data, e := io.ReadAll(remote)
		if e != nil || !bytes.Equal(req, data) {
			t.Error("upload", len(data), e)
		}
		if _, e = remote.Write(res); e != nil {
			t.Error(e)
		}
		remote.Close()
	}()
	if _, err = conn.Write(req); err != nil {
		t.Fatal(err)
	}
	if err = conn.(interface{ CloseWrite() error }).CloseWrite(); err != nil {
		t.Fatal(err)
	}
	got, err := io.ReadAll(conn)
	if err != nil || !bytes.Equal(got, res) {
		t.Fatal("download", len(got), err)
	}
	wg.Wait()
	stats := m.Traffic()
	if stats.Downloaded != int64(len(res)) || stats.Uploaded != int64(len(req)) {
		t.Fatal(stats)
	}
	state = winproxy.State{Mode: "flclash", Port: 7890}
	fresh, _ := m.Snapshot()
	if m.Traffic() != (TrafficStats{}) {
		t.Fatal("stale stats after switching")
	}
	proxy := fresh.track("github.com", endpointConn{pipe(), netip.MustParseAddrPort("127.0.0.1:7890")}).(*meteredConn)
	defer proxy.Close()
	proxy.observe(upload, 1<<20, d)
	proxy.observe(upload, 1<<20, d.Add(time.Second))
	if len(fresh.traffic.paths) > 0 || proxy.addr.IsValid() {
		t.Fatal("proxy treated as direct candidate")
	}
	if !errors.Is(proxy.CloseWrite(), errors.ErrUnsupported) {
		t.Error("unexpected CloseWrite support")
	}
}

func TestBulkExpandsVerifiedDiagnosticOnlyOnce(t *testing.T) {
	const host = "release-assets.githubusercontent.com"
	a := netip.MustParseAddrPort("185.199.108.133:443")
	b := netip.MustParseAddrPort("185.199.109.133:443")
	bad := netip.MustParseAddr("185.199.110.133")
	r := New("direct", 0, false)
	e := verifiedEntry(a)
	e.fromCheck = true
	r.cache[host] = e
	var calls atomic.Int32
	delay := make(chan struct{})
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	r.lookup = func(c context.Context, h string, doh bool) ([]netip.Addr, error) {
		if h != host || doh {
			t.Error(h, doh)
		}
		calls.Add(1)
		select {
		case <-delay:
		case <-c.Done():
			return nil, c.Err()
		}
		return []netip.Addr{a.Addr(), b.Addr(), bad, netip.MustParseAddr("127.0.0.1")}, nil
	}
	r.probe = func(_ context.Context, h string, target netip.AddrPort) error {
		if target.Addr() == bad {
			return errors.New("TLS verification failed")
		}
		if h != host || target != b {
			t.Error("unexpected probe", h, target)
		}
		return nil
	}
	r.connect = func(_ context.Context, _, target string) (net.Conn, error) {
		return endpointConn{pipe(), netip.MustParseAddrPort(target)}, nil
	}
	c, err := r.Dial(ctx, host)
	close(delay)
	if err != nil || c.(endpointConn).addr != a {
		t.Fatal("first connection delayed", err)
	}
	c.Close()
	for {
		r.mu.Lock()
		changed := e.updated
		r.mu.Unlock()
		if changed == nil {
			break
		}
		select {
		case <-changed:
		case <-ctx.Done():
			t.Fatal("discovery hung")
		}
	}
	c, err = r.Dial(ctx, host)
	if err != nil || c.(endpointConn).addr != b || calls.Load() != 1 || len(e.results) != 2 {
		t.Fatal("bulk fallback missing", err, e.results, calls.Load())
	}
	c.Close()
}

func TestConcurrentTrafficAndSnapshots(t *testing.T) {
	c := &meteredConn{traffic: &traffic{}, host: "github.com", addr: netip.MustParseAddrPort("140.82.112.3:443")}
	var wg sync.WaitGroup
	for n := 0; n < 8; n++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for range 500 {
				c.observe(transfer(n%2), 4096, time.Now())
				c.traffic.stats(time.Now())
				c.traffic.choose(c.host, transfer(n%2), []rank.Result{{Endpoint: c.addr}}, time.Now())
			}
		}()
	}
	wg.Wait()
	total := c.traffic.stats(time.Now())
	if total.Uploaded != 4*500*4096 || total.Downloaded != total.Uploaded {
		t.Fatal(total)
	}
}
