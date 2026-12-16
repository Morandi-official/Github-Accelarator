// SPDX-License-Identifier: GPL-3.0-only
package edgeprobe

import "syscall"

// Policy reports only explicit mandatory Windows policies. No browser
// profiles, resolver templates, network traffic or effective settings.
func Policy() string {
	return policyLine(readPolicy(syscall.HKEY_LOCAL_MACHINE), readPolicy(syscall.HKEY_CURRENT_USER))
}

func readPolicy(root syscall.Handle) networkPolicy {
	path, _ := syscall.UTF16PtrFromString(`Software\Policies\Microsoft\Edge`)
	var key syscall.Handle
	if syscall.RegOpenKeyEx(root, path, 0, syscall.KEY_QUERY_VALUE, &key) != nil {
		return networkPolicy{}
	}
	defer syscall.RegCloseKey(key)
	value := func(name string, want uint32) []byte {
		n, _ := syscall.UTF16PtrFromString(name)
		var data [20]byte // "automatic" plus NUL, the longest supported mode.
		var typ uint32
		size := uint32(len(data))
		if syscall.RegQueryValueEx(key, n, nil, &typ, &data[0], &size) != nil || typ != want || size > uint32(len(data)) {
			return nil
		}
		return data[:size]
	}
	return networkPolicy{
		doh:  dohLabel(value("DnsOverHttpsMode", syscall.REG_SZ)),
		quic: quicLabel(value("QuicAllowed", syscall.REG_DWORD)),
	}
}
