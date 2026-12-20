/**
 * Act VII–VIII (`177.50s – 211.91s`) 心形蜂窝矩阵与电影落幕式片尾（ED）确定性渲染引擎
 *
 * 设计铁律：
 *   1. 100% Pure Function f(t, beat)：严禁 Math.random()、严禁实时 WebAudio / AnalyserNode、严禁跨帧可变状态。
 *   2. 4K 分辨率无关：逻辑画布 1920×1080，离屏羽化层自动同步 ctx.getTransform() 物理缩放，严禁循环内 shadowBlur。
 *   3. 纯电影沉浸模式：零顶部导航栏 / 侧边栏 / 底部播放条 Chrome。
 *   4. 无缝承接 177.50s Scene 6B LiDAR CRT 熄屏中心白点 -> 阶段一居中满心形 -> 192.21–193.90s C² 平滑左移收敛 ->
 *      阶段二 A 右侧电影落幕滚动（占位名单 + gemini_fullbody 星尘全息）-> 阶段二 B 205.40s EXECUTION. 定格与静谧归黑。
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  hash1D,
  lerp,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawExtractedCloudHologram } from '../motifs/pointCloudRenderer.js';

// === 顶层可一键配置常量 ===
const SPIN_AVATAR_DISC = false;

const CREDITS_BLOCKS = [
  { type: 'title', text: 'world.execute(me);', sub: 'GENERATIVE AUDIO-VISUAL MV' },
  { type: 'role', label: 'MUSIC', value: 'Mili — Miracle Milk' },
  { type: 'role', label: 'DIRECTION / CODE', value: '[CREATOR_NAME_PLACEHOLDER]' },
  { type: 'role', label: 'VISUAL ENGINE', value: 'Deterministic Canvas2D · WebGL2 · 60fps' },
  { type: 'role', label: 'COLLABORATION', value: '[CREDITS_PLACEHOLDER_LINE_1]' },
  { type: 'role', label: 'SPECIAL THANKS', value: '[CREDITS_PLACEHOLDER_LINE_2]' },
  { type: 'spacer', height: 110 },
  { type: 'hologram', height: 480 },
];

// === 关键时间轴常量 ===
const SCENE_START_T = 177.50;
const SHIFT_START_T = 192.21;
const SHIFT_END_T = 193.90;
const ROLL_START_T = 193.40;
const ROLL_END_T = 205.20;
const EXEC_HIT_T = 205.40;
const FINAL_FADE_START_T = 209.20;
const FINAL_FADE_END_T = 211.35;

const SQRT3 = Math.sqrt(3);
const FLAT_HEX_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i);
const FLAT_HEX_COS = FLAT_HEX_ANGLES.map((a) => Math.cos(a));
const FLAT_HEX_SIN = FLAT_HEX_ANGLES.map((a) => Math.sin(a));

let HEX_CELLS = null;
let MOTES_SEEDS = null;
let FAR_STARS = null;
let CREDITS_OFFSCREEN = null;

/** C² 五次平滑阶跃（起止零速度、零加速度） */
function smootherstep(edge0, edge1, x) {
  const u = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/**
 * 确定性单调阻尼时间积分器：
 * t <= brakeStart 时速率恒为 1.0；[brakeStart, brakeStart + brakeDur] 内 C¹ 平滑减速至 0 并恒定停驻，绝不倒转！
 */
function dampedMonotonicTime(t, brakeStart = 205.15, brakeDur = 0.72) {
  if (t <= brakeStart) return t;
  const u = clamp((t - brakeStart) / brakeDur, 0, 1);
  // ∫_0^u (1 - 3s² + 2s³) ds = u - u³ + 0.5 u⁴
  return brakeStart + brakeDur * (u - u * u * u + 0.5 * u * u * u * u);
}

function lerpRgb(c1, c2, t) {
  const u = clamp(t, 0, 1);
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * u),
    Math.round(c1[1] + (c2[1] - c1[1]) * u),
    Math.round(c1[2] + (c2[2] - c1[2]) * u),
  ];
}

function rgbStr(rgb, a) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamp(a, 0, 1).toFixed(3)})`;
}

function rgbToHex(rgb) {
  const h = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${h(rgb[0])}${h(rgb[1])}${h(rgb[2])}`.toUpperCase();
}

function hexDistance(q1, r1, q2, r2) {
  const dq = q1 - q2;
  const dr = r1 - r2;
  const ds = -q1 - r1 - (-q2 - r2);
  return Math.round((Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2);
}

function hashGrid(q, r) {
  const n = Math.sin(q * 127.1 + r * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * 预生成不可变 Flat-Top 六边形网格（覆盖全屏及左移至 0.27w 后的宽幅底纹）
 */
function getHexCells() {
  if (HEX_CELLS) return HEX_CELLS;
  const cells = [];
  const maxQ = 34;
  const maxR = 26;

  for (let q = -maxQ; q <= maxQ; q++) {
    for (let r = -maxR; r <= maxR; r++) {
      const nx = 1.5 * q;
      const ny = SQRT3 * (r + q * 0.5);
      if (Math.abs(nx) > 48.0 || Math.abs(ny) > 23.0) continue;

      const ring = hexDistance(q, r, 0, 0);
      const dist = Math.hypot(nx, ny);
      const angle = Math.atan2(ny, nx);
      const rnd = hashGrid(q, r);

      // 阶段一经典心形隐式方程（沿用 hexMatrix.ts 验证比例）
      const hx = nx / 12.2;
      const hy = (-ny + 1.2) / 11.2;
      const heartEq = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * Math.pow(hy, 3);
      const inHeart = heartEq <= 0.04;

      // 阶段二左侧紧凑脉冲遮罩：ring <= 5..6 内满亮，dist ∈ [9.0, 12.8] 丝滑收束（绝不越过中线侵入右侧落幕区）
      const jitteredDist = dist + (rnd - 0.5) * 0.85;
      const compactWeight = ring <= 5 ? 1.0 : smoothstep(12.8, 8.8, jitteredDist);

      // 空间谐波聚类权重（保留原 Demo 有机块状律动感）
      const clusterWave =
        0.5 +
        0.25 * Math.sin(nx * 0.42 + ny * 0.30) +
        0.25 * Math.cos(nx * 0.26 - ny * 0.48);

      cells.push({
        q,
        r,
        nx,
        ny,
        dist,
        ring,
        angle,
        rnd,
        inHeart,
        heartWeight: inHeart ? 1.0 : 0.0,
        heartEdgeBoost: inHeart ? clamp(1 - Math.abs(heartEq - 0.04) * 3.8, 0, 1) : 0,
        compactWeight,
        clusterWeight: 0.78 + clusterWave * 0.38,
        phaseOffset: rnd * TAU,
      });
    }
  }

  cells.sort((a, b) => a.ring - b.ring || a.angle - b.angle);
  HEX_CELLS = cells;
  return HEX_CELLS;
}

/**
 * 预生成 48 颗确定性星尘/几何微粒种子（替代 FlatParticle 可变数组）
 */
function getMoteSeeds() {
  if (MOTES_SEEDS) return MOTES_SEEDS;
  const list = new Array(48);
  for (let i = 0; i < 48; i++) {
    const k = hash1D(i, 9103);
    list[i] = {
      angle: hash1D(i, 9109) * TAU,
      driftAng: (hash1D(i, 9127) - 0.5) * 0.38,
      speed: 0.065 + hash1D(i, 9133) * 0.095,
      seedPhase: hash1D(i, 9137),
      maxTravel: 220 + hash1D(i, 9151) * 260,
      size: 1.4 + hash1D(i, 9157) * 2.4,
      kind: k < 0.48 ? 'dot' : k < 0.80 ? 'hex' : 'dash',
      colorSlot: i % 3,
      baseAlpha: 0.16 + hash1D(i, 9161) * 0.26,
    };
  }
  MOTES_SEEDS = list;
  return MOTES_SEEDS;
}

/**
 * 预生成远景暗场微星点（三层景深背景层）
 */
function getFarStars() {
  if (FAR_STARS) return FAR_STARS;
  const list = new Array(36);
  for (let i = 0; i < 36; i++) {
    list[i] = {
      nx: hash1D(i, 9311),
      ny: hash1D(i, 9319),
      r: 0.8 + hash1D(i, 9323) * 1.4,
      phase: hash1D(i, 9337) * TAU,
      freq: 0.8 + hash1D(i, 9341) * 1.6,
      alpha: 0.05 + hash1D(i, 9343) * 0.11,
    };
  }
  FAR_STARS = list;
  return FAR_STARS;
}

function traceFlatHex(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx + FLAT_HEX_COS[0] * r, cy + FLAT_HEX_SIN[0] * r);
  ctx.lineTo(cx + FLAT_HEX_COS[1] * r, cy + FLAT_HEX_SIN[1] * r);
  ctx.lineTo(cx + FLAT_HEX_COS[2] * r, cy + FLAT_HEX_SIN[2] * r);
  ctx.lineTo(cx + FLAT_HEX_COS[3] * r, cy + FLAT_HEX_SIN[3] * r);
  ctx.lineTo(cx + FLAT_HEX_COS[4] * r, cy + FLAT_HEX_SIN[4] * r);
  ctx.lineTo(cx + FLAT_HEX_COS[5] * r, cy + FLAT_HEX_SIN[5] * r);
  ctx.closePath();
}

function traceSmoothClosedCurve(ctx, xs, ys, count) {
  if (count < 3) return;
  const startMx = (xs[count - 1] + xs[0]) * 0.5;
  const startMy = (ys[count - 1] + ys[0]) * 0.5;
  ctx.beginPath();
  ctx.moveTo(startMx, startMy);
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    const mx = (xs[i] + xs[next]) * 0.5;
    const my = (ys[i] + ys[next]) * 0.5;
    ctx.quadraticCurveTo(xs[i], ys[i], mx, my);
  }
  ctx.closePath();
}

/**
 * 确定性色彩演化解析器：
 *   - 177.50–185.00s：珊瑚粉 (#F48C98) + 暖琥珀金 (#E8B86D) + 浅粉白高光
 *   - 185.00–192.21s：平滑融入薰衣草紫 (#B78CE8) + 玫粉 (#E879B9)
 *   - 192.21–205.40s：温润琥珀金 (#D99B58) -> 薰衣草紫 (#A78BFA) -> 深海冷青 (#38BDF8) 极缓慢游走
 */
function resolvePaletteAt(t, edShift) {
  // Phase 1A: Radiant Warm Coral Pink + Luminous Honey Amber Gold
  const p1aPrimary = [255, 122, 148];   // #FF7A94 vivid coral rose
  const p1aSecondary = [255, 184, 92];  // #FFB85C radiant amber gold
  const p1aAccent = [255, 232, 236];    // #FFE8EC warm rose-pearl highlight

  // Phase 1B: Vivid Rose Pink + Luminous Lavender Violet
  const p1bPrimary = [242, 118, 194];   // #F276C2 luminous rose pink
  const p1bSecondary = [186, 134, 248]; // #BA86F8 luminous lavender
  const p1bAccent = [250, 222, 255];    // #FADEFF soft lilac-white

  const p1Mix = smootherstep(185.0, 191.0, t);
  const p1Primary = lerpRgb(p1aPrimary, p1bPrimary, p1Mix);
  const p1Secondary = lerpRgb(p1aSecondary, p1bSecondary, p1Mix);
  const p1Accent = lerpRgb(p1aAccent, p1bAccent, p1Mix);

  // Phase 2: Slow serene drift across Warm Amber Gold -> Lavender -> Deep-Sea Cyan
  const p2Stops = [
    { primary: [232, 166, 92], secondary: [244, 192, 124], accent: [255, 234, 194] }, // Warm Amber Gold
    { primary: [176, 146, 252], secondary: [228, 154, 206], accent: [240, 228, 255] }, // Lavender
    { primary: [72, 196, 252], secondary: [168, 142, 250], accent: [216, 246, 255] },  // Deep-Sea Cyan
  ];
  const p2Progress = clamp((t - 193.2) / (205.4 - 193.2), 0, 1) * 2.0; // 0 -> 1 -> 2
  const segIdx = Math.min(1, Math.floor(p2Progress));
  const segFrac = smootherstep(0, 1, p2Progress - segIdx);
  const sA = p2Stops[segIdx];
  const sB = p2Stops[segIdx + 1];
  const p2Primary = lerpRgb(sA.primary, sB.primary, segFrac);
  const p2Secondary = lerpRgb(sA.secondary, sB.secondary, segFrac);
  const p2Accent = lerpRgb(sA.accent, sB.accent, segFrac);

  const primary = lerpRgb(p1Primary, p2Primary, edShift);
  const secondary = lerpRgb(p1Secondary, p2Secondary, edShift);
  const accent = lerpRgb(p1Accent, p2Accent, edShift);

  return { primary, secondary, accent };
}

/**
 * 获取/调整右侧电影落幕离屏羽化层（按当前物理变换缩放，确保 720p/1080p/4K 同等锐利）
 */
function ensureCreditsOffscreen(physW, physH) {
  const tw = Math.max(2, Math.round(physW));
  const th = Math.max(2, Math.round(physH));
  if (!CREDITS_OFFSCREEN) {
    CREDITS_OFFSCREEN =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(tw, th)
        : document.createElement('canvas');
  }
  if (CREDITS_OFFSCREEN.width !== tw || CREDITS_OFFSCREEN.height !== th) {
    CREDITS_OFFSCREEN.width = tw;
    CREDITS_OFFSCREEN.height = th;
  }
  return CREDITS_OFFSCREEN;
}

/**
 * 宽字距文字渲染（Canvas2D 跨版本兼容，避免依赖 ctx.letterSpacing 差异）
 */
function drawTrackedText(ctx, text, cx, y, trackingPx = 0) {
  if (!trackingPx || Math.abs(trackingPx) < 0.1 || text.length <= 1) {
    ctx.fillText(text, cx, y);
    return;
  }
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  let totalW = 0;
  for (let i = 0; i < widths.length; i++) totalW += widths[i];
  totalW += trackingPx * (chars.length - 1);

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  let curX = cx - totalW * 0.5;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], curX, y);
    curX += widths[i] + trackingPx;
  }
  ctx.textAlign = prevAlign;
}

/**
 * 绘制中心圆盘与外围双层光学频谱点阵环 + 细微黑胶沟槽反光弧
 */
function drawCenterAvatarHub(ctx, opts) {
  const {
    hubX,
    hubY,
    discR,
    t,
    tActive,
    beat,
    palette,
    discAlpha,
    motionGain,
    edShift,
    avatarImg,
  } = opts;

  if (discAlpha <= 0.005 || discR <= 2) return;

  const { primary, secondary, accent } = palette;
  const bass = beat.bass * motionGain;
  const mid = beat.mid * motionGain;
  const high = beat.high * motionGain;
  const pulse = beat.pulse * motionGain;
  const energyGain = lerp(1.0, 0.78, edShift);

  ctx.save();

  // 1. 柔和暗场分离阴影 + 提前就位的中心暗底（确保淡入/淡出期间底层格线绝不穿透头像面部）
  const backingAlpha = smoothstep(0.0, 0.18, discAlpha);
  ctx.globalAlpha = backingAlpha;
  const haloOuterR = discR * 1.68;
  const dropHalo = ctx.createRadialGradient(hubX, hubY, discR * 0.72, hubX, hubY, haloOuterR);
  dropHalo.addColorStop(0.0, 'rgba(2, 3, 8, 0.96)');
  dropHalo.addColorStop(0.62, 'rgba(2, 3, 8, 0.42)');
  dropHalo.addColorStop(1.0, 'rgba(2, 3, 8, 0)');
  ctx.fillStyle = dropHalo;
  ctx.beginPath();
  ctx.arc(hubX, hubY, haloOuterR, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#020308';
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR * 1.03, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = discAlpha;

  // 2. 外围精细刻度环（顺时针极慢旋转，赋予唱片/精密光学仪器仪式感）
  const ringRot = (tActive - SCENE_START_T) * 0.20;
  const outerTickR = discR * 1.255;
  ctx.save();
  ctx.strokeStyle = rgbStr(secondary, (0.16 + mid * 0.14) * energyGain);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(hubX, hubY, outerTickR, 0, TAU);
  ctx.stroke();

  const tickCount = 72;
  ctx.beginPath();
  for (let i = 0; i < tickCount; i++) {
    const a = -ringRot * 0.45 + (i / tickCount) * TAU;
    const isMajor = i % 6 === 0;
    const len = isMajor ? 7.5 : 3.2;
    const r0 = outerTickR - len * 0.35;
    const r1 = outerTickR + len * 0.65;
    ctx.moveTo(hubX + Math.cos(a) * r0, hubY + Math.sin(a) * r0);
    ctx.lineTo(hubX + Math.cos(a) * r1, hubY + Math.sin(a) * r1);
  }
  ctx.strokeStyle = rgbStr(primary, (0.24 + high * 0.18) * energyGain);
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.restore();

  // 3. 内层连续细音浪轮廓环 + 外层 108 颗光学频谱点阵环（顺时针优雅旋转）
  const RING_DOTS = 108;
  const curveXs = new Float32Array(RING_DOTS);
  const curveYs = new Float32Array(RING_DOTS);
  const innerLineR = discR * 1.075;
  const dotBaseR = discR * 1.132;
  const baseDotR = Math.max(1.4, discR * 0.0155);

  const specSamples = new Float32Array(RING_DOTS);
  for (let i = 0; i < RING_DOTS; i++) {
    const u = i / RING_DOTS;
    const theta = u * TAU;
    // 确定性多谐波频谱包络（对称柔和，无锯齿跳变）
    const h1 = 0.5 + 0.5 * Math.sin(theta * 3 - tActive * 2.1 + beat.exactBeat * 0.35);
    const h2 = 0.5 + 0.5 * Math.cos(theta * 5 + tActive * 1.6);
    const h3 = 0.5 + 0.5 * Math.sin(theta * 9 - tActive * 3.2);
    const raw =
      (bass * 0.46 * h1 + mid * 0.36 * h2 + high * 0.24 * h3 + pulse * 0.26 * h1 * h2) *
      energyGain;
    specSamples[i] = clamp(Math.pow(raw, 1.08), 0, 1);
  }

  for (let i = 0; i < RING_DOTS; i++) {
    const ang = ringRot + (i / RING_DOTS) * TAU;
    const v = specSamples[i];
    const rLine = innerLineR + v * discR * 0.085;
    curveXs[i] = hubX + Math.cos(ang) * rLine;
    curveYs[i] = hubY + Math.sin(ang) * rLine;
  }

  ctx.save();
  traceSmoothClosedCurve(ctx, curveXs, curveYs, RING_DOTS);
  ctx.strokeStyle = rgbStr(primary, (0.40 + pulse * 0.28) * energyGain);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 108 颗珍珠频谱点阵 + 轻盈径向尾迹
  for (let i = 0; i < RING_DOTS; i++) {
    const ang = ringRot + (i / RING_DOTS) * TAU;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const v = specSamples[i];
    const lift = v * discR * 0.24;
    const dotRgb =
      v > 0.48
        ? lerpRgb(primary, accent, clamp((v - 0.48) / 0.52, 0, 1))
        : lerpRgb(primary, secondary, 0.5 + 0.5 * Math.sin(ang * 2));

    if (lift > 4.0) {
      const steps = Math.min(4, Math.max(2, Math.floor(lift / 6.5)));
      for (let s = 1; s <= steps; s++) {
        const frac = s / (steps + 1);
        const tr = dotBaseR + lift * frac;
        const ta = (0.08 + frac * frac * 0.34) * clamp(v * 1.6, 0, 1) * energyGain;
        ctx.fillStyle = rgbStr(dotRgb, ta);
        ctx.beginPath();
        ctx.arc(hubX + cosA * tr, hubY + sinA * tr, baseDotR * (0.62 + frac * 0.35), 0, TAU);
        ctx.fill();
      }
    }

    const peakR = dotBaseR + lift;
    ctx.fillStyle = rgbStr(dotRgb, (0.58 + v * 0.38) * energyGain);
    ctx.beginPath();
    ctx.arc(hubX + cosA * peakR, hubY + sinA * peakR, baseDotR * (0.92 + v * 0.42), 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // 4. 旋转黑胶沟槽光学反光弧（绕圆盘边缘匀速掠过，赋予唱片仪式感但不旋转人物）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grooveRot = (tActive - SCENE_START_T) * 0.52;
  const arcSpecs = [
    { start: grooveRot, span: 0.72, rMul: 1.032, col: accent, a: 0.34 },
    { start: grooveRot + Math.PI, span: 0.64, rMul: 1.032, col: primary, a: 0.28 },
    { start: grooveRot * 0.65 + 1.2, span: 0.45, rMul: 1.185, col: secondary, a: 0.22 },
  ];
  ctx.lineCap = 'round';
  for (const arc of arcSpecs) {
    ctx.strokeStyle = rgbStr(arc.col, arc.a * (0.78 + pulse * 0.35) * energyGain);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(hubX, hubY, discR * arc.rMul, arc.start, arc.start + arc.span);
    ctx.stroke();
  }
  ctx.restore();

  // 5. 中心圆形裁切人物头像（默认正向 + 极微呼吸缩放 + ±2.5° 克制轻摇）
  ctx.save();
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR, 0, TAU);
  ctx.closePath();
  ctx.clip();

  ctx.translate(hubX, hubY);
  const avatarAngle = SPIN_AVATAR_DISC
    ? (tActive - SCENE_START_T) * 0.38
    : Math.sin((tActive - SCENE_START_T) * 0.85) * 0.043 * motionGain; // ±2.46° 极克制温柔摇摆
  const avatarScale = 1.0 + pulse * 0.022;
  ctx.rotate(avatarAngle);
  ctx.scale(avatarScale, avatarScale);

  if (avatarImg && avatarImg.naturalWidth > 0) {
    const imgAspect = avatarImg.naturalWidth / Math.max(1, avatarImg.naturalHeight);
    const diam = discR * 2.04;
    let drawW = diam;
    let drawH = diam;
    if (imgAspect > 1) drawW = diam * imgAspect;
    else drawH = diam / imgAspect;
    ctx.drawImage(avatarImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    // 确定性高质感程序化回退（异色双瞳星光盘）
    const fb = ctx.createRadialGradient(0, 0, 4, 0, 0, discR);
    fb.addColorStop(0, '#271A3C');
    fb.addColorStop(1, '#0D0916');
    ctx.fillStyle = fb;
    ctx.fillRect(-discR, -discR, discR * 2, discR * 2);
  }

  // 极轻微黑胶微沟槽纹理与柔和边缘融色羽化（使头像自然“长”在光学圆盘中，拒绝贴图塑料感）
  ctx.rotate(-avatarAngle);
  ctx.scale(1 / avatarScale, 1 / avatarScale);
  const rimFeather = ctx.createRadialGradient(0, 0, discR * 0.78, 0, 0, discR);
  rimFeather.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  rimFeather.addColorStop(0.75, rgbStr(primary, 0.08 * energyGain));
  rimFeather.addColorStop(1.0, rgbStr(primary, 0.28 * energyGain));
  ctx.fillStyle = rimFeather;
  ctx.fillRect(-discR, -discR, discR * 2, discR * 2);

  // 极淡暖暗场压柔（在阶段二左移后微微沉静，不抢右侧落幕焦点）
  if (edShift > 0.01) {
    ctx.fillStyle = `rgba(4, 5, 12, ${(0.18 * edShift).toFixed(3)})`;
    ctx.fillRect(-discR, -discR, discR * 2, discR * 2);
  }

  // 细微旋转玻璃高光掠影
  const sheenAng = grooveRot * 0.75;
  const sx = Math.cos(sheenAng) * discR * 0.55;
  const sy = Math.sin(sheenAng) * discR * 0.55;
  const sheen = ctx.createRadialGradient(sx, sy, 2, sx, sy, discR * 0.95);
  sheen.addColorStop(0.0, rgbStr(accent, 0.14 * energyGain));
  sheen.addColorStop(0.5, rgbStr(primary, 0.04 * energyGain));
  sheen.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-discR, -discR, discR * 2, discR * 2);
  ctx.restore();

  // 6. 圆盘外缘光学微光边环（双层细线，4K 零 shadowBlur 锐利通透）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR + 1.5, 0, TAU);
  ctx.strokeStyle = rgbStr(primary, (0.20 + pulse * 0.22) * energyGain);
  ctx.lineWidth = 4.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(hubX, hubY, discR, 0, TAU);
  ctx.strokeStyle = rgbStr(accent, (0.52 + pulse * 0.38) * energyGain);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * 渲染右侧电影落幕竖向滚动（占位制作名单 + assets.gemini_fullbody 星尘立绘同流滚动）
 * 通过离屏画布 + destination-in 上下羽化遮罩（0%–14% 顶部 / 86%–100% 底部）实现真正电影级丝滑渐隐
 */
function drawRightCreditsRoll(ctx, w, h, t, beat, assets) {
  if (t < ROLL_START_T - 0.05 || t > ROLL_END_T + 0.15) return;

  const rollFrac = clamp((t - ROLL_START_T) / (ROLL_END_T - ROLL_START_T), 0, 1);
  // 精准测量总高度：为 hologram 留足 820px 垂直包络（480 标称槽位 + 170 上下安全呼吸留白），保证与 SPECIAL THANKS 零重叠
  let contentCursor = 0;
  const layoutItems = [];
  for (const blk of CREDITS_BLOCKS) {
    if (blk.type === 'title') {
      layoutItems.push({ blk, yCenter: contentCursor + 64 });
      contentCursor += 146;
    } else if (blk.type === 'role') {
      layoutItems.push({ blk, yCenter: contentCursor + 44 });
      contentCursor += 92;
    } else if (blk.type === 'spacer') {
      contentCursor += blk.height || 110;
    } else if (blk.type === 'hologram') {
      // gemini_fullbody scaleXY=340 -> 实际全身高度 ~820px（头顶距中心 ~415px）
      const holoH = Math.max(blk.height || 480, 820);
      layoutItems.push({ blk, yCenter: contentCursor + holoH * 0.5, slotH: holoH });
      contentCursor += holoH;
    }
  }

  const totalContentH = contentCursor;
  const startTopY = h + 56;
  const endTopY = -totalContentH - 56;
  const baseY = lerp(startTopY, endTopY, rollFrac);

  // 右侧独立视窗 [0.49w, 0.96w]，仅分配右半区离屏画布减少像素填充开销
  const panelX = Math.floor(w * 0.48);
  const panelW = w - panelX;
  const creditsCxLocal = w * 0.71 - panelX;

  const xform = ctx.getTransform();
  const sx = Math.max(0.5, Math.hypot(xform.a, xform.b));
  const sy = Math.max(0.5, Math.hypot(xform.c, xform.d));

  const off = ensureCreditsOffscreen(panelW * sx, h * sy);
  const octx = off.getContext('2d');

  // --- Pass A: 排版名单块（source-over 羽化合成） ---
  octx.save();
  octx.setTransform(sx, 0, 0, sy, 0, 0);
  octx.clearRect(0, 0, panelW, h);

  let hologramItem = null;
  for (const item of layoutItems) {
    const syPos = baseY + item.yCenter;
    const blk = item.blk;

    if (blk.type === 'title') {
      if (syPos < -140 || syPos > h + 140) continue;
      octx.save();
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';

      // 主标题
      octx.font = `600 32px ${FONTS.mono}`;
      octx.fillStyle = rgba(PALETTE.silverWhite, 0.96);
      drawTrackedText(octx, blk.text, creditsCxLocal, syPos - 14, 1.4);

      // 副标题（宽字距淡青）
      octx.font = `500 12px ${FONTS.mono}`;
      octx.fillStyle = rgba('#9CE7FF', 0.74);
      drawTrackedText(octx, blk.sub, creditsCxLocal, syPos + 24, 4.2);

      // 极简瑞士细分隔线
      const divW = 148;
      const g = octx.createLinearGradient(creditsCxLocal - divW, syPos + 52, creditsCxLocal + divW, syPos + 52);
      g.addColorStop(0, 'rgba(255, 214, 112, 0)');
      g.addColorStop(0.5, rgba(PALETTE.warmDawnGold, 0.38));
      g.addColorStop(1, 'rgba(255, 214, 112, 0)');
      octx.strokeStyle = g;
      octx.lineWidth = 1.0;
      octx.beginPath();
      octx.moveTo(creditsCxLocal - divW, syPos + 52);
      octx.lineTo(creditsCxLocal + divW, syPos + 52);
      octx.stroke();
      octx.restore();
    } else if (blk.type === 'role') {
      if (syPos < -100 || syPos > h + 100) continue;
      octx.save();
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';

      // 小号宽字距淡青/灰白 Role Label
      octx.font = `500 12px ${FONTS.mono}`;
      octx.fillStyle = rgba('#9BB9D8', 0.70);
      drawTrackedText(octx, blk.label, creditsCxLocal, syPos - 15, 3.8);

      // 干净银白 Value
      octx.font = `500 19px ${FONTS.ui}`;
      octx.fillStyle = rgba('#EEF4FF', 0.95);
      octx.fillText(blk.value, creditsCxLocal, syPos + 13);
      octx.restore();
    } else if (blk.type === 'hologram') {
      hologramItem = { syPos };
    }
  }

  // 上下边缘电影级羽化遮罩（0%–14% 顶部渐隐，86%–100% 底部渐显）
  octx.globalCompositeOperation = 'destination-in';
  const maskGrad = octx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  maskGrad.addColorStop(0.14, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(0.86, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = maskGrad;
  octx.fillRect(0, 0, panelW, h);
  octx.restore();

  // 合成排版层
  ctx.save();
  ctx.drawImage(off, 0, 0, off.width, off.height, panelX, 0, panelW, h);
  ctx.restore();

  // --- Pass B: 星尘粒子主角立绘独立加色羽化合成（lighter 完整保留蓝紫发丝与异色瞳光晕，杜绝透明底变灰） ---
  if (hologramItem && assets?.gemini_fullbody) {
    const syPos = hologramItem.syPos;
    if (syPos >= -520 && syPos <= h + 520) {
      const edgePresence =
        smoothstep(-460, -80, syPos) * (1 - smoothstep(h + 80, h + 460, syPos));
      if (edgePresence > 0.01) {
        octx.save();
        octx.setTransform(sx, 0, 0, sy, 0, 0);
        octx.clearRect(0, 0, panelW, h);

        // 柔和蓝紫/暖金星云托底微光（与 image_709d8e.jpg 的温润全息氛围呼应）
        const halo = octx.createRadialGradient(
          creditsCxLocal,
          syPos - 28,
          14,
          creditsCxLocal,
          syPos - 28,
          290
        );
        halo.addColorStop(0.0, `rgba(176, 134, 245, ${(0.15 * edgePresence).toFixed(3)})`);
        halo.addColorStop(0.45, `rgba(110, 175, 255, ${(0.07 * edgePresence).toFixed(3)})`);
        halo.addColorStop(0.75, `rgba(255, 214, 112, ${(0.035 * edgePresence).toFixed(3)})`);
        halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        octx.fillStyle = halo;
        octx.beginPath();
        octx.arc(creditsCxLocal, syPos - 28, 290, 0, TAU);
        octx.fill();

        drawExtractedCloudHologram(octx, assets.gemini_fullbody, {
          cx: creditsCxLocal,
          cy: syPos,
          t,
          beat,
          scaleXY: 340,
          alpha: 0.98 * edgePresence,
          scatter: 0,
          dissolve: 0,
          rx: 0.02,
          ry: -0.06 + Math.sin(t * 0.45) * 0.08,
          bottomFadeStart: 0.96,
          warmTint: 0.42,
          sparkAnchors: true,
        });

        octx.globalCompositeOperation = 'destination-in';
        octx.fillStyle = maskGrad;
        octx.fillRect(0, 0, panelW, h);
        octx.restore();

        // 以 lighter 加色模式合成回主暗场：100% 还原原色星尘高光与异色双瞳星芒，同时享有丝滑上下羽化！
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(off, 0, 0, off.width, off.height, panelX, 0, panelW, h);
        ctx.restore();
      }
    }
  }
}

/**
 * 渲染阶段二 B 终局 `EXECUTION.` 右侧定格落款 + 暖金 ECG 双跳归平心跳线 (`205.40s – 211.91s`)
 */
function drawExecutionFinale(ctx, w, h, t, masterFade) {
  if (t < EXEC_HIT_T - 0.02 || masterFade <= 0.005) return;

  const cx = w * 0.71;
  const cy = h * 0.48;

  const mainIn = smootherstep(EXEC_HIT_T, EXEC_HIT_T + 0.36, t);
  const subIn = smootherstep(EXEC_HIT_T + 0.35, EXEC_HIT_T + 0.78, t);
  const ecgIn = smootherstep(EXEC_HIT_T + 0.06, EXEC_HIT_T + 0.48, t);

  ctx.save();
  ctx.globalAlpha = masterFade;

  // 1. 极微弱暖金低语冲击星光（仅在 205.40s 瞬间温柔绽放一次后收束）
  const whisperFlash =
    smoothstep(EXEC_HIT_T, EXEC_HIT_T + 0.08, t) * (1 - smootherstep(EXEC_HIT_T + 0.14, EXEC_HIT_T + 1.15, t));
  if (whisperFlash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, cx, cy, 145, PALETTE.warmDawnGold, 0.16 * whisperFlash, true);
    ctx.restore();
  }

  // 2. 主行：`> world.execute(me);`（24px 等宽银白，入场微抬 5px -> 0px）
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mainLift = (1 - easeOutCubic(clamp((t - EXEC_HIT_T) / 0.45, 0, 1))) * 5.0;
  ctx.font = `600 24px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.warmDawnGold, 0.16 * mainIn);
  ctx.fillText('> world.execute(me);', cx, cy - 26 + mainLift + 1);
  ctx.fillStyle = rgba('#EDF4FF', 0.95 * mainIn);
  ctx.fillText('> world.execute(me);', cx, cy - 26 + mainLift);

  // 3. 副行：`EXECUTION.`（15px 宽字距冷青->暖金，205.75s 淡入）
  if (subIn > 0.005) {
    const toneMix = smootherstep(206.2, 208.0, t);
    const subCol = lerpRgb([138, 226, 255], [248, 206, 122], toneMix);
    ctx.font = `600 15px ${FONTS.mono}`;
    ctx.fillStyle = rgbStr(subCol, 0.88 * subIn);
    drawTrackedText(ctx, 'EXECUTION.', cx, cy + 16, 4.6);
  }
  ctx.restore();

  // 4. 暖金 ECG 心跳波形线（宽 240px，在 205.50s 与 206.40s 轻跳最后两次后归于平静水平线）
  if (ecgIn > 0.005) {
    const ecgW = 248;
    const ecgX0 = cx - ecgW * 0.5;
    const ecgY = cy + 78;

    // 计算两次最后心跳的确定性空间波包（沿线段从左向右舒展，205.50s 与 206.40s 各触发一次温柔 QRS 心搏，随后归平）
    const beat1Age = t - 205.50;
    const beat2Age = t - 206.40;

    // 心跳波包随时间温柔平滑走过波形窗并衰减至零
    const evalEcg = (u) => {
      let val = 0;
      const evalPulse = (age, ampScale) => {
        if (age < -0.15 || age > 2.2) return 0;
        // 波包中心位置沿 [0.18 -> 0.88] 舒缓右移，同时振幅在 0.85s 内优雅衰减
        const centerU = 0.28 + clamp(age, 0, 1.4) * 0.36;
        const lifeEnv =
          smoothstep(-0.08, 0.08, age) * Math.exp(-Math.max(0, age - 0.12) * 2.15);
        const du = u - centerU;
        // 真实 P-QRS-T 形态：细小 Q 谷 + 锐利 R 峰 + S 谷 + 温柔 T 波
        const q = -0.26 * Math.exp(-Math.pow((du + 0.036) / 0.015, 2));
        const r = 1.0 * Math.exp(-Math.pow(du / 0.018, 2));
        const s = -0.34 * Math.exp(-Math.pow((du - 0.034) / 0.016, 2));
        const tWave = 0.24 * Math.exp(-Math.pow((du - 0.11) / 0.042, 2));
        return (q + r + s + tWave) * lifeEnv * ampScale;
      };
      val += evalPulse(beat1Age, 28.0);
      val += evalPulse(beat2Age, 21.0);
      return val;
    };

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 外层微柔金晕线
    const lineGrad = ctx.createLinearGradient(ecgX0, ecgY, ecgX0 + ecgW, ecgY);
    lineGrad.addColorStop(0.0, 'rgba(255, 214, 112, 0)');
    lineGrad.addColorStop(0.14, rgba(PALETTE.warmDawnGold, 0.76 * ecgIn));
    lineGrad.addColorStop(0.86, rgba(PALETTE.warmDawnGold, 0.76 * ecgIn));
    lineGrad.addColorStop(1.0, 'rgba(255, 214, 112, 0)');

    ctx.beginPath();
    const samples = 140;
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const x = ecgX0 + u * ecgW;
      const env = Math.sin(u * Math.PI);
      const y = ecgY - evalEcg(u) * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.22 * ecgIn);
    ctx.lineWidth = 4.2;
    ctx.stroke();

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 1.55;
    ctx.stroke();

    // 随最后一次心搏亮起后归于中心安静停留的微光点
    const dotU = clamp(0.16 + smootherstep(205.45, 207.40, t) * 0.68, 0.16, 0.84);
    const dotX = ecgX0 + dotU * ecgW;
    const dotY = ecgY - evalEcg(dotU) * Math.sin(dotU * Math.PI);
    const dotAlpha = ecgIn * (0.82 - smootherstep(207.2, 209.2, t) * 0.42);
    stampGlow(ctx, dotX, dotY, 10, PALETTE.warmDawnGold, 0.55 * dotAlpha, false);
    ctx.restore();

    // 极微弱底注：`72.4 bpm  //  ack`
    const capIn = smootherstep(EXEC_HIT_T + 0.55, EXEC_HIT_T + 1.10, t);
    if (capIn > 0.01) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 11.5px ${FONTS.mono}`;
      ctx.fillStyle = rgba('#D9C6A3', 0.44 * capIn);
      drawTrackedText(ctx, '72.4 bpm  //  ack', cx, ecgY + 34, 1.4);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * 主渲染入口：Act VII–VIII 心形蜂窝矩阵与电影落幕片尾（177.50s – 211.91s）
 */
export function renderHoneycombOutroScene(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // 1. 纯净深邃底色 `#020308`（与 177.50s LiDAR CRT 熄灭黑场及 211.91s 终极黑幕零色差无缝衔接）
  ctx.fillStyle = '#020308';
  ctx.fillRect(0, 0, w, h);

  // 终极黑幕总衰减（209.40s – 211.78s 平滑淡出至纯黑，零杂讯零硬切）
  const masterFade = 1 - smootherstep(FINAL_FADE_START_T, FINAL_FADE_END_T, t);
  if (masterFade <= 0.002) return;

  // 2. 核心时间阶段参数
  const tSinceStart = Math.max(0, t - SCENE_START_T);
  const edShift = smootherstep(SHIFT_START_T, SHIFT_END_T, t);
  const tActive = dampedMonotonicTime(t, 205.15, 0.72);
  const motionGain = 1 - smootherstep(205.15, 205.82, t);
  const stageEnergyMul = lerp(1.0, 0.78, edShift);

  // 阶段一开场波纹点亮（177.50s – 179.15s）与镜头微拉远（177.50s – 181.50s: 1.15x -> 1.00x）
  const revealFrac = clamp(tSinceStart / 1.65, 0, 1);
  const revealRadius = easeOutCubic(revealFrac) * 20.5;
  const openZoom = lerp(1.15, 1.0, easeOutExpo(clamp(tSinceStart / 4.0, 0, 1)));

  // 终局逐圈熄灭（205.40s – 208.35s，从外向内彻底收束至 -2.5，确保圆盘在 207.8–209.6s 淡出时背后零残格！）
  const isExtinguishing = t >= EXEC_HIT_T;
  const extProgress = isExtinguishing ? smootherstep(EXEC_HIT_T, 208.35, t) : 0;
  const extRadius = lerp(15.5, -2.5, extProgress);

  // 蜂窝与圆盘原点：177.50s 精确重合屏幕正中 (0.50w, 0.50h) 承接 CRT 熄屏点 -> 轻微上提避让底栏歌词 -> 192.21–193.90s C² 丝滑左移至 0.27w
  const aliveDriftGain = (1 - smootherstep(205.10, 206.00, t)) * smoothstep(177.70, 179.50, t);
  const driftX = Math.sin(t * 0.37) * 3.2 * aliveDriftGain;
  const driftY = Math.cos(t * 0.29) * 2.2 * aliveDriftGain;
  const settleY = lerp(0.50, 0.456, smoothstep(177.60, 179.80, t));
  const hubX = lerp(w * 0.50, w * 0.27, edShift) + driftX;
  const hubY = lerp(h * settleY, h * 0.50, edShift) + driftY;

  const palette = resolvePaletteAt(t, edShift);
  const { primary, secondary, accent } = palette;

  // 3. 远景氛围层（微弱径向环境光 + 远景深空微尘星点，构成三层电影景深背景层）
  const auraReveal = smoothstep(177.52, 178.75, t) * (1 - smootherstep(205.80, 208.60, t));
  if (auraReveal > 0.005) {
    const auraR = lerp(780, 480, edShift) * (1 + beat.bass * 0.14 * motionGain);
    const aura = ctx.createRadialGradient(hubX, hubY, 36, hubX, hubY, auraR);
    aura.addColorStop(0.0, rgbStr(primary, (0.19 + beat.bass * 0.08 * motionGain) * auraReveal * stageEnergyMul * masterFade));
    aura.addColorStop(0.45, rgbStr(secondary, (0.075 + beat.mid * 0.045 * motionGain) * auraReveal * stageEnergyMul * masterFade));
    aura.addColorStop(1.0, 'rgba(2, 3, 8, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);
  }

  // 远景极克制星点微尘
  const farStars = getFarStars();
  const starLayerAlpha = smoothstep(178.0, 180.5, t) * masterFade;
  if (starLayerAlpha > 0.01) {
    for (let i = 0; i < farStars.length; i++) {
      const s = farStars[i];
      const tw = 0.65 + 0.35 * Math.sin(tActive * s.freq + s.phase);
      const sx = s.nx * w + driftX * 0.35;
      const sy = s.ny * h + driftY * 0.35;
      ctx.fillStyle = rgbStr(i % 2 === 0 ? accent : secondary, s.alpha * tw * starLayerAlpha);
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, TAU);
      ctx.fill();
    }
  }

  // 4. 中景主视觉层：Flat-Top 六边形蜂窝矩阵（应用开场微拉远 openZoom，阶段一为底部歌词留足 ~60px 呼吸留白）
  const cells = getHexCells();
  const baseUnitSize = lerp(29.8, 31.2, edShift);
  const hexUnitSize = baseUnitSize * openZoom;
  const gapPx = 4.6 * openZoom;
  const rCell = Math.max(4.0, hexUnitSize - gapPx / SQRT3);
  const cullMargin = rCell * 2.2;

  // 确定性每 2 拍（130 BPM）外扩双波纹（使用单调阻尼时间 tActive 保证 205.4s 平滑刹停）
  const exactBeatActive = Math.max(0, tActive - 0.080) * (130.0 / 60.0);
  const p0 = ((exactBeatActive * 0.5) % 1 + 1) % 1;
  const p1 = ((exactBeatActive * 0.5 + 0.5) % 1 + 1) % 1;
  const waveR0 = easeOutCubic(p0) * 16.2;
  const waveR1 = easeOutCubic(p1) * 14.4;

  const bass = beat.bass * motionGain;
  const mid = beat.mid * motionGain;
  const high = beat.high * motionGain;
  const pulse = beat.pulse * motionGain;

  const gridOverallReveal = smoothstep(177.52, 178.80, t) * masterFade;
  const gridExtinguishFade = 1 - smootherstep(207.80, 209.90, t);

  ctx.save();
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const x = hubX + c.nx * hexUnitSize;
    const y = hubY + c.ny * hexUnitSize;

    if (x < -cullMargin || x > w + cullMargin || y < -cullMargin || y > h + cullMargin) {
      continue;
    }

    // 活跃可见权重：阶段一心形 <-> 阶段二左侧紧凑圆盘光环
    const cellMask = lerp(c.heartWeight, c.compactWeight, edShift);

    // 非活跃外围背景格：极暗六边形暗纹网格线，右侧落幕文字区（x > 0.48w）随 edShift 压低至 0.024
    const rightDamp = smoothstep(w * 0.46, w * 0.54, x) * edShift;
    const bgLineAlpha =
      lerp(0.056, 0.024, rightDamp) *
      gridOverallReveal *
      gridExtinguishFade *
      clamp(1.15 - c.dist / 36.0, 0.25, 1.0);

    // 开场波前逐层点亮 & 终局由外向内逐圈熄灭
    const wakeMask =
      tSinceStart < 1.85 ? smoothstep(c.dist - 2.1, c.dist + 0.55, revealRadius) : 1.0;
    const wakeWaveFlare =
      tSinceStart < 1.90
        ? Math.exp(-Math.pow((c.dist - revealRadius) / 1.35, 2)) * (1 - revealFrac * 0.35)
        : 0;
    const extMask = isExtinguishing
      ? smoothstep(c.dist - 1.5, c.dist + 1.35, extRadius)
      : 1.0;
    const extEmber = isExtinguishing
      ? Math.exp(-Math.pow((c.dist - extRadius) / 1.25, 2)) * (1 - extProgress * 0.5) * 0.42
      : 0;

    const effectiveMask = cellMask * wakeMask * extMask * masterFade;

    if (effectiveMask <= 0.008) {
      // 仅绘制极淡建筑底纹网格线
      if (bgLineAlpha > 0.004) {
        traceFlatHex(ctx, x, y, rCell);
        ctx.strokeStyle = `rgba(255, 255, 255, ${bgLineAlpha.toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
      continue;
    }

    // 确定性分频段能量合成（内圈=bass/pulse，中圈=mid+外扩谐波，外圈=high+细腻闪烁）
    const innerW = clamp(1 - (c.dist - 3.0) / 5.5, 0, 1);
    const outerW = smoothstep(8.5, 14.0, c.dist);
    const midW = clamp(1 - innerW * 0.7 - outerW * 0.7, 0.2, 1);

    const travelWave = Math.pow(
      0.5 + 0.5 * Math.sin(exactBeatActive * Math.PI - c.dist * 0.42 + c.phaseOffset * 0.20),
      2.6
    );
    const outerTwinkle = 0.5 + 0.5 * Math.sin(tActive * 3.1 + c.angle * 3.0 + c.phaseOffset);

    // 确定性每 2 拍波纹高亮环
    const rip0 =
      Math.exp(-Math.pow((c.dist - waveR0) / 1.55, 2)) *
      (1 - p0 * 0.58) *
      (0.45 + bass * 0.65) *
      motionGain;
    const rip1 =
      Math.exp(-Math.pow((c.dist - waveR1) / 1.75, 2)) *
      (1 - p1 * 0.68) *
      (0.22 + mid * 0.35) *
      motionGain;
    const rippleEnergy = clamp(rip0 + rip1, 0, 1);

    // 温和径向衰减（保证心形边界清晰饱满且富有内亮外柔的立体层次）
    const radialFalloff = lerp(
      clamp(1.08 - c.dist * 0.032, 0.46, 1.0),
      clamp(1.05 - c.dist * 0.055, 0.28, 1.0),
      edShift
    );

    const baseFloor = lerp(0.24, 0.19, edShift) * (1 - extProgress * 0.65);
    const dynamicDrive =
      (innerW * (bass * 0.68 + pulse * 0.42) +
        midW * (mid * 0.52 + travelWave * 0.42) +
        outerW * (high * 0.48 + outerTwinkle * 0.32)) *
      c.clusterWeight;

    const rawLevel = clamp(
      (baseFloor + dynamicDrive * 0.68 + rippleEnergy * 0.46 + c.heartEdgeBoost * 0.14 * (1 - edShift)) *
        radialFalloff +
        wakeWaveFlare * 0.72 +
        extEmber,
      0,
      1.15
    );
    const activeLevel = clamp(rawLevel * stageEnergyMul, 0, 1);

    // 径向 + 角度色彩映射
    const normGrad = clamp((c.dist - 3.6) / 11.2, 0, 1);
    const colorGradPos = clamp(normGrad + Math.sin(c.angle * 2.0 + tActive * 0.25) * 0.14, 0, 1);
    let cellRgb = lerpRgb(primary, secondary, colorGradPos);
    if (activeLevel > 0.56) {
      cellRgb = lerpRgb(cellRgb, accent, clamp((activeLevel - 0.56) / 0.44, 0, 1) * 0.68);
    }
    if (wakeWaveFlare > 0.25) {
      cellRgb = lerpRgb(cellRgb, [255, 240, 230], clamp(wakeWaveFlare * 0.75, 0, 0.75));
    }

    // 底层静谧格框线
    traceFlatHex(ctx, x, y, rCell);
    ctx.strokeStyle = rgbStr(cellRgb, Math.max(bgLineAlpha, (0.14 + activeLevel * 0.34) * effectiveMask));
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 极简呼吸色块（饱和晶莹发光色阶，彻底消除暗场偏褐感）
    const breathScale = (0.58 + Math.pow(activeLevel, 0.76) * 0.41) * (0.84 + 0.16 * effectiveMask);
    const tileR = rCell * breathScale;

    let fillRgb = cellRgb;
    if (activeLevel > 0.64) {
      fillRgb = lerpRgb(cellRgb, [255, 248, 244], ((activeLevel - 0.64) / 0.36) * 0.36);
    }
    const fillAlpha = effectiveMask * (0.20 + Math.pow(activeLevel, 0.92) * 0.74);

    traceFlatHex(ctx, x, y, tileR);
    ctx.fillStyle = rgbStr(fillRgb, fillAlpha);
    ctx.fill();

    // 高能峰值内斜角高光微丝（4K 零 shadowBlur 仍具晶莹微光质感）
    if (activeLevel * effectiveMask > 0.42) {
      traceFlatHex(ctx, x, y, tileR * 0.84);
      ctx.strokeStyle = `rgba(255, 250, 246, ${((activeLevel * effectiveMask - 0.42) * 0.54).toFixed(3)})`;
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }

    // 波纹扫过外缘亮框
    if ((rippleEnergy > 0.22 || wakeWaveFlare > 0.20) && effectiveMask > 0.15) {
      traceFlatHex(ctx, x, y, rCell);
      ctx.strokeStyle = rgbStr(
        accent,
        clamp(Math.max(rippleEnergy * 0.68, wakeWaveFlare * 0.84) * effectiveMask * stageEnergyMul, 0, 0.88)
      );
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
  }
  ctx.restore();

  // 5. 确定性 48 颗径向漂浮几何微粒（点/小六边形/短线，零随机抖动）
  const motes = getMoteSeeds();
  const discBaseR = lerp(Math.min(w, h) * 0.135, Math.min(w, h) * 0.118, edShift);
  const moteVis = smoothstep(177.90, 179.40, t) * (1 - smootherstep(205.50, 208.60, t)) * masterFade;
  if (moteVis > 0.01) {
    ctx.save();
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const life = ((tActive * m.speed + m.seedPhase) % 1 + 1) % 1;
      const distPx = discBaseR * 1.18 + easeOutCubic(life) * m.maxTravel * lerp(1.0, 0.72, edShift);
      const ang = m.angle + m.driftAng * life;
      const mx = hubX + Math.cos(ang) * distPx;
      const my = hubY + Math.sin(ang) * distPx;

      // 阶段二避免微粒飘入右侧文字区造成视觉干扰
      if (edShift > 0.25 && mx > w * 0.48) continue;

      const fade = Math.sin(life * Math.PI);
      const col = m.colorSlot === 0 ? primary : m.colorSlot === 1 ? secondary : accent;
      const a = fade * m.baseAlpha * (0.72 + beat.rms * 0.55 * motionGain) * moteVis * stageEnergyMul;
      if (a <= 0.008) continue;

      ctx.fillStyle = rgbStr(col, a);
      ctx.strokeStyle = rgbStr(col, a);
      if (m.kind === 'dot') {
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, TAU);
        ctx.fill();
      } else if (m.kind === 'hex') {
        traceFlatHex(ctx, mx, my, m.size * 1.35);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else {
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - Math.cos(ang) * (5 + beat.rms * 7 * motionGain), my - Math.sin(ang) * (5 + beat.rms * 7 * motionGain));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 6. 中心圆盘（177.58–178.65s 阻尼绽放入场，207.80–209.60s 温柔隐入黑暗）
  const discIn = smootherstep(177.58, 178.68, t);
  const discOut = 1 - smootherstep(207.80, 209.60, t);
  const discAlpha = discIn * discOut * masterFade;
  // 微幅欠阻尼春弹入场缩放（0.70 -> 1.018 -> 1.00，符合 AGENTS.md §4.1）
  const uDisc = clamp((t - 177.58) / 1.15, 0, 1);
  const discSpring =
    uDisc >= 1
      ? 1.0
      : 1.0 - Math.exp(-uDisc * 5.2) * Math.cos(uDisc * Math.PI * 1.65) * 0.30;
  const discR = discBaseR * discSpring * openZoom;

  const avatarImg = assets?.honeycomb_avatar || assets?.gemini_fisheye_crt_img || null;
  drawCenterAvatarHub(ctx, {
    hubX,
    hubY,
    discR,
    t,
    tActive,
    beat,
    palette,
    discAlpha,
    motionGain,
    edShift,
    avatarImg,
  });

  // 7. `177.50s` CRT 关机残留白点无缝接力与首圈暖光唤醒星芒（177.50s – 178.35s）
  if (t < 178.45) {
    const dotFade = 1 - smootherstep(177.50, 178.28, t);
    const waveBurst =
      smoothstep(177.50, 177.62, t) * (1 - smootherstep(177.68, 178.38, t));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (dotFade > 0.005) {
      const tintMix = clamp((t - 177.50) / 0.45, 0, 1);
      const dotHex = rgbToHex(lerpRgb([140, 238, 255], primary, tintMix));
      stampGlow(ctx, w * 0.50, h * 0.50, lerp(12, 34, tintMix), dotHex, 0.72 * dotFade, false);
      stampGlow(ctx, w * 0.50, h * 0.50, lerp(4, 10, tintMix), '#FFFFFF', 0.96 * dotFade, false);
    }
    if (waveBurst > 0.005) {
      drawStarSpark(
        ctx,
        w * 0.50,
        h * 0.50,
        22 + waveBurst * 46,
        PALETTE.warmDawnGold,
        0.78 * waveBurst,
        (t - 177.50) * 0.4
      );
    }
    ctx.restore();
  }

  // 8. 阶段二 A：右侧电影落幕竖向滚动（193.40s – 205.20s，占位名单 + gemini_fullbody 星尘全息）
  drawRightCreditsRoll(ctx, w, h, t, beat, assets);

  // 9. 阶段二 B：终局 `EXECUTION.` 定格落款 + 暖金 ECG 双跳归平（205.40s – 211.91s）
  drawExecutionFinale(ctx, w, h, t, masterFade);
}
