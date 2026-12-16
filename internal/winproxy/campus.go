// SPDX-License-Identifier: GPL-3.0-only
package winproxy

import (
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

// Hash route identities, never Wi-Fi names, hardware addresses or host bits.
// Unlike pinState this survives a restart and a new lease in the same subnet.
func campusNetwork(lookup func(netip.Addr) pinRoute) (key string, ipv6 bool) {
	digest := sha256.New()
	digest.Write([]byte("Github-Accelarator campus v1"))
	online := false
	for i, dst := range routeDestinations {
		path := lookup(dst)
		source := path.source.Addr()
		if path.luid == 0 || !path.source.IsValid() || !source.IsGlobalUnicast() || source.BitLen() != dst.BitLen() || source.Is4In6() {
			continue
		}
		if dst.Is6() {
			// Link-local, ULA and narrow VPN routes are not a global
			// IPv6 default. Skip both AAAA and v6 bootstrap on these.
			if path.routeBits != 0 || !resolve.Public(source) {
				continue
			}
			ipv6 = true
		}
		online = true
		digest.Write([]byte{byte(i), byte(path.source.Bits())})
		var luid [8]byte
		binary.LittleEndian.PutUint64(luid[:], path.luid)
		digest.Write(luid[:])
		digest.Write(path.network[:])
		subnet := path.source.Masked().Addr().As16()
		gateway := path.gateway.As16()
		digest.Write(subnet[:])
		digest.Write(gateway[:])
	}
	if !online {
		return "", false
	}
	return hex.EncodeToString(digest.Sum(nil)), ipv6
}

// Only verified peer addresses supplied by the controller are saved. The
// registry is user-writable. Treat all loaded peers as untrusted DNS seeds,
// never as proof of identity, reachability or a recent TLS handshake.
type peerStamp struct {
	Network string     `json:"network"`
	Host    string     `json:"host"`
	IP      netip.Addr `json:"ip"`
	At      int64      `json:"at"`
}

// Older CampusPeersV1 rows have no partialAt. A partial response is a
// scheduling hint for github.com only, never proof of a working endpoint.
type peerRecord struct {
	peerStamp
	PartialAt int64 `json:"partialAt,omitempty"`
}

type webMark struct {
	ip      netip.Addr
	partial bool
}

const (
	maxPeerBytes    = 384 << 10
	maxPeerNetworks = 4
	maxPeersPerName = 12
)

func validNetworkKey(key string) bool {
	if len(key) != sha256.Size*2 || key != strings.ToLower(key) {
		return false
	}
	_, err := hex.DecodeString(key)
	return err == nil
}

// Expire each (network, hostname, IP) independently. Looking up a seed or
// saving a different peer never renews the seed's lifetime.
func mergePeers(data []byte, key string, verified map[string][]netip.Addr, mark webMark, now time.Time) (map[string][]netip.Addr, []netip.Addr, []byte) {
	if !validNetworkKey(key) {
		return nil, nil, nil
	}
	var rows []peerRecord
	if len(data) > maxPeerBytes || json.Unmarshal(data, &rows) != nil {
		rows = nil
	}
	const web = "github.com"
	cutoff := now.Add(-24 * time.Hour).Unix()
	// A later TLS-only SavePeers may refresh At but cannot dismiss or
	// prolong a previous stalled-body observation. Drop forged timestamps.
	partialAt := map[netip.Addr]int64{}
	for i, row := range rows {
		if row.Host != web || row.PartialAt <= cutoff || row.PartialAt > row.At || row.At > now.Unix() {
			rows[i].PartialAt = 0
			continue
		}
		if row.Network == key && resolve.Public(row.IP) {
			ip := row.IP.Unmap()
			partialAt[ip] = max(partialAt[ip], row.PartialAt)
		}
	}
	for host, ips := range verified {
		for _, ip := range ips {
			rows = append(rows, peerRecord{peerStamp: peerStamp{key, host, ip, now.Unix()}})
		}
	}
	if resolve.Public(mark.ip) {
		ip := mark.ip.Unmap()
		if mark.partial {
			partialAt[ip] = now.Unix()
			// A newly verified candidate wins a tie with an old record when
			// several probes finish during the same second at the 12-IP cap.
			rows = slices.Insert(rows, 0, peerRecord{peerStamp: peerStamp{key, web, ip, now.Unix()}})
		} else {
			delete(partialAt, ip)
		}
	}
	slices.SortStableFunc(rows, func(a, b peerRecord) int {
		if a.At > b.At {
			return -1
		}
		if a.At < b.At {
			return 1
		}
		if a.Network == key && b.Network != key {
			return -1
		}
		if a.Network != key && b.Network == key {
			return 1
		}
		return 0
	})
	networks := map[string]map[string][]netip.Addr{}
	var partials []netip.Addr
	kept := rows[:0]
	for _, row := range rows {
		if row.At <= cutoff || row.At > now.Unix() || !validNetworkKey(row.Network) || !tunnel.Allowed(row.Host) || row.Host != strings.ToLower(row.Host) || !resolve.Public(row.IP) {
			continue
		}
		hosts := networks[row.Network]
		if hosts == nil {
			if len(networks) >= maxPeerNetworks {
				continue
			}
			hosts = map[string][]netip.Addr{}
			networks[row.Network] = hosts
		}
		row.IP = row.IP.Unmap()
		ips := hosts[row.Host]
		if len(ips) >= maxPeersPerName || slices.Contains(ips, row.IP) {
			continue
		}
		if row.Network == key && row.Host == web {
			row.PartialAt = partialAt[row.IP]
			if row.PartialAt != 0 {
				partials = append(partials, row.IP)
			}
		}
		hosts[row.Host] = append(ips, row.IP)
		kept = append(kept, row)
	}
	if len(kept) == 0 && len(data) == 0 {
		return nil, nil, nil
	}
	encoded, err := json.Marshal(kept)
	if err != nil || len(encoded) > maxPeerBytes {
		return networks[key], partials, nil
	}
	return networks[key], partials, encoded
}
