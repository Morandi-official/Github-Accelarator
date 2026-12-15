# Github-Accelarator v0.4.1 · Windows x64 备用下载

本分支保留 [v0.4.1](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.4.1) 的 Windows x64 发行包和 SHA-256 校验清单。源码、使用范围与恢复方法见[版本标签](https://github.com/Morandi-official/Github-Accelarator/tree/v0.4.1)。Android 保留 v0.3.1。

若附件服务器无法访问，可以用 Git 获取同一份文件。

```powershell
git clone --depth 1 --single-branch --branch packages/v0.4.1 https://github.com/Morandi-official/Github-Accelarator.git GA-0.4.1
Get-FileHash .\GA-0.4.1\*windows-amd64.zip -Algorithm SHA256
```

核对发布页的 SHA-256 后解压，双击 `ga.exe` 并用当前账户同意管理员权限。程序会按域名临时写入系统 hosts。关窗恢复。日常浏览和 Git 无需专用窗口。
