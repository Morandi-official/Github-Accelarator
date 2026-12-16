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

const diagFixtureStatus = "github.com  hosts=127.0.0.73  候选=13  接力路由=无  最近TLS=12:10:11\r\n" +
	"raw.githubusercontent.com  hosts=127.0.0.73  候选=4  接力路由=185.199.108.133,185.199.109.133  最近TLS=12:10:11\r\n" +
	"github.com  hosts=127.0.0.73  候选=4  接力路由=10.0.0.4\r\n" +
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
				"github.com": local, "raw.githubusercontent.com": local, "api.github.com": public, "private-data": local,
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
