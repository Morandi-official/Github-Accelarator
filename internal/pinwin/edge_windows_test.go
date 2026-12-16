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
	if ProxyAction("") != nil || ProxyAction(nonce) != nil {
		t.Fatal("focus request exposed without a desktop parent")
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
	check, open, err := desktopClient(nonce, false, true)
	if err != nil || check != nil || open == nil {
		t.Fatal("expected only a download action")
	}
	open()
	if waitAny(e[:], 100) != downloadRequest || waitAny(e[:], 0) != syscall.WAIT_TIMEOUT {
		t.Fatal("expected a single auto-reset download signal")
	}
	if !signal(peer[proxyRequest]) || waitAny(e[:], 100) != proxyRequest || waitAny(e[:], 0) != syscall.WAIT_TIMEOUT {
		t.Fatal("expected a separate auto-reset focus signal")
	}
	if check, open, err := desktopClient(nonce, true, false); err != nil || check == nil || open != nil {
		t.Fatal("legacy session should not expose downloads")
	}
	if signal(peer[reply]) {
		t.Fatal("client should have read-only access to results")
	}
	peer.close()
	e.close()
	if _, err := edgeSession(nonce, false); err == nil {
		t.Fatal("events leaked")
	}
	open() // A stale action must never start a window in the caller.
	if check, open, err := desktopClient(nonce, true, true); err == nil || check != nil || open != nil {
		t.Fatal("accepted a missing parent session")
	}
	if check, open, err := desktopClient("", true, true); err != nil || check != nil || open != nil {
		t.Fatal("direct elevated launch should not offer desktop actions")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if started, check, err := Desktop(ctx, "", nil, false); started || check != nil || !errors.Is(err, context.Canceled) {
		t.Fatal("cancelled desktop invocation")
	}
}

func edgeFixture(t *testing.T, probe func(context.Context) string) (*edgeClient, syscall.Handle, <-chan struct{}) {
	t.Helper()
	return desktopFixture(t, probe, nil, nil)
}

func desktopFixture(t *testing.T, probe func(context.Context) string, download, proxy func()) (*edgeClient, syscall.Handle, <-chan struct{}) {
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
		serveActions(context.Background(), exit, e, probe, download, proxy)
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

func TestDesktopDownloadsIndependentOfProbeAndExit(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	probing, resumeProbe := make(chan struct{}, 1), make(chan struct{})
	opened, closeWindow := make(chan struct{}, 2), make(chan struct{})
	focus := make(chan struct{}, 1)
	defer close(closeWindow)
	client, exit, done := desktopFixture(t, func(c context.Context) string {
		probing <- struct{}{}
		select {
		case <-resumeProbe:
			return ""
		case <-c.Done():
			return cancelled
		}
	}, func() {
		select {
		case opened <- struct{}{}:
			<-closeWindow
		case <-ctx.Done():
		}
	}, func() { focus <- struct{}{} })
	check, open, err := desktopClient(client.nonce, true, true)
	if err != nil || open == nil || check == nil {
		t.Fatal("missing desktop actions")
	}
	result := make(chan string, 1)
	go func() { result <- check(ctx) }()
	select {
	case <-probing:
	case <-ctx.Done():
		t.Fatal("probe did not start")
	}
	open()
	select {
	case <-opened:
	case <-ctx.Done():
		t.Fatal("probe blocked download launch")
	}
	focusExisting := ProxyAction(client.nonce)
	if focusExisting == nil {
		t.Fatal("missing focus action")
	}
	focusExisting()
	select {
	case <-focus:
	case <-ctx.Done():
		t.Fatal("download or browser probe blocked the focus request")
	}
	for i := 0; i < 8; i++ {
		open()
	}
	close(resumeProbe)
	if <-result != "" || check(ctx) != "" {
		t.Fatal("download blocked or changed probe results")
	}
	select {
	case <-opened:
		t.Fatal("concurrent download windows")
	case <-time.After(100 * time.Millisecond):
	}
	closeWindow <- struct{}{}
	// Allow the callback to return and the busy flag to clear.
	retry := time.NewTicker(20 * time.Millisecond)
	defer retry.Stop()
	for {
		select {
		case <-retry.C:
			open()
		case <-opened:
			signal(exit)
			select {
			case <-done:
				return
			case <-ctx.Done():
				t.Fatal("worker waited for the download window on exit")
			}
		case <-ctx.Done():
			t.Fatal("could not reopen after the first window closed")
		}
	}
}

func TestFlClashProcessFilter(t *testing.T) {
	for _, path := range []string{`C:\Apps\FlClash.exe`, `D:\便携版\FLCLASH.EXE`} {
		if !flClashImage(path) {
			t.Error("rejected desktop app", path)
		}
	}
	for _, path := range []string{"", "FlClash.exe", `C:\FlClashHelperService.exe`, `C:\FlClashCore.exe`, `C:\fakeFlClash.exe`, `C:\FlClash.exe.bak`} {
		if flClashImage(path) {
			t.Error("accepted a non-desktop process", path)
		}
	}
	if flClashProcess(0) {
		t.Fatal("invalid window owner")
	}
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
