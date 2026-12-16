package hostfile

import (
	"bytes"
	"crypto/rand"
	"errors"
	"fmt"
	"io"
	"net/netip"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"time"
	"unsafe"
)

var (
	kernel          = syscall.NewLazyDLL("kernel32.dll")
	systemDirectory = kernel.NewProc("GetSystemDirectoryW")
	replaceFile     = kernel.NewProc("ReplaceFileW")
	setInformation  = kernel.NewProc("SetFileInformationByHandle")
	security        = syscall.NewLazyDLL("advapi32.dll").NewProc("GetKernelObjectSecurity")
	errConflict     = errors.New("hosts 正在被其他程序修改，请稍后重试")
	errType         = errors.New("hosts 路径不是普通本地文件，或包含链接，已停止操作")
	errReadonly     = errors.New("hosts 为只读文件，已停止操作，请确认权限后重试")
)

const backupSuffix = ".ga-original.bak"

// Apply replaces the app's mappings. Nil or empty pins remove them. Never
// trust an environment variable, a user-editable path or a command-line
// argument to choose the elevated write target.
func Apply(pins map[string]netip.Addr) ([]string, error) {
	path, err := systemHosts()
	if err != nil {
		return nil, err
	}
	return applyAt(path, pins)
}

func systemHosts() (string, error) {
	var buf [syscall.MAX_PATH]uint16
	n, _, _ := systemDirectory.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return "", errors.New("无法确定 Windows 系统目录")
	}
	return filepath.Join(syscall.UTF16ToString(buf[:n]), "drivers", "etc", "hosts"), nil
}

// VerifyPublic lets the guard check the final write independently before
// honoring an explicit keep request. It never accepts a path from IPC.
func VerifyPublic() error {
	path, err := systemHosts()
	if err != nil {
		return err
	}
	return verifyPublicAt(path)
}

func verifyPublicAt(path string) error {
	if err := checkDir(filepath.Dir(path)); err != nil {
		return err
	}
	current, err := read(path, false)
	if err != nil {
		return err
	}
	defer current.close()
	return verifyPublic(current.image)
}

func applyAt(path string, pins map[string]netip.Addr) ([]string, error) {
	for attempt := 0; ; attempt++ {
		skipped, err := update(path, pins)
		// Bounded retries for atomic saves by editors and transient sharing
		// violations. Never retry by truncating the existing file in place.
		if err == nil {
			return skipped, nil
		}
		if attempt == 3 || !(errors.Is(err, errConflict) || errors.Is(err, syscall.Errno(32)) || errors.Is(err, syscall.Errno(33))) {
			return nil, fmt.Errorf("更新 hosts 失败：%w", err)
		}
		time.Sleep(time.Duration(40<<attempt) * time.Millisecond)
	}
}

func checkDir(dir string) error {
	if !filepath.IsAbs(dir) || len(filepath.VolumeName(dir)) != 2 {
		return errType
	}
	for {
		p, err := syscall.UTF16PtrFromString(dir)
		if err != nil {
			return err
		}
		attr, err := syscall.GetFileAttributes(p)
		if err != nil {
			return err
		}
		if attr&syscall.FILE_ATTRIBUTE_DIRECTORY == 0 || attr&syscall.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
			return errType
		}
		next := filepath.Dir(dir)
		if next == dir {
			return nil
		}
		dir = next
	}
}

type snapshot struct {
	image
	f    *os.File
	info syscall.ByHandleFileInformation
}

func (s *snapshot) close() {
	if s.f != nil {
		s.f.Close()
		s.f = nil
	}
}

// Deny in-place writers while we plan the edit. FILE_SHARE_DELETE permits
// editor saves by rename and our own ReplaceFileW. Check identity again
// just before the swap and retain the actual displaced file until verified.
func read(path string, deleting bool) (s snapshot, err error) {
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return s, err
	}
	access := uint32(syscall.GENERIC_READ)
	share := uint32(syscall.FILE_SHARE_READ | syscall.FILE_SHARE_DELETE)
	if deleting {
		access |= 0x10000
		share = syscall.FILE_SHARE_READ
	} // DELETE
	h, err := syscall.CreateFile(p, access, share, nil, syscall.OPEN_EXISTING, syscall.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if errors.Is(err, syscall.ERROR_FILE_NOT_FOUND) {
		return s, nil
	}
	if err != nil {
		return s, err
	}
	s.f = os.NewFile(uintptr(h), path)
	defer func() {
		if err != nil {
			s.close()
		}
	}()
	if err = syscall.GetFileInformationByHandle(h, &s.info); err != nil {
		return s, err
	}
	if s.info.FileAttributes&(syscall.FILE_ATTRIBUTE_DIRECTORY|syscall.FILE_ATTRIBUTE_REPARSE_POINT) != 0 || s.info.NumberOfLinks != 1 {
		return s, errType
	}
	if s.info.FileSizeHigh != 0 || s.info.FileSizeLow > maxBytes {
		return s, errLarge
	}
	s.data, err = io.ReadAll(io.LimitReader(s.f, maxBytes+1))
	if err != nil {
		return s, err
	}
	if len(s.data) != int(s.info.FileSizeLow) {
		return s, errConflict
	}
	s.exists = true
	return s, nil
}

func (s snapshot) same(other snapshot) bool {
	return s.exists == other.exists && s.info.VolumeSerialNumber == other.info.VolumeSerialNumber &&
		s.info.FileIndexHigh == other.info.FileIndexHigh && s.info.FileIndexLow == other.info.FileIndexLow &&
		bytes.Equal(s.data, other.data)
}

// Use the original object's DACL even while writing the staging file.
// ReplaceFileW also preserves the original DACL and alternate streams.
func dacl(f *os.File) ([]byte, error) {
	const daclSecurityInformation = 4
	var needed uint32
	defer runtime.KeepAlive(f)
	_, _, err := security.Call(f.Fd(), daclSecurityInformation, 0, 0, uintptr(unsafe.Pointer(&needed)))
	if err != syscall.ERROR_INSUFFICIENT_BUFFER || needed == 0 || needed > 1<<20 {
		return nil, err
	}
	buf := make([]byte, needed)
	ok, _, err := security.Call(f.Fd(), daclSecurityInformation, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)), uintptr(unsafe.Pointer(&needed)))
	if ok == 0 {
		return nil, err
	}
	return buf, nil
}

func stage(dir string, old snapshot, data []byte) (string, error) {
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return "", err
	}
	path := filepath.Join(dir, fmt.Sprintf(".ga-%x.tmp", nonce))
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return "", err
	}
	var sa *syscall.SecurityAttributes
	if old.exists {
		sd, err := dacl(old.f)
		if err != nil {
			return "", err
		}
		defer runtime.KeepAlive(sd)
		sa = &syscall.SecurityAttributes{Length: uint32(unsafe.Sizeof(syscall.SecurityAttributes{})), SecurityDescriptor: uintptr(unsafe.Pointer(&sd[0]))}
	}
	attrs := old.info.FileAttributes & (syscall.FILE_ATTRIBUTE_HIDDEN | syscall.FILE_ATTRIBUTE_SYSTEM | 0x2000) // NOT_CONTENT_INDEXED
	h, err := syscall.CreateFile(p, syscall.GENERIC_WRITE, 0, sa, syscall.CREATE_NEW, attrs, 0)
	if err != nil {
		return "", err
	}
	f := os.NewFile(uintptr(h), path)
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	if closing := f.Close(); err == nil {
		err = closing
	}
	if err != nil {
		os.Remove(path)
		return "", err
	}
	return path, nil
}

// MoveFileW never overwrites an existing destination.
func move(from, to string) error {
	a, err := syscall.UTF16PtrFromString(from)
	if err != nil {
		return err
	}
	b, err := syscall.UTF16PtrFromString(to)
	if err != nil {
		return err
	}
	return syscall.MoveFile(a, b)
}

func swap(path, staged, backup string) error {
	target, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	next, err := syscall.UTF16PtrFromString(staged)
	if err != nil {
		return err
	}
	prev, err := syscall.UTF16PtrFromString(backup)
	if err != nil {
		return err
	}
	// Do not ignore merge or ACL errors. The displaced object is retained
	// in the same directory; no untrusted path participates in the swap.
	ok, _, err := replaceFile.Call(uintptr(unsafe.Pointer(target)), uintptr(unsafe.Pointer(next)), uintptr(unsafe.Pointer(prev)), 0, 0, 0)
	if ok != 0 {
		return nil
	}
	// ERROR_UNABLE_TO_MOVE_REPLACEMENT_2 can leave the old file under
	// the backup name only. Put it back without overwriting a newer save.
	if _, exists := os.Lstat(backup); exists == nil {
		if e := move(backup, path); e != nil {
			return fmt.Errorf("请检查 hosts 及其临时备份 %s：%v", filepath.Base(backup), err)
		}
	}
	return err
}

// Delete only a file originally created by this app, with no other content.
// An open handle prevents a pathname swap between verification and deletion.
func removeCreated(path string, old snapshot) error {
	s, err := read(path, true)
	if err != nil {
		return err
	}
	defer s.close()
	if !s.same(old) {
		return errConflict
	}
	const fileDispositionInfo = 4
	remove := byte(1)
	ok, _, e := setInformation.Call(s.f.Fd(), fileDispositionInfo, uintptr(unsafe.Pointer(&remove)), 1)
	if ok == 0 {
		return e
	}
	return nil
}

func update(path string, pins map[string]netip.Addr) ([]string, error) {
	dir := filepath.Dir(path)
	if err := checkDir(dir); err != nil {
		return nil, err
	}
	old, err := read(path, false)
	if err != nil {
		return nil, err
	}
	defer old.close()
	next, skip, err := render(old.image, pins)
	if err != nil {
		return nil, err
	}
	if old.exists == next.exists && bytes.Equal(old.data, next.data) {
		return skip, nil
	}
	if old.info.FileAttributes&syscall.FILE_ATTRIBUTE_READONLY != 0 {
		return nil, errReadonly
	}
	if !next.exists {
		return skip, removeCreated(path, old)
	}
	staged, err := stage(dir, old, next.data)
	if err != nil {
		return nil, err
	}
	defer os.Remove(staged)
	if !old.exists {
		err = move(staged, path)
		if os.IsExist(err) {
			return nil, errConflict
		}
		return skip, err
	}
	current, err := read(path, false)
	if err != nil {
		return nil, err
	}
	current.close()
	if !old.same(current) {
		return nil, errConflict
	}
	backup := staged + ".old"
	if err = swap(path, staged, backup); err != nil {
		return nil, err
	}
	old.close()
	displaced, err := read(backup, false)
	displaced.close()
	if err != nil {
		return nil, fmt.Errorf("请检查 hosts 临时备份 %s：%v", filepath.Base(backup), err)
	}
	if !old.same(displaced) {
		return nil, restoreRace(path, backup, next)
	}
	if len(pins) > 0 && !bytes.Contains(old.data, []byte(begin)) {
		// Keep a single, never overwritten pre-pin snapshot for manual recovery.
		// Normal cleanup always edits the current file instead of restoring this.
		if err := move(backup, path+backupSuffix); err == nil {
			return skip, nil
		} else if !os.IsExist(err) {
			return nil, fmt.Errorf("原始 hosts 保存在 %s，创建固定备份失败：%v", filepath.Base(backup), err)
		}
	}
	return skip, os.Remove(backup)
}

// A user saved by rename in the brief gap between the final check and
// ReplaceFileW. Put their actual file back before retrying. If they edited
// again, preserve both versions and stop instead of guessing how to merge.
func restoreRace(path, backup string, next image) error {
	installed, err := read(path, false)
	defer installed.close()
	conflict := fmt.Errorf("hosts 同时发生变化，请检查当前文件和 %s", filepath.Base(backup))
	if err != nil || !installed.exists || !bytes.Equal(installed.data, next.data) {
		return conflict
	}
	other := backup + ".displaced"
	if err = swap(path, backup, other); err != nil {
		return conflict
	}
	installed.close()
	check, err := read(other, false)
	check.close()
	if err != nil || !installed.same(check) {
		return fmt.Errorf("hosts 同时发生变化，请检查当前文件和 %s", filepath.Base(other))
	}
	if err = os.Remove(other); err != nil {
		return err
	}
	return errConflict
}
