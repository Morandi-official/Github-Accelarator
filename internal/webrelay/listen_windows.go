// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"context"
	"net"
	"net/netip"
	"syscall"
)

func listen(ctx context.Context, ip netip.Addr) (net.Listener, error) {
	// Winsock2.h defines SO_EXCLUSIVEADDRUSE as ~SO_REUSEADDR. Set it
	// before binding so a second process cannot steal the listener.
	const exclusive = ^syscall.SO_REUSEADDR
	cfg := net.ListenConfig{Control: func(_, _ string, c syscall.RawConn) error {
		var sockErr error
		if err := c.Control(func(fd uintptr) {
			sockErr = syscall.SetsockoptInt(syscall.Handle(fd), syscall.SOL_SOCKET, exclusive, 1)
		}); err != nil {
			return err
		}
		return sockErr
	}}
	return cfg.Listen(ctx, "tcp4", netip.AddrPortFrom(ip, 443).String())
}
