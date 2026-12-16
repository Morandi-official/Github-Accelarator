// SPDX-License-Identifier: GPL-3.0-only
package diaglog

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"slices"
	"time"
)

const MaxTail = 1000

var errEvents = errors.New("无法读取当前 Windows 用户的本机日志，请确认已运行过桌面版并启用了日志")

// ReadTail reads only the fixed, ACL-checked event slots for this account.
// It never starts a writer or opens the live snapshot, so it also works
// after a normal shutdown.
func ReadTail(ctx context.Context, n int) ([]string, error) {
	if n < 1 || n > MaxTail {
		return nil, fmt.Errorf("日志条数范围为 1–%d", MaxTail)
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	f, err := openFiles(readEvents)
	if err != nil {
		return nil, errEvents
	}
	defer f.close()
	return f.tail(ctx, n, time.Now().UTC())
}

func (f *files) tail(ctx context.Context, n int, now time.Time) ([]string, error) {
	// Rotation reuses the oldest slot. Never infer recency from its name,
	// mtime or a single event. Keep at most one bounded batch plus n rows.
	rows := make([][]byte, 0, n+1024)
	trim := func() {
		slices.SortStableFunc(rows, func(a, b []byte) int {
			return bytes.Compare(a[:len(stamp)], b[:len(stamp)])
		})
		if len(rows) > n {
			rows = slices.Delete(rows, 0, len(rows)-n)
		}
	}
	for i := range segments {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		data, err := f.read(i)
		if err != nil {
			return nil, errEvents
		}
		visitEvents(data, now, func(_ time.Time, line []byte) {
			rows = append(rows, line)
			if len(rows) == cap(rows) {
				trim()
			}
		})
	}
	trim()
	result := make([]string, 0, len(rows))
	for _, line := range rows {
		// Even previously recorded lines must pass today's redaction policy.
		body := bytes.TrimSuffix(line[len(stamp)+1:], []byte{'\r'})
		result = append(result, string(line[:len(stamp)+1])+safeLine(string(body)))
	}
	return result, ctx.Err()
}
