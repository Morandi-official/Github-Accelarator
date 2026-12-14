// Package winproxy identifies FlClash's current Windows route without changing
// settings, probing ports, or treating a well-known port as proof of ownership.
package winproxy

import (
	"encoding/binary"
	"net"
	"net/netip"
	"path"
	"strconv"
	"strings"

	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

type State struct {
	Mode    string
	Port    int
	Detail  string
	network uint64 // in-memory identity for route comparison only
}

type settings struct {
	manual, pac            bool
	server, bypass, pacURL string
}

func blocked(detail string) State { return State{Mode: "blocked", Detail: detail} }

func decide(s settings, owned func(int) bool, adapters func() ([]net.Interface, error)) State {
	if s.pac {
		if !s.manual {
			if port := pacMixedPort(s.pacURL, owned); port != 0 {
				return State{Mode: "flclash", Port: port, Detail: "已识别 FlClash 默认 PAC 和混合端口"}
			}
		}
		return blocked("无法确认系统 PAC 是 FlClash 默认脚本，已暂停连接")
	}
	if s.manual {
		port := proxyPort(s.server)
		if port == 0 {
			return blocked("Windows 的 HTTPS 代理不是受支持的本地 HTTP 端口")
		}
		if bypassGitHub(s.bypass) {
			return blocked("Windows 代理例外包含 GitHub 域名，无法统一自动选择线路")
		}
		if !owned(port) {
			return blocked("无法确认 Windows 代理端口由 FlClash 监听，请检查系统代理和 FlClash")
		}
		return State{Mode: "flclash", Port: port, Detail: "已识别 FlClash 系统代理"}
	}
	interfaces, err := adapters()
	if err != nil {
		return blocked("无法读取 Windows 网络适配器")
	}
	for _, iface := range interfaces {
		// FlClash v0.9.4 defaults Tun.device to appName. Windows may add a number.
		name, suffix, _ := strings.Cut(strings.ToLower(iface.Name), " ")
		_, err := strconv.ParseUint(suffix, 10, 32)
		if iface.Flags&net.FlagUp != 0 && name == "flclash" && (suffix == "" || err == nil) {
			return State{Mode: "tun", Detail: "检测到 FlClash 虚拟网卡，沿用系统路由"}
		}
	}
	return State{Mode: "direct", Detail: "已自动选择直连。未启用 Windows 手动代理或 FlClash TUN。"}
}

func proxyPort(server string) int {
	server = strings.ToLower(strings.TrimSpace(server))
	if strings.Contains(server, "=") {
		var https string
		for _, entry := range strings.Split(server, ";") {
			if strings.TrimSpace(entry) == "" {
				continue
			}
			key, value, ok := strings.Cut(entry, "=")
			if !ok {
				return 0
			}
			if strings.TrimSpace(key) == "https" {
				if https != "" || strings.TrimSpace(value) == "" {
					return 0
				}
				https = strings.TrimSpace(value)
			}
		}
		server = https
	}
	// The upstream always dials 127.0.0.1 with HTTP CONNECT, never a
	// hostname supplied by the registry or an IPv6-only proxy.
	host, digits, err := net.SplitHostPort(strings.TrimPrefix(server, "http://"))
	if err != nil || (host != "127.0.0.1" && host != "localhost") {
		return 0
	}
	port, err := strconv.ParseUint(digits, 10, 16)
	if err != nil {
		return 0
	}
	return int(port)
}

func bypassGitHub(list string) bool {
	hosts := tunnel.Hosts()
	for _, rule := range strings.FieldsFunc(strings.ToLower(list), func(r rune) bool {
		return r == ';' || r == ',' || r == ' ' || r == '\t'
	}) {
		if rule == "<local>" || rule == "<-loopback>" {
			continue
		}
		if scheme, host, ok := strings.Cut(rule, "://"); ok {
			if scheme != "https" && scheme != "*" {
				continue
			}
			rule = host
		}
		rule = strings.TrimSuffix(strings.TrimSuffix(rule, "/"), ":443")
		rule = strings.TrimSuffix(rule, ".")
		if strings.HasPrefix(rule, ".") {
			rule = "*" + rule
		}
		for _, host := range hosts {
			if match, _ := path.Match(rule, host); match {
				return true
			}
		}
	}
	return false
}

func flClashOwner(pid, self uint32, name string) bool {
	return pid != 0 && pid != self && (strings.EqualFold(name, "FlClashCore.exe") || strings.EqualFold(name, "FlClash.exe"))
}

// Interpret MIB_TCPROW_OWNER_PID and MIB_TCP6ROW_OWNER_PID. Only the low
// two bytes of the DWORD port are used, in network order. The PID is native.
func listenerPID(port int, ipv4, ipv6 []byte) uint32 {
	var owner uint32
	for i, table := range [][]byte{ipv4, ipv6} {
		size, address, portAt, state := 24, 4, 8, 0
		if i == 1 {
			size, address, portAt, state = 56, 0, 20, 48
		}
		if len(table) < 4 {
			return 0
		}
		count := binary.LittleEndian.Uint32(table)
		table = table[4:]
		if count > uint32(len(table)/size) {
			return 0
		}
		for ; count > 0; count-- {
			row := table[:size]
			table = table[size:]
			if binary.LittleEndian.Uint32(row[state:]) != 2 || int(binary.BigEndian.Uint16(row[portAt:])) != port {
				continue
			}
			length := 4
			if i == 1 {
				length = 16
			}
			addr, _ := netip.AddrFromSlice(row[address : address+length])
			addr = addr.Unmap()
			if !addr.IsUnspecified() && addr != netip.MustParseAddr("127.0.0.1") {
				continue
			}
			pid := binary.LittleEndian.Uint32(row[size-4:])
			if pid == 0 || owner != 0 && owner != pid {
				return 0
			}
			owner = pid
		}
	}
	return owner
}
