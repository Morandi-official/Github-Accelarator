// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

type event struct {
	kind, host           string
	ip                   netip.Addr
	s                    pinprobe.Sample
	dns                  []route.Candidate
	webRanges, apiRanges []netip.Prefix
	ticket               pinprobe.Asset
	seq                  int
	extended             bool
}

func (c *cycle) send(e event) {
	select {
	case c.events <- e:
	case <-c.ctx.Done():
	}
}
func fetchTicket(ctx context.Context, site, endpoint netip.Addr) pinprobe.Asset {
	if site.IsValid() {
		asset, _ := pinprobe.Ticket(ctx, site)
		if asset.Valid() {
			return asset
		}
	}
	if endpoint.IsValid() && ctx.Err() == nil {
		asset, _ := pinprobe.APITicket(ctx, endpoint)
		return asset
	}
	return pinprobe.Asset{}
}
func (c *cycle) official(g *group) {
	var ranges []netip.Prefix
	switch g.host {
	case web:
		ranges = c.webRanges
	case api:
		ranges = c.apiRanges
	default:
		return
	}
	for ip, p := range g.peers {
		p.official = slices.ContainsFunc(ranges, func(prefix netip.Prefix) bool { return prefix.Contains(ip) })
	}
}
func (c *cycle) receive(e event, now time.Time) {
	g := c.groups[e.host]
	switch e.kind {
	case "无路由":
		c.routeMiss(g, now)
	case "DNS":
		c.dnsJobs--
		g.looking = false
		var added []route.Candidate
		for _, d := range e.dns {
			if g.peers[d.IP.Unmap()] == nil {
				added = append(added, d)
			}
		}
		g.seed(e.dns, c.v6, now)
		if g.host == web && (!c.webStats.expanded || now.Sub(c.started) > 5*time.Second) {
			c.expandWeb(g, now)
		}
		c.official(g)
		g.nextDNS = now.Add(10 * time.Minute)
		if g.main {
			g.nextDNS = now.Add(3 * time.Minute)
		}
		if len(e.dns) == 0 {
			if !g.emptyDNS && e.host != "objects.github.com" {
				c.log.log(now, "%s 没有新增 DNS 候选", e.host)
			}
			if g.main {
				g.nextDNS = now.Add(20 * time.Second)
			}
		}
		if len(g.ranked(now)) == 0 {
			switch g.host {
			case web:
				g.nextDNS = now.Add(12 * time.Second)
			case "www.github.com", "gist.github.com":
				g.nextDNS = now.Add(time.Minute)
			}
		}
		g.emptyDNS = len(e.dns) == 0
		for _, d := range added {
			c.log.log(now, "来源 %s %s %s", e.host, d.IP, d.Source)
		}
	case "meta":
		c.metaBusy = false
		c.webRanges, c.apiRanges = e.webRanges, e.apiRanges
		c.nextMeta = now.Add(4 * time.Hour)
		if len(c.webRanges) == 0 {
			c.nextMeta = now.Add(10 * time.Minute)
		}
		c.official(c.groups[web])
		c.official(c.groups[api])
		c.log.log(now, "GitHub meta 网段 web=%d api=%d", len(c.webRanges), len(c.apiRanges))
	case "ticket":
		c.ticketBusy = false
		c.asset = e.ticket
		c.nextTicket = now.Add(45 * time.Second)
		c.log.log(now, "Release 跳转有效=%t", e.ticket.Valid())
	case "edge":
		if e.seq != c.edgeSeq {
			return
		}
		c.edgeBusy = false
		if c.edgeCancel != nil {
			c.edgeCancel()
			c.edgeCancel = nil
		}
		c.edgeStatus = e.s.Status
		c.nextEdge = now.Add(45 * time.Second)
		if c.edgeStatus == "" {
			c.edgeStatus = "Edge 通过"
			c.nextEdge = now.Add(15 * time.Minute)
		}
		c.log.log(now, "临时浏览器 %s", c.edgeStatus)
	case "下行":
		if g != nil {
			if p := g.peers[e.ip]; p != nil {
				c.observe(g, p, e.s.BPS, now)
			}
		}
	case "首段":
		if g != nil && g.host == web {
			if p := g.peers[e.ip]; p != nil && p.bodyBusy && e.s.Bytes >= 64<<10 {
				p.prefix = true
				c.log.log(now, "主站 %s 已收到 64 KiB，标题和页面结构匹配，继续验证完整正文", e.ip)
			}
		}
	case "TLS", "正文", "接力":
		if g == nil {
			return
		}
		p := g.peers[e.ip]
		if p == nil {
			return
		}
		switch e.kind {
		case "TLS":
			c.tlsJobs--
			if g.rescue[p.ip] {
				delete(g.rescue, p.ip)
				if e.s.Status == "" {
					empty := len(g.ranked(now)) == 0
					p.blocked = time.Time{}
					p.nextBody = now
					if empty {
						c.log.log(now, "%s %s 独立 TLS 复测通过，重新加载正文", g.host, p.ip)
					}
				}
			}
		case "正文":
			c.bodyJobs--
			if g.host == web && e.s.Status == "" {
				e.s.Slow = slowWeb(e.s)
			}
			if e.s.Status == "" && g.host == raw && e.s.BPS > 0 && e.s.BPS < 20<<10 {
				e.s.Slow = true
			}
			// Only hosts with large body samples give a meaningful rate.
			// Small README or avatar replies are dominated by first-byte
			// latency and must not be treated as slow edges.
			if e.s.Status == "" && (g.host == release || g.host == assetsHost) && e.s.BPS > 0 && e.s.BPS < slowEdgeBPS {
				e.s.Slow = true
			}
			if e.s.Status == "" && g.host == web && e.s.CSS != "" {
				c.css = e.s.CSS
			}
			if e.s.Status == "下载链接受限" {
				c.asset = pinprobe.Asset{}
			}
			if e.s.Status == "页面资源失效" && c.css != "" {
				c.css = ""
				for _, site := range c.groups[web].peers {
					site.nextBody = now.Add(10 * time.Second)
				}
			}
		case "接力":
			g.lastActivity = now
			if e.s.Status == "" {
				// The relay cannot see encrypted HTTP headers. Check active
				// web routes independently, without replaying or cutting a
				// browser session, a long transfer, or a Git push.
				if g.host == web && !p.bodyBusy && p.healthy(now) && now.Sub(p.lastBody) >= time.Minute && p.body.Status == "" {
					p.nextBody = now
				}
				if g.lastWinner != p.ip {
					c.log.log(now, "%s 接力选中 %s 用时 %d ms", g.host, p.ip, e.s.Elapsed.Milliseconds())
				}
				g.lastWinner = p.ip
			}
		}
		p.record(now, e.kind, e.s, c.cfg.fast)
		if e.kind == "正文" && e.s.Status == "" {
			c.recoverDemotion(g, p, now)
		}
		if e.s.Status == "" && e.kind != "接力" {
			g.lastHandshake = now
			if e.kind == "TLS" {
				c.wakeFiles(g.host, p.ip, now)
				c.wakeShared(g.host, p.ip, now)
			}
			if e.kind == "正文" {
				g.lastContent = now
			}
		}
		if g.host == web && e.s.Status != "" && e.kind != "TLS" && c.cfg.recheck != nil {
			switch e.s.Status {
			case "接力失败", "握手超时", "连接超时", pinprobe.NoWebHeaders, "正文停滞":
				p.longWeb = true
			}
		}
		if g.host == web && e.kind == "正文" {
			if e.s.Status == pinprobe.NoWebHeaders || e.s.Status == "正文停滞" || e.s.Status == "" && p.partial {
				p.partial = e.s.Status != ""
				if c.cfg.markPartial != nil && c.ctx.Err() == nil {
					c.cfg.markPartial(c.key, p.ip, p.partial)
				}
			}
		}
		if g.host == web && e.kind == "正文" && e.s.Status == pinprobe.NoWebHeaders {
			g.lastHandshake = now
			c.log.log(now, "%s %s 半通，独立 HTTPS 请求无响应头，暂停 60 秒", g.host, p.ip)
		}
		label := e.kind
		if e.kind == "TLS" && g.host == web {
			c.recordWeb(g, p, e, now)
			if e.extended {
				label = "主站延时复测"
			} else {
				label = "主站快测"
			}
		}
		logSample := p.logSample(now, e.s.Status)
		if logSample && (e.kind != "接力" || e.s.Status != "") {
			c.log.log(now, "%s %s %s %s", label, e.host, p.ip, sampleReport(e.s))
		}
		if e.s.Status == "" && e.kind != "接力" {
			if !slices.Contains(c.pending[g.host], p.ip) {
				c.pending[g.host] = append(c.pending[g.host], p.ip)
			}
			g.status = ""
		} else if e.s.Status != "" {
			g.status = e.s.Status
			if !p.approved(now) {
				c.pending[g.host] = slices.DeleteFunc(c.pending[g.host], func(ip netip.Addr) bool { return ip == p.ip })
			}
			if len(g.ranked(now)) == 0 {
				switch {
				case g.host == web:
					g.nextDNS = minTime(g.nextDNS, now.Add(12*time.Second))
				case g.main:
					g.nextDNS = minTime(g.nextDNS, now.Add(15*time.Second))
				case g.host == "www.github.com" || g.host == "gist.github.com":
					g.nextDNS = minTime(g.nextDNS, now.Add(time.Minute))
				}
			}
			if logSample && p.blocked.After(now) {
				c.log.log(now, "%s %s 暂停至 %s", g.host, p.ip, p.blocked.Format("15:04:05"))
			}
		}
	}
}

func (c *cycle) startTLS(g *group, p *peer, now time.Time) {
	p.tlsBusy = true
	p.lastAttempt = now
	p.nextTLS = now.Add(3 * time.Minute)
	if g.main {
		p.nextTLS = now.Add(80 * time.Second)
	}
	if g.host == web {
		p.nextTLS = now.Add(60 * time.Second)
	}
	c.tlsJobs++
	host, ip := g.host, p.ip
	long := host == web && p.longWeb && c.cfg.recheck != nil
	go func() {
		e := event{kind: "TLS", host: host, ip: ip, extended: long}
		if long {
			e.s = c.cfg.recheck(c.ctx, ip)
		} else {
			e.s = c.cfg.beat(c.ctx, host, ip)
		}
		c.send(e)
	}()
}

// Recovery probes a known-failing candidate with shorter deadlines. It is
// used only while the normal rotation has no usable address, so a restored
// route can be detected quickly without changing steady-state probing.
func (c *cycle) startRecovery(g *group, p *peer, now time.Time) {
	p.tlsBusy = true
	p.lastAttempt = now
	p.lastRescue = now
	p.nextTLS = now.Add(60 * time.Second)
	c.tlsJobs++
	host, ip := g.host, p.ip
	go func() {
		var s pinprobe.Sample
		if c.cfg.recover != nil {
			s = c.cfg.recover(c.ctx, host, ip)
		} else {
			s = c.cfg.beat(c.ctx, host, ip)
		}
		c.send(event{kind: "TLS", host: host, ip: ip, s: s})
	}()
}

// A heartbeat can displace an old best address, but does not by itself
// report a working web page. Revalidate backups at a lower frequency.
func (c *cycle) heartbeats(g *group, ready []*peer, now time.Time) {
	all, webMax, longMax := c.limits(now)
	if c.tlsJobs >= all {
		return
	}
	longActive := 0
	if g.host == web {
		for _, p := range g.peers {
			if p.tlsBusy && p.longWeb {
				longActive++
			}
		}
	}
	pulse := 15 * time.Second
	if c.cfg.fast {
		pulse = 8 * time.Second
	}
	if g.main && len(ready) > 0 && !now.Before(g.nextPulse) {
		p := ready[0]
		if !p.tlsBusy && !p.bodyBusy && now.Sub(p.lastTLS) >= pulse && (!p.longWeb || longActive < longMax) {
			c.startTLS(g, p, now)
			if p.longWeb {
				longActive++
			}
			g.nextPulse = now.Add(pulse)
		}
	}
	var order []*peer
	// Once real page transfers work, give unused backups a rest.
	// Reconsider them immediately if either of the top two degrades.
	stable := g.host == web && !c.cfg.fast && len(ready) >= 2 && ready[0].preferred(now) && ready[1].preferred(now)

	active := 0
	for _, p := range g.peers {
		if p.tlsBusy {
			active++
		}
		if !p.tlsBusy && !p.bodyBusy && !now.Before(p.blocked) && !now.Before(p.nextTLS) {
			if stable && !slices.Contains(ready[:min(3, len(ready))], p) && now.Sub(p.lastAttempt) < 3*time.Minute {
				continue
			}
			order = append(order, p)
		}
	}
	// A brief campus-wide interruption can put every candidate in
	// cooldown at once. Recheck one peer per second per available slot
	// with a short recovery handshake. Keep hard trust failures and
	// stalled bodies out.
	rescueLimit := 2
	if g.host == web {
		rescueLimit = webMax
	}
	// Expired transient peers are handled by the rescue rotation too, so
	// only non-transient candidates count as normal work for the guard
	// below. Otherwise an unverified transient peer would exclude itself
	// from rescue and also be filtered out of the batch path.
	normal := false
	for _, p := range order {
		if !p.transient {
			normal = true
			break
		}
	}
	if g.main && len(ready) == 0 && !now.Before(g.nextRescue) && active < rescueLimit {
		var eligible []*peer
		for _, p := range g.peers {
			if (active > 0 || normal) && !p.approved(now) {
				continue
			}
			if p.tlsBusy || p.bodyBusy || !p.transient || now.Sub(p.blockedAt) < rescueGrace || g.rescue[p.ip] {
				continue
			}
			eligible = append(eligible, p)
		}
		var retry *peer
		if len(eligible) > 0 {
			pick := func(keep func(*peer) bool, freshOnly bool) *peer {
				var best *peer
				for _, p := range eligible {
					if keep != nil && !keep(p) {
						continue
					}
					if freshOnly && !p.lastRescue.IsZero() && now.Sub(p.lastRescue) < rescueReuse {
						continue
					}
					if best == nil || p.blocked.Before(best.blocked) {
						best = p
					}
				}
				return best
			}
			body := func(p *peer) bool {
				return !p.lastGoodBody.IsZero() && now.Sub(p.lastGoodBody) < rescueFresh
			}
			tls := func(p *peer) bool { return !p.lastTLS.IsZero() }
			for _, freshOnly := range []bool{true, false} {
				retry = pick(body, freshOnly)
				if retry == nil {
					retry = pick(tls, freshOnly)
				}
				if retry == nil && freshOnly {
					retry = pick(nil, true)
				}
				if retry != nil {
					break
				}
			}
			if retry == nil {
				retry = pick(nil, false)
			}
		}
		if retry != nil {
			if g.rescue == nil {
				g.rescue = map[netip.Addr]bool{}
			}
			g.rescue[retry.ip] = true
			g.nextRescue = now.Add(rescueInterval)
			c.startRecovery(g, retry, now)
			return
		}
	}
	slices.SortFunc(order, func(a, b *peer) int {
		priority := func(p *peer) int {
			if p.healthy(now) || !p.blocked.IsZero() && p.approved(now) {
				return 0
			}
			if p.source == "自定义" {
				return 0
			}
			if p.partial {
				return 1
			}
			if strings.Contains(p.source, "历史") {
				return 1
			}
			if p.official {
				return 2
			}
			if g.host == "www.github.com" && !strings.Contains(p.source, "系统") {
				return 2
			}
			if strings.Contains(p.source, "系统") {
				return 3
			}
			return 4
		}
		if d := priority(a) - priority(b); d != 0 {
			return d
		}
		if a.partial != b.partial && g.host == web && !a.approved(now) && !b.approved(now) && a.lastAttempt.IsZero() && b.lastAttempt.IsZero() {
			if a.partial {
				return -1
			}
			return 1
		}
		if g.host == web && !a.lastAttempt.Equal(b.lastAttempt) {
			return a.lastAttempt.Compare(b.lastAttempt)
		}
		if a.seedOrder != b.seedOrder {
			return a.seedOrder - b.seedOrder
		}
		if a.bad != b.bad {
			return a.bad - b.bad
		}
		return a.ip.Compare(b.ip)
	})
	target, parallel := 2, 1
	if g.main {
		target, parallel = 4, 2
	}
	if g.host == web {
		target, parallel = 5, min(webMax, 3)
		if len(ready) == 0 && c.cfg.recheck != nil {
			// During a full outage the rescue rotation already rechecks
			// transiently failed addresses one slot per second. Only new
			// or hard-failed peers use the batch quick/extended path so
			// the link is not hit by overlapping probe waves.
			var kept []*peer
			for _, p := range order {
				if !p.transient {
					kept = append(kept, p)
				}
			}
			if len(kept) > 0 {
				c.retryWeb(g, kept, active, longActive, now)
			}
			return
		}
	}
	for _, p := range order {
		if c.tlsJobs >= all || active >= parallel {
			return
		}
		explore := !p.approved(now) && len(ready)+active >= target
		if explore && (g.host != web || now.Before(g.nextExplore)) {
			continue
		}
		if p.longWeb {
			if longActive >= longMax {
				continue
			}
			longActive++
		}
		if explore {
			g.nextExplore = now.Add(12 * time.Second)
			if !c.cfg.fast {
				g.nextExplore = now.Add(30 * time.Second)
			}
		}
		c.startTLS(g, p, now)
		active++
	}
}

func (c *cycle) top(h string, now time.Time) netip.Addr {
	if r := c.groups[h].ranked(now); len(r) > 0 {
		return r[0].ip
	}
	return netip.Addr{}
}
func (c *cycle) sampleBody(g *group, ready []*peer, now time.Time) {
	if len(ready) == 0 || c.bodyJobs >= 4 {
		return
	}
	for _, p := range g.peers {
		if p.bodyBusy {
			return
		}
	}
	host := g.host
	if host == assetsHost && c.css == "" {
		return
	}
	if host == web {
		p := c.webSample(g, ready, now)
		if p == nil {
			return
		}
		ready = []*peer{p}
	}
	// Once two addresses can transfer a representative response, avoid
	// continuously consuming bandwidth with third and fourth speed tests.
	// A peer whose re-measure is due (for example after a slow live
	// transfer) is never skipped because another peer looks healthy.
	due := false
	for _, p := range ready {
		if !p.tlsBusy && !p.bodyBusy && !now.Before(p.nextBody) {
			due = true
			break
		}
	}
	tested := 0
	for _, p := range ready {
		if p.tlsBusy || now.Before(p.nextBody) {
			if p.content(now) && !p.body.Slow {
				tested++
			}
			if !due && (tested >= 2 || tested == 1 && !essential(host)) {
				return
			}
			continue
		}
		if host == release && !c.asset.Valid() {
			if !c.ticketBusy && !now.Before(c.nextTicket) {
				site, apiIP := c.top(web, now), c.top(api, now)
				if site.IsValid() && apiIP.IsValid() && !c.groups[web].peers[site].content(now) {
					site = netip.Addr{}
				}
				if !site.IsValid() && !apiIP.IsValid() {
					return
				}
				c.ticketBusy = true
				go func() { c.send(event{kind: "ticket", ticket: c.cfg.ticket(c.ctx, site, apiIP)}) }()
			}
			return
		}
		p.bodyBusy = true
		c.bodyJobs++
		ip, asset, css := p.ip, c.asset, c.css
		go func() {
			var result pinprobe.Sample
			if host == web && c.cfg.progress != nil {
				result = c.cfg.progress(c.ctx, host, ip, asset, css, func(s pinprobe.Sample) { c.send(event{kind: "首段", host: host, ip: ip, s: s}) })
			} else {
				result = c.cfg.measure(c.ctx, host, ip, asset, css)
			}
			c.send(event{kind: "正文", host: host, ip: ip, s: result})
		}()
		return
	}
}

func (c *cycle) schedule(now time.Time) {
	// Start the first web TLS checks without waiting on slow DNS answers.
	if !c.webStats.expanded && c.cfg.alternatives != nil {
		c.expandWeb(c.groups[web], now)
	}
	c.pollDemand(now)
	sharedOutage := c.recoverFiles(now)
	for _, h := range c.names {
		g := c.groups[h]
		if !g.looking && !now.Before(g.nextDNS) && (c.dnsJobs < 3 || g.main && c.dnsJobs < 7) {
			g.looking = true
			c.dnsJobs++
			go func() { c.send(event{kind: "DNS", host: h, dns: c.cfg.lookup(c.ctx, h, c.v6)}) }()
		}
		ready := g.ranked(now)
		if !sharedOutage || !slices.Contains(fileHosts[:], h) {
			c.heartbeats(g, ready, now)
		}
		if g.main {
			c.sampleBody(g, ready, now)
		}
	}
	if ip := c.top(api, now); ip.IsValid() && !c.metaBusy && !now.Before(c.nextMeta) {
		c.metaBusy = true
		go func() {
			w, a := c.cfg.meta(c.ctx, ip)
			c.send(event{kind: "meta", webRanges: w, apiRanges: a})
		}()
	}
	if c.cfg.edge != nil && !c.edgeBusy && !now.Before(c.nextEdge) && c.applied[web].IsValid() && c.top(web, now).IsValid() && (c.applied[assetsHost].IsValid() || now.Sub(c.started) > 12*time.Second) {
		c.startBrowser()
	}
}

func (c *cycle) startBrowser() {
	ctx, cancel := context.WithTimeout(c.ctx, 40*time.Second)
	c.edgeBusy, c.edgeCancel = true, cancel
	ip, server, seq := c.applied[web], c.relay, c.edgeSeq
	go func() {
		defer cancel()
		check := func() string {
			var hits uint64
			if server != nil {
				if !relayResolved(ctx) {
					return "解析未更新"
				}
				hits = server.CountHost(web)
			} else if pinprobe.ConfirmResolution(ctx, ip) != "" {
				return "解析未更新"
			}
			if status := c.cfg.edge(ctx); status != "" {
				return status
			}
			if server != nil {
				if server.CountHost(web) <= hits || !relayResolved(ctx) {
					return "未确认接力"
				}
			} else if pinprobe.ConfirmResolution(ctx, ip) != "" {
				return "解析已变化"
			}
			return ""
		}
		c.send(event{kind: "edge", seq: seq, s: pinprobe.Sample{Status: check()}})
	}()
}

func minTime(a, b time.Time) time.Time {
	if b.Before(a) {
		return b
	}
	return a
}
