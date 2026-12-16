// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"bytes"
	"context"
	"errors"
	"io"
	"strings"
	"testing"
)

func TestLogsCommand(t *testing.T) {
	for _, tc := range []struct {
		args []string
		n    int
	}{
		{nil, 200}, {[]string{"--tail", "200"}, 200}, {[]string{"--tail=1"}, 1}, {[]string{"-tail", "1000"}, 1000},
	} {
		var b bytes.Buffer
		err := logsCommand(context.Background(), tc.args, &b, func(_ context.Context, n int) ([]string, error) {
			if n != tc.n {
				t.Error("wrong tail size", n)
			}
			return []string{"first", "last"}, nil
		})
		if err != nil || b.String() != "first\nlast\n" {
			t.Fatal(err, b.String())
		}
	}
	if err := logsCommand(context.Background(), []string{"--help"}, io.Discard, nil); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := logsCommand(ctx, nil, io.Discard, nil); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestLogsRejectsPathsAndInvalidLimits(t *testing.T) {
	for _, args := range [][]string{
		{"private-path"}, {"--file", "private-path"}, {"--tail=private-path"}, {"--tail", "200", "private-path"},
		{"--tail=3", "private-path"}, {"--tail", "-1"}, {"--tail", "0"}, {"--tail", "1001"}, {"--tail"}, {"--tail=9999999999999999999999"},
	} {
		if err := logsCommand(context.Background(), args, io.Discard, nil); err == nil || strings.Contains(err.Error(), "private-path") {
			t.Fatalf("accepted invalid arguments %v, %v", args, err)
		}
	}
}
