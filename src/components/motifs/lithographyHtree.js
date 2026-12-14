/**
 * V5.0 Round 2 Scene 1 — ACT I (`00:00.00 – 00:29.74`): Stardust Embodied Awakening × Live FOC/CAN Control
 * 严格遵循 AGENTS.md V5.0 铁律与二轮导演审片全部 7 项强制标准：
 *   - 零火柴人、零 rig3d.js 铁管人、零蓝图板人形简笔画（4.00s 采用纯 FOC Clarke/Park d-q 矢量相量板！）
 *   - 24,000 粒子保色相宝石级真彩星尘 + 5 条连贯 3D 彩色流体星带散射变形（零灰白漂洗、零雪花噪点）
 *   - 真实星尘粒子径向冲击波位移（彻底移除一切廉价平面几何圆圈/椭圆）
 *   - stardust_sprint 左缘严格保持 >= 355px，与左侧 28..290px FOC 遥测轨留足 >= 65px 纯黑呼吸净空
 *   - 绝不镜像反转异色双瞳（左洋红 #FF3E9D / 右暖金 #FFC94A 始终保持经典规范）
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawStarGlyphWord } from '../kit/mocapStage.js';
import { drawFocControlBlueprintPlate, drawSimulationPhasePlate } from '../kit/printPlate.js';
import { renderStardustMorph, drawCrispCrossFlare } from '../kit/stardustMorph.js';
import { drawFocCanTelemetry } from '../kit/focTelemetry.js';

// Shot 1 轨道微星尘 (800 pts) 与 Shot 6–8 3D 视差风洞速度线 (120 条) — 零每帧分配
const ORBIT_SPARK_COUNT = 800;
const ORBIT_ANG = new Float32Array(ORBIT_SPARK_COUNT);
const ORBIT_RAD = new Float32Array(ORBIT_SPARK_COUNT);
const ORBIT_SPD = new Float32Array(ORBIT_SPARK_COUNT);
const ORBIT_Z = new Float32Array(ORBIT_SPARK_COUNT);
const ORBIT_COL = new Uint8Array(ORBIT_SPARK_COUNT);
const ORBIT_SZ = new Float32Array(ORBIT_SPARK_COUNT);
const ORBIT_PALETTE = ['#9E6BFF', '#5B84FF', '#4CE6FF', '#EEF4FF', '#FF4CA6', '#FFC94A'];

for (let i = 0; i < ORBIT_SPARK_COUNT; i++) {
  ORBIT_ANG[i] = hash1D(i, 1103) * TAU;
  ORBIT_RAD[i] = 48 + Math.pow(hash1D(i, 1109), 0.72) * 440;
  ORBIT_SPD[i] = (0.55 + hash1D(i, 1117) * 1.65) * (hash1D(i, 1123) > 0.18 ? 1 : -1);
  ORBIT_Z[i] = (hash1D(i, 1129) - 0.5) * 260;
  const r = hash1D(i, 1151);
  ORBIT_COL[i] = r < 0.34 ? 0 : r < 0.62 ? 1 : r < 0.82 ? 2 : r < 0.93 ? 3 : r < 0.965 ? 4 : 5;
  ORBIT_SZ[i] = 1.0 + hash1D(i, 1153) * 1.45;
}

const WIND_STREAK_COUNT = 110;
const WIND_X0 = new Float32Array(WIND_STREAK_COUNT);
const WIND_Y = new Float32Array(WIND_STREAK_COUNT);
const WIND_DEPTH = new Float32Array(WIND_STREAK_COUNT);
const WIND_LEN = new Float32Array(WIND_STREAK_COUNT);
const WIND_COL = new Uint8Array(WIND_STREAK_COUNT);
const WIND_PALETTE = ['#4CE6FF', '#9B74FF', '#5D86FF', '#FFC94A', '#FF4CA6'];

for (let i = 0; i < WIND_STREAK_COUNT; i++) {
  WIND_X0[i] = hash1D(i, 2203);
  WIND_Y[i] = hash1D(i, 2207);
  WIND_DEPTH[i] = 0.35 + hash1D(i, 2213) * 1.15;
  WIND_LEN[i] = 22 + hash1D(i, 2221) * 86;
  const c = hash1D(i, 2237);
  WIND_COL[i] = c < 0.34 ? 0 : c < 0.68 ? 1 : c < 0.84 ? 2 : c < 0.94 ? 3 : 4;
}

/**
 * 根据实测重鼓时间点生成真实星尘粒子径向行波参数（零几何圆圈，纯粒子物理波！）
 */
function buildParticleShockWaves(t, hitTimes, duration = 0.55, amp = 0.045) {
  const waves = [];
  for (let i = 0; i < hitTimes.length; i++) {
    const dt = t - hitTimes[i];
    if (dt >= 0 && dt <= duration) {
      const p = dt / duration;
      waves.push({
        r: 0.08 + easeOutCubic(p) * 1.18,
        width: 0.20,
        amp: amp * (1 - p),
        glow: (1 - p) * 0.9,
      });
    }
  }
  return waves.length ? waves : null;
}

/**
 * 纯黑深空底色（#04040A，Shot 9 末段平滑过渡至 Scene 2 示波器哑光磷光底 #060B0A）
 */
function drawVoidBackdrop(ctx, w, h, t) {
  if (t >= 28.0) {
    const p = smoothstep(28.0, 29.74, t);
    const r = Math.round(lerp(4, 6, p));
    const g = Math.round(lerp(4, 11, p));
    const b = Math.round(lerp(10, 10, p));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
  } else {
    ctx.fillStyle = '#04040A';
  }
  ctx.fillRect(0, 0, w, h);
}

/**
 * Shot 1 (0.00s – 1.23s): 纯黑冷启 -> 0.32s 青白供电母线闪击 -> 800 颗微尘 3D 环绕收束
 */
function renderShot1PowerIgnition(ctx, w, h, t) {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const fadeOut = 1 - smoothstep(1.16, 1.32, t);
  if (fadeOut <= 0.005) return;

  const busP = clamp((t - 0.16) / 0.62, 0, 1);
  const busFade = (1 - smoothstep(0.76, 1.22, t)) * fadeOut;
  const x0 = w * 0.12;
  const x1 = w * 0.88;
  const headX = lerp(x0, x1, easeOutCubic(busP));

  ctx.save();
  if (busFade > 0.01) {
    ctx.strokeStyle = rgba('#3A4E74', 0.22 * busFade);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x0, cy);
    ctx.lineTo(x1, cy);
    ctx.stroke();

    if (busP > 0.005) {
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(x0, cy, headX, cy);
      grad.addColorStop(0, rgba(PALETTE.starBlue, 0.08 * busFade));
      grad.addColorStop(0.68, rgba(PALETTE.phosphorCyan, 0.72 * busFade));
      grad.addColorStop(1, rgba('#FFFFFF', 0.98 * busFade));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(x0, cy);
      ctx.lineTo(headX, cy);
      ctx.stroke();

      stampGlow(ctx, headX, cy, 42, PALETTE.phosphorCyan, 0.42 * busFade, true);
      drawCrispCrossFlare(ctx, headX, cy, 24 + (1 - busP) * 14, '#A8F6FF', 0.95 * busFade);
    }
  }

  const spawnP = smoothstep(0.24, 0.68, t);
  if (spawnP > 0.01) {
    const tiltP = easeInOutCubic(smoothstep(0.76, 1.23, t));
    const coilIn = easeInOutCubic(smoothstep(0.78, 1.23, t));
    const pitch = lerp(0.18, 0.92, tiltP);
    const yaw = t * 0.55 + tiltP * 0.65;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const activeCount = Math.floor(ORBIT_SPARK_COUNT * spawnP);
    const swirlAccel = 1 + coilIn * 2.8;

    ctx.globalCompositeOperation = 'source-over';
    for (let c = 0; c < ORBIT_PALETTE.length; c++) {
      ctx.fillStyle = ORBIT_PALETTE[c];
      for (let i = 0; i < activeCount; i++) {
        if (ORBIT_COL[i] !== c) continue;
        const localBirth = clamp((spawnP - i / ORBIT_SPARK_COUNT) * 3.5, 0, 1);
        if (localBirth <= 0.02) continue;

        const r = ORBIT_RAD[i] * lerp(1.0, 0.24, coilIn) * (0.4 + 0.6 * easeOutCubic(localBirth));
        const ang = ORBIT_ANG[i] + t * ORBIT_SPD[i] * swirlAccel;
        let ox = Math.cos(ang) * r;
        let oy = Math.sin(ang) * r * 0.46;
        let oz = ORBIT_Z[i] * (1 - coilIn * 0.55);

        const flatMix = 1 - smoothstep(0.28, 0.78, t);
        oy *= 1 - flatMix * 0.75;

        const x1r = ox * cosY + oz * sinY;
        const z1r = -ox * sinY + oz * cosY;
        const y2r = oy * cosP - z1r * sinP;
        const z2r = oy * sinP + z1r * cosP;

        const persp = 960 / Math.max(220, 960 + z2r);
        const sx = cx + x1r * persp;
        const sy = cy + y2r * persp;
        const sz = ORBIT_SZ[i] * clamp(persp, 0.65, 1.45);

        ctx.globalAlpha = clamp((0.52 + 0.46 * localBirth) * fadeOut, 0, 0.96);
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }

    if (coilIn > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      stampGlow(ctx, cx, cy, 48 + coilIn * 44, PALETTE.auroraViolet, 0.28 * coilIn * fadeOut, true);
      drawCrispCrossFlare(ctx, cx, cy, 12 + coilIn * 36, '#DDF6FF', 0.85 * coilIn * fadeOut);
    }
  }

  const vbusNow = easeOutCubic(clamp((t - 0.16) / 0.65, 0, 1)) * 48.0;
  const labelAlpha = smoothstep(0.10, 0.30, t) * 0.42 * fadeOut;
  if (labelAlpha > 0.01) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.font = `500 11px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const pwrStatus = vbusNow >= 47.2 ? '// PWR_OK' : '// RAMPING';
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, labelAlpha);
    ctx.fillText(`VBUS: ${vbusNow.toFixed(1).padStart(4, ' ')}V  ${pwrStatus}`, 36, 46);
  }

  ctx.restore();
}

/**
 * Shot 2 极微弱 3D 约束立方体角落线 + 3.08s 菱形约束轮廓脉冲
 */
function drawContainmentCubeCornerLines(ctx, w, h, alpha, diamondPulse = 0) {
  if (alpha <= 0.008 && diamondPulse <= 0.008) return;
  const cx = w * 0.5;
  const cy = h * 0.52;

  ctx.save();
  if (alpha > 0.008) {
    const cornerX = cx + 68;
    const floorY = h * 0.77;
    ctx.strokeStyle = rgba('#7B94C4', clamp(alpha * 0.18, 0, 0.22));
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cornerX, h * 0.08);
    ctx.lineTo(cornerX, floorY);
    ctx.moveTo(cornerX, floorY);
    ctx.lineTo(w * 0.19, h * 0.835);
    ctx.moveTo(cornerX, floorY);
    ctx.lineTo(w * 0.81, h * 0.835);
    ctx.stroke();

    const bx0 = cx - 355;
    const bx1 = cx + 355;
    const by0 = cy - 385;
    const by1 = cy + 375;
    const arm = 22;
    ctx.strokeStyle = rgba(PALETTE.phosphorCyan, clamp(alpha * 0.24, 0, 0.28));
    ctx.lineWidth = 1.0;
    const corners = [
      [bx0, by0, 1, 1],
      [bx1, by0, -1, 1],
      [bx0, by1, 1, -1],
      [bx1, by1, -1, -1],
    ];
    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + dx * arm, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * arm);
      ctx.stroke();
    }
  }

  if (diamondPulse > 0.01) {
    const r = lerp(330, 410, 1 - diamondPulse);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(PALETTE.phosphorCyan, diamondPulse * 0.26);
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.08);
    ctx.lineTo(cx + r * 0.94, cy);
    ctx.lineTo(cx, cy + r * 1.08);
    ctx.lineTo(cx - r * 0.94, cy);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Shot 4 (7.23s–8.62s) 垂直发光数据幕扫描激光面
 */
function drawDataCurtainLine(ctx, cx, cy, scale, scanX, strength) {
  if (strength <= 0.01) return;
  const sx = cx + scanX * scale;
  const topY = cy - scale * 1.05;
  const botY = cy + scale * 1.05;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const veilW = 68;
  const grad = ctx.createLinearGradient(sx - veilW, 0, sx + 12, 0);
  grad.addColorStop(0, rgba(PALETTE.phosphorCyan, 0));
  grad.addColorStop(0.82, rgba(PALETTE.phosphorCyan, 0.12 * strength));
  grad.addColorStop(0.95, rgba('#E8FCFF', 0.40 * strength));
  grad.addColorStop(1, rgba(PALETTE.phosphorCyan, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(sx - veilW, topY, veilW + 12, botY - topY);

  const lineGrad = ctx.createLinearGradient(0, topY, 0, botY);
  lineGrad.addColorStop(0, rgba(PALETTE.phosphorCyan, 0));
  lineGrad.addColorStop(0.15, rgba(PALETTE.phosphorCyan, 0.72 * strength));
  lineGrad.addColorStop(0.5, rgba('#FFFFFF', 0.92 * strength));
  lineGrad.addColorStop(0.85, rgba(PALETTE.phosphorCyan, 0.72 * strength));
  lineGrad.addColorStop(1, rgba(PALETTE.phosphorCyan, 0));
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx, topY);
  ctx.lineTo(sx, botY);
  ctx.stroke();

  ctx.restore();
}

/**
 * Shot 5 (10.47s–14.2s) 椅脚下极微弱 3D 透视地面十字 + X / Z 坐标刻度（无圆环覆盖人物）
 */
function drawChairFloorReference(ctx, cx, floorY, alpha) {
  if (alpha <= 0.008) return;
  ctx.save();
  ctx.strokeStyle = rgba('#7A94C4', alpha * 0.24);
  ctx.lineWidth = 0.9;

  ctx.beginPath();
  ctx.moveTo(cx - 290, floorY);
  ctx.lineTo(cx + 290, floorY);
  ctx.moveTo(cx - 140, floorY + 64);
  ctx.lineTo(cx + 140, floorY - 64);
  ctx.stroke();

  // X 轴细刻度短线
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, alpha * 0.24);
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const tx = cx + k * 75;
    ctx.beginPath();
    ctx.moveTo(tx, floorY - 4);
    ctx.lineTo(tx, floorY + 4);
    ctx.stroke();
  }

  ctx.font = `500 10px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, alpha * 0.36);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('+X', cx + 298, floorY);
  ctx.fillText('+Z', cx + 146, floorY - 68);
  ctx.fillText('0.00m', cx + 12, floorY + 14);
  ctx.restore();
}

/**
 * Shot 6–8 3D 视差水平风洞速度尘线（严格限制在中央净空走廊内，避免干扰左右 FOC/CAN 轨）
 */
function drawWindTunnelStreaks(ctx, w, h, t, intensity, beat) {
  if (intensity <= 0.01) return;
  const speed = 1.55 + intensity * 1.45;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < WIND_STREAK_COUNT; i++) {
    const depth = WIND_DEPTH[i];
    const u = (WIND_X0[i] + t * speed * depth) % 1;
    const x = lerp(320, w - 310, u);
    const y = lerp(74, h - 92, WIND_Y[i]);
    const len = WIND_LEN[i] * depth * (0.6 + intensity * 0.55 + (beat.pulse || 0) * 0.3);
    const edgeFade = Math.sin(u * Math.PI);
    const a = clamp(edgeFade * intensity * (0.14 + 0.22 * depth), 0, 0.36);
    if (a <= 0.01) continue;

    const col = WIND_PALETTE[WIND_COL[i]];
    const grad = ctx.createLinearGradient(x - len, y, x, y);
    grad.addColorStop(0, rgba(col, 0));
    grad.addColorStop(1, rgba(col, a));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 0.7 + depth * 0.55;
    ctx.beginPath();
    ctx.moveTo(x - len, y);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Shot 9 (27.95s–29.74s) 翠绿示波电子束光学加强与 29.68s 中心炽绿磷光奇点（零廉价椭圆！）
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
 * 渲染 Act I / Scene 1 完整场景 (0.00s – 29.74s)
 */
export function renderAct1SiliconGenesis(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // === 语域 C 冲击板 1：4.00s (3.98s – 4.15s) 纯 FOC Clarke/Park d-q 矢量控制蓝图板（零火柴人！）===
  if (t >= 3.98 && t <= 4.15) {
    const a = smoothstep(3.98, 4.005, t) * (1 - smoothstep(4.11, 4.15, t));
    drawFocControlBlueprintPlate(ctx, w, h, {
      alpha: clamp(a * 1.18, 0, 1),
      title: 'OBJECT CREATI✦N',
      code: 'SPEC // FOC_12DOF_PARK_CLARKE // REV 05',
      subRight: 'VBUS 48.0V  ·  20.0kHz ISR  ·  G -9.81',
    });
    return;
  }

  // === 语域 C 冲击板 2：16.00s (15.98s – 16.15s) 阶跃响应与相平面 SIMULATI✦N 冲击板 ===
  if (t >= 15.98 && t <= 16.15) {
    const a = smoothstep(15.98, 16.005, t) * (1 - smoothstep(16.11, 16.15, t));
    drawSimulationPhasePlate(ctx, w, h, {
      alpha: clamp(a * 1.18, 0, 1),
      title: 'SIMULATI✦N',
      codeLeft: 'EPISODE // 0001',
      codeRight: 'FOC_IQ: 18.9A  ·  20.0kHz  ·  G -9.81',
    });
    return;
  }

  drawVoidBackdrop(ctx, w, h, t);

  const poseCurled = assets?.stardust_curled || null;
  const posePortrait = assets?.stardust_portrait || null;
  const poseChair = assets?.stardust_chair || null;
  const poseSprint = assets?.stardust_sprint || null;

  const cx = w * 0.5;
  const cy = h * 0.5;

  // === SHOT 1 (0.00s – 1.23s): 纯黑冷启 -> 电源母线闪击 -> 800 轨道微星尘 ===
  if (t < 1.23) {
    renderShot1PowerIgnition(ctx, w, h, t);
    return;
  }

  if (!poseCurled || !posePortrait || !poseChair || !poseSprint) {
    drawStarSpark(ctx, cx, cy, 48, PALETTE.phosphorCyan, 0.85, t * 0.4);
    return;
  }

  let assetA = poseCurled;
  let assetB = poseCurled;
  let morphT = 0;
  let centerX = cx;
  let centerY = h * 0.51;
  let scale = 420;
  let yaw = 0;
  let pitch = 0;
  let roll = 0;
  let scatter = 0;
  let morphSwirl = 1.0;
  let morphRate = 0.72;
  let formation = null;
  let vortexTwist = 2.6;
  let eyeLead = 0.14;
  let eyePersistence = 0.22;
  let trailGain = 1.0;
  let rimLift = 0;
  let emberLift = 0;
  let shockWaves = null;
  let scanSweep = null;
  let chairDissolve = 0;
  let windWake = 0;
  let shearRight = 0;
  let inhale = 0;
  let pinchAmount = 0;
  let beamColorMix = 0;
  let beamWaveAmp = 0;
  let horizCollapse = 0;
  let eyeGlowBoost = 1.0;
  let flareDensity = 1.0;
  let cloudAlpha = 1.0;
  let sizeScale = 1.0;

  const tele = {
    leftAlpha: 0.37,
    rightAlpha: 0.36,
    vbus: 48.0,
    iqRef: 0.38,
    iqMeas: 0.36,
    idRef: 0.0,
    idMeas: -0.01,
    vd: -0.14,
    vq: 1.9,
    errQ: 0.022,
    kp: 40.0,
    kd: 1.8,
    elecHz: 1.4,
    waveReveal: 0,
    stateLabel: 'HOLD_CLAMP',
    stateColor: PALETTE.phosphorCyan,
    scrollRate: 5.5,
    torqueScale: 0.25,
    injectProgress: -1,
    rlEpisode: -1,
    rlMeanR: 0,
    rlVel: 0,
    rlFalls: 0,
    redirectMode: false,
  };

  // --- SHOT 2 (1.23s – 3.98s): PROTECTION — 3D 流体星雾惯性聚拢成 Pose A (stardust_curled) ---
  if (t < 3.98) {
    assetA = poseCurled;
    assetB = poseCurled;
    const formDur = 1.14;
    const formP = clamp((t - 1.23) / formDur, 0, 1);
    formation = {
      progress: formP,
      rate: 1 / formDur,
      mode: 'bloom_in',
      strength: 0.96,
    };
    const converge = easeOutCubic(clamp((t - 1.23) / 1.05, 0, 1));
    scatter = 0;
    vortexTwist = 2.6;
    centerY = h * 0.52;
    scale = lerp(392, 420, converge) + Math.sin(t * 2.1) * 2.5;
    yaw = Math.sin(t * 0.55) * 0.045;
    cloudAlpha = smoothstep(1.22, 1.30, t);
    rimLift = smoothstep(3.55, 3.98, t);
    shockWaves = buildParticleShockWaves(t, [1.23, 3.08], 0.58, 0.042);
    trailGain = 1.15;

    const glint308 = Math.exp(-Math.pow((t - 3.08) / 0.22, 2));
    eyeGlowBoost = 0.90 + converge * 0.25 + glint308 * 0.52;

    const cubeA = smoothstep(1.38, 2.15, t) * (1 - smoothstep(3.65, 3.98, t));
    const diamondP = t >= 3.04 && t <= 3.56 ? Math.sin(clamp((t - 3.04) / 0.52, 0, 1) * Math.PI) : 0;
    drawContainmentCubeCornerLines(ctx, w, h, cubeA, diamondP);

    tele.leftAlpha = smoothstep(1.28, 1.75, t) * 0.37;
    tele.rightAlpha = smoothstep(1.95, 2.45, t) * 0.36;
    tele.iqRef = 0.38 + rimLift * 1.8;
    tele.iqMeas = tele.iqRef - 0.02;
    tele.vq = 1.65 + rimLift * 4.2;
    tele.elecHz = 1.2 + rimLift * 2.2;
    tele.waveReveal = smoothstep(3.1, 3.6, t);
    tele.stateLabel = t < 1.85 ? 'ESD_CLAMP' : 'HOLD_CLAMP';
    tele.torqueScale = 0.22 + rimLift * 0.4;
  }

  // --- SHOT 3 (4.15s – 7.23s): OBJECT CREATION — 3D Curl 惯性丝带 -> 5.4s 双瞳先锁 -> Pose B (stardust_portrait) ---
  else if (t < 7.23) {
    assetA = poseCurled;
    assetB = posePortrait;
    const morphDur = 2.10;
    morphT = clamp((t - 4.15) / morphDur, 0, 1);
    morphRate = 1 / morphDur;
    eyeLead = 0.26;
    eyePersistence = 0.24;
    morphSwirl = 1.18;
    vortexTwist = 2.8;

    const pulse447 = Math.exp(-Math.pow((t - 4.47) / 0.14, 2));
    const pulse493 = Math.exp(-Math.pow((t - 4.93) / 0.14, 2));
    const vortexEnv = smoothstep(4.14, 4.35, t) * (1 - smoothstep(5.15, 5.95, t));
    scatter = vortexEnv * (0.16 + (pulse447 + pulse493) * 0.20);
    shockWaves = buildParticleShockWaves(t, [4.47, 4.93, 5.85], 0.52, 0.04);
    trailGain = 1.12;

    centerY = lerp(h * 0.52, h * 0.51, easeInOutCubic(morphT));
    scale = lerp(420, 446, easeOutCubic(morphT)) + smoothstep(6.0, 7.23, t) * 14;
    yaw = lerp(-0.12, 0.03, easeInOutCubic(morphT)) + Math.sin(t * 0.8) * 0.03;
    eyeGlowBoost = 1.05 + smoothstep(5.25, 5.65, t) * 0.30;
    flareDensity = 1.05;

    const lockP = smoothstep(4.2, 6.1, t);
    tele.leftAlpha = 0.38;
    tele.rightAlpha = 0.37;
    tele.iqRef = lerp(6.4, 2.85, lockP) + (beat.pulse || 0) * 0.6;
    tele.iqMeas = tele.iqRef - lerp(0.45, 0.04, lockP);
    tele.vd = lerp(-1.15, -0.42, lockP);
    tele.vq = lerp(14.8, 8.6, lockP);
    tele.errQ = lerp(0.42, 0.02, lockP);
    tele.kp = lerp(24.0, 48.0, lockP);
    tele.kd = lerp(1.2, 2.0, lockP);
    tele.elecHz = lerp(4.2, 2.2, lockP);
    tele.waveReveal = 1.0;
    tele.stateLabel = lockP < 0.75 ? 'SERVO_ARMED' : 'CLOSED_LOOP';
    tele.stateColor = lockP < 0.75 ? PALETTE.eyeGold : PALETTE.ledGreen;
    tele.scrollRate = lerp(12.5, 6.8, lockP);
    tele.torqueScale = lerp(1.1, 0.55, lockP);
  }

  // --- SHOT 4 (7.23s – 10.47s): INITIALIZATION — 数据幕扫描 -> 彩色轨道剥离 -> 10.00s/10.47s 内爆锁定 ---
  else if (t < 10.47) {
    assetA = posePortrait;
    assetB = poseChair;

    if (t < 8.62) {
      morphT = 0;
      const scanP = clamp((t - 7.23) / 1.38, 0, 1);
      const curScanX = lerp(-0.82, 0.96, easeInOutCubic(scanP));
      const scanStr = Math.sin(scanP * Math.PI) * 1.05;
      scanSweep = { x: curScanX, strength: scanStr, width: 0.28, velX: 1.35 };
      scale = 456 + Math.sin(scanP * Math.PI) * 8;
      yaw = lerp(0.03, -0.06, scanP);
      eyeGlowBoost = 1.15;
      shockWaves = buildParticleShockWaves(t, [7.23], 0.55, 0.038);

      drawDataCurtainLine(ctx, cx, h * 0.51, scale, curScanX, scanStr);
    } else {
      const morphDur = 1.80;
      const peelP = clamp((t - 8.62) / morphDur, 0, 1);
      morphT = peelP;
      morphRate = 1 / morphDur;
      eyeLead = 0.14;
      eyePersistence = 0.24;
      morphSwirl = 1.12;
      vortexTwist = 2.7;

      const hit862 = Math.exp(-Math.pow((t - 8.62) / 0.16, 2));
      const hit908 = Math.exp(-Math.pow((t - 9.08) / 0.16, 2));
      const implodePeak = Math.exp(-Math.pow((t - 10.08) / 0.18, 2));
      scatter = (hit862 * 0.16 + hit908 * 0.22) * (1 - smoothstep(9.5, 10.25, t));
      shockWaves = buildParticleShockWaves(t, [8.62, 9.08, 10.00], 0.58, 0.052);
      trailGain = 1.12;

      scale = lerp(456, 424, easeInOutCubic(peelP)) + implodePeak * 16;
      yaw = lerp(-0.06, 0.15, Math.sin(peelP * Math.PI)) * (1 - smoothstep(9.85, 10.45, t));
      eyeGlowBoost = 1.12 + smoothstep(9.78, 10.12, t) * 0.58;
      flareDensity = 1.1;
    }

    const inInject = t >= 7.65 && t <= 9.75;
    const injectP = inInject ? clamp((t - 7.70) / 1.85, 0, 1) : -1;
    const boostRail = smoothstep(7.65, 7.9, t) * (1 - smoothstep(9.45, 9.78, t));

    tele.leftAlpha = lerp(0.38, 0.41, boostRail);
    tele.rightAlpha = lerp(0.38, 0.42, boostRail);
    tele.iqRef = lerp(2.85, 4.45, smoothstep(7.23, 10.0, t)) + (beat.pulse || 0) * 0.9;
    tele.iqMeas = tele.iqRef - 0.05;
    tele.vd = -0.62;
    tele.vq = lerp(8.6, 12.4, smoothstep(7.23, 10.0, t));
    tele.errQ = lerp(0.025, 0.011, smoothstep(8.0, 10.0, t));
    tele.kp = 52.0;
    tele.kd = 2.1;
    tele.elecHz = 2.8;
    tele.waveReveal = 1.0;
    tele.stateLabel = t < 9.6 ? 'INIT_SYNC' : 'PLL_LOCKED';
    tele.stateColor = t < 9.6 ? PALETTE.phosphorCyan : PALETTE.eyeGold;
    tele.scrollRate = inInject ? 11.5 : 8.0;
    tele.torqueScale = 0.72;
    tele.injectProgress = injectP;
  }

  // --- SHOT 5 (10.47s – 15.08s): SIMULATION — Pose C (stardust_chair) 推进 + 13.70s 呼吸跌落椅先浮散 ---
  else if (t < 15.08) {
    assetA = poseChair;
    assetB = poseChair;
    morphT = 0;
    scatter = 0;

    const dolly = smoothstep(10.5, 13.7, t);
    const breathDip = smoothstep(13.70, 15.05, t);
    chairDissolve = breathDip * 0.94;
    emberLift = 0.35 + breathDip * 0.3;

    scale = lerp(428, 464, dolly) + breathDip * 12;
    centerY = h * 0.515 - breathDip * 24;
    yaw = lerp(-0.04, 0.055, dolly) + Math.sin(t * 1.1) * 0.02;

    const glint123 = Math.exp(-Math.pow((t - 12.30) / 0.16, 2));
    const glint128 = Math.exp(-Math.pow((t - 12.77) / 0.16, 2));
    const glint132 = Math.exp(-Math.pow((t - 13.23) / 0.18, 2));
    eyeGlowBoost = 1.08 + (glint123 + glint128) * 0.22 + glint132 * 0.42;
    flareDensity = 1.05 + glint132 * 0.25;
    shockWaves = buildParticleShockWaves(t, [12.30, 12.77, 13.23], 0.52, 0.036);

    const floorA = smoothstep(10.55, 11.15, t) * (1 - smoothstep(13.75, 14.55, t));
    drawChairFloorReference(ctx, cx, h * 0.895, floorA);

    const railLevel = lerp(0.37, 0.20, breathDip);
    tele.leftAlpha = railLevel;
    tele.rightAlpha = railLevel;
    tele.iqRef = lerp(4.1, 2.2, breathDip) + (beat.pulse || 0) * 0.8;
    tele.iqMeas = tele.iqRef - 0.03;
    tele.vd = -0.48;
    tele.vq = lerp(11.4, 6.2, breathDip);
    tele.errQ = 0.012;
    tele.kp = 55.0;
    tele.kd = 2.2;
    tele.elecHz = lerp(2.4, 1.1, breathDip);
    tele.waveReveal = 1.0;
    tele.stateLabel = breathDip > 0.3 ? 'FLOAT_HOLD' : 'BAL_CTRL';
    tele.stateColor = breathDip > 0.3 ? PALETTE.auroraViolet : PALETTE.phosphorCyan;
    tele.scrollRate = lerp(7.2, 3.2, breathDip);
    tele.torqueScale = lerp(0.65, 0.3, breathDip);
  }

  // --- SHOT 6 (15.08s – 15.98s): 双军鼓空气动力右向撕裂 + 15.75s 极限向心吸气蓄力 ---
  else if (t < 15.98) {
    assetA = poseChair;
    assetB = poseSprint;
    const prepP = clamp((t - 15.08) / 0.90, 0, 1);
    morphT = prepP * 0.48;
    morphRate = 0.48 / 0.90;

    const slam1 = Math.exp(-Math.pow((t - 15.13) / 0.15, 2));
    const slam2 = Math.exp(-Math.pow((t - 15.56) / 0.16, 2));
    shearRight = 0.28 + slam1 * 0.58 + slam2 * 0.82;
    inhale = smoothstep(15.75, 15.97, t) * 0.85;
    chairDissolve = 0.95;
    scale = lerp(472, 540, prepP);
    centerX = lerp(cx, w * 0.528, prepP);
    eyeGlowBoost = 1.2 + slam2 * 0.4;
    shockWaves = buildParticleShockWaves(t, [15.08, 15.53], 0.42, 0.052);

    drawWindTunnelStreaks(ctx, w, h, t, 0.45 + slam1 * 0.35 + slam2 * 0.50, beat);

    tele.leftAlpha = lerp(0.26, 0.40, prepP);
    tele.rightAlpha = lerp(0.26, 0.40, prepP);
    tele.iqRef = lerp(5.4, 19.8, easeOutCubic(prepP));
    tele.iqMeas = tele.iqRef - 0.32;
    tele.vd = -2.35;
    tele.vq = lerp(14.0, 33.4, prepP);
    tele.errQ = 0.048;
    tele.kp = 72.0;
    tele.kd = 2.6;
    tele.elecHz = lerp(4.0, 11.5, prepP);
    tele.waveReveal = 1.0;
    tele.stateLabel = 'SURGE_ARM';
    tele.stateColor = PALETTE.eyeGold;
    tele.scrollRate = 18.0;
    tele.torqueScale = 1.85;
  }

  // --- SHOT 7 (16.15s – 21.08s): 摇滚落点爆发 -> Pose D (stardust_sprint) 全速风洞尾流奔跑 ---
  else if (t < 21.08) {
    assetA = poseSprint;
    assetB = poseSprint;
    morphT = 0;

    const snapDur = 0.72;
    formation = {
      progress: clamp((t - 16.15) / snapDur, 0, 1),
      rate: 1 / snapDur,
      mode: 'wind_snap',
      strength: 0.82,
    };
    scatter = 0;
    windWake = 0.95 + (beat.bass || 0) * 0.22;
    trailGain = 1.08;

    // 精确安全净空：centerX = 1018px (w*0.530), scale <= 582 -> 最左侧脸缘 >= 375px（距左 FOC 轨 290px 留白 >= 85px！）
    const strideBob = Math.sin(t * (130 / 60) * Math.PI) * 7.5;
    const driftZoom = smoothstep(16.2, 21.0, t);
    scale = lerp(554, 578, driftZoom) + (beat.pulse || 0) * 8;
    centerX = w * 0.530 + Math.sin(t * 1.4) * 7;
    centerY = h * 0.51 + strideBob;
    yaw = -0.04 + Math.sin(t * 0.9) * 0.025;
    eyeGlowBoost = 1.05 + (beat.pulse || 0) * 0.18;
    flareDensity = 1.05;
    shockWaves = buildParticleShockWaves(t, [16.47, 17.38, 17.85, 19.23, 19.70], 0.52, 0.042);

    drawWindTunnelStreaks(ctx, w, h, t, 0.92, beat);

    const p7 = clamp((t - 16.15) / (21.08 - 16.15), 0, 1);
    tele.leftAlpha = 0.37;
    tele.rightAlpha = 0.36;
    tele.iqRef = 17.8 + Math.sin(t * 8.6) * 1.4 + (beat.pulse || 0) * 1.1;
    tele.iqMeas = tele.iqRef - 0.16;
    tele.vd = -2.14;
    tele.vq = 31.8 + Math.sin(t * 4.3) * 1.6;
    tele.errQ = lerp(0.036, 0.019, p7);
    tele.kp = 68.0;
    tele.kd = 2.45;
    tele.elecHz = 8.4;
    tele.waveReveal = 1.0;
    tele.stateLabel = 'TORQUE_RUN';
    tele.stateColor = PALETTE.eyeGold;
    tele.scrollRate = 16.5;
    tele.torqueScale = 1.65;
    tele.rlEpisode = lerp(1, 128, p7);
    tele.rlMeanR = lerp(-18.4, 22.8, p7);
    tele.rlVel = lerp(2.15, 3.42, p7);
    tele.rlFalls = Math.max(0, Math.round(lerp(4, 1, p7)));
  }

  // --- SHOT 8 (21.08s – 27.07s): 节拍锁死多姿态快切蒙太奇（绝不镜像反转异色瞳！全程安全舞台净空！）---
  else if (t < 27.07) {
    const p8 = clamp((t - 21.08) / (27.07 - 21.08), 0, 1);

    if (t < 22.45) {
      // 21.08s 强鼓：Sprint 惯性丝带甩入 -> 锁死英雄特写 Pose B (stardust_portrait)!
      assetA = poseSprint;
      assetB = posePortrait;
      const dur = 1.04;
      const m = clamp((t - 21.08) / dur, 0, 1);
      morphT = m;
      morphRate = 1 / dur;
      eyeLead = 0.18;
      morphSwirl = 1.02;
      vortexTwist = 2.6;
      scatter = Math.exp(-Math.pow((t - 21.38) / 0.22, 2)) * 0.16;
      shockWaves = buildParticleShockWaves(t, [21.08, 21.98], 0.50, 0.044);
      trailGain = 1.10;

      const mEase = easeInOutCubic(m);
      scale = lerp(572, 524, mEase) + smoothstep(21.92, 22.42, t) * 20;
      centerX = lerp(w * 0.530, cx, mEase);
      centerY = lerp(h * 0.51, h * 0.545, mEase);
      yaw = lerp(-0.04, 0.14, mEase);
      eyeGlowBoost = 1.12 + smoothstep(21.75, 22.05, t) * 0.42;
      flareDensity = 1.1;
    } else if (t < 24.30) {
      // 22.45s 强鼓：Portrait 惯性丝带 -> 戏剧性高仰角近景 Pose C (stardust_chair，保持经典左洋红/右暖金！)
      assetA = posePortrait;
      assetB = poseChair;
      const dur = 1.06;
      const m = clamp((t - 22.45) / dur, 0, 1);
      morphT = m;
      morphRate = 1 / dur;
      eyeLead = 0.16;
      morphSwirl = 1.06;
      vortexTwist = -2.7;
      scatter = Math.exp(-Math.pow((t - 22.86) / 0.22, 2)) * 0.18;
      shockWaves = buildParticleShockWaves(t, [22.45, 23.38], 0.52, 0.044);
      trailGain = 1.10;

      const mEase = easeInOutCubic(m);
      scale = lerp(532, 526, mEase) + smoothstep(23.35, 24.25, t) * 20;
      centerX = cx - 22;
      centerY = lerp(h * 0.545, h * 0.57, mEase);
      yaw = lerp(0.12, 0.17, mEase);
      pitch = lerp(0, -0.075, mEase);
      emberLift = smoothstep(23.1, 23.5, t) * 0.72;
      eyeGlowBoost = 1.2 + smoothstep(23.25, 23.55, t) * 0.34;
      flareDensity = 1.1;
    } else {
      // 24.30s 强鼓：Chair 惯性切回高能推进 Pose D (stardust_sprint)，严格保障左侧脸部距 FOC 轨 >= 65px 净空！
      assetA = poseChair;
      assetB = poseSprint;
      const dur = 1.02;
      const m = clamp((t - 24.30) / dur, 0, 1);
      morphT = m;
      morphRate = 1 / dur;
      eyeLead = 0.16;
      morphSwirl = 1.04;
      vortexTwist = 2.7;
      scatter = Math.exp(-Math.pow((t - 24.72) / 0.20, 2)) * 0.16;
      shockWaves = buildParticleShockWaves(t, [24.30, 25.25, 25.70, 26.62], 0.52, 0.046);
      trailGain = 1.10;

      const mEase = easeInOutCubic(m);
      const pushIn = smoothstep(25.15, 27.05, t);
      const strideBob = Math.sin(t * (130 / 60) * Math.PI) * 8.0 * smoothstep(24.9, 25.3, t);
      scale = lerp(526, 582, mEase) + pushIn * 16 + (beat.pulse || 0) * 8;
      centerX = lerp(cx - 22, w * 0.532, mEase);
      centerY = lerp(h * 0.57, h * 0.51, mEase) + strideBob;
      yaw = lerp(0.15, -0.045, mEase);
      pitch = lerp(-0.07, 0, mEase);
      windWake = smoothstep(24.85, 25.35, t) * 1.08;
      eyeGlowBoost = 1.08 + (beat.pulse || 0) * 0.20;
      flareDensity = 1.15;

      drawWindTunnelStreaks(ctx, w, h, t, smoothstep(24.7, 25.25, t) * 1.05, beat);
    }

    const railDim = smoothstep(24.5, 25.6, t);
    tele.leftAlpha = lerp(0.36, 0.33, railDim);
    tele.rightAlpha = lerp(0.36, 0.33, railDim);
    tele.iqRef = 16.5 + Math.sin(t * 9.2) * 2.4 + (beat.pulse || 0) * 1.5;
    tele.iqMeas = tele.iqRef - 0.14;
    tele.vd = -2.28;
    tele.vq = 32.6;
    tele.errQ = lerp(0.019, 0.008, p8);
    tele.kp = 72.0;
    tele.kd = 2.55;
    tele.elecHz = 9.2;
    tele.waveReveal = 1.0;
    tele.stateLabel = 'POLICY_CONV';
    tele.stateColor = PALETTE.ledGreen;
    tele.scrollRate = 18.5;
    tele.torqueScale = 1.75;
    tele.rlEpisode = lerp(128, 1024, p8);
    tele.rlMeanR = lerp(22.8, 68.4, p8);
    tele.rlVel = lerp(3.42, 3.86, p8);
    tele.rlFalls = 0;
  }

  // --- SHOT 9 (27.07s – 29.74s): 信号磁箍坍缩 -> 28.00s 重击化翠绿示波电子束 -> 29.68s 中心单点交接 Scene 2 ---
  else {
    assetA = poseSprint;
    assetB = poseSprint;
    morphT = 0;

    const prePinch = smoothstep(27.07, 28.00, t);
    const postCrash = smoothstep(27.96, 28.10, t);
    pinchAmount = clamp(prePinch * 0.84 + postCrash * 0.16, 0, 1);
    beamColorMix = smoothstep(27.82, 28.08, t);
    beamWaveAmp = lerp(48 + (beat.rms || 0.6) * 38, 12, smoothstep(28.0, 29.4, t));
    horizCollapse = smoothstep(29.36, 29.72, t);

    scatter = (1 - postCrash) * prePinch * 0.24;
    scale = lerp(598, 660, prePinch);
    centerX = lerp(w * 0.532, cx, prePinch);
    centerY = cy;
    windWake = (1 - prePinch) * 0.55;
    eyeGlowBoost = 1 - beamColorMix * 0.9;
    flareDensity = lerp(1.0, 0.25, horizCollapse);
    sizeScale = lerp(1.0, 0.85, postCrash);

    const teleFadeOut = 1 - smoothstep(28.55, 29.25, t);
    tele.leftAlpha = 0.34 * teleFadeOut;
    tele.rightAlpha = 0.34 * teleFadeOut;
    tele.iqRef = lerp(14.0, 0.0, smoothstep(27.1, 28.6, t));
    tele.iqMeas = tele.iqRef;
    tele.vd = 0;
    tele.vq = lerp(24.0, 0.0, smoothstep(27.1, 28.6, t));
    tele.errQ = 0.004;
    tele.elecHz = lerp(8.0, 1.0, smoothstep(27.1, 28.6, t));
    tele.waveReveal = teleFadeOut;
    tele.stateLabel = 'XY_REDIRECT';
    tele.stateColor = PALETTE.ledGreen;
    tele.scrollRate = 6.0;
    tele.torqueScale = 0.2;
    tele.rlEpisode = 1024;
    tele.rlMeanR = 68.4;
    tele.rlVel = 3.86;
    tele.rlFalls = 0;
    tele.redirectMode = true;
  }

  // === 3. 渲染 24,000 粒子主视觉 ===
  const morphResult = renderStardustMorph(ctx, assetA, assetB, morphT, {
    t,
    beat,
    centerX,
    centerY,
    scale,
    alpha: cloudAlpha,
    yaw,
    pitch,
    roll,
    mirrorX: false,
    scatter,
    morphSwirl,
    morphRate,
    formation,
    vortexTwist,
    eyeLead,
    eyePersistence,
    trailGain,
    rimLift,
    emberLift,
    shockWaves,
    scanSweep,
    chairDissolve,
    windWake,
    shearRight,
    inhale,
    pinchAmount,
    beamColorMix,
    beamWaveAmp,
    horizCollapse,
    eyeGlowBoost,
    flareDensity,
    sizeScale,
  });

  // Shot 2 (3.08s) 眼角泪珠微星芒 & Shot 4 (10.00s) 异色双瞳交叉衍射强束
  if (morphResult && morphResult.leftEye && morphResult.rightEye) {
    if (t >= 2.85 && t <= 3.55) {
      const tearGlint = Math.exp(-Math.pow((t - 3.08) / 0.24, 2));
      if (tearGlint > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawCrispCrossFlare(ctx, morphResult.leftEye.x - 4, morphResult.leftEye.y + 24, 13 * tearGlint, '#8AF0FF', 0.85 * tearGlint);
        drawCrispCrossFlare(ctx, morphResult.rightEye.x + 6, morphResult.rightEye.y + 26, 14 * tearGlint, '#FFE28A', 0.88 * tearGlint);
        ctx.restore();
      }
    } else if (t >= 9.85 && t <= 10.45) {
      const xFlare = Math.exp(-Math.pow((t - 10.08) / 0.22, 2));
      if (xFlare > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawCrispCrossFlare(ctx, morphResult.leftEye.x, morphResult.leftEye.y, 34 * xFlare, PALETTE.eyeMagenta, 0.90 * xFlare);
        drawCrispCrossFlare(ctx, morphResult.rightEye.x, morphResult.rightEye.y, 34 * xFlare, PALETTE.eyeGold, 0.90 * xFlare);
        ctx.restore();
      }
    }
  }

  if (t >= 27.9) {
    drawOscilloscopeBeamOverlay(ctx, w, h, t, beat, beamColorMix, horizCollapse);
  }

  // === 4. 克制隐喻四角星水印 (顶部安全留白 y = 94px) ===
  const protA = smoothstep(2.05, 2.45, t) * (1 - smoothstep(3.45, 3.85, t));
  if (protA > 0.01) {
    drawStarGlyphWord(ctx, 'PROTECTI✦N', cx, 94, {
      fontSize: 32,
      alpha: protA * 0.46,
      starColor: PALETTE.phosphorCyan,
      starPulse: beat.pulse,
      letterSpacing: 8,
    });
  }

  const objA = smoothstep(5.85, 6.25, t) * (1 - smoothstep(6.85, 7.18, t));
  if (objA > 0.01) {
    drawStarGlyphWord(ctx, 'OBJECT CREATI✦N', cx, 94, {
      fontSize: 30,
      alpha: objA * 0.44,
      starColor: PALETTE.warmDawnGold,
      starPulse: beat.pulse,
      letterSpacing: 7,
    });
  }

  const initA = smoothstep(9.88, 10.08, t) * (1 - smoothstep(10.62, 10.95, t));
  if (initA > 0.01) {
    drawStarGlyphWord(ctx, 'INITIALIZATI✦N', cx, 94, {
      fontSize: 32,
      alpha: initA * 0.56,
      starColor: PALETTE.warmDawnGold,
      starPulse: beat.pulse,
      letterSpacing: 7,
    });
  }

  const simA = smoothstep(12.2, 12.65, t) * (1 - smoothstep(13.55, 13.95, t));
  if (simA > 0.01) {
    drawStarGlyphWord(ctx, 'SIMULATI✦N', cx, 94, {
      fontSize: 32,
      alpha: simA * 0.46,
      starColor: PALETTE.warmDawnGold,
      starPulse: beat.pulse,
      letterSpacing: 8,
    });
  }

  // === 5. 静默外围 FOC / CAN-FD 具身控制遥测轨 ===
  drawFocCanTelemetry(ctx, w, h, t, beat, tele);
}
