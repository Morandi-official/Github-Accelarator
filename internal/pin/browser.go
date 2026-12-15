// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
	"net/netip"
	"time"
)

// A successful anonymous HTTPS request does not imply that an existing
// browser can connect. Only follow one pending browser connection to the
// verified destination. A completed TCP handshake is not proof of rendering.
type observation struct {
	ip                     netip.Addr
	pending                uint64
	consecutive            int
	since, last, connected time.Time
}

const browserStall = "浏览器超时"

func (o *observation) observe(now time.Time, ip netip.Addr, state winproxy.BrowserState) bool {
	if o.ip != ip || !ip.IsValid() || now.Sub(o.last) > 2*poll {
		*o = observation{ip: ip}
	}
	if !ip.IsValid() {
		return false
	}
	o.last = now
	if state.Connected {
		o.connected = now
	}
	if state.Connected || state.Pending == 0 {
		o.pending, o.consecutive = 0, 0
		return false
	}
	if state.Pending != o.pending {
		o.pending, o.consecutive, o.since = state.Pending, 1, now
		return false
	}
	o.consecutive++
	// Four polls normally span about six seconds. Never treat a missing
	// observation, a different flow or a post-sleep sample as continuity.
	return o.consecutive >= 4 && now.Sub(o.since) >= 5500*time.Millisecond
}

func (o observation) notice(ip netip.Addr) string {
	switch {
	case !ip.IsValid() || ip != o.ip:
		return ""
	case o.consecutive >= 2:
		return "浏览器正在等待主站建立 TCP 连接。持续无响应时将自动更换 IP。"
	case !o.connected.IsZero() && o.last.Sub(o.connected) < 30*time.Second:
		return "观察到浏览器与该 IP 建立了 TCP 连接。若网页仍超时，可点「换主站 IP」。"
	default:
		return ""
	}
}
