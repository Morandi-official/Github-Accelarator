// SPDX-License-Identifier: GPL-3.0-only
package pinprobe

import (
	"bytes"
	"context"
	"crypto/tls"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptrace"
	"net/netip"
	"regexp"
	"runtime"
	"strings"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

const (
	tcpWait     = 2 * time.Second
	tlsWait     = 3 * time.Second
	headerWait  = 5 * time.Second
	webTCPWait  = 4 * time.Second
	webTLSWait  = 4 * time.Second
	bodyIdle    = 8 * time.Second
	sampleLimit = 512 << 10
	// A known-failing route is rechecked with shorter deadlines so an
	// outage detector can try another address promptly. The certificate
	// and SNI checks remain identical to the normal heartbeat.
	recoveryTCPWait     = 1500 * time.Millisecond
	recoveryTLSWait     = 2 * time.Second
	edgeRecoveryTCPWait = 1 * time.Second
	edgeRecoveryTLSWait = 1500 * time.Millisecond
	// SHA-256 of bytes [0, 524288) of the same immutable v0.3.1 Windows ZIP
	// used by the single-address selector. This covers the entire transfer.
	sampleDigest = "8b5ab5802b0c96f20148616e6e65c9f66396f74a1fb69f075c5d67f23fb67828"
)

// NoWebHeaders means the fresh HTTPS connection reached the response
// stage, but timed out without receiving even the first HTTP byte.
const NoWebHeaders = "TLS 通但无响应头"

func connectionStatus(ctx context.Context, p *pageProbe, err error) string {
	status := p.status(safeError(ctx, err))
	if status == pageInterruptions[stageConnect] {
		var code syscall.Errno
		if errors.Is(err, syscall.ENETUNREACH) || errors.Is(err, syscall.EHOSTUNREACH) ||
			runtime.GOOS == "windows" && errors.As(err, &code) && (code == 10051 || code == 10065) {
			return "网络不可达"
		}
	}
	return status
}

// Sample never contains a signed URL, response payload or transport error.
// TCP and TLS are durations of individual stages. TTFB, First64 and Elapsed
// are relative to the start. Very short measurements may be below the timer resolution.
// CSS, if present, is a validated path on github.githubassets.com only.
type Sample struct {
	TCP, TLS, TTFB, First64, Elapsed time.Duration
	Bytes                            int
	BPS                              int64
	Status                           string
	Slow                             bool
	CSS                              string
}

// Heartbeat dials a single candidate by IP. Never send an HTTP request or
// suppress server authentication, even for domains without a body fixture.
func Heartbeat(ctx context.Context, host string, ip netip.Addr) Sample {
	return heartbeat(ctx, host, ip, tcpWait, tlsWait, (&net.Dialer{}).DialContext)
}

// Recovery reopens one candidate while its route is already known to be
// failing. Shorter deadlines keep stale probes from occupying all worker
// slots, so a restored campus route is noticed within a few seconds. The
// exact host certificate and SNI are still verified normally.
func Recovery(ctx context.Context, host string, ip netip.Addr) Sample {
	tcpLimit, tlsLimit := edgeRecoveryTCPWait, edgeRecoveryTLSWait
	if host == web {
		tcpLimit, tlsLimit = recoveryTCPWait, recoveryTLSWait
	}
	return heartbeat(ctx, host, ip, tcpLimit, tlsLimit, (&net.Dialer{}).DialContext)
}

// RecheckWeb opens a fresh github.com connection with time for TCP
// retransmission. It never extends the initial heartbeat or its deadline.
func RecheckWeb(ctx context.Context, ip netip.Addr) Sample {
	return heartbeat(ctx, web, ip, webTCPWait, webTLSWait, (&net.Dialer{}).DialContext)
}

func heartbeat(ctx context.Context, host string, ip netip.Addr, tcpLimit, tlsLimit time.Duration, dial tcpDial) Sample {
	if !tunnel.Allowed(host) || host != strings.ToLower(host) || !resolve.Public(ip) {
		return Sample{Status: "目标无效"}
	}
	start := time.Now()
	connect, stop := context.WithTimeout(ctx, tcpLimit)
	conn, err := dial(connect, "tcp", netip.AddrPortFrom(ip.Unmap(), 443).String())
	s := Sample{TCP: time.Since(start)}
	if err != nil {
		s.Elapsed = s.TCP
		s.Status = connectionStatus(connect, &pageProbe{}, err)
		stop()
		return s
	}
	stop()
	defer conn.Close()
	handshake, cancel := context.WithTimeout(ctx, tlsLimit)
	defer cancel()
	client := tls.Client(conn, &tls.Config{MinVersion: tls.VersionTLS12, ServerName: host})
	err = client.HandshakeContext(handshake)
	s.Elapsed = time.Since(start)
	s.TLS = s.Elapsed - s.TCP
	if err != nil {
		var p pageProbe
		p.stage.Store(stageTLS)
		s.Status = p.status(safeError(handshake, err))
	}
	return s
}

// Require a literal file path. Only consider first-party links before the
// end of the document head. README contents cannot provide a probe target.
var (
	assetPath = regexp.MustCompile(`^/assets/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,180}\.(css|js)$`)
	assetTag  = regexp.MustCompile(`\s(?:href|src)=["']https://github\.githubassets\.com(/assets/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,180}\.(?:css|js))["']`)
)

func pageAsset(html []byte) string {
	head, _, ok := bytes.Cut(html, []byte("</head>"))
	if !ok {
		return ""
	}
	var script string
	for _, pair := range assetTag.FindAllSubmatch(head, 128) {
		path := string(pair[1])
		if strings.HasSuffix(path, ".css") {
			return path
		}
		if script == "" {
			script = path
		}
	}
	return script
}

func samplePath(host string, asset Asset, css string) (path, status string) {
	switch host {
	case web:
		return "/" + repo, ""
	case api:
		return "/rate_limit", ""
	case raw:
		return "/" + repo + "/v0.3.1/README.md", ""
	case avatars:
		return "/u/9919?s=40&v=4", ""
	case icons:
		if !assetPath.MatchString(css) {
			return "", "缺页面资源"
		}
		return css, ""
	case code:
		return "/" + repo + "/zip/refs/tags/v0.3.1", ""
	case assets:
		if !asset.Valid() || !strings.HasPrefix(asset.path, cdnPath+"?") {
			return "", "缺下载链接"
		}
		return asset.path, ""
	default:
		return "", "目标无效"
	}
}

// Measure requests one anonymous fixed resource. Allow a useful but slow
// body to complete, while also limiting consecutive idle time between reads.
func Measure(ctx context.Context, host string, ip netip.Addr, asset Asset, css string) Sample {
	return MeasureProgress(ctx, host, ip, asset, css, nil)
}

// MeasureProgress also notifies the caller once if the first 64 KiB of the
// repository page contain the expected title and HTML structure. This runs
// on the probe worker, before the next read. Only the returned sample can
// establish validity; a partial page can still stall or be truncated.
func MeasureProgress(ctx context.Context, host string, ip netip.Addr, asset Asset, css string, notify func(Sample)) Sample {
	ctx, cancel := context.WithTimeout(ctx, 32*time.Second)
	defer cancel()
	tr, err := adaptiveTransport(ctx, host, ip)
	if err != nil {
		return Sample{Status: "目标无效"}
	}
	defer tr.CloseIdleConnections()
	return measureProgress(ctx, tr, host, asset, css, notify)
}

// A slow github.com candidate may pass RecheckWeb after the first 2 s.
// Give the independent body and ticket requests the same connection budget.
func adaptiveTransport(ctx context.Context, host string, ip netip.Addr) (*http.Transport, error) {
	tr, err := transport(ctx, host, ip)
	if err != nil {
		return nil, err
	}
	tcpLimit := tcpWait
	tr.ResponseHeaderTimeout = headerWait
	tr.TLSHandshakeTimeout = tlsWait
	if host == web {
		tcpLimit = webTCPWait
		tr.TLSHandshakeTimeout = webTLSWait
	}
	tr.DialContext = func(_ context.Context, network, address string) (net.Conn, error) {
		if network != "tcp" || address != host+":443" {
			return nil, errTarget
		}
		d := net.Dialer{Timeout: tcpLimit}
		return d.DialContext(ctx, "tcp", netip.AddrPortFrom(ip.Unmap(), 443).String())
	}
	return tr, nil
}

func measure(ctx context.Context, tr http.RoundTripper, host string, asset Asset, css string) Sample {
	return measureProgress(ctx, tr, host, asset, css, nil)
}

func measureProgress(ctx context.Context, tr http.RoundTripper, host string, asset Asset, css string, notify func(Sample)) (s Sample) {
	path, status := samplePath(host, asset, css)
	if status != "" {
		return Sample{Status: status}
	}
	start := time.Now()
	var p pageProbe
	var tcp, tlsEnd, first atomic.Int64
	var sawFirst atomic.Bool
	snapshot := func(s Sample) Sample {
		s.Elapsed = time.Since(start)
		s.TTFB = time.Duration(first.Load())
		s.TCP = time.Duration(tcp.Load())
		if tlsEnd.Load() > 0 {
			s.TLS = time.Duration(tlsEnd.Load()) - s.TCP
		}
		// Preserve a failed phase's duration as well, for diagnostics.
		if s.TCP == 0 && p.stage.Load() == stageConnect {
			s.TCP = s.Elapsed
		}
		if p.stage.Load() == stageTLS && s.TLS == 0 {
			s.TLS = s.Elapsed - s.TCP
		}
		s.rate()
		return s
	}
	defer func() { s = snapshot(s) }()
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{
		TLSHandshakeStart: func() { tcp.Store(time.Since(start).Nanoseconds()); p.stage.Store(stageTLS) },
		TLSHandshakeDone:  func(tls.ConnectionState, error) { tlsEnd.Store(time.Since(start).Nanoseconds()) },
		GotConn:           func(httptrace.GotConnInfo) { p.stage.Store(stageHeaders) },
		GotFirstResponseByte: func() {
			sawFirst.Store(true)
			first.CompareAndSwap(0, time.Since(start).Nanoseconds())
		},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://"+host+path, nil)
	if err != nil {
		s.Status = "目标无效"
		return
	}
	req.Header.Set("User-Agent", "Github-Accelarator")
	req.Header.Set("Accept-Encoding", "identity")
	if host == assets {
		req.Header.Set("Accept", "application/octet-stream")
		req.Header.Set("Range", "bytes=0-524287")
	}
	resp, err := tr.RoundTrip(req)
	if err != nil {
		s.Status = connectionStatus(ctx, &p, err)
		if host == web && ctx.Err() == nil && s.Status == pageTimeouts[stageHeaders] && !sawFirst.Load() {
			s.Status = NoWebHeaders
		}
		return
	}
	defer resp.Body.Close()
	first.CompareAndSwap(0, time.Since(start).Nanoseconds())
	p.stage.Store(stageBody)
	if s.Status = sampleHeaders(host, resp); s.Status != "" {
		return
	}
	ct, _, _ := strings.Cut(strings.ToLower(resp.Header.Get("Content-Type")), ";")
	ct = strings.TrimSpace(ct)
	var onFirst64 func([]byte)
	if host == web && notify != nil && ct == "text/html" {
		onFirst64 = func(b []byte) {
			head, rest, closed := bytes.Cut(b, []byte("</head>"))
			if ctx.Err() == nil && closed && bytes.Contains(head, []byte("<head")) &&
				validBody(web, path, ct, head) && bytes.Contains(rest, []byte("<body")) {
				notify(snapshot(s))
			}
		}
	}
	var body []byte
	body, s.Status = s.consume(ctx, cancel, resp.Body, start, bodyIdle, onFirst64)
	if s.Status != "" {
		return
	}
	if ctx.Err() != nil {
		s.Status = p.status(ctx.Err())
		return
	}
	// Headers already identified the host. A body that ends before the
	// declared length was cut short in transit; that is a transient network
	// failure, not a different server's payload.
	if len(body) < sampleLimit && resp.ContentLength > int64(len(body)) {
		s.Status = "传输中断"
		return
	}
	if (len(body) < sampleLimit && resp.ContentLength >= 0 && int64(len(body)) != resp.ContentLength) ||
		!sampleBody(host, path, ct, body) {
		s.Status = "内容不符"
		return
	}
	if host == web {
		s.CSS = pageAsset(body)
	}
	return
}

func sampleHeaders(host string, r *http.Response) string {
	// A busy service, a stale page link or a rate limit says nothing about
	// the peer's identity. Keep these distinct from an invalid payload.
	switch {
	case r.StatusCode == http.StatusTooManyRequests:
		return "请求限流"
	case r.StatusCode >= 500 && r.StatusCode < 600:
		return "服务异常"
	case host == assets && (r.StatusCode == http.StatusUnauthorized || r.StatusCode == http.StatusForbidden):
		return "下载链接受限"
	case r.StatusCode == http.StatusForbidden:
		return "请求受限"
	case host == icons && r.StatusCode == http.StatusNotFound:
		return "页面资源失效"
	}
	if enc := r.Header.Get("Content-Encoding"); r.Uncompressed || enc != "" && !strings.EqualFold(enc, "identity") {
		return "内容不符"
	}
	if host == assets {
		if r.StatusCode != http.StatusPartialContent || r.Header.Get("Content-Range") != "bytes 0-524287/3583677" || (r.ContentLength != -1 && r.ContentLength != sampleLimit) {
			return "内容不符"
		}
	} else if r.StatusCode != http.StatusOK {
		return "内容不符"
	}
	return ""
}

func sampleBody(host, path, ct string, b []byte) bool {
	switch host {
	case assets:
		return len(b) == sampleLimit && digest(b) == sampleDigest
	case avatars:
		return validBody(host, path, ct, b) && bytes.HasSuffix(b, []byte("\x00\x00\x00\x00IEND\xae\x42\x60\x82"))
	case code:
		// A complete ZIP has an end-of-central-directory record. A capped
		// sample may end inside a file and cannot be checked for that record.
		return validBody(host, path, ct, b) && (len(b) == sampleLimit || bytes.Contains(b[max(0, len(b)-65557):], []byte("PK\x05\x06")))
	case icons:
		if len(b) < 32 {
			return false
		}
		if strings.HasSuffix(path, ".css") {
			return ct == "text/css" && bytes.Contains(b, []byte("{")) && bytes.Contains(b, []byte("}"))
		}
		return (ct == "text/javascript" || ct == "application/javascript") && !bytes.HasPrefix(bytes.TrimSpace(b), []byte("<"))
	case web:
		if !validBody(host, path, ct, b) || !bytes.Contains(b, []byte("<body")) {
			return false
		}
		return len(b) == sampleLimit || bytes.Contains(b, []byte("</body>")) && bytes.HasSuffix(bytes.TrimSpace(b), []byte("</html>"))
	default:
		return validBody(host, path, ct, b)
	}
}

// Reading in 16 KiB chunks bounds memory. The timer cancels the request,
// including a blocked HTTP/2 read. Never accept a title or HTTP 200 alone.
func (s *Sample) consume(ctx context.Context, cancel context.CancelFunc, body io.Reader, start time.Time, idle time.Duration, onFirst64 func([]byte)) ([]byte, string) {
	var buf bytes.Buffer
	chunk := make([]byte, 16<<10)
	for s.Bytes < sampleLimit {
		remaining := sampleLimit - s.Bytes
		if s.Bytes < releaseSize {
			remaining = releaseSize - s.Bytes
		}
		timer := time.AfterFunc(idle, cancel)
		n, err := body.Read(chunk[:min(remaining, len(chunk))])
		stopped := timer.Stop()
		buf.Write(chunk[:n])
		s.Bytes += n
		if !stopped {
			return nil, "正文停滞"
		}
		if s.Bytes == releaseSize && n > 0 {
			s.First64 = time.Since(start)
			if onFirst64 != nil && err == nil {
				onFirst64(buf.Bytes())
			}
		}
		if err == io.EOF {
			break
		}
		if err != nil || n == 0 {
			if errors.Is(ctx.Err(), context.Canceled) {
				return nil, "已取消"
			}
			if safeError(ctx, err) == errTimeout || errors.Is(ctx.Err(), context.DeadlineExceeded) {
				return nil, "传输超时"
			}
			return nil, "传输中断"
		}
	}
	return buf.Bytes(), ""
}

func (s *Sample) rate() {
	if s.Bytes == 0 {
		return
	}
	// Tiny, frequently single-packet responses are dominated by setup.
	// Avoid dividing by microseconds and reporting implausible transfer rates.
	duration := s.Elapsed
	if s.Bytes >= releaseSize {
		duration -= s.TTFB
	}
	// A local transfer may complete in the same Windows clock tick.
	if duration < time.Millisecond {
		duration = s.Elapsed
	}
	if duration < time.Millisecond {
		return
	}
	s.BPS = int64(s.Bytes) * int64(time.Second) / duration.Nanoseconds()
	s.Slow = s.TTFB >= 1500*time.Millisecond || s.First64 > 8*time.Second || s.Bytes >= releaseSize && s.BPS < 20<<10
}
