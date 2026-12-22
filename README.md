# world.execute(me); — Code-Rendered Deterministic MV (Gemini-chan Edition)

为 Mili 的《world.execute(me);》打造的**纯代码确定性渲染 MV 工程**。以 **「Art × Code Symbiosis（原画美学 × 硬核工程信号）」** 为核心范式，通过 24k 星尘粒子动力学、真实实验室示波器/鱼眼 CRT、暗室弯管霓虹、稀疏多头自注意力矩阵、纯 WebGL2 机房走廊、J2000 3D 双子座星域与 360° LiDAR SLAM 终端，无台词隐喻性地演绎 Gemini 娘（极琪猫）跨越虚实边界的具身觉醒历程。

> **当前制作进度：全片 8 幕主体制作、署名替换、英文单语字幕及 4K60 母片（`00:03:31.90` / `12,714` 帧，`h264_nvenc`）均已完成并首发投稿；仓库仅剩 3 处可选的历史代码清理项（不影响当前成片）。**
> - **Bilibili 首发**：https://www.bilibili.com/video/BV1GQUkzEExB
> - **开源仓库**：https://github.com/aoang-git/aoang-world.execute-me-

## 核心技术架构
- **100% 确定性混合渲染引擎（Canvas 2D + WebGL1 + WebGL2）**：
  - 逻辑坐标系固定 `1920×1080`（4K 自动 `2×` 超采样），零 `Math.random()`、零帧间状态漂移，任意帧号 seek 与多进程并行渲染逐像素一致。
  - 除高性能预烘焙加法精灵图 Canvas 2D 引擎外，已集成无依赖 **WebGL1 GPU 鱼眼 + 3D 透视着色器**（`fourierOscilloscope.js`，支持无 GPU 自动回退 CPU 路径）与 **WebGL2 GLSL 无限 42U 服务器机房走廊**（`serverCorridorGL.js`）。
- **八大视觉语域（Visual Registers A–H，其中 E 已退役）**：
  - `STARDUST_SERVO`（24k 单星尘集群 3D 走廊 + FOC/CAN 边栏遥测 + 2.5D 星尘献礼）
  - `INSTRUMENT_CRT`（与 LiDAR 房间统一的深夜实验台示波器 + `KEITH-6485` 电流表 + 半波整流/RC 滤波 + 模拟雪花 + 消磁鱼眼爆裂 + WebGL1 递归嵌套退镜）
  - `PRINT_PLATE`（高对比档案蓝图/版画瞬闪冲击板）
  - `DARKROOM_NEON`（统一 24.4m 42U 暗室实体弯管霓虹双人极性切换 → 3D 错视闪电猫耳 → 港式悬挑霓虹峡谷）
  - `WEBGL2_CORRIDOR & COSMOS`（WebGL2 42U 服务器走廊一镜到底螺旋推进与故障级联 → 16 颗真实 J2000 双子座 3D 恒星深空 Match Cut）
  - `LIDAR_SLAM & LINUX_TTY`（第一人称 360° `OS1-128` LiDAR 扫描 + `6.8.12-rt14` 实时内核终端盲打 `EIN..LIU + EXECUTION` + V2.0 星尘旋涡向心收束与异色双瞳星核奇点）
  - `HONEYCOMB_OUTRO_ED`（Act VII–VIII 星核绽放与冰蓝星环唤醒 + 收敛型粒子边框 + 124 格心形蜂窝与中心向外分阶段色板/暮光渐变 + 滚动 Love Bridge 英文歌词 → 零污染 C² 左移收敛 + 单圈旋转惯性缓停 `206.20s` 摆正 + 右侧羽化落幕名单与星尘立绘同流滚动 → `205.40s` `EXECUTION.` 定格与暖金双跳 ECG 静谧归黑）
- **原画 → 确定性数学资产管线**：
  - 概念原画存放于 `assets/concepts/`，经 `scripts/extract-assets.mjs`、`scripts/extract-scene1-motion.mjs`、`scripts/extract-act4-clouds.mjs` 提取至 `src/assets/extracted/`（`manifest.json` 现索引 **22 组 JSON 资产**，包含统一 24,000 点 4-bucket 星尘点云、30,000 点 LiDAR 房间点云、64 阶傅里叶轮廓、鱼眼矢量线稿、霓虹弯管轮廓；另含 **2 组 `.bin` 动捕流**与 **6 组直载概念原图**）。
- **原曲无损精准对齐**：
  - 对齐 `assets/audio/world.execute (me) ; - Mili[Miracle Milk].flac`（时间轴设计 `211.907s` / `12,715` 帧 @ `60fps`；实测导出的 `4k60.mp4` 为 `00:03:31.90` / `12,714` 帧 / `130.00 BPM` / `beatOffset=0.080s`），共校准 **8 幕、50 组英文单语歌词卡点与动态空间歌词**。
- **多进程 Raw-RGBA 并行导出管线（`scripts/render.mjs`）**：
  - 多路隔离无头 Chromium（`playwright-core`）并行渲染 → Raw-RGBA 无压缩流直喂 `ffmpeg-static`（支持 CPU `libx264` 与硬件加速 `--hw nvenc` `h264_nvenc` / `bt709`）→ 混流原曲 AAC，支持 720p30 预览、1080p60 与 4K60 导出。

## 分镜进度总览
| 幕次 / 分镜 | 时间段 | 核心视觉 | 状态 |
| :--- | :--- | :--- | :---: |
| **Scene 1 (Act I)** | `00:00.00 – 00:29.74` | 黑曜星盘 1→3 悬浮刻度环 · 领航十字星 `✦` · 宝石星尘异色瞳 · 翠绿示波器波形坍缩 | **V12.2 锁定** |
| **Scene 2 (Act II)** | `00:29.74 – 01:06.65` | 深夜示波器实验台 · AC→DC · 傅里叶轮廓 · 鱼眼 CRT 消磁爆裂 | **已锁定** |
| **Act III – IV** | `01:06.65 – 01:28.82` | WebGL1 递归嵌套示波器退镜 + 全屏雪花破壳 → 黑曜靛青统一背景 24k 星尘献礼 & 巨瞳闭眼 | **V9.1 锁定** |
| **Scene 5A – 5C** | `01:28.82 – 01:58.36` | 暗室双人霓虹切换 → 3D 错视闪电猫耳 → 港式悬挑弯管霓虹峡谷 & `ISOLATION` 冲破 | **已锁定** |
| **Scene 6A & Solo** | `01:58.36 – 02:27.66` | WebGL2 无限 42U 机房走廊螺旋推进 & 故障级联 → 真实 J2000 3D 双子座深空 | **已锁定** |
| **Scene 6B (Act VI–VII)** | `02:27.66 – 02:57.50` | 360° LiDAR SLAM · RT-Linux 盲打倒数 · 逐件擦除 & V2.0 星尘旋涡双瞳星核 | **已锁定** |
| **Scene 7 (Act VII)** | `02:57.50 – 03:12.21` | V9.4 星核绽放 + 124 格心形蜂窝 + 滚动 Love Bridge 英文歌词 & 中心向外分阶段色板过渡 | **已锁定** |
| **Scene 8 (Act VIII)** | `03:12.21 – 03:31.91` | 零污染 C² 左移蜂窝 + 封面单圈旋转惯性缓停摆正 + 右侧羽化落幕名单（已署名）+ `EXECUTION.` 暖金 ECG 归黑 | **已锁定** |

## 常用命令
> **音频说明**：受版权限制，本仓库**不包含原曲 FLAC 文件**。本地预览或导出前，请自行将原曲 `world.execute (me) ; - Mili[Miracle Milk].flac` 放入 `assets/audio/` 目录（无音频文件时仍可静默渲染画面）。

```powershell
# 1. 启动本地实时预览工作台 (http://127.0.0.1:4173)
npm run dev

# 2. 离线提取概念原画数学资产（输出到 src/assets/extracted/）
npm run assets:extract
node scripts/extract-scene1-motion.mjs
node scripts/extract-act4-clouds.mjs

# 3. 分析原曲音频包络与 130 BPM 节拍相位
npm run audio:analyze

# 4. 按指定时间点截取审片关键帧（推荐分段审片时使用）
node scripts/snapshot.mjs --times 0,10,30,60,90,120,150 --w 1280 --h 720 --out output/snapshots

# 5. 导出局部预览片段（例如 118.36s 起 10 秒 720p30）
npm run render:preview -- --start 118.36 --duration 10

# 6. 导出完整带原曲正式成片（支持 --hw nvenc 使用 NVIDIA 硬件编码）
npm run render:1080p
npm run render:4k -- --hw nvenc
```

## 版权、署名与 AI 披露
- **音乐原作**：Mili — *world.execute(me);*（专辑：*Miracle Milk*，2016）
- **原形象作者（Gemini-chan 二创设计）**：[@ZipZipPipe](https://space.bilibili.com/4168597)
- **导演 / 创作者**：`aoang`
- **分镜参考与致谢**：部分分镜设计参考了《我推的孩子》（【推しの子】），感谢社区其他 AI MV 创作者的分享与启发。
- **AI 使用披露**：**未使用任何 AI 视频生成模型（No AI video models）**，全片 `12,714` 帧均为确定性 Canvas2D / WebGL1 / WebGL2 代码渲染；代码、着色器与动画架构由人类导演并借助 **Google Gemini 4 Neon**（多数为 High 推理深度，运行于 Antigravity App 与 Gemini App 任务模式，历时约 10 天）协作完成；部分静态概念/参考原画由 **Nano Banana 3** 与 **GPT Image 2.6** 生成，用于点云提取、矢量轮廓及着色器分层。
- **非盈利声明**：本项目为非盈利性质同人二创作品，与任何商业公司无关，未获取官方授权或背书，遵循 [Mili 官方版权指南](https://projectmili.com/copyright-guidelines)。

## 文档索引
- **工程与美学宪法**（规范、红线、分段工作流与文档同步规则）：[AGENTS.md](AGENTS.md)
- **逐秒分镜与导出前收尾清单**：[docs/STORYBOARD_MASTER.md](docs/STORYBOARD_MASTER.md)
- **视觉语域与套件手册**（活跃/废弃模块与资产规范）：[docs/KIT.md](docs/KIT.md)
- **已完成阶段规范归档**：`docs/archive/`（含 V2–V3 设计、对标拆解、Act I V11–V12.1、Act V–VIII 各阶段规范）
