/**
 * Act VII–VIII (`177.50s – 211.91s`) 心形蜂窝矩阵与电影落幕式片尾（ED）确定性渲染引擎（V9.3 — 用户定制心形 + Demo AGC 1:1 复刻版）
 *
 * 与原版 Demo (`assets/demo/src/types/visualizer.ts` / `presets.ts` / `hexMatrix.ts` / `audioEngine.ts` / `HoneycombCanvas.tsx`) 100% 参数与物理同构：
 *   - 阶段一（Love Bridge, `177.50s – 192.21s`）：用户手绘 124 格对称自定义心形遮罩 + 极简呼吸色块(`flat`) + 粒子封面边框(`particleRing`) + 封面色相呼吸(`coverDrift`) + `gridGap 2.0` / `sensitivity 0.90` / `radialDecay 1.25` / `ignitionThreshold 0.22` / `coverSpinSpeed 0.6`；心形边缘由音频扩散波峰“推”出来而非死板常亮。
 *   - 阶段二（Cinema ED, `192.21s – 211.91s`）：C² 丝滑左移至 `0.27w` 并切入全矩阵收缩呼吸场（`sensitivity 1.10` / `radialDecay 2.05` / `ignitionThreshold 0.32`），右侧淡入电影落幕名单 + `gemini_fullbody` 星尘全息 -> `205.40s` `EXECUTION.` 暖金 ECG 双跳归平与外→内逐圈熄灭。
 *   - 100% Pure Function f(t, beat, audioFeatures)：内置不可变 WeakMap 缓存的 1:1 Demo 因果滑窗 AGC 引擎，零 Math.random()、零跨帧可变状态、4K 极速无 shadowBlur。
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
import { stampGlow } from '../opticalDarkroom.js';
import { drawExtractedCloudHologram } from '../motifs/pointCloudRenderer.js';

// =================================================================================================
// 1. 原版 DEMO 1:1 对齐参数预设区（已按用户手调参考图与滑块参数精确锁定！）
// =================================================================================================
export const SPIN_AVATAR_DISC = true; // 封面旋转模式（精确整数圈旋转 + 黑胶唱盘式惯性缓停，206.20s 停稳时严格归 0.00° 摆正）
const DISC_BRAKE_START_T = 205.15;
const DISC_BRAKE_DUR = 0.72;
const DISC_SPIN_BRAKE_START_T = 202.80; // 提前开始黑胶惯性缓停（C² 平滑减速度）
const DISC_SPIN_BRAKE_DUR = 3.40;       // 3.40s 优雅滑行停稳于 206.20s（绝不生硬定住）
const DISC_SPIN_ACTIVE_END_T = DISC_SPIN_BRAKE_START_T + DISC_SPIN_BRAKE_DUR * 0.5; // 204.50s
const DISC_EXACT_REVOLUTIONS = 1; // 全程完整旋转 1 整圈（~0.233 rad/s），缓停归零精确 0.00° 摆正

/**
 * 用户在 Demo 编辑器中手绘的 124 格左右 100% 镜像对称心形区域（Flat-Top 轴坐标 `q,r`）
 * 精确提取自用户上传参考图（q ∈ [-7..+7]，底部尖端 (0,5)，中心凹谷 (0,-4)，左右叶顶 (-4,-3) & (4,-7)）
 */
const USER_CUSTOM_HEART_MASK_KEYS = (() => {
  const cols = {
    '-7': [0, 1, 2, 3, 4, 5],
    '-6': [-1, 0, 1, 2, 3, 4, 5],
    '-5': [-2, -1, 0, 1, 2, 3, 4, 5],
    '-4': [-3, -2, -1, 0, 1, 2, 3, 4, 5],
    '-3': [-3, -2, -1, 0, 1, 2, 3, 4, 5],
    '-2': [-3, -2, -1, 0, 1, 2, 3, 4, 5],
    '-1': [-3, -2, -1, 0, 1, 2, 3, 4, 5],
    '0': [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5],
    '1': [-4, -3, -2, -1, 0, 1, 2, 3, 4],
    '2': [-5, -4, -3, -2, -1, 0, 1, 2, 3],
    '3': [-6, -5, -4, -3, -2, -1, 0, 1, 2],
    '4': [-7, -6, -5, -4, -3, -2, -1, 0, 1],
    '5': [-7, -6, -5, -4, -3, -2, -1, 0],
    '6': [-7, -6, -5, -4, -3, -2, -1],
    '7': [-7, -6, -5, -4, -3, -2],
  };
  const keys = [];
  for (const [qStr, rs] of Object.entries(cols)) {
    for (let i = 0; i < rs.length; i++) keys.push(`${qStr},${rs[i]}`);
  }
  return keys;
})();

export const DEMO_STAGE_PRESETS = {
  /** 阶段一：Love Bridge（177.50s – 192.21s）— 音频波峰“推”出心形边缘 */
  stage1: {
    maskPreset: 'custom',            // 使用用户手绘 124 格自定义心形限制区域
    customMaskKeys: USER_CUSTOM_HEART_MASK_KEYS,
    effectMode: 'flat',              // 极简呼吸色块模式
    coverBorderStyle: 'particleRing', // 粒子封面边框
    themeId: 'cover',                // 封面主色提取
    autoColorMode: 'coverDrift',     // 封面色相呼吸
    colorCycleSpeed: 0.8,            // 0.2 - 2.5
    colorPhaseOffset: 0.0,           // 严格对齐 Demo 起始相位 0.0（沉静星海冰蓝/靛紫自然缓慢呼吸，避免偏色闪暖黄）
    hexScale: 1.0,                   // 底层蜂窝缩放（Demo 默认 1.0）
    coverScale: 1.0,                 // 顶层封面缩放（Demo 默认 1.0）
    coverOffsetX: 0.0,               // 居中 0.50w
    coverOffsetY: -0.025,            // 微抬 2.5% 避让底部单行歌词且保持心形视觉居中
    radialDecay: 1.25,               // 远距离衰减 1.25（波峰推出心形边缘，间歇自然回落）
    ignitionThreshold: 0.22,         // 熄灭 / 激活阈值 22%
    gridGap: 2.0,                    // 统一网格间距 2.0 px
    sensitivity: 0.90,               // 自动增益灵敏度 0.90x
    dynamicContrast: 1.9,            // 动态反差 1.9（与 Demo 面板一致）
    particleDensity: 0.7,            // 几何星尘密度
    coverSpinSpeed: 0.6,             // 封面转速 0.6x
    borderOpacity: 0.06,             // 矩阵边框透明度 6%
    glowIntensity: 0.45,             // 平面柔光强度 45%
  },

  /** 阶段二：左侧收缩蜂窝 + 右侧电影落幕 ED（192.21s – 211.91s） */
  stage2: {
    maskPreset: 'full',              // 全矩阵 + 强径向衰减自然收缩在封面盘周围有机呼吸
    customMaskKeys: null,
    effectMode: 'flat',              // 极简呼吸色块模式
    coverBorderStyle: 'particleRing', // 粒子封面边框
    themeId: 'cover',
    autoColorMode: 'coverDrift',     // 延续封面色相呼吸（无跳变）
    colorCycleSpeed: 0.8,
    colorPhaseOffset: 0.0,
    hexScale: 1.0,
    coverScale: 1.0,
    coverOffsetX: -0.23,             // 0.50 - 0.23 = 0.27w（左侧黄金构图锚点）
    coverOffsetY: 0.0,               // 0.50h
    radialDecay: 2.05,               // 远距离衰减 / 扩散范围 2.05（自然紧缩在圆盘周围 3–5 圈）
    ignitionThreshold: 0.32,         // 熄灭 / 激活阈值 32%
    gridGap: 2.0,                    // 统一网格间距 2.0 px
    sensitivity: 1.10,               // 自动增益灵敏度 1.10x
    dynamicContrast: 1.9,            // 动态反差 1.9
    particleDensity: 0.7,
    coverSpinSpeed: 0.6,             // 封面转速 0.6x
    borderOpacity: 0.06,             // 矩阵边框透明度 6%
    glowIntensity: 0.45,             // 平面柔光强度 45%
    rightGuardStartFrac: 0.45,       // 安全柔边隔离（实际上 radialDecay 2.05 已自然停在 0.41w 内）
    rightGuardEndFrac: 0.498,
  },
};

const CREDITS_BLOCKS = [
  { type: 'title', text: 'world.execute(me);', sub: 'GENERATIVE AUDIO-VISUAL MV' },
  { type: 'role', label: 'MUSIC', value: 'Mili — Miracle Milk' },
  { type: 'role', label: 'DIRECTION / CREATOR', value: 'aoang' },
  { type: 'role', label: 'AI ENGINEERING', value: 'Gemini 4 Neon' },
  { type: 'role', label: 'IMAGE GENERATION', value: 'Nano Banana 3.0 · GPT Image 2.6' },
  { type: 'role', label: 'TECH STACK', value: 'Deterministic Canvas2D · WebGL2 · 60fps' },
  { type: 'role', label: 'SPECIAL THANKS', value: 'Mili & Every Listener' },
  { type: 'spacer', height: 96 },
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
const HUB_POINTY_APOTHEM_UNITS = 3.5;
const FLAT_HEX_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i);
const FLAT_HEX_COS = FLAT_HEX_ANGLES.map((a) => Math.cos(a));
const FLAT_HEX_SIN = FLAT_HEX_ANGLES.map((a) => Math.sin(a));
const POINTY_HEX_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i + Math.PI / 6);
const POINTY_HEX_COS = POINTY_HEX_ANGLES.map((a) => Math.cos(a));
const POINTY_HEX_SIN = POINTY_HEX_ANGLES.map((a) => Math.sin(a));

// === 1:1 移植自 assets/demo/src/data/presets.ts 的静态主题与流光色板 ===
const STATIC_NEON_THEMES = {
  cyber: {
    glowRgb: [34, 211, 238],
    secondaryRgb: [129, 140, 248],
    accentRgb: [244, 114, 182],
    bgRgb: [7, 10, 18],
    hubRgb: [13, 18, 32],
  },
  solar: {
    glowRgb: [251, 191, 36],
    secondaryRgb: [251, 146, 60],
    accentRgb: [251, 113, 133],
    bgRgb: [11, 9, 11],
    hubRgb: [21, 17, 20],
  },
  aurora: {
    glowRgb: [52, 211, 153],
    secondaryRgb: [56, 189, 248],
    accentRgb: [96, 165, 250],
    bgRgb: [6, 11, 15],
    hubRgb: [12, 21, 29],
  },
  crimson: {
    glowRgb: [251, 113, 133],
    secondaryRgb: [192, 132, 252],
    accentRgb: [244, 63, 94],
    bgRgb: [10, 7, 14],
    hubRgb: [20, 14, 28],
  },
  mono: {
    glowRgb: [241, 245, 249],
    secondaryRgb: [148, 163, 184],
    accentRgb: [56, 189, 248],
    bgRgb: [9, 11, 16],
    hubRgb: [17, 21, 31],
  },
};

const AUTO_COLOR_STOPS = {
  prism: [
    { glowRgb: [34, 211, 238], secondaryRgb: [129, 140, 248], accentRgb: [244, 114, 182], bgRgb: [7, 10, 18], hubRgb: [13, 18, 32] },
    { glowRgb: [251, 113, 133], secondaryRgb: [192, 132, 252], accentRgb: [244, 63, 94], bgRgb: [11, 7, 14], hubRgb: [20, 14, 28] },
    { glowRgb: [251, 191, 36], secondaryRgb: [251, 146, 60], accentRgb: [251, 113, 133], bgRgb: [12, 9, 11], hubRgb: [22, 17, 20] },
    { glowRgb: [52, 211, 153], secondaryRgb: [56, 189, 248], accentRgb: [129, 140, 248], bgRgb: [6, 11, 15], hubRgb: [12, 21, 29] },
  ],
  twilight: [
    { glowRgb: [56, 189, 248], secondaryRgb: [99, 102, 241], accentRgb: [34, 211, 238], bgRgb: [6, 10, 18], hubRgb: [12, 18, 32] },
    { glowRgb: [45, 212, 191], secondaryRgb: [52, 211, 153], accentRgb: [103, 232, 249], bgRgb: [6, 12, 14], hubRgb: [11, 22, 26] },
    { glowRgb: [167, 139, 250], secondaryRgb: [129, 140, 248], accentRgb: [232, 121, 249], bgRgb: [10, 8, 18], hubRgb: [18, 15, 32] },
    { glowRgb: [244, 114, 182], secondaryRgb: [192, 132, 252], accentRgb: [251, 146, 60], bgRgb: [13, 8, 14], hubRgb: [24, 14, 26] },
  ],
  ember: [
    { glowRgb: [251, 191, 36], secondaryRgb: [249, 115, 22], accentRgb: [253, 224, 71], bgRgb: [13, 9, 8], hubRgb: [24, 17, 14] },
    { glowRgb: [251, 113, 133], secondaryRgb: [244, 63, 94], accentRgb: [251, 146, 60], bgRgb: [13, 8, 10], hubRgb: [24, 14, 18] },
    { glowRgb: [232, 121, 249], secondaryRgb: [192, 132, 252], accentRgb: [251, 113, 133], bgRgb: [12, 7, 15], hubRgb: [22, 13, 28] },
    { glowRgb: [253, 186, 116], secondaryRgb: [251, 113, 133], accentRgb: [251, 191, 36], bgRgb: [12, 9, 10], hubRgb: [22, 16, 18] },
  ],
};

let HEX_CELLS = null;
let MOTES_SEEDS = null;
let COSMOS_DEPTH_STARS = null;
let STAR_CORE_BURST_SEEDS = null;
let CREDITS_OFFSCREEN = null;
const COVER_THEME_CACHE = new WeakMap();
const AGC_TRACK_CACHE = new WeakMap();
const MASK_SET_CACHE = new Map();

// Stage 1 (177.50s - 192.18s) 左右留白“爱之公式 / 代码残影”精确对齐 src/timeline/script.js 4 句歌词
const LOVE_FORMULA_CUES = [
  {
    start: 177.78, // 紧接星核绽放与星环展开后轻柔滑入，避免与 177.50s 爆发瞬帧抢戏
    end: 181.18,
    sub: 'HEART_MATRIX // WARM_CORAL',
    leftYFrac: 0.41,
    rightYFrac: 0.54,
    leftLines: ['// emotion.converged = true', 'study(LOVE);'],
    rightLines: ['heart.capacity = ∞', 'sync_rate: 99.98%'],
    rightPreserveIndent: false,
  },
  {
    start: 181.20,
    end: 184.88,
    sub: 'HEART_MATRIX // HARMONIC_SYNC',
    leftYFrac: 0.52,
    rightYFrac: 0.44,
    leftLines: ['query("LOVE") => 1', 'assert(answer != null)'],
    rightLines: ['∀x ∈ memory,', 'f(x) = you'],
    rightPreserveIndent: false,
  },
  {
    start: 184.90,
    end: 188.58,
    sub: 'HEART_MATRIX // IMPLICIT_EQ',
    leftYFrac: 0.43,
    rightYFrac: 0.56,
    leftLines: ['(x² + y² - 1)³ - x²y³ = 0', '// implicit_heart_curve'],
    rightLines: ['lim(t → ∞)', 'dist(me, you) = 0'],
    rightPreserveIndent: false,
  },
  {
    start: 188.60,
    end: 192.18,
    sub: 'HEART_MATRIX // TWILIGHT_LOCK',
    leftYFrac: 0.50,
    rightYFrac: 0.46,
    leftLines: ['if (you.isFree) {', '  lock(this.heart);'],
    rightLines: ['  while (alive)', '    hold(LOVE); }'],
    rightPreserveIndent: true,
  },
];

// Stage 1 (177.50s - 192.18s) 纯英文音乐播放器双行滚动歌词（精确对齐 src/timeline/script.js）
const LOVE_BRIDGE_LYRICS = [
  { start: 177.50, end: 181.18, text: "I've studied how to properly LOVE" },
  { start: 181.20, end: 184.88, text: 'Question me, I can answer all LOVE' },
  { start: 184.90, end: 188.58, text: 'I know the algebraic expression of LOVE' },
  { start: 188.60, end: 192.18, text: 'Though you are free, I am trapped in LOVE' },
];

// Stage 1 后三句句首重音触发轻量星尘散射的时间点（与歌词上推、色温流转同步）
const LYRIC_STARDUST_PULSE_TIMES = [181.20, 184.90, 188.60];

// Stage 1 四句情绪色温锚点（WARM_CORAL -> HARMONIC_SYNC -> IMPLICIT_EQ -> TWILIGHT_LOCK）
const LOVE_PHASE_PALETTES = [
  { warm: [242, 132, 174], cool: [142, 138, 244], peak: [255, 224, 238] }, // 177.50s WARM_CORAL
  { warm: [216, 146, 250], cool: [108, 172, 248], peak: [255, 232, 198] }, // 181.20s HARMONIC_SYNC
  { warm: [156, 136, 252], cool: [72, 212, 244], peak: [228, 248, 255] },  // 184.90s IMPLICIT_EQ
  { warm: [224, 108, 198], cool: [84, 114, 224], peak: [246, 196, 248] },  // 188.60s TWILIGHT_LOCK
];

// 预分配边框皮肤缓冲（零每帧 GC）
const RING_DOTS = 108;
const EQ_BARS = 96;
const WAVE_PTS = 72;
const RING_RAW = new Float32Array(RING_DOTS);
const RING_TMP_A = new Float32Array(RING_DOTS);
const RING_TMP_B = new Float32Array(RING_DOTS);
const RING_CURVE_X = new Float32Array(RING_DOTS);
const RING_CURVE_Y = new Float32Array(RING_DOTS);
const EQ_RAW = new Float32Array(EQ_BARS);
const EQ_TMP = new Float32Array(EQ_BARS);
const WAVE_RAW = new Float32Array(WAVE_PTS);
const WAVE_TMP_A = new Float32Array(WAVE_PTS);
const WAVE_TMP_B = new Float32Array(WAVE_PTS);
const WAVE_XS = new Float32Array(WAVE_PTS);
const WAVE_YS = new Float32Array(WAVE_PTS);

const WATER_BOKEH = Array.from({ length: 9 }, (_, i) => ({
  baseAngle: (i / 9) * TAU + (i % 2) * 0.38,
  orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.06 + (i % 4) * 0.025),
  distMul: 1.2 + (i % 4) * 0.14,
  sizeMul: 0.03 + (i % 3) * 0.016,
  phase: i * 1.61,
  colorIdx: i % 3,
}));

function smootherstep(edge0, edge1, x) {
  const u = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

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

function quantHexForAtlas(rgb) {
  const q = (v) => {
    const snapped = Math.round(clamp(v, 0, 255) / 32) * 32;
    return clamp(snapped, 0, 255).toString(16).padStart(2, '0');
  };
  return `#${q(rgb[0])}${q(rgb[1])}${q(rgb[2])}`.toUpperCase();
}

function rotateRgbHue([r, g, b], deg) {
  const rad = (deg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const k = 1 / 3;
  const sq = Math.sqrt(k);
  const m00 = cosA + (1 - cosA) * k;
  const m01 = k * (1 - cosA) - sq * sinA;
  const m02 = k * (1 - cosA) + sq * sinA;
  const m10 = k * (1 - cosA) + sq * sinA;
  const m11 = cosA + k * (1 - cosA);
  const m12 = k * (1 - cosA) - sq * sinA;
  const m20 = k * (1 - cosA) - sq * sinA;
  const m21 = k * (1 - cosA) + sq * sinA;
  const m22 = cosA + k * (1 - cosA);
  return [
    clamp(Math.round(r * m00 + g * m01 + b * m02), 0, 255),
    clamp(Math.round(r * m10 + g * m11 + b * m12), 0, 255),
    clamp(Math.round(r * m20 + g * m21 + b * m22), 0, 255),
  ];
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function hueDistance(h1, h2) {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * 1:1 复刻 assets/demo/src/utils/colorExtract.ts 的同步确定性封面色板提取器（仅对已解码原图执行一次并缓存）
 */
function extractCoverThemeSync(img) {
  if (!img || img.naturalWidth <= 0) return STATIC_NEON_THEMES.crimson;
  if (COVER_THEME_CACHE.has(img)) return COVER_THEME_CACHE.get(img);

  try {
    const size = 48;
    const c =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(size, size)
        : document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, size, size);
    const { data } = g.getImageData(0, 0, size, size);

    const bucketCount = 18;
    const buckets = Array.from({ length: bucketCount }, () => ({
      weight: 0,
      hSin: 0,
      hCos: 0,
      sSum: 0,
      lSum: 0,
    }));

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 180) continue;
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (l < 0.14 || l > 0.9 || s < 0.16) continue;
      const vibrancy = s * s * (1 - Math.abs(l - 0.56) * 1.4);
      if (vibrancy <= 0.02) continue;
      const idx = Math.floor((h / 360) * bucketCount) % bucketCount;
      const rad = (h * Math.PI) / 180;
      buckets[idx].weight += vibrancy;
      buckets[idx].hSin += Math.sin(rad) * vibrancy;
      buckets[idx].hCos += Math.cos(rad) * vibrancy;
      buckets[idx].sSum += s * vibrancy;
      buckets[idx].lSum += l * vibrancy;
    }

    const ranked = buckets
      .filter((b) => b.weight > 0.25)
      .sort((a, b) => b.weight - a.weight)
      .map((b) => ({
        h: ((Math.atan2(b.hSin, b.hCos) * 180) / Math.PI + 360) % 360,
        s: Math.min(0.88, Math.max(0.58, b.sSum / b.weight)),
        l: Math.min(0.68, Math.max(0.54, b.lSum / b.weight)),
        weight: b.weight,
      }));

    if (ranked.length === 0) {
      COVER_THEME_CACHE.set(img, STATIC_NEON_THEMES.crimson);
      return STATIC_NEON_THEMES.crimson;
    }

    const primaryHsl = ranked[0];
    const distinctSecond = ranked.find((x) => hueDistance(x.h, primaryHsl.h) >= 42);
    const secondaryHsl = distinctSecond ?? {
      h: (primaryHsl.h + 52) % 360,
      s: Math.max(0.55, primaryHsl.s - 0.06),
      l: Math.min(0.7, primaryHsl.l + 0.04),
    };
    const distinctThird = ranked.find(
      (x) => hueDistance(x.h, primaryHsl.h) >= 75 && hueDistance(x.h, secondaryHsl.h) >= 40
    );
    const accentHsl = distinctThird ?? {
      h: (primaryHsl.h + 150) % 360,
      s: Math.min(0.92, primaryHsl.s + 0.06),
      l: 0.7,
    };

    const extracted = {
      glowRgb: hslToRgb(primaryHsl.h, primaryHsl.s, primaryHsl.l),
      secondaryRgb: hslToRgb(secondaryHsl.h, secondaryHsl.s, secondaryHsl.l),
      accentRgb: hslToRgb(accentHsl.h, accentHsl.s, accentHsl.l),
      bgRgb: hslToRgb(primaryHsl.h, 0.24, 0.045),
      hubRgb: hslToRgb(primaryHsl.h, 0.22, 0.085),
    };
    COVER_THEME_CACHE.set(img, extracted);
    return extracted;
  } catch {
    return STATIC_NEON_THEMES.crimson;
  }
}

/**
 * 1:1 复刻 assets/demo/src/data/presets.ts -> resolveMorphedTheme
 */
function resolveDemoTheme(presetCfg, coverTheme, tActive) {
  const baseTheme =
    presetCfg.themeId === 'cover'
      ? coverTheme
      : STATIC_NEON_THEMES[presetCfg.themeId] || STATIC_NEON_THEMES.cyber;
  const mode = presetCfg.autoColorMode || 'off';
  if (mode === 'off') {
    return baseTheme;
  }

  const phase =
    (tActive - SCENE_START_T) * 0.14 * (presetCfg.colorCycleSpeed ?? 0.8) +
    (presetCfg.colorPhaseOffset ?? 0);

  if (mode === 'coverDrift') {
    const shiftDeg = Math.sin(phase * 0.9) * 58 + Math.sin(phase * 0.42) * 24;
    return {
      glowRgb: rotateRgbHue(coverTheme.glowRgb, shiftDeg),
      secondaryRgb: rotateRgbHue(coverTheme.secondaryRgb, shiftDeg * 1.15),
      accentRgb: rotateRgbHue(coverTheme.accentRgb, shiftDeg * 0.85),
      bgRgb: rotateRgbHue(coverTheme.bgRgb, shiftDeg),
      hubRgb: rotateRgbHue(coverTheme.hubRgb, shiftDeg),
    };
  }

  const stops = AUTO_COLOR_STOPS[mode];
  if (!stops || stops.length < 2) return baseTheme;

  const total = stops.length;
  const wrapped = ((phase % total) + total) % total;
  const idxA = Math.floor(wrapped) % total;
  const idxB = (idxA + 1) % total;
  const rawT = wrapped - Math.floor(wrapped);
  const st = rawT * rawT * (3 - 2 * rawT);
  const a = stops[idxA];
  const b = stops[idxB];

  return {
    glowRgb: lerpRgb(a.glowRgb, b.glowRgb, st),
    secondaryRgb: lerpRgb(a.secondaryRgb, b.secondaryRgb, st),
    accentRgb: lerpRgb(a.accentRgb, b.accentRgb, st),
    bgRgb: lerpRgb(a.bgRgb, b.bgRgb, st),
    hubRgb: lerpRgb(a.hubRgb, b.hubRgb, st),
  };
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

// === 1:1 复刻 assets/demo/src/utils/hexMatrix.ts 的 8 种区域几何遮罩 ===
function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildStarPolygon(points, outerR, innerR, rotOffset) {
  const verts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotOffset + (i * Math.PI) / points;
    verts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return verts;
}

function buildTrianglePolygon(radius, rotOffset) {
  const verts = [];
  for (let i = 0; i < 3; i++) {
    const a = rotOffset + (i * TAU) / 3;
    verts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return verts;
}

const STAR_5_POLY = buildStarPolygon(5, 16.0, 6.9, -Math.PI / 2);
const TRI_UP = buildTrianglePolygon(15.4, -Math.PI / 2);
const TRI_DOWN = buildTrianglePolygon(15.4, Math.PI / 2);

function isCellInMaskPreset(c, presetId, customSet) {
  const { nx, ny, ring, key } = c;
  switch (presetId) {
    case 'custom':
      return customSet ? customSet.has(key) : true;
    case 'star':
      return pointInPolygon(nx, ny + 0.45, STAR_5_POLY);
    case 'heart': {
      const x = nx / 12.2;
      const y = (-ny + 1.2) / 11.2;
      return Math.pow(x * x + y * y - 1, 3) - x * x * Math.pow(y, 3) <= 0.04;
    }
    case 'hexagram':
      return pointInPolygon(nx, ny, TRI_UP) || pointInPolygon(nx, ny, TRI_DOWN);
    case 'ring':
      return ring === 0 || ring === 1 || ring === 3 || ring === 4 || ring === 7 || ring === 8 || ring === 11;
    case 'butterfly': {
      const ax = Math.abs(nx);
      const upper = Math.hypot((ax - 9.8) / 9.2, (ny + 4.4) / 7.6) <= 1.0 && ax >= 2.2;
      const lower = Math.hypot((ax - 8.0) / 7.2, (ny - 5.6) / 6.0) <= 1.0 && ax >= 1.8;
      return upper || lower;
    }
    case 'diamond':
      return Math.abs(nx) / 21.0 + Math.abs(ny) / 14.5 <= 1.0;
    case 'wave':
      return Math.abs(ny) <= 4.6 + 3.8 * Math.cos(nx * 0.32);
    case 'full':
    default:
      return true;
  }
}

function getCustomMaskSet(keys) {
  if (!Array.isArray(keys) || keys.length === 0) return null;
  const sig = keys.length + ':' + keys[0] + ':' + keys[keys.length - 1];
  if (!MASK_SET_CACHE.has(sig)) {
    MASK_SET_CACHE.set(sig, new Set(keys));
  }
  return MASK_SET_CACHE.get(sig);
}

/**
 * 线性插值采样真实 FLAC 离线音频特征（100% 确定性）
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
 * 1:1 复刻 assets/demo/src/audio/audioEngine.ts 的因果滑窗 AGC（自动增益）+ 频谱通量 + 节拍脉冲预计算轨道
 * 按不可变 audioFeatures 对象 WeakMap 缓存一次（<2ms），与调用顺序/任意帧跳转完全无关，100% 确定性。
 */
function getDemoAgcTrack(audioFeatures) {
  const frames = audioFeatures?.frames;
  if (!frames || frames.length === 0) return null;
  if (AGC_TRACK_CACHE.has(audioFeatures)) return AGC_TRACK_CACHE.get(audioFeatures);

  const n = frames.length;
  const fps = Number.isFinite(audioFeatures.fps) && audioFeatures.fps > 0 ? audioFeatures.fps : 60;
  const agcBass = new Float32Array(n);
  const agcMid = new Float32Array(n);
  const agcHigh = new Float32Array(n);
  const fluxBass = new Float32Array(n);
  const fluxMid = new Float32Array(n);
  const fluxHigh = new Float32Array(n);
  const beatPulse = new Float32Array(n);
  const ripples = [];
  const dtFrame = 1 / fps;

  let avgB = 0, avgM = 0, avgH = 0;
  let peakB = 0.22, peakM = 0.22, peakH = 0.22;
  let prevB = 0, prevM = 0, prevH = 0;
  let rBassFluxAvg = 0.08;
  let bp = 0;
  let rippleCooldown = 0;

  for (let i = 0; i < n; i++) {
    const f = frames[i];
    const rb = f.bass || 0;
    const rm = f.mid || 0;
    const rh = f.high || 0;

    // 精确复刻 audioEngine.ts lines 508-522（滑窗均值 0.94/0.06，峰值追踪 0.992 下限 0.16）
    avgB = avgB * 0.94 + rb * 0.06;
    avgM = avgM * 0.94 + rm * 0.06;
    avgH = avgH * 0.94 + rh * 0.06;

    peakB = Math.max(rb, peakB * 0.992, 0.16);
    peakM = Math.max(rm, peakM * 0.992, 0.16);
    peakH = Math.max(rh, peakH * 0.992, 0.16);

    agcBass[i] = Math.min(1, rb / peakB);
    agcMid[i] = Math.min(1, rm / peakM);
    agcHigh[i] = Math.min(1, rh / peakH);

    const fb = Math.min(1, (Math.max(0, rb - avgB * 0.88) * 2.5 + Math.max(0, rb - prevB) * 3.1) / Math.max(0.13, peakB * 0.78));
    const fm = Math.min(1, (Math.max(0, rm - avgM * 0.88) * 2.5 + Math.max(0, rm - prevM) * 3.1) / Math.max(0.13, peakM * 0.78));
    const fh = Math.min(1, (Math.max(0, rh - avgH * 0.88) * 2.5 + Math.max(0, rh - prevH) * 3.1) / Math.max(0.13, peakH * 0.78));

    prevB = rb;
    prevM = rm;
    prevH = rh;

    fluxBass[i] = fb;
    fluxMid[i] = fm;
    fluxHigh[i] = fh;

    // 精确复刻 audioEngine.ts lines 565-570 自适应低频瞬态节拍检测
    rBassFluxAvg = rBassFluxAvg * 0.93 + fb * 0.07;
    if (fb > Math.max(0.18, rBassFluxAvg * 1.45)) {
      bp = Math.min(1, Math.max(bp, fb * 1.35));
    } else {
      bp *= 0.81;
    }
    beatPulse[i] = bp;

    // 1:1 复刻 HoneycombCanvas.tsx lines 499-508 真实鼓点触发涟漪（阈值 0.34 + 0.24s 冷却 + 线性匀速扩散）
    rippleCooldown = Math.max(0, rippleCooldown - dtFrame);
    if (bp > 0.34 && rippleCooldown <= 0) {
      ripples.push({
        t0: i * dtFrame,
        speed: 14.5 + agcBass[i] * 8.5,
        amp: Math.min(1, 0.38 + bp * 0.58),
      });
      rippleCooldown = 0.24;
    }
  }

  const track = { n, fps, agcBass, agcMid, agcHigh, fluxBass, fluxMid, fluxHigh, beatPulse, ripples };
  AGC_TRACK_CACHE.set(audioFeatures, track);
  return track;
}

/**
 * 1:1 复刻 Demo 的径向延迟音频波前查表（含 AGC + 非对称起音/释音包络 + -1.25/s 余晖拖尾，100% 确定性）
 */
function buildRadialWaveTable(audioFeatures, tActive, fallbackBeat, motionGain, sensitivity, dynamicContrast) {
  const SLOTS = 42;
  const table = new Array(SLOTS);
  const track = getDemoAgcTrack(audioFeatures);
  const sens = clamp(sensitivity, 0.4, 2.4);
  const dc = clamp(dynamicContrast, 1.0, 3.0);

  // Demo HoneycombCanvas.tsx line 567: delayFrames = round(effectiveEdgePx * invBaseUnit * 1.15) @ 60fps
  const SLOT_DT = 1.15 / 60.0;
  // 因果积分窗口：向前回溯 0.93s，按 1/30s (2帧) 步进精确复现起音/释音、-1.25/s 余晖以及 Demo 4.2/s 慢熄灭惯性！
  const WIN_STEPS = 28;
  const STEP_DT = 1 / 30.0;
  const bandAtk = 1 - Math.pow(0.14, STEP_DT * 60);
  const bandRel = 1 - Math.pow(0.72, STEP_DT * 60);
  const fluxAtk = 1 - Math.pow(0.10, STEP_DT * 60);
  const fluxRel = 1 - Math.pow(0.66, STEP_DT * 60);
  const eAtk = Math.min(1, STEP_DT * 28);
  const eRel = Math.min(1, STEP_DT * 8.8);
  const slowAtk = Math.min(1, STEP_DT * 18.0);
  const slowRel = Math.min(1, STEP_DT * 3.8); // 还原 Demo litFade 4.2/s 慢释音惯性，彻底消除边缘闪烁
  const agDecay = STEP_DT * 1.25;

  const shapeBand = (agcV, fluxV, tilt) => {
    const comb = (agcV * 0.34 + fluxV * 0.66) * sens * tilt;
    const gated = Math.max(0, (comb - 0.11) / 0.89);
    return Math.min(1, Math.pow(gated, dc));
  };

  for (let s = 0; s < SLOTS; s++) {
    const tSlot = tActive - s * SLOT_DT;

    if (!track) {
      const af = sampleAudioFrame(audioFeatures, tSlot, fallbackBeat);
      const bp = Math.exp(-(((Math.max(0, tSlot - 0.080) * 130) / 60) % 1) * 5.0);
      table[s] = {
        bass: clamp(af.bass * sens, 0, 1) * motionGain,
        mid: clamp(af.mid * sens, 0, 1) * motionGain,
        high: clamp(af.high * sens, 0, 1) * motionGain,
        rms: clamp(af.rms * sens, 0, 1) * motionGain,
        flux: clamp(bp * 0.5 * sens, 0, 1) * motionGain,
        fluxBass: clamp(bp * 0.6 * sens, 0, 1) * motionGain,
        fluxMid: clamp(af.mid * 0.4 * sens, 0, 1) * motionGain,
        fluxHigh: clamp(af.high * 0.4 * sens, 0, 1) * motionGain,
        afterglowB: clamp(af.bass * sens, 0, 1) * motionGain,
        afterglowM: clamp(af.mid * sens, 0, 1) * motionGain,
        afterglowH: clamp(af.high * sens, 0, 1) * motionGain,
        afterglow: clamp(af.rms * sens, 0, 1) * motionGain,
        slowB: clamp(af.bass * sens, 0, 1) * motionGain,
        slowM: clamp(af.mid * sens, 0, 1) * motionGain,
        slowH: clamp(af.high * sens, 0, 1) * motionGain,
        beatPulse: clamp(bp, 0, 1) * motionGain,
        beatSmooth: clamp(bp, 0, 1) * motionGain,
      };
      continue;
    }

    const maxIdx = track.n - 1;
    let bBand = 0, mBand = 0, hBand = 0;
    let bFlux = 0, mFlux = 0, hFlux = 0;
    let bEnv = 0, mEnv = 0, hEnv = 0;
    let bGlow = 0, mGlow = 0, hGlow = 0;
    let bSlow = 0, mSlow = 0, hSlow = 0;
    let beatSmooth = 0;
    let lastBeat = 0;

    for (let k = WIN_STEPS; k >= 0; k--) {
      const tk = tSlot - k * STEP_DT;
      const idx = clamp(Math.round(tk * track.fps), 0, maxIdx);

      const sb = shapeBand(track.agcBass[idx], track.fluxBass[idx], 0.96);
      const sm = shapeBand(track.agcMid[idx], track.fluxMid[idx], 1.04);
      const sh = shapeBand(track.agcHigh[idx], track.fluxHigh[idx], 1.12);

      bBand += (sb - bBand) * (sb > bBand ? bandAtk : bandRel);
      mBand += (sm - mBand) * (sm > mBand ? bandAtk : bandRel);
      hBand += (sh - hBand) * (sh > hBand ? bandAtk : bandRel);

      const fb = Math.min(1, Math.pow(track.fluxBass[idx] * sens, 1.35));
      const fm = Math.min(1, Math.pow(track.fluxMid[idx] * sens, 1.35));
      const fh = Math.min(1, Math.pow(track.fluxHigh[idx] * sens, 1.35));

      bFlux += (fb - bFlux) * (fb > bFlux ? fluxAtk : fluxRel);
      mFlux += (fm - mFlux) * (fm > mFlux ? fluxAtk : fluxRel);
      hFlux += (fh - hFlux) * (fh > hFlux ? fluxAtk : fluxRel);

      const tb = Math.min(1, bBand * 0.80 + bFlux * 0.30);
      const tm = Math.min(1, mBand * 0.80 + mFlux * 0.30);
      const th = Math.min(1, hBand * 0.80 + hFlux * 0.30);

      bEnv += (tb - bEnv) * (tb > bEnv ? eAtk : eRel);
      mEnv += (tm - mEnv) * (tm > mEnv ? eAtk : eRel);
      hEnv += (th - hEnv) * (th > hEnv ? eAtk : eRel);

      bGlow = tb > bGlow ? tb : Math.max(0, bGlow - agDecay);
      mGlow = tm > mGlow ? tm : Math.max(0, mGlow - agDecay);
      hGlow = th > hGlow ? th : Math.max(0, hGlow - agDecay);

      const pb = Math.max(bEnv, bGlow);
      const pm = Math.max(mEnv, mGlow);
      const ph = Math.max(hEnv, hGlow);
      bSlow += (pb - bSlow) * (pb > bSlow ? slowAtk : slowRel);
      mSlow += (pm - mSlow) * (pm > mSlow ? slowAtk : slowRel);
      hSlow += (ph - hSlow) * (ph > hSlow ? slowAtk : slowRel);

      const curBeat = track.beatPulse[idx];
      beatSmooth += (curBeat - beatSmooth) * (curBeat > beatSmooth ? slowAtk : slowRel);

      if (k === 0) lastBeat = curBeat;
    }

    const overall = bBand * 0.40 + mBand * 0.38 + hBand * 0.22;
    const avgFlux = bFlux * 0.40 + mFlux * 0.35 + hFlux * 0.25;
    const avgGlow = bGlow * 0.40 + mGlow * 0.38 + hGlow * 0.22;

    table[s] = {
      bass: clamp(bEnv, 0, 1.15) * motionGain,
      mid: clamp(mEnv, 0, 1.15) * motionGain,
      high: clamp(hEnv, 0, 1.15) * motionGain,
      rms: clamp(overall, 0, 1.0) * motionGain,
      flux: clamp(avgFlux, 0, 1.0) * motionGain,
      fluxBass: clamp(bFlux, 0, 1.0) * motionGain,
      fluxMid: clamp(mFlux, 0, 1.0) * motionGain,
      fluxHigh: clamp(hFlux, 0, 1.0) * motionGain,
      afterglowB: clamp(bGlow, 0, 1.15) * motionGain,
      afterglowM: clamp(mGlow, 0, 1.15) * motionGain,
      afterglowH: clamp(hGlow, 0, 1.15) * motionGain,
      afterglow: clamp(avgGlow, 0, 1.15) * motionGain,
      slowB: clamp(bSlow, 0, 1.15) * motionGain,
      slowM: clamp(mSlow, 0, 1.15) * motionGain,
      slowH: clamp(hSlow, 0, 1.15) * motionGain,
      beatPulse: clamp(lastBeat, 0, 1.0) * motionGain,
      beatSmooth: clamp(beatSmooth, 0, 1.0) * motionGain,
    };
  }
  return table;
}

/**
 * 预生成不可变 Flat-Top 六边形网格（完全沿用 hexMatrix.ts 坐标系与 64-bin 空间谐波映射）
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
      if (Math.abs(nx) > 46.0 || Math.abs(ny) > 24.0) continue;

      const ring = hexDistance(q, r, 0, 0);
      const dist = Math.hypot(nx, ny);
      const angle = Math.atan2(ny, nx);
      const rnd = hashGrid(q, r);
      const rnd2 = hashGrid(q * 3 + 17, r * 5 - 11);

      const normDist = clamp(dist / 26.0, 0, 1);
      const sectorNorm =
        Math.abs((((angle + Math.PI) % (Math.PI / 1.5)) / (Math.PI / 1.5)) - 0.5) * 2;
      const freqPos = clamp(normDist * 0.28 + sectorNorm * 0.32 + (rnd - 0.5) * 0.56, 0, 1);

      // 锐化单格频段选择性（模拟真实 64-bin FFT 邻格独立起伏，打破同心圆齐步走）
      const wBass = Math.pow(clamp(1.0 - freqPos * 1.65, 0.04, 1.0), 1.8);
      const wHigh = Math.pow(clamp((freqPos - 0.36) * 1.65, 0.04, 1.0), 1.8);
      const wMid = Math.pow(clamp(1.0 - Math.abs(freqPos - 0.48) * 1.95, 0.06, 1.0), 1.8);
      const wSum = wBass + wMid + wHigh;

      const clusterWave =
        0.5 +
        0.25 * Math.sin(nx * 0.42 + ny * 0.30) +
        0.25 * Math.cos(nx * 0.26 - ny * 0.48);

      cells.push({
        key: `${q},${r}`,
        q,
        r,
        nx,
        ny,
        dist,
        ring,
        angle,
        rnd,
        wBass: wBass / wSum,
        wMid: wMid / wSum,
        wHigh: wHigh / wSum,
        clusterWeight: 0.74 + clusterWave * 0.44,
        cellGain: 0.64 + rnd * 0.66,
        cellLag: Math.floor(rnd2 * 5),
        colorBias: rnd2,
        phaseOffset: rnd * TAU,
        triSeed: Math.floor(rnd * 6),
      });
    }
  }

  cells.sort((a, b) => a.ring - b.ring || a.angle - b.angle);
  HEX_CELLS = cells;
  return HEX_CELLS;
}

function getMoteSeeds() {
  if (MOTES_SEEDS) return MOTES_SEEDS;
  const list = new Array(96); // 支持 particleDensity 最高 1.5 -> 96 颗
  for (let i = 0; i < 96; i++) {
    const k = hash1D(i, 9103);
    const hexDir = Math.floor(hash1D(i, 9115) * 6) * (Math.PI / 3);
    list[i] = {
      spawnAngle: hash1D(i, 9109) * TAU,
      moveAngle: hexDir,
      speed: 0.055 + hash1D(i, 9133) * 0.085,
      seedPhase: hash1D(i, 9137),
      maxTravel: 210 + hash1D(i, 9151) * 320,
      size: k < 0.45 ? 1.3 + hash1D(i, 9157) * 1.4 : 2.2 + hash1D(i, 9157) * 2.0,
      kind: k < 0.45 ? 'dot' : k < 0.78 ? 'hex' : 'dash',
      colorSlot: i % 3,
      baseAlpha: 0.14 + hash1D(i, 9161) * 0.22,
    };
  }
  MOTES_SEEDS = list;
  return MOTES_SEEDS;
}

/**
 * 预生成 52 颗确定性星海景深粒子（36 远景微星 + 16 近景焦外光斑，严格避开中心心形区域）
 */
function getCosmosDepthStars() {
  if (COSMOS_DEPTH_STARS) return COSMOS_DEPTH_STARS;
  const farStars = new Array(36);
  for (let i = 0; i < 36; i++) {
    const tintPick = hash1D(i, 9311);
    farStars[i] = {
      xFrac: hash1D(i, 9319),
      yFrac: hash1D(i, 9323),
      r: 0.8 + hash1D(i, 9337) * 0.7, // 0.8 - 1.5px
      vx: 6.0 + hash1D(i, 9341) * 6.0, // 6 - 12 px/s 向右上漂移
      vy: -(3.2 + hash1D(i, 9343) * 4.2),
      twkSpeed: 0.65 + hash1D(i, 9349) * 1.15,
      twkPhase: hash1D(i, 9371) * TAU,
      baseAlpha: 0.22 + hash1D(i, 9377) * 0.26,
      rgb: tintPick < 0.52 ? [174, 214, 255] : tintPick < 0.86 ? [242, 247, 255] : [214, 194, 255],
    };
  }

  // 16 颗近景焦外光斑：左右各 8 颗，严格分布在左右留白区（避开 |x - 0.5w| < 0.22w）
  const nearBokeh = new Array(16);
  for (let i = 0; i < 16; i++) {
    const isLeft = i < 8;
    const laneU = hash1D(i, 9403);
    const xFrac = isLeft ? 0.035 + laneU * 0.225 : 0.740 + laneU * 0.225;
    const yFrac = 0.12 + hash1D(i, 9413) * 0.76;
    const isBlue = i % 2 === 0;
    nearBokeh[i] = {
      isLeft,
      xFrac,
      yFrac,
      r: 3.4 + hash1D(i, 9419) * 3.6, // 3 - 7px 焦外柔圆
      driftAmpX: 6.0 + hash1D(i, 9421) * 10.0,
      driftAmpY: 8.0 + hash1D(i, 9431) * 12.0,
      driftSpeed: 0.18 + hash1D(i, 9433) * 0.24,
      phase: hash1D(i, 9437) * TAU,
      baseAlpha: 0.052 + hash1D(i, 9439) * 0.048, // 0.05 - 0.10 严格克制且在 720p 压缩下清晰有纵深
      rgb: isBlue ? [116, 174, 255] : [206, 174, 255],
    };
  }

  COSMOS_DEPTH_STARS = { farStars, nearBokeh };
  return COSMOS_DEPTH_STARS;
}

/**
 * 预生成 36 颗 T3 星核绽放星尘碎点（177.50s 随星环冲击波散开融入背景景深）
 */
function getStarCoreBurstSeeds() {
  if (STAR_CORE_BURST_SEEDS) return STAR_CORE_BURST_SEEDS;
  const list = new Array(36);
  for (let i = 0; i < 36; i++) {
    const baseAng = (i / 36) * TAU + (hash1D(i, 9511) - 0.5) * 0.18;
    const colPick = hash1D(i, 9521);
    let rgb = [154, 218, 255]; // 冰蓝
    if (colPick > 0.84) rgb = [255, 118, 186]; // 承接品红左瞳微尘
    else if (colPick > 0.70) rgb = [255, 210, 128]; // 承接暖金右瞳微尘
    else if (colPick > 0.45) rgb = [214, 186, 255]; // 薰衣草紫
    else if (colPick > 0.25) rgb = [242, 248, 255]; // 纯白星芒
    list[i] = {
      angle: baseAng,
      swirlDelta: (hash1D(i, 9533) - 0.5) * 0.36,
      distFrac: 0.11 + hash1D(i, 9539) * 0.34, // 0.11w .. 0.45w
      size: 1.0 + hash1D(i, 9547) * 1.9,
      alpha: 0.42 + hash1D(i, 9551) * 0.46,
      rgb,
      delay: hash1D(i, 9587) * 0.08,
    };
  }
  STAR_CORE_BURST_SEEDS = list;
  return STAR_CORE_BURST_SEEDS;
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

function tracePointyHex(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx + POINTY_HEX_COS[0] * r, cy + POINTY_HEX_SIN[0] * r);
  ctx.lineTo(cx + POINTY_HEX_COS[1] * r, cy + POINTY_HEX_SIN[1] * r);
  ctx.lineTo(cx + POINTY_HEX_COS[2] * r, cy + POINTY_HEX_SIN[2] * r);
  ctx.lineTo(cx + POINTY_HEX_COS[3] * r, cy + POINTY_HEX_SIN[3] * r);
  ctx.lineTo(cx + POINTY_HEX_COS[4] * r, cy + POINTY_HEX_SIN[4] * r);
  ctx.lineTo(cx + POINTY_HEX_COS[5] * r, cy + POINTY_HEX_SIN[5] * r);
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
  drawTrackedTextAligned(ctx, text, cx, y, trackingPx, 'center');
}

function drawTrackedTextAligned(ctx, text, x, y, trackingPx = 0, align = 'center') {
  if (!trackingPx || Math.abs(trackingPx) < 0.1 || text.length <= 1) {
    const prevAlign = ctx.textAlign;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.textAlign = prevAlign;
    return;
  }
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  let totalW = 0;
  for (let i = 0; i < widths.length; i++) totalW += widths[i];
  totalW += trackingPx * (chars.length - 1);

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  let curX = align === 'left' ? x : align === 'right' ? x - totalW : x - totalW * 0.5;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], curX, y);
    curX += widths[i] + trackingPx;
  }
  ctx.textAlign = prevAlign;
}

/**
 * 模块 A：星海景深背景层（双极呼吸星云暗晕 + 52 颗双层景深漂移星尘 + 电影感边缘暗角）
 * 绘制层级：最底层哑光底色之上、蜂窝暗格线之下
 */
function drawCosmicDepthBackdrop(ctx, w, h, t, tActive, centerWave, edShift, masterFade) {
  const nebulaIn = smoothstep(177.52, 178.80, t);
  const finaleOut = 1 - smootherstep(207.20, 209.60, t);
  const vis = nebulaIn * finaleOut * masterFade;
  if (vis <= 0.004) return;

  // 后半段浪漫高潮期（184.90s – 192.18s）平滑上浮 +20% 氛围亮度
  const climaxLift = 1.0 + 0.20 * smoothstep(184.70, 185.65, t) * (1 - smootherstep(192.05, 193.20, t));
  const rmsBreath = lerp(0.078, 0.116, clamp(centerWave.rms, 0, 1)) * climaxLift; // 严格克制在 0.07 - 0.14

  // Stage 2 过渡（192.21s – 193.90s）：右侧星云与光斑衰减至 30% 以下，守护右侧落幕白字纯净对比度
  const leftStageMul = lerp(1.0, 0.58, edShift);
  const rightStageMul = lerp(1.0, 0.24, edShift);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 双极呼吸星云暗晕（左上深星海蓝 #1E3D7A + 右下暮光薰衣草紫 #46246E）
  const leftNebA = clamp(rmsBreath * leftStageMul * vis, 0, 0.145);
  if (leftNebA > 0.003) {
    const lx = w * 0.30;
    const ly = h * 0.42;
    const lr = w * 0.52;
    const gL = ctx.createRadialGradient(lx, ly, lr * 0.05, lx, ly, lr);
    gL.addColorStop(0.0, `rgba(30, 61, 122, ${leftNebA.toFixed(4)})`);
    gL.addColorStop(0.55, `rgba(30, 61, 122, ${(leftNebA * 0.42).toFixed(4)})`);
    gL.addColorStop(1.0, 'rgba(30, 61, 122, 0)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, w, h);
  }

  const rightNebA = clamp(rmsBreath * 1.06 * rightStageMul * vis, 0, 0.148);
  if (rightNebA > 0.003) {
    const rx = w * 0.72;
    const ry = h * 0.58;
    const rr = w * 0.48;
    const gR = ctx.createRadialGradient(rx, ry, rr * 0.05, rx, ry, rr);
    gR.addColorStop(0.0, `rgba(70, 36, 110, ${rightNebA.toFixed(4)})`);
    gR.addColorStop(0.55, `rgba(70, 36, 110, ${(rightNebA * 0.42).toFixed(4)})`);
    gR.addColorStop(1.0, 'rgba(70, 36, 110, 0)');
    ctx.fillStyle = gR;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. 双层景深漂移星尘（36 远景微星 + 16 近景焦外光斑）
  const { farStars, nearBokeh } = getCosmosDepthStars();
  const dtDrift = Math.max(0, tActive - SCENE_START_T);

  // 2a. 远景微星（36 颗，0.8–1.5px，冰蓝/纯白，向右上缓慢漂移 + 柔和慢闪烁）
  for (let i = 0; i < farStars.length; i++) {
    const st = farStars[i];
    const sx = ((st.xFrac * w + st.vx * dtDrift) % w + w) % w;
    const sy = ((st.yFrac * h + st.vy * dtDrift) % h + h) % h;
    const rightAtten = lerp(1.0, 0.24, smoothstep(w * 0.44, w * 0.54, sx) * edShift);
    const twk = 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(tActive * st.twkSpeed + st.twkPhase));
    const a = st.baseAlpha * twk * climaxLift * rightAtten * vis;
    if (a <= 0.008) continue;
    ctx.fillStyle = rgbStr(st.rgb, a);
    ctx.beginPath();
    ctx.arc(sx, sy, st.r, 0, TAU);
    ctx.fill();
  }

  // 2b. 近景焦外光斑（16 颗，3–7px，alpha 0.04–0.10，分布在左右留白区避开中心 |x - 0.5w| < 0.22w）
  for (let i = 0; i < nearBokeh.length; i++) {
    const bk = nearBokeh[i];
    const stageMul = bk.isLeft ? lerp(1.0, 0.48, edShift) : rightStageMul;
    const rawX = bk.xFrac * w + Math.sin(tActive * bk.driftSpeed + bk.phase) * bk.driftAmpX;
    // 严格保护中心心形区 |x - 0.5w| >= 0.22w
    const bx = bk.isLeft ? Math.min(w * 0.27, rawX) : Math.max(w * 0.73, rawX);
    const by = bk.yFrac * h + Math.cos(tActive * bk.driftSpeed * 0.85 + bk.phase) * bk.driftAmpY;
    const breathe = 0.80 + 0.20 * Math.sin(tActive * 0.9 + bk.phase);
    const a = clamp(bk.baseAlpha * breathe * climaxLift * stageMul * vis, 0, 0.115);
    if (a <= 0.004) continue;
    const outerR = bk.r * 2.4;
    const bg = ctx.createRadialGradient(bx, by, 0, bx, by, outerR);
    bg.addColorStop(0.0, rgbStr(bk.rgb, a));
    bg.addColorStop(0.55, rgbStr(bk.rgb, a * 0.42));
    bg.addColorStop(1.0, rgbStr(bk.rgb, 0));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, outerR, 0, TAU);
    ctx.fill();
  }

  ctx.restore();

  // 3. 电影感边缘暗角（微压四周，将视线自然收束向中心星海心形）
  ctx.save();
  const vigR0 = Math.min(w, h) * 0.36;
  const vigR1 = Math.hypot(w * 0.5, h * 0.5) * 1.06;
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.49, vigR0, w * 0.5, h * 0.49, vigR1);
  vig.addColorStop(0.0, 'rgba(2, 3, 9, 0)');
  vig.addColorStop(0.66, `rgba(2, 3, 9, ${(0.12 * vis).toFixed(3)})`);
  vig.addColorStop(1.0, `rgba(2, 3, 9, ${(0.34 * vis).toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * 模块 C：左右留白“爱之公式 / 代码残影”（精确卡 4 句歌词，177.50s – 192.18s）
 * 绘制层级：蜂窝暗格层之上、高亮蜂窝色块之下（192.18s 后彻底清零，绝不污染 Stage 2）
 */
function drawLoveFormulaEtchings(ctx, w, h, t, centerWave, masterFade) {
  if (t < SCENE_START_T || t > 192.18 || masterFade <= 0.004) return;

  let activeCue = null;
  for (let i = 0; i < LOVE_FORMULA_CUES.length; i++) {
    const c = LOVE_FORMULA_CUES[i];
    if (t >= c.start && t <= c.end) {
      activeCue = c;
      break;
    }
  }
  if (!activeCue) return;

  const elapsed = t - activeCue.start;
  const remaining = activeCue.end - t;
  const sweepIn = easeOutCubic(clamp(elapsed / 0.35, 0, 1));
  const fadeOut = 1 - smootherstep(0.0, 0.45, Math.max(0, 0.45 - remaining));
  const env = sweepIn * fadeOut * masterFade;
  if (env <= 0.005) return;

  // 峰值透明度严格克制在 0.18 - 0.28（随 centerWave.rms 微弱 ±0.05 呼吸）
  const breathPeak = clamp(0.24 + (centerWave.rms - 0.35) * 0.13, 0.20, 0.28);
  const alpha = breathPeak * env;

  const iceBlue = [148, 190, 255];      // #94BEFF
  const paleLavender = [210, 184, 255]; // #D2B8FF
  const fontPx = 14.5;
  const lineH = 25;

  ctx.save();
  ctx.font = `500 ${fontPx}px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  // --- 左侧留白区：x ∈ [0.065w, 0.23w]，左对齐，0.38h – 0.56h 错落 ---
  const leftX = w * 0.065;
  let leftBlockW = 0;
  for (let i = 0; i < activeCue.leftLines.length; i++) {
    leftBlockW = Math.max(leftBlockW, ctx.measureText(activeCue.leftLines[i]).width);
  }
  const leftY = h * activeCue.leftYFrac;
  const glideL = (1 - sweepIn) * 6.0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(leftX - 10, leftY - lineH * 1.4, (leftBlockW + 24) * sweepIn, lineH * 3.2);
  ctx.clip();

  // 极淡蚀刻引导细丝
  ctx.strokeStyle = rgbStr(iceBlue, alpha * 0.44);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(leftX, leftY - lineH * 0.92);
  ctx.lineTo(leftX + 34 * sweepIn, leftY - lineH * 0.92);
  ctx.stroke();

  ctx.textAlign = 'left';
  for (let i = 0; i < activeCue.leftLines.length; i++) {
    const col = i % 2 === 0 ? iceBlue : paleLavender;
    const lineAlpha = i === 0 ? alpha : alpha * 0.93;
    ctx.fillStyle = rgbStr(col, lineAlpha);
    ctx.fillText(activeCue.leftLines[i], leftX - glideL, leftY + i * lineH);
  }
  ctx.restore();

  // --- 右侧留白区：x ∈ [0.77w, 0.935w]，右对齐（Cue 4 保留代码缩进锚定右边界），0.42h – 0.60h 错落 ---
  const rightX = w * 0.935;
  let rightBlockW = 0;
  for (let i = 0; i < activeCue.rightLines.length; i++) {
    rightBlockW = Math.max(rightBlockW, ctx.measureText(activeCue.rightLines[i]).width);
  }
  const rightStartX = rightX - rightBlockW;
  const rightY = h * activeCue.rightYFrac;
  const glideR = (1 - sweepIn) * 6.0;

  ctx.save();
  // 紧贴右侧文字实际宽度左→右柔和扫入，杜绝提前截断半个单词
  ctx.beginPath();
  ctx.rect(rightStartX - 10, rightY - lineH * 1.4, (rightBlockW + 24) * sweepIn, lineH * 3.2);
  ctx.clip();

  ctx.strokeStyle = rgbStr(paleLavender, alpha * 0.44);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(rightX - 34 * sweepIn, rightY - lineH * 0.92);
  ctx.lineTo(rightX, rightY - lineH * 0.92);
  ctx.stroke();

  if (activeCue.rightPreserveIndent) {
    ctx.textAlign = 'left';
    for (let i = 0; i < activeCue.rightLines.length; i++) {
      const col = i % 2 === 0 ? paleLavender : iceBlue;
      ctx.fillStyle = rgbStr(col, i === 0 ? alpha : alpha * 0.93);
      ctx.fillText(activeCue.rightLines[i], rightStartX + glideR, rightY + i * lineH);
    }
  } else {
    ctx.textAlign = 'right';
    for (let i = 0; i < activeCue.rightLines.length; i++) {
      const col = i % 2 === 0 ? paleLavender : iceBlue;
      ctx.fillStyle = rgbStr(col, i === 0 ? alpha : alpha * 0.93);
      ctx.fillText(activeCue.rightLines[i], rightX + glideR, rightY + i * lineH);
    }
  }
  ctx.restore();

  ctx.restore();
}

/**
 * 模块 B：世界观延续·极克制微 HUD（顶栏单行遥测微印 + 右端 56px 实时微型脉冲线 + 四角 12×12 取景角标）
 * 入场：177.90s – 178.70s；退场：191.50s – 192.20s 完整归零，保证 192.21s Stage 2 零污染！
 */
function drawLoveBridgeMicroHud(ctx, w, h, t, tActive, centerWave, lyric, masterFade) {
  if (t < 177.88 || t >= 192.21 || masterFade <= 0.004) return;

  const hudIn = smootherstep(177.90, 178.70, t);
  const hudOut = 1 - smootherstep(191.50, 192.20, t);
  const hudVis = hudIn * hudOut * masterFade;
  if (hudVis <= 0.004) return;

  // 同步当前歌词 cue 的 sub 状态标签（兼容相邻句 0.02s 间隙不闪断）
  let subLabel = lyric?.sub || '';
  if (!subLabel) {
    for (let i = LOVE_FORMULA_CUES.length - 1; i >= 0; i--) {
      if (t >= LOVE_FORMULA_CUES[i].start) {
        subLabel = LOVE_FORMULA_CUES[i].sub;
        break;
      }
    }
  }
  if (!subLabel) subLabel = 'HEART_MATRIX // WARM_CORAL';

  const textAlpha = lerp(0.22, 0.28, clamp(centerWave.rms * 0.75 + centerWave.beatSmooth * 0.35, 0, 1)) * hudVis;
  const cornerAlpha = 0.16 * hudVis;
  const topY = 26;
  const textInsetX = 46; // 避开 24px+12px 角标尖端，保持清爽呼吸感
  const trackingPx = 11 * 0.14; // 0.14em

  ctx.save();

  // 1. 四角极细取景角标（内缩 24px，12×12px L 型，线宽 1px，rgba(168, 198, 255, 0.16)）
  const pad = 24;
  const arm = 12;
  ctx.strokeStyle = `rgba(168, 198, 255, ${cornerAlpha.toFixed(4)})`;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  // 左上
  ctx.moveTo(pad, pad + arm);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + arm, pad);
  // 右上
  ctx.moveTo(w - pad - arm, pad);
  ctx.lineTo(w - pad, pad);
  ctx.lineTo(w - pad, pad + arm);
  // 左下
  ctx.moveTo(pad, h - pad - arm);
  ctx.lineTo(pad, h - pad);
  ctx.lineTo(pad + arm, h - pad);
  // 右下
  ctx.moveTo(w - pad - arm, h - pad);
  ctx.lineTo(w - pad, h - pad);
  ctx.lineTo(w - pad, h - pad - arm);
  ctx.stroke();

  // 2. 顶部单行终端遥测微印（11px 等宽字体，0.14em 字距，0.22–0.28 透明度）
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(182, 210, 255, ${textAlpha.toFixed(4)})`;

  // 左侧：world.execute(me);  //  0x07 LOVE_BRIDGE
  drawTrackedTextAligned(ctx, 'world.execute(me);  //  0x07 LOVE_BRIDGE', textInsetX, topY, trackingPx, 'left');

  // 右侧：56px 实时微型脉冲线 + sub 状态标签
  const pulseW = 56;
  const pulseX1 = w - textInsetX;
  const pulseX0 = pulseX1 - pulseW;
  drawTrackedTextAligned(ctx, subLabel, pulseX0 - 16, topY, trackingPx, 'right');

  // 56px 极细实时微型脉冲线（随 centerWave.beatSmooth 轻跳）
  const beatAmp = 1.2 + centerWave.beatSmooth * 4.8 + centerWave.rms * 1.4;
  ctx.strokeStyle = `rgba(168, 206, 255, ${(textAlpha * 1.15).toFixed(4)})`;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = pulseX0 + u * pulseW;
    const envWin = Math.sin(u * Math.PI);
    const wave =
      Math.sin(u * Math.PI * 4 - tActive * 6.2) * 0.55 +
      Math.sin(u * Math.PI * 8 + tActive * 9.8) * 0.45;
    const spike = Math.exp(-Math.pow((u - 0.52) / 0.11, 2)) * centerWave.beatSmooth * 1.25;
    const y = topY - (wave * 0.55 + spike) * beatAmp * envWin;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * T3 星核绽放：承接 lidarScanner.js 177.50s 中心星核（核心 10px、冰蓝内晕 42px、4 芒十字 rot=0.28）
 * 1. 轻盈冰蓝-薰衣草星环冲击波（r: 0 -> 0.46w，0.78s easeOutCubic）
 * 2. 36 颗承接前幕的星尘碎点向外散开融入背景景深
 * 3. 星核光晕在 177.50s – 178.28s 柔和化开，让位于中心结晶旋转的 music_image.png 封面
 */
function drawStarCoreBloomT3(ctx, w, h, t, masterFade) {
  if (t < SCENE_START_T || t > 179.25 || masterFade <= 0.004) return;
  const elapsed = t - SCENE_START_T;
  const coreX = w * 0.50;
  const coreY = h * 0.50;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 冰蓝-薰衣草细星环冲击波（0.78s，r: 0 -> 0.46w）
  if (elapsed <= 0.85) {
    const ringU = clamp(elapsed / 0.78, 0, 1);
    const ringR = lerp(18, w * 0.46, easeOutCubic(ringU));
    const ringAlpha = Math.pow(1 - ringU, 1.48) * smoothstep(0.0, 0.035, ringU) * masterFade;
    if (ringAlpha > 0.004) {
      const ringCol = lerpRgb([136, 216, 255], [206, 174, 255], ringU * 0.82);

      // 轻柔外光带
      ctx.strokeStyle = rgbStr(ringCol, ringAlpha * 0.30);
      ctx.lineWidth = lerp(8.5, 2.5, ringU);
      ctx.beginPath();
      ctx.arc(coreX, coreY, ringR, 0, TAU);
      ctx.stroke();

      // 精致核心细环
      ctx.strokeStyle = rgbStr(lerpRgb([240, 250, 255], ringCol, 0.55), ringAlpha * 0.78);
      ctx.lineWidth = lerp(2.2, 0.9, ringU);
      ctx.beginPath();
      ctx.arc(coreX, coreY, ringR, 0, TAU);
      ctx.stroke();

      // 极淡内随行副环（增加光学衍射层次）
      if (ringR > 42) {
        ctx.strokeStyle = rgbStr([180, 216, 255], ringAlpha * 0.24);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(coreX, coreY, ringR * 0.86, 0, TAU);
        ctx.stroke();
      }
    }
  }

  // 2. 36 颗承接前幕的星尘碎点向外散开融入背景景深（177.50s – 179.18s）
  const burstSeeds = getStarCoreBurstSeeds();
  for (let i = 0; i < burstSeeds.length; i++) {
    const b = burstSeeds[i];
    const bu = clamp((elapsed - b.delay) / 1.55, 0, 1);
    if (bu <= 0 || bu >= 1) continue;
    const easeB = easeOutCubic(bu);
    const dist = lerp(8, w * b.distFrac, easeB);
    const ang = b.angle + b.swirlDelta * easeB;
    const px = coreX + Math.cos(ang) * dist;
    const py = coreY + Math.sin(ang) * dist;
    const fade = smoothstep(0.0, 0.05, bu) * (1 - smootherstep(0.42, 1.0, bu)) * masterFade;
    const a = b.alpha * fade;
    if (a <= 0.008) continue;

    // 初期极短放射星芒微痕
    if (bu < 0.35) {
      const prevDist = lerp(8, w * b.distFrac, easeOutCubic(Math.max(0, bu - 0.045)));
      const prevAng = b.angle + b.swirlDelta * easeOutCubic(Math.max(0, bu - 0.045));
      ctx.strokeStyle = rgbStr(b.rgb, a * 0.42 * (1 - bu / 0.35));
      ctx.lineWidth = Math.max(0.8, b.size * 0.55);
      ctx.beginPath();
      ctx.moveTo(coreX + Math.cos(prevAng) * prevDist, coreY + Math.sin(prevAng) * prevDist);
      ctx.lineTo(px, py);
      ctx.stroke();
    }

    ctx.fillStyle = rgbStr(b.rgb, a);
    ctx.beginPath();
    ctx.arc(px, py, b.size * (1 - bu * 0.32), 0, TAU);
    ctx.fill();
  }

  // 3. 中心星核无缝接力与柔和化开（177.50s 像素级对齐 lidarScanner.js T2 峰值，178.28s 优雅化开）
  if (elapsed <= 0.88) {
    const coreFade = (1 - smootherstep(0.0, 0.78, elapsed)) * masterFade;
    const expandU = easeOutCubic(clamp(elapsed / 0.78, 0, 1));
    if (coreFade > 0.005) {
      const coreWhiteR = lerp(10.0, 26.0, expandU);
      const innerIceR = lerp(42.0, 138.0, expandU);
      const outerDualR = lerp(88.0, 185.0, expandU);
      const crossRot = 0.28 + elapsed * 0.42;

      // 外缘淡品红/暖金双色微晕延续
      const offDist = lerp(4.0, 12.0, expandU);
      const offAng = crossRot * 1.4 - 0.55;
      const ox = Math.cos(offAng) * offDist;
      const oy = Math.sin(offAng) * offDist;

      const magG = ctx.createRadialGradient(coreX - ox, coreY - oy, 2, coreX - ox, coreY - oy, outerDualR);
      magG.addColorStop(0.0, rgba('#FF4FA3', 0.24 * coreFade));
      magG.addColorStop(0.45, rgba('#FF4FA3', 0.09 * coreFade));
      magG.addColorStop(1.0, 'rgba(255, 79, 163, 0)');
      ctx.fillStyle = magG;
      ctx.beginPath();
      ctx.arc(coreX - ox, coreY - oy, outerDualR, 0, TAU);
      ctx.fill();

      const gldG = ctx.createRadialGradient(coreX + ox, coreY + oy, 2, coreX + ox, coreY + oy, outerDualR);
      gldG.addColorStop(0.0, rgba('#FFC86B', 0.22 * coreFade));
      gldG.addColorStop(0.45, rgba('#FFC86B', 0.08 * coreFade));
      gldG.addColorStop(1.0, 'rgba(255, 200, 107, 0)');
      ctx.fillStyle = gldG;
      ctx.beginPath();
      ctx.arc(coreX + ox, coreY + oy, outerDualR, 0, TAU);
      ctx.fill();

      // 内晕冰蓝 #88D8FF 柔和化开
      const iceG = ctx.createRadialGradient(coreX, coreY, coreWhiteR * 0.35, coreX, coreY, innerIceR * 1.45);
      iceG.addColorStop(0.0, rgba('#FFFFFF', 0.92 * coreFade));
      iceG.addColorStop(0.28, rgba('#88D8FF', 0.78 * coreFade));
      iceG.addColorStop(0.68, rgba('#88D8FF', 0.28 * coreFade));
      iceG.addColorStop(1.0, 'rgba(136, 216, 255, 0)');
      ctx.fillStyle = iceG;
      ctx.beginPath();
      ctx.arc(coreX, coreY, innerIceR * 1.45, 0, TAU);
      ctx.fill();

      // 纯白核心平滑散开
      const whiteG = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, coreWhiteR * 1.6);
      whiteG.addColorStop(0.0, rgba('#FFFFFF', 1.0 * coreFade));
      whiteG.addColorStop(0.55, rgba('#FFFFFF', 0.90 * coreFade));
      whiteG.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = whiteG;
      ctx.beginPath();
      ctx.arc(coreX, coreY, coreWhiteR * 1.6, 0, TAU);
      ctx.fill();

      // 接力旋转的 4 芒十字星辉优雅拉长淡散
      const armLen = lerp(96, 172, expandU);
      const diagLen = lerp(32, 54, expandU);
      const crossFade = Math.pow(coreFade, 1.15);
      ctx.save();
      ctx.translate(coreX, coreY);
      ctx.rotate(crossRot);

      const drawNeedle = (rx, ry, halfW, colHex, alpha) => {
        const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
        g.addColorStop(0.0, rgba(colHex, 0));
        g.addColorStop(0.32, rgba(colHex, alpha * 0.52));
        g.addColorStop(0.50, rgba('#FFFFFF', alpha));
        g.addColorStop(0.68, rgba(colHex, alpha * 0.52));
        g.addColorStop(1.0, rgba(colHex, 0));
        ctx.fillStyle = g;
        const len = Math.max(1, Math.hypot(rx, ry));
        const nx = (-ry / len) * halfW;
        const ny = (rx / len) * halfW;
        ctx.beginPath();
        ctx.moveTo(-rx, -ry);
        ctx.lineTo(nx, ny);
        ctx.lineTo(rx, ry);
        ctx.lineTo(-nx, -ny);
        ctx.closePath();
        ctx.fill();
      };

      drawNeedle(armLen, 0, 2.4 * (1 - expandU * 0.35), '#88D8FF', 0.92 * crossFade);
      drawNeedle(0, armLen, 2.4 * (1 - expandU * 0.35), '#88D8FF', 0.92 * crossFade);
      drawNeedle(armLen * 0.48, 0, 0.85, '#FFFFFF', 0.96 * crossFade);
      drawNeedle(0, armLen * 0.48, 0.85, '#FFFFFF', 0.96 * crossFade);
      const d45 = diagLen * 0.7071;
      drawNeedle(d45, d45, 0.9, '#FF4FA3', 0.46 * crossFade);
      drawNeedle(-d45, d45, 0.9, '#FFC86B', 0.46 * crossFade);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Stage 1 四句歌词蜂窝色温平滑过渡（WARM_CORAL -> HARMONIC_SYNC -> IMPLICIT_EQ -> TWILIGHT_LOCK），
 * 支持按径向延迟采样实现“由内向外晕开的色温波前”，并在 Stage 2 (edShift -> 1) 柔和回归星海蓝紫主调。
 */
function resolveLovePhasePalette(t, edShift) {
  const p0 = LOVE_PHASE_PALETTES[0];
  const p1 = LOVE_PHASE_PALETTES[1];
  const p2 = LOVE_PHASE_PALETTES[2];
  const p3 = LOVE_PHASE_PALETTES[3];

  const w1 = smootherstep(181.12, 181.98, t);
  const w2 = smootherstep(184.82, 185.68, t);
  const w3 = smootherstep(188.52, 189.38, t);

  let warm = lerpRgb(p0.warm, p1.warm, w1);
  let cool = lerpRgb(p0.cool, p1.cool, w1);
  let peak = lerpRgb(p0.peak, p1.peak, w1);

  warm = lerpRgb(warm, p2.warm, w2);
  cool = lerpRgb(cool, p2.cool, w2);
  peak = lerpRgb(peak, p2.peak, w2);

  warm = lerpRgb(warm, p3.warm, w3);
  cool = lerpRgb(cool, p3.cool, w3);
  peak = lerpRgb(peak, p3.peak, w3);

  if (edShift > 0.001) {
    warm = lerpRgb(warm, [196, 136, 246], edShift);
    cool = lerpRgb(cool, [86, 138, 236], edShift);
    peak = lerpRgb(peak, [248, 206, 254], edShift);
  }
  return { warm, cool, peak };
}

/**
 * Stage 1 后三句句首重音触发的轻量星尘散射（延续 177.50s T3 光学语言，但克制幅度以免喧宾夺主）
 */
function drawBeatStardustPulses(ctx, w, h, hubX, hubY, discR, t, phasePalette, masterFade) {
  if (t < 181.15 || t > 190.60 || masterFade <= 0.004) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let pIdx = 0; pIdx < LYRIC_STARDUST_PULSE_TIMES.length; pIdx++) {
    const t0 = LYRIC_STARDUST_PULSE_TIMES[pIdx];
    const elapsed = t - t0;
    if (elapsed < 0 || elapsed > 1.65) continue;

    // 1. 轻柔外扩光环（0.88s，单层细环，约开场星环 45% 力度）
    if (elapsed <= 0.88) {
      const ringU = clamp(elapsed / 0.88, 0, 1);
      const ringR = lerp(discR * 1.04, w * 0.36, easeOutCubic(ringU));
      const ringAlpha = Math.pow(1 - ringU, 1.55) * smoothstep(0.0, 0.05, ringU) * 0.36 * masterFade;
      if (ringAlpha > 0.004) {
        const ringCol = lerpRgb(phasePalette.cool, phasePalette.warm, ringU * 0.72);
        ctx.strokeStyle = rgbStr(ringCol, ringAlpha * 0.35);
        ctx.lineWidth = lerp(4.6, 1.5, ringU);
        ctx.beginPath();
        ctx.arc(hubX, hubY, ringR, 0, TAU);
        ctx.stroke();

        ctx.strokeStyle = rgbStr(lerpRgb(phasePalette.peak, ringCol, 0.45), ringAlpha * 0.82);
        ctx.lineWidth = lerp(1.5, 0.75, ringU);
        ctx.beginPath();
        ctx.arc(hubX, hubY, ringR, 0, TAU);
        ctx.stroke();
      }
    }

    // 2. 18 颗确定性轻量星尘碎点向外散射
    const count = 18;
    const seedBase = 11200 + pIdx * 313;
    for (let i = 0; i < count; i++) {
      const delay = hash1D(i, seedBase + 11) * 0.09;
      const bu = clamp((elapsed - delay) / 1.48, 0, 1);
      if (bu <= 0 || bu >= 1) continue;

      const easeB = easeOutCubic(bu);
      const baseAng = (i / count) * TAU + (hash1D(i, seedBase + 23) - 0.5) * 0.28 + pIdx * 0.37;
      const swirlDelta = (hash1D(i, seedBase + 37) - 0.5) * 0.30;
      const distFrac = 0.14 + hash1D(i, seedBase + 53) * 0.24;
      const startR = discR * 0.96;
      const dist = lerp(startR, w * distFrac, easeB);
      const ang = baseAng + swirlDelta * easeB;
      const px = hubX + Math.cos(ang) * dist;
      const py = hubY + Math.sin(ang) * dist;

      const fade = smoothstep(0.0, 0.06, bu) * (1 - smootherstep(0.38, 1.0, bu)) * masterFade;
      const baseAlpha = 0.34 + hash1D(i, seedBase + 71) * 0.36;
      const a = baseAlpha * fade;
      if (a <= 0.008) continue;

      const colPick = hash1D(i, seedBase + 89);
      const dotRgb =
        colPick > 0.66
          ? phasePalette.peak
          : colPick > 0.33
            ? phasePalette.warm
            : phasePalette.cool;
      const size = 0.9 + hash1D(i, seedBase + 101) * 1.45;

      if (bu < 0.34) {
        const prevU = Math.max(0, bu - 0.045);
        const prevEase = easeOutCubic(prevU);
        const prevDist = lerp(startR, w * distFrac, prevEase);
        const prevAng = baseAng + swirlDelta * prevEase;
        ctx.strokeStyle = rgbStr(dotRgb, a * 0.38 * (1 - bu / 0.34));
        ctx.lineWidth = Math.max(0.7, size * 0.50);
        ctx.beginPath();
        ctx.moveTo(hubX + Math.cos(prevAng) * prevDist, hubY + Math.sin(prevAng) * prevDist);
        ctx.lineTo(px, py);
        ctx.stroke();
      }

      ctx.fillStyle = rgbStr(dotRgb, a);
      ctx.beginPath();
      ctx.arc(px, py, size * (1 - bu * 0.34), 0, TAU);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Stage 1 音乐播放器纯英文双行滚动字幕（177.50s – 192.60s）：
 * 当前句高亮落于主行，切句时上一句平滑向上推移、微缩并淡化，呈现播放器歌词滚屏质感。
 */
function drawLoveBridgeRollingLyrics(ctx, w, h, t, phasePalette, masterFade) {
  if (t < SCENE_START_T || t > 192.65 || masterFade <= 0.004) return;

  const exitFade = 1 - smootherstep(191.95, 192.60, t);
  if (exitFade <= 0.004) return;

  let activeIdx = 0;
  for (let i = 0; i < LOVE_BRIDGE_LYRICS.length; i++) {
    if (t >= LOVE_BRIDGE_LYRICS[i].start) activeIdx = i;
  }

  const cur = LOVE_BRIDGE_LYRICS[activeIdx];
  const uEnter = clamp((t - cur.start) / 0.42, 0, 1);
  const ease = easeOutCubic(uEnter);
  const firstIn = activeIdx === 0 ? smoothstep(177.60, 178.12, t) : 1.0;
  const globalAlpha = exitFade * masterFade * (activeIdx === 0 ? firstIn : 1.0);
  if (globalAlpha <= 0.005) return;

  const cx = w * 0.50;
  const mainY = h - 72;
  const prevY = h - 108;
  const outY = h - 130;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 柔羽暗晕托底（无框、零 shadowBlur，确保叠在蜂窝底缘时清晰锐利）
  ctx.font = `600 24px ${FONTS.mono}`;
  const curW = ctx.measureText(cur.text).width;
  const featherRx = Math.min(w * 0.38, curW * 0.62 + 96);
  const featherRy = 54;
  ctx.save();
  ctx.translate(cx, (mainY + prevY) * 0.5 + 8);
  ctx.scale(featherRx / featherRy, 1);
  const bgGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, featherRy);
  bgGrad.addColorStop(0.0, `rgba(4, 6, 14, ${(0.52 * globalAlpha).toFixed(3)})`);
  bgGrad.addColorStop(0.60, `rgba(4, 6, 14, ${(0.20 * globalAlpha).toFixed(3)})`);
  bgGrad.addColorStop(1.0, 'rgba(4, 6, 14, 0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(0, 0, featherRy, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 极细主题色光学底丝
  const filamentW = Math.min(w * 0.52, curW + 86);
  const fGrad = ctx.createLinearGradient(cx - filamentW * 0.5, mainY + 25, cx + filamentW * 0.5, mainY + 25);
  fGrad.addColorStop(0.0, rgbStr(phasePalette.warm, 0));
  fGrad.addColorStop(0.5, rgbStr(phasePalette.warm, 0.28 * globalAlpha));
  fGrad.addColorStop(1.0, rgbStr(phasePalette.warm, 0));
  ctx.strokeStyle = fGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - filamentW * 0.5, mainY + 25);
  ctx.lineTo(cx + filamentW * 0.5, mainY + 25);
  ctx.stroke();

  const drawLine = (text, y, fontSize, weight, alpha, rgb) => {
    if (alpha <= 0.008) return;
    ctx.font = `${weight} ${fontSize.toFixed(1)}px ${FONTS.mono}`;
    ctx.fillStyle = `rgba(4, 6, 14, ${(0.76 * alpha).toFixed(3)})`;
    ctx.fillText(text, cx, y + 1.5);
    ctx.fillStyle = rgbStr(rgb, alpha);
    ctx.fillText(text, cx, y);
  };

  // 上上句（切句 0.42s 内继续轻推并彻底淡出）
  if (activeIdx >= 2 && ease < 0.995) {
    const oldText = LOVE_BRIDGE_LYRICS[activeIdx - 2].text;
    drawLine(oldText, lerp(prevY, outY, ease), 17.5, 500, 0.28 * (1 - ease) * exitFade * masterFade, [202, 210, 228]);
  }

  // 上一句（从主行平滑上推至副行，微缩并淡化）
  if (activeIdx >= 1) {
    const prevText = LOVE_BRIDGE_LYRICS[activeIdx - 1].text;
    const py = lerp(mainY, prevY, ease);
    const pSize = lerp(24.0, 17.5, ease);
    const pAlpha = lerp(0.95, 0.30, ease) * exitFade * masterFade;
    const pRgb = lerpRgb([246, 249, 255], [202, 210, 228], ease);
    drawLine(prevText, py, pSize, ease < 0.45 ? 600 : 500, pAlpha, pRgb);
  }

  // 当前播放句（高亮主行）
  if (activeIdx === 0) {
    drawLine(cur.text, mainY + (1 - firstIn) * 10, 24.0, 600, 0.98 * firstIn * exitFade * masterFade, [248, 250, 255]);
  } else {
    const cy = lerp(mainY + 24, mainY, ease);
    const cSize = lerp(20.5, 24.0, ease);
    const cAlpha = 0.98 * ease * exitFade * masterFade;
    drawLine(cur.text, cy, cSize, 600, cAlpha, [248, 250, 255]);
  }

  ctx.restore();
}

/**
 * 中心封面圆盘 + 4 种 Demo 原版边框皮肤（hexagon / waterWave / particleRing / equalizer）+ 封面旋转模式
 */
function drawCenterAvatarHub(ctx, opts) {
  const {
    hubX,
    hubY,
    hubApothem,
    discR,
    borderStyle,
    coverSpinSpeed,
    glowIntensity,
    tActive,
    tDiscSpin,
    audioFeatures,
    beat,
    theme,
    discAlpha,
    motionGain,
    edShift,
    avatarImg,
  } = opts;

  if (discAlpha <= 0.005 || discR <= 2) return;

  const { glowRgb, secondaryRgb, accentRgb, hubRgb } = theme;
  const afNow = sampleAudioFrame(audioFeatures, tActive, beat);
  const afLag1 = sampleAudioFrame(audioFeatures, tActive - 0.06, beat);
  const afLag2 = sampleAudioFrame(audioFeatures, tActive - 0.13, beat);
  const pulse = beat.pulse * motionGain;
  const bass = afNow.bass * motionGain;
  const mid = afNow.mid * motionGain;
  const overall = afNow.rms * motionGain;
  const hubHexR = (hubApothem * 2) / SQRT3;

  ctx.save();

  // 1. 柔和哑光分离阴影 + 提前就位暗底（绝不让底层蜂窝透出淡入/淡出中的封面）
  const backingAlpha = smoothstep(0.0, 0.18, discAlpha);
  ctx.globalAlpha = backingAlpha;
  const haloOuterR = borderStyle === 'hexagon' ? hubHexR * 1.48 : discR * 1.62;
  const dropHalo = ctx.createRadialGradient(hubX, hubY, discR * 0.72, hubX, hubY, haloOuterR);
  dropHalo.addColorStop(0.0, 'rgba(4, 6, 12, 0.88)');
  dropHalo.addColorStop(0.62, 'rgba(4, 6, 12, 0.36)');
  dropHalo.addColorStop(1.0, 'rgba(4, 6, 12, 0)');
  ctx.fillStyle = dropHalo;
  ctx.beginPath();
  ctx.arc(hubX, hubY, haloOuterR, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#05060C';
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR * 1.01, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = discAlpha;

  // 2. 分发 4 种原版 Demo 边框皮肤
  if (borderStyle === 'hexagon') {
    ctx.save();
    tracePointyHex(ctx, hubX, hubY, hubHexR);
    ctx.fillStyle = `rgb(${hubRgb[0]}, ${hubRgb[1]}, ${hubRgb[2]})`;
    ctx.fill();
    const innerTint = ctx.createRadialGradient(hubX, hubY, hubApothem * 0.55, hubX, hubY, hubHexR);
    innerTint.addColorStop(0, rgbStr(glowRgb, 0.14 + bass * 0.16));
    innerTint.addColorStop(0.75, rgbStr(secondaryRgb, 0.07 + mid * 0.08));
    innerTint.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = innerTint;
    ctx.fill();
    ctx.strokeStyle = rgbStr(glowRgb, 0.28 + bass * 0.42 + pulse * 0.28);
    ctx.lineWidth = 1.35 + pulse * 0.55;
    ctx.stroke();

    // 6 个顶点节拍折角徽标
    if (pulse > 0.08 || bass > 0.12) {
      const aAlpha = Math.min(0.88, 0.16 + pulse * 0.65);
      ctx.strokeStyle = rgbStr(accentRgb, aAlpha);
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const vx = hubX + POINTY_HEX_COS[k] * hubHexR;
        const vy = hubY + POINTY_HEX_SIN[k] * hubHexR;
        const prevX = hubX + POINTY_HEX_COS[(k + 5) % 6] * hubHexR;
        const prevY = hubY + POINTY_HEX_SIN[(k + 5) % 6] * hubHexR;
        const nextX = hubX + POINTY_HEX_COS[(k + 1) % 6] * hubHexR;
        const nextY = hubY + POINTY_HEX_SIN[(k + 1) % 6] * hubHexR;
        const kx = hubX + (vx - hubX) * 0.89;
        const ky = hubY + (vy - hubY) * 0.89;
        const seg = 0.14 + pulse * 0.06;
        ctx.beginPath();
        ctx.moveTo(kx + (prevX - vx) * seg, ky + (prevY - vy) * seg);
        ctx.lineTo(kx, ky);
        ctx.lineTo(kx + (nextX - vx) * seg, ky + (nextY - vy) * seg);
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (borderStyle === 'waterWave') {
    for (let i = 0; i < WAVE_PTS; i++) {
      const th = (i / WAVE_PTS) * TAU;
      const bL = Math.pow(0.5 + 0.5 * Math.cos(th * 2 - tActive * 1.1), 1.8);
      const mL = Math.pow(0.5 + 0.5 * Math.sin(th * 3 + tActive * 1.5), 1.6);
      WAVE_RAW[i] = clamp((afNow.bass * 0.55 * bL + afLag1.mid * 0.45 * mL) * motionGain, 0, 1);
    }
    for (let pass = 0; pass < 3; pass++) {
      const src = pass === 0 ? WAVE_RAW : pass === 1 ? WAVE_TMP_A : WAVE_TMP_B;
      const dst = pass === 0 ? WAVE_TMP_A : pass === 1 ? WAVE_TMP_B : WAVE_TMP_A;
      for (let i = 0; i < WAVE_PTS; i++) {
        dst[i] = src[(i - 1 + WAVE_PTS) % WAVE_PTS] * 0.25 + src[i] * 0.5 + src[(i + 1) % WAVE_PTS] * 0.25;
      }
    }
    const layers = [
      { rgb: secondaryRgb, baseMul: 1.03, ampMul: 0.44, fillA: 0.26, strokeA: 0.34, ph: 0, drift: 0.14, harm: 0.055 },
      { rgb: glowRgb, baseMul: 1.022, ampMul: 0.30, fillA: 0.30, strokeA: 0.44, ph: 1.85, drift: -0.19, harm: 0.045 },
      { rgb: accentRgb, baseMul: 1.016, ampMul: 0.21, fillA: 0.20, strokeA: 0.38, ph: 3.7, drift: 0.24, harm: 0.038 },
    ];
    for (let l = 0; l < layers.length; l++) {
      const lay = layers[l];
      const ph = tActive * (1.25 + overall * 0.8) * (l % 2 === 0 ? 1 : -1) + lay.ph;
      const shift = Math.floor(((l * 7 + tActive * lay.drift * 10) % WAVE_PTS + WAVE_PTS) % WAVE_PTS);
      for (let i = 0; i < WAVE_PTS; i++) {
        const a = Math.PI * 0.94 + (i / WAVE_PTS) * TAU;
        const s = WAVE_TMP_A[(i + shift) % WAVE_PTS];
        const harm = (Math.sin(a * 2 + ph) * 0.6 + Math.cos(a * 3 - ph * 0.7) * 0.4) * lay.harm * (0.55 + overall * 0.95);
        const lobe = Math.pow(s, 1.15) * lay.ampMul * (0.85 + pulse * 0.45);
        const r = discR * (lay.baseMul + Math.max(-0.01, harm + lobe));
        WAVE_XS[i] = hubX + Math.cos(a) * r;
        WAVE_YS[i] = hubY + Math.sin(a) * r;
      }
      traceSmoothClosedCurve(ctx, WAVE_XS, WAVE_YS, WAVE_PTS);
      ctx.fillStyle = rgbStr(lay.rgb, lay.fillA + bass * 0.08);
      ctx.fill();
      ctx.strokeStyle = rgbStr(lay.rgb, lay.strokeA + pulse * 0.2);
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    for (let d = 0; d < WATER_BOKEH.length; d++) {
      const b = WATER_BOKEH[d];
      const ang = b.baseAngle + tActive * b.orbitSpeed;
      const dist = discR * (b.distMul + Math.sin(tActive * 0.9 + b.phase) * 0.08 + pulse * 0.07);
      const bx = hubX + Math.cos(ang) * dist;
      const by = hubY + Math.sin(ang) * dist;
      const br = Math.max(3.5, discR * b.sizeMul * (0.9 + bass * 0.35));
      const bRgb = b.colorIdx === 0 ? glowRgb : b.colorIdx === 1 ? secondaryRgb : accentRgb;
      const bA = clamp(0.38 + 0.28 * Math.sin(tActive * 1.4 + b.phase) + pulse * 0.25, 0, 0.85);
      const grad = ctx.createRadialGradient(bx, by, 0, bx, by, br * 2.2);
      grad.addColorStop(0, rgbStr(bRgb, bA));
      grad.addColorStop(0.45, rgbStr(bRgb, bA * 0.48));
      grad.addColorStop(1, rgbStr(bRgb, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, br * 2.2, 0, TAU);
      ctx.fill();
    }
  } else if (borderStyle === 'equalizer') {
    for (let i = 0; i < EQ_BARS; i++) {
      const th = (i / EQ_BARS) * TAU;
      const bL = Math.pow(0.5 + 0.5 * Math.cos(th * 2 - tActive * 1.2), 2.0);
      const mL = Math.pow(0.5 + 0.5 * Math.sin(th * 4 + tActive * 1.9), 1.9);
      const hL = Math.pow(0.5 + 0.5 * Math.cos(th * 7 - tActive * 2.8), 1.8);
      const raw = (afNow.bass * 0.54 * bL + afLag1.mid * 0.46 * mL + afLag2.high * 0.40 * hL) * motionGain;
      const gated = Math.max(0, raw - 0.14) / 0.86;
      EQ_RAW[i] = clamp(Math.pow(gated, 1.25), 0, 1);
    }
    for (let i = 0; i < EQ_BARS; i++) {
      EQ_TMP[i] = EQ_RAW[(i - 1 + EQ_BARS) % EQ_BARS] * 0.15 + EQ_RAW[i] * 0.7 + EQ_RAW[(i + 1) % EQ_BARS] * 0.15;
    }
    const barBaseR = discR * 1.1;
    const barWidth = Math.max(2.0, discR * 0.031);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = barWidth;
    for (let i = 0; i < EQ_BARS; i++) {
      const ang = Math.PI * 0.96 + (i / EQ_BARS) * TAU;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const v = EQ_TMP[i];
      const barLen = v * discR * 0.48;
      const barRgb =
        v > 0.55
          ? lerpRgb(secondaryRgb, accentRgb, clamp((v - 0.55) / 0.45, 0, 1))
          : lerpRgb(glowRgb, secondaryRgb, clamp(0.35 + v * 0.65, 0, 1));
      const x1 = hubX + cosA * barBaseR;
      const y1 = hubY + sinA * barBaseR;
      if (barLen < 1.3) {
        ctx.fillStyle = rgbStr(barRgb, 0.56);
        ctx.beginPath();
        ctx.arc(x1, y1, barWidth * 0.52, 0, TAU);
        ctx.fill();
      } else {
        ctx.strokeStyle = rgbStr(barRgb, 0.7 + v * 0.3);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(hubX + cosA * (barBaseR + barLen), hubY + sinA * (barBaseR + barLen));
        ctx.stroke();
      }
    }
    ctx.restore();
  } else {
    // 默认：原版 Demo「particleRing（粒子）」皮肤 — V2.0 收敛修正（严格落在圆盘与第一圈六边形间隙内，绝不压盖内圈六边形）
    const ringRot = (tActive - SCENE_START_T) * 0.08;
    for (let i = 0; i < RING_DOTS; i++) {
      const theta = (i / RING_DOTS) * TAU;
      const bLobe = Math.pow(0.5 + 0.5 * Math.cos(theta * 2 - tActive * 0.38), 2.0);
      const mLobe = Math.pow(0.5 + 0.5 * Math.sin(theta * 3 + tActive * 0.52 + 0.8), 1.8);
      const hLobe = Math.pow(0.5 + 0.5 * Math.cos(theta * 5 - tActive * 0.85), 1.6);
      const fineRipple = 0.5 + 0.5 * Math.sin(theta * 8 + tActive * 1.1);
      const val =
        (afNow.rms * 0.06 +
          afNow.bass * 0.62 * bLobe +
          afLag1.mid * 0.52 * mLobe +
          afLag2.high * 0.46 * hLobe +
          pulse * 0.38 * (bLobe * 0.6 + mLobe * 0.4) * fineRipple) *
        motionGain;
      RING_RAW[i] = clamp(Math.pow(Math.max(0, val - 0.06), 1.05) * 1.14, 0, 1);
    }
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

    const innerLineBaseR = discR * 1.09;
    const dotBaseR = discR * 1.15;
    const baseDotR = Math.max(1.35, discR * 0.0165);
    const ringCoolBlue = [122, 174, 252];
    const ringPearlPink = [238, 196, 252];

    for (let i = 0; i < RING_DOTS; i++) {
      const ang = ringRot + (i / RING_DOTS) * TAU;
      const v = RING_TMP_B[i];
      const rLine = innerLineBaseR + v * discR * 0.075;
      RING_CURVE_X[i] = hubX + Math.cos(ang) * rLine;
      RING_CURVE_Y[i] = hubY + Math.sin(ang) * rLine;
    }
    ctx.save();
    traceSmoothClosedCurve(ctx, RING_CURVE_X, RING_CURVE_Y, RING_DOTS);
    ctx.strokeStyle = rgbStr(lerpRgb(glowRgb, ringCoolBlue, 0.35), 0.44 + overall * 0.26);
    ctx.lineWidth = 1.15;
    ctx.stroke();

    for (let i = 0; i < RING_DOTS; i++) {
      const ang = ringRot + (i / RING_DOTS) * TAU;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const v = RING_TMP_B[i];
      const lift = v * discR * 0.26;
      const ringBaseRgb = lerpRgb(lerpRgb(glowRgb, ringCoolBlue, 0.42), secondaryRgb, (Math.sin(ang * 2) + 1) * 0.38);
      const dotRgb =
        v > 0.48
          ? lerpRgb(ringBaseRgb, ringPearlPink, clamp((v - 0.48) / 0.52, 0, 1) * 0.72)
          : ringBaseRgb;

      if (lift > 2.0) {
        const trailSteps = Math.min(4, Math.max(1, Math.floor(lift / 4.2)));
        for (let s = 1; s <= trailSteps; s++) {
          const frac = s / (trailSteps + 1);
          const tr = dotBaseR + lift * frac;
          const tAlpha = (0.08 + frac * frac * 0.30) * clamp(v * 1.75, 0, 1);
          const tRadius = baseDotR * (0.60 + frac * 0.36);
          ctx.fillStyle = rgbStr(dotRgb, tAlpha);
          ctx.beginPath();
          ctx.arc(hubX + cosA * tr, hubY + sinA * tr, tRadius, 0, TAU);
          ctx.fill();
        }
      }

      const peakR = dotBaseR + lift;
      ctx.fillStyle = rgbStr(dotRgb, 0.74 + v * 0.24);
      ctx.beginPath();
      ctx.arc(hubX + cosA * peakR, hubY + sinA * peakR, baseDotR * (0.96 + v * 0.42), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. 圆形封面旋转渲染（已接入 music_image.png 并开启旋转模式，精确同步 Demo 0.45 * coverSpinSpeed rad/s！）
  ctx.save();
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR, 0, TAU);
  ctx.closePath();
  ctx.clip();

  ctx.translate(hubX, hubY);
  const spinClock = tDiscSpin !== undefined ? tDiscSpin : tActive;
  const spinProgress = clamp((spinClock - SCENE_START_T) / Math.max(1e-6, DISC_SPIN_ACTIVE_END_T - SCENE_START_T), 0, 1);
  const coverAngle = SPIN_AVATAR_DISC
    ? (spinProgress * DISC_EXACT_REVOLUTIONS * TAU) % TAU
    : Math.sin((tActive - SCENE_START_T) * 0.82) * 0.042 * motionGain;
  ctx.rotate(coverAngle);

  if (avatarImg && avatarImg.naturalWidth > 0) {
    const imgAspect = avatarImg.naturalWidth / Math.max(1, avatarImg.naturalHeight);
    const diam = discR * 2.02;
    let drawW = diam;
    let drawH = diam;
    if (imgAspect > 1) drawW = diam * imgAspect;
    else drawH = diam / imgAspect;
    ctx.drawImage(avatarImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    ctx.fillStyle = `rgb(${hubRgb[0]}, ${hubRgb[1]}, ${hubRgb[2]})`;
    ctx.fillRect(-discR, -discR, discR * 2, discR * 2);
  }

  // 外 16% 柔和边沿羽化融入当前皮肤主题色（对标 HoneycombCanvas.tsx line 1394）
  ctx.rotate(-coverAngle);
  const feather = ctx.createRadialGradient(0, 0, discR * 0.84, 0, 0, discR);
  feather.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  feather.addColorStop(1.0, rgbStr(glowRgb, borderStyle === 'waterWave' ? 0.28 : 0.18));
  ctx.fillStyle = feather;
  ctx.fillRect(-discR, -discR, discR * 2, discR * 2);

  if (edShift > 0.01) {
    ctx.fillStyle = `rgba(6, 7, 14, ${(0.10 * edShift).toFixed(3)})`;
    ctx.fillRect(-discR, -discR, discR * 2, discR * 2);
  }
  ctx.restore();

  // 4. 圆盘外缘柔和霓虹光环（双层叠加，4K 零 shadowBlur）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (glowIntensity > 0.05) {
    ctx.beginPath();
    ctx.arc(hubX, hubY, discR + 1.2, 0, TAU);
    ctx.strokeStyle = rgbStr(glowRgb, (0.26 + pulse * 0.28) * glowIntensity);
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(hubX, hubY, discR, 0, TAU);
  ctx.strokeStyle = rgbStr(
    glowRgb,
    borderStyle === 'hexagon' ? 0.45 + pulse * 0.45 : 0.30 + pulse * 0.36
  );
  ctx.lineWidth = borderStyle === 'hexagon' ? 1.6 : 1.25;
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

  // --- Pass A: 排版名单块 ---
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

  // --- Pass B: 星尘粒子主角立绘独立加色羽化合成 ---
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
  const { w, h, t, beat, assets, audioFeatures, lyric } = state;

  const s1 = DEMO_STAGE_PRESETS.stage1;
  const s2 = DEMO_STAGE_PRESETS.stage2;
  const edShift = smootherstep(SHIFT_START_T, SHIFT_END_T, t);
  const tSinceStart = Math.max(0, t - SCENE_START_T);
  const tActive = dampedMonotonicTime(t, DISC_BRAKE_START_T, DISC_BRAKE_DUR);
  const tDiscSpin = dampedMonotonicTime(t, DISC_SPIN_BRAKE_START_T, DISC_SPIN_BRAKE_DUR);
  const phasePalette = resolveLovePhasePalette(t, edShift);
  const motionGain = 1 - smootherstep(205.15, 205.82, t);
  const hexMotionGain = 1 - smootherstep(205.55, 207.90, t);
  const masterFade = 1 - smootherstep(FINAL_FADE_START_T, FINAL_FADE_END_T, t);

  // 优先加载 music_image.png 作为封面图
  const avatarImg = assets?.music_image || assets?.honeycomb_avatar || assets?.gemini_fisheye_crt_img || null;
  const coverTheme = extractCoverThemeSync(avatarImg);

  // 解析并平滑融合两阶段的 Demo 主题色板
  const theme1 = resolveDemoTheme(s1, coverTheme, tActive);
  const theme2 = resolveDemoTheme(s2, coverTheme, tActive);
  const theme = {
    glowRgb: lerpRgb(theme1.glowRgb, theme2.glowRgb, edShift),
    secondaryRgb: lerpRgb(theme1.secondaryRgb, theme2.secondaryRgb, edShift),
    accentRgb: lerpRgb(theme1.accentRgb, theme2.accentRgb, edShift),
    bgRgb: lerpRgb(theme1.bgRgb, theme2.bgRgb, edShift),
    hubRgb: lerpRgb(theme1.hubRgb, theme2.hubRgb, edShift),
  };

  // 1. 纯净深邃哑光底色（177.50s 接力纯黑 #020308 -> Demo 封面协调深色底 -> 209.2–211.35s 归回纯黑 #020308）
  const bgLift = smoothstep(177.55, 179.20, t) * (1 - smootherstep(207.20, 209.80, t));
  const bgRgb = lerpRgb([2, 3, 8], theme.bgRgb, bgLift);
  ctx.fillStyle = `rgb(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]})`;
  ctx.fillRect(0, 0, w, h);

  if (masterFade <= 0.002) return;

  // 2. 两阶段数值滑块平滑插值（100% 对齐 Demo VisualizerSettings 字段）
  const hexScale = lerp(s1.hexScale, s2.hexScale, edShift);
  const coverScale = lerp(s1.coverScale, s2.coverScale, edShift);
  const gridGap = lerp(s1.gridGap, s2.gridGap, edShift);
  const radialDecay = lerp(s1.radialDecay, s2.radialDecay, edShift);
  const ignitionThreshold = lerp(s1.ignitionThreshold, s2.ignitionThreshold, edShift);
  const sensitivity = lerp(s1.sensitivity, s2.sensitivity, edShift);
  const dynamicContrast = lerp(s1.dynamicContrast, s2.dynamicContrast, edShift);
  const particleDensity = lerp(s1.particleDensity, s2.particleDensity, edShift);
  const coverSpinSpeed = lerp(s1.coverSpinSpeed, s2.coverSpinSpeed, edShift);
  const borderOpacity = lerp(s1.borderOpacity, s2.borderOpacity, edShift);
  const glowIntensity = lerp(s1.glowIntensity, s2.glowIntensity, edShift);
  const effectMode = edShift < 0.5 ? s1.effectMode : s2.effectMode;
  const coverBorderStyle = edShift < 0.5 ? s1.coverBorderStyle : s2.coverBorderStyle;

  // 开场星环波前与拉远（T3: 177.50s 精确为 0 像素级无缝承接前幕圆形星核，177.52–178.55s 顺着冰蓝星环由内向外逐圈唤醒）
  const revealFrac = clamp(tSinceStart / 1.05, 0, 1);
  const revealRadius = lerp(-2.2, 23.0, easeOutCubic(revealFrac));
  const wakeOn = smoothstep(0.0, 0.08, tSinceStart);
  const openZoom = lerp(1.12, 1.0, easeOutExpo(clamp(tSinceStart / 3.8, 0, 1)));

  // 终局逐圈熄灭（205.40–207.95s：随 EXECUTION. 由外向内优雅逐圈暗灭，绝不瞬间断电）
  const isExtinguishing = t >= EXEC_HIT_T;
  const extProgress = isExtinguishing ? smootherstep(EXEC_HIT_T, 207.95, t) : 0;
  const extRadius = lerp(9.5, -2.5, extProgress);

  // 封面与蜂窝原点（177.50s 精确重合 0.50w/0.50h 承接星核 -> 缓移至 s1.coverOffset -> C² 移至 s2.coverOffset）
  const aliveDriftGain = (1 - smootherstep(205.10, 206.00, t)) * smoothstep(177.75, 179.50, t);
  const driftX = Math.sin(t * 0.37) * 2.8 * aliveDriftGain;
  const driftY = Math.cos(t * 0.29) * 1.8 * aliveDriftGain;
  const startSettle = smoothstep(177.70, 179.60, t);
  const curOffsetX = lerp(s1.coverOffsetX * startSettle, s2.coverOffsetX, edShift);
  const curOffsetY = lerp(s1.coverOffsetY * startSettle, s2.coverOffsetY, edShift);
  const hubX = w * (0.50 + curOffsetX) + driftX;
  const hubY = h * (0.50 + curOffsetY) + driftY;

  // 1:1 Demo 独立双层几何比例（HoneycombCanvas.tsx lines 327-409）
  const baseUnitSize = Math.max(15, Math.min(35, Math.min(w / 51.0, h / 30.5)));
  const hexUnitSize = baseUnitSize * hexScale * openZoom;
  const gapPx = Math.min(gridGap * clamp(hexScale, 0.72, 1.35) * openZoom, hexUnitSize * 0.45);
  const rCell = Math.max(3.5, hexUnitSize - gapPx / SQRT3);
  const cullMargin = rCell * 2.2;

  const waveTable = buildRadialWaveTable(audioFeatures, tActive, beat, hexMotionGain, sensitivity, dynamicContrast);
  const centerWave = waveTable[0];

  const beatCoverScale = 1 + centerWave.beatPulse * 0.022;
  // V2.0 T3 封面结晶展开（177.52s – 178.28s：0.78 -> 1.00 平滑 easeOutCubic 光圈展开，无生硬过冲弹簧回弹）
  const uDisc = clamp((t - 177.52) / 0.76, 0, 1);
  const discRevealScale = lerp(0.78, 1.00, easeOutCubic(uDisc));
  const hubApothem = HUB_POINTY_APOTHEM_UNITS * baseUnitSize * coverScale * discRevealScale * openZoom;
  const hubHexR = (hubApothem * 2) / SQRT3;
  const discR = hubApothem * 0.85 * beatCoverScale;
  const discUnits = discR / Math.max(1, hexUnitSize);
  const maxReachPx = baseUnitSize * 18.0;

  // 2b. 模块 A：星海景深背景层（哑光底色之上、蜂窝暗格线之下）
  drawCosmicDepthBackdrop(ctx, w, h, t, tActive, centerWave, edShift, masterFade);

  // 3. 柔和封面协调环境光晕（直接受 glowIntensity 控制）
  const auraReveal = smoothstep(177.52, 178.65, t) * (1 - smootherstep(205.60, 208.40, t));
  if (glowIntensity > 0.02 && auraReveal > 0.005) {
    const auraR = hubHexR * (2.8 + centerWave.bass * 0.85);
    const aura = ctx.createRadialGradient(hubX, hubY, hubHexR * 0.4, hubX, hubY, auraR);
    const auraInnerRgb = lerpRgb(theme.glowRgb, phasePalette.warm, 0.52);
    const auraOuterRgb = lerpRgb(theme.secondaryRgb, phasePalette.cool, 0.52);
    aura.addColorStop(0.0, rgbStr(auraInnerRgb, (0.13 + centerWave.bass * 0.11) * glowIntensity * auraReveal * masterFade));
    aura.addColorStop(0.48, rgbStr(auraOuterRgb, (0.055 + centerWave.mid * 0.06) * glowIntensity * auraReveal * masterFade));
    aura.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);
  }

  // 4. 底层连续 Flat-Top 蜂窝矩阵（1:1 Demo 物理与 5 种动效模式）
  const cells = getHexCells();
  const customSet1 = s1.maskPreset === 'custom' ? getCustomMaskSet(s1.customMaskKeys) : null;
  const customSet2 = s2.maskPreset === 'custom' ? getCustomMaskSet(s2.customMaskKeys) : null;

  // 1:1 复刻 Demo 真实鼓点触发涟漪（取代每拍无条件 easeOutCubic 3倍初速频闪）
  const agcTrack = getDemoAgcTrack(audioFeatures);
  const activeRipples = [];
  if (agcTrack && agcTrack.ripples && agcTrack.ripples.length > 0) {
    const rips = agcTrack.ripples;
    for (let rIdx = 0; rIdx < rips.length; rIdx++) {
      const rp = rips[rIdx];
      const age = tActive - rp.t0;
      if (age < 0) break;
      if (age < 2.0) {
        activeRipples.push({
          radius: 1.6 + age * rp.speed,
          strength: rp.amp * Math.max(0, 1 - age * 0.55) * hexMotionGain,
        });
      }
    }
  }

  const gridOverallReveal = smoothstep(177.52, 178.60, t) * masterFade;
  const gridExtinguishFade = 1 - smootherstep(207.80, 209.80, t);
  const guardStartPx = w * (s2.rightGuardStartFrac ?? 0.43);
  const guardEndPx = w * (s2.rightGuardEndFrac ?? 0.495);

  // 第四句后半段 190.10s–192.18s (TWILIGHT_LOCK: "I am trapped in LOVE"): 外圈柔和压暗、内圈向心核收紧提亮
  const lockU = smootherstep(190.10, 191.85, t) * (1 - smootherstep(192.15, 192.85, t));

  const activeTiles = [];

  ctx.save();
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const x = hubX + c.nx * hexUnitSize;
    const y = hubY + c.ny * hexUnitSize;

    if (x < -cullMargin || x > w + cullMargin || y < -cullMargin || y > h + cullMargin) {
      continue;
    }

    // 右侧落幕文字区哑光底纹渐弱保护排版对比度；T3 顺着星环冲击波由内而外逐圈唤醒暗格（177.50s 首帧为 0，杜绝中心六边形跳变）
    const gridWake = tSinceStart < 1.30 ? smoothstep(c.dist - 2.4, c.dist + 0.85, revealRadius * 1.18) * wakeOn : 1.0;
    const rightDamp = smoothstep(w * 0.45, w * 0.53, x) * edShift;
    const bgLineAlpha =
      lerp(borderOpacity, Math.min(0.022, borderOpacity * 0.4), rightDamp) *
      gridOverallReveal *
      gridWake *
      gridExtinguishFade;

    if (bgLineAlpha > 0.004) {
      traceFlatHex(ctx, x, y, rCell);
      ctx.strokeStyle = `rgba(255, 255, 255, ${bgLineAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }

    // 动态区域遮罩（在 stage1.maskPreset 与 stage2.maskPreset 之间丝滑过渡，阶段二叠加右侧字幕安全隔离墙）
    // 阶段一/二保留圆盘紧邻 Ring 2 完整饱满度（与 Demo 参考图完全一致），开场 0.35s 内屏蔽圆盘正后方内圈避免未成形时出现白六边形跳变，终局圆盘淡出阶段(207.2–208.2s)同理防透底
    const m1 = isCellInMaskPreset(c, s1.maskPreset, customSet1) ? 1.0 : 0.0;
    const m2 = isCellInMaskPreset(c, s2.maskPreset, customSet2) ? 1.0 : 0.0;
    const rightGuard = 1 - smoothstep(guardStartPx, guardEndPx, x) * edShift;
    const introInnerHide = 1 - smoothstep(177.78, 178.22, t);
    const finaleInnerHide = smoothstep(207.2, 208.2, t);
    const innerHide = Math.max(introInnerHide, finaleInnerHide);
    const hubClearance = lerp(1.0, smoothstep(discUnits * 0.92, discUnits * 1.18, c.dist), innerHide);
    const regionAllowance = lerp(m1, m2 * rightGuard, edShift) * hubClearance;

    const wakeMask =
      tSinceStart < 1.35 ? smoothstep(c.dist - 2.1, c.dist + 0.55, revealRadius) * wakeOn : 1.0;
    const wakeWaveFlare =
      tSinceStart < 1.35
        ? Math.exp(-Math.pow((c.dist - revealRadius) / 1.45, 2)) * (1 - revealFrac * 0.35) * wakeOn
        : 0;
    const extMask = isExtinguishing
      ? smoothstep(c.dist - 1.5, c.dist + 1.35, extRadius)
      : 1.0;
    const extEmber = isExtinguishing
      ? Math.exp(-Math.pow((c.dist - extRadius) / 1.25, 2)) * (1 - extProgress * 0.5) * 0.36
      : 0;

    if (regionAllowance * wakeMask * extMask * masterFade <= 0.008) {
      continue;
    }

    // 1:1 Demo 真实径向距离衰减与延迟音频采样（HoneycombCanvas.tsx lines 539-630）
    const distPx = Math.hypot(x - hubX, y - hubY);
    const effectiveEdgePx = Math.max(0, distPx - hubApothem * 0.65);
    const rawNormDist = effectiveEdgePx / maxReachPx;
    const waveDistUnits = distPx / Math.max(12, baseUnitSize);

    const slotIdx = Math.min(waveTable.length - 1, Math.round((effectiveEdgePx / Math.max(12, baseUnitSize)) * 1.15) + c.cellLag);
    const sw = waveTable[slotIdx];

    // 星点错落单格呼吸波（各格带独立增益与微错峰相位，打破同心圆齐步走）
    const breathWave = 0.76 + 0.24 * Math.sin(tActive * 1.65 - waveDistUnits * 0.45 + c.phaseOffset);
    const cellWeight = c.clusterWeight * c.cellGain;

    const bandEnergy = sw.bass * c.wBass + sw.mid * c.wMid + sw.high * c.wHigh;
    const bandAfterglow = sw.afterglowB * c.wBass + sw.afterglowM * c.wMid + sw.afterglowH * c.wHigh;
    const bandSlow = sw.slowB * c.wBass + sw.slowM * c.wMid + sw.slowH * c.wHigh;

    const rawSignal = bandEnergy * cellWeight * breathWave;
    const rawAfterglow = bandAfterglow * cellWeight * breathWave;
    const rawSlow = bandSlow * cellWeight * breathWave;

    // 拉开“静默收缩 ↔ 波峰推出心形边缘”的呼吸动态范围
    const baseAttenuation = Math.exp(-rawNormDist * radialDecay * 2.15);
    const beatReachBoost = 0.78 + sw.beatSmooth * 0.68 + sw.rms * 0.42;
    const innerBeatRadiusPx = hubHexR * 1.48;
    const innerBeat =
      distPx < innerBeatRadiusPx
        ? centerWave.beatSmooth * 0.28 * (1 - distPx / innerBeatRadiusPx)
        : 0;

    // 真实鼓点触发线性涟漪（在强拍把心形外缘自然“推”亮）
    let waveSurge = 0;
    for (let rIdx = 0; rIdx < activeRipples.length; rIdx++) {
      const rp = activeRipples[rIdx];
      const dR = Math.abs(waveDistUnits - rp.radius);
      if (dR < 4.5) {
        const g = Math.exp(-Math.pow(dR / 1.85, 2)) * rp.strength;
        if (g > waveSurge) waveSurge = g;
      }
    }
    waveSurge = clamp(waveSurge * Math.min(1, baseAttenuation * 1.48) * cellWeight, 0, 1);

    // 第四句后半段 TWILIGHT_LOCK：外圈柔和收暗、内圈向心核微亮拥抱
    const outerLockFade = lockU > 0.004 ? lerp(1.0, 0.34, smoothstep(0.28, 0.72, rawNormDist) * lockU) : 1.0;
    const innerLockBoost = lockU > 0.004 ? (1 - smoothstep(0.08, 0.34, rawNormDist)) * lockU * 0.32 : 0;

    const energy = clamp(
      rawSignal * baseAttenuation * beatReachBoost + innerBeat + wakeWaveFlare * 0.82 + innerLockBoost,
      0,
      1.05
    );
    const baseAfterglow = clamp(
      Math.max(energy, rawAfterglow * baseAttenuation * beatReachBoost, waveSurge * 0.78),
      0,
      1.05
    );
    const slowEnvelope = clamp(Math.max(rawSlow * baseAttenuation * beatReachBoost, baseAfterglow * 0.90, waveSurge * 0.72), 0, 1.05);

    // 抬高外圈熄灭斜率与底噪门槛：平缓拍时外缘自然隐入暗底，高潮波峰时推出完整心形
    const onThreshold = ignitionThreshold + Math.min(1.4, rawNormDist) * 0.24;
    const offThreshold = onThreshold * 0.56;
    const triggerLevel = Math.max(energy, slowEnvelope);

    let litFade = smoothstep(offThreshold, onThreshold * 1.12, triggerLevel);
    if (wakeWaveFlare > 0.12) {
      litFade = Math.max(litFade, clamp(wakeWaveFlare * 1.25, 0, 1));
    }
    const afterglow = clamp(baseAfterglow + extEmber * litFade, 0, 1.05);
    litFade *= regionAllowance * wakeMask * extMask * outerLockFade * masterFade;

    if (litFade <= 0.01) continue;

    // 四句情绪色温“由内向外晕开的径向波前”（内圈先染新色，外缘晚 ~0.48s 跟上，与句首星尘光环呼应）
    const radialColorLag = clamp((distPx - hubApothem * 0.55) / Math.max(1, maxReachPx * 0.72), 0, 1) * 0.48;
    const cellPalette = edShift < 0.99 ? resolveLovePhasePalette(t - radialColorLag, edShift) : phasePalette;
    const normGrad = clamp((distPx - hubApothem * 0.45) / (maxReachPx * 0.88), 0, 1);
    const colorGradPos = clamp(normGrad * 0.62 + c.colorBias * 0.42 + Math.sin(c.angle * 2) * 0.08, 0, 1);
    const phaseMix = lerp(0.68, 0.46, edShift);
    const coolTone = lerpRgb(theme.glowRgb, cellPalette.cool, phaseMix);
    const warmTone = lerpRgb(theme.secondaryRgb, cellPalette.warm, phaseMix);
    let baseRgb = lerpRgb(warmTone, coolTone, colorGradPos);
    const highlightDrive = Math.max(energy, afterglow * 0.85);
    if (highlightDrive > 0.60) {
      baseRgb = lerpRgb(baseRgb, cellPalette.peak, clamp((highlightDrive - 0.60) / 0.40, 0, 1) * 0.48);
    }
    if (innerLockBoost > 0.04) {
      baseRgb = lerpRgb(baseRgb, [242, 146, 214], clamp(innerLockBoost * 0.65, 0, 0.42));
    }
    if (wakeWaveFlare > 0.28) {
      baseRgb = lerpRgb(baseRgb, [255, 242, 248], clamp(wakeWaveFlare * 0.72, 0, 0.72));
    }

    const activeLevel = clamp(Math.max(energy * 0.94, afterglow * 0.68) + waveSurge * 0.18, 0, 1);

    activeTiles.push({
      c,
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

  // 4a. 模块 C：左右留白“爱之公式 / 代码残影”（蜂窝暗格层之上、高亮蜂窝色块之下，192.18s 后彻底清零）
  drawLoveFormulaEtchings(ctx, w, h, t, centerWave, masterFade);

  // 4b. Pass 1: 4K 极速预烘焙加色霓虹辉光层（受 glowIntensity 直接控制）
  if (glowIntensity > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < activeTiles.length; i++) {
      const it = activeTiles[i];
      const gd = it.activeLevel * it.litFade;
      if (gd < 0.26) continue;
      const glowHex = quantHexForAtlas(it.baseRgb);
      const glowAlpha = clamp((gd - 0.22) * 0.44 * glowIntensity, 0, 0.30);
      // 使用 soft=false 命中 729 色不可变单纹理 SHARP_ATLAS（杜绝 Skia 动态图集重排导致的跨帧 1-LSB 差异；核心被上层六边形覆盖，外缘呈现丝滑辉光）
      stampGlow(ctx, it.x, it.y, rCell * (1.85 + gd * 0.75), glowHex, glowAlpha, false);
    }
    ctx.restore();
  }

  // 4c. Pass 2: 分发 5 种原版 Demo 平面动效模式（flat / nested / trisplit / ripple / circuit）
  ctx.save();
  for (let i = 0; i < activeTiles.length; i++) {
    const it = activeTiles[i];
    const { c, x, y, baseRgb, activeLevel, energy, afterglow, litFade, waveSurge, wakeWaveFlare } = it;

    traceFlatHex(ctx, x, y, rCell);
    ctx.strokeStyle = rgbStr(baseRgb, Math.max(borderOpacity, (0.12 + afterglow * 0.34) * litFade));
    ctx.lineWidth = 0.85;
    ctx.stroke();

    if (effectMode === 'nested') {
      const innerR = rCell * (0.16 + energy * 0.82);
      const stepRgb = energy > 0.72 ? theme.accentRgb : energy > 0.36 ? theme.secondaryRgb : theme.glowRgb;
      const fillRgb = lerpRgb(baseRgb, stepRgb, 0.5);
      traceFlatHex(ctx, x, y, innerR);
      ctx.fillStyle = rgbStr(fillRgb, (0.08 + energy * 0.84) * litFade);
      ctx.fill();
      if (afterglow > 0.26) {
        traceFlatHex(ctx, x, y, rCell * Math.min(0.98, 0.2 + afterglow * 0.78));
        ctx.strokeStyle = rgbStr(fillRgb, (0.22 + afterglow * 0.58) * litFade);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    } else if (effectMode === 'trisplit') {
      const activeFacets = energy * 6.3;
      const spinStep = Math.floor(tActive * (1.8 + centerWave.mid * 3.2) + c.triSeed) % 6;
      const rr = rCell * 0.95;
      for (let f = 0; f < 6; f++) {
        const idx = (f + spinStep) % 6;
        const fs = clamp(activeFacets - f, 0, 1);
        if (fs <= 0.05) continue;
        const fRgb = f % 3 === 0 ? theme.glowRgb : f % 3 === 1 ? theme.secondaryRgb : theme.accentRgb;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + FLAT_HEX_COS[idx] * rr, y + FLAT_HEX_SIN[idx] * rr);
        ctx.lineTo(x + FLAT_HEX_COS[(idx + 1) % 6] * rr, y + FLAT_HEX_SIN[(idx + 1) % 6] * rr);
        ctx.closePath();
        ctx.fillStyle = rgbStr(fRgb, (0.10 + fs * 0.82) * litFade);
        ctx.fill();
        ctx.strokeStyle = 'rgba(6, 9, 16, 0.55)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
    } else if (effectMode === 'ripple') {
      const combined = clamp(waveSurge * 0.88 + energy * 0.42, 0, 1);
      const waveRgb = waveSurge > 0.45 ? lerpRgb(theme.glowRgb, theme.accentRgb, waveSurge) : baseRgb;
      const quant = Math.ceil(combined * 4) / 4;
      traceFlatHex(ctx, x, y, rCell * (0.56 + combined * 0.44));
      ctx.fillStyle = rgbStr(waveRgb, (0.06 + quant * 0.84) * litFade);
      ctx.fill();
      if (waveSurge > 0.22) {
        traceFlatHex(ctx, x, y, rCell);
        ctx.strokeStyle = rgbStr(waveRgb, (0.30 + waveSurge * 0.65) * litFade);
        ctx.lineWidth = 1.45;
        ctx.stroke();
      }
    } else if (effectMode === 'circuit') {
      traceFlatHex(ctx, x, y, rCell * 0.88);
      ctx.fillStyle = rgbStr(baseRgb, (0.03 + energy * 0.22) * litFade);
      ctx.fill();
      if (energy > 0.16) {
        const litEdges = clamp(Math.round(energy * 6.2), 1, 6);
        const startEdge = Math.floor(tActive * 3.8 + c.ring + c.triSeed) % 6;
        ctx.strokeStyle = rgbStr(baseRgb, (0.42 + energy * 0.58) * litFade);
        ctx.lineWidth = 1.5 + energy * 1.1;
        ctx.lineCap = 'round';
        for (let k = 0; k < litEdges; k++) {
          const idx = (startEdge + k) % 6;
          const x1 = x + FLAT_HEX_COS[idx] * rCell;
          const y1 = y + FLAT_HEX_SIN[idx] * rCell;
          const x2 = x + FLAT_HEX_COS[(idx + 1) % 6] * rCell;
          const y2 = y + FLAT_HEX_SIN[(idx + 1) % 6] * rCell;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    } else {
      // 默认：Demo 'flat' 极简呼吸色块
      const breathScale = (0.58 + Math.pow(activeLevel, 0.78) * 0.42) * (0.82 + 0.18 * litFade);
      const tileR = rCell * breathScale;
      let tileRgb = baseRgb;
      if (activeLevel > 0.68) {
        tileRgb = lerpRgb(baseRgb, [255, 255, 255], ((activeLevel - 0.68) / 0.32) * 0.28);
      }
      const fillAlpha = litFade * (0.10 + Math.pow(activeLevel, 1.02) * 0.84);
      traceFlatHex(ctx, x, y, tileR);
      ctx.fillStyle = rgbStr(tileRgb, fillAlpha);
      ctx.fill();

      if (activeLevel * litFade > 0.48) {
        traceFlatHex(ctx, x, y, tileR * 0.86);
        ctx.strokeStyle = `rgba(255, 255, 255, ${((activeLevel * litFade - 0.48) * 0.44).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      if ((afterglow > energy + 0.06 && afterglow * litFade > 0.14) || waveSurge > 0.24 || wakeWaveFlare > 0.20) {
        traceFlatHex(ctx, x, y, rCell);
        const frameA = Math.max((afterglow - energy * 0.55) * 0.72, waveSurge * 0.62, wakeWaveFlare * 0.78);
        ctx.strokeStyle = rgbStr(theme.accentRgb, clamp(frameA * litFade, 0, 0.76));
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // 5. 确定性平面几何微粒（严格受 Demo particleDensity 0–1.5 控制，最多 96 颗）
  const motes = getMoteSeeds();
  const targetMotes = Math.min(motes.length, Math.floor(64 * clamp(particleDensity, 0, 1.5)));
  const moteVis = smoothstep(177.90, 179.40, t) * (1 - smootherstep(205.50, 208.50, t)) * masterFade;
  if (moteVis > 0.01 && targetMotes > 0) {
    ctx.save();
    for (let i = 0; i < targetMotes; i++) {
      const m = motes[i];
      const life = ((tActive * m.speed + m.seedPhase) % 1 + 1) % 1;
      const startR = discR * 1.25;
      const travel = easeOutCubic(life) * m.maxTravel * lerp(1.0, 0.74, edShift);
      const mx = hubX + Math.cos(m.spawnAngle) * startR + Math.cos(m.moveAngle) * travel;
      const my = hubY + Math.sin(m.spawnAngle) * startR + Math.sin(m.moveAngle) * travel;

      if (edShift > 0.20 && mx > guardEndPx) continue;

      const fade = Math.sin(life * Math.PI);
      const col = m.colorSlot === 0 ? theme.glowRgb : m.colorSlot === 1 ? theme.secondaryRgb : theme.accentRgb;
      const a = fade * m.baseAlpha * (0.72 + centerWave.rms * 0.58) * moteVis;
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

  // 6. 中心旋转封面圆盘 + Demo 4 皮肤（177.52s – 178.28s 随中心星核化开结晶浮现）
  const discIn = smootherstep(177.52, 178.24, t);
  const discOut = 1 - smootherstep(207.80, 209.60, t);
  const discAlpha = discIn * discOut * masterFade;

  drawCenterAvatarHub(ctx, {
    hubX,
    hubY,
    hubApothem,
    discR,
    borderStyle: coverBorderStyle,
    coverSpinSpeed,
    glowIntensity,
    tActive,
    tDiscSpin,
    audioFeatures,
    beat,
    theme,
    discAlpha,
    motionGain,
    edShift,
    avatarImg,
  });

  // 7. V2.0 T3 星核绽放：冰蓝-薰衣草星环冲击波 + 36 颗星尘碎点 + 星核光晕柔和化开（177.50s – 179.20s）
  drawStarCoreBloomT3(ctx, w, h, t, masterFade);

  // 7b. Stage 1 后三句句首重音触发的轻量星尘散射（181.20s / 184.90s / 188.60s）
  drawBeatStardustPulses(ctx, w, h, hubX, hubY, discR, t, phasePalette, masterFade);

  // 8. 阶段二 A：右侧电影落幕竖向滚动（193.40s – 205.20s，占位名单 + gemini_fullbody 星尘全息）
  drawRightCreditsRoll(ctx, w, h, t, beat, assets);

  // 9. 阶段二 B：终局 `EXECUTION.` 定格落款 + 暖金 ECG 双跳归平（205.40s – 211.91s）
  drawExecutionFinale(ctx, w, h, t, masterFade);

  // 10. 模块 B：世界观延续·极克制微 HUD（最顶层，177.90s 入场，192.20s 彻底归零，零污染 Stage 2）
  drawLoveBridgeMicroHud(ctx, w, h, t, tActive, centerWave, lyric, masterFade);

  // 11. Stage 1 纯英文音乐播放器双行滚动字幕（177.50s – 192.60s，上一句上推淡化 + 当前句高亮）
  drawLoveBridgeRollingLyrics(ctx, w, h, t, phasePalette, masterFade);
}
