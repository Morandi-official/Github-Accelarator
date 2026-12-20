# 智齿组合

面向两位玩家的 Android 游戏合集，1.1.0 共收录 18 款游戏。该子目录独立使用 Node.js、Canvas、Web Audio 和 Android WebView，不修改仓库根目录的客户端，也不依赖网盘服务运行。

两台手机安装同一版 APK，房主选游戏并创建房间，把六位房间码发给好友。双方确认准备后开始。单人练习可离线运行，长篇合作关卡分开保存练习和联机进度。联机记录跟随房主设备的随机身份，清除数据或卸载前请留意。房间码仅适合私下分享。

- 横屏合作有《城邦争霸》《浮光群岛》《灯影物语》《镜界双旅》《协作送餐》《星海双翼》，另有横屏赛车《漂移竞速》。
- 竖屏可选气垫冰球、双人推箱、坦克对战、双人守塔、星轨弹射、雾港海战、翻牌配对、森林小店、连线解谜、节奏合奏、云上领地。
- 服务器以 30 Hz 更新对局，按各自可见的信息生成快照。实时游戏使用本地操作反馈，WebSocket 增量帧丢失时请求完整快照。断线通常保留席位 90 秒。

## 城邦争霸双人战役

两人各选阵营和首发兵种，可以选相同的组合。房主可从三条战役的任一关开始，一条战役共八关。初征适合熟悉地图，协战默认开启敌军回防和增援，苦战还有精锐和多路反扑。单人练习可由电脑控制另一路。

- 点敌城下令，点己方城市设置出兵点。招募、编队和升阶各自控制，城池和领地设施由两人共享。两路在同一城持续造成伤害可破盾，攻城器械也能穿透护盾。
- 占领全部城市后，双方各选一道可叠加的敕令，进入下一关。战役终关直接结算。断线重连会回到原对局，离开后选继续战役会恢复到关首或待选敕令处。
- 仅本作启用动态横屏布局。地图保持原始 4∶3 比例，额外宽度分配给两侧军令和战况。客户端按实际可用宽高与画布旋转换算触点。
- 原作《Takeover》由 IriySoft 制作。项目中的《城邦争霸中文版.swf》提供了地图、路网、兵种数值、建筑与部队动画、音乐和音效。提取时用 JPEXS FFDec 读取符号、帧和脚本，地图数据见 `web/games/conquest/library.js`，图集和音频见 `web/art/conquest/`。原作内容的权利归原权利人。发布、再分发前请确认所需授权。
- 游戏运行时无需 Flash。双人战斗、敌军调度、经济和存档由本项目重新实现，未导入原 Flash 的单人存档、剧情流程或全部升级机制。两端需安装支持本模式的版本。

## 开发和回归

从本目录运行。使用 Node.js 22 或更新版本、Python 3.11+、Linux x86_64。

```sh
npm ci
node tools/registry.mjs --release
node tests/conquest.mjs
node tests/rooms.mjs
node tests/wire.mjs
node tools/server-build.mjs
node server/main.mjs
```

在另一个终端运行 `python3 -m http.server 4315 --bind 127.0.0.1 --directory web`。用两个独立的浏览器配置文件访问 `http://127.0.0.1:4315/`。默认使用本机 4316 端口。开发页面会暴露调试接口，切勿直接对外发布。未渲染录音时，配乐系统仍能生成动态伴奏。自动触控测试还需要 Playwright、websockets 和 /usr/bin/chromium。

## 高音质曲库

首次构建需要 curl、Python 的 numpy 和 scipy，以及支持 libvorbis 的 FFmpeg。安装依赖后先生成曲库。每个场景的主题、和弦、节奏与配器在 `tools/music/` 中。构建工具会对照上游清单校验所需 WAV 采样，并生成 30 个场景的 172 首曲目和变奏。渲染文件不入库。

```sh
python3 tools/samples.py
python3 tools/music/music.py all
python3 tools/music/index.py
```

管弦乐采样与 SFZ 映射来自 [Versilian Studios 的 VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/)，采用 CC0。采样下载自该项目 [1.1.0](https://github.com/sgossner/VSCO-2-CE/tree/1.1.0)。本项目的插画和头像使用生成式图像工具及矢量绘制，游戏中的运动、碰撞和状态由代码驱动。

## 配置与打包

自行部署时需要已配置 TLS 的游戏主机、匹配主机名的服务端证书以及对应的公开 CA 证书。示例脚本不会上传密钥。生产客户端只加载包内页面并连接指定 WSS 主机。请使用近期版本的 Android System WebView。

在 Linux 下准备 JDK 17、OpenSSL、zip、unzip、curl。将 Eclipse ECJ 3.41.0 放入 tools 后，从独立构建目录生成 APK 和服务端。

```sh
(cd tools && bash fetch-sdk.sh)
curl -fL https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.41.0/ecj-3.41.0.jar -o tools/ecj.jar
python3 tools/service.py YOUR_HOST /path/to/public-ca.pem
cd lab/configured
mkdir -p lab release
node tools/registry.mjs --release
node tools/app-build.mjs
bash tools/android-shell.sh "$PWD/lab/assets"
bash tools/sign.sh release/DuoPlay.apk
node tools/server-build.mjs
```

`tools/service.py` 复制限定目录到 lab/configured 并替换占位主机名。首次签名会在该目录下的 android/private 生成独立密钥和随机密码。请妥善离线备份密钥，后续更新需要使用同一密钥。此目录和部署凭据均不进版本库。

将 lab/host 中的 cjs 模块一起安装到自己的服务器，保持版本匹配。生产进程读取 CREDENTIALS_DIRECTORY 下的 server.pem 和 server.key，STATE_DIRECTORY 用于存档。可参考 deploy/duo-arcade.service 配置 systemd，按实际环境修改 Node 路径、工作目录及证书位置。健康检查地址为 /v1/health，同一服务的 /v1/play 接收加密 WebSocket。生产版只接受本应用 WebView 的来源标识，该检查无法代替账号认证。

构建后可用 `APK=release/DuoPlay.apk python3 tests/apk-flow.py` 从包中读回各资源进行浏览器回归。先启动本机 4316 对局服务，并建立 inspections 目录。该测试将网络连接送到本机测试服务，硬件性能和跨网延迟仍需用实际 Android 设备验证。

