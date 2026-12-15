// SPDX-License-Identifier: GPL-3.0-only
//go:build !windows

package winproxy

import "net/netip"

// BrowserTCP is available on Windows only.
func BrowserTCP(netip.Addr) BrowserState { return BrowserState{} }
