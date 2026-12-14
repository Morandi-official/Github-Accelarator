// Package launch runs clients with process-local proxy settings.
package launch

import (
	"fmt"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

// Browser opens a dedicated Chromium profile. The caller keeps the PAC server
// running for the lifetime of the browsing session.
func Browser(pacURL, executable, startURL string, mapped ...string) error {
	if executable == "" {
		executable = findBrowser()
		if executable == "" {
			return fmt.Errorf("未找到 Edge、Chrome 或 Chromium，请指定浏览器可执行文件的路径")
		}
	}
	configDir, err := os.UserConfigDir()
	if err != nil {
		return err
	}
	cmd, err := browserCommand(pacURL, executable, configDir, startURL, mapped...)
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait()
	return nil
}

func browserCommand(pacURL, executable, configDir, startURL string, mapped ...string) (*exec.Cmd, error) {
	u, err := url.Parse(pacURL)
	if err != nil || u.Scheme != "http" || u.Hostname() != "127.0.0.1" || u.Port() == "" || u.User != nil {
		return nil, fmt.Errorf("PAC 地址必须指向本机服务")
	}
	if startURL == "" {
		startURL = "https://github.com/"
	}
	if startURL != "https://github.com/" {
		start, err := url.Parse(startURL)
		if err != nil || start.Scheme != u.Scheme || start.Host != u.Host || start.User != nil {
			return nil, fmt.Errorf("启动页地址必须指向 GitHub 或本机服务")
		}
	}
	// An already running Chromium instance ignores new PAC arguments when
	// reusing its profile. Keep separate profiles for different service ports.
	name := filepath.Base(executable) + "-" + u.Port()
	routeFlag := "--proxy-pac-url=" + pacURL
	if len(mapped) > 0 {
		// Do not override Chromium's system proxy in auto mode. These
		// mappings only apply when the browser would resolve a host locally.
		var rules []string
		for _, host := range mapped {
			rules = append(rules, "MAP "+host+":443 "+u.Host)
		}
		routeFlag = "--host-resolver-rules=" + strings.Join(rules, ", ")
		name += "-auto"
	}
	profile := filepath.Join(configDir, "Github-Accelarator", "browser", name)
	if err := os.MkdirAll(profile, 0700); err != nil {
		return nil, err
	}
	return exec.Command(executable,
		"--user-data-dir="+profile,
		routeFlag,
		"--no-first-run", "--no-default-browser-check", "--new-window",
		startURL), nil
}

func findBrowser() string {
	var paths []string
	switch runtime.GOOS {
	case "windows":
		for _, rel := range []string{
			"Microsoft/Edge/Application/msedge.exe",
			"Google/Chrome/Application/chrome.exe",
			"Chromium/Application/chrome.exe",
		} {
			for _, key := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA", "ProgramW6432"} {
				if root := os.Getenv(key); filepath.IsAbs(root) {
					paths = append(paths, filepath.Join(root, rel))
				}
			}
		}
		paths = append(paths, "msedge.exe", "chrome.exe")
	case "darwin":
		for _, name := range []string{"Google Chrome", "Microsoft Edge", "Chromium"} {
			app := filepath.Join("Applications", name+".app", "Contents", "MacOS", name)
			paths = append(paths, "/"+app)
			if home, err := os.UserHomeDir(); err == nil {
				paths = append(paths, filepath.Join(home, app))
			}
		}
	default:
		paths = []string{"google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable"}
	}
	for _, name := range paths {
		if path, err := exec.LookPath(name); err == nil {
			return path
		}
	}
	return ""
}
