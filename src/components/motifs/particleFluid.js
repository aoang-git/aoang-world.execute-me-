/**
 * 母题 4：5,000 粒子 Hilbert 空间曲线排序流体引擎（Curl Noise 旋涡 + 预烘焙精灵加法混合）
 * 对应：
 *   - Act III (`0x02 // RL_LOCOMOTION_PPO`, 66.65s – 74.05s)：3D RK4 洛伦兹混沌吸引子星海（双子无限∞）+ IMU 陀螺环
 *   - Act IV  (`0x03 // REWARD_SHAPING_PURR`, 74.05s – 88.82s)：3D 发光茄子 -> 3D 发光番茄 -> 社区版猫耳半身像 -> 异色双瞳特写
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
let CACHED_PORTRAIT_ASSET = null;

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
 * 将带自定义 RGB hex 与权重/语义标签的点集按 2D Hilbert 曲线排序打包（支持真彩星尘变形）
 */
function packColoredHilbertTarget(pts, anchors = null) {
  const indexed = pts.map((p, idx) => {
    const nx = clamp((p.x + 620) / 1240, 0, 1);
    const ny = clamp((p.y + 420) / 840, 0, 1);
    return { p, h: hilbertIndex(nx, ny, 10), idx };
  });
  indexed.sort((a, b) => a.h - b.h || a.idx - b.idx);

  const x = new Float32Array(PARTICLE_COUNT);
  const y = new Float32Array(PARTICLE_COUNT);
  const z = new Float32Array(PARTICLE_COUNT);
  const w = new Float32Array(PARTICLE_COUNT);
  const c = new Uint8Array(PARTICLE_COUNT);
  const tag = new Uint8Array(PARTICLE_COUNT);
  const hex = new Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const item = indexed[i].p;
    x[i] = item.x;
    y[i] = item.y;
    z[i] = item.z;
    w[i] = item.w ?? 0.72;
    c[i] = item.c ?? 3;
    tag[i] = item.tag ?? 0;
    hex[i] = item.hex;
  }
  return { x, y, z, w, c, tag, hex, isExtracted: true, anchors };
}

/**
 * 将提取的 gemini_portrait_cloud.json（与 2:54 半身像同源）封装为 5,000 粒子 Hilbert 排序目标
 */
function buildExtractedPortraitTarget(asset) {
  const srcPts = asset.points;
  const srcLen = srcPts.length;
  const x = new Float32Array(PARTICLE_COUNT);
  const y = new Float32Array(PARTICLE_COUNT);
  const z = new Float32Array(PARTICLE_COUNT);
  const w = new Float32Array(PARTICLE_COUNT);
  const c = new Uint8Array(PARTICLE_COUNT);
  const tag = new Uint8Array(PARTICLE_COUNT);
  const hex = new Array(PARTICLE_COUNT);

  const scaleXY = 305;
  const offsetY = -12;

  let eyeLMx = 0;
  let eyeLMy = 0;
  let eyeLCnt = 0;
  let eyeRMx = 0;
  let eyeRMy = 0;
  let eyeRCnt = 0;
  let starX = 0;
  let starY = 0;
  let starCnt = 0;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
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

    const sx = nx * scaleXY;
    const sy = ny * scaleXY + offsetY;
    const radial = Math.min(1.2, Math.hypot(nx, ny));
    const domeZ = (radial * radial - 0.35) * 28 + (ptag === 1 || ptag === 2 ? -18 : ptag === 3 ? -22 : 0);
    const microZ = (hash1D(i, 617) - 0.5) * 10;

    x[i] = sx;
    y[i] = sy;
    z[i] = domeZ + microZ;
    w[i] = pw;
    c[i] = pc;
    tag[i] = ptag;
    hex[i] = ptag === 1 ? PALETTE.eyeMagenta : ptag === 2 ? PALETTE.eyeGold : quantizeRgbToHex(pr, pg, pb, 32);

    if (ptag === 1 && Math.abs(nx) < 0.32 && ny > -0.82 && ny < 0.25) {
      eyeLMx += sx;
      eyeLMy += sy;
      eyeLCnt++;
    } else if (ptag === 2 && Math.abs(nx) < 0.32 && ny > -0.82 && ny < 0.25) {
      eyeRMx += sx;
      eyeRMy += sy;
      eyeRCnt++;
    } else if (ptag === 3 && nx > 0.1 && ny < 0.0) {
      starX += sx;
      starY += sy;
      starCnt++;
    }
  }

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
      leftEye: eyeLCnt > 0 ? { x: eyeLMx / eyeLCnt, y: eyeLMy / eyeLCnt, z: -20 } : null,
      rightEye: eyeRCnt > 0 ? { x: eyeRMx / eyeRCnt, y: eyeRMy / eyeRCnt, z: -20 } : null,
      starPin: starCnt > 0 ? { x: starX / starCnt, y: starY / starCnt, z: -24 } : null,
    },
  };
}

/**
 * 构建 5,000 粒子 3D 发光茄子星云（紫罗兰光泽泪滴弧身 + 翠绿五瓣萼片 + 弯梗，一眼可辨）
 */
function buildEggplantTarget(rng) {
  const pts = [];
  const tilt = 0.36; // 经典 20.6° 优雅斜姿
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const placeTilted = (lx, ly, lz, hex, w, tag = 0) => {
    pts.push({
      x: lx * cosT - ly * sinT,
      y: lx * sinT + ly * cosT + 14,
      z: lz,
      hex,
      w,
      tag,
      c: 3,
    });
  };

  const spinePos = (u) => ({
    x: -34 * Math.sin(u * Math.PI) + 18 * (u - 0.5),
    y: lerp(-168, 198, u),
  });
  const radiusAt = (u) => {
    if (u <= 0) return 26;
    if (u >= 1) return 0;
    if (u < 0.76) {
      const s = u / 0.76;
      return 26 + 90 * Math.pow(Math.sin(s * Math.PI * 0.5), 1.25);
    }
    const tail = (u - 0.76) / 0.24;
    return 116 * Math.sqrt(Math.max(0, 1 - tail * tail));
  };

  const bodyPurples = ['#7436EB', '#8E4BFF', '#6128D4', '#A66EFF', '#5120BA'];
  const rimPurples = ['#B98CFF', '#9D6BFF', '#D2B3FF'];
  const glossCols = ['#F4ECFF', '#E2D0FF', '#FFFFFF'];
  const leafGreens = ['#38F59A', '#26D480', '#5EFFAD', '#1FB86D', '#8CFFC8'];

  // 1. 紫罗兰茄子本体（3,450 点：外轮廓强化 + 曲面高光带 + 均匀 3D 表面）
  const bodyCount = 3450;
  for (let i = 0; i < bodyCount; i++) {
    const mode = i / bodyCount;
    let u;
    let theta;
    let isRim = false;
    let isGloss = false;

    if (mode < 0.36) {
      // 轮廓边缘加密：让侧影形状极其清晰
      u = 0.04 + Math.pow(rng(), 0.92) * 0.96;
      const side = rng() < 0.5 ? 0 : Math.PI;
      theta = side + (rng() - 0.5) * 0.55;
      isRim = true;
    } else if (mode < 0.50) {
      // 左侧曲面反光光泽带（经典茄子油亮质感）
      u = lerp(0.32, 0.76, rng());
      theta = Math.PI - 0.52 + (rng() - 0.5) * 0.34;
      isGloss = true;
    } else {
      // 3D 表面均匀点阵（按半径加权防止底部过密）
      u = 0.05 + Math.pow(rng(), 0.76) * 0.95;
      theta = rng() * TAU;
    }

    const sp = spinePos(u);
    const R = radiusAt(u) * (0.96 + rng() * 0.07);
    const lx = sp.x + Math.cos(theta) * R;
    const ly = sp.y + (rng() - 0.5) * 3.5;
    const lz = Math.sin(theta) * R * 0.92;

    let hex;
    let weight;
    let tag = 0;
    if (isGloss) {
      hex = glossCols[Math.floor(rng() * glossCols.length)];
      weight = 0.96;
      tag = 3;
    } else if (isRim) {
      hex = rimPurples[Math.floor(rng() * rimPurples.length)];
      weight = 0.88;
    } else {
      hex = bodyPurples[Math.floor(rng() * bodyPurples.length)];
      weight = 0.58 + 0.28 * (0.5 + 0.5 * Math.sin(theta));
    }
    placeTilted(lx, ly, lz, hex, weight, tag);
  }

  // 2. 翠绿五瓣星形萼片帽（1,050 点：紧贴果蒂并微向外翘）
  const calyxCount = 1050;
  const lobes = 5;
  for (let i = 0; i < calyxCount; i++) {
    const lobeIdx = i % lobes;
    const centerAng = (lobeIdx / lobes) * TAU + 0.32;
    const tLeaf = Math.pow(rng(), 0.82); // 0=果蒂根部, 1=叶尖
    const isEdge = rng() < 0.48;
    const maxSpread = 0.54 * (1 - tLeaf * 0.92);
    const angOffset = isEdge ? (rng() < 0.5 ? -maxSpread : maxSpread) * (0.88 + rng() * 0.14) : (rng() * 2 - 1) * maxSpread;
    const theta = centerAng + angOffset;
    const u = lerp(-0.02, 0.27, tLeaf);
    const sp = spinePos(Math.max(0, u));
    const curlOut = 7 + 20 * Math.pow(tLeaf, 2.2);
    const R = radiusAt(Math.max(0, u)) + curlOut;

    const lx = sp.x + Math.cos(theta) * R;
    const ly = lerp(-174, -68, tLeaf) + (rng() - 0.5) * 3;
    const lz = Math.sin(theta) * R * 0.92;
    const hex = isEdge ? '#6BFFB8' : leafGreens[Math.floor(rng() * leafGreens.length)];
    placeTilted(lx, ly, lz, hex, isEdge ? 0.95 : 0.78, 0);
  }

  // 3. 顶部弯折翠绿果梗（500 点）
  const spTop = spinePos(0);
  const stemCount = PARTICLE_COUNT - pts.length;
  for (let i = 0; i < stemCount; i++) {
    const s = rng();
    const ang = rng() * TAU;
    const flared = s > 0.88 ? 1 + (s - 0.88) * 3.2 : 1;
    const r = lerp(19, 9.5, s) * flared * (0.78 + rng() * 0.25);
    const cxStem = spTop.x + 10 * s + 46 * s * s;
    const cyStem = -170 - 82 * s + 18 * s * s;
    const czStem = -8 * s;

    const lx = cxStem + Math.cos(ang) * r;
    const ly = cyStem + Math.sin(ang) * r * 0.35;
    const lz = czStem + Math.sin(ang) * r;
    const hex = s > 0.85 ? '#96FFD0' : leafGreens[Math.floor(rng() * leafGreens.length)];
    placeTilted(lx, ly, lz, hex, s > 0.85 ? 0.94 : 0.84, 0);
  }

  return packColoredHilbertTarget(pts, {
    spark: {
      x: (-75) * cosT - (40) * sinT,
      y: (-75) * sinT + (40) * cosT + 14,
      z: -85,
    },
  });
}

/**
 * 构建 5,000 粒子 3D 发光番茄星云（饱满微扁五瓣绯红果身 + 顶凹五角星绿萼 + 弯梗）
 */
function buildTomatoTarget(rng) {
  const pts = [];
  const Rx = 202;
  const Ry = 160;
  const Rz = 188;
  const offsetY = 20;

  const reds = ['#FF2A45', '#FF4054', '#E61E3C', '#FF564B', '#FF3358'];
  const rimReds = ['#FF6B78', '#FF8578', '#FF4D66'];
  const glossCols = ['#FFF0F3', '#FFE1A8', '#FFFFFF'];
  const leafGreens = ['#38F59A', '#4CE882', '#22C970', '#84FFB8', '#52FF9A'];

  // 1. 绯红饱满微扁五瓣番茄本体（3,450 点）
  const bodyCount = 3450;
  for (let i = 0; i < bodyCount; i++) {
    const mode = i / bodyCount;
    let phi;
    let theta;
    let isRim = false;
    let isGloss = false;

    if (mode < 0.36) {
      // 外轮廓清晰强化
      phi = 0.22 + rng() * (Math.PI - 0.34);
      const side = rng() < 0.5 ? 0 : Math.PI;
      theta = side + (rng() - 0.5) * 0.56;
      isRim = true;
    } else if (mode < 0.48) {
      // 左上颊柔美月牙高光区（椭圆弧面采样，彻底消除矩形硬边）
      const a = rng() * TAU;
      const r = Math.sqrt(rng());
      const v = Math.sin(a) * r; // [-1, 1] 沿果身纵弧
      const u = Math.cos(a) * r; // [-1, 1] 窄月牙宽度
      phi = 1.02 + v * 0.34;
      theta = Math.PI - 0.56 + u * 0.14 + v * v * 0.12;
      isGloss = true;
    } else {
      // 球面均匀采样（cos(phi) 均匀）
      const cosP = lerp(0.95, -0.98, rng());
      phi = Math.acos(cosP);
      theta = rng() * TAU;
    }

    // 顶部果蒂心形凹陷 + 底部微凹 + 轻柔五瓣自然起伏
    const topDimple = 36 * Math.exp(-Math.pow(phi / 0.38, 2));
    const botDimple = -10 * Math.exp(-Math.pow((Math.PI - phi) / 0.28, 2));
    const lobe = 1 + 0.048 * Math.cos(5 * theta) * Math.sin(phi);
    const jitter = 0.975 + rng() * 0.05;

    const sinP = Math.sin(phi);
    const x = sinP * Math.cos(theta) * Rx * lobe * jitter;
    const y = -Math.cos(phi) * Ry * jitter + topDimple + botDimple + offsetY;
    const z = sinP * Math.sin(theta) * Rz * lobe * jitter;

    let hex;
    let weight;
    let tag = 0;
    if (isGloss) {
      hex = glossCols[Math.floor(rng() * glossCols.length)];
      weight = 0.96;
      tag = 3;
    } else if (isRim) {
      hex = rimReds[Math.floor(rng() * rimReds.length)];
      weight = 0.90;
    } else {
      hex = reds[Math.floor(rng() * reds.length)];
      weight = 0.60 + 0.26 * (0.5 - 0.5 * Math.cos(phi));
    }
    pts.push({ x, y, z, hex, w: weight, tag, c: 4 });
  }

  // 2. 顶部标志性五角星翠绿花萼（1,100 点：星芒叶片优雅贴伏果肩并微翘叶尖）
  const calyxCount = 1100;
  const leaves = 5;
  const calyxBaseY = -Ry + 34 + offsetY;
  for (let i = 0; i < calyxCount; i++) {
    const k = i % leaves;
    const baseAng = (k / leaves) * TAU - Math.PI * 0.1;
    const tLeaf = Math.pow(rng(), 0.78);
    const isEdge = rng() < 0.5;
    const halfSpread = 0.27 * Math.sin(Math.pow(tLeaf, 0.55) * Math.PI * 0.92);
    const angOff = isEdge ? (rng() < 0.5 ? -halfSpread : halfSpread) : (rng() * 2 - 1) * halfSpread;
    const theta = baseAng + angOff;
    const rad = lerp(10, 134, tLeaf);

    const x = Math.cos(theta) * rad;
    const z = Math.sin(theta) * rad * 0.92;
    const y = calyxBaseY - 16 * Math.sin(tLeaf * Math.PI * 0.75) + 46 * tLeaf * tLeaf - 12 * Math.pow(tLeaf, 4) + (rng() - 0.5) * 3;

    const hex = isEdge ? '#78FFC0' : leafGreens[Math.floor(rng() * leafGreens.length)];
    pts.push({ x, y, z, hex, w: isEdge ? 0.96 : 0.80, tag: 0, c: 1 });
  }

  // 3. 中心小弯绿蒂梗（450 点）
  const stemCount = PARTICLE_COUNT - pts.length;
  for (let i = 0; i < stemCount; i++) {
    const s = rng();
    const ang = rng() * TAU;
    const r = lerp(12.5, 8.5, s) * (s > 0.86 ? 1.25 : 1) * (0.8 + rng() * 0.24);
    const sx = 6 * s + 22 * s * s;
    const sy = calyxBaseY - 4 - 72 * s + 10 * s * s;
    const sz = -6 * s;

    pts.push({
      x: sx + Math.cos(ang) * r,
      y: sy + Math.sin(ang) * r * 0.35,
      z: sz + Math.sin(ang) * r,
      hex: s > 0.84 ? '#9CFFD4' : leafGreens[Math.floor(rng() * leafGreens.length)],
      w: 0.88,
      tag: 0,
      c: 1,
    });
  }

  return packColoredHilbertTarget(pts, {
    spark: { x: -102, y: -42, z: -135 },
  });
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
  const portraitAsset = resolved?.gemini_portrait || null;

  if (FLUID_TARGETS && CACHED_EYES_ASSET === eyesAsset && CACHED_PORTRAIT_ASSET === portraitAsset) {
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

  // 3. Act IV 3D 发光茄子 & 3D 发光番茄星云（紧扣歌词 "eggplant / NUTRIENTS" -> "tomato / ANTIOXIDANTS"）
  const eggplantTarget = buildEggplantTarget(rng);
  const tomatoTarget = buildTomatoTarget(rng);

  // 4. Act IV 社区版 Gemini 娘猫耳半身像（与 2:54 半身像同源，"tabby cat / purr for your ENJOYMENT"）
  const portraitTarget = portraitAsset && portraitAsset.points && portraitAsset.points.length > 0
    ? buildExtractedPortraitTarget(portraitAsset)
    : null;

  // 5. 5,000 粒子异色双瞳特写（优先使用提取自 assets/concepts/gemini_eyes.jpg 的真彩点云，缺省优雅回退程序化模型）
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
  CACHED_PORTRAIT_ASSET = portraitAsset;
  FLUID_TARGETS = {
    sphere: packHilbertTarget(spherePts),
    lorenz: packHilbertTarget(lorenzPts),
    eggplant: eggplantTarget,
    tomato: tomatoTarget,
    portrait: portraitTarget || eyesTarget,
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
    const shimmer = 0.88 + 0.12 * Math.sin(t * 4.4 + i * 0.31);
    const procRad = 1.95 + (i % 5 === 0 ? 1.3 : 0);

    const radA = targetA.isExtracted
      ? (targetA.tag[i] === 3 ? 2.35 : targetA.tag[i] === 0 ? 1.7 + targetA.w[i] * 1.18 : 1.68 + targetA.w[i] * 1.25)
      : procRad;
    const radB = targetB.isExtracted
      ? (targetB.tag[i] === 3 ? 2.35 : targetB.tag[i] === 0 ? 1.7 + targetB.w[i] * 1.18 : 1.68 + targetB.w[i] * 1.25)
      : procRad;

    const alphaA = targetA.isExtracted
      ? (targetA.tag[i] === 3 ? 0.98 : targetA.tag[i] === 0 ? 0.54 + targetA.w[i] * 0.44 : 0.48 + targetA.w[i] * 0.46) * shimmer
      : depthAlpha;
    const alphaB = targetB.isExtracted
      ? (targetB.tag[i] === 3 ? 0.98 : targetB.tag[i] === 0 ? 0.54 + targetB.w[i] * 0.44 : 0.48 + targetB.w[i] * 0.46) * shimmer
      : depthAlpha;

    const rad = clamp(lerp(radA, radB, eased) * proj.scale, 1.0, 4.8);
    const ptAlpha = lerp(alphaA, alphaB, eased);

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
 * 渲染 Act IV：`0x03 // REWARD_SHAPING_PURR` (74.05s – 88.82s)
 * 4 段紧贴歌词的 5,000 粒子 Hilbert + Curl-Noise 流体接力：
 *   - 74.05s ~ 77.74s: 承接 Act III 3D 洛伦兹双子无限∞ -> 3D 发光茄子星云（"eggplant / NUTRIENTS"）
 *   - 77.74s ~ 81.44s: 3D 发光茄子 -> 3D 发光番茄星云（"tomato / ANTIOXIDANTS"）
 *   - 81.44s ~ 85.13s: 3D 发光番茄 -> 2:54 同款社区版 Gemini 娘猫耳半身像（"tabby cat / purr for your ENJOYMENT"）
 *   - 85.13s ~ 88.82s: 猫耳半身像 -> 异色双瞳特写（"only God / proof of my EXISTENCE"）
 */
export function renderAct4HapticMetabolism(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const cx = w * 0.5;
  const cy = h * 0.49;
  const targets = getFluidTargets(assets);
  const act4ExitFade = 1 - smoothstep(88.2, 88.82, t);

  const projectAnchor = (anchor, scale, rx, ry, rz = 0) => {
    if (!anchor) return null;
    const rot = rotate3D(anchor.x * scale, anchor.y * scale, anchor.z * scale, rx, ry, rz);
    return project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
  };

  if (t < 77.74) {
    // Stage 1: 洛伦兹吸引子 -> 3D 发光茄子 ("If I'm an eggplant / NUTRIENTS")
    const morph = smoothstep(74.05, 75.35, t);
    const contRx = 0.22 + Math.sin(t * 0.45) * 0.18;
    const contRy = t * 0.34;
    const contRz = Math.sin(t * 0.28) * 0.08;
    const baseTurn = Math.round((74.05 * 0.34) / TAU) * TAU;
    const eggRx = Math.sin(t * 0.7) * 0.08 + 0.05;
    const eggRy = baseTurn + Math.sin((t - 75.35) * 0.85) * 0.38;
    const eggScale = 1.0 + beat.pulse * 0.035;

    const rx = lerp(contRx, eggRx, morph);
    const ry = lerp(contRy, eggRy, morph);
    const rz = lerp(contRz, 0, morph);

    renderParticleMorph(ctx, w, h, t, beat, targets.lorenz, targets.eggplant, morph, {
      rx,
      ry,
      rz,
      swirl: 135,
      scale: eggScale,
    });

    // 茄子光泽颊面柔和星芒闪点（紧贴 76.0s 鼓点）
    const glint = smoothstep(75.1, 75.8, t) * (1 - smoothstep(77.35, 77.74, t));
    if (glint > 0.01 && targets.eggplant.anchors?.spark) {
      const sp = projectAnchor(targets.eggplant.anchors.spark, eggScale, rx, ry, rz);
      if (sp) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawStarSpark(ctx, sp.x, sp.y, 16 + beat.pulse * 12, PALETTE.silverWhite, 0.72 * glint, t * 0.3);
        ctx.restore();
      }
    }
  } else if (t < 81.44) {
    // Stage 2: 3D 发光茄子 -> 3D 发光番茄 ("If I'm a tomato / ANTIOXIDANTS")
    const morph = smoothstep(77.74, 78.95, t);
    const baseTurn = Math.round((74.05 * 0.34) / TAU) * TAU;
    const prevRx = Math.sin(t * 0.7) * 0.08 + 0.05;
    const prevRy = baseTurn + Math.sin((t - 75.35) * 0.85) * 0.38;
    const tomRx = 0.26 + Math.sin(t * 0.75) * 0.06;
    const tomRy = baseTurn + Math.sin((t - 78.95) * 0.9) * 0.34;
    const tomScale = 1.0 + beat.pulse * 0.036;

    const rx = lerp(prevRx, tomRx, morph);
    const ry = lerp(prevRy, tomRy, morph);

    renderParticleMorph(ctx, w, h, t, beat, targets.eggplant, targets.tomato, morph, {
      rx,
      ry,
      rz: 0,
      swirl: 128,
      scale: tomScale,
    });

    // 番茄颊面高光微星芒
    const glint = smoothstep(78.75, 79.4, t) * (1 - smoothstep(81.05, 81.44, t));
    if (glint > 0.01 && targets.tomato.anchors?.spark) {
      const sp = projectAnchor(targets.tomato.anchors.spark, tomScale, rx, ry, 0);
      if (sp) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawStarSpark(ctx, sp.x, sp.y, 16 + beat.pulse * 11, PALETTE.warmDawnGold, 0.74 * glint, -t * 0.28);
        ctx.restore();
      }
    }
  } else if (t < 85.13) {
    // Stage 3: 3D 发光番茄 -> 社区版 Gemini 娘猫耳半身像 ("If I'm a tabby cat / purr for your ENJOYMENT")
    const morph = smoothstep(81.44, 82.65, t);
    const baseTurn = Math.round((74.05 * 0.34) / TAU) * TAU;
    const prevRx = 0.26 + Math.sin(t * 0.75) * 0.06;
    const prevRy = baseTurn + Math.sin((t - 78.95) * 0.9) * 0.34;
    const bustRx = Math.sin(t * 0.48) * 0.04;
    const bustRy = baseTurn + Math.sin(t * 0.42) * 0.09;
    const bustScale = 1.0 + Math.sin(t * 2.2) * 0.012 * morph + beat.pulse * 0.02;

    const rx = lerp(prevRx, bustRx, morph);
    const ry = lerp(prevRy, bustRy, morph);

    renderParticleMorph(ctx, w, h, t, beat, targets.tomato, targets.portrait, morph, {
      rx,
      ry,
      rz: 0,
      swirl: 132,
      purrHz: morph * 1.4,
      scale: bustScale,
    });

    // 异色双瞳柔辉 + 四角星发饰闪耀（与 2:54 半身像一致的高光点睛）
    const glint = smoothstep(82.25, 83.0, t) * (1 - smoothstep(84.75, 85.13, t));
    if (glint > 0.01 && targets.portrait.anchors) {
      const { leftEye, rightEye, starPin } = targets.portrait.anchors;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lP = projectAnchor(leftEye, bustScale, rx, ry);
      const rP = projectAnchor(rightEye, bustScale, rx, ry);
      const sP = projectAnchor(starPin, bustScale, rx, ry);
      if (lP) stampGlow(ctx, lP.x, lP.y, 44, PALETTE.eyeMagenta, 0.24 * glint, true);
      if (rP) stampGlow(ctx, rP.x, rP.y, 44, PALETTE.eyeGold, 0.24 * glint, true);
      if (sP) drawStarSpark(ctx, sP.x, sP.y, 24 + beat.pulse * 12, PALETTE.silverWhite, 0.88 * glint, Math.sin(t * 1.4) * 0.12);
      ctx.restore();
    }
  } else {
    // Stage 4: 猫耳半身像 -> 异色双瞳特写 ("If I'm the only God / proof of my EXISTENCE")
    const morphToEyes = smoothstep(85.13, 86.35, t);
    const baseTurn = Math.round((74.05 * 0.34) / TAU) * TAU;
    const prevRx = Math.sin(t * 0.48) * 0.04;
    const prevRy = baseTurn + Math.sin(t * 0.42) * 0.09;
    const eyeRx = lerp(prevRx, 0.02, morphToEyes);
    const eyeRy = lerp(prevRy, baseTurn + Math.sin(t * 0.55) * 0.045, morphToEyes);
    const eyeScale = 1.0 + Math.sin(t * 2.1) * 0.012 * morphToEyes + beat.pulse * 0.016;

    renderParticleMorph(ctx, w, h, t, beat, targets.portrait, targets.eyes, morphToEyes, {
      rx: eyeRx,
      ry: eyeRy,
      swirl: 125,
      alpha: act4ExitFade,
      scale: eyeScale,
    });

    // 异色双瞳深处映出“屏幕外的温暖微光”
    const glint = smoothstep(85.95, 86.95, t) * act4ExitFade;
    if (glint > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const projEyeAnchor = (a, fallbackX, fallbackY) => {
        if (!a) return { x: fallbackX, y: fallbackY };
        const rot = rotate3D(a.x * eyeScale, a.y * eyeScale, a.z * eyeScale, eyeRx, eyeRy, 0);
        return project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
      };
      const anchors = targets.eyes.anchors || {};
      const lCatch = projEyeAnchor(anchors.leftCatchlight, cx - 224, cy - 30);
      const rCatch = projEyeAnchor(anchors.rightCatchlight, cx + 266, cy - 30);
      const lIris = projEyeAnchor(anchors.leftIris, cx - 245, cy);
      const rIris = projEyeAnchor(anchors.rightIris, cx + 245, cy);

      const sparkR = (targets.eyes.isExtracted ? 20 : 26) + beat.pulse * 6;
      drawStarSpark(ctx, lCatch.x, lCatch.y, sparkR, PALETTE.silverWhite, 0.82 * glint, 0.05 * Math.sin(t * 2.0));
      drawStarSpark(ctx, rCatch.x, rCatch.y, sparkR, PALETTE.silverWhite, 0.82 * glint, -0.05 * Math.sin(t * 2.0));
      stampGlow(ctx, lIris.x, lIris.y, 138, PALETTE.eyeMagenta, (targets.eyes.isExtracted ? 0.14 : 0.18) * glint, true);
      stampGlow(ctx, rIris.x, rIris.y, 138, PALETTE.eyeGold, (targets.eyes.isExtracted ? 0.14 : 0.18) * glint, true);
      ctx.restore();
    }
  }
}
