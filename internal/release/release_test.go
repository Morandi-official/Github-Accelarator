package release

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

const link = "https://github.com/owner/my-repo/releases/download/v1.2/file.zip"
const cdn = "https://release-assets.githubusercontent.com/github-production-release-asset/1/uuid?sig=private"

func TestReleaseScope(t *testing.T) {
	for in, want := range map[string]string{link: "file.zip", "https://github.com/test/r/releases/latest/download/%E4%B8%AD.zip": "中.zip"} {
		if got, err := Public(in); err != nil || got != want {
			t.Error(in, got, err)
		}
	}
	for _, bad := range []string{link + "?token=test", link + "#", strings.Replace(link, "https", "http", 1), strings.Replace(link, "github.com", "github.com.evil", 1), strings.Replace(link, "github.com", "user@github.com", 1), strings.Replace(link, "github.com", "github.com:123", 1), link + "/x", link + "%2f..", link + "%5C", link + "%250d", link + "%0a", link + "%23", link + "%01", link + "%3Afoo", link + "%00", link + "%20", link + "%E2%80%AE", link + ".", strings.Replace(link, "file.zip", "CON.exe", 1), strings.Replace(link, "file.zip", ".hidden", 1), strings.Replace(link, "v1.2", "..", 1), strings.Replace(link, "download", "tag", 1), strings.Replace(link, "releases", "archive", 1), cdn} {
		if _, err := Public(bad); err == nil {
			t.Error("not public", bad)
		}
	}
	if !valid(cdn) {
		t.Fatal("CDN redirect rejected")
	}
	cli := Client(nil)
	first, _ := url.Parse(link)
	ticket, _ := url.Parse(cdn)
	for _, bad := range []string{strings.Replace(cdn, "release-assets", "raw", 1), strings.Replace(cdn, "uuid", "..", 1), strings.Replace(cdn, "https", "http", 1), strings.Replace(cdn, "sig=", "q=", 1), strings.Replace(cdn, ".com/", ".com.evil/", 1), "https://127.0.0.1/file", "https://github.com/user/repo/issues", "file:///tmp/out"} {
		u, _ := url.Parse(bad)
		if cli.CheckRedirect(&http.Request{URL: u}, []*http.Request{{URL: first}}) == nil {
			t.Error("unsafe redirect", bad)
		}
	}
	req := &http.Request{URL: ticket, Header: http.Header{"Referer": {link}}}
	if cli.CheckRedirect(req, []*http.Request{{URL: first}}) != nil || req.Referer() != "" {
		t.Fatal("redirect policy")
	}
	if cli.CheckRedirect(&http.Request{URL: first}, []*http.Request{{URL: ticket}}) == nil {
		t.Fatal("redirect out of CDN")
	}
	for _, input := range []string{link, cdn + "\nextra\n", strings.Repeat("z", MaxLink+1) + "\n", "https://127.0.0.1/\n"} {
		if err := Stream(context.Background(), nil, strings.NewReader(input), io.Discard); !errors.Is(err, ErrLink) {
			t.Fatal("bad pipe request", err)
		}
	}
}

type roundTrip func(*http.Request) (*http.Response, error)

func (fn roundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return fn(r) }

func stub(t *testing.T, body []byte) *Service {
	t.Helper()
	s := New(nil)
	s.newClient = func() *http.Client {
		return &http.Client{Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
			if r.URL.String() != link || r.Method != "GET" || r.Header.Get("Cookie") != "" || r.Header.Get("Authorization") != "" {
				t.Error("unexpected outbound request", r.URL.Host)
			}
			return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": {"application/octet-stream"}}, Request: r, ContentLength: int64(len(body)), Body: io.NopCloser(bytes.NewReader(body))}, nil
		})}
	}
	return s
}

func prepare(s *Service, data string) *httptest.ResponseRecorder {
	req := httptest.NewRequest("POST", "/api/release", strings.NewReader(data))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Cookie", "private")
	req.Header.Set("Authorization", "private")
	w := httptest.NewRecorder()
	s.Prepare(w, req)
	return w
}

func TestBrowserTicketStreaming(t *testing.T) {
	data := bytes.Repeat([]byte{0, 1, 2, 3, 4, 255}, 100000)
	s := stub(t, data)
	for _, input := range []string{`{"url":"https://example.com"}`, `{"url":"` + link + `","extra":"field"}`, `{}{}`, strings.Repeat("X", 8500)} {
		if w := prepare(s, input); w.Code != 400 {
			t.Fatal(w.Code)
		}
	}
	input := `{"url":"` + link + `"}`
	w := prepare(s, input)
	var info ticket
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &info) != nil || info.Name != "file.zip" || info.Size != int64(len(data)) || info.Workers != 1 || len(info.Path) != len("/download/")+32 || strings.Contains(w.Body.String(), link) {
		t.Fatal(w.Code, w.Body.String())
	}
	get := func(site string) *httptest.ResponseRecorder {
		req := httptest.NewRequest("GET", info.Path, nil)
		req.Header.Set("Sec-Fetch-Site", site)
		out := httptest.NewRecorder()
		s.ServeFile(out, req)
		return out
	}
	if get("cross-site").Code != 403 {
		t.Fatal("cross-origin")
	}
	out := get("same-origin")
	if out.Code != 200 || !bytes.Equal(out.Body.Bytes(), data) || !strings.HasPrefix(out.Header().Get("Content-Disposition"), "attachment") {
		t.Fatal(out.Code)
	}
	if get("same-origin").Code != 404 {
		t.Fatal("ticket reused")
	}
}

func TestAbandonedDownloadsBounded(t *testing.T) {
	s := stub(t, []byte("test"))
	req := `{"url":"` + link + `"}`
	var pending []string
	for range 2 {
		var info ticket
		w := prepare(s, req)
		if json.Unmarshal(w.Body.Bytes(), &info) != nil {
			t.Fatal(w.Code)
		}
		pending = append(pending, info.Path)
	}
	if prepare(s, req).Code != 429 {
		t.Fatal("too many tasks")
	}
	for _, p := range pending {
		s.take(p).close()
	}
	end := time.Now().Add(2 * time.Second)
	for len(s.slots) > 0 && time.Now().Before(end) {
		time.Sleep(time.Millisecond)
	}
	if len(s.slots) > 0 {
		t.Fatal("abandoned worker")
	}
}
