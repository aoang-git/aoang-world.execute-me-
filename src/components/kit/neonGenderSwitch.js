/**
 * V5.0 Scene 5A (`01:28.82 – 01:36.25`, Act V Opening):
 * "Switch my gender to F to M / And then do whatever from AM to PM"
 *
 * Dual-Figure Darkroom Neon Studio:
 * - Foreground (kneeling): Female Gemini-chan (`neon_gemini_female.png`) — Warm Ne-10 Magenta / Rose-Violet (`#FF3E9D`)
 * - Background (standing behind her): Male Gemini (`neon_gemini_male.png`) — Cool Electric Cyan-Indigo (`#4CEEFF` / `#6E8BFF`)
 * - Real bent-glass neon contours with black rubber electrode end-caps, HV ballast ignition strike physics,
 *   plasma travel sweep, 0.24s afterglow decay, exact-EDT darkroom Fresnel rim-lighting, cross-backlight bounce,
 *   and physically grounded glossy studio floor reflections.
 *
 * Purely deterministic pure function of `state.t` (zero `Math.random()`, zero per-frame pixel loops).
 */

import { FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  hash1D,
  lerp,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import {
  computeSignIgnition,
  createHallCamera,
  drawArchitecturalDarkCorridor,
  drawUnifiedWireMeshCage,
} from './darkCorridorHall.js';
import {
  drawHandcraftedNeonSign3D,
} from './handcraftedNeonSign.js';

const NEON_PALETTE = Object.freeze({
  female: {
    primary: '#FF3E9D',
    core: '#FFE2F2',
    body: '#FF7EC0',
    bloom: '#D85CFF',
    amPrimary: '#FF6B9E',
    amCore: '#FFF0DC',
    amBloom: '#FF9E6E',
    afterglow: '#C41C68',
  },
  male: {
    primary: '#4CEEFF',
    core: '#E8FBFF',
    body: '#74D8FF',
    bloom: '#6E7BFF',
    deepBloom: '#7B5CFF',
    afterglow: '#2A5CE0',
  },
});

// Measured anatomical star/specular anchors in normalized [0..1] PNG coords (576×1024)
const FEMALE_STARS = Object.freeze([
  { nx: 0.642, ny: 0.254, r: 22, col: '#FFE4F4', primary: true },  // Right-temple 4-point star hairpin
  { nx: 0.391, ny: 0.336, r: 9, col: '#FFD6EB', primary: false },  // Left hair star
  { nx: 0.616, ny: 0.348, r: 9, col: '#FFD6EB', primary: false },  // Right cheek star
  { nx: 0.352, ny: 0.638, r: 10, col: '#FFC94A', primary: false }, // Skirt gold star L
  { nx: 0.596, ny: 0.592, r: 10, col: '#FFC94A', primary: false }, // Skirt gold star R
]);

const MALE_STARS = Object.freeze([
  { nx: 0.451, ny: 0.100, r: 18, col: '#E4F9FF', primary: true },  // Back-left star hairclip
  { nx: 0.550, ny: 0.174, r: 12, col: '#B8ECFF', primary: false }, // Ponytail star tie
  { nx: 0.378, ny: 0.220, r: 10, col: '#CFEFFF', primary: false }, // Constellation node 1
  { nx: 0.417, ny: 0.248, r: 8, col: '#9EE4FF', primary: false },  // Constellation node 2
  { nx: 0.458, ny: 0.265, r: 8, col: '#9EE4FF', primary: false },  // Constellation node 3
  { nx: 0.344, ny: 0.283, r: 13, col: '#DDF6FF', primary: true },  // Sleeve star crest
  { nx: 0.413, ny: 0.535, r: 12, col: '#C2D4FF', primary: false }, // Hip pocket star charm
]);

// Module-level caches (deterministic & immutable once built from loaded images)
const spriteCache = new WeakMap();
let reflBuffer = null;

function createOffscreenCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Felzenszwalb-Huttenlocher 1D exact squared Euclidean Distance Transform
 */
function edt1dSq(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

/**
 * Exact inward Euclidean distance from alpha boundary into opaque figure pixels
 */
function computeInwardDistance(alphaData, w, h) {
  const INF = 1e11;
  const grid = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const a = alphaData[(row + x) * 4 + 3];
      const onBorder = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      grid[row + x] = a < 28 || onBorder ? 0 : INF;
    }
  }
  const maxDim = Math.max(w, h);
  const f = new Float64Array(maxDim);
  const d = new Float64Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float64Array(maxDim + 1);

  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1dSq(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  const dist = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1dSq(f, w, d, v, z);
    for (let x = 0; x < w; x++) dist[row + x] = Math.sqrt(d[x]);
  }
  return dist;
}

/**
 * Build deterministic darkroom-graded + Fresnel rim-lit + cross-backlit offscreen sprites ONCE per image.
 * Zero per-frame pixel iteration!
 */
function getDarkroomSprites(img, role) {
  if (!img || !img.naturalWidth) return null;
  if (spriteCache.has(img)) return spriteCache.get(img);

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const srcCanvas = createOffscreenCanvas(w, h);
  if (!srcCanvas) return null;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  srcCtx.drawImage(img, 0, 0, w, h);
  const src = srcCtx.getImageData(0, 0, w, h).data;

  // 1. Precompute exact inward distance & luminance map for Sobel strand highlights
  const dIn = computeInwardDistance(src, w, h);
  const lumaMap = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    lumaMap[i] = 0.2126 * src[o] + 0.7152 * src[o + 1] + 0.0722 * src[o + 2];
  }

  const darkCanvas = createOffscreenCanvas(w, h);
  const litCanvas = createOffscreenCanvas(w, h);
  const rimCanvas = createOffscreenCanvas(w, h);
  const crossCanvas = createOffscreenCanvas(w, h);

  const darkCtx = darkCanvas.getContext('2d');
  const litCtx = litCanvas.getContext('2d');
  const rimCtx = rimCanvas.getContext('2d');
  const crossCtx = crossCanvas.getContext('2d');

  const darkImg = darkCtx.createImageData(w, h);
  const litImg = litCtx.createImageData(w, h);
  const rimImg = rimCtx.createImageData(w, h);
  const crossImg = crossCtx.createImageData(w, h);

  const darkD = darkImg.data;
  const litD = litImg.data;
  const rimD = rimImg.data;
  const crossD = crossImg.data;

  const isFemale = role === 'female';

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const o = idx * 4;
      const a = src[o + 3];
      if (a < 2) continue;

      const nx = x / w;
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      const luma = lumaMap[idx];
      const normLuma = luma / 255;
      const dist = dIn[idx];

      // Local Sobel gradient for hair strand & embroidery specular sheen
      let sobel = 0;
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const gx =
          -lumaMap[idx - w - 1] - 2 * lumaMap[idx - 1] - lumaMap[idx + w - 1] +
          lumaMap[idx - w + 1] + 2 * lumaMap[idx + 1] + lumaMap[idx + w + 1];
        const gy =
          -lumaMap[idx - w - 1] - 2 * lumaMap[idx - w] - lumaMap[idx - w + 1] +
          lumaMap[idx + w - 1] + 2 * lumaMap[idx + w] + lumaMap[idx + w + 1];
        sobel = Math.min(1, Math.hypot(gx, gy) / 360);
      }

      // --- 1. Unlit Darkroom Silhouette (deep moody charcoal-indigo, ~11-17% value) ---
      const darkVal = 0.08 + 0.10 * Math.pow(normLuma, 0.85);
      darkD[o] = clamp(Math.round(r * darkVal * 0.86 + 7), 0, 255);
      darkD[o + 1] = clamp(Math.round(g * darkVal * 0.90 + 8), 0, 255);
      darkD[o + 2] = clamp(Math.round(b * darkVal * 1.18 + 15), 0, 255);
      darkD[o + 3] = a;

      // --- 2. Darkroom-Graded Lit Interior (moody interior shadows, NEVER flat bright cutout!) ---
      // Smooth inward neon falloff: edges glow brighter, core stays rich darkroom-shadowed
      const edgeWrap = Math.exp(-dist / 36);
      const midWrap = Math.exp(-dist / 90);
      let litGain = 0.23 + 0.24 * midWrap + 0.36 * edgeWrap;

      if (isFemale) {
        // Gentle soulful darkroom warmth on her closed-eye face & clasped hands so expression reads clearly
        const fdx = (nx - 0.505) / 0.17;
        const fdy = (ny - 0.315) / 0.115;
        const faceFocus = Math.exp(-(fdx * fdx + fdy * fdy) * 0.95);
        const hdx = (nx - 0.520) / 0.13;
        const hdy = (ny - 0.435) / 0.08;
        const handsFocus = Math.exp(-(hdx * hdx + hdy * hdy) * 1.1);
        litGain += faceFocus * 0.29 + handsFocus * 0.16;

        // Subtle warm rose-violet darkroom color cast (shadowed blue-violet base + rose bounce)
        const tintR = 1.07 + 0.14 * edgeWrap;
        const tintG = 0.78 + 0.10 * faceFocus;
        const tintB = 0.96 + 0.06 * edgeWrap;
        litD[o] = clamp(Math.round(r * litGain * tintR + edgeWrap * 22), 0, 255);
        litD[o + 1] = clamp(Math.round(g * litGain * tintG + edgeWrap * 4), 0, 255);
        litD[o + 2] = clamp(Math.round(b * litGain * tintB + edgeWrap * 18), 0, 255);
        litD[o + 3] = a;
      } else {
        // Male back-view: preserve crisp starlight shimmer on white constellation embroidery, collar & star charms!
        const inConstellation = nx >= 0.28 && nx <= 0.54 && ny >= 0.19 && ny <= 0.36;
        const inHairStars = nx >= 0.38 && nx <= 0.60 && ny >= 0.06 && ny <= 0.21;
        const inHipCharm = nx >= 0.36 && nx <= 0.46 && ny >= 0.49 && ny <= 0.60;
        const isBrightDetail =
          (inConstellation && luma > 108) ||
          (inHairStars && luma > 175) ||
          (inHipCharm && luma > 155) ||
          (ny >= 0.17 && ny <= 0.22 && luma > 150); // crisp white collar piping

        const starBoost = isBrightDetail ? 0.58 * clamp((luma - 95) / 140, 0.2, 1) : 0;
        const upperBackLift = Math.exp(-Math.pow((ny - 0.26) / 0.22, 2)) * 0.10;
        litGain += upperBackLift + starBoost;

        // Cool electric-indigo darkroom color grade
        const tintR = 0.74 + 0.12 * starBoost;
        const tintG = 0.92 + 0.16 * edgeWrap + 0.18 * starBoost;
        const tintB = 1.18 + 0.16 * edgeWrap + 0.14 * starBoost;
        litD[o] = clamp(Math.round(r * litGain * tintR + edgeWrap * 6), 0, 255);
        litD[o + 1] = clamp(Math.round(g * litGain * tintG + edgeWrap * 20), 0, 255);
        litD[o + 2] = clamp(Math.round(b * litGain * tintB + edgeWrap * 30), 0, 255);
        litD[o + 3] = a;
      }

      // --- 3. Intense Fresnel Primary Rim Light (bleeding inward from own active neon tube) ---
      const tightRim = Math.exp(-dist / 6.8);
      const midRim = 0.52 * Math.exp(-dist / 19.5);
      const fresnel = (0.44 + 0.56 * normLuma) * (0.82 + 0.55 * sobel);
      const rimStrength = clamp((tightRim * 1.18 + midRim * 0.72) * fresnel, 0, 1.35);

      if (isFemale) {
        // Warm Ne-10 Magenta outer edge (#FF3E9D -> incandescent #FFD6EB core -> #D85CFF inner wrap)
        const hot = Math.pow(tightRim, 1.8);
        rimD[o] = clamp(Math.round(rimStrength * lerp(240, 255, hot)), 0, 255);
        rimD[o + 1] = clamp(Math.round(rimStrength * lerp(48, 214, hot)), 0, 255);
        rimD[o + 2] = clamp(Math.round(rimStrength * lerp(188, 236, hot)), 0, 255);
        rimD[o + 3] = clamp(Math.round((a / 255) * Math.min(1, rimStrength) * 255), 0, 255);
      } else {
        // Cool Electric Cyan-Indigo outer edge (#4CEEFF -> incandescent #E4F9FF core -> #7B6CFF inner wrap)
        const hot = Math.pow(tightRim, 1.8);
        rimD[o] = clamp(Math.round(rimStrength * lerp(86, 224, hot)), 0, 255);
        rimD[o + 1] = clamp(Math.round(rimStrength * lerp(218, 250, hot)), 0, 255);
        rimD[o + 2] = clamp(Math.round(rimStrength * lerp(255, 255, hot)), 0, 255);
        rimD[o + 3] = clamp(Math.round((a / 255) * Math.min(1, rimStrength) * 255), 0, 255);
      }

      // --- 4. Cross-Backlight Bounce From the OTHER Character's Neon Tube ---
      const backTight = Math.exp(-dist / 5.6);
      const backSoft = 0.34 * Math.exp(-dist / 14.5);
      if (isFemale) {
        // Male's blazing cyan tube behind her creates a razor-thin cool cyan crown/hair/shoulder rim!
        const topBias = 0.25 + 0.95 * smoothstep(0.86, 0.20, ny);
        const bs = clamp((backTight * 1.15 + backSoft * 0.55) * topBias * (0.55 + 0.45 * normLuma), 0, 1.1);
        crossD[o] = clamp(Math.round(bs * 92), 0, 255);
        crossD[o + 1] = clamp(Math.round(bs * 232), 0, 255);
        crossD[o + 2] = clamp(Math.round(bs * 255), 0, 255);
        crossD[o + 3] = clamp(Math.round((a / 255) * Math.min(1, bs) * 255), 0, 255);
      } else {
        // Female's warm magenta glow in front/below casts a subtle low-upward rose-magenta rim kiss on Male!
        const lowBias = 0.20 + 0.85 * smoothstep(0.06, 0.72, ny);
        const bs = clamp((backTight * 0.85 + backSoft * 0.45) * lowBias * (0.45 + 0.55 * normLuma), 0, 0.9);
        crossD[o] = clamp(Math.round(bs * 255), 0, 255);
        crossD[o + 1] = clamp(Math.round(bs * 72), 0, 255);
        crossD[o + 2] = clamp(Math.round(bs * 168), 0, 255);
        crossD[o + 3] = clamp(Math.round((a / 255) * Math.min(1, bs) * 255), 0, 255);
      }
    }
  }

  darkCtx.putImageData(darkImg, 0, 0);
  litCtx.putImageData(litImg, 0, 0);
  rimCtx.putImageData(rimImg, 0, 0);
  crossCtx.putImageData(crossImg, 0, 0);

  const pack = { w, h, darkSilhouette: darkCanvas, litInterior: litCanvas, primaryRim: rimCanvas, crossBacklight: crossCanvas };
  spriteCache.set(img, pack);
  return pack;
}

/**
 * Deterministic HV Neon Tube Power Envelope (Ignition Strike, Plasma Sweep, 120Hz Hum, Afterglow Decay)
 */
function computeNeonStates(t, beat) {
  const humF = 0.96 + 0.04 * Math.sin(t * 242.0 + 0.4);
  const humM = 0.96 + 0.04 * Math.sin(t * 242.0 + 2.1);

  // --- Female Tube (`Ne-10` Warm Magenta) ---
  let fGlow = 0;
  let fSweep = 1;
  let fSpark = 0;
  let fAfterglow = 0;
  let fWarmAM = 0;
  let fRelay = 'OFF';

  if (t >= 88.86 && t < 89.22) {
    // High-voltage ballast strike flicker + fast plasma travel sweep (~0.14s)
    const dt = t - 88.86;
    fRelay = 'IGN';
    if (dt < 0.048) {
      fGlow = 0.78;
      fSweep = clamp(dt / 0.06, 0.25, 0.62);
      fSpark = 1.0;
    } else if (dt < 0.095) {
      fGlow = 0.16;
      fSweep = 0.55;
      fAfterglow = 0.55;
    } else if (dt < 0.165) {
      fGlow = 0.96;
      fSweep = clamp(0.42 + (dt - 0.095) / 0.12, 0.42, 0.92);
      fSpark = 0.85;
    } else if (dt < 0.205) {
      fGlow = 0.54;
      fSweep = 0.90;
    } else {
      const lockP = clamp((dt - 0.205) / 0.155, 0, 1);
      fGlow = lerp(0.84, 1.02, easeOutCubic(lockP));
      fSweep = lerp(0.84, 1.0, easeOutCubic(lockP));
      fSpark = (1 - lockP) * 0.45;
    }
  } else if (t >= 89.22 && t < 91.95) {
    // ON: "Switch my gender to F..." with exact beat surge on 91.017s ("F")
    fRelay = 'ON';
    const fPeak = t >= 91.00 ? Math.exp(-(t - 91.00) / 0.24) * 0.34 : 0;
    fGlow = (0.95 + beat.pulse * 0.09 + fPeak) * humF;
  } else if (t >= 91.95 && t < 94.88) {
    // Cut power right on 91.950s ("M") -> realistic ~0.24s warm plasma afterglow decay
    const dt = t - 91.95;
    fRelay = 'OFF';
    const decay = Math.exp(-dt / 0.088);
    fGlow = decay > 0.025 ? decay * 0.78 : 0;
    fAfterglow = decay > 0.015 ? decay : 0;
  } else if (t >= 94.84 && t < 95.38) {
    // 94.900s ("AM"): Warm golden-rose daylight pulse awakens foreground Female tube!
    const dt = t - 94.84;
    fRelay = 'AM';
    fWarmAM = smoothstep(94.84, 94.92, t) * (1 - smoothstep(95.26, 95.38, t));
    if (dt < 0.035) {
      fGlow = 0.92;
      fSweep = clamp(dt / 0.04, 0.45, 0.95);
      fSpark = 0.85;
    } else if (dt < 0.055) {
      fGlow = 0.56;
      fSweep = 0.94;
    } else {
      const amPeak = t >= 94.90 ? Math.exp(-(t - 94.90) / 0.26) * 0.24 : 0;
      const amEnv = (1.12 + amPeak - 0.12 * smoothstep(95.04, 95.30, t)) * (1 - 0.18 * smoothstep(95.28, 95.38, t));
      fGlow = amEnv * humF;
      fSweep = 1;
    }
  } else if (t >= 95.38 && t < 96.72) {
    // 95.38s ("PM", V7.0 extended window -> 96.05s!): Disciplined warm-magenta harmonic counter-glow -> 0.24s decay at 96.05s
    const pmKick = t >= 95.38 ? Math.exp(-(t - 95.38) / 0.24) * 0.14 : 0;
    if (t < 96.05) {
      fRelay = 'PM';
      fGlow = (0.58 + pmKick + beat.pulse * 0.04) * humF;
    } else {
      const dt = t - 96.05;
      fRelay = 'OFF';
      const decay = Math.exp(-dt / 0.095);
      fGlow = decay > 0.022 ? decay * 0.58 : 0;
      fAfterglow = decay > 0.015 ? decay : 0;
    }
  }

  // --- Male Tube (`Ar-Hg` Cool Electric Cyan-Indigo) ---
  let mGlow = 0;
  let mSweep = 1;
  let mSpark = 0;
  let mAfterglow = 0;
  let mRelay = 'OFF';

  if (t >= 91.95 && t < 92.19) {
    // 91.950s ("M"): Crisp 2-frame HV ballast strike + blazing cyan plasma sweep!
    const dt = t - 91.95;
    mRelay = 'IGN';
    if (dt < 0.036) {
      mGlow = 1.18;
      mSweep = clamp(dt / 0.05, 0.32, 0.68);
      mSpark = 1.0;
    } else if (dt < 0.072) {
      mGlow = 0.30;
      mSweep = 0.68;
      mAfterglow = 0.45;
    } else if (dt < 0.125) {
      mGlow = 1.28;
      mSweep = clamp(0.62 + (dt - 0.072) / 0.075, 0.62, 0.96);
      mSpark = 0.9;
    } else {
      const lockP = clamp((dt - 0.125) / 0.115, 0, 1);
      mGlow = lerp(1.26, 1.04, easeOutCubic(lockP));
      mSweep = lerp(0.92, 1.0, easeOutCubic(lockP));
      mSpark = (1 - lockP) * 0.4;
    }
  } else if (t >= 92.19 && t < 94.88) {
    // ON: Blazing cool electric cyan-indigo breathing with beat
    mRelay = 'ON';
    const settleBoost = Math.exp(-(t - 92.19) / 0.35) * 0.16;
    mGlow = (0.98 + settleBoost + beat.pulse * 0.10) * humM;
  } else if (t >= 94.84 && t < 95.36) {
    // 94.900s ("AM"): Drops decisively to whisper-dim cool silhouette so warm AM foreground owns the beat
    mRelay = 'STBY';
    const dimP = smoothstep(94.84, 94.93, t);
    mGlow = lerp(0.96, 0.115, dimP) * humM;
  } else if (t >= 95.36 && t < 96.72) {
    // 95.36s ("PM", V7.0 0.15s earlier & extended to 96.05s!): Male blasts back as dominant midnight lead!
    const pmKick = t >= 95.36 ? Math.exp(-(t - 95.36) / 0.26) * 0.22 : 0;
    const strike = t >= 95.36 && t < 95.42 ? 0.65 : 0;
    mSpark = strike;
    if (t < 96.05) {
      mRelay = 'PM';
      mGlow = (1.10 + pmKick + beat.pulse * 0.06) * humM;
    } else {
      const dt = t - 96.05;
      mRelay = 'OFF';
      const decay = Math.exp(-dt / 0.095);
      mGlow = decay > 0.022 ? decay * 1.04 : 0;
      mAfterglow = decay > 0.015 ? decay : 0;
    }
  }

  return {
    female: { glow: clamp(fGlow, 0, 1.38), sweep: fSweep, spark: fSpark, afterglow: fAfterglow, warmAM: fWarmAM, relay: fRelay },
    male: { glow: clamp(mGlow, 0, 1.38), sweep: mSweep, spark: mSpark, afterglow: mAfterglow, warmAM: 0, relay: mRelay },
  };
}

/**
 * Underdamped spring arrival helper for crisp damped camera shifts
 */
function springShift(u) {
  const x = clamp(u, 0, 1);
  return (1 - Math.pow(1 - x, 3.8)) + Math.sin(x * Math.PI * 1.4) * Math.exp(-x * 4.8) * 0.075;
}

/**
 * Deterministic Camera Choreography (Off-Axis Framing, Arced Orbital Reveal, AM<->PM Pendulum & Pass-Through Plunge)
 */
function computeCameraState(t, beat) {
  let zoom = 1.50;
  let targetX = 924;
  let targetY = 664;
  let orbitX = -16;
  let rollRad = 0;
  let plungeP = 0;

  if (t < 89.65) {
    // Seamless top-to-bottom continuous camera tilt-down from Act IV into off-axis Rule-of-Thirds framing
    // (Female sits right-of-center while left-wall handcrafted neon "F" anchors the left dark bay!)
    const rawP = clamp((t - 88.82) / 0.83, 0, 1);
    const p = easeOutCubic(rawP);
    const settleBounce = rawP > 0.72 ? Math.sin((rawP - 0.72) * Math.PI * 3.5) * Math.exp(-(rawP - 0.72) * 8) * 9 : 0;
    zoom = lerp(1.48, 1.52, p);
    targetX = lerp(960, 918, p);
    targetY = lerp(-70, 662, p) + settleBounce;
    orbitX = lerp(0, -16, p);
    rollRad = lerp(0, -0.011, p);
  } else if (t < 91.05) {
    // Intimate low-angle breathing push-in onto "F" (91.017s)
    const p = smoothstep(89.65, 91.02, t);
    const dtF = t >= 91.00 ? t - 91.00 : -1;
    const fPunch = dtF >= 0 ? Math.exp(-dtF * 9.5) * Math.cos(dtF * 18.0) * 0.024 : 0;
    zoom = lerp(1.52, 1.58, p) + fPunch;
    targetX = lerp(918, 932, p);
    targetY = lerp(662, 654, p);
    orbitX = lerp(-16, -24, p);
    rollRad = lerp(-0.011, -0.005, p);
  } else if (t < 91.95) {
    // THE REVEAL ARC: Decisive Orbital Pullback + Lateral Right Sweep separating Female & Male in true 2.5D parallax
    // while bringing the right-wall handcrafted neon "M" dramatically into frame!
    const p = easeInOutCubic(clamp((t - 91.05) / 0.88, 0, 1));
    zoom = lerp(1.58, 0.96, p);
    targetX = lerp(932, 996, p);
    targetY = lerp(654, 502, p);
    orbitX = lerp(-24, 30, p);
    rollRad = lerp(-0.005, 0.010, p) + Math.sin(p * Math.PI) * 0.016;
  } else if (t < 92.55) {
    // Underdamped arrival recoil brake on "M" (91.950s) settling into dramatic asymmetric cathedral framing
    const dt = t - 91.95;
    const recoil = Math.exp(-dt * 7.2) * Math.cos(dt * 14.5) * 0.024;
    const latBrake = Math.exp(-dt * 6.8) * Math.sin(dt * 13.5) * 10.0;
    zoom = 0.96 + recoil;
    targetX = 996 + latBrake;
    targetY = 502 + Math.exp(-dt * 8.0) * Math.sin(dt * 14.0) * 4.5;
    orbitX = 30 + latBrake * 0.35;
    rollRad = 0.010 - Math.exp(-dt * 6.5) * Math.sin(dt * 12.0) * 0.012;
  } else {
    // 92.55 – 96.70s: Living counter-drift -> Rhythmic AM <-> PM Pendulum Weight-Shift -> True Parallax Pass-Through!
    const preAmP = easeInOutCubic(clamp((t - 92.55) / (94.84 - 92.55), 0, 1));
    let baseZoom = lerp(0.96, 0.995, preAmP) + beat.pulse * 0.004;
    let baseX = lerp(996, 956, preAmP);
    let baseY = lerp(502, 500, preAmP);
    let baseOrbit = lerp(30, -8, preAmP);
    let baseRoll = lerp(0.010, -0.004, preAmP);

    if (t >= 94.84 && t < 95.36) {
      // AM (94.84–95.36s): Damped pendulum shift LEFT & slightly closer/lower toward warm rose Female & left-bay AM!
      const amW = springShift((t - 94.84) / 0.26);
      baseZoom = lerp(0.995, 1.055, amW) + beat.pulse * 0.005;
      baseX = lerp(956, 922, amW);
      baseY = lerp(500, 520, amW);
      baseOrbit = lerp(-8, -28, amW);
      baseRoll = lerp(-0.004, -0.021, amW);
    } else if (t >= 95.36) {
      // PM (95.36–96.05s): Damped pendulum snap RIGHT & slightly higher toward towering cyan Male & right-bay PM!
      const pmW = springShift((t - 95.36) / 0.24);
      baseZoom = lerp(1.055, 0.985, pmW) + beat.pulse * 0.005;
      baseX = lerp(922, 994, pmW);
      baseY = lerp(520, 490, pmW);
      baseOrbit = lerp(-28, 26, pmW);
      baseRoll = lerp(-0.021, 0.021, pmW);
    }

    if (t > 96.02) {
      // V7.0 True Parallax Pass-Through into Scene 5B: pre-injects matching +10° roll in final 0.28s for zero-seam handoff!
      plungeP = easeInOutCubic(clamp((t - 96.02) / 0.66, 0, 1));
      const accel = plungeP * 0.35 + plungeP * plungeP * 0.65;
      const preRoll5B = smoothstep(96.32, 96.68, t) * (10.0 * Math.PI / 180);
      zoom = lerp(baseZoom, 2.35, accel);
      targetX = lerp(baseX, 960, plungeP);
      targetY = lerp(baseY, 472, plungeP);
      orbitX = baseOrbit * (1 - plungeP);
      rollRad = baseRoll * (1 - plungeP) + preRoll5B;
    } else {
      zoom = baseZoom;
      targetX = baseX;
      targetY = baseY;
      orbitX = baseOrbit;
      rollRad = baseRoll;
    }
  }

  return { zoom, targetX, targetY, orbitX, rollRad, plungeP };
}

/**
 * Trace a polyline (or partial arc fraction for plasma travel sweep) in destination rect coordinates
 */
function traceSegmentPath(ctx, pts, x0, y0, drawW, drawH, sweepFrac = 1) {
  const n = pts.length;
  if (n < 2 || sweepFrac <= 0.005) return null;
  const maxFloat = (n - 1) * clamp(sweepFrac, 0, 1);
  const fullIdx = Math.floor(maxFloat);
  const rem = maxFloat - fullIdx;

  ctx.beginPath();
  ctx.moveTo(x0 + pts[0][0] * drawW, y0 + pts[0][1] * drawH);
  for (let i = 1; i <= fullIdx; i++) {
    ctx.lineTo(x0 + pts[i][0] * drawW, y0 + pts[i][1] * drawH);
  }
  let tipX = x0 + pts[fullIdx][0] * drawW;
  let tipY = y0 + pts[fullIdx][1] * drawH;
  if (rem > 1e-3 && fullIdx < n - 1) {
    const a = pts[fullIdx];
    const b = pts[fullIdx + 1];
    tipX = x0 + lerp(a[0], b[0], rem) * drawW;
    tipY = y0 + lerp(a[1], b[1], rem) * drawH;
    ctx.lineTo(tipX, tipY);
  }
  return { tipX, tipY };
}

/**
 * Draw a sleek rounded-pill capsule path (for realistic tubular silicone electrode boots)
 */
function traceCapsulePath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

/**
 * Render physical bent-glass neon tube contour with unlit glass body, true Gaussian-bloom gas-discharge optical stack,
 * sleek tubular silicone electrode boots, and HV ignition ionization sparks.
 */
function drawNeonTubeContour(ctx, contour, rect, role, tubeState, crossAmbient, options = {}) {
  if (!contour || !contour.segments || contour.segments.length === 0) return;
  const { x: x0, y: y0, w: drawW, h: drawH } = rect;
  const { glow, sweep, spark, afterglow, warmAM } = tubeState;
  const { isReflection = false, unlitVisibility = 1.0 } = options;

  const isFemale = role === 'female';
  const pal = isFemale ? NEON_PALETTE.female : NEON_PALETTE.male;

  const primaryHex = isFemale && warmAM > 0.35 ? pal.amPrimary : pal.primary;
  const coreHex = isFemale && warmAM > 0.35 ? pal.amCore : pal.core;
  const bloomHex = isFemale && warmAM > 0.35 ? pal.amBloom : pal.bloom;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // --- Layer 0: Physical Unlit Dark Glass Tube (softened specular so OFF silhouettes stay velvety darkroom!) ---
  if (!isReflection && unlitVisibility > 0.01) {
    const glassAlpha = clamp((0.68 - glow * 0.50) * unlitVisibility, 0, 0.72);
    if (glassAlpha > 0.02) {
      // Smoked dark borosilicate glass tube body
      ctx.strokeStyle = `rgba(18, 20, 32, ${glassAlpha.toFixed(3)})`;
      ctx.lineWidth = 4.6;
      for (const seg of contour.segments) {
        traceSegmentPath(ctx, seg.pts, x0, y0, drawW, drawH, 1);
        ctx.stroke();
      }
      // Subtle specular glass rim (strictly capped <= 0.18 on Female when OFF to prevent white-wire outline look)
      const maxSpec = isFemale ? 0.18 : 0.22;
      const specAlpha = clamp((0.055 + crossAmbient * (isFemale ? 0.13 : 0.18)) * unlitVisibility * (1 - glow * 0.78), 0, maxSpec);
      const specCol = isFemale ? '#7CD8FF' : '#FF82C4';
      ctx.strokeStyle = crossAmbient > 0.08 ? rgba(specCol, specAlpha) : `rgba(165, 185, 228, ${specAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.0;
      for (const seg of contour.segments) {
        traceSegmentPath(ctx, seg.pts, x0 - 1.1, y0 - 1.1, drawW, drawH, 1);
        ctx.stroke();
      }
    }
  }

  // --- Layers 1–5: True Optical Gaussian-Bloom Gas-Discharge Plasma Stack (ZERO hard ribbon cutoff!) ---
  if (glow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = clamp(glow, 0, 1.38);
    const coolShift = afterglow > 0.25 && glow < 0.55;
    const activePrimary = coolShift ? pal.afterglow : primaryHex;
    const activeBloom = coolShift ? pal.afterglow : bloomHex;

    const layers = isReflection
      ? [
          { lw: 12, blur: 32, sCol: activeBloom, col: activeBloom, a: 0.18 * g },
          { lw: 7.5, blur: 16, sCol: activePrimary, col: activePrimary, a: 0.30 * g },
          { lw: 4.2, blur: 6, sCol: activePrimary, col: pal.body, a: 0.44 * g },
        ]
      : [
          { lw: 14.0, blur: 48, sCol: activeBloom, col: activeBloom, a: 0.16 * g },
          { lw: 8.5, blur: 24, sCol: activePrimary, col: activePrimary, a: 0.30 * g },
          { lw: 5.2, blur: 11, sCol: activePrimary, col: pal.body, a: 0.56 * g },
          { lw: 3.9, blur: 3, sCol: activePrimary, col: activePrimary, a: 0.88 * Math.min(1.08, g) },
          { lw: 1.8, blur: 2, sCol: coreHex, col: coreHex, a: 0.96 * Math.min(1.12, g * (coolShift ? 0.45 : 1.0)) },
        ];

    const tips = [];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      ctx.shadowBlur = L.blur;
      ctx.shadowColor = rgba(L.sCol, clamp(L.a * 1.35, 0, 0.95));
      ctx.strokeStyle = rgba(L.col, clamp(L.a, 0, 1));
      ctx.lineWidth = L.lw;
      for (let si = 0; si < contour.segments.length; si++) {
        const seg = contour.segments[si];
        // Slight per-segment deterministic phase lead during fast HV plasma travel sweep
        const segSweep = sweep >= 0.995 ? 1 : clamp(sweep * 1.18 - si * 0.045, 0, 1);
        const tip = traceSegmentPath(ctx, seg.pts, x0, y0, drawW, drawH, segSweep);
        if (tip) {
          ctx.stroke();
          if (li === 0 && segSweep > 0.04 && segSweep < 0.98) {
            tips.push(tip);
          }
        }
      }
    }

    // Explicitly clear shadow state before stamping ionization beads
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // Ionization front plasma beads during fast HV sweep
    if (!isReflection && tips.length > 0) {
      for (const tip of tips) {
        stampGlow(ctx, tip.tipX, tip.tipY, 16, coreHex, 0.85 * g, true);
        drawStarSpark(ctx, tip.tipX, tip.tipY, 13, coreHex, 0.72 * g, 0.4);
      }
    }
    ctx.restore();
  }

  // --- Layer 6: Sleek Rounded-Pill Silicone Electrode Sleeves (tightly hugging glass diameter, ZERO chunky squares!) ---
  if (!isReflection && unlitVisibility > 0.01) {
    const capVis = clamp(Math.max(unlitVisibility * 0.75, glow * 0.92), 0, 1);
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    for (let si = 0; si < contour.segments.length; si++) {
      const seg = contour.segments[si];
      const caps = [seg.startCap, seg.endCap];
      for (let ci = 0; ci < caps.length; ci++) {
        const cap = caps[ci];
        const cx = x0 + cap.x * drawW;
        const cy = y0 + cap.y * drawH;
        const ang = Math.atan2(cap.ty * drawH, cap.tx * drawW);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);

        // Rounded tubular matte-charcoal silicone electrode sleeve (~7.4 x 4.6px)
        traceCapsulePath(ctx, -2.6, -2.3, 7.4, 4.6, 2.2);
        ctx.fillStyle = `rgba(10, 11, 17, ${(0.95 * capVis).toFixed(3)})`;
        ctx.fill();

        // Subtle metallic crimp rim highlight along upper edge of sleeve (no boxy strokeRect!)
        ctx.strokeStyle = `rgba(138, 156, 196, ${(0.28 * capVis).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-1.0, -1.55);
        ctx.lineTo(3.2, -1.55);
        ctx.stroke();

        // Subtle hot cathode glass collar glow right where plasma enters the silicone boot
        if (glow > 0.12) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = rgba(primaryHex, clamp(0.42 * glow, 0, 0.72));
          ctx.beginPath();
          ctx.arc(4.2, 0, 1.5, 0, TAU);
          ctx.fill();
        }
        ctx.restore();

        // Crisp high-voltage ignition micro-arc at electrodes during strike frames
        if (spark > 0.15 && (si + ci) % 2 === 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          drawStarSpark(ctx, cx, cy, 10 + spark * 10, coreHex, spark * 0.78, si * 0.9);
          ctx.restore();
        }
      }
    }
  }

  ctx.restore();
}

/**
 * Draw darkroom-shaded character figure with physically locked Fresnel rim light & cross-backlight bounce
 */
function drawDarkroomFigure(ctx, sprites, rect, ownGlow, crossGlow, figureVisibility, options = {}) {
  if (!sprites || figureVisibility <= 0.005) return;
  const { x, y, w, h } = rect;
  const { warmAM = 0, isFemale = false } = options;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Base unlit darkroom silhouette (always solid occluder when figure is visible, blocks background behind her!)
  ctx.globalAlpha = clamp(figureVisibility, 0, 1);
  ctx.drawImage(sprites.darkSilhouette, x, y, w, h);

  // 2. Darkroom-graded lit interior (ramps smoothly with own neon tube brightness)
  const litAlpha = clamp(ownGlow * 0.94, 0, 1.0) * figureVisibility;
  if (litAlpha > 0.01) {
    ctx.globalAlpha = litAlpha;
    ctx.drawImage(sprites.litInterior, x, y, w, h);
  }

  // 3. Own Fresnel colored edge rim light bleeding inward from neon tube
  if (ownGlow > 0.015) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(ownGlow * 0.88, 0, 1.0) * figureVisibility;
    ctx.drawImage(sprites.primaryRim, x, y, w, h);

    // Extra subtle incandescent outer pass on peak surges ("F" / "M" / "AM" / "PM")
    if (ownGlow > 0.95) {
      ctx.globalAlpha = clamp((ownGlow - 0.95) * 0.75, 0, 0.36) * figureVisibility;
      ctx.drawImage(sprites.primaryRim, x, y, w, h);
    }
    // Warm AM daylight rose-gold blush wash over Female on 94.90s
    if (isFemale && warmAM > 0.05) {
      const grad = ctx.createRadialGradient(
        x + w * 0.5, y + h * 0.38, 10,
        x + w * 0.5, y + h * 0.45, w * 0.55
      );
      grad.addColorStop(0, rgba('#FFBF82', 0.16 * warmAM * ownGlow));
      grad.addColorStop(1, 'rgba(255, 191, 130, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  // 4. Cross-backlight rim from the OTHER character's active neon tube!
  if (crossGlow > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Strongest when own tube is OFF (classic backlit silhouette!) and subtle harmonic blend when both ON
    const backWeight = isFemale
      ? lerp(0.92, 0.44, clamp(ownGlow, 0, 1))
      : lerp(0.68, 0.32, clamp(ownGlow, 0, 1));
    ctx.globalAlpha = clamp(crossGlow * backWeight, 0, 0.95) * figureVisibility;
    ctx.drawImage(sprites.crossBacklight, x, y, w, h);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Render glossy reflective dark studio floor with real vertically-flipped faded reflections + bounce pools
 */
function drawReflectiveStudioFloor(ctx, w, h, worldHorizonY, maleStage, femaleStage, neon, assets, maleSprites, femaleSprites, maleVis) {
  // 1. Subtle darkroom floor plane gradient (pure #04040A void above horizon -> anodized dark obsidian floor below)
  // Wide world X coverage ensures zero vertical seam during the seamless 95.95–96.75s right-pan into Scene 5B!
  const floorGrad = ctx.createLinearGradient(0, worldHorizonY - 24, 0, h + 160);
  floorGrad.addColorStop(0.0, 'rgba(4, 4, 10, 0)');
  floorGrad.addColorStop(0.14, 'rgba(9, 11, 22, 0.72)');
  floorGrad.addColorStop(0.45, 'rgba(6, 7, 15, 0.92)');
  floorGrad.addColorStop(1.0, 'rgba(3, 3, 8, 1)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-500, worldHorizonY - 24, w + 2400, h - worldHorizonY + 340);

  // Ultra-faint studio cyclorama horizon seam catching active neon spill
  const seamCol = neon.male.glow > neon.female.glow ? '#58C8FF' : '#FF58AA';
  const seamPower = clamp(Math.max(neon.female.glow, neon.male.glow), 0, 1.2);
  const seamGrad = ctx.createLinearGradient(-200, worldHorizonY, w + 1400, worldHorizonY);
  seamGrad.addColorStop(0, 'rgba(0,0,0,0)');
  seamGrad.addColorStop(0.32, rgba(seamCol, 0.055 + seamPower * 0.065));
  seamGrad.addColorStop(0.68, rgba(seamCol, 0.045 + seamPower * 0.045));
  seamGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = seamGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-200, worldHorizonY);
  ctx.lineTo(w + 1400, worldHorizonY);
  ctx.stroke();

  // 2. Real vertically-flipped softened reflections on reusable offscreen scratch buffer
  const bufW = w;
  const bufH = 340;
  const bufTopY = worldHorizonY + 10;
  if (!reflBuffer || reflBuffer.width !== bufW || reflBuffer.height !== bufH) {
    reflBuffer = createOffscreenCanvas(bufW, bufH);
  }

  if (reflBuffer) {
    const rctx = reflBuffer.getContext('2d');
    rctx.clearRect(0, 0, bufW, bufH);

    const drawFlippedEntity = (stage, contour, sprites, role, tubeState, vis) => {
      if (vis <= 0.01 || tubeState.glow <= 0.015) return;
      const pivotY = stage.floorY - bufTopY;
      rctx.save();
      rctx.translate(0, pivotY);
      rctx.scale(1, -0.34);
      rctx.translate(0, -stage.floorY);

      // Soft vertically-flipped figure reflection
      if (sprites) {
        rctx.globalAlpha = clamp(tubeState.glow * 0.34 * vis, 0, 0.42);
        rctx.drawImage(sprites.litInterior, stage.rect.x, stage.rect.y, stage.rect.w, stage.rect.h);
        rctx.globalCompositeOperation = 'lighter';
        rctx.globalAlpha = clamp(tubeState.glow * 0.46 * vis, 0, 0.56);
        rctx.drawImage(sprites.primaryRim, stage.rect.x, stage.rect.y, stage.rect.w, stage.rect.h);
      }

      // Vertically-flipped neon glass tube glow reflection!
      if (contour) {
        rctx.globalCompositeOperation = 'source-over';
        drawNeonTubeContour(rctx, contour, stage.rect, role, {
          ...tubeState,
          glow: tubeState.glow * 0.72 * vis,
        }, 0, { isReflection: true, unlitVisibility: 0 });
      }
      rctx.restore();
    };

    // Male reflection (further back on floor) then Female reflection (foreground)
    drawFlippedEntity(maleStage, assets.neon_male_contour, maleSprites, 'male', neon.male, maleVis);
    drawFlippedEntity(femaleStage, assets.neon_female_contour, femaleSprites, 'female', neon.female, 1.0);

    // Smooth vertical wet-floor falloff mask (destination-out fade into obsidian floor)
    rctx.save();
    rctx.globalCompositeOperation = 'destination-out';
    const maskGrad = rctx.createLinearGradient(0, 40, 0, bufH);
    maskGrad.addColorStop(0.0, 'rgba(0,0,0,0.08)');
    maskGrad.addColorStop(0.32, 'rgba(0,0,0,0.34)');
    maskGrad.addColorStop(0.72, 'rgba(0,0,0,0.82)');
    maskGrad.addColorStop(1.0, 'rgba(0,0,0,1.0)');
    rctx.fillStyle = maskGrad;
    rctx.fillRect(0, 0, bufW, bufH);
    rctx.restore();

    // Composite glossy reflection onto main floor with subtle soft horizontal smear feel
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(reflBuffer, 0, bufTopY);
    ctx.restore();
  }

  // 3. Wide Additive Floor Neon Bounce Pools (grounding light spill onto studio floor)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (neon.male.glow > 0.01 && maleVis > 0.01) {
    const g = neon.male.glow * maleVis;
    ctx.save();
    ctx.translate(maleStage.centerX, maleStage.floorY + 12);
    ctx.scale(1, 0.24);
    const rad = ctx.createRadialGradient(0, 0, 12, 0, 0, 420);
    rad.addColorStop(0, rgba('#4CEEFF', 0.22 * g));
    rad.addColorStop(0.45, rgba('#6E7BFF', 0.11 * g));
    rad.addColorStop(1, 'rgba(110, 123, 255, 0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, 0, 420, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (neon.female.glow > 0.01) {
    const g = neon.female.glow;
    const poolHex = neon.female.warmAM > 0.35 ? '#FF7BA4' : '#FF3E9D';
    ctx.save();
    ctx.translate(femaleStage.centerX, femaleStage.floorY + 8);
    ctx.scale(1, 0.24);
    const rad = ctx.createRadialGradient(0, 0, 10, 0, 0, 390);
    rad.addColorStop(0, rgba(poolHex, 0.24 * g));
    rad.addColorStop(0.48, rgba('#D85CFF', 0.11 * g));
    rad.addColorStop(1, 'rgba(216, 92, 255, 0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, 0, 390, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draw crisp soft dark ambient-occlusion contact shadows beneath shoes / kneeling legs
 */
function drawContactShadow(ctx, cx, floorY, rx, ry, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(cx, floorY);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
  g.addColorStop(0, `rgba(1, 1, 5, ${(0.92 * alpha).toFixed(3)})`);
  g.addColorStop(0.62, `rgba(2, 2, 7, ${(0.52 * alpha).toFixed(3)})`);
  g.addColorStop(1, 'rgba(2, 2, 7, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Anatomical 4-point star specular glints on hair ornaments & starry tailcoat constellation
 */
function drawAnatomicalStarGlints(ctx, anchors, rect, glow, t, beat, vis, burstBoost = 0) {
  if (glow <= 0.15 || vis <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const sx = rect.x + a.nx * rect.w;
    const sy = rect.y + a.ny * rect.h;
    const twinkle = 0.55 + 0.45 * Math.sin(t * (4.2 + i * 0.9) + i * 1.7);
    const radius = a.r * (0.68 + 0.36 * twinkle + beat.pulse * 0.25 + (a.primary ? burstBoost * 0.95 : burstBoost * 0.35));
    const alpha = clamp((a.primary ? 0.68 : 0.42) * glow * vis * (0.62 + 0.38 * twinkle + burstBoost * 0.45), 0, 0.95);
    drawStarSpark(ctx, sx, sy, radius, a.col, alpha, (i % 2 === 0 ? 1 : -1) * t * 0.35);
  }
  ctx.restore();
}

/**
 * Suspended darkroom dust motes catching live active neon light (warm magenta <-> cool cyan-indigo)
 */
function drawDarkroomDustMotes(ctx, w, h, t, neon, beat) {
  const fG = neon.female.glow;
  const mG = neon.male.glow;
  const totalLight = clamp(fG + mG, 0, 1.5);
  if (totalLight <= 0.04) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const count = 46;
  for (let i = 0; i < count; i++) {
    const bx = hash1D(i, 9101);
    const by = hash1D(i, 9109);
    const speedY = 0.008 + hash1D(i, 9127) * 0.016;
    const driftX = (hash1D(i, 9133) - 0.5) * 32;
    const px = ((bx * w + Math.sin(t * 0.55 + i * 1.3) * driftX) % w + w) % w;
    const py = (((by - (t - 88.8) * speedY) % 1) + 1) % 1 * (h * 0.88) + 46;

    // Spatial distance weighting to center darkroom light field
    const dx = (px - w * 0.5) / (w * 0.44);
    const dy = (py - h * 0.52) / (h * 0.46);
    const field = Math.exp(-(dx * dx + dy * dy) * 1.25);
    if (field < 0.06) continue;

    const shimmer = 0.38 + 0.62 * Math.sin(t * (2.4 + (i % 5) * 0.7) + i * 2.1);
    const pickMale = mG > 0.05 && (fG < 0.1 || i % 2 === 0);
    const col = pickMale
      ? (i % 3 === 0 ? '#E4F9FF' : '#4CEEFF')
      : (neon.female.warmAM > 0.35 && i % 3 === 0 ? '#FFD4A8' : i % 4 === 0 ? '#FFE2F2' : '#FF3E9D');
    const alpha = clamp(field * shimmer * (pickMale ? mG : fG) * (0.44 + beat.pulse * 0.22), 0, 0.72);
    const r = (1.3 + hash1D(i, 9151) * 2.1) * (0.85 + beat.pulse * 0.22);
    stampGlow(ctx, px, py, r * 2.4, col, alpha, false);
  }
  ctx.restore();
}

/**
 * Minimal cold engineering HV-transformer micro-telemetry in extreme outer margins (<= 30% luminance!)
 * Anti-exposition compliant: pure authentic neon ballast / relay / current telemetry, zero narration.
 */
function drawNeonHardwareTelemetry(ctx, w, h, t, neon, cam) {
  const fadeIn = smoothstep(89.25, 89.70, t);
  const fadeOut = 1 - smoothstep(95.95, 96.24, t);
  const env = fadeIn * fadeOut;
  if (env <= 0.01) return;

  const fCurr = clamp(neon.female.glow * 28.4, 0, 34.0);
  const mCurr = clamp(neon.male.glow * 28.4, 0, 34.0);
  const fKv = clamp(neon.female.glow * 11.8, 0, 12.6);
  const mKv = clamp(neon.male.glow * 11.8, 0, 12.6);

  const fCol = neon.female.warmAM > 0.35 ? '#FFB28A' : '#F47BB8';
  const mCol = '#6AE8FF';
  const mutedSlate = '#7B88A6';
  const neutralLabel = '#B8C8E6';
  const fActive = neon.female.glow > 0.14;
  const mActive = neon.male.glow > 0.14;

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  // --- Left Margin Hardware Rail (x = 42, y = 260..410) ---
  const lx = 42;
  let ly = 260;
  ctx.textAlign = 'left';

  ctx.fillStyle = rgba(neutralLabel, 0.38 * env);
  ctx.fillText('HV_XFMR   12.0kV / 30mA', lx, ly);
  ly += 20;
  ctx.fillStyle = fActive ? rgba(fCol, 0.56 * env) : rgba(mutedSlate, 0.32 * env);
  ctx.fillText('GAS_F     Ne-10 (8.0 Torr)', lx, ly);
  ly += 18;
  ctx.fillStyle = mActive ? rgba(mCol, 0.56 * env) : rgba(mutedSlate, 0.32 * env);
  ctx.fillText('GAS_M     Ar-Hg (4.5 Torr)', lx, ly);
  ly += 24;

  // Relay channel state readout
  ctx.fillStyle = rgba(neutralLabel, 0.38 * env);
  ctx.fillText(`RELAY_CH  F[${neon.female.relay.padEnd(3, ' ')}] | M[${neon.male.relay.padEnd(3, ' ')}]`, lx, ly);
  ly += 26;

  // Compact live electrode current bars (I_F, I_M)
  const drawCurrentBar = (label, ma, col, isAct, yPos) => {
    const frac = clamp(ma / 32.0, 0, 1);
    ctx.fillStyle = rgba(neutralLabel, 0.36 * env);
    ctx.fillText(label, lx, yPos);
    const bx = lx + 34;
    const bw = 92;
    ctx.fillStyle = `rgba(140, 165, 210, ${(0.14 * env).toFixed(3)})`;
    ctx.fillRect(bx, yPos - 2.5, bw, 5);
    if (frac > 0.01) {
      ctx.fillStyle = rgba(col, 0.58 * env);
      ctx.fillRect(bx, yPos - 2.5, bw * frac, 5);
    }
    ctx.fillStyle = isAct ? rgba(col, 0.54 * env) : rgba(mutedSlate, 0.32 * env);
    ctx.fillText(`${ma.toFixed(1).padStart(4, ' ')}mA`, bx + bw + 8, yPos);
  };
  drawCurrentBar('I_F', fCurr, fCol, fActive, ly);
  drawCurrentBar('I_M', mCurr, mCol, mActive, ly + 19);

  // --- Right Margin Optical / Polarity Rail (x = w - 42, y = 260..370) ---
  const rx = w - 42;
  let ry = 260;
  ctx.textAlign = 'right';

  const phaseTag =
    t < 91.02
      ? 'POL_CH   0xF // LOCK'
      : t < 91.95
        ? 'POL_CH   0xF -> 0xM'
        : t < 94.84
          ? 'POL_CH   0xM // LOCK'
          : t < 95.58
            ? 'PHASE    AM // WARM'
            : 'PHASE    PM // DUAL';

  ctx.fillStyle = rgba(neutralLabel, 0.38 * env);
  ctx.fillText('BAL_FREQ  120.0 Hz', rx, ry);
  ry += 20;
  ctx.fillStyle = rgba(t < 91.95 || (t >= 94.84 && t < 95.58) ? fCol : mCol, 0.54 * env);
  ctx.fillText(phaseTag, rx, ry);
  ry += 20;
  ctx.fillStyle = rgba(neutralLabel, 0.34 * env);
  ctx.fillText(`CAM_OPT   ${cam.zoom.toFixed(2)}x`, rx, ry);
  ry += 22;
  ctx.fillStyle = fActive ? rgba(fCol, 0.54 * env) : rgba(mutedSlate, 0.30 * env);
  ctx.fillText(`V_TUBE_F  ${fKv.toFixed(1)} kV`, rx, ry);
  ry += 18;
  ctx.fillStyle = mActive ? rgba(mCol, 0.54 * env) : rgba(mutedSlate, 0.30 * env);
  ctx.fillText(`V_TUBE_M  ${mKv.toFixed(1)} kV`, rx, ry);

  ctx.restore();
}

/**
 * Main Scene Renderer (`88.82s – 96.25s`)
 */
export function renderNeonGenderSwitchScene(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // 1. Pure Darkroom Studio Void (`#04040A`)
  ctx.save();
  ctx.fillStyle = '#04040A';
  ctx.fillRect(0, 0, w, h);

  const neon = computeNeonStates(t, beat);
  const cam = computeCameraState(t, beat);

  const femaleImg = assets?.neon_gemini_female_img || null;
  const maleImg = assets?.neon_gemini_male_img || null;
  const femaleSprites = getDarkroomSprites(femaleImg, 'female');
  const maleSprites = getDarkroomSprites(maleImg, 'male');

  // Subtle darkroom ambient atmospheric haze behind active neon tubes (radial cyclorama falloff)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (neon.female.glow > 0.02) {
    const fCol = neon.female.warmAM > 0.35 ? '#FF7BA4' : '#FF3E9D';
    const g = ctx.createRadialGradient(w * 0.5, h * 0.58, 30, w * 0.5, h * 0.56, w * 0.44);
    g.addColorStop(0, rgba(fCol, 0.10 * neon.female.glow));
    g.addColorStop(0.5, rgba('#9B3AFF', 0.045 * neon.female.glow));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (neon.male.glow > 0.02) {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.44, w * 0.48);
    g.addColorStop(0, rgba('#4CEEFF', 0.105 * neon.male.glow));
    g.addColorStop(0.48, rgba('#5A52FF', 0.055 * neon.male.glow));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 1b. Shared Unpowered 42U Dark Corridor Architecture & Handcrafted Wall-Mounted F / M / AM / PM Signs
  //     V7.0: Restrained ±2.2° wall-chase yaw & ±1.2° damped roll response on F->M and AM->PM switches!
  const DEG = Math.PI / 180;
  let hallYawPulseDeg = 0;
  let hallRollPulseDeg = 0;
  if (t < 91.05) {
    hallYawPulseDeg = -1.8 * smoothstep(88.86, 89.45, t);
    hallRollPulseDeg = -0.9 * smoothstep(88.86, 89.45, t);
  } else if (t < 94.82) {
    const fmW = springShift((t - 91.05) / 0.85);
    hallYawPulseDeg = lerp(-1.8, 2.2, fmW);
    hallRollPulseDeg = lerp(-0.9, 1.2, fmW);
  } else if (t < 95.36) {
    const amW = springShift((t - 94.82) / 0.28);
    hallYawPulseDeg = lerp(2.2, -2.2, amW);
    hallRollPulseDeg = lerp(1.2, -1.2, amW);
  } else {
    const pmW = springShift((t - 95.36) / 0.26);
    const plungeDamp = 1 - cam.plungeP;
    hallYawPulseDeg = lerp(-2.2, 2.2, pmW) * plungeDamp;
    hallRollPulseDeg = lerp(-1.2, 1.2, pmW) * plungeDamp;
  }

  const plungeTravel = cam.plungeP * 20.0;
  const hallCam = createHallCamera({
    w,
    h,
    posX: (cam.targetX - 960) * 0.016 - cam.orbitX * 0.032,
    posY: (540 - cam.targetY) * 0.006,
    posZ: -plungeTravel,
    yawRad: (cam.targetX - 960) * 0.00055 + cam.orbitX * 0.0014 + hallYawPulseDeg * DEG,
    pitchRad: (520 - cam.targetY) * 0.00045,
    rollRad: (cam.rollRad || 0) + hallRollPulseDeg * DEG,
    fovDeg: clamp(68 / Math.pow(clamp(cam.zoom, 0.85, 2.5), 0.42), 40, 74),
    cx: w * 0.5,
    cy: h * 0.5,
  });

  // Exclusive Toggle Sign States: F cuts cleanly when M strikes ON; AM cuts cleanly at 95.36s -> PM holds to 96.08s!
  const signF = computeSignIgnition(t, 88.84, 91.95, 11) + (t >= 94.82 && t < 95.36 ? computeSignIgnition(t, 94.82, 95.36, 19) * 0.45 : 0);
  const signM = computeSignIgnition(t, 91.92, 94.82, 23) + (t >= 95.36 ? computeSignIgnition(t, 95.36, 96.08, 29) * 0.72 : 0);
  const signAM = computeSignIgnition(t, 94.82, 95.36, 13) * (1 - smoothstep(95.36, 95.48, t));
  const signPM = computeSignIgnition(t, 95.36, 96.08, 27) * (1 - smoothstep(96.14, 96.48, t));

  const localLights = [];
  const wallMeshLights = [];
  if (signF > 0.06) {
    localLights.push({ side: -1, wz: -18.5, col: '#FF3E9D', intensity: signF * 0.85, radius: 16 });
    wallMeshLights.push({ side: -1, wy: 0.55, wz: -18.5, col: '#FF3E9D', intensity: signF * 0.95, radius: 5.5 });
  }
  if (signM > 0.06) {
    localLights.push({ side: 1, wz: -18.5, col: '#4CEEFF', intensity: signM * 0.85, radius: 16 });
    wallMeshLights.push({ side: 1, wy: 0.55, wz: -18.5, col: '#4CEEFF', intensity: signM * 0.95, radius: 5.5 });
  }
  if (signAM > 0.06) {
    localLights.push({ side: -1, wz: -23.0, col: '#FF84AA', intensity: signAM * 0.8, radius: 16 });
    wallMeshLights.push({ side: -1, wy: 4.35, wz: -23.0, col: '#FF84AA', intensity: signAM * 0.9, radius: 4.8 });
  }
  if (signPM > 0.06) {
    localLights.push({ side: 1, wz: -23.0, col: '#4CEEFF', intensity: signPM * 0.8, radius: 16 });
    wallMeshLights.push({ side: 1, wy: 4.35, wz: -23.0, col: '#4CEEFF', intensity: signPM * 0.9, radius: 4.8 });
  }

  const hallAlpha = smoothstep(88.82, 89.22, t) * (1 - smoothstep(96.22, 96.62, t));
  drawArchitecturalDarkCorridor(ctx, hallCam, {
    t,
    alpha: hallAlpha,
    leftLight: {
      col: neon.female.warmAM > 0.35 ? '#FF7BA4' : '#FF3E9D',
      intensity: clamp(neon.female.glow * 0.85 + signF * 0.4 + signAM * 0.45, 0, 1.0),
    },
    rightLight: {
      col: '#4CEEFF',
      intensity: clamp(neon.male.glow * 0.85 + signM * 0.4 + signPM * 0.45, 0, 1.0),
    },
    centerLight: {
      col: neon.male.glow > neon.female.glow ? '#6E8BFF' : '#D85CFF',
      intensity: clamp((neon.female.glow + neon.male.glow) * 0.35, 0.14, 0.72),
    },
    localLights,
    rackVisibility: 0.86,
    powerOnProgress: 0,
    travelOffsetZ: plungeTravel,
    drawFloorGrid: true,
  });

  // Unified continuous dark wire-mesh panels on left/right 42U corridor walls illuminated locally by F / M / AM / PM
  if (hallAlpha > 0.01 && wallMeshLights.length > 0) {
    drawUnifiedWireMeshCage(ctx, hallCam, {
      mode: 'side_walls',
      zStart: -12.5,
      zEnd: -28.0,
      minY: -4.25,
      maxY: 7.4,
      spacing: 0.56,
      lights: wallMeshLights,
      alpha: hallAlpha,
    });
  }

  // Handcrafted Physical Bent-Glass Wall Signs: F (left 42U wall) & M (right 42U wall) + high AM / PM bays!
  if (hallAlpha > 0.01) {
    drawHandcraftedNeonSign3D(ctx, hallCam, {
      text: 'F',
      style: 'boxed_tube',
      color: neon.female.warmAM > 0.35 ? '#FF7BA4' : '#FF3E9D',
      coreColor: '#FFEAF5',
      bloomColor: '#D840A8',
      letterSpacing: 0.02,
      showAcrylic: true,
      showCables: true,
      showChains: false,
      seed: 51,
      placement: 'left_wall',
      centerY: 0.55,
      centerZ: -18.5,
      textHeightM: 2.75,
      tiltDeg: -2.2,
      intensity: signF * hallAlpha,
      spark: neon.female.spark * 0.6,
      unlitVisibility: 0.68 * hallAlpha,
      maxLuminance: 0.66,
      drawReflection: true,
      reflectionStrength: 0.24,
      masterAlpha: hallAlpha,
    });
    drawHandcraftedNeonSign3D(ctx, hallCam, {
      text: 'M',
      style: 'boxed_tube',
      color: '#4CEEFF',
      coreColor: '#EEFDFF',
      bloomColor: '#4A7EFF',
      letterSpacing: 0.02,
      showAcrylic: true,
      showCables: true,
      showChains: false,
      seed: 67,
      placement: 'right_wall',
      centerY: 0.55,
      centerZ: -18.5,
      textHeightM: 2.75,
      tiltDeg: 2.2,
      intensity: signM * hallAlpha,
      spark: neon.male.spark * 0.6,
      unlitVisibility: 0.68 * hallAlpha,
      maxLuminance: 0.66,
      drawReflection: true,
      reflectionStrength: 0.24,
      masterAlpha: hallAlpha,
    });

    // High distant architectural AM / PM pure hollow bent-glass neon bays mounted on upper left/right 42U walls
    drawHandcraftedNeonSign3D(ctx, hallCam, {
      text: 'AM',
      style: 'hollow_tube',
      color: '#FF84AA',
      coreColor: '#FFF2E8',
      bloomColor: '#FF6B9E',
      letterSpacing: 0.08,
      showAcrylic: true,
      showCables: false,
      showChains: true,
      seed: 83,
      placement: 'left_wall',
      centerY: 4.35,
      centerZ: -23.0,
      textHeightM: 1.75,
      tiltDeg: -3.0,
      intensity: signAM * hallAlpha,
      unlitVisibility: 0.50 * hallAlpha,
      maxLuminance: 0.62,
      drawReflection: false,
      masterAlpha: hallAlpha,
    });
    drawHandcraftedNeonSign3D(ctx, hallCam, {
      text: 'PM',
      style: 'hollow_tube',
      color: '#4CEEFF',
      coreColor: '#ECFCFF',
      bloomColor: '#4A7EFF',
      letterSpacing: 0.08,
      showAcrylic: true,
      showCables: false,
      showChains: true,
      seed: 97,
      placement: 'right_wall',
      centerY: 4.35,
      centerZ: -23.0,
      textHeightM: 1.75,
      tiltDeg: 3.0,
      intensity: signPM * hallAlpha,
      unlitVisibility: 0.50 * hallAlpha,
      maxLuminance: 0.62,
      drawReflection: false,
      masterAlpha: hallAlpha,
    });
  }

  // 2. World-Space Physical Staging Coordinates (grounded on shared studio floor plane)
  // Male stands slightly behind Female (`maleFloorY = 826` < `femaleFloorY = 862`), nudged +14px right
  // so his left shoe tucks cleanly behind Female's kneeling base (zero stray cyan sliver at bottom-left boot)
  // while leaving generous museum-grade headroom below the top header and clear floor space above bottom lyrics!
  const worldHorizonY = 736;
  const maleFloorY = 826;
  const femaleFloorY = 862;

  // Real 2.5D depth parallax during camera pullback, AM<->PM pendulum & true pass-through parting into Scene 5B!
  const plungePart = cam.plungeP * cam.plungeP;
  const maleParallaxX = -cam.orbitX * 0.42 + plungePart * 290;
  const femaleParallaxX = cam.orbitX * 0.85 - plungePart * 410;
  const malePartY = -plungePart * 68;
  const femalePartY = plungePart * 185;

  const maleScale = 0.742 * (1 + plungePart * 0.22);
  const maleW = 576 * maleScale;
  const maleH = 1024 * maleScale;
  const maleCenterX = 974 + maleParallaxX;
  // Male shoe bottom in PNG is y = 995, spine center is x = 290
  const maleRect = {
    x: maleCenterX - 290 * maleScale,
    y: maleFloorY + malePartY - 995 * maleScale,
    w: maleW,
    h: maleH,
  };

  const femaleScale = 0.612 * (1 + plungePart * 0.48);
  const femaleW = 576 * femaleScale;
  const femaleH = 1024 * femaleScale;
  const femaleCenterX = 960 + femaleParallaxX;
  // Female knee/base bottom in PNG is y = 871, spine/head center is x = 290
  const femaleRect = {
    x: femaleCenterX - 290 * femaleScale,
    y: femaleFloorY + femalePartY - 871 * femaleScale,
    w: femaleW,
    h: femaleH,
  };

  const maleStage = { rect: maleRect, centerX: maleCenterX, floorY: maleFloorY + malePartY };
  const femaleStage = { rect: femaleRect, centerX: femaleCenterX, floorY: femaleFloorY + femalePartY };

  // Male remains completely hidden in pitch darkness before 90.85s,
  // showing only a whisper-subtle 4% dark glass glint right at 91.02s before emerging cleanly during the pullback!
  const maleVis = smoothstep(90.85, 91.58, t);
  const sceneFadeIn = smoothstep(88.82, 88.90, t);
  // True Parallax Pass-Through: darkened figures part left/right off the lens edges & clear cleanly by 96.60s!
  const sceneFadeOut = 1 - smoothstep(96.20, 96.60, t);
  const masterVis = sceneFadeIn * sceneFadeOut;

  // 3. Apply Camera Transform (Zoom, Subtle Banking Roll & Tilt around target)
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  if (cam.rollRad) ctx.rotate(cam.rollRad);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.targetX, -cam.targetY);

  // 3a. Reflective Dark Studio Floor + Real Flipped Reflections + Neon Bounce Pools
  drawReflectiveStudioFloor(
    ctx,
    w,
    h,
    worldHorizonY,
    maleStage,
    femaleStage,
    neon,
    assets || {},
    maleSprites,
    femaleSprites,
    maleVis * masterVis
  );

  // 3b. Background Layer: Standing Male Gemini + Cool Electric Cyan-Indigo Neon Halo
  if (maleVis * masterVis > 0.005) {
    // Contact shadows anchoring Male's dress shoes firmly onto the floor
    drawContactShadow(ctx, maleCenterX - 58, maleFloorY - 2, 74, 15, 0.92 * maleVis * masterVis);
    drawContactShadow(ctx, maleCenterX + 54, maleFloorY - 12, 62, 13, 0.85 * maleVis * masterVis);

    // Male bent-glass neon tube (behind his depth plane / hugging silhouette)
    drawNeonTubeContour(
      ctx,
      assets?.neon_male_contour,
      maleRect,
      'male',
      neon.male,
      neon.female.glow * 0.7,
      { unlitVisibility: maleVis * masterVis }
    );

    // Male darkroom-graded figure (lit by own cyan rim, subtle warm magenta bounce from Female below)
    drawDarkroomFigure(
      ctx,
      maleSprites,
      maleRect,
      neon.male.glow,
      neon.female.glow * 0.85,
      maleVis * masterVis,
      { isFemale: false }
    );

    // Shimmering cold starlight glints on his hairclip, ponytail star & shoulder constellation!
    const mBurst = t >= 91.95 && t < 92.60 ? Math.exp(-(t - 91.95) / 0.25) : t >= 95.60 ? Math.exp(-(t - 95.60) / 0.22) * 0.85 : 0;
    drawAnatomicalStarGlints(ctx, MALE_STARS, maleRect, neon.male.glow, t, beat, maleVis * masterVis, mBurst);

    // 3b-post. Soft 3D Darkroom Depth-Occlusion Veil directly behind foreground Female
    // Physically separates foreground Female from background Male so their neon halos never tangle flatly
    // and Male's lower legs/shoes recede smoothly behind her kneeling silhouette!
    ctx.save();
    const veilCx = femaleCenterX - 6;
    const veilCy = femaleFloorY - femaleH * 0.31;
    const veilRx = femaleW * 0.58;
    const veilRy = femaleH * 0.36;
    ctx.translate(veilCx, veilCy);
    ctx.scale(1, veilRy / veilRx);
    const veilGrad = ctx.createRadialGradient(0, 0, veilRx * 0.14, 0, 0, veilRx);
    const veilStrength = (0.58 + 0.16 * clamp(neon.female.glow, 0, 1)) * maleVis * masterVis;
    veilGrad.addColorStop(0.0, `rgba(4, 4, 10, ${(veilStrength * 1.05).toFixed(3)})`);
    veilGrad.addColorStop(0.55, `rgba(4, 4, 10, ${(veilStrength * 0.72).toFixed(3)})`);
    veilGrad.addColorStop(1.0, 'rgba(4, 4, 10, 0)');
    ctx.fillStyle = veilGrad;
    ctx.beginPath();
    ctx.arc(0, 0, veilRx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // 3c. Foreground Layer: Kneeling Female Gemini-chan + Warm Ne-10 Magenta Neon Halo
  // Contact shadow grounding her knees, shins, and shoes onto the reflective studio floor
  drawContactShadow(ctx, femaleCenterX + 8, femaleFloorY - 6, 178, 26, 0.96 * masterVis);

  // Female bent-glass neon tube
  drawNeonTubeContour(
    ctx,
    assets?.neon_female_contour,
    femaleRect,
    'female',
    neon.female,
    neon.male.glow * 0.95,
    { unlitVisibility: masterVis }
  );

  // Female darkroom-graded figure (lit by warm magenta rim when ON; backlit by Male's blazing cyan when OFF!)
  drawDarkroomFigure(
    ctx,
    femaleSprites,
    femaleRect,
    neon.female.glow,
    neon.male.glow * 1.05,
    masterVis,
    { isFemale: true, warmAM: neon.female.warmAM }
  );

  // Crisp temple star ornament & gold skirt star flares on Female
  const fBurst =
    (t >= 91.00 && t < 91.75 ? Math.exp(-(t - 91.00) / 0.24) : 0) +
    (t >= 94.88 && t < 95.55 ? Math.exp(-(t - 94.88) / 0.26) * 0.9 : 0) +
    (t >= 95.60 ? Math.exp(-(t - 95.60) / 0.22) * 0.65 : 0);
  drawAnatomicalStarGlints(ctx, FEMALE_STARS, femaleRect, neon.female.glow, t, beat, masterVis, fBurst);

  ctx.restore(); // End world camera transform

  // 4. Screen-Space Suspended Darkroom Dust Motes catching active neon light
  drawDarkroomDustMotes(ctx, w, h, t, neon, beat);

  // 5. Minimal Cold Engineering HV-Transformer Hardware Micro-Telemetry (extreme outer margins, <= 30% lum)
  drawNeonHardwareTelemetry(ctx, w, h, t, neon, cam);

  ctx.restore();
  return {
    ambientSpill: clamp(neon.female.glow + neon.male.glow, 0, 1.4),
    screenHorizonY: h * 0.5 + (worldHorizonY - cam.targetY) * cam.zoom,
  };
}
