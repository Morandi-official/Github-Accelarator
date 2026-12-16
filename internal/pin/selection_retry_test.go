//go:build go1.25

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

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

func TestSelectionRetryOnlyFailedStage(t *testing.T) {
	ip := netip.MustParseAddr("140.82.114.3")
	for _, tc := range []struct {
		name, failures, order, status string
	}{
		{"repository", "R", "RRHG", ""},
		{"homepage", "H", "RHHG", ""},
		{"git", "G", "RHGG", ""},
		{"all", "RHG", "RRHHGG", ""},
		{"unusable repository", "RR", "RR", "请求超时"},
		{"unusable homepage", "HH", "RHH", "首页未通过"},
		{"unusable Git", "GG", "RHGG", "Git 未通过"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			x := offlineExaminer(t)
			order, failures := "", tc.failures
			stage := func(name string) error {
				order += name
				if len(failures) > 0 && failures[:1] == name {
					failures = failures[1:]
					return context.DeadlineExceeded
				}
				return nil
			}
			x.check = func(context.Context, string, netip.Addr, pinprobe.Asset) (pinprobe.Result, error) {
				return measurement(80, 1000), stage("R")
			}
			x.home = func(context.Context, netip.Addr) (time.Duration, error) {
				return 150 * time.Millisecond, stage("H")
			}
			x.git = func(context.Context, netip.Addr) error { return stage("G") }
			c := x.test(context.Background(), web, ip, pinprobe.Asset{}, 2)
			if order != tc.order || failures != "" || c.status != tc.status || len(x.slots) != 0 {
				t.Fatalf("calls=%q remaining=%q result=%+v", order, failures, c)
			}
			if tc.status != "" {
				if c.ip.IsValid() {
					t.Fatal("incomplete evidence accepted")
				}
				return
			}
			stable := choice{ip: ip.Next(), delay: 250 * time.Millisecond}
			if c.ip != ip || c.speed != 1000 || c.delay != 150*time.Millisecond || !c.retried ||
				prefer(web, c, stable, ip) || !prefer(web, stable, c, ip) {
				t.Fatalf("recovered site displaced stable IP or lost measurements %+v", c)
			}
		})
	}
}

func TestSelectionRetryRequiresClassifiedTransient(t *testing.T) {
	for _, tc := range []struct {
		host string
		err  error
	}{
		{api, context.DeadlineExceeded},
		{raw, context.DeadlineExceeded},
		{release, context.DeadlineExceeded},
		{web, context.Canceled},
		{web, errors.New("HTTP 403")},
		{web, errors.New("TLS certificate verification failed")},
	} {
		x := offlineExaminer(t)
		calls := 0
		x.check = func(context.Context, string, netip.Addr, pinprobe.Asset) (pinprobe.Result, error) {
			calls++
			return pinprobe.Result{}, tc.err
		}
		c := x.test(context.Background(), tc.host, netip.MustParseAddr("140.82.114.3"), pinprobe.Asset{}, 2)
		if calls != 1 || c.ip.IsValid() || len(x.slots) != 0 {
			t.Fatalf("host=%s err=%v calls=%d result=%+v", tc.host, tc.err, calls, c)
		}
	}
}

func TestSelectionRetryYieldsToUntestedAddresses(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		x := offlineExaminer(t)
		x.spacing = 180 * time.Millisecond
		x.grace = 0
		x.slots = make(chan struct{}, 6)
		var ips []netip.Addr
		for ip := netip.MustParseAddr("140.82.114.3"); len(ips) < 7; ip = ip.Next() {
			ips = append(ips, ip)
		}
		x.lookup = func(context.Context, string) []netip.Addr { return ips }
		var calls [7]atomic.Int32
		x.check = func(ctx context.Context, _ string, ip netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
			i := slices.Index(ips, ip)
			n := calls[i].Add(1)
			if i == 6 {
				return measurement(80, 2000), nil
			}
			if n == 1 {
				time.Sleep(5 * time.Second)
				return pinprobe.Result{}, context.DeadlineExceeded
			}
			// An immediate retry without releasing the global and per-host
			// slots would block the only responsive candidate until timeout.
			<-ctx.Done()
			return pinprobe.Result{}, ctx.Err()
		}
		x.home = func(context.Context, netip.Addr) (time.Duration, error) { return time.Millisecond, nil }
		x.git = func(context.Context, netip.Addr) error { return nil }
		start := time.Now()
		c := x.selectHost(context.Background(), web, choice{}, pinprobe.Asset{}, true)
		synctest.Wait()
		if c.ip != ips[6] || calls[6].Load() != 1 || len(x.slots) != 0 || time.Since(start) >= 8*time.Second {
			t.Fatalf("late IP not reached or leaked probe slots: result=%+v slots=%d elapsed=%s", c, len(x.slots), time.Since(start))
		}
	})
}

func TestSelectionRetryBudgetAndCancellation(t *testing.T) {
	for _, test := range []string{"full", "health", "cancel"} {
		t.Run(test, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				x := offlineExaminer(t)
				x.spacing = 180 * time.Millisecond
				ip := netip.MustParseAddr("140.82.114.3")
				x.lookup = func(context.Context, string) []netip.Addr { return []netip.Addr{ip} }
				var calls atomic.Int32
				x.check = func(ctx context.Context, _ string, _ netip.Addr, _ pinprobe.Asset) (pinprobe.Result, error) {
					if calls.Add(1) == 1 {
						return pinprobe.Result{}, context.DeadlineExceeded
					}
					<-ctx.Done()
					return pinprobe.Result{}, ctx.Err()
				}
				ctx, cancel := context.WithCancel(context.Background())
				defer cancel()
				start := time.Now()
				var c choice
				deadline := 31 * time.Second
				switch test {
				case "health":
					deadline = 18 * time.Second
					c = x.test(ctx, web, ip, pinprobe.Asset{}, 1)
				case "cancel":
					deadline = 100 * time.Millisecond
					time.AfterFunc(deadline, cancel)
					fallthrough
				default:
					c = x.selectHost(ctx, web, choice{}, pinprobe.Asset{}, true)
				}
				synctest.Wait()
				if c.ip.IsValid() || time.Since(start) != deadline || len(x.slots) != 0 || (calls.Load() == 1) != (test == "cancel") {
					t.Fatalf("result=%+v time=%s calls=%d slots=%d", c, time.Since(start), calls.Load(), len(x.slots))
				}
			})
		})
	}
}
