//go:build go1.25

package pin

import (
	"context"
	"errors"
	"maps"
	"net/netip"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Run the real monitor loop on a virtual clock. No hosts file, OS network
// state, probes, wall-clock delays or polling for test conditions are involved.
type fakeRound struct {
	ctx    context.Context
	prev   survey
	full   bool
	except []netip.Addr
	emit   func(report)
	finish chan struct{}
}

type monitorFixture struct {
	configure func(*monitor, context.Context)
	network   atomic.Value
	rounds    chan fakeRound
	states    chan pinview.State
	actions   chan string
	cancel    context.CancelFunc
	writes    []map[string]netip.Addr
	stopped   bool
	err       error
}

func startMonitor(t *testing.T, f *monitorFixture, apply writer) {
	t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	f.cancel = cancel
	f.network.Store(winproxy.State{Mode: "direct"})
	f.rounds = make(chan fakeRound, 8)
	f.actions = make(chan string, 1)
	f.states = make(chan pinview.State, 1)
	m := monitor{
		interval: poll,
		detect:   func() winproxy.State { return f.network.Load().(winproxy.State) },
		apply: func(pins map[string]netip.Addr) ([]string, error) {
			f.writes = append(f.writes, maps.Clone(pins))
			if apply != nil {
				return apply(pins)
			}
			return nil, nil
		},
		verify: func(context.Context, netip.Addr) (time.Duration, string) { return time.Second, "" },
		examine: func(child context.Context, prev survey, full bool, except []netip.Addr, emit func(report)) {
			// Deliberately allow reports after the child was cancelled to
			// simulate a slow system operation completing on the old route.
			finish := make(chan struct{})
			f.rounds <- fakeRound{child, prev, full, except, emit, finish}
			select {
			case <-finish:
			case <-ctx.Done():
			}
		},
	}
	if f.configure != nil {
		f.configure(&m, ctx)
	}
	go func() {
		f.err = m.run(ctx, f.states, f.actions)
		f.stopped = true
	}()
	t.Cleanup(func() { cancel(); synctest.Wait() })
	synctest.Wait()
}

func (f *monitorFixture) next(t *testing.T) fakeRound {
	t.Helper()
	select {
	case r := <-f.rounds:
		return r
	default:
		t.Fatalf("expected a new round, writes=%v error=%v", f.writes, f.err)
	}
	return fakeRound{}
}

func (f *monitorFixture) view(t *testing.T) pinview.State {
	t.Helper()
	select {
	case s := <-f.states:
		return s
	default:
		t.Fatal("no view update")
	}
	return pinview.State{}
}

func (f *monitorFixture) action(action string) {
	f.actions <- action
	synctest.Wait()
}

func (f *monitorFixture) checkWrites(t *testing.T, want ...map[string]netip.Addr) {
	t.Helper()
	if len(f.writes) != len(want) {
		t.Fatalf("writes=%v want %v", f.writes, want)
	}
	for i, got := range f.writes {
		if (got == nil) != (want[i] == nil) || !maps.Equal(got, want[i]) {
			t.Fatalf("write %d=%#v want %#v", i, got, want[i])
		}
	}
	f.writes = nil
}

func advanceMonitor(d time.Duration) {
	time.Sleep(d)
	synctest.Wait()
}

func (r fakeRound) complete(results ...report) {
	for _, result := range results {
		r.emit(result)
	}
	close(r.finish)
	synctest.Wait()
}

var (
	webOK     = report{web, choice{ip: netip.MustParseAddr("20.247.166.64"), delay: time.Second}}
	releaseOK = report{release, choice{ip: netip.MustParseAddr("185.199.110.133"), speed: 2 << 20}}
)

func TestMonitorRouteInterruptsSlowRound(t *testing.T) {
	for _, mode := range []string{"tun", "flclash", "blocked", "offline"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				var f monitorFixture
				startMonitor(t, &f, nil)
				old := f.next(t)
				old.emit(webOK)
				synctest.Wait()
				advanceMonitor(poll)
				f.checkWrites(t, nil, map[string]netip.Addr{web: webOK.choice.ip})
				if !f.view(t).Busy {
					t.Fatal("partial result ended the round")
				}

				f.network.Store(winproxy.State{Mode: mode})
				advanceMonitor(poll)
				f.checkWrites(t, nil)
				if old.ctx.Err() == nil || f.view(t).Busy {
					t.Fatal("old round still active")
				}
				f.action("refresh")
				advanceMonitor(health)
				if len(f.rounds) != 0 {
					t.Fatal("started probes on an ineligible route")
				}

				f.network.Store(winproxy.State{Mode: "direct"})
				advanceMonitor(poll)
				fresh := f.next(t)
				if !fresh.full || len(fresh.prev) != 0 {
					t.Fatal("reused old route")
				}
				old.complete(releaseOK)
				advanceMonitor(poll)
				f.checkWrites(t, nil)
				fresh.complete(webOK)
				f.checkWrites(t, map[string]netip.Addr{web: webOK.choice.ip})
			})
		})
	}
}

func TestMonitorNetworkChangesAroundWrite(t *testing.T) {
	for _, phase := range []string{"before", "during"} {
		t.Run(phase, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				var f monitorFixture
				next := winproxy.State{Mode: "direct", Detail: "other network"}
				startMonitor(t, &f, func(pins map[string]netip.Addr) ([]string, error) {
					if pins != nil && phase == "during" {
						f.network.Store(next)
					}
					return nil, nil
				})
				r := f.next(t)
				if phase == "before" {
					f.network.Store(next)
				}
				r.complete(webOK)
				if phase == "before" {
					f.checkWrites(t, nil, nil)
				} else {
					f.checkWrites(t, nil, map[string]netip.Addr{web: webOK.choice.ip}, nil)
				}
				// A reset at commit must not inherit the old retry timer.
				fresh := f.next(t)
				if !fresh.full || len(fresh.prev) != 0 || !f.view(t).Busy {
					t.Fatal("switch failed to immediately reselect")
				}
			})
		})
	}
}

func TestMonitorPauseResumeExit(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var f monitorFixture
		startMonitor(t, &f, nil)
		old := f.next(t)
		old.emit(webOK)
		synctest.Wait()
		advanceMonitor(poll)
		f.action("pause")
		f.checkWrites(t, nil, map[string]netip.Addr{web: webOK.choice.ip}, nil)
		if old.ctx.Err() == nil || !f.view(t).Paused {
			t.Fatal("pause did not stop selection")
		}
		old.complete(releaseOK)
		f.action("refresh")
		advanceMonitor(health)
		if len(f.rounds) != 0 {
			t.Fatal("refresh bypassed pause")
		}
		f.checkWrites(t)
		f.action("resume")
		r := f.next(t)
		if !r.full || len(r.prev) != 0 || f.view(t).Paused {
			t.Fatal("resume did not reselect")
		}
		r.emit(releaseOK)
		synctest.Wait()
		advanceMonitor(poll)
		f.cancel()
		synctest.Wait()
		f.checkWrites(t, nil, map[string]netip.Addr{release: releaseOK.choice.ip}, nil)
		if !f.stopped || r.ctx.Err() == nil || f.err != nil {
			t.Fatalf("exit: %v", f.err)
		}
	})
}

func TestMonitorRetryHealthAndSkippedRows(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var f monitorFixture
		startMonitor(t, &f, func(pins map[string]netip.Addr) ([]string, error) {
			if pins[web].IsValid() {
				return []string{web}, nil
			}
			return nil, nil
		})
		for _, delay := range []time.Duration{30 * time.Second, time.Minute, health, health} {
			f.next(t).complete()
			advanceMonitor(delay - poll)
			if len(f.rounds) != 0 {
				t.Fatal("retry fired too early")
			}
			advanceMonitor(poll)
		}
		f.next(t).complete(webOK, releaseOK)
		s := f.view(t)
		if s.Busy || !s.Problem {
			t.Fatalf("skipped pin not reported: %+v", s)
		}
		rows := make(map[string]pinview.Row)
		for _, row := range s.Rows {
			rows[row.Host] = row
		}
		if rows[web].IP != "—" || rows[web].Status != "已跳过" || rows[release].IP != releaseOK.choice.ip.String() {
			t.Fatalf("incorrect applied rows: %v", rows)
		}
		advanceMonitor(health)
		healthRound := f.next(t)
		if healthRound.full || healthRound.prev[release].ip != releaseOK.choice.ip {
			t.Fatal("expected incremental health check")
		}
		f.writes = nil
		healthRound.complete(webOK) // no Release result before deadline
		f.checkWrites(t, map[string]netip.Addr{web: webOK.choice.ip})
		advanceMonitor(30 * time.Second)
		f.next(t).complete(webOK, releaseOK)
		f.action("refresh")
		if !f.next(t).full {
			t.Fatal("manual refresh did not trigger full selection")
		}
	})
}

func TestMonitorPeriodicSelectionAndTimeout(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var f monitorFixture
		startMonitor(t, &f, nil)
		r := f.next(t)
		for elapsed := time.Duration(0); elapsed < reselect; elapsed += health {
			if r.full != (elapsed == 0) {
				t.Fatalf("unexpected full=%v at %v", r.full, elapsed)
			}
			r.complete(webOK, releaseOK)
			advanceMonitor(health)
			r = f.next(t)
		}
		if !r.full || r.prev[web].ip != webOK.choice.ip {
			t.Fatal("scheduled re-selection failed to reconsider previous addresses")
		}

		// If the worker reaches the probe deadline with no reports, the
		// previous round's successful pins must not survive completion.
		f.writes = nil
		deadline, ok := r.ctx.Deadline()
		if !ok {
			t.Fatal("missing round timeout")
		}
		advanceMonitor(time.Until(deadline))
		if r.ctx.Err() != context.DeadlineExceeded {
			t.Fatalf("round not expired: %v", r.ctx.Err())
		}
		r.complete()
		f.checkWrites(t, map[string]netip.Addr{})
		for _, row := range f.view(t).Rows {
			if row.IP != "—" || row.Status != "超时" {
				t.Fatalf("stale row after timeout: %+v", row)
			}
		}
	})
}

func TestMonitorWriteFailureAlwaysRestores(t *testing.T) {
	for _, failAt := range []string{"startup", "apply", "pause", "exit"} {
		t.Run(failAt, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				var f monitorFixture
				writeErr, restoreErr := errors.New("write failed"), errors.New("restore failed")
				startMonitor(t, &f, func(pins map[string]netip.Addr) ([]string, error) {
					switch {
					case failAt == "startup" && len(f.writes) == 1,
						failAt == "apply" && pins != nil,
						failAt == "pause" && len(f.writes) == 3:
						return nil, writeErr
					case pins == nil && len(f.writes) > 1:
						return nil, restoreErr
					}
					return nil, nil
				})
				if failAt != "startup" {
					f.next(t).complete(webOK)
				}
				switch failAt {
				case "pause":
					f.action("pause")
				case "exit":
					f.cancel()
					synctest.Wait()
				}
				if !f.stopped || !errors.Is(f.err, restoreErr) || !strings.Contains(f.err.Error(), "ga.exe restore") {
					t.Fatalf("missing restoration error: %v, writes=%v", f.err, f.writes)
				}
				if failAt != "exit" && !errors.Is(f.err, writeErr) {
					t.Fatalf("lost original failure: %v", f.err)
				}
				if failAt == "startup" && len(f.rounds) != 0 {
					t.Fatal("probed after startup cleanup failed")
				}
			})
		})
	}
}
