package launch

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestBrowserProfileAndArguments(t *testing.T) {
	base := t.TempDir()
	config := filepath.Join(base, "配置 目录")
	exe := filepath.Join(base, "Program Files", "chrome.exe")
	const origin = "http://127.0.0.1:17891/"
	cmd, err := browserCommand(origin+"proxy.pac", exe, config, origin)
	if err != nil {
		t.Fatal(err)
	}
	profile := filepath.Join(config, "Github-Accelarator", "browser", "chrome.exe-17891")
	if info, err := os.Stat(profile); err != nil || !info.IsDir() {
		t.Fatalf("missing independent profile %q", profile)
	}
	for _, arg := range []string{exe, "--user-data-dir=" + profile, "--proxy-pac-url=" + origin + "proxy.pac", "--no-first-run", origin} {
		if !slices.Contains(cmd.Args, arg) {
			t.Errorf("%q missing in %q", arg, cmd.Args)
		}
	}
	next, err := browserCommand("http://127.0.0.1:17892/proxy.pac", exe, config, "")
	if err != nil || slices.Contains(next.Args, "--user-data-dir="+profile) || !slices.Contains(next.Args, "https://github.com/") {
		t.Fatalf("second port should have its own profile and open GitHub by default: %v %v", next, err)
	}
	for _, start := range []string{"--disable-web-security", "http://127.0.0.1:8080/", "https://example.org/"} {
		if _, err := browserCommand(origin+"proxy.pac", exe, config, start); err == nil {
			t.Errorf("unexpected start URL accepted: %q", start)
		}
	}
	if _, err := browserCommand("http://example.org/proxy.pac", exe, config, ""); err == nil {
		t.Error("accepted remote PAC")
	}
}

func TestGitNoProxy(t *testing.T) {
	hosts := []string{"github.com", "raw.githubusercontent.com"}
	got, err := gitNoProxy("localhost,127.0.0.1,.GitHub.com,github.com.evil, *.github.com,raw.githubusercontent.com:443,10.0.0.0/8", hosts)
	if err != nil || got != "localhost,127.0.0.1,github.com.evil,10.0.0.0/8" {
		t.Fatalf("NO_PROXY = %q: %v", got, err)
	}
	for _, pattern := range []string{"*", "localhost,.com"} {
		if _, err := gitNoProxy(pattern, hosts); err == nil {
			t.Errorf("expected conflict with %q", pattern)
		}
	}
}

func isolatedGit(t *testing.T) {
	t.Helper()
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git unavailable")
	}
	t.Setenv("GIT_CONFIG_NOSYSTEM", "1")
	t.Setenv("GIT_CONFIG_GLOBAL", os.DevNull)
	t.Setenv("GIT_CONFIG_COUNT", "0")
	t.Setenv("GIT_CONFIG_PARAMETERS", "")
	t.Setenv("NO_PROXY", "localhost,github.com")
	t.Setenv("no_proxy", "localhost,github.com")
}

func TestGitURLScope(t *testing.T) {
	isolatedGit(t)
	const proxy = "http://127.0.0.1:17891"
	const other = "http://127.0.0.1:7890"
	for target, want := range map[string]string{
		"https://github.com/a/b.git":            proxy,
		"https://user@github.com:443/a/b":       proxy,
		"https://raw.githubusercontent.com/a/b": proxy,
		"http://github.com/a/b":                 other,
		"https://github.com:444/":               other,
		"https://github.com.example.org/":       other,
		"https://other.github.com/":             other,
	} {
		cmd, err := gitCommand(context.Background(), proxy, []string{"github.com", "raw.githubusercontent.com"},
			[]string{"-c", "http.proxy=" + other, "config", "--get-urlmatch", "http.proxy", target})
		if err != nil {
			t.Fatal(err)
		}
		cmd.Dir = t.TempDir()
		out, err := cmd.CombinedOutput()
		if err != nil || strings.TrimSpace(string(out)) != want {
			t.Errorf("%s matched %q, want %q: %v", target, out, want, err)
		}
	}
}

func TestGitConnect(t *testing.T) {
	isolatedGit(t)
	requests := make(chan string, 1)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case requests <- r.Method + " " + r.Host:
		default:
		}
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer srv.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	// Use localhost as the test target. Even a regression cannot reach GitHub.
	cmd, err := gitCommand(ctx, srv.URL, []string{"localhost"}, []string{"ls-remote", "https://localhost/example.git"})
	if err != nil {
		t.Fatal(err)
	}
	cmd.Dir = t.TempDir()
	out, err := cmd.CombinedOutput()
	if err == nil {
		t.Fatal("unexpected success after synthetic proxy failure")
	}
	select {
	case got := <-requests:
		if got != "CONNECT localhost:443" {
			t.Fatalf("unexpected request %q", got)
		}
	default:
		t.Fatalf("Git did not use the loopback proxy: %s", out)
	}
	if os.Getenv("NO_PROXY") != "localhost,github.com" || os.Getenv("no_proxy") != "localhost,github.com" {
		t.Fatal("parent environment changed")
	}
}

func TestBrowserAutoPreservesSystemProxy(t *testing.T) {
	dir := t.TempDir()
	cmd, err := browserCommand("http://127.0.0.1:17891/proxy.pac", "chrome.exe", dir, "", "github.com", "api.github.com")
	if err != nil {
		t.Fatal(err)
	}
	want := "--host-resolver-rules=MAP github.com:443 127.0.0.1:17891, MAP api.github.com:443 127.0.0.1:17891"
	if !slices.Contains(cmd.Args, want) {
		t.Fatal(cmd.Args)
	}
	for _, arg := range cmd.Args {
		if strings.HasPrefix(arg, "--proxy-") || strings.HasPrefix(arg, "--no-proxy") {
			t.Errorf("unexpected proxy override %s", arg)
		}
		if strings.HasPrefix(arg, "--user-data-dir") && !strings.HasSuffix(arg, "-auto") {
			t.Error("profile shared with legacy PAC")
		}
	}
}
