//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"bytes"
	"io"
	"net"
	"net/netip"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

func TestWebSpeedRequiresActiveTransfer(t *testing.T) {
	s := &Server{}
	ip := netip.MustParseAddr("192.0.2.23")
	host := "github.githubassets.com"
	var samples []int64
	var gotHost string
	s.Observe(func(h string, peer netip.Addr, bps int64) {
		gotHost = h
		if peer != ip {
			t.Errorf("wrong peer %s", peer)
		}
		samples = append(samples, bps)
	})
	stream := &webStream{server: s, host: host, peer: ip}
	now := time.Now()
	add := func(delay, wait time.Duration, n int) {
		start := now.Add(delay)
		now = start.Add(wait)
		stream.sample(start, now, n)
	}
	// A handshake followed by a delayed reply, idle browser keep-alives,
	// tiny notifications and a client that stops reading are inconclusive.
	add(0, time.Second, 5<<10)
	for range 40 {
		add(0, time.Second, 2048)
	}
	for range 4 {
		add(0, 10*time.Second, 32<<10)
	}
	for range 5 {
		add(time.Second, 0, 32<<10)
	}
	if len(samples) != 0 {
		t.Fatalf("idle events measured as download %v", samples)
	}
	// Resume after a gap: a slow trickle is a real transfer and must be
	// reported so a stalled edge can be demoted after a page load.
	add(0, 5*time.Second, 8<<10)
	for range 3 {
		add(0, time.Second, 8<<10)
	}
	if len(samples) != 1 || samples[0] != 8<<10 || gotHost != host {
		t.Fatalf("slow rate or sample host %v %q", samples, gotHost)
	}
	for range 3 {
		add(0, time.Second, 64<<10)
	}
	if len(samples) != 2 || samples[1] != 64<<10 {
		t.Fatalf("high rate %v", samples)
	}
	s.Observe(nil)
	for range 8 {
		add(0, time.Second, 32<<10)
	}
	if len(samples) != 2 {
		t.Fatal("observer not removed")
	}
}

type halfClient struct {
	net.Conn
	halfClosed bool
}

func (c *halfClient) CloseWrite() error { c.halfClosed = true; return nil }

func TestWebSpeedForwardsOriginalBytesAndHalfCloses(t *testing.T) {
	for _, tc := range []struct {
		host   string
		enable bool
		want   int64
	}{{"github.com", true, 32 << 10}, {"github.com", false, 0}, {"github.githubassets.com", true, 32 << 10}} {
		synctest.Test(t, func(t *testing.T) {
			s := &Server{}
			ip := netip.MustParseAddr("192.0.2.3")
			var bps int64
			var gotHost string
			if tc.enable {
				s.Observe(func(host string, _ netip.Addr, rate int64) { gotHost, bps = host, bps+rate })
			}
			a, b := net.Pipe()
			defer a.Close()
			defer b.Close()
			c, d := net.Pipe()
			defer c.Close()
			defer d.Close()
			client := &halfClient{Conn: c}
			done := make(chan struct{})
			go func() {
				s.download(tc.host, ip, client, b)
				close(done)
			}()
			for i := range 7 {
				time.Sleep(500 * time.Millisecond)
				chunk := bytes.Repeat([]byte{byte(i), 0, 1, 255}, 4<<10)
				if n, err := a.Write(chunk); err != nil || n != len(chunk) {
					t.Fatal(n, err)
				}
				dst := make([]byte, len(chunk))
				if _, err := io.ReadFull(d, dst); err != nil || !bytes.Equal(chunk, dst) {
					t.Fatal("payload changed", err)
				}
				synctest.Wait()
			}
			a.Close()
			<-done
			if bps != tc.want || !client.halfClosed || tc.enable && gotHost != tc.host {
				t.Fatal(tc, bps, gotHost, client.halfClosed)
			}
			// A client may still have upstream data after this direction closes.
			go d.Write([]byte{1})
			var reply [1]byte
			if _, err := io.ReadFull(client, reply[:]); err != nil || reply[0] != 1 {
				t.Fatal("client closed early", err)
			}
		})
	}
}

func TestWebSpeedConcurrentObserverChange(t *testing.T) {
	s := &Server{}
	var wg sync.WaitGroup
	wg.Add(2)
	go func() {
		defer wg.Done()
		for range 1000 {
			s.Observe(func(string, netip.Addr, int64) {})
			s.Observe(nil)
		}
	}()
	go func() {
		defer wg.Done()
		stream := &webStream{server: s, host: "github.com"}
		now := time.Now()
		for range 3000 {
			stream.sample(now, now.Add(time.Second), 32<<10)
			now = now.Add(time.Second)
		}
	}()
	wg.Wait()
}
