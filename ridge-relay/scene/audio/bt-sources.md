# BT 演出素材

声音从本机 Steam 版《死亡搁浅 导演剪辑版》的 Gazer 声库导出。三条事件名也出现在一代 PC 标准版的声音索引中。[游戏发行页](https://store.steampowered.com/app/1850570/DEATH_STRANDING_DIRECTORS_CUT/) · [一代 PC 声音索引](https://github.com/bnnm/wwiser-utils/blob/master/wwnames/Death%20Stranding%20%28PC%29.txt) · [Gazer 原声对照，从 5 分 1 秒开始](https://www.youtube.com/watch?v=iBvMh-lqEZ4&t=301s)

| 文件 | 游戏事件 | 导出内容 |
| --- | --- | --- |
| `bt-handprint.wav` | `sd_sfx_gzr_handprint`，4270313215 | 0.960 秒，单声道。按原事件的三层音量组合播放，裁去尾部静音。 |
| `bt-gazer-growl.wav` | `sd_sfx_gzr_vox_purr_b`，625461429 | 1.900 秒，单声道。采样 434870590 同时用于 `sd_sfx_gzr_appear_growl`。裁去前后静音并收尾。 |
| `bt-proximity.wav` | `sd_sfx_chr_gazer_stinger_proximity_lp`，1934030342 | 18.773 秒，采样 26276681，保留全长。游戏的六声道转为立体声。 |

三个文件均以 48 kHz 保存。普通手印和喉音所在的声音库为 `ds_entity_gzr`（2010209658），归在 `sd_wwise_bnk_collection_area_general` 内。逼近声来自游戏的独立流文件 `26276681.core.stream`。

直接打开本地网页或浏览器仅支持普通音频播放时，网页播放 `bt-encounter.flac`。这条立体声音轨由网页中的同一套混音程序导出，保留了 13 次落印的时间、声像和舱内回声。时间雨仍使用自己的播放器。调整走位或音量后，可运行 `tools/capture_bt_encounter.py --bake-media-only` 重新导出。

手印取自同一安装里的 `ds/models/vfx/hand_print/textures/fxt_hndtar_01`。网页使用原纹理的五指形状与表面高低变化，另从边缘计算每一处焦油消退的顺序。
