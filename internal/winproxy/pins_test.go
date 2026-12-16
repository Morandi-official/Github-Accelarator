package winproxy

import (
	"encoding/json"
	"net/netip"
	"testing"
)

func TestPinNetworkTransitions(t *testing.T) {
	v4 := pinRoute{
		luid: 5, network: [16]byte{1},
		source:  netip.MustParsePrefix("192.168.2.12/24"),
		gateway: netip.MustParseAddr("192.168.2.1"),
	}
	v6 := pinRoute{
		luid: 5, network: [16]byte{1},
		source:  netip.MustParsePrefix("2001:db8:20::31/64"),
		gateway: netip.MustParseAddr("fe80::1234"),
	}
	state := func(home, cdn, raw6 pinRoute) State {
		return pinState(State{Mode: "direct", Detail: "ready"}, func(dst netip.Addr) pinRoute {
			switch dst {
			case routeDestinations[0]:
				return home
			case routeDestinations[1]:
				return cdn
			case routeDestinations[2]:
				return raw6
			default:
				t.Fatal("unexpected route lookup")
				return pinRoute{}
			}
		})
	}
	none := pinRoute{}
	initial := state(v4, v4, v6)
	if initial.Mode != "direct" || state(v4, v4, v6) != initial {
		t.Fatal("inconsistent online state")
	}
	if got, err := json.Marshal(initial); err != nil || string(got) != `{"Mode":"direct","Port":0,"Detail":"ready"}` {
		t.Fatal("unexpected network fields exposed")
	}
	for name, mutate := range map[string]func(*pinRoute){
		"interface": func(r *pinRoute) { r.luid++ },
		"gateway":   func(r *pinRoute) { r.gateway = r.gateway.Next() },
		"subnet":    func(r *pinRoute) { r.source = netip.PrefixFrom(r.source.Addr(), 22) },
		"ip":        func(r *pinRoute) { r.source = netip.PrefixFrom(r.source.Addr().Next(), 24) },
		"profile":   func(r *pinRoute) { r.network[13] = 7 },
	} {
		next := v4
		mutate(&next)
		if state(next, v4, v6) == initial || state(v4, next, v6) == initial {
			t.Errorf("missed %s change", name)
		}
	}
	narrow := v6
	narrow.routeBits = 48
	if state(v4, v4, narrow) == initial {
		t.Fatal("narrow route did not invalidate old IPv6 selection")
	}
	if state(v4, v4, none) == initial || state(none, none, v6).Mode != "direct" {
		t.Fatal("IPv6-only changes not recognized")
	}
	if state(none, none, none).Mode != "offline" || state(v6, v6, v4).Mode != "offline" {
		t.Fatal("missing or incoherent route not recognized")
	}
	for _, s := range []string{"169.254.2.20/16", "127.0.0.1/8", "224.0.0.1/24", "0.0.0.0/0"} {
		unready := v4
		unready.source = netip.MustParsePrefix(s)
		if got := state(unready, unready, none); got.Mode != "offline" || got.Detail == "" {
			t.Error("unusable local address not rejected")
		}
	}
}

func TestPinIgnoresDirectRoutesUnderProxy(t *testing.T) {
	for _, mode := range []string{"blocked", "tun", "flclash"} {
		s := State{Mode: mode, Port: 7890, Detail: "proxy"}
		if got := pinState(s, nil); got != s {
			t.Errorf("proxy decision changed (%s)", mode)
		}
	}
}
