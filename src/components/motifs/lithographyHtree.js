/**
 * V6.0 Scene 1 — ACT I (`00:00.00 – 00:29.74`): 一镜到底 3D 星尘长廊 × 具身觉醒序曲 (Plan 1)
 * 全程采用统一双丸子头猫娘人设（视频光流暗芯点阵 + 暗芯星尘点云 + 终点 stardust_chair.webp）：
 *   - 阶段 1 (`00:00–07.25s`): 黑暗中一只脚迈入低机位镜头 -> 静止机位看她走入深空显露全身 -> 回眸微笑 -> 镜头加速前推越过她！
 *   - 阶段 2 (`07.25–11.40s`): 背后离散粒子云超车越过镜头 -> 在屏幕左侧凝聚成「向左上角看并伸手指星」动作 (scene1_point_cloud)
 *   - 阶段 3 (`11.40–15.98s`): 镜头继续向前 -> 粒子流横穿走廊于屏幕右侧凝聚成「蹲下轻拾地面落星」动态点阵 (scene1_squat_motion)
 *   - 阶段 4 (`16.00–29.74s`): 16.00s 摇滚炸点触发 3D 星尘隧道极速冲刺 -> 终点刹车惯性凝聚成 stardust_chair.webp（零反复碎裂！）-> 29.68s 坍缩为翠绿光点无缝衔接 Scene 2 示波器
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, lerp, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawStarGlyphWord } from '../kit/mocapStage.js';
import { drawSimulationPhasePlate } from '../kit/printPlate.js';
import { renderStardustMorph, drawCrispCrossFlare } from '../kit/stardustMorph.js';
import {
  buildCorridorCamera,
  projectWorldPoint,
  renderCorridorEnvironment,
  renderMotionCloud3D,
  renderStaticCloud3D,
} from '../kit/stardustCorridor.js';
import { drawFocCanTelemetry } from '../kit/focTelemetry.js';

const TMP_WORLD_PROJ = new Float32Array(3);

/**
 * 连续一镜到底 3D 走廊摄像机轨迹（纯函数 f(t)，覆盖 0.00s – 29.74s 全程零跳变！）
 */
function evalCorridorCamera(t) {
  let x = 0;
  let y = 0.08;
  let z = 0;
  let yaw = 0;
  let pitch = 0;

  if (t < 5.75) {
    // 阶段 1 前半：摄像机静止原地 (z = 0)，开场低机位聚焦踏入的一只脚，随她走远平滑抬升至全身视平线
    const liftP = easeInOutCubic(smoothstep(0.85, 3.15, t));
    x = 0;
    y = lerp(0.82, 0.08, liftP);
    z = 0;
    pitch = lerp(-0.045, 0.0, liftP);
    yaw = Math.sin(t * 0.45) * 0.008;
  } else if (t < 7.55) {
    // 阶段 1 末：回眸微笑结束后，摄像机加速向前推进越过她 (z: 0 -> 5.20)，微微左偏擦肩而过！
    const passP = easeInOutCubic(clamp((t - 5.75) / 1.80, 0, 1));
    x = lerp(0, -0.16, Math.sin(passP * Math.PI * 0.65));
    y = lerp(0.08, 0.06, passP);
    z = lerp(0, 5.20, passP);
    yaw = Math.sin(passP * Math.PI) * 0.035;
    pitch = 0;
  } else if (t < 10.60) {
    // 阶段 2：摄像机平稳滑行，左侧呈现「向左上角指星」人像 (worldZ = 8.65)
    const p2 = clamp((t - 7.55) / 3.05, 0, 1);
    x = lerp(-0.16, -0.04, easeInOutCubic(p2));
    y = 0.06 + Math.sin(p2 * Math.PI) * -0.02;
    z = lerp(5.20, 6.18, easeOutCubic(p2));
    yaw = lerp(0.015, -0.015, p2);
    pitch = -0.01;
  } else if (t < 12.15) {
    // 阶段 2 -> 3：越过左侧人像，镜头继续加速前推并平滑摆向右侧走廊！
    const p23 = easeInOutCubic(clamp((t - 10.60) / 1.55, 0, 1));
    x = lerp(-0.04, 0.12, p23);
    y = lerp(0.06, 0.14, p23);
    z = lerp(6.18, 9.95, p23);
    yaw = lerp(-0.015, 0.022, p23);
    pitch = lerp(-0.01, 0.02, p23);
  } else if (t < 15.98) {
    // 阶段 3：右侧呈现「蹲下轻拾落星」，镜头随她蹲下优雅压低机位并缓推近景！
    const p3 = clamp((t - 12.15) / 3.83, 0, 1);
    const squatCam = easeInOutCubic(smoothstep(12.85, 14.90, t));
    x = lerp(0.12, 0.04, p3);
    y = lerp(0.14, 0.34, squatCam);
    z = lerp(9.95, 10.72, easeOutCubic(p3));
    yaw = lerp(0.022, -0.008, p3);
    pitch = lerp(0.02, 0.045, squatCam);
  } else {
    // 阶段 4 (16.00s 摇滚爆发)：高速星尘隧道冲刺 -> 18.2s 终点急刹稳停，迎接 stardust_chair.webp！
    const rushP = easeOutCubic(clamp((t - 16.00) / 2.25, 0, 1));
    const drift = clamp((t - 18.25) / 8.8, 0, 1);
    x = Math.sin(drift * Math.PI * 1.2) * 0.24;
    y = lerp(0.22, 0.06, rushP);
    z = lerp(12.2, 20.4, rushP) + drift * 1.15;
    yaw = lerp(0, Math.sin(drift * Math.PI) * 0.05, rushP);
    pitch = 0;
  }

  return buildCorridorCamera(x, y, z, yaw, pitch, 1040);
}

/**
 * 根据实测重鼓时间点生成真实星尘粒子径向行波参数（纯粒子物理波）
 */
function buildParticleShockWaves(t, hitTimes, duration = 0.56, amp = 0.044) {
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
 * 纯黑深空底色（#04040A，末段 28.0s–29.74s 平滑过渡至 Scene 2 示波器哑光磷光底 #060B0A）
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
 * 开场冷启底栏供电母线微闪（0.00s – 1.40s，极克制，绝不抢迈步入镜主角戏）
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
 * 阶段 2：左上角指尖指向的星辰四角星 (✦) 与极淡天球坐标环
 */
function drawPointedCelestialStar(ctx, fingerScreen, t, beat, alpha) {
  if (!fingerScreen || alpha <= 0.01) return;
  // 星辰浮现在指尖左上方约 85px 的深空净空处
  const sx = clamp(fingerScreen.x - 76, 330, 820);
  const sy = clamp(fingerScreen.y - 68, 125, 420);
  const pulse = beat.pulse || 0;
  const peak10 = Math.exp(-Math.pow((t - 10.00) / 0.24, 2));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 柔和星辉晕 + 精致纤细 4 芒钻石星芒
  const rMain = 22 + pulse * 10 + peak10 * 24;
  stampGlow(ctx, sx, sy, rMain * 2.2, PALETTE.phosphorCyan, 0.26 * alpha * (1 + peak10 * 0.7), true);
  stampGlow(ctx, sx, sy, rMain * 0.9, '#FFE6A0', 0.36 * alpha * (1 + peak10 * 0.6), false);
  drawCrispCrossFlare(ctx, sx, sy, rMain, '#C8F6FF', 0.92 * alpha);
  drawCrispCrossFlare(ctx, sx + 28, sy - 18, 7 + pulse * 3, '#FFE082', 0.58 * alpha);
  drawCrispCrossFlare(ctx, sx - 24, sy + 22, 6 + pulse * 2.5, '#D4B2FF', 0.52 * alpha);

  // 极细天球虚线圆环呼应指向动作
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.22 * alpha);
  ctx.lineWidth = 0.85;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, 34 + peak10 * 14, t * 0.4, t * 0.4 + TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

/**
 * 阶段 3：黑暗地面上的微光落星碎片（她蹲下轻拾的对象，15.1s 触碰瞬间绽放冲击波！）
 */
function drawFallenFloorStar(ctx, w, h, cam, t, beat, alpha) {
  if (alpha <= 0.01) return;
  const touchP = smoothstep(14.65, 15.35, t);
  const liftY = lerp(0.95, 0.76, touchP);
  const wx = 0.34;
  const wz = 12.92;
  if (!projectWorldPoint(TMP_WORLD_PROJ, wx, liftY, wz, cam, w, h)) return;
  const sx = TMP_WORLD_PROJ[0];
  const sy = TMP_WORLD_PROJ[1];
  const pulse = beat.pulse || 0;
  const snare151 = Math.exp(-Math.pow((t - 15.12) / 0.20, 2));
  const snare155 = Math.exp(-Math.pow((t - 15.56) / 0.20, 2));
  const burst = snare151 * 0.8 + snare155 * 1.1;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = 14 + pulse * 6 + touchP * 10 + burst * 22;
  stampGlow(ctx, sx, sy, r * 2.4, PALETTE.eyeGold, (0.30 + burst * 0.35) * alpha, true);
  stampGlow(ctx, sx, sy, r * 0.9, '#FFF4D4', (0.55 + burst * 0.35) * alpha, false);
  drawCrispCrossFlare(ctx, sx, sy, r, '#FFE28A', clamp((0.88 + burst * 0.2) * alpha, 0, 1));
  drawCrispCrossFlare(ctx, sx - 16, sy - 10, 5.5 + touchP * 3, '#98EEFF', 0.55 * alpha);
  ctx.restore();
}

/**
 * 阶段 4 末段 (27.95s–29.74s) 翠绿示波电子束光学加强与 29.68s 中心炽绿磷光奇点（无缝衔接 Scene 2）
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
 * 渲染 Act I / Scene 1 完整场景 (0.00s – 29.74s) — V6.0 一镜到底 3D 星尘长廊
 */
export function renderAct1SiliconGenesis(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // === 语域 C 冲击板：16.00s (15.98s – 16.15s) 摇滚大落点 SIMULATI✦N 蓝图闪切 ===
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

  const walkMotion = assets?.scene1_walk_motion || null;
  const squatMotion = assets?.scene1_squat_motion || null;
  const pointCloud = assets?.scene1_point_cloud || null;
  const poseChair = assets?.stardust_chair || null;

  const cx = w * 0.5;
  const cy = h * 0.5;

  if (!poseChair) {
    drawStarSpark(ctx, cx, cy, 48, PALETTE.phosphorCyan, 0.85, t * 0.4);
    return;
  }

  // 1. 统一 3D 走廊摄像机（与 1/38s 快门回溯机位）
  const dtCam = 1 / 38;
  const cam = evalCorridorCamera(t);
  const prevCam = evalCorridorCamera(Math.max(0, t - dtCam));

  // 2. 走廊环境：地面星尘纵深刻度 + 步伐涟漪 + 3D 体积超车星尘流
  const floorAlpha = t < 27.6
    ? smoothstep(0.18, 1.45, t) * 0.30 * (1 - smoothstep(17.8, 19.2, t) * 0.35)
    : 0.20 * (1 - smoothstep(27.6, 28.6, t));

  const tunnelWarp =
    t >= 16.15 && t < 18.6
      ? (1 - smoothstep(16.85, 18.45, t)) * 0.95
      : t >= 5.75 && t < 7.65
        ? Math.sin(clamp((t - 5.75) / 1.90, 0, 1) * Math.PI) * 0.52
        : t >= 10.60 && t < 12.25
          ? Math.sin(clamp((t - 10.60) / 1.65, 0, 1) * Math.PI) * 0.45
          : 0.06;

  const flowBoost =
    t >= 16.15 && t < 18.6
      ? lerp(6.8, 1.15, easeOutCubic(clamp((t - 16.15) / 2.45, 0, 1)))
      : t >= 5.75 && t < 8.4
        ? 3.4
        : t >= 10.6 && t < 12.6
          ? 2.8
          : 1.0;

  // Stage 1 迈步地面星光涟漪（精确对齐每一步脚底所处的真实 worldZ！）
  const evalWalkZ = (te) => {
    const walkWalk = easeOutCubic(clamp((te - 0.10) / 4.45, 0, 1));
    const slowDrift = smoothstep(4.45, 6.40, te) * 0.20;
    return lerp(0.68, 3.02, walkWalk) + slowDrift;
  };
  let footRipples = null;
  if (t < 6.0) {
    const stepTimes = [0.55, 1.25, 2.00, 2.80, 3.60];
    const stepXs = [-0.07, 0.07, -0.06, 0.06, -0.05];
    footRipples = [];
    for (let k = 0; k < stepTimes.length; k++) {
      const age = (t - stepTimes[k]) / 1.15;
      if (age >= 0 && age <= 1) {
        footRipples.push({ x: stepXs[k], z: evalWalkZ(stepTimes[k]), age, amp: k < 2 ? 0.58 : 0.42 });
      }
    }
  }

  const ambientFade = t < 27.6 ? smoothstep(0.15, 1.2, t) * 0.88 : 0.88 * (1 - smoothstep(27.6, 28.8, t));
  renderCorridorEnvironment(ctx, w, h, t, cam, prevCam, {
    floorAlpha,
    ambientAlpha: ambientFade,
    flowBoost,
    tunnelWarp,
    footRipples,
    beat,
  });

  // 3. 外围 FOC / CAN-FD 具身控制遥测参数（全程保持 <= 36% 视觉权重，开场黑暗迈步期极克制！）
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
    stateLabel: 'GAIT_WALK',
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

  // === STAGE 1 (`0.00s – 7.65s`): 黑暗一只脚迈入 -> 走出几步见全身 -> 回眸微笑 -> 推轨越过她！===
  if (t < 7.65 && walkMotion) {
    drawColdPowerWake(ctx, w, h, t);

    // 迈步前进轨迹：t=0.10s 从镜头脚下近距踏入 (z=0.68)，随脚步稳健走远至 z=3.02 显露饱满全身，4.5s 回眸微笑！
    const charZ = evalWalkZ(t);
    const prevCharZ = evalWalkZ(Math.max(0, t - dtCam));

    const clipT = clamp(t * 0.85, 0, walkMotion.duration - 0.05);

    // 柔和暗场渐显（宽羽化 topMaskSoft = 0.58，绝无平直切割硬边！先见踏步靴影，随步伐渐显全身）
    const revealP = easeInOutCubic(smoothstep(0.35, 2.35, t));
    const topMaskWorldY = t < 2.65 ? lerp(0.62, -1.65, revealP) : -99;

    const passDisp = smoothstep(5.95, 7.55, t);
    const entryFade = smoothstep(0.18, 0.55, t);

    renderMotionCloud3D(ctx, walkMotion, w, h, t, cam, prevCam, {
      clipTime: clipT,
      worldX: 0,
      worldY: 0,
      worldZ: charZ,
      prevWorldZ: prevCharZ,
      worldScale: 1.04,
      alpha: entryFade,
      gather: 1.0,
      disperse: passDisp,
      disperseRate: 1 / 1.60,
      disperseDirX: -0.45,
      disperseDirZ: 1.45,
      topMaskWorldY,
      topMaskSoft: 0.58,
      trailGain: lerp(0.85, 1.35, passDisp),
      sizeScale: 1.0,
      // 阶段 1 实测对比 A：纯 0ms 干脆定格抽帧 (6.5fps) × 60fps 丝滑 3D 机位！
      stepMode: 'hard',
      eyeGlowBoost: 1.15,
      beat,
    });

    // 遥测轨：2.1s 全身显露后才温和浮现，避免破坏开场黑暗迈步氛围
    tele.leftAlpha = smoothstep(2.0, 3.2, t) * 0.32;
    tele.rightAlpha = smoothstep(2.6, 3.8, t) * 0.30;
    tele.iqRef = lerp(2.1, 4.8, smoothstep(1.2, 5.8, t)) + (beat.pulse || 0) * 0.6;
    tele.iqMeas = tele.iqRef - 0.04;
    tele.vq = lerp(4.2, 10.6, smoothstep(1.2, 5.8, t));
    tele.waveReveal = smoothstep(3.2, 4.2, t);
    tele.stateLabel = t < 4.5 ? 'GAIT_INIT' : t < 5.9 ? 'LOOK_TRACK' : 'CAM_PASS';
    tele.stateColor = t < 4.5 ? PALETTE.phosphorCyan : PALETTE.eyeGold;
  }

  // === STAGE 2 (`6.75s – 12.25s`): 粒子云超车越过镜头 -> 屏幕左侧凝聚「向左上角指星」===
  if (t >= 6.75 && t < 12.25 && pointCloud) {
    const gatherP = clamp((t - 6.85) / 1.95, 0, 1);
    const disperseP = smoothstep(10.65, 12.15, t);
    const res2 = renderStaticCloud3D(ctx, pointCloud, w, h, t, cam, prevCam, {
      worldX: -0.78,
      worldY: 0.0,
      worldZ: 8.65,
      worldScale: 1.02,
      alpha: smoothstep(6.75, 7.15, t),
      gather: gatherP,
      gatherRate: 1 / 1.95,
      disperse: disperseP,
      disperseRate: 1 / 1.50,
      originOffX: 1.75,
      originOffY: 0.18,
      originOffZ: -5.8,
      disperseDirX: 1.85,
      disperseDirZ: 2.8,
      trailGain: 1.15,
      sizeScale: 1.02,
      eyeGlowBoost: 1.1 + Math.exp(-Math.pow((t - 10.00) / 0.25, 2)) * 0.45,
      beat,
    });

    if (res2 && res2.fingerScreen) {
      const starA = smoothstep(8.35, 9.15, t) * (1 - smoothstep(10.65, 11.45, t));
      drawPointedCelestialStar(ctx, res2.fingerScreen, t, beat, starA);
    }

    if (t >= 7.55 && t < 11.35) {
      const inInject = t >= 7.65 && t <= 9.85;
      tele.leftAlpha = 0.28; // 偏柔和，给左侧指向人物留足呼吸空间！
      tele.rightAlpha = 0.34;
      tele.iqRef = lerp(4.6, 3.2, clamp((t - 7.55) / 3.0, 0, 1)) + (beat.pulse || 0) * 0.7;
      tele.iqMeas = tele.iqRef - 0.03;
      tele.vq = 9.4;
      tele.errQ = lerp(0.032, 0.011, clamp((t - 7.55) / 2.5, 0, 1));
      tele.waveReveal = 1.0;
      tele.stateLabel = t < 9.6 ? 'TARGET_LOCK' : 'STAR_ALIGN';
      tele.stateColor = t < 9.6 ? PALETTE.phosphorCyan : PALETTE.eyeGold;
      tele.injectProgress = inInject ? clamp((t - 7.70) / 1.95, 0, 1) : -1;
    }
  }

  // === STAGE 3 (`11.15s – 15.98s`): 镜头继续向前 -> 屏幕右侧呈现「蹲下轻拾落星」===
  if (t >= 11.15 && t < 15.98 && squatMotion) {
    const gatherP = clamp((t - 11.20) / 1.35, 0, 1);
    // 播放 Video 3 (1.5s..8.5s -> 7.0s)：站立 -> 12.6s 优雅下蹲 -> 14.5s 伸右手轻触地面落星！
    const clipT = clamp((t - 11.20) * 1.36, 0, squatMotion.duration - 0.05);

    // 15.10s / 15.55s 双军鼓触碰落星瞬间，从指尖向全身发丝扩散的真实粒子冲击波！
    let shockWave = null;
    const d151 = t - 15.10;
    const d155 = t - 15.55;
    if (d155 >= 0 && d155 < 0.45) {
      const p = d155 / 0.45;
      shockWave = { cx: -0.35, cy: 0.72, r: 0.05 + easeOutCubic(p) * 1.45, width: 0.28, amp: 0.075 * (1 - p) };
    } else if (d151 >= 0 && d151 < 0.45) {
      const p = d151 / 0.45;
      shockWave = { cx: -0.35, cy: 0.72, r: 0.05 + easeOutCubic(p) * 1.35, width: 0.25, amp: 0.055 * (1 - p) };
    }

    // 15.55–15.98s 蓄力轻吸气并预备冲刺
    const preDropDisp = smoothstep(15.62, 15.98, t) * 0.28;

    renderMotionCloud3D(ctx, squatMotion, w, h, t, cam, prevCam, {
      clipTime: clipT,
      worldX: 0.72,
      worldY: 0.0,
      worldZ: 13.05,
      prevWorldZ: 13.05,
      worldScale: 1.0,
      alpha: smoothstep(11.15, 11.55, t),
      gather: gatherP,
      gatherRate: 1 / 1.35,
      disperse: preDropDisp,
      disperseRate: 0.85,
      disperseDirX: -0.8,
      disperseDirZ: 2.2,
      trailGain: 1.05 + preDropDisp * 1.2,
      sizeScale: 1.04,
      shockWave,
      // 阶段 3 实测对比 B：6.5fps 抽帧 + 换帧瞬间 36ms 微粒子轻闪烁重排！
      stepMode: 'shimmer',
      stepBlendSec: 0.036,
      eyeGlowBoost: 1.22,
      beat,
    });

    const starFloorA = smoothstep(12.2, 13.2, t);
    drawFallenFloorStar(ctx, w, h, cam, t, beat, starFloorA);

    if (t >= 11.35) {
      const prepDrop = smoothstep(15.0, 15.95, t);
      tele.leftAlpha = 0.34;
      tele.rightAlpha = 0.28; // 给右侧蹲下人像留足视觉净空！
      tele.iqRef = lerp(3.4, 16.5, prepDrop) + (beat.pulse || 0) * 0.8;
      tele.iqMeas = tele.iqRef - 0.08;
      tele.vq = lerp(8.8, 28.4, prepDrop);
      tele.errQ = 0.009;
      tele.waveReveal = 1.0;
      tele.stateLabel = prepDrop > 0.25 ? 'SURGE_ARM' : 'GRASP_IK';
      tele.stateColor = prepDrop > 0.25 ? PALETTE.eyeGold : PALETTE.auroraViolet;
      tele.scrollRate = lerp(6.8, 16.5, prepDrop);
      tele.torqueScale = lerp(0.55, 1.65, prepDrop);
    }
  }

  // === STAGE 4 (`16.15s – 29.74s`): 16s 摇滚隧道冲刺 -> 终点刹车凝聚 stardust_chair.webp -> 29.68s 坍缩交接 Scene 2 ===
  if (t >= 16.15) {
    const isPinch = t >= 27.07;

    // 16.15–18.35s 粒子云从星尘隧道刹车凝聚为终点 stardust_chair.webp（全程零反复碎裂！）
    const formDur = 2.05;
    const formP = clamp((t - 16.15) / formDur, 0, 1);
    const formation = formP < 0.9995
      ? { progress: formP, rate: 1 / formDur, mode: 'bloom_in', strength: 1.08 }
      : null;

    const holdP = clamp((t - 18.20) / 8.87, 0, 1);
    const prePinch = isPinch ? smoothstep(27.07, 28.00, t) : 0;
    const postCrash = isPinch ? smoothstep(27.96, 28.10, t) : 0;
    const pinchAmount = isPinch ? clamp(prePinch * 0.84 + postCrash * 0.16, 0, 1) : 0;
    const beamColorMix = isPinch ? smoothstep(27.82, 28.08, t) : 0;
    const beamWaveAmp = isPinch ? lerp(48 + (beat.rms || 0.6) * 38, 12, smoothstep(28.0, 29.4, t)) : 0;
    const horizCollapse = isPinch ? smoothstep(29.36, 29.72, t) : 0;

    // 18.2–27.07s 大张力摇滚 3D 环绕推进 + 鼓点冲击波 + 升腾金紫星尘余烬
    const scale = isPinch
      ? lerp(512, 580, prePinch)
      : lerp(422, 504, easeInOutCubic(holdP)) + (beat.pulse || 0) * 9;
    const yaw = isPinch
      ? lerp(0.11, 0, prePinch)
      : lerp(-0.14, 0.11, easeInOutCubic(holdP)) + Math.sin(t * 1.15) * 0.025;
    const pitch = isPinch
      ? 0
      : lerp(-0.045, 0.025, holdP) + Math.cos(t * 0.85) * 0.015;
    const centerY = isPinch ? lerp(h * 0.525, cy, prePinch) : h * 0.525 + Math.sin(t * 1.8) * 3.5;

    const rockWaves = !isPinch
      ? buildParticleShockWaves(t, [16.18, 17.85, 19.70, 21.55, 23.38, 25.25, 26.62], 0.56, 0.046)
      : null;

    renderStardustMorph(ctx, poseChair, poseChair, 0, {
      t,
      beat,
      centerX: cx,
      centerY,
      scale,
      alpha: smoothstep(16.15, 16.32, t),
      yaw,
      pitch,
      roll: 0,
      mirrorX: false,
      scatter: isPinch ? (1 - postCrash) * prePinch * 0.22 : 0,
      formation,
      vortexTwist: 2.7,
      eyePersistence: 0.20,
      emberLift: !isPinch ? 0.42 + holdP * 0.35 : 0,
      shockWaves: rockWaves,
      pinchAmount,
      beamColorMix,
      beamWaveAmp,
      horizCollapse,
      eyeGlowBoost: isPinch ? 1 - beamColorMix * 0.9 : 1.12 + (beat.pulse || 0) * 0.24,
      flareDensity: isPinch ? lerp(1.0, 0.25, horizCollapse) : 1.15,
      sizeScale: isPinch ? lerp(1.0, 0.85, postCrash) : 1.02,
      trailGain: 1.15,
    });

    if (t >= 27.9) {
      drawOscilloscopeBeamOverlay(ctx, w, h, t, beat, beamColorMix, horizCollapse);
    }

    // Stage 4 摇滚段 FOC/CAN 遥测（28.55s 后优雅退出并移交 Scene 2 示波器）
    const teleFadeOut = isPinch ? 1 - smoothstep(28.55, 29.25, t) : 1;
    tele.leftAlpha = 0.35 * teleFadeOut;
    tele.rightAlpha = 0.34 * teleFadeOut;
    tele.iqRef = isPinch ? lerp(15.0, 0.0, smoothstep(27.1, 28.6, t)) : 16.8 + Math.sin(t * 8.4) * 2.1 + (beat.pulse || 0) * 1.3;
    tele.iqMeas = tele.iqRef - (isPinch ? 0 : 0.14);
    tele.vd = isPinch ? 0 : -2.18;
    tele.vq = isPinch ? lerp(24.0, 0.0, smoothstep(27.1, 28.6, t)) : 31.6 + Math.sin(t * 4.2) * 1.5;
    tele.errQ = lerp(0.028, 0.004, clamp((t - 16.15) / 11.0, 0, 1));
    tele.kp = 68.0;
    tele.kd = 2.45;
    tele.elecHz = isPinch ? lerp(8.0, 1.0, smoothstep(27.1, 28.6, t)) : 8.6;
    tele.waveReveal = teleFadeOut;
    tele.stateLabel = isPinch ? 'XY_REDIRECT' : formP < 0.95 ? 'CONV_LOCK' : 'POLICY_CONV';
    tele.stateColor = isPinch ? PALETTE.ledGreen : formP < 0.95 ? PALETTE.eyeGold : PALETTE.ledGreen;
    tele.scrollRate = isPinch ? 6.0 : 17.5;
    tele.torqueScale = isPinch ? 0.2 : 1.68;
    tele.rlEpisode = lerp(1, 1024, clamp((t - 16.15) / 10.9, 0, 1));
    tele.rlMeanR = lerp(-18.4, 68.4, clamp((t - 16.15) / 10.9, 0, 1));
    tele.rlVel = lerp(2.15, 3.86, clamp((t - 16.15) / 10.9, 0, 1));
    tele.rlFalls = Math.max(0, Math.round(lerp(4, 0, clamp((t - 16.15) / 6.0, 0, 1))));
    tele.redirectMode = isPinch;
  }

  // === 4. 克制隐喻四角星水印 (顶部安全留白 y = 94px) ===
  const protA = smoothstep(2.10, 2.55, t) * (1 - smoothstep(3.55, 3.95, t));
  if (protA > 0.01) {
    drawStarGlyphWord(ctx, 'PROTECTI✦N', cx, 94, {
      fontSize: 32,
      alpha: protA * 0.44,
      starColor: PALETTE.phosphorCyan,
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

  const simA = smoothstep(18.35, 18.85, t) * (1 - smoothstep(20.20, 20.75, t));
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
  if (tele.leftAlpha > 0.01 || tele.rightAlpha > 0.01) {
    drawFocCanTelemetry(ctx, w, h, t, beat, tele);
  }
}
