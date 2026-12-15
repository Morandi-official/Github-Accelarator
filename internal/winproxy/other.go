//go:build !windows

package winproxy

func Detect() State {
	return State{Mode: "direct", Detail: "Windows 以外的平台默认使用直连优选"}
}

// DetectForPins supports read-only selection tests on other platforms.
func DetectForPins() State { return Detect() }
