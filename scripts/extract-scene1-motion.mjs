/**
 * Scene 1 V7.0 — 单一 24,000 粒子团 × 3D 走廊四站静态暗芯星尘提取器
 * 100% 对齐 scripts/extract-assets.mjs 中生成 stardust_chair_cloud.json 的同源算法与精确 4 桶拓扑：
 *   - 0..599      (600 pts)    : 左眼洋红簇 (有睁眼时前 320–340 为真实虹膜 tag=1，余量就近取睫毛/刘海 tag=0 保持精细不糊团；闭眼回眸站取头部星光 tag=0)
 *   - 600..1199   (600 pts)    : 右眼暖金簇 (同理，确保与 stardust_chair 600+600 桶槽位 1:1 对齐！)
 *   - 1200..1799  (600 pts)    : 最高亮度 ✦ 四角星饰峰 (tag=3，绕质心极角排序)
 *   - 1800..23999 (22,200 pts) : 其余轮廓/发丝/猫耳/礼服/猫尾星尘 (tag=0，2D Hilbert 空间曲线排序)
 *
 * 产出（全部 24,000 点纯黑暗芯星尘 JSON，彻底消除视频点阵沸腾噪点，支持单一粒子团 3D 空间丝滑飞行变幻）：
 *   1. scene1_walk_cloud.json  <- assets/concepts/scene1_walk_dark.jpg  (站 1：迈步背影闭眼回眸微笑)
 *   2. scene1_point_cloud.json <- assets/concepts/scene1_point_dark.jpg (站 2：左侧向左上角指星)
 *   3. scene1_squat_cloud.json <- assets/concepts/scene1_squat_dark.jpg (站 3：右侧蹲下轻拾地面落星)
 *   (站 4 复用既有 stardust_chair_cloud.json，严格共享完全一致的 24,000 槽位协议！)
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
function detectDarkEyePair(buf, w, h, searchYMin = 0.13, searchYMax = 0.56) {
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
        (1 - Math.abs(dx - 0.065) * 6);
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

/**
 * 1:1 复刻 stardust_chair 算法与精确 24,000 点 4 桶协议 (600 + 600 + 600 + 22,200)
 */
function extractUnifiedDarkStation(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[STATION] Decoding ${spec.srcFile} (${spec.width}x${spec.height}) -> 24,000 pts unified 4-bucket cloud...`);

  const { buf, width: w, height: h } = decodeImageToRgba(inputPath, {
    width: spec.width,
    height: spec.height,
  });

  const TOTAL = 24000;
  const SLOT_EYE_L = 600;
  const SLOT_EYE_R = 600;
  const SLOT_STAR = 600;
  const SLOT_BODY = TOTAL - SLOT_EYE_L - SLOT_EYE_R - SLOT_STAR; // 22,200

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

  // 仅在睁眼站 (point / squat) 检测真实双瞳；闭眼回眸站 (walk) 强制关闭双瞳标注，零伪造眼！
  const eyePair = spec.hasOpenEyes ? detectDarkEyePair(buf, w, h) : null;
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
    const u = 0;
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
        // 收集紧邻眼眶周围的睫毛/刘海微光，用于补足 600 槽位同时避免虹膜过挤成色块！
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
        } else if (v >= 0.08 && v <= 0.30) {
          // 闭眼站：头部星光与发丝左右分组作为 0..1199 领航锚点（tag=0），飞向站 2 时平滑点亮成双瞳！
          if (x / w < 0.56) headAnchorLeftPool.push(cand);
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

  // 计算主体真实包围盒（忽略极少数外围孤立星屑，保证站姿靴底稳稳贴合地面 worldY = +1.0！）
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

  const sortByPolar = (arr, cx, cy) => {
    arr.sort((a, b) => {
      const aa = Math.atan2(a.y - cy, a.x - cx);
      const ab = Math.atan2(b.y - cy, b.x - cx);
      return aa - ab || a.idx - b.idx;
    });
  };

  const leftIrisOnly = leftNorm.filter((p) => p.tag === 1);
  const rightIrisOnly = rightNorm.filter((p) => p.tag === 2);
  const magCen = leftIrisOnly.length ? weightedCentroid(leftIrisOnly) : null;
  const goldCen = rightIrisOnly.length ? weightedCentroid(rightIrisOnly) : null;

  sortByPolar(leftNorm, magCen ? magCen.x : 0, magCen ? magCen.y : -0.5);
  sortByPolar(rightNorm, goldCen ? goldCen.x : 0, goldCen ? goldCen.y : -0.5);
  sortByPolar(starNorm, 0, 0);
  bodyNorm.sort((a, b) => a.h - b.h || a.idx - b.idx);

  const finalPts = [...leftNorm, ...rightNorm, ...starNorm, ...bodyNorm];

  // 提取 16 颗分散星饰高光峰 (严格避开眼睛)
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

  // 自动定位关键动作交互锚点（指星指尖 / 蹲下伸手触星指尖）
  let fingerTip = null;
  if (spec.poseHint === 'point_upleft') {
    let bestScore = Infinity;
    for (const p of bodyNorm) {
      if (p.w < 0.28 || p.x > -0.25 || p.y > -0.55) continue;
      const sc = p.x + p.y * 1.15;
      if (sc < bestScore) {
        bestScore = sc;
        fingerTip = { x: roundN(p.x, 4), y: roundN(p.y, 4) };
      }
    }
  }

  let reachHand = null;
  if (spec.poseHint === 'squat_pickup') {
    let bestScore = Infinity;
    for (const p of bodyNorm) {
      if (p.w < 0.28 || p.x > -0.20 || p.y < 0.45) continue;
      const sc = p.x - p.y * 0.45;
      if (sc < bestScore) {
        bestScore = sc;
        reachHand = { x: roundN(p.x, 4), y: roundN(p.y, 4) };
      }
    }
  }

  let sumLuma = 0;
  let darkCnt = 0;
  let brightCnt = 0;
  for (const p of finalPts) {
    const l = 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
    sumLuma += l;
    if (l < 70) darkCnt++;
    if (l > 160) brightCnt++;
  }

  const payload = {
    version: 2,
    type: 'point_cloud',
    profile: 'stardust_pose',
    poseHint: spec.poseHint,
    source: spec.srcFile,
    count: finalPts.length,
    hilbertOrder: 10,
    buckets: {
      eyeMagenta: [0, SLOT_EYE_L],
      eyeGold: [SLOT_EYE_L, SLOT_EYE_L + SLOT_EYE_R],
      starPeaks: [SLOT_EYE_L + SLOT_EYE_R, SLOT_EYE_L + SLOT_EYE_R + SLOT_STAR],
      body: [SLOT_EYE_L + SLOT_EYE_R + SLOT_STAR, finalPts.length],
    },
    features: {
      leftEye: magCen,
      rightEye: goldCen,
      fingerTip,
      reachHand,
      starPeaks,
    },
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
  const kb = (fs.statSync(outPath).size / 1024).toFixed(0);
  console.log(
    `[OK] Wrote ${spec.outFile}: ${finalPts.length} pts (${kb} KB) | ` +
    `avgLuma=${(sumLuma / finalPts.length).toFixed(1)}, dark=${((darkCnt / finalPts.length) * 100).toFixed(1)}%, bright=${((brightCnt / finalPts.length) * 100).toFixed(1)}% | ` +
    `eyes=${magCen ? `L(${magCen.x},${magCen.y}) R(${goldCen?.x},${goldCen?.y})` : 'CLOSED'} ` +
    `${fingerTip ? `finger=(${fingerTip.x},${fingerTip.y})` : ''} ${reachHand ? `reachHand=(${reachHand.x},${reachHand.y})` : ''} starPeaks=${starPeaks.length}`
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

  // 站 1：迈步背影闭眼微笑回眸 (纯黑暗芯星尘原画 -> 24,000 点)
  const walkMeta = extractUnifiedDarkStation({
    key: 'scene1_walk_cloud',
    poseHint: 'walk_lookback',
    srcFile: 'scene1_walk_dark.jpg',
    outFile: 'scene1_walk_cloud.json',
    width: 576,
    height: 1024,
    hasOpenEyes: false,
    targetHeight: 1.92,
    threshold: 22,
    edgeBase: 0.45,
    edgeSlope: 2.45,
    edgePow: 1.6,
    lumaPow: 1.38,
    seed: 20265011,
  });

  // 站 2：左侧向左上角指星 (纯黑暗芯星尘原画 -> 24,000 点)
  const pointMeta = extractUnifiedDarkStation({
    key: 'scene1_point_cloud',
    poseHint: 'point_upleft',
    srcFile: 'scene1_point_dark.jpg',
    outFile: 'scene1_point_cloud.json',
    width: 576,
    height: 1024,
    hasOpenEyes: true,
    irisCount: 340,
    targetHeight: 1.92,
    threshold: 22,
    edgeBase: 0.45,
    edgeSlope: 2.45,
    edgePow: 1.6,
    lumaPow: 1.38,
    seed: 20265012,
  });

  // 站 3：右侧蹲下轻拾落星 (纯黑暗芯星尘静图 -> 24,000 点，自然下蹲比例 targetHeight = 1.54)
  const squatMeta = extractUnifiedDarkStation({
    key: 'scene1_squat_cloud',
    poseHint: 'squat_pickup',
    srcFile: 'scene1_squat_dark.jpg',
    outFile: 'scene1_squat_cloud.json',
    width: 540,
    height: 960,
    hasOpenEyes: true,
    irisCount: 320,
    targetHeight: 1.54,
    threshold: 24,
    edgeBase: 0.16,
    edgeSlope: 3.35,
    edgePow: 1.75,
    lumaPow: 1.35,
    flatInteriorDim: 0.72,
    seed: 20265013,
  });

  const manifestPath = path.join(OUTPUT_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: 1, assets: {} };
  manifest.assets = manifest.assets || {};
  manifest.assets[walkMeta.key] = walkMeta;
  manifest.assets[pointMeta.key] = pointMeta;
  manifest.assets[squatMeta.key] = squatMeta;
  // 清理旧版视频 .bin 索引（避免预加载无用的 14MB 二进制拖慢启动！）
  delete manifest.assets.scene1_walk_motion;
  delete manifest.assets.scene1_squat_motion;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('\n[MANIFEST] Updated manifest.json with V7.0 unified 24k static dark-stardust clouds!');
}

main();
