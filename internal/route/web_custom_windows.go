//go:build go1.24

// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"os"
	"syscall"
)

const webReadFlags = 0

func webSingleLink(f *os.File, _ os.FileInfo) bool {
	var stat syscall.ByHandleFileInformation
	return syscall.GetFileInformationByHandle(syscall.Handle(f.Fd()), &stat) == nil &&
		stat.NumberOfLinks == 1 && stat.FileAttributes&syscall.FILE_ATTRIBUTE_REPARSE_POINT == 0
}
