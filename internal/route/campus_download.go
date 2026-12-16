// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"net/netip"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// ManageCampusDownload is opt-in for the desktop Release dialog. Keep
// transfer selection and live sockets in the ordinary automatic manager.
// Route changes, including loss of the IPv6 default, replace its DNS policy.
func ManageCampusDownload() *Manager {
	m := Manage("auto", 0, 0, true)
	m.campus = CampusCandidates
	m.detect = func() winproxy.State {
		s := winproxy.DetectForPins()
		if s.Mode == "offline" {
			s.Mode = "blocked"
		}
		return s
	}
	return m
}

// A desktop relay can map the requested host to loopback. Resolve fresh
// candidates instead of dialing the relay or starting a second direct path.
// selection shares this lookup and certificate checks across range workers.
func (r *Router) useCampus(ipv6 bool, lookup func(context.Context, string, bool) []Candidate) {
	r.campus = true
	r.lookup = func(ctx context.Context, host string, _ bool) ([]netip.Addr, error) {
		seeds := lookup(ctx, host, ipv6)
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		ips := make([]netip.Addr, 0, len(seeds))
		for _, seed := range seeds {
			if ipv6 || seed.IP.Unmap().Is4() {
				ips = append(ips, seed.IP)
			}
		}
		return candidates(ips), nil
	}
	r.retry = r.lookup
}
