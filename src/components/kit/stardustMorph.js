/**
 * V5.0 Round 2 确定性 24,000 粒子多姿态星尘变幻引擎 (stardustMorph.js)
 * 严格遵循 V5.0 铁律与导演二轮验收标准：
 *   - 绝对纯函数 f(t)，零 Math.random()，零帧间状态漂移，零每帧对象分配（全 TypedArray 复用）
 *   - 4,096 级真彩 RGB 分桶 (16x16x16, step=17) + 保色相宝石级饱和度提纯 (x1.52)，彻底告别灰白漂洗
 *   - 散射/变形期采用 5 条连贯 3D 彩色流体星带 (紫/靛/青/粉/金) + 切向速度微丝，杜绝雪花噪点
 *   - 柔和渐近安全舞台约束 (x ∈ [16.5%..83.5%], y ∈ [12.6%..85.2%])，杜绝眼部或星尘飞出顶栏/撞边
 *   - 真实星尘粒子径向冲击波位移 (shockWaves)，彻底取代一切廉价平面几何圆圈
 *   - 精致纤细 ✦ 几何星芒：驻留态仅锚定真实星饰峰 (starPeaks)，散射态严格限量 14–18 颗多尺寸彩芒
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';

const MAX_PTS = 24000;
const BUCKET_COUNT = 4096; // 16 x 16 x 16 精细真彩量化桶 (step = 17)

// 预烘焙 4,096 级真彩 CSS Hex 查找表（零每帧字符串分配）
const COLOR_LUT = new Array(BUCKET_COUNT);
for (let ri = 0; ri < 16; ri++) {
  const rHex = (ri * 17).toString(16).padStart(2, '0');
  for (let gi = 0; gi < 16; gi++) {
    const gHex = (gi * 17).toString(16).padStart(2, '0');
    for (let bi = 0; bi < 16; bi++) {
      const bHex = (bi * 17).toString(16).padStart(2, '0');
      COLOR_LUT[(ri << 8) | (gi << 4) | bi] = `#${rHex}${gHex}${bHex}`;
    }
  }
}

// 5 条流体丝带宝石级基色 (紫罗兰 / 暮光靛蓝 / 天青 / 洋红粉 / 暖星金)
const RIBBON_RGB = [
  [162, 102, 255], // 0: Electric Violet
  [84, 128, 255],  // 1: Twilight Cobalt-Indigo
  [66, 232, 255],  // 2: Luminous Sky Cyan
  [255, 86, 178],  // 3: Rose-Magenta
  [255, 204, 78],  // 4: Burnished Star Gold
];

// 预计算每个粒子的确定性物理种子（模块加载一次性计算，绝对不可变）
const SEED_A = new Float32Array(MAX_PTS);
const SEED_B = new Float32Array(MAX_PTS);
const SEED_C = new Float32Array(MAX_PTS);
const SEED_D = new Float32Array(MAX_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_PTS);
const RIBBON_ID = new Uint8Array(MAX_PTS);
const RIBBON_U = new Float32Array(MAX_PTS);

for (let i = 0; i < MAX_PTS; i++) {
  SEED_A[i] = hash1D(i, 5003);
  SEED_B[i] = hash1D(i, 5009);
  SEED_C[i] = hash1D(i, 5011);
  SEED_D[i] = hash1D(i, 5021);
  TWINKLE_FREQ[i] = 3.0 + hash1D(i, 5023) * 6.4;
  TWINKLE_PHASE[i] = hash1D(i, 5039) * TAU;

  // 全部非眼部粒子（含 1200..1799 星峰桶 + 1800..23999 主体桶）均匀分配至 5 条开放式银河旋臂，杜绝中心矩形聚集！
  if (i >= 1200 && i < 1800) {
    const starIdx = i - 1200;
    RIBBON_ID[i] = starIdx % 5;
    RIBBON_U[i] = (starIdx + 0.5) / 600;
  } else {
    const bodyIdx = Math.max(0, i - 1800);
    const bodySpan = MAX_PTS - 1800;
    const f = (bodyIdx / bodySpan) * 5;
    RIBBON_ID[i] = Math.min(4, Math.floor(f));
    RIBBON_U[i] = f - Math.floor(f);
  }
}

// 零每帧分配渲染暂存缓冲（单帧内写入并立即消费，不跨帧保留状态）
const SCR_X = new Float32Array(MAX_PTS);
const SCR_Y = new Float32Array(MAX_PTS);
const SCR_W = new Float32Array(MAX_PTS);
const SCR_H = new Float32Array(MAX_PTS);
const SCR_DX = new Float32Array(MAX_PTS); // 切向速度微丝 dx（仅中段流体彩带使用）
const SCR_DY = new Float32Array(MAX_PTS); // 切向速度微丝 dy
const BUCKET_HEAD_DIM = new Int32Array(BUCKET_COUNT);
const BUCKET_HEAD_BRIGHT = new Int32Array(BUCKET_COUNT);
const NEXT_DIM = new Int32Array(MAX_PTS);
const NEXT_BRIGHT = new Int32Array(MAX_PTS);
const ACTIVE_DIM_LIST = new Int32Array(BUCKET_COUNT);
const ACTIVE_BRIGHT_LIST = new Int32Array(BUCKET_COUNT);

const MAX_FLARES = 40;
const FLARE_X = new Float32Array(MAX_FLARES);
const FLARE_Y = new Float32Array(MAX_FLARES);
const FLARE_R = new Float32Array(MAX_FLARES);
const FLARE_A = new Float32Array(MAX_FLARES);
const FLARE_KIND = new Uint8Array(MAX_FLARES); // 0: white, 1: gold, 2: magenta, 3: cyan, 4: lavender, 5: emerald

const FLARE_COLORS = [
  '#F5F8FF', // 0: pearl white
  '#FFD873', // 1: warm star gold
  '#FF4CA6', // 2: eye magenta
  '#6AE8FF', // 3: electric cyan
  '#C49CFF', // 4: soft lavender
  '#5CFF9E', // 5: oscilloscope emerald
];

const POSE_CACHE = new WeakMap();

/**
 * 柔和渐近区间夹紧（平滑曲线压回安全舞台，绝不产生生硬直线贴墙）
 */
function softClampRange(v, minV, maxV, margin = 72) {
  const innerMin = minV + margin;
  const innerMax = maxV - margin;
  if (v < innerMin) {
    const d = innerMin - v;
    return innerMin - margin * (d / (d + margin));
  }
  if (v > innerMax) {
    const d = v - innerMax;
    return innerMax + margin * (d / (d + margin));
  }
  return v;
}

/**
 * 将提取出的 24,000 点云 JSON 编译为紧凑 TypedArray 姿态缓存
 */
export function compileStardustPose(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let cached = POSE_CACHE.get(asset);
  if (cached) return cached;

  const pts = asset.points;
  const count = Math.min(MAX_PTS, pts.length);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const w = new Float32Array(count);
  const r = new Uint8Array(count);
  const g = new Uint8Array(count);
  const b = new Uint8Array(count);
  const tag = new Uint8Array(count);
  const isChair = new Uint8Array(count);

  const isChairPose = asset.poseHint === 'chair';

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const px = p[0];
    const py = p[1];
    const pw = p[2];
    const pr = p[3];
    const pg = p[4];
    const pb = p[5];
    const ptag = p[7] | 0;

    x[i] = px;
    y[i] = py;
    w[i] = pw;
    r[i] = pr;
    g[i] = pg;
    b[i] = pb;
    tag[i] = ptag;

    const rad = Math.hypot(px, py);
    if (ptag === 1 || ptag === 2) {
      z[i] = -0.09 + (SEED_C[i] - 0.5) * 0.025;
    } else if (ptag === 3) {
      z[i] = -0.06 + (SEED_C[i] - 0.5) * 0.04;
    } else {
      z[i] = (rad * 0.22 - 0.10) + (SEED_C[i] - 0.5) * 0.11;
    }

    if (isChairPose && ptag === 0 && py > 0.05) {
      const sat = Math.max(pr, pg, pb) - Math.min(pr, pg, pb);
      const inChairCore = px > -0.38 && px < 0.44 && py > 0.08 && (sat < 48 || py > 0.52);
      if (inChairCore) {
        isChair[i] = 1;
        z[i] -= 0.05;
      }
    }
  }

  cached = {
    count,
    poseHint: asset.poseHint || 'generic',
    x,
    y,
    z,
    w,
    r,
    g,
    b,
    tag,
    isChair,
    leftEye: asset.features?.leftEye || { x: -0.2, y: -0.2 },
    rightEye: asset.features?.rightEye || { x: 0.1, y: -0.2 },
    starPeaks: asset.features?.starPeaks || [],
  };
  POSE_CACHE.set(asset, cached);
  return cached;
}

/**
 * 精致纤细 4 芒钻石星芒 (✦)：极薄光学微针，彻底告别廉价粗 "+" 剪贴画感
 */
export function drawCrispCrossFlare(ctx, x, y, radius, colorHex, alpha) {
  if (alpha <= 0.015 || radius <= 1.2) return;
  const rMain = radius;
  const tOuter = Math.max(0.55, radius * 0.072);
  const tInner = Math.max(0.32, radius * 0.036);

  // 外层彩色衍射针
  ctx.fillStyle = rgba(colorHex, clamp(alpha * 0.68, 0, 1));
  ctx.beginPath();
  ctx.moveTo(x - rMain, y);
  ctx.lineTo(x - tOuter, y - tOuter);
  ctx.lineTo(x, y - rMain);
  ctx.lineTo(x + tOuter, y - tOuter);
  ctx.lineTo(x + rMain, y);
  ctx.lineTo(x + tOuter, y + tOuter);
  ctx.lineTo(x, y + rMain);
  ctx.lineTo(x - tOuter, y + tOuter);
  ctx.closePath();
  ctx.fill();

  // 内层炽白锐利核
  const rCore = rMain * 0.58;
  ctx.fillStyle = rgba('#FFFFFF', clamp(alpha * 0.94, 0, 1));
  ctx.beginPath();
  ctx.moveTo(x - rCore, y);
  ctx.lineTo(x - tInner, y - tInner);
  ctx.lineTo(x, y - rCore);
  ctx.lineTo(x + tInner, y - tInner);
  ctx.lineTo(x + rCore, y);
  ctx.lineTo(x + tInner, y + tInner);
  ctx.lineTo(x, y + rCore);
  ctx.lineTo(x - tInner, y + tInner);
  ctx.closePath();
  ctx.fill();
}

/**
 * 投影单个 3D 点到屏幕（供驻留态真实 starPeaks 精准对齐 ✦ 星芒）
 */
function projectSinglePoint(px, py, pz, centerX, centerY, scale, cosY, sinY, cosX, sinX, cosZ, sinZ, flipSign) {
  const mx = px * flipSign;
  const x1 = mx * cosY + pz * sinY;
  const z1 = -mx * sinY + pz * cosY;
  const y1 = py * cosX - z1 * sinX;
  const z2 = py * sinX + z1 * cosX;
  const x2 = x1 * cosZ - y1 * sinZ;
  const y2 = x1 * sinZ + y1 * cosZ;
  const persp = 1480 / Math.max(220, 1480 + z2 * scale);
  return {
    x: centerX + x2 * scale * persp,
    y: centerY + y2 * scale * persp,
    persp,
  };
}

/**
 * 渲染 24,000 粒子多姿态星尘变幻核心函数（纯确定性 f(t)）
 */
export function renderStardustMorph(ctx, assetA, assetB, morphT = 0, opts = {}) {
  const poseA = compileStardustPose(assetA);
  const poseB = compileStardustPose(assetB || assetA);
  if (!poseA || !poseB) return null;

  const {
    t = 0,
    beat = { pulse: 0, bass: 0, mid: 0, high: 0, rms: 0 },
    centerX = 960,
    centerY = 540,
    scale = 430,
    alpha = 1.0,
    // 3D 运镜
    yaw = 0,
    pitch = 0,
    roll = 0,
    mirrorX = false,
    // 散射与流体丝带变形
    scatter = 0,
    morphSwirl = 1.0,
    vortexTwist = 2.6,
    eyeLead = 0.14,
    eyePersistence = 0.22,
    beatImpulse = 0.025,
    rimLift = 0,
    emberLift = 0,        // 向上飘散的金紫余烬（用于 Shot 8 chair 特写增色）
    // 真实星尘粒子径向冲击波（完全取代廉价平面几何圆圈！）
    shockWaves = null,    // [{ r, width, amp, glow }]
    // 特色电影级特效通道
    scanSweep = null,
    chairDissolve = 0,
    windWake = 0,
    shearRight = 0,
    inhale = 0,
    // Shot 9 示波器磁箍坍缩
    pinchAmount = 0,
    beamColorMix = 0,
    beamWaveAmp = 0,
    horizCollapse = 0,
    // 发光与星芒控制
    eyeGlowBoost = 1.0,
    flareDensity = 1.0,
    sizeScale = 1.0,
  } = opts;

  if (alpha <= 0.005) return null;

  const N = Math.min(poseA.count, poseB.count);
  const uRaw = clamp(morphT, 0, 1);
  const samePose = poseA === poseB || uRaw <= 0.0001;
  const fullB = uRaw >= 0.9999;

  const uBody = easeInOutCubic(uRaw);
  const uEye = smoothstep(0.03, Math.max(0.22, 1.0 - eyeLead), uRaw);
  const midBody = samePose || fullB ? 0 : Math.sin(uBody * Math.PI);
  const midEye = samePose || fullB ? 0 : Math.sin(uEye * Math.PI);
  const activePose = uBody < 0.5 ? poseA : poseB;
  const isSprintActive = activePose.poseHint === 'sprint';
  const vortexSign = vortexTwist >= 0 ? 1 : -1;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosX = Math.cos(pitch);
  const sinX = Math.sin(pitch);
  const cosZ = Math.cos(roll);
  const sinZ = Math.sin(roll);
  const flipSign = mirrorX ? -1 : 1;

  // 重置 4096 真彩分桶链表
  BUCKET_HEAD_DIM.fill(-1);
  BUCKET_HEAD_BRIGHT.fill(-1);
  let activeDimCount = 0;
  let activeBrightCount = 0;

  let flareCount = 0;
  const overallDisp = scatter + midBody * morphSwirl;
  const isSettled = overallDisp < 0.16 && pinchAmount < 0.15 && shearRight < 0.2;
  const maxScatterFlares = Math.min(18, Math.round(16 * flareDensity));

  let magSumX = 0;
  let magSumY = 0;
  let magCnt = 0;
  let goldSumX = 0;
  let goldSumY = 0;
  let goldCnt = 0;

  const pulse = beat.pulse || 0;
  const high = beat.high || 0;
  const rms = beat.rms || 0;

  const focal = 1480;
  const camZ = 1480;
  const pinchEase = easeInOutCubic(clamp(pinchAmount, 0, 1));
  const hCollapseEase = easeInOutCubic(clamp(horizCollapse, 0, 1));
  const hasScan = scanSweep && scanSweep.strength > 0.01;
  const scanX = hasScan ? scanSweep.x : 0;
  const scanStr = hasScan ? scanSweep.strength : 0;
  const scanW = hasScan ? (scanSweep.width || 0.26) : 0.26;
  const waveCount = shockWaves && shockWaves.length ? shockWaves.length : 0;

  const axArr = poseA.x;
  const ayArr = poseA.y;
  const azArr = poseA.z;
  const awArr = poseA.w;
  const arArr = poseA.r;
  const agArr = poseA.g;
  const abArr = poseA.b;
  const aChairArr = poseA.isChair;

  const bxArr = poseB.x;
  const byArr = poseB.y;
  const bzArr = poseB.z;
  const bwArr = poseB.w;
  const brArr = poseB.r;
  const bgArr = poseB.g;
  const bbArr = poseB.b;

  const t16 = t * 1.65;
  const t28 = t * 2.8;
  // 转场中段自动温和收拢尺度，配合渐近边界彻底杜绝飞出画面顶边！
  const morphContainmentScale = scale * (1 - clamp(midBody * 0.16, 0, 0.22));
  const ribbonStreakActive = overallDisp > 0.18 && pinchEase < 0.2;

  for (let i = 0; i < N; i++) {
    const isEye = i < 1200;
    const isStarBucket = i >= 1200 && i < 1800;
    const u = isEye ? uEye : uBody;

    // 1. 起点/终点插值
    let px;
    let py;
    let pz;
    let pw;
    let pr;
    let pg;
    let pb;

    if (samePose) {
      px = axArr[i];
      py = ayArr[i];
      pz = azArr[i];
      pw = awArr[i];
      pr = arArr[i];
      pg = agArr[i];
      pb = abArr[i];
    } else if (fullB) {
      px = bxArr[i];
      py = byArr[i];
      pz = bzArr[i];
      pw = bwArr[i];
      pr = brArr[i];
      pg = bgArr[i];
      pb = bbArr[i];
    } else {
      const invU = 1 - u;
      px = axArr[i] * invU + bxArr[i] * u;
      py = ayArr[i] * invU + byArr[i] * u;
      pz = azArr[i] * invU + bzArr[i] * u;
      pw = awArr[i] * invU + bwArr[i] * u;
      pr = arArr[i] * invU + brArr[i] * u;
      pg = agArr[i] * invU + bgArr[i] * u;
      pb = abArr[i] * invU + bbArr[i] * u;
    }

    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];

    // 2. 流体彩色星带旋涡变形（5 条连贯 3D 丝带 + 切向微丝，绝不变成无序白雪！）
    const localMid = isEye ? midEye : midBody;
    const baseDisp = (scatter + localMid * morphSwirl) * (isEye ? eyePersistence : 1.0);
    let velDx = 0;
    let velDy = 0;

    if (baseDisp > 0.002) {
      if (isEye) {
        // 双瞳保持高度凝聚，沿紧凑柔弧滑向目标眼位，绝不飞出画面顶边！
        const eyePull = clamp(baseDisp * 0.45, 0, 0.55);
        const ang = baseDisp * vortexSign * 0.55;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const rx = px * ca - py * sa;
        const ry = px * sa + py * ca;
        px = lerp(rx, rx * 0.65, eyePull) + (sA - 0.5) * baseDisp * 0.055;
        py = lerp(ry, ry * 0.58 - 0.04, eyePull) + (sB - 0.5) * baseDisp * 0.055;
        pz += (sC - 0.5) * baseDisp * 0.18;
      } else {
        const ribId = RIBBON_ID[i];
        const s = RIBBON_U[i]; // [0, 1] 沿旋臂由核心向外延展至羽化星尾（绝不闭合回原点！）
        const ribMix = clamp(baseDisp * 0.74, 0, 0.88);

        // 开放式 3D 银河阿基米德/对数旋臂 + 多频极光 Curl 波动（零奥运五环闭合椭圆！）
        const armBase = ribId * (TAU / 5) + (ribId % 2 === 0 ? 0.14 : -0.11);
        const sPow = Math.pow(s, 0.84);
        const spiralR = (0.09 + sPow * 0.90) * (isStarBucket ? 1.08 : 1.0);
        const spiralAngle =
          armBase + s * 3.55 * vortexSign + t16 * 0.68 * vortexSign + baseDisp * 0.52 * vortexSign;

        // 柔和三角/类高斯羽化色散（核心凝聚、尾梢如极光星雾自然飘散，零矩形硬边界！）
        const feather = (0.042 + s * s * 0.25) * (isStarBucket ? 1.25 : 1.0);
        const radJitter = (sA + sD - 1.0) * feather;
        const tanJitter = (sB + sC - 1.0) * feather * 0.9;
        const rFinal = Math.max(0.03, spiralR + radJitter);
        const angFinal = spiralAngle + tanJitter / Math.max(0.24, spiralR);

        // 多频极光旋度柔波，打破任何机械对称感
        const curlWaveX =
          (Math.sin(spiralAngle * 2.0 + s * 4.6 + t * 1.15) * 0.11 +
            Math.cos(s * 7.8 - t * 1.4 + ribId) * 0.05) *
          (0.25 + s * 0.95);
        const curlWaveY =
          (Math.cos(spiralAngle * 1.7 - s * 3.9 + t * 0.95) * 0.095 +
            Math.sin(s * 6.9 + t * 1.25 + ribId * 1.6) * 0.045) *
          (0.25 + s * 0.95);

        const rX = Math.cos(angFinal) * rFinal * 1.18 + curlWaveX;
        const rY = Math.sin(angFinal) * rFinal * 0.78 + curlWaveY;
        const rZ = Math.sin(s * 3.8 + ribId * 1.3 + t * 0.9) * 0.42 * s + (sC - 0.5) * 0.22;

        // 局部旋涡扭转 + 平滑融入开放式极光银河旋臂
        const twistAng = baseDisp * 0.95 * vortexSign * (0.35 + sA * 0.45);
        const ct = Math.cos(twistAng);
        const st = Math.sin(twistAng);
        const tx = px * ct - py * st;
        const ty = px * st + py * ct;

        px = lerp(tx, rX, ribMix);
        py = lerp(ty, rY, ribMix);
        pz = lerp(pz, rZ, ribMix);

        // 沿开放旋臂真实切线方向（径向微外扩 + 旋向切线）的流光微丝矢量
        const cosA = Math.cos(angFinal);
        const sinA = Math.sin(angFinal);
        velDx = (-sinA * 0.92 * vortexSign + cosA * 0.24) * ribMix;
        velDy = (cosA * 0.64 * vortexSign + sinA * 0.18) * ribMix;

        // 鲜活宝石级旋臂色系（电光紫 / 暮光靛 / 天青 / 瑰粉 / 暖金），尾梢渐隐融入深空
        const rCol = RIBBON_RGB[ribId];
        const tintAmt = ribMix * (0.44 + 0.12 * s);
        pr = pr + (rCol[0] - pr) * tintAmt;
        pg = pg + (rCol[1] - pg) * tintAmt;
        pb = pb + (rCol[2] - pb) * tintAmt;
      }
    }

    // 3. 真实星尘粒子径向冲击波位移（物理行波穿过发丝与轮廓，彻底取代平面几何圆！）
    let waveHighlight = 0;
    if (waveCount > 0 && !isEye) {
      const rad = Math.hypot(px, py) + 1e-4;
      for (let wIdx = 0; wIdx < waveCount; wIdx++) {
        const sw = shockWaves[wIdx];
        const dist = Math.abs(rad - sw.r);
        if (dist < sw.width) {
          const k = 1 - dist / sw.width;
          const gauss = k * k * (3 - 2 * k);
          const push = gauss * sw.amp;
          px += (px / rad) * push;
          py += (py / rad) * push;
          waveHighlight = Math.max(waveHighlight, gauss * sw.glow);
        }
      }
    }

    // 4. 轻盈微呼吸与外缘蓄力震颤 / 金紫升腾余烬
    const breathPhase = t * 2.1 + sD * TAU;
    const microAmp = (isEye ? 0.0009 : 0.0028) + pulse * beatImpulse * (isEye ? 0.12 : 0.55);
    px += Math.cos(breathPhase) * microAmp;
    py += Math.sin(breathPhase * 0.85) * microAmp;

    if (rimLift > 0.005 && !isEye) {
      const rad = Math.hypot(px, py);
      if (rad > 0.36 || sB > 0.64) {
        const liftFactor = rimLift * (0.3 + sA * 0.9);
        py -= liftFactor * 0.13;
        px += Math.sin(t * 24 + i * 0.07) * liftFactor * 0.04;
      }
    }

    if (emberLift > 0.005 && !isEye && sB > 0.88) {
      const cyc = (t * (0.38 + sA * 0.35) + sD) % 1;
      const lift = cyc * cyc * emberLift;
      py -= lift * 0.42;
      px += Math.sin(cyc * 5.2 + sA * TAU) * lift * 0.08;
      // 余烬略偏暖金/紫罗兰微光
      const warmEmber = sC > 0.48;
      pr = lerp(pr, warmEmber ? 255 : 176, lift * 0.65);
      pg = lerp(pg, warmEmber ? 196 : 112, lift * 0.65);
      pb = lerp(pb, warmEmber ? 82 : 255, lift * 0.65);
      pw *= 1 - cyc * 0.45;
    }

    // 5. Shot 5 呼吸跌落：木椅粒子率先升散，人物失重微浮
    if (chairDissolve > 0.005) {
      if (aChairArr[i] === 1) {
        const delay = sA * 0.35;
        const cp = smoothstep(delay, 0.95, chairDissolve);
        py -= cp * (0.40 + sB * 0.78);
        px += Math.sin(cp * 4.5 + sD * TAU) * cp * 0.20 + (sC - 0.5) * cp * 0.15;
        pz += (sC - 0.5) * cp * 0.4;
        pw *= 1 - cp * 0.52;
      } else {
        py -= chairDissolve * 0.05;
        if (sB > 0.86 && !isEye) {
          const emberCycle = (t * 0.42 + sD) % 1;
          py -= emberCycle * chairDissolve * 0.24;
          px += Math.sin(emberCycle * 6.0 + sA * TAU) * 0.032;
        }
      }
    }

    // 6. Shot 4 垂直发光数据幕水平剪切扫描
    let streakBoost = 0;
    if (hasScan) {
      const dist = Math.abs(px - scanX);
      if (dist < scanW) {
        const wave = 1 - dist / scanW;
        const waveSq = wave * wave;
        const dir = sA > 0.25 ? 1 : -1;
        px += dir * waveSq * scanStr * (0.11 + sB * 0.30);
        py += (sC - 0.5) * waveSq * scanStr * 0.025;
        streakBoost = Math.max(streakBoost, waveSq * scanStr * 6.8);
        const flash = waveSq * scanStr * 0.72;
        pr = pr + (92 - pr) * flash;
        pg = pg + (236 - pg) * flash;
        pb = pb + (255 - pb) * flash;
        pw = Math.min(1, pw + flash * 0.35);
      }
    }

    // 7. Shot 6 强鼓前空气动力右向撕裂 + 向心吸气
    if (shearRight > 0.005 && !isEye) {
      const pull = shearRight * (0.22 + sA * 1.05);
      px += pull * (0.24 + Math.max(0, px + 0.5) * 0.38);
      py += (sB - 0.5) * pull * 0.12 - pull * 0.03;
      streakBoost = Math.max(streakBoost, pull * 5.8);
    }
    if (inhale > 0.005) {
      const k = 1 - inhale * (isEye ? 0.14 : 0.32);
      px *= k;
      py *= k;
    }

    // 8. Shot 7–8 奔跑风洞速度尾流（仅外缘 ~9% 剥离向右拉丝，确保侧脸鼻唇、星袖与握拳轮廓极致清晰！）
    if (windWake > 0.005 && !isEye) {
      if (sB > 0.915 || (px > 0.44 && sB > 0.80)) {
        const life = (t * (1.35 + sA * 0.9) + sD) % 1;
        const shed = life * life * windWake;
        px += shed * (0.24 + sC * 0.48);
        py += Math.sin(life * 5.2 + sA * TAU) * shed * 0.045 - shed * 0.022;
        streakBoost = Math.max(streakBoost, shed * 5.4);
        pw *= 1 - life * 0.58;
      } else {
        px += Math.sin(t28 + py * 9.0 + sA * TAU) * 0.0025 * windWake;
      }
    }

    // 9. 3D 旋转与透视投影
    const mx = px * flipSign;
    const x1 = mx * cosY + pz * sinY;
    const z1 = -mx * sinY + pz * cosY;
    const y1 = py * cosX - z1 * sinX;
    const z2 = py * sinX + z1 * cosX;
    const x2 = x1 * cosZ - y1 * sinZ;
    const y2 = x1 * sinZ + y1 * cosZ;

    const effScale = morphContainmentScale;
    const dz = Math.max(220, camZ + z2 * effScale);
    const persp = focal / dz;

    let sx = centerX + x2 * effScale * persp;
    let sy = centerY + y2 * effScale * persp;

    // 变形/散射态渐近舞台边界保护：严防眼部与星带飞出顶栏或撞入两侧遥测轨！
    if (overallDisp > 0.04 && pinchEase < 0.2 && shearRight < 0.25) {
      const clampAmt = smoothstep(0.04, 0.26, overallDisp);
      const clampedX = softClampRange(sx, 316, 1604, 86);
      const clampedY = softClampRange(sy, 134, 926, 76);
      sx = lerp(sx, clampedX, clampAmt);
      sy = lerp(sy, clampedY, clampAmt);
    }

    // 10. Shot 9 示波器磁箍坍缩
    if (pinchEase > 0.001) {
      const nxBeam = clamp((sx - centerX) / 760, -1.15, 1.15);
      const targetSx = lerp(sx, centerX, hCollapseEase);
      sx = lerp(sx, targetSx, pinchEase);

      const env = Math.max(0, 1 - nxBeam * nxBeam * 0.75) * (1 - hCollapseEase * 0.96);
      const waveY =
        (Math.sin(nxBeam * 14.0 + t * 26.0) * 0.52 +
          Math.sin(nxBeam * 31.0 - t * 44.0) * 0.28 * (0.4 + high * 1.1) +
          Math.cos(nxBeam * 53.0 + t * 62.0) * 0.16 * (0.3 + rms)) *
        beamWaveAmp *
        env +
        (sC - 0.5) * (1 - pinchEase * 0.85) * 26;

      sy = lerp(sy, centerY + waveY, pinchEase);
      streakBoost = Math.max(streakBoost, pinchEase * (1 - hCollapseEase) * 4.2);
    }

    if (sx < -30 || sx > 1950 || sy < -30 || sy > 1110) continue;

    // 11. 保色相宝石级饱和度提纯 (×1.52 Chroma Boost, 比例亮度限幅，彻底杜绝发灰发白！)
    if (beamColorMix > 0.005) {
      const coreHot = pw > 0.76 || isEye || isStarBucket ? 1 : 0;
      const tr = coreHot ? 216 : 43;
      const tg = coreHot ? 255 : 255;
      const tb = coreHot ? 236 : (sA > 0.45 ? 128 : 230);
      pr = pr + (tr - pr) * beamColorMix;
      pg = pg + (tg - pg) * beamColorMix;
      pb = pb + (tb - pb) * beamColorMix;
    }

    // 真实径向冲击波经过时仅温和点亮色相，不漂白
    if (waveHighlight > 0.01) {
      const wBoost = 1 + waveHighlight * 0.32;
      pr *= wBoost;
      pg *= wBoost;
      pb *= wBoost;
    }

    if (isEye && beamColorMix < 0.75) {
      if (i < 600) {
        magSumX += sx;
        magSumY += sy;
        magCnt++;
      } else {
        goldSumX += sx;
        goldSumY += sy;
        goldCnt++;
      }
    }

    const luma = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
    const satMult = beamColorMix > 0.5 ? 1.15 : (isEye ? 1.42 : (isStarBucket ? 1.24 : 1.54));
    let cr = clamp(luma + (pr - luma) * satMult, 0, 255);
    let cg = clamp(luma + (pg - luma) * satMult, 0, 255);
    let cb = clamp(luma + (pb - luma) * satMult, 0, 255);

    // 比例提亮（以最大通道触顶为界，100% 锁住原画紫罗兰/深靛/天青/洋红/暖金宝石饱和度！）
    const twinkle = 0.86 + 0.14 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const targetLift = (pw > 0.62 ? 1.16 : 1.22) * twinkle;
    const maxCh = Math.max(cr, cg, cb, 1);
    const propScale = maxCh * targetLift > 255 ? 255 / maxCh : targetLift;
    const fr = cr * propScale;
    const fg = cg * propScale;
    const fb = cb * propScale;

    // 量化至 4,096 级精细真彩桶 (16 x 16 x 16)
    const qiR = Math.min(15, (fr + 8) >> 4);
    const qiG = Math.min(15, (fg + 8) >> 4);
    const qiB = Math.min(15, (fb + 8) >> 4);
    const colorBucket = (qiR << 8) | (qiG << 4) | qiB;

    // 精细微尘尺寸（24,000 点高密度下 0.9–2.1px 如钻石微雕，sprint 眼部更纤细防成团）
    const isBrightTier = isEye || isStarBucket || pw >= 0.58 || streakBoost > 1.8 || waveHighlight > 0.45;
    const sprintEyeFine = isEye && isSprintActive && isSettled ? 0.72 : 1.0;
    const baseSize = isBrightTier
      ? (1.35 + pw * 0.65 + (isEye ? 0.14 : 0)) * sizeScale * sprintEyeFine * clamp(persp, 0.78, 1.28)
      : (0.90 + pw * 0.48) * sizeScale * clamp(persp, 0.78, 1.28);

    const wPx = streakBoost > 0.2 ? baseSize + streakBoost : baseSize;
    const hPx = streakBoost > 1.5 ? Math.max(0.9, baseSize * 0.72) : baseSize;

    SCR_X[i] = sx - wPx * 0.5;
    SCR_Y[i] = sy - hPx * 0.5;
    SCR_W[i] = wPx;
    SCR_H[i] = hPx;
    SCR_DX[i] = ribbonStreakActive && !isEye && isBrightTier && sC > 0.62 ? velDx * 5.2 : 0;
    SCR_DY[i] = ribbonStreakActive && !isEye && isBrightTier && sC > 0.62 ? velDy * 5.2 : 0;

    if (isBrightTier) {
      if (BUCKET_HEAD_BRIGHT[colorBucket] === -1) {
        ACTIVE_BRIGHT_LIST[activeBrightCount++] = colorBucket;
      }
      NEXT_BRIGHT[i] = BUCKET_HEAD_BRIGHT[colorBucket];
      BUCKET_HEAD_BRIGHT[colorBucket] = i;
    } else {
      if (BUCKET_HEAD_DIM[colorBucket] === -1) {
        ACTIVE_DIM_LIST[activeDimCount++] = colorBucket;
      }
      NEXT_DIM[i] = BUCKET_HEAD_DIM[colorBucket];
      BUCKET_HEAD_DIM[colorBucket] = i;
    }

    // 12. 散射态限量精致彩芒 (仅 14–18 颗错落细腻彩星，彻底杜绝雪花式白 "+" 刷屏！)
    if (!isSettled && isStarBucket && flareCount < maxScatterFlares && (i % 19 === 0)) {
      const tw = 0.5 + 0.5 * Math.sin(t * TWINKLE_FREQ[i] * 1.1 + TWINKLE_PHASE[i]);
      if (tw > 0.42) {
        let tooClose = false;
        const minDistSq = 92 * 92;
        for (let k = 0; k < flareCount; k++) {
          const dxF = sx - FLARE_X[k];
          const dyF = sy - FLARE_Y[k];
          if (dxF * dxF + dyF * dyF < minDistSq) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          FLARE_X[flareCount] = sx;
          FLARE_Y[flareCount] = sy;
          FLARE_R[flareCount] = (4.5 + sA * 8.5 + pulse * 3.0) * (1 - hCollapseEase * 0.6);
          FLARE_A[flareCount] = (0.36 + tw * 0.46) * alpha;
          FLARE_KIND[flareCount] = beamColorMix > 0.5
            ? 5
            : (sB < 0.34 ? 4 : sB < 0.66 ? 1 : sB < 0.88 ? 3 : 2);
          flareCount++;
        }
      }
    }
  }

  // === RENDER PASS 1: Tier 0 细腻宝石色微星尘 (source-over，零漂白，纯黑高对比) ===
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha * 0.84, 0, 1);
  for (let bIdx = 0; bIdx < activeDimCount; bIdx++) {
    const bucket = ACTIVE_DIM_LIST[bIdx];
    ctx.fillStyle = COLOR_LUT[bucket];
    let p = BUCKET_HEAD_DIM[bucket];
    while (p !== -1) {
      ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_H[p]);
      p = NEXT_DIM[p];
    }
  }

  // === RENDER PASS 2: Tier 1 锐利轮廓珠、双瞳与星饰亮点 (全 source-over 锁住浓郁饱和度) ===
  ctx.globalAlpha = clamp(alpha * 0.98, 0, 1);
  for (let bIdx = 0; bIdx < activeBrightCount; bIdx++) {
    const bucket = ACTIVE_BRIGHT_LIST[bIdx];
    const col = COLOR_LUT[bucket];
    ctx.fillStyle = col;
    let p = BUCKET_HEAD_BRIGHT[bucket];
    if (ribbonStreakActive) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.15;
      let hasPath = false;
      while (p !== -1) {
        const dx = SCR_DX[p];
        const dy = SCR_DY[p];
        if (dx !== 0 || dy !== 0) {
          if (!hasPath) {
            ctx.beginPath();
            hasPath = true;
          }
          const x0 = SCR_X[p] + SCR_W[p] * 0.5;
          const y0 = SCR_Y[p] + SCR_H[p] * 0.5;
          ctx.moveTo(x0 - dx, y0 - dy);
          ctx.lineTo(x0 + dx, y0 + dy);
        } else {
          ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_H[p]);
        }
        p = NEXT_BRIGHT[p];
      }
      if (hasPath) ctx.stroke();
    } else {
      while (p !== -1) {
        ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_H[p]);
        p = NEXT_BRIGHT[p];
      }
    }
  }

  // === RENDER PASS 3: 选择性微光（仅紧致眼瞳柔光 + 真实星饰峰 ✦ 锐利钻石芒，绝不糊屏！）===
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1;

  const eyeGlowAlpha = clamp(alpha * eyeGlowBoost * (1 - beamColorMix * 0.85), 0, 1.35);
  let leftEyePos = null;
  let rightEyePos = null;

  if (magCnt > 0 && eyeGlowAlpha > 0.02) {
    const lx = magSumX / magCnt;
    const ly = magSumY / magCnt;
    leftEyePos = { x: lx, y: ly };
    const eyeR = (isSprintActive && isSettled ? 15 : 23 + pulse * 6) * clamp(scale / 440, 0.72, 1.25);
    stampGlow(ctx, lx, ly, eyeR * 1.35, PALETTE.eyeMagenta, clamp(0.22 * eyeGlowAlpha, 0, 0.45), true);
    stampGlow(ctx, lx, ly, eyeR * 0.36, '#FF8AC8', clamp(0.28 * eyeGlowAlpha, 0, 0.55), false);
    if (!isSprintActive && (eyeGlowBoost >= 1.15 || pulse > 0.55)) {
      drawCrispCrossFlare(
        ctx,
        lx,
        ly,
        (11 + pulse * 7) * clamp(eyeGlowBoost, 0.8, 1.5),
        PALETTE.eyeMagenta,
        clamp(0.46 * eyeGlowAlpha, 0, 0.82)
      );
    }
  }

  if (goldCnt > 0 && eyeGlowAlpha > 0.02 && !isSprintActive) {
    const rx = goldSumX / goldCnt;
    const ry = goldSumY / goldCnt;
    rightEyePos = { x: rx, y: ry };
    const eyeR = (23 + pulse * 6) * clamp(scale / 440, 0.72, 1.25);
    stampGlow(ctx, rx, ry, eyeR * 1.35, PALETTE.eyeGold, clamp(0.22 * eyeGlowAlpha, 0, 0.45), true);
    stampGlow(ctx, rx, ry, eyeR * 0.36, '#FFF0B8', clamp(0.28 * eyeGlowAlpha, 0, 0.55), false);
    if (eyeGlowBoost >= 1.15 || pulse > 0.55) {
      drawCrispCrossFlare(
        ctx,
        rx,
        ry,
        (11 + pulse * 7) * clamp(eyeGlowBoost, 0.8, 1.5),
        PALETTE.eyeGold,
        clamp(0.46 * eyeGlowAlpha, 0, 0.82)
      );
    }
  }

  // 驻留态：仅在原画真实提取的高光星饰峰 (starPeaks: 发夹星/袖口星/胸口星/靴星) 绘制精致 ✦ 钻石芒！
  if (isSettled && activePose.starPeaks && activePose.starPeaks.length > 0) {
    const peaks = activePose.starPeaks;
    const settledAlpha = clamp((1 - overallDisp / 0.16) * alpha, 0, 1);
    const peakCount = Math.min(peaks.length, Math.round(16 * flareDensity));
    for (let k = 0; k < peakCount; k++) {
      const pk = peaks[k];
      const proj = projectSinglePoint(
        pk.x,
        pk.y - chairDissolve * 0.05,
        -0.06,
        centerX,
        centerY,
        morphContainmentScale,
        cosY,
        sinY,
        cosX,
        sinX,
        cosZ,
        sinZ,
        flipSign
      );
      if (proj.x < 305 || proj.x > 1615 || proj.y < 60 || proj.y > 1010) continue;
      // 避开脸颊/眼眶中心，确保星芒精准落在发夹与星饰上
      if (leftEyePos && Math.hypot(proj.x - leftEyePos.x, proj.y - leftEyePos.y) < 34) continue;
      if (rightEyePos && Math.hypot(proj.x - rightEyePos.x, proj.y - rightEyePos.y) < 34) continue;

      const tw = 0.55 + 0.45 * Math.sin(t * (3.6 + (k % 5) * 1.15) + k * 1.9);
      const r = (6.5 + tw * 8.5 + pulse * 4.5 + high * 3.0) * (k < 3 ? 1.38 : 0.92);
      const col = k % 3 === 0 ? '#FFE082' : k % 3 === 1 ? '#D6B8FF' : '#96F0FF';
      drawCrispCrossFlare(ctx, proj.x, proj.y, r, col, clamp((0.42 + tw * 0.48) * settledAlpha, 0, 0.9));
      if (k < 4) {
        stampGlow(ctx, proj.x, proj.y, r * 0.65, col, 0.20 * settledAlpha * tw, false);
      }
    }
  } else {
    // 散射/旋涡态：绘制限量 14–18 颗错落彩芒
    for (let f = 0; f < flareCount; f++) {
      const fx = FLARE_X[f];
      const fy = FLARE_Y[f];
      const fr = FLARE_R[f];
      const fa = FLARE_A[f];
      const col = FLARE_COLORS[FLARE_KIND[f]];
      drawCrispCrossFlare(ctx, fx, fy, fr, col, fa);
    }
  }

  ctx.restore();

  return {
    leftEye: leftEyePos,
    rightEye: rightEyePos,
    renderedFlares: isSettled ? Math.min(activePose.starPeaks?.length || 0, 16) : flareCount,
  };
}
