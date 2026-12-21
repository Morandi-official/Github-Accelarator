// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Morandi-official
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/fetchui"
	"github.com/Morandi-official/Github-Accelarator/internal/launch"
	"github.com/Morandi-official/Github-Accelarator/internal/panel"

	"github.com/Morandi-official/Github-Accelarator/internal/pinwin"
	"github.com/Morandi-official/Github-Accelarator/internal/rank"
	"github.com/Morandi-official/Github-Accelarator/internal/release"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/save"
	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

const app = "Github-Accelarator"

var version = "0.6.16"

func main() {
	if len(os.Args) == 2 && os.Args[1] == "pin-guard" {
		if pinwin.Guard() != nil {
			os.Exit(1)
		}
		return
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, os.Args[1:]); err != nil && !errors.Is(err, flag.ErrHelp) {
		if runtime.GOOS == "windows" && (len(os.Args) == 1 ||
			os.Args[1] == "download-window" || os.Args[1] == "pin" || os.Args[1] == "pin-edge" || os.Args[1] == "restore") {
			pinwin.ShowError(err)
		} else {
			var exit *exec.ExitError
			if errors.As(err, &exit) {
				os.Exit(exit.ExitCode())
			}
			fmt.Fprintln(os.Stderr, err)
		}
		os.Exit(1)
	}
}

func usage() {
	fmt.Printf("%s %s · Morandi-official\n", app, version)
	fmt.Println(`ga pin                        Windows 默认入口，逐连接优选 GitHub HTTPS 地址
ga pin -direct                只使用 GitHub 公网 IP，禁用本机接力
ga scan                       只读测速，不写入 hosts
ga restore                    Windows 清理本程序的锁定记录
ga open                       Windows 自动识别直连或 FlClash，打开独立浏览器
ga open -mode direct          手动选择直连优选
ga open -mode flclash         经本机 FlClash 的 HTTP 混合端口
ga open -mode warp            经已启用的 WARP SOCKS5 代理
ga serve                      仅启动本机服务和 PAC
ga git clone https://github.com/OWNER/REPO.git
ga download URL               下载公开 Release 附件，支持安全断点续传
ga download -j 4 -o FILE URL  指定并发数和输出文件
ga git -port 17891 pull       使用已启动的本机服务
ga check                      直连时分阶段测试候选，代理模式检查 TLS
ga diag [-json]               检查系统解析、接力和主站直连候选
ga diag --summary             10 秒内检查七个常用域名的当前路径
ga logs --tail 200            最近 200 条本地事件
ga check --json               同 ga diag -json
ga warp -csv result.csv       查看已有 WARP 测速结果的前十个端点
ga hosts                      查看优选和兼容模式的域名列表
ga version                    显示版本

用 ga 命令 -h 查看选项。仅支持 HTTPS，请将加速器选项放在 Git 子命令前。`)
}

func run(ctx context.Context, args []string) error {
	if len(args) == 0 {
		if runtime.GOOS == "windows" {
			args = []string{"pin"}
		} else {
			args = []string{"help"}
		}
	}
	cmd, args := args[0], args[1:]
	switch cmd {
	case "version", "--version", "-v":
		fmt.Printf("%s %s\n", app, version)
		return nil
	case "hosts":
		fmt.Println(strings.Join(tunnel.Hosts(), "\n"))
		return nil
	case "-h", "--help", "help":
		usage()
		return nil
	case "download-window":
		if len(args) != 0 {
			return errors.New("请从优选窗口点击「仓库与下载」")
		}
		return fetchui.Show(ctx)
	case "pin-edge":
		direct := len(args) == 2 && args[1] == "-direct"
		if len(args) == 0 || len(args[0]) != 32 || (len(args) != 1 && !direct) {
			return errors.New("请直接双击 ga.exe 启动优选")
		}
		return systemPin(ctx, "pin", args[0], direct)
	case "logs":
		return runLogs(ctx, args)
	case "diag":
		return runDiag(ctx, args)
	case "pin", "restore", "scan":
		if cmd == "pin" && len(args) == 1 && args[0] == "-direct" {
			return systemPin(ctx, cmd, "", true)
		}
		if len(args) != 0 {
			return fmt.Errorf("ga %s 不接受额外参数", cmd)
		}
		if cmd == "scan" {
			return route.ScanDirect(ctx, os.Stdout)
		}
		return systemPin(ctx, cmd, "", false)
	case "warp":
		return warp(args)
	case "serve", "open", "check", "git", "download", "transfer":
	default:
		usage()
		return errors.New("未知命令")
	}
	if cmd == "check" && len(args) == 1 && (args[0] == "-json" || args[0] == "--json") {
		return runDiag(ctx, args)
	}
	flags := flag.NewFlagSet(cmd, flag.ContinueOnError)
	defaultMode := "direct"
	if runtime.GOOS == "windows" {
		defaultMode = "auto"
	}
	mode := flags.String("mode", defaultMode, "auto（Windows 自动识别）、direct（直连优选）、flclash 或 warp")
	flPort := flags.Int("flclash-port", 7890, "FlClash HTTP 或混合端口")
	warpPort := flags.Int("warp-port", 40000, "WARP 本地 SOCKS5 端口")
	doh := flags.Bool("doh", true, "直连使用阿里和 Google 加密 DNS，失败时加查 DNSPod")
	var port int
	var browser string
	var parent bool
	var output string
	var workers int
	switch cmd {
	case "open":
		flags.StringVar(&browser, "browser", "", "Edge 或 Chrome 可执行文件路径")
		flags.IntVar(&port, "port", 17891, "本机监听端口")
	case "serve":
		flags.IntVar(&port, "port", 17891, "本机监听端口")
		flags.BoolVar(&parent, "parent-stdin", false, "标准输入结束时退出（供 Android 使用）")
	case "download":
		flags.StringVar(&output, "o", "", "目标文件路径，默认使用附件名，不覆盖已有文件")
		flags.IntVar(&workers, "j", 4, "并发连接数（1 至 6）")
	case "git":
		flags.IntVar(&port, "port", 0, "连接已运行的加速器端口，默认仅为本次 Git 启动临时服务")
	}
	if err := flags.Parse(args); err != nil {
		return err
	}
	if cmd == "download" && (workers < 1 || workers > 6 || flags.NArg() != 1) {
		return errors.New("用法 ga download [-j 1至6] [-o 文件名] 公开Release附件直链")
	}
	if cmd != "git" && cmd != "download" && flags.NArg() != 0 {
		return errors.New("命令参数过多，请查看 -h")
	}
	if cmd == "git" && flags.NArg() == 0 {
		return errors.New("请指定 git 子命令，例如 ga git pull")
	}
	upstream := 0
	switch *mode {
	case "direct", "auto":
	case "flclash":
		upstream = *flPort
	case "warp":
		upstream = *warpPort
	default:
		return errors.New("未知线路，请使用 auto、direct、flclash 或 warp")
	}
	if port < 0 || port > 65535 || ((*mode == "flclash" || *mode == "warp") && (upstream < 1 || upstream > 65535)) {
		return errors.New("端口无效")
	}
	if cmd == "git" && port > 0 {
		if flags.NFlag() > 1 {
			return errors.New("连接已有服务时由服务决定线路，只需指定 -port")
		}
		base, err := sharedGitProxy(port, flags.Args())
		if err != nil {
			return err
		}
		return launch.Git(ctx, base, tunnel.Hosts(), flags.Args())
	}
	if cmd == "download" || cmd == "transfer" {
		router := route.Manage(*mode, upstream, 0, *doh)
		defer router.Close()
		if cmd == "transfer" {
			return release.Stream(ctx, router, os.Stdin, os.Stdout)
		}
		name, err := release.Public(flags.Arg(0))
		if err != nil {
			return err
		}
		if output == "" {
			output = name
		}
		client := release.Client(router)
		defer client.CloseIdleConnections()
		return save.Download(ctx, client, flags.Arg(0), output, workers, os.Stderr)
	}
	if cmd == "check" {
		manager := route.Manage(*mode, upstream, 0, *doh)
		defer manager.Close()
		router, state := manager.Snapshot()
		if *mode == "auto" {
			fmt.Println(state.Mode, state.Detail)
		}
		if state.Mode == "direct" {
			return route.CheckDirect(ctx, os.Stdout, *doh)
		}
		fmt.Println("当前线路的 TLS 检测。用 ga diag 核对系统解析和本机接力。")
		bounded, cancel := context.WithTimeout(ctx, 29*time.Second)
		defer cancel()
		ok := true
		for _, res := range router.Check(bounded) {
			if res.Error != "" {
				fmt.Printf("× %-40s %d/%d  %s  %s\n", res.Host, res.Successes, res.Samples, res.Error, res.Detail)
				ok = false
				continue
			}
			label := "✓"
			if res.Successes < res.Planned {
				label = "△ 波动"
			}
			fmt.Printf("%s %-40s %d/%d  中位数 %d ms   %s  %s\n", label, res.Host, res.Successes, res.Samples, res.MS, res.Endpoint, res.Detail)
		}
		if !ok {
			return errors.New("部分域名未能建立可信 TLS 连接")
		}
		return nil
	}
	if upstream != 0 && port == upstream {
		return errors.New("监听端口与上游代理端口不能相同")
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:"+strconv.Itoa(port))
	if err != nil {
		return fmt.Errorf("无法监听本机端口 %d，请关闭重复实例或指定其他 -port。%w", port, err)
	}
	defer listener.Close()
	addr := listener.Addr().String()
	port = listener.Addr().(*net.TCPAddr).Port
	if port == upstream {
		return errors.New("端口冲突，请重试")
	}
	base := "http://" + addr
	router := route.Manage(*mode, upstream, port, *doh)
	defer router.Close()
	auto := *mode == "auto"
	status := panel.Status{App: app, Version: version, Auto: auto, Port: port, Hosts: tunnel.Hosts(), DoH: *doh}
	dial := router.Dial
	if cmd == "git" {
		dial = gitDial(router, operation(flags.Args()))
	} else if !parent {
		fetch, stopFetch := gitListener(router, fetching)
		defer stopFetch()
		push, stopPush := gitListener(router, pushing)
		defer stopPush()
		status.FetchPort, status.PushPort = fetch, push
	}
	proxy := tunnel.Handler(dial, addr)
	if auto && cmd == "open" {
		listener = tunnel.WithTLS(listener, router.Dial)
	}
	server := http.Server{Handler: panel.Handler(addr, status, router, proxy), ReadHeaderTimeout: 6 * time.Second, IdleTimeout: 45 * time.Second, MaxHeaderBytes: 16 << 10}
	defer server.Close()
	done := make(chan error, 1)
	go func() { done <- server.Serve(listener) }()
	if cmd == "git" {
		return launch.Git(ctx, base, tunnel.Hosts(), flags.Args())
	}
	fmt.Println("READY", addr)
	fmt.Printf("%s %s · %s\n本机面板 %s/\n保持此窗口运行，按 Ctrl+C 退出。\n", app, version, *mode, base)
	if cmd == "open" {
		var mapped []string
		if auto {
			mapped = tunnel.Hosts()
			stop := monitorRoute(ctx, router)
			defer stop()
		}
		if err := launch.Browser(base+"/proxy.pac", browser, base+"/", mapped...); err != nil {
			return fmt.Errorf("启动浏览器失败，%w", err)
		}
	}
	eof := make(chan struct{})
	if parent {
		go func() { io.Copy(io.Discard, os.Stdin); close(eof) }()
	}
	select {
	case <-ctx.Done():
		return nil
	case <-eof:
		return nil
	case err := <-done:
		return err
	}
}

// Keep auto detection active even if the browser throttles a background
// tab. New connections still recheck synchronously before sending data.
func monitorRoute(parent context.Context, m *route.Manager) func() {
	ctx, cancel := context.WithCancel(parent)
	done := make(chan struct{})
	last, state := m.Snapshot()
	fmt.Println("自动选路 ·", state.Detail)
	go func() {
		defer close(done)
		tick := time.NewTicker(2 * time.Second)
		defer tick.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
				current, s := m.Snapshot()
				if last != current {
					fmt.Println("线路已更新 ·", s.Detail)
					last = current
				}
			}
		}
	}()
	return func() { cancel(); <-done }
}

func warp(args []string) error {
	flags := flag.NewFlagSet("warp", flag.ContinueOnError)
	name := flags.String("csv", "result.csv", "已有的 WARP 端点测速结果")
	family := flags.Int("family", 0, "0 表示全部，4 或 6 表示 IP 版本")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if flags.NArg() != 0 {
		return errors.New("请使用 -csv 选取测速文件")
	}
	f, err := os.Open(*name)
	if err != nil {
		return err
	}
	defer f.Close()
	rows, err := rank.Warp(f, *family)
	if err != nil {
		return err
	}
	fmt.Println("按丢包率、平均延迟排序，仅供参考。没有修改 WARP 配置。")
	for i, row := range rows {
		fmt.Printf("%2d  %-46s %6.2f%%  %8.2f ms\n", i+1, row.Endpoint, row.Loss*100, float64(row.Delay)/float64(time.Millisecond))
	}
	return nil
}
