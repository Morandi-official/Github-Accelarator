package edgeprobe

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"unicode/utf16"
)

func TestSessionIsEmptyAndCleansOnlyOwnFiles(t *testing.T) {
	root := t.TempDir()
	sibling := filepath.Join(root, "Github-Accelarator-Edge-existing")
	if err := os.WriteFile(sibling, []byte("existing"), 0600); err != nil {
		t.Fatal(err)
	}
	var created string
	got := withSession(root, func(dir string) string {
		created = dir
		list, err := os.ReadDir(dir)
		if err != nil || len(list) != 0 || filepath.Dir(dir) != root {
			t.Fatal("not an isolated directory")
		}
		if err := os.WriteFile(filepath.Join(dir, "private"), []byte("temporary"), 0600); err != nil {
			t.Fatal(err)
		}
		return cancelled
	})
	if got != cancelled || created == "" {
		t.Fatal("session did not run")
	}
	if _, err := os.Stat(created); !os.IsNotExist(err) {
		t.Fatal("profile survived")
	}
	if b, err := os.ReadFile(sibling); err != nil || string(b) != "existing" {
		t.Fatal("unrelated sibling changed")
	}
}

func TestSystemLaunchIsolation(t *testing.T) {
	t.Setenv("GITHUB_TOKEN", "must-not-inherit")
	t.Setenv("HTTPS_PROXY", "must-not-inherit")
	t.Setenv("SSLKEYLOGFILE", "must-not-inherit")
	t.Setenv("PATH", "must-not-inherit")
	env := string(utf16.Decode(environment(`C:\Windows\System32`, `C:\test 空间`)))
	if strings.Contains(env, "must-not-inherit") || !strings.HasSuffix(env, "\x00\x00") ||
		!strings.Contains(env, "SystemRoot=C:\\Windows\x00") || !strings.Contains(env, "LOCALAPPDATA=C:\\test 空间\x00") {
		t.Fatal("incorrect environment")
	}
	if installed("") != "" {
		t.Fatal("untrusted fallback")
	}
	job := newJob()
	if job == 0 {
		t.Fatal("could not create kill-on-close job")
	}
	syscall.CloseHandle(job)
}

// This test, compiled into the test binary only, is the sole caller that
// may skip the unelevated-token requirement on a disposable hosted runner.
// Never run it implicitly in ordinary Windows tests or on self-hosted agents.
func TestHostedEdge(t *testing.T) {
	if os.Getenv("GA_EDGE_CI") != "1" {
		t.Skip("opt-in hosted Windows runner test")
	}
	if os.Getenv("GITHUB_ACTIONS") != "true" || os.Getenv("RUNNER_OS") != "Windows" ||
		os.Getenv("RUNNER_ENVIRONMENT") != "github-hosted" || !strings.EqualFold(os.Getenv("GITHUB_REPOSITORY"), repository) {
		t.Fatal("hosted Windows repository runner required")
	}
	if installed(systemDirectory()) == "" {
		t.Fatal("system Edge installation unavailable")
	}
	if !ordinaryToken() && Check(context.Background()) != unknown {
		t.Fatal("elevated production launch allowed")
	}
	if status := probe(context.Background()); status != "" {
		t.Fatalf("public repository check: %s", status)
	}
}
