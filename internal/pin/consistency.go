// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"fmt"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

// Snapshots published to relay workers are immutable. Read this table for
// diagnostics, not an independent reconstruction from the current ranking.
func (c *cycle) routes() map[string][]netip.Addr {
	routes, _ := c.offered.Load().(map[string][]netip.Addr)
	return routes
}

func (c *cycle) alertRoute(host string, now time.Time) {
	c.repairUntil = now.Add(10 * time.Second)
	c.repairHost = host
	c.review = time.Time{}
	c.log.log(now, "%s hosts 已映射但接力无路由，立即重新核对", host)
}

func (c *cycle) routeMiss(g *group, now time.Time) {
	if g == nil || c.relay == nil || now.Sub(g.lastNoRoute) < 2*time.Second {
		return
	}
	g.lastNoRoute = now
	if c.applied[g.host] == localWeb {
		c.alertRoute(g.host, now)
	} else {
		c.log.log(now, "%s 本机收到连接但无路由，当前未映射，客户端可能缓存旧地址", g.host)
	}
	// Never remove a certificate or content quarantine on client demand.
	// A cached client may prompt an earlier refresh, but cannot flood DNS.
	if g.host == web && len(g.ranked(now)) == 0 && g.nextDNS.After(now.Add(12*time.Second)) {
		g.nextDNS = now.Add(12 * time.Second)
	}
}

func lastTime(t time.Time) string {
	if t.IsZero() {
		return "暂无"
	}
	return t.Format("15:04:05")
}

func (c *cycle) domainState(h string, now time.Time) string {
	g := c.groups[h]
	if slices.Contains(c.skipped, h) {
		return "未映射 · 已有手动记录"
	}
	if ip := c.applied[h]; ip.IsValid() {
		if ip != localWeb {
			return "公网 IP · " + ip.String()
		}
		if n := len(c.routes()[h]); n > 0 {
			return fmt.Sprintf("本机接力 · %d 条上游", n)
		}
		return "已映射但接力无路由"
	}
	if len(g.peers) == 0 {
		if g.looking || g.nextDNS.IsZero() || !g.main && now.Sub(c.started) < 3*time.Second {
			return "未映射 · 等待 DNS"
		}
		return "未映射 · 无可用 DNS 地址"
	}
	if g.status != "" {
		return "未映射 · " + g.status
	}
	return "未映射 · 正在验证"
}

func (c *cycle) domains(now time.Time) string {
	var b strings.Builder
	for _, h := range c.names {
		g := c.groups[h]
		fmt.Fprintf(&b, "%s    %s    候选 %d    最近 TLS %s\r\n", h, c.domainState(h, now), len(g.peers), lastTime(g.lastHandshake))
	}
	return b.String()
}
func routeText(ips []netip.Addr) string {
	if len(ips) == 0 {
		return "无"
	}
	var list []string
	for _, ip := range ips {
		list = append(list, ip.String())
	}
	return strings.Join(list, ",")
}

func (g *group) lastFailure(now time.Time) string {
	// Keep a recently observed HTTPS stall visible even when subsequent
	// TCP probes on unrelated addresses finish in the meantime.
	for _, p := range g.peers {
		if p.blocked.After(now) && (p.body.Status == pinprobe.NoWebHeaders || p.body.Status == "正文停滞") {
			return p.body.Status
		}
	}
	return g.status
}
