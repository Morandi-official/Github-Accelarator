// SPDX-License-Identifier: GPL-3.0-only
package pinwin

import (
	"context"
	"errors"
	"strings"
	"sync/atomic"
	"syscall"
	"testing"
	"time"
)

// These tests use real session-local Win32 events but no UAC, browser,
// network, or hosts file. An unnamed event models the UAC child's exit.
func TestEdgeNamespace(t *testing.T) {
	nonce, err := newNonce()
	if err != nil || !validNonce(nonce) {
		t.Fatal("nonce generation failed")
	}
	for _, s := range []string{"", nonce[:31], nonce + "0", "G" + nonce[1:], strings.Repeat("F", 32), nonce[:31] + "\\", nonce[:31] + " ", nonce[:31] + "\x00"} {
		if validNonce(s) {
			t.Fatal("invalid namespace accepted")
		}
	}
	if _, err := edgeSession(nonce, false); err == nil {
		t.Fatal("opened a missing session")
	}
	e, err := edgeSession(nonce, true)
	if err != nil {
		t.Fatal(err)
	}
	defer e.close()
	if _, err := edgeSession(nonce, true); err == nil {
		t.Fatal("session collision")
	}
	peer, err := edgeSession(nonce, false)
	if err != nil {
		t.Fatal(err)
	}
	if !signal(peer[request]) || waitAny(e[request:request+1], 100) != 0 {
		t.Fatal("request not received")
	}
	if signal(peer[reply]) {
		t.Fatal("client should have read-only access to results")
	}
	peer.close()
	e.close()
	if _, err := edgeSession(nonce, false); err == nil {
		t.Fatal("events leaked")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if started, check, err := Desktop(ctx, "", nil, false); started || check != nil || !errors.Is(err, context.Canceled) {
		t.Fatal("cancelled desktop invocation")
	}
}

func edgeFixture(t *testing.T, probe func(context.Context) string) (*edgeClient, syscall.Handle, <-chan struct{}) {
	t.Helper()
	nonce, err := newNonce()
	if err != nil {
		t.Fatal(err)
	}
	e, err := edgeSession(nonce, true)
	if err != nil {
		t.Fatal(err)
	}
	h, _, err := kernel.NewProc("CreateEventW").Call(0, 1, 0, 0)
	if h == 0 {
		e.close()
		t.Fatal(err)
	}
	exit := syscall.Handle(h)
	done := make(chan struct{})
	go func() {
		defer close(done)
		serveEdge(context.Background(), exit, e, probe)
	}()
	t.Cleanup(func() {
		signal(exit)
		select {
		case <-done:
			e.close()
			syscall.CloseHandle(exit)
		case <-time.After(6 * time.Second):
			t.Error("worker leaked")
		}
	})
	return &edgeClient{nonce: nonce, gate: make(chan struct{}, 1)}, exit, done
}

func TestEdgeResults(t *testing.T) {
	input := make(chan string, 1)
	c, _, _ := edgeFixture(t, func(context.Context) string { return <-input })
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	for _, s := range []string{"", "Edge 超时", "Edge 失败", "未实测", "已取消", "unrecognized", ""} {
		input <- s
		want := s
		if want == "unrecognized" {
			want = unavailable
		}
		if c.check(ctx) != want {
			t.Fatal("unexpected result")
		}
	}
}

func TestEdgeCancellationDiscardsLateCompletion(t *testing.T) {
	started := make(chan struct{})
	aborted := make(chan struct{})
	release := make(chan struct{})
	var calls atomic.Int32
	c, _, _ := edgeFixture(t, func(ctx context.Context) string {
		if calls.Add(1) == 1 {
			close(started)
			<-ctx.Done()
			close(aborted)
			<-release
			return ""
		}
		return "Edge 失败"
	})
	ctx, stop := context.WithTimeout(context.Background(), 8*time.Second)
	defer stop()
	first, cancel := context.WithCancel(ctx)
	defer cancel()
	got := make(chan string, 1)
	go func() { got <- c.check(first) }()
	select {
	case <-started:
	case <-ctx.Done():
		t.Fatal("request missing")
	}
	waiter, abandon := context.WithCancel(ctx)
	abandon()
	if c.check(waiter) != cancelled {
		t.Fatal("queued cancellation ignored")
	}
	cancel()
	if <-got != cancelled {
		t.Fatal("request not cancelled")
	}
	select {
	case <-aborted:
	case <-ctx.Done():
		t.Fatal("worker did not cancel")
	}
	go func() { got <- c.check(ctx) }()
	close(release)
	if <-got != "Edge 失败" || calls.Load() != 2 {
		t.Fatal("stale status reached a different request")
	}
}

func TestEdgeWorkerStopsOnChildExit(t *testing.T) {
	started, stopped := make(chan struct{}), make(chan struct{})
	c, exit, done := edgeFixture(t, func(ctx context.Context) string {
		close(started)
		<-ctx.Done()
		close(stopped)
		return ""
	})
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	got := make(chan string, 1)
	go func() { got <- c.check(ctx) }()
	select {
	case <-started:
	case <-ctx.Done():
		t.Fatal("request missing")
	}
	signal(exit)
	select {
	case <-done:
	case <-ctx.Done():
		t.Fatal("child exit ignored")
	}
	select {
	case <-stopped:
	default:
		t.Fatal("probe survived worker exit")
	}
	if <-got == "" || c.check(ctx) != unavailable {
		t.Fatal("result accepted after worker shutdown")
	}
}
