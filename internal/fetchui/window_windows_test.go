package fetchui

import (
	"context"
	"errors"
	"path/filepath"
	"runtime"
	"syscall"
	"testing"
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
	for _, id := range []uintptr{linkID, pathID, statusID, startID, stopID} {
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
