package route

import (
	"bytes"
	"context"
	"crypto/sha256"
	"io"
	"net"
	"net/netip"
	"os"
	"testing"
	"time"
)

func TestLocalThroughputChoice(t *testing.T) {
	if os.Getenv("GA_RATE_TEST") != "1" {
		t.Skip("set GA_RATE_TEST=1 to run the local throttled transfer test")
	}
	for _, kind := range []transfer{download, upload} {
		label := "GET"
		if kind == upload {
			label = "PUT"
		}
		t.Run(label, func(t *testing.T) {
			t.Parallel()
			lf, err := net.Listen("tcp4", "127.0.0.1:0")
			if err != nil {
				t.Fatal(err)
			}
			defer lf.Close()
			slow := netip.MustParseAddrPort("140.82.112.3:443")
			fast := netip.MustParseAddrPort("140.82.112.4:443")
			m := Manage("direct", 0, 0, false)
			defer m.Close()
			r, _ := m.Snapshot()
			e := verifiedEntry(slow, fast)
			row := e.results[fast]
			row.Delay = 120 * time.Millisecond
			e.results[fast] = row
			r.cache["github.com"] = e
			r.connect = func(ctx context.Context, _, target string) (net.Conn, error) {
				c, err := (&net.Dialer{}).DialContext(ctx, "tcp4", lf.Addr().String())
				if err != nil {
					return nil, err
				}
				c.(*net.TCPConn).SetWriteBuffer(32768)
				return endpointConn{c, netip.MustParseAddrPort(target)}, nil
			}
			payload := bytes.Repeat([]byte("abcde12345XYZ789"), 65536)
			hash := sha256.Sum256(payload)
			base := context.Background()
			active := WithBulk(base)
			if kind == upload {
				active = WithUpload(base)
			}
			run := func(mode string, ctx context.Context) netip.AddrPort {
				c, err := m.Dial(ctx, "github.com")
				if err != nil {
					t.Fatal(err)
				}
				defer c.Close()
				other, err := lf.Accept()
				if err != nil {
					t.Fatal(err)
				}
				defer other.Close()
				addr := c.(*meteredConn).addr
				other.(*net.TCPConn).SetReadBuffer(65536)
				c.SetDeadline(time.Now().Add(12 * time.Second))
				other.SetDeadline(time.Now().Add(12 * time.Second))
				pace := time.Second / 64
				if addr == slow {
					pace = time.Second / 16
				}
				const block = 32 << 10
				start := time.Now()
				done := make(chan error, 1)
				go func() {
					buff := make([]byte, block)
					for i := 0; i < len(payload); i += block {
						time.Sleep(time.Until(start.Add(pace * time.Duration(i/block+1))))
						var e error
						if kind == upload {
							_, e = io.ReadFull(other, buff)
						} else {
							_, e = other.Write(payload[i : i+block])
						}
						if e != nil {
							done <- e
							return
						}
						if kind == upload && !bytes.Equal(buff, payload[i:i+block]) {
							done <- io.ErrUnexpectedEOF
							return
						}
					}
					done <- nil
				}()
				if kind == upload {
					for i := 0; i < len(payload); i += block {
						if _, err := c.Write(payload[i : i+block]); err != nil {
							t.Fatal(err)
						}
					}
				} else {
					received := make([]byte, len(payload))
					if _, err := io.ReadFull(c, received); err != nil {
						t.Fatal(err)
					}
					if sha256.Sum256(received) != hash {
						t.Fatal("hash")
					}
				}
				if err := <-done; err != nil {
					t.Fatal(err)
				}
				t.Logf("%s 1MiB actual at receiver %.2f KiB/s, fast=%v, received intact", mode, 1024/time.Since(start).Seconds(), addr == fast)
				return addr
			}
			if run("latency", base) != slow || run("learn", active) != fast || run("optimized", active) != fast {
				t.Fatal("wrong path")
			}
		})
	}
}
