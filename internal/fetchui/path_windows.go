package fetchui

import (
	"errors"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"
)

// OPENFILENAMEW as defined by commdlg.h.
type fileDialog struct {
	size                   uint32
	owner, instance        uintptr
	filter, customFilter   *uint16
	maxCustom, filterIndex uint32
	file                   *uint16
	maxFile                uint32
	fileTitle              *uint16
	maxTitle               uint32
	initialDir, title      *uint16
	flags                  uint32
	fileOffset, extension  uint16
	defaultExt             *uint16
	customData, hook       uintptr
	template               *uint16
	reserved               uintptr
	reserved2, flagsEx     uint32
}

func localPath(s string) bool {
	vol := filepath.VolumeName(s)
	return len(vol) == 2 && vol[1] == ':' && filepath.IsAbs(s) &&
		filepath.Clean(s) == s && filepath.IsLocal(s[3:]) &&
		!strings.HasSuffix(s, ".") && !strings.HasSuffix(s, " ")
}

func (v *dialog) selectPath(name string) (string, error) {
	file := make([]uint16, 32768)
	p, err := syscall.UTF16FromString(name)
	if err != nil {
		return "", err
	}
	copy(file, p)
	// Explorer picker, keep the working directory, avoid test-file writes,
	// shortcut expansion and recent-items history. save refuses all overwrites.
	dialog := fileDialog{
		owner: v.hwnd, file: &file[0], maxFile: uint32(len(file)),
		title: wide("保存 Release 附件"),
		flags: 0x80000 | 0x800000 | 0x04 | 0x08 | 0x800 | 0x10000 | 0x100000 | 0x2000000,
	}
	dialog.size = uint32(unsafe.Sizeof(dialog))
	ok, _, _ := v.common.NewProc("GetSaveFileNameW").Call(uintptr(unsafe.Pointer(&dialog)))
	runtime.KeepAlive(dialog)
	if ok == 0 {
		if code, _, _ := v.common.NewProc("CommDlgExtendedError").Call(); code == 0 {
			return "", nil
		}
		return "", errors.New("无法选择保存位置，请重试")
	}
	path := syscall.UTF16ToString(file)
	if !localPath(path) {
		return "", errors.New("请在本机磁盘上选择普通文件名")
	}
	return path, nil
}
