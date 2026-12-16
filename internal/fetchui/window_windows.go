package fetchui

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"syscall"
	"unsafe"

	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
	"github.com/Morandi-official/Github-Accelarator/internal/release"
)

var (
	kernel = syscall.NewLazyDLL("kernel32.dll") // KnownDLL
	active atomic.Pointer[dialog]
)

type downloadKind uint8

const (
	attachment downloadKind = iota // Only Release attachments can leave checkpoints.
	sourceArchive
	apiFile
)

type transfer struct {
	preview  string // Nonempty only for a repository lookup.
	kind     downloadKind
	listing  release.Listing // Read on the UI thread only after receiving done.
	cancel   context.CancelFunc
	done     chan error
	report   progress
	stopping bool
}

type dialog struct {
	choosePath        func(name, title string) (string, error)
	lookup            func(context.Context, string) (release.Listing, error)
	source            string
	assets            []release.Attachment
	ctx               context.Context
	user, common      *syscall.LazyDLL
	hwnd              uintptr
	job               *transfer
	choosing, closing bool
	last              string
	err               error
}

func wide(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(s)
	return p
}

// Show accepts no path or URL from the privileged process. Only the user
// operating this ordinary, non-elevated window supplies those values.
func Show(ctx context.Context) error {
	if !pinwin.Ordinary() {
		return errors.New("请用普通用户权限启动下载窗口")
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	v := &dialog{ctx: ctx, lookup: readRepository}
	v.choosePath = v.selectPath
	if !active.CompareAndSwap(nil, v) {
		return errors.New("下载窗口已打开")
	}
	defer active.Store(nil)
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()

	var sys [syscall.MAX_PATH]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&sys[0])), uintptr(len(sys)))
	if n == 0 || n >= uintptr(len(sys)) {
		return errors.New("无法定位 Windows 系统目录")
	}
	dir := syscall.UTF16ToString(sys[:n])
	v.user = syscall.NewLazyDLL(filepath.Join(dir, "user32.dll"))
	v.common = syscall.NewLazyDLL(filepath.Join(dir, "comdlg32.dll"))
	ole := syscall.NewLazyDLL(filepath.Join(dir, "ole32.dll"))
	for _, lib := range []*syscall.LazyDLL{v.user, v.common, ole} {
		if err := lib.Load(); err != nil {
			return err
		}
	}
	hr, _, _ := ole.NewProc("CoInitializeEx").Call(0, 6) // STA, disable OLE1 DDE
	if hr != 0 && hr != 1 {
		return errors.New("无法初始化 Windows 保存对话框")
	}
	defer ole.NewProc("CoUninitialize").Call()
	if dpi := v.user.NewProc("SetThreadDpiAwarenessContext"); dpi.Find() == nil {
		if old, _, _ := dpi.Call(^uintptr(3)); old != 0 {
			defer dpi.Call(old)
		}
	}

	instance, _, _ := kernel.NewProc("GetModuleHandleW").Call(0)
	var work [4]int32
	dpi := uintptr(96)
	if proc := v.user.NewProc("GetDpiForSystem"); proc.Find() == nil {
		if n, _, _ := proc.Call(); n != 0 {
			dpi = n
		}
	}
	v.user.NewProc("SystemParametersInfoW").Call(0x30, 0, uintptr(unsafe.Pointer(&work[0])), 0) // SPI_GETWORKAREA
	layout := dialogLayout(uintptr(work[3]-work[1])*96 < 680*dpi || uintptr(work[2]-work[0])*96 < 850*dpi)
	value, _, err := v.user.NewProc("DialogBoxIndirectParamW").Call(instance, uintptr(unsafe.Pointer(&layout[0])), 0, syscall.NewCallback(dialogProc), 0)
	// On abnormal teardown still allow the worker to save its checkpoint.
	if v.job != nil {
		v.job.cancel()
		<-v.job.done
	}
	if value == ^uintptr(0) {
		return fmt.Errorf("无法打开下载窗口，%w", err)
	}
	return v.err
}

func (v *dialog) item(id uintptr) uintptr {
	h, _, _ := v.user.NewProc("GetDlgItem").Call(v.hwnd, id)
	return h
}
func (v *dialog) text(id uintptr, s string) {
	v.user.NewProc("SetDlgItemTextW").Call(v.hwnd, id, uintptr(unsafe.Pointer(wide(s))))
}
func (v *dialog) status(s string) {
	if v.last != s {
		v.last = s
		v.text(statusID, s)
	}
}
func (v *dialog) enable(id uintptr, enabled bool) {
	var on uintptr
	if enabled {
		on = 1
	}
	v.user.NewProc("EnableWindow").Call(v.item(id), on)
}

func (v *dialog) start() {
	if v.choosing || v.job != nil || v.ctx.Err() != nil {
		return
	}
	input := v.link()
	if name, err := release.FileName(input); err == nil {
		v.save(input, name, apiFile)
		return
	}
	link := v.selected(input)
	if link == "" && release.ValidRepository(input) {
		v.status("请先读取仓库并选择一个公开的 Release 附件。")
		return
	}
	name, err := release.Public(link)
	if err != nil {
		v.status(err.Error())
		v.user.NewProc("SetFocus").Call(v.item(linkID))
		return
	}
	v.save(link, name, attachment)
}

func (v *dialog) startSource() {
	if v.choosing || v.job != nil || v.ctx.Err() != nil {
		return
	}
	link := v.link()
	name, err := release.SourceName(link)
	if err != nil {
		v.status("下载源码请使用公开仓库链接，或用 /releases/tag/版本号 指定版本。")
		return
	}
	v.save(link, name, sourceArchive)
}

// Only the local user picks the destination. A cancelled picker starts no
// worker, sends no network request and does not affect the previous result.
func (v *dialog) save(link, name string, kind downloadKind) {
	title, status := "保存 Release 附件", "正在优先通过 GitHub API 获取公开附件，检查本地断点…"
	fetch := download
	switch kind {
	case apiFile:
		title = "通过 GitHub API 保存公开文件"
		status = "正在通过 GitHub API 读取公开文件…"
		fetch = downloadFile
	case sourceArchive:
		title = "保存" + sourceLabel(link) + "源码压缩包 (.tar.gz)"
		status = "正在通过 GitHub API 获取源码压缩包，使用单路连接且不保留断点…"
		fetch = downloadSource
	}
	v.choosing = true
	path, err := v.choosePath(name, title)
	v.choosing = false
	if err != nil {
		v.status(err.Error())
		return
	}
	if path == "" || v.ctx.Err() != nil {
		return
	}
	if kind == sourceArchive && !strings.HasSuffix(strings.ToLower(path), ".tar.gz") {
		v.status("源码将保存为压缩包，请保留文件名末尾的 .tar.gz。")
		return
	}
	v.text(pathID, path)
	v.status(status)
	ctx, job := v.begin("")
	job.kind = kind
	go func() {
		job.done <- fetch(ctx, link, path, &job.report)
	}()
}

func (v *dialog) begin(preview string) (context.Context, *transfer) {
	ctx, cancel := context.WithCancel(v.ctx)
	job := &transfer{cancel: cancel, done: make(chan error, 1), preview: preview}
	v.job = job
	v.controls()
	if preview != "" {
		v.text(stopID, "取消读取")
	} else {
		v.text(stopID, "取消下载")
	}
	v.user.NewProc("SetFocus").Call(v.item(stopID))
	return ctx, job
}

func (v *dialog) stop(closeWindow bool) {
	if v.choosing {
		return
	}
	if v.job == nil {
		v.user.NewProc("EndDialog").Call(v.hwnd, 1)
		return
	}
	v.closing = v.closing || closeWindow
	v.job.stopping = true
	v.job.cancel()
	v.enable(stopID, false)
	if v.job.preview != "" {
		v.status("正在取消读取…")
	} else if v.job.kind == apiFile {
		v.status("正在取消文件下载…")
	} else if v.job.kind == sourceArchive {
		v.status("正在取消源码下载…")
	} else {
		v.status("正在停止下载，等待保存可用的断点…")
	}
}

func (v *dialog) tick() {
	if v.ctx.Err() != nil && !v.closing {
		v.stop(true)
	}
	if v.job == nil {
		return
	}
	select {
	case err := <-v.job.done:
		job := v.job
		v.job.cancel()
		v.job = nil
		if v.closing {
			v.stop(true)
			return
		}
		if job.preview != "" {
			v.showListing(job, err)
		} else {
			v.status(result(err, job.report.text()))
		}
		v.controls()
		v.enable(stopID, true)
		v.text(stopID, "关闭")
		focus := uintptr(linkID)
		if job.preview != "" && len(v.assets) > 0 {
			focus = assetID
		}
		v.user.NewProc("SetFocus").Call(v.item(focus))
	default:
		if s := v.job.report.text(); s != "" && !v.job.stopping {
			v.status(s)
		}
	}
}

func dialogProc(hwnd, msg, wp, lp uintptr) uintptr {
	v := active.Load()
	if v == nil {
		return 0
	}
	switch msg {
	case 0x0110: // WM_INITDIALOG
		v.hwnd = hwnd
		// Keep one extra code unit to detect oversized links instead of
		// silently turning a pasted URL into a different accepted URL.
		v.user.NewProc("SendDlgItemMessageW").Call(hwnd, linkID, 0x00c5, 4097, 0)
		v.user.NewProc("SendDlgItemMessageW").Call(hwnd, summaryID, 0x00c5, 64<<10, 0)
		v.controls()
		if id, _, _ := v.user.NewProc("SetTimer").Call(hwnd, 1, 150, 0); id == 0 {
			v.err = errors.New("无法初始化下载进度")
			v.stop(true)
		}
	case 0x0111: // WM_COMMAND
		switch wp {
		case linkID | (0x0300 << 16): // EN_CHANGE
			v.edited()
		case assetID | (1 << 16): // CBN_SELCHANGE
			v.selectAsset()
		case readID:
			v.read()
		case startID:
			v.start()
		case sourceID:
			v.startSource()
		case stopID:
			v.stop(false)
		default:
			return 0
		}
	case 0x0113: // WM_TIMER
		v.tick()
	case 0x0010: // WM_CLOSE
		v.stop(true)
	default:
		return 0
	}
	return 1
}
