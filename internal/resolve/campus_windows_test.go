// SPDX-License-Identifier: GPL-3.0-only
package resolve

import (
	"syscall"
	"testing"
)

func TestCampusWindowsDNSRecordSections(t *testing.T) {
	a := &syscall.DNSRecord{Type: syscall.DNS_TYPE_A, Length: 4, Dw: 1}
	copy(a.Data[:], []byte{20, 205, 243, 166})
	aaaa := &syscall.DNSRecord{Type: syscall.DNS_TYPE_AAAA, Length: 16, Dw: 1, Next: a}
	copy(aaaa.Data[:], []byte{0x26, 0x06, 0x50, 0xc0})
	bad := &syscall.DNSRecord{Type: syscall.DNS_TYPE_A, Length: 2, Dw: 1, Next: aaaa}
	additional := &syscall.DNSRecord{Type: syscall.DNS_TYPE_A, Length: 4, Dw: 3, Next: bad}
	if ips := campusAnswers(additional, syscall.DNS_TYPE_A); len(ips) != 1 || ips[0].String() != "20.205.243.166" {
		t.Fatalf("A: %v", ips)
	}
	if ips := campusAnswers(additional, syscall.DNS_TYPE_AAAA); len(ips) != 1 || ips[0].String() != "2606:50c0::" {
		t.Fatalf("AAAA: %v", ips)
	}
}
