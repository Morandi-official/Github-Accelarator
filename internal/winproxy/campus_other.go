// SPDX-License-Identifier: GPL-3.0-only
//go:build !windows

package winproxy

import "net/netip"

func CampusNetwork() (string, bool)             { return "", false }
func LoadPeers(string) map[string][]netip.Addr  { return nil }
func SavePeers(string, map[string][]netip.Addr) {}
func MarkWebPartial(string, netip.Addr, bool)   {}
func WebPartials(string) []netip.Addr           { return nil }
