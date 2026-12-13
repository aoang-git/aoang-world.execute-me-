/**
 * V5.0 Scene 2 — 真实 Tektronix XY 磷光示波器电子束物理引擎 + RF 射频噪声 + 鱼眼 CRT 破壁收敛
 * 特性：
 *   - 暗翠绿荧光管基底 (#050C09) + 10x8 刻度网格 + 真实 Tektronix 角标读数
 *   - 三层磷光电子束渲染（外柔晕 #16C45E + 鲜绿本体 #3BFF8A + 炽白核心 #E6FFEE）+ 2 阶确定性磷光余晖 (t-0.028s, t-0.060s)
 *   - 速度加权亮度 + 极细高速回扫丝 + 真实音频驱动的高频 RF 噪声与竖直绿色回扫伪影
 *   - 严格逐词波形编舞 (29.74s – 44.51s)：
 *       points -> DIMENSION (3D 嵌套正交环) -> circle -> CIRCUMFERENCE (1:2->2:3 李萨如) ->
 *       sine wave -> TANGENTS (解析导数切线 + RF 畸变) -> infinity (实时描绘 fisheye_crt_contours + RGB 色散) ->
 *       LIMITATIONS (RGB 扫描线 1:1 收敛为鲜活彩色鱼眼 CRT 凝视 + 异色瞳四角星芒 + 44.43s 水平偏转闪断)
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, project3D, rotate3D, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

// === 确定性 3D 星座点云种子 (Phase 1: "If I'm a set of points", 64 个黄金球面点) ===
const CONSTELLATION_N = 64;
const STAR_PTS = new Array(CONSTELLATION_N);
{
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < CONSTELLATION_N; i++) {
    const y = 1 - ((i + 0.5) / CONSTELLATION_N) * 2;
    const rShell = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const radialLayer = i < 24 ? 0.62 + hash1D(i, 4101) * 0.24 : 0.86 + hash1D(i, 4109) * 0.24;
    STAR_PTS[i] = {
      x: Math.cos(theta) * rShell * radialLayer,
      y: y * radialLayer,
      z: Math.sin(theta) * rShell * radialLayer,
      tier: i < 24 ? 0 : 1,
      seed: hash1D(i, 4127),
    };
  }
}

// === 确定性 280 颗第四面墙逃逸星尘微粒种子 (62.20–66.55s SATISFACTION 飞出曲面 CRT 玻璃前景！零 Math.random) ===
const ESCAPE_DUST_N = 280;
const ESCAPE_DUST = new Array(ESCAPE_DUST_N);
{
  const palette = ['#A56CFF', '#3CF2FF', '#FF3E9D', '#FFC94A', '#D8B4FF', '#9EF6FF'];
  for (let i = 0; i < ESCAPE_DUST_N; i++) {
    // 0: leftEye, 1: rightEye, 2: starClip, 3..5: hair/ear rim arcs
    const srcKind = i % 6;
    const angle = hash1D(i, 8101) * TAU;
    const speed = 0.22 + hash1D(i, 8111) * 0.78;
    const spawnDelay = hash1D(i, 8123) * 2.8;
    const life = 1.65 + hash1D(i, 8147) * 2.15;
    const radius = 1.15 + Math.pow(hash1D(i, 8161), 1.8) * 3.4;
    const isDiamond = hash1D(i, 8171) > 0.74;
    const color = palette[Math.floor(hash1D(i, 8179) * palette.length) % palette.length];
    ESCAPE_DUST[i] = {
      srcKind,
      angle,
      speed,
      spawnDelay,
      life,
      radius,
      isDiamond,
      color,
      phase: hash1D(i, 8191) * TAU,
      rimU: hash1D(i, 8209),
      driftBiasX: (hash1D(i, 8219) - 0.5) * 240,
      driftBiasY: -45 - hash1D(i, 8231) * 220,
    };
  }
}

/**
 * 离屏预烘焙微细 CRT 水平荧光扫描线纹理（零运行时逐行循环开销，100% 确定性）
 */
let CRT_SCANLINE_PATTERN_CANVAS = null;
function getCrtScanlineTile() {
  if (CRT_SCANLINE_PATTERN_CANVAS) return CRT_SCANLINE_PATTERN_CANVAS;
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(16, 3) : document.createElement('canvas');
  c.width = 16;
  c.height = 3;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 16, 3);
  g.fillStyle = 'rgba(0, 0, 0, 0.85)';
  g.fillRect(0, 2, 16, 1);
  g.fillStyle = 'rgba(220, 255, 240, 0.08)';
  g.fillRect(0, 0, 16, 1);
  CRT_SCANLINE_PATTERN_CANVAS = c;
  return c;
}

/**
 * 确定性预烘焙单色翡翠绿 CRT 荧光管显影底图（纯 f(img)，一次性烘焙缓存，零逐帧开销）
 * 用于 41.25–42.65s 在绿色矢量轮廓下方浮现单色磷光管余辉，使 Gemini 鱼眼面容在 RGB 上色前即清晰可辨
 */
let GREEN_PHOSPHOR_SRC = null;
let GREEN_PHOSPHOR_CANVAS = null;
function getGreenPhosphorFaceCanvas(img) {
  if (!img || !img.naturalWidth) return null;
  if (GREEN_PHOSPHOR_SRC === img && GREEN_PHOSPHOR_CANVAS) {
    return GREEN_PHOSPHOR_CANVAS;
  }
  const tw = 640;
  const th = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * tw));
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(tw, th) : document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, tw, th);

  const imgData = g.getImageData(0, 0, tw, th);
  const d = imgData.data;
  for (let y = 0; y < th; y++) {
    // 融入极细腻单色 CRT 水平扫描线调制，强化真实荧光管质感
    const scanMod = y % 2 === 0 ? 1.0 : 0.72;
    const rowOff = y * tw;
    for (let x = 0; x < tw; x++) {
      const off = (rowOff + x) * 4;
      const lum = 0.2126 * d[off] + 0.7152 * d[off + 1] + 0.0722 * d[off + 2];
      const norm = clamp((lum - 18) / 237, 0, 1);
      const shaped = Math.pow(norm, 1.15) * scanMod;
      d[off] = Math.round(shaped * 36);      // 微量暖绿高光 R
      d[off + 1] = Math.round(shaped * 255); // 纯粹 Tektronix 翠绿磷光 G
      d[off + 2] = Math.round(shaped * 124); // 冷青磷光尾韵 B
      d[off + 3] = Math.round(clamp(shaped * 1.12, 0, 1) * 255);
    }
  }
  g.putImageData(imgData, 0, 0);

  GREEN_PHOSPHOR_SRC = img;
  GREEN_PHOSPHOR_CANVAS = c;
  return c;
}

/**
 * 确定性高频 RF 噪声脉冲函数（零 Math.random，严格 f(t, idx)）
 */
function rfNoise(t, idx, seed = 9001) {
  const tick = Math.floor(t * 60);
  return (hash1D(tick * 131 + idx * 17, seed) - 0.5) * 2;
}

/**
 * 绘制暗翠绿 CRT 荧光管底面、10x8 精密刻度网格与 Tektronix 风格角落读数
 */
function drawCrtGraticuleAndReadouts(ctx, rect, t, beat, opts = {}) {
  const { cx, cy, x, y, w, h } = rect;
  const graticuleAlpha = clamp(opts.graticuleAlpha ?? 1, 0, 1);
  const phosphorBloom = clamp(opts.phosphorBloom ?? 0, 0, 1);

  // 1. 深暗翡翠黑荧光管底色（48.3–51.9s 过驱时中央泛起苍翠炽白磷光漫射）
  const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, Math.max(w, h) * 0.64);
  bg.addColorStop(0.0, '#091811');
  bg.addColorStop(0.62, '#050C09');
  bg.addColorStop(1.0, '#030705');
  ctx.fillStyle = bg;
  ctx.fillRect(x - 16, y - 16, w + 32, h + 32);

  if (phosphorBloom > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.62);
    bGrad.addColorStop(0.0, rgba('#ECFFF6', 0.62 * phosphorBloom));
    bGrad.addColorStop(0.38, rgba('#5CFFA8', 0.34 * phosphorBloom));
    bGrad.addColorStop(0.75, rgba('#1AC468', 0.14 * phosphorBloom));
    bGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bGrad;
    ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
    ctx.restore();
  }

  if (graticuleAlpha <= 0.01) return;

  // 2. 10x8 标准示波器内刻线分度网
  const padX = w * 0.06;
  const padY = h * 0.075;
  const gx0 = x + padX;
  const gy0 = y + padY;
  const gw = w - padX * 2;
  const gh = h - padY * 2;

  ctx.save();
  ctx.strokeStyle = rgba('#5CE89A', (0.14 + phosphorBloom * 0.12) * graticuleAlpha);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const lx = gx0 + (i / 10) * gw;
    ctx.moveTo(lx, gy0);
    ctx.lineTo(lx, gy0 + gh);
  }
  for (let j = 0; j <= 8; j++) {
    const ly = gy0 + (j / 8) * gh;
    ctx.moveTo(gx0, ly);
    ctx.lineTo(gx0 + gw, ly);
  }
  ctx.stroke();

  // 中央 X / Y 轴细分短刻度针（每格 5 小分度）
  ctx.strokeStyle = rgba('#82F5B4', (0.24 + phosphorBloom * 0.14) * graticuleAlpha);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  const subX = 50;
  for (let i = 0; i <= subX; i++) {
    const tx = gx0 + (i / subX) * gw;
    const tickH = i % 5 === 0 ? 5.0 : 2.6;
    ctx.moveTo(tx, cy - tickH);
    ctx.lineTo(tx, cy + tickH);
  }
  const subY = 40;
  for (let j = 0; j <= subY; j++) {
    const ty = gy0 + (j / subY) * gh;
    const tickW = j % 5 === 0 ? 5.0 : 2.6;
    ctx.moveTo(cx - tickW, ty);
    ctx.lineTo(cx + tickW, ty);
  }
  ctx.stroke();

  // 3. Tektronix 迷你示波屏角落遥测读数（30.25–30.65s 淡入，57.10–57.60s 贴屏推进前优雅淡出，杜绝边缘裁字！）
  const hudAlpha = graticuleAlpha * smoothstep(30.25, 30.65, t) * (1 - smoothstep(57.10, 57.60, t));
  if (hudAlpha > 0.01) {
    const isClamp = t >= 43.25 && t < 44.55;
    const isAcDc = t >= 44.55 && t < 48.30;
    const isDizzy = t >= 48.30 && t < 51.90;
    const isRev = t >= 51.90 && t < 55.60;
    const isChroma = t >= 55.60;
    const unlock = (t >= 39.78 && t < 44.55) || isChroma;

    let hudCol = '#65F5A4';
    if (isClamp) hudCol = '#FF6B4A';
    else if (unlock && !isChroma) hudCol = '#FFB64C';
    else if (isAcDc && t >= 44.62) hudCol = '#FFC05C';
    else if (isDizzy) hudCol = '#E6FFF4';
    else if (isRev) hudCol = '#6CEAFF';
    else if (isChroma) hudCol = '#FF6EB8';

    let topLeftTag = 'CH1 500mV~   CH2 500mV~';
    if (isAcDc && t >= 44.62) topLeftTag = 'CH1 1.00V=   CPL: DC';
    else if (isDizzy) topLeftTag = 'CH1 200mV=   INTENS: MAX';
    else if (isRev) topLeftTag = 'TIME/DIV: -2.0ms // SWEEP: REV';
    else if (isChroma) topLeftTag = 'CH1 MAG #FF3E9D  CH2 GLD #FFC94A';

    let modeTag = 'XY MODE';
    if (t >= 37.2 && t < 39.78) modeTag = 'YT 2.0ms/div';
    else if (t >= 39.78 && t < 41.00) modeTag = 'RF_UNLOCK';
    else if (t >= 41.00 && t < 43.25) modeTag = 'GAIN -> INF';
    else if (isClamp) modeTag = 'SAT_CLIP // LIMITATIONS';
    else if (isAcDc) modeTag = t >= 44.62 ? 'RECT_BRIDGE -> DC' : 'AC_COUPLE 60Hz';
    else if (isDizzy) modeTag = 'OVERDRIVE // BLOOM';
    else if (isRev) modeTag = 'REV_TIMEBASE';
    else if (isChroma) modeTag = 'PHASE_LOCK // UNITE';

    let phaseParam = '';
    if (t < 31.65) {
      phaseParam = `PTS: ${t < 30.3 ? '01' : Math.round(lerp(24, 64, smoothstep(30.32, 31.4, t)))}`;
    } else if (t < 33.5) {
      phaseParam = 'DIM: 3D ORTHO';
    } else if (t < 35.35) {
      phaseParam = 'LISSAJOUS 1:1';
    } else if (t < 37.2) {
      phaseParam = '2πr // 1:2→2:3';
    } else if (t < 39.0) {
      phaseParam = 'f0: 26.50 Hz';
    } else if (t < 40.88) {
      phaseParam = 'dy/dx TANGENT';
    } else if (t < 43.25) {
      phaseParam = 'N→∞ PHANTOM';
    } else if (isClamp) {
      phaseParam = '±V_SAT: ±0.42V';
    } else if (isAcDc) {
      const dcP = smoothstep(46.75, 47.42, t);
      const rip = Math.round(lerp(480, 12, dcP));
      phaseParam = t < 45.55 ? 'Vpk: ±5.00V AC' : `V_DC: +5.00V  RIP ${rip}mV`;
    } else if (isDizzy) {
      phaseParam = 'XY VORTEX // MAX';
    } else if (isRev) {
      const revP = clamp((t - 51.90) / 3.65, 0, 1);
      const yr = Math.round(lerp(2026, -1200, revP));
      phaseParam = yr >= 0 ? `EPOCH: +${String(yr).padStart(4, '0')} AD` : `EPOCH: -${String(Math.abs(yr)).padStart(4, '0')} BC`;
    } else {
      phaseParam = 'DUAL_HELIX -> VEC';
    }

    const thd = (0.18 + (beat?.bass || 0) * 1.45 + (unlock ? 8.4 : 0)).toFixed(2);
    const snr = (58.4 - (beat?.high || 0) * 6.2 - (unlock ? 24.5 : 0)).toFixed(1);
    const botLeft = isClamp
      ? 'SAT_CLIP  +V/-V RAIL LOCK'
      : isAcDc
        ? t >= 46.9
          ? "TRIG'D  RC_SMOOTH: LOCKED"
          : "TRIG'D  BRIDGE_DIODE: ON"
        : isDizzy
          ? 'BLOOM_SAT  BEAM: 185%'
          : isRev
            ? "TRIG'D  dt < 0  A.D → B.C"
            : isChroma
              ? 'CH1+CH2  CHROMATIC INVASION'
              : `${unlock ? 'UNLOCK' : "TRIG'D"}  THD ${thd}%  SNR ${snr}dB`;

    ctx.font = `600 10.5px ${FONTS.mono}`;
    ctx.fillStyle = rgba(isChroma ? '#FFC94A' : '#78F5AE', 0.62 * hudAlpha);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(topLeftTag, gx0 + 4, gy0 + 4);

    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(hudCol, 0.78 * hudAlpha);
    ctx.fillText(modeTag, gx0 + gw - 4, gy0 + 4);

    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(hudCol, 0.68 * hudAlpha);
    ctx.fillText(botLeft, gx0 + 4, gy0 + gh - 3);

    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(isRev ? '#94F4FF' : isClamp ? '#FF9A6C' : '#78F5AE', 0.68 * hudAlpha);
    ctx.fillText(phaseParam, gx0 + gw - 4, gy0 + gh - 3);
  }

  ctx.restore();
}

/**
 * 三层真实磷光电子束路径渲染（外绿光晕 + 鲜翠本体 + 炽白核心）
 */
function strokePhosphorPolyline(ctx, pts, opts = {}) {
  if (!pts || pts.length < 2) return;
  const {
    closed = false,
    alpha = 1,
    widthScale = 1,
    haloColor = '#16C45E',
    bodyColor = '#3BFF8A',
    coreColor = '#E6FFEE',
    ghostOnly = false,
  } = opts;
  if (alpha <= 0.01) return;

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    if (closed) ctx.closePath();
  };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (ghostOnly) {
    trace();
    ctx.strokeStyle = rgba(haloColor, 0.55 * alpha);
    ctx.lineWidth = 3.2 * widthScale;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Pass 1: 外柔光晕
  trace();
  ctx.strokeStyle = rgba(haloColor, 0.28 * alpha);
  ctx.lineWidth = 7.4 * widthScale;
  ctx.stroke();

  // Pass 2: 鲜翠磷光主体
  trace();
  ctx.strokeStyle = rgba(bodyColor, 0.86 * alpha);
  ctx.lineWidth = 2.25 * widthScale;
  ctx.stroke();

  // Pass 3: 炽白电子束芯线
  trace();
  ctx.strokeStyle = rgba(coreColor, 0.92 * alpha);
  ctx.lineWidth = 1.0 * widthScale;
  ctx.stroke();

  ctx.restore();
}

/**
 * 音频驱动的竖直绿色高压回扫伪影与水平 RF 静态毛刺（致敬 Tektronix 模拟示波器质感）
 */
function drawRfArtifacts(ctx, rect, t, beat, intensity) {
  if (intensity <= 0.02) return;
  const { x, y, w, h } = rect;
  const tick = Math.floor(t * 60);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 瞬态竖直翠绿回扫亮丝（模拟模拟示波器高频 X/Y 切换尖峰）
  const vCount = Math.floor(2 + intensity * 11);
  for (let i = 0; i < vCount; i++) {
    const hVal = hash1D(tick * 29 + i * 13, 5501);
    if (hVal > 0.42 + intensity * 0.48) continue;
    const sx = x + w * (0.08 + hash1D(tick * 19 + i * 7, 5519) * 0.84);
    const sy0 = y + h * (0.06 + hash1D(tick * 37 + i, 5527) * 0.45);
    const sy1 = sy0 + h * (0.18 + hash1D(tick * 41 + i, 5531) * 0.62);
    ctx.strokeStyle = rgba('#3BFF8A', (0.14 + intensity * 0.34) * (0.5 + 0.5 * (beat?.high || 0.3)));
    ctx.lineWidth = 0.7 + hash1D(i, 5563) * 0.9;
    ctx.beginPath();
    ctx.moveTo(sx, sy0);
    ctx.lineTo(sx, Math.min(y + h - 8, sy1));
    ctx.stroke();
  }

  // 2. 水平高频静电毛刺抖动带
  const hCount = Math.floor(1 + intensity * 5);
  for (let j = 0; j < hCount; j++) {
    const sy = y + h * (0.12 + hash1D(tick * 53 + j * 11, 5603) * 0.76);
    const sx0 = x + w * (0.05 + hash1D(tick * 23 + j, 5623) * 0.3);
    const sx1 = sx0 + w * (0.25 + hash1D(tick * 31 + j, 5639) * 0.6);
    ctx.strokeStyle = rgba('#B2FFD2', 0.16 * intensity);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const u = s / 18;
      const px = lerp(sx0, Math.min(x + w - 10, sx1), u);
      const py = sy + rfNoise(t, s + j * 31, 5651) * (4 + intensity * 12);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Phase 1 (29.74–31.65s): 中心炽绿单点 -> 30.32s 爆裂为 3D 旋转荧光星点阵列 + 高速回扫丝
 */
function renderPhase1Points(ctx, rect, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, w, h } = rect;
  const splitP = easeOutCubic(smoothstep(30.28, 31.05, t));
  const expandP = smoothstep(30.30, 31.55, t);
  const baseRadius = Math.min(w, h) * 0.37;

  // 29.74–30.35s 承接 Scene 1 29.72s 的唯一中心翠绿磷光奇点
  const singleDotA = (1 - smoothstep(30.30, 30.65, t)) * alpha;
  if (singleDotA > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const breathe = 1 + Math.sin(t * 14.0) * 0.08 + (beat?.pulse || 0) * 0.25;
    stampGlow(ctx, cx, cy, 34 * breathe, '#2BFF7A', 0.56 * singleDotA, true);
    stampGlow(ctx, cx, cy, 12 * breathe, '#E8FFF0', 0.96 * singleDotA, false);
    drawStarSpark(ctx, cx, cy, 18 * breathe, '#6EFFA8', 0.88 * singleDotA, 0);

    // 极微弱水平高频静电预览毛刺
    if (t > 29.95) {
      const preJitter = smoothstep(29.95, 30.32, t);
      ctx.strokeStyle = rgba('#3BFF8A', 0.35 * preJitter * singleDotA);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = -14; i <= 14; i++) {
        const px = cx + i * 7 * preJitter;
        const py = cy + rfNoise(t, i, 6101) * 5 * preJitter;
        if (i === -14) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  if (splitP <= 0.005) return;

  // 计算 2 阶余晖 + 主帧 3D 星座投影点
  const projectConstellation = (sampleT) => {
    const sp = easeOutCubic(smoothstep(30.28, 31.05, sampleT));
    const count = Math.floor(lerp(24, CONSTELLATION_N, smoothstep(30.34, 31.35, sampleT)));
    const ry = (sampleT - 30.28) * 0.95;
    const rx = 0.36 + Math.sin(sampleT * 0.7) * 0.14;
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const p = STAR_PTS[i];
      const rad = baseRadius * sp * (1 + (beat?.bass || 0) * 0.06);
      const rot = rotate3D(p.x * rad, p.y * rad, p.z * rad, rx, ry, 0.18);
      const pr = project3D(rot.x, rot.y, rot.z, cx, cy, 520, 480);
      const jitter = (beat?.high || 0.2) * 3.8 * sp;
      out[i] = {
        x: pr.x + rfNoise(sampleT, i, 6203) * jitter,
        y: pr.y + rfNoise(sampleT, i + 97, 6211) * jitter,
        scale: pr.scale,
        z: rot.z,
      };
    }
    return out;
  };

  const ghost2 = projectConstellation(t - 0.060);
  const ghost1 = projectConstellation(t - 0.028);
  const curr = projectConstellation(t);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 极细高速电子束回扫连丝（模拟单束电子枪在离散点间高速跳转）
  ctx.strokeStyle = rgba('#18A64E', 0.24 * splitP * alpha);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 0; i < curr.length; i++) {
    const p = curr[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  // 2. 磷光余晖残影点 (t-0.060s & t-0.028s)
  for (const [arr, gA, radScale] of [
    [ghost2, 0.16 * alpha, 0.8],
    [ghost1, 0.36 * alpha, 0.95],
  ]) {
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      const depthA = clamp(0.45 + (p.scale - 0.85) * 1.2, 0.25, 1);
      ctx.fillStyle = rgba('#22D46A', gA * depthA);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8 * p.scale * radScale, 0, TAU);
      ctx.fill();
    }
  }

  // 3. 主帧炽亮磷光点阵 + 节拍脉冲高频微丝
  for (let i = 0; i < curr.length; i++) {
    const p = curr[i];
    const depth = clamp(0.42 + (p.scale - 0.82) * 1.35, 0.3, 1.15);
    const dotR = (2.1 + (beat?.pulse || 0) * 1.1) * p.scale;
    stampGlow(ctx, p.x, p.y, dotR * 3.6, '#22E06E', 0.42 * depth * alpha, true);
    ctx.fillStyle = rgba('#E8FFF1', 0.92 * depth * alpha);
    ctx.beginPath();
    ctx.arc(p.x, p.y, dotR * 0.72, 0, TAU);
    ctx.fill();
  }

  // 偶发高频静态小须 (30.32s / 30.78s / 31.25s 鼓点)
  if (expandP > 0.1 && (beat?.pulse || 0) > 0.35) {
    drawRfArtifacts(ctx, rect, t, beat, 0.25 * (beat?.pulse || 0) * alpha);
  }

  ctx.restore();
}

/**
 * Phase 2 (31.65–33.50s): 3 组嵌套正交 3D 维度环 (XY / YZ / XZ) + 空间正交坐标轴
 * Phase 3 (33.50–35.35s): 坍缩为唯一炽白纯圆 Lissajous (1:1) + 鼓点高频径向 RF 波纹
 */
function renderPhase2And3RingsToCircle(ctx, rect, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, w, h } = rect;
  const radius = Math.min(w, h) * 0.365;
  const collapseToCircle = easeInOutCubic(smoothstep(33.48, 33.92, t));
  const segs = 128;

  const evalRing = (sampleT, ringId) => {
    const colP = easeInOutCubic(smoothstep(33.48, 33.92, sampleT));
    // 在 31.70s / 32.62s / 33.08s 拍点上平滑倾转 3D 球壳
    const beatTilt =
      smoothstep(31.66, 32.15, sampleT) * 0.55 +
      smoothstep(32.58, 33.02, sampleT) * 0.48 +
      smoothstep(33.04, 33.45, sampleT) * 0.42;
    const ry = lerp((sampleT - 31.6) * 1.15 + beatTilt, 0, colP);
    const rx = lerp(0.52 + Math.sin(sampleT * 1.2) * 0.24, 0, colP);
    const rz = lerp(0.24 * Math.cos(sampleT * 0.9), 0, colP);

    const rfKick =
      colP *
      (0.22 +
        (beat?.bass || 0) * 0.95 +
        Math.exp(-Math.pow((sampleT - 34.02) / 0.16, 2)) * 0.75 +
        Math.exp(-Math.pow((sampleT - 34.47) / 0.16, 2)) * 1.15 +
        Math.exp(-Math.pow((sampleT - 34.93) / 0.16, 2)) * 0.85);

    const pts = new Array(segs);
    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const theta = u * TAU;
      let x3 = Math.cos(theta) * radius;
      let y3 = Math.sin(theta) * radius;
      let z3 = 0;

      if (ringId === 1) {
        // YZ 正交环，坍缩时收拢回 XY 纯圆
        const rScale = lerp(0.86, 1.0, colP);
        x3 = lerp(0, Math.cos(theta), colP) * radius * rScale;
        y3 = Math.sin(theta) * radius * rScale;
        z3 = lerp(Math.cos(theta), 0, colP) * radius * rScale;
      } else if (ringId === 2) {
        // XZ 赤道环，坍缩时收拢回 XY 纯圆
        const rScale = lerp(0.72, 1.0, colP);
        x3 = Math.cos(theta) * radius * rScale;
        y3 = lerp(0, Math.sin(theta), colP) * radius * rScale;
        z3 = lerp(Math.sin(theta), 0, colP) * radius * rScale;
      }

      // 纯圆阶段叠加音乐响应的高频径向 RF 射频噪声波纹！
      if (rfKick > 0.01 && ringId === 0) {
        const harmonic =
          Math.sin(theta * 12 + sampleT * 28) * 0.45 +
          Math.cos(theta * 23 - sampleT * 42) * 0.35 +
          rfNoise(sampleT, i, 6401) * 0.55;
        const dr = harmonic * 10.5 * rfKick;
        x3 += Math.cos(theta) * dr;
        y3 += Math.sin(theta) * dr;
      }

      const rot = rotate3D(x3, y3, z3, rx, ry, rz);
      const pr = project3D(rot.x, rot.y, rot.z, cx, cy, 620, 620);
      pts[i] = { x: pr.x, y: pr.y };
    }
    return pts;
  };

  // 1. 3D 维度正交坐标轴（X / Y / Z，坍缩为纯圆时平滑淡出）
  const axisA = (1 - collapseToCircle) * alpha;
  if (axisA > 0.02) {
    const ry = (t - 31.6) * 1.15;
    const rx = 0.52 + Math.sin(t * 1.2) * 0.24;
    const rz = 0.24 * Math.cos(t * 0.9);
    const axes = [
      { v: [radius * 1.15, 0, 0], label: 'X' },
      { v: [0, -radius * 1.15, 0], label: 'Y' },
      { v: [0, 0, radius * 1.15], label: 'Z' },
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#25C968', 0.34 * axisA);
    ctx.lineWidth = 1.0;
    ctx.font = `600 10.5px ${FONTS.mono}`;
    ctx.fillStyle = rgba('#9CFFC4', 0.65 * axisA);
    for (const ax of axes) {
      const r1 = rotate3D(ax.v[0], ax.v[1], ax.v[2], rx, ry, rz);
      const r2 = rotate3D(-ax.v[0], -ax.v[1], -ax.v[2], rx, ry, rz);
      const p1 = project3D(r1.x, r1.y, r1.z, cx, cy, 620, 620);
      const p2 = project3D(r2.x, r2.y, r2.z, cx, cy, 620, 620);
      ctx.beginPath();
      ctx.moveTo(p2.x, p2.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.fillText(ax.label, p1.x + 5, p1.y - 4);
    }
    ctx.restore();
  }

  // 2. 绘制 3 环（含 2 阶余晖）；纯圆合拢后仅主环高能发光，避免重复过曝
  const ringCount = collapseToCircle > 0.96 ? 1 : 3;
  for (let r = ringCount - 1; r >= 0; r--) {
    const ringWeight = r === 0 ? 1.0 : lerp(0.76, 0.25, collapseToCircle);
    strokePhosphorPolyline(ctx, evalRing(t - 0.060, r), {
      closed: true,
      alpha: 0.16 * ringWeight * alpha,
      widthScale: 0.85,
      ghostOnly: true,
    });
    strokePhosphorPolyline(ctx, evalRing(t - 0.028, r), {
      closed: true,
      alpha: 0.34 * ringWeight * alpha,
      widthScale: 0.95,
      ghostOnly: true,
    });
    const mainPts = evalRing(t, r);
    strokePhosphorPolyline(ctx, mainPts, {
      closed: true,
      alpha: ringWeight * alpha,
      widthScale: r === 0 ? 1.05 + collapseToCircle * 0.18 : 0.88,
    });

    // 主圆周高速扫描炽白电子束头
    if (r === 0) {
      const headIdx = Math.floor(((t * 1.45) % 1) * segs);
      const hp = mainPts[headIdx];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      stampGlow(ctx, hp.x, hp.y, 18 + (beat?.pulse || 0) * 8, '#3BFF8A', 0.65 * alpha, true);
      stampGlow(ctx, hp.x, hp.y, 6, '#F2FFF7', 0.95 * alpha, false);
      ctx.restore();
    }
  }
}

/**
 * Phase 4 (35.35–37.20s): 1:2 -> 2:3 双谐波李萨如圆周编织 (CIRCUMFERENCE) + 径向 2πr 刻度
 */
function renderPhase4Circumference(ctx, rect, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, w, h } = rect;
  const rx = w * 0.35;
  const ry = h * 0.365;
  const segs = 220;

  const evalLissajous = (sampleT) => {
    // 严格在闭合整数谐波族之间做坐标加权插值：(1:1 圆) -> (1:2) -> (2:3)，保证 P(0)===P(2π) 绝无折角或直弦！
    const p12 = easeInOutCubic(smoothstep(35.35, 36.12, sampleT));
    const p23 = easeInOutCubic(smoothstep(36.18, 36.98, sampleT));
    const phase = (sampleT - 35.35) * 1.35 + Math.PI * 0.25;
    const rfAmt = (beat?.high || 0.2) * 3.0 + (beat?.pulse || 0) * 2.4;

    const pts = new Array(segs);
    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const th = u * TAU;

      // 1:1 闭合圆 (与 Phase 3 衔接)
      const x11 = Math.cos(th);
      const y11 = Math.sin(th);
      // 1:2 严格闭合 8 字谐波
      const x12 = Math.sin(th + phase);
      const y12 = Math.sin(2 * th);
      // 2:3 严格闭合双谐波编织
      const x23 = Math.sin(2 * th + phase);
      const y23 = Math.sin(3 * th);

      const xm = lerp(x11, x12, p12);
      const ym = lerp(y11, y12, p12);
      const fx = lerp(xm, x23, p23);
      const fy = lerp(ym, y23, p23);

      const jitter = rfNoise(sampleT, i, 6607) * rfAmt;
      pts[i] = {
        x: cx + fx * rx + jitter * 0.45,
        y: cy + fy * ry + jitter * 0.45,
      };
    }
    return pts;
  };

  // 外围极淡径向角度刻度环 (2πr 测绘标尺)
  ctx.save();
  ctx.strokeStyle = rgba('#3BFF8A', 0.22 * alpha);
  ctx.lineWidth = 0.9;
  const tickR = Math.min(w, h) * 0.42;
  ctx.beginPath();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    const r0 = tickR - (k % 6 === 0 ? 9 : 4);
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * tickR, cy + Math.sin(a) * tickR);
  }
  ctx.stroke();
  ctx.restore();

  // 2 阶余晖 + 主电子束
  strokePhosphorPolyline(ctx, evalLissajous(t - 0.060), { closed: true, alpha: 0.18 * alpha, ghostOnly: true });
  strokePhosphorPolyline(ctx, evalLissajous(t - 0.028), { closed: true, alpha: 0.36 * alpha, ghostOnly: true });
  const mainPts = evalLissajous(t);
  strokePhosphorPolyline(ctx, mainPts, { closed: true, alpha, widthScale: 1.02 });

  // 炽白高速扫束头 + 指数衰减尾弧
  const headIdx = Math.floor(((t * 1.15) % 1) * segs);
  const trailLen = 36;
  const trailPts = [];
  for (let k = 0; k < trailLen; k++) {
    trailPts.push(mainPts[(headIdx - k + segs) % segs]);
  }
  strokePhosphorPolyline(ctx, trailPts, {
    closed: false,
    alpha: 0.95 * alpha,
    widthScale: 1.25,
    haloColor: '#58FFA0',
    bodyColor: '#B8FFD6',
    coreColor: '#FFFFFF',
  });

  const hp = mainPts[headIdx];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  stampGlow(ctx, hp.x, hp.y, 22 + (beat?.pulse || 0) * 10, '#3BFF8A', 0.72 * alpha, true);
  stampGlow(ctx, hp.x, hp.y, 7, '#FFFFFF', 0.98 * alpha, false);
  ctx.restore();
}

/**
 * Phase 5 (37.20–39.00s): 满宽翠绿实时谐波正弦波 + 低频振铃脉冲
 * Phase 6 (39.00–40.88s): 解析导数切线 (dy/dx) + 39.8s+ 高压 RF 畸变与初次猫耳/双眸轮廓闪现
 */
function renderPhase5And6SineTangents(ctx, rect, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, x, w, h } = rect;
  const span = w * 0.86;
  const xStart = cx - span * 0.5;
  const amp = h * 0.285 * (1 + (beat?.bass || 0) * 0.14);
  const freq = 2.5;
  const segs = 180;

  const uncoilP = easeOutCubic(smoothstep(37.18, 37.62, t));
  const tangentA = smoothstep(38.98, 39.32, t) * (1 - smoothstep(40.45, 40.88, t));
  const rfSurge = smoothstep(39.75, 40.65, t);
  const ringBurst =
    Math.exp(-Math.pow((t - 37.70) / 0.18, 2)) * 0.7 +
    Math.exp(-Math.pow((t - 38.62) / 0.22, 2)) * 1.15 +
    Math.exp(-Math.pow((t - 40.47) / 0.22, 2)) * 1.25;

  const evalWaveY = (u, sampleT, includeNoise = true) => {
    const phase = (sampleT - 37.2) * 3.1;
    const th = (u - 0.5) * TAU * freq + phase;
    const env = Math.sin(u * Math.PI);
    const overtone2 = Math.sin(th * 2.0 + 0.5) * 0.14 * (0.35 + (beat?.mid || 0));
    const overtone5 = Math.sin(th * 5.0 - sampleT * 12.0) * 0.09 * ((beat?.high || 0) + ringBurst * 0.8);
    let yVal = (Math.sin(th) + overtone2 + overtone5) * amp * env;
    if (includeNoise) {
      const surgeJit = (rfSurge * 28 + ringBurst * 14) * rfNoise(sampleT, Math.floor(u * segs), 6803);
      yVal += surgeJit * env;
    }
    return cy + yVal;
  };

  const sampleSine = (sampleT) => {
    const up = easeOutCubic(smoothstep(37.18, 37.62, sampleT));
    const pts = new Array(segs + 1);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const sx = xStart + u * span;
      const sy = evalWaveY(u, sampleT, true);
      // 37.20–37.62s 从闭合李萨如环平滑展开成正弦波
      if (up < 0.999) {
        const th = u * TAU;
        const lx = cx + Math.sin(2 * th + (sampleT - 35.35) * 1.35) * w * 0.35;
        const ly = cy + Math.sin(3 * th) * h * 0.365;
        pts[i] = { x: lerp(lx, sx, up), y: lerp(ly, sy, up) };
      } else {
        pts[i] = { x: sx, y: sy };
      }
    }
    return pts;
  };

  // 2 阶余晖 + 主正弦电子束
  strokePhosphorPolyline(ctx, sampleSine(t - 0.060), { alpha: 0.16 * alpha, ghostOnly: true });
  strokePhosphorPolyline(ctx, sampleSine(t - 0.028), { alpha: 0.34 * alpha, ghostOnly: true });
  const mainPts = sampleSine(t);
  strokePhosphorPolyline(ctx, mainPts, { alpha: alpha * (1 - rfSurge * 0.32), widthScale: 1.05 });

  // 39.00–40.65s：7 道精确解析导数切线 (dy/dx) 沿波形滑动切出
  if (tangentA > 0.01) {
    const tanCount = 7;
    const du = 0.004;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < tanCount; k++) {
      const uSlide = ((k + 0.5) / tanCount + Math.sin(t * 0.85 + k) * 0.032) * 0.82 + 0.09;
      const u = clamp(uSlide, 0.08, 0.92);
      const px = xStart + u * span;
      const py = evalWaveY(u, t, false);
      const pyA = evalWaveY(u - du, t, false);
      const pyB = evalWaveY(u + du, t, false);
      const slope = (pyB - pyA) / (2 * du * span);

      const halfLen = 78 + (beat?.mid || 0) * 32;
      const dx = halfLen / Math.hypot(1, slope);
      const dy = dx * slope;

      const grad = ctx.createLinearGradient(px - dx, py - dy, px + dx, py + dy);
      grad.addColorStop(0.0, 'rgba(60, 242, 255, 0)');
      grad.addColorStop(0.5, rgba('#68FFD2', 0.84 * tangentA * alpha));
      grad.addColorStop(1.0, 'rgba(60, 242, 255, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px - dx, py - dy);
      ctx.lineTo(px + dx, py + dy);
      ctx.stroke();

      // 切点炽白磷光触点
      stampGlow(ctx, px, py, 10 + (beat?.pulse || 0) * 4, '#3BFF8A', 0.72 * tangentA * alpha, true);
      ctx.fillStyle = rgba('#FFFFFF', 0.95 * tangentA * alpha);
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 38.62s 振铃 & 39.8s+ 射频噪声与竖直回扫尖峰
  const rfVisual = clamp(ringBurst * 0.55 + rfSurge * 0.95, 0, 1.2);
  if (rfVisual > 0.05) {
    drawRfArtifacts(ctx, rect, t, beat, rfVisual * alpha);
  }
}

/**
 * 将 fisheye_crt_contours 的归一化 UV [0, 1] 映射到当前 CRT 屏幕矩形，
 * 并随镜头推进 (dollyP: 0 -> 1) 平滑收敛到与 1920x1080 全屏 cover 实图 0.00px 绝对一致！
 */
function computeContourBoxInCrt(rect, dollyP, targetZoom = 3.05, aspect = 1024 / 542) {
  const { cx, cy, w, h } = rect;
  // 40.9s (dollyP=0): 舒适嵌在曲面 CRT 玻璃内框中（清晰可见整个弯曲屏框与面板）
  const insetW = w * 0.94;
  const insetH = insetW / aspect;

  // 42.65s (dollyP=1): 精确对应 1920x1080 全屏 cover 绘制尺寸 (2040.44 x 1080) / targetZoom
  const coverH = 1080 / targetZoom;
  const coverW = coverH * aspect;

  const boxW = lerp(insetW, coverW, dollyP);
  const boxH = lerp(insetH, coverH, dollyP);
  return {
    x0: cx - boxW * 0.5,
    y0: cy - boxH * 0.5,
    boxW,
    boxH,
  };
}

/**
 * 绘制提取的 fisheye_crt_contours 真实矢量轮廓（支持渐进解锁、垂直限幅压扁、高频 RF 抖动、高速回扫丝、异色光晕与 RGB 三原色色散分裂）
 */
function renderExtractedVectorContours(ctx, rect, contours, t, beat, opts = {}) {
  if (!contours || !Array.isArray(contours.strokes) || contours.strokes.length === 0) return;
  const {
    revealRatio = 1,
    alpha = 1,
    jitterPx = 0,
    rgbSplitPx = 0,
    dollyP = 0,
    targetZoom = 3.05,
    flickerGate = 0,
    scaleY = 1,
    clampHalfH = null,
    freezeScanHead = false,
    eyeWarmupOverride = null,
    chromaDualAlpha = 0,
  } = opts;
  if (alpha <= 0.01 || revealRatio <= 0.01) return;

  const strokes = contours.strokes;
  const activeCount = Math.max(1, Math.min(strokes.length, Math.round(strokes.length * clamp(revealRatio, 0, 1))));
  const aspect = contours.aspect || 1024 / 542;
  const { x0, y0, boxW, boxH } = computeContourBoxInCrt(rect, dollyP, targetZoom, aspect);
  const { cy } = rect;
  const tick = Math.floor(t * 60);

  const mapY = (ny, dyOff, syJ) => {
    const rawY = y0 + ny * boxH + dyOff + syJ;
    const scaledY = cy + (rawY - cy) * scaleY;
    if (clampHalfH !== null) {
      return clamp(scaledY, cy - clampHalfH, cy + clampHalfH);
    }
    return scaledY;
  };

  // 高速扫描电子束头位置（沿活跃笔画循环飞驰；死寂冻结时静止）
  const scanHeadIdx = freezeScanHead ? Math.floor(activeCount * 0.42) : Math.floor(((t * 5.2) % 1) * activeCount);

  const drawPass = (dxOff, dyOff, strokeCol, lineW, passAlpha, drawRetrace = false) => {
    if (passAlpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(strokeCol, passAlpha);
    ctx.lineWidth = lineW;

    ctx.beginPath();
    for (let s = 0; s < activeCount; s++) {
      if (flickerGate > 0 && hash1D(tick * 17 + s * 29, 7307) < flickerGate) {
        continue;
      }
      const st = strokes[s];
      const pts = st.pts;
      if (!pts || pts.length < 2) continue;

      const strokeJitter = jitterPx * (0.45 + 0.55 * hash1D(tick * 11 + s * 7, 7321));
      const sxJ = strokeJitter > 0 ? rfNoise(t, s, 7331) * strokeJitter : 0;
      const syJ = strokeJitter > 0 ? rfNoise(t, s + 503, 7349) * strokeJitter * 0.65 : 0;

      const p0x = x0 + pts[0][0] * boxW + dxOff + sxJ;
      const p0y = mapY(pts[0][1], dyOff, syJ);

      ctx.moveTo(p0x, p0y);
      for (let i = 1; i < pts.length; i++) {
        const vx = x0 + pts[i][0] * boxW + dxOff + sxJ + (jitterPx > 1.2 ? rfNoise(t, s * 37 + i, 7369) * jitterPx * 0.32 : 0);
        const vy = mapY(pts[i][1], dyOff, syJ + (jitterPx > 1.2 ? rfNoise(t, s * 43 + i, 7393) * jitterPx * 0.25 : 0));
        ctx.lineTo(vx, vy);
      }
    }
    ctx.stroke();

    // 极细高速回扫跳丝（死寂冻结时关闭以显纯静轮廓）
    if (drawRetrace && !freezeScanHead) {
      ctx.strokeStyle = rgba('#1BB858', 0.14 * passAlpha);
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      for (let s = 1; s < activeCount; s += 3) {
        const a = strokes[s - 1].pts;
        const b = strokes[s].pts;
        const pA = a[a.length - 1];
        const pB = b[0];
        ctx.moveTo(x0 + pA[0] * boxW, mapY(pA[1], 0, 0));
        ctx.lineTo(x0 + pB[0] * boxW, mapY(pB[1], 0, 0));
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  // 1. 主翠绿三层磷光矢量轮廓（按镜头推进倍率补偿线宽，确保 3x 贴屏放大时依然保持极致锐利发丝质感！）
  const zoomComp = lerp(1.0, 2.35, dollyP);
  const compRgb = rgbSplitPx / lerp(1.0, 1.55, dollyP);
  drawPass(0, 0, '#14B858', 3.6 / zoomComp, 0.24 * alpha, false);
  drawPass(0, 0, '#3BFF8A', 1.45 / zoomComp, 0.88 * alpha, true);
  drawPass(0, 0, '#E8FFF2', 0.68 / zoomComp, 0.72 * alpha, false);

  // 2. 异色入侵阶段洋红/暖金边缘收敛光晕 (57.4–58.8s)
  if (chromaDualAlpha > 0.02) {
    const off = lerp(4.2, 0.7, dollyP) / zoomComp;
    drawPass(-off, -off * 0.35, PALETTE.eyeMagenta, 1.35 / zoomComp, 0.68 * chromaDualAlpha * alpha, false);
    drawPass(off, off * 0.35, PALETTE.eyeGold, 1.35 / zoomComp, 0.68 * chromaDualAlpha * alpha, false);
  }

  // 3. RGB 磷光三原色色散分裂（红偏左上 + 蓝偏右下，临近 59.40s 爆彩时点燃！）
  if (compRgb > 0.2) {
    const rgbA = clamp(rgbSplitPx / 5.5, 0.15, 0.80) * alpha;
    drawPass(-compRgb, -compRgb * 0.45, '#FF3678', 1.25 / zoomComp, rgbA * 0.76, false);
    drawPass(compRgb, compRgb * 0.45, '#3CAEFF', 1.25 / zoomComp, rgbA * 0.76, false);
  }

  // 4. 扫束热点与异色双瞳星芒预热（58.85–59.38s 死寂中仅双眸星光凌厉点燃！）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (!freezeScanHead) {
    const headStroke = strokes[scanHeadIdx];
    if (headStroke && headStroke.pts.length > 0) {
      const hp = headStroke.pts[Math.floor(headStroke.pts.length * 0.5)];
      const hx = x0 + hp[0] * boxW;
      const hy = mapY(hp[1], 0, 0);
      stampGlow(ctx, hx, hy, 16 / lerp(1, 1.6, dollyP), '#48FF96', 0.65 * alpha, true);
      stampGlow(ctx, hx, hy, 5 / lerp(1, 1.6, dollyP), '#FFFFFF', 0.92 * alpha, false);
    }
  }

  const eyeWarmup = (eyeWarmupOverride !== null ? eyeWarmupOverride : 0) * alpha;
  if (eyeWarmup > 0.02 && contours.features) {
    const { leftEye, rightEye, starClip } = contours.features;
    const flareScale = 1 / lerp(1.0, 2.15, dollyP);
    const pulseBoost = freezeScanHead ? 0 : (beat?.pulse || 0) * 8;
    if (leftEye) {
      const lx = x0 + leftEye.nx * boxW;
      const ly = mapY(leftEye.ny, 0, 0);
      const starBoost = freezeScanHead ? 1.38 : 1.0;
      stampGlow(ctx, lx, ly, 30 * starBoost * eyeWarmup * flareScale, PALETTE.eyeMagenta, 0.72 * eyeWarmup, true);
      drawStarSpark(ctx, lx, ly, (28 * starBoost + pulseBoost) * eyeWarmup * flareScale, PALETTE.eyeMagenta, 1.0 * eyeWarmup, 0.14);
    }
    if (rightEye) {
      const rx = x0 + rightEye.nx * boxW;
      const ry = mapY(rightEye.ny, 0, 0);
      const starBoost = freezeScanHead ? 1.38 : 1.0;
      stampGlow(ctx, rx, ry, 30 * starBoost * eyeWarmup * flareScale, PALETTE.eyeGold, 0.72 * eyeWarmup, true);
      drawStarSpark(ctx, rx, ry, (30 * starBoost + pulseBoost) * eyeWarmup * flareScale, PALETTE.eyeGold, 1.0 * eyeWarmup, -0.10);
    }
    if (starClip) {
      const sx = x0 + starClip.nx * boxW;
      const sy = mapY(starClip.ny, 0, 0);
      drawStarSpark(ctx, sx, sy, 15 * eyeWarmup * flareScale, '#D4F5FF', 0.72 * eyeWarmup, 0.2);
    }
  }
  ctx.restore();
}

/**
 * Stage 2B (40.88 – 44.55s): False-Breakthrough Voltage Clamp ("If I approach infinity" / "LIMITATIONS")
 *   - 40.88–42.15s: 绿色波形垂直狂涨冲向屏幕边界 (GAIN -> INF) + 高压回扫丝
 *   - 42.15–43.25s: 翠绿单色矢量猫耳/双眸鬼影 (35%–56% 笔画 + 极淡翠绿磷光底像 <=0.14) 在绿玻璃内短暂显形！
 *   - 43.25–44.51s (LIMITATIONS): 两道锐利琥珀红水平限幅轨 (+V_SAT / -V_SAT) 从上下猛砸至 ±0.42 高度，硬生生压扁轮廓与波峰！
 */
function renderStage2BInfinityAndClamp(ctx, rect, contours, rawImg, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, x, y, w, h } = rect;
  const span = w * 0.88;
  const xStart = cx - span * 0.5;
  const segs = 180;

  // 限幅轨砸落进度 (43.25s -> 43.52s 迅速猛砸，44.38 -> 44.55s 收回)
  const clampSlam = easeOutCubic(smoothstep(43.25, 43.52, t)) * (1 - smoothstep(44.38, 44.55, t));
  const halfRailLimit = lerp(h * 0.48, h * 0.21, clampSlam); // ±0.42 半高 (= ±0.21 * h)

  // 1. 40.88–42.25s 垂直狂涨增益波 (GAIN -> INF) & 43.25–44.51s 硬削顶平顶方波
  const swellP = smoothstep(40.90, 42.15, t);
  const waveVis = clamp((1 - smoothstep(42.25, 42.75, t)) + smoothstep(43.25, 43.55, t), 0, 1) * alpha;
  if (waveVis > 0.01) {
    const sampleSurgeWave = (sampleT) => {
      const swP = smoothstep(40.90, 42.15, sampleT);
      const clP = easeOutCubic(smoothstep(43.25, 43.52, sampleT)) * (1 - smoothstep(44.38, 44.55, sampleT));
      const railH = lerp(h * 0.48, h * 0.21, clP);
      const amp = lerp(h * 0.30, h * 0.52, swP) * (1 + (beat?.bass || 0) * 0.18 + clP * 0.24);
      const pts = new Array(segs + 1);
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const px = xStart + u * span;
        const th = (u - 0.5) * TAU * 3.0 + (sampleT - 40.8) * 5.2;
        const raw =
          (Math.sin(th) + 0.32 * Math.sin(th * 3.0 - sampleT * 9.0) + 0.18 * Math.cos(th * 5.0 + sampleT * 14.0)) *
          amp;
        const jit = rfNoise(sampleT, i, 7411) * (14 * (1 - clP * 0.6) + clP * 8);
        const clampedOffset = clamp(raw + jit, -railH, railH);
        pts[i] = { x: px, y: cy + clampedOffset };
      }
      return pts;
    };

    strokePhosphorPolyline(ctx, sampleSurgeWave(t - 0.045), { alpha: 0.22 * waveVis, ghostOnly: true });
    const mainPts = sampleSurgeWave(t);
    strokePhosphorPolyline(ctx, mainPts, { alpha: 0.92 * waveVis, widthScale: 1.08 });

    // 43.35–44.45s 硬削顶平顶处的琥珀热火花点
    if (clampSlam > 0.35) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 4; i < segs - 4; i += 7) {
        const p = mainPts[i];
        if (Math.abs(Math.abs(p.y - cy) - halfRailLimit) < 2.2) {
          stampGlow(ctx, p.x, p.y, 11, '#FF8C42', 0.55 * clampSlam * alpha, true);
        }
      }
      ctx.restore();
    }
  }

  // 2. 41.85–43.95s 翠绿玻璃内短暂浮现的猫耳与双眸矢量鬼影（43.25s 起被限幅轨垂直压扁至 42% 高度！）
  const ghostAppear = smoothstep(41.85, 42.35, t) * (1 - smoothstep(43.55, 44.10, t));
  if (ghostAppear > 0.01 && contours) {
    const squashY = lerp(1.0, 0.42, clampSlam);
    // 极淡单色翡翠磷光鬼影底像 (alpha <= 0.14，严格克制在绿玻璃内，绝不提前爆彩！)
    const greenGhostA = smoothstep(42.15, 42.65, t) * (1 - smoothstep(43.25, 43.70, t)) * 0.135 * alpha;
    if (greenGhostA > 0.005 && rawImg) {
      const greenCanvas = getGreenPhosphorFaceCanvas(rawImg);
      if (greenCanvas) {
        const aspect = contours.aspect || 1024 / 542;
        const { x0, y0, boxW, boxH } = computeContourBoxInCrt(rect, 0, 3.05, aspect);
        ctx.save();
        ctx.translate(0, cy);
        ctx.scale(1, squashY);
        ctx.translate(0, -cy);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = greenGhostA;
        ctx.drawImage(greenCanvas, x0, y0, boxW, boxH);
        ctx.restore();
      }
    }

    renderExtractedVectorContours(ctx, rect, contours, t, beat, {
      revealRatio: lerp(0.32, 0.56, smoothstep(41.90, 43.05, t)),
      alpha: ghostAppear * 0.92 * alpha,
      jitterPx: lerp(3.4, 1.4, smoothstep(41.90, 42.80, t)) + clampSlam * 5.2,
      rgbSplitPx: 0,
      dollyP: 0,
      targetZoom: 3.05,
      flickerGate: lerp(0.24, 0.05, smoothstep(41.90, 42.85, t)),
      scaleY: squashY,
      clampHalfH: clampSlam > 0.05 ? halfRailLimit : null,
      eyeWarmupOverride: 0,
    });
  }

  // 3. 43.25–44.51s (LIMITATIONS): 两道锐利琥珀红水平电压限幅轨 (+V_SAT / -V_SAT)
  if (clampSlam > 0.01) {
    const padX = w * 0.06;
    const gx0 = x + padX;
    const gw = w - padX * 2;
    const topY = cy - halfRailLimit;
    const botY = cy + halfRailLimit;

    ctx.save();
    // 限幅区外侧暗红警戒遮罩
    ctx.fillStyle = rgba('#3A0905', 0.42 * clampSlam * alpha);
    ctx.fillRect(x, y, w, Math.max(0, topY - y));
    ctx.fillRect(x, botY, w, Math.max(0, y + h - botY));

    // 斜向微细警戒阴影线（仅限幅区外）
    ctx.strokeStyle = rgba('#FF5238', 0.16 * clampSlam * alpha);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let sx = x - 40; sx < x + w + 40; sx += 18) {
      ctx.moveTo(sx, y);
      ctx.lineTo(sx - 24, topY);
      ctx.moveTo(sx, botY);
      ctx.lineTo(sx - 24, y + h);
    }
    ctx.stroke();

    // 两道炽亮琥珀红水平限幅光刃
    ctx.globalCompositeOperation = 'lighter';
    for (const ry of [topY, botY]) {
      ctx.strokeStyle = rgba('#FF4A2E', 0.34 * clampSlam * alpha);
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(gx0 - 6, ry);
      ctx.lineTo(gx0 + gw + 6, ry);
      ctx.stroke();

      ctx.strokeStyle = rgba('#FF9E3B', 0.94 * clampSlam * alpha);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(gx0 - 6, ry);
      ctx.lineTo(gx0 + gw + 6, ry);
      ctx.stroke();

      ctx.strokeStyle = rgba('#FFF2CC', 0.92 * clampSlam * alpha);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(gx0 - 6, ry);
      ctx.lineTo(gx0 + gw + 6, ry);
      ctx.stroke();
    }

    // 清晰等宽电压轨标签（完美置于暗红区内部，绝不遮挡波形与四角读数）
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = `700 10.5px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba('#FFB066', 0.92 * clampSlam * alpha);
    ctx.textBaseline = 'bottom';
    ctx.fillText('+V_SAT // LIMITATIONS', cx, topY - 7);
    ctx.textBaseline = 'top';
    ctx.fillText('-V_SAT // CLIP', cx, botY + 7);
    ctx.restore();
  }

  // 高压 RF 竖直回扫尖峰（增益飙升与撞击限幅轨时爆发）
  const rfLvl = clamp(swellP * 0.72 + clampSlam * 0.65, 0, 1.15);
  if (rfLvl > 0.05) {
    drawRfArtifacts(ctx, rect, t, beat, rfLvl * alpha);
  }
}

/**
 * Stage 2C-1 (44.51 – 48.32s): Live AC -> DC 桥式整流与 RC 电容滤波 ("Switch my current to AC to DC")
 *   - 44.51–45.55s: 纯净满幅交流正弦波 (±Vpk)
 *   - 45.55–46.90s: 负半周向上翻折为全波桥式整流拱波 |sin(ωt)| (45.55s & 46.47s 鼓点精准锁定)
 *   - 46.90–48.30s: RC 电容滤波将脉动拱波压平为炽亮正直流电压轨 (V_DC = +5.00V, RIPPLE: 12mV)
 */
function renderStage2C1AcToDc(ctx, rect, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, w, h } = rect;
  const span = w * 0.86;
  const xStart = cx - span * 0.5;
  const amp = h * 0.255;
  const dcTargetY = cy - amp * 0.92;
  const segs = 190;

  const foldP = easeInOutCubic(smoothstep(45.55, 46.42, t));
  const smoothP = easeInOutCubic(smoothstep(46.75, 47.42, t));
  const liveRippleMv = Math.round(lerp(480, 12, smoothP));

  // 1. 0V 基准虚线与 +5.00V DC 标尺微印
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = rgba('#5CE89A', 0.28 * alpha);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(xStart, cy);
  ctx.lineTo(xStart + span, cy);
  ctx.stroke();

  if (foldP > 0.15) {
    ctx.strokeStyle = rgba('#FFB03B', 0.34 * foldP * alpha);
    ctx.beginPath();
    ctx.moveTo(xStart, dcTargetY);
    ctx.lineTo(xStart + span, dcTargetY);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.font = `600 10px ${FONTS.mono}`;
    ctx.fillStyle = rgba('#FFD080', 0.78 * foldP * alpha);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(smoothP > 0.4 ? `V_DC = +5.00V // RIPPLE: ${liveRippleMv}mV` : 'BRIDGE_RECT // |sin(ωt)|', xStart + 4, dcTargetY - 5);

    ctx.fillStyle = rgba('#7CF5B2', 0.52 * alpha);
    ctx.textBaseline = 'top';
    ctx.fillText('0.00V GND', xStart + 4, cy + 5);
  }
  ctx.restore();

  const evalAcDcPts = (sampleT, ghostNegative = false) => {
    const fP = easeInOutCubic(smoothstep(45.55, 46.42, sampleT));
    const sP = easeInOutCubic(smoothstep(46.75, 47.42, sampleT));
    const phase = (sampleT - 44.51) * 5.4;
    const pts = new Array(segs + 1);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const px = xStart + u * span;
      const th = u * TAU * 3.0 + phase;
      const rawSin = Math.sin(th);
      if (ghostNegative) {
        // 负半周翻折前极淡残影
        pts[i] = { x: px, y: cy - rawSin * amp };
        continue;
      }
      // 负半周翻折为正全波 |sin(th)|，在 Canvas Y 中向上为正电压
      const rectVal = lerp(rawSin, Math.abs(rawSin), fP);
      // RC 电容滤波：抬升波谷形成典型充放电锯齿纹波，最终平滑收敛为 +0.92 炽亮直流水平轨
      const rcRipple = 0.92 - (1 - Math.abs(rawSin)) * lerp(0.92, 0.018, sP);
      const val = lerp(rectVal, rcRipple, sP);
      const shimmer =
        sP * (Math.sin(u * 48 + sampleT * 36) * 0.85 + rfNoise(sampleT, i, 7507) * (0.9 + (beat?.high || 0) * 2.2));
      pts[i] = { x: px, y: cy - val * amp + shimmer };
    }
    return pts;
  };

  // 翻折期间在 0V 下方留下一丝淡幽灵正弦参考线，让观众一眼看懂负半周被桥式整流翻折上去！
  const ghostRefA = foldP * (1 - smoothP) * 0.24 * alpha;
  if (ghostRefA > 0.01) {
    strokePhosphorPolyline(ctx, evalAcDcPts(t, true), {
      alpha: ghostRefA,
      widthScale: 0.75,
      haloColor: '#2AC878',
      ghostOnly: true,
    });
  }

  // 2 阶磷光余晖 + 主波形电子束
  strokePhosphorPolyline(ctx, evalAcDcPts(t - 0.055), { alpha: 0.18 * alpha, ghostOnly: true });
  strokePhosphorPolyline(ctx, evalAcDcPts(t - 0.025), { alpha: 0.36 * alpha, ghostOnly: true });
  const mainPts = evalAcDcPts(t);
  strokePhosphorPolyline(ctx, mainPts, {
    alpha,
    widthScale: 1.05 + smoothP * 0.28,
    haloColor: smoothP > 0.6 ? '#46FFA0' : '#16C45E',
    bodyColor: smoothP > 0.6 ? '#8CFFC0' : '#3BFF8A',
    coreColor: '#F4FFF9',
  });

  // 桥式整流峰顶微光珠 (45.6–47.1s) + 直流轨右侧电势箭头 (47.0–48.3s)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const headIdx = Math.floor(((t * 1.6) % 1) * segs);
  const hp = mainPts[headIdx];
  stampGlow(ctx, hp.x, hp.y, 18 + (beat?.pulse || 0) * 8, '#58FFA8', 0.72 * alpha, true);
  stampGlow(ctx, hp.x, hp.y, 6, '#FFFFFF', 0.96 * alpha, false);

  if (smoothP > 0.25) {
    const ax = xStart + span - 18;
    ctx.strokeStyle = rgba('#FFC05C', 0.65 * smoothP * alpha);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ax, cy - 3);
    ctx.lineTo(ax, dcTargetY + 4);
    ctx.moveTo(ax - 4, dcTargetY + 10);
    ctx.lineTo(ax, dcTargetY + 4);
    ctx.lineTo(ax + 4, dcTargetY + 10);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Stage 2C-2 (48.30 – 51.92s): Blinding Phosphor Overdrive & Dizzy Spiral ("And then blind my vision, so dizzy")
 *   - INTENS 狂飙至 MAX，中心炽白翠绿过曝泛滥
 *   - 3 臂加速对数眩晕螺旋 + 4 阶长余晖拖影 + 鼓点过驱核心闪爆 (48.30s / 50.15s / 51.55s)
 */
function renderStage2C2DizzyBloom(ctx, rect, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, w, h } = rect;
  const maxR = Math.min(w, h) * 0.44;
  const dt = Math.max(0, t - 48.30);
  const bloomP = smoothstep(48.32, 49.45, t) * (1 - smoothstep(51.68, 51.94, t));
  const kickSurge =
    Math.exp(-Math.pow((t - 48.32) / 0.18, 2)) * 0.7 +
    Math.exp(-Math.pow((t - 50.15) / 0.20, 2)) * 1.0 +
    Math.exp(-Math.pow((t - 51.55) / 0.18, 2)) * 0.85;

  const evalSpiralArm = (sampleT, armIdx) => {
    const sdt = Math.max(0, sampleT - 48.30);
    const spin = sdt * (3.2 + sdt * 1.15) + (armIdx * TAU) / 3;
    const segs = 130;
    const pts = new Array(segs);
    const wobble = Math.sin(sampleT * 5.2 + armIdx) * 0.08;
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1);
      // 对数螺旋 r(u) = r0 * exp(k*u)，中心致密旋转向外甩开
      const r = maxR * (0.04 + 0.96 * (Math.exp(u * 2.55) - 1) / (Math.exp(2.55) - 1));
      const theta = u * TAU * 3.15 + spin;
      const rf = rfNoise(sampleT, i + armIdx * 137, 7603) * (3.2 + bloomP * 5.5);
      pts[i] = {
        x: cx + Math.cos(theta) * (r * (1 + wobble) + rf),
        y: cy + Math.sin(theta) * (r * (1 - wobble) + rf),
      };
    }
    return pts;
  };

  // 4 阶长磷光余晖拖影（营造强烈眩晕旋转滞留感）
  const trails = [
    [0.140, 0.12],
    [0.095, 0.20],
    [0.055, 0.32],
    [0.025, 0.48],
  ];
  for (let arm = 0; arm < 3; arm++) {
    for (const [lag, gA] of trails) {
      strokePhosphorPolyline(ctx, evalSpiralArm(t - lag, arm), {
        alpha: gA * alpha,
        widthScale: 1.1 + bloomP * 0.5,
        haloColor: '#36FF96',
        ghostOnly: true,
      });
    }
    strokePhosphorPolyline(ctx, evalSpiralArm(t, arm), {
      alpha: alpha * (0.95 + kickSurge * 0.15),
      widthScale: 1.18 + bloomP * 0.45,
      haloColor: '#48FFA2',
      bodyColor: '#AEFFD6',
      coreColor: '#FFFFFF',
    });
  }

  // 炽白过曝磷光核 + 眩晕星芒闪耀
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const coreR = (68 + bloomP * 95 + kickSurge * 45) * (1 + (beat?.bass || 0) * 0.12);
  stampGlow(ctx, cx, cy, coreR * 1.45, '#52FFA6', (0.48 + bloomP * 0.34) * alpha, true);
  stampGlow(ctx, cx, cy, coreR * 0.62, '#F0FFF7', (0.76 + bloomP * 0.24) * alpha, false);
  drawStarSpark(ctx, cx, cy, 42 + bloomP * 48 + kickSurge * 28, '#DCFFEE', (0.72 + bloomP * 0.28) * alpha, dt * 1.8);
  ctx.restore();

  drawRfArtifacts(ctx, rect, t, beat, (0.35 + bloomP * 0.55) * alpha);
}

/**
 * Stage 2C-3 (51.90 – 55.62s): Negative Reverse Timebase ("Oh we can travel to A.D to B.C")
 *   - 52.02s 干脆收起过曝眩光，进入高对比冷静翠绿示波态
 *   - 垂直时基标尺与复合波形高速「从右向左」倒退！
 *   - 扫束头逆向从右向左飞驰，指数衰减磷光残影留在扫束头「右侧」，直观呈现时间倒流物理感！
 */
function renderStage2C3ReverseTimebase(ctx, rect, t, beat, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, x, y, w, h } = rect;
  const padX = w * 0.06;
  const padY = h * 0.075;
  const gx0 = x + padX;
  const gy0 = y + padY;
  const gw = w - padX * 2;
  const gh = h - padY * 2;

  const dt = Math.max(0, t - 51.90);
  const segs = 190;

  // 1. 从右向左高速倒流的垂直时间网格标尺线
  ctx.save();
  ctx.strokeStyle = rgba('#5CEEFF', 0.22 * alpha);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const u = (((i / 12) - dt * 0.58) % 1 + 1) % 1;
    const lx = gx0 + u * gw;
    ctx.moveTo(lx, gy0 + 18);
    ctx.lineTo(lx, gy0 + gh - 18);
  }
  ctx.stroke();

  // 顶部极克制逆向流向小箭头 (<<< REV)
  ctx.font = `600 9.5px ${FONTS.mono}`;
  ctx.fillStyle = rgba('#7CF4FF', 0.58 * alpha);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('◀◀◀  REV_SWEEP  dt = -2.0ms/div  ◀◀◀', cx, gy0 + 18);
  ctx.restore();

  // 2. 从右向左倒退的复合载波 + 3 阶右侧逆向余晖回波
  const evalRevWave = (sampleT, phaseOffset = 0) => {
    const sdt = sampleT - 51.90;
    const amp = h * 0.27 * (1 + (beat?.bass || 0) * 0.14);
    const pts = new Array(segs + 1);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const px = gx0 + u * gw;
      // 注意：+sdt*6.8 令波峰沿 -x 方向（右 -> 左）倒流！
      const th = u * TAU * 3.5 + sdt * 6.8 + phaseOffset;
      const carrier = Math.sin(th) * 0.72 + Math.sin(th * 2.0 - 0.6) * 0.26 + Math.cos(th * 5.0) * 0.14 * (0.4 + (beat?.mid || 0));
      const env = 0.25 + 0.75 * Math.sin(u * Math.PI);
      const jitter = rfNoise(sampleT, i, 7703) * (2.5 + (beat?.high || 0) * 4.5);
      pts[i] = { x: px, y: cy + carrier * amp * env + jitter };
    }
    return pts;
  };

  // 向右偏移的逆向相位回波残影（强视觉暗示“时间向右褪去，当前点向左倒退”）
  strokePhosphorPolyline(ctx, evalRevWave(t - 0.10, -0.45), {
    alpha: 0.14 * alpha,
    haloColor: '#2CE8D8',
    ghostOnly: true,
  });
  strokePhosphorPolyline(ctx, evalRevWave(t - 0.05, -0.22), {
    alpha: 0.30 * alpha,
    haloColor: '#2BFF8E',
    ghostOnly: true,
  });
  const mainPts = evalRevWave(t, 0);
  strokePhosphorPolyline(ctx, mainPts, {
    alpha,
    widthScale: 1.04,
    haloColor: '#16C468',
    bodyColor: '#48FFA4',
    coreColor: '#E8FFF6',
  });

  // 3. 逆向从右向左飞驰的炽白电子束扫束头 + 拖在右侧的指数衰减亮尾！
  const headU = 1 - ((dt * 1.15) % 1);
  const headIdx = clamp(Math.floor(headU * segs), 0, segs);
  const trailPts = [];
  for (let k = 0; k < 34; k++) {
    const idx = headIdx + k; // 尾迹在右侧 (+k)！
    if (idx <= segs) trailPts.push(mainPts[idx]);
  }
  if (trailPts.length >= 2) {
    strokePhosphorPolyline(ctx, trailPts, {
      alpha: 0.92 * alpha,
      widthScale: 1.25,
      haloColor: '#66F5FF',
      bodyColor: '#B8FFF0',
      coreColor: '#FFFFFF',
    });
  }

  const hp = mainPts[headIdx];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // 垂直扫描亮游标线
  ctx.strokeStyle = rgba('#76F6FF', 0.24 * alpha);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(hp.x, gy0 + 18);
  ctx.lineTo(hp.x, gy0 + gh - 18);
  ctx.stroke();

  stampGlow(ctx, hp.x, hp.y, 22 + (beat?.pulse || 0) * 10, '#4CFFE0', 0.78 * alpha, true);
  stampGlow(ctx, hp.x, hp.y, 6.5, '#FFFFFF', 0.98 * alpha, false);
  ctx.restore();
}

/**
 * Stage 2C-4 & 2D-Freeze (55.60 – 59.42s): Chromatic Invasion ("And we can unite so deeply") -> 0.4s Silence Freeze!
 *   - 55.60–57.55s: 26 秒单色绿首次破界！CH1 电光洋红 (#FF3E9D) 与 CH2 暖金 (#FFC94A) 侵入绿屏，缠绕成紧绷双螺旋 8 字谐振结！
 *   - 57.35–58.70s: 随镜头加速推近至 3.05x，三色电子束崩解收敛为 362 条 fisheye_crt_contours + 单色翡翠磷光底像！
 *   - 59.00–59.35s (真实 0.40s 死寂空拍): 全部抖动与噪点绝对冻结，362 条翠绿矢量轮廓屏息凝固，仅洋红与暖金双瞳四角星芒在暗玻璃中凌厉点燃！
 */
function renderStage2C4AndSilenceFreeze(ctx, rect, contours, rawImg, t, beat, dollyP, targetZoom, alpha = 1) {
  if (alpha <= 0.01) return;
  const { cx, cy, w, h } = rect;

  // 1. 55.60–57.65s: 洋红 + 暖金双螺旋 / 8 字谐振结（随 57.35s 轮廓浮现优雅融散）
  const helixFade = smoothstep(55.60, 55.95, t) * (1 - smoothstep(57.25, 57.78, t)) * alpha;
  if (helixFade > 0.01) {
    const dt = Math.max(0, t - 55.60);
    const uniteP = easeInOutCubic(smoothstep(55.60, 57.35, t));
    const pulseHit =
      Math.exp(-Math.pow((t - 56.17) / 0.14, 2)) +
      Math.exp(-Math.pow((t - 56.62) / 0.14, 2)) +
      Math.exp(-Math.pow((t - 57.07) / 0.14, 2));
    const rx = w * lerp(0.37, 0.31, uniteP) * (1 + pulseHit * 0.07);
    const ry = h * lerp(0.34, 0.36, uniteP) * (1 + pulseHit * 0.07);
    const segs = 200;

    const evalHelix = (sampleT, channel) => {
      const uP = easeInOutCubic(smoothstep(55.60, 57.35, sampleT));
      const ph = (sampleT - 55.60) * 3.4;
      const sep = lerp(w * 0.11, 0, uP); // 最初左右分立入侵，随后向中心死死缠绕合一！
      const pts = new Array(segs);
      for (let i = 0; i < segs; i++) {
        const u = i / segs;
        const th = u * TAU;
        let fx, fy;
        if (channel === 'mag') {
          fx = Math.sin(th + ph) * rx - sep;
          fy = Math.sin(2 * th + ph * 0.5) * ry;
        } else if (channel === 'gold') {
          fx = Math.sin(th + ph + Math.PI * 0.65) * rx + sep;
          fy = Math.sin(2 * th - ph * 0.5 + 0.4) * ry;
        } else {
          // 退居辅助的翡翠谐波桥
          fx = Math.sin(2 * th + ph * 0.8) * rx * 0.85;
          fy = Math.sin(3 * th) * ry * 0.85;
        }
        const rf = rfNoise(sampleT, i + (channel === 'mag' ? 11 : 79), 7817) * (2.6 + pulseHit * 6.5);
        pts[i] = { x: cx + fx + rf, y: cy + fy + rf * 0.7 };
      }
      return pts;
    };

    // 退场翠绿通道
    strokePhosphorPolyline(ctx, evalHelix(t, 'green'), {
      closed: true,
      alpha: 0.42 * (1 - uniteP * 0.5) * helixFade,
      widthScale: 0.9,
    });

    // CH1 电光洋红 (#FF3E9D) 及其磷光余晖
    strokePhosphorPolyline(ctx, evalHelix(t - 0.032, 'mag'), {
      closed: true,
      alpha: 0.36 * helixFade,
      haloColor: PALETTE.eyeMagenta,
      ghostOnly: true,
    });
    const magPts = evalHelix(t, 'mag');
    strokePhosphorPolyline(ctx, magPts, {
      closed: true,
      alpha: 0.96 * helixFade,
      widthScale: 1.12 + pulseHit * 0.25,
      haloColor: '#D81B78',
      bodyColor: PALETTE.eyeMagenta,
      coreColor: '#FFE2F2',
    });

    // CH2 暖琥珀金 (#FFC94A) 及其磷光余晖
    strokePhosphorPolyline(ctx, evalHelix(t - 0.032, 'gold'), {
      closed: true,
      alpha: 0.36 * helixFade,
      haloColor: PALETTE.eyeGold,
      ghostOnly: true,
    });
    const goldPts = evalHelix(t, 'gold');
    strokePhosphorPolyline(ctx, goldPts, {
      closed: true,
      alpha: 0.96 * helixFade,
      widthScale: 1.12 + pulseHit * 0.25,
      haloColor: '#D98E1A',
      bodyColor: PALETTE.eyeGold,
      coreColor: '#FFF8DF',
    });

    // 双通道追逐扫束头
    const headA = magPts[Math.floor(((dt * 1.45) % 1) * segs)];
    const headB = goldPts[Math.floor(((dt * 1.45 + 0.5) % 1) * segs)];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, headA.x, headA.y, 24 + pulseHit * 12, PALETTE.eyeMagenta, 0.85 * helixFade, true);
    drawStarSpark(ctx, headA.x, headA.y, 18 + pulseHit * 12, '#FFD6EC', 0.92 * helixFade, dt * 2.2);
    stampGlow(ctx, headB.x, headB.y, 24 + pulseHit * 12, PALETTE.eyeGold, 0.85 * helixFade, true);
    drawStarSpark(ctx, headB.x, headB.y, 18 + pulseHit * 12, '#FFF4D0', 0.92 * helixFade, -dt * 2.2);
    ctx.restore();
  }

  // 2. 57.25 – 59.42s: 362 条矢量轮廓高速锁定 + 翡翠荧光底像显影 + 59.00–59.35s 0.4s 绝对死寂凝视！
  if (t >= 57.25 && contours) {
    const silenceFreeze = smoothstep(58.94, 59.02, t) * (1 - smoothstep(59.35, 59.42, t));
    const isFrozen = silenceFreeze > 0.5;
    const contourIn = smoothstep(57.25, 57.65, t);
    const revealP = easeOutCubic(clamp((t - 57.25) / 1.40, 0, 1));
    const revealRatio = lerp(0.18, 1.0, revealP);

    // 单色翡翠绿荧光底像 (57.75 -> 58.95s 升至 0.29，在 59.0–59.35s 死寂中屏息维持清晰面容)
    const greenFluoroA = smoothstep(57.75, 58.90, t) * 0.29 * alpha;
    if (greenFluoroA > 0.005 && rawImg) {
      const greenCanvas = getGreenPhosphorFaceCanvas(rawImg);
      if (greenCanvas) {
        const aspect = contours.aspect || 1024 / 542;
        const { x0, y0, boxW, boxH } = computeContourBoxInCrt(rect, dollyP, targetZoom, aspect);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = greenFluoroA;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(greenCanvas, x0, y0, boxW, boxH);
        ctx.restore();
      }
    }

    const jitterPx = isFrozen
      ? 0
      : lerp(4.8, 0.25, smoothstep(57.25, 58.75, t)) * (1 - silenceFreeze) +
        (beat?.pulse || 0) * (1 - revealP) * 1.8;

    // 59.30–59.42s 爆彩前一瞬间预启动 RGB 色散分裂！
    const rgbSplitPx = smoothstep(59.28, 59.40, t) * 4.2;
    const chromaDualAlpha = smoothstep(57.30, 57.95, t) * (1 - smoothstep(58.75, 59.02, t));
    const eyeIgnite = smoothstep(58.82, 59.10, t);

    renderExtractedVectorContours(ctx, rect, contours, t, beat, {
      revealRatio,
      alpha: contourIn * alpha,
      jitterPx,
      rgbSplitPx,
      dollyP,
      targetZoom,
      flickerGate: (1 - smoothstep(57.25, 57.85, t)) * 0.16,
      freezeScanHead: isFrozen,
      eyeWarmupOverride: eyeIgnite,
      chromaDualAlpha,
    });

    // 57.3–58.75s RF 电流回扫，58.92s 彻底静默（0.4s 死寂无一丝噪点！）
    const rfTail = (1 - smoothstep(58.25, 58.92, t)) * contourIn * (0.55 + (beat?.pulse || 0) * 0.4);
    if (rfTail > 0.03) {
      drawRfArtifacts(ctx, rect, t, beat, rfTail * alpha);
    }
  }
}

/**
 * 曲面 CRT 内部主渲染入口（由 lonelyWorkbench.js 在曲面玻璃裁剪区内调用，完整覆盖 29.74s – 59.85s）
 */
export function drawOscilloscopeScreen(ctx, rect, state, opts = {}) {
  const { t, beat, assets } = state;
  const { dollyP = 0, targetZoom = 3.05, phosphorFlood = 0 } = opts;
  const contours = assets?.fisheye_crt_contours || null;
  const rawImg = assets?.gemini_fisheye_crt_img || null;

  // 1. 暗翠绿荧光管基底 + 10x8 分度网格（随 58.15–58.85s 贴屏锁定淡出）
  const graticuleA = 1 - smoothstep(58.15, 58.85, t);
  drawCrtGraticuleAndReadouts(ctx, rect, t, beat, {
    graticuleAlpha: graticuleA,
    phosphorBloom: phosphorFlood,
  });

  // 2. Stage 2A (29.74 – 41.00s) — 100% 保留已批准 24/24 的经典波形编舞！
  // Phase 1: 29.74 – 31.65s ("If I'm a set of points")
  const p1A = 1 - smoothstep(31.55, 31.88, t);
  if (p1A > 0.01) {
    renderPhase1Points(ctx, rect, t, beat, p1A);
  }

  // Phase 2 & 3: 31.65 – 35.35s ("DIMENSION" -> "If I'm a circle")
  const p23A = smoothstep(31.55, 31.88, t) * (1 - smoothstep(35.28, 35.52, t));
  if (p23A > 0.01) {
    renderPhase2And3RingsToCircle(ctx, rect, t, beat, p23A);
  }

  // Phase 4: 35.35 – 37.20s ("CIRCUMFERENCE")
  const p4A = smoothstep(35.28, 35.52, t) * (1 - smoothstep(37.16, 37.38, t));
  if (p4A > 0.01) {
    renderPhase4Circumference(ctx, rect, t, beat, p4A);
  }

  // Phase 5 & 6: 37.20 – 40.88s ("sine wave" -> "TANGENTS" + RF glitch)
  const p56A = smoothstep(37.16, 37.38, t) * (1 - smoothstep(40.78, 41.05, t));
  if (p56A > 0.01) {
    renderPhase5And6SineTangents(ctx, rect, t, beat, p56A);
  }

  // 39.85 – 40.88s: 切线畸变中初次浮现诡谲的猫耳与双眸绿线轮廓鬼影
  if (t >= 39.85 && t < 40.92 && contours) {
    const ghostP = smoothstep(39.85, 40.75, t);
    renderExtractedVectorContours(ctx, rect, contours, t, beat, {
      revealRatio: lerp(0.08, 0.24, ghostP),
      alpha: ghostP * 0.72,
      jitterPx: lerp(7.5, 4.2, ghostP),
      rgbSplitPx: 0,
      dollyP: 0,
      targetZoom,
      flickerGate: lerp(0.45, 0.18, ghostP),
      eyeWarmupOverride: 0,
    });
  }

  // 3. Stage 2B (40.88 – 44.55s): 假突破增益狂飙 -> 绿玻璃猫耳鬼影 -> 琥珀红电压限幅猛砸！
  const p2bA = smoothstep(40.82, 41.05, t) * (1 - smoothstep(44.45, 44.62, t));
  if (p2bA > 0.01) {
    renderStage2BInfinityAndClamp(ctx, rect, contours, rawImg, t, beat, p2bA);
  }

  // 4. Stage 2C-1 (44.51 – 48.32s): AC -> 全波桥式整流 -> RC 平滑直流轨
  const p2c1A = smoothstep(44.48, 44.66, t) * (1 - smoothstep(48.20, 48.38, t));
  if (p2c1A > 0.01) {
    renderStage2C1AcToDc(ctx, rect, t, beat, p2c1A);
  }

  // 5. Stage 2C-2 (48.30 – 51.92s): 致盲磷光过驱 + 对数眩晕螺旋
  const p2c2A = smoothstep(48.22, 48.42, t) * (1 - smoothstep(51.84, 52.04, t));
  if (p2c2A > 0.01) {
    renderStage2C2DizzyBloom(ctx, rect, t, beat, p2c2A);
  }

  // 6. Stage 2C-3 (51.90 – 55.62s): 负向逆时基 A.D -> B.C 右向左扫束
  const p2c3A = smoothstep(51.86, 52.04, t) * (1 - smoothstep(55.52, 55.72, t));
  if (p2c3A > 0.01) {
    renderStage2C3ReverseTimebase(ctx, rect, t, beat, p2c3A);
  }

  // 7. Stage 2C-4 & 2D-Freeze (55.60 – 59.42s): 洋红/暖金异色入侵 -> 362 轮廓锁定 -> 0.4s 死寂星瞳凝视！
  const p2c4A = smoothstep(55.52, 55.72, t);
  if (p2c4A > 0.01) {
    renderStage2C4AndSilenceFreeze(ctx, rect, contours, rawImg, t, beat, dollyP, targetZoom, p2c4A);
  }

  // 8. 轻质 CRT 水平荧光扫描线叠层（在 58.2s+ 贴屏推进时增强，无缝衔接 59.40s 全彩鱼眼 CRT）
  const scanA = 0.04 + smoothstep(57.85, 59.10, t) * 0.085;
  const tile = getCrtScanlineTile();
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    ctx.save();
    ctx.globalAlpha = scanA;
    ctx.fillStyle = pat;
    ctx.fillRect(rect.x - 10, rect.y - 10, rect.w + 20, rect.h + 20);
    ctx.restore();
  }
}

/**
 * 绘制 62.20–66.55s 逃逸出曲面 CRT 玻璃前景的 280 颗星尘微粒与菱形星 glint（物理打破第四面墙深度平面！）
 */
function drawEscapingForegroundStardust(ctx, w, h, t, beat, drawX, drawY, drawW, drawH, feat, peakSurge) {
  const escapeEnv = smoothstep(62.18, 63.15, t) * (1 - smoothstep(66.48, 66.58, t));
  if (escapeEnv <= 0.01) return;

  const dt = Math.max(0, t - 62.18);
  const progressRamp = smoothstep(62.20, 65.87, t);
  const activeN = Math.floor(lerp(85, ESCAPE_DUST_N, progressRamp));

  const lx = drawX + feat.leftEye.nx * drawW;
  const ly = drawY + feat.leftEye.ny * drawH;
  const rx = drawX + feat.rightEye.nx * drawW;
  const ry = drawY + feat.rightEye.ny * drawH;
  const sx = drawX + feat.starClip.nx * drawW;
  const sy = drawY + feat.starClip.ny * drawH;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < activeN; i++) {
    const p = ESCAPE_DUST[i];
    // 确定性周期循环，保证任意帧号 seek 100% 比特一致
    const localAge = (dt + p.spawnDelay) % p.life;
    const u = localAge / p.life; // 0 -> 1 离开屏幕向前漂浮

    // 确定粒子从双眸 / 星饰 / 发丝光弧溢出
    let ox, oy;
    if (p.srcKind === 0) {
      ox = lx + Math.cos(p.angle) * 24;
      oy = ly + Math.sin(p.angle) * 20;
    } else if (p.srcKind === 1) {
      ox = rx + Math.cos(p.angle) * 24;
      oy = ry + Math.sin(p.angle) * 20;
    } else if (p.srcKind === 2) {
      ox = sx + Math.cos(p.angle) * 32;
      oy = sy + Math.sin(p.angle) * 26;
    } else {
      // 沿鱼眼人物发际与猫耳两侧弧线逸出
      const arcA = lerp(-Math.PI * 0.92, Math.PI * 0.18, p.rimU);
      ox = w * 0.5 + Math.cos(arcA) * w * 0.31;
      oy = h * 0.46 + Math.sin(arcA) * h * 0.36;
    }

    // 透视深度放大 + 优雅外飘轨迹（仿佛飘出玻璃来到观众眼前！）
    const travel = easeOutCubic(u) * (160 + p.speed * 390) * (1 + peakSurge * 0.28);
    const curlX = Math.sin(u * 4.2 + p.phase + t * 1.4) * 38 * u;
    const curlY = Math.cos(u * 3.5 + p.phase) * 26 * u;
    const px = ox + Math.cos(p.angle) * travel + p.driftBiasX * u + curlX;
    const py = oy + Math.sin(p.angle) * travel * 0.85 + p.driftBiasY * u + curlY;

    if (px < -40 || px > w + 40 || py < -40 || py > h + 40) continue;

    const fade = Math.sin(u * Math.PI) * escapeEnv;
    const twinkle = 0.58 + 0.42 * Math.sin(t * 5.2 + p.phase * 2.0);
    const alpha = clamp(fade * twinkle * (0.68 + progressRamp * 0.32 + peakSurge * 0.25), 0, 1);
    if (alpha < 0.025) continue;

    // 越靠近镜头（u 越大），微粒与星芒略微放大形成真实前景景深
    const depthScale = 0.65 + u * 1.15;
    const rad = p.radius * depthScale;

    if (p.isDiamond && rad > 1.8) {
      drawStarSpark(ctx, px, py, rad * 4.8, p.color, alpha * 0.92, p.phase + t * 0.4);
    } else {
      stampGlow(ctx, px, py, rad * 3.2, p.color, alpha * 0.52, true);
      ctx.fillStyle = rgba('#FFFFFF', alpha * 0.92);
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.58, 0, TAU);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Stage 2D (59.35 – 66.65s): 01:00 Chorus 1 第四面墙破壁高潮 — RGB 收敛爆发为全彩鲜活鱼眼 CRT 凝视！
 *   - 59.35–59.75s: RGB 三原色扫描线 0.00px 严丝合缝收敛为全彩 gemini_fisheye_crt.jpg！
 *   - 59.40–62.20s (STIMULATIONS): 温暖琥珀玫红泛光、鼓点锁定的异色星瞳衍射芒、细微桶形呼吸与峰值 RGB 边彩！
 *   - 62.20–66.55s (SATISFACTION): 280 颗前景紫/青/洋红/金星尘逸出曲面玻璃飘向观众，冲向 65.87s 音轨峰值！
 *   - 66.54–66.65s: 锐利 CRT 水平偏转闪断切入 Act III！
 */
export function renderFisheyeCrtClimax(ctx, state) {
  const { w, h, t, beat, assets } = state;
  if (t < 59.34) return;

  const img = assets?.gemini_fisheye_crt_img || null;
  const contours = assets?.fisheye_crt_contours || null;

  // RGB 收敛爆发进度 (59.35s -> 59.76s)
  const convergeP = smoothstep(59.35, 59.76, t);
  const imgAlpha = easeOutCubic(smoothstep(59.35, 59.72, t));

  // 真实 01:00 Chorus 1 鼓点脉冲群 (STIMULATIONS: 59.40, 59.85, 61.25, 62.17 | SATISFACTION: 63.10, 64.02, 64.95, 65.87)
  const chorusKick =
    Math.exp(-Math.pow((t - 59.40) / 0.13, 2)) * 1.15 +
    Math.exp(-Math.pow((t - 59.85) / 0.12, 2)) * 0.92 +
    Math.exp(-Math.pow((t - 60.32) / 0.11, 2)) * 0.65 +
    Math.exp(-Math.pow((t - 61.25) / 0.12, 2)) * 0.95 +
    Math.exp(-Math.pow((t - 62.17) / 0.13, 2)) * 1.12 +
    Math.exp(-Math.pow((t - 63.10) / 0.12, 2)) * 0.85 +
    Math.exp(-Math.pow((t - 64.02) / 0.12, 2)) * 0.88 +
    Math.exp(-Math.pow((t - 64.95) / 0.12, 2)) * 0.92 +
    Math.exp(-Math.pow((t - 65.87) / 0.15, 2)) * 1.28;
  const peakSurge = Math.exp(-Math.pow((t - 65.87) / 0.32, 2));

  // 1. 计算实图 1:1 cover 基准矩形 + STIMULATIONS 推进呼吸 (1.00->1.055) -> SATISFACTION 舒缓光学回拉 (1.055->1.022)
  const pushP = easeInOutCubic(clamp((t - 59.40) / 2.80, 0, 1));
  const easeBackP = easeInOutCubic(clamp((t - 62.20) / 4.20, 0, 1));
  const baseBreath = lerp(1.0, 1.055, pushP) - easeBackP * 0.032;
  const liveScale = baseBreath + chorusKick * 0.0085 + Math.sin((t - 59.40) * 1.65) * 0.006 * pushP;
  const dt = Math.max(0, t - 59.40);
  const swayX = Math.sin(dt * 1.35) * 5.2 * pushP + rfNoise(t, 11, 8801) * chorusKick * 2.2;
  const swayY = Math.cos(dt * 1.05) * 3.4 * pushP + rfNoise(t, 29, 8807) * chorusKick * 1.8;

  const aspect = img ? img.naturalWidth / Math.max(1, img.naturalHeight) : contours?.aspect || 1024 / 542;
  const baseH = h;
  const baseW = baseH * aspect;
  const drawW = baseW * liveScale;
  const drawH = baseH * liveScale;
  const drawX = (w - drawW) * 0.5 + swayX;
  const drawY = (h - drawH) * 0.5 + swayY;

  ctx.save();

  // 2. 绘制全彩高光鱼眼 CRT 原画 (gemini_fisheye_crt.jpg)
  if (img && imgAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = imgAlpha;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    // 59.35–59.78s 爆彩收敛色散 + 重拍峰值的怀旧 RGB 微边彩
    const fringe = clamp((1 - convergeP) * 1.0 + Math.max(0, chorusKick - 0.55) * 0.42, 0, 1) * imgAlpha;
    if (fringe > 0.02) {
      const fOff = fringe * 9.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fringe * 0.22;
      ctx.drawImage(img, drawX - fOff, drawY - fOff * 0.32, drawW, drawH);
      ctx.drawImage(img, drawX + fOff, drawY + fOff * 0.32, drawW, drawH);
      ctx.restore();
    }
  }

  // 3. 59.35–59.84s RGB 矢量轮廓收敛余辉（与实图 0.00px 严丝合缝融合后丝滑隐去）
  const contourFade = (1 - smoothstep(59.42, 59.84, t)) * smoothstep(59.34, 59.40, t);
  if (contours && contourFade > 0.01) {
    const rgbOff = lerp(8.0, 0, convergeP);
    const drawOverlayStrokes = (ox, oy, col, lw, a) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let s = 0; s < contours.strokes.length; s++) {
        const pts = contours.strokes[s].pts;
        if (!pts || pts.length < 2) continue;
        ctx.moveTo(drawX + pts[0][0] * drawW + ox, drawY + pts[0][1] * drawH + oy);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(drawX + pts[i][0] * drawW + ox, drawY + pts[i][1] * drawH + oy);
        }
      }
      ctx.stroke();
      ctx.restore();
    };
    drawOverlayStrokes(0, 0, '#3BFF8A', 2.2, 0.72 * contourFade);
    drawOverlayStrokes(-rgbOff, -rgbOff * 0.4, '#FF3E9D', 1.8, 0.66 * contourFade);
    drawOverlayStrokes(rgbOff, rgbOff * 0.4, '#3CF2FF', 1.8, 0.66 * contourFade);
  }

  // 4. 精准锁定提取坐标的异色双瞳 4-Point 星芒衍射爆发 (✦) + 顶部星饰闪耀！
  const feat = contours?.features || {
    leftEye: { nx: 0.3887, ny: 0.6843 },
    rightEye: { nx: 0.5969, ny: 0.4223 },
    starClip: { nx: 0.6459, ny: 0.0664 },
  };
  const eyeFlarePower = imgAlpha * (0.68 + (beat?.mid || 0.3) * 0.35 + chorusKick * 0.52);
  if (eyeFlarePower > 0.02) {
    const lx = drawX + feat.leftEye.nx * drawW;
    const ly = drawY + feat.leftEye.ny * drawH;
    const rx = drawX + feat.rightEye.nx * drawW;
    const ry = drawY + feat.rightEye.ny * drawH;
    const sx = drawX + feat.starClip.nx * drawW;
    const sy = drawY + feat.starClip.ny * drawH;

    const rotWobble = Math.sin(t * 2.2) * 0.09;
    drawStarSpark(ctx, lx, ly, 44 + chorusKick * 26 + (beat?.mid || 0) * 14, PALETTE.eyeMagenta, 0.88 * eyeFlarePower, 0.14 + rotWobble);
    drawStarSpark(ctx, rx, ry, 46 + chorusKick * 28 + (beat?.mid || 0) * 14, PALETTE.eyeGold, 0.90 * eyeFlarePower, -0.10 - rotWobble);
    drawStarSpark(ctx, sx, sy, 26 + chorusKick * 16, '#DCEEFF', 0.68 * eyeFlarePower, 0.22);
  }

  // 5. 59.40–66.45s 沿凸面 CRT 玻璃外圈的温暖琥珀玫红泛光与柔和镜面弧光扫映（绝不在面庞正中画圆！）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warmBreath = (0.78 + 0.22 * Math.sin(dt * 2.1) + chorusKick * 0.22) * imgAlpha;
  // 右上凸面玻璃暖琥珀高光弧
  const glassArc = ctx.createRadialGradient(w * 0.85, h * 0.10, 18, w * 0.80, h * 0.16, w * 0.32);
  glassArc.addColorStop(0.0, rgba('#FFE5BF', 0.16 * warmBreath));
  glassArc.addColorStop(0.45, rgba('#FF8EB8', 0.065 * warmBreath));
  glassArc.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glassArc;
  ctx.fillRect(0, 0, w, h);

  // 左下暗框边缘柔和玫红暖反光
  const lowerGlow = ctx.createRadialGradient(w * 0.12, h * 0.88, 20, w * 0.16, h * 0.84, w * 0.34);
  lowerGlow.addColorStop(0.0, rgba('#FF52A8', 0.12 * warmBreath));
  lowerGlow.addColorStop(0.5, rgba('#FFB870', 0.045 * warmBreath));
  lowerGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lowerGlow;
  ctx.fillRect(0, 0, w, h);

  // 59.40s 爆彩瞬间 0.38s 暖白脉冲
  const dropFlash = Math.exp(-Math.pow((t - 59.43) / 0.16, 2));
  if (dropFlash > 0.02) {
    const fGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.65);
    fGrad.addColorStop(0.0, rgba('#FFF3E0', 0.28 * dropFlash));
    fGrad.addColorStop(0.5, rgba('#FF7EB8', 0.14 * dropFlash));
    fGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fGrad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 6. 真实曲面 CRT 玻璃光学扫描线层 (alpha ~0.11) — 位于逃逸星尘下方，营造玻璃景深分层！
  const tile = getCrtScanlineTile();
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    ctx.save();
    ctx.globalAlpha = 0.11 * imgAlpha;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 右下深色 CRT 边框克制硬件标号（完整留白不裁切）
  const stampA = smoothstep(59.85, 60.35, t) * (1 - smoothstep(66.40, 66.52, t));
  if (stampA > 0.02) {
    ctx.save();
    ctx.translate(w - 62, h - 106);
    ctx.rotate(-0.42);
    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba('#FFD7A3', 0.50 * stampA);
    ctx.fillText('CH_LIMIT // GLASS_CLIP', 0, 0);
    ctx.restore();
  }

  // 7. 62.20–66.55s (SATISFACTION): 280 颗紫/青/洋红/金星尘与菱形星光从双眸与发丝逸出，飘浮于曲面玻璃「前方」！
  drawEscapingForegroundStardust(ctx, w, h, t, beat, drawX, drawY, drawW, drawH, feat, peakSurge);

  // 8. 66.54–66.65s 锐利 CRT 水平偏转闪断转场（干净利落切入 Act III）
  if (t >= 66.54) {
    const flashP = clamp((t - 66.54) / 0.11, 0, 1);
    const collapseH = Math.max(3, h * (1 - easeOutCubic(flashP) * 0.96));
    const barH = (h - collapseH) * 0.5;

    ctx.fillStyle = '#04050B';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cy = h * 0.5;
    const beamH = lerp(6, 2.2, flashP);
    const fGrad = ctx.createLinearGradient(0, cy - 32, 0, cy + 32);
    fGrad.addColorStop(0.0, 'rgba(60, 242, 255, 0)');
    fGrad.addColorStop(0.5, rgba('#E8FFF5', 0.95));
    fGrad.addColorStop(1.0, 'rgba(60, 242, 255, 0)');
    ctx.fillStyle = fGrad;
    ctx.fillRect(0, cy - 32, w, 64);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, cy - beamH * 0.5, w, beamH);
    drawStarSpark(ctx, w * 0.5, cy, lerp(36, 98, flashP), '#A8FFE0', 0.96, 0);
    ctx.restore();
  }

  ctx.restore();
}
