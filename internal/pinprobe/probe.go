// Package pinprobe verifies a fixed public GitHub resource before a direct
// address can be pinned. Only the TCP destination is replaced: HTTP Host,
// TLS SNI, hostname validation and the normal system roots are preserved.
package pinprobe

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/tls"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

const (
	repo    = "Morandi-official/Github-Accelarator"
	web     = "github.com"
	api     = "api.github.com"
	raw     = "raw.githubusercontent.com"
	assets  = "release-assets.githubusercontent.com"
	icons   = "github.githubassets.com"
	avatars = "avatars.githubusercontent.com"
	code    = "codeload.github.com"
	gitPath = "/" + repo + ".git/info/refs?service=git-upload-pack"
	maxTime = 9 * time.Second
)

var (
	errTarget  = errors.New("目标域名或 IP 不适用")
	errContent = errors.New("响应内容未通过校验")
	errTicket  = errors.New("未取得有效的 Release 下载链接")
)

// Result is a small same-resource comparison, not an estimate of line speed.
// Delay ends at the HTTP headers. BPS includes connection setup and body read,
// excluding the separate request for a public Release redirect.
type Result struct {
	Delay time.Duration
	BPS   int64
	Bytes int
	Asset Asset
}

// Check makes only anonymous, fixed-resource requests. Supply an empty Asset
// for initial homepage checks. Reuse a valid one to avoid refreshing its URL.
// Release IPs cannot be accepted without testing the actual attachment.
func Check(ctx context.Context, host string, ip netip.Addr, asset Asset) (Result, error) {
	ctx, cancel := context.WithTimeout(ctx, maxTime)
	defer cancel()
	tr, err := transport(ctx, host, ip)
	if err != nil {
		return Result{}, err
	}
	defer tr.CloseIdleConnections()
	return check(ctx, tr, host, asset)
}

func check(ctx context.Context, tr http.RoundTripper, host string, asset Asset) (Result, error) {
	var path string
	var limit int
	switch host {
	case web:
		path, limit = "/"+repo, 32<<10
	case api:
		// /rate_limit does not consume GitHub's primary API quota.
		path, limit = "/rate_limit", 8<<10
	case raw:
		path, limit = "/"+repo+"/v0.3.1/README.md", 24<<10
	case assets:
		if !asset.Valid() {
			return Result{}, errTicket
		}
		path, limit = asset.path, releaseSize
	case icons:
		path, limit = "/favicons/favicon.svg", 8<<10
	case avatars:
		path, limit = "/u/9919?s=40&v=4", 8<<10
	case code:
		path, limit = "/"+repo+"/zip/refs/tags/v0.3.1", 1024
	default:
		return Result{}, errTarget
	}
	result, err := sample(ctx, tr, host, path, limit)
	if err != nil {
		return Result{}, err
	}
	if host == web {
		// A blocked asset redirect need not disqualify a working repo page.
		deadline, bounded := ctx.Deadline()
		if !asset.Valid() && (!bounded || time.Until(deadline) > 2200*time.Millisecond) {
			short, stop := context.WithTimeout(ctx, 2*time.Second)
			asset, _ = ticket(short, tr, web)
			stop()
		}
		result.Asset = asset
	}
	if err := ctx.Err(); err != nil {
		return Result{}, err
	}
	return result, nil
}

// Git checks the anonymous smart-HTTP advertisement without requesting
// objects, uploading anything or invoking the user's Git installation.
func Git(ctx context.Context, ip netip.Addr) error {
	ctx, cancel := context.WithTimeout(ctx, maxTime)
	defer cancel()
	tr, err := transport(ctx, web, ip)
	if err != nil {
		return err
	}
	defer tr.CloseIdleConnections()
	_, err = sample(ctx, tr, web, gitPath, 1024)
	return err
}

func transport(ctx context.Context, host string, ip netip.Addr) (*http.Transport, error) {
	switch host {
	case web, api, raw, assets, icons, avatars, code:
	default:
		return nil, errTarget
	}
	if !resolve.Public(ip) {
		return nil, errTarget
	}
	target := netip.AddrPortFrom(ip.Unmap(), 443).String()
	dialer := net.Dialer{Timeout: 5 * time.Second}
	return &http.Transport{
		// No ProxyFromEnvironment. Each Check has its own connection pool,
		// so neither a proxy nor a previous candidate can satisfy the probe.
		DialContext: func(_ context.Context, _, address string) (net.Conn, error) {
			if address != host+":443" {
				return nil, errTarget
			}
			return dialer.DialContext(ctx, "tcp", target)
		},
		TLSClientConfig:   &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12},
		ForceAttemptHTTP2: true, DisableCompression: true,
		TLSHandshakeTimeout: 6 * time.Second, ResponseHeaderTimeout: 6 * time.Second,
		MaxResponseHeaderBytes: 64 << 10, IdleConnTimeout: 3 * time.Second,
	}, nil
}

// RoundTrip does not follow redirects or attach cookies, browser headers or
// Git credentials. Do not include errors containing signed URLs in reports.
func get(ctx context.Context, tr http.RoundTripper, host, path string, binary bool) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://"+host+path, nil)
	if err != nil {
		return nil, errTarget
	}
	req.Header.Set("User-Agent", "Github-Accelarator")
	req.Header.Set("Accept-Encoding", "identity")
	if binary {
		req.Header.Set("Range", releaseRange)
		req.Header.Set("Accept", "application/octet-stream")
	}
	resp, err := tr.RoundTrip(req)
	if err != nil {
		return nil, safeError(ctx, err)
	}
	return resp, nil
}

var (
	errCert       = errors.New("TLS 证书验证失败")
	errTimeout    = errors.New("HTTPS 请求超时")
	errConnection = errors.New("HTTPS 连接失败或中断")
)

// Failure exposes only fixed labels. An error returned by a transport can
// otherwise contain a complete signed asset URL.
func Failure(err error) string {
	switch {
	case errors.Is(err, errCert):
		return "证书失败"
	case errors.Is(err, errTimeout), errors.Is(err, context.DeadlineExceeded):
		return "请求超时"
	case errors.Is(err, errConnection):
		return "连接失败"
	case errors.Is(err, errContent):
		return "内容不符"
	default:
		return "未通过"
	}
}

func safeError(ctx context.Context, err error) error {
	if ctx.Err() != nil {
		return ctx.Err()
	}
	var cert *tls.CertificateVerificationError
	var ne net.Error
	switch {
	case errors.As(err, &cert):
		return errCert
	case errors.Is(err, context.DeadlineExceeded) || errors.As(err, &ne) && ne.Timeout():
		return errTimeout
	default:
		return errConnection
	}
}

func sample(ctx context.Context, tr http.RoundTripper, host, path string, limit int) (Result, error) {
	started := time.Now()
	resp, err := get(ctx, tr, host, path, host == assets)
	if err != nil {
		return Result{}, err
	}
	defer resp.Body.Close()
	delay := time.Since(started)
	if host == assets {
		if resp.StatusCode != http.StatusPartialContent || resp.Header.Get("Content-Range") != releaseContentRange || (resp.ContentLength >= 0 && resp.ContentLength != releaseSize) {
			return Result{}, errContent
		}
	} else if resp.StatusCode != http.StatusOK {
		return Result{}, fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	if enc := resp.Header.Get("Content-Encoding"); resp.Uncompressed || (enc != "" && !strings.EqualFold(enc, "identity")) {
		return Result{}, errContent
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, int64(limit)))
	if err != nil {
		return Result{}, safeError(ctx, err)
	}
	elapsed := time.Since(started)
	ct, _, _ := strings.Cut(strings.ToLower(resp.Header.Get("Content-Type")), ";")
	if !validBody(host, path, strings.TrimSpace(ct), b) {
		return Result{}, errContent
	}
	if err := ctx.Err(); err != nil {
		return Result{}, err
	}
	return Result{Delay: delay, Bytes: len(b), BPS: int64(len(b)) * int64(time.Second) / max(elapsed.Nanoseconds(), 1)}, nil
}

func digest(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func validBody(host, path, ct string, b []byte) bool {
	switch host {
	case web:
		if path == gitPath {
			return ct == "application/x-git-upload-pack-advertisement" && bytes.HasPrefix(b, []byte("001e# service=git-upload-pack\n0000"))
		}
		_, title, found := bytes.Cut(b, []byte("<title>"))
		title, _, closed := bytes.Cut(title, []byte("</title>"))
		return ct == "text/html" && found && closed && bytes.Contains(title, []byte(repo))
	case api:
		var data struct {
			Resources struct{ Core struct{ Limit int } }
		}
		return ct == "application/json" && json.Unmarshal(b, &data) == nil && data.Resources.Core.Limit > 0
	case raw:
		return digest(b) == "cb756181abc5c48fbe84017f3cbc8bd121e6d92bdd8a1ae8906a25fb26b75a48"
	case assets:
		return len(b) == releaseSize && digest(b) == releaseDigest
	case icons:
		return ct == "image/svg+xml" && bytes.Contains(b, []byte("<svg")) && bytes.Contains(b, []byte("</svg>"))
	case code:
		return ct == "application/zip" && bytes.HasPrefix(b, []byte("PK\x03\x04")) && bytes.Contains(b, []byte("Github-Accelarator-0.3.1/"))
	case avatars:
		return ct == "image/png" && bytes.HasPrefix(b, []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"))
	default:
		return false
	}
}
