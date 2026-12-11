/**
 * 确定性光学点云全息渲染器（专用于渲染社区共识版 Gemini 娘头像与全身提取点云）
 * 严格零每帧内存分配：首次编译缓存 TypedArray + 量化调色盘，稳跑 60FPS / 4K
 */

import { PALETTE } from '../../engine/theme.js';
import { clamp, hash1D, project3D, rotate3D, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { quantizeRgbToHex } from '../../engine/assets.js';

const MODEL_CACHE = new WeakMap();

function compileCloudModel(asset, scaleXY) {
  let byScale = MODEL_CACHE.get(asset);
  if (!byScale) {
    byScale = new Map();
    MODEL_CACHE.set(asset, byScale);
  }
  if (byScale.has(scaleXY)) return byScale.get(scaleXY);

  const srcPts = asset.points;
  const count = srcPts.length;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const w = new Float32Array(count);
  const ny = new Float32Array(count);
  const tag = new Uint8Array(count);
  const hex = new Array(count);

  let eyeLMx = 0;
  let eyeLMy = 0;
  let eyeLCnt = 0;
  let eyeRMx = 0;
  let eyeRMy = 0;
  let eyeRCnt = 0;
  let starX = 0;
  let starY = 0;
  let starCnt = 0;

  for (let i = 0; i < count; i++) {
    const p = srcPts[i];
    const nx = p[0];
    const py = p[1];
    const pw = p[2];
    const pr = p[3];
    const pg = p[4];
    const pb = p[5];
    const ptag = p[7];

    const sx = nx * scaleXY;
    const sy = py * scaleXY;
    // 赋予柔和光学立体弧度：面心与星徽略靠前，发梢与裙摆向后舒展
    const radial = Math.min(1.2, Math.hypot(nx, py));
    const domeZ = (radial * radial - 0.35) * 28 + (ptag === 1 || ptag === 2 ? -18 : ptag === 3 ? -22 : 0);
    const microZ = (hash1D(i, 617) - 0.5) * 10;

    x[i] = sx;
    y[i] = sy;
    z[i] = domeZ + microZ;
    w[i] = pw;
    ny[i] = py;
    tag[i] = ptag;
    hex[i] = ptag === 1 ? PALETTE.eyeMagenta : ptag === 2 ? PALETTE.eyeGold : quantizeRgbToHex(pr, pg, pb, 32);

    if (ptag === 1 && Math.abs(nx) < 0.32 && py > -0.82 && py < 0.25) {
      eyeLMx += sx;
      eyeLMy += sy;
      eyeLCnt++;
    } else if (ptag === 2 && Math.abs(nx) < 0.32 && py > -0.82 && py < 0.25) {
      eyeRMx += sx;
      eyeRMy += sy;
      eyeRCnt++;
    } else if (ptag === 3 && nx > 0.1 && py < 0.0) {
      starX += sx;
      starY += sy;
      starCnt++;
    }
  }

  const compiled = {
    count,
    x,
    y,
    z,
    w,
    ny,
    tag,
    hex,
    leftEye: eyeLCnt > 0 ? { x: eyeLMx / eyeLCnt, y: eyeLMy / eyeLCnt, z: -20 } : null,
    rightEye: eyeRCnt > 0 ? { x: eyeRMx / eyeRCnt, y: eyeRMy / eyeRCnt, z: -20 } : null,
    starPin: starCnt > 0 ? { x: starX / starCnt, y: starY / starCnt, z: -24 } : null,
  };
  byScale.set(scaleXY, compiled);
  return compiled;
}

/**
 * 渲染提取自原画的 Gemini 娘星尘点云（支持 3D 微倾、星尘凝聚、晨光消融、局部底部柔雾淡出）
 */
export function drawExtractedCloudHologram(ctx, asset, opts) {
  if (!asset || !asset.points || asset.points.length === 0) return;
  const {
    cx,
    cy,
    t,
    beat,
    scaleXY = 320,
    alpha = 1.0,
    scatter = 0,
    dissolve = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    camZ = 760,
    bottomFadeStart = 0.78,
    warmTint = 0,
    stride = 1,
    sparkAnchors = true,
  } = opts;

  if (alpha <= 0.01) return;
  const model = compileCloudModel(asset, scaleXY);
  const { count, x, y, z, w, ny, tag, hex } = model;

  const breath = 1.0 + Math.sin(t * 1.8) * 0.008 + (beat?.pulse || 0) * 0.012;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < count; i += stride) {
    let px = x[i] * breath;
    let py = y[i] * breath;
    let pz = z[i] * breath;
    const ptag = tag[i];
    const pw = w[i];

    if (scatter > 0.005) {
      const ang = (i / count) * TAU * 9 + t * 0.5;
      const dist = scatter * (40 + hash1D(i, 821) * 260);
      px += Math.cos(ang) * dist;
      py += Math.sin(ang) * dist * 0.72;
      pz += (hash1D(i, 823) - 0.5) * dist;
    }

    if (dissolve > 0.005) {
      const lift = dissolve * dissolve * (55 + hash1D(i, 827) * 140);
      px += (hash1D(i, 829) - 0.5) * lift * 1.15;
      py -= lift * 0.85;
    }

    const rot = rotate3D(px, py, pz, rx, ry, rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 940, camZ);

    const bFade = bottomFadeStart < 1.0 ? 1 - smoothstep(bottomFadeStart, 1.0, ny[i]) * 0.85 : 1.0;
    const depthFade = clamp(1.3 - proj.depth / 1280, 0.2, 0.98);
    const shimmer = ptag > 0 ? 0.88 + 0.12 * Math.sin(t * 5.0 + i * 0.37) : 1.0;

    const isFullbody = asset.profile === 'gemini_fullbody';
    const baseRad =
      ptag === 1 || ptag === 2
        ? (isFullbody ? 1.65 : 1.85) + pw * 1.1
        : ptag === 3
          ? 1.9 + pw * 1.1
          : (isFullbody ? 1.15 : 1.45) + pw * (isFullbody ? 0.9 : 1.15);
    const rad = clamp(baseRad * proj.scale, 0.9, 4.1);
    const ptAlpha = (ptag > 0 ? 0.68 + pw * 0.32 : (isFullbody ? 0.48 : 0.42) + pw * 0.50) * depthFade * bFade * shimmer * alpha;

    const col = warmTint > 0.25 && i % 5 === 0 && ptag === 0 ? PALETTE.warmDawnGold : hex[i];
    stampGlow(ctx, proj.x, proj.y, rad, col, ptAlpha, false);
  }

  // 关键视觉记忆点微星芒锚定（洋红/金异色瞳微光 + 左丸子头标志性四角星发饰）
  if (sparkAnchors && scatter < 0.35) {
    const anchorAlpha = alpha * (1 - scatter * 2.5) * (1 - dissolve);
    if (anchorAlpha > 0.02) {
      const projAnchor = (a) => {
        const rot = rotate3D(a.x * breath, a.y * breath, a.z * breath, rx, ry, rz);
        return project3D(rot.x, rot.y, rot.z, cx, cy, 940, camZ);
      };
      if (model.leftEye) {
        const p = projAnchor(model.leftEye);
        stampGlow(ctx, p.x, p.y, 44 * p.scale, PALETTE.eyeMagenta, 0.22 * anchorAlpha, true);
        drawStarSpark(ctx, p.x, p.y, 11 + (beat?.pulse || 0) * 4, PALETTE.silverWhite, 0.72 * anchorAlpha, 0);
      }
      if (model.rightEye) {
        const p = projAnchor(model.rightEye);
        stampGlow(ctx, p.x, p.y, 44 * p.scale, PALETTE.eyeGold, 0.22 * anchorAlpha, true);
        drawStarSpark(ctx, p.x, p.y, 11 + (beat?.pulse || 0) * 4, PALETTE.silverWhite, 0.72 * anchorAlpha, 0);
      }
      if (model.starPin) {
        const p = projAnchor(model.starPin);
        drawStarSpark(ctx, p.x, p.y, 24 + (beat?.pulse || 0) * 8, PALETTE.warmDawnGold, 0.85 * anchorAlpha, t * 0.2);
      }
    }
  }

  ctx.restore();
}
