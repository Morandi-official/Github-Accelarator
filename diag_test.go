// SPDX-License-Identifier: GPL-3.0-only
package main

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

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

const diagFixtureStatus = "github.com  hosts=127.0.73.1  候选=13  接力路由=无  最近TLS=12:10:11\r\n" +
	"raw.githubusercontent.com  hosts=127.0.73.13  候选=4  接力路由=185.199.108.133,185.199.109.133  最近TLS=12:10:11\r\n" +
	"github.com  hosts=127.0.73.1  候选=4  接力路由=10.0.0.4\r\n" +
	"unrelated private-data https://example.invalid/"

func fakeDiag(t *testing.T) diagConfig {
	t.Helper()
	local := netip.MustParseAddr(hostfile.RelayIP)
	public := netip.MustParseAddr("20.247.166.64")
	return diagConfig{
		budget:  time.Minute,
		detect:  func() winproxy.State { return winproxy.State{Mode: "direct", Detail: "private-data"} },
		network: func() (string, bool) { return "private-data", false },
		pins: func() (map[string]netip.Addr, error) {
			return map[string]netip.Addr{
				"github.com": local, "raw.githubusercontent.com": hostfile.RelayAddr("raw.githubusercontent.com"), "api.github.com": public, "private-data": local,
			}, nil
		},
		lookup: func(_ context.Context, family, host string) ([]netip.Addr, error) {
			if family != "ip4" {
				t.Error("unexpected AAAA lookup")
			}
			switch host {
			case "github.com":
				return []netip.Addr{local}, nil
			case "raw.githubusercontent.com":
				return []netip.Addr{public}, nil
			case "api.github.com":
				return []netip.Addr{public}, nil
			case "avatars.githubusercontent.com":
				return []netip.Addr{netip.MustParseAddr("10.0.0.4")}, nil
			default:
				return nil, errors.New("private-data")
			}
		},
		relay: func(_ context.Context, host string) (pinprobe.Sample, int) {
			switch host {
			case "github.com":
				return pinprobe.Sample{Status: "握手失败", Elapsed: 2 * time.Millisecond}, 0
			case "raw.githubusercontent.com":
				return pinprobe.Sample{Elapsed: time.Second}, 301
			}
			t.Error("unmanaged relay request", host)
			return pinprobe.Sample{}, 0
		},
		direct: func(_ context.Context, names []string) []route.DirectSample {
			if !slices.Equal(names, []string{"github.com"}) {
				t.Error("unexpected matrix scope", names)
			}
			return []route.DirectSample{{Host: "github.com", IP: public, ProbeTCPMS: 345, ProbeTLSMS: 289, TCPMS: 844, TLSMS: 251, Status: pinprobe.NoWebHeaders}}
		},
		snapshot: func() (string, time.Time, error) { return diagFixtureStatus, time.Now(), nil },
	}
}

func TestDiagSeparatesDNSRelayAndPublicCandidates(t *testing.T) {
	var output bytes.Buffer
	if err := fakeDiag(t).command(context.Background(), []string{"-json"}, &output); err != nil {
		t.Fatal(err)
	}
	var r diagReport
	if err := json.Unmarshal(output.Bytes(), &r); err != nil {
		t.Fatal(err)
	}
	if !r.Fresh || len(r.Paths) != len(hostfile.AllHosts()) || len(r.Candidates) != 1 {
		t.Fatal("incomplete report")
	}
	paths := map[string]diagPath{}
	for _, p := range r.Paths {
		paths[p.Host] = p
	}
	web := paths["github.com"]
	if web.Managed != hostfile.RelayIP || web.Resolution != "本机接力地址" || web.SnapshotPeers == nil || *web.SnapshotPeers != 0 ||
		web.Relay == nil || web.Relay.Status != "握手失败" || web.Relay.Elapsed != 2 {
		t.Fatal("lost fast-failing relay evidence")
	}
	raw := paths["raw.githubusercontent.com"]
	if raw.Resolution != "与管理段不符" || raw.Relay == nil || raw.Relay.Code != 301 || raw.SnapshotPeers == nil || *raw.SnapshotPeers != 2 {
		t.Fatal("lost DNS mismatch or HTTP status")
	}
	if paths["api.github.com"].Relay != nil || paths["avatars.githubusercontent.com"].Relay != nil {
		t.Fatal("false relay path")
	}
	for _, secret := range []string{"private-data", "10.0.0.4", "example.invalid", "185.199.108.133"} {
		if strings.Contains(output.String(), secret) || strings.Contains(r.text(), secret) {
			t.Fatal("unexpected diagnostic disclosure")
		}
	}
	for _, field := range []string{"TCP=345 TLS=289", "TCP=844 TLS=251", "TTFB=0", pinprobe.NoWebHeaders, "HTTP 301", "快照上游=0"} {
		if !strings.Contains(r.text(), field) {
			t.Error("missing stage", field)
		}
	}
}

func TestDiagOldOrMissingSnapshot(t *testing.T) {
	for _, age := range []time.Duration{time.Minute, -time.Minute, 0} {
		c := fakeDiag(t)
		c.snapshot = func() (string, time.Time, error) {
			if age == 0 {
				return "", time.Time{}, errors.New("private-data")
			}
			return diagFixtureStatus, time.Now().Add(-age), nil
		}
		r := c.collect(context.Background())
		if r.Fresh || r.Paths[0].SnapshotPeers != nil || r.Paths[0].Relay == nil || len(r.Candidates) != 1 {
			t.Error("missing or stale snapshot affected live diagnostics")
		}
	}
}

func TestDiagSkipsProbesForProxyAndInactiveRoutes(t *testing.T) {
	for _, mode := range []string{"flclash", "tun", "blocked", "offline"} {
		c := fakeDiag(t)
		c.detect = func() winproxy.State { return winproxy.State{Mode: mode} }
		c.network, c.relay, c.lookup, c.direct = nil, nil, nil, nil
		r := c.collect(context.Background())
		if r.Mode != mode || len(r.Candidates) != 0 || r.Paths[0].SnapshotPeers != nil || r.Paths[0].Relay != nil {
			t.Fatal("reported an active direct route for", mode)
		}
	}
}

func TestDiagUnmanagedAndRemovedPins(t *testing.T) {
	for _, mode := range []string{"unsupported", "invalid", "removed"} {
		c := fakeDiag(t)
		var reads atomic.Int32
		pins := c.pins
		c.pins = func() (map[string]netip.Addr, error) {
			switch mode {
			case "unsupported":
				return nil, errors.ErrUnsupported
			case "invalid":
				return nil, errors.New("private-data")
			default:
				if reads.Add(1) == 1 {
					return pins()
				}
				return nil, nil
			}
		}
		c.relay = nil
		r := c.collect(context.Background())
		if r.HostsChanged != (mode == "removed") || r.Paths[0].Relay != nil || r.Paths[0].SnapshotPeers != nil || strings.Contains(r.text(), "private-data") {
			t.Fatal("invalid or stale managed block was trusted", mode)
		}
	}
}

func TestDiagNoCustomInputs(t *testing.T) {
	c := diagConfig{} // no callbacks may run
	for _, args := range [][]string{{"private-data"}, {"-json", "private-data"}, {"-target=private-data"}} {
		if err := c.command(context.Background(), args, io.Discard); err == nil || strings.Contains(err.Error(), "private-data") {
			t.Fatal("unexpected argument handling")
		}
	}
	if err := c.command(context.Background(), []string{"--help"}, io.Discard); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := c.command(ctx, nil, io.Discard); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestDiagPreservesUnchangedPaths(t *testing.T) {
	c := fakeDiag(t)
	pins := c.pins
	var reads atomic.Int32
	c.pins = func() (map[string]netip.Addr, error) {
		managed, err := pins()
		if reads.Add(1) > 1 {
			delete(managed, "raw.githubusercontent.com")
		}
		return managed, err
	}
	r := c.collect(context.Background())
	if !r.HostsChanged || r.RouteChanged || !strings.Contains(r.text(), "未变化域名的采样仍可参考") {
		t.Fatal("missing scoped update")
	}
	for _, p := range r.Paths {
		at, err := time.Parse(time.RFC3339Nano, p.Checked)
		if err != nil || at.Before(r.Started) || at.Location() != time.UTC {
			t.Fatal("missing UTC sample", p.Host, p.Checked)
		}
		if p.Host == "raw.githubusercontent.com" {
			if !p.HostsChanged || p.Relay != nil || p.SnapshotPeers != nil || !strings.Contains(p.Status, "映射变化") {
				t.Fatal("stale route reused", p)
			}
			continue
		}
		if p.HostsChanged || p.Status != "已采样" {
			t.Fatal("discarded another sample", p)
		}
		if p.Host == "github.com" && (p.Relay == nil || p.SnapshotPeers == nil || *p.SnapshotPeers != 0) {
			t.Fatal("lost unchanged route", p)
		}
	}
}

func TestDiagChecksActivePinEvenIfReinstated(t *testing.T) {
	c := fakeDiag(t)
	pins := c.pins
	var reads atomic.Int32
	c.pins = func() (map[string]netip.Addr, error) {
		switch reads.Add(1) {
		case 2, 3:
			return nil, nil
		default:
			return pins()
		}
	}
	c.relay = nil
	r := c.collect(context.Background())
	if !r.HostsChanged || !r.Paths[0].HostsChanged || r.Paths[0].SnapshotPeers != nil {
		t.Fatal("missed temporary change")
	}
}

func TestDiagSummarySkipsFullSurvey(t *testing.T) {
	c := fakeDiag(t)
	c.direct = nil
	var b bytes.Buffer
	if err := c.command(context.Background(), []string{"--summary"}, &b); err != nil {
		t.Fatal(err)
	}
	if strings.Count(b.String(), "  hosts=") != len(hostfile.Hosts()) || strings.Contains(b.String(), "gist.github.com") || !strings.Contains(b.String(), "HTTP 301") || !strings.Contains(b.String(), "快照上游=2") {
		t.Fatal(b.String())
	}
	for _, args := range [][]string{{"--summary", "--json"}, {"--summary", "private-data"}, {"--summary=private-data"}} {
		if err := (diagConfig{}).command(context.Background(), args, io.Discard); err == nil || strings.Contains(err.Error(), "private-data") {
			t.Fatal("unexpected argument handling")
		}
	}
}

func TestDiagExcludedDNSAndSeparateRetry(t *testing.T) {
	c := fakeDiag(t)
	lookup := c.lookup
	c.lookup = func(ctx context.Context, family, host string) ([]netip.Addr, error) {
		if host == "gist.github.com" {
			return []netip.Addr{netip.MustParseAddr("46.82.174.68")}, nil
		}
		return lookup(ctx, family, host)
	}
	r := c.collect(context.Background())
	r.Candidates[0].ProbeStatus = "连接超时"
	r.Candidates[0].Recheck = &route.DirectAttempt{TCPMS: 123, TLSMS: 456}
	got := r.text()
	if !strings.Contains(got, "系统解析含不可用地址") || strings.Contains(got, "46.82.174.68") || !strings.Contains(got, "延时复测 TCP=123 TLS=456 通过") || !strings.Contains(got, "读取正文 TCP=844 TLS=251") {
		t.Fatal(got)
	}
}

func TestDiagCountsForUnmappedDomainsAndTrustedRowsOnly(t *testing.T) {
	c := fakeDiag(t)
	c.snapshot = func() (string, time.Time, error) {
		return diagFixtureStatus + "\r\n" +
			"release-assets.githubusercontent.com  hosts=无映射  候选=4  接力路由=无  最近TLS=暂无\r\n" +
			"api.github.com  hosts=无映射  候选=1  接力路由=无\r\n" +
			"avatars.githubusercontent.com  hosts=无映射  候选=private-data  接力路由=无\r\n", time.Now(), nil
	}
	r := c.collect(context.Background())
	for _, p := range r.Paths {
		switch p.Host {
		case "release-assets.githubusercontent.com":
			if p.SnapshotCandidates == nil || *p.SnapshotCandidates != 4 || p.SnapshotPeers != nil {
				t.Fatal("unmapped count unavailable", p)
			}
		case "github.com":
			if p.SnapshotCandidates == nil || *p.SnapshotCandidates != 13 {
				t.Fatal("trusted counts missing", p)
			}
		case "api.github.com", "avatars.githubusercontent.com":
			if p.SnapshotCandidates != nil {
				t.Fatal("untrusted counts accepted", p)
			}
		}
	}
	if got := r.render(true); !strings.Contains(got, "快照候选=13") || strings.Contains(got, "private-data") {
		t.Fatal(got)
	}
}

func TestDiagRequiresPerHostRelay(t *testing.T) {
	for _, old := range []bool{false, true} {
		c := fakeDiag(t)
		relay := hostfile.RelayAddr("github.com")
		if old {
			relay = netip.MustParseAddr("127.0.0.73")
		}
		c.pins = func() (map[string]netip.Addr, error) {
			return map[string]netip.Addr{"github.com": relay, "raw.githubusercontent.com": relay}, nil
		}
		c.lookup = func(_ context.Context, _, host string) ([]netip.Addr, error) {
			switch host {
			case "github.com", "raw.githubusercontent.com":
				return []netip.Addr{relay}, nil
			case "avatars.githubusercontent.com":
				return []netip.Addr{hostfile.RelayAddr("raw.githubusercontent.com")}, nil
			case "api.github.com":
				return []netip.Addr{hostfile.RelayAddr(host)}, nil
			}
			return nil, nil
		}
		c.relay = func(_ context.Context, host string) (pinprobe.Sample, int) {
			if old || host != "github.com" {
				t.Error("diagnostic contacted an unrelated relay", host)
			}
			return pinprobe.Sample{}, 200
		}
		var jsonOut, summary bytes.Buffer
		if err := c.command(context.Background(), []string{"--json"}, &jsonOut); err != nil {
			t.Fatal(err)
		}
		if err := c.command(context.Background(), []string{"--summary"}, &summary); err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(summary.String(), "HTTP/2") || !strings.Contains(summary.String(), "应为 127.0.73.13") {
			t.Fatal(summary.String())
		}
		var r diagReport
		if err := json.Unmarshal(jsonOut.Bytes(), &r); err != nil {
			t.Fatal(err)
		}
		for _, p := range r.Paths {
			warn := p.Host == "github.com" && old || p.Host == "raw.githubusercontent.com" || p.Host == "avatars.githubusercontent.com"
			if warn != strings.Contains(p.RelayWarning, "HTTP/2") || p.ExpectedRelay != hostfile.RelayAddr(p.Host).String() {
				t.Fatal(p)
			}
			if warn && (p.Relay != nil || p.SnapshotPeers != nil) {
				t.Fatal("foreign relay treated as active", p)
			}
			if p.Host == "api.github.com" && (!strings.Contains(p.Resolution, "未映射") || p.Relay != nil) {
				t.Fatal("unmanaged stale relay", p)
			}
		}
	}
}

func TestDiagDedicatedRelayForEveryName(t *testing.T) {
	c := fakeDiag(t)
	c.pins = func() (map[string]netip.Addr, error) {
		m := map[string]netip.Addr{}
		for _, host := range hostfile.AllHosts() {
			m[host] = hostfile.RelayAddr(host)
		}
		return m, nil
	}
	c.lookup = func(_ context.Context, _, host string) ([]netip.Addr, error) {
		return []netip.Addr{hostfile.RelayAddr(host)}, nil
	}
	c.relay = func(context.Context, string) (pinprobe.Sample, int) { return pinprobe.Sample{}, 200 }
	r := c.collect(context.Background())
	for _, p := range r.Paths {
		if p.RelayWarning != "" || p.Relay == nil || p.Managed != hostfile.RelayAddr(p.Host).String() || p.Resolution != "本机接力地址" {
			t.Fatal(p)
		}
	}
}

func TestDiagFlagsWebAddressOnAssetsOnly(t *testing.T) {
	c := fakeDiag(t)
	c.lookup = func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("185.199.110.133")}, nil
	}
	c.snapshot = func() (string, time.Time, error) {
		return "github.com  hosts=127.0.73.1  候选=1  接力路由=185.199.110.133", time.Now(), nil
	}
	c.summary = true
	r := c.collect(context.Background())
	if !strings.Contains(r.render(true), "Fastly") || r.Paths[0].BackendWarning == "" || r.Paths[0].RelayWarning != "" || r.Paths[0].SnapshotPeers != nil {
		t.Fatal("accepted known web misroute", r.Paths[0])
	}
	for _, p := range r.Paths[1:] {
		if p.BackendWarning != "" {
			t.Fatal("shared public asset address is valid for asset hosts", p)
		}
	}
}
