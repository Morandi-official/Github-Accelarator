package rawfile

import (
	"context"
	"crypto/sha1"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const base = "https://raw.githubusercontent.com/Owner/project/main/"

func TestParse(t *testing.T) {
	for _, s := range []string{
		base + "dir/file.txt",
		"https://github.com/Owner/project/blob/refs/tags/v1.2.3/dir/my%20file.txt",
		"https://raw.githubusercontent.com/Owner/project/refs/heads/main/dir/文档.txt",
		"https://github.com/Owner/project/blob/123abc/dir/subdir/a+b.cpp",
	} {
		f, ok := parse(s)
		if !ok || !strings.HasPrefix(f.tree, "https://api.github.com/repos/Owner/project/git/trees/") || !strings.HasPrefix(f.contents, "https://api.github.com/repos/Owner/project/contents/dir/") {
			t.Fatal(s, f)
		}
	}
	for _, s := range []string{
		"", "https://raw.githubusercontent.com/user/foo", "https://github.com/a/b/blob/x", "https://github.com/a/b/tree/main/f",
		"https://user:secret@github.com/a/b/blob/main/f", "https://raw.githubusercontent.com.bad/a/b/main/f",
		"https://github.com:443/a/b/blob/main/f", "https://127.0.0.1/a/b/main/f", "http://github.com/a/b/blob/main/f",
		"https://github.com/a/../blob/main/f", "https://github.com/a/b/blob/refs/heads/main",
		"https://github.com/a/b/blob/start..end/file", base + "", base + "x?token=secret", base + "x?", base + "x#L1", base + "x%23secret",
		base + "../f", base + "./x", base + "%2e%2e/f", base + "%252E%252E/f", base + "%2e%2e%2ff", base + "a%2F文件", base + "g%00h",
		base + "a%5cb", base + "foo%25.txt", base + "%0AHeader", base + "x%FF", base + "foo//file", base + "bad%file", base + "CON.txt",
		base + "file\u202Egpj.exe", base + "com1.txt", base + "lpt².txt", base + "thing.", base + "thing:stream", base + "dir/aux", base + "a/PRN .txt", base + "conout$",
	} {
		if f, ok := parse(s); ok {
			t.Errorf("accepted %q => %+v", s, f)
		}
	}
}

type transportFunc func(*http.Request) (*http.Response, error)

func (fn transportFunc) RoundTrip(r *http.Request) (*http.Response, error) { return fn(r) }

func post(body string) *http.Request {
	r := httptest.NewRequest("POST", "http://127.0.0.1:17891/api/raw", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json; charset=utf-8")
	r.Header.Set("Cookie", "private")
	r.Header.Set("Authorization", "private")
	return r
}
func request(link string) *http.Request {
	b, _ := json.Marshal(map[string]string{"url": link})
	return post(string(b))
}
func response(code int, ct, data string) *http.Response {
	return &http.Response{StatusCode: code, Header: http.Header{"Content-Type": []string{ct}}, Body: io.NopCloser(strings.NewReader(data)), ContentLength: int64(len(data))}
}
func entry(name, data string) string {
	hash := sha1.Sum([]byte(fmt.Sprintf("blob %d\x00%s", len(data), data)))
	return fmt.Sprintf(`{"tree":[{"path":%q,"mode":"100644","type":"blob","size":%d,"sha":"%x"}],"truncated":false}`, name, len(data), hash)
}

func TestDownload(t *testing.T) {
	for _, data := range []string{"", "hello\n", "\x00\x01binary\xff"} {
		filename := "文档 a+b.txt"
		r := request("https://github.com/Owner/project/blob/refs/heads/main/sub/dir/" + filename)
		w := httptest.NewRecorder()
		seen := 0
		serve(w, r, transportFunc(func(req *http.Request) (*http.Response, error) {
			seen++
			if req.URL.Host != "api.github.com" || req.URL.Scheme != "https" || req.Method != "GET" || req.Header.Get("Cookie") != "" || req.Header.Get("Authorization") != "" {
				t.Fatal(req)
			}
			if deadline, ok := req.Context().Deadline(); !ok || time.Until(deadline) > 45*time.Second {
				t.Fatal("missing deadline")
			}
			if seen == 1 {
				if req.URL.Path != "/repos/Owner/project/git/trees/refs/heads/main:sub/dir" || req.Header.Get("Accept") != "application/vnd.github+json" {
					t.Fatal(req)
				}
				return response(200, "application/json", entry(filename, data)), nil
			}
			if req.URL.Path != "/repos/Owner/project/contents/sub/dir/"+filename || req.URL.Query().Get("ref") != "refs/heads/main" || req.Header.Get("Accept") != rawType {
				t.Fatal(req)
			}
			return response(200, rawType+"; charset=utf-8", data), nil
		}))
		if seen != 2 || w.Code != 200 || w.Body.String() != data {
			t.Fatal(seen, w.Code, w.Body.String())
		}
		name, err := url.PathUnescape(w.Header().Get("X-GA-Name"))
		ct, params, e := mime.ParseMediaType(w.Header().Get("Content-Disposition"))
		if err != nil || e != nil || name != filename || ct != "attachment" || params["filename"] != filename || w.Header().Get("Content-Type") != "application/octet-stream" || w.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Fatal(w.Header())
		}
	}
}

func TestInvalidBodyNeverDials(t *testing.T) {
	for _, body := range []string{"", "{}", "null", "42", "[1]", `{"url":"x"} {}`, `{"url":""}`,
		`{"url":"x","url":"` + base + `file"}`, `{"url":"` + base + `file","token":"private"}`,
		`{"url":"` + base + `file"} {}`, `{"url":"` + base + `file"`, strings.Repeat(" ", 8192) + `{"url":"` + base + `file"}`,
	} {
		w := httptest.NewRecorder()
		Serve(w, post(body), nil)
		if w.Code != 400 || strings.Contains(w.Body.String(), "private") {
			t.Fatal(w.Code, body)
		}
	}
	r := request(base + "file")
	r.Method = "GET"
	w := httptest.NewRecorder()
	Serve(w, r, nil)
	if w.Code != 405 {
		t.Fatal(w.Code)
	}
	r.Method = "POST"
	r.Header.Set("Content-Type", "text/plain")
	w = httptest.NewRecorder()
	Serve(w, r, nil)
	if w.Code != 415 {
		t.Fatal(w.Code)
	}
}

func TestRejectUnexpected(t *testing.T) {
	tree := entry("file", "ok")
	for _, tc := range []struct {
		title, listing, data, ct string
		want                     int
	}{
		{"missing", `{"tree":[]}`, "", rawType, 404},
		{"tree-html", "<html>bad", "", rawType, 502},
		{"truncated", strings.Replace(tree, "false", "true", 1), "", rawType, 502},
		{"symlink", strings.Replace(tree, "100644", "120000", 1), "", rawType, 422},
		{"directory", strings.Replace(tree, `"type":"blob"`, `"type":"tree"`, 1), "", rawType, 422},
		{"mismatch", tree, "no", rawType, 409},
		{"rate-error", tree, "ok", "application/json", 502},
		{"wrong-type", tree, "ok", "text/html", 502},
		{"html", entry("file", "<html>"), "<html>", rawType, 422},
		{"pointer", entry("file", "version https://git-lfs.github.com/spec/v1"), "version https://git-lfs.github.com/spec/v1", rawType, 422},
		{"oversize", strings.Replace(tree, `"size":2`, `"size":10485761`, 1), "", rawType, 413},
		{"oversize-stream", tree, strings.Repeat("a", maxFile+1), rawType, 413},
	} {
		t.Run(tc.title, func(t *testing.T) {
			w := httptest.NewRecorder()
			serve(w, request(base+"file"), transportFunc(func(req *http.Request) (*http.Response, error) {
				if req.Header.Get("Accept") == rawType {
					r := response(200, tc.ct, tc.data)
					r.ContentLength = -1
					return r, nil
				}
				return response(200, "application/json", tc.listing), nil
			}))
			if w.Code != tc.want || w.Header().Get("Content-Disposition") != "" || w.Header().Get("X-GA-Name") != "" {
				t.Fatal(w.Code, w.Body.String())
			}
		})
	}
}

func TestHTTPFailures(t *testing.T) {
	for code, want := range map[int]int{302: 502, 403: 429, 429: 429, 404: 404, 422: 404, 500: 502, 0: 502} {
		w := httptest.NewRecorder()
		calls := 0
		serve(w, request(base+"file"), transportFunc(func(req *http.Request) (*http.Response, error) {
			calls++
			if code == 0 {
				return nil, errors.New("secret")
			}
			r := response(code, "text/html", "secret")
			r.Header.Set("Location", "https://evil.invalid/secret")
			return r, nil
		}))
		if w.Code != want || calls != 1 || strings.Contains(w.Body.String(), "secret") {
			t.Fatal(code, w.Body.String(), calls)
		}
	}
}

func TestEnforcesTLSAndScopedDial(t *testing.T) {
	var called atomic.Bool
	s := httptest.NewTLSServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { t.Error("untrusted server got data") }))
	defer s.Close()
	w := httptest.NewRecorder()
	Serve(w, request(base+"file"), func(ctx context.Context, host string) (net.Conn, error) {
		if host != api {
			t.Error(host)
		}
		called.Store(true)
		return (&net.Dialer{}).DialContext(ctx, "tcp", s.Listener.Addr().String())
	})
	if w.Code != 502 || !called.Load() {
		t.Fatal(w.Code, w.Body.String())
	}
}
