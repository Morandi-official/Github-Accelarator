//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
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

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Every address on the initial web list times out at two seconds, even
// though api.github.com and the attachment server are independently usable.
func failingWeb(t *testing.T) *campusFixture {
	f := newCampusFixture(t)
	original := f.cfg.lookup
	f.cfg.lookup = func(ctx context.Context, h string, v6 bool) []route.Candidate {
		if h == api {
			return []route.Candidate{{IP: netip.MustParseAddr("20.27.177.116"), Source: "test"}}
		}
		if h != web {
			return original(ctx, h, v6)
		}
		var list []route.Candidate
		for i := 0; i < 7; i++ {
			list = append(list, route.Candidate{IP: netip.AddrFrom4([4]byte{140, 82, 114, byte(i + 1)}), Source: "test"})
		}
		return list
	}
	beat := f.cfg.beat
	f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
		if h == web {
			select {
			case <-ctx.Done():
				return pinprobe.Sample{Status: "已取消"}
			case <-time.After(2 * time.Second):
			}
			return pinprobe.Sample{Status: "连接超时", TCP: 2 * time.Second, Elapsed: 2 * time.Second}
		}
		return beat(ctx, h, ip)
	}
	f.cfg.recheck = func(ctx context.Context, ip netip.Addr) pinprobe.Sample {
		select {
		case <-ctx.Done():
			return pinprobe.Sample{Status: "已取消"}
		case <-time.After(4 * time.Second):
		}
		return pinprobe.Sample{Status: "连接超时", TCP: 4 * time.Second, Elapsed: 4 * time.Second}
	}
	return f
}
func TestWebColdStartOnSlowerTCP(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := failingWeb(t)
		var running, peak atomic.Int32
		f.cfg.recheck = func(ctx context.Context, ip netip.Addr) pinprobe.Sample {
			n := running.Add(1)
			defer running.Add(-1)
			for old := peak.Load(); n > old && !peak.CompareAndSwap(old, n); old = peak.Load() {
			}
			select {
			case <-ctx.Done():
				return pinprobe.Sample{Status: "已取消"}
			case <-time.After(5 * time.Second):
			}
			return pinprobe.Sample{TCP: 4 * time.Second, TLS: time.Second, Elapsed: 5 * time.Second}
		}
		f.start(false)
		f.until(func() bool { return running.Load() > 0 })
		if f.pins()[web].IsValid() || f.pins()[release] != hostfile.RelayAddr(release) || f.pins()[api] != hostfile.RelayAddr(api) {
			t.Fatal("web must wait for fresh certificate without taking other hosts down")
		}
		f.until(func() bool { return f.pins()[web] == localWeb && f.panel.Rows[0].Status == "接力中" })
		if peak.Load() > 2 || !strings.Contains(f.panel.Diagnostic, "主站延时复测") || !strings.Contains(f.panel.Diagnostic, "TCP=4000") {
			t.Fatal("missing extended retry or retry flood", peak.Load())
		}
		if len(f.current.Load().pick(web)) == 0 {
			t.Fatal("no verified relay route")
		}
	})
}
func TestWebAlternativeDoesNotWaitForEightSecondTimeouts(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := failingWeb(t)
		extra := netip.MustParseAddr("140.82.121.4")
		calls := 0
		f.cfg.alternatives = func(time.Time) []route.Candidate {
			calls++
			return []route.Candidate{{IP: extra, Source: "test-A"}, {IP: extra, Source: "dup"}, {IP: localWeb}, {IP: netip.MustParseAddr("fe80::1")}}
		}
		beat := f.cfg.beat
		f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			if ip == extra {
				if h != web {
					t.Error("fallback went to a different service")
				}
				return pinprobe.Sample{TLS: time.Second}
			}
			return beat(ctx, h, ip)
		}
		start := time.Now()
		f.start(false)
		f.until(func() bool { return f.pins()[web] == localWeb })
		if time.Since(start) >= 8*time.Second || calls != 1 || !slices.Equal(f.current.Load().pick(web), []netip.Addr{extra}) {
			t.Fatal("verified alternative was not selected independently")
		}
		if !strings.Contains(f.panel.Diagnostic, "新增候选 1 个") {
			t.Fatal("duplicate or local extra records were not discarded")
		}
	})
}
func TestWebOutageIsNotSuccessfulRelay(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := failingWeb(t)
		f.start(false)
		f.until(func() bool { return strings.Contains(f.panel.Title, "7 个地址 TCP") })
		if !strings.Contains(f.panel.Detail, "仓库与下载") || !f.panel.Problem || f.panel.CanEdge || f.pins()[web].IsValid() || len(f.current.Load().pick(web)) > 0 {
			t.Fatal(f.panel.Title, f.panel.Detail)
		}
		f.until(func() bool { return strings.Contains(f.panel.Diagnostic, "TCP=4000") })
		f.mode.Store(winproxy.State{Mode: "tun"})
		f.until(func() bool { return f.current.Load() == nil })
		if len(f.pins()) != 0 {
			t.Fatal("left mappings after TUN takeover")
		}
	})
}
func TestWebTrustFailureNeverExtends(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := failingWeb(t)
		f.cfg.beat = func(context.Context, string, netip.Addr) pinprobe.Sample {
			return pinprobe.Sample{Status: "证书失败"}
		}
		f.cfg.recheck = func(context.Context, netip.Addr) pinprobe.Sample {
			t.Error("retried certificate failure as a timeout")
			return pinprobe.Sample{}
		}
		f.start(false)
		for range 30 {
			f.tick()
		}
		if f.pins()[web].IsValid() {
			t.Fatal("bad certificate accepted")
		}
	})
}
