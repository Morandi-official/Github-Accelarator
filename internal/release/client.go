// Package release confines accelerated transfers to GitHub release assets.
// Authentication, browser cookies and signed download URLs are never
// requested from the panel. Android can hand off an existing CDN ticket
// privately via the child process's stdin.
package release

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

const (
	GitHub  = "github.com"
	assets  = "release-assets.githubusercontent.com"
	MaxLink = 16 << 10
)

var (
	owner    = regexp.MustCompile("^[A-Za-z0-9][A-Za-z0-9-]{0,38}$")
	repo     = regexp.MustCompile("^[A-Za-z0-9_.-]{1,100}$")
	reserved = regexp.MustCompile(`(?i)^(con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])$`)
	ErrLink  = errors.New("请粘贴公开 GitHub Release 附件的 HTTPS 下载直链，去掉参数和锚点")
)

func parseURL(link string) (*url.URL, bool) {
	if len(link) > MaxLink || !utf8.ValidString(link) || strings.ContainsAny(link, "#\\\r\n\t") {
		return nil, false
	}
	u, err := url.Parse(link)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Opaque != "" || !utf8.ValidString(u.Path) || strings.Contains(strings.ToLower(u.EscapedPath()), "%2f") {
		return nil, false
	}
	for _, s := range strings.Split(strings.TrimPrefix(u.Path, "/"), "/") {
		if s == "" || s == "." || s == ".." || strings.ContainsAny(s, "\\%?#") || strings.IndexFunc(s, func(r rune) bool { return !unicode.IsPrint(r) }) >= 0 {
			return nil, false
		}
	}
	return u, true
}

// Public accepts only the two canonical forms for a GitHub attachment.
// Encoded separators, hidden files, device names and NTFS streams are invalid.
func Public(link string) (name string, err error) {
	u, ok := parseURL(link)
	if !ok || len(link) > 4096 || !strings.EqualFold(u.Host, GitHub) || u.RawQuery != "" || u.ForceQuery {
		return "", ErrLink
	}
	p := strings.Split(strings.TrimPrefix(u.Path, "/"), "/")
	if len(p) != 6 || !owner.MatchString(p[0]) || !repo.MatchString(p[1]) || p[2] != "releases" || !(p[3] == "download" || p[3] == "latest" && p[4] == "download") {
		return "", ErrLink
	}
	for _, part := range p[4:] {
		if len(part) > 240 || strings.TrimSpace(part) != part || strings.HasSuffix(part, ".") || strings.ContainsAny(part, ":*\"<>|") {
			return "", ErrLink
		}
	}
	name = p[5]
	stem, _, _ := strings.Cut(name, ".")
	if strings.HasPrefix(name, ".") || reserved.MatchString(strings.TrimSpace(stem)) {
		return "", ErrLink
	}
	return name, nil
}

func valid(link string) bool {
	if _, err := Public(link); err == nil {
		return true
	}
	u, ok := parseURL(link)
	return ok && strings.EqualFold(u.Host, assets) && strings.HasPrefix(u.Path, "/github-production-release-asset/") && u.Query().Get("sig") != ""
}

// No token is ever sent to another origin, even via a Referer header. The
// downloader sends GETs only, with no redirect back to a user-supplied URL.
type restricted struct{ *http.Transport }

func (t restricted) RoundTrip(req *http.Request) (*http.Response, error) {
	if req.Method != http.MethodGet || !valid(req.URL.String()) || req.Host != "" && !strings.EqualFold(req.Host, req.URL.Host) {
		return nil, ErrLink
	}
	clean := req.Clone(req.Context())
	clean.Header = make(http.Header)
	for _, key := range []string{"Range", "If-Match", "If-Range", "Accept", "Cache-Control"} {
		if val := req.Header.Get(key); val != "" {
			clean.Header.Set(key, val)
		}
	}
	clean.Header.Set("Accept-Encoding", "identity")
	clean.Header.Set("User-Agent", "Github-Accelarator")
	return t.Transport.RoundTrip(clean)
}

func Client(router *route.Manager) *http.Client {
	// Distinct TCP connections let different workers learn different CDN
	// paths. Reuse each established connection between chunks.
	tr := &http.Transport{
		DisableCompression: true, ForceAttemptHTTP2: false,
		MaxIdleConns: 8, MaxIdleConnsPerHost: 6, MaxConnsPerHost: 6, IdleConnTimeout: 35 * time.Second,
		MaxResponseHeaderBytes: 64 << 10, TLSHandshakeTimeout: 12 * time.Second, ResponseHeaderTimeout: 20 * time.Second,
		TLSClientConfig: &tls.Config{MinVersion: tls.VersionTLS12},
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			host = strings.ToLower(host)
			if err != nil || port != "443" || (host != GitHub && host != assets) {
				return nil, ErrLink
			}
			return router.Dial(route.WithBulk(ctx), host)
		},
	}
	return &http.Client{Transport: restricted{tr}, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) > 4 || !valid(req.URL.String()) {
			return ErrLink
		}
		if len(via) > 0 && strings.EqualFold(via[len(via)-1].URL.Host, assets) && !strings.EqualFold(req.URL.Host, assets) {
			return ErrLink
		}
		req.Header.Del("Referer")
		return nil
	}}
}
