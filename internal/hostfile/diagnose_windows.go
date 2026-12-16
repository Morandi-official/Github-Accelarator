// SPDX-License-Identifier: GPL-3.0-only
package hostfile

import (
	"net/netip"
	"path/filepath"
)

// ManagedPins is read-only and uses the same fixed path and file checks
// as Apply. No backup, write handle or DNS flush is needed for diagnostics.
func ManagedPins() (map[string]netip.Addr, error) {
	path, err := systemHosts()
	if err != nil {
		return nil, err
	}
	if err = checkDir(filepath.Dir(path)); err != nil {
		return nil, err
	}
	current, err := read(path, false)
	if err != nil {
		return nil, err
	}
	defer current.close()
	return managedPins(current.image)
}
