/**
 * Nano Banana 3 概念原画 -> 确定性纯数学资产提取管线
 * 将 assets/concepts/ 中的纯黑背景高对比度原画自动转换为：
 *   1. Hilbert 曲线排序的亮度/色彩加权点云 JSON（5,000 点异色双瞳 / 4,500 点仿生具身之手）
 *   2. 等弧长 N=512 采样 -> 64 阶复数傅里叶轮廓系数 JSON（Gemini 娘猫耳侧影 / 小鱼干）
 *   3. 清单文件 src/assets/extracted/manifest.json（前端零 404 按需加载）
 *
 * 用法：
 *   npm run assets:extract
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { findLocalBrowser } from './chrome-finder.mjs';
import { clamp, createRng, hilbertIndex, lerp, TAU } from '../src/engine/math.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(__dirname, '..');
const CONCEPTS_DIR = path.join(PROJECT_ROOT, 'assets', 'concepts');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'src', 'assets', 'extracted');
const IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.svg'];

// 与 src/engine/theme.js 保持一致的核心调色盘索引
const PALETTE_RGB = [
  { hex: '#E2EEFF', r: 226, g: 238, b: 255 }, // 0: silverWhite
  { hex: '#3CF2FF', r: 60, g: 242, b: 255 },  // 1: phosphorCyan
  { hex: '#5B7CFF', r: 91, g: 124, b: 255 },  // 2: starBlue
  { hex: '#8E5BFF', r: 142, g: 91, b: 255 },  // 3: auroraViolet
  { hex: '#FF3E9D', r: 255, g: 62, b: 157 },  // 4: eyeMagenta
  { hex: '#FFC94A', r: 255, g: 201, b: 74 },  // 5: eyeGold
];

const ASSET_SPECS = [
  {
    key: 'gemini_eyes',
    baseName: 'gemini_eyes',
    type: 'point_cloud',
    outFile: 'gemini_eyes_cloud.json',
    count: 5000,
    seed: 20260409,
    maxWidth: 960,
    threshold: 20,
    profile: 'gemini_eyes',
  },
  {
    key: 'embodied_hand',
    baseName: 'embodied_hand',
    type: 'point_cloud',
    outFile: 'embodied_hand_cloud.json',
    count: 4500,
    seed: 20260724,
    maxWidth: 960,
    threshold: 20,
    profile: 'embodied_hand',
  },
  {
    key: 'gemini_portrait',
    baseName: 'gemini_portrait',
    type: 'point_cloud',
    outFile: 'gemini_portrait_cloud.json',
    count: 6000,
    seed: 20260512,
    maxWidth: 960,
    threshold: 18,
    profile: 'gemini_portrait',
  },
  {
    key: 'gemini_fullbody',
    baseNames: ['gemini_fullbody', 'gemini_reference'],
    type: 'point_cloud',
    outFile: 'gemini_fullbody_cloud.json',
    count: 7200,
    seed: 20260818,
    maxWidth: 760,
    threshold: 22,
    bgMode: 'white',
    profile: 'gemini_fullbody',
  },
  {
    key: 'gemini_silhouette',
    baseNames: ['gemini_silhouette', 'gemini_portrait'],
    type: 'fourier_contour',
    outFile: 'gemini_silhouette_fourier.json',
    sampleCount: 512,
    maxHarmonics: 64,
    maxWidth: 768,
    threshold: 24,
    fillInterior: true,
    targetRadius: 235,
  },
  {
    key: 'dried_fish',
    baseName: 'dried_fish',
    type: 'fourier_contour',
    outFile: 'dried_fish_fourier.json',
    sampleCount: 512,
    maxHarmonics: 64,
    maxWidth: 768,
    threshold: 28,
    targetRadius: 120,
  },
  // === V5.0 Multi-Pose 24,000-point Stardust Clouds (Scene 1) ===
  {
    key: 'stardust_curled',
    baseName: 'stardust_curled',
    type: 'point_cloud',
    outFile: 'stardust_curled_cloud.json',
    count: 24000,
    seed: 20265001,
    maxWidth: 1024,
    threshold: 22,
    profile: 'stardust_pose',
    poseHint: 'curled',
  },
  {
    key: 'stardust_portrait',
    baseName: 'stardust_portrait',
    type: 'point_cloud',
    outFile: 'stardust_portrait_cloud.json',
    count: 24000,
    seed: 20265002,
    maxWidth: 1024,
    threshold: 22,
    profile: 'stardust_pose',
    poseHint: 'portrait',
  },
  {
    key: 'stardust_chair',
    baseName: 'stardust_chair',
    type: 'point_cloud',
    outFile: 'stardust_chair_cloud.json',
    count: 24000,
    seed: 20265003,
    maxWidth: 1280,
    threshold: 22,
    profile: 'stardust_pose',
    poseHint: 'chair',
  },
  {
    key: 'stardust_sprint',
    baseName: 'stardust_sprint',
    type: 'point_cloud',
    outFile: 'stardust_sprint_cloud.json',
    count: 24000,
    seed: 20265004,
    maxWidth: 1280,
    threshold: 22,
    profile: 'stardust_pose',
    poseHint: 'sprint',
  },
  // === V5.0 Scene 2: Fisheye CRT Ordered Vector Contours ===
  {
    key: 'fisheye_crt_contours',
    baseName: 'gemini_fisheye_crt',
    type: 'vector_contours',
    outFile: 'fisheye_crt_contours.json',
    maxWidth: 640,
    maxStrokes: 380,
    minVertices: 6,
    resampleStep: 1.85,
  },
  // === V5.0 Act VI Climax: 30,000-point First-Person 360° LiDAR SLAM Rooms ===
  {
    key: 'lidar_room_1',
    baseName: 'lidar_room_1_normal',
    type: 'point_cloud',
    outFile: 'lidar_room_1_cloud.json',
    count: 30000,
    seed: 20266001,
    maxWidth: 960,
    threshold: 16,
    profile: 'lidar_room',
    roomVariant: 'normal',
  },
  {
    key: 'lidar_room_2',
    baseName: 'lidar_room_2_centered',
    type: 'point_cloud',
    outFile: 'lidar_room_2_cloud.json',
    count: 30000,
    seed: 20266002,
    maxWidth: 960,
    threshold: 16,
    profile: 'lidar_room',
    roomVariant: 'centered',
  },
  {
    key: 'lidar_room_3',
    baseName: 'lidar_room_3_gemini',
    type: 'point_cloud',
    outFile: 'lidar_room_3_cloud.json',
    count: 30000,
    seed: 20266003,
    maxWidth: 960,
    threshold: 16,
    profile: 'lidar_room',
    roomVariant: 'gemini',
  },
  // === V5.0 Act V Scene 5A: Dual-Figure Bent Glass Neon Tube Contours ===
  {
    key: 'neon_female_contour',
    baseName: 'neon_gemini_female',
    type: 'neon_contour',
    outFile: 'neon_female_contour.json',
    maxWidth: 576,
    padPx: 56,
    offsetPx: 17.0,
    smoothSigma: 5.5,
    resampleStep: 5.2,
    smoothPasses: 7,
    gapArcPx: 16.0,
    segmentCount: 4,
    gapPhaseOffset: 0.11,
  },
  {
    key: 'neon_male_contour',
    baseName: 'neon_gemini_male',
    type: 'neon_contour',
    outFile: 'neon_male_contour.json',
    maxWidth: 576,
    padPx: 56,
    offsetPx: 15.5,
    smoothSigma: 5.0,
    resampleStep: 5.2,
    smoothPasses: 7,
    gapArcPx: 15.0,
    segmentCount: 5,
    gapPhaseOffset: 0.08,
  },
  // === V5.0 Act V Scene 5B: Canonical Gemini-chan Chin-in-Hands Anime Neon Line-Art ===
  {
    key: 'neon_cat_lineart',
    baseName: 'neon_cat_lineart',
    type: 'neon_lineart',
    outFile: 'neon_cat_lineart.json',
    maxWidth: 640,
  },
];

function roundN(v, digits = 4) {
  const m = Math.pow(10, digits);
  return Math.round(v * m) / m;
}

function findConceptImage(baseNames) {
  if (!fs.existsSync(CONCEPTS_DIR)) return null;
  const list = Array.isArray(baseNames) ? baseNames : [baseNames];
  for (const name of list) {
    for (const ext of IMAGE_EXTS) {
      const candidate = path.join(CONCEPTS_DIR, `${name}${ext}`);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

function nearestPaletteIndex(r, g, b) {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < PALETTE_RGB.length; i++) {
    const p = PALETTE_RGB[i];
    const dr = r - p.r;
    const dg = g - p.g;
    const db = b - p.b;
    const d = dr * dr + dg * dg + db * db;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * 为像素打语义特征标签（驱动精准微光、捕光星芒与指尖光学涟漪对齐）
 */
function classifyPixelTag(profile, r, g, b, px, py, width, height) {
  const maxCh = Math.max(r, g, b);
  const minCh = Math.min(r, g, b);
  const sat = maxCh > 0 ? (maxCh - minCh) / maxCh : 0;

  if (profile === 'gemini_eyes') {
    // 0: lash_violet, 1: iris_magenta, 2: iris_gold, 3: catchlight_white
    if (minCh >= 220 && maxCh >= 242 && sat < 0.14) return 3;
    if (r > g + 30 && b >= 55 && px < width * 0.5) return 1;
    if (r > b + 36 && g > b + 16 && px >= width * 0.5) return 2;
    return 0;
  }

  if (profile === 'embodied_hand') {
    // 0: wireframe_cyan, 1: wireframe_violet, 2: fingertip_gold, 3: palm_magenta, 4: highlight_white
    if (r > b + 35 && g > b + 12 && r >= 110) return 2;
    if (r > g + 28 && b > g + 8 && r >= 100) return 3;
    if (minCh >= 205 && sat < 0.22) return 4;
    if (b > g + 16 && r > g + 4) return 1;
    return 0;
  }

  if (profile === 'gemini_portrait') {
    // 0: cyan_violet_hair_contour, 1: eye_magenta, 2: eye_gold, 3: star_hairpin_accent
    if (r > g + 35 && b >= 55 && px < width * 0.5) return 1;
    if (r > b + 38 && g > b + 16 && px >= width * 0.5 && px < width * 0.62) return 2;
    if (r > 180 && g > 170 && b > 120 && px >= width * 0.55) return 3;
    if (minCh >= 220 && sat < 0.16) return 3;
    return 0;
  }

  if (profile === 'gemini_fullbody') {
    // 0: luminous_hair_outline, 1: eye_magenta, 2: eye_gold, 3: star_gold_accent
    const inEyeBand = py > height * 0.11 && py < height * 0.21 && px > width * 0.42 && px < width * 0.62;
    if (inEyeBand && r > g + 30 && b > 55 && px < width * 0.53) return 1;
    if (inEyeBand && r > b + 30 && g > b + 15 && px >= width * 0.51) return 2;
    if (r > 195 && g > 175 && b < 145) return 3;
    return 0;
  }

  return 0;
}

/**
 * 泛洪标记外部背景区域（用于白底立绘抠图或中空线稿外轮廓实心化）
 */
function floodFillExterior(bgMask, w, h, seedBottom = true) {
  const ext = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryPush = (x, y) => {
    const idx = y * w + x;
    if (bgMask[idx] && !ext[idx]) {
      ext[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    if (seedBottom) tryPush(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) tryPush(x - 1, y);
    if (x < w - 1) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y < h - 1) tryPush(x, y + 1);
  }
  return ext;
}

/**
 * 将白底二次元立绘颜色映射为暗室光学发光色（暗蓝/黑描边转为星辉青蓝，保留蓝紫长发与异色双瞳真彩）
 */
function remapWhiteBgColorToOpticalGlow(r, g, b, sobel, tag) {
  if (tag === 1) return { r: 255, g: 64, b: 162 }; // 鲜活洋红左瞳
  if (tag === 2) return { r: 255, g: 204, b: 76 }; // 暖金右瞳
  if (tag === 3) return { r: 255, g: 214, b: 112 }; // 暖金星饰与锁链高光

  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const maxCh = Math.max(r, g, b);
  const minCh = Math.min(r, g, b);
  const sat = maxCh > 0 ? (maxCh - minCh) / maxCh : 0;

  // 偏暖肤色内部大幅降暗，仅保留微弱银青轮廓边缘，确保暗室通透不糊成一片白
  const isSkin = r > 205 && g > 170 && b > 150 && r > b + 15 && sat < 0.34;
  if (isSkin) {
    return {
      r: Math.round(135 + sobel * 90),
      g: Math.round(175 + sobel * 65),
      b: Math.round(255),
    };
  }

  // 深色藏青礼服/暗描边转化为深空光学星辉蓝紫发光丝
  if (lum < 95) {
    const t = clamp(lum / 95, 0, 1);
    return {
      r: Math.round(lerp(96, 148, t) + sobel * 45),
      g: Math.round(lerp(132, 185, t) + sobel * 40),
      b: 255,
    };
  }

  // 蓝紫渐层长发、粉紫发梢与白裙高光：提纯明度与饱和度以适配暗室加法混合
  const boost = lum < 170 ? 1.28 : 1.06;
  return {
    r: clamp(Math.round(r * boost), 40, 255),
    g: clamp(Math.round(g * boost), 40, 255),
    b: clamp(Math.round(b * boost + 18), 70, 255),
  };
}

/**
 * V5.0 多姿态 18,000 点星尘点云专用确定性提取器（固定索引分桶 + 纯黑留白 + 精准异色瞳/星芒分类）
 * 桶结构（严格 18,000 点，保证跨姿态变形呈现丝绸星河而非杂乱噪点）：
 *   - 0..599     (600 pts):  左眼洋红簇 (#FF3E9D)，按绕簇心极角排序
 *   - 600..1199  (600 pts):  右眼暖金簇 (#FFC94A)（sprint 含可见眼与星饰金光），按绕簇心极角排序
 *   - 1200..1799 (600 pts):  最高亮度 ✦ 四角星饰/高光峰，按绕质心极角排序
 *   - 1800..17999 (16200 pts): 其余轮廓/发丝/猫耳/猫尾/衣褶星尘，按 2D Hilbert 空间曲线排序
 */
function classifyStardustPoseTag(poseHint, r, g, b, luma, px, py, width, height) {
  const u = px / width;
  const v = py / height;
  const minCh = Math.min(r, g, b);
  const maxCh = Math.max(r, g, b);

  if (poseHint === 'curled') {
    const inEyeY = v >= 0.37 && v <= 0.485;
    if (inEyeY && u >= 0.35 && u <= 0.475 && r > 115 && r > g + 35 && b > 52) return 1;
    if (inEyeY && u >= 0.465 && u <= 0.565 && r > 135 && g > 95 && r > b + 40 && g > b + 16) return 2;
  } else if (poseHint === 'portrait') {
    const inEyeY = v >= 0.32 && v <= 0.485;
    if (inEyeY && u >= 0.24 && u <= 0.42 && r > 115 && r > g + 35 && b > 52) return 1;
    if (inEyeY && u >= 0.41 && u <= 0.61 && r > 135 && g > 95 && r > b + 40 && g > b + 16) return 2;
  } else if (poseHint === 'chair') {
    const inEyeY = v >= 0.225 && v <= 0.335;
    if (inEyeY && u >= 0.45 && u <= 0.522 && r > 105 && r > g + 32 && b > 48) return 1;
    if (inEyeY && u >= 0.515 && u <= 0.57 && r > 125 && g > 90 && r > b + 35 && g > b + 15) return 2;
  } else if (poseHint === 'sprint') {
    // 侧面奔跑特写：精准框定左上可见单眼瞳孔与睫毛，避免溢散成杂团
    const inEye = u >= 0.015 && u <= 0.072 && v >= 0.024 && v <= 0.145;
    if (inEye && r > 125 && r > g + 30 && b > 58) return 1;
    if (inEye && r > 135 && g > 105 && r > b + 24) return 2;
  }

  // 高亮度纯白/暖金 ✦ 四角星饰与高光峰值
  if (minCh >= 210 || (luma >= 216 && maxCh >= 238) || (r >= 236 && g >= 212 && b >= 150 && luma >= 205)) {
    return 3;
  }
  return 0;
}

function sampleBucketWeighted(pool, targetCount, rng, fallbackTag = 0) {
  // Efraimidis-Spirakis 降序取前 targetCount 个，不足时确定性亚像素过采样补齐
  const sorted = [...pool].sort((a, b) => b.esKey - a.esKey || a.idx - b.idx);
  const picked = [];
  const take = Math.min(targetCount, sorted.length);
  for (let i = 0; i < take; i++) {
    const c = sorted[i];
    picked.push({
      px: c.x + (rng() - 0.5) * 0.55,
      py: c.y + (rng() - 0.5) * 0.55,
      w: clamp(c.val, 0, 1),
      r: c.r,
      g: c.g,
      b: c.b,
      c: nearestPaletteIndex(c.r, c.g, c.b),
      tag: c.tag,
      srcIdx: c.idx,
    });
  }
  if (picked.length > 0) {
    let rep = 0;
    while (picked.length < targetCount) {
      const base = sorted[rep % sorted.length];
      rep++;
      const jitter = 0.85 + (rep % 3) * 0.25;
      picked.push({
        px: base.x + (rng() - 0.5) * jitter,
        py: base.y + (rng() - 0.5) * jitter,
        w: clamp(base.val, 0, 1),
        r: base.r,
        g: base.g,
        b: base.b,
        c: nearestPaletteIndex(base.r, base.g, base.b),
        tag: fallbackTag || base.tag,
        srcIdx: base.idx,
      });
    }
  }
  return { picked, overflow: sorted.slice(take) };
}

function extractStardustPoseCloudFromRgba(rgba, width, height, spec) {
  const { count = 24000, seed, threshold = 22, poseHint = 'portrait' } = spec;
  const rng = createRng(seed);

  const EYE_MAG_COUNT = 600;
  const EYE_GOLD_COUNT = 600;
  const STAR_PEAK_COUNT = 600;
  const BODY_COUNT = count - EYE_MAG_COUNT - EYE_GOLD_COUNT - STAR_PEAK_COUNT; // 22,200

  // 1. 预计算真实亮度图（用于 Sobel 边缘强度）
  const lumaMap = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const off = i * 4;
    lumaMap[i] = 0.2126 * rgba[off] + 0.7152 * rgba[off + 1] + 0.0722 * rgba[off + 2];
  }

  // 2. 严格采集高亮度星尘像素 (luma >= threshold)，按 luma^1.45 * (1 + 0.85 * sobel) 加权
  const magPool = [];
  const goldPool = [];
  const sprintGoldStarFallback = [];
  const starPool = [];
  const bodyPool = [];

  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    const v = y / height;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOff + x;
      const luma = lumaMap[idx];
      if (luma < threshold) continue;

      const u = x / width;
      // curled 原图极边缘存在微弱透视房角灰线，过滤外部微弱杂点以确保主体完美居中且粒子全聚焦于人物
      if (poseHint === 'curled' && (u < 0.16 || u > 0.90 || v > 0.96 || (v < 0.14 && u > 0.56 && u < 0.64 && luma < 75))) {
        continue;
      }

      const off = idx * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];

      const tl = lumaMap[idx - width - 1];
      const tc = lumaMap[idx - width];
      const tr = lumaMap[idx - width + 1];
      const ml = lumaMap[idx - 1];
      const mr = lumaMap[idx + 1];
      const bl = lumaMap[idx + width - 1];
      const bc = lumaMap[idx + width];
      const br = lumaMap[idx + width + 1];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const sobel = Math.min(1, Math.hypot(gx, gy) / 340);

      const normLuma = luma / 255;
      const maxCh = Math.max(r, g, b);
      const normVal = clamp(0.6 * normLuma + 0.4 * (maxCh / 255), 0, 1);

      const tag = classifyStardustPoseTag(poseHint, r, g, b, luma, x, y, width, height);
      // 强化 Sobel 边缘权重 (sobel^1.6)，让奔跑侧脸鼻唇/星袖/拳锋、椅背栅条、马丁靴与发束轮廓极致锐利！
      const edgeGain = 0.45 + 2.45 * Math.pow(sobel, 1.6);
      let importance = Math.pow(normLuma, 1.38) * edgeGain;
      if (tag === 1 || tag === 2) {
        importance = Math.pow(normVal, 1.2) * (1.15 + 1.35 * sobel);
      } else if (tag === 3) {
        importance = Math.pow(normLuma, 1.9) * (1.2 + 1.2 * sobel);
      }

      const rndU = Math.max(1e-12, rng());
      const esKey = Math.log(rndU) / Math.max(1e-6, importance);
      const cand = { idx, x, y, r, g, b, val: normVal, tag, esKey };

      if (tag === 1) {
        magPool.push(cand);
      } else if (tag === 2) {
        goldPool.push(cand);
      } else if (tag === 3) {
        starPool.push(cand);
      } else {
        bodyPool.push(cand);
      }

      // sprint 侧面构图：同步收集星饰暖金尖端候选，作为右眼金光桶的精细补充（仅聚焦亮星饰，保持清晰）
      if (poseHint === 'sprint' && tag !== 1 && tag !== 2 && u > 0.16 && r > 205 && g > 168 && r > b + 48 && g > b + 22) {
        sprintGoldStarFallback.push({ ...cand, tag: 2 });
      }
    }
  }

  // sprint 眼部暖金像素不足时，融合星饰金光高光点（保持可见眼为核心，金星饰作辅助光锚）
  if (poseHint === 'sprint' && goldPool.length < 220 && sprintGoldStarFallback.length > 0) {
    const need = Math.min(260, sprintGoldStarFallback.length);
    sprintGoldStarFallback.sort((a, b) => b.esKey - a.esKey || a.idx - b.idx);
    for (let i = 0; i < need; i++) {
      goldPool.push(sprintGoldStarFallback[i]);
    }
  }
  // 极端兜底保护：若某姿态某眼池为空，从最亮星饰点回退（绝不抛异常）
  const fallbackPool = starPool.length > 0 ? starPool : bodyPool;
  const safeMagPool = magPool.length > 0 ? magPool : fallbackPool;
  const safeGoldPool = goldPool.length > 0 ? goldPool : fallbackPool;
  const safeStarPool = starPool.length > 0 ? starPool : bodyPool;

  // 3. 按固定索引分桶抽样
  const magRes = sampleBucketWeighted(safeMagPool, EYE_MAG_COUNT, rng, 1);
  const goldRes = sampleBucketWeighted(safeGoldPool, EYE_GOLD_COUNT, rng, 2);
  const starRes = sampleBucketWeighted(safeStarPool, STAR_PEAK_COUNT, rng, 3);

  // 未进入 Top 600 的星饰高光像素回流至主体星尘池，确保发夹/袖口四角星保持高密度锐利感！
  const combinedBodyPool = bodyPool.concat(
    starRes.overflow.map((c) => ({ ...c, tag: 0 })),
    magRes.overflow.map((c) => ({ ...c, tag: 0 })),
    goldRes.overflow.map((c) => ({ ...c, tag: 0 }))
  );
  const bodyRes = sampleBucketWeighted(combinedBodyPool, BODY_COUNT, rng, 0);

  const allPicked = [...magRes.picked, ...goldRes.picked, ...starRes.picked, ...bodyRes.picked];

  // 4. 基于全部高亮度星尘精确计算等比归一化包围盒（严格零拉伸变形）
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of allPicked) {
    if (p.px < minX) minX = p.px;
    if (p.px > maxX) maxX = p.px;
    if (p.py < minY) minY = p.py;
    if (p.py > maxY) maxY = p.py;
  }
  const spanX = Math.max(1e-5, maxX - minX);
  const spanY = Math.max(1e-5, maxY - minY);
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const halfExtent = Math.max(spanX, spanY) * 0.5;

  const toNorm = (p, idx) => {
    const nx = clamp((p.px - minX) / spanX, 0, 1);
    const ny = clamp((p.py - minY) / spanY, 0, 1);
    return {
      x: (p.px - centerX) / halfExtent,
      y: (p.py - centerY) / halfExtent,
      w: p.w,
      r: p.r,
      g: p.g,
      b: p.b,
      c: p.c,
      tag: p.tag,
      h: hilbertIndex(nx, ny, 10),
      idx,
    };
  };

  const magNorm = magRes.picked.map(toNorm);
  const goldNorm = goldRes.picked.map(toNorm);
  const starNorm = starRes.picked.map(toNorm);
  const bodyNorm = bodyRes.picked.map(toNorm);

  // 5. 分桶空间序排序：眼部按绕眼心极角、星峰按绕质心极角、主体 16,200 点按 Hilbert 曲线排序
  const sortByPolar = (arr, cx, cy) => {
    arr.sort((a, b) => {
      const aa = Math.atan2(a.y - cy, a.x - cx);
      const ab = Math.atan2(b.y - cy, b.x - cx);
      return aa - ab || a.idx - b.idx;
    });
  };
  const magCen = weightedCentroid(magNorm) || { x: 0, y: 0 };
  const goldCen = weightedCentroid(goldNorm) || { x: 0, y: 0 };
  sortByPolar(magNorm, magCen.x, magCen.y);
  sortByPolar(goldNorm, goldCen.x, goldCen.y);
  sortByPolar(starNorm, 0, 0);
  bodyNorm.sort((a, b) => a.h - b.h || a.idx - b.idx);

  const finalPts = [...magNorm, ...goldNorm, ...starNorm, ...bodyNorm];

  // 6. 提取最高亮分散星饰峰（供渲染器叠加锐利几何四角星芒 ✦）
  const sortedStars = [...starNorm].sort((a, b) => b.w - a.w || a.x - b.x || a.y - b.y);
  const starPeaks = [];
  for (const p of sortedStars) {
    let tooClose = false;
    for (const pk of starPeaks) {
      if (Math.hypot(p.x - pk.x, p.y - pk.y) < 0.095) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      starPeaks.push({ x: roundN(p.x, 4), y: roundN(p.y, 4), w: roundN(p.w, 3) });
      if (starPeaks.length >= 18) break;
    }
  }

  return {
    version: 2,
    type: 'point_cloud',
    profile: 'stardust_pose',
    poseHint,
    count: finalPts.length,
    hilbertOrder: 10,
    buckets: {
      eyeMagenta: [0, EYE_MAG_COUNT],
      eyeGold: [EYE_MAG_COUNT, EYE_MAG_COUNT + EYE_GOLD_COUNT],
      starPeaks: [EYE_MAG_COUNT + EYE_GOLD_COUNT, EYE_MAG_COUNT + EYE_GOLD_COUNT + STAR_PEAK_COUNT],
      body: [EYE_MAG_COUNT + EYE_GOLD_COUNT + STAR_PEAK_COUNT, finalPts.length],
    },
    bounds: {
      minX: roundN((minX - centerX) / halfExtent, 4),
      maxX: roundN((maxX - centerX) / halfExtent, 4),
      minY: roundN((minY - centerY) / halfExtent, 4),
      maxY: roundN((maxY - centerY) / halfExtent, 4),
      aspect: roundN(spanX / spanY, 4),
    },
    palette: PALETTE_RGB.map((p) => p.hex),
    format: ['x', 'y', 'w', 'r', 'g', 'b', 'c', 'tag'],
    features: {
      leftEye: magCen,
      rightEye: goldCen,
      starPeaks,
      rawCounts: {
        eyeMagenta: magPool.length,
        eyeGold: goldPool.length,
        starPeaks: starPool.length,
        body: bodyPool.length,
      },
    },
    points: finalPts.map((p) => [
      roundN(p.x, 4),
      roundN(p.y, 4),
      roundN(p.w, 3),
      p.r,
      p.g,
      p.b,
      p.c,
      p.tag,
    ]),
  };
}

/**
 * V5.0 Act VI 高潮专用：30,000 点第一人称 360° LiDAR SLAM 房间点云确定性提取器
 * - 严格保留 16:9 归一化像素 UV (nx, ny ∈ [0, 1])，全视口零拉伸 1:1 对齐
 * - 仅采集真实激光回波像素 (luma >= 16)，权重 luma^1.25 * (1 + 1.1 * sobelEdge)
 * - lidar_room_3 针对中心 Gemini-chan 区域 ×2.8 优先采样，并精准标注:
 *     tag = 1: 左洋红眼 (leftEye)
 *     tag = 2: 右暖金眼 (rightEye)
 *     tag = 3: Gemini-chan 轮廓 / 紫罗兰发丝 / 服装 / 靴子 / 猫尾
 *     tag = 4: 左侧倒地办公椅
 *     tag = 0: 冷青蓝 LiDAR 房间 / 百叶窗 / 示波器实验桌 / 地面同心扫环
 */
function extractLidarRoomCloudFromRgba(rgba, width, height, spec) {
  const { count = 30000, seed = 20266001, threshold = 16, roomVariant = 'normal' } = spec;
  const rng = createRng(seed);
  const isGeminiRoom = roomVariant === 'gemini';

  const lumaMap = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const off = i * 4;
    lumaMap[i] = 0.2126 * rgba[off] + 0.7152 * rgba[off + 1] + 0.0722 * rgba[off + 2];
  }

  const eyeMagPool = [];
  const eyeGoldPool = [];
  const mainCandidates = [];

  let eyeLMx = 0;
  let eyeLMy = 0;
  let eyeLW = 0;
  let eyeRMx = 0;
  let eyeRMy = 0;
  let eyeRW = 0;
  const rawTagCounts = [0, 0, 0, 0, 0];

  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    const ny = y / height;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOff + x;
      const luma = lumaMap[idx];
      const off = idx * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const maxCh = Math.max(r, g, b);
      if (luma < threshold && maxCh < threshold + 12) continue;

      const nx = x / width;
      const minCh = Math.min(r, g, b);
      const sat = maxCh > 0 ? (maxCh - minCh) / maxCh : 0;

      const tl = lumaMap[idx - width - 1];
      const tc = lumaMap[idx - width];
      const tr = lumaMap[idx - width + 1];
      const ml = lumaMap[idx - 1];
      const mr = lumaMap[idx + 1];
      const bl = lumaMap[idx + width - 1];
      const bc = lumaMap[idx + width];
      const br = lumaMap[idx + width + 1];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const sobel = Math.min(1, Math.hypot(gx, gy) / 320);

      const normLuma = clamp(luma / 255, 0, 1);
      const normVal = clamp(0.68 * normLuma + 0.32 * (maxCh / 255), 0, 1);
      let importance = Math.pow(Math.max(0.05, normLuma), 1.25) * (1 + 1.1 * sobel);

      let tag = 0;
      if (isGeminiRoom) {
        const inFaceEyeZone = nx >= 0.468 && nx <= 0.528 && ny >= 0.452 && ny <= 0.502;
        const inCenterFigureZone = nx >= 0.39 && nx <= 0.60 && ny >= 0.34 && ny <= 0.88;
        const inKnockedChairZone = nx >= 0.22 && nx <= 0.44 && ny >= 0.52 && ny <= 0.76;

        const isLeftMagEye =
          inFaceEyeZone &&
          nx < 0.499 &&
          ((r > 125 && r > g + 28 && b > 55) || (r > 78 && r > g + 14 && b > 48 && nx >= 0.478 && ny >= 0.466 && ny <= 0.494));
        const isRightGoldEye =
          inFaceEyeZone &&
          nx >= 0.496 &&
          ((r > 135 && g > 105 && r > b + 40) || (r > 88 && g > 68 && r > b + 16 && nx <= 0.518 && ny >= 0.460 && ny <= 0.488));

        if (isLeftMagEye) {
          tag = 1;
          importance *= 14.0;
          const ew = normVal * normVal * (1 + sat);
          eyeLMx += nx * ew;
          eyeLMy += ny * ew;
          eyeLW += ew;
        } else if (isRightGoldEye) {
          tag = 2;
          importance *= 14.0;
          const ew = normVal * normVal * (1 + sat);
          eyeRMx += nx * ew;
          eyeRMy += ny * ew;
          eyeRW += ew;
        } else if (inCenterFigureZone) {
          // 中心 Gemini-chan 区域 ×2.8 优先采样，保证动漫五官、睫毛、星饰与靴子纤毫毕现
          importance *= 2.8;
          const isVioletOrWarm =
            (sat > 0.20 && r > g + 6 && b > g + 8) ||
            (r > 145 && g > 145 && b > 170) ||
            (sat < 0.26 && luma > 120);
          const inTightFigure =
            nx >= 0.415 &&
            nx <= 0.582 &&
            ny >= 0.375 &&
            ny <= 0.878 &&
            !(ny < 0.44 && (nx < 0.448 || nx > 0.552));
          if (isVioletOrWarm || (inTightFigure && luma >= 34)) {
            tag = 3;
          } else if (inKnockedChairZone && nx < 0.422 && luma >= 24) {
            tag = 4;
            importance *= 1.4;
          }
        } else if (inKnockedChairZone && luma >= 22) {
          tag = 4;
          importance *= 1.45;
        }
      } else if (roomVariant === 'centered') {
        // 居中空木椅微微提权，让每根椅背木条在 Sweep 5-8 中锋利夺目
        if (nx >= 0.43 && nx <= 0.57 && ny >= 0.48 && ny <= 0.84) {
          importance *= 1.4;
        }
      } else {
        // Room 1 两把正常摆放的椅子微提权
        if (
          (nx >= 0.29 && nx <= 0.46 && ny >= 0.41 && ny <= 0.83) ||
          (nx >= 0.61 && nx <= 0.77 && ny >= 0.48 && ny <= 0.81)
        ) {
          importance *= 1.25;
        }
      }

      rawTagCounts[tag]++;
      const rndU = Math.max(1e-12, rng());
      const esKey = Math.log(rndU) / Math.max(1e-6, importance);
      const cand = { idx, x, y, r, g, b, val: normVal, tag, esKey };

      if (tag === 1) eyeMagPool.push(cand);
      else if (tag === 2) eyeGoldPool.push(cand);
      else mainCandidates.push(cand);
    }
  }

  if (mainCandidates.length === 0 && eyeMagPool.length === 0 && eyeGoldPool.length === 0) {
    throw new Error(`No LiDAR pixels found above threshold=${threshold}`);
  }

  const picked = [];
  const pushCand = (c, jitter = 0.45) => {
    const px = clamp((c.x + (rng() - 0.5) * jitter) / width, 0, 1);
    const py = clamp((c.y + (rng() - 0.5) * jitter) / height, 0, 1);
    picked.push({
      nx: px,
      ny: py,
      w: clamp(c.val, 0, 1),
      r: c.r,
      g: c.g,
      b: c.b,
      c: nearestPaletteIndex(c.r, c.g, c.b),
      tag: c.tag,
      idx: c.idx,
    });
  };

  // 优先保底纳入全部异色双瞳高能激光点（最多各 240 点）
  if (isGeminiRoom) {
    eyeMagPool.sort((a, b) => b.esKey - a.esKey || a.idx - b.idx);
    eyeGoldPool.sort((a, b) => b.esKey - a.esKey || a.idx - b.idx);
    const takeMag = Math.min(240, eyeMagPool.length);
    const takeGold = Math.min(240, eyeGoldPool.length);
    for (let i = 0; i < takeMag; i++) pushCand(eyeMagPool[i], 0.35);
    for (let i = 0; i < takeGold; i++) pushCand(eyeGoldPool[i], 0.35);
    for (let i = takeMag; i < eyeMagPool.length; i++) mainCandidates.push(eyeMagPool[i]);
    for (let i = takeGold; i < eyeGoldPool.length; i++) mainCandidates.push(eyeGoldPool[i]);
  }

  mainCandidates.sort((a, b) => b.esKey - a.esKey || a.idx - b.idx);
  const remain = Math.max(0, count - picked.length);
  if (isGeminiRoom) {
    // 平衡 30,000 点配额：保证 Gemini-chan 高密度 (~12,500 点) 的同时，房间环境 (~14,700 点) 与倒地办公椅 (~2,700 点) 同样锋利饱满！
    const maxFigurePts = 12500;
    let figPicked = 0;
    const deferredFigure = [];
    for (let i = 0; i < mainCandidates.length && picked.length < count; i++) {
      const c = mainCandidates[i];
      if (c.tag === 3 && figPicked >= maxFigurePts) {
        deferredFigure.push(c);
        continue;
      }
      pushCand(c, 0.45);
      if (c.tag === 3) figPicked++;
    }
    for (let i = 0; i < deferredFigure.length && picked.length < count; i++) {
      pushCand(deferredFigure[i], 0.45);
    }
  } else {
    const takeMain = Math.min(remain, mainCandidates.length);
    for (let i = 0; i < takeMain; i++) {
      pushCand(mainCandidates[i], 0.5);
    }
  }
  while (picked.length < count && mainCandidates.length > 0) {
    const base = mainCandidates[picked.length % mainCandidates.length];
    pushCand(base, 0.9);
  }

  // 按归一化水平扫描方位 (nx, ny) 确定性排序，缓存友好且 100% 纯函数
  picked.sort((a, b) => a.nx - b.nx || a.ny - b.ny || a.idx - b.idx);

  const features = {
    roomVariant,
    uvRange: [0, 1],
    rawTagCounts: {
      room: rawTagCounts[0],
      eyeMagenta: rawTagCounts[1],
      eyeGold: rawTagCounts[2],
      figure: rawTagCounts[3],
      knockedChair: rawTagCounts[4],
    },
  };
  if (isGeminiRoom) {
    features.leftEye = eyeLW > 0
      ? { nx: roundN(eyeLMx / eyeLW, 4), ny: roundN(eyeLMy / eyeLW, 4) }
      : { nx: 0.486, ny: 0.478 };
    features.rightEye = eyeRW > 0
      ? { nx: roundN(eyeRMx / eyeRW, 4), ny: roundN(eyeRMy / eyeRW, 4) }
      : { nx: 0.509, ny: 0.474 };
  }

  const sampledTagCounts = [0, 0, 0, 0, 0];
  for (const p of picked) sampledTagCounts[p.tag]++;
  features.sampledTagCounts = {
    room: sampledTagCounts[0],
    eyeMagenta: sampledTagCounts[1],
    eyeGold: sampledTagCounts[2],
    figure: sampledTagCounts[3],
    knockedChair: sampledTagCounts[4],
  };

  return {
    version: 1,
    type: 'point_cloud',
    profile: 'lidar_room',
    roomVariant,
    count: picked.length,
    aspect: roundN(width / height, 4),
    uvRange: [0, 1],
    palette: PALETTE_RGB.map((p) => p.hex),
    format: ['nx', 'ny', 'w', 'r', 'g', 'b', 'c', 'tag'],
    features,
    points: picked.map((p) => [
      roundN(p.nx, 4),
      roundN(p.ny, 4),
      roundN(p.w, 3),
      p.r,
      p.g,
      p.b,
      p.c,
      p.tag,
    ]),
  };
}

/**
 * 提取亮度/边缘/色彩加权的无放回确定性点云（Efraimidis-Spirakis + Hilbert 空间曲线排序）
 */
export function extractPointCloudFromRgba(rgba, width, height, spec) {
  if (spec.profile === 'stardust_pose') {
    return extractStardustPoseCloudFromRgba(rgba, width, height, spec);
  }
  if (spec.profile === 'lidar_room') {
    return extractLidarRoomCloudFromRgba(rgba, width, height, spec);
  }
  const { count, seed, threshold = 20, profile = 'generic', bgMode = 'black' } = spec;
  const rng = createRng(seed);

  // 1. 预计算亮度图（白底立绘模式先通过外围泛洪精准剔除纯白背景，完整保留裙摆/白袜等内部浅色结构）
  const valMap = new Float32Array(width * height);
  let exteriorBg = null;
  if (bgMode === 'white') {
    const whiteBgCandidate = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      const off = i * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      valMap[i] = lum;
      const whiteDist = Math.hypot(255 - r, 255 - g, 255 - b);
      whiteBgCandidate[i] = whiteDist < threshold ? 1 : 0;
    }
    exteriorBg = floodFillExterior(whiteBgCandidate, width, height, true);
  } else {
    for (let i = 0; i < width * height; i++) {
      const off = i * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const maxCh = Math.max(r, g, b);
      valMap[i] = 0.35 * lum + 0.65 * maxCh;
    }
  }

  // 2. 扫描有效前景像素并计算 Sobel 边缘强度 + 语义重要性权重
  const candidates = [];
  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOff + x;
      const off = idx * 4;
      let r = rgba[off];
      let g = rgba[off + 1];
      let b = rgba[off + 2];

      if (bgMode === 'white') {
        if (exteriorBg[idx]) continue;
      } else {
        const maxCh = Math.max(r, g, b);
        if (maxCh < threshold) continue;
      }

      const tl = valMap[idx - width - 1];
      const tc = valMap[idx - width];
      const tr = valMap[idx - width + 1];
      const ml = valMap[idx - 1];
      const mr = valMap[idx + 1];
      const bl = valMap[idx + width - 1];
      const bc = valMap[idx + width];
      const br = valMap[idx + width + 1];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const sobel = Math.min(1, Math.hypot(gx, gy) / 360);

      const tag = classifyPixelTag(profile, r, g, b, x, y, width, height);
      let normVal = valMap[idx] / 255;
      let importance;

      if (bgMode === 'white') {
        const maxCh = Math.max(r, g, b);
        const minCh = Math.min(r, g, b);
        const sat = maxCh > 0 ? (maxCh - minCh) / maxCh : 0;
        const isSkin = r > 205 && g > 170 && b > 150 && r > b + 15 && sat < 0.34;
        // 强边缘线稿主导权重：高权重聚焦于清晰动漫线稿、发束纹理、猫耳、四角星饰与裙褶，彻底告别雾状模糊团块！
        const edgeSharp = Math.pow(sobel, 1.45) * 6.5;
        const microFill = sobel > 0.14 ? sat * 0.45 : sat * 0.035;
        importance = isSkin ? edgeSharp * 0.72 + 0.004 : edgeSharp + microFill + 0.008;
        if (tag === 1 || tag === 2) importance = importance * 2.5 + 3.8; // 异色双瞳高密度清晰聚焦
        else if (tag === 3) importance = importance * 1.8 + 0.9; // 金色星饰与链条
        const glow = remapWhiteBgColorToOpticalGlow(r, g, b, sobel, tag);
        r = glow.r;
        g = glow.g;
        b = glow.b;
        normVal = clamp(0.28 + Math.pow(sobel, 0.75) * 0.72, 0.22, 1.0);
      } else {
        importance = Math.pow(normVal, 0.72) * (0.48 + 1.15 * Math.pow(sobel, 0.75));
        if (profile === 'gemini_eyes') {
          if (tag === 3) importance *= 1.85;      // 四角星捕光高光锐利聚焦
          else if (tag === 0) importance *= 1.6;  // 蓝紫睫毛与眉弓补偿面积比
        } else if (profile === 'embodied_hand') {
          if (tag === 2) importance *= 1.45;      // 暖金指尖与星尘微粒
          else if (tag === 3) importance *= 1.65; // 掌心洋红脉搏核
        } else if (profile === 'gemini_portrait') {
          if (tag === 1 || tag === 2) importance *= 2.1; // 异色双瞳聚焦
          else if (tag === 3) importance *= 1.65;        // 标志性四角星发饰
        }
      }

      const u = Math.max(1e-12, rng());
      const esKey = Math.log(u) / Math.max(1e-6, importance);

      candidates.push({
        idx,
        x,
        y,
        r,
        g,
        b,
        val: normVal,
        tag,
        esKey,
      });
    }
  }

  if (candidates.length === 0) {
    throw new Error(`No foreground pixels found above threshold=${threshold}`);
  }

  // 3. Efraimidis-Spirakis 无放回加权抽样（保证每个源像素最多取 1 点，天然类蓝噪声均匀分布）
  candidates.sort((a, b) => b.esKey - a.esKey || a.idx - b.idx);
  const picked = [];
  const take = Math.min(count, candidates.length);
  for (let i = 0; i < take; i++) {
    const c = candidates[i];
    picked.push({
      px: c.x + (rng() - 0.5) * 0.65,
      py: c.y + (rng() - 0.5) * 0.65,
      w: clamp(c.val, 0, 1),
      r: c.r,
      g: c.g,
      b: c.b,
      c: nearestPaletteIndex(c.r, c.g, c.b),
      tag: c.tag,
    });
  }
  // 极端稀疏小图保护：若前景像素少于目标点数，确定性补齐并施加微小亚像素抖动
  while (picked.length < count) {
    const base = candidates[picked.length % candidates.length];
    picked.push({
      px: base.x + (rng() - 0.5) * 1.2,
      py: base.y + (rng() - 0.5) * 1.2,
      w: clamp(base.val, 0, 1),
      r: base.r,
      g: base.g,
      b: base.b,
      c: nearestPaletteIndex(base.r, base.g, base.b),
      tag: base.tag,
    });
  }

  // 4. 计算有效包围盒并按等比缩放归一化（中心对齐原点，严格保持原画比例不拉伸）
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of picked) {
    if (p.px < minX) minX = p.px;
    if (p.px > maxX) maxX = p.px;
    if (p.py < minY) minY = p.py;
    if (p.py > maxY) maxY = p.py;
  }
  const spanX = Math.max(1e-5, maxX - minX);
  const spanY = Math.max(1e-5, maxY - minY);
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const halfExtent = Math.max(spanX, spanY) * 0.5;

  const normalized = picked.map((p, idx) => {
    const nx = clamp((p.px - minX) / spanX, 0, 1);
    const ny = clamp((p.py - minY) / spanY, 0, 1);
    const x = (p.px - centerX) / halfExtent;
    const y = (p.py - centerY) / halfExtent;
    return {
      x,
      y,
      w: p.w,
      r: p.r,
      g: p.g,
      b: p.b,
      c: p.c,
      tag: p.tag,
      h: hilbertIndex(nx, ny, 10),
      idx,
    };
  });

  // 5. 按 2D Hilbert 空间填充曲线排序（确保流体粒子变形平滑无穿模）
  normalized.sort((a, b) => a.h - b.h || a.idx - b.idx);

  // 6. 自动提取语义几何锚点（供渲染器零误差对齐捕光星芒、指尖光学涟漪与掌心脉搏）
  const features = detectPointCloudFeatures(profile, normalized);

  return {
    version: 1,
    type: 'point_cloud',
    profile,
    count: normalized.length,
    hilbertOrder: 10,
    bounds: {
      minX: roundN((minX - centerX) / halfExtent, 4),
      maxX: roundN((maxX - centerX) / halfExtent, 4),
      minY: roundN((minY - centerY) / halfExtent, 4),
      maxY: roundN((maxY - centerY) / halfExtent, 4),
      aspect: roundN(spanX / spanY, 4),
    },
    palette: PALETTE_RGB.map((p) => p.hex),
    format: ['x', 'y', 'w', 'r', 'g', 'b', 'c', 'tag'],
    features,
    points: normalized.map((p) => [
      roundN(p.x, 4),
      roundN(p.y, 4),
      roundN(p.w, 3),
      p.r,
      p.g,
      p.b,
      p.c,
      p.tag,
    ]),
  };
}

function weightedCentroid(pts) {
  if (!pts.length) return null;
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (const p of pts) {
    const wt = Math.max(0.05, p.w * p.w);
    sx += p.x * wt;
    sy += p.y * wt;
    sw += wt;
  }
  return sw > 0 ? { x: roundN(sx / sw, 4), y: roundN(sy / sw, 4) } : null;
}

function detectPointCloudFeatures(profile, pts) {
  if (profile === 'gemini_eyes') {
    const leftIrisPts = pts.filter((p) => p.tag === 1);
    const rightIrisPts = pts.filter((p) => p.tag === 2);
    const leftIris = weightedCentroid(leftIrisPts);
    const rightIris = weightedCentroid(rightIrisPts);
    const leftCatchPts = pts.filter((p) => p.tag === 3 && p.x < 0 && (!leftIris || p.y < leftIris.y));
    const rightCatchPts = pts.filter((p) => p.tag === 3 && p.x >= 0 && (!rightIris || p.y < rightIris.y));

    return {
      leftIris,
      rightIris,
      leftCatchlight: weightedCentroid(leftCatchPts),
      rightCatchlight: weightedCentroid(rightCatchPts),
    };
  }

  if (profile === 'embodied_hand') {
    const palmPts = pts.filter((p) => p.tag === 3);
    const goldPts = pts.filter((p) => p.tag === 2 && p.w >= 0.38);

    // 确定性峰值聚类提取 5 根暖金指尖质心
    const sortedGold = [...goldPts].sort((a, b) => b.w - a.w || a.x - b.x || a.y - b.y);
    const rawPeaks = [];
    const minSep = 0.14;
    for (const p of sortedGold) {
      let tooClose = false;
      for (const pk of rawPeaks) {
        if (Math.hypot(p.x - pk.x, p.y - pk.y) < minSep) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        rawPeaks.push({ x: p.x, y: p.y });
        if (rawPeaks.length >= 5) break;
      }
    }

    const fingertips = rawPeaks
      .map((pk) => {
        const cluster = goldPts.filter((p) => Math.hypot(p.x - pk.x, p.y - pk.y) <= 0.085);
        return weightedCentroid(cluster) || { x: roundN(pk.x, 4), y: roundN(pk.y, 4) };
      })
      .sort((a, b) => a.x - b.x);

    return {
      palmCore: weightedCentroid(palmPts),
      fingertips,
    };
  }

  return {};
}

/**
 * 对称 3×3 形态学闭运算（在 1px 零填充网格上先膨胀再腐蚀，弥合线稿细微断裂且不裁切贴边前景）
 */
function morphCloseMask(mask, w, h) {
  const pw = w + 2;
  const ph = h + 2;
  const padded = new Uint8Array(pw * ph);
  for (let y = 0; y < h; y++) {
    const srcRow = y * w;
    const dstRow = (y + 1) * pw + 1;
    for (let x = 0; x < w; x++) {
      padded[dstRow + x] = mask[srcRow + x];
    }
  }

  const dilated = new Uint8Array(pw * ph);
  for (let y = 1; y < ph - 1; y++) {
    const row = y * pw;
    for (let x = 1; x < pw - 1; x++) {
      const i = row + x;
      if (
        padded[i] ||
        padded[i - 1] ||
        padded[i + 1] ||
        padded[i - pw] ||
        padded[i + pw] ||
        padded[i - pw - 1] ||
        padded[i - pw + 1] ||
        padded[i + pw - 1] ||
        padded[i + pw + 1]
      ) {
        dilated[i] = 1;
      }
    }
  }

  const closed = new Uint8Array(w * h);
  for (let y = 1; y < ph - 1; y++) {
    const row = y * pw;
    const outRow = (y - 1) * w;
    for (let x = 1; x < pw - 1; x++) {
      const i = row + x;
      if (
        dilated[i] &&
        dilated[i - 1] &&
        dilated[i + 1] &&
        dilated[i - pw] &&
        dilated[i + pw] &&
        dilated[i - pw - 1] &&
        dilated[i - pw + 1] &&
        dilated[i + pw - 1] &&
        dilated[i + pw + 1]
      ) {
        closed[outRow + (x - 1)] = 1;
      }
    }
  }
  return closed;
}

/**
 * Moore-Neighbor 闭合外轮廓追踪（1px 零填充安全边界 + Jacob 终止判据，支持贴边轮廓与细颈/尖角轮廓）
 */
export function traceLongestOuterContour(mask, w, h) {
  // 顺时针 8 邻域偏移：E, SE, S, SW, W, NW, N, NE
  const dx = [1, 1, 0, -1, -1, -1, 0, 1];
  const dy = [0, 1, 1, 1, 0, -1, -1, -1];

  // 外扩 1px 零填充边框，确保贴近图像边缘（如半身肩部轮廓）也能完整闭环追踪
  const pw = w + 2;
  const ph = h + 2;
  const padded = new Uint8Array(pw * ph);
  for (let y = 0; y < h; y++) {
    const srcRow = y * w;
    const dstRow = (y + 1) * pw + 1;
    for (let x = 0; x < w; x++) {
      padded[dstRow + x] = mask[srcRow + x];
    }
  }

  const visitedStart = new Uint8Array(pw * ph);
  let bestLoop = [];

  for (let y = 1; y < ph - 1; y++) {
    for (let x = 1; x < pw - 1; x++) {
      const idx = y * pw + x;
      if (!padded[idx] || padded[idx - 1] || visitedStart[idx]) continue;

      // 从左侧背景进入前景边缘点 (x, y)
      const loop = [];
      let cx = x;
      let cy = y;
      let backDir = 4; // W（刚刚来自左方背景）
      const startX = x;
      const startY = y;
      let firstNextX = -1;
      let firstNextY = -1;
      const maxSteps = pw * ph * 2;
      let steps = 0;

      while (steps < maxSteps) {
        const prevX = cx;
        const prevY = cy;
        loop.push({ x: cx - 1, y: cy - 1 });
        visitedStart[cy * pw + cx] = 1;

        let found = false;
        // 从回溯方向的下一个顺时针方向开始扫描 8 邻域
        const searchStart = (backDir + 1) % 8;
        for (let k = 0; k < 8; k++) {
          const dir = (searchStart + k) % 8;
          const nx = cx + dx[dir];
          const ny = cy + dy[dir];
          if (padded[ny * pw + nx]) {
            cx = nx;
            cy = ny;
            // 回溯方向指向刚刚经过的前一个背景像素（Moore-Neighbor 严格不变量）
            const prevBgDir = (dir + 7) % 8;
            // 从新像素 (cx, cy) 看向该背景像素的方向
            const bgX = prevX + dx[prevBgDir];
            const bgY = prevY + dy[prevBgDir];
            const relX = bgX - cx;
            const relY = bgY - cy;
            let nextBackDir = (dir + 4) % 8;
            for (let d = 0; d < 8; d++) {
              if (dx[d] === relX && dy[d] === relY) {
                nextBackDir = d;
                break;
              }
            }
            backDir = nextBackDir;
            found = true;
            break;
          }
        }
        steps++;
        if (!found) break;

        if (steps === 1) {
          firstNextX = cx;
          firstNextY = cy;
        } else if (prevX === startX && prevY === startY && cx === firstNextX && cy === firstNextY) {
          // Jacob 终止判据：以完全相同的进入方向第二次离开起点时闭合，去掉末尾重复的起点
          loop.pop();
          break;
        }
      }

      if (loop.length > bestLoop.length) {
        bestLoop = loop;
      }
    }
  }

  return bestLoop;
}

/**
 * 等弧长闭合重采样（N = 512）
 */
export function resampleClosedPolyline(rawPts, N = 512) {
  if (!rawPts || rawPts.length < 3) {
    throw new Error('Contour requires at least 3 points for resampling');
  }
  const pts = [...rawPts, rawPts[0]];
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(total);
  }
  if (total < 1e-6) {
    throw new Error('Degenerate zero-length contour');
  }

  const out = new Array(N);
  let seg = 0;
  for (let k = 0; k < N; k++) {
    const target = (k / N) * total;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const localT = (target - cum[seg]) / segLen;
    out[k] = {
      x: lerp(pts[seg].x, pts[seg + 1].x, localT),
      y: lerp(pts[seg].y, pts[seg + 1].y, localT),
    };
  }
  return out;
}

/**
 * 精确复数离散傅里叶变换（与 fourierOscilloscope.js 协议完全一致）
 */
export function computeComplexDFT(samples, maxHarmonics = 64) {
  const N = samples.length;
  const coeffs = [];
  const half = Math.floor(maxHarmonics / 2);
  for (let k = -half; k <= half; k++) {
    let re = 0;
    let im = 0;
    const baseAngle = (-TAU * k) / N;
    for (let n = 0; n < N; n++) {
      const phi = baseAngle * n;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      re += samples[n].x * c - samples[n].y * s;
      im += samples[n].x * s + samples[n].y * c;
    }
    re /= N;
    im /= N;
    const amp = Math.hypot(re, im);
    const phase = Math.atan2(im, re);
    coeffs.push({
      k,
      re: roundN(re, 5),
      im: roundN(im, 5),
      amp: roundN(amp, 5),
      phase: roundN(phase, 5),
    });
  }
  coeffs.sort((a, b) => {
    const ka = Math.abs(a.k);
    const kb = Math.abs(b.k);
    if (ka === 0) return -1;
    if (kb === 0) return 1;
    if (ka !== kb) return ka - kb;
    return b.amp - a.amp;
  });
  return coeffs;
}

/**
 * 从 RGBA 图像提取 64 阶复数傅里叶外轮廓 JSON
 */
export function extractFourierContourFromRgba(rgba, width, height, spec) {
  const { sampleCount = 512, maxHarmonics = 64, threshold = 28, targetRadius = 235, fillInterior = false } = spec;
  const rawMask = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const off = i * 4;
    const maxCh = Math.max(rgba[off], rgba[off + 1], rgba[off + 2]);
    rawMask[i] = maxCh >= threshold ? 1 : 0;
  }

  let workMask = morphCloseMask(rawMask, width, height);
  if (fillInterior) {
    // 弥合线稿发梢微隙并封口底边（防止半身像底部发隙被泛洪切出波浪缺口），再从上/左/右外围泛洪实心化剪影
    workMask = morphCloseMask(workMask, width, height);
    let minBotX = width;
    let maxBotX = -1;
    const scanTop = Math.max(0, height - 10);
    for (let y = scanTop; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (workMask[y * width + x]) {
          if (x < minBotX) minBotX = x;
          if (x > maxBotX) maxBotX = x;
        }
      }
    }
    if (maxBotX > minBotX) {
      for (let y = height - 3; y < height; y++) {
        for (let x = minBotX; x <= maxBotX; x++) {
          workMask[y * width + x] = 1;
        }
      }
    }
    const bgCandidate = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) bgCandidate[i] = workMask[i] ? 0 : 1;
    const ext = floodFillExterior(bgCandidate, width, height, false);
    const filled = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) filled[i] = ext[i] ? 0 : 1;
    workMask = filled;
  }

  let contour = traceLongestOuterContour(workMask, width, height);
  if (contour.length < 16) {
    contour = traceLongestOuterContour(rawMask, width, height);
  }
  if (contour.length < 12) {
    throw new Error(`Could not trace a valid closed contour (length=${contour.length})`);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of contour) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const halfExtent = Math.max(1e-5, Math.max(maxX - minX, maxY - minY) * 0.5);
  const scale = targetRadius / halfExtent;

  const centered = contour.map((p) => ({
    x: (p.x - cx) * scale,
    y: (p.y - cy) * scale,
  }));

  const samples = resampleClosedPolyline(centered, sampleCount);
  const coeffs = computeComplexDFT(samples, maxHarmonics);

  return {
    version: 1,
    type: 'fourier_contour',
    sampleCount,
    maxHarmonics,
    targetRadius,
    rawContourPoints: contour.length,
    bounds: {
      minX: roundN((minX - cx) * scale, 2),
      maxX: roundN((maxX - cx) * scale, 2),
      minY: roundN((minY - cy) * scale, 2),
      maxY: roundN((maxY - cy) * scale, 2),
    },
    coeffs,
    samples: samples.map((p) => [roundN(p.x, 2), roundN(p.y, 2)]),
  };
}

/**
 * Ramer-Douglas-Peucker 确定性折线简化（保留高曲率猫耳尖/发梢/睫毛转折）
 */
function simplifyPolylineRDP(pts, epsilon = 1.35) {
  if (pts.length <= 2) return pts;
  const epsSq = epsilon * epsilon;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;

  const stack = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop();
    if (end - start <= 1) continue;
    const ax = pts[start].x;
    const ay = pts[start].y;
    const bx = pts[end].x;
    const by = pts[end].y;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let maxDistSq = -1;
    let maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const px = pts[i].x;
      const py = pts[i].y;
      let distSq;
      if (lenSq < 1e-8) {
        distSq = (px - ax) * (px - ax) + (py - ay) * (py - ay);
      } else {
        const proj = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
        const cx = ax + proj * dx;
        const cy = ay + proj * dy;
        distSq = (px - cx) * (px - cx) + (py - cy) * (py - cy);
      }
      if (distSq > maxDistSq) {
        maxDistSq = distSq;
        maxIdx = i;
      }
    }

    if (maxDistSq > epsSq && maxIdx > start && maxIdx < end) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }

  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

/**
 * 等弧长平滑重采样（消除像素锯齿并保证 XY 示波器电子束步进与 RF 噪声分布均匀流畅）
 */
function resampleOpenPolyline(rawPts, stepPx = 2.35) {
  if (rawPts.length < 2) return rawPts;
  // 1 遍端点锁定 Laplacian 微平滑，消除 8 邻域像素阶梯锯齿
  const smooth = new Array(rawPts.length);
  smooth[0] = rawPts[0];
  smooth[rawPts.length - 1] = rawPts[rawPts.length - 1];
  for (let i = 1; i < rawPts.length - 1; i++) {
    smooth[i] = {
      x: (rawPts[i - 1].x + 2 * rawPts[i].x + rawPts[i + 1].x) * 0.25,
      y: (rawPts[i - 1].y + 2 * rawPts[i].y + rawPts[i + 1].y) * 0.25,
    };
  }

  const cum = [0];
  let total = 0;
  for (let i = 1; i < smooth.length; i++) {
    total += Math.hypot(smooth[i].x - smooth[i - 1].x, smooth[i].y - smooth[i - 1].y);
    cum.push(total);
  }
  if (total < stepPx) return smooth;

  const count = Math.max(2, Math.round(total / stepPx) + 1);
  const out = new Array(count);
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const target = (k / (count - 1)) * total;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const u = (target - cum[seg]) / segLen;
    out[k] = {
      x: lerp(smooth[seg].x, smooth[seg + 1].x, u),
      y: lerp(smooth[seg].y, smooth[seg + 1].y, u),
    };
  }
  return out;
}

/**
 * 精准检测 gemini_fisheye_crt.jpg 中的洋红左眼星心、暖金右眼星心与四角星发夹归一化坐标
 */
function detectFisheyeCrtAnchors(rgba, width, height) {
  let lIrisSx = 0;
  let lIrisSy = 0;
  let lIrisSw = 0;
  let rIrisSx = 0;
  let rIrisSy = 0;
  let rIrisSw = 0;
  let clipSx = 0;
  let clipSy = 0;
  let clipSw = 0;

  // 1. 先定位洋红左眼虹膜区（画面中左下）与暖金右眼虹膜区（画面中右上）
  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const off = (rowOff + x) * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      // 左眼洋红虹膜 (nx: 0.28..0.46, ny: 0.56..0.79)
      if (nx >= 0.28 && nx <= 0.46 && ny >= 0.56 && ny <= 0.79) {
        if (r > 165 && r > g + 35 && b > 95) {
          const wt = Math.pow((r - g) / 255, 1.5) * (luma / 255);
          lIrisSx += nx * wt;
          lIrisSy += ny * wt;
          lIrisSw += wt;
        }
      }

      // 右眼暖金虹膜 (nx: 0.52..0.68, ny: 0.28..0.54)
      if (nx >= 0.52 && nx <= 0.68 && ny >= 0.28 && ny <= 0.54) {
        if (r > 175 && g > 110 && r > b + 55 && g > b + 20) {
          const wt = Math.pow((r - b) / 255, 1.5) * (luma / 255);
          rIrisSx += nx * wt;
          rIrisSy += ny * wt;
          rIrisSw += wt;
        }
      }

      // 右上四角星发饰 (nx: 0.57..0.74, ny: 0.01..0.22)
      if (nx >= 0.57 && nx <= 0.74 && ny >= 0.01 && ny <= 0.22) {
        if (luma > 188 && b > 170) {
          const wt = Math.pow((luma - 180) / 75, 2);
          clipSx += nx * wt;
          clipSy += ny * wt;
          clipSw += wt;
        }
      }
    }
  }

  const lRough = lIrisSw > 0 ? { nx: lIrisSx / lIrisSw, ny: lIrisSy / lIrisSw } : { nx: 0.382, ny: 0.682 };
  const rRough = rIrisSw > 0 ? { nx: rIrisSx / rIrisSw, ny: rIrisSy / rIrisSw } : { nx: 0.600, ny: 0.415 };

  // 2. 在虹膜邻域内精准锁定眼内纯白四角星芒中心（高亮度加权峰值）
  const refineStarCenter = (rough, rx, ry) => {
    let sx = 0;
    let sy = 0;
    let sw = 0;
    const x0 = Math.max(0, Math.floor((rough.nx - rx) * width));
    const x1 = Math.min(width - 1, Math.ceil((rough.nx + rx) * width));
    const y0 = Math.max(0, Math.floor((rough.ny - ry) * height));
    const y1 = Math.min(height - 1, Math.ceil((rough.ny + ry) * height));
    for (let y = y0; y <= y1; y++) {
      const rowOff = y * width;
      for (let x = x0; x <= x1; x++) {
        const off = (rowOff + x) * 4;
        const r = rgba[off];
        const g = rgba[off + 1];
        const b = rgba[off + 2];
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (luma > 218) {
          const wt = Math.pow((luma - 210) / 45, 3);
          sx += (x / width) * wt;
          sy += (y / height) * wt;
          sw += wt;
        }
      }
    }
    if (sw > 0) {
      return { nx: roundN(sx / sw, 4), ny: roundN(sy / sw, 4) };
    }
    return { nx: roundN(rough.nx, 4), ny: roundN(rough.ny, 4) };
  };

  const leftEye = refineStarCenter(lRough, 0.055, 0.085);
  const rightEye = refineStarCenter(rRough, 0.055, 0.085);
  const starClip = clipSw > 0
    ? { nx: roundN(clipSx / clipSw, 4), ny: roundN(clipSy / clipSw, 4) }
    : { nx: 0.655, ny: 0.095 };

  return { leftEye, rightEye, starClip };
}

/**
 * V5.0 Scene 2 专用：Sobel + 非极大值抑制 (NMS) + 滞后连接 -> 有序连续矢量轮廓折线提取器
 * 输出归一化 UV [0, 1] 折线数组（供 XY 示波器电子束逐笔精准描绘 gemini_fisheye_crt.jpg 并 1:1 收敛为实图）
 */
export function extractVectorContoursFromRgba(rgba, width, height, spec) {
  const { maxStrokes = 235, minVertices = 6, resampleStep = 2.35 } = spec;
  const total = width * height;

  // 1. 提取亮度图与 RGB 分量并做 3x3 高斯微平滑抑制 JPEG 压缩块噪点
  const lumaRaw = new Float32Array(total);
  const rRaw = new Float32Array(total);
  const gRaw = new Float32Array(total);
  const bRaw = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const off = i * 4;
    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];
    rRaw[i] = r;
    gRaw[i] = g;
    bRaw[i] = b;
    lumaRaw[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  const blur3x3 = (src) => {
    const dst = new Float32Array(total);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const i = row + x;
        dst[i] =
          (src[i - width - 1] +
            2 * src[i - width] +
            src[i - width + 1] +
            2 * src[i - 1] +
            4 * src[i] +
            2 * src[i + 1] +
            src[i + width - 1] +
            2 * src[i + width] +
            src[i + width + 1]) *
          0.0625;
      }
    }
    return dst;
  };

  const luma = blur3x3(lumaRaw);
  const rCh = blur3x3(rRaw);
  const gCh = blur3x3(gRaw);
  const bCh = blur3x3(bRaw);

  // 2. 融合亮度 + 色彩通道 Sobel 梯度，确保暗处发丝/脸颊/CRT外框/虹膜边缘都极致锐利
  const mag = new Float32Array(total);
  const dir = new Uint8Array(total); // 0:0°, 1:45°, 2:90°, 3:135°
  const sobelGrad = (arr, i) => {
    const gx =
      -arr[i - width - 1] -
      2 * arr[i - 1] -
      arr[i + width - 1] +
      arr[i - width + 1] +
      2 * arr[i + 1] +
      arr[i + width + 1];
    const gy =
      -arr[i - width - 1] -
      2 * arr[i - width] -
      arr[i - width + 1] +
      arr[i + width - 1] +
      2 * arr[i + width] +
      arr[i + width + 1];
    return { gx, gy, m: Math.hypot(gx, gy) };
  };

  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const i = row + x;
      const gl = sobelGrad(luma, i);
      const gr = sobelGrad(rCh, i);
      const gg = sobelGrad(gCh, i);
      const gb = sobelGrad(bCh, i);

      // 取亮度与三通道梯度融合最大值
      const colorMax = Math.max(gr.m, gg.m, gb.m);
      const m = Math.max(gl.m, colorMax * 0.88);
      mag[i] = m;

      let angle = Math.atan2(gl.gy, gl.gx) * (180 / Math.PI);
      if (angle < 0) angle += 180;
      if (angle < 22.5 || angle >= 157.5) dir[i] = 0;
      else if (angle < 67.5) dir[i] = 1;
      else if (angle < 112.5) dir[i] = 2;
      else dir[i] = 3;
    }
  }

  // 3. 非极大值抑制 (NMS) 得到 1px 洁净边缘骨架
  const nms = new Float32Array(total);
  const nonZeroMags = [];
  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const i = row + x;
      const m = mag[i];
      if (m <= 16) continue;
      let m1 = 0;
      let m2 = 0;
      const d = dir[i];
      if (d === 0) {
        m1 = mag[i - 1];
        m2 = mag[i + 1];
      } else if (d === 1) {
        m1 = mag[i - width + 1];
        m2 = mag[i + width - 1];
      } else if (d === 2) {
        m1 = mag[i - width];
        m2 = mag[i + width];
      } else {
        m1 = mag[i - width - 1];
        m2 = mag[i + width + 1];
      }
      if (m >= m1 && m >= m2) {
        nms[i] = m;
        nonZeroMags.push(m);
      }
    }
  }

  // 4. 自适应滞后双阈值连接 (Hysteresis BFS — 更连贯保留睫毛/瞳环/微笑/下颌/猫耳长曲线)
  nonZeroMags.sort((a, b) => a - b);
  const pHigh = nonZeroMags.length > 0 ? nonZeroMags[Math.floor(nonZeroMags.length * 0.50)] : 54;
  const highThresh = clamp(pHigh, 22, 66);
  const lowThresh = highThresh * 0.36;

  const edgeMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  for (let i = 0; i < total; i++) {
    if (nms[i] >= highThresh) {
      edgeMask[i] = 1;
      queue[tail++] = i;
    }
  }

  const dx8 = [1, 1, 0, -1, -1, -1, 0, 1];
  const dy8 = [0, 1, 1, 1, 0, -1, -1, -1];

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    for (let k = 0; k < 8; k++) {
      const nx = x + dx8[k];
      const ny = y + dy8[k];
      if (nx <= 1 || nx >= width - 2 || ny <= 1 || ny >= height - 2) continue;
      const ni = ny * width + nx;
      if (!edgeMask[ni] && nms[ni] >= lowThresh) {
        edgeMask[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }

  // 5. 确定性连续折线追踪（优先沿切线方向连续延伸，形成修长流畅的猫耳/刘海/双眸/CRT外框线条）
  const visited = new Uint8Array(total);
  const edgePixels = [];
  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const i = row + x;
      if (!edgeMask[i]) continue;
      let deg = 0;
      for (let k = 0; k < 8; k++) {
        if (edgeMask[(y + dy8[k]) * width + (x + dx8[k])]) deg++;
      }
      edgePixels.push({ idx: i, x, y, deg, m: nms[i] });
    }
  }

  // 端点 (deg === 1) 优先，其次按梯度降序，保证每次运行 100% 确定性
  edgePixels.sort((a, b) => {
    const ea = a.deg === 1 ? 0 : 1;
    const eb = b.deg === 1 ? 0 : 1;
    if (ea !== eb) return ea - eb;
    return b.m - a.m || a.idx - b.idx;
  });

  // 2px 缝隙桥接偏移表（当 1px NMS 细化在曲线转折处产生微隙时，沿切线方向跨 2px 缝合成长流畅线条）
  const ring2Offsets = [];
  for (let oy = -2; oy <= 2; oy++) {
    for (let ox = -2; ox <= 2; ox++) {
      if (Math.max(Math.abs(ox), Math.abs(oy)) === 2) {
        ring2Offsets.push([ox, oy, Math.hypot(ox, oy)]);
      }
    }
  }

  const traceDirection = (startX, startY, initDx, initDy) => {
    const chain = [];
    let cx = startX;
    let cy = startY;
    let pdx = initDx;
    let pdy = initDy;

    while (chain.length < 2200) {
      let bestNx = -1;
      let bestNy = -1;
      let bestStepDx = 0;
      let bestStepDy = 0;
      let bestScore = -1e9;

      // 优先扫描紧邻 1px 8 邻域（允许平滑转向至 ~65°，完整追踪圆润眼眶与发束）
      for (let k = 0; k < 8; k++) {
        const nx = cx + dx8[k];
        const ny = cy + dy8[k];
        if (nx <= 1 || nx >= width - 2 || ny <= 1 || ny >= height - 2) continue;
        const ni = ny * width + nx;
        if (!edgeMask[ni] || visited[ni]) continue;

        const stepLen = Math.hypot(dx8[k], dy8[k]);
        let align = 0.5;
        if (pdx !== 0 || pdy !== 0) {
          const pLen = Math.hypot(pdx, pdy);
          align = (dx8[k] * pdx + dy8[k] * pdy) / (stepLen * pLen);
        }
        if (align < 0.25) continue; // 允许 ~75° 平滑圆弧拐角，杜绝回折乱跳
        const score = align * 155 + nms[ni] * 0.42 - (stepLen > 1.2 ? 4 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestNx = nx;
          bestNy = ny;
          bestStepDx = dx8[k];
          bestStepDy = dy8[k];
        }
      }

      // 若 1px 邻域中断，尝试沿当前切线方向做 2px 缝隙桥接，大幅减少短碎虚线！
      if (bestNx < 0 && (pdx !== 0 || pdy !== 0)) {
        const pLen = Math.hypot(pdx, pdy);
        for (let r = 0; r < ring2Offsets.length; r++) {
          const [ox, oy, dist] = ring2Offsets[r];
          const nx = cx + ox;
          const ny = cy + oy;
          if (nx <= 1 || nx >= width - 2 || ny <= 1 || ny >= height - 2) continue;
          const ni = ny * width + nx;
          if (!edgeMask[ni] || visited[ni]) continue;
          const align = (ox * pdx + oy * pdy) / (dist * pLen);
          if (align < 0.58) continue; // 严格顺切线方向桥接，绝不跨线乱连
          const score = align * 130 + nms[ni] * 0.35 - dist * 12;
          if (score > bestScore) {
            bestScore = score;
            bestNx = nx;
            bestNy = ny;
            bestStepDx = ox;
            bestStepDy = oy;
          }
        }
      }

      if (bestNx < 0) break;
      const ni = bestNy * width + bestNx;
      visited[ni] = 1;
      chain.push({ x: bestNx, y: bestNy, m: nms[ni] });
      const nLen = Math.hypot(bestStepDx, bestStepDy) || 1;
      pdx = pdx * 0.45 + (bestStepDx / nLen) * 0.55;
      pdy = pdy * 0.45 + (bestStepDy / nLen) * 0.55;
      cx = bestNx;
      cy = bestNy;
    }
    return chain;
  };

  const features = detectFisheyeCrtAnchors(rgba, width, height);
  const rawStrokes = [];

  for (const ep of edgePixels) {
    if (visited[ep.idx]) continue;
    visited[ep.idx] = 1;

    const forward = traceDirection(ep.x, ep.y, 0, 0);
    let initBackDx = 0;
    let initBackDy = 0;
    if (forward.length > 0) {
      initBackDx = ep.x - forward[0].x;
      initBackDy = ep.y - forward[0].y;
    }
    const backward = traceDirection(ep.x, ep.y, initBackDx, initBackDy);
    backward.reverse();

    const fullRaw = [...backward, { x: ep.x, y: ep.y, m: ep.m }, ...forward];
    if (fullRaw.length < 10) continue;

    // 计算原始弧长与平均边缘梯度
    let arcLen = 0;
    let magSum = 0;
    for (let i = 0; i < fullRaw.length; i++) {
      magSum += fullRaw[i].m;
      if (i > 0) {
        arcLen += Math.hypot(fullRaw[i].x - fullRaw[i - 1].x, fullRaw[i].y - fullRaw[i - 1].y);
      }
    }
    if (arcLen < 12) continue;

    const sampled = resampleOpenPolyline(fullRaw, resampleStep);
    if (sampled.length < minVertices) continue;

    const avgMag = magSum / fullRaw.length;
    // 计算折线中点归一化位置以赋予语义重要度权重（双瞳/星饰/猫耳/面颊/外框优先显影！）
    let cxSum = 0;
    let cySum = 0;
    for (const p of sampled) {
      cxSum += p.x / width;
      cySum += p.y / height;
    }
    const mx = cxSum / sampled.length;
    const my = cySum / sampled.length;

    const dLeftEye = Math.hypot(mx - features.leftEye.nx, my - features.leftEye.ny);
    const dRightEye = Math.hypot(mx - features.rightEye.nx, my - features.rightEye.ny);
    const dStarClip = Math.hypot(mx - features.starClip.nx, my - features.starClip.ny);

    let group = 'hair';
    let boost = 1.0;
    if (dLeftEye < 0.13) {
      group = 'eye_l';
      boost = 2.4;
    } else if (dRightEye < 0.13) {
      group = 'eye_r';
      boost = 2.4;
    } else if (dStarClip < 0.15) {
      group = 'star';
      boost = 1.85;
    } else if (mx > 0.24 && mx < 0.72 && my > 0.32 && my < 0.90) {
      group = 'face';
      boost = 1.48;
    } else if (mx < 0.22 && my > 0.12 && my < 0.56) {
      group = 'ear';
      boost = 1.62;
    } else if (mx > 0.76 || my > 0.84 || (mx < 0.18 && my < 0.22)) {
      group = 'bezel';
      boost = 1.28;
    }

    // 综合边缘锐度 × 长连续弧线奖励（优先保留标志性长弧线：眼眶/猫耳/星饰/下颌/微笑/CRT框）
    const visualImportance = avgMag * boost * Math.pow(arcLen, 0.62);
    const score = visualImportance / Math.pow(Math.max(12, arcLen), 0.08);
    rawStrokes.push({
      group,
      score,
      arcLen: roundN(arcLen, 1),
      pts: sampled.map((p) => [roundN(p.x / width, 4), roundN(p.y / height, 4)]),
    });
  }

  rawStrokes.sort((a, b) => b.score - a.score || b.pts.length - a.pts.length);
  const selected = rawStrokes.slice(0, maxStrokes);
  const maxScore = selected.length > 0 ? selected[0].score : 1;

  let totalVertices = 0;
  const strokes = selected.map((s) => {
    totalVertices += s.pts.length;
    return {
      g: s.group,
      imp: roundN(clamp(s.score / maxScore, 0.05, 1), 3),
      pts: s.pts,
    };
  });

  return {
    version: 1,
    type: 'vector_contours',
    strokeCount: strokes.length,
    vertexCount: totalVertices,
    aspect: roundN(width / height, 4),
    features,
    strokes,
  };
}

/**
 * Felzenszwalb & Huttenlocher 1D 精确欧几里得平方距离变换（O(N) 线性时间，零近似误差）
 */
function edt1dSquared(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

function computeOuterEuclideanDistance(mask, w, h) {
  const INF = 1e12;
  const grid = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    grid[i] = mask[i] ? 0 : INF;
  }

  const maxDim = Math.max(w, h);
  const f = new Float64Array(maxDim);
  const d = new Float64Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float64Array(maxDim + 1);

  // Pass 1: columns
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1dSquared(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  // Pass 2: rows
  const dist = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1dSquared(f, w, d, v, z);
    for (let x = 0; x < w; x++) dist[row + x] = Math.sqrt(d[x]);
  }
  return dist;
}

function gaussianBlurFloatField(src, w, h, sigma) {
  const radius = Math.max(1, Math.ceil(sigma * 2.5));
  const kernel = new Float32Array(radius * 2 + 1);
  let kSum = 0;
  for (let i = -radius; i <= radius; i++) {
    const val = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = val;
    kSum += val;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= kSum;

  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sx = clamp(x + k, 0, w - 1);
        acc += src[row + sx] * kernel[k + radius];
      }
      tmp[row + x] = acc;
    }
  }
  const dst = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sy = clamp(y + k, 0, h - 1);
        acc += tmp[sy * w + x] * kernel[k + radius];
      }
      dst[y * w + x] = acc;
    }
  }
  return dst;
}

/**
 * Marching Squares 亚像素闭合等值线追踪（返回最长闭合外环）
 */
function traceLongestIsoLoop(field, w, h, level) {
  const edgeKey = (x, y) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
  const adj = new Map();
  const addSeg = (ax, ay, bx, by) => {
    if (Math.hypot(bx - ax, by - ay) < 1e-4) return;
    const ka = edgeKey(ax, ay);
    const kb = edgeKey(bx, by);
    if (!adj.has(ka)) adj.set(ka, []);
    if (!adj.has(kb)) adj.set(kb, []);
    adj.get(ka).push({ x: bx, y: by, key: kb, fromX: ax, fromY: ay });
    adj.get(kb).push({ x: ax, y: ay, key: ka, fromX: bx, fromY: by });
  };

  const interp = (a, b, va, vb) => {
    const denom = vb - va;
    if (Math.abs(denom) < 1e-8) return 0.5;
    return clamp((level - va) / denom, 0.001, 0.999);
  };

  // Standard Marching Squares edge pair lookup (edges: 0=top, 1=right, 2=bottom, 3=left)
  const CASES = [
    [],
    [[3, 2]],
    [[2, 1]],
    [[3, 1]],
    [[0, 1]],
    [[0, 3], [2, 1]],
    [[0, 2]],
    [[0, 3]],
    [[0, 3]],
    [[0, 2]],
    [[0, 1], [3, 2]],
    [[0, 1]],
    [[3, 1]],
    [[2, 1]],
    [[3, 2]],
    [],
  ];

  for (let y = 0; y < h - 1; y++) {
    const r0 = y * w;
    const r1 = (y + 1) * w;
    for (let x = 0; x < w - 1; x++) {
      const v0 = field[r0 + x];         // TL
      const v1 = field[r0 + x + 1];     // TR
      const v2 = field[r1 + x + 1];     // BR
      const v3 = field[r1 + x];         // BL
      const mask =
        (v0 <= level ? 8 : 0) |
        (v1 <= level ? 4 : 0) |
        (v2 <= level ? 2 : 0) |
        (v3 <= level ? 1 : 0);
      if (mask === 0 || mask === 15) continue;

      const edgePt = (e) => {
        if (e === 0) return [x + interp(x, x + 1, v0, v1), y];
        if (e === 1) return [x + 1, y + interp(y, y + 1, v1, v2)];
        if (e === 2) return [x + interp(x, x + 1, v3, v2), y + 1];
        return [x, y + interp(y, y + 1, v0, v3)];
      };

      const pairs = CASES[mask];
      for (let p = 0; p < pairs.length; p++) {
        const [eA, eB] = pairs[p];
        const [ax, ay] = edgePt(eA);
        const [bx, by] = edgePt(eB);
        addSeg(ax, ay, bx, by);
      }
    }
  }

  const visited = new Set();
  let bestLoop = [];
  let bestArc = 0;

  for (const [startKey, neighbors] of adj.entries()) {
    if (visited.has(startKey) || neighbors.length === 0) continue;
    const loop = [];
    let currKey = startKey;
    let prevKey = null;
    let currX = neighbors[0].fromX;
    let currY = neighbors[0].fromY;
    let arc = 0;

    for (let guard = 0; guard < 100000; guard++) {
      visited.add(currKey);
      loop.push({ x: currX, y: currY });
      const list = adj.get(currKey) || [];
      let next = null;
      for (const n of list) {
        if (n.key !== prevKey && !visited.has(n.key)) {
          next = n;
          break;
        }
      }
      if (!next) {
        // Check loop closure
        for (const n of list) {
          if (n.key === startKey && loop.length > 8) {
            arc += Math.hypot(n.x - currX, n.y - currY);
            break;
          }
        }
        break;
      }
      arc += Math.hypot(next.x - currX, next.y - currY);
      prevKey = currKey;
      currKey = next.key;
      currX = next.x;
      currY = next.y;
    }

    if (loop.length > 16 && arc > bestArc) {
      bestArc = arc;
      bestLoop = loop;
    }
  }
  return bestLoop;
}

function resampleClosedLoop(loop, stepPx) {
  const n = loop.length;
  if (n < 4) return loop;
  const cum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % n];
    cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLen = cum[n];
  const count = Math.max(32, Math.round(totalLen / stepPx));
  const out = [];
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const target = (i / count) * totalLen;
    while (seg < n - 1 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const frac = clamp((target - cum[seg]) / segLen, 0, 1);
    const a = loop[seg];
    const b = loop[(seg + 1) % n];
    out.push({ x: lerp(a.x, b.x, frac), y: lerp(a.y, b.y, frac) });
  }
  return out;
}

function smoothClosedLoop(loop, passes = 6) {
  let pts = loop.map((p) => ({ x: p.x, y: p.y }));
  const n = pts.length;
  for (let pass = 0; pass < passes; pass++) {
    const next = new Array(n);
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const fwd = pts[(i + 1) % n];
      next[i] = {
        x: 0.25 * prev.x + 0.5 * curr.x + 0.25 * fwd.x,
        y: 0.25 * prev.y + 0.5 * curr.y + 0.25 * fwd.y,
      };
    }
    pts = next;
  }
  return pts;
}

/**
 * V5.0 Act V 专用：从透明人物 PNG 提取平滑外扩玻璃霓虹灯管闭合轮廓 + 电极分段几何
 */
function extractNeonContourFromRgba(rgba, width, height, spec) {
  const {
    padPx = 56,
    offsetPx = 16.5,
    smoothSigma = 5.2,
    resampleStep = 5.2,
    smoothPasses = 7,
    gapArcPx = 15.5,
    segmentCount = 4,
    gapPhaseOffset = 0.1,
  } = spec;

  const pw = width + padPx * 2;
  const ph = height + padPx * 2;
  const mask = new Uint8Array(pw * ph);

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (a >= 48) {
        mask[(y + padPx) * pw + (x + padPx)] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // 1. 精确 2D 欧几里得距离变换 + 高斯平滑消除锯齿与微缝
  const rawDist = computeOuterEuclideanDistance(mask, pw, ph);
  const smoothDist = gaussianBlurFloatField(rawDist, pw, ph, smoothSigma);

  // 2. Marching Squares 亚像素提取外扩闭合轮廓
  let loop = traceLongestIsoLoop(smoothDist, pw, ph, offsetPx);
  if (loop.length < 32) {
    throw new Error(`Failed to trace neon contour for ${spec.key} (points=${loop.length})`);
  }

  // 3. 统一顺时针绕序（屏幕 Y 向下时 signedArea > 0 为顺时针）
  let area2 = 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  if (area2 < 0) loop.reverse();

  // 4. 均匀重采样 + 周期平滑 + 再均匀重采样
  loop = resampleClosedLoop(loop, resampleStep * 0.7);
  loop = smoothClosedLoop(loop, smoothPasses);
  loop = resampleClosedLoop(loop, resampleStep);

  // 5. 旋转起点至最顶部（minY，贴近中心 X），保证电极段与点亮扫光确定性对齐
  const centerX = padPx + (minX + maxX) * 0.5;
  let topIdx = 0;
  let bestTopScore = Infinity;
  for (let i = 0; i < loop.length; i++) {
    const score = loop[i].y + Math.abs(loop[i].x - centerX) * 0.08;
    if (score < bestTopScore) {
      bestTopScore = score;
      topIdx = i;
    }
  }
  loop = loop.slice(topIdx).concat(loop.slice(0, topIdx));

  // 计算总弧长与逐点局部曲率（优先在较平直段放置黑胶电极绝缘头，避免切在猫耳尖上）
  const n = loop.length;
  const cum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % n];
    cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLen = cum[n];

  const curv = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p0 = loop[(i - 2 + n) % n];
    const p1 = loop[i];
    const p2 = loop[(i + 2) % n];
    const vx1 = p1.x - p0.x;
    const vy1 = p1.y - p0.y;
    const vx2 = p2.x - p1.x;
    const vy2 = p2.y - p1.y;
    const l1 = Math.max(1e-5, Math.hypot(vx1, vy1));
    const l2 = Math.max(1e-5, Math.hypot(vx2, vy2));
    const cosA = clamp((vx1 * vx2 + vy1 * vy2) / (l1 * l2), -1, 1);
    curv[i] = Math.acos(cosA);
  }

  // 选择 segmentCount 个电极切口中心弧长位置
  const gapCenters = [];
  for (let k = 0; k < segmentCount; k++) {
    const targetFrac = (k + gapPhaseOffset) / segmentCount;
    const targetIdx = Math.floor(targetFrac * n) % n;
    const searchSpan = Math.max(3, Math.floor(n * 0.038));
    let bestIdx = targetIdx;
    let bestC = Infinity;
    for (let d = -searchSpan; d <= searchSpan; d++) {
      const idx = (targetIdx + d + n) % n;
      // 偏向曲率最低（最平直）且尽量接近目标相位的位置
      const penalty = curv[idx] + Math.abs(d) / searchSpan * 0.06;
      if (penalty < bestC) {
        bestC = penalty;
        bestIdx = idx;
      }
    }
    gapCenters.push(cum[bestIdx]);
  }
  gapCenters.sort((a, b) => a - b);

  // 按弧长对闭合环切分出 segmentCount 段独立弯折玻璃霓虹管
  const sampleAtArc = (sRaw) => {
    const s = ((sRaw % totalLen) + totalLen) % totalLen;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid - 1;
    }
    const segLen = Math.max(1e-6, cum[lo + 1] - cum[lo]);
    const frac = clamp((s - cum[lo]) / segLen, 0, 1);
    const a = loop[lo];
    const b = loop[(lo + 1) % n];
    return { x: lerp(a.x, b.x, frac), y: lerp(a.y, b.y, frac) };
  };

  const halfGap = gapArcPx * 0.5;
  const segments = [];
  for (let k = 0; k < segmentCount; k++) {
    const startS = gapCenters[k] + halfGap;
    const endS = (k + 1 < segmentCount ? gapCenters[k + 1] : gapCenters[0] + totalLen) - halfGap;
    const segArc = endS - startS;
    if (segArc < 16) continue;

    const steps = Math.max(10, Math.round(segArc / resampleStep));
    const segPts = [];
    for (let i = 0; i <= steps; i++) {
      const s = startS + (i / steps) * segArc;
      const pt = sampleAtArc(s);
      segPts.push([
        roundN((pt.x - padPx) / width, 4),
        roundN((pt.y - padPx) / height, 4),
      ]);
    }
    const pStart = sampleAtArc(startS);
    const pStartIn = sampleAtArc(startS + 6);
    const stDx = pStartIn.x - pStart.x;
    const stDy = pStartIn.y - pStart.y;
    const stL = Math.max(1e-5, Math.hypot(stDx, stDy));

    const pEnd = sampleAtArc(endS);
    const pEndIn = sampleAtArc(endS - 6);
    const enDx = pEndIn.x - pEnd.x;
    const enDy = pEndIn.y - pEnd.y;
    const enL = Math.max(1e-5, Math.hypot(enDx, enDy));

    segments.push({
      id: k,
      s0: roundN(((startS % totalLen) + totalLen) % totalLen / totalLen, 4),
      s1: roundN(((endS % totalLen) + totalLen) % totalLen / totalLen, 4),
      arcFrac: roundN(segArc / totalLen, 4),
      startCap: {
        x: roundN((pStart.x - padPx) / width, 4),
        y: roundN((pStart.y - padPx) / height, 4),
        tx: roundN(stDx / stL, 4),
        ty: roundN(stDy / stL, 4),
      },
      endCap: {
        x: roundN((pEnd.x - padPx) / width, 4),
        y: roundN((pEnd.y - padPx) / height, 4),
        tx: roundN(enDx / enL, 4),
        ty: roundN(enDy / enL, 4),
      },
      pts: segPts,
    });
  }

  return {
    version: 1,
    type: 'neon_contour',
    aspect: roundN(width / height, 4),
    offsetPx,
    totalArcPx: roundN(totalLen, 1),
    vertexCount: loop.length,
    segmentCount: segments.length,
    bounds: {
      minX: roundN(minX / width, 4),
      maxX: roundN(maxX / width, 4),
      minY: roundN(minY / height, 4),
      maxY: roundN(maxY / height, 4),
    },
    closedLoop: loop.map((p) => [
      roundN((p.x - padPx) / width, 4),
      roundN((p.y - padPx) / height, 4),
    ]),
    segments,
  };
}

/**
 * V5.0 Act V Scene 5B 专用：高保真二次元线稿（黑线白底/透明底）-> 确定性语义霓虹灯管矢量提取器
 * - 精准分离实心填色动漫双瞳（仅提取紧致瞳孔外廓 + 内部高光星环，绝不吞噬刘海/眉毛）
 * - Zhang-Suen 细化 + L-拐角单像素化净化 + 曲率引导贪心连续追踪（零丢线、零断发丝、零缺星边！）
 */
function extractNeonLineartFromRgba(rgba, width, height) {
  const N = width * height;
  const ink = new Uint8Array(N);

  // 1. Alpha-safe compositing over white -> clean binary ink mask
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      const o = idx * 4;
      const a = rgba[o + 3] / 255;
      const luma = (0.2126 * rgba[o] + 0.7152 * rgba[o + 1] + 0.0722 * rgba[o + 2]) * a + 255 * (1 - a);
      if (luma < 178) {
        ink[idx] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const cxImg = (minX + maxX) * 0.5;
  const cyImg = (minY + maxY) * 0.5;
  const halfSpan = Math.max(maxX - minX, maxY - minY) * 0.5;

  // 2. Compute 4-connected BFS inward distance on ink mask to isolate ONLY the two solid filled anime irises
  const dist = new Int16Array(N);
  dist.fill(-1);
  const queue = new Int32Array(N);
  let qh = 0;
  let qt = 0;
  for (let i = 0; i < N; i++) {
    if (!ink[i]) {
      dist[i] = 0;
      queue[qt++] = i;
    }
  }
  while (qh < qt) {
    const idx = queue[qh++];
    const x = idx % width;
    const y = (idx - x) / width;
    const nd = dist[idx] + 1;
    if (x > 0 && dist[idx - 1] < 0) { dist[idx - 1] = nd; queue[qt++] = idx - 1; }
    if (x < width - 1 && dist[idx + 1] < 0) { dist[idx + 1] = nd; queue[qt++] = idx + 1; }
    if (y > 0 && dist[idx - width] < 0) { dist[idx - width] = nd; queue[qt++] = idx - width; }
    if (y < height - 1 && dist[idx + width] < 0) { dist[idx + width] = nd; queue[qt++] = idx + width; }
  }

  // Tight iris-only boxes (below brows/bangs, containing ONLY the solid filled anime pupils + lashes)
  const irisLeftBox = { x0: Math.floor(width * 0.354), x1: Math.ceil(width * 0.464), y0: Math.floor(height * 0.530), y1: Math.ceil(height * 0.614) };
  const irisRightBox = { x0: Math.floor(width * 0.556), x1: Math.ceil(width * 0.666), y0: Math.floor(height * 0.490), y1: Math.ceil(height * 0.574) };
  const inBox = (x, y, b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;

  // Grow strictly from solid iris cores (dist >= 5) by 3px within ink inside the tight iris boxes
  const eyeMassMask = new Uint8Array(N);
  const growDist = new Int16Array(N);
  growDist.fill(-1);
  qh = 0;
  qt = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (dist[idx] >= 5 && (inBox(x, y, irisLeftBox) || inBox(x, y, irisRightBox))) {
        growDist[idx] = 0;
        eyeMassMask[idx] = 1;
        queue[qt++] = idx;
      }
    }
  }
  while (qh < qt) {
    const idx = queue[qh++];
    const gd = growDist[idx];
    if (gd >= 4) continue;
    const x = idx % width;
    const y = (idx - x) / width;
    const nbs = [
      x > 0 ? idx - 1 : -1,
      x < width - 1 ? idx + 1 : -1,
      y > 0 ? idx - width : -1,
      y < height - 1 ? idx + width : -1,
    ];
    for (const nb of nbs) {
      if (nb >= 0 && ink[nb] && growDist[nb] < 0) {
        const nx = nb % width;
        const ny = (nb - nx) / width;
        if (inBox(nx, ny, irisLeftBox) || inBox(nx, ny, irisRightBox)) {
          growDist[nb] = gd + 1;
          eyeMassMask[nb] = 1;
          queue[qt++] = nb;
        }
      }
    }
  }

  // Extract crisp smooth outer iris + inner white catchlight contours via Marching Squares on eyeMassMask
  function traceAllIsoLoops(maskArr, box) {
    const pad = 4;
    const bw = box.x1 - box.x0 + pad * 2 + 1;
    const bh = box.y1 - box.y0 + pad * 2 + 1;
    const field = new Float32Array(bw * bh);
    for (let y = 0; y < bh; y++) {
      const sy = box.y0 - pad + y;
      for (let x = 0; x < bw; x++) {
        const sx = box.x0 - pad + x;
        if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
          field[y * bw + x] = maskArr[sy * width + sx];
        }
      }
    }
    const smoothF = gaussianBlurFloatField(field, bw, bh, 1.1);
    const level = 0.5;
    const adj = new Map();
    const keyOf = (x, y) => `${Math.round(x * 16)},${Math.round(y * 16)}`;
    const addEdge = (x0, y0, x1, y1) => {
      const k0 = keyOf(x0, y0);
      const k1 = keyOf(x1, y1);
      if (k0 === k1) return;
      if (!adj.has(k0)) adj.set(k0, []);
      if (!adj.has(k1)) adj.set(k1, []);
      adj.get(k0).push({ key: k1, x: x1, y: y1, fromX: x0, fromY: y0 });
      adj.get(k1).push({ key: k0, x: x0, y: y0, fromX: x1, fromY: y1 });
    };
    const interp = (v0, v1) => {
      const dv = v1 - v0;
      if (Math.abs(dv) < 1e-6) return 0.5;
      return clamp((level - v0) / dv, 0.02, 0.98);
    };
    for (let y = 0; y < bh - 1; y++) {
      for (let x = 0; x < bw - 1; x++) {
        const v0 = smoothF[y * bw + x];
        const v1 = smoothF[y * bw + x + 1];
        const v2 = smoothF[(y + 1) * bw + x + 1];
        const v3 = smoothF[(y + 1) * bw + x];
        let code = 0;
        if (v0 >= level) code |= 1;
        if (v1 >= level) code |= 2;
        if (v2 >= level) code |= 4;
        if (v3 >= level) code |= 8;
        if (code === 0 || code === 15) continue;
        const pts = [];
        if ((code & 1) !== ((code >> 1) & 1)) pts.push([x + interp(v0, v1), y]);
        if (((code >> 1) & 1) !== ((code >> 2) & 1)) pts.push([x + 1, y + interp(v1, v2)]);
        if (((code >> 2) & 1) !== ((code >> 3) & 1)) pts.push([x + interp(v3, v2), y + 1]);
        if (((code >> 3) & 1) !== (code & 1)) pts.push([x, y + interp(v0, v3)]);
        if (pts.length === 2) {
          addEdge(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
        } else if (pts.length === 4) {
          addEdge(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
          addEdge(pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
        }
      }
    }
    const visited = new Set();
    const loops = [];
    for (const [startKey, neighbors] of adj.entries()) {
      if (visited.has(startKey) || neighbors.length === 0) continue;
      const loop = [];
      let currKey = startKey;
      let prevKey = null;
      let currX = neighbors[0].fromX;
      let currY = neighbors[0].fromY;
      for (let guard = 0; guard < 10000; guard++) {
        visited.add(currKey);
        loop.push([box.x0 - pad + currX, box.y0 - pad + currY]);
        const list = adj.get(currKey) || [];
        let next = null;
        for (const nb of list) {
          if (nb.key !== prevKey && !visited.has(nb.key)) {
            next = nb;
            break;
          }
        }
        if (!next) break;
        prevKey = currKey;
        currKey = next.key;
        currX = next.x;
        currY = next.y;
      }
      if (loop.length >= 12) {
        loop.push(loop[0]);
        loops.push(loop);
      }
    }
    return loops;
  }

  const leftEyeLoops = traceAllIsoLoops(eyeMassMask, irisLeftBox);
  const rightEyeLoops = traceAllIsoLoops(eyeMassMask, irisRightBox);

  // 3. Zhang-Suen Thinning on ALL thin ink lines (excluding ONLY solid filled iris interiors)
  const skel = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (ink[i] && !eyeMassMask[i]) skel[i] = 1;
  }

  const toRemove = [];
  for (let iter = 0; iter < 60; iter++) {
    let changed = false;
    for (let step = 0; step < 2; step++) {
      toRemove.length = 0;
      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          if (!skel[idx]) continue;
          const p2 = skel[idx - width];
          const p3 = skel[idx - width + 1];
          const p4 = skel[idx + 1];
          const p5 = skel[idx + width + 1];
          const p6 = skel[idx + width];
          const p7 = skel[idx + width - 1];
          const p8 = skel[idx - 1];
          const p9 = skel[idx - width - 1];

          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;

          const A =
            (p2 === 0 && p3 === 1 ? 1 : 0) +
            (p3 === 0 && p4 === 1 ? 1 : 0) +
            (p4 === 0 && p5 === 1 ? 1 : 0) +
            (p5 === 0 && p6 === 1 ? 1 : 0) +
            (p6 === 0 && p7 === 1 ? 1 : 0) +
            (p7 === 0 && p8 === 1 ? 1 : 0) +
            (p8 === 0 && p9 === 1 ? 1 : 0) +
            (p9 === 0 && p2 === 1 ? 1 : 0);
          if (A !== 1) continue;

          if (step === 0) {
            if (p2 * p4 * p6 !== 0) continue;
            if (p4 * p6 * p8 !== 0) continue;
          } else {
            if (p2 * p4 * p8 !== 0) continue;
            if (p2 * p6 * p8 !== 0) continue;
          }
          toRemove.push(idx);
        }
      }
      if (toRemove.length > 0) {
        changed = true;
        for (let k = 0; k < toRemove.length; k++) skel[toRemove[k]] = 0;
      }
    }
    if (!changed) break;
  }

  // 4. Redundant L-corner pixel cleanup (eliminates false 8-connected 2×2 triangles that broke diagonal hair & star lines!)
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      if (!skel[idx]) continue;
      const n = skel[idx - width];
      const s = skel[idx + width];
      const e = skel[idx + 1];
      const w = skel[idx - 1];
      const ne = skel[idx - width + 1];
      const nw = skel[idx - width - 1];
      const se = skel[idx + width + 1];
      const sw = skel[idx + width - 1];
      // Remove redundant 4-connected corner pixel if removing it keeps 8-connectivity intact
      if (
        (n && e && !s && !w && !sw) ||
        (e && s && !w && !n && !nw) ||
        (s && w && !n && !e && !ne) ||
        (w && n && !e && !s && !se)
      ) {
        skel[idx] = 0;
      }
    }
  }

  // 5. Curvature-Guided Greedy Continuous Skeleton Tracer (walks 100% of EVERY ink curve with ZERO dropped lines!)
  const DIRS8 = [
    [0, -1], [1, 0], [0, 1], [-1, 0],
    [1, -1], [1, 1], [-1, 1], [-1, -1],
  ];
  const getNeighbors8 = (idx) => {
    const x = idx % width;
    const y = (idx - x) / width;
    const out = [];
    for (let d = 0; d < 8; d++) {
      const nx = x + DIRS8[d][0];
      const ny = y + DIRS8[d][1];
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const nIdx = ny * width + nx;
        if (skel[nIdx]) out.push(nIdx);
      }
    }
    return out;
  };

  // Prune tiny <= 4px dead-end thinning spurs attached to junctions
  for (let pass = 0; pass < 2; pass++) {
    const eps = [];
    for (let i = 0; i < N; i++) {
      if (skel[i] && getNeighbors8(i).length === 1) eps.push(i);
    }
    for (const ep of eps) {
      if (!skel[ep]) continue;
      const twig = [ep];
      let prev = -1;
      let curr = ep;
      let hitJ = false;
      for (let step = 0; step < 5; step++) {
        const nbs = getNeighbors8(curr).filter((n) => n !== prev);
        if (nbs.length === 0) break;
        if (nbs.length >= 2) { hitJ = true; break; }
        prev = curr;
        curr = nbs[0];
        if (getNeighbors8(curr).length >= 3) { hitJ = true; break; }
        twig.push(curr);
      }
      if (hitJ && twig.length <= 4) {
        for (const p of twig) skel[p] = 0;
      }
    }
  }

  // Build adjacency & walk greedy continuous paths starting from endpoints first, then junctions, then pure loops
  const nbrMap = new Map();
  const deg = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!skel[i]) continue;
    const nbs = getNeighbors8(i);
    if (nbs.length > 0) {
      nbrMap.set(i, nbs);
      deg[i] = nbs.length;
    }
  }

  const visitedEdge = new Set();
  const visitedPixel = new Uint8Array(N);
  const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const chains = [];

  const traceGreedy = (startNode, firstNext) => {
    const pts = [startNode, firstNext];
    visitedEdge.add(edgeKey(startNode, firstNext));
    visitedPixel[startNode] = 1;
    visitedPixel[firstNext] = 1;

    let curr = firstNext;
    for (let guard = 0; guard < 12000; guard++) {
      const nbs = nbrMap.get(curr) || [];
      // Filter to unvisited edges
      const cands = [];
      for (let i = 0; i < nbs.length; i++) {
        const nb = nbs[i];
        if (!visitedEdge.has(edgeKey(curr, nb))) cands.push(nb);
      }
      if (cands.length === 0) break;

      let chosen = -1;
      if (cands.length === 1) {
        chosen = cands[0];
      } else {
        // Pick the candidate with smoothest directional continuation from recent 5px tangent!
        const backIdx = pts[Math.max(0, pts.length - 6)];
        const bx = backIdx % width;
        const by = (backIdx - bx) / width;
        const cx = curr % width;
        const cy = (curr - cx) / width;
        const tx = cx - bx;
        const ty = cy - by;
        const tl = Math.hypot(tx, ty) || 1;
        let bestDot = -2;
        for (let i = 0; i < cands.length; i++) {
          const nb = cands[i];
          const nx = nb % width;
          const ny = (nb - nx) / width;
          const dx = nx - cx;
          const dy = ny - cy;
          const dl = Math.hypot(dx, dy) || 1;
          const dot = (tx * dx + ty * dy) / (tl * dl);
          // Slight preference for unvisited pixels to avoid tight loops
          const bonus = visitedPixel[nb] ? -0.18 : 0;
          if (dot + bonus > bestDot) {
            bestDot = dot + bonus;
            chosen = nb;
          }
        }
        // If best turn is sharper than ~115° at a T-junction, end this stroke cleanly so sharp branches stay crisp
        if (bestDot < -0.42) break;
      }

      if (chosen < 0) break;
      visitedEdge.add(edgeKey(curr, chosen));
      pts.push(chosen);
      const hitStart = chosen === startNode && pts.length > 6;
      const alreadyVisitedMid = visitedPixel[chosen] && deg[chosen] >= 3 && pts.length > 4;
      visitedPixel[chosen] = 1;
      curr = chosen;
      if (hitStart || alreadyVisitedMid) break;
    }

    return pts.map((idx) => [idx % width, Math.floor(idx / width)]);
  };

  // Pass 1: Trace from all degree-1 endpoints (captures complete hair strands, fingers, lashes, blushes!)
  for (const [node, nbs] of nbrMap.entries()) {
    if (deg[node] !== 1) continue;
    for (const nb of nbs) {
      if (!visitedEdge.has(edgeKey(node, nb))) {
        chains.push(traceGreedy(node, nb));
      }
    }
  }
  // Pass 2: Trace remaining unvisited edges from junctions (captures stars, ears, chin, collars!)
  for (const [node, nbs] of nbrMap.entries()) {
    if (deg[node] < 3) continue;
    for (const nb of nbs) {
      if (!visitedEdge.has(edgeKey(node, nb))) {
        chains.push(traceGreedy(node, nb));
      }
    }
  }
  // Pass 3: Trace remaining pure closed loops (all degree-2 pixels)
  for (const [node, nbs] of nbrMap.entries()) {
    for (const nb of nbs) {
      if (!visitedEdge.has(edgeKey(node, nb))) {
        chains.push(traceGreedy(node, nb));
      }
    }
  }

  // 6. Corner-Preserving Smoothing + Douglas-Peucker Simplification
  function polyLength(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    return len;
  }

  function smoothCornerPreserving(pts, passes = 2) {
    if (pts.length < 5) return pts;
    const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 2.5;
    let cur = pts.map((p) => [p[0], p[1]]);
    for (let pass = 0; pass < passes; pass++) {
      const next = cur.map((p) => [p[0], p[1]]);
      const n = cur.length;
      for (let i = 1; i < n - 1; i++) {
        const p0 = cur[Math.max(0, i - 2)];
        const p1 = cur[i];
        const p2 = cur[Math.min(n - 1, i + 2)];
        const v1x = p1[0] - p0[0];
        const v1y = p1[1] - p0[1];
        const v2x = p2[0] - p1[0];
        const v2y = p2[1] - p1[1];
        const l1 = Math.hypot(v1x, v1y) || 1;
        const l2 = Math.hypot(v2x, v2y) || 1;
        const cosA = clamp((v1x * v2x + v1y * v2y) / (l1 * l2), -1, 1);
        if (cosA < 0.72) continue;
        next[i][0] = 0.25 * cur[i - 1][0] + 0.5 * cur[i][0] + 0.25 * cur[i + 1][0];
        next[i][1] = 0.25 * cur[i - 1][1] + 0.5 * cur[i][1] + 0.25 * cur[i + 1][1];
      }
      if (closed) {
        next[n - 1][0] = next[0][0];
        next[n - 1][1] = next[0][1];
      }
      cur = next;
    }
    return cur;
  }

  function rdpSimplify(pts, eps) {
    if (pts.length <= 3) return pts;
    let maxD = -1;
    let idx = -1;
    const a = pts[0];
    const b = pts[pts.length - 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;
    for (let i = 1; i < pts.length - 1; i++) {
      let d;
      if (lenSq < 1e-6) {
        d = Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]);
      } else {
        const t = clamp(((pts[i][0] - a[0]) * dx + (pts[i][1] - a[1]) * dy) / lenSq, 0, 1);
        d = Math.hypot(pts[i][0] - (a[0] + t * dx), pts[i][1] - (a[1] + t * dy));
      }
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps && idx > 0) {
      const left = rdpSimplify(pts.slice(0, idx + 1), eps);
      const right = rdpSimplify(pts.slice(idx), eps);
      return left.slice(0, -1).concat(right);
    }
    return [a, b];
  }

  // Exact rotated concave diamond check for the Big Right-Temple Gemini ✦ Star (center 0.718, 0.344)
  const isInsideBigStarPx = (x, y) => {
    const nx = x / width;
    const ny = y / height;
    // Rotate slightly (-12 deg) into the star's natural axis so right twin bun curls stay outside!
    const dx = nx - 0.712;
    const dy = ny - 0.346;
    const ca = 0.978;
    const sa = -0.208;
    const rx = dx * ca - dy * sa;
    const ry = dx * sa + dy * ca;
    return Math.abs(rx) / 0.088 + Math.abs(ry) / 0.108 <= 1.06 && nx >= 0.632 && nx <= 0.796 && ny >= 0.244 && ny <= 0.452;
  };

  // Split any long continuous chain that crosses into/out of the Big Gemini Star so ALL 4 concave star edges
  // become dedicated pure diamond-cyan star strokes without coloring adjacent ear/hair/bun lines!
  const splitChains = [];
  for (const ch of chains) {
    let insideCnt = 0;
    for (let i = 0; i < ch.length; i++) {
      if (isInsideBigStarPx(ch[i][0], ch[i][1])) insideCnt++;
    }
    if (insideCnt === 0 || insideCnt === ch.length) {
      splitChains.push(ch);
      continue;
    }
    let cur = [ch[0]];
    let curIn = isInsideBigStarPx(ch[0][0], ch[0][1]);
    for (let i = 1; i < ch.length; i++) {
      const nextIn = isInsideBigStarPx(ch[i][0], ch[i][1]);
      cur.push(ch[i]);
      if (nextIn !== curIn && cur.length >= 4) {
        splitChains.push(cur);
        cur = [ch[i]];
        curIn = nextIn;
      }
    }
    if (cur.length >= 2) splitChains.push(cur);
  }

  // 7. Semantic Neon Gas & Role Classifier (measured pixel-exact against neon_cat_lineart.png!)
  function classifyStroke(pts, forcedRole = null) {
    if (forcedRole === 'eyeL') return { gas: 'magenta', role: 'eyeL', lw: 1.04 };
    if (forcedRole === 'eyeR') return { gas: 'gold', role: 'eyeR', lw: 0.90 };

    let sx = 0;
    let sy = 0;
    let bx0 = Infinity;
    let bx1 = -Infinity;
    let by0 = Infinity;
    let by1 = -Infinity;
    for (const [x, y] of pts) {
      const nx = x / width;
      const ny = y / height;
      sx += nx;
      sy += ny;
      if (nx < bx0) bx0 = nx;
      if (nx > bx1) bx1 = nx;
      if (ny < by0) by0 = ny;
      if (ny > by1) by1 = ny;
    }
    const cx = sx / pts.length;
    const cy = sy / pts.length;
    const len = polyLength(pts);

    const inSmallStar = (nx, ny) => nx >= 0.648 && nx <= 0.714 && ny >= 0.382 && ny <= 0.464;
    const inChestStar = (nx, ny) => nx >= 0.502 && nx <= 0.592 && ny >= 0.818 && ny <= 0.924;

    let bigStarHits = 0;
    let smallStarHits = 0;
    let chestStarHits = 0;
    for (const [x, y] of pts) {
      const nx = x / width;
      const ny = y / height;
      if (isInsideBigStarPx(x, y)) bigStarHits++;
      if (inSmallStar(nx, ny)) smallStarHits++;
      if (inChestStar(nx, ny)) chestStarHits++;
    }
    if (
      bigStarHits / pts.length >= 0.58 ||
      smallStarHits / pts.length >= 0.68 ||
      chestStarHits / pts.length >= 0.68
    ) {
      return { gas: 'cyan', role: 'star', lw: 1.08 };
    }

    // Left Eye lashes / crease
    if (cx >= 0.342 && cx <= 0.466 && cy >= 0.505 && cy <= 0.616 && len < 140) {
      return { gas: 'magenta', role: 'eyeL', lw: 0.94 };
    }
    // Right Eye lashes / crease
    if (cx >= 0.542 && cx <= 0.672 && cy >= 0.465 && cy <= 0.576 && len < 140) {
      return { gas: 'gold', role: 'eyeR', lw: 0.84 };
    }

    // Cheek blush ticks (`///`)
    if (
      ((cx >= 0.390 && cx <= 0.458 && cy >= 0.614 && cy <= 0.662) ||
        (cx >= 0.588 && cx <= 0.654 && cy >= 0.574 && cy <= 0.622)) &&
      len < 36
    ) {
      return { gas: 'rose', role: 'blush', lw: 0.78 };
    }

    // Nose dot & sweet curved smile
    if (cx >= 0.488 && cx <= 0.580 && cy >= 0.602 && cy <= 0.692 && len < 80) {
      return { gas: 'rose', role: 'mouth', lw: 0.98 };
    }

    // Chin contour & both chin-cupping hands + forearms
    if (cx >= 0.326 && cx <= 0.728 && cy >= 0.606 && cy <= 0.935 && bx0 >= 0.312 && bx1 <= 0.748) {
      const isOuterHair = (cx < 0.375 && cy > 0.72) || (cx > 0.685 && cy > 0.72);
      if (!isOuterHair) {
        return { gas: 'rose', role: 'hands', lw: 0.96 };
      }
    }

    // Cat Ears, Ahoge Curl & Twin Hair Buns
    if (
      (cy < 0.235 && cx >= 0.37 && cx <= 0.55) ||
      (cx < 0.38 && cy < 0.425) ||
      (cx >= 0.53 && cx <= 0.75 && cy < 0.275) ||
      (cx < 0.265 && cy >= 0.35 && cy <= 0.53) ||
      (cx > 0.715 && cy >= 0.23 && cy <= 0.44)
    ) {
      return { gas: 'violet', role: 'ear', lw: 1.02 };
    }

    // Flowing bangs, long hair waves & shoulders
    return { gas: cy < 0.55 ? 'violet' : 'indigo', role: 'hair', lw: 0.96 };
  }

  const strokes = [];
  const pushStroke = (rawPts, forcedRole = null, eps = 1.05) => {
    const len = polyLength(rawPts);
    const cls = classifyStroke(rawPts, forcedRole);
    const minLen =
      forcedRole
        ? 14.0
        : cls.role === 'blush' || cls.role === 'mouth'
          ? 4.0
          : cls.role === 'eyeL' || cls.role === 'eyeR'
            ? 6.0
            : 7.5;
    if (len < minLen) return;

    const smoothed = smoothCornerPreserving(rawPts, forcedRole ? 3 : 3);
    const simplified = rdpSimplify(smoothed, forcedRole ? 0.85 : eps);
    if (simplified.length < 2) return;

    const normPts = simplified.map(([x, y]) => [
      roundN((x - cxImg) / halfSpan, 4),
      roundN((y - cyImg) / halfSpan, 4),
    ]);

    strokes.push({
      id: `s_${strokes.length}`,
      gas: cls.gas,
      role: cls.role,
      lw: cls.lw,
      arcPx: roundN(len, 1),
      pts: normPts,
    });
  };

  for (const loop of leftEyeLoops) pushStroke(loop, 'eyeL', 0.85);
  for (const loop of rightEyeLoops) pushStroke(loop, 'eyeR', 0.85);
  for (const ch of splitChains) pushStroke(ch, null, 1.05);

  const rolePriority = { eyeL: 0, eyeR: 1, star: 2, mouth: 3, blush: 4, hands: 5, ear: 6, hair: 7 };
  strokes.sort((a, b) => (rolePriority[a.role] ?? 9) - (rolePriority[b.role] ?? 9) || b.arcPx - a.arcPx);

  const kept = strokes.map((s, idx) => ({ ...s, id: `${s.role}_${idx}` }));

  const meanOfRole = (roleName) => {
    let sx = 0;
    let sy = 0;
    let cnt = 0;
    for (const st of kept) {
      if (st.role !== roleName) continue;
      for (const [u, v] of st.pts) {
        sx += u;
        sy += v;
        cnt++;
      }
    }
    return cnt > 0 ? { u: roundN(sx / cnt, 4), v: roundN(sy / cnt, 4) } : { u: 0, v: 0 };
  };

  const roleCounts = {};
  for (const s of kept) roleCounts[s.role] = (roleCounts[s.role] || 0) + 1;

  return {
    version: 2,
    type: 'neon_lineart',
    strokeCount: kept.length,
    roleCounts,
    anchors: {
      leftEye: meanOfRole('eyeL'),
      rightEye: meanOfRole('eyeR'),
      bigStar: {
        u: roundN((0.718 * width - cxImg) / halfSpan, 4),
        v: roundN((0.344 * height - cyImg) / halfSpan, 4),
      },
      smallStar: {
        u: roundN((0.680 * width - cxImg) / halfSpan, 4),
        v: roundN((0.422 * height - cyImg) / halfSpan, 4),
      },
      chestStar: {
        u: roundN((0.546 * width - cxImg) / halfSpan, 4),
        v: roundN((0.870 * height - cyImg) / halfSpan, 4),
      },
    },
    strokes: kept,
  };
}

/**
 * 使用无头浏览器 Canvas 解码本地图片为确定性 RGBA 像素缓冲区
 */
async function decodeImageWithBrowser(page, imgPath, maxWidth) {
  const ext = path.extname(imgPath).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.svg'
          ? 'image/svg+xml'
          : 'image/jpeg';
  const b64 = fs.readFileSync(imgPath).toString('base64');
  const dataUrl = `data:${mime};base64,${b64}`;

  const decoded = await page.evaluate(
    async ({ src, maxW }) => {
      const img = new Image();
      img.decoding = 'sync';
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Image decode failed'));
        img.src = src;
      });
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const scale = natW > maxW ? maxW / natW : 1;
      const w = Math.max(1, Math.round(natW * scale));
      const h = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;

      // 通过 Base64 返回二进制 RGBA，比 JSON 数组快一个数量级
      const chunkSize = 0x8000;
      let bin = '';
      for (let i = 0; i < data.length; i += chunkSize) {
        bin += String.fromCharCode(...data.subarray(i, i + chunkSize));
      }
      return {
        sourceWidth: natW,
        sourceHeight: natH,
        width: w,
        height: h,
        rgbaB64: btoa(bin),
      };
    },
    { src: dataUrl, maxW: maxWidth }
  );

  const buf = Buffer.from(decoded.rgbaB64, 'base64');
  return {
    sourceWidth: decoded.sourceWidth,
    sourceHeight: decoded.sourceHeight,
    width: decoded.width,
    height: decoded.height,
    rgba: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
  };
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const jobs = [];
  for (const spec of ASSET_SPECS) {
    const names = spec.baseNames || [spec.baseName];
    const imgPath = findConceptImage(names);
    if (imgPath) {
      jobs.push({ spec, imgPath });
    } else {
      console.log(`[EXTRACT] Skip optional concept "${names.join('|')}.*" (not present in assets/concepts/)`);
    }
  }

  const manifestAssets = {};

  if (jobs.length > 0) {
    const executablePath = findLocalBrowser();
    const browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent('<!DOCTYPE html><html><body></body></html>');

      for (const { spec, imgPath } of jobs) {
        const relSrc = path.relative(PROJECT_ROOT, imgPath).replace(/\\/g, '/');
        const decoded = await decodeImageWithBrowser(page, imgPath, spec.maxWidth);

        let payload;
        if (spec.type === 'point_cloud') {
          payload = extractPointCloudFromRgba(decoded.rgba, decoded.width, decoded.height, spec);
        } else if (spec.type === 'vector_contours') {
          payload = extractVectorContoursFromRgba(decoded.rgba, decoded.width, decoded.height, spec);
        } else if (spec.type === 'neon_contour') {
          payload = extractNeonContourFromRgba(decoded.rgba, decoded.width, decoded.height, spec);
        } else if (spec.type === 'neon_lineart') {
          payload = extractNeonLineartFromRgba(decoded.rgba, decoded.width, decoded.height, spec);
        } else {
          payload = extractFourierContourFromRgba(decoded.rgba, decoded.width, decoded.height, spec);
        }

        const fullPayload = {
          source: relSrc,
          sourceWidth: decoded.sourceWidth,
          sourceHeight: decoded.sourceHeight,
          sampleWidth: decoded.width,
          sampleHeight: decoded.height,
          ...payload,
        };

        const outPath = path.join(OUTPUT_DIR, spec.outFile);
        fs.writeFileSync(outPath, JSON.stringify(fullPayload));
        const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);

        manifestAssets[spec.key] = {
          type: spec.type,
          url: `/src/assets/extracted/${spec.outFile}`,
          source: relSrc,
        };

        console.log(
          `[EXTRACT] ${relSrc} (${decoded.sourceWidth}x${decoded.sourceHeight}) -> src/assets/extracted/${spec.outFile} (${sizeKb} KB)`
        );
      }
    } finally {
      await browser.close();
    }
  }

  // 写入确定性清单文件（不含变化时间戳，确保重复执行字节级幂等）
  const manifestPath = path.join(OUTPUT_DIR, 'manifest.json');
  const manifest = {
    version: 1,
    assets: manifestAssets,
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`[EXTRACT] Manifest updated -> src/assets/extracted/manifest.json (${Object.keys(manifestAssets).length} asset(s))`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[EXTRACT ERROR]', err);
    process.exit(1);
  });
}
