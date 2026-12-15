// SPDX-License-Identifier: GPL-3.0-only
package winproxy

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"net/netip"
	"runtime"
	"testing"
)

// Synthetic IP Helper data only. Never start a browser or dial a peer.
func browserRow(ip netip.Addr, state, pid uint32, localPort, remotePort uint16) []byte {
	var b []byte
	word := func(n uint32) { b = binary.LittleEndian.AppendUint32(b, n) }
	port := func(n uint16) { b = binary.BigEndian.AppendUint16(b, n); b = append(b, 0, 0) }
	if ip.Is4() {
		word(state)
		b = append(b, 192, 168, 1, 2)
		port(localPort)
		b = append(b, ip.AsSlice()...)
		port(remotePort)
	} else {
		b = append(b, netip.MustParseAddr("2001:db8::1").AsSlice()...)
		word(0)
		port(localPort)
		b = append(b, ip.AsSlice()...)
		word(0)
		port(remotePort)
		word(state)
	}
	word(pid)
	return b
}

func browserTable(rows ...[]byte) []byte {
	b := binary.LittleEndian.AppendUint32(nil, uint32(len(rows)))
	for _, row := range rows {
		b = append(b, row...)
	}
	return b
}

func TestBrowserRowsFilter(t *testing.T) {
	for _, addr := range []string{"20.247.166.64", "2606:50c0:8000::154"} {
		ip := netip.MustParseAddr(addr)
		rows := [][]byte{
			browserRow(ip.Next(), 3, 1, 50001, 443),
			browserRow(ip, 3, 2, 443, 80),
			browserRow(ip, 5, 3, 50003, 8443),
			browserRow(ip, 3, 0, 50004, 443),
			browserRow(ip, 3, 4, 0, 443),
		}
		for _, state := range []uint32{0, 1, 2, 4, 6, 7, 8, 9, 10, 11, 12} {
			rows = append(rows, browserRow(ip, state, 5, 50005, 443))
		}
		if browserRows(ip, browserTable(rows...), nil) != (BrowserState{}) {
			t.Fatal("unrelated rows triggered browser detection")
		}

		pending := browserRow(ip, 3, 123456, 50006, 443)
		up := browserRow(ip, 5, 123456, 50007, 443)
		for _, name := range []string{"msedge.exe", "CHROME.EXE", "Firefox.Exe"} {
			calls := 0
			state := browserRows(ip, browserTable(append(rows, pending, up)...), func(pid uint32) string {
				calls++
				if pid != 123456 {
					t.Fatal("unrelated process inspected")
				}
				return name
			})
			if calls != 1 || !state.Connected || state.Pending == 0 {
				t.Fatal("both signals expected from a single owner lookup")
			}
			if b, err := json.Marshal(state); err != nil || string(b) != "{}" {
				t.Fatal("socket state must stay local")
			}
		}
		for _, name := range []string{"", "curl.exe", "git.exe", "FlClash.exe", "msedgewebview2.exe", "chrome.exe ", "other-firefox.exe", "chrome", "mſedge.exe"} {
			if browserRows(ip, browserTable(pending, up), func(uint32) string { return name }) != (BrowserState{}) {
				t.Fatal("accepted non-browser owner")
			}
		}
	}
}

func TestBrowserPendingIdentity(t *testing.T) {
	owner := func(uint32) string { return "msedge.exe" }
	for _, addr := range []string{"20.247.166.64", "2606:50c0:8000::154"} {
		ip := netip.MustParseAddr(addr)
		a := browserRow(ip, 3, 21, 50001, 443)
		b := browserRow(ip, 3, 21, 50002, 443)
		c := browserRow(ip, 3, 22, 50001, 443)
		d := browserRow(ip, 5, 21, 50001, 443)
		read := func(rows ...[]byte) BrowserState { return browserRows(ip, browserTable(rows...), owner) }
		first := read(a)
		if first.Connected || first.Pending == 0 || first != read(a) || first == read(b) || first == read(c) {
			t.Fatal("expected a stable, per-flow token")
		}
		if read(d) != (BrowserState{Connected: true}) {
			t.Fatal("established state must not retain a token")
		}
		if read(a, b) != read(b, a) || read(a, b).Pending != min(first.Pending, read(b).Pending) {
			t.Fatal("token depends on table order")
		}
		changed := bytes.Clone(a)
		if ip.Is4() {
			changed[10], changed[19] = 0xff, 0xab
		} else {
			changed[22], changed[47] = 0xff, 0xab
		}
		if first != read(changed) {
			t.Fatal("unused port bytes affected token")
		}
		if ip.Is4() {
			changed[7]++
		} else {
			changed[15]++
		}
		if first == read(changed) {
			t.Fatal("different source addresses conflated")
		}
	}
}

func TestBrowserInconclusive(t *testing.T) {
	ip := netip.MustParseAddr("20.247.166.64")
	row := browserRow(ip, 3, 1, 50001, 443)
	table := browserTable(row)
	for _, b := range [][]byte{nil, {0, 0, 0}, {255, 255, 255, 255}, table[:len(table)-1], browserTable()} {
		if browserRows(ip, b, nil) != (BrowserState{}) {
			t.Fatal("malformed or empty table accepted")
		}
	}
	for _, bad := range []netip.Addr{{}, netip.MustParseAddr("127.0.0.1"), netip.MustParseAddr("198.18.0.1"), netip.MustParseAddr("fe80::1%3")} {
		if BrowserTCP(bad) != (BrowserState{}) {
			t.Fatal("invalid destination accepted")
		}
	}
	if runtime.GOOS != "windows" && BrowserTCP(ip) != (BrowserState{}) {
		t.Fatal("unsupported platform returned socket data")
	}
	lookup := func(id uint32) string {
		if id == 1 {
			return "msedge.exe"
		}
		return ""
	}
	if browserRows(ip, browserTable(row, browserRow(ip, 5, 2, 50002, 443)), lookup) != (BrowserState{}) {
		t.Fatal("partial process lookup must be inconclusive")
	}
	var rows [][]byte
	for i := 1; i <= maxBrowserOwners+1; i++ {
		rows = append(rows, browserRow(ip, 3, uint32(i), uint16(50000+i), 443))
	}
	calls := 0
	owner := func(uint32) string { calls++; return "firefox.exe" }
	if browserRows(ip, browserTable(rows...), owner) != (BrowserState{}) || calls != maxBrowserOwners {
		t.Fatal("owner lookup limit not enforced")
	}
	rows = nil
	for i := 0; i <= maxBrowserFlows; i++ {
		rows = append(rows, browserRow(ip, 3, 1, uint16(50000+i), 443))
	}
	if browserRows(ip, browserTable(rows...), owner) != (BrowserState{}) {
		t.Fatal("flow limit not enforced")
	}
}
