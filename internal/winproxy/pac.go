package winproxy

import (
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Recognize only FlClash v0.9.4's built-in script from lib/models/config.dart.
// No JavaScript engine, arbitrary URLs, redirects or system proxy inheritance.
var (
	localPAC   = regexp.MustCompile(`^http://127\.0\.0\.1:([1-9][0-9]{0,4})/flclash\.pac(?:\?v=[0-9]{1,20})?$`)
	defaultPAC = regexp.MustCompile(`^function FindProxyForURL\(url, host\) \{
  if \(isPlainHostName\(host\)\) \{
    return "DIRECT";
  \}
  return "PROXY 127\.0\.0\.1:([1-9][0-9]{0,4}); SOCKS5 127\.0\.0\.1:([1-9][0-9]{0,4}); DIRECT";
\}\n?$`)
)

func pacMixedPort(url string, owned func(int) bool) int {
	server := localPAC.FindStringSubmatch(url)
	if server == nil {
		return 0
	}
	pacPort, _ := strconv.Atoi(server[1])
	if pacPort > 65535 || !owned(pacPort) {
		return 0
	}
	client := http.Client{
		Timeout:       750 * time.Millisecond,
		Transport:     &http.Transport{DisableCompression: true, DisableKeepAlives: true, MaxResponseHeaderBytes: 4096},
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	res, err := client.Get(url)
	if err != nil {
		return 0
	}
	defer res.Body.Close()
	const max = 2048
	if res.StatusCode != http.StatusOK || res.ContentLength > max {
		return 0
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, max+1))
	if err != nil || len(body) > max {
		return 0
	}
	match := defaultPAC.FindStringSubmatch(strings.ReplaceAll(string(body), "\r\n", "\n"))
	if match == nil || match[1] != match[2] {
		return 0
	}
	mixed, _ := strconv.Atoi(match[1])
	if mixed > 65535 || mixed == pacPort || !owned(mixed) {
		return 0
	}
	return mixed
}
