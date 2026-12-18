// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"fmt"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

const (
	slowWebBPS  int64 = 60 << 10
	slowEdgeBPS int64 = 128 << 10
)

// A slow first byte is a latency cost. Once a full sample is available,
// distinguish it from slow sustained throughput.
func slowWeb(s pinprobe.Sample) bool {
	return s.First64 > 8*time.Second || s.BPS > 0 && s.BPS < slowWebBPS || s.BPS == 0 && s.Slow
}

// An observed stream can change priority, never prove a valid response.
// Drop measurements when a given endpoint is quarantined.
func (p *peer) observed(now time.Time) bool {
	return p.activeBPS > 0 && now.Sub(p.activeAt) < 30*time.Second && p.activeAt.After(p.lastBody)
}
func (p *peer) slow(now time.Time) bool {
	limit := slowEdgeBPS
	if p.mainSite {
		limit = slowWebBPS
	}
	if p.observed(now) {
		return p.activeBPS < limit
	}
	if p.body.Slow {
		return true
	}
	// A slow live transfer stays demoted until live traffic on the same
	// address is fast again. A single-stream body sample cannot prove
	// multiplexed throughput: edges seen collapsing at 24-80 KiB/s under
	// a browser page load still reported 200-340 KiB/s for one 87 KB
	// CSS file. Probe timeouts and quarantine do not clear it either.
	return !p.demoted.IsZero()
}

// A demotion only affects routing while another preferred edge can take
// the next connection. When no other edge is preferred, the relay already
// sends traffic to this address, so an idle client never produces the fast
// live reading needed to clear the flag and the row stays "传输慢" even
// though fresh full-body probes are fast. In that case a fresh body sample
// above the live threshold restores the normal status. When another
// preferred edge exists, the demotion stays sticky as before.
func (c *cycle) recoverDemotion(g *group, p *peer, now time.Time) {
	if p.demoted.IsZero() || !p.healthy(now) || !p.content(now) || !p.lastBody.After(p.demoted) {
		return
	}
	limit := slowEdgeBPS
	if p.mainSite {
		limit = slowWebBPS
	}
	if p.body.BPS < limit {
		return
	}
	for _, q := range g.peers {
		if q != p && q.preferred(now) {
			return
		}
	}
	p.demoted = time.Time{}
	c.log.log(now, "%s %s 无其他优先地址，正文复测达标，解除偏慢标记", g.host, p.ip)
}
func (p *peer) rate(now time.Time) int64 {
	if p.observed(now) {
		return p.activeBPS
	}
	return p.body.BPS
}
func (p *peer) preferred(now time.Time) bool {
	if !p.content(now) || p.slow(now) {
		return false
	}
	if !p.mainSite {
		return p.misses == 0
	}
	// A failed main-site heartbeat only means one new handshake did not
	// complete; it does not invalidate the last full body transfer. Keep
	// the address preferred until a body sample fails or a second miss
	// quarantines it.
	return (now.Sub(p.lastBody) < time.Minute || p.observed(now)) && p.ok*2 >= p.bad
}
func (p *peer) recentSpeed(now time.Time) string {
	if p.observed(now) {
		return "下行估计 " + rateText(p.activeBPS)
	}
	if p.content(now) && now.Sub(p.lastBody) < 30*time.Second && p.body.BPS > 0 {
		return "正文样本 " + rateText(p.body.BPS)
	}
	return "暂无样本"
}

func (c *cycle) observe(g *group, p *peer, bps int64, now time.Time) {
	if bps <= 0 || !p.healthy(now) || c.relay == nil {
		return
	}
	g.lastActivity = now
	limit, name := slowWebBPS, "主站"
	if g.host != web {
		limit, name = slowEdgeBPS, g.host
	}
	wasSlow := p.observed(now) && p.activeBPS < limit
	p.activeAt, p.activeBPS = now, bps
	if bps < limit {
		p.demoted = now
	}
	if bps < limit && !wasSlow {
		// Re-evaluate the next connection. Never interrupt an existing
		// transfer, guess its method, or replay any application data.
		c.log.log(now, "%s %s 活跃下行偏慢 %s，后续连接优先比较其他地址", name, p.ip, rateText(bps))
		g.nextCompare = now
		p.nextBody = minTime(p.nextBody, now.Add(15*time.Second))
	} else if bps >= limit {
		p.demoted = time.Time{}
	}
}

// Compare a small rotating set, not all addresses on each timer tick.
// While active, retest the leader every 30s (15s in fast mode), with
// up to two other samples per minute. Idle clients spend less bandwidth.
func (c *cycle) webSample(g *group, ready []*peer, now time.Time) *peer {
	leader := ready[0]
	active := now.Sub(g.lastActivity) < 90*time.Second || now.Sub(c.started) < 90*time.Second
	refresh, compare := 30*time.Second, 30*time.Second
	if c.cfg.fast {
		refresh, compare = 15*time.Second, 20*time.Second
	}
	if !active {
		refresh, compare = time.Minute, 2*time.Minute
	}
	usable := func(p *peer) bool { return !p.tlsBusy && !p.bodyBusy && !now.Before(p.nextBody) }
	if usable(leader) && (!leader.content(now) || now.Sub(leader.lastBody) >= refresh) {
		return leader
	}
	good := 0
	for _, p := range ready {
		if p.preferred(now) {
			good++
		}
	}
	if (good >= 2 || !active && leader.content(now)) && now.Before(g.nextCompare) {
		return nil
	}
	// Avoid sweeping the entire pool on a slow link. Still try one
	// alternate quickly if the first measured connection looks slow.
	gap := 10 * time.Second
	if c.cfg.fast {
		gap = 5 * time.Second
	}
	if !g.lastCompare.IsZero() && now.Sub(g.lastCompare) < gap {
		return nil
	}
	var next *peer
	for _, p := range ready[1:] {
		if !usable(p) || p.content(now) && now.Sub(p.lastBody) < time.Minute {
			continue
		}
		if next == nil || p.lastBody.Before(next.lastBody) {
			next = p
		}
	}
	if next != nil {
		g.lastCompare, g.nextCompare = now, now.Add(compare)
	}
	return next
}

func (c *cycle) webSummary(now time.Time) string {
	g := c.groups[web]
	service := fmt.Sprintf("上游 %d", len(c.routes()[web]))
	if c.relay == nil {
		service = "公网直连"
	}
	summary := fmt.Sprintf("主站候选 %d · %s", len(g.peers), service)
	ip := c.applied[web]
	if routes := c.routes()[web]; len(routes) > 0 {
		ip = routes[0]
	}
	if p := g.peers[ip]; p != nil && p.healthy(now) {
		summary += fmt.Sprintf(" · 首选 %s · 近 30 秒%s", ip, p.recentSpeed(now))
	} else {
		summary += " · 最近 TLS " + lastTime(g.lastHandshake)
	}
	return summary + " · 正文 " + lastTime(g.lastContent)
}
