//go:build go1.24 && (windows || unix)

// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"net/netip"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

var webSeedDate = time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC)

func writeWebFile(t *testing.T, dir string, data string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, webFile), []byte(data), 0600); err != nil {
		t.Fatal(err)
	}
}

func TestWebSeedsBoundedLiteralsAndOrder(t *testing.T) {
	dir := t.TempDir()
	writeWebFile(t, dir, strings.Join([]string{
		"\ufeff20.6.7.17  ", "20.6.7.17", "# comment", "", "https://github.com/", "github.com",
		"127.0.0.73", "10.1.2.3", "198.18.0.1", "46.82.174.68", "159.106.121.75", "8.8.8.8",
		"140.82.112.0/20", "140.82.114.3:443", "::ffff:140.82.114.3", "2606:50c0:8000::154%eth0",
		"20.205.243.165", "20.205.243.166", "2606:50c0:8000::154", "2606:50c0:8000:0:0:0:0:154",
		"185.199.110.133", "185.199.109.215", "2606:50c0:8003::215",
		"2606:50c0:8000::155", "2606:50c0:8000:0:0:0:0:155",
	}, "\r\n"))
	observed := WebAlternatives(webSeedDate)
	got := webSeedsAt(dir, webSeedDate)
	want := []Candidate{
		{netip.MustParseAddr("20.6.7.17"), "自定义"},
		{netip.MustParseAddr("20.205.243.166"), "自定义"},
		{netip.MustParseAddr("2606:50c0:8000::155"), "自定义"},
	}
	for _, c := range observed {
		if c.IP != want[0].IP {
			want = append(want, c)
		}
	}
	if !slices.Equal(got, want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}
	for _, at := range []time.Time{webSeedDate.AddDate(0, 0, -2), time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)} {
		if got := webSeedsAt(dir, at); len(got) != 0 {
			t.Fatalf("used outside the checked snapshot lifetime: %v", got)
		}
	}
}

func TestWebSeedsLimit(t *testing.T) {
	dir := t.TempDir()
	observed := WebAlternatives(webSeedDate)
	var lines []string
	for _, c := range observed {
		lines = append(lines, c.IP.String(), c.IP.String())
	}
	writeWebFile(t, dir, strings.Join(lines, "\n"))
	got := webSeedsAt(dir, webSeedDate)
	for i := range observed {
		if i < 8 {
			observed[i].Source = "自定义"
		}
	}
	if !slices.Equal(got, observed) {
		t.Fatalf("wrong custom quota or unexpected duplicates: %v", got)
	}
}

func TestWebSeedsFileValidation(t *testing.T) {
	const ip = "20.205.243.166\n"
	fallback := func(t *testing.T, dir string) {
		t.Helper()
		if got := webSeedsAt(dir, webSeedDate); !slices.Equal(got, WebAlternatives(webSeedDate)) {
			t.Errorf("unexpected candidates for absent or unsafe file: %+v", got)
		}
	}
	dir := t.TempDir()
	fallback(t, dir)
	data := ip + strings.Repeat(" ", 2048-len(ip))
	writeWebFile(t, dir, data)
	if got := webSeedsAt(dir, webSeedDate); len(got) == 0 || got[0].Source != "自定义" {
		t.Fatalf("ignored a valid 2 KiB file: %v", got)
	}
	writeWebFile(t, dir, data+" ")
	fallback(t, dir)
	dir = t.TempDir()
	if err := os.Mkdir(filepath.Join(dir, webFile), 0700); err != nil {
		t.Fatal(err)
	}
	fallback(t, dir)
	for name, link := range map[string]func(string, string) error{"symlink": os.Symlink, "hardlink": os.Link} {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			target := filepath.Join(dir, "other.txt")
			if err := os.WriteFile(target, []byte(ip), 0600); err != nil {
				t.Fatal(err)
			}
			if err := link(target, filepath.Join(dir, webFile)); err != nil {
				t.Skipf("links unavailable: %v", err)
			}
			fallback(t, dir)
		})
	}
}
