// Package save publishes complete CLI downloads without replacing existing files.
package save

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"hash"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/segments"
)

var (
	errCheckpoint = errors.New("断点文件无效、损坏或与链接不匹配，请换用其他输出文件名")
	errExists     = errors.New("目标已存在，请换用其他输出文件名")
)

// The checkpoint is the ordered prefix followed by a small metadata record,
// its big-endian length and SHA-256 of SHA-256(prefix) + metadata + length. Keeping the
// metadata in the same file prevents mismatched sidecars after interruption.
// This detects local corruption. Only TLS and the server validate the source.
type checkpoint struct {
	Source [32]byte
	ETag   string
	Size   int64
}

const trailerSize = sha256.Size + 4

func checksum(digest, record []byte) []byte {
	h := sha256.New()
	h.Write(digest)
	h.Write(record)
	return h.Sum(nil)
}

func (cp checkpoint) finish(f *os.File, digest []byte) error {
	record, err := json.Marshal(cp)
	if err != nil {
		return err
	}
	record = binary.BigEndian.AppendUint32(record, uint32(len(record)))
	_, err = f.Write(append(record, checksum(digest, record)...))
	return err
}

// Always copy into a fresh, exclusive file. Never open a pre-existing path
// for writing, including a hard link posing as a partial download.
func restore(ctx context.Context, path string, cp *checkpoint, dst *os.File, h hash.Hash) (os.FileInfo, int64, error) {
	info, err := os.Lstat(path)
	if os.IsNotExist(err) {
		return nil, 0, nil
	}
	if err != nil {
		return nil, 0, err
	}
	if !info.Mode().IsRegular() || info.Size() <= trailerSize {
		return nil, 0, errCheckpoint
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, 0, err
	}
	defer f.Close()
	if real, err := f.Stat(); err != nil || !os.SameFile(info, real) {
		return nil, 0, errCheckpoint
	}
	var trailer [trailerSize]byte
	if _, err := f.ReadAt(trailer[:], info.Size()-trailerSize); err != nil {
		return nil, 0, errCheckpoint
	}
	n := binary.BigEndian.Uint32(trailer[:4])
	offset := info.Size() - trailerSize - int64(n)
	if n == 0 || n > 4096 || offset <= 0 {
		return nil, 0, errCheckpoint
	}
	record := make([]byte, n)
	var loaded checkpoint
	if _, err := f.ReadAt(record, offset); err != nil || json.Unmarshal(record, &loaded) != nil || loaded.Source != cp.Source || loaded.Size <= offset || loaded.ETag == "" {
		return nil, 0, errCheckpoint
	}
	out := io.MultiWriter(dst, h)
	for remaining := offset; remaining > 0; {
		if err := ctx.Err(); err != nil {
			return nil, 0, err
		}
		count, err := io.CopyN(out, f, min(remaining, 4<<20))
		if err != nil {
			return nil, 0, err
		}
		remaining -= count
	}
	if !bytes.Equal(checksum(h.Sum(nil), append(record, trailer[:4]...)), trailer[4:]) {
		return nil, 0, errCheckpoint
	}
	*cp = loaded
	return info, offset, nil
}

type meter struct {
	dest                     io.Writer
	report                   io.Writer
	total, current, previous int64
	last                     time.Time
	failed                   bool
}

func (m *meter) Write(p []byte) (int, error) {
	n, err := m.dest.Write(p)
	if err != nil || n != len(p) {
		m.failed = true
	}
	m.current += int64(n)
	now := time.Now()
	if elapsed := now.Sub(m.last); elapsed >= time.Second {
		speed := float64(m.current-m.previous) / elapsed.Seconds() / (1 << 20)
		fmt.Fprintf(m.report, "\r已下载 %.2f MiB", float64(m.current)/(1<<20))
		if m.total > 0 {
			fmt.Fprintf(m.report, " · %.1f%%", 100*float64(m.current)/float64(m.total))
		}
		fmt.Fprintf(m.report, " · %.2f MiB/s   ", speed)
		m.last, m.previous = now, m.current
	}
	return n, err
}

// Refuse to stage files through a symbolic link or a device path.
func destination(path string) (string, error) {
	if path == "" || os.IsPathSeparator(path[len(path)-1]) || !filepath.IsLocal(filepath.Base(path)) || filepath.Base(path) == "." {
		return "", errors.New("请指定有效的输出文件名")
	}
	absolute, err := filepath.Abs(path)
	if err != nil {
		return "", err
	}
	for dir := filepath.Dir(absolute); ; dir = filepath.Dir(dir) {
		info, err := os.Lstat(dir)
		if err != nil {
			return "", err
		}
		if !info.IsDir() {
			return "", errors.New("请直接指定真实目录，不能通过链接写入")
		}
		if filepath.Dir(dir) == dir {
			break
		}
	}
	if _, err := os.Lstat(absolute); err == nil {
		return "", errExists
	} else if !os.IsNotExist(err) {
		return "", err
	}
	return absolute, nil
}

// Download expects a validated public release URL and a GitHub-only client.
// Repeating the command resumes an interrupted transfer when the origin
// offers byte ranges and the same strong validator.
func Download(ctx context.Context, client *http.Client, url string, path string, workers int, progress io.Writer) error {
	if progress == nil {
		progress = io.Discard
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	path, err := destination(path)
	if err != nil {
		return err
	}
	partial := path + ".ga.part"
	f, err := os.CreateTemp(filepath.Dir(path), ".ga-download-*")
	if err != nil {
		return err
	}
	own, err := f.Stat()
	if err != nil {
		f.Close()
		return err
	}
	defer func() {
		f.Close()
		if sameFile(f.Name(), own) {
			os.Remove(f.Name())
		}
	}()
	h := sha256.New()
	dst := io.MultiWriter(f, h)
	cp := checkpoint{Source: sha256.Sum256([]byte(url))}
	old, offset, err := restore(ctx, partial, &cp, f, h)
	if err != nil {
		return err
	}
	m := meter{dest: dst, report: progress, current: offset, previous: offset}
	resumable := false
	received := false
	// The Release API may supply an expected SHA-256 during ticket lookup.
	// Reuse the checkpoint hash, including any restored prefix, before publishing.
	var verify func([]byte) bool
	if client != nil {
		if v, ok := client.Transport.(interface {
			VerifyDownload(context.Context) (context.Context, func([]byte) bool)
		}); ok {
			ctx, verify = v.VerifyDownload(ctx)
		}
	}
	started := time.Now()
	transferErr := segments.Copy(ctx, client, url, &m, offset, cp.ETag, workers, func(info segments.Info) error {
		if offset > 0 && (!info.Resume || info.Size != cp.Size || info.ETag != cp.ETag) {
			return errCheckpoint
		}
		received = true
		cp.ETag, cp.Size = info.ETag, info.Size
		resumable = info.Resume
		m.total = info.Size
		if offset > 0 {
			fmt.Fprintf(progress, "已校验 %.2f MiB 断点，继续下载。\n", float64(offset)/(1<<20))
		}
		fmt.Fprintf(progress, "使用 %d 路连接下载。\n", info.Workers)
		m.last = time.Now()
		return nil
	})
	if received && m.previous > offset {
		fmt.Fprintln(progress)
	}
	if transferErr == nil && (!received || cp.Size >= 0 && m.current != cp.Size) {
		return io.ErrUnexpectedEOF
	}
	if transferErr != nil {
		if old != nil && !received {
			return fmt.Errorf("%w。已保留旧断点，如附件已更新请换用其他输出文件名", transferErr)
		}
		if m.failed || !resumable || m.current <= offset || m.current >= cp.Size {
			return transferErr
		}
		if err = cp.finish(f, h.Sum(nil)); err != nil {
			return err
		}
	} else if verify != nil && !verify(h.Sum(nil)) {
		return errors.New("附件 SHA-256 与 GitHub 发布信息不符，已停止保存")
	}
	if err = f.Sync(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	if !sameFile(f.Name(), own) {
		return errors.New("临时文件已被替换，已停止保存")
	}
	if transferErr != nil {
		if old == nil {
			err = publish(f.Name(), partial)
		} else if sameFile(partial, old) {
			err = os.Rename(f.Name(), partial)
		} else {
			return errCheckpoint
		}
		if err != nil {
			return err
		}
		return fmt.Errorf("%w。已保存断点，重新运行同一命令即可续传", transferErr)
	}
	if err = publish(f.Name(), path); err != nil {
		if os.IsExist(err) {
			return errExists
		}
		return err
	}
	if old != nil && sameFile(partial, old) {
		os.Remove(partial)
	}
	rate := float64(m.current-offset) / time.Since(started).Seconds() / (1 << 20)
	fmt.Fprintf(progress, "已保存 %s（%d 字节），本次平均 %.2f MiB/s\n", path, m.current, rate)
	return nil
}

func sameFile(path string, info os.FileInfo) bool {
	current, err := os.Lstat(path)
	return err == nil && current.Mode().IsRegular() && os.SameFile(info, current)
}
