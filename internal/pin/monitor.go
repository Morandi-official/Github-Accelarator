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
	detect   func() winproxy.State
	apply    writer
	examine  func(context.Context, survey, bool, func(report))
	interval time.Duration
}

func system() monitor {
	return monitor{winproxy.DetectForPins, hostfile.Apply, newExaminer().run, poll}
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
}

func (s session) view() pinview.State {
	v := pinview.State{Paused: s.paused, Busy: s.busy}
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
	case s.busy:
		v.Title = fmt.Sprintf("正在优选 · 已锁定 %d / %d", n, len(names))
		v.Detail = "正在验证仓库、Git 和附件内容。已锁定的域名可直接使用。"
	default:
		v.Title = fmt.Sprintf("已锁定 %d / %d 个域名", n, len(names))
		v.Problem = n < len(names)
		switch {
		case len(s.skipped) > 0:
			v.Detail = "已跳过 hosts 中的已有记录，请检查对应域名。程序不会覆盖它们。"
		case !s.data[web].ip.IsValid():
			v.Detail = "主站未通过验证，仓库和 Git 可能无法连接。请确认校园网已登录。"
		case !s.data[release].ip.IsValid():
			v.Detail = "仓库可用，附件未通过验证。未锁定的域名保留原解析，将自动重试。"
		case n < len(names):
			v.Detail = "可直接使用日常浏览器和 Git。未通过的域名保留原解析，将自动重试。"
		default:
			v.Detail = "直接在日常浏览器和 Git 中使用。每两分钟复测，切网自动重选。"
		}
	}
	return v
}

type round struct {
	cancel context.CancelFunc
	events chan report
}

func (m monitor) start(ctx context.Context, prev survey, full bool) round {
	ctx, cancel := context.WithTimeout(ctx, 80*time.Second)
	events := make(chan report, len(hostfile.Hosts()))
	go func() {
		defer close(events)
		defer cancel()
		m.examine(ctx, prev, full, func(r report) {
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
	var dirty bool
	var retry time.Duration
	stop := func() {
		if task.cancel != nil {
			task.cancel()
		}
		task = round{}
		s.busy = false
		dirty = false
	}
	defer func() {
		stop()
		if _, e := m.apply(nil); e != nil {
			err = errors.Join(err, fmt.Errorf("退出恢复失败，请运行 ga.exe restore 并检查 hosts。%w", e))
		}
	}()
	ticker := time.NewTicker(m.interval)
	defer ticker.Stop()
	// A clean start also undoes any surviving records after sudden power loss.
	reset := func(n winproxy.State, paused bool) error {
		stop()
		if _, e := m.apply(nil); e != nil {
			return e
		}
		s = session{network: n, paused: paused, data: make(survey)}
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
		task = m.start(ctx, maps.Clone(s.data), full)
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
		wanted := make(map[string]netip.Addr)
		for name, c := range s.data {
			if c.ip.IsValid() {
				wanted[name] = c.ip
			}
		}
		skipped, e := m.apply(wanted)
		if e != nil {
			return e
		}
		if n := m.detect(); n != s.network {
			return reset(n, s.paused)
		}
		s.skipped = skipped
		dirty = false
		publish(states, s.view())
		return nil
	}
	if e := reset(m.detect(), false); e != nil {
		return e
	}
	for ctx.Err() == nil {
		if !s.paused && s.network.Mode == "direct" && !s.busy && !time.Now().Before(due) {
			start()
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
			case "refresh":
				if !s.paused && !s.busy {
					if n := m.detect(); n != s.network {
						if e := reset(n, false); e != nil {
							return e
						}
					}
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
			} else if dirty {
				if e := commit(); e != nil {
					return e
				}
			}
		case result, ok := <-task.events:
			if ok {
				s.data[result.host] = result.choice
				seen[result.host] = true
				dirty = true
				continue
			}
			stop()
			// Don't leave a stale pin if an entire validation round timed out.
			for _, name := range hostfile.Hosts() {
				if !seen[name] {
					s.data[name] = choice{status: "超时"}
				}
			}
			if e := commit(); e != nil {
				return e
			}
			if nextFull.IsZero() { // A route change during commit reset this round.
				continue
			}
			if !s.data[web].ip.IsValid() || !s.data[release].ip.IsValid() {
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

// Scan runs exactly the same checks as pinning without acquiring any
// elevated privilege, touching hosts or opening a local service.
func Scan(ctx context.Context, w io.Writer) error {
	m := system()
	initial := m.detect()
	if initial.Mode != "direct" {
		return fmt.Errorf("当前未使用直连，已跳过测速。%s", initial.Detail)
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	task := m.start(ctx, nil, true)
	defer task.cancel()
	tick := time.NewTicker(poll)
	defer tick.Stop()
	fmt.Fprintln(w, "只读优选 · 不写入 hosts")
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
