// SPDX-License-Identifier: GPL-3.0-only
//go:build !windows

package resolve

import (
	"context"
	"net"
	"net/netip"
)

func campusSystem(ctx context.Context, family, name string) ([]netip.Addr, error) {
	return net.DefaultResolver.LookupNetIP(ctx, family, name)
}
