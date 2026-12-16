// SPDX-License-Identifier: GPL-3.0-only

// Package diaglog keeps short-lived, local diagnostics for desktop mode.
// Its inputs must be application-generated status text, never request URLs,
// user input, HTTP headers, credentials or unrestricted OS errors.
package diaglog

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"sync"
	"sync/atomic"
	"time"
)

const (
	segmentSize = 1 << 20
	segments    = 9
	status      = segments // one extra 1 MiB slot
	retention   = 24 * time.Hour
	interval    = 10 * time.Second
	stamp       = "2006-01-02T15:04:05.000Z"
	maxEvent    = 2048
	queueSize   = 512
)

var (
	errUnavailable = errors.New("诊断目录不可用，已停用落盘记录")
	errMissing     = errors.New("没有可用的运行快照")
)

type openMode uint8

const (
	readStatus openMode = iota
	readEvents
	writeAll
)

// All I/O uses already-open, validated handles. Never reopen a name to
// truncate, rotate or delete a file, even while cleaning up after errors.
type files struct {
	dir   []*os.File
	slots [segments + 1]*os.File
}

func (f *files) close() {
	for _, file := range f.slots {
		if file != nil {
			file.Close()
		}
	}
	for i := len(f.dir) - 1; i >= 0; i-- {
		f.dir[i].Close()
	}
}

func (f *files) read(i int) ([]byte, error) {
	data, err := io.ReadAll(io.NewSectionReader(f.slots[i], 0, segmentSize+1))
	if err != nil || len(data) > segmentSize {
		return nil, errUnavailable
	}
	return data, nil
}

func (f *files) write(i, offset int, data []byte) error {
	if offset < 0 || offset+len(data) > segmentSize {
		return errUnavailable
	}
	file := f.slots[i]
	if offset == 0 {
		if err := file.Truncate(0); err != nil {
			return errUnavailable
		}
	}
	if len(data) != 0 {
		n, err := file.WriteAt(data, int64(offset))
		if err != nil || n != len(data) {
			return errUnavailable
		}
	}
	return nil
}

type message struct {
	at   time.Time
	text string
}

type segment struct {
	first, last time.Time
	size        int
}

type Recorder struct {
	files      *files
	queue      chan message
	pending    atomic.Pointer[message]
	dropped    atomic.Uint64
	once       sync.Once
	stop, done chan struct{}
	// Below this line only the worker mutates state.
	ring                [segments]segment
	active              int
	snapshotAt, cleanAt time.Time
}

// Open starts a single writer. Failure is non-fatal to the desktop service.
func Open() (*Recorder, error) {
	f, err := openFiles(writeAll)
	if err != nil {
		return nil, errUnavailable
	}
	return start(f)
}

func start(f *files) (*Recorder, error) {
	r := &Recorder{files: f, queue: make(chan message, queueSize), stop: make(chan struct{}), done: make(chan struct{})}
	if f.write(status, 0, nil) != nil || r.clean(time.Now().UTC(), true) != nil {
		f.close()
		return nil, errUnavailable
	}
	go r.run()
	return r, nil
}

// Event never blocks the controller on disk access. Rate-limit bursts and
// record the number omitted in the next batch.
func (r *Recorder) Event(s string) {
	if r == nil || len(s) == 0 {
		return
	}
	if len(s) > maxEvent {
		r.dropped.Add(1)
		return
	}
	select {
	case <-r.stop:
	case r.queue <- message{time.Now().UTC(), s}:
	default:
		r.dropped.Add(1)
	}
}

// Snapshot coalesces frequent submissions. Keep only the latest one.
func (r *Recorder) Snapshot(s string) {
	if r == nil || len(s) == 0 || len(s) > segmentSize-256 {
		return
	}
	select {
	case <-r.stop:
		return
	default:
		r.pending.Store(&message{time.Now().UTC(), s})
	}
}

// Close drains the bounded event queue and invalidates the running snapshot.
func (r *Recorder) Close() {
	if r == nil {
		return
	}
	r.once.Do(func() { close(r.stop) })
	<-r.done
}

func (r *Recorder) run() {
	defer close(r.done)
	defer r.files.close()
	defer r.files.write(status, 0, nil)
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	for {
		select {
		case <-r.stop:
			r.flushEvents()
			return
		case <-tick.C:
			now := time.Now().UTC()
			if !now.Before(r.cleanAt) && r.clean(now, false) != nil {
				return
			}
			if r.flushEvents() != nil || r.flushSnapshot(now) != nil {
				return
			}
		}
	}
}

func (r *Recorder) flushEvents() error {
	var batch bytes.Buffer
	var s segment
	add := func(m message) error {
		line := m.at.Format(stamp) + " " + safeLine(m.text) + "\r\n"
		if batch.Len()+len(line) > segmentSize {
			if err := r.append(s, batch.Bytes()); err != nil {
				return err
			}
			batch.Reset()
			s = segment{}
		}
		batch.WriteString(line)
		s.include(m.at)
		return nil
	}
	for n := len(r.queue); n > 0; n-- {
		if err := add(<-r.queue); err != nil {
			return err
		}
	}
	if n := r.dropped.Swap(0); n > 0 {
		if err := add(message{time.Now().UTC(), fmt.Sprintf("日志限流，略过 %d 条事件", n)}); err != nil {
			return err
		}
	}
	return r.append(s, batch.Bytes())
}

func (s *segment) include(t time.Time) {
	if s.first.IsZero() || t.Before(s.first) {
		s.first = t
	}
	if t.After(s.last) {
		s.last = t
	}
}

func (r *Recorder) append(s segment, data []byte) error {
	if len(data) == 0 {
		return nil
	}
	if r.ring[r.active].size+len(data) > segmentSize {
		// Reuse an empty slot first, then the oldest full segment.
		for i, part := range r.ring {
			if part.last.Before(r.ring[r.active].last) {
				r.active = i
			}
		}
		r.ring[r.active] = segment{}
	}
	cur := &r.ring[r.active]
	if err := r.files.write(r.active, cur.size, data); err != nil {
		return err
	}
	cur.include(s.first)
	cur.include(s.last)
	cur.size += len(data)
	return nil
}

// Compact only segments with expired lines. On restart, rebuild the index
// from complete timestamped lines rather than filesystem modification times.
func (r *Recorder) clean(now time.Time, startup bool) error {
	r.cleanAt = now.Add(time.Minute)
	for i, part := range r.ring {
		if !startup && (part.size == 0 || fresh(part.first, now) && !part.last.After(now)) {
			continue
		}
		data, err := r.files.read(i)
		if err != nil {
			return err
		}
		var kept segment
		visitEvents(data, now, func(at time.Time, line []byte) {
			kept.include(at)
			kept.size += copy(data[kept.size:], line)
			data[kept.size] = '\n'
			kept.size++
		})
		if kept.size != len(data) && r.files.write(i, 0, data[:kept.size]) != nil {
			return errUnavailable
		}
		r.ring[i] = kept
		if kept.last.After(r.ring[r.active].last) {
			r.active = i
		}
	}
	return nil
}

// Skip malformed, partial or expired lines, including the tail of a batch
// still being appended by a concurrent writer.
func visitEvents(data []byte, now time.Time, visit func(time.Time, []byte)) {
	for len(data) > 0 {
		line, rest, ok := bytes.Cut(data, []byte{'\n'})
		if !ok {
			break
		}
		data = rest
		if len(line) <= len(stamp)+1 || len(line) > maxEvent+len(stamp)+2 || line[len(stamp)] != ' ' {
			continue
		}
		at, err := time.Parse(stamp, string(line[:len(stamp)]))
		if err == nil && fresh(at, now) {
			visit(at, line)
		}
	}
}

func fresh(t, now time.Time) bool { return !t.After(now) && t.After(now.Add(-retention)) }

func (r *Recorder) flushSnapshot(now time.Time) error {
	if !r.snapshotAt.IsZero() {
		if !fresh(r.snapshotAt, now) {
			if err := r.files.write(status, 0, nil); err != nil {
				return err
			}
			r.snapshotAt = time.Time{}
		} else if now.Sub(r.snapshotAt) < interval {
			return nil
		}
	}
	m := r.pending.Swap(nil)
	if m == nil || !fresh(m.at, now) {
		return nil
	}
	text := sanitize(m.text)
	if text == "" {
		return nil
	}
	data := []byte(fmt.Sprintf("%s %x\r\n%s", m.at.Format(stamp), sha256.Sum256([]byte(text)), text))
	if len(data) > segmentSize {
		return nil
	}
	r.snapshotAt = now
	return r.files.write(status, 0, data)
}

// ReadSnapshot returns the last complete, sanitized report and its UTC sample
// time. Callers must check freshness separately before inferring liveness.
func ReadSnapshot() (string, time.Time, error) {
	f, err := openFiles(readStatus)
	if err != nil {
		return "", time.Time{}, errMissing
	}
	defer f.close()
	data, err := f.read(status)
	if err != nil {
		return "", time.Time{}, errMissing
	}
	return decode(data, time.Now().UTC())
}

func decode(data []byte, now time.Time) (string, time.Time, error) {
	header, body, ok := bytes.Cut(data, []byte("\r\n"))
	if !ok || len(data) > segmentSize || len(header) != len(stamp)+1+64 || len(body) == 0 || header[len(stamp)] != ' ' {
		return "", time.Time{}, errMissing
	}
	at, err := time.Parse(stamp, string(header[:len(stamp)]))
	hash := sha256.Sum256(body)
	// Detect a reader racing an in-place refresh or an interrupted write.
	if err != nil || !fresh(at, now) || hex.EncodeToString(hash[:]) != string(header[len(stamp)+1:]) {
		return "", time.Time{}, errMissing
	}
	return sanitize(string(body)), at, nil
}
