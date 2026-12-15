// SPDX-License-Identifier: GPL-3.0-only
package winproxy

import (
	"net/netip"
	"syscall"
	"unsafe"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// BrowserTCP observes existing browser sockets to the pinned web IP on
// port 443. It never opens a connection or inspects traffic or URLs.
func BrowserTCP(ip netip.Addr) BrowserState {
	const ownerPIDConnections = 4 // TCP_TABLE_OWNER_PID_CONNECTIONS
	if !resolve.Public(ip) || tcpTable == nil || tcpTable.Find() != nil {
		return BrowserState{}
	}
	family := uintptr(syscall.AF_INET)
	if ip.Unmap().Is6() {
		family = syscall.AF_INET6
	}
	size := uint32(32 << 10)
	for attempt := 0; attempt < 3 && size >= 4 && size <= maxBrowserTable; attempt++ {
		buf := make([]byte, size)
		rc, _, _ := tcpTable.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)), 0, family, ownerPIDConnections, 0)
		if rc == 0 && size <= uint32(len(buf)) {
			defer clear(buf)
			return browserRows(ip, buf[:size], processName)
		}
		clear(buf)
		if rc != uintptr(syscall.ERROR_INSUFFICIENT_BUFFER) {
			break
		}
	}
	return BrowserState{}
}
