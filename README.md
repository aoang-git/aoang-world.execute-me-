# world.execute(me); — Code-Rendered Deterministic MV (Gemini-chan Edition)

为 Mili 的《world.execute(me);》打造的**纯代码确定性渲染 MV 工程**。以 **「Art × Code Symbiosis（原画美学 × 硬核工程信号）」** 为核心范式，通过 24k 星尘粒子动力学、真实实验室示波器/鱼眼 CRT、暗室弯管霓虹、稀疏多头自注意力矩阵、纯 WebGL2 机房走廊、J2000 3D 双子座星域与 360° LiDAR SLAM 终端，无台词隐喻性地演绎 Gemini 娘（极琪猫）跨越虚实边界的具身觉醒历程。

> **当前制作进度：全片 8 幕主体分镜已定型，现进入「细节精修阶段（节奏、镜头、画面内容量与光学质感）」— 当前聚焦 [Act I V11 精修计划](docs/ACT1_POLISH_V11_SPEC.md)，待全部精修、署名替换与最终验收签字后再执行全片导出**。

## 核心技术架构
- **100% 确定性混合渲染引擎（Canvas 2D + WebGL1 + WebGL2）**：
  - 逻辑坐标系固定 `1920×1080`（4K 自动 `2×` 超采样），零 `Math.random()`、零帧间状态漂移，任意帧号 seek 与多进程并行渲染逐像素一致。
  - 除高性能预烘焙加法精灵图 Canvas 2D 引擎外，已集成无依赖 **WebGL1 GPU 鱼眼 + 3D 透视着色器**（`fourierOscilloscope.js`，支持无 GPU 自动回退 CPU 路径）与 **WebGL2 GLSL 无限 42U 服务器机房走廊**（`serverCorridorGL.js`）。
- **八大视觉语域（Visual Registers A–H，其中 E 已退役）**：
  - `STARDUST_SERVO`（24k 单星尘集群 3D 走廊 + FOC/CAN 边栏遥测 + 2.5D 星尘献礼）
  - `INSTRUMENT_CRT`（与 LiDAR 房间统一的深夜实验台示波器 + `KEITH-6485` 电流表 + 半波整流/RC 滤波 + 模拟雪花 + 消磁鱼眼爆裂 + WebGL1 递归嵌套退镜）
  - `PRINT_PLATE`（高对比档案蓝图/版画瞬闪冲击板）
  - `DARKROOM_NEON`（统一 24.4m 42U 暗室实体弯管霓虹双人极性切换 → 3D 错视闪电猫耳 → 港式悬挑霓虹峡谷）
  - `WEBGL2_CORRIDOR & COSMOS`（WebGL2 42U 服务器走廊物理冲出 → 16 颗真实 J2000 双子座 3D 恒星深空 Match Cut）
  - `LIDAR_SLAM & LINUX_TTY`（第一人称 360° `OS1-128` LiDAR 扫描 + `6.8.12-rt14` 实时内核终端盲打 `EIN..LIU + EXECUTION` + V2.0 星尘旋涡向心收束与异色双瞳星核奇点）
  - `HONEYCOMB_OUTRO_ED`（Act VII–VIII 星核绽放与冰蓝星环唤醒 + 收敛型粒子边框 + 124 格心形蜂窝与星海景深/微 HUD/4 句爱之公式残影 → 零污染 C² 左移收敛 + 右侧羽化电影落幕名单与星尘主角立绘同流滚动 → `205.40s` `EXECUTION.` 定格与暖金双跳 ECG 静谧归黑）
- **原画 → 确定性数学资产管线**：
  - 概念原画存放于 `assets/concepts/`，经 `scripts/extract-assets.mjs`、`scripts/extract-scene1-motion.mjs`、`scripts/extract-act4-clouds.mjs` 提取至 `src/assets/extracted/`（`manifest.json` 现索引 **22 组 JSON 资产**，包含统一 24,000 点 4-bucket 星尘点云、30,000 点 LiDAR 房间点云、64 阶傅里叶轮廓、鱼眼矢量线稿、霓虹弯管轮廓，另含 2 组 `.bin` 动捕流与 3 组直载概念原图）。
- **原曲无损精准对齐**：
  - 对齐 `assets/audio/world.execute (me) ; - Mili[Miracle Milk].flac`（实测 `211.907s` / `12,715` 帧 @ `60fps` / `130.00 BPM` / `beatOffset=0.080s`），共校准 **8 幕与 50 组单句/逐词歌词卡点**。
- **多进程 Raw-RGBA 并行导出管线（`scripts/render.mjs`）**：
  - 多路隔离无头 Chromium（`playwright-core`）并行渲染 → Raw-RGBA 无压缩流直喂 `ffmpeg-static` → 混流原曲 320kbps AAC，支持 720p30 预览、1080p60 与 4K60 导出。

## 分镜进度总览
| 幕次 / 分镜 | 时间段 | 核心视觉 | 状态 |
| :--- | :--- | :--- | :---: |
| **Scene 1 (Act I)** | `00:00.00 – 00:29.74` | 24k 单星尘集群 4 站 3D 走廊 + 领航十字星 `✦` + 暗室跑道灯条 | **V11 细节精修中** |
| **Scene 2 (Act II)** | `00:29.74 – 01:06.65` | 深夜示波器实验台 · AC→DC · 傅里叶轮廓 · 鱼眼 CRT 消磁爆裂 | 主体锁定 |
| **Act III – IV** | `01:06.65 – 01:28.82` | WebGL1 递归嵌套示波器退镜 + 全屏雪花破壳 → 24k 2.5D 星尘献礼 & 巨瞳闭眼 | 主体锁定 |
| **Scene 5A – 5C** | `01:28.82 – 01:58.36` | 暗室双人霓虹切换 → 3D 错视闪电猫耳 → 港式悬挑弯管霓虹峡谷 & `ISOLATION` 冲破 | 主体锁定 |
| **Scene 6A & Solo** | `01:58.36 – 02:27.66` | WebGL2 无限 42U 机房走廊一镜到底 → 真实 J2000 3D 双子座深空 | 主体锁定 |
| **Scene 6B (Act VI–VII)** | `02:27.66 – 02:57.50` | 360° LiDAR SLAM · RT-Linux 盲打倒数 · 逐件擦除 & V2.0 星尘旋涡双瞳星核 | 已实现（待最终验收） |
| **Scene 7 (Act VII)** | `02:57.50 – 03:12.21` | V9.4 星核绽放 + 收敛粒子环 + 124 格星海心形蜂窝 + 星海景深 / 微 HUD / 爱之公式残影 | 已实现（待最终验收） |
| **Scene 8 (Act VIII)** | `03:12.21 – 03:31.91` | 零污染 C² 左移收敛蜂窝 + 右侧羽化落幕名单与星尘立绘同流滚动 + `EXECUTION.` 暖金双跳 ECG 归黑 | 已实现（待署名替换与验收） |

## 常用命令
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

# 5. 导出局部预览片段（例如 118.36s 起 15 秒 720p30）
npm run render:preview -- --start 118.36 --duration 15

# 6. 导出完整带原曲正式成片（仅在全片审片定稿后执行）
npm run render:1080p
npm run render:4k
```

## 文档索引
- **工程与美学宪法**（规范、红线、分段工作流与文档同步规则）：[AGENTS.md](AGENTS.md)
- **逐秒分镜与制作进度总表**：[docs/STORYBOARD_MASTER.md](docs/STORYBOARD_MASTER.md)
- **下一阶段精修指导（当前活跃）**：[docs/ACT1_POLISH_V11_SPEC.md](docs/ACT1_POLISH_V11_SPEC.md)
- **视觉语域与套件手册**（活跃/废弃模块与资产规范）：[docs/KIT.md](docs/KIT.md)
- **历史归档**：[docs/archive/DESIGN_V2_V3.md](docs/archive/DESIGN_V2_V3.md) | [docs/archive/BENCHMARK_RESEARCH.md](docs/archive/BENCHMARK_RESEARCH.md)
