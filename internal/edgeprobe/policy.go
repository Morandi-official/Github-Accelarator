// SPDX-License-Identifier: GPL-3.0-only
package edgeprobe

import "encoding/binary"

const unknownPolicy = "Edge 策略 · DoH 和 QUIC 状态未知"

// Only the explicitly configured policy enums are meaningful. Do not infer
// whether a user's normal browser session negotiated QUIC or used secure DNS.
type networkPolicy struct {
	doh, quic string
}

func dohLabel(data []byte) string {
	// Exact NUL-terminated UTF-16LE REG_SZ values. Never echo other values.
	matches := func(mode string) bool {
		if len(data) != 2*(len(mode)+1) {
			return false
		}
		for i, c := range mode + "\x00" {
			if binary.LittleEndian.Uint16(data[2*i:]) != uint16(c) {
				return false
			}
		}
		return true
	}
	switch {
	case matches("off"):
		return "关闭"
	case matches("automatic"):
		return "自动"
	case matches("secure"):
		return "强制"
	}
	return ""
}

func quicLabel(data []byte) string {
	if len(data) == 4 {
		switch binary.LittleEndian.Uint32(data) {
		case 0:
			return "禁止"
		case 1:
			return "允许"
		}
	}
	return ""
}

func policyLine(machine, user networkPolicy) string {
	if machine == (networkPolicy{}) && user == (networkPolicy{}) {
		return unknownPolicy
	}
	label := func(v string) string {
		if v == "" {
			return "未知"
		}
		return v
	}
	format := func(p networkPolicy) string {
		return " DoH " + label(p.doh) + "、QUIC " + label(p.quic)
	}
	return "Edge 策略 · 计算机" + format(machine) + "，当前用户" + format(user)
}
