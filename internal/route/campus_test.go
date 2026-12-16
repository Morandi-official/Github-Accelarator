// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"fmt"
	"net/netip"
	"slices"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

func TestCampusCandidateSourcesAndFairness(t *testing.T) {
	now := time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	var first []netip.Addr
	for i := 1; i <= 12; i++ {
		first = append(first, netip.MustParseAddr(fmt.Sprintf("140.82.114.%d", i)))
	}
	batches := []resolve.CampusBatch{
		{Source: "系统 DNS", IPs: first},
		{Source: "AliDNS", IPs: []netip.Addr{netip.MustParseAddr("20.6.7.17"), netip.MustParseAddr("20.205.243.166")}},
		{Source: "Google", IPs: []netip.Addr{netip.MustParseAddr("::ffff:20.205.243.166"), first[0]}},
	}
	got := campusCandidates("github.com", false, batches, now)
	if len(got) != 12 || got[0].Source != "系统 DNS、Google" || got[1].Source != "AliDNS" || got[2].IP.String() != "20.205.243.166" || got[2].Source != "AliDNS、Google、内置" {
		t.Fatalf("expected fair and deduplicated mixed sources: %+v", got)
	}
	seen := map[netip.Addr]bool{}
	for _, c := range got {
		if seen[c.IP] || !c.IP.Is4() || !resolve.Public(c.IP) {
			t.Fatalf("invalid or repeated candidate %v", c)
		}
		seen[c.IP] = true
	}
}

func TestCampusCandidatesSnapshotsExpireAndFamiliesFiltered(t *testing.T) {
	now := time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	for host, want := range map[string]int{"github.com": 7, "api.github.com": 5, "raw.githubusercontent.com": 4, "release-assets.githubusercontent.com": 4, "gist.github.com": 0} {
		got := campusCandidates(host, false, nil, now)
		if len(got) != want || slices.ContainsFunc(got, func(c Candidate) bool { return c.Source != "内置" || !c.IP.Is4() }) {
			t.Fatalf("%s backup %v", host, got)
		}
		if late := campusCandidates(host, true, nil, now.AddDate(0, 3, 1)); len(late) > 0 {
			t.Fatalf("expired %s backup %v", host, late)
		}
	}
	batches := []resolve.CampusBatch{{Source: "系统 DNS", IPs: []netip.Addr{
		netip.MustParseAddr("127.0.0.73"), netip.MustParseAddr("198.18.0.1"),
		netip.MustParseAddr("10.8.8.8"), netip.MustParseAddr("2606:50c0:8000::155"),
	}}}
	if got := campusCandidates("gist.github.com", false, batches, now); len(got) > 0 {
		t.Fatalf("unexpected candidate %v", got)
	}
	if got := campusCandidates("gist.github.com", true, batches, now); len(got) != 0 {
		t.Fatalf("unexpected Gist OS candidate %v", got)
	}
	if got := campusCandidates("www.github.com", true, batches, now); len(got) != 1 || !got[0].IP.Is6() {
		t.Fatalf("expected only global IPv6, got %v", got)
	}
}

func TestCampusCandidatesRejected(t *testing.T) {
	for _, host := range []string{"github.com:443", "GitHub.com", "github.com.", "github.com.other.test", "not.github.com"} {
		if got := CampusCandidates(context.Background(), host, true); len(got) > 0 {
			t.Fatalf("unexpected seeds for %q: %v", host, got)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if got := CampusCandidates(ctx, "github.com", false); len(got) > 0 {
		t.Fatalf("stale candidates: %v", got)
	}
}

func TestCampusWebCandidatesSeparateGistAndAssetAnswers(t *testing.T) {
	now := time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	os := netip.MustParseAddr("20.205.243.166")
	trusted := netip.MustParseAddr("140.82.116.3")
	resource := netip.MustParseAddr("185.199.110.133")
	mapped := netip.MustParseAddr("::ffff:185.199.110.133")
	outside := netip.MustParseAddr("8.7.198.45")
	inputs := []resolve.CampusBatch{
		{Source: "系统 DNS", IPs: []netip.Addr{os, resource}},
		{Source: "历史", IPs: []netip.Addr{os}},
		{Source: "AliDNS", IPs: []netip.Addr{mapped, outside}},
		{Source: "DNSPod", IPs: []netip.Addr{trusted}},
	}
	if got := campusCandidates("gist.github.com", true, inputs, now); !slices.Equal(got, []Candidate{{trusted, "DNSPod"}}) {
		t.Fatal("Gist accepted unwanted candidate", got)
	}
	if got := campusCandidates("gist.github.com", true, inputs, now.AddDate(1, 0, 0)); len(got) != 0 {
		t.Fatal("stale Gist snapshot", got)
	}
	for _, host := range []string{"github.com", "www.github.com", "raw.githubusercontent.com"} {
		got := campusCandidates(host, true, inputs, now)
		if slices.ContainsFunc(got, func(c Candidate) bool { return c.IP == resource }) != (host == "raw.githubusercontent.com") {
			t.Fatalf("%s resource routing: %v", host, got)
		}
	}
}
