/**
 * V5.0 外围具身控制遥测套件 (focTelemetry.js)
 * 严格遵循 AGENTS.md & docs/KIT.md 42% 焦点礼让原则：
 *   - 左侧轨 (x: 28..290px): 20 kHz FOC_ISR 伺服矢量控制环 + PWM U/V/W 细条 + 底端 3 相 Ia/Ib/Ic 实测微波形
 *   - 右侧轨 (x: w-300..w-28px): CAN-FD / EtherCAT 12-DOF 执行器帧流 + 静默隐喻十六进制 + RL 收敛计数器
 *   - 全局亮度/不透明度严格锁死 ≤ 0.38（仅 7.7–9.5s 参数注入窗微升至 0.42），绝不抢占中央 ≥ 69% 纯黑星尘主舞台
 *   - 零搞笑日志、零解释性旁白、零人物名牌，100% 纯正嵌入式电机控制与机器人总线语法
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';

const JOINT_NAMES = [
  'hip_p_L', 'hip_r_L', 'knee_L ', 'ank_L  ',
  'hip_p_R', 'hip_r_R', 'knee_R ', 'ank_R  ',
  'shd_p_L', 'shd_p_R', 'tail_0 ', 'tail_1 ',
];

const INJECT_PARAMS = [
  { key: 'PPO.CLIP', val: '0.20', col: PALETTE.phosphorCyan },
  { key: 'OBS_DIM', val: '48', col: PALETTE.silverWhite },
  { key: 'ACT_DIM', val: '12', col: PALETTE.silverWhite },
  { key: 'FOC_BW', val: '1.20 kHz', col: PALETTE.phosphorCyan },
  { key: 'SEED', val: '0x594F55', col: PALETTE.eyeMagenta },
  { key: 'RWD_TOK', val: '0x46495348', col: PALETTE.eyeGold },
  { key: 'RES_HZ', val: '26.5 Hz', col: PALETTE.auroraViolet },
  { key: 'BIAS_CAL', val: 'LOCKED', col: PALETTE.ledGreen },
];

function fmtSigned(val, width = 6, digits = 2) {
  const s = (val >= 0 ? '+' : '') + val.toFixed(digits);
  return s.padStart(width, ' ');
}

/**
 * 渲染左侧 20kHz FOC_ISR 电机控制遥测轨 (x: 28..290px)
 */
function drawLeftFocRail(ctx, h, t, beat, cfg) {
  const {
    alpha,
    vbus = 48.0,
    iqRef = 0.38,
    iqMeas = 0.36,
    idRef = 0.0,
    idMeas = -0.01,
    vd = -0.12,
    vq = 1.85,
    errQ = 0.018,
    kp = 40.0,
    kd = 1.8,
    elecHz = 1.6,
    waveReveal = 1.0,
    stateLabel = 'HOLD_CLAMP',
    stateColor = PALETTE.phosphorCyan,
    redirectMode = false,
    visibleKvRows = 8,
    showPwm = true,
  } = cfg;

  if (alpha <= 0.008) return;

  const x0 = 28;
  const x1 = 290;
  const railW = x1 - x0;
  const topY = 66;
  const botY = h - 106;

  // 严格封顶对比度
  const a = clamp(alpha, 0, 0.42);
  const dimInk = '#8BA2CC';
  const brightInk = PALETTE.silverWhite;

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'top';

  // 外侧极细 1px 导轨线 + 上下工艺折角
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, a * 0.42);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 + 8, topY);
  ctx.lineTo(x0, topY);
  ctx.lineTo(x0, botY);
  ctx.lineTo(x0 + 8, botY);
  ctx.stroke();

  const px = x0 + 12;
  let y = topY + 2;

  // 轨头
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * 0.95);
  ctx.fillText('FOC_ISR // 20.0kHz', px, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(stateColor, a * 0.98);
  ctx.fillText(stateLabel, x1 - 4, y);
  y += 18;

  // 细分隔线
  ctx.strokeStyle = rgba(dimInk, a * 0.28);
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(x1 - 4, y);
  ctx.stroke();
  y += 10;

  const thetaDeg = ((t * elecHz * 360) % 360 + 360) % 360;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const mosTemp = 31.4 + clamp(Math.abs(iqMeas) * 0.34, 0, 14) + Math.sin(t * 0.7) * 0.2;

    const drawKvRow = (k, v, valHex = brightInk) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(dimInk, a * 0.84);
    ctx.fillText(k, px, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(valHex, Math.min(0.42, a * 1.05));
    ctx.fillText(v, x1 - 4, y);
    y += 18;
  };

  const kvRows = [
    ['VBUS_DC', `${vbus.toFixed(2)} V`, PALETTE.phosphorCyan],
    ['ID_REF / ACT', `${fmtSigned(idRef, 5, 2)} / ${fmtSigned(idMeas, 5, 2)} A`, brightInk],
    [
      'IQ_REF / ACT',
      `${fmtSigned(iqRef, 5, 2)} / ${fmtSigned(iqMeas, 5, 2)} A`,
      Math.abs(iqRef) > 10 ? PALETTE.eyeGold : brightInk,
    ],
    ['VD / VQ', `${fmtSigned(vd, 5, 2)} / ${fmtSigned(vq, 5, 2)} V`, brightInk],
    ['THETA_E', `${thetaDeg.toFixed(1).padStart(5, ' ')} deg`, brightInk],
    ['ERR_Q_RMS', `${errQ.toFixed(3)} rad`, errQ < 0.04 ? PALETTE.ledGreen : PALETTE.eyeGold],
    ['IMPED KP/KD', `${kp.toFixed(1)} / ${kd.toFixed(2)}`, brightInk],
    ['TEMP_MOS', `${mosTemp.toFixed(1)} C`, brightInk],
  ];
  const rowCap = clamp(Math.floor(visibleKvRows), 0, kvRows.length);
  for (let r = 0; r < rowCap; r++) {
    drawKvRow(kvRows[r][0], kvRows[r][1], kvRows[r][2]);
  }

  if (showPwm) {
    y += 6;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(dimInk, a * 0.72);
    ctx.fillText('SVM_PWM  DUTY [U / V / W]', px, y);
    y += 16;

    // 3 相空间矢量 PWM 极细占空比条
    const modDepth = clamp(0.08 + Math.abs(vq) / 36.0, 0.08, 0.46);
    const duties = [
      { ch: 'U', val: clamp(0.5 + modDepth * Math.sin(thetaRad), 0.04, 0.96), col: PALETTE.phosphorCyan },
      { ch: 'V', val: clamp(0.5 + modDepth * Math.sin(thetaRad - TAU / 3), 0.04, 0.96), col: PALETTE.auroraViolet },
      { ch: 'W', val: clamp(0.5 + modDepth * Math.sin(thetaRad + TAU / 3), 0.04, 0.96), col: PALETTE.eyeGold },
    ];

    const barX = px + 22;
    const barW = railW - 86;
    for (const d of duties) {
      ctx.textAlign = 'left';
      ctx.fillStyle = rgba(d.col, a * 0.88);
      ctx.fillText(d.ch, px, y);

      ctx.fillStyle = rgba(dimInk, a * 0.18);
      ctx.fillRect(barX, y + 4, barW, 2.2);
      ctx.fillStyle = rgba(d.col, a * 0.92);
      ctx.fillRect(barX, y + 4, barW * d.val, 2.2);

      ctx.textAlign = 'right';
      ctx.fillStyle = rgba(brightInk, a * 0.82);
      ctx.fillText(`${(d.val * 100).toFixed(0).padStart(2, ' ')}%`, x1 - 4, y);
      y += 15;
    }
  }

  // Shot 9 信号重定向签出提示
  if (redirectMode) {
    y += 10;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(PALETTE.ledGreen, a * 1.05);
    ctx.fillText('STREAM_REDIRECT: CH1_X/CH2_Y', px, y);
    y += 16;
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * 0.92);
    ctx.fillText('MODE: XY_SCOPE // TRIG_ARMED', px, y);
  }

  // 底端微型 3 相 Ia / Ib / Ic 实时正弦微波形（清晰锐利，零糊边）
  if (waveReveal > 0.02) {
    const wa = a * clamp(waveReveal, 0, 1);
    const waveTop = botY - 88;
    const waveH = 66;
    const waveCy = waveTop + waveH * 0.5;
    const waveW = x1 - 4 - px;

    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(dimInk, wa * 0.72);
    ctx.fillText('PHASE_I  Ia / Ib / Ic', px, waveTop - 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, wa * 0.85);
    ctx.fillText(`${Math.abs(iqMeas).toFixed(1)}A pk`, x1 - 4, waveTop - 16);

    // 极细基线与边框刻痕
    ctx.strokeStyle = rgba(dimInk, wa * 0.22);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(px, waveCy);
    ctx.lineTo(px + waveW, waveCy);
    ctx.moveTo(px, waveTop);
    ctx.lineTo(px, waveTop + waveH);
    ctx.stroke();

    const ampPx = clamp(5 + (Math.abs(iqMeas) / 19.5) * 24 + (beat.pulse || 0) * 3.5, 5, 29);
    const phaseCols = [PALETTE.phosphorCyan, PALETTE.auroraViolet, PALETTE.eyeGold];
    const phaseOffsets = [0, -TAU / 3, TAU / 3];
    const samples = 48;

    ctx.lineWidth = 1.3;
    for (let ph = 0; ph < 3; ph++) {
      ctx.strokeStyle = rgba(phaseCols[ph], Math.min(0.42, wa * 1.05));
      ctx.beginPath();
      for (let s = 0; s <= samples; s++) {
        const u = s / samples;
        const sx = px + u * waveW;
        const ang = u * TAU * 2.2 + t * elecHz * TAU + phaseOffsets[ph];
        const harm = Math.sin(ang * 3) * 0.07 * (beat.high || 0);
        const sy = waveCy - (Math.sin(ang) + harm) * ampPx;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * 渲染右侧 CAN-FD / EtherCAT 执行器总线与参数注入/RL 遥测轨 (x: w-300..w-28px)
 */
function drawRightCanRail(ctx, w, h, t, beat, cfg) {
  const {
    alpha,
    scrollRate = 6.5,
    torqueScale = 1.0,
    kp = 40.0,
    kd = 1.8,
    injectProgress = -1, // >= 0 时进入 7.70–9.55s 参数注入瀑布流模式
    rlEpisode = -1,      // >= 0 时显示 16–27s 静默 RL 收敛计数
    rlMeanR = 0,
    rlVel = 0,
    rlFalls = 0,
    redirectMode = false,
  } = cfg;

  if (alpha <= 0.008) return;

  const x0 = w - 300;
  const x1 = w - 28;
  const topY = 66;
  const botY = h - 106;

  const a = clamp(alpha, 0, 0.42);
  const dimInk = '#8BA2CC';
  const brightInk = PALETTE.silverWhite;

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'top';

  // 右侧极细 1px 导轨线 + 工艺折角
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, a * 0.42);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1 - 8, topY);
  ctx.lineTo(x1, topY);
  ctx.lineTo(x1, botY);
  ctx.lineTo(x1 - 8, botY);
  ctx.stroke();

  const px = x0 + 4;
  const rx = x1 - 12;
  let y = topY + 2;

  // 轨头
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * 0.95);
  ctx.fillText('CAN-FD // 5.0Mbps', px, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(redirectMode ? PALETTE.ledGreen : PALETTE.ledGreen, a * 0.95);
  ctx.fillText(redirectMode ? 'XY_SCOPE' : 'PLL_LOCK', rx, y);
  y += 18;

  ctx.strokeStyle = rgba(dimInk, a * 0.28);
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(rx, y);
  ctx.stroke();
  y += 10;

  // 模式 A: 参数注入瀑布窗 (7.70s–9.55s)
  if (injectProgress >= 0) {
    const p = clamp(injectProgress, 0, 1);
    const lockedCount = Math.floor(p * INJECT_PARAMS.length + 0.02);

    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * 0.95);
    ctx.fillText('PARAM_INJECT // SYNC', px, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(p >= 0.99 ? PALETTE.eyeGold : brightInk, a * 0.98);
    ctx.fillText(`${Math.round(p * 100)}%`, rx, y);
    y += 20;

    for (let i = 0; i < INJECT_PARAMS.length; i++) {
      const item = INJECT_PARAMS[i];
      const isLocked = i < lockedCount || p >= 0.99;
      const isActive = i === lockedCount && p < 0.99;

      if (isActive) {
        ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * 0.22);
        ctx.fillRect(px - 2, y - 2, rx - px + 4, 15);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = rgba(isLocked ? dimInk : '#5E7299', a * (isLocked ? 0.9 : 0.55));
      ctx.fillText(item.key, px, y);

      ctx.textAlign = 'right';
      const valStr = isLocked
        ? item.val
        : isActive
          ? `0x${Math.floor(hash1D(i + Math.floor(t * 28), 701) * 0xffff).toString(16).toUpperCase().padStart(4, '0')}`
          : '--------';
      ctx.fillStyle = rgba(isLocked ? item.col : '#667CA3', a * (isLocked ? 1.0 : 0.6));
      ctx.fillText(valStr, rx, y);
      y += 18;
    }

    // 注入进度细条
    y += 4;
    ctx.fillStyle = rgba(dimInk, a * 0.2);
    ctx.fillRect(px, y, rx - px, 2.2);
    ctx.fillStyle = rgba(p >= 0.99 ? PALETTE.eyeGold : PALETTE.phosphorCyan, a * 0.95);
    ctx.fillRect(px, y, (rx - px) * p, 2.2);
    y += 16;
  }

  // 滚动固定宽度 CAN-FD / EtherCAT 12-DOF 执行器帧流（纯确定性 t 驱动）
  const baseStep = Math.floor(t * scrollRate);
  const maxRows = injectProgress >= 0 ? 9 : rlEpisode >= 0 ? 12 : 16;

  ctx.textAlign = 'left';
  for (let r = 0; r < maxRows; r++) {
    const stepIdx = baseStep + r;
    const isTx = stepIdx % 5 === 0;
    const dof = stepIdx % 12;
    const canId = (0x141 + dof).toString(16).toUpperCase();
    const rowFade = r === 0 ? 0.62 : r === maxRows - 1 ? 0.58 : 0.95;

    if (isTx) {
      const cmdMode = stepIdx % 10 === 0 ? 'ACT_CMD' : 'TAU_LIM';
      ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * rowFade * 0.92);
      ctx.fillText(
        `TX 0x201 ${cmdMode} kp=${kp.toFixed(0).padStart(2, ' ')} kd=${kd.toFixed(1)}`,
        px,
        y
      );
    } else {
      const q = Math.sin(t * 2.4 + dof * 0.85) * (0.28 + 0.35 * torqueScale);
      const dq = Math.cos(t * 2.4 + dof * 0.85) * (0.9 + 2.4 * torqueScale);
      const tau = (0.4 + 4.8 * torqueScale) * Math.sin(t * 3.1 + dof * 1.17 + hash1D(stepIdx, 409) * 0.3);
      ctx.fillStyle = rgba(dimInk, a * rowFade * 0.72);
      ctx.fillText(`RX 0x${canId}`, px, y);
      ctx.fillStyle = rgba(Math.abs(tau) > 7.5 ? PALETTE.eyeGold : brightInk, a * rowFade * 0.86);
      ctx.fillText(
        `q=${fmtSigned(q, 5, 2)} t=${fmtSigned(tau, 5, 1)}`,
        px + 68,
        y
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = rgba(dimInk, a * rowFade * 0.58);
      ctx.fillText(JOINT_NAMES[dof].trim(), rx, y);
      ctx.textAlign = 'left';
    }
    y += 16;
  }

  // 底端静默系统/隐喻校验码 + 可选 RL 收敛计数器
  let fy = botY - (rlEpisode >= 0 ? 96 : 62);
  ctx.strokeStyle = rgba(dimInk, a * 0.26);
  ctx.beginPath();
  ctx.moveTo(px, fy);
  ctx.lineTo(rx, fy);
  ctx.stroke();
  fy += 9;

  if (rlEpisode >= 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(PALETTE.eyeGold, a * 0.96);
    ctx.fillText(`EP: ${String(Math.floor(rlEpisode)).padStart(4, '0')}`, px, fy);
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(rlMeanR >= 0 ? PALETTE.ledGreen : PALETTE.eyeMagenta, a * 0.94);
    ctx.fillText(`MEAN_R: ${fmtSigned(rlMeanR, 5, 1)}`, rx, fy);
    fy += 17;

    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * 0.92);
    ctx.fillText(`VEL: ${rlVel.toFixed(2)} m/s`, px, fy);
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(rlFalls === 0 ? PALETTE.ledGreen : brightInk, a * 0.88);
    ctx.fillText(`FALLS: ${rlFalls}`, rx, fy);
    fy += 18;
  }

  if (redirectMode) {
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(PALETTE.ledGreen, a * 1.0);
    ctx.fillText('STREAM_REDIRECT: CH1_X/CH2_Y', px, fy);
    fy += 16;
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, a * 0.9);
    ctx.fillText('MODE: XY_SCOPE  SYNC: LOCK', px, fy);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(dimInk, a * 0.72);
    ctx.fillText('SEED:0x594F55  TOK:0x46495348', px, fy);
    fy += 16;
    ctx.fillStyle = rgba(dimInk, a * 0.68);
    ctx.fillText('RES_HZ: 26.5   RTT: 0.16ms', px, fy);
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(PALETTE.ledGreen, a * 0.86);
    ctx.fillText('CRC:OK', rx, fy);
  }

  ctx.restore();
}

/**
 * 统一入口：按当前 Scene 1 物理相位与能量状态渲染左右外围 FOC / CAN 遥测轨
 */
export function drawFocCanTelemetry(ctx, w, h, t, beat, opts = {}) {
  const {
    leftAlpha = 0.34,
    rightAlpha = 0.34,
    vbus = 48.0,
    iqRef = 0.38,
    iqMeas = 0.36,
    idRef = 0.0,
    idMeas = -0.01,
    vd = -0.12,
    vq = 1.85,
    errQ = 0.018,
    kp = 40.0,
    kd = 1.8,
    elecHz = 1.6,
    waveReveal = 1.0,
    stateLabel = 'HOLD_CLAMP',
    stateColor = PALETTE.phosphorCyan,
    scrollRate = 6.5,
    torqueScale = 1.0,
    injectProgress = -1,
    rlEpisode = -1,
    rlMeanR = 0,
    rlVel = 0,
    rlFalls = 0,
    redirectMode = false,
    visibleKvRows = 8,
    showPwm = true,
  } = opts;

  drawLeftFocRail(ctx, h, t, beat, {
    alpha: leftAlpha,
    vbus,
    iqRef,
    iqMeas,
    idRef,
    idMeas,
    vd,
    vq,
    errQ,
    kp,
    kd,
    elecHz,
    waveReveal,
    stateLabel,
    stateColor,
    redirectMode,
    visibleKvRows,
    showPwm,
  });

  drawRightCanRail(ctx, w, h, t, beat, {
    alpha: rightAlpha,
    scrollRate,
    torqueScale,
    kp,
    kd,
    injectProgress,
    rlEpisode,
    rlMeanR,
    rlVel,
    rlFalls,
    redirectMode,
  });
}
