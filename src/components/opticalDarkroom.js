/**
 * V2.0 无边界深空光学暗室引擎 & 预烘焙径向光点精灵缓存
 * 铁律：
 *   1. 80% 深空暗场 (#05070D -> #0B1020)，绝不使用死黑 #000000 或廉价全屏霓虹
 *   2. 使用预烘焙 32×32 / 64×64 径向光点精灵图 + 'lighter' 混合替代 shadowBlur，确保 1080p/4K 60FPS 稳定输出
 *   3. 叠加 2.5%~3.5% 确定性科研相机暗电流微噪点 + 极轻光学暗角
 */

import { PALETTE, rgba } from '../engine/theme.js';
import { clamp, hash1D, hash2D, lerp } from '../engine/math.js';

const SPRITE_CACHE = new Map();
let NOISE_TILE = null;

// 确定性固定槽位图集（消除多张小离屏画布在 GPU Skia GrDynamicAtlas 中随访问顺序重排导致的 1-LSB 差异）
const FIXED_PALETTE_HEXES = Array.from(new Set(Object.values(PALETTE).map((h) => h.toUpperCase())));
const FIXED_SLOT_MAP = new Map(FIXED_PALETTE_HEXES.map((hex, idx) => [hex, idx]));
const FIXED_SLOT_COUNT = 32; // 0..31 预留给固定主题色，32..760 预留给 step=32 量化色（9^3=729）
const SHARP_ATLAS_COLS = 32; // 32 * 32px = 1024px，容量 1024 槽
const SOFT_ATLAS_COLS = 8;   // 8 * 64px = 512px，4 行共 32 槽

let SHARP_ATLAS = null;
let SOFT_ATLAS = null;

function createOffscreen(width, height) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function parseHexRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function quantChannelIndex(v) {
  if (v === 255) return 8;
  if (v % 32 === 0 && v >= 0 && v <= 224) return v / 32;
  return -1;
}

function resolveAtlasSlot(hexUpper, soft) {
  const fixedIdx = FIXED_SLOT_MAP.get(hexUpper);
  if (fixedIdx !== undefined && fixedIdx < FIXED_SLOT_COUNT) {
    return fixedIdx;
  }
  if (!soft) {
    const { r, g, b } = parseHexRgb(hexUpper);
    const ri = quantChannelIndex(r);
    const gi = quantChannelIndex(g);
    const bi = quantChannelIndex(b);
    if (ri >= 0 && gi >= 0 && bi >= 0) {
      return FIXED_SLOT_COUNT + ri * 81 + gi * 9 + bi;
    }
  }
  return -1;
}

function writeGlowTileIntoBuffer(data, strideWidth, dstX, dstY, hexColor, size) {
  const { r: cr, g: cg, b: cb } = parseHexRgb(hexColor);
  const half = size * 0.5;
  const stops =
    size <= 32
      ? [
          { t: 0.0, r: 255, g: 255, b: 255, a: 1.0 },
          { t: 0.18, r: cr, g: cg, b: cb, a: 0.92 },
          { t: 0.45, r: cr, g: cg, b: cb, a: 0.34 },
          { t: 0.78, r: cr, g: cg, b: cb, a: 0.08 },
          { t: 1.0, r: cr, g: cg, b: cb, a: 0.0 },
        ]
      : [
          { t: 0.0, r: cr, g: cg, b: cb, a: 0.72 },
          { t: 0.32, r: cr, g: cg, b: cb, a: 0.28 },
          { t: 0.68, r: cr, g: cg, b: cb, a: 0.06 },
          { t: 1.0, r: cr, g: cg, b: cb, a: 0.0 },
        ];

  for (let y = 0; y < size; y++) {
    const dy = y + 0.5 - half;
    const rowOff = (dstY + y) * strideWidth + dstX;
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - half;
      const u = Math.hypot(dx, dy) / half;
      if (u >= 1.0) continue;

      let seg = 0;
      while (seg < stops.length - 2 && u > stops[seg + 1].t) seg++;
      const s0 = stops[seg];
      const s1 = stops[seg + 1];
      const f = (u - s0.t) / Math.max(1e-6, s1.t - s0.t);

      const idx = (rowOff + x) * 4;
      data[idx] = Math.round(lerp(s0.r, s1.r, f));
      data[idx + 1] = Math.round(lerp(s0.g, s1.g, f));
      data[idx + 2] = Math.round(lerp(s0.b, s1.b, f));
      data[idx + 3] = Math.round(clamp(lerp(s0.a, s1.a, f), 0, 1) * 255);
    }
  }
}

function initSharpAtlas() {
  if (SHARP_ATLAS) return SHARP_ATLAS;
  const atlasW = SHARP_ATLAS_COLS * 32;
  const atlasH = SHARP_ATLAS_COLS * 32;
  const canvas = createOffscreen(atlasW, atlasH);
  const g = canvas.getContext('2d');
  const img = g.createImageData(atlasW, atlasH);
  const data = img.data;

  // 一次性预烘焙全部固定主题色（0..N-1）+ 全部 9^3=729 个 step=32 量化色（32..760），后续零写入不可变纹理！
  for (let i = 0; i < FIXED_PALETTE_HEXES.length && i < FIXED_SLOT_COUNT; i++) {
    const sx = (i % SHARP_ATLAS_COLS) * 32;
    const sy = Math.floor(i / SHARP_ATLAS_COLS) * 32;
    writeGlowTileIntoBuffer(data, atlasW, sx, sy, FIXED_PALETTE_HEXES[i], 32);
  }
  const levels = [0, 32, 64, 96, 128, 160, 192, 224, 255];
  for (let ri = 0; ri < 9; ri++) {
    for (let gi = 0; gi < 9; gi++) {
      for (let bi = 0; bi < 9; bi++) {
        const slot = FIXED_SLOT_COUNT + ri * 81 + gi * 9 + bi;
        const sx = (slot % SHARP_ATLAS_COLS) * 32;
        const sy = Math.floor(slot / SHARP_ATLAS_COLS) * 32;
        const hex = `#${levels[ri].toString(16).padStart(2, '0')}${levels[gi].toString(16).padStart(2, '0')}${levels[bi].toString(16).padStart(2, '0')}`;
        writeGlowTileIntoBuffer(data, atlasW, sx, sy, hex, 32);
      }
    }
  }

  g.putImageData(img, 0, 0);
  SHARP_ATLAS = canvas;
  return SHARP_ATLAS;
}

function initSoftAtlas() {
  if (SOFT_ATLAS) return SOFT_ATLAS;
  const atlasW = SOFT_ATLAS_COLS * 64;
  const atlasH = 4 * 64;
  const canvas = createOffscreen(atlasW, atlasH);
  const g = canvas.getContext('2d');
  const img = g.createImageData(atlasW, atlasH);
  const data = img.data;

  for (let i = 0; i < FIXED_PALETTE_HEXES.length && i < FIXED_SLOT_COUNT; i++) {
    const sx = (i % SOFT_ATLAS_COLS) * 64;
    const sy = Math.floor(i / SOFT_ATLAS_COLS) * 64;
    writeGlowTileIntoBuffer(data, atlasW, sx, sy, FIXED_PALETTE_HEXES[i], 64);
  }

  g.putImageData(img, 0, 0);
  SOFT_ATLAS = canvas;
  return SOFT_ATLAS;
}

function getAtlasEntry(hexColor, soft) {
  const hexUpper = hexColor.toUpperCase();
  const slot = resolveAtlasSlot(hexUpper, soft);
  if (slot < 0) return null;

  if (soft) {
    const canvas = initSoftAtlas();
    return {
      canvas,
      sx: (slot % SOFT_ATLAS_COLS) * 64,
      sy: Math.floor(slot / SOFT_ATLAS_COLS) * 64,
      size: 64,
    };
  }

  const canvas = initSharpAtlas();
  return {
    canvas,
    sx: (slot % SHARP_ATLAS_COLS) * 32,
    sy: Math.floor(slot / SHARP_ATLAS_COLS) * 32,
    size: 32,
  };
}

/**
 * 获取预烘焙径向光点精灵图（32×32 核心微粒 / 64×64 柔焦散景）
 * 使用确定性像素公式直接写入 ImageData，彻底消除 Chromium 首帧与次帧 Skia 延迟渐变光栅化的 1-LSB 差异
 */
export function getGlowSprite(hexColor, size = 32) {
  const key = `${hexColor.toUpperCase()}_${size}`;
  let cached = SPRITE_CACHE.get(key);
  if (cached) return cached;

  const canvas = createOffscreen(size, size);
  const g = canvas.getContext('2d');
  const img = g.createImageData(size, size);
  writeGlowTileIntoBuffer(img.data, size, 0, 0, hexColor, size);
  g.putImageData(img, 0, 0);
  SPRITE_CACHE.set(key, canvas);
  return canvas;
}

/**
 * 批量友好型光点精灵绘制（调用方预先设置 ctx.globalCompositeOperation = 'lighter'）
 * 优先走固定槽位确定性单纹理图集，确保 GPU 与软件渲染在任意 seek 顺序下均逐像素 SHA-256 一致
 */
export function stampGlow(ctx, x, y, radius, hexColor, alpha = 1, soft = false) {
  if (alpha <= 0.005 || radius <= 0.2) return;
  const d = radius * 2;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * clamp(alpha, 0, 1);
  const entry = getAtlasEntry(hexColor, soft);
  if (entry) {
    ctx.drawImage(entry.canvas, entry.sx, entry.sy, entry.size, entry.size, x - radius, y - radius, d, d);
  } else {
    const sprite = getGlowSprite(hexColor, soft ? 64 : 32);
    ctx.drawImage(sprite, x - radius, y - radius, d, d);
  }
  ctx.globalAlpha = prevAlpha;
}

/**
 * 确定性科研相机暗电流微噪点瓦片（256×256，仅初始化一次）
 */
function getNoiseTile() {
  if (NOISE_TILE) return NOISE_TILE;
  const size = 256;
  const canvas = createOffscreen(size, size);
  const g = canvas.getContext('2d');
  const img = g.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = hash2D(x, y, 8821);
      // 模拟微弱冷青/银灰暗电流颗粒
      const lum = Math.floor(110 + n * 145);
      data[idx] = Math.max(0, lum - 14);
      data[idx + 1] = lum;
      data[idx + 2] = Math.min(255, lum + 18);
      data[idx + 3] = Math.floor(n > 0.5 ? (n - 0.5) * 44 : (0.5 - n) * 20);
    }
  }
  g.putImageData(img, 0, 0);
  NOISE_TILE = canvas;
  return NOISE_TILE;
}

const TEMP_TINTS = {
  cold_silicon: { core: '#0B1224', edge: '#05070D', tint: PALETTE.phosphorCyan, tintAlpha: 0.045 },
  phosphor_bloom: { core: '#0A1326', edge: '#05070D', tint: PALETTE.starBlue, tintAlpha: 0.055 },
  star_nebula: { core: '#0D1126', edge: '#05070D', tint: PALETTE.auroraViolet, tintAlpha: 0.065 },
  warm_purr: { core: '#120E20', edge: '#06070E', tint: PALETTE.eyeMagenta, tintAlpha: 0.055 },
  overheat_crimson: { core: '#160B16', edge: '#05060B', tint: PALETTE.alertRed, tintAlpha: 0.06 },
  overclock_arc: { core: '#180B14', edge: '#05060B', tint: PALETTE.eyeGold, tintAlpha: 0.065 },
  tender_damping: { core: '#131020', edge: '#06070F', tint: PALETTE.warmDawnGold, tintAlpha: 0.05 },
  dawn_embodied: { core: '#1B1628', edge: '#070812', tint: PALETTE.warmDawnGold, tintAlpha: 0.095 },
};

/**
 * 渲染无边界深空光学暗室背景（严格守护 80% 负空间留白）
 */
export function drawOpticalDarkroom(ctx, w, h, t, colorTemp = 'cold_silicon', beat = null, options = {}) {
  const cfg = TEMP_TINTS[colorTemp] || TEMP_TINTS.cold_silicon;
  const cx = options.cx ?? w * 0.5;
  const cy = options.cy ?? h * 0.48;
  const pulse = beat ? beat.pulse : 0;
  const boost = options.coreBoost ?? 1.0;

  // 基底微冷径向暗室（严禁死黑）
  const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.72);
  bgGrad.addColorStop(0.0, cfg.core);
  bgGrad.addColorStop(0.58, '#070A14');
  bgGrad.addColorStop(1.0, cfg.edge);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // 极克制的大气光学微光（占画面能量 <= 5%，随节拍轻微呼吸）
  const haloR = (520 + pulse * 65) * boost;
  const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, haloR);
  halo.addColorStop(0.0, rgba(cfg.tint, cfg.tintAlpha * (0.85 + 0.35 * pulse) * boost));
  halo.addColorStop(0.5, rgba(cfg.tint, cfg.tintAlpha * 0.28 * boost));
  halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // 可选：终幕柔暖晨光水平辉光
  if (colorTemp === 'dawn_embodied' && (options.dawnAmount ?? 0) > 0) {
    const da = clamp(options.dawnAmount, 0, 1);
    const dawn = ctx.createRadialGradient(w * 0.5, h * 0.62, 20, w * 0.5, h * 0.62, w * 0.68);
    dawn.addColorStop(0.0, rgba(PALETTE.warmDawnGold, 0.22 * da));
    dawn.addColorStop(0.35, rgba(PALETTE.eyeMagenta, 0.08 * da));
    dawn.addColorStop(0.7, rgba(PALETTE.auroraViolet, 0.05 * da));
    dawn.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = dawn;
    ctx.fillRect(0, 0, w, h);
  }
}

/**
 * Gemini 娘标志性四角衍射星芒（纯光学微针 + 高温核，零廉价粗边）
 */
export function drawStarSpark(ctx, x, y, radius, colorHex = PALETTE.silverWhite, alpha = 1, rotation = 0) {
  if (alpha <= 0.01 || radius <= 0.5) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // 柔和外光晕
  stampGlow(ctx, 0, 0, radius * 1.15, colorHex, alpha * 0.42, true);
  stampGlow(ctx, 0, 0, radius * 0.42, PALETTE.silverWhite, alpha * 0.9, false);

  // 水平与垂直极细光学衍射针
  const drawNeedle = (len, thick, a) => {
    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, rgba(colorHex, 0));
    grad.addColorStop(0.42, rgba(colorHex, a * 0.6));
    grad.addColorStop(0.5, rgba(PALETTE.silverWhite, a));
    grad.addColorStop(0.58, rgba(colorHex, a * 0.6));
    grad.addColorStop(1, rgba(colorHex, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -thick, len, 0);
    ctx.quadraticCurveTo(0, thick, -len, 0);
    ctx.fill();
  };

  drawNeedle(radius * 1.55, Math.max(0.8, radius * 0.065), alpha * 0.95);
  ctx.rotate(Math.PI * 0.5);
  drawNeedle(radius * 1.55, Math.max(0.8, radius * 0.065), alpha * 0.95);

  // 45° 次级微弱衍射
  ctx.rotate(Math.PI * 0.25);
  drawNeedle(radius * 0.62, Math.max(0.5, radius * 0.03), alpha * 0.35);
  ctx.rotate(Math.PI * 0.5);
  drawNeedle(radius * 0.62, Math.max(0.5, radius * 0.03), alpha * 0.35);

  ctx.restore();
}

/**
 * 统一深空暗室光学后处理：
 *   - 2.5%~3.5% 科研相机暗电流微噪点（彻底消除矢量数码塑料感）
 *   - 电影级柔边光学暗角
 *   - 高潮确定性扫描撕裂 / RGB 色散瞬闪
 *   - Act VIII 终幕 CRT 光学缩点熄屏收尾
 */
export function drawOpticalPostFx(ctx, w, h, frame, t, opts = {}) {
  const {
    grainAlpha = 0.032,
    vignetteStrength = 0.48,
    glitchIntensity = 0,
    crtCollapse = 0,
  } = opts;

  ctx.save();

  // 1. 确定性高潮 Glitch 光学裂隙（纤细科研示波扫描裂丝，仅在 Act V 失锁 / Act VI 重编译期触发）
  if (glitchIntensity > 0.02) {
    const slices = Math.floor(4 + glitchIntensity * 10);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < slices; i++) {
      const sy = hash1D(frame * 17 + i * 13, 301) * h;
      const sh = 1.0 + hash1D(frame * 23 + i, 307) * (2.5 + glitchIntensity * 4.5);
      const sx = hash1D(frame * 31 + i, 311) * w * 0.45;
      const sw = w * (0.22 + hash1D(frame * 37 + i, 313) * 0.65);
      const isWarm = i % 2 === 0;
      const col = isWarm ? PALETTE.eyeMagenta : PALETTE.phosphorCyan;
      ctx.fillStyle = rgba(col, 0.06 + glitchIntensity * 0.10);
      ctx.fillRect(sx, sy, sw, sh);
      if (i % 2 === 0) {
        ctx.fillStyle = rgba(PALETTE.silverWhite, 0.10 + glitchIntensity * 0.14);
        ctx.fillRect(sx, sy, sw, 0.9);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // 2. 科研相机暗电流微噪点平铺（每帧确定性偏移，避免静态脏屏感）
  if (grainAlpha > 0.001) {
    const tile = getNoiseTile();
    const ox = -Math.floor(hash1D(frame, 901) * 256);
    const oy = -Math.floor(hash1D(frame, 907) * 256);
    ctx.globalAlpha = clamp(grainAlpha * 7.5, 0.08, 0.34); // tile自身alpha极低，组合后约2.5~3.5%真实亮度扰动
    for (let y = oy; y < h; y += 256) {
      for (let x = ox; x < w; x += 256) {
        ctx.drawImage(tile, x, y);
      }
    }
    ctx.globalAlpha = 1;
  }

  // 3. 电影级柔边光学暗角
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0.0, 'rgba(5, 7, 13, 0)');
  vig.addColorStop(0.72, `rgba(5, 7, 13, ${(vignetteStrength * 0.32).toFixed(3)})`);
  vig.addColorStop(1.0, `rgba(5, 7, 13, ${vignetteStrength.toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 4. Act VIII 终幕 CRT 光学缩点收尾（crtCollapse: 0 -> 1）
  if (crtCollapse > 0.001) {
    const p = clamp(crtCollapse, 0, 1);
    const cy = h * 0.5;
    if (p < 0.55) {
      // 垂直压扁成一道炽白水平亮线
      const q = p / 0.55;
      const openH = Math.max(2, h * (1 - q * q));
      const topH = (h - openH) * 0.5;
      ctx.fillStyle = PALETTE.bgVoid;
      ctx.fillRect(0, 0, w, topH);
      ctx.fillRect(0, h - topH, w, topH);

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(PALETTE.warmDawnGold, 0.25 + 0.55 * q);
      ctx.fillRect(0, cy - 1.5, w, 3);
    } else {
      // 水平坍缩为一颗温暖纯白星点后柔和消散
      const q = (p - 0.55) / 0.45;
      ctx.fillStyle = PALETTE.bgVoid;
      ctx.fillRect(0, 0, w, h);

      const lineW = w * Math.max(0, 1 - q * 1.45);
      const fade = Math.max(0, 1 - Math.max(0, (q - 0.55) / 0.45));
      ctx.globalCompositeOperation = 'lighter';
      if (lineW > 2) {
        const g = ctx.createLinearGradient(w * 0.5 - lineW * 0.5, cy, w * 0.5 + lineW * 0.5, cy);
        g.addColorStop(0, 'rgba(255, 214, 112, 0)');
        g.addColorStop(0.5, rgba(PALETTE.silverWhite, 0.92 * fade));
        g.addColorStop(1, 'rgba(255, 214, 112, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(w * 0.5 - lineW * 0.5, cy - 1.5, lineW, 3);
      }
      drawStarSpark(ctx, w * 0.5, cy, lerp(48, 8, q), PALETTE.warmDawnGold, fade, q * 0.4);
    }
  }

  ctx.restore();
}
