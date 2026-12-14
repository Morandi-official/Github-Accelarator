package launch

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"slices"
	"strings"
)

// Git passes URL-scoped proxy settings to this invocation and its helpers.
// Neither the repository nor the user's Git configuration is edited.
func Git(ctx context.Context, proxyURL string, hosts, args []string) error {
	cmd, err := gitCommand(ctx, proxyURL, hosts, args)
	if err != nil {
		return err
	}
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	return cmd.Run()
}

func gitCommand(ctx context.Context, proxyURL string, hosts, args []string) (*exec.Cmd, error) {
	var options []string
	for _, host := range hosts {
		options = append(options, "-c", "http.https://"+host+"/.proxy="+proxyURL)
	}
	cmd := exec.CommandContext(ctx, "git", append(options, args...)...)
	cmd.Env = os.Environ()
	for i, entry := range cmd.Env {
		key, value, _ := strings.Cut(entry, "=")
		if !strings.EqualFold(key, "NO_PROXY") {
			continue
		}
		filtered, err := gitNoProxy(value, hosts)
		if err != nil {
			return nil, err
		}
		cmd.Env[i] = key + "=" + filtered
	}
	return cmd, nil
}

// libcurl honors NO_PROXY even with an explicit proxy. Remove matching host
// entries in the child only. Clearing broad exclusions would reroute other
// destinations, e.g. submodules hosted outside GitHub.
func gitNoProxy(value string, hosts []string) (string, error) {
	var keep []string
	for _, item := range strings.Split(value, ",") {
		domain := strings.ToLower(strings.TrimSpace(item))
		domain = strings.TrimSuffix(domain, ":443")
		domain = strings.Trim(strings.TrimPrefix(domain, "*."), ".")
		if slices.Contains(hosts, domain) {
			continue
		}
		for _, host := range hosts {
			if domain == "*" || strings.HasSuffix(host, "."+domain) {
				return "", fmt.Errorf("NO_PROXY 中的 %q 同时匹配 GitHub 和其他地址，请先在当前终端缩小排除范围", item)
			}
		}
		keep = append(keep, item)
	}
	return strings.Join(keep, ","), nil
}
