package release

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/segments"
)

// Stream is for the Android application's own child process only. The
// signed address travels through a private pipe, never command arguments.
func Stream(ctx context.Context, router *route.Manager, in io.Reader, out io.Writer) error {
	b, err := io.ReadAll(io.LimitReader(in, MaxLink+2))
	if err != nil || len(b) > MaxLink+1 || !strings.HasSuffix(string(b), "\n") {
		return ErrLink
	}
	source := string(b[:len(b)-1])
	if !valid(source) {
		return ErrLink
	}
	client := Client(router)
	defer client.CloseIdleConnections()
	return segments.Copy(ctx, client, source, out, 0, "", 4, func(info segments.Info) error {
		_, err := fmt.Fprintf(out, "OK %d %d\n", info.Size, info.Workers)
		return err
	})
}

// A short-lived ticket lets the browser stream directly to disk without
// putting a signed redirect in the DOM or buffering a large Blob in JS.
type Service struct {
	newClient func() *http.Client
	slots     chan struct{}
	mu        sync.Mutex
	pending   map[string]*ticket
}
type ticket struct {
	Path    string `json:"path"`
	Name    string `json:"name"`
	Size    int64  `json:"size"`
	Workers int    `json:"workers"`
	reader  *io.PipeReader
	cancel  context.CancelFunc
	claimed chan struct{}
}

func New(router *route.Manager) *Service {
	return &Service{newClient: func() *http.Client { return Client(router) }, slots: make(chan struct{}, 2), pending: make(map[string]*ticket)}
}

func (s *Service) take(path string) *ticket {
	s.mu.Lock()
	defer s.mu.Unlock()
	t := s.pending[path]
	delete(s.pending, path)
	return t
}

func (t *ticket) close() {
	t.cancel()
	t.reader.Close()
}

func (s *Service) Prepare(w http.ResponseWriter, r *http.Request) {
	kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if kind != "application/json" {
		http.Error(w, "需要 JSON 请求", 415)
		return
	}
	ctl := http.NewResponseController(w)
	ctl.SetReadDeadline(time.Now().Add(5 * time.Second))
	var req struct {
		URL string `json:"url"`
	}
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	d.DisallowUnknownFields()
	if d.Decode(&req) != nil || d.Decode(new(any)) != io.EOF {
		http.Error(w, ErrLink.Error(), 400)
		return
	}
	ctl.SetReadDeadline(time.Time{})
	name, err := Public(req.URL)
	if err != nil {
		http.Error(w, ErrLink.Error(), 400)
		return
	}
	var nonce [16]byte
	if _, err = rand.Read(nonce[:]); err != nil {
		http.Error(w, "无法生成下载凭证", 500)
		return
	}
	select {
	case s.slots <- struct{}{}:
	default:
		http.Error(w, "已有两个下载任务，请稍后重试", 429)
		return
	}
	// The GET must outlive the POST. An abandoned preflight is cancelled
	// either by its POST or by the one-time ticket expiry below.
	ctx, cancel := context.WithCancel(context.Background())
	pr, pw := io.Pipe()
	t := &ticket{Name: name, Path: "/download/" + hex.EncodeToString(nonce[:]), reader: pr, cancel: cancel, claimed: make(chan struct{})}
	ready := make(chan segments.Info)
	failed := make(chan error, 1)
	go func() {
		defer func() { <-s.slots }()
		client := s.newClient()
		defer client.CloseIdleConnections()
		err := segments.Copy(ctx, client, req.URL, pw, 0, "", 4, func(info segments.Info) error {
			select {
			case ready <- info:
				// Do not start parallel requests until the browser accepts.
				select {
				case <-t.claimed:
					return nil
				case <-ctx.Done():
					return ctx.Err()
				}
			case <-ctx.Done():
				return ctx.Err()
			}
		})
		pw.CloseWithError(err)
		if err != nil {
			failed <- err
		}
	}()
	select {
	case <-r.Context().Done():
		t.close()
		return
	case <-time.After(70 * time.Second):
		t.close()
		http.Error(w, "准备下载超时，请稍后重试", 504)
		return
	case err := <-failed:
		t.close()
		http.Error(w, err.Error(), 502)
		return
	case info := <-ready:
		t.Size = info.Size
		t.Workers = info.Workers
	}
	s.mu.Lock()
	s.pending[t.Path] = t
	s.mu.Unlock()
	time.AfterFunc(45*time.Second, func() {
		if old := s.take(t.Path); old != nil {
			old.close()
		}
	})
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(t); err != nil {
		if old := s.take(t.Path); old != nil {
			old.close()
		}
	}
}

func (s *Service) ServeFile(w http.ResponseWriter, r *http.Request) {
	if site := r.Header.Get("Sec-Fetch-Site"); site != "" && site != "same-origin" && site != "none" {
		http.Error(w, "仅限本机面板", 403)
		return
	}
	t := s.take(r.RequestURI)
	if t == nil {
		http.Error(w, "下载链接已使用或过期，请在面板重新下载", 404)
		return
	}
	defer t.close()
	close(t.claimed)
	stop := context.AfterFunc(r.Context(), t.close)
	defer stop()
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": t.Name}))
	w.Header().Set("Accept-Ranges", "none")
	if t.Size >= 0 {
		w.Header().Set("Content-Length", strconv.FormatInt(t.Size, 10))
	}
	w.WriteHeader(http.StatusOK)
	ctl := http.NewResponseController(w)
	ctl.Flush()
	n, err := io.Copy(writer{ctl, w}, t.reader)
	ctl.SetWriteDeadline(time.Time{})
	if err != nil || (t.Size >= 0 && n != t.Size) {
		// Do not terminate a chunked response normally on a truncated transfer.
		panic(http.ErrAbortHandler)
	}
}

type writer struct {
	ctl *http.ResponseController
	dst io.Writer
}

func (w writer) Write(p []byte) (int, error) {
	if err := w.ctl.SetWriteDeadline(time.Now().Add(90 * time.Second)); err != nil && !errors.Is(err, http.ErrNotSupported) {
		return 0, err
	}
	n, err := w.dst.Write(p)
	w.ctl.SetWriteDeadline(time.Time{})
	return n, err
}
