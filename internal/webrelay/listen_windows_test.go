// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"bytes"
	"context"
	"io"
	"net"
	"syscall"
	"testing"
	"time"
)

// Exercise the production Winsock bind and real loopback sockets, replacing
// only the outbound dial. No external connection or hosts change occurs.
func TestWindowsExclusiveLoopback(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	out := make(attempts, 3)
	s, err := start(ctx, verified[:1], listen, out.dial)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if other, err := Start(ctx, verified[:1]); err == nil {
		other.Close()
		t.Fatal("second relay bound the same port")
	}
	reuse := net.ListenConfig{Control: func(_, _ string, c syscall.RawConn) error {
		var opt error
		if err := c.Control(func(fd uintptr) {
			opt = syscall.SetsockoptInt(syscall.Handle(fd), syscall.SOL_SOCKET, syscall.SO_REUSEADDR, 1)
		}); err != nil {
			return err
		}
		return opt
	}}
	if other, err := reuse.Listen(ctx, "tcp4", "127.0.73.1:443"); err == nil {
		other.Close()
		t.Fatal("SO_REUSEADDR overrode exclusive binding")
	}
	bad := connect(t, "127.0.73.1:443")
	bad.Write(helloFor(t, "api.github.com"))
	wantClosed(t, bad)
	if len(out) != 0 {
		t.Fatal("wrong SNI admitted")
	}
	c := connect(t, "127.0.73.1:443")
	h := helloFor(t, "github.com")
	c.Write(h)
	peer := out.receive(t, h)
	reply := []byte{22, 3, 3, 0, 4, 2, 0, 0, 0}
	peer.remote.Write(reply)
	got := make([]byte, len(reply))
	if _, err := io.ReadFull(c, got); err != nil || !bytes.Equal(got, reply) || s.Count() != 1 {
		t.Fatal("handshake not preserved", err, got, s.Count())
	}
	cancel()
	select {
	case <-s.done:
	case <-time.After(3 * time.Second):
		t.Fatal("listener did not shut down")
	}
	wantClosed(t, c)
	wantClosed(t, peer.remote)
}
