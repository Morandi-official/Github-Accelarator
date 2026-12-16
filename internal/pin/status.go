// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func (cfg campusConfig) inactive(s winproxy.State, paused bool, l *timeline) pinview.State {
	v := pinview.State{Adaptive: true, Gentle: !cfg.fast, Paused: paused, Download: cfg.download != nil, Detail: s.Detail}
	v.Title = "已暂停系统优选"
	switch s.Mode {
	case "flclash":
		v.Route = "FlClash 系统代理已接管"
	case "tun":
		v.Route = "FlClash TUN 已接管"
	case "direct":
		v.Route = "直连 · FlClash 未接管"
	case "offline":
		v.Route = "网络未连接"
	default:
		v.Route = "代理状态待确认"
		v.Problem = true
	}
	if paused {
		v.Detail = "本程序的 hosts 记录已移除。点击「继续优选」重新检测。"
	} else if s.Mode == "flclash" || s.Mode == "tun" {
		v.Title = "已撤销映射 · 由 FlClash 接管"
		v.Detail = "关闭系统代理和 TUN 后，将自动重新优选。"
	} else if s.Mode == "offline" {
		v.Title = "正在等待网络连接"
	}
	for _, h := range hostfile.Hosts() {
		v.Rows = append(v.Rows, dataRow(h, "已暂停", choice{}))
	}
	v.Diagnostic = strings.Join(append([]string{v.Route, v.Detail, cfg.policy}, l.recent()...), "\r\n")
	return v
}
func rateText(bps int64) string {
	switch {
	case bps <= 0:
		return "样本不足"
	case bps < 1024:
		return fmt.Sprintf("%d B/s", bps)
	case bps < 1<<20:
		return fmt.Sprintf("%.1f KiB/s", float64(bps)/1024)
	default:
		return fmt.Sprintf("%.1f MiB/s", float64(bps)/(1<<20))
	}
}

func (c *cycle) row(host string, now time.Time) (pinview.Row, bool) {
	r := pinview.Row{Host: host, Status: "检测中", IP: "—", Delay: "—", Speed: "待测速"}
	if slices.Contains(c.skipped, host) {
		r.Status, r.Speed = "已跳过", "手动配置"
		return r, false
	}
	g := c.groups[host]
	ranked := g.ranked(now)
	if len(ranked) == 0 || !c.applied[host].IsValid() {
		if reason := g.lastFailure(now); reason != "" {
			r.Status, r.Speed = "未映射", reason
			switch reason {
			case "连接超时":
				r.Speed = "TCP 超时"
			case "握手超时":
				r.Speed = "TLS 超时"
			case pinprobe.NoWebHeaders:
				r.Speed = "TLS 通·无响应头"
			}
		} else if !g.looking && len(g.peers) == 0 {
			r.Status, r.Speed = "未映射", "无候选"
		}
		return r, false
	}
	p := ranked[0]
	if c.relay == nil {
		p = g.peers[c.applied[host]]
	}
	if p == nil {
		return r, false
	}
	r.IP = p.ip.String()
	if n := len(c.routes()[host]); c.relay != nil && n > 1 {
		r.IP += fmt.Sprintf(" +%d", n-1)
	}
	if p.latency > 0 {
		r.Delay = fmt.Sprintf("%d ms", max(int64(1), p.latency.Milliseconds()))
	}
	switch {
	case p.content(now):
		r.Delay = fmt.Sprintf("%d ms", max(int64(1), p.body.TTFB.Milliseconds()))
		r.Speed = rateText(p.body.BPS)
		r.Status = "已验证"
		if c.relay != nil {
			r.Status = "接力中"
		}
		if p.slow(now) {
			r.Status = "传输慢"
		}
		if p.misses > 0 {
			r.Status = "波动"
		}
		return r, p.misses == 0
	case p.bodyBusy && p.prefix:
		r.Status, r.Speed = "正文已开始", "已读 64 KiB"
	case p.bodyBusy:
		r.Status, r.Speed = "仅握手", "测速中"
	case p.body.Status != "":
		r.Status, r.Speed = "仅握手", p.body.Status
	case host == assetsHost && c.css == "":
		r.Status, r.Speed = "仅握手", "缺页面资源"
	case host == release && !c.asset.Valid():
		r.Status, r.Speed = "仅握手", "缺下载链接"
	default:
		r.Status = "仅握手"
	}
	return r, false
}

func (l *timeline) recent() []string { return l.lines[max(0, len(l.lines)-100):] }

func (c *cycle) missing(now time.Time) string {
	var failed []string
	for _, h := range []string{raw, avatarHost, assetsHost, release} {
		g := c.groups[h]
		if slices.Contains(c.skipped, h) {
			continue
		}
		if !c.applied[h].IsValid() && (g.lastFailure(now) != "" || g.emptyDNS && len(g.peers) == 0) {
			failed = append(failed, serviceLabel[h])
		}
	}
	return strings.Join(failed, "、")
}

func (c *cycle) view(now time.Time) pinview.State {
	v := pinview.State{Adaptive: true, Gentle: !c.cfg.fast, Relay: c.relay != nil, Route: "直连 · FlClash 未接管", Download: c.cfg.download != nil}
	v.CanSwitch = v.Relay || len(c.groups[web].ranked(now)) > 1 && c.applied[web].IsValid()
	v.CanRetry = !v.Relay && !c.applied[web].IsValid()
	v.CanEdge = c.cfg.edge != nil && !c.edgeBusy && c.applied[web].IsValid()
	fresh, _ := c.mappings(now, true)
	v.CanKeep = len(fresh) > 0
	ok := map[string]bool{}
	slow := false
	for _, h := range hostfile.Hosts() {
		row, verified := c.row(h, now)
		v.Rows = append(v.Rows, row)
		ok[h] = verified
		if row.Status == "传输慢" && (essential(h) || h == assetsHost) {
			slow = true
		}
	}
	edge := edgeText(c)
	if edge == "Edge 通过" {
		edge = "Edge 通过（不载图）"
	}
	missing := c.missing(now)
	v.Busy = c.edgeBusy || now.Sub(c.started) < 3*time.Second && len(c.applied) == 0
	mode := "公网 IP"
	if v.Relay {
		mode = "本机接力"
	} else if c.unavailable {
		mode = "本机 443 不可用，已转公网 IP"
	}
	v.Detail = edge + " · " + mode
	if v.Relay {
		v.Detail += " · 用 SSH 请退回直连"
	}
	v.Problem = true
	switch {
	case !ok[web] && now.Sub(c.started) < 8*time.Second:
		v.Title = "正在验证仓库正文和下载线路"
		v.Problem = false
	case !ok[web]:
		v.Title = "仓库正文未确认 · 网页和 Git 可能失败"
		if !c.top(web, now).IsValid() && now.Sub(c.started) > 20*time.Second {
			v.Detail = edge + " · 主站暂无可用地址，正在重试。急用时可开启 FlClash。"
		}
	case c.cdn.outage:
		v.Title = "仓库正文可达 · 文件服务器连接超时"
		v.Detail = "Raw、Release、头像正在合并复测 · " + edge + " · " + mode
	case missing != "":
		v.Title = "仓库正文可达 · 部分资源不可用"
		if edge == "Edge 超时" {
			edge = "Edge 页面超时"
		}
		v.Detail = missing + " 未映射 · " + edge + " · " + mode
	case !ok[release]:
		v.Title = "仓库正文可达 · Release 下载待验证"
	case !ok[raw] || !ok[avatarHost] || !ok[assetsHost]:
		v.Title = "仓库和附件可达 · 页面依赖未全部通过"
	case c.edgeStatus != "" && c.edgeStatus != "Edge 通过":
		v.Title = "资源可达 · 临时浏览器未通过"
	case slow:
		v.Title = "网页和附件可达 · 部分传输偏慢"
	default:
		v.Title = "仓库正文和页面资源、附件均已验证"
		v.Problem = c.unavailable
	}
	if !ok[web] && !slices.Contains(c.skipped, web) {
		if title, detail := c.webNotice(now); title != "" {
			v.Title, v.Detail, v.Problem = title, detail, true
		}
	}
	g := c.groups[web]
	if !ok[web] && !slices.Contains(c.skipped, web) && now.Sub(c.started) > 8*time.Second {
		if reason := g.lastFailure(now); !c.applied[web].IsValid() && (reason == pinprobe.NoWebHeaders || reason == "正文停滞") {
			v.Title = "主站" + reason + " · 已撤销映射"
		}
		if c.cfg.download != nil && c.top(api, now).IsValid() && !strings.Contains(v.Detail, "仓库与下载") {
			v.Detail = "可点「仓库与下载」用 API 读取公开内容。登录和 HTTPS Git 仍需主站可用。"
		}
	}
	if !ok[web] && c.applied[web].IsValid() {
		for _, p := range g.peers {
			if p.bodyBusy && p.prefix && p.healthy(now) {
				v.Title = "主站已收到 64 KiB · 正在验证正文"
				v.Busy, v.Problem = true, false
				break
			}
		}
	}
	if ok[web] && c.applied[web].IsValid() {
		ip := c.applied[web]
		if routes := c.routes()[web]; len(routes) > 0 {
			ip = routes[0]
		}
		if p := g.peers[ip]; p != nil && p.bodyBusy && !c.cdn.outage && missing == "" {
			v.Title = "主站正文复测中 · 上次验证通过"
		}
	}
	if now.Before(c.repairUntil) {
		v.Title, v.Problem = "已处理 hosts 映射与接力路由不一致", true
		v.Detail = c.repairHost + " · " + c.domainState(c.repairHost, now)
	}
	v.WebSummary = c.webSummary(now)
	v.DomainReport = c.domains(now)
	v.Diagnostic = c.report(v, now)
	return v
}
func edgeText(c *cycle) string {
	if c.edgeBusy {
		return "Edge 检测中"
	}
	if c.edgeStatus == "" {
		return "Edge 未实测"
	}
	return c.edgeStatus
}
func (c *cycle) report(v pinview.State, now time.Time) string {
	var b strings.Builder
	fmt.Fprintf(&b, "Github-Accelarator · %s\r\n%s\r\n%s\r\n%s\r\nIPv6=%t · 临时 Edge 不代表日常窗口\r\n", v.Route, v.Title, v.Detail, c.cfg.policy, c.v6)
	fmt.Fprint(&b, v.WebSummary, "\r\n", c.cfg.modeName(), " · ", c.webStats.summary(), "\r\n临时 Edge（不加载图片） · ", edgeText(c), "\r\n")
	if c.log.recorder == nil {
		b.WriteString("本地诊断文件未启用，仅保留本次内存记录。\r\n")
	}
	for _, h := range c.names {
		g := c.groups[h]
		addr := "无映射"
		if ip := c.applied[h]; ip.IsValid() {
			addr = ip.String()
		} else if slices.Contains(c.skipped, h) {
			addr = "已有手动记录"
		}
		fmt.Fprintf(&b, "%s  hosts=%s  候选=%d  接力路由=%s  最近TLS=%s  最近正文=%s", h, addr, len(g.peers), routeText(c.routes()[h]), lastTime(g.lastHandshake), lastTime(g.lastContent))
		if g.lastWinner.IsValid() {
			fmt.Fprintf(&b, "  最近接力=%s", g.lastWinner)
		}
		fmt.Fprintf(&b, "  %s  下次=%s\r\n", c.domainState(h, now), c.nextCheck(h, now))
		for _, p := range g.peers {
			state := "未通过"
			if p.ok+p.bad == 0 {
				state = "尚未测试"
			}
			if p.tlsBusy {
				if h == web && p.longWeb {
					state = "延时复测中"
				} else {
					state = "握手中"
				}
			}
			if p.healthy(now) {
				state = "已验 TLS"
			} else if p.blocked.After(now) {
				state = "暂停至 " + p.blocked.Format("15:04:05")
			}
			if p.partial {
				state += " · 半通待复核"
			}
			fmt.Fprintf(&b, "  %s %s %s 成功=%d 失败=%d 抖动=%d ms 最近正文=%s\r\n", p.ip, p.source, state, p.ok, p.bad, p.jitter.Milliseconds(), lastTime(p.lastBody))
			if p.quietCount > 0 {
				fmt.Fprintf(&b, "    相同失败已合并 %d 次\r\n", p.quietCount)
			}
			if p.observed(now) {
				fmt.Fprintf(&b, "    近 30 秒活跃下行估计 %s\r\n", rateText(p.activeBPS))
			}
			if p.pulse.Elapsed != 0 {
				fmt.Fprintf(&b, "    握手 %s\r\n", sampleReport(p.pulse))
			}
			if p.body.Elapsed != 0 {
				fmt.Fprintf(&b, "    正文 %s\r\n", sampleReport(p.body))
			}
		}
	}
	b.WriteString("最近事件（最多 100 条，耗时单位为毫秒）\r\n")
	b.WriteString(strings.Join(c.log.recent(), "\r\n"))
	return b.String()
}
