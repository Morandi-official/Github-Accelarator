//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"io"
	"net"
	"net/netip"
	"testing"
	"testing/synctest"
	"time"
)

func TestRecheckTimeouts(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		ctx := context.Background()
		ip := netip.MustParseAddr("140.82.114.3")
		attempts := 0
		slow := func(ctx context.Context, _, _ string) (net.Conn, error) {
			attempts++
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-time.After(3 * time.Second):
				client, server := net.Pipe()
				go func() {
					defer server.Close()
					io.Copy(io.Discard, server)
				}()
				return client, nil
			}
		}
		if s := heartbeat(ctx, web, ip, tcpWait, tlsWait, slow); s.Status != "连接超时" || s.TCP != 2*time.Second {
			t.Fatal(s)
		}
		// The retry dials independently. Even after a 3s TCP handshake it
		// must still have a full 4s for TLS, not 1s left from the dial.
		if s := heartbeat(ctx, web, ip, webTCPWait, webTLSWait, slow); attempts != 2 || s.Status != "握手超时" || s.TCP != 3*time.Second || s.TLS != 4*time.Second {
			t.Fatal(attempts, s)
		}
		silent := func(ctx context.Context, _, _ string) (net.Conn, error) {
			<-ctx.Done()
			return nil, ctx.Err()
		}
		if s := heartbeat(ctx, web, ip, webTCPWait, webTLSWait, silent); s.Status != "连接超时" || s.TCP != 4*time.Second {
			t.Fatal(s)
		}
		for _, stop := range []time.Duration{time.Second, 5 * time.Second} {
			parent, cancel := context.WithCancel(ctx)
			time.AfterFunc(stop, cancel)
			if s := heartbeat(parent, web, ip, webTCPWait, webTLSWait, slow); s.Status != "已取消" || s.Elapsed != stop {
				t.Fatal(s)
			}
		}
	})
}
