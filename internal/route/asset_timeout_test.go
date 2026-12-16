// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"errors"
	"net/netip"
	"sync/atomic"
	"testing"
)

func TestReleaseTimeoutAvoidsDuplicateProbes(t *testing.T) {
	first := netip.MustParseAddr("185.199.108.133")
	other := netip.MustParseAddr("185.199.109.133")
	for _, tc := range []struct {
		name                       string
		campus, secondWorks, mixed bool
	}{
		{"campus exhausted", true, false, false},
		{"CLI fresh alternative", false, true, false},
		{"TLS failure still gets a retry", true, false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := New("direct", 0, true)
			r.campus = tc.campus
			var retries, attempts atomic.Int32
			r.lookup = func(context.Context, string, bool) ([]netip.Addr, error) {
				return []netip.Addr{first}, nil
			}
			r.retry = func(context.Context, string, bool) ([]netip.Addr, error) {
				retries.Add(1)
				return []netip.Addr{first, other}, nil
			}
			r.probe = func(_ context.Context, _ string, addr netip.AddrPort) error {
				if addr.Addr() == first {
					attempts.Add(1)
					if tc.mixed {
						return &probeError{"TLS", context.DeadlineExceeded}
					}
				}
				if addr.Addr() == other && tc.secondWorks {
					return nil
				}
				return &probeError{"TCP", context.DeadlineExceeded}
			}
			entry := r.selection(directRelease, nil)
			<-entry.finished
			switch {
			case tc.mixed:
				if entry.err == nil || errors.Is(entry.err, ErrReleaseTCPTimeout) || attempts.Load() != 2 {
					t.Fatalf("TLS incorrectly reported as all TCP timeouts: %v, %d probes", entry.err, attempts.Load())
				}
			case tc.secondWorks:
				if entry.err != nil || len(entry.results) != 1 || attempts.Load() != 1 || retries.Load() != 1 {
					t.Fatalf("missed new alternative or reprobed failed address: %v, %d probes", entry.err, attempts.Load())
				}
			default:
				if !errors.Is(entry.err, ErrReleaseTCPTimeout) || retries.Load() != 0 || attempts.Load() != 1 {
					t.Fatalf("expected one failed pass: %v, %d probes, %d lookups", entry.err, attempts.Load(), retries.Load())
				}
			}
		})
	}
}
