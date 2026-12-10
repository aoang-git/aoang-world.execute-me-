# world.execute(me); — Embedded Romance (Gemini-chan Edition)

以 **「嵌入式浪漫（Embedded Romance）」** 为主题、**Gemini 娘（极琪猫）** 为主角的纯代码确定性渲染 MV 工程。

## 技术方案
- **确定性渲染引擎**：原生 ES Modules + HTML5 Canvas 2D（逻辑坐标系固定 `1920×1080`，4K 自动 `2x` 矢量超采样，无构建器，毫秒级热更新）。
- **交互式预览工作台**：零依赖 Node HTTP 服务，支持实时播放、逐帧步进（`←`/`→`）、8 幕一键跳转与原曲自动挂载。
- **离线无损导出管线**：`playwright-core` 复用本机 Chrome 逐帧精确步进 → PNG 管道直喂 `ffmpeg-static` → 封装 1080p60 / 4K60 MP4。
- **AI 视觉闭环审片**：`npm run snapshot` 一键输出多时间点关键帧 PNG，支持“改代码 → 截帧 → 看图精修”迭代流。

## 快速开始
```powershell
# 1. 启动本地实时预览工作台 (http://127.0.0.1:4173)
npm run dev

# 2. 放入原曲（任意 mp3/wav/flac/m4a 到 assets/audio/）并提取 60FPS 音轨包络
npm run audio:analyze

# 3. 截取关键帧审片图（输出到 output/snapshots/）
npm run snapshot

# 4. 导出预览片段（例如 0~4 秒 720p30）
npm run render:preview -- --start 0 --duration 4

# 5. 导出正式成片
npm run render:1080p
npm run render:4k
```

## 文档索引
- 初期创意与分幕设计构思：[docs/DESIGN.md](docs/DESIGN.md)
