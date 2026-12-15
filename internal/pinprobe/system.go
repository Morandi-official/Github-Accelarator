package pinprobe

import (
	"bytes"
	"compress/gzip"
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptrace"
	"net/netip"
	"strings"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

const (
	Mismatch   = "解析不符"
	DNSFailure = "解析失败"
	homePrefix = 96 << 10
	homeLimit  = 3 << 20
)

var (
	errPeer = errors.New(Mismatch)
	errDNS  = errors.New(DNSFailure)
)

// Home ranks a candidate with a new TLS connection to the actual homepage.
// Measure the first response byte but require a valid HTML title before use.
func Home(parent context.Context, ip netip.Addr) (time.Duration, error) {
	ctx, cancel := context.WithTimeout(parent, maxTime)
	defer cancel()
	tr, err := transport(ctx, web, ip)
	if err != nil {
		return 0, err
	}
	defer tr.CloseIdleConnections()
	var p pageProbe
	return p.read(ctx, tr, false)
}

// SystemPage checks the result of pinning, using the OS resolver and a fresh
// connection by name. Delay includes the whole page transfer, excluding the
// initial wait for the OS to notice a changed hosts file.
func SystemPage(parent context.Context, expected netip.Addr) (time.Duration, string) {
	ctx, cancel := context.WithTimeout(parent, 18*time.Second)
	defer cancel()
	tr, err := transport(ctx, web, expected)
	if err != nil {
		return 0, Mismatch
	}
	defer tr.CloseIdleConnections()
	expected = expected.Unmap()
	if status := awaitResolution(ctx, expected, net.DefaultResolver.LookupNetIP, 250*time.Millisecond); status != "" {
		return 0, status
	}
	dialer := systemDialer(expected)
	tr.DialContext = func(_ context.Context, network, addr string) (net.Conn, error) {
		// Transport may detach its dial context from request cancellation.
		return namedConnection(ctx, expected, dialer.DialContext, network, addr)
	}
	var p pageProbe
	delay, err := p.read(ctx, tr, true)
	return delay, p.status(err)
}

type systemLookup func(context.Context, string, string) ([]netip.Addr, error)

func awaitResolution(parent context.Context, expected netip.Addr, lookup systemLookup, interval time.Duration) string {
	ctx, cancel := context.WithTimeout(parent, 2300*time.Millisecond)
	defer cancel()
	status := DNSFailure
	for attempt := 0; attempt < 9; attempt++ {
		if attempt > 0 {
			select {
			case <-ctx.Done():
				return status
			case <-time.After(interval):
			}
		}
		if ctx.Err() != nil {
			break
		}
		ips, err := lookup(ctx, "ip", web)
		if err != nil || ctx.Err() != nil || len(ips) == 0 {
			continue
		}
		// Even one extra IPv4 or IPv6 address could be chosen by a browser.
		status = ""
		for _, ip := range ips {
			if !resolve.Public(ip) || ip.Unmap() != expected {
				status = Mismatch
				break
			}
		}
		if status == "" {
			break
		}
	}
	return status
}

// Guard the dialer's second resolution against changes between preflight
// and connect. Do not allow a different peer to receive a TLS ClientHello.
func systemDialer(expected netip.Addr) *net.Dialer {
	d := &net.Dialer{Timeout: 5 * time.Second}
	d.ControlContext = func(_ context.Context, _, target string, _ syscall.RawConn) error {
		ap, err := netip.ParseAddrPort(target)
		if err != nil || ap.Port() != 443 || ap.Addr().Unmap() != expected {
			return errPeer
		}
		return nil
	}
	return d
}

type tcpDial func(context.Context, string, string) (net.Conn, error)

func namedConnection(ctx context.Context, expected netip.Addr, dial tcpDial, network, addr string) (net.Conn, error) {
	if network != "tcp" || addr != web+":443" || !resolve.Public(expected) {
		return nil, errPeer
	}
	// The host file or active network may have changed since preflight.
	// Even a successful TCP connection is inconclusive if this lookup
	// offered other addresses to applications as well.
	var conflict atomic.Bool
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{
		DNSDone: func(info httptrace.DNSDoneInfo) {
			for _, addr := range info.Addrs {
				ip, ok := netip.AddrFromSlice(addr.IP)
				if !ok || addr.Zone != "" || ip.Unmap() != expected {
					conflict.Store(true)
				}
			}
		},
	})
	conn, err := dial(ctx, network, addr)
	if err != nil {
		if conflict.Load() {
			return nil, errPeer
		}
		return nil, err
	}
	peer, ok := conn.RemoteAddr().(*net.TCPAddr)
	if conflict.Load() || !ok || peer.Port != 443 || peer.AddrPort().Addr().Unmap() != expected {
		conn.Close()
		return nil, errPeer
	}
	return conn, nil
}

const (
	stageConnect = iota
	stageTLS
	stageHeaders
	stageBody
)

type pageProbe struct {
	stage atomic.Uint32
}

func (p *pageProbe) status(err error) string {
	switch err {
	case nil:
		return ""
	case errPeer:
		return Mismatch
	case errDNS:
		return DNSFailure
	case errCert:
		return "证书失败"
	case errContent:
		return "页面不符"
	case context.Canceled:
		return "已取消"
	case context.DeadlineExceeded, errTimeout:
		return [...]string{"连接超时", "握手超时", "响应超时", "传输超时"}[p.stage.Load()]
	default:
		return [...]string{"连接失败", "握手失败", "响应中断", "传输中断"}[p.stage.Load()]
	}
}

func (p *pageProbe) read(ctx context.Context, tr http.RoundTripper, whole bool) (time.Duration, error) {
	start := time.Now()
	var first atomic.Int64
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{
		TLSHandshakeStart:    func() { p.stage.Store(stageTLS) },
		GotConn:              func(httptrace.GotConnInfo) { p.stage.Store(stageHeaders) },
		GotFirstResponseByte: func() { first.CompareAndSwap(0, time.Since(start).Nanoseconds()) },
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://"+web+"/", nil)
	if err != nil {
		return 0, errTarget
	}
	req.Header.Set("User-Agent", "Github-Accelarator")
	req.Header.Set("Accept", "text/html")
	req.Header.Set("Accept-Encoding", "gzip")
	// RoundTrip cannot follow a login redirect. The dedicated transport
	// supplies no proxy, credentials, cookie jar or previous connection.
	resp, err := tr.RoundTrip(req)
	if err != nil {
		var dns *net.DNSError
		switch {
		case errors.Is(err, errPeer):
			return 0, errPeer
		case errors.As(err, &dns):
			return 0, errDNS
		default:
			return 0, safeError(ctx, err)
		}
	}
	defer resp.Body.Close()
	p.stage.Store(stageBody)
	headers := time.Since(start)
	if err := validateHome(resp, whole); err != nil {
		if err == errContent {
			return 0, err
		}
		return 0, safeError(ctx, err)
	}
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	if whole {
		return time.Since(start), nil
	}
	if elapsed := first.Load(); elapsed > 0 {
		return time.Duration(elapsed), nil
	}
	return headers, nil
}

func validateHome(resp *http.Response, whole bool) error {
	ct, _, _ := strings.Cut(resp.Header.Get("Content-Type"), ";")
	if resp.StatusCode != http.StatusOK || !strings.EqualFold(strings.TrimSpace(ct), "text/html") {
		return errContent
	}
	wire := &io.LimitedReader{R: resp.Body, N: homeLimit + 1}
	var content io.Reader = wire
	switch strings.ToLower(resp.Header.Get("Content-Encoding")) {
	case "gzip":
		z, err := gzip.NewReader(wire)
		if err != nil {
			return err
		}
		defer z.Close()
		content = z
	case "", "identity":
	default:
		return errContent
	}
	limit := homePrefix
	if whole {
		limit = homeLimit + 1
	}
	body, err := io.ReadAll(io.LimitReader(content, int64(limit)))
	if err != nil {
		return err
	}
	if len(body) > homeLimit || wire.N == 0 {
		return errContent
	}
	_, head, ok := bytes.Cut(body, []byte("<title>"))
	title, tail, closed := bytes.Cut(head, []byte("</title>"))
	if !ok || !closed || !bytes.Contains(title, []byte("GitHub")) {
		return errContent
	}
	if whole {
		_, rest, opened := bytes.Cut(tail, []byte("<body"))
		_, end, closed := bytes.Cut(rest, []byte("</body>"))
		if !opened || !closed || !bytes.HasSuffix(bytes.TrimSpace(end), []byte("</html>")) {
			return errContent
		}
	}
	return nil
}
