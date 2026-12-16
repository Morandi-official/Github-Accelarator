//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"context"
	"net"
	"net/netip"
	"testing"
	"testing/synctest"
	"time"
)

func TestPoolThirdAttemptTimingAndFailureReports(t *testing.T) {
	for _, mode := range []string{"first pair wins", "persistent delay", "early failure"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				out := make(attempts, 4)
				events := make(reports, 4)
				s := &Server{pick: func(string) []netip.Addr { return verified }, report: events.record}
				hello := []byte("test hello")
				result := make(chan response, 1)
				const name = "raw.githubusercontent.com"
				go func() { result <- s.race(context.Background(), name, candidates(verified), hello, out.dial) }()
				synctest.Wait()
				if len(out) != 2 {
					t.Fatal("expected immediate pair, got", len(out))
				}
				one, two := out.receive(t, hello), out.receive(t, hello)
				time.Sleep(25 * time.Millisecond)
				synctest.Wait()
				if len(out) != 0 {
					t.Fatal("started third attempt too early")
				}
				winner := one
				switch mode {
				case "persistent delay":
					time.Sleep(325*time.Millisecond - time.Nanosecond)
					synctest.Wait()
					if len(out) != 0 {
						t.Fatal("third was early")
					}
					time.Sleep(time.Nanosecond)
					synctest.Wait()
				case "early failure":
					one.remote.Close()
					synctest.Wait()
					if elapsed := events.check(t, name, netip.MustParseAddrPort(one.target).Addr(), false); elapsed != 25*time.Millisecond {
						t.Fatalf("bad failure timing %s", elapsed)
					}
				}
				if mode != "first pair wins" {
					if len(out) != 1 {
						t.Fatal("missing third peer")
					}
					winner = out.receive(t, hello)
					if winner.target != "172.182.252.133:443" {
						t.Fatal("incorrect third peer")
					}
					time.Sleep(time.Millisecond)
				}
				if _, err := winner.remote.Write([]byte{22, 3, 3, 0, 4, 2}); err != nil {
					t.Fatal(err)
				}
				v := <-result
				if v.conn == nil {
					t.Fatal("no winning connection")
				}
				v.conn.Close()
				wantClosed(t, two.remote)
				if mode == "persistent delay" {
					wantClosed(t, one.remote)
				}
				events.check(t, name, netip.MustParseAddrPort(winner.target).Addr(), true)
				time.Sleep(time.Second)
				synctest.Wait()
				if len(out) != 0 || len(events) != 0 {
					t.Fatal("extra attempt or spurious outcome")
				}
			})
		})
	}
}

func TestPoolPerPeerDeadlines(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		const host = "github.com"
		out, events := make(attempts, 2), make(reports, 3)
		s := &Server{pick: func(string) []netip.Addr { return verified }, report: events.record}
		dial := func(ctx context.Context, network, target string) (net.Conn, error) {
			if target == "20.247.166.64:443" {
				<-ctx.Done()
				return nil, ctx.Err()
			}
			time.Sleep(500 * time.Millisecond)
			return out.dial(ctx, network, target)
		}
		hello := []byte("test hello")
		final := make(chan response, 1)
		go func() { final <- s.race(context.Background(), host, candidates(verified)[:2], hello, dial) }()
		peer := out.receive(t, hello)
		v := <-final
		if v.conn != nil {
			t.Fatal("unexpected winner")
		}
		wantClosed(t, peer.remote)
		if elapsed := events.check(t, host, verified[0], false); elapsed != 2*time.Second {
			t.Fatal("TCP limit", elapsed)
		}
		if elapsed := events.check(t, host, verified[2], false); elapsed != 3500*time.Millisecond {
			t.Fatal("server hello limit", elapsed)
		}
	})
}
