// SPDX-License-Identifier: GPL-3.0-only
//go:build windows

package diaglog

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"
)

var (
	kernel               = syscall.NewLazyDLL("kernel32.dll")
	windowsDir           = kernel.NewProc("GetSystemWindowsDirectoryW")
	driveType            = kernel.NewProc("GetDriveTypeW")
	security             = syscall.NewLazyDLL("advapi32.dll")
	descriptorFromString = security.NewProc("ConvertStringSecurityDescriptorToSecurityDescriptorW")
	descriptorToString   = security.NewProc("ConvertSecurityDescriptorToStringSecurityDescriptorW")
	getSecurity          = security.NewProc("GetKernelObjectSecurity")
)

// Directory is for explicit local display only. Its account identifier must
// not be included in a diagnostic report, event or clipboard export.
func Directory() string { dir, _, _ := location(); return dir }

// No environment variables, executable location or user-selected names
// participate in the elevated write path. Require a local Windows drive.
func location() (string, string, error) {
	var buf [syscall.MAX_PATH]uint16
	n, _, _ := windowsDir.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return "", "", errUnavailable
	}
	root := syscall.UTF16ToString(buf[:n])
	if !filepath.IsAbs(root) || len(filepath.VolumeName(root)) != 2 {
		return "", "", errUnavailable
	}
	drive, _ := syscall.UTF16PtrFromString(filepath.VolumeName(root) + "\\")
	if kind, _, _ := driveType.Call(uintptr(unsafe.Pointer(drive))); kind != 3 {
		return "", "", errUnavailable
	}
	token, err := syscall.OpenCurrentProcessToken()
	if err != nil {
		return "", "", errUnavailable
	}
	defer token.Close()
	user, err := token.GetTokenUser()
	if err != nil {
		return "", "", errUnavailable
	}
	sid, err := user.User.Sid.String()
	if err != nil || !strings.HasPrefix(sid, "S-1-") {
		return "", "", errUnavailable
	}
	return filepath.Join(root, "Logs", "Github-Accelarator-"+sid), sid, nil
}

// An administrator-owned, protected DACL grants only read/traverse to the
// original account. Full control is reserved for Administrators and SYSTEM.
// Compare the normalized owner and DACL of every opened object, including
// pre-existing objects, before reading or writing any diagnostic contents.
const ownerDACL = 1 | 4

func makeSecurity(sid string) (*byte, string, error) {
	p, err := syscall.UTF16PtrFromString("O:BAD:P(A;;FA;;;BA)(A;;FA;;;SY)(A;;FRFX;;;" + sid + ")")
	if err != nil {
		return nil, "", errUnavailable
	}
	var sd *byte
	ok, _, _ := descriptorFromString.Call(uintptr(unsafe.Pointer(p)), 1, uintptr(unsafe.Pointer(&sd)), 0)
	if ok == 0 || sd == nil {
		return nil, "", errUnavailable
	}
	expected := describe(sd)
	if expected == "" {
		syscall.LocalFree(syscall.Handle(unsafe.Pointer(sd)))
		return nil, "", errUnavailable
	}
	return sd, expected, nil
}

func describe(sd *byte) string {
	var text *uint16
	var length uint32
	ok, _, _ := descriptorToString.Call(uintptr(unsafe.Pointer(sd)), 1, ownerDACL, uintptr(unsafe.Pointer(&text)), uintptr(unsafe.Pointer(&length)))
	if ok == 0 || text == nil {
		return ""
	}
	defer syscall.LocalFree(syscall.Handle(unsafe.Pointer(text)))
	if length == 0 || length > 16384 {
		return ""
	}
	// Some volumes set SE_DACL_AUTO_INHERITED even on protected DACLs.
	// Keep the required protection bit and compare every ACE verbatim.
	return strings.Replace(syscall.UTF16ToString(unsafe.Slice(text, length)), "D:PAI", "D:P", 1)
}

func protected(h syscall.Handle, want string) bool {
	var size uint32
	buf := make([]byte, 8192)
	ok, _, _ := getSecurity.Call(uintptr(h), ownerDACL, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)), uintptr(unsafe.Pointer(&size)))
	return ok != 0 && want != "" && describe(&buf[0]) == want
}

// OPEN_ALWAYS creates a new file or opens an existing object without
// truncation. The writer denies delete and other writers. A second process
// reading snapshots or events must share the original writer's existing write access.
func checked(path string, isDir, writer bool, sa *syscall.SecurityAttributes, expected string) (*os.File, error) {
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return nil, errUnavailable
	}
	access := uint32(syscall.GENERIC_READ)
	share := uint32(syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE)
	flags := uint32(syscall.FILE_FLAG_OPEN_REPARSE_POINT)
	create := uint32(syscall.OPEN_EXISTING)
	if isDir {
		flags |= syscall.FILE_FLAG_BACKUP_SEMANTICS
	} else if writer {
		access |= syscall.GENERIC_WRITE
		share = syscall.FILE_SHARE_READ
		create = syscall.OPEN_ALWAYS
	}
	h, err := syscall.CreateFile(p, access, share, sa, create, flags, 0)
	if err != nil {
		return nil, errUnavailable
	}
	var info syscall.ByHandleFileInformation
	kind, err := syscall.GetFileType(h)
	if err != nil || kind != syscall.FILE_TYPE_DISK || syscall.GetFileInformationByHandle(h, &info) != nil ||
		info.FileAttributes&syscall.FILE_ATTRIBUTE_REPARSE_POINT != 0 ||
		(info.FileAttributes&syscall.FILE_ATTRIBUTE_DIRECTORY != 0) != isDir ||
		(!isDir && (info.NumberOfLinks != 1 || info.FileSizeHigh != 0 || info.FileSizeLow > segmentSize)) ||
		(expected != "" && !protected(h, expected)) {
		syscall.CloseHandle(h)
		return nil, errUnavailable
	}
	return os.NewFile(uintptr(h), path), nil
}

func openFiles(mode openMode) (*files, error) {
	writer := mode == writeAll
	dir, sid, err := location()
	if err != nil {
		return nil, errUnavailable
	}
	sd, expected, err := makeSecurity(sid)
	if err != nil {
		return nil, errUnavailable
	}
	defer syscall.LocalFree(syscall.Handle(unsafe.Pointer(sd)))
	sa := &syscall.SecurityAttributes{Length: uint32(unsafe.Sizeof(syscall.SecurityAttributes{})), SecurityDescriptor: uintptr(unsafe.Pointer(sd))}
	defer runtime.KeepAlive(sd)
	var ancestors []string
	for d := filepath.Dir(dir); ; d = filepath.Dir(d) {
		ancestors = append(ancestors, d)
		if d == filepath.Dir(d) {
			break
		}
	}
	f := &files{}
	fail := func() (*files, error) { f.close(); return nil, errUnavailable }
	// Pin every existing parent directory from the volume root down without
	// FILE_SHARE_DELETE and reject junctions before descending into them.
	for i := len(ancestors) - 1; i >= 0; i-- {
		d, err := checked(ancestors[i], true, false, nil, "")
		if err != nil {
			return fail()
		}
		f.dir = append(f.dir, d)
	}
	if writer {
		p, err := syscall.UTF16PtrFromString(dir)
		if err != nil {
			return fail()
		}
		if err = syscall.CreateDirectory(p, sa); err != nil && err != syscall.ERROR_ALREADY_EXISTS {
			return fail()
		}
	}
	d, err := checked(dir, true, false, nil, expected)
	if err != nil {
		return fail()
	}
	f.dir = append(f.dir, d)
	for i := range f.slots {
		if (mode == readStatus && i != status) || (mode == readEvents && i == status) {
			continue
		}
		name := "status.txt"
		if i != status {
			name = fmt.Sprintf("events-%d.log", i)
		}
		file, err := checked(filepath.Join(dir, name), false, writer, sa, expected)
		if err != nil {
			return fail()
		}
		f.slots[i] = file
	}
	return f, nil
}
