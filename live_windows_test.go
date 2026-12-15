//go:build windows && pinrunner

package main

import (
	"context"
	"crypto/sha256"
	"github.com/Morandi-official/Github-Accelarator/internal/pin"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestMain(m *testing.M) {
	if len(os.Args) == 2 && os.Args[1] == "pin-guard" {
		main()
		return
	}
	os.Exit(m.Run())
}

// Explicitly enabled only on the disposable, permission-restricted verification VM.
func TestRunnerPins(t *testing.T) {
	if os.Getenv("GITHUB_REPOSITORY") != "Morandi-official/Github-Accelarator" || os.Getenv("RUNNER_ENVIRONMENT") != "github-hosted" || os.Getenv("GITHUB_ACTIONS") != "true" || os.Getenv("GITHUB_REF") != "refs/heads/verify/v040" {
		t.Skip()
	}
	path := filepath.Join(os.Getenv("windir"), "System32", "drivers", "etc", "hosts")
	hash := func() [32]byte {
		b, e := os.ReadFile(path)
		if e != nil {
			t.Fatal(e)
		}
		return sha256.Sum256(b)
	}
	before := hash()
	ctx, cancel := context.WithTimeout(context.Background(), 155*time.Second)
	defer cancel()
	release, e := pinwin.Acquire()
	if e != nil {
		t.Fatal(e)
	}
	defer release()
	stop, lost, e := pinwin.Watch(ctx)
	if e != nil {
		t.Fatal(e)
	}
	defer func() {
		if err := stop(); err != nil {
			t.Error(err)
		}
		if hash() != before {
			t.Error("hosts not restored")
		} else {
			t.Log("PASS unchanged original hosts SHA-256 on exit")
		}
	}()
	done := make(chan error, 1)
	states := make(chan pinview.State, 1)
	actions := make(chan string, 3)
	go func() { done <- pin.Run(ctx, states, actions); close(done) }()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Error(err)
		}
	}()
	read := func() (s pinview.State) {
		select {
		case <-ctx.Done():
			t.Fatal(ctx.Err())
		case <-lost:
			t.Fatal("watchdog lost")
		case err := <-done:
			t.Fatal("unexpected end", err)
		case s = <-states:
		}
		return
	}
	s := read()
	for s.Busy {
		s = read()
	}
	t.Log(s.Title, s.Detail)
	passed := 0
	for _, r := range s.Rows {
		t.Log(r.Host, r.IP, r.Status, r.Delay, r.Speed)
		if r.Host == "github.com" || r.Host == "release-assets.githubusercontent.com" {
			if r.Status != "已锁定" {
				continue
			}
			for n := 0; n < 12; n++ {
				ips, _ := net.DefaultResolver.LookupHost(ctx, r.Host)
				match := false
				for _, i := range ips {
					if i == r.IP {
						match = true
					}
				}
				if match {
					passed++
					break
				}
				time.Sleep(time.Second / 2)
			}
		}
	}
	if passed != 2 {
		t.Fatal("expected both pins in system lookup", passed)
	}
	do := func(name string, args ...string) string {
		out, e := exec.CommandContext(ctx, name, args...).CombinedOutput()
		if e != nil {
			t.Fatalf("%s %s", name, e)
		}
		return string(out)
	}
	repo := "https://github.com/Morandi-official/Github-Accelarator"
	if !strings.Contains(do("git", "ls-remote", repo+".git", "HEAD"), "HEAD") {
		t.Fatal("git")
	}
	if !strings.Contains(do("curl.exe", "-fsS", "--max-time", "20", repo), "Morandi-official/Github-Accelarator") {
		t.Fatal("web")
	}
	if !strings.Contains(do("curl.exe", "-fsSL", "--max-time", "20", repo+"/releases/download/v0.3.1/SHA256SUMS.txt"), "0e4f9560f88dadbe2f9c0d3b9e56fa69c9b0d71f1870a3da202783e8532d4f85") {
		t.Fatal("release")
	}
	t.Log("PASS unmodified Git, repository page, verified Release over ordinary system resolution")
	actions <- "pause"
	for !read().Paused {
	}
	if hash() != before {
		t.Fatal("pause restore")
	}
	t.Log("PASS original hosts SHA-256 restored on pause")
	actions <- "resume"
	for {
		s = read()
		if !s.Paused && strings.Contains(s.Title, "已锁定") && hash() != before {
			break
		}
	}
	t.Log("PASS resume applied pins")
}
