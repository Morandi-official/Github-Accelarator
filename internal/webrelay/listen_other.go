// SPDX-License-Identifier: GPL-3.0-only
//go:build !windows

package webrelay

import (
	"context"
	"errors"
	"net"
	"net/netip"
)

func listen(context.Context, netip.Addr) (net.Listener, error) {
	return nil, errors.ErrUnsupported
}
