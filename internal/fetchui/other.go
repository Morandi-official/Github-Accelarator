//go:build !windows

package fetchui

import (
	"context"
	"errors"
)

func Show(context.Context) error {
	return errors.New("下载窗口仅支持 Windows")
}
