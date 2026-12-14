/**
 * V7.0 Scene 1 单一 24,000 粒子团 × 3D 走廊空间飞行变幻引擎 (stardustCorridor.js)
 * 纯函数确定性 3D 渲染管线（零 Math.random()、零每帧对象分配、任意 seek 逐像素一致）：
 *   - 整段 29.74s 仅存在唯一一团 24,000 颗星尘粒子（严格共享 600 左瞳 + 600 右瞳 + 600 星峰 + 22,200 Hilbert 主体协议）
 *   - 粒子团在真实 3D 走廊空间内逐站停驻（站 1 中景迈步回眸 -> 站 2 左侧指星 -> 站 3 右侧蹲下拾星 -> 站 4 正中坐椅）
 *   - 转场时同一团粒子按外缘优先剥离、双瞳彗星领航，在 3D 空间内超车/横扫/螺旋冲刺，再以欠阻尼弹簧过冲急刹凝结成下一尊雕塑
 *   - 真实 3D 快门速度微丝拖尾 (P(t) - P(t - dt))：飞行时拉出丝绸流光彗尾，急刹停驻瞬间自动收束为 stardust_chair 同款钻石微雕点！
 *   - 末段 (27.07s–29.74s) 同一团 24,000 粒子无缝磁箍坍缩为翠绿示波器光点，1:1 交接 Scene 2！
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';
import { drawCrispCrossFlare } from './stardustMorph.js';

const MAX_CLOUD_PTS = 24000;
const BUCKET_COUNT = 4096;

// 预烘焙 4,096 级真彩查找表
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

// 预计算确定性种子（零每帧分配）
const SEED_A = new Float32Array(MAX_CLOUD_PTS);
const SEED_B = new Float32Array(MAX_CLOUD_PTS);
const SEED_C = new Float32Array(MAX_CLOUD_PTS);
const SEED_D = new Float32Array(MAX_CLOUD_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_CLOUD_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_CLOUD_PTS);

for (let i = 0; i < MAX_CLOUD_PTS; i++) {
  SEED_A[i] = hash1D(i, 8101);
  SEED_B[i] = hash1D(i, 8111);
  SEED_C[i] = hash1D(i, 8117);
  SEED_D[i] = hash1D(i, 8123);
  TWINKLE_FREQ[i] = 2.8 + hash1D(i, 8147) * 5.8;
  TWINKLE_PHASE[i] = hash1D(i, 8161) * TAU;
}

// 3D 走廊体积深空星尘流（2,400 颗环境微尘，锚定摄像机推进速度与走廊空间尺度）
const AMBIENT_COUNT = 2400;
const AMB_X = new Float32Array(AMBIENT_COUNT);
const AMB_Y = new Float32Array(AMBIENT_COUNT);
const AMB_Z = new Float32Array(AMBIENT_COUNT);
const AMB_SPD = new Float32Array(AMBIENT_COUNT);
const AMB_COL = new Uint8Array(AMBIENT_COUNT);
const AMB_SZ = new Float32Array(AMBIENT_COUNT);
const AMB_PALETTE = ['#9E78FF', '#5D8AFF', '#5CE8FF', '#F2F6FF', '#FF5EB2', '#FFD26A'];

for (let i = 0; i < AMBIENT_COUNT; i++) {
  const ring = hash1D(i, 9001);
  const ang = hash1D(i, 9007) * TAU;
  const r = 0.30 + Math.pow(ring, 0.72) * 3.95;
  AMB_X[i] = Math.cos(ang) * r * 1.38;
  AMB_Y[i] = Math.sin(ang) * r * 0.84 + 0.05;
  AMB_Z[i] = hash1D(i, 9013) * 28.0;
  AMB_SPD[i] = 0.38 + hash1D(i, 9029) * 1.25;
  const c = hash1D(i, 9041);
  AMB_COL[i] = c < 0.34 ? 0 : c < 0.62 ? 1 : c < 0.80 ? 2 : c < 0.90 ? 3 : c < 0.95 ? 4 : 5;
  AMB_SZ[i] = 0.80 + hash1D(i, 9043) * 1.55;
}

// 单帧复用渲染缓冲（零 GC）
const SCR_X = new Float32Array(MAX_CLOUD_PTS);
const SCR_Y = new Float32Array(MAX_CLOUD_PTS);
const SCR_W = new Float32Array(MAX_CLOUD_PTS);
const SCR_H = new Float32Array(MAX_CLOUD_PTS);
const SCR_TX = new Float32Array(MAX_CLOUD_PTS);
const SCR_TY = new Float32Array(MAX_CLOUD_PTS);
const SCR_TALPHA = new Float32Array(MAX_CLOUD_PTS);
const BUCKET_HEAD_DIM = new Int32Array(BUCKET_COUNT);
const BUCKET_HEAD_BRIGHT = new Int32Array(BUCKET_COUNT);
const NEXT_DIM = new Int32Array(MAX_CLOUD_PTS);
const NEXT_BRIGHT = new Int32Array(MAX_CLOUD_PTS);
const ACTIVE_DIM_LIST = new Int32Array(BUCKET_COUNT);
const ACTIVE_BRIGHT_LIST = new Int32Array(BUCKET_COUNT);

const POSE_CACHE = new WeakMap();
const PROJ_CUR = new Float32Array(3);
const PROJ_PREV = new Float32Array(3);
const W_CUR = new Float32Array(3);
const W_PREV = new Float32Array(3);

/**
 * 解析二阶欠阻尼弹簧响应 (C1 起步，真实物理过冲刹车，p=1 精确锁定 1.000)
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

function tangentialWhip(p, freq = 4.35, damp = 1.38) {
  if (p <= 0 || p >= 1) return 0;
  const k = 1 - p;
  const rise = Math.sqrt(p) * (0.42 + 0.58 * p);
  return rise * k * k * Math.exp(-damp * p) * 10.0 * Math.sin(freq * p);
}

export function buildCorridorCamera(x, y, z, yaw = 0, pitch = 0, focal = 1040) {
  return {
    x,
    y,
    z,
    yaw,
    pitch,
    focal,
    cosYaw: Math.cos(yaw),
    sinYaw: Math.sin(yaw),
    cosPitch: Math.cos(pitch),
    sinPitch: Math.sin(pitch),
  };
}

/**
 * 3D 摄像机世界点投影 (写入 out3: [sx, sy, rz])
 */
export function projectWorldPoint(out3, wx, wy, wz, cam, w, h) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;

  const cosY = cam.cosYaw;
  const sinY = cam.sinYaw;
  const x1 = dx * cosY - dz * sinY;
  const z1 = dx * sinY + dz * cosY;

  const cosP = cam.cosPitch;
  const sinP = cam.sinPitch;
  const y2 = dy * cosP - z1 * sinP;
  const z2 = dy * sinP + z1 * cosP;

  if (z2 <= 0.14) {
    out3[2] = -1;
    return false;
  }

  const persp = cam.focal / z2;
  out3[0] = w * 0.5 + x1 * persp;
  out3[1] = h * 0.5 + y2 * persp;
  out3[2] = z2;
  return true;
}

/**
 * 渲染 3D 暗黑走廊地面透视星尘刻度、步伐涟漪与体积深空星尘流
 */
export function renderCorridorEnvironment(ctx, w, h, t, cam, prevCam, opts = {}) {
  const {
    floorAlpha = 0.25,
    ambientAlpha = 0.85,
    flowBoost = 1.0,
    tunnelWarp = 0,
    footRipples = null,
    stationRings = null, // [{ x, z, alpha, color, radius }] 极微弱地面落点星环，强化 3D 停驻空间定位！
  } = opts;

  ctx.save();

  // 1. 极克制 3D 走廊地面星尘基准点阵（建立强纵深空间感，绝不喧宾夺主）
  if (floorAlpha > 0.01) {
    const startZ = Math.floor(cam.z) + 1;
    const endZ = startZ + 24;
    ctx.globalCompositeOperation = 'source-over';

    for (const laneX of [-1.48, 1.48]) {
      ctx.beginPath();
      let started = false;
      for (let z = Math.max(0.4, cam.z + 0.35); z <= endZ; z += 0.7) {
        if (!projectWorldPoint(PROJ_CUR, laneX, 1.0, z, cam, w, h)) continue;
        if (!started) {
          ctx.moveTo(PROJ_CUR[0], PROJ_CUR[1]);
          started = true;
        } else {
          ctx.lineTo(PROJ_CUR[0], PROJ_CUR[1]);
        }
      }
      if (started) {
        ctx.strokeStyle = rgba('#5D7CB8', floorAlpha * 0.22);
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
    }

    for (let z = startZ; z <= endZ; z += 1.0) {
      const dz = z - cam.z;
      if (dz < 0.45) continue;
      const depthFade = smoothstep(0.45, 1.8, dz) * (1 - smoothstep(10.5, 24.0, dz));
      if (depthFade <= 0.01) continue;

      for (let gx = -5; gx <= 5; gx++) {
        const wx = gx * 0.55;
        if (!projectWorldPoint(PROJ_CUR, wx, 1.0, z, cam, w, h)) continue;
        const sx = PROJ_CUR[0];
        const sy = PROJ_CUR[1];
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        const isAxis = gx === 0 || Math.abs(gx) === 3;
        const sz = clamp((isAxis ? 2.1 : 1.35) * (3.2 / dz), 0.7, 2.7);
        ctx.fillStyle = rgba(isAxis ? '#6AE8FF' : '#7C94C8', floorAlpha * depthFade * (isAxis ? 0.46 : 0.22));
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }
  }

  // 2. 站点地面极细微星尘锚定环（用稀疏星点取代实线圆，自然贴合 3D 地面绝不生硬！）
  if (stationRings && stationRings.length > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < stationRings.length; k++) {
      const sr = stationRings[k];
      if (!sr || sr.alpha <= 0.01) continue;
      const rad = sr.radius || 0.46;
      const dots = 42;
      ctx.fillStyle = rgba(sr.color || '#7AE8FF', sr.alpha * 0.24);
      for (let s = 0; s < dots; s++) {
        const ang = (s / dots) * TAU + t * 0.18;
        const wx = sr.x + Math.cos(ang) * rad;
        const wz = sr.z + Math.sin(ang) * rad;
        if (!projectWorldPoint(PROJ_CUR, wx, 1.0, wz, cam, w, h)) continue;
        const sz = clamp(3.6 / PROJ_CUR[2], 0.8, 2.0);
        ctx.fillRect(PROJ_CUR[0] - sz * 0.5, PROJ_CUR[1] - sz * 0.5, sz, sz);
      }
    }
  }

  // 3. 地面星尘涟漪
  if (footRipples && footRipples.length > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < footRipples.length; k++) {
      const rp = footRipples[k];
      if (rp.age < 0 || rp.age > 1.0) continue;
      const rWorld = 0.08 + easeInOutCubic(rp.age) * 0.88;
      const a = (1 - rp.age) * (1 - rp.age) * (rp.amp || 0.5);
      if (a <= 0.01) continue;
      const segs = 32;
      ctx.strokeStyle = rgba('#7AE8FF', a * 0.52);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let drew = false;
      for (let s = 0; s <= segs; s++) {
        const ang = (s / segs) * TAU;
        const wx = rp.x + Math.cos(ang) * rWorld;
        const wz = rp.z + Math.sin(ang) * rWorld;
        if (!projectWorldPoint(PROJ_CUR, wx, 1.0, wz, cam, w, h)) continue;
        if (!drew) {
          ctx.moveTo(PROJ_CUR[0], PROJ_CUR[1]);
          drew = true;
        } else {
          ctx.lineTo(PROJ_CUR[0], PROJ_CUR[1]);
        }
      }
      if (drew) ctx.stroke();
    }
  }

  // 4. 3D 走廊体积深空星尘流（随推轨产生真实 3D 透视视差流线）
  if (ambientAlpha > 0.01) {
    const spanZ = 22.0;
    const activeAmb = Math.floor(AMBIENT_COUNT * clamp(0.45 + tunnelWarp * 0.55, 0.45, 1.0));
    const dtPrev = 1 / 36;

    ctx.lineCap = 'round';
    for (let c = 0; c < AMB_PALETTE.length; c++) {
      const col = AMB_PALETTE[c];
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.beginPath();
      let hasLine = false;

      for (let i = 0; i < activeAmb; i++) {
        if (AMB_COL[i] !== c) continue;

        const driftZ = t * AMB_SPD[i] * flowBoost;
        const relZ = (((AMB_Z[i] + driftZ - cam.z) % spanZ) + spanZ) % spanZ + 0.35;
        const wz = cam.z + relZ;
        const wx = AMB_X[i] + Math.sin(t * 0.8 + i * 0.37) * 0.14;
        const wy = AMB_Y[i] + Math.cos(t * 0.7 + i * 0.51) * 0.11;

        if (!projectWorldPoint(PROJ_CUR, wx, wy, wz, cam, w, h)) continue;
        const sx = PROJ_CUR[0];
        const sy = PROJ_CUR[1];
        if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

        const nearFade = smoothstep(0.35, 1.35, relZ);
        const farFade = 1 - smoothstep(11.0, spanZ, relZ);
        const a = nearFade * farFade * ambientAlpha;
        if (a <= 0.02) continue;

        const sz = clamp(AMB_SZ[i] * (3.2 / relZ), 0.7, 3.2);
        const prevWz = wz - AMB_SPD[i] * flowBoost * dtPrev;
        let streak = false;
        if (prevCam && projectWorldPoint(PROJ_PREV, wx, wy, prevWz, prevCam, w, h)) {
          const vdx = PROJ_PREV[0] - sx;
          const vdy = PROJ_PREV[1] - sy;
          const spd = Math.hypot(vdx, vdy);
          if (spd > 1.8 && spd < 260) {
            const gain = 1.05 + tunnelWarp * 1.35;
            const len = (spd * gain) / (1 + spd * 0.018);
            const k = len / spd;
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + vdx * k, sy + vdy * k);
            hasLine = true;
            streak = true;
          }
        }

        if (!streak || tunnelWarp < 0.5) {
          ctx.globalAlpha = clamp(a * 0.80, 0, 0.90);
          ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }
      }

      if (hasLine) {
        ctx.globalAlpha = clamp(ambientAlpha * (0.40 + tunnelWarp * 0.34), 0, 0.82);
        ctx.lineWidth = 0.95 + tunnelWarp * 0.55;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/**
 * 编译 24,000 点暗芯星尘点云（统一支持 scene1_walk/point/squat 与 stardust_chair）为快速 TypedArray
 */
function compileSwarmPose(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let c = POSE_CACHE.get(asset);
  if (c) return c;

  const pts = asset.points;
  const count = Math.min(MAX_CLOUD_PTS, pts.length);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const w = new Float32Array(count);
  const r = new Uint8Array(count);
  const g = new Uint8Array(count);
  const b = new Uint8Array(count);
  const tag = new Uint8Array(count);
  const rank = new Float32Array(count);
  const springDamp = new Float32Array(count);
  const springFreq = new Float32Array(count);

  const eyeCx =
    asset.features?.leftEye && asset.features?.rightEye
      ? (asset.features.leftEye.x + asset.features.rightEye.x) * 0.5
      : 0;
  const eyeCy =
    asset.features?.leftEye && asset.features?.rightEye
      ? (asset.features.leftEye.y + asset.features.rightEye.y) * 0.5
      : -0.45;

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const px = p[0];
    const py = p[1];
    const pw = p[2];
    const tg = p[7] | 0;
    x[i] = px;
    y[i] = py;
    w[i] = pw;
    r[i] = p[3];
    g[i] = p[4];
    b[i] = p[5];
    tag[i] = tg;

    const coreD = clamp(Math.hypot(px - eyeCx, (py - eyeCy) * 0.78) / 1.25, 0, 1);
    const isIris = tg === 1 || tg === 2;
    // 有机 3D 浮雕厚度：双瞳与面部微靠前，外围长发/裙摆/猫尾带优雅立体弧度（机位微绕时呈现真实 3D 视差！）
    z[i] = isIris
      ? -0.04 + (SEED_C[i] - 0.5) * 0.025
      : (SEED_C[i] - 0.5) * 0.11 + coreD * 0.12 - 0.05;

    const rk = isIris
      ? 0.02 + SEED_A[i] * 0.07
      : clamp(0.08 + coreD * 0.62 + (1 - pw) * 0.16 + SEED_A[i] * 0.14, 0.06, 1.0);
    rank[i] = rk;
    springDamp[i] = isIris ? 4.35 : clamp(3.92 - rk * 1.48, 2.22, 4.15);
    springFreq[i] = isIris ? 4.65 : 4.85 + rk * 0.88 + SEED_B[i] * 0.25;
  }

  c = {
    count,
    poseHint: asset.poseHint || 'unknown',
    x,
    y,
    z,
    w,
    r,
    g,
    b,
    tag,
    rank,
    springDamp,
    springFreq,
    leftEye: asset.features?.leftEye || null,
    rightEye: asset.features?.rightEye || null,
    fingerTip: asset.features?.fingerTip || null,
    reachHand: asset.features?.reachHand || null,
    starPeaks: asset.features?.starPeaks || [],
  };
  POSE_CACHE.set(asset, c);
  return c;
}

/**
 * 核心 V7.0 渲染器：单一 24,000 粒子团在真实 3D 走廊空间内飞行、超车、急刹停驻与变幻！
 * 支持：
 *   - 站内驻留：3D 机位视差 + 轻盈发丝/猫尾空气微摆 + 鼓点星尘冲击波 + 开场从地面靴底向上凝结
 *   - 站间飞行 (0 < flightU < 1)：同一团 24,000 粒子分层剥离 -> 3D Curl 丝绸流光带 -> 超越镜头 / 走廊横扫 / 螺旋冲刺 -> 欠阻尼弹簧过冲急刹！
 *   - 末段示波器磁箍坍缩 (pinchAmount / beamColorMix / beamWaveAmp / horizCollapse) 无缝衔接 Scene 2！
 */
export function renderSwarmCorridor3D(ctx, poseAssetA, poseAssetB, w, h, t, cam, prevCam, opts = {}) {
  const poseA = compileSwarmPose(poseAssetA);
  const poseB = compileSwarmPose(poseAssetB || poseAssetA);
  if (!poseA || !poseB) return null;

  const {
    stationA = { x: 0, y: 0, z: 3.0, scale: 1.0, rotY: 0 },
    stationB = stationA,
    flightU = 0,               // 0 = 稳停站 A, (0..1) = 同一团粒子 3D 飞行变幻 A -> B, 1 = 稳停站 B
    flightRate = 0,            // du/dt，供真实快门速度拖尾回溯
    flightProfile = 'sweep_right', // 'overtake_left' | 'sweep_right' | 'tunnel_sprint'
    entryGather = 1.0,         // 仅站 1 开场：0 -> 1 黑暗中从脚底向上逐层星尘凝结
    entryGatherRate = 0,
    emberLift = 0,             // 站 4 摇滚段微弱升腾星尘余烬
    shockWaves = null,         // [{ cx, cy, r, width, amp, glow }]
    pinchAmount = 0,           // 27.07s–29.74s 示波器磁箍坍缩
    beamColorMix = 0,
    beamWaveAmp = 0,
    horizCollapse = 0,
    alpha = 1.0,
    trailGain = 1.15,
    sizeScale = 1.0,
    eyeGlowBoost = 1.0,
    flareDensity = 1.0,
    beat = { pulse: 0, rms: 0, high: 0 },
  } = opts;

  if (alpha <= 0.005) return null;

  const N = Math.min(poseA.count, poseB.count, MAX_CLOUD_PTS);
  const uCur = clamp(flightU, 0, 1);
  const dtTrail = 1 / 38;
  const uPrev = clamp(uCur - flightRate * dtTrail, 0, 1);
  const eCur = clamp(entryGather, 0, 1);
  const ePrev = clamp(eCur - entryGatherRate * dtTrail, 0, 1);
  const tPrev = Math.max(0, t - dtTrail);
  const pulse = beat.pulse || 0;
  const rms = beat.rms || 0;
  const high = beat.high || 0;

  const cosRA = Math.cos(stationA.rotY || 0);
  const sinRA = Math.sin(stationA.rotY || 0);
  const cosRB = Math.cos(stationB.rotY || 0);
  const sinRB = Math.sin(stationB.rotY || 0);
  const scA = stationA.scale ?? 1.0;
  const scB = stationB.scale ?? 1.0;

  const isInFlight = uCur > 0.0005 && uCur < 0.9995;
  const isSettledA = uCur <= 0.0005;
  const isSettledB = uCur >= 0.9995;
  const hasShock = Boolean(shockWaves && shockWaves.length > 0);
  const pinchEase = easeInOutCubic(clamp(pinchAmount, 0, 1));
  const hCollapseEase = easeInOutCubic(clamp(horizCollapse, 0, 1));

  const camDelta = prevCam
    ? Math.abs(cam.z - prevCam.z) + Math.abs(cam.x - prevCam.x) + Math.abs(cam.yaw - prevCam.yaw) * 4
    : 0;
  const needTrail = trailGain > 0.05 && prevCam && (isInFlight || eCur < 0.99 || camDelta > 0.015) && pinchEase < 0.25;

  // 单粒子 3D 世界坐标求值器（当前帧 t 与快门回溯帧 t - dtTrail 共享同一解析公式！）
  const evalSwarmWorld = (out3, i, tE, uE, eE, applyShock) => {
    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];

    // 站 A 局部坐标（含驻留空气微摆与 3D 站位旋转）
    let ax = poseA.x[i];
    let ay = poseA.y[i];
    let az = poseA.z[i];
    const tgA = poseA.tag[i];
    const rkA = poseA.rank[i];
    if (tgA !== 1 && tgA !== 2 && uE < 0.6) {
      const swW = smoothstep(0.18, 0.92, rkA) * (1 - uE);
      const wv = tE * 1.9 - ay * 2.7 + ax * 1.4;
      ax += Math.sin(wv) * 0.013 * swW;
      ay += Math.cos(wv * 0.85) * 0.009 * swW;
    }

    // 站 B 局部坐标
    let bx = poseB.x[i];
    let by = poseB.y[i];
    let bz = poseB.z[i];
    const tgB = poseB.tag[i];
    const rkB = poseB.rank[i];
    if (tgB !== 1 && tgB !== 2 && uE > 0.4) {
      const swW = smoothstep(0.18, 0.92, rkB) * clamp((uE - 0.4) / 0.6, 0, 1);
      const wv = tE * 1.95 - by * 2.8 + bx * 1.5;
      bx += Math.sin(wv) * 0.013 * swW;
      by += Math.cos(wv * 0.85) * 0.009 * swW;
    }

    // 鼓点粒子径向冲击波（仅对当前驻留站生效，纯物理位移！）
    let shockGlow = 0;
    if (applyShock && hasShock && !isInFlight) {
      const refX = isSettledA ? ax : bx;
      const refY = isSettledA ? ay : by;
      const isRefEye = isSettledA ? (tgA === 1 || tgA === 2) : (tgB === 1 || tgB === 2);
      if (!isRefEye) {
        for (let k = 0; k < shockWaves.length; k++) {
          const sw = shockWaves[k];
          const sdx = refX - (sw.cx ?? 0);
          const sdy = refY - (sw.cy ?? 0);
          const rad = Math.hypot(sdx, sdy) + 1e-4;
          const dW = Math.abs(rad - sw.r);
          if (dW < sw.width) {
            const kk = 1 - dW / sw.width;
            const g = kk * kk * (3 - 2 * kk);
            const push = g * sw.amp;
            if (isSettledA) {
              ax += (sdx / rad) * push;
              ay += (sdy / rad) * push;
            } else {
              bx += (sdx / rad) * push;
              by += (sdy / rad) * push;
            }
            shockGlow = Math.max(shockGlow, g * (sw.glow ?? 0.85));
          }
        }
      }
    }

    // 站 4 摇滚段升腾微弱星尘余烬（仅外缘 ~8% 粒子轻轻向上飘起再回归）
    if (emberLift > 0.01 && isSettledB && tgB === 0 && (i % 13 === 0)) {
      const cyc = (tE * (0.42 + sB * 0.36) + sA) % 1.0;
      const lift = cyc * cyc * emberLift * 0.62;
      by -= lift;
      bx += Math.sin(tE * 2.2 + sC * TAU) * 0.08 * cyc * emberLift;
    }

    // 转至 3D 走廊世界坐标
    const wax = stationA.x + (ax * cosRA + az * sinRA) * scA;
    const way = stationA.y + ay * scA;
    const waz = stationA.z + (-ax * sinRA + az * cosRA) * scA;

    const wbx = stationB.x + (bx * cosRB + bz * sinRB) * scB;
    const wby = stationB.y + by * scB;
    const wbz = stationB.z + (-bx * sinRB + bz * cosRB) * scB;

    let wx;
    let wy;
    let wz;
    let localP = uE;

    if (uE <= 0.0001) {
      wx = wax;
      wy = way;
      wz = waz;
      localP = 0;

      // 站 1 开场：黑暗中星尘从脚底向上逐层弹簧凝结成迈步回眸雕塑（先见靴影 -> 渐次攀升至裙摆发丝与回眸！）
      if (eE < 0.999) {
        // yNorm = 0 在靴底 (+1.0)，yNorm = 1 在猫耳尖 (-0.92) -> 脚底最先凝结，头顶最后落位！
        const yNorm = clamp((1.0 - ay) / 1.92, 0, 1);
        const delay = yNorm * 0.44 + sA * 0.12;
        const span = Math.max(0.38, 1.0 - delay);
        const ep = clamp((eE - delay) / span, 0, 1);
        const sp = springStep(ep, 3.35 - yNorm * 0.75, 4.8);
        const rem = 1 - sp;
        const whip = tangentialWhip(ep, 4.2, 1.4);
        const ang = Math.atan2(ay, ax) + (sB - 0.5) * 0.8;
        wx += (Math.cos(ang) * (0.45 + sC * 0.85) + Math.sin(ay * 3.0 + tE * 1.3) * 0.22) * rem + Math.sin(ay * 3.1 + tE) * 0.16 * whip;
        wy += (0.28 + (sD - 0.5) * 0.65) * rem;
        wz += (-0.65 + (sC - 0.5) * 1.45) * rem;
        localP = -ep; // 负值借道回传给透明度淡入
      }
    } else if (uE >= 0.9999) {
      wx = wbx;
      wy = wby;
      wz = wbz;
      localP = 1;
    } else {
      // === 同一团 24,000 粒子在 3D 走廊中的真实惯性丝绸光带飞行 (A -> B) ===
      const isCoreLead = i < 1200; // 双瞳/头部领航锚点率先起飞如双彗星引路！
      const maxDelay = isCoreLead ? 0.10 : 0.42;
      const delay = rkB * maxDelay;
      const span = isCoreLead ? 0.62 : Math.max(0.48, 1.0 - delay);
      localP = clamp((uE - delay) / span, 0, 1);

      const sp = springStep(localP, poseB.springDamp[i], poseB.springFreq[i]);
      const env = Math.pow(Math.sin(localP * Math.PI), 1.08);
      const whip = tangentialWhip(localP, 4.35, 1.38);

      wx = wax + (wbx - wax) * sp;
      wy = way + (wby - way) * sp;
      wz = waz + (wbz - waz) * sp;

      // 空间连贯的 3D 银河丝绸流场（宽阔优雅的 3D 丝带舒展，绝不成团糊块！）
      const phaseX = ax * 2.1 + bx * 1.5 + tE * 1.55;
      const phaseY = ay * 2.3 + by * 1.4 - tE * 1.35;
      const curlX = Math.sin(phaseY) * 0.62 + Math.cos(phaseX - phaseY * 0.7) * 0.34;
      const curlY = Math.cos(phaseX) * 0.48 + Math.sin(phaseX * 0.8 + phaseY) * 0.24;
      const curlZ = Math.sin(phaseX + phaseY) * 0.72 + (sC - 0.5) * 0.85;
      const coreScale = isCoreLead ? 0.28 : 1.0;

      if (flightProfile === 'overtake_left') {
        // 站 1 -> 站 2：镜头前推越过她时，粒子呈宽阔双翼星河弧线“超车”擦过镜头两侧，再优雅拐向左前方停驻！
        const sideSign = ax >= -0.02 ? 1 : -1;
        const wingSpread = sideSign * (0.95 + rkB * 0.85 + sA * 0.45) * coreScale;
        const arcY = -0.18 + Math.sin(ax * 2.8 + localP * 3.0) * 0.38 * coreScale + (sB - 0.5) * 0.32;
        const overtakeZ = (1.15 + (1 - rkB) * 1.25) * (isCoreLead ? 0.55 : 1.0);
        wx += (wingSpread + curlX * 0.80 * coreScale) * env + Math.sin(by * 3.0 + tE * 1.6) * 0.24 * whip * coreScale;
        wy += (arcY + curlY * 0.78 * coreScale) * env + Math.cos(bx * 2.8 - tE * 1.4) * 0.18 * whip * coreScale;
        wz += (overtakeZ + curlZ * 0.95) * env;
      } else if (flightProfile === 'tunnel_sprint') {
        // 站 3 -> 站 4 (16s 摇滚炸点)：高速 3D 螺旋星尘隧道前冲 -> 终点中心急刹锁定 stardust_chair！
        const ang0 = Math.atan2(by, bx) + localP * 3.1 + (sB - 0.5) * 0.45;
        const rad = (0.32 + rkB * 0.96) * coreScale;
        wx += (Math.cos(ang0) * rad + curlX * 0.55 * coreScale) * env + Math.cos(by * 2.8 + tE * 2.0) * 0.18 * whip * coreScale;
        wy += (Math.sin(ang0) * rad * 0.78 + curlY * 0.45 * coreScale) * env;
        wz += (1.15 + curlZ * 1.15) * env;
      } else {
        // 'sweep_right' (站 2 -> 站 3)：舒展宽阔的 3D 银河 S 形丝带横穿走廊从左扫向右前方，压低落入蹲姿！
        const ribbonAng = localP * Math.PI * 1.4 + ay * 1.9;
        const sArcY = (-0.36 * Math.sin(localP * Math.PI) + Math.sin(ribbonAng) * 0.42) * coreScale;
        const sBowZ = 1.25 * Math.sin(localP * Math.PI) + curlZ * 0.92;
        const streamX = (Math.cos(ribbonAng) * 0.52 + (sA - 0.5) * 0.55) * coreScale;
        wx += (streamX + curlX * 0.88 * coreScale) * env + Math.sin(by * 3.1 + tE * 1.5) * 0.22 * whip * coreScale;
        wy += (sArcY + curlY * 0.82 * coreScale) * env + Math.cos(bx * 2.8 - tE * 1.4) * 0.18 * whip * coreScale;
        wz += sBowZ * env;
      }
    }

    out3[0] = wx;
    out3[1] = wy;
    out3[2] = wz;
    return applyShock ? (shockGlow > 0 ? 10 + shockGlow : localP) : localP;
  };

  BUCKET_HEAD_DIM.fill(-1);
  BUCKET_HEAD_BRIGHT.fill(-1);
  let activeDimCount = 0;
  let activeBrightCount = 0;

  let magSumX = 0;
  let magSumY = 0;
  let magCnt = 0;
  let magZ = 3.0;
  let goldSumX = 0;
  let goldSumY = 0;
  let goldCnt = 0;
  let goldZ = 3.0;

  const cxScreen = w * 0.5;
  const cyScreen = h * 0.5;

  for (let i = 0; i < N; i++) {
    const resCode = evalSwarmWorld(W_CUR, i, t, uCur, eCur, true);
    let waveHighlight = 0;
    let lp = resCode;
    if (resCode >= 10) {
      waveHighlight = resCode - 10;
      lp = isSettledA ? 0 : 1;
    }

    // 开场渐显透明度（未轮到起飞凝结的头部粒子静静隐于纯黑）
    let entryVis = 1.0;
    if (lp < 0) {
      const ep = -lp;
      entryVis = smoothstep(0.0, 0.22, ep);
      lp = 0;
      if (entryVis <= 0.01) continue;
    }

    if (!projectWorldPoint(PROJ_CUR, W_CUR[0], W_CUR[1], W_CUR[2], cam, w, h)) continue;
    let sx = PROJ_CUR[0];
    let sy = PROJ_CUR[1];
    const rz = PROJ_CUR[2];

    const lensFade = smoothstep(0.22, 0.72, rz) * entryVis;
    if (lensFade <= 0.01) continue;

    // 真实快门回溯求 3D 瞬时屏幕速度矢量 -> 飞行拉出流光丝带，停驻自动收束为 1px 钻石点！
    let tailDx = 0;
    let tailDy = 0;
    let tailAlpha = 0;
    if (needTrail) {
      evalSwarmWorld(W_PREV, i, tPrev, uPrev, ePrev, false);
      if (projectWorldPoint(PROJ_PREV, W_PREV[0], W_PREV[1], W_PREV[2], prevCam, w, h)) {
        const vdx = PROJ_PREV[0] - sx;
        const vdy = PROJ_PREV[1] - sy;
        const spd = Math.hypot(vdx, vdy);
        if (spd > 1.35 && spd < 260) {
          const isLead = i < 1200;
          const effGain = trailGain * (isLead ? 0.72 : 1.08);
          const rawLen = (spd - 1.35) * 1.12 * effGain;
          const len = rawLen / (1 + rawLen * 0.036);
          const k = len / spd;
          tailDx = vdx * k;
          tailDy = vdy * k;
          tailAlpha = clamp((spd - 1.35) / 8.5, 0, 1);
        }
      }
    }

    // 末段 27.07s–29.74s 磁箍示波器坍缩（与 stardustMorph.js 1:1 完全一致，无缝衔接 Scene 2！）
    let streakBoost = 0;
    if (pinchEase > 0.001) {
      const nxBeam = clamp((sx - cxScreen) / 760, -1.15, 1.15);
      const targetSx = lerp(sx, cxScreen, hCollapseEase);
      sx = lerp(sx, targetSx, pinchEase);
      const envB = Math.max(0, 1 - nxBeam * nxBeam * 0.75) * (1 - hCollapseEase * 0.96);
      const waveY =
        (Math.sin(nxBeam * 14.0 + t * 26.0) * 0.52 +
          Math.sin(nxBeam * 31.0 - t * 44.0) * 0.28 * (0.4 + high * 1.1) +
          Math.cos(nxBeam * 53.0 + t * 62.0) * 0.16 * (0.3 + rms)) *
          beamWaveAmp *
          envB +
        (SEED_C[i] - 0.5) * (1 - pinchEase * 0.85) * 26;
      sy = lerp(sy, cyScreen + waveY, pinchEase);
      streakBoost = pinchEase * (1 - hCollapseEase) * 4.2;
    }

    if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

    // 颜色与权重随飞行局部进度 lp 平滑演进（站 1 金星 -> 站 2 异色瞳平滑点亮！）
    const colMix = clamp(lp, 0, 1);
    let pr = poseA.r[i] + (poseB.r[i] - poseA.r[i]) * colMix;
    let pg = poseA.g[i] + (poseB.g[i] - poseA.g[i]) * colMix;
    let pb = poseA.b[i] + (poseB.b[i] - poseA.b[i]) * colMix;
    let pw = poseA.w[i] + (poseB.w[i] - poseA.w[i]) * colMix;

    const tgA = poseA.tag[i];
    const tgB = poseB.tag[i];
    const eyeMagW = (tgA === 1 ? 1 - colMix : 0) + (tgB === 1 ? colMix : 0);
    const eyeGoldW = (tgA === 2 ? 1 - colMix : 0) + (tgB === 2 ? colMix : 0);
    const isEye = eyeMagW > 0.35 || eyeGoldW > 0.35;
    const isStar = (tgA === 3 && colMix < 0.5) || (tgB === 3 && colMix >= 0.5);

    if (beamColorMix > 0.005) {
      const coreHot = pw > 0.76 || isEye || isStar ? 1 : 0;
      const tr = coreHot ? 216 : 43;
      const tg = 255;
      const tb = coreHot ? 236 : (SEED_A[i] > 0.45 ? 128 : 230);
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

    if (tailAlpha > 0.1) {
      pw = Math.min(1, pw + tailAlpha * 0.15);
    }

    if (beamColorMix < 0.75) {
      if (eyeMagW > 0.45) {
        magSumX += sx * eyeMagW;
        magSumY += sy * eyeMagW;
        magZ = rz;
        magCnt += eyeMagW;
      } else if (eyeGoldW > 0.45) {
        goldSumX += sx * eyeGoldW;
        goldSumY += sy * eyeGoldW;
        goldZ = rz;
        goldCnt += eyeGoldW;
      }
    }

    // 与 stardust_chair 100% 一致的保色相宝石饱和度提纯与比例亮度限幅
    const luma = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
    const satMult = beamColorMix > 0.5 ? 1.15 : isEye ? 1.42 : isStar ? 1.24 : 1.54;
    const cr = clamp(luma + (pr - luma) * satMult, 0, 255);
    const cg = clamp(luma + (pg - luma) * satMult, 0, 255);
    const cb = clamp(luma + (pb - luma) * satMult, 0, 255);

    const tw = 0.86 + 0.14 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const targetLift = (pw > 0.62 ? 1.16 : 1.22) * tw * lensFade;
    const maxCh = Math.max(cr, cg, cb, 1);
    const propScale = maxCh * targetLift > 255 ? 255 / maxCh : targetLift;
    const fr = cr * propScale;
    const fg = cg * propScale;
    const fb = cb * propScale;

    const qiR = Math.min(15, (fr + 8) >> 4);
    const qiG = Math.min(15, (fg + 8) >> 4);
    const qiB = Math.min(15, (fb + 8) >> 4);
    const bucket = (qiR << 8) | (qiG << 4) | qiB;

    const perspSz = clamp(2.85 / rz, 0.72, 1.92);
    const isBright = isEye || isStar || pw >= 0.58 || streakBoost > 1.8 || waveHighlight > 0.45 || tailAlpha > 0.42;
    const baseSz = (isEye ? 0.94 + pw * 0.36 : isBright ? 1.18 + pw * 0.46 : 0.78 + pw * 0.38) * sizeScale * perspSz;
    const wPx = streakBoost > 0.2 ? baseSz + streakBoost : baseSz;
    const hPx = streakBoost > 1.5 ? Math.max(0.9, baseSz * 0.72) : baseSz;

    SCR_X[i] = sx - wPx * 0.5;
    SCR_Y[i] = sy - hPx * 0.5;
    SCR_W[i] = wPx;
    SCR_H[i] = hPx;
    SCR_TX[i] = tailDx;
    SCR_TY[i] = tailDy;
    SCR_TALPHA[i] = tailAlpha * lensFade;

    if (isBright) {
      if (BUCKET_HEAD_BRIGHT[bucket] === -1) ACTIVE_BRIGHT_LIST[activeBrightCount++] = bucket;
      NEXT_BRIGHT[i] = BUCKET_HEAD_BRIGHT[bucket];
      BUCKET_HEAD_BRIGHT[bucket] = i;
    } else {
      if (BUCKET_HEAD_DIM[bucket] === -1) ACTIVE_DIM_LIST[activeDimCount++] = bucket;
      NEXT_DIM[i] = BUCKET_HEAD_DIM[bucket];
      BUCKET_HEAD_DIM[bucket] = i;
    }
  }

  flushStarBuckets(ctx, alpha, activeDimCount, activeBrightCount, needTrail);

  // === PASS 3: 100% 像素锁定异色双瞳宝石柔光 + 真实星饰峰 ✦ 钻石星芒 ===
  const eyeGlowAlpha = clamp(alpha * eyeGlowBoost * (1 - beamColorMix * 0.85), 0, 1.25);
  let leftEyePos = null;
  let rightEyePos = null;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (magCnt > 16 && eyeGlowAlpha > 0.02) {
    const lx = magSumX / magCnt;
    const ly = magSumY / magCnt;
    leftEyePos = { x: lx, y: ly };
    const rE = clamp(21 / Math.max(0.8, magZ), 6, 17);
    stampGlow(ctx, lx, ly, rE * 1.4, PALETTE.eyeMagenta, 0.20 * eyeGlowAlpha, true);
    stampGlow(ctx, lx, ly, rE * 0.36, '#FF8AC8', 0.24 * eyeGlowAlpha, false);
    if (pulse > 0.52) drawCrispCrossFlare(ctx, lx, ly, rE * 0.85, PALETTE.eyeMagenta, 0.44 * eyeGlowAlpha);
  }
  if (goldCnt > 16 && eyeGlowAlpha > 0.02) {
    const rx = goldSumX / goldCnt;
    const ry = goldSumY / goldCnt;
    rightEyePos = { x: rx, y: ry };
    const rE = clamp(21 / Math.max(0.8, goldZ), 6, 17);
    stampGlow(ctx, rx, ry, rE * 1.4, PALETTE.eyeGold, 0.20 * eyeGlowAlpha, true);
    stampGlow(ctx, rx, ry, rE * 0.36, '#FFF0B8', 0.24 * eyeGlowAlpha, false);
    if (pulse > 0.52) drawCrispCrossFlare(ctx, rx, ry, rE * 0.85, PALETTE.eyeGold, 0.44 * eyeGlowAlpha);
  }

  // 停驻态绘制当前站点的真实高光星饰峰 ✦（飞行中平滑隐去，急刹抵达瞬间璀璨亮起！）
  const settledPose = isSettledA ? poseA : isSettledB ? poseB : uCur < 0.22 ? poseA : uCur > 0.78 ? poseB : null;
  const settledStation = settledPose === poseA ? stationA : stationB;
  const settledFactor = isSettledA
    ? smoothstep(0.35, 0.92, eCur)
    : isSettledB
      ? 1.0
      : uCur < 0.22
        ? 1 - smoothstep(0.0, 0.22, uCur)
        : uCur > 0.78
          ? smoothstep(0.78, 1.0, uCur)
          : 0;

  let fingerScreen = null;
  let reachHandScreen = null;

  if (settledPose && settledFactor > 0.02 && pinchEase < 0.25) {
    const cosRS = Math.cos(settledStation.rotY || 0);
    const sinRS = Math.sin(settledStation.rotY || 0);
    const scS = settledStation.scale ?? 1.0;

    const projectLocal = (lx, ly, lz = -0.05) => {
      const wx = settledStation.x + (lx * cosRS + lz * sinRS) * scS;
      const wy = settledStation.y + ly * scS;
      const wz = settledStation.z + (-lx * sinRS + lz * cosRS) * scS;
      if (!projectWorldPoint(PROJ_CUR, wx, wy, wz, cam, w, h)) return null;
      return { x: PROJ_CUR[0], y: PROJ_CUR[1], z: PROJ_CUR[2] };
    };

    if (settledPose.fingerTip) {
      fingerScreen = projectLocal(settledPose.fingerTip.x, settledPose.fingerTip.y, -0.04);
    }
    if (settledPose.reachHand) {
      reachHandScreen = projectLocal(settledPose.reachHand.x, settledPose.reachHand.y, -0.04);
    }

    if (settledPose.starPeaks && settledPose.starPeaks.length > 0) {
      const pkCnt = Math.min(settledPose.starPeaks.length, Math.round(14 * flareDensity));
      const flareA = settledFactor * alpha * (1 - pinchEase * 3.5);
      for (let k = 0; k < pkCnt; k++) {
        const pk = settledPose.starPeaks[k];
        const proj = projectLocal(pk.x, pk.y, -0.05);
        if (!proj) continue;
        if (leftEyePos && Math.hypot(proj.x - leftEyePos.x, proj.y - leftEyePos.y) < 32) continue;
        if (rightEyePos && Math.hypot(proj.x - rightEyePos.x, proj.y - rightEyePos.y) < 32) continue;
        const twPk = 0.52 + 0.48 * Math.sin(t * (3.5 + (k % 5) * 1.1) + k * 2.1);
        const rPk = (5.2 + twPk * 7.2 + pulse * 3.8 + high * 2.5) * (k < 3 ? 1.32 : 0.88);
        const colPk = k % 3 === 0 ? '#FFE082' : k % 3 === 1 ? '#D6B8FF' : '#96F0FF';
        drawCrispCrossFlare(ctx, proj.x, proj.y, rPk, colPk, clamp((0.40 + twPk * 0.46) * flareA, 0, 0.92));
      }
    }
  }

  ctx.restore();

  return {
    leftEye: leftEyePos,
    rightEye: rightEyePos,
    fingerScreen,
    reachHandScreen,
    settledFactor,
  };
}

/**
 * 公共 4096 级真彩分桶渲染器（先画纤细半透明速度尾迹，再画锐利宝石星尘核）
 */
function flushStarBuckets(ctx, alpha, activeDimCount, activeBrightCount, drawTrails) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  if (drawTrails) {
    ctx.lineCap = 'round';
    ctx.globalAlpha = clamp(alpha * 0.38, 0, 1);
    ctx.lineWidth = 0.95;
    for (let bIdx = 0; bIdx < activeDimCount; bIdx++) {
      const bucket = ACTIVE_DIM_LIST[bIdx];
      let p = BUCKET_HEAD_DIM[bucket];
      let hasPath = false;
      while (p !== -1) {
        if (SCR_TALPHA[p] > 0.16) {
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

    ctx.globalAlpha = clamp(alpha * 0.64, 0, 1);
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

  ctx.restore();
}
