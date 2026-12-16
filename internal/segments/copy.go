// Package segments streams a single public GitHub asset, using validated
// HTTP ranges when available. No credentials, files or global state are used.
package segments

import (
	"bufio"
	"context"
	"errors"
	"io"
	"math"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"
)

const (
	blockSize = 1 << 20
	step      = 64 << 10
	maxOffset = math.MaxInt64
)

// Info describes the actual transfer, before the first write.
type Info struct {
	Size    int64  // full object length, or -1 if unknown
	ETag    string // a strong validator, or empty
	Workers int
	Resume  bool // ranges supported and protected by a strong validator
}

// Copy streams [offset, Size) in order. For a non-zero offset the caller must
// supply the previous strong ETag. The client must constrain HTTPS targets and
// redirects. An optional ready callback runs once before any output.
func Copy(ctx context.Context, client *http.Client, source string, dst io.Writer, offset int64, expectedETag string, workers int, ready func(Info) error) error {
	if client == nil || dst == nil || offset < 0 || ((offset > 0 || expectedETag != "") && !strong(expectedETag)) {
		return errors.New("下载参数或续传标识无效")
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if workers <= 0 {
		workers = 4
	}
	workers = min(workers, 6)
	anonymous := *client
	anonymous.Jar = nil
	t := transfer{source: source, final: source, client: &anonymous}
	first, err := t.begin(ctx, offset, expectedETag, workers)
	if err != nil {
		return err
	}
	defer first.close()
	reader := bufio.NewReaderSize(first, 512)
	// For validated parallel responses, inspect the first block in copySpan.
	// Waiting here on its body could strand every other worker on a stalled IP.
	if offset == 0 && t.info.Workers == 1 {
		signature, _ := reader.Peek(512)
		if strings.HasPrefix(http.DetectContentType(signature), "text/html") {
			return errContent
		}
	}
	if err = ctx.Err(); err != nil {
		return err
	}
	if ready != nil {
		if err = ready(t.info); err != nil {
			return err
		}
	}
	if err = ctx.Err(); err != nil {
		return err
	}
	if t.info.Size < 0 {
		_, err = io.CopyBuffer(dst, reader, make([]byte, step))
	} else if t.info.Workers == 1 {
		err = t.copySpan(ctx, ctx, span{offset, t.info.Size}, reader, first, dst, make([]byte, step))
	} else {
		err = t.parallel(ctx, offset, reader, first, dst)
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	return err
}

// copySpan retries only missing bytes. The destination is either the caller's
// writer or an ordered piece queue. A failed write is never retried.
func (t *transfer) copySpan(ctx, initial context.Context, s span, reader io.Reader, r *response, dst io.Writer, buffer []byte) error {
	for attempt := 0; ; attempt++ {
		if err := ctx.Err(); err != nil {
			return err
		}
		if r == nil {
			var err error
			requestCtx := ctx
			if attempt == 0 {
				requestCtx = initial
			}
			r, err = t.get(requestCtx, s, t.info.ETag)
			if err != nil {
				// The route already exhausted the CDN candidates, or no
				// validated ticket was available. Repeating each worker's
				// request cannot repair either failure.
				if err == ErrAssetTimeout || err == ErrTicket {
					return err
				}
				if attempt < 2 && ctx.Err() == nil {
					continue
				}
				return err
			}
			if err = validate(r, t.info.ETag); err != nil {
				r.close()
				if attempt < 2 && (r.StatusCode == 502 || r.StatusCode == 503 || r.StatusCode == 504) {
					select {
					case <-ctx.Done():
						return ctx.Err()
					case <-time.After(300 * time.Millisecond):
					}
					continue
				}
				return err
			}
			size, err := s.check(r.Response)
			if r.StatusCode != 206 || err != nil || size != t.info.Size {
				r.close()
				return errRange
			}
			reader = r
		}
		var readErr error
		for s.start < s.end {
			n, err := io.ReadFull(reader, buffer[:min(int64(len(buffer)), s.end-s.start)])
			readErr = err
			if n > 0 {
				if s.start == 0 && strings.HasPrefix(http.DetectContentType(buffer[:n]), "text/html") {
					r.close()
					return errContent
				}
				if s.start+int64(n) == s.end {
					if err = checkEOF(reader); err != nil {
						r.close()
						return err
					}
				}
				if err = ctx.Err(); err != nil {
					r.close()
					return err
				}
				written, err := dst.Write(buffer[:n])
				if err != nil {
					r.close()
					return err
				}
				if written != n {
					r.close()
					return io.ErrShortWrite
				}
				s.start += int64(n)
			}
			if readErr != nil {
				break
			}
		}
		if s.start == s.end {
			if s.start == 0 {
				readErr = checkEOF(reader)
			}
			r.close()
			return readErr
		}
		r.close()
		if attempt >= 2 || !t.info.Resume {
			return errShort
		}
		r = nil
	}
}

func checkEOF(r io.Reader) error {
	var b [1]byte
	if n, err := r.Read(b[:]); n != 0 || err != io.EOF {
		return errRange
	}
	return nil
}

// A sliding window of at most 2*workers chunks permits fast connections to
// keep working while an earlier chunk is still arriving. Only one goroutine
// writes to dst. The ring reuses at most 12 MiB of payload storage.
type piece struct {
	span
	buf     []byte
	used    int
	data    chan []byte
	initial context.Context
	stop    context.CancelFunc // only the original range, never its repair
	done    chan struct{}
	elapsed time.Duration // readable after done closes
}

func (p *piece) Write(b []byte) (int, error) {
	tail := p.used + len(b)
	copy(p.buf[p.used:tail], b)
	p.data <- p.buf[p.used:tail]
	p.used = tail
	return len(b), nil
}

// Avoid a fixed minimum download rate. A uniformly slow link should keep
// transferring without extra requests. Require completed peer samples and
// at least one idle lane before reconnecting a lagging head of the queue.
func lagging(pending []*piece, workers int, delivered int64, elapsed time.Duration) bool {
	head := pending[0]
	left := head.end - head.start - delivered
	if elapsed < 2*time.Second || len(pending) < 2 || left < blockSize/4 || len(head.data) > 0 {
		return false
	}
	var peers []time.Duration
	for _, p := range pending[1:] {
		select {
		case <-p.done:
			// Tiny tails do not provide a useful throughput baseline.
			size := p.end - p.start
			if size >= blockSize/2 {
				peers = append(peers, time.Duration(float64(p.elapsed)*blockSize/float64(size)))
			}
		default:
		}
	}
	if len(peers) < min(2, len(pending)-1) || len(pending)-len(peers) >= workers {
		return false
	}
	slices.Sort(peers)
	median := peers[len(peers)/2]
	// Leave an almost complete response alone unless switching is likely
	// to save at least a round trip and a meaningful amount of wall time.
	remaining := float64(elapsed) * float64(left) / float64(max(delivered, step))
	return elapsed >= 3*median && remaining >= float64(max(time.Second, 2*median))
}

func (t *transfer) parallel(parent context.Context, offset int64, reader io.Reader, first *response, dst io.Writer) error {
	ctx, cancel := context.WithCancelCause(parent)
	// The first HTTP request predates this team context. Interrupt its
	// pending read as well if another range fails or the sink stops.
	stop := context.AfterFunc(ctx, first.cancel)
	defer stop()
	window := 2 * t.info.Workers
	jobs := make(chan *piece, window)
	var team sync.WaitGroup
	for range t.info.Workers {
		team.Add(1)
		go func() {
			defer team.Done()
			scratch := make([]byte, step)
			for {
				select {
				case <-ctx.Done():
					return
				case p := <-jobs:
					var src io.Reader
					var r *response
					if p.start == offset {
						src, r = reader, first
					}
					start := time.Now()
					err := t.copySpan(ctx, p.initial, p.span, src, r, p, scratch)
					p.stop()
					if err != nil {
						cancel(err)
						return
					}
					p.elapsed = time.Since(start)
					close(p.done)
					close(p.data)
				}
			}
		}()
	}
	defer func() { cancel(nil); team.Wait() }()
	ticker := time.NewTicker(250 * time.Millisecond)
	defer ticker.Stop()
	switches := 0
	pending := make([]*piece, 0, window)
	next := offset
	var reuse []byte
	for next < t.info.Size || len(pending) > 0 {
		for len(pending) < window && next < t.info.Size {
			n := min(int64(blockSize), t.info.Size-next)
			if reuse == nil {
				reuse = make([]byte, n)
			}
			// At most two retries can create short reads. Each worker
			// can finish even when the consumer has already canceled.
			p := &piece{span: span{next, next + n}, buf: reuse, data: make(chan []byte, blockSize/step+3), done: make(chan struct{})}
			if next == offset {
				p.initial, p.stop = ctx, first.cancel
			} else {
				p.initial, p.stop = context.WithCancel(ctx)
			}
			reuse = nil
			pending = append(pending, p)
			jobs <- p
			next += n
		}
		current := pending[0]
		watching := ticker.C
		start := time.Now()
		var delivered int64
	reading:
		for {
			select {
			case <-ctx.Done():
				return context.Cause(ctx)
			case <-watching:
				if switches < 2 && lagging(pending, t.info.Workers, delivered, time.Since(start)) {
					// The same worker closes this response and resumes at
					// the first missing byte under the original validator.
					current.stop()
					switches++
					watching = nil
				}
			case data, ok := <-current.data:
				if !ok {
					break reading
				}
				if err := context.Cause(ctx); err != nil {
					return err
				}
				beforeWrite := time.Now()
				n, err := dst.Write(data)
				start = start.Add(time.Since(beforeWrite))
				delivered += int64(n)
				if err != nil {
					return err
				}
				if n != len(data) {
					return io.ErrShortWrite
				}
			}
		}
		reuse = current.buf
		pending = pending[1:]
	}
	return nil
}
