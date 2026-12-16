// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
	"os"
	"os/exec"
	"syscall"
)

// Only the original, non-elevated desktop receives this payload-free signal.
// An independent lifetime lets active downloads finish after closing ga.
func openDownload() {
	if !pinwin.Ordinary() {
		return
	}
	path, err := os.Executable()
	if err != nil {
		pinwin.ShowError(err)
		return
	}
	cmd := exec.Command(path, "download-window")
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x08000000, HideWindow: true}
	if err = cmd.Run(); err != nil && cmd.Process == nil {
		pinwin.ShowError(err)
	}
}
