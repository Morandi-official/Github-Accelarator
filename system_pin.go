// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"context"
	"errors"
	"fmt"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pin"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
)

// The privileged desktop never starts a browser, invokes Git, serves HTTP,
// or accepts paths or network targets via the command line or IPC.
func systemPin(parent context.Context, command string) (err error) {
	if command == "pin" {
		pinwin.HideConsole()
	}
	if restarted, e := pinwin.Elevate(command); e != nil || restarted {
		return e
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
	done := make(chan error, 1)
	go func() {
		done <- pin.Run(ctx, states, actions)
		cancel()
	}()
	uiErr := pinview.Run(ctx, version, states, actions)
	cancel()
	err = errors.Join(uiErr, <-done)
	select {
	case <-lost:
		return errors.Join(err, errors.New("恢复进程已关闭，已停止系统优选"))
	default:
		return err
	}
}
