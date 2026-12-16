// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/netip"
	"strings"
	"testing"
)

type metaTransport func(*http.Request) (*http.Response, error)

func (f metaTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestGitHubMetaTrustedPrefixesOnly(t *testing.T) {
	const body = `{
		"web":["20.205.243.166/32","20.205.243.166/32","140.82.112.0/20","20.205.243.166/24","::ffff:20.205.243.166/128","198.51.0.0/16"],
		"api":["2606:50c0::/32","127.0.0.73/32","198.18.0.0/15","10.8.8.8/32","wrong","32.0.0.0/8","2606::/16"],
		"git":["20.27.177.113/32"]
	}`
	web, api := readMeta(context.Background(), metaTransport(func(req *http.Request) (*http.Response, error) {
		if req.URL.String() != "https://api.github.com/meta" || req.Method != "GET" || req.Header.Get("Authorization") != "" || req.Header.Get("Cookie") != "" || req.Header.Get("User-Agent") == "" {
			t.Fatalf("unexpected meta request: %v", req)
		}
		return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": []string{"application/json; charset=utf-8"}}, Body: io.NopCloser(strings.NewReader(body))}, nil
	}))
	if len(web) != 2 || web[0].String() != "20.205.243.166/32" || web[1].String() != "140.82.112.0/20" || len(api) != 1 || api[0].String() != "2606:50c0::/32" {
		t.Fatalf("unsafe metadata web %v api %v", web, api)
	}
}

func TestGitHubMetaFailureDoesNotCreateCandidates(t *testing.T) {
	const body = `{"web":["20.205.243.166/32"]}`
	for _, tc := range []struct {
		code     int
		ct, body string
	}{
		{302, "application/json", body},
		{403, "application/json", body},
		{200, "text/html", body},
		{200, "application/json", body + "{}"},
		{200, "application/json", body + strings.Repeat(" ", 512<<10)},
		{0, "", ""},
	} {
		calls := 0
		web, api := readMeta(context.Background(), metaTransport(func(req *http.Request) (*http.Response, error) {
			calls++
			if tc.code == 0 {
				return nil, errors.New("offline")
			}
			return &http.Response{StatusCode: tc.code, Header: http.Header{"Content-Type": []string{tc.ct}, "Location": []string{"https://other.test"}}, Body: io.NopCloser(strings.NewReader(tc.body))}, nil
		}))
		if len(web)+len(api) != 0 || calls != 1 {
			t.Fatalf("unexpected results %v %v calls %d", web, api, calls)
		}
	}
	for _, ip := range []netip.Addr{{}, netip.MustParseAddr("127.0.0.73"), netip.MustParseAddr("198.18.0.1")} {
		if web, api := GitHubMeta(context.Background(), ip); len(web)+len(api) != 0 {
			t.Fatalf("accepted %v", ip)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if web, api := GitHubMeta(ctx, netip.MustParseAddr("20.205.243.168")); len(web)+len(api) != 0 {
		t.Fatal("used stale network")
	}
}
