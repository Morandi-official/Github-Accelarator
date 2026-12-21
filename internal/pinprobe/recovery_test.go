// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"net/netip"
	"testing"
)

func TestRecoveryRejectsUnmanagedTarget(t *testing.T) {
	if s := Recovery(context.Background(), "example.com", netip.MustParseAddr("140.82.116.3")); s.Status != "目标无效" {
		t.Fatalf("unexpected status for unmanaged host: %q", s.Status)
	}
	if s := Recovery(context.Background(), web, netip.MustParseAddr("127.0.0.1")); s.Status != "目标无效" {
		t.Fatalf("unexpected status for loopback address: %q", s.Status)
	}
}
