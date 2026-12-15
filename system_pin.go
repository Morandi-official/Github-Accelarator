// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/edgeprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pin"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
)

// The privileged desktop never starts a browser, invokes Git, serves HTTP,
// or accepts paths or network targets via the command line or IPC.
func systemPin(parent context.Context, command, nonce string, directOnly bool) (err error) {
	var check func(context.Context) string
	var restarted bool
	if command == "pin" {
		pinwin.HideConsole()
		restarted, check, err = pinwin.Desktop(parent, nonce, edgeprobe.Check, directOnly)
	} else {
		restarted, err = pinwin.Elevate(command)
	}
	if err != nil || restarted {
		return err
	}
	release, err := pinwin.Acquire()
	if err != nil {
		return err
	}
	defer release()
	if command == "restore" {
		_, err = hostfile.Apply(nil)
		if err == nil {
			fmt.Println("已清理 Github-Accelarator 管理的 hosts 记录。")
		}
		return err
	}
	ctx, cancel := context.WithCancel(parent)
	defer cancel()
	stop, lost, err := pinwin.Watch(ctx)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, stop()) }()
	go func() {
		select {
		case <-lost:
			cancel()
		case <-ctx.Done():
		}
	}()
	states := make(chan pinview.State, 1)
	actions := make(chan string, 4)
	var monitorErr error
	restored := make(chan struct{})
	go func() {
		monitorErr = pin.RunDesktop(ctx, states, actions, check, directOnly)
		close(restored)
		cancel()
	}()
	// Windows can terminate both processes immediately after WM_ENDSESSION
	// returns. Allow the monitor to remove the block while the UI is alive.
	onShutdown := func() {
		cancel()
		select {
		case <-restored:
		case <-time.After(3 * time.Second):
		}
	}
	uiErr := pinview.Run(ctx, version, states, actions, onShutdown)
	cancel()
	<-restored
	err = errors.Join(uiErr, monitorErr)
	select {
	case <-lost:
		return errors.Join(err, errors.New("恢复进程已关闭，已停止系统优选"))
	default:
		return err
	}
}
