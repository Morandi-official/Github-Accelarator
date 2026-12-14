package main

import (
	"context"
	"github.com/Morandi-official/Github-Accelarator/internal/panel"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCLIArguments(t *testing.T) {
	for _, args := range [][]string{
		{"serve", "-port", "7890", "-mode", "flclash"},
		{"open", "-mode", "warp", "-warp-port", "17891"},
		{"serve", "-mode", "invalid"},
		{"git", "-mode", "flclash", "-port", "17891", "status"},
		{"download"}, {"download", "-j", "7", "https://github.com/o/r/releases/download/v1/a.zip"},
		{"download", "https://github.com/o/r/blob/main/file"},
		{"git"}, {"git", "-port", "65536", "clone"}, {"check", "-mode", "warp", "-warp-port", "0"},
		{"serve", "-port", "-2"}, {"check", "unexpected"},
	} {
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		if run(ctx, args) == nil {
			t.Errorf("accepted invalid input %v", args)
		}
	}
}
func TestPanelOriginAndScope(t *testing.T) {
	const addr = "127.0.0.1:17891"
	handler := panel.Handler(addr, panel.Status{App: app, Port: 17891}, route.Manage("direct", 0, 17891, true), http.NotFoundHandler())
	for _, tc := range []struct {
		method, host, path, origin string
		want                       int
	}{
		{"GET", addr, "/", "", 200},
		{"GET", addr, "/api/status", "", 200},
		{"GET", addr, "/api/traffic", "", 200},
		{"GET", "malicious.example", "/api/traffic", "", 403},
		{"GET", addr, "/api/release", "", 404},
		{"POST", addr, "/api/release", "http://other.example", 403},
		{"POST", addr, "/api/release", "http://" + addr, 403},
		{"GET", addr, "/download/unknown", "", 404},
		{"GET", "other.domain", "/api/status", "", 403},
		{"POST", addr, "/api/check", "http://unrelated.example", 403},
		{"POST", addr, "/api/check", "", 403},
		{"GET", addr, "/api/check", "", 404},
		{"POST", addr, "/api/raw", "http://unrelated.example", 403},
		{"POST", addr, "/api/raw", "http://" + addr, 403},
		{"GET", addr, "/api/raw", "", 404},
	} {
		req := httptest.NewRequest(tc.method, tc.path, nil)
		req.Host = tc.host
		req.Header.Set("Origin", tc.origin)
		req.Header.Set("X-GA-Action", "check")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != tc.want {
			t.Errorf("%v got %d", tc, rec.Code)
		}
		if tc.want == 200 && rec.Header().Get("Content-Security-Policy") == "" {
			t.Error("CSP not set")
		}
	}
}
