package segments

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	// Only these fixed messages may cross the signed URL boundary. The
	// original transport error and its url.Error wrapper stay private.
	ErrTicket       = errors.New("未能从 GitHub API 获取有效的 Release 附件下载链接，请检查附件或稍后重试")
	ErrAssetTimeout = errors.New("已获取下载链接，但 Release 附件服务器 TCP 连接超时。可等待网络恢复、启用 FlClash，或另行下载源码")
	ErrAsset        = errors.New("已获取下载链接，但 Release 附件服务器连接失败。可稍后重试、检查代理设置，或另行下载源码")

	errRequest = errors.New("无法连接 GitHub 下载服务，请重试")
	errChanged = errors.New("附件标识或大小已变化，已停止拼接，请重新下载")
	errRange   = errors.New("下载服务器返回的分段范围不正确")
	errContent = errors.New("下载服务返回了页面或不支持的编码，已停止下载")
	errShort   = errors.New("文件传输中断，请检查网络后重试")
)

// Accept a single, bounded strong validator. Never turn user-provided resume
// metadata into an arbitrary request header or an If-Match wildcard.
func strong(tag string) bool {
	if len(tag) < 2 || len(tag) > 512 || tag[0] != '"' || tag[len(tag)-1] != '"' {
		return false
	}
	for i := 1; i < len(tag)-1; i++ {
		if c := tag[i]; c < 0x21 || c == 0x7f || c == '"' {
			return false
		}
	}
	return true
}

func tagOf(h http.Header) string {
	if tags := h.Values("ETag"); len(tags) == 1 && strong(tags[0]) {
		return tags[0]
	}
	return ""
}

// Ranges are half-open internally. A negative end means the rest of the file.
type span struct{ start, end int64 }

func (s span) header() string {
	if s.end < 0 {
		return fmt.Sprintf("bytes=%d-", s.start)
	}
	return fmt.Sprintf("bytes=%d-%d", s.start, s.end-1)
}

func (s span) check(resp *http.Response) (int64, error) {
	h := resp.Header.Values("Content-Range")
	if len(h) != 1 {
		return 0, errRange
	}
	prefix, total, ok := strings.Cut(h[0], "/")
	size, err := strconv.ParseInt(total, 10, 64)
	if !ok || err != nil || total != strconv.FormatInt(size, 10) || size <= s.start {
		return 0, errRange
	}
	end := s.end
	if end < 0 || end > size {
		end = size
	}
	want := fmt.Sprintf("bytes %d-%d", s.start, end-1)
	if !strings.EqualFold(prefix, want) || (resp.ContentLength >= 0 && resp.ContentLength != end-s.start) {
		return 0, errRange
	}
	return size, nil
}

type transfer struct {
	client *http.Client
	source string
	info   Info
	mu     sync.Mutex
	final  string
}

// Per-read timeouts bound a silent peer without imposing a duration limit
// on large downloads. While a worker waits on the ordered writer the timer
// is idle, so a slow disk cannot trigger spurious network retries.
type response struct {
	*http.Response
	cancel context.CancelFunc
	timer  *time.Timer
}

func (r *response) Read(b []byte) (int, error) {
	r.timer.Reset(25 * time.Second)
	n, err := r.Body.Read(b)
	r.timer.Stop()
	if err != nil && err != io.EOF {
		return n, errShort
	}
	return n, err
}

func (r *response) close() {
	if r.Body != nil {
		r.Body.Close()
		r.cancel()
		r.Body = nil
	}
}

// The caller supplies a client with the GitHub host and redirect policy.
// Never return an http.Client error: it can contain a signed CDN URL.
func (t *transfer) request(ctx context.Context, target string, s span, tag string) (*response, error) {
	child, cancel := context.WithCancel(ctx)
	req, err := http.NewRequestWithContext(child, http.MethodGet, target, nil)
	if err != nil || req.URL.User != nil {
		cancel()
		return nil, errRequest
	}
	req.Header.Set("Accept-Encoding", "identity")
	req.Header.Set("User-Agent", "Github-Accelarator")
	if s.end != 0 {
		req.Header.Set("Range", s.header())
	}
	if tag != "" {
		req.Header.Set("If-Match", tag)
	}
	timer := time.AfterFunc(50*time.Second, cancel)
	resp, err := t.client.Do(req)
	timer.Stop()
	if err != nil {
		cancel()
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		for _, known := range []error{ErrTicket, ErrAssetTimeout, ErrAsset} {
			if errors.Is(err, known) {
				return nil, known
			}
		}
		return nil, errRequest
	}
	return &response{resp, cancel, timer}, nil
}

// Reuse GitHub's signed redirect for subsequent ranges. A slow download may
// outlive the URL. A renewed redirect must still pass the same ETag check.
func (t *transfer) get(ctx context.Context, s span, tag string) (*response, error) {
	t.mu.Lock()
	target := t.final
	t.mu.Unlock()
	r, err := t.request(ctx, target, s, tag)
	if err != nil {
		return nil, err
	}
	if (r.StatusCode == 401 || r.StatusCode == 403 || r.StatusCode == 410) && target != t.source {
		r.close()
		r, err = t.request(ctx, t.source, s, tag)
		if err != nil {
			return nil, err
		}
	}
	if (r.StatusCode == 200 || r.StatusCode == 206) && r.Request != nil && r.Request.URL != nil {
		t.mu.Lock()
		if t.final == target {
			t.final = r.Request.URL.String()
		}
		t.mu.Unlock()
	}
	return r, nil
}

func validate(r *response, tag string) error {
	switch r.StatusCode {
	case http.StatusOK, http.StatusPartialContent:
	case http.StatusPreconditionFailed, http.StatusRequestedRangeNotSatisfiable:
		return errChanged
	default:
		return fmt.Errorf("GitHub 下载请求失败（HTTP %d）", r.StatusCode)
	}
	if tag != "" && tagOf(r.Header) != tag {
		return errChanged
	}
	if r.StatusCode == 200 && len(r.Header.Values("Content-Range")) != 0 {
		return errRange
	}
	if r.Uncompressed {
		return errContent
	}
	for _, encoding := range r.Header.Values("Content-Encoding") {
		if !strings.EqualFold(encoding, "identity") {
			return errContent
		}
	}
	for _, ct := range r.Header.Values("Content-Type") {
		media, _, _ := strings.Cut(strings.ToLower(ct), ";")
		switch strings.TrimSpace(media) {
		case "text/html", "application/xhtml+xml", "multipart/byteranges":
			return errContent
		}
	}
	return nil
}

// A useful initial range doubles as the first chunk and avoids an extra HEAD.
// When ranges are ignored, the 200 response itself is the single stream.
func (t *transfer) begin(ctx context.Context, offset int64, tag string, workers int) (*response, error) {
	s := span{offset, -1}
	if workers > 1 && offset <= maxOffset-blockSize {
		s.end = offset + blockSize
	}
	for {
		r, err := t.get(ctx, s, tag)
		if err != nil {
			return nil, err
		}
		if offset == 0 && s.end != 0 && (r.StatusCode == 416 || r.StatusCode == 400 || r.StatusCode == 501) {
			r.close()
			s = span{}
			continue
		}
		if err = validate(r, tag); err != nil {
			r.close()
			return nil, err
		}
		if r.StatusCode == http.StatusOK {
			if offset != 0 {
				r.close()
				return nil, errRange
			}
			t.info = Info{Size: r.ContentLength, Workers: 1, ETag: tagOf(r.Header)}
			return r, nil
		}
		size, err := s.check(r.Response)
		if err != nil || s.end == 0 {
			r.close()
			return nil, errRange
		}
		validator := tagOf(r.Header)
		if validator == "" && s.end > 0 && size > s.end {
			// A multipart transfer with no reliable validator could combine
			// different versions of the same asset. Do one plain GET instead.
			r.close()
			s = span{}
			continue
		}
		workers = int(min(int64(workers), 1+(size-offset-1)/blockSize))
		t.info = Info{Size: size, ETag: validator, Workers: workers, Resume: validator != ""}
		return r, nil
	}
}
