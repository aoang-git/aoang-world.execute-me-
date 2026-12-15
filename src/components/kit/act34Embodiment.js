/**
 * V8.0 Cinema Renderer — Act III & Act IV (`66.65s – 88.82s`)
 *
 * 100% Unified with Scene 1 (`stardustCorridor.js`) Crystal Stardust Physics, Texture,
 * Proportional Color Lift, Two-Pass Bucket Rendering (`source-over` dim + `lighter` bright),
 * Ambient Evaporating Wind-Drift Wisps, Rising Cosmic Embers & Unhurried Regal Pacing!
 *
 * Act III (`66.65–74.05s`, 7.40s — 4D Tesseract Containment & Cosmic Ribbon Gather):
 *   - 66.65–67.85s: Graceful unhurried staggered unfurl from Scene 2D's horizontal CRT beam into
 *                   a poised, calmly rotating 14,000-pt Scene 1-style crystal stardust twin-wing vortex
 *   - 67.40–73.85s: True 4D Hypercube (Tesseract — 16 vertices, 32 edges, smooth XW/YW/ZW 4D rotations,
 *                   4D->3D->2D perspective projection, w4 depth-weighted opacity & beat-pulsing vertex stars)
 *   - 72.70–74.35s: Unhurried 1.65s Scene 1-style diagonal cosmic S-ribbon gather seamlessly straddling
 *                   the 74.05s Act boundary -> condensing right-side `act4_offer_cloud` + left-side Eggplant!
 *
 * Act IV (`74.05–88.82s`, 14.77s — Symmetrical Offering -> Localized Gesture -> Colossal Gaze -> Vertical Tilt):
 *   - Stage 4A (`74.35–77.68s`): Symmetrical Left-Right composition — 8,000-pt crystal Eggplant (LEFT `x=540`)
 *                                & 24,000-pt `act4_offer_cloud` (RIGHT `x=1465`) linked by drifting fingertip sparks
 *   - Stage 4B (`77.68–81.35s`): Unhurried 0.92s Scene 1 cosmic swirl morph (`77.68–78.60s`) Eggplant -> Tomato (LEFT)
 *   - Stage 4C-1 (`81.35–82.75s`): Spatial-cell-first Localized Region-Flow Gesture Morph (`act4_offer_cloud` ->
 *                                  `act4_clasp_cloud`) — static body stays rock-steady while ONLY arms/hands glide
 *                                  inward along a curved arc & open eyes softly close; Tomato evaporates via wind-drift!
 *   - Stage 4C-2 (`82.75–87.25s`): Unhurried glide & slight enlargement to center (`82.75–84.30s`) + extended majestic
 *                                  hold (`84.00–87.25s`) with COLOSSAL pure `assets.gemini_eyes` emerging behind her
 *                                  dark-void occluded praying silhouette (zero bleed-through across her face!)
 *   - Stage 4D (`87.25–88.82s`): Continuous top-to-bottom vertical camera tilt down her skirt, tail & floating boots,
 *                                clearing cleanly off the top edge right into Scene 5A's `88.82–89.65s` arrival!
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  createRng,
  easeInOutCubic,
  easeOutCubic,
  hash1D,
  lerp,
  project3D,
  rotate3D,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';
import { drawCrispCrossFlare } from './stardustMorph.js';

// ============================================================================
// 1. Unified Scene 1 Crystal Stardust Bucket Engine (Zero Per-Frame GC)
// ============================================================================
const MAX_STAR_PTS = 24000;
const BUCKET_COUNT = 4096;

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

const SEED_A = new Float32Array(MAX_STAR_PTS);
const SEED_B = new Float32Array(MAX_STAR_PTS);
const SEED_C = new Float32Array(MAX_STAR_PTS);
const SEED_D = new Float32Array(MAX_STAR_PTS);
const GAUSS_X = new Float32Array(MAX_STAR_PTS);
const GAUSS_Y = new Float32Array(MAX_STAR_PTS);
const SIZE_JITTER = new Float32Array(MAX_STAR_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_STAR_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_STAR_PTS);
const PERM_MORPH = new Int32Array(MAX_STAR_PTS);

for (let i = 0; i < MAX_STAR_PTS; i++) {
  const u1 = Math.max(1e-6, hash1D(i, 43101));
  const u2 = hash1D(i, 43117);
  const u3 = Math.max(1e-6, hash1D(i, 43133));
  const u4 = hash1D(i, 43147);
  SEED_A[i] = u1;
  SEED_B[i] = u2;
  SEED_C[i] = u3;
  SEED_D[i] = u4;

  // Scene 1 Box-Muller Gaussian feathering for soft organic cosmic ribbons
  const r1 = Math.min(2.6, Math.sqrt(-2 * Math.log(u1)));
  GAUSS_X[i] = r1 * Math.cos(u2 * TAU);
  GAUSS_Y[i] = r1 * Math.sin(u2 * TAU);

  // Exact Scene 1 multi-scale crystal grain sizing distribution
  const sv = hash1D(i, 43151);
  SIZE_JITTER[i] = sv > 0.97 ? 1.82 : sv > 0.82 ? 1.28 : 0.72 + sv * 0.42;

  TWINKLE_FREQ[i] = 2.6 + hash1D(i, 43177) * 6.2;
  TWINKLE_PHASE[i] = hash1D(i, 43189) * TAU;
  PERM_MORPH[i] = i;
}

// Deterministic Fisher-Yates bijection for breaking Hilbert blocks during cosmic swirls
for (let i = MAX_STAR_PTS - 1; i > 0; i--) {
  const j = Math.floor(hash1D(i, 77317) * (i + 1));
  const tmp = PERM_MORPH[i];
  PERM_MORPH[i] = PERM_MORPH[j];
  PERM_MORPH[j] = tmp;
}

// Reusable screen buffers & bucket linked lists
const SCR_X = new Float32Array(MAX_STAR_PTS);
const SCR_Y = new Float32Array(MAX_STAR_PTS);
const SCR_W = new Float32Array(MAX_STAR_PTS);
const SCR_H = new Float32Array(MAX_STAR_PTS);
const BUCKET_HEAD_DIM = new Int32Array(BUCKET_COUNT);
const BUCKET_HEAD_BRIGHT = new Int32Array(BUCKET_COUNT);
const NEXT_DIM = new Int32Array(MAX_STAR_PTS);
const NEXT_BRIGHT = new Int32Array(MAX_STAR_PTS);
const ACTIVE_DIM_LIST = new Int32Array(BUCKET_COUNT);
const ACTIVE_BRIGHT_LIST = new Int32Array(BUCKET_COUNT);

let activeDimCount = 0;
let activeBrightCount = 0;
let scratchCount = 0;

function beginStarBatch() {
  BUCKET_HEAD_DIM.fill(-1);
  BUCKET_HEAD_BRIGHT.fill(-1);
  activeDimCount = 0;
  activeBrightCount = 0;
  scratchCount = 0;
}

function pushStarPoint(sx, sy, wPx, hPx, fr, fg, fb, isBright) {
  const idx = scratchCount;
  if (idx >= MAX_STAR_PTS) return;
  scratchCount = idx + 1;

  const qiR = Math.min(15, Math.max(0, (fr + 8) >> 4));
  const qiG = Math.min(15, Math.max(0, (fg + 8) >> 4));
  const qiB = Math.min(15, Math.max(0, (fb + 8) >> 4));
  const bucket = (qiR << 8) | (qiG << 4) | qiB;

  SCR_X[idx] = sx - wPx * 0.5;
  SCR_Y[idx] = sy - hPx * 0.5;
  SCR_W[idx] = wPx;
  SCR_H[idx] = hPx;

  if (isBright) {
    if (BUCKET_HEAD_BRIGHT[bucket] === -1) ACTIVE_BRIGHT_LIST[activeBrightCount++] = bucket;
    NEXT_BRIGHT[idx] = BUCKET_HEAD_BRIGHT[bucket];
    BUCKET_HEAD_BRIGHT[bucket] = idx;
  } else {
    if (BUCKET_HEAD_DIM[bucket] === -1) ACTIVE_DIM_LIST[activeDimCount++] = bucket;
    NEXT_DIM[idx] = BUCKET_HEAD_DIM[bucket];
    BUCKET_HEAD_DIM[bucket] = idx;
  }
}

/**
 * Unified Scene 1 Two-Pass Bucket Renderer:
 *   Pass 1 (dim core grains): `source-over` so dark-void interiors stay rich & velvety
 *   Pass 2 (bright specular/rim/star grains): `lighter` so crystal highlights optically sparkle!
 */
function flushStarBuckets(ctx, alpha = 1.0, dimRatio = 0.84, brightRatio = 0.94, forceComposite = null) {
  if (activeDimCount === 0 && activeBrightCount === 0) return;
  ctx.save();

  const dimAlpha = clamp(alpha * dimRatio, 0, 1);
  if (activeDimCount > 0 && dimAlpha > 0.004) {
    ctx.globalCompositeOperation = forceComposite || 'source-over';
    ctx.globalAlpha = dimAlpha;
    for (let b = 0; b < activeDimCount; b++) {
      const bucket = ACTIVE_DIM_LIST[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let p = BUCKET_HEAD_DIM[bucket];
      while (p !== -1) {
        ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_H[p]);
        p = NEXT_DIM[p];
      }
    }
  }

  const brightAlpha = clamp(alpha * brightRatio, 0, 1);
  if (activeBrightCount > 0 && brightAlpha > 0.004) {
    ctx.globalCompositeOperation = forceComposite || 'lighter';
    ctx.globalAlpha = brightAlpha;
    for (let b = 0; b < activeBrightCount; b++) {
      const bucket = ACTIVE_BRIGHT_LIST[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let p = BUCKET_HEAD_BRIGHT[bucket];
      while (p !== -1) {
        ctx.fillRect(SCR_X[p], SCR_Y[p], SCR_W[p], SCR_H[p]);
        p = NEXT_BRIGHT[p];
      }
    }
  }

  ctx.restore();
}

/**
 * Exact Scene 1 Proportional Color Lift & Micro-Engraving Sizing
 * Prevents chalky blowout on violet/gold while preserving jewel-like dark-core depth!
 */
function pushScene1Star(sx, sy, pr, pg, pb, pw, isIris, isStar, tw, fadeScale, sizeScale, jitterVal, extraBright = false) {
  const luma = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
  const satMult = isIris ? 1.42 : isStar ? 1.22 : 1.12;
  const cr = clamp(luma + (pr - luma) * satMult, 0, 255);
  const cg = clamp(luma + (pg - luma) * satMult, 0, 255);
  const cb = clamp(luma + (pb - luma) * satMult, 0, 255);

  const targetLift = (pw > 0.62 ? 1.18 : 1.24) * tw * fadeScale;
  const maxCh = Math.max(cr, cg, cb, 1);
  const propScale = maxCh * targetLift > 255 ? 255 / maxCh : targetLift;

  const isBright = isIris || isStar || pw >= 0.58 || extraBright;
  const baseSz = (isIris ? 0.94 + pw * 0.36 : isBright ? 1.16 + pw * 0.46 : 0.78 + pw * 0.38)
    * sizeScale
    * (0.84 + jitterVal * 0.16);
  const cSz = clamp(baseSz, 0.72, 2.25);

  pushStarPoint(sx, sy, cSz, cSz, cr * propScale, cg * propScale, cb * propScale, isBright);
}

// ============================================================================
// 2. Scene 1 Deep-Space Drifting Micro-Stars (`#04040A` Pure Void Backdrop)
// ============================================================================
const AMBIENT_COUNT = 520;
const AMB_X = new Float32Array(AMBIENT_COUNT);
const AMB_Y = new Float32Array(AMBIENT_COUNT);
const AMB_SZ = new Float32Array(AMBIENT_COUNT);
const AMB_PH = new Float32Array(AMBIENT_COUNT);
const AMB_SPD = new Float32Array(AMBIENT_COUNT);
const AMB_PARALLAX = new Float32Array(AMBIENT_COUNT);
const AMB_COL = new Uint8Array(AMBIENT_COUNT);
// Exact Scene 1 `stardustCorridor.js` AMB_PALETTE
const AMB_PALETTE = ['#5E52D8', '#445ED8', '#787EE8', '#A8B2EC', '#4E3EC8', '#867CE6'];

for (let i = 0; i < AMBIENT_COUNT; i++) {
  AMB_X[i] = hash1D(i, 51001);
  AMB_Y[i] = hash1D(i, 51013);
  AMB_SZ[i] = 0.75 + hash1D(i, 51029) * 1.38;
  AMB_PH[i] = hash1D(i, 51043) * TAU;
  AMB_SPD[i] = 1.2 + hash1D(i, 51059) * 2.4;
  AMB_PARALLAX[i] = 0.35 + hash1D(i, 51067) * 0.65;
  const c = hash1D(i, 51071);
  AMB_COL[i] = c < 0.30 ? 0 : c < 0.56 ? 1 : c < 0.76 ? 2 : c < 0.90 ? 3 : c < 0.96 ? 4 : 5;
}

function drawPureVoidBackdrop(ctx, w, h, t, dustAlpha = 0.28, extraDriftX = 0, extraDriftY = 0) {
  ctx.fillStyle = '#04040A';
  ctx.fillRect(0, 0, w, h);

  if (dustAlpha <= 0.005) return;
  // Continuous global drift so Act III -> Act IV seam (`74.05s`) has ZERO starfield jump!
  const baseDriftX = -t * 7.5 + extraDriftX;
  const baseDriftY = -t * 3.8 + extraDriftY;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let c = 0; c < AMB_PALETTE.length; c++) {
    ctx.fillStyle = AMB_PALETTE[c];
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      if (AMB_COL[i] !== c) continue;
      const par = AMB_PARALLAX[i];
      const sx = (((AMB_X[i] * w + baseDriftX * par + Math.sin(t * 0.42 + i) * 3.0) % w) + w) % w;
      const sy = (((AMB_Y[i] * h + baseDriftY * par + Math.cos(t * 0.38 + i) * 2.2) % h) + h) % h;
      const tw = 0.55 + 0.45 * Math.sin(t * AMB_SPD[i] + AMB_PH[i]);
      ctx.globalAlpha = clamp(dustAlpha * tw, 0, 0.52);
      const sz = AMB_SZ[i];
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
  }
  ctx.restore();
}

// ============================================================================
// 3. True 4D Hypercube (Tesseract: 16 Vertices, 32 Edges, XW/YW/ZW Rotations)
// ============================================================================
const TESS_VERTS_4D = [];
for (let idx = 0; idx < 16; idx++) {
  TESS_VERTS_4D.push([
    idx & 1 ? 1 : -1,
    idx & 2 ? 1 : -1,
    idx & 4 ? 1 : -1,
    idx & 8 ? 1 : -1,
  ]);
}
const TESS_EDGES_4D = [];
for (let a = 0; a < 16; a++) {
  for (let b = a + 1; b < 16; b++) {
    const diff = a ^ b;
    if (diff === 1 || diff === 2 || diff === 4 || diff === 8) {
      TESS_EDGES_4D.push([a, b]);
    }
  }
}

function drawTesseract4D(ctx, cx, cy, t, beat, halfSize, alpha) {
  if (alpha <= 0.008) return;
  const elapsed = Math.max(0, t - 67.40);
  const pulse = beat?.pulse || 0;

  // Calm, hypnotic, regal 4D rotation speeds (XW, YW, ZW + slow 3D XY/XZ orientation)
  const angXW = elapsed * 0.44 + 0.32;
  const angYW = elapsed * 0.28 + 0.58;
  const angZW = elapsed * 0.21 - 0.24;
  const angXY = 0.26 + elapsed * 0.11;
  const angXZ = 0.18 + elapsed * 0.17;

  const cosXW = Math.cos(angXW); const sinXW = Math.sin(angXW);
  const cosYW = Math.cos(angYW); const sinYW = Math.sin(angYW);
  const cosZW = Math.cos(angZW); const sinZW = Math.sin(angZW);
  const cosXY = Math.cos(angXY); const sinXY = Math.sin(angXY);
  const cosXZ = Math.cos(angXZ); const sinXZ = Math.sin(angXZ);

  const d4 = 3.40;
  const projVerts = new Array(16);

  for (let i = 0; i < 16; i++) {
    let x = TESS_VERTS_4D[i][0];
    let y = TESS_VERTS_4D[i][1];
    let z = TESS_VERTS_4D[i][2];
    let w4 = TESS_VERTS_4D[i][3];

    // 4D plane rotations: XW -> YW -> ZW
    let nx = x * cosXW - w4 * sinXW;
    let nw = x * sinXW + w4 * cosXW;
    x = nx; w4 = nw;

    let ny = y * cosYW - w4 * sinYW;
    nw = y * sinYW + w4 * cosYW;
    y = ny; w4 = nw;

    let nz = z * cosZW - w4 * sinZW;
    nw = z * sinZW + w4 * cosZW;
    z = nz; w4 = nw;

    // Gentle 3D orientation rotations: XY -> XZ
    nx = x * cosXY - y * sinXY;
    ny = x * sinXY + y * cosXY;
    x = nx; y = ny;

    nx = x * cosXZ - z * sinXZ;
    nz = x * sinXZ + z * cosXZ;
    x = nx; z = nz;

    // 4D -> 3D stereographic / perspective projection
    const wScale = d4 / (d4 - w4);
    const x3 = x * wScale * halfSize;
    const y3 = y * wScale * halfSize;
    const z3 = z * wScale * halfSize;

    // 3D -> 2D perspective projection
    const p2 = project3D(x3, y3, z3, cx, cy, 1120, 960);
    // wNorm in [0..1]: 0 = deep inner 4D cell, 1 = close outer 4D hull
    const wNorm = clamp((w4 + 1.65) / 3.30, 0, 1);
    projVerts[i] = { x: p2.x, y: p2.y, scale: p2.scale, w4, wNorm };
  }

  // Sort edges back-to-front by average w4 so crisp closer edges layer cleanly over inner indigo edges
  const edgeOrder = TESS_EDGES_4D.map(([a, b]) => ({
    a,
    b,
    wAvg: (projVerts[a].wNorm + projVerts[b].wNorm) * 0.5,
  })).sort((u, v) => u.wAvg - v.wAvg);

  ctx.save();
  ctx.lineCap = 'round';
  for (let k = 0; k < edgeOrder.length; k++) {
    const { a, b, wAvg } = edgeOrder[k];
    const va = projVerts[a];
    const vb = projVerts[b];
    // 4D depth-weighted color & opacity (deep inner cell <= 20% lum indigo; closer hull <= 44% lum cyan-lavender)
    const r = Math.round(lerp(82, wAvg > 0.55 ? 114 : 174, wAvg));
    const g = Math.round(lerp(96, wAvg > 0.55 ? 236 : 152, wAvg));
    const bCol = Math.round(lerp(202, 255, wAvg));
    const edgeA = lerp(0.16, 0.44, Math.pow(wAvg, 1.5)) * alpha * (0.94 + pulse * 0.14);
    ctx.strokeStyle = `rgba(${r}, ${g}, ${bCol}, ${clamp(edgeA, 0, 0.46).toFixed(3)})`;
    ctx.lineWidth = lerp(0.90, 1.65, wAvg);
    ctx.beginPath();
    ctx.moveTo(va.x, va.y);
    ctx.lineTo(vb.x, vb.y);
    ctx.stroke();
  }

  // 16 Glowing 4D vertex starlight nodes pulsing softly on the 130 BPM beat
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const v = projVerts[i];
    const nodeA = lerp(0.16, 0.52, v.wNorm) * alpha * (0.78 + pulse * 0.36);
    const col = v.wNorm > 0.62 ? '#98ECFF' : v.wNorm > 0.35 ? '#C4AEFF' : '#6A76D8';
    const rNode = lerp(3.0, 7.2, v.wNorm) * (1 + pulse * 0.25);
    stampGlow(ctx, v.x, v.y, rNode * 1.45, col, nodeA * 0.32, true);
    if (v.wNorm > 0.28) {
      drawCrispCrossFlare(ctx, v.x, v.y, rNode * 1.15, v.wNorm > 0.70 ? '#E8FAFF' : col, nodeA * 0.78);
    }
  }
  ctx.restore();
}

// ============================================================================
// 4. Deterministic Geometry Caches (Lorenz 14k, Eggplant 8k, Tomato 8k)
// ============================================================================
const LORENZ_COUNT = 14000;
const FRUIT_COUNT = 8000;
let CACHED_LORENZ = null;
let CACHED_EGGPLANT = null;
let CACHED_TOMATO = null;
const POSE_CACHE = new WeakMap();
const EYES_CACHE = new WeakMap();
const OFFER_CLASP_MAP_CACHE = new WeakMap();

function parseHexToRgb(hex) {
  const clean = hex.charAt(0) === '#' ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function getLorenzCloud() {
  if (CACHED_LORENZ) return CACHED_LORENZ;
  const rng = createRng(20260711);
  const x = new Float32Array(LORENZ_COUNT);
  const y = new Float32Array(LORENZ_COUNT);
  const z = new Float32Array(LORENZ_COUNT);
  const r = new Uint8Array(LORENZ_COUNT);
  const g = new Uint8Array(LORENZ_COUNT);
  const b = new Uint8Array(LORENZ_COUNT);
  const w = new Float32Array(LORENZ_COUNT);
  const wing = new Uint8Array(LORENZ_COUNT);
  const edge = new Float32Array(LORENZ_COUNT);

  const sigma = 10;
  const rho = 28;
  const beta = 8 / 3;
  const dt = 0.0038;
  const deriv = (ax, ay, az) => ({
    dx: sigma * (ay - ax),
    dy: ax * (rho - az) - ay,
    dz: ax * ay - beta * az,
  });
  const stepRK4 = (ax, ay, az, h) => {
    const k1 = deriv(ax, ay, az);
    const k2 = deriv(ax + 0.5 * h * k1.dx, ay + 0.5 * h * k1.dy, az + 0.5 * h * k1.dz);
    const k3 = deriv(ax + 0.5 * h * k2.dx, ay + 0.5 * h * k2.dy, az + 0.5 * h * k2.dz);
    const k4 = deriv(ax + h * k3.dx, ay + h * k3.dy, az + h * k3.dz);
    return {
      x: ax + (h / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx),
      y: ay + (h / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy),
      z: az + (h / 6) * (k1.dz + 2 * k2.dz + 2 * k3.dz + k4.dz),
    };
  };

  let lx = 0.1;
  let ly = 0.0;
  let lz = 0.0;
  for (let warm = 0; warm < 800; warm++) {
    const n = stepRK4(lx, ly, lz, dt);
    lx = n.x; ly = n.y; lz = n.z;
  }

  for (let i = 0; i < LORENZ_COUNT; i++) {
    const n = stepRK4(lx, ly, lz, dt);
    lx = n.x; ly = n.y; lz = n.z;

    const jMag = Math.pow(rng(), 1.72) * 19;
    const jAng = rng() * TAU;
    const spread = 14.8;
    const px = lx * spread + Math.cos(jAng) * jMag;
    const py = (lz - 26.5) * spread + Math.sin(jAng) * jMag * 0.85;
    const pz = ly * spread + (rng() - 0.5) * 16;

    x[i] = px;
    y[i] = py;
    z[i] = pz;
    wing[i] = lx >= 0 ? 1 : 0;
    edge[i] = clamp(Math.hypot(px, py) / 300, 0, 1);

    // Scene 1 jewel stardust palette: royal violet / electric cyan-blue / champagne gold
    const speedProx = clamp(Math.hypot(lx, ly) / 28, 0, 1);
    const coin = rng();
    let pr; let pg; let pb; let pw;
    if (coin > 0.90) {
      // Champagne gold stardust crests
      pr = 255; pg = lerp(212, 242, speedProx); pb = lerp(118, 186, speedProx); pw = 0.88;
    } else if (lx >= 0) {
      if (coin > 0.45) {
        // Cool starlight cyan-blue
        pr = lerp(108, 92, speedProx); pg = lerp(186, 232, speedProx); pb = 255; pw = 0.66 + speedProx * 0.24;
      } else {
        // Royal amethyst violet
        pr = lerp(136, 184, speedProx); pg = lerp(94, 140, speedProx); pb = 255; pw = 0.50 + speedProx * 0.26;
      }
    } else {
      if (coin > 0.48) {
        // Luminous lavender-violet with subtle magenta sheen
        pr = lerp(188, 236, speedProx); pg = lerp(104, 152, speedProx); pb = 255; pw = 0.68 + speedProx * 0.22;
      } else {
        // Deep cosmic indigo-violet
        pr = lerp(112, 166, speedProx); pg = lerp(74, 122, speedProx); pb = 248; pw = 0.48 + speedProx * 0.26;
      }
    }
    r[i] = clamp(Math.round(pr), 0, 255);
    g[i] = clamp(Math.round(pg), 0, 255);
    b[i] = clamp(Math.round(pb), 0, 255);
    w[i] = pw;
  }

  CACHED_LORENZ = { count: LORENZ_COUNT, x, y, z, r, g, b, w, wing, edge };
  return CACHED_LORENZ;
}

function getEggplantCloud() {
  if (CACHED_EGGPLANT) return CACHED_EGGPLANT;
  const rng = createRng(20260741);
  const x = new Float32Array(FRUIT_COUNT);
  const y = new Float32Array(FRUIT_COUNT);
  const z = new Float32Array(FRUIT_COUNT);
  const r = new Uint8Array(FRUIT_COUNT);
  const g = new Uint8Array(FRUIT_COUNT);
  const b = new Uint8Array(FRUIT_COUNT);
  const w = new Float32Array(FRUIT_COUNT);
  const tag = new Uint8Array(FRUIT_COUNT);
  const edge = new Float32Array(FRUIT_COUNT);

  const tilt = 0.34;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  let idx = 0;

  const pushPt = (lx, ly, lz, rgb, pw, ptag = 0, edgeVal = 0.5) => {
    if (idx >= FRUIT_COUNT) return;
    x[idx] = lx * cosT - ly * sinT;
    y[idx] = lx * sinT + ly * cosT + 12;
    z[idx] = lz;
    r[idx] = rgb[0];
    g[idx] = rgb[1];
    b[idx] = rgb[2];
    w[idx] = pw;
    tag[idx] = ptag;
    edge[idx] = clamp(edgeVal, 0, 1);
    idx++;
  };

  const spinePos = (u) => ({
    x: -36 * Math.sin(u * Math.PI) + 18 * (u - 0.5),
    y: lerp(-168, 198, u),
  });
  const radiusAt = (u) => {
    if (u <= 0) return 26;
    if (u >= 1) return 0;
    if (u < 0.76) {
      const s = u / 0.76;
      return 26 + 92 * Math.pow(Math.sin(s * Math.PI * 0.5), 1.25);
    }
    const tail = (u - 0.76) / 0.24;
    return 118 * Math.sqrt(Math.max(0, 1 - tail * tail));
  };

  const bodyPurples = ['#7436EB', '#8E4BFF', '#6128D4', '#A66EFF', '#5222BF'].map(parseHexToRgb);
  const rimPurples = ['#C8A2FF', '#A87AFF', '#E0C8FF'].map(parseHexToRgb);
  const glossCols = ['#F4ECFF', '#E6D6FF', '#FFFFFF'].map(parseHexToRgb);
  const leafGreens = ['#38F59A', '#26D480', '#5EFFAD', '#1FB86D', '#8CFFC8'].map(parseHexToRgb);
  const edgeGreen = parseHexToRgb('#78FFC4');
  const tipGreen = parseHexToRgb('#A6FFDC');

  // 1. Sculptural violet body (5,550 crystal pts)
  const bodyCount = 5550;
  for (let i = 0; i < bodyCount; i++) {
    const mode = i / bodyCount;
    let u; let theta; let isRim = false; let isGloss = false;
    if (mode < 0.40) {
      u = 0.04 + Math.pow(rng(), 0.92) * 0.96;
      const side = rng() < 0.5 ? 0 : Math.PI;
      theta = side + (rng() - 0.5) * 0.48;
      isRim = true;
    } else if (mode < 0.52) {
      u = lerp(0.30, 0.78, rng());
      theta = Math.PI - 0.50 + (rng() - 0.5) * 0.30;
      isGloss = true;
    } else {
      u = 0.05 + Math.pow(rng(), 0.76) * 0.95;
      theta = rng() * TAU;
    }
    const sp = spinePos(u);
    const R = radiusAt(u) * (0.96 + rng() * 0.06);
    const lx = sp.x + Math.cos(theta) * R;
    const ly = sp.y + (rng() - 0.5) * 2.8;
    const lz = Math.sin(theta) * R * 0.92;
    const radialEdge = isRim ? 0.85 : clamp(Math.abs(Math.cos(theta)) * 0.75 + 0.15, 0, 1);
    if (isGloss) {
      pushPt(lx, ly, lz, glossCols[Math.floor(rng() * glossCols.length)], 0.92, 3, 0.3);
    } else if (isRim) {
      pushPt(lx, ly, lz, rimPurples[Math.floor(rng() * rimPurples.length)], 0.84, 0, radialEdge);
    } else {
      pushPt(lx, ly, lz, bodyPurples[Math.floor(rng() * bodyPurples.length)], 0.48 + 0.28 * (0.5 + 0.5 * Math.sin(theta)), 0, radialEdge);
    }
  }

  // 2. Five-lobe emerald calyx (1,650 pts)
  const calyxCount = 1650;
  const lobes = 5;
  for (let i = 0; i < calyxCount; i++) {
    const lobeIdx = i % lobes;
    const centerAng = (lobeIdx / lobes) * TAU + 0.32;
    const tLeaf = Math.pow(rng(), 0.82);
    const isEdge = rng() < 0.48;
    const maxSpread = 0.54 * (1 - tLeaf * 0.92);
    const angOffset = isEdge ? (rng() < 0.5 ? -maxSpread : maxSpread) * (0.88 + rng() * 0.14) : (rng() * 2 - 1) * maxSpread;
    const theta = centerAng + angOffset;
    const u = lerp(-0.02, 0.27, tLeaf);
    const sp = spinePos(Math.max(0, u));
    const curlOut = 7 + 20 * Math.pow(tLeaf, 2.2);
    const R = radiusAt(Math.max(0, u)) + curlOut;
    const lx = sp.x + Math.cos(theta) * R;
    const ly = lerp(-174, -68, tLeaf) + (rng() - 0.5) * 2.6;
    const lz = Math.sin(theta) * R * 0.92;
    pushPt(lx, ly, lz, isEdge ? edgeGreen : leafGreens[Math.floor(rng() * leafGreens.length)], isEdge ? 0.90 : 0.72, isEdge ? 2 : 0, 0.72 + tLeaf * 0.28);
  }

  // 3. Curved emerald stem (remaining 800 pts)
  const spTop = spinePos(0);
  while (idx < FRUIT_COUNT) {
    const s = rng();
    const ang = rng() * TAU;
    const flared = s > 0.88 ? 1 + (s - 0.88) * 3.0 : 1;
    const rad = lerp(18.5, 9.5, s) * flared * (0.78 + rng() * 0.25);
    const cxStem = spTop.x + 10 * s + 46 * s * s;
    const cyStem = -170 - 82 * s + 18 * s * s;
    const czStem = -8 * s;
    pushPt(
      cxStem + Math.cos(ang) * rad,
      cyStem + Math.sin(ang) * rad * 0.35,
      czStem + Math.sin(ang) * rad,
      s > 0.84 ? tipGreen : leafGreens[Math.floor(rng() * leafGreens.length)],
      s > 0.84 ? 0.88 : 0.76,
      0,
      0.7 + s * 0.3
    );
  }

  CACHED_EGGPLANT = {
    count: FRUIT_COUNT,
    x, y, z, r, g, b, w, tag, edge,
    spark: { x: (-76) * cosT - 38 * sinT, y: (-76) * sinT + 38 * cosT + 12, z: -86 },
  };
  return CACHED_EGGPLANT;
}

function getTomatoCloud() {
  if (CACHED_TOMATO) return CACHED_TOMATO;
  const rng = createRng(20260779);
  const x = new Float32Array(FRUIT_COUNT);
  const y = new Float32Array(FRUIT_COUNT);
  const z = new Float32Array(FRUIT_COUNT);
  const r = new Uint8Array(FRUIT_COUNT);
  const g = new Uint8Array(FRUIT_COUNT);
  const b = new Uint8Array(FRUIT_COUNT);
  const w = new Float32Array(FRUIT_COUNT);
  const tag = new Uint8Array(FRUIT_COUNT);
  const edge = new Float32Array(FRUIT_COUNT);

  const Rx = 200;
  const Ry = 158;
  const Rz = 186;
  const offsetY = 18;

  const reds = ['#FF2A45', '#FF4054', '#E61E3C', '#FF564B', '#FF3358'].map(parseHexToRgb);
  const rimReds = ['#FF7280', '#FF9084', '#FF526E'].map(parseHexToRgb);
  const glossCols = ['#FFF0F3', '#FFE4B4', '#FFFFFF'].map(parseHexToRgb);
  const leafGreens = ['#38F59A', '#4CE882', '#22C970', '#84FFB8', '#52FF9A'].map(parseHexToRgb);
  const edgeGreen = parseHexToRgb('#80FFC6');
  const tipGreen = parseHexToRgb('#A4FFD8');

  let idx = 0;
  const pushPt = (px, py, pz, rgb, pw, ptag = 0, edgeVal = 0.5) => {
    if (idx >= FRUIT_COUNT) return;
    x[idx] = px; y[idx] = py; z[idx] = pz;
    r[idx] = rgb[0]; g[idx] = rgb[1]; b[idx] = rgb[2];
    w[idx] = pw; tag[idx] = ptag; edge[idx] = clamp(edgeVal, 0, 1);
    idx++;
  };

  // 1. Plump 5-lobe crimson-ruby body (5,550 pts)
  const bodyCount = 5550;
  for (let i = 0; i < bodyCount; i++) {
    const mode = i / bodyCount;
    let phi; let theta; let isRim = false; let isGloss = false;
    if (mode < 0.40) {
      phi = 0.22 + rng() * (Math.PI - 0.34);
      const side = rng() < 0.5 ? 0 : Math.PI;
      theta = side + (rng() - 0.5) * 0.52;
      isRim = true;
    } else if (mode < 0.50) {
      const a = rng() * TAU;
      const rad = Math.sqrt(rng());
      const vv = Math.sin(a) * rad;
      const uu = Math.cos(a) * rad;
      phi = 1.02 + vv * 0.34;
      theta = Math.PI - 0.54 + uu * 0.14 + vv * vv * 0.12;
      isGloss = true;
    } else {
      phi = Math.acos(lerp(0.95, -0.98, rng()));
      theta = rng() * TAU;
    }

    const topDimple = 36 * Math.exp(-Math.pow(phi / 0.38, 2));
    const botDimple = -10 * Math.exp(-Math.pow((Math.PI - phi) / 0.28, 2));
    const lobe = 1 + 0.048 * Math.cos(5 * theta) * Math.sin(phi);
    const jitter = 0.976 + rng() * 0.048;
    const sinP = Math.sin(phi);
    const px = sinP * Math.cos(theta) * Rx * lobe * jitter;
    const py = -Math.cos(phi) * Ry * jitter + topDimple + botDimple + offsetY;
    const pz = sinP * Math.sin(theta) * Rz * lobe * jitter;
    const radialEdge = isRim ? 0.88 : clamp(Math.hypot(px / Rx, (py - offsetY) / Ry) * 0.85, 0, 1);

    if (isGloss) {
      pushPt(px, py, pz, glossCols[Math.floor(rng() * glossCols.length)], 0.92, 3, 0.3);
    } else if (isRim) {
      pushPt(px, py, pz, rimReds[Math.floor(rng() * rimReds.length)], 0.84, 0, radialEdge);
    } else {
      pushPt(px, py, pz, reds[Math.floor(rng() * reds.length)], 0.50 + 0.28 * (0.5 - 0.5 * Math.cos(phi)), 0, radialEdge);
    }
  }

  // 2. Five-point emerald star calyx (1,700 pts)
  const calyxCount = 1700;
  const leaves = 5;
  const calyxBaseY = -Ry + 34 + offsetY;
  for (let i = 0; i < calyxCount; i++) {
    const k = i % leaves;
    const baseAng = (k / leaves) * TAU - Math.PI * 0.1;
    const tLeaf = Math.pow(rng(), 0.78);
    const isEdge = rng() < 0.5;
    const halfSpread = 0.27 * Math.sin(Math.pow(tLeaf, 0.55) * Math.PI * 0.92);
    const angOff = isEdge ? (rng() < 0.5 ? -halfSpread : halfSpread) : (rng() * 2 - 1) * halfSpread;
    const theta = baseAng + angOff;
    const rad = lerp(10, 134, tLeaf);
    const px = Math.cos(theta) * rad;
    const pz = Math.sin(theta) * rad * 0.92;
    const py = calyxBaseY - 16 * Math.sin(tLeaf * Math.PI * 0.75) + 46 * tLeaf * tLeaf - 12 * Math.pow(tLeaf, 4) + (rng() - 0.5) * 2.6;
    pushPt(px, py, pz, isEdge ? edgeGreen : leafGreens[Math.floor(rng() * leafGreens.length)], isEdge ? 0.92 : 0.76, isEdge ? 2 : 0, 0.65 + tLeaf * 0.35);
  }

  // 3. Curved center stem (remaining 750 pts)
  while (idx < FRUIT_COUNT) {
    const s = rng();
    const ang = rng() * TAU;
    const rad = lerp(12.5, 8.5, s) * (s > 0.86 ? 1.25 : 1) * (0.8 + rng() * 0.24);
    const sx = 6 * s + 22 * s * s;
    const sy = calyxBaseY - 4 - 72 * s + 10 * s * s;
    const sz = -6 * s;
    pushPt(
      sx + Math.cos(ang) * rad,
      sy + Math.sin(ang) * rad * 0.35,
      sz + Math.sin(ang) * rad,
      s > 0.84 ? tipGreen : leafGreens[Math.floor(rng() * leafGreens.length)],
      0.84,
      0,
      0.7 + s * 0.3
    );
  }

  CACHED_TOMATO = {
    count: FRUIT_COUNT,
    x, y, z, r, g, b, w, tag, edge,
    spark: { x: -102, y: -42, z: -134 },
  };
  return CACHED_TOMATO;
}

// ============================================================================
// 5. Compiled 24k Pose Clouds, Pure `gemini_eyes` Cloud & Localized Gesture Map
// ============================================================================
function compilePoseCloud(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let cached = POSE_CACHE.get(asset);
  if (cached) return cached;

  const pts = asset.points;
  const count = Math.min(MAX_STAR_PTS, pts.length);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const w = new Float32Array(count);
  const r = new Uint8Array(count);
  const g = new Uint8Array(count);
  const b = new Uint8Array(count);
  const tag = new Uint8Array(count);
  const edgeFactor = new Float32Array(count);
  const swayLock = new Float32Array(count);

  const head = asset.features?.headCenter || { x: -0.04, y: -0.70 };
  const palms = asset.features?.palmsAnchor || null;

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const px = p[0];
    const py = p[1];
    const pw = p[2];
    const tg = p[7] | 0;
    x[i] = px;
    y[i] = py;
    w[i] = pw;
    r[i] = p[3];
    g[i] = p[4];
    b[i] = p[5];
    tag[i] = tg;

    const isIris = tg === 1 || tg === 2;
    // Exact Scene 1 `edgeFactor`: radial distance from head/core + luminance edge weight (zero near irises!)
    const coreD = clamp(Math.hypot(px - head.x, (py - head.y) * 0.78) / 1.15, 0, 1);
    const rimW = smoothstep(0.32, 0.85, pw);
    edgeFactor[i] = isIris ? 0 : clamp(coreD * 0.78 + rimW * 0.22, 0, 1);

    // Strictly zero sway near eyes, face & cupped palms so expression & fingers remain razor-sharp!
    const dHead = Math.hypot(px - head.x, py - head.y);
    const faceLock = smoothstep(0.14, 0.34, dHead);
    const palmLock = palms ? smoothstep(0.14, 0.32, Math.hypot(px - palms.x, py - palms.y)) : 1.0;
    swayLock[i] = isIris ? 0 : faceLock * palmLock;
  }

  cached = {
    count,
    x, y, w, r, g, b, tag, edgeFactor, swayLock,
    occlusionRows: Array.isArray(asset.occlusionRows) ? asset.occlusionRows : null,
    occlusionRowStep: asset.features?.occlusionRowStep || 0.012,
    leftEye: asset.features?.leftEye || null,
    rightEye: asset.features?.rightEye || null,
    headCenter: head,
    palmsAnchor: palms,
    starPeaks: Array.isArray(asset.features?.starPeaks) ? asset.features.starPeaks : [],
  };
  POSE_CACHE.set(asset, cached);
  return cached;
}

function compileGeminiEyesCloud(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let cached = EYES_CACHE.get(asset);
  if (cached) return cached;

  const pts = asset.points;
  const count = pts.length;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const w = new Float32Array(count);
  const r = new Uint8Array(count);
  const g = new Uint8Array(count);
  const b = new Uint8Array(count);
  const tag = new Uint8Array(count);
  const outerLash = new Float32Array(count);

  const lIris = asset.features?.leftIris || { x: -0.5367, y: 0.0999 };
  const rIris = asset.features?.rightIris || { x: 0.5387, y: 0.1227 };

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const px = p[0];
    const py = p[1];
    const tg = p[7] | 0;
    x[i] = px;
    y[i] = py;
    w[i] = p[2];
    r[i] = p[3];
    g[i] = p[4];
    b[i] = p[5];
    tag[i] = tg;

    // Outer lash/brow tips for gentle Scene 1 evaporating stardust wisps
    const nearestIrisD = Math.min(Math.hypot(px - lIris.x, py - lIris.y), Math.hypot(px - rIris.x, py - rIris.y));
    outerLash[i] = tg === 0 ? clamp((nearestIrisD - 0.16) / 0.34, 0, 1) : 0;
  }

  cached = {
    count,
    x, y, w, r, g, b, tag, outerLash,
    leftIris: lIris,
    rightIris: rIris,
    leftCatchlight: asset.features?.leftCatchlight || { x: -0.6099, y: 0.0007 },
    rightCatchlight: asset.features?.rightCatchlight || { x: 0.6159, y: 0.0003 },
  };
  EYES_CACHE.set(asset, cached);
  return cached;
}

/**
 * Deterministic Spatial-Cell-First Localized Offer -> Clasp Particle Pairing
 *   - Zone 0 (Static Body, ~85%): Paired within same 0.033 micro-cell (or 3x3 neighbor < 0.085),
 *     sorted by luminance so hair/ears/skirt/legs/tail/boots stay 100% razor-steady with ZERO blur!
 *   - Zone 1 (Eyes): Offer's open magenta/gold irises paired directly to Clasp's closed-eye face region!
 *   - Zone 2 (Gesture / Arms): Remaining extended left arms/palms paired cleanly to newly appeared
 *     clasped hands/forearms at chest, flowing along a graceful curved inward stardust arc!
 */
function buildLocalizedOfferToClaspMap(offerPose, claspPose) {
  if (!offerPose || !claspPose) return null;
  let cached = OFFER_CLASP_MAP_CACHE.get(offerPose);
  if (cached && cached.target === claspPose) return cached;

  const N = Math.min(offerPose.count, claspPose.count, MAX_STAR_PTS);
  const mapB = new Int32Array(N);
  const zone = new Uint8Array(N); // 0 = static body, 1 = eyes close, 2 = localized arm/hand gesture flow
  mapB.fill(-1);

  const usedB = new Uint8Array(N);
  const COLS = 120;
  const ROWS = 200;
  const minX = -0.62;
  const spanX = 1.22;
  const minY = -1.00;
  const spanY = 2.04;
  const totalCells = COLS * ROWS;

  const cellOf = (px, py) => {
    const cx = clamp(Math.floor(((px - minX) / spanX) * COLS), 0, COLS - 1);
    const cy = clamp(Math.floor(((py - minY) / spanY) * ROWS), 0, ROWS - 1);
    return cy * COLS + cx;
  };

  const offerCells = new Array(totalCells);
  const claspCells = new Array(totalCells);
  for (let c = 0; c < totalCells; c++) {
    offerCells[c] = [];
    claspCells[c] = [];
  }

  const eyeOfferList = [];
  for (let i = 0; i < N; i++) {
    const tg = offerPose.tag[i];
    if (tg === 1 || tg === 2) {
      eyeOfferList.push(i);
    } else {
      offerCells[cellOf(offerPose.x[i], offerPose.y[i])].push(i);
    }
    claspCells[cellOf(claspPose.x[i], claspPose.y[i])].push(i);
  }

  // Pass 1: Exact same spatial micro-cell pairing (sorted by luminance weight `w` -> zero shimmer!)
  const unmatchedOffer = [];
  for (let c = 0; c < totalCells; c++) {
    const oList = offerCells[c];
    const cList = claspCells[c];
    if (oList.length === 0) continue;
    if (cList.length > 0) {
      oList.sort((a, b) => offerPose.w[a] - offerPose.w[b]);
      cList.sort((a, b) => claspPose.w[a] - claspPose.w[b]);
      const pairs = Math.min(oList.length, cList.length);
      for (let k = 0; k < pairs; k++) {
        const oi = oList[k];
        const ci = cList[k];
        mapB[oi] = ci;
        usedB[ci] = 1;
        zone[oi] = 0;
      }
      for (let k = pairs; k < oList.length; k++) {
        unmatchedOffer.push(oList[k]);
      }
    } else {
      for (let k = 0; k < oList.length; k++) unmatchedOffer.push(oList[k]);
    }
  }

  // Rebuild remaining unused clasp particles per cell for Pass 2 neighbor search
  const remClaspCells = new Array(totalCells);
  for (let c = 0; c < totalCells; c++) {
    const arr = [];
    const list = claspCells[c];
    for (let k = 0; k < list.length; k++) {
      if (!usedB[list[k]]) arr.push(list[k]);
    }
    remClaspCells[c] = arr;
  }

  // Pass 2: 5x5 local micro-cell pairing (distance < 0.15) for tiny contour micro-shifts & density jitter
  //         so ALL static body hair/ears/skirt/legs/boots stay 100% locked locally (ZERO cross-body jump!),
  //         leaving ONLY the genuinely moved extended arms/palms for Pass 4!
  const isExtendedArm = (px, py) => px < -0.14 && py > -0.66 && py < -0.18;
  const isClaspedHands = (px, py) => px > -0.38 && px < 0.08 && py > -0.58 && py < -0.18;

  const gestureOffer = [];
  for (let u = 0; u < unmatchedOffer.length; u++) {
    const oi = unmatchedOffer[u];
    const ox = offerPose.x[oi];
    const oy = offerPose.y[oi];
    const cx0 = clamp(Math.floor(((ox - minX) / spanX) * COLS), 0, COLS - 1);
    const cy0 = clamp(Math.floor(((oy - minY) / spanY) * ROWS), 0, ROWS - 1);
    const searchRad = 1;
    const maxD = 0.016;

    let bestCi = -1;
    let bestCell = -1;
    let bestPos = -1;
    let bestD2 = maxD * maxD;

    for (let dy = -searchRad; dy <= searchRad; dy++) {
      const ny = cy0 + dy;
      if (ny < 0 || ny >= ROWS) continue;
      for (let dx = -searchRad; dx <= searchRad; dx++) {
        const nx = cx0 + dx;
        if (nx < 0 || nx >= COLS) continue;
        const cIdx = ny * COLS + nx;
        const arr = remClaspCells[cIdx];
        for (let k = 0; k < arr.length; k++) {
          const ci = arr[k];
          const ddx = claspPose.x[ci] - ox;
          const ddy = claspPose.y[ci] - oy;
          const d2 = ddx * ddx + ddy * ddy;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestCi = ci;
            bestCell = cIdx;
            bestPos = k;
          }
        }
      }
    }

    if (bestCi !== -1) {
      mapB[oi] = bestCi;
      usedB[bestCi] = 1;
      zone[oi] = 0;
      // Swap-pop removal in O(1)
      const arr = remClaspCells[bestCell];
      arr[bestPos] = arr[arr.length - 1];
      arr.pop();
    } else {
      gestureOffer.push(oi);
    }
  }

  // Collect all still-unused Clasp particles
  const remClasp = [];
  for (let i = 0; i < N; i++) {
    if (!usedB[i]) remClasp.push(i);
  }

  // Pass 3: Eye zone (`offer` irises -> closest remaining `clasp` upper-face/eyelash particles)
  const head = offerPose.headCenter || { x: -0.048, y: -0.699 };
  remClasp.sort((a, b) => {
    const da = Math.hypot(claspPose.x[a] - head.x, claspPose.y[a] - head.y);
    const db = Math.hypot(claspPose.x[b] - head.x, claspPose.y[b] - head.y);
    return da - db;
  });
  const eyePairs = Math.min(eyeOfferList.length, remClasp.length);
  const eyeClaspSlice = remClasp.slice(0, eyePairs);
  eyeOfferList.sort((a, b) => offerPose.x[a] - offerPose.x[b]);
  eyeClaspSlice.sort((a, b) => claspPose.x[a] - claspPose.x[b]);
  for (let k = 0; k < eyePairs; k++) {
    const oi = eyeOfferList[k];
    const ci = eyeClaspSlice[k];
    mapB[oi] = ci;
    usedB[ci] = 1;
    zone[oi] = 1;
  }

  // Pass 4: Split remaining unmatched particles into TRUE Arm/Gesture vs Residual Static Body!
  const remClaspAfterEyes = remClasp.slice(eyePairs);
  const armOfferOnly = [];
  const staticExcessOffer = [];
  for (let k = 0; k < gestureOffer.length; k++) {
    const oi = gestureOffer[k];
    if (isExtendedArm(offerPose.x[oi], offerPose.y[oi])) armOfferOnly.push(oi);
    else staticExcessOffer.push(oi);
  }

  const armClaspOnly = [];
  const staticExcessClasp = [];
  for (let k = 0; k < remClaspAfterEyes.length; k++) {
    const ci = remClaspAfterEyes[k];
    if (isClaspedHands(claspPose.x[ci], claspPose.y[ci])) armClaspOnly.push(ci);
    else staticExcessClasp.push(ci);
  }

  // Pair true extended arms -> true clasped hands along smooth arm trajectory (`zone = 2`)
  armOfferOnly.sort((a, b) => (offerPose.y[a] * 1.4 + offerPose.x[a] * 0.65 + SEED_C[a] * 0.06)
    - (offerPose.y[b] * 1.4 + offerPose.x[b] * 0.65 + SEED_C[b] * 0.06));
  armClaspOnly.sort((a, b) => (claspPose.y[a] * 1.4 + claspPose.x[a] * 0.65 + SEED_C[a] * 0.06)
    - (claspPose.y[b] * 1.4 + claspPose.x[b] * 0.65 + SEED_C[b] * 0.06));

  const trueArmPairs = Math.min(armOfferOnly.length, armClaspOnly.length);
  for (let k = 0; k < trueArmPairs; k++) {
    const oi = armOfferOnly[k];
    const ci = armClaspOnly[k];
    mapB[oi] = ci;
    usedB[ci] = 1;
    zone[oi] = 2;
  }

  // Any leftover arm/static density mismatch particles: pair by nearest vertical band and mark `zone = 3` (calm in-place crossfade!)
  // so ZERO hair or skirt particles EVER fly across her face or torso during the gesture transition!
  const leftoverOffer = armOfferOnly.slice(trueArmPairs).concat(staticExcessOffer);
  const leftoverClasp = armClaspOnly.slice(trueArmPairs).concat(staticExcessClasp);
  leftoverOffer.sort((a, b) => (offerPose.y[a] * 4 + offerPose.x[a]) - (offerPose.y[b] * 4 + offerPose.x[b]));
  leftoverClasp.sort((a, b) => (claspPose.y[a] * 4 + claspPose.x[a]) - (claspPose.y[b] * 4 + claspPose.x[b]));
  const leftPairs = Math.min(leftoverOffer.length, leftoverClasp.length);
  for (let k = 0; k < leftPairs; k++) {
    const oi = leftoverOffer[k];
    const ci = leftoverClasp[k];
    mapB[oi] = ci;
    usedB[ci] = 1;
    const dist = Math.hypot(claspPose.x[ci] - offerPose.x[oi], claspPose.y[ci] - offerPose.y[oi]);
    zone[oi] = dist > 0.018 ? 3 : 0;
  }

  // Safety fallback for any leftover slots
  let ptr = 0;
  for (let i = 0; i < N; i++) {
    if (mapB[i] === -1) {
      while (ptr < N && usedB[ptr]) ptr++;
      const ci = ptr < N ? ptr : (i % N);
      mapB[i] = ci;
      usedB[ci] = 1;
      zone[i] = 0;
    }
  }

  cached = { target: claspPose, count: N, mapB, zone };
  OFFER_CLASP_MAP_CACHE.set(offerPose, cached);
  return cached;
}

// ============================================================================
// 6. Dark-Void Silhouette Occlusion + Scene 1 Character Renderer (With Wisps & Embers)
// ============================================================================
function drawCloudOcclusionMask(ctx, pose, anchorX, anchorY, scale, breatheY, alpha = 1.0) {
  if (!pose || !pose.occlusionRows || alpha <= 0.01) return;
  const rowH = Math.max(1.5, pose.occlusionRowStep * scale * 1.30);
  ctx.save();
  ctx.fillStyle = '#04040A';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const rows = pose.occlusionRows;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length < 2) continue;
    const sy = anchorY + row[0] * scale + breatheY - rowH * 0.5;
    for (let j = 1; j < row.length; j++) {
      const span = row[j];
      const x0 = anchorX + span[0] * scale;
      const x1 = anchorX + span[1] * scale;
      if (x1 > x0 + 0.5) {
        ctx.fillRect(x0, sy, x1 - x0, rowH);
      }
    }
  }
  ctx.restore();
}

/**
 * Render a 24,000-pt crystal stardust character cloud with 100% Scene 1 aesthetics:
 *   - Exact Scene 1 proportional color lift & crystal micro-engraving sizing
 *   - Gentle Scene 1 organic air-wave sway (strictly zero near eyes/hands)
 *   - Continuous evaporating stardust wisps peeling off outer edges (`i % 19 === 0`)
 *   - Gentle rising cosmic embers (`i % 17 === 0`)
 *   - Two-pass `flushStarBuckets` (`source-over` dim + `lighter` bright)
 */
function renderStardustCharacter(ctx, pose, w, h, t, beat, opts = {}) {
  if (!pose) return;
  const {
    anchorX = w * 0.5,
    anchorY = h * 0.5,
    scale = 1020,
    alpha = 1.0,
    sizeScale = 1.0,
    eyeGlow = 1.0,
    blushGlow = 0.0,
    flareAlpha = 1.0,
    breatheY = 0,
    drawOcclusion = true,
    occlusionAlpha = 1.0,
    ambientAura = 1.0, // Scene 1 air-wave sway + evaporating wisps + rising embers strength
  } = opts;

  if (alpha <= 0.005) return;

  // 1. Solid #04040A Dark-Void Occlusion Mask (cleanly blocks giant eyes/nebula behind her!)
  if (drawOcclusion && occlusionAlpha > 0.01) {
    drawCloudOcclusionMask(ctx, pose, anchorX, anchorY, scale, breatheY, occlusionAlpha * alpha);
  }

  // 2. Bucketed 24,000-pt Scene 1 Crystal Stardust
  beginStarBatch();
  const N = pose.count;
  const pulse = beat?.pulse || 0;
  // Normalized crystal grain size matching Scene 1's micro-engraved stardust look (+8% rim brilliance)
  const grainScale = clamp(scale / 875, 0.84, 1.32) * sizeScale;

  let lEyeX = 0; let lEyeY = 0; let lEyeCnt = 0;
  let rEyeX = 0; let rEyeY = 0; let rEyeCnt = 0;

  for (let i = 0; i < N; i++) {
    let ax = pose.x[i];
    let ay = pose.y[i];
    const tg = pose.tag[i];
    const ef = pose.edgeFactor[i];
    const lock = pose.swayLock[i];
    const isIris = tg === 1 || tg === 2;
    const isStar = tg === 3;

    let fadeScale = 1.0;
    let isEmber = false;

    if (ambientAura > 0.005 && tg === 0) {
      // a) Gentle Scene 1 organic air-wave sway (zero near eyes/hands!)
      const swW = smoothstep(0.18, 0.92, ef) * lock * ambientAura;
      if (swW > 0.002) {
        const wv = t * 1.88 - ay * 2.65 + ax * 1.45;
        ax += Math.sin(wv) * 0.011 * swW;
        ay += Math.cos(wv * 0.85) * 0.008 * swW;
      }

      // b) Continuous evaporating stardust peeling softly off outer edges (`i % 19 === 0`)
      if (ef > 0.38 && lock > 0.25 && (i % 19 === 0)) {
        const cyc = ((t * (0.26 + SEED_B[i] * 0.24) + SEED_A[i]) % 1.0 + 1.0) % 1.0;
        const drift = cyc * cyc * ambientAura;
        ax -= drift * (0.20 + SEED_C[i] * 0.26);
        ay -= drift * (0.09 + SEED_D[i] * 0.14);
        fadeScale *= lerp(1.0, 1 - smoothstep(0.46, 1.0, cyc), ambientAura);
        if (fadeScale < 0.07) continue;
      } else if (ef > 0.24 && lock > 0.35 && (i % 17 === 0)) {
        // c) Gentle rising cosmic embers (`i % 17 === 0`)
        const cyc = ((t * (0.22 + SEED_B[i] * 0.20) + SEED_C[i]) % 1.0 + 1.0) % 1.0;
        const rise = cyc * cyc * ambientAura;
        ay -= rise * (0.28 + SEED_D[i] * 0.24);
        ax += Math.sin(t * 1.85 + SEED_A[i] * TAU) * 0.055 * cyc * ambientAura;
        fadeScale *= lerp(1.0, 1 - smoothstep(0.42, 1.0, cyc), ambientAura);
        isEmber = cyc > 0.18;
        if (fadeScale < 0.07) continue;
      }
    }

    const sx = anchorX + ax * scale;
    const sy = anchorY + ay * scale + breatheY;
    if (sx < -28 || sx > w + 28 || sy < -28 || sy > h + 28) continue;

    let pr = pose.r[i];
    let pg = pose.g[i];
    let pb = pose.b[i];
    const pw = pose.w[i];

    if (tg === 1) {
      lEyeX += sx; lEyeY += sy; lEyeCnt++;
      pr = 255; pg = 62; pb = 157;
    } else if (tg === 2) {
      rEyeX += sx; rEyeY += sy; rEyeCnt++;
      pr = 255; pg = 201; pb = 74;
    } else if (isStar) {
      pr = 255; pg = lerp(218, 242, clamp((pw - 0.45) / 0.55, 0, 1)); pb = lerp(124, 192, clamp((pw - 0.45) / 0.55, 0, 1));
    } else if (isEmber) {
      // Subtle luminous violet/champagne ember lift as dust floats into dark space
      const warm = (i & 3) === 0;
      pr = lerp(pr, warm ? 255 : 210, 0.32);
      pg = lerp(pg, warm ? 228 : 178, 0.32);
      pb = lerp(pb, warm ? 156 : 255, 0.32);
    }

    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const rimPresence = isIris || isStar ? 1.0 : lerp(1.0, 1.15, smoothstep(0.28, 0.72, pw));
    pushScene1Star(sx, sy, pr, pg, pb, pw, isIris, isStar, tw, fadeScale * rimPresence, grainScale, SIZE_JITTER[i], isEmber && fadeScale > 0.45);
  }

  flushStarBuckets(ctx, alpha, 0.84, 0.94);

  // 3. Scene 1 Heterochromatic Eye Aura, Rosy Closed-Eye Blush & Measured Star Peaks
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eyeScale = clamp(scale / 960, 0.50, 1.35);

  if (eyeGlow > 0.02 && pose.leftEye && pose.rightEye) {
    const lx = lEyeCnt > 12 ? lEyeX / lEyeCnt : anchorX + pose.leftEye.x * scale;
    const ly = lEyeCnt > 12 ? lEyeY / lEyeCnt : anchorY + pose.leftEye.y * scale + breatheY;
    const rx = rEyeCnt > 12 ? rEyeX / rEyeCnt : anchorX + pose.rightEye.x * scale;
    const ry = rEyeCnt > 12 ? rEyeY / rEyeCnt : anchorY + pose.rightEye.y * scale + breatheY;
    const eA = clamp(alpha * eyeGlow, 0, 1.10);

    stampGlow(ctx, lx, ly, 22 * eyeScale, PALETTE.eyeMagenta, 0.21 * eA, true);
    stampGlow(ctx, lx, ly, 6.0 * eyeScale, '#FF8AC8', 0.26 * eA, false);
    drawCrispCrossFlare(ctx, lx - 1.5 * eyeScale, ly - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFE8F4', 0.56 * eA);

    stampGlow(ctx, rx, ry, 22 * eyeScale, PALETTE.eyeGold, 0.21 * eA, true);
    stampGlow(ctx, rx, ry, 6.0 * eyeScale, '#FFF0B8', 0.26 * eA, false);
    drawCrispCrossFlare(ctx, rx - 1.5 * eyeScale, ry - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFF8DC', 0.56 * eA);
  }

  if (blushGlow > 0.01 && pose.headCenter) {
    const hx = anchorX + pose.headCenter.x * scale;
    const hy = anchorY + (pose.headCenter.y + 0.030) * scale + breatheY;
    stampGlow(ctx, hx - 0.036 * scale, hy, 24 * eyeScale, '#FF5C9C', 0.13 * blushGlow * alpha, true);
    stampGlow(ctx, hx + 0.036 * scale, hy, 24 * eyeScale, '#FF5C9C', 0.13 * blushGlow * alpha, true);
  }

  if (flareAlpha > 0.02 && pose.starPeaks.length > 0) {
    const peakCols = ['#FFE28E', '#E4CCFF', '#A8EEFF'];
    const pkCount = Math.min(12, pose.starPeaks.length);
    for (let k = 0; k < pkCount; k++) {
      const pk = pose.starPeaks[k];
      const sx = anchorX + pk.x * scale;
      const sy = anchorY + pk.y * scale + breatheY;
      if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
      const tw = 0.48 + 0.52 * Math.sin(t * (3.2 + (k % 5) * 0.95) + k * 1.9);
      const rad = (5.0 + tw * 6.5 + pulse * 3.2) * clamp(scale / 760, 0.68, 1.32) * (k < 3 ? 1.24 : 0.86);
      drawCrispCrossFlare(ctx, sx, sy, rad, peakCols[k % 3], clamp((0.36 + tw * 0.46) * flareAlpha * alpha, 0, 0.90));
    }
  }
  ctx.restore();
}

/**
 * Localized Region-Flow Gesture Morph (`81.35–82.75s`, `act4_offer_cloud` -> `act4_clasp_cloud`)
 *   - Static body (~85% of particles): stays rock-steady with Scene 1 air-wave sway & evaporating wisps!
 *   - Eyes zone (`81.35–82.35s`): open heterochromatic irises gently dim & reveal closed rosy-blush lashes!
 *   - Gesture/Arms zone (`81.35–82.65s`, 1.30s): ONLY extended arm/palm particles glide gracefully along
 *     a curved inward arc to clasped hands at chest, leaving subtle trailing stardust wisps!
 */
function renderLocalizedOfferToClaspMorph(ctx, offerPose, claspPose, w, h, t, beat, anchorX, anchorY, scale, breatheY) {
  if (!offerPose || !claspPose) return;
  const pairMap = buildLocalizedOfferToClaspMap(offerPose, claspPose);
  if (!pairMap) return;

  const armU = clamp((t - 81.35) / 1.30, 0, 1);
  const eyeU = easeInOutCubic(clamp((t - 81.35) / 1.00, 0, 1));
  const bodyU = easeInOutCubic(clamp((t - 81.35) / 1.25, 0, 1));
  const pulse = beat?.pulse || 0;
  const grainScale = clamp(scale / 875, 0.84, 1.32);

  // Dark-void occlusion crossfade
  drawCloudOcclusionMask(ctx, offerPose, anchorX, anchorY, scale, breatheY, 1 - bodyU);
  drawCloudOcclusionMask(ctx, claspPose, anchorX, anchorY, scale, breatheY, bodyU);

  beginStarBatch();
  const N = pairMap.count;
  const trailSparks = [];

  for (let i = 0; i < N; i++) {
    const j = pairMap.mapB[i];
    const z = pairMap.zone[i];

    let ax = offerPose.x[i];
    let ay = offerPose.y[i];
    let bx = claspPose.x[j];
    let by = claspPose.y[j];

    let u;
    let curX;
    let curY;
    let fadeScale = 1.0;
    let extraBright = false;
    let isEmber = false;

    if (z === 2) {
      // Localized Arm/Hand Gesture Zone: unhurried staggered inward curved arc!
      const delay = SEED_A[i] * 0.22;
      u = easeInOutCubic(clamp((armU - delay) / 0.78, 0, 1));
      const arc = Math.sin(u * Math.PI);
      // Graceful inward/downward curved trajectory from extended palms -> clasped chest
      const ctrlX = (ax + bx) * 0.5 + 0.045 + (SEED_B[i] - 0.5) * 0.04;
      const ctrlY = (ay + by) * 0.5 + 0.075 + (SEED_C[i] - 0.5) * 0.045;
      const omt = 1 - u;
      curX = omt * omt * ax + 2 * omt * u * ctrlX + u * u * bx;
      curY = omt * omt * ay + 2 * omt * u * ctrlY + u * u * by;

      // Subtle trailing stardust wisps peeling gently behind her moving palms
      if (arc > 0.14 && (i % 11 === 0)) {
        const trailOff = arc * (0.04 + SEED_D[i] * 0.08);
        curX -= trailOff * 0.85;
        curY -= trailOff * 0.45;
        fadeScale *= 0.82;
        extraBright = true;
      }

      if (arc > 0.28 && (i % 97 === 0) && trailSparks.length < 22) {
        trailSparks.push({
          x: anchorX + curX * scale,
          y: anchorY + curY * scale + breatheY,
          r: (3.2 + SEED_C[i] * 4.5) * arc,
          col: (i & 1) === 0 ? '#E4CCFF' : '#FFE49E',
          a: arc * 0.65,
        });
      }
    } else if (z === 1) {
      // Eye-Close Zone: open heterochromatic irises gently settle into closed rosy-blush eyelids
      u = eyeU;
      curX = lerp(ax, bx, u);
      curY = lerp(ay, by, u);
    } else if (z === 3) {
      // Residual static density mismatch: smooth in-place crossfade (both strands stay pinned on their exact contour, ZERO gap blur!)
      u = bodyU;
      const showB = (i & 1) === 1;
      if (!showB) {
        curX = ax;
        curY = ay;
        fadeScale *= 1 - u;
      } else {
        curX = bx;
        curY = by;
        fadeScale *= u;
      }
      if (fadeScale < 0.08) continue;
    } else {
      // Static-Body Zone (~85%): rock-steady in place with continuous Scene 1 air-wave & outer wisps!
      u = bodyU;
      curX = lerp(ax, bx, u);
      curY = lerp(ay, by, u);
      const ef = lerp(offerPose.edgeFactor[i], claspPose.edgeFactor[j], u);
      const lock = lerp(offerPose.swayLock[i], claspPose.swayLock[j], u);
      if (offerPose.tag[i] === 0 && claspPose.tag[j] === 0) {
        const swW = smoothstep(0.18, 0.92, ef) * lock;
        if (swW > 0.002) {
          const wv = t * 1.88 - curY * 2.65 + curX * 1.45;
          curX += Math.sin(wv) * 0.011 * swW;
          curY += Math.cos(wv * 0.85) * 0.008 * swW;
        }
        if (ef > 0.38 && lock > 0.25 && (i % 19 === 0)) {
          const cyc = ((t * (0.26 + SEED_B[i] * 0.24) + SEED_A[i]) % 1.0 + 1.0) % 1.0;
          const drift = cyc * cyc;
          curX -= drift * (0.20 + SEED_C[i] * 0.26);
          curY -= drift * (0.09 + SEED_D[i] * 0.14);
          fadeScale *= 1 - smoothstep(0.46, 1.0, cyc);
          if (fadeScale < 0.07) continue;
        } else if (ef > 0.24 && lock > 0.35 && (i % 17 === 0)) {
          const cyc = ((t * (0.22 + SEED_B[i] * 0.20) + SEED_C[i]) % 1.0 + 1.0) % 1.0;
          const rise = cyc * cyc;
          curY -= rise * (0.28 + SEED_D[i] * 0.24);
          curX += Math.sin(t * 1.85 + SEED_A[i] * TAU) * 0.055 * cyc;
          fadeScale *= 1 - smoothstep(0.42, 1.0, cyc);
          isEmber = cyc > 0.18;
          if (fadeScale < 0.07) continue;
        }
      }
    }

    const sx = anchorX + curX * scale;
    const sy = anchorY + curY * scale + breatheY;
    if (sx < -28 || sx > w + 28 || sy < -28 || sy > h + 28) continue;

    let prA = offerPose.r[i]; let pgA = offerPose.g[i]; let pbA = offerPose.b[i];
    if (offerPose.tag[i] === 1) { prA = 255; pgA = 62; pbA = 157; }
    else if (offerPose.tag[i] === 2) { prA = 255; pgA = 201; pbA = 74; }

    let pr = lerp(prA, claspPose.r[j], u);
    let pg = lerp(pgA, claspPose.g[j], u);
    let pb = lerp(pbA, claspPose.b[j], u);

    if (z === 2) {
      // Delicate luminous stardust highlight along the moving gesture arc
      const arcGlow = Math.sin(u * Math.PI) * 0.24;
      pr = lerp(pr, 224, arcGlow);
      pg = lerp(pg, 198, arcGlow);
      pb = lerp(pb, 255, arcGlow);
    } else if (isEmber) {
      const warm = (i & 3) === 0;
      pr = lerp(pr, warm ? 255 : 210, 0.32);
      pg = lerp(pg, warm ? 228 : 178, 0.32);
      pb = lerp(pb, warm ? 156 : 255, 0.32);
    }

    const pw = lerp(offerPose.w[i], claspPose.w[j], u);
    const isIris = z === 1 && u < 0.55;
    const isStar = offerPose.tag[i] === 3 || claspPose.tag[j] === 3;
    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const rimPresence = isIris || isStar ? 1.0 : lerp(1.0, 1.15, smoothstep(0.28, 0.72, pw));
    pushScene1Star(sx, sy, pr, pg, pb, pw, isIris, isStar, tw, fadeScale * rimPresence, grainScale, SIZE_JITTER[i], extraBright || (isEmber && fadeScale > 0.45));
  }

  flushStarBuckets(ctx, 1.0, 0.84, 0.94);

  // Smooth eye glow fade-out -> rosy closed-eye blush fade-in + subtle gesture stardust sparkles
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eyeScale = clamp(scale / 960, 0.50, 1.35);

  const openEyeA = 1 - eyeU;
  if (openEyeA > 0.02 && offerPose.leftEye && offerPose.rightEye) {
    const lx = anchorX + offerPose.leftEye.x * scale;
    const ly = anchorY + offerPose.leftEye.y * scale + breatheY;
    const rx = anchorX + offerPose.rightEye.x * scale;
    const ry = anchorY + offerPose.rightEye.y * scale + breatheY;
    stampGlow(ctx, lx, ly, 22 * eyeScale, PALETTE.eyeMagenta, 0.21 * openEyeA, true);
    drawCrispCrossFlare(ctx, lx - 1.5 * eyeScale, ly - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFE8F4', 0.52 * openEyeA);
    stampGlow(ctx, rx, ry, 22 * eyeScale, PALETTE.eyeGold, 0.21 * openEyeA, true);
    drawCrispCrossFlare(ctx, rx - 1.5 * eyeScale, ry - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFF8DC', 0.52 * openEyeA);
  }

  const blushA = smoothstep(0.25, 0.95, eyeU);
  if (blushA > 0.01 && claspPose.headCenter) {
    const hx = anchorX + claspPose.headCenter.x * scale;
    const hy = anchorY + (claspPose.headCenter.y + 0.030) * scale + breatheY;
    stampGlow(ctx, hx - 0.036 * scale, hy, 24 * eyeScale, '#FF5C9C', 0.13 * blushA, true);
    stampGlow(ctx, hx + 0.036 * scale, hy, 24 * eyeScale, '#FF5C9C', 0.13 * blushA, true);
  }

  for (let k = 0; k < trailSparks.length; k++) {
    const sp = trailSparks[k];
    drawCrispCrossFlare(ctx, sp.x, sp.y, sp.r, sp.col, sp.a);
  }

  // Keep star-hairpin & skirt specular peaks steadily twinkling across the gesture transition
  const peaks = claspPose.starPeaks.length > 0 ? claspPose.starPeaks : offerPose.starPeaks;
  const peakCols = ['#FFE28E', '#E4CCFF', '#A8EEFF'];
  const pkCount = Math.min(12, peaks.length);
  for (let k = 0; k < pkCount; k++) {
    const pk = peaks[k];
    const sx = anchorX + pk.x * scale;
    const sy = anchorY + pk.y * scale + breatheY;
    if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
    const tw = 0.48 + 0.52 * Math.sin(t * (3.2 + (k % 5) * 0.95) + k * 1.9);
    const rad = (5.0 + tw * 6.5 + pulse * 3.2) * clamp(scale / 760, 0.68, 1.32) * (k < 3 ? 1.24 : 0.86);
    drawCrispCrossFlare(ctx, sx, sy, rad, peakCols[k % 3], clamp(0.36 + tw * 0.46, 0, 0.90));
  }
  ctx.restore();
}

// ============================================================================
// 7. Symmetrical Left-Side 8,000-pt Scene 1 Stardust Fruit + Fingertip Spark Stream
// ============================================================================
function renderFloatingStardustFruit(ctx, cloudA, cloudB, morphU, w, h, t, beat, opts = {}) {
  const {
    cx = 540,
    cy = 445,
    scale = 0.86,
    rx = 0.08,
    ry = 0,
    rz = 0,
    swirl = 95,
    evaporateU = 0.0,
    alpha = 1.0,
    palmScreen = null,
    filamentHex = '#B07EFF',
    sparkHex = '#F4ECFF',
  } = opts;

  if (alpha <= 0.005 || !cloudA) return;
  const targetB = cloudB || cloudA;
  const uRaw = clamp(morphU, 0, 1);
  const pulse = beat?.pulse || 0;
  const evap = clamp(evaporateU, 0, 1);

  // Delicate drifting stream of stardust sparks floating gracefully across from her right cupped fingertips -> left fruit!
  if (palmScreen && evap < 0.45) {
    const streamVis = (1 - smoothstep(0.0, 0.45, evap)) * alpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, cx, cy + 6, 155 * scale, filamentHex, 0.11 * streamVis, true);
    for (let k = 0; k < 54; k++) {
      const cyc = ((t * (0.28 + (k % 7) * 0.045) + hash1D(k, 58103)) % 1 + 1) % 1;
      const pe = easeInOutCubic(cyc);
      // Graceful curved cosmic arc flowing right-to-left from cupped palms -> left floating fruit
      const startX = palmScreen.x + (hash1D(k, 58111) - 0.5) * 44;
      const startY = palmScreen.y + (hash1D(k, 58147) - 0.5) * 28;
      const endX = cx + 65 + (hash1D(k, 58129) - 0.5) * 145;
      const endY = cy + (hash1D(k, 58163) - 0.5) * 155;
      const arcLift = -Math.sin(pe * Math.PI) * (38 + (k % 5) * 14);
      const fx = lerp(startX, endX, pe);
      const fy = lerp(startY, endY, pe) + arcLift + Math.sin(cyc * TAU + k) * 9;
      const fa = Math.sin(cyc * Math.PI) * 0.78 * streamVis;
      const sz = 1.05 + hash1D(k, 58153) * 1.55;
      ctx.fillStyle = rgba(k % 5 === 0 ? '#FFE8A0' : k % 3 === 0 ? '#D8BCFF' : filamentHex, fa);
      ctx.fillRect(fx - sz * 0.5, fy - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  beginStarBatch();
  const N = Math.min(cloudA.count, targetB.count, FRUIT_COUNT);
  const effScale = scale * (1 + pulse * 0.022);

  for (let i = 0; i < N; i++) {
    const j = PERM_MORPH[i] % N;

    // Scene 1 per-particle staggered silky swirl for Eggplant -> Tomato morph (`0.92s`)
    let u = uRaw;
    if (uRaw > 0.001 && uRaw < 0.999) {
      const delay = SEED_A[i] * 0.24;
      u = easeInOutCubic(clamp((uRaw - delay) / 0.76, 0, 1));
    }
    const arch = Math.sin(u * Math.PI);

    let lx = lerp(cloudA.x[i], targetB.x[j], u);
    let ly = lerp(cloudA.y[i], targetB.y[j], u);
    let lz = lerp(cloudA.z[i], targetB.z[j], u);
    const ef = lerp(cloudA.edge[i], targetB.edge[j], u);
    let fadeScale = 1.0;

    // Silky cosmic swirl mid-morph
    if (arch > 0.004) {
      const ang = SEED_B[i] * TAU + u * 3.2;
      const rad = swirl * arch * (0.32 + SEED_C[i] * 0.78);
      lx += Math.cos(ang) * rad;
      ly += Math.sin(ang) * rad * 0.78 - arch * 18 * SEED_D[i];
      lz += Math.sin(ang * 1.25) * rad * 0.65;
    }

    // Scene 1 gentle evaporating stardust wisps peeling softly off the fruit's outer edges
    if (evap <= 0.002 && ef > 0.48 && (i % 19 === 0)) {
      const cyc = ((t * (0.26 + SEED_B[i] * 0.22) + SEED_A[i]) % 1.0 + 1.0) % 1.0;
      const drift = cyc * cyc;
      lx -= drift * (48 + SEED_C[i] * 74);
      ly -= drift * (28 + SEED_D[i] * 48);
      fadeScale *= 1 - smoothstep(0.45, 1.0, cyc);
      if (fadeScale < 0.08) continue;
    }

    // Stage 4C-1 (`81.35–82.55s`): Graceful Scene 1 wind-drift evaporation into vanishing violet-gold stardust sparks!
    if (evap > 0.002) {
      const startT = clamp((1 - ef) * 0.28 + SEED_A[i] * 0.26, 0, 0.52);
      const ep = easeInOutCubic(clamp((evap - startT) / Math.max(0.45, 1 - startT), 0, 1));
      const drift = ep * ep;
      lx -= drift * (210 + SEED_B[i] * 280);
      ly -= drift * (95 + SEED_C[i] * 175) - Math.sin(SEED_D[i] * TAU + t * 1.9) * 42 * ep;
      lz += drift * (SEED_C[i] - 0.5) * 140;
      fadeScale *= 1 - smoothstep(0.32, 1.0, ep);
      if (fadeScale < 0.06) continue;
    }

    const rot = rotate3D(lx * effScale, ly * effScale, lz * effScale, rx, ry, rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 980, 780);
    if (proj.scale <= 0.1 || proj.x < -24 || proj.x > w + 24 || proj.y < -24 || proj.y > h + 24) continue;

    let pr = lerp(cloudA.r[i], targetB.r[j], u);
    let pg = lerp(cloudA.g[i], targetB.g[j], u);
    let pb = lerp(cloudA.b[i], targetB.b[j], u);

    if (evap > 0.04) {
      const tint = smoothstep(0.04, 0.72, evap) * 0.65;
      const warm = (i % 5) === 0;
      pr = lerp(pr, warm ? 255 : 190, tint);
      pg = lerp(pg, warm ? 216 : 154, tint);
      pb = lerp(pb, warm ? 132 : 255, tint);
    }

    const pw = lerp(cloudA.w[i], targetB.w[j], u);
    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const depthFade = clamp(0.76 + (proj.scale - 0.70) * 0.72, 0.56, 1.18);
    const isStar = cloudA.tag[i] === 3 || targetB.tag[j] === 3;
    const isRimGreen = cloudA.tag[i] === 2 || targetB.tag[j] === 2;

    pushScene1Star(
      proj.x,
      proj.y,
      pr,
      pg,
      pb,
      pw,
      false,
      isStar,
      tw,
      fadeScale * depthFade,
      proj.scale * 0.94,
      SIZE_JITTER[i],
      isRimGreen
    );
  }

  flushStarBuckets(ctx, alpha, 0.84, 0.94);

  // Specular 4-point star glint on settled fruit cheek
  const sparkAnchor = uRaw < 0.5 ? cloudA.spark : targetB.spark;
  const globalArch = Math.sin(uRaw * Math.PI);
  if (sparkAnchor && evap < 0.12 && globalArch < 0.25) {
    const sRot = rotate3D(sparkAnchor.x * effScale, sparkAnchor.y * effScale, sparkAnchor.z * effScale, rx, ry, rz);
    const sProj = project3D(sRot.x, sRot.y, sRot.z, cx, cy, 980, 780);
    if (sProj.scale > 0.2) {
      const sA = (1 - globalArch * 4) * (1 - evap * 8) * alpha;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawCrispCrossFlare(ctx, sProj.x, sProj.y, 13 + pulse * 8, sparkHex, 0.82 * sA);
      ctx.restore();
    }
  }
}

// ============================================================================
// 8. COLOSSAL Pure `assets.gemini_eyes` Watching Behind Her (`84.00–88.15s`)
// ============================================================================
function renderColossalGeminiEyes(ctx, eyesCloud, w, h, t, beat, opts = {}) {
  if (!eyesCloud) return;
  const {
    cx = 960,
    cy = 415,
    scaleXY = 850,
    emergeU = 1.0,
    alpha = 1.0,
  } = opts;

  if (alpha <= 0.005 || emergeU <= 0.005) return;
  const pulse = beat?.pulse || 0;
  const eyelidOpen = easeInOutCubic(clamp(emergeU, 0, 1));
  const irisBreath = 1 + Math.sin(t * 2.0) * 0.015 + pulse * 0.020;

  // 1. Subtle Atmospheric Magenta & Warm Gold Radial Iris Luminescence (behind foreground occlusion mask!)
  const lIrisX = cx + eyesCloud.leftIris.x * scaleXY;
  const lIrisY = cy + eyesCloud.leftIris.y * scaleXY * lerp(0.35, 1.0, eyelidOpen);
  const rIrisX = cx + eyesCloud.rightIris.x * scaleXY;
  const rIrisY = cy + eyesCloud.rightIris.y * scaleXY * lerp(0.35, 1.0, eyelidOpen);
  const auraVis = smoothstep(0.18, 0.92, emergeU) * alpha;

  if (auraVis > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, lIrisX, lIrisY, 225 * irisBreath, '#FF3E9D', 0.21 * auraVis, true);
    stampGlow(ctx, lIrisX, lIrisY, 92 * irisBreath, '#FF80C4', 0.16 * auraVis, true);
    stampGlow(ctx, rIrisX, rIrisY, 225 * irisBreath, '#FFC94A', 0.21 * auraVis, true);
    stampGlow(ctx, rIrisX, rIrisY, 92 * irisBreath, '#FFE698', 0.16 * auraVis, true);
    ctx.restore();
  }

  // 2. 5,000 Crisp True-Color Cat-Eye Particles (with gentle eyelid aperture emergence & outer lash wisps!)
  beginStarBatch();
  const N = eyesCloud.count;
  const yAper = lerp(0.22, 1.0, eyelidOpen);

  for (let i = 0; i < N; i++) {
    // Unhurried staggered emergence from the dark void
    const stagger = SEED_A[i] * 0.36;
    const p = easeOutCubic(clamp((emergeU - stagger) / 0.64, 0, 1));
    if (p <= 0.01) continue;

    let nx = eyesCloud.x[i];
    let ny = eyesCloud.y[i] * yAper;
    const tg = eyesCloud.tag[i];
    const pw = eyesCloud.w[i];
    const isIris = tg === 1 || tg === 2;
    const isStar = tg === 3;
    let fadeScale = p;

    // Gentle iris breathing around each iris center
    if (isIris) {
      const ic = tg === 1 ? eyesCloud.leftIris : eyesCloud.rightIris;
      nx = ic.x + (nx - ic.x) * irisBreath;
      ny = ic.y * yAper + (ny - ic.y * yAper) * irisBreath;
    } else if (eyesCloud.outerLash[i] > 0.35 && (i % 13 === 0)) {
      // Subtle evaporating stardust wisps peeling gently off the outer lash tips!
      const cyc = ((t * (0.24 + SEED_B[i] * 0.22) + SEED_C[i]) % 1.0 + 1.0) % 1.0;
      const drift = cyc * cyc * p;
      const signX = nx < 0 ? -1 : 1;
      nx += signX * drift * (0.08 + SEED_D[i] * 0.10);
      ny -= drift * (0.04 + SEED_A[i] * 0.07);
      fadeScale *= 1 - smoothstep(0.42, 1.0, cyc);
      if (fadeScale < 0.08) continue;
    }

    // Subtle organic air shimmer on brows/lashes
    const sx = cx + nx * scaleXY + (1 - p) * (SEED_B[i] - 0.5) * 42;
    const sy = cy + ny * scaleXY + (1 - p) * (SEED_C[i] - 0.5) * 24;
    if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;

    let pr = eyesCloud.r[i];
    let pg = eyesCloud.g[i];
    let pb = eyesCloud.b[i];

    // Disciplined background majesty: keep irises vivid & luminous while brows remain rich dark-indigo
    if (tg === 1) {
      pr = lerp(pr, 255, 0.25); pg = lerp(pg, 62, 0.18); pb = lerp(pb, 157, 0.22);
    } else if (tg === 2) {
      pr = lerp(pr, 255, 0.25); pg = lerp(pg, 201, 0.18); pb = lerp(pb, 74, 0.20);
    } else if (tg === 0) {
      // Deep luminous indigo-violet lashes so sweeping brows read majestically against #04040A void
      pr = lerp(pr, 138, 0.26);
      pg = lerp(pg, 118, 0.26);
      pb = lerp(pb, 232, 0.30);
    }

    const tw = 0.84 + 0.16 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const lumBias = isIris ? 1.32 : isStar ? 1.24 : 1.04;
    const eyeSzScale = isIris ? 1.86 : isStar ? 1.72 : 1.54;
    pushScene1Star(sx, sy, pr, pg, pb, pw, isIris, isStar, tw, fadeScale * lumBias, eyeSzScale, SIZE_JITTER[i], isIris && pw > 0.44);
  }

  flushStarBuckets(ctx, alpha * 0.98, 0.86, 1.0);

  // 3. Razor-Crisp 4-Point Star Catchlights Strictly Locked to `leftCatchlight` / `rightCatchlight`!
  const catchVis = smoothstep(0.32, 0.96, emergeU) * alpha;
  if (catchVis > 0.02) {
    const lcx = cx + eyesCloud.leftCatchlight.x * scaleXY;
    const lcy = cy + eyesCloud.leftCatchlight.y * scaleXY * yAper;
    const rcx = cx + eyesCloud.rightCatchlight.x * scaleXY;
    const rcy = cy + eyesCloud.rightCatchlight.y * scaleXY * yAper;
    const starR = (28 + pulse * 10) * lerp(0.55, 1.0, eyelidOpen);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, lcx, lcy, starR * 1.35, '#FF6CB8', 0.30 * catchVis, true);
    drawCrispCrossFlare(ctx, lcx, lcy, starR, '#FFF2F8', 0.92 * catchVis);
    stampGlow(ctx, rcx, rcy, starR * 1.35, '#FFD670', 0.30 * catchVis, true);
    drawCrispCrossFlare(ctx, rcx, rcy, starR, '#FFF9E4', 0.92 * catchVis);
    ctx.restore();
  }
}

// ============================================================================
// 9. Act III Minimal Cold 4D Telemetry (<= 26% Luminance, Fades Out by 72.8s)
// ============================================================================
function drawAct3TesseractTelemetry(ctx, w, h, t, vis) {
  if (vis <= 0.01) return;
  const elapsed = Math.max(0, t - 67.40);
  const rotXW = ((elapsed * 0.44 + 0.32) % TAU).toFixed(2);
  const rotYW = ((elapsed * 0.28 + 0.58) % TAU).toFixed(2);

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  const leftLines = [
    'DIM      : 4D_TESSERACT',
    `ROT_XW   : +${rotXW} rad`,
    `ROT_YW   : +${rotYW} rad`,
    'BOUND    : LOCKED',
  ];
  const rightLines = [
    'VERT/EDG : 16 / 32',
    'PROJ_W4  : d4 = 3.20',
    'RK4_DT   : 0.0038s',
    'PHASE    : CONTAIN',
  ];

  ctx.fillStyle = rgba('#7B9EE0', 0.24 * vis);
  ctx.textAlign = 'left';
  for (let i = 0; i < leftLines.length; i++) {
    ctx.fillText(leftLines[i], 42, 108 + i * 20);
  }
  ctx.textAlign = 'right';
  for (let i = 0; i < rightLines.length; i++) {
    ctx.fillText(rightLines[i], w - 42, 108 + i * 20);
  }
  ctx.restore();
}

// ============================================================================
// 10. Shared Act III -> Act IV Unhurried Scene 1 Cosmic S-Ribbon Gather (`72.70–74.35s`)
//     Called from BOTH `renderAct3ExecutionSim` and `renderAct4StardustOffering` so the
//     `74.05s` Act boundary has ZERO jump, ZERO flash, and 100% particle continuity!
// ============================================================================
const OFFER_RIGHT_X = 1490;
const OFFER_RIGHT_Y = 1125;
const OFFER_RIGHT_SCALE = 1020;
const FRUIT_LEFT_X = 520;
const FRUIT_LEFT_Y = 445;

function getLorenzCalmAngles(t) {
  const dt = t - 66.65;
  return {
    rx: 0.26 + Math.sin(dt * 0.32) * 0.11,
    ry: 0.35 + dt * 0.22,
    rz: Math.sin(dt * 0.24) * 0.06,
    scale: lerp(0.94, 0.88, smoothstep(67.85, 72.70, t)),
  };
}

function renderAct3ToAct4RibbonGather(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const cx = w * 0.5;
  const cy = h * 0.49;
  const pulse = beat?.pulse || 0;

  const gatherU = clamp((t - 72.70) / 1.65, 0, 1); // 1.65s unhurried Scene 1 gather (`72.70 -> 74.35s`)
  const lorenz = getLorenzCloud();
  const offerPose = compilePoseCloud(assets?.act4_offer_cloud);
  const eggplant = getEggplantCloud();

  // 1. 4D Tesseract gently expands & dissolves (`72.70 -> 73.85s`)
  const tessFade = 1 - smoothstep(72.70, 73.85, t);
  if (tessFade > 0.008) {
    const tessExpand = lerp(1.0, 1.32, easeOutCubic(clamp((t - 72.70) / 1.15, 0, 1)));
    drawTesseract4D(ctx, cx, cy, t, beat, 158 * tessExpand, tessFade);
  }

  // Telemetry cleanly faded out by 72.80s
  const teleVis = 1 - smoothstep(72.40, 72.80, t);
  if (teleVis > 0.01) drawAct3TesseractTelemetry(ctx, w, h, t, teleVis);

  const lAng = getLorenzCalmAngles(t);
  const breatheY = Math.sin(t * 2.15) * 3.2 - pulse * 1.8;
  const eggBob = Math.sin((t - 74.05) * 2.1) * 9;
  const eggRx = 0.06 + Math.sin(t * 0.65) * 0.06;
  const eggRy = Math.sin((t - 74.05) * 0.68) * 0.28;
  const eggScale = 0.86 * (1 + pulse * 0.022);
  const swayBlend = smoothstep(0.76, 1.0, gatherU);
  const riverStarFlares = [];

  // 2. PASS A: 8,000-pt Violet Eggplant condensing smoothly into the LEFT open space (`x = 540, y = 445`)!
  if (eggplant) {
    beginStarBatch();
    const EN = eggplant.count;
    const fruitPresence = smoothstep(0.0, 0.32, gatherU);
    for (let i = 0; i < EN; i++) {
      // Source point on live rotating Lorenz twin-wing
      const lIdx = (i * 3 + 17) % LORENZ_COUNT;
      const lRot = rotate3D(lorenz.x[lIdx] * lAng.scale, lorenz.y[lIdx] * lAng.scale, lorenz.z[lIdx] * lAng.scale, lAng.rx, lAng.ry, lAng.rz);
      const lProj = project3D(lRot.x, lRot.y, lRot.z, cx, cy, 1020, 820);

      // Target point on Stage 4A Left Eggplant
      const eRot = rotate3D(eggplant.x[i] * eggScale, eggplant.y[i] * eggScale, eggplant.z[i] * eggScale, eggRx, eggRy, 0);
      const eProj = project3D(eRot.x, eRot.y, eRot.z, FRUIT_LEFT_X, FRUIT_LEFT_Y + eggBob, 980, 780);

      // Scene 1 staggered per-particle condensation
      const startT = clamp(SEED_A[i] * 0.34 + (1 - eggplant.edge[i]) * 0.14, 0, 0.48);
      const lp = clamp((gatherU - startT) / Math.max(0.48, 1 - startT), 0, 1);
      const pull = easeInOutCubic(lp);
      const arch = Math.sin(pull * Math.PI);

      // Graceful leftward cosmic S-ribbon arc
      const ribbonY = -Math.sin(SEED_B[i] * Math.PI) * 115 * arch + GAUSS_Y[i] * 36 * arch;
      const ribbonX = GAUSS_X[i] * 48 * arch - 42 * arch;
      const sx = lerp(lProj.x, eProj.x, pull) + ribbonX;
      const sy = lerp(lProj.y, eProj.y, pull) + ribbonY;
      if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

      // Color smoothly flows from Lorenz violet-cyan -> Eggplant jewel violet/emerald
      let pr = lerp(lorenz.r[lIdx], eggplant.r[i], pull);
      let pg = lerp(lorenz.g[lIdx], eggplant.g[i], pull);
      let pb = lerp(lorenz.b[lIdx], eggplant.b[i], pull);
      if (arch > 0.08) {
        const m = arch * 0.32;
        pr = lerp(pr, 198, m);
        pg = lerp(pg, 168, m);
        pb = lerp(pb, 255, m);
      }

      const pw = lerp(lorenz.w[lIdx], eggplant.w[i], pull);
      const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
      const szScale = lerp(lProj.scale, eProj.scale * 0.94, pull);
      pushScene1Star(sx, sy, pr, pg, pb, pw, false, eggplant.tag[i] === 3, tw, fruitPresence, szScale, SIZE_JITTER[i], arch > 0.42 && SEED_D[i] > 0.78);

      if (arch > 0.22 && (i % 347 === 0) && riverStarFlares.length < 36) {
        riverStarFlares.push({
          x: sx, y: sy,
          r: (3.6 + SEED_C[i] * 5.2) * arch,
          col: (i & 1) === 0 ? '#D8B8FF' : '#96F4FF',
          a: arch * 0.75 * fruitPresence,
        });
      }
    }
    flushStarBuckets(ctx, 1.0, 0.84, 0.94);
  }

  // 3. PASS B: 24,000-pt `act4_offer_cloud` condensing smoothly along a Scene 1 diagonal S-ribbon onto the RIGHT!
  if (offerPose) {
    // Soft occlusion mask fades in only once silhouette has solidly condensed
    const occAlpha = smoothstep(0.68, 0.98, gatherU);
    if (occAlpha > 0.01) {
      drawCloudOcclusionMask(ctx, offerPose, OFFER_RIGHT_X, OFFER_RIGHT_Y, OFFER_RIGHT_SCALE, breatheY, occAlpha);
    }

    beginStarBatch();
    const N = offerPose.count;
    const grainScale = clamp(OFFER_RIGHT_SCALE / 940, 0.78, 1.24);
    const extraPresence = smoothstep(0.0, 0.38, gatherU);

    for (let i = 0; i < N; i++) {
      // First 14,000 particles map 1:1 from live Lorenz twin-wing (100% continuous at t = 72.70s!)
      // Remaining 10,000 particles fade smoothly out of the ribbon core across gatherU = 0..0.38
      const isCoreLorenz = i < LORENZ_COUNT;
      const lIdx = isCoreLorenz ? i : (PERM_MORPH[i] % LORENZ_COUNT);
      const lRot = rotate3D(lorenz.x[lIdx] * lAng.scale, lorenz.y[lIdx] * lAng.scale, lorenz.z[lIdx] * lAng.scale, lAng.rx, lAng.ry, lAng.rz);
      const lProj = project3D(lRot.x, lRot.y, lRot.z, cx, cy, 1020, 820);

      let ax = offerPose.x[i];
      let ay = offerPose.y[i];
      const tg = offerPose.tag[i];
      const ef = offerPose.edgeFactor[i];
      const lock = offerPose.swayLock[i];
      const isIris = tg === 1 || tg === 2;
      const isStar = tg === 3;

      let fadeScale = isCoreLorenz ? 1.0 : extraPresence;
      // Blend in Scene 1 gentle air-wave sway smoothly as particles settle so t = 74.35s has zero snap!
      if (swayBlend > 0.005 && tg === 0) {
        const swW = smoothstep(0.18, 0.92, ef) * lock * swayBlend;
        if (swW > 0.002) {
          const wv = t * 1.88 - ay * 2.65 + ax * 1.45;
          ax += Math.sin(wv) * 0.011 * swW;
          ay += Math.cos(wv * 0.85) * 0.008 * swW;
        }
        if (ef > 0.38 && lock > 0.25 && (i % 19 === 0)) {
          const cyc = ((t * (0.26 + SEED_B[i] * 0.24) + SEED_A[i]) % 1.0 + 1.0) % 1.0;
          const drift = cyc * cyc * swayBlend;
          ax -= drift * (0.20 + SEED_C[i] * 0.26);
          ay -= drift * (0.09 + SEED_D[i] * 0.14);
          fadeScale *= lerp(1.0, 1 - smoothstep(0.46, 1.0, cyc), swayBlend);
        }
      }

      const tx = OFFER_RIGHT_X + ax * OFFER_RIGHT_SCALE;
      const ty = OFFER_RIGHT_Y + ay * OFFER_RIGHT_SCALE + breatheY;

      // Exact Scene 1 per-particle staggered condensation (`yNorm * 0.24 + SEED_A * 0.26`)
      const yNorm = clamp((1.0 - offerPose.y[i]) / 1.92, 0, 1);
      const startT = clamp(yNorm * 0.24 + SEED_A[i] * 0.26, 0, 0.50);
      const lp = clamp((gatherU - startT) / Math.max(0.45, 1 - startT), 0, 1);
      const pull = easeInOutCubic(lp);
      const arch = Math.sin(pull * Math.PI);

      // Diagonal Scene 1 cosmic S-ribbon curve (upper-left -> lower-right organic sweep with Gaussian feathering!)
      const sCurveY = Math.sin(pull * Math.PI * 1.35 - 0.35) * 92 * arch + GAUSS_Y[i] * 42 * arch;
      const sCurveX = GAUSS_X[i] * 56 * arch + Math.cos(SEED_B[i] * TAU + t * 1.4) * 28 * arch;
      const sx = lerp(lProj.x, tx, pull) + sCurveX;
      const sy = lerp(lProj.y, ty, pull) + sCurveY;
      if (sx < -28 || sx > w + 28 || sy < -28 || sy > h + 28 || fadeScale < 0.06) continue;

      let tr = offerPose.r[i]; let tgCol = offerPose.g[i]; let tb = offerPose.b[i];
      if (tg === 1) { tr = 255; tgCol = 62; tb = 157; }
      else if (tg === 2) { tr = 255; tgCol = 201; tb = 74; }
      else if (isStar) { tr = 255; tgCol = 232; tb = 162; }

      // Keep irises hidden inside cosmic starlight until silhouette condenses (Scene 1 "finishing touch"!)
      const colorPull = isIris ? smoothstep(0.68, 1.0, pull) : pull;
      let pr = lerp(lorenz.r[lIdx], tr, colorPull);
      let pg = lerp(lorenz.g[lIdx], tgCol, colorPull);
      let pb = lerp(lorenz.b[lIdx], tb, colorPull);
      if (arch > 0.06) {
        const riverMix = arch * 0.36;
        pr = lerp(pr, (i % 7 === 0) ? 255 : 196, riverMix);
        pg = lerp(pg, (i % 7 === 0) ? 232 : 178, riverMix);
        pb = lerp(pb, (i % 7 === 0) ? 168 : 255, riverMix);
      }

      const pw = lerp(lorenz.w[lIdx], offerPose.w[i], pull);
      const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
      const szScale = lerp(lProj.scale * 0.96, grainScale, pull);
      pushScene1Star(sx, sy, pr, pg, pb, pw, isIris && colorPull > 0.5, isStar, tw, fadeScale, szScale, SIZE_JITTER[i], arch > 0.45 && SEED_C[i] > 0.82);

      if (arch > 0.24 && (i % 461 === 0) && riverStarFlares.length < 78) {
        riverStarFlares.push({
          x: sx, y: sy,
          r: (3.8 + SEED_A[i] * 5.8) * arch,
          col: (i % 3 === 0) ? '#FFE494' : (i % 3 === 1) ? '#D8B8FF' : '#96F4FF',
          a: arch * 0.80 * fadeScale,
        });
      }
    }
    flushStarBuckets(ctx, 1.0, 0.84, 0.94);

    // Scene 1 "Finishing Touch": eyes & star peaks gently illuminate once her silhouette settles (`gatherU > 0.72`)!
    const eyeGate = smoothstep(0.72, 1.0, gatherU);
    if (eyeGate > 0.02 && offerPose.leftEye && offerPose.rightEye) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const eyeScale = clamp(OFFER_RIGHT_SCALE / 960, 0.50, 1.35);
      const lx = OFFER_RIGHT_X + offerPose.leftEye.x * OFFER_RIGHT_SCALE;
      const ly = OFFER_RIGHT_Y + offerPose.leftEye.y * OFFER_RIGHT_SCALE + breatheY;
      const rx = OFFER_RIGHT_X + offerPose.rightEye.x * OFFER_RIGHT_SCALE;
      const ry = OFFER_RIGHT_Y + offerPose.rightEye.y * OFFER_RIGHT_SCALE + breatheY;
      stampGlow(ctx, lx, ly, 22 * eyeScale, PALETTE.eyeMagenta, 0.21 * eyeGate, true);
      drawCrispCrossFlare(ctx, lx - 1.5 * eyeScale, ly - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFE8F4', 0.56 * eyeGate);
      stampGlow(ctx, rx, ry, 22 * eyeScale, PALETTE.eyeGold, 0.21 * eyeGate, true);
      drawCrispCrossFlare(ctx, rx - 1.5 * eyeScale, ry - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFF8DC', 0.56 * eyeGate);
      ctx.restore();
    }
  }

  // 4. Twinkling mini ✦ cosmic ribbon stars in flight
  if (riverStarFlares.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < riverStarFlares.length; k++) {
      const f = riverStarFlares[k];
      drawCrispCrossFlare(ctx, f.x, f.y, f.r, f.col, f.a);
    }
    ctx.restore();
  }
}

// ============================================================================
// 11. Act III (`66.65s – 74.05s`) — 4D Tesseract Containment & Twin-Wing Nebula
// ============================================================================
export function renderAct3ExecutionSim(ctx, state) {
  const { w, h, t, beat } = state;

  // 1. Pure #04040A darkroom void + unified Scene 1 drifting deep-space micro-stars
  drawPureVoidBackdrop(ctx, w, h, t, 0.28);

  // 2. Unhurried 1.65s Scene 1 cosmic ribbon gather (`72.70–74.35s`, seamless across 74.05s boundary!)
  if (t >= 72.70) {
    renderAct3ToAct4RibbonGather(ctx, state);
    return;
  }

  const cx = w * 0.5;
  const cy = h * 0.49;
  const pulse = beat?.pulse || 0;
  const lorenz = getLorenzCloud();
  const lAng = getLorenzCalmAngles(t);
  const stormScale = lAng.scale * (1 + pulse * 0.018);

  // 3. True 4D Hypercube (Tesseract) Containment (`67.40–73.20s`, calm majestic emergence, 100% safe-framed!)
  const tessVis = smoothstep(67.40, 68.35, t);
  if (tessVis > 0.008) {
    const tessScale = lerp(0.86, 1.0, easeOutCubic(tessVis));
    drawTesseract4D(ctx, cx, cy, t, beat, 158 * tessScale, tessVis);
  }

  // 4. Ultra-minimal cold 4D telemetry (<= 26% lum, fades cleanly out by 72.8s)
  const teleVis = smoothstep(67.50, 68.25, t) * (1 - smoothstep(72.40, 72.80, t));
  drawAct3TesseractTelemetry(ctx, w, h, t, teleVis);

  // 5. Graceful Unhurried Entry Unfurl (`66.65–67.85s`, 1.20s!) from Scene 2D's horizontal CRT line
  const unfurlU = clamp((t - 66.65) / 1.20, 0, 1);

  beginStarBatch();
  const starFlares = [];

  for (let i = 0; i < LORENZ_COUNT; i++) {
    let lx = lorenz.x[i] * stormScale;
    let ly = lorenz.y[i] * stormScale;
    let lz = lorenz.z[i] * stormScale;
    let fadeScale = 1.0;

    // Gentle Scene 1 evaporating stardust wisps peeling softly off the twin-wing outer crests
    if (unfurlU > 0.85 && lorenz.edge[i] > 0.54 && (i % 23 === 0)) {
      const cyc = ((t * (0.24 + SEED_B[i] * 0.22) + SEED_A[i]) % 1.0 + 1.0) % 1.0;
      const drift = cyc * cyc * smoothstep(0.85, 1.0, unfurlU);
      lx -= drift * (54 + SEED_C[i] * 78);
      ly -= drift * (24 + SEED_D[i] * 48);
      fadeScale *= 1 - smoothstep(0.45, 1.0, cyc);
      if (fadeScale < 0.08) continue;
    }

    const rot = rotate3D(lx, ly, lz, lAng.rx, lAng.ry, lAng.rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 1020, 820);
    if (proj.scale <= 0.1) continue;

    // Per-particle staggered calm unfurl from the horizontal CRT deflection beam (`y = cy`)
    let sx = proj.x;
    let sy = proj.y;
    let pull = 1.0;
    if (unfurlU < 0.999) {
      const stagger = SEED_A[i] * 0.34;
      const lp = clamp((unfurlU - stagger) / 0.66, 0, 1);
      pull = easeInOutCubic(lp);
      const beamX = lerp(w * 0.12, w * 0.88, SEED_B[i]);
      const beamY = cy + (SEED_C[i] - 0.5) * 4.0;
      sx = lerp(beamX, proj.x, pull);
      sy = lerp(beamY, proj.y, pull);
    }

    if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

    const pr = lerp(218, lorenz.r[i], pull);
    const pg = lerp(242, lorenz.g[i], pull);
    const pb = lerp(255, lorenz.b[i], pull);
    const pw = lorenz.w[i];
    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const depthFade = clamp(0.72 + (proj.scale - 0.65) * 0.72, 0.52, 1.18);

    pushScene1Star(
      sx,
      sy,
      pr,
      pg,
      pb,
      pw,
      false,
      pw > 0.84,
      tw,
      fadeScale * depthFade,
      proj.scale * 0.96,
      SIZE_JITTER[i],
      pull < 0.35
    );

    if (pull > 0.45 && (i % 233 === 0) && starFlares.length < 62) {
      starFlares.push({
        x: sx,
        y: sy,
        r: (3.8 + SEED_A[i] * 5.6) * clamp(proj.scale, 0.65, 1.32),
        col: lorenz.wing[i] ? '#98F0FF' : (i % 2 === 0 ? '#FFE290' : '#D8B4FF'),
        a: (0.42 + 0.58 * Math.sin(t * 3.8 + i)) * pull * 0.78,
      });
    }
  }

  flushStarBuckets(ctx, 1.0, 0.84, 0.94);

  // Sparkling mini ✦ flares inside the twin-wing nebula
  if (starFlares.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < starFlares.length; k++) {
      const f = starFlares[k];
      if (f.a > 0.05) drawCrispCrossFlare(ctx, f.x, f.y, f.r, f.col, f.a);
    }
    ctx.restore();
  }

  // Soft dissolving horizontal CRT beam filament (`66.65–67.35s`)
  if (t < 67.35) {
    const lineA = 1 - easeOutCubic(clamp((t - 66.65) / 0.70, 0, 1));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, cy, w, cy);
    g.addColorStop(0, 'rgba(60, 242, 255, 0)');
    g.addColorStop(0.20, rgba('#6AE6FF', 0.45 * lineA));
    g.addColorStop(0.50, rgba('#FFFFFF', 0.85 * lineA));
    g.addColorStop(0.80, rgba('#6AE6FF', 0.45 * lineA));
    g.addColorStop(1, 'rgba(60, 242, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, cy - 2.0 * lineA, w, Math.max(1.0, 4.0 * lineA));
    stampGlow(ctx, cx, cy, 110 * (0.45 + (1 - lineA) * 0.55), '#8EF8FF', 0.32 * lineA, true);
    ctx.restore();
  }
}

// ============================================================================
// 12. Act IV (`74.05s – 88.82s`) — Symmetrical Offering -> Localized Gesture ->
//                                   Colossal `gemini_eyes` -> Vertical Camera Tilt!
// ============================================================================
export function renderAct4StardustOffering(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // Compute downward camera tilt shift early so background deep-space stars glide upward in lockstep!
  let tiltPanShiftY = 0;
  if (t >= 87.25) {
    const tiltP = clamp((t - 87.25) / 1.57, 0, 1);
    const tiltEase = 1.56 * tiltP * tiltP - 0.56 * tiltP * tiltP * tiltP;
    tiltPanShiftY = -2420 * tiltEase;
  }

  // 1. Pure #04040A darkroom void + unified Scene 1 drifting deep-space micro-stars
  const voidDust = t < 87.25 ? 0.28 : lerp(0.28, 0.16, smoothstep(87.25, 88.80, t));
  drawPureVoidBackdrop(ctx, w, h, t, voidDust, 0, tiltPanShiftY * 0.45);

  // 2. Seamless continuation of the 1.65s Scene 1 cosmic ribbon gather (`72.70–74.35s`)!
  if (t < 74.35) {
    renderAct3ToAct4RibbonGather(ctx, state);
    return;
  }

  const offerPose = compilePoseCloud(assets?.act4_offer_cloud);
  const claspPose = compilePoseCloud(assets?.act4_clasp_cloud);
  const eyesCloud = compileGeminiEyesCloud(assets?.gemini_eyes);
  const eggplant = getEggplantCloud();
  const tomato = getTomatoCloud();

  const pulse = beat?.pulse || 0;
  const breatheY = Math.sin(t * 2.15) * 3.2 - pulse * 1.8;

  // ==========================================================================
  // STAGE 4A (`74.35 – 77.68s`) — Symmetrical Left Eggplant + Right Particle Girl
  // ==========================================================================
  if (t < 77.68) {
    const palmAnchor = offerPose?.palmsAnchor || { x: -0.4109, y: -0.6131 };
    const palmScreen = {
      x: OFFER_RIGHT_X + palmAnchor.x * OFFER_RIGHT_SCALE,
      y: OFFER_RIGHT_Y + palmAnchor.y * OFFER_RIGHT_SCALE + breatheY,
    };

    const eggBob = Math.sin((t - 74.05) * 2.1) * 9;
    renderFloatingStardustFruit(ctx, eggplant, eggplant, 0, w, h, t, beat, {
      cx: FRUIT_LEFT_X,
      cy: FRUIT_LEFT_Y + eggBob,
      scale: 0.86,
      rx: 0.06 + Math.sin(t * 0.65) * 0.06,
      ry: Math.sin((t - 74.05) * 0.68) * 0.28,
      rz: 0,
      alpha: 1.0,
      palmScreen,
      filamentHex: '#A672FF',
      sparkHex: '#F4ECFF',
    });

    renderStardustCharacter(ctx, offerPose, w, h, t, beat, {
      anchorX: OFFER_RIGHT_X,
      anchorY: OFFER_RIGHT_Y,
      scale: OFFER_RIGHT_SCALE,
      breatheY,
      eyeGlow: 1.0,
      flareAlpha: 1.0,
      drawOcclusion: true,
      ambientAura: 1.0,
    });
    return;
  }

  // ==========================================================================
  // STAGE 4B (`77.68 – 81.35s`) — Unhurried 0.92s Morph -> Left Tomato + Right Girl
  // ==========================================================================
  if (t < 81.35) {
    const morphU = clamp((t - 77.68) / 0.92, 0, 1);
    const morphEase = easeInOutCubic(morphU);

    // Subtle unhurried gentle breathing lift accent on 77.68s
    const dt = t - 77.68;
    const gentleLift = -Math.sin(clamp(dt / 0.68, 0, 1) * Math.PI) * 7.5 * Math.exp(-dt * 1.4);
    const curBreatheY = breatheY + gentleLift;

    const palmAnchor = offerPose?.palmsAnchor || { x: -0.4109, y: -0.6131 };
    const palmScreen = {
      x: OFFER_RIGHT_X + palmAnchor.x * OFFER_RIGHT_SCALE,
      y: OFFER_RIGHT_Y + palmAnchor.y * OFFER_RIGHT_SCALE + curBreatheY,
    };

    const fruitBob = Math.sin((t - 74.05) * 2.1) * 9;
    const rx = lerp(0.06 + Math.sin(t * 0.65) * 0.06, 0.22 + Math.sin(t * 0.68) * 0.05, morphEase);
    const ry = Math.sin((t - 74.05) * 0.68) * 0.28;

    renderFloatingStardustFruit(ctx, eggplant, tomato, morphU, w, h, t, beat, {
      cx: FRUIT_LEFT_X,
      cy: FRUIT_LEFT_Y + fruitBob,
      scale: lerp(0.86, 0.84, morphEase),
      rx,
      ry,
      rz: 0,
      swirl: 95,
      alpha: 1.0,
      palmScreen,
      filamentHex: morphEase < 0.45 ? '#C478FF' : '#FF728E',
      sparkHex: '#FFE4A8',
    });

    renderStardustCharacter(ctx, offerPose, w, h, t, beat, {
      anchorX: OFFER_RIGHT_X,
      anchorY: OFFER_RIGHT_Y,
      scale: OFFER_RIGHT_SCALE,
      breatheY: curBreatheY,
      eyeGlow: 1.0,
      flareAlpha: 1.0,
      drawOcclusion: true,
      ambientAura: 1.0,
    });
    return;
  }

  // ==========================================================================
  // STAGE 4C-1 (`81.35 – 82.75s`) — Localized Region-Flow Gesture Morph + Tomato Evaporation
  // ==========================================================================
  if (t < 82.75) {
    // 1. Left Tomato gracefully evaporates via Scene 1 wind-drift (`81.35–82.55s`, 1.20s)
    const evapU = clamp((t - 81.35) / 1.20, 0, 1);
    if (evapU < 1.0) {
      const fruitBob = Math.sin((t - 74.05) * 2.1) * 9;
      renderFloatingStardustFruit(ctx, tomato, tomato, 0, w, h, t, beat, {
        cx: FRUIT_LEFT_X,
        cy: FRUIT_LEFT_Y + fruitBob,
        scale: 0.84,
        rx: 0.22 + Math.sin(t * 0.68) * 0.05,
        ry: Math.sin((t - 74.05) * 0.68) * 0.28,
        evaporateU: evapU,
        alpha: 1.0,
        filamentHex: '#FF728E',
      });
    }

    // 2. Right Character: ONLY arms/hands & eyes transition; static body stays 100% razor-steady!
    renderLocalizedOfferToClaspMorph(ctx, offerPose, claspPose, w, h, t, beat, OFFER_RIGHT_X, OFFER_RIGHT_Y, OFFER_RIGHT_SCALE, breatheY);
    return;
  }

  // ==========================================================================
  // STAGE 4C-2 (`82.75 – 87.25s`) & STAGE 4D EXIT (`87.25 – 88.82s`):
  //   - `82.75–84.30s` (1.55s): Praying `act4_clasp_cloud` glides & slightly enlarges to dead-center
  //                             `(1465, 1125, 1020) -> (960, 1165, 1140)`
  //   - `84.00–87.25s` (~3.25s): Extended majestic hold — COLOSSAL pure `assets.gemini_eyes` opens
  //                              behind her solid dark-void occluded praying silhouette!
  //   - `87.25–88.82s` (1.57s): Continuous top-to-bottom vertical camera tilt down her starry skirt,
  //                             fluffy tail & floating boots -> cleanly exiting past top edge into Scene 5A!
  // ==========================================================================
  const glideU = easeInOutCubic(clamp((t - 82.75) / 1.55, 0, 1));
  const curX = lerp(OFFER_RIGHT_X, 960, glideU);
  const curY = lerp(OFFER_RIGHT_Y, 1165, glideU) + tiltPanShiftY;
  const curScale = lerp(OFFER_RIGHT_SCALE, 1140, glideU);

  // 1. Background Layer (strictly BEFORE foreground `#04040A` occlusion mask!):
  //    COLOSSAL Pure `assets.gemini_eyes` (`84.00–87.75s`, emerges across `84.00–85.20s`,
  //    glides upward with 0.85 parallax & dissolves cleanly into upper void BEFORE touching the top header!)
  if (t >= 84.00 && t < 87.80 && eyesCloud) {
    const emergeU = clamp((t - 84.00) / 1.20, 0, 1);
    const tiltExitFade = 1 - smoothstep(87.25, 87.75, t);
    if (tiltExitFade > 0.005) {
      renderColossalGeminiEyes(ctx, eyesCloud, w, h, t, beat, {
        cx: 960,
        cy: 415 + tiltPanShiftY * 0.85,
        scaleXY: 850,
        emergeU,
        alpha: tiltExitFade,
      });
    }
  }

  // 2. Foreground Layer: Centered Closed-Eye Praying `act4_clasp_cloud`
  //    (with solid `#04040A` dark-void occlusion mask cleanly blocking the bridge between the giant eyes!)
  const tiltFadeAura = 1 - smoothstep(88.45, 88.82, t);
  if (curY - 0.96 * curScale < h + 40 && curY + 1.04 * curScale > -60) {
    renderStardustCharacter(ctx, claspPose, w, h, t, beat, {
      anchorX: curX,
      anchorY: curY,
      scale: curScale,
      breatheY: breatheY * (1 - smoothstep(87.25, 87.80, t)),
      eyeGlow: 0,
      blushGlow: 0.88,
      flareAlpha: 1.0,
      drawOcclusion: true,
      occlusionAlpha: 1.0,
      ambientAura: lerp(1.0, 0.75, 1 - tiltFadeAura),
    });
  }

  // 3. Subtle upward-drifting lavender stardust motes trailing behind her ascending boots (`88.25–88.82s`)
  //    to keep the downward camera motion optically palpable right up to the Scene 5A handoff!
  if (t >= 88.25) {
    const trailEnv = smoothstep(88.25, 88.48, t) * (1 - smoothstep(88.72, 88.82, t));
    if (trailEnv > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 34; k++) {
        const mx = 960 + (hash1D(k, 88101) - 0.5) * 440;
        const baseY = 120 + hash1D(k, 88117) * 620;
        const my = baseY + (t - 88.25) * -(340 + hash1D(k, 88129) * 260);
        if (my < 44 || my > h - 40) continue;
        const sz = 1.1 + hash1D(k, 88147) * 1.6;
        const ma = (0.35 + 0.45 * Math.sin(t * 5.0 + k)) * trailEnv;
        ctx.fillStyle = rgba(k % 4 === 0 ? '#FFE29A' : '#C6A6FF', ma);
        ctx.fillRect(mx - sz * 0.5, my - sz * 0.5, sz, sz);
      }
      ctx.restore();
    }
  }
}
