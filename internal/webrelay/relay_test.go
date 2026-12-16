// SPDX-License-Identifier: GPL-3.0-only
package webrelay

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/binary"
	"errors"
	"io"
	"math/big"
	"net"
	"net/netip"
	"slices"
	"sync/atomic"
	"testing"
	"time"
)

var verified = []netip.Addr{
	netip.MustParseAddr("20.247.166.64"),
	netip.MustParseAddr("::ffff:20.247.166.64"),
	netip.MustParseAddr("20.27.177.113"),
	netip.MustParseAddr("172.182.252.133"),
	netip.MustParseAddr("20.200.245.247"),
}

func local(t *testing.T, dial dialFunc) (*Server, context.CancelFunc, string) {
	t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	var addr string
	s, err := start(ctx, verified, func(_ context.Context, ip netip.Addr) (net.Listener, error) {
		l, err := net.Listen("tcp4", ip.String()+":0")
		if err == nil {
			addr = l.Addr().String()
		}
		return l, err
	}, dial)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.Close)
	return s, cancel, addr
}

func connect(t *testing.T, addr string) net.Conn {
	t.Helper()
	c, err := net.DialTimeout("tcp4", addr, 3*time.Second)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.Close() })
	c.SetDeadline(time.Now().Add(5 * time.Second))
	return c
}

func wantClosed(t *testing.T, c net.Conn) {
	t.Helper()
	var b [1]byte
	n, err := c.Read(b[:])
	var ne net.Error
	if n != 0 || err == nil || errors.As(err, &ne) && ne.Timeout() {
		t.Fatalf("socket still open or sent data: %d bytes, %v", n, err)
	}
}

func helloFor(t *testing.T, name string) []byte {
	t.Helper()
	a, b := net.Pipe()
	defer a.Close()
	defer b.Close()
	b.SetDeadline(time.Now().Add(3 * time.Second))
	go tls.Client(a, &tls.Config{ServerName: name}).Handshake()
	var h [5]byte
	if _, err := io.ReadFull(b, h[:]); err != nil {
		t.Fatal(err)
	}
	buf := make([]byte, binary.BigEndian.Uint16(h[3:]))
	if _, err := io.ReadFull(b, buf); err != nil {
		t.Fatal(err)
	}
	return append(h[:], buf...)
}

func TestRejectInvalidTargetsBeforeBinding(t *testing.T) {
	for _, bad := range []string{"127.0.0.73", "10.0.0.1", "::ffff:127.0.0.1", "fe80::1", "198.18.1.1", "2001:db8::1"} {
		ips := append(slices.Clone(verified), netip.MustParseAddr(bad))
		if s, err := start(context.Background(), ips, nil, nil); err == nil || s != nil {
			t.Fatal("invalid peer admitted", bad)
		}
	}
	if s, err := Start(context.Background(), nil); err == nil || s != nil {
		t.Fatal("accepted an empty target list")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := Start(ctx, verified); !errors.Is(err, context.Canceled) {
		t.Fatal("ignored cancellation", err)
	}
}

func TestRejectOtherNamesAndProtocols(t *testing.T) {
	var dials atomic.Int32
	s, _, addr := local(t, func(context.Context, string, string) (net.Conn, error) {
		dials.Add(1)
		return nil, errors.New("unexpected dial")
	})
	for _, data := range [][]byte{
		[]byte("CONNECT github.com:443 HTTP/1.1\r\n\r\n"),
		{22, 3, 3, 255, 255}, {22, 3, 3, 0, 4, 1, 0, 0, 0},
		helloFor(t, "api.github.com"), helloFor(t, "github.com.example.org"), helloFor(t, "127.0.0.1"),
	} {
		c := connect(t, addr)
		c.Write(data)
		wantClosed(t, c)
	}
	if dials.Load() != 0 || s.Count() != 0 {
		t.Fatal("unexpected upstream traffic")
	}
}

type attempt struct {
	target string
	remote net.Conn
}

// The simulated peers receive the actual TLS records but never open
// connections to public addresses.
type attempts chan attempt

func (out attempts) dial(ctx context.Context, network, target string) (net.Conn, error) {
	if network != "tcp" {
		return nil, errors.New("unexpected network")
	}
	a, b := net.Pipe()
	b.SetDeadline(time.Now().Add(5 * time.Second))
	select {
	case out <- attempt{target, b}:
		return a, nil
	case <-ctx.Done():
		a.Close()
		b.Close()
		return nil, ctx.Err()
	}
}

func (out attempts) receive(t *testing.T, hello []byte) attempt {
	t.Helper()
	select {
	case a := <-out:
		t.Cleanup(func() { a.remote.Close() })
		data := make([]byte, len(hello))
		if _, err := io.ReadFull(a.remote, data); err != nil || !bytes.Equal(data, hello) {
			t.Fatal("changed ClientHello", err)
		}
		return a
	case <-time.After(5 * time.Second):
		t.Fatal("expected another upstream")
		return attempt{}
	}
}

func TestRaceOnlyTheClientHello(t *testing.T) {
	out := make(attempts, 8)
	s, cancel, addr := local(t, out.dial)
	c := connect(t, addr)
	hello := helloFor(t, "github.com")
	payload := []byte{23, 3, 3, 0, 3, 1, 2, 3}
	if _, err := c.Write(append(slices.Clone(hello), payload...)); err != nil {
		t.Fatal(err)
	}
	remotes := make(map[string]net.Conn)
	for range 3 {
		a := out.receive(t, hello)
		remotes[a.target] = a.remote
	}
	slow, alert, winner := remotes["20.247.166.64:443"], remotes["20.27.177.113:443"], remotes["172.182.252.133:443"]
	if slow == nil || alert == nil || winner == nil {
		t.Fatal("wrong upstreams", remotes)
	}
	alert.Write([]byte{21, 3, 3, 0, 2, 2})
	wantClosed(t, alert)
	if s.Count() != 0 {
		t.Fatal("counted a TLS alert as a handshake")
	}
	reply := []byte{22, 3, 3, 0, 4, 2, 0, 0, 0}
	if _, err := winner.Write(reply); err != nil {
		t.Fatal(err)
	}
	wantClosed(t, slow)
	buf := make([]byte, len(reply))
	if _, err := io.ReadFull(c, buf); err != nil || !bytes.Equal(buf, reply) {
		t.Fatal("lost server bytes", err)
	}
	buf = make([]byte, len(payload))
	if _, err := io.ReadFull(winner, buf); err != nil || !bytes.Equal(buf, payload) {
		t.Fatal("lost client bytes", err)
	}
	if s.Count() != 1 || len(out) != 0 {
		t.Fatal("wrong race size or session count", s.Count(), len(out))
	}
	cancel()
	wantClosed(t, winner)
	wantClosed(t, c)
}

func testRelay(t *testing.T, pool bool, host string, dial dialFunc) (*Server, string) {
	t.Helper()
	if pool {
		s, addrs := localPool(t, func(string) []netip.Addr { return verified }, make(reports, 8), dial)
		return s, addrs[host]
	}
	s, _, addr := local(t, dial)
	return s, addr
}

func TestSingleAttemptForEarlyDataAndFragmentedClientHello(t *testing.T) {
	t.Run("fixed", func(t *testing.T) { checkSingleAttempt(t, false) })
	t.Run("pool", func(t *testing.T) { checkSingleAttempt(t, true) })
}

func checkSingleAttempt(t *testing.T, pool bool) {
	h := helloFor(t, "github.com")
	early := append(slices.Clone(h), 0, 42, 0, 0)
	pos := 44 + int(h[43])
	pos += 2 + int(binary.BigEndian.Uint16(h[pos:]))
	pos += 1 + int(h[pos])
	for _, at := range []int{3, 7, pos} {
		binary.BigEndian.PutUint16(early[at:], binary.BigEndian.Uint16(h[at:])+4)
	}
	fragmented := append(slices.Clone(h[:64]), h[:5]...)
	fragmented = append(fragmented, h[64:]...)
	binary.BigEndian.PutUint16(fragmented[3:], 59)
	binary.BigEndian.PutUint16(fragmented[67:], uint16(len(h)-64))
	for _, hello := range [][]byte{early, fragmented} {
		out := make(attempts, 8)
		s, addr := testRelay(t, pool, "github.com", out.dial)
		c := connect(t, addr)
		c.Write(hello)
		a := out.receive(t, hello)
		a.remote.Close()
		wantClosed(t, c)
		if a.target != "20.247.166.64:443" || len(out) != 0 || s.Count() != 0 {
			t.Fatal("unsafe replay")
		}
	}
}

func TestMalformedAndTruncatedRepliesCannotWin(t *testing.T) {
	out := make(attempts, 8)
	s, _, addr := local(t, out.dial)
	c := connect(t, addr)
	hello := helloFor(t, "github.com")
	c.Write(hello)
	for _, reply := range [][]byte{[]byte("HTTP/1"), {22, 3, 3, 0, 0, 2}, {22, 3, 3}} {
		a := out.receive(t, hello)
		a.remote.Write(reply)
		a.remote.Close()
	}
	wantClosed(t, c)
	if s.Count() != 0 || len(out) > 0 {
		t.Fatal("unexpected handshake or fallback")
	}
}

func TestCancelMidRaceAndBeforeClientHello(t *testing.T) {
	out := make(attempts, 8)
	s, cancel, addr := local(t, out.dial)
	idle := connect(t, addr)
	c := connect(t, addr)
	hello := helloFor(t, "github.com")
	c.Write(hello)
	peer := out.receive(t, hello)
	cancel()
	select {
	case <-s.done:
	case <-time.After(3 * time.Second):
		t.Fatal("cancellation left a session open")
	}
	s.Close()
	wantClosed(t, idle)
	wantClosed(t, c)
	wantClosed(t, peer.remote)
	for len(out) > 0 {
		(<-out).remote.Close()
	}
	if s.Count() != 0 {
		t.Fatal("incomplete handshake counted")
	}
}

// The only test trust anchor is ephemeral and private to this TLS client.
// No certs, keys or settings are provided to the relay.
func TestEndToEndTLS(t *testing.T) {
	t.Run("fixed", func(t *testing.T) { checkEndToEndTLS(t, false, "github.com") })
	t.Run("pool", func(t *testing.T) { checkEndToEndTLS(t, true, "release-assets.githubusercontent.com") })
}

func checkEndToEndTLS(t *testing.T, pool bool, host string) {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	cert := &x509.Certificate{SerialNumber: big.NewInt(1), DNSNames: []string{host},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	der, err := x509.CreateCertificate(rand.Reader, cert, cert, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	leaf, err := x509.ParseCertificate(der)
	if err != nil {
		t.Fatal(err)
	}
	roots := x509.NewCertPool()
	roots.AddCert(leaf)
	cfg := &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}}}
	s, addr := testRelay(t, pool, host, func(_ context.Context, _, target string) (net.Conn, error) {
		if target != "20.247.166.64:443" {
			return nil, errors.New("unavailable")
		}
		a, b := net.Pipe()
		go func() {
			defer b.Close()
			b.SetDeadline(time.Now().Add(5 * time.Second))
			server := tls.Server(b, cfg)
			io.CopyN(server, server, 4)
		}()
		return a, nil
	})
	for _, trusted := range []bool{true, false} {
		cfg := &tls.Config{ServerName: host, RootCAs: x509.NewCertPool()}
		if trusted {
			cfg.RootCAs = roots
		}
		c := tls.Client(connect(t, addr), cfg)
		err := c.Handshake()
		if !trusted {
			var unknown x509.UnknownAuthorityError
			if !errors.As(err, &unknown) {
				t.Fatal("expected client certificate rejection", err)
			}
			continue
		}
		if err != nil {
			t.Fatal(err)
		}
		if _, err := c.Write([]byte("ping")); err != nil {
			t.Fatal(err)
		}
		buf := make([]byte, 4)
		if _, err := io.ReadFull(c, buf); err != nil || string(buf) != "ping" {
			t.Fatal("TLS echo failed", err)
		}
	}
	if s.Count() != 2 {
		t.Fatal("expected two upstream handshakes", s.Count())
	}
}
