// SPDX-License-Identifier: GPL-3.0-only
package resolve

import (
	"context"
	"net/netip"
	"syscall"
)

// Query the configured DNS servers, even while our own hosts entry points
// at loopback. Options apply to this lookup only. Do not use LLMNR/NetBIOS
// for a fully qualified external name or change the system resolver.
func campusSystem(ctx context.Context, family, name string) ([]netip.Addr, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	const (
		bypassCache = 0x0008 // DNS_QUERY_BYPASS_CACHE
		noHosts     = 0x0040 // DNS_QUERY_NO_HOSTS_FILE
		noNetBT     = 0x0080 // DNS_QUERY_NO_NETBT
		noMulticast = 0x0800 // DNS_QUERY_NO_MULTICAST
	)
	typ := uint16(syscall.DNS_TYPE_A)
	if family == "ip6" {
		typ = syscall.DNS_TYPE_AAAA
	}
	var records *syscall.DNSRecord
	if err := syscall.DnsQuery(name, typ, bypassCache|noHosts|noNetBT|noMulticast, nil, &records, nil); err != nil {
		return nil, err
	}
	if records == nil {
		return nil, nil
	}
	defer syscall.DnsRecordListFree(records, 1)
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return campusAnswers(records, typ), nil
}

func campusAnswers(records *syscall.DNSRecord, typ uint16) []netip.Addr {
	const answer = 1 // DNS_RECORD_FLAGS.Section == DnsSectionAnswer
	var ips []netip.Addr
	for r := records; r != nil; r = r.Next {
		if r.Dw&3 != answer || r.Type != typ {
			continue
		}
		if typ == syscall.DNS_TYPE_A && r.Length == 4 {
			ips = append(ips, netip.AddrFrom4([4]byte(r.Data[:4])))
		}
		if typ == syscall.DNS_TYPE_AAAA && r.Length == 16 {
			ip := netip.AddrFrom16([16]byte(r.Data[:16]))
			if !ip.Is4In6() {
				ips = append(ips, ip)
			}
		}
	}
	return ips
}
