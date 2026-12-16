// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"crypto/tls"
	"errors"
	"net/http"
	"net/http/httptrace"
	"syscall"
	"testing"
)

func TestWebNoHeadersAfterTLS(t *testing.T) {
	for _, tc := range []struct {
		stage string
		want  string
	}{
		{"tcp", "连接超时"},
		{"tls", "握手超时"},
		{"header", NoWebHeaders},
		{"partial", "响应超时"},
		{"unreachable", "网络不可达"},
	} {
		t.Run(tc.stage, func(t *testing.T) {
			s := measure(context.Background(), responseFunc(func(req *http.Request) (*http.Response, error) {
				h := httptrace.ContextClientTrace(req.Context())
				if tc.stage == "unreachable" {
					return nil, errors.Join(syscall.ENETUNREACH, errors.New("private-url"))
				}
				if tc.stage != "tcp" {
					h.TLSHandshakeStart()
				}
				if tc.stage == "header" || tc.stage == "partial" {
					h.TLSHandshakeDone(tls.ConnectionState{}, nil)
					h.GotConn(httptrace.GotConnInfo{})
				}
				if tc.stage == "partial" {
					h.GotFirstResponseByte()
				}
				return nil, context.DeadlineExceeded
			}), web, Asset{}, "")
			if s.Status != tc.want || s.Bytes != 0 {
				t.Error(s)
			}
		})
	}
}
