// Package rawfile downloads one explicitly requested public GitHub file
// through the official API when the Raw CDN cannot be reached.
package rawfile

import (
	"bytes"
	"context"
	"crypto/sha1" // Git's blob object ID, not a TLS trust decision.
	"encoding/json"
	"fmt"
	"hash"
	"io"
	"mime"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

const (
	api         = "api.github.com"
	invalidLink = "请粘贴公开仓库的 Raw 或 blob 文件链接，去掉参数和锚点，分支或标签名不能包含斜杠"
	rawType     = "application/vnd.github.raw+json"
	maxFile     = 10 << 20
	maxTree     = 2 << 20
)

var (
	owner  = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9-]{0,38}$`)
	repo   = regexp.MustCompile(`^[A-Za-z0-9_.-]{1,100}$`)
	ref    = regexp.MustCompile(`^[A-Za-z0-9_][A-Za-z0-9_.+-]{0,199}$`)
	device = regexp.MustCompile(`(?i)^(con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])$`)
	slots  = make(chan struct{}, 2)
)

type file struct {
	tree, contents, name string
}

func parse(link string) (file, bool) {
	if len(link) > 4096 || !utf8.ValidString(link) || strings.ContainsAny(link, "?#\\") || strings.Contains(strings.ToLower(link), "%2f") {
		return file{}, false
	}
	u, err := url.Parse(link)
	if err != nil || u.Scheme != "https" || u.User != nil || !strings.HasPrefix(u.Path, "/") || !utf8.ValidString(u.Path) {
		return file{}, false
	}
	// Parse decodes the path once. Encoded separators, dot segments, and
	// literal '%' remaining after that single decoding step are forbidden.
	parts := strings.Split(strings.TrimPrefix(u.Path, "/"), "/")
	for _, part := range parts {
		if part == "" || len(part) > 240 || strings.HasSuffix(part, ".") || part != strings.TrimSpace(part) ||
			strings.ContainsAny(part, `%/\:*?"<>|#`) || strings.IndexFunc(part, func(c rune) bool { return !unicode.IsPrint(c) }) >= 0 {
			return file{}, false
		}
	}
	if len(parts) < 4 || !owner.MatchString(parts[0]) || !repo.MatchString(parts[1]) {
		return file{}, false
	}
	base := "https://" + api + "/repos/" + parts[0] + "/" + parts[1]
	parts = parts[2:]
	switch strings.ToLower(u.Host) {
	case "github.com":
		if parts[0] != "blob" {
			return file{}, false
		}
		parts = parts[1:]
	case "raw.githubusercontent.com":
	default:
		return file{}, false
	}
	var prefix string
	if len(parts) >= 2 && parts[0] == "refs" && (parts[1] == "heads" || parts[1] == "tags") {
		prefix = "refs/" + parts[1] + "/"
		parts = parts[2:]
	}
	if len(parts) < 2 || !ref.MatchString(parts[0]) || strings.Contains(parts[0], "..") || strings.HasSuffix(parts[0], ".lock") {
		return file{}, false
	}
	revision := prefix + parts[0]
	parts = parts[1:]
	name := parts[len(parts)-1]
	stem, _, _ := strings.Cut(name, ".")
	if device.MatchString(strings.TrimSpace(stem)) {
		return file{}, false
	}
	parent := revision
	if len(parts) > 1 {
		parent += ":" + strings.Join(parts[:len(parts)-1], "/")
	}
	for i, s := range parts {
		parts[i] = url.PathEscape(s)
	}
	return file{tree: base + "/git/trees/" + url.PathEscape(parent),
		contents: base + "/contents/" + strings.Join(parts, "/") + "?ref=" + url.QueryEscape(revision), name: name}, true
}

// Serve requires the panel's same-origin and X-GA-Action checks before entry.
// Neither cookies nor other incoming headers are copied to the API.
func Serve(w http.ResponseWriter, req *http.Request, dial func(context.Context, string) (net.Conn, error)) {
	transport := apiTransport(dial)
	defer transport.CloseIdleConnections()
	serve(w, req, transport)
}

func apiTransport(dial func(context.Context, string) (net.Conn, error)) *http.Transport {
	return &http.Transport{
		DisableCompression: true, MaxResponseHeaderBytes: 32 << 10,
		ResponseHeaderTimeout: 15 * time.Second,
		DialTLSContext: func(ctx context.Context, _, address string) (net.Conn, error) {
			if address != api+":443" {
				return nil, fmt.Errorf("仅允许 GitHub API")
			}
			return route.DialHTTPS(ctx, api, dial)
		},
	}
}

func serve(w http.ResponseWriter, req *http.Request, transport http.RoundTripper) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if req.Method != http.MethodPost {
		http.Error(w, "请使用 POST 提交公开文件链接", 405)
		return
	}
	if ct, _, _ := mime.ParseMediaType(req.Header.Get("Content-Type")); ct != "application/json" {
		http.Error(w, "请使用 JSON 格式提交文件链接", 415)
		return
	}
	controller := http.NewResponseController(w)
	controller.SetReadDeadline(time.Now().Add(5 * time.Second))
	body, err := io.ReadAll(http.MaxBytesReader(w, req.Body, 8<<10))
	controller.SetReadDeadline(time.Time{})
	var input string
	d := json.NewDecoder(bytes.NewReader(body))
	open, _ := d.Token()
	key, _ := d.Token()
	if err != nil || !utf8.Valid(body) || open != json.Delim('{') || key != "url" || d.Decode(&input) != nil || d.More() {
		http.Error(w, "请提交单个有效的文件链接", 400)
		return
	}
	end, _ := d.Token()
	f, ok := parse(input)
	if end != json.Delim('}') || d.Decode(new(any)) != io.EOF || !ok {
		http.Error(w, invalidLink, 400)
		return
	}
	select {
	case slots <- struct{}{}:
		defer func() { <-slots }()
	default:
		http.Error(w, "已有文件正在下载，请稍后重试", 429)
		return
	}
	ctx, cancel := context.WithTimeout(req.Context(), 45*time.Second)
	defer cancel()
	blob, failure := openBlob(ctx, transport, f)
	if failure != nil {
		http.Error(w, failure.message, failure.status)
		return
	}
	defer blob.Close()
	data, err := io.ReadAll(blob)
	if err != nil {
		http.Error(w, blob.failure.message, blob.failure.status)
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": f.name}))
	w.Header().Set("X-GA-Name", url.PathEscape(f.name))
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	w.Write(data)
}

type failure struct {
	status  int
	message string
}

func (e *failure) Error() string { return e.message }

// Both the local panel and Windows downloader use these same two anonymous
// API reads. A raw.githubusercontent.com link is only parsed, never fetched.
func openBlob(ctx context.Context, transport http.RoundTripper, f file) (*verifiedBlob, *failure) {
	client := &http.Client{Transport: transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

	// Contents can silently dereference symlinks. Check the requested entry in
	// its parent tree first, and detect a ref moving between the two requests.
	directory, failed := get(ctx, client, f.tree, "application/vnd.github+json", maxTree)
	if failed != nil {
		return nil, failed
	}
	tree, err := io.ReadAll(io.LimitReader(directory, maxTree+1))
	directory.Close()
	if len(tree) > maxTree {
		return nil, &failure{413, "目录信息过大，无法核验文件"}
	}
	var listing struct {
		Truncated bool
		Tree      []struct {
			Path, Mode, Type, SHA string
			Size                  *int64
		}
	}
	if err != nil || json.Unmarshal(tree, &listing) != nil || listing.Truncated || listing.Tree == nil {
		return nil, &failure{502, "无法核验 GitHub 目录信息，请稍后重试"}
	}
	for _, item := range listing.Tree {
		if item.Path != f.name {
			continue
		}
		if item.Type != "blob" || (item.Mode != "100644" && item.Mode != "100755") || item.Size == nil || *item.Size < 0 || len(item.SHA) != 40 {
			return nil, &failure{422, "只支持普通文件，不能下载目录、符号链接或子模块"}
		}
		if *item.Size > maxFile {
			return nil, &failure{413, "仅支持不超过 10 MiB 的文件"}
		}
		body, failed := get(ctx, client, f.contents, rawType, maxFile)
		if failed != nil {
			return nil, failed
		}
		h := sha1.New()
		fmt.Fprintf(h, "blob %d\x00", *item.Size)
		return &verifiedBlob{ReadCloser: body, size: *item.Size, sha: item.SHA, hash: h}, nil
	}
	return nil, &failure{404, "未找到文件，请核对分支、路径和大小写"}
}

// Never return EOF until the full Git blob has been validated. The panel
// buffers the output, while the desktop stages it in an exclusive temp file.
type verifiedBlob struct {
	io.ReadCloser
	size, read int64
	sha        string
	hash       hash.Hash
	head       []byte
	failure    *failure
}

func (b *verifiedBlob) Read(p []byte) (int, error) {
	if b.failure != nil {
		return 0, b.failure
	}
	n, err := b.ReadCloser.Read(p[:min(int64(len(p)), maxFile+1-b.read)])
	b.read += int64(n)
	b.hash.Write(p[:n])
	b.head = append(b.head, p[:min(n, 512-len(b.head))]...)
	switch {
	case b.read > maxFile:
		b.failure = &failure{413, "文件超过 10 MiB"}
	case err != nil && err != io.EOF:
		b.failure = &failure{502, "读取 GitHub API 数据失败，请重试"}
	case err != io.EOF:
		return n, nil
	case b.read != b.size || fmt.Sprintf("%x", b.hash.Sum(nil)) != b.sha:
		b.failure = &failure{409, "文件大小或 Git 对象校验不一致，请使用固定提交链接重试"}
	case strings.HasPrefix(http.DetectContentType(b.head), "text/html") || bytes.HasPrefix(b.head, []byte("version https://git-lfs.github.com/spec/v1")):
		b.failure = &failure{422, "此方式不支持 HTML 页面或 Git LFS 指针"}
	default:
		return n, io.EOF
	}
	return 0, b.failure
}

func get(ctx context.Context, client *http.Client, endpoint, accept string, limit int64) (io.ReadCloser, *failure) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, &failure{400, "文件链接无效"}
	}
	request.Header.Set("Accept", accept)
	request.Header.Set("Accept-Encoding", "identity")
	request.Header.Set("User-Agent", "Github-Accelarator")
	request.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	resp, err := client.Do(request)
	if err != nil {
		if ctx.Err() != nil {
			return nil, &failure{504, "连接 GitHub API 超时，请稍后重试"}
		}
		return nil, &failure{502, "无法连接 GitHub API，请先检查 API 连通性"}
	}
	fail := func(status int, message string) (io.ReadCloser, *failure) {
		resp.Body.Close()
		return nil, &failure{status, message}
	}
	switch resp.StatusCode {
	case 200:
	case 403, 429:
		return fail(429, "GitHub API 限制了匿名访问，请稍后重试")
	case 404, 422:
		return fail(404, "未找到公开文件，请核对仓库、分支或路径")
	default:
		return fail(502, "GitHub API 未返回文件，请检查链接是否已变更")
	}
	ct, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	if len(resp.Header.Values("Content-Type")) != 1 || resp.Uncompressed || len(resp.Header.Values("Content-Range")) > 0 ||
		accept == rawType && ct != rawType || accept != rawType && ct != "application/json" && ct != "application/vnd.github+json" {
		return fail(502, "GitHub API 返回了非预期内容，已停止下载")
	}
	for _, encoding := range resp.Header.Values("Content-Encoding") {
		if !strings.EqualFold(encoding, "identity") {
			return fail(502, "GitHub API 返回了非预期编码，已停止下载")
		}
	}
	if resp.ContentLength > limit {
		if accept != rawType {
			return fail(413, "目录信息过大，无法核验文件")
		}
		return fail(413, "文件超过 10 MiB")
	}
	return resp.Body, nil
}
