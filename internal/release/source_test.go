// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"bytes"
	"compress/gzip"
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/save"
)

const (
	tarEndpoint = "https://api.github.com/repos/owner/my-repo/tarball"
	tarRedirect = "https://codeload.github.com/Owner/My-Repo/legacy.tar.gz/refs/"
	tagPage     = projectLink + "/releases/tag/v1.2"
)

func sourceFixture(t *testing.T) string {
	t.Helper()
	var b bytes.Buffer
	gz := gzip.NewWriter(&b)
	if _, err := gz.Write([]byte("untouched compressed bytes")); err != nil {
		t.Fatal(err)
	}
	if err := gz.Close(); err != nil {
		t.Fatal(err)
	}
	return b.String()
}

func TestSourceExactScope(t *testing.T) {
	for _, bad := range []string{link, cdn, tarEndpoint, tarRedirect + "heads/main", projectLink + "?sig=private",
		projectLink + "/releases", projectLink + "/releases/latest", tagPage + "%2f..", tagPage + "/x",
		tagPage + "?token=private", tagPage + ".lock", projectLink + "/releases/tag/..", projectLink + "/releases/tag/bad%20ref"} {
		if _, err := SourceName(bad); err == nil {
			t.Error("bad source accepted", bad)
		}
	}
	q, _ := sourceProject(tagPage)
	ok := tarRedirect + "tags/v1.2"
	for _, bad := range []string{cdn, link, ok + "?sig=private", ok + "#", ok + "/x", tarRedirect + "heads/v1.2", tarRedirect + "tags/v2",
		strings.Replace(ok, "https:", "http:", 1), strings.Replace(ok, "codeload.", "other.", 1),
		strings.Replace(ok, "codeload.", "user@codeload.", 1), strings.Replace(ok, ".com/", ".com:443/", 1),
		strings.Replace(ok, ".com/", ".com.evil/", 1), strings.Replace(ok, "/Owner/", "/else/", 1),
		strings.Replace(ok, "/My-Repo/", "/else/", 1), strings.Replace(ok, "/tags/", "/tags/%2e%2e/", 1),
		strings.Replace(ok, "/tags/", "/tags%2f", 1)} {
		if q.acceptsArchive(bad) {
			t.Error("unsafe redirect accepted", bad)
		}
	}
	q, _ = sourceProject(projectLink)
	if q.acceptsArchive(ok) || q.acceptsArchive(tarRedirect+"heads/main/../test") {
		t.Fatal("wrong default branch")
	}
}

func TestSourceNoOverwriteOrExtract(t *testing.T) {
	data := sourceFixture(t)
	for _, tc := range []struct{ link, endpoint, target, name string }{
		{projectLink + "/", tarEndpoint, tarRedirect + "heads/main", "owner-my-repo-source.tar.gz"},
		{tagPage, tarEndpoint + "/refs/tags/v1.2", tarRedirect + "tags/v1.2", "owner-my-repo-v1.2.tar.gz"},
	} {
		name, err := SourceName(tc.link)
		if err != nil || name != tc.name {
			t.Fatal("bad default name", name, err)
		}
		dir := t.TempDir()
		path := filepath.Join(dir, name)
		calls := 0
		tr := roundTrip(func(r *http.Request) (*http.Response, error) {
			calls++
			for _, key := range []string{"Range", "Authorization", "Cookie", "If-Match", "Referer"} {
				if r.Header.Get(key) != "" {
					t.Fatal("unexpected header", key)
				}
			}
			if r.Method != "GET" || r.Header.Get("Accept-Encoding") != "identity" {
				t.Fatal("unexpected request")
			}
			switch r.URL.String() {
			case tc.endpoint:
				resp := reply(r, 302, "")
				resp.Header.Set("Location", tc.target)
				return resp, nil
			case tc.target:
				resp := reply(r, 200, data)
				resp.Header.Set("Content-Type", "application/x-gzip")
				resp.Header.Set("Content-Disposition", "attachment; filename=other.exe")
				resp.ContentLength = -1
				return resp, nil
			}
			t.Fatal("unexpected request destination")
			return nil, ErrLink
		})
		if err := saveSource(context.Background(), tr, tc.link, path, nil); err != nil {
			t.Fatal(err)
		}
		if err := saveSource(context.Background(), tr, tc.link, path, nil); err == nil {
			t.Fatal("overwrote existing file")
		}
		if err := saveSource(context.Background(), tr, tc.link, path+".exe", nil); err == nil {
			t.Fatal("unsafe output suffix")
		}
		b, err := os.ReadFile(path)
		if err != nil || string(b) != data || calls != 2 {
			t.Fatal("unexpected output", err, calls)
		}
		files, err := os.ReadDir(dir)
		if err != nil || len(files) != 1 {
			t.Fatal("unexpected files", err)
		}
	}
}

func TestSourceRejectsBadResponsesAndCancels(t *testing.T) {
	data := sourceFixture(t)
	for _, bad := range []string{"cancel", "invalid-origin", "query", "duplicate", "new-redirect", "not-gzip", "html", "short", "quota"} {
		t.Run(bad, func(t *testing.T) {
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			calls := 0
			tr := roundTrip(func(r *http.Request) (*http.Response, error) {
				calls++
				switch r.URL.String() {
				case tarEndpoint:
					resp := reply(r, 302, "")
					resp.Header.Set("Location", tarRedirect+"heads/main")
					switch bad {
					case "invalid-origin":
						resp.Header.Set("Location", cdn)
					case "query":
						resp.Header.Set("Location", tarRedirect+"heads/main?token=private")
					case "duplicate":
						resp.Header.Add("Location", cdn)
					case "quota":
						resp.StatusCode = 429
					}
					return resp, nil
				case tarRedirect + "heads/main":
					resp := reply(r, 200, data)
					resp.Header.Set("Content-Type", "application/gzip")
					switch bad {
					case "cancel":
						cancel()
					case "new-redirect":
						resp.StatusCode = 302
						resp.Header.Set("Location", cdn)
					case "not-gzip":
						resp = reply(r, 200, strings.Repeat("x", 64))
						resp.Header.Set("Content-Type", "application/gzip")
					case "html":
						resp.Header.Set("Content-Type", "text/html")
					case "short":
						resp.ContentLength += 10
					default:
						t.Fatal("followed untrusted response")
					}
					return resp, nil
				}
				t.Fatal("unexpected target")
				return nil, ErrLink
			})
			dir := t.TempDir()
			var log bytes.Buffer
			err := saveSource(ctx, tr, projectLink, filepath.Join(dir, "out.tar.gz"), &log)
			if err == nil || strings.Contains(err.Error()+log.String(), "private") || calls < 1 || calls > 2 {
				t.Fatal("bad response accepted or leaked", err, calls)
			}
			if bad == "cancel" && !errors.Is(err, context.Canceled) {
				t.Fatal("cancel ignored", err)
			}
			if bad == "quota" && !errors.Is(err, errQuota) {
				t.Fatal("quota failure hidden", err)
			}
			files, e := os.ReadDir(dir)
			if e != nil || len(files) > 0 {
				t.Fatal("staged or published data left on disk", files, e)
			}
		})
	}
}

func TestDesktopAPIClient(t *testing.T) {
	for _, mode := range []string{"healthy", "quota", "unsafe-ticket", "digest-fallback"} {
		t.Run(mode, func(t *testing.T) {
			client := APIClient(nil)
			transport := client.Transport.(restricted)
			web, api, cdnCalls := 0, 0, 0
			transport.RoundTripper = roundTrip(func(r *http.Request) (*http.Response, error) {
				switch r.URL.String() {
				case apiBase + "tags/v1.2":
					api++
					if mode == "quota" {
						return reply(r, 429, ""), nil
					}
					digest := ""
					if mode == "digest-fallback" {
						digest = "sha256:" + strings.Repeat("0", 64)
					}
					return reply(r, 200, fmt.Sprintf(releaseData, digest)), nil
				case apiBase + "assets/42":
					api++
					if mode == "digest-fallback" {
						return reply(r, 503, ""), nil
					}
					resp := reply(r, 302, "")
					resp.Header.Set("Location", cdn)
					if mode == "unsafe-ticket" {
						resp.Header.Set("Location", "https://example.com/not-a-ticket")
					}
					return resp, nil
				case link:
					web++
					if api == 0 || (mode != "quota" && mode != "digest-fallback") {
						t.Fatal("unnecessary website request")
					}
					return reply(r, 200, "payload"), nil
				case cdn:
					cdnCalls++
					return reply(r, 200, "payload"), nil
				}
				t.Fatal("unexpected destination")
				return nil, ErrLink
			})
			client.Transport = transport
			path := filepath.Join(t.TempDir(), "test.zip")
			err := save.Download(context.Background(), client, link, path, 4, nil)
			switch mode {
			case "healthy":
				if err != nil || api != 2 || web != 0 || cdnCalls != 1 {
					t.Fatal(err, api, web, cdnCalls)
				}
			case "quota":
				if err != nil || api != 1 || web != 1 {
					t.Fatal(err, api, web)
				}
			case "unsafe-ticket":
				if err == nil || web != 0 || cdnCalls != 0 {
					t.Fatal(err, api, web, cdnCalls)
				}
			case "digest-fallback":
				if err == nil || !strings.Contains(err.Error(), "SHA-256") || web != 1 {
					t.Fatal("digest lost", err)
				}
			}
		})
	}
}
