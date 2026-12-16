// SPDX-License-Identifier: GPL-3.0-only
package pinview

import (
	"strings"
	"syscall"
	"unicode/utf8"
	"unsafe"
)

// Accept only the controller's bounded text snapshot. Never read the existing
// clipboard or attach HTML, executable commands or links as extra formats.
func clipboardText(text string) []uint16 {
	if len(text) == 0 || len(text) > 2<<20 || !utf8.ValidString(text) {
		return nil
	}
	text = strings.ReplaceAll(text, "\r\n", "\n")
	text = strings.ReplaceAll(text, "\r", "\n")
	data, err := syscall.UTF16FromString(strings.ReplaceAll(text, "\n", "\r\n"))
	if err != nil { // embedded NUL
		return nil
	}
	return data
}

// Called synchronously on the window's locked OS thread in response to
// a click. Prepare the whole string before opening or clearing the clipboard.
func copyDiagnostic(hwnd uintptr, text string) bool {
	data := clipboardText(text)
	if hwnd == 0 || len(data) == 0 {
		return false
	}
	const movableZeroed, unicodeText = 0x42, 13 // GMEM_MOVEABLE | GMEM_ZEROINIT, CF_UNICODETEXT
	mem, _, _ := kernel.NewProc("GlobalAlloc").Call(movableZeroed, uintptr(len(data)*2))
	if mem == 0 {
		return false
	}
	defer func() {
		if mem != 0 {
			kernel.NewProc("GlobalFree").Call(mem)
		}
	}()
	ptr, _, _ := kernel.NewProc("GlobalLock").Call(mem)
	if ptr == 0 {
		return false
	}
	copy(unsafe.Slice(param[uint16](ptr), len(data)), data)
	kernel.NewProc("GlobalUnlock").Call(mem)
	if ok, _, _ := user.NewProc("OpenClipboard").Call(hwnd); ok == 0 {
		return false
	}
	defer user.NewProc("CloseClipboard").Call()
	if ok, _, _ := user.NewProc("EmptyClipboard").Call(); ok == 0 {
		return false
	}
	if ok, _, _ := user.NewProc("SetClipboardData").Call(unicodeText, mem); ok == 0 {
		return false
	}
	mem = 0 // The clipboard owns the HGLOBAL after a successful transfer.
	return true
}
