package save

import (
	"os"
	"syscall"
	"unsafe"
)

// Shared storage typically disallows hard links. Publish atomically using
// renameat2 on the Android ARM64 devices supported by the Termux package.
func publish(from, to string) error {
	a, err := syscall.BytePtrFromString(from)
	if err != nil {
		return err
	}
	b, err := syscall.BytePtrFromString(to)
	if err != nil {
		return err
	}
	const atCwd = ^uintptr(99) // AT_FDCWD = -100
	const noReplace = 1
	_, _, errno := syscall.Syscall6(syscall.SYS_RENAMEAT2, atCwd, uintptr(unsafe.Pointer(a)), atCwd, uintptr(unsafe.Pointer(b)), noReplace, 0)
	if errno == 0 {
		return nil
	}
	if errno == syscall.EINVAL || errno == syscall.ENOSYS || errno == syscall.EOPNOTSUPP {
		return os.Link(from, to)
	}
	return errno
}
