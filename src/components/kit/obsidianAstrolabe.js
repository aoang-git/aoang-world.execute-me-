/**
 * Final Synthesis Act I Engine (`黑曜星穹 · 光学星轨与纯粒子金沙雕像`) — `00:00.00 – 29.74s`
 *
 * 100% pure deterministic function of `state.t` (ZERO Math.random(), ZERO mutable cross-frame state,
 * ZERO Canvas2D shadowBlur, ZERO pasted raster photos, 4K resolution-independent scaling from 1920×1080).
 *
 * Architecture:
 *   1. Museum-Grade Obsidian Darkroom Depth Backdrop (`00:00 – 29.74s`):
 *      - Multi-stop obsidian-indigo radial ambient depth (`#0D0920` -> `#060512` -> `#020207`),
 *      - Subtle far-horizon atmospheric haze band + glossy wet obsidian floor specular plane with
 *        soft vertically-flipped silhouette/star mirror reflections & beat concentric ripples,
 *      - Sparse 3-layer darkroom depth motes (`alpha 0.04–0.14`, upward-drifting micro dots — ZERO dashes!).
 *   2. Shot 1 (`00:00.00 – 06.10s`) — Exact Restoration of Iconic UI-Free Gilded-Obsidian Galaxy Opening:
 *      - `00:00 – 02.60s`: Diagonal Milky-Way golden-amethyst stardust gather condensing boots-upward into
 *        monumental full-height `scene1_walk_cloud` (`~78%` height, low-rising camera),
 *      - Exact velvet-obsidian core (`source-over`) + antique champagne-gold & amethyst rim highlights +
 *        pinpoint `✦` hair/skirt glints + `4.00s` directional champagne-gold rim-light wave,
 *      - ONE whisper-thin (`0.85–1.05px`) horizontal-tilted 3D orbital ellipse encircling her waist/knees
 *        with ONE crisp champagne-gold star `✦` & tapered stardust micro-tail (ZERO UI clutter!).
 *   3. Shots 2–4 (`06.10 – 29.74s`) — Vast Widescreen 3D Optical Light-Arcs × Gyroscopic Inertial Homing:
 *      - At `06.10s`, Shot 1's lone ellipse awakens & splits into 4 vast razor-thin (`0.7–2.2px`) 3D optical
 *        champagne-gold & royal-violet light-arcs with radial Vernier micro-ticks & orbiting star glints,
 *      - Heavy horological inertial acceleration -> long silky deceleration -> `~1.2°` damped settle into
 *        WIDE-OPEN, 100% FACE-CLEAR framing on every hold (`8.15s`, `12.85s`, `18.40s`) — ZERO beat-jitter,
 *        ZERO foreground arcs cutting across her face/eyes/chest, ZERO thick brass pipes,
 *      - Strictly the 4 canonical silhouettes (`walk`, `point`, `squat`, `chair` — ZERO `stardust_sprint`),
 *        hollow 3D orbital silk ribbons/rings during all morphs (ZERO white cotton balls!),
 *        jewel-like heterochromatic eyes (`source-over` gemstone core + pinpoint `✦`),
 *      - Clean `27.07 – 29.74s` handoff: arcs fade to `0` by `28.55s`, stardust folds into one hollow
 *        tilted emerald-gold ring contracting to exact `(0.5w, 0.5h)` emerald phosphor dot at `29.74s`.
 */

import { rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';
import { drawStarGlyphWord } from './mocapStage.js';
import { drawCrispCrossFlare } from './stardustMorph.js';

const MAX_PTS = 24000;
const BUCKET_COUNT = 4096;
const DEG2RAD = Math.PI / 180;
const HERO_CY = 0.0;

// -----------------------------------------------------------------------------
// 1. Pre-baked 12-bit RGB LUT (4,096 buckets) & Deterministic Per-Particle Seeds
// -----------------------------------------------------------------------------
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

const SEED_A = new Float32Array(MAX_PTS);
const SEED_B = new Float32Array(MAX_PTS);
const SEED_C = new Float32Array(MAX_PTS);
const SEED_D = new Float32Array(MAX_PTS);
const SEED_E = new Float32Array(MAX_PTS);
const GAUSS_X = new Float32Array(MAX_PTS);
const GAUSS_Y = new Float32Array(MAX_PTS);
const GAUSS_Z = new Float32Array(MAX_PTS);
const SIZE_JITTER = new Float32Array(MAX_PTS);
const TWINKLE_FREQ = new Float32Array(MAX_PTS);
const TWINKLE_PHASE = new Float32Array(MAX_PTS);
const PERM_12 = new Int32Array(MAX_PTS);
const PERM_23 = new Int32Array(MAX_PTS);
const PERM_34 = new Int32Array(MAX_PTS);

for (let i = 0; i < MAX_PTS; i++) {
  const u1 = Math.max(1e-6, hash1D(i, 4101));
  const u2 = hash1D(i, 4111);
  const u3 = Math.max(1e-6, hash1D(i, 4127));
  const u4 = hash1D(i, 4139);
  SEED_A[i] = u1;
  SEED_B[i] = u2;
  SEED_C[i] = u3;
  SEED_D[i] = u4;
  SEED_E[i] = hash1D(i, 4153);

  const r1 = Math.min(2.5, Math.sqrt(-2 * Math.log(u1)));
  const r2 = Math.min(2.5, Math.sqrt(-2 * Math.log(u3)));
  GAUSS_X[i] = r1 * Math.cos(u2 * TAU);
  GAUSS_Y[i] = r1 * Math.sin(u2 * TAU);
  GAUSS_Z[i] = r2 * Math.cos(u4 * TAU);

  const sv = hash1D(i, 4157);
  SIZE_JITTER[i] = sv > 0.972 ? 1.72 : sv > 0.80 ? 1.22 : 0.72 + sv * 0.42;
  TWINKLE_FREQ[i] = 2.0 + hash1D(i, 4159) * 4.6;
  TWINKLE_PHASE[i] = hash1D(i, 4177) * TAU;
  PERM_12[i] = i;
  PERM_23[i] = i;
  PERM_34[i] = i;
}

function deterministicShuffle(arr, salt) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(hash1D(i, salt) * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}
deterministicShuffle(PERM_12, 73121);
deterministicShuffle(PERM_23, 81203);
deterministicShuffle(PERM_34, 91457);

// 3-Layer Ultra-Subtle Darkroom Depth Motes (Far stars + Mid upward dust + Faint peripheral bokeh)
const BG_STAR_COUNT = 220;
const BG_X = new Float32Array(BG_STAR_COUNT);
const BG_Y = new Float32Array(BG_STAR_COUNT);
const BG_Z = new Float32Array(BG_STAR_COUNT);
const BG_SZ = new Float32Array(BG_STAR_COUNT);
const BG_PH = new Float32Array(BG_STAR_COUNT);
const BG_TINT = new Uint8Array(BG_STAR_COUNT);
const BG_TINT_HEX = ['#F2D08C', '#A682F5', '#EDE4FF'];

for (let i = 0; i < BG_STAR_COUNT; i++) {
  const theta = hash1D(i, 1201) * TAU;
  const phi = (hash1D(i, 1213) - 0.5) * Math.PI * 0.68;
  const rad = 14.0 + hash1D(i, 1223) * 14.0;
  BG_X[i] = Math.cos(phi) * Math.cos(theta) * rad;
  BG_Y[i] = Math.sin(phi) * rad;
  BG_Z[i] = Math.cos(phi) * Math.sin(theta) * rad;
  BG_SZ[i] = 0.65 + hash1D(i, 1231) * 1.15;
  BG_PH[i] = hash1D(i, 1237) * TAU;
  BG_TINT[i] = hash1D(i, 1249) < 0.56 ? 0 : hash1D(i, 1259) < 0.72 ? 1 : 2;
}

const DUST_COUNT = 110;
const DUST_X = new Float32Array(DUST_COUNT);
const DUST_Y = new Float32Array(DUST_COUNT);
const DUST_Z = new Float32Array(DUST_COUNT);
const DUST_SZ = new Float32Array(DUST_COUNT);
const DUST_SPD = new Float32Array(DUST_COUNT);
const DUST_PH = new Float32Array(DUST_COUNT);
const DUST_COL = new Uint8Array(DUST_COUNT);
const DUST_HEX = ['#FFE5A3', '#E9BA66', '#B288FF', '#FFF3D8'];

for (let i = 0; i < DUST_COUNT; i++) {
  const ang = hash1D(i, 5101) * TAU;
  const rad = 1.15 + hash1D(i, 5113) * 3.85;
  DUST_X[i] = Math.cos(ang) * rad * 1.30;
  DUST_Y[i] = (hash1D(i, 5119) - 0.5) * 4.2;
  DUST_Z[i] = Math.sin(ang) * rad * 0.85;
  DUST_SZ[i] = 0.70 + hash1D(i, 5147) * 1.10;
  DUST_SPD[i] = 0.036 + hash1D(i, 5153) * 0.052;
  DUST_PH[i] = hash1D(i, 5167) * TAU;
  DUST_COL[i] = i % DUST_HEX.length;
}

const FG_MOTE_COUNT = 14;
const FG_X = new Float32Array(FG_MOTE_COUNT);
const FG_Y = new Float32Array(FG_MOTE_COUNT);
const FG_Z = new Float32Array(FG_MOTE_COUNT);
const FG_R = new Float32Array(FG_MOTE_COUNT);
const FG_PH = new Float32Array(FG_MOTE_COUNT);
const FG_COL = new Uint8Array(FG_MOTE_COUNT);
const FG_HEX = ['#9A78F0', '#E9BA66', '#B896FF'];

for (let i = 0; i < FG_MOTE_COUNT; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  FG_X[i] = side * (1.85 + hash1D(i, 6203) * 2.10);
  FG_Y[i] = (hash1D(i, 6211) - 0.5) * 2.8;
  FG_Z[i] = -2.2 + hash1D(i, 6217) * 1.6;
  FG_R[i] = 14 + hash1D(i, 6221) * 18;
  FG_PH[i] = hash1D(i, 6229) * TAU;
  FG_COL[i] = i % FG_HEX.length;
}

// Reusable per-frame TypedArray scratch buffers (ZERO per-frame heap allocations)
const SCR_X = new Float32Array(MAX_PTS);
const SCR_Y = new Float32Array(MAX_PTS);
const SCR_SZ = new Float32Array(MAX_PTS);
const SCR_REF_X = new Float32Array(MAX_PTS);
const SCR_REF_Y = new Float32Array(MAX_PTS);
const SCR_REF_SZ = new Float32Array(MAX_PTS);

const HEAD_CORE = new Int32Array(BUCKET_COUNT);
const HEAD_RIM = new Int32Array(BUCKET_COUNT);
const HEAD_EYE = new Int32Array(BUCKET_COUNT);
const HEAD_HOT = new Int32Array(BUCKET_COUNT);
const HEAD_REF = new Int32Array(BUCKET_COUNT);

const NEXT_CORE = new Int32Array(MAX_PTS);
const NEXT_RIM = new Int32Array(MAX_PTS);
const NEXT_EYE = new Int32Array(MAX_PTS);
const NEXT_HOT = new Int32Array(MAX_PTS);
const NEXT_REF = new Int32Array(MAX_PTS);

const ACTIVE_CORE = new Int32Array(BUCKET_COUNT);
const ACTIVE_RIM = new Int32Array(BUCKET_COUNT);
const ACTIVE_EYE = new Int32Array(BUCKET_COUNT);
const ACTIVE_HOT = new Int32Array(BUCKET_COUNT);
const ACTIVE_REF = new Int32Array(BUCKET_COUNT);

const FLARE_MAX = 72;
const FLARE_X = new Float32Array(FLARE_MAX);
const FLARE_Y = new Float32Array(FLARE_MAX);
const FLARE_R = new Float32Array(FLARE_MAX);
const FLARE_A = new Float32Array(FLARE_MAX);
const FLARE_KIND = new Uint8Array(FLARE_MAX); // 0=gold, 1=violet, 2=white-gold, 3=emerald

const PROJ_A = new Float32Array(4);
const PROJ_B = new Float32Array(4);
const PROJ_C = new Float32Array(4);
const PROJ_D = new Float32Array(4);
const ARC_PT = new Float32Array(3);

const ARC_SEGS = 128;
const ARC_SX = new Float32Array(ARC_SEGS + 1);
const ARC_SY = new Float32Array(ARC_SEGS + 1);
const ARC_SZ = new Float32Array(ARC_SEGS + 1);
const ARC_OK = new Uint8Array(ARC_SEGS + 1);

const POSE_CACHE = new WeakMap();

// -----------------------------------------------------------------------------
// 2. Pure Mathematical Helpers & Horological Inertial Motion Curves
// -----------------------------------------------------------------------------
function easeOutQuint(x) {
  const c = clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 5);
}

function easeInOutQuint(x) {
  const c = clamp(x, 0, 1);
  return c < 0.5 ? 16 * c * c * c * c * c : 1 - Math.pow(-2 * c + 2, 5) / 2;
}

function fract(x) {
  return x - Math.floor(x);
}

/**
 * Heavy Horological Inertial Turn (`evalInertialTurn`):
 * - Smooth authoritative acceleration from rest (`P'(0) = 0`),
 * - Peak sweep velocity near `u ≈ 0.26`,
 * - Long, silky inertial deceleration into ONE tiny `~1.2°` damped settle locking dead-zero at `tEnd`!
 */
function evalInertialTurn(t, tStart, tEnd, totalRad) {
  if (t <= tStart) return 0;
  if (t >= tEnd) return totalRad;
  const u = (t - tStart) / Math.max(1e-4, tEnd - tStart);

  const uCore = clamp(u / 0.94, 0, 1);
  const oneMinus = 1 - uCore;
  const core = 1 - Math.pow(oneMinus, 2.7) * (1 + 2.7 * uCore);

  let settle = 0;
  if (u > 0.80) {
    const su = (u - 0.80) / 0.20;
    const sgn = totalRad >= 0 ? 1 : -1;
    const env = Math.sin(su * Math.PI) * Math.exp(-su * 2.65);
    settle = sgn * 0.052 * env * Math.sin(su * Math.PI * 1.35);
  }
  return totalRad * core + settle;
}

/**
 * Crisp Optical Detent Contraction (for the `15.10s` & `15.55s` double-snare pre-drop tension).
 */
function evalDetentStep(t, tStart, tEnd, delta) {
  if (t <= tStart) return 0;
  if (t >= tEnd) return delta;
  const u = (t - tStart) / Math.max(1e-4, tEnd - tStart);
  const base = 1 - Math.pow(1 - u, 4);
  const detent = Math.sin(u * Math.PI) * Math.exp(-u * 4.5) * 0.04 * delta;
  return delta * base + detent;
}

// 3×3 Orthonormal Rotation Matrix Helpers (column-major: [x0,y0,z0, x1,y1,z1, x2,y2,z2])
function matRotY(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, -s, 0, 1, 0, s, 0, c];
}

function matRotX(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, c, s, 0, -s, c];
}

function matRotZ(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, s, 0, -s, c, 0, 0, 0, 1];
}

function matMul(A, B) {
  const out = new Array(9);
  for (let col = 0; col < 3; col++) {
    const bx = B[col * 3];
    const by = B[col * 3 + 1];
    const bz = B[col * 3 + 2];
    out[col * 3] = A[0] * bx + A[3] * by + A[6] * bz;
    out[col * 3 + 1] = A[1] * bx + A[4] * by + A[7] * bz;
    out[col * 3 + 2] = A[2] * bx + A[5] * by + A[8] * bz;
  }
  return out;
}

/**
 * Calm Musical Specular Sheen Wave (replaces chaotic beat-shaking on holds!).
 * Sweeps a silky champagne-gold highlight smoothly along the hairline optical arcs on musical landmarks.
 */
function evalOpticalSheen(t) {
  let intensity = 0.22;
  let phase = t * 0.36;
  const events = [4.0, 10.0, 13.65, 19.69, 21.54, 23.38, 25.23];
  for (let i = 0; i < events.length; i++) {
    const dt = t - events[i];
    if (dt >= -0.05 && dt <= 1.70) {
      const env = Math.sin(clamp((dt + 0.05) / 1.75, 0, 1) * Math.PI);
      const boost = Math.pow(env, 1.35) * 0.92;
      if (boost > intensity - 0.22) {
        intensity = 0.22 + boost;
        phase = -Math.PI * 0.65 + clamp(dt / 1.50, 0, 1) * TAU * 1.12;
      }
    }
  }
  return { intensity: clamp(intensity, 0.2, 1.18), phase };
}

// -----------------------------------------------------------------------------
// 3. True 3D Perspective LookAt Camera (`Camera3D`)
//    - Shot 1 (`00:00–06.10s`): Low-rising camera to heroic eye-level (`~78%` height!)
//    - Transitions (`06.10–08.15`, `10.85–12.85`, `16.00–18.40`): Banking Roll + Whip-FOV + oblique sweep
//    - Holds (`8.15–10.85`, `12.85–15.10`, `18.40–27.07`): Serene poised framing + slow cinema dolly push
// -----------------------------------------------------------------------------
function buildLookAtCamera3D(cx, cy, cz, tx, ty, tz, rollRad, fovDeg, w, h) {
  let fx = tx - cx;
  let fy = ty - cy;
  let fz = tz - cz;
  const fLen = Math.hypot(fx, fy, fz) || 1;
  fx /= fLen;
  fy /= fLen;
  fz /= fLen;

  let rx = fz;
  let ry = 0;
  let rz = -fx;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  ry /= rLen;
  rz /= rLen;

  let dx = fy * rz - fz * ry;
  let dy = fz * rx - fx * rz;
  let dz = fx * ry - fy * rx;

  if (rollRad) {
    const cr = Math.cos(rollRad);
    const sr = Math.sin(rollRad);
    const rx2 = rx * cr + dx * sr;
    const ry2 = ry * cr + dy * sr;
    const rz2 = rz * cr + dz * sr;
    const dx2 = -rx * sr + dx * cr;
    const dy2 = -ry * sr + dy * cr;
    const dz2 = -rz * sr + dz * cr;
    rx = rx2; ry = ry2; rz = rz2;
    dx = dx2; dy = dy2; dz = dz2;
  }

  const fovRad = clamp(fovDeg, 24, 78) * DEG2RAD;
  const focal = (h * 0.5) / Math.tan(fovRad * 0.5);

  return {
    cx, cy, cz,
    tx, ty, tz,
    fx, fy, fz,
    rx, ry, rz,
    dx, dy, dz,
    focal,
    hw: w * 0.5,
    hh: h * 0.5,
    w, h,
  };
}

function projectPoint3D(out4, wx, wy, wz, cam) {
  const vx = wx - cam.cx;
  const vy = wy - cam.cy;
  const vz = wz - cam.cz;
  const zc = vx * cam.fx + vy * cam.fy + vz * cam.fz;
  if (zc <= 0.25) {
    out4[2] = -1;
    out4[3] = 0;
    return false;
  }
  const xc = vx * cam.rx + vy * cam.ry + vz * cam.rz;
  const yc = vx * cam.dx + vy * cam.dy + vz * cam.dz;
  const persp = cam.focal / zc;
  out4[0] = cam.hw + xc * persp;
  out4[1] = cam.hh + yc * persp;
  out4[2] = zc;
  out4[3] = persp;
  return true;
}

const CAM_KEYS = [
  // t,     yawDeg, pitchDeg, dist,   tx,    ty,    tz,  rollDeg, fovDeg
  [0.00,    -2.5,     9.5,    5.85,  0.00,  0.42,  0.00,   0.0,   42.5], // Low-rising start looking toward boots
  [2.75,    -3.8,     1.2,    5.62,  0.00,  0.02,  0.00,   0.0,   42.0], // Smooth rise to heroic full-height eye level
  [6.10,     4.2,     0.4,    5.48,  0.00,  0.02,  0.00,   0.2,   41.8], // Gentle serene Shot 1 breathing orbit
  [7.05,    17.5,    -8.5,    6.15,  0.12,  0.02,  0.00,   2.4,   44.5], // Transition 1->2 Banking Roll sweep
  [8.15,    -3.5,    -1.2,    5.62,  0.16,  0.00,  0.00,   0.0,   42.0], // Hold 2 poised reveal (point right-center)
  [10.85,    3.8,    -1.0,    5.38,  0.18, -0.02,  0.00,  -0.2,   41.4], // Hold 2 slow push through 10s eyes
  [11.85,  -16.5,   -10.5,    6.05,  0.08,  0.16,  0.00,  -2.2,   44.2], // Transition 2->3 descending sweep
  [12.85,   -3.0,    -3.8,    5.56,  0.04,  0.18,  0.00,   0.0,   41.8], // Hold 3 poised reveal (squat + fallen star)
  [15.10,    3.2,    -2.6,    5.36,  0.02,  0.20,  0.00,   0.0,   41.4], // Pre-snare poise
  [15.98,    1.2,    -1.8,    4.86, -0.04,  0.24,  0.00,   0.0,   39.0], // Double-snare breathless lean-in
  [16.85,  -22.0,    -8.8,    6.35,  0.00,  0.02,  0.00,  -3.5,   47.5], // 16s ROCK DROP whip-FOV + grand bank!
  [17.85,   -8.5,    -3.2,    5.78,  0.00,  0.02,  0.00,  -1.1,   43.4], // Silky inertial glide-in
  [18.40,   -2.5,    -1.0,    5.58,  0.02,  0.02,  0.00,   0.0,   41.8], // Hold 4 Monumental `stardust_chair`
  [22.60,    4.0,    -1.5,    5.02,  0.06, -0.04,  0.00,   0.15,  40.8], // Commanding slow cinema dolly push
  [27.07,    2.2,    -2.0,    4.44,  0.10, -0.10,  0.00,   0.0,   39.6], // Intimate close toward her heterochromatic eyes
  [28.55,    0.0,     0.0,    5.60,  0.00,  0.00,  0.00,   0.0,   42.0], // Clean center alignment
  [29.74,    0.0,     0.0,    5.60,  0.00,  0.00,  0.00,   0.0,   42.0], // Exact dead-center emerald dot
];

function evalAct1Camera3D(t, w, h) {
  let idx = 0;
  while (idx < CAM_KEYS.length - 2 && t >= CAM_KEYS[idx + 1][0]) {
    idx++;
  }
  const k0 = CAM_KEYS[idx];
  const k1 = CAM_KEYS[idx + 1];
  const span = Math.max(1e-4, k1[0] - k0[0]);
  const rawU = clamp((t - k0[0]) / span, 0, 1);
  const u = k0[0] === 15.98 ? easeOutQuint(rawU) : easeInOutQuint(rawU);

  let yawDeg = lerp(k0[1], k1[1], u);
  let pitchDeg = lerp(k0[2], k1[2], u);
  let dist = lerp(k0[3], k1[3], u);
  let tx = lerp(k0[4], k1[4], u);
  let ty = lerp(k0[5], k1[5], u);
  let tz = lerp(k0[6], k1[6], u);
  let rollDeg = lerp(k0[7], k1[7], u);
  let fovDeg = lerp(k0[8], k1[8], u);

  // Subtle living cinema micro-breath (ZERO beat-shake, cleanly zeroed before 29.74s)
  const breathFade = smoothstep(0.6, 2.2, t) * (1 - smoothstep(27.4, 29.1, t));
  yawDeg += Math.sin(t * 0.40) * 0.45 * breathFade;
  pitchDeg += Math.cos(t * 0.32) * 0.26 * breathFade;
  rollDeg += Math.sin(t * 0.27) * 0.12 * breathFade;

  const yaw = yawDeg * DEG2RAD;
  const pitch = pitchDeg * DEG2RAD;
  const cp = Math.cos(pitch);
  const cx = tx + Math.sin(yaw) * cp * dist;
  const cy = ty + Math.sin(pitch) * dist;
  const cz = tz - Math.cos(yaw) * cp * dist;

  return buildLookAtCamera3D(cx, cy, cz, tx, ty, tz, rollDeg * DEG2RAD, fovDeg, w, h);
}

// -----------------------------------------------------------------------------
// 4. Canonical 4-Pose 3D Compiler (Strictly the 4 Original Silhouettes — Monumental Scale!)
// -----------------------------------------------------------------------------
const POSE_CONFIGS = {
  // Exact ~74%–82% heroic cinema height at dist ≈ 5.58, fov = 42°!
  walk:  { targetH: 3.30, floorAlign: 1.62, xShift:  0.00, yOffset:  0.00, depthScale: 0.24, rimBoost: 0.16, chairDepth: false },
  point: { targetH: 3.04, floorAlign: 1.66, xShift:  0.54, yOffset:  0.00, depthScale: 0.24, rimBoost: 0.18, chairDepth: false },
  squat: { targetH: 2.74, floorAlign: 1.58, xShift:  0.24, yOffset:  0.02, depthScale: 0.26, rimBoost: 0.18, chairDepth: false },
  chair: { targetH: 3.44, floorAlign: 1.66, xShift:  0.00, yOffset:  0.00, depthScale: 0.28, rimBoost: 0.30, chairDepth: true },
};

function compilePose3D(asset, modeKey) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let byMode = POSE_CACHE.get(asset);
  if (byMode && byMode[modeKey]) return byMode[modeKey];
  if (!byMode) {
    byMode = Object.create(null);
    POSE_CACHE.set(asset, byMode);
  }

  const cfg = POSE_CONFIGS[modeKey] || POSE_CONFIGS.walk;
  const pts = asset.points;
  const count = Math.min(MAX_PTS, pts.length);

  // Robust percentile bounds (p01..p99) so outlier dust in `squat` never shrinks the hero!
  const xs = new Float32Array(count);
  const ys = new Float32Array(count);
  const wSamples = [];
  let maxGrad = 0;

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    xs[i] = p[0];
    ys[i] = p[1];
    if (p[6] > maxGrad) maxGrad = p[6];
    if ((p[7] | 0) === 0) wSamples.push(p[2]);
  }
  xs.sort();
  ys.sort();
  wSamples.sort((a, b) => a - b);

  const xP01 = xs[Math.floor(count * 0.01)];
  const xP99 = xs[Math.floor(count * 0.99)];
  const yP01 = ys[Math.floor(count * 0.01)];
  const yP99 = ys[Math.floor(count * 0.99)];
  const wP15 = wSamples.length ? wSamples[Math.floor(wSamples.length * 0.15)] : 0.18;
  const wP94 = wSamples.length ? wSamples[Math.floor(wSamples.length * 0.94)] : 0.78;
  const wSpan = Math.max(0.14, wP94 - wP15);

  const rawW = Math.max(0.1, xP99 - xP01);
  const rawH = Math.max(0.1, yP99 - yP01);
  const midX = (xP01 + xP99) * 0.5;
  const scale = cfg.targetH / rawH;
  const shiftY = cfg.floorAlign - yP99 * scale + cfg.yOffset;
  const shiftX = -midX * scale + cfg.xShift;

  const transformFeat = (f) =>
    f ? { x: f.x * scale + shiftX, y: f.y * scale + shiftY } : null;
  const leftEye = transformFeat(asset.features?.leftEye);
  const rightEye = transformFeat(asset.features?.rightEye);
  const fingerTip = transformFeat(asset.features?.fingerTip);
  const reachHand = transformFeat(asset.features?.reachHand);
  const starPeaks = Array.isArray(asset.features?.starPeaks)
    ? asset.features.starPeaks.map(transformFeat).filter(Boolean)
    : [];

  const eyeCx = leftEye && rightEye ? (leftEye.x + rightEye.x) * 0.5 : cfg.xShift;
  const eyeCy = leftEye && rightEye ? (leftEye.y + rightEye.y) * 0.5 : -0.68;

  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const rimScore = new Float32Array(count);
  const coreR = new Float32Array(count);
  const coreG = new Float32Array(count);
  const coreB = new Float32Array(count);
  const tag = new Uint8Array(count);

  const hasGrad = maxGrad > 0.2;
  const invMaxGrad = hasGrad ? 1 / Math.max(2.5, maxGrad) : 0;

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const wx = p[0] * scale + shiftX;
    const wy = p[1] * scale + shiftY;
    const pw = p[2];
    const pr0 = p[3];
    const pg0 = p[4];
    const pb0 = p[5];
    const pg = p[6] || 0;
    const tg = p[7] | 0;

    x[i] = wx;
    y[i] = wy;
    tag[i] = tg;

    const nw = clamp((pw - wP15) / wSpan, 0, 1);
    const ng = hasGrad ? clamp(pg * invMaxGrad, 0, 1) : 0;
    const rim = clamp(
      nw * 0.84 + ng * 0.46 + cfg.rimBoost * smoothstep(0.28, 0.88, nw + ng * 0.40),
      0,
      1
    );
    rimScore[i] = rim;

    const nx = clamp((wx - cfg.xShift) / Math.max(0.6, rawW * scale * 0.5), -1, 1);
    const ny = clamp((wy - HERO_CY) / Math.max(0.6, rawH * scale * 0.5), -1, 1);
    const radBody = clamp(Math.hypot(nx * 0.90, ny * 0.72), 0, 1);
    const convexRelief = -Math.sqrt(Math.max(0, 1 - radBody * radBody)) * cfg.depthScale * 0.76;
    const foldWave =
      (Math.sin(wx * 2.2 + wy * 1.6) * 0.060 + Math.cos(wy * 3.1 - wx * 1.4) * 0.036) *
      (cfg.depthScale / 0.24);
    const volScatter = (SEED_C[i] - 0.5) * lerp(0.056, 0.015, smoothstep(0.45, 0.85, rim));

    let wz;
    if (tg === 1 || tg === 2) {
      wz = -0.20 + (SEED_C[i] - 0.5) * 0.010;
    } else if (cfg.chairDepth) {
      const chairZone = smoothstep(-0.14, 0.28, ny) * (1 - smoothstep(0.20, 0.62, nx));
      const headZone = 1 - smoothstep(0.22, 0.72, Math.hypot(wx - eyeCx, wy - eyeCy));
      wz = convexRelief * 0.65 + foldWave + volScatter + chairZone * 0.18 - headZone * 0.14;
    } else {
      wz = convexRelief + foldWave + volScatter;
    }
    z[i] = clamp(wz, -0.38, 0.38);

    // Exact Gilded-Obsidian Luxury Shading (Matching `media_1797860841363_ec2d1f78.jpg` & `ref-gold-silhouette.jpg`!)
    if (tg === 1) {
      // Ruby-magenta jewel eye (#F22A88)
      coreR[i] = 242;
      coreG[i] = 42;
      coreB[i] = 136;
    } else if (tg === 2) {
      // Imperial topaz gold eye (#FFBC36)
      coreR[i] = 255;
      coreG[i] = 188;
      coreB[i] = 54;
    } else if (tg === 3) {
      // Warm champagne-gold pinpoint diamond ornaments
      const hi = smoothstep(0.32, 0.94, rim);
      coreR[i] = 255;
      coreG[i] = lerp(212, 240, hi);
      coreB[i] = lerp(112, 174, hi);
    } else {
      const origLum = (0.2126 * pr0 + 0.7152 * pg0 + 0.0722 * pb0) / 255;
      const warmHint = clamp((pr0 - pb0 - 2) / 46, 0, 1);
      const isChair = cfg.chairDepth;
      const coreCut = isChair ? 0.36 : 0.44;

      if (rim < coreCut) {
        // Deep obsidian-amethyst velvet core (#0E0819 – #2C184A) — rich sculptural mass, NEVER washed gray!
        const ct = rim / coreCut;
        const velBoost = isChair ? 0.80 + origLum * 0.46 : 0.62 + origLum * 0.46;
        coreR[i] = lerp(14, 58, ct) * velBoost;
        coreG[i] = lerp(8, 29, ct) * velBoost;
        coreB[i] = lerp(26, 104, ct) * velBoost;
      } else {
        const mt = clamp((rim - coreCut) / (1 - coreCut), 0, 1);
        const goldMix = clamp(
          smoothstep(isChair ? 0.14 : 0.22, 0.72, mt) * 0.96 +
            warmHint * 0.50 * smoothstep(0.10, 0.56, mt) +
            (isChair ? ng * 0.46 : 0),
          0,
          1
        );

        // Subtle royal amethyst mid-rim (#7E4ED8 -> #A97CF8)
        const ameR = lerp(108, 174, mt);
        const ameG = lerp(58, 112, mt);
        const ameB = lerp(208, 252, mt);

        // Warm antique champagne-gold rim (#E9BA66 -> #FFE6A3)
        const gldT = smoothstep(0.16, 0.96, mt);
        const gldR = lerp(236, 255, gldT);
        const gldG = lerp(182, 232, gldT);
        const gldB = lerp(88, 156, gldT);

        const lumGain = isChair
          ? clamp(0.86 + Math.pow(origLum, 0.66) * 0.28 + ng * 0.16, 0.82, 1.18)
          : clamp(0.82 + Math.pow(origLum, 0.70) * 0.34, 0.76, 1.14);

        coreR[i] = clamp(lerp(ameR, gldR, goldMix) * lumGain, 0, 255);
        coreG[i] = clamp(lerp(ameG, gldG, goldMix) * lumGain, 0, 255);
        coreB[i] = clamp(lerp(ameB, gldB, goldMix) * lumGain, 0, 255);
      }
    }
  }

  const compiled = {
    count,
    x, y, z,
    rimScore,
    coreR, coreG, coreB,
    tag,
    leftEye,
    rightEye,
    fingerTip,
    reachHand,
    starPeaks,
    eyeCx,
    eyeCy,
    xShift: cfg.xShift,
  };
  byMode[modeKey] = compiled;
  return compiled;
}

// -----------------------------------------------------------------------------
// 5. Museum-Grade Obsidian Darkroom Depth Backdrop, Motes & Wet Mirror Floor
// -----------------------------------------------------------------------------
function drawObsidianDarkroomBackdrop(ctx, w, h, t, S, snareCoil, emeraldHandoff) {
  if (emeraldHandoff > 0.01) {
    const r0 = Math.round(lerp(13, 6, emeraldHandoff));
    const g0 = Math.round(lerp(9, 11, emeraldHandoff));
    const b0 = Math.round(lerp(30, 10, emeraldHandoff));
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 0, w * 0.5, h * 0.50, Math.max(w, h) * 0.76);
    bg.addColorStop(0.0, `rgb(${r0},${g0},${b0})`);
    bg.addColorStop(
      0.52,
      `rgb(${Math.round(lerp(6, 6, emeraldHandoff))},${Math.round(lerp(5, 11, emeraldHandoff))},${Math.round(lerp(18, 10, emeraldHandoff))})`
    );
    bg.addColorStop(
      1.0,
      `rgb(${Math.round(lerp(2, 5, emeraldHandoff))},${Math.round(lerp(2, 9, emeraldHandoff))},${Math.round(lerp(7, 9, emeraldHandoff))})`
    );
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  // Velvety obsidian-indigo radial ambient depth (eliminates harsh flat #000000 discomfort!)
  const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 0, w * 0.5, h * 0.50, Math.max(w, h) * 0.78);
  bgGrad.addColorStop(0.0, snareCoil > 0.15 ? '#150C2B' : '#0E0A22');
  bgGrad.addColorStop(0.42, '#070515');
  bgGrad.addColorStop(0.76, '#04030B');
  bgGrad.addColorStop(1.0, '#020206');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Ultra-restrained darkroom sanctuary volumetric depth lift behind hero
  const auraA = smoothstep(0.3, 2.2, t) * 0.062;
  if (auraA > 0.004) {
    stampGlow(ctx, w * 0.5, h * 0.48, 490 * S, '#3F287A', auraA, true);
    stampGlow(ctx, w * 0.5, h * 0.54, 260 * S, '#C69648', auraA * 0.28, true);
  }
}

function drawDarkroomDepthMotes3D(ctx, cam, t, S, alpha, fgAlpha, emeraldMix = 0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Layer 1: Far obsidian depth stars (tiny, whisper-subtle alpha 0.05–0.14)
  for (let i = 0; i < BG_STAR_COUNT; i++) {
    if (!projectPoint3D(PROJ_A, BG_X[i], BG_Y[i], BG_Z[i], cam)) continue;
    const sx = PROJ_A[0];
    const sy = PROJ_A[1];
    if (sx < -6 || sx > cam.w + 6 || sy < -6 || sy > cam.h + 6) continue;
    const tw = 0.48 + 0.52 * Math.sin(t * (1.1 + (i % 5) * 0.35) + BG_PH[i]);
    const a = (0.045 + tw * 0.10) * alpha;
    if (a <= 0.01) continue;
    const sz = BG_SZ[i] * S;
    ctx.fillStyle = rgba(BG_TINT_HEX[BG_TINT[i]], a);
    ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
  }

  // Layer 2: Mid darkroom dust motes drifting lazily upward (ZERO horizontal dashes!)
  for (let i = 0; i < DUST_COUNT; i++) {
    const cyc = fract((DUST_Y[i] + 2.1) / 4.2 - t * DUST_SPD[i]);
    const wy = lerp(-2.0, 2.2, cyc);
    const wx = DUST_X[i] + Math.sin(t * 0.34 + DUST_PH[i] + wy * 0.7) * 0.16;
    const wz = DUST_Z[i] + Math.cos(t * 0.26 + DUST_PH[i]) * 0.14;
    if (!projectPoint3D(PROJ_A, wx, wy, wz, cam)) continue;
    const sx = PROJ_A[0];
    const sy = PROJ_A[1];
    if (sx < -8 || sx > cam.w + 8 || sy < -8 || sy > cam.h + 8) continue;

    const edgeFade = Math.sin(cyc * Math.PI);
    const tw = 0.52 + 0.48 * Math.sin(t * (1.4 + (i % 4) * 0.42) + DUST_PH[i]);
    const a = edgeFade * tw * 0.15 * alpha;
    if (a <= 0.012) continue;

    const depthScale = clamp(PROJ_A[3] / (cam.focal / 5.6), 0.55, 1.55);
    const sz = clamp(DUST_SZ[i] * depthScale * S, 0.7 * S, 2.0 * S);
    const hex = emeraldMix > 0.35 && i % 2 === 0 ? '#5CFFB0' : DUST_HEX[DUST_COL[i]];
    ctx.fillStyle = rgba(hex, a);
    ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
  }

  // Layer 3: Ultra-faint near-camera peripheral depth bokeh motes (adds darkroom spatial air)
  if (fgAlpha > 0.01) {
    for (let i = 0; i < FG_MOTE_COUNT; i++) {
      const cyc = fract((FG_Y[i] + 1.4) / 2.8 - t * 0.025);
      const wy = lerp(-1.4, 1.4, cyc);
      const wx = FG_X[i] + Math.sin(t * 0.25 + FG_PH[i]) * 0.18;
      if (!projectPoint3D(PROJ_A, wx, wy, FG_Z[i], cam)) continue;
      const sx = PROJ_A[0];
      const sy = PROJ_A[1];
      if (sx < -40 || sx > cam.w + 40 || sy < -40 || sy > cam.h + 40) continue;
      const a = Math.sin(cyc * Math.PI) * 0.045 * fgAlpha;
      if (a <= 0.004) continue;
      stampGlow(ctx, sx, sy, FG_R[i] * S, FG_HEX[FG_COL[i]], a, true);
    }
  }

  ctx.restore();
}

function drawObsidianMirrorFloor3D(ctx, cam, t, floorWorldY, S, opts = {}) {
  const {
    alpha = 1.0,
    rippleAlpha = 1.0,
    anchorX = 0,
    funnelSplash = 0,
    emeraldMix = 0,
    beatSheen = 0,
  } = opts;
  if (alpha <= 0.008) return;

  const horVis = projectPoint3D(PROJ_A, 0, floorWorldY, 15.0, cam);
  const horY = horVis ? clamp(PROJ_A[1], cam.h * 0.58, cam.h * 0.84) : cam.h * 0.72;

  ctx.save();

  // Ultra-restrained far-horizon atmospheric haze band
  const hazeGrad = ctx.createLinearGradient(0, horY - 72 * S, 0, horY + 56 * S);
  hazeGrad.addColorStop(0.0, 'rgba(20, 14, 42, 0)');
  hazeGrad.addColorStop(0.48, rgba('#1F163E', 0.16 * alpha));
  hazeGrad.addColorStop(1.0, 'rgba(10, 8, 22, 0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, horY - 72 * S, cam.w, 128 * S);

  // Glossy wet obsidian floor specular plane
  const surfGrad = ctx.createLinearGradient(0, horY - 12 * S, 0, cam.h);
  surfGrad.addColorStop(0.0, 'rgba(18, 12, 36, 0)');
  surfGrad.addColorStop(0.16, rgba('#181130', 0.14 * alpha));
  surfGrad.addColorStop(0.46, rgba('#070512', 0.30 * alpha));
  surfGrad.addColorStop(1.0, rgba('#020207', 0.52 * alpha));
  ctx.fillStyle = surfGrad;
  ctx.fillRect(0, horY - 12 * S, cam.w, cam.h - horY + 12 * S);

  // Subtle horizon sheen hairline
  const goldHex = emeraldMix > 0.30 ? '#6EFFBE' : '#E9BA66';
  const horLine = ctx.createLinearGradient(cam.w * 0.08, 0, cam.w * 0.92, 0);
  horLine.addColorStop(0.0, 'rgba(233,186,102,0)');
  horLine.addColorStop(0.28, rgba('#825CE0', 0.08 * alpha));
  horLine.addColorStop(0.50, rgba(goldHex, (0.13 + beatSheen * 0.09) * alpha));
  horLine.addColorStop(0.72, rgba('#825CE0', 0.08 * alpha));
  horLine.addColorStop(1.0, 'rgba(233,186,102,0)');
  ctx.strokeStyle = horLine;
  ctx.lineWidth = Math.max(0.55, 0.8 * S);
  ctx.beginPath();
  ctx.moveTo(cam.w * 0.08, horY);
  ctx.lineTo(cam.w * 0.92, horY);
  ctx.stroke();

  if (rippleAlpha > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    const drawFloorCircle3D = (cx, cz, radius, color, ringA, lw) => {
      if (ringA <= 0.004 || radius <= 0.05) return;
      ctx.strokeStyle = rgba(color, ringA);
      ctx.lineWidth = Math.max(0.55, lw * S);
      ctx.beginPath();
      let started = false;
      const segs = 72;
      for (let s = 0; s <= segs; s++) {
        const ang = (s / segs) * TAU;
        const wx = cx + Math.cos(ang) * radius;
        const wz = cz + Math.sin(ang) * radius;
        if (projectPoint3D(PROJ_B, wx, floorWorldY, wz, cam)) {
          if (!started) {
            ctx.moveTo(PROJ_B[0], PROJ_B[1]);
            started = true;
          } else {
            ctx.lineTo(PROJ_B[0], PROJ_B[1]);
          }
        } else {
          started = false;
        }
      }
      if (started) ctx.stroke();
    };

    // Subtle expanding concentric perspective ripples
    for (let k = 0; k < 3; k++) {
      const ph = fract(t * 0.22 + k / 3);
      const rad = 0.65 + ph * 2.95;
      const a = Math.sin(ph * Math.PI) * (0.10 + beatSheen * 0.08) * rippleAlpha;
      drawFloorCircle3D(anchorX, 0, rad, k === 1 ? '#9666F5' : goldHex, a, 1.05 - ph * 0.42);
    }

    // Golden splash ripples when descending veil touches the mirror floor (11.5–13.3s)
    if (funnelSplash > 0.02) {
      for (let k = 0; k < 4; k++) {
        const ph = fract(t * 0.92 + k * 0.25);
        const rad = 0.30 + easeOutCubic(ph) * 2.45;
        const a = (1 - ph) * (1 - ph) * 0.46 * funnelSplash * rippleAlpha;
        drawFloorCircle3D(anchorX, 0, rad, '#FFE6A3', a, 1.55 - ph * 0.72);
      }
    }
  }

  ctx.restore();
}

// -----------------------------------------------------------------------------
// 6. SHOT 1 Single Whisper-Thin Orbital Ellipse + Lone Star `✦` (`00:00 – 06.10s`)
//    Matches `media_1797860841363_ec2d1f78.jpg` 1:1 with tapered golden stardust micro-tail!
// -----------------------------------------------------------------------------
const SHOT1_RING = {
  cx: 0.0,
  cy: 0.64,
  cz: 0.0,
  rx: 3.15,
  rz: 2.55,
  tiltX: 0.145,
  tiltZ: -0.042,
};

function evalShot1EllipsePt(out3, angle, t) {
  const tiltX = SHOT1_RING.tiltX + Math.sin(t * 0.38) * 0.018;
  const cX = Math.cos(tiltX);
  const sX = Math.sin(tiltX);
  const cZ = Math.cos(SHOT1_RING.tiltZ);
  const sZ = Math.sin(SHOT1_RING.tiltZ);
  const lx = Math.cos(angle) * SHOT1_RING.rx;
  const lz0 = Math.sin(angle) * SHOT1_RING.rz;
  const ly1 = -lz0 * sX;
  const lz1 = lz0 * cX;
  out3[0] = SHOT1_RING.cx + (lx * cZ - ly1 * sZ);
  out3[1] = SHOT1_RING.cy + (lx * sZ + ly1 * cZ);
  out3[2] = SHOT1_RING.cz + lz1;
}

function renderShot1EllipsePass3D(ctx, cam, t, splitZCam, pass, S, alpha, beat) {
  if (alpha <= 0.005) return;
  const isFront = pass === 'front';

  for (let s = 0; s <= ARC_SEGS; s++) {
    const ang = (s / ARC_SEGS) * TAU;
    evalShot1EllipsePt(ARC_PT, ang, t);
    if (projectPoint3D(PROJ_A, ARC_PT[0], ARC_PT[1], ARC_PT[2], cam)) {
      ARC_SX[s] = PROJ_A[0];
      ARC_SY[s] = PROJ_A[1];
      ARC_SZ[s] = PROJ_A[2];
      ARC_OK[s] = 1;
    } else {
      ARC_OK[s] = 0;
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Whisper-thin single champagne-gold orbital ellipse (`0.85–1.05px`, `alpha ~0.26`)
  ctx.strokeStyle = rgba('#EAD09A', alpha * (isFront ? 0.30 : 0.16));
  ctx.lineWidth = Math.max(0.65, (isFront ? 0.98 : 0.72) * S);
  ctx.beginPath();
  let drawing = false;
  for (let s = 0; s < ARC_SEGS; s++) {
    if (!ARC_OK[s] || !ARC_OK[s + 1]) {
      drawing = false;
      continue;
    }
    const zMid = (ARC_SZ[s] + ARC_SZ[s + 1]) * 0.5;
    const inPass = isFront ? zMid <= splitZCam : zMid > splitZCam;
    if (!inPass) {
      drawing = false;
      continue;
    }
    if (!drawing) {
      ctx.moveTo(ARC_SX[s], ARC_SY[s]);
      drawing = true;
    }
    ctx.lineTo(ARC_SX[s + 1], ARC_SY[s + 1]);
  }
  ctx.stroke();

  // Lone crisp champagne-gold star `✦` gliding smoothly along the front arc with tapered stardust micro-tail
  const p = clamp(t / 6.10, 0, 1);
  const starAng = lerp(Math.PI * 1.12, Math.PI * 1.94, p * 0.72 + p * p * 0.28);
  evalShot1EllipsePt(ARC_PT, starAng, t);
  if (projectPoint3D(PROJ_A, ARC_PT[0], ARC_PT[1], ARC_PT[2], cam)) {
    const starInPass = isFront ? PROJ_A[2] <= splitZCam : PROJ_A[2] > splitZCam;
    if (starInPass) {
      const starFade = smoothstep(0.12, 0.75, t) * alpha;
      const depthScale = clamp(PROJ_A[3] / (cam.focal / 5.6), 0.7, 1.45);
      const pulse = beat?.pulse || 0;

      // Delicate tapered stardust micro-tail (fine pinpoint specks, ZERO boxy squares!)
      for (let k = 1; k <= 24; k++) {
        const frac = 1 - k / 25;
        const aBack = starAng - k * 0.022;
        evalShot1EllipsePt(ARC_PT, aBack, t);
        if (!projectPoint3D(PROJ_B, ARC_PT[0], ARC_PT[1], ARC_PT[2], cam)) continue;
        const spread = (1 - frac) * 5.2 * S;
        const jitterAng = k * 2.39996 + t * 1.6;
        const tx = PROJ_B[0] + Math.cos(jitterAng) * spread * (0.25 + hash1D(k, 811) * 0.75);
        const ty = PROJ_B[1] + Math.sin(jitterAng) * spread * (0.25 + hash1D(k, 821) * 0.75);
        const sz = Math.max(0.7 * S, (1.85 * Math.pow(frac, 0.95) + 0.55) * depthScale * S);
        const ta = Math.pow(frac, 1.55) * 0.55 * starFade;
        ctx.fillStyle = rgba(k % 3 === 0 ? '#FFE6A3' : '#FFF6DE', ta);
        ctx.fillRect(tx - sz * 0.5, ty - sz * 0.5, sz, sz);
      }

      const sx = PROJ_A[0];
      const sy = PROJ_A[1];
      const rStar = (13.5 + pulse * 3.8) * depthScale * S;
      stampGlow(ctx, sx, sy, rStar * 2.5, '#C28EFF', 0.20 * starFade, true);
      stampGlow(ctx, sx, sy, rStar * 1.1, '#FFE6A3', 0.42 * starFade, true);
      drawCrispCrossFlare(ctx, sx, sy, rStar * 1.25, '#FFF8E4', 0.96 * starFade);
    }
  }

  ctx.restore();
}

// -----------------------------------------------------------------------------
// 7. SHOTS 2–4 Vast Widescreen 3D Optical Light-Arcs (`media_1797860784759_b492cc7c.jpg`)
//    × Horological Inertial Homing (100% Face-Clear on Holds, ZERO Thick Brass Pipes!)
// -----------------------------------------------------------------------------
function evalOpticalArcsState(t) {
  // Smooth awakening from Shot 1's single ellipse starting at 06.10s, cleanly fading out by 28.55s
  const awaken = smoothstep(6.05, 6.85, t);
  const closeFade = 1 - smoothstep(27.10, 28.55, t);
  const masterAlpha = awaken * closeFade;

  // Double-snare decisive optical contractions (`15.10s` & `15.55s`) -> `16.00s` grand burst wide open!
  const snareContract =
    evalDetentStep(t, 15.10, 15.38, 0.10) +
    evalDetentStep(t, 15.55, 15.86, 0.10);
  const dropRelease = evalInertialTurn(t, 16.00, 17.55, 1.0);
  const burstOvershoot =
    t >= 16.00 && t <= 18.20
      ? Math.sin(clamp((t - 16.00) / 2.20, 0, 1) * Math.PI) * 0.17 * Math.exp(-(t - 16.00) * 0.85)
      : 0;
  const rScale = 1.0 - snareContract * (1 - dropRelease) + burstOvershoot;

  // Independent Inertial Sweeps -> Staggered Homing at 8.15s, 12.85s, 18.40s!
  // CRITICAL INVARIANT: Every homing state lands on EXACT EVEN MULTIPLES OF `TAU` (2π),
  // so every optical arc returns to its exact wide-open, face-clear architectural sanctuary pose
  // on ALL 3 holds (Shot 2, Shot 3, Shot 4) — ZERO diagonal face/torso slashes, ZERO broken gaps!

  // Arc 1 (Grand Rear Cathedral Vertical Halo, `r = 2.86`, centered behind hero at `z = +0.52`)
  let cathYaw = 0;
  let cathPitch = 0;
  cathYaw += evalInertialTurn(t, 6.10, 7.82, TAU * 1.0);
  cathPitch += evalInertialTurn(t, 6.14, 7.88, TAU * 1.0);
  cathYaw += evalInertialTurn(t, 10.85, 12.52, -TAU * 1.0);
  cathPitch += evalInertialTurn(t, 10.90, 12.58, TAU * 1.0);
  cathYaw += evalInertialTurn(t, 16.00, 17.95, TAU * 2.0);
  cathPitch += evalInertialTurn(t, 16.04, 18.05, TAU * 1.0);

  // Arc 2 (Vast Widescreen Champagne-Gold Low Basin Sweep Arc, `rx = 4.68, ry = 3.15`, `cy = +1.12`)
  // On holds (`0 mod 2π`): front half sweeps grandly LOW across lower third below knees/chair;
  // back half rises gently behind her silhouette (`BACK pass`) — 100% face-clear & unbroken!
  let goldTiltX = 0;
  let goldRollZ = 0;
  goldTiltX += evalInertialTurn(t, 6.10, 8.02, TAU * 1.0);
  goldRollZ += evalInertialTurn(t, 6.12, 8.02, TAU * 1.0);
  goldTiltX += evalInertialTurn(t, 10.85, 12.68, -TAU * 1.0);
  goldRollZ += evalInertialTurn(t, 10.88, 12.68, -TAU * 1.0);
  goldTiltX += evalInertialTurn(t, 16.00, 18.22, TAU * 2.0);
  goldRollZ += evalInertialTurn(t, 16.02, 18.22, TAU * 1.0);

  // Arc 3 (Vast Royal-Amethyst Sweeping Cathedral Wing Arc, `rx = 3.72, ry = 3.05`, `cz = +0.62` BEHIND hero!)
  // On holds (`0 mod 2π`): frames the outer widescreen left/right wings behind her shoulders — ZERO face cut!
  let ameYaw = 0;
  let ameTilt = 0;
  ameYaw += evalInertialTurn(t, 6.16, 8.15, -TAU * 1.0);
  ameTilt += evalInertialTurn(t, 6.18, 8.15, TAU * 1.0);
  ameYaw += evalInertialTurn(t, 10.92, 12.85, TAU * 1.0);
  ameTilt += evalInertialTurn(t, 10.94, 12.85, -TAU * 1.0);
  ameYaw += evalInertialTurn(t, 16.06, 18.40, -TAU * 2.0);
  ameTilt += evalInertialTurn(t, 16.08, 18.40, TAU * 1.0);

  // Closing serene slow drift (27.10–28.55s)
  if (t > 27.10) {
    const cu = easeInOutCubic(clamp((t - 27.10) / 1.45, 0, 1));
    cathYaw += cu * 0.25;
    goldTiltX += cu * 0.22;
    ameYaw -= cu * 0.30;
  }

  // Smooth hold factor (1 during holds, 0 during active 3D sweeps) for guaranteed face-clear sanctuary attenuation
  const inHold2 = smoothstep(7.95, 8.20, t) * (1 - smoothstep(10.72, 10.92, t));
  const inHold3 = smoothstep(12.65, 12.90, t) * (1 - smoothstep(15.88, 16.02, t));
  const inHold4 = smoothstep(18.20, 18.45, t) * (1 - smoothstep(27.05, 27.30, t));
  const holdFactor = clamp(inHold2 + inHold3 + inHold4, 0, 1);

  return {
    masterAlpha,
    rScale,
    holdFactor,
    cathYaw,
    cathPitch,
    goldTiltX,
    goldRollZ,
    ameYaw,
    ameTilt,
  };
}

function buildOpticalArcList(t, floorWorldY, arcState, emeraldMix) {
  const {
    masterAlpha,
    rScale,
    cathYaw,
    cathPitch,
    goldTiltX,
    goldRollZ,
    ameYaw,
    ameTilt,
  } = arcState;

  if (masterAlpha <= 0.005) return [];

  const awakenExpand = easeOutCubic(smoothstep(6.05, 7.05, t));

  // Arc 0a & 0b: Wide Low Mirror Floor Horizon Rings (flat in XZ at `y = floorWorldY`)
  const M_FLOOR = matRotX(Math.PI * 0.5);

  // Arc 1: Grand Rear Cathedral Halo (homes dead-coplanar in XY at `z = +0.48` BEHIND hero!)
  const M_CATH = matMul(matRotY(cathYaw), matRotX(cathPitch));

  // Arc 2: Vast Widescreen Champagne-Gold Low Basin Arc (homes cleanly to low tilted basin: front sweeps below knees/floor, back rises gently behind!)
  const M_GOLD_BASE = matMul(matRotZ(-0.045), matRotX(Math.PI * 0.5 - 0.16));
  const M_GOLD = matMul(matMul(matRotZ(goldRollZ * 0.5), matRotX(goldTiltX)), M_GOLD_BASE);

  // Arc 3: Vast Royal-Amethyst Sweeping Cathedral Wing Arc (homes cleanly to wide rear-framed cathedral ellipse — ZERO torso/face cut!)
  const M_AME_BASE = matMul(matRotY(0.16), matRotZ(0.10));
  const M_AME = matMul(matMul(matRotY(ameYaw), matRotX(ameTilt * 0.5)), M_AME_BASE);

  const goldHex = emeraldMix > 0.38 ? '#6EFFBE' : '#FFE5A3';
  const goldWarmHex = emeraldMix > 0.38 ? '#42D898' : '#E9BA66';
  const ameHex = emeraldMix > 0.55 ? '#58D6A4' : '#A882FF';
  const ameHiHex = emeraldMix > 0.55 ? '#A8FFE0' : '#DEC8FF';

  return [
    {
      // 0: Wide Low Mirror Floor Outer Ring
      cx: 0, cy: floorWorldY, cz: 0.0,
      rx: 3.35 * rScale, ry: 3.35 * rScale,
      M: M_FLOOR,
      baseColor: goldWarmHex,
      hiColor: goldHex,
      alpha: masterAlpha * 0.56,
      lineW: 1.05,
      ticks: 48,
      tickLen: 0.12,
      tickOut: 1,
      starCount: 0,
      faceSafe: false,
      alwaysFloor: true,
    },
    {
      // 1: Wide Low Mirror Floor Inner Echo Ring
      cx: 0, cy: floorWorldY, cz: 0.0,
      rx: 2.38 * rScale, ry: 2.38 * rScale,
      M: M_FLOOR,
      baseColor: '#9666F5',
      hiColor: goldHex,
      alpha: masterAlpha * 0.34,
      lineW: 0.80,
      ticks: 0,
      tickLen: 0,
      tickOut: 1,
      starCount: 0,
      faceSafe: false,
      alwaysFloor: true,
    },
    {
      // 2: Grand Rear Cathedral Astrolabe Halo (massive vertical scale with 72 crisp Vernier ticks!)
      cx: 0, cy: 0.02, cz: 0.52,
      rx: lerp(2.15, 2.86, awakenExpand) * rScale,
      ry: lerp(2.15, 2.86, awakenExpand) * rScale,
      M: M_CATH,
      baseColor: goldWarmHex,
      hiColor: '#FFF4D4',
      alpha: masterAlpha * 0.72,
      lineW: 1.20,
      ticks: 72,
      tickLen: 0.16,
      tickOut: 1,
      starCount: 1,
      starSpeed: 0.24,
      starPhase: -0.95,
      faceSafe: true,
      alwaysFloor: false,
    },
    {
      // 3: Vast Widescreen Champagne-Gold Low Basin Sweep Arc (sweeps edge-to-edge below knees/chair!)
      cx: 0, cy: lerp(0.64, 1.12, awakenExpand), cz: 0.08,
      rx: lerp(3.15, 4.75, awakenExpand) * rScale,
      ry: lerp(2.55, 3.25, awakenExpand) * rScale,
      M: M_GOLD,
      baseColor: goldWarmHex,
      hiColor: '#FFF6DC',
      alpha: masterAlpha * 0.82,
      lineW: 1.55,
      ticks: 60,
      tickLen: 0.15,
      tickOut: 1,
      starCount: 2,
      starSpeed: 0.32,
      starPhase: 0.40,
      faceSafe: true,
      alwaysFloor: false,
    },
    {
      // 4: Vast Royal-Amethyst Sweeping Cathedral Wing Arc (wide widescreen amethyst wings behind shoulders!)
      cx: 0, cy: 0.06, cz: 0.68,
      rx: lerp(2.40, 3.80, awakenExpand) * rScale,
      ry: lerp(2.20, 2.95, awakenExpand) * rScale,
      M: M_AME,
      baseColor: ameHex,
      hiColor: ameHiHex,
      alpha: masterAlpha * 0.72,
      lineW: 1.28,
      ticks: 48,
      tickLen: 0.14,
      tickOut: 1,
      starCount: 1,
      starSpeed: -0.28,
      starPhase: 2.15,
      faceSafe: true,
      alwaysFloor: false,
    },
  ];
}

/**
 * Renders either the `'back'` (`zMid > splitZCam`) or `'front'` (`zMid <= splitZCam`) pass of the
 * 4 vast widescreen 3D optical light-arcs.
 * - Razor-thin depth-graded optical filaments (`0.7–2.2px`) with subtle luminous sheen & Vernier ticks.
 * - Guaranteed 100% Face-Clear Sanctuary Attenuation on foreground segments during holds!
 */
function renderOpticalArcsPass3D(ctx, cam, arcs, splitZCam, pass, t, sheen, S, holdFactor, faceScreen) {
  if (!arcs || arcs.length === 0) return;
  const isFront = pass === 'front';

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  const fxSanct = faceScreen ? faceScreen.x : cam.w * 0.5;
  const fySanct = faceScreen ? faceScreen.y : cam.h * 0.38;
  const fRx = cam.w * 0.17;
  const fRy = cam.h * 0.27;

  for (let aIdx = 0; aIdx < arcs.length; aIdx++) {
    const arc = arcs[aIdx];
    if (arc.alpha <= 0.008) continue;

    const M = arc.M;
    const xx = M[0], xy = M[1], xz = M[2];
    const yx = M[3], yy = M[4], yz = M[5];

    for (let s = 0; s <= ARC_SEGS; s++) {
      const ang = (s / ARC_SEGS) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const wx = arc.cx + (xx * ca * arc.rx + yx * sa * arc.ry);
      const wy = arc.cy + (xy * ca * arc.rx + yy * sa * arc.ry);
      const wz = arc.cz + (xz * ca * arc.rx + yz * sa * arc.ry);
      if (projectPoint3D(PROJ_A, wx, wy, wz, cam)) {
        ARC_SX[s] = PROJ_A[0];
        ARC_SY[s] = PROJ_A[1];
        ARC_SZ[s] = PROJ_A[2];
        ARC_OK[s] = 1;
      } else {
        ARC_OK[s] = 0;
      }
    }

    // Draw depth-graded optical arc segments with travelling silky sheen
    for (let s = 0; s < ARC_SEGS; s++) {
      if (!ARC_OK[s] || !ARC_OK[s + 1]) continue;
      const zMid = (ARC_SZ[s] + ARC_SZ[s + 1]) * 0.5;
      const inPass = isFront ? zMid <= splitZCam : zMid > splitZCam;
      if (!inPass) continue;

      const x0 = ARC_SX[s], y0 = ARC_SY[s];
      const x1 = ARC_SX[s + 1], y1 = ARC_SY[s + 1];
      if ((x0 < -90 && x1 < -90) || (x0 > cam.w + 90 && x1 > cam.w + 90)) continue;
      if ((y0 < -90 && y1 < -90) || (y0 > cam.h + 90 && y1 > cam.h + 90)) continue;

      // Guaranteed Face/Eye/Torso Sanctuary Attenuation for any foreground optical arc during holds!
      let clearGain = 1.0;
      if (isFront && arc.faceSafe && holdFactor > 0.02) {
        const mx = (x0 + x1) * 0.5;
        const my = (y0 + y1) * 0.5;
        const dn = Math.hypot((mx - fxSanct) / fRx, (my - fySanct) / fRy);
        const mask = smoothstep(0.68, 1.38, dn);
        clearGain = lerp(1.0, mask, holdFactor);
        if (clearGain <= 0.015) continue;
      }

      const ang = ((s + 0.5) / ARC_SEGS) * TAU;
      const depthFactor = clamp(5.6 / Math.max(0.95, zMid), 0.42, 1.58);
      const sheenWave = arc.alwaysFloor
        ? 0.18
        : Math.pow(Math.max(0, Math.cos(ang - sheen.phase + aIdx * 0.9)), 7) * sheen.intensity;

      const segA = arc.alpha * clearGain * (isFront ? 0.88 : 0.46) * clamp(0.62 + depthFactor * 0.38, 0.4, 1.2);
      const lw = clamp(arc.lineW * depthFactor * (0.85 + sheenWave * 0.35) * S, 0.58 * S, 2.35 * S);

      // Soft optical halo sheath (hairline bloom, NEVER solid pipe!)
      if (isFront && lw > 0.95 * S) {
        ctx.strokeStyle = rgba(arc.baseColor, segA * (0.20 + sheenWave * 0.16));
        ctx.lineWidth = lw * 3.1;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // Razor-sharp optical filament core
      ctx.strokeStyle = rgba(sheenWave > 0.42 ? arc.hiColor : arc.baseColor, clamp(segA * (0.86 + sheenWave * 0.38), 0, 0.96));
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // Delicate engraved radial Vernier degree micro-ticks (`media_1797860784759_b492cc7c.jpg` signature!)
    if (arc.ticks > 0 && arc.alpha > 0.12) {
      ctx.strokeStyle = rgba(arc.hiColor, arc.alpha * (isFront ? 0.36 : 0.20));
      ctx.lineWidth = Math.max(0.50, (isFront ? 0.78 : 0.58) * S);
      ctx.beginPath();
      for (let ti = 0; ti < arc.ticks; ti++) {
        const ang = (ti / arc.ticks) * TAU;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const isMajor = ti % 6 === 0;
        const tLen = arc.tickLen * (isMajor ? 1.55 : 0.85) * arc.tickOut;

        const ux = xx * ca + yx * sa;
        const uy = xy * ca + yy * sa;
        const uz = xz * ca + yz * sa;

        const wx0 = arc.cx + xx * ca * arc.rx + yx * sa * arc.ry;
        const wy0 = arc.cy + xy * ca * arc.rx + yy * sa * arc.ry;
        const wz0 = arc.cz + xz * ca * arc.rx + yz * sa * arc.ry;

        if (!projectPoint3D(PROJ_A, wx0, wy0, wz0, cam)) continue;
        const inPass = isFront ? PROJ_A[2] <= splitZCam : PROJ_A[2] > splitZCam;
        if (!inPass) continue;

        if (isFront && arc.faceSafe && holdFactor > 0.15) {
          const dn = Math.hypot((PROJ_A[0] - fxSanct) / fRx, (PROJ_A[1] - fySanct) / fRy);
          if (dn < 1.18) continue;
        }

        const wx1 = wx0 + ux * tLen;
        const wy1 = wy0 + uy * tLen;
        const wz1 = wz0 + uz * tLen;
        if (!projectPoint3D(PROJ_B, wx1, wy1, wz1, cam)) continue;

        ctx.moveTo(PROJ_A[0], PROJ_A[1]);
        ctx.lineTo(PROJ_B[0], PROJ_B[1]);
      }
      ctx.stroke();
    }

    // Pinpoint orbiting `✦` star glints gliding gracefully along the optical arcs
    if (arc.starCount > 0 && arc.alpha > 0.15) {
      for (let k = 0; k < arc.starCount; k++) {
        const sAng = arc.starPhase + t * arc.starSpeed + k * Math.PI;
        const ca = Math.cos(sAng);
        const sa = Math.sin(sAng);
        const wx = arc.cx + (xx * ca * arc.rx + yx * sa * arc.ry);
        const wy = arc.cy + (xy * ca * arc.rx + yy * sa * arc.ry);
        const wz = arc.cz + (xz * ca * arc.rx + yz * sa * arc.ry);
        if (!projectPoint3D(PROJ_A, wx, wy, wz, cam)) continue;
        const inPass = isFront ? PROJ_A[2] <= splitZCam : PROJ_A[2] > splitZCam;
        if (!inPass) continue;
        if (isFront && arc.faceSafe && holdFactor > 0.15) {
          const dn = Math.hypot((PROJ_A[0] - fxSanct) / fRx, (PROJ_A[1] - fySanct) / fRy);
          if (dn < 1.25) continue;
        }
        const ds = clamp(5.6 / Math.max(1.0, PROJ_A[2]), 0.55, 1.35);
        const sr = 8.5 * ds * S;
        const saVal = arc.alpha * (isFront ? 0.88 : 0.45);
        stampGlow(ctx, PROJ_A[0], PROJ_A[1], sr * 2.1, arc.baseColor, saVal * 0.30, true);
        drawCrispCrossFlare(ctx, PROJ_A[0], PROJ_A[1], sr, arc.hiColor, saVal);
      }
    }
  }

  ctx.restore();
}

/**
 * Subtle Diegetic Micro-Constellation Ticks in Far-Left Negative Space
 * (Echoing `media_1797860784759_b492cc7c.jpg`'s faint observatory ticks, strictly <= 22% luminance!)
 */
function drawFarLeftMicroConstellation(ctx, w, h, t, beat, S, alpha) {
  if (alpha <= 0.01) return;
  const high = beat?.high || 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const groups = [
    { x: w * 0.165, y: h * 0.365, count: 6, ph: 0.4 },
    { x: w * 0.215, y: h * 0.445, count: 5, ph: 1.9 },
    { x: w * 0.205, y: h * 0.545, count: 6, ph: 3.2 },
  ];

  for (let g = 0; g < groups.length; g++) {
    const gr = groups[g];
    const gx = gr.x + Math.sin(t * 0.28 + gr.ph) * 4 * S;
    const gy = gr.y + Math.cos(t * 0.22 + gr.ph) * 3 * S;
    const baseA = alpha * (0.16 + 0.06 * Math.sin(t * 1.4 + gr.ph) + high * 0.04);

    ctx.strokeStyle = rgba('#D8D2F2', baseA);
    ctx.lineWidth = Math.max(0.6, 0.85 * S);
    ctx.beginPath();
    const gap = 7.2 * S;
    for (let k = 0; k < gr.count; k++) {
      const tx = gx + k * gap;
      const th = (k % 3 === 1 ? 10.5 : 6.0) * S;
      ctx.moveTo(tx, gy - th * 0.5);
      ctx.lineTo(tx, gy + th * 0.5);
    }
    ctx.stroke();

    // Tiny companion `+` crosshair at right end of each tick cluster
    const px = gx + gr.count * gap + 6 * S;
    drawCrispCrossFlare(ctx, px, gy, 4.2 * S, '#FFE6A3', baseA * 1.45);
  }

  ctx.restore();
}

// -----------------------------------------------------------------------------
// 8. Nested Mini-Orbital Celestial Star Core (Shot 2 Upper-Left & Shot 3 Fallen Floor Star),
//    15s Snare Cross-Flare, 16s Full-Widescreen Anamorphic Gold Burst & Emerald Singularity
// -----------------------------------------------------------------------------
function drawNestedMiniOrbitalStar3D(ctx, cam, wx, wy, wz, t, S, opts = {}) {
  const {
    alpha = 1.0,
    burst = 0,
    clampSafeUpper = false,
    drawMirrorTwin = false,
    floorWorldY = 1.60,
    accentHex = '#9B6BFF',
    snareAnamorphic = 0,
  } = opts;
  if (alpha <= 0.01) return;

  if (!projectPoint3D(PROJ_A, wx, wy, wz, cam)) return;
  let sx = PROJ_A[0];
  let sy = PROJ_A[1];

  if (clampSafeUpper) {
    sx = clamp(sx, cam.w * 0.28, cam.w * 0.40);
    sy = clamp(sy, cam.h * 0.155, cam.h * 0.225);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Two whisper-thin tilted mini-orbital ellipses cradling the star (matching `media_1797860784759_b492cc7c.jpg`!)
  const rx1 = (38 + burst * 12) * S;
  const ry1 = (15 + burst * 5) * S;
  const rx2 = (28 + burst * 9) * S;
  const ry2 = (12 + burst * 4) * S;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.24 + Math.sin(t * 0.55) * 0.08);
  ctx.strokeStyle = rgba('#FFE6A3', 0.44 * alpha);
  ctx.lineWidth = Math.max(0.6, 0.88 * S);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx1, ry1, 0, 0, TAU);
  ctx.stroke();

  ctx.rotate(0.68 + Math.cos(t * 0.48) * 0.08);
  ctx.strokeStyle = rgba(accentHex, 0.38 * alpha);
  ctx.lineWidth = Math.max(0.55, 0.78 * S);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx2, ry2, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();

  const rCore = (15 + burst * 14) * S;
  stampGlow(ctx, sx, sy, rCore * 2.5, accentHex, (0.24 + burst * 0.22) * alpha, true);
  stampGlow(ctx, sx, sy, rCore * 1.15, '#FFE6A3', (0.48 + burst * 0.28) * alpha, true);
  drawCrispCrossFlare(ctx, sx, sy, rCore * 1.42, '#FFF9E8', clamp(0.92 + burst * 0.12, 0, 1) * alpha);

  // Double-snare razor-thin anamorphic golden cross-flare locking onto the fallen star (15.10s / 15.55s)
  if (snareAnamorphic > 0.02) {
    const beamW = (140 + snareAnamorphic * 280) * S;
    const grad = ctx.createLinearGradient(sx - beamW, sy, sx + beamW, sy);
    grad.addColorStop(0.0, 'rgba(255,230,163,0)');
    grad.addColorStop(0.35, rgba('#E9BA66', 0.42 * snareAnamorphic * alpha));
    grad.addColorStop(0.50, rgba('#FFF8E4', 0.92 * snareAnamorphic * alpha));
    grad.addColorStop(0.65, rgba('#E9BA66', 0.42 * snareAnamorphic * alpha));
    grad.addColorStop(1.0, 'rgba(255,230,163,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(0.8, 1.45 * S);
    ctx.beginPath();
    ctx.moveTo(sx - beamW, sy);
    ctx.lineTo(sx + beamW, sy);
    ctx.stroke();
  }

  // Crisp twin mirror reflection right underneath on the wet obsidian floor
  if (drawMirrorTwin && wy < floorWorldY) {
    const refWy = 2 * floorWorldY - wy;
    if (projectPoint3D(PROJ_B, wx, refWy, wz, cam)) {
      const rx = PROJ_B[0];
      const ry = PROJ_B[1];
      stampGlow(ctx, rx, ry, rCore * 1.85, '#E9BA66', (0.26 + burst * 0.18) * alpha, true);
      drawCrispCrossFlare(ctx, rx, ry, rCore * 0.82, '#FFE8AD', 0.66 * alpha);

      if (projectPoint3D(PROJ_C, wx, floorWorldY, wz, cam)) {
        ctx.save();
        ctx.translate(PROJ_C[0], PROJ_C[1]);
        ctx.scale(2.6, 0.22);
        stampGlow(ctx, 0, 0, rCore * 1.75, '#FFE6A3', (0.32 + burst * 0.20) * alpha, true);
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * 16.00s Rock Drop: Crisp Full-Widescreen Anamorphic Champagne-Gold Star Burst (`0.22s` peak)
 * High-contrast black-gold — NEVER milky white washout!
 */
function drawRockAnamorphicBurst(ctx, cam, t, S) {
  const dt = t - 16.0;
  if (dt < -0.02 || dt > 0.48) return;
  if (!projectPoint3D(PROJ_A, 0, HERO_CY, 0, cam)) return;

  const env = Math.exp(-Math.pow((dt - 0.04) / 0.13, 2));
  if (env <= 0.01) return;

  const cx = PROJ_A[0];
  const cy = PROJ_A[1];
  const halfW = cam.w * (0.44 + env * 0.12);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Full-widescreen razor-thin champagne-gold anamorphic lens flare
  const grad = ctx.createLinearGradient(cx - halfW, cy, cx + halfW, cy);
  grad.addColorStop(0.0, 'rgba(233,186,102,0)');
  grad.addColorStop(0.24, rgba('#A070FF', env * 0.26));
  grad.addColorStop(0.42, rgba('#E9BA66', env * 0.68));
  grad.addColorStop(0.50, rgba('#FFF6DC', env * 0.96));
  grad.addColorStop(0.58, rgba('#E9BA66', env * 0.68));
  grad.addColorStop(0.76, rgba('#A070FF', env * 0.26));
  grad.addColorStop(1.0, 'rgba(233,186,102,0)');

  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(1.2, (2.4 + env * 2.2) * S);
  ctx.beginPath();
  ctx.moveTo(cx - halfW, cy);
  ctx.lineTo(cx + halfW, cy);
  ctx.stroke();

  // Secondary whisper-thin vertical star spike + controlled gold core (black-gold contrast preserved!)
  stampGlow(ctx, cx, cy, 155 * S, '#E9BA66', env * 0.36, true);
  drawCrispCrossFlare(ctx, cx, cy, (72 + env * 96) * S, '#FFF4D2', env * 0.94);

  ctx.restore();
}

function drawEmeraldHandoffSingularity(ctx, w, h, t, S) {
  const dotP = smoothstep(28.80, 29.66, t);
  if (dotP <= 0.005) return;

  const cx = w * 0.5;
  const cy = h * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  stampGlow(ctx, cx, cy, lerp(64, 32, dotP) * S, '#5CFFB0', 0.56 * dotP, true);
  stampGlow(ctx, cx, cy, 13 * S, '#E8FFF4', 0.95 * dotP, false);
  drawCrispCrossFlare(ctx, cx, cy, lerp(36, 17, dotP) * S, '#78FFBE', 0.94 * dotP);
  ctx.restore();
}

// -----------------------------------------------------------------------------
// 9. Core 24,000-Particle True-3D Gilded-Obsidian Sculpture Engine
//    - Shot 1 (`00:00–02.60s`): Exact `5c9cb77` Diagonal Milky-Way Galaxy -> Boots-Upward Condensation!
//    - Morphs (`06.10–08.15`, `10.85–12.85`, `16.00–18.40`, `27.07–29.74`): Hollow 3D Orbital Silk Ribbons/Rings!
//    - Holds: Razor-sharp `source-over` Obsidian Velvet Core + Antique Champagne-Gold Rim + Jewel Eyes!
// -----------------------------------------------------------------------------
function renderVolumetricSwarm3D(ctx, poses, cam, t, beat, floorWorldY, S, opts) {
  const {
    alpha = 1.0,
    eyeIgnite = 0,
    eyeSparkle = 0,
    rimSweepY = -9,
    rimSweepStr = 0,
    reflectAlpha = 0,
    emeraldCool = 0,
  } = opts;

  if (alpha <= 0.005 || !poses.walk) return;

  const pWalk = poses.walk;
  const pPoint = poses.point || pWalk;
  const pSquat = poses.squat || pWalk;
  const pChair = poses.chair || pWalk;

  const count = MAX_PTS;
  const high = beat?.high || 0;

  let actCoreLen = 0;
  let actRimLen = 0;
  let actEyeLen = 0;
  let actHotLen = 0;
  let actRefLen = 0;
  let flareCount = 0;

  // Timeline Phases:
  // 0: 00.00–02.60 Diagonal Milky-Way Golden-Amethyst Galaxy -> Boots-Upward Condensation into `walk`
  // 1: 02.60–06.10 Hold 1 (`scene1_walk_cloud`, UI-free iconic restoration)
  // 2: 06.10–08.15 Hollow 3D Curved Golden-Amethyst Silk Ribbon -> `scene1_point_cloud`
  // 3: 08.15–10.85 Hold 2 (`scene1_point_cloud`, 10.00s first heterochromatic eye awakening)
  // 4: 10.85–12.85 Hollow 3D Descending Golden-Amethyst Ring Veil -> Mirror Splash -> `scene1_squat_cloud`
  // 5: 12.85–16.00 Hold 3 (`scene1_squat_cloud` + 15.10/15.55s double-snare poise)
  // 6: 16.00–18.40 16s ROCK DROP Massive Hollow Sweeping Golden-Violet Galactic Ring -> `stardust_chair`
  // 7: 18.40–27.07 Hold 4 (`stardust_chair`, Monumental pure-particle throne + slow cinema dolly push)
  // 8: 27.07–29.74 Closing Hollow Tilted Emerald-Gold Stardust Ring -> exact `(0.5w, 0.5h)` emerald dot
  const phase =
    t < 2.60 ? 0 :
    t < 6.10 ? 1 :
    t < 8.15 ? 2 :
    t < 10.85 ? 3 :
    t < 12.85 ? 4 :
    t < 16.00 ? 5 :
    t < 18.40 ? 6 :
    t < 27.07 ? 7 : 8;

  const eGather = clamp((t - 0.08) / 2.48, 0, 1);
  const uWalkToPoint = clamp((t - 6.10) / 2.05, 0, 1);
  const uPointToSquat = clamp((t - 10.85) / 2.00, 0, 1);
  const uSquatToChair = clamp((t - 16.00) / 2.40, 0, 1);
  const uCollapse = clamp((t - 27.07) / 2.67, 0, 1);
  const uFoldRing = smoothstep(0.0, 0.56, uCollapse);
  const uShrinkDot = easeInOutQuint(smoothstep(0.52, 0.97, uCollapse));

  const closeTiltCos = Math.cos(0.46);
  const closeTiltSin = Math.sin(0.46);
  const closeRollCos = Math.cos(-0.34);
  const closeRollSin = Math.sin(-0.34);

  const doReflect = reflectAlpha > 0.015;
  const isHold = phase === 1 || phase === 3 || phase === 5 || phase === 7;

  // Star guide position during Shot 1 gather for subtle organic swirl attraction
  const p1Orbit = clamp(t / 6.10, 0, 1);
  const s1Ang = lerp(Math.PI * 1.12, Math.PI * 1.94, p1Orbit * 0.72 + p1Orbit * p1Orbit * 0.28);
  evalShot1EllipsePt(ARC_PT, s1Ang, t);
  const g1x = ARC_PT[0];
  const g1y = ARC_PT[1];

  for (let i = 0; i < count; i++) {
    const sA = SEED_A[i];
    const sB = SEED_B[i];
    const sC = SEED_C[i];
    const sD = SEED_D[i];
    const sE = SEED_E[i];
    const gx = GAUSS_X[i];
    const gy = GAUSS_Y[i];
    const gz = GAUSS_Z[i];

    let wx = 0;
    let wy = HERO_CY;
    let wz = 0;
    let cr = 238;
    let cg = 190;
    let cb = 104;
    let rim = 0.65;
    let tg = 0;
    let extraGold = 0;
    let inMorph = 0;
    let particleVis = 1.0;

    if (phase === 0) {
      // EXACT `5c9cb77` Diagonal Milky-Way Golden-Amethyst Galaxy -> Boots-Upward Condensation into `walk`!
      const wi = i < pWalk.count ? i : i % pWalk.count;
      const wax = pWalk.x[wi];
      const way = pWalk.y[wi];
      const waz = pWalk.z[wi];

      // Boots at bottom (`way ≈ +1.62`, `yNorm = 0`) condense FIRST; crown (`way ≈ -1.68`, `yNorm = 1`) last!
      const yNorm = clamp((1.62 - way) / 3.30, 0, 1);
      const startT = clamp(yNorm * 0.24 + sA * 0.24, 0, 0.48);
      const lp = clamp((eGather - startT) / Math.max(0.46, 1 - startT), 0, 1);
      const pull = easeInOutCubic(lp);
      const rem = 1 - pull;
      inMorph = rem;

      const along = (sB - 0.5) * 6.4; // Sweeping diagonal galaxy across entire 16:9 widescreen!
      const galX = along * 0.88 + gx * 0.72 + Math.sin(t * 0.85 + sC * TAU) * 0.20;
      const galY = HERO_CY - along * 0.40 + gy * 0.48 + Math.cos(t * 0.75 + sD * TAU) * 0.14;
      const galZ = along * 0.38 + gz * 0.92 - 0.22;

      const swEnv = pull * rem * 2.1;
      const swAng = rem * 1.45 + sC * 0.75;
      const baseX = lerp(galX, wax, pull);
      const baseY = lerp(galY, way, pull);
      const baseZ = lerp(galZ, waz, pull);
      const cS = Math.cos(swAng * swEnv * 0.42);
      const sS = Math.sin(swAng * swEnv * 0.42);
      wx = baseX * cS - baseZ * sS + (g1x - baseX) * swEnv * 0.08;
      wy = baseY + (g1y - baseY) * swEnv * 0.06;
      wz = baseX * sS + baseZ * cS;

      // Exact `5c9cb77` 65% warm antique gold + 35% deep amethyst galaxy stardust palette
      const isGoldGal = sD < 0.65;
      const galR = isGoldGal ? lerp(218, 255, sB) : lerp(92, 188, sB);
      const galG = isGoldGal ? lerp(158, 232, sB) : lerp(52, 134, sB);
      const galB = isGoldGal ? lerp(64, 152, sB) : lerp(186, 255, sB);

      cr = lerp(galR, pWalk.coreR[wi], pull);
      cg = lerp(galG, pWalk.coreG[wi], pull);
      cb = lerp(galB, pWalk.coreB[wi], pull);
      rim = lerp(isGoldGal ? 0.58 + sB * 0.34 : 0.46 + sB * 0.28, pWalk.rimScore[wi], pull);
      tg = pull > 0.78 ? pWalk.tag[wi] : 0;
      particleVis = smoothstep(0.0, 0.22, eGather + sA * 0.14);
    } else if (phase === 1) {
      // Hold 1: Iconic UI-Free `scene1_walk_cloud`
      const wi = i < pWalk.count ? i : i % pWalk.count;
      wx = pWalk.x[wi];
      wy = pWalk.y[wi];
      wz = pWalk.z[wi];
      cr = pWalk.coreR[wi];
      cg = pWalk.coreG[wi];
      cb = pWalk.coreB[wi];
      rim = pWalk.rimScore[wi];
      tg = pWalk.tag[wi];
    } else if (phase === 2) {
      // Transition 1->2 (`06.10–08.15s`): Crisp OPEN HOLLOW 3D Curved Golden-Amethyst Silk Ring -> `point`
      const ia = i < pWalk.count ? i : i % pWalk.count;
      const ib = PERM_12[i] < pPoint.count ? PERM_12[i] : PERM_12[i] % pPoint.count;
      const stagger = clamp((pWalk.x[ia] + 1.0) * 0.04 + sE * 0.10, 0, 0.15);
      const uRaw = clamp((uWalkToPoint - stagger) / (1 - stagger), 0, 1);
      const u = easeInOutCubic(uRaw);
      const openUp = easeOutCubic(clamp(uRaw / 0.22, 0, 1));
      const closeDown = 1 - smoothstep(0.60, 0.96, uRaw);
      const ringEnv = openUp * closeDown;
      inMorph = ringEnv;

      // Guaranteed OPEN HOLLOW tilted 3D golden-amethyst orbital silk ring (`r ∈ [1.50, 2.15]`, dark center void!)
      const orbR = lerp(1.52, 2.16, Math.pow(sA, 0.72));
      const orbAng = sB * TAU + u * Math.PI * 1.85 + (t - 6.10) * 1.25;
      const tubeA = sC * TAU;
      const tubeR = 0.085 + sD * 0.085;
      const lx = (orbR + Math.cos(tubeA) * tubeR) * Math.cos(orbAng);
      const ly = (orbR + Math.cos(tubeA) * tubeR) * Math.sin(orbAng);
      const lz = Math.sin(tubeA) * tubeR * 0.72 + Math.sin(orbAng * 2.0) * 0.18;

      const cX = Math.cos(0.42), sX = Math.sin(0.42);
      const cY = Math.cos(-0.36 + uRaw * 0.52), sY = Math.sin(-0.36 + uRaw * 0.52);
      const y1 = ly * cX - lz * sX;
      const z1 = ly * sX + lz * cX;
      const rx = lx * cY + z1 * sY + 0.16 * u;
      const ry = HERO_CY + y1;
      const rz = -lx * sY + z1 * cY;

      const mixR = clamp(ringEnv, 0, 1);
      wx = lerp(lerp(pWalk.x[ia], pPoint.x[ib], u), rx, mixR);
      wy = lerp(lerp(pWalk.y[ia], pPoint.y[ib], u), ry, mixR);
      wz = lerp(lerp(pWalk.z[ia], pPoint.z[ib], u), rz, mixR);

      const gld = smoothstep(0.32, 0.88, sC);
      const rR = lerp(128, 248, gld);
      const rG = lerp(78, 206, gld);
      const rB = lerp(228, 114, gld);
      cr = lerp(lerp(pWalk.coreR[ia], pPoint.coreR[ib], u), rR, mixR * 0.78);
      cg = lerp(lerp(pWalk.coreG[ia], pPoint.coreG[ib], u), rG, mixR * 0.78);
      cb = lerp(lerp(pWalk.coreB[ia], pPoint.coreB[ib], u), rB, mixR * 0.78);
      rim = clamp(lerp(pWalk.rimScore[ia], pPoint.rimScore[ib], u) + mixR * (sA > 0.72 ? 0.24 : 0.08), 0, 1);
      tg = uRaw > 0.92 ? pPoint.tag[ib] : 0;
    } else if (phase === 3) {
      // Hold 2: `scene1_point_cloud`
      const ib = PERM_12[i] < pPoint.count ? PERM_12[i] : PERM_12[i] % pPoint.count;
      wx = pPoint.x[ib];
      wy = pPoint.y[ib];
      wz = pPoint.z[ib];
      cr = pPoint.coreR[ib];
      cg = pPoint.coreG[ib];
      cb = pPoint.coreB[ib];
      rim = pPoint.rimScore[ib];
      tg = pPoint.tag[ib];
    } else if (phase === 4) {
      // Transition 2->3 (`10.85–12.85s`): Hollow 3D Descending Golden Ring Veil -> Mirror Splash -> `squat`
      const ib = PERM_12[i] < pPoint.count ? PERM_12[i] : PERM_12[i] % pPoint.count;
      const ic = PERM_23[i] < pSquat.count ? PERM_23[i] : PERM_23[i] % pSquat.count;
      const stagger = clamp((pPoint.y[ib] + 1.6) * 0.06 + sD * 0.12, 0, 0.20);
      const u = easeInOutCubic(clamp((uPointToSquat - stagger) / (1 - stagger), 0, 1));
      const env = Math.sin(u * Math.PI);
      const ringEnv = Math.pow(env, 0.56);
      inMorph = ringEnv;

      const veilCenterY = lerp(-0.85, floorWorldY - 0.22, smoothstep(0.08, 0.84, u));
      const veilR = lerp(1.95, 1.38, sA * 0.55) * (0.90 + sC * 0.18);
      const veilAng = sB * TAU + (t - 10.85) * 1.85;
      const lx = Math.cos(veilAng) * veilR;
      const ly = Math.sin(veilAng) * veilR * 0.54 + (sD - 0.5) * 0.18;
      const lz = Math.sin(veilAng) * veilR * 0.78;

      const mixF = clamp(ringEnv * 1.05, 0, 1);
      wx = lerp(lerp(pPoint.x[ib], pSquat.x[ic], u), lx + 0.12, mixF);
      wy = lerp(lerp(pPoint.y[ib], pSquat.y[ic], u), veilCenterY + ly, mixF);
      wz = lerp(lerp(pPoint.z[ib], pSquat.z[ic], u), lz, mixF);

      const gld = smoothstep(0.32, 0.85, sB);
      cr = lerp(lerp(pPoint.coreR[ib], pSquat.coreR[ic], u), lerp(128, 248, gld), mixF * 0.76);
      cg = lerp(lerp(pPoint.coreG[ib], pSquat.coreG[ic], u), lerp(76, 206, gld), mixF * 0.76);
      cb = lerp(lerp(pPoint.coreB[ib], pSquat.coreB[ic], u), lerp(228, 110, gld), mixF * 0.76);
      rim = clamp(lerp(pPoint.rimScore[ib], pSquat.rimScore[ic], u) + mixF * 0.14, 0, 1);
      tg = u > 0.92 ? pSquat.tag[ic] : u < 0.14 ? pPoint.tag[ib] : 0;
    } else if (phase === 5) {
      // Hold 3: `scene1_squat_cloud`
      const ic = PERM_23[i] < pSquat.count ? PERM_23[i] : PERM_23[i] % pSquat.count;
      wx = pSquat.x[ic];
      wy = pSquat.y[ic];
      wz = pSquat.z[ic];
      cr = pSquat.coreR[ic];
      cg = pSquat.coreG[ic];
      cb = pSquat.coreB[ic];
      rim = pSquat.rimScore[ic];
      tg = pSquat.tag[ic];
    } else if (phase === 6) {
      // Transition 3->4 (`16.00–18.40s` — 16s ROCK DROP!):
      // Massive HOLLOW Sweeping Golden-Violet Galactic Ring (`r ∈ [1.65, 2.45]`, clear dark inner void!) -> `chair`
      const ic = PERM_23[i] < pSquat.count ? PERM_23[i] : PERM_23[i] % pSquat.count;
      const id = PERM_34[i] < pChair.count ? PERM_34[i] : PERM_34[i] % pChair.count;
      const stagger = clamp((1.65 - pChair.y[id]) * 0.04 + sE * 0.10, 0, 0.15);
      const uRaw = clamp((uSquatToChair - stagger) / (1 - stagger), 0, 1);
      const u = easeInOutCubic(uRaw);
      const burstUp = easeOutCubic(clamp(uRaw / 0.22, 0, 1));
      const settleDown = 1 - smoothstep(0.58, 0.96, uRaw);
      const ringEnv = burstUp * settleDown;
      inMorph = ringEnv;

      const vR = lerp(1.68, 2.48, Math.pow(sA, 0.68));
      const vAng = sB * TAU + (t - 16.00) * (2.6 - u * 0.9);
      const tubeA = sC * TAU;
      const tubeR = 0.10 + sD * 0.11;
      const lx = (vR + Math.cos(tubeA) * tubeR) * Math.cos(vAng);
      const ly = (vR + Math.cos(tubeA) * tubeR) * Math.sin(vAng);
      const lz = Math.sin(tubeA) * tubeR * 0.70;

      const tiltX = 0.34 * Math.cos((t - 16.0) * 0.85);
      const tiltY = -0.42 + uRaw * 0.60;
      const cX = Math.cos(tiltX), sX = Math.sin(tiltX);
      const cY = Math.cos(tiltY), sY = Math.sin(tiltY);
      const y1 = ly * cX - lz * sX;
      const z1 = ly * sX + lz * cX;
      const vx = lx * cY + z1 * sY;
      const vy = HERO_CY + y1;
      const vz = -lx * sY + z1 * cY;

      const mixV = clamp(ringEnv, 0, 1);
      wx = lerp(lerp(pSquat.x[ic], pChair.x[id], u), vx, mixV);
      wy = lerp(lerp(pSquat.y[ic], pChair.y[id], u), vy, mixV);
      wz = lerp(lerp(pSquat.z[ic], pChair.z[id], u), vz, mixV);

      const crest = 0.5 + 0.5 * Math.cos(vAng * 2.0 - t * 2.4);
      const gld = smoothstep(0.28, 0.86, sC * 0.58 + crest * 0.42);
      cr = lerp(lerp(pSquat.coreR[ic], pChair.coreR[id], u), lerp(132, 255, gld), mixV * 0.82);
      cg = lerp(lerp(pSquat.coreG[ic], pChair.coreG[id], u), lerp(76, 214, gld), mixV * 0.82);
      cb = lerp(lerp(pSquat.coreB[ic], pChair.coreB[id], u), lerp(234, 120, gld), mixV * 0.82);
      rim = clamp(lerp(pSquat.rimScore[ic], pChair.rimScore[id], u) + mixV * (0.12 + crest * 0.22), 0, 1);
      tg = uRaw > 0.93 ? pChair.tag[id] : 0;
    } else if (phase === 7) {
      // Hold 4: Monumental Pure-Particle `stardust_chair`
      const id = PERM_34[i] < pChair.count ? PERM_34[i] : PERM_34[i] % pChair.count;
      wx = pChair.x[id];
      wy = pChair.y[id];
      wz = pChair.z[id];
      cr = pChair.coreR[id];
      cg = pChair.coreG[id];
      cb = pChair.coreB[id];
      rim = pChair.rimScore[id];
      tg = pChair.tag[id];
    } else {
      // Phase 8 (`27.07–29.74s`): Seated stardust -> ONE crisp hollow tilted emerald-gold ring -> exact center emerald dot
      const id = PERM_34[i] < pChair.count ? PERM_34[i] : PERM_34[i] % pChair.count;
      const stagger = clamp(sE * 0.22, 0, 0.22);
      const fRing = easeInOutCubic(clamp((uFoldRing - stagger) / (1 - stagger), 0, 1));
      inMorph = fRing;

      const ringAng = sB * TAU + (t - 27.07) * (2.6 + uCollapse * 4.4);
      const ringRad = lerp(2.05, 0.008, uShrinkDot) * (0.93 + sC * 0.14 * (1 - uShrinkDot * 0.85));
      const tube = (sD - 0.5) * 0.11 * (1 - uShrinkDot * 0.92);

      const lx = Math.cos(ringAng) * ringRad;
      const lz0 = Math.sin(ringAng) * ringRad;
      const ly1 = tube * closeTiltCos - lz0 * closeTiltSin;
      const lz1 = tube * closeTiltSin + lz0 * closeTiltCos;
      const rx = lx * closeRollCos - ly1 * closeRollSin;
      const ry = lx * closeRollSin + ly1 * closeRollCos;
      const rz = lz1;

      wx = lerp(pChair.x[id], rx, fRing);
      wy = lerp(pChair.y[id], ry, fRing);
      wz = lerp(pChair.z[id], rz, fRing);

      const ringGold = smoothstep(0.25, 0.85, sC);
      cr = lerp(pChair.coreR[id], lerp(142, 248, ringGold), fRing * 0.78);
      cg = lerp(pChair.coreG[id], lerp(112, 222, ringGold), fRing * 0.78);
      cb = lerp(pChair.coreB[id], lerp(230, 134, ringGold), fRing * 0.78);
      rim = clamp(lerp(pChair.rimScore[id], 0.80, fRing), 0, 1);
      tg = fRing < 0.28 ? pChair.tag[id] : 0;
    }

    if (particleVis <= 0.01) continue;

    // Gentle serene living micro-sway on holds (ZERO beat-shake, ZERO wind dashes!)
    if (isHold && tg !== 1 && tg !== 2) {
      const swayAmp = 0.0065 * (0.35 + rim * 0.65);
      wx += Math.sin(t * 1.15 + wy * 1.6 + sA * TAU) * swayAmp;
      wy += Math.cos(t * 0.92 + wx * 1.5 + sB * TAU) * swayAmp * 0.65;
    }

    // Heterochromatic Eye Dormancy before 10.00s & Jewel Ignition
    let isActiveEye = false;
    if (tg === 1 || tg === 2) {
      if (eyeIgnite < 0.02) {
        cr = 34;
        cg = 18;
        cb = 66;
        rim = 0.24;
      } else {
        isActiveEye = true;
        cr = clamp(lerp(34, cr, eyeIgnite), 0, 255);
        cg = clamp(lerp(18, cg, eyeIgnite), 0, 255);
        cb = clamp(lerp(66, cb, eyeIgnite), 0, 255);
        rim = 1.0;
      }
    }

    // Champagne-Gold Rim-Light Wave (4.00s / 10.00s / 4-beat rock bars)
    if (rimSweepStr > 0.01 && !isActiveEye) {
      const dSw = Math.abs(wy - rimSweepY);
      if (dSw < 0.48) {
        const sw = (1 - dSw / 0.48) * rimSweepStr * (0.35 + rim * 0.65);
        extraGold = Math.max(extraGold, sw);
      }
    }
    if (extraGold > 0.01 && !isActiveEye) {
      cr = lerp(cr, 255, extraGold * 0.78);
      cg = lerp(cg, 228, extraGold * 0.78);
      cb = lerp(cb, 146, extraGold * 0.78);
    }

    // Final Emerald Cooling (27.45–29.74s)
    if (emeraldCool > 0.01) {
      const ec = clamp(emeraldCool * (0.78 + sA * 0.30), 0, 1);
      cr = lerp(cr, 92, ec);
      cg = lerp(cg, 255, ec);
      cb = lerp(cb, 176, ec);
    }

    if (!projectPoint3D(PROJ_A, wx, wy, wz, cam)) continue;
    const sx = PROJ_A[0];
    const sy = PROJ_A[1];
    const persp = PROJ_A[3];
    if (sx < -24 || sx > cam.w + 24 || sy < -24 || sy > cam.h + 24) continue;

    const depthScale = clamp(persp / (cam.focal / 5.6), 0.55, 1.85);
    const tw = 0.74 + 0.26 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const baseSz = (isActiveEye ? 1.55 : rim > 0.72 ? 1.38 : rim > 0.44 ? 1.18 : 1.58) * SIZE_JITTER[i];
    const sz = clamp(baseSz * depthScale * S * (0.90 + high * 0.08), 0.80 * S, 3.5 * S);

    const lumAlpha = clamp(alpha * particleVis * (0.80 + tw * 0.20), 0, 1);
    if (lumAlpha <= 0.03) continue;

    SCR_X[i] = sx;
    SCR_Y[i] = sy;
    SCR_SZ[i] = sz;

    if (isActiveEye) {
      // Dedicated saturated `source-over` gemstone eye pass (ZERO white neon button blowout!)
      const eScale = lumAlpha * (0.96 + eyeSparkle * 0.14);
      const qR = clamp(Math.round((cr * eScale) / 17), 0, 15);
      const qG = clamp(Math.round((cg * eScale) / 17), 0, 15);
      const qB = clamp(Math.round((cb * eScale) / 17), 0, 15);
      const eBucket = (qR << 8) | (qG << 4) | qB;
      if (HEAD_EYE[eBucket] === 0) ACTIVE_EYE[actEyeLen++] = eBucket;
      NEXT_EYE[i] = HEAD_EYE[eBucket];
      HEAD_EYE[eBucket] = i + 1;

      if (sE > 0.91) {
        const hScale = lumAlpha * (0.16 + eyeSparkle * 0.10);
        const hR = clamp(Math.round((cr * hScale) / 17), 0, 15);
        const hG = clamp(Math.round((cg * hScale) / 17), 0, 15);
        const hB = clamp(Math.round((cb * hScale) / 17), 0, 15);
        const hBucket = (hR << 8) | (hG << 4) | hB;
        if (HEAD_HOT[hBucket] === 0) ACTIVE_HOT[actHotLen++] = hBucket;
        NEXT_HOT[i] = HEAD_HOT[hBucket];
        HEAD_HOT[hBucket] = i + 1;
      }
    } else {
      // Strict Exposure Discipline (matching `5c9cb77` razor-sharp velvet + spun gold, ZERO cotton-ball overexposure!):
      // - Core & Primary Rim rendered `source-over` (`HEAD_CORE` & `HEAD_RIM`) so dark velvet gaps stay razor crisp!
      // - Only sparse top specular peaks & diamond ornaments (`~4–7%`) go to additive `HEAD_HOT` with clamped gain <= 0.30 during morphs!
      const isHot =
        tg === 3 ||
        (inMorph > 0.25 ? sE > 0.945 && rim > 0.56 : rim > 0.89 && tw > 0.86);
      const isRim = !isHot && rim >= 0.42;

      const hotGain = inMorph > 0.2 ? lerp(0.54, 0.28, clamp(inMorph, 0, 1)) : 0.62;
      const rScale = lumAlpha * (isHot ? hotGain : isRim ? 0.96 : 0.92);
      const qR = clamp(Math.round((cr * rScale) / 17), 0, 15);
      const qG = clamp(Math.round((cg * rScale) / 17), 0, 15);
      const qB = clamp(Math.round((cb * rScale) / 17), 0, 15);
      const bucket = (qR << 8) | (qG << 4) | qB;

      if (isHot) {
        if (HEAD_HOT[bucket] === 0) ACTIVE_HOT[actHotLen++] = bucket;
        NEXT_HOT[i] = HEAD_HOT[bucket];
        HEAD_HOT[bucket] = i + 1;

        if (
          flareCount < FLARE_MAX &&
          ((inMorph > 0.25 && (i % 347 === 0) && tw > 0.72) ||
            (inMorph <= 0.25 && ((tg === 3 && (i & 31) === 0 && tw > 0.76) || (rim > 0.91 && sE > 0.986 && tw > 0.86))))
        ) {
          FLARE_X[flareCount] = sx;
          FLARE_Y[flareCount] = sy;
          FLARE_R[flareCount] = (5.4 + high * 3.2 + (inMorph > 0.25 ? sA * 2.8 : 0)) * depthScale * S;
          FLARE_A[flareCount] = (inMorph > 0.25 ? 0.78 : 0.74) * lumAlpha;
          FLARE_KIND[flareCount] = emeraldCool > 0.45 ? 3 : (inMorph > 0.25 && sD >= 0.65) ? 1 : 0;
          flareCount++;
        }
      } else if (isRim) {
        if (HEAD_RIM[bucket] === 0) ACTIVE_RIM[actRimLen++] = bucket;
        NEXT_RIM[i] = HEAD_RIM[bucket];
        HEAD_RIM[bucket] = i + 1;
      } else {
        if (HEAD_CORE[bucket] === 0) ACTIVE_CORE[actCoreLen++] = bucket;
        NEXT_CORE[i] = HEAD_CORE[bucket];
        HEAD_CORE[bucket] = i + 1;
      }
    }

    // True 3D Wet-Obsidian Floor Mirror Reflection
    if (doReflect && (i & 1) === 0 && wy < floorWorldY && rim >= 0.40) {
      const distAbove = floorWorldY - wy;
      const refFade = Math.exp(-distAbove * 0.68) * reflectAlpha * particleVis;
      if (refFade > 0.035) {
        const shimmerX = Math.sin(wy * 11.0 + t * 2.8 + sA * TAU) * (0.012 + distAbove * 0.011);
        const refWy = 2 * floorWorldY - wy;
        if (projectPoint3D(PROJ_C, wx + shimmerX, refWy, wz, cam)) {
          const rxS = PROJ_C[0];
          const ryS = PROJ_C[1];
          if (rxS >= -16 && rxS <= cam.w + 16 && ryS >= -16 && ryS <= cam.h + 16) {
            SCR_REF_X[i] = rxS;
            SCR_REF_Y[i] = ryS;
            SCR_REF_SZ[i] = sz * 1.12;
            const rRF = refFade * 0.50;
            const qrR = clamp(Math.round((cr * rRF) / 17), 0, 15);
            const qrG = clamp(Math.round((cg * rRF) / 17), 0, 15);
            const qrB = clamp(Math.round((cb * rRF) / 17), 0, 15);
            const rBucket = (qrR << 8) | (qrG << 4) | qrB;
            if (HEAD_REF[rBucket] === 0) ACTIVE_REF[actRefLen++] = rBucket;
            NEXT_REF[i] = HEAD_REF[rBucket];
            HEAD_REF[rBucket] = i + 1;
          }
        }
      }
    }
  }

  ctx.save();

  // Pass 0: Wet-Obsidian Mirror Reflection
  if (actRefLen > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < actRefLen; b++) {
      const bucket = ACTIVE_REF[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let head = HEAD_REF[bucket];
      HEAD_REF[bucket] = 0;
      while (head !== 0) {
        const idx = head - 1;
        const s = SCR_REF_SZ[idx];
        ctx.fillRect(SCR_REF_X[idx] - s * 0.5, SCR_REF_Y[idx] - s * 0.5, s * 1.32, s * 0.78);
        head = NEXT_REF[idx];
      }
    }
  }

  // Pass 1: Obsidian Dark-Velvet Core (`source-over`, solid sculptural depth!)
  if (actCoreLen > 0) {
    ctx.globalCompositeOperation = 'source-over';
    for (let b = 0; b < actCoreLen; b++) {
      const bucket = ACTIVE_CORE[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let head = HEAD_CORE[bucket];
      HEAD_CORE[bucket] = 0;
      while (head !== 0) {
        const idx = head - 1;
        const s = SCR_SZ[idx];
        ctx.fillRect(SCR_X[idx] - s * 0.5, SCR_Y[idx] - s * 0.5, s, s);
        head = NEXT_CORE[idx];
      }
    }
  }

  // Pass 2: Crisp Antique Champagne-Gold & Amethyst Sculpted Rim (`source-over`, razor-sharp zero blur!)
  if (actRimLen > 0) {
    ctx.globalCompositeOperation = 'source-over';
    for (let b = 0; b < actRimLen; b++) {
      const bucket = ACTIVE_RIM[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let head = HEAD_RIM[bucket];
      HEAD_RIM[bucket] = 0;
      while (head !== 0) {
        const idx = head - 1;
        const s = SCR_SZ[idx];
        ctx.fillRect(SCR_X[idx] - s * 0.5, SCR_Y[idx] - s * 0.5, s, s);
        head = NEXT_RIM[idx];
      }
    }
  }

  // Pass 2.5: Jewel-like Heterochromatic Eyes (`source-over` saturated gemstone fill)
  if (actEyeLen > 0) {
    ctx.globalCompositeOperation = 'source-over';
    for (let b = 0; b < actEyeLen; b++) {
      const bucket = ACTIVE_EYE[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let head = HEAD_EYE[bucket];
      HEAD_EYE[bucket] = 0;
      while (head !== 0) {
        const idx = head - 1;
        const s = SCR_SZ[idx];
        ctx.fillRect(SCR_X[idx] - s * 0.5, SCR_Y[idx] - s * 0.5, s, s);
        head = NEXT_EYE[idx];
      }
    }
  }

  // Pass 3: Sparse Specular Champagne Glints & Star Ornaments (`lighter`, clamped exposure!)
  if (actHotLen > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < actHotLen; b++) {
      const bucket = ACTIVE_HOT[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let head = HEAD_HOT[bucket];
      HEAD_HOT[bucket] = 0;
      while (head !== 0) {
        const idx = head - 1;
        const s = SCR_SZ[idx];
        ctx.fillRect(SCR_X[idx] - s * 0.5, SCR_Y[idx] - s * 0.5, s, s);
        head = NEXT_HOT[idx];
      }
    }
  }

  // Pass 4: Embedded Pinpoint Diamond `✦` Glints
  if (flareCount > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (let f = 0; f < flareCount; f++) {
      const kind = FLARE_KIND[f];
      const fx = FLARE_X[f];
      const fy = FLARE_Y[f];
      const fr = FLARE_R[f];
      const fa = FLARE_A[f];
      const col = kind === 3 ? '#5CFFB0' : kind === 1 ? '#D6B8FF' : '#FFE8AD';
      stampGlow(ctx, fx, fy, fr * 1.35, col, fa * 0.24, true);
      drawCrispCrossFlare(ctx, fx, fy, fr, col, fa * 0.88);
    }
  }

  // Pass 4b: Canonical Extracted Star Peaks `✦` on Settled Holds (matches `media_1797860841363_ec2d1f78.jpg` hair & skirt glints!)
  const activePose =
    phase === 1 ? pWalk :
    phase === 3 ? pPoint :
    phase === 5 ? pSquat :
    phase === 7 ? pChair : null;
  if (activePose && activePose.starPeaks.length > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const pkCount = Math.min(14, activePose.starPeaks.length);
    for (let k = 0; k < pkCount; k++) {
      const pk = activePose.starPeaks[k];
      if (!projectPoint3D(PROJ_A, pk.x, pk.y, -0.14, cam)) continue;
      // Avoid crowding active eyes
      if (eyeIgnite > 0.1 && Math.hypot(pk.x - activePose.eyeCx, pk.y - activePose.eyeCy) < 0.42) continue;
      const twPk = 0.50 + 0.50 * Math.sin(t * (3.2 + (k % 5) * 0.95) + k * 2.1);
      const rPk = (4.8 + twPk * 5.8 + high * 3.0) * (k < 3 ? 1.28 : 0.88) * S;
      const colPk = k % 3 === 0 ? '#FFE6A3' : k % 3 === 1 ? '#FFF4D8' : '#CFA8FF';
      stampGlow(ctx, PROJ_A[0], PROJ_A[1], rPk * 1.4, colPk, (0.16 + twPk * 0.14) * alpha, true);
      drawCrispCrossFlare(ctx, PROJ_A[0], PROJ_A[1], rPk, colPk, clamp((0.40 + twPk * 0.44) * alpha, 0, 0.90));
    }
  }

  ctx.restore();
}

/**
 * Restrained Gemstone Eye Specular Glint:
 * Delicate tinted halo + razor-sharp pinpoint `✦` glint so her heterochromatic eyes look like
 * cut magenta & topaz gemstones, NEVER flat white neon buttons!
 */
function drawHeroEyeGemGlints3D(ctx, pose, cam, S, eyeIgnite, eyeSparkle) {
  if (!pose || eyeIgnite <= 0.08 || !pose.leftEye || !pose.rightEye) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eyes = [
    { pt: pose.leftEye, hex: '#FF3E9D', star: '#FF8AC5' },
    { pt: pose.rightEye, hex: '#FFC94A', star: '#FFE49E' },
  ];
  for (let e = 0; e < 2; e++) {
    const ep = eyes[e];
    if (!projectPoint3D(PROJ_A, ep.pt.x, ep.pt.y, -0.22, cam)) continue;
    const depthScale = clamp(PROJ_A[3] / (cam.focal / 5.6), 0.65, 1.55);
    const r = (6.4 + eyeSparkle * 6.8) * depthScale * S;
    stampGlow(ctx, PROJ_A[0], PROJ_A[1], r * 1.7, ep.hex, (0.16 + eyeSparkle * 0.15) * eyeIgnite, true);
    drawCrispCrossFlare(ctx, PROJ_A[0], PROJ_A[1], r, ep.star, clamp(0.66 + eyeSparkle * 0.24, 0, 0.92) * eyeIgnite);
  }
  ctx.restore();
}

// -----------------------------------------------------------------------------
// 10. Master Act I Renderer (`00:00.00 – 29.74s`)
// -----------------------------------------------------------------------------
export function renderObsidianAstrolabeAct1(ctx, state) {
  const { w, h, t, beat, assets } = state;
  const S = Math.min(w / 1920, h / 1080);

  // Strictly the 4 original canonical 24,000-pt clouds (ZERO `stardust_sprint`!)
  const poses = {
    walk: compilePose3D(assets?.scene1_walk_cloud || assets?.stardust_chair, 'walk'),
    point: compilePose3D(assets?.scene1_point_cloud || assets?.scene1_walk_cloud, 'point'),
    squat: compilePose3D(assets?.scene1_squat_cloud || assets?.scene1_walk_cloud, 'squat'),
    chair: compilePose3D(assets?.stardust_chair || assets?.scene1_walk_cloud, 'chair'),
  };

  const cam = evalAct1Camera3D(t, w, h);
  const sheen = evalOpticalSheen(t);

  const snareCoil =
    t >= 15.08 && t < 16.00
      ? smoothstep(15.10, 15.38, t) * 0.48 + smoothstep(15.55, 15.86, t) * 0.52
      : 0;
  const emeraldPulse = smoothstep(25.20, 27.07, t);
  const emeraldCool = smoothstep(27.45, 29.30, t);
  const emeraldBackdrop = smoothstep(28.05, 29.70, t);

  const floorWorldY = lerp(1.62, 1.66, smoothstep(17.8, 19.0, t));
  const floorVis =
    smoothstep(0.60, 2.20, t) *
    (1 - smoothstep(15.98, 16.32, t) * (1 - smoothstep(17.80, 18.55, t))) *
    (1 - smoothstep(27.05, 28.05, t));

  // Subject depth split plane for exact BACK / FRONT occlusion
  projectPoint3D(PROJ_D, 0, HERO_CY, 0, cam);
  const splitZCam = PROJ_D[2] > 0.35 ? PROJ_D[2] : 5.6;

  // Determine active hero face screen coordinates for guaranteed foreground face-clear sanctuary attenuation
  const activeHoldPose =
    t >= 7.80 && t < 11.00 ? poses.point :
    t >= 12.50 && t < 16.05 ? poses.squat :
    t >= 18.00 && t < 27.30 ? poses.chair : poses.walk;
  let faceScreen = null;
  if (activeHoldPose && projectPoint3D(PROJ_A, activeHoldPose.eyeCx, activeHoldPose.eyeCy + 0.15, -0.15, cam)) {
    faceScreen = { x: PROJ_A[0], y: PROJ_A[1] };
  }

  // 1. Museum-Grade Obsidian Darkroom Depth Backdrop
  drawObsidianDarkroomBackdrop(ctx, w, h, t, S, snareCoil, emeraldBackdrop);

  // 2. Sparse 3-Layer Darkroom Depth Motes (velvety atmosphere, ZERO busy snow!)
  const moteA = smoothstep(0.10, 1.20, t) * (1 - smoothstep(28.30, 29.55, t));
  drawDarkroomDepthMotes3D(ctx, cam, t, S, moteA, moteA * smoothstep(2.0, 4.0, t), emeraldPulse);

  // 3. Wet Obsidian Mirror Floor Plane & Subtle Concentric Ripples
  const isShot1 = t < 6.10;
  const funnelSplash = smoothstep(11.45, 12.15, t) * (1 - smoothstep(12.75, 13.40, t));
  drawObsidianMirrorFloor3D(ctx, cam, t, floorWorldY, S, {
    alpha: floorVis * (isShot1 ? 0.68 : 1.0),
    rippleAlpha: floorVis * (isShot1 ? 0.36 : 1.0),
    anchorX: t >= 12.40 && t < 16.00 ? -0.22 : 0,
    funnelSplash,
    emeraldMix: emeraldPulse * 0.55 + emeraldCool * 0.45,
    beatSheen: Math.max(0, sheen.intensity - 0.22),
  });

  // 4. Subtle Far-Left Observatory Micro-Constellation Ticks (Shots 2–4 ONLY, <= 22% luminance!)
  const microConstA = smoothstep(6.85, 7.90, t) * (1 - smoothstep(26.85, 27.55, t));
  drawFarLeftMicroConstellation(ctx, w, h, t, beat, S, microConstA);

  // 5. Shot 1 Single Whisper-Thin Orbital Ellipse (BACK PASS, 00:00–06.55s)
  const shot1RingA = smoothstep(0.25, 1.45, t) * (1 - smoothstep(6.05, 6.55, t));
  if (shot1RingA > 0.005) {
    renderShot1EllipsePass3D(ctx, cam, t, splitZCam, 'back', S, shot1RingA, beat);
  }

  // 6. Shots 2–4 Vast Widescreen 3D Optical Light-Arcs (BACK PASS, 06.05–28.55s)
  const arcState = evalOpticalArcsState(t);
  const arcs = buildOpticalArcList(t, floorWorldY, arcState, clamp(emeraldPulse * 0.55 + emeraldCool * 0.45, 0, 1));
  if (arcs.length > 0) {
    renderOpticalArcsPass3D(ctx, cam, arcs, splitZCam, 'back', t, sheen, S, arcState.holdFactor, faceScreen);
  }

  // 7. 24,000-Particle True-3D Gilded-Obsidian Sculpture + Wet Mirror Reflection
  const eyeIgnite = smoothstep(9.88, 10.12, t) * (1 - smoothstep(27.15, 27.95, t));
  const hit10 = Math.exp(-Math.pow((t - 10.00) / 0.28, 2));
  const snareHit =
    Math.exp(-Math.pow((t - 15.10) / 0.16, 2)) * 0.68 +
    Math.exp(-Math.pow((t - 15.55) / 0.16, 2)) * 0.90;

  // Directional champagne-gold rim-light wave on 4.00s, 10.00s, and 4-beat rock bars in Shot 4!
  let rimSweepY = -9;
  let rimSweepStr = 0;
  if (t >= 3.85 && t <= 5.05) {
    const sp = (t - 3.85) / 1.20;
    rimSweepY = lerp(-1.65, 1.65, easeInOutCubic(sp));
    rimSweepStr = Math.sin(sp * Math.PI) * 0.85;
  } else if (t >= 9.90 && t <= 10.90) {
    const sp = (t - 9.90) / 1.00;
    rimSweepY = lerp(-1.60, 1.60, easeOutCubic(sp));
    rimSweepStr = Math.sin(sp * Math.PI) * 0.72;
  } else if (t >= 19.50 && t <= 26.80) {
    const bars = [19.69, 21.54, 23.38, 25.23];
    for (let b = 0; b < bars.length; b++) {
      const dtb = t - bars[b];
      if (dtb >= 0 && dtb <= 1.25) {
        const sp = dtb / 1.25;
        rimSweepY = lerp(-1.70, 1.70, easeInOutCubic(sp));
        rimSweepStr = Math.sin(sp * Math.PI) * 0.52;
        break;
      }
    }
  }

  const swarmAlpha = smoothstep(0.06, 0.36, t) * (1 - smoothstep(29.25, 29.74, t) * 0.55);
  const reflStrength = floorVis * (isShot1 ? 0.36 : 0.60);
  renderVolumetricSwarm3D(ctx, poses, cam, t, beat, floorWorldY, S, {
    alpha: swarmAlpha,
    eyeIgnite,
    eyeSparkle: hit10 * 0.92 + snareHit * 0.38,
    rimSweepY,
    rimSweepStr,
    reflectAlpha: reflStrength,
    emeraldCool,
  });

  // Jewel-like heterochromatic eye pinpoint glints ONLY during settled eye-visible holds
  if (t >= 9.90 && t < 10.95 && poses.point) {
    drawHeroEyeGemGlints3D(ctx, poses.point, cam, S, eyeIgnite * (1 - smoothstep(10.75, 10.95, t)), hit10);
  } else if (t >= 12.80 && t < 16.00 && poses.squat) {
    drawHeroEyeGemGlints3D(ctx, poses.squat, cam, S, smoothstep(12.80, 13.15, t) * 0.88, snareHit * 0.45);
  } else if (t >= 18.35 && t < 27.15 && poses.chair) {
    const chVis = smoothstep(18.35, 18.75, t) * (1 - smoothstep(26.95, 27.15, t));
    drawHeroEyeGemGlints3D(ctx, poses.chair, cam, S, chVis, Math.max(0, sheen.intensity - 0.22) * 0.34);
  }

  // 8. Shot 2 Nested Mini-Orbital Star Core (upper-left safe zone, `08.05–10.95s`)
  //    & Shot 3 Nested Fallen Floor Star with twin mirror reflection (`12.75–15.98s`)
  if (t >= 8.05 && t <= 10.95) {
    const starA = smoothstep(8.12, 8.50, t) * (1 - smoothstep(10.68, 10.95, t));
    const ft = poses.point?.fingerTip;
    const sx3 = ft ? ft.x - 0.55 : -1.05;
    const sy3 = ft ? ft.y - 0.02 : -1.35;
    drawNestedMiniOrbitalStar3D(ctx, cam, sx3, sy3, -0.06, t, S, {
      alpha: starA,
      burst: hit10 * 0.95,
      clampSafeUpper: true,
      drawMirrorTwin: false,
      accentHex: '#A47CFF',
    });
  } else if (t >= 12.75 && t < 16.00) {
    const starA = smoothstep(12.82, 13.20, t);
    const rh = poses.squat?.reachHand;
    const sx3 = rh ? rh.x - 0.18 : -0.78;
    const sy3 = floorWorldY - 0.24 + Math.sin(t * 1.7) * 0.024;
    drawNestedMiniOrbitalStar3D(ctx, cam, sx3, sy3, -0.10, t, S, {
      alpha: starA,
      burst: snareHit * 0.90,
      clampSafeUpper: false,
      drawMirrorTwin: true,
      floorWorldY,
      accentHex: '#E9BA66',
      snareAnamorphic: clamp(snareHit * 0.95 + snareCoil * 0.45, 0, 1.1),
    });
  }

  // 9. Shot 1 Single Whisper-Thin Orbital Ellipse + Lone Star `✦` (FRONT PASS)
  if (shot1RingA > 0.005) {
    renderShot1EllipsePass3D(ctx, cam, t, splitZCam, 'front', S, shot1RingA, beat);
  }

  // 10. Shots 2–4 Vast Widescreen 3D Optical Light-Arcs (FRONT PASS — 100% face-clear on holds!)
  if (arcs.length > 0) {
    renderOpticalArcsPass3D(ctx, cam, arcs, splitZCam, 'front', t, sheen, S, arcState.holdFactor, faceScreen);
  }

  // 11. 16.00s Rock Drop Crisp Full-Widescreen Anamorphic Champagne-Gold Burst
  drawRockAnamorphicBurst(ctx, cam, t, S);

  // 12. Exact `(0.5w, 0.5h)` Emerald Phosphor Singularity Handoff (`28.80–29.74s`)
  drawEmeraldHandoffSingularity(ctx, w, h, t, S);

  // 13. Whisper-Light Safe-Zone Gilded Micro-Titles (Shot 1 `PROTECTI✦N` ultra-whisper at 2.15–3.95s,
  //     completely clear by 4.0s so 4.0–6.10s is 100% pure like `media_1797860841363_ec2d1f78.jpg`!)
  const titleY = Math.round(h * 0.068);
  const titleSize = Math.max(16, Math.round(26 * S));
  const titleGap = Math.max(4, Math.round(7.5 * S));

  const protA = smoothstep(2.15, 2.55, t) * (1 - smoothstep(3.55, 3.95, t));
  if (protA > 0.01) {
    drawStarGlyphWord(ctx, 'PROTECTI✦N', w * 0.5, titleY, {
      fontSize: titleSize,
      alpha: protA * 0.36,
      starColor: '#FFE6A3',
      starPulse: Math.max(0, sheen.intensity - 0.22) * 0.4,
      letterSpacing: titleGap,
    });
  }

  const initA = smoothstep(9.55, 9.95, t) * (1 - smoothstep(10.60, 10.88, t));
  if (initA > 0.01) {
    drawStarGlyphWord(ctx, 'INITIALIZATI✦N', w * 0.5, titleY, {
      fontSize: titleSize,
      alpha: initA * 0.52,
      starColor: '#FFE6A3',
      starPulse: hit10 * 0.85,
      letterSpacing: titleGap,
    });
  }

  const simA = smoothstep(13.15, 13.55, t) * (1 - smoothstep(14.65, 15.00, t));
  if (simA > 0.01) {
    drawStarGlyphWord(ctx, 'SIMULATI✦N', w * 0.5, titleY, {
      fontSize: titleSize,
      alpha: simA * 0.48,
      starColor: '#FFE6A3',
      starPulse: 0.14,
      letterSpacing: titleGap,
    });
  }
}
