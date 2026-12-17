// SPDX-License-Identifier: GPL-3.0-only

// Package webrelay forwards end-to-end GitHub TLS sessions from per-host
// Windows loopback addresses to previously verified GitHub HTTPS endpoints.
package webrelay

import (
	"context"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"net/netip"
	"slices"
	"sync"
	"sync/atomic"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

const (
	maxPeers    = 3
	maxSessions = 64
	// A preferred peer is the one with the best recent transfer rate, not
	// the quickest handshake. It gets a head start long enough to finish a
	// normal TCP+TLS ServerHello before a faster-handshaking backup can
	// win; on campus links the two can differ by 300-700 ms.
	webLead  = 500 * time.Millisecond
	peerLead = 400 * time.Millisecond
	thirdGap = 350 * time.Millisecond
)

func thirdDelay(host string) time.Duration {
	if host == "github.com" {
		return webLead + thirdGap
	}
	return peerLead + thirdGap
}

type bindFunc func(context.Context, netip.Addr) (net.Listener, error)

type dialFunc func(context.Context, string, string) (net.Conn, error)

type Server struct {
	cancel  context.CancelFunc
	done    chan struct{}
	count   atomic.Uint64
	observe atomic.Pointer[trafficObserver]
	hits    map[string]*atomic.Uint64 // immutable keys, populated before serving
	pick    func(string) []netip.Addr
	report  func(string, netip.Addr, time.Duration, bool)
}

// Start accepts only the caller's fresh, HTTPS-verified github.com addresses
// in preference order. There is no DNS, proxy or alternate port fallback.
func Start(ctx context.Context, ips []netip.Addr) (*Server, error) {
	d := &net.Dialer{Timeout: 5 * time.Second}
	return start(ctx, ips, listen, d.DialContext)
}

// StartPool binds a distinct loopback IP per allowed hostname. Sharing
// one IP can allow browsers to coalesce requests on an HTTP/2 session
// whose certificate spans several domains but whose upstream serves just
// one. We cannot read or change encrypted request authorities. pick must
// return a snapshot of addresses authenticated on the active route for the
// exact SNI supplied. An empty selection closes the connection. Both
// callbacks run concurrently across sessions and must return promptly.
// report records failed attempts and the one winning ServerHello. Races
// cancelled by that winner or by shutdown do not penalize losing peers.
func StartPool(ctx context.Context, pick func(string) []netip.Addr, report func(string, netip.Addr, time.Duration, bool)) (*Server, error) {
	// Each dial has a deadline selected for the requested SNI below.
	// A fixed socket timeout here would cap the longer github.com retry.
	d := &net.Dialer{}
	return startPool(ctx, pick, report, listen, d.DialContext)
}

func startPool(ctx context.Context, pick func(string) []netip.Addr, report func(string, netip.Addr, time.Duration, bool), bind bindFunc, dial dialFunc) (*Server, error) {
	if pick == nil {
		return nil, errors.New("缺少 GitHub 候选地址来源")
	}
	return (&Server{pick: pick, report: report}).open(ctx, nil, bind, dial)
}

// Copy at most three distinct addresses. A name, port, local or reserved
// address from a bad callback can never become a dial target.
func candidates(ips []netip.Addr) []netip.Addr {
	peers := make([]netip.Addr, 0, maxPeers)
	for _, ip := range ips {
		if !resolve.Public(ip) {
			return nil
		}
		ip = ip.Unmap()
		if len(peers) < maxPeers && !slices.Contains(peers, ip) {
			peers = append(peers, ip)
		}
	}
	return peers
}

func start(parent context.Context, ips []netip.Addr, bind bindFunc, dial dialFunc) (*Server, error) {
	if err := parent.Err(); err != nil {
		return nil, err
	}
	peers := candidates(ips)
	if len(peers) == 0 {
		return nil, errors.New("缺少已验证的 GitHub 地址")
	}
	return (&Server{}).open(parent, peers, bind, dial)
}

func (s *Server) open(parent context.Context, peers []netip.Addr, bind bindFunc, dial dialFunc) (*Server, error) {
	names := []string{"github.com"}
	if s.pick != nil {
		names = tunnel.Hosts()
	}
	// Acquire the entire set before accepting any traffic. On one failed
	// bind, leave no listeners behind when the caller falls back to direct.
	listeners := make(map[string]net.Listener, len(names))
	s.hits = make(map[string]*atomic.Uint64, len(names))
	failure := func(err error) (*Server, error) {
		for _, l := range listeners {
			l.Close()
		}
		return nil, err
	}
	for _, name := range names {
		if err := parent.Err(); err != nil {
			return failure(err)
		}
		addr := hostfile.RelayAddr(name)
		if !addr.Is4() || !addr.IsLoopback() {
			return failure(errors.New("无效的本机接力地址"))
		}
		l, err := bind(parent, addr)
		if err != nil {
			return failure(err)
		}
		listeners[name] = l
		s.hits[name] = new(atomic.Uint64)
	}
	if err := parent.Err(); err != nil {
		return failure(err)
	}
	ctx, cancel := context.WithCancel(parent)
	s.cancel, s.done = cancel, make(chan struct{})
	// All domains share the session budget, not 64 sessions per listener.
	slots := make(chan struct{}, maxSessions)
	var wg sync.WaitGroup
	wg.Add(len(listeners))
	for name, l := range listeners {
		go func() {
			defer wg.Done()
			s.serve(ctx, l, name, slots, peers, dial)
		}()
	}
	go func() { wg.Wait(); close(s.done) }()
	return s, nil
}

// Close stops accepting connections, interrupts both sides of every session
// and waits for all in-flight handshakes to release their sockets.
func (s *Server) Close() {
	s.cancel()
	<-s.done
}

// Count counts sessions with an upstream ServerHello, not completed requests.
func (s *Server) Count() uint64 { return s.count.Load() }

// CountHost counts winning upstream ServerHello responses for one exact
// hostname. Neither counter implies a completed TLS or HTTP exchange.
func (s *Server) CountHost(host string) uint64 {
	if count := s.hits[host]; count != nil {
		return count.Load()
	}
	return 0
}

func (s *Server) serve(ctx context.Context, l net.Listener, expected string, slots chan struct{}, peers []netip.Addr, dial dialFunc) {
	var wg sync.WaitGroup
	defer wg.Wait()
	stop := context.AfterFunc(ctx, func() { l.Close() })
	defer stop()
	defer l.Close()
	defer s.cancel()
	local := hostfile.RelayAddr(expected)
	for ctx.Err() == nil {
		c, err := l.Accept()
		if err != nil {
			if errors.Is(err, net.ErrClosed) {
				return
			}
			// An aborted incoming TCP connection need not end the listener.
			select {
			case <-ctx.Done():
				return
			case <-time.After(100 * time.Millisecond):
				continue
			}
		}
		peer, ok := c.RemoteAddr().(*net.TCPAddr)
		dst, tcp := c.LocalAddr().(*net.TCPAddr)
		if !ok || !peer.IP.IsLoopback() || !tcp || dst.AddrPort().Addr().Unmap() != local {
			c.Close()
			continue
		}
		select {
		case slots <- struct{}{}:
			wg.Add(1)
			go func() {
				defer wg.Done()
				defer func() { <-slots }()
				s.session(ctx, c, expected, peers, dial)
			}()
		default:
			c.Close()
		}
	}
}

func (s *Server) session(ctx context.Context, client net.Conn, expected string, peers []netip.Addr, dial dialFunc) {
	defer client.Close()
	stop := context.AfterFunc(ctx, func() { client.Close() })
	defer stop()
	if client.SetReadDeadline(time.Now().Add(5*time.Second)) != nil {
		return
	}
	host, hello, repeatable := tunnel.ReadGitHubHello(client)
	hits := s.hits[host]
	if host != expected || hits == nil || len(hello) == 0 || ctx.Err() != nil {
		return
	}
	if s.pick != nil {
		peers = candidates(s.pick(host))
		if len(peers) == 0 || ctx.Err() != nil {
			return
		}
	}
	if !repeatable {
		peers = peers[:1]
	}
	// Finish choosing exactly one server before reading another client byte.
	winner := s.race(ctx, host, peers, hello, dial)
	if winner.conn == nil {
		return
	}
	defer winner.conn.Close()
	stopPeer := context.AfterFunc(ctx, func() { winner.conn.Close() })
	defer stopPeer()
	s.count.Add(1)
	hits.Add(1)
	if client.SetWriteDeadline(time.Now().Add(5*time.Second)) != nil {
		return
	}
	if n, err := client.Write(winner.prefix[:]); err != nil || n != len(winner.prefix) || client.SetDeadline(time.Time{}) != nil {
		return
	}
	done := make(chan struct{})
	go func() {
		forward(winner.conn, client)
		close(done)
	}()
	s.download(host, winner.peerIP, client, winner.conn)
	<-done
}

// Preserve a response after a TCP half-close. Bound abandoned half-open
// sessions without imposing a total time limit on long downloads.
func forward(dst, src net.Conn) {
	_, err := io.Copy(dst, src)
	cw, ok := dst.(interface{ CloseWrite() error })
	if err != nil || !ok || cw.CloseWrite() != nil {
		dst.Close()
		src.Close()
		return
	}
	until := time.Now().Add(2 * time.Minute)
	dst.SetReadDeadline(until)
	src.SetWriteDeadline(until)
}

type response struct {
	peerIP netip.Addr
	conn   net.Conn
	prefix [6]byte // TLS record header and first handshake type
}

type outcome struct {
	response
	ip      netip.Addr
	elapsed time.Duration
}

type handshakeLimits struct {
	tcp, serverHello, total time.Duration
}

func (s *Server) limits(host string) handshakeLimits {
	if s.pick == nil {
		// The original fixed-address mode has its own dialer timeout.
		return handshakeLimits{total: 9 * time.Second}
	}
	if host == "github.com" {
		// Allow a delayed TCP retransmission on the web and Git route.
		// The total also accommodates the staggered third connection.
		return handshakeLimits{tcp: 8 * time.Second, serverHello: 5 * time.Second, total: 14 * time.Second}
	}
	return handshakeLimits{tcp: 2 * time.Second, serverHello: 3 * time.Second, total: 9 * time.Second}
}

func (s *Server) race(parent context.Context, host string, peers []netip.Addr, hello []byte, dial dialFunc) response {
	limits := s.limits(host)
	ctx, cancel := context.WithTimeout(parent, limits.total)
	defer cancel()
	done := make(chan outcome, len(peers))
	active := 0
	launch := func(ip netip.Addr) {
		active++
		go func() {
			start := time.Now()
			target := netip.AddrPortFrom(ip, 443).String()
			v := try(ctx, target, hello, dial, limits)
			done <- outcome{v, ip, time.Since(start)}
		}()
	}
	// Prefer the highest-ranked endpoint over a faster handshake on a
	// slower transfer path. Every host gives its first choice a head
	// start; the third attempt follows a fixed gap after the second.
	// An early failure advances the next dial immediately.
	var second, third <-chan time.Time
	lead := peerLead
	if host == "github.com" {
		lead = webLead
	}
	launch(peers[0])
	if len(peers) > 1 {
		if s.pick != nil {
			timer := time.NewTimer(lead)
			defer timer.Stop()
			second = timer.C
		} else {
			launch(peers[1])
		}
	}
	if len(peers) == maxPeers {
		if s.pick != nil {
			timer := time.NewTimer(thirdDelay(host))
			defer timer.Stop()
			third = timer.C
		} else {
			launch(peers[2])
		}
	}
	advance := func() {
		if ctx.Err() != nil {
			second, third = nil, nil
			return
		}
		if second != nil {
			second = nil
			launch(peers[1])
		} else if third != nil {
			third = nil
			launch(peers[2])
		}
	}
	var winner response
	for active > 0 {
		select {
		case <-second:
			advance()
		case <-third:
			if second != nil {
				advance()
			}
			advance()
		case v := <-done:
			active--
			if ctx.Err() != nil {
				if v.conn != nil {
					v.conn.Close()
				}
				continue
			}
			if v.conn != nil {
				winner = v.response
				winner.peerIP = v.ip
				cancel() // The winner has already detached its cancellation hook.
				second, third = nil, nil
			} else {
				advance()
			}
			if s.report != nil && parent.Err() == nil {
				s.report(host, v.ip, v.elapsed, v.conn != nil)
			}
		}
	}
	if parent.Err() != nil && winner.conn != nil {
		winner.conn.Close()
		return response{}
	}
	return winner
}

func try(ctx context.Context, peer string, hello []byte, dial dialFunc, limits handshakeLimits) response {
	dialCtx := ctx
	if limits.tcp > 0 {
		var cancel context.CancelFunc
		dialCtx, cancel = context.WithTimeout(ctx, limits.tcp)
		defer cancel()
	}
	conn, err := dial(dialCtx, "tcp", peer)
	if err != nil {
		return response{}
	}
	stop := context.AfterFunc(ctx, func() { conn.Close() })
	defer stop()
	deadline, _ := ctx.Deadline()
	if limits.serverHello > 0 {
		if limit := time.Now().Add(limits.serverHello); limit.Before(deadline) {
			deadline = limit
		}
	}
	if ctx.Err() != nil || conn.SetDeadline(deadline) != nil {
		conn.Close()
		return response{}
	}
	if n, err := conn.Write(hello); err != nil || n != len(hello) {
		conn.Close()
		return response{}
	}
	v := response{conn: conn}
	p := v.prefix[:]
	// Neither an alert nor a plaintext response can win. The client still
	// performs the entire TLS handshake and certificate validation itself.
	_, err = io.ReadFull(conn, p)
	size := binary.BigEndian.Uint16(p[3:5])
	if err != nil || p[0] != 22 || p[1] != 3 || p[2] < 1 || p[2] > 3 || size == 0 || size > 1<<14 || p[5] != 2 ||
		!stop() || conn.SetDeadline(time.Time{}) != nil {
		conn.Close()
		return response{}
	}
	return v
}
