// SPDX-License-Identifier: GPL-3.0-only
package winproxy

import (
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

func gitName(name string) bool {
	for _, exe := range [...]string{"git-remote-https.exe", "git.exe"} {
		if len(name) == len(exe) && strings.EqualFold(name, exe) {
			return true
		}
	}
	return false
}

type tcpPoll struct {
	targets    map[netip.Addr]bool
	owner      func(uint32) string
	known      map[uint32]bool
	flows      int
	demandOnly bool // SYN_SENT only, allow Git as well as browsers, never derive a token.
}

func browserRows(ip netip.Addr, table []byte, owner func(uint32) string) BrowserState {
	if !resolve.Public(ip) {
		return BrowserState{}
	}
	ip = ip.Unmap()
	p := tcpPoll{targets: map[netip.Addr]bool{ip: true}, owner: owner}
	state, _ := p.rows(ip.Is6(), table)
	return state
}

// Check at most one snapshot per relevant family, regardless of the number
// of candidates. The tables and PID cache live only for this call.
func webDemand(ips []netip.Addr, read func(ipv6 bool) []byte, owner func(uint32) string) bool {
	p := tcpPoll{targets: make(map[netip.Addr]bool), owner: owner, demandOnly: true}
	var v4, v6 bool
	for _, ip := range ips {
		if resolve.Public(ip) {
			ip = ip.Unmap()
			p.targets[ip] = true
			v4 = v4 || ip.Is4()
			v6 = v6 || ip.Is6()
		}
	}
	for _, ipv6 := range []bool{false, true} {
		if (ipv6 && !v6) || (!ipv6 && !v4) {
			continue
		}
		table := read(ipv6)
		_, demand := p.rows(ipv6, table)
		clear(table)
		if demand {
			return true
		}
	}
	return false
}

// Interpret a single TCP_TABLE_OWNER_PID_CONNECTIONS snapshot. DWORD ports
// use just the first two bytes in network order. Ignore their unused bytes
// when comparing flows across polls. Only look up owners of exact matches.
// Demand checks return a boolean only. Browser checks return a BrowserState.
func (p *tcpPoll) rows(ipv6 bool, table []byte) (BrowserState, bool) {
	const synSent, established = 3, 5
	if len(table) < 4 || len(table) > maxBrowserTable {
		return BrowserState{}, false
	}
	// MIB_TCPROW_OWNER_PID / MIB_TCP6ROW_OWNER_PID
	size, state, local, lport, remote, rport, width := 24, 0, 4, 8, 12, 16, 4
	if ipv6 {
		size, state, local, lport, remote, rport, width = 56, 48, 0, 20, 24, 44, 16
	}
	count := binary.LittleEndian.Uint32(table)
	table = table[4:]
	if count > uint32(len(table)/size) {
		return BrowserState{}, false
	}
	var result BrowserState
	for ; count > 0; count-- {
		row := table[:size]
		table = table[size:]
		status := binary.LittleEndian.Uint32(row[state:])
		if (status != synSent && (p.demandOnly || status != established)) ||
			binary.BigEndian.Uint16(row[rport:]) != 443 ||
			binary.BigEndian.Uint16(row[lport:]) == 0 {
			continue
		}
		ip, _ := netip.AddrFromSlice(row[remote : remote+width])
		if !p.targets[ip] {
			continue
		}
		pid := binary.LittleEndian.Uint32(row[size-4:])
		if pid == 0 {
			continue
		}
		p.flows++
		if p.flows > maxBrowserFlows {
			return BrowserState{}, false
		}
		match, ok := p.known[pid]
		if !ok {
			// An incomplete snapshot could hide an established browser
			// connection. Do not report a pending flow on lookup failure.
			if len(p.known) >= maxBrowserOwners {
				return BrowserState{}, false
			}
			name := p.owner(pid)
			if name == "" && !p.demandOnly {
				return BrowserState{}, false
			}
			match = browserName(name) || p.demandOnly && gitName(name)
			if p.known == nil {
				p.known = make(map[uint32]bool)
			}
			p.known[pid] = match
		}
		if !match {
			continue
		}
		if p.demandOnly {
			return BrowserState{}, true
		}
		if status == established {
			result.Connected = true
			continue
		}
		key := browserKey()
		if key == [32]byte{} {
			return BrowserState{}, false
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
	return result, false
}
