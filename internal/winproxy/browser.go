// SPDX-License-Identifier: GPL-3.0-only
package winproxy

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"net/netip"
	"strings"
	"sync"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// BrowserState describes TCP only. An established socket does not prove
// that the browser completed TLS or loaded a page. Zero is inconclusive.
type BrowserState struct {
	Pending   uint64 `json:"-"` // process-local token for one SYN_SENT flow
	Connected bool   `json:"-"`
}

const (
	maxBrowserTable  = 4 << 20
	maxBrowserOwners = 8
	maxBrowserFlows  = 256
)

// Only this ephemeral key survives a poll. Do not retain owner information,
// socket addresses or local ports between calls.
var browserKey = sync.OnceValue(func() [32]byte {
	var key [32]byte
	if _, err := rand.Read(key[:]); err != nil {
		return [32]byte{}
	}
	return key
})

func browserName(name string) bool {
	for _, exe := range [...]string{"msedge.exe", "chrome.exe", "firefox.exe"} {
		if len(name) == len(exe) && strings.EqualFold(name, exe) {
			return true
		}
	}
	return false
}

// Interpret a single TCP_TABLE_OWNER_PID_CONNECTIONS snapshot. DWORD ports
// use just the first two bytes in network order. Ignore their unused bytes
// when comparing flows across polls. Only look up owners of exact matches.
func browserRows(ip netip.Addr, table []byte, owner func(uint32) string) BrowserState {
	const synSent, established = 3, 5
	if !resolve.Public(ip) || len(table) < 4 || len(table) > maxBrowserTable {
		return BrowserState{}
	}
	ip = ip.Unmap()
	// MIB_TCPROW_OWNER_PID / MIB_TCP6ROW_OWNER_PID
	size, state, local, lport, remote, rport := 24, 0, 4, 8, 12, 16
	if ip.Is6() {
		size, state, local, lport, remote, rport = 56, 48, 0, 20, 24, 44
	}
	count := binary.LittleEndian.Uint32(table)
	table = table[4:]
	if count > uint32(len(table)/size) {
		return BrowserState{}
	}
	target := ip.AsSlice()
	known := make(map[uint32]bool)
	flows := 0
	var result BrowserState
	for ; count > 0; count-- {
		row := table[:size]
		table = table[size:]
		status := binary.LittleEndian.Uint32(row[state:])
		if (status != synSent && status != established) ||
			binary.BigEndian.Uint16(row[rport:]) != 443 ||
			!bytes.Equal(row[remote:remote+len(target)], target) ||
			binary.BigEndian.Uint16(row[lport:]) == 0 {
			continue
		}
		pid := binary.LittleEndian.Uint32(row[size-4:])
		if pid == 0 {
			continue
		}
		flows++
		if flows > maxBrowserFlows {
			return BrowserState{}
		}
		browser, ok := known[pid]
		if !ok {
			// An incomplete snapshot could hide an established browser
			// connection. Do not report a pending flow on lookup failure.
			if len(known) >= maxBrowserOwners {
				return BrowserState{}
			}
			name := owner(pid)
			if name == "" {
				return BrowserState{}
			}
			browser = browserName(name)
			known[pid] = browser
		}
		if !browser {
			continue
		}
		if status == established {
			result.Connected = true
			continue
		}
		key := browserKey()
		if key == [32]byte{} {
			return BrowserState{}
		}
		mac := hmac.New(sha256.New, key[:])
		mac.Write(row[local : lport+2])
		mac.Write(row[remote : rport+2])
		mac.Write(row[size-4:])
		id := max(uint64(1), binary.LittleEndian.Uint64(mac.Sum(nil)))
		// IP Helper does not guarantee a stable row order.
		if result.Pending == 0 || id < result.Pending {
			result.Pending = id
		}
	}
	return result
}
