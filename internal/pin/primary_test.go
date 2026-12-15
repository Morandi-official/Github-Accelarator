//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"slices"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Each verification and alternate lookup is completed independently by the
// test. Hold even cancelled requests open to exercise late OS completions.
type pageCall struct {
	ctx    context.Context
	ip     netip.Addr
	except []netip.Addr
	reply  chan pageResult
}

type pageFixture struct {
	monitorFixture
	calls chan pageCall
}

func startPage(t *testing.T, manual bool) *pageFixture {
	t.Helper()
	f := &pageFixture{calls: make(chan pageCall, 8)}
	var installed atomic.Value
	installed.Store(netip.Addr{})
	f.configure = func(m *monitor, parent context.Context) {
		wait := func(ctx context.Context, ip netip.Addr, except []netip.Addr) pageResult {
			answer := make(chan pageResult, 1)
			f.calls <- pageCall{ctx, ip, except, answer}
			select {
			case result := <-answer:
				return result
			case <-parent.Done():
				return pageResult{}
			}
		}
		m.verify = func(ctx context.Context, ip netip.Addr) (time.Duration, string) {
			if ip != installed.Load().(netip.Addr) {
				t.Errorf("checking %s before it was installed", ip)
			}
			result := wait(ctx, ip, nil)
			return result.delay, result.reason
		}
		m.alternate = func(ctx context.Context, except []netip.Addr) choice {
			return wait(ctx, netip.Addr{}, except).next
		}
	}
	startMonitor(t, &f.monitorFixture, func(pins map[string]netip.Addr) ([]string, error) {
		if manual && pins[web].IsValid() {
			return []string{web}, nil
		}
		installed.Store(pins[web])
		return nil, nil
	})
	f.checkWrites(t, nil)
	return f
}

func (r pageCall) finish(result pageResult) {
	r.reply <- result
	synctest.Wait()
}

func (f *pageFixture) call(t *testing.T, ip netip.Addr, blocked ...netip.Addr) pageCall {
	t.Helper()
	select {
	case r := <-f.calls:
		if r.ip != ip || len(r.except) != len(blocked) {
			t.Fatalf("got check=%v excluded=%v, want %v %v", r.ip, r.except, ip, blocked)
		}
		for _, addr := range blocked {
			if !slices.Contains(r.except, addr) {
				t.Fatalf("missing %s in %v", addr, r.except)
			}
		}
		return r
	default:
		t.Fatalf("missing check=%v excluded=%v", ip, blocked)
	}
	return pageCall{}
}

func (f *pageFixture) webState(t *testing.T, status string, busy, canSwitch bool) {
	t.Helper()
	s := f.view(t)
	for _, row := range s.Rows {
		if row.Host == web && row.Status == status && s.Busy == busy && s.CanSwitch == canSwitch {
			return
		}
	}
	t.Fatalf("want %q busy=%v switch=%v, got %+v", status, busy, canSwitch, s)
}

var (
	firstSite  = webOK.choice.ip
	nextSite   = netip.MustParseAddr("20.205.243.166")
	thirdSite  = netip.MustParseAddr("172.182.252.133")
	pageOK     = pageResult{delay: time.Second}
	pageFailed = pageResult{reason: "网页超时"}
)

func withRelease(site netip.Addr) map[string]netip.Addr {
	m := map[string]netip.Addr{release: releaseOK.choice.ip}
	if site.IsValid() {
		m[web] = site
	}
	return m
}

func TestPrimaryVerifyAfterWriteAndAgainOnHealth(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startPage(t, false)
		r := f.next(t)
		r.emit(webOK)
		synctest.Wait()
		if len(f.calls) != 0 {
			t.Fatal("verified before a commit")
		}
		advanceMonitor(poll)
		f.checkWrites(t, map[string]netip.Addr{web: firstSite})
		f.webState(t, "复核中", true, true)
		verify := f.call(t, firstSite)

		// Completing the rest of the survey must not start a duplicate
		// check or count a provisional pin as an end-to-end success.
		r.complete(releaseOK)
		f.checkWrites(t, withRelease(firstSite))
		f.webState(t, "复核中", true, true)
		if len(f.calls) != 0 || verify.ctx.Err() != nil {
			t.Fatal("duplicate check")
		}
		verify.finish(pageOK)
		f.webState(t, "已验证", false, true)
		f.checkWrites(t)
		advanceMonitor(health)
		f.next(t).complete(webOK, releaseOK)
		f.webState(t, "复核中", true, true)
		f.call(t, firstSite).finish(pageOK)
		f.webState(t, "已验证", false, true)
	})
}

func TestPrimaryFailureReplacesOnlyWeb(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startPage(t, false)
		f.next(t).complete(webOK, releaseOK)
		f.call(t, firstSite).finish(pageFailed)
		f.checkWrites(t, withRelease(firstSite), withRelease(netip.Addr{}))
		f.webState(t, "换址中", true, false)
		f.call(t, netip.Addr{}, firstSite).finish(pageResult{next: choice{ip: nextSite}})
		f.checkWrites(t, withRelease(nextSite))
		f.webState(t, "复核中", true, true)
		f.call(t, nextSite).finish(pageOK)
		f.webState(t, "已验证", false, true)

		// Refresh doesn't bypass cooldown. The healthy successor keeps
		// its stability preference, including at the next health check.
		f.action("refresh")
		r := f.next(t)
		if !r.full || r.prev[web].ip != nextSite || !slices.Equal(r.except, []netip.Addr{firstSite}) {
			t.Fatalf("refresh prev=%v excluded=%v", r.prev, r.except)
		}
	})
}

func TestPrimarySwitchDuringSurvey(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startPage(t, false)
		r := f.next(t)
		r.emit(webOK)
		r.emit(releaseOK)
		synctest.Wait()
		advanceMonitor(poll)
		old := f.call(t, firstSite)
		f.action("switch")
		f.action("switch")
		f.action("refresh")
		if old.ctx.Err() == nil {
			t.Fatal("old check not cancelled")
		}
		f.checkWrites(t, withRelease(firstSite), withRelease(netip.Addr{}))
		f.call(t, netip.Addr{}, firstSite).finish(pageResult{next: choice{ip: nextSite}})
		next := f.call(t, nextSite)
		old.finish(pageOK)
		f.webState(t, "复核中", true, true)
		next.finish(pageOK)

		// The survey that began before the switch can still report
		// other domains but cannot reinstate its old homepage address.
		rawIP := netip.MustParseAddr("185.199.111.133")
		r.complete(webOK, report{raw, choice{ip: rawIP}})
		final := withRelease(nextSite)
		final[raw] = rawIP
		f.checkWrites(t, withRelease(nextSite), final)
		f.webState(t, "已验证", false, true)
		if len(f.calls) != 0 || len(f.rounds) != 0 {
			t.Fatal("unexpected extra work after switch")
		}
	})
}

func TestPrimaryRetriesAreBounded(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startPage(t, false)
		f.next(t).complete(webOK, releaseOK)
		ips := []netip.Addr{firstSite, nextSite, thirdSite}
		for i, ip := range ips {
			if i > 0 {
				f.call(t, netip.Addr{}, ips[:i]...).finish(pageResult{next: choice{ip: ip}})
			}
			f.call(t, ip).finish(pageFailed)
			f.checkWrites(t, withRelease(ip), withRelease(netip.Addr{}))
		}
		f.webState(t, pageFailed.reason, false, false)
		advanceMonitor(30*time.Second - poll)
		if len(f.calls) != 0 || len(f.rounds) != 0 {
			t.Fatal("unbounded immediate retries")
		}
		advanceMonitor(poll)
		r := f.next(t)
		if len(r.except) != len(ips) || r.prev[web].ip.IsValid() {
			t.Fatalf("failed IP re-entered health pool: %v %v", r.prev, r.except)
		}
		for _, ip := range ips {
			if !slices.Contains(r.except, ip) {
				t.Fatalf("%s no longer excluded", ip)
			}
		}
	})
}

func TestPrimaryExclusionExpiry(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var p primary
		p.reject(firstSite, pageFailed.reason)
		advanceMonitor(time.Second)
		p.reject(nextSite, "手动换址")
		advanceMonitor(3*time.Minute - time.Second - time.Nanosecond)
		if len(p.excluded()) != 2 {
			t.Fatal("early expiry")
		}
		advanceMonitor(time.Nanosecond)
		if !slices.Equal(p.excluded(), []netip.Addr{nextSite}) {
			t.Fatal("per-address expiration failed")
		}
		advanceMonitor(time.Second)
		if len(p.excluded()) != 0 || len(p.blocked) != 0 {
			t.Fatal("expired exclusion leaked")
		}
	})
}

func TestPrimaryResolutionFailureDoesNotBlamePeer(t *testing.T) {
	for _, reason := range []string{pinprobe.Mismatch, pinprobe.DNSFailure} {
		t.Run(reason, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startPage(t, false)
				f.next(t).complete(webOK, releaseOK)
				f.call(t, firstSite).finish(pageResult{reason: reason})
				f.checkWrites(t, withRelease(firstSite), withRelease(netip.Addr{}))
				f.webState(t, reason, false, false)
				advanceMonitor(30 * time.Second)
				r := f.next(t)
				if len(f.calls) != 0 || len(r.except) != 0 {
					t.Fatal("resolver failure incorrectly rotated or banned an IP")
				}
			})
		})
	}
}

func TestPrimaryManualHostsRecord(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startPage(t, true)
		f.next(t).complete(webOK, releaseOK)
		f.webState(t, "已跳过", false, false)
		f.action("switch")
		f.checkWrites(t, withRelease(firstSite))
		if len(f.calls) != 0 {
			t.Fatal("verified or replaced a user-owned hosts record")
		}
	})
}

func TestPrimarySwitchExcludesInstalledNotPendingAddress(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startPage(t, false)
		f.next(t).complete(webOK, releaseOK)
		f.call(t, firstSite).finish(pageOK)
		f.action("refresh")
		r := f.next(t)
		r.emit(report{web, choice{ip: nextSite}})
		synctest.Wait() // The newly selected IP has not reached a writer tick.
		f.action("switch")
		f.checkWrites(t, withRelease(firstSite), withRelease(netip.Addr{}))
		f.call(t, netip.Addr{}, firstSite).finish(pageResult{next: choice{ip: nextSite}})
		f.call(t, nextSite).finish(pageOK)
		r.complete(releaseOK)
		f.webState(t, "已验证", false, true)
		f.checkWrites(t, withRelease(nextSite), withRelease(nextSite))
	})
}

func TestPrimaryRejectsLateResultsAcrossRoutes(t *testing.T) {
	for _, job := range []string{"verify", "alternate", "before-poll"} {
		t.Run(job, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startPage(t, false)
				f.next(t).complete(webOK, releaseOK)
				old := f.call(t, firstSite)
				late := pageFailed
				f.checkWrites(t, withRelease(firstSite))
				if job == "alternate" {
					old.finish(pageFailed)
					old = f.call(t, netip.Addr{}, firstSite)
					late = pageResult{next: choice{ip: thirdSite}}
					f.checkWrites(t, withRelease(netip.Addr{}))
				}
				f.network.Store(winproxy.State{Mode: "direct", Detail: "new route"})
				if job == "before-poll" {
					old.finish(pageOK)
				} else {
					advanceMonitor(poll)
				}
				f.checkWrites(t, nil)
				if old.ctx.Err() == nil {
					t.Fatal("old job still active")
				}
				r := f.next(t)
				if len(r.prev) != 0 || len(r.except) != 0 || !r.full {
					t.Fatal("previous route leaked")
				}
				r.complete(webOK, releaseOK)
				f.call(t, firstSite).finish(pageOK)
				if job != "before-poll" {
					old.finish(late)
				}
				f.webState(t, "已验证", false, true)
				f.checkWrites(t, withRelease(firstSite))
				if len(f.calls) != 0 {
					t.Fatal("late result triggered another request")
				}
			})
		})
	}
}

func TestPrimaryRejectsInvalidOrExpiredChecks(t *testing.T) {
	for _, tc := range []string{"zero-delay", "expired"} {
		t.Run(tc, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startPage(t, false)
				f.next(t).complete(webOK, releaseOK)
				verify := f.call(t, firstSite)
				if tc == "expired" {
					advanceMonitor(20 * time.Second)
					if verify.ctx.Err() != context.DeadlineExceeded {
						t.Fatal("missing verification timeout")
					}
					verify.finish(pageOK)
				} else {
					verify.finish(pageResult{})
				}
				f.checkWrites(t, withRelease(firstSite), withRelease(netip.Addr{}))
				alt := f.call(t, netip.Addr{}, firstSite)
				if tc == "expired" {
					advanceMonitor(34 * time.Second)
					if alt.ctx.Err() != context.DeadlineExceeded {
						t.Fatal("missing replacement timeout")
					}
					alt.finish(pageResult{next: choice{ip: nextSite}})
				} else {
					alt.finish(pageResult{next: webOK.choice}) // examiner returned an excluded IP
				}
				f.checkWrites(t)
				f.webState(t, "网页超时", false, false)
				if len(f.calls) != 0 {
					t.Fatal("invalid replacement accepted")
				}
			})
		})
	}
}
