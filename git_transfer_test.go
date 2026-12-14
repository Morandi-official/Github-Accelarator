package main

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/panel"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

func TestGitDirectionAndReuse(t *testing.T) {
	st := panel.Status{App: app, FetchPort: 50100, PushPort: 50101}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, digits, _ := net.SplitHostPort(r.Host)
		status := st
		status.Port, _ = strconv.Atoi(digits)
		json.NewEncoder(w).Encode(status)
	}))
	defer srv.Close()
	port := srv.Listener.Addr().(*net.TCPAddr).Port
	for args, want := range map[string]int{"-C push pull": 50100, "push main": 50101, "-c name=push fetch": 50100, "--git-dir=repo push": 50101, "clone https://github.com/o/repo": 50100, "--work-tree push status": port, "commit -m push": port, "unknown push": port} {
		got, err := sharedGitProxy(port, strings.Fields(args))
		if err != nil || got != "http://127.0.0.1:"+strconv.Itoa(want) {
			t.Error(args, got, err)
		}
	}
}

func TestGitEntryRestricted(t *testing.T) {
	m := route.Manage("blocked", 0, 0, false)
	defer m.Close()
	for _, op := range []gitOperation{fetching, pushing} {
		port, stop := gitListener(m, op)
		defer stop()
		if port == 0 {
			t.Fatal("listener not started")
		}
		addr := "http://127.0.0.1:" + strconv.Itoa(port)
		for _, path := range []string{"/api/status", "/proxy.pac", "/api/traffic"} {
			req, err := http.NewRequestWithContext(context.Background(), "GET", addr+path, nil)
			if err != nil {
				t.Fatal(err)
			}
			resp, err := (&http.Client{Transport: &http.Transport{DisableKeepAlives: true}}).Do(req)
			if err != nil {
				t.Fatal(err)
			}
			resp.Body.Close()
			if resp.StatusCode != 404 {
				t.Fatal(resp.StatusCode)
			}
		}
	}
}
