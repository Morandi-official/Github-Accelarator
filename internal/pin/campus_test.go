//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"errors"
	"maps"
	"net/netip"
	"slices"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Run the desktop loop with a virtual clock. Its external collaborators
// never bind sockets, contact a resolver, edit hosts or start another process.
var campusIPs = map[string]netip.Addr{
	web:     netip.MustParseAddr("20.247.166.64"),
	raw:     netip.MustParseAddr("185.199.108.133"),
	release: netip.MustParseAddr("185.199.109.133"),
}

type campusTestRelay struct {
	pick   func(string) []netip.Addr
	report func(string, netip.Addr, time.Duration, bool)
	close  func()
	closed bool
}

func (*campusTestRelay) CountHost(string) uint64 { return 0 }
func (r *campusTestRelay) Close() {
	r.close()
	r.closed = true
}

type campusFixture struct {
	t         *testing.T
	cfg       campusConfig
	mode      atomic.Value
	current   atomic.Pointer[campusTestRelay]
	relays    []*campusTestRelay
	bindErr   error
	write     writer
	installed atomic.Value
	writes    []map[string]netip.Addr
	states    chan pinview.State
	actions   chan string
	panel     pinview.State
	cancel    context.CancelFunc
	done      atomic.Bool
	keep      bool
	err       error
}

func newCampusFixture(t *testing.T) *campusFixture {
	f := &campusFixture{t: t, states: make(chan pinview.State, 1), actions: make(chan string, 1)}
	f.mode.Store(winproxy.State{Mode: "direct"})
	cfg := defaults()
	cfg.policy = "test"
	cfg.partials, cfg.markPartial = nil, nil
	cfg.alternatives = nil
	cfg.recheck = nil
	cfg.recover = nil // Recovery probes fall back to the fixture heartbeat.
	cfg.detect = func() winproxy.State { return f.mode.Load().(winproxy.State) }
	cfg.network = func() (string, bool) { return "test", false }
	cfg.load = func(string) map[string][]netip.Addr { return nil }
	cfg.save = func(string, map[string][]netip.Addr) {}
	cfg.download = func() {}
	cfg.apply = func(pins map[string]netip.Addr) ([]string, error) {
		f.writes = append(f.writes, maps.Clone(pins))
		var skipped []string
		var err error
		if f.write != nil {
			skipped, err = f.write(pins)
		}
		if err == nil {
			next := maps.Clone(pins)
			for _, h := range skipped {
				delete(next, h)
			}
			f.installed.Store(next)
		}
		return skipped, err
	}
	cfg.listen = func(ctx context.Context, pick func(string) []netip.Addr, report func(string, netip.Addr, time.Duration, bool)) (poolServer, error) {
		if f.bindErr != nil {
			return nil, f.bindErr
		}
		r := &campusTestRelay{pick: pick, report: report}
		r.close = func() {
			if !f.current.CompareAndSwap(r, nil) {
				t.Error("wrong listener closed")
			}
			if ctx.Err() != nil {
				t.Error("listener cancelled before explicit close")
			}
			for h, ip := range f.pins() {
				if ip.IsLoopback() {
					t.Error("listener closed with loopback entry for", h)
				}
			}
		}
		if f.current.Swap(r) != nil {
			t.Error("two concurrent listeners")
		}
		f.relays = append(f.relays, r)
		return r, nil
	}
	cfg.lookup = func(_ context.Context, h string, _ bool) []route.Candidate {
		if ip, ok := campusIPs[h]; ok {
			return []route.Candidate{{IP: ip, Source: "test"}}
		}
		return nil
	}
	cfg.beat = func(context.Context, string, netip.Addr) pinprobe.Sample {
		return pinprobe.Sample{TCP: time.Millisecond, TLS: 2 * time.Millisecond}
	}
	cfg.measure = func(_ context.Context, h string, _ netip.Addr, _ pinprobe.Asset, _ string) pinprobe.Sample {
		if h == web {
			return pinprobe.Sample{Elapsed: time.Second, Bytes: 128 << 10, BPS: 128 << 10}
		}
		return pinprobe.Sample{Status: "请求超时"}
	}
	cfg.meta = func(context.Context, netip.Addr) ([]netip.Prefix, []netip.Prefix) { return nil, nil }
	cfg.ticket = func(context.Context, netip.Addr, netip.Addr) pinprobe.Asset { return pinprobe.Asset{} }
	cfg.edge = nil // Also disable startBrowser's live Windows resolution check.
	f.cfg = cfg
	return f
}
func (f *campusFixture) pins() map[string]netip.Addr {
	pins, _ := f.installed.Load().(map[string]netip.Addr)
	return pins
}

func (f *campusFixture) start(direct bool) {
	ctx, cancel := context.WithCancel(context.Background())
	f.cancel = cancel
	go func() {
		f.keep, f.err = f.cfg.run(ctx, f.states, f.actions, direct)
		f.done.Store(true)
	}()
	f.t.Cleanup(func() {
		cancel()
		synctest.Wait()
		if !f.done.Load() || f.current.Load() != nil || !f.keep && len(f.pins()) != 0 {
			f.t.Error("shutdown left an active controller, listener or mapping", f.pins())
		}
	})
	f.settle()
}

// Only the controller writes the fixture's snapshots. Read them after all
// pending controller and worker goroutines have blocked on this clock.
func (f *campusFixture) settle() {
	synctest.Wait()
	select {
	case f.panel = <-f.states:
	default:
	}
}

func (f *campusFixture) tick() {
	time.Sleep(f.cfg.interval)
	f.settle()
}

func (f *campusFixture) until(ready func() bool) {
	f.t.Helper()
	for range 40 {
		if ready() {
			return
		}
		if f.done.Load() {
			break
		}
		f.tick()
	}
	f.t.Fatalf("unexpected desktop state: %s, pins=%v stopped=%v error=%v", f.panel.Title, f.pins(), f.done.Load(), f.err)
}

func (f *campusFixture) action(name string) {
	f.actions <- name
	f.settle()
}

func TestCampusRouteChangesIgnoreOldProbesAndReports(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := newCampusFixture(t)
		var started, canceled atomic.Bool
		releaseDNS := make(chan struct{})
		finish := sync.OnceFunc(func() { close(releaseDNS) })
		lookup := f.cfg.lookup
		f.cfg.lookup = func(ctx context.Context, h string, v6 bool) []route.Candidate {
			if h == raw && started.CompareAndSwap(false, true) {
				// Simulate a resolver returning after its originating network is gone.
				select {
				case <-ctx.Done():
					canceled.Store(true)
				case <-releaseDNS:
					return nil
				}
				<-releaseDNS
				return []route.Candidate{{IP: campusIPs[release], Source: "old"}}
			}
			return lookup(ctx, h, v6)
		}
		f.start(false)
		t.Cleanup(finish)
		f.until(func() bool { return f.pins()[web] == localWeb && started.Load() })
		old := f.relays[0]
		f.mode.Store(winproxy.State{Mode: "flclash", Port: 7890})
		f.tick()
		if !old.closed || !canceled.Load() || len(f.pins()) != 0 || f.panel.Relay {
			t.Fatal("FlClash did not suspend direct work and restore hosts")
		}
		f.mode.Store(winproxy.State{Mode: "tun"})
		f.tick()
		if len(f.relays) != 1 || len(f.pins()) != 0 {
			t.Fatal("TUN started the relay")
		}
		f.mode.Store(winproxy.State{Mode: "direct"})
		f.until(func() bool { return f.pins()[web] == localWeb && f.pins()[raw] == hostfile.RelayAddr(raw) })
		if len(f.relays) != 2 {
			t.Fatal("did not start a fresh relay")
		}
		current := f.relays[1]
		finish()
		old.report(web, campusIPs[web], time.Second, false)
		f.settle()
		for range 4 {
			f.tick()
		}
		for _, h := range []string{web, raw} {
			if got := current.pick(h); !slices.Equal(got, []netip.Addr{campusIPs[h]}) {
				t.Fatal("old result contaminated the new relay", h, got)
			}
		}
		f.cancel()
		f.settle()
		if !f.done.Load() || f.keep || f.err != nil || !current.closed || len(f.pins()) != 0 {
			t.Fatal("active cancellation did not clean up", f.err)
		}
	})
}

func TestCampusPauseResumeAndReturnToPublicIPs(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := newCampusFixture(t)
		f.start(false)
		f.until(func() bool { return f.pins()[web] == localWeb && f.panel.Relay })
		f.action("pause")
		if !f.panel.Paused || !f.relays[0].closed || len(f.pins()) != 0 {
			t.Fatal("pause did not restore hosts")
		}
		f.tick()
		if len(f.relays) != 1 {
			t.Fatal("started a listener while paused")
		}
		f.action("resume")
		f.until(func() bool { return f.pins()[web] == localWeb && f.panel.Relay && !f.panel.Paused })
		f.action("switch")
		if len(f.relays) != 2 || !f.relays[1].closed || f.panel.Relay || f.pins()[web] != campusIPs[web] {
			t.Fatal("manual public-IP fallback failed", f.pins())
		}
		close(f.actions)
		f.settle()
		if !f.done.Load() || f.keep || f.err != nil || len(f.pins()) != 0 {
			t.Fatal("closing window left mappings", f.err)
		}
	})
}

func TestCampusBusyPortFallsBackWithoutPinningCache(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := newCampusFixture(t)
		f.bindErr = errors.New("listener unavailable")
		old := netip.MustParseAddr("20.205.243.166")
		f.cfg.load = func(string) map[string][]netip.Addr { return map[string][]netip.Addr{web: {old, localWeb}} }
		beat := f.cfg.beat
		f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			if ip == old {
				return pinprobe.Sample{Status: "证书失败"}
			}
			return beat(ctx, h, ip)
		}
		f.start(false)
		f.until(func() bool { return f.pins()[web] == campusIPs[web] })
		if f.panel.Relay || f.current.Load() != nil {
			t.Fatal("announced a failed listener")
		}
		f.cancel()
		f.settle()
		for _, write := range f.writes {
			for h, ip := range write {
				if ip != campusIPs[h] {
					t.Fatal("unverified or loopback fallback", h, ip)
				}
			}
		}
	})
}

func TestCampusKeepRequiresVerifiedPublicBody(t *testing.T) {
	for _, mode := range []string{"verified", "TLS only", "changed route"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := newCampusFixture(t)
				measured := atomic.Bool{}
				measure := f.cfg.measure
				f.cfg.measure = func(ctx context.Context, h string, ip netip.Addr, a pinprobe.Asset, css string) pinprobe.Sample {
					if h == web {
						measured.Store(true)
						if mode == "TLS only" {
							return pinprobe.Sample{Status: "请求超时"}
						}
					}
					return measure(ctx, h, ip, a, css)
				}
				f.write = func(pins map[string]netip.Addr) ([]string, error) {
					if mode == "changed route" && pins[web] == campusIPs[web] {
						f.mode.Store(winproxy.State{Mode: "flclash", Port: 7890})
					}
					return nil, nil
				}
				f.start(false)
				f.until(func() bool {
					return measured.Load() && f.pins()[web] == localWeb && f.pins()[release] == hostfile.RelayAddr(release) &&
						(mode == "TLS only" || f.panel.CanKeep)
				})
				if mode == "TLS only" && f.panel.CanKeep {
					t.Fatal("offered to retain an unverified body")
				}
				f.action("keep")
				if !f.done.Load() || f.err != nil || !f.relays[0].closed {
					t.Fatal("keep action did not exit cleanly", f.err)
				}
				if mode == "verified" {
					if !f.keep || !maps.Equal(f.pins(), map[string]netip.Addr{web: campusIPs[web]}) {
						t.Fatal("keep must retain only the site with a verified public response", f.pins())
					}
				} else if f.keep || len(f.pins()) != 0 {
					t.Fatal("unsafe keep was not rolled back", f.pins())
				}
			})
		})
	}
}
