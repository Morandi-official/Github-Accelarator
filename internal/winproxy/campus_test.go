// SPDX-License-Identifier: GPL-3.0-only
package winproxy

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestCampusNetworkIdentityAndIPv6Default(t *testing.T) {
	v4 := pinRoute{luid: 4, network: [16]byte{7}, source: netip.MustParsePrefix("192.168.22.34/24"), gateway: netip.MustParseAddr("192.168.22.1")}
	v6 := pinRoute{luid: 4, network: [16]byte{7}, source: netip.MustParsePrefix("2606:50c0:8010::2/64"), gateway: netip.MustParseAddr("fe80::2")}
	key := func(a, b pinRoute) (string, bool) {
		return campusNetwork(func(dst netip.Addr) pinRoute {
			if dst.Is6() {
				return b
			}
			return a
		})
	}
	if k, dual := key(pinRoute{}, pinRoute{}); k != "" || dual {
		t.Fatal("offline must not share a cache")
	}
	base, dual := key(v4, pinRoute{})
	if !validNetworkKey(base) || dual {
		t.Fatal("IPv4-only")
	}
	both, dual := key(v4, v6)
	if !validNetworkKey(both) || !dual || base == both {
		t.Fatal("IPv6 path missing")
	}
	if k, dual := key(pinRoute{}, v6); k == both || !validNetworkKey(k) || !dual {
		t.Fatal("IPv6-only")
	}
	renewed := v4
	renewed.source = netip.MustParsePrefix("192.168.22.82/24")
	if k, _ := key(renewed, v6); k != both {
		t.Fatal("new DHCP lease should not lose peer history")
	}
	for _, change := range []func(*pinRoute){
		func(v *pinRoute) { v.luid++ },
		func(v *pinRoute) { v.network[7]++ },
		func(v *pinRoute) { v.gateway = v.gateway.Next() },
		func(v *pinRoute) { v.source = netip.MustParsePrefix("192.168.21.34/24") },
		func(v *pinRoute) { v.source = netip.MustParsePrefix("192.168.22.34/25") },
	} {
		other := v4
		change(&other)
		if k, _ := key(other, v6); k == both {
			t.Fatal("failed to distinguish routes")
		}
	}
	for _, source := range []string{"fe80::2/64", "fd10::2/64", "::1/128", "2001:db8::1/64", "::ffff:192.168.1.22/120", "10.0.0.2/24"} {
		other := v6
		other.source = netip.MustParsePrefix(source)
		if k, dual := key(v4, other); k != base || dual {
			t.Fatalf("IPv6 incorrectly enabled for %s", source)
		}
	}
	narrow := v6
	narrow.routeBits = 48
	if k, dual := key(v4, narrow); k != base || dual {
		t.Fatal("a narrow IPv6 rule is not a default route")
	}
}

func peerHistory(data []byte, key string, verified map[string][]netip.Addr, now time.Time) (map[string][]netip.Addr, []byte) {
	entries, _, encoded := mergePeers(data, key, verified, webMark{}, now)
	return entries, encoded
}

func TestPeerHistoryIndependentExpiryAndNetworkIsolation(t *testing.T) {
	now := time.Unix(1800000000, 0)
	a, b := strings.Repeat("a", 64), strings.Repeat("b", 64)
	old := netip.MustParseAddr("20.205.243.166")
	newer := netip.MustParseAddr("140.82.114.3")
	h := func(ip netip.Addr) map[string][]netip.Addr { return map[string][]netip.Addr{"github.com": {ip}} }
	_, saved := peerHistory(nil, a, h(old), now)
	got, saved := peerHistory(saved, b, h(newer), now.Add(time.Hour))
	if !slices.Equal(got["github.com"], []netip.Addr{newer}) {
		t.Fatal("other network leaked")
	}
	got, saved = peerHistory(saved, a, h(newer), now.Add(8*time.Hour))
	if !slices.Equal(got["github.com"], []netip.Addr{newer, old}) {
		t.Fatal("newest first", got)
	}
	got, saved = peerHistory(saved, a, nil, now.Add(23*time.Hour))
	if len(got["github.com"]) != 2 {
		t.Fatal("early expiry")
	}
	got, saved = peerHistory(saved, a, nil, now.Add(24*time.Hour))
	if !slices.Equal(got["github.com"], []netip.Addr{newer}) || bytes.Contains(saved, []byte(old.String())) {
		t.Fatal("stale peer renewed by read or unrelated write")
	}
	got, saved = peerHistory(saved, a, h(newer), now.Add(25*time.Hour))
	if len(got["github.com"]) != 1 || bytes.Contains(saved, []byte(b)) {
		t.Fatal("duplicate or stale network")
	}
	got, saved = peerHistory(saved, a, nil, now.Add(48*time.Hour))
	if len(got["github.com"]) != 1 {
		t.Fatal("fresh peer lost")
	}
	got, saved = peerHistory(saved, a, nil, now.Add(49*time.Hour))
	if len(got) != 0 || string(saved) != "[]" {
		t.Fatal("expired network retained")
	}
}

func TestPeerHistoryUntrustedRegistry(t *testing.T) {
	now := time.Unix(1800000000, 0)
	key := strings.Repeat("f", 64)
	ip := netip.MustParseAddr("20.205.243.166")
	const host = "github.com"
	for _, k := range []string{"", "path\\other", strings.Repeat("z", 64), strings.Repeat("f", 65)} {
		if validNetworkKey(k) {
			t.Fatal("invalid network identifier")
		}
	}
	rows := []peerStamp{
		{key, host, ip, now.Unix() + 1},
		{key, host, netip.MustParseAddr("127.0.0.73"), now.Unix()},
		{key, host, netip.MustParseAddr("198.18.0.7"), now.Unix()},
		{key, host, netip.MustParseAddr("10.0.0.7"), now.Unix()},
		{key, "GITHUB.com", ip, now.Unix()},
		{key, "example.test", ip, now.Unix()},
		{"not-a-key", host, ip, now.Unix()},
	}
	data, _ := json.Marshal(rows)
	got, encoded := peerHistory(data, key, nil, now)
	if len(got) != 0 || string(encoded) != "[]" {
		t.Fatal("untrusted entries accepted")
	}
	for _, bad := range [][]byte{[]byte("[{"), make([]byte, maxPeerBytes+1)} {
		got, _ := peerHistory(bad, key, nil, now)
		if len(got) > 0 {
			t.Fatal("bad data accepted")
		}
	}
	verified := map[string][]netip.Addr{host: {ip, netip.MustParseAddr("::ffff:20.205.243.166")}}
	got, _ = peerHistory(nil, key, verified, now)
	if !slices.Equal(got[host], []netip.Addr{ip}) {
		t.Fatal("duplicate mapped peer")
	}
}

func TestPeerHistoryBounds(t *testing.T) {
	now := time.Unix(1800000000, 0)
	var ips []netip.Addr
	for i := 1; i <= 20; i++ {
		ips = append(ips, netip.MustParseAddr(fmt.Sprintf("140.82.114.%d", i)))
	}
	var data []byte
	for i := 0; i < 8; i++ {
		key := fmt.Sprintf("%064x", i)
		_, data = peerHistory(data, key, map[string][]netip.Addr{"github.com": ips}, now.Add(time.Duration(i)*time.Minute))
	}
	var rows []peerStamp
	if err := json.Unmarshal(data, &rows); err != nil || len(rows) != maxPeerNetworks*maxPeersPerName {
		t.Fatalf("unexpected registry size %d: %v", len(rows), err)
	}
	for _, row := range rows {
		if row.At < now.Add(4*time.Minute).Unix() {
			t.Fatal("kept oldest network")
		}
	}
}

func TestWebPartialHistory(t *testing.T) {
	const web = "github.com"
	now := time.Unix(1800000000, 0)
	key, other := strings.Repeat("a", 64), strings.Repeat("b", 64)
	ip := netip.MustParseAddr("20.205.243.166")
	mapped := netip.MustParseAddr("::ffff:20.205.243.166")
	legacy, _ := json.Marshal([]peerStamp{{key, web, ip, now.Unix()}})
	got, partials, data := mergePeers(legacy, key, nil, webMark{}, now)
	if len(partials) != 0 || !slices.Equal(got[web], []netip.Addr{ip}) || !bytes.Equal(data, legacy) {
		t.Fatal("legacy registry format changed")
	}
	got, partials, data = mergePeers(data, key, nil, webMark{mapped, true}, now)
	if !slices.Equal(partials, []netip.Addr{ip}) || !slices.Equal(got[web], partials) {
		t.Fatal("partial hint was not canonicalized")
	}
	// A successful TLS heartbeat must not clear the stalled body, nor
	// extend the stall's own lifetime. Other networks can reuse this IP.
	update := map[string][]netip.Addr{web: {ip}, "api.github.com": {ip}}
	_, data = peerHistory(data, key, update, now.Add(8*time.Hour))
	_, data = peerHistory(data, other, update, now.Add(9*time.Hour))
	_, partials, data = mergePeers(data, other, nil, webMark{}, now.Add(10*time.Hour))
	if len(partials) != 0 {
		t.Fatal("partial marker leaked across networks")
	}
	_, partials, data = mergePeers(data, key, nil, webMark{}, now.Add(23*time.Hour))
	if !slices.Equal(partials, []netip.Addr{ip}) {
		t.Fatal("TLS update or read lost partial hint")
	}
	got, partials, data = mergePeers(data, key, nil, webMark{}, now.Add(24*time.Hour))
	if len(partials) != 0 || !slices.Equal(got[web], []netip.Addr{ip}) || bytes.Contains(data, []byte("partialAt")) {
		t.Fatal("partial was renewed by a heartbeat")
	}
	_, partials, data = mergePeers(data, key, nil, webMark{ip, true}, now.Add(25*time.Hour))
	if len(partials) != 1 {
		t.Fatal("second mark lost")
	}
	got, partials, data = mergePeers(data, key, nil, webMark{mapped, false}, now.Add(25*time.Hour))
	if len(partials) != 0 || !slices.Equal(got[web], []netip.Addr{ip}) || bytes.Contains(data, []byte("partialAt")) {
		t.Fatal("successful body did not clear only the marker")
	}
}

func TestWebPartialBoundsAndExpiry(t *testing.T) {
	now := time.Unix(1800000000, 0)
	var data []byte
	var last string
	for i := 0; i < 6; i++ {
		last = fmt.Sprintf("%064x", i)
		for j := 1; j <= 16; j++ {
			ip := netip.MustParseAddr(fmt.Sprintf("140.82.114.%d", j))
			// Several completions within the same second.
			got, partial, next := mergePeers(data, last, nil, webMark{ip, true}, now)
			if len(partial) != min(j, maxPeersPerName) || !slices.Equal(partial, got["github.com"]) || partial[0] != ip {
				t.Fatalf("lost newest partial peer or exceeded cap %s %v", ip, partial)
			}
			data = next
		}
	}
	var rows []peerRecord
	if err := json.Unmarshal(data, &rows); err != nil || len(rows) != maxPeerNetworks*maxPeersPerName {
		t.Fatal("unbounded partial cache", len(rows), err)
	}
	got, partials, data := mergePeers(data, last, nil, webMark{}, now.Add(24*time.Hour))
	if len(partials) != 0 || len(got) != 0 || string(data) != "[]" {
		t.Fatal("stale marks retained")
	}
}

func TestWebPartialsRejectUntrustedHints(t *testing.T) {
	now := time.Unix(1800000000, 0)
	key := strings.Repeat("c", 64)
	ip := netip.MustParseAddr("140.82.114.3")
	for _, bad := range []netip.Addr{{}, netip.MustParseAddr("127.0.0.73"), netip.MustParseAddr("10.1.2.3"), netip.MustParseAddr("198.18.0.1"), netip.MustParseAddr("2606:50c0:8010::2%7")} {
		got, partials, data := mergePeers(nil, key, nil, webMark{bad, true}, now)
		if len(partials) != 0 || len(got) != 0 || len(data) != 0 {
			t.Fatal("accepted non-public mark", bad)
		}
	}
	for _, row := range []peerRecord{
		{peerStamp{key, "api.github.com", ip, now.Unix()}, now.Unix()},
		{peerStamp{key, "github.com", ip, now.Unix() - 30}, now.Unix()},
		{peerStamp{key, "github.com", ip, now.Unix() + 30}, now.Unix()},
		{peerStamp{key, "github.com", ip, now.Unix()}, now.Add(-24 * time.Hour).Unix()},
		{peerStamp{key, "github.com", netip.MustParseAddr("127.0.0.73"), now.Unix()}, now.Unix()},
	} {
		raw, _ := json.Marshal([]peerRecord{row})
		_, partials, encoded := mergePeers(raw, key, map[string][]netip.Addr{"github.com": {ip}}, webMark{}, now)
		if len(partials) != 0 || bytes.Contains(encoded, []byte("partialAt")) {
			t.Fatal("accepted untrusted hint", row)
		}
	}
}
