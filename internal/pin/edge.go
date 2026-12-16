// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"fmt"
	"net"
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/webrelay"
)

type relayServer interface {
	Count() uint64
	Close()
}

var localWeb = netip.MustParseAddr(hostfile.RelayIP)

// The relay has only fixed, previously verified upstreams. Do not use a
// local address as a candidate in the next survey, or as a DNS seed.
type edgeState struct {
	desktop, available, directOnly bool
	tested, upstream               netip.Addr
	status, detail                 string
	retry                          time.Time
	failed                         []choice
	relay                          relayServer
}

func (e *edgeState) close() {
	if e.relay != nil {
		e.relay.Close()
		e.relay = nil
		e.upstream = netip.Addr{}
	}
}

func (e *edgeState) recheck() {
	e.tested = netip.Addr{}
	e.retry = time.Time{}
	e.status, e.detail = "", ""
	e.failed = nil
}

func (e *edgeState) wants(ip netip.Addr) bool {
	return e.available && ip.IsValid() && (ip != e.tested || !e.retry.IsZero() && !time.Now().Before(e.retry))
}

func (e *edgeState) label(ip netip.Addr) string {
	switch {
	case !e.desktop:
		return "已验证"
	case !e.available:
		return "仅系统"
	case e.wants(ip):
		return "Edge 检测"
	default:
		return e.status
	}
}

func (e *edgeState) describe(v *pinview.State, n, total int) {
	if !e.desktop {
		return
	}
	switch {
	case !e.available:
		v.Title = fmt.Sprintf("仅系统验证 · 已锁定 %d / %d", n, total)
		v.Detail = "Edge 未实测。请在普通桌面双击 ga.exe，再同意管理员权限提示。"
		v.Problem = true
	case e.status == "Edge 通过":
		v.Title = fmt.Sprintf("Edge 已读到仓库 · 已锁定 %d / %d", n, total)
		v.Detail = "临时 Edge 已加载仓库文件列表。日常窗口若仍超时，可点「换主站 IP」。"
	case e.status == "接力通过":
		v.Title = "Edge 已读到仓库 · 本机 HTTPS 接力"
		v.Detail = "仅 github.com:443 接力。SSH 等端口可能受影响，可点「退回直连」。"
	default:
		v.Title = "系统直连可用 · " + e.status
		v.Detail = e.detail
		v.Problem = true
	}
}

func (s *session) readyEdge() bool {
	return !s.busy && !s.paused && s.network.Mode == "direct" && s.page.job.result == nil && (s.page.provisional.IsValid() || s.edge.wants(s.page.checked))
}

// Edge runs on the non-elevated side of the UAC split. Cleanup and route
// changes never wait on a browser. A stale reply has no reference to the
// channel of the next attempt.
func (s *session) startEdge(parent context.Context, m monitor) {
	ctx, cancel := context.WithTimeout(parent, 35*time.Second)
	out := make(chan pageResult, 1)
	// A later browser refresh cannot turn an earlier system timeout
	// into an ordinary system success. Require the same evidence again.
	if s.page.issue != "" && s.page.checked.IsValid() && s.edge.relay == nil {
		s.page.provisional, s.page.checked = s.page.checked, netip.Addr{}
	}
	job := pageJob{edge: true, expected: s.page.checked, cancel: cancel, result: out}
	if s.page.provisional.IsValid() {
		job.expected, job.rescue = s.page.provisional, true
	}
	local := s.edge.relay != nil
	if local {
		job.hits = s.edge.relay.Count()
	}
	s.page.job = job
	go func() {
		defer cancel()
		if local && m.localReady != nil && !m.localReady(ctx) {
			out <- pageResult{reason: "接力解析失败"}
			return
		}
		// A timeout is not evidence of a DNS mismatch. Require a real
		// browser result between two independent by-name checks.
		if job.rescue {
			if reason := m.confirm(ctx, job.expected); reason != "" {
				out <- pageResult{reason: reason}
				return
			}
		}
		status := m.edge(ctx)
		if job.rescue && ctx.Err() == nil {
			if reason := m.confirm(ctx, job.expected); reason != "" {
				status = reason
			}
		}
		if ctx.Err() != nil {
			status = "未实测"
		}
		out <- pageResult{reason: status}
	}()
}

func edgeFailure(status string) bool {
	return status == "Edge 超时" || status == "Edge 失败"
}

// Keep only this round's HTTPS-tested repository/home/Git candidates.
// Each public rollback needs fresh system verification. A relay may be tried after the
// direct alternatives are exhausted, on this network and within this run.
func (s *session) fallback(ctx context.Context, m monitor) choice {
	e := &s.edge
	site := e.failed[len(e.failed)-1]
	delete(s.page.blocked, site.ip)
	s.page.last = ""
	s.page.checked = netip.Addr{}
	e.tested = site.ip
	e.retry = time.Now().Add(10 * time.Minute)
	e.detail = "Edge 未读到仓库。保留系统验证过的直连 IP，可点「复测 Edge」。"
	if !e.directOnly && m.relay != nil {
		var ips []netip.Addr
		for i := len(e.failed) - 1; i >= 0; i-- {
			if ip := e.failed[i].ip; !slices.Contains(ips, ip) {
				ips = append(ips, ip)
			}
		}
		// The monitor closes the listener *after* removing the mapping,
		// including on application exit.
		server, err := m.relay(context.WithoutCancel(ctx), ips)
		if err == nil && server != nil {
			e.relay, e.upstream = server, site.ip
			e.recheck()
		} else {
			e.detail = "本机接力不可用，保留系统直连。请检查本机 443 端口是否占用。"
		}
	}
	if e.relay == nil {
		s.page.rollback = site.ip
	}
	e.failed = nil
	return site
}

func (s *session) finishEdge(ip netip.Addr, status string, hits uint64) {
	e := &s.edge
	e.tested = ip
	e.retry = time.Time{}
	e.failed = nil
	e.detail = ""
	if e.relay != nil {
		if status == "" && e.relay.Count() > hits {
			e.status = "接力通过"
			e.retry = time.Now().Add(10 * time.Minute)
			return
		}
		// Stop advertising localhost *before* shutting down its listener.
		e.upstream = netip.Addr{}
		s.page.rollback = ip
		e.status = "仅系统"
		if edgeFailure(status) {
			e.status = status
		}
		e.detail = "接力未通过 Edge 仓库验证，已退回直连。可点「复测 Edge」。"
		e.retry = time.Now().Add(10 * time.Minute)
		return
	}
	if status == "" {
		e.status = "Edge 通过"
		e.retry = time.Now().Add(reselect)
		return
	}
	e.status = "仅系统"
	e.detail = "未能确认 Edge 加载了仓库，已保留直连。请检查 Edge 是否可用，再点「复测 Edge」。"
}

func relayResolved(parent context.Context) bool {
	ctx, cancel := context.WithTimeout(parent, 3*time.Second)
	defer cancel()
	for {
		ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", web)
		if err == nil && len(ips) > 0 && !slices.ContainsFunc(ips, func(ip netip.Addr) bool { return ip.Unmap() != localWeb }) {
			return true
		}
		select {
		case <-ctx.Done():
			return false
		case <-time.After(200 * time.Millisecond):
		}
	}
}

// RunDesktop tests the direct mapping in a separate, unprivileged Edge.
// Only an unsuccessful direct browser check can enable a github.com relay.
func RunDesktop(ctx context.Context, states chan pinview.State, actions <-chan string, check func(context.Context) string, directOnly bool) error {
	m := system()
	m.desktop, m.edge, m.directOnly = true, check, directOnly
	m.localReady = relayResolved
	m.relay = func(ctx context.Context, ips []netip.Addr) (relayServer, error) {
		return webrelay.Start(ctx, ips)
	}
	return m.run(ctx, states, actions)
}
