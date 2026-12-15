// Package hostfile owns a single, integrity-checked section of Windows hosts.
// Its only exported writer uses the operating system's fixed hosts path.
package hostfile

import (
	"bytes"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/netip"
	"slices"
	"strings"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// Hosts lists the exact names that can be pinned. No wildcard or user
// input can broaden the set, including on restoration of an older block.
func Hosts() []string {
	return []string{
		"github.com", "api.github.com", "raw.githubusercontent.com",
		"release-assets.githubusercontent.com", "github.githubassets.com",
		"codeload.github.com", "avatars.githubusercontent.com",
	}
}

const (
	// RelayIP is reserved for the temporary github.com TLS relay. No
	// other hostname may use it, even when parsing a saved section.
	RelayIP = "127.0.0.73"

	begin    = "# BEGIN Github-Accelarator"
	end      = "# END Github-Accelarator"
	maxBytes = 16 << 20
)

var (
	errMarker = errors.New("hosts 中的 Github-Accelarator 标记或内容已被修改，请先检查该段，原文件未改动")
	errFormat = errors.New("hosts 编码不支持，请先检查文件是否为普通文本")
	errLarge  = errors.New("hosts 超过 16 MiB，请检查文件大小")
)

// A missing hosts file and a zero-byte file have different restoration rules.
type image struct {
	data   []byte
	exists bool
}

func valid(host string, addr netip.Addr) bool {
	if host == "github.com" && addr == netip.MustParseAddr(RelayIP) {
		return true
	}
	return slices.Contains(Hosts(), host) && resolve.Public(addr) && !addr.Is4In6()
}

// The digest catches accidental edits within the section. It is not an
// authorization mechanism: also enforce exact row syntax and pin scope.
func block(mode string, rows []string) string {
	hash := sha256.Sum256([]byte(mode + "\n" + strings.Join(rows, "\n")))
	return fmt.Sprintf("%s v1 %s %x\r\n%s\r\n%s\r\n", begin, mode, hash, strings.Join(rows, "\r\n"), end)
}

func inspect(src []byte) (string, error) {
	// Accept CRLF or LF so normalizing the file in an editor does not prevent
	// cleanup. Nothing outside this section is transcoded, trimmed or sorted.
	if len(src) > 2048 {
		return "", errMarker
	}
	normal := strings.ReplaceAll(string(src), "\r\n", "\n")
	lines := strings.Split(strings.TrimSuffix(normal, "\n"), "\n")
	if len(lines) < 3 || len(lines) > len(Hosts())+2 {
		return "", errMarker
	}
	header := strings.Split(strings.TrimPrefix(lines[0], begin+" v1 "), " ")
	if len(header) != 2 {
		return "", errMarker
	}
	mode := header[0]
	if mode != "created" && mode != "padded" && mode != "plain" {
		return "", errMarker
	}
	rows := lines[1 : len(lines)-1]
	seen := make(map[string]bool)
	for _, row := range rows {
		ip, name, _ := strings.Cut(row, "\t")
		addr, err := netip.ParseAddr(ip)
		if err != nil || !valid(name, addr) || addr.String() != ip || seen[name] {
			return "", errMarker
		}
		seen[name] = true
	}
	expected := strings.ReplaceAll(block(mode, rows), "\r\n", "\n")
	if strings.TrimSuffix(normal, "\n") != strings.TrimSuffix(expected, "\n") {
		return "", errMarker
	}
	return mode, nil
}

// Remove only a complete section that this version could have produced.
// Refuse duplicates, hand-edited rows, nested blocks and incomplete markers.
func strip(old image) (image, error) {
	src := old.data
	first, last := bytes.Index(src, []byte(begin)), bytes.Index(src, []byte(end))
	if first < 0 && last < 0 {
		return old, nil
	}
	if first < 0 || last <= first || (first > 0 && src[first-1] != '\n') || src[last-1] != '\n' ||
		bytes.Count(src, []byte(begin)) != 1 || bytes.Count(src, []byte(end)) != 1 {
		return old, errMarker
	}
	after := last + len(end)
	switch {
	case after == len(src):
	case bytes.HasPrefix(src[after:], []byte("\r\n")):
		after += 2
	case src[after] == '\n':
		after++
	default:
		return old, errMarker
	}
	mode, err := inspect(src[first:after])
	if err != nil {
		return old, err
	}
	// The extra separator originally made our first row a complete new line.
	// If another app appended data, keep that separator between user lines.
	prefix := src[:first]
	if mode == "padded" && after == len(src) {
		prefix = bytes.TrimSuffix(bytes.TrimSuffix(prefix, []byte("\n")), []byte("\r"))
	}
	plain := append(bytes.Clone(prefix), src[after:]...)
	return image{data: plain, exists: mode != "created" || len(plain) != 0}, nil
}

// Detect aliases, mixed case and absolute names already managed by the
// user. Leave all such rows untouched and suppress our conflicting rows.
func existing(src []byte) map[string]bool {
	out := make(map[string]bool)
	src = bytes.TrimPrefix(src, []byte("\xef\xbb\xbf"))
	for len(src) > 0 {
		i := bytes.IndexAny(src, "\r\n")
		var line []byte
		if i < 0 {
			line, src = src, nil
		} else {
			line, src = src[:i], src[i+1:]
		}
		line, _, _ = bytes.Cut(line, []byte("#"))
		fields := bytes.Fields(line)
		for i := 1; i < len(fields); i++ {
			if len(fields[i]) > 64 {
				continue
			}
			name := strings.TrimSuffix(strings.ToLower(string(fields[i])), ".")
			if slices.Contains(Hosts(), name) {
				out[name] = true
			}
		}
	}
	return out
}

func render(old image, pins map[string]netip.Addr) (image, []string, error) {
	for name, ip := range pins {
		if !valid(name, ip) {
			return image{}, nil, errors.New("拒绝写入未经允许的 GitHub 域名或 IP 组合")
		}
	}
	if len(old.data) > maxBytes {
		return image{}, nil, errLarge
	}
	base, err := strip(old)
	if err != nil {
		return image{}, nil, err
	}
	if len(pins) == 0 {
		return base, nil, nil
	}
	if bytes.ContainsAny(base.data, "\x00\x1a") || bytes.HasPrefix(base.data, []byte("\xff\xfe")) || bytes.HasPrefix(base.data, []byte("\xfe\xff")) {
		return image{}, nil, errFormat
	}
	user := existing(base.data)
	var rows, skipped []string
	for _, name := range Hosts() {
		if ip, ok := pins[name]; ok {
			if user[name] {
				skipped = append(skipped, name)
				continue
			}
			rows = append(rows, ip.String()+"\t"+name)
		}
	}
	if len(rows) == 0 {
		return base, skipped, nil
	}
	plain := bytes.Clone(base.data)
	mode := "plain"
	if !base.exists {
		mode = "created"
	} else if len(plain) > 0 && plain[len(plain)-1] != '\n' {
		mode = "padded"
		plain = append(plain, '\r', '\n')
	}
	next := append(plain, block(mode, rows)...)
	if len(next) > maxBytes {
		return image{}, nil, errLarge
	}
	return image{data: next, exists: true}, skipped, nil
}
