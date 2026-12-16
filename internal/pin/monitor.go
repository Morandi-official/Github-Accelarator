package pin

import (
	"context"
	"errors"
	"fmt"
	"io"
	"maps"
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

const (
	poll     = 2 * time.Second
	health   = 2 * time.Minute
	reselect = 30 * time.Minute
)

type writer func(map[string]netip.Addr) ([]string, error)
type monitor struct {
	directOnly bool
	desktop    bool
	edge       func(context.Context) string
	relay      func(context.Context, []netip.Addr) (relayServer, error)
	localReady func(context.Context) bool
	detect     func() winproxy.State
	apply      writer
	examine    func(context.Context, survey, bool, []netip.Addr, func(report))
	verify     func(context.Context, netip.Addr) (time.Duration, string)
	confirm    func(context.Context, netip.Addr) string
	alternate  func(context.Context, []netip.Addr) choice
	browser    func(netip.Addr) winproxy.BrowserState
	interval   time.Duration
}

func system() monitor {
	x := newExaminer()
	return monitor{
		detect: winproxy.DetectForPins, apply: hostfile.Apply, interval: poll,
		verify: pinprobe.SystemPage, confirm: pinprobe.ConfirmResolution, browser: winproxy.BrowserTCP,
		examine: func(ctx context.Context, prev survey, full bool, except []netip.Addr, emit func(report)) {
			x.excluding(except).run(ctx, prev, full, emit)
		},
		alternate: func(ctx context.Context, except []netip.Addr) choice {
			return x.excluding(except).selectHost(ctx, web, choice{}, pinprobe.Asset{}, true)
		},
	}
}

// Drop stale snapshots instead of blocking the route monitor on a window
// that is being moved, minimized, or closed by the user.
func publish(out chan pinview.State, view pinview.State) {
	select {
	case out <- view:
		return
	default:
	}
	select {
	case <-out:
	default:
	}
	select {
	case out <- view:
	default:
	}
}

func dataRow(host, status string, c choice) pinview.Row {
	row := pinview.Row{Host: host, Status: status, IP: "—", Delay: "—", Speed: "—"}
	if c.ip.IsValid() {
		row.IP = c.ip.String()
		row.Delay = fmt.Sprintf("%d ms", max(int64(1), c.delay.Milliseconds()))
		if host == raw || host == release {
			v := float64(c.speed) / 1024
			if v >= 1024 {
				row.Speed = fmt.Sprintf("%.1f MiB/s", v/1024)
			} else {
				row.Speed = fmt.Sprintf("%.0f KiB/s", v)
			}
		}
	}
	return row
}

type session struct {
	network      winproxy.State
	paused, busy bool
	data         survey
	skipped      []string
	page         primary
	browser      observation
	edge         edgeState
}

func (s session) view() pinview.State {
	v := pinview.State{Paused: s.paused, CanRetry: s.canRetry(), Busy: s.busy || s.page.job.result != nil || s.readyEdge()}
	names := hostfile.Hosts()
	active := !s.paused && s.network.Mode == "direct"
	n := 0
	for _, h := range names {
		c, ok := s.data[h]
		label := c.status
		switch {
		case !active:
			label = "已暂停"
		case !ok:
			label = "优选中"
		case slices.Contains(s.skipped, h):
			label = "已跳过"
			c = choice{}
		case h == web && c.ip.IsValid():
			v.CanSwitch = true
			label = "复核中"
			if s.page.job.result != nil && !s.page.job.expected.IsValid() {
				label, v.CanSwitch = "换址中", false
			} else if c.ip == s.page.provisional {
				label = "复测中"
				if s.page.job.edge {
					label = "Edge 检测"
				}
			}
			if c.ip == s.page.checked {
				label = s.edge.label(c.ip)
				if s.page.job.edge {
					label = "Edge 检测"
				}
				v.CanEdge = s.edge.available && !v.Busy
				if s.edge.relay != nil {
					v.Relay = true
					c.ip = localWeb
				}
				n++
			}
		case c.ip.IsValid():
			label = "已锁定"
			n++
		case label == "":
			label = "未通过"
		}
		v.Rows = append(v.Rows, dataRow(h, label, c))
	}
	switch {
	case s.paused:
		v.Title = "已暂停优选"
		v.Detail = "已移除本程序的 hosts 记录。点击「继续优选」重新检测。"
	case !active:
		switch s.network.Mode {
		case "tun", "flclash":
			v.Title = "已切换至 FlClash"
			v.Detail = "已撤销锁定。关闭系统代理和 TUN 后自动重新优选。"
		case "offline":
			v.Title = "正在等待网络连接"
			v.Detail = "已撤销锁定。联网后自动重新优选。"
		default:
			v.Title = "暂不锁定，已恢复原解析"
			v.Detail = s.network.Detail
			v.Problem = true
		}
	case s.page.job.edge || s.readyEdge():
		v.Title = "正在用 Edge 验证仓库"
		v.Detail = "临时窗口在后台读取仓库文件列表。失败时自动测试其他直连 IP。"
		if s.page.provisional.IsValid() {
			v.Detail = "系统首页" + s.page.issue + "，正在核对解析并用 Edge 读取仓库文件列表。"
		}
		if s.edge.relay != nil {
			v.Title = "正在验证本机 HTTPS 接力"
			v.Detail = "仅接力 github.com:443。验证失败将自动撤销，使用 SSH 请点「退回直连」。"
		}
	case s.page.job.expected.IsValid():
		v.Title = "正在复核 GitHub 首页"
		v.Detail = "已临时写入地址。正在按域名核对系统连接并读取完整首页。"
	case s.page.job.retry:
		v.Title = "正在重试 GitHub 主站"
		v.Detail = "重新测试仓库、首页和 Git。保留其余域名的现有记录。"
	case s.page.job.result != nil:
		v.Title = "正在更换 GitHub 主站 IP"
		v.Detail = "已撤销原主站记录。正在测试其他地址。"
		if s.page.last == browserStall {
			v.Detail = "浏览器连接主站持续超时，正在单独更换主站 IP。换好后请刷新网页。"
		} else if edgeFailure(s.page.last) {
			v.Detail = s.page.last + "，正在为日常浏览器测试其他直连 IP。"
		} else if s.page.last != "" && s.page.last != "手动换址" {
			v.Detail = "系统复核" + s.page.last + "，已撤销该地址，正在测试其他 IP。"
		}
	case s.busy:
		v.Title = fmt.Sprintf("正在优选 · 已锁定 %d / %d", n, len(names))
		v.Detail = "正在检查仓库、首页、Git 和附件。主站还需通过系统解析复核。"
	default:
		v.Title = fmt.Sprintf("已锁定 %d / %d 个域名", n, len(names))
		v.Problem = n < len(names)
		if s.page.checked.IsValid() {
			v.Title = fmt.Sprintf("系统首页验证通过 · 已锁定 %d / %d", n, len(names))
		}
		switch {
		case slices.Contains(s.skipped, web):
			v.Detail = "已有手工主站记录，已跳过。请检查 hosts 中的 github.com。"
		case resolutionError(s.page.last):
			v.Detail = "系统解析未选中目标 IP，已撤销主站记录。请检查本机 DNS 或代理软件。"
		case s.page.last == "手动换址":
			v.Detail = "暂无可用备用地址，已恢复主站原解析。稍后将自动重试。"
		case s.page.last == browserStall:
			v.Detail = "浏览器连接超时，暂未找到可用替代地址。已恢复主站原解析。"
		case s.page.last != "":
			v.Detail = "系统复核" + s.page.last + "，暂未找到可用替代地址。已恢复主站原解析。"
		case s.browser.notice(s.page.checked) != "":
			v.Detail = s.browser.notice(s.page.checked)
			if s.browser.consecutive >= 2 {
				v.Problem = true
			}
		case len(s.skipped) > 0:
			v.Detail = "已跳过 hosts 中的已有记录，请检查对应域名。程序不会覆盖它们。"
		case !s.data[web].ip.IsValid():
			v.Detail = "主站未通过验证，仓库和 Git 可能无法连接。请确认校园网已登录。"
		case !s.data[release].ip.IsValid():
			v.Detail = "仓库可用，附件未通过验证。未锁定的域名保留原解析，将自动重试。"
		case n < len(names):
			v.Detail = "主站已通过系统验证。其他未通过的域名保留原解析，将自动重试。"
		default:
			v.Detail = fmt.Sprintf("系统直连读取完整首页用时 %.2f 秒。浏览器仍超时，可点「换主站 IP」。", s.page.delay.Seconds())
		}
	}
	if v.CanRetry {
		v.Title = fmt.Sprintf("主站等待重试 · 已锁定 %d / %d", n, len(names))
		cause := s.data[web].status
		if s.page.last != "" && s.page.last != "手动换址" && !edgeFailure(s.page.last) && s.page.last != browserStall {
			cause = "系统复核" + s.page.last
		}
		if cause == "" {
			cause = "暂无可用地址"
		}
		v.Detail = cause + "，已恢复主站原解析。将自动重试，也可点「重试主站」。"
	}
	if s.edge.desktop && !v.Busy && active && s.page.checked.IsValid() {
		s.edge.describe(&v, n, len(names))
		if s.edge.status == "Edge 通过" {
			switch {
			case s.browser.consecutive >= 2:
				v.Detail = s.browser.notice(s.page.checked)
			case s.page.issue != "":
				v.Detail = "系统首页" + s.page.issue + "，Edge 已读到仓库文件列表。请刷新原来的页面。"
			case !s.data[release].ip.IsValid() || slices.Contains(s.skipped, release):
				v.Detail = "Edge 已读到仓库。Release 附件未锁定，请查看附件行的状态。"
			}
		}
	}
	return v
}

type round struct {
	cancel context.CancelFunc
	events chan report
}

func (m monitor) start(ctx context.Context, prev survey, full bool, except []netip.Addr) round {
	ctx, cancel := context.WithTimeout(ctx, 80*time.Second)
	events := make(chan report, len(hostfile.Hosts()))
	go func() {
		defer close(events)
		defer cancel()
		m.examine(ctx, prev, full, except, func(r report) {
			select {
			case events <- r:
			case <-ctx.Done():
			}
		})
	}()
	return round{cancel, events}
}

// The monitor owns all writes. Probe workers produce immutable results on a
// fresh channel for each round. An old route can never publish into a new one.
func (m monitor) run(ctx context.Context, states chan pinview.State, actions <-chan string) (err error) {
	var s session
	var task round
	var due, nextFull time.Time
	var seen map[string]bool
	// A UI action must operate on the applied address, never on a
	// selection waiting for the next coalesced hosts write.
	pending := make(survey)
	var ignoreWeb bool
	var retry time.Duration
	stop := func() {
		if task.cancel != nil {
			task.cancel()
		}
		task = round{}
		s.busy = false
	}
	defer func() {
		stop()
		s.page.cancel()
		defer s.edge.close()
		if _, e := m.apply(nil); e != nil {
			err = errors.Join(err, fmt.Errorf("退出恢复失败，请运行 ga.exe restore 并检查 hosts。%w", e))
		}
	}()
	ticker := time.NewTicker(m.interval)
	defer ticker.Stop()
	// A clean start also undoes any surviving records after sudden power loss.
	reset := func(n winproxy.State, paused bool) error {
		stop()
		s.page.cancel()
		clear(pending)
		ignoreWeb = false
		if _, e := m.apply(nil); e != nil {
			return e
		}
		s.edge.close()
		s = session{network: n, paused: paused, data: make(survey),
			edge: edgeState{desktop: m.desktop || m.edge != nil, available: m.edge != nil, directOnly: s.edge.directOnly || m.directOnly}}
		if paused || n.Mode != "direct" {
			publish(states, s.view())
		}
		due, nextFull = time.Time{}, time.Time{}
		retry = 0
		return nil
	}
	start := func() {
		full := !time.Now().Before(nextFull)
		if full {
			nextFull = time.Now().Add(reselect)
		}
		s.page.retryAt = time.Time{}
		if !s.data[web].ip.IsValid() {
			s.page.reconsider()
		}
		prev := maps.Clone(s.data)
		except := s.page.excluded()
		if slices.Contains(except, prev[web].ip) {
			delete(prev, web)
		}
		s.page.replacements = 0
		clear(pending)
		ignoreWeb = false
		task = m.start(ctx, prev, full, except)
		seen = make(map[string]bool)
		s.busy = true
		publish(states, s.view())
	}
	commit := func() error {
		if ctx.Err() != nil {
			return nil
		}
		// Re-read proxy/TUN and route immediately before and after every
		// mutation. Never wait for a slow probe to finish before restoring.
		if n := m.detect(); n != s.network {
			return reset(n, s.paused)
		}
		site, freshWeb := pending[web]
		if freshWeb && !site.ip.IsValid() {
			s.page.last = ""
		}
		maps.Copy(s.data, pending)
		clear(pending)
		wanted := make(map[string]netip.Addr)
		for name, c := range s.data {
			if c.ip.IsValid() {
				wanted[name] = c.ip
			}
		}
		ip := wanted[web]
		local := s.edge.relay != nil && ip.IsValid() && s.edge.upstream == ip
		if local {
			wanted[web] = localWeb
		}
		skipped, e := m.apply(wanted)
		if e != nil {
			return e
		}
		if n := m.detect(); n != s.network {
			return reset(n, s.paused)
		}
		s.skipped = skipped
		if slices.Contains(skipped, web) {
			ip = netip.Addr{}
			s.edge.recheck()
		}
		if local && ip.IsValid() {
			s.page.checked = ip
		} else {
			if s.edge.relay != nil && s.edge.upstream.IsValid() {
				s.edge.recheck()
			}
			s.edge.close()
			s.page.afterWrite(ctx, m, ip, freshWeb)
		}
		if s.page.checked != s.browser.ip {
			s.browser = observation{}
		}
		publish(states, s.view())
		return nil
	}
	// Rollback and trial writes take the same route guards as every other
	// hosts change. On failure, return to a system-verified Git address.
	fallback := func() error {
		pending[web] = s.fallback(ctx, m)
		return commit()
	}
	// Do not schedule a full survey early if only the main site needs help.
	retryLater := func() {
		if !s.edge.desktop || !s.data[release].ip.IsValid() {
			due = time.Now().Add(30 * time.Second)
		}
	}
	retrySite := func() error {
		if !s.canRetry() || m.alternate == nil {
			return nil
		}
		if n := m.detect(); n != s.network {
			return reset(n, s.paused)
		}
		s.retrySite(ctx, m)
		publish(states, s.view())
		return nil
	}
	// A user switch and a failed system read invalidate only github.com.
	// Unrelated probes may continue. Suppress later results from the old
	// survey for this one name and leave the other mappings untouched.
	replace := func(reason string) error {
		ip := s.data[web].ip
		if !ip.IsValid() || slices.Contains(s.skipped, web) {
			return nil
		}
		if n := m.detect(); n != s.network {
			return reset(n, s.paused)
		}
		if s.busy {
			ignoreWeb = true
			seen[web] = true
		}
		if reason == "手动换址" || reason == browserStall {
			s.edge.recheck()
			if reason == "手动换址" {
				s.page.replacements = 0
				if s.edge.relay != nil {
					s.edge.directOnly = true
					s.edge.upstream = netip.Addr{}
					s.page.cancel()
					pending[web] = s.data[web]
					return commit()
				}
			}
		}
		s.page.reject(ip, reason)
		// Edge checks only run when the survey is idle. Preserve the
		// system-verified Git route while looking for a better browser IP.
		// This also avoids exposing new clients to untrusted DNS in between.
		if edgeFailure(reason) && !s.busy && s.page.replacements < maxReplacements {
			s.page.replace(ctx, m)
			publish(states, s.view())
			return nil
		}
		s.data[web] = choice{status: reason}
		delete(pending, web)
		if !resolutionError(reason) && s.page.replacements < maxReplacements {
			s.page.replace(ctx, m)
			s.data[web] = choice{status: "换址中"}
		} else if len(s.edge.failed) > 0 && !resolutionError(reason) {
			return fallback()
		} else {
			s.edge.recheck()
			retryLater()
		}
		return commit()
	}
	if e := reset(m.detect(), false); e != nil {
		return e
	}
	for ctx.Err() == nil {
		s.scheduleRetry(time.Now())
		if !due.IsZero() && s.readyEdge() {
			s.startEdge(ctx, m)
			publish(states, s.view())
		}
		if !s.paused && s.network.Mode == "direct" && !s.busy && s.page.job.result == nil && !time.Now().Before(due) {
			start()
		} else if !s.page.retryAt.IsZero() && !time.Now().Before(s.page.retryAt) {
			if e := retrySite(); e != nil {
				return e
			}
		}
		select {
		case <-ctx.Done():
			return nil
		case action := <-actions:
			switch action {
			case "pause", "resume":
				if e := reset(m.detect(), action == "pause"); e != nil {
					return e
				}
			case "retry":
				if e := retrySite(); e != nil {
					return e
				}
			case "switch":
				if !s.paused && s.network.Mode == "direct" {
					if e := replace("手动换址"); e != nil {
						return e
					}
				}
			case "edge":
				if s.view().CanEdge {
					if n := m.detect(); n != s.network {
						if e := reset(n, false); e != nil {
							return e
						}
						continue
					}
					s.page.replacements = 0
					s.edge.recheck()
				}
			case "refresh":
				if !s.paused && !s.busy && s.page.job.result == nil {
					if n := m.detect(); n != s.network {
						if e := reset(n, false); e != nil {
							return e
						}
					}
					s.edge.recheck()
					nextFull = time.Time{}
					due = time.Time{}
				}
			}
		case <-ticker.C:
			if s.paused {
				continue
			}
			n := m.detect()
			if n != s.network {
				if e := reset(n, false); e != nil {
					return e
				}
			} else if len(pending) != 0 {
				if e := commit(); e != nil {
					return e
				}
			}
			if ip := s.page.checked; ip.IsValid() && m.browser != nil && !s.page.job.edge && s.edge.relay == nil {
				before := s.browser.notice(ip)
				if s.browser.observe(time.Now(), ip, m.browser(ip)) {
					if e := replace(browserStall); e != nil {
						return e
					}
				} else if before != s.browser.notice(ip) {
					publish(states, s.view())
				}
			}
		case page := <-s.page.job.result:
			if ctx.Err() != nil {
				return nil
			}
			if n := m.detect(); n != s.network {
				if e := reset(n, s.paused); e != nil {
					return e
				}
				continue
			}
			job := s.page.job
			ip := job.expected
			s.page.cancel()
			if job.edge {
				if job.rescue {
					s.page.provisional = netip.Addr{}
					if page.reason == "" {
						s.page.checked = ip
					} else if !edgeFailure(page.reason) {
						// An unavailable or cancelled browser proves nothing.
						reason := s.page.issue
						if resolutionError(page.reason) {
							reason = page.reason
						}
						if e := replace(reason); e != nil {
							return e
						}
						continue
					}
				}
				if s.edge.relay == nil && edgeFailure(page.reason) {
					s.edge.failed = append(s.edge.failed, s.data[web])
					s.edge.status = page.reason
					if e := replace(page.reason); e != nil {
						return e
					}
					continue
				}
				s.finishEdge(ip, page.reason, job.hits)
				if s.edge.relay != nil && !s.edge.upstream.IsValid() {
					pending[web] = s.data[web]
					if e := commit(); e != nil {
						return e
					}
				} else {
					publish(states, s.view())
				}
			} else if !ip.IsValid() {
				if page.next.ip.IsValid() {
					pending[web] = page.next
					if e := commit(); e != nil {
						return e
					}
				} else if len(s.edge.failed) > 0 {
					if e := fallback(); e != nil {
						return e
					}
				} else {
					status := s.page.last
					if job.retry {
						status = page.next.status
						if status == "" {
							status = "未通过"
						}
					}
					if status == "手动换址" {
						status = "暂无备用"
					}
					s.data[web] = choice{status: status}
					retryLater()
					publish(states, s.view())
				}
			} else if page.reason != "" {
				if s.rescue(m, job, page.reason) {
					publish(states, s.view())
					continue
				}
				if job.rollback {
					// Do not start an unbounded rotation after a failed relay.
					s.page.replacements = maxReplacements
				}
				if e := replace(page.reason); e != nil {
					return e
				}
			} else {
				s.page.checked = ip
				s.page.delay = page.delay
				s.page.last = ""
				publish(states, s.view())
			}
		case result, ok := <-task.events:
			if ok {
				if result.host == web && ignoreWeb {
					continue
				}
				pending[result.host] = result.choice
				seen[result.host] = true
				continue
			}
			stop()
			// Don't leave a stale pin if an entire validation round timed out.
			for _, name := range hostfile.Hosts() {
				if !seen[name] {
					pending[name] = choice{status: "超时"}
				}
			}
			if e := commit(); e != nil {
				return e
			}
			if nextFull.IsZero() { // A route change during commit reset this round.
				continue
			}
			if (!s.edge.desktop && !s.data[web].ip.IsValid()) || !s.data[release].ip.IsValid() {
				retry = min(health, max(30*time.Second, retry*2))
				due = time.Now().Add(retry)
			} else {
				retry = 0
				due = time.Now().Add(health)
			}
		}
	}
	return nil
}

func Run(ctx context.Context, states chan pinview.State, actions <-chan string) error {
	return system().run(ctx, states, actions)
}

// Scan runs preselection only. Post-write verification is specific to
// pinning. This command never requests elevation or writes hosts.
func Scan(ctx context.Context, w io.Writer) error {
	m := system()
	initial := m.detect()
	if initial.Mode != "direct" {
		return fmt.Errorf("当前未使用直连，已跳过测速。%s", initial.Detail)
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	task := m.start(ctx, nil, true, nil)
	defer task.cancel()
	tick := time.NewTicker(poll)
	defer tick.Stop()
	fmt.Fprintln(w, "只读优选 · 不写入 hosts，不验证系统实际选用的地址")
	found := make(survey)
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-tick.C:
			if m.detect() != initial {
				return errors.New("网络或代理已切换，已停止测速")
			}
		case r, ok := <-task.events:
			if !ok {
				if m.detect() != initial {
					return errors.New("线路已变化，结果已失效")
				}
				if !found[web].ip.IsValid() || !found[release].ip.IsValid() {
					return errors.New("仓库或 Release 未通过验证")
				}
				return nil
			}
			found[r.host] = r.choice
			row := dataRow(r.host, r.choice.status, r.choice)
			if r.choice.ip.IsValid() {
				row.Status = "通过 2/2"
			}
			fmt.Fprintf(w, "%-40s %s  %s  %s  %s\n", r.host, row.Status, row.IP, row.Delay, row.Speed)
		}
	}
}
