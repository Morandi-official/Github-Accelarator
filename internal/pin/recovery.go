// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"slices"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

// Keep each failed address out of the entire automatic rotation. Once that
// rotation is exhausted, allow new HTTPS tests of temporarily unreachable
// IPs. Preserve quarantine for a manual switch and hard verification errors.
func (p *primary) reconsider() {
	for ip := range p.soft {
		delete(p.blocked, ip)
	}
	clear(p.soft)
}

func (s *session) canRetry() bool {
	site, seen := s.data[web]
	return seen && s.edge.desktop && s.network.Mode == "direct" && !s.paused && !s.busy &&
		s.page.job.result == nil && !site.ip.IsValid() && !slices.Contains(s.skipped, web)
}

// Schedule only a new website selection. Reading six other healthy hosts
// during recovery wastes bandwidth and can disturb a working download.
func (s *session) scheduleRetry(now time.Time) {
	p := &s.page
	if !s.canRetry() {
		if p.checked.IsValid() && !s.busy && p.job.result == nil {
			p.backoff = 0
			p.retryAt = time.Time{}
		}
		return
	}
	if p.retryAt.IsZero() {
		p.backoff = min(health, max(30*time.Second, 2*p.backoff))
		p.retryAt = now.Add(p.backoff)
	}
}

func (s *session) retrySite(ctx context.Context, m monitor) {
	s.page.retryAt = time.Time{}
	s.page.reconsider()
	s.page.replacements = 0
	s.page.last = ""
	s.edge.recheck()
	s.data[web] = choice{status: "复测中"}
	s.page.lookup(ctx, m, true)
}

// A prequalified site met all ordinary HTTPS, content and Git checks. If
// the additional system fetch alone fails transiently, give a clean browser
// one opportunity to actually read the repository. A provisional IP is
// neither counted as verified nor eligible for a cached browser success.
func (s *session) rescue(m monitor, job pageJob, status string) bool {
	if !pinprobe.Transient(status) || job.rollback || m.edge == nil || m.confirm == nil ||
		s.edge.relay != nil || !job.expected.IsValid() || s.data[web].ip != job.expected ||
		slices.Contains(s.skipped, web) {
		return false
	}
	s.page.provisional = job.expected
	s.page.issue = status
	s.page.last = ""
	s.edge.tested = netip.Addr{}
	return true
}
