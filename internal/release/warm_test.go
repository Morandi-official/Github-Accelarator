// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

type warmBody struct {
	io.Reader
	closed *atomic.Bool
}

func (b warmBody) Close() error {
	b.closed.Store(true)
	return nil
}

// The warm-up must be a bodiless request to the asset host only, and its
// response must be closed so the connection returns to the idle pool.
func TestWarmAssetUsesHeadOnAssetHost(t *testing.T) {
	var got *http.Request
	var closed atomic.Bool
	warmAsset(context.Background(), roundTrip(func(r *http.Request) (*http.Response, error) {
		got = r
		return &http.Response{
			StatusCode: http.StatusNotFound,
			Header:     make(http.Header),
			Body:       warmBody{strings.NewReader("not found"), &closed},
			Request:    r,
		}, nil
	}))
	if got == nil || got.Method != http.MethodHead || got.URL.String() != "https://"+assets+"/" {
		t.Fatalf("unexpected warm request: %v", got)
	}
	if got.Header.Get("User-Agent") != "Github-Accelarator" || got.Header.Get("Accept-Encoding") != "identity" {
		t.Fatal("unexpected warm headers")
	}
	if !closed.Load() {
		t.Fatal("warm response body was not closed")
	}
}

func TestWarmAssetIgnoresFailure(t *testing.T) {
	warmAsset(context.Background(), roundTrip(func(*http.Request) (*http.Response, error) {
		return nil, errors.New("unreachable")
	}))
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	warmAsset(ctx, roundTrip(func(*http.Request) (*http.Response, error) {
		t.Fatal("canceled warm request was sent")
		return nil, nil
	}))
}

// A completed HEAD response must leave the connection reusable so the
// following redirect GET shares the same TCP connection.
func TestWarmURLLeavesConnectionIdleForRedirect(t *testing.T) {
	var requests, connections atomic.Int32
	s := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		if r.Method == http.MethodHead {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.WriteHeader(http.StatusPartialContent)
		io.WriteString(w, "x")
	}))
	s.Config.ConnState = func(_ net.Conn, state http.ConnState) {
		if state == http.StateNew {
			connections.Add(1)
		}
	}
	s.Start()
	defer s.Close()
	tr := &http.Transport{MaxIdleConnsPerHost: 2, IdleConnTimeout: 30 * time.Second}
	defer tr.CloseIdleConnections()
	warmURL(context.Background(), tr, s.URL+"/")
	req, err := http.NewRequest(http.MethodGet, s.URL+"/file", nil)
	if err != nil {
		t.Fatal(err)
	}
	resp, err := (&http.Client{Transport: tr}).Do(req)
	if err != nil {
		t.Fatal(err)
	}
	io.Copy(io.Discard, resp.Body)
	resp.Body.Close()
	if requests.Load() != 2 || connections.Load() != 1 {
		t.Fatalf("requests=%d connections=%d", requests.Load(), connections.Load())
	}
}
