package pinview

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"image"
	"image/png"
	"os"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

// The driver never displays a real window, writes hosts or calls the network.
func TestNativeWindow(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	states := make(chan State, 1)
	actions := make(chan string, 16)
	fixture := State{
		Title:      "仓库正文可达 · 部分资源不可用",
		Detail:     "界面示例 · 以下均为模拟数据。头像连接超时，仍可浏览仓库和下载附件。",
		Adaptive:   true,
		Gentle:     true,
		Problem:    true,
		Route:      "直连 · FlClash 未接管",
		WebSummary: "主站候选 12 · 上游 3 · 首选 192.0.2.34 · 近 30 秒 820 KiB/s · 正文 12:17:59",
		DomainReport: "主站    github.com    正文可达 · 候选 12\r\n" +
			"头像    avatars.githubusercontent.com    未映射 · 连接超时 · 候选 4 · 下次重试 12:18:15\r\n" +
			"gist.github.com    未映射 · 连接超时\r\n" +
			"objects.github.com    未映射 · 无可用 DNS 地址\r\n",
		Diagnostic: "模拟诊断\ngithub.com 192.0.2.34",
		Download:   true,
		CanKeep:    true,
		Relay:      true,
		CanEdge:    true,
		CanSwitch:  true,
		Rows: []Row{
			{"github.com", "192.0.2.34 +2", "接力中", "356 ms", "820 KiB/s"},
			{"api.github.com", "192.0.2.114 +1", "接力中", "514 ms", "321 KiB/s"},
			{"raw.githubusercontent.com", "2001:db8:100::154 +2", "接力中", "218 ms", "674 KiB/s"},
			{"release-assets.githubusercontent.com", "198.51.100.42 +2", "接力中", "256 ms", "1.2 MiB/s"},
			{"github.githubassets.com", "203.0.113.26 +2", "接力中", "271 ms", "719 KiB/s"},
			{"codeload.github.com", "192.0.2.203 +1", "接力中", "619 ms", "525 KiB/s"},
			{"avatars.githubusercontent.com", "—", "未映射", "—", "连接超时"},
		},
	}
	states <- fixture
	copied := ""
	focusRequests := 0
	v := &window{ctx: ctx, version: "0.6.4", states: states, actions: actions,
		onProxy:    func() { focusRequests++ },
		copyReport: func(hwnd uintptr, text string) bool { copied = text; return hwnd != 0 },
	}
	err := v.run(func(v *window) error {
		label := func(i int) string {
			var buf [32]uint16
			user.NewProc("GetWindowTextW").Call(v.buttons[i], uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
			return syscall.UTF16ToString(buf[:])
		}
		enabled := func(i int) bool {
			ok, _, _ := user.NewProc("IsWindowEnabled").Call(v.buttons[i])
			return ok != 0
		}
		for n, want := range []string{"重新优选", "复测 Edge", "退回直连", "暂停并恢复", "退出选项", "复制诊断", "仓库与下载", "域名详情", "切到 FlClash", "温和模式 ⇄"} {
			b := v.buttons[n]
			if id, _, _ := user.NewProc("GetDlgCtrlID").Call(b); id != uintptr(buttonBase+n) {
				return errors.New("missing control")
			}
			if label(n) != want || !enabled(n) {
				return errors.New("button not ready: " + want)
			}
		}
		if err := renderExample(v); err != nil {
			return err
		}
		click := func(i int) { send.Call(v.hwnd, wmCommand, uintptr(buttonBase+i), v.buttons[i]) } // BN_CLICKED
		wake := func() { send.Call(v.hwnd, wmTimer, 1, 0) }
		click(buttonProxy)
		if focusRequests != 1 || len(actions) != 0 || v.proxyUntil.IsZero() {
			return errors.New("focus request affected controller state")
		}
		click(buttonMode)
		if len(actions) != 1 || <-actions != "fast" || label(buttonMode) != "温和模式 ⇄" {
			return errors.New("mode changed before controller confirmation")
		}
		fast := fixture
		fast.Gentle = false
		states <- fast
		wake()
		if label(buttonMode) != "快速模式 ⇄" {
			return errors.New("mode did not update")
		}
		click(buttonMode)
		if len(actions) != 1 || <-actions != "gentle" {
			return errors.New("cannot switch back to gentle mode")
		}
		states <- fixture
		wake()
		click(buttonDomains)
		if label(buttonDomains) != "返回列表" || v.snapshot == "" {
			return errors.New("domain details did not open")
		}
		var report [1024]uint16
		user.NewProc("GetWindowTextW").Call(v.reportBox, uintptr(unsafe.Pointer(&report[0])), uintptr(len(report)))
		text := syscall.UTF16ToString(report[:])
		if !strings.Contains(text, "温和模式") || !strings.Contains(text, fixture.WebSummary) || !strings.Contains(text, fixture.DomainReport) ||
			!strings.Contains(text, "模拟诊断\r\ngithub.com") {
			return errors.New("missing domain status or measurements")
		}
		snapshot := v.snapshot
		states <- State{Route: "已暂停"}
		wake()
		click(buttonMode)
		if enabled(buttonMode) || len(actions) != 0 {
			return errors.New("inactive mode command reached controller")
		}
		click(buttonDiagnostic)
		if copied != snapshot || v.state.Route != "已暂停" {
			return errors.New("live refresh changed report under reader")
		}
		click(buttonDomains)
		if v.snapshot != "" || enabled(buttonDomains) || enabled(buttonDiagnostic) {
			return errors.New("inactive details did not close")
		}
		states <- fixture
		wake()
		click(buttonDownload)
		click(buttonDiagnostic)
		if copied != fixture.Diagnostic || label(buttonDiagnostic) != "已复制" {
			return errors.New("native copy action did not report success")
		}
		v.copyUntil = time.Now().Add(-time.Second)
		wake()
		if label(buttonDiagnostic) != "复制诊断" {
			return errors.New("copy feedback did not expire")
		}
		v.copyReport = func(uintptr, string) bool { return false }
		click(buttonDiagnostic)
		if label(buttonDiagnostic) != "复制失败" {
			return errors.New("copy failure was not reported")
		}

		v.exitChoice = func(uintptr) uintptr { return 2 } // IDCANCEL
		click(buttonExit)
		if v.destroyed || len(actions) != 1 {
			return errors.New("cancelled exit changed state")
		}
		v.exitChoice = func(uintptr) uintptr { return exitKeep }
		click(buttonExit)
		if v.destroyed || len(actions) != 2 {
			return errors.New("keep must wait for controller confirmation")
		}
		v.exitChoice = func(uintptr) uintptr {
			states <- State{CanRetry: true}
			wake() // Selection was invalidated while the dialog was open.
			return exitKeep
		}
		click(buttonExit)
		if v.destroyed || len(actions) != 2 {
			return errors.New("stale keep action was accepted")
		}
		if label(buttonExit) != "恢复并退出" || label(buttonSwitch) != "重试主站" || !enabled(buttonSwitch) || enabled(buttonDownload) || enabled(buttonDiagnostic) {
			return errors.New("optional actions not reset")
		}
		click(buttonDownload)
		click(buttonDiagnostic)
		click(buttonSwitch)
		states <- State{CanEdge: true, CanSwitch: true}
		wake()
		if label(buttonSwitch) != "换主站 IP" || !enabled(buttonSwitch) || !enabled(buttonEdge) {
			return errors.New("switch and Edge must be available after recovery")
		}
		click(buttonSwitch)
		click(buttonRefresh)
		states <- State{Busy: true, CanEdge: true}
		wake()
		if enabled(buttonRefresh) || !enabled(buttonEdge) || enabled(buttonSwitch) {
			return errors.New("Edge availability must follow CanEdge independently")
		}
		click(buttonEdge)
		states <- State{Busy: true, CanSwitch: true, CanRetry: true, Relay: true}
		wake()
		if label(buttonSwitch) != "退回直连" {
			return errors.New("relay mode must offer a direct-only switch")
		}
		if enabled(buttonRefresh) || enabled(buttonEdge) || !enabled(buttonSwitch) {
			return errors.New("must allow switching while checks are running")
		}
		click(buttonRefresh) // A disabled control must reject a stale command.
		click(buttonEdge)
		click(buttonSwitch)
		states <- State{}
		wake()
		if !enabled(buttonRefresh) || enabled(buttonEdge) || enabled(buttonSwitch) || label(buttonSwitch) != "换主站 IP" {
			return errors.New("Edge or switch enabled without a candidate")
		}
		click(buttonSwitch)
		click(buttonPause)
		states <- State{Paused: true, Title: "已暂停"}
		wake()
		if enabled(buttonRefresh) || enabled(buttonEdge) || enabled(buttonSwitch) {
			return errors.New("refresh, Edge or switch enabled while paused")
		}
		if !v.state.Paused || label(buttonPause) != "继续优选" {
			return errors.New("pause state not reflected")
		}
		click(buttonPause)
		close(states)
		wake()
		click(buttonExit)
		if !v.destroyed {
			return errors.New("exit button did not destroy window")
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	close(actions)
	for _, want := range []string{"download", "keep", "retry", "switch", "refresh", "edge", "switch", "pause", "resume"} {
		if got := <-actions; got != want {
			t.Fatalf("got %q, want %q", got, want)
		}
	}
	if _, more := <-actions; more {
		t.Fatal("extra action")
	}
}

func TestVerificationStatus(t *testing.T) {
	for status, want := range map[string]int{
		"已验证": teal, "已锁定": teal, "Edge 通过": teal, "接力通过": teal,
		"正文已开始": 0x1a619a, "页面资源部分缺失": 0x865005,
		"Edge 检测": 0x1a619a, "仅系统": 0x865005,
		"Edge 失败": 0xa13a2a, "Edge 超时": 0xa13a2a,
		"复核中": 0x1a619a, "待验证": 0x1a619a, "复测中": 0x1a619a, "换址中": 0x1a619a,
		"等待重试": 0x865005, "请求超时": 0xa13a2a,
		"解析不符": 0xa13a2a, "网页超时": 0xa13a2a, "验证失败": 0xa13a2a,
		"暂无备用": 0x865005, "已暂停": muted,
		"接力中": teal, "超时": 0xa13a2a, "未通过": 0xa13a2a,
		"传输慢": 0x865005, "暂保留": 0x865005, "仅握手": 0x865005,
		"检测中": 0x1a619a, "待测速": 0x1a619a, "切换中": 0x1a619a, "已跳过": muted,
		"未映射": 0x865005, "半通": 0x865005, "接力无路由": 0xa13a2a, "正文停滞": 0xa13a2a,
	} {
		if fg, _ := statusColors(status); fg != want {
			t.Errorf("unexpected color for %s: %06x", status, fg)
		}
	}
}

func TestHeaderLayout(t *testing.T) {
	for _, dpi := range []int{96, 120, 144, 192} {
		for _, width := range []int{minWidth - 18, 800, 928} {
			v := window{dpi: dpi, state: State{DomainReport: "diagnostic", Adaptive: true}, onProxy: func() {}}
			for _, h := range []int{minHeight - 40, 632} {
				g := v.layout(bounds(0, 0, v.px(width), v.px(h)))
				m, d, f := g.button(buttonMode), g.button(buttonDomains), g.button(buttonProxy)
				if int(m.left) <= g.routeEnd || m.right >= d.left || d.right >= f.left || int(f.right) != g.width-g.pad ||
					int(m.top) <= 0 || m.bottom != d.bottom || d.bottom != f.bottom || int(f.bottom) >= g.brand ||
					g.routeEnd-g.pad < v.px(274) {
					t.Fatalf("header controls overlap at %d dpi, width %d", dpi, width)
				}
			}
			v.onProxy = nil
			v.state = State{}
			g := v.layout(bounds(0, 0, v.px(width), v.px(632)))
			if v.enabled(buttonProxy) || g.button(buttonMode) != (rect{}) || g.button(buttonDomains) != (rect{}) || g.button(buttonProxy) != (rect{}) {
				t.Fatal("header should not show unavailable actions")
			}
		}
	}
}

func TestFooterLayout(t *testing.T) {
	for _, state := range []State{{}, {Download: true}, {Diagnostic: "ok"}, {Download: true, Diagnostic: "ok"}} {
		for _, dpi := range []int{96, 120, 144, 192} {
			v := &window{dpi: dpi, state: state}
			for _, w := range []int{minWidth - 18, 799, 800, 928} {
				for _, h := range []int{minHeight - 40, 542, 632} {
					g := v.layout(bounds(0, 0, v.px(w), v.px(h)))
					end := g.pad - 1
					for _, i := range buttonOrder {
						r := g.button(i)
						if (i == buttonDiagnostic && state.Diagnostic == "") || (i == buttonDownload && !state.Download) {
							if r != (rect{}) {
								t.Fatalf("hidden button %d takes space", i)
							}
							continue
						}
						if int(r.left) <= end || int(r.right) > g.width-g.pad || int(r.bottom) > g.height || int(r.top) < g.height-g.footer+v.px(22) || int(r.right-r.left) < v.px(84) {
							t.Fatalf("button %d outside footer or overlapping at %d dpi, width %d", i, dpi, w)
						}
						end = int(r.right)
					}
					if end != g.width-g.pad {
						t.Fatal("toolbar does not fill width")
					}
				}
			}
		}
	}
}

func TestClipboardText(t *testing.T) {
	data := clipboardText("诊断测试 🌐\nGitHub\r\nIP\r")
	if len(data) == 0 || data[len(data)-1] != 0 || syscall.UTF16ToString(data) != "诊断测试 🌐\r\nGitHub\r\nIP\r\n" {
		t.Fatal("diagnostics must use NUL-terminated UTF-16 with Windows newlines")
	}
	for _, bad := range []string{"", "abc\x00def", "\xff", strings.Repeat("x", (2<<20)+1)} {
		if clipboardText(bad) != nil {
			t.Fatal("unsafe clipboard data was accepted")
		}
	}
}

func TestExitRestore(t *testing.T) {
	for _, closeWindow := range []bool{true, false} {
		ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
		states := make(chan State, 1)
		states <- State{CanKeep: true}
		asked := false
		v := &window{ctx: ctx, states: states, exitChoice: func(uintptr) uintptr { asked = true; return exitRestore }}
		err := v.run(func(v *window) error {
			if closeWindow {
				send.Call(v.hwnd, wmClose, 0, 0)
			} else {
				v.activate(buttonExit)
			}
			return nil
		})
		cancel()
		if err != nil || !v.destroyed || asked == closeWindow {
			t.Fatal("restore path unexpected", err, asked, closeWindow)
		}
	}
}

func TestNativeCancellation(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	v := &window{ctx: ctx}
	if err := v.run(func(v *window) error { cancel(); return nil }); err != nil || !v.destroyed {
		t.Fatal("window left running", err)
	}
}

// Draw only the synthetic fixture onto an isolated offscreen DIB. This test
// never reads desktop pixels, other windows, local settings or network data.
func renderExample(v *window) error {
	const width, height = 928, 632
	var bitmapInfo = struct {
		size         uint32
		w, h         int32
		planes, bits uint16
		unused       [6]uint32
	}{size: 40, w: width, h: -height, planes: 1, bits: 32}
	mem, _, err := gdi.NewProc("CreateCompatibleDC").Call(0)
	if mem == 0 {
		return err
	}
	defer gdi.NewProc("DeleteDC").Call(mem)
	var pixels *byte
	bmp, _, err := gdi.NewProc("CreateDIBSection").Call(mem, uintptr(unsafe.Pointer(&bitmapInfo)), 0, uintptr(unsafe.Pointer(&pixels)), 0, 0)
	if bmp == 0 {
		return err
	}
	defer deleteObj.Call(bmp)
	old, _, _ := selectObj.Call(mem, bmp)
	defer selectObj.Call(mem, old)
	v.dpi = 96
	v.createFonts()
	r := bounds(0, 0, width, height)
	v.draw(mem, r)
	layout := v.layout(r)
	for i := range v.buttons {
		if layout.button(i) == (rect{}) {
			continue
		}
		var state uint32
		if !v.enabled(i) {
			state = 4 // ODS_DISABLED
		}
		v.drawButton(mem, layout.button(i), i, state)
	}
	gdi.NewProc("GdiFlush").Call()
	src := unsafe.Slice(pixels, width*height*4)
	dst := image.NewNRGBA(image.Rect(0, 0, width, height))
	for i := 0; i < len(src); i += 4 {
		dst.Pix[i], dst.Pix[i+1], dst.Pix[i+2], dst.Pix[i+3] = src[i+2], src[i+1], src[i], 255
	}
	if dst.NRGBAAt(30, 110).R != 0x10 || dst.NRGBAAt(10, 190).R != 0xf3 {
		return errors.New("native surface did not render")
	}
	if os.Getenv("GA_PINVIEW_CAPTURE") == "1" {
		var data bytes.Buffer
		if err := png.Encode(&data, dst); err != nil {
			return err
		}
		enc := base64.StdEncoding.EncodeToString(data.Bytes())
		for len(enc) > 0 {
			n := min(len(enc), 3000)
			println("PINVIEW_PNG", enc[:n])
			enc = enc[n:]
		}
	}
	return nil
}

func TestNativeSessionEnd(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	cleaned := false
	v := &window{ctx: ctx, onShutdown: func() { cleaned = true; cancel() }}
	err := v.run(func(v *window) error {
		send.Call(v.hwnd, wmEndSession, 0, 0)
		if cleaned {
			return errors.New("cancelled shutdown must leave pins alone")
		}
		send.Call(v.hwnd, wmEndSession, 1, 0)
		if !cleaned {
			return errors.New("did not wait for cleanup")
		}
		return nil
	})
	if err != nil || !v.destroyed {
		t.Fatal("unexpected shutdown result", err)
	}
}
