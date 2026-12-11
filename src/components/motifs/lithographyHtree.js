/**
 * V4.0 Act I (`0x00 // ENV_INIT_GENESIS`, 0.00s – 29.74s)
 * 严格遵循 AGENTS.md 反直白美学与 docs/STORYBOARD_MASTER.md Block 01-03 分镜：
 *   - 0.00s – 1.25s: 纯暗冷启 -> 水平供电母线逐级合闸 -> 1.25s 重鼓点亮 3D 动捕棚顶灯与透视地板
 *   - 1.25s – 3.90s: 八角形光学玻璃安全罩缓缓升起（既是摇篮亦是边界）+ PROTECTI✦N 隐喻排版
 *   - 3.92s – 4.18s: 4.00s 强鼓点瞬闪语域 B 米白三墨 URDF 蓝图板（OBJECT CREATION）
 *   - 4.18s – 7.50s: 真 3D 着色刚体胶囊部件逐件磁吸落位拼装（零火柴人）+ 7.25s 锁合环绕运镜
 *   - 7.50s – 10.00s: 42% 焦点礼让 -> 右侧极简 RL 参数注入列 + 垂直激光扫描 -> 10.00s 异色双孔初亮
 *   - 10.00s – 15.80s: 玻璃罩扩展为广阔测试场，远方地平线亮起唯一不可触及的暖金目标坐标
 *   - 15.88s – 27.60s: 16.00s 爆发前奏 -> 3D 刚体首次承受重力跌倒 (ep=0000 -> 0008) 与幽灵轨迹叠加
 *   - 27.60s – 29.74s: 能量坍缩为四角星奇点 -> 水平拉裂为 Act II 示波器基准电子束
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, easeOutExpo, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { createCamera3D, computeAssemblyPose, computeLocomotionPose, renderRig3D } from '../kit/rig3d.js';
import {
  drawMocapStudioBackdrop,
  drawMocapFloor3D,
  drawGlassContainmentDome3D,
  drawOpticalScanPlane3D,
  drawStarGlyphWord,
} from '../kit/mocapStage.js';
import { drawUrdfBlueprintPlate, drawInvertedImpactPlate } from '../kit/printPlate.js';

const INIT_PARAMS = [
  { key: 'sim.gravity', val: '-9.81 m/s²', col: PALETTE.silverWhite },
  { key: 'sim.dt', val: '0.002 s', col: PALETTE.silverWhite },
  { key: 'policy.arch', val: 'ppo_mlp_256', col: PALETTE.phosphorCyan },
  { key: 'obs.stereo_L', val: '#FF3E9D', col: PALETTE.eyeMagenta },
  { key: 'obs.stereo_R', val: '#FFC94A', col: PALETTE.eyeGold },
  { key: 'reward.token', val: '0x46495348', col: PALETTE.warmDawnGold },
  { key: 'act.purr_hz', val: '26.5 Hz', col: PALETTE.auroraViolet },
  { key: 'target.xyz', val: '[+12.0, 0.0, 0.0]', col: PALETTE.warmDawnGold },
];

/**
 * 0.00s – 1.35s：纯暗冷启供电母线逐级合闸（"Switch on the power line"）
 */
function drawColdPowerBus(ctx, w, h, t) {
  if (t > 1.55) return;
  const fadeOut = 1 - smoothstep(1.22, 1.55, t);
  const cy = h * 0.5;
  const x0 = w * 0.14;
  const x1 = w * 0.86;
  const span = x1 - x0;

  ctx.save();
  // 未通电时的极细水平暗母线
  ctx.strokeStyle = rgba('#4A5D82', 0.25 * fadeOut);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  ctx.lineTo(x1, cy);
  ctx.stroke();

  // 0.18s 起电压脉冲沿母线由左向右飞驰，依次触发 3 级继电器开关节点
  const pulseP = clamp((t - 0.14) / 1.08, 0, 1);
  const headX = lerp(x0, x1, easeOutCubic(pulseP));

  if (pulseP > 0.001) {
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(x0, cy, headX, cy);
    grad.addColorStop(0, rgba(PALETTE.starBlue, 0.18 * fadeOut));
    grad.addColorStop(0.75, rgba(PALETTE.phosphorCyan, 0.78 * fadeOut));
    grad.addColorStop(1, rgba(PALETTE.silverWhite, 0.98 * fadeOut));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x0, cy);
    ctx.lineTo(headX, cy);
    ctx.stroke();

    drawStarSpark(ctx, headX, cy, 22 + pulseP * 14, PALETTE.silverWhite, 0.95 * fadeOut, 0);
  }

  // 三级真实具身供电轨节点（24V 伺服 / 5V 逻辑 / 3.3V IMU）
  const relays = [
    { u: 0.22, label: '24.0V  ACTUATOR_BUS' },
    { u: 0.54, label: '5.0V   LOGIC_CORE' },
    { u: 0.84, label: '3.3V   OPT_IMU' },
  ];
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = `500 11.5px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  for (const r of relays) {
    const rx = x0 + span * r.u;
    const tripped = pulseP >= r.u;
    ctx.strokeStyle = rgba(tripped ? PALETTE.phosphorCyan : '#4A5D82', (tripped ? 0.85 : 0.3) * fadeOut);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rx - 5, cy - 5, 10, 10);
    if (tripped) {
      ctx.fillStyle = rgba(PALETTE.silverWhite, 0.9 * fadeOut);
      ctx.fillRect(rx - 2, cy - 2, 4, 4);
    }
    ctx.fillStyle = rgba(tripped ? PALETTE.silverWhite : '#5E7299', (tripped ? 0.84 : 0.35) * fadeOut);
    ctx.fillText(r.label, rx, cy + 26);
  }

  // 左上方极简供电电压实时读数
  const volts = (easeOutCubic(pulseP) * 24.0).toFixed(2);
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.78 * fadeOut);
  ctx.fillText(`> v_bus: ${volts}V`, x0, cy - 26);

  ctx.restore();
}

/**
 * 1.25s – 3.90s：左侧 42% 降暗启动自检日志（克制、真实、零废话）
 */
function drawBootMarginTelemetry(ctx, w, h, t, alpha) {
  if (alpha <= 0.01) return;
  const lines = [
    { at: 1.3, k: 'sim.backend', v: 'mujoco_step (2ms)' },
    { at: 1.85, k: 'cage.guard', v: 'armed // clamp 18.0Nm' },
    { at: 2.55, k: 'urdf.mesh', v: 'awaiting assembly...' },
  ];

  ctx.save();
  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  const x0 = 64;
  let y = h * 0.36;

  // 极细竖向导轨线
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.24 * alpha);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 - 14, y - 4);
  ctx.lineTo(x0 - 14, y + 86);
  ctx.stroke();

  for (const item of lines) {
    const p = smoothstep(item.at, item.at + 0.32, t);
    if (p <= 0.01) continue;
    ctx.fillStyle = rgba('#8DA2C8', 0.42 * p * alpha);
    ctx.fillText(item.k.padEnd(13, ' '), x0, y);
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.62 * p * alpha);
    ctx.fillText(item.v, x0 + 114, y);
    y += 28;
  }
  ctx.restore();
}

/**
 * 7.50s – 10.60s：右侧参数注入面板（遵循 42% 焦点礼让，逐拍锁定 8 组真实参数）
 */
function drawParameterInjectionColumn(ctx, w, h, t, reveal) {
  if (reveal <= 0.01) return;
  const panelX = w * 0.63;
  const panelW = w * 0.31;
  const topY = h * 0.22;
  const rowH = 44;

  const progress = clamp((t - 7.55) / 2.45, 0, 1);
  const lockedCount = Math.floor(progress * INIT_PARAMS.length);

  ctx.save();
  // 极克制半透明建筑玻璃底板
  ctx.fillStyle = rgba('#090D18', 0.62 * reveal);
  ctx.fillRect(panelX, topY, panelW, rowH * INIT_PARAMS.length + 96);
  ctx.strokeStyle = rgba('#4E6694', 0.32 * reveal);
  ctx.lineWidth = 1;
  ctx.strokeRect(panelX, topY, panelW, rowH * INIT_PARAMS.length + 96);

  // 标题栏
  ctx.font = `600 12px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.85 * reveal);
  ctx.fillText('INIT // PARAMETER_INJECTION', panelX + 20, topY + 24);
  ctx.textAlign = 'right';
  const pct = Math.round(progress * 100);
  ctx.fillStyle = rgba(pct >= 100 ? PALETTE.warmDawnGold : PALETTE.silverWhite, 0.9 * reveal);
  ctx.fillText(`${String(pct).padStart(3, ' ')}%`, panelX + panelW - 20, topY + 24);

  // 分隔细线
  ctx.strokeStyle = rgba('#4E6694', 0.25 * reveal);
  ctx.beginPath();
  ctx.moveTo(panelX + 18, topY + 42);
  ctx.lineTo(panelX + panelW - 18, topY + 42);
  ctx.stroke();

  // 逐行锁定真实参数
  INIT_PARAMS.forEach((p, idx) => {
    const ry = topY + 64 + idx * rowH;
    const isLocked = idx < lockedCount || progress >= 0.995;
    const isCurrent = idx === lockedCount && progress < 0.995;

    if (isCurrent) {
      ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.1 * reveal);
      ctx.fillRect(panelX + 14, ry - 15, panelW - 28, 30);
    }

    // 状态方块
    ctx.fillStyle = rgba(
      isLocked ? p.col : isCurrent ? PALETTE.phosphorCyan : '#3C4D6E',
      (isLocked ? 0.9 : 0.42) * reveal
    );
    ctx.fillRect(panelX + 22, ry - 4, 8, 8);

    // 键名
    ctx.font = `500 12.5px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba('#8FA6CE', (isLocked ? 0.72 : 0.34) * reveal);
    ctx.fillText(p.key, panelX + 42, ry);

    // 数值（锁定前微跳随机十六进制，锁定瞬间清晰定格）
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(isLocked ? p.col : '#667CA3', (isLocked ? 0.95 : 0.45) * reveal);
    const displayVal = isLocked
      ? p.val
      : isCurrent
        ? `0x${Math.floor(hash1D(idx + Math.floor(t * 24), 509) * 0xffff).toString(16).toUpperCase().padStart(4, '0')}`
        : '--------';
    ctx.fillText(displayVal, panelX + panelW - 22, ry);
  });

  // 底部总初始化进度条
  const barY = topY + rowH * INIT_PARAMS.length + 66;
  const barW = panelW - 40;
  ctx.fillStyle = rgba('#1D2942', 0.85 * reveal);
  ctx.fillRect(panelX + 20, barY, barW, 5);
  ctx.fillStyle = rgba(pct >= 100 ? PALETTE.warmDawnGold : PALETTE.phosphorCyan, 0.95 * reveal);
  ctx.fillRect(panelX + 20, barY, barW * progress, 5);

  ctx.restore();
}

/**
 * 16.00s – 27.60s：Block 02 & 03 —— 真实 3D 刚体首次重力跌倒 (Episode 0000 -> 0008) 与静默幽灵轨迹堆积
 */
function renderFirstGravityEpisodes(ctx, w, h, t, beat, reveal) {
  if (reveal <= 0.01) return;

  // 阶段：16.1~21.4s 聚焦首场 Episode 0000；21.4~27.6s 连续重置 ep 0001..0006 叠加失败轨迹
  const epTime = Math.max(0, t - 16.12);
  const epIdx = Math.floor(epTime / 2.2);
  const skill = clamp(0.05 + epIdx * 0.035, 0.05, 0.24);

  // 侧面微仰 3/4 动捕追踪镜头（清晰展示重力下坠与远方暖金目标光点）
  const camX = lerp(-0.6, 0.8, smoothstep(16.1, 27.2, t));
  const cam = createCamera3D({
    pos: { x: camX, y: 1.55, z: 4.95 },
    lookAt: { x: camX + 0.55, y: 0.72, z: 0 },
    focal: 940,
    cx: w * 0.5,
    cy: h * 0.52,
  });

  drawMocapStudioBackdrop(ctx, w, h, 0.92 * reveal, 0.5);
  drawMocapFloor3D(ctx, cam, {
    reveal,
    extentX: 12,
    extentZ: 6,
    step: 1.0,
    highlightRadius: 0,
  });

  // 远方地平线上唯一不可触及的暖金目标坐标（隐喻“你”——绝不画卡通人物，也不写大白话！）
  const targetPt = cam.project(4.2, 0.95, 0);
  if (targetPt.visible) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, targetPt.x, targetPt.y, 85, PALETTE.warmDawnGold, 0.22 * reveal, true);
    drawStarSpark(ctx, targetPt.x, targetPt.y, 18 + beat.pulse * 6, PALETTE.warmDawnGold, 0.9 * reveal, t * 0.2);
    ctx.restore();

    ctx.save();
    ctx.font = `500 11px ${FONTS.mono}`;
    ctx.fillStyle = rgba(PALETTE.warmDawnGold, 0.62 * reveal);
    ctx.textAlign = 'center';
    ctx.fillText('target.xyz', targetPt.x, targetPt.y + 34);
    ctx.restore();
  }

  // 往期失败的透明幽灵重心轨迹弧线 + 地板跌倒里程刻度（默默记录每一次多向前迈出的几厘米）
  if (epIdx > 0) {
    ctx.save();
    for (let g = 0; g < Math.min(epIdx, 6); g++) {
      const reach = -1.55 + 0.58 + g * 0.28;
      ctx.strokeStyle = rgba(PALETTE.phosphorCyan, (0.20 + g * 0.04) * reveal);
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        const wx = lerp(-1.55, reach, u);
        const wy = u < 0.72 ? 0.86 + Math.sin(u * 9 + g) * 0.05 : lerp(0.84, 0.14, (u - 0.72) / 0.28);
        const p = cam.project(wx, wy, -0.12 * (g % 3));
        if (s === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();

      // 地板跌倒里程细标
      const mk = cam.project(reach, 0.01, -0.12 * (g % 3));
      if (mk.visible) {
        ctx.setLineDash([]);
        ctx.fillStyle = rgba(PALETTE.alertRed, 0.55 * reveal);
        ctx.fillRect(mk.x - 2, mk.y - 2, 4, 4);
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 渲染当前活跃的真 3D 刚体人偶（承受 -9.81m/s² 重力迈步并真实扑街！）
  const pose = computeLocomotionPose({
    t: t - 16.0,
    skill,
    envSeed: epIdx + 3,
    trackSpan: 4.4,
    hurdleX: null,
    originX: -0.25 + epIdx * 0.14,
    facingYaw: Math.PI * 0.5,
  });

  renderRig3D(ctx, cam, pose, {
    alpha: reveal,
    eyeGlow: pose.isFallen ? 0.35 : 0.95,
    showShadow: true,
    detailLevel: 'full',
    beatPulse: beat.pulse,
  });

  // 触地冲击圈（仅在真实摔倒瞬间扩散）
  if (pose.isFallen && pose.fallImpact > 0.05) {
    const pFloor = cam.project(pose.root.x, 0.01, 0);
    const rr = (1 - pose.fallImpact) * 110 + 18;
    ctx.save();
    ctx.strokeStyle = rgba(PALETTE.alertRed, pose.fallImpact * 0.72 * reveal);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(pFloor.x, pFloor.y, rr, rr * 0.28, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 左下冷冽极简物理遥测（零煽情文字，用冰冷数字传递力量）
  ctx.save();
  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const tx = 64;
  const ty = h * 0.14;
  const distM = Math.max(0, (pose.root.x + 1.8)).toFixed(2);
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.68 * reveal);
  ctx.fillText(`ep: ${String(epIdx).padStart(4, '0')}   dist: ${distM}m   r: ${pose.rewardVal.toFixed(1)}`, tx, ty);
  ctx.fillStyle = rgba(pose.isFallen ? PALETTE.alertRed : PALETTE.phosphorCyan, 0.78 * reveal);
  ctx.fillText(pose.isFallen ? 'term: torso_contact   resetting...' : 'state: active_balance   g: -9.81', tx, ty + 22);
  ctx.restore();
}

/**
 * 27.60s – 29.74s：跨幕物理转场 I -> II（坍缩为四角星奇点 -> 水平拉裂为示波电子束）
 */
function drawSingularityToBeamTransition(ctx, w, h, t) {
  if (t < 27.6) return;
  const cx = w * 0.5;
  const cy = h * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (t < 28.95) {
    const p = smoothstep(27.6, 28.95, t);
    const starR = lerp(24, 175, easeOutCubic(p));
    drawStarSpark(ctx, cx, cy, starR, PALETTE.silverWhite, 0.35 + p * 0.65, p * 0.55);
    stampGlow(ctx, cx, cy, 92 * p, PALETTE.phosphorCyan, 0.44 * p, true);
  } else {
    const p = smoothstep(28.95, 29.74, t);
    const beamHalfW = easeOutExpo(p) * (w * 0.46);
    ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.88);
    ctx.lineWidth = lerp(3.2, 1.8, p);
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const x = lerp(cx - beamHalfW, cx + beamHalfW, u);
      const y = cy + Math.sin(u * Math.PI * 6 + t * 38) * 14 * p * Math.sin(u * Math.PI);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    drawStarSpark(ctx, cx, cy, lerp(155, 26, p), PALETTE.silverWhite, 1 - p * 0.65, 0.55);
  }
  ctx.restore();
}

/**
 * 渲染 Act I 完整场景 (0.00s – 29.74s)
 */
export function renderAct1SiliconGenesis(ctx, state) {
  const { w, h, t, beat } = state;

  // === 1. 0.00s – 15.88s：冷启 -> 保护罩 -> 3D 刚体拼装 -> 参数注入与异色初亮 -> 沙盒展开 ===
  if (t < 15.92) {
    // 4.00s 重鼓瞬间：0.22s 米白三墨 URDF 蓝图冲击板（语域 B 反差打击！）
    if (t >= 3.92 && t <= 4.18) {
      const flashA = smoothstep(3.92, 3.97, t) * (1 - smoothstep(4.11, 4.18, t));
      drawUrdfBlueprintPlate(ctx, w, h, { alpha: clamp(flashA * 1.15, 0, 1) });
      return;
    }

    // 1.25s 重鼓点亮动捕棚顶灯（0~1.25s 保持真暗态，彻底消灭开场散点屏保）
    const studioLight = smoothstep(1.18, 1.42, t);
    // 7.50s~10.6s 参数注入段人偶礼让至左 39%，10.6s 后平滑回中并拉远镜头准备进入 Simulation
    const shiftLeft = smoothstep(7.4, 8.2, t) * (1 - smoothstep(10.6, 11.8, t));
    const pullBack = smoothstep(11.0, 15.6, t);
    const orbitYaw = smoothstep(5.5, 8.2, t) * 0.36 * (1 - shiftLeft * 0.45) + Math.sin(t * 0.35) * 0.06 * studioLight;

    const camDist = lerp(3.75, 5.4, pullBack);
    const camY = lerp(1.38, 1.65, pullBack);
    const camPos = {
      x: Math.sin(orbitYaw) * camDist,
      y: camY,
      z: Math.cos(orbitYaw) * camDist,
    };

    const cam = createCamera3D({
      pos: camPos,
      lookAt: { x: 0, y: 0.96, z: 0 },
      focal: 940,
      cx: w * lerp(0.5, 0.38, shiftLeft),
      cy: h * 0.52,
    });

    drawMocapStudioBackdrop(ctx, w, h, studioLight, lerp(0.5, 0.38, shiftLeft));
    drawColdPowerBus(ctx, w, h, t);

    if (studioLight > 0.01) {
      // 3D 透视动捕测试地板
      drawMocapFloor3D(ctx, cam, {
        reveal: smoothstep(1.2, 2.2, t),
        extentX: 8,
        extentZ: 8,
        highlightRadius: lerp(1.42, 2.6, pullBack),
      });

      // 1.25s~3.90s 左侧极简 42% 启动自检日志
      const bootLogAlpha = smoothstep(1.28, 1.6, t) * (1 - smoothstep(3.6, 3.92, t));
      drawBootMarginTelemetry(ctx, w, h, t, bootLogAlpha);

      // 八角形光学玻璃保护罩（1.35s 升起，11.2s 起随 Simulation 展开向外扩张变淡）
      const domeRise = smoothstep(1.35, 3.15, t);
      const domeAlpha = (1 - smoothstep(12.2, 15.4, t)) * (shiftLeft > 0.2 ? 0.52 : 0.92);
      drawGlassContainmentDome3D(ctx, cam, {
        rise: domeRise,
        alpha: domeAlpha,
        radius: lerp(1.38, 2.45, pullBack),
        height: 2.15,
        rotOffset: orbitYaw * 0.25,
      });

      // 4.18s 起渲染真正的 3D 着色刚体人偶逐件磁吸拼装！
      if (t >= 4.15) {
        const pose = computeAssemblyPose(t, 4.18);
        const scanActive = t >= 7.6 && t <= 10.15;
        const scanY = scanActive ? lerp(0.05, 1.78, smoothstep(7.6, 10.0, t)) : null;
        // 10.00s 最强重鼓瞬间：双目非对称针孔光学传感器初亮！
        const eyeGlow = smoothstep(9.88, 10.12, t);
        const showCallouts = t >= 4.8 && t <= 7.45;

        renderRig3D(ctx, cam, pose, {
          alpha: 1.0,
          eyeGlow,
          scanY,
          showCallouts,
          showShadow: true,
          detailLevel: 'full',
          beatPulse: beat.pulse,
        });

        if (scanActive) {
          const scanFade = smoothstep(7.6, 7.9, t) * (1 - smoothstep(9.95, 10.18, t));
          drawOpticalScanPlane3D(ctx, cam, scanY, 0.95, scanFade);
        }

        // 10.00s 重鼓初始化锁定闪光环
        if (t >= 9.95 && t <= 10.75) {
          const p = (t - 9.95) / 0.8;
          const headP = cam.project(0, 1.56, 0);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(PALETTE.warmDawnGold, (1 - p) * 0.72);
          ctx.lineWidth = 1.6 * (1 - p) + 0.4;
          ctx.beginPath();
          ctx.arc(headP.x, headP.y, easeOutExpo(p) * 280 + 18, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 7.50s~10.9s 右侧极简真实 RL 参数注入列
      const paramReveal = smoothstep(7.45, 7.95, t) * (1 - smoothstep(10.45, 11.1, t));
      drawParameterInjectionColumn(ctx, w, h, t, paramReveal);

      // 克制的四角星符号主视觉字标（与画面构图融为一体，不喧宾夺主）
      const protWordAlpha = smoothstep(1.8, 2.35, t) * (1 - smoothstep(3.45, 3.88, t));
      if (protWordAlpha > 0.01) {
        drawStarGlyphWord(ctx, 'PROTECTI✦N', w * 0.5, h * 0.21, {
          fontSize: 44,
          alpha: protWordAlpha * 0.88,
          starColor: PALETTE.phosphorCyan,
          starPulse: beat.pulse,
        });
      }

      const initWordAlpha = smoothstep(9.62, 9.98, t) * (1 - smoothstep(10.9, 11.4, t));
      if (initWordAlpha > 0.01) {
        drawStarGlyphWord(ctx, 'INITIALIZATI✦N', w * 0.38, h * 0.11, {
          fontSize: 36,
          alpha: initWordAlpha * 0.94,
          starColor: PALETTE.warmDawnGold,
          starPulse: beat.pulse,
        });
      }

      const simWordAlpha = smoothstep(12.2, 13.0, t) * (1 - smoothstep(15.2, 15.8, t));
      if (simWordAlpha > 0.01) {
        drawStarGlyphWord(ctx, 'SIMULATI✦N', w * 0.5, h * 0.18, {
          fontSize: 48,
          alpha: simWordAlpha * 0.9,
          starColor: PALETTE.warmDawnGold,
          starPulse: beat.pulse,
        });
      }

      // 13.5s~15.8s：远方地平线初次亮起“你”的微弱暖金目标坐标
      const targetHint = smoothstep(13.2, 15.4, t);
      if (targetHint > 0.01) {
        const tp = cam.project(4.6, 0.95, -2.5);
        if (tp.visible) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          drawStarSpark(ctx, tp.x, tp.y, 16 + beat.pulse * 6, PALETTE.warmDawnGold, targetHint * 0.85, t * 0.3);
          ctx.restore();
        }
      }
    }
    return;
  }

  // === 2. 15.92s – 16.14s：16.00s 爆发前奏语域 B 三墨冲击板 ===
  if (t >= 15.92 && t <= 16.14) {
    const a = smoothstep(15.92, 15.97, t) * (1 - smoothstep(16.08, 16.14, t));
    drawInvertedImpactPlate(ctx, w, h, {
      alpha: clamp(a * 1.15, 0, 1),
      headline: 'SIMULATION',
      codeLeft: 'EPISODE // 0000',
      codeRight: 'G = -9.81 m/s²',
      accent: '#2C4CFF',
    });
    return;
  }

  // === 3. 16.14s – 29.74s：真 3D 刚体首次重力跌倒群像 + 坍缩转场 ===
  const epReveal = smoothstep(16.14, 16.45, t) * (1 - smoothstep(27.5, 28.4, t));
  renderFirstGravityEpisodes(ctx, w, h, t, beat, epReveal);
  drawSingularityToBeamTransition(ctx, w, h, t);
}
