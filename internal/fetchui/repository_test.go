package fetchui

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/release"
)

func TestSelectedAttachmentScope(t *testing.T) {
	const repo = "https://github.com/acme/demo"
	asset := release.Attachment{Name: "Windows.zip", Link: repo + "/releases/download/v1/Windows.zip", Size: 1572864}
	for _, path := range []string{"", "/releases", "/releases/latest/", "/releases/tag/v1"} {
		if !validAsset(repo+path, asset) {
			t.Fatal("expected public attachment", path)
		}
	}
	for _, link := range []string{"", "https://github.com/other/demo", repo + "?token=no", repo + "/tree/main", repo + "/releases/tag/other/", "https://example.com/acme/demo"} {
		if validAsset(link, asset) {
			t.Fatal("wrong repository allowed", link)
		}
	}
	for _, bad := range []release.Attachment{
		{Name: "other.zip", Link: asset.Link},
		{Name: asset.Name, Link: asset.Link + "?x=y"},
		{Name: asset.Name, Link: strings.Replace(asset.Link, "acme", "other", 1)},
		{Name: asset.Name, Link: strings.Replace(asset.Link, "demo", "other", 1)},
		{Name: asset.Name, Link: strings.Replace(asset.Link, "github.com", "example.com", 1)},
		{Name: asset.Name, Link: asset.Link, Size: -1},
		{Name: asset.Name, Link: "file:///Windows.zip"},
	} {
		if validAsset(repo, bad) {
			t.Error("unexpected attachment accepted", bad)
		}
	}
	if label := assetLabel(asset); !strings.Contains(label, asset.Name) || !strings.Contains(label, "1.50 MiB") {
		t.Error("missing filename or size", label)
	}
	asset.Size = 7
	if label := assetLabel(asset); !strings.Contains(label, "7 B") {
		t.Error(label)
	}
}

func TestRepositoryCancelledBeforeIO(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := readRepository(ctx, "https://github.com/acme/demo"); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestArchiveLabels(t *testing.T) {
	for link, want := range map[string]string{
		"https://github.com/acme/demo":                  "默认分支",
		"https://github.com/releases/tag/":              "默认分支",
		"https://github.com/acme/demo/releases/tag/v1/": "指定版本",
	} {
		if got := sourceLabel(link); got != want {
			t.Errorf("label %s got %q, want %q", link, got, want)
		}
	}
}
