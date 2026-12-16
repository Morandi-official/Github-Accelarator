// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"net"
	"net/netip"
	"time"
)

type trafficObserver func(netip.Addr, int64)

// ObserveWeb receives approximate active download bytes/s for github.com
// sessions. Install before publishing routes. Calls may overlap across
// sessions and must return promptly. A nil callback disables observations.
func (s *Server) ObserveWeb(fn func(netip.Addr, int64)) {
	if fn == nil {
		s.observe.Store(nil)
		return
	}
	observer := trafficObserver(fn)
	s.observe.Store(&observer)
}

func (s *Server) download(host string, ip netip.Addr, client, upstream net.Conn) {
	if host == "github.com" && s.observe.Load() != nil {
		upstream = &webStream{Conn: upstream, server: s, peer: ip}
	}
	// Wrap only the source. forward still half-closes the original client,
	// and the reverse direction keeps the original upstream socket.
	forward(client, upstream)
}

// A single downstream copy loop owns all fields except the shared observer.
// No data buffers, request details or durations survive the session.
type webStream struct {
	net.Conn
	server *Server
	peer   netip.Addr
	start  time.Time
	last   time.Time
	bytes  int64
}

func (w *webStream) Read(b []byte) (int, error) {
	before := time.Now()
	n, err := w.Conn.Read(b)
	if n > 0 {
		w.sample(before, time.Now(), n)
	}
	return n, err
}

func (w *webStream) sample(before, now time.Time, n int) {
	// Discard idle keep-alive gaps and windows where the local reader
	// stopped consuming. An absence of traffic alone is never a failure.
	if now.Sub(w.last) > 1500*time.Millisecond || before.Sub(w.last) > 250*time.Millisecond {
		w.start, w.bytes = time.Time{}, 0
	}
	w.last = now
	w.bytes += int64(n)
	if w.start.IsZero() {
		// Exclude the handshake and the initial burst whose start time
		// cannot be inferred from encrypted traffic.
		if w.bytes >= 8<<10 {
			w.start, w.bytes = now, 0
		}
		return
	}
	elapsed := now.Sub(w.start)
	if elapsed < 3*time.Second {
		return
	}
	if w.bytes < 64<<10 {
		// Don't accumulate tiny messages on long-lived HTTP/2 streams.
		if elapsed >= 10*time.Second {
			w.start, w.bytes = now, 0
		}
		return
	}
	bps := int64(float64(w.bytes) / elapsed.Seconds())
	w.start, w.bytes = now, 0
	if observe := w.server.observe.Load(); observe != nil {
		(*observe)(w.peer, bps)
	}
}
