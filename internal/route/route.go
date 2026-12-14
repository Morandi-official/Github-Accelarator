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
	retry   func(context.Context, string, bool) ([]netip.Addr, error)
	probe   func(context.Context, string, netip.AddrPort) error
	connect func(context.Context, string, string) (net.Conn, error)
}

type entry struct {
	attempted int
	detail    string
	finished  chan struct{}
	ready     chan struct{}
	expires   time.Time
	results   map[netip.AddrPort]rank.Result
	err       error
}

func New(mode string, port int, doh bool) *Router {
	dial := (&net.Dialer{Timeout: 5 * time.Second}).DialContext
	r := &Router{lifetime: context.Background(), mode: mode, port: port, doh: doh, cache: make(map[string]*entry),
		slots: make(chan struct{}, 16), lookup: resolve.Lookup, retry: resolve.Retry, connect: dial}
	r.probe = func(ctx context.Context, host string, addr netip.AddrPort) error {
		conn, err := dial(ctx, "tcp", addr.String())
		if err != nil {
			return &probeError{"TCP", err}
		}
		defer conn.Close()
		if err := handshake(ctx, host, conn); err != nil {
			return &probeError{"TLS", err}
		}
		return nil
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
	return r.dial(ctx, host, nil)
}

func (r *Router) dial(ctx context.Context, host string, report *Report) (net.Conn, error) {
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
	ctx, cancel := context.WithTimeout(ctx, 24*time.Second)
	defer cancel()
	r.mu.Lock()
	e := r.cache[host]
	if e == nil || time.Now().After(e.expires) || (report != nil && e.err != nil) {
		e = &entry{finished: make(chan struct{}), ready: make(chan struct{}), expires: time.Now().Add(3 * time.Minute), results: make(map[netip.AddrPort]rank.Result)}
		r.cache[host] = e
		go r.measure(host, e)
	}
	r.mu.Unlock()
	select {
	case <-ctx.Done():
		return nil, ctx.Err()
	case <-e.ready:
	}
	if report != nil {
		r.mu.Lock()
		report.Detail, report.Attempted = e.detail, e.attempted
		report.selection = time.Since(report.start)
		r.mu.Unlock()
	}
	waitForMore := e.finished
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
			if waitForMore != nil {
				select {
				case <-ctx.Done():
					return nil, ctx.Err()
				case <-waitForMore:
					waitForMore = nil
					continue
				}
			}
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
	return nil, errors.New("已验证地址再次连接失败，请重新检测")
}

type Report struct {
	start     time.Time
	selection time.Duration
	Detail    string `json:"detail"`
	Attempted int    `json:"attempted"`
	Host      string `json:"host"`
	Endpoint  string `json:"endpoint"`
	MS        int64  `json:"ms"`
	Error     string `json:"error"`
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
			res := Report{Host: host, start: time.Now()}
			conn, err := r.dial(ctx, host, &res)
			connected := time.Since(res.start)
			if err == nil {
				defer conn.Close()
				res.Endpoint = conn.RemoteAddr().String()
				if handshakeErr := handshake(ctx, host, conn); handshakeErr != nil {
					err = errors.New(failureKind(&probeError{"TLS", handshakeErr}))
				}
				tlsTime := time.Since(res.start) - connected
				if r.mode == "direct" {
					res.Detail = fmt.Sprintf("选址 %d ms · TCP %d ms · TLS %d ms", res.selection.Milliseconds(), (connected - res.selection).Milliseconds(), tlsTime.Milliseconds())
				} else {
					res.Detail = fmt.Sprintf("建连 %d ms · TLS %d ms", connected.Milliseconds(), tlsTime.Milliseconds())
				}
			}
			res.MS = time.Since(res.start).Milliseconds()
			if err != nil {
				res.Error = err.Error()
			}
			reports[i] = res
		}()
	}
	wg.Wait()
	return reports
}
