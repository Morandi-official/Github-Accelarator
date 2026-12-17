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
	for _, mode := range []string{"preferred wins", "persistent delay", "early failure"} {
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
				if len(out) != 1 {
					t.Fatal("expected only the first choice before its lead", len(out))
				}
				first := out.receive(t, hello)
				if mode == "early failure" {
					time.Sleep(25 * time.Millisecond)
					first.remote.Close()
					synctest.Wait()
					if elapsed := events.check(t, name, netip.MustParseAddrPort(first.target).Addr(), false); elapsed != 25*time.Millisecond {
						t.Fatalf("bad failure timing %s", elapsed)
					}
					if len(out) != 1 {
						t.Fatal("next peer was not launched after early failure")
					}
					winner := out.receive(t, hello)
					if winner.target != "20.27.177.113:443" {
						t.Fatal("incorrect fallback peer", winner.target)
					}
					if _, err := winner.remote.Write([]byte{22, 3, 3, 0, 4, 2}); err != nil {
						t.Fatal(err)
					}
					v := <-result
					if v.conn == nil {
						t.Fatal("no winning connection")
					}
					v.conn.Close()
					events.check(t, name, netip.MustParseAddrPort(winner.target).Addr(), true)
					time.Sleep(time.Second)
					synctest.Wait()
					if len(out) != 0 || len(events) != 0 {
						t.Fatal("extra attempt or spurious outcome")
					}
					return
				}
				time.Sleep(peerLead - time.Nanosecond)
				synctest.Wait()
				if len(out) != 0 {
					t.Fatal("second attempt launched before the lead ended")
				}
				time.Sleep(time.Nanosecond)
				synctest.Wait()
				if len(out) != 1 {
					t.Fatal("second attempt missing after the lead")
				}
				second := out.receive(t, hello)
				time.Sleep(25 * time.Millisecond)
				synctest.Wait()
				if len(out) != 0 {
					t.Fatal("started third attempt too early")
				}
				winner := first
				if mode == "persistent delay" {
					time.Sleep(thirdDelay(name) - peerLead - 25*time.Millisecond - time.Nanosecond)
					synctest.Wait()
					if len(out) != 0 {
						t.Fatal("third was early")
					}
					time.Sleep(time.Nanosecond)
					synctest.Wait()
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
				if mode == "preferred wins" {
					wantClosed(t, second.remote)
				} else {
					wantClosed(t, first.remote)
					wantClosed(t, second.remote)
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
		const host = "api.github.com"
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

// A route that needs a TCP retransmission can miss both the standard
// two-second cutoff and the former nine-second handshake budget.
func TestPoolGitHubSlowDialAndServerHello(t *testing.T) {
	for _, mode := range []string{"delayed response", "silent server", "shutdown"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				const host = "github.com"
				out, events := make(attempts, 1), make(reports, 3)
				s := &Server{pick: func(string) []netip.Addr { return verified }, report: events.record}
				ctx, cancel := context.WithCancel(context.Background())
				defer cancel()
				start := time.Now()
				peers := candidates(verified)
				dial := func(ctx context.Context, network, target string) (net.Conn, error) {
					if target != netip.AddrPortFrom(peers[2], 443).String() {
						<-ctx.Done()
						return nil, ctx.Err()
					}
					if time.Since(start) != thirdDelay(host) {
						t.Error("incorrect third launch time")
					}
					select {
					case <-ctx.Done():
						return nil, ctx.Err()
					case <-time.After(7 * time.Second):
						return out.dial(ctx, network, target)
					}
				}
				hello := []byte("test hello")
				final := make(chan response, 1)
				go func() { final <- s.race(ctx, host, peers, hello, dial) }()
				time.Sleep(7 * time.Second)
				a := out.receive(t, hello)
				a.remote.SetDeadline(time.Time{})
				if mode == "shutdown" {
					cancel()
					if v := <-final; v.conn != nil || len(events) != 0 || time.Since(start) != thirdDelay(host)+7*time.Second {
						t.Fatal("shutdown did not promptly cancel both active dials and the pending handshake")
					}
					wantClosed(t, a.remote)
					return
				}
				// The initial pair should both fail at the eight-second TCP limit.
				seen := map[netip.Addr]bool{}
				for range 2 {
					e := <-events
					if e.ok || e.host != host || e.elapsed != 8*time.Second {
						t.Fatal("unexpected TCP result", e)
					}
					seen[e.ip] = true
				}
				if !seen[peers[0]] || !seen[peers[1]] {
					t.Fatal("wrong initial pair", seen)
				}
				if mode == "silent server" {
					if v := <-final; v.conn != nil {
						t.Fatal("silent peer won")
					}
					wantClosed(t, a.remote)
					if elapsed := events.check(t, host, peers[2], false); elapsed != 12*time.Second {
						t.Fatal("expected 7s TCP plus 5s ServerHello limit", elapsed)
					}
					return
				}
				time.Sleep(4*time.Second - webLead)
				if _, err := a.remote.Write([]byte{22, 3, 3, 0, 4, 2}); err != nil {
					t.Fatal(err)
				}
				v := <-final
				if v.conn == nil {
					t.Fatal("late GitHub reply was discarded")
				}
				v.conn.Close()
				if elapsed := events.check(t, host, peers[2], true); elapsed != 12*time.Second-thirdDelay(host) {
					t.Fatal("incorrect winning duration", elapsed)
				}
			})
		})
	}
}

func TestRankedWebLead(t *testing.T) {
	for _, mode := range []string{"preferred wins", "first fails", "both fail", "fallback timer"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				const name = "github.com"
				peers := candidates(verified)
				out, events := make(attempts, 4), make(reports, 4)
				s := &Server{pick: func(string) []netip.Addr { return peers }, report: events.record}
				hello := []byte("test hello")
				result := make(chan response, 1)
				go func() { result <- s.race(context.Background(), name, peers, hello, out.dial) }()
				initial := out.receive(t, hello)
				time.Sleep(webLead - time.Nanosecond)
				synctest.Wait()
				if initial.target != netip.AddrPortFrom(peers[0], 443).String() || len(out) != 0 {
					t.Fatal("first endpoint didn't get its lead")
				}
				chosen := initial
				if mode != "preferred wins" {
					if mode == "fallback timer" {
						time.Sleep(time.Nanosecond)
					} else {
						initial.remote.Close()
					}
					synctest.Wait()
					if len(out) != 1 {
						t.Fatal("fallback not launched on time", len(out))
					}
					if mode != "fallback timer" {
						events.check(t, name, peers[0], false)
					}
					chosen = out.receive(t, hello)
					if chosen.target != netip.AddrPortFrom(peers[1], 443).String() {
						t.Fatal("wrong first fallback")
					}
					if mode == "both fail" {
						chosen.remote.Close()
						synctest.Wait()
						if len(out) != 1 {
							t.Fatal("third endpoint delayed after failure")
						}
						events.check(t, name, peers[1], false)
						chosen = out.receive(t, hello)
					}
				}
				if _, err := chosen.remote.Write([]byte{22, 3, 3, 0, 4, 2}); err != nil {
					t.Fatal(err)
				}
				v := <-result
				if v.conn == nil {
					t.Fatal("winner missing")
				}
				v.conn.Close()
				if v.peerIP != netip.MustParseAddrPort(chosen.target).Addr() {
					t.Fatal("reported traffic for wrong peer")
				}
				events.check(t, name, v.peerIP, true)
				time.Sleep(time.Second)
				synctest.Wait()
				if len(events) != 0 || len(out) != 0 {
					t.Fatal("excess dial or event")
				}
			})
		})
	}
}
