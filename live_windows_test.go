//go:build windows && pinrunner

// Disposable GitHub-hosted verification only. This file and its build tag
// are intentionally excluded from the product and ordinary test runs.
package main

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"net/http/httptrace"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/diaglog"
	"github.com/Morandi-official/Github-Accelarator/internal/edgeprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pin"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
	"github.com/Morandi-official/Github-Accelarator/internal/release"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/save"
)

func TestMain(m *testing.M) {
	if (len(os.Args) == 2 && os.Args[1] == "pin-guard") ||
		(len(os.Args) == 3 && os.Args[1] == "diag" && (os.Args[2] == "--json" || os.Args[2] == "--summary")) ||
		(len(os.Args) == 4 && os.Args[1] == "logs" && os.Args[2] == "--tail" && os.Args[3] == "10") {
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
	limit := 32 * time.Second
	if label == "ga diag" {
		limit = 110 * time.Second
	}
	ctx, cancel := context.WithTimeout(parent, limit)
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
	if label == "ga diag" || label == "ga diag --summary" || label == "ga logs --tail 10" {
		// Only the guarded copy of this test executable needs the branch
		// gate. Do not forward the rest of the workflow environment.
		for _, k := range []string{"GA_RUNNER_064", "GITHUB_ACTIONS", "RUNNER_ENVIRONMENT", "RUNNER_OS", "RUNNER_ARCH", "GITHUB_EVENT_NAME", "GITHUB_REPOSITORY", "GITHUB_REF"} {
			cmd.Env = append(cmd.Env, k+"="+os.Getenv(k))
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

const (
	runnerRepo = "https://github.com/Morandi-official/Github-Accelarator"
	runnerRaw  = "https://raw.githubusercontent.com/Morandi-official/Github-Accelarator/v0.6.1/README.md"
)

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

// Require the five actual system entries independently of the upstream IPs
// shown in the UI. Missing, duplicate and conflicting aliases all fail.
var runnerHostsRequired = []string{
	"github.com", "raw.githubusercontent.com", "release-assets.githubusercontent.com",
	"avatars.githubusercontent.com", "github.githubassets.com",
}

func runnerMissingEntry(t *testing.T) string {
	t.Helper()
	b, err := runnerHosts()
	if err != nil {
		t.Fatal("cannot read active hosts")
	}
	seen := make(map[string][]string)
	for _, line := range strings.Split(string(b), "\n") {
		before, _, _ := strings.Cut(line, "#")
		fields := strings.Fields(before)
		for i := 1; i < len(fields); i++ {
			name := strings.ToLower(strings.TrimSuffix(fields[i], "."))
			seen[name] = append(seen[name], fields[0])
		}
	}
	// Read the protected block as well as what an ordinary hosts reader
	// sees. The two snapshots may differ if the monitor is updating a row.
	pins, err := hostfile.ManagedPins()
	if err != nil {
		t.Fatal("cannot read protected hosts block")
	}
	unique := map[netip.Addr]bool{}
	for name, ip := range pins {
		if ip != hostfile.RelayAddr(name) || !ip.IsLoopback() || unique[ip] {
			t.Fatal("unexpected shared or mismatched destination in managed hosts block")
		}
		unique[ip] = true
	}
	for _, name := range append([]string{"api.github.com"}, runnerHostsRequired...) {
		want := hostfile.RelayAddr(name)
		if values := seen[name]; len(values) != 1 || values[0] != want.String() || pins[name] != want {
			return name
		}
	}
	return ""
}

// The default Windows resolver must return the loopback entry alone,
// including when the caller requests both address families.
func runnerLookup(t *testing.T, parent context.Context, name string) {
	t.Helper()
	expected := hostfile.RelayAddr(name)
	ctx, cancel := context.WithTimeout(parent, 7*time.Second)
	defer cancel()
	for ctx.Err() == nil {
		ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", name)
		ok := err == nil && len(ips) > 0
		for _, ip := range ips {
			ok = ok && ip.Unmap() == expected
		}
		if ok {
			t.Log("PASS hosts and Windows resolver agree on", name, expected)
			return
		}
		select {
		case <-ctx.Done():
		case <-time.After(250 * time.Millisecond):
		}
	}
	t.Fatalf("Windows resolver did not return only the relay for %s", name)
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

func (s *runnerSession) read(ctx context.Context) pinview.State {
	s.t.Helper()
	select {
	case <-ctx.Done():
		s.t.Fatal("monitor verification timed out")
	case <-s.lost:
		s.t.Fatal("restore guard exited unexpectedly")
	case <-s.done:
		s.t.Fatal("monitor exited unexpectedly")
	case state, ok := <-s.states:
		if !ok {
			s.t.Fatal("monitor closed its state stream")
		}
		return state
	}
	return pinview.State{}
}

func (s *runnerSession) awaitReady() {
	t := s.t
	t.Helper()
	ctx, cancel := context.WithTimeout(s.ctx, 3*time.Minute)
	defer cancel()
	last := ""
	for {
		state := s.read(ctx)
		if state.Paused {
			continue
		}
		edge := strings.Contains(state.Detail, "Edge 通过") || strings.Contains(state.Title, "Edge 通过")
		missing := ""
		if state.Relay && !state.Busy && edge {
			missing = runnerMissingEntry(t)
		}
		for _, host := range runnerHostsRequired {
			verified := false
			for _, row := range state.Rows {
				if row.Host == host && (row.Status == "接力中" || row.Status == "传输慢") {
					verified = true
				}
			}
			if !verified {
				missing += " " + host
			}
		}
		key := fmt.Sprintf("relay=%v busy=%v edge=%v missing=%q", state.Relay, state.Busy, edge, missing)
		if key != last {
			t.Log("monitor", key)
			last = key
		}
		if !state.Relay || state.Busy || !edge || missing != "" {
			continue
		}
		if runnerHash(t) == s.before {
			t.Fatal("expected temporary hosts entries")
		}
		t.Log("PASS automatic relay and real Edge repository probe")
		t.Log("PASS live content probes of HTML, CSS/JS, Release, Raw and avatar")
		t.Log("PASS all active managed rows use distinct host-specific loopbacks")
		for _, name := range append([]string{"api.github.com"}, runnerHostsRequired...) {
			runnerLookup(t, ctx, name)
		}
		return
	}
}

func (s *runnerSession) pause() {
	s.t.Helper()
	s.actions <- "pause"
	ctx, cancel := context.WithTimeout(s.ctx, 20*time.Second)
	defer cancel()
	for !s.read(ctx).Paused {
	}
	if runnerHash(s.t) != s.before {
		s.t.Fatal("pause did not restore hosts")
	}
	s.t.Log("PASS original hosts SHA-256 restored on pause")
}

// Use normal client resolution, ordinary TLS verification and temporary
// profiles. Never dump HTML, Git objects or signed redirects into CI logs.
func (s *runnerSession) clients() {
	t, ctx := s.t, s.ctx
	t.Helper()
	curl := filepath.Join(os.Getenv("SystemRoot"), "System32", "curl.exe")
	info := runnerClient(t, ctx, "repository HEAD", curl, "-q", "-fsSI", "--max-time", "20",
		"--proto", "=https", "--output", "NUL", "--write-out", "%{http_code} %{remote_ip}", runnerRepo)
	if strings.TrimSpace(string(info)) != "200 "+hostfile.RelayIP {
		t.Fatal("curl repository HEAD did not return HTTP 200 through the relay")
	}
	t.Log("PASS curl.exe HEAD repository via", hostfile.RelayIP)

	page := runnerClient(t, ctx, "repository body", curl, "-q", "-fsS", "--max-time", "20", "--proto", "=https", runnerRepo)
	if !bytes.Contains(page, []byte("Morandi-official/Github-Accelarator")) {
		t.Fatal("unexpected project page")
	}
	t.Log("PASS complete curl.exe repository HTML")
	head := runnerClient(t, ctx, "Git", "git.exe", "ls-remote", runnerRepo+".git", "HEAD")
	if !regexp.MustCompile(`(?m)^[0-9a-f]{40}\s+HEAD\s*$`).Match(head) {
		t.Fatal("git ls-remote did not return a HEAD commit")
	}
	t.Log("PASS ordinary git ls-remote HEAD")

	zip := filepath.Join(t.TempDir(), "v031.zip")
	info = runnerClient(t, ctx, "Release ZIP", curl, "-q", "-fsSL", "--max-time", "25", "--max-filesize", "4000000",
		"--proto", "=https", "--proto-redir", "=https", "--max-redirs", "4", "--output", zip,
		"--write-out", "%{http_code} %{remote_ip} %{num_redirects}",
		runnerRepo+"/releases/download/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip")
	fields := strings.Fields(string(info))
	if len(fields) != 3 || fields[0] != "200" || fields[1] != hostfile.RelayAddr("release-assets.githubusercontent.com").String() || fields[2] == "0" {
		t.Fatal("expected a redirected Release download through the local relay")
	}
	data, err := os.ReadFile(zip)
	if err != nil || fmt.Sprintf("%x", sha256.Sum256(data)) != "0e4f9560f88dadbe2f9c0d3b9e56fa69c9b0d71f1870a3da202783e8532d4f85" {
		t.Fatal("Release ZIP SHA-256 mismatch")
	}
	t.Log("PASS complete v0.3.1 Release ZIP through relay verified by SHA-256")
	// Keep the previous public-URL acquisition path as a regression check.
	router := route.ManageCampusDownload()
	defer router.Close()
	client := release.Client(router)
	defer client.CloseIdleConnections()
	out := filepath.Join(t.TempDir(), "parallel.zip")
	if err := save.Download(ctx, client, runnerRepo+"/releases/download/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip", out, 4, io.Discard); err != nil {
		t.Fatal("parallel direct transfer path failed")
	}
	segmented, err := os.ReadFile(out)
	if err != nil || !bytes.Equal(segmented, data) {
		t.Fatal("parallel direct transfer content mismatch")
	}
	t.Log("PASS parallel desktop backend while loopback mappings active")

	t.Run("APIFirstFullRelease061", func(t *testing.T) { runnerAPIRelease(t, ctx, router) })
	t.Run("APIFileTag061", func(t *testing.T) { runnerAPIFile(t, ctx, router) })
	t.Run("SourceTag061", func(t *testing.T) { runnerSource(t, ctx, router) })

	// Query the public repository through the same router with active pins.
	// Do not download the listed assets or log URLs, summaries or README text.
	t.Run("ReleaseTagLookup", func(t *testing.T) {
		lookupCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
		defer cancel()
		result, err := release.Lookup(lookupCtx, router, runnerRepo+"/releases/tag/v0.6.0")
		if err != nil {
			t.Fatal("public Release API lookup failed")
		}
		if strings.TrimSpace(result.Summary) == "" {
			t.Fatal("missing Release summary")
		}
		for _, asset := range result.Assets {
			if asset.Name == "Github-Accelarator-v0.6.0-windows-amd64.zip" {
				t.Log("PASS public Release API summary and Windows x64 asset for v0.6.0")
				return
			}
		}
		t.Fatal("public tag lookup did not include the expected Windows x64 ZIP")
	})
}

// Resolve both names normally in one reusable, HTTP/2-capable client.
// Each successful response has to use its own assigned local destination
// and a valid certificate for the requested host. Never print peer data,
// cookies, response headers, redirect targets or body content.
func runnerDistinctHTTPS(t *testing.T, parent context.Context) {
	t.Helper()
	ctx, cancel := context.WithTimeout(parent, 55*time.Second)
	defer cancel()
	tr := &http.Transport{ForceAttemptHTTP2: true, TLSHandshakeTimeout: 10 * time.Second, ResponseHeaderTimeout: 15 * time.Second}
	defer tr.CloseIdleConnections()
	client := &http.Client{Transport: tr, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	h2 := 0
	for _, target := range []string{runnerRaw, runnerRepo, runnerRaw} {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
		if err != nil {
			t.Fatal("invalid fixed public URL")
		}
		name := req.URL.Hostname()
		want := hostfile.RelayAddr(name)
		if !want.IsLoopback() {
			t.Fatal("invalid relay address")
		}
		var connected, mismatch atomic.Bool
		trace := httptrace.ClientTrace{GotConn: func(info httptrace.GotConnInfo) {
			connected.Store(true)
			if info.Conn.RemoteAddr().String() != want.String()+":443" {
				mismatch.Store(true)
			}
		}}
		resp, err := client.Do(req.WithContext(httptrace.WithClientTrace(ctx, &trace)))
		if err != nil {
			t.Fatal("per-host HTTPS request failed", name)
		}
		b, readErr := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		resp.Body.Close()
		if !connected.Load() || mismatch.Load() || resp.StatusCode != http.StatusOK || resp.TLS == nil ||
			len(resp.TLS.VerifiedChains) == 0 || resp.TLS.ServerName != name || readErr != nil || len(b) >= 1<<20 {
			t.Fatal("per-host HTTPS endpoint, TLS identity or response failed", name)
		}
		if resp.ProtoMajor == 2 {
			h2++
		}
		if target == runnerRaw {
			if fmt.Sprintf("%x", sha256.Sum256(b)) != runnerREADMEHash {
				t.Fatal("wrong Raw response")
			}
		} else if !bytes.Contains(b, []byte("Morandi-official/Github-Accelarator")) {
			t.Fatal("wrong GitHub web response")
		}
	}
	t.Logf("PASS single HTTPS client Raw, web, Raw on distinct relay addresses, HTTP/2 responses=%d/3", h2)

	// A browser with an obsolete local destination must fail closed, even
	// if the certificate presented by a CDN would cover the other domain.
	short, stop := context.WithTimeout(ctx, 5*time.Second)
	defer stop()
	rawAddr := hostfile.RelayAddr("raw.githubusercontent.com")
	if !rawAddr.IsLoopback() {
		t.Fatal("invalid local target")
	}
	socket, err := (&net.Dialer{}).DialContext(short, "tcp4", rawAddr.String()+":443")
	if err != nil {
		t.Fatal("missing Raw listener during SNI mismatch check")
	}
	defer socket.Close()
	conn := tls.Client(socket, &tls.Config{ServerName: "github.com", MinVersion: tls.VersionTLS12})
	if err := conn.HandshakeContext(short); err == nil || short.Err() != nil {
		t.Fatal("cross-domain TLS was not promptly rejected")
	}
	t.Log("PASS mismatched github.com SNI rejected on the Raw loopback")
}

func TestRunnerAdaptive(t *testing.T) {
	if !edgeprobe.HostedRunner() {
		t.Fatal("only runs on the designated hosted Windows push verification branch")
	}
	for i, name := range hostfile.AllHosts() {
		want := netip.AddrFrom4([4]byte{127, 0, 73, byte(i + 1)})
		if hostfile.RelayAddr(name) != want {
			t.Fatal("relay address allocation changed")
		}
	}
	if hostfile.RelayIP != "127.0.73.1" {
		t.Fatal("unexpected loopback target")
	}
	edge := edgeOnRunner(t)
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Minute)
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
	go func() {
		select {
		case <-lost:
			cancel()
		case <-ctx.Done():
		}
	}()
	s := &runnerSession{t: t, ctx: ctx, before: before, lost: lost,
		states: make(chan pinview.State, 1), actions: make(chan string, 4), done: make(chan struct{})}
	var monitorErr error
	go func() {
		defer close(s.done)
		monitorErr = pin.RunDesktop(ctx, s.states, s.actions, edgeprobe.ProbeHosted, false)
	}()
	defer func() {
		cancel()
		<-s.done
		if monitorErr != nil {
			t.Error("monitor returned an error")
		}
		if snap, _, e := diaglog.ReadSnapshot(); e == nil && snap != "" {
			t.Error("active monitoring snapshot retained after exit")
		} else {
			t.Log("PASS active monitoring snapshot invalidated on exit")
		}
		if runnerHash(t) != before {
			t.Error("monitor did not restore hosts before guard")
		}
		select {
		case <-lost:
			t.Error("restore guard exited prematurely")
		default:
		}
	}()
	s.awaitReady()
	runnerDistinctHTTPS(t, ctx)
	s.clients()
	runnerEdge(t, ctx, edge)
	t.Run("DesktopDiagnostics", func(t *testing.T) { runnerDiagnostics(t, ctx) })
	if missing := runnerMissingEntry(t); missing != "" {
		t.Fatalf("lost loopback mapping during ordinary client checks for %s", missing)
	}
	s.pause()
	s.actions <- "resume"
	s.awaitReady()
	t.Log("PASS relay mappings and real Edge verification on resume")
	// Cancel with a live relay so both pause and exit must restore the file.
}

// Embedded from dist/v0.6.1/SHA256SUMS.txt and git show v0.6.1:README.md.
// Never trust a downloaded manifest to verify the download it came with.
const (
	runnerAsset      = "Github-Accelarator-v0.6.1-windows-amd64.zip"
	runnerZIPHash    = "241b4f13e13399dfefd00fab5d7931229c91d0e907a5e3b9662138cfcde59067"
	runnerREADMEHash = "f9bd303662a62e6ca1e18945317bed48fd2a24fef6726a65ceba4f753144c6f9"
)

// Count transport requests by known hostname only. This distinguishes genuine
// API-first success from a silent fallback to the web origin. No request,
// response or redirect data is ever written to the test log.
func runnerAPIRelease(t *testing.T, parent context.Context, router *route.Manager) {
	t.Helper()
	ctx, cancel := context.WithTimeout(parent, 100*time.Second)
	defer cancel()
	var web, api, cdn atomic.Int32
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{GetConn: func(target string) {
		host, _, _ := net.SplitHostPort(target)
		switch host {
		case "github.com":
			web.Add(1)
		case "api.github.com":
			api.Add(1)
		case "release-assets.githubusercontent.com":
			cdn.Add(1)
		}
	}})
	client := release.APIClient(router)
	defer client.CloseIdleConnections()
	out := filepath.Join(t.TempDir(), "v061.zip")
	if err := save.Download(ctx, client, runnerRepo+"/releases/download/v0.6.1/"+runnerAsset, out, 4, io.Discard); err != nil {
		t.Fatal("API-first release download failed")
	}
	zip, err := os.Open(out)
	if err != nil {
		t.Fatal("downloaded archive missing")
	}
	defer zip.Close()
	h := sha256.New()
	if _, err = io.Copy(h, zip); err != nil || fmt.Sprintf("%x", h.Sum(nil)) != runnerZIPHash {
		t.Fatal("API-first v0.6.1 ZIP SHA-256 mismatch")
	}
	if api.Load() < 2 || cdn.Load() < 1 || web.Load() != 0 {
		t.Fatalf("expected API only with CDN redirect, got api=%d cdn=%d web=%d", api.Load(), cdn.Load(), web.Load())
	}
	t.Log("PASS API-first complete v0.6.1 Windows ZIP SHA-256, no web fallback")
}

// Confirm the user can paste a Raw link without dialing the Raw CDN, even
// with an active relay. Only the local Git tag supplies the trusted digest.
func runnerAPIFile(t *testing.T, parent context.Context, router *route.Manager) {
	t.Helper()
	ctx, cancel := context.WithTimeout(parent, 80*time.Second)
	defer cancel()
	var api, other, relay atomic.Int32
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{GotConn: func(info httptrace.GotConnInfo) {
		if info.Conn.RemoteAddr().String() == hostfile.RelayAddr("api.github.com").String()+":443" {
			relay.Add(1)
		}
	}, GetConn: func(target string) {
		if target == "api.github.com:443" {
			api.Add(1)
		} else {
			other.Add(1)
		}
	}})
	link := runnerRaw
	name, err := release.FileName(link)
	if err != nil || name != "README.md" {
		t.Fatal("unexpected Raw suggested file name")
	}
	path := filepath.Join(t.TempDir(), name)
	if err := release.File(ctx, router, link, path, io.Discard); err != nil {
		t.Fatal("API contents download of tagged README failed")
	}
	data, err := os.ReadFile(path)
	if err != nil || fmt.Sprintf("%x", sha256.Sum256(data)) != runnerREADMEHash {
		t.Fatal("API file checksum mismatch")
	}
	if api.Load() < 2 || other.Load() != 0 || relay.Load() < 2 {
		t.Fatal("Raw link did not use only GitHub API endpoints")
	}
	t.Log("PASS v0.6.1 README SHA-256 through the managed API relay only, no Raw or web connection")
}

// Stream one regular repository README to SHA-256. Never materialize any
// member path or execute archive content. A bounded full drain checks gzip CRC.
func runnerSource(t *testing.T, parent context.Context, router *route.Manager) {
	t.Helper()
	ctx, cancel := context.WithTimeout(parent, 100*time.Second)
	defer cancel()
	tarball := filepath.Join(t.TempDir(), "source-v061.tar.gz")
	if err := release.Source(ctx, router, runnerRepo+"/releases/tag/v0.6.1", tarball, io.Discard); err != nil {
		t.Fatal("tagged source download failed")
	}
	f, err := os.Open(tarball)
	if err != nil {
		t.Fatal("source archive missing")
	}
	defer f.Close()
	z, err := gzip.NewReader(f)
	if err != nil {
		t.Fatal("invalid gzip header")
	}
	defer z.Close()
	bounded := &io.LimitedReader{R: z, N: 128 << 20}
	archive := tar.NewReader(bounded)
	readme := false
	for {
		hdr, err := archive.Next()
		if err == io.EOF {
			break
		}
		if err != nil {
			t.Fatal("invalid source tar stream")
		}
		root, name, ok := strings.Cut(hdr.Name, "/")
		if !ok || root == "" || name != "README.md" {
			continue
		}
		if readme || hdr.Typeflag != tar.TypeReg || hdr.Size < 1 || hdr.Size > 256<<10 {
			t.Fatal("invalid root README member")
		}
		h := sha256.New()
		if n, err := io.Copy(h, archive); err != nil || n != hdr.Size || fmt.Sprintf("%x", h.Sum(nil)) != runnerREADMEHash {
			t.Fatal("tagged README does not match the v0.6.1 Git tree")
		}
		readme = true
	}
	if _, err := io.Copy(io.Discard, bounded); err != nil || bounded.N <= 0 || !readme {
		t.Fatal("incomplete source archive or missing README")
	}
	t.Log("PASS API tagged source v0.6.1 gzip integrity and root README SHA-256 without extraction")
}

// Run the real command parser in a child of this guarded runner. Inspect
// only in-memory JSON and fixed boolean outcomes. No raw diagnostics leave it.
func runnerDiagnostics(t *testing.T, ctx context.Context) {
	t.Helper()
	deadline := time.Now().Add(25 * time.Second)
	for {
		snap, at, err := diaglog.ReadSnapshot()
		if err == nil && !at.IsZero() && time.Since(at) < 30*time.Second && strings.Contains(snap, "\r\ngithub.com  hosts="+hostfile.RelayIP+"  ") {
			if runnerSensitive(snap) {
				t.Fatal("sensitive fields found in diagnostics snapshot")
			}
			break
		}
		if time.Now().After(deadline) || ctx.Err() != nil {
			t.Fatal("no fresh Windows recorder snapshot while active")
		}
		time.Sleep(500 * time.Millisecond)
	}
	t.Log("PASS Windows recorder snapshot readable during relay operation")
	exe, err := os.Executable()
	if err != nil {
		t.Fatal("missing diagnostic executable")
	}
	summary := string(runnerClient(t, ctx, "ga diag --summary", exe, "diag", "--summary"))
	if runnerSensitive(summary) || strings.Count(summary, "  hosts=") != len(hostfile.Hosts()) || strings.Contains(summary, "github.com 直连候选（") {
		t.Fatal("quick summary was unsafe or included the wrong set of paths")
	}
	for _, name := range hostfile.Hosts() {
		if !strings.Contains(summary, "\n"+name+"  hosts=") {
			t.Fatal("quick summary missing a primary domain")
		}
	}
	t.Log("PASS ga diag --summary returned the seven primary paths without the full candidate table")
	tail := string(runnerClient(t, ctx, "ga logs --tail 10", exe, "logs", "--tail", "10"))
	lines := strings.Split(strings.TrimSpace(tail), "\n")
	if runnerSensitive(tail) || len(lines) > 10 {
		t.Fatal("event tail was unsafe or exceeded the requested bound")
	}
	var previous time.Time
	for _, line := range lines {
		stamp, body, found := strings.Cut(line, " ")
		at, err := time.Parse("2006-01-02T15:04:05.000Z", stamp)
		if !found || strings.TrimSpace(body) == "" || err != nil || at.Before(previous) {
			t.Fatal("event tail missing, invalid or out of order")
		}
		previous = at
	}
	t.Log("PASS ga logs --tail 10 returned bounded chronological events")
	out := runnerClient(t, ctx, "ga diag", exe, "diag", "--json")
	var report diagReport
	if runnerSensitive(string(out)) || json.Unmarshal(out, &report) != nil || report.Version != version || report.Mode != "direct" || report.RouteChanged || !report.Fresh || len(report.Candidates) == 0 || len(report.Paths) != len(hostfile.AllHosts()) {
		t.Fatal("diagnostic command returned invalid JSON, missing data or stale snapshot")
	}
	for _, p := range report.Paths {
		if p.Host != "github.com" {
			continue
		}
		if p.Managed != hostfile.RelayIP || len(p.System) != 1 || p.System[0] != hostfile.RelayIP || p.Relay == nil || p.Relay.Code != 200 || p.Relay.Bytes < 64<<10 {
			t.Fatal("diagnostics did not verify the active system route and repository body")
		}
		// The program intentionally omits snapshot counts across changes.
		if !report.HostsChanged && (p.SnapshotPeers == nil || *p.SnapshotPeers < 1) {
			t.Fatal("snapshot did not identify the active upstream")
		}
		t.Logf("PASS ga diag JSON, direct candidates=%d, managed domains inspected=%d, repository relay HTTP 200 and body", len(report.Candidates), len(report.Paths))
		return
	}
	t.Fatal("no main repository domain in diagnostics")
}

func runnerSensitive(text string) bool {
	text = strings.ToLower(text)
	for _, mark := range []string{"://", "sig=", "signature=", "authorization:", "bearer ", "token=", "cookie:", "github_pat_", "ghp_"} {
		if strings.Contains(text, mark) {
			return true
		}
	}
	return false
}
