/**
 * V7.0 Cinema Renderer — Act III & Act IV (`66.65s – 88.82s`)
 *
 * Act III (`66.65–74.05s`, 7.40s — Execution Simulation):
 *   - 66.65–66.80s: Seamless catch of Scene 2D CRT horizontal deflection line snapping open radially into stardust
 *   - 66.65–73.50s: 16,000-pt crisp 3D RK4 Lorenz twin-wing stardust vortex inside translucent 3D containment cage
 *   - 68.39–68.56s: 0.17s Register C Lithograph Impact Cut (`EXECUTI✦N`)
 *   - 70.23–73.50s: 7 concentric receding 16:9 Droste simulation viewports (`[SIM_01]`..`[SIM_07]`) + restrained margin telemetry
 *   - 73.50–74.05s: Conservation-of-Particles split into right-side `act4_offer_cloud` + floating 3D Eggplant
 *
 * Act IV (`74.05–88.82s`, 14.77s — Stardust Offering -> Weightless Halo -> Gravity Descent & Neon Condensation):
 *   - Stage 4A (`74.05–77.68s`): Right-side 24,000-pt `act4_offer_cloud` + 7,000-pt 3D Stardust Eggplant over cupped palms
 *   - Stage 4B (`77.68–81.35s`): Palm-lift bounce + swirl-pop into 7,000-pt 3D Stardust Tomato over cupped palms
 *   - Stage 4C-1 (`81.35–83.16s`): Shuffled 24k morph -> right-side `act4_clasp_cloud` (closed eyes, clasped hands) + left diagonal cat-ear nebula wake
 *   - Stage 4C-2 (`83.16–85.00s`): Cinematic pullback to centered weightless full-body `act4_clasp_cloud` + giant dimmed cat-ear portrait halo strictly occluded behind her silhouette
 *   - Stage 4D (`85.00–88.82s`): Halo dissolves -> gravity descent & shuffled 24k morph into `act4_kneel_cloud` locked 1:1 to Scene 5A world coordinates -> floor contact ripple + glossy flipped reflection + 1,800 magnetized sparks condensing `neon_female_contour` -> seamless darkroom handoff at `88.82s`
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
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawCrispCrossFlare } from './stardustMorph.js';
import { drawInvertedImpactPlate } from './printPlate.js';

// ============================================================================
// 1. V7.0 Fast 4,096-Bucket Crystal Stardust Engine (Zero Per-Frame GC)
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
const SIZE_JITTER = new Float32Array(MAX_STAR_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_STAR_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_STAR_PTS);
const PERM_MORPH = new Int32Array(MAX_STAR_PTS);
const PERM_MORPH_2 = new Int32Array(MAX_STAR_PTS);

for (let i = 0; i < MAX_STAR_PTS; i++) {
  SEED_A[i] = hash1D(i, 43101);
  SEED_B[i] = hash1D(i, 43117);
  SEED_C[i] = hash1D(i, 43133);
  const sv = hash1D(i, 43151);
  SIZE_JITTER[i] = sv > 0.96 ? 1.72 : sv > 0.80 ? 1.24 : 0.78 + sv * 0.36;
  TWINKLE_FREQ[i] = 2.4 + hash1D(i, 43177) * 5.8;
  TWINKLE_PHASE[i] = hash1D(i, 43189) * TAU;
  PERM_MORPH[i] = i;
  PERM_MORPH_2[i] = i;
}

// Deterministic Fisher-Yates bijections (breaks Hilbert spatial blocks during morphs!)
// PERM_MORPH_BAND shuffles within 8 vertical strata so gravity descent preserves an evocative descending feminine silhouette with zero block artifacts!
for (let i = MAX_STAR_PTS - 1; i > 0; i--) {
  const j1 = Math.floor(hash1D(i, 77317) * (i + 1));
  const tmp1 = PERM_MORPH[i];
  PERM_MORPH[i] = PERM_MORPH[j1];
  PERM_MORPH[j1] = tmp1;

  const j2 = Math.floor(hash1D(i, 88513) * (i + 1));
  const tmp2 = PERM_MORPH_2[i];
  PERM_MORPH_2[i] = PERM_MORPH_2[j2];
  PERM_MORPH_2[j2] = tmp2;
}

// Reusable per-pass screen buffers & bucket linked lists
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

function flushStarBatch(ctx, dimAlpha, brightAlpha, compositeOp = 'source-over') {
  if (activeDimCount === 0 && activeBrightCount === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = compositeOp;

  if (activeDimCount > 0 && dimAlpha > 0.004) {
    ctx.globalAlpha = clamp(dimAlpha, 0, 1);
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

  if (activeBrightCount > 0 && brightAlpha > 0.004) {
    ctx.globalAlpha = clamp(brightAlpha, 0, 1);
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

// ============================================================================
// 2. Ambient Deep-Space Stardust (Pure #04040A Void Backdrop, <= 18% Lum)
// ============================================================================
const AMBIENT_COUNT = 520;
const AMB_X = new Float32Array(AMBIENT_COUNT);
const AMB_Y = new Float32Array(AMBIENT_COUNT);
const AMB_SZ = new Float32Array(AMBIENT_COUNT);
const AMB_PH = new Float32Array(AMBIENT_COUNT);
const AMB_SPD = new Float32Array(AMBIENT_COUNT);
const AMB_COL = new Uint8Array(AMBIENT_COUNT);
const AMB_COLS = ['#5A54B8', '#4664B8', '#786CE0', '#96A4D8', '#6B48B8'];

for (let i = 0; i < AMBIENT_COUNT; i++) {
  AMB_X[i] = hash1D(i, 51001);
  AMB_Y[i] = hash1D(i, 51013);
  AMB_SZ[i] = 0.8 + hash1D(i, 51029) * 1.45;
  AMB_PH[i] = hash1D(i, 51043) * TAU;
  AMB_SPD[i] = 0.8 + hash1D(i, 51059) * 2.2;
  AMB_COL[i] = Math.floor(hash1D(i, 51071) * AMB_COLS.length) % AMB_COLS.length;
}

function drawPureVoidBackdrop(ctx, w, h, t, dustAlpha = 0.16, driftX = 0, driftY = 0) {
  ctx.fillStyle = '#04040A';
  ctx.fillRect(0, 0, w, h);

  if (dustAlpha <= 0.005) return;
  ctx.save();
  for (let c = 0; c < AMB_COLS.length; c++) {
    ctx.fillStyle = AMB_COLS[c];
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      if (AMB_COL[i] !== c) continue;
      const sx = (((AMB_X[i] * w + driftX * (0.4 + AMB_SZ[i] * 0.25)) % w) + w) % w;
      const sy = (((AMB_Y[i] * h + driftY * (0.4 + AMB_SZ[i] * 0.25)) % h) + h) % h;
      const tw = 0.45 + 0.55 * Math.sin(t * AMB_SPD[i] + AMB_PH[i]);
      ctx.globalAlpha = dustAlpha * tw;
      const sz = AMB_SZ[i];
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
  }
  ctx.restore();
}

// ============================================================================
// 3. Deterministic Pre-Baked Geometry Caches (Lorenz 16k, Eggplant 7k, Tomato 7k)
// ============================================================================
const LORENZ_COUNT = 16000;
const FRUIT_COUNT = 7000;
let CACHED_LORENZ = null;
let CACHED_EGGPLANT = null;
let CACHED_TOMATO = null;
const POSE_CACHE = new WeakMap();
const PORTRAIT_CACHE = new WeakMap();
const CONTOUR_SAMPLE_CACHE = new WeakMap();
const DARK_SILHOUETTE_CACHE = new WeakMap();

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

    // Slight Gaussian cross-section around trajectory so scroll sheets read as lush crystal stardust
    const jMag = Math.pow(rng(), 1.65) * 20;
    const jAng = rng() * TAU;
    const spread = 16.2;
    const px = lx * spread + Math.cos(jAng) * jMag;
    const py = (lz - 26.5) * spread + Math.sin(jAng) * jMag * 0.85;
    const pz = ly * spread + (rng() - 0.5) * 18;

    x[i] = px;
    y[i] = py;
    z[i] = pz;
    wing[i] = lx >= 0 ? 1 : 0;

    // Twin-wing jewel palette: right wing cyan-violet (#3CF2FF / #8E5BFF), left wing magenta-gold-violet (#FF3E9D / #FFC94A / #9D6BFF)
    const speedProx = clamp(Math.hypot(lx, ly) / 28, 0, 1);
    const coin = rng();
    let pr; let pg; let pb; let pw;
    if (coin > 0.94) {
      // Sparkling gold accents along scroll crests
      pr = 255; pg = 205 + rng() * 35; pb = 92 + rng() * 50; pw = 0.92;
    } else if (lx >= 0) {
      if (coin > 0.44) {
        pr = lerp(96, 60, speedProx); pg = lerp(192, 242, speedProx); pb = 255; pw = 0.72 + speedProx * 0.24;
      } else {
        pr = lerp(138, 178, speedProx); pg = lerp(92, 134, speedProx); pb = 255; pw = 0.58 + speedProx * 0.25;
      }
    } else {
      if (coin > 0.46) {
        pr = 255; pg = lerp(62, 128, speedProx); pb = lerp(157, 212, speedProx); pw = 0.74 + speedProx * 0.22;
      } else {
        pr = lerp(142, 198, speedProx); pg = lerp(82, 136, speedProx); pb = 255; pw = 0.58 + speedProx * 0.25;
      }
    }
    r[i] = clamp(Math.round(pr), 0, 255);
    g[i] = clamp(Math.round(pg), 0, 255);
    b[i] = clamp(Math.round(pb), 0, 255);
    w[i] = pw;
  }

  CACHED_LORENZ = { count: LORENZ_COUNT, x, y, z, r, g, b, w, wing };
  return CACHED_LORENZ;
}

function parseHexToRgb(hex) {
  const clean = hex.charAt(0) === '#' ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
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

  const tilt = 0.34;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  let idx = 0;

  const pushPt = (lx, ly, lz, rgb, pw, ptag = 0) => {
    if (idx >= FRUIT_COUNT) return;
    x[idx] = lx * cosT - ly * sinT;
    y[idx] = lx * sinT + ly * cosT + 12;
    z[idx] = lz;
    r[idx] = rgb[0];
    g[idx] = rgb[1];
    b[idx] = rgb[2];
    w[idx] = pw;
    tag[idx] = ptag;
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

  // 1. Sculptural violet body (4,850 crystal pts)
  const bodyCount = 4850;
  for (let i = 0; i < bodyCount; i++) {
    const mode = i / bodyCount;
    let u; let theta; let isRim = false; let isGloss = false;
    if (mode < 0.38) {
      u = 0.04 + Math.pow(rng(), 0.92) * 0.96;
      const side = rng() < 0.5 ? 0 : Math.PI;
      theta = side + (rng() - 0.5) * 0.50;
      isRim = true;
    } else if (mode < 0.52) {
      u = lerp(0.30, 0.78, rng());
      theta = Math.PI - 0.50 + (rng() - 0.5) * 0.32;
      isGloss = true;
    } else {
      u = 0.05 + Math.pow(rng(), 0.76) * 0.95;
      theta = rng() * TAU;
    }
    const sp = spinePos(u);
    const R = radiusAt(u) * (0.96 + rng() * 0.065);
    const lx = sp.x + Math.cos(theta) * R;
    const ly = sp.y + (rng() - 0.5) * 3.0;
    const lz = Math.sin(theta) * R * 0.92;
    if (isGloss) {
      pushPt(lx, ly, lz, glossCols[Math.floor(rng() * glossCols.length)], 0.96, 3);
    } else if (isRim) {
      pushPt(lx, ly, lz, rimPurples[Math.floor(rng() * rimPurples.length)], 0.88, 0);
    } else {
      pushPt(lx, ly, lz, bodyPurples[Math.floor(rng() * bodyPurples.length)], 0.54 + 0.30 * (0.5 + 0.5 * Math.sin(theta)), 0);
    }
  }

  // 2. Five-lobe emerald calyx (1,450 pts)
  const calyxCount = 1450;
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
    const ly = lerp(-174, -68, tLeaf) + (rng() - 0.5) * 2.8;
    const lz = Math.sin(theta) * R * 0.92;
    pushPt(lx, ly, lz, isEdge ? edgeGreen : leafGreens[Math.floor(rng() * leafGreens.length)], isEdge ? 0.95 : 0.78, isEdge ? 2 : 0);
  }

  // 3. Curved emerald stem (remaining 700 pts)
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
      s > 0.84 ? 0.94 : 0.84,
      0
    );
  }

  CACHED_EGGPLANT = {
    count: FRUIT_COUNT,
    x, y, z, r, g, b, w, tag,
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
  const pushPt = (px, py, pz, rgb, pw, ptag = 0) => {
    if (idx >= FRUIT_COUNT) return;
    x[idx] = px; y[idx] = py; z[idx] = pz;
    r[idx] = rgb[0]; g[idx] = rgb[1]; b[idx] = rgb[2];
    w[idx] = pw; tag[idx] = ptag;
    idx++;
  };

  // 1. Plump 5-lobe crimson-ruby body (4,850 pts)
  const bodyCount = 4850;
  for (let i = 0; i < bodyCount; i++) {
    const mode = i / bodyCount;
    let phi; let theta; let isRim = false; let isGloss = false;
    if (mode < 0.38) {
      phi = 0.22 + rng() * (Math.PI - 0.34);
      const side = rng() < 0.5 ? 0 : Math.PI;
      theta = side + (rng() - 0.5) * 0.54;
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

    if (isGloss) {
      pushPt(px, py, pz, glossCols[Math.floor(rng() * glossCols.length)], 0.96, 3);
    } else if (isRim) {
      pushPt(px, py, pz, rimReds[Math.floor(rng() * rimReds.length)], 0.90, 0);
    } else {
      pushPt(px, py, pz, reds[Math.floor(rng() * reds.length)], 0.58 + 0.28 * (0.5 - 0.5 * Math.cos(phi)), 0);
    }
  }

  // 2. Five-point emerald star calyx (1,500 pts)
  const calyxCount = 1500;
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
    const py = calyxBaseY - 16 * Math.sin(tLeaf * Math.PI * 0.75) + 46 * tLeaf * tLeaf - 12 * Math.pow(tLeaf, 4) + (rng() - 0.5) * 2.8;
    pushPt(px, py, pz, isEdge ? edgeGreen : leafGreens[Math.floor(rng() * leafGreens.length)], isEdge ? 0.96 : 0.80, isEdge ? 2 : 0);
  }

  // 3. Curved center stem (remaining 650 pts)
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
      0.88,
      0
    );
  }

  CACHED_TOMATO = {
    count: FRUIT_COUNT,
    x, y, z, r, g, b, w, tag,
    spark: { x: -102, y: -42, z: -134 },
  };
  return CACHED_TOMATO;
}

// ============================================================================
// 4. Compiled 24k Pose Clouds, Portrait Cloud & Neon Contour Samplers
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
  const hairDrift = new Float32Array(count);

  const head = asset.features?.headCenter || { x: 0, y: -0.68 };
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

    // Route-B micro-buoyancy weight: strictly ZERO near face/eyes/hands so expressions & fingers stay razor-locked!
    const dHead = Math.hypot(px - head.x, py - head.y);
    const faceLock = smoothstep(0.16, 0.36, dHead);
    const palmLock = palms ? smoothstep(0.15, 0.34, Math.hypot(px - palms.x, py - palms.y)) : 1.0;
    const isIris = tg === 1 || tg === 2;
    const periphery = smoothstep(0.20, 0.65, Math.hypot(px - head.x * 0.5, (py - head.y) * 0.55));
    hairDrift[i] = isIris ? 0 : faceLock * palmLock * periphery;
  }

  // Build fine 2D-coherent strata index order (24 vertical bands, sorted primarily by X + tiny jitter within each band)
  // so gravity descent maps head->head, cat ears->cat ears, clasped hands->clasped hands, left hair->left hair,
  // while completely breaking Hilbert block artifacts!
  const yOrder = new Int32Array(count);
  const rankY = new Float32Array(count);
  for (let i = 0; i < count; i++) yOrder[i] = i;
  yOrder.sort((a, bIdx) => y[a] - y[bIdx]);
  const bandSize = 1000;
  for (let start = 0; start < count; start += bandSize) {
    const end = Math.min(count, start + bandSize);
    const slice = Array.from(yOrder.subarray(start, end));
    slice.sort((a, bIdx) => {
      const xa = x[a] + (hash1D(a, 91237) - 0.5) * 0.14;
      const xb = x[bIdx] + (hash1D(bIdx, 91237) - 0.5) * 0.14;
      return xa - xb;
    });
    for (let k = 0; k < slice.length; k++) {
      yOrder[start + k] = slice[k];
      rankY[slice[k]] = (start + k) / Math.max(1, count - 1);
    }
  }

  cached = {
    count,
    x, y, w, r, g, b, tag, hairDrift,
    yOrder,
    rankY,
    occlusionRows: Array.isArray(asset.occlusionRows) ? asset.occlusionRows : null,
    occlusionRowStep: asset.features?.occlusionRowStep || 0.012,
    leftEye: asset.features?.leftEye || null,
    rightEye: asset.features?.rightEye || null,
    headCenter: head,
    palmsAnchor: asset.features?.palmsAnchor || null,
    starPeaks: Array.isArray(asset.features?.starPeaks) ? asset.features.starPeaks : [],
    scene5aAnchor: asset.scene5aAnchor || null,
  };
  POSE_CACHE.set(asset, cached);
  return cached;
}

function compilePortraitCloud(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let cached = PORTRAIT_CACHE.get(asset);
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

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    x[i] = p[0];
    y[i] = p[1];
    w[i] = p[2];
    r[i] = p[3];
    g[i] = p[4];
    b[i] = p[5];
    tag[i] = p[7] | 0;
  }

  cached = { count, x, y, w, r, g, b, tag };
  PORTRAIT_CACHE.set(asset, cached);
  return cached;
}

function getContourSparkTargets(contour, sparkCount = 1800) {
  if (!contour || !Array.isArray(contour.segments) || contour.segments.length === 0) return null;
  let cached = CONTOUR_SAMPLE_CACHE.get(contour);
  if (cached) return cached;

  // Flatten all segment polyline lengths for uniform arc-length sampling
  const segArcs = [];
  let totalLen = 0;
  for (let s = 0; s < contour.segments.length; s++) {
    const pts = contour.segments[s].pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len > 1e-6) {
        segArcs.push({ s, ax: a[0], ay: a[1], bx: b[0], by: b[1], start: totalLen, len });
        totalLen += len;
      }
    }
  }
  if (totalLen <= 1e-6) return null;

  const u = new Float32Array(sparkCount);
  const v = new Float32Array(sparkCount);
  const orbitR = new Float32Array(sparkCount);
  const orbitAng = new Float32Array(sparkCount);
  const delay = new Float32Array(sparkCount);
  const segFrac = new Float32Array(sparkCount);

  for (let i = 0; i < sparkCount; i++) {
    const dist = hash1D(i, 61001) * totalLen;
    // Binary search segArcs
    let lo = 0;
    let hi = segArcs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (segArcs[mid].start + segArcs[mid].len < dist) lo = mid + 1;
      else hi = mid;
    }
    const arc = segArcs[lo];
    const f = clamp((dist - arc.start) / arc.len, 0, 1);
    u[i] = lerp(arc.ax, arc.bx, f);
    v[i] = lerp(arc.ay, arc.by, f);
    orbitR[i] = 95 + Math.pow(hash1D(i, 61027), 0.72) * 380;
    orbitAng[i] = hash1D(i, 61043) * TAU;
    delay[i] = hash1D(i, 61057) * 0.42;
    segFrac[i] = dist / totalLen;
  }

  cached = { count: sparkCount, u, v, orbitR, orbitAng, delay, segFrac };
  CONTOUR_SAMPLE_CACHE.set(contour, cached);
  return cached;
}

/**
 * Pre-bake darkroom-shaded solid silhouette of neon_gemini_female.png matching Scene 5A's unlit state
 */
function getDarkroomFemaleSilhouette(img) {
  if (!img || !img.naturalWidth || typeof document === 'undefined') return null;
  let cached = DARK_SILHOUETTE_CACHE.get(img);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const sctx = c.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, w, h);
  const src = sctx.getImageData(0, 0, w, h);
  const d = src.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 6) {
      d[i + 3] = 0;
      continue;
    }
    const lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    d[i] = Math.min(255, Math.round(5 + lum * 13));
    d[i + 1] = Math.min(255, Math.round(6 + lum * 14));
    d[i + 2] = Math.min(255, Math.round(13 + lum * 21));
  }
  sctx.putImageData(src, 0, 0);
  DARK_SILHOUETTE_CACHE.set(img, c);
  return c;
}

// ============================================================================
// 5. Dark-Void Occlusion Mask + 24,000-pt Cloud Renderer
// ============================================================================
function drawCloudOcclusionMask(ctx, pose, anchorX, anchorY, scale, breatheY, alpha = 1.0) {
  if (!pose || !pose.occlusionRows || alpha <= 0.01) return;
  const rowH = Math.max(1.5, pose.occlusionRowStep * scale * 1.28);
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
 * Render a 24,000-pt crystal stardust character cloud with Route-B breathing/hair micro-motion,
 * heterochromatic eye glints (when open), rosy closed-eye blush, and twinkling star-peak flares.
 */
function renderStardustCharacter(ctx, pose, w, h, t, beat, opts = {}) {
  if (!pose) return;
  const {
    anchorX = w * 0.5,
    anchorY = h * 0.5,
    scale = 420,
    alpha = 1.0,
    sizeScale = 1.0,
    satBoost = 1.38,
    lumLift = 1.24,
    rimBoost = 0.0,
    handHighlight = 0.0,
    eyeGlow = 1.0,
    blushGlow = 0.0,
    flareAlpha = 1.0,
    breatheY = 0,
    drawOcclusion = true,
    occlusionAlpha = 1.0,
    driftAmp = 3.2,
    dimCoreRatio = 1.0,
  } = opts;

  if (alpha <= 0.005) return;

  // 1. Dark-Void Silhouette Occlusion (strictly blocks any background nebula/halo behind her!)
  if (drawOcclusion && occlusionAlpha > 0.01) {
    drawCloudOcclusionMask(ctx, pose, anchorX, anchorY, scale, breatheY, occlusionAlpha * alpha);
  }

  // 2. Bucketed 24,000-pt Crystal Stardust
  beginStarBatch();
  const N = pose.count;
  const pulse = beat?.pulse || 0;
  const baseScaleFactor = clamp(scale / 580, 0.72, 1.55) * sizeScale;

  let lEyeX = 0; let lEyeY = 0; let lEyeCnt = 0;
  let rEyeX = 0; let rEyeY = 0; let rEyeCnt = 0;

  for (let i = 0; i < N; i++) {
    const px = pose.x[i];
    const py = pose.y[i];
    const driftW = pose.hairDrift[i];
    const swayX = driftW > 0.01 ? Math.sin(t * 2.1 + py * 3.4 + SEED_A[i] * 2.2) * driftAmp * driftW : 0;
    const swayY = driftW > 0.01 ? Math.cos(t * 1.7 + px * 3.8 + SEED_B[i] * 2.2) * driftAmp * 0.55 * driftW : 0;

    const sx = anchorX + px * scale + swayX;
    const sy = anchorY + py * scale + breatheY + swayY;
    if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

    const tg = pose.tag[i];
    const pw = pose.w[i];
    const isIris = tg === 1 || tg === 2;
    const isStar = tg === 3;

    let pr = pose.r[i];
    let pg = pose.g[i];
    let pb = pose.b[i];

    if (tg === 1) {
      lEyeX += sx; lEyeY += sy; lEyeCnt++;
      pr = 255; pg = 62; pb = 157;
    } else if (tg === 2) {
      rEyeX += sx; rEyeY += sy; rEyeCnt++;
      pr = 255; pg = 201; pb = 74;
    } else if (isStar) {
      pr = lerp(pr, 255, 0.35);
      pg = lerp(pg, 224, 0.35);
      pb = lerp(pb, 140, 0.28);
    }

    const luma = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
    const sat = isIris ? 1.45 : isStar ? 1.24 : satBoost;
    const cr = clamp(luma + (pr - luma) * sat, 0, 255);
    const cg = clamp(luma + (pg - luma) * sat, 0, 255);
    const cb = clamp(luma + (pb - luma) * sat, 0, 255);

    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    let rimGain = 1.0;
    if (rimBoost > 0.01 && !isIris) {
      rimGain += rimBoost * smoothstep(0.28, 0.78, pw);
    }
    if (handHighlight > 0.01 && pose.palmsAnchor && !isIris) {
      const dPalm = Math.hypot(px - pose.palmsAnchor.x, py - (pose.palmsAnchor.y + 0.04));
      if (dPalm < 0.22) {
        const handProximity = 1 - smoothstep(0.05, 0.22, dPalm);
        rimGain += handHighlight * handProximity * (0.55 + pw * 0.65);
        pr = lerp(pr, 224, handProximity * 0.25 * handHighlight);
        pg = lerp(pg, 206, handProximity * 0.22 * handHighlight);
        pb = lerp(pb, 255, handProximity * 0.28 * handHighlight);
      }
    }
    const lift = (isIris ? 1.28 : isStar ? 1.28 : lumLift * rimGain) * tw * dimCoreRatio;
    const maxC = Math.max(cr, cg, cb, 1);
    const sc = maxC * lift > 255 ? 255 / maxC : lift;

    const isBright = isIris || isStar || pw >= 0.52 || rimGain > 1.22;
    const sz = (isIris ? 0.96 + pw * 0.34 : isBright ? 1.08 + pw * 0.46 : 0.78 + pw * 0.36) * baseScaleFactor * (0.86 + SIZE_JITTER[i] * 0.22);
    const cSz = clamp(sz, 0.78, 2.42);
    pushStarPoint(sx, sy, cSz, cSz, cr * sc, cg * sc, cb * sc, isBright);
  }

  flushStarBatch(ctx, alpha * 0.86, alpha * 0.99);

  // 3. Heterochromatic Eye Aura + Delicate Starlight Glint (Strictly Locked to Measured Eye Anchors)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eyeScale = clamp(scale / 920, 0.42, 1.35);

  if (eyeGlow > 0.02 && pose.leftEye && pose.rightEye) {
    const lx = lEyeCnt > 12 ? lEyeX / lEyeCnt : anchorX + pose.leftEye.x * scale;
    const ly = lEyeCnt > 12 ? lEyeY / lEyeCnt : anchorY + pose.leftEye.y * scale + breatheY;
    const rx = rEyeCnt > 12 ? rEyeX / rEyeCnt : anchorX + pose.rightEye.x * scale;
    const ry = rEyeCnt > 12 ? rEyeY / rEyeCnt : anchorY + pose.rightEye.y * scale + breatheY;
    const eA = clamp(alpha * eyeGlow, 0, 1.15);

    stampGlow(ctx, lx, ly, 24 * eyeScale, PALETTE.eyeMagenta, 0.24 * eA, true);
    stampGlow(ctx, lx, ly, 6.5 * eyeScale, '#FF9AD0', 0.32 * eA, false);
    drawCrispCrossFlare(ctx, lx - 2 * eyeScale, ly - 2 * eyeScale, (6.5 + pulse * 3.5) * eyeScale, '#FFF0F8', 0.62 * eA);

    stampGlow(ctx, rx, ry, 24 * eyeScale, PALETTE.eyeGold, 0.24 * eA, true);
    stampGlow(ctx, rx, ry, 6.5 * eyeScale, '#FFF2C2', 0.32 * eA, false);
    drawCrispCrossFlare(ctx, rx - 2 * eyeScale, ry - 2 * eyeScale, (6.5 + pulse * 3.5) * eyeScale, '#FFF8DC', 0.62 * eA);
  }

  // Warm rosy cheek shimmer for closed-eye clasped pose
  if (blushGlow > 0.01 && pose.headCenter) {
    const hx = anchorX + pose.headCenter.x * scale;
    const hy = anchorY + (pose.headCenter.y + 0.032) * scale + breatheY;
    stampGlow(ctx, hx - 0.035 * scale, hy, 26 * eyeScale, '#FF5C9C', 0.14 * blushGlow * alpha, true);
    stampGlow(ctx, hx + 0.035 * scale, hy, 26 * eyeScale, '#FF5C9C', 0.14 * blushGlow * alpha, true);
  }

  // 4. Crisp 4-point Star Specular Flares on Measured Star Peaks (Hairpin + Skirt Stars!)
  if (flareAlpha > 0.02 && pose.starPeaks.length > 0) {
    const peakCols = ['#FFE28E', '#E4CCFF', '#A8EEFF'];
    const pkCount = Math.min(12, pose.starPeaks.length);
    for (let k = 0; k < pkCount; k++) {
      const pk = pose.starPeaks[k];
      const sx = anchorX + pk.x * scale;
      const sy = anchorY + pk.y * scale + breatheY;
      if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
      const tw = 0.45 + 0.55 * Math.sin(t * (3.2 + (k % 5) * 0.95) + k * 1.9);
      const rad = (5.2 + tw * 6.8 + pulse * 3.4) * clamp(scale / 680, 0.65, 1.35) * (k < 3 ? 1.25 : 0.85);
      drawCrispCrossFlare(ctx, sx, sy, rad, peakCols[k % 3], clamp((0.36 + tw * 0.48) * flareAlpha * alpha, 0, 0.92));
    }
  }
  ctx.restore();
}

/**
 * Shuffled 24,000-pt organic stardust morph between two poses (zero Hilbert block artifacts!)
 */
function renderStardustCharacterMorph(ctx, poseA, poseB, w, h, t, beat, morphU, geomA, geomB, opts = {}) {
  if (!poseA || !poseB) return;
  const {
    alpha = 1.0,
    curlAmp = 54,
    sizeScale = 1.0,
    perm = PERM_MORPH,
    bandCoherent = false,
    occlusionAlphaA = 0,
    occlusionAlphaB = 0,
  } = opts;

  if (alpha <= 0.005) return;
  const u = clamp(morphU, 0, 1);

  if (occlusionAlphaA > 0.01) {
    drawCloudOcclusionMask(ctx, poseA, geomA.anchorX, geomA.anchorY, geomA.scale, geomA.breatheY || 0, occlusionAlphaA * alpha);
  }
  if (occlusionAlphaB > 0.01) {
    drawCloudOcclusionMask(ctx, poseB, geomB.anchorX, geomB.anchorY, geomB.scale, geomB.breatheY || 0, occlusionAlphaB * alpha);
  }

  beginStarBatch();
  const N = Math.min(poseA.count, poseB.count, MAX_STAR_PTS);
  const midBurst = Math.sin(u * Math.PI);
  const scaleInterp = lerp(geomA.scale, geomB.scale, u);
  const baseSzScale = clamp(scaleInterp / 580, 0.72, 1.55) * sizeScale;
  const starSparks = [];

  for (let i = 0; i < N; i++) {
    const iA = bandCoherent && poseA.yOrder ? poseA.yOrder[i] : i;
    const iB = bandCoherent && poseB.yOrder ? poseB.yOrder[i] : (perm[i] % poseB.count);

    // Upper-body-locked & silk-trailing descent: keep head, cat ears, shoulders & clasped hands tight and crisp (~65-72% less swirl),
    // while letting lower hair, ribbons & skirt trail gently upward like falling stardust silk!
    const yFrac = bandCoherent && poseA.rankY ? poseA.rankY[iA] : 0.5;
    const lowerWeight = bandCoherent ? smoothstep(0.38, 0.78, yFrac) : 1.0;

    // Tighter stagger on upper body so head/ears/clasped hands stay sharply legible even at 50% mid-morph!
    const maxDelay = bandCoherent ? lerp(0.06, 0.18, lowerWeight) : 0.22;
    const delay = SEED_A[i] * maxDelay;
    const localU = easeInOutCubic(clamp((u - delay) / Math.max(0.5, 1 - maxDelay), 0, 1));
    const localArch = Math.sin(localU * Math.PI);

    const ax = geomA.anchorX + poseA.x[iA] * geomA.scale;
    const ay = geomA.anchorY + poseA.y[iA] * geomA.scale + (geomA.breatheY || 0);
    const bx = geomB.anchorX + poseB.x[iB] * geomB.scale;
    const by = geomB.anchorY + poseB.y[iB] * geomB.scale + (geomB.breatheY || 0);

    // Smooth curl-flow silk drift (suppressed ~70% on upper silhouette, trailing softly upward on lower skirt/hair!)
    const ang = SEED_B[i] * TAU + t * 1.4 + localU * 2.2;
    const swirlWeight = bandCoherent ? lerp(0.28, 1.0, lowerWeight) : 1.0;
    const swirlR = curlAmp * swirlWeight * localArch * (0.35 + SEED_C[i] * 0.85);
    const silkUpTrail = bandCoherent ? -localArch * (6 + lowerWeight * 32 * SEED_C[i]) : -localArch * 14 * SEED_C[i];
    const sx = lerp(ax, bx, localU) + Math.cos(ang) * swirlR;
    const sy = lerp(ay, by, localU) + Math.sin(ang) * swirlR * 0.62 + silkUpTrail;

    if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

    // Color crossfade with brief luminous violet-lavender starlight bloom mid-flight
    let pr = lerp(poseA.r[iA], poseB.r[iB], localU);
    let pg = lerp(poseA.g[iA], poseB.g[iB], localU);
    let pb = lerp(poseA.b[iA], poseB.b[iB], localU);
    if (localArch > 0.05) {
      const m = localArch * 0.34;
      pr = lerp(pr, 206, m);
      pg = lerp(pg, 168, m);
      pb = lerp(pb, 255, m);
    }

    const pw = lerp(poseA.w[iA], poseB.w[iB], localU);
    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const lift = (1.18 + localArch * 0.18) * tw;
    const maxC = Math.max(pr, pg, pb, 1);
    const sc = maxC * lift > 255 ? 255 / maxC : lift;

    const isBright = pw >= 0.56 || poseA.tag[iA] > 0 || poseB.tag[iB] > 0 || (midBurst > 0.2 && SEED_C[i] > 0.84);
    const sz = clamp((isBright ? 1.08 + pw * 0.44 : 0.78 + pw * 0.34) * baseSzScale * (0.86 + SIZE_JITTER[i] * 0.22), 0.78, 2.35);
    pushStarPoint(sx, sy, sz, sz, pr * sc, pg * sc, pb * sc, isBright);

    if (bandCoherent && midBurst > 0.15 && i % 683 === 0 && starSparks.length < 34) {
      starSparks.push({
        x: sx,
        y: sy,
        r: (4.5 + SEED_C[i] * 6.5) * midBurst,
        col: i % 2 === 0 ? '#FFE290' : '#E2C4FF',
        a: midBurst * (0.45 + 0.55 * Math.sin(t * 5.2 + i)),
      });
    }
  }

  flushStarBatch(ctx, alpha * 0.86, alpha * 0.99);

  if (starSparks.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < starSparks.length; k++) {
      const s = starSparks[k];
      drawCrispCrossFlare(ctx, s.x, s.y, s.r, s.col, s.a * 0.85 * alpha);
    }
    ctx.restore();
  }
}

// ============================================================================
// 6. Floating 7,000-pt 3D Stardust Eggplant / Tomato Renderer + Palm Filaments
// ============================================================================
function renderFloatingStardustFruit(ctx, cloudA, cloudB, morphU, w, h, t, beat, opts = {}) {
  const {
    cx = w * 0.48,
    cy = h * 0.38,
    scale = 0.88,
    rx = 0.08,
    ry = 0,
    rz = 0,
    swirl = 120,
    crystallize = 1.0,
    explodeOut = 0.0,
    alpha = 1.0,
    palmScreen = null,
    filamentHex = '#B07EFF',
    sparkHex = '#FFFFFF',
  } = opts;

  if (alpha <= 0.005 || !cloudA) return;
  const targetB = cloudB || cloudA;
  const u = clamp(morphU, 0, 1);
  const arch = Math.sin(u * Math.PI);
  const crys = clamp(crystallize, 0, 1);
  const pulse = beat?.pulse || 0;

  // Delicate rising stardust filaments + subtle cup aura visibly bridging palm -> fruit air gap!
  if (palmScreen && crys > 0.35 && explodeOut < 0.35) {
    const filVis = smoothstep(0.35, 0.85, crys) * (1 - smoothstep(0.0, 0.35, explodeOut)) * alpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, cx, cy + 8, 175 * scale, filamentHex, 0.14 * filVis, true);
    stampGlow(ctx, (palmScreen.x + cx) * 0.5, (palmScreen.y + cy + 68) * 0.5, 108, filamentHex, 0.14 * filVis, true);
    for (let k = 0; k < 56; k++) {
      const cycle = ((t * (0.44 + (k % 6) * 0.085) + hash1D(k, 58103)) % 1 + 1) % 1;
      const fx = lerp(palmScreen.x + (hash1D(k, 58111) - 0.5) * 96, cx + (hash1D(k, 58129) - 0.5) * 140, easeOutCubic(cycle))
        + Math.sin(cycle * Math.PI * 2 + k) * 15;
      const fy = lerp(palmScreen.y + (hash1D(k, 58147) - 0.5) * 24, cy + 65 - cycle * 125, cycle);
      const fa = Math.sin(cycle * Math.PI) * 0.85 * filVis;
      const sz = 1.25 + hash1D(k, 58153) * 1.95;
      ctx.fillStyle = rgba(k % 4 === 0 ? '#FFE8A0' : filamentHex, fa);
      ctx.fillRect(fx - sz * 0.5, fy - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  beginStarBatch();
  const N = Math.min(cloudA.count, targetB.count, FRUIT_COUNT);
  const effScale = scale * (1 + pulse * 0.032);

  for (let i = 0; i < N; i++) {
    const j = PERM_MORPH[i] % N;
    const x0 = cloudA.x[i];
    const y0 = cloudA.y[i];
    const z0 = cloudA.z[i];
    const x1 = targetB.x[j];
    const y1 = targetB.y[j];
    const z1 = targetB.z[j];

    let lx = lerp(x0, x1, u);
    let ly = lerp(y0, y1, u);
    let lz = lerp(z0, z1, u);

    // Energetic swirl during eggplant -> tomato pop
    if (arch > 0.004) {
      const ang = SEED_A[i] * TAU + u * 4.5;
      const rad = swirl * arch * (0.35 + SEED_B[i] * 0.85);
      lx += Math.cos(ang) * rad;
      ly += Math.sin(ang) * rad * 0.85;
      lz += Math.sin(ang * 1.3) * rad * 0.7;
    }

    // Entry crystallization from cupped palms
    if (crys < 0.998 && palmScreen) {
      const inv = 1 - easeOutCubic(clamp((crys - SEED_A[i] * 0.25) / 0.75, 0, 1));
      if (inv > 0.002) {
        const ang = SEED_B[i] * TAU + t * 3.0;
        lx = lerp(lx, (palmScreen.x - cx) / Math.max(0.3, effScale) + Math.cos(ang) * 90 * inv, inv);
        ly = lerp(ly, (palmScreen.y - cy) / Math.max(0.3, effScale) + Math.sin(ang) * 55 * inv, inv);
        lz *= 1 - inv * 0.6;
      }
    }

    // Leftward ribbon burst (81.35–82.05s) into cat-ear nebula wake
    if (explodeOut > 0.003) {
      const e = easeInOutCubic(explodeOut);
      const wave = Math.sin(SEED_A[i] * TAU + t * 2.2);
      lx -= e * (360 + SEED_B[i] * 480);
      ly += e * (wave * 240 - 40);
      lz += e * (SEED_C[i] - 0.5) * 280;
    }

    const rot = rotate3D(lx * effScale, ly * effScale, lz * effScale, rx, ry, rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 980, 780);
    if (proj.scale <= 0.1 || proj.x < -20 || proj.x > w + 20 || proj.y < -20 || proj.y > h + 20) continue;

    let pr = lerp(cloudA.r[i], targetB.r[j], u);
    let pg = lerp(cloudA.g[i], targetB.g[j], u);
    let pb = lerp(cloudA.b[i], targetB.b[j], u);
    if (explodeOut > 0.05) {
      pr = lerp(pr, 168, explodeOut * 0.65);
      pg = lerp(pg, 132, explodeOut * 0.65);
      pb = lerp(pb, 255, explodeOut * 0.65);
    }

    const pw = lerp(cloudA.w[i], targetB.w[j], u);
    const tw = 0.82 + 0.18 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const depthBoost = clamp(0.74 + (proj.scale - 0.68) * 0.82, 0.54, 1.28);
    const lift = 1.24 * tw * depthBoost;
    const maxC = Math.max(pr, pg, pb, 1);
    const sc = maxC * lift > 255 ? 255 / maxC : lift;

    const isBright = pw >= 0.82 || cloudA.tag[i] >= 2 || targetB.tag[j] >= 2;
    const sz = clamp((isBright ? 1.25 + pw * 0.58 : 0.95 + pw * 0.40) * proj.scale * (0.88 + SIZE_JITTER[i] * 0.24), 0.85, 2.45);
    pushStarPoint(proj.x, proj.y, sz, sz, pr * sc, pg * sc, pb * sc, isBright);
  }

  const outFade = 1 - smoothstep(0.55, 1.0, explodeOut);
  flushStarBatch(ctx, alpha * outFade * 0.88, alpha * outFade * 0.99);

  // Cheek specular star flare on settled fruit
  const sparkAnchor = u < 0.5 ? cloudA.spark : targetB.spark;
  if (sparkAnchor && crys > 0.72 && explodeOut < 0.12 && arch < 0.25) {
    const sRot = rotate3D(sparkAnchor.x * effScale, sparkAnchor.y * effScale, sparkAnchor.z * effScale, rx, ry, rz);
    const sProj = project3D(sRot.x, sRot.y, sRot.z, cx, cy, 980, 780);
    if (sProj.scale > 0.2) {
      const sA = smoothstep(0.72, 1.0, crys) * (1 - arch * 4) * (1 - explodeOut * 8) * alpha;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawCrispCrossFlare(ctx, sProj.x, sProj.y, 15 + pulse * 10, sparkHex, 0.86 * sA);
      ctx.restore();
    }
  }
}

// ============================================================================
// 7. Background Cat-Ear Portrait Nebula Halo (Strictly <= 34% Lum, 26.5Hz Purr)
// ============================================================================
function renderPortraitNebulaHalo(ctx, portrait, w, h, t, beat, opts = {}) {
  if (!portrait) return;
  const {
    cx = w * 0.5,
    cy = h * 0.44,
    scaleXY = 640,
    tiltRad = 0,
    alpha = 0.30,
    purrAmp = 1.0,
    dissolve = 0.0,
  } = opts;

  if (alpha <= 0.005) return;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const pulse = beat?.pulse || 0;
  const expand = 1 + dissolve * 0.22;
  const outVis = alpha * (1 - smoothstep(0.45, 1.0, dissolve));

  // Subtle ethereal dark-violet cosmic mist behind the cat-ear portrait halo (strictly <= 14% lum!)
  if (outVis > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, cx, cy - scaleXY * 0.12, scaleXY * 0.78, '#6B4CE6', 0.12 * outVis, true);
    ctx.restore();
  }

  beginStarBatch();
  const N = portrait.count;
  for (let i = 0; i < N; i++) {
    const nx = portrait.x[i];
    const ny = portrait.y[i];
    const pw = portrait.w[i];

    // 26.5Hz gentle tactile purr wave shimmer + radial harmonic breathing
    const dist = Math.hypot(nx, ny);
    const purrRipple = Math.sin(dist * 16.0 - t * 26.5 * 0.38) * 4.2 * purrAmp;
    const lx = nx * scaleXY * expand;
    const ly = ny * scaleXY * expand;

    let sx = cx + (lx * cosT - ly * sinT) + (dist > 0.02 ? (nx / dist) * purrRipple : 0);
    let sy = cy + (lx * sinT + ly * cosT) + (dist > 0.02 ? (ny / dist) * purrRipple : 0);

    // Rising stardust dissolve (85.00–86.55s)
    if (dissolve > 0.004) {
      const d = easeInOutCubic(dissolve);
      sx += Math.sin(SEED_A[i] * TAU + t * 1.8) * 75 * d;
      sy -= (45 + SEED_B[i] * 180) * d;
    }

    if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

    // Restrained ethereal violet-indigo-lavender tint (clear readable cat-ear silhouette at <= 34% lum!)
    const tg = portrait.tag[i];
    let pr = portrait.r[i];
    let pg = portrait.g[i];
    let pb = portrait.b[i];
    if (tg === 1) {
      pr = 255; pg = 84; pb = 178;
    } else if (tg === 2) {
      pr = 255; pg = 204; pb = 94;
    } else {
      pr = lerp(pr, 178, 0.38);
      pg = lerp(pg, 148, 0.38);
      pb = lerp(pb, 255, 0.38);
    }

    const tw = 0.78 + 0.22 * Math.sin(t * (2.2 + (i % 7) * 0.6) + TWINKLE_PHASE[i]);
    const scaleLum = (1.06 + pulse * 0.16) * tw;
    const maxC = Math.max(pr, pg, pb, 1);
    const sc = maxC * scaleLum > 255 ? 255 / maxC : scaleLum;
    const isBright = tg > 0 || pw > 0.66;
    const sz = clamp((isBright ? 1.95 : 1.35 + pw * 0.55) * (0.9 + SIZE_JITTER[i] * 0.22), 1.15, 2.55);
    pushStarPoint(sx, sy, sz, sz, pr * sc, pg * sc, pb * sc, isBright);
  }

  flushStarBatch(ctx, outVis * 0.84, outVis * 1.0, 'lighter');
}

// ============================================================================
// 8. Act III (`66.65s – 74.05s`) — Execution Simulation Renderer
// ============================================================================
function drawContainmentCage3D(ctx, cx, cy, t, beat, rx, ry, rz, halfSize, alpha) {
  if (alpha <= 0.01) return;
  const s = halfSize;
  const verts = [
    [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
    [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s],
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const projV = verts.map(([vx, vy, vz]) => {
    const r = rotate3D(vx, vy, vz, rx, ry, rz);
    return project3D(r.x, r.y, r.z, cx, cy, 1080, 920);
  });

  ctx.save();
  ctx.strokeStyle = rgba('#56A8FF', 0.22 * alpha);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  for (const [a, b] of edges) {
    ctx.moveTo(projV[a].x, projV[a].y);
    ctx.lineTo(projV[b].x, projV[b].y);
  }
  ctx.stroke();

  // Inner subtle meridian ring
  ctx.strokeStyle = rgba('#8E6CFF', 0.16 * alpha);
  ctx.lineWidth = 0.9;
  for (let axis = 0; axis < 2; axis++) {
    ctx.beginPath();
    for (let k = 0; k <= 64; k++) {
      const ang = (k / 64) * TAU;
      const rad = s * 0.96;
      const px = axis === 0 ? Math.cos(ang) * rad : 0;
      const py = axis === 0 ? 0 : Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      const r = rotate3D(px, py, pz, rx, ry, rz);
      const p = project3D(r.x, r.y, r.z, cx, cy, 1080, 920);
      if (k === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  // Boundary-bounce ripple pings where storm arcs touch cube faces
  const pingPhase = (t * 2.166) % 1;
  const pingIdx = Math.floor(t * 2.166) % 8;
  const pv = projV[pingIdx];
  const pingA = (1 - pingPhase) * 0.34 * alpha * (0.65 + (beat?.pulse || 0) * 0.5);
  ctx.strokeStyle = rgba('#3CF2FF', pingA);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(pv.x, pv.y, 4 + pingPhase * 28, 0, TAU);
  ctx.stroke();

  ctx.restore();
}

function drawDrosteViewports(ctx, w, h, t, beat, vis) {
  if (vis <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const depthProgress = clamp((t - 70.23) / 3.25, 0, 1);
  const pulse = beat?.pulse || 0;

  ctx.save();
  ctx.font = `500 10px ${FONTS.mono}`;
  ctx.textBaseline = 'top';

  const count = 7;
  const topSafeY = 58;
  const botSafeY = h - 38;
  const maxSafeH = botSafeY - topSafeY;
  for (let i = 0; i < count; i++) {
    // Receding 16:9 optical frames pulling backward on Z, strictly clamped below top waveform header (`y0 >= 58`)!
    const baseDepth = 0.24 + (i / (count - 1)) * 0.68;
    const zScale = clamp(baseDepth * lerp(1.08, 0.86, depthProgress) + pulse * 0.012 * (1 - i / count), 0.16, 0.91);
    const fw = w * zScale;
    const fh = Math.min(h * zScale, maxSafeH);
    const x0 = cx - fw * 0.5;
    const y0 = clamp(cy - fh * 0.5, topSafeY, botSafeY - fh);
    const frameA = vis * lerp(0.11, 0.30, i / (count - 1));

    ctx.strokeStyle = rgba(i % 2 === 0 ? '#5C9BFF' : '#9672FF', frameA * 0.72);
    ctx.lineWidth = i === 0 || i === count - 1 ? 1.1 : 0.8;
    ctx.strokeRect(x0, y0, fw, fh);

    // Crisp corner brackets
    const bLen = clamp(18 * zScale, 7, 22);
    ctx.strokeStyle = rgba('#7CF0FF', frameA * 1.1);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    // TL
    ctx.moveTo(x0, y0 + bLen); ctx.lineTo(x0, y0); ctx.lineTo(x0 + bLen, y0);
    // TR
    ctx.moveTo(x0 + fw - bLen, y0); ctx.lineTo(x0 + fw, y0); ctx.lineTo(x0 + fw, y0 + bLen);
    // BL
    ctx.moveTo(x0, y0 + fh - bLen); ctx.lineTo(x0, y0 + fh); ctx.lineTo(x0 + bLen, y0 + fh);
    // BR
    ctx.moveTo(x0 + fw - bLen, y0 + fh); ctx.lineTo(x0 + fw, y0 + fh); ctx.lineTo(x0 + fw, y0 + fh - bLen);
    ctx.stroke();

    // Micro reticle tag [SIM_01]..[SIM_07]
    ctx.fillStyle = rgba('#82D8FF', frameA * 1.05);
    ctx.textAlign = 'left';
    ctx.fillText(`[SIM_0${i + 1}]`, x0 + 8, y0 + 7);
  }

  ctx.restore();
}

function drawAct3ColdTelemetry(ctx, w, h, t, beat, vis) {
  if (vis <= 0.01) return;
  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  const leftLines = [
    'BOUND_LOCK  : TRUE',
    `ENTROPY     : ${(2.418 + Math.sin(t * 3.1) * 0.14).toFixed(3)} bit`,
    'DIFF_PAIR   : CMRR 120dB',
    `RK4_DT      : 0.0038s`,
  ];
  const rightLines = [
    `SIM_DEPTH   : ${t < 70.23 ? '01' : '07'}`,
    `SIGMA / RHO : 10.0 / 28.0`,
    `SOLVER_RMS  : ${(0.42 + (beat?.rms || 0) * 0.48).toFixed(3)}`,
    'CONTAINMENT : ACTIVE',
  ];

  ctx.fillStyle = rgba('#789CE0', 0.27 * vis);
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

export function renderAct3ExecutionSim(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // 1. Pure #04040A darkroom void
  drawPureVoidBackdrop(ctx, w, h, t, 0.16, (t - 66.65) * 14, (t - 66.65) * -6);

  // 2. Bar 38 Downbeat (`68.39–68.56s`): 0.17s Register C Lithograph Impact Cut
  if (t >= 68.39 && t <= 68.56) {
    const plateA = smoothstep(68.39, 68.42, t) * (1 - smoothstep(68.52, 68.56, t));
    drawInvertedImpactPlate(ctx, w, h, {
      alpha: clamp(plateA * 1.15, 0, 1),
      headline: 'EXECUTI✦N',
      codeLeft: 'BAR_38 // SIM_LOOP',
      codeRight: 'CMRR = 120dB',
      accent: '#E82874',
    });
    return;
  }

  const cx = w * 0.5;
  const cy = h * 0.49;
  const pulse = beat?.pulse || 0;
  const lorenz = getLorenzCloud();

  // Dynamic camera choreography across Bars 37–40
  let rx; let ry; let rz; let stormScale;
  if (t < 68.39) {
    // Bar 37: Fast whip-pullback catching the CRT cut
    const p = easeOutCubic(clamp((t - 66.65) / 1.74, 0, 1));
    rx = lerp(0.55, 0.24, p);
    ry = lerp(-0.95, 0.42, p) + (t - 66.65) * 0.28;
    rz = lerp(-0.18, 0.04, p);
    stormScale = lerp(1.52, 1.06, p);
  } else if (t < 70.23) {
    // Bar 38: Steep angled orbital sweep
    const p = clamp((t - 68.56) / 1.67, 0, 1);
    rx = lerp(0.32, 0.56, easeInOutCubic(p));
    ry = 0.85 + (t - 68.56) * 0.72;
    rz = Math.sin(p * Math.PI) * 0.18;
    stormScale = lerp(1.14, 1.02, p) + pulse * 0.04;
  } else {
    // Bars 39–40: Dramatic backward zoom-out through 7 nested Droste viewports
    const p = clamp((t - 70.23) / 3.27, 0, 1);
    rx = lerp(0.56, 0.20, easeInOutCubic(p));
    ry = 2.05 + (t - 70.23) * 0.44;
    rz = Math.sin(t * 0.42) * 0.06;
    stormScale = lerp(1.02, 0.66, easeInOutCubic(p)) + pulse * 0.03;
  }

  // Conservation-of-Particles Split into Act IV (`73.50–74.05s`, 0.55s)
  const splitU = clamp((t - 73.50) / 0.55, 0, 1);
  const splitEase = easeInOutCubic(splitU);

  // Containment cage & Droste viewports dissolve cleanly on Bar 40 tail
  const cageVis = smoothstep(66.72, 67.20, t) * (1 - smoothstep(73.10, 73.65, t));
  drawContainmentCage3D(ctx, cx, cy, t, beat, rx * 0.85, ry * 0.65, rz, 335 * stormScale, cageVis);

  const drosteVis = smoothstep(70.23, 70.65, t) * (1 - smoothstep(73.25, 73.72, t));
  drawDrosteViewports(ctx, w, h, t, beat, drosteVis);

  const teleVis = smoothstep(66.85, 67.35, t) * (1 - smoothstep(72.95, 73.45, t));
  drawAct3ColdTelemetry(ctx, w, h, t, beat, teleVis);

  // Seamless CRT horizontal deflection line snap-open (`66.65–66.80s`)
  const snapU = clamp((t - 66.65) / 0.15, 0, 1);
  const snapOpen = easeOutCubic(snapU);

  // Target Act IV anchors for exact 74.05s particle-conservation lock!
  const offerPose = splitU > 0.001 ? compilePoseCloud(assets?.act4_offer_cloud) : null;
  const eggplant = splitU > 0.001 ? getEggplantCloud() : null;
  const offerAnchorX = 1584;
  const offerAnchorY = 1135;
  const offerScale = 1040;
  const eggCenterX = 968;
  const eggCenterY = 388;
  const eggScale = 0.84;

  beginStarBatch();
  const starFlares = [];

  for (let i = 0; i < LORENZ_COUNT; i++) {
    const rot = rotate3D(lorenz.x[i] * stormScale, lorenz.y[i] * stormScale, lorenz.z[i] * stormScale, rx, ry, rz);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 1020, 820);
    if (proj.scale <= 0.1) continue;

    // On 66.65–66.80s, points unfurl vertically from the white-cyan horizontal CRT beam at y = cy
    let sx = proj.x;
    let sy = lerp(cy + (SEED_A[i] - 0.5) * 3.0, proj.y, snapOpen);
    let pr = lerp(225, lorenz.r[i], snapOpen);
    let pg = lerp(248, lorenz.g[i], snapOpen);
    let pb = 255 * (1 - snapOpen) + lorenz.b[i] * snapOpen;
    let pw = lorenz.w[i];

    // 73.50–74.05s: Conservation-of-Particles Split into Two Organic Ribbons!
    if (splitU > 0.001) {
      const arch = Math.sin(splitEase * Math.PI);
      if (i < 12000 && offerPose) {
        // Primary cosmic ribbon sweeps rightward into act4_offer_cloud
        const pIdx = PERM_MORPH[i] % offerPose.count;
        const tx = offerAnchorX + offerPose.x[pIdx] * offerScale;
        const ty = offerAnchorY + offerPose.y[pIdx] * offerScale;
        const ribbonY = -120 * Math.sin(SEED_B[i] * Math.PI) * arch;
        sx = lerp(sx, tx, splitEase) + Math.cos(SEED_A[i] * TAU + t * 3.2) * 42 * arch;
        sy = lerp(sy, ty, splitEase) + ribbonY;
        pr = lerp(pr, offerPose.r[pIdx], splitEase);
        pg = lerp(pg, offerPose.g[pIdx], splitEase);
        pb = lerp(pb, offerPose.b[pIdx], splitEase);
        pw = lerp(pw, offerPose.w[pIdx], splitEase);
      } else if (eggplant) {
        // Inner luminous violet stream condenses directly above her cupped fingertips into the 3D eggplant
        const eIdx = (i - 12000) % eggplant.count;
        const eRot = rotate3D(eggplant.x[eIdx] * eggScale, eggplant.y[eIdx] * eggScale, eggplant.z[eIdx] * eggScale, 0.06, 0, 0);
        const eProj = project3D(eRot.x, eRot.y, eRot.z, eggCenterX, eggCenterY, 980, 780);
        sx = lerp(sx, eProj.x, splitEase) + Math.sin(SEED_C[i] * TAU + t * 4.0) * 54 * arch;
        sy = lerp(sy, eProj.y, splitEase) + Math.cos(SEED_C[i] * TAU + t * 3.2) * 38 * arch;
        pr = lerp(pr, eggplant.r[eIdx], splitEase);
        pg = lerp(pg, eggplant.g[eIdx], splitEase);
        pb = lerp(pb, eggplant.b[eIdx], splitEase);
        pw = lerp(pw, eggplant.w[eIdx], splitEase);
      }
    }

    if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

    const tw = 0.80 + 0.20 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const depthBoost = clamp(0.70 + (proj.scale - 0.65) * 0.72, 0.48, 1.24);
    const lift = 1.20 * tw * depthBoost;
    const maxC = Math.max(pr, pg, pb, 1);
    const sc = maxC * lift > 255 ? 255 / maxC : lift;

    const isBright = pw >= 0.72 || snapOpen < 0.4;
    const sz = clamp((isBright ? 1.15 + pw * 0.48 : 0.82 + pw * 0.34) * proj.scale * (0.85 + SIZE_JITTER[i] * 0.24), 0.78, 2.30);
    pushStarPoint(sx, sy, sz, sz, pr * sc, pg * sc, pb * sc, isBright);

    if (splitU < 0.75 && i % 247 === 0 && starFlares.length < 64) {
      starFlares.push({
        x: sx,
        y: sy,
        r: (4.0 + SEED_A[i] * 6.0) * clamp(proj.scale, 0.65, 1.35),
        col: lorenz.wing[i] ? '#96F4FF' : (i % 2 === 0 ? '#FFE290' : '#FF82C4'),
        a: (0.45 + 0.55 * Math.sin(t * 4.5 + i)) * (1 - splitU) * snapOpen,
      });
    }
  }

  flushStarBatch(ctx, 0.86, 0.99);

  // Sparkling mini ✦ flares inside Lorenz twin scroll cores
  if (starFlares.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < starFlares.length; k++) {
      const f = starFlares[k];
      if (f.a > 0.06) drawCrispCrossFlare(ctx, f.x, f.y, f.r, f.col, f.a * 0.82);
    }
    ctx.restore();
  }

  // Residual horizontal CRT beam snap-open flash (`66.65–66.80s`)
  if (snapU < 1.0) {
    const lineA = 1 - easeOutCubic(snapU);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, cy, w, cy);
    g.addColorStop(0, 'rgba(60, 242, 255, 0)');
    g.addColorStop(0.22, rgba('#3CF2FF', 0.55 * lineA));
    g.addColorStop(0.50, rgba('#FFFFFF', 0.95 * lineA));
    g.addColorStop(0.78, rgba('#3CF2FF', 0.55 * lineA));
    g.addColorStop(1, 'rgba(60, 242, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, cy - 2.5 * lineA, w, Math.max(1.2, 5.0 * lineA));
    stampGlow(ctx, cx, cy, 120 * (0.4 + snapU * 0.8), '#8EF8FF', 0.45 * lineA, true);
    ctx.restore();
  }
}

// ============================================================================
// 9. Act IV Stage 4D-2 Helpers (Floor Ripple, Reflection, Neon Condensation)
// ============================================================================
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
 * Draw Stage 4D-2 darkroom studio floor + touchdown concentric ripples + rippled flipped particle reflection
 */
function drawStage4DFloorAndReflection(ctx, w, h, t, beat, kneelPose, floorVis, rippleAge, reflAlpha, neonGlow) {
  if (floorVis <= 0.005) return;
  const worldHorizonY = 736;
  const femaleFloorY = 862;
  const femaleCenterX = 960;

  // 1. Studio floor plane gradient (identical coordinates & palette to Scene 5A!)
  ctx.save();
  ctx.globalAlpha = floorVis;
  const floorGrad = ctx.createLinearGradient(0, worldHorizonY - 24, 0, h + 160);
  floorGrad.addColorStop(0.0, 'rgba(4, 4, 10, 0)');
  floorGrad.addColorStop(0.14, 'rgba(9, 11, 22, 0.72)');
  floorGrad.addColorStop(0.45, 'rgba(6, 7, 15, 0.92)');
  floorGrad.addColorStop(1.0, 'rgba(3, 3, 8, 1)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-400, worldHorizonY - 24, w + 800, h - worldHorizonY + 320);

  // Subtle horizon sheen
  const seamGrad = ctx.createLinearGradient(160, worldHorizonY, w - 160, worldHorizonY);
  seamGrad.addColorStop(0, 'rgba(0,0,0,0)');
  seamGrad.addColorStop(0.32, rgba('#FF58AA', 0.055 + neonGlow * 0.065));
  seamGrad.addColorStop(0.68, rgba('#D874FF', 0.045 + neonGlow * 0.05));
  seamGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = seamGrad;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(160, worldHorizonY);
  ctx.lineTo(w - 160, worldHorizonY);
  ctx.stroke();

  // 2. Real-time vertically flipped rippled particle reflection below worldY = 862
  if (kneelPose && reflAlpha > 0.01) {
    const S = kneelPose.scene5aAnchor?.worldScaleFromCloud || 271.2444;
    beginStarBatch();
    for (let i = 0; i < kneelPose.count; i += 2) {
      const px = kneelPose.x[i];
      const py = kneelPose.y[i];
      const wx = femaleCenterX + px * S;
      const wy = femaleFloorY + (py - 1.0) * S;
      const dyAbove = femaleFloorY - wy;
      if (dyAbove < 0) continue;

      const reflY = femaleFloorY + dyAbove * 0.34;
      const falloff = Math.exp(-dyAbove / 210);
      if (falloff < 0.06) continue;

      const rippleX = Math.sin(dyAbove * 0.08 - t * 5.2) * (1.8 + dyAbove * 0.015);
      const pr = lerp(kneelPose.r[i], 255, neonGlow * 0.45) * falloff;
      const pg = lerp(kneelPose.g[i], 72, neonGlow * 0.45) * falloff;
      const pb = lerp(kneelPose.b[i], 186, neonGlow * 0.45) * falloff;
      pushStarPoint(wx + rippleX, reflY, 2.2, 1.35, pr, pg, pb, kneelPose.w[i] > 0.65);
    }
    flushStarBatch(ctx, reflAlpha * 0.32 * floorVis, reflAlpha * 0.46 * floorVis, 'lighter');
  }

  // 3. Expanding concentric magenta-violet optical touchdown ripple rings (`86.85–88.15s`)
  if (rippleAge > 0 && rippleAge < 1.45) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const age = rippleAge - rIdx * 0.22;
      if (age <= 0 || age > 1.15) continue;
      const p = easeOutCubic(clamp(age / 1.15, 0, 1));
      const rx = lerp(42, 420 + rIdx * 65, p);
      const ry = rx * 0.23;
      const ringA = (1 - p) * (1 - p) * (rIdx === 0 ? 0.62 : 0.38) * floorVis;
      ctx.strokeStyle = rgba(rIdx === 0 ? '#FF4CA8' : '#B472FF', ringA);
      ctx.lineWidth = lerp(2.4, 0.8, p);
      ctx.beginPath();
      ctx.ellipse(femaleCenterX, femaleFloorY - 2, rx, ry, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Soft magenta neon bounce pool on floor as contour lights up
  if (neonGlow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(femaleCenterX, femaleFloorY + 8);
    ctx.scale(1, 0.24);
    const rad = ctx.createRadialGradient(0, 0, 10, 0, 0, 380);
    rad.addColorStop(0, rgba('#FF3E9D', 0.20 * neonGlow * floorVis));
    rad.addColorStop(0.48, rgba('#D85CFF', 0.09 * neonGlow * floorVis));
    rad.addColorStop(1, 'rgba(216, 92, 255, 0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, 0, 380, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Contact shadow grounding knees/shins onto studio floor (matching Scene 5A)
  const shVis = smoothstep(87.35, 88.45, t) * floorVis;
  if (shVis > 0.01) {
    ctx.save();
    ctx.translate(femaleCenterX + 8, femaleFloorY - 6);
    ctx.scale(1, 26 / 178);
    const sg = ctx.createRadialGradient(0, 0, 16, 0, 0, 178);
    sg.addColorStop(0, `rgba(2, 2, 6, ${(0.88 * shVis).toFixed(3)})`);
    sg.addColorStop(0.6, `rgba(2, 2, 6, ${(0.45 * shVis).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(2, 2, 6, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, 178, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draw magnetized sparks spiralling onto `neon_female_contour` + condensing bent-glass neon tube
 */
function drawNeonContourCondensation(ctx, contour, femaleRect, t, beat, condenseU, tubeGlow, coolDownU) {
  if (!contour || !contour.segments || contour.segments.length === 0) return;
  const { x: x0, y: y0, w: drawW, h: drawH } = femaleRect;

  // 1. 1,800 magnetized stardust sparks spiralling inward onto contour polylines (`87.05–88.55s`)
  const sparkTargets = getContourSparkTargets(contour, 1800);
  if (sparkTargets && condenseU > 0.005 && coolDownU < 0.72) {
    const sparkFade = (1 - smoothstep(0.0, 0.72, coolDownU));
    beginStarBatch();
    for (let i = 0; i < sparkTargets.count; i++) {
      const localP = clamp((condenseU - sparkTargets.delay[i]) / (1 - 0.42), 0, 1);
      if (localP <= 0.005) continue;
      const easeP = easeOutCubic(localP);
      const tx = x0 + sparkTargets.u[i] * drawW;
      const ty = y0 + sparkTargets.v[i] * drawH;
      const spiralR = sparkTargets.orbitR[i] * (1 - easeP) * (1 - easeP * 0.4);
      const ang = sparkTargets.orbitAng[i] + (1 - easeP) * 3.8 + t * 0.8;
      const sx = tx + Math.cos(ang) * spiralR;
      const sy = ty + Math.sin(ang) * spiralR * 0.78;

      const isHot = localP > 0.86;
      const pr = isHot ? 255 : 244;
      const pg = isHot ? 186 : lerp(108, 62, easeP);
      const pb = isHot ? 236 : lerp(255, 165, easeP);
      const sz = isHot ? 1.85 : lerp(1.15, 1.7, easeP);
      pushStarPoint(sx, sy, sz, sz, pr, pg, pb, isHot || localP > 0.55);
    }
    flushStarBatch(ctx, 0.72 * sparkFade, 0.96 * sparkFade, 'lighter');
  }

  // 2. Condensing bent-glass neon tube:
  //    - Peaks cleanly around `88.45–88.62s`, then cools smoothly (`88.62–88.82s`) from `0.95 -> 0.06` warm violet-magenta ember
  //      locking into darkroom smoked borosilicate glass so Scene 5A's `88.82–88.85s` dark pause -> `88.86s` HV ballast crack-on has ZERO pop!
  const tubeSweep = easeInOutCubic(clamp((condenseU - 0.10) / 0.76, 0, 1));
  const unlitGlassVis = smoothstep(0.24, 0.88, condenseU);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Dark smoked borosilicate glass body (exact match to Scene 5A Layer 0 at t = 88.82s!)
  if (unlitGlassVis > 0.01) {
    const glassAlpha = clamp((0.68 - tubeGlow * 0.44) * unlitGlassVis, 0, 0.68);
    ctx.strokeStyle = `rgba(18, 20, 32, ${glassAlpha.toFixed(3)})`;
    ctx.lineWidth = 4.6;
    for (const seg of contour.segments) {
      traceSegmentPath(ctx, seg.pts, x0, y0, drawW, drawH, tubeSweep);
      ctx.stroke();
    }
    const specAlpha = clamp(0.062 * unlitGlassVis * (1 - tubeGlow * 0.65), 0, 0.12);
    ctx.strokeStyle = `rgba(165, 185, 228, ${specAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.0;
    for (const seg of contour.segments) {
      traceSegmentPath(ctx, seg.pts, x0 - 1.1, y0 - 1.1, drawW, drawH, tubeSweep);
      ctx.stroke();
    }
  }

  // Condensing magenta plasma corona -> ember violet-magenta cool-down along the glass contour
  if (tubeGlow > 0.012 && tubeSweep > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ember = coolDownU > 0.25;
    const outerCol = ember ? '#8A227A' : '#D92682';
    const midCol = ember ? '#C8348E' : '#FF3E9D';
    const bodyCol = ember ? '#E468B4' : '#FF98CC';
    const coreCol = ember ? '#F4B8DC' : '#FFE8F4';
    const layers = [
      { lw: 12.0, blur: 34, col: outerCol, a: 0.18 * tubeGlow },
      { lw: 6.8, blur: 15, col: midCol, a: 0.36 * tubeGlow },
      { lw: 3.6, blur: 4, col: bodyCol, a: 0.72 * tubeGlow },
      { lw: 1.6, blur: 1, col: coreCol, a: 0.88 * tubeGlow * (1 - coolDownU * 0.45) },
    ];
    for (const L of layers) {
      ctx.shadowBlur = L.blur;
      ctx.shadowColor = rgba(L.col, clamp(L.a * 1.3, 0, 0.92));
      ctx.strokeStyle = rgba(L.col, clamp(L.a, 0, 1));
      ctx.lineWidth = L.lw;
      for (let si = 0; si < contour.segments.length; si++) {
        const segSweep = clamp(tubeSweep * 1.15 - si * 0.04, 0, 1);
        const tip = traceSegmentPath(ctx, contour.segments[si].pts, x0, y0, drawW, drawH, segSweep);
        if (tip) ctx.stroke();
      }
    }
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.restore();
  }

  // Rounded silicone electrode sleeves + tiny pre-ignition HV corona sparks
  if (unlitGlassVis > 0.15) {
    const capVis = clamp(unlitGlassVis * 0.88, 0, 0.95);
    for (let si = 0; si < contour.segments.length; si++) {
      const seg = contour.segments[si];
      const caps = [seg.startCap, seg.endCap];
      for (let ci = 0; ci < caps.length; ci++) {
        const cap = caps[ci];
        if (!cap) continue;
        const cx = x0 + cap.x * drawW;
        const cy = y0 + cap.y * drawH;
        const ang = Math.atan2(cap.ty * drawH, cap.tx * drawW);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        traceCapsulePath(ctx, -2.6, -2.3, 7.4, 4.6, 2.2);
        ctx.fillStyle = `rgba(10, 11, 17, ${(0.95 * capVis).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(138, 156, 196, ${(0.28 * capVis).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-1.0, -1.55);
        ctx.lineTo(3.2, -1.55);
        ctx.stroke();
        ctx.restore();

        // Tiny pre-ignition HV corona sparks near 88.00–88.78s (charging the ballast)
        if (t >= 88.00 && t < 88.79) {
          const sparkPulse = Math.pow(Math.max(0, Math.sin(t * 24.0 + si * 2.1 + ci * 1.3)), 6);
          if (sparkPulse > 0.25) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            drawStarSpark(ctx, cx, cy, 5 + sparkPulse * 8, '#FFE6F4', sparkPulse * 0.62 * (1 - coolDownU * 0.55), si * 0.7);
            ctx.restore();
          }
        }
      }
    }
  }

  ctx.restore();
}

// ============================================================================
// 10. Act IV (`74.05s – 88.82s`) — Master 5-Image Storyboard Renderer
// ============================================================================
export function renderAct4StardustOffering(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // 1. Pure #04040A darkroom void + subtle floating deep-space stardust
  const voidDust = t < 86.50 ? 0.16 : lerp(0.16, 0.08, smoothstep(86.50, 88.40, t));
  drawPureVoidBackdrop(ctx, w, h, t, voidDust, (t - 74.05) * -6, (t - 74.05) * -4);

  const offerPose = compilePoseCloud(assets?.act4_offer_cloud);
  const claspPose = compilePoseCloud(assets?.act4_clasp_cloud);
  const kneelPose = compilePoseCloud(assets?.act4_kneel_cloud);
  const portrait = compilePortraitCloud(assets?.gemini_portrait);
  const eggplant = getEggplantCloud();
  const tomato = getTomatoCloud();

  const pulse = beat?.pulse || 0;
  const breatheY = Math.sin(t * 2.4) * 3.5 - pulse * 2.4;

  // Shared right-side waist-up hero framing (Shots 4A, 4B, 4C-1) — crisp black void clearance from left lyrics!
  const rightAnchorX = 1584;
  const rightAnchorY = 1135;
  const rightScale = 1040;

  // Centered weightless full-body framing (Shot 4C-2: boots stay cleanly at y ~ 900, 62px above lyric band!)
  const centerAnchorX = 960;
  const centerAnchorY = 485;
  const centerScale = 415;

  // ==========================================================================
  // STAGE 4A (`74.05 – 77.68s`) — Eggplant Offering (User Image 1)
  // ==========================================================================
  if (t < 77.68) {
    const crys = clamp((t - 74.05) / 0.32, 0, 1);
    const palmAnchor = offerPose?.palmsAnchor || { x: -0.4109, y: -0.6131 };
    const palmScreen = {
      x: rightAnchorX + palmAnchor.x * rightScale,
      y: rightAnchorY + palmAnchor.y * rightScale + breatheY,
    };

    // Floating 3D Stardust Eggplant lifted with clean glowing air gap above her cupped fingertips
    const eggBob = Math.sin((t - 74.05) * 2.6) * 11;
    renderFloatingStardustFruit(ctx, eggplant, eggplant, 0, w, h, t, beat, {
      cx: 968,
      cy: 388 + eggBob,
      scale: 0.84,
      rx: 0.06 + Math.sin(t * 0.72) * 0.07,
      ry: Math.sin((t - 74.05) * 0.92) * 0.36,
      rz: 0,
      crystallize: crys,
      alpha: 1.0,
      palmScreen,
      filamentHex: '#A672FF',
      sparkHex: '#F4ECFF',
    });

    // Right-side 24,000-pt particle Gemini-chan (+18% rim & cupped hand highlight pop!)
    renderStardustCharacter(ctx, offerPose, w, h, t, beat, {
      anchorX: rightAnchorX,
      anchorY: rightAnchorY,
      scale: rightScale,
      breatheY,
      lumLift: 1.38,
      satBoost: 1.40,
      rimBoost: 0.24,
      handHighlight: 0.42,
      eyeGlow: 1.05,
      flareAlpha: 1.0,
      drawOcclusion: true,
    });
    return;
  }

  // ==========================================================================
  // STAGE 4B (`77.68 – 81.35s`) — Tomato Offering (User Image 2)
  // ==========================================================================
  if (t < 81.35) {
    const popU = clamp((t - 77.68) / 0.32, 0, 1);
    const morphEased = easeInOutCubic(popU);

    // Subtle playful beat-locked palm-lift bounce right on 77.68s so she visibly conjures the tomato!
    const bounceDt = t - 77.68;
    const conjLift = -Math.sin(clamp(bounceDt / 0.42, 0, 1) * Math.PI) * 14 * Math.exp(-bounceDt * 2.2);
    const curBreatheY = breatheY + conjLift;

    const palmAnchor = offerPose?.palmsAnchor || { x: -0.4109, y: -0.6131 };
    const palmScreen = {
      x: rightAnchorX + palmAnchor.x * rightScale,
      y: rightAnchorY + palmAnchor.y * rightScale + curBreatheY,
    };

    // Expanding crimson-gold spark ring right above her palms on the 77.68s pop
    if (bounceDt < 0.65) {
      const rp = easeOutCubic(clamp(bounceDt / 0.65, 0, 1));
      const ringA = (1 - rp) * (1 - rp) * 0.72;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#FF5270', ringA);
      ctx.lineWidth = lerp(2.8, 0.8, rp);
      ctx.beginPath();
      ctx.arc(968, 392, lerp(28, 250, rp), 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = rgba('#FFD478', ringA * 0.72);
      ctx.lineWidth = lerp(1.6, 0.5, rp);
      ctx.beginPath();
      ctx.arc(968, 392, lerp(16, 195, rp), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Swirl-pop Eggplant -> 7,000-pt 3D Stardust Tomato (lifted with clean glowing air gap above top fingertip!)
    const tomBob = Math.sin((t - 77.68) * 2.7) * 10;
    const rx = lerp(0.06 + Math.sin(t * 0.72) * 0.07, 0.24 + Math.sin(t * 0.78) * 0.06, morphEased);
    const ry = Math.sin((t - 77.68) * 0.92) * 0.34;
    renderFloatingStardustFruit(ctx, eggplant, tomato, morphEased, w, h, t, beat, {
      cx: 968,
      cy: 392 + tomBob,
      scale: 0.83,
      rx,
      ry,
      rz: 0,
      swirl: 145,
      crystallize: 1.0,
      alpha: 1.0,
      palmScreen,
      filamentHex: '#FF6B82',
      sparkHex: '#FFE4A8',
    });

    // Right-side 24,000-pt particle Gemini-chan warmly anchored with subtle lean (+18% rim & cupped hand pop!)
    renderStardustCharacter(ctx, offerPose, w, h, t, beat, {
      anchorX: rightAnchorX - Math.sin(clamp(bounceDt / 0.55, 0, 1) * Math.PI) * 8,
      anchorY: rightAnchorY,
      scale: rightScale,
      breatheY: curBreatheY,
      lumLift: 1.38,
      satBoost: 1.40,
      rimBoost: 0.24,
      handHighlight: 0.42,
      eyeGlow: 1.05,
      flareAlpha: 1.0,
      drawOcclusion: true,
    });
    return;
  }

  // ==========================================================================
  // STAGE 4C (`81.35 – 85.00s`) — Clasped Hands + Cat-Ear Nebula -> Centered Full-Body Halo
  //   - 4C-1 (`81.35–83.16s`): User Image 3 (Right close-up clasped hands + left diagonal cat nebula wake)
  //   - 4C-2 (`83.16–85.00s`): User Image 4 (Pullback to dead-center full-body floating + giant occluded cat-ear halo!)
  // ==========================================================================
  if (t < 85.00) {
    const morphClaspU = clamp((t - 81.35) / 0.43, 0, 1);
    const burstTomatoU = clamp((t - 81.35) / 0.70, 0, 1);
    const pullbackU = easeInOutCubic(clamp((t - 83.16) / 0.99, 0, 1));

    // 1. Background cat-ear nebula wake (`81.55–85.00s`)
    //    Sweeps diagonally on the left in 4C-1 (<= 34% lum) -> settles symmetrically behind centered head in 4C-2 (<= 32% lum)
    const wakeFadeIn = smoothstep(81.55, 82.25, t);
    if (wakeFadeIn > 0.005) {
      const haloCx = lerp(w * 0.34, w * 0.50, pullbackU);
      const haloCy = lerp(h * 0.45, h * 0.43, pullbackU);
      const haloScale = lerp(505, 650, pullbackU);
      const haloTilt = lerp(-0.16, 0.0, pullbackU);
      const haloAlpha = wakeFadeIn * lerp(0.52, 0.44, pullbackU);
      renderPortraitNebulaHalo(ctx, portrait, w, h, t, beat, {
        cx: haloCx,
        cy: haloCy,
        scaleXY: haloScale,
        tiltRad: haloTilt,
        alpha: haloAlpha,
        purrAmp: 1.0,
      });
    }

    // 2. Bursting tomato ribbon sweeping leftward into the nebula (`81.35–82.05s`)
    if (burstTomatoU < 1.0) {
      renderFloatingStardustFruit(ctx, tomato, tomato, 0, w, h, t, beat, {
        cx: 968,
        cy: 392,
        scale: 0.83,
        rx: 0.24,
        ry: 0.15,
        explodeOut: burstTomatoU,
        alpha: 1.0,
      });
    }

    // 3. Foreground 24,000-pt character:
    //    - `81.35–81.78s`: Shuffled organic morph `act4_offer_cloud` -> `act4_clasp_cloud` on the right
    //    - `81.78–83.16s`: Settled right-side close-up `act4_clasp_cloud` (closed eyes + rosy blush + occlusion!)
    //    - `83.16–85.00s`: Smooth pullback to dead-center full-body weightless floating (`act4_clasp_cloud` strictly occluding the giant halo behind her!)
    if (morphClaspU < 1.0) {
      const geom = { anchorX: rightAnchorX, anchorY: rightAnchorY, scale: rightScale, breatheY };
      renderStardustCharacterMorph(ctx, offerPose, claspPose, w, h, t, beat, morphClaspU, geom, geom, {
        curlAmp: 42,
        perm: PERM_MORPH,
        occlusionAlphaA: 1 - morphClaspU,
        occlusionAlphaB: morphClaspU,
      });
    } else {
      const curX = lerp(rightAnchorX, centerAnchorX, pullbackU);
      const curY = lerp(rightAnchorY, centerAnchorY, pullbackU);
      const curScale = lerp(rightScale, centerScale, pullbackU);
      const floatHeave = Math.sin(t * 2.15) * lerp(3.5, 9.5, pullbackU) - pulse * 2.2;

      renderStardustCharacter(ctx, claspPose, w, h, t, beat, {
        anchorX: curX,
        anchorY: curY,
        scale: curScale,
        breatheY: floatHeave,
        lumLift: 1.38,
        satBoost: 1.40,
        rimBoost: 0.22,
        eyeGlow: 0,
        blushGlow: lerp(1.0, 0.72, pullbackU),
        flareAlpha: 1.0,
        drawOcclusion: true,
        occlusionAlpha: 1.0,
        driftAmp: lerp(3.2, 2.4, pullbackU),
      });
    }
    return;
  }

  // ==========================================================================
  // STAGE 4D (`85.00 – 88.82s`) — Serene Descent -> Brisk Silk Morph -> Neon Condensation & Pre-Strike Cool-Down!
  //   - 4D-0 (`85.00–85.85s`): Crisp `act4_clasp_cloud` descends serenely while giant background halo expands & dissolves upward!
  //   - 4D-1 (`85.85–86.80s`, 0.95s): Upper-body-locked, silk-trailing 2D-coherent morph into `act4_kneel_cloud` locked 1:1 to Scene 5A!
  //   - 4D-2 (`86.80–88.82s`): Floor touchdown ripple + glossy flipped reflection + 1,800 magnetized sparks -> peak neon at `88.45–88.62s` -> smooth 0.20s filament cool-down (`88.62–88.82s`) into Scene 5A's `88.82–88.85s` dark pause!
  // ==========================================================================
  const S_WORLD = kneelPose?.scene5aAnchor?.worldScaleFromCloud || 271.2444; // 271.2444 exact!
  const camPushU = easeInOutCubic(clamp((t - 85.55) / 1.25, 0, 1));
  const camZoom = lerp(1.00, 1.48, camPushU);
  const camTargetX = 960;
  const camTargetY = lerp(540, 672, camPushU);

  const kneelScreenX = 960 + (960 - camTargetX) * camZoom;
  const kneelScreenY = 540 + (862 - S_WORLD - camTargetY) * camZoom;
  const kneelScreenScale = S_WORLD * camZoom;

  // 1. Dissolving cat-ear portrait halo (`85.00–86.35s`)
  const haloDissolve = clamp((t - 85.00) / 1.35, 0, 1);
  if (haloDissolve < 1.0) {
    renderPortraitNebulaHalo(ctx, portrait, w, h, t, beat, {
      cx: w * 0.50,
      cy: h * 0.43,
      scaleXY: 650,
      tiltRad: 0,
      alpha: 0.44,
      purrAmp: 1 - haloDissolve,
      dissolve: haloDissolve,
    });
  }

  // 2. Stage 4D-2 World-Space Camera Layer (Studio Floor + Touchdown Ripple + Reflection + Neon Tube Condensation)
  const floorVis = smoothstep(86.45, 86.95, t);
  const rippleAge = t - 86.80;
  const condenseU = clamp((t - 87.05) / 1.40, 0, 1);
  // Peak neon cleanly at `88.45–88.62s`, then cool down smoothly across `88.62–88.82s` (`0.20s`) to `0.06` ember!
  const coolDownU = clamp((t - 88.62) / 0.20, 0, 1);
  const coolDownEase = easeInOutCubic(coolDownU);
  const tubeBuild = smoothstep(0.14, 0.88, condenseU);
  const tubeGlow = clamp(tubeBuild * lerp(0.96, 0.06, coolDownEase), 0, 0.98);
  const handoffSolidU = clamp((t - 88.20) / 0.48, 0, 1);

  // Exact Scene 5A `femaleRect` in world space
  const femaleScale = 0.612;
  const femaleRect = {
    x: 960 - 290 * femaleScale,
    y: 862 - 871 * femaleScale,
    w: 576 * femaleScale,
    h: 1024 * femaleScale,
  };

  if (floorVis > 0.005) {
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-camTargetX, -camTargetY);

    const reflAlpha = smoothstep(86.78, 87.22, t) * lerp(1.0, 0.04, coolDownEase);
    drawStage4DFloorAndReflection(ctx, w, h, t, beat, kneelPose, floorVis, rippleAge, reflAlpha, tubeGlow);

    // Draw neon contour BEHIND foreground figure (exact Scene 5A layer order!)
    if (condenseU > 0.004) {
      drawNeonContourCondensation(ctx, assets?.neon_female_contour, femaleRect, t, beat, condenseU, tubeGlow, coolDownEase);
    }
    ctx.restore();
  }

  // 3. Foreground Character:
  //    - `85.00–85.85s`: Crisp recognizable `act4_clasp_cloud` descending serenely under awakening gravity
  //    - `85.85–86.80s` (`0.95s`): Brisk, upper-body-locked silk-trailing morph into `act4_kneel_cloud`
  //    - `86.80–88.82s`: Kneeling `act4_kneel_cloud` locked 1:1 to Scene 5A -> condenses into velvety darkroom silhouette matching Scene 5A `t = 88.82s`!
  if (t < 85.85) {
    const glideU = easeInOutCubic(clamp((t - 85.00) / 0.85, 0, 1));
    const preHover = Math.sin(t * 2.15) * 9.5 * (1 - glideU);
    renderStardustCharacter(ctx, claspPose, w, h, t, beat, {
      anchorX: centerAnchorX,
      anchorY: lerp(centerAnchorY, centerAnchorY + 46, glideU),
      scale: lerp(centerScale, centerScale + 26, glideU),
      breatheY: preHover,
      lumLift: 1.38,
      satBoost: 1.40,
      rimBoost: 0.22,
      eyeGlow: 0,
      blushGlow: 0.70,
      flareAlpha: 1.0,
      drawOcclusion: true,
      occlusionAlpha: 1.0,
      driftAmp: 2.2,
    });
  } else if (t < 86.80) {
    const descendMorphU = clamp((t - 85.85) / 0.95, 0, 1);
    const geomA = {
      anchorX: centerAnchorX,
      anchorY: centerAnchorY + 46,
      scale: centerScale + 26,
      breatheY: 0,
    };
    const geomB = {
      anchorX: kneelScreenX,
      anchorY: kneelScreenY,
      scale: kneelScreenScale,
      breatheY: 0,
    };
    renderStardustCharacterMorph(ctx, claspPose, kneelPose, w, h, t, beat, descendMorphU, geomA, geomB, {
      curlAmp: 22,
      perm: PERM_MORPH_2,
      bandCoherent: true,
      occlusionAlphaA: (1 - descendMorphU) * 0.92,
      occlusionAlphaB: descendMorphU * 0.95,
    });
  } else {
    // Settle micro-recoil right on touchdown (`86.80–87.22s`), then dead-still 0.00px lock into Scene 5A!
    const touchDt = Math.max(0, t - 86.80);
    const touchBounce = touchDt < 0.42 ? Math.sin(touchDt * Math.PI / 0.42) * 4.2 * Math.exp(-touchDt * 4.8) : 0;

    // Smooth condensation from luminous stardust interior -> Scene 5A darkroom-shadowed solid silhouette (`88.20–88.68s`)
    const stardustVis = 1 - smoothstep(0.05, 0.95, handoffSolidU);
    const solidDarkVis = smoothstep(0.0, 0.80, handoffSolidU);

    // Darkroom solid silhouette (exact Scene 5A `femaleRect` + camera transform -> 0.02px alignment!)
    if (solidDarkVis > 0.01) {
      const darkSprite = getDarkroomFemaleSilhouette(assets?.neon_gemini_female_img);
      if (darkSprite) {
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-camTargetX, -camTargetY);
        ctx.globalAlpha = clamp(solidDarkVis, 0, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(darkSprite, femaleRect.x, femaleRect.y, femaleRect.w, femaleRect.h);
        ctx.restore();
      } else {
        drawCloudOcclusionMask(ctx, kneelPose, kneelScreenX, kneelScreenY, kneelScreenScale, touchBounce, solidDarkVis);
      }
    }

    // Luminous kneeling stardust interior fading cleanly into the physical darkroom silhouette
    if (stardustVis > 0.01) {
      renderStardustCharacter(ctx, kneelPose, w, h, t, beat, {
        anchorX: kneelScreenX,
        anchorY: kneelScreenY,
        scale: kneelScreenScale,
        breatheY: touchBounce,
        alpha: stardustVis,
        lumLift: 1.28,
        eyeGlow: 0,
        blushGlow: 0.45 * stardustVis,
        flareAlpha: 0.90 * stardustVis,
        drawOcclusion: solidDarkVis < 0.85,
        occlusionAlpha: (1 - solidDarkVis) * 0.95,
        driftAmp: 1.8 * stardustVis,
        dimCoreRatio: lerp(1.0, 0.50, handoffSolidU),
      });
    }
  }
}
