// SPDX-License-Identifier: GPL-3.0-only
//go:build !windows

package diaglog

import "testing"

func TestNonWindowsDisabled(t *testing.T) {
	if r, err := Open(); err == nil || r != nil || Directory() != "" {
		t.Fatal("non-Windows recording enabled")
	}
	if s, at, err := ReadSnapshot(); s != "" || !at.IsZero() || err == nil {
		t.Fatal("unexpected snapshot")
	}
}
