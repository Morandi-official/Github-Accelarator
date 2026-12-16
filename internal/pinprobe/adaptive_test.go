// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptrace"
	"net/netip"
	"strings"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

const (
	cssPath    = "/assets/light-a3c00563.css"
	scriptPath = "/assets/commons-144.js"
	scriptTag  = `<script src='https://github.githubassets.com` + scriptPath + `'></script>`
	linkTag    = `<link rel="stylesheet" href="https://github.githubassets.com` + cssPath + `">`
	prefix     = `<html><head><title>GitHub - ` + repo + `</title>` + scriptTag + linkTag + `</head><body>`
)

func TestAdaptiveRestrictions(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel() // Never place real requests, even if a validation check regresses.
	public := netip.MustParseAddr("140.82.114.3")
	for _, name := range []string{"github.com:443", "github.com.evil", "user@github.com", "GITHUB.COM", "localhost"} {
		if s := Heartbeat(ctx, name, public); s.Status != "目标无效" {
			t.Errorf("heartbeat accepted %q", name)
		}
		if s := Measure(ctx, name, public, Asset{}, ""); s.Status != "目标无效" {
			t.Errorf("request accepted %q", name)
		}
	}
	for _, rawIP := range []string{"10.0.0.2", "::1", "::ffff:127.0.0.73", "198.18.1.2", "169.254.1.2"} {
		ip := netip.MustParseAddr(rawIP)
		if Heartbeat(ctx, web, ip).Status != "目标无效" || Measure(ctx, web, ip, Asset{}, "").Status != "目标无效" {
			t.Error("accepted nonpublic candidate", ip)
		}
	}
	for _, host := range tunnel.Hosts() {
		if s := Heartbeat(ctx, host, public); s.Status != "已取消" {
			t.Errorf("%s: %+v", host, s)
		}
	}
	if s := Measure(ctx, assets, public, Asset{}, ""); s.Status != "缺下载链接" {
		t.Fatal(s)
	}
	if s := Measure(ctx, icons, public, Asset{}, ""); s.Status != "缺页面资源" {
		t.Fatal(s)
	}
}

func TestAdaptiveRepository(t *testing.T) {
	for _, tc := range []struct {
		body  string
		valid bool
	}{
		{prefix + strings.Repeat("x", 70<<10) + "</body></html>\n", true},
		{prefix + strings.Repeat("x", 600<<10), true},
		{prefix + strings.Repeat("x", 120<<10), false},
		{strings.Replace(prefix, repo, "login", 1) + "</body></html>", false},
		{"", false},
	} {
		r := strings.NewReader(tc.body)
		tr := responseFunc(func(req *http.Request) (*http.Response, error) {
			if req.Method != http.MethodGet || req.URL.String() != "https://"+web+"/"+repo || req.Header.Get("Accept-Encoding") != "identity" {
				t.Fatal("wrong probe target")
			}
			for _, h := range []string{"Cookie", "Referer", "Authorization", "Proxy-Authorization", "Range"} {
				if req.Header.Get(h) != "" {
					t.Fatal(h)
				}
			}
			resp := reply(200, "text/html; charset=utf-8", "")
			resp.ContentLength = int64(len(tc.body))
			resp.Body = io.NopCloser(r)
			return resp, nil
		})
		s := measure(context.Background(), tr, web, Asset{}, "")
		if s.Bytes != min(len(tc.body), sampleLimit) || r.Len() != len(tc.body)-s.Bytes {
			t.Fatal(s)
		}
		if tc.valid {
			if s.Status != "" || s.CSS != cssPath || (s.Elapsed >= time.Millisecond && s.BPS <= 0) || s.First64 < 0 || s.First64 > s.Elapsed || s.TTFB > s.First64 {
				t.Fatal(s)
			}
		} else if s.Status != "内容不符" || s.CSS != "" {
			t.Fatal(s)
		}
	}
}

func TestAdaptiveAssets(t *testing.T) {
	for _, tag := range []string{
		strings.Replace(linkTag, "https://", "http://", 1),
		strings.Replace(linkTag, icons, icons+":443", 1),
		strings.Replace(linkTag, icons, icons+".example", 1),
		strings.Replace(linkTag, "href", "data-href", 1),
		"</head>" + linkTag,
	} {
		if pageAsset([]byte(tag+"</head>")) != "" {
			t.Error("unexpected asset selected")
		}
	}
	for _, path := range []string{"", "/favicon.svg", "//localhost/assets/x.css", "/assets/../x.css", cssPath + "?token=private", cssPath + "#x", "/assets/%2ex.css", "/assets/x.zip"} {
		if pageAsset([]byte(strings.Replace(linkTag, cssPath, path, 1)+"</head>")) != "" {
			t.Error("untrusted asset path accepted")
		}
		if p, status := samplePath(icons, Asset{}, path); p != "" || status != "缺页面资源" {
			t.Error("untrusted resource passed to transport")
		}
	}
	if p := pageAsset([]byte(scriptTag + "</head>")); p != scriptPath {
		t.Fatal(p)
	}
	tr := responseFunc(func(req *http.Request) (*http.Response, error) {
		if req.URL.String() != "https://"+icons+cssPath {
			t.Fatal("unexpected CSS request")
		}
		return reply(200, "text/css", "body { color: blue; padding: 2rem; }"), nil
	})
	s := measure(context.Background(), tr, icons, Asset{}, cssPath)
	if s.Status != "" || (s.Elapsed >= time.Millisecond && s.BPS <= 0) || s.First64 != 0 {
		t.Fatal(s)
	}
	if sampleBody(icons, cssPath, "text/html", []byte(prefix)) || sampleBody(icons, scriptPath, "text/javascript", []byte(prefix)) {
		t.Fatal("portal page accepted")
	}
}

func TestAdaptiveReleaseSafety(t *testing.T) {
	ctx := context.Background()
	a, err := ticket(ctx, responseFunc(func(*http.Request) (*http.Response, error) { return redirect(fixture()), nil }), web)
	if err != nil {
		t.Fatal(err)
	}
	for _, test := range []string{"ignored", "truncated", "wrong range", "wrong hash", "timeout", "redirect", "encoding"} {
		t.Run(test, func(t *testing.T) {
			calls := 0
			tr := responseFunc(func(r *http.Request) (*http.Response, error) {
				calls++
				if r.URL.RequestURI() != a.path || r.Host != assets || r.Header.Get("Range") != "bytes=0-524287" || r.Header.Get("Accept") != "application/octet-stream" {
					t.Fatal("unexpected Release request")
				}
				v := reply(206, "application/octet-stream", strings.Repeat("x", sampleLimit))
				v.Header.Set("Content-Range", "bytes 0-524287/3583677")
				switch test {
				case "ignored":
					v.StatusCode = 200
				case "truncated":
					v.ContentLength--
				case "wrong range":
					v.Header.Set("Content-Range", releaseContentRange)
				case "timeout":
					httptrace.ContextClientTrace(r.Context()).GotConn(httptrace.GotConnInfo{})
					return nil, errors.Join(errors.New(r.URL.String()), context.DeadlineExceeded)
				case "redirect":
					return redirect("https://example.com"), nil
				case "encoding":
					v.Header.Set("Content-Encoding", "gzip")
				}
				return v, nil
			})
			s := measure(ctx, tr, assets, a, "")
			want, size := "内容不符", 0
			if test == "timeout" {
				want = "响应超时"
			}
			if test == "wrong hash" {
				size = sampleLimit
			}
			if s.Status != want || calls != 1 || s.Bytes != size || s.CSS != "" {
				t.Fatal("unexpected result or leaked ticket")
			}
		})
	}
}

// A Fastly edge can deliver valid GitHub headers and then close the body
// before the declared length. The headers already authenticated the host,
// so a short body is a transient interruption and must wake shared file
// recovery instead of becoming a 60-second content quarantine.
func TestAdaptiveTruncatedBodyIsTransient(t *testing.T) {
	ctx := context.Background()
	a, err := ticket(ctx, responseFunc(func(*http.Request) (*http.Response, error) { return redirect(fixture()), nil }), web)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, host, kind, body string
		status                 int
		headers                map[string]string
		declared               int64
		want                   string
	}{
		{"release empty body", assets, "application/octet-stream", "", 206,
			map[string]string{"Content-Range": "bytes 0-524287/3583677"}, sampleLimit, "传输中断"},
		{"release short body", assets, "application/octet-stream", strings.Repeat("x", 128<<10), 206,
			map[string]string{"Content-Range": "bytes 0-524287/3583677"}, sampleLimit, "传输中断"},
		{"page short body", web, "text/html; charset=utf-8", prefix, 200, nil, sampleLimit, "传输中断"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tr := responseFunc(func(*http.Request) (*http.Response, error) {
				v := reply(tc.status, tc.kind, "")
				for k, val := range tc.headers {
					v.Header.Set(k, val)
				}
				v.ContentLength = tc.declared
				v.Body = io.NopCloser(strings.NewReader(tc.body))
				return v, nil
			})
			var asset Asset
			if tc.host == assets {
				asset = a
			}
			s := measure(ctx, tr, tc.host, asset, "")
			if s.Status != tc.want || s.Bytes != len(tc.body) {
				t.Fatal(s)
			}
		})
	}
}

type stalledReader struct{ ctx context.Context }

func (r stalledReader) Read([]byte) (int, error) {
	<-r.ctx.Done()
	return 0, r.ctx.Err()
}

func TestAdaptiveStalledBody(t *testing.T) {
	for _, partial := range []string{"", prefix, strings.Repeat("x", 90<<10)} {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		var s Sample
		body := io.MultiReader(strings.NewReader(partial), stalledReader{ctx})
		_, status := s.consume(ctx, cancel, body, time.Now(), 30*time.Millisecond, nil)
		cancel()
		if status != "正文停滞" || s.Bytes != len(partial) {
			t.Fatalf("got %q after %d bytes", status, s.Bytes)
		}
	}
}

func TestAdaptiveSlow(t *testing.T) {
	for _, tc := range []struct {
		bytes                int
		ttfb, first, elapsed time.Duration
		slow                 bool
		bps                  int64
	}{
		{1000, time.Millisecond, 0, time.Second, false, 1000},
		{sampleLimit, 0, 0, 0, false, 0},
		{sampleLimit, time.Second, time.Second, time.Second, false, sampleLimit},
		{1000, 2 * time.Second, 0, 2 * time.Second, true, 500},
		{sampleLimit, time.Second, 2 * time.Second, 3 * time.Second, false, sampleLimit / 2},
		{sampleLimit, time.Second, 9 * time.Second, 11 * time.Second, true, sampleLimit / 10},
		{sampleLimit, time.Second, 4 * time.Second, 28 * time.Second, true, sampleLimit / 27},
	} {
		s := Sample{Bytes: tc.bytes, TTFB: tc.ttfb, First64: tc.first, Elapsed: tc.elapsed}
		s.rate()
		if s.Slow != tc.slow || s.BPS != tc.bps {
			t.Error(s)
		}
	}
}

func TestAdaptivePartialAndTransient(t *testing.T) {
	for _, tc := range []struct {
		host   string
		status int
		want   string
	}{
		{web, 429, "请求限流"},
		{web, 503, "服务异常"},
		{assets, 403, "下载链接受限"},
		{api, 403, "请求受限"},
		{icons, 404, "页面资源失效"},
	} {
		if got := sampleHeaders(tc.host, &http.Response{StatusCode: tc.status}); got != tc.want {
			t.Errorf("HTTP %d: got %q, want %q", tc.status, got, tc.want)
		}
	}
	if sampleBody(avatars, "", "image/png", []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")) ||
		sampleBody(code, "", "application/zip", []byte("PK\x03\x04Github-Accelarator-0.3.1/")) {
		t.Fatal("partial file accepted")
	}
}

func TestRepositoryFirst64Progress(t *testing.T) {
	const html = "text/html; charset=utf-8"
	middle := strings.Repeat("x", 120<<10)
	complete := prefix + middle + "</body></html>"
	for _, tc := range []struct {
		name, host, kind, body string
		status                 int
		progress, valid        bool
	}{
		{"complete", web, html, complete, 200, true, true},
		{"truncated", web, html, prefix + middle, 200, true, false},
		{"short", web, html, prefix + "</body></html>", 200, false, true},
		{"wrong title", web, html, strings.Replace(complete, repo, "login", 1), 200, false, false},
		{"title only", web, html, "<title>" + repo + "</title>" + middle, 200, false, false},
		{"not HTML", web, "text/plain", complete, 200, false, false},
		{"server error", web, html, complete, 503, false, false},
		{"other host", api, html, complete, 200, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := strings.NewReader(tc.body)
			tr := responseFunc(func(*http.Request) (*http.Response, error) {
				resp := reply(tc.status, tc.kind, "")
				resp.ContentLength = int64(len(tc.body))
				resp.Body = io.NopCloser(r)
				return resp, nil
			})
			count := 0
			s := measureProgress(context.Background(), tr, tc.host, Asset{}, "", func(p Sample) {
				count++
				if p.Bytes != 64<<10 || len(tc.body)-r.Len() != p.Bytes || p.CSS != "" || p.TTFB > p.First64 || p.First64 > p.Elapsed {
					t.Fatal("partial sample was late, leaked details, or had inconsistent timings", p)
				}
			})
			if (s.Status == "") != tc.valid || (count == 1) != tc.progress || count > 1 {
				t.Fatal(count, s)
			}
			if tc.progress && (s.Bytes != len(tc.body) || (s.CSS == cssPath) != tc.valid) {
				t.Fatal("final check was skipped or accepted a partial page", s)
			}
		})
	}
}
