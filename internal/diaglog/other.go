// SPDX-License-Identifier: GPL-3.0-only
//go:build !windows

package diaglog

func Directory() string                  { return "" }
func openFiles(openMode) (*files, error) { return nil, errUnavailable }
