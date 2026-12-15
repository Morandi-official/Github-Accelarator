// SPDX-License-Identifier: GPL-3.0-only
package pinwin

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"slices"
	"strconv"
	"syscall"
	"time"
	"unsafe"
)

// Desktop runs the fixed browser probe only in the original non-elevated
// process. Its UAC child receives only an event namespace. Launching pin
// with an existing elevated token keeps pinning available without Edge.
func Desktop(ctx context.Context, nonce string, probe func(context.Context) string, directOnly bool) (bool, func(context.Context) string, error) {
	if err := ctx.Err(); err != nil {
		return false, nil, err
	}
	admin, err := elevated()
	if err != nil {
		return false, nil, err
	}
	if admin {
		if err := checkDesktopUser(); err != nil || nonce == "" {
			return false, nil, err
		}
		events, err := edgeSession(nonce, false)
		if err != nil {
			return false, nil, err
		}
		events.close()
		client := &edgeClient{nonce: nonce, gate: make(chan struct{}, 1)}
		return false, client.check, nil
	}
	// A private invocation must never prompt for elevation itself.
	if nonce != "" {
		return false, nil, errors.New("请直接双击 ga.exe 启动优选")
	}
	if probe == nil || !mediumToken() {
		restarted, err := Elevate("pin")
		return restarted, nil, err
	}
	nonce, err = newNonce()
	if err != nil {
		return false, nil, err
	}
	events, err := edgeSession(nonce, true)
	if err != nil {
		return false, nil, err
	}
	defer events.close()
	child, err := runAs("pin", nonce, directOnly)
	if err != nil {
		return false, nil, err
	}
	defer syscall.CloseHandle(child)
	serveEdge(ctx, child, events, probe)
	return true, nil, nil
}

// Require an ordinary desktop token as well as TokenElevation == 0.
// TOKEN_MANDATORY_LABEL consists of one SID_AND_ATTRIBUTES.
func mediumToken() bool {
	token, err := syscall.OpenCurrentProcessToken()
	if err != nil {
		return false
	}
	defer token.Close()
	var buf [32]uintptr
	var n uint32
	if syscall.GetTokenInformation(token, syscall.TokenIntegrityLevel, (*byte)(unsafe.Pointer(&buf[0])), uint32(unsafe.Sizeof(buf)), &n) != nil {
		return false
	}
	label := (*syscall.SIDAndAttributes)(unsafe.Pointer(&buf[0]))
	sid, err := label.Sid.String()
	return err == nil && sid == "S-1-16-8192"
}

func newNonce() (string, error) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(b[:]), nil
}

func validNonce(nonce string) bool {
	if len(nonce) != 32 {
		return false
	}
	for _, c := range nonce {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return false
		}
	}
	return true
}

// One auto-reset request, two manual flags and one auto-reset event per
// possible result. There is no IPC payload or shared writable memory.
const (
	request = iota
	abort
	closing
	reply
)

const (
	unavailable = "未实测"
	cancelled   = "已取消"
)

var outcomes = [...]string{"", "Edge 超时", "Edge 失败", unavailable, cancelled}

type edgeEvents [reply + len(outcomes)]syscall.Handle

func (e *edgeEvents) close() {
	for i, h := range e {
		if h != 0 {
			syscall.CloseHandle(h)
			e[i] = 0
		}
	}
}

func edgeSession(nonce string, create bool) (edgeEvents, error) {
	var events edgeEvents
	if !validNonce(nonce) {
		return events, errors.New("无效的 Edge 检测会话")
	}
	for i := range events {
		name, _ := syscall.UTF16PtrFromString(`Local\Morandi-official.Github-Accelarator.Edge.` + nonce + "." + strconv.Itoa(i))
		var h uintptr
		if create {
			manual := uintptr(0)
			if i == abort || i == closing {
				manual = 1
			}
			handle, _, err := kernel.NewProc("CreateEventW").Call(0, manual, 0, uintptr(unsafe.Pointer(name)))
			if handle != 0 && errors.Is(err, syscall.ERROR_ALREADY_EXISTS) {
				syscall.CloseHandle(syscall.Handle(handle))
			} else {
				h = handle
			}
		} else {
			rights := uintptr(syscall.SYNCHRONIZE)
			if i == request || i == abort {
				rights = 2 // EVENT_MODIFY_STATE
			}
			h, _, _ = kernel.NewProc("OpenEventW").Call(rights, 0, uintptr(unsafe.Pointer(name)))
		}
		if h == 0 {
			events.close()
			return events, errors.New("无法连接 Edge 检测会话，请重新启动程序")
		}
		events[i] = syscall.Handle(h)
	}
	return events, nil
}

var (
	waitEvents = kernel.NewProc("WaitForMultipleObjects")
	setEvent   = kernel.NewProc("SetEvent")
	resetEvent = kernel.NewProc("ResetEvent")
)

func waitAny(handles []syscall.Handle, millis uintptr) uint32 {
	rc, _, _ := waitEvents.Call(uintptr(len(handles)), uintptr(unsafe.Pointer(&handles[0])), 0, millis)
	return uint32(rc)
}

func signal(h syscall.Handle) bool {
	ok, _, _ := setEvent.Call(uintptr(h))
	return ok != 0
}

// A cancelled caller returns promptly. The next caller must drain the
// single acknowledgement of that old request before resetting abort and
// issuing another request. A delayed callback can never answer a new check.
type edgeClient struct {
	nonce   string
	gate    chan struct{}
	pending bool // protected by gate
}

func (c *edgeClient) check(parent context.Context) string {
	ctx, cancel := context.WithTimeout(parent, 52*time.Second)
	defer cancel()
	select {
	case c.gate <- struct{}{}:
		defer func() { <-c.gate }()
	case <-ctx.Done():
		return cancelled
	}
	e, err := edgeSession(c.nonce, false)
	if err != nil {
		return unavailable
	}
	defer e.close()
	if c.pending {
		c.receive(ctx, e)
	}
	if ctx.Err() != nil {
		return cancelled
	}
	if c.pending {
		return unavailable
	}
	if ok, _, _ := resetEvent.Call(uintptr(e[abort])); ok == 0 || !signal(e[request]) {
		return unavailable
	}
	c.pending = true
	status := c.receive(ctx, e)
	if c.pending {
		signal(e[abort])
	}
	if parent.Err() != nil {
		return cancelled
	}
	return status
}

func (c *edgeClient) receive(ctx context.Context, e edgeEvents) string {
	for ctx.Err() == nil {
		switch n := waitAny(e[closing:], 40); {
		case n == syscall.WAIT_TIMEOUT:
			continue
		case n > 0 && n <= uint32(len(outcomes)):
			c.pending = false
			return outcomes[n-1]
		default:
			return unavailable
		}
	}
	return unavailable
}

// The parent owns every event and the UAC child's real process handle.
// Exit as soon as the child terminates. Never use a PID or a path from IPC.
func serveEdge(ctx context.Context, child syscall.Handle, e edgeEvents, probe func(context.Context) string) {
	defer signal(e[closing])
	for ctx.Err() == nil {
		switch waitAny([]syscall.Handle{child, e[request]}, 250) {
		case syscall.WAIT_TIMEOUT:
			continue
		case 1:
			status, running := runProbe(ctx, child, e[abort], probe)
			if !running {
				return
			}
			index := slices.Index(outcomes[:], status)
			if index < 0 {
				index = slices.Index(outcomes[:], unavailable)
			}
			if !signal(e[reply+index]) {
				return
			}
		default:
			return
		}
	}
}

func runProbe(parent context.Context, child, abortEvent syscall.Handle, probe func(context.Context) string) (string, bool) {
	wait := []syscall.Handle{child, abortEvent}
	if state := waitAny(wait, 0); state != syscall.WAIT_TIMEOUT || parent.Err() != nil {
		return cancelled, state == 1
	}
	ctx, cancel := context.WithTimeout(parent, 45*time.Second)
	defer cancel()
	done := make(chan string, 1)
	go func() { done <- probe(ctx) }()
	tick := time.NewTicker(40 * time.Millisecond)
	defer tick.Stop()
	for {
		select {
		case status := <-done:
			return status, true
		case <-ctx.Done():
		case <-tick.C:
			if waitAny(wait, 0) == syscall.WAIT_TIMEOUT {
				continue
			}
		}
		// Give the worker time to close its temporary browser. Do not
		// overlap probes or keep the parent alive indefinitely if stuck.
		cancel()
		select {
		case <-done:
			return cancelled, true
		case <-time.After(4 * time.Second):
			return unavailable, false
		}
	}
}
