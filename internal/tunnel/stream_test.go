package tunnel

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func mixedListener(t *testing.T, dial func(context.Context, string) (net.Conn, error)) net.Listener {
	t.Helper()
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	mixed := WithTLS(l, dial)
	s := &http.Server{Handler: Handler(dial, l.Addr().String()), ReadHeaderTimeout: 3 * time.Second}
	done := make(chan error, 1)
	go func() { done <- s.Serve(mixed) }()
	t.Cleanup(func() {
		s.Close()
		select {
		case err := <-done:
			if !errors.Is(err, http.ErrServerClosed) && !errors.Is(err, net.ErrClosed) {
				t.Errorf("Serve failed: %v", err)
			}
		case <-time.After(3 * time.Second):
			t.Error("listener failed to shut down")
		}
	})
	return mixed
}

func streamClient(t *testing.T, l net.Listener) net.Conn {
	t.Helper()
	c, err := net.DialTimeout("tcp4", l.Addr().String(), 3*time.Second)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.Close() })
	c.SetDeadline(time.Now().Add(3 * time.Second))
	return c
}

func TestSharedPortHTTPAndTLS(t *testing.T) {
	// The test HTTPS origin is the only holder of the TLS private key.
	pub, key, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	leaf := &x509.Certificate{SerialNumber: big.NewInt(1), DNSNames: []string{"github.com"},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	der, err := x509.CreateCertificate(rand.Reader, leaf, leaf, pub, key)
	if err != nil {
		t.Fatal(err)
	}
	origin := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "%s %s %s", r.TLS.ServerName, r.Host, r.URL.Path)
	}))
	origin.TLS = &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}}}
	origin.StartTLS()
	defer origin.Close()
	l := mixedListener(t, func(ctx context.Context, host string) (net.Conn, error) {
		if host != "github.com" {
			return nil, fmt.Errorf("unexpected dial for %q", host)
		}
		return (&net.Dialer{}).DialContext(ctx, "tcp", origin.Listener.Addr().String())
	})
	// Silent sockets and a partial TLS header must not block other clients.
	streamClient(t, l)
	streamClient(t, l).Write([]byte{0x16, 3})
	addr := l.Addr().String()
	u, err := url.Parse("http://" + addr)
	if err != nil {
		t.Fatal(err)
	}
	roots := x509.NewCertPool()
	roots.AddCert(origin.Certificate())
	for _, mode := range []string{"pac", "stream", "connect"} {
		t.Run(mode, func(t *testing.T) {
			transport := &http.Transport{TLSClientConfig: &tls.Config{RootCAs: roots}}
			defer transport.CloseIdleConnections()
			target := "https://github.com/test"
			switch mode {
			case "pac":
				target = u.String() + "/proxy.pac"
			case "stream":
				transport.DialContext = func(ctx context.Context, _, _ string) (net.Conn, error) {
					return (&net.Dialer{}).DialContext(ctx, "tcp", addr)
				}
			case "connect":
				transport.Proxy = http.ProxyURL(u)
			}
			client := &http.Client{Transport: transport, Timeout: 3 * time.Second}
			resp, err := client.Get(target)
			if err != nil {
				t.Fatal(err)
			}
			defer resp.Body.Close()
			body, err := io.ReadAll(resp.Body)
			if err != nil || resp.StatusCode != http.StatusOK {
				t.Fatalf("status %d, err %v", resp.StatusCode, err)
			}
			if mode == "pac" {
				if !strings.Contains(string(body), "PROXY "+addr) {
					t.Error("missing PAC rule")
				}
			} else if string(body) != "github.com github.com /test" || !resp.TLS.PeerCertificates[0].Equal(origin.Certificate()) {
				t.Errorf("unexpected end-to-end TLS response %q", body)
			}
		})
	}
}

func TestStreamRejectsUnknownMissingAndMalformedSNI(t *testing.T) {
	l := mixedListener(t, func(_ context.Context, host string) (net.Conn, error) {
		t.Errorf("unexpected dial for %q", host)
		return nil, errors.New("forbidden")
	})
	for _, name := range []string{"github.com.example.org", "127.0.0.1", "unlisted.github.com"} {
		c := streamClient(t, l)
		// An IP literal produces a ClientHello with no SNI.
		err := tls.Client(c, &tls.Config{ServerName: name}).Handshake()
		if err == nil || strings.Contains(err.Error(), "remote error: tls") || strings.Contains(err.Error(), "timeout") {
			t.Errorf("expected silent rejection of %q, got %v", name, err)
		}
	}
	c := streamClient(t, l)
	c.Write([]byte{0x16, 3, 1, 0, 4, 2, 0, 0, 0})
	if n, err := c.Read(make([]byte, 20)); n != 0 || err == nil || strings.Contains(err.Error(), "timeout") {
		t.Errorf("malformed TLS response had %d bytes, err %v", n, err)
	}
}

func TestStreamCloseCancelsPendingClients(t *testing.T) {
	l := mixedListener(t, nil)
	partial := streamClient(t, l)
	partial.Write([]byte{0x16})
	silent := streamClient(t, l)
	l.Close()
	for _, c := range []net.Conn{partial, silent} {
		if _, err := c.Read(make([]byte, 1)); err == nil || strings.Contains(err.Error(), "timeout") {
			t.Errorf("expected close, got %v", err)
		}
	}
}
