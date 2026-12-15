package resolve

import (
	"context"
	"errors"
	"net/http"
	"net/netip"
	"sync/atomic"
	"time"
)

// Runtime hints are a fixed public resolver prefix, at most once for each
// of two names per process. No client address or response is stored here.
type hintBudget struct {
	web, api atomic.Bool
}

var pinHints hintBudget

// Secure supplies public candidates for system pinning. It neither asks
// the operating system to resolve names nor reads the local hosts file.
// The caller must verify HTTPS and content for each address before pinning.
func Secure(ctx context.Context, host string) ([]netip.Addr, error) {
	return pinHints.lookup(ctx, host, dnsClient, time.Now())
}

func (h *hintBudget) lookup(parent context.Context, host string, client *http.Client, now time.Time) ([]netip.Addr, error) {
	if err := parent.Err(); err != nil {
		return nil, err
	}
	var hint bool
	switch host {
	case "github.com":
		hint = !h.web.Swap(true)
	case "api.github.com":
		hint = !h.api.Swap(true)
	case "raw.githubusercontent.com", "release-assets.githubusercontent.com",
		"github.githubassets.com", "codeload.github.com", "avatars.githubusercontent.com":
	default:
		return nil, errors.New("不支持该域名的系统优选")
	}

	// Keep order independent of scheduler and resolver speed. A large
	// response from a single provider cannot displace other providers.
	type batch struct {
		order int
		ips   []netip.Addr
	}
	ctx, cancel := context.WithTimeout(parent, 2*time.Second)
	defer cancel()
	results := make(chan batch, 7)
	pending := 0
	ask := func(provider string, typ int, regional bool) {
		order := pending
		pending++
		go func() {
			ips := queryDNS(ctx, client, "https://"+provider+"/resolve", host, typ, regional)
			results <- batch{order, ips}
		}()
	}
	for _, typ := range []int{1, 28} {
		ask("dns.alidns.com", typ, false)
		ask(retryOnlyProvider, typ, false)
		ask("dns.google", typ, false)
		if hint && typ == 1 {
			ask("dns.google", typ, true)
		}
	}
	batches := make([][]netip.Addr, pending)
collect:
	for pending > 0 {
		select {
		case b := <-results:
			pending--
			batches[b.order] = publicBatch(b.ips)
		case <-ctx.Done():
			break collect
		}
	}
	// An internal limit may yield a partial answer. On network change or
	// caller cancellation even an otherwise useful snapshot must be dropped.
	if err := parent.Err(); err != nil {
		return nil, err
	}
	ips := interleave(append(batches, auxiliary(host, now)))
	if len(ips) == 0 {
		return nil, errors.New("未取得可用的加密 DNS 候选地址")
	}
	return ips, nil
}

// Individual public A and AAAA answers, not subnet expansions. See
// docs/pin-dns.md. The original four names have separate snapshots in route.
func auxiliary(host string, now time.Time) []netip.Addr {
	observed := time.Date(2026, 12, 15, 0, 0, 0, 0, time.UTC)
	if now.Before(observed.Add(-24*time.Hour)) || !now.Before(time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)) {
		return nil
	}
	var answers []string
	switch host {
	case "github.githubassets.com":
		answers = []string{
			"185.199.108.215", "185.199.109.215", "185.199.110.215", "185.199.111.215",
			"2606:50c0:8000::215", "2606:50c0:8001::215", "2606:50c0:8002::215", "2606:50c0:8003::215",
		}
	case "avatars.githubusercontent.com":
		answers = []string{
			"185.199.108.133", "185.199.109.133", "185.199.110.133", "185.199.111.133",
			"2606:50c0:8000::154", "2606:50c0:8001::154", "2606:50c0:8002::154", "2606:50c0:8003::154",
		}
	case "codeload.github.com":
		answers = []string{
			"20.27.177.114", "20.200.245.246", "20.205.243.165", "20.247.166.65",
			"140.82.112.10", "4.236.95.113", "20.172.24.161", "140.82.112.9",
		}
	}
	var ips []netip.Addr
	for _, s := range answers {
		ips = append(ips, netip.MustParseAddr(s))
	}
	return publicBatch(ips)
}
