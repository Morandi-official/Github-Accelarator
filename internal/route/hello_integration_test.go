package route

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/binary"
	"errors"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// Model a browser hitting a resolver-mapped domain. Both upstream addresses
// are labels only: a pipe drops the first ClientHello and the loopback HTTPS
// server is the only process with the test certificate's private key.
func TestMappedBrowserRecoversWithoutReplayingPOST(t *testing.T) {
	for _, host := range []string{"github.com", "api.github.com"} {
		t.Run(host, func(t *testing.T) {
			pub, key, err := ed25519.GenerateKey(rand.Reader)
			if err != nil {
				t.Fatal(err)
			}
			leaf := &x509.Certificate{SerialNumber: big.NewInt(1), DNSNames: []string{host},
				NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
			der, err := x509.CreateCertificate(rand.Reader, leaf, leaf, pub, key)
			if err != nil {
				t.Fatal(err)
			}
			payload := bytes.Repeat([]byte("test-only"), 8192)
			var posts, gets atomic.Int32
			origin := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
				if req.Host != host || req.TLS.ServerName != host {
					t.Errorf("unexpected Host %q or SNI %q", req.Host, req.TLS.ServerName)
				}
				switch req.Method {
				case http.MethodPost:
					posts.Add(1)
					b, err := io.ReadAll(req.Body)
					if err != nil || !bytes.Equal(b, payload) {
						t.Errorf("incorrect POST payload: length %d, %v", len(b), err)
					}
				case http.MethodGet:
					gets.Add(1)
				default:
					t.Errorf("unexpected method %s", req.Method)
				}
				w.Write(payload)
			}))
			origin.TLS = &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}}}
			origin.StartTLS()
			defer origin.Close()

			l, err := net.Listen("tcp4", "127.0.0.1:0")
			if err != nil {
				t.Fatal(err)
			}
			m := Manage("auto", 0, l.Addr().(*net.TCPAddr).Port, false)
			defer m.Close()
			m.detect = func() winproxy.State { return winproxy.State{Mode: "direct"} }
			r, _ := m.Snapshot()
			a, b := netip.MustParseAddrPort("140.82.112.3:443"), netip.MustParseAddrPort("140.82.112.4:443")
			r.cache[host] = verifiedEntry(a, b)
			r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) { return nil, errors.New("offline") }
			r.retry = r.lookup
			r.probe = func(context.Context, string, netip.AddrPort) error { return errors.New("offline") }
			var primary, backup, hellos atomic.Int32
			r.connect = func(ctx context.Context, _, addr string) (net.Conn, error) {
				switch addr {
				case a.String():
					primary.Add(1)
					local, remote := net.Pipe()
					go func() {
						defer remote.Close()
						remote.SetReadDeadline(time.Now().Add(5 * time.Second))
						var hdr [5]byte
						if _, err := io.ReadFull(remote, hdr[:]); err != nil || hdr[0] != 22 {
							return
						}
						message := make([]byte, binary.BigEndian.Uint16(hdr[3:]))
						if _, err := io.ReadFull(remote, message); err == nil && len(message) > 0 && message[0] == 1 {
							hellos.Add(1)
						}
					}()
					return endpointConn{local, a}, nil
				case b.String():
					backup.Add(1)
					c, err := (&net.Dialer{}).DialContext(ctx, "tcp", origin.Listener.Addr().String())
					if err != nil {
						return nil, err
					}
					return endpointConn{c, b}, nil
				default:
					return nil, errors.New("unknown endpoint")
				}
			}
			relay := tunnel.WithTLS(l, m.Dial)
			defer relay.Close()
			roots := x509.NewCertPool()
			roots.AddCert(origin.Certificate())
			transport := &http.Transport{
				DisableKeepAlives: true, // The second request tests a new connection.
				TLSClientConfig:   &tls.Config{RootCAs: roots},
				DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
					return (&net.Dialer{}).DialContext(ctx, "tcp4", relay.Addr().String())
				},
			}
			client := &http.Client{Transport: transport, Timeout: 8 * time.Second}
			for _, method := range []string{http.MethodPost, http.MethodGet} {
				var body io.Reader
				if method == http.MethodPost {
					body = bytes.NewReader(payload)
				}
				req, err := http.NewRequest(method, "https://"+host+"/local-only", body)
				if err != nil {
					t.Fatal(err)
				}
				resp, err := client.Do(req)
				if err != nil {
					t.Fatal(err)
				}
				data, err := io.ReadAll(resp.Body)
				resp.Body.Close()
				if err != nil || !bytes.Equal(data, payload) || !resp.TLS.PeerCertificates[0].Equal(origin.Certificate()) {
					t.Fatalf("%s did not reach the trusted origin intact: %v", method, err)
				}
			}
			if primary.Load() != 1 || hellos.Load() != 1 || backup.Load() != 2 || posts.Load() != 1 || gets.Load() != 1 {
				t.Fatalf("primary=%d hellos=%d backup=%d POST=%d GET=%d", primary.Load(), hellos.Load(), backup.Load(), posts.Load(), gets.Load())
			}
			if stats := m.Traffic(); stats.Uploaded < int64(len(payload)) || stats.Downloaded < 2*int64(len(payload)) {
				t.Fatal("recovered connection not included in traffic totals", stats)
			}
		})
	}
}
