// SPDX-License-Identifier: GPL-3.0-only
package diaglog

import (
	"bytes"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
)

func testFiles(t *testing.T) *files {
	t.Helper()
	f := &files{}
	dir := t.TempDir()
	t.Cleanup(f.close)
	for i := range f.slots {
		file, err := os.CreateTemp(dir, "slot")
		if err != nil {
			t.Fatal(err)
		}
		f.slots[i] = file
	}
	return f
}

func TestSafeLines(t *testing.T) {
	for _, s := range []string{
		"https://github.com/owner/project", "github.com/owner/project", "secret=never", "Cookie: session=never",
		"Authorization: Basic never", "header BEARER never", "github_pat_never", "ghp_never", "api_key=never",
		"user@example.com", "file?sig=never", "name=never\r\nother", "x\x00y", "dir=Z:\\Users\\never",
		"S-1-5-21-1234", "SSID=Edu", "10.8.8.8:443", "192.168.1.10.", "[fe80::1]:443",
		"127.0.73.0", "127.0.73.31:443", "127.0.0.1", "[::1]:443",
		"00-11-22-33-44-55", "2026-10-01 \u202E", "ip 198.18.0.9", strings.Repeat("a", maxEvent+1),
	} {
		if safeLine(s) != redacted {
			t.Errorf("sensitive line accepted: %q", s[:min(60, len(s))])
		}
	}
	for _, host := range hostfile.AllHosts() {
		for _, s := range []string{
			host + "  hosts=" + hostfile.RelayAddr(host).String() + "  候选=17  接力路由=140.82.113.4,20.205.243.166  最近TLS=12:01:00  最近正文=暂无",
			"来源 " + host + " 2606:50c0:8000::154 系统 DNS、Google、内置",
			"12:01:00 正文 " + host + " 140.82.113.4 成功 TCP=21 TLS=40 TTFB=82 64KiB=62 总计=175 ms 字节=524288 速率=2859001 B/s",
		} {
			if got := safeLine(s); got != s {
				t.Fatalf("valid status redacted: %s", s)
			}
		}
	}
}

func TestSnapshotIntegrityAndThrottle(t *testing.T) {
	f := testFiles(t)
	r := &Recorder{files: f}
	now := time.Now().UTC().Truncate(time.Millisecond)
	put := func(at time.Time, text string) {
		r.pending.Store(&message{at, text})
		if err := r.flushSnapshot(at); err != nil {
			t.Fatal(err)
		}
	}
	read := func() []byte {
		raw, err := f.read(status)
		if err != nil {
			t.Fatal(err)
		}
		return raw
	}
	put(now, "github.com  hosts=127.0.0.73\nsecret=superPrivate\r\napi.github.com")
	first := read()
	if bytes.Contains(first, []byte("superPrivate")) {
		t.Fatal("secret on disk")
	}
	got, at, err := decode(first, now)
	if err != nil || !at.Equal(now) || got != "github.com  hosts=127.0.0.73\r\n"+redacted+"\r\napi.github.com" {
		t.Fatalf("snapshot %q %v %v", got, at, err)
	}
	put(now.Add(time.Second), "早期状态")
	if !bytes.Equal(first, read()) {
		t.Fatal("wrote before throttle expired")
	}
	put(now.Add(interval), "新状态")
	if got, _, err := decode(read(), now.Add(interval)); err != nil || got != "新状态" {
		t.Fatal("missing coalesced snapshot")
	}
	for _, badTime := range []time.Time{now.Add(-time.Second), now.Add(retention)} {
		if _, _, err := decode(first, badTime); err == nil {
			t.Fatal("stale or future snapshot")
		}
	}
	for _, raw := range [][]byte{nil, first[:len(first)-1], append(first, 'X'), make([]byte, segmentSize+1)} {
		if _, _, err := decode(raw, now); err == nil {
			t.Fatal("torn or oversized snapshot accepted")
		}
	}
	if err := r.flushSnapshot(now.Add(interval + retention)); err != nil || len(read()) > 0 {
		t.Fatal("expired snapshot not cleared")
	}
}

func TestEventRetentionAndStartupRepair(t *testing.T) {
	f := testFiles(t)
	r := &Recorder{files: f}
	now := time.Now().UTC().Truncate(time.Millisecond)
	line := func(at time.Time) string { return at.Format(stamp) + " 主站连接失败\r\n" }
	live := line(now.Add(-retention + time.Minute))
	data := line(now.Add(-retention)) + live + "malformed\n" + line(now.Add(time.Hour)) + line(now) + "partial"
	if err := f.write(3, 0, []byte(data)); err != nil {
		t.Fatal(err)
	}
	if err := r.clean(now, true); err != nil {
		t.Fatal(err)
	}
	check := func(want string) {
		b, err := f.read(3)
		if err != nil || string(b) != want || r.ring[3].size != len(want) {
			t.Fatalf("retention %q, want %q: %v", b, want, err)
		}
	}
	check(live + line(now))
	if r.active != 3 {
		t.Fatal("did not resume latest log")
	}
	if err := r.clean(now.Add(time.Minute), false); err != nil {
		t.Fatal(err)
	}
	check(line(now))
	if err := r.clean(now.Add(retention), false); err != nil {
		t.Fatal(err)
	}
	check("")
}

func TestRingReusesOldestAndEnforcesCombinedLimit(t *testing.T) {
	f := testFiles(t)
	r := &Recorder{files: f}
	now := time.Now().UTC()
	b := make([]byte, segmentSize)
	for i := 0; i < segments+2; i++ {
		at := now.Add(time.Duration(i) * time.Second)
		b[0] = byte(i)
		if err := r.append(segment{first: at, last: at}, b); err != nil {
			t.Fatal(err)
		}
	}
	if err := f.write(status, 0, b); err != nil {
		t.Fatal(err)
	}
	if err := f.write(status, segmentSize, []byte("!")); err == nil {
		t.Fatal("oversized snapshot allowed")
	}
	var total int64
	for i, file := range f.slots {
		info, err := file.Stat()
		if err != nil {
			t.Fatal(err)
		}
		total += info.Size()
		first := make([]byte, 1)
		if _, err := file.ReadAt(first, 0); err != nil || i < status && first[0] < 2 {
			t.Fatal("oldest segment not reused")
		}
	}
	if total != 10<<20 {
		t.Fatalf("unexpected combined size %d", total)
	}
}

func TestAsyncCloseDrainsEventsAndInvalidatesSnapshot(t *testing.T) {
	f := testFiles(t)
	log, shot := f.slots[0].Name(), f.slots[status].Name()
	if err := f.write(status, 0, []byte("old")); err != nil {
		t.Fatal(err)
	}
	r, err := start(f)
	if err != nil {
		t.Fatal(err)
	}
	if raw, err := os.ReadFile(shot); err != nil || len(raw) != 0 {
		r.Close()
		t.Fatal("stale snapshot still visible")
	}
	r.Event("hosts github.com → " + hostfile.RelayIP)
	r.Event("https://example.test/private-token")
	r.Event(strings.Repeat("0", maxEvent+1))
	var wg sync.WaitGroup
	for range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for range 1000 {
				r.Event("接力路由已更新")
				r.Snapshot("运行中")
			}
		}()
	}
	wg.Wait()
	r.Close()
	r.Close()
	r.Snapshot("已停止")
	r.Event("已停止")
	data, err := os.ReadFile(log)
	if err != nil || !bytes.Contains(data, []byte("hosts github.com")) || bytes.Contains(data, []byte("private-token")) || !bytes.Contains(data, []byte("日志限流")) {
		t.Fatal("event flush, redaction or back pressure failed")
	}
	if raw, err := os.ReadFile(shot); err != nil || len(raw) != 0 {
		t.Fatal("live snapshot after close")
	}
}

func TestNilRecorder(t *testing.T) {
	var r *Recorder
	r.Event("test")
	r.Snapshot("test")
	r.Close()
}
