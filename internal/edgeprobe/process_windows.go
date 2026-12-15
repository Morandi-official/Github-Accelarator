package edgeprobe

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

// A private, unnamed Windows job is attached as part of CreateProcessW.
// No child can start outside its lifetime or keep the job handle open.
func newJob() syscall.Handle {
	h, _, _ := kernel.NewProc("CreateJobObjectW").Call(0, 0)
	if h == 0 {
		return 0
	}
	const extendedLimits = 9 // JobObjectExtendedLimitInformation
	const killOnClose = 0x2000
	// JOBOBJECT_EXTENDED_LIMIT_INFORMATION has a 16-byte prefix before
	// LimitFlags, then pointer-size-dependent fields that we leave zero.
	var limits [36]uint32
	limits[4] = killOnClose
	size := unsafe.Sizeof(limits)
	if unsafe.Sizeof(uintptr(0)) == 4 {
		size = 112
	}
	ok, _, _ := kernel.NewProc("SetInformationJobObject").Call(h, extendedLimits, uintptr(unsafe.Pointer(&limits)), size)
	if ok == 0 {
		syscall.CloseHandle(syscall.Handle(h))
		return 0
	}
	return syscall.Handle(h)
}

type startupInfoEx struct {
	syscall.StartupInfo
	attributes uintptr
}

// These are the only environment variables Edge receives. In particular,
// do not forward CI credentials, proxy URLs, logging or debugging options.
func environment(system, dir string) []uint16 {
	root := filepath.Dir(system)
	items := []string{"APPDATA=" + dir, "LOCALAPPDATA=" + dir, "SystemRoot=" + root, "TEMP=" + dir, "TMP=" + dir, "USERPROFILE=" + dir, "WINDIR=" + root}
	return utf16.Encode([]rune(strings.Join(items, "\x00") + "\x00\x00"))
}

func start(ctx context.Context, job syscall.Handle, out *os.File, system, exe, dir string) syscall.Handle {
	profile := filepath.Join(dir, "profile")
	if os.Mkdir(profile, 0700) != nil {
		return 0
	}
	argv := append([]string{exe}, arguments(profile)...)
	for i := range argv {
		argv[i] = syscall.EscapeArg(argv[i])
	}
	line, err := syscall.UTF16PtrFromString(strings.Join(argv, " "))
	if err != nil {
		return 0
	}
	app, err := syscall.UTF16PtrFromString(exe)
	if err != nil {
		return 0
	}
	cwd, err := syscall.UTF16PtrFromString(filepath.Dir(exe))
	if err != nil {
		return 0
	}

	// Explicitly inherit just stdin=NUL, stdout=pipe and stderr=NUL.
	null, err := os.OpenFile(os.DevNull, os.O_RDWR, 0)
	if err != nil {
		return 0
	}
	defer null.Close()
	proc, err := syscall.GetCurrentProcess()
	if err != nil {
		return 0
	}
	var handles [3]syscall.Handle
	for i, file := range []*os.File{null, out, null} {
		if syscall.DuplicateHandle(proc, syscall.Handle(file.Fd()), proc, &handles[i], 0, true, syscall.DUPLICATE_SAME_ACCESS) != nil {
			return 0
		}
		defer syscall.CloseHandle(handles[i])
	}
	// Limit inheritance and bind the job atomically, before any browser
	// code runs. If either attribute is unsupported, do not launch Edge.
	init := kernel.NewProc("InitializeProcThreadAttributeList")
	var size uintptr
	init.Call(0, 2, 0, uintptr(unsafe.Pointer(&size)))
	if size == 0 {
		return 0
	}
	list, _, _ := kernel.NewProc("LocalAlloc").Call(0, size)
	if list == 0 {
		return 0
	}
	defer syscall.LocalFree(syscall.Handle(list))
	ok, _, _ := init.Call(list, 2, 0, uintptr(unsafe.Pointer(&size)))
	if ok == 0 {
		return 0
	}
	defer kernel.NewProc("DeleteProcThreadAttributeList").Call(list)
	update := kernel.NewProc("UpdateProcThreadAttribute")
	const handleList = 0x20002 // PROC_THREAD_ATTRIBUTE_HANDLE_LIST
	const jobList = 0x2000d    // PROC_THREAD_ATTRIBUTE_JOB_LIST
	ok, _, _ = update.Call(list, 0, handleList, uintptr(unsafe.Pointer(&handles[0])), unsafe.Sizeof(handles), 0, 0)
	if ok == 0 {
		return 0
	}
	ok, _, _ = update.Call(list, 0, jobList, uintptr(unsafe.Pointer(&job)), unsafe.Sizeof(job), 0, 0)
	if ok == 0 {
		return 0
	}

	var si startupInfoEx
	si.Cb = uint32(unsafe.Sizeof(si))
	si.Flags = syscall.STARTF_USESTDHANDLES | syscall.STARTF_USESHOWWINDOW
	si.ShowWindow = syscall.SW_HIDE
	si.StdInput, si.StdOutput, si.StdErr = handles[0], handles[1], handles[2]
	si.attributes = list
	const flags = syscall.CREATE_UNICODE_ENVIRONMENT | 0x00080000 | 0x08000000 // EXTENDED_STARTUPINFO_PRESENT | CREATE_NO_WINDOW
	env := environment(system, dir)
	var pi syscall.ProcessInformation
	if ctx.Err() != nil {
		return 0
	}
	err = syscall.CreateProcess(app, line, nil, nil, true, flags, &env[0], cwd, &si.StartupInfo, &pi)
	runtime.KeepAlive(&job)
	runtime.KeepAlive(&handles)
	if err != nil {
		return 0
	}
	syscall.CloseHandle(pi.Thread)
	return pi.Process
}

func run(ctx context.Context, system, exe, dir string) string {
	reader, writer, err := os.Pipe()
	if err != nil {
		return unknown
	}
	defer reader.Close()
	job := newJob()
	if job == 0 {
		writer.Close()
		return unknown
	}
	process := start(ctx, job, writer, system, exe, dir)
	writer.Close()
	defer func() {
		// This job owns only processes launched with our fresh profile.
		syscall.CloseHandle(job)
		if process != 0 {
			syscall.WaitForSingleObject(process, 750)
			syscall.CloseHandle(process)
		}
	}()
	if process == 0 {
		if ctx.Err() != nil {
			return cancelled
		}
		return unknown
	}
	done := make(chan string, 1)
	go func() { done <- result(reader) }()
	return waitResult(ctx, done)
}
