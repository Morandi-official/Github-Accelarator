// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"net"
	"net/netip"
	"os"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/diaglog"
	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

type diagReport struct {
	Version      string               `json:"version"`
	Started      time.Time            `json:"startedUtc"`
	Elapsed      int64                `json:"elapsedMs"`
	Mode         string               `json:"mode"`
	IPv6         bool                 `json:"ipv6"`
	Hosts        string               `json:"hostsState"`
	HostsChanged bool                 `json:"hostsChanged"`
	RouteChanged bool                 `json:"routeChanged"`
	TimedOut     bool                 `json:"timedOut"`
	Snapshot     string               `json:"snapshotUtc,omitempty"`
	Fresh        bool                 `json:"snapshotFresh"`
	Paths        []diagPath           `json:"paths"`
	Candidates   []route.DirectSample `json:"candidates"`
}

const (
	wrongRelay   = "接力地址共享或错配，浏览器可能误复用 HTTP/2 连接"
	wrongBackend = "网页域名指向已知资源服务器，可能出现 Fastly 域名错误"
)

type diagPath struct {
	Host               string     `json:"host"`
	Checked            string     `json:"checkedUtc,omitempty"`
	Status             string     `json:"status"`
	HostsChanged       bool       `json:"hostsChanged"`
	Managed            string     `json:"managedIp,omitempty"`
	System             []string   `json:"systemIps,omitempty"`
	ExpectedRelay      string     `json:"expectedRelayIp"`
	RelayWarning       string     `json:"relayWarning,omitempty"`
	BackendWarning     string     `json:"backendWarning,omitempty"`
	Resolution         string     `json:"resolution"`
	SnapshotCandidates *int       `json:"snapshotCandidateCount,omitempty"`
	SnapshotPeers      *int       `json:"snapshotRelayCount,omitempty"`
	Relay              *diagHTTPS `json:"relayHttps,omitempty"`
}

type diagHTTPS struct {
	Status  string `json:"status"`
	Code    int    `json:"httpCode"`
	Elapsed int64  `json:"elapsedMs"`
	TCP     int64  `json:"tcpMs,omitempty"`
	TLS     int64  `json:"tlsMs,omitempty"`
	TTFB    int64  `json:"ttfbMs,omitempty"`
	First64 int64  `json:"first64Ms,omitempty"`
	Bytes   int    `json:"bytes,omitempty"`
}

type diagConfig struct {
	detect   func() winproxy.State
	network  func() (string, bool)
	pins     func() (map[string]netip.Addr, error)
	lookup   func(context.Context, string, string) ([]netip.Addr, error)
	relay    func(context.Context, string) (pinprobe.Sample, int)
	direct   func(context.Context, []string) []route.DirectSample
	snapshot func() (string, time.Time, error)
	budget   time.Duration
	summary  bool
}

func runDiag(ctx context.Context, args []string) error {
	cfg := diagConfig{
		detect: winproxy.DetectForPins, network: winproxy.CampusNetwork,
		pins: hostfile.ManagedPins, lookup: net.DefaultResolver.LookupNetIP,
		relay: pinprobe.RelayDiagnostic, direct: route.CollectDirect,
		snapshot: diaglog.ReadSnapshot, budget: 90 * time.Second,
	}
	return cfg.command(ctx, args, os.Stdout)
}

func (c diagConfig) command(ctx context.Context, args []string, out io.Writer) error {
	const usage = "ga diag [--json | --summary]    只读诊断系统解析、本机接力与 GitHub 主站直连，最长 90 秒。--summary 仅测 7 个常用域名的解析与接力，最长 10 秒。"
	c.summary = len(args) == 1 && (args[0] == "-summary" || args[0] == "--summary")
	asJSON := len(args) == 1 && (args[0] == "-json" || args[0] == "--json")
	if len(args) == 1 && (args[0] == "-h" || args[0] == "--help") {
		_, err := fmt.Fprintln(out, usage)
		return err
	}
	if len(args) > 0 && !asJSON && !c.summary {
		return errors.New(usage)
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	r := c.collect(ctx)
	if err := ctx.Err(); err != nil {
		return err
	}
	if asJSON {
		return json.NewEncoder(out).Encode(r)
	}
	_, err := io.WriteString(out, r.render(c.summary))
	return err
}

func (c diagConfig) collect(parent context.Context) diagReport {
	if c.summary {
		c.budget = min(c.budget, 10*time.Second)
	}
	ctx, cancel := context.WithTimeout(parent, c.budget)
	defer cancel()
	now := time.Now()
	state := c.detect()
	r := diagReport{Version: version, Started: now.UTC(), Mode: state.Mode, Hosts: "已读取", Candidates: []route.DirectSample{}}
	pins, err := c.pins()
	if err != nil {
		pins = nil
		r.Hosts = "未能读取或校验管理段"
		if errors.Is(err, errors.ErrUnsupported) {
			r.Hosts = "仅 Windows 支持管理段"
		}
	}
	// Schedule the seven common hosts first. Keep each result in a stable
	// slot, irrespective of the order in which Windows answers.
	names := hostfile.Hosts()
	if !c.summary {
		for _, h := range hostfile.AllHosts() {
			if !slices.Contains(names, h) {
				names = append(names, h)
			}
		}
	}
	for _, h := range names {
		p := diagPath{Host: h, ExpectedRelay: hostfile.RelayAddr(h).String(), Resolution: "未检测", Status: "未检测"}
		if ip := pins[h]; ip.IsValid() {
			p.Managed = p.diagnosticIP(ip)
		}
		r.Paths = append(r.Paths, p)
	}
	if state.Mode == "direct" {
		_, r.IPv6 = c.network()
		done := make(chan struct{})
		go func() {
			var wg sync.WaitGroup
			if !c.summary {
				wg.Add(1)
				go func() {
					defer wg.Done()
					if samples := c.direct(ctx, []string{"github.com"}); samples != nil {
						r.Candidates = samples
					}
				}()
			}
			work := make(chan int, len(r.Paths))
			for i := range r.Paths {
				work <- i
			}
			close(work)
			for range 5 {
				wg.Add(1)
				go func() {
					defer wg.Done()
					for i := range work {
						if ctx.Err() != nil {
							return
						}
						c.checkPath(ctx, &r.Paths[i], r.IPv6)
					}
				}()
			}
			wg.Wait()
			close(done)
		}()
		ticker := time.NewTicker(500 * time.Millisecond)
		defer ticker.Stop()
	wait:
		for {
			select {
			case <-done:
				break wait
			case <-ticker.C:
				if c.detect() != state {
					r.RouteChanged = true
					cancel()
					<-done
					break wait
				}
			}
		}
		r.RouteChanged = r.RouteChanged || c.detect() != state
		if err == nil {
			ending, e := c.pins()
			r.HostsChanged = e != nil || !maps.Equal(pins, ending)
			// A desktop re-selection can touch just one hostname. Never
			// attribute a new route to its old sample, or discard other rows.
			for i := range r.Paths {
				p := &r.Paths[i]
				p.HostsChanged = p.HostsChanged || e != nil || pins[p.Host] != ending[p.Host]
				if p.HostsChanged {
					r.HostsChanged = true
					p.Status = "映射变化或无法复核"
				}
			}
		}
		if r.RouteChanged {
			for i := range r.Paths {
				r.Paths[i].Status = "网络变化"
			}
		}
	}
	r.TimedOut = errors.Is(ctx.Err(), context.DeadlineExceeded)
	if text, at, e := c.snapshot(); e == nil && !at.IsZero() {
		r.Snapshot = at.UTC().Format(time.RFC3339)
		age := time.Since(at)
		r.Fresh = age >= 0 && age <= 30*time.Second
		if err == nil && r.Fresh && !r.RouteChanged && r.Mode == "direct" {
			r.addCounts(text)
		}
	}
	r.Elapsed = time.Since(now).Milliseconds()
	return r
}

// Only application-owned loopbacks and public addresses may appear in
// diagnostics. Identify stale and cross-origin destinations, but never
// use a DNS answer as the target of a local relay probe.
func (p *diagPath) diagnosticIP(ip netip.Addr) string {
	switch {
	case hostfile.IsRelayAddr(ip):
		if ip != hostfile.RelayAddr(p.Host) {
			p.RelayWarning = wrongRelay
		}
	case !resolve.Public(ip):
		return ""
	case !resolve.PublicForHost(p.Host, ip):
		p.BackendWarning = wrongBackend
	}
	return ip.String()
}

func (c diagConfig) checkPath(ctx context.Context, p *diagPath, v6 bool) {
	defer func() {
		p.Checked = time.Now().UTC().Format(time.RFC3339Nano)
		p.Status = "已采样"
		if ctx.Err() != nil {
			p.Status = "采样中断"
		}
	}()
	target := hostfile.RelayAddr(p.Host)
	family := "ip4"
	if v6 {
		family = "ip"
	}
	short, stop := context.WithTimeout(ctx, 2500*time.Millisecond)
	ips, err := c.lookup(short, family, p.Host)
	stop()
	if ctx.Err() != nil {
		return
	}
	const excluded = "不可信或非公网地址已隐藏"
	p.Resolution = "解析失败"
	if err == nil {
		for _, ip := range ips {
			ip = ip.Unmap()
			if !ip.IsValid() || ip.Is6() && !v6 {
				continue
			}
			value := p.diagnosticIP(ip)
			if value == "" {
				value = excluded
			}
			if !slices.Contains(p.System, value) {
				p.System = append(p.System, value)
			}
		}
		switch {
		case len(p.System) == 0:
		case p.RelayWarning != "":
			p.Resolution = "非本域接力地址"
		case p.BackendWarning != "":
			p.Resolution = "域名与服务不符"
		case p.Managed != "" && (len(p.System) != 1 || p.System[0] != p.Managed):
			p.Resolution = "与管理段不符"
		case p.Managed == "" && slices.Contains(p.System, target.String()):
			p.Resolution = "系统仍指向未映射的接力地址"
		case len(p.System) == 1 && p.System[0] == target.String():
			p.Resolution = "本机接力地址"
		case p.Managed != "":
			p.Resolution = "已选公网 IP"
		case slices.Contains(p.System, excluded):
			p.Resolution = "系统解析含不可用地址"
		default:
			p.Resolution = "系统解析"
		}
	}
	if !target.IsValid() || p.Managed != target.String() || ctx.Err() != nil {
		return
	}
	// A route or hosts change during the command must not turn an old
	// loopback address into a new probe target.
	active, e := c.pins()
	if e != nil || active[p.Host] != target {
		p.HostsChanged = true
		return
	}
	if ctx.Err() != nil {
		return
	}
	s, code := c.relay(ctx, p.Host)
	status := s.Status
	if status == "" {
		status = "已收到响应头"
		if p.Host == "github.com" {
			status = "仓库正文通过"
		}
	}
	p.Relay = &diagHTTPS{Status: status, Code: code, Elapsed: s.Elapsed.Milliseconds(), TCP: s.TCP.Milliseconds(), TLS: s.TLS.Milliseconds(), TTFB: s.TTFB.Milliseconds(), First64: s.First64.Milliseconds(), Bytes: s.Bytes}
}

// Never echo the snapshot. Only parse the fixed numeric fields of exact
// domain rows matching the current mapping. Zero and unknown differ.
func (r *diagReport) addCounts(text string) {
	for _, line := range strings.Split(text, "\n") {
		host, fields, ok := strings.Cut(line, "  hosts=")
		if !ok {
			continue
		}
		address, fields, ok := strings.Cut(fields, "  候选=")
		if !ok {
			continue
		}
		number, fields, ok := strings.Cut(fields, "  接力路由=")
		if !ok {
			continue
		}
		count, err := strconv.ParseUint(number, 10, 8)
		if err != nil {
			continue
		}
		value, _, _ := strings.Cut(strings.TrimSuffix(fields, "\r"), "  ")
		n := 0
		if value != "无" {
			for _, s := range strings.Split(value, ",") {
				ip, err := netip.ParseAddr(s)
				if err != nil || !resolve.PublicForHost(host, ip) {
					n = -1
					break
				}
				n++
			}
		}
		if n < 0 || n > 3 {
			continue
		}
		for i := range r.Paths {
			row := &r.Paths[i]
			if row.Host != host || row.HostsChanged || diagDefault(row.Managed, "无映射") != address {
				continue
			}
			candidates := int(count)
			row.SnapshotCandidates = &candidates
			if row.Managed == hostfile.RelayAddr(row.Host).String() {
				row.SnapshotPeers = &n
			}
			break
		}
	}
}

func (r diagReport) text() string { return r.render(false) }

func (r diagReport) render(summary bool) string {
	var b strings.Builder
	label := map[string]string{"direct": "直连", "tun": "FlClash TUN", "flclash": "FlClash 系统代理", "blocked": "代理状态待确认", "offline": "未联网"}[r.Mode]
	fmt.Fprintf(&b, "Github-Accelarator %s · %s · %d ms\n网络 %s · IPv6 候选 %t · hosts %s\n", r.Version, r.Started.Format(time.RFC3339), r.Elapsed, label, r.IPv6, r.Hosts)
	if r.Mode != "direct" {
		b.WriteString("当前未使用直连，已跳过主动探测。\n")
	}
	if r.TimedOut {
		b.WriteString("已达诊断时限，未测项目不代表失败。\n")
	}
	if r.RouteChanged {
		b.WriteString("检测过程中网络已切换，请在新网络上重新检测。\n")
	} else if r.HostsChanged {
		b.WriteString("检测期间 hosts 有变化或无法复核。已逐项标注，未变化域名的采样仍可参考。\n")
	}
	if r.Snapshot == "" {
		b.WriteString("无运行快照。\n")
	} else {
		fmt.Fprintf(&b, "运行快照 %s", r.Snapshot)
		if !r.Fresh {
			b.WriteString("（已过期，接力路由未知）")
		}
		b.WriteByte('\n')
	}
	if summary {
		b.WriteString("快速摘要仅检查 7 个常用域名。运行 ga diag 可另测主站直连候选。\n")
	}
	b.WriteString("\n系统路径（hosts 为采样开始时的管理段，浏览器缓存或代理可能不同）\n")
	b.WriteString("接力实测固定访问本机映射。除主站外仅检查 HTTP 响应头，跳转或 404 不代表下载成功。\n")
	for _, p := range r.Paths {
		checked := diagDefault(p.Checked, "—")
		if summary {
			if at, err := time.Parse(time.RFC3339Nano, p.Checked); err == nil {
				checked = at.Format("15:04:05Z")
			}
		}
		fmt.Fprintf(&b, "%s  hosts=%s  %s  %s  %s", p.Host, diagDefault(p.Managed, "—"), checked, p.Status, p.Resolution)
		if len(p.System) > 0 && !(summary && len(p.System) == 1 && p.System[0] == p.Managed) {
			fmt.Fprintf(&b, " %s", strings.Join(p.System, ","))
		}
		if p.RelayWarning != "" {
			fmt.Fprintf(&b, "  应为 %s · %s", p.ExpectedRelay, p.RelayWarning)
		}
		if p.BackendWarning != "" {
			fmt.Fprintf(&b, "  %s", p.BackendWarning)
		}
		if p.SnapshotCandidates != nil {
			fmt.Fprintf(&b, "  快照候选=%d", *p.SnapshotCandidates)
		}
		if p.SnapshotPeers != nil {
			fmt.Fprintf(&b, "  快照上游=%d", *p.SnapshotPeers)
		}
		if s := p.Relay; s != nil {
			fmt.Fprintf(&b, "  接力=%s %d ms", s.Status, s.Elapsed)
			if s.Code > 0 {
				fmt.Fprintf(&b, " HTTP %d", s.Code)
			}
			if p.Host == "github.com" && !summary {
				fmt.Fprintf(&b, " TCP=%d ms TLS=%d ms TTFB=%d ms 首64KiB=%d ms 正文=%d B", s.TCP, s.TLS, s.TTFB, s.First64, s.Bytes)
			}
		}
		b.WriteByte('\n')
	}
	if r.Mode == "direct" && !summary {
		b.WriteString("\ngithub.com 直连候选（单位 ms，0 表示未达到该阶段或低于计时精度）\n")
		b.WriteString("每个地址先验证 TLS，再新建连接读取仓库正文。\n")
		for _, s := range r.Candidates {
			ip := "—"
			if s.IP.IsValid() {
				ip = s.IP.String()
			}
			fmt.Fprintf(&b, "%s %s  初测 TCP=%d TLS=%d %s", ip, s.Source, s.ProbeTCPMS, s.ProbeTLSMS, diagDefault(s.ProbeStatus, "通过"))
			if retry := s.Recheck; retry != nil {
				fmt.Fprintf(&b, "  延时复测 TCP=%d TLS=%d %s", retry.TCPMS, retry.TLSMS, diagDefault(retry.Status, "通过"))
			}
			fmt.Fprintf(&b, "  读取正文 TCP=%d TLS=%d TTFB=%d 首64KiB=%d 正文=%d B 总计=%d %s\n",
				s.TCPMS, s.TLSMS, s.TTFBMS, s.First64MS, s.Bytes, s.ElapsedMS, diagDefault(s.Status, "正文通过"))
		}
		if len(r.Candidates) == 0 {
			b.WriteString("未获得候选结果。\n")
		}
	}
	return b.String()
}
func diagDefault(s, fallback string) string {
	if s != "" {
		return s
	}
	return fallback
}
