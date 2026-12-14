package winproxy

import (
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

const validPAC = `function FindProxyForURL(url, host) {
  if (isPlainHostName(host)) {
    return "DIRECT";
  }
  return "PROXY 127.0.0.1:7890; SOCKS5 127.0.0.1:7890; DIRECT";
}
`

func TestPACSource(t *testing.T) {
	for _, url := range []string{
		"https://127.0.0.1:7890/flclash.pac", "http://localhost:7890/flclash.pac",
		"http://127.0.0.1:7890/proxy.pac", "http://127.0.0.1:99999/flclash.pac",
		"http://127.0.0.1:7890/flclash.pac?v=1&extra=1", "http://user@127.0.0.1:7890/flclash.pac",
		"http://127.0.0.1:7890@evil.example/flclash.pac", "file:///flclash.pac",
	} {
		if pacMixedPort(url, func(int) bool { t.Error("unexpected ownership check", url); return false }) != 0 {
			t.Error("accepted invalid URL", url)
		}
	}
	var hits atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		if r.URL.Path != "/flclash.pac" {
			t.Error("redirect followed")
			return
		}
		if r.URL.RawQuery == "v=2" {
			http.Redirect(w, r, "/next", 302)
			return
		}
		fmt.Fprint(w, validPAC)
	}))
	defer srv.Close()
	url := srv.URL + "/flclash.pac"
	port := srv.Listener.Addr().(*net.TCPAddr).Port
	noOwner := func(int) bool { return false }
	both := func(p int) bool { return p == port || p == 7890 }
	if pacMixedPort(url, noOwner) != 0 || hits.Load() != 0 {
		t.Error("contacted unverified listener")
	}
	if pacMixedPort(url, func(p int) bool { return p == port }) != 0 {
		t.Error("accepted unrelated mixed port")
	}
	if pacMixedPort(url+"?v=2", both) != 0 || hits.Load() != 2 {
		t.Error("accepted redirect")
	}
	for _, suffix := range []string{"", "?v=0"} {
		got := decide(settings{pac: true, pacURL: url + suffix}, both, net.Interfaces)
		if got.Mode != "flclash" || got.Port != 7890 {
			t.Errorf("valid PAC: %+v", got)
		}
	}
	stale := settings{manual: true, server: "127.0.0.1:7890", pacURL: url}
	if got := decide(stale, both, net.Interfaces); got.Mode != "flclash" || hits.Load() != 4 {
		t.Error("read stale PAC")
	}
}

func TestPACMustBeDefault(t *testing.T) {
	for _, body := range []string{
		validPAC + "alert(1)", "\n" + validPAC, strings.Replace(validPAC, "7890", "7891", 1),
		strings.ReplaceAll(validPAC, "7890", "65536"), strings.ReplaceAll(validPAC, "127.0.0.1", "127.0.0.2"),
		strings.Replace(validPAC, `return "PROXY`, "return\n\"PROXY", 1), strings.Repeat("x", 4096),
	} {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { fmt.Fprint(w, body) }))
		got := pacMixedPort(srv.URL+"/flclash.pac?v=42", func(int) bool { return true })
		srv.Close()
		if got != 0 {
			t.Errorf("accepted non-default PAC, port %d", got)
		}
	}
}
