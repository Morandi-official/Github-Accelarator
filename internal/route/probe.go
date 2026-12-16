package route

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"io"
	"net"
	"net/netip"
	"runtime"
	"slices"
	"sort"
	"strings"
	"syscall"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// Expiring DNS snapshot collected on 2026-12-14. These are candidates,
// never verified routes. Every address still needs a valid TLS handshake
// for the requested hostname. No AAAA was published for Release assets.
func bootstrap(host string, now time.Time) []netip.Addr {
	observed := time.Date(2026, 12, 14, 0, 0, 0, 0, time.UTC)
	if now.Before(observed.Add(-24*time.Hour)) || !now.Before(observed.AddDate(0, 3, 0)) {
		return nil
	}
	// Web and API A records, checked independently against the web and
	// api lists at https://api.github.com/meta. See docs/bootstrap.md
	// for the Google and Cloudflare DoH answers. Only system pinning
	// uses fixed public hints (docs/pin-dns.md). No range expansion.
	switch host {
	case "github.com":
		return []netip.Addr{
			netip.MustParseAddr("20.27.177.113"), netip.MustParseAddr("20.200.245.247"),
			netip.MustParseAddr("20.247.166.64"), netip.MustParseAddr("140.82.114.3"),
			netip.MustParseAddr("172.182.252.133"), netip.MustParseAddr("57.155.223.240"),
		}
	case "api.github.com":
		return []netip.Addr{
			netip.MustParseAddr("20.27.177.116"), netip.MustParseAddr("20.200.245.245"),
			netip.MustParseAddr("20.205.243.168"), netip.MustParseAddr("140.82.114.5"),
			netip.MustParseAddr("172.182.252.137"),
		}
	case "raw.githubusercontent.com", "release-assets.githubusercontent.com":
		// AliDNS, DNSPod, Google and Cloudflare DoH.
	default:
		return nil
	}
	ips := []netip.Addr{
		netip.MustParseAddr("185.199.108.133"), netip.MustParseAddr("185.199.109.133"),
		netip.MustParseAddr("185.199.110.133"), netip.MustParseAddr("185.199.111.133"),
	}
	if host == "raw.githubusercontent.com" {
		ips = append(ips, netip.MustParseAddr("2606:50c0:8000::154"), netip.MustParseAddr("2606:50c0:8001::154"),
			netip.MustParseAddr("2606:50c0:8002::154"), netip.MustParseAddr("2606:50c0:8003::154"))
	}
	return ips
}

// CampusCandidates already merged the family-filtered backups. Readding
// the legacy snapshot here could reintroduce IPv6 on an IPv4-only route.
func (r *Router) probeHints(host string) []netip.Addr {
	if r.campus {
		return nil
	}
	return bootstrap(host, time.Now())
}

// Interleave independently sourced answers so a long list from a single
// resolver cannot crowd out all the others on the recovery pass.
func candidates(groups ...[]netip.Addr) []netip.Addr {
	seen := map[netip.Addr]bool{}
	var out []netip.Addr
	for i := 0; i < 12; i++ {
		for _, group := range groups {
			if i >= len(group) {
				continue
			}
			ip := group[i].Unmap()
			if resolve.Public(ip) && !seen[ip] {
				seen[ip] = true
				out = append(out, ip)
				if len(out) == 12 {
					return out
				}
			}
		}
	}
	return out
}

type probeError struct {
	stage string
	cause error
}

func (e *probeError) Error() string { return e.stage + " " + e.cause.Error() }
func (e *probeError) Unwrap() error { return e.cause }

const certificateFailure = "证书验证失败"

func failureKind(err error) string {
	var cert *tls.CertificateVerificationError
	if errors.As(err, &cert) {
		return certificateFailure
	}
	stage := "连接"
	var probe *probeError
	var op *net.OpError
	if errors.As(err, &probe) {
		stage = probe.stage
	} else if errors.As(err, &op) && op.Op == "dial" {
		stage = "TCP"
	}
	// Windows socket errors use native Winsock codes. Go's generic
	// syscall.ECONN* constants on Windows are not the WSA values.
	var wsa syscall.Errno
	if runtime.GOOS == "windows" {
		errors.As(err, &wsa)
	}
	var netErr net.Error
	switch {
	case wsa == 10060, errors.Is(err, context.DeadlineExceeded) || errors.As(err, &netErr) && netErr.Timeout():
		return stage + " 超时"
	case wsa == 10061, errors.Is(err, syscall.ECONNREFUSED):
		return stage + " 被拒绝"
	case wsa == 10054, wsa == 10053, errors.Is(err, syscall.ECONNRESET), errors.Is(err, io.ErrUnexpectedEOF), errors.Is(err, io.EOF):
		return stage + " 中断"
	case wsa == 10051, wsa == 10065, errors.Is(err, syscall.ENETUNREACH), errors.Is(err, syscall.EHOSTUNREACH):
		return "网络不可达"
	case errors.Is(err, context.Canceled):
		return "线路已切换或检测取消"
	default:
		return stage + " 失败"
	}
}

type observation struct {
	addr  netip.AddrPort
	delay time.Duration
	err   error
}
type sample struct {
	sent, successful int
	elapsed          time.Duration
}
type measurements struct {
	byAddress map[netip.AddrPort]sample
	failed    map[string]int
	verified  bool
}

// ErrReleaseTCPTimeout means every tested Release endpoint timed out before
// TLS. DNS, certificate errors and mixed failures do not establish this.
var ErrReleaseTCPTimeout = errors.New("Release 附件服务器 TCP 连接超时")

func (m *measurements) onlyTCPTimeouts() bool {
	return !m.verified && len(m.failed) == 1 && m.failed["TCP 超时"] > 0
}

// The first valid connection releases callers. Collect other samples without
// holding the cache lock during DNS, TCP or certificate verification.
func (r *Router) batch(ctx context.Context, host string, e *entry, m *measurements, ips []netip.Addr, limit time.Duration, standby ...netip.Addr) {
	observed := make(chan observation, len(ips)+len(standby))
	pending := 0
	launch := func(addresses []netip.Addr) {
		for _, ip := range addresses {
			pending++
			addr := netip.AddrPortFrom(ip, 443)
			go func() {
				select {
				case r.slots <- struct{}{}:
				case <-ctx.Done():
					observed <- observation{addr: addr, err: ctx.Err()}
					return
				}
				attempt, stop := context.WithTimeout(ctx, limit)
				start := time.Now()
				err := r.probe(attempt, host, addr)
				delay := time.Since(start)
				stop()
				<-r.slots
				observed <- observation{addr, delay, err}
			}()
		}
	}
	launch(ips)
	// A healthy first answer suppresses the extra probes. When a campus DNS
	// result stalls, begin checking a small independent set without waiting
	// for all initial timeouts and a second round of DNS lookups.
	var rescue <-chan time.Time
	if len(standby) > 0 {
		rescue = time.After(850 * time.Millisecond)
	}
	for pending > 0 || rescue != nil {
		if pending == 0 {
			if ctx.Err() != nil {
				break
			}
			launch(standby)
			rescue = nil
		}
		var o observation
		select {
		case <-rescue:
			rescue = nil
			if ctx.Err() == nil {
				launch(standby)
			}
			continue
		case o = <-observed:
			pending--
		}
		if o.err == nil {
			rescue = nil
		}

		s := m.byAddress[o.addr]
		previouslyVerified := s.successful > 0
		s.sent++
		if o.err != nil {
			m.failed[failureKind(o.err)]++
		} else {
			s.elapsed += o.delay
			s.successful++
		}
		m.byAddress[o.addr] = s
		r.mu.Lock()
		if ctx.Err() == nil && r.cache[host] == e && coreHost(host) {
			// The observation may predate a user-visible failure and eviction.
			if _, live := e.results[o.addr]; live || !previouslyVerified {
				r.recordOutcomeLocked(host, o.addr, o.err == nil)
			}
		}
		if s.successful == 0 {
			r.mu.Unlock()
			continue
		}
		// A live connection may have failed and evicted this IP during
		// the second sample. A background ranking update must not undo it.
		if _, ok := e.results[o.addr]; !ok && previouslyVerified {
			r.mu.Unlock()
			continue
		}
		e.results[o.addr] = rank.Result{Endpoint: o.addr, Loss: float64(s.sent-s.successful) / float64(s.sent), Delay: s.elapsed / time.Duration(s.successful)}
		e.attempted = len(m.byAddress)
		if !previouslyVerified && e.updated != nil {
			close(e.updated)
			e.updated = make(chan struct{})
		}
		if !m.verified {
			close(e.ready)
			m.verified = true
		}
		r.mu.Unlock()
	}
}

func (m *measurements) summary() (error, string) {
	var details []string
	for kind, n := range m.failed {
		details = append(details, fmt.Sprintf("%s %d 次", kind, n))
	}
	sort.Strings(details)
	info := strings.Join(details, " · ")
	if len(m.byAddress) == 0 {
		return errors.New("DNS 未返回可用的公网地址"), "请检查网络登录和 DNS 可用性"
	}
	if len(m.failed) == 1 && m.failed[certificateFailure] > 0 {
		return errors.New("服务器证书与目标域名或系统信任链不符"), info
	}
	return errors.New("未能建立可信的 HTTPS 连接"), info
}

// After the initial set is complete, the ranking pass only retests addresses
// already seen. A caller that exhausted them need not wait for that pass.
func (r *Router) finishDiscovery(e *entry) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if e.updated != nil {
		close(e.updated)
		e.updated = nil
	}
}

// Adapted from the repeated samples in XIU2/CloudflareSpeedTest task/tcping.go.
// Spend the longer retry and extra DNS traffic only on failed selections.
func (r *Router) measure(host string, e *entry, refresh bool) {
	defer close(e.finished)
	ctx, cancel := context.WithTimeout(r.lifetime, 19*time.Second)
	defer cancel()
	ips, _ := r.lookup(ctx, host, r.doh)
	ips = candidates(ips)
	var standby []netip.Addr
	if coreHost(host) && r.doh {
		recent := r.failureSnapshot(host)
		standby = r.backups(host, ips, min(2, 12-len(ips)))
		if refresh || len(ips) == 0 || len(recent) > 0 {
			// Never wait behind a known failed address when another path can
			// be validated now. A full second pass can still recover the old one.
			all := candidates(ips, standby)
			ips = nil
			for _, ip := range all {
				if !recent[netip.AddrPortFrom(ip, 443)] {
					ips = append(ips, ip)
				}
			}
			if len(ips) == 0 {
				ips = all
			}
			standby = nil
		}
	} else if refresh && r.doh {
		ips = candidates(ips, r.probeHints(host))
	}
	m := &measurements{byAddress: map[netip.AddrPort]sample{}, failed: map[string]int{}}
	first, stop := context.WithTimeout(ctx, 4*time.Second)
	r.batch(first, host, e, m, ips, 3500*time.Millisecond, standby...)
	stop()
	if m.verified {
		r.finishDiscovery(e)
		// Desktop downloads collect real throughput as they run. Do not
		// retest every verified address after discovery.
		if r.campus {
			return
		}
		// Only retest responsive endpoints. Missing a slow path must not
		// consume all the slots needed by other hosts on a busy page.
		var live []netip.Addr
		for addr, s := range m.byAddress {
			if s.successful > 0 {
				live = append(live, addr.Addr())
			}
		}
		r.batch(ctx, host, e, m, live, 3500*time.Millisecond)
		return
	}
	// Desktop lookup already merges all sources. A late CLI resolver may
	// still have new addresses, but don't spend another round on the same
	// unreachable CDN endpoints after obtaining a signed redirect.
	stalledCDN := host == directRelease && m.onlyTCPTimeouts()
	if r.doh && ctx.Err() == nil && !(stalledCDN && r.campus) {
		// If the initial set failed, do not block the unused, independently
		// sourced alternatives behind a second slow resolver. Other hosts
		// retain the full late-answer allowance.
		lookup := ctx
		stop := func() {}
		if stalledCDN || len(r.backups(host, candidates(ips, standby), 1)) != 0 {
			lookup, stop = context.WithTimeout(ctx, 900*time.Millisecond)
		}
		retry, _ := r.retry(lookup, host, true)
		stop()
		ips = candidates(retry, r.probeHints(host), ips, standby)
	}
	limit := 7 * time.Second
	if stalledCDN {
		ips = slices.DeleteFunc(ips, func(ip netip.Addr) bool {
			_, tried := m.byAddress[netip.AddrPortFrom(ip, 443)]
			return tried
		})
		limit = 3500 * time.Millisecond
	}
	if ctx.Err() == nil && len(ips) > 0 {
		r.batch(ctx, host, e, m, ips, limit)
	}
	r.finishDiscovery(e)
	if !m.verified {
		r.mu.Lock()
		e.err, e.detail = m.summary()
		if host == directRelease && m.onlyTCPTimeouts() {
			e.err = ErrReleaseTCPTimeout
		}
		e.attempted = len(m.byAddress)
		e.expires = time.Now().Add(3 * time.Second)
		close(e.ready)
		r.mu.Unlock()
	}
}
