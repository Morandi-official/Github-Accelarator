// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"net/netip"
	"time"
)

// WebAlternatives returns a separate recovery set for github.com only.
// Exact Google DoH A answers from 2026-12-16, checked against GitHub's
// web metadata. See docs/bootstrap.md for the maintenance queries. Never
// generate addresses from prefixes or skip live TLS and content checks.
func WebAlternatives(now time.Time) []Candidate {
	observed := time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	expires := time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)
	if now.Before(observed) || !now.Before(expires) {
		return nil
	}
	records := [...]string{
		"20.27.163.208", "20.207.73.82", "4.237.22.38", "20.64.190.225",
		"140.82.113.4", "4.163.8.144", "140.82.121.4", "4.195.217.80",
		"4.228.31.150", "140.82.112.4",
	}
	out := make([]Candidate, 0, len(records))
	for _, record := range records {
		out = append(out, Candidate{IP: netip.MustParseAddr(record), Source: "内置·Google A"})
	}
	return out
}
