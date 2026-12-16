// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"maps"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func TestRoutesBeforeAddingAndAfterRemovingHosts(t *testing.T) {
	c, p, now := peerCase(t)
	c.applied = nil
	c.cfg.detect = func() winproxy.State { return c.current }
	var onDisk map[string]netip.Addr
	writes := 0
	c.cfg.apply = func(pins map[string]netip.Addr) ([]string, error) {
		writes++
		// Both versions may be visible during the OS file replacement.
		for _, table := range []map[string]netip.Addr{pins, onDisk} {
			if table[web] == localWeb && len(c.routes()[web]) == 0 {
				t.Fatal("published a loopback name without an upstream", pins, onDisk)
			}
		}
		onDisk = maps.Clone(pins)
		return nil, nil
	}
	commit := func() {
		t.Helper()
		if err := c.commit(now); err != nil {
			t.Fatal(err)
		}
		if (onDisk[web] == localWeb) != (len(c.routes()[web]) > 0) || !maps.Equal(c.applied, onDisk) {
			t.Fatal("committed inconsistent route", onDisk, c.routes())
		}
		now = now.Add(500 * time.Millisecond)
	}
	p.sample(now, "TLS", pinprobe.Sample{TLS: time.Second})
	commit()
	if onDisk[web] != localWeb {
		t.Fatal("TLS only must allow a route")
	}
	old := c.routes()
	// An unexpected missing entry must be repaired even though hosts
	// itself has not changed and its next OS review is not due yet.
	c.offered.Store(map[string][]netip.Addr{})
	commit()
	if c.repairHost != web || writes != 2 || len(c.routes()[web]) != 1 {
		t.Fatal("missed audit")
	}
	p.sample(now, "正文", pinprobe.Sample{Status: "握手超时"})
	commit()
	p.sample(now, "TLS", pinprobe.Sample{Status: "连接超时"})
	commit()
	if len(onDisk) != 0 || !slices.Equal(old[web], []netip.Addr{p.ip}) {
		t.Fatal("stale mapping or changed previous snapshot")
	}
	now = now.Add(cooldown + time.Second)
	commit()
	if len(onDisk) != 0 {
		t.Fatal("timeout expiry is not proof of new TLS")
	}
	p.sample(now, "TLS", pinprobe.Sample{TLS: time.Millisecond})
	commit()
	if onDisk[web] != localWeb {
		t.Fatal("recovery not installed")
	}
	p.sample(now, "正文", pinprobe.Sample{Status: "内容不符"})
	commit()
	if len(onDisk) != 0 {
		t.Fatal("content mismatch retained")
	}
}

func TestManualRowsHaveNoOfferedRoutes(t *testing.T) {
	c, p, now := peerCase(t)
	c.applied = nil
	c.cfg.detect = func() winproxy.State { return c.current }
	c.cfg.apply = func(map[string]netip.Addr) ([]string, error) { return []string{web}, nil }
	p.sample(now, "TLS", pinprobe.Sample{TLS: time.Millisecond})
	for i := 0; i < 8; i++ {
		at := now.Add(time.Duration(i) * time.Second)
		if err := c.commit(at); err != nil || c.applied[web].IsValid() || len(c.routes()[web]) != 0 || !strings.Contains(c.domains(at), "手动记录") {
			t.Fatal(at, err, c.applied, c.routes())
		}
	}
}

func TestWebResponseStallAndFreshness(t *testing.T) {
	for _, status := range []string{pinprobe.NoWebHeaders, "正文停滞"} {
		c, p, now := peerCase(t)
		g := c.groups[web]
		p.sample(now, "TLS", pinprobe.Sample{TLS: time.Millisecond})
		if len(g.ranked(now.Add(89*time.Second))) != 1 || len(g.ranked(now.Add(90*time.Second))) != 0 {
			t.Fatal("web verification lifetime")
		}
		c.bodyJobs++
		c.receive(event{kind: "正文", host: web, ip: p.ip, s: pinprobe.Sample{TCP: time.Second, TLS: time.Second, Elapsed: 10 * time.Second, Status: status}}, now)
		if !p.approved(now) || !p.blocked.Equal(now.Add(cooldown)) || g.lastFailure(now) != status {
			t.Fatal(status, p)
		}
		for _, d := range []time.Duration{0, 20, 59, 61} {
			at := now.Add(d * time.Second)
			if pins, r := c.mappings(at, false); len(pins) != 0 || len(r) != 0 {
				t.Fatal("stalled peer was offered again before a fresh TLS handshake", status)
			}
		}
	}
}
