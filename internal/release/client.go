// Package release confines transfers to public GitHub assets and source archives.
// Authentication, browser cookies and signed download URLs are never
// requested from the panel. Android can hand off an existing CDN ticket
// privately via the child process's stdin.
package release

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/segments"
)

const (
	GitHub  = "github.com"
	apiHost = "api.github.com"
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

// ValidLink accepts a public Release attachment, never a signed CDN ticket.
func ValidLink(link string) bool {
	_, err := Public(link)
	return err == nil
}

func validTicket(link string) bool {
	u, ok := parseURL(link)
	return ok && strings.EqualFold(u.Host, assets) && strings.HasPrefix(u.Path, "/github-production-release-asset/") && u.Query().Get("sig") != ""
}

func valid(link string) bool { return ValidLink(link) || validTicket(link) }

// No token is ever sent to another origin, even via a Referer header. The
// downloader sends GETs only, with no redirect back to a user-supplied URL.
type restricted struct {
	http.RoundTripper
	preferAPI bool
}

func (t restricted) CloseIdleConnections() {
	if c, ok := t.RoundTripper.(interface{ CloseIdleConnections() }); ok {
		c.CloseIdleConnections()
	}
}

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
	if strings.EqualFold(clean.URL.Host, GitHub) {
		resp, err := t.download(clean)
		if errors.Is(err, errAPI) {
			return nil, segments.ErrTicket
		}
		return resp, err
	}
	resp, err := t.RoundTripper.RoundTrip(clean)
	if err == nil || clean.Context().Err() != nil {
		return resp, err
	}
	if errors.Is(err, route.ErrReleaseTCPTimeout) {
		return nil, segments.ErrAssetTimeout
	}
	return nil, segments.ErrAsset
}

func Client(router *route.Manager) *http.Client {
	return downloadClient(router, false)
}

// APIClient is for the public repository dialog. It can resolve the download
// without opening a connection to github.com, even for a pasted direct link.
func APIClient(router *route.Manager) *http.Client {
	// The signed attachment URL always lands on the asset host. Start its
	// DNS lookup and certificate checks while the API metadata requests run
	// so following the redirect does not wait for discovery serially.
	if router != nil {
		router.Prewarm(assets)
	}
	return downloadClient(router, true)
}

func downloadClient(router *route.Manager, preferAPI bool) *http.Client {
	// Distinct TCP connections let different workers learn different CDN
	// paths. Reuse each established connection between chunks.
	tr := &http.Transport{
		DisableCompression: true, ForceAttemptHTTP2: false,
		MaxIdleConns: 8, MaxIdleConnsPerHost: 6, MaxConnsPerHost: 6, IdleConnTimeout: 35 * time.Second,
		MaxResponseHeaderBytes: 64 << 10, ResponseHeaderTimeout: 20 * time.Second,
		DialTLSContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			host = strings.ToLower(host)
			if err != nil || port != "443" || (host != GitHub && host != assets && host != apiHost) {
				return nil, ErrLink
			}
			return route.DialHTTPS(route.WithBulk(ctx), host, router.Dial)
		},
	}
	return &http.Client{Transport: restricted{tr, preferAPI}, CheckRedirect: func(req *http.Request, via []*http.Request) error {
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

// warmAsset opens a connection to the asset host through tr and leaves it in
// the transport's idle pool. The signed redirect GET then reuses it instead
// of paying another TCP and TLS handshake. Failures are ignored because the
// download itself reports connection errors.
func warmAsset(ctx context.Context, tr http.RoundTripper) {
	warmURL(ctx, tr, "https://"+assets+"/")
}

func warmURL(ctx context.Context, tr http.RoundTripper, target string) {
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, target, nil)
	if err != nil || ctx.Err() != nil {
		return
	}
	req.Header.Set("Accept-Encoding", "identity")
	req.Header.Set("User-Agent", "Github-Accelarator")
	resp, err := tr.RoundTrip(req)
	if err != nil {
		return
	}
	io.Copy(io.Discard, resp.Body)
	resp.Body.Close()
}
