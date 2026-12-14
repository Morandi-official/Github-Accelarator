package winproxy

import (
	"encoding/binary"
	"errors"
	"net"
	"net/netip"
	"runtime"
	"testing"
)

func TestProxyPort(t *testing.T) {
	for input, want := range map[string]int{
		"127.0.0.1:7890":         7890,
		"HTTP://localhost:40000": 40000,
		"http=other:123; HTTPS = 127.0.0.1:9888; socks=localhost:80": 9888,
		"https=127.0.0.1:65535;":                                     65535,
		"":                                                           0, "https=": 0, "127.0.0.1:0": 0, "localhost:+3": 0, "127.0.0.1:65536": 0,
		"https=127.0.0.1:1;https=127.0.0.1:2": 0, "https=proxy.example.org:7890": 0,
		"http=127.0.0.1:7890": 0, "socks=127.0.0.1:7890": 0, "https://127.0.0.1:7890": 0,
		"127.0.0.1:7890/path": 0, "localhost.example.org:7890": 0, "[::1]:7890": 0,
		"0.0.0.0:7890": 0, "user:pass@localhost:7890": 0, "127.0.0.2:7890": 0,
	} {
		if got := proxyPort(input); got != want {
			t.Errorf("proxyPort(%q)=%d, want %d", input, got, want)
		}
	}
}

func TestBypassGitHub(t *testing.T) {
	for rule, want := range map[string]bool{
		"github.com": true, "*.github.com": true, "*.githubusercontent.com": true, "*.githubassets.com": true,
		"HTTPS://GITHUB.COM:443/": true, "*": true, "localhost;127.*;*.local;GITHUB.COM.": true,
		"*.local,<local>,*-assets.githubusercontent.com": true, "*.example.com github.com": true,
		"127.*;<local>;*.local;*.jd.com;*zhihu.com;localhost;10.*;192.168.*": false,
		"<-loopback>;http://github.com;github.com:80":                        false, "example.github.com": false,
	} {
		if got := bypassGitHub(rule); got != want {
			t.Errorf("bypassGitHub(%q)=%t", rule, got)
		}
	}
}

func TestDecision(t *testing.T) {
	proxy := settings{manual: true, server: "127.0.0.1:9900", bypass: "<local>;127.*"}
	adapters := func(name string, up bool) func() ([]net.Interface, error) {
		return func() ([]net.Interface, error) {
			if name == "error" {
				return nil, errors.New("failed")
			}
			iface := net.Interface{Name: name}
			if up {
				iface.Flags = net.FlagUp
			}
			return []net.Interface{iface}, nil
		}
	}
	for _, tc := range []struct {
		desc    string
		config  settings
		owner   bool
		adapter string
		up      bool
		want    string
	}{
		{"idle", settings{}, false, "Wi-Fi", true, "direct"},
		{"inactive settings ignored", settings{server: "127.0.0.1:9900"}, true, "FlClash", false, "direct"},
		{"tun", settings{}, false, "FlClash", true, "tun"},
		{"tun suffix", settings{}, false, "FLCLASH 2", true, "tun"},
		{"unknown adapter", settings{}, false, "notFlClash", true, "direct"},
		{"adapter query failed", settings{}, false, "error", false, "blocked"},
		{"manual wins over tun", proxy, true, "FlClash", true, "flclash"},
		{"dead or unrelated owner", proxy, false, "FlClash", true, "blocked"},
		{"empty proxy", settings{manual: true}, true, "", false, "blocked"},
		{"pac", settings{pac: true}, true, "", false, "blocked"},
		{"pac with manual", settings{manual: true, pac: true, server: "127.0.0.1:9900"}, true, "", false, "blocked"},
		{"bypass", settings{manual: true, server: "127.0.0.1:9900", bypass: "*.github.com"}, true, "", false, "blocked"},
	} {
		t.Run(tc.desc, func(t *testing.T) {
			got := decide(tc.config, func(port int) bool { return port == 9900 && tc.owner }, adapters(tc.adapter, tc.up))
			port := 0
			if tc.want == "flclash" {
				port = 9900
			}
			if got.Mode != tc.want || got.Detail == "" || got.Port != port {
				t.Errorf("got %+v, want %s port %d", got, tc.want, port)
			}
		})
	}
	if runtime.GOOS != "windows" && Detect().Mode != "direct" {
		t.Fatal("unexpected native detection")
	}
}

func TestOwnerIdentity(t *testing.T) {
	for name, want := range map[string]bool{"FlClash.exe": true, "flclashCORE.EXE": true, "FlClashHelperService.exe": false, "NotFlClashCore.exe": false, "mihomo.exe": false, "ga.exe": false, "": false} {
		if got := flClashOwner(17, 42, name); got != want {
			t.Errorf("owner %q: %t", name, got)
		}
		if flClashOwner(42, 42, name) || flClashOwner(0, 42, name) {
			t.Error("accepted self or unknown PID")
		}
	}
}

func TestListenerPID(t *testing.T) {
	empty := make([]byte, 4)
	row := func(addr string, pid uint32) []byte {
		ip := netip.MustParseAddr(addr)
		size, start, port, state := 24, 4, 8, 0
		if ip.Is6() {
			size, start, port, state = 56, 0, 20, 48
		}
		table := make([]byte, 4+size)
		table[0] = 1
		r := table[4:]
		copy(r[start:], ip.AsSlice())
		r[state] = 2
		binary.BigEndian.PutUint16(r[port:], 7890)
		binary.LittleEndian.PutUint32(r[size-4:], pid)
		return table
	}
	local := row("127.0.0.1", 27)
	v6 := row("::", 27)
	two := append(row("192.168.1.2", 29), local[4:]...)
	two[0] = 2
	for _, tc := range []struct {
		v4, v6 []byte
		want   uint32
	}{
		{local, empty, 27}, {row("0.0.0.0", 27), empty, 27}, {two, empty, 27},
		{empty, v6, 27}, {local, v6, 27}, {empty, row("::ffff:127.0.0.1", 27), 27},
		{empty, row("::1", 28), 0}, {local, row("::", 28), 0}, {row("127.0.0.2", 28), empty, 0},
		{local, nil, 0}, {local, v6[:8], 0}, {local[:10], v6, 0}, {empty, empty, 0},
	} {
		if got := listenerPID(7890, tc.v4, tc.v6); got != tc.want {
			t.Errorf("owner PID=%d, want %d, rows %x %x", got, tc.want, tc.v4, tc.v6)
		}
		if listenerPID(9876, tc.v4, tc.v6) != 0 {
			t.Fatal("wrong port recognized")
		}
	}
}
