// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

var fileHosts = [...]string{raw, release, avatarHost}

const (
	fileRecoveryInterval = time.Second
	fileRecoveryParallel = 2
)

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

// fileEdgeAlt matches the shared Fastly edges (.154) observed for other
// managed GitHub hosts. They serve the same file hostnames with their own
// certificates, so they are useful alternates when every .133 edge times out.
func fileEdgeAlt(ip netip.Addr) bool {
	if !ip.Is4() {
		return false
	}
	b := ip.As4()
	return b[0] == 185 && b[1] == 199 && b[2] >= 108 && b[2] <= 111 && b[3] == 154
}
func (c *cycle) filesTimedOut(now time.Time) bool {
	for _, h := range fileHosts {
		g := c.groups[h]
		if g == nil || len(g.peers) == 0 || slices.Contains(c.skipped, h) {
			return false
		}
		failed := false
		for _, p := range g.peers {
			if !fileEdge(p.ip) && !fileEdgeAlt(p.ip) {
				return false
			}
			if p.healthy(now) || p.bodyBusy {
				return false
			}
			if p.pulse.Status == "" {
				continue // not attempted yet
			}
			if !pinprobe.Transient(p.pulse.Status) || !p.transient && p.blocked.After(now) {
				return false
			}
			failed = true
		}
		if !failed {
			return false
		}
	}
	return true
}

// During a complete outage use short rotating HTTPS checks instead of
// letting three hosts repeatedly connect to the same four addresses.
// Every round probes the three names for one shared edge address so a
// restored route is noticed within a few seconds, while each name still
// authenticates its own SNI. At most two probes per name stay in flight.
func (c *cycle) recoverFiles(now time.Time) bool {
	r := &c.cdn
	if !c.filesTimedOut(now) {
		r.outage = false
		return false
	}
	if !r.outage {
		r.outage = true
		r.next = now.Add(fileRecoveryInterval)
		r.turn = 0
		c.log.log(now, "Raw、Release 和头像的文件服务器均暂时不可用，合并复测")
	}
	all, _, _ := c.limits(now)
	if now.Before(r.next) || c.tlsJobs >= all {
		return true
	}
	var ips []netip.Addr
	seen := map[netip.Addr]bool{}
	for _, h := range fileHosts {
		for ip := range c.groups[h].peers {
			if (fileEdge(ip) || fileEdgeAlt(ip)) && !seen[ip] {
				seen[ip] = true
				ips = append(ips, ip)
			}
		}
	}
	if len(ips) == 0 {
		return true
	}
	// Try shared Fastly alternates first: a blocked .133 route can recover
	// through .154 within one round, while .133 stays in the rotation.
	slices.SortFunc(ips, func(a, b netip.Addr) int {
		aAlt, bAlt := fileEdgeAlt(a), fileEdgeAlt(b)
		if aAlt != bAlt {
			if aAlt {
				return -1
			}
			return 1
		}
		return a.Compare(b)
	})
	ip := ips[r.turn%len(ips)]
	started := 0
	for _, h := range fileHosts {
		g := c.groups[h]
		p := g.peers[ip]
		if p == nil || p.tlsBusy || p.bodyBusy {
			continue
		}
		busy := 0
		for _, q := range g.peers {
			if q.tlsBusy {
				busy++
			}
		}
		if busy >= fileRecoveryParallel || c.tlsJobs >= all {
			continue
		}
		if p.blocked.After(now) {
			p.blocked = now
		}
		p.nextBody = now
		c.startRecovery(g, p, now)
		started++
	}
	if started > 0 {
		r.turn++
		r.next = now.Add(fileRecoveryInterval)
	} else {
		r.next = now.Add(500 * time.Millisecond)
	}
	return true
}

// A successful handshake proves the route to that exact address works.
// Wake other managed names sharing the address only when their own last
// certificate probe failed transiently; each still verifies its own SNI.
func (c *cycle) wakeShared(host string, ip netip.Addr, now time.Time) {
	for _, h := range c.names {
		if h == host || slices.Contains(c.skipped, h) {
			continue
		}
		g := c.groups[h]
		if g == nil {
			continue
		}
		p := g.peers[ip]
		if p == nil || p.tlsBusy || p.bodyBusy || p.healthy(now) || !pinprobe.Transient(p.pulse.Status) {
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

// Connectivity to a shared address is a signal to wake the other names.
// Each must complete a new handshake for its own SNI before publication.
func (c *cycle) wakeFiles(host string, ip netip.Addr, now time.Time) {
	if !c.cdn.outage || !(fileEdge(ip) || fileEdgeAlt(ip)) || !slices.Contains(fileHosts[:], host) {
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
