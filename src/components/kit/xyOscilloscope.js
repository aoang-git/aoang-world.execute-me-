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

  // 1. 深暗翡翠黑荧光管底色
  const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, Math.max(w, h) * 0.64);
  bg.addColorStop(0.0, '#091811');
  bg.addColorStop(0.62, '#050C09');
  bg.addColorStop(1.0, '#030705');
  ctx.fillStyle = bg;
  ctx.fillRect(x - 16, y - 16, w + 32, h + 32);

  if (graticuleAlpha <= 0.01) return;

  // 2. 10x8 标准示波器内刻线分度网
  const padX = w * 0.06;
  const padY = h * 0.075;
  const gx0 = x + padX;
  const gy0 = y + padY;
  const gw = w - padX * 2;
  const gh = h - padY * 2;

  ctx.save();
  ctx.strokeStyle = rgba('#5CE89A', 0.14 * graticuleAlpha);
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
  ctx.strokeStyle = rgba('#82F5B4', 0.24 * graticuleAlpha);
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

  // 3. Tektronix 迷你示波屏角落遥测读数（镜头拉远前 30.25–30.65s 淡入，推进贴屏前 41.15–41.55s 淡出，杜绝半截裁字！）
  const hudAlpha = graticuleAlpha * smoothstep(30.25, 30.65, t) * (1 - smoothstep(41.15, 41.55, t));
  if (hudAlpha > 0.01) {
    const unlock = t >= 39.78;
    const hudCol = unlock ? '#FFB64C' : '#65F5A4';
    const modeTag =
      t < 37.2 ? 'XY MODE' : t < 39.78 ? 'YT 2.0ms/div' : t < 40.88 ? 'RF_UNLOCK' : 'VEC_LOCK ∞';
    const phaseParam =
      t < 31.65
        ? `PTS: ${t < 30.3 ? '01' : Math.round(lerp(24, 64, smoothstep(30.32, 31.4, t)))}`
        : t < 33.5
          ? 'DIM: 3D ORTHO'
          : t < 35.35
            ? 'LISSAJOUS 1:1'
            : t < 37.2
              ? '2πr // 1:2→2:3'
              : t < 39.0
                ? 'f0: 26.50 Hz'
                : t < 40.88
                  ? 'dy/dx TANGENT'
                  : 'N→∞ CONTOUR';

    const thd = (0.18 + (beat?.bass || 0) * 1.45 + (unlock ? 8.4 : 0)).toFixed(2);
    const snr = (58.4 - (beat?.high || 0) * 6.2 - (unlock ? 24.5 : 0)).toFixed(1);

    ctx.font = `600 10.5px ${FONTS.mono}`;
    ctx.fillStyle = rgba('#78F5AE', 0.56 * hudAlpha);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('CH1 500mV~   CH2 500mV~', gx0 + 4, gy0 + 4);

    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(hudCol, 0.70 * hudAlpha);
    ctx.fillText(modeTag, gx0 + gw - 4, gy0 + 4);

    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(hudCol, 0.60 * hudAlpha);
    ctx.fillText(`${unlock ? 'UNLOCK' : "TRIG'D"}  THD ${thd}%  SNR ${snr}dB`, gx0 + 4, gy0 + gh - 3);

    ctx.textAlign = 'right';
    ctx.fillStyle = rgba('#78F5AE', 0.58 * hudAlpha);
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
 * 绘制提取的 fisheye_crt_contours 真实矢量轮廓（支持渐进解锁、高频 RF 抖动、高速回扫丝与 RGB 三原色色散分裂）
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
  } = opts;
  if (alpha <= 0.01 || revealRatio <= 0.01) return;

  const strokes = contours.strokes;
  const activeCount = Math.max(1, Math.min(strokes.length, Math.round(strokes.length * clamp(revealRatio, 0, 1))));
  const aspect = contours.aspect || 1024 / 542;
  const { x0, y0, boxW, boxH } = computeContourBoxInCrt(rect, dollyP, targetZoom, aspect);
  const tick = Math.floor(t * 60);

  // 高速扫描电子束头位置（沿活跃笔画循环飞驰）
  const scanHeadIdx = Math.floor(((t * 5.2) % 1) * activeCount);

  const drawPass = (dxOff, dyOff, strokeCol, lineW, passAlpha, drawRetrace = false) => {
    if (passAlpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(strokeCol, passAlpha);
    ctx.lineWidth = lineW;

    ctx.beginPath();
    let prevEndX = null;
    let prevEndY = null;

    for (let s = 0; s < activeCount; s++) {
      // 39.8–41.2s 低带宽阶段模拟瞬时跳帧闪烁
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
      const p0y = y0 + pts[0][1] * boxH + dyOff + syJ;

      if (drawRetrace && prevEndX !== null && s % 4 === 0) {
        // 极细回扫连接线（单独低透明度在后面绘制，这里跳过主路径以免变粗）
      }

      ctx.moveTo(p0x, p0y);
      for (let i = 1; i < pts.length; i++) {
        const vx = x0 + pts[i][0] * boxW + dxOff + sxJ + (jitterPx > 1.2 ? rfNoise(t, s * 37 + i, 7369) * jitterPx * 0.32 : 0);
        const vy = y0 + pts[i][1] * boxH + dyOff + syJ + (jitterPx > 1.2 ? rfNoise(t, s * 43 + i, 7393) * jitterPx * 0.25 : 0);
        ctx.lineTo(vx, vy);
      }

      const last = pts[pts.length - 1];
      prevEndX = x0 + last[0] * boxW + dxOff + sxJ;
      prevEndY = y0 + last[1] * boxH + dyOff + syJ;
    }
    ctx.stroke();

    // 极细高速回扫跳丝（强化模拟 XY 示波器电子枪真实物理感）
    if (drawRetrace) {
      ctx.strokeStyle = rgba('#1BB858', 0.14 * passAlpha);
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      for (let s = 1; s < activeCount; s += 3) {
        const a = strokes[s - 1].pts;
        const b = strokes[s].pts;
        const pA = a[a.length - 1];
        const pB = b[0];
        ctx.moveTo(x0 + pA[0] * boxW, y0 + pA[1] * boxH);
        ctx.lineTo(x0 + pB[0] * boxW, y0 + pB[1] * boxH);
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

  // 2. 41.75s+ RGB 磷光三原色色散分裂（红偏左上 + 蓝偏右下，随推进与鼓点点燃！）
  if (compRgb > 0.2) {
    const rgbA = clamp(rgbSplitPx / 5.5, 0.15, 0.78) * alpha;
    drawPass(-compRgb, -compRgb * 0.45, '#FF3678', 1.25 / zoomComp, rgbA * 0.76, false);
    drawPass(compRgb, compRgb * 0.45, '#3CAEFF', 1.25 / zoomComp, rgbA * 0.76, false);
  }

  // 3. 扫束热点与双瞳微亮锚点预热（41.6s+ 异色星瞳隐约觉醒！）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const headStroke = strokes[scanHeadIdx];
  if (headStroke && headStroke.pts.length > 0) {
    const hp = headStroke.pts[Math.floor(headStroke.pts.length * 0.5)];
    const hx = x0 + hp[0] * boxW;
    const hy = y0 + hp[1] * boxH;
    stampGlow(ctx, hx, hy, 16, '#48FF96', 0.65 * alpha, true);
    stampGlow(ctx, hx, hy, 5, '#FFFFFF', 0.92 * alpha, false);
  }

  const eyeWarmup = smoothstep(41.92, 42.65, t) * alpha;
  if (eyeWarmup > 0.02 && contours.features) {
    const { leftEye, rightEye, starClip } = contours.features;
    const flareScale = 1 / lerp(1.0, 2.15, dollyP);
    if (leftEye) {
      const lx = x0 + leftEye.nx * boxW;
      const ly = y0 + leftEye.ny * boxH;
      drawStarSpark(ctx, lx, ly, (20 + (beat?.pulse || 0) * 8) * eyeWarmup * flareScale, PALETTE.eyeMagenta, 0.92 * eyeWarmup, 0.14);
    }
    if (rightEye) {
      const rx = x0 + rightEye.nx * boxW;
      const ry = y0 + rightEye.ny * boxH;
      drawStarSpark(ctx, rx, ry, (22 + (beat?.pulse || 0) * 8) * eyeWarmup * flareScale, PALETTE.eyeGold, 0.94 * eyeWarmup, -0.10);
    }
    if (starClip) {
      const sx = x0 + starClip.nx * boxW;
      const sy = y0 + starClip.ny * boxH;
      drawStarSpark(ctx, sx, sy, 13 * eyeWarmup * flareScale, '#C8F5FF', 0.65 * eyeWarmup, 0.2);
    }
  }
  ctx.restore();
}

/**
 * 曲面 CRT 内部主渲染入口（由 lonelyWorkbench.js 在曲面玻璃裁剪区内调用）
 */
export function drawOscilloscopeScreen(ctx, rect, state, opts = {}) {
  const { t, beat, assets } = state;
  const { dollyP = 0, targetZoom = 3.05 } = opts;
  const contours = assets?.fisheye_crt_contours || null;
  const rawImg = assets?.gemini_fisheye_crt_img || null;

  // 1. 暗翠绿荧光管基底 + 10x8 分度网格（随着进入 42.1s+ 实图收敛淡出网格避免杂乱）
  const graticuleA = 1 - smoothstep(42.05, 42.68, t);
  drawCrtGraticuleAndReadouts(ctx, rect, t, beat, { graticuleAlpha: graticuleA });

  // 2. 精确逐词分段波形编舞 (29.74s – 42.75s)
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

  // 39.85 – 40.88s: 切线畸变中初次浮现诡谲的猫耳与双眸绿线轮廓鬼影！
  if (t >= 39.85 && t < 40.92 && contours) {
    const ghostP = smoothstep(39.85, 40.75, t);
    renderExtractedVectorContours(ctx, rect, contours, t, beat, {
      revealRatio: lerp(0.08, 0.24, ghostP),
      alpha: ghostP * 0.72,
      jitterPx: lerp(7.5, 4.2, ghostP),
      rgbSplitPx: 0,
      dollyP,
      targetZoom,
      flickerGate: lerp(0.45, 0.18, ghostP),
    });
  }

  // Phase 7: 40.88 – 42.75s ("If I approach infinity") — 单色翡翠磷光底像浮现 + 完整渐进矢量轮廓 + RGB 色散！
  if (t >= 40.85 && contours) {
    // 41.25–42.65s: 在发光绿线下方逐层浮现单色翡翠绿 CRT 荧光底像（0.00 -> 0.28），让双眸、猫耳、星饰与微笑瞬间清晰可辨！
    const greenFluoroA = smoothstep(41.25, 42.60, t) * 0.28;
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

    const infP = clamp((t - 40.88) / 1.48, 0, 1);
    const revealRatio = lerp(0.28, 1.0, easeOutCubic(infP));
    const jitterPx = lerp(4.2, 0.28, smoothstep(40.88, 42.18, t)) + (beat?.pulse || 0) * (1 - infP) * 1.8;
    const rgbSplitPx = smoothstep(41.72, 42.58, t) * (3.2 + (beat?.pulse || 0) * 1.4);
    const flickerGate = (1 - smoothstep(40.88, 41.55, t)) * 0.14;

    renderExtractedVectorContours(ctx, rect, contours, t, beat, {
      revealRatio,
      alpha: 1.0,
      jitterPx,
      rgbSplitPx,
      dollyP,
      targetZoom,
      flickerGate,
    });

    // 40.9–41.9s 强 RF 竖直回扫电流脉冲，随线条锐化自然平息
    const rfTail = (1 - smoothstep(41.15, 42.15, t)) * (0.65 + (beat?.pulse || 0) * 0.45);
    if (rfTail > 0.03) {
      drawRfArtifacts(ctx, rect, t, beat, rfTail);
    }
  }

  // 3. 轻质 CRT 水平荧光扫描线叠层（从 41.5s 起逐渐显现，为 42.65s 实图收敛预铺光学质感）
  const scanA = 0.04 + smoothstep(41.45, 42.55, t) * 0.09;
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
 * Phase 8 (42.65 – 44.51s): 第四面墙破壁高潮 — RGB 扫描线 1:1 收敛为鲜活彩色鱼眼 CRT 凝视！
 * 与 42.65s 放大结束时的矢量轮廓 0.00px 严丝合缝对齐，并赋予真实呼吸微动、异色星瞳衍射芒、曲面玻璃反光与收尾闪断。
 */
export function renderFisheyeCrtClimax(ctx, state) {
  const { w, h, t, beat, assets } = state;
  if (t < 42.60) return;

  const img = assets?.gemini_fisheye_crt_img || null;
  const contours = assets?.fisheye_crt_contours || null;

  // RGB 收敛进度 (42.65s -> 43.15s)
  const convergeP = smoothstep(42.65, 43.15, t);
  const imgAlpha = easeOutCubic(smoothstep(42.62, 43.10, t));

  // 1. 计算实图 1:1 cover 基准矩形 + 42.65s -> 44.43s 鲜活光学呼吸缩放 (1.00x -> 1.055x) + 节拍微震
  const breathP = clamp((t - 42.65) / 1.78, 0, 1);
  const beatKick =
    Math.exp(-Math.pow((t - 43.23) / 0.11, 2)) +
    Math.exp(-Math.pow((t - 43.70) / 0.11, 2)) +
    Math.exp(-Math.pow((t - 44.17) / 0.11, 2));
  const liveScale = 1.0 + easeInOutCubic(breathP) * 0.055 + beatKick * 0.009;
  const swayX = Math.sin((t - 42.65) * 2.1) * 4.5 * breathP + rfNoise(t, 11, 8801) * beatKick * 2.6;
  const swayY = Math.cos((t - 42.65) * 1.6) * 3.0 * breathP + rfNoise(t, 29, 8807) * beatKick * 2.0;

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

    // 42.65–43.18s 初始 RGB 收敛色散余边（随着 convergeP -> 1 迅速合焦消失）
    const fringe = (1 - convergeP) * imgAlpha;
    if (fringe > 0.015) {
      const fOff = fringe * 10.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fringe * 0.24;
      ctx.drawImage(img, drawX - fOff, drawY - fOff * 0.35, drawW, drawH);
      ctx.drawImage(img, drawX + fOff, drawY + fOff * 0.35, drawW, drawH);
      ctx.restore();
    }
  }

  // 3. 42.65–43.22s RGB 矢量轮廓收敛余辉（与实图 1:1 重合后丝滑融入原画）
  const contourFade = (1 - smoothstep(42.72, 43.24, t)) * smoothstep(42.60, 42.68, t);
  if (contours && contourFade > 0.01) {
    const rgbOff = lerp(7.5, 0, convergeP);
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
    drawOverlayStrokes(-rgbOff, -rgbOff * 0.4, '#FF3E9D', 1.8, 0.62 * contourFade);
    drawOverlayStrokes(rgbOff, rgbOff * 0.4, '#3CF2FF', 1.8, 0.62 * contourFade);
  }

  // 4. 精准锁定提取坐标的异色双瞳 4-Point 星芒衍射光 (✦) + 顶部星饰闪耀！
  const feat = contours?.features || {
    leftEye: { nx: 0.3887, ny: 0.6843 },
    rightEye: { nx: 0.5969, ny: 0.4223 },
    starClip: { nx: 0.6459, ny: 0.0664 },
  };
  const eyeFlarePower = imgAlpha * (0.68 + (beat?.mid || 0.3) * 0.35 + beatKick * 0.48);
  if (eyeFlarePower > 0.02) {
    const lx = drawX + feat.leftEye.nx * drawW;
    const ly = drawY + feat.leftEye.ny * drawH;
    const rx = drawX + feat.rightEye.nx * drawW;
    const ry = drawY + feat.rightEye.ny * drawH;
    const sx = drawX + feat.starClip.nx * drawW;
    const sy = drawY + feat.starClip.ny * drawH;

    // 左眼洋红 (#FF3E9D) + 右眼暖金 (#FFC94A) 跟随人声与鼓点闪烁
    const rotWobble = Math.sin(t * 2.4) * 0.08;
    drawStarSpark(ctx, lx, ly, 44 + beatKick * 20 + (beat?.mid || 0) * 14, PALETTE.eyeMagenta, 0.84 * eyeFlarePower, 0.14 + rotWobble);
    drawStarSpark(ctx, rx, ry, 46 + beatKick * 22 + (beat?.mid || 0) * 14, PALETTE.eyeGold, 0.88 * eyeFlarePower, -0.10 - rotWobble);
    drawStarSpark(ctx, sx, sy, 26 + beatKick * 12, '#DCEEFF', 0.62 * eyeFlarePower, 0.22);
  }

  // 5. "LIMITATIONS" (43.55–44.42s) 沿凸面 CRT 玻璃外圈平滑掠过的柔和镜面弧光扫映（绝不在面庞正中画圆！）
  if (t >= 43.55 && t <= 44.44) {
    const sweepP = clamp((t - 43.55) / 0.87, 0, 1);
    const sweepEnv = Math.sin(sweepP * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 紧贴外侧玻璃曲率的柔光高光带（从左上沿右上外弧轻拂至右下外弧，完整避开面部与双眸）
    const glintX = lerp(w * 0.06, w * 0.92, easeInOutCubic(sweepP));
    const glintY = lerp(h * 0.24, h * 0.08, Math.sin(sweepP * Math.PI));
    const rimGlare = ctx.createRadialGradient(glintX, glintY, 20, glintX, glintY, w * 0.30);
    rimGlare.addColorStop(0.0, rgba('#FFEAD0', 0.18 * sweepEnv));
    rimGlare.addColorStop(0.45, rgba('#FF92C8', 0.065 * sweepEnv));
    rimGlare.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rimGlare;
    ctx.fillRect(0, 0, w, h);

    // 右下暗色 CRT 内框边缘随 "LIMITATIONS" 泛起柔和无边界径向琥珀折射辉光（零矩形硬边！）
    const edgeRim = ctx.createRadialGradient(w * 0.88, h * 0.86, 20, w * 0.88, h * 0.86, w * 0.36);
    edgeRim.addColorStop(0.0, rgba('#FFB870', 0.16 * sweepEnv));
    edgeRim.addColorStop(0.5, rgba('#FF7EB8', 0.06 * sweepEnv));
    edgeRim.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = edgeRim;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 6. 真实曲面 CRT 玻璃光学层：微细水平荧光扫描线 (alpha ~0.11) + 右上凸面玻璃暖光溢照
  const tile = getCrtScanlineTile();
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    ctx.save();
    ctx.globalAlpha = 0.115 * imgAlpha;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 凸面 CRT 右上玻璃柔光暖琥珀边缘泛光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glassArc = ctx.createRadialGradient(w * 0.84, h * 0.10, 18, w * 0.80, h * 0.16, w * 0.30);
  glassArc.addColorStop(0.0, rgba('#FFE5BF', 0.14 * imgAlpha));
  glassArc.addColorStop(0.45, rgba('#FF9C66', 0.05 * imgAlpha));
  glassArc.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glassArc;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // 右下深色 CRT 边框微印硬件标号（完整留白不裁切，冷硬低调）
  const stampA = smoothstep(42.95, 43.35, t) * (1 - smoothstep(44.36, 44.46, t));
  if (stampA > 0.02) {
    ctx.save();
    ctx.translate(w - 62, h - 106);
    ctx.rotate(-0.42);
    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba('#FFD7A3', 0.52 * stampA);
    ctx.fillText('CH_LIMIT // GLASS_CLIP', 0, 0);
    ctx.restore();
  }

  // 7. 44.43–44.51s 锐利 CRT 水平偏转闪断转场（干净利落切入 Act III）
  if (t >= 44.42) {
    const flashP = clamp((t - 44.42) / 0.09, 0, 1);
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
    drawStarSpark(ctx, w * 0.5, cy, lerp(36, 92, flashP), '#A8FFE0', 0.95, 0);
    ctx.restore();
  }

  ctx.restore();
}
