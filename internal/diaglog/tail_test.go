// SPDX-License-Identifier: GPL-3.0-only
package diaglog

import (
	"context"
	"errors"
	"fmt"
	"os"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestTailOrdersRotatingSlotsAndRedactsReadOnly(t *testing.T) {
	f := testFiles(t)
	now := time.Now().UTC().Truncate(time.Millisecond)
	line := func(d time.Duration, s string) string { return now.Add(d).Format(stamp) + " " + s }
	raw := map[int]string{
		0:      line(-3*time.Second, "github.com TCP=80") + "\r\n" + line(-time.Second, "https://example.invalid/secret") + "\r\n",
		1:      line(-retention, "stale") + "\r\n" + line(time.Minute, "future") + "\r\n" + line(-2*time.Second, "10.1.2.3") + "\r\n",
		8:      "malformed\n" + line(-2*time.Hour, "earlier") + "\n" + line(0, "事件 1") + "\r\n" + line(0, "事件 2") + "\r\n" + line(0, "incomplete"),
		status: line(0, "snapshot is not an event") + "\r\n",
	}
	for i, data := range raw {
		if err := f.write(i, 0, []byte(data)); err != nil {
			t.Fatal(err)
		}
	}
	want := []string{line(-3*time.Second, "github.com TCP=80"), line(-2*time.Second, redacted), line(-time.Second, redacted), line(0, "事件 1"), line(0, "事件 2")}
	if got, err := f.tail(context.Background(), len(want), now); err != nil || !slices.Equal(got, want) {
		t.Fatal(got, err)
	}
	for i, data := range raw {
		if got, err := f.read(i); err != nil || string(got) != data {
			t.Fatal("read modified file", i, err)
		}
	}
}

func TestTailPersistsAfterNormalExit(t *testing.T) {
	f := testFiles(t)
	r, err := start(f)
	if err != nil {
		t.Fatal(err)
	}
	r.Event("github.com 接力成功")
	r.Close()
	// Reopen as a read-only client after the desktop process has stopped.
	reader := &files{}
	defer reader.close()
	for i := range segments {
		reader.slots[i], err = os.Open(f.slots[i].Name())
		if err != nil {
			t.Fatal(err)
		}
	}
	got, err := reader.tail(context.Background(), 200, time.Now().UTC())
	if err != nil || len(got) != 1 || !strings.HasSuffix(got[0], " github.com 接力成功") {
		t.Fatal(got, err)
	}
}

func TestTailBoundsAndTies(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := ReadTail(ctx, 5); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	for _, n := range []int{0, -1, MaxTail + 1} {
		if _, err := ReadTail(ctx, n); err == nil || errors.Is(err, context.Canceled) {
			t.Fatal("tail limit ignored")
		}
	}
	now := time.Now().UTC().Truncate(time.Millisecond)
	f := testFiles(t)
	var data strings.Builder
	for i := range 3900 {
		fmt.Fprintf(&data, "%s id=%d\r\n", now.Format(stamp), i)
	}
	if err := f.write(2, 0, []byte(data.String())); err != nil {
		t.Fatal(err)
	}
	got, err := f.tail(context.Background(), 200, now)
	if err != nil || len(got) != 200 || !strings.HasSuffix(got[0], " id=3700") || !strings.HasSuffix(got[199], " id=3899") {
		t.Fatal("tail boundary or tie broken", len(got), err)
	}
	if err := f.slots[3].Truncate(segmentSize + 1); err != nil {
		t.Fatal(err)
	}
	if got, err := f.tail(context.Background(), 2, now); !errors.Is(err, errEvents) || len(got) > 0 {
		t.Fatal("oversized segment accepted", got, err)
	}
}
