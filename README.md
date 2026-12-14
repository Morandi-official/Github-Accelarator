# Github-Accelarator

在校园网里浏览 GitHub、下载 Release，或通过 HTTPS 使用 Git。支持 Windows 10/11 和 Android 10+，可与 FlClash v0.9.4 一起使用。

**[下载最新版](https://github.com/Morandi-official/Github-Accelarator/releases/latest)** · [FlClash 设置](#flclash) · [命令行](#git) · [工作原理与限制](#how)

| 设备 | 在 Release 中选择 | 启动 |
| --- | --- | --- |
| Windows 10/11，常见 Intel 或 AMD 电脑 | `windows-amd64.zip` | 解压后双击 `ga.exe` |
| Windows on ARM，骁龙等 ARM 电脑 | `windows-arm64.zip` | 解压后双击 `ga.exe` |
| Android 10+，64 位 ARM 手机 | `android-arm64.apk` | 安装后打开应用 |
| Android 终端用户 | `android-arm64-termux.zip` | 在 Termux 的家目录解压 |

先完成校园网网页登录，再尝试 **直连优选**。如果所有候选地址都无法建立可信连接，可以启动已有的 FlClash 并选用它的混合端口。本工具不提供代理节点或订阅。

## Windows

1. 将压缩包解压到独立文件夹。双击 `ga.exe`，保留控制台窗口。无需管理员权限。
2. 程序会为 Edge 或 Chrome 创建独立的浏览器配置。点击 **开始检测** 可检查首页、API、原始文件、Release 下载四个域名。首次检测包含 DNS 查询与地址筛选时间。
3. 粘贴仓库或 Release 链接，点击 **打开 GitHub**。下载时保持服务运行。原来的浏览器窗口继续使用原有设置。
4. 结束时先关闭专用浏览器窗口，再在控制台按 Ctrl+C。独立浏览器保留登录状态，公用电脑用完请退出 GitHub 账号。

![Windows 本地启动页](docs/dashboard.png)

<a id="flclash"></a>
## 和 FlClash v0.9.4 一起使用

在 FlClash 的「工具 → 常规 → 端口」查看 **混合端口**。v0.9.4 [默认是 7890](https://github.com/chen08209/FlClash/blob/v0.9.4/lib/models/clash_config.dart#L44)，请以设备上的实际设置为准。

- **Windows** 先关闭之前的独立窗口和加速器，再启动 FlClash，选择可用节点。混合端口为 7890 时双击 `FlClash.cmd`。其他端口请在解压目录打开 PowerShell，用下方命令替换端口号。
- **Android** 在启动页选择「通过 FlClash 连接」，输入混合端口。需要换线路时点「退出」回到启动页。
- 上游只连接本机 `127.0.0.1` 的免认证 HTTP 或混合端口，不要求启用「允许局域网」。该模式将域名交给 FlClash，不进行本地 GitHub DNS 优选。代理拒绝请求时，加速器返回错误。
- 系统代理与 TUN 是两种不同的设置。本工具不改动任何一种。已启用的 TUN 或 Android VPN 仍可能接管直连流量，最终出口也受 FlClash 的分流规则控制。

```powershell
.\ga.exe open -mode flclash -flclash-port 7890
.\ga.exe check -mode flclash -flclash-port 7890
```

## Android

安装已签名的 APK，保持 Android System WebView 更新。选择线路后点 **打开 GitHub**，在工具栏点 **转到** 粘贴 GitHub HTTPS 链接。点击 Release 附件后确认保存，下载完成前请保持应用在前台。文件保存到系统「下载」目录。退出浏览器时会停止本机服务。

应用只申请网络权限，不创建 VPN，不需要 root。只允许清单内的 GitHub 域名，第三方登录、验证码、外部链接、部分通行密钥或依赖外站的页面可能不可用。网页登录状态保存在本应用的 WebView 内。可在 Android 应用设置里清除本应用数据。

<a id="git"></a>
## Git 命令行

需预先安装 Git。使用 HTTPS 仓库地址。把通常的 `git` 换成 `ga git`，代理只对这次调用的指定 GitHub 域名生效。Git 本身仍负责登录和凭据。以下示例在 Windows 解压目录的 PowerShell 中运行。

```powershell
# 单独执行，自动开临时端口，Git 结束后退出
.\ga.exe git clone https://github.com/Morandi-official/Github-Accelarator.git

# 指定本次 fetch 通过 FlClash。用 -- 分开加速器选项和 Git 全局选项
.\ga.exe git -mode flclash -- -C Github-Accelarator fetch

# 复用已启动的浏览器服务及其当前线路
.\ga.exe git -port 17891 -- -C Github-Accelarator pull --ff-only
```

`push`、`ls-remote` 等子命令同理。直接运行原来的 `git` 不受影响。SSH 远端（如 `git@github.com:...`）、仓库专用的更具体代理规则、第三方 Git LFS 服务和另行启动的凭据工具可能使用其他网络路径。命令行不会重写远端地址。

### Android 上使用 Termux

下载 Termux ZIP。在 Termux 中安装 Git 和 unzip，把 ZIP 复制或解压到 Termux 私有目录。下面的存储授权用于读取系统下载目录，已有授权可跳过。

```sh
pkg install git unzip
termux-setup-storage
mkdir -p "$HOME/ga"
unzip "$HOME/storage/downloads/Github-Accelarator-v0.1.0-android-arm64-termux.zip" -d "$HOME/ga"
chmod +x "$HOME/ga/ga"
"$HOME/ga/ga" git clone https://github.com/Morandi-official/Github-Accelarator.git
"$HOME/ga/ga" git -mode flclash -flclash-port 7890 -- -C Github-Accelarator fetch
```

不需要同时运行 APK。安卓系统通常禁止直接从共享的下载目录执行程序。

<a id="how"></a>
## 工作原理与限制

- **本机隧道** 只监听 IPv4 回环地址，默认端口 `17891`，只接受[清单内的 GitHub 域名](internal/tunnel/tunnel.go)的 HTTPS CONNECT（443）。浏览器和 Git 自行完成端到端 TLS，不安装根证书，不解密登录凭据。局域网设备无法接入。本机其他进程也能访问该端口，请仅在可信设备上使用。
- **直连优选** 同时尝试本机解析和阿里、Google 的 DNS over HTTPS（DoH），仅查询目标主机名。筛掉非公网、保留地址和常见 Clash Fake-IP。每个域名最多取 12 个 IPv4/IPv6 地址，每个候选最多两次 TLS 握手，校验原域名的证书。首个可信候选可立即使用，其余结果按失败比例和平均握手耗时排序。短时缓存 3 分钟，TCP 建连失败尝试备用地址。没有可验证地址时明确报错。
- **隐私** DoH 服务可见查询的域名。Windows 可用 `ga.exe open -doh=false` 只查系统 DNS。Android 无 CGO 核心可能无法访问平台 DNS，直连依赖可用的 DoH。FlClash 和 WARP 模式由本机上游解析。程序不上传测速报告，不收集访问路径，不创建开机任务。
- **分流范围** Windows 独立浏览器使用本地 PAC，仅代理指定 GitHub HTTPS 主机，其余网站使用 DIRECT。请勿将本服务填入系统全局代理。在停止服务前关闭专用窗口，浏览器无法加载 PAC 时可能自行直连。Android 只处理应用内浏览与下载。
- **效果边界** TLS 连通时间不能代表大文件带宽。若网络阻断所有可用路径、限速或 GitHub 服务异常，直连优选无法保证提速。请遵守所在网络的使用规定。

### 其他选项

| 需求 | Windows 命令 |
| --- | --- |
| 检测直连 | `.\ga.exe check` |
| 默认端口被占用 | `.\ga.exe open -port 17892` |
| 手动指定浏览器 | `.\ga.exe open -browser "C:\Program Files\Google\Chrome\Application\chrome.exe"` |
| 只启动本机服务 | `.\ga.exe serve` |
| 查看允许的域名 | `.\ga.exe hosts` |
| 使用已启用的本机 WARP SOCKS5 模式 | `.\ga.exe open -mode warp -warp-port 40000` |
| 排序已有的 WARP 测速 CSV | `.\ga.exe warp -csv result.csv -family 4` |

WARP 是可选项。CSV 的前三列依次为 `IP:端口`、丢包率（百分数）、平均延迟（毫秒），IPv6 用 `[地址]:端口`。支持 `-family 0`、`4` 和 `6`。排除超时和无效结果后显示前十名。CSV 不会被自动写入 WARP 或用于 GitHub 解析。WARP 隧道端点、Cloudflare CDN 地址和 GitHub HTTPS 地址用途不同，无法相互替代。

## 构建和验证

Go 1.23 及以上，Go 核心仅用标准库。发行版采用 Go 1.26.12。Linux 环境可运行以下命令，Windows 和 Termux ZIP 会写到 `dist/`，Android APK 另见 [Android 构建与签名](android/README.md)。

```sh
go test -race ./...
go vet ./...
go build -o ga .
bash scripts/package.sh
# 需要 JDK 17+ 和空闲的 17891 端口
bash android/src/test/run.sh
```

发布页提供 `SHA256SUMS.txt`。Windows 可运行 `Get-FileHash .\文件名 -Algorithm SHA256` 与清单比对。Windows 程序未做 Authenticode 签名。APK 使用项目独立证书签名。

## 上游与许可

基于 [XIU2/CloudflareSpeedTest](https://github.com/XIU2/CloudflareSpeedTest) 的并发测速和排序代码改编，并依据 [Leizhenpeng/warp-endpoint-optimizer](https://github.com/Leizhenpeng/warp-endpoint-optimizer) 的端点筛选流程独立实现双栈优选与 CSV 分析。具体版本、改动和授权见 [NOTICE.md](NOTICE.md)。本项目按 [GPL-3.0](LICENSE) 发布。
