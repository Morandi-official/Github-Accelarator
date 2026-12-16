//go:build !windows

package pinview

import (
	"context"
	"errors"
)

func Run(context.Context, string, <-chan State, chan<- string, func()) error {
	return errors.New("系统域名优选窗口仅支持 Windows")
}

func RunWithProxy(ctx context.Context, version string, states <-chan State, actions chan<- string, onShutdown, onProxy func()) error {
	return Run(ctx, version, states, actions, onShutdown)
}
