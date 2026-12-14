package winproxy

import (
	"encoding/json"
	"errors"
	"net"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestDirectNetworkChange(t *testing.T) {
	wifi := net.Interface{Index: 5, Flags: net.FlagUp}
	lan := net.Interface{Index: 6, Flags: net.FlagUp}
	disabled := net.Interface{Index: 7}
	lo := net.Interface{Index: 8, Flags: net.FlagLoopback | net.FlagUp}
	adapters := []net.Interface{wifi, lan, disabled, lo}
	ip := func(s string) net.Addr { return &net.IPNet{IP: net.ParseIP(s)} }
	dhcp := ip("10.4.3.2")
	v6 := ip("2001:db8::1")
	ips := []net.Addr{dhcp, v6}
	lookup := func(n *net.Interface) ([]net.Addr, error) {
		switch n.Index {
		case wifi.Index:
			return ips, nil
		case lan.Index:
			return []net.Addr{ip("192.168.0.6")}, nil
		}
		t.Fatal("inactive or loopback adapter read")
		return nil, nil
	}
	now := time.Now()
	cache := new(networkCache)
	initial := State{Mode: "direct", network: cache.current(now, adapters, lookup)}
	ips = []net.Addr{v6, ip("fe80::1"), dhcp, dhcp, ip("169.254.0.1"), ip("::1"), ip("224.0.0.1"), ip("0.0.0.0"), ip("127.0.0.1")}
	next := State{Mode: "direct", network: cache.current(now.Add(time.Second), []net.Interface{lan, wifi}, lookup)}
	if next != initial {
		t.Fatal("reordering and irrelevant addresses must not reset routes")
	}
	ips = []net.Addr{ip("192.168.1.45"), v6}
	next.network = cache.current(now.Add(2*time.Second), adapters, lookup)
	if next == initial {
		t.Fatal("Wi-Fi address transition not detected")
	}
	ips = []net.Addr{ip("192.168.1.45"), ip("2001:db8:12::5")}
	changed := cache.current(now.Add(3*time.Second), adapters, lookup)
	if next.network == changed {
		t.Fatal("IPv6 address transition not detected")
	}
	got, err := json.Marshal(next)
	if err != nil || string(got) != `{"Mode":"direct","Port":0,"Detail":""}` {
		t.Fatalf("local network identity exposed in JSON")
	}
	broken := func(*net.Interface) ([]net.Addr, error) { return nil, errors.New("adapter changed") }
	if cache.current(now.Add(4*time.Second), adapters, broken) != changed {
		t.Fatal("transient OS error treated as network change")
	}
	if cache.current(now.Add(5*time.Second), nil, lookup) == changed {
		t.Fatal("disconnect not detected")
	}
}

func TestNetworkSnapshotIsShared(t *testing.T) {
	var cache networkCache
	var calls atomic.Int32
	ifaces := []net.Interface{{Index: 2, Flags: net.FlagUp}}
	lookup := func(*net.Interface) ([]net.Addr, error) {
		calls.Add(1)
		return []net.Addr{&net.IPNet{IP: net.ParseIP("10.0.1.4")}}, nil
	}
	now := time.Now()
	var wg sync.WaitGroup
	for i := range 16 {
		wg.Add(1)
		go func() { defer wg.Done(); cache.current(now.Add(time.Duration(i)*time.Millisecond), ifaces, lookup) }()
	}
	wg.Wait()
	if calls.Load() != 1 {
		t.Fatal("too many OS address reads", calls.Load())
	}
	cache.current(now.Add(2*time.Second), ifaces, lookup)
	if calls.Load() != 2 {
		t.Fatal("snapshot never refreshed")
	}
	state := decide(settings{}, nil, func() ([]net.Interface, error) { return ifaces, nil })
	if state.Mode != "direct" || !strings.Contains(state.Detail, "自动选择直连") {
		t.Fatal("missing direct routing explanation")
	}
}
