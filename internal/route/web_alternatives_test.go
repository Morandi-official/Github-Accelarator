// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"net/netip"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

func TestWebAlternativesObservedAddresses(t *testing.T) {
	// Each exact observation and its matching /meta web prefix, 2026-12-16.
	observed := map[string]string{
		"140.82.116.3":  "140.82.112.0/20",
		"20.6.7.17":     "20.6.7.16/28",
		"140.82.114.4":  "140.82.112.0/20",
		"140.82.113.3":  "140.82.112.0/20",
		"140.82.121.3":  "140.82.112.0/20",
		"20.27.163.208": "20.27.163.208/28",
		"20.207.73.82":  "20.207.73.82/32",
		"4.237.22.38":   "4.237.22.38/32",
		"20.64.190.225": "20.64.190.224/28",
		"140.82.113.4":  "140.82.112.0/20",
		"4.163.8.144":   "4.163.8.144/28",
		"140.82.121.4":  "140.82.112.0/20",
		"4.195.217.80":  "4.195.217.80/28",
		"4.228.31.150":  "4.228.31.150/32",
		"140.82.112.4":  "140.82.112.0/20",
	}
	now := time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	for _, seed := range campusCandidates("github.com", false, nil, now) {
		if _, overlap := observed[seed.IP.String()]; overlap {
			t.Fatalf("duplicate of a primary seed: %s", seed.IP)
		}
	}
	for i, seed := range WebAlternatives(now) {
		ip := seed.IP
		cidr, ok := observed[ip.String()]
		source := "内置·Google A"
		if ip.String() == "140.82.116.3" || ip.String() == "20.6.7.17" {
			source = "内置·HTTPS 实测"
		}
		if i == 0 && ip.String() != "140.82.116.3" {
			t.Fatalf("unexpected first recovery candidate: %s", ip)
		}
		if !ok || !ip.Is4() || !resolve.Public(ip) || !netip.MustParsePrefix(cidr).Contains(ip) || seed.Source != source {
			t.Fatalf("unobserved, repeated or invalid web seed: %+v", seed)
		}
		delete(observed, ip.String())
	}
	if len(observed) != 0 {
		t.Fatalf("missing records: %v", observed)
	}
}

func TestWebAlternativesExpiryAndIsolation(t *testing.T) {
	start := time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	end := time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)
	if len(WebAlternatives(start.Add(-time.Nanosecond))) != 0 || len(WebAlternatives(end)) != 0 {
		t.Fatal("accepted outside the snapshot window")
	}
	first := WebAlternatives(start)
	if len(first) == 0 {
		t.Fatal("missing snapshot")
	}
	first[0] = Candidate{}
	last := WebAlternatives(end.Add(-time.Nanosecond))
	if len(last) != len(first) || !last[0].IP.IsValid() {
		t.Fatal("expiry or shared mutable state")
	}
}
