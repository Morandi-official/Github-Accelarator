// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/netip"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
)

func TestDirectSeparateConnectionsAndAllWebAlternatives(t *testing.T) {
	const css = "/assets/hidden.css"
	ip := netip.MustParseAddr("140.82.114.3")
	other := netip.MustParseAddr("20.205.243.166")
	dead := netip.MustParseAddr("20.247.166.64")
	extra := WebAlternatives(time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC))
	d := directSurvey{
		ipv6: func() bool { return false },
		lookup: func(_ context.Context, h string, v6 bool) []Candidate {
			if v6 {
				t.Error("IPv6 unexpectedly enabled")
			}
			switch h {
			case directWeb:
				return []Candidate{{ip, "系统 DNS"}, {extra[0].IP, "Google"}, {other, "AliDNS"}, {dead, "系统 DNS"}}
			case directAssets:
				return []Candidate{{netip.MustParseAddr("185.199.108.215"), "内置"}}
			}
			t.Error("unexpected host", h)
			return nil
		},
		extra: extra,
		probe: func(_ context.Context, h string, a netip.Addr) pinprobe.Sample {
			if a == dead {
				return pinprobe.Sample{TCP: 2 * time.Second, Status: "连接超时"}
			}
			return pinprobe.Sample{TCP: 220 * time.Millisecond, TLS: 300 * time.Millisecond, Elapsed: 520 * time.Millisecond}
		},
		measure: func(_ context.Context, h string, a netip.Addr, _ pinprobe.Asset, path string) pinprobe.Sample {
			switch a {
			case dead:
				t.Error("probed a peer that never passed TLS")
			case ip:
				return pinprobe.Sample{TCP: 4 * time.Second, Status: "连接超时"}
			case other:
				return pinprobe.Sample{TCP: 200 * time.Millisecond, TLS: 350 * time.Millisecond, Status: pinprobe.NoWebHeaders}
			}
			if h == directAssets && path != css {
				t.Error("missing CSS fixture")
			}
			return pinprobe.Sample{TTFB: time.Second, First64: 2 * time.Second, Elapsed: 3 * time.Second, Bytes: 128 << 10, BPS: 64 << 10, CSS: css}
		},
	}
	rows := d.collect(context.Background(), []string{directWeb, directAssets, directWeb, "example.org"})
	if len(rows) != len(extra)+4 || rows[0].ProbeStatus != "" || rows[0].ProbeTCPMS != 220 || rows[0].ProbeTLSMS != 300 || rows[0].ProbeElapsedMS != 520 || rows[0].TCPMS != 4000 || rows[0].Status != "连接超时" {
		t.Fatal(rows)
	}
	if rows[1].First64MS != 2000 || rows[1].BPS != 64<<10 || rows[1].Status != "" || rows[2].Status != pinprobe.NoWebHeaders ||
		rows[3].ProbeStatus != "连接超时" || rows[3].Status != "未测正文" {
		t.Fatal(rows[:4])
	}
	encoded, err := json.Marshal(rows)
	if err != nil || bytes.Contains(encoded, []byte(css)) {
		t.Fatal("private path in JSON", err)
	}
	var out bytes.Buffer
	if printDirect(&out, rows, false) == nil {
		t.Error("missing core hosts counted as success")
	}
	for _, token := range []string{"快测 通过 TCP=220 TLS=300 · 正文 TCP 超时", pinprobe.NoWebHeaders, "首64KiB=2000", "速率=65536 B/s", "未测正文"} {
		if !strings.Contains(out.String(), token) {
			t.Fatal(token, out.String())
		}
	}
}

func TestDirectRawFamilyAndBootstrap(t *testing.T) {
	addr := netip.MustParseAddr("185.199.108.133")
	v6 := netip.MustParseAddr("2606:50c0:8000::154")
	for _, enable := range []bool{false, true} {
		d := directSurvey{
			ipv6: func() bool { return enable },
			lookup: func(_ context.Context, h string, dual bool) []Candidate {
				if dual != enable {
					t.Error("wrong family for DNS")
				}
				return []Candidate{{v6, "DNS"}, {addr, "内置"}, {netip.MustParseAddr("::ffff:185.199.108.133"), "系统 DNS"}, {netip.MustParseAddr("127.0.0.73"), "系统 DNS"}}
			},
			probe: func(_ context.Context, h string, a netip.Addr) pinprobe.Sample {
				if a != addr && !(enable && a == v6) {
					t.Error(a)
				}
				return pinprobe.Sample{Status: "网络不可达"}
			},
		}
		rows := d.collect(context.Background(), []string{"raw.githubusercontent.com"})
		want := 1
		if enable {
			want = 2
		}
		if len(rows) != want || rows[len(rows)-1].IP != addr {
			t.Error(rows)
		}
	}
	pool := checkPool{ipv4Only: true, seen: map[netip.AddrPort]bool{}}
	pool.offer(netip.AddrPortFrom(v6, 443))
	pool.add(bootstrap("raw.githubusercontent.com", time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC)))
	if len(pool.queue) != 4 || slices.ContainsFunc(pool.queue, func(a netip.AddrPort) bool { return a.Addr().Is6() }) {
		t.Fatal(pool.queue)
	}
	if len(newDirectSurvey(false).extra) != 0 {
		t.Fatal("disabled DoH must not add alternative addresses")
	}
}

func TestDirectRechecksIPv6BeforeBody(t *testing.T) {
	var live atomic.Bool
	live.Store(true)
	d := directSurvey{
		ipv6: live.Load,
		lookup: func(context.Context, string, bool) []Candidate {
			return []Candidate{{netip.MustParseAddr("2606:50c0:8000::154"), "DNS"}}
		},
		probe: func(context.Context, string, netip.Addr) pinprobe.Sample {
			live.Store(false)
			return pinprobe.Sample{}
		},
	}
	rows := d.collect(context.Background(), []string{"raw.githubusercontent.com"})
	if len(rows) != 1 || rows[0].Status != "IPv6 路由变化" {
		t.Fatal(rows)
	}
}

func TestDirectCheckAndScanExitStatus(t *testing.T) {
	var rows []DirectSample
	for _, host := range directNames {
		rows = append(rows, DirectSample{Host: host, IP: netip.MustParseAddr("140.82.114.3"), Bytes: 1024})
	}
	if printDirect(io.Discard, rows, false) != nil || printDirect(io.Discard, rows, true) != nil {
		t.Fatal("healthy peers failed")
	}
	rows[2].Status = "正文停滞"
	if printDirect(io.Discard, rows, false) == nil || printDirect(io.Discard, rows, true) != nil {
		t.Fatal("wrong Raw status")
	}
	for _, idx := range []int{0, 3} {
		rows[idx].Status = "连接超时"
		if printDirect(io.Discard, rows, true) == nil {
			t.Fatal("missing required host")
		}
		rows[idx].Status = ""
	}
}

func TestDirectAttachmentUsesAPIOnWebTimeout(t *testing.T) {
	var tried []string
	get := func(host string) func(context.Context, netip.Addr) (pinprobe.Asset, error) {
		return func(context.Context, netip.Addr) (pinprobe.Asset, error) {
			tried = append(tried, host)
			return pinprobe.Asset{}, errors.New("no ticket")
		}
	}
	d := directSurvey{ticket: get(directWeb), apiTicket: get(directAPI)}
	web := &DirectSample{Host: directWeb, IP: netip.MustParseAddr("140.82.114.3"), Status: pinprobe.NoWebHeaders}
	api := &DirectSample{Host: directAPI, IP: netip.MustParseAddr("140.82.114.5")}
	d.attachment(context.Background(), []*DirectSample{web, api})
	if !slices.Equal(tried, []string{directAPI, directWeb}) {
		t.Fatal(tried)
	}
}

func TestDirectCancellationPreservesQueuedRows(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	var seeds []Candidate
	for i := 1; i <= 22; i++ {
		seeds = append(seeds, Candidate{netip.AddrFrom4([4]byte{140, 82, 114, byte(i)}), "DNS"})
	}
	d := directSurvey{
		ipv6:   func() bool { return false },
		lookup: func(context.Context, string, bool) []Candidate { return seeds },
		probe: func(context.Context, string, netip.Addr) pinprobe.Sample {
			cancel()
			return pinprobe.Sample{Status: "已取消"}
		},
	}
	rows := d.collect(ctx, []string{directWeb})
	if len(rows) != len(seeds) || rows[len(rows)-1].ProbeStatus != "未检测" {
		t.Fatal(rows)
	}
	for _, row := range rows {
		if row.ProbeStatus == "" || row.Status != "未测正文" {
			t.Fatal(row)
		}
	}
}

func TestDirectExtendedWebRetry(t *testing.T) {
	first := netip.MustParseAddr("140.82.114.3")
	second := netip.MustParseAddr("140.82.114.4")
	badCert := netip.MustParseAddr("140.82.113.3")
	healthy := netip.MustParseAddr("140.82.113.4")
	api := netip.MustParseAddr("140.82.114.5")
	var attempts, bodies atomic.Int32
	d := directSurvey{
		ipv6: func() bool { return false },
		lookup: func(_ context.Context, host string, _ bool) []Candidate {
			if host == directAPI {
				return []Candidate{{api, "DNS"}}
			}
			return []Candidate{{first, "DNS"}, {second, "DNS"}, {badCert, "DNS"}, {healthy, "DNS"}}
		},
		probe: func(_ context.Context, _ string, ip netip.Addr) pinprobe.Sample {
			switch ip {
			case healthy:
				return pinprobe.Sample{}
			case badCert:
				return pinprobe.Sample{Status: "证书失败"}
			case second:
				return pinprobe.Sample{TCP: time.Second, TLS: 3 * time.Second, Status: "握手超时"}
			default:
				return pinprobe.Sample{TCP: 2 * time.Second, Status: "连接超时"}
			}
		},
		recheck: func(_ context.Context, ip netip.Addr) pinprobe.Sample {
			attempts.Add(1)
			switch ip {
			case first:
				return pinprobe.Sample{TCP: 3 * time.Second, TLS: time.Second, Elapsed: 4 * time.Second}
			case second:
				return pinprobe.Sample{TCP: 4 * time.Second, Elapsed: 4 * time.Second, Status: "连接超时"}
			default:
				t.Error("ineligible retry", ip)
				return pinprobe.Sample{Status: "已取消"}
			}
		},
		measure: func(_ context.Context, _ string, ip netip.Addr, _ pinprobe.Asset, _ string) pinprobe.Sample {
			bodies.Add(1)
			if ip != first && ip != healthy {
				t.Error("unverified peer", ip)
			}
			return pinprobe.Sample{Bytes: 72 << 10}
		},
	}
	rows := d.collect(context.Background(), []string{directWeb, directAPI})
	if attempts.Load() != 2 || bodies.Load() != 2 || len(rows) != 5 {
		t.Fatal(attempts.Load(), bodies.Load(), rows)
	}
	if rows[0].ProbeStatus != "连接超时" || rows[0].ProbeTCPMS != 2000 || !rows[0].TLSVerified() || rows[0].Recheck.ElapsedMS != 4000 || rows[0].Status != "" {
		t.Fatal(rows[0])
	}
	if rows[1].TLSVerified() || rows[1].Recheck == nil || rows[1].Recheck.Status != "连接超时" || rows[1].Status != "未测正文" {
		t.Fatal(rows[1])
	}
	var out bytes.Buffer
	if printDirect(&out, rows, true) == nil || !strings.Contains(out.String(), "快测 TCP 超时 TCP=2000 TLS=0 · 延时复测 通过 TCP=3000 TLS=1000 · 正文 通过") {
		t.Fatal(out.String())
	}
	encoded, err := json.Marshal(rows)
	if err != nil || bytes.Count(encoded, []byte(`"recheck":`)) != 2 {
		t.Fatal(err, string(encoded))
	}
}

func TestDirectWebExcludesCDNAnswers(t *testing.T) {
	good := netip.MustParseAddr("140.82.116.3")
	d := directSurvey{
		lookup: func(context.Context, string, bool) []Candidate {
			return []Candidate{{netip.MustParseAddr("185.199.110.133"), "系统 DNS"}, {good, "DNSPod"}}
		},
		extra: []Candidate{{netip.MustParseAddr("2606:50c0:8000::154"), "自定义"}},
	}
	got := d.candidates(context.Background(), directWeb, true)
	if len(got) != 1 || got[0].IP != good {
		t.Fatal("asset backend leaked into web candidates", got)
	}
}
