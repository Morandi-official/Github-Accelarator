// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"crypto/tls"
	"net"
	"net/http"
	"net/http/httptrace"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

// RelayDiagnostic checks a managed loopback row independently of the OS
// DNS result. The diagnostic client verifies the original GitHub name.
// Use a fixed repository GET for github.com and a single HEAD elsewhere.
// A non-2xx HEAD still confirms HTTPS reachability, not usable content.
func RelayDiagnostic(ctx context.Context, host string) (Sample, int) {
	if !tunnel.Allowed(host) || host != strings.ToLower(host) {
		return Sample{Status: "目标无效"}, 0
	}
	limit := 16 * time.Second
	if host == web {
		limit = 40 * time.Second
	}
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	tr := relayTransport(ctx, host, (&net.Dialer{Timeout: time.Second}).DialContext)
	defer tr.CloseIdleConnections()
	return relayRequest(ctx, host, tr)
}

func relayTransport(ctx context.Context, host string, dial tcpDial) *http.Transport {
	handshake := 7 * time.Second
	if host == web {
		handshake = 16 * time.Second
	}
	return &http.Transport{
		DialContext: func(_ context.Context, network, addr string) (net.Conn, error) {
			if network != "tcp" || addr != host+":443" {
				return nil, errTarget
			}
			return dial(ctx, "tcp4", hostfile.RelayIP+":443")
		},
		TLSClientConfig:   &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12},
		ForceAttemptHTTP2: true, DisableCompression: true, MaxResponseHeaderBytes: 64 << 10,
		TLSHandshakeTimeout: handshake, ResponseHeaderTimeout: webHeadWait,
	}
}

type recordedResponse struct {
	http.RoundTripper
	code int
}

func (r *recordedResponse) RoundTrip(req *http.Request) (*http.Response, error) {
	resp, err := r.RoundTripper.RoundTrip(req)
	if resp != nil {
		r.code = resp.StatusCode
	}
	return resp, err
}

func relayRequest(ctx context.Context, host string, tr http.RoundTripper) (Sample, int) {
	if host == web {
		recorder := &recordedResponse{RoundTripper: tr}
		s := measure(ctx, recorder, host, Asset{}, "")
		s.CSS = ""
		return s, recorder.code
	}
	var p pageProbe
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{
		TLSHandshakeStart: func() { p.stage.Store(stageTLS) },
		GotConn:           func(httptrace.GotConnInfo) { p.stage.Store(stageHeaders) },
	})
	path := "/"
	if host == api {
		path = "/rate_limit"
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, "https://"+host+path, nil)
	if err != nil {
		return Sample{Status: "目标无效"}, 0
	}
	req.Header.Set("User-Agent", "Github-Accelarator")
	start := time.Now()
	resp, err := tr.RoundTrip(req)
	s := Sample{Elapsed: time.Since(start)}
	if err != nil {
		s.Status = p.status(safeError(ctx, err))
		return s, 0
	}
	resp.Body.Close()
	return s, resp.StatusCode
}
