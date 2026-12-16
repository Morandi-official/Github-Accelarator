//go:build go1.25

// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"context"
	"net/http"
	"net/netip"
	"testing"
	"testing/synctest"
	"time"
)

// All attempts run on the fake clock with simulated resolver and HTTP calls.
func TestSystemRetriesOnlyNetworkFailures(t *testing.T) {
	cases := []string{"连接超时", "握手超时", "响应超时", "传输超时", "连接失败", "握手失败", "响应中断", "传输中断"}
	for _, status := range cases {
		t.Run(status, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				ip := netip.MustParseAddr("140.82.114.3")
				var lookups, requests int
				var first *http.Transport
				start := time.Now()
				confirm := func(ctx context.Context, expected netip.Addr) string {
					if ctx.Err() != nil || ip != expected || requests != lookups {
						t.Fatal("incorrect or duplicate DNS check")
					}
					lookups++
					return ""
				}
				read := func(ctx context.Context, tr *http.Transport) (time.Duration, string) {
					requests++
					if lookups != requests || tr == first || tr.DialContext == nil || tr.Proxy != nil || tr.TLSClientConfig.InsecureSkipVerify {
						t.Fatal("each attempt needs a fresh, verified transport after resolution")
					}
					if requests == 1 {
						first = tr
						time.Sleep(5 * time.Second)
						return 0, status
					}
					time.Sleep(2 * time.Second)
					return 2 * time.Second, ""
				}
				delay, got := systemPage(context.Background(), ip, confirm, read)
				if got != "" || delay != 2*time.Second || requests != 2 || time.Since(start) != 7200*time.Millisecond {
					t.Fatal(got, delay, requests, time.Since(start))
				}
			})
		})
	}
	for _, status := range []string{"", Mismatch, DNSFailure, "已取消", "证书失败", "页面不符", "请求超时", "未知失败", "连接超时 "} {
		if Transient(status) {
			t.Fatalf("unexpected retryable status %q", status)
		}
	}
}

func TestSystemRetryRechecksResolutionAndLimitsAttempts(t *testing.T) {
	for _, result := range []string{Mismatch, DNSFailure, "连接超时"} {
		t.Run(result, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				ip := netip.MustParseAddr("140.82.114.3")
				var checks, reads int
				confirm := func(context.Context, netip.Addr) string {
					checks++
					if checks == 2 && result != "连接超时" {
						return result
					}
					return ""
				}
				delay, status := systemPage(context.Background(), ip, confirm, func(context.Context, *http.Transport) (time.Duration, string) {
					reads++
					return 0, "连接超时"
				})
				wantReads := 1
				if result == "连接超时" {
					wantReads = 2
				}
				if status != result || delay != 0 || checks != 2 || reads != wantReads {
					t.Fatal(status, delay, checks, reads)
				}
			})
		})
	}
}

func TestSystemRetrySharesOverallDeadline(t *testing.T) {
	for _, mode := range []string{"exhausted", "slow success", "cancel in backoff", "parent deadline"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				parentBudget := 30 * time.Second
				if mode == "parent deadline" {
					parentBudget = 6 * time.Second
				}
				budget := min(parentBudget, 18*time.Second)
				parent, cancel := context.WithTimeout(context.Background(), parentBudget)
				defer cancel()
				ip := netip.MustParseAddr("140.82.114.3")
				start := time.Now()
				readCount := 0
				confirm := func(context.Context, netip.Addr) string { return "" }
				delay, status := systemPage(parent, ip, confirm, func(ctx context.Context, tr *http.Transport) (time.Duration, string) {
					readCount++
					if mode == "slow success" {
						time.Sleep(17 * time.Second)
						return 17 * time.Second, ""
					}
					if readCount == 1 {
						time.Sleep(5 * time.Second)
						if mode == "cancel in backoff" {
							time.AfterFunc(100*time.Millisecond, cancel)
						}
						return 0, "连接超时"
					}
					<-ctx.Done()
					return 0, "传输超时"
				})
				elapsed := time.Since(start)
				switch mode {
				case "slow success":
					if readCount != 1 || delay != 17*time.Second || elapsed != delay || status != "" {
						t.Fatal("cut off a slow first read", readCount, elapsed, delay, status)
					}
				case "cancel in backoff":
					if readCount != 1 || elapsed != 5100*time.Millisecond || status != "已取消" {
						t.Fatal("did not stop at cancellation", readCount, elapsed, status)
					}
				default:
					if readCount != 2 || elapsed != budget || status != "传输超时" || delay != 0 {
						t.Fatal("exceeded shared deadline or lost final stage", readCount, elapsed, delay, status)
					}
				}
			})
		})
	}
}
