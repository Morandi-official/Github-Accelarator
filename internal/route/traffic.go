package route

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"sync"
	"sync/atomic"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
)

// Transfer hints describe the user's operation before a socket is opened.
// They never depend on inspecting an HTTP path, header, or TLS payload.
type transferKey struct{}
type transfer uint8

const (
	download transfer = iota
	upload
	browsing
)

// WithBulk prefers measured receive throughput on a verified direct route.
func WithBulk(ctx context.Context) context.Context {
	return context.WithValue(ctx, transferKey{}, download)
}

// WithUpload prefers measured send throughput without sending test data.
func WithUpload(ctx context.Context) context.Context {
	return context.WithValue(ctx, transferKey{}, upload)
}

func purpose(ctx context.Context, host string) transfer {
	if kind, ok := ctx.Value(transferKey{}).(transfer); ok {
		return kind
	}
	switch host {
	case "uploads.github.com":
		return upload
	case "codeload.github.com", "objects.github.com", "raw.githubusercontent.com",
		"objects.githubusercontent.com", "objects-origin.githubusercontent.com",
		"media.githubusercontent.com", "release-assets.githubusercontent.com",
		"github-releases.githubusercontent.com", "desktop.githubusercontent.com",
		"github-cloud.githubusercontent.com":
		return download
	}
	return browsing
}

// TrafficStats reports encrypted bytes carried by this route, including TLS
// overhead. Bps here means bytes per second. DNS and probe traffic is excluded.
type TrafficStats struct {
	DownBps    int64 `json:"downBps"`
	UpBps      int64 `json:"upBps"`
	Downloaded int64 `json:"downloaded"`
	Uploaded   int64 `json:"uploaded"`
}

const (
	trafficStep    = 250 * time.Millisecond
	trafficSlots   = 8
	rateTTL        = 5 * time.Minute
	maxRateRecords = 256
)

type bucket struct {
	id    int64
	bytes [2]int64
}

type pathKey struct {
	host string
	addr netip.AddrPort
	kind transfer
}

type estimate struct {
	rate             float64
	measured, chosen time.Time
}

// Each Router has its own counters and bounded, volatile per-path estimates.
// Replacing a route leaves established transfers intact and starts fresh stats.
type traffic struct {
	mu     sync.Mutex
	start  time.Time
	totals [2]int64
	recent [trafficSlots]bucket
	paths  map[pathKey]estimate
}

// Traffic is an in-memory snapshot for the current route. A UI poll alone
// never starts a connection or invokes system proxy discovery.
func (m *Manager) Traffic() TrafficStats {
	m.mu.Lock()
	r := m.current
	m.mu.Unlock()
	if r == nil {
		return TrafficStats{}
	}
	return r.traffic.stats(time.Now())
}

func (t *traffic) stats(now time.Time) TrafficStats {
	t.mu.Lock()
	defer t.mu.Unlock()
	s := TrafficStats{Downloaded: t.totals[download], Uploaded: t.totals[upload]}
	if t.start.IsZero() {
		return s
	}
	elapsed := max(now.Sub(t.start), 0)
	id := int64(elapsed / trafficStep)
	var recent [2]int64
	for _, b := range t.recent {
		if id-b.id < trafficSlots {
			recent[download] += b.bytes[download]
			recent[upload] += b.bytes[upload]
		}
	}
	// Include the partial current bucket and avoid large startup spikes.
	window := max(trafficStep, elapsed-time.Duration(max(id-trafficSlots+1, 0))*trafficStep).Seconds()
	s.DownBps = int64(float64(recent[download]) / window)
	s.UpBps = int64(float64(recent[upload]) / window)
	return s
}

func (t *traffic) save(k pathKey, v estimate) {
	if t.paths == nil {
		t.paths = make(map[pathKey]estimate)
	}
	if _, ok := t.paths[k]; !ok && len(t.paths) >= maxRateRecords {
		var oldest pathKey
		var stamp time.Time
		for p, e := range t.paths {
			last := e.measured
			if e.chosen.After(last) {
				last = e.chosen
			}
			if stamp.IsZero() || last.Before(stamp) {
				stamp, oldest = last, p
			}
		}
		delete(t.paths, oldest)
	}
	t.paths[k] = v
}

type interval struct {
	start, last time.Time
	bytes       int64
}

type meteredConn struct {
	net.Conn
	traffic   *traffic
	host      string
	addr      netip.AddrPort
	intervals [2]interval
	manager   *Manager
	owner     *Router
	retried   atomic.Bool
	retired   atomic.Bool
}

func (r *Router) track(host string, conn net.Conn) net.Conn {
	c := &meteredConn{Conn: conn, traffic: &r.traffic, host: host}
	// Proxy and TUN addresses are not GitHub endpoints. Only their aggregate
	// traffic counts, and they are never inserted into the direct cache.
	if r.mode == "direct" {
		if remote, ok := conn.RemoteAddr().(*net.TCPAddr); ok {
			a := remote.AddrPort()
			c.addr = netip.AddrPortFrom(a.Addr().Unmap(), a.Port())
			if coreHost(host) && c.addr.Port() == 443 {
				c.owner = r
			}
		}
	}
	return c
}

func (c *meteredConn) Read(p []byte) (int, error) {
	n, err := c.Conn.Read(p)
	if n > 0 {
		c.observe(download, n, time.Now())
	} else if err != nil && c.owner != nil && !errors.Is(err, net.ErrClosed) {
		c.retireSilent()
	}
	return n, err
}

func (c *meteredConn) Write(p []byte) (int, error) {
	n, err := c.Conn.Write(p)
	if n > 0 {
		c.observe(upload, n, time.Now())
	}
	return n, err
}

func (c *meteredConn) CloseWrite() error {
	if half, ok := c.Conn.(interface{ CloseWrite() error }); ok {
		return half.CloseWrite()
	}
	return errors.ErrUnsupported
}

func (c *meteredConn) observe(kind transfer, n int, now time.Time) {
	t := c.traffic
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.start.IsZero() {
		t.start = now
	}
	id := int64(max(now.Sub(t.start), 0) / trafficStep)
	b := &t.recent[id%trafficSlots]
	if b.id < id {
		*b = bucket{id: id}
	}
	t.totals[kind] += int64(n)
	if b.id == id {
		b.bytes[kind] += int64(n)
	}
	if !c.addr.IsValid() {
		return
	}

	// Discard the first burst and idle gaps. Small replies and buffered TCP
	// writes should not dominate a sustained-transfer estimate. Publish while
	// the connection is still active, including during segmented downloads.
	w := &c.intervals[kind]
	if w.start.IsZero() || now.Sub(w.last) > 5*time.Second {
		*w = interval{start: now, last: now}
		return
	}
	w.bytes += int64(n)
	if now.Before(w.last) {
		return
	}
	w.last = now
	elapsed := now.Sub(w.start)
	if w.bytes < 128<<10 || elapsed < 350*time.Millisecond {
		return
	}
	k := pathKey{c.host, c.addr, kind}
	e := t.paths[k]
	speed := float64(w.bytes) / elapsed.Seconds()
	if now.Sub(e.measured) < rateTTL {
		speed = .65*e.rate + .35*speed
	}
	e.rate, e.measured = speed, now
	t.save(k, e)
	w.start, w.bytes = now, 0
}

// rows have already passed TLS validation and are ordered by loss, then RTT.
// Spread concurrent cold transfers over verified peers to gather real data.
// Prefer throughput for later connections, penalizing flaky paths. A slow or
// busy first path may give a still-unmeasured, reliable alternate a chance.
func (t *traffic) choose(host string, kind transfer, rows []rank.Result, now time.Time) netip.AddrPort {
	if kind == browsing {
		return rows[0].Endpoint
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	best := rows[0].Endpoint
	var alternate netip.AddrPort
	var fastest float64
	var busy bool
	for _, r := range rows {
		k := pathKey{host, r.Endpoint, kind}
		e := t.paths[k]
		recent := now.Sub(e.chosen) < 2*time.Second
		age := max(now.Sub(e.measured), 0)
		if e.rate == 0 || age >= rateTTL {
			if !recent {
				delete(t.paths, k)
			}
			if !recent && !alternate.IsValid() && r.Loss <= rows[0].Loss {
				alternate = r.Endpoint
			}
			continue
		}
		// Favor fresher evidence while keeping connection success important.
		confidence := 1 / (1 + float64(age)/float64(rateTTL))
		score := e.rate * (1 - r.Loss) * (1 - r.Loss) * confidence
		if score > fastest {
			fastest, best, busy = score, r.Endpoint, recent
		}
	}
	if alternate.IsValid() && (fastest < 1<<20 || busy) {
		best = alternate
	}
	k := pathKey{host, best, kind}
	e := t.paths[k]
	e.chosen = now
	t.save(k, e)
	return best
}
