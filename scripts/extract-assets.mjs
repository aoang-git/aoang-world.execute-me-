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
 * 提取亮度/边缘/色彩加权的无放回确定性点云（Efraimidis-Spirakis + Hilbert 空间曲线排序）
 */
export function extractPointCloudFromRgba(rgba, width, height, spec) {
  if (spec.profile === 'stardust_pose') {
    return extractStardustPoseCloudFromRgba(rgba, width, height, spec);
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
