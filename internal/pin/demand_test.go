// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

func TestDemandRechecksOnlyTransientPeers(t *testing.T) {
	c, p, now := peerCase(t)
	c.applied = nil
	g := c.groups[web]
	g.nextDNS = now.Add(time.Minute)
	p.sample(now, "TLS", pinprobe.Sample{})
	p.sample(now, "接力", pinprobe.Sample{Status: "接力失败"})
	for i, status := range []string{"证书失败", "内容不符", "正文停滞", pinprobe.NoWebHeaders} {
		ip := netip.AddrFrom4([4]byte{140, 82, 114, byte(10 + i)})
		g.seed([]route.Candidate{{IP: ip}}, false, now)
		bad := g.peers[ip]
		bad.sample(now, "正文", pinprobe.Sample{Status: status})
		bad.sample(now.Add(time.Second), "接力", pinprobe.Sample{Status: "接力失败"})
	}
	calls := 0
	c.cfg.demand = func(ips []netip.Addr) bool {
		calls++
		return len(ips) == 5 && slices.Contains(ips, p.ip)
	}
	c.cfg.beat = func(context.Context, string, netip.Addr) pinprobe.Sample {
		return pinprobe.Sample{TLS: time.Millisecond}
	}
	at := now.Add(11 * time.Second)
	c.pollDemand(at)
	c.pollDemand(at.Add(time.Second))
	if calls != 1 || g.nextDNS != at || p.healthy(at) || p.blocked != at {
		t.Fatal(calls, g.nextDNS, p)
	}
	for _, peer := range g.peers {
		if peer != p && peer.blocked != now.Add(time.Minute) {
			t.Fatal("shortened trust or content quarantine")
		}
	}
	c.heartbeats(g, nil, at)
	if c.tlsJobs != 1 {
		t.Fatal(c.tlsJobs)
	}
	c.receive(<-c.events, at.Add(time.Second))
	if !p.healthy(at.Add(time.Second)) || p.content(at.Add(time.Second)) {
		t.Fatal("fresh TLS may restore relay, not prove HTML")
	}
}

func TestProbeLimitsAndCooldown(t *testing.T) {
	for _, tc := range []struct {
		fast, demand   bool
		limit, seconds int
	}{{false, false, 4, 30}, {false, true, 6, 30}, {true, false, 8, 15}} {
		c, p, now := peerCase(t)
		c.cfg.fast = tc.fast
		c.cfg.beat = func(context.Context, string, netip.Addr) pinprobe.Sample {
			return pinprobe.Sample{Status: "连接超时"}
		}
		c.cfg.recheck = func(context.Context, netip.Addr) pinprobe.Sample { return pinprobe.Sample{} }
		c.events = make(chan event, 32)
		g := c.groups[web]
		for i := range 18 {
			g.seed([]route.Candidate{{IP: netip.AddrFrom4([4]byte{140, 82, 114, byte(20 + i)})}}, false, now)
		}
		if tc.demand {
			c.requestWeb(now)
		}
		c.heartbeats(g, nil, now)
		if c.tlsJobs != tc.limit {
			t.Fatal("unexpected concurrency", c.tlsJobs, tc)
		}
		for c.tlsJobs > 0 {
			c.receive(<-c.events, now)
		}
		p.record(now, "接力", pinprobe.Sample{Status: "接力失败"}, tc.fast)
		if p.blocked.Sub(now) != time.Duration(tc.seconds)*time.Second {
			t.Fatal(p.blocked.Sub(now))
		}
		c.requestWeb(now)
		if !tc.demand && p.blocked != now.Add(10*time.Second) {
			t.Fatal("grace period incorrect")
		}
	}
}

func TestBodyProgressAndPartialOutage(t *testing.T) {
	c, p, now := peerCase(t)
	for _, h := range primaryNames[1:] {
		c.groups[h] = &group{host: h, main: true, status: "连接超时", peers: map[netip.Addr]*peer{}, nextDNS: now.Add(time.Minute)}
		c.names = append(c.names, h)
	}
	c.edgeStatus = "Edge 超时"
	c.offered.Store(map[string][]netip.Addr{web: {p.ip}})
	p.sample(now, "TLS", pinprobe.Sample{})
	p.bodyBusy = true
	c.bodyJobs = 1
	c.receive(event{host: web, kind: "首段", ip: p.ip, s: pinprobe.Sample{Bytes: 64 << 10}}, now)
	v := c.view(now)
	if v.CanKeep || !strings.Contains(v.Title, "64 KiB") || v.Rows[0].Status != "正文已开始" {
		t.Fatal(v.Title, v.CanKeep, v.Rows[0])
	}
	c.receive(event{host: web, kind: "正文", ip: p.ip, s: pinprobe.Sample{Bytes: 320 << 10}}, now)
	for i := range 200 {
		c.log.log(now, "event-%03d", i)
	}
	v = c.view(now)
	if !v.Gentle || !v.CanKeep || !strings.Contains(v.Title, "部分资源不可用") || !strings.Contains(v.Detail, "头像") || !strings.Contains(v.Diagnostic, "Edge 超时") || !strings.Contains(v.DomainReport, "下次") || !strings.Contains(v.DomainReport, "源码") {
		t.Fatal(v.Title, v.Detail, v.DomainReport)
	}
	if strings.Count(v.Diagnostic, "event-") != 100 || !strings.Contains(v.Diagnostic, "event-199") {
		t.Fatal("wrong event window")
	}
}

func TestEmptyObjectsDNSIsQuiet(t *testing.T) {
	c, _, now := peerCase(t)
	g := &group{host: "objects.github.com", peers: map[netip.Addr]*peer{}}
	c.groups[g.host] = g
	c.dnsJobs++
	c.receive(event{host: g.host, kind: "DNS"}, now)
	if g.nextDNS.Sub(now) < 10*time.Minute || len(c.log.lines) != 0 {
		t.Fatal("empty name causes repeated work")
	}
}
