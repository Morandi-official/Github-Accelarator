package pinview

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"runtime"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

const (
	className   = "Morandi.GithubAccelarator.PinView"
	windowTitle = "Github-Accelarator · GitHub 域名优选"
	buttonBase  = 101
	windowStyle = 0x00cf0000 | 0x02000000 // WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN
	minWidth    = 728
	minHeight   = 449

	wmDestroy       = 0x0002
	wmSize          = 0x0005
	wmPaint         = 0x000f
	wmClose         = 0x0010
	wmEndSession    = 0x0016
	wmEraseBkgnd    = 0x0014
	wmGetMinMaxInfo = 0x0024
	wmDrawItem      = 0x002b
	wmKeyDown       = 0x0100
	wmCommand       = 0x0111
	wmTimer         = 0x0113
	wmDPIChanged    = 0x02e0
)

const (
	buttonRefresh = iota
	buttonEdge
	buttonSwitch
	buttonPause
	buttonExit
	buttonDiagnostic
	buttonDownload
	buttonDomains
	buttonProxy
	buttonMode
	buttonCount
)

// Keep existing control IDs stable. Header and footer have separate layouts.
var buttonOrder = [...]int{buttonRefresh, buttonEdge, buttonSwitch, buttonDownload, buttonDiagnostic, buttonPause, buttonExit}

type point struct{ x, y int32 }
type rect struct{ left, top, right, bottom int32 }
type windowClass struct {
	size, style                        uint32
	proc                               uintptr
	classExtra, winExtra               int32
	instance, icon, cursor, background uintptr
	menu, name                         *uint16
	smallIcon                          uintptr
}
type message struct {
	hwnd     uintptr
	id       uint32
	w, l     uintptr
	time     uint32
	position point
	private  uint32
}
type drawItem struct {
	kind, id, item, action, state uint32
	hwnd, dc                      uintptr
	bounds                        rect
	data                          uintptr
}
type paintStruct struct {
	dc              uintptr
	erase           int32
	area            rect
	restore, update int32
	reserved        [32]byte
}

// Only kernel32 (a KnownDLL) is needed to find the actual system directory.
// Never allow a DLL lookup relative to the elevated executable's location.
func systemDirectory() string {
	var buf [syscall.MAX_PATH]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return ""
	}
	return syscall.UTF16ToString(buf[:n])
}

var (
	kernel      = syscall.NewLazyDLL("kernel32.dll")
	system      = systemDirectory()
	user        = syscall.NewLazyDLL(filepath.Join(system, "user32.dll"))
	gdi         = syscall.NewLazyDLL(filepath.Join(system, "gdi32.dll"))
	defaultProc = user.NewProc("DefWindowProcW")
	invalidate  = user.NewProc("InvalidateRect")
	send        = user.NewProc("SendMessageW")
	setDPI      = user.NewProc("SetThreadDpiAwarenessContext")
	getDPI      = user.NewProc("GetDpiForSystem")

	current atomic.Pointer[window]
)

type window struct {
	ctx         context.Context
	version     string
	states      <-chan State
	actions     chan<- string
	state       State
	hwnd        uintptr
	buttons     [buttonCount]uintptr
	dpi         int
	fonts       [fontCount]uintptr
	destroyed   bool
	onShutdown  func()
	onProxy     func()
	reportBox   uintptr
	snapshot    string
	proxyUntil  time.Time
	copyReport  func(uintptr, string) bool
	exitChoice  func(uintptr) uintptr
	copyMessage string
	copyUntil   time.Time
}

func wide(s string) *uint16 {
	u, err := syscall.UTF16PtrFromString(s)
	if err != nil {
		u, _ = syscall.UTF16PtrFromString("—")
	}
	return u
}

// Run owns the window and all its GDI resources on a single OS thread.
// The controller owns both channels and handles hosts cleanup on return.
func Run(ctx context.Context, version string, states <-chan State, actions chan<- string, onShutdown func()) error {
	return RunWithProxy(ctx, version, states, actions, onShutdown, nil)
}

// RunWithProxy accepts only a fixed, no-argument request to focus FlClash.
// Without an ordinary desktop session this action is unavailable.
func RunWithProxy(ctx context.Context, version string, states <-chan State, actions chan<- string, onShutdown, onProxy func()) error {
	view := &window{ctx: ctx, version: version, states: states, actions: actions, onShutdown: onShutdown, onProxy: onProxy, copyReport: copyDiagnostic, exitChoice: chooseExit}
	return view.run(nil)
}

// The optional driver is used only by the isolated, hidden window test.
func (v *window) run(driver func(*window) error) error {
	if v.ctx.Err() != nil {
		return nil
	}
	if system == "" {
		return errors.New("无法定位 Windows 系统目录")
	}
	if !current.CompareAndSwap(nil, v) {
		return errors.New("域名优选窗口已打开")
	}
	defer current.Store(nil)
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	v.dpi = 96
	if setDPI.Find() == nil && getDPI.Find() == nil {
		if previous, _, _ := setDPI.Call(^uintptr(3)); previous != 0 { // PER_MONITOR_AWARE_V2
			defer setDPI.Call(previous)
			if dpi, _, _ := getDPI.Call(); dpi > 0 {
				v.dpi = int(dpi)
			}
		}
	}
	v.state = State{Title: "正在检查网络", Detail: "正在识别直连、系统代理和 FlClash TUN。", Busy: true}
	v.consume()
	instance, _, _ := kernel.NewProc("GetModuleHandleW").Call(0)
	cursor, _, _ := user.NewProc("LoadCursorW").Call(0, 32512) // IDC_ARROW
	wc := windowClass{instance: instance, cursor: cursor, proc: syscall.NewCallback(windowProc), name: wide(className)}
	wc.size = uint32(unsafe.Sizeof(wc))
	if atom, _, err := user.NewProc("RegisterClassExW").Call(uintptr(unsafe.Pointer(&wc))); atom == 0 {
		return fmt.Errorf("注册优选窗口失败，%w", err)
	}
	defer user.NewProc("UnregisterClassW").Call(uintptr(unsafe.Pointer(wc.name)), instance)

	var work rect
	if ok, _, _ := user.NewProc("SystemParametersInfoW").Call(0x30, 0, uintptr(unsafe.Pointer(&work)), 0); ok == 0 { // SPI_GETWORKAREA
		work = rect{0, 0, 1024, 720}
	}
	sw, sh := int(work.right-work.left), int(work.bottom-work.top)
	// Large display scaling on a small laptop must not push the buttons
	// below the work area. Keep the native frame at the OS-provided scale.
	v.dpi = min(v.dpi, max(96, min(sw*96/minWidth, sh*96/minHeight)))
	width, height := min(v.px(944), sw), min(v.px(672), sh)
	create := user.NewProc("CreateWindowExW")
	hwnd, _, err := create.Call(0, uintptr(unsafe.Pointer(wc.name)), uintptr(unsafe.Pointer(wide(windowTitle))), windowStyle,
		uintptr(int(work.left)+(sw-width)/2), uintptr(int(work.top)+(sh-height)/2), uintptr(width), uintptr(height), 0, 0, instance, 0)
	if hwnd == 0 {
		return fmt.Errorf("打开优选窗口失败，%w", err)
	}
	v.hwnd = hwnd
	defer v.freeFonts()
	defer func() {
		if !v.destroyed {
			user.NewProc("DestroyWindow").Call(v.hwnd)
		}
	}()
	v.createFonts()
	for _, i := range append([]int{buttonMode, buttonDomains, buttonProxy}, buttonOrder[:]...) {
		label := v.labels()[i]
		const style = 0x40000000 | 0x10000000 | 0x00010000 | 0x0000000b // child, visible, tab stop, owner-drawn button
		control, _, err := create.Call(0, uintptr(unsafe.Pointer(wide("BUTTON"))), uintptr(unsafe.Pointer(wide(label))),
			style, 0, 0, 0, 0, hwnd, uintptr(buttonBase+i), instance, 0)
		if control == 0 {
			return fmt.Errorf("创建优选按钮失败，%w", err)
		}
		v.buttons[i] = control
	}
	// Native read-only multiline EDIT, with wrapping and a vertical scrollbar.
	// The overlay covers only the table and is initially hidden.
	const reportStyle = 0x40000000 | 0x00010000 | 0x00200000 | 0x0800 | 0x0040 | 0x0004
	v.reportBox, _, err = create.Call(0, uintptr(unsafe.Pointer(wide("EDIT"))), 0, reportStyle, 0, 0, 0, 0, hwnd, buttonBase+buttonCount, instance, 0)
	if v.reportBox == 0 {
		return fmt.Errorf("创建域名详情失败，%w", err)
	}
	v.layoutButtons()
	v.updateControls()
	// Use an HWND timer, so neither a background goroutine nor any IPC
	// needs a pointer into the UI thread. Keep polling even when minimized.
	if timer, _, err := user.NewProc("SetTimer").Call(hwnd, 1, 200, 0); timer == 0 {
		return fmt.Errorf("设置窗口定时器失败，%w", err)
	}
	if driver != nil {
		if err := driver(v); err != nil {
			return err
		}
	} else {
		user.NewProc("ShowWindow").Call(hwnd, 5)
		user.NewProc("UpdateWindow").Call(hwnd)
	}

	getMessage := user.NewProc("GetMessageW")
	dialogKey := user.NewProc("IsDialogMessageW")
	translate, dispatch := user.NewProc("TranslateMessage"), user.NewProc("DispatchMessageW")
	var msg message
	for {
		got, _, err := getMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
		switch int32(got) {
		case -1:
			return fmt.Errorf("窗口消息失败，%w", err)
		case 0:
			return nil
		}
		if msg.id == wmKeyDown {
			switch msg.w {
			case 0x74: // F5
				v.activate(buttonRefresh)
				continue
			case 0x1b: // Escape
				if v.snapshot != "" {
					v.toggleReport()
					continue
				}
				send.Call(hwnd, wmClose, 0, 0)
				continue
			case 0x0d: // Enter
				for i, h := range v.buttons {
					if msg.hwnd == h {
						v.activate(i)
					}
				}
				continue
			}
		}
		if handled, _, _ := dialogKey.Call(hwnd, uintptr(unsafe.Pointer(&msg))); handled == 0 {
			translate.Call(uintptr(unsafe.Pointer(&msg)))
			dispatch.Call(uintptr(unsafe.Pointer(&msg)))
		}
	}
}

// Keep the label, action and enabled state together as the same button
// changes roles. A running relay must always offer a return to direct mode.
func (v *window) siteButton() (label, action string, enabled bool) {
	switch {
	case v.state.Relay:
		return "退回直连", "switch", v.state.CanSwitch
	case v.state.CanRetry:
		return "重试主站", "retry", !v.state.Paused
	default:
		return "换主站 IP", "switch", v.state.CanSwitch
	}
}

// The button shows the mode acknowledged by the controller. Sending the
// target mode explicitly also makes two rapid clicks idempotent.
func (v *window) probeMode() (current, target string) {
	if v.state.Gentle {
		return "温和模式", "fast"
	}
	return "快速模式", "gentle"
}

func (v *window) labels() [buttonCount]string {
	pause := "暂停并恢复"
	if v.state.Paused {
		pause = "继续优选"
	}
	change, _, _ := v.siteButton()
	copyLabel := "复制诊断"
	if v.copyMessage != "" {
		copyLabel = v.copyMessage
	}
	exit := "恢复并退出"
	if v.state.CanKeep {
		exit = "退出选项"
	}
	domains := "域名详情"
	if v.snapshot != "" {
		domains = "返回列表"
	}
	mode, _ := v.probeMode()
	return [buttonCount]string{"重新优选", "复测 Edge", change, pause, exit, copyLabel, "仓库与下载", domains, "切到 FlClash", mode + " ⇄"}
}

func (v *window) enabled(i int) bool {
	switch i {
	case buttonRefresh:
		return !v.state.Paused && !v.state.Busy
	case buttonEdge:
		return v.state.CanEdge
	case buttonSwitch:
		_, _, enabled := v.siteButton()
		return enabled
	case buttonDiagnostic:
		return v.state.Diagnostic != "" || v.snapshot != ""
	case buttonDomains:
		return v.state.DomainReport != "" || v.snapshot != ""
	case buttonProxy:
		return v.onProxy != nil
	case buttonMode:
		return v.state.Adaptive
	case buttonDownload:
		return v.state.Download
	case buttonPause, buttonExit:
		return true
	}
	return false
}

const (
	exitRestore = 6 // IDYES
	exitKeep    = 7 // IDNO
)

func chooseExit(hwnd uintptr) uintptr {
	const flags = 0x03 | 0x30 // MB_YESNOCANCEL | MB_ICONWARNING, defaults to Yes
	const prompt = "退出时恢复原有的 hosts 设置吗？\r\n\r\n是   恢复原设置并退出（推荐）。\r\n否   保留已验证的公网 IP 并退出。\r\n取消   继续运行。\r\n\r\n保留的 IP 可能失效。退出后切网或开启 FlClash 时不会自动更新或撤销。"
	choice, _, _ := user.NewProc("MessageBoxW").Call(hwnd, uintptr(unsafe.Pointer(wide(prompt))), uintptr(unsafe.Pointer(wide("Github-Accelarator · 退出选项"))), flags)
	return choice
}

func (v *window) activate(i int) {
	if !v.enabled(i) {
		return
	}
	action := "refresh"
	switch i {
	case buttonEdge:
		action = "edge"
	case buttonSwitch:
		_, action, _ = v.siteButton()
	case buttonMode:
		_, action = v.probeMode()
	case buttonDomains:
		v.toggleReport()
		return
	case buttonProxy:
		v.proxyUntil = time.Now().Add(15 * time.Second)
		invalidate.Call(v.hwnd, 0, 0)
		v.onProxy()
		return
	case buttonDiagnostic:
		report := v.state.Diagnostic
		if v.snapshot != "" {
			report = v.snapshot
		}
		v.copyMessage = "复制失败"
		if v.copyReport != nil && v.copyReport(v.hwnd, report) {
			v.copyMessage = "已复制"
		}
		v.copyUntil = time.Now().Add(2200 * time.Millisecond)
		v.updateControls()
		return
	case buttonDownload:
		action = "download"
	case buttonPause:
		action = "pause"
		if v.state.Paused {
			action = "resume"
		}
	case buttonExit:
		choice := uintptr(exitRestore)
		if v.state.CanKeep && v.exitChoice != nil {
			choice = v.exitChoice(v.hwnd)
		}
		switch choice {
		case exitRestore:
			send.Call(v.hwnd, wmClose, 0, 0)
			return
		case exitKeep:
			// MessageBoxW processes timers while open. Ignore stale requests if
			// FlClash took over or a network change invalidated the selection.
			if !v.state.CanKeep || v.destroyed || v.ctx.Err() != nil {
				return
			}
			action = "keep" // The controller confirms the write before cancelling.
		default:
			return
		}
	}
	select {
	case v.actions <- action:
	default:
	}
}

// Freeze the report when opened so the reader can scroll and copy the
// same measurements. Network status and controls continue updating.
func (v *window) toggleReport() {
	if v.snapshot == "" {
		report := "域名快照  " + time.Now().Format("15:04:05")
		if v.state.Adaptive {
			mode, _ := v.probeMode()
			report += "    " + mode
		}
		report += "    " + v.state.WebSummary + "\r\n\r\n" + v.state.DomainReport
		if v.state.Diagnostic != "" {
			report += "\r\n\r\n候选与检测记录\r\n" + v.state.Diagnostic
		}
		text := clipboardText(report)
		if len(text) == 0 {
			return
		}
		ok, _, _ := user.NewProc("SetWindowTextW").Call(v.reportBox, uintptr(unsafe.Pointer(&text[0])))
		if ok == 0 {
			return
		}
		v.snapshot = report
	} else {
		v.snapshot = ""
		user.NewProc("SetWindowTextW").Call(v.reportBox, 0)
	}
	v.copyMessage = ""
	v.layoutButtons()
	v.updateControls()
	if v.snapshot != "" {
		user.NewProc("SetFocus").Call(v.reportBox)
		send.Call(v.reportBox, 0x00b1, 0, 0) // EM_SETSEL
		send.Call(v.reportBox, 0x00b7, 0, 0) // EM_SCROLLCARET
	} else {
		user.NewProc("SetFocus").Call(v.buttons[buttonDomains])
	}
}

// Drain bounded bursts so user input and Ctrl+C remain responsive during DNS
// selection. A closed state channel can still display its last snapshot.
func (v *window) consume() (changed bool) {
	if !v.proxyUntil.IsZero() && !time.Now().Before(v.proxyUntil) {
		v.proxyUntil = time.Time{}
		changed = true
	}
	if v.copyMessage != "" && !time.Now().Before(v.copyUntil) {
		v.copyMessage = ""
		changed = true
	}
	for range 32 {
		select {
		case s, ok := <-v.states:
			if !ok {
				v.states = nil
				return changed
			}
			reflow := (s.Diagnostic == "") != (v.state.Diagnostic == "") || (s.DomainReport == "") != (v.state.DomainReport == "") || s.Download != v.state.Download || s.Adaptive != v.state.Adaptive
			v.state = s
			if reflow {
				v.layoutButtons()
			}
			changed = true
		default:
			return changed
		}
	}
	return changed
}

func (v *window) updateControls() {
	enable := user.NewProc("EnableWindow")
	for _, i := range []int{buttonRefresh, buttonEdge, buttonSwitch, buttonDiagnostic, buttonDownload, buttonDomains, buttonProxy, buttonMode} {
		var enabled uintptr
		if v.enabled(i) {
			enabled = 1
		}
		enable.Call(v.buttons[i], enabled)
	}
	for _, i := range []int{buttonSwitch, buttonPause, buttonDiagnostic, buttonExit, buttonDomains, buttonMode} {
		user.NewProc("SetWindowTextW").Call(v.buttons[i], uintptr(unsafe.Pointer(wide(v.labels()[i]))))
	}
	for _, b := range v.buttons {
		invalidate.Call(b, 0, 0)
	}
	invalidate.Call(v.hwnd, 0, 0)
}

func (v *window) layoutButtons() {
	if v.buttons[buttonExit] == 0 {
		return
	}
	var r rect
	user.NewProc("GetClientRect").Call(v.hwnd, uintptr(unsafe.Pointer(&r)))
	l := v.layout(r)
	for i, b := range v.buttons {
		area := l.button(i)
		if area.right <= area.left {
			user.NewProc("ShowWindow").Call(b, 0) // hidden until available
			continue
		}
		user.NewProc("MoveWindow").Call(b, uintptr(area.left), uintptr(area.top), uintptr(area.right-area.left), uintptr(area.bottom-area.top), 1)
		if i == buttonDiagnostic || i == buttonDownload || i == buttonDomains || i == buttonProxy || i == buttonMode {
			user.NewProc("ShowWindow").Call(b, 8) // SW_SHOWNA
		}
	}
	if v.reportBox != 0 {
		if v.snapshot == "" {
			user.NewProc("ShowWindow").Call(v.reportBox, 0)
		} else {
			inset := v.px(12)
			send.Call(v.reportBox, 0x30, v.fonts[fontNormal], 1) // WM_SETFONT
			user.NewProc("MoveWindow").Call(v.reportBox, uintptr(l.pad+inset), uintptr(l.table+inset),
				uintptr(max(1, l.width-2*(l.pad+inset))), uintptr(max(1, l.height-l.footer-l.table-2*inset)), 1)
			user.NewProc("ShowWindow").Call(v.reportBox, 8)
		}
	}
}

// Convert a non-Go pointer to a Win32 structure or locked HGLOBAL. The
// caller keeps it valid only for the callback or the duration of the lock.
func param[T any](lp uintptr) *T { return *(**T)(unsafe.Pointer(&lp)) }

func windowProc(hwnd, id, wp, lp uintptr) uintptr {
	if v := current.Load(); v != nil {
		switch id {
		case wmGetMinMaxInfo:
			if lp != 0 {
				mm := param[[5]point](lp)
				mm[3] = point{int32(v.px(minWidth)), int32(v.px(minHeight))}
			}
			return 0
		case wmDPIChanged:
			if lp != 0 && wp&0xffff != 0 {
				v.dpi = int(wp & 0xffff)
				v.createFonts()
				r := param[rect](lp)
				user.NewProc("SetWindowPos").Call(hwnd, 0, uintptr(r.left), uintptr(r.top), uintptr(r.right-r.left), uintptr(r.bottom-r.top), 0x14)
				v.layoutButtons()
				invalidate.Call(hwnd, 0, 0)
			}
			return 0
		case wmTimer:
			if v.ctx.Err() != nil {
				user.NewProc("DestroyWindow").Call(hwnd)
			} else if v.consume() {
				v.updateControls()
			}
			return 0
		case wmSize:
			if wp != 1 {
				v.layoutButtons()
				invalidate.Call(hwnd, 0, 0)
			}
			return 0
		case wmEraseBkgnd:
			return 1
		case wmPaint:
			v.paint(hwnd)
			return 0
		case wmDrawItem:
			if wp >= buttonBase && wp < buttonBase+buttonCount && lp != 0 {
				item := param[drawItem](lp)
				v.drawButton(item.dc, item.bounds, int(wp-buttonBase), item.state)
				return 1
			}
		case wmCommand:
			i := int(wp) - buttonBase
			if i >= 0 && i < len(v.buttons) && lp == v.buttons[i] && lp != 0 {
				v.activate(i)
				return 0
			}
		case wmEndSession:
			if wp != 0 && v.onShutdown != nil {
				v.onShutdown()
			}
			return 0
		case wmClose:
			user.NewProc("DestroyWindow").Call(hwnd)
			return 0
		case wmDestroy:
			v.destroyed = true
			user.NewProc("PostQuitMessage").Call(0)
			return 0
		}
	}
	r, _, _ := defaultProc.Call(hwnd, id, wp, lp)
	return r
}
