package release

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/save"
)

const apiBase = "https://api.github.com/repos/owner/my-repo/releases/"
const releaseData = `{"tag_name":"v1.2","assets":[{"id":42,"name":"file.zip","browser_download_url":"` + link + `","state":"uploaded","digest":%q}]}`

func reply(r *http.Request, code int, body string) *http.Response {
	return &http.Response{Request: r, StatusCode: code, Header: make(http.Header), ContentLength: int64(len(body)), Body: io.NopCloser(strings.NewReader(body))}
}

func TestFallbackRangeAndHeaders(t *testing.T) {
	const latest = "https://github.com/owner/my-repo/releases/latest/download/file.zip"
	for _, source := range []string{link, latest} {
		metadata := apiBase + "tags/v1.2"
		if source == latest {
			metadata = apiBase + "latest"
		}
		cli := Client(nil)
		var calls int
		cli.Transport = restricted{RoundTripper: roundTrip(func(r *http.Request) (*http.Response, error) {
			calls++
			for _, header := range []string{"Referer", "Authorization", "Cookie"} {
				if r.Header.Get(header) != "" {
					t.Fatalf("unexpected %s header", header)
				}
			}
			if r.URL.Host == apiHost && (r.Header.Get("Range") != "" || r.Header.Get("If-Match") != "") {
				t.Fatal("range headers sent to API")
			}
			switch r.URL.String() {
			case source:
				return reply(r, 503, ""), nil
			case metadata:
				if r.Header.Get("Accept") != "application/vnd.github+json" {
					t.Fatal("not metadata")
				}
				return reply(r, 200, fmt.Sprintf(releaseData, "")), nil
			case apiBase + "assets/42":
				if r.Header.Get("Accept") != "application/octet-stream" {
					t.Fatal("not asset")
				}
				resp := reply(r, 302, "")
				resp.Header.Set("Location", cdn)
				return resp, nil
			case cdn:
				if r.Header.Get("Range") != "bytes=7-" || r.Header.Get("If-Match") != `"tag"` {
					t.Fatal("lost range headers")
				}
				return reply(r, 206, "data"), nil
			}
			t.Fatalf("unexpected destination %s", r.URL.Host)
			return nil, ErrLink
		})}
		req, _ := http.NewRequest("GET", source, nil)
		req.Header.Set("Range", "bytes=7-")
		req.Header.Set("If-Match", `"tag"`)
		req.Header.Set("Authorization", "secret")
		req.Header.Set("Cookie", "secret")
		req.Header.Set("Referer", "https://example.org")
		resp, err := cli.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if calls != 4 || resp.StatusCode != 206 {
			t.Fatalf("calls=%d status=%d", calls, resp.StatusCode)
		}
	}
}

func TestFallbackSavedDigest(t *testing.T) {
	// Exercise the regular 4-way path, including redirect reuse and final
	// publication of the complete file, with no external network requests.
	const size = 4 << 20
	file := strings.Repeat("ABCD", size/4)
	for _, corrupt := range []bool{false, true} {
		hash := sha256.Sum256([]byte(file))
		if corrupt {
			hash[0] ^= 1
		}
		var apiCalls, chunks atomic.Int32
		cli := Client(nil)
		cli.Transport = restricted{RoundTripper: roundTrip(func(r *http.Request) (*http.Response, error) {
			switch r.URL.String() {
			case link:
				return nil, errors.New("timeout")
			case apiBase + "tags/v1.2":
				apiCalls.Add(1)
				return reply(r, 200, fmt.Sprintf(releaseData, fmt.Sprintf("sha256:%x", hash))), nil
			case apiBase + "assets/42":
				apiCalls.Add(1)
				resp := reply(r, 302, "")
				resp.Header.Set("Location", cdn)
				return resp, nil
			case cdn:
				var start, end int
				_, err := fmt.Sscanf(r.Header.Get("Range"), "bytes=%d-%d", &start, &end)
				if err != nil || start > 0 && r.Header.Get("If-Match") != `"tag"` {
					t.Error("missing range or ETag")
					return nil, ErrLink
				}
				chunks.Add(1)
				resp := reply(r, 206, file[start:end+1])
				resp.Header.Set("ETag", `"tag"`)
				resp.Header.Set("Content-Range", fmt.Sprintf("bytes %d-%d/%d", start, end, size))
				return resp, nil
			}
			return nil, ErrLink
		})}
		dest := filepath.Join(t.TempDir(), "file.zip")
		var report bytes.Buffer
		err := save.Download(context.Background(), cli, link, dest, 4, &report)
		if apiCalls.Load() != 2 || chunks.Load() != 4 || strings.Contains(report.String(), "private") {
			t.Fatal("ticket not reused or exposed", err)
		}
		if corrupt {
			if err == nil || !strings.Contains(err.Error(), "SHA-256") {
				t.Fatal("bad digest accepted", err)
			}
			if _, e := os.Stat(dest); !os.IsNotExist(e) {
				t.Fatal("bad file published")
			}
		} else if data, e := os.ReadFile(dest); err != nil || e != nil || string(data) != file {
			t.Fatal("wrong file", err, e)
		}
	}
}

func TestFallbackPolicy(t *testing.T) {
	if !ValidLink(link) || ValidLink(cdn) || ValidLink(apiBase+"assets/42") {
		t.Fatal("unexpected public link policy")
	}
	for _, status := range []int{200, 401, 403, 404, 416, 429, 501} {
		cli := Client(nil)
		cli.Transport = restricted{RoundTripper: roundTrip(func(r *http.Request) (*http.Response, error) {
			if r.URL.String() != link {
				t.Fatal("unnecessary API request")
			}
			return reply(r, status, ""), nil
		})}
		resp, err := cli.Get(link)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != status {
			t.Error("wrong status", resp.StatusCode)
		}
	}
	for _, bad := range []string{link, strings.Replace(cdn, "release-assets.", "raw.", 1), strings.Replace(cdn, "sig=", "n=", 1), "https://example.org/"} {
		cli := Client(nil)
		cli.Transport = restricted{RoundTripper: roundTrip(func(r *http.Request) (*http.Response, error) {
			switch r.URL.String() {
			case link:
				return nil, errors.New("timeout")
			case apiBase + "tags/v1.2":
				return reply(r, 200, fmt.Sprintf(releaseData, "")), nil
			case apiBase + "assets/42":
				resp := reply(r, 302, "")
				resp.Header.Set("Location", bad)
				return resp, nil
			}
			t.Fatal("followed untrusted redirect")
			return nil, ErrLink
		})}
		if _, err := cli.Get(link); !errors.Is(err, errTicket) || strings.Contains(err.Error(), "private") {
			t.Fatal("bad redirect accepted or leaked")
		}
	}
}

func TestFallbackRejectsWrongAsset(t *testing.T) {
	meta := fmt.Sprintf(releaseData, "")
	p := strings.Split("owner/my-repo/releases/download/v1.2/file.zip", "/")
	for _, bad := range []string{
		strings.Replace(meta, "v1.2", "v1.1", 1),
		strings.Replace(meta, "/owner/", "/foreign/", 1),
		strings.Replace(meta, "/file.zip", "/wrong.zip", 1),
		strings.Replace(meta, "uploaded", "new", 1),
		strings.Replace(meta, "42", "0", 1),
		strings.Replace(meta, `"assets"`, `"draft":true,"assets"`, 1),
		meta + "garbage",
	} {
		if _, err := lookupAsset(strings.NewReader(bad), p); err == nil {
			t.Error("accepted unrelated metadata")
		}
	}
}
