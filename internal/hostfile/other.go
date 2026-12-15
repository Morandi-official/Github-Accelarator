//go:build !windows

package hostfile

import (
	"errors"
	"net/netip"
)

func Apply(pins map[string]netip.Addr) ([]string, error) {
	return nil, errors.New("系统 hosts 锁定仅支持 Windows")
}
