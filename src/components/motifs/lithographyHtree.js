/**
 * V7.0 Scene 1 — ACT I (`00:00.00 – 29.74s`): 单一 24,000 粒子团 × 3D 星尘雕塑长廊
 * 全程唯一一团 24,000 颗同源暗芯星尘粒子（零淡出淡入割裂、零视频抽帧沸腾噪点）：
 *   - 站 1 (`00:00–06.10s`, 中景 z=3.00): 黑暗中从靴底向上逐层凝结出「迈步背影闭眼回眸」(scene1_walk_cloud)，低机位缓慢抬升与微绕
 *   - 飞行 1→2 (`06.10–08.45s`): 镜头前推越过站 1，同一团粒子从左右两侧超车擦过镜头、双瞳首次点亮洋红/暖金，惯性刹车至左侧！
 *   - 站 2 (`08.45–10.75s`, 左侧 x=-0.82, z=8.85): 左侧停驻「向左上角指星」(scene1_point_cloud)，10.00s 重拍指尖星辰 ✦ 绽放
 *   - 飞行 2→3 (`10.75–12.85s`): 同一团粒子从左侧横扫走廊画 3D S 形丝带飞向右前方，压低落入蹲姿！
 *   - 站 3 (`12.85–16.00s`, 右侧 x=+0.76, z=13.85): 右侧停驻「蹲下轻拾落星」(scene1_squat_cloud)，15.10/15.55s 双军鼓触发指尖星波
 *   - 飞行 3→4 (`16.00–19.70s`): 16.00s 摇滚大落点零割裂起飞，同一团粒子化作宽阔 3D 紫蓝星河丝带在镜头前方舒展奔涌 -> 18.4s–19.70s 缓和有机凝结定格！
 *   - 站 4 (`19.70–29.74s`, 正中 z=21.55): 终点定格原版空灵星雕 `stardust_chair.webp`，27.07s 起同一团粒子磁箍坍缩为 29.68s 翠绿示波光点无缝交接 Scene 2！
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, lerp, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawStarGlyphWord } from '../kit/mocapStage.js';
import { drawCrispCrossFlare } from '../kit/stardustMorph.js';
import {
  buildCorridorCamera,
  evalCometHeadPhase,
  evalOrbitRingPoint3D,
  evalOrbitRingTangent3D,
  evalUnifiedGuideSpine3D,
  renderCorridorEnvironment,
  renderGuideStar3D,
  renderSwarmCorridor3D,
} from '../kit/stardustCorridor.js';
import { drawFocCanTelemetry } from '../kit/focTelemetry.js';
import { renderObsidianAstrolabeAct1 } from '../kit/obsidianAstrolabe.js';

// V11.2 四大 3D 暗室展厅停驻坐标（推进速率由 1.19 -> 1.48 -> 1.59 u/s 随音乐情绪层层递进，告别先快后慢倒挂）
const STATION_1 = { x: 0.0, y: 0.0, z: 3.00, scale: 1.00, rotY: 0.0 };
const STATION_2 = { x: -0.82, y: 0.0, z: 5.80, scale: 1.00, rotY: 0.06 };
const STATION_3 = { x: 0.76, y: 0.0, z: 8.90, scale: 1.06, rotY: -0.06 };
const STATION_4 = { x: 0.0, y: 0.06, z: 14.80, scale: 1.04, rotY: 0.0 };
const HALL_END_Z = 18.20;

// 站 1 椭圆前弧起止角：从左后侧 (0.88π) 顺势掠过正前方加速至右前 (1.84π)，以精确 C¹ 切线速度飞离轨道
const ORBIT_START_ANG = Math.PI * 0.88;
const ORBIT_END_ANG = Math.PI * 1.84;
const FLIGHT12_LAUNCH_CARRY = 0.55;
// evalCometHeadPhase(u, launchCarry) 在 u=0 处的解析斜率：launchCarry * 1.85
const FLIGHT12_S_PRIME_0 = FLIGHT12_LAUNCH_CARRY * 1.85;

/**
 * V11.2 单轨 3D Hermite 飞行主轴构建器（领航十字星 ✦ 与 24,000 粒子星云 100% 共享同一根 3D 轨道）：
 *   - 飞行 1→2 按 6.10s 真实轨道角速度与切向量计算精确 C¹ 离轨切线（零常数偏移、夹角严格 0°）
 *   - 移除末段 swirlCenter 强行横向拉扯，三段航程全改为大半径曲率连续的 3D C/S 平滑长弧
 */
function buildAct1FlightSpecs(ring1, posePoint, poseSquat) {
  const pt = new Float32Array(3);
  const tan = new Float32Array(3);
  const ring1Depart = {
    ...ring1,
    tiltX: 0.14 + Math.sin(6.10 * 0.4) * 0.03,
  };
  evalOrbitRingPoint3D(pt, ring1Depart, ORBIT_END_ANG);
  evalOrbitRingTangent3D(tan, ring1Depart, ORBIT_END_ANG);
  const star1Depart = { x: pt[0], y: pt[1], z: pt[2] };

  // 站 2 指尖正上方世界坐标
  const ft = posePoint?.features?.fingerTip;
  const cosR2 = Math.cos(STATION_2.rotY);
  const sinR2 = Math.sin(STATION_2.rotY);
  const star2Pos = ft
    ? {
        x: STATION_2.x + ft.x * cosR2 * STATION_2.scale - 0.22,
        y: STATION_2.y + ft.y * STATION_2.scale - 0.18,
        z: STATION_2.z - ft.x * sinR2 * STATION_2.scale - 0.05,
      }
    : { x: -1.46, y: -0.92, z: STATION_2.z - 0.05 };

  // 站 3 蹲姿伸手正下方落星世界坐标
  const rh = poseSquat?.features?.reachHand;
  const cosR3 = Math.cos(STATION_3.rotY);
  const sinR3 = Math.sin(STATION_3.rotY);
  const star3Pos = rh
    ? {
        x: STATION_3.x + rh.x * cosR3 * STATION_3.scale - 0.03,
        y: STATION_3.y + rh.y * STATION_3.scale + 0.10,
        z: STATION_3.z - rh.x * sinR3 * STATION_3.scale - 0.05,
      }
    : { x: 0.28, y: 0.90, z: STATION_3.z - 0.05 };

  // 站 4 尽头伴飞星位
  const star4Pos = { x: 0.62, y: -0.52, z: STATION_4.z - 0.36 };

  // 1→2 精确 C¹ 离轨切线匹配：dP/dt|_{6.10+} === dP/dt|_{6.10-}（零方向折角、零速度断崖）
  const omegaDepart = ((ORBIT_END_ANG - ORBIT_START_ANG) * 1.38) / 6.10;
  const dur12 = 2.35;
  const c1Scale = (omegaDepart * dur12) / FLIGHT12_S_PRIME_0;
  const t12Start = {
    x: tan[0] * c1Scale,
    y: tan[1] * c1Scale,
    z: tan[2] * c1Scale,
  };

  return {
    star1Depart,
    star2Pos,
    star3Pos,
    star4Pos,
    ring1Depart,
    omegaDepart,
    flight12: {
      p0: star1Depart,
      p1: star2Pos,
      t0: t12Start,
      t1: { x: -1.15, y: -0.22, z: 2.15 },
      arcX: 0.48,
      arcY: -0.14,
      launchCarry: FLIGHT12_LAUNCH_CARRY,
    },
    flight23: {
      p0: star2Pos,
      p1: star3Pos,
      t0: { x: 1.85, y: -0.32, z: 2.45 },
      t1: { x: 0.92, y: 1.05, z: 2.15 },
      arcX: 0.36,
      arcY: -0.28,
      launchCarry: 0,
    },
    flight34: {
      p0: star3Pos,
      p1: star4Pos,
      t0: { x: -1.65, y: -1.25, z: 4.85 },
      t1: { x: 0.58, y: -0.24, z: 3.45 },
      arcX: -0.62,
      arcY: -0.42,
      launchCarry: 0,
    },
  };
}

/**
 * V11.2 全程唯一的 3D 领航十字星 ✦ 轨迹（0.00s – 29.74s，真 C¹ 离轨、纯离散星屑尾流、阻尼回弹）：
 *   - 站 1 (`0.00–6.10s`): 0.08s 提前点亮并自带 16 颗轨道离散尾屑，绕行加速牵引粒子凝结
 *   - 飞行 1→2/2→3/3→4: 与粒子星云 100% 共享 `evalUnifiedGuideSpine3D`，30–34 颗纯离散星屑
 *   - 站 2/3/4 停驻: 进站阻尼过冲回弹 + 柔和悬停 + 起飞前 0.25s 反向微蓄力 (Anticipation)
 *   - 站 4 末段 (`27.07–29.40s`): 优雅螺旋卷入中心翠绿示波奇点无缝交接 Scene 2
 */
function buildAct1GuideStar(t, beat, ring1, specs) {
  const pulse = beat?.pulse || 0;
  const ringPt = new Float32Array(3);
  const pos3 = new Float32Array(3);
  const tail3 = new Float32Array(3);
  const { star2Pos, star3Pos, star4Pos, ring1Depart, omegaDepart, flight12, flight23, flight34 } = specs;

  if (t < 6.10) {
    // 0.08s 提前亮起作为开场视觉锚点，末尾不刹停带着轨道切向速度顺势离轨
    const p = clamp(t / 6.10, 0, 1);
    const orbitP = p * 0.62 + p * p * 0.38;
    const angle = lerp(ORBIT_START_ANG, ORBIT_END_ANG, orbitP);
    evalOrbitRingPoint3D(ringPt, ring1, angle);
    const introA = smoothstep(0.08, 0.55, t);
    const tailPoints = [];
    for (let k = 1; k <= 16; k++) {
      const aBack = angle - k * 0.032 * (0.65 + p * 0.55);
      evalOrbitRingPoint3D(tail3, ring1, aBack);
      tailPoints.push({
        wx: tail3[0],
        wy: tail3[1],
        wz: tail3[2],
        a: Math.pow(1 - k / 17, 1.35) * introA * (0.45 + p * 0.35),
      });
    }
    return {
      wx: ringPt[0],
      wy: ringPt[1],
      wz: ringPt[2],
      alpha: introA * 0.96,
      size: lerp(12.5, 15.5, p) + pulse * 5.0,
      glowHex: '#D89CFF',
      coreHex: '#FFF6D8',
      accentHex: '#FFD97A',
      dashedRingAlpha: 0,
      burst: 0,
      companionSparks: 0,
      speedNorm: 0.22 + 0.42 * p,
      tailPoints,
    };
  }

  if (t < 8.45) {
    const u = clamp((t - 6.10) / 2.35, 0, 1);
    const speedEnv = Math.sin(u * Math.PI);
    const sStar = clamp(evalCometHeadPhase(u, flight12.launchCarry), 0, 1);
    evalUnifiedGuideSpine3D(pos3, sStar, flight12);
    const tailPoints = [];
    const tailVis = 0.52 + speedEnv * 0.48;
    const backRadPerS = (omegaDepart * 2.35) / FLIGHT12_S_PRIME_0;
    for (let k = 1; k <= 30; k++) {
      const sk = sStar - k * 0.011;
      if (sk >= 0) {
        evalUnifiedGuideSpine3D(tail3, clamp(sk, 0, 1), flight12);
      } else {
        // 离轨初段将负相位尾屑无缝回溯到站 1 椭圆弧上，彻底消除 6.10s 尾屑堆叠或折角
        evalOrbitRingPoint3D(tail3, ring1Depart, ORBIT_END_ANG + sk * backRadPerS);
      }
      tailPoints.push({
        wx: tail3[0],
        wy: tail3[1],
        wz: tail3[2],
        a: Math.pow(1 - k / 31, 1.30) * tailVis * 0.84,
      });
    }
    const arriveRing = smoothstep(0.80, 1.0, u);
    return {
      wx: pos3[0],
      wy: pos3[1],
      wz: pos3[2],
      alpha: 0.98,
      size: lerp(15.5, 20.0, arriveRing) + pulse * 7.0 + speedEnv * 3.8,
      glowHex: '#B87EFF',
      coreHex: '#F4E8FF',
      accentHex: '#FFE08A',
      dashedRingAlpha: arriveRing,
      dashedRingR: 32,
      burst: 0,
      companionSparks: arriveRing,
      speedNorm: clamp(0.45 * (1 - u) + speedEnv * 0.95, 0, 1),
      tailPoints,
    };
  }

  if (t < 10.75) {
    const peak10 = Math.exp(-Math.pow((t - 10.00) / 0.24, 2));
    const dt2 = t - 8.45;
    const env2 = Math.sin(clamp(dt2 / 2.30, 0, 1) * Math.PI);
    // 阻尼弹簧进站过冲回弹 + 10.50–10.75s 起跳前微反向蓄力
    const settle2 = Math.exp(-dt2 * 5.0) * Math.sin(dt2 * 9.0);
    const antic2 = smoothstep(10.50, 10.75, t);
    return {
      wx: star2Pos.x + Math.sin(dt2 * 2.1) * 0.052 * env2 - settle2 * 0.075 - antic2 * 0.085,
      wy: star2Pos.y + Math.sin(dt2 * 4.2) * 0.026 * env2 - settle2 * 0.032 - antic2 * 0.035,
      wz: star2Pos.z + Math.cos(dt2 * 2.1 - Math.PI * 0.5) * 0.035 * env2 + settle2 * 0.045 - antic2 * 0.06,
      alpha: 1.0,
      size: 20.0 + pulse * 8.5 + antic2 * 2.5,
      glowHex: '#9C6CFF',
      coreHex: '#F0E2FF',
      accentHex: '#FFE08A',
      dashedRingAlpha: 1.0 - smoothstep(10.50, 10.75, t),
      dashedRingR: 32,
      burst: peak10,
      companionSparks: 1.0,
      speedNorm: antic2 * 0.35,
      tailPoints: null,
    };
  }

  if (t < 12.85) {
    const u = clamp((t - 10.75) / 2.10, 0, 1);
    const speedEnv = Math.sin(u * Math.PI);
    const sStar = clamp(evalCometHeadPhase(u), 0, 1);
    evalUnifiedGuideSpine3D(pos3, sStar, flight23);
    const tailPoints = [];
    if (speedEnv > 0.02) {
      for (let k = 1; k <= 30; k++) {
        const sk = clamp(sStar - k * 0.0105, 0, 1);
        evalUnifiedGuideSpine3D(tail3, sk, flight23);
        tailPoints.push({
          wx: tail3[0],
          wy: tail3[1],
          wz: tail3[2],
          a: Math.pow(1 - k / 31, 1.30) * (0.35 + speedEnv * 0.65) * 0.84,
        });
      }
    }
    const arriveFloor = smoothstep(0.78, 1.0, u);
    return {
      wx: pos3[0],
      wy: pos3[1],
      wz: pos3[2],
      alpha: 0.98,
      size: lerp(19.0, 15.0, arriveFloor) + pulse * 6.5 + speedEnv * 3.8,
      glowHex: PALETTE.eyeGold,
      coreHex: '#FFF4D4',
      accentHex: '#FFE28A',
      dashedRingAlpha: 0,
      burst: 0,
      companionSparks: arriveFloor * 0.85,
      speedNorm: clamp(speedEnv * 1.12, 0, 1),
      tailPoints,
    };
  }

  if (t < 16.00) {
    const snare151 = Math.exp(-Math.pow((t - 15.10) / 0.20, 2));
    const snare155 = Math.exp(-Math.pow((t - 15.55) / 0.20, 2));
    const burst = snare151 * 0.85 + snare155 * 1.15;
    const dt3 = t - 12.85;
    const env3 = Math.sin(clamp(dt3 / 3.15, 0, 1) * Math.PI);
    const settle3 = Math.exp(-dt3 * 5.2) * Math.sin(dt3 * 9.5);
    const antic3 = smoothstep(15.72, 16.00, t);
    return {
      wx: star3Pos.x + Math.sin(dt3 * 1.7) * 0.044 * env3 + settle3 * 0.065 + antic3 * 0.08,
      wy: star3Pos.y + Math.sin(dt3 * 3.4) * 0.024 * env3 + settle3 * 0.042 + antic3 * 0.055,
      wz: star3Pos.z + Math.sin(dt3 * 1.3) * 0.028 * env3 + settle3 * 0.038 - antic3 * 0.07,
      alpha: 1.0,
      size: 15.0 + pulse * 6.0 + antic3 * 3.0,
      glowHex: PALETTE.eyeGold,
      coreHex: '#FFF4D4',
      accentHex: '#FFE28A',
      dashedRingAlpha: 0,
      burst,
      companionSparks: 0.85,
      speedNorm: antic3 * 0.42,
      tailPoints: null,
    };
  }

  if (t < 19.70) {
    const u = clamp((t - 16.00) / 3.70, 0, 1);
    const speedEnv = Math.sin(u * Math.PI);
    const sStar = clamp(evalCometHeadPhase(u), 0, 1);
    evalUnifiedGuideSpine3D(pos3, sStar, flight34);
    const tailPoints = [];
    if (speedEnv > 0.02) {
      for (let k = 1; k <= 34; k++) {
        const sk = clamp(sStar - k * 0.0098, 0, 1);
        evalUnifiedGuideSpine3D(tail3, sk, flight34);
        tailPoints.push({
          wx: tail3[0],
          wy: tail3[1],
          wz: tail3[2],
          a: Math.pow(1 - k / 35, 1.25) * (0.35 + speedEnv * 0.65) * 0.86,
        });
      }
    }
    return {
      wx: pos3[0],
      wy: pos3[1],
      wz: pos3[2],
      alpha: 0.98,
      size: 16.5 + pulse * 7.0 + speedEnv * 5.2,
      glowHex: '#B87EFF',
      coreHex: '#FFF2CC',
      accentHex: '#FFE28A',
      dashedRingAlpha: 0,
      burst: Math.exp(-Math.pow((t - 16.05) / 0.25, 2)) * 0.9,
      companionSparks: 0,
      speedNorm: clamp(speedEnv * 1.20, 0, 1),
      tailPoints,
    };
  }

  // 站 4 (`19.70–29.74s`): 阻尼进站落定 + 柔和 3D 漂浮伴飞 -> 27.07s 起优雅螺旋旋入中心翠绿示波奇点
  const dt4 = t - 19.70;
  const pinchP = easeInOutCubic(clamp((t - 27.07) / 1.95, 0, 1));
  const driftEnv = smoothstep(19.70, 20.65, t) * (1 - pinchP);
  const settle4 = Math.exp(-dt4 * 4.5) * Math.sin(dt4 * 8.2);
  const holdX = star4Pos.x + Math.sin(dt4 * 0.92) * 0.16 * driftEnv + settle4 * 0.055;
  const holdY = star4Pos.y + Math.sin(dt4 * 1.45) * 0.11 * driftEnv - settle4 * 0.032;
  const holdZ = star4Pos.z + Math.sin(dt4 * 0.72) * 0.10 * driftEnv + settle4 * 0.04;

  // 27.07s 起沿柔和螺旋线旋入中心奇点 (0, 0.06, STATION_4.z)，告别僵硬直线拉扯
  const dx0 = holdX;
  const dy0 = holdY - 0.06;
  const swirlAng = pinchP * Math.PI * 1.35;
  const cosSw = Math.cos(swirlAng);
  const sinSw = Math.sin(swirlAng);
  const radKeep = 1 - pinchP;
  const wx = (dx0 * cosSw - dy0 * sinSw) * radKeep;
  const wy = 0.06 + (dx0 * sinSw + dy0 * cosSw) * radKeep;
  const wz = lerp(holdZ, STATION_4.z, pinchP);
  const fadeOut = 1 - smoothstep(28.75, 29.35, t);
  const isGreen = pinchP > 0.45;
  return {
    wx,
    wy,
    wz,
    alpha: 0.92 * fadeOut,
    size: lerp(15.0, 11.5, pinchP) + pulse * 5.0,
    glowHex: isGreen ? '#2BFF7A' : '#B87EFF',
    coreHex: isGreen ? '#E8FFF0' : '#FFF2CC',
    accentHex: isGreen ? '#6EFFA8' : '#FFE28A',
    dashedRingAlpha: 0,
    burst: 0,
    companionSparks: 0,
    speedNorm: pinchP * 0.45,
    tailPoints: null,
  };
}

/**
 * V11.2 连续一镜到底 3D 走廊摄像机轨迹（纯函数 f(t)，0.00s – 29.74s 全程零跳变）：
 *   - 同步匹配 V11.2 站点纵深 (3.00 / 5.80 / 8.90 / 14.80)，每站严格维持 ~2.20–2.65 黄金视距
 *   - 飞行段叠加电影级压弯侧倾 (Banking Roll) 与 16s 拉弓收焦 -> 宽广释放 (Whip-FOV)
 *   - 27.07s–27.60s 严格回正至 roll=0 交接 Scene 2
 */
function evalCorridorCamera(t) {
  let x = 0;
  let y = 0.06;
  let z = 0;
  let yaw = 0;
  let pitch = 0;
  let focal = 1040;
  // 极克制低频空气感呼吸侧倾，27.6s 前完全归零
  const calmEnv = smoothstep(0.2, 1.5, t) * (1 - smoothstep(26.8, 27.6, t));
  let roll = Math.sin(t * 0.62) * 0.0022 * calmEnv;

  if (t < 6.00) {
    // 站 1 驻留：开场低机位仰望靴影 -> 平滑抬升至全身视平线并柔和围绕站 1 中心 (0, 3.0) 做真实 3D 轨道视差！
    const liftP = easeInOutCubic(smoothstep(0.65, 3.15, t));
    const glideP = easeInOutCubic(clamp(t / 6.00, 0, 1));
    x = Math.sin(glideP * Math.PI) * 0.16;
    y = lerp(0.76, 0.05, liftP);
    z = lerp(0.0, 0.42, glideP);
    yaw = -Math.atan2(x, Math.max(1.5, STATION_1.z - z));
    pitch = lerp(-0.055, 0.0, liftP);
  } else if (t < 8.45) {
    // 飞行 1 -> 2：柔和前推至站 2 前景 (z: 0.42 -> 3.15)，叠加柔和右倾压弯
    const u12 = clamp((t - 6.00) / 2.45, 0, 1);
    const p12 = easeInOutCubic(u12);
    x = lerp(0.0, -0.14, p12);
    y = 0.05;
    z = lerp(0.42, 3.15, p12);
    yaw = lerp(0.0, 0.020, p12);
    pitch = -0.008 * p12;
    roll += Math.sin(u12 * Math.PI) * 0.028;
    focal = lerp(1040, 1008, Math.sin(u12 * Math.PI));
  } else if (t < 10.75) {
    // 站 2 驻留 (z=5.80)：视距 2.65 -> 2.35，平滑微推展现 3D 发丝与星饰视差
    const p2 = clamp((t - 8.45) / 2.30, 0, 1);
    x = lerp(-0.14, -0.05, easeInOutCubic(p2));
    y = 0.05 + Math.sin(p2 * Math.PI) * -0.02;
    z = lerp(3.15, 3.45, easeOutCubic(p2));
    yaw = lerp(0.020, -0.015, p2);
    pitch = -0.01;
  } else if (t < 12.85) {
    // 飞行 2 -> 3：中速前推 (z: 3.45 -> 6.30) 并摆向右侧，叠加左倾压弯跟随星云横扫
    const u23 = clamp((t - 10.75) / 2.10, 0, 1);
    const p23 = easeInOutCubic(u23);
    x = lerp(-0.05, 0.14, p23);
    y = lerp(0.05, 0.22, p23);
    z = lerp(3.45, 6.30, p23);
    yaw = lerp(-0.015, 0.020, p23);
    pitch = lerp(-0.01, 0.028, p23);
    roll -= Math.sin(u23 * Math.PI) * 0.034;
    focal = lerp(1040, 1000, Math.sin(u23 * Math.PI));
  } else if (t < 16.00) {
    // 站 3 驻留 (z=8.90)：视距 2.60 -> 2.25，压低机位贴近蹲姿，15.10–16.00s 双军鼓收焦拉弓蓄力
    const p3 = clamp((t - 12.85) / 3.15, 0, 1);
    x = lerp(0.14, 0.06, easeInOutCubic(p3));
    y = lerp(0.22, 0.30, easeOutCubic(p3));
    z = lerp(6.30, 6.65, easeOutCubic(p3));
    yaw = lerp(0.020, -0.012, p3);
    pitch = lerp(0.028, 0.036, p3);
    const bowP = smoothstep(15.05, 16.00, t);
    focal = lerp(1040, 1082, bowP);
  } else if (t < 19.70) {
    // 飞行 3 -> 4 (16.00s–19.70s)：16.00s 摇滚大落点最长距离冲刺 (z: 6.65 -> 12.55) + Whip-FOV 宽焦释放
    const u34 = clamp((t - 16.00) / 3.70, 0, 1);
    const p34 = easeInOutCubic(u34);
    const p34Z = easeInOutCubic(Math.pow(u34, 1.06));
    x = lerp(0.06, -0.22, p34);
    y = lerp(0.30, 0.06, p34);
    z = lerp(6.65, 12.55, p34Z);
    yaw = lerp(-0.012, -Math.atan2(-0.22, STATION_4.z - 12.55), p34);
    pitch = lerp(0.036, -0.01, p34);
    roll += Math.sin(u34 * Math.PI) * 0.048;
    const releaseIn = smoothstep(0.0, 0.20, u34);
    const settleBack = smoothstep(0.32, 0.92, u34);
    focal = lerp(lerp(1082, 928, releaseIn), 1040, settleBack);
  } else {
    // 站 4 驻留 (z=14.80) + 示波器磁箍：视距 2.25 -> 2.00，27.07s 回正奇点无缝交接 Scene 2
    const isPinch = t >= 27.07;
    if (isPinch) {
      const pp = easeInOutCubic(clamp((t - 27.07) / 1.15, 0, 1));
      x = lerp(0.22, 0.0, pp);
      y = 0.06;
      z = lerp(12.80, 12.60, pp);
      yaw = -Math.atan2(x, Math.max(1.5, STATION_4.z - z));
      pitch = lerp(0.010, 0.0, pp);
    } else {
      const holdP = clamp((t - 19.70) / 7.37, 0, 1);
      const easeH = easeInOutCubic(holdP);
      const bobEnv = smoothstep(19.70, 20.70, t) * (1 - smoothstep(26.20, 27.07, t));
      x = lerp(-0.22, 0.22, easeH);
      y = 0.06 + Math.sin((t - 19.70) * 1.1) * 0.012 * bobEnv;
      z = lerp(12.55, 12.80, easeH);
      yaw = -Math.atan2(x, Math.max(1.5, STATION_4.z - z));
      pitch = lerp(-0.01, 0.010, holdP);
    }
  }

  return buildCorridorCamera(x, y, z, yaw, pitch, focal, roll);
}

/**
 * 实测重鼓粒子径向行波参数（纯粒子物理冲击波）
 */
function buildParticleShockWaves(t, hitTimes, { cx = 0, cy = 0, duration = 0.54, amp = 0.044 } = {}) {
  const waves = [];
  for (let i = 0; i < hitTimes.length; i++) {
    const dt = t - hitTimes[i];
    if (dt >= 0 && dt <= duration) {
      const p = dt / duration;
      waves.push({
        cx,
        cy,
        r: 0.06 + easeOutCubic(p) * 1.25,
        width: 0.22,
        amp: amp * (1 - p),
        glow: (1 - p) * 0.9,
      });
    }
  }
  return waves.length ? waves : null;
}

/**
 * V11 两侧霓虹跑道重拍纵深扫光波（沿走廊 Z 轴由近向远推进，将音乐重拍转化为空间纵深感）
 */
function buildRunwayBeatWaves(t, camZ, hitTimes, { duration = 0.95, speed = 15.5 } = {}) {
  const waves = [];
  for (let i = 0; i < hitTimes.length; i++) {
    const dt = t - hitTimes[i];
    if (dt >= 0 && dt <= duration) {
      const p = dt / duration;
      waves.push({
        z: camZ + 0.8 + dt * speed,
        amp: (1 - p) * (1 - p) * 0.52,
      });
    }
  }
  return waves.length ? waves : null;
}

/**
 * V11 深空暗室柔雾底色（克制深靛蓝紫中心渐变 #0B091D -> #050510 -> #020207，
 * 末段 28.0s–29.74s 平滑过渡至 Scene 2 示波器纯底色 #060B0A）
 */
function drawVoidBackdrop(ctx, w, h, t) {
  if (t >= 28.0) {
    const p = smoothstep(28.0, 29.74, t);
    const r = Math.round(lerp(4, 6, p));
    const g = Math.round(lerp(4, 11, p));
    const b = Math.round(lerp(10, 10, p));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.44, 0, w * 0.5, h * 0.50, Math.max(w, h) * 0.72);
  grad.addColorStop(0.0, '#0B091D');
  grad.addColorStop(0.52, '#050510');
  grad.addColorStop(1.0, '#020207');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/**
 * 开场冷启供电母线微闪（0.00s – 1.45s，极克制）
 */
function drawColdPowerWake(ctx, w, h, t) {
  const fade = 1 - smoothstep(0.95, 1.55, t);
  if (fade <= 0.01) return;

  const vbusNow = easeOutCubic(clamp((t - 0.08) / 0.65, 0, 1)) * 48.0;
  const labelAlpha = smoothstep(0.05, 0.24, t) * 0.42 * fade;
  if (labelAlpha > 0.01) {
    ctx.save();
    ctx.font = `500 11px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const pwrStatus = vbusNow >= 47.2 ? '// PWR_OK' : '// RAMPING';
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, labelAlpha);
    ctx.fillText(`VBUS: ${vbusNow.toFixed(1).padStart(4, ' ')}V  ${pwrStatus}`, 36, 46);
    ctx.restore();
  }
}

/**
 * 站 2：左上角指尖指向的星辰四角星 (✦) 与极淡天球虚线环
 */
function drawPointedCelestialStar(ctx, fingerScreen, t, beat, alpha) {
  if (!fingerScreen || alpha <= 0.01) return;
  const sx = clamp(fingerScreen.x - 68, 335, 820);
  const sy = clamp(fingerScreen.y - 60, 122, 420);
  const pulse = beat.pulse || 0;
  const peak10 = Math.exp(-Math.pow((t - 10.00) / 0.24, 2));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const rMain = 20 + pulse * 9 + peak10 * 22;
  stampGlow(ctx, sx, sy, rMain * 2.2, '#9C6CFF', 0.30 * alpha * (1 + peak10 * 0.7), true);
  stampGlow(ctx, sx, sy, rMain * 0.86, '#FFE08A', 0.36 * alpha * (1 + peak10 * 0.6), false);
  drawCrispCrossFlare(ctx, sx, sy, rMain, '#F0E2FF', 0.92 * alpha);
  drawCrispCrossFlare(ctx, sx + 26, sy - 16, 6.5 + pulse * 3, '#FFE08A', 0.54 * alpha);
  drawCrispCrossFlare(ctx, sx - 22, sy + 20, 5.5 + pulse * 2.5, '#C494FF', 0.56 * alpha);

  ctx.strokeStyle = rgba('#B884FF', 0.25 * alpha);
  ctx.lineWidth = 0.85;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, 32 + peak10 * 14, t * 0.4, t * 0.4 + TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

/**
 * 站 3：精确贴合蹲姿伸手指尖下方的地面微光落星碎片（15.10/15.55s 双军鼓绽放金辉！）
 */
function drawFallenFloorStar(ctx, reachHandScreen, t, beat, alpha) {
  if (!reachHandScreen || alpha <= 0.01) return;
  const sx = reachHandScreen.x - 10;
  const sy = reachHandScreen.y + 34;
  const pulse = beat.pulse || 0;
  const snare151 = Math.exp(-Math.pow((t - 15.10) / 0.20, 2));
  const snare155 = Math.exp(-Math.pow((t - 15.55) / 0.20, 2));
  const burst = snare151 * 0.85 + snare155 * 1.15;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = 14 + pulse * 6 + burst * 22;
  stampGlow(ctx, sx, sy, r * 2.3, PALETTE.eyeGold, (0.28 + burst * 0.36) * alpha, true);
  stampGlow(ctx, sx, sy, r * 0.88, '#FFF4D4', (0.54 + burst * 0.36) * alpha, false);
  drawCrispCrossFlare(ctx, sx, sy, r, '#FFE28A', clamp((0.88 + burst * 0.2) * alpha, 0, 1));
  drawCrispCrossFlare(ctx, sx - 16, sy - 10, 5.5 + burst * 3, '#98EEFF', 0.52 * alpha);
  ctx.restore();
}

/**
 * 站 4 末段 (27.95s–29.74s) 翠绿示波电子束光学加强与 29.68s 中心炽绿奇点（无缝衔接 Scene 2）
 */
function drawOscilloscopeBeamOverlay(ctx, w, h, t, beat, beamMix, horizCollapse) {
  if (beamMix <= 0.02) return;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const halfW = lerp(w * 0.42, 0, easeInOutCubic(horizCollapse));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (halfW > 4) {
    const amp = lerp(42 + (beat.rms || 0.5) * 34, 6, smoothstep(28.0, 29.4, t)) * (1 - horizCollapse);
    const segs = 128;

    ctx.strokeStyle = rgba('#2BFF7A', 0.36 * beamMix);
    ctx.lineWidth = 6.2 * (1 - horizCollapse * 0.55);
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const nx = u * 2 - 1;
      const sx = cx + nx * halfW;
      const env = Math.sin(u * Math.PI);
      const wy =
        (Math.sin(nx * 14.0 + t * 26.0) * 0.52 +
          Math.sin(nx * 31.0 - t * 44.0) * 0.28 * (0.4 + (beat.high || 0) * 1.1) +
          Math.cos(nx * 53.0 + t * 62.0) * 0.16 * (0.3 + (beat.rms || 0))) *
        amp *
        env;
      if (i === 0) ctx.moveTo(sx, cy + wy);
      else ctx.lineTo(sx, cy + wy);
    }
    ctx.stroke();

    ctx.strokeStyle = rgba('#E0FFEC', 0.94 * beamMix);
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  const dotPower = smoothstep(29.25, 29.66, t);
  if (dotPower > 0.01) {
    stampGlow(ctx, cx, cy, lerp(64, 34, dotPower), '#2BFF7A', 0.54 * dotPower, true);
    stampGlow(ctx, cx, cy, 14, '#E8FFF0', 0.95 * dotPower, false);
    drawCrispCrossFlare(ctx, cx, cy, lerp(36, 18, dotPower), '#6EFFA8', 0.92 * dotPower);
  } else if (t >= 27.98 && t <= 28.45) {
    const hitFade = 1 - smoothstep(28.0, 28.42, t);
    stampGlow(ctx, cx, cy, 110 * hitFade + 20, '#3CF2FF', 0.42 * hitFade, true);
    drawCrispCrossFlare(ctx, cx, cy, 46 * hitFade + 10, '#D8FFE8', 0.88 * hitFade);
  }

  ctx.restore();
}

/**
 * 渲染 Act I / Scene 1 (0.00s – 29.74s) — V7.0 单一 24,000 粒子团 3D 四站空间变幻
 */
export function renderAct1SiliconGenesis(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // R1: Obsidian Astrolabe Genesis (`00:00.00 – 15.98s`)
  if (t < 15.99) {
    renderObsidianAstrolabeAct1(ctx, state);
    return;
  }

  drawVoidBackdrop(ctx, w, h, t);

  const poseWalk = assets?.scene1_walk_cloud || null;
  const posePoint = assets?.scene1_point_cloud || null;
  const poseSquat = assets?.scene1_squat_cloud || null;
  const poseChair = assets?.stardust_chair || null;

  const cx = w * 0.5;
  const cy = h * 0.5;

  if (!poseChair) {
    drawStarSpark(ctx, cx, cy, 48, PALETTE.phosphorCyan, 0.85, t * 0.4);
    return;
  }

  const p1 = poseWalk || poseChair;
  const p2 = posePoint || poseChair;
  const p3 = poseSquat || poseChair;
  const p4 = poseChair;

  // 1. 连续一镜到底 3D 走廊摄像机（及 1/38s 快门回溯机位）
  const dtCam = 1 / 38;
  const cam = evalCorridorCamera(t);
  const prevCam = evalCorridorCamera(Math.max(0, t - dtCam));

  // 2. 走廊环境：极简深空微星 + 低调纵深标点 + 参考视频同款「单根极细倾斜 3D 天体星轨椭圆环」
  const floorAlpha = t < 27.6
    ? smoothstep(0.25, 1.6, t) * 0.16 * (1 - smoothstep(19.2, 20.6, t) * 0.5)
    : 0.08 * (1 - smoothstep(27.6, 28.6, t));

  // 单调递增连续深空航程（三段前冲积分权重与 V11.2 速度阶梯 1.19 -> 1.48 -> 1.59 u/s 严格匹配）
  const ambientTravel =
    t * 0.85 +
    smoothstep(6.00, 8.45, t) * 1.8 +
    smoothstep(10.75, 12.85, t) * 2.2 +
    smoothstep(16.00, 19.70, t) * 6.2;

  // 仅第一镜保留倾斜 3D 星轨椭圆环（6.05s 后自然淡出，内置小星珠关闭改由全局领航 ✦ 接管）
  const ring1 = {
    cx: STATION_1.x,
    cy: 0.24,
    cz: STATION_1.z,
    rx: 1.48,
    rz: 1.48,
    tiltX: 0.14 + Math.sin(t * 0.4) * 0.03,
    tiltZ: -0.05,
    color: '#E0BE74',
    alpha: smoothstep(0.8, 2.2, t) * (1 - smoothstep(6.05, 6.85, t)) * 0.58,
    showBead: false,
  };
  const orbitRings = ring1.alpha > 0.005 ? [ring1] : null;

  // V11 先行构建单轨 3D 主轴与领航十字星 ✦（供走廊跑道近星点亮、地面柔焦倒影与粒子引力牵引共享）
  const flightSpecs = buildAct1FlightSpecs(ring1, posePoint, poseSquat);
  const guideStar = buildAct1GuideStar(t, beat, ring1, flightSpecs);

  // 3. 根据时间确定唯一 24,000 粒子团当前所在的「站位 / 3D 飞行区间」与 V11 光学参数
  let poseA = p1;
  let poseB = p1;
  let stA = STATION_1;
  let stB = STATION_1;
  let poseGradeA = 'gold_violet';
  let poseGradeB = 'gold_violet';
  let flightU = 0;
  let flightRate = 0;
  let flightProfile = 'overtake_left';
  let activeGuideSpec = null;
  let rimLift = 0.04;
  let backlightColor = '#3A2868';
  let subjectReflectColor = '#D8B46C';
  let entryGather = 1.0;
  let entryGatherRate = 0;
  let shockWaves = null;
  let emberLift = 0;
  let pinchAmount = 0;
  let beamColorMix = 0;
  let beamWaveAmp = 0;
  let horizCollapse = 0;
  let eyeGlowBoost = 1.08 + (beat.pulse || 0) * 0.22;
  let flareDensity = 1.05;
  let swarmAlpha = 1.0;

  if (t < 6.10) {
    // 站 1：暖香槟金 + 深紫晶 ('gold_violet') 迈步背影闭眼回眸 (0.15s–2.65s 65%金+35%暗紫凝结)
    poseA = p1;
    poseB = p1;
    stA = STATION_1;
    stB = STATION_1;
    poseGradeA = 'gold_violet';
    poseGradeB = 'gold_violet';
    flightU = 0;
    rimLift = 0.04;
    backlightColor = '#3A2868';
    subjectReflectColor = '#D8B46C';
    const gDur = 2.45;
    entryGather = clamp((t - 0.15) / gDur, 0, 1);
    entryGatherRate = entryGather < 1 ? 1 / gDur : 0;
    swarmAlpha = smoothstep(0.12, 0.45, t);
    shockWaves = buildParticleShockWaves(t, [1.25, 4.00], { cx: 0, cy: 0.25, duration: 0.56, amp: 0.036 });
  } else if (t < 8.45) {
    // 飞行 1 -> 2：金 65%->15% / 皇家紫 35%->85%，沿单轨 Hermite 主轴由站 1 飞向站 2
    const dur = 2.35;
    poseA = p1;
    poseB = p2;
    stA = STATION_1;
    stB = STATION_2;
    poseGradeA = 'gold_violet';
    poseGradeB = 'royal_violet';
    flightU = clamp((t - 6.10) / dur, 0, 1);
    flightRate = 1 / dur;
    flightProfile = 'overtake_left';
    activeGuideSpec = flightSpecs.flight12;
    rimLift = lerp(0.04, 0.14, flightU);
    backlightColor = '#4A38A8';
    subjectReflectColor = '#A478FF';
  } else if (t < 10.75) {
    // 站 2 驻留：皇家紫晶主导 + 极微金星饰 ('royal_violet')，外缘 rimLift 防暗部沉底
    poseA = p2;
    poseB = p2;
    stA = STATION_2;
    stB = STATION_2;
    poseGradeA = 'royal_violet';
    poseGradeB = 'royal_violet';
    flightU = 1;
    rimLift = 0.14;
    backlightColor = '#4A38A8';
    subjectReflectColor = '#9C6CFF';
    eyeGlowBoost = 1.12 + Math.exp(-Math.pow((t - 10.00) / 0.24, 2)) * 0.42;
    shockWaves = buildParticleShockWaves(t, [10.00], { cx: -0.45, cy: -0.78, duration: 0.55, amp: 0.044 });
  } else if (t < 12.85) {
    // 飞行 2 -> 3：沿单轨 Hermite 主轴横扫走廊落入站 3
    const dur = 2.10;
    poseA = p2;
    poseB = p3;
    stA = STATION_2;
    stB = STATION_3;
    poseGradeA = 'royal_violet';
    poseGradeB = 'original';
    flightU = clamp((t - 10.75) / dur, 0, 1);
    flightRate = 1 / dur;
    flightProfile = 'sweep_right';
    activeGuideSpec = flightSpecs.flight23;
    rimLift = lerp(0.14, 0.06, flightU);
    backlightColor = '#344296';
    subjectReflectColor = '#8E9BFF';
  } else if (t < 16.00) {
    // 站 3 驻留：原生提取冷星尘原色 ('original')，与暖金地面落星形成优雅冷暖对比
    poseA = p3;
    poseB = p3;
    stA = STATION_3;
    stB = STATION_3;
    poseGradeA = 'original';
    poseGradeB = 'original';
    flightU = 1;
    rimLift = 0.06;
    backlightColor = '#344296';
    subjectReflectColor = '#8E9BFF';
    shockWaves = buildParticleShockWaves(t, [15.10, 15.55], { cx: -0.55, cy: 0.78, duration: 0.44, amp: 0.052 });
  } else if (t < 19.70) {
    // 飞行 3 -> 4 (16.00s–19.70s，3.70s)：沿单轨 Hermite 大弧冲刺奔涌并绕凝成站 4
    const dur = 3.70;
    poseA = p3;
    poseB = p4;
    stA = STATION_3;
    stB = STATION_4;
    poseGradeA = 'original';
    poseGradeB = 'original';
    flightU = clamp((t - 16.00) / dur, 0, 1);
    flightRate = 1 / dur;
    flightProfile = 'tunnel_sprint';
    activeGuideSpec = flightSpecs.flight34;
    rimLift = lerp(0.06, 0.18, flightU);
    backlightColor = '#344296';
    subjectReflectColor = '#8E9BFF';
    swarmAlpha = 1.0;
  } else {
    // 站 4 驻留：100% 还原原生空灵蓝紫银星尘 + 精致微金星饰 ('original') -> 27.07s 示波器磁箍交接 Scene 2！
    poseA = p4;
    poseB = p4;
    stA = STATION_4;
    stB = STATION_4;
    poseGradeA = 'original';
    poseGradeB = 'original';
    flightU = 1;
    backlightColor = '#344296';
    subjectReflectColor = '#7C98FF';

    const isPinch = t >= 27.07;
    if (isPinch) {
      const prePinch = smoothstep(27.07, 28.00, t);
      const postCrash = smoothstep(27.96, 28.10, t);
      pinchAmount = clamp(prePinch * 0.84 + postCrash * 0.16, 0, 1);
      beamColorMix = smoothstep(27.82, 28.08, t);
      beamWaveAmp = lerp(48 + (beat.rms || 0.6) * 38, 12, smoothstep(28.0, 29.4, t));
      horizCollapse = smoothstep(29.36, 29.72, t);
      eyeGlowBoost = 1 - beamColorMix * 0.9;
      flareDensity = lerp(1.0, 0.25, horizCollapse);
      rimLift = 0.18 * (1 - pinchAmount);
    } else {
      const holdP = clamp((t - 19.70) / 7.37, 0, 1);
      emberLift = smoothstep(19.70, 20.80, t) * (0.38 + holdP * 0.34);
      flareDensity = lerp(1.05, 1.15, smoothstep(19.70, 20.50, t));
      rimLift = 0.18;
      shockWaves = buildParticleShockWaves(t, [21.55, 23.38, 25.25, 26.62], { cx: 0, cy: 0, duration: 0.56, amp: 0.044 });
    }
  }

  // 宽敞暗室两侧双色霓虹虚线灯条（近星激活 + 重拍纵深扫光 + 立柱肋光 + 湿润地面倒影）：
  // 首镜完全关闭 -> 5.75s–8.00s 沿纵深从近到远逐节依次点亮至尽头完整末段 -> 27.25s 渐熄
  const runwayAlpha =
    smoothstep(5.72, 5.86, t) * (1 - smoothstep(27.25, 28.55, t)) * 0.72;
  const beatWaveZs = buildRunwayBeatWaves(t, cam.z, [4.00, 10.00, 15.10, 15.55, 16.00]);
  const neonRunway =
    runwayAlpha > 0.005
      ? {
          alpha: runwayAlpha,
          igniteZ: lerp(2.2, HALL_END_Z + 1.2, clamp((t - 5.75) / 2.25, 0, 1)),
          halfW: 2.85,
          floorY: 1.08,
          zMax: HALL_END_Z,
          endWall: false,
          colA: '#E84BFF',
          coreA: '#FFD6FF',
          colB: '#F5C04A',
          coreB: '#FFF4D0',
          pulseBoost: beat.pulse || 0,
          sprintStretch: smoothstep(16.00, 17.20, t) * (1 - smoothstep(18.80, 19.80, t)),
          guideZ: guideStar.wz,
          beatWaveZs,
          ribAlpha: 0.10,
        }
      : null;

  // V11 暗室湿润地面柔焦反光 + 前景极近景焦外微尘层
  const floorReflectAlpha = smoothstep(0.6, 2.0, t) * (1 - smoothstep(27.2, 28.4, t));
  const floorReflect =
    floorReflectAlpha > 0.01
      ? {
          alpha: floorReflectAlpha,
          floorY: 1.08,
          guide: guideStar,
          subject: {
            x: lerp(stA.x, stB.x, flightU),
            z: lerp(stA.z, stB.z, flightU),
            color: subjectReflectColor,
          },
        }
      : null;
  const fgBokehAlpha = smoothstep(0.4, 1.8, t) * (1 - smoothstep(27.2, 28.4, t));

  const ambientFade = t < 27.6 ? smoothstep(0.15, 1.2, t) * 0.82 : 0.82 * (1 - smoothstep(27.6, 28.8, t));
  renderCorridorEnvironment(ctx, w, h, t, cam, prevCam, {
    floorAlpha,
    ambientAlpha: ambientFade,
    ambientTravel,
    orbitRings,
    neonRunway,
    floorReflect,
    fgBokehAlpha,
  });

  const swarmRes = renderSwarmCorridor3D(ctx, poseA, poseB, w, h, t, cam, prevCam, {
    stationA: stA,
    stationB: stB,
    poseGradeA,
    poseGradeB,
    flightU,
    flightProfile,
    guideSpec: activeGuideSpec,
    guidePos: guideStar,
    rimLift,
    backlightColor,
    entryGather,
    emberLift,
    shockWaves,
    pinchAmount,
    beamColorMix,
    beamWaveAmp,
    horizCollapse,
    alpha: swarmAlpha,
    sizeScale: 1.0,
    eyeGlowBoost,
    flareDensity,
    beat,
  });

  // 全程唯一 3D 领航十字星 ✦（紧贴粒子最前端渲染）
  renderGuideStar3D(ctx, w, h, t, cam, guideStar);

  // 站 4 末段示波器电子束与翠绿奇点
  if (t >= 27.90) {
    drawOscilloscopeBeamOverlay(ctx, w, h, t, beat, beamColorMix, horizCollapse);
  }

  // 4. 外围静默 FOC / CAN-FD 具身控制遥测参数（首镜完全留白，推迟至第二镜 6.35s 起克制淡入 <= 36%）
  const tele = {
    leftAlpha: 0,
    rightAlpha: 0,
    vbus: 48.0,
    iqRef: 1.2,
    iqMeas: 1.18,
    idRef: 0.0,
    idMeas: -0.01,
    vd: -0.22,
    vq: 3.4,
    errQ: 0.024,
    kp: 42.0,
    kd: 1.8,
    elecHz: 2.1,
    waveReveal: 0,
    stateLabel: 'GAIT_INIT',
    stateColor: PALETTE.phosphorCyan,
    scrollRate: 6.2,
    torqueScale: 0.45,
    injectProgress: -1,
    rlEpisode: -1,
    rlMeanR: 0,
    rlVel: 0,
    rlFalls: 0,
    redirectMode: false,
  };

  if (t < 8.45) {
    tele.leftAlpha = smoothstep(6.35, 7.35, t) * 0.30;
    tele.rightAlpha = smoothstep(6.55, 7.55, t) * 0.28;
    tele.iqRef = lerp(2.1, 5.2, smoothstep(6.1, 8.2, t)) + (beat.pulse || 0) * 0.6;
    tele.iqMeas = tele.iqRef - 0.04;
    tele.vq = lerp(4.2, 11.4, smoothstep(6.1, 8.2, t));
    tele.waveReveal = smoothstep(6.75, 7.65, t);
    tele.stateLabel = 'SWARM_SHIFT';
    tele.stateColor = PALETTE.eyeGold;
  } else if (t < 12.85) {
    const inInject = t >= 8.3 && t <= 10.4;
    tele.leftAlpha = 0.28;
    tele.rightAlpha = 0.34;
    tele.iqRef = lerp(4.8, 3.4, clamp((t - 8.45) / 2.5, 0, 1)) + (beat.pulse || 0) * 0.7;
    tele.iqMeas = tele.iqRef - 0.03;
    tele.vq = 9.4;
    tele.errQ = lerp(0.030, 0.011, clamp((t - 8.45) / 2.2, 0, 1));
    tele.waveReveal = 1.0;
    tele.stateLabel = t < 10.75 ? 'STAR_ALIGN' : 'SWARM_SWEEP';
    tele.stateColor = t < 10.75 ? PALETTE.eyeGold : PALETTE.auroraViolet;
    tele.injectProgress = inInject ? clamp((t - 8.35) / 1.95, 0, 1) : -1;
  } else if (t < 16.00) {
    const prepDrop = smoothstep(15.0, 16.00, t);
    tele.leftAlpha = 0.34;
    tele.rightAlpha = 0.28;
    tele.iqRef = lerp(3.4, 16.5, prepDrop) + (beat.pulse || 0) * 0.8;
    tele.iqMeas = tele.iqRef - 0.08;
    tele.vq = lerp(8.8, 28.4, prepDrop);
    tele.errQ = 0.009;
    tele.waveReveal = 1.0;
    tele.stateLabel = prepDrop > 0.25 ? 'SURGE_ARM' : 'GRASP_IK';
    tele.stateColor = prepDrop > 0.25 ? PALETTE.eyeGold : PALETTE.auroraViolet;
    tele.scrollRate = lerp(6.8, 16.5, prepDrop);
    tele.torqueScale = lerp(0.55, 1.65, prepDrop);
  } else {
    const isPinch = t >= 27.07;
    const teleFadeOut = isPinch ? 1 - smoothstep(28.55, 29.25, t) : 1;
    tele.leftAlpha = 0.35 * teleFadeOut;
    tele.rightAlpha = 0.34 * teleFadeOut;
    tele.iqRef = isPinch ? lerp(15.0, 0.0, smoothstep(27.1, 28.6, t)) : 16.8 + Math.sin(t * 8.4) * 2.1 + (beat.pulse || 0) * 1.3;
    tele.iqMeas = tele.iqRef - (isPinch ? 0 : 0.14);
    tele.vd = isPinch ? 0 : -2.18;
    tele.vq = isPinch ? lerp(24.0, 0.0, smoothstep(27.1, 28.6, t)) : 31.6 + Math.sin(t * 4.2) * 1.5;
    tele.errQ = lerp(0.028, 0.004, clamp((t - 16.00) / 11.07, 0, 1));
    tele.kp = 68.0;
    tele.kd = 2.45;
    tele.elecHz = isPinch ? lerp(8.0, 1.0, smoothstep(27.1, 28.6, t)) : 8.6;
    tele.waveReveal = teleFadeOut;
    tele.stateLabel = isPinch ? 'XY_REDIRECT' : t < 19.70 ? 'CONV_LOCK' : 'POLICY_CONV';
    tele.stateColor = isPinch ? PALETTE.ledGreen : t < 19.70 ? PALETTE.eyeGold : PALETTE.ledGreen;
    tele.scrollRate = isPinch ? 6.0 : 17.5;
    tele.torqueScale = isPinch ? 0.2 : 1.68;
    tele.rlEpisode = lerp(1, 1024, clamp((t - 16.00) / 11.07, 0, 1));
    tele.rlMeanR = lerp(-18.4, 68.4, clamp((t - 16.00) / 11.07, 0, 1));
    tele.rlVel = lerp(2.15, 3.86, clamp((t - 16.00) / 11.07, 0, 1));
    tele.rlFalls = Math.max(0, Math.round(lerp(4, 0, clamp((t - 16.00) / 6.0, 0, 1))));
    tele.redirectMode = isPinch;
  }

  // 5. 顶部安全留白克制隐喻水印 (y = 94px)
  const protA = smoothstep(2.10, 2.55, t) * (1 - smoothstep(3.55, 3.95, t));
  if (protA > 0.01) {
    drawStarGlyphWord(ctx, 'PROTECTI✦N', cx, 94, {
      fontSize: 32,
      alpha: protA * 0.44,
      starColor: PALETTE.warmDawnGold,
      starPulse: beat.pulse,
      letterSpacing: 8,
    });
  }

  const objA = smoothstep(5.45, 5.85, t) * (1 - smoothstep(6.75, 7.15, t));
  if (objA > 0.01) {
    drawStarGlyphWord(ctx, 'OBJECT CREATI✦N', cx, 94, {
      fontSize: 30,
      alpha: objA * 0.42,
      starColor: PALETTE.warmDawnGold,
      starPulse: beat.pulse,
      letterSpacing: 7,
    });
  }

  const initA = smoothstep(9.65, 10.05, t) * (1 - smoothstep(10.85, 11.20, t));
  if (initA > 0.01) {
    drawStarGlyphWord(ctx, 'INITIALIZATI✦N', cx, 94, {
      fontSize: 32,
      alpha: initA * 0.50,
      starColor: PALETTE.warmDawnGold,
      starPulse: beat.pulse,
      letterSpacing: 7,
    });
  }

  const simA = smoothstep(19.85, 20.35, t) * (1 - smoothstep(21.70, 22.25, t));
  if (simA > 0.01) {
    drawStarGlyphWord(ctx, 'SIMULATI✦N', cx, 94, {
      fontSize: 32,
      alpha: simA * 0.46,
      starColor: PALETTE.warmDawnGold,
      starPulse: beat.pulse,
      letterSpacing: 8,
    });
  }

  if (tele.leftAlpha > 0.01 || tele.rightAlpha > 0.01) {
    drawFocCanTelemetry(ctx, w, h, t, beat, tele);
  }
}
