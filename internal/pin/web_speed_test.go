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

func TestWebThroughputTakesPriorityAndExpires(t *testing.T) {
	c, a, now := peerCase(t)
	g := c.groups[web]
	ip := netip.MustParseAddr("140.82.116.3")
	g.seed([]route.Candidate{{IP: ip}, {IP: netip.MustParseAddr("185.199.110.133")}}, false, now)
	if len(g.peers) != 2 {
		t.Fatal("file IP reached web pool")
	}
	b := g.peers[ip]
	a.sample(now, "正文", pinprobe.Sample{Bytes: 300 << 10, BPS: 31 << 10, TTFB: 100 * time.Millisecond, TLS: 100 * time.Millisecond})
	b.sample(now, "正文", pinprobe.Sample{Bytes: 300 << 10, BPS: 240 << 10, TTFB: 1700 * time.Millisecond, TLS: time.Second, Slow: true})
	if !a.body.Slow || b.body.Slow || c.top(web, now) != b.ip {
		t.Fatal("throughput confused with first byte")
	}
	a.sample(now.Add(time.Second), "正文", pinprobe.Sample{Bytes: 300 << 10, BPS: 100 << 10})
	at := now.Add(4 * time.Second)
	if c.top(web, at) != b.ip {
		t.Fatal("healthy fast IP lost its preference")
	}
	c.receive(event{kind: "下行", host: web, ip: b.ip, s: pinprobe.Sample{BPS: 22 << 10}}, at)
	if !b.healthy(at) || !b.content(at) || c.top(web, at) != a.ip || !strings.Contains(b.recentSpeed(at), "22.0") {
		t.Fatal("active slowdown not applied correctly")
	}
	if b.observed(at.Add(30*time.Second)) || b.recentSpeed(at.Add(30*time.Second)) != "暂无样本" {
		t.Fatal("stale passive reading")
	}
	b.sample(at, "正文", pinprobe.Sample{Status: "正文停滞"})
	c.observeWeb(g, b, 2<<20, at.Add(time.Second))
	if b.content(at) || b.observed(at.Add(time.Second)) || b.healthy(at) {
		t.Fatal("quarantine overwritten by old flow")
	}
	a.sample(now.Add(80*time.Second), "TLS", pinprobe.Sample{})
	if a.content(now.Add(92 * time.Second)) {
		t.Fatal("certificate heartbeat prolonged old body")
	}
}
func TestWebSampleCadence(t *testing.T) {
	c, p, now := peerCase(t)
	g := c.groups[web]
	c.started = now
	p.sample(now, "正文", pinprobe.Sample{Bytes: 300 << 10, BPS: 200 << 10})
	ready := []*peer{p}
	if c.webSample(g, ready, now.Add(29*time.Second)) != nil || c.webSample(g, ready, now.Add(30*time.Second)) != p {
		t.Fatal("gentle refresh")
	}
	c.cfg.fast = true
	if c.webSample(g, ready, now.Add(15*time.Second)) != p {
		t.Fatal("fast refresh")
	}
	c.started = now.Add(-5 * time.Minute)
	if c.webSample(g, ready, now.Add(30*time.Second)) != nil {
		t.Fatal("idle checks too frequent")
	}
}
func TestSharedFileOutageRequiresSeparateCredentials(t *testing.T) {
	c, _, now := peerCase(t)
	c.applied = nil
	for _, h := range fileHosts {
		g := &group{host: h, main: true, peers: make(map[netip.Addr]*peer)}
		c.groups[h] = g
		c.names = append(c.names, h)
		for i := byte(108); i <= 111; i++ {
			ip := netip.AddrFrom4([4]byte{185, 199, i, 133})
			g.seed([]route.Candidate{{IP: ip}}, false, now)
			p := g.peers[ip]
			for range 2 {
				p.sample(now, "TLS", pinprobe.Sample{Status: "连接超时"})
			}
		}
	}
	c.cfg.beat = func(context.Context, string, netip.Addr) pinprobe.Sample {
		return pinprobe.Sample{TLS: time.Millisecond}
	}
	if !c.recoverFiles(now) || c.tlsJobs != 0 {
		t.Fatal("no backoff")
	}
	at := now.Add(7 * time.Second)
	if !c.recoverFiles(at) || c.tlsJobs != 1 || !c.recoverFiles(at.Add(9*time.Second)) || c.tlsJobs != 1 {
		t.Fatal("expected a single grouped retry")
	}
	e := <-c.events
	if e.host != raw {
		t.Fatal(e.host)
	}
	c.receive(e, at)
	if c.cdn.outage {
		t.Fatal("recovery did not wake other file hosts")
	}
	pins, _ := c.mappings(at, false)
	if pins[raw] != hostfile.RelayAddr(raw) || pins[release].IsValid() || pins[avatarHost].IsValid() {
		t.Fatal("invalid trust sharing", pins)
	}
	for _, h := range []string{release, avatarHost} {
		g := c.groups[h]
		if p := g.peers[e.ip]; p.healthy(at) || p.nextTLS != at {
			t.Fatal("wrong group wakeup", h)
		}
		c.heartbeats(g, nil, at)
		if c.tlsJobs != 1 {
			t.Fatal("sibling recovery deferred")
		}
		r := <-c.events
		if r.host != h || r.ip != e.ip {
			t.Fatal("wrong sibling address")
		}
		if h == avatarHost {
			r.s.Status = "证书失败"
		}
		c.receive(r, at.Add(time.Second))
	}
	pins, pool := c.mappings(at.Add(time.Second), false)
	if pins[raw] == pins[release] || pins[avatarHost].IsValid() || !slices.Equal(pool[release], []netip.Addr{e.ip}) {
		t.Fatal("bad certificate or shared loopback", pins)
	}
}
func TestSameFailureDoesNotFloodLog(t *testing.T) {
	now := time.Now()
	p := new(peer)
	if !p.logSample(now, "连接超时") || p.logSample(now.Add(29*time.Second), "连接超时") || p.quietCount != 1 || !p.logSample(now.Add(time.Minute), "连接超时") || !p.logSample(now.Add(time.Minute), "证书失败") || !p.logSample(now.Add(time.Minute), "") {
		t.Fatal("failed to retain changes or suppress repeats")
	}
}
