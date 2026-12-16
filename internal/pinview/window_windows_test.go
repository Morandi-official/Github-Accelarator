package pinview

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"image"
	"image/png"
	"os"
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
	actions := make(chan string, 8)
	fixture := State{
		Title:    "主站等待重试 · 已锁定 6 / 7",
		Detail:   "界面示例 · 以下均为模拟数据。可点「重试主站」单独检测 github.com。",
		Problem:  true,
		CanRetry: true,
		Rows: []Row{
			{"github.com", "", "请求超时", "", ""},
			{"api.github.com", "192.0.2.114", "已锁定", "514 ms", ""},
			{"raw.githubusercontent.com", "2001:db8:100::154", "已锁定", "218 ms", "674 KiB/s"},
			{"release-assets.githubusercontent.com", "198.51.100.42", "已锁定", "256 ms", "1.2 MiB/s"},
			{"github.githubassets.com", "203.0.113.26", "已锁定", "271 ms", ""},
			{"codeload.github.com", "192.0.2.203", "已锁定", "619 ms", ""},
			{"avatars.githubusercontent.com", "2001:db8:100::133", "已锁定", "308 ms", ""},
		},
	}
	states <- fixture
	v := &window{ctx: ctx, version: "0.5.1", states: states, actions: actions}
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
		for n, want := range []string{"重新优选", "复测 Edge", "重试主站", "暂停并恢复", "恢复并退出"} {
			b := v.buttons[n]
			if id, _, _ := user.NewProc("GetDlgCtrlID").Call(b); id != uintptr(buttonBase+n) {
				return errors.New("missing control")
			}
			if label(n) != want || enabled(n) != (n != buttonEdge) {
				return errors.New("button not ready: " + want)
			}
		}
		if err := renderExample(v); err != nil {
			return err
		}
		click := func(i int) { send.Call(v.hwnd, wmCommand, uintptr(buttonBase+i), v.buttons[i]) } // BN_CLICKED
		wake := func() { send.Call(v.hwnd, wmTimer, 1, 0) }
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
	for _, want := range []string{"retry", "switch", "refresh", "edge", "switch", "pause", "resume"} {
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
		"Edge 检测": 0x1a619a, "仅系统": 0x865005,
		"Edge 失败": 0xa13a2a, "Edge 超时": 0xa13a2a,
		"复核中": 0x1a619a, "待验证": 0x1a619a, "复测中": 0x1a619a, "换址中": 0x1a619a,
		"等待重试": 0x865005, "请求超时": 0xa13a2a,
		"解析不符": 0xa13a2a, "网页超时": 0xa13a2a, "验证失败": 0xa13a2a,
		"暂无备用": 0x865005, "已暂停": muted,
	} {
		if fg, _ := statusColors(status); fg != want {
			t.Errorf("unexpected color for %s: %06x", status, fg)
		}
	}
}

func TestFooterLayout(t *testing.T) {
	for _, dpi := range []int{96, 120, 144, 192} {
		v := &window{dpi: dpi}
		for _, w := range []int{minWidth - 18, 799, 800, 928} {
			g := v.layout(bounds(0, 0, v.px(w), v.px(minHeight-40)))
			end := g.pad + v.px(17*12)
			for i := range v.buttons {
				r := g.button(i)
				if int(r.left) <= end || int(r.right) > g.width-g.pad || int(r.bottom) > g.height || int(r.right-r.left) < v.px(84) {
					t.Fatalf("button %d outside footer or overlapping at %d dpi, width %d", i, dpi, w)
				}
				end = int(r.right)
			}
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
	for i := range v.buttons {
		var state uint32
		if !v.enabled(i) {
			state = 4 // ODS_DISABLED
		}
		v.drawButton(mem, v.layout(r).button(i), i, state)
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
