// Package upstream connects to explicit, already running loopback proxies.
package upstream

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

// Dial opens a GitHub TLS transport through FlClash's HTTP/mixed listener or
// WARP's SOCKS5 listener. Both protocols send the host name to the local proxy.
// The context and handshake timeout apply only until the tunnel is established.
func Dial(ctx context.Context, mode string, port int, host string) (net.Conn, error) {
	if port < 1 || port > 65535 || !tunnel.Allowed(host) {
		return nil, errors.New("代理端口或 GitHub 域名无效")
	}
	var name string
	switch mode {
	case "flclash":
		name = "FlClash HTTP / 混合代理"
	case "warp":
		name = "WARP SOCKS5 代理"
	default:
		return nil, errors.New("未知的本机代理模式")
	}

	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	addr := net.JoinHostPort("127.0.0.1", strconv.Itoa(port))
	conn, err := (&net.Dialer{}).DialContext(ctx, "tcp4", addr)
	if err != nil {
		if ctx.Err() != nil {
			return nil, proxyError(ctx.Err(), name, addr)
		}
		return nil, fmt.Errorf("无法连接 %s（%s），请检查是否已启动并核对端口：%w", name, addr, err)
	}

	// Closing the socket also interrupts blocked reads on early cancellation.
	stop := context.AfterFunc(ctx, func() { conn.Close() })
	host = strings.ToLower(host)
	var pending *bufio.Reader
	if mode == "flclash" {
		pending, err = httpConnect(conn, host)
	} else {
		err = socksConnect(conn, host)
	}
	stop()
	if ctx.Err() != nil {
		err = ctx.Err()
	}
	if err != nil {
		conn.Close()
		return nil, proxyError(err, name, addr)
	}
	if pending != nil && pending.Buffered() > 0 {
		return &bufferedConn{Conn: conn, pending: pending}, nil
	}
	return conn, nil
}

func proxyError(err error, name, addr string) error {
	if errors.Is(err, context.DeadlineExceeded) {
		return fmt.Errorf("%s（%s）连接超时，请核对端口和代理状态：%w", name, addr, err)
	}
	return fmt.Errorf("%s（%s）握手失败，请核对端口和协议：%w", name, addr, err)
}

func httpConnect(conn net.Conn, host string) (*bufio.Reader, error) {
	target := net.JoinHostPort(host, "443")
	if _, err := io.WriteString(conn, "CONNECT "+target+" HTTP/1.1\r\nHost: "+target+"\r\n\r\n"); err != nil {
		return nil, err
	}
	r := bufio.NewReader(io.LimitReader(conn, 16<<10))
	resp, err := http.ReadResponse(r, &http.Request{Method: http.MethodConnect})
	if err != nil {
		// Parser errors may include sensitive content from the proxy.
		return nil, errors.New("HTTP 响应无效或响应头超过 16 KiB")
	}
	if resp.StatusCode == http.StatusProxyAuthRequired {
		return nil, errors.New("HTTP 407，本机代理要求身份验证，当前仅支持免认证端口")
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("HTTP CONNECT 返回状态码 %d", resp.StatusCode)
	}
	// A successful CONNECT switches protocols at the end of the headers.
	// Reading or closing resp.Body here could consume opaque tunnel traffic.
	return r, nil
}

// bufferedConn preserves data read alongside the CONNECT response headers.
// Bypass the header size limit once the buffered prefix has been consumed.
type bufferedConn struct {
	net.Conn
	mu      sync.Mutex
	pending *bufio.Reader
}

func (c *bufferedConn) Read(p []byte) (int, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.pending.Buffered() > 0 {
		return c.pending.Read(p)
	}
	return c.Conn.Read(p)
}

func (c *bufferedConn) CloseWrite() error {
	return c.Conn.(*net.TCPConn).CloseWrite()
}

func socksConnect(conn net.Conn, host string) error {
	// RFC 1928. Offer only NO AUTHENTICATION REQUIRED.
	if _, err := conn.Write([]byte{5, 1, 0}); err != nil {
		return err
	}
	var reply [4]byte
	if _, err := io.ReadFull(conn, reply[:2]); err != nil {
		return err
	}
	if reply[0] != 5 {
		return errors.New("不是 SOCKS5 响应")
	}
	if reply[1] != 0 {
		return errors.New("SOCKS5 代理不接受免认证连接")
	}
	request := append([]byte{5, 1, 0, 3, byte(len(host))}, host...)
	request = append(request, 0x01, 0xbb) // port 443
	if _, err := conn.Write(request); err != nil {
		return err
	}
	if _, err := io.ReadFull(conn, reply[:]); err != nil {
		return err
	}
	if reply[0] != 5 || reply[2] != 0 {
		return errors.New("SOCKS5 响应格式错误")
	}
	if reply[1] != 0 {
		return fmt.Errorf("SOCKS5 CONNECT 失败，错误码 %d", reply[1])
	}
	// Consume exactly BND.ADDR and BND.PORT, including domain/IPv6 replies.
	var size int64
	switch reply[3] {
	case 1:
		size = net.IPv4len
	case 4:
		size = net.IPv6len
	case 3:
		if _, err := io.ReadFull(conn, reply[:1]); err != nil {
			return err
		}
		size = int64(reply[0])
		if size == 0 {
			return errors.New("SOCKS5 响应中的域名为空")
		}
	default:
		return errors.New("SOCKS5 响应中的地址类型无效")
	}
	_, err := io.CopyN(io.Discard, conn, size+2)
	return err
}
