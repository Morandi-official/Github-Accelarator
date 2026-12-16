// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/save"
	"github.com/Morandi-official/Github-Accelarator/internal/segments"
)

func TestTicketAndAttachmentErrors(t *testing.T) {
	for _, tc := range []struct {
		name               string
		apiFirst, noTicket bool
		failure, want      error
	}{
		{"API unavailable", true, true, nil, segments.ErrTicket},
		{"CLI fallback unavailable", false, true, nil, segments.ErrTicket},
		{"API redirect timeout", true, false, route.ErrReleaseTCPTimeout, segments.ErrAssetTimeout},
		{"CLI redirect timeout", false, false, route.ErrReleaseTCPTimeout, segments.ErrAssetTimeout},
		{"other CDN error", true, false, io.EOF, segments.ErrAsset},
	} {
		t.Run(tc.name, func(t *testing.T) {
			calls := 0
			cli := downloadClient(nil, tc.apiFirst)
			cli.Transport = restricted{preferAPI: tc.apiFirst, RoundTripper: roundTrip(func(r *http.Request) (*http.Response, error) {
				switch r.URL.String() {
				case link:
					return nil, errors.New("web unavailable")
				case apiBase + "tags/v1.2":
					if tc.noTicket {
						return nil, errors.New("private API details")
					}
					return reply(r, 200, fmt.Sprintf(releaseData, "")), nil
				case apiBase + "assets/42":
					resp := reply(r, 302, "")
					resp.Header.Set("Location", cdn)
					return resp, nil
				case cdn:
					calls++
					return nil, fmt.Errorf("private URL %s: %w", cdn, tc.failure)
				default:
					t.Fatal("unexpected destination")
					return nil, ErrLink
				}
			})}
			file := filepath.Join(t.TempDir(), "file.zip")
			var report strings.Builder
			err := save.Download(context.Background(), cli, link, file, 4, &report)
			if err != tc.want || strings.Contains(err.Error()+report.String(), "private") {
				t.Fatal("wrong error stage or exposed URL")
			}
			if tc.noTicket && calls != 0 || !tc.noTicket && calls != 1 {
				t.Fatalf("unexpected CDN attempts: %d", calls)
			}
			if _, err := os.Stat(file); !os.IsNotExist(err) {
				t.Fatal("published unavailable download")
			}
		})
	}
}

// If a resumable body stalls and the reconnect exhausts the network, retain
// the verified prefix and stop instead of repeatedly fetching the same URL.
func TestTimeoutKeepsRangeCheckpoint(t *testing.T) {
	const prefix, suffix = "prefix", "finish"
	const data = prefix + suffix
	digest := fmt.Sprintf("sha256:%x", sha256.Sum256([]byte(data)))
	file := filepath.Join(t.TempDir(), "file.zip")
	cli := APIClient(nil)
	calls := 0
	cli.Transport = restricted{preferAPI: true, RoundTripper: roundTrip(func(r *http.Request) (*http.Response, error) {
		switch r.URL.String() {
		case apiBase + "tags/v1.2":
			return reply(r, 200, fmt.Sprintf(releaseData, digest)), nil
		case apiBase + "assets/42":
			resp := reply(r, 302, "")
			resp.Header.Set("Location", cdn)
			return resp, nil
		case cdn:
			calls++
			var resp *http.Response
			if calls == 1 {
				resp = reply(r, 206, prefix)
				resp.Header.Set("Content-Range", "bytes 0-11/12")
				resp.ContentLength = 12
			} else {
				if span := r.Header.Get("Range"); (span != "bytes=6-11" && span != "bytes=6-") || r.Header.Get("If-Match") != "\"tag\"" {
					t.Fatal("unsafe resumption")
				}
				if calls == 2 {
					return nil, route.ErrReleaseTCPTimeout
				}
				resp = reply(r, 206, suffix)
				resp.Header.Set("Content-Range", "bytes 6-11/12")
			}
			resp.Header.Set("ETag", "\"tag\"")
			return resp, nil
		}
		t.Fatal("unexpected destination")
		return nil, ErrLink
	})}
	err := save.Download(context.Background(), cli, link, file, 1, io.Discard)
	if !errors.Is(err, segments.ErrAssetTimeout) || calls != 2 {
		t.Fatalf("expected terminal failure on second call, got %d calls, %v", calls, err)
	}
	if err = save.Download(context.Background(), cli, link, file, 1, io.Discard); err != nil {
		t.Fatal(err)
	}
	if got, err := os.ReadFile(file); err != nil || string(got) != data || calls != 3 {
		t.Fatalf("resumed content mismatch, calls=%d, err=%v", calls, err)
	}
}
