//go:build windows && pinrunner

// Disposable verification branch only. This helper is not in the product.
package pin

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/edgeprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
)

// Inject only the TCP timeout reported by the system post-write check. The
// original survey, hosts writer, browser probe, client reads and cleanup run.
func RunHostedTimeout(ctx context.Context, states chan pinview.State, actions <-chan string, mark func(netip.Addr) bool, check func(context.Context) string) error {
	if !edgeprobe.HostedRunner() || mark == nil || check == nil {
		return errors.New("only runs on the designated Windows verification job")
	}
	m := system()
	m.desktop, m.edge = true, check
	m.verify = func(ctx context.Context, ip netip.Addr) (time.Duration, string) {
		if ctx.Err() != nil {
			return 0, "已取消"
		}
		// Wait for the Windows resolver to select the written public IP.
		// Only then simulate the transient connection failure.
		lookup, cancel := context.WithTimeout(ctx, 3*time.Second)
		defer cancel()
		for {
			ips, err := net.DefaultResolver.LookupNetIP(lookup, "ip", web)
			if err == nil && len(ips) > 0 && !slices.ContainsFunc(ips, func(addr netip.Addr) bool { return addr.Unmap() != ip }) && mark(ip) {
				return 0, "连接超时"
			}
			select {
			case <-lookup.Done():
				return 0, pinprobe.Mismatch
			case <-time.After(200 * time.Millisecond):
			}
		}
	}
	return m.run(ctx, states, actions)
}
