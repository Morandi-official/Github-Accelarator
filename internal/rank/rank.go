// SPDX-License-Identifier: GPL-3.0-only
// Adapted from XIU2/CloudflareSpeedTest utils/csv.go, PingDelaySet.
// Modified 2026-12-14 by Morandi-official: share ordering for TLS and WARP,
// represent loss explicitly, discard invalid results and keep distinct endpoints.
package rank

import (
	"math"
	"net/netip"
	"sort"
	"time"
)

type Result struct {
	Endpoint netip.AddrPort
	Loss     float64 // 0..1, fraction of attempts that failed
	Delay    time.Duration
}

type PingDelaySet []Result

func (s PingDelaySet) Len() int      { return len(s) }
func (s PingDelaySet) Swap(i, j int) { s[i], s[j] = s[j], s[i] }
func (s PingDelaySet) Less(i, j int) bool {
	iRate, jRate := s[i].Loss, s[j].Loss
	if iRate != jRate {
		return iRate < jRate
	}
	if s[i].Delay != s[j].Delay {
		return s[i].Delay < s[j].Delay
	}
	return s[i].Endpoint.Compare(s[j].Endpoint) < 0
}

// Top implements the endpoint optimizer's best-ten workflow. Sort before
// deduplication: a repeated endpoint can have a better result farther down.
func Top(rows []Result) []Result {
	var s PingDelaySet
	for _, r := range rows {
		if r.Endpoint.IsValid() && r.Endpoint.Port() != 0 && !math.IsNaN(r.Loss) && r.Loss >= 0 && r.Loss < 1 && r.Delay >= 0 {
			s = append(s, r)
		}
	}
	sort.Sort(s)
	seen := map[netip.AddrPort]bool{}
	out := s[:0]
	for _, r := range s {
		if !seen[r.Endpoint] {
			out = append(out, r)
			seen[r.Endpoint] = true
			if len(out) == 10 {
				break
			}
		}
	}
	return out
}
