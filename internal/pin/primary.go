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
type primary struct {
	checked      netip.Addr
	delay        time.Duration
	last         string
	blocked      map[netip.Addr]time.Time
	replacements int
	job          pageJob
}

type pageJob struct {
	edge     bool
	hits     uint64
	expected netip.Addr // empty while looking for a replacement
	cancel   context.CancelFunc
	result   <-chan pageResult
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
		} else {
			ips = append(ips, ip)
		}
	}
	return ips
}

func (p *primary) reject(ip netip.Addr, reason string) {
	p.cancel()
	p.checked = netip.Addr{}
	p.delay = 0
	p.last = reason
	if ip.IsValid() && !resolutionError(reason) {
		if p.blocked == nil {
			p.blocked = make(map[netip.Addr]time.Time)
		}
		p.blocked[ip] = time.Now().Add(quarantine)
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
		return
	}
	if p.job.expected == ip || (!fresh && ip == p.checked) {
		return
	}
	p.cancel()
	p.checked = netip.Addr{}
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	out := make(chan pageResult, 1)
	p.job = pageJob{expected: ip, cancel: cancel, result: out}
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
	p.cancel()
	p.replacements++
	ctx, cancel := context.WithTimeout(ctx, 34*time.Second)
	out := make(chan pageResult, 1)
	p.job = pageJob{cancel: cancel, result: out}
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
