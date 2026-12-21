//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// During a full web outage, an expired transient quarantine must be
// rechecked by the single rescue rotation instead of the batch
// quick/extended path, while a hard-failed peer still uses the normal
// extended check.
func TestWebOutageRescueCoversExpiredCandidates(t *testing.T) {
	now := time.Now()
	ipExpired := netip.MustParseAddr("140.82.114.10")
	ipHard := netip.MustParseAddr("140.82.114.11")
	g := &group{host: web, main: true, peers: map[netip.Addr]*peer{}}
	c := &cycle{ctx: context.Background(), groups: map[string]*group{web: g}, names: []string{web},
		relay: fakePool{}, events: make(chan event, 16), log: new(timeline),
		pending: map[string][]netip.Addr{}, applied: map[string]netip.Addr{web: localWeb}}
	var recoveries, rechecks atomic.Int32
	c.cfg.recover = func(context.Context, string, netip.Addr) pinprobe.Sample {
		recoveries.Add(1)
		return pinprobe.Sample{Status: "连接超时", TCP: 1500 * time.Millisecond, Elapsed: 1500 * time.Millisecond}
	}
	c.cfg.recheck = func(context.Context, netip.Addr) pinprobe.Sample {
		rechecks.Add(1)
		return pinprobe.Sample{Status: "连接超时", TCP: 4000 * time.Millisecond, Elapsed: 4000 * time.Millisecond}
	}
	g.peers[ipExpired] = &peer{ip: ipExpired, source: "test", mainSite: true, transient: true,
		blocked: now.Add(-time.Second), blockedAt: now.Add(-40 * time.Second), lastTLS: now.Add(-5 * time.Minute),
		lastGoodBody: now.Add(-time.Minute)}
	g.peers[ipHard] = &peer{ip: ipHard, source: "test", mainSite: true, longWeb: true,
		blocked: now.Add(-time.Second), blockedAt: now.Add(-2 * time.Minute)}
	c.heartbeats(g, nil, now)
	select {
	case <-c.events:
	case <-time.After(time.Second):
		t.Fatal("missing rescue event")
	}
	if !g.rescue[ipExpired] || recoveries.Load() != 1 || rechecks.Load() != 0 {
		t.Fatalf("expired transient peer not rescued alone: rescue=%v recover=%d recheck=%d", g.rescue, recoveries.Load(), rechecks.Load())
	}
	// Next tick: the rescue slot is waiting for its interval; only the
	// non-transient peer goes through the normal extended check.
	c.heartbeats(g, nil, now.Add(500*time.Millisecond))
	select {
	case <-c.events:
	case <-time.After(time.Second):
		t.Fatal("missing extended event")
	}
	if rechecks.Load() != 1 || recoveries.Load() != 1 {
		t.Fatalf("normal check count: recover=%d recheck=%d", recoveries.Load(), rechecks.Load())
	}
}

// An expired transient peer that never passed TLS must still be reached by
// the rescue rotation; it must not exclude itself via the normal-order
// approval guard while also being filtered from the batch path.
func TestWebOutageRescueExpiredUnverified(t *testing.T) {
	now := time.Now()
	ip := netip.MustParseAddr("140.82.114.12")
	g := &group{host: web, main: true, peers: map[netip.Addr]*peer{}}
	c := &cycle{ctx: context.Background(), groups: map[string]*group{web: g}, names: []string{web},
		relay: fakePool{}, events: make(chan event, 16), log: new(timeline),
		pending: map[string][]netip.Addr{}, applied: map[string]netip.Addr{web: localWeb}}
	var recoveries, rechecks atomic.Int32
	c.cfg.recover = func(context.Context, string, netip.Addr) pinprobe.Sample {
		recoveries.Add(1)
		return pinprobe.Sample{Status: "连接超时", TCP: 1500 * time.Millisecond, Elapsed: 1500 * time.Millisecond}
	}
	c.cfg.recheck = func(context.Context, netip.Addr) pinprobe.Sample {
		rechecks.Add(1)
		return pinprobe.Sample{Status: "连接超时", TCP: 4000 * time.Millisecond, Elapsed: 4000 * time.Millisecond}
	}
	g.peers[ip] = &peer{ip: ip, source: "test", mainSite: true, transient: true,
		blocked: now.Add(-time.Second), blockedAt: now.Add(-40 * time.Second)}
	c.heartbeats(g, nil, now)
	select {
	case <-c.events:
	case <-time.After(time.Second):
		t.Fatal("missing rescue event")
	}
	if !g.rescue[ip] || recoveries.Load() != 1 || rechecks.Load() != 0 {
		t.Fatalf("unverified expired peer not rescued: rescue=%v recover=%d recheck=%d", g.rescue, recoveries.Load(), rechecks.Load())
	}
}

// Secondary host DNS refreshes are staggered so the thirty managed domains
// do not start their first heartbeats in the same second after launch.
func TestNonMainHostDNSStaggered(t *testing.T) {
	f := newCampusFixture(t)
	now := time.Now()
	c := f.cfg.begin(context.Background(), winproxy.State{Mode: "direct"}, true, new(timeline), now)
	defer c.close()
	var last time.Time
	count := 0
	for i, h := range c.names {
		if i < len(primaryNames) {
			continue
		}
		g := c.groups[h]
		want := now.Add(initialDNSDelay(i))
		if !g.nextDNS.Equal(want) {
			t.Fatalf("%s nextDNS=%v want=%v", h, g.nextDNS.Sub(now), want.Sub(now))
		}
		if !last.IsZero() && g.nextDNS.Sub(last) != 250*time.Millisecond {
			t.Fatalf("%s nextDNS spacing=%v, want 250ms", h, g.nextDNS.Sub(last))
		}
		last = g.nextDNS
		count++
	}
	if count < 20 {
		t.Fatalf("only %d secondary hosts checked", count)
	}
}
