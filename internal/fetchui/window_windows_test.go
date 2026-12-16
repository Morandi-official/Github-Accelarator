package fetchui

import (
	"context"
	"errors"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"

	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
	"github.com/Morandi-official/Github-Accelarator/internal/release"
)

func TestPrivilegeAndPath(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	err := Show(ctx)
	if err == nil || pinwin.Ordinary() != errors.Is(err, context.Canceled) {
		t.Fatal("ordinary token gate", err)
	}
	if !localPath(`C:\Users\user\Downloads\测试.zip`) {
		t.Fatal("regular file rejected")
	}
	for _, s := range []string{"", `C:\`, `a.zip`, `\\host\share\file.zip`, `\\?\C:\file.zip`, `C:\x\..\other.zip`, `C:\NUL`, `C:\file:ads`, `C:\file. `} {
		if localPath(s) {
			t.Error("unsafe path accepted", s)
		}
	}
	if unsafe.Sizeof(uintptr(0)) == 8 && unsafe.Sizeof(fileDialog{}) != 152 {
		t.Fatal("OPENFILENAMEW layout")
	}
}

// Instantiate the actual DLGTEMPLATE without showing a dialog, touching
// the file system, or starting a network connection.
func TestDialogLayout(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	var sys [syscall.MAX_PATH]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&sys[0])), uintptr(len(sys)))
	if n == 0 || n >= uintptr(len(sys)) {
		t.Fatal("system directory unavailable")
	}
	user := syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(sys[:n]), "user32.dll"))
	instance, _, _ := kernel.NewProc("GetModuleHandleW").Call(0)
	layout := template()
	hwnd, _, err := user.NewProc("CreateDialogIndirectParamW").Call(instance, uintptr(unsafe.Pointer(&layout[0])), 0, syscall.NewCallback(dialogProc), 0)
	if hwnd == 0 {
		t.Fatal(err)
	}
	defer user.NewProc("DestroyWindow").Call(hwnd)
	v := dialog{ctx: context.Background(), user: user, hwnd: hwnd}
	for _, id := range []uintptr{linkID, pathID, statusID, startID, stopID, readID, summaryID, assetID, sourceID} {
		if v.item(id) == 0 {
			t.Fatal("missing control", id)
		}
	}
	v.text(linkID, "https://example.org")
	v.start()
	if v.last != release.ErrLink.Error() || v.job != nil {
		t.Fatal("invalid link handling")
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	v.job = &transfer{cancel: cancel, done: make(chan error, 1)}
	v.stop(false)
	if ctx.Err() == nil || !v.job.stopping {
		t.Fatal("worker not cancelled")
	}
	v.job.done <- ctx.Err()
	v.tick()
	if v.job != nil || v.last != "已取消下载" {
		t.Fatal("cancellation did not settle")
	}
}

// The compact template uses the same controller. Exercise genuine control
// notifications, with no browser, network, save dialog or clipboard traffic.
func TestRepositoryPreview(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	var sys [syscall.MAX_PATH]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&sys[0])), uintptr(len(sys)))
	if n == 0 || n >= uintptr(len(sys)) {
		t.Fatal("system directory unavailable")
	}
	user := syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(sys[:n]), "user32.dll"))
	instance, _, _ := kernel.NewProc("GetModuleHandleW").Call(0)

	const repo = "https://github.com/acme/demo/releases/tag/v1"
	const base = "https://github.com/acme/demo/releases/download/v1/"
	const direct = base + "demo.zip"
	summary := "# README\r\n<script>literal</script>\r\n" + strings.Repeat("release note\r\n", 3000) + "最后一行"
	v := &dialog{ctx: context.Background(), user: user}
	v.lookup = func(_ context.Context, link string) (release.Listing, error) {
		if link != repo {
			return release.Listing{}, errors.New("unexpected lookup")
		}
		return release.Listing{Summary: summary, Assets: []release.Attachment{
			{Name: "fake.exe", Link: "https://example.com/fake.exe"},
			{Name: "demo.zip", Link: direct, Size: 2048},
			{Name: "demo.tar.gz", Link: base + "demo.tar.gz", Size: 123},
		}}, nil
	}
	if !active.CompareAndSwap(nil, v) {
		t.Fatal("busy dialog")
	}
	defer active.Store(nil)
	layout := dialogLayout(true)
	hwnd, _, err := user.NewProc("CreateDialogIndirectParamW").Call(instance, uintptr(unsafe.Pointer(&layout[0])), 0, syscall.NewCallback(dialogProc), 0)
	if hwnd == 0 {
		t.Fatal(err)
	}
	defer user.NewProc("DestroyWindow").Call(hwnd)
	if v.hwnd != hwnd || v.err != nil {
		t.Fatal("dialog initialization", v.err)
	}
	style, _, _ := user.NewProc("GetWindowLongW").Call(v.item(summaryID), ^uintptr(15)) // GWL_STYLE
	const flags = 0x200804                                                              // WS_VSCROLL | ES_READONLY | ES_MULTILINE
	if style&flags != flags {
		t.Fatalf("preview style %#x", style)
	}
	enable := func(id uintptr) bool {
		value, _, _ := user.NewProc("IsWindowEnabled").Call(v.item(id))
		return value != 0
	}
	command := func(id, notification uintptr) {
		user.NewProc("SendMessageW").Call(hwnd, 0x0111, id|(notification<<16), v.item(id))
	}
	wait := func() {
		t.Helper()
		until := time.Now().Add(3 * time.Second)
		for v.job != nil && time.Now().Before(until) {
			v.tick()
			time.Sleep(time.Millisecond)
		}
		if v.job != nil {
			v.job.cancel()
			t.Fatal("job did not finish")
		}
	}
	// No network or disk I/O should occur until an explicit selection.
	var chosenName, chosenTitle string
	v.choosePath = func(name, title string) (string, error) {
		chosenName, chosenTitle = name, title
		return "", nil
	}
	for _, s := range []string{"https://github.com/acme/demo/releases", "https://github.com/acme/demo/releases/latest", direct, "https://example.org"} {
		v.text(linkID, s)
		if enable(sourceID) {
			t.Fatal("source should require repository or explicit tag", s)
		}
		command(sourceID, 0)
		if chosenName != "" || v.job != nil {
			t.Fatal("stale command opened archive picker")
		}
	}
	for _, s := range []string{"https://github.com/acme/demo", repo} {
		chosenName = ""
		v.text(linkID, " "+s+" ")
		if !enable(readID) || !enable(sourceID) || enable(startID) || enable(assetID) || v.job != nil || chosenName != "" {
			t.Fatal("pasting a repository must only enable preview and archive actions")
		}
		command(sourceID, 0)
		want, err := release.SourceName(s)
		if err != nil || chosenName != want || !strings.Contains(chosenTitle, "源码") || !strings.HasSuffix(chosenName, ".tar.gz") || v.job != nil || v.choosing {
			t.Fatal("archive picker cancellation", chosenName, chosenTitle, err)
		}
	}
	picker := v.choosePath
	v.choosePath = func(name, title string) (string, error) { return "project.exe", nil }
	command(sourceID, 0)
	if v.job != nil || !strings.Contains(v.last, ".tar.gz") {
		t.Fatal("incorrect source extension accepted")
	}
	v.choosePath = picker
	command(readID, 0)
	if v.job == nil || enable(linkID) || enable(readID) || enable(startID) || enable(sourceID) {
		t.Fatal("input unlocked during preview")
	}
	wait()
	buf := make([]uint16, 65536)
	user.NewProc("GetDlgItemTextW").Call(hwnd, summaryID, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if got := syscall.UTF16ToString(buf); got != summary {
		t.Fatalf("plain preview changed or clipped, got %d bytes, want %d", len(got), len(summary))
	}
	if len(v.assets) != 2 || !enable(assetID) || enable(startID) || v.selected(v.link()) != "" {
		t.Fatal("unexpected implicit selection")
	}
	if v.combo(cbSetCurSel, 1, 0) != 1 {
		t.Fatal("missing second attachment")
	}
	command(assetID, 1)
	if !enable(startID) || v.selected(v.link()) != base+"demo.tar.gz" {
		t.Fatal("wrong attachment selected")
	}
	command(startID, 0)
	if chosenName != "demo.tar.gz" || !strings.Contains(chosenTitle, "Release") || v.job != nil {
		t.Fatal("a Release attachment with tar.gz suffix must not use the source path")
	}
	v.text(linkID, direct)
	if len(v.assets) != 0 || v.source != "" || enable(assetID) || enable(readID) || !enable(startID) || v.selected(v.link()) != direct {
		t.Fatal("stale repository or broken direct link")
	}
	command(startID, 0)
	if chosenName != "demo.zip" || !strings.Contains(chosenTitle, "Release") || v.job != nil {
		t.Fatal("direct attachment picker cancellation")
	}
	primary := func() string {
		user.NewProc("GetDlgItemTextW").Call(hwnd, startID, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
		return syscall.UTF16ToString(buf)
	}
	for _, s := range []string{
		"https://raw.githubusercontent.com/acme/demo/main/docs/example.md",
		"https://github.com/acme/demo/blob/main/docs/example.md",
	} {
		chosenName, chosenTitle = "", ""
		v.text(linkID, s)
		if primary() != "通过 API 下载文件" || !enable(startID) || enable(readID) || enable(assetID) || enable(sourceID) ||
			v.job != nil || chosenName != "" || !strings.Contains(v.last, "只读") || !strings.Contains(v.last, "执行") {
			t.Fatal("pasting a file must only offer the API action", primary(), v.last)
		}
		command(startID, 0)
		if chosenName != "example.md" || !strings.Contains(chosenTitle, "API") || v.job != nil || v.choosing {
			t.Fatal("file picker cancellation", chosenName, chosenTitle)
		}
		chosenName = ""
		v.text(linkID, s+"?token=secret")
		command(startID, 0)
		if enable(startID) || v.job != nil || chosenName != "" {
			t.Fatal("invalid file link reached picker")
		}
	}
	v.text(linkID, repo)
	if primary() != "下载附件…" || enable(startID) || v.selected(v.link()) != "" {
		t.Fatal("stale selection survived link change")
	}

	v.lookup = func(ctx context.Context, _ string) (release.Listing, error) {
		<-ctx.Done()
		return release.Listing{}, ctx.Err()
	}
	command(readID, 0)
	command(stopID, 0)
	wait()
	if !enable(readID) || enable(startID) || v.last != "已取消读取仓库。" {
		t.Fatal("cancelled preview", v.last)
	}
	v.lookup = func(context.Context, string) (release.Listing, error) {
		return release.Listing{Summary: "README only"}, nil
	}
	command(readID, 0)
	wait()
	if enable(assetID) || enable(startID) || !enable(sourceID) || !strings.Contains(v.last, "没有") {
		t.Fatal("README-only state", v.last)
	}

	ctx, job := v.begin("")
	job.kind = apiFile
	command(stopID, 0)
	if ctx.Err() == nil || !strings.Contains(v.last, "文件") || strings.Contains(v.last, "断点") {
		t.Fatal("file cancellation status", v.last)
	}
	job.done <- ctx.Err()
	wait()
	ctx, job = v.begin("")
	job.kind = sourceArchive
	command(stopID, 0)
	if ctx.Err() == nil || !strings.Contains(v.last, "源码") || strings.Contains(v.last, "断点") {
		t.Fatal("archive cancellation status", v.last)
	}
	job.done <- ctx.Err()
	wait()
	if !enable(sourceID) || v.last != "已取消下载" {
		t.Fatal("archive cancellation did not restore controls")
	}
}
