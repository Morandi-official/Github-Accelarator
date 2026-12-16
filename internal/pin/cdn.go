// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

var fileHosts = [...]string{raw, release, avatarHost}

type cdnRecovery struct {
	next   time.Time
	turn   int
	outage bool
}

// Detect a shared outage only from actual attempts on the known GitHub
// file endpoints. Missing DNS, a stalled transfer or an unrelated
// certificate problem is insufficient. Never derive additional targets.
// A Fastly edge outage can surface as either a TCP connect timeout or a
// TLS handshake timeout/reset, so every transient connection failure
// belongs to the same outage.
func fileEdge(ip netip.Addr) bool {
	if !ip.Is4() {
		return false
	}
	b := ip.As4()
	return b[0] == 185 && b[1] == 199 && b[2] >= 108 && b[2] <= 111 && b[3] == 133
}
func (c *cycle) filesTimedOut(now time.Time) bool {
	for _, h := range fileHosts {
		g := c.groups[h]
		if g == nil || len(g.peers) == 0 || slices.Contains(c.skipped, h) {
			return false
		}
		for _, p := range g.peers {
			if !fileEdge(p.ip) || p.healthy(now) || !pinprobe.Transient(p.pulse.Status) || p.bodyBusy ||
				!p.transient && p.blocked.After(now) {
				return false
			}
		}
	}
	return true
}

// During a complete outage use a single, rotating HTTPS check instead of
// letting three hosts repeatedly connect to the same four addresses.
func (c *cycle) recoverFiles(now time.Time) bool {
	r := &c.cdn
	if !c.filesTimedOut(now) {
		r.outage = false
		return false
	}
	if !r.outage {
		r.outage = true
		r.next = now.Add(6 * time.Second)
		c.log.log(now, "Raw、Release 和头像的文件服务器均暂时不可用，合并复测")
	}
	all, _, _ := c.limits(now)
	if now.Before(r.next) || c.tlsJobs >= all {
		return true
	}
	for _, h := range fileHosts {
		for _, p := range c.groups[h].peers {
			if p.tlsBusy {
				return true
			}
		}
	}
	g := c.groups[fileHosts[r.turn%len(fileHosts)]]
	var best *peer
	for _, p := range g.peers {
		if best == nil || p.lastAttempt.Before(best.lastAttempt) ||
			p.lastAttempt == best.lastAttempt && p.ip.Compare(best.ip) < 0 {
			best = p
		}
	}
	if best == nil {
		return true
	}
	r.turn++
	r.next = now.Add(8 * time.Second)
	if c.cfg.fast {
		r.next = now.Add(5 * time.Second)
	}
	if best.blocked.After(now) {
		best.blocked = now
	}
	best.nextBody = now
	c.startTLS(g, best, now)
	return true
}

// Connectivity to a shared address is a signal to wake the other names.
// Each must complete a new handshake for its own SNI before publication.
func (c *cycle) wakeFiles(host string, ip netip.Addr, now time.Time) {
	if !c.cdn.outage || !fileEdge(ip) || !slices.Contains(fileHosts[:], host) {
		return
	}
	c.cdn.outage = false
	c.log.log(now, "%s %s 恢复连接，分别复核其他文件域名", host, ip)
	for _, h := range fileHosts {
		if h == host {
			continue
		}
		p := c.groups[h].peers[ip]
		if p == nil || p.tlsBusy || p.bodyBusy || !pinprobe.Transient(p.pulse.Status) {
			continue
		}
		if p.blocked.After(now) {
			if !p.transient {
				continue
			}
			p.blocked = now
		}
		p.nextTLS, p.nextBody = now, now
	}
}
