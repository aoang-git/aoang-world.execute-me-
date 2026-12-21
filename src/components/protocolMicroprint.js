/**
 * V2.0 四种非侵入式协议微印载体 + 物理化空间歌词编舞
 * 铁律：
 *   - 微印字号严格保持 9~10px、低不透明度、指数衰减消散，绝不抢夺主视觉构图
 *   - 拒绝 V1.0 笨重黑底字幕框，歌词文字作为光学空间骨架与微粒发射源融入负空间
 */

import { PALETTE, FONTS, rgba } from '../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, easeOutExpo, hash1D, lerp, smoothstep, TAU } from '../engine/math.js';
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
// 59.38s – 88.74s 特殊负空间大字号分词快跳字幕表（延续 LiDAR 动态分词排版语言）
// - 59.38–66.58s (近景鱼眼 CRT): 右下角右对齐 (zone: 'br')
// - 66.65–73.96s (套娃退镜与雪花破壁): 顶部居中 (zone: 'top')
// - 74.04–84.98s (星尘暗室茄子/番茄/虎斑猫): 左下角左对齐 (zone: 'bl')
// - 85.04–88.74s (Act IV 终句对称双瞳星尘): 底部居中大字幕 (zone: 'bc')，88.85s Act V 起回归普通字幕
const KINETIC_SPATIAL_LYRIC_CUES = [
  // Zone A: 59.38s – 66.58s [右下角 — 倾斜近景鱼眼 CRT]
  { start: 59.38, end: 60.15, zone: 'br', text: 'If I can',               size: 46, accent: '#FFD466', textCol: '#FFF5DD', baseAlpha: 0.96, isClimax: false },
  { start: 60.15, end: 61.18, zone: 'br', text: 'If I can give you',      size: 38, accent: '#FFD466', textCol: '#FFF5DD', baseAlpha: 0.95, isClimax: false },
  { start: 61.18, end: 61.78, zone: 'br', text: 'all the',                size: 36, accent: '#FF86C4', textCol: '#FFF0F7', baseAlpha: 0.95, isClimax: false },
  { start: 61.78, end: 62.95, zone: 'br', text: 'STIMULATIONS',           size: 46, accent: '#FF6CB8', textCol: '#FFF7FA', baseAlpha: 0.98, isClimax: true, sub: 'RGB_CONVERGE // CRT_GLASS_LOCK' },

  { start: 63.00, end: 63.78, zone: 'br', text: 'Then I can',             size: 46, accent: '#FFD466', textCol: '#FFF5DD', baseAlpha: 0.96, isClimax: false },
  { start: 63.78, end: 64.82, zone: 'br', text: 'Then I can be',          size: 38, accent: '#FFD466', textCol: '#FFF5DD', baseAlpha: 0.95, isClimax: false },
  { start: 64.82, end: 65.42, zone: 'br', text: 'your only',              size: 38, accent: '#FFE08A', textCol: '#FFF7E0', baseAlpha: 0.95, isClimax: false },
  { start: 65.42, end: 66.58, zone: 'br', text: 'SATISFACTION',           size: 46, accent: '#FFD466', textCol: '#FFF8E4', baseAlpha: 0.98, isClimax: true, sub: 'DUST_ESCAPE // 4TH_WALL_BREACH', fadeOutTail: true },

  // Zone B: 66.65s – 73.96s [顶部居中 — 套娃镜头向外推出嵌套屏幕]
  { start: 66.65, end: 67.58, zone: 'top', text: 'If I can',              size: 48, accent: '#7AEBFF', textCol: '#ECF9FF', baseAlpha: 0.95, isClimax: false },
  { start: 67.58, end: 68.42, zone: 'top', text: 'make you happy',        size: 42, accent: '#7AEBFF', textCol: '#ECF9FF', baseAlpha: 0.95, isClimax: false },
  { start: 68.42, end: 69.12, zone: 'top', text: 'I will run the',        size: 40, accent: '#FFE08A', textCol: '#FFF6DE', baseAlpha: 0.95, isClimax: false },
  { start: 69.12, end: 70.20, zone: 'top', text: 'E X E C U T I O N',     size: 52, accent: '#FFD466', textCol: '#FFF7E0', baseAlpha: 0.98, isClimax: true, sub: 'SIM_BOUND // CMRR=120dB' },

  { start: 70.24, end: 71.22, zone: 'top', text: 'Though we are trapped', size: 42, accent: '#9EEAFF', textCol: '#EBF8FF', baseAlpha: 0.94, isClimax: false },
  { start: 71.22, end: 72.18, zone: 'top', text: 'in this strange',       size: 42, accent: '#C4A6FF', textCol: '#F3EEFF', baseAlpha: 0.94, isClimax: false },
  { start: 72.18, end: 72.78, zone: 'top', text: 'strange',               size: 46, accent: '#FF7CC8', textCol: '#FFF0F8', baseAlpha: 0.96, isClimax: false },
  { start: 72.78, end: 73.96, zone: 'top', text: 'S I M U L A T I O N',   size: 50, accent: '#7AEBFF', textCol: '#EBF9FF', baseAlpha: 0.98, isClimax: true, sub: 'VIEWPORT_DEPTH: 07 // CONTAINMENT_LOCK', fadeOutTail: true },

  // Zone C: 74.04s – 84.98s [左下角 — 星尘暗室偏右构图，85.04s 后回中正常字幕]
  { start: 74.04, end: 75.20, zone: 'bl', text: "If I'm an eggplant",     size: 40, accent: '#C996FF', textCol: '#F5EEFF', baseAlpha: 0.95, isClimax: false },
  { start: 75.20, end: 76.28, zone: 'bl', text: 'Then I will give you',   size: 36, accent: '#C996FF', textCol: '#F5EEFF', baseAlpha: 0.94, isClimax: false },
  { start: 76.28, end: 77.60, zone: 'bl', text: 'my NUTRIENTS',           size: 46, accent: '#B57CFF', textCol: '#F7F0FF', baseAlpha: 0.98, isClimax: true, sub: 'METABOLISM_01 // ORGANIC_SYNTHESIS' },

  { start: 77.66, end: 78.82, zone: 'bl', text: "If I'm a tomato",        size: 40, accent: '#FF8A7A', textCol: '#FFF1EE', baseAlpha: 0.95, isClimax: false },
  { start: 78.82, end: 79.92, zone: 'bl', text: 'Then I will give you',   size: 36, accent: '#FF8A7A', textCol: '#FFF1EE', baseAlpha: 0.94, isClimax: false },
  { start: 79.92, end: 81.28, zone: 'bl', text: 'ANTIOXIDANTS',           size: 46, accent: '#FF6B6B', textCol: '#FFF2F2', baseAlpha: 0.98, isClimax: true, sub: 'METABOLISM_02 // LYCOPENE_FLUX' },

  { start: 81.34, end: 82.52, zone: 'bl', text: "If I'm a tabby cat",     size: 40, accent: '#FFD466', textCol: '#FFF6DE', baseAlpha: 0.95, isClimax: false },
  { start: 82.52, end: 83.62, zone: 'bl', text: 'Then I will purr for',   size: 36, accent: '#FFD466', textCol: '#FFF6DE', baseAlpha: 0.94, isClimax: false },
  { start: 83.62, end: 84.98, zone: 'bl', text: 'your ENJOYMENT',         size: 46, accent: '#FFBA5A', textCol: '#FFF7E4', baseAlpha: 0.98, isClimax: true, sub: 'PWM_PURR: 26.5Hz_SOFT_DUTY' },

  // Zone D: 85.04s – 88.74s [底部居中 — Act IV 终句对称双瞳星尘，下一幕 Act V (88.85s) 切回普通字幕]
  { start: 85.04, end: 86.18, zone: 'bc', text: "If I'm the only God",      size: 44, accent: '#E0A8FF', textCol: '#F8F2FF', baseAlpha: 0.96, isClimax: false },
  { start: 86.18, end: 87.34, zone: 'bc', text: "Then you're the proof of", size: 38, accent: '#FFD466', textCol: '#FFF6DE', baseAlpha: 0.95, isClimax: false },
  { start: 87.34, end: 88.74, zone: 'bc', text: 'my E X I S T E N C E',     size: 50, accent: '#FFD466', textCol: '#FFF9E8', baseAlpha: 0.98, isClimax: true, sub: 'ACK_BY_YOU = TRUE_ELSE_NULL', fadeOutTail: true },
];

function drawKineticSpatialLyric(ctx, w, h, t) {
  let cue = null;
  for (let i = 0; i < KINETIC_SPATIAL_LYRIC_CUES.length; i++) {
    const c = KINETIC_SPATIAL_LYRIC_CUES[i];
    if (t >= c.start && t < c.end) {
      cue = c;
      break;
    }
  }
  if (!cue) return false;

  const dur = Math.max(0.15, cue.end - cue.start);
  const elapsed = t - cue.start;
  const frac = clamp(elapsed / dur, 0, 1);
  const punch = easeOutExpo(1 - clamp(elapsed / 0.14, 0, 1));
  const scale = 1.0 + punch * (cue.isClimax ? 0.075 : 0.052);
  const scaleX = 1.0 + frac * (cue.isClimax ? 0.028 : 0.014);

  let alpha = cue.baseAlpha * smoothstep(0.0, 0.035, elapsed);
  if (cue.fadeOutTail) {
    alpha *= 1 - smoothstep(cue.end - 0.22, cue.end, t);
  }
  if (alpha <= 0.01) return true;

  const { zone, text, size, accent, textCol, isClimax, sub = '' } = cue;
  const align = zone === 'br' ? 'right' : zone === 'bl' ? 'left' : 'center';
  const anchorX = zone === 'br' ? w * 0.942 : zone === 'bl' ? w * 0.062 : w * 0.50;
  const anchorY = zone === 'top' ? (isClimax ? 108 : 104) : h - 94;

  ctx.save();
  ctx.font = `800 ${size}px ${FONTS.mono}`;
  const textW = ctx.measureText(text).width;

  // 轻柔无框暗晕托底（零 shadowBlur，4K 极速）
  const featherCx =
    zone === 'br' ? anchorX - textW * 0.5 : zone === 'bl' ? anchorX + textW * 0.5 : anchorX;
  const featherRx = Math.min(w * 0.36, textW * 0.62 + 72);
  const featherRy = size * 0.95 + 26;
  ctx.save();
  ctx.translate(featherCx, anchorY + 4);
  ctx.scale(featherRx / featherRy, 1);
  const bgGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, featherRy);
  bgGrad.addColorStop(0.0, `rgba(4, 6, 14, ${(0.56 * alpha).toFixed(3)})`);
  bgGrad.addColorStop(0.60, `rgba(4, 6, 14, ${(0.22 * alpha).toFixed(3)})`);
  bgGrad.addColorStop(1.0, 'rgba(4, 6, 14, 0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(0, 0, featherRy, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 主体动效排版（与 LiDAR drawLidarBeatStamp 视觉语言统一）
  ctx.translate(anchorX, anchorY);
  ctx.scale(scale * scaleX, scale);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${size}px ${FONTS.mono}`;

  // 微暗底投影 + 主题色光晕重影 + 锐利主字
  ctx.fillStyle = `rgba(3, 5, 12, ${(0.78 * alpha).toFixed(3)})`;
  ctx.fillText(text, 0, 2.5);
  ctx.fillStyle = rgba(accent, (isClimax ? 0.36 : 0.24) * alpha);
  ctx.fillText(text, 0, 1.5);
  ctx.fillStyle = rgba(textCol || '#ECF8FF', 0.96 * alpha);
  ctx.fillText(text, 0, 0);

  // 1.2px 主题色渐隐下划线
  const lineY = size * 0.56;
  const lineLen = Math.min(w * 0.34, textW + 34);
  let x0 = -lineLen * 0.5;
  let x1 = lineLen * 0.5;
  if (zone === 'br') {
    x0 = -lineLen;
    x1 = 0;
  } else if (zone === 'bl') {
    x0 = 0;
    x1 = lineLen;
  }
  const g = ctx.createLinearGradient(x0, lineY, x1, lineY);
  if (zone === 'br') {
    g.addColorStop(0, rgba(accent, 0));
    g.addColorStop(0.75, rgba(accent, 0.52 * alpha));
    g.addColorStop(1, rgba(accent, 0.65 * alpha));
  } else if (zone === 'bl') {
    g.addColorStop(0, rgba(accent, 0.65 * alpha));
    g.addColorStop(0.25, rgba(accent, 0.52 * alpha));
    g.addColorStop(1, rgba(accent, 0));
  } else {
    g.addColorStop(0, rgba(accent, 0));
    g.addColorStop(0.5, rgba(accent, 0.58 * alpha));
    g.addColorStop(1, rgba(accent, 0));
  }
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, lineY);
  ctx.lineTo(x1, lineY);
  ctx.stroke();

  if (sub) {
    ctx.font = `500 11px ${FONTS.mono}`;
    ctx.fillStyle = rgba(accent, 0.58 * alpha);
    ctx.fillText(sub, 0, lineY + 14);
  }

  ctx.restore();
  return true;
}

export function drawSpatialLyricAndMicroprint(ctx, state) {
  const { w, h, t, frame, beat, act, lyric } = state;
  // V5.2 Act VI–VII LiDAR 高潮与消隐纯黑虚空段 (147.66–177.50s)、Act VII 蜂窝纯英文播放器字幕段 (177.50–192.21s) 及 Act VIII 电影落幕片尾 (192.21s+) 均由各自场景专属渲染
  if (t >= 147.66) {
    return;
  }
  // 59.38s – 88.74s 专属负空间大字号分词快跳字幕段（右下角 -> 顶部 -> 左下角 -> 底部居中），88.85s Act V 起回归底部居中常规纯英文字幕
  if (t >= 59.38 && t < 88.80) {
    drawKineticSpatialLyric(ctx, w, h, t);
    return;
  }
  if (!lyric) return;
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

  // 111.05s – 118.36s 霓虹灯牌峡谷段歌词已与 3D 霓虹灯管画面深度结合，隐藏底部重复字幕
  if (t >= 111.05 && t < 118.36) {
    return;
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
  const revealRatio = easeOutCubic(lyric.progress);
  const shown = isCleanPhraseAct
    ? fullText
    : fullText.slice(0, Math.max(1, Math.ceil(fullText.length * revealRatio)));

  // 全程纯英文字幕（已全局去除底部中文字幕）
  const hasCn = false;
  const shownCn = '';
  const baseY = h - 84;
  const cnY = baseY + 27;
  const filamentOffsetY = 22;
  const floatY = isCleanPhraseAct ? (1 - fadeIn) * 5 : Math.sin(t * 1.6) * 2.0 + (1 - fadeIn) * 8;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 测量英文宽度，用于光学托底光丝与柔羽暗晕的精准包裹
  ctx.font = `600 24px ${FONTS.mono}`;
  const engMetrics = ctx.measureText(shown);
  const contentW = engMetrics.width;
  const lyricCenterX = w * 0.5;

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
