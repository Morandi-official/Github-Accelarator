package route

import (
	"context"
	"crypto/tls"
	"errors"
	"io"
	"net"
	"time"
)

// DialHTTPS is used only for our own explicitly requested downloads, never
// for a browser or Git tunnel. http.Transport cannot send an HTTP request
// before this returns a live, authenticated TLS session for the same host.
func DialHTTPS(ctx context.Context, host string, dial func(context.Context, string) (net.Conn, error)) (net.Conn, error) {
	raw, err := dial(ctx, host)
	if err != nil {
		return nil, err
	}
	return handshakeDownload(ctx, raw, &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12})
}

func handshakeDownload(ctx context.Context, raw net.Conn, cfg *tls.Config) (net.Conn, error) {
	for i := 0; ; i++ {
		mc, ok := raw.(*meteredConn)
		eligible := i == 0 && ok && mc.host == cfg.ServerName && mc.CanRetryHello()
		budget := 12 * time.Second
		if eligible {
			budget = 6500 * time.Millisecond
		}
		attempt, cancel := context.WithTimeout(ctx, budget)
		secure := tls.Client(raw, cfg)
		err := secure.HandshakeContext(attempt)
		cancel()
		if err == nil {
			return secure, nil
		}
		raw.Close()
		var op *net.OpError
		networkFailure := errors.Is(err, context.DeadlineExceeded) || errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) || errors.As(err, &op)
		if !eligible || ctx.Err() != nil || !networkFailure || !mc.silent() {
			return nil, err
		}
		raw, err = mc.RetryHello(ctx)
		if err != nil {
			return nil, err
		}
	}
}

// A certificate error, TLS alert or even a partial server record is final.
func (c *meteredConn) silent() bool {
	c.traffic.mu.Lock()
	defer c.traffic.mu.Unlock()
	return c.intervals[download].start.IsZero()
}
