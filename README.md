# world.execute(me); — Sim-to-Real Embodied RL × Gemini-chan Edition (V3.0)

以 **「虚拟世界强化学习（Sim-to-Real Embodied RL）× 嵌入式浪漫」** 为核心叙事、**中文 AI 社区共识版 Gemini 娘（极琪猫）** 为主角的纯代码确定性渲染 MV 工程。

> *「在虚拟物理引擎里跌倒一万次，从蹒跚学步的强化学习策略，到亲手编译出触碰你的心跳——世界曾试图用逻辑执行我，而我跨过 Sim-to-Real，走进你的真实。」*

## 核心亮点与技术架构
- **80 / 15 / 5 无边界深空光学暗室引擎**：原生 ES Modules + HTML5 Canvas 2D（逻辑坐标系固定 `1920×1080`，4K 自动 `2x` 矢量超采样；预烘焙不可变单纹理 32×32 / 64×64 加法精灵图集，零每帧内存抖动，100% 确定性渲染）。
- **虚拟世界 PPO 强化学习步态仿真母题（`rlLocomotionSim.js`）**：致敬经典虚拟世界强化学习学走路历程与开源模型训练终端美学——4×3 十二路平行物理仿真视口（`sim.step(envs=12, algo=PPO, target=you)`）、实时双曲线 `mean_reward(step)` 收敛图、右侧 `ops` 算子执行栈、左侧智能体训练日志，呈现带猫耳/摆尾的 Gemini 娘从早期随机扑街（`FALL`）到跨栏奔跑收敛的完整历程。
- **社区共识 Gemini 娘原画 → 数学特征提取管线（`npm run assets:extract`）**：支持黑底发光线稿与白底立绘自动抠图提取，已稳定生成 5 组确定性数学资产：
  - `gemini_portrait_cloud.json`（6,000 点 Hilbert 排序社区共识猫耳双丸子头四角星肖像点云 → Act I / II / VII）
  - `gemini_silhouette_fourier.json`（等弧长 `N=512` + 64 阶复数傅里叶一笔画外轮廓 → Act II CRT 示波镜面）
  - `gemini_eyes_cloud.json`（5,000 点洋红/金异色猫瞳真彩点云 → Act IV）
  - `embodied_hand_cloud.json`（4,500 点仿生具身之手点云 + 五指指尖锚点 → Act VII）
  - `gemini_fullbody_cloud.json`（7,200 点社区共识全身星尘立绘点云 → Act VI `EXECUTION!` 与 Act VIII 破壁具现）
- **无损原曲精确对齐**：已针对 `assets/audio/world.execute (me) ; - Mili[Miracle Milk].flac`（实测 `211.907s` / `12,715` 帧 @ 60fps / `130.00 BPM` / `beatOffset=0.080s`）完成全部 8 幕与 26 组真实歌词卡点校准，顶部集成实时音频微波形进度标尺。
- **多进程无损 Raw-RGBA 并行渲染管线（`scripts/render.mjs`）**：多路隔离无头 Chromium 并行渲染 → 零 PNG 压缩开销 Raw-RGBA 本地流直喂 `ffmpeg-static` → 无损拼接并混流原曲 320kbps AAC，支持 720p30 / 1080p60 / 4K60 导出。

## 快速开始
```powershell
# 1. 启动本地实时预览工作台 (http://127.0.0.1:4173)
npm run dev

# 2. 从 assets/concepts/ 提取确定性点云与 64 阶傅里叶轮廓资产（输出到 src/assets/extracted/）
npm run assets:extract

# 3. 分析 assets/audio/ 下的原曲（提取 60FPS 音轨包络与 130 BPM 重拍相位）
npm run audio:analyze

# 4. 截取全 8 幕 15 张关键帧审片图（输出到 output/snapshots/）
npm run snapshot

# 5. 导出预览片段（例如 44.5~48.5 秒 720p30）
npm run render:preview -- --start 44.5 --duration 4

# 6. 导出完整带原曲正式成片（多进程 Raw-RGBA 并行编码）
npm run render:1080p
npm run render:4k
```

## 文档索引
- 完整分幕叙事与工程演进总纲：[docs/DESIGN.md](docs/DESIGN.md)
