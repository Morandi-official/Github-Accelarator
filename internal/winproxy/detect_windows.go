package winproxy

import (
	"net"
	"os"
	"path/filepath"
	"syscall"
	"time"
	"unsafe"
)

var (
	kernel        = syscall.NewLazyDLL("kernel32.dll")
	globalFree    = kernel.NewProc("GlobalFree")
	queryOption   = systemProc("wininet.dll", "InternetQueryOptionW")
	tcpTable      = systemProc("iphlpapi.dll", "GetExtendedTcpTable")
	directNetwork networkCache
)

// Resolve non-KnownDLLs by absolute path, including in portable installations.
func systemProc(dll, name string) *syscall.LazyProc {
	var buf [syscall.MAX_PATH]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return nil
	}
	return syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(buf[:n]), dll)).NewProc(name)
}

func Detect() State {
	s, ok := readSettings()
	if !ok {
		return blocked("无法读取 Windows 系统代理设置")
	}
	var adapters []net.Interface
	state := decide(s, ownsProxy, func() ([]net.Interface, error) {
		var err error
		adapters, err = net.Interfaces()
		return adapters, err
	})
	if state.Mode == "direct" {
		state.network = directNetwork.current(time.Now(), adapters, (*net.Interface).Addrs)
	}
	return state
}

// INTERNET_PER_CONN_OPTIONW contains a union of DWORD, LPWSTR and FILETIME.
// uint64 has the needed 8-byte size and native alignment on both Win32/64.
type option struct {
	key   uint32
	value uint64
}

type optionList struct {
	size          uint32
	connection    *uint16
	count, failed uint32
	options       *option
}

func readSettings() (settings, bool) {
	const (
		perConnection = 75 // INTERNET_OPTION_PER_CONNECTION_OPTION
		proxy         = 2
		autoURL       = 4
	)
	if queryOption == nil || queryOption.Find() != nil {
		return settings{}, false
	}
	// Query the same default LAN configuration FlClash sets via WinINet.
	// Flags distinguish an enabled proxy from stale server and PAC strings.
	opts := [...]option{{key: 1}, {key: 2}, {key: 3}, {key: 4}} // flags, server, bypass, auto-config URL
	list := optionList{count: uint32(len(opts)), options: &opts[0]}
	list.size = uint32(unsafe.Sizeof(list))
	size := list.size
	ok, _, _ := queryOption.Call(0, perConnection, uintptr(unsafe.Pointer(&list)), uintptr(unsafe.Pointer(&size)))
	server, good := takeString(&opts[1])
	bypass, valid := takeString(&opts[2])
	pacURL, pacOK := takeString(&opts[3])
	flags := opts[0].value
	if ok == 0 || !good || !valid || !pacOK || flags == 0 {
		return settings{}, false
	}
	return settings{manual: flags&proxy != 0, pac: flags&autoURL != 0, server: server, bypass: bypass, pacURL: pacURL}, true
}

// Strings returned by InternetQueryOptionW are allocated with GlobalAlloc.
func takeString(o *option) (string, bool) {
	ptr := *(**uint16)(unsafe.Pointer(&o.value))
	if ptr == nil {
		return "", true
	}
	defer globalFree.Call(uintptr(unsafe.Pointer(ptr)))
	for n := 0; n < 32768; n++ {
		if *(*uint16)(unsafe.Add(unsafe.Pointer(ptr), n*2)) == 0 {
			return syscall.UTF16ToString(unsafe.Slice(ptr, n)), true
		}
	}
	return "", false
}

func readTable(family uintptr) []byte {
	const ownerPIDListener = 3 // TCP_TABLE_OWNER_PID_LISTENER
	if tcpTable == nil || tcpTable.Find() != nil {
		return nil
	}
	size := uint32(8192)
	for i := 0; i < 3 && size > 0 && size <= 16<<20; i++ {
		buf := make([]byte, size)
		result, _, _ := tcpTable.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)), 0, family, ownerPIDListener, 0)
		if result == 0 {
			return buf
		}
		if result != uintptr(syscall.ERROR_INSUFFICIENT_BUFFER) {
			return nil
		}
	}
	return nil
}

func ownerPID(port int) uint32 {
	return listenerPID(port, readTable(syscall.AF_INET), readTable(syscall.AF_INET6))
}

// A Toolhelp snapshot also works for a core launched by the elevated helper
// service. Only the matching PID is inspected. Names are not signatures.
func processName(pid uint32) string {
	snapshot, err := syscall.CreateToolhelp32Snapshot(syscall.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return ""
	}
	defer syscall.CloseHandle(snapshot)
	var p syscall.ProcessEntry32
	p.Size = uint32(unsafe.Sizeof(p))
	for err = syscall.Process32First(snapshot, &p); err == nil; err = syscall.Process32Next(snapshot, &p) {
		if p.ProcessID == pid {
			return syscall.UTF16ToString(p.ExeFile[:])
		}
	}
	return ""
}

func ownsProxy(port int) bool {
	pid := ownerPID(port)
	if pid == 0 || pid == uint32(os.Getpid()) {
		return false
	}
	return flClashOwner(pid, uint32(os.Getpid()), processName(pid))
}
