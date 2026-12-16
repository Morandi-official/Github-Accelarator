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
func peerHistory(data []byte, key string, verified map[string][]netip.Addr, now time.Time) (map[string][]netip.Addr, []byte) {
	if !validNetworkKey(key) {
		return nil, nil
	}
	var rows []peerStamp
	if len(data) > maxPeerBytes || json.Unmarshal(data, &rows) != nil {
		rows = nil
	}
	for host, ips := range verified {
		for _, ip := range ips {
			rows = append(rows, peerStamp{key, host, ip, now.Unix()})
		}
	}
	slices.SortStableFunc(rows, func(a, b peerStamp) int {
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
	kept := rows[:0]
	cutoff := now.Add(-24 * time.Hour).Unix()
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
		hosts[row.Host] = append(ips, row.IP)
		kept = append(kept, row)
	}
	if len(kept) == 0 && len(data) == 0 {
		return nil, nil
	}
	encoded, err := json.Marshal(kept)
	if err != nil || len(encoded) > maxPeerBytes {
		return networks[key], nil
	}
	return networks[key], encoded
}
