# Death Stranding UI Study · 死亡搁浅风格ui动效研究

[English](README.en.md)

一个在浏览器中操作的山地配送终端。<br>
以《死亡搁浅》以及埃克斯（Xeksenk）的个人作品风格作为参考和临摹，从舱外的动态天气变化，<br>
到山地投影、坡面测量与路线规划，把场景、界面和数据连成一次完整的操作过程。

![灰脊地形悬在舱口前，七个路点沿南谷连接，右侧显示路线纵剖面](docs/media/grayridge.jpg)

[在 B 站观看《灰脊》全片（67 秒）](https://b23.tv/IoaVN1S) · [终端源码](ridge-relay/) · [埃克斯动态界面研究](#research) · [素材与参考署名](docs/SOURCES.md)

## 本地运行

```sh
git clone https://github.com/Amamiyaren-1/DeathStranding-ui-study.git
cd DeathStranding-ui-study
python ridge-relay/tools/serve_preview.py
```

启动后可以[从货舱进入](http://127.0.0.1:4173/ridge-relay/)，也可以[直接打开地图](http://127.0.0.1:4173/ridge-relay/?view=map)。终端、两个实验项目、逐帧回看和扫描面板都使用仓库内的代码与素材。要取得宣传片母版和 Blender 场景，安装 Git LFS 后在仓库目录执行 `git lfs pull`。

| 想体验什么 | 怎样操作 |
| --- | --- |
| 切换时间雨 | 点击右上角的天气图标，留在舱口。雨势稳定后，BT 会靠近。 |
| 打开地图、测坡 | 点击敞开的舱口。地图展开后，点一块地面，看它的海拔和向东坡度。 |
| 落标、绘线 | 点击“增加标记点”落标。点击“绘制路线”开始，依次点击沿途地点，再点一次同一按钮结束。快捷键分别是 `M` 和 `R`。 |
| 查看南谷 | 拖动平移，用滚轮或 `+` / `−` 缩放。`Home` 恢复初始视角。 |
| 移动麦哲伦号 | 长按 `X` 打开泊位图。选择目的地，点击“启航”，再确认出发。 |

## 从舱口看出去

主界面有着动态云雾效果，云雾会随着时间而变化。

![晴天主界面三倍速实录：舱门和山体静止，云层从山峰上方移过，薄雾在山谷间流动](docs/media/bay-clouds.gif)

| 天气切入时间雨 | 舱内钢板上的 BT 手印 |
| --- | --- |
| ![门框位置稳定，天空逐渐变暗，门外开始下雨](docs/media/timefall.gif) | ![局部实拍，深黑湿润的手印依次压在地面上](docs/media/bt-contact.gif) |

点击舱口后，青色投影先出现在门前，圆盘移向右上角，山地配送图随之展开。下面这段从点击开始，一直放到地图就位。

![点击舱口，青色投影展开，右盘移位，接入山地配送地图](docs/media/map-projection.gif)

## 先测坡，再定路线

在岩面和雪线之间换几个位置。引线会跟到新的选点，蓝色小剖面也会重新取样。下方静态图选中的地面海拔为 **1,972 米**，向东坡度为 **+9.9°**，剖面横跨 **1.2 公里**。

![实际点选不同坡面，读取海拔和坡度后落标](docs/media/slope-survey.gif)

![所选地面的东西剖面、海拔和向东坡度](docs/media/slope-section.jpg)

影片里这条路线有七个点，全长 **6.88 公里**。顺着青色路线越过山口，再沿谷底走到海拔 **1,244 米**的 C7。把地图向上拖，初始画面之外的南谷才露出来。每添一个点，右侧纵剖面都会跟着延长。

![沿南谷移动地图，放下路点并连成配送路线](docs/media/southbound-route.gif)

麦哲伦号的泊位图与配送地图共用这片地形。长按 `X` 后，货舱清单展开。选定另一个泊位并确认启航，画面才回到地图。

![打开泊位图，选择目的地并确认麦哲伦号启航](docs/media/magellan.gif)

## 《灰脊》

[在 B 站观看](https://b23.tv/IoaVN1S) · [1440p60 母版（MP4）](film/Grayridge.mp4)

这支短片从第一次望向舱外开始，一直跟到玩家最后一次回看 C7。到 **00:56.23**，山体表面转为蓝色点纹，地形退下，配送路线摊开成它自己的高程剖线。几根细线从剖线落到 **DEATH STRANDING** 的字母上。配乐为 Low Roar 的 *Don't Be So Serious*。

![山体退去，C7 路线摊开成高程剖线，细线下落并写出英文片名](docs/media/route-to-title.gif)

![英文片名落定，左下角只留 GRAYRIDGE](docs/media/end-title.jpg)

[HyperFrames 时间线](film/index.html)从母版读取实录镜头和立体声混音，[路线剖面](film/assets/signal/survey.js)与[片名字形和动效](film/production/signal/title.js)可单独编辑。安装 Node.js 后，在仓库根目录运行 `npx --yes hyperframes@0.10.15 preview film` 即可打开时间线。

<a name="research"></a>

## 埃克斯（Xeksenk）的动态界面研究

《记忆管理局》和《MEDA – ROLLBACK》的界面与动效出自埃克斯。项目逐帧重绘了两段，后来把弧下的字列做成能点选、能换槽的记录，把城区显影用在一座能推近到站台的地铁模型上。灰脊正式地图右上角的读盘也沿用了《MEDA》的换景节拍。下方两段临摹都可以停在任意一帧，单独开关绘制图层。[打开逐帧回看](http://127.0.0.1:4173/studies/motion-reconstructions/#bureau/948)

### 《记忆管理局》里的多目标扫描

先看横过屏幕的红色标题带。它在相邻两帧从约 **1,062 像素收到 386 像素**，第三帧隐去，左边的斜划接上。稍后，右侧人体轮廓闪现一帧便退回，再出现时胸口已经有了凹进去的暗面。下方每颗亮珠带一列不同朝向的文字，画面中央始终留出一块黑。[原作 00:32–00:40.5](https://www.bilibili.com/video/BV1cht66pEwM/?t=32) · [看 8.5 秒有声临摹](docs/media/research/bureau-scan.mp4)

![多目标扫描的完整临摹，红色标题带掠过，亮珠挂出倾斜字列，人体和胸口黄芯依次出现](docs/media/research/bureau-scan.gif)

下图左边是 **39.500 秒**的整幅重建，中间单独绘出弧下的珠和字列，右边只留下人体与黄芯。字沿各自的基线排，身体的外壳、胸腔和短签各有显隐时机。可以在同一帧关掉「人体扫描」，单看黄芯在什么位置亮起。[在第 948 帧拆图层](http://127.0.0.1:4173/studies/motion-reconstructions/#bureau/948)

[![完整面板、单独绘制的悬垂字列，以及独立的人体外壳、黄芯和短签](docs/media/research/scan-layers.jpg)](docs/media/research/scan-layers.jpg)

<details>
<summary>展开看标题带横跨、收窄、隐去的三个连续源帧</summary>
<p><a href="docs/media/research/scan-onset.jpg"><img src="docs/media/research/scan-onset.jpg" alt="第 782、783、784 帧的同一裁区，能对照红带长度和左侧斜划的先后"></a></p>
</details>

### 《MEDA – ROLLBACK》里的地图显影

旧读盘向右退，让出的位置先亮起橙色点阵字。带缺口的蓝面在原位闪两次，地块刚显出就退成外缘和几段支路，接着细路才铺满城区。右边的盘针和两条斜排字带还在运动。临摹把地块、路网、读盘和字签拆开绘制，**112 帧沿用录屏各帧的实际显示时间**。[原作 00:04.53 起](https://www.bilibili.com/video/BV17VCrYtE1M/?t=4) · [看有声临摹](docs/media/research/meda-map.mp4) · [路网绘制代码](studies/motion-reconstructions/scenes/meda-map.js)

![旧读盘退到右侧，点阵字和缺口蓝面交替闪现，地图由亮地块退成骨架，再长出密集城区道路](docs/media/research/meda-map.gif)

下面三张是连续帧。第 **192 帧**里有 **104 个青色光点**，每个点的亮芯与外围光晕分别绘制。前一帧和后一帧能看见同一段路，光点只闪这一下。停在中间一帧，关掉「青色光点」，就能单看下面的街道。[停在第 192 帧，用前后帧对照](http://127.0.0.1:4173/studies/motion-reconstructions/#meda/192)

[![第 191、192、193 帧的同一片城区，104 个青点仅出现在中间一帧，之后细路重新露出](docs/media/research/map-pulse.jpg)](docs/media/research/map-pulse.jpg)

### 把扫描面板做成可操作的侧向预警盘

在扫描临摹上，项目增加了两种操作。第一种是点弧下的珠。点右侧的冷却告警，原先占槽的字列先转开，亮珠带着自己的正文和青色尾线转入左槽。交接历时 **680 毫秒**，中途改选会从字列当前的姿态接着走。下图是一次实际点选，留意中间一张的两列字怎样错身。[亲手点珠换列](http://127.0.0.1:4173/studies/scan-panel/) · [换槽代码](studies/scan-panel/exchange.js)

[![点下、两列交错、落入左槽，三帧截自同一次操作](docs/media/research/scan-exchange.jpg)](docs/media/research/scan-exchange.jpg)

第二种是选中 **NAV**，把白珠沿弧向右拖。斜杆从主轴后面接向右上，青色盘缘先闪，随后两根针从同一处张开，中间露出红楔。前缘会挡住贴边的针尖，往回拖可以找回偏差最大的两格。自动版让消息先到齐，再接入侧盘。结束时双针合拢、盘缘收回，扫描底声一直延续到主面板撤场。盘缘和红楔的入场取自原作，沿弧调阅、双针采样和整段收盘是本项目的扩展。[原作侧盘 00:19 起](https://www.bilibili.com/video/BV1cht66pEwM/?t=19) · [直接调阅 NAV](http://127.0.0.1:4173/studies/scan-panel/#nav) · [播放自动预警](http://127.0.0.1:4173/studies/scan-panel/?cut=alert) · [看 10.5 秒完整有声版](docs/media/research/nav-alert.mp4)

![侧盘从右上显出，双针撑开红楔，保持后合针并收回](docs/media/research/nav-alert.gif)

<details>
<summary>展开看盘缘的厚度、两根针和斜杆的接点</summary>
<p><a href="docs/media/research/warning-dial.jpg"><img src="docs/media/research/warning-dial.jpg" alt="手动调阅时的完整面板和盘面局部，两根针夹住红楔，近侧盘唇压在针尖前"></a></p>
</details>

### 两个实验项目

**实验项目一**保留了研究最早的一次摄影交互。打开海岸图，另选一个观测点再回到摄影页，照片、站名和手记跟着同一次选择更换。浏览器后退可以回到刚才的地图位置。[本地操作](http://127.0.0.1:4173/studies/experiment-01/) · [源码](studies/experiment-01/)

![从北岬的照片打开海岸图，选择另一处观测点，再回看该站的摄影](docs/media/coastal-navigation.gif)

<details>
<summary>展开看摄影页静帧</summary>
<p><a href="docs/media/coastal-plate.jpg"><img src="docs/media/coastal-plate.jpg" alt="海蚀拱摄影和与它对应的观测手记"></a></p>
</details>

**实验项目二**把《MEDA》的入场节拍用在地铁城区图上。开机先留一只小仪表，黄色「04」之后，带码头缺口的蓝面突然弹出，中间空一帧。地块短暂退成岸线，四号线由内向外穿出。城区图、站区平面和立体车站共用同一处岛式站台作为定位点。第二段动图里，镜头沿四号线推近，地图上的站点移到详图位置，轨道与拱顶才从那里升起。[本地操作](http://127.0.0.1:4173/studies/experiment-02/) · [镜头与投影](studies/experiment-02/projection.js)

![地铁实验的地图入场，黄色 04、缺口蓝面、岸线和线路按原生节拍依次显出](docs/media/research/station-entry.gif)

![从城区俯视图进入站区，镜头压低，轨道、列车、站厅和拱顶逐层显出](docs/media/station-reconstruction.gif)

点近车头并转动视角，挡风玻璃的冷色反射会沿折面移动，暖光留在车窗内。钢肋和楼梯由深度缓冲决定谁挡住谁，透明玻璃片则随视角重新排序。剖开拱顶，仍能沿同一对钢轨看回列车。[车站渲染代码](studies/experiment-02/renderer.js) · [全站剖视静帧](docs/media/station-cutaway.jpg)

[![同一列车的两个实机视角，车窗暖光、风挡反射、站台边缘和楼梯的遮挡随视角可辨](docs/media/research/station-material.jpg)](docs/media/research/station-material.jpg)

### 灰脊正式地图里的右上读盘

读盘归位的一瞬间保留了《MEDA》近景切回全景的做法。归位共约 0.7 秒。大盘先往右上走，小圆稍晚跟上，斜连杆短暂拉长。最明显的收小压在长针换向的 **120 毫秒**里。盘到位后，`SYNC / 01` 先收住，`RELAY / 02` 晚 **80 毫秒**沿下一条支线停下，地形操作随即接手。下图截自正式页的右上角。[原作换景约 00:36](https://www.bilibili.com/video/BV17VCrYtE1M/?t=36) · [看 60 fps 有声局部](docs/media/research/dial-docking.mp4) · [仪表绘制与时序](ridge-relay/meda-opening.js)

![正式页的右盘在长针换向时收小，两块仍在走字的玻璃读数牌先后停在山体右上方](docs/media/research/dial-docking.gif)

## 素材来源

灰脊的虚构地形使用 USGS 高程数据和 NAIP 航片，货舱来自分层渲染的 Blender 场景。项目研究了《死亡搁浅》《死亡搁浅 2：冥滩之上》和埃克斯的屏幕设计。署名页列出了终端和影片实际使用的素材，包括原作的 BT 声音与手印纹理。[素材与参考署名](docs/SOURCES.md) · [Blender 场景](ridge-relay/scene/grayridge-bay.blend) · [地形生成脚本](ridge-relay/tools/build_relief.py)
