package resolve

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestPublic(t *testing.T) {
	for _, s := range []string{
		"0.0.0.0", "0.1.2.3", "10.0.0.1", "100.64.1.1", "127.0.0.1", "169.254.169.254",
		"172.16.0.1", "192.0.0.1", "192.0.2.1", "192.168.0.1", "192.88.99.1", "198.18.0.1",
		"198.19.255.255", "198.51.100.3", "203.0.113.1", "224.0.0.1", "240.0.0.1", "255.255.255.255",
		"::", "::1", "fc00::1", "fe80::1%eth0", "ff02::1", "::ffff:127.0.0.1", "::ffff:198.18.0.1",
		"64:ff9b::7f00:1", "2001:db8::1", "2001::1", "2002:7f00:1::1", "3fff::1", "2606:50c0::1%eth0",
		"46.82.174.68", "159.106.121.75", "::ffff:46.82.174.68", "::ffff:159.106.121.75",
		"37.61.54.158", "59.24.3.173", "203.98.7.65", "159.24.3.173",
		"::ffff:37.61.54.158", "::ffff:59.24.3.173", "::ffff:203.98.7.65", "::ffff:159.24.3.173",
	} {
		if Public(netip.MustParseAddr(s)) {
			t.Errorf("accepted %s", s)
		}
	}
	if Public(netip.Addr{}) {
		t.Error("accepted invalid address")
	}
	for _, s := range []string{"140.82.113.4", "::ffff:140.82.113.4", "2606:50c0:8000::154", "46.82.174.69", "159.106.121.76"} {
		if !Public(netip.MustParseAddr(s)) {
			t.Errorf("rejected %s", s)
		}
	}
}

func TestBootstrap(t *testing.T) {
	tr := dnsClient.Transport.(*http.Transport)
	if tr.Proxy != nil || (tr.TLSClientConfig != nil && tr.TLSClientConfig.InsecureSkipVerify) {
		t.Fatal("DoH must use direct, certificate-verified HTTPS")
	}
	for host, pair := range providers {
		first, second := netip.MustParseAddr(pair[0]), netip.MustParseAddr(pair[1])
		if !first.Is4() || second.Is4() != (host == retryOnlyProvider) || first == second || !Public(first) || !Public(second) {
			t.Fatalf("bad bootstrap addresses for %s", host)
		}
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		if _, err := dialDNS(ctx, "tcp", net.JoinHostPort(host, "443")); !errors.Is(err, context.Canceled) {
			t.Fatalf("canceled bootstrap %s: %v", host, err)
		}
	}
	for _, bad := range []string{"localhost:443", "dns.google:80", "dns.google"} {
		if _, err := dialDNS(context.Background(), "tcp", bad); err == nil {
			t.Errorf("allowed invalid resolver %s", bad)
		}
	}
}

const aReply = `{"Status":0,"Question":{"name":"GitHub.com.","type":1},"Answer":[
	{"name":"other.com","type":1,"data":"1.2.3.4"},
	{"name":"cdn.example.","type":1,"data":"140.82.113.4"},
	{"name":"cdn.example.","type":1,"data":"::1"},
	{"name":"GitHub.com.","type":5,"data":"cdn.example."}
]}`
const aaaaReply = `{"Status":0,"Question":[{"name":"github.com.","type":28}],"Answer":[
	{"name":"github.com","type":28,"data":"2606:50c0:8000::155"},
	{"name":"github.com","type":28,"data":"::ffff:1.2.3.4"},
	{"name":"github.com","type":28,"data":"1.2.3.4"},
	{"name":"github.com","type":28,"data":"invalid"}
]}`

func TestAnswers(t *testing.T) {
	for _, tc := range []struct {
		body string
		typ  int
		want string
	}{
		{aReply, 1, "[140.82.113.4]"},
		{aaaaReply, 28, "[2606:50c0:8000::155]"},
		{aReply, 28, "[]"},
		{strings.Replace(aReply, "GitHub.com", "other.example", 1), 1, "[]"},
		{strings.Replace(aReply, "cdn.example.", "github.com.", 2), 1, "[]"},
		{strings.ReplaceAll(aReply, "cdn.example.", "github.com."), 1, "[]"},
		{strings.Replace(aReply, `"Status":0`, `"Status":3`, 1), 1, "[]"},
		{strings.Replace(aReply, `"Status":0`, `"Status":0,"TC":true`, 1), 1, "[]"},
		{"{}", 1, "[]"},
		{"<html>", 1, "[]"},
	} {
		if got := fmt.Sprint(answers([]byte(tc.body), "github.com", tc.typ)); got != tc.want {
			t.Errorf("got %s, want %s for %s", got, tc.want, tc.body)
		}
	}
}

type transportFunc func(*http.Request) (*http.Response, error)

func (f transportFunc) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func TestLookupMergesSources(t *testing.T) {
	var calls atomic.Int32
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		calls.Add(1)
		if req.URL.Scheme != "https" || req.URL.Query().Get("name") != "github.com" {
			t.Errorf("bad request %v", req.URL)
		}
		payload := map[string]string{"A": aReply, "AAAA": aaaaReply}[req.URL.Query().Get("type")]
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(payload))}, nil
	})}
	system := func(_ context.Context, network, host string) ([]netip.Addr, error) {
		if network != "ip" || host != "github.com." {
			t.Errorf("bad system lookup %s %s", network, host)
		}
		return []netip.Addr{
			netip.MustParseAddr("198.18.0.1"), netip.MustParseAddr("140.82.113.3"), netip.MustParseAddr("::ffff:140.82.113.4"),
		}, nil
	}
	got, err := lookup(context.Background(), "GitHub.com.", false, system, client)
	if err != nil || calls.Load() != 0 || fmt.Sprint(got) != "[140.82.113.3 140.82.113.4]" {
		t.Fatalf("system-only got %v, %v, %d requests", got, err, calls.Load())
	}
	got, err = lookup(context.Background(), "GitHub.com", true, system, client)
	slices.SortFunc(got, netip.Addr.Compare)
	if err != nil || calls.Load() != 4 || fmt.Sprint(got) != "[140.82.113.3 140.82.113.4 2606:50c0:8000::155]" {
		t.Fatalf("merged got %v, %v, %d requests", got, err, calls.Load())
	}
}

func TestLookupFailureAndLimit(t *testing.T) {
	system := func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("198.18.0.1")}, nil
	}
	client := &http.Client{Transport: transportFunc(func(*http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 503, Body: io.NopCloser(strings.NewReader(aReply))}, nil
	})}
	if ips, err := lookup(context.Background(), "github.com", true, system, client); err == nil || len(ips) != 0 {
		t.Fatalf("expected failure, got %v, %v", ips, err)
	}
	system = func(context.Context, string, string) ([]netip.Addr, error) {
		var ips []netip.Addr
		for i := range 100 {
			ips = append(ips, netip.AddrFrom4([4]byte{140, 82, 113, byte(i)}))
		}
		return ips, nil
	}
	if ips, err := lookup(context.Background(), "github.com", false, system, nil); err != nil || len(ips) != maxCandidates {
		t.Fatalf("expected capped results, got %v, %v", ips, err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := lookup(ctx, "github.com", false, system, nil); !errors.Is(err, context.Canceled) {
		t.Fatalf("got %v after cancellation", err)
	}
}

func TestBlockedResolverCanceled(t *testing.T) {
	exited := make(chan struct{})
	system := func(ctx context.Context, _, _ string) ([]netip.Addr, error) {
		defer close(exited)
		<-ctx.Done()
		return nil, ctx.Err()
	}
	client := &http.Client{Transport: transportFunc(func(*http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(aReply))}, nil
	})}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if ips, err := lookup(ctx, "github.com", true, system, client); err != nil || len(ips) != 1 {
		t.Fatalf("DoH fallback got %v, %v", ips, err)
	}
	select {
	case <-exited:
	case <-ctx.Done():
		t.Fatal("stalled system lookup was not canceled")
	}
}

func TestDelayedDoHIncludedDespiteLargeSystemReply(t *testing.T) {
	system := func(context.Context, string, string) ([]netip.Addr, error) {
		var ips []netip.Addr
		for i := range 100 {
			ips = append(ips, netip.AddrFrom4([4]byte{140, 82, 114, byte(i)}))
		}
		return ips, nil
	}
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		// A fast but unusable encrypted answer must not start the short timer.
		payload := strings.Replace(aReply, "140.82.113.4", "198.18.0.1", 1)
		if req.URL.Host == "dns.google" && req.URL.Query().Get("type") == "A" {
			select {
			case <-time.After(400 * time.Millisecond):
				payload = aReply
			case <-req.Context().Done():
				return nil, req.Context().Err()
			}
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(payload))}, nil
	})}
	got, err := lookup(context.Background(), "github.com", true, system, client)
	if err != nil || len(got) != maxCandidates || !slices.Contains(got, netip.MustParseAddr("140.82.113.4")) {
		t.Fatalf("delayed encrypted address missing or incorrect cap: %v, %v", got, err)
	}
}

func TestFastDoHShortensWaitForBlockedPeer(t *testing.T) {
	system := func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("140.82.113.4")}, nil
	}
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		if req.URL.Host == "dns.google" {
			<-req.Context().Done()
			return nil, req.Context().Err()
		}
		// DoH confirming the system result should also count as a useful reply.
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(aReply))}, nil
	})}
	ctx, cancel := context.WithTimeout(context.Background(), 700*time.Millisecond)
	defer cancel()
	got, err := lookup(ctx, "github.com", true, system, client)
	if err != nil || fmt.Sprint(got) != "[140.82.113.4]" {
		t.Fatalf("expected a fast, deduplicated result: %v, %v", got, err)
	}
}

func TestRetryWaitsForDNSPodAndFiltersAnswers(t *testing.T) {
	// Simulate a campus resolver and a fast DoH source agreeing on an
	// unreachable public address. The useful encrypted answer arrives later.
	const host = "raw.githubusercontent.com"
	const early = "140.82.113.4"
	const late = "185.199.108.133"
	const payload = `{"Status":0,"TC":false,"Question":[{"name":"raw.githubusercontent.com.","type":1}],
		"Answer":[{"name":"raw.githubusercontent.com.","type":5,"data":"assets.example."},
		{"name":"assets.example.","type":1,"data":"185.199.108.133"},
		{"name":"assets.example.","type":1,"data":"198.18.0.1"},
		{"name":"other.example.","type":1,"data":"140.82.113.5"}]}`
	var dnsPodCalls atomic.Int32
	system := func(_ context.Context, network, name string) ([]netip.Addr, error) {
		if network != "ip" || name != host+"." {
			t.Errorf("bad system lookup %s %s", network, name)
		}
		return []netip.Addr{netip.MustParseAddr(early)}, nil
	}
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		if req.URL.Scheme != "https" || req.URL.Path != "/resolve" || req.URL.Query().Get("name") != host || req.Header.Get("Accept") != "application/dns-json" {
			t.Errorf("invalid encrypted query: %s", req.URL)
		}
		body := strings.ReplaceAll(aReply, "GitHub.com", host)
		if req.URL.Host == "doh.pub" {
			dnsPodCalls.Add(1)
			switch req.URL.Query().Get("type") {
			case "A":
				select {
				case <-req.Context().Done():
					return nil, req.Context().Err()
				case <-time.After(420 * time.Millisecond):
				}
				body = payload
			case "AAAA":
				body = "{}"
			default:
				t.Error("unexpected query type")
			}
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	if ips, err := lookup(context.Background(), host, true, system, client); err != nil || fmt.Sprint(ips) != "[140.82.113.4]" || dnsPodCalls.Load() != 0 {
		t.Fatalf("unexpected first pass %v %v, DNSPod calls %d", ips, err, dnsPodCalls.Load())
	}
	got, err := collect(context.Background(), host, true, true, system, client)
	if err != nil || len(got) != 2 || !slices.Contains(got, netip.MustParseAddr(late)) || dnsPodCalls.Load() != 2 {
		t.Fatalf("missing DNSPod retry result or invalid answer leaked %v %v, DNSPod calls %d", got, err, dnsPodCalls.Load())
	}
}

func TestRetryRespectsSystemOnlyAndCancellation(t *testing.T) {
	system := func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("140.82.113.4")}, nil
	}
	client := &http.Client{Transport: transportFunc(func(*http.Request) (*http.Response, error) {
		t.Error("DoH request made with DoH disabled")
		return nil, errors.New("unexpected request")
	})}
	if ips, err := collect(context.Background(), "github.com", false, true, system, client); err != nil || len(ips) != 1 {
		t.Fatal(ips, err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if ips, err := Retry(ctx, "github.com", true); !errors.Is(err, context.Canceled) || len(ips) != 0 {
		t.Fatal(ips, err)
	}
	entered := make(chan struct{}, 6)
	exited := make(chan struct{}, 6)
	client.Transport = transportFunc(func(req *http.Request) (*http.Response, error) {
		entered <- struct{}{}
		<-req.Context().Done()
		exited <- struct{}{}
		return nil, req.Context().Err()
	})
	ctx, cancel = context.WithCancel(context.Background())
	defer cancel()
	result := make(chan error, 1)
	go func() { _, err := collect(ctx, "github.com", true, true, system, client); result <- err }()
	all := func(ch <-chan struct{}) {
		t.Helper()
		deadline := time.After(2 * time.Second)
		for range 6 {
			select {
			case <-ch:
			case <-deadline:
				t.Fatal("timeout waiting for all encrypted requests")
			}
		}
	}
	all(entered)
	cancel()
	all(exited)
	if err := <-result; !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestNoAmbiguousAlias(t *testing.T) {
	bad := strings.Replace(aReply, `"Answer":[`, `"Answer":[{"name":"github.com","type":5,"data":"other.com"},`, 1)
	if got := answers([]byte(bad), "github.com", 1); len(got) != 0 {
		t.Fatal(got)
	}
}

func TestBriefRetryKeepsCompletedAnswers(t *testing.T) {
	// One responsive resolver, all others stall beyond the rescue deadline.
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	system := func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("20.205.243.168")}, nil
	}
	client := &http.Client{Transport: transportFunc(func(req *http.Request) (*http.Response, error) {
		<-req.Context().Done()
		return nil, req.Context().Err()
	})}
	ips, err := collect(ctx, "api.github.com", true, true, system, client)
	if err != nil || len(ips) != 1 || ips[0].String() != "20.205.243.168" {
		t.Fatal("usable answer discarded", ips, err)
	}
}

func TestPublicForHostRestrictsExactResourceBackends(t *testing.T) {
	for _, addr := range []string{"185.199.108.133", "::ffff:185.199.110.133", "185.199.111.215", "2606:50c0:8000::154", "2606:50c0:8003::215", "185.199.108.154", "::ffff:185.199.111.154"} {
		ip := netip.MustParseAddr(addr)
		for _, h := range []string{"github.com", "GitHub.COM.", "www.github.com", "gist.github.com"} {
			if PublicForHost(h, ip) {
				t.Fatalf("%s accepted resource IP %s", h, ip)
			}
		}
		for _, h := range []string{"raw.githubusercontent.com", "release-assets.githubusercontent.com", "github.githubassets.com", "avatars.githubusercontent.com", "gist.githubusercontent.com"} {
			if !PublicForHost(h, ip) {
				t.Fatalf("%s lost resource IP %s", h, ip)
			}
		}
	}
	for _, s := range []string{"185.199.110.134", "2606:50c0:8000::155", "140.82.116.3"} {
		if !PublicForHost("github.com", netip.MustParseAddr(s)) {
			t.Fatalf("unrelated address rejected %s", s)
		}
	}
}

func TestCollectWebAndGistSources(t *testing.T) {
	var calls atomic.Int32
	os := func(context.Context, string, string) ([]netip.Addr, error) {
		calls.Add(1)
		return []netip.Addr{netip.MustParseAddr("185.199.110.133"), netip.MustParseAddr("140.82.116.3")}, nil
	}
	client := &http.Client{Transport: transportFunc(func(r *http.Request) (*http.Response, error) {
		if r.URL.Query().Get("type") != "A" {
			return dnsPayload("{}"), nil
		}
		return dnsPayload(strings.ReplaceAll(aReply, "GitHub.com", r.URL.Query().Get("name"))), nil
	})}
	ips, err := lookup(context.Background(), "Gist.GitHub.com.", false, os, client)
	if err == nil || len(ips) > 0 || calls.Load() != 0 {
		t.Fatalf("resolved Gist through OS without DoH: %v %v", ips, err)
	}
	_, _ = lookup(context.Background(), "gist.github.com", true, os, client)
	if calls.Load() != 0 {
		t.Fatal("Gist should never query OS")
	}
	ips, err = lookup(context.Background(), "www.github.com", true, os, client)
	if err != nil || fmt.Sprint(ips) != "[140.82.113.4 140.82.116.3]" {
		t.Fatalf("www DoH and system: %v,%v", ips, err)
	}
	ips, err = lookup(context.Background(), "github.com", false, os, client)
	if err != nil || fmt.Sprint(ips) != "[140.82.116.3]" {
		t.Fatalf("web system-only: %v,%v", ips, err)
	}
}

func TestBogusAnswersAreExact(t *testing.T) {
	if len(bogusAnswers) != 6 {
		t.Fatal("unexpected DNS exclusions")
	}
	for _, ip := range bogusAnswers {
		if !IsBogusAnswer(ip) || !IsBogusAnswer(netip.AddrFrom16(ip.As16())) || IsBogusAnswer(ip.Next()) || PublicPrefix(netip.PrefixFrom(ip, 24).Masked()) {
			t.Fatalf("incorrect address scope: %v", ip)
		}
	}
	for _, s := range []string{"192.168.0.1", "127.0.0.1", "198.18.0.1", "0.0.0.0", "::1", "185.199.110.133", "140.82.116.3"} {
		if IsBogusAnswer(netip.MustParseAddr(s)) {
			t.Fatalf("incorrectly accepted as known anomaly: %s", s)
		}
	}
}
