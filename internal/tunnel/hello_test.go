package tunnel

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"testing"
	"time"
)

type retrySocket struct {
	net.Conn
	deadline time.Time
	disabled bool
	retry    func(context.Context) (net.Conn, error)
}

func (s *retrySocket) SetReadDeadline(t time.Time) error {
	s.deadline = t
	return s.Conn.SetReadDeadline(t)
}
func (s *retrySocket) SetDeadline(t time.Time) error {
	s.deadline = t
	return s.Conn.SetDeadline(t)
}
func (s *retrySocket) CanRetryHello() bool                              { return !s.disabled }
func (s *retrySocket) RetryHello(ctx context.Context) (net.Conn, error) { return s.retry(ctx) }

func browserHello(t *testing.T) []byte {
	t.Helper()
	a, b := net.Pipe()
	defer a.Close()
	defer b.Close()
	a.SetDeadline(time.Now().Add(3 * time.Second))
	b.SetDeadline(time.Now().Add(3 * time.Second))
	go tls.Client(a, &tls.Config{ServerName: "github.com"}).Handshake()
	host, hello := clientHello(b)
	if host != "github.com" || !bareHello(hello) {
		t.Fatalf("unexpected TLS ClientHello %q (%d bytes)", host, len(hello))
	}
	return hello
}

func withEarlyData(hello []byte) []byte {
	// Add the zero-length early_data extension, updating all vector lengths.
	b := append(bytes.Clone(hello), 0, 42, 0, 0)
	pos := 44 + int(b[43])
	pos += 2 + int(binary.BigEndian.Uint16(b[pos:]))
	pos += 1 + int(b[pos])
	for _, at := range []int{3, 7, pos} {
		binary.BigEndian.PutUint16(b[at:], binary.BigEndian.Uint16(b[at:])+4)
	}
	return b
}

func TestMappedNoRetryForOtherHostsProxiesOrReadAhead(t *testing.T) {
	hello := browserHello(t)
	extra := []byte{23, 3, 3, 0, 3, 1, 2, 3}
	// Even a length-adjusted trailing record is not part of the ClientHello.
	longer := append(bytes.Clone(hello), extra...)
	binary.BigEndian.PutUint16(longer[3:], uint16(len(longer)-5))
	for _, tc := range []struct {
		name, host string
		data       []byte
		disabled   bool
	}{
		{"other", "raw.githubusercontent.com", hello, false},
		{"proxy", "github.com", hello, true},
		{"coalesced", "github.com", append(bytes.Clone(hello), extra...), false},
		{"trailing", "github.com", longer, false},
		{"earlyData", "github.com", withEarlyData(hello), false},
		{"fragment", "github.com", hello[:len(hello)-1], false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, b := net.Pipe()
			defer b.Close()
			got := make([]byte, len(tc.data))
			read := make(chan error, 1)
			go func() {
				_, err := io.ReadFull(b, got)
				read <- err
			}()
			src := &retrySocket{Conn: a, disabled: tc.disabled, retry: func(context.Context) (net.Conn, error) {
				return nil, errors.New("unexpected retry")
			}}
			ctx, cancel := context.WithTimeout(context.Background(), time.Second)
			defer cancel()
			// The original relay is returned immediately, with no first-byte wait.
			conn, err := startMapped(ctx, src, tc.host, tc.data, time.Millisecond)
			if err != nil {
				t.Fatal(err)
			}
			defer conn.Close()
			if err := <-read; err != nil || !bytes.Equal(got, tc.data) || conn != src {
				t.Fatal("original stream modified", err)
			}
		})
	}
}

func TestMappedCommitsOnAnyServerByte(t *testing.T) {
	hello := browserHello(t)
	for _, reply := range [][]byte{{21, 3, 3, 0, 2, 2, 40}, {22, 3, 3, 0, 1, 2}} {
		a, b := net.Pipe()
		defer b.Close()
		next := make(chan struct{})
		go func() {
			io.CopyN(io.Discard, b, int64(len(hello)))
			b.Write(reply[:1])
			<-next
			b.Write(reply[1:])
		}()
		src := &retrySocket{Conn: a, retry: func(context.Context) (net.Conn, error) {
			return nil, errors.New("retried after a server response")
		}}
		ctx, cancel := context.WithTimeout(context.Background(), time.Second)
		conn, err := startMapped(ctx, src, "api.github.com", hello, time.Second)
		cancel()
		close(next)
		if !src.deadline.IsZero() {
			t.Fatal("first-byte deadline leaked into the normal relay")
		}
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		got := make([]byte, len(reply))
		if _, err := io.ReadFull(conn, got); err != nil || !bytes.Equal(got, reply) {
			t.Fatalf("reply %x, err %v", got, err)
		}
	}
}

func TestMappedBoundsRetryAndCancellation(t *testing.T) {
	hello := browserHello(t)
	for _, name := range []string{"oneBackup", "timeout", "canceled", "budget"} {
		t.Run(name, func(t *testing.T) {
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			if name == "budget" {
				var stop context.CancelFunc
				ctx, stop = context.WithTimeout(ctx, 250*time.Millisecond)
				defer stop()
			}
			a, b := net.Pipe()
			defer b.Close()
			go func() {
				io.CopyN(io.Discard, b, int64(len(hello)))
				switch name {
				case "canceled":
					cancel()
				case "timeout": // silent primary
				default:
					b.Close()
				}
			}()
			retries := 0
			var attempt func(context.Context) (net.Conn, error)
			attempt = func(ctx context.Context) (net.Conn, error) {
				retries++
				if retries > 1 {
					t.Fatal("second retry")
				}
				if name == "budget" {
					if _, ok := ctx.Deadline(); !ok {
						t.Fatal("lost deadline")
					}
					<-ctx.Done()
					return nil, ctx.Err()
				}
				c, d := net.Pipe()
				go func() {
					io.CopyN(io.Discard, d, int64(len(hello)))
					d.Close()
				}()
				return &retrySocket{Conn: c, retry: attempt}, nil
			}
			wait := time.Second
			if name == "timeout" {
				wait = 15 * time.Millisecond
			}
			_, err := startMapped(ctx, &retrySocket{Conn: a, retry: attempt}, "github.com", hello, wait)
			if err == nil || name == "canceled" && retries != 0 || name != "canceled" && retries != 1 ||
				name == "budget" && !errors.Is(err, context.DeadlineExceeded) {
				t.Fatalf("retries %d, err %v", retries, err)
			}
		})
	}
}

func TestMappedPartialWriteNeverRetries(t *testing.T) {
	hello := browserHello(t)
	a, b := net.Pipe()
	defer b.Close()
	go func() {
		io.CopyN(io.Discard, b, 9)
		b.Close()
	}()
	src := &retrySocket{Conn: a, retry: func(context.Context) (net.Conn, error) {
		t.Fatal("retried a partial write")
		return nil, nil
	}}
	if _, err := startMapped(context.Background(), src, "github.com", hello, time.Second); err == nil {
		t.Fatal("partial write succeeded")
	}
}
