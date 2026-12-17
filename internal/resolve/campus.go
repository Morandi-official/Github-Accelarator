// SPDX-License-Identifier: GPL-3.0-only
package resolve

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

// CampusBatch records provenance, never authority. Even a plausible public
// address from multiple sources must be verified for the original TLS name.
type CampusBatch struct {
	Source string
	IPs    []netip.Addr
}

type campusProvider struct {
	host, path, source string
	addresses          [2]string
}

var campusProviders = [...]campusProvider{
	{"dns.alidns.com", "/resolve", "AliDNS", providers["dns.alidns.com"]},
	{retryOnlyProvider, "/resolve", "DNSPod", providers[retryOnlyProvider]},
	{"dns.google", "/resolve", "Google", providers["dns.google"]},
	{"cloudflare-dns.com", "/dns-query", "Cloudflare", [2]string{"1.1.1.1", "2606:4700:4700::1111"}},
}

// Keep separate connection pools so an IPv4-only network cannot reuse a
// previous network's IPv6 socket. Never resolve a DoH server through the OS.
func campusClient(ipv6 bool) *http.Client {
	tr := dnsClient.Transport.(*http.Transport).Clone()
	tr.DialContext = func(ctx context.Context, network, address string) (net.Conn, error) {
		for _, p := range campusProviders {
			if address != p.host+":443" {
				continue
			}
			dialer := net.Dialer{Timeout: 1100 * time.Millisecond}
			conn, err := dialer.DialContext(ctx, network, net.JoinHostPort(p.addresses[0], "443"))
			if err == nil || ctx.Err() != nil || (!ipv6 && !netip.MustParseAddr(p.addresses[1]).Is4()) {
				return conn, err
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(p.addresses[1], "443"))
		}
		return nil, errors.New("未知的 DNS 服务地址")
	}
	return &http.Client{Transport: tr, CheckRedirect: dnsClient.CheckRedirect}
}

var (
	campus4    = campusClient(false)
	campusDual = campusClient(true)
	// One shared cap across names, refreshes and overlapping route changes.
	campusSlots = make(chan struct{}, 32)
	// Windows DnsQuery is synchronous. Keep its outstanding calls bounded
	// separately so a stalled campus DNS cannot starve the HTTPS workers.
	campusSystemSlots = make(chan struct{}, 10)
)

// Campus collects the OS answer alongside independent encrypted sources.
// Gist is encrypted-only. A stale web snapshot disables Gist discovery.
// Missing IPv6 routes suppress both AAAA and IPv6 bootstrap connections.
func Campus(ctx context.Context, host string, ipv6 bool) []CampusBatch {
	client := campus4
	if ipv6 {
		client = campusDual
	}
	return campus(ctx, host, ipv6, campusSystem, client, time.Now(), 2*time.Second)
}

func primaryName(host string) bool {
	switch host {
	case "github.com", "api.github.com", "raw.githubusercontent.com", "release-assets.githubusercontent.com",
		"avatars.githubusercontent.com", "github.githubassets.com", "codeload.github.com":
		return true
	}
	return false
}

func campus(parent context.Context, host string, ipv6 bool, system systemLookup, client *http.Client, now time.Time, budget time.Duration) []CampusBatch {
	if parent.Err() != nil || !tunnel.Allowed(host) || host != strings.ToLower(host) || host == "gist.github.com" && !webSnapshotCurrent(now) {
		return nil
	}
	ctx, cancel := context.WithTimeout(parent, budget)
	defer cancel()
	// Each family is its own batch. Present all A sources before AAAA, in
	// stable order independent of latency, including the untrusted OS answer.
	const sources = len(campusProviders)
	type answer struct {
		index int
		batch CampusBatch
	}
	const familySize = 1 + sources
	var batches [2 * familySize]CampusBatch
	results := make(chan answer, len(batches))
	pending := 0
	launch := func(index int, label string, lookup func() []netip.Addr) {
		pending++
		go func() {
			slots := campusSlots
			if index%familySize == 0 {
				slots = campusSystemSlots
			}
			var ips []netip.Addr
			select {
			case slots <- struct{}{}:
				if ctx.Err() == nil {
					ips = lookup()
				}
				<-slots
			case <-ctx.Done():
			}
			results <- answer{index, CampusBatch{label, publicBatch(host, ips, now)}}
		}()
	}
	askSystem := func(index int, family string) {
		launch(index, "系统 DNS", func() []netip.Addr {
			ips, _ := system(ctx, family, host+".")
			return ips
		})
	}
	if host != "gist.github.com" {
		askSystem(0, "ip4")
		if ipv6 {
			askSystem(familySize, "ip6")
		}
	}
	ask := func(i int) {
		p := campusProviders[i]
		endpoint := "https://" + p.host + p.path
		launch(1+i, p.source, func() []netip.Addr { return queryDNS(ctx, client, endpoint, host, 1, false) })
		if ipv6 {
			launch(1+familySize+i, p.source, func() []netip.Addr { return queryDNS(ctx, client, endpoint, host, 28, false) })
		}
	}
	var backup <-chan time.Time
	second := -1
	if primaryName(host) {
		for i := range campusProviders {
			ask(i)
		}
	} else {
		// Extended names have limited traffic. Rotate a single primary by
		// name and time, with a second provider only if slow or empty.
		i := int(now.Unix() / 300)
		for _, b := range []byte(host) {
			i += int(b)
		}
		i &= 3
		second = (i + 1) % 2 // DNSPod for AliDNS/Google, AliDNS for DNSPod/Cloudflare
		if host == "gist.github.com" {
			// Prefer DNSPod and rotate the independent fallback.
			i, second = 1, 2+i%2
		}
		ask(i)
		backup = time.After(budget / 4)
	}
	startBackup := func() {
		if second >= 0 {
			ask(second)
		}
		backup = nil
		second = -1
	}
	var systemPending int
	if host != "gist.github.com" {
		systemPending = 1
		if ipv6 {
			systemPending = 2
		}
	}
	encrypted := 0
	var settle <-chan time.Time
	settleDelay := min(budget/2, 200*time.Millisecond)
	early := primaryName(host)
collect:
	for pending > 0 {
		select {
		case a := <-results:
			pending--
			batches[a.index] = a.batch
			if a.index%familySize == 0 {
				systemPending--
			} else if len(a.batch.IPs) > 0 {
				encrypted++
			}
			if a.index%familySize != 0 && len(a.batch.IPs) > 0 {
				backup = nil
				second = -1
			}
			if pending == 0 {
				startBackup()
			}
			// Primary names launch every source at once. Once independent
			// answers are in, give the remaining fast providers a short
			// settle window instead of waiting for blocked DoH endpoints
			// to consume the whole budget: on campus networks Google and
			// Cloudflare time out at 2 s while AliDNS and DNSPod answer in
			// about 60 ms, which previously delayed every first connection
			// of a short-lived download by about two seconds per host.
			if early && settle == nil && (encrypted >= 2 || encrypted >= 1 && systemPending == 0) {
				settle = time.After(settleDelay)
			}
		case <-settle:
			break collect
		case <-backup:
			startBackup()
		case <-ctx.Done():
			break collect
		}
	}
	if parent.Err() != nil {
		return nil
	}
	// Keep www system answers as fallbacks after DoH in each family.
	if host == "www.github.com" {
		for base := 0; base < len(batches); base += familySize {
			family := batches[base : base+familySize]
			os := family[0]
			copy(family, family[1:])
			family[len(family)-1] = os
		}
	}
	var out []CampusBatch
	for _, batch := range append(batches[:], CampusBatch{"内置", auxiliary(host, now)}) {
		if !ipv6 {
			batch.IPs = slices.DeleteFunc(batch.IPs, func(ip netip.Addr) bool { return !ip.Is4() })
		}
		if len(batch.IPs) > 0 {
			out = append(out, batch)
		}
	}
	return out
}

// Encrypted reports whether this is one of the fixed DoH sources.
func (b CampusBatch) Encrypted() bool {
	return slices.ContainsFunc(campusProviders[:], func(provider campusProvider) bool { return provider.source == b.Source })
}

// Ranges already covered by netip.Addr classifications in Public; here
// the entire prefix must be public, including any nested private ranges.
var privateV4 = [...]netip.Prefix{
	netip.MustParsePrefix("10.0.0.0/8"),
	netip.MustParsePrefix("127.0.0.0/8"),
	netip.MustParsePrefix("169.254.0.0/16"),
	netip.MustParsePrefix("172.16.0.0/12"),
	netip.MustParsePrefix("192.168.0.0/16"),
	netip.MustParsePrefix("224.0.0.0/4"),
}

// PublicPrefix rejects prefixes overlapping any special-use range. It is
// only used for optional metadata, never to generate more candidate IPs.
func PublicPrefix(p netip.Prefix) bool {
	if !p.IsValid() || p.Addr().Is4In6() || !Public(p.Masked().Addr()) {
		return false
	}
	if slices.ContainsFunc(bogusAnswers, p.Contains) {
		return false
	}
	for _, blocked := range special {
		if blocked.Overlaps(p) {
			return false
		}
	}
	for _, private := range privateV4 {
		if private.Overlaps(p) {
			return false
		}
	}
	return p.Addr().Is4() || p.Bits() >= globalIPv6.Bits()
}
