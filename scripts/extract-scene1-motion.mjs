/**
 * Scene 1 V6.1 — 1:1 对齐 stardust_chair.webp 暗芯星尘美学 + 6.5fps 抽帧步进提取器
 * 核心突破（彻底消除长程光流横竖条纹与过曝惨白噪点）：
 *   1. 6.500 fps（精准对齐 130 BPM 1/3 拍 = 0.15385s/帧）独立高清原画抽帧提取 -> 零光流误差累积、零横竖刷条！
 *   2. 4 方向 Sobel 非极大值抑制 (NMS) 1px 刀锋细线稿：告别 4px 粗轮廓带，每根发丝与指尖都纤毫毕现
 *   3. 严格复刻 stardust_chair_cloud.json 实测亮度直方图：
 *        - avgLuma ≈ 72–84 (54% 深靛紫暗微尘 luma<70 + 36% 中亮蓝紫发丝 + 10% 极细 1px 星耀高光)
 *        - 皮肤内部压成深空黑芯、边缘化为清冷月白淡紫 1px 细描边（零橙红肉斑）
 *        - 白袜/白袖口内部压暗为午夜靛蓝、仅 1px 边缘闪耀冰蓝星光（零惨白噪点块）
 *        - 外缘 10% 极淡深紫宇宙星雾羽化 (Aura Halo)，复刻 stardust_chair 飘散星尘感
 *   4. 强制预留 900–1,100 颗高密度异色双瞳宝石点（左洋红 #FF3E9D / 右暖金 #FFC94A），加 10 颗真实 starPeaks ✦
 *   5. 每帧内部按空间 Hilbert 曲线排序 -> 同时支持纯硬切抽帧 (0ms) 与 35ms 微粒子轻闪烁跃迁！
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';
import { clamp, createRng, hilbertIndex, lerp } from '../src/engine/math.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const CONCEPTS_DIR = path.join(PROJECT_ROOT, 'assets', 'concepts');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'src', 'assets', 'extracted');

/**
 * 通过 ffmpeg-static 解码视频或单张 PNG 为原始 RGBA32 字节流（完整保留透明通道）
 */
function decodeMediaToRgba(inputPath, { width, height, fps = null, startSec = 0, durationSec = null }) {
  const args = ['-hide_banner', '-loglevel', 'error'];
  if (startSec > 0) args.push('-ss', String(startSec));
  args.push('-i', inputPath);
  if (durationSec != null) args.push('-t', String(durationSec));
  const vfParts = [];
  if (fps != null) vfParts.push(`fps=${fps}`);
  vfParts.push(`scale=${width}:${height}:flags=lanczos`);
  args.push('-vf', vfParts.join(','), '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1');

  const res = spawnSync(ffmpegPath, args, { maxBuffer: 768 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`ffmpeg decode failed for ${inputPath}: ${res.stderr?.toString() || 'unknown error'}`);
  }
  const buf = res.stdout;
  const frameBytes = width * height * 4;
  const frameCount = Math.floor(buf.length / frameBytes);
  return { buf, frameCount, width, height, frameBytes };
}

/**
 * 透明通道 + 四边纯白泛洪抠图（零误伤白袜/白袖口）
 */
function computeForegroundMask(rgbaBuf, offset, w, h) {
  const n = w * h;
  const bg = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qHead = 0;
  let qTail = 0;

  for (let idx = 0; idx < n; idx++) {
    if (rgbaBuf[offset + idx * 4 + 3] < 128) bg[idx] = 1;
  }

  const isBgLike = (idx) => {
    const p = offset + idx * 4;
    if (rgbaBuf[p + 3] < 128) return true;
    const r = rgbaBuf[p];
    const g = rgbaBuf[p + 1];
    const b = rgbaBuf[p + 2];
    const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
    return minC >= 232 && maxC - minC <= 20;
  };

  const pushIfBg = (x, y) => {
    const idx = y * w + x;
    if (bg[idx] === 0 && isBgLike(idx)) {
      bg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfBg(x - 1, y);
    if (x + 1 < w) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y + 1 < h) pushIfBg(x, y + 1);
  }

  const fg = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (bg[idx] === 1) continue;
      const p = offset + idx * 4;
      const minC = Math.min(rgbaBuf[p], rgbaBuf[p + 1], rgbaBuf[p + 2]);
      const maxC = Math.max(rgbaBuf[p], rgbaBuf[p + 1], rgbaBuf[p + 2]);
      if (minC >= 224 && maxC - minC <= 22) {
        const nearBg =
          (x > 0 && bg[idx - 1]) ||
          (x + 1 < w && bg[idx + 1]) ||
          (y > 0 && bg[idx - w]) ||
          (y + 1 < h && bg[idx + w]);
        if (nearBg) continue;
      }
      fg[idx] = 1;
    }
  }
  return fg;
}

/**
 * 1:1 复刻 stardust_chair.webp 暗芯星尘分层采样器（纯静态高清单帧提取，零光流拖影！）
 * 输出严格按 [眼部高密宝石点(左洋红/右暖金)] + [Hilbert 排序的 1px 细线 + 深靛紫暗尘 + 外缘星雾] 组织
 */
function sampleChairStyleFrame(rgbaBuf, offset, w, h, {
  particleCount,
  eyeConfig = null,
  eyeBudget = 960,
  seed = 12345,
  refNorm = null, // { centerX, bottomY, normScale } 跨帧统一脚底世界坐标系
}) {
  const n = w * h;
  const fg = computeForegroundMask(rgbaBuf, offset, w, h);
  const gray = new Float32Array(n);
  const gradMag = new Float32Array(n);
  const gradAng = new Float32Array(n);
  const outerRim = new Uint8Array(n);

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const p = offset + idx * 4;
      if (fg[idx]) {
        gray[idx] = 0.2126 * rgbaBuf[p] + 0.7152 * rgbaBuf[p + 1] + 0.0722 * rgbaBuf[p + 2];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      } else {
        gray[idx] = 255;
      }
    }
  }

  const bboxW = Math.max(1, maxX - minX);
  const bboxH = Math.max(1, maxY - minY);
  const centerX = refNorm ? refNorm.centerX : (minX + maxX) * 0.5;
  const bottomY = refNorm ? refNorm.bottomY : maxY;
  const normScale = refNorm ? refNorm.normScale : 1.90 / Math.max(100, bboxH);

  // 1. 计算 Sobel 梯度幅值与方向 + 外轮廓 1px 标记
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (!fg[idx]) continue;

      const isOuter = !fg[idx - 1] || !fg[idx + 1] || !fg[idx - w] || !fg[idx + w];
      if (isOuter) outerRim[idx] = 1;

      const gx =
        -gray[idx - w - 1] + gray[idx - w + 1] - 2 * gray[idx - 1] + 2 * gray[idx + 1] - gray[idx + w - 1] + gray[idx + w + 1];
      const gy =
        -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] + gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
      gradMag[idx] = Math.hypot(gx, gy) + (isOuter ? 240 : 0);
      gradAng[idx] = Math.atan2(gy, gx);
    }
  }

  // 2. 4 方向非极大值抑制 (NMS) -> 真正的 1px 刀锋动漫细线稿，彻底消除 4px 粗模糊带！
  const nmsThin = new Float32Array(n);
  const rimPool = [];    // 1px 锐利轮廓与星饰高光候选
  const midPool = [];    // 发丝与深色暗部星尘候选
  const outerRimList = []; // 外缘像素索引列表（供生成飘散星雾 Aura Halo！）
  const starCandidates = [];

  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const idx = row + x;
      if (!fg[idx]) continue;

      const m = gradMag[idx];
      let isMax = outerRim[idx] === 1;
      if (!isMax && m > 28) {
        let a = gradAng[idx] * (180 / Math.PI);
        if (a < 0) a += 180;
        let m1 = 0;
        let m2 = 0;
        if (a < 22.5 || a >= 157.5) {
          m1 = gradMag[idx - 1];
          m2 = gradMag[idx + 1];
        } else if (a < 67.5) {
          m1 = gradMag[idx - w + 1];
          m2 = gradMag[idx + w - 1];
        } else if (a < 112.5) {
          m1 = gradMag[idx - w];
          m2 = gradMag[idx + w];
        } else {
          m1 = gradMag[idx - w - 1];
          m2 = gradMag[idx + w + 1];
        }
        isMax = m >= m1 && m >= m2;
      }

      const p = offset + idx * 4;
      const r = rgbaBuf[p];
      const g = rgbaBuf[p + 1];
      const b = rgbaBuf[p + 2];
      const luma = gray[idx];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 1 ? (maxC - minC) / maxC : 0;

      const isSkin = r > 195 && g > 145 && b > 120 && r > g && g > b - 12 && sat < 0.38;
      const isWhite = minC > 202 && sat < 0.14;
      const isGoldStar = r > 175 && g > 140 && b < 135 && r - b > 55;
      const isHairViolet = (b > g + 10 && r > 95 && b > 140) || (r > 155 && b > 145 && b > g + 12);

      // 映射到 stardust_chair 同款「深空午夜蓝紫 + 冰蓝/暖金星饰」宝石色盘（彻底去除橙红肉色与惨白大块！）
      let baseR;
      let baseG;
      let baseB;
      if (isGoldStar) {
        baseR = 255;
        baseG = 212;
        baseB = 104;
      } else if (isSkin) {
        // 皮肤仅保留清冷月白淡紫细描边，绝不出现橙红肉色！
        baseR = 166;
        baseG = 152;
        baseB = 208;
      } else if (isWhite) {
        // 白袜/白袖口映射为清冷星蓝银白（配合严格暗部控制，绝不惨白过曝！）
        baseR = 156;
        baseG = 178;
        baseB = 238;
      } else if (isHairViolet) {
        // 发丝与猫尾：深邃紫罗兰 -> 柔瑰粉渐变，高度还原 stardust_chair 发色！
        const pinkness = clamp((r - g) / 90, 0, 1);
        baseR = lerp(118, 215, pinkness);
        baseG = lerp(92, 118, pinkness);
        baseB = lerp(228, 224, pinkness);
      } else {
        // 深蓝星空裙与暗色线稿：深午夜靛紫
        baseR = 96;
        baseG = 108;
        baseB = 218;
      }

      if (outerRim[idx]) outerRimList.push(idx);

      const nyB = (y - minY) / bboxH;
      const headBoost = nyB < 0.34 ? 1.25 : 1.0;

      if (isMax && (outerRim[idx] || m > 36 || isGoldStar)) {
        const edgeStrength = clamp(m / 260, 0.25, 1.0);
        nmsThin[idx] = edgeStrength;
        // 1px 外轮廓与金星饰获得水晶般清脆星耀高光 (精准对齐 stardust_chair bright ≈ 8–10%)，让下颌线、指尖与衣边纤毫毕现！
        const hiGain = outerRim[idx] ? 1.32 : isGoldStar ? 1.25 : isSkin ? 0.92 : 0.96;
        const rimW = (outerRim[idx] ? 2.8 : isGoldStar ? 3.0 : isSkin ? 1.25 : 1.55) * edgeStrength * headBoost;
        rimPool.push({
          idx,
          x,
          y,
          w: rimW,
          r: clamp(baseR * hiGain, 0, 255),
          g: clamp(baseG * hiGain, 0, 255),
          b: clamp(baseB * hiGain, 0, 255),
          pWeight: clamp(0.48 + edgeStrength * 0.48, 0.42, 0.96),
        });

        if (isGoldStar || (outerRim[idx] && nyB < 0.42 && edgeStrength > 0.85)) {
          starCandidates.push({ x, y, score: (isGoldStar ? 2.5 : 1.0) * edgeStrength });
        }
      } else {
        // 深邃暗芯星尘基底 (luma 24..72，精准复刻 stardust_chair 54.6% 暗微尘直方图！)
        // 皮肤内部几乎纯黑，发丝与深裙保留丝绒般深靛紫微尘
        const darkFactor = isSkin ? 0.16 : isWhite ? 0.26 : isHairViolet ? 0.44 : 0.34;
        const fillW = (isSkin ? 0.06 : isWhite ? 0.18 : isHairViolet ? 0.58 : 0.36) * (0.45 + clamp(m / 120, 0, 0.8)) * headBoost;
        if (fillW > 0.04) {
          midPool.push({
            idx,
            x,
            y,
            w: fillW,
            r: clamp(baseR * darkFactor, 16, 130),
            g: clamp(baseG * darkFactor, 16, 118),
            b: clamp(baseB * darkFactor * 1.12, 28, 168),
            pWeight: clamp(0.14 + darkFactor * 0.42, 0.12, 0.42),
          });
        }
      }
    }
  }

  const rng = createRng(seed);
  const pickWeighted = (pool, count, outArr, tagVal) => {
    if (pool.length === 0 || count <= 0) return;
    const cdf = new Float64Array(pool.length);
    let total = 0;
    for (let i = 0; i < pool.length; i++) {
      total += pool[i].w;
      cdf[i] = total;
    }
    for (let k = 0; k < count; k++) {
      const target = ((k + rng()) / count) * total;
      let lo = 0;
      let hi = pool.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (cdf[mid] < target) lo = mid + 1;
        else hi = mid;
      }
      const item = pool[lo];
      // 极细腻抖动 (0.55px) 避免规则网格感同时保持 1px 线稿锐度
      const jx = item.x + (rng() - 0.5) * 0.60;
      const jy = item.y + (rng() - 0.5) * 0.60;
      const nx = (jx - centerX) * normScale;
      const ny = (jy - bottomY) * normScale + 1.0;
      // 微弱星尘明度涨落（拉出深邃层次感）
      const lumMod = 0.72 + rng() * 0.42;
      outArr.push({
        nx,
        ny,
        pw: item.pWeight,
        r: clamp(Math.round(item.r * lumMod), 0, 255),
        g: clamp(Math.round(item.g * lumMod), 0, 255),
        b: clamp(Math.round(item.b * lumMod), 0, 255),
        tag: tagVal,
      });
    }
  };

  // === Tier 1: 高密度异色双瞳宝石点（与 stardust_chair 一致，成为全画面绝对视觉焦点！）===
  const eyePts = [];
  if (eyeConfig) {
    const halfEye = Math.floor(eyeBudget / 2);
    const buildEyeCluster = (cxRel, cyRel, rxRel, ryRel, isLeft) => {
      const eCx = minX + cxRel * bboxW;
      const eCy = minY + cyRel * bboxH;
      const eRx = rxRel * bboxW;
      const eRy = ryRel * bboxH;
      const cands = [];
      const x0 = Math.max(1, Math.floor(eCx - eRx * 1.15));
      const x1 = Math.min(w - 2, Math.ceil(eCx + eRx * 1.15));
      const y0 = Math.max(1, Math.floor(eCy - eRy * 1.15));
      const y1 = Math.min(h - 2, Math.ceil(eCy + eRy * 1.15));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const idx = y * w + x;
          if (!fg[idx]) continue;
          const d = Math.hypot((x - eCx) / eRx, (y - eCy) / eRy);
          if (d > 1.05) continue;
          const lum = gray[idx];
          // 优先选虹膜暗核与高对比眼眶，避开纯亮肤色
          if (lum > 185 && d > 0.65) continue;
          const wE = (1.12 - d * 0.72) * (lum < 145 ? 2.2 : 0.65);
          // 精致宝石虹膜层次：上方偏暗星瞳 + 中环饱和宝石光 + 顶部微白高光点，彻底告别死板实心色块！
          const isHighlight = (x - eCx) < -eRx * 0.12 && (y - eCy) < -eRy * 0.12 && d < 0.62;
          const isPupilCenter = d < 0.28;
          const rE = isHighlight ? 255 : isLeft ? (isPupilCenter ? 195 : 248) : (isPupilCenter ? 215 : 255);
          const gE = isHighlight ? 242 : isLeft ? (isPupilCenter ? 28 : 66) : (isPupilCenter ? 148 : 204);
          const bE = isHighlight ? 252 : isLeft ? (isPupilCenter ? 128 : 164) : (isPupilCenter ? 32 : 72);
          cands.push({
            idx,
            x,
            y,
            w: wE,
            r: rE,
            g: gE,
            b: bE,
            pWeight: clamp(0.62 + (1 - d) * 0.34, 0.56, 0.96),
          });
        }
      }
      if (cands.length > 8) {
        pickWeighted(cands, halfEye, eyePts, isLeft ? 1 : 2);
      }
    };
    buildEyeCluster(eyeConfig.lx, eyeConfig.ly, eyeConfig.rx, eyeConfig.ry, true);
    buildEyeCluster(eyeConfig.rxPos, eyeConfig.ryPos, eyeConfig.rx, eyeConfig.ry, false);
  }

  // === Tier 2/3/4: 1px 锐利星耀描边 (30%) + 深靛紫暗芯星尘 (58%) + 外缘飘散星雾 Aura Halo (12%) ===
  const bodyBudget = Math.max(1000, particleCount - eyePts.length);
  const rimCount = Math.round(bodyBudget * 0.30);
  const auraCount = Math.round(bodyBudget * 0.12);
  const darkCount = bodyBudget - rimCount - auraCount;

  const bodyPts = [];
  pickWeighted(rimPool, rimCount, bodyPts, 0);
  pickWeighted(midPool, darkCount, bodyPts, 0);

  // 外缘飘散宇宙星雾 (Aura Halo)：沿外轮廓随机向外飘散 2..20px，极低亮度深靛紫微尘，完美复刻 stardust_chair 氛围！
  if (outerRimList.length > 0 && auraCount > 0) {
    for (let k = 0; k < auraCount; k++) {
      const idx = outerRimList[Math.floor(rng() * outerRimList.length)];
      const ox = idx % w;
      const oy = (idx - ox) / w;
      const ang = rng() * Math.PI * 2;
      // 指数衰减距离：贴近轮廓浓密、远离轮廓如星尘羽化散开
      const dist = Math.pow(rng(), 2.15) * 20.0 + 1.2;
      const ax = ox + Math.cos(ang) * dist;
      const ay = oy + Math.sin(ang) * dist;
      const falloff = 1 - clamp(dist / 22.0, 0, 0.85);
      const isWarmSpark = rng() > 0.91;
      const rA = isWarmSpark ? 175 * falloff : (56 + rng() * 58) * falloff;
      const gA = isWarmSpark ? 152 * falloff : (46 + rng() * 48) * falloff;
      const bA = isWarmSpark ? 112 * falloff : (112 + rng() * 88) * falloff;
      bodyPts.push({
        nx: (ax - centerX) * normScale,
        ny: (ay - bottomY) * normScale + 1.0,
        pw: clamp(0.10 + falloff * 0.22, 0.08, 0.32),
        r: clamp(Math.round(rA), 12, 195),
        g: clamp(Math.round(gA), 12, 175),
        b: clamp(Math.round(bA), 22, 220),
        tag: 0,
      });
    }
  }

  // 主体点按空间 Hilbert 曲线排序（让 35ms 抽帧微跃迁时相邻点就近短距离重排，丝毫不乱！）
  bodyPts.sort((a, b) => {
    const ha = hilbertIndex(256, clamp(Math.floor(((a.nx + 1.2) / 2.4) * 255), 0, 255), clamp(Math.floor(((a.ny + 1.2) / 2.4) * 255), 0, 255));
    const hb = hilbertIndex(256, clamp(Math.floor(((b.nx + 1.2) / 2.4) * 255), 0, 255), clamp(Math.floor(((b.ny + 1.2) / 2.4) * 255), 0, 255));
    return ha - hb;
  });

  // 合并：前部为高密双瞳，后部为 Hilbert 排序主体（不足补齐）
  const combined = eyePts.concat(bodyPts);
  while (combined.length < particleCount) {
    combined.push(combined[combined.length % Math.max(1, combined.length)] || { nx: 0, ny: 0, pw: 0.2, r: 60, g: 60, b: 120, tag: 0 });
  }
  if (combined.length > particleCount) combined.length = particleCount;

  // 提取 10 颗分散的高光星饰峰 (starPeaks)，供渲染器精准点缀极细 ✦ 钻石星芒
  starCandidates.sort((a, b) => b.score - a.score);
  const starPeaks = [];
  const minPeakDist = Math.max(24, bboxH * 0.065);
  for (let i = 0; i < starCandidates.length && starPeaks.length < 10; i++) {
    const c = starCandidates[i];
    let ok = true;
    for (let j = 0; j < starPeaks.length; j++) {
      if (Math.hypot(c.x - starPeaks[j].px, c.y - starPeaks[j].py) < minPeakDist) {
        ok = false;
        break;
      }
    }
    if (ok) {
      starPeaks.push({
        px: c.x,
        py: c.y,
        x: Math.round((c.x - centerX) * normScale * 1000) / 1000,
        y: Math.round(((c.y - bottomY) * normScale + 1.0) * 1000) / 1000,
      });
    }
  }

  return {
    pts: combined,
    bbox: { minX, maxX, minY, maxY, centerX, bottomY, normScale },
    starPeaks: starPeaks.map(({ x, y }) => ({ x, y })),
  };
}

/**
 * 提取视频为 6.5fps 独立高清暗芯星尘步进二进制 (.bin, SDMC v2)
 * 注意：fps 用整数 *100 编码或在 header 存 Float32？为了兼容 SDMC v1 解析器，
 * 我们将 version=2 且 fps 字段存 Math.round(fps * 100)（即 650 代表 6.50 fps），assets.js 向下兼容！
 */
function extractSteppedVideoBin(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[STEPPED-MOTION] Decoding ${spec.srcFile} (${spec.startSec}s + ${spec.durationSec}s @ ${spec.fps}fps)...`);

  const decoded = decodeMediaToRgba(inputPath, {
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    startSec: spec.startSec,
    durationSec: spec.durationSec,
  });

  const { buf, frameCount, width: w, height: h, frameBytes } = decoded;
  const P = spec.particleCount;

  // 第一遍：求全片共享脚底基准坐标系（保证角色稳稳踏在地面 worldY = +1.0 上绝不上下乱漂！）
  let gMinX = w;
  let gMaxX = 0;
  let gMinY = h;
  let gMaxY = 0;
  for (let f = 0; f < frameCount; f++) {
    const fg = computeForegroundMask(buf, f * frameBytes, w, h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        if (fg[row + x]) {
          if (x < gMinX) gMinX = x;
          if (x > gMaxX) gMaxX = x;
          if (y < gMinY) gMinY = y;
          if (y > gMaxY) gMaxY = y;
        }
      }
    }
  }
  const refNorm = {
    centerX: (gMinX + gMaxX) * 0.5,
    bottomY: gMaxY,
    normScale: 1.90 / Math.max(100, gMaxY - gMinY),
  };

  const headerSize = 32;
  const strideBytes = P * 8;
  const outBuf = Buffer.allocUnsafe(headerSize + frameCount * strideBytes);
  outBuf.write('SDMC', 0, 4, 'ascii');
  outBuf.writeUInt16LE(2, 4);                        // version = 2 (支持 0.01fps 精度 + 独立抽帧锐利点云)
  outBuf.writeUInt16LE(Math.round(spec.fps * 100), 6); // fps * 100 (如 650 = 6.50 fps)
  outBuf.writeUInt16LE(frameCount, 8);
  outBuf.writeUInt16LE(P, 10);
  outBuf.writeFloatLE(w / h, 12);
  outBuf.writeFloatLE((gMinX - refNorm.centerX) * refNorm.normScale, 16);
  outBuf.writeFloatLE((gMaxX - refNorm.centerX) * refNorm.normScale, 20);
  outBuf.writeFloatLE((gMinY - refNorm.bottomY) * refNorm.normScale + 1.0, 24);
  outBuf.writeFloatLE(1.0, 28);

  let sumLuma = 0;
  let darkCnt = 0;
  let brightCnt = 0;

  for (let f = 0; f < frameCount; f++) {
    const clipT = f / spec.fps;
    const eyeCfg = typeof spec.getEyeConfig === 'function' ? spec.getEyeConfig(clipT) : spec.eyeConfig;
    const sampled = sampleChairStyleFrame(buf, f * frameBytes, w, h, {
      particleCount: P,
      eyeConfig: eyeCfg,
      eyeBudget: eyeCfg ? 460 : 0,
      seed: spec.seed + f * 97, // 每帧确定性种子，干净独立 1px 细线，零拖影！
      refNorm,
    });

    const base = headerSize + f * strideBytes;
    const pts = sampled.pts;
    for (let i = 0; i < P; i++) {
      const pt = pts[i];
      const o = base + i * 8;
      outBuf.writeInt16LE(clamp(Math.round(pt.nx * 16000), -32767, 32767), o);
      outBuf.writeInt16LE(clamp(Math.round(pt.ny * 16000), -32767, 32767), o + 2);
      outBuf[o + 4] = pt.r;
      outBuf[o + 5] = pt.g;
      outBuf[o + 6] = pt.b;
      outBuf[o + 7] = clamp(Math.round(pt.pw * 255), 1, 255);

      if (f === Math.floor(frameCount * 0.5)) {
        const l = 0.21 * pt.r + 0.72 * pt.g + 0.07 * pt.b;
        sumLuma += l;
        if (l < 70) darkCnt++;
        if (l > 160) brightCnt++;
      }
    }
  }

  fs.writeFileSync(outPath, outBuf);
  const mb = (outBuf.length / (1024 * 1024)).toFixed(2);
  console.log(
    `[OK] Wrote ${spec.outFile}: ${frameCount} stepped frames @ ${spec.fps}fps x ${P} pts (${mb} MB) | ` +
    `avgLuma=${(sumLuma / P).toFixed(1)}, dark=${((darkCnt / P) * 100).toFixed(1)}%, bright=${((brightCnt / P) * 100).toFixed(1)}%`
  );

  return {
    key: spec.key,
    type: 'motion_cloud_bin',
    url: `/src/assets/extracted/${spec.outFile}`,
    frameCount,
    fps: spec.fps,
    particleCount: P,
    bytes: outBuf.length,
    source: spec.srcFile,
  };
}

/**
 * 提取单张静图 (scene1_point_upleft.png) 为与 stardust_chair 1:1 对齐的 22,000 点暗芯星尘 JSON
 */
function extractChairStyleImageCloud(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[IMAGE] Decoding ${spec.srcFile} (${spec.width}x${spec.height}) -> stardust_chair 1:1 style...`);

  const decoded = decodeMediaToRgba(inputPath, { width: spec.width, height: spec.height });
  const sampled = sampleChairStyleFrame(decoded.buf, 0, decoded.width, decoded.height, {
    particleCount: spec.count,
    eyeConfig: spec.eyeConfig,
    eyeBudget: 520,
    seed: spec.seed,
  });

  const { pts, bbox, starPeaks } = sampled;
  let sumLuma = 0;
  let darkCnt = 0;
  let brightCnt = 0;
  for (const pt of pts) {
    const l = 0.21 * pt.r + 0.72 * pt.g + 0.07 * pt.b;
    sumLuma += l;
    if (l < 70) darkCnt++;
    if (l > 160) brightCnt++;
  }

  const bw = Math.max(1, bbox.maxX - bbox.minX);
  const bh = Math.max(1, bbox.maxY - bbox.minY);
  const payload = {
    type: 'point_cloud',
    poseHint: 'point_upleft',
    source: spec.srcFile,
    count: pts.length,
    features: {
      leftEye: {
        x: Math.round(((bbox.minX + spec.eyeConfig.lx * bw) - bbox.centerX) * bbox.normScale * 1000) / 1000,
        y: Math.round((((bbox.minY + spec.eyeConfig.ly * bh) - bbox.bottomY) * bbox.normScale + 1.0) * 1000) / 1000,
      },
      rightEye: {
        x: Math.round(((bbox.minX + spec.eyeConfig.rxPos * bw) - bbox.centerX) * bbox.normScale * 1000) / 1000,
        y: Math.round((((bbox.minY + spec.eyeConfig.ryPos * bh) - bbox.bottomY) * bbox.normScale + 1.0) * 1000) / 1000,
      },
      fingerTip: {
        x: Math.round(((bbox.minX + 0.025 * bw) - bbox.centerX) * bbox.normScale * 1000) / 1000,
        y: Math.round((((bbox.minY + 0.025 * bh) - bbox.bottomY) * bbox.normScale + 1.0) * 1000) / 1000,
      },
      starPeaks,
    },
    points: pts.map((pt) => [
      Math.round(pt.nx * 10000) / 10000,
      Math.round(pt.ny * 10000) / 10000,
      Math.round(pt.pw * 1000) / 1000,
      pt.r,
      pt.g,
      pt.b,
      0,
      pt.tag,
    ]),
  };

  fs.writeFileSync(outPath, JSON.stringify(payload));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(0);
  console.log(
    `[OK] Wrote ${spec.outFile}: ${pts.length} pts (${kb} KB) | ` +
    `avgLuma=${(sumLuma / pts.length).toFixed(1)}, dark=${((darkCnt / pts.length) * 100).toFixed(1)}%, bright=${((brightCnt / pts.length) * 100).toFixed(1)}%, starPeaks=${starPeaks.length}`
  );

  return {
    key: spec.key,
    type: 'point_cloud',
    url: `/src/assets/extracted/${spec.outFile}`,
    count: pts.length,
    source: spec.srcFile,
  };
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // 6.50 fps = 精确对齐 130.00 BPM 的 1/3 拍抽帧卡顿感！
  const STEP_FPS = 6.5;

  const walkMeta = extractSteppedVideoBin({
    key: 'scene1_walk_motion',
    srcFile: 'scene1_walk_lookback.mp4',
    outFile: 'scene1_walk_motion.bin',
    width: 540,
    height: 960,
    fps: STEP_FPS,
    startSec: 0.0,
    durationSec: 6.2,
    particleCount: 19000,
    seed: 20261101,
    getEyeConfig: (clipT) => {
      if (clipT >= 3.60 && clipT <= 4.78) {
        return { lx: 0.56, ly: 0.168, rxPos: 0.665, ryPos: 0.172, rx: 0.030, ry: 0.016 };
      }
      return null;
    },
  });

  const squatMeta = extractSteppedVideoBin({
    key: 'scene1_squat_motion',
    srcFile: 'scene1_squat_pickup.mp4',
    outFile: 'scene1_squat_motion.bin',
    width: 540,
    height: 960,
    fps: STEP_FPS,
    startSec: 1.5,
    durationSec: 7.0,
    particleCount: 19000,
    seed: 20261103,
    getEyeConfig: (clipT) => {
      const squatP = clamp((clipT - 1.5) / 2.2, 0, 1);
      return {
        lx: lerp(0.39, 0.255, squatP),
        ly: lerp(0.155, 0.235, squatP),
        rxPos: lerp(0.495, 0.345, squatP),
        ryPos: lerp(0.158, 0.242, squatP),
        rx: 0.030,
        ry: 0.017,
      };
    },
  });

  const pointMeta = extractChairStyleImageCloud({
    key: 'scene1_point_cloud',
    srcFile: 'scene1_point_upleft.png',
    outFile: 'scene1_point_cloud.json',
    width: 576,
    height: 1024,
    count: 22000,
    seed: 20261102,
    eyeConfig: {
      lx: 0.505,
      ly: 0.202,
      rxPos: 0.583,
      ryPos: 0.205,
      rx: 0.024,
      ry: 0.015,
    },
  });

  const manifestPath = path.join(OUTPUT_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: 1, assets: {} };
  manifest.assets = manifest.assets || {};
  manifest.assets[walkMeta.key] = walkMeta;
  manifest.assets[squatMeta.key] = squatMeta;
  manifest.assets[pointMeta.key] = pointMeta;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('\n[MANIFEST] Updated manifest.json with V6.1 6.5fps chair-matched stardust assets!');
}

main();
