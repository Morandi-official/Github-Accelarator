# Github-Accelarator

**Windows 10 / 11 x64 的 GitHub 连接优选工具。** 登录校园网后双击 `ga.exe`，继续使用平时的浏览器、IDE 和 HTTPS Git。程序在本机为每个新连接从多个可用的 GitHub 地址中选路。遇到某个 IP 刚才能用、现在超时的情况，下一条连接有机会换到别的 IP。

[下载 Windows x64](https://github.com/Morandi-official/Github-Accelarator/releases/download/v0.6.2/Github-Accelarator-v0.6.2-windows-amd64.zip) · [Raw 备用下载](https://raw.githubusercontent.com/Morandi-official/Github-Accelarator/packages/v0.6.2/Github-Accelarator-v0.6.2-windows-amd64.zip) · [发布说明和 SHA-256](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.6.2) · [旧版 Android v0.3.1](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.3.1)

## 启动和恢复

1. 如果在升级，先关闭旧版窗口，选择恢复 hosts 并退出。把 ZIP 解压到新目录。程序未做 Authenticode 签名，运行前建议核对发布说明中的 SHA-256。
2. 从普通桌面**双击 ga.exe**，同意当前账户的管理员授权。更新系统 `hosts` 需要权限。直接右键以管理员身份运行时，普通权限的浏览器实测、「切到 FlClash」和「仓库与下载」不可用。
3. 保持窗口运行，可以最小化。看「仓库网页与 Git」一行，再用平时的浏览器访问[项目仓库](https://github.com/Morandi-official/Github-Accelarator)。下载时另看「Release 附件」。Git 继续用原来的 HTTPS 命令。主站连接超时但 API 可用时，点「仓库与下载」即可[查看公开内容和下载源码或附件](#主站打不开时怎样查看仓库和下载附件)。
4. 开启 FlClash 系统代理或 TUN 时，程序自动撤回受管映射。关闭代理恢复直连后自动重选。切网也会重选，无需选择启动脚本。「切到 FlClash」尝试将同一账户已运行的普通权限 FlClash 窗口切到前台。需要代理时在 FlClash 中开启系统代理或 TUN。
5. 「暂停并恢复」、关闭窗口或按 Esc 会清理本程序写入的映射。默认退出也恢复原解析。需要保留地址时，在「退出选项」里明确选择「否」，只保留最近五分钟通过正文检查且当前可用的常用域名公网 IP。退出后不再监测切网和代理，地址可能失效。可用 `.\ga.exe restore` 清理。

**使用 Git SSH 请先点「退回直连」或暂停。** 系统 `hosts` 影响同名域名的全部端口。默认接力只转发 HTTPS，`github.com:22`、普通 HTTP 等可能连到本机。也可从一开始用 `.\ga.exe pin -direct` 禁用接力。

![Windows 界面示例，IP 和速度为模拟数据](docs/pin.png)

## 如果 GitHub 发布页也打不开

只要 GitHub API 仍然可用，就可以在 PowerShell 从官方仓库的备用分支下载同一份 ZIP。下载完核对哈希再解压。

```powershell
curl.exe -fL --retry 2 --connect-timeout 10 --proto "=https" --proto-redir "=https" -H "Accept: application/vnd.github.raw+json" "https://api.github.com/repos/Morandi-official/Github-Accelarator/contents/Github-Accelarator-v0.6.2-windows-amd64.zip?ref=packages%2Fv0.6.2" -o GA-0.6.2.zip
Get-FileHash .\GA-0.6.2.zip -Algorithm SHA256
```

## 怎样判断能否使用

仓库网页、HTTPS Git 和普通 Release 链接都要先连接 `github.com`。只有 API、页面资源或压缩包可用时，仓库仍可能打不开。程序会单独报告仓库正文、附件和首屏资源的结果。首选 IP 后面的 `+2` 表示这条线路还有两个候选，实际连接可能由其中一个胜出。

| 界面提示 | 含义和操作 |
| --- | --- |
| 主站连接超时 | 建连阶段没有完成，程序将分批换址和复测。API 可用时可点「仓库与下载」查阅公开内容。 |
| 仅握手 | 已验证该域名的证书，可以尝试连接。正文尚未读完或检查未通过，速度栏显示原因。 |
| 接力中、已验证 | 已读取对应资源。前者通过本机接力，后者使用公网 IP。 |
| 传输慢、波动 | 首字节或正文偏慢，或最近有连接失败。优先使用更稳定的地址。 |
| 未映射 | 没有通过验证且当前可用的上游，程序撤销该域名的映射。其他服务独立运行。 |
| TLS 通但无响应头、正文停滞 | 在独立请求中，前者表示已握手但未收到首字节，后者表示正文长时间没有进展。该地址暂停 60 秒，随后重新验证。 |
| 已跳过 | 已有手工 hosts 记录，该记录会保留。 |
| 缺下载链接、缺页面资源 | 暂未取得签名附件链接，或未从仓库正文中提取到页面依赖。 |
| Edge 通过 | 临时 Edge 已加载本项目标题和文件列表，系统解析符合预期。接力模式还核对测试期间是否有主站握手。 |
| 解析未更新、未确认接力 | 临时窗口的系统解析或接力流量无法确认。先在原浏览器保存工作，完全退出浏览器再打开，然后点「复测 Edge」。 |

程序用临时 Edge 配置检查公开仓库，禁用该临时进程的扩展和 QUIC。日常窗口的登录状态、连接复用、缓存、扩展和安全 DNS 设置可能不同。程序只读检查显式的 Edge 安全 DNS 和 QUIC 策略，未配置策略时显示未知。不会改动日常浏览器或刷新整机 DNS 缓存。

**还打不开时**，保持程序运行，点「域名详情」查看 30 个域名的映射、未映射原因、上游数和最近成功时间。可用「复制诊断」取得本地报告。报告开头汇总主站快测、延时复测、TCP 超时和新增候选数。后面记录最近的 TCP、TLS、首字节、前 64 KiB、样本字节数、候选来源、地址切换和 hosts 变更等信息。会包含 GitHub 候选 IP 和本机时间，不含 Wi-Fi 名称、内网地址、签名下载链接、Cookie 或浏览记录。程序不会上传诊断。Windows 本地记录的保留方式见下文。可用以下命令对照 Windows 当前的直连路径。接力生效时 `ip` 应为 `127.0.0.73`。

```powershell
curl.exe -sS --noproxy "*" --max-time 30 -o NUL -w "ip=%{remote_ip} http=%{http_code} tls=%{time_appconnect} first=%{time_starttransfer} bytes=%{size_download} total=%{time_total}" https://github.com/Morandi-official/Github-Accelarator
```

## 实际路径与诊断

- 在程序目录用 PowerShell 运行 `.\ga.exe diag`。它分别列出 hosts 管理段、Windows 系统解析、可用的运行快照上游数和已映射域名的本机 HTTPS 实测。主站会读本项目的仓库正文，其他域名只检查 HTTP 响应头。收到 302 或 404 时，只代表服务器返回了响应。浏览器的连接缓存、自有 DNS 和代理设置仍可能造成差异。
- `.\ga.exe check --json` 与 `.\ga.exe diag -json` 输出同一份 JSON，含主站直连候选的分阶段数据。快照超过 30 秒或检测中发现线路、映射变化时，不再引用其上游数量。FlClash 接管时 `diag` 跳过主动探测。
- `.\ga.exe check` 在直连下检查 4 个常用域名，`.\ga.exe scan` 检查 7 个。每个候选先验证 TLS，再用独立连接测正文，显示 TCP、TLS、首字节、前 64 KiB 和传输结果。两次连接的结果可能不同。这些命令最多等待 90 秒，可能消耗数 MiB 流量。代理模式的 `check` 只检查对应线路的 TLS。
- 桌面运行时，程序在 `%SystemRoot%\Logs\Github-Accelarator-<当前用户 SID>\` 写入脱敏事件和状态快照。目录授予当前账户读取权限，管理员及系统具有管理权限。包含 GitHub 公网地址、域名、阶段、时间和选路结果，排除请求网址、令牌及 Wi-Fi 名称。最多 10 MiB，启动和运行期间清理超过 24 小时的记录。退出时清空状态快照。关闭期间不做清理，事件文件可能保留到下次运行。若无法验证目录安全性，程序会停用落盘。

## 如何选路

- **发现地址**。优先为下表七个域名查询系统 DNS 和四家加密 DNS，其他 GitHub 域名分批检查。没有可用 IPv6 默认路由时跳过 AAAA。读取本网络 24 小时内验证过的地址，仍需逐一重新验证。GitHub 官方网段仅用于评分。详见[候选来源、有效期和缓存](docs/pin-dns.md)。
- **建立接力**。直连时独占监听 `127.0.0.73:443`。每个域名有候选通过对应域名的 TLS 证书验证后，就可以写入该域名的回环映射，无需等到整轮正文和 Edge 检测结束。没有任何通过证书验证的地址时，不会把请求发给未知 IP。端口被占用时自动改用单个已验证公网 IP。
- **新连接选路**。只接受本机连接和清单中的精确 TLS 服务名。对可重复的 ClientHello，先尝试最多两个地址，超过 350 毫秒或先有失败时再尝试第三个。选择最先返回有效 ServerHello 开头的一路，由浏览器或 Git 自己完成 TLS 和证书校验。分片或含早期数据的握手只走一路。不会重复发送登录、下载、提交或推送请求，不安装证书，不解密 HTTPS。
- **判断质量**。比较成功率、吞吐、延迟、抖动和最近成功时间。有两条正文表现良好的线路时，优先在这些线路内选。常用域名首选 IP 约每 8 秒复核握手，正文通常每 5 分钟复测。常规 TCP、TLS 和响应头的阶段限时分别为 2、3、5 秒。正文连续 8 秒无进展判为停滞。首字节耗时达到 1.5 秒、前 64 KiB 超过 8 秒，或足够大的样本低于 20 KiB/s 时标慢。
- **主站复测**。`github.com` 首轮 TCP 等待 2 秒。建连或握手出现网络故障后，单独用新连接复测，TCP 最多等 8 秒，TLS 最多等 5 秒，同时至多两路延时复测。每轮主站 DNS 刷新都会合并最多 10 个额外地址。主站没有可用上游时，约每 12 秒刷新 DNS。候选较多时分批测试。主站接力也为 TCP 和首个 TLS 响应预留 8 秒和 5 秒。仓库正文和主站下载跳转另给响应头最多 8 秒。快的线路连上即用。
- **处理失败**。连续两次失败、接力失败或正文停滞时，问题地址通常暂停 60 秒。主要域名的所有候选都失效时，可提前单独复核一个网络超时的地址，相隔至少 8 秒。停滞和证书、内容错误不提前重试。主站上游的有效期为最近一次成功验证后 90 秒，其他域名为 5 分钟。冷却中的地址立即退出接力池，期满仍需重新验证。证书或内容不符立即剔除。
- **同步映射**。先准备接力路由，再写入 hosts。最后一条上游失效时，先撤销该域名的 hosts 行再清空路由。约每 2 秒核对受管记录。撤销后新解析交回系统，原 DNS 及浏览器缓存仍可能导致连接失败。不会解密、重放或根据猜测的 HTTP 超时强制切断用户请求。

| 常用域名 | 正文检查 |
| --- | --- |
| `github.com` | 本项目的公开仓库页面，检查标题和 HTML 正文 |
| `github.githubassets.com` | 从仓库页面提取的一项真实 CSS 或 JS |
| `avatars.githubusercontent.com` | GitHub 头像 PNG |
| `raw.githubusercontent.com` | 固定版本的 README 和 SHA-256 |
| `release-assets.githubusercontent.com` | 公开 Release ZIP 的前 512 KiB，核对范围和 SHA-256 |
| `api.github.com` | API 返回的 JSON |
| `codeload.github.com` | 固定源码 ZIP 的类型和内容特征 |

每次最多读取 512 KiB。响应耗时优先显示首字节时间，尚未读到正文时显示连接耗时。大样本速度按首字节后的传输时间估算，小样本计入连接耗时。计时精度不足会显示「样本不足」。测速会占用部分带宽，不主动上传文件。Git 推送和拉取共用主站线路。校园网出口拥塞、丢包和服务器限制都会降低速度，实际上下行可能远低于网卡标称速率。

## 主站打不开时，怎样查看仓库和下载附件

如果 `api.github.com` 仍可用，可以从普通桌面双击启动的主窗口点 **「仓库与下载」**。无需登录，不读取浏览器 Cookie 或令牌。

1. 粘贴公开仓库地址，例如 `https://github.com/concord-net/FlClash`，也支持仓库的 `/releases`、`/releases/latest` 或 `/releases/tag/版本` 页面。
2. 点「读取仓库」。窗口经 GitHub API 读取仓库简介、默认分支的 README 和对应的 Release 说明。纯文本过长会截断。未指定版本时读取最新正式版本，某一项缺失时仍显示可用部分。
3. 在「Release 附件」里选择文件，点「下载附件…」。已有公开附件直链时可直接粘贴并保存，例如 `https://github.com/作者/仓库/releases/download/版本/文件名`。也支持 latest 直链。
4. 下载源码可直接粘贴仓库主页或明确的 `/releases/tag/版本` 链接，点「下载源码 .tar.gz…」。前者下载默认分支，后者下载指定标签。源码经 API 转至 `codeload.github.com`，单路保存，不续传、不自动解压。

附件下载窗口独立选路，支持最多四路并发和断点续传。优先经 API 获取附件下载链接，遇到超时或限流等情况再尝试主站。若 API 提供 SHA-256，保存前会校验文件。API 有匿名请求配额，附件还需要能连接到下载服务器。文件保存后不会自动运行。

这个入口只提供公开内容的只读预览、源码和附件下载。登录、完整网页和 HTTPS Git 仍需主站可用。平时的浏览器和下载器继续按原来的方式使用。

## 影响范围和故障恢复

- 仅对 `.\ga.exe hosts` 列出的 30 个 GitHub 域名尝试写入映射。其他网站引用这些域名时也会使用同一映射。不更改系统 DNS 服务器、系统代理、路由表、证书、Git 全局设置或 FlClash 配置。所有用户和采用 Windows 解析的程序都受这些记录影响。
- 自动识别 FlClash v0.9.4 系统代理、默认 PAC 和活动的默认 TUN 网卡。只有后台服务在跑或代理地址残留且系统代理已关闭时，继续直连。未知显式代理会暂停优选。自定义网卡名、WPAD、应用内独立代理和其他账户的代理设置可能无法识别。使用 FlClash 时仍由其现有规则决定 GitHub 如何出站。
- 已建立的 TLS 连接不能中途换 IP。已卡住的页面可重新打开。暂停、切网、退回直连、代理接管或退出会关闭接力中的连接，下载或 Git 操作可能需要重试。所有直连地址都不可达时，可使用已有的 FlClash。
- 程序只维护 `%SystemRoot%\System32\drivers\etc\hosts` 内的受管段。原文件首次修改时在同目录保留 `hosts.ga-original.bak`。独立恢复进程在主进程异常结束时尝试清理。断电或两个进程同时被结束后，重新启动再退出，或先关闭所有实例，再运行 `.\ga.exe restore`。降级前也请先清理。若管理段被手动改动、文件只读或路径含链接，程序会停止写入。不要用旧备份覆盖后来新增的配置。

## 可选命令

```powershell
.\ga.exe pin          # 等同于双击
.\ga.exe pin -direct  # 仅用公网 IP，禁用接力
.\ga.exe restore      # 清理本程序管理的记录
.\ga.exe scan         # 只读测试七个域名的直连候选
.\ga.exe check        # 直连测四个域名，代理模式只检查 TLS
.\ga.exe diag         # 对照系统解析、实际接力和主站候选
.\ga.exe diag -json   # 输出结构化诊断
.\ga.exe open         # 独立浏览器兼容模式，不写 hosts
.\ga.exe download -j 4 -o 文件名 "公开的 Release 附件直链"
```

独立浏览器、`serve`、FlClash 混合端口、WARP CSV 和旧版 Android 用法见[兼容模式](docs/browser-mode.md)。

## 构建与许可

本版仅打包 Windows x64，使用 Go 标准库。建议使用 Go 1.25 或更高版本运行完整测试，发行构建使用 Go 1.26.12。在 Linux 中运行以下命令，ZIP 位于 `dist/`。

```sh
go test -race ./...
go vet ./...
GOOS=windows GOARCH=amd64 go vet ./...
bash scripts/package.sh
```

基于 [XIU2/CloudflareSpeedTest](https://github.com/XIU2/CloudflareSpeedTest) 的并发测速和排序代码改编，依据 [Leizhenpeng/warp-endpoint-optimizer](https://github.com/Leizhenpeng/warp-endpoint-optimizer) 的端点筛选流程实现双栈优选。使用 GitHub 各自域名的地址，WARP 端点与 Cloudflare CDN 地址不能直接替代它们。详见 [NOTICE.md](NOTICE.md) 和 [GPL-3.0](LICENSE)。
