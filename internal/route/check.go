package route

import (
	"context"
	"fmt"
	"net"
	"net/netip"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
)

const (
	directSamples = 3
	// One budget for both TCP and TLS, independent of the whole check.
	// Three samples plus both DNS passes and the gaps fit within 29 s.
	sampleLimit = 6500 * time.Millisecond
	sampleGap   = 200 * time.Millisecond
	// Do not spend another 3.5 s on slow DNS when there are already
	// different, untried public candidates available for the next sample.
	retryGrace = 300 * time.Millisecond
)

// Attempt contains only the public endpoint and the outcome of a completed
// diagnostic handshake. Never include raw errors, proxy details or URLs.
type Attempt struct {
	Endpoint string `json:"endpoint"`
	TCPMS    int64  `json:"tcpMs"`
	TLSMS    int64  `json:"tlsMs"`
	Error    string `json:"error"`
}

type Report struct {
	Host      string    `json:"host"`
	Endpoint  string    `json:"endpoint"`
	MS        int64     `json:"ms"`
	Detail    string    `json:"detail"`
	Attempted int       `json:"attempted"`
	Successes int       `json:"successes"`
	Samples   int       `json:"samples"`
	Planned   int       `json:"planned"`
	Error     string    `json:"error"`
	Attempts  []Attempt `json:"attempts,omitempty"`
}

type timing struct {
	tcp, tls time.Duration
	endpoint string
}

type checkProbe func(context.Context, string, netip.AddrPort) (timing, error)

// This connection is ours. Never replay a user's TLS handshake or HTTP data.
// A newly resolved address may be tested here, but must pass this handshake
// before being made available to the tunnel.
func (r *Router) checkTLS(ctx context.Context, host string, target netip.AddrPort) (timing, error) {
	start := time.Now()
	var conn net.Conn
	var err error
	if r.mode == "direct" {
		conn, err = r.connect(ctx, "tcp", target.String())
		if err != nil {
			err = &probeError{"TCP", err}
		}
	} else {
		conn, err = r.Dial(ctx, host)
	}
	t := timing{tcp: time.Since(start)}
	if err != nil {
		return t, err
	}
	defer conn.Close()
	start = time.Now()
	err = handshake(ctx, host, conn)
	t.tls = time.Since(start)
	if err != nil {
		return t, &probeError{"TLS", err}
	}
	t.endpoint = conn.RemoteAddr().String()
	return t, nil
}

// The cache is a preference list, never a sample. Resolve more addresses
// only when we run out of untried alternatives. Do not warm every address
// with a burst of parallel connections just to display a diagnostic.
type checkPool struct {
	base                   *entry
	initial                map[netip.AddrPort]bool
	queue                  []netip.AddrPort
	delayed                []netip.AddrPort
	recent                 map[netip.AddrPort]bool
	seen                   map[netip.AddrPort]bool
	lookedUp, supplemented bool
	ipv4Only               bool
}

func (r *Router) pool(host string) *checkPool {
	p := &checkPool{initial: make(map[netip.AddrPort]bool), seen: make(map[netip.AddrPort]bool)}
	// The compatibility browser's TLS-only check can see both an old
	// cached AAAA record and the Raw bootstrap set. Gate both on Windows.
	p.ipv4Only = runtime.GOOS == "windows" && !directIPv6()
	if coreHost(host) {
		p.recent = r.failureSnapshot(host)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	e := r.cache[host]
	p.base = e
	if e != nil && e.err == nil && time.Now().Before(e.expires) {
		var rows []rank.Result
		for _, row := range e.results {
			rows = append(rows, row)
		}
		for _, row := range rank.Top(rows) {
			p.offer(row.Endpoint)
			p.initial[row.Endpoint] = true
		}
	}
	return p
}

func (p *checkPool) offer(addr netip.AddrPort) {
	if p.seen[addr] || p.ipv4Only && !addr.Addr().Unmap().Is4() {
		return
	}
	p.seen[addr] = true
	if p.recent[addr] {
		p.delayed = append(p.delayed, addr)
	} else {
		p.queue = append(p.queue, addr)
	}
}

func (p *checkPool) add(ips []netip.Addr) {
	for _, ip := range ips {
		p.offer(netip.AddrPortFrom(ip, 443))
	}
}

// Prefer the most recent working route. After a failure take a different
// candidate, cycling back only after all available addresses were tried.
func (p *checkPool) next(ctx context.Context, r *Router, host string, tried []netip.AddrPort) netip.AddrPort {
	if len(p.queue) == 0 && !p.lookedUp && ctx.Err() == nil {
		p.lookedUp = true
		// A warm address already failed. Retry includes the system and
		// primary DoH providers, so do not run both lookups back to back.
		if len(tried) == 0 || !coreHost(host) || !r.doh {
			ips, _ := r.lookup(ctx, host, r.doh)
			p.add(candidates(ips))
		}
	}
	if len(p.queue) == 0 && !p.supplemented && r.doh && ctx.Err() == nil {
		p.supplemented = true
		backup := candidates(r.probeHints(host))
		lookup := ctx
		if coreHost(host) && slices.ContainsFunc(backup, func(ip netip.Addr) bool {
			addr := netip.AddrPortFrom(ip, 443)
			return !p.seen[addr] && !p.recent[addr]
		}) {
			var stop context.CancelFunc
			lookup, stop = context.WithTimeout(ctx, retryGrace)
			defer stop()
		}
		ips, _ := r.retry(lookup, host, true)
		p.add(candidates(ips, backup))
	}
	// Never blacklist the last usable route. Once no fresh alternatives
	// remain, even recently failed addresses can recover on this check.
	if len(p.queue) == 0 {
		p.queue, p.delayed = p.delayed, nil
	}
	if len(p.queue) > 0 {
		addr := p.queue[0]
		p.queue = p.queue[1:]
		return addr
	}
	if len(tried) > 0 {
		// The least recently used address is an alternative to the one
		// that just failed, even if some earlier attempts succeeded.
		for _, addr := range tried {
			if addr != tried[len(tried)-1] {
				return addr
			}
		}
		return tried[0]
	}
	return netip.AddrPort{}
}

// Commit a snapshot under the same lock as live selection. A concurrent
// refresh or eviction must win over an older diagnostic. Untested verified
// backups keep their original expiry and an endpoint ending on failure is
// removed, even when its last TCP dial succeeded.
func (r *Router) remember(ctx context.Context, host string, pool *checkPool, tested map[netip.AddrPort]sample, good map[netip.AddrPort]bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	base := pool.base
	if r.cache[host] != base || r.lifetime.Err() != nil || ctx.Err() != nil {
		return
	}
	now := time.Now()
	next := &entry{
		fromCheck: true,
		ready:     make(chan struct{}), finished: make(chan struct{}),
		results: make(map[netip.AddrPort]rank.Result), expires: now.Add(3 * time.Minute),
	}
	if base != nil && base.err == nil && base.expires.After(now) {
		for addr, res := range base.results {
			if _, ok := tested[addr]; !ok {
				next.results[addr] = res
				next.expires = base.expires
			}
		}
	}
	for addr, s := range tested {
		if pool.initial[addr] {
			if _, live := base.results[addr]; !live {
				continue
			}
		}
		if coreHost(host) {
			r.recordOutcomeLocked(host, addr, good[addr])
		}
		if good[addr] {
			next.results[addr] = rank.Result{Endpoint: addr, Delay: s.elapsed / time.Duration(s.successful), Loss: float64(s.sent-s.successful) / float64(s.sent)}
		}
	}
	// Do not interrupt a cold selection, and never turn a small failed
	// diagnostic sample into a negative cache for real browser traffic.
	if base != nil && base.finished != nil {
		select {
		case <-base.finished:
		default:
			for addr := range tested {
				if !good[addr] {
					delete(base.results, addr)
				}
			}
			return
		}
	}
	if len(next.results) == 0 {
		delete(r.cache, host)
		return
	}
	next.attempted = len(tested)
	close(next.ready)
	close(next.finished)
	r.cache[host] = next
}

func medianMS(times []time.Duration) int64 {
	slices.Sort(times)
	n := len(times)
	if n == 0 {
		return 0
	}
	return ((times[(n-1)/2] + times[n/2]) / 2).Milliseconds()
}

func (r *Router) directCheck(ctx context.Context, host string, probe checkProbe, gap time.Duration) Report {
	res := Report{Host: host, Planned: directSamples}
	pool := r.pool(host)
	var tried []netip.AddrPort
	var times []time.Duration
	var selection time.Duration
	var latest timing
	var target netip.AddrPort
	good := make(map[netip.AddrPort]bool)
	m := measurements{byAddress: make(map[netip.AddrPort]sample), failed: make(map[string]int)}
	for i := 0; i < res.Planned && ctx.Err() == nil; i++ {
		if i > 0 && gap > 0 {
			select {
			case <-time.After(gap):
			case <-ctx.Done():
			}
		}
		if !target.IsValid() {
			start := time.Now()
			target = pool.next(ctx, r, host, tried)
			selection += time.Since(start)
		}
		if !target.IsValid() || ctx.Err() != nil {
			break
		}
		attempt, stop := context.WithTimeout(ctx, sampleLimit)
		t, err := probe(attempt, host, target)
		stop()
		if ctx.Err() != nil {
			break
		}
		outcome := Attempt{Endpoint: target.String(), TCPMS: t.tcp.Milliseconds(), TLSMS: t.tls.Milliseconds()}
		tried = append(tried, target)
		s := m.byAddress[target]
		s.sent++
		good[target] = err == nil
		if err == nil {
			latest = t
			res.Endpoint = target.String()
			s.successful++
			s.elapsed += t.tcp + t.tls
			times = append(times, t.tcp+t.tls)
		} else {
			outcome.Error = failureKind(err)
			m.failed[outcome.Error]++
		}
		res.Attempts = append(res.Attempts, outcome)
		m.byAddress[target] = s
		if err != nil {
			target = netip.AddrPort{}
		}
	}
	res.Samples = len(res.Attempts)
	res.Successes = len(times)
	res.MS = medianMS(times)
	res.Attempted = len(m.byAddress)
	parts := []string{fmt.Sprintf("选址 %d ms", selection.Milliseconds())}
	if res.Successes > 0 {
		parts = append(parts, fmt.Sprintf("最近成功 TCP %d ms · TLS %d ms", latest.tcp.Milliseconds(), latest.tls.Milliseconds()))
	}
	if res.Successes == 0 && ctx.Err() == nil || len(m.failed) > 0 {
		reason, info := m.summary()
		if res.Successes == 0 {
			res.Error = reason.Error()
		}
		if info != "" {
			parts = append(parts, info)
		}
	}
	if ctx.Err() != nil {
		if res.Successes == 0 {
			res.Error = "本轮检测未完成"
		}
		parts = append(parts, failureKind(ctx.Err()))
	} else if res.Samples > 0 {
		r.remember(ctx, host, pool, m.byAddress, good)
	}
	res.Detail = strings.Join(parts, " · ")
	return res
}

func (r *Router) singleCheck(ctx context.Context, host string) Report {
	res := Report{Host: host, Planned: 1}
	if r.mode == "blocked" {
		res.Error = r.detail
		return res
	}
	ctx, cancel := context.WithTimeout(ctx, 14*time.Second)
	defer cancel()
	t, err := r.checkTLS(ctx, host, netip.AddrPort{})
	res.Samples = 1
	if err != nil {
		if e, ok := err.(*probeError); ok {
			res.Error = failureKind(e)
		} else {
			res.Error = err.Error()
		}
		return res
	}
	res.Endpoint = t.endpoint
	res.Successes = 1
	res.MS = (t.tcp + t.tls).Milliseconds()
	res.Detail = fmt.Sprintf("建连 %d ms · TLS %d ms", t.tcp.Milliseconds(), t.tls.Milliseconds())
	return res
}

// Check runs hosts concurrently and samples a given host sequentially.
// All probes are fresh TLS connections. No paths or credentials are sent.
func (r *Router) Check(parent context.Context) []Report {
	ctx, cancel := context.WithTimeout(parent, 29*time.Second)
	defer cancel()
	stop := context.AfterFunc(r.lifetime, cancel)
	defer stop()
	if r.lifetime.Err() != nil {
		cancel()
	}
	hosts := []string{"github.com", "api.github.com", "raw.githubusercontent.com", "release-assets.githubusercontent.com"}
	reports := make([]Report, len(hosts))
	var wg sync.WaitGroup
	for i, host := range hosts {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if r.mode == "direct" {
				reports[i] = r.directCheck(ctx, host, r.checkTLS, sampleGap)
			} else {
				reports[i] = r.singleCheck(ctx, host)
			}
		}()
	}
	wg.Wait()
	return reports
}
