/**
 * Act IV V7.0 — 3x 24,000 粒子暗芯星尘点云提取器 (`scripts/extract-act4-clouds.mjs`)
 * 100% 沿用 scripts/extract-scene1-motion.mjs 的 V7.0 Sobel + Efraimidis-Spirakis 4 桶拓扑协议：
 *   - 0..599      (600 pts)    : 左眼洋红簇 / 闭眼头部左锚点
 *   - 600..1199   (600 pts)    : 右眼暖金簇 / 闭眼头部右锚点
 *   - 1200..1799  (600 pts)    : 最高亮度 ✦ 四角星饰峰 (tag=3，绕质心极角排序)
 *   - 1800..23999 (22,200 pts) : 轮廓/发丝/猫耳/服饰/猫尾星尘 (tag=0，2D Hilbert 空间曲线排序)
 *
 * 产出（全部 24,000 点，含 normMeta 精确像素映射元数据 + 160 行紧凑暗芯遮罩 occlusionRows）：
 *   1. act4_offer_cloud.json <- assets/concepts/act4_offer_dark.jpg  (睁眼异瞳、左上双手捧光)
 *   2. act4_clasp_cloud.json <- assets/concepts/act4_clasp_dark.jpg  (闭眼合掌微笑)
 *   3. act4_kneel_cloud.json <- assets/concepts/neon_gemini_female.png (透明底全彩原画 -> 暗芯轮廓星尘重分级，1:1 像素对齐 Scene 5A femaleRect)
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';
import { clamp, createRng, hilbertIndex, lerp, smoothstep } from '../src/engine/math.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const CONCEPTS_DIR = path.join(PROJECT_ROOT, 'assets', 'concepts');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'src', 'assets', 'extracted');

const TOTAL = 24000;
const SLOT_EYE_L = 600;
const SLOT_EYE_R = 600;
const SLOT_STAR = 600;
const SLOT_BODY = TOTAL - SLOT_EYE_L - SLOT_EYE_R - SLOT_STAR; // 22,200
const OCCLUSION_SCANLINES = 160;

// Scene 5A (neonGenderSwitch.js L1168-1178) measured anatomical stars on neon_gemini_female.png (576x1024)
const FEMALE_KNEEL_STARS = [
  { nx: 0.642, ny: 0.254, r: 0.044, gold: false }, // Right-temple 4-point star hairpin
  { nx: 0.391, ny: 0.336, r: 0.024, gold: false }, // Left hair star
  { nx: 0.616, ny: 0.348, r: 0.024, gold: false }, // Right cheek star
  { nx: 0.352, ny: 0.638, r: 0.028, gold: true },  // Skirt gold star L
  { nx: 0.596, ny: 0.592, r: 0.028, gold: true },  // Skirt gold star R
  { nx: 0.308, ny: 0.684, r: 0.028, gold: false }, // Skirt lavender star L
  { nx: 0.538, ny: 0.615, r: 0.026, gold: false }, // Skirt center star
];

function roundN(v, digits = 4) {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

/**
 * Probe exact native image width & height via ffmpeg before decoding (zero aspect distortion!)
 */
function probeImageDimensions(inputPath) {
  const res = spawnSync(ffmpegPath, ['-hide_banner', '-i', inputPath], {
    maxBuffer: 16 * 1024 * 1024,
  });
  const stderr = res.stderr?.toString() || '';
  const match = stderr.match(/Stream #\d+:\d+.*?Video:.*?,\s*(\d{2,5})x(\d{2,5})/);
  if (!match) {
    throw new Error(`Could not probe image dimensions for ${inputPath}:\n${stderr}`);
  }
  return { width: Number(match[1]), height: Number(match[2]) };
}

function decodeImageToRgba(inputPath, { width, height }) {
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    inputPath,
    '-vf',
    `scale=${width}:${height}:flags=lanczos`,
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    'pipe:1',
  ];
  const res = spawnSync(ffmpegPath, args, { maxBuffer: 256 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`ffmpeg decode failed for ${inputPath}: ${res.stderr?.toString() || 'unknown error'}`);
  }
  return { buf: res.stdout, width, height };
}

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
 * 像素级双瞳连通域配对检测器（洋红左瞳 + 暖金右瞳 + 下方纯黑面颊校验，零漂移）
 */
function detectDarkEyePair(buf, w, h, searchYMin = 0.10, searchYMax = 0.45) {
  const n = w * h;
  const magMask = new Uint8Array(n);
  const goldMask = new Uint8Array(n);
  const y0 = Math.floor(h * searchYMin);
  const y1 = Math.ceil(h * searchYMax);

  for (let y = y0; y < y1; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const o = idx * 4;
      const r = buf[o];
      const g = buf[o + 1];
      const b = buf[o + 2];
      if (r > 130 && r > g + 50 && b > 60 && r >= b * 0.90) {
        magMask[idx] = 1;
      }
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

      const midX = Math.round((m.cx + g.cx) * 0.5);
      const chinY = Math.min(h - 1, Math.round((m.cy + g.cy) * 0.5 + h * 0.028));
      let darkCount = 0;
      for (let yy = chinY - 4; yy <= chinY + 4; yy++) {
        for (let xx = midX - 6; xx <= midX + 6; xx++) {
          if (xx >= 0 && xx < w && yy >= 0 && yy < h) {
            const o = (yy * w + xx) * 4;
            const lum = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
            if (lum < 50) darkCount++;
          }
        }
      }
      const darkRatio = darkCount / (9 * 13);
      const score =
        (Math.min(m.cnt, 260) + Math.min(g.cnt, 260)) *
        (0.35 + darkRatio * 2.2) *
        (1 - Math.abs(dx - 0.055) * 6);
      if (score > bestScore) {
        bestScore = score;
        best = { m, g, darkRatio };
      }
    }
  }
  return best;
}

function sampleBucketWeighted(pool, targetCount, rng, forceTag = null) {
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
      tag: forceTag != null ? forceTag : c.tag,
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
        tag: forceTag != null ? forceTag : base.tag,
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

function sortByPolar(arr, cx, cy) {
  arr.sort((a, b) => {
    const aa = Math.atan2(a.y - cy, a.x - cx);
    const ab = Math.atan2(b.y - cy, b.x - cx);
    return aa - ab || a.idx - b.idx;
  });
}

function extractStarPeaks(starNorm, magCen, goldCen, maxPeaks = 16) {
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
      if (starPeaks.length >= maxPeaks) break;
    }
  }
  return starPeaks;
}

/**
 * Felzenszwalb-Huttenlocher 1D exact squared Euclidean Distance Transform
 */
function edt1dSq(f, n, d, v, z) {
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

/**
 * Exact inward Euclidean distance from alpha boundary into opaque figure pixels
 */
function computeInwardDistance(alphaData, w, h, alphaThresh = 30) {
  const INF = 1e11;
  const grid = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const a = alphaData[(row + x) * 4 + 3];
      const onBorder = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      grid[row + x] = a <= alphaThresh || onBorder ? 0 : INF;
    }
  }
  const maxDim = Math.max(w, h);
  const f = new Float64Array(maxDim);
  const d = new Float64Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float64Array(maxDim + 1);

  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1dSq(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  const dist = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1dSq(f, w, d, v, z);
    for (let x = 0; x < w; x++) dist[row + x] = Math.sqrt(d[x]);
  }
  return dist;
}

/**
 * Disk morphological dilation / erosion on binary mask
 */
function morphDisk(src, w, h, radius, isDilate) {
  const out = new Uint8Array(w * h);
  const offsets = [];
  const r2 = radius * radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= r2) offsets.push([dx, dy]);
    }
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (isDilate) {
        let hit = 0;
        for (let k = 0; k < offsets.length; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && src[ny * w + nx]) {
            hit = 1;
            break;
          }
        }
        out[row + x] = hit;
      } else {
        let all = 1;
        for (let k = 0; k < offsets.length; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h || !src[ny * w + nx]) {
            all = 0;
            break;
          }
        }
        out[row + x] = all;
      }
    }
  }
  return out;
}

/**
 * Exterior border flood-fill to turn closed silhouette contours into 100% solid interior occlusion mask
 */
function fillEnclosedHoles(mask, w, h) {
  const ext = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (!mask[idx] && !ext[idx]) {
      ext[idx] = 1;
      q[tail++] = idx;
    }
  };
  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }
  while (head < tail) {
    const cur = q[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (cx > 0) trySeed(cx - 1, cy);
    if (cx < w - 1) trySeed(cx + 1, cy);
    if (cy > 0) trySeed(cx, cy - 1);
    if (cy < h - 1) trySeed(cx, cy + 1);
  }
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    solid[i] = ext[i] ? 0 : 1;
  }
  return solid;
}

/**
 * Build compact 160-scanline pure-black occlusion silhouette (`occlusionRows`) in centered cloud coordinates
 * matching `points[i][0], points[i][1]` 1:1.
 * Format per scanline: `[yCloud, [x0Cloud, x1Cloud], [x0b, x1b], ...]`
 */
function extractOcclusionRows({
  buf,
  w,
  h,
  mode, // 'dark_luma' | 'alpha'
  lumaThreshold = 16,
  alphaThreshold = 30,
  closeRadius = 4,
  erodeInset = 1,
  pMinY,
  pMaxY,
  centerX,
  bottomY,
  normScale,
  scanlines = OCCLUSION_SCANLINES,
}) {
  const ds = 2;
  const mw = Math.floor(w / ds);
  const mh = Math.floor(h / ds);
  const fg = new Uint8Array(mw * mh);

  for (let my = 0; my < mh; my++) {
    const sy0 = my * ds;
    for (let mx = 0; mx < mw; mx++) {
      const sx0 = mx * ds;
      let hit = 0;
      for (let dy = 0; dy < ds && !hit; dy++) {
        const y = sy0 + dy;
        for (let dx = 0; dx < ds; dx++) {
          const x = sx0 + dx;
          const o = (y * w + x) * 4;
          if (mode === 'alpha') {
            if (buf[o + 3] > alphaThreshold) {
              hit = 1;
              break;
            }
          } else {
            const lum = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
            if (lum >= lumaThreshold) {
              hit = 1;
              break;
            }
          }
        }
      }
      fg[my * mw + mx] = hit;
    }
  }

  // Morphological closing bridges hairline gaps in rim-lit dark-void art before exterior flood-fill
  let work = fg;
  if (closeRadius > 0) {
    const dilated = morphDisk(fg, mw, mh, closeRadius, true);
    const closed = morphDisk(dilated, mw, mh, closeRadius, false);
    work = closed;
  }

  // Fill enclosed dark-void interiors (face, torso, skirt, thighs, legs)
  let solid = fillEnclosedHoles(work, mw, mh);

  // Subtle inward inset so pure-black occlusion sits snugly inside outer rim stardust
  if (erodeInset > 0) {
    solid = morphDisk(solid, mw, mh, erodeInset, false);
  }

  const rows = [];
  const rowStepPx = (pMaxY - pMinY) / scanlines;
  const rowStepCloud = roundN(rowStepPx * normScale, 5);

  for (let i = 0; i < scanlines; i++) {
    const py = lerp(pMinY, pMaxY, (i + 0.5) / scanlines);
    const my = clamp(Math.round(py / ds), 0, mh - 1);
    const rowOff = my * mw;

    const segs = [];
    let inRun = false;
    let runStart = 0;
    for (let mx = 0; mx <= mw; mx++) {
      const v = mx < mw ? solid[rowOff + mx] : 0;
      if (v && !inRun) {
        inRun = true;
        runStart = mx;
      } else if (!v && inRun) {
        inRun = false;
        const runLen = mx - runStart;
        // Skip tiny isolated 1-cell dust specks outside body
        if (runLen >= 2) {
          const x0Px = runStart * ds;
          const x1Px = mx * ds;
          const x0C = roundN((x0Px - centerX) * normScale, 4);
          const x1C = roundN((x1Px - centerX) * normScale, 4);
          segs.push([x0C, x1C]);
        }
      }
    }

    if (segs.length > 0) {
      const yCloud = roundN((py - bottomY) * normScale + 1.0, 4);
      rows.push([yCloud, ...segs]);
    }
  }

  return { rows, rowStepCloud, solidCount: solid.reduce((s, v) => s + v, 0), maskPixels: mw * mh };
}

/**
 * Detect cupped palms offering anchor on `act4_offer_dark.jpg`:
 * Upper-left protruding hands sit cleanly in x ∈ [0.10w, 0.33w], y ∈ [0.17h, 0.275h] above the flowing hair.
 */
function detectOfferPalmsAnchor(buf, w, h, centerX, bottomY, normScale) {
  const xMin = Math.floor(w * 0.10);
  const xMax = Math.ceil(w * 0.33);
  const yMin = Math.floor(h * 0.17);
  const yMax = Math.ceil(h * 0.272);

  const handPts = [];
  for (let y = yMin; y <= yMax; y++) {
    const row = y * w;
    for (let x = xMin; x <= xMax; x++) {
      const o = (row + x) * 4;
      const lum = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
      if (lum >= 34) {
        handPts.push({ x, y, lum });
      }
    }
  }

  if (handPts.length < 20) return null;

  const xs = handPts.map((p) => p.x).sort((a, b) => a - b);
  const ys = handPts.map((p) => p.y).sort((a, b) => a - b);
  const p10X = xs[Math.floor(xs.length * 0.10)];
  const p50X = xs[Math.floor(xs.length * 0.50)];
  const p05Y = ys[Math.floor(ys.length * 0.05)];
  const p50Y = ys[Math.floor(ys.length * 0.50)];

  // Center of the cupped cradle between upper & lower hands
  const palmCenterPx = lerp(p10X, p50X, 0.55);
  const palmCenterPy = lerp(p05Y, p50Y, 0.45);

  // Floating offering anchor positioned cleanly RIGHT ABOVE her two cupped palms / fingertips
  const anchorPx = lerp(p10X, p50X, 0.62);
  const anchorPy = Math.max(yMin - 4, p05Y - h * 0.006);

  return {
    x: roundN((anchorPx - centerX) * normScale, 4),
    y: roundN((anchorPy - bottomY) * normScale + 1.0, 4),
    nx: roundN(anchorPx / w, 4),
    ny: roundN(anchorPy / h, 4),
    palmCenter: {
      x: roundN((palmCenterPx - centerX) * normScale, 4),
      y: roundN((palmCenterPy - bottomY) * normScale + 1.0, 4),
      nx: roundN(palmCenterPx / w, 4),
      ny: roundN(palmCenterPy / h, 4),
    },
    handPixelCount: handPts.length,
  };
}

/**
 * Detect head/face center for closed-eye dark-void pose (`act4_clasp_dark.jpg`):
 * Uses glowing rose-pink closed eyelash/blush pixels in the face band [0.11h, 0.21h].
 */
function detectClosedFaceCenter(buf, w, h, centerX, bottomY, normScale) {
  const y0 = Math.floor(h * 0.115);
  const y1 = Math.ceil(h * 0.205);
  const x0 = Math.floor(w * 0.38);
  const x1 = Math.ceil(w * 0.62);
  let sx = 0;
  let sy = 0;
  let sw = 0;

  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    for (let x = x0; x <= x1; x++) {
      const o = (row + x) * 4;
      const r = buf[o];
      const g = buf[o + 1];
      const b = buf[o + 2];
      // Rose-pink eyelashes & blush signature on dark face
      if (r > 105 && r > g + 30 && b > 50) {
        const wt = (r - g) / 255;
        sx += x * wt;
        sy += y * wt;
        sw += wt;
      }
    }
  }

  if (sw > 1e-3) {
    const px = sx / sw;
    const py = sy / sw;
    return {
      x: roundN((px - centerX) * normScale, 4),
      y: roundN((py - bottomY) * normScale + 1.0, 4),
      nx: roundN(px / w, 4),
      ny: roundN(py / h, 4),
    };
  }
  // Fallback to anatomical upper-center head anchor
  const px = w * 0.505;
  const py = h * 0.152;
  return {
    x: roundN((px - centerX) * normScale, 4),
    y: roundN((py - bottomY) * normScale + 1.0, 4),
    nx: roundN(px / w, 4),
    ny: roundN(py / h, 4),
  };
}

/**
 * 1:1 复刻 extract-scene1-motion.mjs 的 V7.0 24,000 点 4 桶暗芯星尘提取器
 */
function extractDarkVoidCloud(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  const probed = probeImageDimensions(inputPath);
  const w = probed.width;
  const h = probed.height;
  console.log(`\n[ACT4-DARK] Probed ${spec.srcFile} native=${w}x${h} -> 24,000 pts unified 4-bucket cloud...`);

  const { buf } = decodeImageToRgba(inputPath, { width: w, height: h });

  const threshold = spec.threshold ?? 22;
  const edgeBase = spec.edgeBase ?? 0.45;
  const edgeSlope = spec.edgeSlope ?? 2.45;
  const edgePow = spec.edgePow ?? 1.6;
  const lumaPow = spec.lumaPow ?? 1.38;
  const flatInteriorDim = spec.flatInteriorDim ?? 1.0;
  const rng = createRng(spec.seed);

  const n = w * h;
  const lumaMap = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    lumaMap[i] = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
  }

  const eyePair = spec.hasOpenEyes ? detectDarkEyePair(buf, w, h, 0.10, 0.45) : null;
  if (spec.hasOpenEyes && !eyePair) {
    throw new Error(`Expected open eyes in ${spec.srcFile}, but detectDarkEyePair returned null!`);
  }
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
  const nearMagHaloPool = [];
  const nearGoldHaloPool = [];
  const headAnchorLeftPool = [];
  const headAnchorRightPool = [];
  const starPool = [];
  const bodyPool = [];

  for (let y = 1; y < h - 1; y++) {
    const rowOff = y * w;
    const v = y / h;
    for (let x = 1; x < w - 1; x++) {
      const idx = rowOff + x;
      const luma = lumaMap[idx];
      if (luma < threshold) continue;

      const o = idx * 4;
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

      if (tag === 1) {
        magPool.push(cand);
      } else if (tag === 2) {
        goldPool.push(cand);
      } else if (tag === 3) {
        starPool.push(cand);
      } else {
        if (eyePair) {
          const dL = Math.hypot((x - eyePair.m.cx) / w, (y - eyePair.m.cy) / h);
          const dR = Math.hypot((x - eyePair.g.cx) / w, (y - eyePair.g.cy) / h);
          if (dL < 0.055 && dL <= dR) {
            nearMagHaloPool.push(cand);
            continue;
          }
          if (dR < 0.055 && dR < dL) {
            nearGoldHaloPool.push(cand);
            continue;
          }
        } else if (v >= 0.07 && v <= 0.26) {
          if (x / w < 0.505) headAnchorLeftPool.push(cand);
          else headAnchorRightPool.push(cand);
          continue;
        }
        bodyPool.push(cand);
      }
    }
  }

  let slotLeftPicked = [];
  let slotRightPicked = [];
  const overflowToBody = [];

  if (eyePair) {
    const irisCount = spec.irisCount ?? 330;
    const haloCountL = SLOT_EYE_L - irisCount;
    const haloCountR = SLOT_EYE_R - irisCount;

    const mRes = sampleBucketWeighted(magPool.length ? magPool : bodyPool, irisCount, rng, 1);
    const gRes = sampleBucketWeighted(goldPool.length ? goldPool : bodyPool, irisCount, rng, 2);
    const mHalo = sampleBucketWeighted(nearMagHaloPool.length ? nearMagHaloPool : bodyPool, haloCountL, rng, 0);
    const gHalo = sampleBucketWeighted(nearGoldHaloPool.length ? nearGoldHaloPool : bodyPool, haloCountR, rng, 0);

    slotLeftPicked = [...mRes.picked, ...mHalo.picked];
    slotRightPicked = [...gRes.picked, ...gHalo.picked];
    overflowToBody.push(...mRes.overflow, ...gRes.overflow, ...mHalo.overflow, ...gHalo.overflow);
  } else {
    const hL = sampleBucketWeighted(headAnchorLeftPool.length ? headAnchorLeftPool : bodyPool, SLOT_EYE_L, rng, 0);
    const hR = sampleBucketWeighted(headAnchorRightPool.length ? headAnchorRightPool : bodyPool, SLOT_EYE_R, rng, 0);
    slotLeftPicked = hL.picked;
    slotRightPicked = hR.picked;
    overflowToBody.push(...hL.overflow, ...hR.overflow);
  }

  const starRes = sampleBucketWeighted(starPool.length ? starPool : bodyPool, SLOT_STAR, rng, 3);
  overflowToBody.push(...starRes.overflow);

  const combinedBodyPool = bodyPool.concat(overflowToBody.map((c) => ({ ...c, tag: 0 })));
  const bodyRes = sampleBucketWeighted(combinedBodyPool, SLOT_BODY, rng, 0);
  const allPicked = [...slotLeftPicked, ...slotRightPicked, ...starRes.picked, ...bodyRes.picked];

  // 主体包围盒（忽略极少数外围孤立星屑，保证靴底贴合 worldY = +1.0）
  const xs = allPicked.map((p) => p.px).sort((a, b) => a - b);
  const ys = allPicked.map((p) => p.py).sort((a, b) => a - b);
  const pMinX = xs[Math.floor(xs.length * 0.004)];
  const pMaxX = xs[Math.floor(xs.length * 0.996)];
  const pMinY = ys[Math.floor(ys.length * 0.004)];
  const pMaxY = ys[Math.floor(ys.length * 0.998)];

  const spanX = Math.max(1e-5, pMaxX - pMinX);
  const spanY = Math.max(1e-5, pMaxY - pMinY);
  const centerX = (pMinX + pMaxX) * 0.5;
  const bottomY = pMaxY;
  const targetHeight = spec.targetHeight ?? 1.92;
  const normScale = targetHeight / Math.max(80, spanY);

  const toNorm = (p, idx) => {
    const nx = clamp((p.px - pMinX) / spanX, 0, 1);
    const ny = clamp((p.py - pMinY) / spanY, 0, 1);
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

  const leftNorm = slotLeftPicked.map(toNorm);
  const rightNorm = slotRightPicked.map(toNorm);
  const starNorm = starRes.picked.map(toNorm);
  const bodyNorm = bodyRes.picked.map(toNorm);

  const leftIrisOnly = leftNorm.filter((p) => p.tag === 1);
  const rightIrisOnly = rightNorm.filter((p) => p.tag === 2);
  const magCen = leftIrisOnly.length ? weightedCentroid(leftIrisOnly) : null;
  const goldCen = rightIrisOnly.length ? weightedCentroid(rightIrisOnly) : null;

  sortByPolar(leftNorm, magCen ? magCen.x : 0, magCen ? magCen.y : -0.65);
  sortByPolar(rightNorm, goldCen ? goldCen.x : 0, goldCen ? goldCen.y : -0.65);
  sortByPolar(starNorm, 0, 0);
  bodyNorm.sort((a, b) => a.h - b.h || a.idx - b.idx);

  const finalPts = [...leftNorm, ...rightNorm, ...starNorm, ...bodyNorm];
  const starPeaks = extractStarPeaks(starNorm, magCen, goldCen, 16);

  // Head center anchor (eye midpoint for open eyes, rose eyelash centroid for closed eyes)
  let headCenter = null;
  if (magCen && goldCen && eyePair) {
    const hx = (eyePair.m.cx + eyePair.g.cx) * 0.5;
    const hy = (eyePair.m.cy + eyePair.g.cy) * 0.5;
    headCenter = {
      x: roundN((hx - centerX) * normScale, 4),
      y: roundN((hy - bottomY) * normScale + 1.0, 4),
      nx: roundN(hx / w, 4),
      ny: roundN(hy / h, 4),
    };
  } else {
    headCenter = detectClosedFaceCenter(buf, w, h, centerX, bottomY, normScale);
  }

  // Palms anchor for offer pose
  const palmsAnchor =
    spec.poseHint === 'act4_offer'
      ? detectOfferPalmsAnchor(buf, w, h, centerX, bottomY, normScale)
      : null;

  // Compact 160-scanline dark-void occlusion silhouette (morphological close + exterior flood-fill)
  const occ = extractOcclusionRows({
    buf,
    w,
    h,
    mode: 'dark_luma',
    lumaThreshold: 16,
    closeRadius: 4,
    erodeInset: 1,
    pMinY,
    pMaxY,
    centerX,
    bottomY,
    normScale,
    scanlines: OCCLUSION_SCANLINES,
  });

  let sumLuma = 0;
  let darkCnt = 0;
  let brightCnt = 0;
  for (const p of finalPts) {
    const l = 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
    sumLuma += l;
    if (l < 70) darkCnt++;
    if (l > 160) brightCnt++;
  }

  const bboxImg = {
    minX: roundN(pMinX / w, 4),
    maxX: roundN(pMaxX / w, 4),
    minY: roundN(pMinY / h, 4),
    maxY: roundN(pMaxY / h, 4),
  };
  const cloudBbox = {
    minX: roundN((pMinX - centerX) * normScale, 4),
    maxX: roundN((pMaxX - centerX) * normScale, 4),
    minY: roundN((pMinY - bottomY) * normScale + 1.0, 4),
    maxY: roundN((pMaxY - bottomY) * normScale + 1.0, 4),
  };

  const payload = {
    version: 2,
    type: 'point_cloud',
    profile: 'stardust_pose',
    poseHint: spec.poseHint,
    source: spec.srcFile,
    count: finalPts.length,
    hilbertOrder: 10,
    normMeta: {
      imgW: w,
      imgH: h,
      originX: roundN(centerX, 4),
      originY: roundN(bottomY, 4),
      scale: roundN(normScale, 8),
      targetHeight,
    },
    buckets: {
      eyeMagenta: [0, SLOT_EYE_L],
      eyeGold: [SLOT_EYE_L, SLOT_EYE_L + SLOT_EYE_R],
      starPeaks: [SLOT_EYE_L + SLOT_EYE_R, SLOT_EYE_L + SLOT_EYE_R + SLOT_STAR],
      body: [SLOT_EYE_L + SLOT_EYE_R + SLOT_STAR, finalPts.length],
    },
    features: {
      aspect: roundN(w / h, 6),
      imgWidth: w,
      imgHeight: h,
      bbox: bboxImg,
      cloudBbox,
      leftEye: magCen,
      rightEye: goldCen,
      headCenter,
      palmsAnchor,
      starPeaks,
      occlusionRowStep: occ.rowStepCloud,
    },
    occlusionRows: occ.rows,
    points: finalPts.map((p) => [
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
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(
    `[OK] Wrote ${spec.outFile}: ${finalPts.length} pts (${kb} KB) | ` +
    `avgLuma=${(sumLuma / finalPts.length).toFixed(1)}, dark=${((darkCnt / finalPts.length) * 100).toFixed(1)}%, bright=${((brightCnt / finalPts.length) * 100).toFixed(1)}% | ` +
    `eyes=${magCen ? `L(${magCen.x},${magCen.y}) R(${goldCen?.x},${goldCen?.y})` : 'CLOSED'} | ` +
    `head=(${headCenter.x},${headCenter.y} | uv ${headCenter.nx},${headCenter.ny}) ` +
    `${palmsAnchor ? `| palms=(${palmsAnchor.x},${palmsAnchor.y} | uv ${palmsAnchor.nx},${palmsAnchor.ny}) ` : ''}` +
    `| occRows=${occ.rows.length} (fill=${((occ.solidCount / occ.maskPixels) * 100).toFixed(1)}%)`
  );

  return {
    key: spec.key,
    type: 'point_cloud',
    url: `/src/assets/extracted/${spec.outFile}`,
    count: finalPts.length,
    source: spec.srcFile,
  };
}

/**
 * 透明底全彩动漫原画 (`neon_gemini_female.png`) -> 暗芯轮廓星尘重分级提取器
 * 1. 仅保留 opaque alpha > 30 像素；利用 Felzenszwalb-Huttenlocher 精确向内欧氏距离 dIn +
 *    多通道 RGB/Luma Sobel 梯度 + 局部暗线条谷值检测，将 24,000 粒子高度聚焦于外轮廓与发丝/合掌/衣褶/闭眼线条，
 *    使人物内部保持与 act4_clasp_dark.jpg 一致的纯黑暗芯 (#04040A) 虚空美学！
 * 2. 重新分级 RGB 色彩：紫蓝/玫粉发丝星尘 + 香槟玫瑰金皮肤边缘星线 + 闭眼柔粉睫毛 + 暖金星饰，杜绝发灰平板肤色！
 * 3. 以 Scene 5A (neonGenderSwitch.js) 精确锚点 originX=290, originY=871 归一化，实现 1:1 像素级对齐 (<0.05px 误差)！
 */
function extractKneelRimStardustCloud(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  const probed = probeImageDimensions(inputPath);
  const w = probed.width;
  const h = probed.height;
  console.log(`\n[ACT4-KNEEL] Probed ${spec.srcFile} native=${w}x${h} -> 24,000 pts dark-void rim stardust cloud...`);

  const { buf } = decodeImageToRgba(inputPath, { width: w, height: h });
  const rng = createRng(spec.seed);
  const n = w * h;

  const lumaMap = new Float32Array(n);
  const rMap = new Float32Array(n);
  const gMap = new Float32Array(n);
  const bMap = new Float32Array(n);
  const aMap = new Uint8Array(n);

  let alphaMinX = w;
  let alphaMaxX = 0;
  let alphaMinY = h;
  let alphaMaxY = 0;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const o = idx * 4;
      const r = buf[o];
      const g = buf[o + 1];
      const b = buf[o + 2];
      const a = buf[o + 3];
      rMap[idx] = r;
      gMap[idx] = g;
      bMap[idx] = b;
      aMap[idx] = a;
      lumaMap[idx] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (a > 30) {
        if (x < alphaMinX) alphaMinX = x;
        if (x > alphaMaxX) alphaMaxX = x;
        if (y < alphaMinY) alphaMinY = y;
        if (y > alphaMaxY) alphaMaxY = y;
      }
    }
  }

  // Exact inward distance from alpha > 30 boundary
  const dIn = computeInwardDistance(buf, w, h, 30);

  // Precompute 5x5 local mean luma for fine dark-lineart valley detection (closed eyelashes, smile, finger creases)
  const localMeanLuma = new Float32Array(n);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (aMap[idx] <= 30) continue;
      let sum = 0;
      let cnt = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ro = (y + dy) * w;
        for (let dx = -2; dx <= 2; dx++) {
          const ni = ro + x + dx;
          if (aMap[ni] > 30) {
            sum += lumaMap[ni];
            cnt++;
          }
        }
      }
      localMeanLuma[idx] = cnt > 0 ? sum / cnt : lumaMap[idx];
    }
  }

  const headAnchorLeftPool = [];
  const headAnchorRightPool = [];
  const starPool = [];
  const bodyPool = [];

  // Face / eyes / mouth bounding window in normalized [0..1] PNG coordinates (measured from neon_gemini_female.png)
  const isFaceZone = (u, v) => u >= 0.41 && u <= 0.61 && v >= 0.27 && v <= 0.365;
  const isHandsZone = (u, v) => u >= 0.45 && u <= 0.60 && v >= 0.375 && v <= 0.495;

  for (let y = 1; y < h - 1; y++) {
    const rowOff = y * w;
    const v = y / h;
    for (let x = 1; x < w - 1; x++) {
      const idx = rowOff + x;
      const a = aMap[idx];
      if (a <= 30) continue;

      const u = x / w;
      const r = rMap[idx];
      const g = gMap[idx];
      const b = bMap[idx];
      const luma = lumaMap[idx];
      const dist = dIn[idx];

      // Multi-channel RGB Sobel (captures chromatic anime boundaries even when luma matches!)
      const sobelCh = (arr) => {
        const tl = arr[idx - w - 1];
        const tc = arr[idx - w];
        const tr = arr[idx - w + 1];
        const ml = arr[idx - 1];
        const mr = arr[idx + 1];
        const bl = arr[idx + w - 1];
        const bc = arr[idx + w];
        const br = arr[idx + w + 1];
        const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        return Math.hypot(gx, gy);
      };

      const gL = sobelCh(lumaMap);
      const gR = sobelCh(rMap);
      const gG = sobelCh(gMap);
      const gB = sobelCh(bMap);
      const sobelRgb = Math.min(1, Math.hypot(gR, gG, gB) / 420);
      const sobelL = Math.min(1, gL / 300);
      const sobel = Math.max(sobelRgb, sobelL);

      // Dark lineart valley (closed eyelashes, smile, bangs tips, finger crevices)
      const darkValley = clamp((localMeanLuma[idx] - luma - 14) / 70, 0, 1);

      // Outer silhouette rim falloff (razor crisp 1..4.5px outline)
      const outerRim = Math.exp(-dist / 2.65);
      const softRim = Math.exp(-dist / 7.2);

      // Classify anatomical material to re-grade cleanly into dark-void stardust palette
      const maxCh = Math.max(r, g, b);
      const minCh = Math.min(r, g, b);
      const sat = maxCh > 0 ? (maxCh - minCh) / maxCh : 0;
      const isWarmSkin = r > 205 && g > 155 && b > 120 && r > b + 20 && r >= g + 10;
      const isGoldStar = r > 205 && g > 155 && b < 130 && r > b + 75;
      const isDarkNavy = luma < 72 && b >= r - 10;
      const isPinkBlushOrTips = r > 180 && b > 175 && r > g + 16;
      const isHairViolet = b > 145 && b >= r - 18 && !isWarmSkin;
      const isWhiteTrim = luma > 218 && sat < 0.16 && !isWarmSkin;
      const inFace = isFaceZone(u, v);
      const inHands = isHandsZone(u, v);

      // Check proximity to anatomical star ornaments
      let nearStarDist = 1;
      let nearGoldStar = false;
      for (let si = 0; si < FEMALE_KNEEL_STARS.length; si++) {
        const st = FEMALE_KNEEL_STARS[si];
        const d = Math.hypot(u - st.nx, (v - st.ny) * (h / w));
        if (d < st.r && d < nearStarDist) {
          nearStarDist = d / st.r;
          nearGoldStar = st.gold;
        }
      }
      const inStarOrnament = nearStarDist < 1;

      // Determine whether this pixel is a strong feature (edge/lineart/star) vs flat interior
      const isEyelashOrSmile = inFace && (darkValley > 0.16 || (luma < 140 && sobel > 0.22));
      const isHandLine = inHands && (sobel > 0.14 || darkValley > 0.12);
      const rimEdgeStrength = Math.max(
        outerRim * 1.15,
        Math.pow(sobel, 1.15) * 1.05,
        isEyelashOrSmile ? 1.05 : 0,
        isHandLine ? 0.85 : 0
      );

      // Strict dark-void interior gating: drop flat unfeatured interior pixels so core stays jet-black!
      const isStrongFeature =
        outerRim > 0.22 ||
        sobel > 0.145 ||
        darkValley > 0.16 ||
        isGoldStar ||
        (inStarOrnament && (sobel > 0.10 || luma > 205));

      // Allow only whisper-light stardust shimmer inside hair/skirt (zero muddy flat skin fill!)
      const allowHairDust = !isWarmSkin && !inFace && (isHairViolet || isPinkBlushOrTips || isDarkNavy) && softRim > 0.18;
      if (!isStrongFeature && !allowHairDust) continue;

      let tag = 0;
      if (
        isGoldStar ||
        (inStarOrnament && (sobel > 0.14 || nearStarDist < 0.42 || luma > 225)) ||
        (outerRim > 0.65 && isWhiteTrim && sobel > 0.35)
      ) {
        tag = 3;
      }

      // Compute importance weight (heavily favors crisp outer silhouette + anatomical lineart!)
      let importance = 0;
      if (tag === 3) {
        importance = (isGoldStar ? 3.6 : 2.1) * (0.65 + 1.45 * sobel + 0.9 * outerRim);
      } else if (isEyelashOrSmile) {
        // Crystal-clear closed smiling eyelashes & mouth (signature serene expression)
        importance = 3.2 * (0.55 + darkValley * 1.4 + sobel * 1.1);
      } else if (isHandLine) {
        // Delicate clasped praying fingers
        importance = 2.1 * (0.35 + sobel * 1.55 + darkValley * 0.9 + outerRim * 0.8);
      } else if (isWarmSkin) {
        // Skin: ONLY crisp silhouette/crease outlines! Zero interior fill!
        if (outerRim < 0.28 && sobel < 0.19) continue;
        importance = Math.pow(outerRim, 1.5) * 2.1 + Math.pow(Math.max(0, sobel - 0.14), 1.4) * 2.2;
      } else if (isStrongFeature) {
        // Hair strands, ears, star ruffles, skirt pleats, boots, tail
        const hairBoost = isHairViolet || isPinkBlushOrTips ? 1.18 : 1.0;
        const bootSkirtEdge = isDarkNavy ? 1.12 : 1.0;
        importance =
          (Math.pow(outerRim, 1.35) * 2.55 +
            Math.pow(sobel, 1.38) * 2.45 +
            darkValley * 0.85) *
          hairBoost *
          bootSkirtEdge;
      } else {
        // Very sparse gossamer hair/dress inner stardust near the rim (keeps interior dark-void!)
        importance = 0.045 * softRim * (0.4 + sobel * 2.0);
      }

      if (importance <= 1e-4) continue;

      // --- Cohesive Dark-Void Stardust Palette Re-Grading (tonally matched to act4_clasp_dark.jpg avgLuma ~100!) ---
      let outR = r;
      let outG = g;
      let outB = b;
      let outVal = clamp(0.20 + 0.56 * rimEdgeStrength + 0.12 * (luma / 255), 0.14, 1.0);

      if (tag === 3) {
        if (isGoldStar || nearGoldStar) {
          // Warm champagne stardust gold (#F6C66A -> #FFF4CC)
          const hi = clamp(0.35 + 0.65 * sobel, 0, 1);
          outR = Math.round(lerp(224, 255, hi));
          outG = Math.round(lerp(174, 236, hi));
          outB = Math.round(lerp(86, 178, hi));
          outVal = clamp(0.76 + 0.24 * hi, 0, 1);
        } else {
          // Incandescent silver-lavender / starlight white (#C8B8FF -> #FFF4FF)
          const hi = clamp(0.32 + 0.68 * Math.max(outerRim, sobel), 0, 1);
          outR = Math.round(lerp(178, 252, hi));
          outG = Math.round(lerp(168, 240, hi));
          outB = Math.round(lerp(236, 255, hi));
          outVal = clamp(0.74 + 0.26 * hi, 0, 1);
        }
      } else if (isEyelashOrSmile) {
        // Glowing rose-magenta / pearlescent pink closed lashes (mirrors act4_clasp_dark.jpg!)
        const hi = clamp(darkValley * 0.72 + sobel * 0.48, 0, 1);
        outR = Math.round(lerp(168, 244, hi));
        outG = Math.round(lerp(72, 146, hi));
        outB = Math.round(lerp(136, 204, hi));
        outVal = clamp(0.56 + 0.36 * hi, 0, 0.94);
      } else if (isWarmSkin || isHandLine) {
        // Warm champagne-rose-gold rim lines (delicate & luminous, NEVER chalky!)
        const edgeMix = Math.pow(clamp(Math.max(outerRim * 0.92, sobel * 1.05), 0, 1), 1.35);
        outR = Math.round(lerp(116, 224, edgeMix));
        outG = Math.round(lerp(82, 176, edgeMix));
        outB = Math.round(lerp(78, 154, edgeMix));
        outVal = clamp(0.28 + 0.54 * edgeMix, 0.20, 0.86);
      } else if (isPinkBlushOrTips) {
        // Luminous rose-magenta / electric orchid hair tips (#7B34B8 -> #E676F0)
        const edgeMix = Math.pow(clamp(Math.max(outerRim * 0.95, sobel), 0, 1), 1.35);
        outR = Math.round(lerp(106, 232, edgeMix));
        outG = Math.round(lerp(46, 128, edgeMix));
        outB = Math.round(lerp(154, 248, edgeMix));
        outVal = clamp(0.26 + 0.62 * edgeMix, 0.18, 0.92);
      } else if (isHairViolet) {
        // Signature cosmic royal-violet & indigo hair strands (matching act4_clasp_dark.jpg!)
        const edgeMix = Math.pow(clamp(Math.max(outerRim * 0.95, sobel * 1.05), 0, 1), 1.45);
        const origMix = 0.22;
        const targetR = lerp(52, 174, edgeMix);
        const targetG = lerp(50, 166, edgeMix);
        const targetB = lerp(138, 244, edgeMix);
        outR = clamp(Math.round(lerp(targetR, r * 0.64, origMix)), 28, 240);
        outG = clamp(Math.round(lerp(targetG, g * 0.58, origMix)), 26, 235);
        outB = clamp(Math.round(lerp(targetB, Math.min(255, b * 0.88), origMix)), 76, 255);
        outVal = clamp(0.22 + 0.64 * edgeMix, 0.16, 0.90);
      } else if (isWhiteTrim) {
        // Crisp starlight silver-lavender cuffs, socks & skirt ruffles
        const edgeMix = Math.pow(clamp(Math.max(outerRim * 0.95, sobel), 0, 1), 1.35);
        outR = Math.round(lerp(98, 218, edgeMix));
        outG = Math.round(lerp(100, 212, edgeMix));
        outB = Math.round(lerp(154, 248, edgeMix));
        outVal = clamp(0.32 + 0.56 * edgeMix, 0.22, 0.90);
      } else if (isDarkNavy) {
        // Deep cosmic indigo dress & boots rimmed with royal violet + subtle champagne-gold embroidery glint
        const edgeMix = Math.pow(clamp(Math.max(outerRim * 0.95, sobel * 1.15), 0, 1), 1.4);
        const goldKiss = v > 0.52 && v < 0.72 && sobel > 0.34 ? 0.36 : 0;
        outR = Math.round(lerp(lerp(42, 134, edgeMix), 226, goldKiss));
        outG = Math.round(lerp(lerp(38, 122, edgeMix), 182, goldKiss));
        outB = Math.round(lerp(lerp(116, 224, edgeMix), 124, goldKiss));
        outVal = clamp(0.20 + 0.58 * edgeMix, 0.14, 0.86);
      } else {
        // General lavender / violet detail edge
        const edgeMix = Math.pow(clamp(Math.max(outerRim * 0.95, sobel), 0, 1), 1.4);
        outR = clamp(Math.round(lerp(66, Math.min(230, r * 0.72 + 24), edgeMix)), 34, 232);
        outG = clamp(Math.round(lerp(58, Math.min(220, g * 0.68 + 18), edgeMix)), 32, 224);
        outB = clamp(Math.round(lerp(136, Math.min(250, b * 0.86 + 22), edgeMix)), 80, 250);
        outVal = clamp(0.24 + 0.58 * edgeMix, 0.16, 0.88);
      }

      // Dim sparse non-edge gossamer dust so dark-void interior depth matches act4_clasp_dark.jpg
      if (!isStrongFeature) {
        outR = Math.round(outR * 0.62);
        outG = Math.round(outG * 0.58);
        outB = Math.round(outB * 0.76);
        outVal *= 0.54;
      }

      const rndU = Math.max(1e-12, rng());
      const esKey = Math.log(rndU) / Math.max(1e-6, importance);
      const cand = { idx, x, y, r: outR, g: outG, b: outB, val: outVal, tag, esKey };

      if (tag === 3) {
        starPool.push(cand);
      } else if (v >= 0.16 && v <= 0.38 && u >= 0.33 && u <= 0.69) {
        if (u < 0.505) headAnchorLeftPool.push(cand);
        else headAnchorRightPool.push(cand);
      } else {
        bodyPool.push(cand);
      }
    }
  }

  const hL = sampleBucketWeighted(headAnchorLeftPool.length ? headAnchorLeftPool : bodyPool, SLOT_EYE_L, rng, 0);
  const hR = sampleBucketWeighted(headAnchorRightPool.length ? headAnchorRightPool : bodyPool, SLOT_EYE_R, rng, 0);
  const starRes = sampleBucketWeighted(starPool.length ? starPool : bodyPool, SLOT_STAR, rng, 3);
  const overflowToBody = [...hL.overflow, ...hR.overflow, ...starRes.overflow];
  const combinedBodyPool = bodyPool.concat(overflowToBody.map((c) => ({ ...c, tag: 0 })));
  const bodyRes = sampleBucketWeighted(combinedBodyPool, SLOT_BODY, rng, 0);

  // EXACT Scene 5A (neonGenderSwitch.js L1168-1178) PNG anchor lock!
  // In neonGenderSwitch.js:
  //   femaleRect.x = femaleCenterX - 290 * femaleScale
  //   femaleRect.y = femaleFloorY  - 871 * femaleScale
  //   femaleRect.w = 576 * femaleScale
  //   femaleRect.h = 1024 * femaleScale
  const originX = 290;
  const originY = 871;
  const spanX = Math.max(1, alphaMaxX - alphaMinX);
  const spanY = Math.max(1, originY - alphaMinY);
  const targetHeight = spec.targetHeight ?? 1.62;
  const normScale = targetHeight / spanY;

  const toNorm = (p, idx) => {
    const nx = clamp((p.px - alphaMinX) / spanX, 0, 1);
    const ny = clamp((p.py - alphaMinY) / spanY, 0, 1);
    return {
      x: (p.px - originX) * normScale,
      y: (p.py - originY) * normScale + 1.0,
      w: p.w,
      r: p.r,
      g: p.g,
      b: p.b,
      tag: p.tag,
      h: hilbertIndex(nx, ny, 10),
      idx,
    };
  };

  const leftNorm = hL.picked.map(toNorm);
  const rightNorm = hR.picked.map(toNorm);
  const starNorm = starRes.picked.map(toNorm);
  const bodyNorm = bodyRes.picked.map(toNorm);

  // Measured head/face center of neon_gemini_female.png (u=0.505, v=0.315, verified in neonGenderSwitch.js L231-232)
  const headPx = w * 0.505;
  const headPy = h * 0.315;
  const headCenter = {
    x: roundN((headPx - originX) * normScale, 4),
    y: roundN((headPy - originY) * normScale + 1.0, 4),
    nx: roundN(headPx / w, 4),
    ny: roundN(headPy / h, 4),
  };

  sortByPolar(leftNorm, headCenter.x - 0.08, headCenter.y);
  sortByPolar(rightNorm, headCenter.x + 0.08, headCenter.y);
  sortByPolar(starNorm, 0, 0);
  bodyNorm.sort((a, b) => a.h - b.h || a.idx - b.idx);

  const finalPts = [...leftNorm, ...rightNorm, ...starNorm, ...bodyNorm];
  const starPeaks = extractStarPeaks(starNorm, null, null, 16);

  // Exact alpha-derived 160-scanline pure-black occlusion silhouette
  const occ = extractOcclusionRows({
    buf,
    w,
    h,
    mode: 'alpha',
    alphaThreshold: 30,
    closeRadius: 1,
    erodeInset: 1,
    pMinY: alphaMinY,
    pMaxY: alphaMaxY,
    centerX: originX,
    bottomY: originY,
    normScale,
    scanlines: OCCLUSION_SCANLINES,
  });

  let sumLuma = 0;
  let darkCnt = 0;
  let brightCnt = 0;
  for (const p of finalPts) {
    const l = 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
    sumLuma += l;
    if (l < 70) darkCnt++;
    if (l > 160) brightCnt++;
  }

  const bboxImg = {
    minX: roundN(alphaMinX / w, 4),
    maxX: roundN(alphaMaxX / w, 4),
    minY: roundN(alphaMinY / h, 4),
    maxY: roundN(alphaMaxY / h, 4),
  };
  const cloudBbox = {
    minX: roundN((alphaMinX - originX) * normScale, 4),
    maxX: roundN((alphaMaxX - originX) * normScale, 4),
    minY: roundN((alphaMinY - originY) * normScale + 1.0, 4),
    maxY: roundN((alphaMaxY - originY) * normScale + 1.0, 4),
  };

  // Scene 5A entry exact alignment parameters (verified from src/components/kit/neonGenderSwitch.js L485-487 & L1149-1178)
  const femaleScale5A = 0.612;
  const worldScaleFromCloud = femaleScale5A / normScale;

  const payload = {
    version: 2,
    type: 'point_cloud',
    profile: 'stardust_pose',
    poseHint: spec.poseHint,
    source: spec.srcFile,
    count: finalPts.length,
    hilbertOrder: 10,
    normMeta: {
      imgW: w,
      imgH: h,
      originX,
      originY,
      scale: roundN(normScale, 8),
      targetHeight,
    },
    scene5aAnchor: {
      femaleScale: femaleScale5A,
      femaleCenterX: 960,
      femaleFloorY: 862,
      camZoomStart: 1.48,
      camTargetXStart: 960,
      camTargetYStart: 672,
      worldScaleFromCloud: roundN(worldScaleFromCloud, 4),
    },
    buckets: {
      eyeMagenta: [0, SLOT_EYE_L],
      eyeGold: [SLOT_EYE_L, SLOT_EYE_L + SLOT_EYE_R],
      starPeaks: [SLOT_EYE_L + SLOT_EYE_R, SLOT_EYE_L + SLOT_EYE_R + SLOT_STAR],
      body: [SLOT_EYE_L + SLOT_EYE_R + SLOT_STAR, finalPts.length],
    },
    features: {
      aspect: roundN(w / h, 6),
      imgWidth: w,
      imgHeight: h,
      bbox: bboxImg,
      cloudBbox,
      leftEye: null,
      rightEye: null,
      headCenter,
      starPeaks,
      occlusionRowStep: occ.rowStepCloud,
    },
    occlusionRows: occ.rows,
    points: finalPts.map((p) => [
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
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(
    `[OK] Wrote ${spec.outFile}: ${finalPts.length} pts (${kb} KB) | ` +
    `avgLuma=${(sumLuma / finalPts.length).toFixed(1)}, dark=${((darkCnt / finalPts.length) * 100).toFixed(1)}%, bright=${((brightCnt / finalPts.length) * 100).toFixed(1)}% | ` +
    `head=(${headCenter.x},${headCenter.y} | uv ${headCenter.nx},${headCenter.ny}) | ` +
    `worldScaleFromCloud=${roundN(worldScaleFromCloud, 4)} | occRows=${occ.rows.length} (fill=${((occ.solidCount / occ.maskPixels) * 100).toFixed(1)}%)`
  );

  return {
    key: spec.key,
    type: 'point_cloud',
    url: `/src/assets/extracted/${spec.outFile}`,
    count: finalPts.length,
    source: spec.srcFile,
  };
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // 1. Act IV 捧光站：纯黑暗芯星尘原画 + 异色双瞳 + 左上捧光手掌锚点 -> 24,000 点
  const offerMeta = extractDarkVoidCloud({
    key: 'act4_offer_cloud',
    poseHint: 'act4_offer',
    srcFile: 'act4_offer_dark.jpg',
    outFile: 'act4_offer_cloud.json',
    hasOpenEyes: true,
    irisCount: 330,
    targetHeight: 1.92,
    threshold: 22,
    edgeBase: 0.45,
    edgeSlope: 2.45,
    edgePow: 1.6,
    lumaPow: 1.38,
    seed: 20265041,
  });

  // 2. Act IV 闭眼合掌站：纯黑暗芯星尘原画 + 闭眼零伪造眼 + 头部光环锚点 -> 24,000 点
  const claspMeta = extractDarkVoidCloud({
    key: 'act4_clasp_cloud',
    poseHint: 'act4_clasp',
    srcFile: 'act4_clasp_dark.jpg',
    outFile: 'act4_clasp_cloud.json',
    hasOpenEyes: false,
    targetHeight: 1.92,
    threshold: 22,
    edgeBase: 0.45,
    edgeSlope: 2.45,
    edgePow: 1.6,
    lumaPow: 1.38,
    seed: 20265042,
  });

  // 3. Act IV 跪姿交接站：全彩透明底原画 -> 暗芯星尘轮廓重分级 + 1:1 像素锁定 Scene 5A -> 24,000 点
  const kneelMeta = extractKneelRimStardustCloud({
    key: 'act4_kneel_cloud',
    poseHint: 'act4_kneel',
    srcFile: 'neon_gemini_female.png',
    outFile: 'act4_kneel_cloud.json',
    targetHeight: 1.62,
    seed: 20265043,
  });

  const manifestPath = path.join(OUTPUT_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: 1, assets: {} };
  manifest.assets = manifest.assets || {};
  manifest.assets[offerMeta.key] = offerMeta;
  manifest.assets[claspMeta.key] = claspMeta;
  manifest.assets[kneelMeta.key] = kneelMeta;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log('\n[MANIFEST] Updated src/assets/extracted/manifest.json with Act IV 3x 24k clouds (all existing entries preserved).');
}

main();
