// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"unicode/utf8"
)

const projectLink = "https://github.com/owner/my-repo"
const projectPath = "/repos/owner/my-repo"

func TestRepositoryLinkScope(t *testing.T) {
	for _, suffix := range []string{"", "/", "/releases", "/releases/", "/releases/latest", "/releases/latest/", "/releases/tag/v1.2", "/releases/tag/v1.2/", "/releases/tag/%E4%B8%AD"} {
		if !ValidRepository(projectLink + suffix) {
			t.Errorf("rejected %q", suffix)
		}
	}
	var calls atomic.Int32
	tr := roundTrip(func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		return reply(r, 500, ""), nil
	})
	for _, bad := range []string{
		"", link, cdn, apiBase + "latest", "http://github.com/owner/my-repo",
		"https://github.com.evil/org/repo", "https://user@github.com/u/r", "https://github.com:443/u/r",
		"https://github.com/owner", "https://github.com/-bad/repo", "https://github.com/o/%2E%2E",
		projectLink + "?token=sensitive", projectLink + "?", projectLink + "#", projectLink + "//",
		projectLink + "/issues", projectLink + "/releases/tag/", projectLink + "/releases/tag/a/b",
		projectLink + "/releases/tag/..", projectLink + "/releases/tag/%2fAdmin", projectLink + "/releases/tag/x%252f",
		projectLink + "/releases/tag/%00", projectLink + "/releases/tag/%5c", projectLink + "/releases/tag/v1%23",
		projectLink + "/releases/tag/%E2%80%AE.zip", projectLink + "/releases/tag/" + strings.Repeat("x", 241),
	} {
		got, err := lookup(context.Background(), tr, bad)
		if !errors.Is(err, errRepository) || got.Summary != "" || len(got.Assets) != 0 || ValidRepository(bad) {
			t.Error("unsafe repository accepted", bad)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := Lookup(ctx, nil, projectLink); !errors.Is(err, context.Canceled) {
		t.Error("ignored cancellation", err)
	}
	if calls.Load() != 0 {
		t.Fatal("unexpected network calls")
	}
}

func TestRepositoryAPIOnly(t *testing.T) {
	canonical := releaseAsset{ID: 42, State: "uploaded", Size: 123, Name: "file.zip", BrowserURL: link}
	pub := publication{Tag: "v1.2", Name: "Stable", Body: "Release text", Assets: []releaseAsset{canonical}}
	for _, bad := range []string{
		cdn, apiBase + "assets/42", link + "?sig=sensitive", strings.Replace(link, "/owner/", "/other/", 1),
		strings.Replace(link, "my-repo", "other-repo", 1), strings.Replace(link, "v1.2", "v1.1", 1),
		strings.Replace(link, "download/v1.2", "latest/download", 1), strings.Replace(link, "file.zip", "new.zip", 1),
		strings.Replace(link, "github.com", "example.org", 1),
	} {
		a := canonical
		a.BrowserURL = bad
		pub.Assets = append(pub.Assets, a)
	}
	a := canonical
	a.State = "new"
	pub.Assets = append(pub.Assets, a)
	a = canonical
	a.Size = -1
	pub.Assets = append(pub.Assets, a)
	data, err := json.Marshal(pub)
	if err != nil {
		t.Fatal(err)
	}
	for suffix, route := range map[string]string{"": "latest", "/releases": "latest", "/releases/latest/": "latest", "/releases/tag/v1.2": "tags/v1.2"} {
		var calls atomic.Int32
		tr := roundTrip(func(r *http.Request) (*http.Response, error) {
			calls.Add(1)
			if r.URL.Scheme != "https" || r.URL.Host != apiHost || r.Method != "GET" || r.URL.RawQuery != "" || r.URL.User != nil || r.Header.Get("Authorization") != "" || r.Header.Get("Cookie") != "" || r.Referer() != "" {
				t.Error("unexpected destination or request headers")
			}
			if _, ok := r.Context().Deadline(); !ok {
				t.Error("unbounded request")
			}
			switch r.URL.Path {
			case projectPath:
				return reply(r, 200, `{"full_name":"Owner/my-repo","description":"About project"}`), nil
			case projectPath + "/readme":
				if r.Header.Get("Accept") != "application/vnd.github.raw+json" {
					t.Error("requested rendered README")
				}
				return reply(r, 200, "# README\r\n一\n二\x00\x1b\u202e<img src='https://example.org'>"), nil
			case projectPath + "/releases/" + route:
				return reply(r, 200, string(data)), nil
			}
			t.Error("unexpected API path", r.URL.Path)
			return reply(r, 500, ""), nil
		})
		got, err := lookup(context.Background(), tr, projectLink+suffix)
		if err != nil || calls.Load() != 3 || len(got.Assets) != 1 || got.Assets[0] != (Attachment{Name: "file.zip", Link: link, Size: 123}) {
			t.Fatalf("unexpected results %v, calls %d, assets %d", err, calls.Load(), len(got.Assets))
		}
		for _, s := range []string{"Owner/my-repo", "About project", "v1.2", "Stable", "Release text", "# README\r\n一\r\n二"} {
			if !strings.Contains(got.Summary, s) {
				t.Errorf("missing %q", s)
			}
		}
		if strings.ContainsAny(got.Summary, "\x00\x1b\u202e") || strings.Contains(got.Summary, "sig=") {
			t.Error("hidden controls or ticket in summary")
		}
	}
}

func TestRepositoryPartialAndBounds(t *testing.T) {
	for _, bad := range []string{"", `{"tag_name":"v1.2","draft":true,"body":"secret"}`, `{"tag_name":"v3.1","body":"secret"}`, strings.Repeat("x", (4<<20)+1)} {
		tr := roundTrip(func(r *http.Request) (*http.Response, error) {
			switch r.URL.Path {
			case projectPath + "/readme":
				return reply(r, 200, "说明\n"+strings.Repeat("中", summaryLimit)), nil
			case projectPath + "/releases/tags/v1.2":
				if bad != "" {
					return reply(r, 200, bad), nil
				}
			}
			return reply(r, 404, "secret"), nil
		})
		got, err := lookup(context.Background(), tr, projectLink+"/releases/tag/v1.2")
		if err != nil || len(got.Assets) != 0 || !strings.Contains(got.Summary, "说明") || strings.Contains(got.Summary, "secret") || !strings.Contains(got.Summary, "已截断") || len(got.Summary) > summaryLimit || !utf8.ValidString(got.Summary) {
			t.Fatal("invalid partial response", err)
		}
	}
}

func TestRepositoryClosedRedirectsAndErrors(t *testing.T) {
	for code, want := range map[int]error{0: errAPI, 302: errAPI, 404: errMissing, 429: errQuota, 403: errQuota, 200: errFormat} {
		var calls atomic.Int32
		tr := roundTrip(func(r *http.Request) (*http.Response, error) {
			calls.Add(1)
			if code == 0 {
				return nil, errors.New("private URL")
			}
			out := reply(r, code, "private response")
			out.Header.Set("Location", cdn)
			out.Header.Set("Content-Type", "text/html")
			return out, nil
		})
		got, err := lookup(context.Background(), tr, projectLink)
		if err != want || calls.Load() != 3 || got.Summary != "" || len(got.Assets) != 0 {
			t.Error("unexpected result", code, err, calls.Load())
		}
	}
}

func TestRepositoryIdentity(t *testing.T) {
	for _, meta := range []string{`{"full_name":"other/repo"}`, `{"full_name":"owner/my-repo","private":true}`} {
		tr := roundTrip(func(r *http.Request) (*http.Response, error) {
			if r.URL.Path == projectPath {
				return reply(r, 200, meta), nil
			}
			return reply(r, 200, "unexpected plain text"), nil
		})
		got, err := lookup(context.Background(), tr, projectLink)
		if err != errFormat || got.Summary != "" || len(got.Assets) != 0 {
			t.Error("accepted unintended repository")
		}
	}
}
