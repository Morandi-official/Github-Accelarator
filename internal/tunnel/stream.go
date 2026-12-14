package tunnel

import (
	"bytes"
	"context"
	"crypto/tls"
	"errors"
	"io"
	"net"
	"net/netip"
	"strings"
	"sync/atomic"
	"time"
)

// WithTLS shares a loopback listener between HTTP (including CONNECT) and
// Chromium's direct, resolver-mapped TLS streams. Only HTTP reaches Accept.
// Close the returned listener to cancel outstanding classification and relays.
func WithTLS(l net.Listener, dial func(context.Context, string) (net.Conn, error)) net.Listener {
	ctx, cancel := context.WithCancel(context.Background())
	s := &streamListener{Listener: l, ctx: ctx, cancel: cancel, dial: dial, ready: make(chan accepted)}
	go s.run()
	return s
}

type accepted struct {
	conn net.Conn
	err  error
}

type streamListener struct {
	net.Listener
	ctx    context.Context
	cancel context.CancelFunc
	dial   func(context.Context, string) (net.Conn, error)
	ready  chan accepted
}

func (s *streamListener) Accept() (net.Conn, error) {
	select {
	case a := <-s.ready:
		return a.conn, a.err
	case <-s.ctx.Done():
		return nil, net.ErrClosed
	}
}

func (s *streamListener) Close() error {
	s.cancel()
	return s.Listener.Close()
}

func (s *streamListener) run() {
	// A silent first connection must not block subsequent browser requests.
	// Bound the combined number of pending handshakes and live TLS relays.
	slots := make(chan struct{}, 256)
	for {
		c, err := s.Listener.Accept()
		if err != nil {
			if errors.Is(err, net.ErrClosed) {
				s.cancel()
				return
			}
			select {
			case s.ready <- accepted{err: err}:
				continue
			case <-s.ctx.Done():
				return
			}
		}
		peer, err := netip.ParseAddrPort(c.RemoteAddr().String())
		if err != nil || !peer.Addr().IsLoopback() {
			c.Close()
			continue
		}
		select {
		case slots <- struct{}{}:
			go func() {
				defer func() { <-slots }()
				s.classify(c)
			}()
		default:
			c.Close()
		}
	}
}

func (s *streamListener) classify(client net.Conn) {
	stop := context.AfterFunc(s.ctx, func() { client.Close() })
	defer stop()
	client.SetReadDeadline(time.Now().Add(5 * time.Second))
	var first [1]byte
	if _, err := io.ReadFull(client, first[:]); err != nil {
		client.Close()
		return
	}
	prefixed := &firstByteConn{Conn: client, first: first[0]}
	if first[0] != 0x16 { // TLS handshake record
		client.SetReadDeadline(time.Time{})
		if stop() {
			select {
			case s.ready <- accepted{conn: prefixed}:
				return // http.Server now owns this connection.
			case <-s.ctx.Done():
			}
		}
		client.Close()
		return
	}
	defer client.Close()
	host, hello := clientHello(prefixed)
	if !Allowed(host) {
		return
	}
	client.SetReadDeadline(time.Time{})
	ctx, cancel := context.WithTimeout(s.ctx, 30*time.Second)
	dialCtx, stopDial := context.WithTimeout(ctx, 25*time.Second)
	upstream, err := s.dial(dialCtx, host)
	stopDial()
	if err == nil {
		upstream, err = startMapped(ctx, upstream, host, hello, 4*time.Second)
	}
	cancel()
	if err != nil {
		return
	}
	defer upstream.Close()
	stopUpstream := context.AfterFunc(s.ctx, func() { upstream.Close() })
	defer stopUpstream()
	done := make(chan struct{})
	go func() {
		copyStream(upstream, client)
		close(done)
	}()
	copyStream(client, upstream)
	<-done
}

// firstByteConn restores the classification byte for HTTP or the TLS parser.
type firstByteConn struct {
	net.Conn
	first byte
	used  atomic.Bool
}

func (c *firstByteConn) Read(p []byte) (int, error) {
	if len(p) > 0 && !c.used.Swap(true) {
		p[0] = c.first
		return 1, nil
	}
	return c.Conn.Read(p)
}

func (c *firstByteConn) CloseWrite() error {
	if cw, ok := c.Conn.(interface{ CloseWrite() error }); ok {
		return cw.CloseWrite()
	}
	return c.Close()
}

// The TLS parser sees a read-only, capped stream. Its alerts are discarded.
// No certificate or private key is configured. Replay every byte it consumed,
// including any bytes read ahead beyond the end of the ClientHello.
type helloInput struct {
	net.Conn
	r io.Reader
}

func (c *helloInput) Read(p []byte) (int, error)  { return c.r.Read(p) }
func (c *helloInput) Write(p []byte) (int, error) { return len(p), nil }

func clientHello(c net.Conn) (string, []byte) {
	var saved bytes.Buffer
	in := &helloInput{Conn: c, r: io.TeeReader(io.LimitReader(c, 64<<10), &saved)}
	var host string
	parsed := errors.New("ClientHello received")
	parser := tls.Server(in, &tls.Config{
		GetConfigForClient: func(info *tls.ClientHelloInfo) (*tls.Config, error) {
			host = strings.ToLower(info.ServerName)
			return nil, parsed
		},
	})
	if err := parser.Handshake(); !errors.Is(err, parsed) {
		return "", nil
	}
	return host, saved.Bytes()
}
