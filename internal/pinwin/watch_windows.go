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

// Ordinary limits desktop actions such as downloads to a non-elevated,
// medium-integrity process.
func Ordinary() bool {
	admin, err := elevated()
	return err == nil && !admin && mediumToken()
}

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

// Watch always requests cleanup on exit.
func Watch(ctx context.Context) (stop func() error, lost <-chan struct{}, err error) {
	return restoreOnly(WatchChoice(ctx))
}

// WatchChoice is called while holding Acquire's lock. Call stop(true) only
// after an explicit keep request and a successful final write of freshly
// verified public addresses. All writers must have stopped. Release the lock
// last. The child cannot accept paths, hostnames, or addresses.
func WatchChoice(ctx context.Context) (stop func(bool) error, lost <-chan struct{}, err error) {
	path, err := executable()
	if err != nil {
		return nil, nil, err
	}
	return startWatchChoice(ctx, exec.Command(path, "pin-guard"))
}

func restoreOnly(stop func(bool) error, lost <-chan struct{}, err error) (func() error, <-chan struct{}, error) {
	if err != nil {
		return nil, nil, err
	}
	return func() error { return stop(false) }, lost, nil
}

func startWatch(ctx context.Context, cmd *exec.Cmd) (func() error, <-chan struct{}, error) {
	return restoreOnly(startWatchChoice(ctx, cmd))
}

const keepPublic byte = 'K'

func startWatchChoice(ctx context.Context, cmd *exec.Cmd) (func(bool) error, <-chan struct{}, error) {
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
	finish := func(keep bool) error {
		stopping.Store(true)
		var writeErr error
		if keep {
			if _, err := heartbeat.Write([]byte{keepPublic}); err != nil {
				writeErr = fmt.Errorf("发送保留公网 IP 请求失败 %w", err)
			}
		}
		heartbeat.Close()
		select {
		case <-done:
			if result != nil {
				return errors.Join(writeErr, fmt.Errorf("恢复进程异常退出，请检查 hosts 并尝试 ga.exe restore %w", result))
			}
			return writeErr
		case <-time.After(12 * time.Second):
			return errors.New("恢复进程仍未退出，请检查 hosts 并稍后运行 ga.exe restore")
		}
	}
	var once sync.Once
	var stopErr error
	stop := func(keep bool) error {
		once.Do(func() { stopErr = finish(keep) })
		return stopErr
	}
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
	return guardChoice(lockName, func() error {
		_, err := hostfile.Apply(nil)
		return err
	}, hostfile.VerifyPublic)
}

func guard(name string, cleanup func() error) error {
	return guardChoice(name, cleanup, nil)
}

func guardChoice(name string, cleanup, verify func() error) error {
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
	return finishGuard(os.Stdin, cleanup, verify)
}

// A crash closes the pipe without a command. Any malformed signal or
// failed final check also restores. Accept only a single K followed by EOF.
func finishGuard(control io.Reader, cleanup, verify func() error) error {
	var b [2]byte
	n, err := io.ReadFull(control, b[:])
	switch {
	case n == 0 && err == io.EOF:
		return cleanup()
	case n == 1 && err == io.ErrUnexpectedEOF && b[0] == keepPublic && verify != nil:
		if err := verify(); err != nil {
			return errors.Join(err, cleanup())
		}
		return nil
	default:
		return errors.Join(errors.New("恢复进程控制管道异常"), cleanup())
	}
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
