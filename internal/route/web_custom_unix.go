//go:build go1.24 && unix

// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"os"
	"syscall"
)

const webReadFlags = syscall.O_NONBLOCK | syscall.O_NOFOLLOW

func webSingleLink(_ *os.File, info os.FileInfo) bool {
	stat, ok := info.Sys().(*syscall.Stat_t)
	return ok && stat.Nlink == 1
}
