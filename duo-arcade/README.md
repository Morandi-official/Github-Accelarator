# 智齿组合

面向两位玩家的 Android 游戏合集，1.2.1 共收录 18 款游戏。该子目录独立使用 Node.js、Canvas、Web Audio 和 Android WebView，不修改仓库根目录的客户端，也不依赖网盘服务运行。

两台手机安装同一版 APK，房主选游戏并创建房间，把六位房间码发给好友。双方确认准备后开始。单人练习可离线运行，长篇合作关卡分开保存练习和联机进度。联机记录跟随房主设备的随机身份，清除数据或卸载前请留意。房间码仅适合私下分享。

- 横屏合作有《城邦争霸》《浮光群岛》《灯影物语》《镜界双旅》《协作送餐》《星海双翼》，另有横屏赛车《漂移竞速》。
- 竖屏可选气垫冰球、双人推箱、坦克对战、双人守塔、星轨弹射、雾港海战、翻牌配对、森林小店、连线解谜、节奏合奏、云上领地。
- 服务器以 30 Hz 更新对局，按各自可见的信息生成快照。实时游戏使用本地操作反馈，WebSocket 增量帧丢失时请求完整快照。断线通常保留席位 90 秒。

## 城邦争霸双人战役

1.2.1 将仓库中的《城邦争霸中文版.swf》适配为横屏双人合作战役。两台设备均需更新。创建房间后，房主选战役和关卡，两位领主在战役地图上各选出战阵营，也可以用相同的阵营。练习模式由电脑操控另一军。

- 首次进入时播放中文序章，可跳过或在战役选择页重看。完成西境公国的前两关，即可开启猩红部落和冰谷教团两条战役。三条战役各有八关，亡灵帝国保留为敌军。
- 点己方据点招募。城镇可招步兵、弓兵，城堡还能招骑兵和攻城器械，魔法塔可招步兵和法师。点空地建农场、矿井或方尖碑。两人共享据点与设施，各管金币、魔法和军队，宝箱的 500 金币平分。
- 点道路、敌城或宝箱调动全军。可从军队栏单选小队，也能把小队拖向目标。选己方据点后点驻守，部队会帮助重建。点法术后再点战场确定位置。首两关的骑士引导可收起。
- 占领全部据点获胜。四分钟内获金章，七分钟内获银章，之后为铜章。重玩仍可获得经验，保留最快纪录。每次提升爵位各获得三点，王座厅内可查阅敕令的各级效果，也可重置自己当前阵营的点数。
- 战役经验分开计算。敕令按战役、席位和出战阵营分别保存，徽章按席位记录。实时重连恢复对局，离开后续玩从关首开始。1.1.0 存档保留关卡访问权，按有记录的进度换算经验。旧版临时卡牌无法逐项转成敕令，缺失的通关时间不计作奖章。
- 本作按可用宽高和旋转角度换算触点，地图保持 4∶3 比例，额外宽度用于军令与战况。其他游戏沿用原有布局。

原作《Takeover》由 IriySoft 制作。使用 JPEXS FFDec 读取用户提供的 SWF 场景、脚本和符号。原作内容的权利归原权利人，转发或另行发布前请确认授权。

- 原版序章的 1,036 帧画面单独封装在 `web/art/conquest/prologue.webm`。去掉原英语文字层，按原时间点绘制中文。选关、敕令、徽章、兵种、法术与教学使用中文。
- `web/games/conquest/library.js` 收录地图节点、弯道及部队数据，`original.js` 收录爵位阈值、技能树、奖励、敌方配置与地图坐标。图集、场景、音乐、音效位于 `web/art/conquest/`。
- 战役与战斗逻辑在 `campaign.js` 和 `rules.js` 中，服务端与练习模式共用。战斗按 100 毫秒推进，服务器以 30 Hz 处理输入与快照。旧版客户端仍能玩其他游戏，使用本作需在首次握手时发送 `conquest: 3`。
- 安装包无需 Flash。战斗、寻路、敌方调度、触控和双人同步经过重写，和 Flash 的时序及个别数值表现会有差异。没有读取原 Flash 本地存档的功能。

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
