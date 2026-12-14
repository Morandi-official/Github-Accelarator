package upstream

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net"
	"strings"
	"testing"
	"time"
)

// Serve one local proxy handshake. No test depends on a real proxy or DNS.
func localProxy(t *testing.T, serve func(net.Conn)) int {
	t.Helper()
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	done := make(chan struct{})
	t.Cleanup(func() {
		l.Close()
		<-done
	})
	go func() {
		defer close(done)
		c, err := l.Accept()
		if err != nil {
			return
		}
		defer c.Close()
		c.SetDeadline(time.Now().Add(3 * time.Second))
		serve(c)
	}()
	return l.Addr().(*net.TCPAddr).Port
}

func expect(t *testing.T, c net.Conn, want string) {
	t.Helper()
	buf := make([]byte, len(want))
	if _, err := io.ReadFull(c, buf); err != nil || string(buf) != want {
		t.Errorf("read %q, want %q (err %v)", buf, want, err)
	}
}

const connect = "CONNECT github.com:443 HTTP/1.1\r\nHost: github.com:443\r\n\r\n"

func TestHTTPConnect(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 250*time.Millisecond)
	defer cancel()
	large := strings.Repeat("a", 32<<10)
	port := localProxy(t, func(c net.Conn) {
		expect(t, c, connect)
		io.WriteString(c, "HTTP/1.1 200 OK\r\nProxy-Agent: test\r\n\r\nearly")
		expect(t, c, "after deadline")
		io.WriteString(c, large)
	})
	c, err := Dial(ctx, "flclash", port, "GitHub.com")
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	expect(t, c, "early")
	// The handshake timeout must never become a deadline for a download.
	<-ctx.Done()
	if _, err := io.WriteString(c, "after deadline"); err != nil {
		t.Fatal(err)
	}
	expect(t, c, large)
}

func TestHTTPConnectRejection(t *testing.T) {
	for _, tc := range []struct{ reply, want string }{
		{"HTTP/1.1 407 secret\r\n\r\n", "407"},
		{"HTTP/1.1 503 secret\r\n\r\n", "503"},
		{"secret\r\n", "HTTP"},
		{"HTTP/1.1 200 OK\r\nX-Secret: " + strings.Repeat("a", 17<<10) + "\r\n\r\n", "16 KiB"},
	} {
		port := localProxy(t, func(c net.Conn) {
			expect(t, c, connect)
			io.WriteString(c, tc.reply)
		})
		c, err := Dial(context.Background(), "flclash", port, "github.com")
		if c != nil || err == nil || !strings.Contains(err.Error(), tc.want) ||
			strings.Contains(strings.ToLower(err.Error()), "secret") {
			t.Errorf("rejection should report only %q, got %v", tc.want, err)
		}
	}
}

func TestSOCKS5RemoteDNS(t *testing.T) {
	for _, addr := range [][]byte{
		{1, 127, 0, 0, 1},
		append([]byte{4}, net.IPv6loopback...),
		{3, 3, 'a', 'b', 'c'},
	} {
		port := localProxy(t, func(c net.Conn) {
			expect(t, c, "\x05\x01\x00")
			c.Write([]byte{5, 0})
			expect(t, c, "\x05\x01\x00\x03\x0agithub.com\x01\xbb")
			reply := append([]byte{5, 0, 0}, addr...)
			c.Write(append(reply, 0, 80, 'o', 'k'))
			expect(t, c, "reply")
		})
		c, err := Dial(context.Background(), "warp", port, "GitHub.com")
		if err != nil {
			t.Fatal(err)
		}
		expect(t, c, "ok")
		io.WriteString(c, "reply")
		c.Close()
	}
}

func TestSOCKS5Rejection(t *testing.T) {
	for _, reply := range [][]byte{
		{4, 0}, {5, 255}, {5, 2},
		{5, 0, 5, 5, 0, 1}, {5, 0, 5, 0, 0, 99}, {5, 0, 5, 0, 0, 3, 0},
		{5, 0, 5, 0, 0, 4, 1},
	} {
		port := localProxy(t, func(c net.Conn) {
			expect(t, c, "\x05\x01\x00")
			c.Write(reply[:2])
			if bytes.Equal(reply[:2], []byte{5, 0}) {
				expect(t, c, "\x05\x01\x00\x03\x0agithub.com\x01\xbb")
				c.Write(reply[2:])
			}
		})
		if c, err := Dial(context.Background(), "warp", port, "github.com"); c != nil || err == nil {
			t.Errorf("accepted invalid SOCKS5 reply %v", reply)
		}
	}
}

func TestCancellationAndDeadline(t *testing.T) {
	for _, early := range []bool{true, false} {
		ctx, cancel := context.WithTimeout(context.Background(), 250*time.Millisecond)
		port := localProxy(t, func(c net.Conn) {
			expect(t, c, connect)
			if early {
				cancel()
			}
			// The client must close the pending connection on cancellation.
			if _, err := c.Read(make([]byte, 1)); err != io.EOF {
				t.Errorf("expected EOF, got %v", err)
			}
		})
		c, err := Dial(ctx, "flclash", port, "github.com")
		cancel()
		want := context.DeadlineExceeded
		if early {
			want = context.Canceled
		}
		if c != nil || !errors.Is(err, want) {
			t.Errorf("expected %v, got %v", want, err)
		}
	}
}

func TestRejectInvalidArguments(t *testing.T) {
	port := localProxy(t, func(net.Conn) { t.Error("invalid input reached proxy") })
	for _, tc := range []struct {
		mode string
		port int
		host string
	}{
		{"direct", port, "github.com"}, {"warp", 0, "github.com"}, {"flclash", 65536, "github.com"},
		{"flclash", port, "github.com\r\nX: xyz"}, {"warp", port, "example.com"},
	} {
		if c, err := Dial(context.Background(), tc.mode, tc.port, tc.host); c != nil || err == nil {
			t.Errorf("accepted invalid input %+v", tc)
		}
	}
}
