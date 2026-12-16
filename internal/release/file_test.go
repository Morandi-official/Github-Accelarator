// SPDX-License-Identifier: GPL-3.0-only
package release

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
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
		return map[string]netip.Addr{"api.github.com": hostfile.RelayAddr("api.github.com")}, nil
	}
	connect := func(_ context.Context, network, address string) (net.Conn, error) {
		calls++
		if network != "tcp4" || address != "127.0.73.3:443" {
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

func TestAPIFileAvoidsLegacyOrForeignRelay(t *testing.T) {
	m := route.Manage("direct", 0, 0, true)
	defer m.Close()
	for _, wrong := range []netip.Addr{hostfile.RelayAddr("github.com"), netip.MustParseAddr("127.0.0.73"), hostfile.RelayAddr("raw.githubusercontent.com")} {
		ctx, cancel := context.WithCancel(context.Background())
		pins := func() (map[string]netip.Addr, error) {
			cancel() // Prevent any new direct discovery after checking the mapping.
			return map[string]netip.Addr{"api.github.com": wrong}, nil
		}
		connect := func(context.Context, string, string) (net.Conn, error) {
			t.Error("unexpected relay dial", wrong)
			return nil, context.Canceled
		}
		_, err := fileDial(ctx, "api.github.com", m, pins, connect)
		cancel()
		if !errors.Is(err, context.Canceled) {
			t.Fatal(err)
		}
	}
}
