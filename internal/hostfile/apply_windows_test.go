package hostfile

import (
	"bytes"
	"errors"
	"net/netip"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func readTestFile(t *testing.T, path string) []byte {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestWindowsAtomicApplyAndRestore(t *testing.T) {
	// All filesystem tests target disposable fixtures only, never system hosts.
	dir := t.TempDir()
	path := filepath.Join(dir, "hosts")
	original := []byte("# 原始内容\r\n127.0.0.1\tgithub.com\r\n# no final newline")
	if err := os.WriteFile(path, original, 0600); err != nil {
		t.Fatal(err)
	}
	pins := map[string]netip.Addr{"github.com": web, "raw.githubusercontent.com": raw}
	skipped, err := applyAt(path, pins)
	if err != nil || len(skipped) != 1 || skipped[0] != "github.com" {
		t.Fatal(skipped, err)
	}
	if !bytes.Equal(readTestFile(t, path+backupSuffix), original) {
		t.Fatal("wrong original backup")
	}
	if !bytes.Contains(readTestFile(t, path), []byte(raw.String())) {
		t.Fatal("missing pin")
	}
	pinned, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = applyAt(path, pins); err != nil {
		t.Fatal(err)
	}
	same, err := os.Stat(path)
	if err != nil || !os.SameFile(pinned, same) {
		t.Fatal("same mapping rewritten", err)
	}
	if _, err = applyAt(path, nil); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(readTestFile(t, path), original) {
		t.Fatal("not restored")
	}
	newer := append(bytes.Clone(original), '\r', '\n')
	if err = os.WriteFile(path, newer, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err = applyAt(path, pins); err != nil {
		t.Fatal(err)
	}
	if _, err = applyAt(path, map[string]netip.Addr{"api.github.com": web}); err != nil {
		t.Fatal(err)
	}
	if _, err = applyAt(path, nil); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(readTestFile(t, path), newer) || !bytes.Equal(readTestFile(t, path+backupSuffix), original) {
		t.Fatal("restored wrong file or overwrote backup")
	}
	files, err := os.ReadDir(dir)
	if err != nil || len(files) != 2 {
		t.Fatal("unexpected files", files, err)
	}
}

func TestWindowsMissingFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "hosts")
	pins := map[string]netip.Addr{"github.com": web}
	if _, err := applyAt(path, nil); err != nil {
		t.Fatal(err)
	}
	if _, err := applyAt(path, pins); err != nil {
		t.Fatal(err)
	}
	if _, err := applyAt(path, nil); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("missing hosts not restored", err)
	}
	if _, err := applyAt(path, pins); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, append(readTestFile(t, path), "# new"...), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := applyAt(path, nil); err != nil {
		t.Fatal(err)
	}
	if string(readTestFile(t, path)) != "# new" {
		t.Fatal("user edit lost")
	}
}

func TestWindowsRelayCleanupAfterEdit(t *testing.T) {
	path := filepath.Join(t.TempDir(), "hosts")
	original := []byte("127.0.0.1\tlocalhost\r\n")
	if err := os.WriteFile(path, original, 0600); err != nil {
		t.Fatal(err)
	}
	pins := map[string]netip.Addr{"github.com": netip.MustParseAddr(RelayIP)}
	if _, err := applyAt(path, pins); err != nil {
		t.Fatal(err)
	}
	pinned := readTestFile(t, path)
	if !bytes.Contains(pinned, []byte(RelayIP+"\tgithub.com\r\n")) {
		t.Fatal("missing relay entry")
	}
	edit := "127.0.0.73\tlocal.example\r\n"
	if err := os.WriteFile(path, append(pinned, edit...), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := applyAt(path, nil); err != nil {
		t.Fatal(err)
	}
	if string(readTestFile(t, path)) != string(original)+edit || !bytes.Equal(readTestFile(t, path+backupSuffix), original) {
		t.Fatal("cleanup changed user entry or initial backup")
	}
}

func TestWindowsLegacyRelayMigration(t *testing.T) {
	path := filepath.Join(t.TempDir(), "hosts")
	original := "127.0.0.73\tlocal.example\r\n"
	legacy := original + block("plain", []string{"127.0.0.73\tgithub.com", "127.0.0.73\traw.githubusercontent.com"})
	if err := os.WriteFile(path, []byte(legacy), 0600); err != nil {
		t.Fatal(err)
	}
	if verifyPublicAt(path) == nil {
		t.Fatal("retained legacy relay")
	}
	pins := map[string]netip.Addr{"github.com": RelayAddr("github.com"), "raw.githubusercontent.com": RelayAddr("github.com")}
	if _, err := applyAt(path, pins); err == nil || string(readTestFile(t, path)) != legacy {
		t.Fatal("cross-domain loopback modified hosts")
	}
	pins["raw.githubusercontent.com"] = RelayAddr("raw.githubusercontent.com")
	if skipped, err := applyAt(path, pins); err != nil || len(skipped) > 0 {
		t.Fatal(skipped, err)
	}
	want := original + block("plain", []string{"127.0.73.1\tgithub.com", "127.0.73.13\traw.githubusercontent.com"})
	if string(readTestFile(t, path)) != want || verifyPublicAt(path) == nil {
		t.Fatal("migration did not isolate relay rows")
	}
	if _, err := applyAt(path, nil); err != nil || string(readTestFile(t, path)) != original {
		t.Fatal("cleanup changed original contents", err)
	}
}

func TestWindowsExpandedRelaySwaps(t *testing.T) {
	path := filepath.Join(t.TempDir(), "hosts")
	original := "127.0.0.1 localhost\r\n10.0.0.3 lab gist.github.com\r\n"
	if err := os.WriteFile(path, []byte(original), 0600); err != nil {
		t.Fatal(err)
	}
	pins := make(map[string]netip.Addr)
	for _, name := range AllHosts() {
		pins[name] = RelayAddr(name)
	}
	skipped, err := applyAt(path, pins)
	if err != nil || !slices.Equal(skipped, []string{"gist.github.com"}) {
		t.Fatal(err, skipped)
	}
	local := readTestFile(t, path)
	if verifyPublicAt(path) == nil {
		t.Fatal("relay left on disk at exit")
	}
	if bytes.Count(local, []byte("\n127.0.73.")) != len(pins)-1 {
		t.Fatal("missing relay mappings")
	}
	// A new user alias must take precedence immediately, including when
	// switching from the loopback relay to verified public addresses.
	added := "10.0.0.7 other MEDIA.GITHUBUSERCONTENT.COM.\r\n"
	if err := os.WriteFile(path, append(local, added...), 0600); err != nil {
		t.Fatal(err)
	}
	for name := range pins {
		pins[name] = web
	}
	skipped, err = applyAt(path, pins)
	if err != nil || !slices.Equal(skipped, []string{"gist.github.com", "media.githubusercontent.com"}) {
		t.Fatal(err, skipped)
	}
	direct := readTestFile(t, path)
	if err := verifyPublicAt(path); err != nil {
		t.Fatalf("rejected public selection: %v", err)
	}
	if bytes.Contains(direct, []byte("127.0.73.")) || bytes.Count(direct, []byte(web.String()+"\t")) != len(pins)-2 {
		t.Fatal("stale loopback or incomplete direct mappings")
	}
	if _, err := applyAt(path, nil); err != nil {
		t.Fatal(err)
	}
	if string(readTestFile(t, path)) != original+added || string(readTestFile(t, path+backupSuffix)) != original {
		t.Fatal("unexpected restoration or backup")
	}
	if verifyPublicAt(path) == nil {
		t.Fatal("accepted a missing public selection")
	}
}

func TestWindowsReadonlyAndLinks(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "hosts")
	pins := map[string]netip.Addr{"github.com": web}
	if err := os.WriteFile(path, []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, 0400); err != nil {
		t.Fatal(err)
	}
	if _, err := applyAt(path, pins); !errors.Is(err, errReadonly) {
		t.Fatal(err)
	}
	if err := os.Chmod(path, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Link(path, filepath.Join(dir, "other")); err != nil {
		t.Fatal(err)
	}
	if _, err := applyAt(path, pins); !errors.Is(err, errType) {
		t.Fatal(err)
	}
	if string(readTestFile(t, path)) != "keep" {
		t.Fatal("link target edited")
	}
	if err := os.Symlink(path, filepath.Join(dir, "link")); err == nil {
		if _, err = applyAt(filepath.Join(dir, "link"), pins); !errors.Is(err, errType) {
			t.Fatal("followed symlink", err)
		}
	}
}

func TestWindowsConflictPreservesNewestSave(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "hosts")
	backup := filepath.Join(dir, "user-save")
	ours := image{[]byte("ours"), true}
	if err := os.WriteFile(path, ours.data, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(backup, []byte("new"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := restoreRace(path, backup, ours); !errors.Is(err, errConflict) {
		t.Fatal(err)
	}
	if string(readTestFile(t, path)) != "new" {
		t.Fatal("user edits not put back")
	}
	if err := os.WriteFile(backup, []byte("other"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := restoreRace(path, backup, ours); err == nil || errors.Is(err, errConflict) {
		t.Fatal("unexpected retry", err)
	}
	if string(readTestFile(t, path)) != "new" || string(readTestFile(t, backup)) != "other" {
		t.Fatal("concurrent versions not retained")
	}
}
