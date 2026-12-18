// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

// Fastly edges observed on one campus network ranged from 58 KiB/s to
// 3.2 MiB/s. Ranking must keep the faster edges ahead of a slower one
// instead of tying them at the same bonus cap.
func TestFileEdgeThroughputOrdersRelayPicks(t *testing.T) {
	now := time.Now()
	g := &group{host: release, peers: map[netip.Addr]*peer{}}
	add := func(ip string, bps int64) *peer {
		p := &peer{ip: netip.MustParseAddr(ip)}
		p.sample(now, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 200 * time.Millisecond})
		p.sample(now, "正文", pinprobe.Sample{Bytes: 512 << 10, BPS: bps, TTFB: 300 * time.Millisecond, TLS: 200 * time.Millisecond})
		g.peers[p.ip] = p
		return p
	}
	slow := add("185.199.110.133", 58<<10)
	fast := add("185.199.108.133", 3200<<10)
	medium := add("185.199.109.133", 1024<<10)
	picks := relayPicks(g.ranked(now), now)
	want := []netip.Addr{fast.ip, medium.ip, slow.ip}
	if !slices.Equal(picks, want) {
		t.Fatalf("relay picks %v, want fastest first %v", picks, want)
	}
	if !fast.preferred(now) || !medium.preferred(now) {
		t.Fatal("fast edges lost preferred status")
	}
}

func hostCase(t *testing.T, host string, main bool, now time.Time) (*cycle, *group) {
	t.Helper()
	g := &group{host: host, main: main, peers: map[netip.Addr]*peer{}}
	c := &cycle{ctx: context.Background(), groups: map[string]*group{host: g}, names: []string{host},
		relay: fakePool{}, events: make(chan event, 4), log: new(timeline),
		pending: map[string][]netip.Addr{}, applied: map[string]netip.Addr{}}
	return c, g
}

// A page load can reveal a slow edge within seconds even when its periodic
// body sample still looks acceptable. The next connection must prefer the
// other endpoint, and the slow edge must be re-measured soon.
func TestFileEdgeLiveObservationDemotesSlowEdge(t *testing.T) {
	now := time.Now()
	c, g := hostCase(t, release, true, now)
	fast := &peer{ip: netip.MustParseAddr("185.199.108.133")}
	slow := &peer{ip: netip.MustParseAddr("185.199.110.133")}
	for _, p := range []*peer{fast, slow} {
		p.sample(now, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 200 * time.Millisecond})
	}
	fast.sample(now, "正文", pinprobe.Sample{Bytes: 512 << 10, BPS: 2 << 20, TTFB: 300 * time.Millisecond, TLS: 200 * time.Millisecond})
	slow.sample(now, "正文", pinprobe.Sample{Bytes: 512 << 10, BPS: 512 << 10, TTFB: 300 * time.Millisecond, TLS: 200 * time.Millisecond})
	g.peers[fast.ip], g.peers[slow.ip] = fast, slow
	if c.top(release, now) != fast.ip {
		t.Fatal("initial order did not prefer the faster edge")
	}
	at := now.Add(time.Second)
	c.receive(event{kind: "下行", host: release, ip: slow.ip, s: pinprobe.Sample{BPS: 24 << 10}}, at)
	if slow.preferred(at) || !slow.slow(at) || slow.activeBPS != 24<<10 {
		t.Fatal("slow live transfer not demoted")
	}
	if slow.nextBody.After(at.Add(15 * time.Second)) {
		t.Fatal("slow edge not scheduled for re-measure")
	}
	if !strings.Contains(strings.Join(c.log.lines, "\n"), "活跃下行偏慢") {
		t.Fatal("missing slow observation log")
	}
	ranked := g.ranked(at)
	if len(ranked) < 2 || ranked[0] != fast {
		t.Fatal("ranking did not put the fast edge first", ranked)
	}
	if picks := relayPicks(ranked, at); len(picks) == 0 || picks[0] != fast.ip {
		t.Fatal("relay picks did not start with the fast edge", picks)
	}
	// The demotion outlives the 30-second observation window and is not
	// cleared by a single-stream body sample: on campus edges that
	// collapsed under a 16-stream page load still returned 200-340 KiB/s
	// for one 87 KB CSS file, which previously re-preferred the slow edge
	// within seconds and made every other connection land on it again.
	later := at.Add(40 * time.Second)
	if slow.observed(later) || !slow.slow(later) || slow.preferred(later) {
		t.Fatal("slow demotion expired before fresh evidence")
	}
	restored := later.Add(time.Second)
	c.receive(event{kind: "正文", host: release, ip: slow.ip, s: pinprobe.Sample{Bytes: 512 << 10, BPS: 2 << 20, TTFB: 300 * time.Millisecond}}, restored)
	if slow.preferred(restored) || !slow.slow(restored) || slow.demoted.IsZero() {
		t.Fatal("single-stream body sample cleared a live slow demotion")
	}
	// Without fast live traffic the demotion does not expire on a timer.
	long := at.Add(30 * time.Minute)
	if !slow.slow(long) || slow.preferred(long) {
		t.Fatal("slow demotion expired without fast live traffic")
	}
	// A fast live transfer also clears the demotion.
	c.receive(event{kind: "下行", host: release, ip: slow.ip, s: pinprobe.Sample{BPS: 10 << 10}}, restored.Add(time.Second))
	if slow.preferred(restored.Add(time.Second)) {
		t.Fatal("slow live transfer did not demote again")
	}
	recovered := restored.Add(2 * time.Second)
	c.receive(event{kind: "下行", host: release, ip: slow.ip, s: pinprobe.Sample{BPS: 2 << 20}}, recovered)
	if !slow.preferred(recovered) || slow.slow(recovered) || slow.rate(recovered) != 2<<20 {
		t.Fatal("fast live transfer did not restore preference")
	}
}

// A probe timeout must not wipe a demotion earned by a slow live page
// load, otherwise the address returns to the front as soon as the short
// quarantine ends.
func TestQuarantineKeepsLiveSlowDemotion(t *testing.T) {
	now := time.Now()
	c, g := hostCase(t, release, true, now)
	p := &peer{ip: netip.MustParseAddr("185.199.110.133")}
	p.sample(now, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 200 * time.Millisecond})
	p.sample(now, "正文", pinprobe.Sample{Bytes: 512 << 10, BPS: 2 << 20, TTFB: 300 * time.Millisecond, TLS: 200 * time.Millisecond})
	g.peers[p.ip] = p
	other := &peer{ip: netip.MustParseAddr("185.199.108.133")}
	other.sample(now, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 200 * time.Millisecond})
	other.sample(now, "正文", pinprobe.Sample{Bytes: 512 << 10, BPS: 2 << 20, TTFB: 300 * time.Millisecond, TLS: 200 * time.Millisecond})
	g.peers[other.ip] = other
	at := now.Add(time.Second)
	c.receive(event{kind: "下行", host: release, ip: p.ip, s: pinprobe.Sample{BPS: 24 << 10}}, at)
	if p.demoted.IsZero() {
		t.Fatal("slow live transfer not demoted")
	}
	p.quarantine(at, 30*time.Second, true)
	if p.demoted.IsZero() {
		t.Fatal("quarantine cleared live slow demotion")
	}
	after := at.Add(31 * time.Second)
	p.sample(after, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 200 * time.Millisecond})
	c.receive(event{kind: "正文", host: release, ip: p.ip, s: pinprobe.Sample{Bytes: 512 << 10, BPS: 2 << 20, TTFB: 300 * time.Millisecond, TLS: 200 * time.Millisecond}}, after)
	if !p.healthy(after) || !p.content(after) {
		t.Fatal("peer did not recover after quarantine")
	}
	if p.preferred(after) || !p.slow(after) {
		t.Fatal("recovered peer jumped ahead of the fast edge without live traffic")
	}
}

// A slow live transfer used to leave the only usable edge marked "传输慢"
// forever while the user was idle: the relay already sends traffic to that
// edge, so no new fast live reading arrives to clear the flag. A fresh
// full-body sample above the live threshold must restore the normal status
// when no other preferred edge exists.
func TestSoleDemotedEdgeRecoversAfterFastBodyProbe(t *testing.T) {
	now := time.Now()
	c, g := hostCase(t, assetsHost, true, now)
	c.applied[assetsHost] = hostfile.RelayAddr(assetsHost)
	p := &peer{ip: netip.MustParseAddr("185.199.111.215")}
	p.sample(now, "TLS", pinprobe.Sample{TCP: 70 * time.Millisecond, TLS: 80 * time.Millisecond})
	p.sample(now, "正文", pinprobe.Sample{Bytes: 87305, BPS: 343389, TTFB: 236 * time.Millisecond, TLS: 80 * time.Millisecond})
	g.peers[p.ip] = p
	at := now.Add(time.Second)
	c.receive(event{kind: "下行", host: assetsHost, ip: p.ip, s: pinprobe.Sample{BPS: 34 << 10}}, at)
	if p.demoted.IsZero() || !p.slow(at) {
		t.Fatal("slow live transfer not demoted")
	}
	c.receive(event{kind: "正文", host: assetsHost, ip: p.ip, s: pinprobe.Sample{Bytes: 87305, BPS: 58 << 10, TTFB: 300 * time.Millisecond, TLS: 80 * time.Millisecond}}, at.Add(time.Second))
	if p.demoted.IsZero() || p.preferred(at.Add(time.Second)) {
		t.Fatal("slow body sample cleared demotion")
	}
	fresh := at.Add(16 * time.Second)
	c.receive(event{kind: "正文", host: assetsHost, ip: p.ip, s: pinprobe.Sample{Bytes: 87305, BPS: 343389, TTFB: 236 * time.Millisecond, TLS: 80 * time.Millisecond}}, fresh)
	if !p.demoted.IsZero() || p.slow(fresh) || !p.preferred(fresh) {
		t.Fatal("sole edge stayed demoted after fresh fast body sample")
	}
	row, ok := c.row(assetsHost, fresh)
	if !ok || row.Status != "接力中" || row.Speed != "335.3 KiB/s" {
		t.Fatalf("sole recovered edge not shown as normal: %+v ok=%v", row, ok)
	}
}

// Only hosts whose body sample is large enough give a meaningful rate.
// Small README or avatar replies are dominated by first-byte latency.
func TestFileBodyProbeSlowThresholdOnlyForLargeSamples(t *testing.T) {
	for _, tc := range []struct {
		host  string
		bytes int
		bps   int64
		slow  bool
	}{
		{release, 512 << 10, 58 << 10, true},
		{assetsHost, 87305, 58 << 10, true},
		{raw, 20521, 28 << 10, false},
	} {
		t.Run(tc.host, func(t *testing.T) {
			now := time.Now()
			c, g := hostCase(t, tc.host, true, now)
			ip := netip.MustParseAddr("185.199.108.133")
			g.seed([]route.Candidate{{IP: ip}}, false, now)
			p := g.peers[ip]
			p.sample(now, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 200 * time.Millisecond})
			c.receive(event{kind: "正文", host: tc.host, ip: ip, s: pinprobe.Sample{Bytes: tc.bytes, BPS: tc.bps, TTFB: 300 * time.Millisecond}}, now)
			if p.body.Slow != tc.slow {
				t.Fatalf("slow=%v, want %v", p.body.Slow, tc.slow)
			}
			if tc.slow && p.preferred(now) {
				t.Fatal("slow body edge stayed preferred")
			}
		})
	}
}

// Hosts without a body probe still get live throughput ordering from the
// relay, so a fast endpoint wins the next connection over a stalled one.
func TestObservedThroughputOrdersContentlessHosts(t *testing.T) {
	now := time.Now()
	const host = "camo.githubusercontent.com"
	c, g := hostCase(t, host, false, now)
	fast := &peer{ip: netip.MustParseAddr("185.199.108.133")}
	slow := &peer{ip: netip.MustParseAddr("185.199.110.133")}
	for _, p := range []*peer{fast, slow} {
		p.sample(now, "TLS", pinprobe.Sample{TCP: 100 * time.Millisecond, TLS: 200 * time.Millisecond})
	}
	g.peers[fast.ip], g.peers[slow.ip] = fast, slow
	at := now.Add(time.Second)
	c.receive(event{kind: "下行", host: host, ip: fast.ip, s: pinprobe.Sample{BPS: 2 << 20}}, at)
	c.receive(event{kind: "下行", host: host, ip: slow.ip, s: pinprobe.Sample{BPS: 16 << 10}}, at)
	if fast.score(at) <= slow.score(at) {
		t.Fatal("observed throughput not reflected in score")
	}
	ranked := g.ranked(at)
	if len(ranked) != 2 || ranked[0] != fast {
		t.Fatal("ranking did not prefer the fast endpoint", ranked)
	}
}
