// Package edgeprobe checks a single public repository in an isolated Edge
// session. Neither the HTML nor any browser output leaves this package.
package edgeprobe

import (
	"context"
	"io"
	"strings"
)

const (
	repository = "Morandi-official/Github-Accelarator"
	target     = "https://github.com/" + repository
	unknown    = "未实测"
	timeout    = "Edge 超时"
	failed     = "Edge 失败"
	cancelled  = "已取消"
	maxDOM     = 4 << 20
)

// Check returns an empty status only for a rendered repository. A missing
// browser, insufficient isolation, or an unfamiliar page is inconclusive.
func Check(ctx context.Context) string {
	if ctx.Err() != nil {
		return cancelled
	}
	return check(ctx)
}

// An immediate exit without readable output differs from a browser that
// stalls until the deadline. A changed route supersedes any buffered DOM.
func waitResult(ctx context.Context, done <-chan string) string {
	select {
	case <-ctx.Done():
	case status := <-done:
		if ctx.Err() == nil {
			return status
		}
	}
	if ctx.Err() == context.DeadlineExceeded {
		return timeout
	}
	return cancelled
}

func arguments(profile string) []string {
	return []string{
		"--headless=new", "--user-data-dir=" + profile, "--inprivate",
		"--no-first-run", "--no-default-browser-check", "--disable-extensions",
		"--disable-sync", "--disable-background-networking", "--disable-component-update",
		// This probe checks the repository file list. Images have their
		// own health check and must not delay DOM capture.
		"--disable-quic", "--blink-settings=imagesEnabled=false", "--dump-dom", target,
	}
}

// Consume at most one byte beyond the limit. Never interpret a truncated
// prefix as a rendered page, even if the repository title is already there.
func result(r io.Reader) string {
	b, err := io.ReadAll(io.LimitReader(r, maxDOM+1))
	if err != nil || len(b) == 0 || len(b) > maxDOM {
		return unknown
	}
	dom := strings.ToLower(string(b))
	if !strings.HasSuffix(strings.TrimSpace(dom), "</html>") {
		return unknown
	}
	head, rest, haveBody := strings.Cut(dom, "<body")
	body, _, closed := strings.Cut(rest, "</body>")
	if !haveBody || !closed {
		return unknown
	}
	// Chromium can successfully exit after rendering a network error.
	// Require the browser's error markup; README text may quote ERR_*.
	if strings.Contains(body, `id="main-frame-error"`) || strings.Contains(body, `class="neterror"`) ||
		strings.Contains(body, `id="error-code"`) || strings.Contains(body, `class="error-code"`) {
		if strings.Contains(body, "err_timed_out") || strings.Contains(body, "err_connection_timed_out") || strings.Contains(body, "err_dns_timed_out") {
			return timeout
		}
		if strings.Contains(body, "err_") || strings.Contains(body, "dns_probe_") {
			return failed
		}
		return unknown
	}
	_, after, ok := strings.Cut(head, "<title>")
	title, _, end := strings.Cut(after, "</title>")
	name := strings.ToLower(repository)
	if !ok || !end || !strings.Contains(title, name) {
		return unknown
	}
	// A running sign-in page, challenge or empty shell is not proof that
	// the repository's files appeared. Look for real links in the listing.
	for _, root := range []string{"/", "https://github.com/"} {
		for _, kind := range []string{"/blob/", "/tree/"} {
			if strings.Contains(body, `href="`+root+name+kind) {
				return ""
			}
		}
	}
	return unknown
}
