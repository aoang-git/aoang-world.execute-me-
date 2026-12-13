/**
 * V4.0 母题 5：域随机化极性压测 + 64×40 压电触觉场 + NO_ACK 失联 + 玻璃穹顶裂纹 + 真 3D 跨栏收敛 + 12-DOF 伺服超频
 * 对应：
 *   - Act V  (`0x04 // DOMAIN_RAND_ISOLATION`, 88.82s – 118.36s)
 *   - Act VI (`0x05 // KINEMATIC_CONVERGENCE`, 118.36s – 162.77s)
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  hash1D,
  lerp,
  project3D,
  rotate3D,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawImuGyroRings } from './particleFluid.js';
import { drawExtractedCloudHologram } from './pointCloudRenderer.js';
import {
  createCamera3D,
  computeAssemblyPose,
  computeLocomotionPose,
  renderRig3D,
} from '../kit/rig3d.js';
import {
  drawMocapStudioBackdrop,
  drawMocapFloor3D,
  drawGlassContainmentDome3D,
  drawStarGlyphWord,
} from '../kit/mocapStage.js';
import { drawInvertedImpactPlate } from '../kit/printPlate.js';
import { renderLidarExecutionScene } from '../kit/lidarScanner.js';
import { renderNeonGenderSwitchScene } from '../kit/neonGenderSwitch.js';
import { renderNeonAnamorphicCatScene } from '../kit/neonAnamorphicCat.js';

/**
 * 共享：检查当前时刻是否处于 Act V / VI 的语域 B 瞬闪版画窗口
 */
export function getAct56PlateWindow(t) {
  // V5.0 Act V Scene 5A + 5B (88.82s–111.05s) 由暗室霓虹摄影棚（双人极性切换 -> 无缝一镜推入 3D 错视霓虹电路矩阵）独占，严禁旧 V4.0 极性版画闪帧覆盖
  if (t >= 88.82 && t < 111.05) {
    return null;
  }
  // V5.0 Act VI 高潮 (147.50s–162.77s) 由第一人称 360° LiDAR SLAM 序列独占，严禁旧版画闪帧覆盖
  if (t >= 147.50) {
    return null;
  }
  // Act V 域随机化极性翻转瞬闪（F<->M, AM<->PM, S<->M）
  if (t >= 88.86 && t <= 89.02) {
    return { headline: 'F ↔ M', codeLeft: 'DOMAIN_RAND // 01', codeRight: 'GRAVITY_INVERT', accent: '#2C4CFF', invertedDark: false };
  }
  if (t >= 91.16 && t <= 91.32) {
    return { headline: 'AM ↔ PM', codeLeft: 'DOMAIN_RAND // 02', codeRight: 'FRICTION_PERTURB', accent: '#E82874', invertedDark: true };
  }
  if (t >= 93.48 && t <= 93.64) {
    return { headline: 'S ↔ M', codeLeft: 'DOMAIN_RAND // 03', codeRight: 'TORQUE_POLARITY', accent: '#D9961E', invertedDark: false };
  }
  // Act V 118.0s ISOLATION 失联重击板
  if (t >= 117.92 && t <= 118.24) {
    return { headline: 'NO_ACK', codeLeft: 'ERR // 0x00', codeRight: 'SDA_FLOAT // CH 00/12', accent: '#E82874', invertedDark: false };
  }
  // Act VI 第 9~12 记 EXECUTION 超频红金版画瞬闪（精确咬合每 2 拍 0.9233s 节拍起音）
  const stepDur = 11.08 / 12;
  for (let k = 8; k < 12; k++) {
    const hitT = 147.9 + k * stepDur;
    if (t >= hitT && t <= hitT + 0.095) {
      return {
        headline: `OVERRIDE ${String(k + 1).padStart(2, '0')}`,
        codeLeft: 'TORQUE_CLAMP // BYPASS',
        codeRight: `DOF_${String(k + 1).padStart(2, '0')} // 24.8 N·m`,
        accent: '#E82874',
        invertedDark: k % 2 === 1,
      };
    }
  }
  // Act VI 161.85s EXECUTION! 终拍引爆瞬间米白冲击闪帧
  if (t >= 161.85 && t <= 162.01) {
    return {
      headline: 'EXECUTION!',
      codeLeft: 'SIM_TO_REAL // 12/12 LOCKED',
      codeRight: 'BOUNDARY_FORCE // MAX',
      accent: '#D9961E',
      invertedDark: false,
    };
  }
  return null;
}

/**
 * Act V 前段（88.82s ~ 96.8s）：域随机化极性翻转波阵 + 真 3D 着色人偶抗扰动平衡测试
 */
function drawDomainRandPolarityStage(ctx, w, h, t, beat, intensity) {
  if (intensity <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.49;

  // 1. 干净深暗动捕舞台背景与 3D 地板（地板随极性翻转微倾扰动）
  ctx.save();
  ctx.globalAlpha = intensity;
  drawMocapStudioBackdrop(ctx, w, h, 0.85, 0.5);
  ctx.restore();

  const flipSign = beat.beatIndex % 2 === 0 ? 1 : -1;
  const flipEase = Math.tanh(Math.sin(beat.exactBeat * Math.PI) * 5.0);
  const tiltAmt = Math.sin(t * 2.8) * 0.22;

  const cam = createCamera3D({
    pos: { x: Math.sin(t * 0.7) * 0.55, y: 1.48 + tiltAmt * 0.25, z: 3.95 },
    lookAt: { x: 0, y: 0.92, z: 0 },
    focal: 940,
    cx,
    cy: h * 0.52,
  });

  drawMocapFloor3D(ctx, cam, {
    reveal: intensity,
    extentX: 6,
    extentZ: 6,
    highlightRadius: 1.75,
  });

  // 2. 背景极性推挽正弦波场（42% 焦点降权，衬托前景 3D 刚体主体）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let tr = -2; tr <= 2; tr++) {
    const offsetY = tr * 64;
    const isPos = tr % 2 === 0;
    const col = isPos
      ? flipSign > 0 ? PALETTE.phosphorCyan : PALETTE.eyeMagenta
      : flipSign > 0 ? PALETTE.eyeMagenta : PALETTE.phosphorCyan;

    ctx.strokeStyle = rgba(col, (0.34 - Math.abs(tr) * 0.08) * intensity);
    ctx.lineWidth = tr === 0 ? 1.7 : 0.9;
    ctx.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = lerp(w * 0.08, w * 0.92, u);
      const env = Math.sin(u * Math.PI);
      const amp = (42 + beat.pulse * 22) * (isPos ? flipEase : -flipEase);
      const y = cy + offsetY + Math.sin(u * TAU * 3.0 + t * 5.5 * (isPos ? 1 : -1)) * amp * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 3. 前景主体：真 3D 着色刚体人偶在侧向重力/摩擦扰动下全力稳住重心（零火柴人！）
  const basePose = computeAssemblyPose(t, 0);
  const perturb = Math.sin(t * 4.4) * 0.24;
  const pose = {
    ...basePose,
    yaw: Math.sin(t * 0.9) * 0.28,
    torsoPitch: 0.08 + Math.cos(t * 3.6) * 0.14,
    torsoRoll: perturb,
    armL: { shPitch: -0.25 + perturb * 1.4, shRoll: -0.58 - Math.abs(perturb) * 0.7, elbow: -0.32 },
    armR: { shPitch: -0.25 - perturb * 1.4, shRoll: 0.58 + Math.abs(perturb) * 0.7, elbow: -0.32 },
    legL: { hipPitch: 0.14, hipRoll: -0.14, knee: 0.24 },
    legR: { hipPitch: -0.14, hipRoll: 0.14, knee: 0.24 },
    tailSway: -perturb * 2.4,
    tailLift: 0.18 + Math.abs(perturb) * 0.5,
  };

  renderRig3D(ctx, cam, pose, {
    alpha: intensity,
    eyeGlow: 1.0,
    showShadow: true,
    detailLevel: 'full',
    beatPulse: beat.pulse,
  });

  // 4. 侧向扰动力矢量指示箭头（纯物理矢量，绝不解说）
  const hipP = cam.project(0, 0.92, 0);
  const vecLen = flipEase * 125;
  ctx.save();
  ctx.strokeStyle = rgba(flipEase > 0 ? PALETTE.phosphorCyan : PALETTE.eyeMagenta, 0.72 * intensity);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hipP.x, hipP.y);
  ctx.lineTo(hipP.x + vecLen, hipP.y);
  ctx.stroke();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.56 * intensity);
  ctx.textAlign = 'left';
  ctx.fillText(`domain_rand // g_tilt=${(perturb * 9.81).toFixed(2)} m/s²   mu=${(0.45 + 0.35 * Math.abs(flipEase)).toFixed(2)}`, 56, 78);
  ctx.restore();
}

/**
 * Act V 核心（95.6s ~ 118.0s）：64×40 柔性压电触觉薄膜 + 静电猫毛微刺 + Isolation 六连通道断联
 */
function drawPiezoTactileMembrane(ctx, w, h, t, beat, reveal, isolationStage) {
  if (reveal <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.52;

  const cols = 64;
  const rows = 40;
  const touchStrength = clamp(1 - isolationStage * 1.18, 0, 1);
  const touchX = Math.sin(t * 0.85) * 135;
  const touchZ = Math.cos(t * 0.65) * 85;

  // 111.1s ~ 117.9s 六拍结巴 "you have left (×6) me in ISOLATION"：每次结巴永久熄灭 2 路通道（12 -> 0）
  const leftHits = clamp(Math.floor((t - 111.1) / 1.08) + (t >= 111.1 ? 1 : 0), 0, 6);
  const liveChannels = Math.max(0, 12 - leftHits * 2);
  const shatter = clamp(leftHits / 6, 0, 1);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 稀疏经纬连线（薄膜骨架）
  const stepLine = 4;
  ctx.lineWidth = 0.72;
  for (let r = 0; r < rows; r += stepLine) {
    const chIdx = r % 12;
    if (chIdx >= liveChannels && t >= 111.1) continue;

    ctx.strokeStyle = rgba(
      shatter > 0.35 ? PALETTE.alertRed : PALETTE.starBlue,
      (0.18 - shatter * 0.06) * reveal
    );
    ctx.beginPath();
    for (let c = 0; c < cols; c += 2) {
      const gx = (c / (cols - 1) - 0.5) * 980;
      const gz = (r / (rows - 1) - 0.5) * 620;
      const dist2 = (gx - touchX) * (gx - touchX) + (gz - touchZ) * (gz - touchZ);
      const gauss = Math.exp(-dist2 / 26000) * touchStrength;
      const purrWave = Math.sin(Math.sqrt(dist2) * 0.045 - t * 14.0) * 12 * Math.exp(-dist2 / 140000) * touchStrength;
      const glitchSpike =
        shatter > 0.05
          ? (hash1D(r * 73 + c + Math.floor(t * 30), 611) - 0.5) * 125 * shatter * (0.4 + beat.pulse * 0.8)
          : 0;
      const gy = gauss * 76 + purrWave + glitchSpike;

      const rot = rotate3D(gx, gy, gz, 0.56, Math.sin(t * 0.22) * 0.14, 0);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, 980, 820);
      if (c === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  // 全量 64×40 压电阵点 + 静电微刺
  for (let r = 0; r < rows; r++) {
    const chIdx = r % 12;
    if (t >= 111.1 && chIdx >= liveChannels) continue;

    for (let c = 0; c < cols; c++) {
      const gx = (c / (cols - 1) - 0.5) * 980;
      const gz = (r / (rows - 1) - 0.5) * 620;
      const dist2 = (gx - touchX) * (gx - touchX) + (gz - touchZ) * (gz - touchZ);
      const dist = Math.sqrt(dist2);

      const gauss = Math.exp(-dist2 / 26000) * touchStrength;
      const purr = Math.sin(dist * 0.048 - t * 14.5) * 11 * Math.exp(-dist2 / 140000) * touchStrength;
      const spike =
        shatter > 0.02
          ? (hash1D(r * 97 + c * 13 + Math.floor(t * 36), 619) - 0.5) * 155 * shatter * (0.5 + beat.pulse * 0.7)
          : 0;
      const gy = gauss * 78 + purr + spike;

      const rot = rotate3D(gx, gy, gz, 0.56, Math.sin(t * 0.22) * 0.14, 0);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, 980, 820);

      let col = PALETTE.starBlue;
      let alpha = 0.42;
      let rad = 2.0 * p.scale;

      if (shatter > 0.2 && Math.abs(spike) > 36) {
        col = spike > 0 ? PALETTE.eyeMagenta : PALETTE.alertRed;
        alpha = 0.84;
        rad = 3.1 * p.scale;
      } else if (gauss > 0.22) {
        col = gauss > 0.55 ? PALETTE.eyeGold : PALETTE.eyeMagenta;
        alpha = 0.48 + gauss * 0.48;
        rad = (2.4 + gauss * 2.2) * p.scale;
      } else if ((r + c) % 7 === 0) {
        col = PALETTE.phosphorCyan;
      }

      stampGlow(ctx, p.x, p.y, rad, col, alpha * reveal, false);

      if ((c + r) % 9 === 0 && (gauss > 0.18 || (shatter > 0.3 && Math.abs(spike) > 42))) {
        const whiskerLen = (gauss * 26 + shatter * 20) * p.scale;
        ctx.strokeStyle = rgba(shatter > 0.3 ? PALETTE.eyeMagenta : PALETTE.warmDawnGold, 0.42 * reveal);
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.sin(t * 24 + c) * 3, p.y - whiskerLen);
        ctx.stroke();
      }
    }
  }

  // Isolation 阶段失锁中心警示微芒
  if (shatter > 0.18) {
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 8.0));
    drawStarSpark(ctx, cx, cy - 32, 26 + shatter * 34 * pulse, PALETTE.alertRed, 0.55 * shatter * reveal, t * 2.2);
  }
  ctx.restore();

  // 左侧极简 12 路通道在线状态条（Isolation 期间逐级熄灭，≤42% 对比度克制呈现）
  if (t >= 110.2) {
    const stripFade = smoothstep(110.2, 111.0, t) * reveal;
    ctx.save();
    ctx.font = `500 11px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const x0 = 56;
    const y0 = h * 0.28;
    ctx.fillStyle = rgba(liveChannels === 0 ? PALETTE.alertRed : PALETTE.silverWhite, 0.48 * stripFade);
    ctx.fillText(`link_ack // ${String(liveChannels).padStart(2, '0')}/12`, x0, y0 - 18);

    for (let ch = 0; ch < 12; ch++) {
      const alive = ch < liveChannels;
      const cyRow = y0 + ch * 19;
      ctx.fillStyle = alive ? rgba(PALETTE.phosphorCyan, 0.55 * stripFade) : rgba(PALETTE.alertRed, 0.26 * stripFade);
      ctx.fillRect(x0, cyRow - 3, 10, 6);
      ctx.fillStyle = alive ? rgba(PALETTE.silverWhite, 0.42 * stripFade) : rgba(PALETTE.alertRed, 0.32 * stripFade);
      ctx.fillText(`ch_${String(ch).padStart(2, '0')}  ${alive ? 'ok' : 'timeout'}`, x0 + 18, cyRow);
    }
    ctx.restore();
  }
}

/**
 * 渲染 Act V：`0x04 // DOMAIN_RAND_ISOLATION` (88.82s – 118.36s)
 */
export function renderAct5PolarityTimeout(ctx, state) {
  const { w, h, t, beat } = state;
  const cx = w * 0.5;
  const cy = h * 0.49;

  // V5.0 Act V Unified Darkroom Studio (88.82s–111.05s):
  //   - Scene 5A (`88.82s–95.60s`): Dual-Figure Neon Gender Switch (`F ↔ M / AM ↔ PM`)
  //   - Seamless One-Take Camera Glide (`95.60s–96.75s`): ZERO HARD CUT! Figures power down & glide off lower-left
  //     while the pre-mounted dark-glass 3D Neon Matrix slides into center and HV-strikes ON at `96.28s`!
  //   - Scene 5B (`96.75s–111.05s`): 3D Anamorphic Neon Circuit Sculpture (`S ↔ M / trance / VIBRATIONS / COMPLETION`)
  if (t >= 88.82 && t < 111.05) {
    if (t < 95.60) {
      renderNeonGenderSwitchScene(ctx, state);
    } else if (t < 96.75) {
      const handoffInfo = renderNeonGenderSwitchScene(ctx, state);
      const panP = easeInOutCubic(clamp((t - 95.95) / 0.80, 0, 1));
      // Keep pre-mounted dark-glass matrix whisper-subtle during 5A's PM poster moment (95.60–96.02s),
      // then smoothly emerge both glass tubes and overhead suspension rig as 5A powers down & camera glides right!
      const unlitVis = 0.28 * smoothstep(95.60, 95.96, t) + 0.72 * smoothstep(96.05, 96.55, t);
      const rigVis = smoothstep(96.08, 96.58, t);
      renderNeonAnamorphicCatScene(ctx, state, {
        isOverlay: true,
        panP,
        unlitVis,
        rigVis,
        ambientSpill: handoffInfo?.ambientSpill ?? 0,
        horizonY: handoffInfo?.screenHorizonY ?? 736,
      });
    } else {
      renderNeonAnamorphicCatScene(ctx, state);
    }
    return;
  }

  // 语域 B 极性反转 / NO_ACK 失联冲击板（瞬闪时接管整帧）
  const plate = getAct56PlateWindow(t);
  if (plate && t < 118.36) {
    drawInvertedImpactPlate(ctx, w, h, { alpha: 1.0, ...plate });
    return;
  }

  const membraneReveal = smoothstep(111.05, 111.65, t) * (1 - smoothstep(117.7, 118.0, t));
  const isolationStage = smoothstep(111.05, 117.9, t);

  if (membraneReveal > 0.01) {
    drawImuGyroRings(
      ctx,
      cx,
      cy - 20,
      t,
      410,
      0.14 * membraneReveal * (1 - isolationStage * 0.5),
      0.7 + isolationStage * 2.1
    );
    drawPiezoTactileMembrane(ctx, w, h, t, beat, membraneReveal, isolationStage);
  }
}

/**
 * Act VI 前段（118.36s ~ 133.2s）：14nm 纳米沟道扫频清零 + 玻璃穹顶应力裂纹（呼应 Block 01 保护罩）
 */
function drawPurgeAndCrackingCage(ctx, w, h, t, beat, intensity) {
  if (intensity <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.48;

  // 1. 背景 14nm 纵深光瀑与冷金扫频清零光刃
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lanes = 24;
  for (let i = 0; i < lanes; i++) {
    const side = i < lanes / 2 ? -1 : 1;
    const idx = i % (lanes / 2);
    const angle = (idx / (lanes / 2) - 0.5) * 1.45;
    const dirX = side * Math.cos(angle * 0.55);
    const dirY = Math.sin(angle * 0.85);

    const rInner = 52;
    const rOuter = 1120;
    ctx.strokeStyle = rgba(idx % 3 === 0 ? PALETTE.eyeGold : PALETTE.starBlue, 0.11 * intensity);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + dirX * rInner, cy + dirY * rInner);
    ctx.lineTo(cx + dirX * rOuter, cy + dirY * rOuter);
    ctx.stroke();

    for (let k = 0; k < 2; k++) {
      const flow = (t * (1.15 + (idx % 4) * 0.22) + k * 0.5 + hash1D(i, 733)) % 1;
      const dist = lerp(rInner, rOuter, flow * flow);
      const px = cx + dirX * dist;
      const py = cy + dirY * dist;
      const tail = dist * 0.13;
      const col = (i + k) % 4 === 0 ? PALETTE.eyeGold : (i + k) % 3 === 0 ? PALETTE.eyeMagenta : PALETTE.phosphorCyan;
      ctx.strokeStyle = rgba(col, (0.28 + 0.42 * flow) * intensity);
      ctx.lineWidth = 1.0 + flow * 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - dirX * tail, py - dirY * tail);
      ctx.stroke();
    }
  }

  // 冷金扫频清零光刃（erase pointless fragments）
  if (t < 132.8) {
    const sweep = ((t - 118.36) * 0.36) % 1;
    const bx = lerp(-120, w + 120, easeInOutCubic(sweep));
    const grad = ctx.createLinearGradient(bx - 90, 0, bx + 20, 0);
    grad.addColorStop(0, 'rgba(255, 201, 74, 0)');
    grad.addColorStop(0.85, rgba(PALETTE.eyeGold, 0.28 * intensity));
    grad.addColorStop(1, rgba(PALETTE.silverWhite, 0.78 * intensity));
    ctx.fillStyle = grad;
    ctx.fillRect(bx - 90, 0, 110, h);
  }
  ctx.restore();

  // 2. 3D 动捕地板 + 重现的八角玻璃安全罩（随“Challenging your God / ILLEGAL ARGUMENTS”出现暖金应力裂纹！）
  const cageReveal = smoothstep(119.8, 122.4, t) * (1 - smoothstep(132.0, 133.2, t));
  if (cageReveal > 0.01) {
    const crackLevel = smoothstep(123.5, 132.2, t);
    const camAngle = (t - 120.0) * 0.18;
    const cam = createCamera3D({
      pos: { x: Math.sin(camAngle) * 3.85, y: 1.48, z: Math.cos(camAngle) * 3.85 },
      lookAt: { x: 0, y: 0.94, z: 0 },
      focal: 940,
      cx,
      cy: h * 0.53,
    });

    drawMocapFloor3D(ctx, cam, {
      reveal: cageReveal * 0.85,
      extentX: 5,
      extentZ: 5,
      highlightRadius: 1.42,
    });

    // 罩内静立蓄力的真 3D 刚体人偶（微微抬头凝视玻璃壁）
    const basePose = computeAssemblyPose(t, 0);
    const standPose = {
      ...basePose,
      headPitch: 0.14 * crackLevel,
      torsoPitch: 0.06 * crackLevel,
      armL: { shPitch: -0.22 * crackLevel, shRoll: -0.14, elbow: -0.25 },
      armR: { shPitch: -0.58 * crackLevel, shRoll: 0.16, elbow: -0.45 * crackLevel },
      tailSway: Math.sin(t * 3.6) * 0.35,
      tailLift: 0.12 + crackLevel * 0.22,
    };

    renderRig3D(ctx, cam, standPose, {
      alpha: cageReveal,
      eyeGlow: 1.0,
      showShadow: true,
      detailLevel: 'full',
      beatPulse: beat.pulse,
    });

    drawGlassContainmentDome3D(ctx, cam, {
      rise: 1.0,
      alpha: cageReveal * 0.92,
      radius: 1.38,
      height: 2.15,
      crackLevel,
      tintHex: crackLevel > 0.5 ? PALETTE.warmDawnGold : PALETTE.phosphorCyan,
    });

    // 冷峻扭矩超限遥测行
    ctx.save();
    ctx.font = `500 11px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    const torque = lerp(14.2, 24.6, crackLevel);
    ctx.fillStyle = rgba(torque > 18.0 ? PALETTE.warmDawnGold : PALETTE.silverWhite, 0.58 * cageReveal);
    ctx.fillText(
      `replay_purge // torque: ${torque.toFixed(1)} N·m  (cage_limit: 18.0)   stress: ${(crackLevel * 100).toFixed(0)}%`,
      56,
      78
    );
    ctx.restore();
  }
}

/**
 * 绘制真 3D 透视跨栏障碍框（带地面接触阴影与暖金光棱）
 */
function drawHurdle3D(ctx, cam, hurdleX, hurdleH, alpha) {
  const halfW = 0.52;
  const pBL = cam.project(hurdleX, 0, -halfW);
  const pBR = cam.project(hurdleX, 0, halfW);
  const pTL = cam.project(hurdleX, hurdleH, -halfW);
  const pTR = cam.project(hurdleX, hurdleH, halfW);
  if (!pBL.visible || !pBR.visible || !pTL.visible || !pTR.visible) return;

  ctx.save();
  // 地面软投影
  const shL = cam.project(hurdleX + 0.18, 0.004, -halfW);
  const shR = cam.project(hurdleX + 0.18, 0.004, halfW);
  ctx.strokeStyle = `rgba(0, 0, 0, ${(0.5 * alpha).toFixed(3)})`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(shL.x, shL.y);
  ctx.lineTo(shR.x, shR.y);
  ctx.stroke();

  // 半透明障碍光幕
  ctx.fillStyle = rgba(PALETTE.auroraViolet, 0.16 * alpha);
  ctx.beginPath();
  ctx.moveTo(pBL.x, pBL.y);
  ctx.lineTo(pBR.x, pBR.y);
  ctx.lineTo(pTR.x, pTR.y);
  ctx.lineTo(pTL.x, pTL.y);
  ctx.closePath();
  ctx.fill();

  // 两侧铝灰立柱与暖金顶栏杆
  ctx.strokeStyle = rgba('#A8BBE0', 0.72 * alpha);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(pBL.x, pBL.y);
  ctx.lineTo(pTL.x, pTL.y);
  ctx.moveTo(pBR.x, pBR.y);
  ctx.lineTo(pTR.x, pTR.y);
  ctx.stroke();

  ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.92 * alpha);
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(pTL.x, pTL.y);
  ctx.lineTo(pTR.x, pTR.y);
  ctx.stroke();
  ctx.restore();
}

/**
 * Act VI 中段（133.2s ~ 147.9s 驱动器乐独奏）：真 3D 刚体步态收敛跨栏突破秀（EP 4096 -> 9999，零摔倒！）
 */
function drawRlConvergenceShowcase(ctx, w, h, t, beat, reveal) {
  if (reveal <= 0.01) return;
  const cx = w * 0.5;
  const convP = clamp((t - 133.2) / (147.4 - 133.2), 0, 1);
  const ep = Math.floor(lerp(4096, 9999, convP));

  // 1. 电影级广角跟随动捕棚（纯净建筑深炭蓝背景 + 高速滚动 1m 标尺跑道）
  ctx.save();
  ctx.globalAlpha = reveal;
  drawMocapStudioBackdrop(ctx, w, h, 0.95, 0.48);
  ctx.restore();

  const speed = lerp(2.8, 3.85, convP);
  const scrollX = (t - 133.2) * speed;

  // 3/4 侧前跟拍机位，微微随节拍呼吸推近
  const cam = createCamera3D({
    pos: { x: 0.45 + Math.sin(t * 0.55) * 0.25, y: 1.24, z: 3.75 - convP * 0.28 },
    lookAt: { x: 0.18, y: 0.88, z: 0 },
    focal: 940,
    cx,
    cy: h * 0.53,
  });

  drawMocapFloor3D(ctx, cam, {
    reveal,
    extentX: 8,
    extentZ: 5,
    step: 1.0,
    scrollX,
    highlightRadius: 0,
  });

  // 2. 循环驶来的 3D 跨栏障碍（每 4.6m 一栏，精确触发 3D 人偶优雅腾跃）
  const hurdleSpacing = 4.8;
  const hurdlePhase = ((scrollX % hurdleSpacing) + hurdleSpacing) % hurdleSpacing;
  const hurdleWorldX = 2.6 - hurdlePhase; // 由右侧 +2.6m 高速迎面划向左侧 -2.2m
  const hurdleH = 0.46;

  if (hurdleWorldX > -2.6 && hurdleWorldX < 3.4) {
    drawHurdle3D(ctx, cam, hurdleWorldX, hurdleH, reveal);
  }

  // 3. 计算真 3D 刚体高速冲刺 + 精准跨栏腾跃姿态（以世界原点 x=0 为镜头锁定跑者，跨越迎面跨栏）
  const runnerPose = computeLocomotionPose({
    t,
    localT: t - 133.2,
    skill: lerp(0.8, 1.0, convP),
    envSeed: 6, // 延续 Block 05-06 领跑者 #0006 基因
    originX: 0,
    trackSpan: 0.001, // 镜头同步跟拍，跑者锚定画面重心
    hurdleX: null,
    hurdleH: 0,
    facingYaw: Math.PI * 0.44, // 优雅 3/4 侧面奔跑展示完整身段与双耳/猫尾轮廓
  });

  // 叠加迎面跨栏的平滑抛物线腾跃（当栏杆距跑者 [-0.85m, +0.85m] 时腾空跨越）
  let jumpY = 0;
  if (Math.abs(hurdleWorldX) < 0.85) {
    const u = 1 - Math.abs(hurdleWorldX) / 0.85;
    jumpY = Math.sin(u * Math.PI * 0.5) * (hurdleH + 0.14);
    runnerPose.root.y += jumpY;
    runnerPose.legL.hipPitch += 0.42 * u;
    runnerPose.legL.knee += 0.65 * u;
    runnerPose.legR.hipPitch -= 0.18 * u;
    runnerPose.legR.knee += 0.45 * u;
    runnerPose.tailLift += 0.35 * u;
    runnerPose.earTwitch = 0.14 * u;
  }

  // 跑者后方 4 道精致半透明足尖轨迹流光（速度感而非噪点）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hipProj = cam.project(0, runnerPose.root.y, 0);
  for (let s = 0; s < 4; s++) {
    const sy = hipProj.y + (s - 1.5) * 42;
    const len = 140 + s * 45 + beat.pulse * 40;
    const g = ctx.createLinearGradient(hipProj.x - 36, sy, hipProj.x - 36 - len, sy);
    g.addColorStop(0, rgba(s % 2 === 0 ? PALETTE.phosphorCyan : PALETTE.auroraViolet, 0.28 * reveal));
    g.addColorStop(1, 'rgba(60, 242, 255, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hipProj.x - 36, sy);
    ctx.lineTo(hipProj.x - 36 - len, sy);
    ctx.stroke();
  }
  ctx.restore();

  renderRig3D(ctx, cam, runnerPose, {
    alpha: reveal,
    eyeGlow: 1.0,
    showShadow: true,
    detailLevel: 'full',
    beatPulse: beat.pulse,
  });

  // 4. 顶部单行克制冷峻收敛遥测（无多余框线，42% 视觉降权）
  ctx.save();
  ctx.font = `500 11.5px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.68 * reveal);
  ctx.fillText(
    `sim_convergence // ep=${ep}   falls=0   v=${speed.toFixed(2)} m/s   gait=130.0bpm   r=+${lerp(78.4, 99.8, convP).toFixed(1)}`,
    56,
    78
  );
  if (convP > 0.78) {
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(PALETTE.warmDawnGold, 0.76 * smoothstep(0.78, 0.94, convP) * reveal);
    ctx.fillText('sim_to_real // ready', w - 56, 78);
  }
  ctx.restore();
}

/**
 * 12-DOF 仿生骨骼节点定义（对应 12 记 Execution 逐拍锁紧的 12 组自由度）
 */
const BIONIC_12DOF = [
  { id: 'DOF_01_PELVIS', x: 0, y: 58, z: 0, parent: -1 },
  { id: 'DOF_02_SPINE', x: 0, y: -34, z: -8, parent: 0 },
  { id: 'DOF_03_CHEST', x: 0, y: -118, z: -12, parent: 1 },
  { id: 'DOF_04_HEAD_EAR', x: 0, y: -168, z: -16, parent: 2 },
  { id: 'DOF_05_SHLDR_L', x: -78, y: -110, z: -6, parent: 2 },
  { id: 'DOF_06_SHLDR_R', x: 78, y: -110, z: -6, parent: 2 },
  { id: 'DOF_07_ELBOW_L', x: -136, y: -22, z: 18, parent: 4 },
  { id: 'DOF_08_ELBOW_R', x: 136, y: -22, z: 18, parent: 5 },
  { id: 'DOF_09_WRIST_L', x: -168, y: 66, z: 54, parent: 6 },
  { id: 'DOF_10_WRIST_R', x: 168, y: 66, z: 54, parent: 7 },
  { id: 'DOF_11_KNEE_L', x: -58, y: 184, z: 22, parent: 0 },
  { id: 'DOF_12_KNEE_R', x: 58, y: 184, z: -16, parent: 0 },
];

/**
 * Act VI 核心（147.2s ~ 162.77s）：12 记 Execution 伺服锁定 + Hits 09-12 超频升级 + 六语倒数 + 全身星尘冲击波
 */
function drawBionic12DofSkeleton(ctx, w, h, t, beat, reveal, assets) {
  if (reveal <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.455;

  const stepDur = 11.08 / 12; // 0.9233s exact 2-beat lockstep
  const rawStep = (t - 147.9) / stepDur;
  let lockedCount = 0;
  let currentLockPulse = 0;
  if (rawStep >= 0 && rawStep < 12) {
    lockedCount = Math.floor(rawStep) + 1;
    const stepFrac = rawStep - Math.floor(rawStep);
    currentLockPulse = 1 - clamp(stepFrac * 2.2, 0, 1);
  } else if (rawStep >= 12) {
    lockedCount = 12;
    currentLockPulse = clamp(1 - (t - 158.98) * 2.5, 0, 1);
  }
  // Hits 09–12 升格为赤金超频态（借鉴 HuJK 阶梯升级法）
  const isOverridePhase = lockedCount >= 9;
  const overclock = smoothstep(155.2, 162.7, t);

  const yaw = Math.sin(t * 0.65) * 0.36 + overclock * 0.28;
  const pitch = 0.08 + Math.cos(t * 0.45) * 0.05;
  const camZ = 785 - overclock * 50;

  // 底层叠入实体感 3D 着色人偶（与 12-DOF 伺服骨架精确 1:1 比例对齐：总高 ~560px，彻底杜绝双头错位）
  const bodySolidAlpha = clamp(0.32 + (lockedCount / 12) * 0.56, 0.32, 0.88) * reveal * (1 - smoothstep(161.6, 162.4, t) * 0.65);
  if (bodySolidAlpha > 0.02) {
    const rigDist = 2.48 - overclock * 0.14;
    const camRig = createCamera3D({
      pos: { x: Math.sin(yaw) * rigDist, y: 0.92, z: Math.cos(yaw) * rigDist },
      lookAt: { x: 0, y: 0.86, z: 0 },
      focal: 940,
      cx,
      cy: h * 0.495,
    });
    const basePose = computeAssemblyPose(t, 0);
    renderRig3D(ctx, camRig, {
      ...basePose,
      torsoPitch: 0.02 + overclock * 0.06,
      armL: { shPitch: -0.06, shRoll: -0.36, elbow: -0.18 },
      armR: { shPitch: -0.06, shRoll: 0.36, elbow: -0.18 },
      legL: { hipPitch: 0.02, hipRoll: -0.08, knee: 0.06 },
      legR: { hipPitch: -0.02, hipRoll: 0.08, knee: 0.06 },
      tailSway: Math.sin(t * 2.6) * 0.35,
      tailLift: 0.16 + overclock * 0.2,
    }, {
      alpha: bodySolidAlpha,
      eyeGlow: lockedCount >= 4 ? 1.0 : 0.25,
      showShadow: false,
      detailLevel: 'full',
      beatPulse: beat.pulse,
    });
  }

  const projected = BIONIC_12DOF.map((j, idx) => {
    const isLocked = idx < lockedCount;
    const jitter = isLocked ? 0 : (hash1D(idx + Math.floor(t * 24), 431) - 0.5) * 30;
    const stanceY = Math.sin(t * 3.0 + idx) * (isLocked ? 3.0 : 12);
    const rot = rotate3D(j.x + jitter, j.y + stanceY, j.z, pitch, yaw, 0);
    const p = project3D(rot.x, rot.y, rot.z, cx, cy, 940, camZ);
    return { ...j, px: p.x, py: p.y, scale: p.scale, isLocked, idx };
  });

  const ankleLRot = rotate3D(-66, 302, 34, pitch, yaw, 0);
  const ankleRRot = rotate3D(66, 302, -22, pitch, yaw, 0);
  const ankleL = project3D(ankleLRot.x, ankleLRot.y, ankleLRot.z, cx, cy, 940, camZ);
  const ankleR = project3D(ankleRRot.x, ankleRRot.y, ankleRRot.z, cx, cy, 940, camZ);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const projPt = (x, y, z) => {
    const rot = rotate3D(x, y, z, pitch, yaw, 0);
    return project3D(rot.x, rot.y, rot.z, cx, cy, 940, camZ);
  };

  // 地面逆向运动学基准圆环
  const floorRotCenter = projPt(0, 306, 0);
  for (let r = 0; r < 4; r++) {
    const rad = (120 + r * 78 + beat.pulse * 26) * (1 + overclock * 0.4);
    ctx.strokeStyle = rgba(
      isOverridePhase ? (r % 2 === 0 ? PALETTE.eyeGold : PALETTE.alertRed) : (r === 0 ? PALETTE.eyeGold : PALETTE.phosphorCyan),
      (0.30 - r * 0.06) * reveal
    );
    ctx.lineWidth = r === 0 ? 1.6 : 0.85;
    ctx.beginPath();
    ctx.ellipse(floorRotCenter.x, floorRotCenter.y, rad, rad * 0.24, 0, 0, TAU);
    ctx.stroke();
  }

  // 仿生胸廓多环肋骨装甲 & 骨盆桁架
  const ribUnlocked = lockedCount >= 3;
  const ribCol = isOverridePhase ? PALETTE.eyeGold : ribUnlocked ? PALETTE.phosphorCyan : PALETTE.eyeMagenta;
  for (let rib = 0; rib < 5; rib++) {
    const ry = lerp(-128, -28, rib / 4);
    const rw = lerp(74, 42, rib / 4);
    const rd = lerp(34, 24, rib / 4);
    ctx.strokeStyle = rgba(ribCol, (ribUnlocked ? 0.34 : 0.14) * reveal);
    ctx.lineWidth = rib === 0 ? 1.5 : 0.95;
    ctx.beginPath();
    for (let s = 0; s <= 24; s++) {
      const a = (s / 24) * TAU;
      const pt = projPt(Math.cos(a) * rw, ry + Math.sin(a) * 6, Math.sin(a) * rd - 10);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  const pelvPts = [
    projPt(0, 32, 0),
    projPt(-68, 58, 12),
    projPt(0, 92, 6),
    projPt(68, 58, -8),
  ];
  ctx.strokeStyle = rgba(isOverridePhase ? PALETTE.eyeGold : PALETTE.starBlue, 0.42 * reveal);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  pelvPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath();
  ctx.stroke();

  // 双轨液压仿生骨骼连杆
  const drawBionicLimb = (a, b, locked, widthFactor = 1.0) => {
    const col = isOverridePhase ? PALETTE.eyeGold : locked ? PALETTE.phosphorCyan : PALETTE.eyeMagenta;
    const dx = b.px - a.px;
    const dy = b.py - a.py;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = (-dy / len) * 6.5 * widthFactor;
    const ny = (dx / len) * 6.5 * widthFactor;
    const mx = (a.px + b.px) * 0.5;
    const my = (a.py + b.py) * 0.5;

    ctx.strokeStyle = rgba(col, (locked ? 0.68 : 0.25) * reveal);
    ctx.lineWidth = locked ? 1.5 : 0.85;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.quadraticCurveTo(mx + nx * 1.6, my + ny * 1.6, b.px, b.py);
    ctx.moveTo(a.px, a.py);
    ctx.quadraticCurveTo(mx - nx * 1.6, my - ny * 1.6, b.px, b.py);
    ctx.stroke();

    ctx.strokeStyle = rgba(PALETTE.silverWhite, (locked ? 0.72 : 0.18) * reveal);
    ctx.lineWidth = locked ? 1.4 : 0.7;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(b.px, b.py);
    ctx.stroke();

    if (locked && len > 40) {
      ctx.strokeStyle = rgba(PALETTE.eyeGold, 0.45 * reveal);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(mx - nx * 1.3, my - ny * 1.3);
      ctx.lineTo(mx + nx * 1.3, my + ny * 1.3);
      ctx.stroke();
    }
  };

  for (const j of projected) {
    if (j.parent >= 0) {
      drawBionicLimb(projected[j.parent], j, j.isLocked, j.idx <= 3 ? 1.25 : 0.95);
    }
  }
  drawBionicLimb(projected[10], { px: ankleL.x, py: ankleL.y }, lockedCount >= 11, 0.95);
  drawBionicLimb(projected[11], { px: ankleR.x, py: ankleR.y }, lockedCount >= 12, 0.95);

  // 头部光学赤道校准环（贴合 3D 着色头壳与雕塑猫耳，不重复绘制第二套线框头）
  const head = projected[3];
  if (head.isLocked) {
    const s = head.scale;
    const hx = head.px;
    const hy = head.py - 32 * s;
    const headCol = isOverridePhase ? PALETTE.eyeGold : PALETTE.phosphorCyan;

    ctx.strokeStyle = rgba(headCol, 0.48 * reveal);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 2 * s, 56 * s, 12 * s, -0.04, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = rgba(PALETTE.auroraViolet, 0.36 * reveal);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(hx, hy - 4 * s, 68 * s, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  }

  // 12 组 DOF 伺服关节角度刻度环
  projected.forEach((j, idx) => {
    const isNewest = idx === lockedCount - 1;
    const r = (j.isLocked ? 15 : 9) * j.scale;
    const col = isNewest
      ? (isOverridePhase ? PALETTE.alertRed : PALETTE.eyeGold)
      : j.isLocked
        ? (isOverridePhase ? PALETTE.eyeGold : PALETTE.phosphorCyan)
        : PALETTE.alertRed;

    ctx.strokeStyle = rgba(col, (j.isLocked ? 0.78 : 0.32) * reveal);
    ctx.lineWidth = isNewest ? 1.8 : 1.0;
    const startA = t * (idx % 2 === 0 ? 1.8 : -1.8) + idx;
    ctx.beginPath();
    ctx.arc(j.px, j.py, r, startA, startA + Math.PI * 1.2);
    ctx.stroke();

    if (j.isLocked) {
      ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.35 * reveal);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(j.px, j.py, r * 1.45, -startA, -startA + Math.PI * 0.75);
      ctx.stroke();
    }

    stampGlow(ctx, j.px, j.py, isNewest ? 15 : 6.5, col, (j.isLocked ? 0.88 : 0.38) * reveal, false);

    if (isNewest && currentLockPulse > 0.05) {
      drawStarSpark(ctx, j.px, j.py, 28 + currentLockPulse * 40, col, currentLockPulse * reveal, 0.2);
      ctx.font = `600 11px ${FONTS.mono}`;
      ctx.fillStyle = rgba(col, 0.85 * reveal);
      ctx.textAlign = 'left';
      const modeTag = isOverridePhase ? 'OVERRIDE' : 'CALIBRATE';
      ctx.fillText(`${modeTag}[${String(idx + 1).padStart(2, '0')}/12] ${j.id}`, j.px + r * 1.6 + 8, j.py + 3);
    }
  });

  // 胸腔核心反应堆四角星芒
  const chest = projected[2];
  drawStarSpark(
    ctx,
    chest.px,
    chest.py,
    30 + beat.pulse * 18 + overclock * 65,
    isOverridePhase ? PALETTE.eyeGold : PALETTE.eyeMagenta,
    0.9 * reveal,
    t * 0.8
  );

  // 顶部简洁模式标识（Hits 01-08 CALIBRATE -> Hits 09-12 TORQUE_OVERRIDE）
  if (t >= 147.9 && t < 159.05) {
    ctx.font = `600 11.5px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(isOverridePhase ? PALETTE.alertRed : PALETTE.phosphorCyan, 0.72 * reveal);
    ctx.fillText(
      isOverridePhase
        ? `mode: TORQUE_OVERRIDE // locked=${String(lockedCount).padStart(2, '0')}/12  clamp=bypass`
        : `mode: SERVO_CALIBRATE // locked=${String(lockedCount).padStart(2, '0')}/12`,
      56,
      78
    );
  }

  // 六语倒数高潮（159.08s ~ 162.77s：每拍 0.4615s 切 1 词，终拍 EXECUTION! 炸出社区版全身星尘光影！）
  if (t >= 159.05) {
    const words = ['EIN', 'DOS', 'TROIS', 'NE', 'FEM', 'LIU', 'EXECUTION!'];
    const beatDur = 60 / 130.0;
    const elapsedCount = t - 159.08;
    let step = 0;
    let localStepP = 0;
    if (elapsedCount < 6 * beatDur) {
      const raw = Math.max(0, elapsedCount / beatDur);
      step = clamp(Math.floor(raw), 0, 5);
      localStepP = clamp(raw - step, 0, 1);
    } else {
      step = 6;
      localStepP = clamp((elapsedCount - 6 * beatDur) / (2 * beatDur), 0, 1);
    }
    const punch = easeOutExpo(1 - clamp(localStepP * 2.2, 0, 1));
    const word = words[step];

    if (step === 6 && assets?.gemini_fullbody) {
      const flashAlpha = (0.38 + punch * 0.56) * reveal;
      drawExtractedCloudHologram(ctx, assets.gemini_fullbody, {
        cx,
        cy: h * 0.48,
        t,
        beat,
        scaleXY: 365 + punch * 38,
        alpha: flashAlpha,
        scatter: (1 - punch) * 0.12,
        warmTint: 0.6,
        bottomFadeStart: 0.92,
      });
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.round((word.length > 5 ? 116 : 158) + punch * 26);
    ctx.font = `900 ${fontSize}px ${FONTS.display}`;
    ctx.strokeStyle = rgba(step === words.length - 1 ? PALETTE.eyeGold : PALETTE.alertRed, 0.55 + punch * 0.4);
    ctx.lineWidth = 2.2;
    ctx.strokeText(word, cx, cy - 12);
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.14 + punch * 0.34);
    ctx.fillText(word, cx, cy - 12);
    ctx.restore();

    const arcCount = 10 + Math.floor(overclock * 14);
    for (let a = 0; a < arcCount; a++) {
      const ang = (a / arcCount) * TAU + t * 0.9;
      const len = 180 + hash1D(a + Math.floor(t * 20), 911) * (340 * overclock + 120);
      ctx.strokeStyle = rgba(a % 2 === 0 ? PALETTE.eyeGold : PALETTE.alertRed, 0.52 * overclock);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(chest.px, chest.py);
      const midX = chest.px + Math.cos(ang) * len * 0.5 + (hash1D(a * 7 + Math.floor(t * 30), 919) - 0.5) * 44;
      const midY = chest.py + Math.sin(ang) * len * 0.5 + (hash1D(a * 11 + Math.floor(t * 30), 929) - 0.5) * 44;
      ctx.lineTo(midX, midY);
      ctx.lineTo(chest.px + Math.cos(ang) * len, chest.py + Math.sin(ang) * len);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * 渲染 Act VI：`0x05 // KINEMATIC_CONVERGENCE` (118.36s – 162.77s)
 */
export function renderAct6KinematicRecompile(ctx, state) {
  const { w, h, t, beat } = state;

  // V5.0 Act VI 高潮 (147.66s – 162.77s)：第一人称 360° LiDAR SLAM × 幻觉闪帧 × WDT_RST × 2× 加速重扫
  if (t >= 147.66) {
    renderLidarExecutionScene(ctx, state);
    return;
  }

  // 语域 B 超频 / 终拍瞬闪版画板（147.50s 之前）
  const plate = getAct56PlateWindow(t);
  if (plate && t >= 118.36) {
    drawInvertedImpactPlate(ctx, w, h, { alpha: 1.0, ...plate });
    return;
  }

  const purgeIntensity = smoothstep(118.36, 119.5, t) * (1 - smoothstep(132.4, 133.5, t));
  const gaitShowcaseReveal = smoothstep(132.8, 134.0, t) * (1 - smoothstep(147.2, 147.66, t));

  drawPurgeAndCrackingCage(ctx, w, h, t, beat, purgeIntensity);
  drawRlConvergenceShowcase(ctx, w, h, t, beat, gaitShowcaseReveal);

  // 147.50s – 147.66s：干净 0.16s 渐隐至纯黑 #020308，无缝移交 LiDAR 传感器暗室
  if (t >= 147.50) {
    const blackFade = smoothstep(147.50, 147.66, t);
    ctx.save();
    ctx.fillStyle = `rgba(2, 3, 8, ${blackFade.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
