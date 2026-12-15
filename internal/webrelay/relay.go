// SPDX-License-Identifier: GPL-3.0-only

// Package webrelay forwards end-to-end GitHub TLS sessions from a fixed
// Windows loopback address to previously verified GitHub HTTPS endpoints.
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
	address     = hostfile.RelayIP + ":443"
	maxPeers    = 3
	maxSessions = 64
)

type dialFunc func(context.Context, string, string) (net.Conn, error)

type Server struct {
	cancel context.CancelFunc
	done   chan struct{}
	count  atomic.Uint64
}

// Start accepts only the caller's fresh, HTTPS-verified github.com addresses
// in preference order. There is no DNS, proxy or alternate port fallback.
func Start(ctx context.Context, ips []netip.Addr) (*Server, error) {
	d := &net.Dialer{Timeout: 5 * time.Second}
	return start(ctx, ips, listen, d.DialContext)
}

func start(parent context.Context, ips []netip.Addr, bind func(context.Context) (net.Listener, error), dial dialFunc) (*Server, error) {
	if err := parent.Err(); err != nil {
		return nil, err
	}
	var peers []string
	for _, ip := range ips {
		if !resolve.Public(ip) {
			return nil, errors.New("GitHub 转发地址不适用")
		}
		target := netip.AddrPortFrom(ip.Unmap(), 443).String()
		if len(peers) < maxPeers && !slices.Contains(peers, target) {
			peers = append(peers, target)
		}
	}
	if len(peers) == 0 {
		return nil, errors.New("缺少已验证的 GitHub 地址")
	}
	l, err := bind(parent)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithCancel(parent)
	s := &Server{cancel: cancel, done: make(chan struct{})}
	go s.serve(ctx, l, peers, dial)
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

func (s *Server) serve(ctx context.Context, l net.Listener, peers []string, dial dialFunc) {
	var wg sync.WaitGroup
	defer close(s.done)
	defer wg.Wait()
	stop := context.AfterFunc(ctx, func() { l.Close() })
	defer stop()
	defer l.Close()
	defer s.cancel()
	slots := make(chan struct{}, maxSessions)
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
		if !ok || !peer.IP.IsLoopback() {
			c.Close()
			continue
		}
		select {
		case slots <- struct{}{}:
			wg.Add(1)
			go func() {
				defer wg.Done()
				defer func() { <-slots }()
				s.session(ctx, c, peers, dial)
			}()
		default:
			c.Close()
		}
	}
}

func (s *Server) session(ctx context.Context, client net.Conn, peers []string, dial dialFunc) {
	defer client.Close()
	stop := context.AfterFunc(ctx, func() { client.Close() })
	defer stop()
	if client.SetReadDeadline(time.Now().Add(5*time.Second)) != nil {
		return
	}
	hello, repeatable := tunnel.ReadWebHello(client)
	if len(hello) == 0 || ctx.Err() != nil {
		return
	}
	if !repeatable {
		peers = peers[:1]
	}
	// Finish choosing exactly one server before reading another client byte.
	winner := race(ctx, peers, hello, dial)
	if winner.conn == nil {
		return
	}
	defer winner.conn.Close()
	stopPeer := context.AfterFunc(ctx, func() { winner.conn.Close() })
	defer stopPeer()
	s.count.Add(1)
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
	forward(client, winner.conn)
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
	conn   net.Conn
	prefix [6]byte // TLS record header and first handshake type
}

func race(parent context.Context, peers []string, hello []byte, dial dialFunc) response {
	ctx, cancel := context.WithTimeout(parent, 9*time.Second)
	defer cancel()
	done := make(chan response, len(peers))
	for _, peer := range peers {
		go func() { done <- try(ctx, peer, hello, dial) }()
	}
	var winner response
	for range peers {
		v := <-done
		if v.conn == nil {
			continue
		}
		if winner.conn != nil || ctx.Err() != nil {
			v.conn.Close()
			continue
		}
		winner = v
		cancel() // The winner has already detached its cancellation hook.
	}
	return winner
}

func try(ctx context.Context, peer string, hello []byte, dial dialFunc) response {
	conn, err := dial(ctx, "tcp", peer)
	if err != nil {
		return response{}
	}
	stop := context.AfterFunc(ctx, func() { conn.Close() })
	defer stop()
	deadline, _ := ctx.Deadline()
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
