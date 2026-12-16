// SPDX-License-Identifier: GPL-3.0-only
package diaglog

import (
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"unsafe"
)

// No test writes to the Windows logs directory. All security and sharing
// checks below use a temporary directory owned by the test runner.
func TestLocationIgnoresEnvironment(t *testing.T) {
	initial := Directory()
	if initial == "" || !filepath.IsAbs(initial) || !strings.HasPrefix(filepath.Base(initial), "Github-Accelarator-S-1-") {
		t.Fatal("invalid system location")
	}
	fake := t.TempDir()
	for _, name := range []string{"LOCALAPPDATA", "APPDATA", "ProgramData", "USERPROFILE", "TEMP"} {
		t.Setenv(name, fake)
	}
	if Directory() != initial {
		t.Fatal("environment affected privileged path")
	}
}

func TestCheckedRejectsLinksAndUnexpectedPermissions(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "target")
	if err := os.WriteFile(path, []byte("keep"), 0600); err != nil {
		t.Fatal("create test file")
	}
	if f, err := checked(path, false, true, nil, "unexpected"); err == nil {
		f.Close()
		t.Fatal("untrusted ACL accepted")
	}
	if err := os.Link(path, filepath.Join(dir, "second")); err != nil {
		t.Fatal("create hard link")
	}
	if f, err := checked(path, false, true, nil, ""); err == nil {
		f.Close()
		t.Fatal("hard-linked file accepted")
	}
	link := filepath.Join(dir, "link")
	if os.Symlink(dir, link) == nil {
		if f, err := checked(link, true, false, nil, ""); err == nil {
			f.Close()
			t.Fatal("directory link accepted")
		}
	}
	if raw, err := os.ReadFile(path); err != nil || string(raw) != "keep" {
		t.Fatal("opened an untrusted target destructively")
	}
}

func TestProtectedWindowsFiles(t *testing.T) {
	_, sid, err := location()
	if err != nil {
		t.Fatal("account unavailable")
	}
	sd, expected, err := makeSecurity(sid)
	if err != nil {
		t.Fatal("could not build log ACL")
	}
	defer syscall.LocalFree(syscall.Handle(unsafe.Pointer(sd)))
	sa := &syscall.SecurityAttributes{Length: uint32(unsafe.Sizeof(syscall.SecurityAttributes{})), SecurityDescriptor: uintptr(unsafe.Pointer(sd))}
	dir := filepath.Join(t.TempDir(), "private")
	p, err := syscall.UTF16PtrFromString(dir)
	if err != nil {
		t.Fatal("temporary directory unavailable")
	}
	err = syscall.CreateDirectory(p, sa)
	if err == syscall.ERROR_ACCESS_DENIED || err == syscall.Errno(1307) || err == syscall.Errno(1314) {
		t.Skip("runner cannot assign Administrators as owner")
	}
	if err != nil {
		t.Fatal("could not create protected test directory")
	}
	parent, err := checked(dir, true, false, nil, expected)
	if err != nil {
		t.Fatal("wrong directory ACL")
	}
	defer parent.Close()
	path := filepath.Join(dir, "status.txt")
	writer, err := checked(path, false, true, sa, expected)
	if err != nil {
		t.Fatal("wrong writer ACL")
	}
	defer writer.Close()
	if _, err := writer.Write([]byte("test")); err != nil {
		t.Fatal("writer cannot write")
	}
	if duplicate, err := checked(path, false, true, sa, expected); err == nil {
		duplicate.Close()
		t.Fatal("concurrent writer allowed")
	}
	reader, err := checked(path, false, false, nil, expected)
	if err != nil {
		t.Fatal("reader cannot open")
	}
	defer reader.Close()
	data := make([]byte, 4)
	if _, err := reader.Read(data); err != nil || string(data) != "test" {
		t.Fatal("failed to read snapshot")
	}
	if _, err := reader.Write(data); err == nil {
		t.Fatal("reader handle was writable")
	}
}
