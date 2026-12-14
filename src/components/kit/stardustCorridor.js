/**
 * V7.1 Scene 1 单一 24,000 粒子团 × 银河星河自由流动 3D 走廊引擎 (stardustCorridor.js)
 * 吸收专业级动态星砂参考的核心法则，彻底根治「排队飞行感 / 毛刺拉丝 / 人物未成形眼睛先漂浮」：
 *   1. 全程零毛刺直线拖尾：所有粒子保持清脆多尺度晶莹星砂颗粒 (0.75–2.6px) + 流场内 ~110 颗闪烁迷你四角星 ✦！
 *   2. 打破 Hilbert 队列编队：引入确定性双射混洗 (PERM_B) + 独立高斯径向散度，绝不出现成排方块/梳毛条纹！
 *   3. 真正三段式「风吹消融 -> 独立 3D 银河星河中继态 -> 有机凝结」：
 *        - 离开站 A：双瞳先温和熄灭回归星砂 -> 发梢与裙摆顺风飘散成星雾
 *        - 中段飞行：24,000 粒子化作一条不断裂的 3D S 形银河丝带（核密边疏高斯羽化 + 110 颗 ✦ 星芒 + 蓝青银紫晶莹色温）
 *        - 抵达站 B：银河自然向内收缩凝结出暗芯轮廓 -> 仅在轮廓基本成形后的末段 (u > 0.78) 才「画龙点睛」缓缓点亮洋红/暖金异色双瞳！
 *   4. 停驻态极轻盈微风逸散星屑 (~4% 外缘粒子随微风轻飘消隐) + 单根极细倾斜 3D 天体星轨椭圆环！
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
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

// 预计算确定性种子 + 高斯径向分布 + 打破队列感的确定性双射混洗表 (零 GC、绝对纯函数!)
const SEED_A = new Float32Array(MAX_CLOUD_PTS);
const SEED_B = new Float32Array(MAX_CLOUD_PTS);
const SEED_C = new Float32Array(MAX_CLOUD_PTS);
const SEED_D = new Float32Array(MAX_CLOUD_PTS);
const GAUSS_X = new Float32Array(MAX_CLOUD_PTS);
const GAUSS_Y = new Float32Array(MAX_CLOUD_PTS);
const GAUSS_Z = new Float32Array(MAX_CLOUD_PTS);
const SIZE_JITTER = new Float32Array(MAX_CLOUD_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_CLOUD_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_CLOUD_PTS);
const PERM_B = new Int32Array(MAX_CLOUD_PTS);

for (let i = 0; i < MAX_CLOUD_PTS; i++) {
  const u1 = Math.max(1e-6, hash1D(i, 8101));
  const u2 = hash1D(i, 8111);
  const u3 = Math.max(1e-6, hash1D(i, 8117));
  const u4 = hash1D(i, 8123);
  SEED_A[i] = u1;
  SEED_B[i] = u2;
  SEED_C[i] = u3;
  SEED_D[i] = u4;

  // Box-Muller 近似高斯散度 -> 银河主轴核密、外缘自然羽化成零星微星（彻底告别硬边和块状！）
  const r1 = Math.min(2.6, Math.sqrt(-2 * Math.log(u1)));
  const r2 = Math.min(2.6, Math.sqrt(-2 * Math.log(u3)));
  GAUSS_X[i] = r1 * Math.cos(u2 * TAU);
  GAUSS_Y[i] = r1 * Math.sin(u2 * TAU);
  GAUSS_Z[i] = r2 * Math.cos(u4 * TAU);

  // 多尺度星砂颗粒大小分布：82% 细腻星砂 + 15% 中亮晶珠 + 3% 闪耀大星粒（复刻参考视频质感！）
  const sv = hash1D(i, 8179);
  SIZE_JITTER[i] = sv > 0.97 ? 1.82 : sv > 0.82 ? 1.28 : 0.72 + sv * 0.42;

  TWINKLE_FREQ[i] = 2.6 + hash1D(i, 8147) * 6.2;
  TWINKLE_PHASE[i] = hash1D(i, 8161) * TAU;
}

// 确定性全粒子双射混洗（彻底打破 Hilbert 相邻区块“整齐排队飞过去”的机械感！）
// 注意：全部 24,000 槽均参与混洗，连眼部粒子也自然混入银河，杜绝“整团眼珠子单独飞”！
for (let i = 0; i < MAX_CLOUD_PTS; i++) PERM_B[i] = i;
for (let i = MAX_CLOUD_PTS - 1; i > 0; i--) {
  const j = Math.floor(hash1D(i, 99173) * (i + 1));
  const tmp = PERM_B[i];
  PERM_B[i] = PERM_B[j];
  PERM_B[j] = tmp;
}

// 3D 走廊稀疏远景微星（克制安静，绝不拉成杂乱雨丝）
const AMBIENT_COUNT = 1400;
const AMB_X = new Float32Array(AMBIENT_COUNT);
const AMB_Y = new Float32Array(AMBIENT_COUNT);
const AMB_Z = new Float32Array(AMBIENT_COUNT);
const AMB_SPD = new Float32Array(AMBIENT_COUNT);
const AMB_COL = new Uint8Array(AMBIENT_COUNT);
const AMB_SZ = new Float32Array(AMBIENT_COUNT);
const AMB_PALETTE = ['#8D76FF', '#6292FF', '#7CEEFF', '#EDF5FF', '#B89CFF', '#FFE49C'];

for (let i = 0; i < AMBIENT_COUNT; i++) {
  const ring = hash1D(i, 9001);
  const ang = hash1D(i, 9007) * TAU;
  const r = 0.45 + Math.pow(ring, 0.74) * 4.2;
  AMB_X[i] = Math.cos(ang) * r * 1.45;
  AMB_Y[i] = Math.sin(ang) * r * 0.88 + 0.05;
  AMB_Z[i] = hash1D(i, 9013) * 28.0;
  AMB_SPD[i] = 0.25 + hash1D(i, 9029) * 0.85;
  const c = hash1D(i, 9041);
  AMB_COL[i] = c < 0.30 ? 0 : c < 0.56 ? 1 : c < 0.76 ? 2 : c < 0.90 ? 3 : c < 0.96 ? 4 : 5;
  AMB_SZ[i] = 0.80 + hash1D(i, 9043) * 1.55;
}

// 单帧复用渲染缓冲（零 GC）
const SCR_X = new Float32Array(MAX_CLOUD_PTS);
const SCR_Y = new Float32Array(MAX_CLOUD_PTS);
const SCR_W = new Float32Array(MAX_CLOUD_PTS);
const SCR_H = new Float32Array(MAX_CLOUD_PTS);
const BUCKET_HEAD_DIM = new Int32Array(BUCKET_COUNT);
const BUCKET_HEAD_BRIGHT = new Int32Array(BUCKET_COUNT);
const NEXT_DIM = new Int32Array(MAX_CLOUD_PTS);
const NEXT_BRIGHT = new Int32Array(MAX_CLOUD_PTS);
const ACTIVE_DIM_LIST = new Int32Array(BUCKET_COUNT);
const ACTIVE_BRIGHT_LIST = new Int32Array(BUCKET_COUNT);

// 银河飞行内嵌迷你四角星 ✦ 缓存（最多 130 颗，随银河星尘一起璀璨漂浮！）
const MAX_RIVER_STARS = 130;
const RST_X = new Float32Array(MAX_RIVER_STARS);
const RST_Y = new Float32Array(MAX_RIVER_STARS);
const RST_R = new Float32Array(MAX_RIVER_STARS);
const RST_A = new Float32Array(MAX_RIVER_STARS);
const RST_C = new Uint8Array(MAX_RIVER_STARS);
const RIVER_STAR_COLS = ['#E8FAFF', '#8FF4FF', '#CBB6FF', '#FFE69E'];

const POSE_CACHE = new WeakMap();
const PROJ_CUR = new Float32Array(3);
const W_CUR = new Float32Array(3);
const SPINE_TMP = new Float32Array(3);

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
 * 绘制单根极细倾斜 3D 天体星轨椭圆环（复刻参考视频 f_012–f_015 极简宇宙空间纵深！）
 */
function drawTiltedOrbitRing3D(ctx, w, h, cam, t, ring) {
  if (!ring || ring.alpha <= 0.01) return;
  const {
    cx = 0,
    cy = 0.20,
    cz = 3.0,
    rx = 1.35,
    rz = 1.35,
    tiltX = 0.14,
    tiltZ = 0.06,
    color = '#A6C8FF',
    alpha = 0.45,
    beadAngle = null,
  } = ring;

  const segs = 96;
  const cosTX = Math.cos(tiltX);
  const sinTX = Math.sin(tiltX);
  const cosTZ = Math.cos(tiltZ);
  const sinTZ = Math.sin(tiltZ);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(color, alpha * 0.52);
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  let started = false;
  for (let s = 0; s <= segs; s++) {
    const a = (s / segs) * TAU;
    const lx = Math.cos(a) * rx;
    const lz0 = Math.sin(a) * rz;
    // 绕 X 轴倾仰 + 绕 Z 轴微斜，构建真实 3D 天体赤道环
    const ly1 = -lz0 * sinTX;
    const lz1 = lz0 * cosTX;
    const lx2 = lx * cosTZ - ly1 * sinTZ;
    const ly2 = lx * sinTZ + ly1 * cosTZ;
    if (!projectWorldPoint(PROJ_CUR, cx + lx2, cy + ly2, cz + lz1, cam, w, h)) {
      started = false;
      continue;
    }
    if (!started) {
      ctx.moveTo(PROJ_CUR[0], PROJ_CUR[1]);
      started = true;
    } else {
      ctx.lineTo(PROJ_CUR[0], PROJ_CUR[1]);
    }
  }
  ctx.stroke();

  // 轨道上一颗极精致游弋星珠 ✦
  const ba = beadAngle != null ? beadAngle : t * 0.55;
  const blx = Math.cos(ba) * rx;
  const blz0 = Math.sin(ba) * rz;
  const bly1 = -blz0 * sinTX;
  const blz1 = blz0 * cosTX;
  const blx2 = blx * cosTZ - bly1 * sinTZ;
  const bly2 = blx * sinTZ + bly1 * cosTZ;
  if (projectWorldPoint(PROJ_CUR, cx + blx2, cy + bly2, cz + blz1, cam, w, h)) {
    const bx = PROJ_CUR[0];
    const by = PROJ_CUR[1];
    stampGlow(ctx, bx, by, 14, '#7CEEFF', 0.28 * alpha, true);
    drawCrispCrossFlare(ctx, bx, by, 8.5, '#D8FAFF', 0.85 * alpha);
  }
  ctx.restore();
}

/**
 * 渲染 3D 深空背景微星、极克制纵深基准与倾斜 3D 天体轨道环（彻底去除毛刺雨丝与生硬地板圆！）
 */
export function renderCorridorEnvironment(ctx, w, h, t, cam, _prevCam, opts = {}) {
  const {
    floorAlpha = 0.16,
    ambientAlpha = 0.82,
    flowBoost = 1.0,
    orbitRings = null, // [{ cx, cy, cz, rx, rz, tiltX, tiltZ, color, alpha }]
  } = opts;

  ctx.save();

  // 1. 极淡深空微星背景（纯晶莹星点，零毛刺拉丝！）
  if (ambientAlpha > 0.01) {
    const spanZ = 24.0;
    ctx.globalCompositeOperation = 'source-over';
    for (let c = 0; c < AMB_PALETTE.length; c++) {
      ctx.fillStyle = AMB_PALETTE[c];
      for (let i = 0; i < AMBIENT_COUNT; i++) {
        if (AMB_COL[i] !== c) continue;
        const driftZ = t * AMB_SPD[i] * flowBoost * 0.65;
        const relZ = (((AMB_Z[i] + driftZ - cam.z) % spanZ) + spanZ) % spanZ + 0.45;
        const wz = cam.z + relZ;
        const wx = AMB_X[i] + Math.sin(t * 0.55 + i * 0.37) * 0.12;
        const wy = AMB_Y[i] + Math.cos(t * 0.48 + i * 0.51) * 0.10;
        if (!projectWorldPoint(PROJ_CUR, wx, wy, wz, cam, w, h)) continue;
        const sx = PROJ_CUR[0];
        const sy = PROJ_CUR[1];
        if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

        const nearFade = smoothstep(0.45, 1.8, relZ);
        const farFade = 1 - smoothstep(12.0, spanZ, relZ);
        const tw = 0.65 + 0.35 * Math.sin(t * (2.0 + (i % 5) * 0.7) + i);
        const a = nearFade * farFade * ambientAlpha * tw;
        if (a <= 0.03) continue;

        const sz = clamp(AMB_SZ[i] * (2.6 / relZ), 0.7, 2.4);
        ctx.globalAlpha = clamp(a * 0.72, 0, 0.85);
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }
  }

  // 2. 极轻纵深地面微星标点（仅 16% 存在感，低调锚定走廊透视而不喧宾夺主）
  if (floorAlpha > 0.01) {
    const startZ = Math.floor(cam.z) + 1;
    const endZ = startZ + 22;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    for (let z = startZ; z <= endZ; z += 1.5) {
      const dz = z - cam.z;
      if (dz < 0.6) continue;
      const depthFade = smoothstep(0.6, 2.2, dz) * (1 - smoothstep(10.0, 22.0, dz));
      if (depthFade <= 0.02) continue;
      for (let gx = -3; gx <= 3; gx++) {
        const wx = gx * 0.72;
        if (!projectWorldPoint(PROJ_CUR, wx, 1.02, z, cam, w, h)) continue;
        const sx = PROJ_CUR[0];
        const sy = PROJ_CUR[1];
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        const sz = clamp(2.4 / dz, 0.7, 1.8);
        ctx.fillStyle = rgba('#7CA8E8', floorAlpha * depthFade * 0.38);
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }
  }

  // 3. 倾斜 3D 天体星轨椭圆环（复刻参考视频 f_012–f_015 高级宇宙纵深！）
  if (orbitRings && orbitRings.length > 0) {
    for (let k = 0; k < orbitRings.length; k++) {
      drawTiltedOrbitRing3D(ctx, w, h, cam, t, orbitRings[k]);
    }
  }

  ctx.restore();
}

/**
 * 编译 24,000 点暗芯星尘点云为 TypedArray（并计算外缘逸散权重 edgeFactor）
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
  const edgeFactor = new Float32Array(count);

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
    z[i] = isIris
      ? -0.04 + (SEED_C[i] - 0.5) * 0.025
      : (SEED_C[i] - 0.5) * 0.11 + coreD * 0.12 - 0.05;
    edgeFactor[i] = isIris ? 0 : coreD;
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
    edgeFactor,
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
 * 3D 三次贝塞尔银河主轴求值器 (写入 out3: [sx, sy, sz])
 * 连接站 A -> 控制点 1 -> 控制点 2 -> 站 B，形成一条连续、优雅、绝不裂块的 3D S 形星河丝带！
 */
function evalCubicBezier3D(out3, s, p0, p1, p2, p3) {
  const k = 1 - s;
  const k2 = k * k;
  const k3 = k2 * k;
  const s2 = s * s;
  const s3 = s2 * s;
  out3[0] = k3 * p0.x + 3 * k2 * s * p1.x + 3 * k * s2 * p2.x + s3 * p3.x;
  out3[1] = k3 * p0.y + 3 * k2 * s * p1.y + 3 * k * s2 * p2.y + s3 * p3.y;
  out3[2] = k3 * p0.z + 3 * k2 * s * p1.z + 3 * k * s2 * p2.z + s3 * p3.z;
}

/**
 * 核心 V7.1 渲染器：单一 24,000 粒子团「风吹消融 -> 3D 银河星河自由流动 -> 有机凝结 -> 画龙点睛点亮双瞳」！
 */
export function renderSwarmCorridor3D(ctx, poseAssetA, poseAssetB, w, h, t, cam, _prevCam, opts = {}) {
  const poseA = compileSwarmPose(poseAssetA);
  const poseB = compileSwarmPose(poseAssetB || poseAssetA);
  if (!poseA || !poseB) return null;

  const {
    stationA = { x: 0, y: 0, z: 3.0, scale: 1.0, rotY: 0 },
    stationB = stationA,
    flightU = 0,               // 0 = 停驻站 A, (0..1) = 三段式银河星河流动 A -> B, 1 = 停驻站 B
    flightProfile = 'sweep_right', // 'overtake_left' | 'sweep_right' | 'tunnel_sprint'
    entryGather = 1.0,         // 仅站 1 开场：0 -> 1 银河微星有机凝结成站 1
    emberLift = 0,             // 站 4 摇滚段微弱升腾星尘
    shockWaves = null,         // [{ cx, cy, r, width, amp, glow }]
    pinchAmount = 0,           // 27.07s–29.74s 示波器磁箍坍缩
    beamColorMix = 0,
    beamWaveAmp = 0,
    horizCollapse = 0,
    alpha = 1.0,
    sizeScale = 1.0,
    eyeGlowBoost = 1.0,
    flareDensity = 1.0,
    beat = { pulse: 0, rms: 0, high: 0 },
  } = opts;

  if (alpha <= 0.005) return null;

  const N = Math.min(poseA.count, poseB.count, MAX_CLOUD_PTS);
  const uCur = clamp(flightU, 0, 1);
  const eCur = clamp(entryGather, 0, 1);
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

  // 为每条航段构造优美连贯的 3D S 形银河主轴控制点（复刻参考视频 f_001/f_010/f_015 斜向星河丝带！）
  const p0 = { x: stationA.x, y: stationA.y + 0.05, z: stationA.z };
  const p3 = { x: stationB.x, y: stationB.y + 0.05, z: stationB.z };
  let p1;
  let p2;
  let riverRadiusXY = 0.72;
  let riverRadiusZ = 0.85;
  if (flightProfile === 'overtake_left') {
    // 站 1 (0, 3.0) -> 站 2 (-0.82, 8.85)：一条优雅斜向 S 形星河向右上扬起、再向左前方轻柔倾泻！
    p1 = { x: 0.78, y: -0.35, z: lerp(p0.z, p3.z, 0.34) };
    p2 = { x: -1.15, y: 0.28, z: lerp(p0.z, p3.z, 0.72) };
    riverRadiusXY = 0.76;
    riverRadiusZ = 0.95;
  } else if (flightProfile === 'tunnel_sprint') {
    // 站 3 (+0.76, 13.85) -> 站 4 (0, 21.55)：宽阔深邃的 3D 斜向银河始终奔涌在镜头前方，绝不被镜头甩到身后！
    p1 = { x: -0.78, y: -0.42, z: lerp(p0.z, p3.z, 0.56) };
    p2 = { x: 0.62, y: 0.28, z: lerp(p0.z, p3.z, 0.86) };
    riverRadiusXY = 0.88;
    riverRadiusZ = 1.05;
  } else {
    // 'sweep_right' 站 2 (-0.82, 8.85) -> 站 3 (+0.76, 13.85)：从左下斜扫向右上再落入右侧蹲姿的经典银河丝带！
    p1 = { x: -0.35, y: -0.48, z: lerp(p0.z, p3.z, 0.36) };
    p2 = { x: 0.95, y: -0.10, z: lerp(p0.z, p3.z, 0.72) };
    riverRadiusXY = 0.74;
    riverRadiusZ = 0.90;
  }

  // 眼睛点亮全局门控（铁律：人像主体未成形前绝对不点亮双瞳！）
  //   - 站 A 消融时：u ∈ [0.00, 0.18] 双瞳率先柔和熄灭溶入星砂
  //   - 中段银河飞行：u ∈ [0.18, 0.80] 全程 0 眼部光晕，绝无孤零零飘浮眼珠！
  //   - 抵达站 B 凝结时：仅当 u ∈ [0.80, 0.98] 轮廓已基本清晰后再“画龙点睛”缓缓点亮双瞳！
  const eyeVisA = isSettledA ? smoothstep(0.62, 0.96, eCur) : 1 - smoothstep(0.0, 0.16, uCur);
  const eyeVisB = isSettledB ? 1.0 : smoothstep(0.80, 0.98, uCur);

  BUCKET_HEAD_DIM.fill(-1);
  BUCKET_HEAD_BRIGHT.fill(-1);
  let activeDimCount = 0;
  let activeBrightCount = 0;

  let riverStarCount = 0;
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
    // 关键：站 B 使用全量确定性双射混洗索引 j = PERM_B[i]！
    // 彻底打破“站 A 某块头发整排整齐飞向站 B 某块头发”的机械队列感！
    const j = isSettledB ? i : PERM_B[i];
    const iA = isSettledA ? i : i;
    const iB = j;

    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];
    const gx = GAUSS_X[i];
    const gy = GAUSS_Y[i];
    const gz = GAUSS_Z[i];

    // 1. 计算站 A 与站 B 的 3D 雕塑目标世界坐标
    let ax = poseA.x[iA];
    let ay = poseA.y[iA];
    let az = poseA.z[iA];
    const tgA = poseA.tag[iA];
    const efA = poseA.edgeFactor[iA];

    let bx = poseB.x[iB];
    let by = poseB.y[iB];
    let bz = poseB.z[iB];
    const tgB = poseB.tag[iB];
    const efB = poseB.edgeFactor[iB];

    // 停驻态轻盈空气微摆 + 约 4% 外缘发梢/裙摆微风逸散星屑（复刻参考视频 f_012–f_013 的飘逸生命感！）
    let wispFade = 1.0;
    if (isSettledA && tgA === 0) {
      const swW = smoothstep(0.18, 0.92, efA);
      const wv = t * 1.85 - ay * 2.6 + ax * 1.4;
      ax += Math.sin(wv) * 0.011 * swW;
      ay += Math.cos(wv * 0.85) * 0.008 * swW;
      if (efA > 0.42 && (i % 23 === 0)) {
        const cyc = (t * (0.28 + sB * 0.24) + sA) % 1.0;
        const drift = cyc * cyc;
        ax -= drift * (0.22 + sC * 0.26); // 像参考图向左飘散出细腻星雾尾须！
        ay -= drift * (0.06 + (sD - 0.5) * 0.12);
        az += drift * 0.14;
        wispFade = 1 - smoothstep(0.48, 1.0, cyc);
      }
    } else if (isSettledB && tgB === 0) {
      const swW = smoothstep(0.18, 0.92, efB);
      const wv = t * 1.9 - by * 2.7 + bx * 1.5;
      bx += Math.sin(wv) * 0.011 * swW;
      by += Math.cos(wv * 0.85) * 0.008 * swW;
      if (efB > 0.42 && (i % 23 === 0)) {
        const cyc = (t * (0.28 + sB * 0.24) + sA) % 1.0;
        const drift = cyc * cyc;
        bx -= drift * (0.22 + sC * 0.26);
        by -= drift * (0.06 + (sD - 0.5) * 0.12);
        bz += drift * 0.14;
        wispFade = 1 - smoothstep(0.48, 1.0, cyc);
      }
      if (emberLift > 0.01 && (i % 15 === 0)) {
        const cyc = (t * (0.40 + sB * 0.34) + sA) % 1.0;
        by -= cyc * cyc * emberLift * 0.58;
        bx += Math.sin(t * 2.1 + sC * TAU) * 0.07 * cyc * emberLift;
      }
    }

    // 鼓点径向冲击波（仅驻留态生效）
    let waveHighlight = 0;
    if (hasShock && !isInFlight) {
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
            waveHighlight = Math.max(waveHighlight, g * (sw.glow ?? 0.85));
          }
        }
      }
    }

    const wax = stationA.x + (ax * cosRA + az * sinRA) * scA;
    const way = stationA.y + ay * scA;
    const waz = stationA.z + (-ax * sinRA + az * cosRA) * scA;

    const wbx = stationB.x + (bx * cosRB + bz * sinRB) * scB;
    const wby = stationB.y + by * scB;
    const wbz = stationB.z + (-bx * sinRB + bz * cosRB) * scB;

    let wx;
    let wy;
    let wz;
    let riverBlend = 0;     // 0 = 纯净雕塑色，1 = 晶莹银河星砂流色 (冰白/青蓝/紫罗兰微闪!)
    let colorMix = 0;       // 0 = 站 A 色，1 = 站 B 色
    let entryVis = 1.0;

    if (isSettledA) {
      wx = wax;
      wy = way;
      wz = waz;
      colorMix = 0;

      // 站 1 开场：一条斜向自由银河云顺风轻柔收缩凝结成站 1（复刻参考视频 f_010 -> f_011 -> f_012！）
      if (eCur < 0.999) {
        // 每颗粒子有独立的自然落位节奏（脚底略早 + 充分随机有机感，绝不齐刷刷排队！）
        const yNorm = clamp((1.0 - ay) / 1.92, 0, 1);
        const startT = clamp(yNorm * 0.26 + sA * 0.26, 0, 0.50);
        const lp = clamp((eCur - startT) / Math.max(0.45, 1 - startT), 0, 1);
        const pull = easeInOutCubic(lp);
        const rem = 1 - pull;
        riverBlend = rem;

        // 开场斜向自由银河星云（左下 -> 右上自然倾斜，高斯羽化核密边疏！）
        const along = (sB - 0.5) * 3.6;
        const galX = stationA.x + along * 0.85 + gx * 0.62 + Math.sin(t * 0.9 + sC * TAU) * 0.22;
        const galY = stationA.y - along * 0.42 + gy * 0.46 + Math.cos(t * 0.8 + sD * TAU) * 0.16;
        const galZ = stationA.z + along * 0.45 + gz * 0.95 - 0.35;

        wx = lerp(galX, wax, pull);
        wy = lerp(galY, way, pull);
        wz = lerp(galZ, waz, pull);
        entryVis = smoothstep(0.0, 0.22, eCur + sA * 0.14);
      }
    } else if (isSettledB) {
      wx = wbx;
      wy = wby;
      wz = wbz;
      colorMix = 1;
    } else {
      // === V7.1 核心：三段式「风吹消融 -> 独立 3D 银河星河 -> 有机凝结」（彻底无队列感！）===
      // 1) 离开站 A 的剥离因子：外缘发梢/裙摆 + 随机粒子先顺风起飞，核心渐次融化
      const relStart = clamp((1 - efA) * 0.16 + sA * 0.20, 0, 0.34);
      const relP = smoothstep(relStart, relStart + 0.36, uCur);

      // 2) 凝结入站 B 的收拢因子：完全与站 A 独立打散的有机节奏（杜绝“排成队列对号入座”！）
      const capStart = clamp(0.44 + efB * 0.14 + sB * 0.20, 0.44, 0.72);
      const capP = smoothstep(capStart, Math.min(1.0, capStart + 0.30), uCur);

      // 粒子在自由银河中的权重：0 -> 1 (完全化作自由流动的银河!) -> 0 (柔和凝结成站 B!)
      const freeInRiver = relP * (1 - capP);
      riverBlend = freeInRiver;
      colorMix = smoothstep(0.32, 0.74, uCur);

      // 3) 计算该粒子在「连续 3D S 形银河主轴」上的实时流动位置 R_i(t, u)
      // 每颗粒子沿星河主轴有独立纵向位置（随 uCur 从 0 优雅滑向 1，拉长成一条绵延宽阔的银河丝带！）
      const spineS = clamp(uCur * 1.12 + (sC - 0.5) * 0.56 - 0.06, 0, 1);
      evalCubicBezier3D(SPINE_TMP, spineS, p0, p1, p2, p3);

      // 高斯羽化丝带横截面（核密边疏）+ 柔和多频 3D 流体微涡（随时间缓慢流淌，像真实风吹星尘！）
      const flowAng = spineS * 4.8 + t * 0.85 + sD * TAU;
      const ribbonTilt = Math.sin(spineS * Math.PI) * 0.45;
      const radScale = 0.65 + 0.55 * Math.sin(uCur * Math.PI);
      const rX = (gx * 0.68 + Math.cos(flowAng) * 0.24) * riverRadiusXY * radScale;
      const rY = (gy * 0.46 + gx * ribbonTilt * 0.35 + Math.sin(flowAng) * 0.20) * riverRadiusXY * radScale;
      const rZ = gz * 0.58 * riverRadiusZ * radScale;

      const rx = SPINE_TMP[0] + rX;
      const ry = SPINE_TMP[1] + rY;
      const rzW = SPINE_TMP[2] + rZ;

      // 4) 丝滑混合：站 A (附带微风剥离漂移) -> 自由银河 R_i -> 站 B（零突变、零直线拉扯！）
      const windLift = relP * (1 - relP) * 0.55;
      const departX = wax - windLift * (0.45 + sA * 0.55);
      const departY = way - windLift * (0.18 + (sB - 0.5) * 0.35);
      const departZ = waz + windLift * 0.35;

      const arriveSwirl = capP * (1 - capP) * 0.42;
      const arriveX = wbx + arriveSwirl * (gx * 0.45);
      const arriveY = wby + arriveSwirl * (gy * 0.35);
      const arriveZ = wbz + arriveSwirl * (gz * 0.40);

      // 先从 depart 过渡到 river，再从 river 过渡到 arrive
      const mx1 = lerp(departX, rx, relP);
      const my1 = lerp(departY, ry, relP);
      const mz1 = lerp(departZ, rzW, relP);

      wx = lerp(mx1, arriveX, capP);
      wy = lerp(my1, arriveY, capP);
      wz = lerp(mz1, arriveZ, capP);
    }

    if (entryVis <= 0.01 || wispFade <= 0.01) continue;

    if (!projectWorldPoint(PROJ_CUR, wx, wy, wz, cam, w, h)) continue;
    let sx = PROJ_CUR[0];
    let sy = PROJ_CUR[1];
    const rz = PROJ_CUR[2];

    const lensFade = smoothstep(0.24, 0.78, rz) * entryVis * wispFade;
    if (lensFade <= 0.01) continue;

    // 末段 27.07s–29.74s 示波器磁箍坍缩（无缝交接 Scene 2）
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

    if (sx < -36 || sx > w + 36 || sy < -36 || sy > h + 36) continue;

    // 颜色融合：
    //   - 站内停驻：100% 真实暗芯星尘原画 RGB
    //   - 银河自由流动中 (riverBlend -> 1)：柔和融入参考视频同款「深靛紫 + 冰蓝青 + 银白星砂」晶莹色泽！
    //   - 双瞳粒子在未达 u=0.80 前强制按普通银河星砂着色，绝不提前冒出两团红黄眼珠！
    let pr = poseA.r[iA] + (poseB.r[iB] - poseA.r[iA]) * colorMix;
    let pg = poseA.g[iA] + (poseB.g[iB] - poseA.g[iA]) * colorMix;
    let pb = poseA.b[iA] + (poseB.b[iB] - poseA.b[iA]) * colorMix;
    let pw = poseA.w[iA] + (poseB.w[iB] - poseA.w[iA]) * colorMix;

    const isEyeMagActive = (tgA === 1 && eyeVisA > 0.05) || (tgB === 1 && eyeVisB > 0.05);
    const isEyeGoldActive = (tgA === 2 && eyeVisA > 0.05) || (tgB === 2 && eyeVisB > 0.05);
    const activeEyeWeight =
      (tgA === 1 || tgA === 2 ? eyeVisA : 0) + (tgB === 1 || tgB === 2 ? eyeVisB : 0);

    // 若粒子属于眼部槽但当前双瞳尚未到“画龙点睛”阶段，将其柔和压暗并融入深蓝紫微砂（绝不显出亮青/红黄孤眼斑！）
    const isEyeSlot = tgA === 1 || tgA === 2 || tgB === 1 || tgB === 2;
    const suppressEye = isEyeSlot ? clamp(1 - activeEyeWeight, 0, 1) : 0;
    const galMix = clamp(riverBlend * 0.78, 0, 1);

    if (suppressEye > 0.02 && riverBlend < 0.55) {
      // 离场/初凝瞬间先让双瞳静静暗入深空靛紫，等轮廓完全定格再璀璨点亮！
      pr = lerp(pr, 56, suppressEye * 0.88);
      pg = lerp(pg, 52, suppressEye * 0.88);
      pb = lerp(pb, 128, suppressEye * 0.88);
      pw = lerp(pw, 0.24, suppressEye * 0.85);
    }

    if (galMix > 0.01) {
      // 参考视频 f_001/f_010 同款银河星砂调色盘：深蓝紫底砂 + 冰青亮砂 + 银白高光珠
      const gR = sD > 0.84 ? 228 : sD > 0.56 ? 132 : sD > 0.25 ? 116 : 64;
      const gG = sD > 0.84 ? 245 : sD > 0.56 ? 218 : sD > 0.25 ? 114 : 62;
      const gB = sD > 0.84 ? 255 : sD > 0.56 ? 255 : sD > 0.25 ? 236 : 162;
      pr = lerp(pr, gR, galMix);
      pg = lerp(pg, gG, galMix);
      pb = lerp(pb, gB, galMix);
      pw = lerp(pw, sD > 0.84 ? 0.90 : sD > 0.56 ? 0.66 : 0.34, galMix * 0.75);
    }

    const isEye = activeEyeWeight > 0.45 && riverBlend < 0.25;
    const isStar = ((tgA === 3 && colorMix < 0.5) || (tgB === 3 && colorMix >= 0.5)) && riverBlend < 0.4;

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

    // 仅在双瞳允许点亮阶段（人像轮廓已成形）累积眼心，彻底根治孤眼悬浮！
    if (beamColorMix < 0.75 && riverBlend < 0.22) {
      if (isEyeMagActive && activeEyeWeight > 0.35) {
        magSumX += sx * activeEyeWeight;
        magSumY += sy * activeEyeWeight;
        magZ = rz;
        magCnt += activeEyeWeight;
      } else if (isEyeGoldActive && activeEyeWeight > 0.35) {
        goldSumX += sx * activeEyeWeight;
        goldSumY += sy * activeEyeWeight;
        goldZ = rz;
        goldCnt += activeEyeWeight;
      }
    }

    const luma = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
    const satMult = beamColorMix > 0.5 ? 1.15 : isEye ? 1.42 : isStar || riverBlend > 0.3 ? 1.24 : 1.54;
    const cr = clamp(luma + (pr - luma) * satMult, 0, 255);
    const cg = clamp(luma + (pg - luma) * satMult, 0, 255);
    const cb = clamp(luma + (pb - luma) * satMult, 0, 255);

    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const targetLift = (pw > 0.62 ? 1.18 : 1.24) * tw * lensFade;
    const maxCh = Math.max(cr, cg, cb, 1);
    const propScale = maxCh * targetLift > 255 ? 255 / maxCh : targetLift;
    const fr = cr * propScale;
    const fg = cg * propScale;
    const fb = cb * propScale;

    const qiR = Math.min(15, (fr + 8) >> 4);
    const qiG = Math.min(15, (fg + 8) >> 4);
    const qiB = Math.min(15, (fb + 8) >> 4);
    const bucket = (qiR << 8) | (qiG << 4) | qiB;

    // 纯晶莹星砂颗粒尺寸（飞行态略增景深大小层次感，停驻态精准复刻 stardust_chair 微雕细度！）
    const perspSz = clamp(2.85 / rz, 0.72, 1.95);
    const isBright = isEye || isStar || pw >= 0.58 || streakBoost > 1.8 || waveHighlight > 0.45;
    const riverSzBoost = 1 + riverBlend * (SIZE_JITTER[i] - 0.82) * 0.65;
    const baseSz = (isEye ? 0.94 + pw * 0.36 : isBright ? 1.16 + pw * 0.46 : 0.78 + pw * 0.38) * sizeScale * perspSz * riverSzBoost;
    const wPx = streakBoost > 0.2 ? baseSz + streakBoost : baseSz;
    const hPx = streakBoost > 1.5 ? Math.max(0.9, baseSz * 0.72) : baseSz;

    SCR_X[i] = sx - wPx * 0.5;
    SCR_Y[i] = sy - hPx * 0.5;
    SCR_W[i] = wPx;
    SCR_H[i] = hPx;

    if (isBright) {
      if (BUCKET_HEAD_BRIGHT[bucket] === -1) ACTIVE_BRIGHT_LIST[activeBrightCount++] = bucket;
      NEXT_BRIGHT[i] = BUCKET_HEAD_BRIGHT[bucket];
      BUCKET_HEAD_BRIGHT[bucket] = i;
    } else {
      if (BUCKET_HEAD_DIM[bucket] === -1) ACTIVE_DIM_LIST[activeDimCount++] = bucket;
      NEXT_DIM[i] = BUCKET_HEAD_DIM[bucket];
      BUCKET_HEAD_DIM[bucket] = i;
    }

    // 银河流动期：在流场内部挑选 ~110 颗晶莹迷你四角星 ✦（复刻参考视频 f_001/f_010/f_015 闪烁星芒！）
    if (riverBlend > 0.18 && riverStarCount < MAX_RIVER_STARS && (i % 181 === 0) && pinchEase < 0.1) {
      const stTw = 0.45 + 0.55 * Math.sin(t * TWINKLE_FREQ[i] * 1.15 + TWINKLE_PHASE[i]);
      if (stTw > 0.52) {
        RST_X[riverStarCount] = sx;
        RST_Y[riverStarCount] = sy;
        RST_R[riverStarCount] = (3.4 + sA * 5.8) * clamp(2.6 / rz, 0.65, 1.45);
        RST_A[riverStarCount] = clamp(riverBlend * stTw * lensFade * alpha * 0.92, 0, 0.95);
        RST_C[riverStarCount] = sB > 0.72 ? 0 : sB > 0.42 ? 1 : sB > 0.16 ? 2 : 3;
        riverStarCount++;
      }
    }
  }

  // 纯净星砂绘制（ZERO 毛刺直线拖尾！）
  flushStarBuckets(ctx, alpha, activeDimCount, activeBrightCount);

  // === PASS 3: 银河迷你四角星 ✦ + 画龙点睛异色双瞳柔光 + 停驻星饰峰 ✦ ===
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 3a. 银河内嵌闪烁小四角星 ✦
  for (let k = 0; k < riverStarCount; k++) {
    drawCrispCrossFlare(ctx, RST_X[k], RST_Y[k], RST_R[k], RIVER_STAR_COLS[RST_C[k]], RST_A[k]);
  }

  // 3b. 画龙点睛双瞳柔光（仅当人像轮廓已成形且 eyeVis > 0.15 时才缓缓亮起！）
  const eyeGate = Math.max(eyeVisA, eyeVisB);
  const eyeGlowAlpha = clamp(alpha * eyeGlowBoost * eyeGate * (1 - beamColorMix * 0.85), 0, 1.25);
  let leftEyePos = null;
  let rightEyePos = null;

  if (magCnt > 16 && eyeGlowAlpha > 0.03) {
    const lx = magSumX / magCnt;
    const ly = magSumY / magCnt;
    leftEyePos = { x: lx, y: ly };
    const rE = clamp(21 / Math.max(0.8, magZ), 6, 17);
    stampGlow(ctx, lx, ly, rE * 1.4, PALETTE.eyeMagenta, 0.20 * eyeGlowAlpha, true);
    stampGlow(ctx, lx, ly, rE * 0.36, '#FF8AC8', 0.24 * eyeGlowAlpha, false);
    if (pulse > 0.52) drawCrispCrossFlare(ctx, lx, ly, rE * 0.85, PALETTE.eyeMagenta, 0.44 * eyeGlowAlpha);
  }
  if (goldCnt > 16 && eyeGlowAlpha > 0.03) {
    const rx = goldSumX / goldCnt;
    const ry = goldSumY / goldCnt;
    rightEyePos = { x: rx, y: ry };
    const rE = clamp(21 / Math.max(0.8, goldZ), 6, 17);
    stampGlow(ctx, rx, ry, rE * 1.4, PALETTE.eyeGold, 0.20 * eyeGlowAlpha, true);
    stampGlow(ctx, rx, ry, rE * 0.36, '#FFF0B8', 0.24 * eyeGlowAlpha, false);
    if (pulse > 0.52) drawCrispCrossFlare(ctx, rx, ry, rE * 0.85, PALETTE.eyeGold, 0.44 * eyeGlowAlpha);
  }

  // 3c. 停驻态绘制当前站点的真实高光星饰峰 ✦，并返回指尖/拾星交互屏幕锚点
  const settledPose = isSettledA ? poseA : isSettledB ? poseB : uCur < 0.20 ? poseA : uCur > 0.80 ? poseB : null;
  const settledStation = settledPose === poseA ? stationA : stationB;
  const settledFactor = isSettledA
    ? smoothstep(0.45, 0.94, eCur)
    : isSettledB
      ? 1.0
      : uCur < 0.20
        ? 1 - smoothstep(0.0, 0.20, uCur)
        : uCur > 0.80
          ? smoothstep(0.80, 1.0, uCur)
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
 * 公共 4096 级真彩分桶渲染器（纯晶莹星砂颗粒，彻底告别毛刺直线刷条！）
 */
function flushStarBuckets(ctx, alpha, activeDimCount, activeBrightCount) {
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
