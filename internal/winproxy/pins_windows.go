package winproxy

import (
	"net"
	"net/netip"
	"syscall"
	"unsafe"
)

var (
	bestInterface = systemProc("iphlpapi.dll", "GetBestInterfaceEx")
	bestRoute     = systemProc("iphlpapi.dll", "GetBestRoute2")
	ifEntry       = systemProc("iphlpapi.dll", "GetIfEntry2")
	unicast       = systemProc("iphlpapi.dll", "GetUnicastIpAddressEntry")
)

// DetectForPins preserves the same FlClash and proxy policy as Detect.
// In direct mode, stale DHCP addresses on disconnected adapters must not
// be mistaken for routes. Read the actual Windows routing policy without
// Wi-Fi location permissions, network probes or access to SSIDs.
func DetectForPins() State {
	s, ok := readSettings()
	if !ok {
		return blocked("无法读取 Windows 系统代理设置")
	}
	return pinState(decide(s, ownsProxy, net.Interfaces), windowsRoute)
}

// Windows IP Helper ABI, netioapi.h. Only the fields we need are named.
// SOCKADDR_INET holds either SOCKADDR_IN or SOCKADDR_IN6.
type sockIP = syscall.RawSockaddrInet6

func socketIP(ip netip.Addr) (s sockIP) {
	if ip.Is4() {
		v4 := (*syscall.RawSockaddrInet4)(unsafe.Pointer(&s))
		v4.Family, v4.Addr = syscall.AF_INET, ip.As4()
	} else {
		s.Family, s.Addr = syscall.AF_INET6, ip.As16()
	}
	return s
}

func nativeIP(s sockIP) netip.Addr {
	switch s.Family {
	case syscall.AF_INET:
		return netip.AddrFrom4((*syscall.RawSockaddrInet4)(unsafe.Pointer(&s)).Addr)
	case syscall.AF_INET6:
		return netip.AddrFrom16(s.Addr)
	}
	return netip.Addr{}
}

// MIB_IPFORWARD_ROW2.
type forwardRow struct {
	luid      uint64
	index     uint32
	_         [28]byte // IP_ADDRESS_PREFIX.Prefix (SOCKADDR_INET)
	routeBits uint8    // IP_ADDRESS_PREFIX.PrefixLength
	_         [3]byte
	next      sockIP
	_         [20]byte // site prefix length, lifetimes, metric and protocol
	loop      byte
	_         [11]byte
}

// MIB_IF_ROW2. Space for both fixed-length WCHAR names, address fields,
// link parameters and counters is required, even though they are unused.
type interfaceRow struct {
	luid    uint64
	index   uint32
	_       [16]byte
	_       [2][257]uint16
	_       uint32
	_       [2][32]byte
	_       uint32 // MTU
	kind    uint32
	_       [5]uint32
	_       byte // InterfaceAndOperStatusFlags, followed by 3 bytes of padding
	status  uint32
	_       uint32
	media   uint32
	network [16]byte
	_       uint32
	_       [20]uint64
}

// MIB_UNICASTIPADDRESS_ROW.
type unicastRow struct {
	address sockIP
	_       [4]byte
	luid    uint64
	_       [5]uint32
	prefix  byte
	skip    byte
	_       [2]byte
	dad     uint32
	_       uint32
	_       [8]byte
}

func windowsRoute(destination netip.Addr) pinRoute {
	for _, api := range []*syscall.LazyProc{bestInterface, bestRoute, ifEntry, unicast} {
		if api == nil || api.Find() != nil {
			return pinRoute{}
		}
	}
	dest := socketIP(destination)
	var row forwardRow
	var addr unicastRow
	// Ask Windows which interface would be used, then retrieve the route
	// for that interface. The specific gateway may vary by destination.
	var index uint32
	rc, _, _ := bestInterface.Call(uintptr(unsafe.Pointer(&dest)), uintptr(unsafe.Pointer(&index)))
	if rc != 0 || index == 0 {
		return pinRoute{}
	}
	rc, _, _ = bestRoute.Call(0, uintptr(index), 0, uintptr(unsafe.Pointer(&dest)), 0,
		uintptr(unsafe.Pointer(&row)), uintptr(unsafe.Pointer(&addr.address)))
	if rc != 0 || row.luid == 0 || row.index != index || row.loop != 0 {
		return pinRoute{}
	}
	iface := interfaceRow{luid: row.luid}
	rc, _, _ = ifEntry.Call(uintptr(unsafe.Pointer(&iface)))
	const (
		operUp            = 1
		mediaDisconnected = 2
		softwareLoopback  = 24
	)
	if rc != 0 || iface.status != operUp || iface.media == mediaDisconnected || iface.kind == softwareLoopback {
		return pinRoute{}
	}
	addr.luid = row.luid
	rc, _, _ = unicast.Call(uintptr(unsafe.Pointer(&addr)))
	const dadDeprecated = 3 // invalid, tentative and duplicate are unusable
	if rc != 0 || addr.skip != 0 || addr.dad < dadDeprecated {
		return pinRoute{}
	}
	return pinRoute{
		luid:      row.luid,
		routeBits: row.routeBits,
		network:   iface.network,
		source:    netip.PrefixFrom(nativeIP(addr.address), int(addr.prefix)),
		gateway:   nativeIP(row.next),
	}
}
