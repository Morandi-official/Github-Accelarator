package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/panel"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

type gitOperation int

const (
	ordinary gitOperation = iota
	fetching
	pushing
)

// Look only for the Git verb, never interpret a remote, a ref or a message
// as an instruction to rewrite a request. Unknown commands use normal routing.
func operation(args []string) gitOperation {
	for i := 0; i < len(args); i++ {
		a := args[i]
		switch a {
		case "-C", "-c", "--git-dir", "--work-tree", "--namespace", "--super-prefix", "--config-env":
			i++
		case "push", "send-pack":
			return pushing
		case "clone", "fetch", "pull", "fetch-pack":
			return fetching
		default:
			if !strings.HasPrefix(a, "-") {
				return ordinary
			}
		}
	}
	return ordinary
}

func gitDial(m *route.Manager, op gitOperation) func(context.Context, string) (net.Conn, error) {
	return func(ctx context.Context, host string) (net.Conn, error) {
		switch op {
		case fetching:
			ctx = route.WithBulk(ctx)
		case pushing:
			ctx = route.WithUpload(ctx)
		}
		return m.Dial(ctx, host)
	}
}

// Separate loopback CONNECT entrances share the exact same manager and
// measurements. This carries the direction without adding credentials,
// changing HTTP headers sent to GitHub or inspecting encrypted requests.
func gitListener(m *route.Manager, op gitOperation) (int, func()) {
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return 0, func() {}
	}
	proxy := tunnel.Handler(gitDial(m, op), l.Addr().String())
	srv := &http.Server{ReadHeaderTimeout: 6 * time.Second, MaxHeaderBytes: 16 << 10, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodConnect {
			http.NotFound(w, r)
			return
		}
		proxy.ServeHTTP(w, r)
	})}
	go srv.Serve(l)
	return l.Addr().(*net.TCPAddr).Port, func() { srv.Close(); l.Close() }
}

func sharedGitProxy(port int, args []string) (string, error) {
	base := "http://127.0.0.1:" + strconv.Itoa(port)
	client := http.Client{Timeout: 2 * time.Second, Transport: &http.Transport{DisableKeepAlives: true}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	missing := errors.New("未找到正在运行的 " + app + " 服务，请检查端口或省略 -port")
	resp, err := client.Get(base + "/api/status")
	if err != nil {
		return "", missing
	}
	defer resp.Body.Close()
	var st panel.Status
	if resp.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(resp.Body, 8192)).Decode(&st) != nil || st.App != app || st.Port != port {
		return "", missing
	}
	var preferred int
	switch operation(args) {
	case fetching:
		preferred = st.FetchPort
	case pushing:
		preferred = st.PushPort
	}
	if preferred > 0 && preferred <= 65535 {
		return "http://127.0.0.1:" + strconv.Itoa(preferred), nil
	}
	return base, nil
}
