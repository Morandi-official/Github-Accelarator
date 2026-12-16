// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"errors"
	"strings"
	"testing"
)

func TestFileInputValidation(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	for _, link := range []string{
		"https://github.com/Owner/repo/blob/v1/docs/file.txt",
		"https://raw.githubusercontent.com/Owner/repo/refs/heads/main/file.txt",
	} {
		if name, err := FileName(link); err != nil || name != "file.txt" {
			t.Fatal("valid file link rejected")
		}
		if err := File(ctx, nil, link, "", nil); !errors.Is(err, context.Canceled) {
			t.Fatal("cancellation lost")
		}
	}
	for _, link := range []string{
		"https://github.com/Owner/repo/releases/download/v1/file.txt",
		"https://raw.githubusercontent.com/Owner/repo/main/file.txt?token=private",
		"https://private@github.com/Owner/repo/blob/main/f",
		"https://github.com/Owner/repo/blob/main/LPT1.txt",
		"https://github.com/Owner/repo/blob/main/%2e%2e/f",
	} {
		if name, err := FileName(link); err == nil || name != "" {
			t.Fatal("invalid file link accepted")
		}
		if err := File(ctx, nil, link, "", nil); err == nil || errors.Is(err, context.Canceled) || strings.Contains(err.Error(), "private") {
			t.Fatal("invalid file link reached download or leaked")
		}
	}
}
