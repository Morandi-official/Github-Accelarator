// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"bufio"
	"context"
	"errors"
	"io"
	"mime"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/save"
)

const sourceHost = "codeload.github.com"

var (
	errSourceLink     = errors.New("请使用公开仓库首页或指定版本的 /releases/tag/ 链接下载源码")
	errSourceRedirect = errors.New("无法确认 GitHub 源码地址对应此仓库和版本，已停止下载")
	errSourceArchive  = errors.New("源码服务未返回有效的 gzip 压缩包，已停止保存")
)

func sourceProject(link string) (project, error) {
	q, ok := parseProject(link)
	if !ok {
		return project{}, errSourceLink
	}
	// Do not silently download the default branch for a 'latest' release.
	u, _ := url.Parse(link)
	if q.tag == "" && strings.Count(strings.Trim(u.Path, "/"), "/") != 1 {
		return project{}, errSourceLink
	}
	if q.tag != "" && !validRefPart(q.tag) {
		return project{}, errSourceLink
	}
	return q, nil
}

func validRefPart(part string) bool {
	return part != "" && !strings.ContainsAny(part, " ~^:*?[\\") && !strings.Contains(part, "..") &&
		!strings.Contains(part, "@{") && !strings.HasPrefix(part, ".") && !strings.HasSuffix(part, ".") && !strings.HasSuffix(part, ".lock")
}

// SourceName suggests a local name without trusting Content-Disposition.
func SourceName(link string) (string, error) {
	q, err := sourceProject(link)
	if err != nil {
		return "", err
	}
	base := q.owner + "-" + q.repo + "-"
	suffix := q.tag
	if suffix == "" {
		suffix = "source"
	}
	if len(base)+len(suffix) > 230 {
		suffix = "tag"
	}
	return base + suffix + ".tar.gz", nil
}

// Source saves an explicitly requested public repository's default branch
// or exact tag as a single .tar.gz file. No archive entries are extracted.
func Source(ctx context.Context, router *route.Manager, link, path string, progress io.Writer) error {
	if router == nil {
		router = route.ManageCampusDownload()
		defer router.Close()
	}
	tr := &http.Transport{
		DisableCompression: true, MaxResponseHeaderBytes: 64 << 10, ResponseHeaderTimeout: 20 * time.Second,
		DialTLSContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
			switch addr {
			case apiHost + ":443":
				return route.DialHTTPS(ctx, apiHost, router.Dial)
			case sourceHost + ":443":
				return route.DialHTTPS(route.WithBulk(ctx), sourceHost, router.Dial)
			default:
				return nil, errSourceRedirect
			}
		},
	}
	defer tr.CloseIdleConnections()
	return saveSource(ctx, tr, link, path, progress)
}

func saveSource(ctx context.Context, tr http.RoundTripper, link, path string, progress io.Writer) error {
	q, err := sourceProject(link)
	if err != nil {
		return err
	}
	if !strings.HasSuffix(strings.ToLower(path), ".tar.gz") {
		return errors.New("请保留源码文件的 .tar.gz 后缀")
	}
	endpoint := "https://" + apiHost + "/repos/" + q.owner + "/" + q.repo + "/tarball"
	if q.tag != "" {
		endpoint += "/refs/tags/" + url.PathEscape(q.tag)
	}
	archive := &archiveTransport{base: tr, q: q, endpoint: endpoint}
	client := &http.Client{Transport: archive, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	// Reuse atomic publication, cancellation and progress. Archives are
	// generated on demand. Never combine bytes from separate generations.
	err = save.Download(ctx, client, endpoint, path, 1, progress)
	if err != nil && ctx.Err() == nil && archive.failure != nil {
		return archive.failure
	}
	return err
}

func (q project) acceptsArchive(link string) bool {
	u, ok := parseURL(link)
	if !ok || !strings.EqualFold(u.Host, sourceHost) || u.RawQuery != "" || u.ForceQuery {
		return false
	}
	p := strings.Split(strings.TrimPrefix(u.Path, "/"), "/")
	if len(p) < 6 || !strings.EqualFold(p[0], q.owner) || !strings.EqualFold(p[1], q.repo) || p[2] != "legacy.tar.gz" || p[3] != "refs" {
		return false
	}
	if q.tag != "" {
		return len(p) == 6 && p[4] == "tags" && p[5] == q.tag
	}
	if p[4] != "heads" {
		return false
	}
	for _, part := range p[5:] {
		if !validRefPart(part) {
			return false
		}
	}
	return true
}

type archiveTransport struct {
	base     http.RoundTripper
	q        project
	endpoint string
	failure  error // one single-stream request, only fixed public errors
}

type archiveBody struct {
	*bufio.Reader
	io.Closer
}

// This private transport handles exactly one API request and one validated
// redirect. No cookies, Range, Referer or caller headers cross either hop.
func (a *archiveTransport) RoundTrip(r *http.Request) (resp *http.Response, err error) {
	defer func() { a.failure = err }()
	if r.Method != http.MethodGet || r.URL.String() != a.endpoint || r.Header.Get("If-Match") != "" {
		return nil, errSourceLink
	}
	get := func(link, accept string) (*http.Response, error) {
		req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, link, nil)
		if err != nil {
			return nil, errSourceLink
		}
		req.Header.Set("User-Agent", "Github-Accelarator")
		req.Header.Set("Accept", accept)
		req.Header.Set("Accept-Encoding", "identity")
		res, err := a.base.RoundTrip(req)
		if err != nil {
			return nil, errors.New("无法连接 GitHub 源码下载服务，请稍后重试")
		}
		return res, nil
	}
	ticket, err := get(a.endpoint, "application/vnd.github+json")
	if err != nil {
		return nil, err
	}
	ticket.Body.Close()
	switch ticket.StatusCode {
	case 403, 429:
		return nil, errQuota
	case 404:
		return nil, errMissing
	case 302, 307:
	default:
		return nil, errSourceRedirect
	}
	loc := ticket.Header.Values("Location")
	if len(loc) != 1 || !a.q.acceptsArchive(loc[0]) {
		return nil, errSourceRedirect
	}
	res, err := get(loc[0], "application/octet-stream")
	if err != nil {
		return nil, err
	}
	defer func() {
		if err != nil {
			res.Body.Close()
		}
	}()
	typ, _, _ := mime.ParseMediaType(res.Header.Get("Content-Type"))
	if res.StatusCode != 200 || len(res.Header.Values("Content-Type")) != 1 ||
		(typ != "application/x-gzip" && typ != "application/gzip" && typ != "application/octet-stream") ||
		res.Uncompressed || len(res.Header.Values("Content-Range")) > 0 {
		return nil, errSourceArchive
	}
	// Peek only at the compressed stream. No decompression, extraction,
	// interpretation of filenames or execution of archive contents.
	buf := bufio.NewReader(res.Body)
	head, err := buf.Peek(18)
	if err != nil || head[0] != 0x1f || head[1] != 0x8b || head[2] != 8 || head[3]&0xe0 != 0 {
		return nil, errSourceArchive
	}
	res.Body = archiveBody{buf, res.Body}
	return res, nil
}
