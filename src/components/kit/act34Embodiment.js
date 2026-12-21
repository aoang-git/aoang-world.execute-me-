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
import { renderChorus1CrtContinuity } from './crtNestedSnow.js';

// ============================================================================
// 1. Unified Scene 1 Crystal Stardust Bucket Engine (Zero Per-Frame GC)
// ============================================================================
const MAX_POSE_PTS = 24000;
const MAX_STAR_PTS = 25000;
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
  const S = h / 1080;
  // Smoothly preserve Scene 5 handoff during the final 87.26–88.80s vertical tilt
  const exitFade = 1 - smoothstep(87.26, 88.80, t);
  const glowCx = w * 0.5 + clamp(extraDriftX * 0.18, -w * 0.08, w * 0.08);
  const glowCy = h * 0.48 + clamp(extraDriftY * 0.18, -h * 0.08, h * 0.08);

  // Unified Act I velvety obsidian-indigo radial ambient depth (replaces harsh flat #04040A!)
  const bgGrad = ctx.createRadialGradient(glowCx, glowCy, 0, w * 0.5, h * 0.50, Math.max(w, h) * 0.78);
  bgGrad.addColorStop(0.0, exitFade > 0.02 ? '#0E0A22' : '#05040C');
  bgGrad.addColorStop(0.42, '#070515');
  bgGrad.addColorStop(0.76, '#04030B');
  bgGrad.addColorStop(1.0, '#020206');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Unified Act I restrained darkroom sanctuary volumetric depth lift (royal indigo + subtle antique gold)
  const auraA = (0.064 + 0.022 * Math.sin(t * 0.85)) * exitFade;
  if (auraA > 0.004) {
    stampGlow(ctx, glowCx, glowCy, 500 * S, '#3F287A', auraA, true);
    stampGlow(ctx, glowCx, glowCy + 56 * S, 265 * S, '#C69648', auraA * 0.28, true);
  }

  // Whisper-subtle lower darkroom atmospheric haze grounding the silhouette in Act I's obsidian air
  if (exitFade > 0.01) {
    const hazeY = h * 0.76;
    const hazeGrad = ctx.createLinearGradient(0, hazeY - 90 * S, 0, h);
    hazeGrad.addColorStop(0.0, 'rgba(20, 14, 42, 0)');
    hazeGrad.addColorStop(0.38, rgba('#1B1338', 0.14 * exitFade));
    hazeGrad.addColorStop(1.0, rgba('#020207', 0.42 * exitFade));
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, hazeY - 90 * S, w, h - hazeY + 90 * S);
  }

  if (dustAlpha <= 0.005) return;
  // Continuous global drift so Act III -> Act IV seam (`74.05s`) has ZERO starfield jump!
  const baseDriftX = (-t * 7.5 + extraDriftX) * S;
  const baseDriftY = (-t * 3.8 + extraDriftY) * S;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let c = 0; c < AMB_PALETTE.length; c++) {
    ctx.fillStyle = AMB_PALETTE[c];
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      if (AMB_COL[i] !== c) continue;
      const par = AMB_PARALLAX[i];
      const sx = (((AMB_X[i] * w + baseDriftX * par + Math.sin(t * 0.42 + i) * 3.0 * S) % w) + w) % w;
      const sy = (((AMB_Y[i] * h + baseDriftY * par + Math.cos(t * 0.38 + i) * 2.2 * S) % h) + h) % h;
      const tw = 0.55 + 0.45 * Math.sin(t * AMB_SPD[i] + AMB_PH[i]);
      ctx.globalAlpha = clamp(dustAlpha * tw * 0.92, 0, 0.46);
      const sz = Math.max(0.75 * S, AMB_SZ[i] * S);
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
  }
  ctx.restore();
}

// ============================================================================
// 3. Act III — High-Speed Chaotic Orbit Rings + Rigid Non-Deforming Sealed Cube
//    & `Lorenz Butterfly Studio` (`鎏金墨韵` Restrained-Luminance RK4 Engine)
// ============================================================================
const RIGID_CUBE_VERTS = [];
for (let i = 0; i < 8; i++) {
  RIGID_CUBE_VERTS.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
}
const RIGID_CUBE_EDGES = [
  [0, 1], [1, 3], [3, 2], [2, 0],
  [4, 5], [5, 7], [7, 6], [6, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

/**
 * 4 High-Speed Chaotic Subtle Circular Gyro Rings (`alpha <= 0.14–0.19`, hairline `0.85–1.05px`)
 * Spinning rapidly and chaotically around the Lorenz Butterfly without overpowering it!
 */
function drawChaoticSubtleOrbitRings(ctx, cx, cy, t, beat, scaleMult, alpha) {
  if (alpha <= 0.008) return;
  const dt = Math.max(0, t - 66.65);
  const pulse = beat?.pulse || 0;

  const rings = [
    { rad: 356, rx: dt * 2.15 + pulse * 0.24, ry: dt * 1.38, rz: -dt * 0.88, col: '#6EAEE0', a: 0.175, lw: 0.95 },
    { rad: 402, rx: -dt * 1.78, ry: dt * 2.34 - pulse * 0.22, rz: dt * 1.18, col: '#928CD8', a: 0.155, lw: 0.90 },
    { rad: 446, rx: dt * 2.68, ry: -dt * 1.62, rz: dt * 1.92 + pulse * 0.28, col: '#D4AC5A', a: 0.145, lw: 0.88 },
    { rad: 486, rx: -dt * 1.48 - pulse * 0.18, ry: -dt * 2.18, rz: -dt * 1.56, col: '#6E96CC', a: 0.130, lw: 0.85 },
  ];

  const segs = 72;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    const R = ring.rad * scaleMult;
    ctx.strokeStyle = rgba(ring.col, clamp(ring.a * alpha, 0, 0.22));
    ctx.lineWidth = ring.lw;
    ctx.beginPath();
    let started = false;
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * TAU;
      const rot = rotate3D(Math.cos(ang) * R, Math.sin(ang) * R, 0, ring.rx, ring.ry, ring.rz);
      const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 1140, 1020);
      if (proj.scale <= 0.1) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(proj.x, proj.y);
        started = true;
      } else {
        ctx.lineTo(proj.x, proj.y);
      }
    }
    ctx.stroke();

    // Faint high-speed orbiting bead emphasizing chaotic orbital momentum
    const beadA = dt * (rIdx % 2 === 0 ? 4.4 : -3.9) + rIdx * 1.7;
    const bRot = rotate3D(Math.cos(beadA) * R, Math.sin(beadA) * R, 0, ring.rx, ring.ry, ring.rz);
    const bProj = project3D(bRot.x, bRot.y, bRot.z, cx, cy, 1140, 1020);
    if (bProj.scale > 0.15) {
      ctx.fillStyle = rgba(ring.col, clamp(ring.a * 2.4 * alpha, 0, 0.44));
      ctx.fillRect(bProj.x - 1.3, bProj.y - 1.3, 2.6, 2.6);
    }
  }
  ctx.restore();
}

/**
 * Rigid, NON-DEFORMING Sealed Nested Cube Cage (Outer `±1.0`, Inner `±0.54`, 8 Diagonal Corner Struts)
 * Rotates rigidly in 3D as ONE solid architectural enclosure — ZERO 4D folding/warping!
 * Shrinks IN smoothly from outside screen borders (`scale: 2.95 -> 1.00`, `68.20–71.40s`) to seal the butterfly!
 */
function drawRigidSealedNestedCube(ctx, cx, cy, t, beat, cageScale, alpha, lockPulse = 0) {
  if (alpha <= 0.008) return;
  const dt = Math.max(0, t - 68.20);
  const pulse = beat?.pulse || 0;

  // Calm rigid 3D architectural rotation (solid non-deforming body!)
  const rx = 0.28 + Math.sin(dt * 0.36) * 0.14;
  const ry = 0.54 + dt * 0.24;
  const rz = 0.08 + Math.cos(dt * 0.28) * 0.06;

  const outerHalf = 294 * cageScale;
  const innerHalf = outerHalf * 0.54;

  const projOuter = new Array(8);
  const projInner = new Array(8);
  for (let i = 0; i < 8; i++) {
    const [vx, vy, vz] = RIGID_CUBE_VERTS[i];
    const rOut = rotate3D(vx * outerHalf, vy * outerHalf, vz * outerHalf, rx, ry, rz);
    const pOut = project3D(rOut.x, rOut.y, rOut.z, cx, cy, 1180, 1080);
    projOuter[i] = { x: pOut.x, y: pOut.y, scale: pOut.scale, z: rOut.z };

    const rIn = rotate3D(vx * innerHalf, vy * innerHalf, vz * innerHalf, rx, ry, rz);
    const pIn = project3D(rIn.x, rIn.y, rIn.z, cx, cy, 1180, 1080);
    projInner[i] = { x: pIn.x, y: pIn.y, scale: pIn.scale, z: rIn.z };
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Inner rigid cube (`±0.54`) — subtle deep steel-indigo enclosure around the butterfly core
  for (let k = 0; k < RIGID_CUBE_EDGES.length; k++) {
    const [a, b] = RIGID_CUBE_EDGES[k];
    const va = projInner[a];
    const vb = projInner[b];
    if (va.scale <= 0.08 || vb.scale <= 0.08) continue;
    const zNorm = clamp(1 - ((va.z + vb.z) * 0.5 + outerHalf) / (2 * outerHalf), 0, 1);
    const edgeA = lerp(0.11, 0.22, zNorm) * alpha * (1 + lockPulse * 0.35);
    ctx.strokeStyle = rgba('#7B90C8', clamp(edgeA, 0, 0.32));
    ctx.lineWidth = lerp(0.75, 1.05, zNorm);
    ctx.beginPath();
    ctx.moveTo(va.x, va.y);
    ctx.lineTo(vb.x, vb.y);
    ctx.stroke();
  }

  // 2. 8 Diagonal corner struts connecting Outer <-> Inner rigid cubes
  for (let i = 0; i < 8; i++) {
    const vo = projOuter[i];
    const vi = projInner[i];
    if (vo.scale <= 0.08 || vi.scale <= 0.08) continue;
    const zNorm = clamp(1 - ((vo.z + vi.z) * 0.5 + outerHalf) / (2 * outerHalf), 0, 1);
    const strutA = lerp(0.10, 0.24, zNorm) * alpha * (1 + lockPulse * 0.45);
    ctx.strokeStyle = rgba(lockPulse > 0.15 ? '#D896A6' : '#8CA4D8', clamp(strutA, 0, 0.34));
    ctx.lineWidth = lerp(0.75, 1.10, zNorm);
    ctx.beginPath();
    ctx.moveTo(vo.x, vo.y);
    ctx.lineTo(vi.x, vi.y);
    ctx.stroke();
  }

  // 3. Outer rigid sealed cube (`±1.00`) — crisp architectural steel-cyan/slate boundary
  for (let k = 0; k < RIGID_CUBE_EDGES.length; k++) {
    const [a, b] = RIGID_CUBE_EDGES[k];
    const va = projOuter[a];
    const vb = projOuter[b];
    if (va.scale <= 0.08 || vb.scale <= 0.08) continue;
    const zNorm = clamp(1 - ((va.z + vb.z) * 0.5 + outerHalf) / (2 * outerHalf), 0, 1);
    const edgeA = lerp(0.16, 0.36, zNorm) * alpha * (1 + lockPulse * 0.42 + pulse * 0.08);
    ctx.strokeStyle = rgba('#9AB4E8', clamp(edgeA, 0, 0.44));
    ctx.lineWidth = lerp(0.95, 1.48, zNorm);
    ctx.beginPath();
    ctx.moveTo(va.x, va.y);
    ctx.lineTo(vb.x, vb.y);
    ctx.stroke();
  }

  // 4. Delicate vertex lock dots on all 16 rigid corners (subtle amber-crimson / slate `#D86874` / `#9AB4E8`)
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const vo = projOuter[i];
    if (vo.scale > 0.12) {
      const zNorm = clamp(1 - (vo.z + outerHalf) / (2 * outerHalf), 0, 1);
      const isSealed = t >= 71.36;
      const dotCol = isSealed ? '#D86874' : '#9AB4E8';
      const dotA = lerp(0.22, 0.58, zNorm) * alpha * (1 + lockPulse * 0.65);
      const rDot = lerp(2.0, 3.4, zNorm) * (1 + lockPulse * 0.35);
      stampGlow(ctx, vo.x, vo.y, rDot * 3.2, dotCol, dotA * 0.36, true);
      ctx.fillStyle = rgba(isSealed ? '#F4A2AE' : '#C8DCFF', clamp(dotA, 0, 0.85));
      ctx.beginPath();
      ctx.arc(vo.x, vo.y, rDot * 0.72, 0, TAU);
      ctx.fill();
    }
    const vi = projInner[i];
    if (vi.scale > 0.12) {
      const dotA = 0.24 * alpha * (1 + lockPulse * 0.5);
      ctx.fillStyle = rgba('#9AB4E8', clamp(dotA, 0, 0.55));
      ctx.beginPath();
      ctx.arc(vi.x, vi.y, 1.6, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ============================================================================
// 4. Deterministic Geometry Caches (`Lorenz Butterfly Studio` RK4 Ring, Eggplant 8k, Tomato 8k)
// ============================================================================
const LORENZ_RING_STEPS = 7200;
const LORENZ_WINDOW_LEN = 2200;
const LORENZ_SWARM_COUNT = 2600;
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

/**
 * Exact `lorenzToScene` from `Lorenz Butterfly Studio` (`math.ts`), adapted to Canvas Y-down:
 *   wingSpread = (lx + ly) * 0.70710678
 *   wingDepth  = (ly - lx) * 0.70710678
 *   x = wingSpread * 0.62, y = -(lz - 24) * 0.62, z = wingDepth * 0.62
 */
function lorenzToScenePt(lx, ly, lz) {
  const cos45 = 0.70710678;
  const wingSpread = (lx + ly) * cos45;
  const wingDepth = (ly - lx) * cos45;
  return {
    x: wingSpread * 0.62,
    y: -(lz - 24) * 0.62,
    z: wingDepth * 0.62,
    wingSpread,
  };
}

function getLorenzButterflyData() {
  if (CACHED_LORENZ) return CACHED_LORENZ;
  const sigma = 10;
  const rho = 28;
  const beta = 8 / 3;
  const dt = 0.0055;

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
  for (let warm = 0; warm < 600; warm++) {
    const n = stepRK4(lx, ly, lz, dt);
    lx = n.x; ly = n.y; lz = n.z;
  }

  const x = new Float32Array(LORENZ_RING_STEPS);
  const y = new Float32Array(LORENZ_RING_STEPS);
  const z = new Float32Array(LORENZ_RING_STEPS);
  const wingSpread = new Float32Array(LORENZ_RING_STEPS);
  const r = new Uint8Array(LORENZ_RING_STEPS);
  const g = new Uint8Array(LORENZ_RING_STEPS);
  const b = new Uint8Array(LORENZ_RING_STEPS);

  for (let i = 0; i < LORENZ_RING_STEPS; i++) {
    const n = stepRK4(lx, ly, lz, dt);
    lx = n.x; ly = n.y; lz = n.z;
    const sc = lorenzToScenePt(lx, ly, lz);
    x[i] = sc.x;
    y[i] = sc.y;
    z[i] = sc.z;
    wingSpread[i] = sc.wingSpread;

    // Purple/Violet & Champagne-Gold heterochromia palette (`紫色与金色，呼应异色瞳`):
    // Left wing (`wingSpread < 0`): luminous cosmic purple / violet-magenta `#B05CFF -> #D88CFF`
    // Right wing (`wingSpread >= 0`): warm radiant champagne-gold `#F5B841 -> #FFE28A`
    // Center saddle: restrained lavender-champagne pearl `#F5E6FF / #FFF0D4` (never chalky white!)
    const wingMix = smoothstep(-5.5, 5.5, sc.wingSpread);
    const saddle = Math.exp(-Math.pow(sc.wingSpread / 3.8, 2)) * 0.36;
    const baseR = lerp(176, 245, wingMix);
    const baseG = lerp(92, 184, wingMix);
    const baseB = lerp(255, 65, wingMix);
    r[i] = clamp(Math.round(lerp(baseR, 248, saddle)), 0, 255);
    g[i] = clamp(Math.round(lerp(baseG, 232, saddle)), 0, 255);
    b[i] = clamp(Math.round(lerp(baseB, 238, saddle)), 0, 255);
  }

  // Exact equilibria C- and C+ in scene space (`r = sqrt(beta * (rho - 1)) = 8.4853`, `z = 27`)
  const rEq = Math.sqrt(beta * (rho - 1));
  const cPlus = lorenzToScenePt(rEq, rEq, rho - 1);
  const cMinus = lorenzToScenePt(-rEq, -rEq, rho - 1);

  CACHED_LORENZ = {
    count: LORENZ_RING_STEPS,
    x, y, z, wingSpread, r, g, b,
    cPlus,
    cMinus,
  };
  return CACHED_LORENZ;
}

/**
 * Draw delicate counter-rotating mini dual-ring equilibrium astrolabe + diamond core spark inside C-/C+
 */
function drawEquilibriumAstrolabe(ctx, eqPt, pxPerUnit, rx, ry, rz, cx, cy, t, colHex, coreHex, signDir, alpha) {
  if (alpha <= 0.01) return;
  const ex = eqPt.x * pxPerUnit;
  const ey = eqPt.y * pxPerUnit;
  const ez = eqPt.z * pxPerUnit;
  const cRot = rotate3D(ex, ey, ez, rx, ry, rz);
  const cProj = project3D(cRot.x, cRot.y, cRot.z, cx, cy, 1140, 1020);
  if (cProj.scale <= 0.15) return;

  const ringR1 = 2.35 * pxPerUnit;
  const ringR2 = 1.55 * pxPerUnit;
  const segs = 40;
  const spinA = t * 1.15 * signDir;
  const spinB = -t * 1.55 * signDir + 0.7;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const drawGimbal = (rad, lrx, lry, lrz, lw, a) => {
    ctx.strokeStyle = rgba(colHex, a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * TAU;
      const lp = rotate3D(Math.cos(ang) * rad, Math.sin(ang) * rad, 0, lrx, lry, lrz);
      const wp = rotate3D(ex + lp.x, ey + lp.y, ez + lp.z, rx, ry, rz);
      const p = project3D(wp.x, wp.y, wp.z, cx, cy, 1140, 1020);
      if (s === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  };

  drawGimbal(ringR1, 0.45 + spinA * 0.4, spinA, 0.22, 1.05, 0.34 * alpha);
  drawGimbal(ringR2, Math.PI * 0.48 + spinB * 0.35, -spinB * 0.7, spinB, 0.85, 0.28 * alpha);

  // Restrained diamond core spark `✦`
  stampGlow(ctx, cProj.x, cProj.y, 18 * cProj.scale, colHex, 0.22 * alpha, true);
  drawCrispCrossFlare(ctx, cProj.x, cProj.y, 9.5 * cProj.scale, coreHex, 0.72 * alpha);
  ctx.restore();
}

/**
 * Render `Lorenz Butterfly Studio` (Purple/Violet & Champagne-Gold Heterochromia Edition):
 *   1) Multi-pass smooth luminous silk trajectory ribbon (`2,200`-pt slow serene sliding RK4 window) + comet star head
 *   2) `2,600` fluid crystal stardust advection swarm (Scene 1 dot sizing + two-pass bucket renderer)
 *   3) Twin counter-rotating equilibrium core astrolabes (`C-` purple-magenta left, `C+` champagne-gold right)
 */
function renderLorenzButterflyStudio(ctx, lorenz, cx, cy, t, beat, rx, ry, rz, pxPerUnit, alpha, includeSwarm = true) {
  if (!lorenz || alpha <= 0.008) return;
  const dt = Math.max(0, t - 66.65);
  const pulse = beat?.pulse || 0;
  const N = lorenz.count;
  // Serene, unhurried silk flow speed (`155` steps/sec) — strictly non-wrapping balanced dual-wing slice [2860 .. N-1]
  // (`<= 4.6%` wing imbalance across the entire Act III, and NEVER crosses the non-closed RK4 seam 7199 -> 0!)
  const headIdx = clamp(2860 + Math.floor(dt * 155), LORENZ_WINDOW_LEN, N - 1);

  // 1. Twin Equilibrium Core Astrolabes (`C-` luminous purple-magenta left, `C+` warm gold right)
  drawEquilibriumAstrolabe(ctx, lorenz.cMinus, pxPerUnit, rx, ry, rz, cx, cy, t, '#C86EFF', '#FF66B8', -1, alpha);
  drawEquilibriumAstrolabe(ctx, lorenz.cPlus, pxPerUnit, rx, ry, rz, cx, cy, t, '#F5B841', '#FFE28A', 1, alpha);

  // 2. Luminous Silk Trajectory Ribbon (`光带丝绸` — restrained ~32% toned-down luminance so NEVER chalky white!)
  const sampleStride = 2;
  const sampleCount = Math.floor(LORENZ_WINDOW_LEN / sampleStride); // 1,100 smooth ribbon vertices
  const ribX = new Float32Array(sampleCount);
  const ribY = new Float32Array(sampleCount);
  const ribS = new Float32Array(sampleCount);
  const ribR = new Uint8Array(sampleCount);
  const ribG = new Uint8Array(sampleCount);
  const ribB = new Uint8Array(sampleCount);

  for (let k = 0; k < sampleCount; k++) {
    const offset = (sampleCount - 1 - k) * sampleStride;
    const idx = ((headIdx - offset) % N + N) % N;
    const rot = rotate3D(lorenz.x[idx] * pxPerUnit, lorenz.y[idx] * pxPerUnit, lorenz.z[idx] * pxPerUnit, rx, ry, rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 1140, 1020);
    ribX[k] = proj.x;
    ribY[k] = proj.y;
    ribS[k] = proj.scale;
    ribR[k] = lorenz.r[idx];
    ribG[k] = lorenz.g[idx];
    ribB[k] = lorenz.b[idx];
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Render in 55 smooth color/fade chunks (20 segments per chunk, 1-vertex overlap -> zero seams!)
  const chunkSize = 20;
  for (let c0 = 0; c0 < sampleCount - 1; c0 += chunkSize) {
    const c1 = Math.min(sampleCount - 1, c0 + chunkSize);
    const mid = (c0 + c1) >> 1;
    const uTail = mid / Math.max(1, sampleCount - 1); // 0 = tail, 1 = head
    const tailFade = smoothstep(0.0, 0.28, uTail) * lerp(0.32, 1.0, uTail);
    if (tailFade < 0.02) continue;

    const rr = ribR[mid];
    const gg = ribG[mid];
    const bb = ribB[mid];
    const midOffset = (sampleCount - 1 - mid) * sampleStride;
    const midIdx = ((headIdx - midOffset) % N + N) % N;
    const mx = lorenz.x[midIdx];
    const my = lorenz.y[midIdx];
    const dEq = Math.min(
      Math.hypot(mx - lorenz.cMinus.x, my - lorenz.cMinus.y),
      Math.hypot(mx - lorenz.cPlus.x, my - lorenz.cPlus.y)
    );
    // Prevent additive hot-spot blowout when trajectory spirals tightly around C- or C+!
    const innerCoilRestraint = lerp(0.38, 1.0, smoothstep(1.0, 4.2, dEq));
    const depthMod = clamp(0.75 + (ribS[mid] - 0.85) * 0.45, 0.58, 1.12);
    const effA = tailFade * depthMod * innerCoilRestraint * alpha;

    // Trace chunk polyline once (with defensive discontinuity guard), stroke 3 restrained silk passes
    ctx.beginPath();
    ctx.moveTo(ribX[c0], ribY[c0]);
    for (let k = c0 + 1; k <= c1; k++) {
      const dxSeg = ribX[k] - ribX[k - 1];
      const dySeg = ribY[k] - ribY[k - 1];
      if (dxSeg * dxSeg + dySeg * dySeg > 5600) {
        ctx.moveTo(ribX[k], ribY[k]);
      } else {
        ctx.lineTo(ribX[k], ribY[k]);
      }
    }

    // Pass 1: outer soft silk aura (restrained 0.12 peak!)
    ctx.strokeStyle = `rgba(${rr}, ${gg}, ${bb}, ${clamp(effA * 0.12, 0, 0.14).toFixed(3)})`;
    ctx.lineWidth = 4.2;
    ctx.stroke();

    // Pass 2: mid silky strand (0.30 peak)
    ctx.strokeStyle = `rgba(${rr}, ${gg}, ${bb}, ${clamp(effA * 0.30, 0, 0.34).toFixed(3)})`;
    ctx.lineWidth = 1.65;
    ctx.stroke();

    // Pass 3: fine luminous lavender-champagne pearl core (0.38 peak, never chalky white!)
    const coreR = Math.round(lerp(rr, 250, 0.34));
    const coreG = Math.round(lerp(gg, 232, 0.34));
    const coreB = Math.round(lerp(bb, 245, 0.32));
    ctx.strokeStyle = `rgba(${coreR}, ${coreG}, ${coreB}, ${clamp(effA * 0.38, 0, 0.42).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  // Refined leading comet star-head gliding smoothly along the silk ribbon
  const hx = ribX[sampleCount - 1];
  const hy = ribY[sampleCount - 1];
  const isRightHead = lorenz.wingSpread[headIdx] >= 0;
  const hCol = isRightHead ? '#F5B841' : '#C86EFF';
  const hCore = isRightHead ? '#FFF0D4' : '#F5E6FF';
  stampGlow(ctx, hx, hy, 22 + pulse * 6, hCol, 0.30 * alpha, true);
  drawCrispCrossFlare(ctx, hx, hy, 11.5 + pulse * 3.5, hCore, 0.80 * alpha);
  ctx.restore();

  if (!includeSwarm) return;

  // 3. Fluid Stardust Advection Swarm (`流体星尘`, `2,600` crystal particles advecting serenely along RK4 trajectory!)
  beginStarBatch();
  for (let i = 0; i < LORENZ_SWARM_COUNT; i++) {
    const advIdx = ((Math.floor(SEED_A[i] * N + dt * (110 + SEED_B[i] * 70)) % N) + N) % N;
    // Gentle deterministic radial scatter around the silk ribbon
    const ang = SEED_C[i] * TAU + dt * (0.38 + SEED_D[i] * 0.45);
    const scRad = (0.35 + Math.pow(SEED_B[i], 1.4) * 1.45) * 13.5;
    const lx = lorenz.x[advIdx] * pxPerUnit + Math.cos(ang) * scRad;
    const ly = lorenz.y[advIdx] * pxPerUnit + Math.sin(ang) * scRad * 0.85;
    const lz = lorenz.z[advIdx] * pxPerUnit + Math.sin(ang * 1.3) * scRad * 0.7;

    const rot = rotate3D(lx, ly, lz, rx, ry, rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 1140, 1020);
    if (proj.scale <= 0.15) continue;

    // Purple/violet-magenta (`#B05CFF / #D88CFF / #FF4EA8`) on left wing, champagne-gold (`#F5B841 / #FFE28A`) on right wing!
    const isRight = lorenz.wingSpread[advIdx] >= 0;
    const sparkle = SEED_D[i] > 0.72;
    const magentaHint = !isRight && SEED_C[i] > 0.78;
    const pr = isRight ? (sparkle ? 255 : 245) : (magentaHint ? 255 : sparkle ? 216 : 176);
    const pg = isRight ? (sparkle ? 226 : 184) : (magentaHint ? 78 : sparkle ? 140 : 92);
    const pb = isRight ? (sparkle ? 138 : 65) : (magentaHint ? 168 : 255);
    const pw = sparkle ? 0.80 : 0.52 + SEED_C[i] * 0.24;
    const tw = 0.78 + 0.22 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const depthFade = clamp(0.68 + (proj.scale - 0.80) * 0.55, 0.48, 1.05);

    pushScene1Star(proj.x, proj.y, pr, pg, pb, pw, false, sparkle, tw, depthFade * 0.84, proj.scale * 0.90, SIZE_JITTER[i], false);
  }
  flushStarBuckets(ctx, alpha * 0.90, 0.78, 0.86);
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
  const count = Math.min(MAX_POSE_PTS, pts.length);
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
    tag[i] = tg;

    if (tg === 0) {
      // Unified Act I obsidian-amethyst velvet floor so dark interior mass fuses with the #0E0A22 indigo backdrop
      // instead of stamping a pitch-black cutout silhouette!
      const pr0 = p[3];
      const pg0 = p[4];
      const pb0 = p[5];
      const origLum = (0.2126 * pr0 + 0.7152 * pg0 + 0.0722 * pb0) / 255;
      const darkMask = 1 - smoothstep(0.14, 0.48, Math.max(pw, origLum * 1.45));
      if (darkMask > 0.005) {
        const ct = clamp(pw / 0.44, 0, 1);
        const velBoost = 0.78 + origLum * 0.45;
        const velR = lerp(15, 42, ct) * velBoost;
        const velG = lerp(10, 24, ct) * velBoost;
        const velB = lerp(32, 82, ct) * velBoost;
        const blend = darkMask * 0.92;
        r[i] = Math.round(clamp(Math.max(pr0, lerp(pr0, velR, blend)), 0, 255));
        g[i] = Math.round(clamp(Math.max(pg0, lerp(pg0, velG, blend)), 0, 255));
        b[i] = Math.round(clamp(Math.max(pb0, lerp(pb0, velB, blend)), 0, 255));
      } else {
        r[i] = pr0;
        g[i] = pg0;
        b[i] = pb0;
      }
    } else {
      r[i] = p[3];
      g[i] = p[4];
      b[i] = p[5];
    }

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

  const N = Math.min(offerPose.count, claspPose.count, MAX_POSE_PTS);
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
function drawCloudOcclusionMask(ctx, pose, anchorX, anchorY, scale, breatheY, alpha = 1.0, w = 1920, h = 1080) {
  if (!pose || !pose.occlusionRows || alpha <= 0.01) return;
  const rowH = Math.max(1.5, pose.occlusionRowStep * scale * 1.30);
  ctx.save();
  // Canvas-space obsidian-indigo gradient matching drawPureVoidBackdrop so occlusion blocks giant eyes/stars
  // behind her WITHOUT creating a pitch-black cutout against the #0E0A22 darkroom space!
  const occGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 0, w * 0.5, h * 0.50, Math.max(w, h) * 0.78);
  occGrad.addColorStop(0.0, '#0D0920');
  occGrad.addColorStop(0.42, '#070515');
  occGrad.addColorStop(0.76, '#04030B');
  occGrad.addColorStop(1.0, '#020206');
  ctx.fillStyle = occGrad;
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

  // 1. Backdrop-matched Obsidian-Indigo Occlusion Mask (cleanly blocks giant eyes/stars without black cutout!)
  if (drawOcclusion && occlusionAlpha > 0.01) {
    drawCloudOcclusionMask(ctx, pose, anchorX, anchorY, scale, breatheY, occlusionAlpha * alpha, w, h);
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
 * Localized Region-Flow Gesture Morph (`81.20–82.95s`, `act4_offer_cloud` -> `act4_clasp_cloud`)
 *   - Static body (~85% of particles): stays rock-steady with Scene 1 air-wave sway & evaporating wisps!
 *   - Eyes zone (`81.20–82.30s`): open heterochromatic irises gently dim & reveal closed rosy-blush lashes!
 *   - Gesture/Arms zone (`81.20–82.85s`, 1.65s): ONLY extended arm/palm particles glide gracefully along
 *     a curved inward arc to clasped hands at chest, leaving subtle trailing stardust wisps!
 */
function renderLocalizedOfferToClaspMorph(ctx, offerPose, claspPose, w, h, t, beat, anchorX, anchorY, scale, breatheY) {
  if (!offerPose || !claspPose) return;
  const pairMap = buildLocalizedOfferToClaspMap(offerPose, claspPose);
  if (!pairMap) return;

  const armU = clamp((t - 81.20) / 1.65, 0, 1);
  // Exact Measured Pixel-Locked Eyelid Closure (`81.20–82.30s`, 1.10s) with seamless crossfade onto `act4_clasp_cloud`'s real closed-eyelash arcs!
  const closeP = easeInOutCubic(clamp((t - 81.20) / 1.10, 0, 1));
  const irisFadeOut = 1 - smoothstep(0.82, 1.0, closeP);
  const claspLashIn = smoothstep(0.78, 1.0, closeP);
  const bodyU = easeInOutCubic(clamp((t - 81.20) / 1.55, 0, 1));
  const pulse = beat?.pulse || 0;
  const grainScale = clamp(scale / 875, 0.84, 1.32);

  // Soft backdrop-matched obsidian-indigo occlusion crossfade
  drawCloudOcclusionMask(ctx, offerPose, anchorX, anchorY, scale, breatheY, (1 - bodyU) * 0.62, w, h);
  drawCloudOcclusionMask(ctx, claspPose, anchorX, anchorY, scale, breatheY, bodyU * 0.62, w, h);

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

    if (z === 1) {
      // EXACT Measured Pixel-Locked Eyelid Closure Compression:
      // Compresses open magenta/gold irises directly onto the measured `act4_clasp_cloud` closed eyelash arcs,
      // then crossfades seamlessly (`0.78 -> 1.0`) into the actual clasp closed-eyelash particles with ZERO jump!
      const isLeft = offerPose.tag[i] === 1;
      const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);

      if (irisFadeOut > 0.04) {
        let curX;
        let curY;
        let pr;
        let pg;
        let pb;
        if (isLeft) {
          const uL = clamp((ax - (-0.0822)) / 0.025, -1, 1);
          const targetLX = -0.0820 + uL * 0.0185;
          const targetLY = -0.6805 - 0.0075 * (uL * uL) - 0.0040 * uL;
          curX = lerp(ax, targetLX, closeP);
          curY = lerp(ay, targetLY + (ay - (-0.6864)) * 0.035, closeP);
          pr = lerp(255, 182, closeP);
          pg = lerp(62, 125, closeP);
          pb = lerp(157, 166, closeP);
        } else {
          const uR = clamp((ax - (-0.0160)) / 0.0205, -1, 1);
          const targetRX = -0.0065 + uR * 0.0150;
          const targetRY = -0.7142 - 0.0055 * uR - 0.0025 * (uR * uR);
          curX = lerp(ax, targetRX, closeP);
          curY = lerp(ay, targetRY + (ay - (-0.7175)) * 0.035, closeP);
          pr = lerp(255, 212, closeP);
          pg = lerp(201, 156, closeP);
          pb = lerp(74, 203, closeP);
        }
        const sx = anchorX + curX * scale;
        const sy = anchorY + curY * scale + breatheY;
        if (sx >= -28 && sx <= w + 28 && sy >= -28 && sy <= h + 28) {
          const compFade = lerp(1.0, 0.52, closeP * closeP) * irisFadeOut;
          const pwIris = lerp(0.86, 0.52, closeP);
          pushScene1Star(sx, sy, pr, pg, pb, pwIris, closeP < 0.70, false, tw, compFade, grainScale, SIZE_JITTER[i], false);
        }
      }

      if (claspLashIn > 0.04) {
        const sxB = anchorX + bx * scale;
        const syB = anchorY + by * scale + breatheY;
        if (sxB >= -28 && sxB <= w + 28 && syB >= -28 && syB <= h + 28) {
          const pwB = claspPose.w[j];
          const rimB = lerp(1.0, 1.15, smoothstep(0.28, 0.72, pwB));
          pushScene1Star(sxB, syB, claspPose.r[j], claspPose.g[j], claspPose.b[j], pwB, false, claspPose.tag[j] === 3, tw, claspLashIn * rimB, grainScale, SIZE_JITTER[i], false);
        }
      }
      continue;
    }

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
      const ctrlX = (ax + bx) * 0.5 + 0.045 + (SEED_B[i] - 0.5) * 0.04;
      const ctrlY = (ay + by) * 0.5 + 0.075 + (SEED_C[i] - 0.5) * 0.045;
      const omt = 1 - u;
      curX = omt * omt * ax + 2 * omt * u * ctrlX + u * u * bx;
      curY = omt * omt * ay + 2 * omt * u * ctrlY + u * u * by;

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

    let pr = lerp(offerPose.r[i], claspPose.r[j], u);
    let pg = lerp(offerPose.g[i], claspPose.g[j], u);
    let pb = lerp(offerPose.b[i], claspPose.b[j], u);

    if (z === 2) {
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
    const isStar = offerPose.tag[i] === 3 || claspPose.tag[j] === 3;
    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const rimPresence = isStar ? 1.0 : lerp(1.0, 1.15, smoothstep(0.28, 0.72, pw));
    pushScene1Star(sx, sy, pr, pg, pb, pw, false, isStar, tw, fadeScale * rimPresence, grainScale, SIZE_JITTER[i], extraBright || (isEmber && fadeScale > 0.45));
  }

  flushStarBuckets(ctx, 1.0, 0.84, 0.94);

  // Subtle dark `#04040A` upper-eyelid curtain mask tracking the EXACT measured closure arcs
  // strictly ABOVE the closing eyelash line, fading cleanly away before final lock so it NEVER occludes the lash!
  if (closeP > 0.04 && irisFadeOut > 0.04) {
    const lidVis = smoothstep(0.04, 0.22, closeP) * irisFadeOut;
    ctx.save();
    ctx.fillStyle = '#04040A';
    ctx.globalAlpha = clamp(0.84 * lidVis, 0, 0.86);
    const lidSpecs = [
      { cx: lerp(-0.0822, -0.0820, closeP), halfW: 0.026, topY: -0.7165, targetBotY: -0.6880 },
      { cx: lerp(-0.0160, -0.0065, closeP), halfW: 0.021, topY: -0.7370, targetBotY: -0.7215 },
    ];
    for (let k = 0; k < lidSpecs.length; k++) {
      const e = lidSpecs[k];
      const cxE = anchorX + e.cx * scale;
      const topY = anchorY + e.topY * scale + breatheY;
      const curBotY = anchorY + lerp(e.topY, e.targetBotY, closeP) * scale + breatheY;
      const hCurtain = Math.max(0, curBotY - topY);
      if (hCurtain > 1) {
        const rxE = e.halfW * scale;
        ctx.beginPath();
        ctx.ellipse(cxE, topY + hCurtain * 0.46, rxE, hCurtain * 0.54, -0.26, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Smooth eye glow tracking exact measured centers & squeezing down with the closing lid -> rosy blush fade-in
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eyeScale = clamp(scale / 960, 0.50, 1.35);

  const openEyeA = (1 - closeP) * (1 - closeP * 0.45);
  if (openEyeA > 0.02) {
    const lx = anchorX + lerp(-0.0822, -0.0820, closeP) * scale;
    const ly = anchorY + lerp(-0.6864, -0.6805, closeP) * scale + breatheY;
    const rx = anchorX + lerp(-0.0160, -0.0065, closeP) * scale;
    const ry = anchorY + lerp(-0.7175, -0.7142, closeP) * scale + breatheY;
    stampGlow(ctx, lx, ly, 22 * eyeScale, PALETTE.eyeMagenta, 0.21 * openEyeA, true);
    drawCrispCrossFlare(ctx, lx - 1.5 * eyeScale, ly - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFE8F4', 0.52 * openEyeA);
    stampGlow(ctx, rx, ry, 22 * eyeScale, PALETTE.eyeGold, 0.21 * openEyeA, true);
    drawCrispCrossFlare(ctx, rx - 1.5 * eyeScale, ry - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFF8DC', 0.52 * openEyeA);
  }

  const blushA = smoothstep(0.35, 1.0, closeP);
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
    cx = 520,
    cy = 445,
    scale = 0.86,
    rx = 0.08,
    ry = 0,
    rz = 0,
    swirl = 95,
    conjureU = 1.0,
    wispLeadU = 1.0,
    evaporateU = 0.0,
    alpha = 1.0,
    palmScreen = null,
    filamentHex = '#B07EFF',
    sparkHex = '#F4ECFF',
  } = opts;

  if (alpha <= 0.005 || !cloudA) return;
  const targetB = cloudB || cloudA;
  const uRaw = clamp(morphU, 0, 1);
  const conj = clamp(conjureU, 0, 1);
  const lead = clamp(wispLeadU, 0, 1);
  const pulse = beat?.pulse || 0;
  const evap = clamp(evaporateU, 0, 1);

  // Delicate drifting stream of stardust sparks floating gracefully across from her right cupped fingertips -> left fruit!
  // During sequential entry (`74.35–75.00s`), `wispLeadU` sweeps wisps progressively out from her palms to the left void!
  if (palmScreen && evap < 0.45 && lead > 0.01) {
    const streamVis = (1 - smoothstep(0.0, 0.45, evap)) * alpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (conj > 0.05) {
      stampGlow(ctx, cx, cy + 6, 155 * scale, filamentHex, 0.11 * streamVis * smoothstep(0.05, 0.75, conj), true);
    }
    const wispCount = lead < 0.99 ? 76 : 54;
    for (let k = 0; k < wispCount; k++) {
      let pe;
      let fa;
      if (lead < 0.99) {
        // Sequential launch wavefront sweeping right -> left from her cupped fingertips (`74.35–75.00s`)
        const kDelay = hash1D(k, 58103) * 0.48;
        const localP = clamp((lead - kDelay) / 0.52, 0, 1);
        if (localP <= 0.01) continue;
        pe = easeInOutCubic(localP);
        fa = Math.sin(clamp(localP * 1.1, 0, 1) * Math.PI * 0.85) * 0.90 * streamVis;
      } else {
        const cyc = ((t * (0.28 + (k % 7) * 0.045) + hash1D(k, 58103)) % 1 + 1) % 1;
        pe = easeInOutCubic(cyc);
        fa = Math.sin(cyc * Math.PI) * 0.78 * streamVis;
      }
      const startX = palmScreen.x + (hash1D(k, 58111) - 0.5) * 44;
      const startY = palmScreen.y + (hash1D(k, 58147) - 0.5) * 28;
      const endX = cx + 55 + (hash1D(k, 58129) - 0.5) * 145;
      const endY = cy + (hash1D(k, 58163) - 0.5) * 155;
      const arcLift = -Math.sin(pe * Math.PI) * (42 + (k % 5) * 16);
      const fx = lerp(startX, endX, pe);
      const fy = lerp(startY, endY, pe) + arcLift + Math.sin(pe * TAU + k) * 9;
      const sz = (lead < 0.99 ? 1.85 : 1.05) + hash1D(k, 58153) * (lead < 0.99 ? 1.85 : 1.65);
      const wispCol = k % 5 === 0 ? '#5EFFAD' : k % 3 === 0 ? '#D8BCFF' : filamentHex;
      if (lead < 0.99 && k % 4 === 0) {
        stampGlow(ctx, fx, fy, sz * 4.5, wispCol, fa * 0.42, true);
      }
      ctx.fillStyle = rgba(wispCol, fa);
      ctx.fillRect(fx - sz * 0.5, fy - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  if (conj <= 0.005) return;

  beginStarBatch();
  const N = Math.min(cloudA.count, targetB.count, FRUIT_COUNT);
  const effScale = scale * (1 + pulse * 0.022);

  for (let i = 0; i < N; i++) {
    const j = PERM_MORPH[i] % N;
    const efStart = cloudA.edge[i];

    // 3-Stage Wind-Peel Nebula Swirl & Asymmetric Damped Condensation for Eggplant -> Tomato morph (`1.85s`)
    let u = uRaw;
    let rawP = uRaw;
    if (uRaw > 0.001 && uRaw < 0.999) {
      const delay = SEED_A[i] * 0.32 + (1 - efStart) * 0.10;
      rawP = clamp((uRaw - delay) / Math.max(0.45, 1.0 - delay), 0, 1);
      u = 1 - Math.pow(1 - rawP, 2.35);
    }
    const arch = Math.sin(rawP * Math.PI);

    let lx = lerp(cloudA.x[i], targetB.x[j], u);
    let ly = lerp(cloudA.y[i], targetB.y[j], u);
    let lz = lerp(cloudA.z[i], targetB.z[j], u);
    const ef = lerp(efStart, targetB.edge[j], u);
    let fadeScale = 1.0;

    // Expanded 3D nebula swirl mid-morph
    if (arch > 0.004) {
      const ang = SEED_B[i] * TAU + rawP * 4.2;
      const rad = swirl * arch * (0.36 + SEED_C[i] * 0.84);
      lx += Math.cos(ang) * rad;
      ly += Math.sin(ang) * rad * 0.82 - arch * 30 * SEED_D[i];
      lz += Math.sin(ang * 1.25) * rad * 0.72;
    }

    // Scene 1 gentle evaporating stardust wisps peeling softly off the fruit's outer edges
    if (conj >= 0.99 && evap <= 0.002 && ef > 0.48 && (i % 19 === 0)) {
      const cyc = ((t * (0.26 + SEED_B[i] * 0.22) + SEED_A[i]) % 1.0 + 1.0) % 1.0;
      const drift = cyc * cyc;
      lx -= drift * (48 + SEED_C[i] * 74);
      ly -= drift * (28 + SEED_D[i] * 48);
      fadeScale *= 1 - smoothstep(0.45, 1.0, cyc);
      if (fadeScale < 0.08) continue;
    }

    // Fallback local wind-drift evaporation when no `palmScreen` anchor is provided
    if (evap > 0.002 && !palmScreen) {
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
    if (proj.scale <= 0.1) continue;

    let sx = proj.x;
    let sy = proj.y;
    let conjGlow = 0;

    // Stage 4C-1 (`81.15–82.80s`, 1.65s): Tomato evaporates along a graceful upward-right arc toward her cupped palms,
    // dissolving softly mid-flight with Gaussian spread so particles never pile into a bright box!
    if (evap > 0.002 && palmScreen) {
      const startT = clamp((1 - ef) * 0.24 + SEED_A[i] * 0.28, 0, 0.52);
      const epRaw = clamp((evap - startT) / Math.max(0.44, 1 - startT), 0, 1);
      if (epRaw > 0.001) {
        const ep = easeInOutCubic(epRaw);
        const omt = 1 - ep;
        const arc = Math.sin(ep * Math.PI);
        // Gaussian radial scatter + gentle upward ember drift (zero rectangular boundary!)
        const destX = palmScreen.x + GAUSS_X[i] * 84;
        const destY = palmScreen.y + GAUSS_Y[i] * 64 - ep * ep * 38;
        const ctrlX = (proj.x + destX) * 0.5 + GAUSS_X[i] * 92;
        const ctrlY = Math.min(proj.y, destY) - (90 + SEED_C[i] * 130);
        const swirlAng = SEED_D[i] * TAU + ep * 3.8;
        sx = omt * omt * proj.x + 2 * omt * ep * ctrlX + ep * ep * destX + Math.cos(swirlAng) * 42 * arc;
        sy = omt * omt * proj.y + 2 * omt * ep * ctrlY + ep * ep * destY + Math.sin(swirlAng) * 32 * arc;
        // Majority of particles evaporate smoothly mid-flight; only a sparse wispy tail reaches her palms
        const isTailWisp = (i % 6) === 0;
        const fadeEnd = isTailWisp ? 0.90 : 0.62;
        const fadeAtten = 1 - smoothstep(0.14, fadeEnd, epRaw);
        fadeScale *= fadeAtten * fadeAtten * (isTailWisp ? 0.72 : 0.88);
        if (fadeScale < 0.05) continue;
      }
    }

    // Sequential Stage 4A conjuration (`74.80–76.35s`, 1.55s): Wider feathered spiral vortex + buoyant damped settle!
    if (conj < 0.999) {
      const cStart = clamp(SEED_A[i] * 0.42 + (1 - ef) * 0.16, 0, 0.58);
      const cp = clamp((conj - cStart) / Math.max(0.42, 1 - cStart), 0, 1);
      if (cp <= 0.01) continue;
      const pull = 1 - Math.pow(1 - cp, 2.35);
      const rem = 1 - pull;
      conjGlow = Math.sin(cp * Math.PI);
      const buoyantLift = conjGlow * (1 - cp * 0.32) * 52;
      const srcX = palmScreen ? lerp(palmScreen.x - 135, cx + 210, SEED_B[i]) : cx + 240;
      const srcY = palmScreen ? lerp(palmScreen.y - 36, cy - 18, SEED_C[i]) : cy;
      const swirlAng = SEED_D[i] * TAU + rem * 4.4;
      sx = lerp(srcX, proj.x, pull) + Math.cos(swirlAng) * 96 * rem;
      sy = lerp(srcY, proj.y, pull) + Math.sin(swirlAng) * 72 * rem - buoyantLift * (0.45 + SEED_B[i] * 0.65);
      fadeScale *= smoothstep(0.0, 0.28, cp);
      if (fadeScale < 0.06) continue;
    }

    if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

    let pr = lerp(cloudA.r[i], targetB.r[j], u);
    let pg = lerp(cloudA.g[i], targetB.g[j], u);
    let pb = lerp(cloudA.b[i], targetB.b[j], u);

    if (conjGlow > 0.08) {
      pr = lerp(pr, 206, conjGlow * 0.34);
      pg = lerp(pg, 178, conjGlow * 0.34);
      pb = lerp(pb, 255, conjGlow * 0.34);
    }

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
      sx,
      sy,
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
      isRimGreen || conjGlow > 0.48
    );
  }

  flushStarBuckets(ctx, alpha, 0.84, 0.94);

  // Specular 4-point star glint on settled fruit cheek
  const sparkAnchor = uRaw < 0.5 ? cloudA.spark : targetB.spark;
  const globalArch = Math.sin(uRaw * Math.PI);
  if (sparkAnchor && conj > 0.72 && evap < 0.12 && globalArch < 0.25) {
    const sRot = rotate3D(sparkAnchor.x * effScale, sparkAnchor.y * effScale, sparkAnchor.z * effScale, rx, ry, rz);
    const sProj = project3D(sRot.x, sRot.y, sRot.z, cx, cy, 980, 780);
    if (sProj.scale > 0.2) {
      const sA = smoothstep(0.72, 1.0, conj) * (1 - globalArch * 4) * (1 - evap * 8) * alpha;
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
// 9. Act III Minimal Cold Lorenz + Sealed Cage Telemetry (<= 22% Luminance)
// ============================================================================
function drawAct3LorenzTelemetry(ctx, w, h, t, cageScale, vis) {
  if (vis <= 0.01) return;
  const cageStatus = t < 68.20 ? 'STANDBY' : t < 71.40 ? 'CLOSING' : 'SEALED';
  const phaseTag = t < 71.40 ? 'CONTAIN' : 'LOCKED';

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  const leftLines = [
    'LORENZ   : σ=10 ρ=28 β=2.67',
    'EQUIL_C± : (±8.49, ±8.49, 27)',
    `CAGE     : ${cageStatus}`,
  ];
  const rightLines = [
    'WINDOW   : 2200 PTS / RK4',
    `SCALE    : ${cageScale.toFixed(2)}x`,
    `PHASE    : ${phaseTag}`,
  ];

  ctx.fillStyle = rgba('#7B9EE0', 0.21 * vis);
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
// 10. Sequential Act III -> Act IV Character-FIRST Ribbon Gather (`72.85–74.15s`)
//     Rigid cage expands & dissolves while Lorenz stardust sweeps rightward into
//     ONLY `act4_offer_cloud` on the right — leaving the left side cleanly empty
//     so Eggplant is conjured SECOND from her cupped fingertips (`74.35–75.45s`)!
// ============================================================================
const OFFER_RIGHT_X = 1490;
const OFFER_RIGHT_Y = 1125;
const OFFER_RIGHT_SCALE = 1020;
const FRUIT_LEFT_X = 520;
const FRUIT_LEFT_Y = 445;

function getLorenzStudioAngles(t) {
  const dt = Math.max(0, t - 66.65);
  return {
    rx: 0.14 + Math.sin(dt * 0.22) * 0.06,
    ry: -0.26 + dt * 0.135, // Slow, regal, continuous monotonic rotation — NEVER stops or reverses at 1:13!
    rz: Math.sin(dt * 0.16) * 0.03,
    pxPerUnit: 18.8,
  };
}

/**
 * Unified 4-Layer 2.5D Parallax Camera for Act IV (`72.25s – 88.82s`):
 *   - Layer 0 (`0.32×`): Deep-space star backdrop
 *   - Layer 1 (`0.65×`): Colossal `gemini_eyes` emerging behind praying silhouette (`84.00–87.82s`)
 *   - Layer 2 (`1.00×`): Hero Stardust Gemini-chan (`OFFER_RIGHT` -> arced pan & gentle push-in -> center praying)
 *   - Layer 3 (`1.24×`): Left Floating Stardust Fruit (Eggplant -> Tomato)
 *   - Layer 4 (`1.55×`): Subtle out-of-focus foreground stardust motes
 *   - Exit (`87.10–87.26s` +18px C1 upward anticipation lift -> `87.26–88.82s` accelerating `-2420px` tilt-down)
 */
function computeAct4Camera(t, beat) {
  const driftEnv = smoothstep(73.80, 74.85, t) * (1 - smoothstep(86.75, 87.26, t));
  const driftX = Math.sin(t * 0.42) * 14 * driftEnv;
  const driftY = Math.cos(t * 0.35 + 0.6) * 8 * driftEnv;

  // Arced camera pan (`82.95–84.85s`, 1.90s) + gentle continuous push-in (`1.00 -> 1.06`)
  const panU = easeInOutCubic(clamp((t - 82.95) / 1.90, 0, 1));
  const panX = -505 * panU; // Hero screen X shifts smoothly from 1465 -> 960
  const panY = 40 * panU - Math.sin(panU * Math.PI) * 28; // Graceful vertical arc instead of flat linear slide
  const pushZoom = lerp(1.0, 1.06, easeInOutCubic(clamp((t - 82.95) / 2.25, 0, 1))) + 0.012 * smoothstep(85.20, 87.10, t);

  // C1-smooth 0.16s upward anticipation lift (`87.10–87.26s`, +18px) -> accelerating `-2420px` tilt-down (`87.26–88.82s`)
  let tiltPanShiftY = 0;
  if (t >= 87.10 && t < 87.26) {
    const antU = clamp((t - 87.10) / 0.16, 0, 1);
    tiltPanShiftY = 18 * Math.sin(antU * Math.PI * 0.5);
  } else if (t >= 87.26) {
    const tiltP = clamp((t - 87.26) / 1.56, 0, 1);
    const tiltEase = 1.56 * tiltP * tiltP - 0.56 * tiltP * tiltP * tiltP;
    tiltPanShiftY = lerp(18, -2420, tiltEase);
  }

  const totalX = driftX + panX;
  const totalY = driftY + panY + tiltPanShiftY;

  return {
    driftX,
    driftY,
    panU,
    panX,
    panY,
    pushZoom,
    tiltPanShiftY,
    // Layer 0 (`0.32×`): Deep-space star backdrop
    bgStarsX: totalX * 0.32,
    bgStarsY: totalY * 0.32,
    // Layer 1 (`0.65×`): Colossal eyes (centered dead-on at 960, 415 once panU = 1)
    eyesX: driftX * 0.65 + (panX + 505) * 0.65,
    eyesY: driftY * 0.65 + (panY - 40) * 0.65 + tiltPanShiftY * 0.65,
    // Layer 2 (`1.00×`): Hero Gemini-chan
    heroX: OFFER_RIGHT_X + totalX,
    heroY: OFFER_RIGHT_Y + totalY,
    heroScale: lerp(OFFER_RIGHT_SCALE, 1140, panU) * (1 + (pushZoom - 1) * 0.35),
    // Layer 3 (`1.24×`): Foreground-leaning left fruit
    fruitX: FRUIT_LEFT_X + driftX * 1.24,
    fruitY: FRUIT_LEFT_Y + driftY * 1.24,
    // Layer 4 (`1.55×`): Subtle foreground atmospheric dust motes
    fgDustX: totalX * 1.55,
    fgDustY: totalY * 1.55,
  };
}

function renderAct4ForegroundDust(ctx, w, h, t, cam, alpha = 1.0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const count = 28;
  for (let k = 0; k < count; k++) {
    const baseX = hash1D(k, 74201) * (w + 480) - 240;
    const baseY = hash1D(k, 74219) * (h + 360) - 180;
    const driftT = t * (8 + hash1D(k, 74231) * 14);
    const sx = ((baseX + cam.fgDustX + Math.sin(t * 0.55 + k * 1.7) * 24 - driftT) % (w + 320) + (w + 320)) % (w + 320) - 160;
    const sy = ((baseY + cam.fgDustY - driftT * 0.45 + Math.cos(t * 0.45 + k * 2.1) * 16) % (h + 240) + (h + 240)) % (h + 240) - 120;
    if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
    const tw = 0.42 + 0.58 * Math.sin(t * (1.6 + (k % 5) * 0.45) + k * 2.3);
    const rad = (2.6 + hash1D(k, 74257) * 5.2) * (w / 1920);
    const col = k % 4 === 0 ? '#FFE4A0' : k % 3 === 0 ? '#E4B8FF' : '#A8D8FF';
    stampGlow(ctx, sx, sy, rad * 3.8, col, 0.14 * tw * alpha, true);
  }
  ctx.restore();
}

/**
 * Scene 1 True 3-Stage Organic Wind-Dissolve -> Cubic Bézier S-Curve Galaxy River -> Damped Condensation
 * (`72.25s – 74.55s`, 2.30s unhurried flow straddling the 74.05s Act boundary with ZERO stop or jump!)
 */
function renderAct3ToAct4CharacterGather(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const cx = w * 0.5;
  const cy = h * 0.49;
  const pulse = beat?.pulse || 0;

  const u = clamp((t - 72.25) / 2.30, 0, 1); // 2.30s Snow-to-Stardust -> Right Character gather (`72.25 -> 74.55s`)
  const offerPose = compilePoseCloud(assets?.act4_offer_cloud);
  const cam = computeAct4Camera(t, beat);
  const targetAnchorX = OFFER_RIGHT_X + cam.driftX;
  const targetAnchorY = OFFER_RIGHT_Y + cam.driftY;

  // 1. Carry the full-screen CRT snow breakout underneath across `72.25 – 72.76s` so static grains
  //    seamlessly detach in place from the full-screen snow burst into weightless 3D stardust!
  if (t < 72.78) {
    renderChorus1CrtContinuity(ctx, state);
  }

  // 2. Weightless Snow-Grain Liberation -> S-Curve Cosmic Galaxy River -> Right-Side `act4_offer_cloud`!
  const breatheY = Math.sin(t * 2.15) * 3.2 - pulse * 1.8;
  const swayBlend = smoothstep(0.74, 1.0, u);
  const riverStarFlares = [];

  // Continuous 2D Cubic Bézier S-Curve Galaxy River Spine (full-screen snow center -> silky sweep -> right torso)
  const p0x = cx - w * 0.08;
  const p0y = cy + h * 0.03;
  const p1x = cx + w * 0.09;
  const p1y = cy - h * 0.16;
  const p2x = targetAnchorX - 240;
  const p2y = targetAnchorY - 560;
  const p3x = targetAnchorX - 40;
  const p3y = targetAnchorY - 460;

  if (offerPose) {
    const occAlpha = smoothstep(0.70, 0.98, u) * 0.62;
    if (occAlpha > 0.01) {
      drawCloudOcclusionMask(ctx, offerPose, targetAnchorX, targetAnchorY, OFFER_RIGHT_SCALE, breatheY, occAlpha, w, h);
    }

    beginStarBatch();
    const N = offerPose.count;
    const grainScale = clamp(OFFER_RIGHT_SCALE / 875, 0.84, 1.32);
    const radScale = 0.65 + 0.58 * Math.sin(u * Math.PI);
    // Snow-to-stardust liberation ramp (`72.25 -> 72.65s`): 24k white snow particles lock in on top of
    // full-screen CRT snow BEFORE background snow dissolves (`72.32 -> 72.72s`) — ZERO hard cut!
    const snowDetuneFade = smoothstep(0.0, 0.08, u);
    const snowJitterAmp = (1 - smoothstep(0.04, 0.28, u)) * 26 * (w / 1920);
    const tick = Math.floor(t * 60);

    for (let i = 0; i < N; i++) {
      let ax = offerPose.x[i];
      let ay = offerPose.y[i];
      const tg = offerPose.tag[i];
      const ef = offerPose.edgeFactor[i];
      const lock = offerPose.swayLock[i];
      const isIris = tg === 1 || tg === 2;
      const isStar = tg === 3;

      const relStart = clamp((1 - ef) * 0.10 + SEED_A[i] * 0.16, 0, 0.26);
      const relP = smoothstep(relStart, relStart + 0.34, u);

      const efCap = isIris ? 0.44 : ef;
      const capStart = clamp(0.38 + efCap * 0.14 + SEED_B[i] * 0.20, 0.38, 0.72);
      const rawCap = clamp((u - capStart) / Math.max(0.28, 1.0 - capStart), 0, 1);
      // Asymmetric damped condensation: decelerates softly into exact silhouette with zero mechanical snap
      const capP = 1 - Math.pow(1 - rawCap, 2.4);

      const freeInRiver = relP * (1 - capP);

      let fadeScale = snowDetuneFade;
      if (fadeScale < 0.04) continue;

      // Departure position: distributed across the FULL 16:9 snow breakout frame (with brief high-freq RF tremor)
      const snowNx = (SEED_A[i] - 0.5) * 1.02;
      const snowNy = (SEED_B[i] - 0.5) * 1.02;
      const rfShakeX = snowJitterAmp > 0.2 ? (hash1D(i * 3 + tick * 17, 5101) - 0.5) * snowJitterAmp : 0;
      const rfShakeY = snowJitterAmp > 0.2 ? (hash1D(i * 5 + tick * 13, 5113) - 0.5) * snowJitterAmp * 0.45 : 0;
      const snowStartX = cx + snowNx * w + rfShakeX;
      const snowStartY = cy + snowNy * h + rfShakeY;

      // Blend Scene 1 gentle air-wave sway smoothly into settled particles so `t = 74.55s` has ZERO snap!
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
          if (fadeScale < 0.06) continue;
        }
      }

      const tx = targetAnchorX + ax * OFFER_RIGHT_SCALE;
      const ty = targetAnchorY + ay * OFFER_RIGHT_SCALE + breatheY;

      // Stage 1: Weightless peel-off from static snow screen
      const windLift = relP * (1 - relP);
      const departX = snowStartX + windLift * (42 + SEED_C[i] * 60);
      const departY = snowStartY - windLift * (26 + (SEED_D[i] - 0.5) * 52);

      // Stage 2: Continuous Cubic Bézier S-Curve Cosmic Galaxy River
      const spineS = clamp(u * 1.12 + (SEED_C[i] - 0.5) * 0.54 - 0.06, 0, 1);
      const omt = 1 - spineS;
      const b0 = omt * omt * omt;
      const b1 = 3 * omt * omt * spineS;
      const b2 = 3 * omt * spineS * spineS;
      const b3 = spineS * spineS * spineS;
      const spX = b0 * p0x + b1 * p1x + b2 * p2x + b3 * p3x;
      const spY = b0 * p0y + b1 * p1y + b2 * p2y + b3 * p3y;

      const flowAng = spineS * 4.8 + t * 0.85 + SEED_D[i] * TAU;
      const rxRiv = spX + (GAUSS_X[i] * 115 + Math.cos(flowAng) * 34) * radScale;
      const ryRiv = spY + (GAUSS_Y[i] * 82 + GAUSS_X[i] * Math.sin(spineS * Math.PI) * 26 + Math.sin(flowAng) * 26) * radScale;

      // Stage 3: Organic Condensation Swirl onto `act4_offer_cloud`
      const arriveSwirl = capP * (1 - capP);
      const arriveX = tx + arriveSwirl * GAUSS_X[i] * 58;
      const arriveY = ty + arriveSwirl * GAUSS_Y[i] * 58;

      const mx1 = lerp(departX, rxRiv, relP);
      const my1 = lerp(departY, ryRiv, relP);
      const sx = lerp(mx1, arriveX, capP);
      const sy = lerp(my1, arriveY, capP);
      if (sx < -28 || sx > w + 28 || sy < -28 || sy > h + 28) continue;

      // Color flows from crisp B&W CRT snow grain -> violet/magenta/gold stardust river -> true pose!
      let tr = offerPose.r[i]; let tgCol = offerPose.g[i]; let tb = offerPose.b[i];
      if (tg === 1) { tr = 255; tgCol = 62; tb = 157; }
      else if (tg === 2) { tr = 255; tgCol = 201; tb = 74; }
      else if (isStar) { tr = 255; tgCol = 232; tb = 162; }

      const snowLum = 188 + Math.floor(SEED_C[i] * 67);
      const colorPull = isIris ? smoothstep(0.78, 1.0, u) : smoothstep(0.08, 0.85, capP + relP * 0.45);
      let pr = lerp(snowLum, tr, colorPull);
      let pg = lerp(snowLum, tgCol, colorPull);
      let pb = lerp(Math.min(255, snowLum + 10), tb, colorPull);

      if (freeInRiver > 0.05) {
        const isGoldSpark = (i % 5) === 0;
        const isMagentaSpark = (i % 7) === 1;
        const rT = isGoldSpark ? 255 : isMagentaSpark ? 255 : 196;
        const gT = isGoldSpark ? 216 : isMagentaSpark ? 128 : 138;
        const bT = isGoldSpark ? 130 : isMagentaSpark ? 218 : 255;
        const riverMix = freeInRiver * 0.58;
        pr = lerp(pr, rT, riverMix);
        pg = lerp(pg, gT, riverMix);
        pb = lerp(pb, bT, riverMix);
      }

      const pw = lerp(0.72, offerPose.w[i], capP);
      const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
      const rimPresence = isIris || isStar ? 1.0 : lerp(1.0, 1.15, smoothstep(0.28, 0.72, pw));
      const riverSzBoost = 1 + freeInRiver * (SIZE_JITTER[i] - 0.82) * 0.45;
      const szScale = lerp(0.88, grainScale, capP) * riverSzBoost;
      pushScene1Star(
        sx,
        sy,
        pr,
        pg,
        pb,
        pw,
        isIris && colorPull > 0.5,
        isStar,
        tw,
        fadeScale * rimPresence,
        szScale,
        SIZE_JITTER[i],
        freeInRiver > 0.35 && SEED_C[i] > 0.78
      );

      if (freeInRiver > 0.18 && (i % 241 === 0) && riverStarFlares.length < 92) {
        const stTw = 0.45 + 0.55 * Math.sin(t * TWINKLE_FREQ[i] * 1.1 + TWINKLE_PHASE[i]);
        if (stTw > 0.48) {
          riverStarFlares.push({
            x: sx,
            y: sy,
            r: (3.6 + SEED_A[i] * 5.6) * (0.7 + freeInRiver * 0.5),
            col: (i % 3 === 0) ? '#FFE494' : (i % 3 === 1) ? '#D8B8FF' : '#FF8AD4',
            a: clamp(freeInRiver * stTw * fadeScale * 0.86, 0, 0.92),
          });
        }
      }
    }
    flushStarBuckets(ctx, 1.0, 0.84, 0.94);

    // Late eye ignition (`u > 0.78`): heterochromatic eyes bloom softly once her silhouette is settled
    const eyeGate = smoothstep(0.78, 1.0, u);
    if (eyeGate > 0.02 && offerPose.leftEye && offerPose.rightEye) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const eyeScale = clamp(OFFER_RIGHT_SCALE / 960, 0.50, 1.35);
      const lx = targetAnchorX + offerPose.leftEye.x * OFFER_RIGHT_SCALE;
      const ly = targetAnchorY + offerPose.leftEye.y * OFFER_RIGHT_SCALE + breatheY;
      const rx = targetAnchorX + offerPose.rightEye.x * OFFER_RIGHT_SCALE;
      const ry = targetAnchorY + offerPose.rightEye.y * OFFER_RIGHT_SCALE + breatheY;
      stampGlow(ctx, lx, ly, 22 * eyeScale, PALETTE.eyeMagenta, 0.21 * eyeGate, true);
      drawCrispCrossFlare(ctx, lx - 1.5 * eyeScale, ly - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFE8F4', 0.56 * eyeGate);
      stampGlow(ctx, rx, ry, 22 * eyeScale, PALETTE.eyeGold, 0.21 * eyeGate, true);
      drawCrispCrossFlare(ctx, rx - 1.5 * eyeScale, ry - 1.5 * eyeScale, (6.0 + pulse * 3.0) * eyeScale, '#FFF8DC', 0.56 * eyeGate);
      ctx.restore();
    }
  }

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
// 11. Act III (`66.65s – 74.05s`) — Continuous Recursive CRT Monitor Pullback
//     -> Progressive Analog Degradation -> Intense Snow Burst -> Stardust Gather!
// ============================================================================
export function renderAct3ExecutionSim(ctx, state) {
  const { w, h, t } = state;

  // 1. `66.65 – 72.25s`: Seamless continuation of 59.40s CRT optical sequence (nested oscilloscope + VHS/snow breakout)
  if (t < 72.25) {
    renderChorus1CrtContinuity(ctx, state);
    return;
  }

  // 2. `72.25 – 74.05s`: Darkroom void + Full-Screen Snow Breakout liberating in-place into 24k stardust -> Act IV!
  drawPureVoidBackdrop(ctx, w, h, t, 0.28);
  renderAct3ToAct4CharacterGather(ctx, state);
}

// ============================================================================
// 12. Act IV (`74.05s – 88.82s`) — V9.0 4-Layer 2.5D Parallax + Slow-Damped Morphs:
//     Girl FIRST (`74.55s`) -> Feathered Vortex Eggplant (`1.55s`) -> 3-Stage Nebula Tomato (`1.85s`) ->
//     Palm-Returning Evap & Localized Clasp (`81.15–82.95s`) -> Arced Camera Pan & Colossal Eyes -> Anticipation Tilt!
// ============================================================================
export function renderAct4StardustOffering(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const cam = computeAct4Camera(t, beat);

  // 1. Layer 0 (`0.32×` parallax): Pure #04040A darkroom void + unified Scene 1 drifting deep-space micro-stars
  const voidDust = t < 87.26 ? 0.28 : lerp(0.28, 0.16, smoothstep(87.26, 88.80, t));
  drawPureVoidBackdrop(ctx, w, h, t, voidDust, cam.bgStarsX, cam.bgStarsY);

  // 2. Sequential Entrance Part 1 (`72.25–74.55s`): ONLY Character condenses via Scene 1 Galaxy River on RIGHT!
  if (t < 74.55) {
    renderAct3ToAct4CharacterGather(ctx, state);
    return;
  }

  const offerPose = compilePoseCloud(assets?.act4_offer_cloud);
  const claspPose = compilePoseCloud(assets?.act4_clasp_cloud);
  const eyesCloud = compileGeminiEyesCloud(assets?.gemini_eyes);
  const eggplant = getEggplantCloud();
  const tomato = getTomatoCloud();

  const pulse = beat?.pulse || 0;
  const breatheY = Math.sin(t * 2.15) * 3.2 - pulse * 1.8;
  const fgDustAlpha = smoothstep(74.55, 75.40, t) * (1 - smoothstep(88.20, 88.82, t));

  // ==========================================================================
  // STAGE 4A (`74.55 – 77.50s`) — Character Settled FIRST -> Fingertip Wisps (`0.75s`) -> Feathered Eggplant (`1.55s`)!
  // ==========================================================================
  if (t < 77.50) {
    const palmAnchor = offerPose?.palmsAnchor || { x: -0.4109, y: -0.6131 };
    const palmScreen = {
      x: cam.heroX + palmAnchor.x * OFFER_RIGHT_SCALE,
      y: cam.heroY + palmAnchor.y * OFFER_RIGHT_SCALE + breatheY,
    };

    const wispLeadU = clamp((t - 74.55) / 0.75, 0, 1);
    const conjureU = clamp((t - 74.80) / 1.55, 0, 1);

    if (wispLeadU > 0.005 || conjureU > 0.005) {
      const eggBob = Math.sin((t - 74.05) * 2.1) * 9;
      renderFloatingStardustFruit(ctx, eggplant, eggplant, 0, w, h, t, beat, {
        cx: cam.fruitX,
        cy: cam.fruitY + eggBob,
        scale: 0.86,
        rx: 0.06 + Math.sin(t * 0.65) * 0.06,
        ry: Math.sin((t - 74.05) * 0.68) * 0.28,
        rz: 0,
        conjureU,
        wispLeadU,
        alpha: 1.0,
        palmScreen,
        filamentHex: '#A672FF',
        sparkHex: '#F4ECFF',
      });
    }

    renderStardustCharacter(ctx, offerPose, w, h, t, beat, {
      anchorX: cam.heroX,
      anchorY: cam.heroY,
      scale: OFFER_RIGHT_SCALE,
      breatheY,
      eyeGlow: 1.0,
      flareAlpha: 1.0,
      drawOcclusion: true,
      occlusionAlpha: 0.62,
      ambientAura: 1.0,
    });

    renderAct4ForegroundDust(ctx, w, h, t, cam, fgDustAlpha * 0.72);
    return;
  }

  // ==========================================================================
  // STAGE 4B (`77.50 – 81.15s`) — Unhurried 1.85s 3-Stage Nebula Morph -> Left Tomato + Right Girl
  // ==========================================================================
  if (t < 81.15) {
    const morphU = clamp((t - 77.50) / 1.85, 0, 1);
    const morphEase = easeInOutCubic(morphU);

    // Subtle unhurried gentle breathing lift accent on 77.50s
    const dt = t - 77.50;
    const gentleLift = -Math.sin(clamp(dt / 0.85, 0, 1) * Math.PI) * 7.5 * Math.exp(-dt * 1.15);
    const curBreatheY = breatheY + gentleLift;

    const palmAnchor = offerPose?.palmsAnchor || { x: -0.4109, y: -0.6131 };
    const palmScreen = {
      x: cam.heroX + palmAnchor.x * OFFER_RIGHT_SCALE,
      y: cam.heroY + palmAnchor.y * OFFER_RIGHT_SCALE + curBreatheY,
    };

    const fruitBob = Math.sin((t - 74.05) * 2.1) * 9;
    const rx = lerp(0.06 + Math.sin(t * 0.65) * 0.06, 0.22 + Math.sin(t * 0.68) * 0.05, morphEase);
    const ry = Math.sin((t - 74.05) * 0.68) * 0.28;

    renderFloatingStardustFruit(ctx, eggplant, tomato, morphU, w, h, t, beat, {
      cx: cam.fruitX,
      cy: cam.fruitY + fruitBob,
      scale: lerp(0.86, 0.84, morphEase),
      rx,
      ry,
      rz: 0,
      swirl: 155,
      alpha: 1.0,
      palmScreen,
      filamentHex: morphEase < 0.45 ? '#C478FF' : '#FF728E',
      sparkHex: '#FFE4A8',
    });

    renderStardustCharacter(ctx, offerPose, w, h, t, beat, {
      anchorX: cam.heroX,
      anchorY: cam.heroY,
      scale: OFFER_RIGHT_SCALE,
      breatheY: curBreatheY,
      eyeGlow: 1.0,
      flareAlpha: 1.0,
      drawOcclusion: true,
      occlusionAlpha: 0.62,
      ambientAura: 1.0,
    });

    renderAct4ForegroundDust(ctx, w, h, t, cam, fgDustAlpha * 0.78);
    return;
  }

  // ==========================================================================
  // STAGE 4C-1 (`81.15 – 82.95s`) — Palm-Returning Tomato Evaporation + Localized Clasp & Eyelid Closure
  // ==========================================================================
  if (t < 82.95) {
    // 1. Left Tomato gracefully evaporates along an upward-right stardust arc back into her closing palms (`1.65s`)
    const evapU = clamp((t - 81.15) / 1.65, 0, 1);
    const claspPull = easeInOutCubic(clamp((t - 81.20) / 1.65, 0, 1));
    const palmAnchor = offerPose?.palmsAnchor || { x: -0.4109, y: -0.6131 };
    const palmScreen = {
      x: cam.heroX + lerp(palmAnchor.x, -0.14, claspPull * 0.72) * OFFER_RIGHT_SCALE,
      y: cam.heroY + lerp(palmAnchor.y, -0.52, claspPull * 0.72) * OFFER_RIGHT_SCALE + breatheY,
    };

    if (evapU < 1.0) {
      const fruitBob = Math.sin((t - 74.05) * 2.1) * 9;
      renderFloatingStardustFruit(ctx, tomato, tomato, 0, w, h, t, beat, {
        cx: cam.fruitX,
        cy: cam.fruitY + fruitBob,
        scale: 0.84,
        rx: 0.22 + Math.sin(t * 0.68) * 0.05,
        ry: Math.sin((t - 74.05) * 0.68) * 0.28,
        evaporateU: evapU,
        alpha: 1.0,
        palmScreen,
        filamentHex: '#FF728E',
      });
    }

    // 2. Right Character: ONLY arms/hands & eyes transition; static body stays 100% razor-steady!
    renderLocalizedOfferToClaspMorph(ctx, offerPose, claspPose, w, h, t, beat, cam.heroX, cam.heroY, OFFER_RIGHT_SCALE, breatheY);
    renderAct4ForegroundDust(ctx, w, h, t, cam, fgDustAlpha * 0.78);
    return;
  }

  // ==========================================================================
  // STAGE 4C-2 (`82.95 – 87.10s`) & STAGE 4D EXIT (`87.10 – 88.82s`):
  //   - `82.95–84.85s` (1.90s): Arced 2.5D camera pan & gentle push-in (`1.00 -> 1.06`) framing praying pose dead-center
  //   - `84.00–87.26s`: Colossal pure `assets.gemini_eyes` emerges majestically over `1.50s` at `0.65×` depth parallax
  //   - `87.10–87.26s` (0.16s): C1 upward anticipation lift (+18px) before accelerating `-2420px` vertical tilt-down
  //   - `87.26–88.82s` (1.56s): Continuous top-to-bottom vertical tilt down her skirt, tail & boots -> Scene 5A!
  // ==========================================================================

  // 1. Layer 1 (`0.65×` parallax, strictly BEFORE foreground `#04040A` occlusion mask!):
  //    COLOSSAL Pure `assets.gemini_eyes` (`84.00–87.85s`, emerges over `1.50s` across `84.00–85.50s`)
  if (t >= 84.00 && t < 87.85 && eyesCloud) {
    const emergeU = clamp((t - 84.00) / 1.50, 0, 1);
    const tiltExitFade = 1 - smoothstep(87.26, 87.82, t);
    if (tiltExitFade > 0.005) {
      renderColossalGeminiEyes(ctx, eyesCloud, w, h, t, beat, {
        cx: 960 + cam.eyesX,
        cy: 415 + cam.eyesY,
        scaleXY: 850 * lerp(0.96, 1.03, smoothstep(84.00, 87.10, t)),
        emergeU,
        alpha: tiltExitFade,
      });
    }
  }

  // 2. Layer 2 (`1.00×` parallax): Centered Closed-Eye Praying `act4_clasp_cloud`
  //    (with solid `#04040A` dark-void occlusion mask cleanly blocking the bridge between the giant eyes!)
  const tiltFadeAura = 1 - smoothstep(88.45, 88.82, t);
  if (cam.heroY - 0.96 * cam.heroScale < h + 40 && cam.heroY + 1.04 * cam.heroScale > -60) {
    renderStardustCharacter(ctx, claspPose, w, h, t, beat, {
      anchorX: cam.heroX,
      anchorY: cam.heroY,
      scale: cam.heroScale,
      breatheY: breatheY * (1 - smoothstep(87.10, 87.80, t)),
      eyeGlow: 0,
      blushGlow: 0.88,
      flareAlpha: 1.0,
      drawOcclusion: true,
      occlusionAlpha: 1.0,
      ambientAura: lerp(1.0, 0.75, 1 - tiltFadeAura),
    });
  }

  // 3. Layer 4 (`1.55×` parallax): Subtle foreground atmospheric dust motes
  renderAct4ForegroundDust(ctx, w, h, t, cam, fgDustAlpha * 0.85);

  // 4. Subtle upward-drifting lavender stardust motes trailing behind her ascending boots (`88.25–88.82s`)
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
