// SPDX-License-Identifier: GPL-3.0-only
// Independent Go implementation of the CSV workflow documented by
// Leizhenpeng/warp-endpoint-optimizer. No downloaded code, sudo or system edits.
package rank

import (
	"encoding/csv"
	"errors"
	"io"
	"math"
	"net/netip"
	"strconv"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// Warp reads endpoint, loss (percent), delay (milliseconds) in result.csv.
// Only numeric addresses are accepted, even for output to a terminal.
func Warp(input io.Reader, family int) ([]Result, error) {
	if family != 0 && family != 4 && family != 6 {
		return nil, errors.New("地址族应为 0、4 或 6")
	}
	limit := &io.LimitedReader{R: input, N: 8 << 20}
	reader := csv.NewReader(limit)
	reader.FieldsPerRecord = -1
	var rows []Result
	for {
		fields, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, err
		}
		if len(fields) < 3 {
			continue
		}
		endpoint, err := netip.ParseAddrPort(strings.TrimSpace(strings.TrimPrefix(fields[0], "\ufeff")))
		if err != nil || !resolve.Public(endpoint.Addr()) || endpoint.Addr().Is4In6() {
			continue
		}
		if family == 4 && !endpoint.Addr().Is4() || family == 6 && !endpoint.Addr().Is6() {
			continue
		}
		loss, e1 := strconv.ParseFloat(trimUnit(fields[1], "%"), 64)
		ms, e2 := strconv.ParseFloat(trimUnit(fields[2], "ms"), 64)
		if e1 != nil || e2 != nil || math.IsNaN(ms) || ms < 0 || ms > 60000 {
			continue
		}
		rows = append(rows, Result{endpoint, loss / 100, time.Duration(ms * float64(time.Millisecond))})
	}
	if limit.N == 0 {
		return nil, errors.New("CSV 文件过大，请使用小于 8 MiB 的文件")
	}
	best := Top(rows)
	if len(best) == 0 {
		return nil, errors.New("没有可用端点，请检查 CSV 的地址、丢包率和延迟列")
	}
	return best, nil
}

func trimUnit(s, unit string) string {
	return strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(strings.ToLower(s)), unit))
}
