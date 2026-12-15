package edgeprobe

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var kernel = syscall.NewLazyDLL("kernel32.dll") // KnownDLL

// Do not trust PATH, user registrations or environment directory overrides.
func systemDirectory() string {
	var buf [syscall.MAX_PATH]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return ""
	}
	return syscall.UTF16ToString(buf[:])
}

func folder(system string, id uintptr) string {
	if system == "" {
		return ""
	}
	dll, err := syscall.LoadDLL(filepath.Join(system, "shell32.dll"))
	if err != nil {
		return ""
	}
	defer dll.Release()
	get, err := dll.FindProc("SHGetFolderPathW")
	if err != nil {
		return ""
	}
	var buf [syscall.MAX_PATH]uint16
	hr, _, _ := get.Call(0, id, 0, 0, uintptr(unsafe.Pointer(&buf[0])))
	path := syscall.UTF16ToString(buf[:])
	if hr != 0 || !filepath.IsAbs(path) || len(filepath.VolumeName(path)) != 2 {
		return ""
	}
	return path
}

func installed(system string) string {
	// CSIDL_PROGRAM_FILESX86, CSIDL_PROGRAM_FILES
	for _, id := range []uintptr{0x2a, 0x26} {
		base := folder(system, id)
		if base == "" {
			continue
		}
		file := filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe")
		real, err := filepath.EvalSymlinks(file)
		if err != nil || !strings.EqualFold(real, file) {
			continue
		}
		if info, err := os.Stat(file); err == nil && info.Mode().IsRegular() {
			return file
		}
	}
	return ""
}

func ordinaryToken() bool {
	token, err := syscall.OpenCurrentProcessToken()
	if err != nil {
		return false
	}
	defer token.Close()
	var elevated, n uint32
	err = syscall.GetTokenInformation(token, syscall.TokenElevation, (*byte)(unsafe.Pointer(&elevated)), 4, &n)
	return err == nil && n == 4 && elevated == 0
}

// A mandatory UserDataDir policy overrides --user-data-dir. If present
// or unreadable, decline the test. No policy value or profile is read.
func profileAllowed(root syscall.Handle) bool {
	path, _ := syscall.UTF16PtrFromString(`Software\Policies\Microsoft\Edge`)
	var key syscall.Handle
	err := syscall.RegOpenKeyEx(root, path, 0, syscall.KEY_QUERY_VALUE, &key)
	if err != nil {
		return err == syscall.ERROR_FILE_NOT_FOUND || err == syscall.ERROR_PATH_NOT_FOUND
	}
	defer syscall.RegCloseKey(key)
	name, _ := syscall.UTF16PtrFromString("UserDataDir")
	var size uint32
	return syscall.RegQueryValueEx(key, name, nil, nil, nil, &size) == syscall.ERROR_FILE_NOT_FOUND
}

func check(ctx context.Context) string {
	// This gate is unconditional, including in CI. The privileged hosts
	// writer must never launch a browser.
	if !ordinaryToken() {
		return unknown
	}
	return probe(ctx)
}

func probe(parent context.Context) string {
	ctx, cancel := context.WithTimeout(parent, 25*time.Second)
	defer cancel()
	if !profileAllowed(syscall.HKEY_LOCAL_MACHINE) || !profileAllowed(syscall.HKEY_CURRENT_USER) {
		return unknown
	}
	system := systemDirectory()
	exe := installed(system)
	local := folder(system, 0x1c) // CSIDL_LOCAL_APPDATA
	if exe == "" || local == "" {
		return unknown
	}
	return withSession(filepath.Join(local, "Temp"), func(dir string) string {
		if ctx.Err() != nil {
			return cancelled
		}
		return run(ctx, system, exe, dir)
	})
}

// Remove only the exact, newly created directory, after the job has closed.
// On Windows, process teardown briefly keeps some profile files open.
func withSession(base string, f func(string) string) string {
	dir, err := os.MkdirTemp(base, "Github-Accelarator-Edge-")
	if err != nil {
		return unknown
	}
	defer func() {
		for i := 0; i < 5; i++ {
			if os.RemoveAll(dir) == nil {
				return
			}
			time.Sleep(100 * time.Millisecond)
		}
	}()
	return f(dir)
}
