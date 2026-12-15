//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"errors"
	"net/netip"
	"slices"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

type fakeRelay struct {
	hits        atomic.Uint64
	closed      atomic.Bool
	beforeClose func()
}

func (r *fakeRelay) Count() uint64 { return r.hits.Load() }
func (r *fakeRelay) Close() {
	r.beforeClose()
	r.closed.Store(true)
}

type edgeCall struct {
	ctx       context.Context
	installed netip.Addr
	reply     chan string
}

func (c edgeCall) finish(status string) {
	c.reply <- status
	synctest.Wait()
}

var testRelayIP = netip.MustParseAddr(hostfile.RelayIP)

type edgeFixture struct {
	monitorFixture
	calls       chan edgeCall
	verified    []netip.Addr
	excluded    [][]netip.Addr
	backends    [][]netip.Addr
	server      fakeRelay
	bindErr     error
	skipWeb     bool
	badResolver bool
}

// Fake only the external operations. A browser result may arrive even after
// cancellation, just like an Edge subprocess still finishing teardown.
func startEdgeFixture(t *testing.T, alternatives ...netip.Addr) *edgeFixture {
	t.Helper()
	f := &edgeFixture{calls: make(chan edgeCall, 8)}
	var current atomic.Value
	current.Store(netip.Addr{})
	f.server.beforeClose = func() {
		if current.Load().(netip.Addr) == testRelayIP {
			t.Error("listener closed before removing loopback mapping")
		}
	}
	f.configure = func(m *monitor, parent context.Context) {
		m.desktop = true
		m.localReady = func(context.Context) bool {
			if current.Load().(netip.Addr) != testRelayIP {
				t.Error("checked relay resolution before writing loopback")
			}
			return !f.badResolver
		}
		m.verify = func(_ context.Context, ip netip.Addr) (time.Duration, string) {
			f.verified = append(f.verified, ip)
			return time.Second, ""
		}
		m.alternate = func(_ context.Context, blocked []netip.Addr) choice {
			i := len(f.excluded)
			f.excluded = append(f.excluded, slices.Clone(blocked))
			if i < len(alternatives) {
				return choice{ip: alternatives[i], delay: time.Second}
			}
			return choice{}
		}
		m.relay = func(_ context.Context, ips []netip.Addr) (relayServer, error) {
			f.backends = append(f.backends, slices.Clone(ips))
			if f.bindErr != nil {
				return nil, f.bindErr
			}
			return &f.server, nil
		}
		m.edge = func(ctx context.Context) string {
			reply := make(chan string, 1)
			f.calls <- edgeCall{ctx, current.Load().(netip.Addr), reply}
			select {
			case result := <-reply:
				return result
			case <-parent.Done():
				return "已取消"
			}
		}
	}
	startMonitor(t, &f.monitorFixture, func(pins map[string]netip.Addr) ([]string, error) {
		if f.skipWeb && pins[web].IsValid() {
			return []string{web}, nil
		}
		current.Store(pins[web])
		return nil, nil
	})
	f.checkWrites(t, nil)
	return f
}

// Include all hosts so an unrelated missing pin cannot mask a failure
// to set Problem when Edge fails on an otherwise healthy network.
func edgeReports() []report {
	var others []report
	for _, h := range hostfile.Hosts() {
		if h != web {
			others = append(others, report{h, releaseOK.choice})
		}
	}
	return others
}

func (f *edgeFixture) survey(t *testing.T) {
	t.Helper()
	f.next(t).complete(append(edgeReports(), webOK)...)
}

func (f *edgeFixture) pending(t *testing.T, ip netip.Addr) edgeCall {
	t.Helper()
	select {
	case c := <-f.calls:
		if c.installed != ip || c.ctx.Err() != nil {
			t.Fatalf("Edge got %v (%v), want active check of %v", c.installed, c.ctx.Err(), ip)
		}
		return c
	default:
		t.Fatalf("no Edge check for %v: writes=%v error=%v", ip, f.writes, f.err)
	}
	return edgeCall{}
}

func (f *edgeFixture) status(t *testing.T, label string) pinview.State {
	t.Helper()
	s := f.view(t)
	for _, row := range s.Rows {
		if row.Host == web && row.Status == label {
			return s
		}
	}
	t.Fatalf("expected %q: %+v", label, s)
	return s
}

// Inspect every intermediate mutation, including the interval between
// dropping a failed IP and writing a replacement or starting a relay.
func (f *edgeFixture) assertSite(t *testing.T, ip netip.Addr) {
	t.Helper()
	for _, pins := range f.writes {
		for _, h := range hostfile.Hosts() {
			if h != web && pins[h] != releaseOK.choice.ip {
				t.Fatalf("lost or changed %s: %v", h, f.writes)
			}
		}
	}
	if len(f.writes) == 0 || f.writes[len(f.writes)-1][web] != ip {
		t.Fatalf("expected final site %v in %v", ip, f.writes)
	}
	f.writes = nil
}

func TestEdgeAfterVerifiedSurveyThenOnDemand(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t)
		r := f.next(t)
		r.emit(webOK)
		synctest.Wait()
		advanceMonitor(poll)
		if len(f.calls) != 0 || !slices.Equal(f.verified, []netip.Addr{firstSite}) {
			t.Fatal("Edge must wait for the rest of the survey")
		}
		r.complete(edgeReports()...)
		check := f.pending(t, firstSite)
		if s := f.status(t, "Edge 检测"); !s.Busy || s.CanEdge {
			t.Fatal("inconsistent busy state")
		}
		f.action("edge")
		check.finish("")
		if s := f.status(t, "Edge 通过"); s.Busy || !s.CanEdge || s.Problem {
			t.Fatalf("unexpected settled state: %+v", s)
		}
		advanceMonitor(health)
		f.survey(t)
		if len(f.verified) != 2 || len(f.calls) != 0 {
			t.Fatal("unchanged health check should only repeat the system verification")
		}
		f.action("edge")
		f.pending(t, firstSite).finish("")
		f.status(t, "Edge 通过")
		if len(f.excluded) != 0 || len(f.backends) != 0 {
			t.Fatal("successful Edge check caused failover")
		}
	})
}

func TestEdgeInconclusiveOrSkippedDoesNotRotate(t *testing.T) {
	for _, result := range []string{"未实测", "已取消", "manual hosts"} {
		t.Run(result, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startEdgeFixture(t)
				f.skipWeb = result == "manual hosts"
				f.survey(t)
				if f.skipWeb {
					f.action("edge")
					if s := f.status(t, "已跳过"); s.CanEdge || len(f.verified) != 0 {
						t.Fatal("checking manually managed host")
					}
				} else {
					f.pending(t, firstSite).finish(result)
					f.assertSite(t, firstSite)
				}
				if len(f.calls)+len(f.excluded)+len(f.backends) != 0 {
					t.Fatal("unexpected browser retry, switch or relay")
				}
			})
		})
	}
}

func TestEdgeFailureReplacesOnlyWebAndRechecks(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t, nextSite)
		f.survey(t)
		f.pending(t, firstSite).finish("Edge 失败")
		if len(f.excluded) != 1 || !slices.Equal(f.excluded[0], []netip.Addr{firstSite}) ||
			!slices.Equal(f.verified, []netip.Addr{firstSite, nextSite}) {
			t.Fatalf("excluded=%v verified=%v", f.excluded, f.verified)
		}
		for _, pins := range f.writes {
			if !pins[web].IsValid() {
				t.Fatal("removed verified Git address during Edge reselection")
			}
		}
		f.pending(t, nextSite).finish("")
		f.assertSite(t, nextSite)
		f.status(t, "Edge 通过")
		if len(f.backends) != 0 {
			t.Fatal("relay started despite successful replacement")
		}
	})
}

func TestEdgeRelayAfterBoundedReplacements(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t, nextSite, thirdSite)
		f.survey(t)
		for _, ip := range []netip.Addr{firstSite, nextSite, thirdSite} {
			if len(f.backends) != 0 {
				t.Fatal("premature relay")
			}
			f.pending(t, ip).finish("Edge 超时")
		}
		if len(f.excluded) != 2 || len(f.backends) != 1 || len(f.backends[0]) == 0 {
			t.Fatalf("attempts=%v relay=%v", f.excluded, f.backends)
		}
		for _, ip := range f.backends[0] {
			if !slices.Contains([]netip.Addr{firstSite, nextSite, thirdSite}, ip) {
				t.Fatalf("unverified relay target %v", ip)
			}
		}
		trial := f.pending(t, testRelayIP)
		f.server.hits.Add(1)
		trial.finish("")
		f.assertSite(t, testRelayIP)
		if s := f.status(t, "接力通过"); f.server.closed.Load() || s.Busy || !s.CanEdge {
			t.Fatalf("working relay discarded: %+v", s)
		}
	})
}

func TestEdgeRelayRollback(t *testing.T) {
	for _, scenario := range []string{"no traffic", "failed page", "bind failed", "stale DNS"} {
		t.Run(scenario, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startEdgeFixture(t)
				// Pre-existing traffic must never count as proof of this trial.
				f.server.hits.Store(3)
				f.badResolver = scenario == "stale DNS"
				if scenario == "bind failed" {
					f.bindErr = errors.New("address in use")
				}
				f.survey(t)
				f.pending(t, firstSite).finish("Edge 超时")
				if len(f.backends) != 1 || !slices.Equal(f.backends[0], []netip.Addr{firstSite}) {
					t.Fatalf("relay targets=%v", f.backends)
				}
				if f.bindErr == nil && !f.badResolver {
					trial := f.pending(t, testRelayIP)
					if scenario == "no traffic" {
						trial.finish("")
					} else {
						f.server.hits.Add(1)
						trial.finish("Edge 失败")
					}
				}
				if f.bindErr == nil && !f.server.closed.Load() {
					t.Fatal("unused relay still listening")
				}
				f.assertSite(t, firstSite)
				status := "仅系统"
				if scenario == "failed page" {
					status = "Edge 失败"
				} else if scenario == "bind failed" {
					status = "Edge 超时"
				}
				if s := f.status(t, status); !s.Problem || s.Busy || len(f.calls) != 0 || !slices.Equal(f.verified, []netip.Addr{firstSite, firstSite}) {
					t.Fatalf("expected rollback and system-only recheck, verified=%v state=%+v", f.verified, s)
				}
			})
		})
	}
}

func TestEdgeRelayCleanup(t *testing.T) {
	for _, action := range []string{"pause", "tun", "flclash", "switch network", "exit"} {
		t.Run(action, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startEdgeFixture(t)
				f.survey(t)
				f.pending(t, firstSite).finish("Edge 失败")
				trial := f.pending(t, testRelayIP)
				inFlight := action == "pause" || action == "switch network" || action == "exit"
				f.server.hits.Add(1)
				if !inFlight {
					trial.finish("")
					f.status(t, "接力通过")
				}
				f.assertSite(t, testRelayIP)
				switch action {
				case "pause":
					f.action("pause")
				case "exit":
					f.cancel()
					synctest.Wait()
				default:
					route := winproxy.State{Mode: action}
					if action == "switch network" {
						route = winproxy.State{Mode: "direct", Detail: "new route"}
					}
					f.network.Store(route)
					advanceMonitor(poll)
				}
				if trial.ctx.Err() == nil || !f.server.closed.Load() {
					t.Fatal("old trial or relay still active")
				}
				f.checkWrites(t, nil)
				if inFlight {
					trial.finish("")
				}
				f.checkWrites(t)
				if action == "switch network" {
					r := f.next(t)
					if !r.full || len(r.prev)+len(r.except) != 0 {
						t.Fatal("old network state leaked")
					}
					r.complete(append(edgeReports(), webOK)...)
					f.pending(t, firstSite).finish("")
					f.status(t, "Edge 通过")
					f.assertSite(t, firstSite)
				}
				if action == "exit" && (!f.stopped || f.err != nil) {
					t.Fatalf("exit error: %v", f.err)
				}
			})
		})
	}
}

func TestEdgeRelayHealthUsesPublicIPAndRetestRequiresNewHit(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t)
		f.survey(t)
		f.pending(t, firstSite).finish("Edge 失败")
		trial := f.pending(t, testRelayIP)
		f.server.hits.Add(1)
		trial.finish("")
		f.status(t, "接力通过")
		advanceMonitor(health)
		r := f.next(t)
		if r.prev[web].ip != firstSite || slices.Contains(r.except, firstSite) {
			t.Fatal("relay leaked into the next survey or its public IP stayed quarantined")
		}
		r.complete(append(edgeReports(), webOK)...)
		f.assertSite(t, testRelayIP)
		if len(f.calls) != 0 || f.server.closed.Load() {
			t.Fatal("health check interrupted a working relay")
		}
		f.action("edge")
		f.pending(t, testRelayIP).finish("") // no fresh connection during this check
		f.assertSite(t, firstSite)
		if s := f.status(t, "仅系统"); !s.Problem || !f.server.closed.Load() {
			t.Fatal("old hits accepted as evidence of a new browser session")
		}
	})
}

func TestEdgeSwitchLeavesRelayForDirect(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t)
		f.survey(t)
		f.pending(t, firstSite).finish("Edge 超时")
		trial := f.pending(t, testRelayIP)
		f.server.hits.Add(1)
		trial.finish("")
		f.status(t, "接力通过")
		f.action("switch")
		if !f.server.closed.Load() {
			t.Fatal("switch left listener open")
		}
		f.pending(t, firstSite).finish("Edge 超时")
		f.assertSite(t, firstSite)
		if len(f.backends) != 1 || !f.view(t).Problem {
			t.Fatal("automatically entered relay again after manual opt-out")
		}
		// The opt-out applies to this run, even when the monitor resets.
		for _, reset := range []string{"resume", "network change"} {
			if reset == "resume" {
				f.action("pause")
				f.action("resume")
				f.checkWrites(t, nil, nil)
			} else {
				f.network.Store(winproxy.State{Mode: "direct", Detail: "new network"})
				advanceMonitor(poll)
				f.checkWrites(t, nil)
			}
			f.survey(t)
			f.pending(t, firstSite).finish("Edge 失败")
			f.assertSite(t, firstSite)
			if len(f.backends) != 1 || len(f.calls) != 0 {
				t.Fatalf("lost relay opt-out after %s", reset)
			}
		}
	})
}

func TestEdgeRouteChangeAtCompletion(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t, nextSite)
		f.survey(t)
		call := f.pending(t, firstSite)
		f.assertSite(t, firstSite)
		f.network.Store(winproxy.State{Mode: "flclash"})
		// No timer tick between the switch and receipt of a late failure.
		call.finish("Edge 超时")
		f.checkWrites(t, nil)
		if len(f.calls)+len(f.excluded)+len(f.backends) != 0 || f.view(t).CanEdge {
			t.Fatal("stale browser failure initiated work on a proxy route")
		}
	})
}

func TestEdgeRefreshSurveysBeforeBrowser(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startEdgeFixture(t)
		f.survey(t)
		f.pending(t, firstSite).finish("")
		f.assertSite(t, firstSite)
		f.action("refresh")
		if len(f.calls) != 0 {
			t.Fatal("full refresh started Edge against the previous selection")
		}
		r := f.next(t)
		if !r.full {
			t.Fatal("refresh did not force a full survey")
		}
		r.complete(append(edgeReports(), report{web, choice{ip: nextSite}})...)
		f.pending(t, nextSite).finish("")
		f.assertSite(t, nextSite)
		f.status(t, "Edge 通过")
	})
}

func TestDirectEdgeSuccessExpires(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		s := session{edge: edgeState{available: true}}
		s.finishEdge(firstSite, "", 0)
		time.Sleep(reselect - time.Second)
		if s.edge.wants(firstSite) || !s.edge.wants(nextSite) {
			t.Fatal("unexpected probe cadence")
		}
		time.Sleep(time.Second)
		if !s.edge.wants(firstSite) {
			t.Fatal("did not refresh old Edge result")
		}
	})
}
