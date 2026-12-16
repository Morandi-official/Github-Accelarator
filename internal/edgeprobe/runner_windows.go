//go:build windows && pinrunner

// Disposable Windows CI branch only. Never ship this entry point in a release.
package edgeprobe

import (
	"context"
	"os"
)

// HostedRunner allows this test harness only in the verification push job,
// never in an ordinary workflow, checkout, pull request or self-hosted job.
func HostedRunner() bool {
	return os.Getenv("GA_RUNNER_061") == "1" &&
		os.Getenv("GITHUB_ACTIONS") == "true" &&
		os.Getenv("RUNNER_ENVIRONMENT") == "github-hosted" &&
		os.Getenv("RUNNER_OS") == "Windows" &&
		os.Getenv("RUNNER_ARCH") == "X64" &&
		os.Getenv("GITHUB_EVENT_NAME") == "push" &&
		os.Getenv("GITHUB_REPOSITORY") == "Morandi-official/Github-Accelarator" &&
		os.Getenv("GITHUB_REF") == "refs/heads/verify/v061"
}

// Hosted Windows runners use an elevated token. Exercise the real isolated
// probe with its fixed target, browser, argument list and environment. This
// does not exercise UAC or modify the token gate used by the shipping binary.
func ProbeHosted(ctx context.Context) string {
	if !HostedRunner() {
		return unknown
	}
	if ctx.Err() != nil {
		return cancelled
	}
	return probe(ctx)
}
