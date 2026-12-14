package save

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const asset = "https://github.com/example/project/releases/download/v1/test.zip"

type transport func(*http.Request) *http.Response

func (f transport) RoundTrip(req *http.Request) (*http.Response, error) { return f(req), nil }

func read(t *testing.T, path string) []byte {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

// ServeContent honors both the client's Range and If-Match.
func serve(req *http.Request, data []byte, tag string, limit int64) *http.Response {
	w := httptest.NewRecorder()
	w.Header().Set("Content-Type", "application/octet-stream")
	if tag != "" {
		w.Header().Set("ETag", tag)
	}
	http.ServeContent(w, req, "test.zip", time.Time{}, bytes.NewReader(data))
	resp := w.Result()
	if limit > 0 {
		resp.Body = io.NopCloser(io.LimitReader(resp.Body, limit))
	}
	return resp
}

func TestResumeAndValidation(t *testing.T) {
	path := filepath.Join(t.TempDir(), "测试.zip")
	const part = ".ga.part"
	const originalTag = `"v1"`
	tag := originalTag
	data := bytes.Repeat([]byte("the correct payload"), 38000)
	var requests []string
	var progress bytes.Buffer
	limit := int64(32 << 10)
	client := &http.Client{Transport: transport(func(req *http.Request) *http.Response {
		requests = append(requests, req.Header.Get("Range")+" "+req.Header.Get("If-Match"))
		return serve(req, data, tag, limit)
	})}
	run := func() error { return Download(context.Background(), client, asset, path, 1, &progress) }
	// Fail twice. Each new checkpoint must include the previous prefix.
	for i := 1; i <= 2; i++ {
		if err := run(); err == nil || !strings.Contains(err.Error(), "续传") {
			t.Fatal(err)
		}
		if _, err := os.Lstat(path); !os.IsNotExist(err) {
			t.Fatal("published incomplete file")
		}
		if !bytes.HasPrefix(read(t, path+part), data[:i*int(limit)]) {
			t.Fatal("lost bytes in checkpoint")
		}
	}
	previous := read(t, path+part)
	requests = nil
	if err := Download(context.Background(), client, asset+"2", path, 1, nil); !errors.Is(err, errCheckpoint) || len(requests) != 0 {
		t.Fatal("incorrect source accepted", err, requests)
	}
	limit = 0
	tag = `"v2"`
	if err := run(); err == nil || !bytes.Equal(read(t, path+part), previous) {
		t.Fatal("changed validator accepted", err)
	}
	if len(requests) != 1 || !strings.HasSuffix(requests[0], " "+originalTag) || strings.HasPrefix(requests[0], "bytes=0-") {
		t.Fatal(requests)
	}
	tag = originalTag
	data = data[:len(data)-1]
	if err := run(); err == nil || !bytes.Equal(read(t, path+part), previous) {
		t.Fatal("changed size accepted", err)
	}
	data = data[:len(data)+1]
	previous[3] ^= 1
	if err := os.WriteFile(path+part, previous, 0600); err != nil {
		t.Fatal(err)
	}
	requests = nil
	if err := run(); !errors.Is(err, errCheckpoint) || len(requests) != 0 {
		t.Fatal("corrupt checkpoint accepted", err)
	}
	previous[3] ^= 1
	if err := os.WriteFile(path+part, previous, 0600); err != nil {
		t.Fatal(err)
	}
	if err := run(); err != nil {
		t.Fatal(err)
	}
	if len(requests) == 0 || !strings.Contains(progress.String(), "已校验") || !strings.Contains(progress.String(), "本次平均") || !bytes.Equal(read(t, path), data) {
		t.Fatal("invalid result", requests)
	}
	if entries, err := os.ReadDir(filepath.Dir(path)); err != nil || len(entries) != 1 {
		t.Fatal("temporary files remaining", entries, err)
	}
}

func TestExclusivePublication(t *testing.T) {
	for _, late := range []bool{false, true} {
		t.Run(fmt.Sprint(late), func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "result.zip")
			existing := func() {
				if err := os.WriteFile(path, []byte("existing"), 0600); err != nil {
					t.Fatal(err)
				}
			}
			if !late {
				existing()
			}
			client := &http.Client{Transport: transport(func(req *http.Request) *http.Response {
				if !late {
					t.Fatal("should reject before transfer")
				}
				existing()
				return serve(req, []byte("new content"), "", 0)
			})}
			err := Download(context.Background(), client, asset, path, 4, nil)
			if err == nil || string(read(t, path)) != "existing" {
				t.Fatal(err)
			}
		})
	}
}

func TestSymlinksRejected(t *testing.T) {
	d := t.TempDir()
	original := filepath.Join(d, "existing")
	if err := os.WriteFile(original, []byte("do not write"), 0600); err != nil {
		t.Fatal(err)
	}
	alias := filepath.Join(d, "link")
	if err := os.Symlink(original, alias); err != nil {
		t.Skip("symlinks are not available")
	}
	base := filepath.Join(d, "existing-target")
	if err := os.Symlink(original, base+".ga.part"); err != nil {
		t.Fatal(err)
	}
	dirLink := filepath.Join(d, "sub")
	if err := os.Symlink(d, dirLink); err != nil {
		t.Fatal(err)
	}
	client := &http.Client{Transport: transport(func(*http.Request) *http.Response { t.Fatal("link was followed"); return nil })}
	for _, path := range []string{alias, base, filepath.Join(dirLink, "out")} {
		if err := Download(context.Background(), client, asset, path, 1, nil); err == nil {
			t.Fatal("link accepted")
		}
	}
	if string(read(t, original)) != "do not write" {
		t.Fatal("target was changed")
	}
}

func TestNoCheckpointForWeakETag(t *testing.T) {
	dir := t.TempDir()
	client := &http.Client{Transport: transport(func(req *http.Request) *http.Response {
		return serve(req, bytes.Repeat([]byte{1}, 128<<10), `W/"tag"`, 2048)
	})}
	err := Download(context.Background(), client, asset, filepath.Join(dir, "file.zip"), 1, nil)
	if err == nil {
		t.Fatal("short transfer accepted")
	}
	if entries, _ := os.ReadDir(dir); len(entries) != 0 {
		t.Fatal("unusable checkpoint", entries)
	}
}

func TestMeter(t *testing.T) {
	var log bytes.Buffer
	m := meter{dest: io.Discard, report: &log, last: time.Now().Add(-time.Second), total: 200}
	_, err := m.Write(make([]byte, 100))
	if err != nil || !strings.Contains(log.String(), "50.0%") || !strings.Contains(log.String(), "MiB/s") {
		t.Fatal(log.String(), err)
	}
}
