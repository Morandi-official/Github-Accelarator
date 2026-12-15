# 首页与 API 的备用地址

2026 年 12 月 14 日核对。直连时，若校园网只能解析到一个反复超时的地址，程序可从下表中选取同域名的其他地址尝试连接。**2027 年 3 月 14 日 00:00 UTC 起自动停用本批记录**。关闭 DoH 也会禁用内置候选。

| 查询来源 | 区域提示所用的公共 DNS 网段 | `github.com` | `api.github.com` |
| --- | --- | --- | --- |
| Google DoH | 台湾 HiNet `168.95.1.0/24` | `20.27.177.113` | `20.27.177.116` |
| Google DoH | 韩国 KT `168.126.63.0/24` | `20.200.245.247` | `20.200.245.245` |
| Google DoH | 中国大陆 AliDNS `223.5.5.0/24` | `20.247.166.64` | `20.205.243.168` |
| Google DoH | 无 | `140.82.114.3` | `140.82.114.5` |
| Cloudflare DoH | 无 | `172.182.252.133` | `172.182.252.137` |
| Google DoH | 中国大陆 DNSPod `119.29.29.0/24` | `57.155.223.240` | `20.205.243.168`（重复） |

维护时通过 [Google DNS JSON API](https://developers.google.com/speed/public-dns/docs/doh/json) 和 [Cloudflare DNS JSON API](https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/make-api-requests/dns-json/) 分别查询两个域名的 A 记录。区域提示无法确定服务器所在地。独立浏览器模式不会在 DoH 请求中添加本机地址或区域提示。[系统优选模式](pin-dns.md)还会用固定的公共 DNS 网段补查首页和 API，不会把本机地址填入提示。

每条记录都已与 [GitHub 官方元数据](https://api.github.com/meta) 的 `web` 或 `api` 网段核对。[代码](../internal/route/probe.go) 只收录实际解析到的地址，去重后首页 6 个，API 5 个。DNS 记录随时可能改变，内置期限也不代表记录有效期。候选地址须通过对应域名的 TLS 证书验证才能用于转发，能否连接仍取决于当前网络。
