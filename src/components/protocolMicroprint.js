/**
 * V2.0 四种非侵入式协议微印载体 + 物理化空间歌词编舞
 * 铁律：
 *   - 微印字号严格保持 9~10px、低不透明度、指数衰减消散，绝不抢夺主视觉构图
 *   - 拒绝 V1.0 笨重黑底字幕框，歌词文字作为光学空间骨架与微粒发射源融入负空间
 */

import { PALETTE, FONTS, rgba } from '../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../engine/math.js';
import { stampGlow } from './opticalDarkroom.js';
import { getAct56PlateWindow } from './motifs/tactileAndKinematics.js';

function isAnyPrintPlateActive(t) {
  if ((t >= 3.98 && t <= 4.15) || (t >= 15.98 && t <= 16.15)) {
    return true;
  }
  return Boolean(getAct56PlateWindow(t));
}

/**
 * 顶部极微弱光学暗房标尺 + 真实音频微波形时间轴（致敬开源终端美学，保持 9.5px 低透明度克制留白）
 */
export function drawMinimalDarkroomHeader(ctx, w, act, beat, state = null) {
  const t = state?.t ?? 0;
  // Act VI–VII LiDAR 高潮与消隐纯黑虚空段 (147.66–177.50s) 及 Act VII–VIII 蜂窝心形与电影落幕纯享段 (177.50s+) 隐藏通用顶栏
  if (t >= 147.66) {
    return;
  }
  // Act I 平滑冷启进场 (00.50–02.00s) + Act I 末段平滑淡出避让 Scene 2 绿磷示波器特写 (28.50–29.60s 淡出，31.80–33.20s 随拉远回归)、207.8s 后终局 CRT 合闸态、56.75–72.70s 鱼眼 CRT 与递归嵌套雪花长镜头段、Act VI 纯享星空双子宇宙段 (133.15–147.66s) 及语域 B 全屏三墨冲击板帧隐藏顶栏
  const act1ScopeYield = t >= 28.50 && t < 31.80
    ? 1 - smoothstep(28.50, 29.60, t)
    : t >= 31.80 && t < 33.20
      ? smoothstep(31.80, 33.20, t)
      : 1;
  const fisheyeDim = t >= 56.75 && t < 72.70
    ? clamp((57.30 - t) / 0.55, 0, 1)
    : t >= 72.70 && t < 73.35
      ? clamp((t - 72.70) / 0.65, 0, 1)
      : 1;
  const cosmosPureDim = t >= 132.75 && t < 147.66 ? clamp((133.25 - t) / 0.50, 0, 1) : 1;
  const headerReveal = smoothstep(0.50, 2.00, t) * act1ScopeYield * clamp((208.0 - t) / 0.8, 0, 1) * fisheyeDim * cosmosPureDim;
  if (headerReveal <= 0.01) return;
  if (isAnyPrintPlateActive(t)) {
    return;
  }

  const durationSec = state?.durationSec ?? 211.91;
  const waveform = state?.audioWaveform ?? null;
  const progress = clamp(t / Math.max(1, durationSec), 0, 1);

  const fmtTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec - m * 60;
    return `${String(m).padStart(2, '0')}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
  };

  ctx.save();
  ctx.globalAlpha = headerReveal;
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  const headerY = 24;

  // 左侧：极简冷峻仿真器标识（绝不加多余装饰）
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.55);
  ctx.fillText('world.execute(me);', 36, headerY);
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.48);
  ctx.fillText('sim://biped_12dof', 176, headerY);

  // 中央：真实音频微波形进度条（低不透明度光学波形 + 实时播放头微光）
  const wfX0 = 360;
  const wfX1 = w - 410;
  const wfW = Math.max(200, wfX1 - wfX0);
  const bars = waveform ? waveform.length : 120;
  const barStep = wfW / bars;

  for (let i = 0; i < bars; i++) {
    const u = i / bars;
    const amp = waveform ? waveform[i] : 0.22 + 0.35 * Math.abs(Math.sin(i * 0.31 + 1.2));
    const bh = Math.max(1.5, amp * 13);
    const bx = wfX0 + i * barStep;
    const played = u <= progress;
    ctx.fillStyle = played
      ? rgba(act.id === 'act7_pid_paradox' || act.id === 'act8_embodied_horizon' ? PALETTE.warmDawnGold : PALETTE.phosphorCyan, 0.42)
      : rgba(PALETTE.microPrintBlue, 0.16);
    ctx.fillRect(bx, headerY - bh * 0.5, Math.max(1.2, barStep * 0.52), bh);
  }

  // 波形播放头细标
  const playX = wfX0 + progress * wfW;
  ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.65);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(playX, headerY - 8);
  ctx.lineTo(playX, headerY + 8);
  ctx.stroke();

  // 右侧：幕次代号 + 实测时间 + 运行状态
  ctx.textAlign = 'right';
  const isNeonDarkroomAct5 = t >= 88.82 && t < 111.05;
  const statusTag = isNeonDarkroomAct5
    ? 'HV_NEON'
    : act.id === 'act8_embodied_horizon'
      ? 'CONVERGED'
      : act.id === 'act5_polarity_timeout'
        ? 'NO_ACK'
        : 'RUNNING';
  const statusCol = isNeonDarkroomAct5
    ? (t < 91.95
        ? PALETTE.eyeMagenta
        : t < 96.25
          ? PALETTE.phosphorCyan
          : t < 103.72
            ? PALETTE.eyeMagenta
            : t < 107.85
              ? PALETTE.phosphorCyan
              : PALETTE.warmDawnGold)
    : statusTag === 'CONVERGED'
      ? PALETTE.warmDawnGold
      : statusTag === 'NO_ACK'
        ? PALETTE.alertRed
        : PALETTE.ledGreen;
  const rightMeta = `${act.code} / ${act.cnTitle}   ${fmtTime(t)} / ${fmtTime(durationSec)}`;
  ctx.fillStyle = rgba(PALETTE.microPrintBlue, 0.42);
  ctx.fillText(rightMeta, w - 108, headerY);

  ctx.fillStyle = rgba(statusCol, 0.58);
  ctx.fillText(statusTag, w - 36, headerY);

  // 极细 1px 顶部微光刻度底线
  ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.065);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, 38);
  ctx.lineTo(w - 36, 38);
  ctx.stroke();

  ctx.restore();
}

/**
 * 载体 1：示波器余晖边栏微印（仅在左右 6% 边距内，按 I0 * exp(-dt/0.9) 自然衰减）
 */
function drawMarginCarrier(ctx, w, h, t, lyric, accentHex) {
  const localElapsed = Math.max(0, t - lyric.start);
  // 模拟电子束每 ~2.4s 扫过边缘重新激励一次余晖
  const sweepPeriod = 2.4;
  const dt = localElapsed % sweepPeriod;
  const decay = Math.exp(-dt / 0.9);
  const alpha = 0.38 * decay * clamp(lyric.progress * 2.5, 0, 1);
  if (alpha < 0.015) return;

  const parts = lyric.sub.split('//').map((s) => s.trim());
  const leftText = parts[0] || lyric.sub;
  const rightText = parts[1] || `CLK_SYNC // ${lyric.carrier.toUpperCase()}`;

  ctx.save();
  ctx.font = `500 9.5px ${FONTS.mono}`;
  ctx.fillStyle = rgba(accentHex, alpha);
  ctx.textBaseline = 'middle';

  // 左 6% 边距竖排余晖微印
  ctx.save();
  ctx.translate(38, h * 0.5);
  ctx.rotate(-Math.PI * 0.5);
  ctx.textAlign = 'center';
  ctx.fillText(leftText, 0, 0);
  ctx.restore();

  // 右 6% 边距竖排余晖微印
  ctx.save();
  ctx.translate(w - 38, h * 0.5);
  ctx.rotate(Math.PI * 0.5);
  ctx.textAlign = 'center';
  ctx.fillText(rightText, 0, 0);
  ctx.restore();

  // 边栏极细磷光扫束标记
  const sweepY = lerp(h * 0.24, h * 0.76, clamp(dt / 0.45, 0, 1));
  if (dt < 0.5) {
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, 38, sweepY, 8, accentHex, alpha * 0.75, false);
    stampGlow(ctx, w - 38, h - sweepY, 8, accentHex, alpha * 0.75, false);
  }

  ctx.restore();
}

/**
 * 载体 2：光刻对准角标（形态相变/乐句触发时浮现 1px 十字准星与 1 行十六进制注记，短暂驻留即散）
 */
function drawReticleCarrier(ctx, w, h, t, frame, lyric, accentHex) {
  const elapsed = Math.max(0, t - lyric.start);
  const duration = Math.max(0.5, lyric.end - lyric.start);
  // 首段 12~18 帧高亮锁准，随后优雅保持低微残留并在结束前平滑消散
  const burstPhase = elapsed < 0.35 ? 1.0 : Math.exp(-(elapsed - 0.35) / 1.4);
  const tailFade = clamp((duration - elapsed) / 0.6, 0, 1);
  const alpha = clamp((0.12 + 0.30 * burstPhase) * tailFade, 0, 0.42);
  if (alpha < 0.015) return;

  const padX = 56;
  const padY = 64;
  const arm = 12;
  const corners = [
    { x: padX, y: padY, align: 'left', dx: 18, dy: 3 },
    { x: w - padX, y: padY, align: 'right', dx: -18, dy: 3 },
    { x: padX, y: h - padY, align: 'left', dx: 18, dy: 3 },
    { x: w - padX, y: h - padY, align: 'right', dx: -18, dy: 3 },
  ];

  const parts = lyric.sub.split('//').map((s) => s.trim());
  const tags = [
    parts[0] || 'LITHO_ALIGN_OK',
    `FRAME_0x${frame.toString(16).toUpperCase().padStart(4, '0')}`,
    parts[1] || 'OVERLAY_ERR: 0.00nm',
    'DIE_MARK // GEMINI-4N',
  ];

  ctx.save();
  ctx.strokeStyle = rgba(accentHex, alpha);
  ctx.fillStyle = rgba(accentHex, alpha * 0.95);
  ctx.lineWidth = 1;
  ctx.font = `500 9.5px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  corners.forEach((c, idx) => {
    ctx.beginPath();
    ctx.moveTo(c.x - arm, c.y);
    ctx.lineTo(c.x + arm, c.y);
    ctx.moveTo(c.x, c.y - arm);
    ctx.lineTo(c.x, c.y + arm);
    ctx.stroke();

    // 微小对准框
    ctx.strokeRect(c.x - 3.5, c.y - 3.5, 7, 7);

    ctx.textAlign = c.align;
    ctx.fillText(tags[idx], c.x + c.dx, c.y + c.dy);
  });

  ctx.restore();
}

/**
 * 载体 3：频谱包络幽灵字幕（绑定声波切线随音高微颤 ±2px，透明度 0.14~0.24）
 */
function drawGhostCarrier(ctx, w, h, t, beat, lyric, accentHex) {
  const fadeIn = clamp((t - lyric.start) / 0.55, 0, 1);
  const fadeOut = clamp((lyric.end - t) / 0.55, 0, 1);
  const alpha = (0.16 + 0.10 * beat.mid) * fadeIn * fadeOut;
  if (alpha < 0.015) return;

  const text = lyric.sub;
  const baseY = h - 36;
  const startX = w * 0.5;
  const tremorY = Math.sin(t * 28.0 + beat.high * 6.0) * 1.8;
  const tilt = Math.sin(t * 1.9) * 0.006;

  ctx.save();
  ctx.translate(startX, baseY + tremorY);
  ctx.rotate(tilt);

  // 声波极细切线基准丝
  const lineHalf = Math.min(w * 0.32, text.length * 3.4 + 40);
  const grad = ctx.createLinearGradient(-lineHalf, 0, lineHalf, 0);
  grad.addColorStop(0, rgba(accentHex, 0));
  grad.addColorStop(0.5, rgba(accentHex, alpha * 0.75));
  grad.addColorStop(1, rgba(accentHex, 0));
  ctx.strokeStyle = grad;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = -24; i <= 24; i++) {
    const px = (i / 24) * lineHalf;
    const py = -12 + Math.sin(i * 0.45 + t * 7.5) * (1.5 + beat.high * 2.2) * (1 - Math.abs(i / 24));
    if (i === -24) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.font = `500 10px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(accentHex, alpha * 1.15);
  ctx.fillText(text, 0, 2);

  ctx.restore();
}

/**
 * 载体 4：点阵逃逸尾迹（粒子聚拢瞬间，少量光点短暂排成 4 字节 Hex 后被主引力场吸回）
 */
function drawEscapeCarrier(ctx, w, h, t, frame, lyric, accentHex) {
  const local = Math.max(0, t - lyric.start);
  // 提取文本中的 0x... 彩蛋码，缺省使用 0xF15H (FISH)
  const hexMatch = lyric.sub.match(/0x[0-9A-Za-z]+/);
  const hexCode = hexMatch ? hexMatch[0] : '0xF15H';

  // 每 ~3.2s 形成一次短暂逃逸结晶并在 ~0.55s 后被吸回中心
  const cycle = local % 3.2;
  const cx = w * 0.5;
  const cy = h * 0.48;
  const side = Math.floor(local / 3.2) % 2 === 0 ? 1 : -1;
  const anchorX = cx + side * (w * 0.34);
  const anchorY = cy + (hash1D(Math.floor(local / 3.2), 77) - 0.5) * (h * 0.32);

  // 同时在底部极轻展示完整协议注释（低透明度）
  const baseFade = clamp((t - lyric.start) / 0.4, 0, 1) * clamp((lyric.end - t) / 0.4, 0, 1);
  if (baseFade > 0.01) {
    ctx.save();
    ctx.font = `500 9.5px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(accentHex, 0.24 * baseFade);
    ctx.fillText(lyric.sub, w * 0.5, h - 32);
    ctx.restore();
  }

  if (cycle > 1.35) return;

  // 0~0.25 浮现, 0.25~0.55 稳定 4~18 帧可读, 0.55~1.35 被引力场吸回中心
  let pull = 0;
  let alpha = 0;
  if (cycle < 0.25) {
    alpha = (cycle / 0.25) * 0.38;
  } else if (cycle < 0.65) {
    alpha = 0.38;
  } else {
    pull = easeOutCubic((cycle - 0.65) / 0.7);
    alpha = 0.38 * (1 - pull);
  }

  const px = lerp(anchorX, cx, pull * pull);
  const py = lerp(anchorY, cy, pull * pull);

  ctx.save();
  ctx.font = `600 10px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(PALETTE.eyeGold, alpha);
  ctx.fillText(hexCode, px, py);

  // 伴随 6 颗逃逸微粒拖尾飞向主引力场（使用时间刻度而非 frame，确保 30fps 与 60fps 视觉一致）
  ctx.globalCompositeOperation = 'lighter';
  const tick30 = Math.floor(t * 30);
  for (let i = 0; i < 6; i++) {
    const jitterX = (hash1D(i + tick30, 601) - 0.5) * (24 * (1 - pull));
    const jitterY = (hash1D(i + tick30, 607) - 0.5) * (12 * (1 - pull));
    const tx = lerp(px + jitterX, cx, clamp(pull * 1.15 - i * 0.04, 0, 1));
    const ty = lerp(py + jitterY, cy, clamp(pull * 1.15 - i * 0.04, 0, 1));
    stampGlow(ctx, tx, ty, 3.2, i % 2 === 0 ? PALETTE.eyeGold : accentHex, alpha * 1.4, false);
  }
  ctx.restore();
}

/**
 * 渲染物理化空间歌词 + 对应非侵入式协议黑话微印载体
 */
export function drawSpatialLyricAndMicroprint(ctx, state) {
  const { w, h, t, frame, beat, act, lyric } = state;
  if (!lyric) return;
  // V5.2 Act VI–VII LiDAR 高潮与消隐纯黑虚空段 (147.66–177.50s)、Act VII 蜂窝纯英文播放器字幕段 (177.50–192.21s) 及 Act VIII 电影落幕片尾 (192.21s+) 均由各自场景专属渲染
  if (t >= 147.66) {
    return;
  }
  // 语域 B 全屏三墨版画冲击帧隐藏底部字幕，避免干扰版画冲击力
  if (isAnyPrintPlateActive(t)) {
    return;
  }

  const isNeonDarkroomAct5 = t >= 88.82 && t < 111.05;
  const isIntense = act.id === 'act6_kinematic_recompile' || act.id === 'act5_polarity_timeout';
  const isWarm = act.id === 'act7_pid_paradox' || act.id === 'act8_embodied_horizon' || act.id === 'act4_haptic_metabolism';
  const accentHex = isNeonDarkroomAct5
    ? (t < 91.95 || (t >= 94.88 && t < 95.58)
        ? PALETTE.eyeMagenta
        : t < 96.25
          ? PALETTE.phosphorCyan
          : t < 103.72
            ? PALETTE.auroraViolet
            : t < 107.85
              ? PALETTE.phosphorCyan
              : PALETTE.warmDawnGold)
    : isIntense
      ? PALETTE.eyeMagenta
      : isWarm
        ? PALETTE.warmDawnGold
        : PALETTE.phosphorCyan;

  // 1. 派发四种非侵入式协议黑话微印载体（Act I–IV、Scene 5A+5B 及 V9.0 Love Bridge 拥有专属纯净构图，屏蔽旧边栏/角标微印防止画面污染）
  const isPureV7Act34 = act.id === 'act3_sensory_overdrive' || act.id === 'act4_haptic_metabolism';
  const isHoneycombLoveBridge = t >= 177.50 && t < 192.21;
  if (act.id !== 'act1_silicon_genesis' && act.id !== 'act2_crt_mirror' && !isPureV7Act34 && !isNeonDarkroomAct5 && !isHoneycombLoveBridge) {
    switch (lyric.carrier) {
      case 'margin':
        drawMarginCarrier(ctx, w, h, t, lyric, accentHex);
        break;
      case 'reticle':
        drawReticleCarrier(ctx, w, h, t, frame, lyric, accentHex);
        break;
      case 'escape':
        drawEscapeCarrier(ctx, w, h, t, frame, lyric, accentHex);
        break;
      case 'ghost':
      default:
        drawGhostCarrier(ctx, w, h, t, beat, lyric, accentHex);
        break;
    }
  }

  // 2. 物理化无边框空间歌词排版（无底盒、微弱发光骨架；V5.0–V7.0 Act I/II/III/IV/Scene 5A+5B 采用干净利落的整句光学显影，杜绝截断残字）
  const isCleanPhraseAct =
    act.id === 'act1_silicon_genesis' ||
    act.id === 'act2_crt_mirror' ||
    act.id === 'act3_sensory_overdrive' ||
    act.id === 'act4_haptic_metabolism' ||
    isNeonDarkroomAct5 ||
    isHoneycombLoveBridge;
  const fadeIn = easeOutCubic(clamp((t - lyric.start) / (isCleanPhraseAct ? 0.20 : 0.45), 0, 1));
  const fadeOut = clamp((lyric.end - t) / (isCleanPhraseAct ? 0.22 : 0.45), 0, 1);
  const alpha = fadeIn * fadeOut;
  if (alpha <= 0.01) return;

  const fullText = lyric.text;
  const fullCn = lyric.cn || '';
  const revealRatio = easeOutCubic(lyric.progress);
  const shown = isCleanPhraseAct
    ? fullText
    : fullText.slice(0, Math.max(1, Math.ceil(fullText.length * revealRatio)));
  const shownCn = fullCn
    ? (isCleanPhraseAct
      ? fullCn
      : fullCn.slice(0, Math.max(1, Math.ceil(fullCn.length * revealRatio))))
    : '';

  // Act VIII 终局主歌词已融入中心终端退格演出，底部仅作轻柔余韵
  const hasCn = shownCn.length > 0;
  const baseY = hasCn ? h - 104 : h - 88;
  const cnY = baseY + 27;
  const filamentOffsetY = hasCn ? 43 : 22;
  const floatY = isCleanPhraseAct ? (1 - fadeIn) * 5 : Math.sin(t * 1.6) * 2.0 + (1 - fadeIn) * 8;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 先测量中英文宽度，用于光学托底光丝与柔羽暗晕的精准包裹
  ctx.font = `600 24px ${FONTS.mono}`;
  const engMetrics = ctx.measureText(shown);
  let cnWidth = 0;
  if (hasCn) {
    ctx.font = `500 17px ${FONTS.ui}`;
    cnWidth = ctx.measureText(shownCn).width;
  }
  const contentW = Math.max(engMetrics.width, cnWidth);

  // Act IV (`74.00–82.75s`): foreground character occupies right half & fruit occupies left open space,
  // so shift lyric center cleanly beneath the left fruit (`w * 0.272`),
  // then smoothly ease back to dead-center `w * 0.50` across `82.75–83.90s` as praying Gemini glides to center!
  let lyricCenterX = w * 0.5;
  if (t >= 74.00 && t < 82.75) {
    lyricCenterX = w * 0.272;
  } else if (t >= 82.75 && t < 83.90) {
    const recenterP = easeInOutCubic(clamp((t - 82.75) / (83.90 - 82.75), 0, 1));
    lyricCenterX = lerp(w * 0.272, w * 0.5, recenterP);
  }

  // 极细光学托底光丝（1px 渐变，绝不使用黑色半透明矩形框）
  const filamentW = Math.min(w * 0.54, contentW + 84);
  const fGrad = ctx.createLinearGradient(lyricCenterX - filamentW * 0.5, baseY + filamentOffsetY, lyricCenterX + filamentW * 0.5, baseY + filamentOffsetY);
  fGrad.addColorStop(0, rgba(accentHex, 0));
  fGrad.addColorStop(0.5, rgba(accentHex, 0.24 * alpha));
  fGrad.addColorStop(1, rgba(accentHex, 0));
  ctx.strokeStyle = fGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lyricCenterX - filamentW * 0.5, baseY + filamentOffsetY + floatY);
  ctx.lineTo(lyricCenterX + filamentW * 0.5, baseY + filamentOffsetY + floatY);
  ctx.stroke();

  // 柔和微发光层 + 清晰银白本体（Act II 鱼眼暖背景、Act IV 星尘暗室 & Scene 5A+5B 暗室霓虹上方叠加无框柔羽暗晕与微投影，确保中英双语歌词均锐利可读）
  const isWarmFisheyeBackdrop = (act.id === 'act2_crt_mirror' && t >= 57.20 && t <= 66.60) || act.id === 'act4_haptic_metabolism' || isNeonDarkroomAct5 || isHoneycombLoveBridge;
  ctx.font = `600 24px ${FONTS.mono}`;

  if (isWarmFisheyeBackdrop) {
    const featherCenterY = (hasCn ? baseY + 12 : baseY) + floatY;
    const featherRx = Math.min(w * 0.36, contentW * 0.62 + 95);
    const featherRy = 58;
    ctx.save();
    ctx.translate(lyricCenterX, featherCenterY);
    ctx.scale(featherRx / featherRy, 1);
    const featherGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, featherRy);
    featherGrad.addColorStop(0.0, `rgba(5, 7, 15, ${(0.56 * alpha).toFixed(3)})`);
    featherGrad.addColorStop(0.55, `rgba(5, 7, 15, ${(0.24 * alpha).toFixed(3)})`);
    featherGrad.addColorStop(1.0, 'rgba(5, 7, 15, 0)');
    ctx.fillStyle = featherGrad;
    ctx.beginPath();
    ctx.arc(0, 0, featherRy, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = `rgba(4, 6, 14, ${(0.94 * alpha).toFixed(3)})`;
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.98 * alpha);
    ctx.fillText(shown, lyricCenterX, baseY + floatY);

    if (hasCn) {
      ctx.font = `500 17px ${FONTS.ui}`;
      ctx.shadowBlur = 10;
      ctx.fillStyle = rgba(PALETTE.silverWhite, 0.90 * alpha);
      ctx.fillText(shownCn, lyricCenterX, cnY + floatY);
    }
    ctx.restore();
  } else {
    // 无框极轻柔羽暗晕托底（零 shadowBlur，确保叠在暗背景和镜面微倒影上中英字幕清晰锐利）
    const featherCenterY = (hasCn ? baseY + 13 : baseY) + floatY;
    const featherRx = Math.min(w * 0.34, contentW * 0.58 + 76);
    const featherRy = 44;
    ctx.save();
    ctx.translate(lyricCenterX, featherCenterY);
    ctx.scale(featherRx / featherRy, 1);
    const softBack = ctx.createRadialGradient(0, 0, 4, 0, 0, featherRy);
    softBack.addColorStop(0.0, `rgba(4, 5, 12, ${(0.42 * alpha).toFixed(3)})`);
    softBack.addColorStop(0.60, `rgba(4, 5, 12, ${(0.16 * alpha).toFixed(3)})`);
    softBack.addColorStop(1.0, 'rgba(4, 5, 12, 0)');
    ctx.fillStyle = softBack;
    ctx.beginPath();
    ctx.arc(0, 0, featherRy, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = `rgba(4, 6, 14, ${(0.72 * alpha).toFixed(3)})`;
    ctx.fillText(shown, lyricCenterX, baseY + floatY + 1.5);
    ctx.fillStyle = rgba(accentHex, 0.22 * alpha);
    ctx.fillText(shown, lyricCenterX, baseY + floatY + 1);

    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.94 * alpha);
    ctx.fillText(shown, lyricCenterX, baseY + floatY);

    if (hasCn) {
      ctx.font = `500 17px ${FONTS.ui}`;
      ctx.fillStyle = `rgba(4, 6, 14, ${(0.76 * alpha).toFixed(3)})`;
      ctx.fillText(shownCn, lyricCenterX, cnY + floatY + 1.5);

      ctx.fillStyle = `rgba(220, 228, 240, ${(0.84 * alpha).toFixed(3)})`;
      ctx.fillText(shownCn, lyricCenterX, cnY + floatY);
    }
  }

  // 正在显影时的光学粒子光标（仅非 V5.0 整句显影幕次）
  if (!isCleanPhraseAct && lyric.progress < 0.98) {
    const cursorX = lyricCenterX + engMetrics.width * 0.5 + 8;
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, cursorX, baseY + floatY, 7 + beat.pulse * 4, accentHex, 0.85 * alpha, false);
  }

  ctx.restore();
}
