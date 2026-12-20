/**
 * Act VII–VIII (`177.50s – 211.91s`) 心形蜂窝矩阵与电影落幕式片尾（ED）确定性渲染引擎（V9.1）
 *
 * 核心物理与视觉重构（1:1 对标实录 Demo 质感）：
 *   1. 100% Pure Function f(t, beat, audioFeatures)：零 Math.random()、零跨帧可变状态。
 *   2. 真实延迟径向声波传播（Delayed Radial Wave Propagation）：按六边形距圆盘距离回查真实 FLAC 音频历史帧
 *      + 5 抽头因果包络（快攻 + 丝滑余晖）+ 频谱瞬态通量（Spectral Flux），让鼓点与和弦从中心逐环向外真实荡开。
 *   3. 真实指数径向衰减 + 动态阈值点亮/熄灭门限（Schmitt-Trigger Gate）：
 *      绝不铺死平静态色块！低能量外围格子彻底熄灭归入深邃哑光蜂窝底纹，高能乐句与重拍动态向外绽放有机聚类波簇。
 *   4. 4K 友好加色光学辉光：采用预烘焙径向精灵图集（stampGlow）替代循环 shadowBlur，高能紫/粉/珊瑚色块呈现宝石级霓虹晕染。
 *   5. 精准复刻 Demo「粒子环（particleRing）」中心圆盘皮肤：内层连续平滑音频波纹线 + 108 颗外跃珍珠点阵与 2–6 阶羽化径向尾迹。
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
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
let CREDITS_OFFSCREEN = null;

// 预分配粒子环平滑缓冲（零每帧 GC）
const RING_DOTS = 108;
const RING_RAW = new Float32Array(RING_DOTS);
const RING_TMP_A = new Float32Array(RING_DOTS);
const RING_TMP_B = new Float32Array(RING_DOTS);
const RING_CURVE_X = new Float32Array(RING_DOTS);
const RING_CURVE_Y = new Float32Array(RING_DOTS);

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

/** 量化至 32 步长十六进制以命中 opticalDarkroom 预烘焙图集槽位（4K 零动态纹理创建！） */
function quantHexForAtlas(rgb) {
  const q = (v) => {
    const snapped = Math.round(clamp(v, 0, 255) / 32) * 32;
    return clamp(snapped, 0, 255).toString(16).padStart(2, '0');
  };
  return `#${q(rgb[0])}${q(rgb[1])}${q(rgb[2])}`.toUpperCase();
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
 * 线性插值采样真实 FLAC 离线音频特征（100% 确定性，支持任意延迟回查与瞬态通量计算）
 */
function sampleAudioFrame(audioFeatures, tSec, fallbackBeat) {
  const frames = audioFeatures?.frames;
  if (!frames || frames.length === 0) {
    const phase = Math.max(0, tSec - 0.080) * (130.0 / 60.0);
    const bp = phase - Math.floor(phase);
    const kick = Math.exp(-bp * 5.2);
    return {
      rms: fallbackBeat?.rms ?? 0.35 + kick * 0.4,
      bass: fallbackBeat?.bass ?? kick * 0.8,
      mid: fallbackBeat?.mid ?? 0.35 + Math.abs(Math.sin(phase * Math.PI)) * 0.35,
      high: fallbackBeat?.high ?? 0.25 + Math.abs(Math.cos(phase * Math.PI * 2)) * 0.35,
    };
  }
  const fps = Number.isFinite(audioFeatures.fps) && audioFeatures.fps > 0 ? audioFeatures.fps : 60;
  const maxIdx = frames.length - 1;
  const exact = clamp(tSec * fps, 0, maxIdx);
  const i0 = Math.floor(exact);
  const i1 = Math.min(maxIdx, i0 + 1);
  const f = exact - i0;
  const a = frames[i0];
  const b = frames[i1];
  return {
    rms: a.rms + (b.rms - a.rms) * f,
    bass: a.bass + (b.bass - a.bass) * f,
    mid: a.mid + (b.mid - a.mid) * f,
    high: a.high + (b.high - a.high) * f,
  };
}

/**
 * 预生成当前帧的径向延迟音频查表（32 个径向槽位，每槽含平滑能量、瞬态通量与衰减余晖，O(1) 极速查表！）
 */
function buildRadialWaveTable(audioFeatures, tActive, fallbackBeat, motionGain) {
  const SLOTS = 36;
  const table = new Array(SLOTS);
  const tapOffsets = [0.0, 0.045, 0.105, 0.19, 0.31];
  const tapDecay = [1.0, 0.84, 0.66, 0.45, 0.25];
  const tapWeight = [0.42, 0.26, 0.17, 0.10, 0.05];

  for (let s = 0; s < SLOTS; s++) {
    const delaySec = s * 0.019; // 每 1 单位蜂窝径向距离约延迟 19ms（与 Demo 1.15 frames @ 60fps 一致！）
    const tSlot = tActive - delaySec;

    let eBass = 0;
    let eMid = 0;
    let eHigh = 0;
    let eRms = 0;
    let peakGlow = 0;

    for (let k = 0; k < tapOffsets.length; k++) {
      const af = sampleAudioFrame(audioFeatures, tSlot - tapOffsets[k], fallbackBeat);
      const w = tapWeight[k];
      eBass += af.bass * w;
      eMid += af.mid * w;
      eHigh += af.high * w;
      eRms += af.rms * w;

      const combined = af.bass * 0.48 + af.mid * 0.34 + af.high * 0.18;
      const g = combined * tapDecay[k];
      if (g > peakGlow) peakGlow = g;
    }

    // 真实频谱瞬态通量（捕捉每一次鼓点、钢琴和弦与人声起音！）
    const cur = sampleAudioFrame(audioFeatures, tSlot, fallbackBeat);
    const prev = sampleAudioFrame(audioFeatures, tSlot - 0.085, fallbackBeat);
    const fluxBass = Math.max(0, cur.bass - prev.bass * 0.88);
    const fluxMid = Math.max(0, cur.mid - prev.mid * 0.88);
    const fluxHigh = Math.max(0, cur.high - prev.high * 0.88);

    // 130 BPM 辅助律动脉冲（在轻柔尾奏段也能保持优雅呼吸感）
    const slotBeat = Math.max(0, tSlot - 0.080) * (130.0 / 60.0);
    const bp = slotBeat - Math.floor(slotBeat);
    const beatPulse = Math.exp(-bp * 5.0);

    table[s] = {
      bass: clamp(eBass * 1.18 + fluxBass * 0.55, 0, 1.2) * motionGain,
      mid: clamp(eMid * 1.15 + fluxMid * 0.50, 0, 1.2) * motionGain,
      high: clamp(eHigh * 1.18 + fluxHigh * 0.55, 0, 1.2) * motionGain,
      rms: clamp(eRms * 1.15, 0, 1.2) * motionGain,
      flux: clamp(fluxBass * 0.55 + fluxMid * 0.35 + fluxHigh * 0.25, 0, 1.0) * motionGain,
      afterglow: clamp(peakGlow * 1.22, 0, 1.15) * motionGain,
      beatPulse: clamp(cur.bass * 0.72 + beatPulse * 0.28, 0, 1.0) * motionGain,
    };
  }
  return table;
}

/**
 * 预生成不可变 Flat-Top 六边形网格（含空间谐波频段权重与心形遮罩）
 */
function getHexCells() {
  if (HEX_CELLS) return HEX_CELLS;
  const cells = [];
  const maxQ = 32;
  const maxR = 24;

  for (let q = -maxQ; q <= maxQ; q++) {
    for (let r = -maxR; r <= maxR; r++) {
      const nx = 1.5 * q;
      const ny = SQRT3 * (r + q * 0.5);
      if (Math.abs(nx) > 46.0 || Math.abs(ny) > 22.0) continue;

      const ring = hexDistance(q, r, 0, 0);
      const dist = Math.hypot(nx, ny);
      const angle = Math.atan2(ny, nx);
      const rnd = hashGrid(q, r);

      // 阶段一心形隐式方程（沿用 hexMatrix.ts 经典心形比例）
      const hx = nx / 11.4;
      const hy = (-ny + 1.0) / 10.6;
      const heartEq = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * Math.pow(hy, 3);
      const inHeart = heartEq <= 0.04;

      // 空间谐波频段分配（复刻 hexMatrix.ts lines 85-104：产生真实有机聚类而非死板同心圆！）
      const normDist = clamp(dist / 22.0, 0, 1);
      const sectorNorm =
        Math.abs((((angle + Math.PI) % (Math.PI / 1.5)) / (Math.PI / 1.5)) - 0.5) * 2;
      const freqPos = clamp(normDist * 0.45 + sectorNorm * 0.42 + (rnd - 0.5) * 0.22, 0, 1);

      // 将连续频段位置映射到 [低频, 中频, 高频] 混合权重
      const wBass = clamp(1.0 - freqPos * 1.65, 0.08, 1.0);
      const wHigh = clamp((freqPos - 0.38) * 1.65, 0.08, 1.0);
      const wMid = clamp(1.0 - Math.abs(freqPos - 0.48) * 1.9, 0.15, 1.0);
      const wSum = wBass + wMid + wHigh;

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
        heartEdgeBoost: inHeart ? clamp(1 - Math.abs(heartEq - 0.04) * 3.4, 0, 1) : 0,
        wBass: wBass / wSum,
        wMid: wMid / wSum,
        wHigh: wHigh / wSum,
        clusterWeight: 0.74 + clusterWave * 0.44,
        phaseOffset: rnd * TAU,
      });
    }
  }

  cells.sort((a, b) => a.ring - b.ring || a.angle - b.angle);
  HEX_CELLS = cells;
  return HEX_CELLS;
}

/**
 * 预生成 56 颗确定性平面几何微粒种子（点 / 细小空心六边形 / 60° 短线，对标 Demo FlatParticle）
 */
function getMoteSeeds() {
  if (MOTES_SEEDS) return MOTES_SEEDS;
  const list = new Array(56);
  for (let i = 0; i < 56; i++) {
    const k = hash1D(i, 9103);
    const hexDir = Math.floor(hash1D(i, 9115) * 6) * (Math.PI / 3);
    list[i] = {
      spawnAngle: hash1D(i, 9109) * TAU,
      moveAngle: hexDir,
      speed: 0.055 + hash1D(i, 9133) * 0.085,
      seedPhase: hash1D(i, 9137),
      maxTravel: 210 + hash1D(i, 9151) * 300,
      size: k < 0.45 ? 1.4 + hash1D(i, 9157) * 1.4 : 2.2 + hash1D(i, 9157) * 2.0,
      kind: k < 0.45 ? 'dot' : k < 0.78 ? 'hex' : 'dash',
      colorSlot: i % 3,
      baseAlpha: 0.16 + hash1D(i, 9161) * 0.24,
    };
  }
  MOTES_SEEDS = list;
  return MOTES_SEEDS;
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
 * 宝石霓虹配色脚本（彻底杜绝暗褐泥黄，高度贴合 Demo 紫粉/珊瑚晚霞/星海极光美学）：
 *   - 177.50–185.00s：炽珊瑚玫红 (#FB7185) + 暖霞粉橙 (#F990B6 / #FDA47E) + 珍珠暖粉白高光
 *   - 185.00–192.21s：薰衣草紫罗兰 (#A78BFA) + 樱花洋红粉 (#F472B6) + 浅丁香白高光（对标实录 Demo！）
 *   - 192.21–205.40s：晚霞暖金玫 (#F59E72 / #E879A9) -> 薰衣草紫粉 (#A78BFA / #F472B6) -> 暮色靛青 (#818CF8 / #38BDF8)
 */
function resolvePaletteAt(t, edShift) {
  // Phase 1A: Warm Coral Rose + Luminous Sunset Peach-Pink
  const p1aPrimary = [251, 113, 148];   // #FB7194 luminous coral rose
  const p1aSecondary = [253, 154, 114]; // #FD9A72 radiant sunset peach-gold (zero muddy olive!)
  const p1aAccent = [255, 224, 232];    // #FFE0E8 pearl rose highlight

  // Phase 1B: Luminous Amethyst Violet + Sakura Pink (matches live Demo recording!)
  const p1bPrimary = [174, 134, 252];   // #AE86FC amethyst violet
  const p1bSecondary = [244, 114, 182]; // #F472B6 sakura pink
  const p1bAccent = [252, 212, 248];    // #FCD4F8 soft orchid pearl

  const p1Mix = smootherstep(184.8, 190.6, t);
  const p1Primary = lerpRgb(p1aPrimary, p1bPrimary, p1Mix);
  const p1Secondary = lerpRgb(p1aSecondary, p1bSecondary, p1Mix);
  const p1Accent = lerpRgb(p1aAccent, p1bAccent, p1Mix);

  // Phase 2: Warm Sunset Rose-Amber -> Amethyst Lavender -> Twilight Indigo-Cyan
  const p2Stops = [
    { primary: [246, 146, 112], secondary: [236, 118, 174], accent: [255, 228, 206] }, // Warm sunset amber-rose
    { primary: [167, 139, 250], secondary: [240, 122, 192], accent: [246, 218, 255] }, // Amethyst + Sakura (Demo look!)
    { primary: [96, 165, 250], secondary: [167, 139, 250], accent: [216, 244, 255] },  // Twilight indigo-cyan
  ];
  const p2Progress = clamp((t - 193.0) / (205.4 - 193.0), 0, 1) * 2.0;
  const segIdx = Math.min(1, Math.floor(p2Progress));
  const segFrac = smootherstep(0, 1, p2Progress - segIdx);
  const sA = p2Stops[segIdx];
  const sB = p2Stops[segIdx + 1];
  const p2Primary = lerpRgb(sA.primary, sB.primary, segFrac);
  const p2Secondary = lerpRgb(sA.secondary, sB.secondary, segFrac);
  const p2Accent = lerpRgb(sA.accent, sB.accent, segFrac);

  return {
    primary: lerpRgb(p1Primary, p2Primary, edShift),
    secondary: lerpRgb(p1Secondary, p2Secondary, edShift),
    accent: lerpRgb(p1Accent, p2Accent, edShift),
  };
}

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
 * 中心圆盘与 1:1 复刻 Demo「粒子环（particleRing）」皮肤：
 *   - 彻底移除笨重刻度盘，仅保留极轻柔的悬浮阴影、内层连续圆润音频波纹丝、
 *     108 颗随真实音频跃起并拖出 2–6 阶羽化径向尾迹的珍珠光点环、及正向呼吸人物圆盘！
 */
function drawCenterAvatarHub(ctx, opts) {
  const {
    hubX,
    hubY,
    discR,
    tActive,
    audioFeatures,
    beat,
    palette,
    discAlpha,
    motionGain,
    edShift,
    avatarImg,
  } = opts;

  if (discAlpha <= 0.005 || discR <= 2) return;

  const { primary, secondary, accent } = palette;
  const energyGain = lerp(1.0, 0.86, edShift);
  const pulse = beat.pulse * motionGain;

  ctx.save();

  // 1. 柔和哑光悬浮分离暗晕 + 提前就位的中心遮挡底圆（绝不让底层蜂窝穿透淡入/淡出中的头像）
  const backingAlpha = smoothstep(0.0, 0.18, discAlpha);
  ctx.globalAlpha = backingAlpha;
  const haloOuterR = discR * 1.62;
  const dropHalo = ctx.createRadialGradient(hubX, hubY, discR * 0.72, hubX, hubY, haloOuterR);
  dropHalo.addColorStop(0.0, 'rgba(4, 6, 12, 0.92)');
  dropHalo.addColorStop(0.58, 'rgba(4, 6, 12, 0.42)');
  dropHalo.addColorStop(1.0, 'rgba(4, 6, 12, 0)');
  ctx.fillStyle = dropHalo;
  ctx.beginPath();
  ctx.arc(hubX, hubY, haloOuterR, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#05060C';
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR * 1.02, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = discAlpha;

  // 2. 精确复刻 Demo「particleRing」：利用真实音频多时延频段合成 108 点圆周频谱 + 2 遍环形高斯平滑
  const ringRot = (tActive - SCENE_START_T) * 0.18;
  const afNow = sampleAudioFrame(audioFeatures, tActive, beat);
  const afLag1 = sampleAudioFrame(audioFeatures, tActive - 0.06, beat);
  const afLag2 = sampleAudioFrame(audioFeatures, tActive - 0.13, beat);

  for (let i = 0; i < RING_DOTS; i++) {
    const u = i / RING_DOTS;
    const theta = u * TAU;
    // 在圆周上分布 3~4 组有机频段主波瓣，结合真实低/中/高频与延迟差异形成逼真 FFT 起伏！
    const bLobe = Math.pow(0.5 + 0.5 * Math.cos(theta * 2 - tActive * 1.15), 2.2);
    const mLobe = Math.pow(0.5 + 0.5 * Math.sin(theta * 3 + tActive * 1.65 + 0.8), 2.0);
    const hLobe = Math.pow(0.5 + 0.5 * Math.cos(theta * 6 - tActive * 2.55), 1.8);
    const fineRipple = 0.5 + 0.5 * Math.sin(theta * 11 + tActive * 3.4);

    const val =
      (afNow.bass * 0.58 * bLobe +
        afLag1.mid * 0.48 * mLobe +
        afLag2.high * 0.42 * hLobe +
        pulse * 0.34 * (bLobe * 0.6 + mLobe * 0.4) * fineRipple) *
      motionGain *
      energyGain;

    RING_RAW[i] = clamp(Math.pow(Math.max(0, val - 0.05), 1.12) * 1.25, 0, 1);
  }

  // 2-pass circular Gaussian smoothing（零锯齿，丝滑圆润有机波峰）
  for (let i = 0; i < RING_DOTS; i++) {
    RING_TMP_A[i] =
      RING_RAW[(i - 1 + RING_DOTS) % RING_DOTS] * 0.24 +
      RING_RAW[i] * 0.52 +
      RING_RAW[(i + 1) % RING_DOTS] * 0.24;
  }
  for (let i = 0; i < RING_DOTS; i++) {
    RING_TMP_B[i] =
      RING_TMP_A[(i - 1 + RING_DOTS) % RING_DOTS] * 0.24 +
      RING_TMP_A[i] * 0.52 +
      RING_TMP_A[(i + 1) % RING_DOTS] * 0.24;
  }

  const innerLineBaseR = discR * 1.092;
  const dotBaseR = discR * 1.152;
  const baseDotR = Math.max(1.45, discR * 0.0175);

  // 2a. 内层纤细连续音浪轮廓线
  for (let i = 0; i < RING_DOTS; i++) {
    const ang = ringRot + (i / RING_DOTS) * TAU;
    const v = RING_TMP_B[i];
    const rLine = innerLineBaseR + v * discR * 0.125;
    RING_CURVE_X[i] = hubX + Math.cos(ang) * rLine;
    RING_CURVE_Y[i] = hubY + Math.sin(ang) * rLine;
  }
  ctx.save();
  traceSmoothClosedCurve(ctx, RING_CURVE_X, RING_CURVE_Y, RING_DOTS);
  ctx.strokeStyle = rgbStr(primary, (0.48 + afNow.rms * 0.28 * motionGain) * energyGain);
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 2b. 108 颗珍珠光点 + 外跃时的 2–6 阶羽化径向渐变尾迹（1:1 复刻 Demo！）
  for (let i = 0; i < RING_DOTS; i++) {
    const ang = ringRot + (i / RING_DOTS) * TAU;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const v = RING_TMP_B[i];
    const lift = v * discR * 0.39;
    const dotRgb =
      v > 0.42
        ? lerpRgb(primary, accent, clamp((v - 0.42) / 0.58, 0, 1))
        : lerpRgb(primary, secondary, (Math.sin(ang) + 1) * 0.35);

    if (lift > 3.2) {
      const trailSteps = Math.min(6, Math.max(2, Math.floor(lift / 5.5)));
      for (let s = 1; s <= trailSteps; s++) {
        const frac = s / (trailSteps + 1);
        const tr = dotBaseR + lift * frac;
        const tAlpha = (0.08 + frac * frac * 0.38) * clamp(v * 1.85, 0, 1) * energyGain;
        const tRadius = baseDotR * (0.62 + frac * 0.38);
        ctx.fillStyle = rgbStr(dotRgb, tAlpha);
        ctx.beginPath();
        ctx.arc(hubX + cosA * tr, hubY + sinA * tr, tRadius, 0, TAU);
        ctx.fill();
      }
    }

    const peakR = dotBaseR + lift;
    const pr = baseDotR * (0.95 + v * 0.48);
    ctx.fillStyle = rgbStr(dotRgb, (0.70 + v * 0.30) * energyGain);
    ctx.beginPath();
    ctx.arc(hubX + cosA * peakR, hubY + sinA * peakR, pr, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // 3. 旋转极细黑胶光学反光弧（轻盈点缀，不抢珍珠环风头）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grooveRot = (tActive - SCENE_START_T) * 0.46;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = rgbStr(accent, (0.28 + pulse * 0.24) * energyGain);
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR * 1.035, grooveRot, grooveRot + 0.65);
  ctx.stroke();
  ctx.strokeStyle = rgbStr(secondary, (0.22 + pulse * 0.20) * energyGain);
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR * 1.035, grooveRot + Math.PI, grooveRot + Math.PI + 0.58);
  ctx.stroke();
  ctx.restore();

  // 4. 中心圆形裁切人物头像（默认正向 + 极轻呼吸微缩 + ±2.4° 克制摇摆）
  ctx.save();
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR, 0, TAU);
  ctx.closePath();
  ctx.clip();

  ctx.translate(hubX, hubY);
  const avatarAngle = SPIN_AVATAR_DISC
    ? (tActive - SCENE_START_T) * 0.40
    : Math.sin((tActive - SCENE_START_T) * 0.82) * 0.042 * motionGain;
  const avatarScale = 1.0 + pulse * 0.022;
  ctx.rotate(avatarAngle);
  ctx.scale(avatarScale, avatarScale);

  if (avatarImg && avatarImg.naturalWidth > 0) {
    const imgAspect = avatarImg.naturalWidth / Math.max(1, avatarImg.naturalHeight);
    const diam = discR * 2.02;
    let drawW = diam;
    let drawH = diam;
    if (imgAspect > 1) drawW = diam * imgAspect;
    else drawH = diam / imgAspect;
    ctx.drawImage(avatarImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    ctx.fillStyle = '#181226';
    ctx.fillRect(-discR, -discR, discR * 2, discR * 2);
  }

  // 柔和边缘融色羽化（外 16% 融入当前主题光色）
  ctx.rotate(-avatarAngle);
  ctx.scale(1 / avatarScale, 1 / avatarScale);
  const rimFeather = ctx.createRadialGradient(0, 0, discR * 0.80, 0, 0, discR);
  rimFeather.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  rimFeather.addColorStop(1.0, rgbStr(primary, 0.24 * energyGain));
  ctx.fillStyle = rimFeather;
  ctx.fillRect(-discR, -discR, discR * 2, discR * 2);

  if (edShift > 0.01) {
    ctx.fillStyle = `rgba(6, 7, 14, ${(0.14 * edShift).toFixed(3)})`;
    ctx.fillRect(-discR, -discR, discR * 2, discR * 2);
  }
  ctx.restore();

  // 5. 圆盘外缘柔和霓虹光环（双层叠加，4K 零 shadowBlur）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR + 1.2, 0, TAU);
  ctx.strokeStyle = rgbStr(primary, (0.24 + pulse * 0.24) * energyGain);
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(hubX, hubY, discR, 0, TAU);
  ctx.strokeStyle = rgbStr(accent, (0.50 + pulse * 0.36) * energyGain);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * 渲染右侧电影落幕竖向滚动（占位制作名单 + assets.gemini_fullbody 星尘立绘同流滚动）
 */
function drawRightCreditsRoll(ctx, w, h, t, beat, assets) {
  if (t < ROLL_START_T - 0.05 || t > ROLL_END_T + 0.15) return;

  const rollFrac = clamp((t - ROLL_START_T) / (ROLL_END_T - ROLL_START_T), 0, 1);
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
      const holoH = Math.max(blk.height || 480, 820);
      layoutItems.push({ blk, yCenter: contentCursor + holoH * 0.5, slotH: holoH });
      contentCursor += holoH;
    }
  }

  const totalContentH = contentCursor;
  const startTopY = h + 56;
  const endTopY = -totalContentH - 56;
  const baseY = lerp(startTopY, endTopY, rollFrac);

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

      octx.font = `600 32px ${FONTS.mono}`;
      octx.fillStyle = rgba(PALETTE.silverWhite, 0.96);
      drawTrackedText(octx, blk.text, creditsCxLocal, syPos - 14, 1.4);

      octx.font = `500 12px ${FONTS.mono}`;
      octx.fillStyle = rgba('#9CE7FF', 0.74);
      drawTrackedText(octx, blk.sub, creditsCxLocal, syPos + 24, 4.2);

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

      octx.font = `500 12px ${FONTS.mono}`;
      octx.fillStyle = rgba('#9BB9D8', 0.70);
      drawTrackedText(octx, blk.label, creditsCxLocal, syPos - 15, 3.8);

      octx.font = `500 19px ${FONTS.ui}`;
      octx.fillStyle = rgba('#EEF4FF', 0.95);
      octx.fillText(blk.value, creditsCxLocal, syPos + 13);
      octx.restore();
    } else if (blk.type === 'hologram') {
      hologramItem = { syPos };
    }
  }

  octx.globalCompositeOperation = 'destination-in';
  const maskGrad = octx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  maskGrad.addColorStop(0.14, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(0.86, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = maskGrad;
  octx.fillRect(0, 0, panelW, h);
  octx.restore();

  ctx.save();
  ctx.drawImage(off, 0, 0, off.width, off.height, panelX, 0, panelW, h);
  ctx.restore();

  // --- Pass B: 星尘粒子主角立绘独立加色羽化合成（lighter 完整保留蓝紫星尘与异色双瞳星芒） ---
  if (hologramItem && assets?.gemini_fullbody) {
    const syPos = hologramItem.syPos;
    if (syPos >= -520 && syPos <= h + 520) {
      const edgePresence =
        smoothstep(-460, -80, syPos) * (1 - smoothstep(h + 80, h + 460, syPos));
      if (edgePresence > 0.01) {
        octx.save();
        octx.setTransform(sx, 0, 0, sy, 0, 0);
        octx.clearRect(0, 0, panelW, h);

        const halo = octx.createRadialGradient(
          creditsCxLocal,
          syPos - 28,
          14,
          creditsCxLocal,
          syPos - 28,
          290
        );
        halo.addColorStop(0.0, `rgba(176, 134, 245, ${(0.16 * edgePresence).toFixed(3)})`);
        halo.addColorStop(0.45, `rgba(110, 175, 255, ${(0.08 * edgePresence).toFixed(3)})`);
        halo.addColorStop(0.75, `rgba(255, 214, 112, ${(0.04 * edgePresence).toFixed(3)})`);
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

  const whisperFlash =
    smoothstep(EXEC_HIT_T, EXEC_HIT_T + 0.08, t) * (1 - smootherstep(EXEC_HIT_T + 0.14, EXEC_HIT_T + 1.15, t));
  if (whisperFlash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, cx, cy, 145, PALETTE.warmDawnGold, 0.16 * whisperFlash, true);
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mainLift = (1 - easeOutCubic(clamp((t - EXEC_HIT_T) / 0.45, 0, 1))) * 5.0;
  ctx.font = `600 24px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.warmDawnGold, 0.16 * mainIn);
  ctx.fillText('> world.execute(me);', cx, cy - 26 + mainLift + 1);
  ctx.fillStyle = rgba('#EDF4FF', 0.95 * mainIn);
  ctx.fillText('> world.execute(me);', cx, cy - 26 + mainLift);

  if (subIn > 0.005) {
    const toneMix = smootherstep(206.2, 208.0, t);
    const subCol = lerpRgb([138, 226, 255], [248, 206, 122], toneMix);
    ctx.font = `600 15px ${FONTS.mono}`;
    ctx.fillStyle = rgbStr(subCol, 0.88 * subIn);
    drawTrackedText(ctx, 'EXECUTION.', cx, cy + 16, 4.6);
  }
  ctx.restore();

  if (ecgIn > 0.005) {
    const ecgW = 248;
    const ecgX0 = cx - ecgW * 0.5;
    const ecgY = cy + 78;

    const beat1Age = t - 205.50;
    const beat2Age = t - 206.40;

    const evalEcg = (u) => {
      let val = 0;
      const evalPulse = (age, ampScale) => {
        if (age < -0.15 || age > 2.2) return 0;
        const centerU = 0.28 + clamp(age, 0, 1.4) * 0.36;
        const lifeEnv =
          smoothstep(-0.08, 0.08, age) * Math.exp(-Math.max(0, age - 0.12) * 2.15);
        const du = u - centerU;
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

    const dotU = clamp(0.16 + smootherstep(205.45, 207.40, t) * 0.68, 0.16, 0.84);
    const dotX = ecgX0 + dotU * ecgW;
    const dotY = ecgY - evalEcg(dotU) * Math.sin(dotU * Math.PI);
    const dotAlpha = ecgIn * (0.82 - smootherstep(207.2, 209.2, t) * 0.42);
    stampGlow(ctx, dotX, dotY, 10, PALETTE.warmDawnGold, 0.55 * dotAlpha, false);
    ctx.restore();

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
  const { w, h, t, beat, assets, audioFeatures } = state;

  // 1. 纯净深邃哑光底色：177.50s 接力纯黑 #020308 -> 丝滑过渡至深邃暗夜蓝紫 #070810 -> 209.2–211.35s 归回纯黑 #020308
  const masterFade = 1 - smootherstep(FINAL_FADE_START_T, FINAL_FADE_END_T, t);
  const bgLift = smoothstep(177.55, 179.20, t) * (1 - smootherstep(207.20, 209.80, t));
  const bgRgb = lerpRgb([2, 3, 8], [8, 8, 15], bgLift);
  ctx.fillStyle = `rgb(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]})`;
  ctx.fillRect(0, 0, w, h);

  if (masterFade <= 0.002) return;

  // 2. 时间阶段与电影运镜参数
  const tSinceStart = Math.max(0, t - SCENE_START_T);
  const edShift = smootherstep(SHIFT_START_T, SHIFT_END_T, t);
  const tActive = dampedMonotonicTime(t, 205.15, 0.72);
  const motionGain = 1 - smootherstep(205.15, 205.82, t);
  const stageLuminance = lerp(1.0, 0.90, edShift);

  // 开场波前唤醒与镜头拉远（177.50–181.50s: 1.15x -> 1.00x）
  const revealFrac = clamp(tSinceStart / 1.65, 0, 1);
  const revealRadius = easeOutCubic(revealFrac) * 20.5;
  const openZoom = lerp(1.15, 1.0, easeOutExpo(clamp(tSinceStart / 4.0, 0, 1)));

  // 终局逐圈熄灭（205.40–208.35s 由外向内收束至 -2.5，确保圆盘淡出背后零残格）
  const isExtinguishing = t >= EXEC_HIT_T;
  const extProgress = isExtinguishing ? smootherstep(EXEC_HIT_T, 208.35, t) : 0;
  const extRadius = lerp(15.5, -2.5, extProgress);

  // 蜂窝与圆盘原点：177.50s 精准重合 CRT 中心点 (0.50w, 0.50h) -> 轻抬避让底栏字幕 -> 192.21–193.90s C² 丝滑左移至 0.27w
  const aliveDriftGain = (1 - smootherstep(205.10, 206.00, t)) * smoothstep(177.70, 179.50, t);
  const driftX = Math.sin(t * 0.37) * 3.0 * aliveDriftGain;
  const driftY = Math.cos(t * 0.29) * 2.0 * aliveDriftGain;
  const settleY = lerp(0.50, 0.454, smoothstep(177.60, 179.80, t));
  const hubX = lerp(w * 0.50, w * 0.27, edShift) + driftX;
  const hubY = lerp(h * settleY, h * 0.50, edShift) + driftY;

  const palette = resolvePaletteAt(t, edShift);
  const { primary, secondary, accent } = palette;

  // 预构建当前帧的径向延迟音频查表（真实 FLAC 音频逐环外扩传播！）
  const waveTable = buildRadialWaveTable(audioFeatures, tActive, beat, motionGain);
  const centerWave = waveTable[0];

  // 3. 柔和封面协调环境光晕（锚定在中心圆盘后方，对标 Demo HoneycombCanvas.tsx lines 418-433）
  const auraReveal = smoothstep(177.52, 178.75, t) * (1 - smootherstep(205.60, 208.40, t));
  if (auraReveal > 0.005) {
    const auraR = lerp(680, 490, edShift) * (1 + centerWave.bass * 0.22);
    const aura = ctx.createRadialGradient(hubX, hubY, 48, hubX, hubY, auraR);
    aura.addColorStop(
      0.0,
      rgbStr(primary, (0.16 + centerWave.bass * 0.11) * auraReveal * stageLuminance * masterFade)
    );
    aura.addColorStop(
      0.46,
      rgbStr(secondary, (0.068 + centerWave.mid * 0.055) * auraReveal * stageLuminance * masterFade)
    );
    aura.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);
  }

  // 4. 中景主视觉层：Flat-Top 六边形蜂窝矩阵（更大更干净的 Demo 建筑比例）
  const cells = getHexCells();
  const baseUnitSize = lerp(33.2, 34.4, edShift);
  const hexUnitSize = baseUnitSize * openZoom;
  const gapPx = 5.2 * openZoom;
  const rCell = Math.max(4.5, hexUnitSize - gapPx / SQRT3);
  const cullMargin = rCell * 2.2;
  const discBaseR = lerp(Math.min(w, h) * 0.132, Math.min(w, h) * 0.118, edShift);
  const discUnits = (discBaseR * openZoom) / Math.max(1, hexUnitSize);

  // 确定性每 2 拍（130 BPM）外扩离散波纹（对标 Demo RippleWave）
  const exactBeatActive = Math.max(0, tActive - 0.080) * (130.0 / 60.0);
  const p0 = ((exactBeatActive * 0.5) % 1 + 1) % 1;
  const p1 = ((exactBeatActive * 0.5 + 0.5) % 1 + 1) % 1;
  const waveR0 = 1.6 + easeOutCubic(p0) * 16.0;
  const waveR1 = 1.6 + easeOutCubic(p1) * 14.0;

  const gridOverallReveal = smoothstep(177.52, 178.60, t) * masterFade;
  const gridExtinguishFade = 1 - smootherstep(207.80, 209.80, t);

  // 收集本帧需要绘制的高亮格与外发光格（先绘哑光底纹网格 -> 再批处理加色辉光 -> 再绘饱满呼吸色块，层次通透！）
  const activeTiles = [];

  ctx.save();
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const x = hubX + c.nx * hexUnitSize;
    const y = hubY + c.ny * hexUnitSize;

    if (x < -cullMargin || x > w + cullMargin || y < -cullMargin || y > h + cullMargin) {
      continue;
    }

    // 右侧落幕文字区（x > 0.48w）暗纹渐弱保护排版高对比度
    const rightDamp = smoothstep(w * 0.45, w * 0.53, x) * edShift;
    const bgLineAlpha =
      lerp(0.058, 0.022, rightDamp) *
      gridOverallReveal *
      gridExtinguishFade;

    // 阶段二不使用死板圆形外框，改用全矩阵真实指数衰减 + 右侧软保护墙（绝不越过屏幕中线！）
    const rightGuard = 1 - smoothstep(w * 0.425, w * 0.495, x) * edShift;
    // 避免被中心圆盘边缘半切露出的碎角六边形，为粒子环留出丝滑暗绒跑道
    const hubClearance = smoothstep(discUnits * 0.96, discUnits * 1.24, c.dist);
    const regionAllowance = lerp(c.heartWeight, rightGuard, edShift) * hubClearance;

    // 开场波前点亮 & 终局由外向内熄灭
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
      ? Math.exp(-Math.pow((c.dist - extRadius) / 1.25, 2)) * (1 - extProgress * 0.5) * 0.38
      : 0;

    // 1. 始终保持干净哑光建筑六边形底纹（未点亮格子只留极细白框，零灰脏色污！）
    if (bgLineAlpha > 0.004) {
      traceFlatHex(ctx, x, y, rCell);
      ctx.strokeStyle = `rgba(255, 255, 255, ${bgLineAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.78;
      ctx.stroke();
    }

    if (regionAllowance * wakeMask * extMask * masterFade <= 0.008) {
      continue;
    }

    // 2. 查表获取当前格子对应径向延迟时刻的真实音频能量（内圈先动、外圈顺次荡开！）
    const effDist = Math.max(0, c.dist - 3.4);
    const slotIdx = Math.min(waveTable.length - 1, Math.round(effDist * 1.2));
    const sw = waveTable[slotIdx];

    // 有机空间方向波瓣（复刻 Demo 实录中局部紫粉簇轮流燃亮、邻近外圈自然暗下的灵动生态！）
    const dirLobeA =
      0.5 +
      0.5 *
        Math.sin(
          c.angle * 2.0 - tActive * 0.72 + c.nx * 0.14 - c.ny * 0.12
        );
    const dirLobeB =
      0.5 +
      0.5 *
        Math.cos(
          c.angle * 3.0 + tActive * 1.05 - effDist * 0.36 + c.phaseOffset * 0.25
        );
    const breathWave =
      0.72 + 0.28 * Math.sin(tActive * 2.3 - effDist * 0.44 + c.phaseOffset);

    // 真实三频段混合 + 空间聚类 + 更鲜明的不对称方向性波簇调制（复刻 Demo 有机呼吸外廓！）
    const asymBoost = lerp(0.50, 0.82, edShift);
    const bandEnergy =
      sw.bass * c.wBass * (0.68 + dirLobeA * asymBoost) +
      sw.mid * c.wMid * (0.62 + dirLobeB * (asymBoost + 0.12)) +
      sw.high * c.wHigh * (0.58 + (1 - dirLobeA) * (asymBoost + 0.16));

    const rawSignal = (bandEnergy * 0.92 + sw.flux * 0.46) * c.clusterWeight * breathWave;

    // 真实指数向外径向衰减（零人工平地板！阶段二自然呼吸起伏，形成有机波簇而非圆环！）
    const rawNormDist = effDist / 13.8;
    const radialDecay = lerp(1.00, 1.82, edShift);
    const baseAttenuation = Math.exp(-rawNormDist * radialDecay);

    // 强重拍动态扩大外圈点亮半径
    const beatReachBoost = 1.0 + sw.beatPulse * lerp(0.72, 1.02, edShift) + sw.rms * 0.42;
    // 紧贴圆盘外缘保持温润有机光晕
    const innerGlow =
      c.dist < 6.8 ? (0.22 + centerWave.beatPulse * 0.34) * (1 - Math.max(0, c.dist - 3.6) / 3.4) * (0.72 + dirLobeB * 0.42) : 0;

    // 确定性每 2 拍外扩波纹（按有机空间波簇调制，绝不出现生硬机械圆圈！）
    const ripMod = c.clusterWeight * (0.48 + dirLobeA * 0.68);
    const rip0 =
      Math.exp(-Math.pow((c.dist - waveR0) / 1.8, 2)) *
      (1 - p0 * 0.58) *
      (0.32 + centerWave.bass * 0.58) *
      ripMod *
      motionGain;
    const rip1 =
      Math.exp(-Math.pow((c.dist - waveR1) / 2.0, 2)) *
      (1 - p1 * 0.70) *
      (0.16 + centerWave.mid * 0.34) *
      ripMod *
      motionGain;
    const waveSurge = clamp((rip0 + rip1) * Math.min(1, baseAttenuation * 1.45), 0, 1);

    // 阶段一适度强化心形轮廓边缘识别，同时保留内部与外缘的真实有机起伏
    const heartContourLift = (1 - edShift) * c.heartEdgeBoost * (0.14 + sw.beatPulse * 0.24);

    const energy = clamp(
      rawSignal * baseAttenuation * beatReachBoost + innerGlow + heartContourLift + wakeWaveFlare * 0.80,
      0,
      1.15
    );
    const baseAfterglow = clamp(
      Math.max(energy, sw.afterglow * c.clusterWeight * baseAttenuation * 1.20, waveSurge * 0.90),
      0,
      1.15
    );

    // 动态双阈值点亮/熄灭门限（复刻 HoneycombCanvas.tsx lines 628-654！）
    const onThreshold =
      lerp(0.16, 0.195, edShift) + Math.min(1.4, rawNormDist) * lerp(0.09, 0.145, edShift);
    const offThreshold = onThreshold * 0.42;
    const triggerLevel = Math.max(energy, baseAfterglow * 0.94, waveSurge);

    let litFade = smoothstep(offThreshold, onThreshold * 1.08, triggerLevel);
    // 终局余烬仅轻染本来点亮的格子，绝不在外围空场亮起孤立空心圆环！
    const afterglow = clamp(baseAfterglow + extEmber * litFade, 0, 1.15);
    // 阶段一开场波前扫过时强制短暂点亮心形全貌，随后交由真实声场有机呼吸
    if (wakeWaveFlare > 0.12) {
      litFade = Math.max(litFade, clamp(wakeWaveFlare * 1.25, 0, 1));
    }
    litFade *= regionAllowance * wakeMask * extMask * masterFade;

    if (litFade <= 0.012) continue;

    // 径向 + 角度色彩映射（局部有机高能波簇向樱粉/暖珍珠色跃迁，复刻实录 Demo v1_07 的梦幻色彩层次！）
    const normGrad = clamp((c.dist - 3.6) / 10.5, 0, 1);
    const colorGradPos = clamp(
      normGrad * 0.65 + dirLobeA * 0.35 + Math.sin(c.angle * 2.0) * 0.10,
      0,
      1
    );
    let baseRgb = lerpRgb(primary, secondary, colorGradPos);
    const activeLevel = clamp(
      (Math.max(energy * 0.94, afterglow * 0.72) + waveSurge * 0.22) * stageLuminance,
      0,
      1
    );
    if (activeLevel > 0.50) {
      baseRgb = lerpRgb(baseRgb, accent, clamp((activeLevel - 0.50) / 0.50, 0, 1) * 0.72);
    }
    if (wakeWaveFlare > 0.28) {
      baseRgb = lerpRgb(baseRgb, [255, 240, 246], clamp(wakeWaveFlare * 0.75, 0, 0.75));
    }

    activeTiles.push({
      x,
      y,
      baseRgb,
      activeLevel,
      energy: clamp(energy, 0, 1),
      afterglow: clamp(afterglow, 0, 1),
      litFade,
      waveSurge,
      wakeWaveFlare,
    });
  }
  ctx.restore();

  // 4b. Pass 1: 预烘焙加色霓虹辉光层（4K 极速零 shadowBlur，赋予活跃波簇真实宝石透光晕染！）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < activeTiles.length; i++) {
    const tItem = activeTiles[i];
    const glowDrive = tItem.activeLevel * tItem.litFade;
    if (glowDrive < 0.26) continue;
    const glowHex = quantHexForAtlas(tItem.baseRgb);
    const glowAlpha = clamp((glowDrive - 0.22) * 0.34 * stageLuminance, 0, 0.28);
    stampGlow(ctx, tItem.x, tItem.y, rCell * (1.75 + glowDrive * 0.65), glowHex, glowAlpha, true);
  }
  ctx.restore();

  // 4c. Pass 2: 极简高对比呼吸六边形色块 + 内斜角高光微丝 + 衰减余晖外框（1:1 复刻 Demo 'flat' 质感！）
  ctx.save();
  for (let i = 0; i < activeTiles.length; i++) {
    const item = activeTiles[i];
    const { x, y, baseRgb, activeLevel, energy, afterglow, litFade, waveSurge, wakeWaveFlare } = item;

    // 活跃格暗底外边框染色
    traceFlatHex(ctx, x, y, rCell);
    ctx.strokeStyle = rgbStr(baseRgb, Math.max(0.08, (0.14 + afterglow * 0.36) * litFade));
    ctx.lineWidth = 0.88;
    ctx.stroke();

    // 弹性呼吸缩放（始终 <= rCell，熄灭时优雅收缩淡出）
    const breathScale = (0.58 + Math.pow(activeLevel, 0.78) * 0.42) * (0.82 + 0.18 * litFade);
    const tileR = rCell * breathScale;

    let tileRgb = baseRgb;
    if (activeLevel > 0.66) {
      tileRgb = lerpRgb(baseRgb, [255, 252, 255], ((activeLevel - 0.66) / 0.34) * 0.32);
    }
    const fillAlpha = litFade * (0.14 + Math.pow(activeLevel, 0.98) * 0.78);

    traceFlatHex(ctx, x, y, tileR);
    ctx.fillStyle = rgbStr(tileRgb, fillAlpha);
    ctx.fill();

    // 高能峰值内斜角高光细丝
    if (activeLevel * litFade > 0.46) {
      traceFlatHex(ctx, x, y, tileR * 0.85);
      ctx.strokeStyle = `rgba(255, 255, 255, ${((activeLevel * litFade - 0.46) * 0.46).toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // 清晰的衰减节拍余晖外框（当余晖高于瞬时能量或波纹扫过时显现）
    if ((afterglow > energy + 0.05 && afterglow * litFade > 0.16) || waveSurge > 0.24 || wakeWaveFlare > 0.20) {
      traceFlatHex(ctx, x, y, rCell);
      const frameA = Math.max(
        (afterglow - energy * 0.55) * 0.70,
        waveSurge * 0.62,
        wakeWaveFlare * 0.78
      );
      ctx.strokeStyle = rgbStr(accent, clamp(frameA * litFade, 0, 0.78));
      ctx.lineWidth = 1.18;
      ctx.stroke();
    }
  }
  ctx.restore();

  // 5. 确定性 56 颗平面几何星尘微粒（沿 60° 六角方向与径向轻盈飘散，对标 Demo FlatParticle）
  const motes = getMoteSeeds();
  const moteVis = smoothstep(177.90, 179.40, t) * (1 - smootherstep(205.50, 208.50, t)) * masterFade;
  if (moteVis > 0.01) {
    ctx.save();
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const life = ((tActive * m.speed + m.seedPhase) % 1 + 1) % 1;
      const startR = discBaseR * 1.25;
      const travel = easeOutCubic(life) * m.maxTravel * lerp(1.0, 0.74, edShift);
      const mx = hubX + Math.cos(m.spawnAngle) * startR + Math.cos(m.moveAngle) * travel;
      const my = hubY + Math.sin(m.spawnAngle) * startR + Math.sin(m.moveAngle) * travel;

      if (edShift > 0.20 && mx > w * 0.475) continue;

      const fade = Math.sin(life * Math.PI);
      const col = m.colorSlot === 0 ? primary : m.colorSlot === 1 ? secondary : accent;
      const a = fade * m.baseAlpha * (0.72 + centerWave.rms * 0.55) * moteVis * stageLuminance;
      if (a <= 0.008) continue;

      ctx.fillStyle = rgbStr(col, a);
      ctx.strokeStyle = rgbStr(col, a);
      if (m.kind === 'dot') {
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, TAU);
        ctx.fill();
      } else if (m.kind === 'hex') {
        traceFlatHex(ctx, mx, my, m.size);
        ctx.lineWidth = 1.0;
        ctx.stroke();
      } else {
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        const dashLen = 5 + centerWave.rms * 7;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - Math.cos(m.moveAngle) * dashLen, my - Math.sin(m.moveAngle) * dashLen);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 6. 中心圆盘与 Demo 1:1 粒子环皮肤
  const discIn = smootherstep(177.58, 178.68, t);
  const discOut = 1 - smootherstep(207.80, 209.60, t);
  const discAlpha = discIn * discOut * masterFade;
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
    tActive,
    audioFeatures,
    beat,
    palette,
    discAlpha,
    motionGain,
    edShift,
    avatarImg,
  });

  // 7. `177.50s` CRT 熄屏中心白点无缝接力与首圈暖光星芒（177.50s – 178.35s）
  if (t < 178.45) {
    const dotFade = 1 - smootherstep(177.50, 178.28, t);
    const waveBurst =
      smoothstep(177.50, 177.62, t) * (1 - smootherstep(177.68, 178.38, t));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (dotFade > 0.005) {
      const tintMix = clamp((t - 177.50) / 0.45, 0, 1);
      const dotHex = quantHexForAtlas(lerpRgb([140, 238, 255], primary, tintMix));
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
