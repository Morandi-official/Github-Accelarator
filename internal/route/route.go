// Package route chooses verified GitHub routes without touching OS settings.
package route

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"net"
	"net/netip"
	"sync"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
	"github.com/Morandi-official/Github-Accelarator/internal/upstream"
)

type Router struct {
	lifetime context.Context
	detail   string
	mode     string
	port     int
	doh      bool

	mu      sync.Mutex
	cache   map[string]*entry
	slots   chan struct{}
	lookup  func(context.Context, string, bool) ([]netip.Addr, error)
	probe   func(context.Context, string, netip.AddrPort) error
	connect func(context.Context, string, string) (net.Conn, error)
}

type entry struct {
	ready   chan struct{}
	expires time.Time
	results map[netip.AddrPort]rank.Result
	err     error
}

func New(mode string, port int, doh bool) *Router {
	dial := (&net.Dialer{Timeout: 1800 * time.Millisecond}).DialContext
	r := &Router{lifetime: context.Background(), mode: mode, port: port, doh: doh, cache: make(map[string]*entry),
		slots: make(chan struct{}, 12), lookup: resolve.Lookup, connect: dial}
	r.probe = func(ctx context.Context, host string, addr netip.AddrPort) error {
		conn, err := dial(ctx, "tcp", addr.String())
		if err != nil {
			return err
		}
		defer conn.Close()
		return handshake(ctx, host, conn)
	}
	return r
}

// Only our own probes terminate TLS. The user's browser or Git client always
// makes its own fresh TLS connection through a byte-for-byte tunnel.
func handshake(ctx context.Context, host string, conn net.Conn) error {
	c := tls.Client(conn, &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12})
	return c.HandshakeContext(ctx)
}

func (r *Router) Dial(ctx context.Context, host string) (net.Conn, error) {
	if !tunnel.Allowed(host) {
		return nil, errors.New("仅支持 GitHub HTTPS")
	}
	switch r.mode {
	case "tun":
		return dialTUN(ctx, host)
	case "blocked":
		return nil, errors.New(r.detail)
	case "direct":
	default:
		return upstream.Dial(ctx, r.mode, r.port, host)
	}
	ctx, cancel := context.WithTimeout(ctx, 16*time.Second)
	defer cancel()
	r.mu.Lock()
	e := r.cache[host]
	if e == nil || time.Now().After(e.expires) {
		e = &entry{ready: make(chan struct{}), expires: time.Now().Add(3 * time.Minute), results: make(map[netip.AddrPort]rank.Result)}
		r.cache[host] = e
		go r.measure(host, e)
	}
	r.mu.Unlock()
	select {
	case <-ctx.Done():
		return nil, ctx.Err()
	case <-e.ready:
	}
	// Refresh the list between attempts. Other candidates may have completed
	// their TLS checks while the first TCP connection was in progress.
	tried := map[netip.AddrPort]bool{}
	for len(tried) < 3 {
		r.mu.Lock()
		var rows []rank.Result
		for a, res := range e.results {
			if !tried[a] {
				rows = append(rows, res)
			}
		}
		err := e.err
		r.mu.Unlock()
		if err != nil {
			return nil, err
		}
		best := rank.Top(rows)
		if len(best) == 0 {
			break
		}
		target := best[0].Endpoint
		tried[target] = true
		conn, err := r.connect(ctx, "tcp", target.String())
		if err == nil {
			return conn, nil
		}
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		r.mu.Lock()
		delete(e.results, target)
		r.mu.Unlock()
	}
	r.mu.Lock()
	if r.cache[host] == e {
		delete(r.cache, host)
	}
	r.mu.Unlock()
	return nil, fmt.Errorf("%s 的已验证地址暂时无法连接，请重试或改用 FlClash", host)
}

// measure adapts the bounded worker and repeated-success measurements of
// XIU2/CloudflareSpeedTest task/tcping.go to full TLS handshakes. The first
// verified path unblocks waiting clients while ranking continues in the
// background. A cancelled request must not cancel another client's probe.
func (r *Router) measure(host string, e *entry) {
	ctx, cancel := context.WithTimeout(r.lifetime, 10*time.Second)
	defer cancel()
	ips, err := r.lookup(ctx, host, r.doh)
	var once sync.Once
	ready := func() { close(e.ready) }
	var wg sync.WaitGroup
	for _, ip := range ips {
		if !resolve.Public(ip) {
			continue
		}
		addr := netip.AddrPortFrom(ip, 443)
		wg.Add(1)
		go func() {
			defer wg.Done()
			var total time.Duration
			var successes int
			for sent := 1; sent <= 2; sent++ {
				select {
				case r.slots <- struct{}{}:
				case <-ctx.Done():
					return
				}
				timeout, stop := context.WithTimeout(ctx, 2800*time.Millisecond)
				start := time.Now()
				probeErr := r.probe(timeout, host, addr)
				delay := time.Since(start)
				stop()
				<-r.slots
				if probeErr == nil {
					total += delay
					successes++
				}
				if successes == 0 {
					continue
				}
				r.mu.Lock()
				e.results[addr] = rank.Result{Endpoint: addr, Loss: float64(sent-successes) / float64(sent), Delay: total / time.Duration(successes)}
				r.mu.Unlock()
				once.Do(ready)
			}
		}()
	}
	wg.Wait()
	once.Do(func() {
		if err == nil {
			err = fmt.Errorf("%s 没有通过 TLS 验证的地址，请检查网络、系统时间或使用 FlClash", host)
		}
		r.mu.Lock()
		e.err = err
		e.expires = time.Now().Add(3 * time.Second)
		r.mu.Unlock()
		ready()
	})
}

type Report struct {
	Host     string `json:"host"`
	Endpoint string `json:"endpoint"`
	MS       int64  `json:"ms"`
	Error    string `json:"error"`
}

// Check times a fresh TLS connection using the same route as a real client.
// No HTTP path, user information or credentials are sent.
func (r *Router) Check(ctx context.Context) []Report {
	hosts := []string{"github.com", "api.github.com", "raw.githubusercontent.com", "release-assets.githubusercontent.com"}
	reports := make([]Report, len(hosts))
	var wg sync.WaitGroup
	for i, host := range hosts {
		wg.Add(1)
		go func() {
			defer wg.Done()
			res := Report{Host: host}
			start := time.Now()
			conn, err := r.Dial(ctx, host)
			if err == nil {
				defer conn.Close()
				res.Endpoint = conn.RemoteAddr().String()
				err = handshake(ctx, host, conn)
			}
			res.MS = time.Since(start).Milliseconds()
			if err != nil {
				res.Error = err.Error()
			}
			reports[i] = res
		}()
	}
	wg.Wait()
	return reports
}
