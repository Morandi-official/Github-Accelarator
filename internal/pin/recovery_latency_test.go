//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

func rowStatus(rows []pinview.Row, host string) string {
	for _, r := range rows {
		if r.Host == host {
			return r.Status
		}
	}
	return ""
}

// A single transient TLS or body failure must be rechecked quickly instead
// of leaving a proven row in "波动" or "仅握手" for 7-15 seconds.
func TestTransientFailureRechecksWithinFiveSeconds(t *testing.T) {
	c, p, now := peerCase(t)
	p.sample(now, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 100 * time.Millisecond})
	p.sample(now, "正文", pinprobe.Sample{Bytes: 300 << 10, BPS: 200 << 10, TTFB: 200 * time.Millisecond})
	at := now.Add(time.Second)
	p.sample(at, "TLS", pinprobe.Sample{Status: "连接超时", TCP: 2 * time.Second})
	if row, ok := c.row(web, at); ok || row.Status != "波动" {
		t.Fatalf("single miss not shown as transient: %+v ok=%v", row, ok)
	}
	if d := p.nextTLS.Sub(at); d <= 0 || d > 5*time.Second {
		t.Fatalf("TLS recheck in %v, want <= 5s", d)
	}
	restored := at.Add(p.nextTLS.Sub(at))
	p.sample(restored, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 100 * time.Millisecond})
	if row, ok := c.row(web, restored); !ok || row.Status != "接力中" {
		t.Fatalf("row did not recover after recheck: %+v ok=%v", row, ok)
	}
	p.sample(restored, "正文", pinprobe.Sample{Status: "连接超时", TCP: 4 * time.Second})
	if row, ok := c.row(web, restored); ok || row.Status != "仅握手" {
		t.Fatalf("body failure not shown as unverified: %+v ok=%v", row, ok)
	}
	if d := p.nextBody.Sub(restored); d <= 0 || d > 5*time.Second {
		t.Fatalf("body retry in %v, want <= 5s", d)
	}
	bodyAt := restored.Add(p.nextBody.Sub(restored))
	p.sample(bodyAt, "正文", pinprobe.Sample{Bytes: 300 << 10, BPS: 200 << 10, TTFB: 200 * time.Millisecond})
	if row, ok := c.row(web, bodyAt); !ok || row.Status != "接力中" {
		t.Fatalf("row did not recover after body retry: %+v ok=%v", row, ok)
	}
}

// A recovered shared edge address wakes only domains whose own last
// certificate probe failed transiently; hard trust failures stay paused.
func TestWakeSharedOnlyTransientSiblings(t *testing.T) {
	now := time.Now()
	ip := netip.MustParseAddr("185.199.109.133")
	const other = "objects.githubusercontent.com"
	rawGroup := &group{host: raw, main: true, peers: map[netip.Addr]*peer{}}
	otherGroup := &group{host: other, peers: map[netip.Addr]*peer{}}
	c := &cycle{ctx: context.Background(), groups: map[string]*group{raw: rawGroup, other: otherGroup},
		names: []string{raw, other}, log: new(timeline)}
	soft := &peer{ip: ip, blocked: now.Add(30 * time.Second), blockedAt: now, transient: true,
		pulse: pinprobe.Sample{Status: "连接超时"}}
	otherGroup.peers[ip] = soft
	c.wakeShared(raw, ip, now)
	if !soft.blocked.Equal(now) || !soft.nextTLS.Equal(now) || !soft.nextBody.Equal(now) {
		t.Fatalf("transient sibling was not woken: %+v", soft)
	}
	hard := &peer{ip: ip, blocked: now.Add(time.Minute), blockedAt: now,
		pulse: pinprobe.Sample{Status: "证书失败"}}
	otherGroup.peers[ip] = hard
	c.wakeShared(raw, ip, now)
	if !hard.blocked.After(now) || !hard.nextTLS.IsZero() || !hard.nextBody.IsZero() {
		t.Fatalf("hard failure was woken: %+v", hard)
	}
}

// All web candidates are quarantined during a campus outage. Once the
// route returns, the rescue rotation plus a full body check must make the
// main row green again within five seconds.
func TestWebOutageRecoversWithinFiveSeconds(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := newCampusFixture(t)
		original := f.cfg.lookup
		f.cfg.lookup = func(ctx context.Context, h string, v6 bool) []route.Candidate {
			if h != web {
				return original(ctx, h, v6)
			}
			return []route.Candidate{
				{IP: netip.MustParseAddr("140.82.114.1"), Source: "test"},
				{IP: netip.MustParseAddr("140.82.114.2"), Source: "test"},
				{IP: netip.MustParseAddr("140.82.114.3"), Source: "test"},
			}
		}
		var recovered atomic.Bool
		ok := func() pinprobe.Sample {
			return pinprobe.Sample{TCP: 200 * time.Millisecond, TLS: 400 * time.Millisecond, Elapsed: 600 * time.Millisecond}
		}
		f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			if h != web {
				return pinprobe.Sample{TCP: time.Millisecond, TLS: 2 * time.Millisecond}
			}
			if recovered.Load() {
				return ok()
			}
			select {
			case <-ctx.Done():
				return pinprobe.Sample{Status: "已取消"}
			case <-time.After(2 * time.Second):
			}
			return pinprobe.Sample{Status: "连接超时", TCP: 2 * time.Second, Elapsed: 2 * time.Second}
		}
		f.cfg.recheck = func(ctx context.Context, ip netip.Addr) pinprobe.Sample {
			if recovered.Load() {
				return ok()
			}
			select {
			case <-ctx.Done():
				return pinprobe.Sample{Status: "已取消"}
			case <-time.After(4 * time.Second):
			}
			return pinprobe.Sample{Status: "连接超时", TCP: 4 * time.Second, Elapsed: 4 * time.Second}
		}
		f.cfg.recover = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			if recovered.Load() {
				return ok()
			}
			select {
			case <-ctx.Done():
				return pinprobe.Sample{Status: "已取消"}
			case <-time.After(1500 * time.Millisecond):
			}
			return pinprobe.Sample{Status: "连接超时", TCP: 1500 * time.Millisecond, Elapsed: 1500 * time.Millisecond}
		}
		measure := f.cfg.measure
		f.cfg.measure = func(ctx context.Context, h string, ip netip.Addr, a pinprobe.Asset, css string) pinprobe.Sample {
			if h != web {
				return measure(ctx, h, ip, a, css)
			}
			select {
			case <-ctx.Done():
				return pinprobe.Sample{Status: "已取消"}
			case <-time.After(2500 * time.Millisecond):
			}
			return pinprobe.Sample{Bytes: 336760, BPS: 398563, TTFB: 1679 * time.Millisecond, Elapsed: 2524 * time.Millisecond}
		}
		f.start(false)
		// Let the initial quick checks and extended retries quarantine every
		// candidate, so the short rescue rotation is the only active path.
		for range 30 {
			f.tick()
		}
		if f.pins()[web].IsValid() {
			t.Fatalf("outage unexpectedly kept a web mapping: %v", f.pins())
		}
		recovered.Store(true)
		start := time.Now()
		f.until(func() bool {
			return f.pins()[web] == localWeb && len(f.panel.Rows) > 0 && f.panel.Rows[0].Status == "接力中"
		})
		if elapsed := time.Since(start); elapsed > 5*time.Second {
			t.Fatalf("web recovered in %v, want <= 5s", elapsed)
		}
	})
}

// When many web candidates are quarantined during a campus outage, the
// rescue slot must retry a recently proven body address before older
// candidates that never carried a page, and must not hammer one address
// more than once per reuse window while other candidates wait.
func TestRescuePrefersRecentBodyCandidate(t *testing.T) {
	now := time.Now()
	ipStale := netip.MustParseAddr("140.82.114.10")
	ipBody := netip.MustParseAddr("172.182.252.133")
	ipTLS := netip.MustParseAddr("20.64.190.225")
	g := &group{host: web, main: true, peers: map[netip.Addr]*peer{}}
	c := &cycle{ctx: context.Background(), groups: map[string]*group{web: g}, names: []string{web},
		relay: fakePool{}, events: make(chan event, 16), log: new(timeline),
		pending: map[string][]netip.Addr{}, applied: map[string]netip.Addr{web: localWeb}}
	c.cfg.beat = func(context.Context, string, netip.Addr) pinprobe.Sample {
		return pinprobe.Sample{Status: "连接超时", TCP: 1500 * time.Millisecond, Elapsed: 1500 * time.Millisecond}
	}
	g.peers[ipStale] = &peer{ip: ipStale, source: "test", mainSite: true, transient: true,
		blocked: now.Add(20 * time.Second), blockedAt: now.Add(-10 * time.Second), lastTLS: now.Add(-10 * time.Minute)}
	g.peers[ipTLS] = &peer{ip: ipTLS, source: "test", mainSite: true, transient: true,
		blocked: now.Add(25 * time.Second), blockedAt: now.Add(-5 * time.Second), lastTLS: now.Add(-5 * time.Minute)}
	g.peers[ipBody] = &peer{ip: ipBody, source: "test", mainSite: true, transient: true,
		blocked: now.Add(28 * time.Second), blockedAt: now.Add(-2 * time.Second), lastTLS: now.Add(-2 * time.Minute),
		lastGoodBody: now.Add(-30 * time.Second)}
	step := func(at time.Time, want netip.Addr) {
		t.Helper()
		c.heartbeats(g, nil, at)
		if !g.rescue[want] || c.tlsJobs != 1 {
			t.Fatalf("at %v rescued %v, want %v (jobs=%d)", at.Sub(now), g.rescue, want, c.tlsJobs)
		}
		for ip := range g.rescue {
			if ip != want {
				t.Fatalf("unexpected parallel rescue of %v", ip)
			}
		}
		// Deliver the failed short probe so the next slot can be used.
		select {
		case e := <-c.events:
			c.receive(e, at.Add(500*time.Millisecond))
		case <-time.After(time.Second):
			t.Fatal("missing rescue result")
		}
		if c.tlsJobs != 0 || len(g.rescue) != 0 {
			t.Fatalf("rescue slot not released: jobs=%d rescue=%v", c.tlsJobs, g.rescue)
		}
	}
	// Earliest blocked is the stale candidate, but the recently proven body
	// address must be retried first.
	step(now, ipBody)
	// While the proven address is inside its reuse window, rotate to the
	// remaining candidates instead of probing it every second.
	step(now.Add(time.Second), ipStale)
	step(now.Add(2*time.Second), ipTLS)
	// Once the reuse window expires the proven address wins again.
	step(now.Add(4*time.Second), ipBody)
}

// A shared Fastly edge outage quarantines the three file names. After the
// route returns, the merged short probes must restore all mappings and
// the Raw/avatar rows within five seconds.
func TestFileOutageRecoversWithinFiveSeconds(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := newCampusFixture(t)
		edgeA := netip.MustParseAddr("185.199.108.133")
		edgeB := netip.MustParseAddr("185.199.109.133")
		original := f.cfg.lookup
		f.cfg.lookup = func(ctx context.Context, h string, v6 bool) []route.Candidate {
			if h == raw || h == release || h == avatarHost {
				return []route.Candidate{{IP: edgeA, Source: "test"}, {IP: edgeB, Source: "test"}}
			}
			return original(ctx, h, v6)
		}
		var recovered atomic.Bool
		ok := func() pinprobe.Sample {
			return pinprobe.Sample{TCP: 200 * time.Millisecond, TLS: 220 * time.Millisecond, Elapsed: 420 * time.Millisecond}
		}
		f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			switch h {
			case raw, release, avatarHost:
				if recovered.Load() {
					return ok()
				}
				if h == raw {
					select {
					case <-ctx.Done():
						return pinprobe.Sample{Status: "已取消"}
					case <-time.After(3 * time.Second):
					}
					return pinprobe.Sample{Status: "握手超时", TCP: 100 * time.Millisecond, TLS: 3 * time.Second, Elapsed: 3100 * time.Millisecond}
				}
				select {
				case <-ctx.Done():
					return pinprobe.Sample{Status: "已取消"}
				case <-time.After(2 * time.Second):
				}
				return pinprobe.Sample{Status: "连接超时", TCP: 2 * time.Second, Elapsed: 2 * time.Second}
			}
			return pinprobe.Sample{TCP: time.Millisecond, TLS: 2 * time.Millisecond}
		}
		f.cfg.recover = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			if recovered.Load() {
				return ok()
			}
			select {
			case <-ctx.Done():
				return pinprobe.Sample{Status: "已取消"}
			case <-time.After(1200 * time.Millisecond):
			}
			return pinprobe.Sample{Status: "连接超时", TCP: 1200 * time.Millisecond, Elapsed: 1200 * time.Millisecond}
		}
		measure := f.cfg.measure
		f.cfg.measure = func(ctx context.Context, h string, ip netip.Addr, a pinprobe.Asset, css string) pinprobe.Sample {
			if h == raw || h == avatarHost {
				select {
				case <-ctx.Done():
					return pinprobe.Sample{Status: "已取消"}
				case <-time.After(500 * time.Millisecond):
				}
				return pinprobe.Sample{Bytes: 20521, BPS: 23850, TTFB: 300 * time.Millisecond, Elapsed: 860 * time.Millisecond}
			}
			return measure(ctx, h, ip, a, css)
		}
		f.start(false)
		f.until(func() bool { return strings.Contains(f.panel.Diagnostic, "合并复测") })
		// Advance one interval so a recovery round is in flight when the
		// route returns, matching the worst-case replacement of a stale probe.
		f.tick()
		f.tick()
		recovered.Store(true)
		start := time.Now()
		f.until(func() bool {
			return f.pins()[raw] == hostfile.RelayAddr(raw) && f.pins()[release] == hostfile.RelayAddr(release) &&
				f.pins()[avatarHost] == hostfile.RelayAddr(avatarHost) &&
				rowStatus(f.panel.Rows, raw) == "接力中" && rowStatus(f.panel.Rows, avatarHost) == "接力中"
		})
		if elapsed := time.Since(start); elapsed > 5*time.Second {
			t.Fatalf("file hosts recovered in %v, want <= 5s", elapsed)
		}
		if strings.Contains(f.panel.Title, "文件服务器") {
			t.Fatalf("shared outage still shown after recovery: %s", f.panel.Title)
		}
	})
}
