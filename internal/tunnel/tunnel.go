// Package tunnel serves a loopback-only, GitHub-specific HTTPS proxy and its PAC.
package tunnel

import (
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"time"
)

// Use exact names in both the proxy and the PAC. In particular, GitHub Pages
// and third-party domains linked from a README stay on the browser's own route.
var hosts = []string{
	"github.com", "www.github.com", "api.github.com", "gist.github.com",
	"codeload.github.com", "uploads.github.com", "objects.github.com",
	"docs.github.com", "raw.github.com", "alive.github.com",
	"github.githubassets.com", "opengraph.githubassets.com",
	"raw.githubusercontent.com", "gist.githubusercontent.com",
	"objects.githubusercontent.com", "objects-origin.githubusercontent.com",
	"media.githubusercontent.com", "release-assets.githubusercontent.com",
	"github-releases.githubusercontent.com", "desktop.githubusercontent.com",
	"github-cloud.githubusercontent.com", "camo.githubusercontent.com",
	"repository-images.githubusercontent.com", "user-images.githubusercontent.com",
	"private-user-images.githubusercontent.com", "avatars.githubusercontent.com",
	"avatars0.githubusercontent.com", "avatars1.githubusercontent.com",
	"avatars2.githubusercontent.com", "avatars3.githubusercontent.com",
}

// Hosts returns a copy of the policy for use by per-host Git configuration.
func Hosts() []string { return slices.Clone(hosts) }

// Allowed reports whether host is a supported name without a port.
func Allowed(host string) bool {
	return slices.Contains(hosts, strings.ToLower(host))
}

// Handler expects a loopback IP:port for pacAddr. The dial function receives
// the canonical hostname and must open a raw connection to its HTTPS service.
func Handler(dial func(context.Context, string) (net.Conn, error), pacAddr string) http.Handler {
	pac := makePAC(pacAddr)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		peer, err := netip.ParseAddrPort(r.RemoteAddr)
		if err != nil || !peer.Addr().IsLoopback() {
			http.Error(w, "loopback only", http.StatusForbidden)
			return
		}
		if r.Method == http.MethodGet && r.RequestURI == "/proxy.pac" && r.Host == pacAddr {
			w.Header().Set("Content-Type", "application/x-ns-proxy-autoconfig")
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("X-Content-Type-Options", "nosniff")
			io.WriteString(w, pac)
			return
		}
		if r.Method != http.MethodConnect {
			http.NotFound(w, r)
			return
		}
		// Reject non-authority targets including URL paths, userinfo, escapes
		// and ambiguous HTTP body framing before any outbound connection.
		host, ok := strings.CutSuffix(r.RequestURI, ":443")
		if !ok || r.RequestURI != r.Host || !Allowed(host) || r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
			http.Error(w, "only GitHub HTTPS is supported", http.StatusForbidden)
			return
		}
		h, ok := w.(http.Hijacker)
		if !ok {
			http.Error(w, "HTTP/1 CONNECT required", http.StatusHTTPVersionNotSupported)
			return
		}
		upstream, err := dial(r.Context(), strings.ToLower(host))
		if err != nil {
			http.Error(w, "GitHub connection failed", http.StatusBadGateway)
			return
		}
		defer upstream.Close()
		client, rw, err := h.Hijack()
		if err != nil {
			return
		}
		defer client.Close()
		if _, err := io.WriteString(client, "HTTP/1.1 200 Connection Established\r\n\r\n"); err != nil {
			return
		}
		// The client may have sent the start of its TLS handshake together
		// with CONNECT. Drain only those bytes before copying TCP to TCP.
		if n := rw.Reader.Buffered(); n > 0 {
			if _, err := io.CopyN(upstream, rw.Reader, int64(n)); err != nil {
				return
			}
		}
		done := make(chan struct{})
		go func() {
			copyStream(upstream, client)
			close(done)
		}()
		copyStream(client, upstream)
		<-done
	})
}

// Reuse a larger buffer for bulk encrypted streams. A metered connection
// must see every Read/Write, so avoid a TCPConn fast path that bypasses it.
var buffers = sync.Pool{New: func() any { return new([128 << 10]byte) }}

func copyStream(dst, src net.Conn) {
	buf := buffers.Get().(*[128 << 10]byte)
	_, err := io.CopyBuffer(struct{ io.Writer }{dst}, struct{ io.Reader }{src}, buf[:])
	buffers.Put(buf)
	cw, ok := dst.(interface{ CloseWrite() error })
	if err != nil || !ok || cw.CloseWrite() != nil {
		dst.Close()
		src.Close()
		return
	}
	// Preserve a response after a one-way FIN but bound the lifetime of
	// abandoned half-open tunnels. Fully open downloads have no time limit.
	deadline := time.Now().Add(2 * time.Minute)
	dst.SetReadDeadline(deadline)
	src.SetWriteDeadline(deadline)
}

func makePAC(addr string) string {
	names, _ := json.Marshal(hosts)
	proxy, _ := json.Marshal("PROXY " + addr)
	return `var githubHosts = ` + string(names) + `;
function FindProxyForURL(url, host) {
  if (/^https:\/\/[^\/:]+(?::443)?(?:\/|$)/i.test(url)) {
    host = host.toLowerCase();
    for (var i = 0; i < githubHosts.length; i++) {
      if (host === githubHosts[i]) return ` + string(proxy) + `;
    }
  }
  return "DIRECT";
}
`
}
