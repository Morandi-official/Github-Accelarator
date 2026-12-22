package resolve

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

var pinDate = time.Date(2026, 12, 15, 0, 0, 0, 0, time.UTC)

func TestSecureScopeAndHintBudget(t *testing.T) {
	var hints hintBudget
	count := make(map[string]int)
	hinted := make(map[string]int)
	var mu sync.Mutex
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		q := req.URL.Query()
		host := q.Get("name")
		if req.URL.Scheme != "https" || req.URL.Path != "/resolve" || req.Method != "GET" || req.Header.Get("Accept") != "application/dns-json" {
			t.Error(req.URL)
		}
		if _, ok := providers[req.URL.Host]; !ok {
			t.Error("unrecognized resolver")
		}
		mu.Lock()
		defer mu.Unlock()
		count[host]++
		if q.Has("edns_client_subnet") {
			hinted[host]++
			if q.Get("type") != "A" || req.URL.Host != "dns.google" || q.Get("edns_client_subnet") != "168.95.1.0/24" {
				t.Error("unexpected subnet hint")
			}
		}
		return nil, errors.New("DoH unavailable")
	})}

	for _, bad := range []string{"example.org", "github.com:443", "github.com.", "GITHUB.COM", "github.com.attacker", "github.com&x=1", "gist.github.com", ""} {
		if ips, err := hints.lookup(context.Background(), bad, client, pinDate); err == nil || len(ips) != 0 {
			t.Error("accepted unsupported hostname", bad, ips)
		}
	}
	if len(count) != 0 {
		t.Fatalf("made a DNS request for an unsupported name: %v", count)
	}
	hosts := []string{"github.com", "api.github.com", "raw.githubusercontent.com", "release-assets.githubusercontent.com",
		"github.githubassets.com", "codeload.github.com", "avatars.githubusercontent.com"}
	var wg sync.WaitGroup
	for _, host := range hosts {
		for range 3 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				// All DoH queries have failed and snapshots are expired. The
				// fallback must not ask the system to resolve these real names.
				ips, err := hints.lookup(context.Background(), host, client, pinDate.AddDate(1, 0, 0))
				if err == nil || len(ips) != 0 {
					t.Error("unexpected fallback", host, ips)
				}
			}()
		}
	}
	wg.Wait()
	mu.Lock()
	defer mu.Unlock()
	for _, host := range hosts {
		want := 0
		if host == "github.com" || host == "api.github.com" {
			want = 1
		}
		if count[host] != 18+want || hinted[host] != want {
			t.Error("unexpected query budget", host, count[host], hinted[host])
		}
	}
}

func dnsPayload(body string) *http.Response {
	return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}
}

func TestSecurePublicDiverseOrderAndNoReuse(t *testing.T) {
	var first atomic.Bool
	first.Store(true)
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		if !first.Load() {
			return nil, errors.New("offline")
		}
		if req.URL.Query().Get("type") == "AAAA" {
			return dnsPayload(aaaaReply), nil
		}
		switch req.URL.Host {
		case "dns.alidns.com":
			records := []string{`{"name":"github.com","type":1,"data":"10.1.1.1"}`, `{"name":"github.com","type":1,"data":"198.18.0.1"}`}
			for i := range 30 {
				records = append(records, fmt.Sprintf(`{"name":"github.com","type":1,"data":"140.82.112.%d"}`, i+1))
			}
			return dnsPayload(`{"Status":0,"Question":[{"name":"github.com","type":1}],"Answer":[` + strings.Join(records, ",") + `]}`), nil
		case "doh.pub":
			return dnsPayload(strings.Replace(aReply, "140.82.113.4", "20.247.166.64", 1)), nil
		case "dns.google":
			if req.URL.Query().Has("edns_client_subnet") {
				return dnsPayload(strings.Replace(aReply, "140.82.113.4", "20.27.163.208", 1)), nil
			}
		}
		return dnsPayload(aReply), nil
	})}
	var hints hintBudget
	ips, err := hints.lookup(context.Background(), "github.com", client, pinDate)
	if err != nil || len(ips) != maxCandidates || fmt.Sprint(ips[:5]) != "[140.82.112.1 20.247.166.64 140.82.113.4 20.27.163.208 2606:50c0:8000::155]" {
		t.Fatal("unexpected source order", ips, err)
	}
	for i, ip := range ips {
		if !Public(ip) || slices.Contains(ips[:i], ip) {
			t.Error("non-public or duplicate answer", ip)
		}
	}
	first.Store(false)
	if again, err := hints.lookup(context.Background(), "github.com", client, pinDate); err == nil || len(again) > 0 {
		t.Error("stale addresses retained", again, err)
	}
}

func TestSecureTimeBoundAndCancellation(t *testing.T) {
	t.Parallel()
	var hints hintBudget
	var entered atomic.Int32
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		entered.Add(1)
		if req.URL.Host == "doh.pub" && req.URL.Query().Get("type") == "A" {
			return dnsPayload(aReply), nil
		}
		<-req.Context().Done()
		return nil, req.Context().Err()
	})}
	ctx, stop := context.WithTimeout(context.Background(), 4*time.Second)
	defer stop()
	start := time.Now()
	got, err := hints.lookup(ctx, "github.com", client, pinDate)
	if err != nil || fmt.Sprint(got) != "[140.82.113.4]" || time.Since(start) > 3*time.Second || entered.Load() != 7 {
		t.Fatal("did not keep bounded partial success", got, err, time.Since(start))
	}
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if ips, err := hints.lookup(ctx, "avatars.githubusercontent.com", client, pinDate); !errors.Is(err, context.DeadlineExceeded) || len(ips) != 0 {
		t.Fatal("caller cancellation returned snapshot", ips, err)
	}
	cancel()
	n := entered.Load()
	if _, err := hints.lookup(ctx, "github.com", client, pinDate); err == nil || entered.Load() != n {
		t.Fatal("canceled context caused more traffic")
	}
}

func TestPinSnapshotScopeAndExpiry(t *testing.T) {
	for _, host := range []string{"github.githubassets.com", "avatars.githubusercontent.com", "codeload.github.com", "raw.githubusercontent.com", "release-assets.githubusercontent.com"} {
		ips := auxiliary(host, pinDate)
		want := 8
		if host == "avatars.githubusercontent.com" {
			want = 12
		}
		if host == "raw.githubusercontent.com" || host == "release-assets.githubusercontent.com" {
			want = 4
		}
		if len(ips) != want || len(auxiliary(host, pinDate.AddDate(0, 0, -2))) != 0 || len(auxiliary(host, time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC))) != 0 {
			t.Error(host, ips)
		}
		for _, ip := range ips {
			if !Public(ip) || ip.Is4In6() {
				t.Error(ip)
			}
		}
	}
	for _, host := range []string{"github.com", "api.github.com", "gist.github.com", "github.com.example"} {
		if ips := auxiliary(host, pinDate); len(ips) != 0 {
			t.Fatal("out-of-scope snapshot", host, ips)
		}
	}
	// A snapshot and live response for the same host merge only once.
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		return dnsPayload(strings.ReplaceAll(strings.ReplaceAll(aReply, "GitHub.com", "codeload.github.com"), "140.82.113.4", "20.27.177.114")), nil
	})}
	var hints hintBudget
	got, err := hints.lookup(context.Background(), "codeload.github.com", client, pinDate)
	if err != nil || len(got) != 8 || got[0] != netip.MustParseAddr("20.27.177.114") {
		t.Error("not deduplicated", got, err)
	}
}
