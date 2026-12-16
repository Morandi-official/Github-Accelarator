package tunnel

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"time"
)

// ReadWebHello accepts only github.com and preserves the exact client bytes.
func ReadWebHello(c net.Conn) (hello []byte, repeatable bool) {
	host, hello, repeatable := ReadGitHubHello(c)
	if host != "github.com" {
		return nil, false
	}
	return hello, repeatable
}

// ReadGitHubHello accepts exact names from the tunnel policy and returns
// canonical SNI with the original bytes. Normally the parser reads no more
// than the first record. Fragmentation, early data or read-ahead require
// single-use forwarding.
func ReadGitHubHello(c net.Conn) (string, []byte, bool) {
	var header [5]byte
	if _, err := io.ReadFull(c, header[:]); err != nil || header[0] != 22 || header[1] != 3 {
		return "", nil, false
	}
	size := binary.BigEndian.Uint16(header[3:])
	if size == 0 || size > 1<<14 {
		return "", nil, false
	}
	r := io.MultiReader(bytes.NewReader(header[:]), io.LimitReader(c, int64(size)), c)
	host, data := clientHello(&helloInput{Conn: c, r: r})
	if !Allowed(host) {
		return "", nil, false
	}
	return host, data, bareHello(data)
}

// Only the direct dialer can supply a different certificate-checked address
// for the same name on the same network. CONNECT never uses this interface.
type helloRetry interface {
	CanRetryHello() bool
	RetryHello(context.Context) (net.Conn, error)
}

// clientHello already validated the ClientHello and its SNI using crypto/tls.
// For a second attempt, also require one complete record containing exactly
// that handshake. Exclude TLS early_data (RFC 8446 section 4.2.10), even if
// the following application record hasn't arrived yet. The client stream is
// not read again until an upstream has replied. Any read-ahead, fragmentation,
// unsupported framing or ambiguity keeps the original single-attempt relay.
func bareHello(b []byte) bool {
	if len(b) < 44 || len(b) > 5+(1<<14) || b[0] != 22 || b[1] != 3 || (b[2] != 1 && b[2] != 3) ||
		int(binary.BigEndian.Uint16(b[3:5])) != len(b)-5 || b[5] != 1 || b[6] != 0 ||
		int(binary.BigEndian.Uint16(b[7:9])) != len(b)-9 || b[9] != 3 || b[10] != 3 {
		return false
	}
	// Skip legacy_version, random, session ID, cipher suites and compression.
	b = b[43:]
	id := int(b[0])
	if id > 32 || len(b) < 1+id+2 {
		return false
	}
	b = b[1+id:]
	suites := int(binary.BigEndian.Uint16(b))
	if suites == 0 || suites%2 != 0 || len(b) < 2+suites+1 {
		return false
	}
	b = b[2+suites:]
	compression := int(b[0])
	if compression == 0 || len(b) < 1+compression+2 {
		return false
	}
	b = b[1+compression:]
	if len(b) == 2 || int(binary.BigEndian.Uint16(b)) != len(b)-2 {
		return false
	}
	for b = b[2:]; len(b) != 0; {
		if len(b) < 4 || binary.BigEndian.Uint16(b) == 42 {
			return false
		}
		size := int(binary.BigEndian.Uint16(b[2:]))
		if size > len(b)-4 {
			return false
		}
		b = b[4+size:]
	}
	return true
}

// startMapped takes ownership of conn. At most one additional direct
// connection is permitted, within the same deadline as the original dial.
func startMapped(ctx context.Context, conn net.Conn, host string, hello []byte, wait time.Duration) (net.Conn, error) {
	alternative, ok := conn.(helloRetry)
	if (host != "github.com" && host != "api.github.com") || !ok || !alternative.CanRetryHello() || !bareHello(hello) {
		wait = 0
	}
	for attempt := 0; ; attempt++ {
		ready, silent, err := writeHello(ctx, conn, hello, wait)
		if err == nil {
			return ready, nil
		}
		conn.Close()
		if attempt != 0 || !silent || ctx.Err() != nil {
			return nil, err
		}
		conn, err = alternative.RetryHello(ctx)
		if err != nil {
			return nil, err
		}
		wait = 6500 * time.Millisecond
	}
}

// Read only one byte before committing. In particular, an alert or even a
// partial record selects this connection unconditionally. Restore that byte
// to the stream and remove the deadline before ordinary bidirectional relay.
func writeHello(ctx context.Context, conn net.Conn, hello []byte, wait time.Duration) (net.Conn, bool, error) {
	if err := ctx.Err(); err != nil {
		return nil, false, err
	}
	stop := context.AfterFunc(ctx, func() { conn.Close() })
	defer stop()
	if err := conn.SetWriteDeadline(time.Now().Add(5 * time.Second)); err != nil {
		return nil, false, err
	}
	if wait > 0 {
		if err := conn.SetReadDeadline(time.Now().Add(wait)); err != nil {
			return nil, false, err
		}
	}
	n, err := conn.Write(hello)
	if err != nil {
		return nil, false, err
	}
	if n != len(hello) {
		return nil, false, io.ErrShortWrite
	}
	if wait == 0 {
		return conn, false, conn.SetWriteDeadline(time.Time{})
	}
	var first [1]byte
	if _, err = io.ReadFull(conn, first[:]); err != nil {
		var op *net.OpError
		var ne net.Error
		silent := errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) ||
			(errors.As(err, &op) && op.Op == "read" && !errors.Is(err, net.ErrClosed)) ||
			(errors.As(err, &ne) && ne.Timeout())
		return nil, silent, err
	}
	if err = conn.SetDeadline(time.Time{}); err != nil {
		return nil, false, err
	}
	return &firstByteConn{Conn: conn, first: first[0]}, false, nil
}
