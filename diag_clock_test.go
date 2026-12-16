//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"context"
	"net/netip"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func TestDiagBoundedWorkersAndNetworkChange(t *testing.T) {
	for _, change := range []bool{false, true} {
		synctest.Test(t, func(t *testing.T) {
			c := fakeDiag(t)
			c.budget = time.Second
			start := time.Now()
			c.detect = func() winproxy.State {
				if change && time.Since(start) >= 500*time.Millisecond {
					return winproxy.State{Mode: "flclash"}
				}
				return winproxy.State{Mode: "direct"}
			}
			var n atomic.Int32
			c.lookup = func(ctx context.Context, _, _ string) ([]netip.Addr, error) {
				n.Add(1)
				<-ctx.Done()
				return nil, ctx.Err()
			}
			c.direct = func(ctx context.Context, _ []string) []route.DirectSample {
				<-ctx.Done()
				return nil
			}
			c.relay = nil
			r := c.collect(context.Background())
			want := time.Second
			if change {
				want = 500 * time.Millisecond
			}
			if n.Load() != 5 || time.Since(start) != want || r.RouteChanged != change || r.TimedOut == change {
				t.Fatal("probe did not stop on time", n.Load(), r.RouteChanged, r.TimedOut, time.Since(start))
			}
		})
	}
}

func TestDiagSummaryDeadlineKeepsCompletedRows(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := fakeDiag(t)
		c.direct = nil
		c.summary = true
		relay := c.relay
		c.relay = func(ctx context.Context, host string) (pinprobe.Sample, int) {
			if host == "github.com" {
				<-ctx.Done()
				return pinprobe.Sample{Status: "请求超时"}, 0
			}
			return relay(ctx, host)
		}
		r := c.collect(context.Background())
		if !r.TimedOut || r.Elapsed != 10000 || r.Paths[0].Status != "采样中断" || r.Paths[1].Status != "已采样" || r.Paths[2].Relay == nil {
			t.Fatal(r)
		}
	})
}
