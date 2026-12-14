package route

import (
	"net"
	"syscall"
	"testing"
)

func TestWinsockFailureDetails(t *testing.T) {
	for code, want := range map[syscall.Errno]string{
		10060: "TCP 超时", 10061: "TCP 被拒绝", 10054: "TCP 中断", 10065: "网络不可达",
	} {
		err := &net.OpError{Op: "dial", Net: "tcp", Err: code}
		if got := failureKind(err); got != want {
			t.Errorf("Winsock %d: %q, want %q", code, got, want)
		}
	}
}
