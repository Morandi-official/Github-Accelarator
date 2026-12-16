// SPDX-License-Identifier: GPL-3.0-only
package edgeprobe

import (
	"runtime"
	"strings"
	"testing"
)

func TestPolicyLabels(t *testing.T) {
	regSZ := func(s string) []byte {
		var data []byte
		for _, c := range []byte(s) {
			data = append(data, c, 0)
		}
		return append(data, 0, 0)
	}
	for input, want := range map[string]string{
		"off": "关闭", "automatic": "自动", "secure": "强制", "": "", "secure\x00x": "", "off\n": "", "https://private/": "",
	} {
		if got := dohLabel(regSZ(input)); got != want {
			t.Errorf("DoH got %q want %q", got, want)
		}
	}
	if dohLabel([]byte("off")) != "" || dohLabel(regSZ("secure")[:12]) != "" {
		t.Error("accepted malformed registry value")
	}
	if quicLabel([]byte{0, 0, 0, 0}) != "禁止" || quicLabel([]byte{1, 0, 0, 0}) != "允许" || quicLabel([]byte{2, 0, 0, 0}) != "" || quicLabel([]byte{1}) != "" {
		t.Error("wrong QUIC policy")
	}
	if got := policyLine(networkPolicy{}, networkPolicy{}); got != unknownPolicy {
		t.Fatal(got)
	}
	got := policyLine(networkPolicy{quic: "禁止"}, networkPolicy{doh: "自动", quic: "允许"})
	if got != "Edge 策略 · 计算机 DoH 未知、QUIC 禁止，当前用户 DoH 自动、QUIC 允许" {
		t.Fatal(got)
	}
	if p := Policy(); !strings.HasPrefix(p, "Edge 策略 · ") || strings.ContainsAny(p, "\r\n") || runtime.GOOS != "windows" && p != unknownPolicy {
		t.Fatal("expected one status line")
	}
}
