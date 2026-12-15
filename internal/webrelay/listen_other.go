// SPDX-License-Identifier: GPL-3.0-only
//go:build !windows

package webrelay

import (
	"context"
	"errors"
	"net"
)

func listen(context.Context) (net.Listener, error) {
	return nil, errors.ErrUnsupported
}
