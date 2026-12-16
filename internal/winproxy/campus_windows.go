// SPDX-License-Identifier: GPL-3.0-only
package winproxy

import (
	"bytes"
	"net/netip"
	"sync"
	"syscall"
	"time"
	"unsafe"
)

// CampusNetwork performs only local IP Helper lookups, never network I/O.
func CampusNetwork() (key string, ipv6 bool) { return campusNetwork(windowsRoute) }

// One fixed HKCU value avoids storing files beside an elevated executable.
// Never use network labels as registry paths. Missing or inaccessible history
// does not prevent startup or ordinary candidate selection.
var (
	peerLock      sync.Mutex
	peerPath, _   = syscall.UTF16PtrFromString(`Software\Morandi-official\Github-Accelarator`)
	peerValue, _  = syscall.UTF16PtrFromString("CampusPeersV1")
	createPeerKey = systemProc("advapi32.dll", "RegCreateKeyExW")
	setPeerValue  = systemProc("advapi32.dll", "RegSetValueExW")
)

func LoadPeers(key string) map[string][]netip.Addr {
	entries, _ := updatePeers(key, nil, webMark{})
	return entries
}
func SavePeers(key string, entries map[string][]netip.Addr) { updatePeers(key, entries, webMark{}) }

// MarkWebPartial records a TLS-authenticated github.com connection that
// stalled before headers or during the body. A good body clears that hint.
func MarkWebPartial(key string, ip netip.Addr, partial bool) {
	updatePeers(key, nil, webMark{ip, partial})
}

// WebPartials returns the current network's unexpired, untrusted hints.
func WebPartials(key string) []netip.Addr {
	_, partials := updatePeers(key, nil, webMark{})
	return partials
}

func updatePeers(key string, verified map[string][]netip.Addr, mark webMark) (map[string][]netip.Addr, []netip.Addr) {
	if !validNetworkKey(key) {
		return nil, nil
	}
	peerLock.Lock()
	defer peerLock.Unlock()
	data, ok := readPeers()
	if !ok {
		return nil, nil
	}
	entries, partials, encoded := mergePeers(data, key, verified, mark, time.Now())
	if len(encoded) > 0 && !bytes.Equal(encoded, data) {
		writePeers(encoded)
	}
	return entries, partials
}

func readPeers() ([]byte, bool) {
	var key syscall.Handle
	err := syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, peerPath, 0, syscall.KEY_QUERY_VALUE, &key)
	if err != nil {
		return nil, err == syscall.ERROR_FILE_NOT_FOUND || err == syscall.ERROR_PATH_NOT_FOUND
	}
	defer syscall.RegCloseKey(key)
	var kind, n uint32
	err = syscall.RegQueryValueEx(key, peerValue, nil, &kind, nil, &n)
	if err != nil {
		return nil, err == syscall.ERROR_FILE_NOT_FOUND
	}
	if kind != syscall.REG_BINARY || n > maxPeerBytes {
		return nil, false
	}
	if n == 0 {
		return nil, true
	}
	data := make([]byte, n)
	if syscall.RegQueryValueEx(key, peerValue, nil, &kind, &data[0], &n) != nil || kind != syscall.REG_BINARY || n > uint32(len(data)) {
		return nil, false
	}
	return data[:n], true
}

func writePeers(data []byte) {
	if len(data) == 0 || len(data) > maxPeerBytes || createPeerKey == nil || setPeerValue == nil || createPeerKey.Find() != nil || setPeerValue.Find() != nil {
		return
	}
	var key syscall.Handle
	rc, _, _ := createPeerKey.Call(syscall.HKEY_CURRENT_USER, uintptr(unsafe.Pointer(peerPath)), 0, 0, 0,
		syscall.KEY_SET_VALUE, 0, uintptr(unsafe.Pointer(&key)), 0)
	if rc != 0 {
		return
	}
	defer syscall.RegCloseKey(key)
	setPeerValue.Call(uintptr(key), uintptr(unsafe.Pointer(peerValue)), 0, syscall.REG_BINARY,
		uintptr(unsafe.Pointer(&data[0])), uintptr(len(data)))
}
