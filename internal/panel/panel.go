// Package panel provides the local start page, diagnostics and public file downloads.
package panel

import (
	"context"
	_ "embed"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rawfile"
	"github.com/Morandi-official/Github-Accelarator/internal/release"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

//go:embed index.html
var page []byte

type Status struct {
	FetchPort    int      `json:"fetchPort,omitempty"`
	PushPort     int      `json:"pushPort,omitempty"`
	Generation   uint64   `json:"generation"`
	Auto         bool     `json:"auto"`
	Detail       string   `json:"detail"`
	App          string   `json:"app"`
	Version      string   `json:"version"`
	Mode         string   `json:"mode"`
	Port         int      `json:"port"`
	UpstreamPort int      `json:"upstreamPort"`
	Hosts        []string `json:"hosts"`
	DoH          bool     `json:"doh"`
}

func Handler(addr string, status Status, router *route.Manager, proxy http.Handler) http.Handler {
	checking := make(chan struct{}, 1)
	downloads := release.New(router)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodConnect || r.RequestURI == "/proxy.pac" {
			proxy.ServeHTTP(w, r)
			return
		}
		if r.Host != addr || r.URL.IsAbs() {
			http.Error(w, "local only", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		switch {
		case r.Method == "GET" && r.URL.Path == "/":
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Write(page)
		case r.Method == "GET" && r.URL.Path == "/api/status":
			w.Header().Set("Content-Type", "application/json")
			snapshot := status
			active, s := router.Snapshot()
			snapshot.Generation = active.Generation()
			snapshot.Mode, snapshot.UpstreamPort, snapshot.Detail = s.Mode, s.Port, s.Detail
			snapshot.DoH = status.DoH && s.Mode == "direct"
			json.NewEncoder(w).Encode(snapshot)
		case r.Method == "GET" && r.URL.Path == "/api/traffic":
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(router.Traffic())
		case r.Method == "POST" && r.URL.Path == "/api/release":
			if r.Header.Get("X-GA-Action") != "release" || r.Header.Get("Origin") != "http://"+addr {
				http.Error(w, "local only", http.StatusForbidden)
				return
			}
			downloads.Prepare(w, r)
		case r.Method == "GET" && strings.HasPrefix(r.URL.Path, "/download/"):
			downloads.ServeFile(w, r)
		case r.Method == "POST" && r.URL.Path == "/api/raw":
			if r.Header.Get("X-GA-Action") != "raw" || r.Header.Get("Origin") != "http://"+addr {
				http.Error(w, "local only", http.StatusForbidden)
				return
			}
			rawfile.Serve(w, r, router.Dial)
		case r.Method == "POST" && r.URL.Path == "/api/check":
			if r.Header.Get("X-GA-Action") != "check" || r.Header.Get("Origin") != "http://"+addr {
				http.Error(w, "local only", http.StatusForbidden)
				return
			}
			select {
			case checking <- struct{}{}:
				defer func() { <-checking }()
			default:
				http.Error(w, "busy", http.StatusTooManyRequests)
				return
			}
			ctx, cancel := context.WithTimeout(r.Context(), 29*time.Second)
			defer cancel()
			w.Header().Set("Content-Type", "application/json")
			r, _ := router.Snapshot()
			json.NewEncoder(w).Encode(r.Check(ctx))
		default:
			http.NotFound(w, r)
		}
	})
}
