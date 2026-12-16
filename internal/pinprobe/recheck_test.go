// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"testing"
	"time"
)

func TestRecheckRestrictions(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	for _, addr := range []string{"10.0.0.1", "::1", "::ffff:127.0.0.73", "198.18.1.2", "169.254.1.2"} {
		ip := netip.MustParseAddr(addr)
		if s := RecheckWeb(ctx, ip); s.Status != "目标无效" {
			t.Errorf("%v: %+v", ip, s)
		}
		if _, err := Ticket(ctx, ip); !errors.Is(err, errTarget) {
			t.Error(ip, err)
		}
	}
	ip := netip.MustParseAddr("140.82.114.3")
	if s := RecheckWeb(ctx, ip); s.Status != "已取消" {
		t.Error(s)
	}
	if _, err := Ticket(ctx, ip); !errors.Is(err, context.Canceled) {
		t.Error(err)
	}
}

func TestRecheckAuthenticated(t *testing.T) {
	hello := make(chan string, 1)
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Error("heartbeat sent an HTTP request")
	}))
	srv.TLS = &tls.Config{
		GetConfigForClient: func(info *tls.ClientHelloInfo) (*tls.Config, error) {
			hello <- info.ServerName
			return nil, nil
		},
	}
	srv.StartTLS()
	defer srv.Close()
	ip := netip.MustParseAddr("140.82.114.3")
	dial := func(ctx context.Context, network, address string) (net.Conn, error) {
		if network != "tcp" || address != "140.82.114.3:443" {
			t.Fatal("incorrect target")
		}
		return (&net.Dialer{}).DialContext(ctx, "tcp", srv.Listener.Addr().String())
	}
	s := heartbeat(context.Background(), web, ip, webTCPWait, webTLSWait, dial)
	if s.Status != "证书失败" || len(hello) != 1 || <-hello != web {
		t.Fatal(s)
	}
}

func TestAdaptiveTransportBudgets(t *testing.T) {
	ip := netip.MustParseAddr("140.82.114.3")
	for _, host := range []string{web, api, assets, code, icons, avatars, raw} {
		tr, err := adaptiveTransport(context.Background(), host, ip)
		if err != nil {
			t.Fatal(err)
		}
		defer tr.CloseIdleConnections()
		tlsLimit, headerLimit := 3*time.Second, 5*time.Second
		if host == web {
			tlsLimit, headerLimit = 5*time.Second, 8*time.Second
		}
		if tr.TLSHandshakeTimeout != tlsLimit || tr.ResponseHeaderTimeout != headerLimit ||
			tr.Proxy != nil || tr.TLSClientConfig.InsecureSkipVerify || tr.TLSClientConfig.ServerName != host {
			t.Error(host, "unexpected settings")
		}
		if _, err := tr.DialContext(context.Background(), "tcp", "localhost:443"); !errors.Is(err, errTarget) {
			t.Error(host, "accepted alternate hostname")
		}
	}
}
