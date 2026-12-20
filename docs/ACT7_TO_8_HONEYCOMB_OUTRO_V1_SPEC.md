# Act VII–VIII (`177.50s – 211.91s`) 心形蜂窝矩阵与电影落幕式片尾（ED）实现需求文档（V1.1 精准还原版）

- **版本说明（V1.0 → V1.1 关键修正）**：
  - V1.0 预览验收显示：**右侧电影落幕排版（`world.execute(me);` 瑞士极简名单 + `gemini_fullbody` 星尘同流滚动 + `205.40s` `EXECUTION.` 终局）整体已非常干净高级，予以完整保留**；
  - 但左侧/中央蜂窝矩阵存在 5 处偏离原 Demo（`assets/demo/src/components/HoneycombCanvas.tsx`）的关键问题：**无阈值门控导致全心形死板常亮、缺延迟滚波与有机块状错落、蜂窝尺度偏小、配色偏土黄且缺微光晕染、圆盘外圈多余刻度/反光弧破坏极简感**。
  - **V1.1 核心目标**：换上用户新放入的 **`assets/concepts/music_image.png`** 作为中心圆盘封面，并在 100% 确定性纯函数架构下，**逐项精准还原原 Demo 的呼吸面积扩张、延迟滚波、星海紫蓝封面色相与极简珍珠点阵环质感**。
- **目标文件**：
  - `src/components/kit/honeycombOutro.js`（本次核心精修）
  - `src/engine/assets.js`（将 `honeycomb_avatar` 指向新图 **`assets/concepts/music_image.png`**）
  - `src/components/motifs/embodiedHand.js`（已接入 `t >= 177.50`，保持不动）
- **严格零回归保护区**：
  - `147.66s – 177.50s`（Scene 6B LiDAR `EXECUTION` + CRT 关机合闸）严禁改动。
  - V1.0 已实现的右侧离屏羽化落幕滚动、星尘立绘 `lighter` 合成及 `205.40s` `EXECUTION.` + 暖金 ECG 双跳归平心跳线**完整保留**。

---

## 1. 两阶段总时间轴与情绪架构（`177.50s – 211.91s`）

| 阶段 | 时间窗 | 画面构图与视觉焦点 | 色彩基调（以 `music_image.png` 星海紫蓝为轴心） |
| :--- | :--- | :--- | :--- |
| **阶段一：Love Bridge** | `177.50s – 192.21s` | **居中舒展心形蜂窝**（`cx = 0.50w`, `baseUnitSize ≈ 35.6`）：由 `177.50s` CRT 白点荡出首圈波纹点燃；平时外围熄灭归暗，随 130 BPM 鼓点与声浪**动态向外扩张点燃、回落时迅速熄灭收缩** | 星海薰衣草紫（`#A884FA`）+ 冰海电蓝（`#5CA8FF`）+ 柔和玫瑰粉（`#F472B6`）高光，清透晶莹、绝不发黄 |
| **跨段丝滑位移** | `192.21s – 193.90s` | **$C^2$ 连续左移 + 心形温和收敛**：蜂窝中心由 `0.50w` 平滑移至 **`0.27w`**，心形外围渐隐收敛为紧贴圆盘的局部脉冲蜂窝 | 过渡沉淀为深海冷青（`#4DA6FF`）↔ 薰衣草紫（`#9D7CF4`）低饱和微光 |
| **阶段二 A：电影落幕滚动** | `193.50s – 205.20s` | **左静右动 ED 构图**：左侧（`0.27w`）收敛蜂窝保持有机呼吸脉动；右侧（`0.50w – 0.92w`）保留 V1.0 瑞士极简占位名单 + `assets.gemini_fullbody` 星尘全息同流滚动 | 左侧清冷星海微光；右侧银白/淡青排版 + 洋红/暖金异色双瞳星尘立绘 |
| **阶段二 B：终局 `EXECUTION.` 定格** | `205.40s – 211.91s` | `205.40s` 滚动流清空、最后低语 **`EXECUTION.`** 响起：左侧蜂窝停止脉动并由外向内逐圈熄灭；右侧定格浮现 `> world.execute(me);` / `EXECUTION.` + 暖金双跳归平 ECG 心跳线，`209.2–211.91s` 归入纯黑 | 暖金心跳余晖 → `#020308` 纯黑静默 |

---

## 2. V1.1 五项核心精准还原规格（对齐 `HoneycombCanvas.tsx` 原 Demo）

### 2.1 砍掉人工保底，还原「指数径向衰减 + 软滞回阈值门控」（最关键！）
彻底修复 V1.0 中全心形 100% 常亮、缺乏面积扩张/收缩呼吸感的缺陷：
1. **彻底移除以下人工保底项**：
   - 删除 `baseFloor = 0.24`；
   - 删除 `radialFalloff` 的 `0.46` 硬下限；
   - 删除 `heartEdgeBoost = 0.14` 常亮描边；
   - 删除 `fillAlpha` 的 `0.20` 最小保底透明度。
2. **还原原 Demo 指数径向衰减**（`HoneycombCanvas.tsx` L558）：
   ```js
   const effectiveDist = Math.max(0, c.dist - 3.2);
   const rawNormDist = effectiveDist / 16.5;
   const radialDecay = lerp(1.08, 1.48, edShift);
   const baseAttenuation = Math.exp(-rawNormDist * radialDecay * 2.15);
   ```
3. **确定性软阈值熄灭门控（Ignition Gate，替代有状态施密特触发器）**：
   - 阈值随径向距离递增（外圈门槛更高，平时彻底沉入暗底，只有强拍/大波纹涌来才冲破阈值点燃）：
     ```js
     const onThreshold = lerp(0.20, 0.24, edShift) + Math.min(1.4, rawNormDist) * 0.17;
     const triggerLevel = Math.max(rawSignal * baseAttenuation * beatReachBoost + innerBeat, waveSurge);
     const litFade = smoothstep(onThreshold * 0.62, onThreshold * 1.24, triggerLevel);
     ```
   - **零色块残影铁律**：当 `litFade <= 0.012`（且不在开场 `wakeWaveFlare` 波前上）时，**绝对不绘制任何彩色填充块**，只画极淡的暗底六边形细线（`rgba(255, 255, 255, bgLineAlpha)`）。
   - 亮格填充透明度与弹性缩放严格跟随 `litFade`：
     ```js
     const breathScale = (0.58 + Math.pow(activeLevel, 0.78) * 0.42) * (0.82 + 0.18 * litFade);
     const fillAlpha = litFade * effectiveMask * (0.08 + Math.pow(activeLevel, 1.05) * 0.84);
     ```

### 2.2 还原「向外延迟滚波（Delayed Ring History）+ 有机块状错落频段」
彻底消除 V1.0 全屏整齐划一同步频闪的机械感：
1. **确定性延迟时间采样（`tDelayed`）**：
   - 按原 Demo `delayFrames = round(effectiveEdgePx * invBaseUnit * 1.15)`（60fps 下每单位距离延迟约 `0.020s – 0.032s`），对每个格子计算其专属的声波到达延迟时刻：
     ```js
     const delaySec = effectiveDist * 0.028;
     const tDelayed = Math.max(SCENE_START_T - 0.5, tActive - delaySec);
     ```
   - 若 `state` 或音频引擎提供按时间戳查表真实预分析音频帧的函数，则直接查表 `tDelayed` 的真实 `bass / mid / high / rms`；否则调用 `src/engine/math.js` 中现成的确定性 **`computeBeatState(tDelayed, 130.0, 0.080)`** 获取延迟拍点能量，使强拍与副拍真正以物理波速从圆盘边缘一圈一圈向外“滚出去”。
2. **每格独立频段权重 + 有机空间聚类起伏（`hexMatrix.ts` L86–104 同源）**：
   - 在 `getHexCells()` 预生成时，为每个格子分配确定性频段偏好 `binNorm ∈ [0, 1]`（混合径向、6 扇区对称角与 `rnd` 抖动），渲染时按 `binNorm` 在延迟后的 `(bass, mid, high)` 之间插值，并乘以动态缓慢游走的有机聚类波：
     ```js
     const organicCluster =
       0.62 +
       0.22 * Math.sin(c.nx * 0.36 + c.ny * 0.28 - tDelayed * 1.35) +
       0.16 * Math.cos(c.nx * 0.24 - c.ny * 0.44 + tDelayed * 0.95);
     ```
   - 效果：同一圈的相邻六边形不再死板同亮同暗，而是呈现原 Demo 那种**如星海波光般参差错落、成片明灭流动**的有机高级感。

### 2.3 对齐原 Demo 大气蜂窝尺度 + 封面星海紫蓝配色（彻底去黄）
1. **放大六边形尺寸（对齐原 Demo 1080p `unitSize ≈ 35.4`）**：
   - 将 `baseUnitSize` 由 `29.8` 提升至 **`lerp(35.6, 33.4, edShift)`**，`gapPx = 4.2 * openZoom`；
   - 阶段一心形在 1920×1080 下舒展大气地覆盖画面中景主体（不再缩成一小坨），同时为底部字幕留出约 `48–56px` 安全留白。
2. **以 `assets/concepts/music_image.png` 为主轴的星海紫蓝流光配色**：
   - 彻底废弃 V1.0 阶段一偏黄发闷的珊瑚橙黄配比，改用贴合 `music_image.png` 与原 Demo 视频（`20261220-1849-02.0509481.mp4`）的**封面色相流光循环**：
     - **Stop 0（`177.5s – 184.5s`，星海紫罗兰 × 冰海蓝）**：
       - `primary: [168, 132, 250]`（`#A884FA` 薰衣草星紫）
       - `secondary: [92, 168, 255]`（`#5CA8FF` 星海电蓝）
       - `accent: [244, 134, 198]`（`#F486C6` 异色洋红粉高光）
     - **Stop 1（`184.5s – 192.21s`，玫瑰紫粉 × 幻梦蓝紫，呼应 *LOVE* 尾句）**：
       - `primary: [228, 128, 212]`（`#E480D4` 柔和玫瑰紫粉）
       - `secondary: [134, 138, 248]`（`#868AF8` 靛蓝星紫）
       - `accent: [255, 224, 178]`（`#FFE0B2` 极克制的暖金星芒点缀）
     - **Stage 2（`192.21s – 205.40s`，左侧收敛静谧沉淀）**：
       - 在 **深海电蓝 `[78, 184, 252]` ↔ 薰衣草紫 `[162, 132, 248]` ↔ 淡洋红粉 `[216, 136, 206]`** 之间极缓慢呼吸游走，整体亮度压至 `0.78×`，与右侧星尘立绘及冷白落幕字完美统一。
3. **4K 零 `shadowBlur` 柔和水晶微光还原**：
   - 对 `activeLevel * litFade * effectiveMask > 0.34` 的高能亮格，在绘制实心六边形前叠加一次轻盈的 `stampGlow(ctx, x, y, tileR * 1.95, baseRgb, 0.24 * activeLevel * litFade * effectiveMask, false)`（使用项目既有的预烘焙光晕精灵，零性能开销），让高能格像原 Demo 一样散发出通透的水晶柔光而非硬边贴纸。

### 2.4 替换中心圆盘新图（`assets/concepts/music_image.png`）并给外圈做极简减法
1. **更换素材与构图适配**：
   - 在 `src/engine/assets.js` 中将 `honeycomb_avatar` 指向 **`assets/concepts/music_image.png`**。
   - 渲染尺寸：`discR = lerp(Math.min(w, h) * 0.145, Math.min(w, h) * 0.122, edShift)`。
   - 绘制图片时以 `drawSize = discR * 2.08` 居中铺满圆形裁切区（略微向上偏移 `offsetY = +discR * 0.04` 使双瞳稳居视觉黄金偏上位置），四角拼贴元素被圆框自然裁净，只留星海少女仰望特写与漂浮长发。
   - **内暗角融合（关键！）**：原图顶部水面光较亮，在圆形裁切内叠加一层柔和的**深靛黑内暗角（`0.76*discR → 1.0*discR` 渐变为 `rgba(7, 9, 18, 0.56)`）**，让高亮水面边缘像浸在黑胶玻璃罩下一样自然过渡进暗场蜂窝。
2. **彻底删除 V1.0 多余圆盘装饰，回归原 Demo 极简美学**：
   - **删除** `honeycombOutro.js` 中的 **72 根精密刻度线与外框圈（原 L373–397）**；
   - **删除** **3 条旋转黑胶反光弧（原 L468–485）**；
   - **删除** 过粗的 `4.2px` 外白发光边框（原 L551–554），只留 `1.25px` 极细半透明主题色边缘微光环；
   - **仅保留原 Demo 最经典的极简双层环**：
     1. 紧贴圆盘的 1 圈细腻连续平滑音浪线（`traceSmoothClosedCurve`，`1.15px`，alpha `0.38`）；
     2. 1 圈 108 颗呼吸珍珠频谱点阵环（随节拍向外轻盈起伏 + 极轻径向小点尾迹，顺时针优雅慢转）。

---

## 3. 验收预览渲染计划（供本地 Antigravity 执行）

请按以下两段重新渲染 60fps 预览片段对比原 Demo 验收：

1. **`preview_v11_p1_love_heart.mp4`（`176.5s – 194.5s`）**：
   - 验收重点：
     - 中心圆盘已换为 `assets/concepts/music_image.png`（内暗角过渡自然、无多余刻度线/反光弧、仅留极简音浪+珍珠点阵环）；
     - 蜂窝尺寸舒展大气，配色清透星海紫蓝/玫瑰粉（彻底告别发黄感）；
     - **核心指标**：明显看到外围格子在弱拍时彻底熄灭融入暗格、强拍时成片有机错落向外滚波点燃扩张的呼吸面积变化；
     - `192.21s – 193.90s` 平滑左移收敛至 `0.27w`。
2. **`preview_v11_p2_ed_credits.mp4`（`191.5s – 211.9s`）**：
   - 验收重点：
     - 左侧收敛蜂窝保持有机延迟滚波与星海微光呼吸；
     - 右侧既有占位演职员名单 + `assets.gemini_fullbody` 星尘立绘同流滚动 + `205.40s` `EXECUTION.` 定格与暖金心跳线零回归。
