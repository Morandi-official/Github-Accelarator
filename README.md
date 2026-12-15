# Github-Accelarator

**在 Windows 10 / 11 x64 上临时锁定可用的 GitHub IP。** 连上校园网后双击 `ga.exe`，保持窗口运行。照常用自己的浏览器、IDE 和 Git 打开仓库、下载 Release、执行 HTTPS 拉取和推送。无需专用 Edge 窗口、启动脚本或重新登录 GitHub。

[下载 Windows x64 版](https://github.com/Morandi-official/Github-Accelarator/releases/download/v0.4.0/Github-Accelarator-v0.4.0-windows-amd64.zip) · [Raw 备用下载](https://raw.githubusercontent.com/Morandi-official/Github-Accelarator/packages/v0.4.0/Github-Accelarator-v0.4.0-windows-amd64.zip) · [发布说明与 SHA-256](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.4.0) · [Android 保留 v0.3.1](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.3.1)

## 如何使用

1. 完成校园网登录。升级时先关掉旧版启动的浏览器和控制台。解压 ZIP，双击 **ga.exe**，用当前 Windows 桌面账户同意管理员授权。程序需要权限才能更新系统 `hosts`。Windows 程序未做 Authenticode 签名，运行前可用 `Get-FileHash .\*windows-amd64.zip` 对照发布页核验。
2. 看窗口中的 **github.com**。显示「已锁定」就可以在平时的浏览器里访问 [项目仓库](https://github.com/Morandi-official/Github-Accelarator)，Git 继续用原命令。下载 Release 附件还要看 **release-assets.githubusercontent.com**。这两项通过后无需等待其他域名。
3. 可以最小化窗口。换网络时程序会撤销旧记录并重新优选，卡顿时也可以点「重新优选」。打开 FlClash 系统代理或 TUN 后自动撤销锁定，恢复直连后自动重测。
4. **暂停或关窗就恢复原解析**。关闭窗口会退出程序。下次需要时再双击，不安装常驻服务或开机启动项。

![Windows 原生窗口示例，地址和速度为演示数据](docs/pin.png)

## 锁定了什么

程序按域名分别选择一个通过验证的公网 IPv4 或 IPv6 地址。下表是全部适用范围。只给测试通过且没有手工记录的域名写入映射。

| 域名 | 作用 | 验证内容 |
| --- | --- | --- |
| `github.com` | 仓库网页、HTTPS Git、获取附件链接 | 公开仓库页面和 Git 服务响应，同时尝试获取附件跳转 |
| `release-assets.githubusercontent.com` | Release 附件 | GitHub 签发的真实附件链接，读取前 64 KiB 并核对 SHA-256 |
| `api.github.com` | API、备用附件入口 | GitHub API 返回的 JSON |
| `raw.githubusercontent.com` | 原始文件 | 固定版本的 README 和 SHA-256 |
| `github.githubassets.com` | 页面静态资源 | GitHub 图标 |
| `codeload.github.com` | 源码压缩包 | ZIP 文件头 |
| `avatars.githubusercontent.com` | 头像 | 头像图像 |

**找地址。** 直接向 AliDNS、DNSPod、Google Public DNS 发起加密 DNS 查询，保留原域名证书校验。候选来源独立于本机 DNS 和已有 hosts。另有[限期备用记录与地区提示说明](docs/pin-dns.md)，本批备用记录于 2027 年 3 月 14 日 UTC 停用，在线查询继续工作。

**挑地址。** 每个域名最多比较 10 个候选，同时最多测试 3 个地址。新地址必须在两次独立 HTTPS 连接中都取得预期内容。主站还需通过 Git 读取测试。文件域名优先比较两次中较低的样本速度，其他域名主要比较较慢一次收到响应头的用时。第一个合格结果出现后再比较约 1.8 秒。复选时给仍然可用的原地址 15% 的评分优势，减少频繁切换。

**持续监测。** 约每 2 秒检查网络和代理，约每 2 分钟复查锁定地址，失败时重新选址，约每 30 分钟重新比较全部域名。主站或附件没有可用地址时，等待 30 秒至 2 分钟后重试。切网判断依据本机路由、网卡、源地址和网关等信息。若 Windows 报告的信息完全没变，可手动重新优选。

**如何看速度。** 测速使用本项目 v0.3.1 的公开样本，包含建连时间，只用于同一资源的地址比较。程序不读取账号、仓库凭据或浏览记录，不上传测速文件。测速会产生少量网络流量，解析服务和 GitHub 能看到请求来源。Git 推送与拉取共用主站 IP，上行未经主动写入测试。出口拥塞、跨网丢包、服务器限速和单连接吞吐都可能影响速度，优选无法保证跑满宽带。

## 对其他网络操作的影响

- 只管理上述七个精确域名，不修改 DNS 服务器、系统代理、路由表、证书、Git 全局设置或 FlClash 配置。默认模式不开本地代理端口，不转发、解密或记录应用流量。其他域名保持原解析。网络带宽仍由所有程序共享。
- `hosts` 的作用范围是整台电脑。所有使用 Windows 解析的账户、应用和端口都可能用到这些记录，包括其他网站引用的 GitHub 资源和使用 `github.com` 的 SSH。只验证 HTTPS，SSH、LFS、其他域名和私有仓库登录需要各自的网络及权限。可暂停优选来排查影响。
- 识别 FlClash v0.9.4 的 Windows 系统代理、默认 PAC 和活动的默认 FlClash TUN 网卡，遇到无法确认的显式代理配置也暂停写入。程序不替你启停 FlClash。仅在应用内指定的代理、自定义网卡名、WPAD 或其他用户的代理配置可能无法识别。关闭代理后仍有 TUN 时会继续暂停。
- 有些应用自行解析域名、缓存 IP 或通过远端代理解析，可能不采用这些映射。已有连接不会强制断开。可先重新打开页面，必要时完全退出并重启该应用。程序不清空全机的 DNS 缓存。

## 常见问题与恢复

| 窗口或现象 | 如何处理 |
| --- | --- |
| 已跳过 | `hosts` 已有该域名的手工记录，程序会原样保留。可检查原记录是否过期。 |
| 复测失败、Git 未通过 | 同一地址第二次读取失败，或网页可用但 Git 服务未通过。会自动尝试其他地址。 |
| 无候选、未通过、超时、证书失败或内容不符 | 检查校园网认证和系统时间。若所有地址的 TCP、TLS 或实际内容测试都失败，程序不会写入该域名。此时仍可使用原有 FlClash。 |
| 缺下载链接 | 未能从主站或 API 获得有效的 GitHub 附件链接，无法验证下载地址。 |
| 提示账户不同或拒绝授权 | 系统优选需要在有管理员权限的同一桌面账户中运行。可用下方只读测速或兼容模式。 |
| 程序意外结束 | 独立恢复进程会尝试清除锁定。断电或同时终止两个进程后，重新启动程序再退出，或关闭所有实例后运行 `.\ga.exe restore`。 |

写入位置为 `%SystemRoot%\System32\drivers\etc\hosts`。已有文件首次被修改时会在同目录保留 `hosts.ga-original.bak`。恢复时只移除 `# BEGIN Github-Accelarator` 至 `# END Github-Accelarator` 的管理段，保留其他新旧内容。若管理段被手工改动、文件只读或路径含链接，程序会停止写入。请先备份并检查文件，避免用旧备份覆盖后来添加的配置。

## 可选命令

在解压目录打开 PowerShell。普通浏览和 Git 操作无需运行这些命令。

```powershell
.\ga.exe scan       # 只测试，不写 hosts，不需要管理员权限
.\ga.exe pin        # 等同于双击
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
