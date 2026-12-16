//go:build windows && pinrunner

// Disposable GitHub-hosted verification only. This file and its build tag
// are intentionally excluded from the product and ordinary test runs.
package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"fmt"
	"html"
	"io"
	"net"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/edgeprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pin"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

func TestMain(m *testing.M) {
	if len(os.Args) == 2 && os.Args[1] == "pin-guard" {
		if !edgeprobe.HostedRunner() {
			os.Exit(1)
		}
		main()
		return
	}
	os.Exit(m.Run())
}

func edgeOnRunner(t *testing.T) string {
	t.Helper()
	for _, key := range []string{"ProgramFiles(x86)", "ProgramFiles"} {
		path := filepath.Join(os.Getenv(key), "Microsoft", "Edge", "Application", "msedge.exe")
		if info, err := os.Stat(path); filepath.IsAbs(path) && err == nil && !info.IsDir() {
			return path
		}
	}
	t.Fatal("expected preinstalled Microsoft Edge in the disposable VM")
	return ""
}

// No Actions job variables or credentials are forwarded to the clients.
// Only stdout is captured. It stays in memory and never enters the logs.
func runnerClient(t *testing.T, parent context.Context, label, path string, args ...string) []byte {
	t.Helper()
	ctx, cancel := context.WithTimeout(parent, 32*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, path, args...)
	cmd.Dir = t.TempDir() // isolate Git from the checked-out repository's configuration
	cmd.WaitDelay = 2 * time.Second
	cmd.Stderr = io.Discard
	cmd.Env = []string{"GIT_TERMINAL_PROMPT=0", "GCM_INTERACTIVE=Never"}
	for _, key := range []string{
		"SystemRoot", "windir", "SystemDrive", "ComSpec", "Path", "PATHEXT",
		"ProgramData", "ProgramFiles", "ProgramFiles(x86)", "ProgramW6432",
		"TEMP", "TMP", "USERNAME", "USERPROFILE", "LOCALAPPDATA", "APPDATA",
		"HOMEDRIVE", "HOMEPATH", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS",
	} {
		if value, ok := os.LookupEnv(key); ok {
			cmd.Env = append(cmd.Env, key+"="+value)
		}
	}
	out, err := cmd.Output()
	if err != nil {
		if ctx.Err() != nil {
			t.Fatalf("%s timed out", label)
		}
		t.Fatalf("%s invocation failed (%T)", label, err)
	}
	return out
}

func runnerEdge(t *testing.T, ctx context.Context, edge string) {
	t.Helper()
	titleElement := regexp.MustCompile(`(?is)<title(?:\s[^>]*)?>(.*?)</title\s*>`)
	repoTitle := regexp.MustCompile(`\b(concord-net|chen08209)/flclash\b`)
	for _, page := range []struct{ label, url string }{
		{"homepage", "https://github.com/"},
		{"FlClash repository", "https://github.com/concord-net/FlClash"},
	} {
		// The only network selection is via the machine's ordinary resolver.
		// Use separate empty temporary profiles to avoid any session or cache.
		out := runnerClient(t, ctx, "Edge "+page.label, edge,
			"--headless=new", "--no-first-run", "--no-default-browser-check",
			"--user-data-dir="+t.TempDir(), "--dump-dom", page.url)
		m := titleElement.FindSubmatch(out)
		if len(m) != 2 {
			t.Fatalf("Edge %s did not return a DOM title", page.label)
		}
		title := strings.ToLower(strings.Join(strings.Fields(html.UnescapeString(string(m[1]))), " "))
		if page.label == "homepage" {
			if title != "github" && !strings.HasPrefix(title, "github · ") &&
				!strings.HasPrefix(title, "github: ") && !strings.HasPrefix(title, "github - ") {
				t.Fatal("Edge did not render the GitHub home title")
			}
		} else if !strings.Contains(title, "github") || !repoTitle.MatchString(title) {
			t.Fatal("Edge did not render the FlClash repository title")
		}
		t.Log("PASS Edge DOM title for", page.label)
	}
}

func runnerLookup(t *testing.T, ctx context.Context, row pinview.Row) {
	t.Helper()
	want, err := netip.ParseAddr(row.IP)
	if err != nil {
		t.Fatalf("%s missing a selected address", row.Host)
	}
	for i := 0; i < 12 && ctx.Err() == nil; i++ {
		ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", row.Host)
		if err == nil {
			for _, ip := range ips {
				if ip.Unmap() == want.Unmap() {
					t.Log("PASS system lookup matches", row.Host, row.Status)
					return
				}
			}
		}
		time.Sleep(500 * time.Millisecond)
	}
	t.Fatalf("selected address absent from system lookup for %s", row.Host)
}

const runnerRepo = "https://github.com/Morandi-official/Github-Accelarator"

func runnerHosts() ([]byte, error) {
	return os.ReadFile(filepath.Join(os.Getenv("windir"), "System32", "drivers", "etc", "hosts"))
}

func runnerHash(t *testing.T) [32]byte {
	t.Helper()
	b, err := runnerHosts()
	if err != nil {
		t.Fatal("cannot read hosts")
	}
	return sha256.Sum256(b)
}

// Inspect the actual entry, rather than assuming that an upstream address
// shown in the UI is necessarily the one written to the local resolver.
func runnerWebEntry() netip.Addr {
	b, err := runnerHosts()
	if err != nil {
		return netip.Addr{}
	}
	var web netip.Addr
	for _, line := range strings.Split(string(b), "\n") {
		before, _, _ := strings.Cut(line, "#")
		fields := strings.Fields(before)
		for i := 1; i < len(fields); i++ {
			if !strings.EqualFold(strings.TrimSuffix(fields[i], "."), "github.com") {
				continue
			}
			if web.IsValid() {
				return netip.Addr{}
			}
			web, err = netip.ParseAddr(fields[0])
			if err != nil {
				return netip.Addr{}
			}
		}
	}
	return web.Unmap()
}

type runnerSession struct {
	t       *testing.T
	ctx     context.Context
	before  [32]byte
	states  chan pinview.State
	actions chan string
	done    chan struct{}
	lost    <-chan struct{}
}

func runnerMonitor(t *testing.T, limit time.Duration, probe func(context.Context) string, verify func(*runnerSession)) {
	t.Helper()
	withRunnerMonitor(t, limit, func(ctx context.Context, states chan pinview.State, actions <-chan string) error {
		return pin.RunDesktop(ctx, states, actions, probe, false)
	}, verify)
}

type runnerLaunch func(context.Context, chan pinview.State, <-chan string) error

func withRunnerMonitor(t *testing.T, limit time.Duration, launch runnerLaunch, verify func(*runnerSession)) {
	t.Helper()
	if !edgeprobe.HostedRunner() {
		t.Fatal("only runs on the designated hosted Windows push verification branch")
	}
	ctx, cancel := context.WithTimeout(context.Background(), limit)
	defer cancel()
	release, err := pinwin.Acquire()
	if err != nil {
		t.Fatal("cannot acquire pin lock")
	}
	defer release()
	before := runnerHash(t)
	stop, lost, err := pinwin.Watch(ctx)
	if err != nil {
		t.Fatal("cannot start restore guard")
	}
	defer func() {
		if err := stop(); err != nil {
			t.Error("restore guard failed")
		}
		if runnerHash(t) != before {
			t.Error("hosts not restored")
		} else {
			t.Log("PASS original hosts SHA-256 restored on exit")
		}
	}()
	s := &runnerSession{t: t, ctx: ctx, before: before, lost: lost,
		states: make(chan pinview.State, 1), actions: make(chan string, 4), done: make(chan struct{})}
	var monitorErr error
	go func() {
		defer close(s.done)
		monitorErr = launch(ctx, s.states, s.actions)
	}()
	defer func() {
		cancel()
		<-s.done
		if monitorErr != nil {
			t.Error("monitor returned an error")
		}
		if runnerHash(t) != before {
			t.Error("monitor did not restore hosts before guard")
		}
	}()
	verify(s)
}

func (s *runnerSession) read() pinview.State {
	s.t.Helper()
	select {
	case <-s.ctx.Done():
		s.t.Fatal("monitor verification timed out")
	case <-s.lost:
		s.t.Fatal("restore guard exited unexpectedly")
	case <-s.done:
		s.t.Fatal("monitor exited unexpectedly")
	case state := <-s.states:
		return state
	}
	return pinview.State{}
}

func (s *runnerSession) awaitPins(previous string, relay bool) (string, string) {
	s.t.Helper()
	want := "Edge 通过"
	if relay {
		want = "接力通过"
	}
	last := ""
	for {
		state := s.read()
		if state.Paused {
			continue
		}
		var web, asset pinview.Row
		for _, row := range state.Rows {
			switch row.Host {
			case "github.com":
				web = row
			case "release-assets.githubusercontent.com":
				asset = row
			}
		}
		if key := fmt.Sprintf("busy=%v site=%q release=%q", state.Busy, web.Status, asset.Status); key != last {
			s.t.Log("monitor", key)
			last = key
		}
		if state.Busy || (previous != "" && web.IP == previous) {
			continue
		}
		if web.Status != want {
			// Report a rejected loopback trial immediately, including rollback.
			if relay && (web.Status == "仅系统" || web.Status == "Edge 超时" || web.Status == "Edge 失败") {
				if !resolve.Public(runnerWebEntry()) {
					s.t.Fatal("relay verification failed without rolling back to a public address")
				}
				s.t.Fatal("relay verification failed and rolled back to direct; expected real Edge success")
			}
			if !relay && (web.Status == "仅系统" || web.Status == "接力通过") {
				s.t.Fatal("expected direct Edge verification, got", web.Status)
			}
			continue
		}
		if asset.Status != "已锁定" && asset.Status != "已验证" {
			s.t.Fatal("expected a verified Release address")
		}
		if runnerHash(s.t) == s.before {
			s.t.Fatal("expected temporary hosts entries")
		}
		actual := runnerWebEntry()
		if relay {
			if actual.String() != hostfile.RelayIP {
				s.t.Fatal("relay status without actual loopback hosts mapping")
			}
			web.IP = hostfile.RelayIP
		} else if !resolve.Public(actual) || actual.String() != web.IP {
			s.t.Fatal("direct status without matching public hosts mapping")
		}
		runnerLookup(s.t, s.ctx, web)
		runnerLookup(s.t, s.ctx, asset)
		return web.IP, asset.IP
	}
}

func (s *runnerSession) pause() {
	s.t.Helper()
	s.actions <- "pause"
	for !s.read().Paused {
	}
	if runnerHash(s.t) != s.before {
		s.t.Fatal("pause did not restore hosts")
	}
	s.t.Log("PASS original hosts SHA-256 restored on pause")
}

// No --resolve, proxy flag, certificate exception or custom Git route.
// Assert curl's TCP peer and validate both the HTML and git protocol replies.
func (s *runnerSession) clients(peer string) {
	t, ctx := s.t, s.ctx
	t.Helper()
	curl := filepath.Join(os.Getenv("SystemRoot"), "System32", "curl.exe")
	out := runnerClient(t, ctx, "repository page", curl, "-q", "-fsS", "--max-time", "20",
		"--proto", "=https", "--write-out", "\\n%{remote_ip}", runnerRepo)
	i := bytes.LastIndexByte(out, '\n')
	if i < 0 || !bytes.Contains(out[:i], []byte("Morandi-official/Github-Accelarator")) {
		t.Fatal("unexpected project page")
	}
	remote, err := netip.ParseAddr(strings.TrimSpace(string(out[i+1:])))
	if err != nil || remote.Unmap().String() != peer {
		t.Fatal("curl used the wrong TCP peer")
	}
	t.Log("PASS ordinary curl HTTPS repository page and TCP peer")
	head := runnerClient(t, ctx, "Git", "git.exe", "ls-remote", runnerRepo+".git", "HEAD")
	if !regexp.MustCompile(`(?m)^[0-9a-f]{40}\s+HEAD\s*$`).Match(head) {
		t.Fatal("git ls-remote did not return a HEAD commit")
	}
	t.Log("PASS ordinary git ls-remote HEAD")
}

func TestRunnerPins(t *testing.T) {
	runnerMonitor(t, 6*time.Minute, edgeprobe.ProbeHosted, func(s *runnerSession) {
		edge := edgeOnRunner(t)
		prev, oldAsset := s.awaitPins("", false)
		s.clients(prev)
		curl := filepath.Join(os.Getenv("SystemRoot"), "System32", "curl.exe")
		data := runnerClient(t, s.ctx, "Release ZIP", curl, "-q", "-fsSL", "--max-time", "25", "--max-filesize", "4000000",
			"--proto", "=https", "--proto-redir", "=https", runnerRepo+"/releases/download/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip")
		if fmt.Sprintf("%x", sha256.Sum256(data)) != "0e4f9560f88dadbe2f9c0d3b9e56fa69c9b0d71f1870a3da202783e8532d4f85" {
			t.Fatal("Release ZIP SHA-256 mismatch")
		}
		t.Log("PASS complete v0.3.1 Release ZIP verified by SHA-256")
		runnerEdge(t, s.ctx, edge)
		s.actions <- "switch"
		next, newAsset := s.awaitPins(prev, false)
		if prev == next || newAsset != oldAsset {
			t.Fatal("switch did not change only website")
		}
		t.Log("PASS manual web IP replacement preserved Release IP")
		runnerEdge(t, s.ctx, edge)
		s.pause()
		s.actions <- "resume"
		s.awaitPins("", false)
		t.Log("PASS new pins applied and Edge verified on resume")
	})
}

func TestRunnerRelay(t *testing.T) {
	var simulated, verified atomic.Bool
	check := func(ctx context.Context) string {
		if ctx.Err() != nil {
			return "已取消"
		}
		ip := runnerWebEntry()
		if resolve.Public(ip) {
			// This is the ONLY simulated event. The direct selection, hosts,
			// system checks, relay, Edge, HTTPS requests and Git remain real.
			simulated.Store(true)
			return "Edge 失败"
		}
		if ip.String() != hostfile.RelayIP {
			return "未实测"
		}
		status := edgeprobe.ProbeHosted(ctx)
		if status == "" && runnerWebEntry() == ip {
			verified.Store(true)
		}
		return status
	}
	runnerMonitor(t, 4*time.Minute, check, func(s *runnerSession) {
		peer, _ := s.awaitPins("", true)
		if !simulated.Load() || !verified.Load() || peer != hostfile.RelayIP {
			t.Fatal("expected simulated direct failure followed by real Edge verification via relay")
		}
		t.Log("PASS simulated direct Edge failure triggered automatic loopback fallback and real Edge repository verification")
		s.clients(peer)
		s.pause()
	})
}

// Exercise the case where the public IP passes selection and the system
// preflight resolves correctly, but the additional by-name connection times
// out. The simulated timeout must precede a real Edge read on that exact IP.
func TestRunnerTimeout(t *testing.T) {
	var timedOut, rendered atomic.Pointer[netip.Addr]
	mark := func(ip netip.Addr) bool {
		if !resolve.Public(ip) || runnerWebEntry() != ip {
			return false
		}
		timedOut.Store(&ip)
		return true
	}
	check := func(ctx context.Context) string {
		ip := timedOut.Load()
		if ip == nil || runnerWebEntry() != *ip {
			return "未实测"
		}
		status := edgeprobe.ProbeHosted(ctx)
		if status == "" && runnerWebEntry() == *ip && timedOut.Load() == ip {
			rendered.Store(ip)
		}
		return status
	}
	withRunnerMonitor(t, 3*time.Minute, func(ctx context.Context, states chan pinview.State, actions <-chan string) error {
		return pin.RunHostedTimeout(ctx, states, actions, mark, check)
	}, func(s *runnerSession) {
		peer, _ := s.awaitPins("", false)
		ip := rendered.Load()
		if ip == nil || timedOut.Load() != ip || ip.String() != peer {
			t.Fatal("expected successful direct Edge read after simulated system timeout on the selected public IP")
		}
		t.Log("PASS simulated post-write connection timeout recovered by real Edge repository verification on the same public IP")
		s.clients(peer)
		s.pause()
	})
}
