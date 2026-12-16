// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

type Candidate struct {
	IP     netip.Addr
	Source string
}

// CampusCandidates returns seeds for certificate checks, never pins. Source
// labels are from a fixed vocabulary; no SSID, DNS server or user input.
func CampusCandidates(ctx context.Context, host string, ipv6 bool) []Candidate {
	if ctx.Err() != nil || !tunnel.Allowed(host) || host != strings.ToLower(host) {
		return nil
	}
	batches := resolve.Campus(ctx, host, ipv6)
	if ctx.Err() != nil {
		return nil
	}
	return campusCandidates(host, ipv6, batches, time.Now())
}

func campusCandidates(host string, ipv6 bool, batches []resolve.CampusBatch, now time.Time) []Candidate {
	seeds := bootstrap(host, now)
	if host == "github.com" && len(seeds) > 0 {
		// Observed individually, also listed as a /32 web address by
		// api.github.com/meta on 2026-12-16. Same expiry as bootstrap.
		seeds = append([]netip.Addr{netip.MustParseAddr("20.205.243.166")}, seeds...)
	}
	if len(seeds) > 0 {
		batches = append(batches, resolve.CampusBatch{Source: "内置", IPs: seeds})
	}
	// Collect provenance before truncation so an address seen late in a
	// provider response still has the complete set of matching labels.
	labels := map[netip.Addr][]string{}
	for _, batch := range batches {
		if host == "gist.github.com" && !batch.Encrypted() {
			continue
		}
		for _, ip := range batch.IPs {
			if !resolve.PublicForHost(host, ip) || host == "gist.github.com" && !resolve.InWebSnapshot(ip, now) {
				continue
			}
			ip = ip.Unmap()
			if !ipv6 && ip.Is6() {
				continue
			}
			if !slices.Contains(labels[ip], batch.Source) {
				labels[ip] = append(labels[ip], batch.Source)
			}
		}
	}
	const limit = 12
	out := make([]Candidate, 0, min(limit, len(labels)))
	for i := 0; i < limit && len(labels) > 0; i++ {
		for _, batch := range batches {
			if i >= len(batch.IPs) {
				continue
			}
			ip := batch.IPs[i].Unmap()
			if src, ok := labels[ip]; ok {
				out = append(out, Candidate{ip, strings.Join(src, "、")})
				delete(labels, ip)
				if len(out) == limit {
					return out
				}
			}
		}
	}
	return out
}
