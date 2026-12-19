/**
 * V7.2 Scene 1 单一 24,000 粒子团 × 紫蓝星河 / 紫金星雕 3D 走廊引擎 (stardustCorridor.js)
 *   1. 全程零毛刺直线拖尾：所有粒子保持清脆多尺度晶莹星砂颗粒 (0.75–2.6px) + 流场内 ~110 颗闪烁迷你四角星 ✦！
 *   2. 打破 Hilbert 队列编队：引入确定性双射混洗 (PERM_B) + 独立高斯径向散度，绝不出现成排方块/梳毛条纹！
 *   3. 真正三段式「风吹消融 -> 独立 3D 紫蓝银河星河中继态 -> 有机凝结紫金星雕」：
 *        - 离开站 A：双瞳先温和熄灭回归星砂 -> 发梢与裙摆顺风飘散成紫蓝星雾
 *        - 中段飞行：24,000 粒子化作一条不断裂的 3D S 形紫蓝银河丝带（核密边疏高斯羽化 + 110 颗 ✦ 星芒 + 皇家靛蓝/紫罗兰/星辉蓝紫）
 *        - 抵达站 B：银河自然向内收缩凝结出暗芯紫金轮廓 -> 仅在轮廓基本成形后的末段 (u > 0.80) 才「画龙点睛」缓缓点亮洋红/暖金异色双瞳！
 *   4. 停驻态无缝微风逸散星屑与闪烁相位对齐（零 1 帧跳变）+ 单根极细倾斜 3D 天体星轨椭圆环！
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

// 3D 走廊稀疏远景微星（克制深空紫蓝-紫晶色系，不喧宾夺主）
const AMBIENT_COUNT = 1400;
const AMB_X = new Float32Array(AMBIENT_COUNT);
const AMB_Y = new Float32Array(AMBIENT_COUNT);
const AMB_Z = new Float32Array(AMBIENT_COUNT);
const AMB_SPD = new Float32Array(AMBIENT_COUNT);
const AMB_COL = new Uint8Array(AMBIENT_COUNT);
const AMB_SZ = new Float32Array(AMBIENT_COUNT);
const AMB_PALETTE = ['#5E52D8', '#445ED8', '#787EE8', '#A8B2EC', '#4E3EC8', '#867CE6'];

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

// 银河飞行内嵌迷你四角星 ✦ 缓存（按航段色彩剧本动态切换宝石色盘）
const MAX_RIVER_STARS = 130;
const RST_X = new Float32Array(MAX_RIVER_STARS);
const RST_Y = new Float32Array(MAX_RIVER_STARS);
const RST_R = new Float32Array(MAX_RIVER_STARS);
const RST_A = new Float32Array(MAX_RIVER_STARS);
const RST_C = new Uint8Array(MAX_RIVER_STARS);
// 统一全局 ✦ 宝石色槽：0–2 暖天星金 / 3–5 皇家紫晶 / 6–8 电光紫蓝
const RIVER_STAR_PALETTE = [
  '#FFE494', // 0: 暖天星金
  '#FFF2C8', // 1: 香槟星辉白金
  '#FFD068', // 2: 灿金
  '#D8B8FF', // 3: 柔紫晶
  '#B088FF', // 4: 皇家紫
  '#C69EFF', // 5: 薰衣草紫
  '#C4D4FF', // 6: 星辉紫蓝高光
  '#7A96FF', // 7: 电光紫蓝
  '#5A78FF', // 8: 皇家蓝紫
];

// 三组高纯净宝石星砂色库（零混色脏褐）：[r, g, b, targetPw]
const BANK_TMP = new Float32Array(4);
function sampleGoldBank(out4, v) {
  if (v > 0.80) {
    out4[0] = 255; out4[1] = 246; out4[2] = 212; out4[3] = 0.92; // #FFF6D4
  } else if (v > 0.50) {
    out4[0] = 255; out4[1] = 232; out4[2] = 158; out4[3] = 0.76; // #FFE89E
  } else if (v > 0.22) {
    out4[0] = 250; out4[1] = 200; out4[2] = 84; out4[3] = 0.58;  // #FAC854
  } else {
    out4[0] = 216; out4[1] = 156; out4[2] = 60; out4[3] = 0.44;  // #D89C3C
  }
}
function sampleVioletBank(out4, v) {
  if (v > 0.84) {
    out4[0] = 226; out4[1] = 204; out4[2] = 255; out4[3] = 0.90; // #E2CCFF
  } else if (v > 0.54) {
    out4[0] = 180; out4[1] = 130; out4[2] = 255; out4[3] = 0.70; // #B482FF
  } else if (v > 0.24) {
    out4[0] = 132; out4[1] = 88; out4[2] = 238; out4[3] = 0.46;  // #8458EE
  } else {
    out4[0] = 78; out4[1] = 44; out4[2] = 168; out4[3] = 0.34;   // #4E2CA8
  }
}
function sampleVioletBlueBank(out4, v) {
  if (v > 0.84) {
    out4[0] = 196; out4[1] = 212; out4[2] = 255; out4[3] = 0.92; // #C4D4FF
  } else if (v > 0.54) {
    out4[0] = 132; out4[1] = 158; out4[2] = 255; out4[3] = 0.70; // #849EFF
  } else if (v > 0.24) {
    out4[0] = 80; out4[1] = 100; out4[2] = 255; out4[3] = 0.46;  // #5064FF
  } else {
    out4[0] = 46; out4[1] = 54; out4[2] = 192; out4[3] = 0.34;   // #2E36C0
  }
}
const BANK_TMP_B = new Float32Array(4);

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
 * 计算倾斜 3D 天体星轨椭圆环上指定角度的世界坐标 (写入 out3: [wx, wy, wz])
 */
export function evalOrbitRingPoint3D(out3, ring, angle) {
  const {
    cx = 0,
    cy = 0.20,
    cz = 3.0,
    rx = 1.35,
    rz = 1.35,
    tiltX = 0.14,
    tiltZ = 0.06,
  } = ring;
  const cosTX = Math.cos(tiltX);
  const sinTX = Math.sin(tiltX);
  const cosTZ = Math.cos(tiltZ);
  const sinTZ = Math.sin(tiltZ);
  const lx = Math.cos(angle) * rx;
  const lz0 = Math.sin(angle) * rz;
  const ly1 = -lz0 * sinTX;
  const lz1 = lz0 * cosTX;
  out3[0] = cx + (lx * cosTZ - ly1 * sinTZ);
  out3[1] = cy + (lx * sinTZ + ly1 * cosTZ);
  out3[2] = cz + lz1;
  return out3;
}

/**
 * 绘制单根极细倾斜 3D 天体星轨椭圆环（仅首镜保留，支持关闭内置小星珠改由全局领航 ✦ 接管）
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
    color = '#A69EFF',
    alpha = 0.45,
    beadAngle = null,
    beadGlow = '#A88CFF',
    beadCore = '#FFE6A2',
    showBead = true,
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

  if (showBead) {
    const ba = beadAngle != null ? beadAngle : t * 0.55;
    evalOrbitRingPoint3D(W_CUR, ring, ba);
    if (projectWorldPoint(PROJ_CUR, W_CUR[0], W_CUR[1], W_CUR[2], cam, w, h)) {
      const bx = PROJ_CUR[0];
      const by = PROJ_CUR[1];
      stampGlow(ctx, bx, by, 14, beadGlow, 0.28 * alpha, true);
      drawCrispCrossFlare(ctx, bx, by, 8.5, beadCore, 0.85 * alpha);
    }
  }
  ctx.restore();
}

const RW_P0 = new Float32Array(3);
const RW_P1 = new Float32Array(3);
const RW_P2 = new Float32Array(3);
const RW_P3 = new Float32Array(3);

/**
 * 绘制宽敞暗房走廊两侧双色霓虹虚线跑道灯条 + 近处墙角/地面柔和漫反射 + 尽头端墙终结灯线
 * （与 3D 走廊相机完全共坐标系，到达站 4 坐姿回眸时清晰抵达走廊尽头！）
 */
function drawNeonRunwayStrips3D(ctx, w, h, t, cam, runway) {
  if (!runway || runway.alpha <= 0.005) return;
  const {
    alpha = 0,
    igniteZ = 20.0,
    halfW = 3.55,
    floorY = 1.08,
    stride = 1.42,
    dashLen = 0.64,
    zMin = 1.8,
    zMax = 17.35,
    endWall = true,
    colA = '#E84BFF',       // 洋红霓虹
    coreA = '#FFD6FF',
    colB = '#F5C04A',       // 暖金霓虹
    coreB = '#FFF4D0',
    pulseBoost = 0,
    sprintStretch = 0,      // 16s 摇滚冲刺期略微拉长灯段增强速度感
  } = runway;

  const effDash = dashLen * (1 + sprintStretch * 0.45);
  const firstIdx = Math.max(0, Math.floor((Math.max(zMin, cam.z + 0.15) - zMin) / stride) - 1);
  const lastIdx = Math.ceil((Math.min(zMax, cam.z + 20.0) - zMin) / stride) + 1;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  for (let side = -1; side <= 1; side += 2) {
    const wx = side * halfW;
    const inwardX = wx - side * 0.92; // 更宽敞的近处地面泛光
    const wallTopY = floorY - 0.72;   // 更立体的近处墙角洗墙光

    for (let idx = firstIdx; idx <= lastIdx; idx++) {
      const z0 = zMin + idx * stride;
      const z1 = z0 + effDash;
      // 尽头只保留完整灯段，绝不截断出半截残段（且用基础 dashLen 判定避免冲刺拉伸时末段闪烁进出）
      if (z1 <= cam.z + 0.28 || z0 + dashLen > zMax) continue;

      // 跑道灯近 -> 远逐节顺序点亮波（紧凑开启窗 + 点亮瞬间微弱镇流器闪峰）
      const segIgnite = smoothstep(z0, z0 + 0.42, igniteZ);
      if (segIgnite <= 0.01) continue;
      const strikeFlash = Math.exp(-Math.pow((igniteZ - (z0 + 0.22)) / 0.48, 2)) * 0.42;

      const zStart = Math.max(z0, cam.z + 0.28);
      const zEnd = z1;
      if (zEnd <= zStart + 0.04) continue;

      const midZ = (zStart + zEnd) * 0.5 - cam.z;
      const nearFade = smoothstep(0.28, 1.35, midZ);
      const farFade = 1 - smoothstep(10.5, 19.5, midZ);
      const segA = alpha * segIgnite * nearFade * farFade * (1 + pulseBoost * 0.24 + strikeFlash);
      if (segA <= 0.01) continue;

      if (!projectWorldPoint(RW_P0, wx, floorY, zStart, cam, w, h)) continue;
      if (!projectWorldPoint(RW_P1, wx, floorY, zEnd, cam, w, h)) continue;

      if (
        (RW_P0[0] < -180 && RW_P1[0] < -180) ||
        (RW_P0[0] > w + 180 && RW_P1[0] > w + 180) ||
        (RW_P0[1] < -120 && RW_P1[1] < -120) ||
        (RW_P0[1] > h + 120 && RW_P1[1] > h + 120)
      ) {
        continue;
      }

      const isWarm = (idx & 1) === 1;
      const neonCol = isWarm ? colB : colA;
      const coreCol = isWarm ? coreB : coreA;
      const breathe = 0.88 + 0.12 * Math.sin(t * 2.2 - idx * 0.55);
      const curA = segA * breathe;

      // 1) 近处地面柔和泛光
      if (
        midZ < 15.0 &&
        projectWorldPoint(RW_P2, inwardX, floorY, zEnd, cam, w, h) &&
        projectWorldPoint(RW_P3, inwardX, floorY, zStart, cam, w, h)
      ) {
        const gFloor = ctx.createLinearGradient(
          (RW_P0[0] + RW_P1[0]) * 0.5,
          (RW_P0[1] + RW_P1[1]) * 0.5,
          (RW_P2[0] + RW_P3[0]) * 0.5,
          (RW_P2[1] + RW_P3[1]) * 0.5
        );
        gFloor.addColorStop(0, rgba(neonCol, curA * 0.15));
        gFloor.addColorStop(0.45, rgba(neonCol, curA * 0.05));
        gFloor.addColorStop(1, rgba(neonCol, 0));
        ctx.fillStyle = gFloor;
        ctx.beginPath();
        ctx.moveTo(RW_P0[0], RW_P0[1]);
        ctx.lineTo(RW_P1[0], RW_P1[1]);
        ctx.lineTo(RW_P2[0], RW_P2[1]);
        ctx.lineTo(RW_P3[0], RW_P3[1]);
        ctx.closePath();
        ctx.fill();
      }

      // 2) 近处墙角柔和立面泛光
      if (
        midZ < 14.0 &&
        projectWorldPoint(RW_P2, wx, wallTopY, zEnd, cam, w, h) &&
        projectWorldPoint(RW_P3, wx, wallTopY, zStart, cam, w, h)
      ) {
        const gWall = ctx.createLinearGradient(
          (RW_P0[0] + RW_P1[0]) * 0.5,
          (RW_P0[1] + RW_P1[1]) * 0.5,
          (RW_P2[0] + RW_P3[0]) * 0.5,
          (RW_P2[1] + RW_P3[1]) * 0.5
        );
        gWall.addColorStop(0, rgba(neonCol, curA * 0.13));
        gWall.addColorStop(0.5, rgba(neonCol, curA * 0.04));
        gWall.addColorStop(1, rgba(neonCol, 0));
        ctx.fillStyle = gWall;
        ctx.beginPath();
        ctx.moveTo(RW_P0[0], RW_P0[1]);
        ctx.lineTo(RW_P1[0], RW_P1[1]);
        ctx.lineTo(RW_P2[0], RW_P2[1]);
        ctx.lineTo(RW_P3[0], RW_P3[1]);
        ctx.closePath();
        ctx.fill();
      }

      // 3) 霓虹灯管三层光学描边
      const perspW = clamp(6.6 / Math.max(0.8, midZ), 0.75, 4.2);

      ctx.strokeStyle = rgba(neonCol, curA * 0.24);
      ctx.lineWidth = perspW * 4.2;
      ctx.beginPath();
      ctx.moveTo(RW_P0[0], RW_P0[1]);
      ctx.lineTo(RW_P1[0], RW_P1[1]);
      ctx.stroke();

      ctx.strokeStyle = rgba(neonCol, curA * 0.62);
      ctx.lineWidth = perspW * 1.65;
      ctx.beginPath();
      ctx.moveTo(RW_P0[0], RW_P0[1]);
      ctx.lineTo(RW_P1[0], RW_P1[1]);
      ctx.stroke();

      ctx.strokeStyle = rgba(coreCol, curA * 0.88);
      ctx.lineWidth = Math.max(0.8, perspW * 0.55);
      ctx.beginPath();
      ctx.moveTo(RW_P0[0], RW_P0[1]);
      ctx.lineTo(RW_P1[0], RW_P1[1]);
      ctx.stroke();
    }
  }

  // 4. 走廊尽头端墙水平终结灯线 (z = zMax)：到达站 4 坐姿回眸时清晰表达「走到尽头、抵达目标」的终结感！
  if (endWall && zMax > cam.z + 0.6) {
    const dzEnd = zMax - cam.z;
    const endIgnite = smoothstep(zMax - 1.5, zMax + 0.5, igniteZ);
    const endVis = alpha * endIgnite * (1 - smoothstep(9.5, 17.5, dzEnd)) * (1 + pulseBoost * 0.22);
    if (endVis > 0.01) {
      const segs = 6;
      const segSpan = (halfW * 2) / segs;
      const wallTopY = floorY - 0.78;
      const floorInZ = zMax - 0.95;
      for (let k = 0; k < segs; k++) {
        const x0 = -halfW + k * segSpan + 0.14;
        const x1 = -halfW + (k + 1) * segSpan - 0.14;
        if (!projectWorldPoint(RW_P0, x0, floorY, zMax, cam, w, h)) continue;
        if (!projectWorldPoint(RW_P1, x1, floorY, zMax, cam, w, h)) continue;

        const isWarm = (k & 1) === 1;
        const neonCol = isWarm ? colB : colA;
        const coreCol = isWarm ? coreB : coreA;
        const curA = endVis * (0.86 + 0.14 * Math.sin(t * 2.0 + k * 0.9));

        // 端墙立面微弱洗墙光
        if (
          projectWorldPoint(RW_P2, x1, wallTopY, zMax, cam, w, h) &&
          projectWorldPoint(RW_P3, x0, wallTopY, zMax, cam, w, h)
        ) {
          const gBack = ctx.createLinearGradient(
            (RW_P0[0] + RW_P1[0]) * 0.5,
            (RW_P0[1] + RW_P1[1]) * 0.5,
            (RW_P2[0] + RW_P3[0]) * 0.5,
            (RW_P2[1] + RW_P3[1]) * 0.5
          );
          gBack.addColorStop(0, rgba(neonCol, curA * 0.14));
          gBack.addColorStop(0.55, rgba(neonCol, curA * 0.04));
          gBack.addColorStop(1, rgba(neonCol, 0));
          ctx.fillStyle = gBack;
          ctx.beginPath();
          ctx.moveTo(RW_P0[0], RW_P0[1]);
          ctx.lineTo(RW_P1[0], RW_P1[1]);
          ctx.lineTo(RW_P2[0], RW_P2[1]);
          ctx.lineTo(RW_P3[0], RW_P3[1]);
          ctx.closePath();
          ctx.fill();
        }

        // 端墙前方地面微弱反光
        if (
          projectWorldPoint(RW_P2, x1, floorY, floorInZ, cam, w, h) &&
          projectWorldPoint(RW_P3, x0, floorY, floorInZ, cam, w, h)
        ) {
          const gEndFloor = ctx.createLinearGradient(
            (RW_P0[0] + RW_P1[0]) * 0.5,
            (RW_P0[1] + RW_P1[1]) * 0.5,
            (RW_P2[0] + RW_P3[0]) * 0.5,
            (RW_P2[1] + RW_P3[1]) * 0.5
          );
          gEndFloor.addColorStop(0, rgba(neonCol, curA * 0.14));
          gEndFloor.addColorStop(1, rgba(neonCol, 0));
          ctx.fillStyle = gEndFloor;
          ctx.beginPath();
          ctx.moveTo(RW_P0[0], RW_P0[1]);
          ctx.lineTo(RW_P1[0], RW_P1[1]);
          ctx.lineTo(RW_P2[0], RW_P2[1]);
          ctx.lineTo(RW_P3[0], RW_P3[1]);
          ctx.closePath();
          ctx.fill();
        }

        const perspW = clamp(6.6 / Math.max(0.8, dzEnd), 0.75, 4.0);
        ctx.strokeStyle = rgba(neonCol, curA * 0.22);
        ctx.lineWidth = perspW * 4.0;
        ctx.beginPath();
        ctx.moveTo(RW_P0[0], RW_P0[1]);
        ctx.lineTo(RW_P1[0], RW_P1[1]);
        ctx.stroke();

        ctx.strokeStyle = rgba(neonCol, curA * 0.58);
        ctx.lineWidth = perspW * 1.55;
        ctx.beginPath();
        ctx.moveTo(RW_P0[0], RW_P0[1]);
        ctx.lineTo(RW_P1[0], RW_P1[1]);
        ctx.stroke();

        ctx.strokeStyle = rgba(coreCol, curA * 0.84);
        ctx.lineWidth = Math.max(0.8, perspW * 0.5);
        ctx.beginPath();
        ctx.moveTo(RW_P0[0], RW_P0[1]);
        ctx.lineTo(RW_P1[0], RW_P1[1]);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/**
 * 渲染 3D 深空背景微星、极克制纵深基准、双色霓虹跑道虚线与倾斜 3D 天体轨道环
 */
export function renderCorridorEnvironment(ctx, w, h, t, cam, _prevCam, opts = {}) {
  const {
    floorAlpha = 0.16,
    ambientAlpha = 0.82,
    flowBoost = 1.0,
    ambientTravel = null, // 单调递增连续航程积分，彻底消除切换加速时的星场瞬移/倒飞！
    orbitRings = null, // [{ cx, cy, cz, rx, rz, tiltX, tiltZ, color, alpha, showBead }]
    neonRunway = null, // { alpha, igniteZ, halfW, floorY, zMax, endWall, colA, colB, pulseBoost, sprintStretch }
  } = opts;

  ctx.save();

  // 1. 极淡深空微星背景（纯晶莹星点，零毛刺拉丝！）
  if (ambientAlpha > 0.01) {
    const spanZ = 24.0;
    const travelPhase = ambientTravel != null ? ambientTravel : t * flowBoost;
    ctx.globalCompositeOperation = 'source-over';
    for (let c = 0; c < AMB_PALETTE.length; c++) {
      ctx.fillStyle = AMB_PALETTE[c];
      for (let i = 0; i < AMBIENT_COUNT; i++) {
        if (AMB_COL[i] !== c) continue;
        const driftZ = travelPhase * AMB_SPD[i] * 0.65;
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
    const endZ = Math.min(neonRunway?.zMax ?? 22, startZ + 18);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    for (let z = startZ; z <= endZ; z += 1.5) {
      const dz = z - cam.z;
      if (dz < 0.6) continue;
      const depthFade = smoothstep(0.6, 2.2, dz) * (1 - smoothstep(10.0, 18.0, dz));
      if (depthFade <= 0.02) continue;
      for (let gx = -3; gx <= 3; gx++) {
        const wx = gx * 0.85;
        if (!projectWorldPoint(PROJ_CUR, wx, 1.06, z, cam, w, h)) continue;
        const sx = PROJ_CUR[0];
        const sy = PROJ_CUR[1];
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        const sz = clamp(2.4 / dz, 0.7, 1.8);
        ctx.fillStyle = rgba('#6E74E8', floorAlpha * depthFade * 0.38);
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }
  }

  // 3. 走廊两侧双色霓虹虚线跑道灯条与尽头端墙灯线
  if (neonRunway && neonRunway.alpha > 0.005) {
    drawNeonRunwayStrips3D(ctx, w, h, t, cam, neonRunway);
  }

  // 4. 倾斜 3D 天体星轨椭圆环（仅首镜驻留使用）
  if (orbitRings && orbitRings.length > 0) {
    for (let k = 0; k < orbitRings.length; k++) {
      drawTiltedOrbitRing3D(ctx, w, h, cam, t, orbitRings[k]);
    }
  }

  ctx.restore();
}

const GUIDE_PROJ = new Float32Array(3);
const GUIDE_TAIL_PROJ = new Float32Array(3);

/**
 * 绘制全程唯一的 3D 领航十字星 ✦（零硬线，飞行时带细碎晶莹星屑自然衔接后方条形粒子彗尾）
 */
export function renderGuideStar3D(ctx, w, h, t, cam, guide) {
  if (!guide || guide.alpha <= 0.01) return;
  const {
    wx = 0,
    wy = 0,
    wz = 3.0,
    alpha = 1.0,
    size = 18,
    glowHex = '#D89CFF',
    coreHex = '#FFF4D0',
    accentHex = '#FFE08A',
    dashedRingAlpha = 0,
    dashedRingR = 32,
    burst = 0,
    companionSparks = 0,
    tailPoints = null, // [{ wx, wy, wz, a }]
  } = guide;

  if (!projectWorldPoint(GUIDE_PROJ, wx, wy, wz, cam, w, h)) return;
  const sx = GUIDE_PROJ[0];
  const sy = GUIDE_PROJ[1];
  const rz = GUIDE_PROJ[2];
  if (sx < -120 || sx > w + 120 || sy < -120 || sy > h + 120) return;

  const depthScale = clamp(2.85 / Math.max(0.85, rz), 0.58, 1.55);
  const rMain = (size + burst * 20) * depthScale;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 飞行领航时的柔和晶莹星屑尾迹（自然融入后方彗星粒子流，绝无生硬白线！）
  if (tailPoints && tailPoints.length > 0) {
    for (let k = 0; k < tailPoints.length; k++) {
      const tp = tailPoints[k];
      if (!projectWorldPoint(GUIDE_TAIL_PROJ, tp.wx, tp.wy, tp.wz, cam, w, h)) continue;
      const tx = GUIDE_TAIL_PROJ[0];
      const ty = GUIDE_TAIL_PROJ[1];
      const ta = tp.a * alpha;
      if (ta <= 0.01) continue;
      const spSz = Math.max(1.2, (3.4 - k * 0.22) * depthScale);
      const col = k % 3 === 0 ? accentHex : k % 3 === 1 ? coreHex : glowHex;
      if (k < 4) {
        stampGlow(ctx, tx, ty, spSz * 3.8, col, ta * 0.24, true);
      }
      ctx.fillStyle = rgba(col, ta * 0.78);
      ctx.fillRect(tx - spSz * 0.5, ty - spSz * 0.5, spSz, spSz);
    }
  }

  // 2. 十字星主体多层次光学辉光 + 锐利四角十字星芒 ✦
  stampGlow(ctx, sx, sy, rMain * 2.35, glowHex, (0.28 + burst * 0.28) * alpha, true);
  stampGlow(ctx, sx, sy, rMain * 0.92, accentHex, (0.42 + burst * 0.30) * alpha, false);
  drawCrispCrossFlare(ctx, sx, sy, rMain, coreHex, clamp((0.92 + burst * 0.15) * alpha, 0, 1));

  // 3. 站点伴生微星芒（站 2 / 站 3 驻留时轻轻绽放）
  if (companionSparks > 0.02) {
    const cs = companionSparks * alpha;
    drawCrispCrossFlare(ctx, sx + 24 * depthScale, sy - 15 * depthScale, (6.0 + burst * 3) * depthScale, accentHex, 0.54 * cs);
    drawCrispCrossFlare(ctx, sx - 20 * depthScale, sy + 18 * depthScale, (5.2 + burst * 2.5) * depthScale, glowHex, 0.56 * cs);
  }

  // 4. 站 2 驻留极淡天球虚线环
  if (dashedRingAlpha > 0.01) {
    ctx.strokeStyle = rgba('#B884FF', 0.26 * dashedRingAlpha * alpha);
    ctx.lineWidth = 0.85;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, (dashedRingR + burst * 14) * depthScale, t * 0.4, t * 0.4 + TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

/**
 * 编译 24,000 点暗芯星尘点云为 TypedArray：
 *   - r, g, b: 原始无损提取 RGB（供 'original' 模式原汁原味还原！）
 *   - gvR, gvG, gvB: 'gold_violet'（站 1 专属暖香槟金 + 深紫晶定妆色）
 *   - rvR, rvG, rvB: 'royal_violet'（站 2 专属皇家紫晶主导 + 极少量星饰微金定妆色）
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
  const gvR = new Float32Array(count);
  const gvG = new Float32Array(count);
  const gvB = new Float32Array(count);
  const rvR = new Float32Array(count);
  const rvG = new Float32Array(count);
  const rvB = new Float32Array(count);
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

  const wSamples = [];
  for (let i = 0; i < count; i++) {
    const p = pts[i];
    if ((p[7] | 0) === 0) wSamples.push(p[2]);
  }
  wSamples.sort((a, bVal) => a - bVal);
  const wP18 = wSamples.length ? wSamples[Math.floor(wSamples.length * 0.18)] : 0.22;
  const wP94 = wSamples.length ? wSamples[Math.floor(wSamples.length * 0.94)] : 0.72;
  const wSpan = Math.max(0.15, wP94 - wP18);

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const px = p[0];
    const py = p[1];
    const pw = p[2];
    const pr0 = p[3];
    const pg0 = p[4];
    const pb0 = p[5];
    const tg = p[7] | 0;
    x[i] = px;
    y[i] = py;
    w[i] = pw;
    r[i] = pr0;
    g[i] = pg0;
    b[i] = pb0;
    tag[i] = tg;

    const coreD = clamp(Math.hypot(px - eyeCx, (py - eyeCy) * 0.78) / 1.25, 0, 1);
    const isIris = tg === 1 || tg === 2;
    z[i] = isIris
      ? -0.04 + (SEED_C[i] - 0.5) * 0.025
      : (SEED_C[i] - 0.5) * 0.11 + coreD * 0.12 - 0.05;
    edgeFactor[i] = isIris ? 0 : coreD;

    if (isIris) {
      // 严守异色瞳像素锁定（tg=1 洋红 #FF3E9D / tg=2 暖金 #FFC94A），绝不偏色！
      gvR[i] = pr0; gvG[i] = pg0; gvB[i] = pb0;
      rvR[i] = pr0; rvG[i] = pg0; rvB[i] = pb0;
    } else if (tg === 3) {
      // 星饰粒子 (tg=3)：高贵璀璨香槟天星金 (#FFD66E -> #FFF2BE)
      const stL = clamp((pw - 0.45) / 0.55, 0, 1);
      gvR[i] = 255; gvG[i] = lerp(214, 242, stL); gvB[i] = lerp(110, 188, stL);
      rvR[i] = 255; rvG[i] = lerp(218, 242, stL); rvB[i] = lerp(124, 192, stL);
    } else {
      const origLum = (0.2126 * pr0 + 0.7152 * pg0 + 0.0722 * pb0) / 255;
      const normW = clamp((pw - wP18) / wSpan, 0, 1);

      // 1) 'gold_violet' (站 1 原版 V7.2 暖香槟金 + 深紫晶底色)
      const warmHint = clamp((pr0 - pb0 - 4) / 48, 0, 1);
      const rimGold = smoothstep(0.58, 0.94, normW);
      const goldW = clamp(Math.max(rimGold, warmHint * 0.72 * smoothstep(0.28, 0.72, normW)), 0, 1);

      const lumScaleGV = clamp(Math.pow(origLum, 0.84) * 1.24, 0.10, 1.08);
      const vioR = lerp(112, 202, normW) * lumScaleGV;
      const vioG = lerp(48, 102, normW) * lumScaleGV;
      const vioB = lerp(176, 255, normW) * lumScaleGV;

      const goldBright = lerp(0.86, 1.0, smoothstep(0.60, 1.0, normW));
      const gldR = lerp(250, 255, rimGold) * goldBright;
      const gldG = lerp(200, 232, rimGold) * goldBright;
      const gldB = lerp(84, 146, rimGold) * goldBright;

      gvR[i] = lerp(pr0, lerp(vioR, gldR, goldW), 0.84);
      gvG[i] = lerp(pg0, lerp(vioG, gldG, goldW), 0.84);
      gvB[i] = lerp(pb0, lerp(vioB, gldB, goldW), 0.84);

      // 2) 'royal_violet' (站 2 皇家紫晶主导 #6034C8 -> #A86EFF -> #DCBAFF，仅顶峰 normW > 0.92 微点香槟金!)
      const lumScaleRV = clamp(Math.pow(origLum, 0.85) * 1.24, 0.10, 1.08);
      const hiMix = smoothstep(0.66, 0.96, normW);
      const royR = lerp(lerp(96, 168, normW), 220, hiMix) * lumScaleRV;
      const royG = lerp(lerp(52, 110, normW), 186, hiMix) * lumScaleRV;
      const royB = lerp(lerp(200, 255, normW), 255, hiMix) * lumScaleRV;
      const microGold = smoothstep(0.92, 0.99, normW);

      rvR[i] = lerp(pr0, lerp(royR, 255, microGold), 0.86);
      rvG[i] = lerp(pg0, lerp(royG, 224, microGold), 0.86);
      rvB[i] = lerp(pb0, lerp(royB, 138, microGold), 0.86);
    }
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
    gvR,
    gvG,
    gvB,
    rvR,
    rvG,
    rvB,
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

function getPoseGradeChannels(pose, mode) {
  if (mode === 'gold_violet') return { r: pose.gvR, g: pose.gvG, b: pose.gvB, sat: 1.32 };
  if (mode === 'royal_violet') return { r: pose.rvR, g: pose.rvG, b: pose.rvB, sat: 1.34 };
  return { r: pose.r, g: pose.g, b: pose.b, sat: 1.54 };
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
 * 统一三段飞行的 3D 条形彗星丝带主轴（同时驱动 24,000 粒子彗尾与领航十字星 ✦，100% 同轨零脱节！）
 */
export function evalUnifiedRibbonSpine3D(out3, s, p0, p3, flightProfile = 'tunnel_sprint') {
  const env = Math.sin(s * Math.PI);
  const envP = Math.pow(Math.max(0, env), 0.55);
  const s2 = Math.sin(s * TAU);
  if (flightProfile === 'overtake_left') {
    // 站 1 -> 站 2：顺滑大弧线从右前扬起，优雅斜扫向左前方指星站位（无生硬折返）
    out3[0] = lerp(p0.x, p3.x, s) + env * 0.92 * (1 - s * 0.65);
    out3[1] = lerp(p0.y, p3.y, s) - env * 0.46;
    out3[2] = lerp(p0.z, p3.z, s + env * 0.06);
  } else if (flightProfile === 'sweep_right') {
    // 站 2 -> 站 3：从左上轻盈拉起，舒展斜贯走廊俯冲落入右侧蹲姿站位
    out3[0] = lerp(p0.x, p3.x, s) - s2 * 0.58 * envP + env * 0.24;
    out3[1] = lerp(p0.y, p3.y, s) - env * 0.54;
    out3[2] = lerp(p0.z, p3.z, s + env * 0.06);
  } else {
    // 'tunnel_sprint' 站 3 -> 站 4：舒展的高动势大弧线横扫左上再柔和旋入正中椅子（消除末段急甩折返）
    out3[0] = lerp(p0.x, p3.x, s) - env * 1.38 * (1 - s * 0.35) + s2 * 0.32 * envP;
    out3[1] = lerp(p0.y, p3.y, s) - env * 0.66 - s2 * 0.20 * envP;
    out3[2] = lerp(p0.z, p3.z, s + env * 0.08);
  }
  return out3;
}

/**
 * 统一彗星头部推进相位（确保粒子彗首与领航 ✦ 严格同步）
 */
export function evalCometHeadPhase(u) {
  const c = clamp(u, 0, 1);
  return clamp(easeInOutCubic(c) * 0.72 + easeOutCubic(c) * 0.28, 0, 1);
}

const SPINE_TMP_NEXT = new Float32Array(3);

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
    poseGradeA = 'original',   // 'gold_violet' | 'royal_violet' | 'original'
    poseGradeB = poseGradeA,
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

  const chA = getPoseGradeChannels(poseA, poseGradeA);
  const chB = getPoseGradeChannels(poseB, poseGradeB);

  const N = Math.min(poseA.count, poseB.count, MAX_CLOUD_PTS);
  const uCur = clamp(flightU, 0, 1);
  const eCur = clamp(entryGather, 0, 1);
  const isOpeningGather = uCur <= 0.0005 && eCur < 0.999;
  const isOvertakeLeft = flightProfile === 'overtake_left';
  const isSweepRight = flightProfile === 'sweep_right';
  // 动态航段散落星尘比例（零混色脏褐、边界平滑渐变）
  const goldShare12 = lerp(0.65, 0.15, smoothstep(0.12, 0.88, uCur));
  const shift23 = smoothstep(0.10, 0.90, uCur);
  const goldCut23 = lerp(0.0, 0.10, shift23);
  const vbCut23 = lerp(0.80, 0.35, shift23);
  const pulse = beat.pulse || 0;
  const rms = beat.rms || 0;
  const high = beat.high || 0;

  const cosRA = Math.cos(stationA.rotY || 0);
  const sinRA = Math.sin(stationA.rotY || 0);
  const cosRB = Math.cos(stationB.rotY || 0);
  const sinRB = Math.sin(stationB.rotY || 0);
  const scA = stationA.scale ?? 1.0;
  const scB = stationB.scale ?? 1.0;

  const isTunnelSprint = flightProfile === 'tunnel_sprint';
  const isInFlight = uCur > 0.0005 && uCur < 0.9995;
  const isSettledA = uCur <= 0.0005;
  const isSettledB = uCur >= 0.9995;
  const hasShock = Boolean(shockWaves && shockWaves.length > 0);
  const pinchEase = easeInOutCubic(clamp(pinchAmount, 0, 1));
  const hCollapseEase = easeInOutCubic(clamp(horizCollapse, 0, 1));

  // 平滑的停驻微摆/星雾权重：杜绝在 u=0 与 u=1 边界 1 帧突兀开关！
  const swayWeightA = (1 - smoothstep(0.0, 0.14, uCur)) * (eCur < 0.999 ? smoothstep(0.65, 1.0, eCur) : 1.0);
  const swayWeightB = smoothstep(0.86, 1.0, uCur);

  // 统一三段飞行的修长条形彗星丝带主轴端点与紧凑截面半径
  const p0 = { x: stationA.x, y: stationA.y + 0.05, z: stationA.z };
  const p3 = { x: stationB.x, y: stationB.y + 0.05, z: stationB.z };
  const riverRadiusXY = 0.60;
  const riverRadiusZ = 0.56;

  // 眼睛点亮全局门控（铁律：人像主体未成形前绝对不点亮双瞳，且在 u=0 与 u=1 处严格连续！）
  const eyeVisA = smoothstep(0.62, 0.96, eCur) * (1 - smoothstep(0.0, 0.16, uCur));
  const eyeVisB = smoothstep(0.83, 0.99, uCur);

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

    // 停驻态轻盈空气微摆 + 约 4% 外缘微风逸散星屑（站 A/B 统一频相、按自身粒子索引 iA/iB 寻址并随 settled 权重平滑过渡，彻底根治边界 1 帧闪跳！）
    let wispFade = 1.0;
    if (swayWeightA > 0.001 && tgA === 0) {
      const swW = smoothstep(0.18, 0.92, efA) * swayWeightA;
      const wv = t * 1.88 - ay * 2.65 + ax * 1.45;
      ax += Math.sin(wv) * 0.011 * swW;
      ay += Math.cos(wv * 0.85) * 0.008 * swW;
      if (efA > 0.42 && (iA % 23 === 0)) {
        const cyc = (t * (0.28 + SEED_B[iA] * 0.24) + SEED_A[iA]) % 1.0;
        const drift = cyc * cyc * swayWeightA;
        ax -= drift * (0.22 + SEED_C[iA] * 0.26);
        ay -= drift * (0.06 + (SEED_D[iA] - 0.5) * 0.12);
        az += drift * 0.14;
        wispFade *= lerp(1.0, 1 - smoothstep(0.48, 1.0, cyc), swayWeightA);
      }
    }
    if (swayWeightB > 0.001 && tgB === 0) {
      const swW = smoothstep(0.18, 0.92, efB) * swayWeightB;
      const wv = t * 1.88 - by * 2.65 + bx * 1.45;
      bx += Math.sin(wv) * 0.011 * swW;
      by += Math.cos(wv * 0.85) * 0.008 * swW;
      if (efB > 0.42 && (iB % 23 === 0)) {
        const cyc = (t * (0.28 + SEED_B[iB] * 0.24) + SEED_A[iB]) % 1.0;
        const drift = cyc * cyc * swayWeightB;
        bx -= drift * (0.22 + SEED_C[iB] * 0.26);
        by -= drift * (0.06 + (SEED_D[iB] - 0.5) * 0.12);
        bz += drift * 0.14;
        wispFade *= lerp(1.0, 1 - smoothstep(0.48, 1.0, cyc), swayWeightB);
      }
      if (emberLift > 0.01 && (iB % 15 === 0)) {
        const cyc = (t * (0.40 + SEED_B[iB] * 0.34) + SEED_A[iB]) % 1.0;
        by -= cyc * cyc * emberLift * 0.58 * swayWeightB;
        bx += Math.sin(t * 2.1 + SEED_C[iB] * TAU) * 0.07 * cyc * emberLift * swayWeightB;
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
      // === V10.0 核心：三段飞行统一「收束条形彗星丝带轨迹」，由领航 ✦ 在彗首同轨牵引 ===
      // 1) 离开站 A 的快速顺滑剥离（全段统一紧凑起飞，拒绝散开成云团）
      const relStart = clamp((1 - efA) * 0.06 + sA * 0.10, 0, 0.16);
      const relSpan = 0.22;
      const relP = smoothstep(relStart, relStart + relSpan, uCur);

      // 2) 凝结入站 B 的顺滑收拢
      const efBCap = tgB === 1 || tgB === 2 ? 0.42 : efB;
      const capStart = clamp(0.50 + efBCap * 0.10 + sB * 0.14, 0.50, 0.72);
      const capSpan = 0.30;
      const capP = smoothstep(capStart, Math.min(1.0, capStart + capSpan), uCur);

      const freeInRiver = relP * (1 - capP);
      riverBlend = freeInRiver;
      colorMix = smoothstep(0.32, 0.74, uCur);

      // 3) 所有航段统一沿 evalUnifiedRibbonSpine3D + evalCometHeadPhase 形成修长彗星丝带
      const sHead = evalCometHeadPhase(uCur);
      const spineS = clamp(sHead - sC * 0.44 + 0.02, 0, 1);
      evalUnifiedRibbonSpine3D(SPINE_TMP, spineS, p0, p3, flightProfile);
      evalUnifiedRibbonSpine3D(SPINE_TMP_NEXT, Math.min(1, spineS + 0.01), p0, p3, flightProfile);
      const tdx = SPINE_TMP_NEXT[0] - SPINE_TMP[0];
      const tdy = SPINE_TMP_NEXT[1] - SPINE_TMP[1];
      const tlen = Math.hypot(tdx, tdy) + 1e-5;
      const utx = tdx / tlen;
      const uty = tdy / tlen;

      const flowAng = spineS * 6.5 + t * 1.15 + sD * TAU;
      const radScale = 0.48 + 0.42 * Math.sin(uCur * Math.PI);
      const rTang = (gx * 0.36 + Math.cos(flowAng) * 0.12) * riverRadiusXY * radScale;
      const rNorm = (gy * 0.18 + Math.sin(flowAng) * 0.09) * riverRadiusXY * radScale;
      const rX = utx * rTang - uty * rNorm;
      const rY = uty * rTang + utx * rNorm;
      const rZ = gz * 0.24 * riverRadiusZ * radScale;

      const rx = SPINE_TMP[0] + rX;
      const ry = SPINE_TMP[1] + rY;
      const rzW = SPINE_TMP[2] + rZ;

      // 4) 丝滑混合：站 A 剥离 -> 条形彗星丝带 -> 站 B 凝结
      const windLift = relP * (1 - relP) * 0.56;
      const departX = wax - windLift * (0.58 + sA * 0.50);
      const departY = way - windLift * (0.28 + (sB - 0.5) * 0.30);
      const departZ = waz + windLift * 0.72;

      const arriveSwirl = capP * (1 - capP) * 0.38;
      const arriveX = wbx + arriveSwirl * (gx * 0.34);
      const arriveY = wby + arriveSwirl * (gy * 0.28);
      const arriveZ = wbz + arriveSwirl * (gz * 0.26);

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
    //   - 站内停驻：按各站剧本精确呈现（站 1 金紫 / 站 2 皇家紫 / 站 3 & 站 4 原生提取色，异色瞳始终像素锁定）
    //   - 散落/飞行星河 (riverBlend -> 1)：按航段动态配比的高纯净宝石星砂（零混色脏褐！）
    //   - 双瞳粒子在未达 u=0.83 前压入深空暗紫底色，绝不提前冒出孤眼斑！
    let pr = chA.r[iA] + (chB.r[iB] - chA.r[iA]) * colorMix;
    let pg = chA.g[iA] + (chB.g[iB] - chA.g[iA]) * colorMix;
    let pb = chA.b[iA] + (chB.b[iB] - chA.b[iA]) * colorMix;
    let pw = poseA.w[iA] + (poseB.w[iB] - poseA.w[iA]) * colorMix;

    const isEyeMagActive = (tgA === 1 && eyeVisA > 0.05) || (tgB === 1 && eyeVisB > 0.05);
    const isEyeGoldActive = (tgA === 2 && eyeVisA > 0.05) || (tgB === 2 && eyeVisB > 0.05);
    const activeEyeWeight =
      (tgA === 1 || tgA === 2 ? eyeVisA : 0) + (tgB === 1 || tgB === 2 ? eyeVisB : 0);

    // 若粒子属于眼部槽但当前双瞳尚未到“画龙点睛”阶段，将其压入深空暗紫面部底色（杜绝提前出现浅蓝紫眼斑！）
    const isEyeSlot = tgA === 1 || tgA === 2 || tgB === 1 || tgB === 2;
    const suppressEye = isEyeSlot ? clamp(1 - activeEyeWeight, 0, 1) : 0;
    const galMix = clamp(riverBlend * 0.92, 0, 1);

    if (suppressEye > 0.02 && riverBlend < 0.55) {
      pr = lerp(pr, 24, suppressEye * 0.94);
      pg = lerp(pg, 16, suppressEye * 0.94);
      pb = lerp(pb, 44, suppressEye * 0.94);
      pw = lerp(pw, 0.12, suppressEye * 0.92);
    }

    if (galMix > 0.01) {
      let gR;
      let gG;
      let gB;
      let gW;
      if (isOpeningGather) {
        // 开场凝结 (0.00–2.60s)：~65% 暖天星金 + ~35% 深宇宙暗紫
        if (sD < 0.65) sampleGoldBank(BANK_TMP, sB);
        else sampleVioletBank(BANK_TMP, sB);
        gR = BANK_TMP[0]; gG = BANK_TMP[1]; gB = BANK_TMP[2]; gW = BANK_TMP[3];
      } else if (isOvertakeLeft) {
        // 飞行 1→2 (6.10–8.45s)：暖天星金 65%->15%，皇家紫晶 35%->85%（仅 0.08 窄带平滑过渡）
        const toVio = smoothstep(goldShare12 - 0.04, goldShare12 + 0.04, sD);
        if (toVio <= 0.001) {
          sampleGoldBank(BANK_TMP, sB);
          gR = BANK_TMP[0]; gG = BANK_TMP[1]; gB = BANK_TMP[2]; gW = BANK_TMP[3];
        } else if (toVio >= 0.999) {
          sampleVioletBank(BANK_TMP, sB);
          gR = BANK_TMP[0]; gG = BANK_TMP[1]; gB = BANK_TMP[2]; gW = BANK_TMP[3];
        } else {
          sampleGoldBank(BANK_TMP, sB);
          sampleVioletBank(BANK_TMP_B, sB);
          gR = lerp(BANK_TMP[0], BANK_TMP_B[0], toVio);
          gG = lerp(BANK_TMP[1], BANK_TMP_B[1], toVio);
          gB = lerp(BANK_TMP[2], BANK_TMP_B[2], toVio);
          gW = lerp(BANK_TMP[3], BANK_TMP_B[3], toVio);
        }
      } else if (isSweepRight) {
        // 飞行 2→3 (10.75–12.85s)：出发 80% 皇家紫 / 20% 紫蓝 -> 抵达 65% 紫蓝 / 25% 皇家紫 / 10% 微金星点
        if (goldCut23 > 0.001 && sD < goldCut23 + 0.03) {
          const toVio = smoothstep(goldCut23 - 0.03, goldCut23 + 0.03, sD);
          sampleGoldBank(BANK_TMP, sB);
          if (toVio <= 0.001) {
            gR = BANK_TMP[0]; gG = BANK_TMP[1]; gB = BANK_TMP[2]; gW = BANK_TMP[3];
          } else {
            sampleVioletBank(BANK_TMP_B, sB);
            gR = lerp(BANK_TMP[0], BANK_TMP_B[0], toVio);
            gG = lerp(BANK_TMP[1], BANK_TMP_B[1], toVio);
            gB = lerp(BANK_TMP[2], BANK_TMP_B[2], toVio);
            gW = lerp(BANK_TMP[3], BANK_TMP_B[3], toVio);
          }
        } else {
          const toVB = smoothstep(vbCut23 - 0.035, vbCut23 + 0.035, sD);
          if (toVB <= 0.001) {
            sampleVioletBank(BANK_TMP, sB);
            gR = BANK_TMP[0]; gG = BANK_TMP[1]; gB = BANK_TMP[2]; gW = BANK_TMP[3];
          } else if (toVB >= 0.999) {
            sampleVioletBlueBank(BANK_TMP, sB);
            gR = BANK_TMP[0]; gG = BANK_TMP[1]; gB = BANK_TMP[2]; gW = BANK_TMP[3];
          } else {
            sampleVioletBank(BANK_TMP, sB);
            sampleVioletBlueBank(BANK_TMP_B, sB);
            gR = lerp(BANK_TMP[0], BANK_TMP_B[0], toVB);
            gG = lerp(BANK_TMP[1], BANK_TMP_B[1], toVB);
            gB = lerp(BANK_TMP[2], BANK_TMP_B[2], toVB);
            gW = lerp(BANK_TMP[3], BANK_TMP_B[3], toVB);
          }
        }
      } else {
        // 飞行 3→4 (16.00–18.25s, tunnel_sprint 斜向彗星丝带)：70% 电光紫蓝 + 20% 宇宙紫 + 10% 香槟微金
        if (sD < 0.10) sampleGoldBank(BANK_TMP, sB);
        else if (sD < 0.30) sampleVioletBank(BANK_TMP, sB);
        else sampleVioletBlueBank(BANK_TMP, sB);
        gR = BANK_TMP[0]; gG = BANK_TMP[1]; gB = BANK_TMP[2]; gW = BANK_TMP[3];
      }
      pr = lerp(pr, gR, galMix);
      pg = lerp(pg, gG, galMix);
      pb = lerp(pb, gB, galMix);
      pw = lerp(pw, gW, galMix * 0.78);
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
    const settledSat = lerp(chA.sat, chB.sat, colorMix);
    const bodySat = lerp(settledSat, 1.32, smoothstep(0.10, 0.45, riverBlend));
    const satMult = beamColorMix > 0.5 ? 1.15 : isEye ? 1.42 : isStar ? 1.22 : bodySat;
    const cr = clamp(luma + (pr - luma) * satMult, 0, 255);
    const cg = clamp(luma + (pg - luma) * satMult, 0, 255);
    const cb = clamp(luma + (pb - luma) * satMult, 0, 255);

    // 闪烁相位沿粒子自身索引 (iA -> iB) 平滑插值，确保 u=0/1 边界与停驻站 100% 零闪烁跳变！
    const twA = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[iA] + TWINKLE_PHASE[iA]);
    const twB = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[iB] + TWINKLE_PHASE[iB]);
    const tw = lerp(twA, twB, colorMix);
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

    // 银河流动期：在流场内部挑选 ~110 颗晶莹迷你四角星 ✦（严格呼应各航段宝石配比！）
    if (riverBlend > 0.18 && riverStarCount < MAX_RIVER_STARS && (i % 181 === 0) && pinchEase < 0.1) {
      const stTw = 0.45 + 0.55 * Math.sin(t * TWINKLE_FREQ[i] * 1.15 + TWINKLE_PHASE[i]);
      if (stTw > 0.52) {
        RST_X[riverStarCount] = sx;
        RST_Y[riverStarCount] = sy;
        RST_R[riverStarCount] = (3.4 + sA * 5.8) * clamp(2.6 / rz, 0.65, 1.45);
        RST_A[riverStarCount] = clamp(riverBlend * stTw * lensFade * alpha * 0.92, 0, 0.95);
        let colIdx;
        if (isOpeningGather) {
          colIdx = sD < 0.26 ? 0 : sD < 0.52 ? 1 : sD < 0.72 ? 2 : 5;
        } else if (isOvertakeLeft) {
          colIdx = sD < goldShare12 ? (sB > 0.5 ? 0 : 1) : (sB > 0.5 ? 3 : 4);
        } else if (isSweepRight) {
          colIdx = sD < goldCut23 ? 0 : sD < vbCut23 ? (sB > 0.5 ? 3 : 4) : (sB > 0.5 ? 6 : 7);
        } else {
          colIdx = sD < 0.12 ? 0 : sD < 0.32 ? (sB > 0.5 ? 3 : 4) : sB > 0.65 ? 6 : sB > 0.30 ? 7 : 8;
        }
        RST_C[riverStarCount] = colIdx;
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
    drawCrispCrossFlare(ctx, RST_X[k], RST_Y[k], RST_R[k], RIVER_STAR_PALETTE[RST_C[k]], RST_A[k]);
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
      const settledMode = settledPose === poseA ? poseGradeA : poseGradeB;
      const pkCols =
        settledMode === 'gold_violet'
          ? ['#FFD46E', '#FFF0B8', '#D2A6FF']
          : settledMode === 'royal_violet'
            ? ['#D4A6FF', '#9C78FF', '#FFE49A']
            : ['#FFE082', '#D6B8FF', '#96F0FF'];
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
        const colPk = pkCols[k % 3];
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
