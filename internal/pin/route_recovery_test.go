//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"net/netip"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

func TestOnlyOneTLSWindowThenOutage(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := failingWeb(t)
		extra := netip.MustParseAddr("140.82.121.4")
		f.cfg.alternatives = func(time.Time) []route.Candidate { return []route.Candidate{{IP: extra, Source: "test"}} }
		beat := f.cfg.beat
		// Demand can now schedule a fresh short check as well as a long one.
		// Simulate a real outage on both paths after the first handshake.
		var recovered, initial atomic.Bool
		f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			if h == web && ip == extra && (!initial.Swap(true) || recovered.Load()) {
				return pinprobe.Sample{TLS: time.Millisecond}
			}
			return beat(ctx, h, ip)
		}
		recheck := f.cfg.recheck
		f.cfg.recheck = func(ctx context.Context, ip netip.Addr) pinprobe.Sample {
			if ip == extra && recovered.Load() {
				return pinprobe.Sample{TLS: time.Millisecond}
			}
			return recheck(ctx, ip)
		}
		measure := f.cfg.measure
		f.cfg.measure = func(ctx context.Context, h string, ip netip.Addr, a pinprobe.Asset, css string) pinprobe.Sample {
			if h == web && !recovered.Load() {
				return pinprobe.Sample{Status: "握手超时", Elapsed: 5 * time.Second}
			}
			if h != web {
				return pinprobe.Sample{Bytes: 4096, Elapsed: time.Second}
			}
			return measure(ctx, h, ip, a, css)
		}
		f.start(false)
		f.until(func() bool { return f.pins()[web] == localWeb && f.pins()[api] == hostfile.RelayAddr(api) })
		f.current.Load().report(web, extra, time.Second, false)
		f.settle()
		f.tick()
		for range 25 {
			if f.pins()[web].IsValid() || f.panel.CanEdge || len(f.current.Load().pick(web)) != 0 || f.pins()[api] != hostfile.RelayAddr(api) || f.pins()[release] != hostfile.RelayAddr(release) {
				t.Fatal("empty web route must not retain hosts or disable independently verified services", f.pins())
			}
			f.tick()
		}
		for _, text := range []string{"hosts 移除 github.com", "github.com 撤销接力路由", "github.com  hosts=无映射", "接力路由=无", "客户端可能缓存旧地址"} {
			if !strings.Contains(f.panel.Diagnostic, text) {
				t.Fatalf("missing %q", text)
			}
		}
		recovered.Store(true)
		for range 80 {
			f.tick()
			if f.pins()[web] == localWeb && f.panel.Rows[0].Status == "接力中" && len(f.current.Load().pick(web)) == 1 {
				return
			}
		}
		t.Fatal("recovery was not retried")
	})
}
