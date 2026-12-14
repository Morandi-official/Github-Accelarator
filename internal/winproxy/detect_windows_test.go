package winproxy

import (
	"context"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Read the runner's existing settings only. Never install a proxy or change
// registry values in order to test a route decision.
func TestWindowsAPIs(t *testing.T) {
	if _, ok := readSettings(); !ok {
		t.Fatal("WinINet query failed")
	}
	if state := Detect(); state.Detail == "" {
		t.Fatal("missing status")
	}
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	port := l.Addr().(*net.TCPAddr).Port
	pid := ownerPID(port)
	if pid != uint32(os.Getpid()) {
		t.Fatalf("GetExtendedTcpTable returned %d, want own PID %d", pid, os.Getpid())
	}
	file, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	if !strings.EqualFold(processName(pid), filepath.Base(file)) {
		t.Fatal("Toolhelp failed to identify test executable")
	}
	if ownsProxy(port) {
		t.Fatal("own listener accepted")
	}
}

// Run this same test binary under the core's filename in a temporary
// directory. It only binds a loopback socket and waits for stdin EOF.
func TestWindowsListenerOwner(t *testing.T) {
	if os.Getenv("GA_TEST_LISTENER") == "1" {
		l, err := net.Listen("tcp4", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		defer l.Close()
		fmt.Println(l.Addr().(*net.TCPAddr).Port)
		io.Copy(io.Discard, os.Stdin)
		return
	}
	self, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(self)
	if err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(t.TempDir(), "FlClashCore.exe")
	if err = os.WriteFile(file, data, 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, file, "-test.run=^TestWindowsListenerOwner$")
	cmd.Env = append(os.Environ(), "GA_TEST_LISTENER=1")
	cmd.Stderr = os.Stderr
	input, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	output, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err = cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() {
		input.Close()
		io.Copy(io.Discard, output)
		if err := cmd.Wait(); err != nil {
			t.Error(err)
		}
	}()
	var port int
	if _, err = fmt.Fscan(output, &port); err != nil {
		t.Fatal(err)
	}
	s := settings{manual: true, server: fmt.Sprintf("127.0.0.1:%d", port)}
	if got := decide(s, ownsProxy, net.Interfaces); got.Mode != "flclash" || got.Port != port {
		t.Fatalf("core listener not recognized: %+v", got)
	}
}
