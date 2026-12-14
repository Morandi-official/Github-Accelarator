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
	"sort"
	"strings"
	"syscall"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// Small, expiring DNS snapshot, independently checked on 2026-12-14 with
// AliDNS, DNSPod, Google and Cloudflare DoH. Only used on failure, never to replace
// hostname or certificate checks. No AAAA was published for Release assets.
func bootstrap(host string, now time.Time) []netip.Addr {
	if host != "github.com" && host != "raw.githubusercontent.com" && host != "release-assets.githubusercontent.com" {
		return nil
	}
	observed := time.Date(2026, 12, 14, 0, 0, 0, 0, time.UTC)
	if now.Before(observed.Add(-24*time.Hour)) || !now.Before(observed.AddDate(0, 3, 0)) {
		return nil
	}
	if host == "github.com" {
		// Individual DNS answers for github.com, also checked against
		// GitHub's published /meta web ranges. Never expand IP ranges.
		return []netip.Addr{netip.MustParseAddr("20.172.24.160"), netip.MustParseAddr("140.82.112.4"), netip.MustParseAddr("57.155.223.240")}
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

// The first valid connection releases callers. Collect other samples without
// holding the cache lock during DNS, TCP or certificate verification.
func (r *Router) batch(ctx context.Context, host string, e *entry, m *measurements, ips []netip.Addr, limit time.Duration) {
	observed := make(chan observation, len(ips))
	for _, ip := range ips {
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
	for range ips {
		o := <-observed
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
		if s.successful == 0 {
			continue
		}
		r.mu.Lock()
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
	if refresh && r.doh {
		// An initial TLS probe worked but the subsequent TCP dial failed.
		// Include additional choices now, even if the same resolver wins.
		ips = candidates(ips, bootstrap(host, time.Now()))
	} else {
		ips = candidates(ips)
	}
	m := &measurements{byAddress: map[netip.AddrPort]sample{}, failed: map[string]int{}}
	first, stop := context.WithTimeout(ctx, 4*time.Second)
	r.batch(first, host, e, m, ips, 3500*time.Millisecond)
	stop()
	if m.verified {
		r.finishDiscovery(e)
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
	if r.doh && ctx.Err() == nil {
		retry, _ := r.retry(ctx, host, true)
		ips = candidates(retry, bootstrap(host, time.Now()), ips)
	}
	if ctx.Err() == nil {
		r.batch(ctx, host, e, m, ips, 7*time.Second)
	}
	r.finishDiscovery(e)
	if !m.verified {
		r.mu.Lock()
		e.err, e.detail = m.summary()
		e.attempted = len(m.byAddress)
		e.expires = time.Now().Add(3 * time.Second)
		close(e.ready)
		r.mu.Unlock()
	}
}
