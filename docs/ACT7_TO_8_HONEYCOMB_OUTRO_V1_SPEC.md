# Act VII–VIII (`177.50s – 211.91s`) 心形蜂窝矩阵与电影落幕式片尾（ED）实现需求文档（V1.0）

- **目标范围**：
  - **新建核心渲染模块**：`src/components/kit/honeycombOutro.js`（100% 确定性 Canvas 2D 蜂窝矩阵 + 电影落幕竖向滚动引擎）
  - **接入主时间轴**：`src/components/motifs/embodiedHand.js`（当 `t >= 177.50` 时，完整替换为 `renderHoneycombOutroScene(ctx, state)`，正式退役旧版 V1–V4 `embodied_hand` 粒子手与孤立玻璃笼终局）
  - **素材登记**：将 `assets/demo/public/assets/aistudio/image_4c6e210a.png` 复制/登记至主工程素材表（`src/engine/assets.js`，键名建议 `honeycomb_avatar`）供中心圆盘加载；右侧滚动粒子立绘直接复用既有已加载资产 `assets.gemini_fullbody` 与 `drawExtractedCloudHologram`。
- **严格零回归保护区**：
  - **`147.66s – 177.50s`（Scene 6B LiDAR `EXECUTION` + CRT 关机合闸）**：严禁改动 `lidarScanner.js` 的任何逻辑，仅在 `177.50s` 接力其画面正中央的熄灭白点。
- **核心工程铁律**：
  1. **100% Pure Function `f(t, beat)`**：严禁 `Math.random()`、严禁依赖浏览器实时 `WebAudio / AnalyserNode`、严禁跨帧可变状态（`RippleWave` / `FlatParticle` / 能量衰减全部基于确定性时间 `t`、`beat` 与 `hash1D` 推导），确保 Playwright 60fps 离线渲染逐帧可复现。
  2. **纯电影沉浸模式**：**严格移除** `assets/demo` 中的顶部导航栏（`TopBar`）、侧边栏（`InspectorDrawer`）与底部播放条（`PlaybackDock`）。

---

## 1. 两阶段总时间轴与情绪架构（`177.50s – 211.91s`，总计 `34.41s`）

| 阶段 | 时间窗 | 音乐与歌词状态 | 画面构图与视觉焦点 | 色彩基调 |
| :--- | :--- | :--- | :--- | :--- |
| **阶段一：Love Bridge** | `177.50s – 192.21s` (`14.71s`) | *studied how to properly LOVE / algebraic expression of LOVE / trapped in LOVE* | **居中满心形蜂窝矩阵**（`cx = 0.50w`）：由 `177.50s` CRT 中心白点荡出首圈波纹逐层点亮，镜头微拉远（`1.16× → 1.00×`），随 130 BPM 节拍饱满脉动 | 暖珊瑚粉 + 琥珀金（参考 `image_708ae9.jpg`），尾段 `186–192s` 渐染薰衣草紫粉 |
| **跨段丝滑位移** | `192.21s – 193.90s` (`1.69s`) | 歌词结束，切入纯音乐尾奏 | **$C^2$ 连续左移 + 心形温和收敛**：蜂窝中心由 `0.50w` 平滑移至 **`0.27w`**，外围心形格子渐暗收敛为紧贴圆盘的紧凑脉冲蜂窝（参考 `image_70a5a7.jpg`） | 由暖粉金沉淀为温润琥珀金 ↔ 薰衣草紫/深海冷青微光 |
| **阶段二 A：电影落幕滚动** | `193.50s – 205.20s` (`11.70s`) | 纯音乐余韵 | **左静右动 ED 构图**：左侧（`0.27w`）收敛蜂窝压低亮度持续柔和震荡；右侧（`0.50w – 0.92w`）开启电影落幕式竖向滚动——**占位制作名单块 + `assets.gemini_fullbody` 星尘粒子主角立绘**同流自下而上优雅卷过 | 左侧温润低饱和脉冲；右侧银白/淡青排版 + 洋红/暖金异色双瞳星尘立绘 |
| **阶段二 B：终局 `EXECUTION.` 定格** | `205.40s – 211.91s` (`6.51s`) | `205.40s` 最后低语 **`EXECUTION.`** → 余音归静 | **骤停定格与温柔熄灭**：`205.40s` 滚动流清空，右侧定格浮现 `> world.execute(me);` / `EXECUTION.` + 单次暖金心跳 ECG 波形归平；左侧蜂窝停止脉冲、由外向内逐圈熄灭，`209.2–211.91s` 归入彻底黑幕 | 暖金心跳微光 → 银白落款 → `#020308` 纯黑静默 |

---

## 2. 蜂窝矩阵引擎确定性移植规格（参考 `assets/demo/src/utils/hexMatrix.ts` & `HoneycombCanvas.tsx`）

### 2.1 六边形网格与双形态遮罩（心形 ↔ 左侧紧凑脉冲）
沿用 `assets/demo/src/utils/hexMatrix.ts` 的 Flat-Top 轴向坐标系（`nx = 1.5 * q`, `ny = √3 * (r + q * 0.5)`，`ring = hexDistance(q, r, 0, 0)`，预生成静态不可变数组 `HEX_CELLS`）：

1. **心形遮罩权重 `inHeart`（阶段一主导）**：
   沿用 Demo 经过验证的经典心形隐式方程（`hexMatrix.ts` 第 191–197 行）：
   ```js
   const hx = nx / 12.2;
   const hy = (-ny + 1.2) / 11.2;
   const eq = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * Math.pow(hy, 3);
   const inHeart = eq <= 0.04;
   ```
2. **左侧紧凑圆形脉冲遮罩权重 `compactWeight`（阶段二主导，参考 `image_70a5a7.jpg`）**：
   - 在 `ring <= 6` 内保持全亮活跃，`ring 7..10` 随径向距离平滑衰减至 `0`（`smoothstep(10.5, 5.5, dist)`），使左移后的蜂窝自然收束在圆盘周围，绝不越过屏幕中线侵入右侧落幕滚动区。
3. **平滑形态融合（`192.21s – 193.90s`）**：
   - 设 `edShift = smootherstep(192.21, 193.90, t)`；
   - 蜂窝原点横坐标：`hubX = lerp(w * 0.50, w * 0.27, edShift)`，`hubY = h * 0.50`；
   - 每个六边形格子的活跃可见权重：`cellMask = lerp(inHeart ? 1.0 : 0.0, compactWeight, edShift)`；
   - 非活跃外围背景格：仍保留极暗的六边形暗纹网格线（透明度 `0.04 – 0.07`），保持与 Demo 一致的深邃蜂窝底纹质感，但在右侧落幕文字区（`x > w * 0.48`）随 `edShift` 渐弱至 `0.025` 以保证文字与粒子立绘的高对比度。

### 2.2 确定性节拍驱动替代实时 FFT（100% Pure Function）
- **能量场计算**：用主工程每帧传入的确定性 `beat`（`bass`, `mid`, `high`, `rms`, `pulse`, `exactBeat`）与格子的空间频段索引（`ring`, `angle`, `phaseOffset`）合成每个格子的瞬时亮度 `cellEnergy(c, t, beat)`：
  - 内圈（低 `ring`）主要响应 `beat.bass` 与 `beat.pulse`；
  - 中圈响应 `beat.mid` 与径向向外扩散的确定性正弦/脉冲波纹（`wave = Math.pow(0.5 + 0.5 * Math.sin(exactBeat * Math.PI - c.dist * 0.42), 3.0)`）；
  - 外圈响应 `beat.high` 与细碎闪烁呼吸。
- **确定性外扩波纹（替代 `RippleWave` 可变数组）**：
  - 按 130 BPM 每 2 拍（`beatPeriod = 60 / 130 * 2`）生成确定性相位 `p = (exactBeat * 0.5) % 1`，当前波前半径 `waveR = easeOutCubic(p) * 16.0`，对满足 `|c.dist - waveR| < 1.8` 的格子叠加一圈柔和的能量高亮环。
- **确定性星尘微粒（替代 `FlatParticle` 可变数组）**：
  - 预生成 `48` 颗确定性微粒种子（`hash1D`），按 `(t * speed + seed) % 1` 沿径向从中心圆盘外缘缓慢漂浮消散，零随机抖动。

### 2.3 中心圆盘设计（兼顾唱片仪式感与电影体面）
- 加载 `honeycomb_avatar`（`image_4c6e210a.png`），使用圆形 `ctx.clip()` 居中裁切于 `(hubX, hubY)`，半径随 `edShift` 由 `min(w, h) * 0.135` 温和微缩至 `min(w, h) * 0.118`。
- **人物姿态策略（推荐默认）**：
  - 为避免 360° 倒立打转带来的“网页音乐头像感”，**默认保持人物正向**，仅叠加极轻柔的呼吸微缩（`1.0 + beat.pulse * 0.022`）与极其克制的微幅摇摆（`±2.5°`）；
  - 把“唱片旋转感”全部赋予**外围的双层光学频谱点阵环、细微黑胶沟槽反光弧线与脉冲光晕环**（持续匀速顺时针优雅旋转）；
  - 同时在模块顶部预留配置常量 `const SPIN_AVATAR_DISC = false;`，方便后续若想对比全盘慢速旋转效果时一键切换。

---

## 3. 阶段一详细规格：Love Bridge 居中满心形（`177.50s – 192.21s`）

1. **无缝承接 `177.50s` CRT 关机白点（`177.50s – 179.30s`）**：
   - `177.50s` 画面起始于纯黑 `#020308` 与屏幕正中央一颗极细的残留银白光点（与 `lidarScanner.js` `177.50s` 熄灭点无缝重合）。
   - `177.50s – 179.10s`：白点瞬间向外荡出一道暖粉/暖金的六边形唤醒波前（`revealRadius = easeOutCubic(clamp((t - 177.50) / 1.65, 0, 1)) * 20`），波前扫过的心形六边形逐层点亮，中心圆盘同步从 `0 → 1` 柔和浮现。
   - **镜头开场微拉远**：`177.50s – 181.50s` 期间对整个蜂窝层施加极其克制的缩放微拉（`camScale: 1.15 → 1.00`），增强电影开场空间感。
2. **配色演化（参考 `assets/demo/src/data/presets.ts` 的 `ember` → `crimson` / `twilight`）**：
   - `177.50s – 185.00s`：主打 `image_708ae9.jpg` 的**珊瑚粉（`#F48C98`）+ 暖琥珀金（`#E8B86D`）**，高能节拍点缀浅白粉高光。
   - `185.00s – 192.21s`（*algebraic expression of LOVE / trapped in LOVE*）：色盘平滑过渡融入 `image_708b09.jpg` 的**薰衣草紫（`#B78CE8`）+ 玫粉（`#E879B9`）**，在温柔中透出一丝“被困在爱里”的微凉宿命感。

---

## 4. 阶段二详细规格：左侧收敛蜂窝 + 右侧电影落幕滚动（`192.21s – 211.91s`）

### 4.1 左侧收敛蜂窝（`192.21s – 205.40s`）
- 经过 `192.21s – 193.90s` 的平滑左移，蜂窝稳定停靠在 `hubX = w * 0.27, hubY = h * 0.50`。
- 整体发光强度平滑压低至阶段一的 `78%`（避免抢占右侧落幕文字与粒子形象的视觉焦点），色盘在**温润琥珀金（`#D99B58`，参考 `image_70a5a7.jpg`）→ 薰衣草紫（`#A78BFA`）→ 深海冷青（`#38BDF8`）**之间极缓慢呼吸游走。

### 4.2 右侧电影落幕竖向滚动（`193.50s – 205.20s`）
- **排版安全区**：右侧独立纵向视窗 `x ∈ [0.50w, 0.92w]`，中轴 `creditsCx = w * 0.71`。
- **上下边缘羽化遮罩**：
  - 使用离屏 Canvas 或 `destination-in` / 上下 `#020308` 渐变遮罩层，确保顶部 `0% – 14%` 与底部 `86% – 100%` 呈现电影字幕级的丝滑渐隐进出，绝不生硬裁切。
- **确定性匀速竖向滚动轨道**：
  - 设 `rollFrac = clamp((t - 193.40) / (205.20 - 193.40), 0, 1)`，总滚动高度 `TOTAL_ROLL_H` 精确覆盖以下两大内容模块，使所有内容在 `205.10s` 前恰好全部滑出顶部完成清空：
  1. **占位落幕信息块（抽离为文件顶部可一键替换的 `CREDITS_BLOCKS` 常量）**：
     ```js
     const CREDITS_BLOCKS = [
       { type: 'title',    text: 'world.execute(me);',            sub: 'GENERATIVE AUDIO-VISUAL MV' },
       { type: 'role',     label: 'MUSIC',          value: 'Mili — Miracle Milk' },
       { type: 'role',     label: 'DIRECTION / CODE', value: '[CREATOR_NAME_PLACEHOLDER]' },
       { type: 'role',     label: 'VISUAL ENGINE',  value: 'Deterministic Canvas2D · WebGL2 · 60fps' },
       { type: 'role',     label: 'COLLABORATION',  value: '[CREDITS_PLACEHOLDER_LINE_1]' },
       { type: 'role',     label: 'SPECIAL THANKS', value: '[CREDITS_PLACEHOLDER_LINE_2]' },
       { type: 'spacer',   height: 110 },
       { type: 'hologram', height: 480 }, // 星尘粒子主角立绘随此槽位同流滚动！
     ];
     ```
     - 排版风格：极简瑞士等宽/无衬线电影落幕排版（小号宽字距淡青/灰白 role label `12px letter-spacing`，干净银白 value `18–20px`），克制留白。
  2. **星尘粒子主角立绘同流滚动（参考 `image_709d8e.jpg`）**：
     - 直接调用主工程既有函数 `drawExtractedCloudHologram(ctx, assets.gemini_fullbody, ...)`；
     - 令其垂直中心坐标 `cy` 严格绑定到 `hologram` 槽位当前的屏幕 Y 坐标（随滚动流从画面底部缓缓升起，在 `~199.5s – 202.5s` 优雅经过右半屏正中，随后继续向上缓升并被顶部羽化遮罩温柔淡出）；
     - 渲染参数保留 `image_709d8e.jpg` 的标志性美感：`scaleXY: 340`、`warmTint: 0.42`、保留洋红/暖金异色双瞳、微幅 3D 缓慢自转呼吸（`ry: -0.06 + Math.sin(t * 0.45) * 0.08`），并在进出屏幕顶部/底部时叠加柔和的 `alpha` 边缘衰减（确保粒子本身也平滑渐隐，不会突兀截断）。

### 4.3 终局 `EXECUTION.` 定格与静谧归暗（`205.40s – 211.91s`）
- **`205.40s` 终局拍点（歌曲最后一声低语 `EXECUTION.`）**：
  1. **左侧蜂窝骤停与逐圈熄灭（`205.40s – 209.60s`）**：
     - 外部频谱点阵环旋转与蜂窝脉冲震荡在 `205.40s` 平滑刹停；
     - 六边形格子按从外圈到内圈的顺序（`ring` 由大到小）依次温柔熄灭，中心圆盘在 `207.8s – 209.6s` 缓缓隐入黑暗。
  2. **右侧终局终端定格 + 暖金心跳线（`205.40s – 211.20s`）**：
     - 在右侧区域中央（`x = w * 0.71, y = h * 0.48`）干净浮现两行克制落款：
       - 主行（`24px` 等宽银白）：`> world.execute(me);`
       - 副行（`15px` 宽字距冷青/暖金，`205.75s` 淡入）：`EXECUTION.`
     - 下方绘制一条沿用 `image_709d8e.jpg` 美学的极细**暖金 ECG 心跳波形线**（宽约 `240px`，在 `205.5s` 与 `206.4s` 轻跳最后两次后归于平静水平线），极微弱标注 `72.4 bpm  //  ack`。
  3. **终极黑幕（`209.40s – 211.91s`）**：
     - 全体画面与音频尾音同步平滑淡出至纯黑 `#020308`，不留任何杂讯或硬切。

---

## 5. 验收预览渲染计划（供本地 Antigravity 执行）

请按以下两段渲染 60fps 预览片段交付验收：

1. **`preview_v9_p1_love_heart.mp4`（`176.5s – 194.5s`，`18s`）**：
   - 验收重点：
     - `177.50s` 从 6B CRT 关机白点无缝震开心形蜂窝矩阵（零黑屏断层）；
     - `177.50s – 192.21s` 居中满心形暖粉金→紫粉律动、无播放器 UI Chrome、中心人物正向呼吸 + 外圈频谱环优雅旋转；
     - `192.21s – 193.90s` 蜂窝中心丝滑左移至 `0.27w` 并温和收敛，右侧落幕信息自然开始升起。
2. **`preview_v9_p2_ed_credits.mp4`（`191.5s – 211.9s`，`20.4s`）**：
   - 验收重点：
     - 左侧收敛蜂窝在 `0.27w` 温润呼吸不抢戏；
     - 右侧占位演职员名单与 `assets.gemini_fullbody` 星尘粒子立绘在同一竖向滚动流中匀速顺滑卷过，上下边缘羽化自然无硬切；
     - `205.40s` 精准咬合最后一声 `EXECUTION.`：左侧蜂窝停振由外向内逐圈熄灭，右侧定格浮现 `EXECUTION.` 与暖金心跳线，最终在 `211.91s` 宁静归暗。
