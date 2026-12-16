// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"io"

	"github.com/Morandi-official/Github-Accelarator/internal/rawfile"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

// FileName suggests the local name for a public GitHub Raw or blob link.
func FileName(link string) (string, error) {
	return rawfile.Name(link)
}

// File downloads the selected file through api.github.com, even when the
// Raw CDN is unavailable. It never opens the file or changes system routes.
func File(ctx context.Context, router *route.Manager, link, path string, progress io.Writer) error {
	if router == nil {
		router = route.ManageCampusDownload()
		defer router.Close()
	}
	return rawfile.Download(ctx, router.Dial, link, path, progress)
}
