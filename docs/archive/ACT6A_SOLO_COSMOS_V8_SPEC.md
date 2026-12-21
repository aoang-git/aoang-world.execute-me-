# Act VI Scene 6A-Solo (`131.35s – 148.60s`) 星空运镜、双星光学交辉与 LiDAR 跨幕点云桥接需求文档（V8.0）

- **目标范围**：
  - `src/components/kit/geminiCosmos3D.js`（Scene 6A-Solo：`131.35s – 147.66s`）
  - `src/components/kit/lidarScanner.js`（仅微调 `147.66s` 入口衔接平滑度，不改动后续 Phase 1–5 既有编排）
- **前置基线**：V7.3 已验收通过 6A 服务器通道冲出与 `131.35s` 中心洋红星点（`μ Tejat`）零错位 Match Cut；本版本**严禁破坏 `131.35s` 处 `μ Tejat` 的画面坐标、亮度与跨幕匹配**。
- **核心铁律（不可违背）**：
  1. **100% Pure Function `f(t, beat)`**：严禁 `Math.random()` 与跨帧可变状态，所有粒子与闪烁均由 `hash1D` 和时间 `t` 确定性推导。
  2. **Pure Cinema 克制原则**：`131.35s – 146.74s` 星空全段**严格零星座连线、零文字标签、零 HUD**；仅通过纯光学光比、衍射星芒与构图节奏传递双子座与异色双星母题。
  3. **零空转死秒 + 跨幕隐喻连续性**：消除后段 5–6 秒静态空转，并以 **"深空恒星 3D 点云 → LiDAR 激光扫描 3D 点云"** 取代生硬的黑屏硬切。

---

## 1. 现状诊断与改造目标总览

| 痛点（现状） | V8.0 改造方案 | 对应时间窗 |
| :--- | :--- | :--- |
| 6A `3.1×` 超高速冲出后，切入星空 `131.35–133.18s` 刹停略急；公转拉远阶段空间介质偏薄 | 增加出口惯性大虚化星尘余韵（指数减速消散）+ 新增近景 3D Foreground Bokeh Dust 视差层 + 深化星云光雾呼吸层次 | `131.35s – 142.00s` |
| `142s – 147.6s` 视角锁住后静态空转达 5–6 秒，与 130 BPM 器乐 Solo 推进感脱节 | 重构 `computeCosmosCamera(t)`：`142.2s` 对齐地球视角凝视 `~1.8s`，`144.0–146.74s` 进入二段慢推 + 极微滚转（Roll）+ 节拍星芒/星云呼吸蓄力 | `141.50s – 146.74s` |
| 不画连线时双子座主星与 4,200 颗背景星光比不够拉开，观众不易读出 Gemini 与双子母题 | `earthLock → 1` 时压暗背景星场 `25%–32%`、提升 16 颗双子座主星光比；`α Castor`（冰蓝）与 `β Pollux`（暖金）在弦乐高潮期做**纯光学同步双星交辉** | `141.50s – 146.74s` |
| `147.06–147.60s` 纯黑淡出后硬切冷青 LiDAR，两幕完全割裂 | 废除黑屏淡出；在 `146.737s – 147.660s`（精确提前 2 拍 = 1 个 `SLOW_SWEEP_DUR`）引入 **Pre-Sweep 0 冷青激光束**，扫过处剥离星云并将恒星坍缩为冷青 3D 点云，`147.66s` 由 `lidarScanner.js` Sweep 1 同速无缝接管 | `146.74s – 148.00s` |

---

## 2. 详细技术规格

### 模块 A：6A 冲出动量余韵与深空纵深厚度（`geminiCosmos3D.js`）

#### A1. 出口惯性星尘余韵（`131.35s – 133.10s`）
- 保持 `μ Tejat` 在 `131.35s – 133.18s` 期间绝对静止居中、与 6A 出口 `0px` 零错位。
- 新增 `22` 颗确定性近景大虚化惯性粒子（`EXIT_STREAK_MOTES`，使用 `hash1D` 生成固定径向方位角与初始半径）：
  - 在 `131.35s – 132.95s` 之间，粒子沿画面中心向外围做**指数衰减径向滑行**（位移比例遵循 `easeOutExpo(clamp((t - 131.35) / 1.55, 0, 1))`），模拟冲出通道后的惯性余速自然减慢至太空失重静止。
  - 视觉表现：外围大半径柔和 Bokeh 散景光斑（半径 `4px – 14px`，低透明度 `0.06 – 0.16`，颜色取 `#7EEBFF`、`#FF3E9D`、`#FFC857`），切忌抢占中心 `μ Tejat` 焦点。

#### A2. 近景 3D 星尘视差层（`FOREGROUND_DUST`，`133.18s – 146.74s`）
- 在 `REGIONAL_STARS` 之前新建 `40` 颗确定性三维近景微尘（`z ∈ [-340, -70]`，横向散布覆盖轨道飞行路径）：
  - 使用同一套 `projectPoint(wx, wy, wz, cam, cx, cy, fov)` 投影；当 `zCam < 180` 时自动放大并降低透明度模拟浅景深大虚化（`bokehRadius = clamp(p.s * 3.8, 1.8, 16)`，`alpha <= 0.14`）。
  - 在 `133.18s – 141.5s` 公转拉远期间，这些近景散景星尘会轻柔掠过镜头前景，显著增强宇宙的立体纵深感。

#### A3. 深空星云层次与音乐微呼吸（`drawDeepSpaceBackdrop`）
- 保留现有 4 层高斯星云光雾（`drawVeil`），新增 1 层偏冷青/深蓝的高空星云暗带（`rgb: '26, 92, 138'`, 基础 alpha `0.065`），与原有暗紫/洋红形成冷暖空间层次。
- 在 `143.0s – 146.74s` 期间，将 `veilAlpha` 的音乐增益系数平滑抬升（`rms * 0.48 → rms * 0.72 + bassDrive * 0.22`），让背景星云随器乐 Solo 尾声有克制地呼吸起伏。

---

### 模块 B：消除空转死秒 — 二段推进运镜重构（`geminiCosmos3D.js`）

#### B1. 重构 `computeCosmosCamera(t)` 轨道与推进曲线
将 `computeCosmosCamera(t)` 的返回值扩展为 `{ fx, fy, fz, yaw, pitch, roll, dist, fovScale }`：

1. **静态凝视期（`131.35s – 133.18s`）**：保持不变（`fx/fy/fz = MU_STAR`, `yaw = 73.0°`, `pitch = 0.055`, `roll = 0`, `dist = 210`, `fovScale = 1.0`），确保 Match Cut 零改动。
2. **主公转归位期（`133.18s – 142.30s`）**：
   - 将原本拖到 `s = 0.88`（`145.9s`）才收完的公转收紧，令 `yaw`（`73.0° → 0.0°`）、`pitch`（`0.055 → 0.0`）与 `fx/fy/fz → (0,0,0)` 在 `t ≈ 142.30s`（`s ≈ 0.63`）平滑归零，使双子座完整正视角提早稳定呈现。
   - `dist` 先平滑拉远至 `675`（`133.18s → 139.8s`），再轻柔回落至 `620`（`139.8s → 142.3s`）。
3. **经典构图凝视窗口（`142.30s – 144.00s`，`~1.7s`）**：
   - 保持 `yaw = 0°`, `pitch = 0°`，`dist` 仅做极轻微惯性漂移（`620 → 608`），让观众清晰读出双子座全貌与双星交辉。
4. **二段情绪推进与蓄力期（`144.00s – 146.74s` → 延续至 `147.66s`）**：
   - 令 `pushPhase = smoothstep(143.80, 147.66, t)`（采用平滑缓入，绝无速度折点）：
     - **持续慢推**：`dist` 从 `608` 持续推进至 `510`（星群在镜头前稳步放大，产生向现实世界坠落前的引力吸入感）。
     - **克制轴向微滚转**：`roll` 从 `0°` 平滑滚转至 `+3.2°`（`+0.056 rad`），打破横平竖直的静态僵硬感。
     - **焦距微收紧**：`fovScale` 从 `1.0` 平滑微增至 `1.08`，配合 `dist` 推进制造轻微的深空压迫张力。
- **统一应用 `cam.roll`**：在 `projectPoint()` 与 `drawDeepSpaceBackdrop()` 的 4,200 颗 `SKY_STARS` 投影中，在 `yaw`/`pitch` 旋转后统一施加平面 `roll` 旋转，确保前景星、双子主星与背景天球 100% 刚体同步，绝不产生错位。

#### B2. 后段节拍驱动呼吸（`143.50s – 146.74s`）
- 定义 `soloBuild = smoothstep(143.50, 146.60, t)`。
- 在 `143.50s – 146.74s` 期间，将 `globalRhythm` 的鼓点/低频权重由 `beatPulse * 0.36 + bassDrive * 0.24` 渐进增强至 `beatPulse * (0.36 + 0.24 * soloBuild) + bassDrive * (0.24 + 0.18 * soloBuild)`，让双子座星芒随 130 BPM 鼓点形成克制但清晰可感的呼吸脉动。

---

### 模块 C：纯光学双星交辉 & 主次光比拉开（`geminiCosmos3D.js`）

严格遵循**零连线、零标签**原则，仅用光学亮度阶梯与双星交辉提升双子座辨识度：

#### C1. 视角对齐时的背景星场光比压暗（`earthLock` 联动）
- 当 `earthLock`（基于 `Math.hypot(cam.yaw, cam.pitch)`，在 `t ≈ 141.0s → 142.3s` 趋近 `1.0`）升高时：
  - `drawDeepSpaceBackdrop` 中 4,200 颗 `SKY_STARS` 的整体亮度乘以 `bgStarDim = lerp(1.0, 0.70, earthLock)`（压暗 `30%`），同时 `REGIONAL_STARS` 乘以 `lerp(1.0, 0.76, earthLock)`。
  - 16 颗 `GEMINI_STARS` 中 `hero: true` 的 6 颗核心骨架星（`Castor`, `Pollux`, `Alhena`, `Mebsuta`, `Mekbuda`, `Tejat`）核半径与星芒清晰度提升 `18% – 25%`，其余 10 颗双子座成员星提升 `10% – 14%`。
  - 效果：不需要任何一条连线，随着镜头归位，杂星自然退居幕后，双子座 16 颗主星如宝石般从深空浮现。

#### C2. `α Castor`（冰蓝）× `β Pollux`（暖金）纯光学同步双星交辉（`142.20s – 146.74s`）
- 仅针对 `st.id === 'alpha'`（`#7EEBFF`）与 `st.id === 'beta'`（`#FFC857`）：
  - 定义交辉包络：`twinResonance = smoothstep(142.00, 143.40, t) * earthLock`。
  - **同步呼吸相位**：两颗星共享同一条慢速音乐呼吸波 `twinBreath = 0.5 + 0.5 * Math.sin(exactBeat * Math.PI * 0.5 - 0.4)`（每 4 拍完成一次舒缓呼吸，叠加 `midDrive * 0.35 + beatPulse * 0.25`）。
  - **纯光学表现**：
    1. **双色宽银幕星芒（Anamorphic Flare）**：在原有 4 向衍射星芒基础上，为 `Castor` 和 `Pollux` 额外绘制一条极纤细、柔和衰减的水平电影宽银幕光学拉丝（长度 `spikeLen * (1.45 + 0.45 * twinBreath) * twinResonance`，中心高白、两翼分别为 `#7EEBFF` 与 `#FFC857`，alpha `0.38 – 0.62`）。
    2. **外围光学晕染交融**：在两星中心额外叠加一层宽半径低饱和软光晕（`coreR * 11.5`，alpha `0.16 * twinResonance * (0.7 + 0.3 * twinBreath)`），使左上方的冰蓝 `Castor` 与暖金 `Pollux` 的外晕在视觉上隐约交汇呼吸，用纯光学隐喻呼应主角的双子/异色瞳母题。

---

### 模块 D："星空 3D 点云 → LiDAR 激光扫描点云" 跨幕视觉隐喻桥（`146.737s – 148.00s`）

#### D1. 精确节拍对齐参数（130.00 BPM 严格锁步）
- `lidarScanner.js` 中已知：
  - `LIDAR_START_T = 147.66`
  - `SLOW_SWEEP_DUR = (60 / 130.0) * 2 = 0.923077s`（精确 2 拍）
  - Sweep 1 扫描坐标：`scanX = lerp(-0.15, 1.15, sweepFrac)`（从左向右）
- 因此在 `geminiCosmos3D.js` 中定义 **Pre-Sweep 0**：
  - `PRE_SWEEP_DUR = (60 / 130.0) * 2`（`0.923077s`）
  - `PRE_SWEEP_START_T = GEMINI_COSMOS_END_T - PRE_SWEEP_DUR`（`146.736923s`）
  - 当 `t >= PRE_SWEEP_START_T` 时：
    - `sweep0Frac = clamp((t - PRE_SWEEP_START_T) / PRE_SWEEP_DUR, 0, 1)`
    - `scan0X = lerp(-0.15, 1.15, sweep0Frac)`
    - `beam0X = scan0X * w`
- **彻底废除旧黑屏淡出**：删除原有的 `blackoutFade = smoothstep(147.06, 147.60, t)` 全屏黑罩逻辑。

#### D2. 左右分区降维渲染（`146.737s – 147.660s`）
1. **右侧未扫描区（`x >= beam0X`）——深空浪漫保留**：
   - 使用 `ctx.save(); ctx.beginPath(); ctx.rect(Math.max(0, beam0X), 0, w - Math.max(0, beam0X), h); ctx.clip();` 包裹深空渐变背景、星云光雾（`drawVeil`）以及未扫描区域的光学恒星渲染。
   - 左侧 `x < beam0X` 的底色直接为纯黑 `#020308`（与 `lidarScanner.js` 第 2065 行 `ctx.fillStyle = '#020308'` 像素级一致）。
2. **激光前沿击中瞬间（`|px - beam0X| <= 22px`）——采样激励闪点**：
   - 每当冷青激光束扫过一颗双子座主星或高亮背景星，在交点处触发一次短暂的冷青/银白脉冲（`hit = 1 - Math.abs(px - beam0X) / 22`）：绘制一个锐利高光点（`#ECFFFF`）+ 微小冷青光环（`#40F4FF`，半径 `6–14px`），视觉上明确传达"激光雷达捕获并采样了这颗星的三维坐标"。
3. **左侧已扫描区（`px < beam0X`）——去饱和坍缩为冷青 3D LiDAR 点云**：
   - 所有已被光柱扫过的 16 颗 `GEMINI_STARS`、`REGIONAL_STARS` 以及 `tier >= 1` 的 `SKY_STARS`：
     - **瞬间剥离**暖金/洋红/星云色彩与光学衍射星芒；
     - **坍缩为冰冷的 LiDAR 采样点云**（颜色统一为 `#40F4FF` / 亮核 `#B8FCFF`）；
     - 加入极轻微的**未校准测距抖动（Range Scatter）**：利用 `hash1D` 确定性偏移 `±3px ~ ±14px`（模拟 `lidarScanner.js` Phase 1 的 `CAL_UNSYNC` 未校准散射质感），并在每颗主星周围生成 `4–6` 个细微的冷青散射子点，强化"点云化"视觉认知；
     - **磷光余晖衰减**：令 `trailAge = clamp((beam0X - px) / (w * 0.85), 0, 1)`，点云透明度按 `Math.pow(1 - trailAge, 1.45) * (1 - smoothstep(0.88, 1.0, sweep0Frac))` 平滑衰减——这样在 `t = 147.65s` 激光束刚划出画面右缘时，整个星空点云恰好余晖收束至 `#020308` 纯黑边缘（残余亮度 `< 0.05`），为 `147.66s` 的 Sweep 1 留出干净且毫无黑屏停顿的无缝接力面。
4. **Pre-Sweep 0 激光光柱光学绘制**：
   - 视觉语言严格对齐 `lidarScanner.js` 的 `drawLaserSweepOptics`：
     - 核心亮线 `#ECFFFF`，尾迹渐消 `#40F4FF`（`trailWidth = w * 0.135`，`leadPad = 10`）；
     - 底部中心 `(w * 0.5, h * 1.08)` 射向光柱前沿的 2 条极细微透明冷青透视激光丝（alpha `0.09`）；
     - **注意**：Pre-Sweep 0 期间**不绘制任何 LiDAR HUD 文字、数字或 `EXECUTION` 字样**，保持直到 `147.66s` 节拍落点才爆发正式 HUD 与第一声 `EXECUTION`。

#### D3. `lidarScanner.js` 入口零迟滞微调（仅 1 行）
- 在 `src/components/kit/lidarScanner.js` 第 2073 行：
  - 将 `const introAlpha = smoothstep(LIDAR_START_T, LIDAR_START_T + 0.14, t);` 收紧为 `const introAlpha = smoothstep(LIDAR_START_T, LIDAR_START_T + 0.05, t);`。
  - 目的：Pre-Sweep 0 在 `147.66s` 划出右缘的同一帧，Sweep 1 立刻以完全相同的 `SLOW_SWEEP_DUR` 速度与饱满亮度从左侧（`x = -0.15 * w`）切入，实现 0 帧迟滞的跨幕扫屏接力。

---

## 3. 验收与预览渲染计划（供本地 Antigravity 执行）

请按以下两段范围渲染 `1080p` 或 `720p` 60fps 预览片段交付验收：

1. **`preview_v8_p1_cosmos_flight.mp4`（`131.0s – 143.5s`）**：
   - 验收重点：
     - `131.35s` 从 6A 服务器冲出切入 `μ Tejat` 零错位、零回退；
     - `131.35–133.0s` 出口惯性星尘余韵自然减速，无生硬急刹；
     - `133.18–142.3s` 近景大虚化星尘视差与星云深度感明显提升，且在 `~142.3s` 平稳对齐双子座正视角。
2. **`preview_v8_p2_twin_to_lidar.mp4`（`141.5s – 150.0s`）**：
   - 验收重点：
     - `142.0–146.7s` 严格零连线、零文字，但通过背景压暗 + `Castor`（冰蓝）/`Pollux`（暖金）纯光学宽银幕星芒交辉，双子座形态与双星母题清晰可读；
     - `144.0–146.74s` 镜头持续慢推 + 微滚转 + 节拍呼吸，彻底消除后段静态空转；
     - `146.74–147.66s` Pre-Sweep 0 冷青激光束从左向右扫过星空，左侧星云剥离、恒星瞬间坍缩为冷青 LiDAR 点云，`147.66s` 与 `lidarScanner.js` Sweep 1 同速无缝接力，无黑屏断层。
