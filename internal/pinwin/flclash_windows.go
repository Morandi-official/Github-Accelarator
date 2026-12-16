// SPDX-License-Identifier: GPL-3.0-only
package pinwin

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

// ProxyAction lets the foreground UI request only the fixed focus action.
// There is no target, path, port or executable argument in the protocol.
func ProxyAction(nonce string) func() {
	e, err := edgeSession(nonce, false)
	if err != nil {
		return nil
	}
	e.close()
	return func() {
		events, err := edgeSession(nonce, false)
		if err == nil {
			defer events.close()
			// The regular desktop owns the focus action but the pin window
			// receives the click. Grant focus to our verified parent only.
			if pid := os.Getppid(); pid > 0 && checkParent() == nil && os.Getppid() == pid {
				if user, err := systemDLL("user32.dll"); err == nil {
					user.NewProc("AllowSetForegroundWindow").Call(uintptr(pid))
				}
			}
			if signal(events[proxyRequest]) {
				return
			}
		}
		ShowError(errors.New("普通权限窗口已关闭，请从系统托盘打开 FlClash。"))
	}
}

// Match FlClash v0.9.4's top-level window. A helper, proxy setting or
// leftover listener alone must never be treated as a running desktop app.
// These checks identify a window, not a trust anchor for launching code.
func flClashImage(path string) bool {
	return filepath.IsAbs(path) && strings.EqualFold(filepath.Base(path), "FlClash.exe")
}

func flClashProcess(pid uint32) bool {
	if pid == 0 || pid == uint32(os.Getpid()) {
		return false
	}
	p, err := syscall.OpenProcess(processQuery, false, pid)
	if err != nil {
		return false
	}
	defer syscall.CloseHandle(p)
	if sameAccount(p) != nil {
		return false
	}
	var token syscall.Token
	if syscall.OpenProcessToken(p, syscall.TOKEN_QUERY, &token) != nil {
		return false
	}
	defer token.Close()
	var high, size uint32
	if syscall.GetTokenInformation(token, syscall.TokenElevation, (*byte)(unsafe.Pointer(&high)), 4, &size) != nil || high != 0 || !mediumIntegrity(token) {
		return false
	}
	var theirs, ours uint32
	getSession := kernel.NewProc("ProcessIdToSessionId")
	if ok, _, _ := getSession.Call(uintptr(pid), uintptr(unsafe.Pointer(&theirs))); ok == 0 {
		return false
	}
	if ok, _, _ := getSession.Call(uintptr(os.Getpid()), uintptr(unsafe.Pointer(&ours))); ok == 0 || theirs != ours {
		return false
	}
	var buf [32768]uint16
	size = uint32(len(buf))
	ok, _, _ := kernel.NewProc("QueryFullProcessImageNameW").Call(uintptr(p), 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)))
	return ok != 0 && size <= uint32(len(buf)) && flClashImage(syscall.UTF16ToString(buf[:size]))
}

func showFlClash() {
	if !Ordinary() {
		return
	}
	user, err := systemDLL("user32.dll")
	if err != nil {
		ShowError(err)
		return
	}
	message := focusFlClash(user)
	if message == "" {
		return
	}
	title, _ := syscall.UTF16PtrFromString("Github-Accelarator · FlClash")
	body, _ := syscall.UTF16PtrFromString(message + "\r\n\r\n在 FlClash 中开启系统代理或 TUN 后，加速器会自动撤销 hosts 映射。")
	user.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(body)), uintptr(unsafe.Pointer(title)), 0x10040) // MB_SETFOREGROUND | MB_ICONINFORMATION
}

func focusFlClash(user *syscall.LazyDLL) string {
	const unavailable = "没有找到正在运行的普通权限 FlClash 窗口。请自行启动 FlClash，或从系统托盘打开。"
	const denied = "Windows 未能将 FlClash 切到前台。请从系统托盘打开。"
	class, _ := syscall.UTF16PtrFromString("FLUTTER_RUNNER_WIN32_WINDOW")
	title, _ := syscall.UTF16PtrFromString("FlClash")
	hwnd, _, _ := user.NewProc("FindWindowW").Call(uintptr(unsafe.Pointer(class)), uintptr(unsafe.Pointer(title)))
	if hwnd == 0 {
		return unavailable
	}
	owner := func() uint32 {
		var pid uint32
		user.NewProc("GetWindowThreadProcessId").Call(hwnd, uintptr(unsafe.Pointer(&pid)))
		return pid
	}
	pid := owner()
	if !flClashProcess(pid) || owner() != pid {
		return unavailable
	}
	cmd := uintptr(5) // SW_SHOW, preserve a maximized window
	if minimized, _, _ := user.NewProc("IsIconic").Call(hwnd); minimized != 0 {
		cmd = 9 // SW_RESTORE
	}
	user.NewProc("ShowWindowAsync").Call(hwnd, cmd)
	for range 8 {
		if owner() != pid {
			return unavailable
		}
		if visible, _, _ := user.NewProc("IsWindowVisible").Call(hwnd); visible != 0 {
			user.NewProc("SetForegroundWindow").Call(hwnd)
			if fg, _, _ := user.NewProc("GetForegroundWindow").Call(); fg == hwnd {
				return ""
			}
			return denied
		}
		time.Sleep(35 * time.Millisecond)
	}
	return denied
}
