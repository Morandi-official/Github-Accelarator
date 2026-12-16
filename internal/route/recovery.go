package route

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"time"
)

func coreHost(host string) bool { return host == "github.com" || host == "api.github.com" }

const coolOff = 45 * time.Second

// Bound adverse history on this router. A network or proxy change starts
// a new router. A failed IP is a last resort, never a permanent blacklist.
func (r *Router) recordOutcomeLocked(host string, addr netip.AddrPort, ok bool) {
	if !coreHost(host) || r.mode != "direct" || !addr.IsValid() {
		return
	}
	if ok {
		delete(r.failures[host], addr)
		return
	}
	if r.failures == nil {
		r.failures = make(map[string]map[netip.AddrPort]time.Time)
	}
	failed := r.failures[host]
	if failed == nil {
		failed = make(map[netip.AddrPort]time.Time)
		r.failures[host] = failed
	}
	if _, present := failed[addr]; !present && len(failed) >= 32 {
		var stale netip.AddrPort
		for a, until := range failed {
			if !stale.IsValid() || until.Before(failed[stale]) {
				stale = a
			}
		}
		delete(failed, stale)
	}
	failed[addr] = time.Now().Add(coolOff)
}

func (r *Router) failureSnapshot(host string) map[netip.AddrPort]bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	now := time.Now()
	var recent map[netip.AddrPort]bool
	for a, until := range r.failures[host] {
		if now.Before(until) {
			if recent == nil {
				recent = make(map[netip.AddrPort]bool)
			}
			recent[a] = true
		} else {
			delete(r.failures[host], a)
		}
	}
	return recent
}

// Use addresses not already supplied by DNS. Do not fill the limited
// rescue slots with known failures while untried alternatives are available.
func (r *Router) backups(host string, used []netip.Addr, limit int) []netip.Addr {
	if !coreHost(host) || !r.doh || r.mode != "direct" || r.campus {
		return nil
	}
	bad := r.failureSnapshot(host)
	seen := make(map[netip.Addr]bool)
	for _, a := range used {
		seen[a.Unmap()] = true
	}
	var fresh, stale []netip.Addr
	for _, a := range candidates(bootstrap(host, time.Now())) {
		if seen[a] {
			continue
		}
		if bad[netip.AddrPortFrom(a, 443)] {
			stale = append(stale, a)
		} else {
			fresh = append(fresh, a)
		}
	}
	all := append(fresh, stale...)
	return all[:min(limit, len(all))]
}

// The stream relay can request ONE new socket for an isolated ClientHello
// only. The manager never sees the hello and cannot repeat any payload.
func (c *meteredConn) CanRetryHello() bool {
	r := c.owner
	if c.manager == nil || r == nil || r.mode != "direct" || !coreHost(c.host) || !c.addr.IsValid() || c.addr.Port() != 443 || c.retried.Load() || r.lifetime.Err() != nil {
		return false
	}
	// With no alternative, preserve the client's existing read timeout.
	if r.doh && len(bootstrap(c.host, time.Now())) > 1 {
		return true
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if e := r.cache[c.host]; e != nil {
		for a := range e.results {
			if a != c.addr {
				return true
			}
		}
	}
	return false
}

// When a server accepts TCP and closes without replying, retire its
// address for future connections. This also helps Git without retrying
// anything on its CONNECT stream. Do not count idle sockets or local closes.
func (c *meteredConn) retireSilent() {
	c.traffic.mu.Lock()
	failed := c.intervals[download].start.IsZero() && !c.intervals[upload].start.IsZero()
	c.traffic.mu.Unlock()
	if failed {
		c.retire()
	}
}

func (c *meteredConn) retire() {
	if c.retired.Swap(true) {
		return
	}
	r := c.owner
	r.mu.Lock()
	defer r.mu.Unlock()
	r.recordOutcomeLocked(c.host, c.addr, false)
	if e := r.cache[c.host]; e != nil {
		delete(e.results, c.addr)
	}
}

func (c *meteredConn) RetryHello(ctx context.Context) (net.Conn, error) {
	if ctx.Err() != nil || !c.CanRetryHello() || !c.silent() || c.retried.Swap(true) {
		return nil, errors.New("无法重试当前握手")
	}
	r := c.owner
	if current, _ := c.manager.Snapshot(); current != r {
		return nil, context.Canceled
	}
	c.retire()
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	conn, err := r.dialDirectExcept(ctx, c.host, c.addr)
	if err != nil {
		return nil, err
	}
	if current, _ := c.manager.Snapshot(); current != r || r.lifetime.Err() != nil || ctx.Err() != nil {
		conn.Close()
		return nil, context.Canceled
	}
	// A replacement cannot request another replacement.
	return r.track(c.host, conn), nil
}
