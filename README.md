# Github-Accelarator

**在 Windows 10 / 11 x64 上临时锁定可用的 GitHub IP。** 连上校园网后双击 `ga.exe`，保持窗口运行。照常用自己的浏览器、IDE 和 Git 打开仓库、下载 Release、执行 HTTPS 拉取和推送。程序在后台用临时 Edge 配置验证仓库，日常使用无需专用窗口、启动脚本或重新登录 GitHub。

[下载 Windows x64 版](https://github.com/Morandi-official/Github-Accelarator/releases/download/v0.5.1/Github-Accelarator-v0.5.1-windows-amd64.zip) · [Raw 备用下载](https://raw.githubusercontent.com/Morandi-official/Github-Accelarator/packages/v0.5.1/Github-Accelarator-v0.5.1-windows-amd64.zip) · [发布说明与 SHA-256](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.5.1) · [Android 保留 v0.3.1](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.3.1)

如果浏览器打不开发布页，但 PowerShell 中的 `curl.exe` 可以直连 GitHub，可先在旧版运行时执行以下命令下载新版。下载成功后对照发布页的 SHA-256，再按下方步骤升级。

```powershell
curl.exe -fL --noproxy "*" --retry 2 --connect-timeout 10 --proto "=https" --proto-redir "=https" "https://github.com/Morandi-official/Github-Accelarator/releases/download/v0.5.1/Github-Accelarator-v0.5.1-windows-amd64.zip" -o GA-0.5.1.zip
Get-FileHash .\GA-0.5.1.zip
```

## 如何使用

1. 完成校园网登录。升级时请在旧版点「恢复并退出」，将新版 ZIP 解压到新目录，双击 **ga.exe**，用当前 Windows 桌面账户同意管理员授权。程序需要权限才能更新系统 `hosts`。Windows 程序未做 Authenticode 签名，运行前可用 `Get-FileHash .\*windows-amd64.zip` 对照发布页核验。
2. 请从普通桌面启动，避免右键「以管理员身份运行」。等 **github.com** 显示「Edge 通过」或「接力通过」，再用原来的浏览器打开[项目仓库](https://github.com/Morandi-official/Github-Accelarator)，已超时的标签页可按 **Ctrl+F5**。Git 继续用原来的 HTTPS 命令。下载附件还要看 **release-assets.githubusercontent.com** 一行。
3. 可以最小化窗口。换网络时程序会撤销旧记录并重新优选，卡顿时也可以点「重新优选」。打开 FlClash 系统代理或 TUN 后自动撤销锁定，恢复直连后自动重测。
4. **暂停或关窗就恢复原解析**。关闭窗口会退出程序。下次需要时再双击，不安装常驻服务或开机启动项。

![Windows 原生窗口示例，地址和速度为演示数据](docs/pin.png)

## 只锁定了 6 / 7 项怎么办

先看第一行。`github.com` 是仓库网页、HTTPS Git 和普通 Release 链接的入口。如果它超时，即便「Release 附件」已锁定，也可能无法从网页取得下载链接。

- **主站等待重试** 表示本轮未能确认可用的主站地址，已恢复主站原解析。程序会自动重试。点 **重试主站** 可以提前单独检测 `github.com`，其余六项继续使用原有记录。主站没有映射时「复测 Edge」会暂时禁用。
- **复测中** 表示保留候选，等待核对系统解析和浏览器实际结果。系统读取首页超时后，如果 Edge 加载了仓库文件列表，第一行会显示「Edge 通过」，上方同时提示系统首页的失败原因。
- 看到「Edge 通过」或「接力通过」后，在原来的仓库标签页按 **Ctrl+F5**。如果多轮都没有可用地址，可开启已有的 FlClash 系统代理或 TUN。程序检测到后撤销映射，保留你的代理配置。

## 第一行怎么看

| 主站状态 | 含义和操作 |
| --- | --- |
| 复核中、Edge 检测、换址中 | 正在核对系统连接、用临时 Edge 读取仓库或尝试其他地址。等待检测结束。 |
| Edge 通过 | 临时 Edge 已读到项目仓库的标题和列表中的文件或目录链接。按原方式访问 GitHub。 |
| 接力通过 | 本机 HTTPS 接力期间验证了仓库页面，并观察到新的服务端 TLS 握手。第一行显示 `127.0.0.73`。需要 Git SSH 时点「退回直连」。 |
| 仅系统 | 系统 HTTPS 成功，浏览器结果未确认。缺少 Edge、策略限制、以管理员身份直接启动或页面内容不符合预期时可能出现。不会因此启用接力。 |
| Edge 超时、Edge 失败 | Edge 未读到仓库。程序会尽量保留可用于 Git 的直连地址。可点「复测 Edge」或打开已有的 FlClash 系统代理或 TUN。 |

**为什么 curl 成功，浏览器仍超时？** 两者可能使用不同的连接、协议、代理、缓存或扩展。TCP 建连和系统读取首页都不能证明浏览器读到了仓库。临时 Edge 独立于你的日常配置，也无法保证已打开的窗口、登录状态或其他仓库一定可用。

- 先看第一行的 IP 和状态，点「复测 Edge」即可用当前映射重新检查。日常窗口仍超时，可先保存工作，完整退出 Edge 再打开。直连时可点「换主站 IP」单独换址。
- 如需核对系统路径，可在 PowerShell 运行以下命令。它只对这次请求忽略代理。对照同一时间的第一行 IP，接力时预期显示 `127.0.0.73`。无需更改 DHCP、关闭防火墙或清除登录数据。

```powershell
curl.exe -sS --noproxy "*" --max-time 30 -o NUL -w "ip=%{remote_ip} http=%{http_code} tls=%{time_appconnect} first=%{time_starttransfer} bytes=%{size_download} total=%{time_total}" https://github.com/Morandi-official/Github-Accelarator
```

## 锁定了什么

直连时，每个域名分别选择一个通过验证的公网 IPv4 或 IPv6 地址。下表是全部适用范围。已有手工记录的域名会跳过。只有 `github.com` 可以在 Edge 直连失败后临时试用本机接力。

| 域名 | 作用 | 验证内容 |
| --- | --- | --- |
| `github.com` | 仓库网页、HTTPS Git、获取附件链接 | 公开仓库、首页、Git 服务和实际系统连接。另尝试获取附件跳转 |
| `release-assets.githubusercontent.com` | Release 附件 | GitHub 签发的真实附件链接，读取前 64 KiB 并核对 SHA-256 |
| `api.github.com` | API、备用附件入口 | GitHub API 返回的 JSON |
| `raw.githubusercontent.com` | 原始文件 | 固定版本的 README 和 SHA-256 |
| `github.githubassets.com` | 页面静态资源 | GitHub 图标 |
| `codeload.github.com` | 源码压缩包 | ZIP 文件头 |
| `avatars.githubusercontent.com` | 头像 | 头像图像 |

**找地址。** 直接向 AliDNS、DNSPod、Google Public DNS 发起加密 DNS 查询，保留原域名证书校验。候选来源独立于本机 DNS 和已有 hosts。另有[限期备用记录与地区提示说明](docs/pin-dns.md)，本批备用记录于 2027 年 3 月 14 日 UTC 停用，在线查询继续工作。

**挑地址。** 每个域名最多比较 10 个候选。主站同时最多测试 6 个地址，其他域名各 3 个，候选测试共用 10 个并发名额。新地址必须在两次独立 HTTPS 连接中都取得预期内容。主站分别读取仓库页和首页，并验证 Git 服务。某一步因网络超时或中断失败时，在本轮限时内只重试该步骤一次，优先选取各项一次通过的地址。证书不可信或内容不符时直接淘汰候选。获取附件跳转的速度不参与主站评分。文件域名优先比较两次中较低的样本速度，其他域名主要比较较慢一次收到响应头的用时。第一个合格结果出现后，主站最多再比较约 3.8 秒，其他域名约 1.8 秒。复选时给仍然可用的原地址 15% 的评分优势，减少频繁切换。

**写入后再确认。** 主站临时写入后，程序等待 Windows 更新解析结果，核对按域名连接的目标 IP、证书、HTTP 状态和完整首页 HTML。遇到短暂超时或连接中断时，若仍有时间，等待 200 毫秒后再次检查解析并重连一次。两次请求合计最多 18 秒。解析错误、证书或页面内容校验失败时，撤销该地址，不用浏览器结果覆盖错误。

**系统请求仍然超时。** 如果候选已通过仓库、首页和 Git 探测，只有写入后的系统读取出现网络错误，程序会再试一次真实 Edge。检测前后分别确认 Windows 只解析到该候选，且要求本次 Edge 确实加载了仓库。系统和浏览器都无法确认时，不会把该 IP 显示成验证成功。没有可用主站地址时，新一轮可重新测试临时失败的 IP。手动换掉或因证书、内容错误被拒绝的地址仍会暂避约 3 分钟。

**实测仓库。** 程序用普通用户权限在后台启动已安装的 Microsoft Edge，使用独立的临时配置和 InPrivate，打开本项目的公开仓库。每次最多约 25 秒。检查页面标题和文件列表链接，识别浏览器错误页。无法启动浏览器或无法确认页面内容时，仅保留已通过系统验证的地址。临时进程由 Windows 作业对象管理，结束后清理临时目录。管理员进程仅发起固定检测并接收预定义状态，不接收网址、凭据或网页内容。

**Edge 连接失败时。** 先试其他可用直连 IP，每轮最多换两次。仅因 Edge 失败寻找替代地址时，暂时保留通过候选测试的主站映射。若仍失败，尝试独占监听 `127.0.0.73:443`，临时将 `github.com` 映射到该地址。程序确认 Windows 解析结果后再次用 Edge 检查公开仓库。仅当仓库加载成功且这段时间内接力收到新的服务端握手响应，才保留这条映射。计数反映这段时间的连接总量，不能区分具体进程。端口不可用、解析不符、实测未通过或没有新握手时，尝试退回通过候选测试的公网地址并再次复核。复核仍失败时，恢复主站原解析并等待下一轮。

**接力范围。** 仅接受本机发起、TLS 服务名为 `github.com` 的连接。对可安全重复的 TLS ClientHello，同时尝试最多三个已通过本轮仓库、首页和 Git 探测的主站 IP，选择最先返回 ServerHello 开头的连接。分片、含早期数据等情况只尝试一个 IP。浏览器或 Git 自己完成证书验证。程序不安装证书、不解密 HTTPS，也不会重复发送业务请求。接力不使用远端代理，所有候选都无法响应时仍可能失败。

**持续监测。** 约每 2 秒检查网络和代理，约每 2 分钟复查锁定地址，失败时重新选址，约每 30 分钟重新比较全部域名。单独重试主站的间隔从约 30 秒增至 60 秒，最长 2 分钟。附件也未能锁定时会一并重测。常规复查到期时仍会检查其他域名。切网判断依据本机路由、网卡、源地址和网关等信息。Edge 直连验证通过后约 30 分钟复测，接力或回退后约 10 分钟复测，主站地址变化或手动重新优选时也会检测。若 Windows 报告的信息完全没变，可手动重新优选。

**如何看速度。** 测速使用本项目 v0.3.1 的公开样本，包含建连时间，只用于同一资源的地址比较。程序不读取账号、仓库凭据或浏览记录，不上传测速文件。测速和 Edge 页面加载会产生网络流量，解析服务和 GitHub 能看到请求来源。Git 推送与拉取共用主站 IP，上行未经主动写入测试。出口拥塞、跨网丢包、服务器限速和单连接吞吐都可能影响速度，优选无法保证跑满宽带。

## 对其他网络操作的影响

- 直连时系统主站验证通过后，除 Edge 实测期间外，程序约每 2 秒只读查询 Windows TCP 连接表，仅匹配主站当前 IP 的 443 端口和 Edge、Chrome、Firefox 的进程名。连续 4 次观察到同一条浏览器连接正在等待建立，且未观察到浏览器已建立的连接时，才据此自动换址。程序在内存中短时比较匿名连接标识，不保存或上传连接表、浏览历史或网页内容。此方法看不到浏览器的 TLS 和页面加载结果，也无法判断使用代理、QUIC 或其他 IP 的访问。

- 只管理上述七个精确域名，不修改 DNS 服务器、系统代理、路由表、证书、Git 全局设置或 FlClash 配置。直连优选不监听端口。只有尝试或使用接力时才在本机转发上述主站的 TLS 流量。其他域名保持原解析。网络带宽仍由所有程序共享。
- `hosts` 的作用范围是整台电脑。所有使用 Windows 解析的账户、应用和端口都可能用到这些记录，包括其他网站引用的 GitHub 资源和使用 `github.com` 的 SSH。**试用及使用接力时，`github.com` 的 SSH 22 和其他非 443 端口也指向本机，可能无法使用或遇到本地服务。** 需要 SSH 时建议从一开始就用 `.\ga.exe pin -direct` 禁用接力。已进入接力时点击「退回直连」，本次运行内持续禁用接力，包括切网和暂停后继续。也可以随时暂停优选以撤销全部映射。
- 识别 FlClash v0.9.4 的 Windows 系统代理、默认 PAC 和活动的默认 FlClash TUN 网卡，遇到无法确认的显式代理配置也暂停写入。程序不替你启停 FlClash。仅在应用内指定的代理、自定义网卡名、WPAD 或其他用户的代理配置可能无法识别。关闭代理后仍有 TUN 时会继续暂停。
- 有些应用自行解析域名、缓存 IP 或通过远端代理解析，可能不采用这些映射。已建立的直连连接由应用管理。程序撤销接力时会关闭正在转发的连接，下载或 Git 操作可能需要重试。可先重新打开页面，必要时完全退出并重启该应用。程序不清空全机的 DNS 缓存。

## 常见问题与恢复

| 窗口或现象 | 如何处理 |
| --- | --- |
| 解析不符、解析失败 | 系统尚未使用选中地址或没有返回结果。主站临时记录已撤销，会自动重试。 |
| 主站等待重试、请求超时 | 暂无确认可用的主站 IP。可以等待自动重试或点「重试主站」。 |
| 已跳过 | `hosts` 已有该域名的手工记录，程序会原样保留。可检查原记录是否过期。 |
| 复测失败、Git 未通过 | 同一地址第二次读取失败，或网页可用但 Git 服务未通过。会自动尝试其他地址。 |
| 无候选、未通过、超时、证书失败或内容不符 | 检查校园网认证和系统时间。若所有地址的 TCP、TLS 或实际内容测试都失败，程序不会写入该域名。此时仍可使用原有 FlClash。 |
| 缺下载链接 | 未能从主站或 API 获得有效的 GitHub 附件链接，无法验证下载地址。 |
| 提示账户不同或拒绝授权 | 系统优选需要在有管理员权限的同一桌面账户中运行。可用下方只读测速或兼容模式。 |
| 程序意外结束 | 独立恢复进程会尝试清除锁定。断电或同时终止优选及恢复进程后，用本版重新启动再退出，或关闭所有实例后运行 `.\ga.exe restore`。 |

降级到旧版本前，请先用本版「恢复并退出」。旧版无法识别接力地址。写入位置为 `%SystemRoot%\System32\drivers\etc\hosts`。已有文件首次被修改时会在同目录保留 `hosts.ga-original.bak`。恢复时只移除 `# BEGIN Github-Accelarator` 至 `# END Github-Accelarator` 的管理段，保留其他新旧内容。若管理段被手工改动、文件只读或路径含链接，程序会停止写入。请先备份并检查文件，避免用旧备份覆盖后来添加的配置。

## 可选命令

在解压目录打开 PowerShell。普通浏览和 Git 操作无需运行这些命令。

```powershell
.\ga.exe scan       # 仅测试候选，不写 hosts，不做写入后的系统复核
.\ga.exe pin        # 等同于双击
.\ga.exe pin -direct  # 保留 Edge 实测，仅锁定公网 IP，不尝试本机接力
.\ga.exe restore    # 清理残留记录，需管理员权限
.\ga.exe open       # 明确选择旧版独立浏览器，不写 hosts
```

大文件可额外使用 `.\ga.exe download -j 4 -o 文件名 "公开的 Release 附件直链"` 尝试并行下载和断点续传。普通浏览器下载沿用浏览器自己的连接策略。兼容模式的本机隧道、独立浏览器、下载命令、WARP CSV 和旧版 Android 用法见[详细说明](docs/browser-mode.md)。

## 构建与许可

本版仅打包 Windows x64，使用 Go 标准库。建议使用 Go 1.25 或更高版本运行完整测试，发行构建使用 Go 1.26.12。在 Linux 中运行以下命令，ZIP 位于 `dist/`。

```sh
go test -race ./...
go vet ./...
GOOS=windows GOARCH=amd64 go vet ./...
bash scripts/package.sh
```

基于 [XIU2/CloudflareSpeedTest](https://github.com/XIU2/CloudflareSpeedTest) 的并发测速和排序代码改编，依据 [Leizhenpeng/warp-endpoint-optimizer](https://github.com/Leizhenpeng/warp-endpoint-optimizer) 的端点筛选流程实现双栈优选。使用 GitHub 各自域名的地址，WARP 端点与 Cloudflare CDN 地址不能直接替代它们。详见 [NOTICE.md](NOTICE.md) 和 [GPL-3.0](LICENSE)。
