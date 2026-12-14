# Github-Accelarator

在校园网里浏览 GitHub、下载 Release，或通过 HTTPS 使用 Git。支持 Windows 10/11 和 Android 10+，可与 FlClash v0.9.4 一起使用。

**[下载最新版](https://github.com/Morandi-official/Github-Accelarator/releases/latest)** · [加速下载](#download) · [FlClash 设置](#flclash) · [命令行](#git) · [工作原理与限制](#how)

| 设备 | 在 Release 中选择 | 启动 |
| --- | --- | --- |
| Windows 10/11，常见 Intel 或 AMD 电脑 | `windows-amd64.zip` | 解压后双击 `ga.exe` |
| Android 10+，64 位 ARM 手机 | `android-arm64.apk` | 安装后打开应用 |
| Android 终端用户 | `android-arm64-termux.zip` | 在 Termux 的家目录解压 |

完成校园网登录后，Windows 只需启动 **ga.exe**。未启用代理时自动直连，启用 FlClash 系统代理或 TUN 后，新连接自动跟随。Android 在应用内手动选择。程序不提供节点或订阅。

## Windows

1. 升级时先关闭旧版的专用浏览器和控制台。将新版 ZIP 解压到独立文件夹，双击 **ga.exe**，保留控制台窗口。新版已移除两个手动脚本，请不要使用旧版快捷方式。无需管理员权限。
2. 程序会为 Edge 或 Chrome 创建独立的浏览器配置。自动模式和旧版手动模式使用不同配置，首次使用可能需要重新登录。点击 **开始检测** 可检查首页、API、原始文件、Release 下载四个域名。访问 GitHub 无需等待检测完成。
3. 粘贴仓库或 Release 链接，点击 **打开 GitHub**。下载时保持服务运行。原来的浏览器窗口继续使用原有设置。
4. 结束时先关闭专用浏览器窗口，再在控制台按 Ctrl+C。独立浏览器保留登录状态，公用电脑用完请退出 GitHub 账号。

![Windows 本地启动页](docs/dashboard.png)

<a id="download"></a>
### 下载公开 Release 附件

在 GitHub 发布页的 **Assets** 下右键点击具体的安装包或压缩包，复制链接地址。回到本地面板粘贴，点 **加速下载**。可试用下面的链接。

```text
https://github.com/Morandi-official/Github-Accelarator/releases/download/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip
```

- 支持公开附件的 `/releases/download/标签/文件` 和 `/releases/latest/download/文件` 链接。请去掉参数和锚点。发布说明页、Source code、私有附件和临时签名网址请通过原网页访问。在 GitHub 网页里直接点击下载仍由浏览器处理。
- 面板通过本机服务向 GitHub 匿名请求附件，不带浏览器登录信息。服务器支持按范围读取且提供强 ETag 时，按文件大小自动使用最多 4 路，分段大小为 1 MiB。每段核对文件版本、范围和总长度。断流时补取缺失字节，个别分段明显落后时可使用空闲连接补取。条件不足时单路下载。建议用发布者提供的 SHA-256 再核对成品。
- **实时传输** 显示最近约 2 秒经过本机服务的上下行速率和当前线路累计流量，含 TLS 开销。测速探测、浏览器直接发给 FlClash 的流量以及另开进程运行的独立命令不计入。切换线路后重新统计。

如需断点续传，Windows 在解压目录用 PowerShell 运行下面的命令。Termux 可将 `.\ga.exe` 换成 `"$HOME/ga/ga"`。

```powershell
.\ga.exe download -j 4 -o GA.zip https://github.com/Morandi-official/Github-Accelarator/releases/download/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip
```

`-j` 可选 1 至 6，默认 4。若共享网络出现卡顿，可降到 2 或 1。支持续传时，按一次 Ctrl+C 等待退出，或遇到可恢复的中断，程序会保留已顺序写入的部分（如 `GA.zip.ga.part`）。再次运行相同命令会校验来源、已有内容的 SHA-256、文件大小和 ETag，核对成功后继续。请在保留断点文件的同时预留一个完整文件的磁盘空间。不会覆盖同名成品。强制结束进程、浏览器或 APK 退出后不保证续传。

### 校园网直连排查

**首页 0/3，Raw 和 Release 3/3 时**，仓库网页和 HTTPS Git 仍可能无法使用。Release 测的是附件服务器。普通下载链接先到 `github.com` 获取跳转地址，这一步也可能失败。如果只是升级本软件，可在原浏览器使用 [Windows x64 的 Raw 备用链接](https://raw.githubusercontent.com/Morandi-official/Github-Accelarator/packages/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip) 或 [Android APK 的 Raw 备用链接](https://raw.githubusercontent.com/Morandi-official/Github-Accelarator/packages/v0.3.1/Github-Accelarator-v0.3.1-android-arm64.apk)。下载后请对照发布页核对 SHA-256。

- **确认线路**　看到「自动 · 直连优选」即可直接使用校园网。无需启动 FlClash，也无需指定端口。若使用 TUN 或其他 VPN，实际出口仍由系统路由决定。
- **读懂检测结果**　直连对每个域名依次进行 3 次独立的 TCP 和 TLS 连接尝试，单次最多 6.5 秒。绿色 3/3 表示本轮全部通过，橙色 1/3 或 2/3 表示有波动，红色 0/3 表示本轮都失败。提前结束会注明实际测试次数。中位数仅统计成功样本的 TCP 和 TLS 总耗时，选址时间另列。展开 **连接明细** 可查看每次的目标地址、TCP 和 TLS 耗时及失败阶段。**复制诊断** 只将本次检测记录、版本和线路模式复制到剪贴板，不会附带粘贴的链接、凭据或本机代理信息。代理和 TUN 模式每项检测一次。
- **只有首页失败**　首页和 Git 对应的 `github.com` 与 API、Raw、Release 下载域名互相独立。若当前地址连接失败，程序会尝试其他地址。已验证地址全都无法再次建立 TCP 连接时，同一批请求共享一轮重新选址，无需手动重启。已开始传输的请求不会重放。首页和 API 近期失败的地址会在 45 秒内降级，只有一个地址时仍会尝试。
- **Edge 顶部出现一长串 MAP**　这是自动模式给专用浏览器设置的 GitHub 域名映射。面板由本机程序独立检测，顶部提示无法说明哪条线路出错。固定直连模式不传入这组参数。
- **只有首页和 API 能连接**　粘贴公开仓库的 Raw 链接或带 `/blob/` 的文件链接，点 **通过 GitHub API 下载**。程序向 GitHub 官方 API 匿名请求目录和文件，核对文件大小及 Git 对象 ID。单文件上限 10 MiB，受匿名访问额度限制。请去掉链接参数和锚点，分支或标签名不能含斜杠。此方式不支持私有仓库、HTML 页面、符号链接、LFS 指针或 Release 附件。
- **Release 下载失败**　普通 Release 附件仍需 GitHub 下载域名可达。点击 **重新检测** 会立即重试上轮失败的域名。查看分项中的 TCP 超时、TLS 中断或证书验证失败。若证书异常，请核对系统时间和校园网认证状态，保留证书校验。

如果连本项目的 Release 附件也无法下载，已安装 Git 的用户可直接从本仓库的 [v0.3.1 安装包分支](https://github.com/Morandi-official/Github-Accelarator/tree/packages/v0.3.1) 获取相同文件。在 PowerShell 中运行以下命令，并核对 [发布页](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.3.1) 上的 Windows ZIP 校验值。

```powershell
git clone --depth 1 --single-branch --branch packages/v0.3.1 https://github.com/Morandi-official/Github-Accelarator.git GA-0.3.1
Get-FileHash .\GA-0.3.1\*windows-amd64.zip -Algorithm SHA256
```

<a id="flclash"></a>
## 和 FlClash v0.9.4 一起使用

### Windows 自动模式

`open`、`serve`、`check`、`download` 和单次 `ga git` 默认使用 `-mode auto`。加速器在建立新连接时读取 Windows 的默认局域网代理配置。专用窗口运行期间，后台约每 2 秒检查一次，控制台页面约每 3 秒更新。直连时，若活动网卡或本机 IP 地址集合发生变化，程序会放弃旧的地址缓存并取消旧线路检测。网卡和地址仅在内存中比较，不写日志、不上传。若连接到新 Wi-Fi 后网卡和本机地址完全相同，程序可能无法立即识别变化。已有连接不主动切断，浏览器如复用旧连接，可关闭相应标签再打开。关闭 FlClash 本身可能中断经过它的下载。

| 当前状态 | 加速器如何处理 GitHub |
| --- | --- |
| 系统代理和 FlClash TUN 都未启用 | 对 GitHub 域名做直连优选。只在后台打开 FlClash、保留上次端口或其他程序占用 7890 均不会触发代理模式。 |
| 启用 FlClash 系统代理 | 读取当前 HTTPS 对应的本机端口，并核对监听进程。浏览器优先使用系统代理，Git 和诊断把域名交给该端口。支持自定义混合端口。 |
| 使用 FlClash v0.9.4 内置 PAC | 核对本机 PAC 服务和混合端口归属，按默认脚本格式识别端口。加速器不执行脚本。浏览器仍按系统 PAC 自行分流。 |
| 只启用 FlClash TUN | 检测到活动的默认 FlClash 网卡后，使用系统解析和系统路由，保留 Fake-IP 映射，不叠加第二层代理。 |
| 代理失效、来源无法确认、自定义 PAC 或 GitHub 在代理例外中 | 面板提示原因，暂停加速器的 Git 转发和诊断，避免静默直连。浏览器仍可使用系统代理，需由加速器直连的 GitHub 请求可能暂时失败。 |

识别依据包括默认局域网代理开关、端口所属进程名（`FlClashCore.exe` 或 `FlClash.exe`）和活动的 `FlClash` 网卡名。程序不验证客户端数字签名，也不读取订阅或控制器密钥。自定义网卡名、单独的拨号连接、仅应用内设置的代理和自动发现脚本（WPAD）不在识别范围内。FlClash 分流规则仍可为单个请求选择 DIRECT。端口需要支持免认证 HTTP CONNECT，无需开启「允许局域网」。

### 其他网站会受影响吗？

自动模式只在专用浏览器的域名解析规则中映射 [GitHub 清单](internal/tunnel/tunnel.go)里的主机和 443 端口。浏览器选择代理时使用系统原有规则。选择直连时，清单内的 HTTPS 才进入本机隧道。其他网站不经过加速器，专用窗口中的网页若引用清单内的 GitHub 资源，这些资源也会使用相应线路。原浏览器窗口、其他应用、系统代理、hosts、FlClash 配置和 Git 全局设置都不会被修改。

### 手动选择

- **Windows** 仅在需要固定线路时使用手动模式。先关闭之前的专用窗口和加速器。在解压目录打开 PowerShell，按下面示例操作，端口请按实际设置填写。手动模式会给专用窗口指定 PAC，其他网站在这个窗口内直连，日常浏览建议继续使用自动模式或原浏览器。
- **Android** 选择「通过 FlClash 连接」，在 FlClash「工具 → 常规 → 端口」查看混合端口并填入，v0.9.4 [默认是 7890](https://github.com/chen08209/FlClash/blob/v0.9.4/lib/models/clash_config.dart#L44)。切换时点「退出」回到启动页。已启用的 Android VPN 仍可接管网络流量。

```powershell
.\ga.exe check
.\ga.exe open -mode flclash -flclash-port 7890
.\ga.exe open -mode direct
```

## Android

安装已签名的 APK，保持 Android System WebView 更新。选择线路后点 **打开 GitHub**，在工具栏点 **转到** 粘贴 GitHub HTTPS 链接。点击 Release 附件后确认保存。支持的公开附件或 GitHub 已签发的下载链接会尝试最多 4 路下载，可查看进度和速度。下载完成前请保持应用在前台。文件保存到系统「下载」目录。退出浏览器时会停止本机服务。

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

# 将 D:\my-repo 换成你自己的本地仓库目录
.\ga.exe git -port 17891 -- -C D:\my-repo push
```

**推荐保持面板打开并加上 `-port 17891`**，让多次 Git 操作共用近期速度记录。`clone`、`fetch`、`pull` 优先考虑接收速度，`push` 优先考虑发送速度。省略端口时使用单独进程，退出即丢弃记录。程序不发送测速文件，不拆分或重放推送。

直接运行原来的 `git` 不受影响。SSH 远端（如 `git@github.com:...`）、仓库专用的更具体代理规则、第三方 Git LFS 服务和另行启动的凭据工具可能使用其他网络路径。命令行不会重写远端地址。

### Android 上使用 Termux

下载 Termux ZIP。在 Termux 中安装 Git 和 unzip，把 ZIP 复制或解压到 Termux 私有目录。下面的存储授权用于读取系统下载目录，已有授权可跳过。

```sh
pkg install git unzip
termux-setup-storage
mkdir -p "$HOME/ga"
unzip "$HOME/storage/downloads/Github-Accelarator-v0.3.1-android-arm64-termux.zip" -d "$HOME/ga"
chmod +x "$HOME/ga/ga"
"$HOME/ga/ga" git clone https://github.com/Morandi-official/Github-Accelarator.git
"$HOME/ga/ga" git -mode flclash -flclash-port 7890 -- -C Github-Accelarator fetch
```

不需要同时运行 APK。安卓系统通常禁止直接从共享的下载目录执行程序。

<a id="how"></a>
## 工作原理与限制

- **本机隧道** 只监听 IPv4 回环地址，默认端口 `17891`。桌面面板及独立 `serve` 服务还会为 Git 拉取和推送分别打开一个动态回环端口，仅接受 CONNECT。所有入口只转发[清单内的 GitHub 域名](internal/tunnel/tunnel.go)的 HTTPS（443）。对 CONNECT 隧道检查目标主机，对自动模式的浏览器直连流量读取 TLS ClientHello 中的域名（SNI）并原样转发。浏览器和 Git 自行完成端到端 TLS，不安装根证书，不解密登录凭据。局域网设备无法接入。本机其他进程也能访问该端口，请仅在可信设备上使用。
- **直连优选** 同时尝试系统解析和阿里、Google 的 DNS over HTTPS（DoH），筛掉非公网、保留地址和常见 Clash Fake-IP。实际访问时每轮每个域名最多取 12 个 IPv4/IPv6 地址。首个通过原域名 TLS 证书验证的地址可立即使用，后台复测按失败比例和平均耗时排序。结果最多缓存 3 分钟。首选地址 350 毫秒仍未连通时，如有已验证的备选地址，会同时尝试第二条 TCP 连接。每轮最多尝试 4 个地址，使用首个连通的连接并关闭多余连接。
- **按速度选路** 直连时按域名、地址和方向统计实际传输的字节。在忽略首批突发数据后，持续至少 350 毫秒且积累至少 128 KiB 才记录速度。大文件和 Git 的新连接综合近期速率、连接成功率和样本新鲜度选址，也会尝试其他已验证地址。记录仅保留在内存中，5 分钟后失效，检测到线路改变时清空。网页交互仍优先看连接成功率和耗时。FlClash 模式下保留其分流和选路。
- **首页和 API 的慢网恢复** 默认直连同时参考系统 DNS 和 DoH。在首次选址中，若首批候选开始验证约 850 毫秒仍无结果或提前全部失败，程序可并行验证最多两个备用地址。若已有失败记录，可更早启用备选。首轮单个地址验证上限 3.5 秒。整轮未通过时，补查 DNSPod 等来源，第二轮单个地址验证上限放宽到 7 秒。手动检测仍只统计真实进行的独立连接尝试。
- **首次握手中断** 自动模式的专用浏览器直连首页或 API 时，若已完整发送独立的 TLS ClientHello，服务端在约 4 秒内没有回应或提前断开，可在同一条直连线路上换一个通过证书验证的 IP 重试一次。收到任何响应、包含 TLS 早期数据、线路发生变化时均不进行这个重试。程序自己通过首页、API 发起的下载也可在发送 HTTP 请求之前重新建立一次 TLS 连接。Git 和其他 CONNECT 隧道只为后续连接调整选址，不会重发推送。
- **备用地址** 开启 DoH 时，首页、API、Raw 和 Release 附件域名可使用 2026 年 12 月 14 日核对的 DNS 记录。详见[候选地址和来源](docs/bootstrap.md)。2027 年 3 月 14 日 UTC 起停用本批记录。所有候选都必须通过原域名的证书验证。关闭 DoH 会停用内置地址和补充解析。
- **隐私** DoH 服务可见查询的域名。Windows 可用 `ga.exe open -mode direct -doh=false` 只查系统 DNS 并禁用内置候选。Android 无 CGO 核心可能无法访问平台 DNS，直连依赖可用的 DoH。FlClash 和 WARP 模式由本机上游解析。手动点击 API 下载时，本机服务会解析所粘贴的公开文件路径，直接请求 GitHub API，不附带浏览器 Cookie 或 Git 凭据。程序不上传测速报告，不创建开机任务。
- **分流范围** Windows 自动模式依赖 Edge 或 Chrome 支持启动参数指定的域名映射。映射只用于本地解析，不接管系统代理。手动模式下本机 PAC 加载失败时浏览器可能自行直连。请勿把本服务填入系统全局代理。Android 只处理应用内浏览与下载。
- **效果边界** TLS 连通时间不能代表大文件带宽。多路下载有助于利用单条连接未用满的带宽。若总出口已饱和，并行连接也可能占用其他应用可用的带宽。单次 Git 推送仍受当前连接速度影响。若网络阻断所有可用路径、限速或 GitHub 服务异常，直连优选无法保证提速。请遵守所在网络的使用规定。

### 其他选项

| 需求 | Windows 命令 |
| --- | --- |
| 检测当前自动线路 | `.\ga.exe check` |
| 仅检测直连 | `.\ga.exe check -mode direct` |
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
# 可选，在回环网络模拟不同地址的上下行限速
GA_RATE_TEST=1 go test -v -count=1 -run "TestLocalThroughputChoice|TestRateLimitedTransfer|TestSlowFirstRangeRecovery" ./internal/route ./internal/segments
go vet ./...
go build -o ga .
bash scripts/package.sh
# 需要 JDK 17+ 和空闲的 17891 端口
bash android/src/test/run.sh
```

发布页提供 `SHA256SUMS.txt`。Windows 可运行 `Get-FileHash .\文件名 -Algorithm SHA256` 与清单比对。Windows 程序未做 Authenticode 签名。APK 使用项目独立证书签名。

## 上游与许可

基于 [XIU2/CloudflareSpeedTest](https://github.com/XIU2/CloudflareSpeedTest) 的并发测速和排序代码改编，并依据 [Leizhenpeng/warp-endpoint-optimizer](https://github.com/Leizhenpeng/warp-endpoint-optimizer) 的端点筛选流程独立实现双栈优选与 CSV 分析。具体版本、改动和授权见 [NOTICE.md](NOTICE.md)。本项目按 [GPL-3.0](LICENSE) 发布。
