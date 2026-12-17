package route

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"sync"
	"syscall"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Manager reevaluates the Windows route for each new connection. Existing
// tunnels own their sockets and are never interrupted by a configuration change.
type Manager struct {
	mu         sync.Mutex
	current    *Router
	generation uint64
	state      winproxy.State
	detect     func() winproxy.State
	campus     func(context.Context, string, bool) []Candidate
	cancel     context.CancelFunc
	listenPort int
	doh        bool
}

func Manage(mode string, upstreamPort, listenPort int, doh bool) *Manager {
	m := &Manager{state: winproxy.State{Mode: mode, Port: upstreamPort}, listenPort: listenPort, doh: doh}
	if mode == "auto" {
		m.detect = winproxy.Detect
	}
	return m
}

func (m *Manager) Snapshot() (*Router, winproxy.State) {
	m.mu.Lock()
	defer m.mu.Unlock()
	state := m.state
	if m.detect != nil {
		state = m.detect()
		if state.Mode == "flclash" && (state.Port == m.listenPort || state.Port < 1 || state.Port > 65535) {
			state = winproxy.State{Mode: "blocked", Detail: "系统代理端口无效或指向加速器自身，请检查 FlClash 设置"}
		}
	}
	if m.current == nil || state != m.state {
		if m.cancel != nil {
			m.cancel()
		}
		m.current = New(state.Mode, state.Port, m.doh && state.Mode == "direct")
		if m.campus != nil && state.Mode == "direct" {
			_, ipv6 := winproxy.CampusNetwork()
			m.current.useCampus(ipv6, m.campus)
		}
		m.current.lifetime, m.cancel = context.WithCancel(context.Background())
		m.current.detail = state.Detail
		m.generation++
		m.current.generation = m.generation
		m.state = state
	}
	return m.current, m.state
}

// Generation changes even when moving between two direct networks. Only
// this counter, never adapter details or local addresses, goes to the UI.
func (r *Router) Generation() uint64 { return r.generation }

// Prewarm starts candidate discovery for host on the current route when
// direct, overlapping it with work that precedes the first connection.
// The next Dial to the same host reuses the in-flight or finished result.
func (m *Manager) Prewarm(host string) {
	r, state := m.Snapshot()
	if state.Mode == "direct" {
		r.Prewarm(host)
	}
}

func (m *Manager) Dial(ctx context.Context, host string) (net.Conn, error) {
	r, _ := m.Snapshot()
	conn, err := r.Dial(ctx, host)
	if m.detect != nil && ctx.Err() == nil {
		// In particular, direct certificate probes may take seconds. Do not put
		// application bytes on a stale route if the user switched in the meantime.
		if current, _ := m.Snapshot(); current != r {
			if conn != nil {
				conn.Close()
			}
			r = current
			conn, err = r.Dial(ctx, host)
		}
	}
	if err != nil {
		return nil, err
	}
	tracked := r.track(host, conn)
	if r.mode == "direct" && coreHost(host) {
		c := tracked.(*meteredConn)
		c.manager = m
	}
	return tracked, nil
}

func (m *Manager) Close() {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.cancel != nil {
		m.cancel()
	}
}

// A FlClash TUN can answer with a synthetic address. Resolve via the OS and
// leave the tunnel's address-to-name mapping intact instead of using DoH.
var fakeRange = netip.MustParsePrefix("198.18.0.0/15")

func tunControl(_, address string, _ syscall.RawConn) error {
	target, err := netip.ParseAddrPort(address)
	if err != nil || target.Port() != 443 || !(resolve.Public(target.Addr()) || fakeRange.Contains(target.Addr().Unmap())) {
		return errors.New("TUN 返回了不支持的目标地址")
	}
	return nil
}

func dialTUN(ctx context.Context, host string) (net.Conn, error) {
	d := net.Dialer{Timeout: 8 * time.Second, Control: tunControl}
	return d.DialContext(ctx, "tcp", net.JoinHostPort(host, "443"))
}
