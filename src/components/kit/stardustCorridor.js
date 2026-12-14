/**
 * Scene 1 一镜到底 3D 星尘走廊渲染引擎 (stardustCorridor.js)
 * 纯函数确定性 3D 渲染管线（零 Math.random()、零每帧对象分配、任意 seek 逐像素一致）：
 *   - 统一 3D 世界坐标系 (地面 worldY = +1.0，角色站立高度 [-0.90 .. +1.00]，摄像机沿 +Z 走廊推进)
 *   - 支持 SDMC 紧凑二进制光流动态点云 (scene1_walk_motion / scene1_squat_motion) 60fps 平滑插值播放
 *   - 支持 20,000 点静图暗芯星尘 (scene1_point_cloud) 在 3D 空间内「粒子云从背后超车 → 欠阻尼弹簧惯性凝聚」
 *   - 真实快门速度微丝拖尾 (P(t) - P(t - dt))，兼顾人物肢体动感与 3D 推轨穿越动感
 *   - 3D 走廊体积星尘流、地面步伐涟漪、指尖星辰 (✦) 与地面落星碎片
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

// 3D 走廊体积星尘流 (2,600 颗深空飘浮/超车粒子)
const AMBIENT_COUNT = 2600;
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
  // 留出中心微通道，同时允许柔和星雾穿过走廊
  const r = 0.25 + Math.pow(ring, 0.72) * 3.85;
  AMB_X[i] = Math.cos(ang) * r * 1.35;
  AMB_Y[i] = Math.sin(ang) * r * 0.82 + 0.05;
  AMB_Z[i] = hash1D(i, 9013) * 28.0;
  AMB_SPD[i] = 0.45 + hash1D(i, 9029) * 1.45;
  const c = hash1D(i, 9041);
  AMB_COL[i] = c < 0.34 ? 0 : c < 0.62 ? 1 : c < 0.80 ? 2 : c < 0.90 ? 3 : c < 0.95 ? 4 : 5;
  AMB_SZ[i] = 0.85 + hash1D(i, 9043) * 1.65;
}

// 单帧复用渲染缓冲（零 GC）
const SCR_X = new Float32Array(MAX_CLOUD_PTS);
const SCR_Y = new Float32Array(MAX_CLOUD_PTS);
const SCR_W = new Float32Array(MAX_CLOUD_PTS);
const SCR_TX = new Float32Array(MAX_CLOUD_PTS);
const SCR_TY = new Float32Array(MAX_CLOUD_PTS);
const SCR_TALPHA = new Float32Array(MAX_CLOUD_PTS);
const BUCKET_HEAD_DIM = new Int32Array(BUCKET_COUNT);
const BUCKET_HEAD_BRIGHT = new Int32Array(BUCKET_COUNT);
const NEXT_DIM = new Int32Array(MAX_CLOUD_PTS);
const NEXT_BRIGHT = new Int32Array(MAX_CLOUD_PTS);
const ACTIVE_DIM_LIST = new Int32Array(BUCKET_COUNT);
const ACTIVE_BRIGHT_LIST = new Int32Array(BUCKET_COUNT);

const STATIC_CACHE = new WeakMap();

/**
 * 解析二阶欠阻尼弹簧响应 (C1 起步，真实物理过冲，p=1 精确锁定 1.000)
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

function tangentialWhip(p, freq = 4.4, damp = 1.38) {
  if (p <= 0 || p >= 1) return 0;
  const k = 1 - p;
  const rise = Math.sqrt(p) * (0.42 + 0.58 * p);
  return rise * k * k * Math.exp(-damp * p) * 10.0 * Math.sin(freq * p);
}

/**
 * 3D 摄像机世界点投影 (写入 out3: [sx, sy, persp])
 */
const PROJ_CUR = new Float32Array(3);
const PROJ_PREV = new Float32Array(3);

export function projectWorldPoint(out3, wx, wy, wz, cam, w, h) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;

  // Yaw around Y
  const cosY = cam.cosYaw;
  const sinY = cam.sinYaw;
  const x1 = dx * cosY - dz * sinY;
  const z1 = dx * sinY + dz * cosY;

  // Pitch around X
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
 * 渲染 3D 暗黑走廊地面透视星尘刻度、步伐涟漪与体积超车星尘流
 */
export function renderCorridorEnvironment(ctx, w, h, t, cam, prevCam, opts = {}) {
  const {
    floorAlpha = 0.25,
    ambientAlpha = 0.85,
    flowBoost = 1.0,        // 粒子超车 / 16s 隧道疾冲速度倍增
    tunnelWarp = 0,         // 0..1 强摇滚隧道拉丝感
    footRipples = null,     // [{ x, z, age, amp }]
    beat = { pulse: 0, rms: 0 },
  } = opts;

  ctx.save();

  // 1. 极克制 3D 走廊地面星尘基准点阵（建立强烈空间纵深，绝不喧宾夺主！）
  if (floorAlpha > 0.01) {
    const startZ = Math.floor(cam.z) + 1;
    const endZ = startZ + 22;
    ctx.globalCompositeOperation = 'source-over';

    // 纵向两条极细参考引导微光轴（走廊左右边缘 x = ±1.45）
    for (const laneX of [-1.45, 1.45]) {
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

    // 地面稀疏坐标星尘点
    for (let z = startZ; z <= endZ; z += 1.0) {
      const dz = z - cam.z;
      if (dz < 0.45) continue;
      const depthFade = smoothstep(0.45, 1.8, dz) * (1 - smoothstep(10.0, 22.0, dz));
      if (depthFade <= 0.01) continue;

      for (let gx = -5; gx <= 5; gx++) {
        const wx = gx * 0.55;
        if (!projectWorldPoint(PROJ_CUR, wx, 1.0, z, cam, w, h)) continue;
        const sx = PROJ_CUR[0];
        const sy = PROJ_CUR[1];
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        const isAxis = gx === 0 || Math.abs(gx) === 3;
        const sz = clamp((isAxis ? 2.1 : 1.35) * (3.2 / dz), 0.7, 2.8);
        ctx.fillStyle = rgba(isAxis ? '#6AE8FF' : '#7C94C8', floorAlpha * depthFade * (isAxis ? 0.48 : 0.24));
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }
  }

  // 2. 地面步伐星尘微涟漪（迈步入镜时每一步在黑暗地面激起纤细星光环！）
  if (footRipples && footRipples.length > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < footRipples.length; k++) {
      const rp = footRipples[k];
      if (rp.age < 0 || rp.age > 1.0) continue;
      const rWorld = 0.08 + easeInOutCubic(rp.age) * 0.85;
      const a = (1 - rp.age) * (1 - rp.age) * (rp.amp || 0.55);
      if (a <= 0.01) continue;
      const segs = 32;
      ctx.strokeStyle = rgba('#7AE8FF', a * 0.55);
      ctx.lineWidth = 1.25;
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

  // 3. 3D 走廊体积星尘流（随推轨迎面/超车飞过镜头，拉出真实 3D 透视流光微丝！）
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

        // 粒子沿走廊向前流动（flowBoost > 1 时视觉上明显“从背后超车飞向镜头前方”！）
        const driftZ = t * AMB_SPD[i] * flowBoost;
        const relZ = (((AMB_Z[i] + driftZ - cam.z) % spanZ) + spanZ) % spanZ + 0.35;
        const wz = cam.z + relZ;
        const wobbleX = Math.sin(t * 0.85 + i * 0.37) * 0.14;
        const wobbleY = Math.cos(t * 0.72 + i * 0.51) * 0.11;
        const wx = AMB_X[i] + wobbleX;
        const wy = AMB_Y[i] + wobbleY;

        if (!projectWorldPoint(PROJ_CUR, wx, wy, wz, cam, w, h)) continue;
        const sx = PROJ_CUR[0];
        const sy = PROJ_CUR[1];
        if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

        const nearFade = smoothstep(0.35, 1.35, relZ);
        const farFade = 1 - smoothstep(11.0, spanZ, relZ);
        const a = nearFade * farFade * ambientAlpha;
        if (a <= 0.02) continue;

        const sz = clamp(AMB_SZ[i] * (3.2 / relZ), 0.7, 3.4);

        // 计算前一瞬间 3D 投影位置 -> 真实透视速度流线！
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
          ctx.globalAlpha = clamp(a * 0.82, 0, 0.92);
          ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }
      }

      if (hasLine) {
        ctx.globalAlpha = clamp(ambientAlpha * (0.42 + tunnelWarp * 0.34), 0, 0.85);
        ctx.lineWidth = 0.95 + tunnelWarp * 0.55;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/**
 * 渲染 SDMC 紧凑二进制光流动态点云到 3D 走廊空间 (Stage 1 迈步回眸 / Stage 3 蹲下拾星)
 * 兼顾 60fps 帧间平流插值 + 粒子超车汇聚/散逸物理惯性 + 真实快门速度拖尾！
 */
export function renderMotionCloud3D(ctx, motionBin, w, h, t, cam, prevCam, opts = {}) {
  if (!motionBin || !motionBin.i16 || !motionBin.u8) return null;

  const {
    clipTime = 0,
    worldX = 0,
    worldY = 0,
    worldZ = 3.0,
    prevWorldZ = null,
    worldScale = 1.0,
    alpha = 1.0,
    // 粒子汇聚 (0 = 离散超车流, 1 = 完整锁定人物) 与 越过镜头散逸 (0 = 完整, 1 = 向前飘散成粒子云)
    gather = 1.0,
    gatherRate = 0.8,
    disperse = 0.0,
    disperseRate = 0.9,
    disperseDirX = 0,      // 散逸飘向（如向左上/向正前方飘走）
    disperseDirZ = 1.0,    // 正值 = 向前超车飘过镜头！
    // 起始地面暗场遮罩（用于 Stage 1 仅露出迈入的一只脚，上半身渐次从黑暗浮现）
    topMaskWorldY = -99,   // 低于此 Y（更上方）的粒子渐隐
    topMaskSoft = 0.35,
    trailGain = 1.0,
    sizeScale = 1.0,
    shockWave = null,      // { cx, cy, r, width, amp }
    // 抽帧卡顿控制：'hard' (0ms 纯定格抽帧) | 'shimmer' (换帧瞬间 35ms 微粒子轻闪烁重排) | 'smooth'
    stepMode = 'hard',
    stepBlendSec = 0.036,
    eyeGlowBoost = 1.0,
    beat = { pulse: 0 },
  } = opts;

  if (alpha <= 0.005) return null;

  const P = Math.min(MAX_CLOUD_PTS, motionBin.particleCount);
  const F = motionBin.frameCount;
  const fps = motionBin.fps;
  const i16 = motionBin.i16;
  const u8 = motionBin.u8;

  const fExact = clamp(clipTime * fps, 0, F - 1.0001);
  const fCur = Math.floor(fExact);
  const rawFrac = fExact - fCur;
  const stepDur = 1 / Math.max(0.5, fps);

  // 根据 stepMode 计算实际显示的帧对 (f0, f1) 与插值系数 frac：
  // - 'hard'    : 整段 153.8ms 绝对定格在 fCur (frac = 0)，纯正抽帧顿挫感！
  // - 'shimmer' : 换帧前 36ms 内由上一帧 (fCur-1) 轻闪烁跃迁至 fCur，后 118ms 刀锋定格！
  let f0 = fCur;
  let f1 = fCur;
  let frac = 0;
  let stepSpark = 0;
  if (stepMode === 'shimmer' && fCur > 0) {
    const blendFrac = clamp(stepBlendSec / stepDur, 0.05, 0.45);
    if (rawFrac < blendFrac) {
      f0 = fCur - 1;
      f1 = fCur;
      frac = easeInOutCubic(rawFrac / blendFrac);
      stepSpark = Math.sin(frac * Math.PI);
    }
  } else if (stepMode === 'smooth') {
    f0 = fCur;
    f1 = Math.min(F - 1, fCur + 1);
    frac = rawFrac;
  }

  const dtTrail = 1 / 38;
  const fPrevExact = clamp((clipTime - dtTrail) * fps, 0, F - 1.0001);
  const pf0 = Math.floor(fPrevExact);
  const pf1 = stepMode === 'smooth' ? Math.min(F - 1, pf0 + 1) : pf0;
  const pFrac = stepMode === 'smooth' ? fPrevExact - pf0 : 0;

  const baseI16_0 = f0 * P * 4;
  const baseI16_1 = f1 * P * 4;
  const baseU8_0 = f0 * P * 8;
  const baseU8_1 = f1 * P * 8;

  const pBaseI16_0 = pf0 * P * 4;
  const pBaseI16_1 = pf1 * P * 4;

  const wzPrev = prevWorldZ != null ? prevWorldZ : worldZ;
  const gCur = clamp(gather, 0, 1);
  const gPrev = clamp(gCur - gatherRate * dtTrail, 0, 1);
  const dCur = clamp(disperse, 0, 1);
  const dPrev = clamp(dCur - disperseRate * dtTrail, 0, 1);

  BUCKET_HEAD_DIM.fill(-1);
  BUCKET_HEAD_BRIGHT.fill(-1);
  let activeDimCount = 0;
  let activeBrightCount = 0;

  const invQ = 1 / 16000;
  const hasShock = Boolean(shockWave && shockWave.amp > 0.002);
  const pulse = beat.pulse || 0;

  // 统计洋红/暖金异色双瞳质心（严格按真实提取分桶 [0..eyeMagCount) / [eyeMagCount..+eyeGoldCount)，100% 像素锁定零漂移！）
  const eyeMagCount = motionBin.eyeMagCount || 0;
  const eyeGoldCount = motionBin.eyeGoldCount || 0;
  const starPeakCount = motionBin.starPeakCount || 0;
  const eyeEnd = eyeMagCount + eyeGoldCount;
  const starEnd = eyeEnd + starPeakCount;
  let magSumX = 0;
  let magSumY = 0;
  let magCnt = 0;
  let magZ = 3.0;
  let goldSumX = 0;
  let goldSumY = 0;
  let goldCnt = 0;
  let goldZ = 3.0;

  for (let i = 0; i < P; i++) {
    const o8_0 = baseU8_0 + i * 8;
    const o8_1 = baseU8_1 + i * 8;
    const a0 = u8[o8_0 + 7];
    const a1 = u8[o8_1 + 7];
    if (a0 < 4 && a1 < 4) continue;

    const o4_0 = baseI16_0 + i * 4;
    const o4_1 = baseI16_1 + i * 4;
    const x0 = i16[o4_0] * invQ;
    const y0 = i16[o4_0 + 1] * invQ;

    let lx;
    let ly;
    let pr;
    let pg;
    let pb;
    let pa;
    if (f0 === f1 || frac <= 0.001) {
      lx = x0;
      ly = y0;
      pr = u8[o8_0 + 4];
      pg = u8[o8_0 + 5];
      pb = u8[o8_0 + 6];
      pa = a0 / 255;
    } else {
      const x1 = i16[o4_1] * invQ;
      const y1 = i16[o4_1 + 1] * invQ;
      // 35ms 抽帧微跃迁：仅对近距离相邻粒子做丝滑短跳，跨身体远跳则以平滑淡入淡出过渡，外加轻微星尘闪耀！
      const jumpDist = Math.abs(x1 - x0) + Math.abs(y1 - y0);
      if (jumpDist > 0.22) {
        if (frac < 0.5) {
          lx = x0;
          ly = y0;
          pr = u8[o8_0 + 4];
          pg = u8[o8_0 + 5];
          pb = u8[o8_0 + 6];
          pa = (a0 / 255) * (1 - frac * 2);
        } else {
          lx = x1;
          ly = y1;
          pr = u8[o8_1 + 4];
          pg = u8[o8_1 + 5];
          pb = u8[o8_1 + 6];
          pa = (a1 / 255) * ((frac - 0.5) * 2);
        }
      } else {
        lx = x0 + (x1 - x0) * frac;
        ly = y0 + (y1 - y0) * frac;
        // 换帧微跃迁瞬间沿切线轻轻扬起 0.014 单位星尘微颤
        const sA = SEED_A[i];
        const sB = SEED_B[i];
        lx += (sA - 0.5) * stepSpark * 0.016;
        ly += (sB - 0.5) * stepSpark * 0.016;
        pr = u8[o8_0 + 4] + (u8[o8_1 + 4] - u8[o8_0 + 4]) * frac;
        pg = u8[o8_0 + 5] + (u8[o8_1 + 5] - u8[o8_0 + 5]) * frac;
        pb = u8[o8_0 + 6] + (u8[o8_1 + 6] - u8[o8_0 + 6]) * frac;
        pa = (a0 + (a1 - a0) * frac) / 255;
      }
    }

    if (pa <= 0.03) continue;

    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];

    // 柔和 3D 厚度（发丝与外缘微有纵深，不完全像纸片）
    const baseLz = (sC - 0.5) * 0.14 + Math.hypot(lx, ly - 0.1) * 0.08 - 0.04;

    // 冲击波局部位移（例如 Stage 3 指尖触碰落星瞬间！）
    if (hasShock) {
      const sdx = lx - shockWave.cx;
      const sdy = ly - shockWave.cy;
      const sRad = Math.hypot(sdx, sdy) + 1e-4;
      const dW = Math.abs(sRad - shockWave.r);
      if (dW < shockWave.width) {
        const k = 1 - dW / shockWave.width;
        const push = k * k * (3 - 2 * k) * shockWave.amp;
        lx += (sdx / sRad) * push;
        ly += (sdy / sRad) * push;
      }
    }

    // 转换到 3D 走廊世界坐标
    let wx = worldX + lx * worldScale;
    let wy = worldY + ly * worldScale;
    let wz = worldZ + baseLz * worldScale;

    // 起始顶部黑暗遮罩（仅在 Stage 1 开场迈步时柔和隐藏膝盖以上，随着她走出黑暗平滑显现全身！）
    if (topMaskWorldY > -50) {
      const vis = smoothstep(topMaskWorldY - topMaskSoft, topMaskWorldY + topMaskSoft, wy);
      if (vis <= 0.01) continue;
      pa *= vis;
    }

    // 粒子汇聚惯性（从走廊左/后方飘入，分批弹簧过冲落位）
    if (gCur < 0.999) {
      const rank = clamp(Math.hypot(lx, ly) * 0.55 + sA * 0.35, 0, 1);
      const delay = rank * 0.30;
      const lp = clamp((gCur - delay) / Math.max(0.55, 1 - delay), 0, 1);
      const sp = springStep(lp, 2.75 + (1 - rank) * 1.15, 5.1);
      const rem = 1 - sp;
      const whip = tangentialWhip(lp, 4.35, 1.35);
      // 从走廊左后方飘来并弧线拐入右侧躯体
      const inX = -1.65 - sB * 1.15 + Math.sin(ly * 3.0 + t * 1.3) * 0.35;
      const inY = (sC - 0.5) * 1.05 + Math.cos(lx * 2.8 - t * 1.1) * 0.25;
      const inZ = -3.8 - sD * 2.8;
      wx += inX * rem + Math.sin(ly * 3.2 + t * 1.5) * 0.28 * whip;
      wy += inY * rem + Math.cos(lx * 3.0 - t * 1.3) * 0.22 * whip;
      wz += inZ * rem;
      pa *= smoothstep(0.0, 0.25, lp);
      if (pa <= 0.02) continue;
    }

    // 越过镜头后的前飘散逸（后面离散粒子云向前飘、超车越过镜头！）
    if (dCur > 0.001) {
      const rank = clamp(0.15 + (1 - clamp(ly * 0.5 + 0.5, 0, 1)) * 0.35 + sA * 0.5, 0, 1);
      const dp = smoothstep(rank * 0.34, 1.0, dCur);
      const dpSq = dp * dp;
      const curlX = Math.sin(ly * 3.4 + t * 1.7 + sB * 2.0) * 0.72 + (sB - 0.5) * 0.95;
      const curlY = Math.cos(lx * 3.1 - t * 1.4 + sC * 2.0) * 0.55 - dp * 0.28;
      wx += (disperseDirX * 1.9 + curlX) * dpSq;
      wy += curlY * dpSq;
      wz += disperseDirZ * (2.4 + sD * 4.8) * dpSq;
      pa *= 1 - smoothstep(0.55, 1.0, dp);
      if (pa <= 0.02) continue;
    }

    if (!projectWorldPoint(PROJ_CUR, wx, wy, wz, cam, w, h)) continue;
    const sx = PROJ_CUR[0];
    const sy = PROJ_CUR[1];
    const rz = PROJ_CUR[2];
    if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

    // 贴近镜头柔和散景渐隐，绝不突然硬切消失
    const lensFade = smoothstep(0.22, 0.72, rz);
    if (lensFade <= 0.01) continue;

    // 真实快门回溯求屏幕瞬时速度矢量（仅在粒子汇聚/超车散逸/高速推轨穿越时拉丝，常规行走与下蹲保持钻石微雕锐利！）
    let tailDx = 0;
    let tailDy = 0;
    let tailAlpha = 0;

    const camDz = prevCam ? Math.abs(cam.z - prevCam.z) : 0;
    const isFastTransition = gCur < 0.95 || dCur > 0.04 || camDz > 0.042;
    if (trailGain > 0.05 && prevCam && isFastTransition) {
      const po4_0 = pBaseI16_0 + i * 4;
      const po4_1 = pBaseI16_1 + i * 4;
      const px0 = i16[po4_0] * invQ;
      const py0 = i16[po4_0 + 1] * invQ;
      const px1 = i16[po4_1] * invQ;
      const py1 = i16[po4_1 + 1] * invQ;
      if (Math.abs(px1 - px0) <= 0.14 && Math.abs(py1 - py0) <= 0.14) {
        let plx = px0 + (px1 - px0) * pFrac;
        let ply = py0 + (py1 - py0) * pFrac;
        let pwx = worldX + plx * worldScale;
        let pwy = worldY + ply * worldScale;
        let pwz = wzPrev + baseLz * worldScale;

        if (gPrev < 0.999) {
          const rank = clamp(Math.hypot(plx, ply) * 0.55 + sA * 0.35, 0, 1);
          const delay = rank * 0.30;
          const lp = clamp((gPrev - delay) / Math.max(0.55, 1 - delay), 0, 1);
          const sp = springStep(lp, 2.75 + (1 - rank) * 1.15, 5.1);
          const rem = 1 - sp;
          const whip = tangentialWhip(lp, 4.35, 1.35);
          const inX = -1.65 - sB * 1.15 + Math.sin(ply * 3.0 + (t - dtTrail) * 1.3) * 0.35;
          const inY = (sC - 0.5) * 1.05 + Math.cos(plx * 2.8 - (t - dtTrail) * 1.1) * 0.25;
          const inZ = -3.8 - sD * 2.8;
          pwx += inX * rem + Math.sin(ply * 3.2 + (t - dtTrail) * 1.5) * 0.28 * whip;
          pwy += inY * rem + Math.cos(plx * 3.0 - (t - dtTrail) * 1.3) * 0.22 * whip;
          pwz += inZ * rem;
        }
        if (dPrev > 0.001) {
          const rank = clamp(0.15 + (1 - clamp(ply * 0.5 + 0.5, 0, 1)) * 0.35 + sA * 0.5, 0, 1);
          const dp = smoothstep(rank * 0.34, 1.0, dPrev);
          const dpSq = dp * dp;
          const curlX = Math.sin(ply * 3.4 + (t - dtTrail) * 1.7 + sB * 2.0) * 0.72 + (sB - 0.5) * 0.95;
          const curlY = Math.cos(plx * 3.1 - (t - dtTrail) * 1.4 + sC * 2.0) * 0.55 - dp * 0.28;
          pwx += (disperseDirX * 1.9 + curlX) * dpSq;
          pwy += curlY * dpSq;
          pwz += disperseDirZ * (2.4 + sD * 4.8) * dpSq;
        }

        if (projectWorldPoint(PROJ_PREV, pwx, pwy, pwz, prevCam, w, h)) {
          const vdx = PROJ_PREV[0] - sx;
          const vdy = PROJ_PREV[1] - sy;
          const spd = Math.hypot(vdx, vdy);
          if (spd > 1.45 && spd < 240) {
            const rawLen = (spd - 1.45) * 1.05 * trailGain;
            const len = rawLen / (1 + rawLen * 0.038);
            const k = len / spd;
            tailDx = vdx * k;
            tailDy = vdy * k;
            tailAlpha = clamp((spd - 1.45) / 8.5, 0, 1);
          }
        }
      }
    }

    // 严格按 stardust_chair 同源固定分桶识别双瞳与星饰峰
    const isEyeMag = i < eyeMagCount;
    const isEyeGold = i >= eyeMagCount && i < eyeEnd;
    const isEye = isEyeMag || isEyeGold;
    const isStarBucket = i >= eyeEnd && i < starEnd;
    if (isEyeMag) {
      magSumX += sx;
      magSumY += sy;
      magZ = rz;
      magCnt++;
    } else if (isEyeGold) {
      goldSumX += sx;
      goldSumY += sy;
      goldZ = rz;
      goldCnt++;
    }

    // 与 stardustMorph.js (stardust_chair) 100% 一致的保色相宝石饱和度提纯与比例亮度限幅！
    const luma = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
    const satMult = isEye ? 1.42 : isStarBucket ? 1.24 : 1.54;
    const cr = clamp(luma + (pr - luma) * satMult, 0, 255);
    const cg = clamp(luma + (pg - luma) * satMult, 0, 255);
    const cb = clamp(luma + (pb - luma) * satMult, 0, 255);

    const tw = 0.86 + 0.14 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const stepFlash = 1 + stepSpark * 0.16;
    const targetLift = (pa > 0.62 ? 1.16 : 1.22) * tw * stepFlash * lensFade;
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
    const isBright = isEye || isStarBucket || pa >= 0.58 || tailAlpha > 0.42;
    // 与 stardust_chair 1:1 统一的极细钻石微雕颗粒尺寸（眼部更纤细防糊团，完整保留虹膜层次与白色高光点！）
    const sz = (isEye ? 0.90 + pa * 0.34 : isBright ? 1.16 + pa * 0.44 : 0.78 + pa * 0.38) * sizeScale * perspSz;

    SCR_X[i] = sx - sz * 0.5;
    SCR_Y[i] = sy - sz * 0.5;
    SCR_W[i] = sz;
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

  flushStarBuckets(ctx, alpha, activeDimCount, activeBrightCount, trailGain > 0.05);

  // 为异色双瞳叠加 stardust_chair 同款紧致克制宝石光晕（100% 锁定真实双瞳质心，绝不溢出糊成圆斑！）
  const eyeAlpha = clamp(alpha * eyeGlowBoost * (1 - dCur * 0.8), 0, 1.15);
  let leftEyeScreen = null;
  let rightEyeScreen = null;
  if ((magCnt > 16 || goldCnt > 16) && eyeAlpha > 0.03) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (magCnt > 16) {
      const lx = magSumX / magCnt;
      const ly = magSumY / magCnt;
      leftEyeScreen = { x: lx, y: ly };
      const rE = clamp(18 / Math.max(0.8, magZ), 6, 15);
      stampGlow(ctx, lx, ly, rE * 1.4, PALETTE.eyeMagenta, 0.19 * eyeAlpha, true);
      stampGlow(ctx, lx, ly, rE * 0.36, '#FF8AC8', 0.22 * eyeAlpha, false);
      if (pulse > 0.52) drawCrispCrossFlare(ctx, lx, ly, rE * 0.82, PALETTE.eyeMagenta, 0.42 * eyeAlpha);
    }
    if (goldCnt > 16) {
      const rx = goldSumX / goldCnt;
      const ry = goldSumY / goldCnt;
      rightEyeScreen = { x: rx, y: ry };
      const rE = clamp(18 / Math.max(0.8, goldZ), 6, 15);
      stampGlow(ctx, rx, ry, rE * 1.4, PALETTE.eyeGold, 0.19 * eyeAlpha, true);
      stampGlow(ctx, rx, ry, rE * 0.36, '#FFF0B8', 0.22 * eyeAlpha, false);
      if (pulse > 0.52) drawCrispCrossFlare(ctx, rx, ry, rE * 0.82, PALETTE.eyeGold, 0.42 * eyeAlpha);
    }
    // 为 starPeakCount 槽中分散高光点缀 6 颗极细 ✦ 钻石微星芒（复刻 stardust_chair 星辉，严格避开双瞳）
    if (starPeakCount > 40 && gCur > 0.72) {
      const flarePts = [];
      const stride = Math.max(1, Math.floor(starPeakCount / 28));
      for (let idx = eyeEnd; idx < starEnd && flarePts.length < 7; idx += stride) {
        const fx = SCR_X[idx];
        const fy = SCR_Y[idx];
        if (!fx && !fy) continue;
        if (leftEyeScreen && Math.hypot(fx - leftEyeScreen.x, fy - leftEyeScreen.y) < 34) continue;
        if (rightEyeScreen && Math.hypot(fx - rightEyeScreen.x, fy - rightEyeScreen.y) < 34) continue;
        let close = false;
        for (let k = 0; k < flarePts.length; k++) {
          if (Math.hypot(fx - flarePts[k].x, fy - flarePts[k].y) < 88) {
            close = true;
            break;
          }
        }
        if (!close) {
          flarePts.push({ x: fx, y: fy, k: flarePts.length });
          const twF = 0.5 + 0.5 * Math.sin(t * (3.5 + (flarePts.length % 4) * 1.1) + idx * 0.37);
          const rF = (5.0 + twF * 6.0 + pulse * 3.0) * (flarePts.length <= 2 ? 1.25 : 0.85);
          const colF = flarePts.length % 3 === 0 ? '#FFE082' : flarePts.length % 3 === 1 ? '#D6B8FF' : '#96F0FF';
          drawCrispCrossFlare(ctx, fx, fy, rF, colF, (0.36 + twF * 0.42) * eyeAlpha);
        }
      }
    }
    ctx.restore();
  }

  return { activeDimCount, activeBrightCount };
}

/**
 * 编译静态暗芯星尘点云 (如 scene1_point_cloud.json) 为快速 3D 走廊 TypedArray 缓存
 */
function compileStaticCorridorPose(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let c = STATIC_CACHE.get(asset);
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

  const eyeCx = asset.features?.leftEye && asset.features?.rightEye
    ? (asset.features.leftEye.x + asset.features.rightEye.x) * 0.5
    : 0;
  const eyeCy = asset.features?.leftEye && asset.features?.rightEye
    ? (asset.features.leftEye.y + asset.features.rightEye.y) * 0.5
    : -0.5;

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const px = p[0];
    const py = p[1];
    x[i] = px;
    y[i] = py;
    w[i] = p[2];
    r[i] = p[3];
    g[i] = p[4];
    b[i] = p[5];
    tag[i] = p[7] | 0;
    const coreD = clamp(Math.hypot(px - eyeCx, (py - eyeCy) * 0.8) / 1.15, 0, 1);
    z[i] = (SEED_C[i] - 0.5) * 0.12 + coreD * 0.07 - 0.04;
    rank[i] = tag[i] === 1 || tag[i] === 2
      ? 0.02 + SEED_A[i] * 0.08
      : clamp(0.08 + coreD * 0.62 + (1 - w[i]) * 0.16 + SEED_A[i] * 0.14, 0.06, 1.0);
  }

  c = {
    count,
    x,
    y,
    z,
    w,
    r,
    g,
    b,
    tag,
    rank,
    leftEye: asset.features?.leftEye || null,
    rightEye: asset.features?.rightEye || null,
    fingerTip: asset.features?.fingerTip || null,
    starPeaks: asset.features?.starPeaks || [],
  };
  STATIC_CACHE.set(asset, c);
  return c;
}

/**
 * 渲染静态暗芯星尘人像到 3D 走廊空间 (Stage 2 左侧指向左上角 / 任意 3D 站点)
 * 支持：粒子云从镜头后方超车飞来 -> 分层欠阻尼弹簧过冲凝聚 -> 驻留发丝/猫尾空气微摆 -> 越过镜头向右前方飘散！
 */
export function renderStaticCloud3D(ctx, asset, w, h, t, cam, prevCam, opts = {}) {
  const pose = compileStaticCorridorPose(asset);
  if (!pose) return null;

  const {
    worldX = -0.75,
    worldY = 0,
    worldZ = 8.4,
    worldScale = 1.0,
    alpha = 1.0,
    gather = 1.0,
    gatherRate = 0.65,
    disperse = 0.0,
    disperseRate = 0.85,
    // 粒子云从镜头右后方超车而来 (originOffX > 0, originOffZ < 0)
    originOffX = 1.65,
    originOffY = 0.25,
    originOffZ = -5.6,
    disperseDirX = 1.6,
    disperseDirZ = 2.4,
    trailGain = 1.1,
    sizeScale = 1.0,
    eyeGlowBoost = 1.0,
    beat = { pulse: 0 },
  } = opts;

  if (alpha <= 0.005) return null;

  const N = pose.count;
  const gCur = clamp(gather, 0, 1);
  const dtTrail = 1 / 38;
  const gPrev = clamp(gCur - gatherRate * dtTrail, 0, 1);
  const dCur = clamp(disperse, 0, 1);
  const dPrev = clamp(dCur - disperseRate * dtTrail, 0, 1);
  const tPrev = Math.max(0, t - dtTrail);
  const pulse = beat.pulse || 0;

  BUCKET_HEAD_DIM.fill(-1);
  BUCKET_HEAD_BRIGHT.fill(-1);
  let activeDimCount = 0;
  let activeBrightCount = 0;

  const evalPos = (out3, i, tE, gE, dE) => {
    const lx = pose.x[i];
    const ly = pose.y[i];
    const lz = pose.z[i];
    const rk = pose.rank[i];
    const isEye = pose.tag[i] === 1 || pose.tag[i] === 2;
    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];

    // 驻留态轻盈空气微摆（头部与双瞳稳固，发梢、裙摆与猫尾柔和随风荡漾！）
    let swX = 0;
    let swY = 0;
    if (!isEye) {
      const swayW = smoothstep(0.18, 0.92, rk);
      const wave = tE * 1.95 - ly * 2.8 + lx * 1.5;
      swX = Math.sin(wave) * 0.014 * swayW;
      swY = Math.cos(wave * 0.85) * 0.010 * swayW;
    }

    let wx = worldX + (lx + swX) * worldScale;
    let wy = worldY + (ly + swY) * worldScale;
    let wz = worldZ + lz * worldScale;

    if (gE < 0.999) {
      const delay = rk * (isEye ? 0.08 : 0.32);
      const span = isEye ? 0.62 : Math.max(0.56, 1 - delay);
      const lp = clamp((gE - delay) / span, 0, 1);
      const damp = isEye ? 4.3 : clamp(3.85 - rk * 1.45, 2.25, 4.1);
      const freq = isEye ? 4.6 : 4.95 + rk * 0.85;
      const sp = springStep(lp, damp, freq);
      const rem = 1 - sp;
      const whip = tangentialWhip(lp, 4.38, 1.36);

      // 粒子云从后方超车越过镜头，划出宽阔 3D Curl 弧线汇入左侧人物！
      const swirlX = Math.sin(ly * 3.1 + tE * 1.4) * 0.42 + (sA - 0.5) * 0.55;
      const swirlY = Math.cos(lx * 2.8 - tE * 1.2) * 0.36 + (sB - 0.5) * 0.48;
      const offX = originOffX * (0.75 + sC * 0.55) + swirlX;
      const offY = originOffY + swirlY;
      const offZ = originOffZ * (0.65 + sD * 0.75);

      wx += offX * rem + Math.sin(ly * 2.9 + tE * 1.6) * 0.32 * whip * (isEye ? 0.25 : 1.0);
      wy += offY * rem + Math.cos(lx * 2.7 - tE * 1.4) * 0.24 * whip * (isEye ? 0.25 : 1.0);
      wz += offZ * rem;
    }

    if (dE > 0.001) {
      const dp = smoothstep(rk * 0.32, 1.0, dE);
      const dpSq = dp * dp;
      wx += (disperseDirX * (0.7 + sA * 0.7) + Math.sin(ly * 3.3 + tE * 1.6) * 0.45) * dpSq;
      wy += (Math.cos(lx * 3.0 - tE * 1.4) * 0.35 + (sB - 0.5) * 0.4) * dpSq;
      wz += disperseDirZ * (0.6 + sD * 0.9) * dpSq;
    }

    out3[0] = wx;
    out3[1] = wy;
    out3[2] = wz;
  };

  const wCur = new Float32Array(3);
  const wPrev = new Float32Array(3);
  let magSumX = 0;
  let magSumY = 0;
  let magCnt = 0;
  let magZ = 3.0;
  let goldSumX = 0;
  let goldSumY = 0;
  let goldCnt = 0;
  let goldZ = 3.0;

  for (let i = 0; i < N; i++) {
    evalPos(wCur, i, t, gCur, dCur);
    if (!projectWorldPoint(PROJ_CUR, wCur[0], wCur[1], wCur[2], cam, w, h)) continue;
    const sx = PROJ_CUR[0];
    const sy = PROJ_CUR[1];
    const rz = PROJ_CUR[2];
    if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

    const lensFade = smoothstep(0.24, 0.75, rz);
    const dispFade = dCur > 0.001 ? 1 - smoothstep(0.55, 1.0, dCur) : 1;
    const gVis = gCur < 0.999 ? smoothstep(0.0, 0.16, gCur) : 1;
    const pFade = lensFade * dispFade * gVis;
    if (pFade <= 0.01) continue;

    let tailDx = 0;
    let tailDy = 0;
    let tailAlpha = 0;
    if (trailGain > 0.05 && prevCam && (gCur < 0.999 || dCur > 0.001 || Math.abs(cam.z - prevCam.z) > 0.002)) {
      evalPos(wPrev, i, tPrev, gPrev, dPrev);
      if (projectWorldPoint(PROJ_PREV, wPrev[0], wPrev[1], wPrev[2], prevCam, w, h)) {
        const vdx = PROJ_PREV[0] - sx;
        const vdy = PROJ_PREV[1] - sy;
        const spd = Math.hypot(vdx, vdy);
        if (spd > 1.35 && spd < 240) {
          const rawLen = (spd - 1.35) * 1.08 * trailGain;
          const len = rawLen / (1 + rawLen * 0.036);
          const k = len / spd;
          tailDx = vdx * k;
          tailDy = vdy * k;
          tailAlpha = clamp((spd - 1.35) / 8.5, 0, 1);
        }
      }
    }

    const tw = 0.86 + 0.14 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const pw = pose.w[i];
    const pTag = pose.tag[i];
    const isEye = pTag === 1 || pTag === 2;
    const isStar = pTag === 3;
    if (pTag === 1) {
      magSumX += sx;
      magSumY += sy;
      magZ = rz;
      magCnt++;
    } else if (pTag === 2) {
      goldSumX += sx;
      goldSumY += sy;
      goldZ = rz;
      goldCnt++;
    }

    const pr0 = pose.r[i];
    const pg0 = pose.g[i];
    const pb0 = pose.b[i];
    const luma = 0.2126 * pr0 + 0.7152 * pg0 + 0.0722 * pb0;
    const satMult = isEye ? 1.42 : isStar ? 1.24 : 1.54;
    const cr = clamp(luma + (pr0 - luma) * satMult, 0, 255);
    const cg = clamp(luma + (pg0 - luma) * satMult, 0, 255);
    const cb = clamp(luma + (pb0 - luma) * satMult, 0, 255);
    const targetLift = (pw > 0.62 ? 1.16 : 1.22) * tw * pFade;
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
    const isBright = isEye || isStar || pw >= 0.58 || tailAlpha > 0.42;
    const sz = (isEye ? 0.90 + pw * 0.34 : isBright ? 1.16 + pw * 0.44 : 0.78 + pw * 0.38) * sizeScale * perspSz;

    SCR_X[i] = sx - sz * 0.5;
    SCR_Y[i] = sy - sz * 0.5;
    SCR_W[i] = sz;
    SCR_TX[i] = tailDx;
    SCR_TY[i] = tailDy;
    SCR_TALPHA[i] = tailAlpha * pFade;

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

  flushStarBuckets(ctx, alpha, activeDimCount, activeBrightCount, trailGain > 0.05);

  // 驻留态为异色双瞳叠加 100% 像素锁定紧致微光（严格取实际投影双瞳粒子质心，绝无错位！），并返回指尖屏幕坐标！
  let fingerScreen = null;
  const settled = smoothstep(0.65, 0.96, gCur) * (1 - smoothstep(0.05, 0.45, dCur)) * alpha;
  if (settled > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let leftEyePos = null;
    let rightEyePos = null;
    if (magCnt > 16) {
      const lx = magSumX / magCnt;
      const ly = magSumY / magCnt;
      leftEyePos = { x: lx, y: ly };
      const rEye = clamp(18 / Math.max(0.8, magZ), 6, 14);
      stampGlow(ctx, lx, ly, rEye * 1.4, PALETTE.eyeMagenta, 0.19 * settled * eyeGlowBoost, true);
      stampGlow(ctx, lx, ly, rEye * 0.36, '#FF8AC8', 0.22 * settled * eyeGlowBoost, false);
      if (pulse > 0.52) drawCrispCrossFlare(ctx, lx, ly, rEye * 0.85, PALETTE.eyeMagenta, 0.42 * settled);
    }
    if (goldCnt > 16) {
      const rx = goldSumX / goldCnt;
      const ry = goldSumY / goldCnt;
      rightEyePos = { x: rx, y: ry };
      const rEye = clamp(18 / Math.max(0.8, goldZ), 6, 14);
      stampGlow(ctx, rx, ry, rEye * 1.4, PALETTE.eyeGold, 0.19 * settled * eyeGlowBoost, true);
      stampGlow(ctx, rx, ry, rEye * 0.36, '#FFF0B8', 0.22 * settled * eyeGlowBoost, false);
      if (pulse > 0.52) drawCrispCrossFlare(ctx, rx, ry, rEye * 0.85, PALETTE.eyeGold, 0.42 * settled);
    }
    if (pose.fingerTip && projectWorldPoint(PROJ_CUR, worldX + pose.fingerTip.x * worldScale, worldY + pose.fingerTip.y * worldScale, worldZ - 0.04, cam, w, h)) {
      fingerScreen = { x: PROJ_CUR[0], y: PROJ_CUR[1], z: PROJ_CUR[2] };
    }
    // 复刻 stardust_chair.webp：在发夹星饰与轮廓高光顶点点缀极细 ✦ 钻石微星芒（严格避开双瞳）！
    if (pose.starPeaks && pose.starPeaks.length > 0) {
      const pkCnt = Math.min(pose.starPeaks.length, 14);
      for (let k = 0; k < pkCnt; k++) {
        const pk = pose.starPeaks[k];
        if (!projectWorldPoint(PROJ_CUR, worldX + pk.x * worldScale, worldY + pk.y * worldScale, worldZ - 0.05, cam, w, h)) continue;
        if (leftEyePos && Math.hypot(PROJ_CUR[0] - leftEyePos.x, PROJ_CUR[1] - leftEyePos.y) < 30) continue;
        if (rightEyePos && Math.hypot(PROJ_CUR[0] - rightEyePos.x, PROJ_CUR[1] - rightEyePos.y) < 30) continue;
        const twPk = 0.5 + 0.5 * Math.sin(t * (3.4 + (k % 4) * 1.1) + k * 2.1);
        const rPk = (5.0 + twPk * 6.5 + pulse * 3.5) * (k < 3 ? 1.28 : 0.85);
        const colPk = k % 3 === 0 ? '#FFE082' : k % 3 === 1 ? '#D6B8FF' : '#96F0FF';
        drawCrispCrossFlare(ctx, PROJ_CUR[0], PROJ_CUR[1], rPk, colPk, (0.40 + twPk * 0.45) * settled);
      }
    }
    ctx.restore();
  }

  return { fingerScreen, settled };
}

/**
 * 公共 4096 级真彩分桶渲染器（先画纤细半透明速度尾迹，再画锐利宝石星尘核）
 */
function flushStarBuckets(ctx, alpha, activeDimCount, activeBrightCount, drawTrails) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  if (drawTrails) {
    ctx.lineCap = 'round';
    ctx.globalAlpha = clamp(alpha * 0.36, 0, 1);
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
          const hy = SCR_Y[p] + SCR_W[p] * 0.5;
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx + SCR_TX[p], hy + SCR_TY[p]);
        }
        p = NEXT_DIM[p];
      }
      if (hasPath) ctx.stroke();
    }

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
          const hy = SCR_Y[p] + SCR_W[p] * 0.5;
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
      ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_W[p]);
      p = NEXT_DIM[p];
    }
  }

  ctx.globalAlpha = clamp(alpha * 0.98, 0, 1);
  for (let bIdx = 0; bIdx < activeBrightCount; bIdx++) {
    const bucket = ACTIVE_BRIGHT_LIST[bIdx];
    ctx.fillStyle = COLOR_LUT[bucket];
    let p = BUCKET_HEAD_BRIGHT[bucket];
    while (p !== -1) {
      ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_W[p]);
      p = NEXT_BRIGHT[p];
    }
  }

  ctx.restore();
}
