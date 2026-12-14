/**
 * Scene 1 一镜到底 3D 星尘走廊 — 白底视频/立绘 -> 暗芯发光星尘光流平流二进制提取器
 * 特性：
 *   - 零外部视觉库依赖：直接调用 ffmpeg-static 解码 RGB24 原始帧 + 纯 Node Float32Array 多尺度光流
 *   - 边缘泛洪抠图 (BFS Border Flood-Fill)：100% 剔除纯白背景，同时完整保留白袜、白袖口与白星饰！
 *   - 暗芯星尘转译器 (Dark-Void Rim-Stardust Shader)：高权重提取外轮廓/发丝/衣褶/星饰线稿，
 *     将平涂色块压暗为深空微雾，并自动提纯宝石色相，与 stardust_chair.webp 风格 100% 统一
 *   - 异色瞳确定性锚定：自动修正 AI 生成视频的眼色漂移（左洋红 #FF3E9D / 右暖金 #FFC94A）
 *   - 3 层金字塔 Lucas-Kanade 稠密光流平流 + 局部边缘吸附 + 平滑粒子池进退：彻底杜绝电视雪花沸腾！
 *   - 输出：
 *       1. src/assets/extracted/scene1_walk_motion.bin  (SDMC 紧凑二进制光流轨迹)
 *       2. src/assets/extracted/scene1_squat_motion.bin (SDMC 紧凑二进制光流轨迹)
 *       3. src/assets/extracted/scene1_point_cloud.json (24,000 点暗芯星尘点云)
 *       4. 更新 src/assets/extracted/manifest.json
 *
 * 用法：
 *   node scripts/extract-scene1-motion.mjs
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
 * 通过 ffmpeg-static 解码视频片段或单张静图为原始 RGBA32 字节流（完整保留 PNG 透明通道！）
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
 * 结合真实 Alpha 通道（PNG 透明背景）与四边 BFS 纯白背景泛洪，100% 干净抠图且完整保留白袜/白袖口/白星饰！
 */
function computeForegroundMask(rgbaBuf, offset, w, h) {
  const n = w * h;
  const bg = new Uint8Array(n); // 1 = background
  const queue = new Int32Array(n);
  let qHead = 0;
  let qTail = 0;

  // 先标记真实透明像素 (alpha < 128) 为背景
  for (let idx = 0; idx < n; idx++) {
    if (rgbaBuf[offset + idx * 4 + 3] < 128) {
      bg[idx] = 1;
    }
  }

  const isBgLike = (idx) => {
    const p = offset + idx * 4;
    if (rgbaBuf[p + 3] < 128) return true;
    const r = rgbaBuf[p];
    const g = rgbaBuf[p + 1];
    const b = rgbaBuf[p + 2];
    const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const sat = maxC - minC;
    return minC >= 232 && sat <= 20;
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
      const r = rgbaBuf[p];
      const g = rgbaBuf[p + 1];
      const b = rgbaBuf[p + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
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
 * 暗芯发光星尘转译器：计算每帧的灰度场、重要性权重图 (imp) 与提纯宝石真彩图 (colR/G/B)
 * 使白底平涂二次元素材转化为与 stardust_chair.webp 100% 同源的纯黑暗芯发光星尘点阵！
 */
function analyzeDarkStardustFrame(rgb, offset, w, h, eyeConfig = null) {
  const n = w * h;
  const fg = computeForegroundMask(rgb, offset, w, h);
  const gray = new Float32Array(n);
  const imp = new Float32Array(n);
  const colR = new Uint8Array(n);
  const colG = new Uint8Array(n);
  const colB = new Uint8Array(n);

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  let fgCount = 0;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const p = offset + idx * 4;
      const r = rgb[p];
      const g = rgb[p + 1];
      const b = rgb[p + 2];
      gray[idx] = fg[idx] ? 0.2126 * r + 0.7152 * g + 0.0722 * b : 255;
      if (fg[idx]) {
        fgCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const bboxW = Math.max(1, maxX - minX);
  const bboxH = Math.max(1, maxY - minY);

  // 逐像素提取 Sobel 边缘轮廓 + 动漫结构线 + 暗芯星雾，并映射到宝石星尘色盘
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (!fg[idx]) continue;

      // 1) 外轮廓距离与 alpha 梯度
      const aGx =
        -fg[idx - w - 1] + fg[idx - w + 1] - 2 * fg[idx - 1] + 2 * fg[idx + 1] - fg[idx + w - 1] + fg[idx + w + 1];
      const aGy =
        -fg[idx - w - 1] - 2 * fg[idx - w] - fg[idx - w + 1] + fg[idx + w - 1] + 2 * fg[idx + w] + fg[idx + w + 1];
      const alphaEdge = Math.min(1, Math.hypot(aGx, aGy) / 3.2);

      // 2) 内部结构线稿梯度 (发丝、眼睛、衣褶、星饰)
      const lGx =
        -gray[idx - w - 1] + gray[idx - w + 1] - 2 * gray[idx - 1] + 2 * gray[idx + 1] - gray[idx + w - 1] + gray[idx + w + 1];
      const lGy =
        -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] + gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
      const lumEdge = Math.min(1, Math.hypot(lGx, lGy) / 140.0);

      // 3) 细暗线检测（动漫黑色/深紫线稿比周围局部均值暗）
      const localAvg =
        (gray[idx - w] + gray[idx + w] + gray[idx - 1] + gray[idx + 1] +
          gray[idx - w - 1] + gray[idx - w + 1] + gray[idx + w - 1] + gray[idx + w + 1]) * 0.125;
      const darkLine = clamp((localAvg - gray[idx]) / 38.0, 0, 1);

      const p = offset + idx * 4;
      const r = rgb[p];
      const g = rgb[p + 1];
      const b = rgb[p + 2];
      const luma = gray[idx];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 1 ? (maxC - minC) / maxC : 0;

      // 识别不同部位材质特征
      const isSkinLike = r > 205 && g > 155 && b > 130 && r > g && g > b - 10 && sat < 0.36;
      const isWhiteTrim = minC > 205 && sat < 0.14;
      const isNavyFill = b > r + 8 && luma < 72;
      const isHairViolet = (b > g + 10 && r > 105 && b > 145) || (r > 165 && b > 150 && b > g + 12);
      const isGoldStar = r > 180 && g > 145 && b < 135 && r - b > 60;

      // 高对比度暗芯星尘权重（幂次 1.48 锐化外轮廓与发丝线稿，将大面积平涂压入深邃暗芯，与 stardust_chair.webp 1:1 统一！）
      const edgeRaw = alphaEdge * 2.85 + lumEdge * 2.35 + darkLine * 1.35;
      let wImp = Math.pow(edgeRaw, 1.46);
      if (isGoldStar) wImp += 1.65;
      else if (isHairViolet) wImp += 0.09 + sat * 0.10;
      else if (isWhiteTrim) wImp += 0.06;
      else if (isNavyFill) wImp += 0.035;
      else if (isSkinLike) wImp += 0.012;
      else wImp += 0.045;

      // 头部区域轻微加权，保证脸部轮廓、眉眼与发夹星饰纤毫毕现
      const nyBbox = (y - minY) / bboxH;
      if (nyBbox < 0.34) {
        wImp *= 1.28;
      }

      imp[idx] = wImp;

      // === 宝石星尘真彩提纯（对黑底友好，暗线改采邻域亮彩，绝不发黑消失！）===
      let sr = r;
      let sg = g;
      let sb = b;

      if (luma < 82) {
        let bestScore = -1;
        for (let oy = -2; oy <= 2; oy++) {
          const yy = y + oy;
          if (yy < 0 || yy >= h) continue;
          for (let ox = -2; ox <= 2; ox++) {
            const xx = x + ox;
            if (xx < 0 || xx >= w) continue;
            const nIdx = yy * w + xx;
            if (!fg[nIdx]) continue;
            const np = offset + nIdx * 4;
            const nr = rgb[np];
            const ng = rgb[np + 1];
            const nb = rgb[np + 2];
            const nMax = Math.max(nr, ng, nb);
            const nMin = Math.min(nr, ng, nb);
            const score = (nMax - nMin) * 1.6 + nMax * 0.5;
            if (score > bestScore && nMax > 95) {
              bestScore = score;
              sr = nr;
              sg = ng;
              sb = nb;
            }
          }
        }
        if (bestScore < 0) {
          // 纯黑靴子/暗裙边缘 -> 赋予星海深靛紫发光轮廓
          sr = 128;
          sg = 136;
          sb = 248;
        }
      }

      if (isSkinLike) {
        // 皮肤轮廓转为清冷香槟珍珠粉星光（绝不变成大块亮橙肉色贴图！）
        sr = lerp(sr, 232, 0.45);
        sg = lerp(sg, 198, 0.48);
        sb = lerp(sb, 238, 0.52);
      } else if (isWhiteTrim) {
        // 白袜/白袖口/白星饰边缘 -> 星耀月白偏天青
        sr = 216;
        sg = 232;
        sb = 255;
      } else if (isGoldStar) {
        // 金色星饰 -> 耀眼暖星金
        sr = 255;
        sg = 214;
        sb = 102;
      } else {
        // 发丝/服装 -> 提纯紫罗兰、渐变洋红粉、暮光靛蓝宝石色相
        const ml = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
        sr = clamp(ml + (sr - ml) * 1.48, 0, 255);
        sg = clamp(ml + (sg - ml) * 1.48, 0, 255);
        sb = clamp(ml + (sb - ml) * 1.48, 0, 255);
        // 比例提亮到星尘可视辉度
        const chMax = Math.max(sr, sg, sb, 1);
        const targetMax = clamp(Math.max(chMax, 195 + alphaEdge * 55 + lumEdge * 40), 175, 255);
        const k = targetMax / chMax;
        sr = clamp(sr * k, 0, 255);
        sg = clamp(sg * k, 0, 255);
        sb = clamp(sb * k, 0, 255);
      }

      // 可选异色瞳校准（仅当明确指定左右眼在 bbox 内的锚点坐标时启用，保证 4 阶段异色双瞳 100% 统一！）
      if (eyeConfig) {
        const nxB = (x - minX) / bboxW;
        const nyB = (y - minY) / bboxH;
        const dL = Math.hypot((nxB - eyeConfig.lx) / eyeConfig.rx, (nyB - eyeConfig.ly) / eyeConfig.ry);
        const dR = Math.hypot((nxB - eyeConfig.rxPos) / eyeConfig.rx, (nyB - eyeConfig.ryPos) / eyeConfig.ry);
        if (dL < 1.0 && (lumEdge > 0.16 || darkLine > 0.14 || luma < 165)) {
          const eW = 1 - dL * dL;
          sr = lerp(sr, 255, eW * 0.92);
          sg = lerp(sg, 64, eW * 0.92);
          sb = lerp(sb, 162, eW * 0.92);
          imp[idx] += 3.2 * eW;
        } else if (dR < 1.0 && (lumEdge > 0.16 || darkLine > 0.14 || luma < 165)) {
          const eW = 1 - dR * dR;
          sr = lerp(sr, 255, eW * 0.92);
          sg = lerp(sg, 206, eW * 0.92);
          sb = lerp(sb, 76, eW * 0.92);
          imp[idx] += 3.2 * eW;
        }
      }

      colR[idx] = sr | 0;
      colG[idx] = sg | 0;
      colB[idx] = sb | 0;
    }
  }

  return { fg, gray, imp, colR, colG, colB, minX, maxX, minY, maxY, fgCount };
}

/**
 * 2x 下采样灰度图（供 3 层金字塔光流使用）
 */
function downsample2x(src, w, h) {
  const nw = w >> 1;
  const nh = h >> 1;
  const dst = new Float32Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    const sy = y << 1;
    const row0 = sy * w;
    const row1 = row0 + w;
    const dRow = y * nw;
    for (let x = 0; x < nw; x++) {
      const sx = x << 1;
      dst[dRow + x] = (src[row0 + sx] + src[row0 + sx + 1] + src[row1 + sx] + src[row1 + sx + 1]) * 0.25;
    }
  }
  return { data: dst, w: nw, h: nh };
}

function sampleBilinear(img, w, h, x, y) {
  const cx = clamp(x, 0, w - 1.001);
  const cy = clamp(y, 0, h - 1.001);
  const x0 = cx | 0;
  const y0 = cy | 0;
  const fx = cx - x0;
  const fy = cy - y0;
  const i00 = y0 * w + x0;
  const v00 = img[i00];
  const v10 = img[i00 + 1];
  const v01 = img[i00 + w];
  const v11 = img[i00 + w + 1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

/**
 * 3 层金字塔稠密 Lucas-Kanade 光流（纯 Float32Array，无外部依赖）
 * 计算 frame0 -> frame1 在半分辨率 (w/2 x h/2) 上的稠密速度场 (flowU, flowV)，单位为全分辨率像素
 */
function computePyramidalOpticalFlow(gray0, gray1, fg0, w, h) {
  const p0L1 = downsample2x(gray0, w, h);
  const p1L1 = downsample2x(gray1, w, h);
  const p0L2 = downsample2x(p0L1.data, p0L1.w, p0L1.h);
  const p1L2 = downsample2x(p1L1.data, p1L1.w, p1L1.h);

  const runLevel = (I0, I1, lw, lh, initU, initV, winR, iters, maxStep) => {
    const n = lw * lh;
    const u = initU ? new Float32Array(initU) : new Float32Array(n);
    const v = initV ? new Float32Array(initV) : new Float32Array(n);
    const ix = new Float32Array(n);
    const iy = new Float32Array(n);

    // 预计算 I0 空间梯度
    for (let y = 1; y < lh - 1; y++) {
      const row = y * lw;
      for (let x = 1; x < lw - 1; x++) {
        const i = row + x;
        ix[i] = (I0[i + 1] - I0[i - 1]) * 0.5;
        iy[i] = (I0[i + lw] - I0[i - lw]) * 0.5;
      }
    }

    const tmpU = new Float32Array(n);
    const tmpV = new Float32Array(n);

    for (let it = 0; it < iters; it++) {
      for (let y = winR + 1; y < lh - winR - 1; y++) {
        const row = y * lw;
        for (let x = winR + 1; x < lw - winR - 1; x++) {
          const i = row + x;
          // 跳过全白无纹理背景块（加速 3x）
          const c0 = I0[i];
          if (c0 > 250 && Math.abs(ix[i]) < 0.5 && Math.abs(iy[i]) < 0.5) continue;

          const curU = u[i];
          const curV = v[i];
          let sxx = 0;
          let syy = 0;
          let sxy = 0;
          let sxt = 0;
          let syt = 0;

          for (let oy = -winR; oy <= winR; oy++) {
            const wy = (y + oy) * lw;
            for (let ox = -winR; ox <= winR; ox++) {
              const wi = wy + (x + ox);
              const gx = ix[wi];
              const gy = iy[wi];
              const itVal = sampleBilinear(I1, lw, lh, x + ox + curU, y + oy + curV) - I0[wi];
              sxx += gx * gx;
              syy += gy * gy;
              sxy += gx * gy;
              sxt += gx * itVal;
              syt += gy * itVal;
            }
          }

          // Tikhonov 正则化防止平滑区域数值爆炸
          const reg = 42.0;
          const a = sxx + reg;
          const d = syy + reg;
          const det = a * d - sxy * sxy;
          if (det > 1e-3) {
            const du = clamp((-d * sxt + sxy * syt) / det, -maxStep, maxStep);
            const dv = clamp((sxy * sxt - a * syt) / det, -maxStep, maxStep);
            u[i] = clamp(curU + du, -18, 18);
            v[i] = clamp(curV + dv, -18, 18);
          }
        }
      }

      // 3x3 空间平滑，保证相邻发丝与衣褶速度场连贯如流体
      for (let y = 1; y < lh - 1; y++) {
        const row = y * lw;
        for (let x = 1; x < lw - 1; x++) {
          const i = row + x;
          tmpU[i] = (u[i] * 4 + u[i - 1] + u[i + 1] + u[i - lw] + u[i + lw]) * 0.125;
          tmpV[i] = (v[i] * 4 + v[i - 1] + v[i + 1] + v[i - lw] + v[i + lw]) * 0.125;
        }
      }
      u.set(tmpU);
      v.set(tmpV);
    }
    return { u, v };
  };

  // Level 2 (90x160)
  const fL2 = runLevel(p0L2.data, p1L2.data, p0L2.w, p0L2.h, null, null, 3, 3, 4.5);

  // 上采样到 Level 1 (180x320)
  const upU1 = new Float32Array(p0L1.w * p0L1.h);
  const upV1 = new Float32Array(p0L1.w * p0L1.h);
  for (let y = 0; y < p0L1.h; y++) {
    const row = y * p0L1.w;
    for (let x = 0; x < p0L1.w; x++) {
      upU1[row + x] = sampleBilinear(fL2.u, p0L2.w, p0L2.h, x * 0.5, y * 0.5) * 2.0;
      upV1[row + x] = sampleBilinear(fL2.v, p0L2.w, p0L2.h, x * 0.5, y * 0.5) * 2.0;
    }
  }

  // Level 1 (180x320) 精化 -> 返回全分辨率像素位移 (×2)
  const fL1 = runLevel(p0L1.data, p1L1.data, p0L1.w, p0L1.h, upU1, upV1, 3, 2, 3.0);
  for (let i = 0; i < fL1.u.length; i++) {
    fL1.u[i] *= 2.0;
    fL1.v[i] *= 2.0;
  }
  return { u: fL1.u, v: fL1.v, fw: p0L1.w, fh: p0L1.h };
}

/**
 * 基于重要性权重加权抽样像素索引（确定性 RNG）
 */
function buildWeightedSampler(imp, w, h) {
  const n = w * h;
  const cdf = new Float64Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += imp[i];
    cdf[i] = sum;
  }
  return { cdf, total: sum };
}

function sampleFromCdf(cdf, total, u01) {
  const target = u01 * total;
  let lo = 0;
  let hi = cdf.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (cdf[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * 提取视频为持久化光流平流星尘二进制文件 (.bin, SDMC v1)
 */
function extractVideoMotionBin(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[MOTION] Decoding ${spec.srcFile} (${spec.startSec}s + ${spec.durationSec}s @ ${spec.fps}fps)...`);

  const decoded = decodeMediaToRgba(inputPath, {
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    startSec: spec.startSec,
    durationSec: spec.durationSec,
  });

  const { buf, frameCount, width: w, height: h, frameBytes } = decoded;
  const P = spec.particleCount;
  const rng = createRng(spec.seed);

  console.log(`[MOTION] Analyzing ${frameCount} frames (${w}x${h}) -> Dark-Void Rim Stardust...`);
  const frames = new Array(frameCount);
  let gMinX = w;
  let gMaxX = 0;
  let gMinY = h;
  let gMaxY = 0;

  for (let f = 0; f < frameCount; f++) {
    const eyeCfg = typeof spec.getEyeConfig === 'function' ? spec.getEyeConfig(f / spec.fps) : spec.eyeConfig;
    const info = analyzeDarkStardustFrame(buf, f * frameBytes, w, h, eyeCfg);
    frames[f] = info;
    if (info.minX < gMinX) gMinX = info.minX;
    if (info.maxX > gMaxX) gMaxX = info.maxX;
    if (info.minY < gMinY) gMinY = info.minY;
    if (info.maxY > gMaxY) gMaxY = info.maxY;
  }

  // 统一角色坐标系：脚底对齐 y = +1.0，头顶对齐 y ≈ -0.92，水平居中 x = 0（方便 3D 走廊精准站立在地面上！）
  const refCenterX = (gMinX + gMaxX) * 0.5;
  const refBottomY = gMaxY;
  const refSpanH = Math.max(100, gMaxY - gMinY);
  const normScale = 1.90 / refSpanH; // 身高标准化到 [-0.90 .. +1.00]

  // 持久化粒子状态（跨帧保持 ID 连续！）
  const px = new Float32Array(P);
  const py = new Float32Array(P);
  const pr = new Float32Array(P);
  const pg = new Float32Array(P);
  const pb = new Float32Array(P);
  const pAlpha = new Float32Array(P); // 0..1 平滑生命周期
  const pAge = new Int16Array(P);     // >0 存活帧数，<0 正在淡出回收

  // 第 0 帧加权播种
  const s0 = buildWeightedSampler(frames[0].imp, w, h);
  for (let i = 0; i < P; i++) {
    const idx = sampleFromCdf(s0.cdf, s0.total, (i + rng()) / P);
    const x = idx % w;
    const y = (idx - x) / w;
    px[i] = x + (rng() - 0.5) * 0.85;
    py[i] = y + (rng() - 0.5) * 0.85;
    pr[i] = frames[0].colR[idx];
    pg[i] = frames[0].colG[idx];
    pb[i] = frames[0].colB[idx];
    pAlpha[i] = clamp(0.45 + Math.min(1, frames[0].imp[idx] * 0.42) * 0.55, 0.35, 1.0);
    pAge[i] = 10;
  }

  // 准备紧凑二进制输出缓冲 (32B header + frameCount * P * 8B)
  const headerSize = 32;
  const strideBytes = P * 8;
  const outBuf = Buffer.allocUnsafe(headerSize + frameCount * strideBytes);
  outBuf.write('SDMC', 0, 4, 'ascii');
  outBuf.writeUInt16LE(1, 4);          // version
  outBuf.writeUInt16LE(spec.fps, 6);   // fps
  outBuf.writeUInt16LE(frameCount, 8); // frameCount
  outBuf.writeUInt16LE(P, 10);         // particleCount
  outBuf.writeFloatLE(w / h, 12);      // aspect
  outBuf.writeFloatLE((gMinX - refCenterX) * normScale, 16);
  outBuf.writeFloatLE((gMaxX - refCenterX) * normScale, 20);
  outBuf.writeFloatLE((gMinY - refBottomY) * normScale + 1.0, 24);
  outBuf.writeFloatLE(1.0, 28);

  const writeFrameToBin = (f) => {
    const base = headerSize + f * strideBytes;
    for (let i = 0; i < P; i++) {
      const o = base + i * 8;
      const nx = (px[i] - refCenterX) * normScale;
      const ny = (py[i] - refBottomY) * normScale + 1.0;
      const qx = clamp(Math.round(nx * 16000), -32767, 32767);
      const qy = clamp(Math.round(ny * 16000), -32767, 32767);
      outBuf.writeInt16LE(qx, o);
      outBuf.writeInt16LE(qy, o + 2);
      outBuf[o + 4] = clamp(Math.round(pr[i]), 0, 255);
      outBuf[o + 5] = clamp(Math.round(pg[i]), 0, 255);
      outBuf[o + 6] = clamp(Math.round(pb[i]), 0, 255);
      outBuf[o + 7] = clamp(Math.round(pAlpha[i] * 255), 0, 255);
    }
  };

  writeFrameToBin(0);

  // 空间密度网格 (36x64) 用于检测拥挤与新露出区域补点
  const gridW = 36;
  const gridH = 64;
  const gridN = gridW * gridH;
  const cellTarget = new Float32Array(gridN);
  const cellActual = new Int32Array(gridN);
  const cellImpBestIdx = new Int32Array(gridN);
  const cellImpSum = new Float32Array(gridN);

  let totalRecycled = 0;

  for (let f = 0; f < frameCount - 1; f++) {
    const cur = frames[f];
    const nxt = frames[f + 1];

    // 1) 计算 3 层金字塔稠密光流 (cur -> nxt)
    const flow = computePyramidalOpticalFlow(cur.gray, nxt.gray, cur.fg, w, h);

    // 2) 计算 nxt 的网格目标密度
    cellImpSum.fill(0);
    cellActual.fill(0);
    cellImpBestIdx.fill(-1);
    let totalImpNxt = 0;
    for (let y = 0; y < h; y++) {
      const gy = Math.min(gridH - 1, Math.floor((y / h) * gridH));
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        const v = nxt.imp[idx];
        if (v <= 0) continue;
        const gx = Math.min(gridW - 1, Math.floor((x / w) * gridW));
        const ci = gy * gridW + gx;
        cellImpSum[ci] += v;
        totalImpNxt += v;
        if (cellImpBestIdx[ci] === -1 || v > nxt.imp[cellImpBestIdx[ci]]) {
          cellImpBestIdx[ci] = idx;
        }
      }
    }
    const invTotal = totalImpNxt > 0 ? P / totalImpNxt : 0;
    for (let c = 0; c < gridN; c++) {
      cellTarget[c] = cellImpSum[c] * invTotal;
    }

    const deadSlots = [];

    // 3) 粒子光流平流 + 局部 3x3 边缘柔吸 + 越界/拥挤回收
    for (let i = 0; i < P; i++) {
      const fx = px[i] * 0.5;
      const fy = py[i] * 0.5;
      const du = sampleBilinear(flow.u, flow.fw, flow.fh, fx, fy);
      const dv = sampleBilinear(flow.v, flow.fw, flow.fh, fx, fy);

      let nx = px[i] + du;
      let ny = py[i] + dv;

      const ix = clamp(Math.round(nx), 1, w - 2);
      const iy = clamp(Math.round(ny), 1, h - 2);
      const nIdx = iy * w + ix;

      // 局部 3x3 寻找更强边缘点做轻微吸附（防止 90 帧长程积分漂移！）
      let bestIdx = nIdx;
      let bestImp = nxt.imp[nIdx];
      for (let oy = -2; oy <= 2; oy++) {
        const yy = iy + oy;
        if (yy < 1 || yy >= h - 1) continue;
        const rOff = yy * w;
        for (let ox = -2; ox <= 2; ox++) {
          const xx = ix + ox;
          if (xx < 1 || xx >= w - 1) continue;
          const cand = rOff + xx;
          if (nxt.imp[cand] > bestImp * 1.18) {
            bestImp = nxt.imp[cand];
            bestIdx = cand;
          }
        }
      }

      if (bestImp > 0.04) {
        const bx = bestIdx % w;
        const by = (bestIdx - bx) / w;
        // 仅拉回 22%，保留丝滑物理光流连续性
        nx = lerp(nx, bx + (rng() - 0.5) * 0.65, 0.22);
        ny = lerp(ny, by + (rng() - 0.5) * 0.65, 0.22);
      }

      px[i] = clamp(nx, 1, w - 2);
      py[i] = clamp(ny, 1, h - 2);

      const cx = Math.min(gridW - 1, Math.floor((px[i] / w) * gridW));
      const cy = Math.min(gridH - 1, Math.floor((py[i] / h) * gridH));
      const ci = cy * gridW + cx;
      const curIdx = Math.round(py[i]) * w + Math.round(px[i]);

      const inFg = nxt.fg[curIdx] === 1 && nxt.imp[curIdx] > 0.015;
      const overCrowded = cellActual[ci] > cellTarget[ci] * 1.65 + 4;

      if (!inFg || overCrowded) {
        // 温柔淡出，绝不突兀消失
        pAlpha[i] = Math.max(0, pAlpha[i] - 0.34);
        if (pAlpha[i] <= 0.04) {
          pAlpha[i] = 0;
          deadSlots.push(i);
        }
      } else {
        cellActual[ci]++;
        const targetA = clamp(0.45 + Math.min(1, nxt.imp[curIdx] * 0.42) * 0.55, 0.35, 1.0);
        pAlpha[i] = lerp(pAlpha[i], targetA, 0.35);
        // 平滑颜色过渡，彻底消除单帧闪烁！
        pr[i] = lerp(pr[i], nxt.colR[curIdx], 0.30);
        pg[i] = lerp(pg[i], nxt.colG[curIdx], 0.30);
        pb[i] = lerp(pb[i], nxt.colB[curIdx], 0.30);
        pAge[i]++;
      }
    }

    // 4) 对新露出区域（如回头露出正脸、蹲下伸出手臂）从回收池确定性补点，平滑淡入
    if (deadSlots.length > 0) {
      totalRecycled += deadSlots.length;
      const deficitWeight = new Float32Array(gridN);
      let deficitSum = 0;
      for (let c = 0; c < gridN; c++) {
        const def = Math.max(0, cellTarget[c] - cellActual[c]);
        deficitWeight[c] = def;
        deficitSum += def;
      }

      const fallbackSampler = deficitSum < 1 ? buildWeightedSampler(nxt.imp, w, h) : null;
      const defCdf = new Float64Array(gridN);
      let acc = 0;
      for (let c = 0; c < gridN; c++) {
        acc += deficitWeight[c];
        defCdf[c] = acc;
      }

      for (let d = 0; d < deadSlots.length; d++) {
        const slot = deadSlots[d];
        let spawnIdx = -1;
        if (deficitSum >= 1) {
          const ci = sampleFromCdf(defCdf, deficitSum, rng());
          const cgx = ci % gridW;
          const cgy = (ci - cgx) / gridW;
          const x0 = Math.floor((cgx / gridW) * w);
          const x1 = Math.min(w - 1, Math.floor(((cgx + 1) / gridW) * w));
          const y0 = Math.floor((cgy / gridH) * h);
          const y1 = Math.min(h - 1, Math.floor(((cgy + 1) / gridH) * h));
          // 在亏空网格内挑权重最高的随机候选像素
          let bestS = -1;
          let bestIdx = cellImpBestIdx[ci];
          for (let tries = 0; tries < 6; tries++) {
            const rx = x0 + Math.floor(rng() * Math.max(1, x1 - x0));
            const ry = y0 + Math.floor(rng() * Math.max(1, y1 - y0));
            const cand = ry * w + rx;
            const sc = nxt.imp[cand] * (0.4 + rng() * 0.6);
            if (sc > bestS) {
              bestS = sc;
              bestIdx = cand;
            }
          }
          spawnIdx = bestIdx;
        } else if (fallbackSampler) {
          spawnIdx = sampleFromCdf(fallbackSampler.cdf, fallbackSampler.total, rng());
        }

        if (spawnIdx >= 0) {
          const sx = spawnIdx % w;
          const sy = (spawnIdx - sx) / w;
          px[slot] = sx + (rng() - 0.5) * 0.8;
          py[slot] = sy + (rng() - 0.5) * 0.8;
          pr[slot] = nxt.colR[spawnIdx];
          pg[slot] = nxt.colG[spawnIdx];
          pb[slot] = nxt.colB[spawnIdx];
          pAlpha[slot] = 0.28; // 平滑淡入起手
          pAge[slot] = 1;
        }
      }
    }

    writeFrameToBin(f + 1);
    if ((f + 1) % 25 === 0 || f === frameCount - 2) {
      const avgChurn = ((totalRecycled / ((f + 1) * P)) * 100).toFixed(1);
      console.log(`  frame ${f + 1}/${frameCount - 1} | avg per-frame churn: ${avgChurn}%`);
    }
  }

  fs.writeFileSync(outPath, outBuf);
  const mb = (outBuf.length / (1024 * 1024)).toFixed(2);
  console.log(`[OK] Wrote ${spec.outFile}: ${frameCount} frames x ${P} pts (${mb} MB)`);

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
 * 提取单张白底参考图 (scene1_point_upleft.png) 为与 stardust_chair 同规格的 24,000 点暗芯星尘点云 JSON
 */
function extractPointImageCloud(spec) {
  const inputPath = path.join(CONCEPTS_DIR, spec.srcFile);
  const outPath = path.join(OUTPUT_DIR, spec.outFile);
  console.log(`\n[IMAGE] Decoding ${spec.srcFile} (${spec.width}x${spec.height}) -> 24,000 Dark-Void Stardust...`);

  const decoded = decodeMediaToRgba(inputPath, { width: spec.width, height: spec.height });
  const { buf, width: w, height: h } = decoded;
  const info = analyzeDarkStardustFrame(buf, 0, w, h, spec.eyeConfig);
  const rng = createRng(spec.seed);

  const refCenterX = (info.minX + info.maxX) * 0.5;
  const refBottomY = info.maxY;
  const refSpanH = Math.max(100, info.maxY - info.minY);
  const normScale = 1.90 / refSpanH;

  const sampler = buildWeightedSampler(info.imp, w, h);
  const count = spec.count;
  const rawPts = [];

  for (let i = 0; i < count; i++) {
    const idx = sampleFromCdf(sampler.cdf, sampler.total, (i + rng()) / count);
    const x = idx % w;
    const y = (idx - x) / w;
    const nx = ((x + (rng() - 0.5) * 0.85) - refCenterX) * normScale;
    const ny = ((y + (rng() - 0.5) * 0.85) - refBottomY) * normScale + 1.0;
    const pw = clamp(0.32 + Math.min(1, info.imp[idx] * 0.42) * 0.68, 0.25, 1.0);
    const r = info.colR[idx];
    const g = info.colG[idx];
    const b = info.colB[idx];

    // 区分眼部点与主体点，保持与 stardustMorph.js 兼容
    const nxB = (x - info.minX) / Math.max(1, info.maxX - info.minX);
    const nyB = (y - info.minY) / Math.max(1, info.maxY - info.minY);
    const dL = Math.hypot((nxB - spec.eyeConfig.lx) / spec.eyeConfig.rx, (nyB - spec.eyeConfig.ly) / spec.eyeConfig.ry);
    const dR = Math.hypot((nxB - spec.eyeConfig.rxPos) / spec.eyeConfig.rx, (nyB - spec.eyeConfig.ryPos) / spec.eyeConfig.ry);
    const tag = dL < 1.0 ? 1 : dR < 1.0 ? 2 : 0;

    const hx = clamp(Math.floor(((nx + 1.2) / 2.4) * 255), 0, 255);
    const hy = clamp(Math.floor(((ny + 1.2) / 2.4) * 255), 0, 255);
    rawPts.push({
      pt: [
        Math.round(nx * 10000) / 10000,
        Math.round(ny * 10000) / 10000,
        Math.round(pw * 1000) / 1000,
        r,
        g,
        b,
        0,
        tag,
      ],
      tag,
      hIdx: hilbertIndex(256, hx, hy),
    });
  }

  // 按空间 Hilbert 曲线排序，保证相邻索引对应相邻发丝与轮廓！
  rawPts.sort((a, b) => a.hIdx - b.hIdx);

  const payload = {
    type: 'point_cloud',
    poseHint: 'point_upleft',
    source: spec.srcFile,
    count: rawPts.length,
    features: {
      leftEye: {
        x: Math.round(((info.minX + spec.eyeConfig.lx * (info.maxX - info.minX)) - refCenterX) * normScale * 1000) / 1000,
        y: Math.round((((info.minY + spec.eyeConfig.ly * (info.maxY - info.minY)) - refBottomY) * normScale + 1.0) * 1000) / 1000,
      },
      rightEye: {
        x: Math.round(((info.minX + spec.eyeConfig.rxPos * (info.maxX - info.minX)) - refCenterX) * normScale * 1000) / 1000,
        y: Math.round((((info.minY + spec.eyeConfig.ryPos * (info.maxY - info.minY)) - refBottomY) * normScale + 1.0) * 1000) / 1000,
      },
      fingerTip: {
        x: Math.round(((info.minX + 0.03 * (info.maxX - info.minX)) - refCenterX) * normScale * 1000) / 1000,
        y: Math.round((((info.minY + 0.03 * (info.maxY - info.minY)) - refBottomY) * normScale + 1.0) * 1000) / 1000,
      },
    },
    points: rawPts.map((o) => o.pt),
  };

  fs.writeFileSync(outPath, JSON.stringify(payload));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(0);
  console.log(`[OK] Wrote ${spec.outFile}: ${rawPts.length} pts (${kb} KB)`);

  return {
    key: spec.key,
    type: 'point_cloud',
    url: `/src/assets/extracted/${spec.outFile}`,
    count: rawPts.length,
    source: spec.srcFile,
  };
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const walkMeta = extractVideoMotionBin({
    key: 'scene1_walk_motion',
    srcFile: 'scene1_walk_lookback.mp4',
    outFile: 'scene1_walk_motion.bin',
    width: 448,
    height: 796,
    fps: 12,
    startSec: 0.0,
    durationSec: 6.2, // 0..6.2s: 迈步前行 -> 4.0s 回眸 -> 5.0s 微笑 -> 5.8s 转回
    particleCount: 17000,
    seed: 20261001,
    getEyeConfig: (clipT) => {
      if (clipT >= 3.65 && clipT <= 4.78) {
        return { lx: 0.56, ly: 0.168, rxPos: 0.665, ryPos: 0.172, rx: 0.036, ry: 0.020 };
      }
      return null;
    },
  });

  const squatMeta = extractVideoMotionBin({
    key: 'scene1_squat_motion',
    srcFile: 'scene1_squat_pickup.mp4',
    outFile: 'scene1_squat_motion.bin',
    width: 448,
    height: 796,
    fps: 12,
    startSec: 1.5,
    durationSec: 7.0, // 1.5..8.5s: 站立轻倾 -> 优雅蹲下 -> 伸右手拾取落星
    particleCount: 17000,
    seed: 20261003,
    getEyeConfig: (clipT) => {
      const squatP = clamp((clipT - 1.5) / 2.2, 0, 1);
      return {
        lx: lerp(0.39, 0.255, squatP),
        ly: lerp(0.155, 0.235, squatP),
        rxPos: lerp(0.495, 0.345, squatP),
        ryPos: lerp(0.158, 0.242, squatP),
        rx: 0.036,
        ry: 0.022,
      };
    },
  });

  const pointMeta = extractPointImageCloud({
    key: 'scene1_point_cloud',
    srcFile: 'scene1_point_upleft.png',
    outFile: 'scene1_point_cloud.json',
    width: 576,
    height: 1024,
    count: 22000,
    seed: 20261002,
    // 实测精准瞳孔坐标 (leftEye 0.505,0.202 | rightEye 0.583,0.205)
    eyeConfig: {
      lx: 0.505,
      ly: 0.202,
      rxPos: 0.583,
      ryPos: 0.205,
      rx: 0.028,
      ry: 0.018,
    },
  });

  // 合并写入 manifest.json（绝不破坏已有资产条目）
  const manifestPath = path.join(OUTPUT_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: 1, assets: {} };
  manifest.assets = manifest.assets || {};
  manifest.assets[walkMeta.key] = walkMeta;
  manifest.assets[squatMeta.key] = squatMeta;
  manifest.assets[pointMeta.key] = pointMeta;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('\n[MANIFEST] Updated src/assets/extracted/manifest.json with Scene 1 motion assets!');
}

main();
