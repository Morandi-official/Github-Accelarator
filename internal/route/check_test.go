package route

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func TestHomeTLSStallRotatesAndWarmsOnlyGoodAddress(t *testing.T) {
	r := New("direct", 0, false)
	const host = "github.com"
	a := netip.MustParseAddrPort("20.247.166.64:443")
	b := netip.MustParseAddrPort("20.205.243.166:443")
	e := verifiedEntry(a, b)
	e.attempted = 8 // never include historical measurements in a fresh check
	r.cache[host] = e
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		t.Fatal("ignored verified backup")
		return nil, nil
	}
	var calls []netip.AddrPort
	res := r.directCheck(context.Background(), host, func(ctx context.Context, h string, addr netip.AddrPort) (timing, error) {
		deadline, ok := ctx.Deadline()
		if !ok || time.Until(deadline) > 6500*time.Millisecond || time.Until(deadline) < 6*time.Second || host != h {
			t.Fatal(deadline, h)
		}
		calls = append(calls, addr)
		switch len(calls) {
		case 1:
			return timing{tcp: 124 * time.Millisecond}, &probeError{"TLS", context.DeadlineExceeded}
		case 2:
			return timing{tcp: 265 * time.Millisecond, tls: 574 * time.Millisecond}, nil
		default:
			return timing{tcp: 290 * time.Millisecond, tls: 569 * time.Millisecond}, nil
		}
	}, 0)
	if !slices.Equal(calls, []netip.AddrPort{a, b, b}) || res.Error != "" || res.Successes != 2 || res.Samples != 3 || res.Planned != 3 || res.Attempted != 2 || res.MS != 849 || res.Endpoint != b.String() || !strings.Contains(res.Detail, "TLS 超时 1 次") {
		t.Fatal(calls, res)
	}
	r.connect = func(_ context.Context, _, target string) (net.Conn, error) {
		if target != b.String() {
			t.Errorf("failed route reused %s", target)
		}
		return pipe(), nil
	}
	c, err := r.Dial(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}
	c.Close()
	if _, ok := r.cache[host].results[a]; ok {
		t.Fatal("bad address retained")
	}
}

func TestHomeStaleTCPAndSlowTLSAnswers(t *testing.T) {
	r := New("direct", 0, true)
	const host = "github.com"
	a, b := netip.MustParseAddr("20.247.166.64"), netip.MustParseAddr("20.205.243.166")
	r.cache[host] = verifiedEntry(netip.AddrPortFrom(a, 443))
	var primary, extra, calls int
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		primary++
		return []netip.Addr{a, netip.MustParseAddr("127.0.0.1")}, nil
	}
	r.retry = func(context.Context, string, bool) ([]netip.Addr, error) { extra++; return []netip.Addr{b}, nil }
	res := r.directCheck(context.Background(), host, func(_ context.Context, _ string, addr netip.AddrPort) (timing, error) {
		calls++
		if addr.Addr() == a {
			return timing{}, &probeError{"TCP", context.DeadlineExceeded}
		}
		if addr.Addr() != b {
			t.Fatalf("bad new address %s", addr)
		}
		return timing{tcp: 1304 * time.Millisecond, tls: 3711 * time.Millisecond}, nil
	}, 0)
	// Retry already includes primary DNS, so no extra lookup is needed.
	if res.Successes != 2 || res.MS != 5015 || res.Attempted != 2 || calls != 3 || primary != 0 || extra != 1 || !strings.Contains(res.Detail, "TCP 超时 1 次") {
		t.Fatal(res, calls, primary, extra)
	}
}

func TestCheckBypassesNegativeCacheAndReportsTrueMedian(t *testing.T) {
	r := New("direct", 0, false)
	const host = "api.github.com"
	a := netip.MustParseAddr("20.205.243.168")
	old := verifiedEntry()
	old.err = errors.New("previous failure")
	r.cache[host] = old
	r.lookup = func(_ context.Context, _ string, doh bool) ([]netip.Addr, error) {
		if doh {
			t.Fatal("unexpected DoH")
		}
		return []netip.Addr{a}, nil
	}
	r.retry = func(context.Context, string, bool) ([]netip.Addr, error) {
		t.Fatal("unexpected retry")
		return nil, nil
	}
	var i int
	res := r.directCheck(context.Background(), host, func(_ context.Context, _ string, addr netip.AddrPort) (timing, error) {
		ms := []int{5015, 863, 949}[i]
		i++
		return timing{tcp: time.Duration(ms) * time.Millisecond}, nil
	}, 0)
	if res.Successes != 3 || res.Samples != 3 || res.Attempted != 1 || res.MS != 949 || r.cache[host] == old || res.Error != "" {
		t.Fatal(res)
	}
}

func TestFreshFailuresNeverReusePreviouslyGoodResult(t *testing.T) {
	r := New("direct", 0, false)
	const host = "raw.githubusercontent.com"
	addr := netip.MustParseAddrPort("185.199.109.133:443")
	r.cache[host] = verifiedEntry(addr)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return []netip.Addr{addr.Addr()}, nil }
	var calls int
	res := r.directCheck(context.Background(), host, func(context.Context, string, netip.AddrPort) (timing, error) {
		calls++
		if calls == 1 {
			return timing{}, &probeError{"TLS", io.EOF}
		}
		return timing{}, &probeError{"TCP", context.DeadlineExceeded}
	}, 0)
	if res.Endpoint != "" || res.Samples != 3 || res.Successes != 0 || res.Attempted != 1 || res.Error == "" || !strings.Contains(res.Detail, "TCP 超时 2 次 · TLS 中断 1 次") || r.cache[host] != nil {
		t.Fatal(res)
	}
	res = r.directCheck(context.Background(), host, func(context.Context, string, netip.AddrPort) (timing, error) {
		return timing{}, &probeError{"TLS", &tls.CertificateVerificationError{Err: errors.New("untrusted")}}
	}, 0)
	if !strings.Contains(res.Error, "证书") || res.Successes != 0 || r.cache[host] != nil {
		t.Fatal(res)
	}
}

func TestDiagnosticCannotUndoLiveEviction(t *testing.T) {
	r := New("direct", 0, false)
	const host = "github.com"
	a := netip.MustParseAddrPort("20.205.243.166:443")
	e := verifiedEntry(a)
	r.cache[host] = e
	r.directCheck(context.Background(), host, func(context.Context, string, netip.AddrPort) (timing, error) {
		r.mu.Lock()
		delete(e.results, a)
		r.mu.Unlock()
		return timing{tls: time.Millisecond}, nil
	}, 0)
	if e := r.cache[host]; e != nil && len(e.results) != 0 {
		t.Fatal("evicted IP was restored")
	}
}

func TestCanceledCheckPreservesCacheAndCountsOnlyCompletedSamples(t *testing.T) {
	const host = "github.com"
	r := New("direct", 0, false)
	e := verifiedEntry(netip.MustParseAddrPort("20.247.166.64:443"))
	r.cache[host] = e
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	i := 0
	res := r.directCheck(ctx, host, func(context.Context, string, netip.AddrPort) (timing, error) {
		i++
		if i == 1 {
			return timing{tcp: time.Second}, nil
		}
		cancel()
		return timing{}, context.Canceled
	}, 0)
	if res.Successes != 1 || res.Samples != 1 || res.Planned != 3 || r.cache[host] != e || res.MS != 1000 || res.Error != "" || len(res.Attempts) != 1 || len(r.failureSnapshot(host)) != 0 {
		t.Fatal(res)
	}
	r.lifetime = ctx
	for _, res := range r.Check(context.Background()) {
		if res.Samples != 0 || res.Error == "" || strings.Contains(res.Detail, "DNS") {
			t.Fatal(res)
		}
	}
}

func TestCheckTLSDeadlineClosesSilentSocket(t *testing.T) {
	r := New("direct", 0, false)
	client, server := net.Pipe()
	defer server.Close()
	r.connect = func(context.Context, string, string) (net.Conn, error) { return client, nil }
	// Simulate accepting TCP but never answering the TLS ClientHello.
	ctx, cancel := context.WithTimeout(context.Background(), 80*time.Millisecond)
	defer cancel()
	_, err := r.checkTLS(ctx, "github.com", netip.MustParseAddrPort("20.247.166.64:443"))
	if err == nil || failureKind(err) != "TLS 超时" {
		t.Fatal(err)
	}
	if _, err := server.Read(make([]byte, 1)); err != io.EOF {
		t.Fatal("stalled socket left open", err)
	}
}

func TestAutomaticChangeDuringFailedSelection(t *testing.T) {
	m := Manage("auto", 0, 17891, true)
	defer m.Close()
	state := winproxy.State{Mode: "direct"}
	m.detect = func() winproxy.State { return state }
	first, _ := m.Snapshot()
	first.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
		state = winproxy.State{Mode: "blocked", Detail: "本机代理正在切换"}
		return nil, errors.New("no answers")
	}
	first.retry = func(context.Context, string, bool) ([]netip.Addr, error) { return nil, nil }
	first.probe = func(context.Context, string, netip.AddrPort) error {
		return &probeError{"TCP", context.DeadlineExceeded}
	}
	if c, err := m.Dial(context.Background(), "api.github.com"); c != nil || err == nil || err.Error() != state.Detail {
		t.Fatal(c, err)
	}
	state = winproxy.State{Mode: "direct"}
	fresh, _ := m.Snapshot()
	if fresh.Generation() <= first.Generation() || first.lifetime.Err() == nil || len(fresh.cache) != 0 {
		t.Fatal("stale route")
	}
}

func TestHomeRefreshSupplementMustPassTLS(t *testing.T) {
	const host = "github.com"
	r := New("direct", 0, true)
	old := netip.MustParseAddrPort("20.247.166.64:443")
	r.cache[host] = verifiedEntry(old)
	extras := bootstrap(host, time.Now())
	if len(extras) == 0 {
		t.Skip("temporary DNS snapshot expired")
	}
	fallback := netip.AddrPortFrom(extras[0], 443)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return []netip.Addr{old.Addr()}, nil }
	r.probe = func(_ context.Context, requested string, addr netip.AddrPort) error {
		if requested != host {
			t.Error(requested)
		}
		if addr == fallback {
			return nil
		}
		return &probeError{"TLS", io.EOF}
	}
	r.connect = func(_ context.Context, _, addr string) (net.Conn, error) {
		switch addr {
		case old.String():
			return nil, context.DeadlineExceeded
		case fallback.String():
			return pipe(), nil
		default:
			t.Errorf("unverified candidate reached the user: %s", addr)
			return nil, io.EOF
		}
	}
	c, err := r.Dial(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}
	c.Close()
	<-r.cache[host].finished
}

func TestNoDNSAnswerDoesNotCountAsTCPFailure(t *testing.T) {
	r := New("direct", 0, false)
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return nil, errors.New("no DNS") }
	res := r.directCheck(context.Background(), "github.com", r.checkTLS, 0)
	if res.Error == "" || res.Samples != 0 || res.Successes != 0 || !strings.Contains(res.Error, "DNS") {
		t.Fatal(res)
	}
}

func TestCheckRotatesFailedPublicAnswersAndCountsOnlyRealSamples(t *testing.T) {
	const host = "github.com"
	r := New("direct", 0, false)
	ips := []netip.Addr{
		netip.MustParseAddr("20.205.243.166"), netip.MustParseAddr("20.247.166.64"),
		netip.MustParseAddr("20.27.177.113"), netip.MustParseAddr("20.200.245.247"),
	}
	r.lookup = func(_ context.Context, _ string, doh bool) ([]netip.Addr, error) {
		if doh {
			t.Fatal("DoH was disabled")
		}
		return ips, nil
	}
	r.retry = func(context.Context, string, bool) ([]netip.Addr, error) {
		t.Fatal("unexpected encrypted lookup")
		return nil, nil
	}
	check := func() Report {
		return r.directCheck(context.Background(), host, func(_ context.Context, _ string, a netip.AddrPort) (timing, error) {
			switch a.Addr() {
			case ips[1]:
				return timing{tcp: 280 * time.Millisecond, tls: 6220 * time.Millisecond}, &probeError{"TLS", context.DeadlineExceeded}
			case ips[3]:
				return timing{tcp: 281 * time.Millisecond, tls: 251 * time.Millisecond}, nil
			default:
				return timing{tcp: 5 * time.Second}, &probeError{"TCP", context.DeadlineExceeded}
			}
		}, 0)
	}
	first := check()
	want := []Attempt{
		{Endpoint: "20.205.243.166:443", TCPMS: 5000, Error: "TCP 超时"},
		{Endpoint: "20.247.166.64:443", TCPMS: 280, TLSMS: 6220, Error: "TLS 超时"},
		{Endpoint: "20.27.177.113:443", TCPMS: 5000, Error: "TCP 超时"},
	}
	if !slices.Equal(first.Attempts, want) || first.Successes != 0 || first.Samples != 3 || first.Error == "" || r.cache[host] != nil {
		t.Fatal(first)
	}
	second := check()
	if second.Successes != 3 || second.Attempted != 1 || second.MS != 532 || second.Endpoint != "20.200.245.247:443" || len(second.Attempts) != 3 {
		t.Fatal(second)
	}
}

func TestCheckAPIUsesDifferentCandidateAfterStalledRetry(t *testing.T) {
	const host = "api.github.com"
	if len(bootstrap(host, time.Now())) < 2 {
		t.Skip("temporary DNS snapshot expired")
	}
	r := New("direct", 0, true)
	old := netip.MustParseAddr("20.205.243.168")
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return []netip.Addr{old}, nil }
	r.retry = func(ctx context.Context, _ string, _ bool) ([]netip.Addr, error) {
		deadline, ok := ctx.Deadline()
		if !ok || time.Until(deadline) > retryGrace {
			t.Fatal("supplementary lookup unbounded", deadline)
		}
		<-ctx.Done()
		return nil, ctx.Err()
	}
	res := r.directCheck(context.Background(), host, func(_ context.Context, _ string, a netip.AddrPort) (timing, error) {
		if a.Addr() == old {
			return timing{tcp: 317 * time.Millisecond, tls: 6183 * time.Millisecond}, &probeError{"TLS", context.DeadlineExceeded}
		}
		if !slices.Contains(bootstrap(host, time.Now()), a.Addr()) {
			t.Fatal("unexpected target", a)
		}
		return timing{tcp: 317 * time.Millisecond, tls: 582 * time.Millisecond}, nil
	}, 0)
	if res.Successes != 2 || res.MS != 899 || res.Samples != 3 || res.Attempted != 2 || len(res.Attempts) != 3 || res.Attempts[1].Endpoint == res.Attempts[0].Endpoint || res.Attempts[1].Endpoint != res.Attempts[2].Endpoint {
		t.Fatal(res)
	}
	if len(r.cache[host].results) != 1 || !r.failureSnapshot(host)[netip.AddrPortFrom(old, 443)] {
		t.Fatal("failed address promoted to active route")
	}
}

func TestCheckDoesNotBlacklistOnlyCandidateOrLeakErrors(t *testing.T) {
	const host = "api.github.com"
	r := New("direct", 0, false)
	old := netip.MustParseAddr("20.205.243.168")
	r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return []netip.Addr{old}, nil }
	check := func(err error) Report {
		return r.directCheck(context.Background(), host, func(context.Context, string, netip.AddrPort) (timing, error) {
			return timing{tcp: 3 * time.Millisecond}, err
		}, 0)
	}
	failed := check(&probeError{"TCP", errors.New("sensitive internal error")})
	js, err := json.Marshal(failed)
	if err != nil || strings.Contains(string(js), "sensitive") || !strings.Contains(string(js), `"attempts":[{"endpoint":"20.205.243.168:443","tcpMs":3,"tlsMs":0,"error":"TCP 失败"}`) {
		t.Fatal(string(js), err)
	}
	if len(r.failureSnapshot(host)) != 1 {
		t.Fatal("missing failure history")
	}
	recovered := check(nil)
	if recovered.Successes != 3 || recovered.Attempted != 1 || len(r.failureSnapshot(host)) != 0 {
		t.Fatal(recovered)
	}
	js, err = json.Marshal(New("blocked", 0, false).singleCheck(context.Background(), host))
	if err != nil || strings.Contains(string(js), `"attempts"`) {
		t.Fatal(string(js), err)
	}
}
