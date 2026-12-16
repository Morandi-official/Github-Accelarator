//go:build !windows

package edgeprobe

import "context"

func check(context.Context) string { return unknown }

// Policy cannot query Windows Edge policies on this platform.
func Policy() string { return unknownPolicy }
