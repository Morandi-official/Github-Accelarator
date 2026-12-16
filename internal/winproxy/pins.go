package winproxy

import (
	"encoding/binary"
	"hash/maphash"
	"net/netip"
)

// A route is a snapshot of Windows' choice for one destination. Raw route
// fields never leave the process. pinState uses a process-local hash and
// CampusNetwork hashes the subnet rather than retaining a device address.
type pinRoute struct {
	luid      uint64
	routeBits uint8 // selected destination prefix length (zero for default)
	network   [16]byte
	source    netip.Prefix
	gateway   netip.Addr // unspecified for on-link or point-to-point routes
}

// These destinations are examples of the repository and asset networks.
// GetBestRoute2 is a local IP Helper query. It sends no packets and does
// not direct the downloader to any particular server.
var routeDestinations = [...]netip.Addr{
	netip.MustParseAddr("20.247.166.64"),
	netip.MustParseAddr("185.199.108.133"),
	netip.MustParseAddr("2606:50c0:8000::154"),
}

func pinState(state State, lookup func(netip.Addr) pinRoute) State {
	if state.Mode != "direct" {
		return state
	}
	var digest maphash.Hash
	digest.SetSeed(networkSeed)
	online := false
	for i, dst := range routeDestinations {
		path := lookup(dst)
		ip := path.source.Addr()
		if path.luid == 0 || !path.source.IsValid() || !ip.IsGlobalUnicast() || ip.BitLen() != dst.BitLen() {
			continue
		}
		// Include the destination index since loss of one family / path
		// must clear old pins even when the other family is still active.
		online = true
		digest.WriteByte(byte(i))
		var key [8]byte
		binary.LittleEndian.PutUint64(key[:], path.luid)
		digest.Write(key[:])
		digest.Write(path.network[:])
		digest.WriteByte(byte(path.source.Bits()))
		digest.WriteByte(path.routeBits) // losing the IPv6 default invalidates cached AAAA candidates
		addr := ip.As16()
		digest.Write(addr[:])
		gw := path.gateway.As16()
		digest.Write(gw[:])
	}
	if !online {
		return State{Mode: "offline", Detail: "未检测到可用的网络路由，联网后将自动重试。"}
	}
	state.network = digest.Sum64()
	return state
}
