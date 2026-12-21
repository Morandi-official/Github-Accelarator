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

type fakePool struct{}

func (fakePool) CountHost(string) uint64 { return 0 }
func (fakePool) Close()                  {}
func peerCase(t *testing.T) (*cycle, *peer, time.Time) {
	t.Helper()
	now := time.Now()
	ip := netip.MustParseAddr("140.82.114.3")
	g := &group{host: web, main: true, peers: map[netip.Addr]*peer{}}
	g.seed([]route.Candidate{{IP: ip, Source: "历史"}, {IP: localWeb}, {IP: netip.MustParseAddr("2606:50c0:8000::154")}}, false, now)
	if len(g.peers) != 1 {
		t.Fatal("loopback or unrouted v6 seed accepted")
	}
	c := &cycle{ctx: context.Background(), groups: map[string]*group{web: g}, names: []string{web}, relay: fakePool{}, events: make(chan event, 2), log: new(timeline), pending: map[string][]netip.Addr{}, applied: map[string]netip.Addr{web: localWeb}}
	return c, g.peers[ip], now
}

func TestWithdrawUnusableRelayUntilRevalidation(t *testing.T) {
	c, p, now := peerCase(t)
	if pins, _ := c.mappings(now, false); len(pins) > 0 {
		t.Fatal("history alone cannot authorize a mapping")
	}
	p.sample(now, "TLS", pinprobe.Sample{TLS: time.Second})
	p.sample(now, "正文", pinprobe.Sample{Bytes: 70 << 10, BPS: 40 << 10})
	if !p.content(now) {
		t.Fatal("sample not recognized")
	}
	p.sample(now, "TLS", pinprobe.Sample{Status: "TCP 超时"})
	if !p.healthy(now) {
		t.Fatal("single heartbeat loss erased mapping")
	}
	p.sample(now, "TLS", pinprobe.Sample{Status: "TLS 超时"})
	p.sample(now, "接力", pinprobe.Sample{Elapsed: time.Millisecond})
	for _, d := range []time.Duration{time.Second, 61 * time.Second} {
		pins, pool := c.mappings(now.Add(d), false)
		if pins[web].IsValid() || len(pool[web]) != 0 {
			t.Fatal("loopback hosts must be withdrawn with the last route")
		}
		if r, ok := c.row(web, now.Add(d)); ok || r.IP != "—" {
			t.Fatal(r)
		}
	}
	if pins, _ := c.mappings(now, true); len(pins) != 0 {
		t.Fatal("retained a stale peer on exit")
	}
	if pins, _ := c.mappings(now.Add(staleLimit), false); len(pins) != 0 {
		t.Fatal("stale pin did not expire")
	}
	p.sample(now.Add(62*time.Second), "TLS", pinprobe.Sample{TLS: time.Second})
	if !p.healthy(now.Add(62*time.Second)) || p.content(now.Add(62*time.Second)) {
		t.Fatal("TLS recovery cannot prove body transfer")
	}
	p.sample(now.Add(63*time.Second), "正文", pinprobe.Sample{Status: "内容不符"})
	if pins, _ := c.mappings(now.Add(64*time.Second), false); len(pins) > 0 {
		t.Fatal("stale after hard trust failure")
	}
}

func TestNoReadyPeerTriggersBoundedRescue(t *testing.T) {
	for _, status := range []string{"接力失败", "证书失败", "内容不符", "正文停滞"} {
		t.Run(status, func(t *testing.T) {
			c, p, now := peerCase(t)
			g := c.groups[web]
			c.cfg.beat = func(context.Context, string, netip.Addr) pinprobe.Sample { return pinprobe.Sample{TLS: time.Second} }
			p.sample(now, "TLS", pinprobe.Sample{TLS: time.Second})
			kind := "正文"
			if status == "接力失败" {
				kind = "接力"
			}
			p.sample(now, kind, pinprobe.Sample{Status: status})
			c.heartbeats(g, nil, now.Add(500*time.Millisecond))
			if c.tlsJobs != 0 {
				t.Fatal("immediate retry loop")
			}
			c.heartbeats(g, nil, now.Add(1500*time.Millisecond))
			if status != "接力失败" {
				if c.tlsJobs != 0 {
					t.Fatal("retried known bad response early")
				}
				return
			}
			if c.tlsJobs != 1 {
				t.Fatal("no recovery probe")
			}
			c.receive(<-c.events, now.Add(10*time.Second))
			if !p.healthy(now.Add(10*time.Second)) || c.tlsJobs != 0 {
				t.Fatal("verified rescue failed")
			}
		})
	}
}

func TestRealTransferOutranksQuickHandshake(t *testing.T) {
	c, p, now := peerCase(t)
	g := c.groups[web]
	p.sample(now, "正文", pinprobe.Sample{Bytes: 1 << 17, BPS: 128 << 10, TLS: time.Second})
	fastTLS := &peer{mainSite: true, ip: netip.MustParseAddr("20.205.243.166")}
	fastTLS.sample(now, "正文", pinprobe.Sample{Bytes: 1 << 17, BPS: 12 << 10, TLS: time.Millisecond, Slow: true})
	better := &peer{mainSite: true, ip: netip.MustParseAddr("140.82.113.3")}
	better.sample(now, "正文", pinprobe.Sample{Bytes: 1 << 17, BPS: 3 << 20, TLS: time.Second})
	g.peers[fastTLS.ip] = fastTLS
	g.peers[better.ip] = better
	_, pool := c.mappings(now, false)
	if !slices.Equal(pool[web], []netip.Addr{better.ip, p.ip}) {
		t.Fatal("fast but stalled TLS diluted healthy pool", pool)
	}
	better.sample(now, "正文", pinprobe.Sample{Status: "正文停滞"})
	if _, pool = c.mappings(now, false); pool[web][0] != p.ip || slices.Contains(pool[web], better.ip) {
		t.Fatal("stalled body still selected", pool)
	}
	p.sample(now, "正文", pinprobe.Sample{Status: "正文停滞"})
	if row, ok := c.row(web, now); !ok || row.Status != "传输慢" || !strings.Contains(row.Speed, "KiB/s") {
		t.Fatal(row)
	}
}

func TestDiagnosticsReportNoTicketOrCSS(t *testing.T) {
	c, p, now := peerCase(t)
	p.sample(now, "正文", pinprobe.Sample{CSS: "/assets/confidential.css", BPS: 128 << 10, Elapsed: time.Second, Bytes: 1 << 17})
	for range 700 {
		c.log.log(now, "已复测")
	}
	if len(c.log.lines) > 320 {
		t.Fatal("unbounded events")
	}
	report := sampleReport(p.body)
	if strings.Contains(report, "confidential") || !strings.Contains(report, "字节=131072") {
		t.Fatal("unexpected sample details")
	}
}
