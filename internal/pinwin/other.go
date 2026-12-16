//go:build !windows

// Package pinwin contains the Windows desktop and cleanup mechanisms for system pinning.
package pinwin

import (
	"context"
	"errors"
	"fmt"
	"os"
)

var unsupported = errors.New("系统锁定仅支持 Windows 10/11")

func Desktop(context.Context, string, func(context.Context) string, bool) (bool, func(context.Context) string, error) {
	return false, nil, unsupported
}

func DesktopDownloads(context.Context, string, func(context.Context) string, bool, func()) (bool, func(context.Context) string, func(), error) {
	return false, nil, nil, unsupported
}

func Elevate(command string) (bool, error)                         { return false, unsupported }
func Ordinary() bool                                               { return false }
func ProxyAction(string) func()                                    { return nil }
func Acquire() (func(), error)                                     { return nil, unsupported }
func Watch(context.Context) (func() error, <-chan struct{}, error) { return nil, nil, unsupported }
func WatchChoice(context.Context) (func(bool) error, <-chan struct{}, error) {
	return nil, nil, unsupported
}
func Guard() error { return unsupported }
func HideConsole() {}
func ShowError(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
	}
}
