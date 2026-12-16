// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// GitHubMeta fetches optional ownership hints using an independently verified
// api.github.com peer. Match already-discovered addresses against these
// prefixes for ranking only. Prefixes are neither routes nor discovery seeds.
func GitHubMeta(parent context.Context, apiIP netip.Addr) (web, api []netip.Prefix) {
	if !resolve.Public(apiIP) || parent.Err() != nil {
		return nil, nil
	}
	ctx, cancel := context.WithTimeout(parent, 5*time.Second)
	defer cancel()
	peer := netip.AddrPortFrom(apiIP.Unmap(), 443)
	d := net.Dialer{Timeout: 2 * time.Second}
	tr := &http.Transport{
		DialContext: func(_ context.Context, network, address string) (net.Conn, error) {
			if network != "tcp" || address != "api.github.com:443" {
				return nil, errors.New("GitHub API 地址不符")
			}
			return d.DialContext(ctx, "tcp", peer.String())
		},
		TLSClientConfig:        &tls.Config{ServerName: "api.github.com", MinVersion: tls.VersionTLS12},
		TLSHandshakeTimeout:    3 * time.Second,
		ResponseHeaderTimeout:  5 * time.Second,
		ForceAttemptHTTP2:      true,
		MaxResponseHeaderBytes: 32 << 10,
	}
	defer tr.CloseIdleConnections()
	return readMeta(ctx, tr)
}

func readMeta(ctx context.Context, tr http.RoundTripper) ([]netip.Prefix, []netip.Prefix) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.github.com/meta", nil)
	if err != nil || ctx.Err() != nil {
		return nil, nil
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Github-Accelarator")
	resp, err := tr.RoundTrip(req)
	if err != nil {
		return nil, nil
	}
	defer resp.Body.Close()
	ct, _, _ := strings.Cut(resp.Header.Get("Content-Type"), ";")
	if resp.StatusCode != http.StatusOK || !strings.EqualFold(strings.TrimSpace(ct), "application/json") {
		return nil, nil
	}
	const limit = 512 << 10
	data, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil || len(data) > limit || ctx.Err() != nil {
		return nil, nil
	}
	var meta struct {
		Web []string `json:"web"`
		API []string `json:"api"`
	}
	if json.Unmarshal(data, &meta) != nil || ctx.Err() != nil {
		return nil, nil
	}
	return publicPrefixes(meta.Web), publicPrefixes(meta.API)
}

func publicPrefixes(raw []string) []netip.Prefix {
	var out []netip.Prefix
	for _, s := range raw {
		p, err := netip.ParsePrefix(s)
		if err != nil || p != p.Masked() || p.Addr().Is4In6() || p.Bits() < 16 || (p.Addr().Is6() && p.Bits() < 24) || !resolve.PublicPrefix(p) || slices.Contains(out, p) {
			continue
		}
		out = append(out, p)
		if len(out) == 512 {
			break
		}
	}
	return out
}
