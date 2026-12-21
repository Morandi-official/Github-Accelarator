# 智齿组合

**1.5.0 (12)** 将双人观影、视频通话和 6 款双人游戏放在同一个房间里，支持 Android 8.0 及以上版本。该子目录独立使用 Node.js、Canvas、Web Audio 和 Android WebView，不修改仓库根目录的客户端，也不依赖网盘服务运行。

两台手机安装同一版 APK。房主选游戏并创建房间，把六位房间码发给好友。双方确认准备后开始。单人练习可离线运行，长篇合作关卡分开保存练习和联机进度。联机记录跟随房主设备的随机身份，清除数据或卸载前请留意。房间码仅适合私下分享。

| 游戏 | 布局 | 玩法 |
| --- | --- | --- |
| 星海双翼 | 横屏 | 双机闯过六重天空，搭配强化模块、救援队友、合击首领 |
| 双人守塔 | 竖屏 | 协守八座城堡，组合冰火塔、叠加符文，或开启六波速战 |
| 漂移竞速 | 横屏 | 在六条赛道上比拼漂移与氮气加速，可连跑三站杯赛 |
| 城邦争霸 | 横屏 | 自选阵营并肩作战，攻略三条战役共 24 关 |
| 双刃战士 | 横屏 | 近身连击、跳跃和必杀技，合作闯过 12 关 |
| 坏蛋冰淇淋 | 横屏 | 造冰和破冰，躲开怪物，在 40 关中收集水果 |

本版 APK 和生产房间服务仅包含上表六款游戏。其余 14 款的历史源码仍保留在 GitHub 仓库中。旧版客户端仍可按原协议进入兼容的在架游戏，尝试创建已下架游戏的房间会收到下架提示。使用通话和新版街机界面时请两人一起更新。

房间服务器以 30 Hz 推进对局。除下文两款街机外，服务器按双方各自可见的信息生成游戏快照。实时游戏使用本地操作反馈，WebSocket 增量帧丢失时请求完整快照。断线通常保留席位 90 秒。

## BT 一起看

BT 0.9.45 的启动声明限定学习研究用途，并要求在安装后 24 小时内卸载。请先确认适用范围。研究版使用独立的应用 ID `cn.twoplay.arcade.watch`，可与游戏版共存。两版存档互相独立，卸载研究版会清除它自己的本地数据。项目未获得第三方程序的公开再分发许可。

1. 双方在同一版「智齿组合·研究版」打开「BT 一起看」，先各自点「单独打开 BT」，阅读原始启动声明并自行决定是否接受。需要登录时在这里完成，点左下角状态条退出 BT。
2. 房主创建房间，把房间码私下发给搭档。两人都进房后可以先开视频通话，收起小窗，再点「BT 一起看」发出邀请。
3. 搭档点「加入观影」后，房主的内置 BT 横屏打开。支持浏览、搜索、选择视频和切换分集。点左下角状态条可以显示方向键、确定和返回，方便操作电视端菜单。
4. 点播时由房主播放、暂停、拖动或调整倍速。搭档点状态条可「重新跟随」。任一方都能结束一起看并回到房间。保持应用在前台，掉线后需重新邀请。

### 共享哪些内容

- 浏览时，房主的推荐、动态、收藏、搜索词和选片结果可能会显示给搭档。使用「暂停共享」可临时停发。账号页、历史、设置、登录提示和未识别页面有自动遮挡，无法保证识别每个含有个人信息的弹窗。请在分享前完成敏感操作。
- 应用只绘制允许的 BT 原生内容视图，排除悬浮通话控件。服务端仅对已同意的两席中继，不把浏览画面或片号写入存档。客户端使用加密连接，房间服务可以读取中继数据。
- 两端各自使用本机的 BT 登录状态与平台权限。房间传递公开的片号、分集号和播放状态。无法播放时请检查双方的网络、地区和账号权限。课程、下载、任意外链和广告不参与同步。直播会跟随进入同一房间。双方的直播流都提供有效节目时间时，客机可小幅调速，缓冲不足时不加速。直播进度仍可能相差数秒。
- BT 0.9.45 的电视端交互可能与普通手机播放器不同。投屏接收、局域网插件服务、离线下载、安装更新及后台播放不属于本次集成功能。请勿直接用其他版本替换原始输入文件。

### 延迟和带宽

浏览时只传操作坐标容易点开不同视频，因为两人的推荐和排序会变化。为保留房主视角，滚动时采用有上限的 JPEG 画面，重复画面在收到确认后省略，遇到拥塞降分辨率并丢弃过时画面。进入播放页后停止上传预览图，两端分别从平台取流。视频通话仍消耗独立带宽。

两端通过房间服务的时钟对齐进度。客户端优先采用近期往返时间较低的样本，估算播放状态到达时的进度。进度差小时逐步调整客机速率，拖动、暂停或缓冲后偏差较大时重新定位。相同的房间协议兼容旧版游戏，但一起看需要双方都升级。

[播放器适配与延迟测试](BT.md) 记录了播放事件、直播校时的适用条件和仿真数据。

参考 [BT](https://github.com/chinasoul/BT)、[星靛同屏](https://www.niknight.cn/)、[Syncplay](https://github.com/Syncplay/syncplay)、[VideoTogether](https://github.com/VideoTogether/VideoTogether) 和 [LiveKit](https://github.com/livekit/livekit)。本项目仅包含适配器和自用构建工具，不包含第三方 BT 安装包、反编译源码或用户的登录信息。第三方程序和平台内容的权利归各自权利人，分发前请取得相应许可。


## 语音和视频通话

两人都安装 1.4.0 或更新版本并加入同一房间后，在房间或对局菜单点「语音与视频」，再选「语音通话」或「视频通话」。收到视频邀请时可以只用语音接听，也可以拒绝。邀请约 45 秒后超时。单人练习没有通话入口。

- 通话时常用的四个操作为麦克风、视频、更多和挂断。点「更多」可以翻转镜头、关闭对方声音、选择发送画质或分别调节游戏和通话音量。收起后可拖动小窗，轻点展开。选游戏、换游戏或再来一局时可以继续聊。切到后台、退出房间或掉线会结束通话，重连后需重新邀请。
- 「通话音量」和「游戏音量」可以分别拖动调整。听不清队友时，可先调低游戏音量。调整自己听到的音量不会改变对方的播放音量，若要停止向对方传送语音，请点「静音」。
- 「发送画质」控制自己发出的画面。默认自动调整，也可选省流、流畅、清晰或高清，分别以 180p、360p、540p、720p 为上限。实际画质受设备、网络和编码能力影响。两款街机还要传游戏画面，网络吃紧时建议用语音或省流。
- 只有主动发起或接听时才请求麦克风，选择视频或在通话中开启视频时才请求摄像头。来电页面不会自行开启设备。拒绝权限仍可玩游戏，禁用相机后可改用语音。永久拒绝后可在 Android 应用权限设置中重新开启。
- 安卓端的 `MainActivity.java` 和 `CallMedia.java` 只处理当前前台、本地应用页面的采集请求，分别检查用户操作和系统授权。通话使用系统通信音频模式，结束时释放采集并恢复音频设置。清单中的 `MODIFY_AUDIO_SETTINGS` 用于选择音频路由。游戏无需麦克风或摄像头硬件，Flash 子页面禁止录音和使用相机。

### 通话如何传输

`web/calls/phone.js` 管理通话、媒体轨道和连接，`view.js` 与 `phone.css` 负责界面，`relay.js` 处理中继编解码。客户端通过房间连接声明 `call: 1`。`server/network.mjs` 和 `server/hub.mjs` 负责连接、邀请和信令，按房间、两席连接和通话 ID 校验转发，接听前不转发媒体。

1. 优先尝试 WebRTC 设备直连。未配置第三方 STUN 或 TURN 服务。同一局域网更容易直连，网络隔离或跨运营商时可能需要中继。
2. 直连失败后，自动改用现有游戏服务器的 WSS 连接。客户端优先用 VP8 和 Opus，可按设备能力退回 JPEG 和单声道 PCM。中继分别限制视频和语音流量，拥塞时先丢视频帧。通话窗口显示「设备直连」或「服务器中继」。
3. 生产环境的游戏服务器只需开放 TCP 443。中继的两段连接各自使用 TLS 加密，服务器可读取转发内容，服务端代码不会把通话媒体写入存档。请只邀请信任的人。

## 冰淇淋的四向移动

从 1.4.2 起，角色静止且可移动时，首次读到方向就能起步。原先需要连续三次采样，30 帧每秒时两次额外等待约为 67 毫秒。每格仍走 6 帧，碰撞和施法时间不变。两位玩家独立处理方向，换向会立即释放旧方向。按键同时到达时优先原地施法。单人和联机房主都在本机运行游戏，客机需要房主也升级才能使用新的起步判定。

## 跨网操作延迟

1.5.0 兼容 1.4 系列的游戏房间协议。建议两台设备都升级，优先让到服务器往返时间短且上行稳定的一方建房。游戏中显示的毫秒数仅为本机到房间服务器的往返时间。客机按键要先经服务器到达房主，再由房主执行、编码，经过服务器回到客机解码显示。因此一次可见反馈的网络部分约等于两端的往返时间之和，还要加上逻辑帧、编码、排队和绘制时间。

《双刃战士》和《坏蛋冰淇淋》在通话期间优先使用较平稳的 VP8 恒定码率。设备不支持时先退回原编码模式。视频通话与游戏同时运行时，客户端约每半秒采样一次网络往返时间。相对最近 7 次样本中的最低值，单次增加超过 85 毫秒或连续两次超过 40 毫秒时，客户端会为操作让出带宽。房主的游戏画面以 620 kbps 为目标，发送的通话视频临时限制为省流档。新增拥堵判断至少维持 8 秒，网络恢复后按原设置调整。手动设置仍会保留。没有改动其他四款游戏的数据同步方式。

运行 `python3 tests/stream-delay.py` 可复现对照估算。测试只保存了合成摄像头、语音的相对时间与字节数，以及两款游戏第一关采样帧按相同节奏重新编码后的字节数。每种场景取 8 个探测起始时间，每次模拟 1600 次按键。模型假设游戏和编码可以维持 30 帧，编码耗时 5 毫秒，解码 4 毫秒，显示 60 Hz，语音和视频经过服务器中继。模型按消息先后顺序计算上行和下行队列，近似处理切换码率时的关键帧与摄像头降档，未模拟丢包重传、基站切换、手机过热或操作系统调度。请勿将结果视为两台真机的延迟保证。

## 双人街机

《双刃战士》和《坏蛋冰淇淋》由房主的 Android WebView 使用包内的 Ruffle 0.8.0 运行。请更新系统 WebView，确保支持 WebAssembly 和 WebGL 2。模拟器冷启动前 20 秒的客户端无消息超时为 6.5 秒，之后恢复至 4.1 秒，实际断开连接仍即时处理。两款游戏均采用横屏全屏布局，中央保留完整原始比例，左右空间容纳摇杆和动作键。背景延伸至屏幕边缘，按钮按刘海、挖孔和系统手势区域调整。其余游戏沿用各自布局。

片头后会尝试自动选择人数。若停在菜单，可按以下步骤进入。房主是一号，搭档是二号，单人练习使用原作的单人模式。

- **双刃战士** 共 12 关，分为森林、神殿和冥界三篇。房主点「开始游戏」，双方依次点攻击加入，房主再点右下角「开始游戏」并在地图选关。摇杆控制前后和纵深移动，靠近并面向敌人点攻击，蓄满后按必杀。遇到对白点攻击继续。
- **坏蛋冰淇淋** 共 40 关。房主依次点「点此开吃」「开始游戏」「双人」。双方在左右两列选择不同口味，房主点关卡数字进入。轻点方向走一格，按住连续移动，松手走完当前格。静止时同时按方向和造冰键，可原地朝该方向造冰或击碎整排冰墙，限时内收齐各批水果。

两款游戏的菜单、教学与关卡提示已做简体中文适配。《双刃战士》还翻译了 12 关的 142 处对白和 5 条动态消息。原作标识、专名和部分图像可能仍有外文。计分、通关及重玩由原作处理，不计入合集胜场。房主应保持应用在前台，进程被关闭后无法恢复关卡中的即时状态。

### 双刃战士的手机操作

- 左手在屏幕左侧的摇杆区按下并滑动，落指处就是摇杆中心。持续拉远时中心会跟随手指，松手后摇杆回到待机位置。点击地图仍能选关。
- 在游戏详情或局内菜单点「按键布局」，可试拨左侧摇杆。拖动右侧攻击、跳跃、必杀，放到合适位置后点「保存」。按键太近会退回原位置。想还原时点「恢复默认」再保存。布局跟随本机，双方可独立调整。联机打开菜单时对局仍继续。
- 变成金像或石像时，左、右交替拨动，从左开始四个来回。也可以交替点攻击和跳跃。已生效的挣脱动作不会随时间倒退，但仍要尽快脱身以免生命耗尽。靠近可搬的雕像点攻击拾起，再点一次投掷。
- 「神话小记」里有七则短文，讲述迈达斯、塔洛斯等角色和《奥德赛》里的独眼巨人故事。可在详情或局内菜单阅读。

两位玩家近战时，与敌人站位稍有错开也能命中。纵深指双方在地面上前后错开的距离，须小于下表阈值。原攻击区未碰到敌人时，额外检查武器前方一小段距离，攻击区的上、下边缘也各留出 2 个单位的余量。数值均为游戏内部坐标单位。

| 武器 | 原纵深阈值 | 新纵深阈值 | 前方余量 |
| --- | ---: | ---: | ---: |
| 徒手 | 9 | 10 | 2 |
| 三叉戟 | 10 | 11 | 3 |
| 剑 | 10 | 12 | 4 |
| 斧 | 10 | 13 | 5 |
| 木槌 | 20 | 22 | 5 |
| 狮头锤 | 20 | 24 | 6 |
| 弓、鸡 | 10 | 10 | 0 |

弓和鸡不增加任何余量。新判定只用于玩家对敌人的普通近战，仍需满足原来的攻击时机和朝向。远程投射物、特殊攻击、队友互击和敌人攻击保持原判定。

### 街机联机与延迟

两端共用房主运行的同一个游戏实例。街机同步只发送游戏画布、游戏音轨和操作，不采集手机屏幕或其他应用。可选通话独立传输。房间服务器仅在当前回合的两席之间转发街机内容，帧数据不写入存档。

- 双方握手声明 `flash: 1`。按下、松开与组合键直接发送，服务器不会合并同一帧内的按键。切到后台或掉线时释放输入。搭档重连后请求关键帧。
- 支持 WebCodecs 时优先使用低延迟 VP8，目标上限 30 帧/秒，解码失败时退回 JPEG。音频使用单声道 PCM，关闭一端游戏声音不会修改另一端音轨。通话或网络受压时会降低游戏画面上行码率，积压时优先跳过待发送画面，减少操作排队。
- 手柄上的数字显示本机到房间服务器的往返时间。搭档看到操作结果还需经过服务器转发、房主运行游戏、编码与回传，实际操作延时通常更长。建议由上行网络稳定、设备性能较好的玩家建房。

## 城邦争霸双人战役

本作由仓库中的《城邦争霸中文版.swf》适配为横屏双人合作战役。创建房间后，房主选战役和关卡，两位领主在战役地图上各选出战阵营，也可以用相同的阵营。练习模式由电脑操控另一军。

- 首次进入时播放中文序章，可跳过或在战役选择页重看。完成西境公国的前两关，即可开启猩红部落和冰谷教团两条战役。三条战役各有八关，亡灵帝国保留为敌军。
- 点己方据点招募。城镇可招步兵、弓兵，城堡还能招骑兵和攻城器械，魔法塔可招步兵和法师。点空地建农场、矿井或方尖碑。两人共享据点与设施，各管金币、魔法和军队，宝箱的 500 金币平分。
- 点道路、敌城或宝箱调动全军。可从军队栏单选小队，也能把小队拖向目标。选己方据点后点驻守，部队会帮助重建。点法术后再点战场确定位置。首两关的骑士引导可收起。
- 占领全部据点获胜。四分钟内获金章，七分钟内获银章，之后为铜章。重玩仍可获得经验，保留最快纪录。每次提升爵位各获得三点，王座厅内可查阅敕令的各级效果，也可重置自己当前阵营的点数。
- 战役经验分开计算。敕令按战役、席位和出战阵营分别保存，徽章按席位记录。实时重连恢复对局，离开后续玩从关首开始。1.1.0 存档保留关卡访问权，按有记录的进度换算经验。旧版临时卡牌无法逐项转成敕令，缺失的通关时间不计作奖章。
- 本作按可用宽高和旋转角度换算触点，地图保持 4∶3 比例，额外宽度用于军令与战况。

原作《Takeover》由 IriySoft 制作。使用 JPEXS FFDec 读取用户提供的 SWF 场景、脚本和符号。原作内容的权利归原权利人，转发或另行发布前请确认授权。

- 原版序章的 1,036 帧画面单独封装在 `web/art/conquest/prologue.webm`。去掉原英语文字层，按原时间点绘制中文。选关、敕令、徽章、兵种、法术与教学使用中文。
- `web/games/conquest/library.js` 收录地图节点、弯道及部队数据，`original.js` 收录爵位阈值、技能树、奖励、敌方配置与地图坐标。图集、场景、音乐、音效位于 `web/art/conquest/`。
- 战役与战斗逻辑在 `campaign.js` 和 `rules.js` 中，服务端与练习模式共用。战斗按 100 毫秒推进，服务器以 30 Hz 处理输入与快照。旧版客户端仍能玩其他游戏，使用本作需在首次握手时发送 `conquest: 3`。
- 本作运行时无需 Flash 播放器。战斗、寻路、敌方调度、触控和双人同步经过重写，和 Flash 的时序及个别数值表现会有差异。没有读取原 Flash 本地存档的功能。

## 开发和回归

以下命令从仓库的 `duo-arcade/` 目录用 Bash 运行，推荐 Linux x86_64、Node.js 22 或更高版本、Python 3.11 及以上版本。

### 本地协议和游戏测试

这些测试自行创建本机连接或在内存中运行，无需 APK、游戏服务器证书、相机或麦克风。若之前构建过旧版，可先把旧的 `lab/leanweb/` 和 `lab/configured/lab/assets/` 移到备份位置。打包工具会检查目录中的每个文件，旧游戏资源会让清单校验失败。保留 `lab/configured/android/private/` 中的签名材料。

```bash
npm ci
node tools/registry.mjs --release
node tests/calls.mjs
node tests/stream-priority.mjs
node tests/ice-input.mjs
node tests/blade-input.mjs
python3 tests/stream-delay.py
node tests/flash-room.mjs
node tests/rooms.mjs
node tests/conquest.mjs
node tests/wire.mjs
```

`calls.mjs` 覆盖接听授权、信令、通话隔离、限流、换局和断线。`flash-room.mjs` 验证两款街机的输入、媒体转发和重连。其余三项分别检查房间流程与旧版下架提示、城邦战役和增量快照。

### 双端通话测试

准备 `/usr/bin/chromium`、Python 的 `venv` 模块和下列依赖。Debian 可安装 `chromium`、`python3-venv`、`fonts-noto-cjk` 和 `unzip`。浏览器测试使用模拟摄像头和麦克风。

```bash
python3 -m venv lab/venv
lab/venv/bin/python -m pip install 'Pillow>=10' 'playwright>=1.48' 'websockets>=13'
```

在三个终端中分别运行以下命令。前两个终端保持运行。

1. 启动本机房间服务 `env -u CREDENTIALS_DIRECTORY -u STATE_DIRECTORY node server/main.mjs`。
2. 启动源码页面 `python3 -m http.server 4315 --bind 127.0.0.1 --directory web`。
3. 运行 `lab/venv/bin/python tests/call-flow.py`。脚本分别测试直连和强制中继，检查拒接、音视频接听、画质、换游戏和挂断后的设备释放。截图写入 `inspections/`。

浏览器也可用两个独立的配置文件访问 `http://127.0.0.1:4315/`。本机对局使用 `ws://127.0.0.1:4316/v1/play`。源码页面带有调试接口，不能发布到公网。通话测试依赖该接口，不能把源码页面换成打包后的页面。

### 双人街机中文化

构建时，`tools/flash-assets.mjs` 从本目录读取 `双刃战士_离线启动包_Windows.zip` 和 `坏蛋冰淇淋_44369.swf`，也可用 `DUO_SWF_ROOT` 指定两份原文件所在目录。脚本校验 SHA-256，只从压缩包中读取 `Double_Edged_Offline/game.swf`，不会运行或打包 Windows 启动器。较早的 `双刃战士_14941.swf` 缺少外部关卡，不用于构建。中文化只处理副本。

| 工具 | 处理内容 | 额外依赖 |
| --- | --- | --- |
| `tools/zh/blade/build.py` | 按 `lines.py` 写入对白和动态提示，嵌入 `DuoSpeechSC.font3` | 使用随库字形子集，常规构建只需 Python 标准库 |
| `tools/zh/bladeui/build.py` | 接着替换菜单、教学、按钮、暂停和结算文字 | Pillow、Noto Sans CJK Bold、Noto Serif CJK Bold |
| `tools/zh/blademobile/build.py` | 保留交替挣脱进度 | Python 标准库 |
| `tools/zh/bladehit/build.py` | 按武器调整两位玩家对敌近战的纵深和擦边命中范围 | Python 标准库 |
| `tools/zh/ice/build.py` | 替换动态文字、位图字形和固定教学标签，调整四向起步判定 | Pillow、Noto Sans CJK Bold |

默认字体目录为 `/usr/share/fonts/opentype/noto/`。可用 `BLADE_SANS`、`BLADE_SERIF`、`ICE_FONT` 分别指定字体文件，默认文件为 `NotoSansCJK-Bold.ttc`、`NotoSerifCJK-Bold.ttc`、`NotoSansCJK-Bold.ttc`。仅当修改对白需要添加字形时，才需安装 `fonttools` 并运行 `python3 tools/zh/blade/font.py /usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc`。字体许可在 `tools/zh/blade/OFL.txt`。

以下命令在已安装依赖的终端中构建包含两款中文街机的测试页面，跳过预渲染曲库。保留本机 4316 房间服务，通过 `http://127.0.0.1:4317/` 试玩。

```bash
source lab/venv/bin/activate
node tools/app-build.mjs --lean --lab
python3 -m http.server 4317 --bind 127.0.0.1 --directory lab/leanweb
```

如需单独检查中文化，激活同一虚拟环境后运行以下命令。两次 `verify.py` 分别核对对白与关卡数据、菜单与游戏方法。冰淇淋脚本在构建过程中检查源文件和替换内容。

```bash
mkdir -p lab/zh-check
unzip -p 双刃战士_离线启动包_Windows.zip Double_Edged_Offline/game.swf > lab/zh-check/original.swf
python3 tools/zh/blade/build.py lab/zh-check/original.swf lab/zh-check/story.swf
python3 tools/zh/blade/verify.py lab/zh-check/original.swf lab/zh-check/story.swf
python3 tools/zh/bladeui/build.py lab/zh-check/story.swf lab/zh-check/blade.swf
python3 tools/zh/bladeui/verify.py lab/zh-check/story.swf lab/zh-check/blade.swf
python3 tests/blade-reach.py lab/zh-check/blade.swf
python3 tools/zh/blademobile/build.py lab/zh-check/blade.swf lab/zh-check/mobile.swf
python3 tools/zh/bladehit/build.py lab/zh-check/mobile.swf lab/zh-check/reach.swf
python3 tools/zh/ice/build.py 坏蛋冰淇淋_44369.swf lab/zh-check/ice.swf
python3 tests/ice-guards.py
```

两款街机运行时从安装包内加载 SWF 和 Ruffle。原作内容的权利归 Nitrome 及相应权利人。Ruffle 的许可证仅适用于播放器，另行传播游戏前请确认授权。

## 高音质曲库

本版预渲染曲库有 24 首，主菜单 6 首，《星海双翼》六个场景各 3 首。完整 APK 构建前需先生成这些曲目，请准备 curl 和支持 libvorbis 的 FFmpeg。每个场景的主题、和弦、节奏与配器在 `tools/music/` 中。构建工具会对照上游清单校验所需 WAV 采样。渲染文件不入库。

```bash
source lab/venv/bin/activate
python3 -m pip install numpy scipy
python3 tools/samples.py
python3 tools/music/music.py all
python3 tools/music/index.py
```

管弦乐采样与 SFZ 映射来自 [Versilian Studios 的 VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/)，采用 CC0。采样下载自该项目 [1.1.0](https://github.com/sgossner/VSCO-2-CE/tree/1.1.0)。本项目的插画和头像使用生成式图像工具及矢量绘制，游戏中的运动、碰撞和状态由代码驱动。

## 配置与打包

自行部署时需要已配置 TLS 的游戏主机、匹配主机名的服务端证书以及对应的公开 CA 证书。示例脚本不会上传密钥。生产客户端只加载包内页面，游戏和通话信令连接指定 WSS 主机。接通后，通话媒体也可能在两台设备之间直连。请使用近期版本的 Android System WebView。

准备 JDK 17、OpenSSL、zip、unzip 和 curl。完成前述依赖与曲库准备后，将命令中的 `YOUR_HOST` 和 `/path/to/public-ca.pem` 换成自己的主机名和公开 CA 路径。配置脚本要求两份街机源文件位于本目录。

```bash
source lab/venv/bin/activate
(cd tools && bash fetch-sdk.sh)
curl -fL https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.41.0/ecj-3.41.0.jar -o tools/ecj.jar
python3 tools/service.py YOUR_HOST /path/to/public-ca.pem
cd lab/configured
mkdir -p lab release
bash tools/android-shell.sh --self-test
node tools/registry.mjs --release
node tools/app-build.mjs
# BT_APK 指向使用者自行提供的官方 BT v0.9.45 universal.apk
bash tools/bt-shell.sh "$PWD/lab/assets" "$BT_APK"
bash tools/sign.sh release/DuoPlay.apk lab/bt-shell.apk
source tools/emu.env
python3 -B tests/bt-player-abi.py release/DuoPlay.apk
python3 -B tests/bt-dash.py
node tools/server-build.mjs
```

`tools/service.py` 复制限定目录到 `lab/configured/` 并替换占位主机名。首次签名会在该目录下的 `android/private/` 生成独立密钥和随机密码。请妥善离线备份密钥，后续更新需要使用同一密钥。此目录和部署凭据均不进版本库。

按 `lab/host/pack.json` 的清单将本次构建的 `.cjs` 模块一起安装到游戏服务器，避免混入旧版游戏文件。生产进程读取 `CREDENTIALS_DIRECTORY` 下的 `server.pem` 和 `server.key`，使用 `STATE_DIRECTORY` 保存游戏进度。可参考 `deploy/duo-arcade.service` 配置 systemd，按实际环境修改 Node 路径、工作目录及证书位置。健康检查路径为 `/v1/health`，同一服务的 `/v1/play` 接收加密 WebSocket。生产版只接受本应用 WebView 的来源标识，该检查无法代替账号认证。

构建后留在 `lab/configured/`，保持虚拟环境激活，并确保本机 4316 房间服务仍在运行。默认测试覆盖 6 款游戏的双人流程和单人练习。脚本从 APK 读取资源，按 WebView 的内容安全策略在 Chromium 中运行，连接转到本机测试服务。

```bash
mkdir -p inspections
APK=release/DuoPlay.apk python3 tests/apk-flow.py
APK=release/DuoPlay.apk python3 tests/apk-flow.py --calls
APK=release/DuoPlay.apk python3 tests/apk-flow.py --calls --ice
APK=release/DuoPlay.apk python3 tests/apk-flow.py --blade-controls
APK=release/DuoPlay.apk python3 tests/apk-flow.py --calls --cinema
node tests/cinema-room.mjs
node tests/cinema-sync.mjs
```

只排查双人街机时可用 `APK=release/DuoPlay.apk python3 tests/apk-flow.py blade ice`。如需额外检查城邦战役存档和续玩，可用 `APK=release/DuoPlay.apk python3 tests/apk-flow.py conquest`。

观影浏览器回归通过模拟原生接口提供图像和播放采样，使用真实双客户端和测试房间服务。同步算法测试使用模拟网络和播放器，数值不代表实机延迟。浏览器回归无法验证 Android 系统授权弹窗、真实音频路由、异形屏手势避让或跨网时延。这些项目需用两台实际设备检查。
