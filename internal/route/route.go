// Package route chooses verified GitHub routes without touching OS settings.
package route

import (
	"context"
	"crypto/tls"
	"errors"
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
	lifetime   context.Context
	generation uint64
	detail     string
	mode       string
	port       int
	doh        bool
	campus     bool // desktop download lookup already includes family-filtered backups

	traffic  traffic
	mu       sync.Mutex
	cache    map[string]*entry
	failures map[string]map[netip.AddrPort]time.Time
	slots    chan struct{}
	lookup   func(context.Context, string, bool) ([]netip.Addr, error)
	retry    func(context.Context, string, bool) ([]netip.Addr, error)
	probe    func(context.Context, string, netip.AddrPort) error
	connect  func(context.Context, string, string) (net.Conn, error)
}

type entry struct {
	fromCheck, bulkStarted bool
	attempted              int
	detail                 string
	finished               chan struct{}
	ready                  chan struct{}
	updated                chan struct{} // closed and replaced under mu on discovery; nil once the list is final
	expires                time.Time
	results                map[netip.AddrPort]rank.Result
	err                    error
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
	return r.dialDirect(ctx, host)
}

// Prewarm starts candidate discovery for host in the background so a later
// Dial does not wait for DNS and certificate probes. Only direct mode can
// use the result; other modes return immediately.
func (r *Router) Prewarm(host string) {
	if r.mode != "direct" || !tunnel.Allowed(host) {
		return
	}
	r.selection(host, nil)
}
