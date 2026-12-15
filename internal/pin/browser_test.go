//go:build go1.25

package pin

import (
	"context"
	"net/netip"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func TestBrowserWaitNeedsOnePersistentFlow(t *testing.T) {
	a, b := winproxy.BrowserState{Pending: 42}, winproxy.BrowserState{Pending: 43}
	connected := winproxy.BrowserState{Pending: 42, Connected: true}
	for _, tc := range []struct {
		name   string
		states []winproxy.BrowserState
		want   bool
	}{
		{"short", []winproxy.BrowserState{a, a, a}, false},
		{"gap", []winproxy.BrowserState{a, a, {}, a, a, a}, false},
		{"different sockets", []winproxy.BrowserState{a, a, b, a, a, b}, false},
		{"successful browser", []winproxy.BrowserState{a, a, a, connected, a, a, a}, false},
		{"same socket", []winproxy.BrowserState{a, a, a, a}, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var o observation
			now := time.Now()
			for i, state := range tc.states {
				if got := o.observe(now, firstSite, state); got != (i == len(tc.states)-1 && tc.want) {
					t.Fatalf("poll %d stall=%v", i, got)
				}
				now = now.Add(poll)
			}
		})
	}
	var o observation
	now := time.Now()
	for i := 0; i < 3; i++ {
		o.observe(now, firstSite, a)
		now = now.Add(poll)
	}
	if o.observe(now.Add(15*time.Second), firstSite, a) {
		t.Fatal("sleep counted as stable polls")
	}
	for i := 0; i < 2; i++ {
		o.observe(now.Add(17*time.Second+poll*time.Duration(i)), firstSite, a)
	}
	if o.observe(now.Add(21*time.Second), nextSite, a) {
		t.Fatal("another IP counted")
	}
	o.observe(now.Add(23*time.Second), nextSite, connected)
	if !strings.Contains(o.notice(nextSite), "TCP") || o.notice(firstSite) != "" {
		t.Fatal("wrong endpoint notice")
	}
}

func TestBrowserStallAfterSuccessfulSystemPage(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var f monitorFixture
		var rejected []netip.Addr
		var calls atomic.Int32
		f.configure = func(m *monitor, _ context.Context) {
			m.browser = func(ip netip.Addr) winproxy.BrowserState {
				calls.Add(1)
				if ip == firstSite {
					return winproxy.BrowserState{Pending: 99}
				}
				return winproxy.BrowserState{Connected: true}
			}
			m.alternate = func(_ context.Context, except []netip.Addr) choice {
				rejected = except
				return choice{ip: nextSite}
			}
		}
		startMonitor(t, &f, nil)
		f.next(t).complete(webOK, releaseOK)
		advanceMonitor(3 * poll)
		if !strings.Contains(f.view(t).Detail, "等待主站") {
			t.Fatal("no notice before switch")
		}
		advanceMonitor(poll)
		if !slices.Equal(rejected, []netip.Addr{firstSite}) || calls.Load() != 4 {
			t.Fatal("stale browser flow not detected")
		}
		advanceMonitor(poll)
		if !strings.Contains(f.view(t).Detail, "TCP") {
			t.Fatal("successful connection not shown")
		}
		f.network.Store(winproxy.State{Mode: "tun"})
		advanceMonitor(2 * poll)
		if calls.Load() != 5 {
			t.Fatal("continued reading browser state after TUN")
		}
		f.checkWrites(t, nil, withRelease(firstSite), withRelease(netip.Addr{}), withRelease(nextSite), nil)
	})
}
