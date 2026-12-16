//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"errors"
	"net/netip"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// The candidate already passed its public HTTPS probes. Only the subsequent
// system page check fails. Keep the browser result under the test's control.
type rescueFixture struct {
	edgeFixture
	confirmed []netip.Addr
}

func startRescue(t *testing.T, failure string, dns ...string) *rescueFixture {
	t.Helper()
	f := &rescueFixture{}
	f.calls = make(chan edgeCall, 4)
	var current atomic.Value
	current.Store(netip.Addr{})
	f.server.beforeClose = func() {
		if current.Load() == testRelayIP {
			t.Error("loopback mapping still live on close")
		}
	}
	f.configure = func(m *monitor, parent context.Context) {
		m.desktop = true
		m.alternate = func(context.Context, []netip.Addr) choice { return choice{} }
		m.verify = func(_ context.Context, ip netip.Addr) (time.Duration, string) {
			if current.Load() != ip {
				t.Error("verification without a matching public mapping")
			}
			f.verified = append(f.verified, ip)
			return 0, failure
		}
		m.confirm = func(ctx context.Context, ip netip.Addr) string {
			if ctx.Err() != nil {
				return pinprobe.DNSFailure
			}
			if ip != firstSite || current.Load() != ip {
				t.Error("resolution check against an unexpected address")
			}
			i := len(f.confirmed)
			f.confirmed = append(f.confirmed, ip)
			if i < len(dns) {
				return dns[i]
			}
			return ""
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
		m.localReady = func(context.Context) bool { return current.Load() == testRelayIP }
		m.relay = func(_ context.Context, ips []netip.Addr) (relayServer, error) {
			f.backends = append(f.backends, slices.Clone(ips))
			if f.bindErr != nil {
				return nil, f.bindErr
			}
			return &f.server, nil
		}
	}
	startMonitor(t, &f.monitorFixture, func(pins map[string]netip.Addr) ([]string, error) {
		current.Store(pins[web])
		return nil, nil
	})
	f.checkWrites(t, nil)
	return f
}

func (f *rescueFixture) unpinned(t *testing.T) {
	t.Helper()
	f.assertSite(t, netip.Addr{})
	s := f.view(t)
	if !s.Problem || s.Busy || s.Relay || s.CanEdge || len(f.calls) != 0 ||
		strings.Contains(s.Title, "可用") || strings.Contains(s.Title, "通过") {
		t.Fatalf("unexpected successful or pending recovery: %+v", s)
	}
	for _, row := range s.Rows {
		if row.Host == web && row.IP != "—" {
			t.Fatalf("unverified IP still advertised: %+v", row)
		}
	}
}

func TestRescueWaitsForSurveyAndRechecksAddress(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startRescue(t, "连接超时")
		r := f.next(t)
		r.emit(webOK)
		synctest.Wait()
		advanceMonitor(poll)
		f.checkWrites(t, map[string]netip.Addr{web: firstSite})
		if len(f.calls) != 0 || len(f.verified) != 1 {
			t.Fatal("wrong ordering of system and browser checks")
		}
		r.complete(edgeReports()...)
		c := f.pending(t, firstSite)
		if len(f.confirmed) != 1 || !f.view(t).Busy {
			t.Fatal("missing preflight DNS check or premature success")
		}
		c.finish("")
		if s := f.status(t, "Edge 通过"); s.Busy || !s.CanEdge || s.Relay {
			t.Fatalf("expected direct browser verification: %+v", s)
		}
		f.assertSite(t, firstSite)
		if len(f.confirmed) != 2 || len(f.backends) != 0 {
			t.Fatal("missing postflight DNS check or unexpected relay")
		}

		// A cached pass from the first survey cannot confirm a later timeout.
		advanceMonitor(health)
		f.survey(t)
		f.pending(t, firstSite).finish("未实测")
		f.unpinned(t)
	})
}

func TestRescueRequiresTransientFailure(t *testing.T) {
	for _, reason := range []string{"证书失败", "页面不符", "已取消", pinprobe.Mismatch, pinprobe.DNSFailure} {
		t.Run(reason, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startRescue(t, reason)
				f.survey(t)
				f.unpinned(t)
				if len(f.confirmed)+len(f.backends) != 0 {
					t.Fatalf("attempted to rescue %q", reason)
				}
			})
		})
	}
}

func TestRescueRejectsInconclusiveResults(t *testing.T) {
	for _, tc := range []struct{ pre, browser, post string }{
		{pinprobe.Mismatch, "", ""},
		{"", "", pinprobe.Mismatch},
		{"", "", pinprobe.DNSFailure},
		{"", "Edge 超时", pinprobe.Mismatch},
		{"", "未实测", ""},
		{"", "已取消", ""},
	} {
		t.Run(tc.pre+tc.browser+"_"+tc.post, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startRescue(t, "握手超时", tc.pre, tc.post)
				f.survey(t)
				if tc.pre == "" {
					f.pending(t, firstSite).finish(tc.browser)
				}
				f.unpinned(t)
				if len(f.backends) != 0 {
					t.Fatal("unconfirmed browser result triggered a relay")
				}
			})
		})
	}
}

func TestRescueRequiresNewRelayTraffic(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startRescue(t, "传输超时")
		f.survey(t)
		f.pending(t, firstSite).finish("Edge 失败")
		trial := f.pending(t, testRelayIP)
		if len(f.confirmed) != 2 || len(f.backends) != 1 {
			t.Fatalf("missing resolution confirmation or wrong relay count: %v %v", f.confirmed, f.backends)
		}
		f.server.hits.Add(1)
		trial.finish("")
		f.assertSite(t, testRelayIP)
		if s := f.status(t, "接力通过"); s.Busy || !s.Relay || f.server.closed.Load() {
			t.Fatalf("confirmed relay not retained: %+v", s)
		}
	})
}

func TestRescueFailedRelayDoesNotLoop(t *testing.T) {
	for _, scenario := range []string{"bind failure", "timeout", "no new handshake"} {
		t.Run(scenario, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := startRescue(t, "连接超时")
				if scenario == "bind failure" {
					f.bindErr = errors.New("address in use")
				}
				f.survey(t)
				f.pending(t, firstSite).finish("Edge 超时")
				if len(f.backends) != 1 || !slices.Equal(f.backends[0], []netip.Addr{firstSite}) {
					t.Fatalf("unexpected relay attempts %v", f.backends)
				}
				if f.bindErr == nil {
					check := f.pending(t, testRelayIP)
					if scenario == "timeout" {
						f.server.hits.Add(1)
						check.finish("Edge 超时")
					} else {
						check.finish("")
					}
					if !f.server.closed.Load() {
						t.Fatal("failed trial left the listener active")
					}
				}
				f.unpinned(t)
				if len(f.backends) != 1 || len(f.verified) > 2 {
					t.Fatalf("unbounded fallback: %v %v", f.backends, f.verified)
				}
			})
		})
	}
}

func TestRescueDiscardsLateBrowserResultOnProxySwitch(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startRescue(t, "响应中断")
		f.survey(t)
		c := f.pending(t, firstSite)
		f.assertSite(t, firstSite)
		f.network.Store(winproxy.State{Mode: "flclash"})
		advanceMonitor(poll)
		f.checkWrites(t, nil)
		if c.ctx.Err() == nil {
			t.Fatal("browser check not cancelled")
		}
		c.finish("")
		f.checkWrites(t)
		if s := f.view(t); s.CanEdge || s.Busy || s.Relay || len(f.backends) != 0 {
			t.Fatalf("stale result on proxy route: %+v", s)
		}
	})
}

// A manual recheck of a site accepted only by Edge cannot fall back to
// claiming a successful system fetch. That fetch never succeeded.
func TestRescueManualRetestCannotClaimSystemSuccess(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := startRescue(t, "连接超时")
		f.survey(t)
		f.pending(t, firstSite).finish("")
		f.status(t, "Edge 通过")
		f.action("edge")
		f.pending(t, firstSite).finish("未实测")
		s := f.view(t)
		if strings.Contains(s.Title, "系统直连可用") || strings.Contains(s.Detail, "保留直连") {
			t.Fatalf("claimed system success after a timeout: %s / %s", s.Title, s.Detail)
		}
	})
}
