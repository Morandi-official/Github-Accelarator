// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"strconv"
	"strings"

	"github.com/Morandi-official/Github-Accelarator/internal/diaglog"
)

func runLogs(ctx context.Context, args []string) error {
	return logsCommand(ctx, args, os.Stdout, diaglog.ReadTail)
}

func logsCommand(ctx context.Context, args []string, out io.Writer, read func(context.Context, int) ([]string, error)) error {
	const defaultTail = 200
	usage := fmt.Sprintf("ga logs [--tail N]    只读当前 Windows 用户最近 24 小时的脱敏事件（UTC，默认 %d 条，范围 1–%d）", defaultTail, diaglog.MaxTail)
	n := defaultTail
	if len(args) > 0 {
		flag, value, inline := strings.Cut(args[0], "=")
		if len(args) == 1 && (args[0] == "-h" || args[0] == "--help") {
			_, err := fmt.Fprintln(out, usage)
			return err
		}
		if (flag != "--tail" && flag != "-tail") || (inline && len(args) != 1) || (!inline && len(args) != 2) {
			return errors.New(usage)
		}
		if !inline {
			value = args[1]
		}
		limit, err := strconv.ParseUint(value, 10, 32)
		if err != nil || limit < 1 || limit > diaglog.MaxTail {
			return errors.New(usage)
		}
		n = int(limit)
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	lines, err := read(ctx, n)
	if err != nil {
		return err
	}
	if len(lines) == 0 {
		_, err := fmt.Fprintln(out, "最近 24 小时没有可用事件。")
		return err
	}
	for _, line := range lines {
		if _, err := fmt.Fprintln(out, line); err != nil {
			return err
		}
	}
	return nil
}
