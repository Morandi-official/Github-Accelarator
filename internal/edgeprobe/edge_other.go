//go:build !windows

package edgeprobe

import "context"

func check(context.Context) string { return unknown }
