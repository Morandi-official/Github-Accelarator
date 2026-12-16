// SPDX-License-Identifier: GPL-3.0-only
package hostfile

import (
	"bytes"
	"net/netip"
	"strings"
)

// Only expose the application's own integrity-checked rows. In particular,
// an unrelated manual alias or comment must never be copied into a report.
func managedPins(current image) (map[string]netip.Addr, error) {
	if _, err := strip(current); err != nil {
		return nil, err
	}
	pins := make(map[string]netip.Addr)
	start := bytes.Index(current.data, []byte(begin))
	if start < 0 {
		return pins, nil
	}
	stop := bytes.Index(current.data, []byte(end))
	for _, line := range strings.Split(string(current.data[start:stop]), "\n") {
		ip, name, ok := strings.Cut(strings.TrimSuffix(line, "\r"), "\t")
		if ok {
			addr, err := netip.ParseAddr(ip)
			if err != nil {
				return nil, errMarker
			}
			pins[name] = addr
		}
	}
	return pins, nil
}
