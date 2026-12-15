package pinwin

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
)

// A named kernel object's lifetime, rather than a thread-owned mutex, guards
// the machine-wide file. The guard takes a second reference BEFORE the first
// write, keeping other sessions out until any crash cleanup is finished.
const lockName = `Global\Morandi-official.Github-Accelarator.hosts.v1`

func Acquire() (func(), error) { return acquire(lockName) }

func acquire(name string) (func(), error) {
	ptr, err := syscall.UTF16PtrFromString(name)
	if err != nil {
		return nil, err
	}
	h, _, e := kernel.NewProc("CreateEventW").Call(0, 1, 0, uintptr(unsafe.Pointer(ptr)))
	if h == 0 {
		return nil, fmt.Errorf("无法取得系统锁，可能已有另一会话在运行 %w", e)
	}
	release := sync.OnceFunc(func() { syscall.CloseHandle(syscall.Handle(h)) })
	if errors.Is(e, syscall.ERROR_ALREADY_EXISTS) {
		release()
		return nil, errors.New("已有系统锁定实例在运行或正在恢复，请先在原窗口退出")
	}
	return release, nil
}

// Watch is called while holding Acquire's lock. The child cannot accept
// paths, hostnames, or addresses. Its only operation is to remove our own
// tagged entries when the parent pipe closes, including on a process crash.
// The caller must stop writing before stop(), and release the lock last.
func Watch(ctx context.Context) (stop func() error, lost <-chan struct{}, err error) {
	path, err := executable()
	if err != nil {
		return nil, nil, err
	}
	return startWatch(ctx, exec.Command(path, "pin-guard"))
}

func startWatch(ctx context.Context, cmd *exec.Cmd) (func() error, <-chan struct{}, error) {
	if err := ctx.Err(); err != nil {
		return nil, nil, err
	}
	dir, err := systemDirectory()
	if err != nil {
		return nil, nil, err
	}
	cmd.Dir = dir
	// CREATE_NO_WINDOW: closing the main console cannot kill its guard.
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x08000000, HideWindow: true}
	ack, send, err := os.Pipe()
	if err != nil {
		return nil, nil, err
	}
	defer ack.Close()
	cmd.Stdout = send
	heartbeat, err := cmd.StdinPipe()
	if err != nil {
		send.Close()
		return nil, nil, err
	}
	err = cmd.Start()
	send.Close()
	if err != nil {
		heartbeat.Close()
		return nil, nil, err
	}

	var stopping atomic.Bool
	var result error
	done := make(chan struct{})
	lost := make(chan struct{})
	go func() {
		result = cmd.Wait()
		if !stopping.Load() {
			close(lost)
		}
		close(done)
	}()
	stop := sync.OnceValue(func() error {
		stopping.Store(true)
		heartbeat.Close()
		select {
		case <-done:
			if result != nil {
				return fmt.Errorf("恢复进程异常退出，请检查 hosts 并尝试 ga.exe restore %w", result)
			}
			return nil
		case <-time.After(12 * time.Second):
			return errors.New("恢复进程仍未退出，请检查 hosts 并稍后运行 ga.exe restore")
		}
	})
	ready := make(chan bool, 1)
	go func() {
		var b [1]byte
		_, err := io.ReadFull(ack, b[:])
		ready <- err == nil && b[0] == 1
	}()
	select {
	case ok := <-ready:
		if ok && ctx.Err() == nil {
			return stop, lost, nil
		}
	case <-ctx.Done():
	case <-time.After(10 * time.Second):
	}
	// No write could have started. Do not leave an unresponsive child.
	heartbeat.Close()
	select {
	case <-done:
	case <-time.After(time.Second):
		cmd.Process.Kill()
	}
	if err := ctx.Err(); err != nil {
		return nil, nil, err
	}
	return nil, nil, errors.New("无法启动 hosts 恢复进程，已停止系统锁定")
}

// Guard is a private, non-elevating code path. Run it before any GUI setup
// or output. The pipe must belong to another copy of this same executable.
func Guard() error {
	if admin, err := elevated(); err != nil || !admin {
		return errors.New("恢复进程未获授权")
	}
	return guard(lockName, func() error {
		_, err := hostfile.Apply(nil)
		return err
	})
}

func guard(name string, cleanup func() error) error {
	for _, file := range []*os.File{os.Stdin, os.Stdout} {
		t, err := syscall.GetFileType(syscall.Handle(file.Fd()))
		if err != nil || t != syscall.FILE_TYPE_PIPE {
			return errors.New("恢复进程只能由系统锁定窗口启动")
		}
	}
	if err := checkParent(); err != nil {
		return err
	}
	ptr, err := syscall.UTF16PtrFromString(name)
	if err != nil {
		return err
	}
	h, _, err := kernel.NewProc("OpenEventW").Call(syscall.SYNCHRONIZE, 0, uintptr(unsafe.Pointer(ptr)))
	if h == 0 {
		return fmt.Errorf("系统锁不可用 %w", err)
	}
	defer syscall.CloseHandle(syscall.Handle(h))
	if _, err := os.Stdout.Write([]byte{1}); err != nil {
		return err
	}
	var b [1]byte
	if n, err := os.Stdin.Read(b[:]); n != 0 || err != io.EOF {
		return errors.New("恢复进程控制管道异常")
	}
	return cleanup()
}

func checkParent() error {
	pid := os.Getppid()
	if pid <= 0 {
		return errors.New("找不到启动进程")
	}
	p, err := syscall.OpenProcess(processQuery, false, uint32(pid))
	if err != nil {
		return err
	}
	defer syscall.CloseHandle(p)
	if err := sameAccount(p); err != nil {
		return err
	}
	var buf [32768]uint16
	size := uint32(len(buf))
	ok, _, e := kernel.NewProc("QueryFullProcessImageNameW").Call(uintptr(p), 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)))
	if ok == 0 {
		return e
	}
	path, err := executable()
	if err != nil {
		return err
	}
	self, err := os.Stat(path)
	if err != nil {
		return err
	}
	parent, err := os.Stat(syscall.UTF16ToString(buf[:size]))
	if err != nil || !os.SameFile(self, parent) {
		return errors.New("恢复进程的启动来源不匹配")
	}
	return nil
}
