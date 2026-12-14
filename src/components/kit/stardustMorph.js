/**
 * V5.5 确定性 24,000 粒子物理惯性星尘变幻引擎 (stardustMorph.js)
 * 核心升级（彻底消除机械匀速 lerp 与僵硬 5 瓣风车感）：
 *   - 绝对纯函数 f(t)，零 Math.random()，零帧间状态漂移，零每帧对象分配（全 TypedArray 复用）
 *   - 分层质量梯队滞后 (Per-Particle Stagger)：双瞳/面部核心率先精准锚定，躯干轮廓紧随收束，
 *     发梢/帽檐/猫尾/外缘微尘最后带着切向动量甩入落位
 *   - 解析二阶欠阻尼弹簧响应 (Underdamped Spring-Damper + Tangential Whip)：
 *     真实物理加速、5%–13% 惯性过冲 (Overshoot) 与阻尼回弹落位，且在起止边界精确 C1 收敛归零
 *   - 空间连续 3D Curl-Noise 流体丝带场：相邻粒子受一致气动力牵引，如发光丝绸/星雾群组滑行，
 *     彻底取代固定 5 条阿基米德螺线风车；保留原画紫/靛/青/粉/金宝石色相，绝不灰白漂洗
 *   - 真实快门速度拖尾 (True Finite-Difference Shutter Velocity Streaks)：
 *     通过 P(t) - P(t - dt) 计算真实瞬时速度，高速飞入拉出纤细彗尾、刹车减速平滑缩回星点、
 *     过冲回弹自然收束，彻底消除阈值硬开关断层
 *   - 驻留态次级空气流动惯性：外缘发丝/衣摆/猫尾保持轻柔气流行波与鼓点弹性回弹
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

// 预计算每个粒子的确定性物理种子（模块加载一次性计算，绝对不可变）
const SEED_A = new Float32Array(MAX_PTS);
const SEED_B = new Float32Array(MAX_PTS);
const SEED_C = new Float32Array(MAX_PTS);
const SEED_D = new Float32Array(MAX_PTS);
const SEED_E = new Float32Array(MAX_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_PTS);
const MASS_FACTOR = new Float32Array(MAX_PTS); // 0.65 (轻盈飘散) .. 1.40 (沉稳核心)

for (let i = 0; i < MAX_PTS; i++) {
  SEED_A[i] = hash1D(i, 5003);
  SEED_B[i] = hash1D(i, 5009);
  SEED_C[i] = hash1D(i, 5011);
  SEED_D[i] = hash1D(i, 5021);
  SEED_E[i] = hash1D(i, 5051);
  TWINKLE_FREQ[i] = 3.0 + hash1D(i, 5023) * 6.4;
  TWINKLE_PHASE[i] = hash1D(i, 5039) * TAU;
  MASS_FACTOR[i] = 0.68 + hash1D(i, 5059) * 0.72;
}

// 零每帧分配渲染暂存缓冲（单帧内写入并立即消费，不跨帧保留状态）
const SCR_X = new Float32Array(MAX_PTS);
const SCR_Y = new Float32Array(MAX_PTS);
const SCR_W = new Float32Array(MAX_PTS);
const SCR_H = new Float32Array(MAX_PTS);
const SCR_TX = new Float32Array(MAX_PTS); // 真实快门运动模糊尾迹向量 dx (指向尾端)
const SCR_TY = new Float32Array(MAX_PTS); // 真实快门运动模糊尾迹向量 dy (指向尾端)
const SCR_TALPHA = new Float32Array(MAX_PTS); // 尾迹不透明度权重 (0 = 无尾迹)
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
const FLARE_KIND = new Uint8Array(MAX_FLARES);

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
 * 柔和椭圆形舞台约束（彻底消除矩形撞墙硬边！仅对飞出主舞台椭圆的极少数离群粒子施加平滑径向回拉）
 */
function applyEllipticalSoftContain(sx, sy, cx, cy, rx, ry, amount) {
  if (amount <= 0.001) return null;
  const dx = sx - cx;
  const dy = sy - cy;
  const normR = Math.hypot(dx / rx, dy / ry);
  if (normR <= 0.86) return null;
  const excess = normR - 0.86;
  const targetR = 0.86 + 0.24 * (excess / (excess + 0.28));
  const ratio = lerp(1, targetR / normR, amount);
  TMP_CLAMP[0] = cx + dx * ratio;
  TMP_CLAMP[1] = cy + dy * ratio;
  return TMP_CLAMP;
}
const TMP_CLAMP = new Float32Array(2);

/**
 * 解析二阶欠阻尼弹簧阶跃响应 (纯函数，C1 平滑起步，中段真实物理过冲，p=1 精确锁定 1.000)
 */
function springStep(p, damp, freq) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const k = 1 - p;
  const taper = k * k * (1 + 2 * p);
  const env = Math.exp(-damp * p) * taper;
  const osc = Math.cos(freq * p) + (damp / freq) * Math.sin(freq * p);
  return 1 - env * osc;
}

/**
 * 解析切向惯性甩尾弧线包络 (p=0 归零，p≈0.30 达到丝带飞扬峰值，p≈0.72 越过目标并在 0.80 轻度反向甩尾过冲，p=1 精确归零)
 */
function tangentialWhip(p, freq = 4.42, damp = 1.38) {
  if (p <= 0 || p >= 1) return 0;
  const k = 1 - p;
  // sqrt(p)*p^0.35 避免高频 pow：用 p * Math.sqrt(p) 近似 p^1.5? 不，Math.pow(p, 0.85) 可用快速近似 p / (p^0.15) 或直接 Math.sqrt(p) * (0.45 + 0.55 * p)
  const rise = Math.sqrt(p) * (0.42 + 0.58 * p);
  const env = rise * k * k * Math.exp(-damp * p) * 10.2;
  return env * Math.sin(freq * p);
}

/**
 * 将提取出的 24,000 点云 JSON 编译为紧凑 TypedArray 姿态缓存（附加空间层次与惯性到达序列）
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
  const radNorm = new Float32Array(count);     // 距视觉核心归一化距离 [0, 1]（驱动次级风场摆动与到达先后）
  const staggerRank = new Float32Array(count); // 到达序列 [0, 1]：0=双瞳最先锁定，1=发梢/外缘最晚甩入
  const springDamp = new Float32Array(count);  // 个体阻尼系数（外缘欠阻尼更大 -> 明显甩尾过冲）
  const springFreq = new Float32Array(count);  // 个体固有角频率

  const isChairPose = asset.poseHint === 'chair';
  const leftEye = asset.features?.leftEye || { x: -0.18, y: -0.20 };
  const rightEye = asset.features?.rightEye || { x: 0.12, y: -0.20 };
  const coreX = (leftEye.x + rightEye.x) * 0.5;
  const coreY = (leftEye.y + rightEye.y) * 0.5 + 0.08;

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
    const coreDist = Math.hypot(px - coreX, (py - coreY) * 0.85);
    const rn = clamp(coreDist / 0.96, 0, 1);
    radNorm[i] = rn;

    const isEye = i < 1200;
    const isStar = i >= 1200 && i < 1800;

    if (ptag === 1 || ptag === 2 || isEye) {
      z[i] = -0.09 + (SEED_C[i] - 0.5) * 0.024;
      staggerRank[i] = 0.01 + SEED_A[i] * 0.09; // 双瞳最先落位（仅轻微弹性锁止）
      springDamp[i] = 4.35 + SEED_B[i] * 0.55;
      springFreq[i] = 4.50 + SEED_C[i] * 0.45;
    } else if (ptag === 3 || isStar) {
      z[i] = -0.06 + (SEED_C[i] - 0.5) * 0.04;
      staggerRank[i] = clamp(0.14 + rn * 0.44 + SEED_A[i] * 0.16, 0.10, 0.82);
      springDamp[i] = 3.10 + (1 - rn) * 0.85 + SEED_B[i] * 0.35;
      springFreq[i] = 5.05 + SEED_C[i] * 0.60;
    } else {
      z[i] = (rad * 0.22 - 0.10) + (SEED_C[i] - 0.5) * 0.11;
      // 明亮核心轮廓先到位，低权重微雾与外缘发梢/猫尾/衣摆滞后甩入
      const lightWeight = 1 - clamp(pw, 0, 1);
      const isTrailingWisp = SEED_E[i] > 0.82 ? 0.16 : 0;
      staggerRank[i] = clamp(0.10 + rn * 0.56 + lightWeight * 0.18 + SEED_A[i] * 0.12 + isTrailingWisp, 0.08, 1.0);
      // 越靠外缘、质量越轻，欠阻尼越明显（过冲 8%–13%）
      springDamp[i] = clamp(3.95 - rn * 1.45 - lightWeight * 0.35 + (MASS_FACTOR[i] - 1.0) * 0.45, 2.15, 4.35);
      springFreq[i] = clamp(4.75 + rn * 0.85 + SEED_B[i] * 0.55, 4.6, 6.2);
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
    radNorm,
    staggerRank,
    springDamp,
    springFreq,
    leftEye,
    rightEye,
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
 * 单粒子 3D 惯性运动学求值器（写入 out3 = Float32Array(3)，零每帧分配）
 * 被当前帧 t 与快门回溯帧 t - dtTrail 共享，从而精确求得真实瞬时速度拖尾！
 */
const TMP_CUR = new Float32Array(3);
const TMP_PREV = new Float32Array(3);

function evalInertialLocalPos(
  out,
  i,
  tEval,
  uMorphEval,
  formProgEval,
  scatterEval,
  poseA,
  poseB,
  samePose,
  fullB,
  hasFormation,
  formMode,
  formStrength,
  vortexSign,
  morphSwirl,
  eyePersistence,
  pulse,
  beatImpulse,
  rimLift,
  emberLift,
  chairDissolve,
  hasScan,
  scanX,
  scanStr,
  scanW,
  shearRight,
  inhale,
  windWake,
  shockWaves,
  waveCount
) {
  const isEye = i < 1200;
  const sA = SEED_A[i];
  const sB = SEED_B[i];
  const sC = SEED_C[i];
  const sD = SEED_D[i];
  const sE = SEED_E[i];

  const ax = poseA.x[i];
  const ay = poseA.y[i];
  const az = poseA.z[i];
  const bx = poseB.x[i];
  const by = poseB.y[i];
  const bz = poseB.z[i];

  const rankB = poseB.staggerRank[i];
  const dampB = poseB.springDamp[i];
  const freqB = poseB.springFreq[i];
  const rnB = poseB.radNorm[i];

  let px;
  let py;
  let pz;

  // === A. 虚无成型物理惯性 (Shot 2 bloom_in / Shot 7 wind_snap) ===
  if (hasFormation && formProgEval < 0.9995) {
    // 分层到达延迟：双瞳/核心先切入，外缘发梢/猫尾滞后 0.28..0.38 窗口飞入并轻度过冲！
    const maxDelay = isEye ? 0.08 : 0.34;
    const delay = rankB * maxDelay;
    const coreFastSpan = isEye ? 0.64 : Math.max(0.56, 1.0 - delay);
    const localP = clamp((formProgEval - delay) / coreFastSpan, 0, 1);

    // 解析二阶欠阻尼弹簧：0 -> 1.02..1.13 (过冲) -> 1.000
    const s = springStep(localP, dampB, freqB);
    const rem = 1 - s; // 注意：在过冲区间 rem < 0 (-0.02..-0.13)，自然产生越过目标后的惯性回弹！

    const tFlow = tEval * 1.45;
    if (formMode === 'wind_snap') {
      // 摇滚落点风洞甩入：沿弯曲气动弧线从左后方滑入，核心头部率先切出，长发/星袖拉出长流光彗尾并前冲微过冲
      const windArc = tangentialWhip(localP, 4.35, 1.38);
      const bowLag = Math.abs(by) * 0.24; // 弓形波阵面（绝非笔直垂直墙！）
      const startOffX = -(0.28 + rnB * 0.40 + bowLag + sA * 0.22) * formStrength * (isEye ? 0.36 : 1.0);
      const startOffY = (Math.sin(by * 3.4 + bx * 1.8) * 0.16 + (sC - 0.5) * 0.18) * formStrength * (isEye ? 0.25 : 1.0);
      const startOffZ = (0.28 - sD * 0.58) * formStrength;

      // 空间平滑 Curl 气旋扰动（相邻粒子结成连贯风带）
      const curlY = Math.sin(bx * 3.0 + by * 2.5 + tFlow) * 0.13 * formStrength * (isEye ? 0.18 : 1.0);
      const curlZ = Math.cos(bx * 2.5 - by * 2.9 + tFlow * 0.9) * 0.18 * formStrength;

      px = bx + startOffX * rem + Math.cos(by * 3.0 + tFlow) * 0.06 * windArc * formStrength;
      py = by + startOffY * rem + curlY * windArc;
      pz = bz + startOffZ * rem + curlZ * windArc;
    } else {
      // 'bloom_in'（Shot 2：承接 Shot 1 中心压缩光核 -> 1.23s 鼓点有机 3D 流体星雾绽放 -> 分层惯性弧线收拢）
      const rad = Math.hypot(bx, by) + 0.04;
      const baseAng = Math.atan2(by, bx);
      // 柔和饱满的 3D 体积星云分布（无中心空心甜甜圈洞、无过扩矩形撞墙！）
      const bloomRise = smoothstep(0.0, 0.26, formProgEval);
      const radialSpread = Math.pow(clamp(rad, 0.02, 1.2), 0.72) * 0.66 + (0.06 + sA * 0.26);
      const bloomRadius = lerp(0.10 + rad * 0.24, radialSpread, bloomRise) * formStrength;

      // 空间连贯的 3D Curl-Noise 涡旋偏移（以目标坐标为场源，保证同缕发丝/轮廓成团流动！）
      const swirlAngle =
        baseAng +
        vortexSign * (1.42 * rem + 0.42 * Math.sin(rad * 3.2 - tFlow * 0.85) * Math.abs(rem)) +
        (sB - 0.5) * 0.22 * Math.abs(rem);

      const curlWaveX =
        (Math.sin(by * 3.0 + tFlow + sC * 0.35) * 0.14 + Math.cos(bx * 2.6 - by * 2.1 + tFlow * 0.85) * 0.08) *
        (isEye ? 0.18 : 1.0);
      const curlWaveY =
        (Math.cos(bx * 2.8 - tFlow * 0.9 + sD * 0.35) * 0.13 + Math.sin(bx * 2.3 + by * 3.1 - tFlow * 0.75) * 0.07) *
        (isEye ? 0.18 : 1.0);
      const curlWaveZ = Math.sin(bx * 2.5 + by * 2.7 + tFlow * 0.95) * 0.36 + (sC - 0.5) * 0.28;

      if (isEye) {
        // 双瞳像两颗带弯弧拖尾的洋红/暖金流星率先滑入眼眶并轻度弹性锁死
        const eyeAng = baseAng + vortexSign * 0.85 * rem;
        const eyeOriginX = Math.cos(eyeAng) * (0.10 + rad * 0.46 * bloomRise);
        const eyeOriginY = Math.sin(eyeAng) * (0.10 + rad * 0.46 * bloomRise) - 0.04 * rem;
        px = bx * s + eyeOriginX * rem + curlWaveX * rem * 0.35;
        py = by * s + eyeOriginY * rem + curlWaveY * rem * 0.35;
        pz = bz * s + (sC - 0.5) * 0.14 * rem;
      } else {
        // 有机 3D 流体弧线收拢：内层星尘填满体积感，外层发丝/猫尾划出曼妙 S 形刹车曲线并轻度过冲贴回
        const originX = Math.cos(swirlAngle) * bloomRadius * 1.08 + curlWaveX * formStrength;
        const originY = Math.sin(swirlAngle) * bloomRadius * 0.86 + curlWaveY * formStrength;
        const originZ = curlWaveZ * formStrength;

        const whip = tangentialWhip(localP, 4.45, 1.42) * (0.14 + rnB * 0.22) * formStrength;
        const tangX = (-by / rad) * vortexSign;
        const tangY = (bx / rad) * vortexSign;

        px = bx * s + originX * rem + (tangX * 0.58 + curlWaveX * 0.48) * whip;
        py = by * s + originY * rem + (tangY * 0.52 + curlWaveY * 0.48) * whip;
        pz = bz * s + originZ * rem + curlWaveZ * 0.40 * whip;
      }
    }
  }
  // === B. 跨姿态惯性流体变形 (Pose A -> Pose B，零固定风车，纯 3D Curl 丝绸流线 + 分层滞后 + 过冲回弹) ===
  else if (!samePose && !fullB) {
    // 分层到达序列：双瞳与核心面部率先滑入锚定，躯干紧随，外缘发丝与星尘滞后甩尾落位
    const maxDelay = isEye ? 0.06 : 0.28;
    const delay = rankB * maxDelay;
    const span = isEye ? 0.68 : Math.max(0.58, 1.0 - delay);
    const localP = clamp((uMorphEval - delay) / span, 0, 1);

    // 1) 主位移：真实欠阻尼二阶弹簧（直线动量自带 2%–12% 过冲与阻尼回弹！）
    const s = springStep(localP, dampB, freqB);
    px = ax + (bx - ax) * s;
    py = ay + (by - ay) * s;
    pz = az + (bz - az) * s;

    // 2) 中段 3D Curl 流体动量弧线 + 末段切向甩尾过冲（相邻粒子结伴飞舞，呈现丝带质感！）
    const whip = tangentialWhip(localP, 4.42, 1.35);
    const arcScale = morphSwirl * (isEye ? eyePersistence * 1.15 : 1.0);

    if (Math.abs(whip) > 0.0005 && arcScale > 0.001) {
      // 以起终点空间中点作为 Curl 场坐标 -> 空间相邻粒子共享连贯流线！
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const mz = (az + bz) * 0.5;
      const rad = Math.hypot(mx, my) + 0.16;
      const tFlow = tEval * 1.35;

      // 无散度空间涡旋 + 多频气旋柔波（打破对称，形成有机星雾丝带）
      const tangX = (-my / rad) * vortexSign;
      const tangY = (mx / rad) * vortexSign;
      const w1 = Math.sin(my * 3.1 + mz * 2.0 + tFlow);
      const w2 = Math.cos(mx * 2.9 - mz * 2.2 + tFlow * 0.88);
      const w3 = Math.sin(mx * 4.2 + my * 3.6 - tFlow * 1.15);
      const w4 = Math.cos(my * 4.5 - mx * 3.1 + tFlow * 1.05);

      // 粒子个体质量引起微弱空气阻力分化（让每缕丝带边缘自然羽化拉丝，绝不变成生硬色块）
      const dragFeather = (0.78 + (1.4 - MASS_FACTOR[i]) * 0.42) * (0.75 + rnB * 0.45);
      const microSpread = (sA - 0.5) * 0.10 * (isEye ? 0.15 : 1.0);
      const microSpreadY = (sB - 0.5) * 0.10 * (isEye ? 0.15 : 1.0);

      // 起终点位移的垂直法向分力：即使两姿态距离短，粒子也会沿优美圆弧拐弯切入！
      const ddx = bx - ax;
      const ddy = by - ay;
      const perpX = -ddy * 0.48 * vortexSign;
      const perpY = ddx * 0.48 * vortexSign;

      const flowX = (tangX * (0.28 + 0.14 * w2) + w1 * 0.24 + w3 * 0.09 + perpX + microSpread) * dragFeather;
      const flowY = (tangY * (0.24 + 0.14 * w1) + w2 * 0.21 + w4 * 0.08 + perpY + microSpreadY) * dragFeather;
      const flowZ = (Math.sin(mx * 2.5 - my * 2.7 + tFlow * 0.92) * 0.38 + (sC - 0.5) * 0.24) * dragFeather;

      const amp = whip * arcScale * 0.50;
      px += flowX * amp;
      py += flowY * amp;
      pz += flowZ * amp;
    }

    // 附加鼓点散射扰动（如 Shot 3 / Shot 4 强鼓脉冲，仍由空间平滑 Curl 场驱动，绝不变雪花！）
    if (scatterEval > 0.002 && !isEye) {
      const tF = tEval * 1.9;
      const scAmp = scatterEval * 0.46 * (0.5 + rnB * 0.7);
      const scAng = Math.atan2(py, px) + vortexSign * (0.65 + sA * 0.35);
      px += (Math.cos(scAng) * 0.55 + Math.sin(py * 3.4 + tF) * 0.45) * scAmp;
      py += (Math.sin(scAng) * 0.48 + Math.cos(px * 3.2 - tF) * 0.42) * scAmp;
      pz += Math.sin(px * 2.8 + py * 2.8 + tF) * scAmp * 0.65;
    }
  }
  // === C. 驻留态基础坐标 (+ 兼容旧式独立 scatter 残余) ===
  else {
    if (fullB) {
      px = bx;
      py = by;
      pz = bz;
    } else {
      px = ax;
      py = ay;
      pz = az;
    }

    if (scatterEval > 0.002) {
      const tF = tEval * 1.65;
      const scScale = scatterEval * (isEye ? eyePersistence * 0.55 : 0.68);
      const rad = Math.hypot(px, py) + 0.12;
      const ang = Math.atan2(py, px) + vortexSign * scScale * 1.15;
      const curlX = Math.sin(py * 3.2 + tF) * 0.24 + (sA - 0.5) * 0.10;
      const curlY = Math.cos(px * 3.0 - tF) * 0.22 + (sB - 0.5) * 0.10;
      px = lerp(px, Math.cos(ang) * (rad + scScale * 0.24) + curlX, clamp(scScale, 0, 0.9));
      py = lerp(py, Math.sin(ang) * (rad + scScale * 0.20) + curlY, clamp(scScale, 0, 0.9));
      pz += (Math.sin(px * 2.6 + py * 2.6 + tF) * 0.32 + (sC - 0.5) * 0.18) * scScale;
    }
  }

  // === D. 真实星尘粒子径向冲击波位移（物理行波穿过发丝与轮廓）===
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
      }
    }
  }

  // === E. 驻留态次级空气流动惯性（外缘发丝/帽檐/猫尾柔和行波 + 鼓点弹性呼吸，核心眼脸稳如磐石）===
  const breathPhase = tEval * 2.0 + sD * TAU;
  const microAmp = (isEye ? 0.0007 : 0.0022) + pulse * beatImpulse * (isEye ? 0.08 : 0.42);
  px += Math.cos(breathPhase) * microAmp;
  py += Math.sin(breathPhase * 0.85) * microAmp;

  if (!isEye && rnB > 0.28) {
    const swayW = smoothstep(0.28, 0.92, rnB) * (1.28 - MASS_FACTOR[i] * 0.42);
    // 空间连续行波：让发丝/裙摆/猫尾像悬浮在深空微风里轻轻荡漾
    const wavePhase = tEval * 1.85 - py * 3.1 + px * 1.4;
    const pulseKick = pulse * 0.011 * swayW;
    const rad = Math.hypot(px, py) + 0.05;
    px += Math.sin(wavePhase) * 0.0085 * swayW + (px / rad) * pulseKick;
    py += Math.cos(wavePhase * 0.82 + 0.6) * 0.0068 * swayW + (py / rad) * pulseKick * 0.7;
  }

  if (rimLift > 0.005 && !isEye) {
    const rad = Math.hypot(px, py);
    if (rad > 0.36 || sB > 0.64) {
      const liftFactor = rimLift * (0.3 + sA * 0.9);
      py -= liftFactor * 0.13;
      px += Math.sin(tEval * 18 + py * 6.5 + sC * 2.0) * liftFactor * 0.042;
    }
  }

  if (emberLift > 0.005 && !isEye && sB > 0.88) {
    const cyc = ((tEval * (0.38 + sA * 0.35) + sD) % 1 + 1) % 1;
    const lift = cyc * cyc * emberLift;
    py -= lift * 0.42;
    px += Math.sin(cyc * 5.2 + sA * TAU) * lift * 0.08;
  }

  // === F. Shot 5 呼吸跌落：木椅粒子率先升散，人物失重微浮 ===
  if (chairDissolve > 0.005) {
    if (poseA.isChair[i] === 1) {
      const delay = sA * 0.35;
      const cp = smoothstep(delay, 0.95, chairDissolve);
      py -= cp * (0.40 + sB * 0.78);
      px += Math.sin(cp * 4.5 + sD * TAU) * cp * 0.20 + (sC - 0.5) * cp * 0.15;
      pz += (sC - 0.5) * cp * 0.4;
    } else {
      py -= chairDissolve * 0.05;
      if (sB > 0.86 && !isEye) {
        const emberCycle = ((tEval * 0.42 + sD) % 1 + 1) % 1;
        py -= emberCycle * chairDissolve * 0.24;
        px += Math.sin(emberCycle * 6.0 + sA * TAU) * 0.032;
      }
    }
  }

  // === G. Shot 4 垂直发光数据幕水平剪切扫描（带尾流欠阻尼回弹惯性！）===
  if (hasScan) {
    const deltaX = px - scanX;
    // 前沿陡峭、尾迹拖长（激光扫过之后粒子带惯性向后弹起再震荡回位）
    if (deltaX < scanW * 0.65 && deltaX > -scanW * 2.2) {
      const wakeU = deltaX >= 0
        ? 1 - deltaX / (scanW * 0.65)
        : Math.exp(deltaX / (scanW * 0.72));
      const osc = deltaX < 0 ? Math.cos((deltaX / scanW) * 5.2) : 1;
      const dir = sA > 0.25 ? 1 : -1;
      const disp = wakeU * wakeU * scanStr * osc;
      px += dir * disp * (0.09 + sB * 0.26);
      py += (sC - 0.5) * wakeU * scanStr * 0.028;
    }
  }

  // === H. Shot 6 强鼓前空气动力右向撕裂 + 向心吸气 ===
  if (shearRight > 0.005 && !isEye) {
    const pull = shearRight * (0.22 + sA * 1.05);
    px += pull * (0.24 + Math.max(0, px + 0.5) * 0.38);
    py += (sB - 0.5) * pull * 0.12 - pull * 0.03;
  }
  if (inhale > 0.005) {
    const k = 1 - inhale * (isEye ? 0.14 : 0.32);
    px *= k;
    py *= k;
  }

  // === I. Shot 7–8 奔跑风洞速度尾流（仅外缘 ~9% 剥离向右拉丝，确保侧脸鼻唇与星袖极致清晰！）===
  if (windWake > 0.005 && !isEye) {
    if (sB > 0.915 || (px > 0.44 && sB > 0.80)) {
      const life = ((tEval * (1.35 + sA * 0.9) + sD) % 1 + 1) % 1;
      const shed = life * life * windWake;
      px += shed * (0.24 + sC * 0.48);
      py += Math.sin(life * 5.2 + sA * TAU) * shed * 0.045 - shed * 0.022;
    } else {
      px += Math.sin(tEval * 2.8 + py * 9.0 + sA * TAU) * 0.0025 * windWake;
    }
  }

  out[0] = px;
  out[1] = py;
  out[2] = pz;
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
    // 物理惯性成型与变形参数
    scatter = 0,
    morphSwirl = 1.0,
    morphRate = 0.72,      // 1 / morphDuration，用于真实快门速度回溯
    formation = null,      // { progress, rate, mode: 'bloom_in' | 'wind_snap', strength }
    vortexTwist = 2.6,
    eyePersistence = 0.22,
    beatImpulse = 0.024,
    rimLift = 0,
    emberLift = 0,
    shockWaves = null,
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
    trailGain = 1.0,       // 快门速度拖尾增益
  } = opts;

  if (alpha <= 0.005) return null;

  const N = Math.min(poseA.count, poseB.count);
  const uRaw = clamp(morphT, 0, 1);
  const samePose = poseA === poseB || uRaw <= 0.0001;
  const fullB = uRaw >= 0.9999;

  const hasFormation = Boolean(formation && formation.progress < 0.9995);
  const formProg = hasFormation ? clamp(formation.progress, 0, 1) : 1;
  const formRate = hasFormation ? (formation.rate || 0.85) : 0;
  const formMode = hasFormation ? (formation.mode || 'bloom_in') : 'bloom_in';
  const formStrength = hasFormation ? (formation.strength ?? 1.0) : 1.0;

  const activePose = hasFormation ? poseB : (uRaw < 0.5 ? poseA : poseB);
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
  const formDisp = hasFormation ? Math.pow(1 - formProg, 1.35) * formStrength : 0;
  const midMorph = samePose || fullB ? 0 : Math.sin(uRaw * Math.PI);
  const overallDisp = scatter + midMorph * morphSwirl + formDisp;
  const isSettled = overallDisp < 0.14 && pinchAmount < 0.15 && shearRight < 0.2;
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
  const hasScan = Boolean(scanSweep && scanSweep.strength > 0.01);
  const scanX = hasScan ? scanSweep.x : 0;
  const scanStr = hasScan ? scanSweep.strength : 0;
  const scanW = hasScan ? (scanSweep.width || 0.26) : 0.26;
  const waveCount = shockWaves && shockWaves.length ? shockWaves.length : 0;

  // 真实快门回溯步长 (约 1/38s ≈ 26ms，电影 180° 快门质感；仅在存在动态运动时启用，极致省算力)
  const dtTrail = 1 / 38;
  const needVelocityTrail =
    trailGain > 0.05 &&
    (hasFormation || (!samePose && !fullB) || scatter > 0.015 || shearRight > 0.03 || windWake > 0.1 || hasScan || pinchEase > 0.05);
  const uMorphPrev = clamp(uRaw - morphRate * dtTrail, 0, 1);
  const formProgPrev = hasFormation ? clamp(formProg - formRate * dtTrail, 0, 1) : 1;
  const tPrev = Math.max(0, t - dtTrail);
  const scanXPrev = hasScan ? scanX - (scanSweep.velX || 1.25) * dtTrail : 0;

  const awArr = poseA.w;
  const arArr = poseA.r;
  const agArr = poseA.g;
  const abArr = poseA.b;
  const aChairArr = poseA.isChair;
  const bwArr = poseB.w;
  const brArr = poseB.r;
  const bgArr = poseB.g;
  const bbArr = poseB.b;

  // 转场中段温和收拢尺度，配合柔和椭圆舞台约束彻底杜绝矩形撞墙与飞出顶边！
  const morphContainmentScale = scale * (1 - clamp((midMorph + formDisp * 0.55) * 0.12, 0, 0.18));
  const isWindSnap = hasFormation && formMode === 'wind_snap';
  const stageClampAmt =
    !isWindSnap && overallDisp > 0.04 && pinchEase < 0.2 && shearRight < 0.25
      ? smoothstep(0.04, 0.30, overallDisp)
      : 0;

  for (let i = 0; i < N; i++) {
    const isEye = i < 1200;
    const isStarBucket = i >= 1200 && i < 1800;

    // 1. 当前时刻 3D 惯性局部坐标求值
    evalInertialLocalPos(
      TMP_CUR,
      i,
      t,
      uRaw,
      formProg,
      scatter,
      poseA,
      poseB,
      samePose,
      fullB,
      hasFormation,
      formMode,
      formStrength,
      vortexSign,
      morphSwirl,
      eyePersistence,
      pulse,
      beatImpulse,
      rimLift,
      emberLift,
      chairDissolve,
      hasScan,
      scanX,
      scanStr,
      scanW,
      shearRight,
      inhale,
      windWake,
      shockWaves,
      waveCount
    );

    const px = TMP_CUR[0];
    const py = TMP_CUR[1];
    const pz = TMP_CUR[2];

    // 2. 色彩与权重插值（严格保持原画宝石色相，绝不涂成 5 色风车块！）
    let pw;
    let pr;
    let pg;
    let pb;
    if (samePose || hasFormation) {
      pw = bwArr[i];
      pr = brArr[i];
      pg = bgArr[i];
      pb = bbArr[i];
    } else if (fullB) {
      pw = bwArr[i];
      pr = brArr[i];
      pg = bgArr[i];
      pb = bbArr[i];
    } else {
      const rank = poseB.staggerRank[i];
      const uCol = smoothstep(rank * 0.22, 1.0 - (1 - rank) * 0.12, uRaw);
      const invU = 1 - uCol;
      pw = awArr[i] * invU + bwArr[i] * uCol;
      pr = arArr[i] * invU + brArr[i] * uCol;
      pg = agArr[i] * invU + bgArr[i] * uCol;
      pb = abArr[i] * invU + bbArr[i] * uCol;
    }

    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];

    // 额外材质视觉反馈（余烬暖光 / 木椅渐隐 / 扫描青闪 / 尾流衰减）
    if (emberLift > 0.005 && !isEye && sB > 0.88) {
      const cyc = ((t * (0.38 + sA * 0.35) + sD) % 1 + 1) % 1;
      const lift = cyc * cyc * emberLift;
      const warmEmber = sC > 0.48;
      pr = lerp(pr, warmEmber ? 255 : 176, lift * 0.65);
      pg = lerp(pg, warmEmber ? 196 : 112, lift * 0.65);
      pb = lerp(pb, warmEmber ? 82 : 255, lift * 0.65);
      pw *= 1 - cyc * 0.45;
    }

    if (chairDissolve > 0.005 && aChairArr[i] === 1) {
      const cp = smoothstep(sA * 0.35, 0.95, chairDissolve);
      pw *= 1 - cp * 0.52;
    }

    let streakBoost = 0;
    if (hasScan) {
      const deltaX = px - scanX;
      if (deltaX < scanW * 0.65 && deltaX > -scanW * 1.6) {
        const wakeU = deltaX >= 0 ? 1 - deltaX / (scanW * 0.65) : Math.exp(deltaX / (scanW * 0.62));
        const flash = wakeU * wakeU * scanStr * 0.72;
        pr = pr + (92 - pr) * flash;
        pg = pg + (236 - pg) * flash;
        pb = pb + (255 - pb) * flash;
        pw = Math.min(1, pw + flash * 0.35);
      }
    }

    if (windWake > 0.005 && !isEye && (sB > 0.915 || (px > 0.44 && sB > 0.80))) {
      const life = ((t * (1.35 + sA * 0.9) + sD) % 1 + 1) % 1;
      pw *= 1 - life * 0.58;
      streakBoost = Math.max(streakBoost, life * life * windWake * 4.8);
    }

    let waveHighlight = 0;
    if (waveCount > 0 && !isEye) {
      const rad = Math.hypot(px, py) + 1e-4;
      for (let wIdx = 0; wIdx < waveCount; wIdx++) {
        const sw = shockWaves[wIdx];
        const dist = Math.abs(rad - sw.r);
        if (dist < sw.width) {
          const k = 1 - dist / sw.width;
          const gauss = k * k * (3 - 2 * k);
          waveHighlight = Math.max(waveHighlight, gauss * sw.glow);
        }
      }
    }

    // 3. 3D 旋转与透视投影 (当前帧)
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

    if (stageClampAmt > 0.001) {
      const clamped = applyEllipticalSoftContain(sx, sy, 960, 526, 615, 388, stageClampAmt);
      if (clamped) {
        sx = clamped[0];
        sy = clamped[1];
      }
    }

    // 风洞高速切入时在左侧 FOC 遥测轨边缘自然羽化隐现，绝不挤压成直线墙！
    if (isWindSnap && sx < 328) {
      if (sx < 292 || sA > (sx - 292) / 36) continue;
    }

    // 4. 真实快门瞬时速度矢量 (P(t) - P(t - dtTrail)) -> 丝滑运动模糊微丝！
    let tailDx = 0;
    let tailDy = 0;
    let tailAlpha = 0;

    if (needVelocityTrail && pinchEase < 0.25) {
      evalInertialLocalPos(
        TMP_PREV,
        i,
        tPrev,
        uMorphPrev,
        formProgPrev,
        scatter,
        poseA,
        poseB,
        samePose,
        fullB,
        hasFormation,
        formMode,
        formStrength,
        vortexSign,
        morphSwirl,
        eyePersistence,
        pulse,
        beatImpulse,
        rimLift,
        emberLift,
        chairDissolve,
        hasScan,
        scanXPrev,
        scanStr,
        scanW,
        shearRight,
        inhale,
        windWake,
        shockWaves,
        waveCount
      );

      const pmx = TMP_PREV[0] * flipSign;
      const ppy = TMP_PREV[1];
      const ppz = TMP_PREV[2];
      const px1 = pmx * cosY + ppz * sinY;
      const pz1 = -pmx * sinY + ppz * cosY;
      const py1 = ppy * cosX - pz1 * sinX;
      const pz2 = ppy * sinX + pz1 * cosX;
      const px2 = px1 * cosZ - py1 * sinZ;
      const py2 = px1 * sinZ + py1 * cosZ;
      const pPersp = focal / Math.max(220, camZ + pz2 * effScale);
      let prevSx = centerX + px2 * effScale * pPersp;
      let prevSy = centerY + py2 * effScale * pPersp;

      if (stageClampAmt > 0.001) {
        const prevClamped = applyEllipticalSoftContain(prevSx, prevSy, 960, 526, 615, 388, stageClampAmt);
        if (prevClamped) {
          prevSx = prevClamped[0];
          prevSy = prevClamped[1];
        }
      }

      // 速度矢量：从当前头部指向过去尾端 (prev - cur)
      const vdx = prevSx - sx;
      const vdy = prevSy - sy;
      const speedPx = Math.hypot(vdx, vdy);

      // 超过 1.35px 位移即自然平滑拉出彗尾，绝无硬阈值跳变！
      if (speedPx > 1.35 && speedPx < 220) {
        const effGain = trailGain * (isEye ? 0.58 : (isStarBucket ? 1.15 : 0.98));
        // 柔和双曲限幅：高速上限 ~24px，低速线性渐缩归零
        const rawLen = (speedPx - 1.35) * 1.12 * effGain;
        const clampedLen = rawLen / (1 + rawLen * 0.038);
        const invSpd = clampedLen / speedPx;
        tailDx = vdx * invSpd;
        tailDy = vdy * invSpd;
        tailAlpha = clamp((speedPx - 1.35) / 8.5, 0, 1);

        // 高速飞行粒子略微注入流光能量感（依然锁定原色相）
        const kineticGlow = tailAlpha * 0.16;
        pw = Math.min(1, pw + kineticGlow);
      }
    }

    // 5. Shot 9 示波器磁箍坍缩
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

    // 6. 保色相宝石级饱和度提纯 (×1.52 Chroma Boost, 比例亮度限幅，彻底杜绝发灰发白！)
    if (beamColorMix > 0.005) {
      const coreHot = pw > 0.76 || isEye || isStarBucket ? 1 : 0;
      const tr = coreHot ? 216 : 43;
      const tg = coreHot ? 255 : 255;
      const tb = coreHot ? 236 : (sA > 0.45 ? 128 : 230);
      pr = pr + (tr - pr) * beamColorMix;
      pg = pg + (tg - pg) * beamColorMix;
      pb = pb + (tb - pb) * beamColorMix;
    }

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
    const cr = clamp(luma + (pr - luma) * satMult, 0, 255);
    const cg = clamp(luma + (pg - luma) * satMult, 0, 255);
    const cb = clamp(luma + (pb - luma) * satMult, 0, 255);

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
    const isBrightTier = isEye || isStarBucket || pw >= 0.58 || streakBoost > 1.8 || waveHighlight > 0.45 || tailAlpha > 0.42;
    const sprintEyeFine = isEye && isSprintActive && isSettled ? 0.72 : 1.0;
    const baseSize = isBrightTier
      ? (1.32 + pw * 0.65 + (isEye ? 0.14 : 0)) * sizeScale * sprintEyeFine * clamp(persp, 0.78, 1.28)
      : (0.88 + pw * 0.48) * sizeScale * clamp(persp, 0.78, 1.28);

    const wPx = streakBoost > 0.2 ? baseSize + streakBoost : baseSize;
    const hPx = streakBoost > 1.5 ? Math.max(0.9, baseSize * 0.72) : baseSize;

    SCR_X[i] = sx - wPx * 0.5;
    SCR_Y[i] = sy - hPx * 0.5;
    SCR_W[i] = wPx;
    SCR_H[i] = hPx;
    SCR_TX[i] = tailDx;
    SCR_TY[i] = tailDy;
    SCR_TALPHA[i] = tailAlpha;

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

    // 7. 散射/飞行态限量精致彩芒 (仅 14–18 颗错落细腻彩星，彻底杜绝雪花式白 "+" 刷屏！)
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

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // === RENDER PASS 0: 真实快门运动模糊尾迹层 (半透明纤细流光丝，仅对高速移动粒子绘制) ===
  if (needVelocityTrail && pinchEase < 0.25) {
    ctx.lineCap = 'round';
    // 0a. 微尘层柔和拖尾 (约 40% 透明度，营造丝绸般星雾流动感)
    ctx.globalAlpha = clamp(alpha * 0.38, 0, 1);
    ctx.lineWidth = 0.95;
    for (let bIdx = 0; bIdx < activeDimCount; bIdx++) {
      const bucket = ACTIVE_DIM_LIST[bIdx];
      let p = BUCKET_HEAD_DIM[bucket];
      let hasPath = false;
      while (p !== -1) {
        if (SCR_TALPHA[p] > 0.18) {
          if (!hasPath) {
            ctx.strokeStyle = COLOR_LUT[bucket];
            ctx.beginPath();
            hasPath = true;
          }
          const hx = SCR_X[p] + SCR_W[p] * 0.5;
          const hy = SCR_Y[p] + SCR_H[p] * 0.5;
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx + SCR_TX[p], hy + SCR_TY[p]);
        }
        p = NEXT_DIM[p];
      }
      if (hasPath) ctx.stroke();
    }

    // 0b. 亮珠/轮廓层清晰彗尾 (约 62% 透明度，保留饱满宝石色泽与尖锐头部)
    ctx.globalAlpha = clamp(alpha * 0.62, 0, 1);
    ctx.lineWidth = 1.25;
    for (let bIdx = 0; bIdx < activeBrightCount; bIdx++) {
      const bucket = ACTIVE_BRIGHT_LIST[bIdx];
      let p = BUCKET_HEAD_BRIGHT[bucket];
      let hasPath = false;
      while (p !== -1) {
        if (SCR_TALPHA[p] > 0.08) {
          if (!hasPath) {
            ctx.strokeStyle = COLOR_LUT[bucket];
            ctx.beginPath();
            hasPath = true;
          }
          const hx = SCR_X[p] + SCR_W[p] * 0.5;
          const hy = SCR_Y[p] + SCR_H[p] * 0.5;
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx + SCR_TX[p], hy + SCR_TY[p]);
        }
        p = NEXT_BRIGHT[p];
      }
      if (hasPath) ctx.stroke();
    }
  }

  // === RENDER PASS 1: Tier 0 细腻宝石色微星尘核 (source-over，零漂白，纯黑高对比) ===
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

  // === RENDER PASS 2: Tier 1 锐利轮廓珠、双瞳与星饰亮点核 (全 source-over 锁住浓郁饱和度) ===
  ctx.globalAlpha = clamp(alpha * 0.98, 0, 1);
  for (let bIdx = 0; bIdx < activeBrightCount; bIdx++) {
    const bucket = ACTIVE_BRIGHT_LIST[bIdx];
    ctx.fillStyle = COLOR_LUT[bucket];
    let p = BUCKET_HEAD_BRIGHT[bucket];
    while (p !== -1) {
      ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_H[p]);
      p = NEXT_BRIGHT[p];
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
    const settledAlpha = clamp((1 - overallDisp / 0.14) * alpha, 0, 1);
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
    // 散射/飞行态：绘制限量 14–18 颗错落彩芒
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
