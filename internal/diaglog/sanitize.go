// SPDX-License-Identifier: GPL-3.0-only
package diaglog

import (
	"net/netip"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

const redacted = "［已脱敏］"

// Defense in depth for controlled status strings. Drop the whole line on
// URL, path, secret, account, SID or control text; never try to edit a token
// in place. Preserve stage timings, GitHub peer IPs and our loopback mapping.
var sensitive = regexp.MustCompile(`(?i)auth|bearer|cookie|password|passwd|secret|token|api[-_]?key|credential|username|ssid|mac[ =:]|[0-9a-f]{2}([-:][0-9a-f]{2}){5}|s-1-\d-|github_pat_|gh[pousr]_|sig(nature)?=|x-amz-|账号|口令|密码|凭据|用户名|[0-9a-z_+=-]{32,}`)

var rates = strings.NewReplacer("KiB/s", "", "MiB/s", "", "B/s", "")

func safeLine(s string) string {
	if len(s) > maxEvent || !utf8.ValidString(s) || strings.IndexFunc(s, func(c rune) bool { return unicode.IsControl(c) || unicode.In(c, unicode.Cf, unicode.Zl, unicode.Zp) }) >= 0 {
		return redacted
	}
	check := rates.Replace(s)
	if strings.ContainsAny(check, "\\/?#@%") || sensitive.MatchString(s) {
		return redacted
	}
	for _, field := range strings.FieldsFunc(s, func(r rune) bool {
		return !(r >= '0' && r <= '9' || r >= 'a' && r <= 'f' || r >= 'A' && r <= 'F' || r == '.' || r == ':')
	}) {
		if !strings.ContainsAny(field, ".:") {
			continue
		}
		field = strings.Trim(field, ".")
		ip, err := netip.ParseAddr(field)
		if err != nil {
			if addr, e := netip.ParseAddrPort(field); e == nil {
				ip = addr.Addr()
			} else {
				continue
			}
		}
		if !resolve.Public(ip) && !hostfile.IsRelayAddr(ip) {
			return redacted
		}
	}
	return s
}

func sanitize(s string) string {
	lines := strings.Split(strings.ReplaceAll(s, "\r\n", "\n"), "\n")
	for i, line := range lines {
		lines[i] = safeLine(line)
	}
	return strings.Join(lines, "\r\n")
}
