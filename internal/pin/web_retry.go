// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"fmt"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

// Keep the web counters separate from the bounded event timeline. A busy
// asset server must not obscure the first failed web connection in a report.
type webAttempts struct {
	quick, quickTimeout, long, longTimeout, verified, extra int
	expanded                                                bool
}

func (w webAttempts) summary() string {
	return fmt.Sprintf("主站快测 %d 次（TCP 超时 %d），延时复测 %d 次（TCP 超时 %d），TLS 通过 %d 次，新增候选 %d 个", w.quick, w.quickTimeout, w.long, w.longTimeout, w.verified, w.extra)
}

func (c *cycle) expandWeb(g *group, now time.Time) {
	if c.webStats.expanded || c.cfg.alternatives == nil {
		return
	}
	c.webStats.expanded = true
	for _, seed := range c.cfg.alternatives(now) {
		ip := seed.IP.Unmap()
		if g.peers[ip] != nil {
			continue
		}
		g.seed([]route.Candidate{seed}, c.v6, now)
		if p := g.peers[ip]; p != nil {
			p.alternate = true
			c.webStats.extra++
			c.log.log(now, "主站补充 %s %s", ip, p.source)
		}
	}
	c.official(g)
	c.log.log(now, "主站优选新增 %d 个不同的 DNS 地址，均待独立验证", c.webStats.extra)
}

func (c *cycle) recordWeb(g *group, p *peer, e event, now time.Time) {
	w := &c.webStats
	timeout := e.s.Status == "连接超时"
	if e.extended {
		w.long++
		if timeout {
			w.longTimeout++
		}
	} else {
		w.quick++
		if timeout {
			w.quickTimeout++
		}
	}
	if e.s.Status == "" {
		w.verified++
		return
	}
	switch e.s.Status {
	case "连接超时", "连接失败", "握手超时", "握手失败":
	default:
		return // Never override the trust and content cooldowns.
	}
	if !e.extended && c.cfg.recheck != nil {
		p.longWeb = true
		if p.blocked.IsZero() {
			p.nextTLS = now.Add(500 * time.Millisecond)
		}
	}
	if len(g.ranked(now, false)) != 0 {
		return
	}
	// Expand once when the first few distinct primary routes have failed.
	// No subnet expansion or cross-domain substitution is involved.
	failed := 0
	for _, q := range g.peers {
		if q.pulse.Status != "" {
			failed++
		}
	}
	if failed >= min(len(g.peers), 3) {
		c.expandWeb(g, now)
	}
}

// Reserve capacity for BOTH an extended retry of an existing address and
// short checks of newly discovered addresses. Never turn the whole DNS list
// into a wave of simultaneous long TCP connects. The 12-slot global limit
// leaves bandwidth for the separately reachable API and attachment hosts.
func (c *cycle) retryWeb(g *group, order []*peer, active, longActive int, now time.Time) {
	var fast, extra, long []*peer
	for _, p := range order {
		switch {
		case p.longWeb:
			long = append(long, p)
		case p.alternate:
			extra = append(extra, p)
		default:
			fast = append(fast, p)
		}
	}
	// Keep one short slot for each source while they both have candidates.
	take := func(list *[]*peer) bool {
		if len(*list) == 0 || c.tlsJobs >= 12 || active >= 4 {
			return false
		}
		p := (*list)[0]
		*list = (*list)[1:]
		c.startTLS(g, p, now)
		active++
		return true
	}
	if longActive == 0 && take(&long) {
		longActive++
	}
	if active-longActive < 2 {
		take(&extra)
	}
	if active-longActive < 2 {
		take(&fast)
	}
	for active-longActive < 2 && (take(&extra) || take(&fast)) {
	}
	for longActive < 2 && take(&long) {
		longActive++
	}
	if len(long) == 0 && longActive == 0 && active < 3 {
		if !take(&fast) {
			take(&extra)
		}
	}
}

func (c *cycle) webNotice(now time.Time) (title, detail string) {
	g := c.groups[web]
	var tried, timedOut, busy int
	for _, p := range g.peers {
		if p.tlsBusy && p.longWeb {
			busy++
		}
		if p.pulse.Status != "" {
			tried++
		}
		if p.pulse.Status == "连接超时" {
			timedOut++
		}
	}
	if tried == 0 || c.top(web, now).IsValid() {
		return "", ""
	}
	if timedOut == len(g.peers) {
		title = fmt.Sprintf("主站 %d 个地址 TCP 连接超时", timedOut)
	} else if busy > 0 && timedOut > 0 {
		title = "主站连接超时 · 正在复测和换址"
	} else {
		return "", ""
	}
	if busy > 0 {
		detail = "主站建连延长到 8 秒。"
	} else {
		detail = "正在自动重试。"
	}
	if c.cfg.download != nil && c.top(api, now).IsValid() {
		detail += "可点「仓库与下载」通过 API 读取公开仓库。"
	} else {
		detail += "网页和 HTTPS Git 暂不可确认。"
	}
	return title, detail
}
