# Asset and reference credits · 素材与参考署名

[English README](../README.md) · [中文 README](../README.zh-CN.md)

## Grayridge

| Material / 素材 | Origin and use / 来源与用途 |
| --- | --- |
| Terrain / 地形 | The fictional valley is built from USGS NED elevation tiles. Local brightness detail comes from USDA NAIP imagery. 灰脊重新排列了真实地形的高程和水系，并把航片里的细小明暗变化映射到岩石与积雪。[Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) · [USGS 3DEP](https://www.usgs.gov/3d-elevation-program) · [Terrain builder](../ridge-relay/tools/build_relief.py) |
| Bay and weather / 舱景与天气 | Blender render layers supply the doorway, platform and mountains. The rain scene uses **Quarry Cloudy** by Dimitrios Savva and Jarod Guest. The scene also ships the **Overcast Soil** sky from Poly Haven. 舱门、平台和远山分别渲染。平台的湿面与阴天的天空共用光照参考。[Quarry Cloudy](https://polyhaven.com/a/quarry_cloudy) · [Overcast Soil](https://polyhaven.com/a/overcast_soil_puresky) · [Weather study notes](../ridge-relay/scene/timefall-references.md) |
| BT encounter / BT 演出 | The hand texture and three Gazer sounds were extracted from the PC version of *Death Stranding Director's Cut*. The browser places and shades the prints, schedules the individual sounds, and mixes an indoor reflection for nearby contacts. 手印纹理与三种 Gazer 声音来自 PC 版《死亡搁浅 导演剪辑版》。网页控制每次落印的位置、时机、声像和舱内回声。[Asset and event list](../ridge-relay/scene/audio/bt-sources.md) · [Game](https://store.steampowered.com/app/1850570/DEATH_STRANDING_DIRECTORS_CUT/) |
| Opening projection and terminal cues / 开图投影与终端短音 | Parts of the MEDA opening map and road light are reconstructed from frames of Xeksenk's *MEDA – ROLLBACK*. Several terminal cues were reconstructed from recorded mixes of *Death Stranding 2*, *MEDA* and *记忆管理局*. 开图中的部分图块与道路亮纹来自对 MEDA 画面的分离和重建。部分界面短音取自对上述录制混音的分析与重建。[Projection study](../ridge-relay/tools/build_meda_opening.py) · [Sound-bank study](../ridge-relay/tools/build_sound_bank.py) |
| Film / 影片 | *Grayridge* uses footage of the project in operation. Music by **Low Roar**, *Don't Be So Serious*. The film uses a continuous excerpt beginning at 00:12 of the track. 《灰脊》使用本项目的操作实录。配乐截取自原曲 00:12，连续贯穿全片。[Film master](../film/Grayridge.mp4) |

*Death Stranding* and *Death Stranding 2: On the Beach* are works of Kojima Productions. Grayridge is an independent interaction and motion-design study. Individual source works, recordings, and fonts retain their own rights and terms. 灰脊是独立进行的交互和动效研究。原作、录音和字体的权利与条款分别归属其权利人。

The Blender file embeds the mountain and material textures. The Mount Shuksan photograph comes from USGS. The steel, concrete, rock scans and Kloppenheim sky come from Poly Haven. 场景将舒克桑山的地面摄影与高程、航片配准。金属涂层、混凝土地板与岩面的贴图和日间天空已打包在 Blender 文件中。[USGS photograph](https://www.usgs.gov/media/images/mount-shuksan) · [Poly Haven materials](https://polyhaven.com/textures) · [Daylight sky](https://polyhaven.com/a/kloppenheim_06_puresky) · [Photography references](../ridge-relay/scene/photography-references.html)

## Xeksenk’s screen graphics · 艾克斯的界面作品

| Work / 原作 | Passage and use / 片段与用途 |
| --- | --- |
| *记忆管理局* | The multi-target scan at 00:32–00:40.5 provided the layout, lettering, figure and entrance timing for the Canvas reconstruction. The tilted instrument at 00:19 informed the warning dial. 多目标扫描的构图、字列、人体与入场来自原作。点珠换槽、沿弧回拖航向采样和自动收盘是本项目新增的交互与编排。[Scan passage](https://www.bilibili.com/video/BV1cht66pEwM/?t=32) · [Tilted dial](https://www.bilibili.com/video/BV1cht66pEwM/?t=19) |
| *MEDA – ROLLBACK* | The moving dial and map at 00:04.530–00:09.143 were studied frame by frame using the local recording’s presentation timestamps. 地块边缘、道路和点簇按参考画面重绘。实验项目二的城区入场以及灰脊正式版的读盘收小借鉴了该作的两处节拍。[Map entrance](https://www.bilibili.com/video/BV17VCrYtE1M/?t=4) · [Dial near 00:36](https://www.bilibili.com/video/BV17VCrYtE1M/?t=36) · [Artist’s production notes](https://www.bilibili.com/opus/1016014396978102292) |
| *Liminal Blur* | The vertical photographic sequence was an early reference for Experiment 1. 摄影交互使用项目另行选取的三张海岸照片，摄影作者列在下方。[Vertical edition, part 2](https://www.bilibili.com/video/BV1YpT3zQE7r/?p=2) · [Artist’s portfolio](https://www.behance.net/xeksenk) |

The GIFs show the project’s redraws of the scan, MEDA map and warning dial. Their three accompanying films use sound synthesised for this project. Xeksenk is the designer of the source screen graphics and motion. 扫描与 MEDA 临摹使用 Canvas 独立绘制。资料图分别从源帧时间表、独立图层及实际操作中截取。灰脊终端内重建的开图材质和短音另见上方素材表。[Drawing code](../studies/motion-reconstructions/scenes/meda-map.js) · [Frame timing](../studies/motion-reconstructions/timing.js) · [Interactive warning dial](../studies/scan-panel/nav-dial.js)

The metro stills are two live views of the same WebGL scene. The close-up of the Grayridge instrument is a capture of the released terminal at 60 fps. 车站近景来自同一台实时渲染的列车，灰脊右上角的动图与有声短片来自正式网页的仪表交接。[Station renderer](../studies/experiment-02/renderer.js) · [Terminal dial](../ridge-relay/meda-opening.js)

## Photography, type and animation · 摄影、字体与动画

- **Experiment 1** uses photographs by Sebastian Boring, Danny Rienecker and Alinson torres. Its Instrument Serif font is distributed under the SIL Open Font License. 实验项目一使用的三张照片和字体均列在样机署名页。[Photography credits](../studies/experiment-01/credits.html) · [Font license](../studies/experiment-01/assets/OFL.txt)
- **Jost** supplies the GRAYRIDGE film credit. The editable composition uses locally installed Consolas for the small survey labels with bundled **IBM Plex Mono** as its fallback. 片尾地名使用 Jost，可编辑工程的小号剖面注记优先调用本机 Consolas，并随附 IBM Plex Mono 供其他系统显示。[Jost license](../film/assets/Jost-OFL.txt) · [IBM Plex Mono license](../film/assets/survey-mono-OFL.txt)
- The title animation uses **GSAP** with **HyperFrames** by HeyGen. The GSAP file includes its copyright and license notice. 片名字形、剖线和细丝在 HyperFrames 时间线上由 GSAP 驱动。[GSAP terms](https://gsap.com/standard-license/) · [HyperFrames](https://github.com/heygen-com/hyperframes)
