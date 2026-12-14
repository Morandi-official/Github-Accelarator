# 来源与许可证

Github-Accelarator © 2026 Morandi-official，按 GNU GPL 3.0 发布。完整许可证见 [LICENSE](LICENSE)。本项目与 GitHub、Cloudflare、FlClash 及上游作者没有官方关联。

- **XIU2 / CloudflareSpeedTest**，上游提交 [50b42c7](https://github.com/XIU2/CloudflareSpeedTest/tree/50b42c7f95cfb06413740ce6e1967578ebe63380)，GPL-3.0。2026-12-14 由 Morandi-official 改编。保留了 [utils/csv.go](https://github.com/XIU2/CloudflareSpeedTest/blob/50b42c7f95cfb06413740ce6e1967578ebe63380/utils/csv.go) 的 PingDelaySet 排序逻辑，修改为可同时处理 TLS 连接失败比例和 WARP 端点丢包率。将 [task/tcping.go](https://github.com/XIU2/CloudflareSpeedTest/blob/50b42c7f95cfb06413740ce6e1967578ebe63380/task/tcping.go) 的限并发、多次测量和成功样本平均耗时机制用于按域名校验的 TLS 握手。改动见 internal/rank 和 internal/route。
- **Leizhenpeng / warp-endpoint-optimizer**，上游提交 [ea6315e](https://github.com/Leizhenpeng/warp-endpoint-optimizer/tree/ea6315ee6b046a1598da16cac73fdc603072954c)。上游 [说明](https://github.com/Leizhenpeng/warp-endpoint-optimizer/blob/ea6315ee6b046a1598da16cac73fdc603072954c/readme.md) 声明 MIT，该快照未附独立 LICENSE。本项目依据其工作流程独立实现 Go 版 IPv4/IPv6 选择、过滤超时、按丢包和时延排序、去重、取前十与使用首选端点。GitHub 的首选地址只用于本机隧道。已有 WARP CSV 仅供分析，不写入系统配置。未复制或分发上游脚本，也不下载执行其第三方测速程序。
- **chen08209 / FlClash**，兼容 [v0.9.4](https://github.com/chen08209/FlClash/tree/89791d7c11978bf9b580ba71bffcb00506a17659)，GPL-3.0。2026-12-14 由 Morandi-official 在 internal/winproxy 中实现 Windows 代理识别。PAC 格式匹配和测试样例依据上游 [lib/models/config.dart](https://github.com/chen08209/FlClash/blob/89791d7c11978bf9b580ba71bffcb00506a17659/lib/models/config.dart#L42-L49) 的默认脚本，代理入口依据 [Windows 代理实现](https://github.com/chen08209/FlClash/tree/89791d7c11978bf9b580ba71bffcb00506a17659/plugins/rust_api/rust/src/proxy)。未捆绑 FlClash 客户端。
- Go 标准库和运行时使用 [Go 许可证](https://go.dev/LICENSE)。二进制发行包附带对应许可证。
- Android APK 内含 AndroidX WebKit 1.12.1 与 AndroidX Core 1.1.0 的 Pair 和 ObjectsCompat 类，Copyright The Android Open Source Project，Apache License 2.0，见 APK 的 assets/AndroidX-LICENSE.txt。

对应源码与构建脚本位于 [Morandi-official/Github-Accelarator](https://github.com/Morandi-official/Github-Accelarator)，每次发行的源码可在同一 Release 的 Source code 中获取。
