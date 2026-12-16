// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"errors"
	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"net"
	"net/netip"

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

func TestAPIFileManagedRelay(t *testing.T) {
	ctx := context.Background()
	m := route.Manage("direct", 0, 0, true)
	defer m.Close()
	server, client := net.Pipe()
	defer server.Close()
	defer client.Close()
	calls := 0
	pins := func() (map[string]netip.Addr, error) {
		return map[string]netip.Addr{"api.github.com": netip.MustParseAddr(hostfile.RelayIP)}, nil
	}
	connect := func(_ context.Context, network, address string) (net.Conn, error) {
		calls++
		if network != "tcp4" || address != "127.0.0.73:443" {
			t.Fatal(network, address)
		}
		return client, nil
	}
	conn, err := fileDial(ctx, "api.github.com", m, pins, connect)
	if err != nil || conn != client || calls != 1 {
		t.Fatal(err, calls)
	}
	if _, err := fileDial(ctx, "github.com", m, pins, connect); err == nil || calls != 1 {
		t.Fatal("unexpected API host")
	}
	blocked := route.Manage("blocked", 0, 0, false)
	defer blocked.Close()
	if _, err := fileDial(ctx, "api.github.com", blocked, pins, connect); err == nil || calls != 1 {
		t.Fatal("relay cannot bypass proxy mode")
	}
}
