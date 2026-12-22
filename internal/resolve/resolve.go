// Package resolve collects candidate addresses for a pre-approved GitHub hostname.
// The caller must still validate the hostname over TLS before selecting a route.
package resolve

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"slices"
	"strings"
	"time"
)

var special = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("100.64.0.0/10"), // carrier-grade NAT
	netip.MustParsePrefix("192.0.0.0/24"),
	netip.MustParsePrefix("192.0.2.0/24"),
	netip.MustParsePrefix("192.88.99.0/24"),
	netip.MustParsePrefix("198.18.0.0/15"), // benchmarks, including Clash fake IP
	netip.MustParsePrefix("198.51.100.0/24"),
	netip.MustParsePrefix("203.0.113.0/24"),
	netip.MustParsePrefix("240.0.0.0/4"),
	netip.MustParsePrefix("2001::/23"), // protocol assignments, including Teredo
	netip.MustParsePrefix("2001:db8::/32"),
	netip.MustParsePrefix("2002::/16"), // 6to4
	netip.MustParsePrefix("3fff::/20"),
}

// Keep exact observed addresses separate from special-use networks. A clean
// upgrade may need to remove, but never reuse, an old entry from this set.
var bogusAnswers = []netip.Addr{
	netip.MustParseAddr("46.82.174.68"),
	netip.MustParseAddr("159.106.121.75"),
	netip.MustParseAddr("37.61.54.158"),
	netip.MustParseAddr("59.24.3.173"),
	netip.MustParseAddr("203.98.7.65"),
	netip.MustParseAddr("159.24.3.173"),
}

// IsBogusAnswer only identifies individual known incorrect DNS answers.
func IsBogusAnswer(ip netip.Addr) bool {
	return slices.Contains(bogusAnswers, ip.Unmap())
}

var globalIPv6 = netip.MustParsePrefix("2000::/3")

// Public excludes local, special-use and known bogus GitHub DNS answers.
func Public(ip netip.Addr) bool {
	if ip.Zone() != "" {
		return false
	}
	ip = ip.Unmap()
	if !ip.IsGlobalUnicast() || ip.IsPrivate() || (ip.Is6() && !globalIPv6.Contains(ip)) || IsBogusAnswer(ip) {
		return false
	}
	for _, block := range special {
		if block.Contains(ip) {
			return false
		}
	}
	return true
}

// PublicForHost also rejects known asset-only backends for the repository
// and web aliases. A TLS SAN can include github.com even when the HTTP
// backend cannot serve it. Do not exclude entire shared CDN ranges.
func PublicForHost(host string, ip netip.Addr) bool {
	if !Public(ip) {
		return false
	}
	switch normalize(host) {
	case "github.com", "www.github.com", "gist.github.com":
		ip = ip.Unmap()
		return !slices.Contains(avatarAddrs, ip) && !slices.Contains(assetAddrs, ip) && !slices.Contains(fileEdgeAddrs, ip)
	default:
		return true
	}
}

// Direct HTTPS with default certificate checks. Never follow a resolver's
// redirect or send queries through the environment's HTTP proxy.
var dnsClient = &http.Client{
	Transport: &http.Transport{
		DialContext:            dialDNS,
		TLSHandshakeTimeout:    3 * time.Second,
		ForceAttemptHTTP2:      true,
		IdleConnTimeout:        30 * time.Second,
		MaxConnsPerHost:        4,
		MaxResponseHeaderBytes: 16 << 10,
	},
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
}

// Bootstrap independently of local DNS (e.g. Android without cgo). Only
// the TCP destination changes. HTTP Host, SNI and TLS verification use
// the resolver's original hostname.
const retryOnlyProvider = "doh.pub"

var providers = map[string][2]string{
	"dns.alidns.com": {"223.5.5.5", "2400:3200::1"},
	"dns.google":     {"8.8.8.8", "2001:4860:4860::8888"},
	// DNSPod publishes two A records for doh.pub and no AAAA record.
	retryOnlyProvider: {"1.12.12.12", "120.53.53.53"},
}

func dialDNS(ctx context.Context, network, address string) (net.Conn, error) {
	host, port, err := net.SplitHostPort(address)
	ips, known := providers[host]
	if err != nil || !known || port != "443" {
		return nil, fmt.Errorf("未知的 DNS 服务地址 %q", address)
	}
	d := net.Dialer{Timeout: 1500 * time.Millisecond}
	conn, err := d.DialContext(ctx, network, net.JoinHostPort(ips[0], port))
	if err != nil && ctx.Err() == nil {
		return d.DialContext(ctx, network, net.JoinHostPort(ips[1], port))
	}
	return conn, err
}

// Lookup uses the OS resolver except for Gist, which requires encrypted DNS.
// With doh enabled, it also asks AliDNS
// and Google Public DNS for both A and AAAA. A stalled resolver must not
// hold up the usable results from another resolver.
func Lookup(ctx context.Context, host string, doh bool) ([]netip.Addr, error) {
	return lookup(ctx, host, doh, net.DefaultResolver.LookupNetIP, dnsClient)
}

// Retry collects late responses after a failed TLS selection. A quick but
// incorrect address must not cut off slower encrypted sources. DNSPod is only
// queried on this second pass and only when the user enabled DoH.
func Retry(ctx context.Context, host string, doh bool) ([]netip.Addr, error) {
	return collect(ctx, host, doh, true, net.DefaultResolver.LookupNetIP, dnsClient)
}

type systemLookup func(context.Context, string, string) ([]netip.Addr, error)

const maxCandidates = 12

func lookup(parent context.Context, host string, doh bool, system systemLookup, client *http.Client) ([]netip.Addr, error) {
	return collect(parent, host, doh, false, system, client)
}

func collect(parent context.Context, host string, doh, retry bool, system systemLookup, client *http.Client) ([]netip.Addr, error) {
	if err := parent.Err(); err != nil {
		return nil, err
	}
	budget := 2500 * time.Millisecond
	if retry {
		budget = 3500 * time.Millisecond
		// Reserve a small window to use already completed responses before a
		// short caller deadline expires. Cancellation still discards all data.
		if deadline, ok := parent.Deadline(); ok {
			remaining := time.Until(deadline)
			if remaining > 0 {
				budget = min(budget, remaining-min(50*time.Millisecond, remaining/5))
			}
		}
	}
	ctx, cancel := context.WithTimeout(parent, budget)
	defer cancel()
	host = normalize(host)
	// One buffered slot per query allows late results to finish after cancellation.
	type response struct {
		ips       []netip.Addr
		encrypted bool
	}
	results := make(chan response, 1+2*len(providers))
	pending := 0
	if host != "gist.github.com" {
		pending++
		go func() {
			ips, _ := system(ctx, "ip", host+".")
			results <- response{ips: ips}
		}()
	} else if !doh {
		return nil, fmt.Errorf("gist.github.com 需要加密 DNS，已跳过系统解析")
	}
	if doh {
		for provider := range providers {
			if provider == retryOnlyProvider && !retry {
				continue
			}
			endpoint := "https://" + provider + "/resolve"
			for _, typ := range []int{1, 28} {
				pending++
				go func() {
					results <- response{ips: queryDNS(ctx, client, endpoint, host, typ, false), encrypted: true}
				}()
			}
		}
	}

	var grace <-chan time.Time
	var fastDeadline time.Time
	var haveDoH bool
	var batches [][]netip.Addr
	var wwwSystem []netip.Addr
collect:
	for pending > 0 {
		select {
		case result := <-results:
			pending--
			batch := publicBatch(host, result.ips, time.Now())
			if len(batch) == 0 {
				continue
			}
			if host == "www.github.com" && !result.encrypted {
				wwwSystem = batch
			} else {
				batches = append(batches, batch)
			}
			if retry {
				continue
			}
			// A plausible public IP from campus DNS can still be incorrect.
			// Wait longer for one usable encrypted response, then give
			// sibling A/AAAA replies a short chance to catch up.
			if grace == nil {
				fastDeadline = time.Now().Add(250 * time.Millisecond)
				grace = time.After(900 * time.Millisecond)
			}
			if result.encrypted && !haveDoH {
				haveDoH = true
				grace = time.After(max(30*time.Millisecond, time.Until(fastDeadline)))
			}
		case <-grace:
			break collect
		case <-ctx.Done():
			break collect
		}
	}
	if err := parent.Err(); err != nil {
		return nil, err
	}
	if len(wwwSystem) > 0 {
		batches = append(batches, wwwSystem)
	}
	if len(batches) == 0 {
		return nil, fmt.Errorf("%s 未解析到可用的公网地址", host)
	}
	return interleave(batches), nil
}

func publicBatch(host string, ips []netip.Addr, now time.Time) []netip.Addr {
	var batch []netip.Addr
	seen := make(map[netip.Addr]bool)
	for _, ip := range ips {
		if !PublicForHost(host, ip) || seen[ip.Unmap()] || host == "gist.github.com" && !InWebSnapshot(ip, now) {
			continue
		}
		ip = ip.Unmap()
		seen[ip] = true
		batch = append(batch, ip)
		if len(batch) == maxCandidates {
			break
		}
	}
	return batch
}

// Take one candidate per response per round. Even a huge system DNS reply
// cannot exhaust the global limit before encrypted answers get a turn.
func interleave(batches [][]netip.Addr) []netip.Addr {
	seen := make(map[netip.Addr]bool)
	var out []netip.Addr
	for i := range maxCandidates {
		for _, batch := range batches {
			if i < len(batch) && !seen[batch[i]] {
				seen[batch[i]] = true
				out = append(out, batch[i])
				if len(out) == maxCandidates {
					return out
				}
			}
		}
	}
	return out
}

func queryDNS(ctx context.Context, client *http.Client, endpoint, host string, typ int, hint bool) []netip.Addr {
	kind := "A"
	if typ == 28 {
		kind = "AAAA"
	}
	target := endpoint + "?name=" + url.QueryEscape(host) + "&type=" + kind
	if hint {
		target += "&edns_client_subnet=168.95.1.0/24"
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return nil
	}
	req.Header.Set("Accept", "application/dns-json")
	resp, err := client.Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil
	}
	const limit = 32 << 10
	body, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil || len(body) > limit {
		return nil
	}
	return answers(body, host, typ)
}

func normalize(name string) string {
	return strings.ToLower(strings.TrimSuffix(name, "."))
}

type record struct {
	Name string
	Type int
	Data string
}

func answers(body []byte, host string, typ int) []netip.Addr {
	var msg struct {
		Status   *int
		TC       bool
		Question json.RawMessage
		Answer   []record
	}
	if json.Unmarshal(body, &msg) != nil || msg.Status == nil || *msg.Status != 0 || msg.TC {
		return nil
	}
	// AliDNS returns one object, Google and DNSPod a one-element array.
	var questions []record
	if json.Unmarshal(msg.Question, &questions) != nil {
		var q record
		if json.Unmarshal(msg.Question, &q) != nil {
			return nil
		}
		questions = []record{q}
	}
	if len(questions) != 1 || normalize(questions[0].Name) != host || questions[0].Type != typ {
		return nil
	}
	// Follow only CNAMEs starting at the requested name. Never accept a
	// public address from an unrelated record in the same response.
	aliases := map[string]string{}
	for _, rr := range msg.Answer {
		if rr.Type == 5 {
			owner, target := normalize(rr.Name), normalize(rr.Data)
			if old, ok := aliases[owner]; ok && old != target {
				return nil
			}
			aliases[owner] = target
		}
	}
	for depth := 0; ; depth++ {
		next, ok := aliases[host]
		if !ok {
			break
		}
		if next == "" || depth == 8 {
			return nil
		}
		host = next
	}
	var ips []netip.Addr
	for _, rr := range msg.Answer {
		if rr.Type != typ || normalize(rr.Name) != host {
			continue
		}
		ip, err := netip.ParseAddr(rr.Data)
		if err == nil && !ip.Is4In6() && ip.Is4() == (typ == 1) {
			ips = append(ips, ip)
		}
	}
	return ips
}
