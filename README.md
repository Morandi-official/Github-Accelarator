# Github-Accelarator v0.2.1

这里保存 v0.2.1 发布文件与校验清单。对应的完整源码、许可和构建脚本在 [v0.2.1 源码标签](https://github.com/Morandi-official/Github-Accelarator/tree/v0.2.1)，安装说明见 [README](https://github.com/Morandi-official/Github-Accelarator/blob/v0.2.1/README.md)。

Windows 10/11 的 Intel 或 AMD 电脑请选择 windows-amd64.zip。安卓 10 及以上的 64 位 ARM 手机可安装 android-arm64.apk。校验文件使用 SHA-256。

如果校园网无法连接 Release 下载域名，可用以下命令获取同一份安装包。解压前请核对[发布页](https://github.com/Morandi-official/Github-Accelarator/releases/tag/v0.2.1)上的校验值。

```powershell
git clone --depth 1 --single-branch --branch packages/v0.2.1 https://github.com/Morandi-official/Github-Accelarator.git GA-0.2.1
Get-FileHash .\GA-0.2.1\*windows-amd64.zip -Algorithm SHA256
```

Windows 解压后双击 Campus.cmd 直连，双击 ga.exe 自动跟随 FlClash。
