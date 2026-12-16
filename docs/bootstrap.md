# 主站与 API 的备用地址

下表的 DNS 记录于 2026 年 12 月 14 日核对。最后一条主站地址于 12 月 16 日另行核对，仅用于 [Windows 系统优选](pin-dns.md)。**2027 年 3 月 14 日 00:00 UTC 起停用本批内置记录。** 在支持 `-doh=false` 的命令中，关闭加密 DNS 也会禁用内置候选。

| 查询来源 | 区域提示所用的公共 DNS 网段 | `github.com` | `api.github.com` |
| --- | --- | --- | --- |
| Google DoH | 台湾 HiNet `168.95.1.0/24` | `20.27.177.113` | `20.27.177.116` |
| Google DoH | 韩国 KT `168.126.63.0/24` | `20.200.245.247` | `20.200.245.245` |
| Google DoH | 中国大陆 AliDNS `223.5.5.0/24` | `20.247.166.64` | `20.205.243.168` |
| Google DoH | 无 | `140.82.114.3` | `140.82.114.5` |
| Cloudflare DoH | 无 | `172.182.252.133` | `172.182.252.137` |
| Google DoH | 中国大陆 DNSPod `119.29.29.0/24` | `57.155.223.240` | `20.205.243.168`（重复） |
| 系统 DNS 实测，GitHub `web` 列表单独列出 `20.205.243.166/32` | 无 | `20.205.243.166` | — |

维护时通过 [Google DNS JSON API](https://developers.google.com/speed/public-dns/docs/doh/json) 和 [Cloudflare DNS JSON API](https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/make-api-requests/dns-json/) 查询 A 记录。区域提示用于获得不同答案，无法确定服务器所在地。Windows 自适应查询不发送这些提示。

所有记录均与 [GitHub 官方元数据](https://api.github.com/meta) 的 `web` 或 `api` 网段核对过。[通用列表](../internal/route/probe.go)去重后有 6 个主站地址、5 个 API 地址。[Windows 自适应模式](../internal/route/campus.go)增加了表中最后一个主站地址。程序只使用实际观测过的地址，不从网段推算其他 IP。记录可能提前失效，使用前仍须通过对应域名的 TLS 证书验证。
