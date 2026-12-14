package route

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
)

// All callers that exhausted the same entry share the next selection. A
// concurrent diagnostic or another caller may already have replaced it.
func (r *Router) selection(host string, exhausted *entry) *entry {
	r.mu.Lock()
	defer r.mu.Unlock()
	e := r.cache[host]
	if e == nil || time.Now().After(e.expires) || (e == exhausted && e.err == nil) {
		e = &entry{
			ready: make(chan struct{}), finished: make(chan struct{}), updated: make(chan struct{}),
			expires: time.Now().Add(3 * time.Minute), results: make(map[netip.AddrPort]rank.Result),
		}
		r.cache[host] = e
		go r.measure(host, e, exhausted != nil)
	}
	return e
}

func (r *Router) dialDirect(ctx context.Context, host string) (net.Conn, error) {
	return r.dialDirectExcept(ctx, host, netip.AddrPort{})
}

func (r *Router) dialDirectExcept(ctx context.Context, host string, exclude netip.AddrPort) (net.Conn, error) {
	ctx, cancel := context.WithTimeout(ctx, 24*time.Second)
	defer cancel()
	stop := context.AfterFunc(r.lifetime, cancel)
	defer stop()
	kind := purpose(ctx, host)
	var exhausted *entry
	for {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		if err := r.lifetime.Err(); err != nil {
			return nil, err
		}
		e := r.selection(host, exhausted)
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-e.ready:
		}
		r.mu.Lock()
		err := e.err
		r.mu.Unlock()
		if err != nil {
			return nil, err
		}
		if kind != browsing || (coreHost(host) && r.doh) {
			r.prepareBulk(ctx, host, e)
		}
		c, err := r.connectVerified(ctx, host, kind, e, exclude)
		if err == nil || ctx.Err() != nil {
			return c, err
		}
		r.mu.Lock()
		empty := len(e.results) == 0
		if empty && exhausted != nil && r.cache[host] == e {
			// Don't start another burst of lookups on a failing network.
			e.err = err
			e.expires = time.Now().Add(3 * time.Second)
		}
		r.mu.Unlock()
		if !empty || exhausted != nil {
			return nil, err
		}
		exhausted = e // refresh at most once within the original deadline
	}
}

// Snapshot candidates and the notification channel under the same lock so a
// newly available endpoint cannot be missed between checking and waiting.
func (r *Router) nextVerified(host string, kind transfer, e *entry, tried map[netip.AddrPort]bool) (netip.AddrPort, <-chan struct{}) {
	r.mu.Lock()
	var rows, deferred []rank.Result
	now := time.Now()
	for addr, row := range e.results {
		if tried[addr] {
			continue
		}
		if now.Before(r.failures[host][addr]) {
			deferred = append(deferred, row)
		} else {
			rows = append(rows, row)
		}
	}
	updated := e.updated
	r.mu.Unlock()
	if len(rows) == 0 {
		rows = deferred
	}
	if best := rank.Top(rows); len(best) > 0 {
		return r.traffic.choose(host, kind, best, time.Now()), nil
	}
	return netip.AddrPort{}, updated
}

type tcpResult struct {
	addr netip.AddrPort
	conn net.Conn
	err  error
}

// No application bytes are sent until the winning socket is returned. Using
// an unbuffered result channel gives a late successful dial sole ownership of
// its socket when the caller has already left.
func (r *Router) tryTCP(ctx context.Context, target netip.AddrPort, replies chan<- tcpResult) {
	conn, err := r.connect(ctx, "tcp", target.String())
	select {
	case replies <- tcpResult{target, conn, err}:
	case <-ctx.Done():
		if conn != nil {
			conn.Close()
		}
	}
}

func (r *Router) connectVerified(ctx context.Context, host string, kind transfer, e *entry, exclude netip.AddrPort) (net.Conn, error) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	replies := make(chan tcpResult)
	tried := map[netip.AddrPort]bool{}
	if exclude.IsValid() {
		tried[exclude] = true
	}
	var stagger <-chan time.Time
	active := 0
	for {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		var updated <-chan struct{}
		if active < 2 && len(tried) < 4 && stagger == nil {
			target, notify := r.nextVerified(host, kind, e, tried)
			if target.IsValid() {
				tried[target] = true
				active++
				if active == 1 {
					stagger = time.After(350 * time.Millisecond)
				}
				go r.tryTCP(ctx, target, replies)
			} else {
				updated = notify
			}
		}
		if active == 0 && updated == nil {
			return nil, errors.New("已验证地址的 TCP 连接失败")
		}
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-updated:
		case <-stagger:
			stagger = nil
		case reply := <-replies:
			if reply.err == nil && ctx.Err() == nil {
				return reply.conn, nil
			}
			if reply.conn != nil {
				reply.conn.Close()
			}
			if err := ctx.Err(); err != nil {
				return nil, err
			}
			r.mu.Lock()
			delete(e.results, reply.addr)
			r.recordOutcomeLocked(host, reply.addr, false)
			r.mu.Unlock()
			active--
			stagger = nil
		}
	}
}

// A successful dashboard check often seeds just one address. Discover
// additional candidates once on demand without delaying the first transfer.
func (r *Router) prepareBulk(ctx context.Context, host string, e *entry) {
	r.mu.Lock()
	if e.fromCheck && len(e.results) == 1 {
		e.fromCheck = false
		e.updated = make(chan struct{})
		for addr := range e.results {
			go r.discoverMore(host, e, addr.Addr())
		}
	}
	var more <-chan struct{}
	if e.bulkStarted && len(e.results) == 1 {
		more = e.updated
	}
	e.bulkStarted = true
	r.mu.Unlock()
	if more != nil {
		select {
		case <-ctx.Done():
		case <-more:
		case <-time.After(200 * time.Millisecond):
		}
	}
}

func (r *Router) discoverMore(host string, e *entry, existing netip.Addr) {
	defer r.finishDiscovery(e)
	ctx, cancel := context.WithTimeout(r.lifetime, 6*time.Second)
	defer cancel()
	ips, _ := r.lookup(ctx, host, r.doh)
	var extra []netip.Addr
	for _, ip := range candidates(ips, r.backups(host, candidates(ips, []netip.Addr{existing}), 2)) {
		if ip != existing {
			extra = append(extra, ip)
		}
		if len(extra) == 4 {
			break
		}
	}
	m := measurements{byAddress: make(map[netip.AddrPort]sample), failed: make(map[string]int), verified: true}
	r.batch(ctx, host, e, &m, extra, 3500*time.Millisecond)
}
