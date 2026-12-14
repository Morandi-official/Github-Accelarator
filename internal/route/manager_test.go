package route

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/rank"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

func fakeMixedPort(t *testing.T, id string) int {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "CONNECT" || r.Host != "github.com:443" {
			t.Error(r.Method, r.Host)
			http.Error(w, "wrong", 403)
			return
		}
		conn, _, err := w.(http.Hijacker).Hijack()
		if err != nil {
			t.Error(err)
			return
		}
		defer conn.Close()
		conn.SetDeadline(time.Now().Add(6 * time.Second))
		fmt.Fprint(conn, "HTTP/1.1 200 Connection Established\r\n\r\n"+id+"\n")
		_, _ = io.Copy(conn, conn)
	}))
	t.Cleanup(server.Close)
	return server.Listener.Addr().(*net.TCPAddr).Port
}

func TestAutoModeTracksPortWithoutInterruptingDownloads(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	m := Manage("auto", 0, 17891, true)
	defer m.Close()
	a, b := fakeMixedPort(t, "first"), fakeMixedPort(t, "second")
	state := winproxy.State{Mode: "direct"}
	m.detect = func() winproxy.State { return state }
	initial, _ := m.Snapshot()
	if !initial.doh {
		t.Fatal("DoH unexpectedly disabled")
	}
	open := func(port int, id string) net.Conn {
		state = winproxy.State{Mode: "flclash", Port: port}
		r, _ := m.Snapshot()
		if r.doh {
			t.Fatal("proxy should resolve remotely")
		}
		conn, err := m.Dial(ctx, "github.com")
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { conn.Close() })
		conn.SetDeadline(time.Now().Add(3 * time.Second))
		if line, err := bufio.NewReader(conn).ReadString('\n'); err != nil || line != id+"\n" {
			t.Fatal(line, err)
		}
		return conn
	}
	old := open(a, "first")
	open(b, "second")
	if initial.lifetime.Err() == nil {
		t.Fatal("did not cancel stale DNS and TLS probes")
	}
	state = winproxy.State{Mode: "blocked", Detail: "未知代理"}
	if _, err := m.Dial(ctx, "github.com"); err == nil || !strings.Contains(err.Error(), "未知代理") {
		t.Fatal(err)
	}
	state = winproxy.State{Mode: "flclash", Port: 17891}
	if _, s := m.Snapshot(); s.Mode != "blocked" {
		t.Fatal("self proxy", s)
	}
	state = winproxy.State{Mode: "tun"}
	if r, s := m.Snapshot(); s.Mode != "tun" || r.doh {
		t.Fatal(s)
	}
	state = winproxy.State{Mode: "direct"}
	if r, s := m.Snapshot(); s.Mode != "direct" || r == initial || !r.doh {
		t.Fatal("stale direct route")
	}
	if _, err := io.WriteString(old, "still open\n"); err != nil {
		t.Fatal(err)
	}
	if line, err := bufio.NewReader(old).ReadString('\n'); err != nil || line != "still open\n" {
		t.Fatal(line, err)
	}
}

func TestAutoRechecksBeforeSendingData(t *testing.T) {
	state := winproxy.State{Mode: "direct"}
	m := Manage("auto", 0, 17891, true)
	defer m.Close()
	m.detect = func() winproxy.State { return state }
	r, _ := m.Snapshot()
	addr := netip.MustParseAddrPort("140.82.112.3:443")
	e := &entry{expires: time.Now().Add(time.Minute), ready: make(chan struct{}), results: map[netip.AddrPort]rank.Result{addr: {Endpoint: addr}}}
	close(e.ready)
	r.cache["github.com"] = e
	c, peer := net.Pipe()
	defer peer.Close()
	r.connect = func(context.Context, string, string) (net.Conn, error) {
		state = winproxy.State{Mode: "blocked", Detail: "代理切换中"}
		return c, nil
	}
	if out, err := m.Dial(context.Background(), "github.com"); out != nil || err == nil {
		t.Fatal("gave client a stale route")
	}
	peer.SetReadDeadline(time.Now().Add(time.Second))
	if _, err := peer.Read(make([]byte, 1)); !errors.Is(err, io.EOF) {
		t.Fatal("stale connection not closed", err)
	}
}

func TestManualOverrideAndTUN(t *testing.T) {
	for _, mode := range []string{"flclash", "direct", "warp"} {
		m := Manage(mode, 7890, 17891, true)
		r, state := m.Snapshot()
		if state.Mode != mode || m.detect != nil || (r.doh && mode != "direct") {
			t.Fatal(state)
		}
		m.Close()
	}
	for addr, want := range map[string]bool{"127.0.0.1:443": false, "169.254.1.2:443": false, "198.18.0.1:443": true, "198.19.0.1:443": true, "140.82.112.3:443": true, "[::1]:443": false, "10.0.0.1:443": false, "1.1.1.1:80": false} {
		if (tunControl("tcp", addr, nil) == nil) != want {
			t.Error(addr)
		}
	}
}
