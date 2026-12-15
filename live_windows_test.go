//go:build windows && pinrunner

// Disposable GitHub-hosted verification only. This file and its build tag
// are intentionally excluded from the product and ordinary test runs.
package main

import (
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
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pin"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
)

func runnerAllowed() bool {
	return os.Getenv("GITHUB_ACTIONS") == "true" &&
		os.Getenv("RUNNER_ENVIRONMENT") == "github-hosted" &&
		os.Getenv("RUNNER_OS") == "Windows" &&
		os.Getenv("GITHUB_REPOSITORY") == "Morandi-official/Github-Accelarator" &&
		os.Getenv("GITHUB_REF") == "refs/heads/verify/v041"
}

func TestMain(m *testing.M) {
	if len(os.Args) == 2 && os.Args[1] == "pin-guard" {
		if !runnerAllowed() {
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

func TestRunnerPins(t *testing.T) {
	if !runnerAllowed() {
		t.Skip("only runs on the designated hosted Windows verification branch")
	}
	edge := edgeOnRunner(t)
	path := filepath.Join(os.Getenv("windir"), "System32", "drivers", "etc", "hosts")
	hash := func() [32]byte {
		b, err := os.ReadFile(path)
		if err != nil {
			t.Fatal("cannot read hosts")
		}
		return sha256.Sum256(b)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 210*time.Second)
	defer cancel()
	release, err := pinwin.Acquire()
	if err != nil {
		t.Fatal("cannot acquire pin lock")
	}
	defer release()
	before := hash()
	stop, lost, err := pinwin.Watch(ctx)
	if err != nil {
		t.Fatal("cannot start restore guard")
	}
	defer func() {
		if err := stop(); err != nil {
			t.Error("restore guard failed")
		}
		if hash() != before {
			t.Error("hosts not restored")
		} else {
			t.Log("PASS original hosts SHA-256 restored on exit")
		}
	}()
	done := make(chan error, 1)
	states := make(chan pinview.State, 1)
	actions := make(chan string, 3)
	go func() { done <- pin.Run(ctx, states, actions); close(done) }()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Error("monitor returned an error")
		}
	}()
	read := func() pinview.State {
		select {
		case <-ctx.Done():
			t.Fatal("monitor verification timed out")
		case <-lost:
			t.Fatal("restore guard exited unexpectedly")
		case <-done:
			t.Fatal("monitor exited unexpectedly")
		case s := <-states:
			return s
		}
		return pinview.State{}
	}
	awaitPins := func(skip string) (string, string) {
		t.Helper()
		for {
			s := read()
			if s.Busy || s.Paused {
				continue
			}
			var web, asset pinview.Row
			for _, r := range s.Rows {
				switch r.Host {
				case "github.com":
					web = r
				case "release-assets.githubusercontent.com":
					asset = r
				}
			}
			if web.IP == skip || web.Status == "复核中" || web.Status == "优选中" || asset.Status == "优选中" ||
				asset.Status == "复核中" {
				continue
			}
			if web.Status != "已验证" || (asset.Status != "已锁定" && asset.Status != "已验证") {
				t.Fatalf("unexpected final verification statuses: site=%q release=%q", web.Status, asset.Status)
			}
			if hash() == before {
				t.Fatal("expected temporary hosts entries")
			}
			runnerLookup(t, ctx, web)
			runnerLookup(t, ctx, asset)
			return web.IP, asset.IP
		}
	}
	prev, oldAsset := awaitPins("")

	const repo = "https://github.com/Morandi-official/Github-Accelarator"
	head := runnerClient(t, ctx, "Git", "git.exe", "ls-remote", repo+".git", "HEAD")
	if !regexp.MustCompile(`(?m)^[0-9a-f]{40}\s+HEAD\s*$`).Match(head) {
		t.Fatal("git ls-remote did not return a HEAD commit")
	}
	t.Log("PASS ordinary git ls-remote HEAD")
	curl := filepath.Join(os.Getenv("SystemRoot"), "System32", "curl.exe")
	body := runnerClient(t, ctx, "repository page", curl, "-q", "-fsS", "--max-time", "20", repo)
	if !strings.Contains(string(body), "Morandi-official/Github-Accelarator") {
		t.Fatal("unexpected project page")
	}
	t.Log("PASS ordinary curl repository page")
	data := runnerClient(t, ctx, "Release ZIP", curl, "-q", "-fsSL", "--max-time", "25", "--max-filesize", "4000000",
		"--proto", "=https", "--proto-redir", "=https", repo+"/releases/download/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip")
	if fmt.Sprintf("%x", sha256.Sum256(data)) != "0e4f9560f88dadbe2f9c0d3b9e56fa69c9b0d71f1870a3da202783e8532d4f85" {
		t.Fatal("Release ZIP SHA-256 mismatch")
	}
	t.Log("PASS complete v0.3.1 Release ZIP verified by SHA-256")
	runnerEdge(t, ctx, edge)
	actions <- "switch"
	next, newAsset := awaitPins(prev)
	if prev == next || newAsset != oldAsset {
		t.Fatalf("switch did not change only website")
	}
	t.Log("PASS manual web IP replacement preserved Release IP")
	runnerEdge(t, ctx, edge)

	actions <- "pause"
	for !read().Paused {
	}
	if hash() != before {
		t.Fatal("pause did not restore hosts")
	}
	t.Log("PASS original hosts SHA-256 restored on pause")
	actions <- "resume"
	awaitPins("")
	t.Log("PASS new pins applied and verified on resume")
}
