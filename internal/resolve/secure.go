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
			batches[b.order] = publicBatch(host, b.ips, now)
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

// These exact addresses also appear in the published web ranges. They
// are observed resource backends, independent of the snapshot lifetime.
var assetAddrs = []netip.Addr{
	netip.MustParseAddr("185.199.108.215"), netip.MustParseAddr("185.199.109.215"), netip.MustParseAddr("185.199.110.215"), netip.MustParseAddr("185.199.111.215"),
	netip.MustParseAddr("2606:50c0:8000::215"), netip.MustParseAddr("2606:50c0:8001::215"), netip.MustParseAddr("2606:50c0:8002::215"), netip.MustParseAddr("2606:50c0:8003::215"),
}
var avatarAddrs = []netip.Addr{
	netip.MustParseAddr("185.199.108.133"), netip.MustParseAddr("185.199.109.133"), netip.MustParseAddr("185.199.110.133"), netip.MustParseAddr("185.199.111.133"),
	netip.MustParseAddr("2606:50c0:8000::154"), netip.MustParseAddr("2606:50c0:8001::154"), netip.MustParseAddr("2606:50c0:8002::154"), netip.MustParseAddr("2606:50c0:8003::154"),
}

// Shared Fastly edge addresses observed in DNS answers for other managed
// GitHub hosts (docs.github.com, opengraph.githubassets.com). Fastly serves
// every GitHub hostname on these edges, so raw, Release assets and avatars
// can use them as extra candidates when their usual .133 addresses time
// out. Each host still verifies its own TLS certificate and response body.
var fileEdgeAddrs = []netip.Addr{
	netip.MustParseAddr("185.199.108.154"), netip.MustParseAddr("185.199.109.154"),
	netip.MustParseAddr("185.199.110.154"), netip.MustParseAddr("185.199.111.154"),
}

// Individual public A and AAAA answers, not subnet expansions. See
// docs/pin-dns.md. The original four names have separate snapshots in route.
func auxiliary(host string, now time.Time) []netip.Addr {
	observed := time.Date(2026, 12, 15, 0, 0, 0, 0, time.UTC)
	if now.Before(observed.Add(-24*time.Hour)) || !now.Before(time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)) {
		return nil
	}
	var ips []netip.Addr
	switch host {
	case "github.githubassets.com":
		ips = assetAddrs
	case "raw.githubusercontent.com", "release-assets.githubusercontent.com":
		ips = fileEdgeAddrs
	case "avatars.githubusercontent.com":
		ips = append(append([]netip.Addr{}, avatarAddrs...), fileEdgeAddrs...)
	case "codeload.github.com":
		ips = []netip.Addr{
			netip.MustParseAddr("20.27.177.114"), netip.MustParseAddr("20.200.245.246"), netip.MustParseAddr("20.205.243.165"), netip.MustParseAddr("20.247.166.65"),
			netip.MustParseAddr("140.82.112.10"), netip.MustParseAddr("4.236.95.113"), netip.MustParseAddr("20.172.24.161"), netip.MustParseAddr("140.82.112.9"),
		}
	}
	return publicBatch(host, ips, now)
}
