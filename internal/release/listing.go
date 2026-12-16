// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

// Listing is a bounded, plain-text view of a public repository. A repository
// can have a useful README but no published Release or downloadable assets.
type Listing struct {
	Summary string
	Assets  []Attachment
}

// Attachment.Link is a public, tag-specific URL, never an API or CDN ticket.
type Attachment struct {
	Name string
	Link string
	Size int64
}

const summaryLimit = 48 << 10

var (
	errRepository = errors.New("请粘贴公开 GitHub 仓库或 Release 页面链接，去掉参数和锚点")
	errMissing    = errors.New("未找到公开内容")
	errQuota      = errors.New("GitHub API 拒绝访问或匿名请求次数已达上限，请稍后重试")
	errFormat     = errors.New("GitHub API 返回的内容过大或格式不正确")
	errAPI        = errors.New("未能连接 GitHub API，请检查网络后重试")
)

type project struct{ owner, repo, tag string }

func parseProject(link string) (project, bool) {
	u, ok := parseURL(strings.TrimSuffix(link, "/"))
	if !ok || len(link) > 4096 || !strings.EqualFold(u.Host, GitHub) || u.RawQuery != "" || u.ForceQuery {
		return project{}, false
	}
	p := strings.Split(strings.TrimPrefix(u.Path, "/"), "/")
	if len(p) < 2 || !owner.MatchString(p[0]) || !repo.MatchString(p[1]) {
		return project{}, false
	}
	q := project{owner: p[0], repo: p[1]}
	switch {
	case len(p) == 2, len(p) == 3 && p[2] == "releases", len(p) == 4 && p[2] == "releases" && p[3] == "latest":
	case len(p) == 5 && p[2] == "releases" && p[3] == "tag":
		q.tag = p[4]
		if len(q.tag) > 240 || strings.TrimSpace(q.tag) != q.tag || strings.HasSuffix(q.tag, ".") || strings.ContainsAny(q.tag, ":*\"<>|") {
			return project{}, false
		}
	default:
		return project{}, false
	}
	return q, true
}

// ValidRepository checks a repository or Release page without any I/O.
func ValidRepository(link string) bool {
	_, ok := parseProject(link)
	return ok
}

// Lookup contacts only api.github.com. It never sends a request to the web
// origin, relies on its redirects, or initiates a download. A non-nil manager
// is owned by the caller.
func Lookup(ctx context.Context, router *route.Manager, link string) (Listing, error) {
	if router == nil {
		router = route.ManageCampusDownload()
		defer router.Close()
	}
	tr := &http.Transport{
		DisableCompression: true, MaxResponseHeaderBytes: 64 << 10, ResponseHeaderTimeout: 15 * time.Second,
		DialTLSContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
			if addr != apiHost+":443" {
				return nil, errRepository
			}
			return route.DialHTTPS(ctx, apiHost, router.Dial)
		},
	}
	defer tr.CloseIdleConnections()
	return lookup(ctx, tr, link)
}

// RoundTrip deliberately does not follow redirects. Display only known
// status labels, never transport errors, arbitrary server messages or URLs.
func page(ctx context.Context, tr http.RoundTripper, path string, limit int, raw bool) ([]byte, error) {
	r, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://"+apiHost+"/repos/"+path, nil)
	if err != nil {
		return nil, errRepository
	}
	r.Header.Set("User-Agent", "Github-Accelarator")
	r.Header.Set("Accept-Encoding", "identity")
	r.Header.Set("Accept", "application/vnd.github+json")
	if raw {
		r.Header.Set("Accept", "application/vnd.github.raw+json")
	}
	resp, err := tr.RoundTrip(r)
	if err != nil {
		return nil, errAPI
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case 200:
	case 404:
		return nil, errMissing
	case 403, 429:
		return nil, errQuota
	default:
		return nil, errAPI
	}
	ct, _, _ := strings.Cut(strings.ToLower(resp.Header.Get("Content-Type")), ";")
	if ct == "text/html" || ct == "application/xhtml+xml" || raw && ct == "application/json" {
		return nil, errFormat
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, int64(limit)+1))
	if err != nil {
		return nil, errAPI
	}
	if len(body) > limit && !raw {
		return nil, errFormat
	}
	return body, nil
}

type publication struct {
	Tag        string `json:"tag_name"`
	Name, Body string
	Draft      bool
	Assets     []releaseAsset
}

func lookup(parent context.Context, tr http.RoundTripper, link string) (Listing, error) {
	q, ok := parseProject(link)
	if !ok {
		return Listing{}, errRepository
	}
	if err := parent.Err(); err != nil {
		return Listing{}, err
	}
	full := q.owner + "/" + q.repo
	path := full + "/releases/latest"
	if q.tag != "" {
		path = full + "/releases/tags/" + url.PathEscape(q.tag)
	}
	ctx, cancel := context.WithTimeout(parent, 22*time.Second)
	defer cancel()

	// Independent reads keep a missing Release or a stalled README from
	// consuming the other requests' time budget. The README is always from
	// the default branch, which can differ from a requested release tag.
	type section struct {
		data []byte
		err  error
	}
	var meta, rel, readme section
	var wg sync.WaitGroup
	get := func(s *section, path string, limit int, raw bool) {
		wg.Add(1)
		go func() {
			defer wg.Done()
			s.data, s.err = page(ctx, tr, path, limit, raw)
		}()
	}
	get(&meta, full, 256<<10, false)
	get(&rel, path, 4<<20, false)
	get(&readme, full+"/readme", summaryLimit, true)
	wg.Wait()
	if err := parent.Err(); err != nil {
		return Listing{}, err
	}

	var info struct {
		FullName    string `json:"full_name"`
		Private     bool
		Description string
	}
	if meta.err == nil {
		switch {
		case json.Unmarshal(meta.data, &info) != nil:
			meta.err = errFormat
		case info.Private || info.FullName != "" && !strings.EqualFold(info.FullName, full):
			// Do not combine a different repository's metadata with these
			// notes, attachments or README, even on a partial success.
			return Listing{}, errFormat
		case info.FullName == "":
			meta.err = errFormat
		default:
			full = info.FullName
		}
	}

	var pub publication
	// GitHub limits each published release to 1,000 attachments. Bound the
	// number of native list entries independently of the JSON byte cap.
	if rel.err == nil && (json.Unmarshal(rel.data, &pub) != nil || pub.Draft || pub.Tag == "" ||
		len(pub.Assets) > 1000 || q.tag != "" && pub.Tag != q.tag) {
		rel.err = errFormat
	}
	text := plain(string(readme.data), summaryLimit)
	if readme.err == nil && text == "" {
		readme.err = errMissing
	}
	if meta.err != nil && rel.err != nil && readme.err != nil {
		for _, e := range []error{errQuota, errAPI, errFormat} {
			if meta.err == e || rel.err == e || readme.err == e {
				return Listing{}, e
			}
		}
		return Listing{}, errMissing
	}

	var result Listing
	lines := []string{full}
	if meta.err == nil && info.Description != "" {
		lines = append(lines, plain(info.Description, 1024))
	}
	if rel.err != nil {
		lines = append(lines, "Release · "+rel.err.Error())
	} else {
		title := "Release · " + plain(pub.Tag, 512)
		if pub.Name != "" && pub.Name != pub.Tag {
			title += " · " + plain(pub.Name, 512)
		}
		lines = append(lines, title)
		if pub.Body != "" {
			lines = append(lines, plain(pub.Body, 20<<10))
		}
		for _, a := range pub.Assets {
			if a.matches(q.owner, q.repo, pub.Tag) {
				result.Assets = append(result.Assets, Attachment{Name: a.Name, Link: a.BrowserURL, Size: a.Size})
			}
		}
	}
	if readme.err != nil {
		lines = append(lines, "README · "+readme.err.Error())
	} else {
		lines = append(lines, "README · 默认分支", text)
	}
	result.Summary = plain(strings.Join(lines, "\n\n"), summaryLimit)
	return result, nil
}

// Keep Markdown as literal text. Remove NUL, terminal/bidirectional controls
// and other non-printing characters. Truncate on a UTF-8 boundary, including
// the CRLFs and truncation notice in the native control's byte budget.
func plain(s string, limit int) string {
	const notice = "\r\n…（已截断）"
	s = strings.ReplaceAll(strings.ReplaceAll(s, "\r\n", "\n"), "\r", "\n")
	var b strings.Builder
	for _, r := range s {
		switch {
		case r == '\n':
			b.WriteString("\r\n")
		case r == '\t' || unicode.IsPrint(r):
			b.WriteRune(r)
		}
		if b.Len() > limit {
			part := b.String()[:limit-len(notice)]
			for !utf8.ValidString(part) {
				part = part[:len(part)-1]
			}
			return strings.TrimSpace(part) + notice
		}
	}
	return strings.TrimSpace(b.String())
}
