// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"net/netip"
	"time"
)

// WebAlternatives returns a separate recovery set for github.com only.
// HTTPS observations and Google DoH A answers checked against GitHub's
// web metadata on 2026-12-16. See docs/bootstrap.md for provenance. Never
// generate addresses from prefixes or skip live TLS and content checks.
func WebAlternatives(now time.Time) []Candidate {
	observed := time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	expires := time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)
	if now.Before(observed) || !now.Before(expires) {
		return nil
	}
	records := [...]string{
		"140.82.114.4", "140.82.113.3", "140.82.121.3",
		"20.27.163.208", "20.207.73.82", "4.237.22.38", "20.64.190.225",
		"140.82.113.4", "4.163.8.144", "140.82.121.4", "4.195.217.80",
		"4.228.31.150", "140.82.112.4",
	}
	out := make([]Candidate, 0, len(records)+2)
	for _, record := range []string{"140.82.116.3", "20.6.7.17"} {
		out = append(out, Candidate{IP: netip.MustParseAddr(record), Source: "内置·HTTPS 实测"})
	}
	for _, record := range records {
		out = append(out, Candidate{IP: netip.MustParseAddr(record), Source: "内置·Google A"})
	}
	return out
}
