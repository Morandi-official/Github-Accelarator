package tunnel

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strings"
	"testing"
	"time"
)

const testAddr = "127.0.0.1:17891"

func TestHosts(t *testing.T) {
	copy := Hosts()
	copy[0] = "example.com"
	if Allowed("example.com") || !Allowed("GiTHuB.com") {
		t.Fatal("caller can change the allowlist or case normalization failed")
	}
	for _, name := range []string{
		"api.github.com", "github.githubassets.com", "codeload.github.com",
		"raw.githubusercontent.com", "release-assets.githubusercontent.com",
	} {
		if !Allowed(name) {
			t.Errorf("missing %s", name)
		}
	}
}

func TestProxyDeniesUnrelatedTraffic(t *testing.T) {
	h := Handler(func(context.Context, string) (net.Conn, error) {
		t.Fatal("dialed a forbidden destination")
		return nil, nil
	}, testAddr)
	for _, authority := range []string{
		"127.0.0.1:443", "[::1]:443", "example.com:443", "github.com",
		"github.com:80", "github.com:0443", "u.github.io:443", "github.com.:443",
		"evil.github.com:443", "notgithub.com:443", "github.com.example.org:443",
		"user@github.com:443", "github.com:443/", "github.com:443?x",
	} {
		req := httptest.NewRequest(http.MethodConnect, authority, nil)
		req.RemoteAddr = testAddr
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Errorf("CONNECT %q yielded %d", authority, w.Code)
		}
	}

	for _, req := range []*http.Request{
		httptest.NewRequest("CONNECT", "github.com:443", strings.NewReader("body")),
		httptest.NewRequest("GET", "http://github.com/", nil),
		httptest.NewRequest("GET", "http://rebind.example/proxy.pac", nil),
		httptest.NewRequest("POST", "http://"+testAddr+"/proxy.pac", nil),
	} {
		req.RemoteAddr = testAddr
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != http.StatusForbidden && w.Code != http.StatusNotFound {
			t.Errorf("%s %v yielded %d", req.Method, req.URL, w.Code)
		}
	}

	remote := httptest.NewRequest("CONNECT", "github.com:443", nil)
	remote.RemoteAddr = "192.0.2.1:5678"
	w := httptest.NewRecorder()
	h.ServeHTTP(w, remote)
	if w.Code != http.StatusForbidden {
		t.Errorf("non-loopback connection yielded %d", w.Code)
	}
}

func TestPAC(t *testing.T) {
	h := Handler(nil, testAddr)
	req := httptest.NewRequest("GET", "/proxy.pac", nil)
	req.Host, req.RemoteAddr = testAddr, "[::1]:54321"
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != http.StatusOK || w.Header().Get("Content-Type") != "application/x-ns-proxy-autoconfig" {
		t.Fatalf("unexpected response %d %v", w.Code, w.Header())
	}

	script := w.Body.String()
	var names []string
	first, _, _ := strings.Cut(script, ";")
	if err := json.Unmarshal([]byte(strings.TrimPrefix(first, "var githubHosts = ")), &names); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(names, Hosts()) || !strings.Contains(script, `return "PROXY `+testAddr+`";`) {
		t.Errorf("PAC is inconsistent with the tunnel policy\n%s", script)
	}
}

func dialProxy(t *testing.T, h http.Handler) *net.TCPConn {
	t.Helper()
	server := httptest.NewServer(h)
	t.Cleanup(server.Close)
	conn, err := net.DialTimeout("tcp", server.Listener.Addr().String(), 3*time.Second)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.Close() })
	conn.SetDeadline(time.Now().Add(5 * time.Second))
	return conn.(*net.TCPConn)
}

func TestFailedDial(t *testing.T) {
	c := dialProxy(t, Handler(func(context.Context, string) (net.Conn, error) {
		return nil, errors.New("private details")
	}, testAddr))
	io.WriteString(c, "CONNECT github.com:443 HTTP/1.1\r\nHost: github.com:443\r\n\r\n")
	response, err := http.ReadResponse(bufio.NewReader(c), nil)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, err := io.ReadAll(response.Body)
	if err != nil || response.StatusCode != http.StatusBadGateway || strings.Contains(string(body), "private") {
		t.Errorf("dial error response %d %q, err %v", response.StatusCode, body, err)
	}
}

func TestBufferedTunnelAndHalfClose(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	c := dialProxy(t, Handler(func(ctx context.Context, host string) (net.Conn, error) {
		if host != "github.com" {
			t.Errorf("dial received %q", host)
		}
		return (&net.Dialer{}).DialContext(ctx, "tcp", listener.Addr().String())
	}, testAddr))
	// Include the first tunneled bytes in the same packet as CONNECT.
	io.WriteString(c, "CONNECT GitHub.com:443 HTTP/1.1\r\nHost: GitHub.com:443\r\n\r\nfirst")
	r := bufio.NewReader(c)
	response, err := http.ReadResponse(r, nil)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != http.StatusOK {
		t.Fatal(response.Status)
	}
	peer, err := listener.Accept()
	if err != nil {
		t.Fatal(err)
	}
	defer peer.Close()
	peer.SetDeadline(time.Now().Add(5 * time.Second))
	io.WriteString(c, " second")
	c.CloseWrite()
	payload, err := io.ReadAll(peer)
	if err != nil || string(payload) != "first second" {
		t.Fatalf("request %q, err %v", payload, err)
	}
	io.WriteString(peer, "response after FIN")
	peer.Close()
	payload, err = io.ReadAll(r)
	if err != nil || string(payload) != "response after FIN" {
		t.Fatalf("response %q, err %v", payload, err)
	}
}

func TestEndToEndTLS(t *testing.T) {
	origin := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, r.Host+r.URL.Path)
	}))
	defer origin.Close()
	proxy := httptest.NewServer(Handler(func(ctx context.Context, host string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "tcp", origin.Listener.Addr().String())
	}, testAddr))
	defer proxy.Close()
	u, err := url.Parse(proxy.URL)
	if err != nil {
		t.Fatal(err)
	}
	client := origin.Client()
	client.Timeout = 5 * time.Second
	transport := client.Transport.(*http.Transport)
	transport.Proxy = http.ProxyURL(u)
	// Use the name on httptest's local certificate with full TLS validation.
	transport.TLSClientConfig.ServerName = "example.com"
	resp, err := client.Get("https://github.com/test")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(resp.Body)
	if err != nil || string(body) != "github.com/test" || resp.TLS == nil ||
		!resp.TLS.PeerCertificates[0].Equal(origin.Certificate()) {
		t.Errorf("origin response %q, err %v, TLS %v", body, err, resp.TLS)
	}
}
