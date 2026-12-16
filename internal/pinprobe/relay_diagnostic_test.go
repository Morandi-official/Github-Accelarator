// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/http"
	"net/http/httptrace"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
)

func TestRelayDiagnosticRestrictsAddressAndSNI(t *testing.T) {
	canceled, cancel := context.WithCancel(context.Background())
	cancel()
	for _, host := range []string{"github.com:443", "github.com.invalid", "user@github.com", "localhost", "127.0.0.73", "GITHUB.COM"} {
		if s, code := RelayDiagnostic(canceled, host); code != 0 || s.Status != "目标无效" {
			t.Fatal(host, s, code)
		}
	}
	calls := 0
	tr := relayTransport(canceled, web, func(ctx context.Context, n, a string) (net.Conn, error) {
		calls++
		if ctx.Err() == nil || n != "tcp4" || a != "127.0.73.1:443" {
			t.Fatal("nonlocal target or detached cancellation")
		}
		return nil, ctx.Err()
	})
	if tr.Proxy != nil || tr.TLSClientConfig.InsecureSkipVerify || tr.TLSClientConfig.ServerName != web || tr.TLSClientConfig.MinVersion < tls.VersionTLS12 {
		t.Fatal("diagnostic modified TLS or proxy policy")
	}
	for _, a := range []string{"example.org:443", "github.com:80", "github.com:443"} {
		tr.DialContext(context.Background(), "tcp", a)
	}
	if calls != 1 {
		t.Fatal("unexpected dial count", calls)
	}
}

func TestRelayDiagnosticRequiresRepositoryContent(t *testing.T) {
	for _, target := range []struct {
		body  string
		valid bool
	}{
		{prefix + strings.Repeat("x", 70<<10) + "</body></html>", true},
		{prefix, false},
		{"", false},
	} {
		tr := responseFunc(func(r *http.Request) (*http.Response, error) {
			if r.URL.String() != "https://"+web+"/"+repo || r.Method != http.MethodGet {
				t.Fatal("unexpected target")
			}
			return reply(200, "text/html", target.body), nil
		})
		s, code := relayRequest(context.Background(), web, tr)
		if code != 200 || s.CSS != "" || s.Bytes != len(target.body) || (s.Status == "") != target.valid {
			t.Fatal("misleading result for HTTP 200", s, code)
		}
	}
}

func TestRelayDiagnosticHEADDoesNotFollowRedirects(t *testing.T) {
	calls := 0
	tr := responseFunc(func(req *http.Request) (*http.Response, error) {
		calls++
		if req.URL.String() != "https://"+raw+"/" || req.Method != http.MethodHead || req.Header.Get("Cookie") != "" || req.Header.Get("Authorization") != "" {
			t.Fatal("unexpected diagnostic request")
		}
		return redirect("https://example.invalid/?secret=hidden"), nil
	})
	s, code := relayRequest(context.Background(), raw, tr)
	if code != 302 || calls != 1 || s.Status != "" || s.Bytes != 0 {
		t.Fatal(s, code)
	}
	tr = responseFunc(func(req *http.Request) (*http.Response, error) {
		httptrace.ContextClientTrace(req.Context()).TLSHandshakeStart()
		return nil, errors.New("sensitive details")
	})
	if s, code := relayRequest(context.Background(), api, tr); code != 0 || s.Status != "握手失败" {
		t.Fatal(s, code)
	}
}

func TestRelayDiagnosticDedicatedListeners(t *testing.T) {
	targets := make(map[string]string)
	for _, host := range hostfile.AllHosts() {
		tr := relayTransport(context.Background(), host, func(_ context.Context, network, address string) (net.Conn, error) {
			if network != "tcp4" || address != hostfile.RelayAddr(host).String()+":443" {
				t.Fatalf("misrouted %s to %s", host, address)
			}
			if owner := targets[address]; owner != "" {
				t.Fatalf("%s shares %s with %s", host, address, owner)
			}
			targets[address] = host
			return nil, context.Canceled
		})
		if tr.TLSClientConfig.ServerName != host || tr.TLSClientConfig.InsecureSkipVerify {
			t.Fatal("wrong SNI or verification")
		}
		if _, err := tr.DialContext(context.Background(), "tcp", host+":443"); !errors.Is(err, context.Canceled) {
			t.Fatal(err)
		}
	}
	if len(targets) != len(hostfile.AllHosts()) {
		t.Fatal("missing loopback target")
	}
}
