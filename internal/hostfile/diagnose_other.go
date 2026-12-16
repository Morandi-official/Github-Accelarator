//go:build !windows

// SPDX-License-Identifier: GPL-3.0-only
package hostfile

import (
	"errors"
	"net/netip"
)

func ManagedPins() (map[string]netip.Addr, error) { return nil, errors.ErrUnsupported }
