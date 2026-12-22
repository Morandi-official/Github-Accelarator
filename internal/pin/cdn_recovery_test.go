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

// A Fastly edge outage reaches the file names as either TCP connect
// timeouts or TLS-stage failures. All of them belong to one shared outage,
// so the first recovered edge must wake the other file names instead of
// waiting for each name's independent retry.
func TestFileOutageWakesOtherNamesAfterTLSStageFailure(t *testing.T) {
	for _, status := range []string{"握手超时", "握手失败"} {
		t.Run(status, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := newCampusFixture(t)
				edgeA := netip.MustParseAddr("185.199.108.133")
				edgeB := netip.MustParseAddr("185.199.109.133")
				candidates := []route.Candidate{{IP: edgeA, Source: "test"}, {IP: edgeB, Source: "test"}}
				lookup := f.cfg.lookup
				f.cfg.lookup = func(ctx context.Context, h string, v6 bool) []route.Candidate {
					if h == raw || h == release || h == avatarHost {
						return candidates
					}
					return lookup(ctx, h, v6)
				}
				var recovered atomic.Bool
				beat := f.cfg.beat
				f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
					if recovered.Load() {
						return beat(ctx, h, ip)
					}
					switch h {
					case raw:
						return pinprobe.Sample{Status: status, TCP: 100 * time.Millisecond, TLS: 3 * time.Second, Elapsed: 3100 * time.Millisecond}
					case release, avatarHost:
						return pinprobe.Sample{Status: "连接超时", TCP: 2 * time.Second, Elapsed: 2 * time.Second}
					}
					return beat(ctx, h, ip)
				}
				f.start(false)
				f.until(func() bool {
					return f.pins()[web] == localWeb && strings.Contains(f.panel.Diagnostic, "合并复测")
				})
				recovered.Store(true)
				f.until(func() bool {
					return strings.Contains(f.panel.Diagnostic, "恢复连接，分别复核其他文件域名")
				})
				f.until(func() bool {
					return f.pins()[raw] == hostfile.RelayAddr(raw) && f.pins()[release] == hostfile.RelayAddr(release) &&
						f.pins()[avatarHost] == hostfile.RelayAddr(avatarHost)
				})
			})
		})
	}
}

func TestFileOutageRejectsHardCertificateFailure(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := newCampusFixture(t)
		edgeA := netip.MustParseAddr("185.199.108.133")
		edgeB := netip.MustParseAddr("185.199.109.133")
		candidates := []route.Candidate{{IP: edgeA, Source: "test"}, {IP: edgeB, Source: "test"}}
		lookup := f.cfg.lookup
		f.cfg.lookup = func(ctx context.Context, h string, v6 bool) []route.Candidate {
			if h == raw || h == release || h == avatarHost {
				return candidates
			}
			return lookup(ctx, h, v6)
		}
		beat := f.cfg.beat
		f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			switch h {
			case raw:
				return pinprobe.Sample{Status: "证书失败"}
			case release, avatarHost:
				return pinprobe.Sample{Status: "连接超时", TCP: 2 * time.Second, Elapsed: 2 * time.Second}
			}
			return beat(ctx, h, ip)
		}
		f.start(false)
		f.until(func() bool { return f.pins()[web] == localWeb })
		for range 24 {
			f.tick()
		}
		if strings.Contains(f.panel.Diagnostic, "合并复测") {
			t.Fatalf("hard certificate failure must not join a shared network outage:\n%s", f.panel.Diagnostic)
		}
	})
}

// When every usual .133 file edge times out, the shared Fastly .154 edge
// observed for other managed GitHub hosts must join the merged recovery
// rotation and restore all three file names.
func TestFileOutageRecoversThroughSharedFastlyEdge(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		f := newCampusFixture(t)
		edgeA := netip.MustParseAddr("185.199.108.133")
		edgeB := netip.MustParseAddr("185.199.108.154")
		candidates := []route.Candidate{{IP: edgeA, Source: "test"}, {IP: edgeB, Source: "test"}}
		lookup := f.cfg.lookup
		f.cfg.lookup = func(ctx context.Context, h string, v6 bool) []route.Candidate {
			if h == raw || h == release || h == avatarHost {
				return candidates
			}
			return lookup(ctx, h, v6)
		}
		var recovered atomic.Bool
		beat := f.cfg.beat
		f.cfg.beat = func(ctx context.Context, h string, ip netip.Addr) pinprobe.Sample {
			if h == raw || h == release || h == avatarHost {
				if ip == edgeB && recovered.Load() {
					return pinprobe.Sample{TCP: 80 * time.Millisecond, TLS: 100 * time.Millisecond, Elapsed: 180 * time.Millisecond}
				}
				return pinprobe.Sample{Status: "连接超时", TCP: 2 * time.Second, Elapsed: 2 * time.Second}
			}
			return beat(ctx, h, ip)
		}
		f.start(false)
		f.until(func() bool {
			return f.pins()[web] == localWeb && strings.Contains(f.panel.Diagnostic, "合并复测")
		})
		recovered.Store(true)
		f.until(func() bool {
			return f.pins()[raw] == hostfile.RelayAddr(raw) && f.pins()[release] == hostfile.RelayAddr(release) &&
				f.pins()[avatarHost] == hostfile.RelayAddr(avatarHost)
		})
	})
}
