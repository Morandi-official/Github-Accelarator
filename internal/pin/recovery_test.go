//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Reproduce a complete survey with six usable domains and no primary.
// A dedicated retry must not turn into a new seven-domain test.
func TestSiteRetryTimingAndIsolation(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t, netip.Addr{}, firstSite)
		f.next(t).complete(append(edgeReports(), report{web, choice{status: "请求超时"}})...)
		f.assertSite(t, netip.Addr{})
		state := f.view(t)
		if state.CanEdge || !state.CanRetry || state.CanSwitch || !strings.Contains(state.Title, "6 / 7") {
			t.Fatalf("missing recovery state: %+v", state)
		}
		for i, wait := range []time.Duration{30 * time.Second, time.Minute} {
			advanceMonitor(wait - poll)
			if len(f.rounds) > 0 || len(f.states) > 0 {
				t.Fatal("premature or global retry")
			}
			advanceMonitor(poll)
			if len(f.rounds) > 0 || len(f.states) == 0 {
				t.Fatal("did not start independent website retry")
			}
			if i == 0 && !f.view(t).CanRetry {
				t.Fatal("missing manual retry after automatic attempt")
			}
		}
		f.pending(t, firstSite).finish("")
		f.assertSite(t, firstSite)
		if s := f.status(t, "Edge 通过"); s.CanRetry || !s.CanEdge || s.Problem {
			t.Fatal("retry flag not cleared")
		}
		f.action("retry")
		if len(f.excluded) != 2 {
			t.Fatal("ignored stale button state")
		}
	})
}

func TestSiteManualRetryReleasesOnlyTemporaryExclusions(t *testing.T) {
	for _, reason := range []string{"连接超时", "证书失败"} {
		t.Run(reason, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				var f monitorFixture
				var blocked [][]netip.Addr
				var attempts int
				f.configure = func(m *monitor, _ context.Context) {
					m.desktop = true
					m.verify = func(context.Context, netip.Addr) (time.Duration, string) {
						attempts++
						if attempts == 1 {
							return 0, reason
						}
						return time.Second, ""
					}
					m.alternate = func(_ context.Context, except []netip.Addr) choice {
						blocked = append(blocked, slices.Clone(except))
						if len(blocked) > 1 {
							return webOK.choice
						}
						return choice{}
					}
				}
				startMonitor(t, &f, nil)
				f.next(t).complete(webOK, releaseOK)
				if s := f.view(t); !s.CanRetry || s.Busy || !strings.Contains(s.Detail, reason) {
					t.Fatalf("unexpected failure state %+v", s)
				}
				f.checkWrites(t, nil, withRelease(firstSite), withRelease(netip.Addr{}))
				f.action("retry")
				if len(blocked) != 2 || !slices.Equal(blocked[0], []netip.Addr{firstSite}) {
					t.Fatalf("bad alternate exclusion %v", blocked)
				}
				if reason == "证书失败" {
					if !slices.Contains(blocked[1], firstSite) || attempts != 1 || !f.view(t).CanRetry {
						t.Fatal("unconditionally cleared a hard rejection")
					}
					f.checkWrites(t)
				} else {
					if len(blocked[1]) != 0 || attempts != 2 || f.view(t).CanRetry {
						t.Fatal("failed IP was never revalidated")
					}
					f.checkWrites(t, withRelease(firstSite))
				}
			})
		})
	}
}

func TestSiteRetryDoesNotSurviveProxyOrPause(t *testing.T) {
	for _, mode := range []string{"pause", "tun", "flclash"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startEdgeFixture(t, firstSite)
				f.next(t).complete(append(edgeReports(), report{web, choice{status: "请求超时"}})...)
				f.assertSite(t, netip.Addr{})
				if mode == "pause" {
					f.action("pause")
				} else {
					f.network.Store(winproxy.State{Mode: mode})
					advanceMonitor(poll)
				}
				f.action("retry")
				advanceMonitor(3 * time.Minute)
				f.checkWrites(t, nil)
				if f.view(t).CanRetry || len(f.excluded)+len(f.rounds)+len(f.calls) > 0 {
					t.Fatal("restarted while suspended")
				}
			})
		})
	}
}
