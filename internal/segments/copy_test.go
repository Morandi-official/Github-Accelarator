package segments

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const tag = `"f37c02ae-strong"`

func file(n int) []byte {
	data := make([]byte, n)
	for i := range data {
		data[i] = byte(i ^ i>>8 ^ i>>16 ^ i>>24)
	}
	return data
}

func rangeFor(t *testing.T, r *http.Request, size int) (int, int) {
	t.Helper()
	if r.Method != "GET" || r.Header.Get("Accept-Encoding") != "identity" || r.Header.Get("Authorization") != "" || r.Header.Get("Cookie") != "" {
		t.Errorf("unexpected headers %v", r.Header)
	}
	var start, end int
	value := r.Header.Get("Range")
	n, _ := fmt.Sscanf(value, "bytes=%d-%d", &start, &end)
	if n == 1 && strings.HasSuffix(value, "-") {
		end = size - 1
	} else if n != 2 {
		t.Errorf("invalid range: %q", value)
		return 0, 0
	}
	if start < 0 || start >= size || end < start {
		t.Errorf("range outside file: %q", value)
		return 0, 0
	}
	return start, min(size, end+1)
}

func sendHeader(w http.ResponseWriter, start, end, size int, etag string) {
	h := w.Header()
	h.Set("Content-Type", "application/octet-stream")
	if etag != "" {
		h.Set("ETag", etag)
	}
	h.Set("Content-Range", fmt.Sprintf("bytes %d-%d/%d", start, end-1, size))
	h.Set("Content-Length", strconv.Itoa(end-start))
	w.WriteHeader(http.StatusPartialContent)
}

// Measure the client's outstanding requests, not the number of server
// goroutines. The client can consume the final byte and send another
// request while the previous handler is still returning from Write.
type measuredTransport struct {
	http.RoundTripper
	active, peak *atomic.Int64
}

func (tr measuredTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	if r.URL.Path != "/asset" {
		return tr.RoundTripper.RoundTrip(r)
	}
	n := tr.active.Add(1)
	for old := tr.peak.Load(); n > old && !tr.peak.CompareAndSwap(old, n); old = tr.peak.Load() {
	}
	resp, err := tr.RoundTripper.RoundTrip(r)
	if err != nil {
		tr.active.Add(-1)
		return nil, err
	}
	resp.Body = measuredBody{resp.Body, sync.OnceFunc(func() { tr.active.Add(-1) })}
	return resp, nil
}

type measuredBody struct {
	io.ReadCloser
	done func()
}

func (r measuredBody) Close() error { defer r.done(); return r.ReadCloser.Close() }

func TestRateLimitedTransfer(t *testing.T) {
	// Synthetic per-response bottleneck. Assert bytes, requests and actual
	// concurrency; timing is informational because CI may be contended.
	data := file(8 * blockSize)
	for _, workers := range []int{1, 0} {
		t.Run(fmt.Sprintf("workers_%d", workers), func(t *testing.T) {
			var active, peak, redirects, requests, payload atomic.Int64
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path == "/release" {
					redirects.Add(1)
					http.Redirect(w, r, "/asset?signature=private", http.StatusFound)
					return
				}
				if r.URL.Query().Get("signature") != "private" {
					t.Error("missing redirect")
				}
				requests.Add(1)
				start, end := rangeFor(t, r, len(data))
				if start > 0 && r.Header.Get("If-Match") != tag {
					t.Error("missing If-Match")
				}
				sendHeader(w, start, end, len(data), tag)
				for pos := start; pos < end; pos += step {
					time.Sleep(5 * time.Millisecond)
					n, err := w.Write(data[pos:min(pos+step, end)])
					payload.Add(int64(n))
					if err != nil {
						return
					}
				}
			}))
			defer server.Close()
			client := server.Client()
			client.Transport = measuredTransport{client.Transport, &active, &peak}
			client.Jar, _ = cookiejar.New(nil)
			url, _ := url.Parse(server.URL)
			client.Jar.SetCookies(url, []*http.Cookie{{Name: "session", Value: "private"}})
			buf := bytes.NewBuffer(make([]byte, 0, len(data)))
			calls := 0
			info := Info{}
			start := time.Now()
			err := Copy(context.Background(), client, server.URL+"/release", buf, 0, "", workers, func(i Info) error {
				if buf.Len() != 0 {
					t.Error("bytes before ready")
				}
				calls++
				info = i
				return nil
			})
			elapsed := time.Since(start)
			server.Close()
			if err != nil || !bytes.Equal(buf.Bytes(), data) || payload.Load() != int64(len(data)) {
				t.Fatal(err, buf.Len(), payload.Load())
			}
			if active.Load() != 0 {
				t.Fatalf("%d response bodies not closed", active.Load())
			}
			if calls != 1 || info.ETag != tag || !info.Resume || info.Size != int64(len(data)) || redirects.Load() != 1 {
				t.Fatal(calls, info, redirects.Load())
			}
			if workers == 1 {
				if info.Workers != 1 || requests.Load() != 1 || peak.Load() != 1 {
					t.Fatal(info, requests.Load(), peak.Load())
				}
			} else if info.Workers != 4 || requests.Load() != 8 || peak.Load() < 2 || peak.Load() > 4 {
				t.Fatal(info, requests.Load(), peak.Load())
			}
			t.Logf("%d streams, %d identical bytes in %v, %.2f MiB/s", info.Workers, buf.Len(), elapsed, float64(buf.Len())/(1<<20)/elapsed.Seconds())
		})
	}
}

func TestResumeAndRepairOnlyMissingBytes(t *testing.T) {
	const offset = 12345
	const cut = step + 137
	data := file(3*blockSize + 43210)
	var first, repair atomic.Bool
	var served atomic.Int64
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start, end := rangeFor(t, r, len(data))
		if r.Header.Get("If-Match") != tag || start < offset {
			t.Error("unsafe resume", start, r.Header)
		}
		sendHeader(w, start, end, len(data), tag)
		if start == offset && first.CompareAndSwap(false, true) {
			end = start + cut
		}
		if start == offset+cut && end == offset+blockSize {
			repair.Store(true)
		}
		n, _ := w.Write(data[start:end])
		served.Add(int64(n))
	}))
	defer server.Close()
	var dst bytes.Buffer
	ready := 0
	err := Copy(context.Background(), server.Client(), server.URL, &dst, offset, tag, 100, func(i Info) error {
		ready++
		if i.Workers != 4 || !i.Resume || i.ETag != tag || i.Size != int64(len(data)) {
			t.Error(i)
		}
		return nil
	})
	server.Close()
	if err != nil || ready != 1 || !repair.Load() || !bytes.Equal(dst.Bytes(), data[offset:]) || served.Load() != int64(len(data)-offset) {
		t.Fatal(err, ready, repair.Load(), dst.Len(), served.Load())
	}
}

func TestFallbacks(t *testing.T) {
	data := file(blockSize + 32768)
	for _, variant := range []string{"ignored", "unknown length", "weak", "missing", "unsupported", "empty"} {
		t.Run(variant, func(t *testing.T) {
			var attempts atomic.Int32
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				attempts.Add(1)
				if r.Header.Get("Range") != "" {
					switch variant {
					case "weak", "missing":
						e := ""
						if variant == "weak" {
							e = "W/" + tag
						}
						sendHeader(w, 0, blockSize, len(data), e)
						w.Write(data[:blockSize])
						return
					case "unsupported", "empty":
						w.WriteHeader(416)
						return
					}
				}
				if variant == "empty" {
					w.Header().Set("Content-Length", "0")
					return
				}
				if variant == "unknown length" {
					w.(http.Flusher).Flush()
				} else {
					w.Header().Set("Content-Length", strconv.Itoa(len(data)))
				}
				w.Write(data)
			}))
			defer server.Close()
			var dst bytes.Buffer
			var info Info
			err := Copy(context.Background(), server.Client(), server.URL, &dst, 0, "", 4, func(i Info) error { info = i; return nil })
			want := data
			if variant == "empty" {
				want = nil
			}
			size := int64(len(want))
			if variant == "unknown length" {
				size = -1
			}
			requests := int32(2)
			if variant == "ignored" || variant == "unknown length" {
				requests = 1
			}
			if err != nil || !bytes.Equal(dst.Bytes(), want) || info.Workers != 1 || info.Resume || info.Size != size || attempts.Load() != requests {
				t.Fatal(err, info, dst.Len(), attempts.Load())
			}
		})
	}
}

func TestRenewExpiredSignedURL(t *testing.T) {
	data := file(2 * blockSize)
	var redirects atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/release" {
			http.Redirect(w, r, fmt.Sprintf("/asset?signature=%d", redirects.Add(1)), 302)
			return
		}
		start, end := rangeFor(t, r, len(data))
		if start != 0 && r.URL.Query().Get("signature") == "1" {
			w.WriteHeader(403)
			return
		}
		if start > 0 && r.Header.Get("If-Match") != tag {
			t.Error("unprotected renewal")
		}
		sendHeader(w, start, end, len(data), tag)
		w.Write(data[start:end])
	}))
	defer server.Close()
	var dst bytes.Buffer
	err := Copy(context.Background(), server.Client(), server.URL+"/release", &dst, 0, "", 4, nil)
	if err != nil || !bytes.Equal(dst.Bytes(), data) || redirects.Load() != 2 {
		t.Fatal(err, redirects.Load())
	}
}

func TestInvalidOrMixedResponse(t *testing.T) {
	for _, variant := range []string{"start", "size", "length", "weak", "changed", "compressed", "ignored", "oversize", "truncated", "status", "html", "hidden html", "content range in 200", "mixed tags"} {
		t.Run(variant, func(t *testing.T) {
			var attempts atomic.Int32
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				attempts.Add(1)
				status := 206
				w.Header().Set("ETag", tag)
				w.Header().Set("Content-Range", "bytes 3-5/6")
				w.Header().Set("Content-Type", "application/octet-stream")
				payload := "abc"
				switch variant {
				case "start":
					w.Header().Set("Content-Range", "bytes 2-4/6")
				case "size":
					w.Header().Set("Content-Range", "bytes 3-5/500")
				case "length":
					w.Header().Set("Content-Length", "6")
				case "weak":
					w.Header().Set("ETag", "W/"+tag)
				case "changed":
					w.Header().Set("ETag", `"other"`)
				case "compressed":
					w.Header().Set("Content-Encoding", "gzip")
				case "ignored":
					w.Header().Del("Content-Range")
					status = 200
				case "oversize":
					payload = "abcd"
				case "truncated":
					w.Header().Set("Content-Length", "3")
					payload = ""
				case "status":
					status = 404
				case "html":
					w.Header().Set("Content-Type", "text/html; charset=utf-8")
				case "hidden html":
					w.Header().Del("Content-Range")
					status = 200
					payload = "<html>login</html>"
				case "content range in 200":
					status = 200
				case "mixed tags":
					w.Header().Add("ETag", tag)
				}
				w.WriteHeader(status)
				if variant == "oversize" {
					w.(http.Flusher).Flush()
				}
				w.Write([]byte(payload))
			}))
			defer server.Close()
			offset := int64(3)
			if variant == "hidden html" {
				offset = 0
			}
			var dst bytes.Buffer
			err := Copy(context.Background(), server.Client(), server.URL+"?signature=secret", &dst, offset, tag, 4, nil)
			if err == nil || dst.Len() > 0 || strings.Contains(err.Error(), "secret") || attempts.Load() > 3 {
				t.Fatal(err, dst.Len(), attempts.Load())
			}
		})
	}
}

func TestErrorInLaterBlockStopsSilentFirstConnection(t *testing.T) {
	for _, variant := range []string{"tag", "total", "status"} {
		t.Run(variant, func(t *testing.T) {
			firstDone := make(chan struct{})
			var closeOnce sync.Once
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				start, end := rangeFor(t, r, 2*blockSize)
				if start == 0 {
					sendHeader(w, start, end, 2*blockSize, tag)
					w.Write(make([]byte, 512))
					w.(http.Flusher).Flush()
					<-r.Context().Done()
					closeOnce.Do(func() { close(firstDone) })
					return
				}
				switch variant {
				case "tag":
					sendHeader(w, start, end, 2*blockSize, `"other"`)
				case "total":
					sendHeader(w, start, end, 3*blockSize, tag)
				case "status":
					w.WriteHeader(412)
				}
			}))
			defer server.Close()
			ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
			defer cancel()
			var dst bytes.Buffer
			err := Copy(ctx, server.Client(), server.URL, &dst, 0, "", 4, nil)
			if err == nil || ctx.Err() != nil || dst.Len() != 0 {
				t.Fatal(err, ctx.Err(), dst.Len())
			}
			select {
			case <-firstDone:
			case <-ctx.Done():
				t.Fatal("first response still blocked")
			}
		})
	}
}

type failWriter struct{ err error }

func (w failWriter) Write([]byte) (int, error) { return 0, w.err }

func TestCanceledAndFailedWrites(t *testing.T) {
	data := file(2 * blockSize)
	var attempts atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		attempts.Add(1)
		start, end := rangeFor(t, r, len(data))
		sendHeader(w, start, end, len(data), tag)
		w.Write(data[start:end])
	}))
	defer server.Close()
	sentinel := errors.New("stop")
	if err := Copy(context.Background(), server.Client(), server.URL, io.Discard, 0, "", 4, func(Info) error { return sentinel }); err != sentinel || attempts.Load() != 1 {
		t.Fatal(err, attempts.Load())
	}
	for _, err := range []error{sentinel, nil} {
		got := Copy(context.Background(), server.Client(), server.URL, failWriter{err}, 0, "", 4, nil)
		if got != sentinel && got != io.ErrShortWrite {
			t.Fatal(got)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if err := Copy(ctx, server.Client(), server.URL, io.Discard, 0, "", 4, func(Info) error { cancel(); return nil }); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestNoCredentialLeakOrUnsafeValidator(t *testing.T) {
	for _, e := range []string{"", `W/"a"`, `*`, `"a","b"`, `"a b"`, "\"a\n\""} {
		if strong(e) {
			t.Fatal(e)
		}
		if err := Copy(context.Background(), &http.Client{}, "invalid", io.Discard, 1, e, 4, nil); err == nil {
			t.Fatal("accepted", e)
		}
	}
	for _, target := range []string{"http://name:secret@localhost:1234", "invalid?token=secret", "http://%secret"} {
		err := Copy(context.Background(), &http.Client{}, target, io.Discard, 0, "", 4, nil)
		if err == nil || strings.Contains(err.Error(), "secret") {
			t.Fatal(err)
		}
	}
}

func TestSlowFirstRangeRecovery(t *testing.T) {
	// The first request stalls mid-buffer. The remaining three requests
	// simulate a 120 ms RTT and finish normally. Reuse one of their idle
	// connections to fetch only the bytes after the partial first read.
	const prefix = step + 817
	data := file(4 * blockSize)
	var served, requests, repair atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		start, end := rangeFor(t, r, len(data))
		time.Sleep(120 * time.Millisecond)
		sendHeader(w, start, end, len(data), tag)
		if start == 0 {
			n, _ := w.Write(data[:prefix])
			served.Add(int64(n))
			w.(http.Flusher).Flush()
			select {
			case <-r.Context().Done():
				return
			case <-time.After(8 * time.Second):
			}
			start = prefix
		} else if start < blockSize {
			if end != blockSize || r.Header.Get("If-Match") != tag {
				t.Error("invalid repair")
			}
			repair.Store(int64(start))
		}
		n, _ := w.Write(data[start:end])
		served.Add(int64(n))
	}))
	defer srv.Close()
	start := time.Now()
	var dst bytes.Buffer
	err := Copy(context.Background(), srv.Client(), srv.URL, &dst, 0, "", 4, nil)
	elapsed := time.Since(start)
	srv.Close()
	t.Logf("%d bytes, %d requests, %d repair offset, %s elapsed", served.Load(), requests.Load(), repair.Load(), elapsed)
	if err != nil || !bytes.Equal(dst.Bytes(), data) || served.Load() != int64(len(data)) {
		t.Fatal(err, dst.Len(), served.Load())
	}
	if requests.Load() != 5 || repair.Load() != prefix {
		t.Fatal("slow head was not repaired at the first missing byte")
	}
}

func TestLaggingRequiresClearSpareCapacity(t *testing.T) {
	makePiece := func(elapsed time.Duration) *piece {
		p := &piece{span: span{0, blockSize}, done: make(chan struct{}), elapsed: elapsed}
		if elapsed > 0 {
			close(p.done)
		}
		return p
	}
	slow := makePiece(4 * time.Second)
	fast := makePiece(100 * time.Millisecond)
	busy := makePiece(0)
	head := makePiece(0)
	for _, tc := range []struct {
		name    string
		peers   []*piece
		sent    int64
		elapsed time.Duration
		want    bool
	}{
		{"no peers", nil, 0, 20 * time.Second, false},
		{"uniformly slow", []*piece{slow, slow, slow}, 0, 5 * time.Second, false},
		{"single fast outlier", []*piece{slow, fast, slow}, 0, 5 * time.Second, false},
		{"all slots occupied", []*piece{busy, busy, busy, fast, fast, fast}, 0, 5 * time.Second, false},
		{"still starting", []*piece{fast, fast, fast}, 0, time.Second, false},
		{"nearly finished", []*piece{fast, fast, fast}, blockSize - 1024, 5 * time.Second, false},
		{"slow head", []*piece{fast, fast, fast}, step, 3 * time.Second, true},
	} {
		if got := lagging(append([]*piece{head}, tc.peers...), 4, tc.sent, tc.elapsed); got != tc.want {
			t.Errorf("%s: %v", tc.name, got)
		}
	}
}
