// SPDX-License-Identifier: GPL-3.0-only
package rawfile

import (
	"context"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSavePublicFileThroughAPI(t *testing.T) {
	for _, tc := range []struct{ link, content string }{
		{base + "dir/%E6%96%87.txt", ""},
		{"https://github.com/Owner/project/blob/main/dir/文.txt", strings.Repeat("hello\x00\xff", 1<<16)},
	} {
		name, err := Name(tc.link)
		if err != nil || name != "文.txt" {
			t.Fatal("wrong suggested name", err)
		}
		path := filepath.Join(t.TempDir(), "chosen.txt")
		seen := 0
		tr := transportFunc(func(r *http.Request) (*http.Response, error) {
			seen++
			if r.URL.Scheme != "https" || r.URL.Host != api || r.Method != "GET" || r.URL.User != nil || r.Header.Get("Accept-Encoding") != "identity" {
				t.Fatal("unexpected request")
			}
			for _, key := range []string{"Cookie", "Authorization", "Referer", "Range", "If-Match"} {
				if r.Header.Get(key) != "" {
					t.Fatal("unexpected header", key)
				}
			}
			switch seen {
			case 1:
				if r.URL.Path != "/repos/Owner/project/git/trees/main:dir" {
					t.Fatal("unexpected tree path")
				}
				resp := response(200, "application/json", entry(name, tc.content))
				resp.Header.Set("Set-Cookie", "user=secret")
				return resp, nil
			case 2:
				if r.Header.Get("Accept") != rawType || r.URL.Path != "/repos/Owner/project/contents/dir/文.txt" || r.URL.Query().Get("ref") != "main" {
					t.Fatal("unexpected contents request")
				}
				resp := response(200, rawType, tc.content)
				resp.Header.Set("Content-Disposition", "attachment; filename=other.txt")
				resp.ContentLength = -1
				return resp, nil
			}
			t.Fatal("extra request")
			return nil, nil
		})
		if err := download(context.Background(), tr, tc.link, path, nil); err != nil || seen != 2 {
			t.Fatal(err, seen)
		}
		if err := download(context.Background(), tr, tc.link, path, nil); err == nil {
			t.Fatal("overwrote destination")
		}
		saved, err := os.ReadFile(path)
		files, listErr := os.ReadDir(filepath.Dir(path))
		if err != nil || listErr != nil || string(saved) != tc.content || len(files) != 1 {
			t.Fatal("incorrect output or leftover file")
		}
	}
}

func TestNoPublishOnFileFailure(t *testing.T) {
	for _, scenario := range []string{"redirect-tree", "redirect-file", "quota", "wrong-sha", "truncated", "oversized", "encoded", "partial", "multiple-types", "symlink", "lfs", "canceled"} {
		t.Run(scenario, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "test")
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			secret := "unauthorized-value"
			seen := 0
			data := strings.Repeat("content", 1<<16)
			if scenario == "lfs" {
				data = "version https://git-lfs.github.com/spec/v1\n"
			}
			tr := transportFunc(func(r *http.Request) (*http.Response, error) {
				seen++
				if r.URL.Host != api || seen > 2 {
					t.Fatal("followed redirect or retried")
				}
				if seen == 1 && scenario == "quota" {
					return response(429, "application/json", secret), nil
				}
				if seen == 1 && scenario == "redirect-tree" || seen == 2 && scenario == "redirect-file" {
					resp := response(302, "text/html", secret)
					resp.Header.Set("Location", base+"test?token="+secret)
					return resp, nil
				}
				if seen == 1 {
					item := entry("test", data)
					if scenario == "symlink" {
						item = strings.Replace(item, "100644", "120000", 1)
					}
					return response(200, "application/json", item), nil
				}
				resp := response(200, rawType, data)
				switch scenario {
				case "wrong-sha":
					resp = response(200, rawType, data[:len(data)-1]+"X")
				case "truncated":
					resp = response(200, rawType, data[:len(data)-1])
					resp.ContentLength = -1
				case "oversized":
					resp.ContentLength = maxFile + 1
				case "encoded":
					resp.Header.Set("Content-Encoding", "gzip")
				case "partial":
					resp.Header.Set("Content-Range", "bytes 0-99/100")
				case "multiple-types":
					resp.Header.Add("Content-Type", "application/json")
				case "canceled":
					cancel()
				}
				return resp, nil
			})
			err := download(ctx, tr, base+"test", path, nil)
			if err == nil || strings.Contains(err.Error(), secret) {
				t.Fatal("invalid result or leaked body")
			}
			if scenario == "canceled" && !errors.Is(err, context.Canceled) {
				t.Fatal("cancellation not propagated")
			}
			if scenario == "wrong-sha" && !strings.Contains(err.Error(), "校验") {
				t.Fatal("wrong integrity error", err)
			}
			files, listErr := os.ReadDir(filepath.Dir(path))
			if listErr != nil || len(files) != 0 {
				t.Fatal("published or staged failed download")
			}
		})
	}
}
