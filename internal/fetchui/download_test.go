package fetchui

import (
	"context"
	"errors"
	"fmt"
	"io"
	"runtime"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/release"
)

func TestProgress(t *testing.T) {
	var p progress
	for _, s := range []string{"已校验断点\n", "使用 4 路连接下载。\n", "\r已下载 1.00 MiB", " · 25.0%", " · 3.25 MiB/s   "} {
		if n, err := io.WriteString(&p, s); err != nil || n != len(s) {
			t.Fatal("short progress write")
		}
	}
	if got := p.text(); got != "已下载 1.00 MiB · 25.0% · 3.25 MiB/s" {
		t.Fatal(got)
	}
	io.WriteString(&p, "\r已下载 2.00 MiB")
	if p.text() != "已下载 2.00 MiB" {
		t.Fatal("old progress retained")
	}
	io.WriteString(&p, "\n")
	io.WriteString(&p, "已保存 foo.zip（456 字节），本次平均 1.25 MiB/s\n")
	if got := result(nil, p.text()); !strings.Contains(got, "1.25 MiB/s") || strings.Contains(got, "foo.zip") {
		t.Fatal(got)
	}
	err := fmt.Errorf("%w。已保存断点", context.Canceled)
	if got := result(err, ""); got != "已取消下载。已保存断点" {
		t.Fatal(got)
	}
	if got := result(errors.New("网络中断"), ""); !strings.Contains(got, "网络中断") {
		t.Fatal(got)
	}
}

func TestScopeBeforeIO(t *testing.T) {
	for _, s := range []string{"", "https://example.org", "https://github.com/org/repo", "https://github.com/org/repo/releases/download/tag/sample.zip?token=test", "https://release-assets.githubusercontent.com/github-production-release-asset/1/id?sig=x"} {
		if err := download(context.Background(), s, "", nil); !errors.Is(err, release.ErrLink) {
			t.Fatal("invalid link accepted")
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := download(ctx, "https://github.com/org/repo/releases/download/tag/test.zip", "", nil); !errors.Is(err, context.Canceled) {
		t.Fatal("ignored cancellation", err)
	}
	if runtime.GOOS != "windows" && Show(ctx) == nil {
		t.Fatal("missing platform guard")
	}
}

func TestSourceScopeBeforeIO(t *testing.T) {
	// The UI accepts only a root repository or an explicit tag. An ambiguous
	// /latest page must never silently return the default branch.
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	for _, link := range []string{
		"https://github.com/acme/demo",
		"https://github.com/acme/demo/releases/tag/v1/",
	} {
		if err := downloadSource(ctx, link, "", nil); !errors.Is(err, context.Canceled) {
			t.Fatalf("source cancellation %q: %v", link, err)
		}
	}
	for _, link := range []string{
		"", "https://example.com/acme/demo",
		"https://github.com/acme/demo/releases",
		"https://github.com/acme/demo/releases/latest",
		"https://github.com/acme/demo/releases/download/v1/demo.tar.gz",
		"https://github.com/acme/demo/releases/tag/v1?access_token=hidden",
	} {
		if err := downloadSource(ctx, link, "", nil); err == nil || errors.Is(err, context.Canceled) {
			t.Fatalf("bad source accepted: %q", link)
		}
	}
}

func TestFileScopeBeforeIO(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	for _, link := range []string{
		"https://github.com/acme/demo/blob/main/README.md",
		"https://raw.githubusercontent.com/acme/demo/main/README.md",
	} {
		if err := downloadFile(ctx, link, "", nil); !errors.Is(err, context.Canceled) {
			t.Fatalf("file cancellation %q: %v", link, err)
		}
	}
	for _, link := range []string{
		"https://example.com/acme/demo/blob/main/README.md",
		"https://github.com/acme/demo/releases/download/v1/demo.zip",
		"https://raw.githubusercontent.com/acme/demo/main/README.md?token=secret",
	} {
		if err := downloadFile(ctx, link, "", nil); err == nil || errors.Is(err, context.Canceled) {
			t.Fatalf("invalid file link accepted: %q", link)
		}
	}
}
