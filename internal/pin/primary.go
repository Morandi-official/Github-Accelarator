// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

// A direct socket test says nothing about the route Windows takes after
// writing hosts. Keep its result provisional until a new request by name
// has used the selected peer and received a complete GitHub homepage.
// On transient network errors only, an independent browser read may
// establish usability while the system resolver matches the expected IP.
type primary struct {
	checked      netip.Addr
	provisional  netip.Addr // selected and pinned, waiting for a live Edge read
	issue        string     // last system failure when accepted via Edge
	rollback     netip.Addr // don't retry the same browser fallback after rollback
	soft         map[netip.Addr]bool
	retryAt      time.Time
	backoff      time.Duration
	delay        time.Duration
	last         string
	blocked      map[netip.Addr]time.Time
	replacements int
	job          pageJob
}

type pageJob struct {
	edge                    bool
	rescue, rollback, retry bool
	hits                    uint64
	expected                netip.Addr // empty while looking for a replacement
	cancel                  context.CancelFunc
	result                  <-chan pageResult
}

type pageResult struct {
	next   choice
	delay  time.Duration
	reason string
}

const (
	quarantine      = 3 * time.Minute
	maxReplacements = 2
)

func (p *primary) cancel() {
	if p.job.cancel != nil {
		p.job.cancel()
	}
	p.job = pageJob{}
}

func (p *primary) excluded() []netip.Addr {
	now := time.Now()
	var ips []netip.Addr
	for ip, until := range p.blocked {
		if !now.Before(until) {
			delete(p.blocked, ip)
			delete(p.soft, ip)
		} else {
			ips = append(ips, ip)
		}
	}
	return ips
}

func (p *primary) reject(ip netip.Addr, reason string) {
	p.cancel()
	p.checked = netip.Addr{}
	p.provisional = netip.Addr{}
	p.issue = ""
	p.delay = 0
	p.last = reason
	if ip.IsValid() && !resolutionError(reason) {
		if p.blocked == nil {
			p.blocked = make(map[netip.Addr]time.Time)
		}
		p.blocked[ip] = time.Now().Add(quarantine)
		if pinprobe.Transient(reason) || edgeFailure(reason) || reason == browserStall {
			if p.soft == nil {
				p.soft = make(map[netip.Addr]bool)
			}
			p.soft[ip] = true
		} else {
			delete(p.soft, ip)
		}
	}
}

func resolutionError(reason string) bool {
	return reason == pinprobe.Mismatch || reason == pinprobe.DNSFailure
}

// Only the monitor thread changes state or writes hosts. Old completions
// stay on the previous job's channel, even if an OS request outlives cancel.
func (p *primary) afterWrite(ctx context.Context, m monitor, ip netip.Addr, fresh bool) {
	if !ip.IsValid() {
		if p.job.expected.IsValid() {
			p.cancel()
		}
		p.checked = netip.Addr{}
		p.provisional = netip.Addr{}
		p.rollback = netip.Addr{}
		p.issue = ""
		return
	}
	if p.job.expected == ip || (!fresh && (ip == p.checked || ip == p.provisional)) {
		return
	}
	p.cancel()
	p.checked = netip.Addr{}
	p.provisional = netip.Addr{}
	p.issue = ""
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	out := make(chan pageResult, 1)
	p.job = pageJob{expected: ip, cancel: cancel, result: out, rollback: p.rollback == ip}
	p.rollback = netip.Addr{}
	go func() {
		defer cancel()
		delay, status := m.verify(ctx, ip)
		if status == "" && (ctx.Err() != nil || delay <= 0) {
			status = "网页超时"
		}
		out <- pageResult{delay: delay, reason: status}
	}()
}

func (p *primary) replace(ctx context.Context, m monitor) {
	p.lookup(ctx, m, false)
}

func (p *primary) lookup(ctx context.Context, m monitor, retry bool) {
	p.cancel()
	if !retry {
		p.replacements++
	}
	ctx, cancel := context.WithTimeout(ctx, 34*time.Second)
	out := make(chan pageResult, 1)
	p.job = pageJob{cancel: cancel, result: out, retry: retry}
	excluded := p.excluded()
	go func() {
		defer cancel()
		next := m.alternate(ctx, excluded)
		if ctx.Err() != nil || slices.Contains(excluded, next.ip) {
			next = choice{}
		}
		out <- pageResult{next: next}
	}()
}
