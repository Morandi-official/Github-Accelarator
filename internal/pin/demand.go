// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"maps"
	"slices"
	"time"
)

func (cfg campusConfig) modeName() string {
	if cfg.fast {
		return "快速模式"
	}
	return "温和模式"
}

// The ceilings cover all desktop certificate heartbeats in this cycle.
// Always leave slots for the API, static resources and attachment servers.
func (c *cycle) limits(now time.Time) (all, webMax, long int) {
	if c.cfg.fast {
		return 12, 8, 4
	}
	if now.Before(c.demandUntil) {
		return 9, 6, 2
	}
	return 7, 4, 2
}

// With no hosts row, connections no longer reach the relay. Poll for
// pending connects to already known candidates, only during an outage.
func (c *cycle) pollDemand(now time.Time) {
	if c.cfg.demand == nil || now.Before(c.nextPoll) || now.Before(c.nextDemand) ||
		c.applied[web].IsValid() || slices.Contains(c.skipped, web) {
		return
	}
	g := c.groups[web]
	if len(g.peers) == 0 || len(g.ranked(now)) != 0 {
		return
	}
	c.nextPoll = now.Add(time.Second)
	if c.cfg.demand(slices.Collect(maps.Keys(g.peers))) {
		c.requestWeb(now)
	}
}

func (c *cycle) requestWeb(now time.Time) {
	g := c.groups[web]
	if now.Before(c.nextDemand) || slices.Contains(c.skipped, web) || len(g.ranked(now)) != 0 {
		return
	}
	c.nextDemand = now.Add(15 * time.Second)
	c.demandUntil = now.Add(10 * time.Second)
	if !g.looking {
		g.nextDNS = now
	}
	count := 0
	for _, p := range g.peers {
		if p.tlsBusy || p.bodyBusy {
			continue
		}
		at := now
		if p.blocked.After(now) {
			if !p.transient {
				continue
			}
			// Preserve a nonzero block until a fresh TLS success. A
			// demand signal itself can never publish an upstream.
			if retry := p.blockedAt.Add(10 * time.Second); retry.After(at) {
				at = retry
			}
			p.blocked, p.nextBody = at, at
		}
		if p.nextTLS.After(at) && p.lastAttempt.Add(2*time.Second).After(at) {
			continue
		}
		p.nextTLS = at
		p.longWeb = false
		count++
	}
	c.log.log(now, "检测到主站连接需求，提前复测 %d 个候选，保留证书与正文暂停期", count)
}
