/**
 * 母题 4：5,000 粒子 Hilbert 空间曲线排序流体引擎（Curl Noise 旋涡 + 预烘焙精灵加法混合）
 * 对应：
 *   - Act III (`0x02 // SENSORY_OVERDRIVE`, 51.0s – 78.0s)：AC->DC 菱形桥式整流 + 散景眩晕 + 3D 洛伦兹吸引子星海
 *   - Act IV  (`0x03 // HAPTIC_METABOLISM`, 78.0s – 103.0s)：反应扩散有机分子环 + 26.5Hz 呼噜克拉尼驻波 + 5000 粒子异色双瞳特写
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  createRng,
  curl2D,
  easeInOutCubic,
  easeOutCubic,
  hash1D,
  hilbertIndex,
  lerp,
  project3D,
  rotate3D,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { getExtractedAssets, quantizeRgbToHex } from '../../engine/assets.js';
import { drawParallelRlLocomotionGrid } from './rlLocomotionSim.js';
import { drawInvertedImpactPlate } from '../kit/printPlate.js';

const PARTICLE_COUNT = 5000;
let FLUID_TARGETS = null;
let CACHED_EYES_ASSET = null;
let CACHED_FISH_ASSET = null;

// 颜色类型编码：0=silverWhite, 1=phosphorCyan, 2=starBlue, 3=auroraViolet, 4=eyeMagenta, 5=eyeGold
const COLOR_LUT = [
  PALETTE.silverWhite,
  PALETTE.phosphorCyan,
  PALETTE.starBlue,
  PALETTE.auroraViolet,
  PALETTE.eyeMagenta,
  PALETTE.eyeGold,
];

/**
 * 将点集按 2D Hilbert 空间填充曲线排序并打包为紧凑 TypedArray（防止粒子变形穿模乱飞）
 */
function packHilbertTarget(pts) {
  const indexed = pts.map((p, idx) => {
    const nx = clamp((p.x + 620) / 1240, 0, 1);
    const ny = clamp((p.y + 420) / 840, 0, 1);
    return { p, h: hilbertIndex(nx, ny, 10), idx };
  });
  indexed.sort((a, b) => a.h - b.h || a.idx - b.idx);

  const x = new Float32Array(PARTICLE_COUNT);
  const y = new Float32Array(PARTICLE_COUNT);
  const z = new Float32Array(PARTICLE_COUNT);
  const c = new Uint8Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const item = indexed[i].p;
    x[i] = item.x;
    y[i] = item.y;
    z[i] = item.z;
    c[i] = item.c;
  }
  return { x, y, z, c, isExtracted: false };
}

/**
 * 将提取的 gemini_eyes_cloud.json 封装为 5,000 粒子 Hilbert 排序目标（保留原画真彩渐变与锚点）
 */
function buildExtractedEyesTarget(asset) {
  const srcPts = asset.points;
  const srcLen = srcPts.length;
  const x = new Float32Array(PARTICLE_COUNT);
  const y = new Float32Array(PARTICLE_COUNT);
  const z = new Float32Array(PARTICLE_COUNT);
  const w = new Float32Array(PARTICLE_COUNT);
  const c = new Uint8Array(PARTICLE_COUNT);
  const tag = new Uint8Array(PARTICLE_COUNT);
  const hex = new Array(PARTICLE_COUNT);

  const scaleXY = 475;
  const offsetY = -12;
  const features = asset.features || {};
  const leftIris = features.leftIris || { x: -0.54, y: 0.1 };
  const rightIris = features.rightIris || { x: 0.54, y: 0.12 };

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // 若源点数不等于 PARTICLE_COUNT，按 Hilbert 序均匀映射，保持空间连续性
    const srcIdx = srcLen === PARTICLE_COUNT ? i : Math.min(srcLen - 1, Math.floor((i / PARTICLE_COUNT) * srcLen));
    const p = srcPts[srcIdx];
    const nx = p[0];
    const ny = p[1];
    const pw = p[2];
    const pr = p[3];
    const pg = p[4];
    const pb = p[5];
    const pc = p[6];
    const ptag = p[7];

    x[i] = nx * scaleXY;
    y[i] = ny * scaleXY + offsetY;

    // 赋予细腻光学景深：星芒捕光靠前、虹膜微凸穹顶、睫毛与眉弓轻盈悬浮
    if (ptag === 3) {
      z[i] = -24;
    } else if (ptag === 1 || ptag === 2) {
      const ref = ptag === 1 ? leftIris : rightIris;
      const dist = Math.hypot(nx - ref.x, ny - ref.y);
      z[i] = -6 - clamp(1 - dist * 3.6, 0, 1) * 14 + (hash1D(i, 409) - 0.5) * 4;
    } else {
      z[i] = -14 + (hash1D(i, 419) - 0.5) * 14;
    }

    w[i] = pw;
    c[i] = pc;
    tag[i] = ptag;
    hex[i] = ptag === 3 ? PALETTE.silverWhite : quantizeRgbToHex(pr, pg, pb, 32);
  }

  const mapAnchor = (a) => (a ? { x: a.x * scaleXY, y: a.y * scaleXY + offsetY, z: -20 } : null);

  return {
    x,
    y,
    z,
    w,
    c,
    tag,
    hex,
    isExtracted: true,
    anchors: {
      leftIris: mapAnchor(features.leftIris),
      rightIris: mapAnchor(features.rightIris),
      leftCatchlight: mapAnchor(features.leftCatchlight),
      rightCatchlight: mapAnchor(features.rightCatchlight),
    },
  };
}

/**
 * 一次性确定性预生成全部 5,000 粒子 Hilbert 排序目标形态（自动融合已提取的数学资产）
 */
function getFluidTargets(assets = null) {
  const resolved = assets || getExtractedAssets();
  const eyesAsset = resolved?.gemini_eyes || null;
  const fishAsset = resolved?.dried_fish || null;

  if (FLUID_TARGETS && CACHED_EYES_ASSET === eyesAsset && CACHED_FISH_ASSET === fishAsset) {
    return FLUID_TARGETS;
  }

  const rng = createRng(20260409);

  // 1. 硅晶球 + 赤道星轨环（Act III 甩镜接入形态）
  const spherePts = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    if (i < 3900) {
      const yy = 1 - (i / 3899) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - yy * yy));
      const theta = goldenAngle * i;
      const R = 250 + (rng() - 0.5) * 18;
      spherePts.push({
        x: Math.cos(theta) * rad * R,
        y: yy * R,
        z: Math.sin(theta) * rad * R,
        c: i % 19 === 0 ? 5 : i % 17 === 0 ? 4 : i % 3 === 0 ? 1 : 2,
      });
    } else {
      const u = (i - 3900) / (PARTICLE_COUNT - 3900);
      const a = u * TAU * 3;
      const R = 330 + (rng() - 0.5) * 75;
      spherePts.push({
        x: Math.cos(a) * R,
        y: (rng() - 0.5) * 26,
        z: Math.sin(a) * R,
        c: i % 2 === 0 ? 3 : 1,
      });
    }
  }

  // 2. 真实 4 阶 Runge-Kutta (RK4) 积分 3D 洛伦兹混沌吸引子（Act III "strange simulation"）
  const lorenzPts = [];
  let lx = 0.1;
  let ly = 0.0;
  let lz = 0.0;
  const sigma = 10;
  const rho = 28;
  const beta = 8 / 3;
  const dt = 0.0065;
  const lorenzDeriv = (x, y, z) => ({
    dx: sigma * (y - x),
    dy: x * (rho - z) - y,
    dz: x * y - beta * z,
  });
  const stepLorenzRK4 = (x, y, z, h) => {
    const k1 = lorenzDeriv(x, y, z);
    const k2 = lorenzDeriv(x + 0.5 * h * k1.dx, y + 0.5 * h * k1.dy, z + 0.5 * h * k1.dz);
    const k3 = lorenzDeriv(x + 0.5 * h * k2.dx, y + 0.5 * h * k2.dy, z + 0.5 * h * k2.dz);
    const k4 = lorenzDeriv(x + h * k3.dx, y + h * k3.dy, z + h * k3.dz);
    return {
      x: x + (h / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx),
      y: y + (h / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy),
      z: z + (h / 6) * (k1.dz + 2 * k2.dz + 2 * k3.dz + k4.dz),
    };
  };
  // 跳过瞬态预热
  for (let w = 0; w < 600; w++) {
    const nxt = stepLorenzRK4(lx, ly, lz, dt);
    lx = nxt.x;
    ly = nxt.y;
    lz = nxt.z;
  }
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const nxt = stepLorenzRK4(lx, ly, lz, dt);
    lx = nxt.x;
    ly = nxt.y;
    lz = nxt.z;
    const spread = 16.5;
    lorenzPts.push({
      x: lx * spread + (rng() - 0.5) * 10,
      y: (lz - 25) * spread * 0.92 + (rng() - 0.5) * 10,
      z: ly * spread + (rng() - 0.5) * 10,
      c: lx < 0 ? (i % 9 === 0 ? 4 : 2) : (i % 9 === 0 ? 5 : 3),
    });
  }

  // 3. 26.5Hz 呼噜声学共鸣腔克拉尼驻波图形 + 中心极简小鱼干交点阵（Act IV "tabby cat / purr"）
  const chladniPts = [];
  const nMode = 3;
  const mMode = 5;
  let attempts = 0;
  while (chladniPts.length < 4400 && attempts < 140000) {
    attempts++;
    const rx = rng() * 2 - 1;
    const ry = rng() * 2 - 1;
    if (rx * rx + ry * ry > 1.02) continue;
    // 经典克拉尼圆盘驻波节点方程
    const val = Math.cos(nMode * Math.PI * rx) * Math.cos(mMode * Math.PI * ry) -
      Math.cos(mMode * Math.PI * rx) * Math.cos(nMode * Math.PI * ry);
    if (Math.abs(val) < 0.085) {
      const dist = Math.hypot(rx, ry);
      chladniPts.push({
        x: rx * 420,
        y: ry * 320,
        z: Math.sin(dist * 9) * 32,
        c: Math.abs(val) < 0.025 ? 5 : dist < 0.45 ? 4 : (chladniPts.length % 2 === 0 ? 2 : 3),
      });
    }
  }
  // 补齐剩余粒子排布在中心极简小鱼干交点星图（0x46495348 = FISH 浪漫彩蛋；若提取了 dried_fish_fourier.json 则自动采样）
  const chladniBaseCount = chladniPts.length;
  const fishSamples = fishAsset?.samples?.length ? fishAsset.samples : null;
  while (chladniPts.length < PARTICLE_COUNT) {
    const idx = chladniPts.length;
    const u = (idx - chladniBaseCount) / Math.max(1, PARTICLE_COUNT - chladniBaseCount);
    let fx;
    let fy;
    if (fishSamples) {
      const sPt = fishSamples[Math.floor(u * fishSamples.length) % fishSamples.length];
      fx = sPt[0] * 0.85;
      fy = sPt[1] * 0.85;
    } else {
      const tFish = u * TAU;
      // 参数小鱼干曲线（鱼身 + 分叉鱼尾）
      fx = Math.cos(tFish) * 95 - Math.sin(tFish * 2) * 28;
      fy = Math.sin(tFish) * 44 * (0.4 + 0.6 * Math.cos(tFish * 0.5));
    }
    chladniPts.push({
      x: fx + (rng() - 0.5) * 5,
      y: fy + (rng() - 0.5) * 5,
      z: (rng() - 0.5) * 18,
      c: 5,
    });
  }

  // 4. 5,000 粒子异色双瞳特写（优先使用提取自 assets/concepts/gemini_eyes.jpg 的真彩点云，缺省优雅回退程序化模型）
  let eyesTarget;
  if (eyesAsset && eyesAsset.points && eyesAsset.points.length > 0) {
    eyesTarget = buildExtractedEyesTarget(eyesAsset);
  } else {
    const eyesPts = [];
    const pushOneEye = (ex, mainCol, lidCol, count) => {
      for (let k = 0; k < count; k++) {
        const u = k / count;
        if (u < 0.62) {
          const rayIdx = Math.floor(rng() * 24);
          const a = (rayIdx / 24) * TAU + (rng() - 0.5) * 0.14;
          const r = 34 + Math.pow(rng(), 0.72) * 86;
          let px = Math.cos(a) * r;
          let py = Math.sin(a) * r;
          const slitVal = (px * px) / (16 * 16) + (py * py) / (66 * 66);
          if (slitVal < 1.0) {
            const push = 1.04 / Math.sqrt(Math.max(0.08, slitVal));
            px *= push;
            py *= push;
          }
          eyesPts.push({
            x: ex + px,
            y: py,
            z: (rng() - 0.5) * 24,
            c: slitVal < 1.38 ? 0 : mainCol,
          });
        } else {
          const p = (u - 0.62) / 0.38;
          const upper = p < 0.6;
          const tArc = upper ? p / 0.6 : (p - 0.6) / 0.4;
          const xSpan = lerp(-175, 175, tArc);
          const normX = xSpan / 175;
          const arch = Math.sqrt(Math.max(0, 1 - normX * normX));
          const wingLift = upper && Math.sign(ex) * normX > 0.45 ? Math.pow((Math.abs(normX) - 0.45) / 0.55, 1.5) * 32 : 0;
          const py = upper ? -arch * 108 - wingLift : arch * 82;
          eyesPts.push({
            x: ex + xSpan + (rng() - 0.5) * 7,
            y: py + (rng() - 0.5) * 7,
            z: (rng() - 0.5) * 30,
            c: upper ? lidCol : mainCol,
          });
        }
      }
    };
    pushOneEye(-248, 4, 3, 1700);
    pushOneEye(248, 5, 2, 1700);
    while (eyesPts.length < PARTICLE_COUNT) {
      const a = rng() * TAU;
      const rx = Math.cos(a) * (410 + rng() * 200);
      const ry = Math.sin(a) * (240 + rng() * 140);
      eyesPts.push({
        x: rx,
        y: ry,
        z: (rng() - 0.5) * 140,
        c: eyesPts.length % 2 === 0 ? 2 : 3,
      });
    }
    eyesTarget = packHilbertTarget(eyesPts);
  }

  CACHED_EYES_ASSET = eyesAsset;
  CACHED_FISH_ASSET = fishAsset;
  FLUID_TARGETS = {
    sphere: packHilbertTarget(spherePts),
    lorenz: packHilbertTarget(lorenzPts),
    chladni: packHilbertTarget(chladniPts),
    eyes: eyesTarget,
  };
  return FLUID_TARGETS;
}

/**
 * 绘制三道极细正交 IMU 陀螺校准环（3D 空间姿态标定）
 */
export function drawImuGyroRings(ctx, cx, cy, t, radius = 340, alpha = 0.25, tiltAmp = 1.0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const rings = [
    { rx: t * 0.35 * tiltAmp, ry: t * 0.22, col: PALETTE.phosphorCyan, r: radius },
    { rx: Math.PI * 0.5 + t * 0.28 * tiltAmp, ry: -t * 0.31, col: PALETTE.starBlue, r: radius * 0.92 },
    { rx: Math.PI * 0.25 - t * 0.24 * tiltAmp, ry: Math.PI * 0.5 + t * 0.19, col: PALETTE.auroraViolet, r: radius * 1.08 },
  ];

  const segs = 72;
  for (const ring of rings) {
    ctx.strokeStyle = rgba(ring.col, alpha);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const rot = rotate3D(Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0, ring.rx, ring.ry, 0);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, 950, 760);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 渲染 5,000 Hilbert 排序粒子在 targetA -> targetB 间的流体变形（含 Curl Noise 旋涡）
 */
function renderParticleMorph(ctx, w, h, t, beat, targetA, targetB, morphT, options = {}) {
  const cx = w * 0.5;
  const cy = h * 0.49;
  const rx = options.rx ?? 0;
  const ry = options.ry ?? 0;
  const rz = options.rz ?? 0;
  const swirlStrength = options.swirl ?? 135;
  const globalAlpha = options.alpha ?? 1.0;
  const purrHz = options.purrHz ?? 0;
  const hissSpike = options.hissSpike ?? 0;
  const scaleMul = options.scale ?? 1.0;
  const stride = options.stride ?? 1; // 1 = 全量 5000 粒子

  const eased = easeInOutCubic(clamp(morphT, 0, 1));
  const midSwirl = Math.sin(eased * Math.PI) * swirlStrength;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < PARTICLE_COUNT; i += stride) {
    let x = lerp(targetA.x[i], targetB.x[i], eased) * scaleMul;
    let y = lerp(targetA.y[i], targetB.y[i], eased) * scaleMul;
    let z = lerp(targetA.z[i], targetB.z[i], eased) * scaleMul;

    // 变形中段叠加无散度 Curl Noise 流体旋涡甩尾，卡拍前阻尼锁定
    if (midSwirl > 1.0) {
      const c = curl2D(x * 0.0045 + t * 0.35, y * 0.0045 - t * 0.28, 709);
      x += c.x * midSwirl;
      y += c.y * midSwirl;
      z += (c.x - c.y) * midSwirl * 0.45;
    }

    // 26.5Hz 呼噜谐振微幅驻波颤动（Act IV 特色物理反馈）
    if (purrHz > 0) {
      const wave = Math.sin(t * TAU * 4.4 + (x * 0.015) + (y * 0.015)) * purrHz;
      y += wave * (0.65 + 0.35 * beat.mid);
    }

    // 瞬时 >3.5N 摸头用力过载“哈气静电炸毛”微刺
    if (hissSpike > 0.02) {
      const ang = Math.atan2(y, x);
      const kick = hissSpike * (18 + hash1D(i, 991) * 52);
      x += Math.cos(ang) * kick;
      y += Math.sin(ang) * kick;
    }

    const rot = rotate3D(x, y, z, rx, ry, rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
    if (proj.x < -30 || proj.x > w + 30 || proj.y < -30 || proj.y > h + 30) continue;

    // 逐粒子确定性平滑色相过渡（兼容提取原画真彩与程序化调色盘）
    const useB = hash1D(i, 313) < eased;
    let hex;
    if (hissSpike > 0.35 && i % 3 === 0) {
      hex = PALETTE.alertRed;
    } else if (useB && targetB.isExtracted) {
      hex = targetB.hex[i];
    } else if (!useB && targetA.isExtracted) {
      hex = targetA.hex[i];
    } else {
      const colIdx = useB ? targetB.c[i] : targetA.c[i];
      hex = COLOR_LUT[colIdx];
    }

    const depthAlpha = clamp((1.35 - proj.depth / 1280) * 0.82, 0.14, 0.92);
    let rad;
    let ptAlpha;
    if (targetB.isExtracted && eased > 0.25) {
      const wt = targetB.w[i];
      const ptag = targetB.tag[i];
      const shimmer = 0.88 + 0.12 * Math.sin(t * 4.4 + i * 0.31);
      // 紧致微粒半径与精准亮度加权，兼顾高光通透度与精细虹膜纤维/猫科竖瞳锐度
      const baseRad = ptag === 3 ? 2.3 : ptag === 0 ? 1.7 + wt * 1.15 : 1.65 + wt * 1.25;
      const procRad = 1.95 + (i % 5 === 0 ? 1.3 : 0);
      rad = clamp(lerp(procRad, baseRad, eased) * proj.scale, 1.0, 4.6);
      const artAlpha = ptag === 3 ? 0.98 : ptag === 0 ? 0.54 + wt * 0.44 : 0.48 + wt * 0.46;
      ptAlpha = lerp(depthAlpha, artAlpha * shimmer, eased);
    } else {
      rad = clamp((1.95 + (i % 5 === 0 ? 1.3 : 0)) * proj.scale, 1.1, 5.2);
      ptAlpha = depthAlpha;
    }

    stampGlow(ctx, proj.x, proj.y, rad, hex, ptAlpha * globalAlpha, false);
  }

  ctx.restore();
}

/**
 * Act III 前段（51.0s ~ 60.5s）：交变波浪穿过四枚菱形光学整流桥（AC to DC）+ 高动态眩晕散景
 */
function drawOpticalBridgeRectifier(ctx, w, h, t, beat, intensity) {
  if (intensity <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.49;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 四枚菱形二极管光门（桥式全波整流几何）
  const d = 155 + beat.pulse * 14;
  const nodes = [
    { x: cx, y: cy - d },
    { x: cx + d, y: cy },
    { x: cx, y: cy + d },
    { x: cx - d, y: cy },
  ];

  // 左侧交变 AC 双极性波浪输入
  ctx.lineWidth = 2.0;
  for (let ch = 0; ch < 2; ch++) {
    const col = ch === 0 ? PALETTE.phosphorCyan : PALETTE.eyeMagenta;
    ctx.strokeStyle = rgba(col, 0.65 * intensity);
    ctx.beginPath();
    for (let i = 0; i <= 70; i++) {
      const u = i / 70;
      const x = lerp(w * 0.08, cx - d, u);
      const y = cy + Math.sin(u * Math.PI * 5 - t * 9.5 + ch * Math.PI) * 78 * Math.sin(u * Math.PI * 0.85);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 右侧全波整流后的炽白暖金 DC 脉动直流输出（|sin| 绝对值正向翻折！）
  ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.88 * intensity);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i <= 70; i++) {
    const u = i / 70;
    const x = lerp(cx + d, w * 0.92, u);
    const rectified = Math.abs(Math.sin(u * Math.PI * 5 - t * 9.5));
    const y = cy - (26 + rectified * 72) * (1 - u * 0.2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 菱形桥体光门连线与过曝顶点
  ctx.strokeStyle = rgba(PALETTE.starBlue, 0.55 * intensity);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % 4];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();

  const activePair = Math.floor(t * 6.5) % 2;
  nodes.forEach((n, idx) => {
    const hot = idx % 2 === activePair;
    drawStarSpark(ctx, n.x, n.y, hot ? 34 + beat.pulse * 14 : 18, hot ? PALETTE.warmDawnGold : PALETTE.phosphorCyan, 0.9 * intensity, Math.PI * 0.25);
  });

  // 眩晕光学旋转散景光斑（"blind my vision, so dizzy"）
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * TAU + t * (0.8 + (i % 3) * 0.25);
    const dist = 210 + (i % 4) * 95 + beat.pulse * 35;
    const bx = cx + Math.cos(ang) * dist;
    const by = cy + Math.sin(ang) * dist * 0.65;
    const col = i % 5 === 0 ? PALETTE.eyeMagenta : i % 4 === 0 ? PALETTE.eyeGold : PALETTE.starBlue;
    stampGlow(ctx, bx, by, 38 + (i % 3) * 18, col, 0.16 * intensity, true);
  }

  ctx.restore();
}

/**
 * 渲染 Act III：`0x02 // RL_LOCOMOTION_PPO` (44.51s – 74.05s)
 *   - 44.51s ~ 59.30s: 12 平行虚拟世界 PPO 强化学习走路训练网格（AI Warehouse 蹒跚学步 × DeepSeek 训练台美学）
 *   - 59.30s ~ 74.05s: 副歌 1 爆发！切入 5,000 粒子 Hilbert + Curl Noise 3D 洛伦兹混沌星海 + IMU 陀螺环
 */
export function renderAct3SensoryOverdrive(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const cx = w * 0.5;
  const cy = h * 0.49;
  const targets = getFluidTargets(assets);

  // 59.32s 副歌 1 强鼓爆点：0.20s 语域 B 米白三墨冲击板反转切入洛伦兹相空间风暴！
  if (t >= 59.24 && t <= 59.46) {
    const a = smoothstep(59.24, 59.29, t) * (1 - smoothstep(59.40, 59.46, t));
    drawInvertedImpactPlate(ctx, w, h, {
      alpha: clamp(a * 1.15, 0, 1),
      headline: 'STIMULATION',
      codeLeft: 'CHORUS_01 // ENTROPY',
      codeRight: 'REWARD = +68.4',
      accent: '#E82874',
    });
    return;
  }

  // 44.51s ~ 59.30s: 12 平行强化学习走路仿真网格（在 59.3s 副歌爆点优雅淡出融入 3D 洛伦兹星海）
  const rlReveal = smoothstep(44.51, 45.4, t) * (1 - smoothstep(58.4, 59.5, t));
  if (rlReveal > 0.01) {
    const trainProgress = clamp((t - 44.51) / (59.0 - 44.51), 0, 1);
    // 背后隐约旋转的极轻 IMU 陀螺环呼应 "so dizzy"
    drawImuGyroRings(ctx, cx, cy, t, 460, 0.08 * rlReveal, 1.3);
    drawParallelRlLocomotionGrid(ctx, w, h, t, beat, trainProgress, rlReveal);
  }

  // 58.6s ~ 74.05s: 副歌 1 爆发 -> 硅晶星海 -> 3D RK4 洛伦兹吸引子（73.0~74.05s 陀螺环柔和淡出衔接 Act IV）
  const lorenzReveal = smoothstep(58.5, 59.5, t);
  if (lorenzReveal > 0.01) {
    const lorenzMorph = smoothstep(59.3, 64.2, t);
    const introSpin = (1 - easeOutCubic(clamp((t - 58.6) / 1.4, 0, 1))) * 1.15;
    const gyroFade = lorenzReveal * (1 - smoothstep(72.8, 74.05, t));

    drawImuGyroRings(ctx, cx, cy, t, 375, 0.24 * gyroFade, 1.0 + beat.bass * 0.8);

    renderParticleMorph(ctx, w, h, t, beat, targets.sphere, targets.lorenz, lorenzMorph, {
      rx: 0.22 + Math.sin(t * 0.45) * 0.18,
      ry: t * 0.34 - introSpin,
      rz: Math.sin(t * 0.28) * 0.08,
      swirl: 165,
      alpha: lorenzReveal,
      scale: 1.0 + beat.pulse * 0.045,
    });
  }
}

/**
 * Act IV 前段（78.0s ~ 84.5s）：有机反应-扩散分子波纹环（"eggplant / nutrients / tomato / antioxidants"）
 */
function drawReactionDiffusionRings(ctx, w, h, t, beat, intensity) {
  if (intensity <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.49;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rings = 9;
  for (let rIdx = 0; rIdx < rings; rIdx++) {
    const baseR = 65 + rIdx * 48 + Math.sin(t * 1.6 + rIdx) * 14;
    const col = rIdx % 3 === 0 ? PALETTE.eyeGold : rIdx % 2 === 0 ? PALETTE.auroraViolet : PALETTE.eyeMagenta;
    ctx.strokeStyle = rgba(col, (0.34 - rIdx * 0.028) * intensity);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU;
      const organic =
        Math.sin(a * 6 + t * 2.2 + rIdx) * 12 +
        Math.cos(a * 11 - t * 1.7 - rIdx * 0.7) * 6;
      const rr = baseR + organic * (0.6 + 0.4 * beat.pulse);
      const px = cx + Math.cos(a) * rr * 1.18;
      const py = cy + Math.sin(a) * rr * 0.88;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 渲染 Act IV：`0x03 // REWARD_SHAPING_PURR` (74.05s – 88.82s)
 */
export function renderAct4HapticMetabolism(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const cx = w * 0.5;
  const cy = h * 0.49;
  const targets = getFluidTargets(assets);

  // 74.05~81.4s: 洛伦兹 -> 克拉尼呼噜驻波 + 小鱼干交点星图（叠加有机反应扩散环，"eggplant / tomato"）
  // 81.40~84.4s: 26.5Hz 呼噜克拉尼驻波高潮（"tabby cat / purr"，含 83.2s 短暂 0.25s >3.5N 哈气彩蛋）
  // 84.40~88.82s: 5,000 粒子聚拢为惊艳的异色双瞳特写（"only God / proof of my EXISTENCE"）
  const organicFade = smoothstep(74.05, 75.2, t) * (1 - smoothstep(79.6, 81.4, t));
  const hissSpike = t > 83.15 && t < 83.42 ? Math.sin(((t - 83.15) / 0.27) * Math.PI) : 0;
  const act4ExitFade = 1 - smoothstep(88.2, 88.82, t);

  drawReactionDiffusionRings(ctx, w, h, t, beat, organicFade);

  if (t < 83.8) {
    const morphToChladni = smoothstep(74.05, 79.2, t);
    const contRx = 0.22 + Math.sin(t * 0.45) * 0.18;
    const contRy = t * 0.34;
    const contRz = Math.sin(t * 0.28) * 0.08;
    const targetChladniRy = Math.round((74.05 * 0.34) / TAU) * TAU + Math.sin(t * 0.3) * 0.16;

    renderParticleMorph(ctx, w, h, t, beat, targets.lorenz, targets.chladni, morphToChladni, {
      rx: lerp(contRx, 0.34, morphToChladni),
      ry: lerp(contRy, targetChladniRy, morphToChladni),
      rz: lerp(contRz, 0, morphToChladni),
      swirl: 120,
      purrHz: morphToChladni * 5.2,
      hissSpike,
      scale: 1.0 + beat.pulse * 0.03,
    });
  } else {
    const morphToEyes = smoothstep(83.8, 86.2, t);
    const eyeRx = lerp(0.34, 0.02, morphToEyes);
    const eyeRy = lerp(Math.sin(t * 0.3) * 0.16, Math.sin(t * 0.55) * 0.045, morphToEyes);
    const eyeScale = 1.0 + Math.sin(t * 2.1) * 0.012 * morphToEyes + beat.pulse * 0.016;

    renderParticleMorph(ctx, w, h, t, beat, targets.chladni, targets.eyes, morphToEyes, {
      rx: eyeRx,
      ry: eyeRy,
      swirl: 135,
      purrHz: (1 - morphToEyes) * 4.5,
      alpha: act4ExitFade,
      scale: eyeScale,
    });

    // 异色双瞳深处映出“屏幕外的温暖微光”
    const glint = smoothstep(85.6, 86.9, t) * act4ExitFade;
    if (glint > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const projAnchor = (a, fallbackX, fallbackY) => {
        if (!a) return { x: fallbackX, y: fallbackY };
        const rot = rotate3D(a.x * eyeScale, a.y * eyeScale, a.z * eyeScale, eyeRx, eyeRy, 0);
        return project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
      };
      const anchors = targets.eyes.anchors || {};
      const lCatch = projAnchor(anchors.leftCatchlight, cx - 224, cy - 30);
      const rCatch = projAnchor(anchors.rightCatchlight, cx + 266, cy - 30);
      const lIris = projAnchor(anchors.leftIris, cx - 245, cy);
      const rIris = projAnchor(anchors.rightIris, cx + 245, cy);

      const sparkR = (targets.eyes.isExtracted ? 20 : 26) + beat.pulse * 6;
      drawStarSpark(ctx, lCatch.x, lCatch.y, sparkR, PALETTE.silverWhite, 0.82 * glint, 0.05 * Math.sin(t * 2.0));
      drawStarSpark(ctx, rCatch.x, rCatch.y, sparkR, PALETTE.silverWhite, 0.82 * glint, -0.05 * Math.sin(t * 2.0));
      stampGlow(ctx, lIris.x, lIris.y, 138, PALETTE.eyeMagenta, (targets.eyes.isExtracted ? 0.14 : 0.18) * glint, true);
      stampGlow(ctx, rIris.x, rIris.y, 138, PALETTE.eyeGold, (targets.eyes.isExtracted ? 0.14 : 0.18) * glint, true);
      ctx.restore();
    }
  }

  // 0.25s 压电过载微印（>3.5N 瞬闪即回呼噜，保持冷峻工程遥测口吻）
  if (hissSpike > 0.1) {
    ctx.save();
    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(PALETTE.alertRed, 0.78 * hissSpike);
    ctx.fillText('irq_piezo // f = 3.84 N  (> 3.50 N clamp)', cx, h * 0.16);
    ctx.restore();
  }
}
