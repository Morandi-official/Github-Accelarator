// SPDX-License-Identifier: GPL-3.0-only
package resolve

import (
	"context"
	"errors"
	"net/http"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

var campusDate = time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)

func TestCampusSourcesAndAddressFamilies(t *testing.T) {
	for _, dual := range []bool{false, true} {
		var mu sync.Mutex
		counts := map[string]int{}
		record := func(key string) {
			mu.Lock()
			defer mu.Unlock()
			counts[key]++
		}
		os := func(_ context.Context, family, host string) ([]netip.Addr, error) {
			if host != "github.com." {
				t.Errorf("unexpected name %q", host)
			}
			record("system " + family)
			if family == "ip6" {
				return []netip.Addr{netip.MustParseAddr("2606:50c0:8000::155")}, nil
			}
			return []netip.Addr{
				netip.MustParseAddr("127.0.0.73"), netip.MustParseAddr("198.18.0.1"),
				netip.MustParseAddr("20.205.243.166"), netip.MustParseAddr("::ffff:20.205.243.166"),
			}, nil
		}
		client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
			if req.URL.Scheme != "https" || req.Header.Get("Accept") != "application/dns-json" || req.URL.Query().Get("name") != "github.com" || len(req.URL.Query()) != 2 {
				t.Errorf("unexpected query %v", req.URL)
			}
			kind := req.URL.Query().Get("type")
			record(req.URL.Host + req.URL.Path + " " + kind)
			if kind == "AAAA" {
				return dnsPayload(aaaaReply), nil
			}
			return dnsPayload(aReply), nil
		})}
		batches := campus(context.Background(), "github.com", dual, os, client, campusDate, time.Second)
		expected := []string{"系统 DNS", "AliDNS", "DNSPod", "Google", "Cloudflare"}
		keys := []string{"system ip4", "dns.alidns.com/resolve A", "doh.pub/resolve A", "dns.google/resolve A", "cloudflare-dns.com/dns-query A"}
		if dual {
			expected = append(expected, expected...)
			keys = append(keys, "system ip6", "dns.alidns.com/resolve AAAA", "doh.pub/resolve AAAA", "dns.google/resolve AAAA", "cloudflare-dns.com/dns-query AAAA")
		}
		if len(counts) != len(keys) || len(batches) != len(expected) {
			t.Fatalf("dual=%t queries %v batch %v", dual, counts, batches)
		}
		for i, b := range batches {
			if counts[keys[i]] != 1 || b.Source != expected[i] || len(b.IPs) != 1 || b.IPs[0].Is6() != (i >= 5) || !Public(b.IPs[0]) {
				t.Fatalf("dual=%t unexpected batch %d: %v %v", dual, i, b, counts)
			}
		}
	}
}

func TestCampusOnlyExactNamesAndLimitedExtensionTraffic(t *testing.T) {
	var queries atomic.Int32
	empty := func(context.Context, string, string) ([]netip.Addr, error) { queries.Add(1); return nil, nil }
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		queries.Add(1)
		host := req.URL.Query().Get("name")
		return dnsPayload(strings.ReplaceAll(aReply, "GitHub.com", host)), nil
	})}
	for _, bad := range []string{"", "github.com.", "GITHUB.com", "127.0.0.1", "other.github.com", "github.com:443", "github.com.evil.test"} {
		if got := campus(context.Background(), bad, false, empty, client, campusDate, time.Second); len(got) > 0 || queries.Load() > 0 {
			t.Fatalf("unapproved lookup for %q", bad)
		}
	}
	var primary int
	for _, host := range tunnel.Hosts() {
		got := campus(context.Background(), host, false, empty, client, campusDate, time.Second)
		want := int32(2)
		if host == "gist.github.com" {
			want = 1
		}
		if primaryName(host) {
			want = 5
			primary++
		}
		if n := queries.Swap(0); n != want || len(got) == 0 {
			t.Fatalf("%s: %d requests (want %d), got %v", host, n, want, got)
		}
		for _, b := range got {
			if slices.ContainsFunc(b.IPs, func(ip netip.Addr) bool { return !ip.Is4() }) {
				t.Fatalf("unexpected IPv6 on %s: %+v", host, b)
			}
		}
	}
	if primary != 7 {
		t.Fatalf("full-cost lookups for %d names", primary)
	}
}

func TestCampusExtensionRetriesEmptyEncryptedAnswer(t *testing.T) {
	var attempts atomic.Int32
	os := func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("20.205.243.166")}, nil
	}
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		if attempts.Add(1) == 1 {
			return dnsPayload("{}"), nil
		}
		return dnsPayload(strings.ReplaceAll(aReply, "GitHub.com", "gist.github.com")), nil
	})}
	got := campus(context.Background(), "gist.github.com", false, os, client, campusDate, time.Second)
	if len(got) != 1 || got[0].Source == "系统 DNS" || attempts.Load() != 2 {
		t.Fatalf("expected only secondary DoH for Gist, got %v", got)
	}
}

func TestCampusGistOnlyCurrentEncryptedWebAnswers(t *testing.T) {
	const host = "gist.github.com"
	var queries atomic.Int32
	os := func(context.Context, string, string) ([]netip.Addr, error) {
		t.Error("unexpected OS lookup for Gist")
		return []netip.Addr{netip.MustParseAddr("20.205.243.166")}, nil
	}
	for _, addr := range []string{"140.82.113.4", "159.106.121.75", "8.7.198.45", "185.199.110.133"} {
		client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
			queries.Add(1)
			if req.URL.Query().Get("type") == "AAAA" {
				return dnsPayload("{}"), nil
			}
			reply := strings.ReplaceAll(aReply, "GitHub.com", host)
			return dnsPayload(strings.Replace(reply, "140.82.113.4", addr, 1)), nil
		})}
		got := campus(context.Background(), host, true, os, client, campusDate, time.Second)
		if addr == "140.82.113.4" {
			if len(got) != 1 || !got[0].Encrypted() || !slices.Equal(got[0].IPs, []netip.Addr{netip.MustParseAddr(addr)}) {
				t.Fatalf("unexpected answers: %v", got)
			}
		} else if len(got) != 0 {
			t.Fatalf("accepted unsuitable Gist address: %v", got)
		}
		queries.Store(0)
		if got := campus(context.Background(), host, true, os, client, campusDate.AddDate(1, 0, 0), time.Second); len(got) > 0 || queries.Load() != 0 {
			t.Fatal("Gist should stop after snapshot expiry")
		}
	}
}

func TestCampusWWWEncryptedFirstWithUsableFallback(t *testing.T) {
	const host = "www.github.com"
	os := func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("20.205.243.166"), netip.MustParseAddr("185.199.110.133")}, nil
	}
	for _, reply := range []string{strings.ReplaceAll(aReply, "GitHub.com", host), "{}"} {
		client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
			return dnsPayload(reply), nil
		})}
		got := campus(context.Background(), host, false, os, client, campusDate, time.Second)
		if len(got) == 0 || got[len(got)-1].Source != "系统 DNS" || len(got[len(got)-1].IPs) != 1 || got[len(got)-1].IPs[0].String() != "20.205.243.166" {
			t.Fatalf("missing www system fallback %v", got)
		}
		if reply != "{}" && (len(got) != 2 || !got[0].Encrypted()) {
			t.Fatalf("expected DoH first: %v", got)
		}
	}
}

func TestWebSnapshotValid(t *testing.T) {
	if len(webSnapshot) != 115 {
		t.Fatalf("incomplete web snapshot: %d", len(webSnapshot))
	}
	for i, p := range webSnapshot {
		if p != p.Masked() || !PublicPrefix(p) || p.Bits() < 16 || p.Addr().Is6() && p.Bits() < 24 || slices.Contains(webSnapshot[:i], p) {
			t.Fatal("invalid prefix", p)
		}
	}
	a := netip.MustParseAddr("140.82.116.3")
	if !InWebSnapshot(a, campusDate) || InWebSnapshot(a, campusDate.Add(-time.Second)) || InWebSnapshot(a, time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)) || InWebSnapshot(netip.MustParseAddr("8.7.198.45"), campusDate) {
		t.Fatal("web snapshot membership or expiration")
	}
}

func TestCampusBudgetAndCancellation(t *testing.T) {
	stalled := func(ctx context.Context, _ string, _ string) ([]netip.Addr, error) {
		<-ctx.Done()
		return nil, ctx.Err()
	}
	ok := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) { return dnsPayload(aReply), nil })}
	got := campus(context.Background(), "github.com", false, stalled, ok, campusDate, 100*time.Millisecond)
	if len(got) != 4 {
		t.Fatalf("stalled OS must not discard DoH answers: %+v", got)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	os := func(context.Context, string, string) ([]netip.Addr, error) { cancel(); return nil, nil }
	got = campus(ctx, "avatars.githubusercontent.com", false, os, ok, campusDate, time.Second)
	if len(got) != 0 {
		t.Fatalf("caller cancellation must discard all data, including backups: %v", got)
	}
}

// Blocked DoH providers must not hold primary-name lookups for the full
// budget. On campus networks Google and Cloudflare time out at 2 s while
// AliDNS and DNSPod answer in about 60 ms; waiting for all of them delayed
// every short-lived download before its first byte.
func TestCampusPrimarySettlesWithoutSlowProviders(t *testing.T) {
	var systems atomic.Int32
	os := func(context.Context, string, string) ([]netip.Addr, error) {
		systems.Add(1)
		return []netip.Addr{netip.MustParseAddr("20.205.243.166")}, nil
	}
	var queries atomic.Int32
	var slowEntered atomic.Int32
	slowReady := make(chan struct{})
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		queries.Add(1)
		if req.URL.Host == "dns.google" || req.URL.Host == "cloudflare-dns.com" {
			if slowEntered.Add(1) == 2 {
				close(slowReady)
			}
			<-req.Context().Done()
			return nil, req.Context().Err()
		}
		// Keep fast answers behind the blocked providers so the settle
		// timer always starts with every DoH request in flight.
		<-slowReady
		return dnsPayload(strings.ReplaceAll(aReply, "GitHub.com", req.URL.Query().Get("name"))), nil
	})}
	start := time.Now()
	got := campus(context.Background(), "api.github.com", false, os, client, campusDate, 2*time.Second)
	elapsed := time.Since(start)
	if elapsed > 800*time.Millisecond {
		t.Fatalf("primary lookup waited for blocked providers: %v", elapsed)
	}
	if queries.Load() != 4 || systems.Load() != 1 {
		t.Fatalf("all providers should still be launched, got %d DoH, %d system", queries.Load(), systems.Load())
	}
	sources := map[string]bool{}
	for _, b := range got {
		sources[b.Source] = true
	}
	for _, want := range []string{"系统 DNS", "AliDNS", "DNSPod"} {
		if !sources[want] {
			t.Fatalf("missing %s in %v", want, got)
		}
	}
	stalled := func(ctx context.Context, _ string, _ string) ([]netip.Addr, error) {
		<-ctx.Done()
		return nil, ctx.Err()
	}
	start = time.Now()
	got = campus(context.Background(), "api.github.com", false, stalled, client, campusDate, 2*time.Second)
	if elapsed = time.Since(start); elapsed > 800*time.Millisecond || len(got) < 2 {
		t.Fatalf("stalled OS lookup held encrypted answers: %v %v", elapsed, got)
	}
}

func resetCampusHealth() {
	for i := range campusHealth {
		campusHealth[i].lastOK.Store(0)
		campusHealth[i].lastFail.Store(0)
	}
}

// A blocked DoH provider must not stay the rotating primary for extended
// names. Campus networks time out Google and Cloudflare at 2 s; previously
// half of the five-minute windows made extended lookups such as objects or
// github-releases wait for that dial timeout before the backup answered.
func TestCampusExtendedNamesPreferHealthyProviders(t *testing.T) {
	resetCampusHealth()
	defer resetCampusHealth()
	const host = "objects.githubusercontent.com"
	os := func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("20.205.243.166")}, nil
	}
	var mu sync.Mutex
	blocked := map[string]int{}
	var queries atomic.Int32
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		queries.Add(1)
		mu.Lock()
		blocked[req.URL.Host]++
		mu.Unlock()
		if req.URL.Host == "dns.google" || req.URL.Host == "cloudflare-dns.com" {
			return nil, errors.New("blocked")
		}
		return dnsPayload(strings.ReplaceAll(aReply, "GitHub.com", req.URL.Query().Get("name"))), nil
	})}
	window := func(after time.Time, provider int) time.Time {
		t := after.Truncate(5 * time.Minute)
		for extendedPrimary(host, t) != provider {
			t = t.Add(5 * time.Minute)
		}
		return t
	}
	sources := func(got []CampusBatch) map[string]bool {
		out := map[string]bool{}
		for _, b := range got {
			out[b.Source] = true
		}
		return out
	}
	// First lookup rotates onto Google, fails, and falls back to a backup.
	first := window(campusDate, 2)
	got := campus(context.Background(), host, false, os, client, first, 2*time.Second)
	if s := sources(got); !s["DNSPod"] || s["Google"] {
		t.Fatalf("expected DNSPod backup after Google failure, got %v", got)
	}
	if campusHealth[2].healthy(first.Add(time.Minute)) {
		t.Fatal("failed provider should be avoided during the cooldown")
	}
	// Cloudflare is blocked too (as on campus networks).
	campusHealth[3].record(false, first)
	queries.Store(0)
	mu.Lock()
	clear(blocked)
	mu.Unlock()
	start := time.Now()
	got = campus(context.Background(), host, false, os, client, first.Add(time.Minute), 2*time.Second)
	elapsed := time.Since(start)
	mu.Lock()
	google, cloudflare := blocked["dns.google"], blocked["cloudflare-dns.com"]
	mu.Unlock()
	if elapsed > 300*time.Millisecond || queries.Load() != 1 || google != 0 || cloudflare != 0 {
		t.Fatalf("blocked providers should be skipped: %v queries=%d google=%d cloudflare=%d", elapsed, queries.Load(), google, cloudflare)
	}
	if s := sources(got); !s["AliDNS"] && !s["DNSPod"] {
		t.Fatalf("expected a healthy encrypted source, got %v", got)
	}
	// After the cooldown a failed provider is retried in case the network changed.
	later := window(first.Add(providerRetryAfter+time.Minute), 2)
	if !campusHealth[2].healthy(later) {
		t.Fatal("failed provider should be retried after the cooldown")
	}
	queries.Store(0)
	mu.Lock()
	clear(blocked)
	mu.Unlock()
	if got = campus(context.Background(), host, false, os, client, later, 2*time.Second); len(got) == 0 {
		t.Fatal("retried provider failure should still fall back")
	}
	mu.Lock()
	google = blocked["dns.google"]
	mu.Unlock()
	if google != 1 {
		t.Fatalf("failed provider should be retried once after cooldown, got %d", google)
	}
}

func TestCampusDoHClientsAreDirect(t *testing.T) {
	for _, client := range []*http.Client{campus4, campusDual} {
		tr := client.Transport.(*http.Transport)
		if tr.Proxy != nil || tr.TLSClientConfig != nil && tr.TLSClientConfig.InsecureSkipVerify || client.CheckRedirect(nil, nil) != http.ErrUseLastResponse {
			t.Fatal("DoH validation/redirect policy")
		}
		for _, bad := range []string{"example.com:443", "dns.google:80", "dns.google.evil.test:443"} {
			if _, err := tr.DialContext(context.Background(), "tcp", bad); err == nil {
				t.Fatal("unexpected DoH destination", bad)
			}
		}
	}
}

func TestPublicPrefix(t *testing.T) {
	for _, s := range []string{"140.82.112.0/20", "20.205.243.166/32", "2606:50c0::/32"} {
		if !PublicPrefix(netip.MustParsePrefix(s)) {
			t.Fatal("rejected", s)
		}
	}
	for _, s := range []string{"198.51.0.0/16", "172.0.0.0/8", "169.0.0.0/8", "10.0.0.0/8", "198.18.0.0/15", "127.0.0.73/32", "::ffff:20.205.243.166/128", "2001:db8::/32", "2000::/2"} {
		if PublicPrefix(netip.MustParsePrefix(s)) {
			t.Fatal("accepted", s)
		}
	}
	if PublicPrefix(netip.Prefix{}) {
		t.Fatal("invalid prefix")
	}
}
