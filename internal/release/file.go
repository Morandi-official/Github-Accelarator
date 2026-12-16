// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"io"
	"net"
	"net/netip"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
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
	dialer := &net.Dialer{Timeout: time.Second}
	dial := func(ctx context.Context, host string) (net.Conn, error) {
		return fileDial(ctx, host, router, hostfile.ManagedPins, dialer.DialContext)
	}
	return rawfile.Download(ctx, dial, link, path, progress)
}

// The user selected a public file in the desktop dialog. Reuse an active
// API mapping before doing another round of endpoint discovery. The caller
// still authenticates api.github.com before sending either HTTP request.
func fileDial(ctx context.Context, host string, m *route.Manager, pins func() (map[string]netip.Addr, error), connect func(context.Context, string, string) (net.Conn, error)) (net.Conn, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if host != "api.github.com" {
		return nil, ErrLink
	}
	r, state := m.Snapshot()
	if state.Mode == "direct" {
		target := hostfile.RelayAddr(host)
		if entries, err := pins(); err == nil && target.IsValid() && entries[host] == target {
			conn, err := connect(ctx, "tcp4", target.String()+":443")
			if err == nil {
				if current, _ := m.Snapshot(); current == r && ctx.Err() == nil {
					return conn, nil
				}
				conn.Close()
			}
		}
	}
	return m.Dial(ctx, host)
}
