// Package rawfile downloads one explicitly requested public GitHub file
// through the official API when the Raw CDN cannot be reached.
package rawfile

import (
	"bytes"
	"context"
	"crypto/sha1" // Git's blob object ID, not a TLS trust decision.
	"encoding/json"
	"fmt"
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
	api     = "api.github.com"
	rawType = "application/vnd.github.raw+json"
	maxFile = 10 << 20
	maxTree = 2 << 20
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
	transport := &http.Transport{
		DisableCompression: true, MaxResponseHeaderBytes: 32 << 10,
		ResponseHeaderTimeout: 15 * time.Second,
		DialTLSContext: func(ctx context.Context, _, address string) (net.Conn, error) {
			if address != api+":443" {
				return nil, fmt.Errorf("仅允许 GitHub API")
			}
			return route.DialHTTPS(ctx, api, dial)
		},
	}
	defer transport.CloseIdleConnections()
	serve(w, req, transport)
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
		http.Error(w, "请粘贴公开仓库的 Raw 或 blob 文件链接，去掉参数和锚点，分支或标签名不能包含斜杠", 400)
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
	client := &http.Client{Transport: transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

	// Contents can silently dereference symlinks. Check the requested entry in
	// its parent tree first, and detect a ref moving between the two requests.
	tree, ok := get(ctx, w, client, f.tree, "application/vnd.github+json", maxTree)
	if !ok {
		return
	}
	var listing struct {
		Truncated bool
		Tree      []struct {
			Path, Mode, Type, SHA string
			Size                  *int64
		}
	}
	if json.Unmarshal(tree, &listing) != nil || listing.Truncated || listing.Tree == nil {
		http.Error(w, "无法核验 GitHub 目录信息，请稍后重试", 502)
		return
	}
	for _, item := range listing.Tree {
		if item.Path != f.name {
			continue
		}
		if item.Type != "blob" || (item.Mode != "100644" && item.Mode != "100755") || item.Size == nil || *item.Size < 0 || len(item.SHA) != 40 {
			http.Error(w, "只支持普通文件，不能下载目录、符号链接或子模块", 422)
			return
		}
		if *item.Size > maxFile {
			http.Error(w, "仅支持不超过 10 MiB 的文件", 413)
			return
		}
		data, ok := get(ctx, w, client, f.contents, rawType, maxFile)
		if !ok {
			return
		}
		hash := sha1.New()
		fmt.Fprintf(hash, "blob %d\x00", len(data))
		hash.Write(data)
		if int64(len(data)) != *item.Size || fmt.Sprintf("%x", hash.Sum(nil)) != item.SHA {
			http.Error(w, "文件大小或 Git 对象校验不一致，请使用固定提交链接重试", 409)
			return
		}
		if strings.HasPrefix(http.DetectContentType(data), "text/html") || bytes.HasPrefix(data, []byte("version https://git-lfs.github.com/spec/v1")) {
			http.Error(w, "此方式不支持 HTML 页面或 Git LFS 指针", 422)
			return
		}
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": f.name}))
		w.Header().Set("X-GA-Name", url.PathEscape(f.name))
		w.Header().Set("Content-Length", strconv.Itoa(len(data)))
		w.Write(data)
		return
	}
	http.Error(w, "未找到文件，请核对分支、路径和大小写", 404)
}

func get(ctx context.Context, w http.ResponseWriter, client *http.Client, endpoint, accept string, limit int64) ([]byte, bool) {
	fail := func(status int, message string) ([]byte, bool) { http.Error(w, message, status); return nil, false }
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return fail(400, "文件链接无效")
	}
	request.Header.Set("Accept", accept)
	request.Header.Set("User-Agent", "Github-Accelarator")
	request.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	resp, err := client.Do(request)
	if err != nil {
		if ctx.Err() != nil {
			return fail(504, "连接 GitHub API 超时，请稍后重试")
		}
		return fail(502, "无法连接 GitHub API，请先检查 API 连通性")
	}
	defer resp.Body.Close()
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
	if accept == rawType && ct != rawType || accept != rawType && ct != "application/json" && ct != "application/vnd.github+json" {
		return fail(502, "GitHub API 返回了非预期内容，已停止下载")
	}
	oversize := "文件超过 10 MiB"
	if accept != rawType {
		oversize = "目录信息过大，无法核验文件"
	}
	if resp.ContentLength > limit {
		return fail(413, oversize)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil {
		return fail(502, "读取 GitHub API 数据失败，请重试")
	}
	if int64(len(data)) > limit {
		return fail(413, oversize)
	}
	return data, true
}
