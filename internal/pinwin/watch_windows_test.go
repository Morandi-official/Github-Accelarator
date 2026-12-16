package pinwin

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

// All tests use a separate lock and a temporary marker instead of the
// system hosts file. No test calls runAs or the production cleanup routine.
func TestElevationBoundary(t *testing.T) {
	for _, arg := range []string{"", "pin -file x", "restore ", "pin-guard", "pin\x00"} {
		if launched, err := Elevate(arg); launched || err == nil {
			t.Fatalf("accepted %q", arg)
		}
	}
	if unsafe.Sizeof(uintptr(0)) == 8 && unsafe.Sizeof(executeInfo{}) != 112 {
		t.Fatal("SHELLEXECUTEINFOW layout")
	}
	if high, err := elevated(); err != nil {
		t.Fatal(err)
	} else if Ordinary() != (!high && mediumToken()) {
		t.Fatal("unexpected desktop integrity")
	}
	h, err := syscall.GetCurrentProcess()
	if err != nil {
		t.Fatal(err)
	}
	if err := sameAccount(h); err != nil {
		t.Fatal(err)
	}
	if _, err := executable(); err != nil {
		t.Fatal(err)
	}
}

func testName() string { return `Global\GA-Pinwin-Fixture-` + strconv.Itoa(os.Getpid()) }

func helper(role, name, file string) *exec.Cmd {
	path, err := executable()
	if err != nil {
		panic(err)
	}
	cmd := exec.Command(path, "-test.run=^TestPinwinFixture$")
	cmd.Env = append(os.Environ(), "GA_FIXTURE_ROLE="+role, "GA_FIXTURE_LOCK="+name, "GA_FIXTURE_FILE="+file)
	return cmd
}

func TestPinwinFixture(t *testing.T) {
	role := os.Getenv("GA_FIXTURE_ROLE")
	if role == "" {
		return
	}
	name, file := os.Getenv("GA_FIXTURE_LOCK"), os.Getenv("GA_FIXTURE_FILE")
	if role == "abrupt" {
		if _, err := acquire(name); err != nil {
			t.Fatal(err)
		}
		if _, _, err := startWatch(context.Background(), helper("guard", name, file)); err != nil {
			t.Fatal(err)
		}
		os.Exit(0) // no stop(), no defer, no closing the parent's own lock
	}
	restore := func() error {
		f, err := os.OpenFile(file, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil {
			return err
		}
		_, err = f.WriteString("restored")
		return errors.Join(err, f.Close())
	}
	var err error
	if role == "choice" || role == "reject" {
		err = guardChoice(name, restore, func() error {
			if role == "reject" {
				return errors.New("loopback mapping")
			}
			return nil
		})
	} else {
		err = guard(name, restore)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	os.Exit(0) // avoid the testing package writing to the acknowledgement pipe
}

func TestLostGuardAndMissingLock(t *testing.T) {
	ctx := context.Background()
	name := testName()
	file := filepath.Join(t.TempDir(), "marker")
	if stop, _, err := startWatch(ctx, helper("guard", name, file)); err == nil {
		stop()
		t.Fatal("accepted guard missing lock")
	}
	release, err := acquire(name)
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	cmd := helper("guard", name, file)
	stop, lost, err := startWatch(ctx, cmd)
	if err != nil {
		t.Fatal(err)
	}
	defer stop()
	if err := cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	select {
	case <-lost:
	case <-time.After(5 * time.Second):
		t.Fatal("guard loss not reported")
	}
	if err := stop(); err == nil {
		t.Fatal("guard failure swallowed")
	}
}

func TestGuardKeepsLockAndCleansUp(t *testing.T) {
	ctx := context.Background()
	name := testName()
	file := filepath.Join(t.TempDir(), "marker")
	release, err := acquire(name)
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	stop, lost, err := startWatch(ctx, helper("guard", name, file))
	if err != nil {
		t.Fatal(err)
	}
	defer stop()
	release() // guard alone must exclude a competing restore until completion
	if extra, err := acquire(name); err == nil {
		extra()
		t.Fatal("duplicate lock")
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Fatal("guard cleaned prematurely")
	}
	if err := stop(); err != nil {
		t.Fatal(err)
	}
	if err := stop(); err != nil {
		t.Fatal("second stop:", err)
	}
	select {
	case <-lost:
		t.Fatal("normal stop reported as unexpected failure")
	default:
	}
	checkRestored(t, file, name)
}

func TestAbruptParentExitRestores(t *testing.T) {
	file := filepath.Join(t.TempDir(), "marker")
	name := testName()
	if b, err := helper("abrupt", name, file).CombinedOutput(); err != nil {
		t.Fatalf("writer failed: %v %s", err, b)
	}
	checkRestored(t, file, name)
}

func checkRestored(t *testing.T, file, name string) {
	t.Helper()
	for deadline := time.Now().Add(8 * time.Second); time.Now().Before(deadline); time.Sleep(50 * time.Millisecond) {
		if b, err := os.ReadFile(file); err == nil && string(b) == "restored" {
			if release, err := acquire(name); err == nil {
				release()
				return
			}
		}
	}
	t.Fatal("temporary marker not restored or lock still held")
}

func TestCanceledWatch(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, _, err := Watch(ctx); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	if _, _, err := WatchChoice(ctx); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestWatchChoice(t *testing.T) {
	for _, test := range []struct {
		role string
		keep bool
	}{
		{"choice", true},
		{"choice", false},
		{"reject", true},
	} {
		t.Run(test.role+"-"+strconv.FormatBool(test.keep), func(t *testing.T) {
			name := testName()
			file := filepath.Join(t.TempDir(), "marker")
			release, err := acquire(name)
			if err != nil {
				t.Fatal(err)
			}
			defer release()
			stop, lost, err := startWatchChoice(context.Background(), helper(test.role, name, file))
			if err != nil {
				t.Fatal(err)
			}
			err = stop(test.keep)
			if (err != nil) != (test.role == "reject") {
				t.Fatalf("unexpected stop result %v", err)
			}
			if stop(!test.keep) != err {
				t.Fatal("repeated stop changed the first decision")
			}
			select {
			case <-lost:
				t.Fatal("intentional stop reported as lost guard")
			default:
			}
			release()
			if test.keep && test.role == "choice" {
				if _, err := os.Stat(file); !os.IsNotExist(err) {
					t.Fatal("explicit public selection was restored", err)
				}
			} else {
				checkRestored(t, file, name)
			}
		})
	}
}

func TestGuardChoiceRequiresExactSignal(t *testing.T) {
	for _, data := range []string{"", "K", "KK", "K\n", "k", "\x00", "junk", "Khttps://github.com"} {
		restores, checks := 0, 0
		err := finishGuard(strings.NewReader(data),
			func() error { restores++; return nil },
			func() error { checks++; return nil })
		if data == "K" {
			if err != nil || checks != 1 || restores != 0 {
				t.Fatal("explicit intent ignored", err)
			}
		} else if checks != 0 || restores != 1 || (err == nil) != (data == "") {
			t.Fatalf("expected cleanup for %q, got %v", data, err)
		}
	}
	restores := 0
	err := finishGuard(strings.NewReader("K"), func() error { restores++; return nil }, nil)
	if err == nil || restores != 1 {
		t.Fatal("kept without a public-IP check")
	}
}
