package winproxy

import (
	"net/netip"
	"os"
	"testing"
	"unsafe"
)

func TestPinWindowsLayout(t *testing.T) {
	var row forwardRow
	var iface interfaceRow
	var addr unicastRow
	// MIB_IF_ROW2 stores a 4-byte MTU at offset 1124, then IFTYPE.
	// The Flags byte is padded to the next DWORD before OperStatus.
	if unsafe.Sizeof(row) != 104 || unsafe.Offsetof(row.routeBits) != 40 || unsafe.Offsetof(row.next) != 44 || unsafe.Offsetof(row.loop) != 92 ||
		unsafe.Sizeof(iface) != 1352 || unsafe.Offsetof(iface.kind) != 1128 || unsafe.Offsetof(iface.status) != 1156 ||
		unsafe.Offsetof(iface.media) != 1164 || unsafe.Offsetof(iface.network) != 1168 ||
		unsafe.Sizeof(addr) != 80 || unsafe.Offsetof(addr.luid) != 32 || unsafe.Offsetof(addr.prefix) != 60 ||
		unsafe.Offsetof(addr.dad) != 64 {
		t.Fatal("Windows IP Helper layout mismatch")
	}
	for _, a := range routeDestinations {
		if nativeIP(socketIP(a)) != a {
			t.Fatal("SOCKADDR_INET round trip failed")
		}
	}
}

// Exercise the real local routing tables. No packets, settings writes or
// adapter identifiers are necessary, including in the CI log.
func TestPinWindowsRoute(t *testing.T) {
	for _, a := range []string{"127.0.0.1", "::1"} {
		if windowsRoute(netip.MustParseAddr(a)).luid != 0 {
			t.Fatal("loopback route accepted")
		}
	}
	s := DetectForPins()
	if s.Detail == "" {
		t.Fatal("missing decision")
	}
	if s.Mode == "offline" && os.Getenv("GITHUB_ACTIONS") == "true" && os.Getenv("RUNNER_ENVIRONMENT") == "github-hosted" {
		t.Fatal("expected a usable egress on the online test runner")
	}
	t.Logf("Windows pin routing mode: %s", s.Mode)
}
