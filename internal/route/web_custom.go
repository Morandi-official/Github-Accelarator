//go:build go1.24 && (windows || unix)

// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"io"
	"net/netip"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

const (
	webFile        = "github-ips.txt"
	webFileLimit   = 2 << 10
	webCustomLimit = 8
)

// WebSeeds prioritizes individually supplied github.com IPs over the
// supplemental observations. Use the executable directory, never the current
// working directory, as the program may be running with elevated rights.
func WebSeeds(now time.Time) []Candidate {
	exe, err := os.Executable()
	if err != nil || !filepath.IsAbs(exe) {
		return WebAlternatives(now)
	}
	return webSeedsAt(filepath.Dir(exe), now)
}

func webSeedsAt(dir string, now time.Time) []Candidate {
	observed := WebAlternatives(now)
	if len(observed) == 0 {
		// The custom allowlist and the built-in observations expire together.
		return nil
	}
	data := readWebFile(dir)
	if len(data) == 0 {
		return observed
	}
	seen := make(map[netip.Addr]bool)
	var out []Candidate
	for _, line := range strings.Split(strings.TrimPrefix(string(data), "\ufeff"), "\n") {
		ip, err := netip.ParseAddr(strings.TrimSpace(line))
		if err != nil || ip.Is4In6() || !resolve.PublicForHost(directWeb, ip) || seen[ip] {
			continue
		}
		if !resolve.InWebSnapshot(ip, now) {
			continue
		}
		seen[ip] = true
		out = append(out, Candidate{IP: ip, Source: "自定义"})
		if len(out) == webCustomLimit {
			break
		}
	}
	for _, c := range observed {
		if !seen[c.IP] {
			out = append(out, c)
		}
	}
	return out
}

func readWebFile(dir string) []byte {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil
	}
	defer root.Close()
	before, err := root.Lstat(webFile)
	if err != nil || !before.Mode().IsRegular() || before.Size() <= 0 || before.Size() > webFileLimit {
		return nil
	}
	f, err := root.OpenFile(webFile, os.O_RDONLY|webReadFlags, 0)
	if err != nil {
		return nil
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() || !os.SameFile(before, info) || !webSingleLink(f, info) {
		return nil
	}
	data, err := io.ReadAll(io.LimitReader(f, webFileLimit+1))
	if err != nil || len(data) > webFileLimit || int64(len(data)) != before.Size() {
		return nil
	}
	return data
}
