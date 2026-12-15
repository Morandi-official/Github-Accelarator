// Package pinwin provides Windows desktop elevation, cross-session exclusion
// and a separate cleanup process for temporary system-wide hosts entries.
package pinwin

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"
)

var kernel = syscall.NewLazyDLL("kernel32.dll") // KnownDLL

const processQuery = 0x1000 // PROCESS_QUERY_LIMITED_INFORMATION

func systemDirectory() (string, error) {
	var buf [syscall.MAX_PATH]uint16
	n, _, err := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return "", fmt.Errorf("读取系统目录失败 %w", err)
	}
	return syscall.UTF16ToString(buf[:n]), nil
}

func systemDLL(name string) (*syscall.LazyDLL, error) {
	dir, err := systemDirectory()
	if err != nil {
		return nil, err
	}
	dll := syscall.NewLazyDLL(filepath.Join(dir, name))
	return dll, dll.Load()
}

func elevated() (bool, error) {
	token, err := syscall.OpenCurrentProcessToken()
	if err != nil {
		return false, err
	}
	defer token.Close()
	var flag, n uint32
	err = syscall.GetTokenInformation(token, syscall.TokenElevation, (*byte)(unsafe.Pointer(&flag)), 4, &n)
	return flag != 0, err
}

func userSID(process syscall.Handle) (string, error) {
	var token syscall.Token
	if err := syscall.OpenProcessToken(process, syscall.TOKEN_QUERY, &token); err != nil {
		return "", err
	}
	defer token.Close()
	user, err := token.GetTokenUser()
	if err != nil {
		return "", err
	}
	return user.User.Sid.String()
}

func sameAccount(process syscall.Handle) error {
	self, err := syscall.GetCurrentProcess()
	if err != nil {
		return err
	}
	own, err := userSID(self)
	if err != nil {
		return err
	}
	other, err := userSID(process)
	if err != nil {
		return err
	}
	if own != other {
		return errors.New("管理员账户与当前桌面账户不同，无法安全识别当前用户的代理")
	}
	return nil
}

// WinINet settings belong to the logged-on user. Do not rely on another
// administrator's registry hive if credentials were supplied at the UAC prompt.
func checkDesktopUser() error {
	user, err := systemDLL("user32.dll")
	if err != nil {
		return err
	}
	window, _, _ := user.NewProc("GetShellWindow").Call()
	if window == 0 {
		return errors.New("请在当前登录用户的 Windows 桌面中启动程序")
	}
	var pid uint32
	user.NewProc("GetWindowThreadProcessId").Call(window, uintptr(unsafe.Pointer(&pid)))
	shell, err := syscall.OpenProcess(processQuery, false, pid)
	if err != nil {
		return fmt.Errorf("无法核对当前登录账户 %w", err)
	}
	defer syscall.CloseHandle(shell)
	return sameAccount(shell)
}

func executable() (string, error) {
	path, err := os.Executable()
	if err != nil {
		return "", err
	}
	if !filepath.IsAbs(path) || !strings.EqualFold(filepath.Ext(path), ".exe") {
		return "", errors.New("无法确定当前 ga.exe 的路径")
	}
	return path, nil
}

// Elevate requests UAC for exactly one of the two fixed operations. No
// environment paths, script interpreters, extra arguments or URLs are used.
// A true result tells the original process to exit without touching hosts.
func Elevate(command string) (bool, error) {
	if command != "pin" && command != "restore" {
		return false, errors.New("未知的系统操作")
	}
	admin, err := elevated()
	if err != nil {
		return false, fmt.Errorf("无法确认管理员权限 %w", err)
	}
	if admin {
		if command == "pin" {
			return false, checkDesktopUser()
		}
		return false, nil
	}
	_, err = runAs(command, "", false)
	return err == nil, err
}

// SHELLEXECUTEINFOW. The ABI aligns pointers to the native word size.
type executeInfo struct {
	size, mask                    uint32
	window                        uintptr
	verb, file, params, directory *uint16
	show                          int32
	instance, idList, class, key  uintptr
	hotKey                        uint32
	icon, process                 uintptr
}

// Only the regular desktop's Edge worker needs to keep the process handle.
// Never pass a URL, path argument or user-supplied switch to the UAC child.
func runAs(command, nonce string, directOnly bool) (syscall.Handle, error) {
	mask := uint32(0x100 | 0x400) // NOASYNC | FLAG_NO_UI
	switch {
	case command == "pin" && validNonce(nonce):
		command = "pin-edge " + nonce
		if directOnly {
			command += " -direct"
		}
		mask |= 0x40 // SEE_MASK_NOCLOSEPROCESS
	case nonce == "" && (command == "pin" || command == "restore"):
	default:
		return 0, errors.New("未知的系统操作")
	}
	path, err := executable()
	if err != nil {
		return 0, err
	}
	dir, err := systemDirectory()
	if err != nil {
		return 0, err
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	ole, err := systemDLL("ole32.dll")
	if err != nil {
		return 0, err
	}
	// ShellExecuteEx may use COM. Initialize this thread for the duration.
	hr, _, _ := ole.NewProc("CoInitializeEx").Call(0, 6)
	if hr == 0 || hr == 1 {
		defer ole.NewProc("CoUninitialize").Call()
	}
	shell, err := systemDLL("shell32.dll")
	if err != nil {
		return 0, err
	}
	file, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return 0, err
	}
	cwd, err := syscall.UTF16PtrFromString(dir)
	if err != nil {
		return 0, err
	}
	params, err := syscall.UTF16PtrFromString(command)
	if err != nil {
		return 0, err
	}
	verb, _ := syscall.UTF16PtrFromString("runas")
	// The UAC prompt is always handled by Windows.
	info := executeInfo{mask: mask, verb: verb, file: file, params: params, directory: cwd, show: 1}
	info.size = uint32(unsafe.Sizeof(info))
	ok, _, callErr := shell.NewProc("ShellExecuteExW").Call(uintptr(unsafe.Pointer(&info)))
	runtime.KeepAlive(info)
	if ok == 0 {
		if errors.Is(callErr, syscall.Errno(1223)) {
			return 0, errors.New("已取消管理员授权，未更改 hosts")
		}
		return 0, fmt.Errorf("请求管理员权限失败 %w", callErr)
	}
	if nonce != "" && info.process == 0 {
		return 0, errors.New("无法监视优选窗口，已停用 Edge 检测")
	}
	return syscall.Handle(info.process), nil
}

// HideConsole detaches only from a private console, never the user's shell.
func HideConsole() {
	var pids [2]uint32
	n, _, _ := kernel.NewProc("GetConsoleProcessList").Call(uintptr(unsafe.Pointer(&pids[0])), uintptr(len(pids)))
	if n == 1 && int(pids[0]) == os.Getpid() {
		kernel.NewProc("FreeConsole").Call()
	}
}

func ShowError(err error) {
	if err == nil {
		return
	}
	user, e := systemDLL("user32.dll")
	body, invalid := syscall.UTF16PtrFromString(err.Error())
	if e != nil || invalid != nil {
		fmt.Fprintln(os.Stderr, err)
		return
	}
	title, _ := syscall.UTF16PtrFromString("Github-Accelarator")
	user.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(body)), uintptr(unsafe.Pointer(title)), 0x10)
}
