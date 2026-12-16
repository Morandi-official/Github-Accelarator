// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"net"
	"net/netip"
	"slices"
	"sync"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

const (
	directWeb     = "github.com"
	directAPI     = "api.github.com"
	directRelease = "release-assets.githubusercontent.com"
	directAssets  = "github.githubassets.com"
)

var directNames = [...]string{directWeb, directAPI, "raw.githubusercontent.com", directRelease,
	"avatars.githubusercontent.com", "codeload.github.com", directAssets}

// DirectAttempt records the optional longer TLS recheck separately so
// that a second attempt can never overwrite a quick probe timeout.
type DirectAttempt struct {
	Status    string `json:"status"`
	TCPMS     int64  `json:"tcpMs"`
	TLSMS     int64  `json:"tlsMs"`
	ElapsedMS int64  `json:"elapsedMs"`
}

// DirectSample records independent connections to the same public IP.
// ProbeStatus is empty only on successful quick TLS verification. Status is
// empty only if a fresh request verified the actual response body. Do not expose
// the asset ticket, page resource URL, browser data or raw transport errors.
type DirectSample struct {
	Host           string         `json:"host"`
	IP             netip.Addr     `json:"ip"`
	Source         string         `json:"source"`
	ProbeStatus    string         `json:"probeStatus"`
	ProbeTCPMS     int64          `json:"probeTcpMs"`
	ProbeTLSMS     int64          `json:"probeTlsMs"`
	ProbeElapsedMS int64          `json:"probeElapsedMs"`
	Recheck        *DirectAttempt `json:"recheck,omitempty"`
	TCPMS          int64          `json:"tcpMs"`
	TLSMS          int64          `json:"tlsMs"`
	TTFBMS         int64          `json:"ttfbMs"`
	First64MS      int64          `json:"first64Ms"`
	ElapsedMS      int64          `json:"elapsedMs"`
	Bytes          int            `json:"bytes"`
	BPS            int64          `json:"bps"`
	Status         string         `json:"status"`
	Slow           bool           `json:"slow"`
}

// TLSVerified covers either a quick success or a successful extended retry.
func (s DirectSample) TLSVerified() bool {
	return s.ProbeStatus == "" || s.Recheck != nil && s.Recheck.Status == ""
}

type directSurvey struct {
	ipv6      func() bool
	lookup    func(context.Context, string, bool) []Candidate
	extra     []Candidate
	probe     func(context.Context, string, netip.Addr) pinprobe.Sample
	recheck   func(context.Context, netip.Addr) pinprobe.Sample
	measure   func(context.Context, string, netip.Addr, pinprobe.Asset, string) pinprobe.Sample
	ticket    func(context.Context, netip.Addr) (pinprobe.Asset, error)
	apiTicket func(context.Context, netip.Addr) (pinprobe.Asset, error)
}

func directIPv6() bool {
	_, ok := winproxy.CampusNetwork()
	return ok
}

func newDirectSurvey(doh bool) directSurvey {
	d := directSurvey{
		ipv6:      directIPv6,
		lookup:    systemDirect,
		probe:     pinprobe.Heartbeat,
		recheck:   pinprobe.RecheckWeb,
		measure:   pinprobe.Measure,
		ticket:    pinprobe.Ticket,
		apiTicket: pinprobe.APITicket,
	}
	if doh {
		d.lookup = CampusCandidates
		d.extra = WebSeeds(time.Now())
	}
	return d
}

// Preserve -doh=false: no provider queries or built-in alternatives.
func systemDirect(ctx context.Context, host string, ipv6 bool) []Candidate {
	ctx, cancel := context.WithTimeout(ctx, 2500*time.Millisecond)
	defer cancel()
	family := "ip4"
	if ipv6 {
		family = "ip"
	}
	ips, _ := net.DefaultResolver.LookupNetIP(ctx, family, host+".")
	var out []Candidate
	for _, ip := range ips {
		if resolve.PublicForHost(host, ip) && (ipv6 || ip.Unmap().Is4()) {
			out = append(out, Candidate{ip.Unmap(), "系统 DNS"})
			if len(out) == 12 {
				break
			}
		}
	}
	return out
}

// CollectDirect tests the fixed public fixtures without reading the installed
// relay's route table, changing its rankings or dialing the hosts mapping.
// Callers decide whether direct probes are appropriate for the current mode.
func CollectDirect(ctx context.Context, hosts []string) []DirectSample {
	return newDirectSurvey(true).collect(ctx, hosts)
}

func (d directSurvey) candidates(ctx context.Context, host string, ipv6 bool) []DirectSample {
	var seeds []Candidate
	if ctx.Err() == nil {
		seeds = d.lookup(ctx, host, ipv6)
	}
	if host == directWeb {
		seeds = append(seeds, d.extra...)
	}
	seen := map[netip.Addr]bool{}
	var rows []DirectSample
	for _, c := range seeds {
		ip := c.IP.Unmap()
		if !resolve.PublicForHost(host, c.IP) || seen[ip] || !ipv6 && !ip.Is4() {
			continue
		}
		seen[ip] = true
		rows = append(rows, DirectSample{Host: host, IP: ip, Source: c.Source, ProbeStatus: "未检测", Status: "未测正文"})
	}
	if len(rows) == 0 {
		status := "无公网候选"
		if ctx.Err() != nil {
			status = "未检测"
		}
		rows = append(rows, DirectSample{Host: host, ProbeStatus: status, Status: "未测正文"})
	}
	return rows
}

// Share a bounded worker pool between hosts. A long list of unreachable
// web peers must not delay all API and download probes behind it.
func directPass(ctx context.Context, queue []*DirectSample, run func(*DirectSample)) {
	var wg sync.WaitGroup
	slots := make(chan struct{}, 12)
	defer wg.Wait()
	for _, row := range queue {
		select {
		case <-ctx.Done():
			return
		case slots <- struct{}{}:
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			defer func() { <-slots }()
			if ctx.Err() == nil && row.IP.IsValid() {
				run(row)
			}
		}()
	}
}

func (d directSurvey) collect(ctx context.Context, hosts []string) []DirectSample {
	var names []string
	for _, h := range hosts {
		if slices.Contains(directNames[:], h) && !slices.Contains(names, h) {
			names = append(names, h)
		}
	}
	ipv6 := d.ipv6()
	groups := make([][]DirectSample, len(names))
	var wg sync.WaitGroup
	for i, host := range names {
		wg.Add(1)
		go func() {
			defer wg.Done()
			groups[i] = d.candidates(ctx, host, ipv6)
		}()
	}
	wg.Wait()
	var queue []*DirectSample
	for rank := 0; ; rank++ {
		start := len(queue)
		for _, rows := range groups {
			if rank < len(rows) {
				queue = append(queue, &rows[rank])
			}
		}
		if start == len(queue) {
			break
		}
	}

	var asset pinprobe.Asset
	var css string
	var once sync.Once
	body := func(row *DirectSample, path string) {
		if ctx.Err() != nil || !row.TLSVerified() {
			return
		}
		if row.IP.Is6() && !d.ipv6() {
			row.Status = "IPv6 路由变化"
			return
		}
		s := d.measure(ctx, row.Host, row.IP, asset, path)
		row.TCPMS, row.TLSMS, row.TTFBMS = s.TCP.Milliseconds(), s.TLS.Milliseconds(), s.TTFB.Milliseconds()
		row.First64MS, row.ElapsedMS = s.First64.Milliseconds(), s.Elapsed.Milliseconds()
		row.Bytes, row.BPS, row.Slow, row.Status = s.Bytes, s.BPS, s.Slow, s.Status
		if row.Host == directWeb && s.Status == "" && s.CSS != "" {
			once.Do(func() { css = s.CSS })
		}
	}
	directPass(ctx, queue, func(row *DirectSample) {
		if row.IP.Is6() && !d.ipv6() {
			row.ProbeStatus = "IPv6 路由变化"
			return
		}
		s := d.probe(ctx, row.Host, row.IP)
		row.ProbeStatus = s.Status
		row.ProbeTCPMS, row.ProbeTLSMS, row.ProbeElapsedMS = s.TCP.Milliseconds(), s.TLS.Milliseconds(), s.Elapsed.Milliseconds()
	})

	// Complete quick checks across the pool first; slow bodies and retries
	// must not starve later candidates. Give verified peers first priority.
	// Only transient web handshake failures get one extended retry.
	var ready, retries []*DirectSample
	for _, row := range queue {
		if row.TLSVerified() && row.Host != directRelease && row.Host != directAssets {
			ready = append(ready, row)
		} else if row.Host == directWeb && d.recheck != nil && pinprobe.Transient(row.ProbeStatus) {
			retries = append(retries, row)
		}
	}
	directPass(ctx, append(ready, retries...), func(row *DirectSample) {
		if !row.TLSVerified() {
			if row.IP.Is6() && !d.ipv6() {
				row.Status = "IPv6 路由变化"
				return
			}
			s := d.recheck(ctx, row.IP)
			row.Recheck = &DirectAttempt{Status: s.Status, TCPMS: s.TCP.Milliseconds(), TLSMS: s.TLS.Milliseconds(), ElapsedMS: s.Elapsed.Milliseconds()}
		}
		body(row, "")
	})
	// Only a valid repository page can name a CSS/JS fixture. One short-
	// lived redirect is sufficient for all Release peers.
	var remaining []*DirectSample
	for _, row := range queue {
		if row.TLSVerified() && (row.Host == directRelease || row.Host == directAssets) {
			remaining = append(remaining, row)
		}
	}
	if slices.ContainsFunc(remaining, func(r *DirectSample) bool { return r.Host == directRelease }) {
		asset = d.attachment(ctx, queue)
	}
	directPass(ctx, remaining, func(row *DirectSample) { body(row, css) })
	return slices.Concat(groups...)
}

func (d directSurvey) attachment(ctx context.Context, queue []*DirectSample) pinprobe.Asset {
	// Prefer a verified body to a TLS-only peer. If the repository failed,
	// try a working API first instead of waiting for the web timeout.
	best := map[string]*DirectSample{}
	for _, r := range queue {
		if !r.TLSVerified() || r.Host != directWeb && r.Host != directAPI {
			continue
		}
		prev := best[r.Host]
		if prev == nil || r.Status == "" && (prev.Status != "" || r.ElapsedMS < prev.ElapsedMS) {
			best[r.Host] = r
		}
	}
	order := []string{directWeb, directAPI}
	if w := best[directWeb]; w == nil || w.Status != "" {
		slices.Reverse(order)
	}
	for _, host := range order {
		r := best[host]
		if r == nil || ctx.Err() != nil || r.IP.Is6() && !d.ipv6() {
			continue
		}
		get := d.ticket
		if host == directAPI {
			get = d.apiTicket
		}
		if asset, err := get(ctx, r.IP); err == nil && asset.Valid() {
			return asset
		}
	}
	return pinprobe.Asset{}
}
