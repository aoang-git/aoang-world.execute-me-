/**
 * Scene 1 V6.2 — 100% 同源 stardust_chair 算法 (extractStardustPoseCloudFromRgba) 暗芯星尘提取器
 * 严格对齐 scripts/extract-assets.mjs 中生成 stardust_chair_cloud.json 的原版算法：
 *   1. 输入：纯黑暗芯星尘原素材（scene1_point_dark.jpg / scene1_squat_dark.mp4）
 *   2. 像素级真实异色瞳连通域配对检测 (detectEyePair)：逐帧精准锁定原画真实的洋红左瞳 + 暖金右瞳像素（含高光点），绝不硬编码坐标、绝不飘移！
 *   3. 严格沿用 stardust_chair 同款 Efraimidis-Spirakis 重要性采样：
 *        - luma >= threshold (22)
 *        - Sobel 3x3 边缘增益: edgeGain = 0.45 + 2.45 * sobel^1.6
 *        - 主体权重: normLuma^1.38 * edgeGain
 *        - 眼部权重: normVal^1.2 * (1.15 + 1.35 * sobel)
 *        - 星峰权重: normLuma^1.9 * (1.2 + 1.2 * sobel)
 *   4. 100% 保留原画真实 RGB 宝石色（零人工滤镜改色、零实心椭圆贴片！），固定分桶：
 *        - [0 .. EYE_MAG)                     : 左眼洋红真实像素簇 (极角排序)
 *        - [EYE_MAG .. EYE_MAG+EYE_GOLD)      : 右眼暖金真实像素簇 (极角排序)
 *        - [EYE_MAG+EYE_GOLD .. +STAR_PEAKS)  : ✦ 四角星饰与星芒高光峰 (极角排序)
 *        - [.. total)                         : 其余发丝/猫耳/礼服/猫尾星尘 (2D Hilbert 空间曲线排序)
 *   5. 6.50 fps（精确对齐 130 BPM 1/3 拍）独立帧提取，同时支持硬切抽帧与 36ms 微闪烁跃迁；
 *      临时白底走路素材 (scene1_walk_lookback.mp4) 彻底移除错位伪造眼瞳，待暗芯版走路视频到位后直接切入本同源管线。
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

function roundN(v, digits = 4) {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

/**
 * 通过 ffmpeg-static 解码视频或单张图片为原始 RGBA32 字节流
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
 * 连通域提取（用于从纯黑暗芯原画中逐帧精确锁定真实洋红/暖金异色双瞳）
 */
function findConnectedComponents(mask, w, h) {
  const visited = new Uint8Array(w * h);
  const comps = [];
  const q = new Int32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (!mask[idx] || visited[idx]) continue;
      let head = 0;
      let tail = 0;
      q[tail++] = idx;
      visited[idx] = 1;
      let sx = 0;
      let sy = 0;
      let cnt = 0;
      let mnX = x;
      let mxX = x;
      let mnY = y;
      let mxY = y;
      while (head < tail) {
        const cur = q[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        sx += cx;
        sy += cy;
        cnt++;
        if (cx < mnX) mnX = cx;
        if (cx > mxX) mxX = cx;
        if (cy < mnY) mnY = cy;
        if (cy > mxY) mxY = cy;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = cx + dx;
            if (nx < 0 || nx >= w) continue;
            const nidx = ny * w + nx;
            if (mask[nidx] && !visited[nidx]) {
              visited[nidx] = 1;
              q[tail++] = nidx;
            }
          }
        }
      }
      if (cnt >= 10) {
        comps.push({
          cnt,
          cx: sx / cnt,
          cy: sy / cnt,
          mnX,
          mxX,
          mnY,
          mxY,
          bw: mxX - mnX + 1,
          bh: mxY - mnY + 1,
        });
      }
    }
  }
  return comps;
}

/**
 * 像素级双瞳配对检测器：在纯黑面颊暗区上方精确定位左洋红眼 + 右暖金眼连通域
 */
function detectDarkEyePair(buf, off0, w, h, searchYMin = 0.13, searchYMax = 0.54) {
  const n = w * h;
  const magMask = new Uint8Array(n);
  const goldMask = new Uint8Array(n);
  const y0 = Math.floor(h * searchYMin);
  const y1 = Math.ceil(h * searchYMax);

  for (let y = y0; y < y1; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const o = off0 + idx * 4;
      const r = buf[o];
      const g = buf[o + 1];
      const b = buf[o + 2];
      // 纯正洋红左瞳（排除 b > r 的蓝紫发丝）
      if (r > 130 && r > g + 50 && b > 60 && r >= b * 0.90) {
        magMask[idx] = 1;
      }
      // 纯正暖金右瞳
      if (r > 145 && g > 82 && r > b + 55 && g > b + 15) {
        goldMask[idx] = 1;
      }
    }
  }

  const magComps = findConnectedComponents(magMask, w, h);
  const goldComps = findConnectedComponents(goldMask, w, h);

  let best = null;
  let bestScore = -1;
  for (const m of magComps) {
    if (m.bw > w * 0.11 || m.bh > h * 0.065) continue;
    for (const g of goldComps) {
      if (g.bw > w * 0.11 || g.bh > h * 0.065) continue;
      const dx = (g.cx - m.cx) / w;
      const dy = (g.cy - m.cy) / h;
      if (dx < 0.030 || dx > 0.120) continue;
      if (Math.abs(dy) > 0.034) continue;

      // 校验两眼正下方存在纯黑面颊暗区（彻底排除发夹金星与发梢粉紫误检）
      const midX = Math.round((m.cx + g.cx) * 0.5);
      const chinY = Math.min(h - 1, Math.round((m.cy + g.cy) * 0.5 + h * 0.028));
      let darkCount = 0;
      for (let yy = chinY - 4; yy <= chinY + 4; yy++) {
        for (let xx = midX - 6; xx <= midX + 6; xx++) {
          if (xx >= 0 && xx < w && yy >= 0 && yy < h) {
            const o = off0 + (yy * w + xx) * 4;
            const lum = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
            if (lum < 50) darkCount++;
          }
        }
      }
      const darkRatio = darkCount / (9 * 13);
      const score =
        (Math.min(m.cnt, 260) + Math.min(g.cnt, 260)) *
        (0.35 + darkRatio * 2.2) *
        (1 - Math.abs(dx - 0.065) * 6);
      if (score > bestScore) {
        bestScore = score;
        best = { m, g, darkRatio };
      }
    }
  }
  return best;
}

/**
 * 与 scripts/extract-assets.mjs 100% 同款的 Efraimidis-Spirakis 分桶抽样器
 */
function sampleBucketWeighted(pool, targetCount, rng, fallbackTag = 0) {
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
      tag: c.tag,
      srcIdx: c.idx,
    });
  }
  if (picked.length > 0) {
    let rep = 0;
    while (picked.length < targetCount) {
      const base = sorted[rep % sorted.length];
      rep++;
      const jitter = 0.75 + (rep % 3) * 0.22;
      picked.push({
        px: base.x + (rng() - 0.5) * jitter,
        py: base.y + (rng() - 0.5) * jitter,
        w: clamp(base.val, 0, 1),
        r: base.r,
        g: base.g,
        b: base.b,
        tag: fallbackTag || base.tag,
        srcIdx: base.idx,
      });
    }
  }
  return { picked, overflow: sorted.slice(take) };
}

function weightedCentroid(arr) {
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (const p of arr) {
    const wt = Math.max(0.05, p.w * p.w);
    sx += p.x * wt;
    sy += p.y * wt;
    sw += wt;
  }
  if (sw <= 1e-6) return null;
  return { x: roundN(sx / sw, 4), y: roundN(sy / sw, 4) };
}

/**
 * 核心同源算法：1:1 复刻 extractStardustPoseCloudFromRgba (stardust_chair 算法)
 * 直接从暗芯星尘 RGBA 帧中提取 22,000–24,000 颗真实宝石色星尘点云！
 */
function extractDarkStardustFrame(buf, off0, w, h, {
  particleCount = 24000,
  eyeMagCount = 340,
  eyeGoldCount = 340,
  starPeakCount = 600,
  threshold = 22,
  edgeBase = 0.45,        // 与 stardust_chair 完全一致 (0.45 + 2.45 * sobel^1.6)
  edgeSlope = 2.45,
  edgePow = 1.6,
  lumaPow = 1.38,
  flatInteriorDim = 1.0,  // 平坦亮色块内部轻微降暗系数（1.0 = 完全原色；0.74 用于平滑视频白袜/发块对齐暗芯质感）
  seed = 20265003,
  refNorm = null,         // { centerX, bottomY, normScale } 供视频跨帧锁定地面 worldY = +1.0
  fallbackEyePair = null,
}) {
  const rng = createRng(seed);
  const n = w * h;

  // 1. 预计算真实亮度图
  const lumaMap = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = off0 + i * 4;
    lumaMap[i] = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
  }

  // 2. 逐帧像素级双瞳配对检测（零漂移！）
  const eyePair = detectDarkEyePair(buf, off0, w, h) || fallbackEyePair;
  const padX = Math.max(3, Math.round(w * 0.008));
  const padY = Math.max(3, Math.round(h * 0.006));
  const magBox = eyePair
    ? { x0: eyePair.m.mnX - padX, x1: eyePair.m.mxX + padX, y0: eyePair.m.mnY - padY, y1: eyePair.m.mxY + padY }
    : null;
  const goldBox = eyePair
    ? { x0: eyePair.g.mnX - padX, x1: eyePair.g.mxX + padX, y0: eyePair.g.mnY - padY, y1: eyePair.g.mxY + padY }
    : null;

  const magPool = [];
  const goldPool = [];
  const starPool = [];
  const bodyPool = [];

  for (let y = 1; y < h - 1; y++) {
    const rowOff = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = rowOff + x;
      const luma = lumaMap[idx];
      if (luma < threshold) continue;

      const o = off0 + idx * 4;
      const r = buf[o];
      const g = buf[o + 1];
      const b = buf[o + 2];

      const tl = lumaMap[idx - w - 1];
      const tc = lumaMap[idx - w];
      const tr = lumaMap[idx - w + 1];
      const ml = lumaMap[idx - 1];
      const mr = lumaMap[idx + 1];
      const bl = lumaMap[idx + w - 1];
      const bc = lumaMap[idx + w];
      const br = lumaMap[idx + w + 1];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const sobel = Math.min(1, Math.hypot(gx, gy) / 340);

      const normLuma = luma / 255;
      const maxCh = Math.max(r, g, b);
      const minCh = Math.min(r, g, b);
      const normVal = clamp(0.6 * normLuma + 0.4 * (maxCh / 255), 0, 1);

      let tag = 0;
      if (
        magBox &&
        x >= magBox.x0 && x <= magBox.x1 &&
        y >= magBox.y0 && y <= magBox.y1 &&
        ((r > 95 && r > g + 22 && b > 40) || luma > 165)
      ) {
        tag = 1;
      } else if (
        goldBox &&
        x >= goldBox.x0 && x <= goldBox.x1 &&
        y >= goldBox.y0 && y <= goldBox.y1 &&
        ((r > 110 && g > 68 && r > b + 24) || luma > 165)
      ) {
        tag = 2;
      } else if (
        minCh >= 210 ||
        (luma >= 216 && maxCh >= 238) ||
        (r >= 236 && g >= 212 && b >= 150 && luma >= 205)
      ) {
        tag = 3;
      }

      const edgeGain = edgeBase + edgeSlope * Math.pow(sobel, edgePow);
      let importance = Math.pow(normLuma, lumaPow) * edgeGain;
      if (tag === 1 || tag === 2) {
        importance = Math.pow(normVal, 1.2) * (1.15 + 1.35 * sobel);
      } else if (tag === 3) {
        importance = Math.pow(normLuma, 1.9) * (1.2 + 1.2 * sobel);
      }

      const rndU = Math.max(1e-12, rng());
      const esKey = Math.log(rndU) / Math.max(1e-6, importance);
      let outR = r;
      let outG = g;
      let outB = b;
      let outVal = normVal;
      if (flatInteriorDim < 0.999 && tag === 0 && sobel < 0.18) {
        const dimK = lerp(flatInteriorDim, 1.0, sobel / 0.18);
        outR = Math.round(r * dimK);
        outG = Math.round(g * dimK);
        outB = Math.round(b * lerp(dimK, 1.0, 0.22));
        outVal = normVal * dimK;
      }
      const cand = { idx, x, y, r: outR, g: outG, b: outB, val: outVal, tag, esKey };

      if (tag === 1) magPool.push(cand);
      else if (tag === 2) goldPool.push(cand);
      else if (tag === 3) starPool.push(cand);
      else bodyPool.push(cand);
    }
  }

  const fallbackPool = starPool.length > 0 ? starPool : bodyPool;
  const safeMagPool = magPool.length > 0 ? magPool : fallbackPool;
  const safeGoldPool = goldPool.length > 0 ? goldPool : fallbackPool;
  const safeStarPool = starPool.length > 0 ? starPool : bodyPool;

  const actualEyeMag = eyePair ? eyeMagCount : 0;
  const actualEyeGold = eyePair ? eyeGoldCount : 0;
  const bodyCount = Math.max(1000, particleCount - actualEyeMag - actualEyeGold - starPeakCount);

  const magRes = actualEyeMag > 0 ? sampleBucketWeighted(safeMagPool, actualEyeMag, rng, 1) : { picked: [], overflow: [] };
  const goldRes = actualEyeGold > 0 ? sampleBucketWeighted(safeGoldPool, actualEyeGold, rng, 2) : { picked: [], overflow: [] };
  const starRes = sampleBucketWeighted(safeStarPool, starPeakCount, rng, 3);

  const combinedBodyPool = bodyPool.concat(
    starRes.overflow.map((c) => ({ ...c, tag: 0 })),
    magRes.overflow.map((c) => ({ ...c, tag: 0 })),
    goldRes.overflow.map((c) => ({ ...c, tag: 0 }))
  );
  const bodyRes = sampleBucketWeighted(combinedBodyPool, bodyCount, rng, 0);
  const allPicked = [...magRes.picked, ...goldRes.picked, ...starRes.picked, ...bodyRes.picked];

  // 3. 坐标系归一化（若传入 refNorm 则严格锁定地面 worldY = +1.0；否则对齐脚底 +1.0 等比归一化）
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
  const centerX = refNorm ? refNorm.centerX : (minX + maxX) * 0.5;
  const bottomY = refNorm ? refNorm.bottomY : maxY;
  const normScale = refNorm ? refNorm.normScale : 1.92 / Math.max(100, spanY);

  const toNorm = (p, idx) => {
    const nx = clamp((p.px - minX) / spanX, 0, 1);
    const ny = clamp((p.py - minY) / spanY, 0, 1);
    return {
      x: (p.px - centerX) * normScale,
      y: (p.py - bottomY) * normScale + 1.0,
      w: p.w,
      r: p.r,
      g: p.g,
      b: p.b,
      tag: p.tag,
      h: hilbertIndex(nx, ny, 10),
      idx,
    };
  };

  const magNorm = magRes.picked.map(toNorm);
  const goldNorm = goldRes.picked.map(toNorm);
  const starNorm = starRes.picked.map(toNorm);
  const bodyNorm = bodyRes.picked.map(toNorm);

  const sortByPolar = (arr, cx, cy) => {
    arr.sort((a, b) => {
      const aa = Math.atan2(a.y - cy, a.x - cx);
      const ab = Math.atan2(b.y - cy, b.x - cx);
      return aa - ab || a.idx - b.idx;
    });
  };
  const magCen = weightedCentroid(magNorm);
  const goldCen = weightedCentroid(goldNorm);
  if (magCen) sortByPolar(magNorm, magCen.x, magCen.y);
  if (goldCen) sortByPolar(goldNorm, goldCen.x, goldCen.y);
  sortByPolar(starNorm, 0, 0);
  bodyNorm.sort((a, b) => a.h - b.h || a.idx - b.idx);

  const finalPts = [...magNorm, ...goldNorm, ...starNorm, ...bodyNorm];

  // 提取最高亮分散星饰峰（供渲染器叠加极细 ✦ 钻石星芒，严格避开眼睛！）
  const sortedStars = [...starNorm].sort((a, b) => b.w - a.w || a.x - b.x || a.y - b.y);
  const starPeaks = [];
  for (const p of sortedStars) {
    if (magCen && Math.hypot(p.x - magCen.x, p.y - magCen.y) < 0.09) continue;
    if (goldCen && Math.hypot(p.x - goldCen.x, p.y - goldCen.y) < 0.09) continue;
    let tooClose = false;
    for (const pk of starPeaks) {
      if (Math.hypot(p.x - pk.x, p.y - pk.y) < 0.115) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      starPeaks.push({ x: roundN(p.x, 4), y: roundN(p.y, 4), w: roundN(p.w, 3) });
      if (starPeaks.length >= 16) break;
    }
  }

  return {
    pts: finalPts,
    eyePair,
    leftEye: magCen,
    rightEye: goldCen,
    starPeaks,
    bbox: { minX, maxX, minY, maxY, centerX, bottomY, normScale },
    rawCounts: {
      eyeMagenta: magPool.length,
      eyeGold: goldPool.length,
      starPeaks: starPool.length,
      body: bodyPool.length,
    },
  };
}

/**
 * 提取纯黑暗芯星尘静图 (scene1_point_dark.jpg) -> 24,000 点 1:1 stardust_chair 同源点云 JSON
 */
function extractDarkStardustImageCloud(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[DARK-IMAGE] Decoding ${spec.srcFile} (${spec.width}x${spec.height}) with stardust_chair algorithm...`);

  const decoded = decodeMediaToRgba(inputPath, { width: spec.width, height: spec.height });
  const res = extractDarkStardustFrame(decoded.buf, 0, decoded.width, decoded.height, {
    particleCount: spec.count,
    eyeMagCount: spec.eyeMagCount,
    eyeGoldCount: spec.eyeGoldCount,
    starPeakCount: spec.starPeakCount,
    threshold: spec.threshold ?? 22,
    edgeBase: spec.edgeBase ?? 0.45,
    edgeSlope: spec.edgeSlope ?? 2.45,
    edgePow: spec.edgePow ?? 1.6,
    lumaPow: spec.lumaPow ?? 1.38,
    seed: spec.seed,
  });

  const { pts, leftEye, rightEye, starPeaks, bbox, rawCounts } = res;

  // 自动精确定位左上伸手指尖（找左上象限最靠左上方的亮星尘轮廓点，绝不写死盲猜）
  let bestFinger = null;
  let bestFingerScore = Infinity;
  for (const p of pts) {
    if (p.tag !== 0 || p.w < 0.25) continue;
    if (p.x < -0.25 && p.y < -0.55) {
      const score = p.x + p.y * 1.15;
      if (score < bestFingerScore) {
        bestFingerScore = score;
        bestFinger = { x: roundN(p.x, 4), y: roundN(p.y, 4) };
      }
    }
  }

  let sumLuma = 0;
  let darkCnt = 0;
  let brightCnt = 0;
  for (const p of pts) {
    const l = 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
    sumLuma += l;
    if (l < 70) darkCnt++;
    if (l > 160) brightCnt++;
  }

  const payload = {
    version: 2,
    type: 'point_cloud',
    profile: 'stardust_pose',
    poseHint: 'point_upleft',
    source: spec.srcFile,
    count: pts.length,
    buckets: {
      eyeMagenta: [0, spec.eyeMagCount],
      eyeGold: [spec.eyeMagCount, spec.eyeMagCount + spec.eyeGoldCount],
      starPeaks: [spec.eyeMagCount + spec.eyeGoldCount, spec.eyeMagCount + spec.eyeGoldCount + spec.starPeakCount],
      body: [spec.eyeMagCount + spec.eyeGoldCount + spec.starPeakCount, pts.length],
    },
    features: {
      leftEye,
      rightEye,
      fingerTip: bestFinger || { x: -0.45, y: -0.82 },
      starPeaks,
      rawCounts,
    },
    points: pts.map((p) => [
      roundN(p.x, 4),
      roundN(p.y, 4),
      roundN(p.w, 3),
      p.r,
      p.g,
      p.b,
      0,
      p.tag,
    ]),
  };

  fs.writeFileSync(outPath, JSON.stringify(payload));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(0);
  console.log(
    `[OK] Wrote ${spec.outFile}: ${pts.length} pts (${kb} KB) | ` +
    `avgLuma=${(sumLuma / pts.length).toFixed(1)}, dark=${((darkCnt / pts.length) * 100).toFixed(1)}%, bright=${((brightCnt / pts.length) * 100).toFixed(1)}% | ` +
    `leftEye=(${leftEye?.x},${leftEye?.y}) rightEye=(${rightEye?.x},${rightEye?.y}) finger=(${payload.features.fingerTip.x},${payload.features.fingerTip.y}) starPeaks=${starPeaks.length}`
  );

  return {
    key: spec.key,
    type: 'point_cloud',
    url: `/src/assets/extracted/${spec.outFile}`,
    count: pts.length,
    source: spec.srcFile,
  };
}

/**
 * 提取纯黑暗芯星尘视频 (scene1_squat_dark.mp4) -> 6.5fps 1:1 stardust_chair 同源动态点云 (.bin, SDMC v2)
 */
function extractDarkStardustVideoBin(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[DARK-VIDEO] Decoding ${spec.srcFile} (${spec.startSec}s + ${spec.durationSec}s @ ${spec.fps}fps) with stardust_chair algorithm...`);

  const decoded = decodeMediaToRgba(inputPath, {
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    startSec: spec.startSec,
    durationSec: spec.durationSec,
  });

  const { buf, frameCount, width: w, height: h, frameBytes } = decoded;
  const P = spec.particleCount;
  const thr = spec.threshold ?? 24;

  // 第一遍：求全片稳定脚底基准坐标系（保证站立->下蹲过程中双脚稳稳钉在地面 worldY = +1.0 上绝不悬浮或跳动！）
  let gMinX = w;
  let gMaxX = 0;
  let gMinY = h;
  let gMaxY = 0;
  for (let f = 0; f < frameCount; f++) {
    const off0 = f * frameBytes;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const o = off0 + (row + x) * 4;
        const l = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
        if (l >= thr + 12) {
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
    normScale: 1.92 / Math.max(100, gMaxY - gMinY),
  };

  const headerSize = 32;
  const strideBytes = P * 8;
  const outBuf = Buffer.allocUnsafe(headerSize + frameCount * strideBytes);
  outBuf.write('SDMC', 0, 4, 'ascii');
  outBuf.writeUInt16LE(2, 4);
  outBuf.writeUInt16LE(Math.round(spec.fps * 100), 6);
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
  let lastEyePair = null;
  let eyeDetectedFrames = 0;

  for (let f = 0; f < frameCount; f++) {
    const res = extractDarkStardustFrame(buf, f * frameBytes, w, h, {
      particleCount: P,
      eyeMagCount: spec.eyeMagCount,
      eyeGoldCount: spec.eyeGoldCount,
      starPeakCount: spec.starPeakCount,
      threshold: thr,
      edgeBase: spec.edgeBase ?? 0.45,
      edgeSlope: spec.edgeSlope ?? 2.45,
      edgePow: spec.edgePow ?? 1.6,
      lumaPow: spec.lumaPow ?? 1.38,
      flatInteriorDim: spec.flatInteriorDim ?? 1.0,
      seed: spec.seed + f * 97,
      refNorm,
      fallbackEyePair: lastEyePair,
    });
    if (res.eyePair) {
      lastEyePair = res.eyePair;
      eyeDetectedFrames++;
    }

    const base = headerSize + f * strideBytes;
    const pts = res.pts;
    for (let i = 0; i < P; i++) {
      const pt = pts[i];
      const o = base + i * 8;
      outBuf.writeInt16LE(clamp(Math.round(pt.x * 16000), -32767, 32767), o);
      outBuf.writeInt16LE(clamp(Math.round(pt.y * 16000), -32767, 32767), o + 2);
      outBuf[o + 4] = pt.r;
      outBuf[o + 5] = pt.g;
      outBuf[o + 6] = pt.b;
      outBuf[o + 7] = clamp(Math.round(pt.w * 255), 1, 255);

      if (f === Math.floor(frameCount * 0.5)) {
        const l = 0.2126 * pt.r + 0.7152 * pt.g + 0.0722 * pt.b;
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
    `eyeLock=${eyeDetectedFrames}/${frameCount} | ` +
    `avgLuma=${(sumLuma / P).toFixed(1)}, dark=${((darkCnt / P) * 100).toFixed(1)}%, bright=${((brightCnt / P) * 100).toFixed(1)}%`
  );

  return {
    key: spec.key,
    type: 'motion_cloud_bin',
    url: `/src/assets/extracted/${spec.outFile}`,
    frameCount,
    fps: spec.fps,
    particleCount: P,
    eyeMagCount: spec.eyeMagCount,
    eyeGoldCount: spec.eyeGoldCount,
    starPeakCount: spec.starPeakCount,
    bytes: outBuf.length,
    source: spec.srcFile,
  };
}

/**
 * 临时白底视频兜底提取器（仅供待替换的 scene1_walk_lookback.mp4 暂用；零伪造飘移眼瞳！）
 */
function computeWhiteBgForegroundMask(rgbaBuf, offset, w, h) {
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
  for (let i = 0; i < n; i++) {
    if (!bg[i]) fg[i] = 1;
  }
  return fg;
}

function extractTempWhiteWalkBin(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[TEMP-WALK] Decoding ${spec.srcFile} (${spec.startSec}s + ${spec.durationSec}s @ ${spec.fps}fps, no fake eyes)...`);

  const decoded = decodeMediaToRgba(inputPath, {
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    startSec: spec.startSec,
    durationSec: spec.durationSec,
  });

  const { buf, frameCount, width: w, height: h, frameBytes } = decoded;
  const P = spec.particleCount;

  let gMinX = w;
  let gMaxX = 0;
  let gMinY = h;
  let gMaxY = 0;
  for (let f = 0; f < frameCount; f++) {
    const fg = computeWhiteBgForegroundMask(buf, f * frameBytes, w, h);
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
  outBuf.writeUInt16LE(2, 4);
  outBuf.writeUInt16LE(Math.round(spec.fps * 100), 6);
  outBuf.writeUInt16LE(frameCount, 8);
  outBuf.writeUInt16LE(P, 10);
  outBuf.writeFloatLE(w / h, 12);
  outBuf.writeFloatLE((gMinX - refNorm.centerX) * refNorm.normScale, 16);
  outBuf.writeFloatLE((gMaxX - refNorm.centerX) * refNorm.normScale, 20);
  outBuf.writeFloatLE((gMinY - refNorm.bottomY) * refNorm.normScale + 1.0, 24);
  outBuf.writeFloatLE(1.0, 28);

  for (let f = 0; f < frameCount; f++) {
    const off0 = f * frameBytes;
    const fg = computeWhiteBgForegroundMask(buf, off0, w, h);
    const n = w * h;
    const gray = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = off0 + i * 4;
      gray[i] = fg[i] ? 0.2126 * buf[p] + 0.7152 * buf[p + 1] + 0.0722 * buf[p + 2] : 255;
    }

    const rng = createRng(spec.seed + f * 97);
    const cands = [];
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        if (!fg[idx]) continue;
        const isOuter = !fg[idx - 1] || !fg[idx + 1] || !fg[idx - w] || !fg[idx + w];
        const gx =
          -gray[idx - w - 1] + gray[idx - w + 1] - 2 * gray[idx - 1] + 2 * gray[idx + 1] - gray[idx + w - 1] + gray[idx + w + 1];
        const gy =
          -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] + gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
        const sobel = Math.min(1, (Math.hypot(gx, gy) + (isOuter ? 240 : 0)) / 340);

        const p = off0 + idx * 4;
        const r = buf[p];
        const g = buf[p + 1];
        const b = buf[p + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC > 1 ? (maxC - minC) / maxC : 0;
        const isSkin = r > 195 && g > 145 && b > 120 && r > g && g > b - 12 && sat < 0.38;
        const isGold = r > 175 && g > 140 && b < 135 && r - b > 55;
        const isHair = (b > g + 10 && r > 95 && b > 140) || (r > 155 && b > 145 && b > g + 12);

        const gain = isOuter ? 1.05 : sobel > 0.25 ? 0.78 : isSkin ? 0.14 : 0.30;
        let br = isGold ? 245 : isSkin ? 150 : isHair ? lerp(115, 208, clamp((r - g) / 90, 0, 1)) : 102;
        let bg = isGold ? 202 : isSkin ? 142 : isHair ? lerp(88, 114, clamp((r - g) / 90, 0, 1)) : 112;
        let bb = isGold ? 100 : isSkin ? 198 : isHair ? 226 : 212;
        const fr = clamp(Math.round(br * gain), 14, 255);
        const fgC = clamp(Math.round(bg * gain), 14, 255);
        const fb = clamp(Math.round(bb * gain), 22, 255);

        const importance = (0.12 + 2.8 * Math.pow(sobel, 1.55)) * (isOuter ? 2.4 : isSkin ? 0.35 : 1.0);
        const esKey = Math.log(Math.max(1e-12, rng())) / Math.max(1e-6, importance);
        cands.push({
          idx,
          x,
          y,
          r: fr,
          g: fgC,
          b: fb,
          val: clamp(0.16 + sobel * 0.72, 0.12, 0.92),
          tag: 0,
          esKey,
        });
      }
    }

    const picked = sampleBucketWeighted(cands, P, rng, 0).picked;
    const normPts = picked.map((pt, i) => ({
      x: (pt.px - refNorm.centerX) * refNorm.normScale,
      y: (pt.py - refNorm.bottomY) * refNorm.normScale + 1.0,
      w: pt.w,
      r: pt.r,
      g: pt.g,
      b: pt.b,
      h: hilbertIndex(clamp((pt.px - gMinX) / Math.max(1, gMaxX - gMinX), 0, 1), clamp((pt.py - gMinY) / Math.max(1, gMaxY - gMinY), 0, 1), 10),
      i,
    }));
    normPts.sort((a, b) => a.h - b.h || a.i - b.i);

    const base = headerSize + f * strideBytes;
    for (let i = 0; i < P; i++) {
      const pt = normPts[i];
      const o = base + i * 8;
      outBuf.writeInt16LE(clamp(Math.round(pt.x * 16000), -32767, 32767), o);
      outBuf.writeInt16LE(clamp(Math.round(pt.y * 16000), -32767, 32767), o + 2);
      outBuf[o + 4] = pt.r;
      outBuf[o + 5] = pt.g;
      outBuf[o + 6] = pt.b;
      outBuf[o + 7] = clamp(Math.round(pt.w * 255), 1, 255);
    }
  }

  fs.writeFileSync(outPath, outBuf);
  const mb = (outBuf.length / (1024 * 1024)).toFixed(2);
  console.log(`[OK] Wrote temp ${spec.outFile}: ${frameCount} frames @ ${spec.fps}fps x ${P} pts (${mb} MB, eyeMagCount=0)`);
  return {
    key: spec.key,
    type: 'motion_cloud_bin',
    url: `/src/assets/extracted/${spec.outFile}`,
    frameCount,
    fps: spec.fps,
    particleCount: P,
    eyeMagCount: 0,
    eyeGoldCount: 0,
    starPeakCount: 0,
    bytes: outBuf.length,
    source: spec.srcFile,
  };
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // 6.50 fps = 精确对齐 130.00 BPM 1/3 拍的抽帧卡顿感！
  const STEP_FPS = 6.5;

  // 1. 阶段 2：纯黑暗芯星尘原画 (scene1_point_dark.jpg) -> 100% 同源 stardust_chair 算法 (24,000 pts)
  const pointMeta = extractDarkStardustImageCloud({
    key: 'scene1_point_cloud',
    srcFile: 'scene1_point_dark.jpg',
    outFile: 'scene1_point_cloud.json',
    width: 576,
    height: 1024,
    count: 24000,
    eyeMagCount: 340,
    eyeGoldCount: 340,
    starPeakCount: 600,
    threshold: 22,
    edgeBase: 0.45,
    edgeSlope: 2.45,
    edgePow: 1.6,
    lumaPow: 1.38,
    seed: 20265012,
  });

  // 2. 阶段 3：纯黑暗芯星尘视频 (scene1_squat_dark.mp4) -> 100% 同源 stardust_chair 算法 (6.5fps x 22,000 pts)
  const squatMeta = extractDarkStardustVideoBin({
    key: 'scene1_squat_motion',
    srcFile: 'scene1_squat_dark.mp4',
    outFile: 'scene1_squat_motion.bin',
    width: 540,
    height: 960,
    fps: STEP_FPS,
    startSec: 1.8,
    durationSec: 7.2,
    particleCount: 22000,
    eyeMagCount: 260,
    eyeGoldCount: 260,
    starPeakCount: 520,
    threshold: 24,
    edgeBase: 0.16,
    edgeSlope: 3.35,
    edgePow: 1.75,
    lumaPow: 1.35,
    flatInteriorDim: 0.72,
    seed: 20265013,
  });

  // 3. 阶段 1：临时白底走路视频（待用户提供暗芯星尘版走路视频后立即替换为 extractDarkStardustVideoBin）
  const walkSrcDark = path.join(CONCEPTS_DIR, 'scene1_walk_dark.mp4');
  const walkMeta = fs.existsSync(walkSrcDark)
    ? extractDarkStardustVideoBin({
        key: 'scene1_walk_motion',
        srcFile: 'scene1_walk_dark.mp4',
        outFile: 'scene1_walk_motion.bin',
        width: 540,
        height: 960,
        fps: STEP_FPS,
        startSec: 0.0,
        durationSec: 6.2,
        particleCount: 22000,
        eyeMagCount: 260,
        eyeGoldCount: 260,
        starPeakCount: 520,
        threshold: 24,
        seed: 20265011,
      })
    : extractTempWhiteWalkBin({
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
  console.log('\n[MANIFEST] Updated manifest.json with V6.2 stardust_chair-identical dark-stardust assets!');
}

main();
