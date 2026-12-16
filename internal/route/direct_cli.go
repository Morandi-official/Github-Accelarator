// SPDX-License-Identifier: GPL-3.0-only
package route

import (
	"context"
	"errors"
	"fmt"
	"io"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

// CheckDirect checks the four CLI targets. The caller has already selected
// direct mode, possibly explicitly. Proxy and TUN checks stay on that route.
func CheckDirect(ctx context.Context, w io.Writer, doh bool) error {
	return runDirect(ctx, w, doh, false)
}

// ScanDirect checks the seven primary hosts. As before, do not run an
// automatic direct scan when the user is using a proxy or VPN.
func ScanDirect(ctx context.Context, w io.Writer) error {
	return runDirect(ctx, w, true, true)
}

func runDirect(parent context.Context, w io.Writer, doh, scan bool) error {
	initial := winproxy.DetectForPins()
	if scan && initial.Mode != "direct" {
		return fmt.Errorf("当前未使用直连，已跳过测速。%s", initial.Detail)
	}
	hosts := directNames[:4]
	if scan {
		hosts = directNames[:]
	}
	fmt.Fprintln(w, "只读直连检测 · 每个公网候选先验证 TLS，再独立请求正文。此处不经过本机接力，不代表浏览器实际线路。")
	fmt.Fprintln(w, "主站快测 TCP 2 秒、TLS 3 秒。仅连接或握手暂时失败时延时复测一次，TCP 和 TLS 各 4 秒。正文请求独立建连，响应头最多等待 5 秒。")
	fmt.Fprintln(w, "运行 ga diag 或 ga check --json 查看系统解析、接力状态与主站实测。以下耗时单位为 ms。")
	if !directIPv6() {
		fmt.Fprintln(w, "仅测试 IPv4，未确认同时具备公网 IPv6 源地址和默认路由。")
	}
	ctx, cancel := context.WithTimeout(parent, 90*time.Second)
	defer cancel()
	go func() {
		tick := time.NewTicker(time.Second)
		defer tick.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
				if winproxy.DetectForPins() != initial {
					cancel()
					return
				}
			}
		}
	}()
	rows := newDirectSurvey(doh).collect(ctx, hosts)
	if parent.Err() != nil {
		return parent.Err()
	}
	if ctx.Err() == context.Canceled || winproxy.DetectForPins() != initial {
		return errors.New("网络或代理已切换，已停止直连检测")
	}
	err := printDirect(w, rows, scan)
	if ctx.Err() != nil {
		return errors.New("直连检测已达时限，未检测项不计为失败")
	}
	return err
}

func directLabel(s string) string {
	switch s {
	case "":
		return "通过"
	case "连接超时":
		return "TCP 超时"
	case "连接失败":
		return "TCP 失败"
	case "握手超时":
		return "TLS 超时"
	case "握手失败":
		return "TLS 失败"
	}
	return s
}

func printDirect(w io.Writer, rows []DirectSample, scan bool) error {
	ok := map[string]bool{}
	last := ""
	for _, row := range rows {
		if row.Host != last {
			last = row.Host
			fmt.Fprintln(w, last)
		}
		if !row.IP.IsValid() {
			fmt.Fprintln(w, " ", row.ProbeStatus)
			continue
		}
		fmt.Fprintf(w, "  %s [%s]  快测 %s", row.IP, row.Source, directLabel(row.ProbeStatus))
		if row.ProbeStatus != "未检测" {
			fmt.Fprintf(w, " TCP=%d TLS=%d", row.ProbeTCPMS, row.ProbeTLSMS)
		}
		if retry := row.Recheck; retry != nil {
			fmt.Fprintf(w, " · 延时复测 %s TCP=%d TLS=%d", directLabel(retry.Status), retry.TCPMS, retry.TLSMS)
		}
		if !row.TLSVerified() || row.Status == "未测正文" || row.Status == "缺下载链接" || row.Status == "缺页面资源" || row.Status == "IPv6 路由变化" {
			fmt.Fprintln(w, " ·", row.Status)
			continue
		}
		label := directLabel(row.Status)
		if row.Status == "" {
			ok[row.Host] = true
			if row.Slow {
				label = "通过但慢"
			}
		}
		first, block := "未收到", "未满"
		if row.TTFBMS > 0 || row.Bytes > 0 {
			first = fmt.Sprint(row.TTFBMS)
		}
		if row.Bytes >= 64<<10 {
			block = fmt.Sprint(row.First64MS)
		}
		fmt.Fprintf(w, " · 正文 %s TCP=%d TLS=%d TTFB=%s 首64KiB=%s 总计=%d 字节=%d 速率=%d B/s\n",
			label, row.TCPMS, row.TLSMS, first, block, row.ElapsedMS, row.Bytes, row.BPS)
	}
	if scan {
		if !ok[directWeb] || !ok[directRelease] {
			return errors.New("仓库或 Release 未通过正文验证")
		}
	} else {
		for _, host := range directNames[:4] {
			if !ok[host] {
				return errors.New("部分域名没有通过正文验证的直连候选，请用 ga diag 核对实际路径")
			}
		}
	}
	return nil
}
