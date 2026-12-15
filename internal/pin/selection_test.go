package pin

import (
	"context"
	"errors"
	"net/netip"
	"slices"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

// Replace every network operation, including the two ways to obtain a
// Release redirect. No fixtures are defined in the production IP selector.
func offlineExaminer(t *testing.T) *examiner {
	t.Helper()
	x := newExaminer()
	x.spacing, x.grace = 0, time.Minute
	x.lookup = func(context.Context, string) []netip.Addr {
		t.Error("unexpected lookup")
		return nil
	}
	x.check = func(context.Context, string, netip.Addr, pinprobe.Asset) (pinprobe.Result, error) {
		t.Error("unexpected probe")
		return pinprobe.Result{}, errors.New("offline")
	}
	x.home = func(context.Context, netip.Addr) (time.Duration, error) {
		t.Error("unexpected homepage request")
		return 0, errors.New("offline")
	}
	x.git = func(context.Context, netip.Addr) error {
		t.Error("unexpected Git advertisement")
		return errors.New("offline")
	}
	x.ticket = func(context.Context, netip.Addr) (pinprobe.Asset, error) {
		t.Error("unexpected ticket request")
		return pinprobe.Asset{}, errors.New("offline")
	}
	x.apiTicket = x.ticket
	return x
}

func measurement(ms, bps int64) pinprobe.Result {
	return pinprobe.Result{Delay: time.Duration(ms) * time.Millisecond, BPS: bps, Bytes: 1024}
}

func TestExcludingIsRoundLocalAndWebOnly(t *testing.T) {
	x := offlineExaminer(t)
	a := netip.MustParseAddr("::ffff:20.247.166.64")
	b := netip.MustParseAddr("::ffff:20.27.177.113")
	v6 := netip.MustParseAddr("2606:50c0:8000::154")
	keep := netip.MustParseAddr("20.200.245.247")
	all := []netip.Addr{a, keep, v6, b.Unmap(), a.Unmap()}
	source := slices.Clone(all)
	x.lookup = func(context.Context, string) []netip.Addr { return source }
	if x.excluding(nil) != x {
		t.Fatal("forked an unrestricted examiner")
	}
	blocked := []netip.Addr{a.Unmap(), b, v6}
	filtered := x.excluding(blocked)
	clear(blocked)
	if filtered == x || filtered.slots != x.slots {
		t.Fatal("exclusions must share the original slot budget")
	}
	ctx := context.Background()
	if got := filtered.lookup(ctx, web); !slices.Equal(got, []netip.Addr{keep}) {
		t.Fatal("missed a canonical or mapped address", got)
	}
	for _, host := range hostfile.Hosts() {
		if got := x.lookup(ctx, host); !slices.Equal(got, all) {
			t.Fatal("changed original candidates", host, got)
		}
		if host != web && !slices.Equal(filtered.lookup(ctx, host), all) {
			t.Fatal("filtered unrelated domain", host)
		}
	}
	if got := filtered.excluding([]netip.Addr{keep}).selectHost(ctx, web, choice{}, pinprobe.Asset{}, true); got.status != "无候选" || got.ip.IsValid() {
		t.Fatal("reused an excluded IP", got)
	}
}

func TestSelectionPreferenceAndStability(t *testing.T) {
	a := netip.MustParseAddr("185.199.109.133")
	b := netip.MustParseAddr("185.199.110.133")
	old := choice{ip: a, delay: 100 * time.Millisecond, speed: 100}
	for _, tc := range []struct {
		host  string
		delay time.Duration
		speed int64
		win   bool
	}{
		{web, 90 * time.Millisecond, 400, false}, // Faster, but inside stability margin
		{web, 80 * time.Millisecond, 50, true},
		{api, 75 * time.Millisecond, 1, true},
		{raw, time.Millisecond, 110, false},
		{raw, time.Second, 125, true},
		{release, time.Millisecond, 50, false},
		{release, time.Second, 125, true},
	} {
		next := choice{ip: b, delay: tc.delay, speed: tc.speed}
		if prefer(tc.host, next, old, a) != tc.win || prefer(tc.host, old, next, a) == tc.win {
			t.Errorf("wrong preference on %s with %s, %d B/s", tc.host, tc.delay, tc.speed)
		}
	}
	tied := old
	tied.ip = b
	if prefer(web, choice{}, old, a) || !prefer(web, old, choice{}, a) || !prefer(web, old, tied, netip.Addr{}) || prefer(web, tied, old, netip.Addr{}) {
		t.Fatal("invalid or tied candidates ordered inconsistently")
	}
}

func TestSelectionUsesWorstSampleAndRequiresWorkingGit(t *testing.T) {
	ip := netip.MustParseAddr("20.247.166.64")
	for _, tc := range []struct {
		name          string
		samples       int
		order, status string
		delay         time.Duration
	}{
		{"slower homepage", 2, "RHG", "", 200 * time.Millisecond},
		{"slower repository", 2, "RHG", "", 53 * time.Millisecond},
		{"health", 1, "RG", "", 53 * time.Millisecond},
		{"empty", 2, "R", "未通过", 0},
		{"invalid delay", 2, "R", "未通过", 0},
		{"homepage failed", 2, "RH", "首页未通过", 0},
		{"invalid homepage delay", 2, "RH", "首页未通过", 0},
		{"Git failed", 2, "RHG", "Git 未通过", 0},
		{"cancelled during homepage", 2, "RH", "", 0},
		{"cancelled during Git", 2, "RHG", "", 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			x := offlineExaminer(t)
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			order := ""
			x.check = func(_ context.Context, h string, a netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
				if h != web || a != ip {
					t.Fatal("wrong target")
				}
				order += "R"
				v := measurement(53, 500)
				switch tc.name {
				case "empty":
					v.Bytes = 0
				case "invalid delay":
					v.Delay = 0
				}
				return v, nil
			}
			x.home = func(_ context.Context, a netip.Addr) (time.Duration, error) {
				order += "H"
				if a != ip {
					t.Fatal("wrong homepage target")
				}
				switch tc.name {
				case "slower repository":
					return 10 * time.Millisecond, nil
				case "homepage failed":
					return time.Millisecond, errors.New("TLS timeout")
				case "invalid homepage delay":
					return 0, nil
				case "cancelled during homepage":
					cancel()
				}
				return 200 * time.Millisecond, nil
			}
			x.git = func(_ context.Context, a netip.Addr) error {
				order += "G"
				if a != ip {
					t.Fatal("wrong Git target")
				}
				if tc.name == "Git failed" {
					return errors.New("advertisement missing")
				}
				if tc.name == "cancelled during Git" {
					cancel()
				}
				return nil
			}
			got := x.test(ctx, web, ip, pinprobe.Asset{}, tc.samples)
			if order != tc.order || len(x.slots) != 0 || got.status != tc.status || got.delay != tc.delay {
				t.Fatal(order, len(x.slots), got)
			}
			if tc.delay == 0 && got.ip.IsValid() {
				t.Fatal("failed check accepted", got)
			}
			if tc.delay > 0 && (got.ip != ip || got.speed != 500) {
				t.Fatal("lost repository measurement", got)
			}
		})
	}
}

func TestSelectionRepeatedFileRead(t *testing.T) {
	x := offlineExaminer(t)
	ip := netip.MustParseAddr("185.199.108.133")
	calls := 0
	x.check = func(context.Context, string, netip.Addr, pinprobe.Asset) (pinprobe.Result, error) {
		calls++
		switch calls {
		case 2:
			return measurement(200, 700), nil
		case 4:
			return pinprobe.Result{}, errors.New("interrupted")
		}
		return measurement(50, 3000), nil
	}
	if c := x.test(context.Background(), raw, ip, pinprobe.Asset{}, 2); c.ip != ip || c.speed != 700 || c.delay != 200*time.Millisecond {
		t.Fatal("expected worst file measurements", c)
	}
	if c := x.test(context.Background(), raw, ip, pinprobe.Asset{}, 2); c.ip.IsValid() || c.status != "复测失败" {
		t.Fatal("did not identify an unstable candidate", c)
	}
}

func TestSelectionPublicDistinctBoundedAndFastestStable(t *testing.T) {
	x := offlineExaminer(t)
	// The first address is fast initially, then fails. No rejected or
	// duplicate result may displace a usable independent candidate.
	a := netip.MustParseAddr("140.82.114.3")
	ips := []netip.Addr{{}, netip.MustParseAddr("127.0.0.1"), netip.MustParseAddr("10.1.2.3"), netip.MustParseAddr("198.18.0.2"), netip.MustParseAddr("::1"), a, netip.MustParseAddr("::ffff:140.82.114.3")}
	good := []netip.Addr{a, netip.MustParseAddr("2606:50c0:8000::154")}
	for j := 0; j < 10; j++ {
		a = a.Next()
		good = append(good, a)
	}
	x.lookup = func(context.Context, string) []netip.Addr { return append(ips, good...) }
	var mu sync.Mutex
	counts := make(map[netip.Addr]int)
	x.check = func(_ context.Context, h string, ip netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
		mu.Lock()
		defer mu.Unlock()
		counts[ip]++
		if h != release || !slices.Contains(good[:10], ip) {
			t.Error("unexpected target", h, ip)
		}
		if ip == good[0] {
			if counts[ip] == 2 {
				return pinprobe.Result{}, errors.New("disconnected")
			}
			return measurement(1, 9000), nil
		}
		if ip == good[1] {
			return measurement(10, 3000), nil
		}
		return measurement(3, 1000), nil
	}
	got := x.selectHost(context.Background(), release, choice{}, pinprobe.Asset{}, true)
	mu.Lock()
	defer mu.Unlock()
	if got.ip != good[1] || len(counts) != 10 {
		t.Fatal(got, counts)
	}
	for _, ip := range good[:10] {
		if counts[ip] != 2 {
			t.Fatal(ip, counts)
		}
	}
}

func TestSelectionRanksWebBySlowerPage(t *testing.T) {
	x := offlineExaminer(t)
	a := netip.MustParseAddr("172.182.252.133")
	b := netip.MustParseAddr("20.27.177.113")
	c := netip.MustParseAddr("20.247.166.64")
	x.lookup = func(context.Context, string) []netip.Addr { return []netip.Addr{a, b, c} }
	x.check = func(_ context.Context, _ string, ip netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
		if ip == c {
			return measurement(400, 500), nil
		}
		return measurement(50, 3000), nil
	}
	x.home = func(_ context.Context, ip netip.Addr) (time.Duration, error) {
		switch ip {
		case a:
			return 2700 * time.Millisecond, nil
		case b:
			return 0, errors.New("home unavailable")
		}
		return 200 * time.Millisecond, nil
	}
	x.git = func(_ context.Context, ip netip.Addr) error {
		if ip == b {
			t.Error("reached Git after a failed homepage check")
		}
		return nil
	}
	got := x.selectHost(context.Background(), web, choice{ip: a}, pinprobe.Asset{}, true)
	if got.ip != c || got.delay != 400*time.Millisecond {
		t.Fatal("failed to choose the most responsive web address", got)
	}
}

func TestSelectionLimitsConcurrentProbes(t *testing.T) {
	for _, tc := range []struct {
		name  string
		host  string
		slots int
		want  int
	}{
		{"per host", raw, 10, 3},
		{"interleaved web candidates", web, 10, 6},
		{"global", web, 2, 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			x := offlineExaminer(t)
			x.slots = make(chan struct{}, tc.slots)
			ip := netip.MustParseAddr("185.199.108.133")
			x.lookup = func(context.Context, string) []netip.Addr {
				var ips []netip.Addr
				for addr := ip; len(ips) < 7; addr = addr.Next() {
					ips = append(ips, addr)
				}
				return ips
			}
			x.home = func(context.Context, netip.Addr) (time.Duration, error) { return time.Millisecond, nil }
			x.git = func(context.Context, netip.Addr) error { return nil }
			// Keep the first probes open until the available slots fill.
			// A deadline only guards against deadlock on a regression.
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			gate := make(chan struct{})
			var mu sync.Mutex
			var active, peak int
			x.check = func(ctx context.Context, _ string, _ netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
				mu.Lock()
				active++
				if active > peak {
					peak = active
					if peak == tc.want {
						close(gate)
					}
				}
				mu.Unlock()
				select {
				case <-gate:
				case <-ctx.Done():
				}
				mu.Lock()
				active--
				mu.Unlock()
				return measurement(50, 2000), nil
			}
			got := x.selectHost(ctx, tc.host, choice{}, pinprobe.Asset{}, true)
			mu.Lock()
			defer mu.Unlock()
			if ctx.Err() != nil || peak != tc.want || got.ip != ip || len(x.slots) != 0 {
				t.Fatal(ctx.Err(), peak, got, len(x.slots))
			}
		})
	}
}

func TestSelectionHealthReusesOnlyFreshlyCheckedPins(t *testing.T) {
	old := choice{ip: netip.MustParseAddr("185.199.108.133")}
	b := old.ip.Next()
	for _, tc := range []string{"healthy", "lost", "full", "no replacement"} {
		t.Run(tc, func(t *testing.T) {
			x := offlineExaminer(t)
			var prev, next, lookups atomic.Int32
			x.lookup = func(context.Context, string) []netip.Addr {
				lookups.Add(1)
				if tc == "no replacement" {
					return nil
				}
				return []netip.Addr{b}
			}
			x.check = func(_ context.Context, _ string, ip netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
				if ip == old.ip {
					prev.Add(1)
					if tc != "healthy" {
						return pinprobe.Result{}, errors.New("lost")
					}
				} else {
					next.Add(1)
				}
				return measurement(100, 1234), nil
			}
			got := x.selectHost(context.Background(), raw, old, pinprobe.Asset{}, tc == "full")
			switch tc {
			case "healthy":
				if got.ip != old.ip || lookups.Load() != 0 || next.Load() != 0 || prev.Load() != 1 {
					t.Fatal(got)
				}
			case "no replacement":
				if got.ip.IsValid() || got.status != "无候选" || prev.Load() != 1 {
					t.Fatal("stale pin survived", got)
				}
			default:
				if got.ip != b || next.Load() != 2 || lookups.Load() != 1 || (tc == "lost") != (prev.Load() == 1) {
					t.Fatal(got)
				}
			}
		})
	}
}

// Both the public page and the API may work while neither supplies the
// required signed ticket. A TLS-only success must not be accepted for CDN.
func TestSelectionReportIndependentHostsAndNoUnverifiedRelease(t *testing.T) {
	x := offlineExaminer(t)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	a := netip.MustParseAddr("20.27.177.113")
	b := netip.MustParseAddr("20.27.177.116")
	waitForWeb := make(chan struct{})
	x.lookup = func(ctx context.Context, h string) []netip.Addr {
		switch h {
		case release:
			t.Error("CDN lookup without a signed ticket")
		case api:
			select {
			case <-waitForWeb:
			case <-ctx.Done():
				return nil
			}
			return []netip.Addr{b}
		case raw:
			return nil
		}
		return []netip.Addr{a}
	}
	x.check = func(context.Context, string, netip.Addr, pinprobe.Asset) (pinprobe.Result, error) {
		return measurement(33, 2048), nil
	}
	x.home = func(context.Context, netip.Addr) (time.Duration, error) { return time.Millisecond, nil }
	x.git = func(context.Context, netip.Addr) error { return nil }
	tickets := make(chan netip.Addr, 8)
	x.ticket = func(_ context.Context, ip netip.Addr) (pinprobe.Asset, error) {
		tickets <- ip
		return pinprobe.Asset{}, errors.New("no redirect")
	}
	x.apiTicket = x.ticket
	got := survey{}
	x.run(ctx, nil, true, func(row report) {
		if _, duplicate := got[row.host]; duplicate {
			t.Fatalf("duplicate report %s", row.host)
		}
		got[row.host] = row.choice
		if row.host == web {
			close(waitForWeb)
		}
	})
	if ctx.Err() != nil || len(got) != len(hostfile.Hosts()) || got[web].ip != a || got[api].ip != b || got[raw].ip.IsValid() || got[release].ip.IsValid() || got[release].status != "缺下载链接" {
		t.Fatal(ctx.Err(), got)
	}
	if len(tickets) != 2 || <-tickets != a || <-tickets != b {
		t.Fatal("wrong ticket fallback order")
	}
	if c := x.selectAsset(ctx, choice{}, got[api], choice{}, true); c.ip.IsValid() || len(tickets) != 1 || <-tickets != b {
		t.Fatal("missing API fallback")
	}
}

func TestSelectionGraceCancelsBlockedCandidates(t *testing.T) {
	x := offlineExaminer(t)
	x.grace = 0
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	ip := netip.MustParseAddr("140.82.114.3")
	started := make(chan struct{})
	stopped := make(chan struct{})
	x.lookup = func(context.Context, string) []netip.Addr { return []netip.Addr{ip, ip.Next()} }
	x.check = func(ctx context.Context, _ string, candidate netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
		if candidate == ip {
			close(started)
			<-ctx.Done()
			close(stopped)
			return pinprobe.Result{}, ctx.Err()
		}
		select {
		case <-started:
			return measurement(40, 2000), nil
		case <-ctx.Done():
			return pinprobe.Result{}, ctx.Err()
		}
	}
	got := x.selectHost(ctx, api, choice{}, pinprobe.Asset{}, true)
	select {
	case <-stopped:
	case <-ctx.Done():
		t.Fatal("late candidate still running")
	}
	if got.ip != ip.Next() || ctx.Err() != nil {
		t.Fatal(got, ctx.Err())
	}
}

func TestSelectionCancelledSlotNeverStartsProbe(t *testing.T) {
	x := offlineExaminer(t)
	x.slots = make(chan struct{}, 1)
	if !x.enter(context.Background()) {
		t.Fatal("slot unavailable")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	ip := netip.MustParseAddr("140.82.114.3")
	if x.test(ctx, web, ip, pinprobe.Asset{}, 2).ip.IsValid() {
		t.Fatal("cancelled probe succeeded")
	}
	x.leave()
	if x.test(ctx, web, ip, pinprobe.Asset{}, 2).ip.IsValid() || len(x.slots) != 0 {
		t.Fatal("cancelled probe leaked slot")
	}
}
