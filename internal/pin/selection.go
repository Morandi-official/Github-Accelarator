// Package pin selects GitHub endpoints for ordinary Windows applications.
// It never accepts a host name, address or download URL from a user.
package pin

import (
	"context"
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

const (
	web     = "github.com"
	api     = "api.github.com"
	raw     = "raw.githubusercontent.com"
	release = "release-assets.githubusercontent.com"
)

type choice struct {
	ip      netip.Addr
	delay   time.Duration
	speed   int64
	asset   pinprobe.Asset
	status  string
	retried bool
}

type survey map[string]choice

type examiner struct {
	lookup         func(context.Context, string) []netip.Addr
	check          func(context.Context, string, netip.Addr, pinprobe.Asset) (pinprobe.Result, error)
	home           func(context.Context, netip.Addr) (time.Duration, error)
	git            func(context.Context, netip.Addr) error
	ticket         func(context.Context, netip.Addr) (pinprobe.Asset, error)
	apiTicket      func(context.Context, netip.Addr) (pinprobe.Asset, error)
	slots          chan struct{}
	spacing, grace time.Duration
}

func newExaminer() *examiner {
	return &examiner{
		lookup: route.PinCandidates, check: pinprobe.Check, home: pinprobe.Home, git: pinprobe.Git,
		ticket: pinprobe.Ticket, apiTicket: pinprobe.APITicket, slots: make(chan struct{}, 10),
		spacing: 180 * time.Millisecond, grace: 1800 * time.Millisecond,
	}
}

// Restrict new web lookups to this round's eligible addresses. The caller
// also drops any excluded incumbent before requesting a health check.
func (x *examiner) excluding(blocked []netip.Addr) *examiner {
	if len(blocked) == 0 {
		return x
	}
	excluded := make(map[netip.Addr]bool, len(blocked))
	for _, ip := range blocked {
		excluded[ip.Unmap()] = true
	}
	filtered := *x // Keep the same probe slots across overlapping rounds.
	lookup := x.lookup
	filtered.lookup = func(ctx context.Context, host string) []netip.Addr {
		ips := lookup(ctx, host)
		if host != web {
			return ips
		}
		return slices.DeleteFunc(slices.Clone(ips), func(ip netip.Addr) bool {
			return excluded[ip.Unmap()]
		})
	}
	return &filtered
}

// Bound work across all seven hostnames, including overlapping cancelled rounds.
func (x *examiner) enter(ctx context.Context) bool {
	select {
	case <-ctx.Done():
		return false
	case x.slots <- struct{}{}:
		if ctx.Err() != nil {
			x.leave()
			return false
		}
		return true
	}
}
func (x *examiner) leave() { <-x.slots }

func (x *examiner) test(ctx context.Context, host string, ip netip.Addr, asset pinprobe.Asset, samples int) choice {
	if host == web && samples == 1 {
		// Keep both web health reads within the original 2 x 9s budget.
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, 18*time.Second)
		defer cancel()
	}
	return x.testReserved(ctx, host, ip, asset, samples, nil)
}

// selectHost reserves one per-host slot before launching a candidate.
// A transient web failure yields both slots during backoff. This lets
// untested addresses and other hosts advance before retrying that IP.
func (x *examiner) testReserved(ctx context.Context, host string, ip netip.Addr, asset pinprobe.Asset, samples int, permits chan struct{}) choice {
	local, global := permits != nil, false
	release := func() {
		if global {
			x.leave()
			global = false
		}
		if local {
			<-permits
			local = false
		}
	}
	defer release()
	if !resolve.Public(ip) || !x.enter(ctx) {
		return choice{}
	}
	global = true
	c := choice{ip: ip, asset: asset}
	retry := func(err error) bool {
		if host != web || err == nil || ctx.Err() != nil {
			return false
		}
		switch pinprobe.Failure(err) {
		case "连接失败", "请求超时":
		default:
			return false
		}
		release()
		select {
		case <-ctx.Done():
			return false
		case <-time.After(x.spacing):
		}
		if permits != nil {
			select {
			case <-ctx.Done():
				return false
			case permits <- struct{}{}:
				local = true
			}
		}
		global = x.enter(ctx)
		c.retried = true
		return global
	}
	// Use the slowest of the independent samples. A single unusually
	// quick response must not promote an otherwise flaky address.
	for i := 0; i < samples; i++ {
		if i != 0 && x.spacing > 0 {
			select {
			case <-ctx.Done():
				return choice{}
			case <-time.After(x.spacing):
			}
		}
		// Test two distinct browser entry points on fresh HTTPS connections.
		// A health check only repeats the repository and Git reads.
		if host == web && i == 1 {
			delay, err := x.home(ctx, ip)
			if retry(err) {
				delay, err = x.home(ctx, ip)
			}
			if ctx.Err() != nil {
				return choice{}
			}
			if err != nil || delay <= 0 {
				return choice{status: "首页未通过"}
			}
			c.delay = max(c.delay, delay)
			continue
		}
		result, err := x.check(ctx, host, ip, c.asset)
		if retry(err) {
			result, err = x.check(ctx, host, ip, c.asset)
		}
		if ctx.Err() != nil {
			return choice{}
		}
		if err != nil || result.Bytes < 1 || result.Delay <= 0 {
			if i > 0 {
				return choice{status: "复测失败"}
			}
			return choice{status: pinprobe.Failure(err)}
		}
		if i == 0 || result.BPS < c.speed {
			c.speed = result.BPS
		}
		c.delay = max(c.delay, result.Delay)
		if result.Asset.Valid() {
			c.asset = result.Asset
		}
	}
	// The repository web page and smart Git HTTPS share the same hostname.
	if host == web {
		err := x.git(ctx, ip)
		if retry(err) {
			err = x.git(ctx, ip)
		}
		if err != nil && ctx.Err() == nil {
			return choice{status: "Git 未通过"}
		}
	}
	if ctx.Err() != nil {
		return choice{}
	}
	return c
}

func prefer(host string, c, best choice, incumbent netip.Addr) bool {
	if !c.ip.IsValid() {
		return false
	}
	if !best.ip.IsValid() {
		return true
	}
	// A fast retry must not displace a peer that passed every first attempt.
	if host == web && c.retried != best.retried {
		return !c.retried
	}
	// Prefer small-sample transfer rate for file hosts, time-to-headers
	// for interactive pages. Give the current IP a 15% stability margin.
	score := func(p choice) float64 {
		v := 1 / float64(max(time.Microsecond, p.delay))
		if host == release || host == raw {
			v = float64(p.speed)
		}
		if p.ip == incumbent {
			v *= 1.15
		}
		return v
	}
	return score(c) > score(best) || score(c) == score(best) && c.ip.Less(best.ip)
}

func (x *examiner) selectHost(parent context.Context, host string, old choice, asset pinprobe.Asset, full bool) choice {
	if !full && old.ip.IsValid() {
		// One real health read suffices to keep an IP previously validated
		// twice. A failure triggers a fresh comparison, including the old IP.
		if current := x.test(parent, host, old.ip, asset, 1); current.ip.IsValid() {
			return current
		}
	}
	ctx, cancel := context.WithTimeout(parent, 31*time.Second)
	defer cancel()
	candidates := x.lookup(ctx, host)
	var ips []netip.Addr
	for _, a := range candidates {
		a = a.Unmap()
		if resolve.Public(a) && !slices.Contains(ips, a) {
			ips = append(ips, a)
		}
		if len(ips) == 10 {
			break
		}
	}
	if len(ips) == 0 {
		return choice{status: "无候选"}
	}
	done := make(chan choice, len(ips))
	active := 0
	parallel, grace := 3, x.grace
	if host == web {
		// Include the first three interleaved DNS and backup answers in
		// the initial group, all subject to the same global slot limit.
		parallel = 6
		// A web candidate may spend up to two seconds fetching the optional
		// redirect. Allow that time even if another candidate finished first.
		grace += 2 * time.Second
	}
	// Distribute the work across domains. The first acceptable address
	// starts a short comparison window rather than waiting on every timeout.
	best := choice{status: "未通过"}
	// Report the furthest successful stage rather than whichever error
	// happened to finish last. Never hide a failed Git check behind IPv6.
	stages := []string{"未通过", "连接失败", "请求超时", "证书失败", "内容不符", "复测失败", "首页未通过", "Git 未通过"}
	var deadline <-chan time.Time
	permits := make(chan struct{}, parallel)
	for len(ips) > 0 || active > 0 {
		var admit chan struct{}
		if len(ips) > 0 {
			admit = permits
		}
		select {
		case admit <- struct{}{}:
			ip := ips[0]
			ips = ips[1:]
			active++
			go func() { done <- x.testReserved(ctx, host, ip, asset, 2, permits) }()
		case <-ctx.Done():
			return best
		case <-deadline:
			return best
		case v := <-done:
			active--
			if !best.ip.IsValid() && slices.Index(stages, v.status) > slices.Index(stages, best.status) {
				best.status = v.status
			}
			if prefer(host, v, best, old.ip) {
				if !best.ip.IsValid() {
					deadline = time.After(grace)
				}
				best, v = v, best
			}
			// A valid public redirect works independently of which verified
			// web IP wins. Preserve it for the separate CDN content checks.
			if host == web && !best.asset.Valid() && v.asset.Valid() {
				best.asset = v.asset
			}
		}
	}
	return best
}

type report struct {
	host   string
	choice choice
}

// The CDN sample always uses a current signed redirect from GitHub. An
// accessible API can provide that redirect if the repository page failed.
// No redirect, no CDN pin, even when a TLS-only probe would have passed.
func (x *examiner) selectAsset(ctx context.Context, site, apiResult, old choice, full bool) choice {
	asset := site.asset
	if !asset.Valid() && old.asset.Valid() {
		asset = old.asset
	}
	if !asset.Valid() && site.ip.IsValid() {
		asset, _ = x.ticket(ctx, site.ip)
	}
	if !asset.Valid() && apiResult.ip.IsValid() {
		asset, _ = x.apiTicket(ctx, apiResult.ip)
	}
	if !asset.Valid() {
		return choice{status: "缺下载链接"}
	}
	return x.selectHost(ctx, release, old, asset, full)
}

func (x *examiner) run(ctx context.Context, old survey, full bool, emit func(report)) {
	hosts := hostfile.Hosts()
	done := make(chan report, len(hosts))
	for _, host := range hosts {
		if host != release {
			go func() { done <- report{host, x.selectHost(ctx, host, old[host], pinprobe.Asset{}, full)} }()
		}
	}
	got := make(survey)
	started := false
	for len(got) < len(hosts) {
		select {
		case <-ctx.Done():
			return
		case row := <-done:
			got[row.host] = row.choice
			emit(row)
			site, hasWeb := got[web]
			ap, hasAPI := got[api]
			if !started && hasWeb && (site.asset.Valid() || hasAPI || old[release].asset.Valid()) {
				started = true
				go func() { done <- report{release, x.selectAsset(ctx, site, ap, old[release], full)} }()
			}
		}
	}
}
