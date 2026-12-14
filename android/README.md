# 构建 Android 安装包

适用于 Android 10 及以上的 arm64-v8a 设备。应用内浏览器使用可更新的系统 WebView，网络服务随 APK 安装，不需要单独安装 Go 或 Termux。

## 编译

在 Linux 上准备 Bash、Go、JDK 17 或 21、Android SDK Platform 35、Build Tools 35.0.1、curl、zip、unzip 和 sha256sum。将 `ANDROID_HOME` 指向 SDK 目录，确保 `go`、`java`、`javac` 和 `jar` 可执行。在项目根目录运行

```sh
bash android/build.sh
```

默认生成 `build/android/github-accelarator-unsigned.apk`，可通过 `OUT` 改变输出目录。未签名的包不能直接安装。首次构建从 Google Maven 下载 AndroidX 依赖，之后使用 `$OUT/deps` 缓存。每次构建都会检查 SHA-256。

- `go run . hosts` 生成 Android 与本地代理共用的域名清单。
- Go 核心以 arm64 PIE 可执行文件形式打包为 `lib/arm64-v8a/libga.so`。Android 安装器解压后，应用从自身的 `nativeLibraryDir` 启动服务。
- Java 代码依赖 AndroidX WebKit 1.12.1 和 Core 1.1.0 的 `Pair` 和 `ObjectsCompat`。Annotation 1.3.0 只参与编译。APK 的 `assets` 目录包含许可证。
- 脚本使用 `zipalign -P 16` 检查原生文件的位置。更新版本时请同时修改清单中的 `versionName` 和递增的 `versionCode`。

## 签名

已有发布密钥时，设置 `KEYSTORE` 为仓库外的密钥库文件路径，`KEY_ALIAS` 为密钥别名。通过安全的环境变量注入 `KS_PASS`，私钥密码不同时另设 `KEY_PASS`。再次运行构建脚本会生成并验证 `$OUT/github-accelarator.apk`。不要将密钥或密码放入仓库、日志或发布附件。

请妥善备份签名密钥。使用不同密钥重新构建的 APK 通常无法覆盖安装原版本。可用 SDK Build Tools 检查签名证书

```sh
"$ANDROID_HOME/build-tools/35.0.1/apksigner" verify --verbose --print-certs build/android/github-accelarator.apk
```
