/**
 * V4.0 真 3D 透视着色刚体人偶渲染套件（彻底取代 2D 火柴人）
 * 特性：
 *   - 完整 3D 相机投影矩阵 (lookAt + perspective FOV)
 *   - 画家算法深度排序（从后向前绘制，确保四肢/躯干/猫尾遮挡关系真实自然）
 *   - 柱面方向光照着色（主光 + 蓝紫冷轮廓光 + 机械关节球 + 地面真实软投影）
 *   - 克制隐喻识别文法：哑光珠白/深灰机械躯体 + 雕塑感双面猫耳声学壳 + 鬓角微米四角星基准标 ✦ +
 *     暗色光学面罩内非对称双孔传感器 (#FF3E9D / #FFC94A) + 6 节物理配平猫尾
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import { clamp, easeOutCubic, easeOutExpo, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

/**
 * 构建 3D 相机基向量（右手坐标系：X 向右/前进，Y 向上，y=0 为物理地板，Z 向屏幕外）
 */
export function createCamera3D({ pos, lookAt, focal = 920, cx = 960, cy = 540 }) {
  const fx = lookAt.x - pos.x;
  const fy = lookAt.y - pos.y;
  const fz = lookAt.z - pos.z;
  const fLen = Math.max(1e-6, Math.hypot(fx, fy, fz));
  const fwd = { x: fx / fLen, y: fy / fLen, z: fz / fLen };

  // right = normalize(fwd × worldUp(0,1,0))
  const rx = -fwd.z;
  const ry = 0;
  const rz = fwd.x;
  const rLen = Math.max(1e-6, Math.hypot(rx, ry, rz));
  const right = { x: rx / rLen, y: 0, z: rz / rLen };

  // up = right × fwd
  const up = {
    x: right.y * fwd.z - right.z * fwd.y,
    y: right.z * fwd.x - right.x * fwd.z,
    z: right.x * fwd.y - right.y * fwd.x,
  };

  return {
    pos,
    fwd,
    right,
    up,
    focal,
    cx,
    cy,
    project(wx, wy, wz) {
      const dx = wx - pos.x;
      const dy = wy - pos.y;
      const dz = wz - pos.z;
      const vx = dx * right.x + dy * right.y + dz * right.z;
      const vy = dx * up.x + dy * up.y + dz * up.z;
      const vz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      const safeZ = Math.max(0.18, vz);
      const scale = focal / safeZ;
      return {
        x: cx + vx * scale,
        y: cy - vy * scale,
        z: vz,
        scale,
        visible: vz > 0.18,
      };
    },
  };
}

/**
 * 绘制带圆柱方向明暗着色的 3D 锥形胶囊刚体连杆
 */
function drawShadedCapsule(ctx, pA, pB, rA, rB, style, alpha = 1) {
  if (!pA.visible || !pB.visible) return;
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const len = Math.hypot(dx, dy);
  const radA = Math.max(1.2, rA * pA.scale);
  const radB = Math.max(1.2, rB * pB.scale);

  if (len < 0.8) {
    drawShadedSphere(ctx, pA, Math.max(rA, rB), style, alpha);
    return;
  }

  const nx = -dy / len;
  const ny = dx / len;
  const midX = (pA.x + pB.x) * 0.5;
  const midY = (pA.y + pB.y) * 0.5;
  const avgR = (radA + radB) * 0.5;

  // 垂直于连杆轴线的柱面光影渐变（左上方暖白主光 -> 哑光珠灰中调 -> 深冷影部 -> 右下微蓝紫轮廓光）
  const grad = ctx.createLinearGradient(
    midX - nx * avgR * 1.1,
    midY - ny * avgR * 1.1,
    midX + nx * avgR * 1.1,
    midY + ny * avgR * 1.1
  );
  grad.addColorStop(0.0, rgba(style.rim, 0.92 * alpha));
  grad.addColorStop(0.24, rgba(style.lit, 0.96 * alpha));
  grad.addColorStop(0.62, rgba(style.mid, 0.96 * alpha));
  grad.addColorStop(0.92, rgba(style.dark, 0.98 * alpha));
  grad.addColorStop(1.0, rgba(style.rimBack, 0.82 * alpha));

  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  const ang = Math.atan2(dy, dx);
  ctx.arc(pA.x, pA.y, radA, ang + Math.PI * 0.5, ang - Math.PI * 0.5, false);
  ctx.arc(pB.x, pB.y, radB, ang - Math.PI * 0.5, ang + Math.PI * 0.5, false);
  ctx.closePath();
  ctx.fill();

  // 极细机械装甲接缝高光边
  ctx.strokeStyle = rgba(style.edge, 0.34 * alpha);
  ctx.lineWidth = Math.max(0.7, Math.min(1.4, avgR * 0.08));
  ctx.stroke();

  // 沿中心偏上光脊线（赋予金属陶瓷雕塑感）
  if (avgR > 3.5) {
    ctx.strokeStyle = rgba('#FFFFFF', 0.22 * alpha);
    ctx.lineWidth = Math.max(0.7, avgR * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pA.x - nx * radA * 0.38, pA.y - ny * radA * 0.38);
    ctx.lineTo(pB.x - nx * radB * 0.38, pB.y - ny * radB * 0.38);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制带立体高光的 3D 机械关节球/壳体
 */
function drawShadedSphere(ctx, p, radiusW, style, alpha = 1) {
  if (!p.visible) return;
  const r = Math.max(1.2, radiusW * p.scale);
  const grad = ctx.createRadialGradient(
    p.x - r * 0.34,
    p.y - r * 0.38,
    r * 0.08,
    p.x,
    p.y,
    r * 1.04
  );
  grad.addColorStop(0.0, rgba(style.lit, 0.98 * alpha));
  grad.addColorStop(0.48, rgba(style.mid, 0.96 * alpha));
  grad.addColorStop(0.86, rgba(style.dark, 0.98 * alpha));
  grad.addColorStop(1.0, rgba(style.rimBack, 0.85 * alpha));

  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = rgba(style.edge, 0.36 * alpha);
  ctx.lineWidth = Math.max(0.65, Math.min(1.3, r * 0.07));
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制 3D 着色多边形面片（用于雕塑猫耳声学壳、骨盆/胸甲折面、脚掌）
 */
function drawShadedPoly(ctx, pts, fillCol, strokeCol, alpha = 1, lineWidth = 1.0) {
  if (pts.some((p) => !p.visible)) return;
  ctx.save();
  ctx.fillStyle = rgba(fillCol, alpha);
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  if (strokeCol) {
    ctx.strokeStyle = rgba(strokeCol, alpha * 0.65);
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 局部刚体姿态变换：将局部 (lx, ly, lz) 绕 X/Y/Z 欧拉旋转并平移至世界位置
 */
function xformLocal(base, lx, ly, lz, pitch = 0, yaw = 0, roll = 0) {
  // pitch (X), roll (Z), yaw (Y)
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const x1 = lx * cr - ly * sr;
  const y1 = lx * sr + ly * cr;
  const z1 = lz;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;
  const x2 = x1;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return {
    x: base.x + x2 * cy + z2 * sy,
    y: base.y + y2,
    z: base.z - x2 * sy + z2 * cy,
  };
}

/**
 * 计算中立/拼装姿态（Block 01: 4.2s ~ 10.0s 逐件磁吸落位，零重力悬浮 -> 锁定待命）
 */
export function computeAssemblyPose(t, assemblyStart = 4.18) {
  const partDrop = (offsetSec, dropH = 1.25) => {
    const p = clamp((t - (assemblyStart + offsetSec)) / 0.72, 0, 1);
    const eased = easeOutCubic(p);
    // 磁吸锁定瞬间带微小阻尼回弹
    const settle = p > 0.7 ? Math.sin(((p - 0.7) / 0.3) * Math.PI) * 0.018 : 0;
    return {
      alpha: smoothstep(0.0, 0.22, p),
      dy: (1 - eased) * dropH - settle,
      locked: p >= 0.95,
      lockFlash: p >= 0.85 && p < 1.0 ? 1 - (p - 0.85) / 0.15 : 0,
    };
  };

  const pelvisD = partDrop(0.0, 0.9);
  const torsoD = partDrop(0.32, 1.1);
  const legsD = partDrop(0.85, 0.85);
  const armsD = partDrop(1.45, 1.0);
  const tailD = partDrop(1.75, 0.6);
  const headD = partDrop(2.15, 1.15);

  const breathe = Math.sin(t * 2.0) * 0.006;

  return {
    root: { x: 0, y: 0.93 + breathe, z: 0 },
    yaw: 0,
    torsoPitch: 0.02,
    torsoRoll: 0,
    headPitch: lerp(0.18, 0.02, smoothstep(9.2, 10.0, t)), // 未通电时微低头沉睡，10s 初始化瞬间抬首！
    headYaw: 0,
    earTwitch: smoothstep(9.85, 10.12, t) * 0.14,
    legL: { hipPitch: -0.05, hipRoll: -0.04, knee: 0.08 },
    legR: { hipPitch: 0.05, hipRoll: 0.04, knee: 0.08 },
    armL: { shPitch: 0.06, shRoll: -0.14, elbow: -0.16 },
    armR: { shPitch: -0.06, shRoll: 0.14, elbow: -0.16 },
    tailSway: Math.sin(t * 1.6) * 0.18,
    tailLift: lerp(-0.35, 0.12, smoothstep(9.5, 10.2, t)),
    parts: {
      pelvis: pelvisD,
      torso: torsoD,
      legs: legsD,
      arms: armsD,
      tail: tailD,
      head: headD,
    },
    isFallen: false,
    fallImpact: 0,
  };
}

/**
 * 计算强化学习双足行进/跌倒/跨栏 3D 运动学姿态（用于 Block 02/03 初摔、Block 05/06 12路 PPO、Block 14 步态收敛）
 * 注意：角色沿 +X 轴向右行进（yaw = +Math.PI/2 面向 +X），完美适配侧面/斜 3/4 视角的 3D 物理跑道！
 */
export function computeLocomotionPose({
  t,
  skill = 0.5,
  envSeed = 0,
  trackSpan = 4.6,
  hurdleX = 0.45,
  hurdleH = 0.28,
  originX = 0,
  facingYaw = Math.PI * 0.5,
}) {
  const epLen = lerp(1.75, 3.6, skill) + (envSeed % 5) * 0.15;
  const localT = t + hash1D(envSeed, 211) * 5.3;
  const epIndex = Math.floor(localT / epLen);
  const epPhase = (localT % epLen) / epLen;

  const fallScore = clamp(
    1.04 - skill * 1.18 + (hash1D(envSeed + epIndex * 29, 223) - 0.5) * 0.42,
    0,
    1
  );
  const willFall = fallScore > 0.46;
  const fallMoment = 0.36 + hash1D(envSeed + epIndex * 11, 227) * 0.26;
  const isFallen = willFall && epPhase > fallMoment;
  const fallP = isFallen ? clamp((epPhase - fallMoment) / 0.22, 0, 1) : 0;

  const activePhase = isFallen ? fallMoment : epPhase;
  const strideDist = activePhase * lerp(0.34, 1.0, skill);
  const worldX = originX + lerp(-trackSpan * 0.42, trackSpan * 0.42, strideDist);

  // 跨栏腾跃抛物线
  let jumpY = 0;
  if (hurdleX !== null && !isFallen) {
    const dx = worldX - hurdleX;
    const zone = 0.65;
    if (Math.abs(dx) < zone) {
      const u = 1 - Math.abs(dx) / zone;
      jumpY = Math.sin(u * Math.PI * 0.5) * hurdleH * (0.45 + skill * 1.05);
    }
  }

  // 步态相位（高技能时精确咬合 130 BPM）
  const freq = lerp(8.8, (130 / 60) * Math.PI, skill);
  const phi = localT * freq + envSeed * 1.3;

  let rootY = 0.91 + jumpY;
  let torsoPitch = 0.12;
  let torsoRoll = 0;
  let headPitch = 0;
  let legL;
  let legR;
  let armL;
  let armR;
  let tailSway;
  let tailLift;

  if (isFallen) {
    const fp = easeOutCubic(fallP);
    const dir = envSeed % 2 === 0 ? 1 : -1;
    // 真实重力扑街：骨盆砸落至 y=0.14m，躯干几乎平贴地板，四肢无力抽搐
    rootY = lerp(0.86, 0.15, fp);
    torsoPitch = lerp(dir * 0.4, dir * 1.44, fp);
    torsoRoll = Math.sin(envSeed * 2.1) * 0.22 * fp;
    headPitch = -dir * 0.18 * fp;
    const twitch = Math.sin(t * 20 + envSeed) * 0.18 * (1 - fp * 0.5);
    legL = { hipPitch: -dir * 0.7 + twitch, hipRoll: -0.18, knee: 0.48 + twitch };
    legR = { hipPitch: -dir * 0.4 - twitch, hipRoll: 0.16, knee: 0.72 - twitch };
    armL = { shPitch: dir * 1.15 + twitch, shRoll: -0.35, elbow: -0.55 };
    armR = { shPitch: dir * 0.85 - twitch, shRoll: 0.35, elbow: -0.42 };
    tailSway = Math.sin(t * 14 + envSeed) * 0.5;
    tailLift = -0.15;
  } else if (skill < 0.35) {
    // 早期 PPO 笨拙摸索：贴地重心压低、大幅晃动与失衡迈步
    const chaos = 1 - skill / 0.35;
    torsoPitch = 0.16 + Math.sin(phi * 0.7) * (0.34 * chaos + 0.12);
    torsoRoll = Math.cos(phi * 0.8) * 0.2 * chaos;
    rootY = 0.80 + Math.abs(Math.sin(phi)) * 0.035 + jumpY;
    legL = { hipPitch: Math.sin(phi) * 0.72, hipRoll: -0.08, knee: 0.28 + Math.abs(Math.cos(phi)) * 0.62 };
    legR = { hipPitch: Math.sin(phi + 2.4) * 0.72, hipRoll: 0.08, knee: 0.28 + Math.abs(Math.cos(phi + 2.4)) * 0.62 };
    armL = { shPitch: Math.sin(phi * 1.6) * 1.15, shRoll: -0.4, elbow: -0.4 };
    armR = { shPitch: Math.cos(phi * 1.5) * 1.15, shRoll: 0.4, elbow: -0.4 };
    tailSway = Math.sin(phi * 1.8) * 0.58;
    tailLift = 0.12 + Math.sin(phi) * 0.22;
  } else {
    // 中后期收敛步态：自然前倾、稳健交替大步与流畅摆臂、猫尾稳态配平
    const bal = smoothstep(0.35, 0.92, skill);
    const wobble = (1 - bal) * Math.sin(phi * 0.5) * 0.18;
    torsoPitch = lerp(0.12, 0.2, bal) + wobble;
    torsoRoll = Math.sin(phi) * lerp(0.14, 0.04, bal);
    rootY = 0.90 + Math.abs(Math.sin(phi)) * 0.055 + jumpY;
    const stride = lerp(0.5, 0.78, bal);
    const liftBoost = jumpY > 0.04 ? 0.38 : 0;
    legL = {
      hipPitch: Math.sin(phi) * stride + liftBoost,
      hipRoll: -0.04,
      knee: Math.max(0.12, -Math.cos(phi) * 0.82 + liftBoost * 1.2),
    };
    legR = {
      hipPitch: Math.sin(phi + Math.PI) * stride + liftBoost * 0.6,
      hipRoll: 0.04,
      knee: Math.max(0.12, -Math.cos(phi + Math.PI) * 0.82 + liftBoost * 0.8),
    };
    const armAmp = lerp(0.95, 0.58, bal);
    armL = { shPitch: -Math.sin(phi) * armAmp, shRoll: -lerp(0.28, 0.1, bal), elbow: -0.45 - Math.max(0, -Math.sin(phi)) * 0.35 };
    armR = { shPitch: Math.sin(phi) * armAmp, shRoll: lerp(0.28, 0.1, bal), elbow: -0.45 - Math.max(0, Math.sin(phi)) * 0.35 };
    tailSway = -Math.sin(phi) * lerp(0.45, 0.24, bal);
    tailLift = lerp(0.05, 0.22, bal) + jumpY * 0.6;
  }

  return {
    root: { x: worldX, y: rootY, z: 0 },
    yaw: facingYaw,
    torsoPitch,
    torsoRoll,
    headPitch,
    headYaw: 0,
    earTwitch: jumpY > 0.05 ? 0.12 : 0,
    legL,
    legR,
    armL,
    armR,
    tailSway,
    tailLift,
    isFallen,
    fallImpact: isFallen ? 1 - fallP : 0,
    rewardVal: isFallen
      ? -18.4 - (envSeed % 4) * 2.8
      : lerp(-10.5, 96.4, skill) + Math.sin(t * 2.0 + envSeed) * 5.2,
    epIndex,
    epPhase,
  };
}

const DEFAULT_MAT = {
  lit: '#D4E2FA',
  mid: '#6C7FA6',
  dark: '#1C2438',
  rim: '#8CA8FF',
  rimBack: '#5D48B8',
  edge: '#E8F0FF',
};

const FALLEN_MAT = {
  lit: '#FFB0C8',
  mid: '#A64668',
  dark: '#2D1422',
  rim: '#FF3E9D',
  rimBack: '#6E1E3B',
  edge: '#FFD0E0',
};

const JOINT_MAT = {
  lit: '#8299C4',
  mid: '#344366',
  dark: '#121826',
  rim: '#3CF2FF',
  rimBack: '#465480',
  edge: '#B8D4FF',
};

/**
 * 渲染完整 3D 着色刚体 Gemini 娘具身人偶（带地面投影、深度排序、雕塑猫耳、四角星基准标与物理摆尾）
 */
export function renderRig3D(ctx, cam, pose, opts = {}) {
  const {
    alpha = 1.0,
    eyeGlow = 1.0,
    scanY = null, // 激光扫描初始化平面高度 (世界坐标 Y)，扫描经过处泛出冷青光晕
    showCallouts = false,
    showShadow = true,
    detailLevel = 'full', // 'full' | 'compact' (12-env grid uses compact)
    beatPulse = 0,
    overrideAccent = null,
  } = opts;

  if (alpha <= 0.01) return null;

  const mat = pose.isFallen ? FALLEN_MAT : DEFAULT_MAT;
  const pInfo = pose.parts || {
    pelvis: { alpha: 1, dy: 0 },
    torso: { alpha: 1, dy: 0 },
    legs: { alpha: 1, dy: 0 },
    arms: { alpha: 1, dy: 0 },
    tail: { alpha: 1, dy: 0 },
    head: { alpha: 1, dy: 0 },
  };

  // === 1. 计算完整 3D 骨架世界坐标（单位：米，总身高约 1.58m）===
  const rootBase = {
    x: pose.root.x,
    y: pose.root.y + (pInfo.pelvis.dy || 0),
    z: pose.root.z,
  };
  const yaw = pose.yaw || 0;
  const tp = pose.torsoPitch || 0;
  const tr = pose.torsoRoll || 0;

  // 骨盆、腰、胸、颈、头（纤巧流线仿生躯干比例，彻底消除衣架横杆感）
  const pelvis = rootBase;
  const hipL = xformLocal(pelvis, -0.092, -0.045 + (pInfo.legs.dy || 0), 0, tp * 0.3, yaw, tr * 0.3);
  const hipR = xformLocal(pelvis, 0.092, -0.045 + (pInfo.legs.dy || 0), 0, tp * 0.3, yaw, tr * 0.3);
  const pelvisBot = xformLocal(pelvis, 0, -0.095, 0.01, tp * 0.3, yaw, tr * 0.3);

  const torsoBase = { x: pelvis.x, y: pelvis.y + (pInfo.torso.dy || 0), z: pelvis.z };
  const waist = xformLocal(torsoBase, 0, 0.15, 0, tp, yaw, tr);
  const chest = xformLocal(torsoBase, 0, 0.35, 0.012, tp, yaw, tr);
  const sternTop = xformLocal(torsoBase, 0, 0.43, 0.005, tp, yaw, tr);
  const neck = xformLocal(torsoBase, 0, 0.50, 0, tp, yaw, tr);

  const headAnchor = { x: neck.x, y: neck.y + (pInfo.head.dy || 0), z: neck.z };
  const headCenter = xformLocal(headAnchor, 0, 0.132, 0, tp * 0.65 + (pose.headPitch || 0), yaw + (pose.headYaw || 0), tr * 0.5);

  // 双臂（自然微斜锁骨承托，肘部微屈更具生命感）
  const armBaseL = xformLocal(torsoBase, -0.155, 0.395 + (pInfo.arms.dy || 0), -0.006, tp, yaw, tr);
  const armBaseR = xformLocal(torsoBase, 0.155, 0.395 + (pInfo.arms.dy || 0), -0.006, tp, yaw, tr);
  const elbowL = xformLocal(armBaseL, 0, -0.245, 0, tp + pose.armL.shPitch, yaw, tr + pose.armL.shRoll);
  const handL = xformLocal(elbowL, 0, -0.235, 0.02, tp + pose.armL.shPitch + pose.armL.elbow, yaw, tr + pose.armL.shRoll * 0.6);
  const elbowR = xformLocal(armBaseR, 0, -0.245, 0, tp + pose.armR.shPitch, yaw, tr + pose.armR.shRoll);
  const handR = xformLocal(elbowR, 0, -0.235, 0.02, tp + pose.armR.shPitch + pose.armR.elbow, yaw, tr + pose.armR.shRoll * 0.6);

  // 双腿（修长仿生大腿与小腿，严格贴地防穿模）
  const kneeL = xformLocal(hipL, 0, -0.405, 0.01, pose.legL.hipPitch, yaw, pose.legL.hipRoll);
  const ankleL = xformLocal(kneeL, 0, -0.415, -0.01, pose.legL.hipPitch - pose.legL.knee, yaw, pose.legL.hipRoll * 0.4);
  if (ankleL.y < 0.035) ankleL.y = 0.035;
  const toeL = xformLocal(ankleL, 0, -0.02, 0.11, 0, yaw, 0);
  if (toeL.y < 0.02) toeL.y = 0.02;

  const kneeR = xformLocal(hipR, 0, -0.405, 0.01, pose.legR.hipPitch, yaw, pose.legR.hipRoll);
  const ankleR = xformLocal(kneeR, 0, -0.415, -0.01, pose.legR.hipPitch - pose.legR.knee, yaw, pose.legR.hipRoll * 0.4);
  if (ankleR.y < 0.035) ankleR.y = 0.035;
  const toeR = xformLocal(ankleR, 0, -0.02, 0.11, 0, yaw, 0);
  if (toeR.y < 0.02) toeR.y = 0.02;

  // 6 节物理配平猫尾（优雅向右后方 S 形弯翘，正面/3/4 视角也能清晰辨识灵动尾影！）
  const tailPts = [];
  const tailSegs = detailLevel === 'compact' ? 4 : 6;
  let prevTail = xformLocal(pelvis, 0, 0.01 + (pInfo.tail.dy || 0), -0.075, tp * 0.4, yaw, 0);
  tailPts.push(prevTail);
  for (let s = 1; s <= tailSegs; s++) {
    const u = s / tailSegs;
    const segLen = 0.125;
    const lateralCurve = 0.42 + (pose.tailSway || 0) * 0.75 + Math.sin(u * Math.PI * 1.1) * 0.35;
    const curlUp = (pose.tailLift || 0) + Math.pow(u, 1.35) * 0.75;
    const nxt = xformLocal(
      prevTail,
      Math.sin(lateralCurve) * segLen * 0.92,
      Math.sin(curlUp) * segLen * 0.72,
      -Math.cos(curlUp) * Math.cos(lateralCurve * 0.55) * segLen,
      0,
      yaw,
      0
    );
    if (nxt.y < 0.04) nxt.y = 0.04;
    tailPts.push(nxt);
    prevTail = nxt;
  }

  // === 2. 地面真实软投影阴影（先绘于地板 y=0，立即建立真实重力感！）===
  if (showShadow && pInfo.pelvis.alpha > 0.05) {
    const drawShadowAt = (wx, wy, wz, baseRx, baseRz, strength) => {
      const hFrac = clamp(1 - wy * 0.42, 0.18, 1);
      const sp = cam.project(wx, 0.002, wz);
      if (!sp.visible) return;
      const rx = baseRx * sp.scale * (1.35 - hFrac * 0.35);
      const rz = baseRz * sp.scale * (1.35 - hFrac * 0.35) * 0.42;
      const g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, Math.max(4, rx));
      g.addColorStop(0, `rgba(2, 4, 10, ${(0.58 * hFrac * strength * alpha).toFixed(3)})`);
      g.addColorStop(1, 'rgba(2, 4, 10, 0)');
      ctx.save();
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, Math.max(4, rx), Math.max(2, rz), 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    };
    drawShadowAt(pelvis.x, pelvis.y, pelvis.z, 0.36, 0.36, pInfo.pelvis.alpha);
    if (pInfo.legs.alpha > 0.1) {
      drawShadowAt(ankleL.x, ankleL.y, ankleL.z, 0.14, 0.14, pInfo.legs.alpha * 0.85);
      drawShadowAt(ankleR.x, ankleR.y, ankleR.z, 0.14, 0.14, pInfo.legs.alpha * 0.85);
    }
  }

  // === 3. 收集全部 3D 图元并按视空间深度 Z 从远到近画家排序 ===
  const drawList = [];
  const proj = (v) => cam.project(v.x, v.y, v.z);

  const pushCap = (a, b, rA, rB, style, partAlpha) => {
    if (partAlpha <= 0.01) return;
    const pa = proj(a);
    const pb = proj(b);
    const zMid = (pa.z + pb.z) * 0.5;
    const isScanned = scanY !== null && Math.abs((a.y + b.y) * 0.5 - scanY) < 0.085;
    const useStyle = isScanned
      ? { ...style, lit: '#FFFFFF', mid: PALETTE.phosphorCyan, rim: PALETTE.phosphorSoft, edge: '#FFFFFF' }
      : style;
    drawList.push({
      z: zMid,
      fn: () => drawShadedCapsule(ctx, pa, pb, rA, rB, useStyle, partAlpha * alpha),
    });
  };

  const pushJoint = (a, rad, partAlpha, highlightCol = null) => {
    if (partAlpha <= 0.01) return;
    const pa = proj(a);
    drawList.push({
      z: pa.z - 0.005,
      fn: () => {
        drawShadedSphere(ctx, pa, rad, JOINT_MAT, partAlpha * alpha);
        if (highlightCol && detailLevel === 'full' && pa.visible) {
          ctx.save();
          ctx.strokeStyle = rgba(highlightCol, 0.65 * partAlpha * alpha);
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(pa.x, pa.y, Math.max(2, rad * pa.scale * 1.45), 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      },
    });
  };

  // 猫尾链
  const tailMat = pose.isFallen
    ? FALLEN_MAT
    : { lit: '#A894FF', mid: '#6458B8', dark: '#1D1A3B', rim: '#C29EFF', rimBack: '#3CF2FF', edge: '#D8CCFF' };
  for (let s = 0; s < tailPts.length - 1; s++) {
    const u = s / Math.max(1, tailPts.length - 1);
    pushCap(tailPts[s], tailPts[s + 1], lerp(0.032, 0.018, u), lerp(0.028, 0.012, u), tailMat, pInfo.tail.alpha);
  }

  // 流线雕塑骨盆甲 + 纤腰胸甲 + 锁骨承托（彻底消除钝硬横杠！）
  pushCap(pelvis, pelvisBot, 0.072, 0.038, mat, pInfo.pelvis.alpha);
  pushCap(pelvis, hipL, 0.052, 0.044, JOINT_MAT, pInfo.pelvis.alpha);
  pushCap(pelvis, hipR, 0.052, 0.044, JOINT_MAT, pInfo.pelvis.alpha);
  pushCap(pelvis, waist, 0.068, 0.052, JOINT_MAT, pInfo.pelvis.alpha);
  pushCap(waist, chest, 0.056, 0.094, mat, pInfo.torso.alpha);
  pushCap(chest, sternTop, 0.088, 0.054, mat, pInfo.torso.alpha);
  pushCap(sternTop, neck, 0.038, 0.03, JOINT_MAT, pInfo.torso.alpha);
  // 斜向锁骨装甲连杆（胸骨 -> 左右肩关节）
  pushCap(sternTop, armBaseL, 0.034, 0.03, mat, pInfo.torso.alpha);
  pushCap(sternTop, armBaseR, 0.034, 0.03, mat, pInfo.torso.alpha);

  // 双腿
  pushCap(hipL, kneeL, 0.05, 0.036, mat, pInfo.legs.alpha);
  pushCap(kneeL, ankleL, 0.035, 0.025, mat, pInfo.legs.alpha);
  pushCap(ankleL, toeL, 0.025, 0.019, JOINT_MAT, pInfo.legs.alpha);
  pushCap(hipR, kneeR, 0.05, 0.036, mat, pInfo.legs.alpha);
  pushCap(kneeR, ankleR, 0.035, 0.025, mat, pInfo.legs.alpha);
  pushCap(ankleR, toeR, 0.025, 0.019, JOINT_MAT, pInfo.legs.alpha);

  // 双臂
  pushCap(armBaseL, elbowL, 0.033, 0.026, mat, pInfo.arms.alpha);
  pushCap(elbowL, handL, 0.025, 0.018, mat, pInfo.arms.alpha);
  pushCap(armBaseR, elbowR, 0.033, 0.026, mat, pInfo.arms.alpha);
  pushCap(elbowR, handR, 0.025, 0.018, mat, pInfo.arms.alpha);

  // 关键机械伺服关节球
  const ringCol = overrideAccent || (pose.isFallen ? PALETTE.alertRed : PALETTE.phosphorCyan);
  pushJoint(pelvis, 0.038, pInfo.pelvis.alpha);
  pushJoint(hipL, 0.038, pInfo.legs.alpha);
  pushJoint(hipR, 0.038, pInfo.legs.alpha);
  pushJoint(kneeL, 0.034, pInfo.legs.alpha, ringCol);
  pushJoint(kneeR, 0.034, pInfo.legs.alpha, ringCol);
  pushJoint(armBaseL, 0.036, pInfo.arms.alpha);
  pushJoint(armBaseR, 0.036, pInfo.arms.alpha);
  pushJoint(elbowL, 0.026, pInfo.arms.alpha);
  pushJoint(elbowR, 0.026, pInfo.arms.alpha);

  // 头部 + 雕塑猫耳声学壳 + 暗色面罩 + 非对称异色针孔传感器 + 鬓角微米 ✦
  if (pInfo.head.alpha > 0.01) {
    const hPitch = tp * 0.65 + (pose.headPitch || 0);
    const hYaw = yaw + (pose.headYaw || 0);
    const hRoll = tr * 0.5;
    const pHead = proj(headCenter);
    const earSpread = 0.02 + (pose.earTwitch || 0) * 0.14;

    drawList.push({
      z: pHead.z - 0.01,
      fn: () => {
        if (!pHead.visible) return;
        const hAlpha = pInfo.head.alpha * alpha;
        const headMat = scanY !== null && Math.abs(headCenter.y - scanY) < 0.11
          ? { ...mat, lit: '#FFFFFF', mid: PALETTE.phosphorSoft, rim: PALETTE.phosphorCyan }
          : mat;

        // 先绘后侧雕塑猫耳壳（双层立体折面，拒绝空心三角线！）
        for (const side of [-1, 1]) {
          const eBaseOut = proj(xformLocal(headCenter, side * 0.092, 0.068, -0.01, hPitch, hYaw, hRoll));
          const eBaseIn = proj(xformLocal(headCenter, side * 0.025, 0.108, 0.01, hPitch, hYaw, hRoll));
          const eTip = proj(xformLocal(headCenter, side * (0.118 + earSpread), 0.215, 0.005, hPitch, hYaw, hRoll));
          const eInner = proj(xformLocal(headCenter, side * 0.072, 0.102, 0.028, hPitch, hYaw, hRoll));
          // 外耳雕塑甲壳
          drawShadedPoly(ctx, [eBaseOut, eTip, eBaseIn], pose.isFallen ? '#68263F' : '#586A96', '#D8E8FF', hAlpha * 0.95, 1.0);
          // 内耳声学暗腔（微泛蓝紫反光）
          drawShadedPoly(ctx, [eBaseOut, eTip, eInner], pose.isFallen ? '#2B0D18' : '#1E2542', PALETTE.auroraViolet, hAlpha * 0.85, 0.8);
        }

        // 侧耳双丸子声学舱（极克制的工业球形模块，暗喻标志性双丸子头轮廓）
        for (const side of [-1, 1]) {
          const podPos = proj(xformLocal(headCenter, side * 0.118, 0.042, -0.028, hPitch, hYaw, hRoll));
          drawShadedSphere(ctx, podPos, 0.042, JOINT_MAT, hAlpha * 0.94);
        }

        // 哑光珠白雕塑头壳主体
        drawShadedSphere(ctx, pHead, 0.11, headMat, hAlpha);

        // 环绕式弧形光学面罩带（流畅 8 点水平镜片曲线，彻底告别菱形鸟嘴感！）
        const faceFwd = xformLocal({ x: 0, y: 0, z: 0 }, 0, 0, 1, hPitch, hYaw, hRoll);
        const camToHead = { x: cam.pos.x - headCenter.x, y: cam.pos.y - headCenter.y, z: cam.pos.z - headCenter.z };
        const facingDot = faceFwd.x * camToHead.x + faceFwd.y * camToHead.y + faceFwd.z * camToHead.z;

        if (facingDot > -0.25) {
          const visorTop = [
            proj(xformLocal(headCenter, -0.092, 0.018, 0.064, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, -0.052, 0.028, 0.096, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, 0.0, 0.03, 0.106, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, 0.052, 0.028, 0.096, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, 0.092, 0.018, 0.064, hPitch, hYaw, hRoll)),
          ];
          const visorBot = [
            proj(xformLocal(headCenter, 0.088, -0.022, 0.064, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, 0.048, -0.032, 0.096, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, 0.0, -0.034, 0.106, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, -0.048, -0.032, 0.096, hPitch, hYaw, hRoll)),
            proj(xformLocal(headCenter, -0.088, -0.022, 0.064, hPitch, hYaw, hRoll)),
          ];

          drawShadedPoly(ctx, [...visorTop, ...visorBot], '#070B14', '#6E8CFF', hAlpha * 0.94, 0.9);

          // 极度克制的非对称异色双孔光学传感器（宽距坐落于弧形面罩内部，左洋红 #FF3E9D / 右暖金 #FFC94A）
          if (eyeGlow > 0.02) {
            const eyeL = proj(xformLocal(headCenter, -0.042, -0.002, 0.102, hPitch, hYaw, hRoll));
            const eyeR = proj(xformLocal(headCenter, 0.042, -0.002, 0.102, hPitch, hYaw, hRoll));
            const rGlow = Math.max(3.2, 0.023 * pHead.scale) * (1 + beatPulse * 0.22);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            stampGlow(ctx, eyeL.x, eyeL.y, rGlow * 2.2, PALETTE.eyeMagenta, eyeGlow * hAlpha, false);
            stampGlow(ctx, eyeR.x, eyeR.y, rGlow * 2.2, PALETTE.eyeGold, eyeGlow * hAlpha, false);
            if (detailLevel === 'full') {
              drawStarSpark(ctx, eyeL.x, eyeL.y, rGlow * 1.45, PALETTE.silverWhite, eyeGlow * 0.78 * hAlpha, 0);
              drawStarSpark(ctx, eyeR.x, eyeR.y, rGlow * 1.45, PALETTE.silverWhite, eyeGlow * 0.78 * hAlpha, 0);
            }
            ctx.restore();
          }
        }

        // 左耳鬓角微米级四角星基准标 ✦（不声张的身份印记，懂的人一眼破防）
        const starAnchor = proj(xformLocal(headCenter, 0.098, 0.088, 0.045, hPitch, hYaw, hRoll));
        if (starAnchor.visible) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const starR = Math.max(4.5, 0.044 * pHead.scale) * (1 + beatPulse * 0.18);
          drawStarSpark(ctx, starAnchor.x, starAnchor.y, starR, PALETTE.warmDawnGold, 0.88 * hAlpha, 0.06);
          ctx.restore();
        }
      },
    });
  }

  // 按视空间深度降序排序并执行画家绘制
  drawList.sort((a, b) => b.z - a.z);
  for (const item of drawList) item.fn();

  // === 4. 可选精密工程标注线（仅在拼装特写段克制展示，零中文大白话）===
  if (showCallouts && detailLevel === 'full') {
    const callouts = [
      { pt: chest, alpha: pInfo.torso.alpha, dx: -120, dy: -22, label: 'LINK_02 // TORSO_CHASSIS' },
      { pt: kneeL, alpha: pInfo.legs.alpha, dx: -135, dy: 8, label: 'DOF_11 // L_KNEE_HINGE' },
      { pt: tailPts[tailPts.length - 1], alpha: pInfo.tail.alpha, dx: 115, dy: -16, label: 'BAL_TAIL // 6_LINK' },
      { pt: headCenter, alpha: pInfo.head.alpha, dx: 118, dy: -32, label: 'OPT_ARRAY // STEREO_2CH' },
    ];
    ctx.save();
    ctx.font = '500 11px "JetBrains Mono", Consolas, monospace';
    ctx.textBaseline = 'middle';
    for (const c of callouts) {
      if (c.alpha < 0.6) continue;
      const p = proj(c.pt);
      if (!p.visible) continue;
      const ex = p.x + c.dx;
      const ey = p.y + c.dy;
      const a = 0.42 * c.alpha * alpha;
      ctx.strokeStyle = rgba(PALETTE.phosphorCyan, a);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ex - Math.sign(c.dx) * 14, ey);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.fillStyle = rgba(PALETTE.silverWhite, a * 1.45);
      ctx.textAlign = c.dx < 0 ? 'right' : 'left';
      ctx.fillText(c.label, ex + Math.sign(c.dx) * 6, ey);
    }
    ctx.restore();
  }

  return {
    pelvisScreen: proj(pelvis),
    headScreen: proj(headCenter),
    ankleLScreen: proj(ankleL),
    ankleRScreen: proj(ankleR),
  };
}
