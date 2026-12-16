package pinprobe

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"fmt"
	"io"
	"log"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"net/http/httptrace"
	"net/netip"
	"strings"
	"testing"
	"time"
)

const (
	homeHead = "<!doctype html><html><head><title>GitHub · Home</title></head><body class=\"logged-out\">"
	homeFoot = "</body>\n</html>\n"
)

func TestSystemRefusesPrivateOrCancelled(t *testing.T) {
	for _, addr := range []string{"127.0.0.1", "10.20.30.40", "198.18.0.1", "::1", "::ffff:192.168.1.1", "::ffff:140.82.114.3%zone"} {
		ip := netip.MustParseAddr(addr)
		if status := ConfirmResolution(context.Background(), ip); status != Mismatch {
			t.Fatal(addr, status)
		}
		if d, s := SystemPage(context.Background(), ip); d != 0 || s != Mismatch {
			t.Fatal(addr, d, s)
		}
		if d, err := Home(context.Background(), ip); d != 0 || !errors.Is(err, errTarget) {
			t.Fatal(addr, d, err)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if status := ConfirmResolution(ctx, netip.MustParseAddr("140.82.114.3")); status != DNSFailure {
		t.Fatal("cancelled resolution", status)
	}
	if d, status := SystemPage(ctx, netip.MustParseAddr("140.82.114.3")); d != 0 || status == "" {
		t.Fatal("cancelled system check", d, status)
	}
}

func TestSystemWaitsForExactDNS(t *testing.T) {
	ip := netip.MustParseAddr("140.82.114.3")
	for _, tc := range []struct {
		name   string
		values []netip.Addr
		want   string
	}{
		{"pin", []netip.Addr{ip}, ""},
		{"mapped duplicate", []netip.Addr{ip, netip.MustParseAddr("::ffff:140.82.114.3")}, ""},
		{"stale answer", []netip.Addr{ip.Next()}, Mismatch},
		{"mixed public", []netip.Addr{ip, ip.Next()}, Mismatch},
		{"mixed families", []netip.Addr{ip, netip.MustParseAddr("2606:50c0:8000::154")}, Mismatch},
		{"private", []netip.Addr{netip.MustParseAddr("10.0.0.2"), ip}, Mismatch},
		{"fake IP", []netip.Addr{netip.MustParseAddr("198.18.0.2")}, Mismatch},
		{"missing", nil, DNSFailure},
	} {
		t.Run(tc.name, func(t *testing.T) {
			n := 0
			lookup := func(ctx context.Context, network, name string) ([]netip.Addr, error) {
				if _, bounded := ctx.Deadline(); !bounded || network != "ip" || name != "github.com" {
					t.Fatal("wrong resolver call")
				}
				n++
				switch n {
				case 1:
					return nil, errors.New("resolver still updating")
				case 2:
					if tc.values != nil {
						return []netip.Addr{ip.Next()}, nil
					}
				}
				return tc.values, nil
			}
			got := awaitResolution(context.Background(), ip, lookup, 0)
			if got != tc.want || (got == "" && n != 3) || (got != "" && n != 9) {
				t.Fatal(got, n)
			}
		})
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cancelled := func(context.Context, string, string) ([]netip.Addr, error) {
		cancel()
		return []netip.Addr{ip}, nil
	}
	if awaitResolution(ctx, ip, cancelled, time.Hour) == "" {
		t.Fatal("cancelled lookup promoted a stale pin")
	}
}

type peerConn struct {
	net.Conn
	peer net.Addr
}

func (c peerConn) RemoteAddr() net.Addr { return c.peer }

func TestSystemChecksAddressBeforeConnectAndTLS(t *testing.T) {
	ctx := context.Background()
	ip := netip.MustParseAddr("140.82.114.3")
	d := systemDialer(ip)
	for _, addr := range []string{"140.82.114.3:443", "[::ffff:140.82.114.3]:443", "127.0.0.1:443", "140.82.114.3:80", "140.82.114.4:443", "github.com:443"} {
		got := d.ControlContext(ctx, "tcp4", addr, nil)
		want := addr == "140.82.114.3:443" || addr == "[::ffff:140.82.114.3]:443"
		if (got == nil) != want {
			t.Fatal(addr, got)
		}
	}
	for _, addr := range []string{"140.82.114.3:443", "api.github.com:443", "github.com:80"} {
		if _, err := namedConnection(ctx, ip, nil, "tcp", addr); err != errPeer {
			t.Fatal(addr, err)
		}
	}
	for _, peer := range []net.Addr{
		&net.TCPAddr{IP: net.ParseIP("10.0.0.1"), Port: 443},
		&net.TCPAddr{IP: net.ParseIP("140.82.114.4"), Port: 443},
		&net.TCPAddr{IP: net.ParseIP("140.82.114.3"), Port: 80},
		&net.UDPAddr{IP: net.ParseIP("140.82.114.3"), Port: 443},
	} {
		a, b := net.Pipe()
		dial := func(context.Context, string, string) (net.Conn, error) { return peerConn{a, peer}, nil }
		conn, err := namedConnection(ctx, ip, dial, "tcp", "github.com:443")
		if conn != nil || err != errPeer {
			t.Fatal(peer, err)
		}
		b.SetReadDeadline(time.Now().Add(time.Second))
		if n, err := b.Read(make([]byte, 1)); n != 0 || err != io.EOF {
			t.Fatal("unexpected bytes or rejected socket left open", n, err)
		}
		b.Close()
	}
}

func compressedHome(t *testing.T, page string) string {
	t.Helper()
	var compressed bytes.Buffer
	z := gzip.NewWriter(&compressed)
	if _, err := io.WriteString(z, page); err != nil {
		t.Fatal(err)
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	return compressed.String()
}

func TestSystemReadsCompleteAuthenticatedHTTP2Page(t *testing.T) {
	pub, key, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	cert := &x509.Certificate{SerialNumber: big.NewInt(1), DNSNames: []string{web}, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	der, err := x509.CreateCertificate(rand.Reader, cert, cert, pub, key)
	if err != nil {
		t.Fatal(err)
	}
	page := compressedHome(t, homeHead+strings.Repeat("x", 2*homePrefix)+homeFoot)
	s := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" || r.Host != web || r.RequestURI != "/" || r.TLS.ServerName != web || r.ProtoMajor != 2 || r.Header.Get("Accept-Encoding") != "gzip" {
			t.Error("unexpected request", r.Method, r.Host, r.RequestURI, r.TLS.ServerName, r.Proto)
		}
		for _, name := range []string{"Authorization", "Proxy-Authorization", "Cookie", "Referer", "Range"} {
			if r.Header.Get(name) != "" {
				t.Error("unwanted request header", name)
			}
		}
		// Make the first byte observably later even on a Windows runner
		// whose clock may report the same tick for an entire loopback GET.
		// Keep the strict positive-duration assertion for both success paths.
		time.Sleep(20 * time.Millisecond)
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Content-Encoding", "gzip")
		io.WriteString(w, page)
	}))
	s.Config.ErrorLog = log.New(io.Discard, "", 0)
	s.EnableHTTP2 = true
	s.TLS = &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}}}
	s.StartTLS()
	defer s.Close()
	ip := netip.MustParseAddr("140.82.114.3")
	for _, name := range []string{"whole", "prefix", "untrusted", "mixed second lookup"} {
		t.Run(name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			tr, err := transport(ctx, web, ip)
			if err != nil || tr.Proxy != nil || tr.TLSClientConfig.InsecureSkipVerify {
				t.Fatal("unsafe transport", err)
			}
			defer tr.CloseIdleConnections()
			tr.TLSClientConfig.RootCAs = x509.NewCertPool()
			if name != "untrusted" {
				tr.TLSClientConfig.RootCAs.AddCert(s.Certificate())
			}
			dial := func(ctx context.Context, network, addr string) (net.Conn, error) {
				if network != "tcp" || addr != "github.com:443" {
					t.Error("did not dial by name")
					return nil, errPeer
				}
				info := httptrace.DNSDoneInfo{Addrs: []net.IPAddr{{IP: ip.AsSlice()}}}
				if name == "mixed second lookup" {
					info.Addrs = append(info.Addrs, net.IPAddr{IP: ip.Next().AsSlice()})
				}
				httptrace.ContextClientTrace(ctx).DNSDone(info)
				conn, err := (&net.Dialer{}).DialContext(ctx, network, s.Listener.Addr().String())
				if err != nil {
					return nil, err
				}
				return peerConn{conn, net.TCPAddrFromAddrPort(netip.AddrPortFrom(ip, 443))}, nil
			}
			tr.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
				return namedConnection(ctx, ip, dial, network, addr)
			}
			var p pageProbe
			d, err := p.read(ctx, tr, name != "prefix")
			if name == "mixed second lookup" {
				if p.status(err) != Mismatch || d != 0 {
					t.Fatal("stale DNS result", d, err)
				}
			} else if name == "untrusted" {
				if p.status(err) != "证书失败" || d != 0 {
					t.Fatal("untrusted response", d, err)
				}
			} else if d <= 0 || p.status(err) != "" {
				t.Fatal(d, err)
			}
		})
	}
}

func TestHomeRejectsInvalidAndIncompletePages(t *testing.T) {
	good := homeHead + homeFoot
	z := compressedHome(t, good)
	for _, tc := range []struct {
		name, encoding, body string
	}{
		{"login", "", "<title>Wi-Fi sign in</title><body>GitHub" + homeFoot},
		{"truncated title", "", "<title>GitHub<body>" + homeFoot},
		{"truncated html", "", homeHead + "</body>"},
		{"truncated body", "", homeHead + "</html>"},
		{"missing body", "", "<title>GitHub</title>" + homeFoot},
		{"truncated gzip", "gzip", z[:len(z)-3]},
		{"wrong encoding", "gzip", good},
		{"unsupported encoding", "br", good},
		{"oversized decoded", "gzip", compressedHome(t, homeHead+strings.Repeat("x", homeLimit)+homeFoot)},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := reply(200, "text/html", tc.body)
			r.Header.Set("Content-Encoding", tc.encoding)
			if err := validateHome(r, true); err == nil {
				t.Fatal("unexpected success")
			}
		})
	}
	for _, r := range []*http.Response{redirect("https://example.com/login"), reply(403, "text/html", good), reply(200, "text/plain", good)} {
		if err := validateHome(r, false); err != errContent {
			t.Fatal(err)
		}
	}
	// Candidate ranking must not read the full page or require its closing tags.
	body := strings.NewReader(homeHead + strings.Repeat("x", 2*homePrefix))
	r := reply(200, "text/html", "")
	r.Body = io.NopCloser(body)
	n := body.Len()
	if err := validateHome(r, false); err != nil || n-body.Len() != homePrefix {
		t.Fatal(err, n-body.Len())
	}
}

type stalledBody struct{ err error }

func (b stalledBody) Read([]byte) (int, error) { return 0, b.err }

func TestHomeStageFailuresAreSafe(t *testing.T) {
	for _, tc := range []struct {
		stage int
		err   error
		want  string
	}{
		{stageConnect, errPeer, Mismatch},
		{stageConnect, context.Canceled, "已取消"},
		{stageBody, context.Canceled, "已取消"},
		{stageBody, gzip.ErrHeader, "页面不符"},
		{stageBody, gzip.ErrChecksum, "页面不符"},
		{stageConnect, &net.DNSError{Err: "unknown name"}, DNSFailure},
		{stageConnect, context.DeadlineExceeded, "连接超时"},
		{stageTLS, context.DeadlineExceeded, "握手超时"},
		{stageHeaders, context.DeadlineExceeded, "响应超时"},
		{stageBody, context.DeadlineExceeded, "传输超时"},
		{stageBody, io.ErrUnexpectedEOF, "传输中断"},
	} {
		tr := responseFunc(func(req *http.Request) (*http.Response, error) {
			trace := httptrace.ContextClientTrace(req.Context())
			if tc.stage >= stageTLS {
				trace.TLSHandshakeStart()
			}
			if tc.stage >= stageHeaders {
				trace.GotConn(httptrace.GotConnInfo{})
			}
			err := fmt.Errorf("private details: %w", tc.err)
			if tc.stage == stageBody {
				resp := reply(200, "text/html", "")
				resp.Body = io.NopCloser(io.MultiReader(strings.NewReader(homeHead+homeFoot), stalledBody{err}))
				return resp, nil
			}
			return nil, err
		})
		var p pageProbe
		d, err := p.read(context.Background(), tr, true)
		if d != 0 || err == nil || p.status(err) != tc.want || strings.Contains(err.Error(), "private") {
			t.Fatal(tc.stage, d, err, p.status(err))
		}
	}
}
