// Package fetchui provides a read-only GitHub preview, public Release, file and source downloads for ordinary users.
package fetchui

import (
	"context"
	"errors"
	"io"
	"strings"
	"sync"

	"github.com/Morandi-official/Github-Accelarator/internal/release"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/save"
)

// save.Download emits terminal lines, with separate writes for speed and
// percentage. Keep just the current line. The worker never touches an HWND.
type progress struct {
	mu      sync.Mutex
	line    string
	newLine bool
}

func (p *progress) Write(b []byte) (int, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.newLine {
		p.line = ""
	}
	s, end := strings.CutSuffix(string(b), "\n")
	p.newLine = end
	if i := strings.LastIndexAny(s, "\r\n"); i >= 0 {
		p.line, s = "", s[i+1:]
	}
	if len(p.line)+len(s) <= 1024 {
		p.line += s
	}
	return len(b), nil
}

func (p *progress) text() string {
	p.mu.Lock()
	defer p.mu.Unlock()
	return strings.TrimSpace(p.line)
}

func download(ctx context.Context, link, path string, report io.Writer) error {
	if !release.ValidLink(link) {
		return release.ErrLink
	}
	router := route.ManageCampusDownload()
	defer router.Close()
	client := release.APIClient(router)
	defer client.CloseIdleConnections()
	return save.Download(ctx, client, link, path, 4, report)
}

// Archive downloads deliberately use one stream. A generated tarball
// cannot be assumed to have a stable byte range for resuming later.
func downloadSource(ctx context.Context, link, path string, report io.Writer) error {
	if _, err := release.SourceName(link); err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	router := route.ManageCampusDownload()
	defer router.Close()
	return release.Source(ctx, router, link, path, report)
}

func downloadFile(ctx context.Context, link, path string, report io.Writer) error {
	if _, err := release.FileName(link); err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	router := route.ManageCampusDownload()
	defer router.Close()
	return release.File(ctx, router, link, path, report)
}

func result(err error, line string) string {
	if err == nil {
		if i := strings.LastIndex(line, "本次平均 "); i >= 0 {
			return "下载完成，文件已保存。" + line[i:]
		}
		return "下载完成，文件已保存。"
	}
	if errors.Is(err, context.Canceled) {
		// Retain the checkpoint notice when a resumable transfer was stopped.
		return strings.ReplaceAll(err.Error(), context.Canceled.Error(), "已取消下载")
	}
	return "下载失败。" + err.Error()
}
