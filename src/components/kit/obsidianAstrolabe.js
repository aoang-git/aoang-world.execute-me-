/**
 * Obsidian Astrolabe Genesis (`黑曜金沙 · 创世星盘`) — Act I Core Engine (`00:00.00 – 15.98s`)
 *
 * 100% deterministic, zero Math.random(), zero mutable cross-frame state, zero Canvas2D shadowBlur.
 * All geometry, line widths, typography, and particle radii scale proportionally from 1920×1080.
 *
 * Chapters:
 *   - Ch1 (`00.00 – 05.80s`): Power-line genesis -> 1.25s acoustic sand rise -> back-view silhouette
 *                             (`scene1_walk_cloud`) inside 5-layer 3D gilded astrolabe + obsidian mirror,
 *                             4.00s champagne-gold rim-light sweep, `PROTECTI✦N` title.
 *   - Ch2 (`05.80 – 11.20s`): 5.80–7.30s braided Golden Silk Veil transition -> asymmetric `scene1_point_cloud`
 *                             pointing to 3D astrolabe celestial star core (safe zone y >= 0.14h) ->
 *                             10.00s heterochromatic eye ignition + phase-lock tick wave + `INITIALIZATI✦N`.
 *   - Ch3 (`11.20 – 15.98s`): 11.20–12.65s downward mirror glide through golden stardust rain ->
 *                             12.65–15.10s `scene1_squat_cloud` reaching toward fallen star + twin mirror glow ->
 *                             15.10 / 15.55s double snare anticipation contraction & camera dolly-in.
 */

import { FONTS, PALETTE, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';
import { drawStarGlyphWord } from './mocapStage.js';
import { drawCrispCrossFlare } from './stardustMorph.js';

const MAX_PTS = 24000;
const BUCKET_COUNT = 4096;

// Pre-baked 12-bit RGB LUT (4,096 buckets) for zero-GC batched particle rendering
const COLOR_LUT = new Array(BUCKET_COUNT);
for (let ri = 0; ri < 16; ri++) {
  const rHex = (ri * 17).toString(16).padStart(2, '0');
  for (let gi = 0; gi < 16; gi++) {
    const gHex = (gi * 17).toString(16).padStart(2, '0');
    for (let bi = 0; bi < 16; bi++) {
      const bHex = (bi * 17).toString(16).padStart(2, '0');
      COLOR_LUT[(ri << 8) | (gi << 4) | bi] = `#${rHex}${gHex}${bHex}`;
    }
  }
}

// Deterministic per-particle seeds & bijective shuffle
const SEED_A = new Float32Array(MAX_PTS);
const SEED_B = new Float32Array(MAX_PTS);
const SEED_C = new Float32Array(MAX_PTS);
const SEED_D = new Float32Array(MAX_PTS);
const SIZE_JITTER = new Float32Array(MAX_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_PTS);
const PERM_SHUFFLE = new Int32Array(MAX_PTS);

for (let i = 0; i < MAX_PTS; i++) {
  SEED_A[i] = Math.max(1e-6, hash1D(i, 4101));
  SEED_B[i] = hash1D(i, 4111);
  SEED_C[i] = hash1D(i, 4127);
  SEED_D[i] = hash1D(i, 4139);
  const sv = hash1D(i, 4153);
  SIZE_JITTER[i] = sv > 0.965 ? 1.85 : sv > 0.80 ? 1.28 : 0.72 + sv * 0.44;
  TWINKLE_FREQ[i] = 2.4 + hash1D(i, 4159) * 5.8;
  TWINKLE_PHASE[i] = hash1D(i, 4177) * TAU;
  PERM_SHUFFLE[i] = i;
}
for (let i = MAX_PTS - 1; i > 0; i--) {
  const j = Math.floor(hash1D(i, 73121) * (i + 1));
  const tmp = PERM_SHUFFLE[i];
  PERM_SHUFFLE[i] = PERM_SHUFFLE[j];
  PERM_SHUFFLE[j] = tmp;
}

// 3-layer deterministic dust motes (background micro-stars, midground gold motes, foreground bokeh)
const BG_STAR_COUNT = 340;
const BG_X = new Float32Array(BG_STAR_COUNT);
const BG_Y = new Float32Array(BG_STAR_COUNT);
const BG_SZ = new Float32Array(BG_STAR_COUNT);
const BG_PH = new Float32Array(BG_STAR_COUNT);
const BG_TINT = new Uint8Array(BG_STAR_COUNT);
for (let i = 0; i < BG_STAR_COUNT; i++) {
  BG_X[i] = hash1D(i, 1201);
  BG_Y[i] = hash1D(i, 1213) * 0.79; // strictly above mirror horizon
  BG_SZ[i] = 0.65 + hash1D(i, 1223) * 1.45;
  BG_PH[i] = hash1D(i, 1231) * TAU;
  BG_TINT[i] = hash1D(i, 1237) < 0.62 ? 0 : hash1D(i, 1249) < 0.72 ? 1 : 2;
}
const BG_TINT_HEX = ['#F5D28A', '#B594FF', '#FFF3D4'];

const MID_MOTE_COUNT = 110;
const MID_X = new Float32Array(MID_MOTE_COUNT);
const MID_Y = new Float32Array(MID_MOTE_COUNT);
const MID_Z = new Float32Array(MID_MOTE_COUNT);
const MID_SZ = new Float32Array(MID_MOTE_COUNT);
const MID_PH = new Float32Array(MID_MOTE_COUNT);
const MID_SPD = new Float32Array(MID_MOTE_COUNT);
for (let i = 0; i < MID_MOTE_COUNT; i++) {
  MID_X[i] = (hash1D(i, 2111) - 0.5) * 4.4;
  MID_Y[i] = (hash1D(i, 2129) - 0.54) * 2.5;
  MID_Z[i] = 1.15 + hash1D(i, 2137) * 4.2;
  MID_SZ[i] = 1.0 + hash1D(i, 2143) * 2.2;
  MID_PH[i] = hash1D(i, 2153) * TAU;
  MID_SPD[i] = 0.25 + hash1D(i, 2161) * 0.65;
}

const FG_BOKEH_COUNT = 18;
const FG_BX = new Float32Array(FG_BOKEH_COUNT);
const FG_BY = new Float32Array(FG_BOKEH_COUNT);
const FG_BR = new Float32Array(FG_BOKEH_COUNT);
const FG_BPH = new Float32Array(FG_BOKEH_COUNT);
const FG_BCOL = new Uint8Array(FG_BOKEH_COUNT);
const FG_BOKEH_HEX = ['#F5D28A', '#FFE8A8', '#9B6BFF', '#E8B866'];
for (let i = 0; i < FG_BOKEH_COUNT; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  FG_BX[i] = 0.5 + side * (0.28 + hash1D(i, 3109) * 0.24);
  FG_BY[i] = 0.14 + hash1D(i, 3119) * 0.68;
  FG_BR[i] = 28 + hash1D(i, 3121) * 42;
  FG_BPH[i] = hash1D(i, 3137) * TAU;
  FG_BCOL[i] = i % FG_BOKEH_HEX.length;
}

// Reusable per-frame projection & bucket buffers (zero GC)
const SCR_X = new Float32Array(MAX_PTS);
const SCR_Y = new Float32Array(MAX_PTS);
const SCR_SZ = new Float32Array(MAX_PTS);
const SCR_A = new Float32Array(MAX_PTS);
const SCR_REF_Y = new Float32Array(MAX_PTS);
const SCR_REF_A = new Float32Array(MAX_PTS);

const HEAD_CORE = new Int32Array(BUCKET_COUNT);
const HEAD_RIM = new Int32Array(BUCKET_COUNT);
const HEAD_HOT = new Int32Array(BUCKET_COUNT);
const NEXT_CORE = new Int32Array(MAX_PTS);
const NEXT_RIM = new Int32Array(MAX_PTS);
const NEXT_HOT = new Int32Array(MAX_PTS);
const ACTIVE_CORE = new Int32Array(BUCKET_COUNT);
const ACTIVE_RIM = new Int32Array(BUCKET_COUNT);
const ACTIVE_HOT = new Int32Array(BUCKET_COUNT);

const PROJ_TMP = new Float32Array(3);
const PROJ_TMP2 = new Float32Array(3);
const POSE_CACHE = new WeakMap();

// Pre-computed acoustic beat times for mirror ripples
const BEAT_RIPPLE_TIMES = [1.25, 2.55, 4.00, 5.80, 7.30, 8.65, 10.00, 11.35, 12.65, 13.85, 15.10, 15.55];

function easeOutQuint(x) {
  const c = clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 5);
}

function easeInOutQuart(x) {
  const c = clamp(x, 0, 1);
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
}

/**
 * Compile point cloud into obsidian-velvet core + champagne-gold & royal-amethyst rim TypedArrays.
 */
function compileObsidianPose(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let cached = POSE_CACHE.get(asset);
  if (cached) return cached;

  const pts = asset.points;
  const count = Math.min(MAX_PTS, pts.length);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const normW = new Float32Array(count);
  const coreR = new Float32Array(count);
  const coreG = new Float32Array(count);
  const coreB = new Float32Array(count);
  const rimMix = new Float32Array(count); // 0 = obsidian core, 1 = champagne gold rim
  const tag = new Uint8Array(count);

  const wSamples = [];
  let minY = 9;
  let maxY = -9;
  for (let i = 0; i < count; i++) {
    const p = pts[i];
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
    if ((p[7] | 0) === 0) wSamples.push(p[2]);
  }
  wSamples.sort((a, b) => a - b);
  const wP15 = wSamples.length ? wSamples[Math.floor(wSamples.length * 0.15)] : 0.20;
  const wP95 = wSamples.length ? wSamples[Math.floor(wSamples.length * 0.95)] : 0.76;
  const wSpan = Math.max(0.14, wP95 - wP15);

  const eyeCx =
    asset.features?.leftEye && asset.features?.rightEye
      ? (asset.features.leftEye.x + asset.features.rightEye.x) * 0.5
      : 0;
  const eyeCy =
    asset.features?.leftEye && asset.features?.rightEye
      ? (asset.features.leftEye.y + asset.features.rightEye.y) * 0.5
      : -0.45;

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const px = p[0];
    const py = p[1];
    const pw = p[2];
    const pr0 = p[3];
    const pg0 = p[4];
    const pb0 = p[5];
    const tg = p[7] | 0;

    x[i] = px;
    y[i] = py;
    tag[i] = tg;

    const nw = clamp((pw - wP15) / wSpan, 0, 1);
    normW[i] = nw;

    const coreD = clamp(Math.hypot(px - eyeCx, (py - eyeCy) * 0.78) / 1.15, 0, 1);
    const isIris = tg === 1 || tg === 2;
    z[i] = isIris
      ? -0.045 + (SEED_C[i] - 0.5) * 0.016
      : (SEED_C[i] - 0.5) * 0.095 + coreD * 0.10 - 0.04;

    if (tg === 1) {
      // Left eye: crisp heterochromatic magenta (#FF3E9D)
      coreR[i] = 255;
      coreG[i] = 62;
      coreB[i] = 157;
      rimMix[i] = 1.0;
    } else if (tg === 2) {
      // Right eye: crisp heterochromatic warm gold (#FFC94A)
      coreR[i] = 255;
      coreG[i] = 201;
      coreB[i] = 74;
      rimMix[i] = 1.0;
    } else if (tg === 3) {
      // Star ornament accents: brilliant champagne gold (#FFE8A8 -> #FFF6DC)
      const hi = smoothstep(0.45, 0.95, nw);
      coreR[i] = 255;
      coreG[i] = lerp(226, 246, hi);
      coreB[i] = lerp(150, 214, hi);
      rimMix[i] = 1.0;
    } else {
      const origLum = (0.2126 * pr0 + 0.7152 * pg0 + 0.0722 * pb0) / 255;
      const warmHint = clamp((pr0 - pb0 - 6) / 56, 0, 1);

      // Obsidian dark-velvet core (nw < 0.44) -> Royal-amethyst mid-rim -> Champagne-gold outer stardust
      const goldWeight = clamp(
        smoothstep(0.54, 0.90, nw) * 0.92 + warmHint * 0.55 * smoothstep(0.32, 0.74, nw),
        0,
        1
      );
      rimMix[i] = goldWeight;

      if (nw < 0.44) {
        // Dark-velvet obsidian core so silhouette never washes out
        const coreT = nw / 0.44;
        const velLum = 0.55 + origLum * 0.55;
        coreR[i] = lerp(12, 54, coreT) * velLum;
        coreG[i] = lerp(8, 30, coreT) * velLum;
        coreB[i] = lerp(24, 96, coreT) * velLum;
      } else {
        // Royal-amethyst (#9B6BFF) blending into champagne gold (#E8B866 -> #FFE8A8)
        const midT = clamp((nw - 0.44) / 0.56, 0, 1);
        const ameR = lerp(88, 166, midT);
        const ameG = lerp(52, 114, midT);
        const ameB = lerp(186, 255, midT);

        const gldR = lerp(232, 255, smoothstep(0.55, 0.96, nw));
        const gldG = lerp(184, 236, smoothstep(0.55, 0.96, nw));
        const gldB = lerp(102, 174, smoothstep(0.55, 0.96, nw));

        const lumBoost = clamp(0.72 + Math.pow(origLum, 0.72) * 0.46, 0.65, 1.12);
        coreR[i] = lerp(ameR, gldR, goldWeight) * lumBoost;
        coreG[i] = lerp(ameG, gldG, goldWeight) * lumBoost;
        coreB[i] = lerp(ameB, gldB, goldWeight) * lumBoost;
      }
    }
  }

  cached = {
    count,
    x,
    y,
    z,
    normW,
    coreR,
    coreG,
    coreB,
    rimMix,
    tag,
    minY,
    maxY,
    leftEye: asset.features?.leftEye || null,
    rightEye: asset.features?.rightEye || null,
    fingerTip: asset.features?.fingerTip || null,
    reachHand: asset.features?.reachHand || null,
    starPeaks: Array.isArray(asset.features?.starPeaks) ? asset.features.starPeaks : [],
  };
  POSE_CACHE.set(asset, cached);
  return cached;
}

/**
 * Build 3D camera scaled proportionally from 1920×1080.
 */
function buildCamera(x, y, z, yaw, pitch, focal1080, roll, S) {
  return {
    x,
    y,
    z,
    yaw,
    pitch,
    focal: focal1080 * S,
    roll,
    cosYaw: Math.cos(yaw),
    sinYaw: Math.sin(yaw),
    cosPitch: Math.cos(pitch),
    sinPitch: Math.sin(pitch),
    cosRoll: Math.cos(roll),
    sinRoll: Math.sin(roll),
  };
}

function project3D(out3, wx, wy, wz, cam, w, h) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;

  const x1 = dx * cam.cosYaw - dz * cam.sinYaw;
  const z1 = dx * cam.sinYaw + dz * cam.cosYaw;

  const y2 = dy * cam.cosPitch - z1 * cam.sinPitch;
  const z2 = dy * cam.sinPitch + z1 * cam.cosPitch;

  if (z2 <= 0.16) {
    out3[2] = -1;
    return false;
  }

  let xr = x1;
  let yr = y2;
  if (cam.roll) {
    xr = x1 * cam.cosRoll - y2 * cam.sinRoll;
    yr = x1 * cam.sinRoll + y2 * cam.cosRoll;
  }

  const persp = cam.focal / z2;
  out3[0] = w * 0.5 + xr * persp;
  out3[1] = h * 0.5 + yr * persp;
  out3[2] = z2;
  return true;
}

/**
 * Evaluate cinema camera for 00:00.00 – 15.98s with alive breathing, asymmetric easing, and bass impulse.
 */
function evalAstrolabeCamera(t, beat, S) {
  const bass = beat?.bass || 0;
  const pulse = beat?.pulse || 0;

  // Subtle alive camera breathing (±2–4px drift + delicate roll)
  const breatheX = Math.sin(t * 0.72) * 0.012 + Math.cos(t * 0.37) * 0.006;
  const breatheY = Math.cos(t * 0.61) * 0.009;
  const breatheRoll = Math.sin(t * 0.48) * 0.0032;
  const bassKickZ = bass * 0.032;

  let x = 0;
  let y = 0.04;
  let z = 0;
  let yaw = 0;
  let pitch = 0;
  let focal = 1060;
  let roll = breatheRoll;

  if (t < 5.80) {
    // Ch1: Centered majestic reveal; gentle push-in after 1.25s kick
    const p = easeOutCubic(smoothstep(1.25, 5.60, t));
    x = Math.sin(p * Math.PI) * 0.08 + breatheX;
    y = lerp(0.12, 0.02, p) + breatheY;
    z = lerp(-0.18, 0.24, p) + bassKickZ;
    yaw = -x * 0.18;
    pitch = lerp(-0.018, 0.006, p);
    focal = lerp(1030, 1085, p);
  } else if (t < 7.30) {
    // Golden Silk Veil transition: gentle editorial drift right to frame asymmetric Ch2
    const u = easeInOutQuart((t - 5.80) / 1.50);
    x = lerp(0.0, 0.06, u) + breatheX;
    y = lerp(0.02, -0.02, u) + breatheY;
    z = lerp(0.24, 0.18, u) + bassKickZ;
    yaw = lerp(0.0, -0.015, u);
    pitch = lerp(0.006, -0.008, u);
    roll += Math.sin(u * Math.PI) * 0.014;
    focal = lerp(1085, 1048, u);
  } else if (t < 11.20) {
    // Ch2: Asymmetric editorial composition, 10.00s subtle snap-in on INITIALIZATION
    const p = easeOutCubic((t - 7.30) / 3.90);
    const hit10 = Math.exp(-Math.pow((t - 10.00) / 0.26, 2));
    x = lerp(0.06, -0.02, p) + breatheX;
    y = lerp(-0.02, -0.04, p) + breatheY;
    z = lerp(0.18, 0.42, p) + hit10 * 0.08 + bassKickZ;
    yaw = lerp(-0.015, 0.008, p);
    pitch = lerp(-0.008, -0.012, p);
    focal = lerp(1048, 1090, p) + hit10 * 18;
  } else if (t < 12.65) {
    // Ch3 Glide: Camera descends smoothly toward the liquid obsidian mirror through golden rain
    const u = easeInOutCubic((t - 11.20) / 1.45);
    x = lerp(-0.02, 0.02, u) + breatheX;
    y = lerp(-0.04, 0.28, u) + breatheY;
    z = lerp(0.42, 0.22, u) + bassKickZ;
    yaw = lerp(0.008, -0.010, u);
    pitch = lerp(-0.012, 0.052, u);
    roll -= Math.sin(u * Math.PI) * 0.011;
    focal = lerp(1090, 1040, u);
  } else {
    // Ch3 Squat + Double Snare Anticipation (`15.10s`, `15.55s`) dolly-in
    const p = easeOutCubic(clamp((t - 12.65) / 2.45, 0, 1));
    const coil1 = smoothstep(15.05, 15.48, t);
    const coil2 = smoothstep(15.50, 15.98, t);
    const coil = easeOutQuint(coil1) * 0.45 + easeOutQuint(coil2) * 0.55;
    x = lerp(0.02, -0.05, p) + lerp(0, -0.06, coil) + breatheX * (1 - coil * 0.6);
    y = lerp(0.28, 0.36, p) + lerp(0, 0.08, coil) + breatheY * (1 - coil * 0.6);
    z = lerp(0.22, 0.46, p) + coil * 0.36 + bassKickZ * (1 + coil * 0.5);
    yaw = lerp(-0.010, 0.012, p);
    pitch = lerp(0.052, 0.072, p) + coil * 0.016;
    focal = lerp(1040, 1080, p) + coil * 62 + pulse * 8;
  }

  return buildCamera(x, y, z, yaw, pitch, focal, roll, S);
}

/**
 * 1. Obsidian Void Backdrop + Soft Distant Horizon Haze + Liquid Black-Mirror Floor Plane
 */
function drawObsidianVoidAndMirror(ctx, w, h, t, beat, floorY, S, tension = 0) {
  const bass = beat?.bass || 0;
  const mid = beat?.mid || 0;

  // Deep obsidian-indigo radial void (#0A0716 -> #05030D -> #030208)
  const bgGrad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.42,
    0,
    w * 0.5,
    h * 0.48,
    Math.max(w, h) * 0.74
  );
  bgGrad.addColorStop(0.0, tension > 0.1 ? '#100A22' : '#0B0819');
  bgGrad.addColorStop(0.48, '#060410');
  bgGrad.addColorStop(1.0, '#030208');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft distant horizon haze right above floorY
  const hazeH = h * 0.14;
  const hazeGrad = ctx.createLinearGradient(0, floorY - hazeH, 0, floorY + h * 0.04);
  hazeGrad.addColorStop(0.0, 'rgba(18, 12, 36, 0)');
  hazeGrad.addColorStop(0.68, `rgba(28, 20, 48, ${0.28 + mid * 0.08})`);
  hazeGrad.addColorStop(0.92, `rgba(56, 42, 62, ${0.14 + bass * 0.06})`);
  hazeGrad.addColorStop(1.0, 'rgba(5, 3, 12, 0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, floorY - hazeH, w, hazeH + h * 0.04);

  // Liquid black-mirror floor plane (below floorY)
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  floorGrad.addColorStop(0.0, '#0A0716');
  floorGrad.addColorStop(0.18, '#06040E');
  floorGrad.addColorStop(0.65, '#030208');
  floorGrad.addColorStop(1.0, '#020105');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, w, h - floorY);

  // Whisper-thin gilded horizon specular sheen
  const horAlpha = smoothstep(0.20, 1.35, t) * (0.20 + bass * 0.08);
  if (horAlpha > 0.005) {
    const lineGrad = ctx.createLinearGradient(w * 0.08, 0, w * 0.92, 0);
    lineGrad.addColorStop(0.0, 'rgba(245, 210, 138, 0)');
    lineGrad.addColorStop(0.32, rgba('#8D62FF', horAlpha * 0.45));
    lineGrad.addColorStop(0.50, rgba('#F5D28A', horAlpha));
    lineGrad.addColorStop(0.68, rgba('#8D62FF', horAlpha * 0.45));
    lineGrad.addColorStop(1.0, 'rgba(245, 210, 138, 0)');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = Math.max(0.75, 1.0 * S);
    ctx.beginPath();
    ctx.moveTo(w * 0.08, floorY);
    ctx.lineTo(w * 0.92, floorY);
    ctx.stroke();
  }
}

/**
 * Concentric champagne-gold surface ripples on the liquid obsidian mirror floor.
 */
function drawMirrorRipples(ctx, w, h, t, beat, floorY, anchorX, anchorY, S, opts = {}) {
  const { alpha = 1.0, tighten = 0, rainMode = 0 } = opts;
  if (alpha <= 0.01) return;

  const bass = beat?.bass || 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, floorY, w, h - floorY);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';

  // Ambient slow breathing rings around the silhouette / fallen star
  for (let k = 0; k < 3; k++) {
    const phase = (t * 0.34 + k / 3) % 1.0;
    const radFactor = tighten > 0.01 ? lerp(phase, 1 - phase * 0.82, tighten) : phase;
    const rx = (52 + radFactor * 360) * S * (1 - tighten * 0.32);
    const ry = rx * 0.175;
    const a = Math.sin(phase * Math.PI) * (0.14 + bass * 0.09) * alpha;
    if (a <= 0.005) continue;
    ctx.strokeStyle = rgba(k === 1 ? '#9B6BFF' : '#F5D28A', a);
    ctx.lineWidth = Math.max(0.65, (1.35 - phase * 0.65) * S);
    ctx.beginPath();
    ctx.ellipse(anchorX, anchorY, rx, ry, 0, 0, TAU);
    ctx.stroke();
  }

  // Beat-synced champagne-gold impact ripples
  for (let i = 0; i < BEAT_RIPPLE_TIMES.length; i++) {
    const dt = t - BEAT_RIPPLE_TIMES[i];
    if (dt < 0 || dt > 1.85) continue;
    const p = dt / 1.85;
    const ep = easeOutCubic(p);
    const isSnare = BEAT_RIPPLE_TIMES[i] >= 15.0;
    const rx = (isSnare ? lerp(290, 32, ep) : 34 + ep * 460) * S;
    const ry = rx * 0.18;
    const a = (1 - p) * (1 - p) * (isSnare ? 0.56 : 0.34 + bass * 0.18) * alpha;
    if (a <= 0.006) continue;

    ctx.strokeStyle = rgba('#FFE8A8', a);
    ctx.lineWidth = Math.max(0.75, (2.1 - p * 1.2) * S);
    ctx.beginPath();
    ctx.ellipse(anchorX, anchorY, rx, ry, 0, 0, TAU);
    ctx.stroke();

    // Secondary harmonic inner echo
    ctx.strokeStyle = rgba('#9B6BFF', a * 0.42);
    ctx.lineWidth = Math.max(0.6, 0.95 * S);
    ctx.beginPath();
    ctx.ellipse(anchorX, anchorY, rx * 0.78, ry * 0.78, 0, 0, TAU);
    ctx.stroke();
  }

  // Ch3 golden stardust rain splash ripples (11.20 – 12.90s)
  if (rainMode > 0.02) {
    for (let i = 0; i < 14; i++) {
      const cyc = (t * (0.65 + hash1D(i, 5501) * 0.55) + hash1D(i, 5507)) % 1.0;
      const rx0 = w * (0.12 + hash1D(i, 5519) * 0.76);
      const ry0 = floorY + (0.02 + hash1D(i, 5527) * 0.18) * h;
      const r = (8 + easeOutCubic(cyc) * 62) * S;
      const a = (1 - cyc) * (1 - cyc) * 0.28 * rainMode * alpha;
      if (a <= 0.005) continue;
      ctx.strokeStyle = rgba('#F5D28A', a);
      ctx.lineWidth = Math.max(0.6, 1.0 * S);
      ctx.beginPath();
      ctx.ellipse(rx0, ry0, r, r * 0.20, 0, 0, TAU);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Background micro-stars + Midground floating gold dust (with Ch3 rain mode) + Foreground bokeh
 */
function drawDustLayer(ctx, w, h, t, beat, cam, floorY, S, layer, opts = {}) {
  const { alpha = 1.0, rainMix = 0, suspend = 0 } = opts;
  if (alpha <= 0.01) return;
  const high = beat?.high || 0;

  ctx.save();
  if (layer === 'bg') {
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < BG_STAR_COUNT; i++) {
      const sx = ((BG_X[i] * w - cam.x * 42 * S) % w + w) % w;
      const sy = BG_Y[i] * floorY;
      const tw = 0.42 + 0.58 * Math.sin(t * (1.8 + (i % 5) * 0.55) + BG_PH[i]);
      const a = (0.14 + tw * 0.36 + high * 0.14) * alpha;
      if (a <= 0.02) continue;
      const sz = BG_SZ[i] * S;
      ctx.fillStyle = rgba(BG_TINT_HEX[BG_TINT[i]], a);
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
  } else if (layer === 'mid') {
    ctx.globalCompositeOperation = 'lighter';
    const timeFlow = t * (1 - suspend * 0.85);
    for (let i = 0; i < MID_MOTE_COUNT; i++) {
      let wx = MID_X[i] + Math.sin(timeFlow * 0.45 + MID_PH[i]) * 0.16;
      let wy = MID_Y[i] + Math.cos(timeFlow * 0.38 + MID_PH[i]) * 0.12;
      const wz = MID_Z[i];

      if (rainMix > 0.02) {
        // Graceful falling golden stardust rain
        const drop = ((t * (0.72 + MID_SPD[i] * 0.45) + hash1D(i, 6101)) % 1.0);
        wy = lerp(wy, -1.35 + drop * 2.45, rainMix);
        wx += Math.sin(t * 1.1 + i) * 0.03 * rainMix;
      }

      if (!project3D(PROJ_TMP, wx, wy, wz, cam, w, h)) continue;
      const sx = PROJ_TMP[0];
      const sy = PROJ_TMP[1];
      const rz = PROJ_TMP[2];
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > floorY + 8) continue;

      const tw = 0.5 + 0.5 * Math.sin(t * (2.6 + MID_SPD[i] * 3.0) + MID_PH[i]);
      const a = (0.22 + tw * 0.46 + high * 0.20) * alpha * smoothstep(0.4, 1.4, rz);
      if (a <= 0.02) continue;

      const sz = clamp(MID_SZ[i] * (2.4 / rz) * S, 0.8 * S, 3.8 * S);
      const isGold = i % 4 !== 0;
      const col = isGold ? (i % 2 === 0 ? '#FFE8A8' : '#E8B866') : '#9B6BFF';

      if (rainMix > 0.15) {
        // Subtle falling raindrop micro-trail
        const streakLen = (6 + MID_SPD[i] * 14) * rainMix * (1 - suspend * 0.85) * S;
        ctx.strokeStyle = rgba(col, a * 0.65);
        ctx.lineWidth = Math.max(0.7, sz * 0.55);
        ctx.beginPath();
        ctx.moveTo(sx, sy - streakLen);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }

      ctx.fillStyle = rgba(col, a);
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      if (i % 11 === 0 && tw > 0.72) {
        drawCrispCrossFlare(ctx, sx, sy, sz * 3.2, '#FFF3D4', a * 0.78);
      }
    }
  } else if (layer === 'fg') {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < FG_BOKEH_COUNT; i++) {
      const driftX = Math.sin(t * 0.28 + FG_BPH[i]) * 26 * S;
      const driftY = Math.cos(t * 0.22 + FG_BPH[i]) * 18 * S;
      const sx = FG_BX[i] * w + driftX;
      const sy = FG_BY[i] * h + driftY;
      const a = (0.026 + 0.022 * Math.sin(t * 0.9 + FG_BPH[i])) * alpha;
      if (a <= 0.004) continue;
      stampGlow(ctx, sx, sy, FG_BR[i] * S, FG_BOKEH_HEX[FG_BCOL[i]], a, true);
    }
  }
  ctx.restore();
}

/**
 * Evaluate a point on a 3D tilted astrolabe ring.
 */
function evalRing3D(out3, ring, ang) {
  const lx = Math.cos(ang) * ring.r;
  const lz0 = Math.sin(ang) * ring.r;
  const cosX = Math.cos(ring.tiltX);
  const sinX = Math.sin(ring.tiltX);
  const cosZ = Math.cos(ring.tiltZ);
  const sinZ = Math.sin(ring.tiltZ);
  const ly1 = -lz0 * sinX;
  const lz1 = lz0 * cosX;
  out3[0] = ring.cx + (lx * cosZ - ly1 * sinZ);
  out3[1] = ring.cy + (lx * sinZ + ly1 * cosZ);
  out3[2] = ring.cz + lz1;
  return out3;
}

/**
 * 2. 3D Multi-Layer Gilded Celestial Astrolabe (depth-sorted back/front halves around subjectZ).
 * Features hairline champagne gold & royal-amethyst rings, radial degree ticks, rotating vernier arcs,
 * and minimal diegetic micro-index numerals etched along the primary rings.
 */
function buildAstrolabeRings(t, center, opts = {}) {
  const {
    scale = 1.0,
    alpha = 1.0,
    phaseLock = 0, // 10.00s lock pulse
    contract = 0,  // 15.10–15.98s snare contraction
    tiltBiasX = 0,
  } = opts;

  const sc = scale * lerp(1.0, 0.34, contract);
  const spinSlow = t * (0.14 + phaseLock * 0.06);

  return [
    // 0: Distant faint celestial meridian ring
    {
      cx: center.x,
      cy: center.y - 0.06,
      cz: center.z + 1.35,
      r: 2.35 * sc,
      tiltX: 0.42 + tiltBiasX * 0.4 + Math.sin(t * 0.22) * 0.04,
      tiltZ: -0.26,
      rot: -spinSlow * 0.45,
      color: '#8D62FF',
      accent: '#F5D28A',
      width: 0.72,
      alpha: alpha * 0.26,
      ticks: 36,
      majorEvery: 6,
      vernier: false,
      numerals: false,
      glow: false,
    },
    // 1: Primary midground outer champagne-gold astrolabe ring (with degree ticks + micro numerals)
    {
      cx: center.x,
      cy: center.y + 0.04,
      cz: center.z,
      r: 1.56 * sc,
      tiltX: 0.26 + tiltBiasX + Math.sin(t * 0.35) * 0.035,
      tiltZ: -0.09 + Math.cos(t * 0.28) * 0.025,
      rot: spinSlow + phaseLock * 0.18,
      color: '#F5D28A',
      accent: '#FFE8A8',
      width: 1.15,
      alpha: alpha * (0.68 + phaseLock * 0.22),
      ticks: 72,
      majorEvery: 6,
      vernier: true,
      numerals: true,
      glow: true,
    },
    // 2: Primary midground inner counter-rotating royal-amethyst ring
    {
      cx: center.x,
      cy: center.y + 0.08,
      cz: center.z,
      r: 1.24 * sc,
      tiltX: 0.38 + tiltBiasX * 0.85 + Math.cos(t * 0.42) * 0.04,
      tiltZ: 0.16,
      rot: -spinSlow * 1.35 - phaseLock * 0.24,
      color: '#8D62FF',
      accent: '#F5D28A',
      width: 0.95,
      alpha: alpha * (0.56 + phaseLock * 0.20),
      ticks: 48,
      majorEvery: 4,
      vernier: true,
      numerals: false,
      glow: false,
    },
    // 3: Oblique steep meridian ring (creates true 3D armillary depth)
    {
      cx: center.x,
      cy: center.y - 0.02,
      cz: center.z,
      r: 1.40 * sc,
      tiltX: 1.12 + tiltBiasX * 0.3 + Math.sin(t * 0.31) * 0.05,
      tiltZ: 0.48,
      rot: spinSlow * 0.82,
      color: '#E8B866',
      accent: '#FFE8A8',
      width: 0.88,
      alpha: alpha * 0.42,
      ticks: 36,
      majorEvery: 6,
      vernier: false,
      numerals: false,
      glow: false,
    },
    // 4: Large foreground sweeping gilded arc (close depth parallax)
    {
      cx: center.x + 0.18,
      cy: center.y + 0.18,
      cz: center.z - 0.72,
      r: 2.15 * sc,
      tiltX: 0.22 + tiltBiasX * 0.6,
      tiltZ: -0.22,
      rot: -spinSlow * 0.62,
      color: '#F5D28A',
      accent: '#FFE8A8',
      width: 1.45,
      alpha: alpha * 0.38,
      ticks: 24,
      majorEvery: 4,
      vernier: false,
      numerals: false,
      glow: true,
    },
  ];
}

const MICRO_INDICES = ['00°', '30°', '60°', '90°', '120°', '150°', '180°', '210°', '240°', '270°', '300°', '330°'];

/**
 * Render either the back half (`pass === 'back'`, wz >= splitZ) or front half (`pass === 'front'`, wz < splitZ)
 * of the 3D astrolabe rings so the silhouette sits genuinely inside the armillary rings.
 */
function renderAstrolabePass(ctx, w, h, t, beat, cam, rings, splitZ, pass, S, opts = {}) {
  const { tickWave = 0, floorY = h * 0.785 } = opts;
  const high = beat?.high || 0;
  const segs = 96;
  const pA = new Float32Array(3);
  const pB = new Float32Array(3);
  const wA = new Float32Array(3);
  const wB = new Float32Array(3);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    if (!ring || ring.alpha <= 0.008) continue;

    // 1) Ring arc segments filtered by back/front depth pass
    ctx.strokeStyle = rgba(ring.color, ring.alpha * (pass === 'front' ? 0.78 : 0.48));
    ctx.lineWidth = Math.max(0.65, ring.width * S);
    ctx.beginPath();
    let drawing = false;
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * TAU + ring.rot;
      evalRing3D(wA, ring, ang);
      const inPass = pass === 'back' ? wA[2] >= splitZ : wA[2] < splitZ;
      if (!inPass || !project3D(pA, wA[0], wA[1], wA[2], cam, w, h)) {
        drawing = false;
        continue;
      }
      if (!drawing) {
        ctx.moveTo(pA[0], pA[1]);
        drawing = true;
      } else {
        ctx.lineTo(pA[0], pA[1]);
      }
    }
    ctx.stroke();

    // Soft outer gilded aura stroke for hero rings
    if (ring.glow) {
      ctx.strokeStyle = rgba(ring.color, ring.alpha * (pass === 'front' ? 0.16 : 0.09));
      ctx.lineWidth = Math.max(2.0, ring.width * 4.2 * S);
      ctx.stroke();
    }

    // 2) Fine radial degree ticks
    if (ring.ticks > 0) {
      const tickCount = ring.ticks;
      ctx.lineWidth = Math.max(0.6, 0.85 * S);
      for (let k = 0; k < tickCount; k++) {
        const ang = (k / tickCount) * TAU + ring.rot;
        evalRing3D(wA, ring, ang);
        const inPass = pass === 'back' ? wA[2] >= splitZ : wA[2] < splitZ;
        if (!inPass) continue;

        const isMajor = k % ring.majorEvery === 0;
        const tickLen = (isMajor ? 0.082 : 0.036) * (1 + tickWave * 0.65);
        const rInner = ring.r - tickLen;
        const innerRing = { ...ring, r: rInner };
        evalRing3D(wB, innerRing, ang);

        if (!project3D(pA, wA[0], wA[1], wA[2], cam, w, h)) continue;
        if (!project3D(pB, wB[0], wB[1], wB[2], cam, w, h)) continue;
        if (pA[0] < -40 || pA[0] > w + 40 || pA[1] < -40 || pA[1] > h + 40) continue;

        const ta = ring.alpha * (isMajor ? 0.85 : 0.42) * (pass === 'front' ? 1.0 : 0.62) * (1 + tickWave * 0.55);
        ctx.strokeStyle = rgba(isMajor ? ring.accent : ring.color, ta);
        ctx.beginPath();
        ctx.moveTo(pA[0], pA[1]);
        ctx.lineTo(pB[0], pB[1]);
        ctx.stroke();

        // Diegetic micro-index numerals on major ticks (strictly inside safe zone y ∈ [0.13h, 0.84h])
        if (ring.numerals && isMajor && pass === 'front') {
          const idxNum = Math.floor(k / ring.majorEvery) % MICRO_INDICES.length;
          if (idxNum % 2 === 0 && pB[1] >= h * 0.14 && pB[1] <= floorY - 12 * S && pB[0] >= w * 0.06 && pB[0] <= w * 0.94) {
            ctx.font = `500 ${Math.max(8, Math.round(9.5 * S))}px ${FONTS.mono}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = rgba('#F5D28A', ring.alpha * 0.56);
            ctx.fillText(MICRO_INDICES[idxNum], pB[0], pB[1] - 7 * S);
          }
        }
      }
    }

    // 3) Rotating vernier caliper arc + diamond glint bead
    if (ring.vernier) {
      const vStart = ring.rot * 1.4 + (rIdx * 1.9);
      const vSpan = 0.56;
      const vSteps = 18;
      ctx.strokeStyle = rgba(ring.accent, ring.alpha * (pass === 'front' ? 0.92 : 0.52));
      ctx.lineWidth = Math.max(1.1, ring.width * 1.85 * S);
      ctx.beginPath();
      let vDraw = false;
      const outerR = { ...ring, r: ring.r + 0.032 };
      for (let s = 0; s <= vSteps; s++) {
        const a = vStart + (s / vSteps) * vSpan;
        evalRing3D(wA, outerR, a);
        const inPass = pass === 'back' ? wA[2] >= splitZ : wA[2] < splitZ;
        if (!inPass || !project3D(pA, wA[0], wA[1], wA[2], cam, w, h)) {
          vDraw = false;
          continue;
        }
        if (!vDraw) {
          ctx.moveTo(pA[0], pA[1]);
          vDraw = true;
        } else {
          ctx.lineTo(pA[0], pA[1]);
        }
      }
      ctx.stroke();

      // Vernier node diamond glint ✦
      evalRing3D(wA, outerR, vStart + vSpan * 0.5);
      const nodeInPass = pass === 'back' ? wA[2] >= splitZ : wA[2] < splitZ;
      if (nodeInPass && project3D(pA, wA[0], wA[1], wA[2], cam, w, h)) {
        const gR = (6.5 + high * 4.5 + tickWave * 5.0) * S;
        stampGlow(ctx, pA[0], pA[1], gR * 2.4, ring.accent, ring.alpha * 0.34, true);
        drawCrispCrossFlare(ctx, pA[0], pA[1], gR, '#FFF6DA', ring.alpha * 0.92);
      }
    }
  }

  ctx.restore();
}

/**
 * 3. Gilded-Obsidian Stardust Silhouette Renderer
 * Renders obsidian dark-velvet core (`source-over`) + champagne-gold & royal-amethyst rim stardust
 * + directional beat-synced rim-light sweep + pinpoint diamond `✦` glints + soft mirror floor reflection.
 */
function renderObsidianSilhouette(ctx, poseAsset, w, h, t, beat, cam, floorY, S, opts = {}) {
  const pose = compileObsidianPose(poseAsset);
  if (!pose) return null;

  const {
    wx0 = 0,
    wy0 = 0.08,
    wz0 = 3.15,
    scale = 1.0,
    rotY = 0,
    alpha = 1.0,
    sandGather = 1.0,       // 0 -> 1 rising acoustic golden sand condensation (Ch1)
    veilDissolve = 0,       // 0 -> 1 sweeping dissolve via Golden Silk Veil
    veilCondense = 1.0,     // 0 -> 1 sweeping condense via Golden Silk Veil
    veilFrontX = 0.5,       // normalized screen X [0..1] of sweeping veil front
    rainDissolve = 0,       // 0 -> 1 gentle dissolve into falling golden rain (Ch3 glide)
    rimSweepY = -99,        // normalized pose Y [-1..1] of champagne-gold rim-light wave
    rimSweepStrength = 0,   // [0..1]
    eyeIgnite = 0,          // [0..1] heterochromatic eye ignition
    eyeSparkle = 0,         // extra burst on 10.00s
    reflectAlpha = 0.52,    // mirror floor reflection strength
    suspend = 0,            // 15.10–15.98s breathless suspension
  } = opts;

  if (alpha <= 0.006) return null;

  const N = pose.count;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const high = beat?.high || 0;
  const mid = beat?.mid || 0;
  const pulse = beat?.pulse || 0;

  // Reset bucket heads
  HEAD_CORE.fill(-1);
  HEAD_RIM.fill(-1);
  HEAD_HOT.fill(-1);
  let activeCoreCount = 0;
  let activeRimCount = 0;
  let activeHotCount = 0;

  let magSumX = 0;
  let magSumY = 0;
  let magCnt = 0;
  let goldSumX = 0;
  let goldSumY = 0;
  let goldCnt = 0;

  const gatherCur = clamp(sandGather, 0, 1);
  const timeAlive = t * (1 - suspend * 0.78);

  for (let i = 0; i < N; i++) {
    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];

    let px = pose.x[i];
    let py = pose.y[i];
    let pz = pose.z[i];
    const nw = pose.normW[i];
    const tg = pose.tag[i];
    const isEye = tg === 1 || tg === 2;

    // Gentle alive micro-sway on outer hair & dress contours
    if (tg === 0) {
      const swayAmt = smoothstep(0.35, 0.92, nw) * (1 - suspend * 0.72);
      const wv = timeAlive * 1.65 - py * 2.5 + px * 1.3;
      px += Math.sin(wv) * 0.009 * swayAmt;
      py += Math.cos(wv * 0.85) * 0.006 * swayAmt;
    }

    let wx = wx0 + (px * cosR + pz * sinR) * scale;
    let wy = wy0 + py * scale;
    let wz = wz0 + (-px * sinR + pz * cosR) * scale;

    let vis = 1.0;
    let sandGlow = 0;

    // 1) Ch1 acoustic standing-wave golden sand rise (`01.25 – 02.45s`)
    if (gatherCur < 0.999) {
      // Bottom-to-top acoustic condensation
      const yFromBottom = clamp((pose.maxY - py) / Math.max(0.5, pose.maxY - pose.minY), 0, 1);
      const startG = yFromBottom * 0.34 + sA * 0.22;
      const lp = clamp((gatherCur - startG) / Math.max(0.32, 1 - startG), 0, 1);
      const ep = easeOutCubic(lp);
      const rem = 1 - ep;

      // Standing-wave horizontal filament at y ≈ 0.08 + acoustic sand dispersion
      const sandX = wx0 + (sB - 0.5) * 3.1 + Math.sin(sC * TAU * 3 + t * 2.4) * 0.14;
      const standingWaveY = 0.06 + Math.sin((sandX - wx0) * 5.2 + t * 3.8) * 0.16 * (0.4 + sD * 0.6);
      const sandY = lerp(standingWaveY, wy + 0.55 * rem, smoothstep(0.0, 0.45, lp));
      const sandZ = wz0 + (sC - 0.5) * 0.95;

      wx = lerp(sandX, wx, ep);
      wy = lerp(sandY, wy, ep);
      wz = lerp(sandZ, wz, ep);
      sandGlow = rem;
      vis *= smoothstep(0.0, 0.18, gatherCur + sA * 0.12);
    }

    // 2) Ch3 downward golden rain dissolve
    if (rainDissolve > 0.005) {
      const rp = smoothstep(sA * 0.45, sA * 0.45 + 0.55, rainDissolve);
      wy += rp * rp * (0.95 + sB * 0.85);
      wx += Math.sin(t * 2.4 + sC * TAU) * 0.12 * rp;
      vis *= 1 - smoothstep(0.45, 1.0, rp);
      sandGlow = Math.max(sandGlow, rp * 0.85);
    }

    if (vis <= 0.01) continue;
    if (!project3D(PROJ_TMP, wx, wy, wz, cam, w, h)) continue;

    let sx = PROJ_TMP[0];
    let sy = PROJ_TMP[1];
    const rz = PROJ_TMP[2];

    // 3) Golden Silk Veil organic directional dissolve / condense
    if (veilDissolve > 0.005) {
      const normSx = sx / w;
      const localD = clamp((veilFrontX - normSx + 0.22 + (sA - 0.5) * 0.18) / 0.34, 0, 1);
      const dp = easeInOutCubic(localD) * veilDissolve;
      if (dp > 0.01) {
        const sweepLift = dp * dp;
        sx -= sweepLift * (140 + sB * 180) * S;
        sy -= Math.sin(dp * Math.PI) * (55 + sC * 70) * S + sweepLift * 35 * S;
        vis *= 1 - smoothstep(0.35, 0.98, dp);
        sandGlow = Math.max(sandGlow, dp * 0.9);
      }
    }
    if (veilCondense < 0.995) {
      const normSx = sx / w;
      const localC = clamp((veilFrontX - normSx + 0.18 + (sB - 0.5) * 0.16) / 0.36, 0, 1);
      const cp = easeOutCubic(clamp(localC * (0.4 + veilCondense * 0.9), 0, 1));
      const rem = 1 - cp;
      if (rem > 0.005) {
        sx += rem * rem * (150 + sA * 160) * S;
        sy -= Math.sin(rem * Math.PI) * (48 + sC * 65) * S;
        vis *= smoothstep(0.02, 0.45, cp);
        sandGlow = Math.max(sandGlow, rem * 0.85);
      }
    }

    if (vis <= 0.01) continue;
    if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

    // Eye gating: keep eyes softly veiled until eyeIgnite > 0
    let pr = pose.coreR[i];
    let pg = pose.coreG[i];
    let pb = pose.coreB[i];
    let ptAlpha = vis * alpha;

    if (isEye) {
      if (eyeIgnite <= 0.02) {
        // Blend quietly into dark velvet face
        pr = 26;
        pg = 16;
        pb = 46;
        ptAlpha *= 0.55;
      } else {
        const boost = 1 + eyeSparkle * 0.35 + pulse * 0.15;
        pr = clamp(pr * boost, 0, 255);
        pg = clamp(pg * boost, 0, 255);
        pb = clamp(pb * boost, 0, 255);
        ptAlpha *= lerp(0.55, 1.0, eyeIgnite);
        if (tg === 1) {
          magSumX += sx;
          magSumY += sy;
          magCnt++;
        } else {
          goldSumX += sx;
          goldSumY += sy;
          goldCnt++;
        }
      }
    }

    // Directional champagne-gold rim-light sweep wave (e.g. 4.00s down hair & tail + beat.mid)
    let sweepHit = 0;
    if (rimSweepStrength > 0.01 && !isEye) {
      const distY = Math.abs(py - rimSweepY);
      if (distY < 0.34) {
        const k = 1 - distY / 0.34;
        sweepHit = k * k * (3 - 2 * k) * rimSweepStrength * (0.45 + pose.rimMix[i] * 0.55);
      }
    }

    const moltenMix = clamp(Math.max(sweepHit, sandGlow * 0.85, mid * 0.14 * pose.rimMix[i]), 0, 1);
    if (moltenMix > 0.01 && !isEye) {
      pr = lerp(pr, 255, moltenMix * 0.92);
      pg = lerp(pg, 232, moltenMix * 0.88);
      pb = lerp(pb, 168, moltenMix * 0.78);
    }

    // Twinkle modulation on bright rim stardust
    const tw = 0.72 + 0.28 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const depthScale = clamp(2.85 / Math.max(0.85, rz), 0.58, 1.55);
    const ptSz = clamp(SIZE_JITTER[i] * depthScale * (1.28 + sweepHit * 0.55) * S, 0.75 * S, 3.6 * S);

    // Quantize to 12-bit RGB bucket
    const ri = clamp((pr / 17) | 0, 0, 15);
    const gi = clamp((pg / 17) | 0, 0, 15);
    const bi = clamp((pb / 17) | 0, 0, 15);
    const bIdx = (ri << 8) | (gi << 4) | bi;

    SCR_X[i] = sx;
    SCR_Y[i] = sy;
    SCR_SZ[i] = ptSz;

    // Reflection coordinates (mirror below floorY)
    if (reflectAlpha > 0.01 && sy <= floorY + 6 * S) {
      const dyFloor = Math.max(0, floorY - sy);
      const refY = floorY + dyFloor * 0.72;
      const refFade = Math.exp(-dyFloor / (h * 0.24)) * reflectAlpha * ptAlpha;
      SCR_REF_Y[i] = refY;
      SCR_REF_A[i] = refFade;
    } else {
      SCR_REF_A[i] = 0;
    }

    // Classify into 3 optical tiers:
    //   1) Obsidian velvet core (source-over)
    //   2) Mid rim stardust (source-over)
    //   3) Top bright champagne-gold rim / star accents / ignited eyes (lighter)
    const isHot =
      (isEye && eyeIgnite > 0.15) ||
      tg === 3 ||
      nw >= 0.78 ||
      sweepHit > 0.32 ||
      sandGlow > 0.45;
    const isCore = !isHot && nw < 0.44;

    if (isHot) {
      SCR_A[i] = clamp(ptAlpha * (0.68 + tw * 0.32 + high * 0.18), 0, 1);
      if (HEAD_HOT[bIdx] === -1) ACTIVE_HOT[activeHotCount++] = bIdx;
      NEXT_HOT[i] = HEAD_HOT[bIdx];
      HEAD_HOT[bIdx] = i;
    } else if (isCore) {
      SCR_A[i] = clamp(ptAlpha * 0.90, 0, 0.96);
      if (HEAD_CORE[bIdx] === -1) ACTIVE_CORE[activeCoreCount++] = bIdx;
      NEXT_CORE[i] = HEAD_CORE[bIdx];
      HEAD_CORE[bIdx] = i;
    } else {
      SCR_A[i] = clamp(ptAlpha * (0.76 + tw * 0.20), 0, 0.98);
      if (HEAD_RIM[bIdx] === -1) ACTIVE_RIM[activeRimCount++] = bIdx;
      NEXT_RIM[i] = HEAD_RIM[bIdx];
      HEAD_RIM[bIdx] = i;
    }
  }

  // Pass 0: Soft mirror reflection below floorY (clipped to liquid obsidian plane, rippled horizontally)
  if (reflectAlpha > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, floorY, w, h - floorY);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    // Render reflected rim & hot particles (sampled every 2nd particle for silky performance & softness)
    for (let k = 0; k < activeRimCount; k++) {
      const bIdx = ACTIVE_RIM[k];
      ctx.fillStyle = COLOR_LUT[bIdx];
      for (let idx = HEAD_RIM[bIdx]; idx !== -1; idx = NEXT_RIM[idx]) {
        if ((idx & 1) !== 0) continue;
        const ra = SCR_REF_A[idx] * 0.34;
        if (ra <= 0.015) continue;
        const ry = SCR_REF_Y[idx];
        const ripX = Math.sin((ry - floorY) * (0.12 / S) + t * 2.6 + idx * 0.01) * (2.6 + (ry - floorY) * 0.028) * S;
        const sz = SCR_SZ[idx] * 1.15;
        ctx.globalAlpha = ra;
        ctx.fillRect(SCR_X[idx] + ripX - sz * 0.5, ry - sz * 0.5, sz * 1.25, sz);
      }
    }
    for (let k = 0; k < activeHotCount; k++) {
      const bIdx = ACTIVE_HOT[k];
      ctx.fillStyle = COLOR_LUT[bIdx];
      for (let idx = HEAD_HOT[bIdx]; idx !== -1; idx = NEXT_HOT[idx]) {
        const ra = SCR_REF_A[idx] * 0.44;
        if (ra <= 0.015) continue;
        const ry = SCR_REF_Y[idx];
        const ripX = Math.sin((ry - floorY) * (0.12 / S) + t * 2.6) * (2.8 + (ry - floorY) * 0.03) * S;
        const sz = SCR_SZ[idx] * 1.25;
        ctx.globalAlpha = ra;
        ctx.fillRect(SCR_X[idx] + ripX - sz * 0.5, ry - sz * 0.5, sz * 1.35, sz);
      }
    }
    ctx.restore();
  }

  // Pass 1: Obsidian Dark-Velvet Core (`source-over`)
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let k = 0; k < activeCoreCount; k++) {
    const bIdx = ACTIVE_CORE[k];
    ctx.fillStyle = COLOR_LUT[bIdx];
    for (let idx = HEAD_CORE[bIdx]; idx !== -1; idx = NEXT_CORE[idx]) {
      const sz = SCR_SZ[idx] * 1.25; // slightly fuller core coverage for rich velvet silhouette
      ctx.globalAlpha = SCR_A[idx];
      ctx.fillRect(SCR_X[idx] - sz * 0.5, SCR_Y[idx] - sz * 0.5, sz, sz);
    }
  }

  // Pass 2: Royal-Amethyst & Antique-Gold Mid Rim (`source-over`)
  for (let k = 0; k < activeRimCount; k++) {
    const bIdx = ACTIVE_RIM[k];
    ctx.fillStyle = COLOR_LUT[bIdx];
    for (let idx = HEAD_RIM[bIdx]; idx !== -1; idx = NEXT_RIM[idx]) {
      const sz = SCR_SZ[idx];
      ctx.globalAlpha = SCR_A[idx];
      ctx.fillRect(SCR_X[idx] - sz * 0.5, SCR_Y[idx] - sz * 0.5, sz, sz);
    }
  }

  // Pass 3: Luminous Champagne-Gold Top Rim & Star Accents (`lighter` only for top highlights)
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < activeHotCount; k++) {
    const bIdx = ACTIVE_HOT[k];
    ctx.fillStyle = COLOR_LUT[bIdx];
    for (let idx = HEAD_HOT[bIdx]; idx !== -1; idx = NEXT_HOT[idx]) {
      const sz = SCR_SZ[idx];
      ctx.globalAlpha = SCR_A[idx];
      ctx.fillRect(SCR_X[idx] - sz * 0.5, SCR_Y[idx] - sz * 0.5, sz, sz);
    }
  }
  ctx.globalAlpha = 1.0;

  // Pass 4: Pinpoint Diamond `✦` Glints on `starPeaks` (twinkling with `beat.high`)
  if (pose.starPeaks.length > 0 && gatherCur > 0.72 && rainDissolve < 0.35 && veilDissolve < 0.35 && veilCondense > 0.55) {
    const peakVis = smoothstep(0.72, 0.96, gatherCur) * (1 - rainDissolve * 2.5) * alpha;
    for (let k = 0; k < pose.starPeaks.length; k++) {
      const sp = pose.starPeaks[k];
      if (!sp || typeof sp.x !== 'number') continue;
      const wx = wx0 + sp.x * cosR * scale;
      const wy = wy0 + sp.y * scale;
      const wz = wz0 - sp.x * sinR * scale - 0.04;
      if (!project3D(PROJ_TMP, wx, wy, wz, cam, w, h)) continue;
      const tw = 0.45 + 0.55 * Math.sin(t * (3.1 + (k % 5) * 0.8) + k * 1.7);
      const swBoost = rimSweepStrength > 0.05 ? Math.exp(-Math.pow((sp.y - rimSweepY) / 0.24, 2)) * rimSweepStrength : 0;
      const rGlint = (4.2 + tw * 4.8 + high * 4.2 + swBoost * 7.5) * S;
      const ga = clamp(peakVis * (0.42 + tw * 0.45 + swBoost * 0.40), 0, 1);
      if (ga <= 0.03) continue;
      const gCol = k % 3 === 0 ? '#FFF6DC' : k % 3 === 1 ? '#FFE8A8' : '#D4B6FF';
      stampGlow(ctx, PROJ_TMP[0], PROJ_TMP[1], rGlint * 1.9, gCol, ga * 0.22, true);
      drawCrispCrossFlare(ctx, PROJ_TMP[0], PROJ_TMP[1], rGlint, gCol, ga);
    }
  }

  // Pass 5: Crisp Heterochromatic Eye Ignition (`#FF3E9D` left / `#FFC94A` right)
  if (eyeIgnite > 0.05 && (magCnt > 0 || goldCnt > 0)) {
    const eA = eyeIgnite * alpha;
    const flareR = (7.5 + eyeSparkle * 11.5 + pulse * 3.0) * S;
    if (magCnt > 0) {
      const mx = magSumX / magCnt;
      const my = magSumY / magCnt;
      stampGlow(ctx, mx, my, flareR * 2.1, '#FF3E9D', 0.36 * eA * (1 + eyeSparkle * 0.5), true);
      stampGlow(ctx, mx, my, flareR * 0.65, '#FFD0EA', 0.58 * eA, false);
      drawCrispCrossFlare(ctx, mx, my, flareR, '#FF7EC0', clamp(0.92 * eA, 0, 1));
    }
    if (goldCnt > 0) {
      const gx = goldSumX / goldCnt;
      const gy = goldSumY / goldCnt;
      stampGlow(ctx, gx, gy, flareR * 2.1, '#FFC94A', 0.36 * eA * (1 + eyeSparkle * 0.5), true);
      stampGlow(ctx, gx, gy, flareR * 0.65, '#FFF5D0', 0.58 * eA, false);
      drawCrispCrossFlare(ctx, gx, gy, flareR, '#FFE08A', clamp(0.92 * eA, 0, 1));
    }
  }

  ctx.restore();

  // Compute screen coordinates for key features (fingerTip, reachHand)
  let fingerScreen = null;
  if (pose.fingerTip) {
    const fx = wx0 + pose.fingerTip.x * cosR * scale;
    const fy = wy0 + pose.fingerTip.y * scale;
    const fz = wz0 - pose.fingerTip.x * sinR * scale;
    if (project3D(PROJ_TMP2, fx, fy, fz, cam, w, h)) {
      fingerScreen = { x: PROJ_TMP2[0], y: PROJ_TMP2[1] };
    }
  }
  let reachScreen = null;
  if (pose.reachHand) {
    const rx = wx0 + pose.reachHand.x * cosR * scale;
    const ry = wy0 + pose.reachHand.y * scale;
    const rz = wz0 - pose.reachHand.x * sinR * scale;
    if (project3D(PROJ_TMP2, rx, ry, rz, cam, w, h)) {
      reachScreen = { x: PROJ_TMP2[0], y: PROJ_TMP2[1] };
    }
  }

  return { fingerScreen, reachScreen };
}

/**
 * 4. Golden Silk Veil Transition (`05.80 – 07.30s`)
 * A sweeping foreground gilded astrolabe arc carrying 5 braided golden-violet silk stardust ribbons
 * across the frame to organically dissolve/reform silhouettes cinematically.
 */
function renderGoldenSilkVeil(ctx, w, h, t, beat, u, S) {
  if (u <= 0.005 || u >= 0.995) return;
  const env = Math.sin(u * Math.PI);
  const envSmooth = Math.pow(env, 0.72);
  const high = beat?.high || 0;

  // Sweep front glides smoothly from right-to-left across the frame
  const frontX = lerp(w * 1.18, -w * 0.18, easeInOutCubic(u));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1) Foreground sweeping gilded astrolabe carrier arc
  const arcSpanY = h * 0.92;
  const curveBulge = -w * 0.16 * (0.6 + 0.4 * Math.sin(u * Math.PI));
  ctx.strokeStyle = rgba('#F5D28A', 0.42 * envSmooth);
  ctx.lineWidth = Math.max(1.2, 1.8 * S);
  ctx.beginPath();
  for (let s = 0; s <= 48; s++) {
    const v = s / 48;
    const py = h * 0.04 + v * arcSpanY;
    const px = frontX + Math.sin(v * Math.PI) * curveBulge;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 2) 5 braided golden-violet silk ribbons trailing along the sweeping arc
  const strandColors = ['#FFE8A8', '#F5D28A', '#9B6BFF', '#E8B866', '#C29BFF'];
  for (let st = 0; st < 5; st++) {
    const phase = st * 1.25 + t * 2.2;
    const offsetX = (st - 2) * 28 * S;
    const ribbonW = (st === 0 || st === 1 ? 3.2 : 2.2) * S;

    // Soft translucent silk glow pass
    ctx.strokeStyle = rgba(strandColors[st], 0.16 * envSmooth);
    ctx.lineWidth = ribbonW * 5.2;
    ctx.beginPath();
    for (let s = 0; s <= 56; s++) {
      const v = s / 56;
      const py = h * 0.02 + v * h * 0.96;
      const braid = Math.sin(v * 9.5 + phase) * (24 + st * 5) * S * Math.sin(v * Math.PI);
      const px = frontX + offsetX + Math.sin(v * Math.PI) * curveBulge + braid;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Crisp silk filament core
    ctx.strokeStyle = rgba(strandColors[st], 0.48 * envSmooth);
    ctx.lineWidth = ribbonW * 0.72;
    ctx.stroke();
  }

  // 3) ~900 braided stardust grains dancing along the Golden Silk Veil
  const grainCount = 900;
  for (let i = 0; i < grainCount; i++) {
    const v = hash1D(i, 7103);
    const st = i % 5;
    const spread = (hash1D(i, 7109) - 0.5) * 185 * S;
    const py = h * 0.04 + v * h * 0.90 + (hash1D(i, 7121) - 0.5) * 28 * S;
    const braid = Math.sin(v * 9.5 + st * 1.25 + t * 2.2) * 32 * S * Math.sin(v * Math.PI);
    const px = frontX + Math.sin(v * Math.PI) * curveBulge + braid + spread;
    if (px < -20 || px > w + 20) continue;

    const tw = 0.45 + 0.55 * Math.sin(t * 5.2 + i * 0.73);
    const a = envSmooth * (0.28 + tw * 0.58) * Math.sin(v * Math.PI);
    if (a <= 0.02) continue;

    const sz = (0.9 + hash1D(i, 7127) * 2.3) * S;
    ctx.fillStyle = rgba(strandColors[st], a);
    ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);

    if (i % 37 === 0 && tw > 0.65) {
      drawCrispCrossFlare(ctx, px, py, (5.5 + high * 4.5) * S, '#FFF5D6', a * 0.88);
    }
  }

  ctx.restore();
}

/**
 * Ch1 Opening (`00.00 – 01.45s`): Hairline champagne-gold horizontal power line cutting across center,
 * shattering on the 1.25s kick into rising acoustic standing-wave golden sand.
 */
function renderOpeningPowerLine(ctx, w, h, t, beat, floorY, S) {
  if (t > 1.75) return;
  const cx = w * 0.5;
  const cy = h * 0.50;
  const bass = beat?.bass || 0;
  const mid = beat?.mid || 0;

  const cutIn = easeOutQuint(clamp((t - 0.04) / 0.85, 0, 1));
  const shatterP = clamp((t - 1.25) / 0.45, 0, 1);
  const lineFade = 1 - smoothstep(1.22, 1.48, t);
  const halfW = w * 0.44 * cutIn;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (lineFade > 0.01 && halfW > 2) {
    const segs = 96;
    const amp = (1.5 + mid * 8.5 + smoothstep(0.85, 1.25, t) * 11.0) * S;

    // Soft champagne-gold filament aura
    ctx.strokeStyle = rgba('#E8B866', 0.24 * lineFade);
    ctx.lineWidth = 5.5 * S;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const nx = u * 2 - 1;
      const sx = cx + nx * halfW;
      const env = Math.sin(u * Math.PI);
      const wy =
        (Math.sin(nx * 10.0 + t * 9.0) * 0.6 + Math.cos(nx * 24.0 - t * 16.0) * 0.4) *
        amp *
        env *
        smoothstep(0.25, 1.20, t);
      if (i === 0) ctx.moveTo(sx, cy + wy);
      else ctx.lineTo(sx, cy + wy);
    }
    ctx.stroke();

    // Hairline core
    ctx.strokeStyle = rgba('#FFF2CC', 0.92 * lineFade);
    ctx.lineWidth = Math.max(0.85, 1.25 * S);
    ctx.stroke();

    // Central ignition glint
    const cR = (10 + bass * 8 + smoothstep(0.9, 1.25, t) * 16) * S;
    stampGlow(ctx, cx, cy, cR * 2.8, '#F5D28A', 0.34 * lineFade, true);
    drawCrispCrossFlare(ctx, cx, cy, cR, '#FFF6DC', 0.92 * lineFade);

    // Subtle mirror reflection on obsidian floor
    const refY = floorY + (floorY - cy) * 0.45;
    if (refY < h) {
      ctx.save();
      ctx.translate(cx, refY);
      ctx.scale(3.6, 0.22);
      stampGlow(ctx, 0, 0, 48 * cutIn * S, '#E8B866', 0.14 * lineFade, true);
      ctx.restore();
    }
  }

  // Acoustic standing-wave golden sand nodes along the line & shattering upward at 1.25s
  const sandCount = 420;
  const sandVis = smoothstep(0.35, 1.05, t) * (1 - smoothstep(1.42, 1.75, t));
  if (sandVis > 0.01) {
    for (let i = 0; i < sandCount; i++) {
      const u = hash1D(i, 8801);
      const nx = u * 2 - 1;
      const baseX = cx + nx * halfW;
      const rise = shatterP > 0 ? easeOutCubic(shatterP) * (40 + hash1D(i, 8807) * 240) * S : 0;
      const waveY = Math.sin(nx * 12.0 + t * 8.0) * (10 + shatterP * 28) * S * Math.sin(u * Math.PI);
      const sx = baseX + Math.sin(i * 1.7 + t * 4.0) * shatterP * 22 * S;
      const sy = cy + waveY - rise + (hash1D(i, 8819) - 0.5) * (6 + shatterP * 38) * S;
      const sz = (0.9 + hash1D(i, 8821) * 1.8) * S;
      const col = i % 5 === 0 ? '#B594FF' : i % 2 === 0 ? '#FFE8A8' : '#E8B866';
      ctx.fillStyle = rgba(col, sandVis * (0.45 + 0.5 * Math.sin(t * 7 + i)));
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
  }

  ctx.restore();
}

/**
 * Luminous 3D Astrolabe Celestial Star Core (Ch2 pointed star & Ch3 fallen star with twin mirror glow).
 */
function drawCelestialStarCore(ctx, w, h, t, beat, sx, sy, floorY, S, opts = {}) {
  const {
    alpha = 1.0,
    radius = 22,
    burst = 0,
    drawMiniRings = true,
    drawMirrorTwin = false,
    accentHex = '#9B6BFF',
  } = opts;
  if (alpha <= 0.01) return;

  const pulse = beat?.pulse || 0;
  const high = beat?.high || 0;
  const rMain = (radius + pulse * 6.5 + burst * 18) * S;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft outer amethyst + champagne gold optical halo (zero shadowBlur)
  stampGlow(ctx, sx, sy, rMain * 3.1, accentHex, (0.22 + burst * 0.28) * alpha, true);
  stampGlow(ctx, sx, sy, rMain * 1.45, '#F5D28A', (0.38 + burst * 0.34) * alpha, true);
  stampGlow(ctx, sx, sy, rMain * 0.55, '#FFF8E4', (0.72 + burst * 0.25) * alpha, false);

  // Miniature precision astrolabe reticle rings around the celestial star core
  if (drawMiniRings) {
    const r1 = (32 + burst * 18) * S;
    const r2 = (48 + burst * 26) * S;

    ctx.strokeStyle = rgba('#F5D28A', (0.46 + burst * 0.35) * alpha);
    ctx.lineWidth = Math.max(0.75, 1.0 * S);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r1, r1 * 0.42, -0.32 + t * 0.12, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = rgba(accentHex, (0.36 + burst * 0.28) * alpha);
    ctx.lineWidth = Math.max(0.65, 0.85 * S);
    ctx.setLineDash([4 * S, 6 * S]);
    ctx.beginPath();
    ctx.arc(sx, sy, r2, t * 0.35, t * 0.35 + TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    // 12 micro radial degree ticks on star reticle
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + t * 0.25;
      const inR = r2 - 4 * S;
      const outR = r2 + (k % 3 === 0 ? 7 : 3.5) * S;
      ctx.strokeStyle = rgba('#FFE8A8', (0.32 + burst * 0.40) * alpha);
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * inR, sy + Math.sin(a) * inR);
      ctx.lineTo(sx + Math.cos(a) * outR, sy + Math.sin(a) * outR);
      ctx.stroke();
    }
  }

  // Crisp diamond cross flare ✦
  drawCrispCrossFlare(ctx, sx, sy, rMain, '#FFF6DA', clamp((0.95 + burst * 0.15) * alpha, 0, 1));
  drawCrispCrossFlare(ctx, sx + 22 * S, sy - 14 * S, (5.5 + high * 3.5) * S, '#FFE8A8', 0.62 * alpha);
  drawCrispCrossFlare(ctx, sx - 19 * S, sy + 16 * S, (4.8 + high * 3.0) * S, '#C49EFF', 0.56 * alpha);

  // Twin reflected glow on the liquid obsidian mirror below (for Ch3 fallen star)
  if (drawMirrorTwin && sy < floorY) {
    const dy = floorY - sy;
    const refY = floorY + dy * 0.85;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, floorY, w, h - floorY);
    ctx.clip();

    // Stretched liquid specular sheen right at the contact point
    ctx.save();
    ctx.translate(sx, floorY + 3 * S);
    ctx.scale(2.8, 0.28);
    stampGlow(ctx, 0, 0, rMain * 2.2, '#F5D28A', (0.28 + burst * 0.24) * alpha, true);
    ctx.restore();

    // Twin reflected star below surface
    stampGlow(ctx, sx, refY, rMain * 2.0, '#E8B866', (0.24 + burst * 0.22) * alpha, true);
    stampGlow(ctx, sx, refY, rMain * 0.65, '#FFF5D0', (0.48 + burst * 0.22) * alpha, false);
    drawCrispCrossFlare(ctx, sx, refY, rMain * 0.72, '#FFE8A8', 0.66 * alpha);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Master Renderer for Act I First Half (`00:00.00 – 15.98s`): Obsidian Astrolabe Genesis
 */
export function renderObsidianAstrolabeAct1(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const S = Math.min(w / 1920, h / 1080);

  const poseWalk = assets?.scene1_walk_cloud || assets?.stardust_chair || null;
  const posePoint = assets?.scene1_point_cloud || poseWalk;
  const poseSquat = assets?.scene1_squat_cloud || poseWalk;

  // Camera & mirror horizon plane
  const cam = evalAstrolabeCamera(t, beat, S);
  const glideMirrorP = smoothstep(11.20, 12.65, t);
  const snareCoilP = smoothstep(15.08, 15.98, t);
  const floorY = h * lerp(0.785, 0.742, glideMirrorP);

  // 1. Obsidian void backdrop + horizon haze + liquid black-mirror floor
  drawObsidianVoidAndMirror(ctx, w, h, t, beat, floorY, S, snareCoilP);

  // 2. Background micro-stars
  const bgStarAlpha = smoothstep(0.15, 1.35, t);
  drawDustLayer(ctx, w, h, t, beat, cam, floorY, S, 'bg', { alpha: bgStarAlpha });

  // Chapter state computation
  const isCh1 = t < 5.80;
  const isVeil = t >= 5.80 && t < 7.30;
  const isCh2 = t >= 7.30 && t < 11.20;
  const isCh3Glide = t >= 11.20 && t < 12.65;
  const isCh3 = t >= 12.65;

  // Opening power line (00.00 – 01.75s)
  if (t < 1.75) {
    renderOpeningPowerLine(ctx, w, h, t, beat, floorY, S);
  }

  // Determine active astrolabe center, scale, contraction, and floor ripple anchor
  let astroCenter = { x: 0.0, y: 0.08, z: 3.15 };
  let astroScale = 1.0;
  let astroAlpha = smoothstep(1.20, 2.15, t);
  let phaseLock = 0;
  let tickWave = 0;
  let contract = 0;
  let tiltBiasX = 0;
  let rippleAnchorX = w * 0.5;
  let rippleAnchorY = floorY + 14 * S;

  if (isVeil) {
    const u = easeInOutCubic((t - 5.80) / 1.50);
    astroCenter = { x: lerp(0.0, -0.32, u), y: lerp(0.08, -0.34, u), z: lerp(3.15, 3.25, u) };
    astroScale = lerp(1.0, 0.88, u);
  } else if (isCh2) {
    const hit10 = Math.exp(-Math.pow((t - 10.00) / 0.28, 2));
    astroCenter = { x: -0.32, y: -0.34, z: 3.25 };
    astroScale = 0.88 + hit10 * 0.06;
    phaseLock = hit10;
    tickWave = hit10;
    rippleAnchorX = w * 0.56;
  } else if (isCh3Glide) {
    const u = easeInOutCubic((t - 11.20) / 1.45);
    astroCenter = { x: lerp(-0.32, -0.18, u), y: lerp(-0.34, 0.44, u), z: lerp(3.25, 3.10, u) };
    astroScale = lerp(0.88, 0.92, u);
    tiltBiasX = lerp(0, 0.14, u);
    rippleAnchorX = w * 0.46;
  } else if (isCh3) {
    const snare1 = smoothstep(15.08, 15.42, t);
    const snare2 = smoothstep(15.52, 15.96, t);
    contract = easeOutQuint(snare1) * 0.46 + easeOutQuint(snare2) * 0.54;
    const snareHit =
      Math.exp(-Math.pow((t - 15.10) / 0.16, 2)) * 0.85 +
      Math.exp(-Math.pow((t - 15.55) / 0.16, 2)) * 1.10;
    astroCenter = {
      x: lerp(-0.18, -0.36, contract),
      y: lerp(0.44, 0.62, contract),
      z: 3.10,
    };
    astroScale = 0.92;
    tiltBiasX = 0.14;
    tickWave = snareHit;
    phaseLock = snareHit * 0.7;
    rippleAnchorX = w * 0.40;
    rippleAnchorY = floorY + 12 * S;
  }

  const rings = buildAstrolabeRings(t, astroCenter, {
    scale: astroScale,
    alpha: astroAlpha,
    phaseLock,
    contract,
    tiltBiasX,
  });

  // 3. Mirror floor ripples
  const rainMix = smoothstep(11.15, 11.55, t) * (1 - smoothstep(12.55, 13.05, t));
  drawMirrorRipples(ctx, w, h, t, beat, floorY, rippleAnchorX, rippleAnchorY, S, {
    alpha: smoothstep(0.65, 1.55, t),
    tighten: contract,
    rainMode: rainMix,
  });

  // 4. Astrolabe BACK pass (behind silhouette)
  renderAstrolabePass(ctx, w, h, t, beat, cam, rings, astroCenter.z, 'back', S, { tickWave, floorY });

  // 5. Midground floating champagne-gold stardust motes (turns into falling rain during Ch3 glide)
  drawDustLayer(ctx, w, h, t, beat, cam, floorY, S, 'mid', {
    alpha: smoothstep(0.60, 1.80, t) * 0.90,
    rainMix,
    suspend: contract,
  });

  // 6. Gilded-Obsidian Stardust Silhouette(s) + Mirror Reflection
  const splitZ = astroCenter.z;

  if (isCh1 && poseWalk) {
    const gather = clamp((t - 1.18) / 1.25, 0, 1);
    // 4.00s warm champagne-gold rim-light wave sweeping down her hair & tail
    const sweep4P = clamp((t - 3.88) / 1.15, 0, 1);
    const sweepY = lerp(-1.05, 1.05, easeInOutCubic(sweep4P));
    const sweepStr = Math.sin(sweep4P * Math.PI) * 0.95;

    renderObsidianSilhouette(ctx, poseWalk, w, h, t, beat, cam, floorY, S, {
      wx0: 0.0,
      wy0: 0.02,
      wz0: 3.15,
      scale: 0.88,
      rotY: Math.sin(t * 0.35) * 0.03,
      alpha: smoothstep(1.15, 1.55, t),
      sandGather: gather,
      rimSweepY: sweepY,
      rimSweepStrength: sweepStr,
      eyeIgnite: 0,
      reflectAlpha: 0.56 * smoothstep(1.35, 2.30, t),
    });
  } else if (isVeil) {
    const u = clamp((t - 5.80) / 1.50, 0, 1);
    const veilFrontNorm = lerp(1.14, -0.14, easeInOutCubic(u));

    if (poseWalk) {
      renderObsidianSilhouette(ctx, poseWalk, w, h, t, beat, cam, floorY, S, {
        wx0: 0.0,
        wy0: 0.02,
        wz0: 3.15,
        scale: 0.88,
        rotY: 0.02,
        alpha: 1 - smoothstep(0.55, 0.95, u),
        veilDissolve: smoothstep(0.0, 0.85, u),
        veilFrontX: veilFrontNorm,
        reflectAlpha: 0.45 * (1 - u),
      });
    }
    if (posePoint) {
      renderObsidianSilhouette(ctx, posePoint, w, h, t, beat, cam, floorY, S, {
        wx0: 0.30,
        wy0: 0.06,
        wz0: 3.25,
        scale: 0.84,
        rotY: 0.04,
        alpha: smoothstep(0.18, 0.72, u),
        veilCondense: smoothstep(0.15, 1.0, u),
        veilFrontX: veilFrontNorm,
        eyeIgnite: 0,
        reflectAlpha: 0.48 * smoothstep(0.30, 0.95, u),
      });
    }
  } else if (isCh2 && posePoint) {
    // 10.00s heterochromatic eye ignition + rim wave
    const eyeIgn = smoothstep(9.88, 10.12, t);
    const hit10 = Math.exp(-Math.pow((t - 10.00) / 0.26, 2));
    const sweep10P = clamp((t - 9.95) / 0.95, 0, 1);

    const res = renderObsidianSilhouette(ctx, posePoint, w, h, t, beat, cam, floorY, S, {
      wx0: 0.30,
      wy0: 0.06,
      wz0: 3.25,
      scale: 0.84,
      rotY: 0.04 + Math.sin((t - 7.30) * 0.45) * 0.025,
      alpha: 1.0,
      rimSweepY: lerp(-0.95, 0.95, easeOutCubic(sweep10P)),
      rimSweepStrength: Math.sin(sweep10P * Math.PI) * 0.75,
      eyeIgnite: eyeIgn,
      eyeSparkle: hit10,
      reflectAlpha: 0.54,
    });

    // Luminous 3D astrolabe celestial star core pointed to by her raised hand
    // Strictly inside safe zone y >= 0.14h (target ~0.21h), never colliding with top HUD!
    const starX = res?.fingerScreen
      ? clamp(res.fingerScreen.x - 105 * S, w * 0.22, w * 0.44)
      : w * 0.33;
    const starY = res?.fingerScreen
      ? clamp(res.fingerScreen.y - 68 * S, h * 0.185, h * 0.32)
      : h * 0.22;

    drawCelestialStarCore(ctx, w, h, t, beat, starX, starY, floorY, S, {
      alpha: smoothstep(7.25, 7.85, t),
      radius: 21,
      burst: hit10 * 1.15,
      drawMiniRings: true,
      drawMirrorTwin: false,
      accentHex: '#9B6BFF',
    });
  } else if (isCh3Glide) {
    const u = clamp((t - 11.20) / 1.45, 0, 1);
    if (posePoint && u < 0.78) {
      renderObsidianSilhouette(ctx, posePoint, w, h, t, beat, cam, floorY, S, {
        wx0: 0.30,
        wy0: 0.06,
        wz0: 3.25,
        scale: 0.84,
        rotY: 0.04,
        alpha: 1 - smoothstep(0.15, 0.75, u),
        rainDissolve: u,
        eyeIgnite: 1 - smoothstep(0.0, 0.35, u),
        reflectAlpha: 0.4 * (1 - u),
      });
    }
    if (poseSquat && u > 0.38) {
      const sqGather = smoothstep(0.38, 1.0, u);
      renderObsidianSilhouette(ctx, poseSquat, w, h, t, beat, cam, floorY, S, {
        wx0: 0.26,
        wy0: 0.24,
        wz0: 3.10,
        scale: 0.80,
        rotY: -0.05,
        alpha: sqGather,
        sandGather: sqGather,
        eyeIgnite: sqGather * 0.72,
        reflectAlpha: 0.56 * sqGather,
      });
    }
  } else if (isCh3 && poseSquat) {
    const snare1 = Math.exp(-Math.pow((t - 15.10) / 0.18, 2));
    const snare2 = Math.exp(-Math.pow((t - 15.55) / 0.18, 2));
    const snareBurst = snare1 * 0.88 + snare2 * 1.18;

    const res = renderObsidianSilhouette(ctx, poseSquat, w, h, t, beat, cam, floorY, S, {
      wx0: 0.26,
      wy0: 0.24,
      wz0: 3.10,
      scale: 0.80,
      rotY: -0.05 + Math.sin((t - 12.65) * 0.38) * 0.02,
      alpha: 1.0,
      rimSweepY: lerp(0.85, -0.75, clamp((t - 15.05) / 0.90, 0, 1)),
      rimSweepStrength: snareBurst * 0.55,
      eyeIgnite: 0.86 + snareBurst * 0.14,
      eyeSparkle: snareBurst * 0.55,
      reflectAlpha: 0.64,
      suspend: contract,
    });

    // Fallen golden star floating just above the liquid obsidian mirror surface with twin reflected glow
    const starX = res?.reachScreen
      ? clamp(res.reachScreen.x - 42 * S, w * 0.24, w * 0.48)
      : w * 0.39;
    const starY = clamp(floorY - 46 * S + Math.sin(t * 2.1) * 5 * S * (1 - contract), h * 0.58, floorY - 22 * S);

    drawCelestialStarCore(ctx, w, h, t, beat, starX, starY, floorY, S, {
      alpha: smoothstep(12.55, 13.15, t),
      radius: 17 + contract * 5,
      burst: snareBurst,
      drawMiniRings: true,
      drawMirrorTwin: true,
      accentHex: '#E8B866',
    });
  }

  // 7. Astrolabe FRONT pass (in front of silhouette for genuine 3D wrap-around depth)
  renderAstrolabePass(ctx, w, h, t, beat, cam, rings, splitZ, 'front', S, { tickWave, floorY });

  // 8. Sweeping Golden Silk Veil overlay (05.80 – 07.30s)
  if (isVeil) {
    renderGoldenSilkVeil(ctx, w, h, t, beat, clamp((t - 5.80) / 1.50, 0, 1), S);
  }

  // 9. Foreground out-of-focus golden bokeh dust motes
  drawDustLayer(ctx, w, h, t, beat, cam, floorY, S, 'fg', {
    alpha: smoothstep(1.20, 2.40, t) * (1 - contract * 0.35),
  });

  // 10. Understated gilded chapter typography — strictly inside safe zone y ∈ [0.13h, 0.86h],
  //     well clear of top HUD bar and character head/ears.
  const titleY = Math.round(h * 0.145);
  const titleFontSize = Math.max(18, Math.round(30 * S));
  const titleSpacing = Math.max(4, Math.round(7.5 * S));

  const protA = smoothstep(2.05, 2.55, t) * (1 - smoothstep(4.05, 4.65, t));
  if (protA > 0.01) {
    drawStarGlyphWord(ctx, 'PROTECTI✦N', w * 0.5, titleY, {
      fontSize: titleFontSize,
      alpha: protA * 0.52,
      starColor: '#FFE8A8',
      starPulse: beat?.pulse || 0,
      letterSpacing: titleSpacing,
    });
  }

  const objA = smoothstep(5.90, 6.28, t) * (1 - smoothstep(6.95, 7.28, t));
  if (objA > 0.01) {
    drawStarGlyphWord(ctx, 'OBJECT CREATI✦N', w * 0.5, titleY, {
      fontSize: Math.max(16, Math.round(27 * S)),
      alpha: objA * 0.44,
      starColor: '#FFE8A8',
      starPulse: beat?.pulse || 0,
      letterSpacing: Math.max(3, Math.round(6.5 * S)),
    });
  }

  const initA = smoothstep(9.55, 9.95, t) * (1 - smoothstep(10.85, 11.18, t));
  if (initA > 0.01) {
    // Positioned right-of-center to balance the upper-left celestial star with zero collision
    drawStarGlyphWord(ctx, 'INITIALIZATI✦N', w * 0.58, titleY, {
      fontSize: titleFontSize,
      alpha: initA * 0.54,
      starColor: '#FFE8A8',
      starPulse: beat?.pulse || 0,
      letterSpacing: titleSpacing,
    });
  }

  // Subtle double-snare contrast vignette coil (15.10 – 15.98s)
  if (contract > 0.02) {
    const vig = ctx.createRadialGradient(w * 0.42, floorY - 30 * S, h * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1.0, `rgba(2, 1, 6, ${0.42 * contract})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
}
