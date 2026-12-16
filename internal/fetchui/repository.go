package fetchui

import (
	"context"
	"fmt"
	"net/url"
	"strings"

	"github.com/Morandi-official/Github-Accelarator/internal/release"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

func readRepository(ctx context.Context, link string) (release.Listing, error) {
	router := route.ManageCampusDownload()
	defer router.Close()
	return release.Lookup(ctx, router, link)
}

// The latest published Release shown beside the default branch README
// need not have the same source. Label the archive explicitly in the picker.
// SourceName has already validated the repository or tagged URL.
func sourceLabel(link string) string {
	u, err := url.Parse(link)
	if err == nil && len(strings.Split(strings.Trim(u.Path, "/"), "/")) == 5 {
		return "指定版本"
	}
	return "默认分支"
}

func assetLabel(a release.Attachment) string {
	n := float64(a.Size)
	unit := "B"
	for _, u := range []string{"KiB", "MiB", "GiB", "TiB"} {
		if n < 1024 {
			break
		}
		n /= 1024
		unit = u
	}
	if unit == "B" {
		return fmt.Sprintf("%s    ·    %d B", a.Name, a.Size)
	}
	return fmt.Sprintf("%s    ·    %.2f %s", a.Name, n, unit)
}

// The combo box is display-only. Authorize the exact public GitHub link
// stored for the selected repository. Never reconstruct it from UI text.
func validAsset(source string, a release.Attachment) bool {
	name, err := release.Public(a.Link)
	if err != nil || name != a.Name || a.Size < 0 || !release.ValidRepository(source) {
		return false
	}
	repo, _ := url.Parse(source)
	asset, _ := url.Parse(a.Link)
	r := strings.Split(strings.Trim(repo.Path, "/"), "/")
	p := strings.Split(strings.TrimPrefix(asset.Path, "/"), "/")
	return len(r) >= 2 && len(p) == 6 && strings.EqualFold(r[0], p[0]) && strings.EqualFold(r[1], p[1]) &&
		p[3] == "download" && (len(r) != 5 || p[4] == r[4])
}
