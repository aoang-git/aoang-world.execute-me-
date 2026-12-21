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
const ARC_IN_SX = new Float32Array(ARC_SEGS + 1);
const ARC_IN_SY = new Float32Array(ARC_SEGS + 1);
const ARC_IN_SZ = new Float32Array(ARC_SEGS + 1);
const ARC_IN_OK = new Uint8Array(ARC_SEGS + 1);
const STAR_PT_A = new Float32Array(3);
const STAR_PT_B = new Float32Array(3);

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
 * Quintic C² smoothstep on [0, 1]: zero velocity and zero acceleration at both ends.
 */
function smoothstep5(x) {
  const c = clamp(x, 0, 1);
  return c * c * c * (c * (6 * c - 15) + 10);
}

/**
 * Heavy Inertial Motion + Second-Order Underdamped Lock (`evalDampedRingMotion`):
 * - `u ∈ [0, 0.14]`: C² zero-velocity/zero-acceleration start with gentle `-2.2° ~ -2.8°` mechanical
 *   reverse anticipation pullback (eliminates abrupt "electric snap" starts);
 * - `u ∈ [0.14, 0.68]`: heavy inertial acceleration through peak velocity into long graceful glide;
 * - `u ∈ [0.68, 1.00]`: true second-order underdamped spring overshoot (`4.4°–5.6°`) -> rebound
 *   (`-1.3° ~ -1.7°`) -> dead-smooth settle into equilibrium at `tEnd`.
 */
function evalDampedRingMotion(t, tStart, tEnd, delta) {
  if (t <= tStart || Math.abs(delta) < 1e-6) return 0;
  if (t >= tEnd) return delta;
  const u = (t - tStart) / Math.max(1e-4, tEnd - tStart);
  const sgn = delta >= 0 ? 1 : -1;
  const mag = Math.abs(delta);

  // 1. Reverse anticipation pullback in u ∈ [0, 0.14] (C² smooth bell)
  let antic = 0;
  if (u < 0.14) {
    const ua = u / 0.14;
    const sBell = Math.sin(ua * Math.PI);
    const pullMag = Math.min(2.5 * DEG2RAD, mag * 0.085);
    antic = -sgn * pullMag * sBell * sBell * sBell;
  }

  // 2. Main inertial sweep reaching target around u = 0.70 (peak velocity near u ≈ 0.38)
  const uMove = clamp((u - 0.06) / 0.64, 0, 1);
  const core = smoothstep5(uMove);

  // 3. Second-order underdamped spring overshoot (4.5°–5.6°) + 1 rebound (-1.3° ~ -1.7°)
  let spring = 0;
  if (u > 0.64) {
    const ur = clamp((u - 0.64) / 0.36, 0, 1);
    const osc = Math.sin(ur * Math.PI * 2.0) * Math.exp(-ur * 1.68) * (1 - ur * ur * ur);
    const overMag = Math.min(5.4 * DEG2RAD, Math.max(4.4 * DEG2RAD, mag * 0.14));
    spring = sgn * (overMag / 0.674) * osc;
  }

  return delta * core + antic + spring;
}

/**
 * Analytical finite-difference angular velocity (rad/s) for `evalDampedRingMotion`.
 */
function evalDampedRingMotionVel(t, tStart, tEnd, delta) {
  if (t <= tStart - 0.002 || t >= tEnd + 0.002 || Math.abs(delta) < 1e-6) return 0;
  const dt = 0.002;
  return (evalDampedRingMotion(t + dt, tStart, tEnd, delta) - evalDampedRingMotion(t - dt, tStart, tEnd, delta)) / (2 * dt);
}

/**
 * Heavy Astrolabe Inertia Flip (`evalHeavyAstrolabeFlip`):
 * Designed for massive brass-obsidian gimbal rings (`weight` ~ 0.72 inner -> 1.32 outer):
 * - `u ∈ [0, 0.11]`: Deep mechanical clutch pullback (`-5.5°` to `-8.2°`) loading torque before release.
 * - `u ∈ [0.06, 0.80]`: Asymmetric high-inertia sweep (`warped = uMove^(1.18 + 0.14*weight)` -> `smoothstep5`),
 *   overcoming static friction with weighty ramp-up and controlled mid-sweep velocity (220–320°/s).
 * - `u ∈ [0.72, 1.00]`: Low-frequency heavy mechanical detent overshoot (`6.5°–9.4°`) -> solid rebound -> lock.
 */
function evalHeavyAstrolabeFlip(t, tStart, tEnd, delta, weight = 1.0) {
  if (t <= tStart || Math.abs(delta) < 1e-6) return 0;
  if (t >= tEnd) return delta;
  const u = (t - tStart) / Math.max(1e-4, tEnd - tStart);
  const sgn = delta >= 0 ? 1 : -1;
  const mag = Math.abs(delta);

  // 1. Mechanical clutch anticipation pullback
  let antic = 0;
  if (u < 0.11) {
    const ua = u / 0.11;
    const sBell = Math.sin(ua * Math.PI);
    const pullMag = Math.min((5.4 + 2.2 * weight) * DEG2RAD, mag * 0.09);
    antic = -sgn * pullMag * sBell * sBell;
  }

  // 2. Asymmetric high-inertia main sweep (slow heavy ramp -> authoritative glide)
  const uMove = clamp((u - 0.05) / 0.75, 0, 1);
  const inertiaPow = 1.16 + 0.16 * weight;
  const core = smoothstep5(Math.pow(uMove, inertiaPow));

  // 3. Soft single-axis arrival cushion (hands off cleanly into 2-axis Euler's Disk precession settle)
  let spring = 0;
  if (u > 0.74) {
    const ur = clamp((u - 0.74) / 0.26, 0, 1);
    const osc = Math.sin(ur * Math.PI) * Math.exp(-ur * 1.35) * (1 - ur * ur);
    const overMag = clamp((1.6 + 0.8 * weight) * DEG2RAD, 1.6 * DEG2RAD, 2.8 * DEG2RAD);
    spring = sgn * overMag * osc;
  }

  return delta * core + antic + spring;
}

/**
 * Low-Amplitude, Low-Frequency Euler's Disk Precession Settle (`evalEulerDiskSettle`):
 * Models a massive brass astrolabe ring rolling smoothly around its perimeter as it levels out:
 * - 2-axis circular nutation (`dx = amp * cos(phi)`, `dz = amp * sin(phi)`)
 * - Smooth C² fade-in right as the main flip approaches flat, followed by a long silky exponential decay
 * - Subtle natural Euler frequency chirp (`u + 0.16*u²`) staying firmly low-frequency (zero high-freq buzz)
 */
function evalEulerDiskSettle(t, tStart, dur, ampDeg, baseHz, phase0, dir = 1) {
  const dt = t - tStart;
  if (dt <= 0 || dt >= dur) return { dx: 0, dz: 0, phi: phase0, strength: 0 };
  const u = clamp(dt / dur, 0, 1);
  const fadeIn = smoothstep(0, 0.36, dt);
  const decay = Math.exp(-u * 2.25) * (1 - u * u * u);
  const env = fadeIn * decay;
  const amp = ampDeg * DEG2RAD * env;
  const phi = phase0 + dir * TAU * baseHz * dur * (u + 0.16 * u * u);
  return {
    dx: amp * Math.cos(phi),
    dz: amp * Math.sin(phi),
    phi,
    strength: env,
  };
}

/**
 * Symmetrical 3D Expansion & Underdamped Coplanar Lock (`evalSymmetricExpandAndLock`):
 * - Starts at `0` (coplanar) with a subtle `-2.2°` reverse anticipation coil in `u ∈ [0, 0.14]`,
 * - Opens smoothly to `peakRad` in mid-transition (`u ≈ 0.40`),
 * - Returns to `0` (coplanar) with a clearly visible `4.6°–5.6°` underdamped overshoot past flat
 *   -> `-1.4°` rebound -> steady lock at `tEnd`.
 */
function evalSymmetricExpandAndLock(t, tStart, tEnd, peakRad) {
  if (t <= tStart || t >= tEnd || Math.abs(peakRad) < 1e-6) return 0;
  const u = (t - tStart) / Math.max(1e-4, tEnd - tStart);
  const sgn = peakRad >= 0 ? 1 : -1;
  const mag = Math.abs(peakRad);

  // Subtle reverse anticipation coil in u ∈ [0, 0.13]
  if (u < 0.13) {
    const ua = u / 0.13;
    const sBell = Math.sin(ua * Math.PI);
    const pull = Math.min(2.4 * DEG2RAD, mag * 0.09);
    return -sgn * pull * sBell * sBell * sBell;
  }

  // Symmetrical rise to peakRad (u ∈ [0.10, 0.42]) and inertial return to flat (u ∈ [0.42, 0.70])
  let body = 0;
  if (u < 0.42) {
    const ur = clamp((u - 0.10) / 0.32, 0, 1);
    body = peakRad * smoothstep5(ur);
  } else if (u < 0.70) {
    const ud = clamp((u - 0.42) / 0.28, 0, 1);
    body = peakRad * (1 - smoothstep5(ud));
  }

  // Visible 4.6°–5.6° underdamped overshoot PAST flat (opposite sign of peakRad) -> 1 rebound -> lock
  let spring = 0;
  if (u > 0.64) {
    const us = clamp((u - 0.64) / 0.36, 0, 1);
    const osc = Math.sin(us * Math.PI * 2.0) * Math.exp(-us * 1.65) * (1 - us * us * us);
    const overMag = Math.min(5.6 * DEG2RAD, Math.max(4.5 * DEG2RAD, mag * 0.16));
    spring = -sgn * (overMag / 0.674) * osc;
  }

  return body + spring;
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
  [7.05,    17.5,    -8.5,    6.15, -0.08,  0.02,  0.00,   2.4,   44.5], // Transition 1->2 Banking Roll sweep toward left-third
  [8.15,    -3.5,    -1.2,    5.62, -0.14,  0.00,  0.00,   0.0,   42.0], // Hold 2 poised reveal (point left-of-center)
  [10.85,    3.8,    -1.0,    5.38, -0.12, -0.02,  0.00,  -0.2,   41.4], // Hold 2 slow push through 10s eyes
  [11.85,  -16.5,   -10.5,    6.05,  0.04,  0.16,  0.00,  -2.2,   44.2], // Transition 2->3 S-curve sweep toward right-third
  [12.85,   -3.0,    -3.8,    5.56,  0.14,  0.18,  0.00,   0.0,   41.8], // Hold 3 poised reveal (squat right-of-center)
  [15.10,    3.2,    -2.6,    5.36,  0.16,  0.20,  0.00,   0.0,   41.4], // Pre-snare poise
  [15.98,    1.2,    -1.8,    4.86,  0.12,  0.24,  0.00,   0.0,   39.0], // Double-snare breathless lean-in
  [16.72,  -21.5,    -6.8,    6.38,  0.00,  0.08,  0.00,  -3.6,   46.8], // 16s ROCK DROP heavy pullback: gives massive outer ring majestic clearance
  [17.55,  -11.5,    -2.4,    6.02,  0.00,  0.14,  0.00,   2.8,   44.2], // Heavy counter-bank inertial braking into seated condensation
  [18.42,   -4.5,    -1.0,    5.65,  0.00,  0.10,  0.00,   0.0,   41.8], // Hold 4 Monumental `stardust_chair` (synced to outer ring lock!)
  [22.60,    5.5,    -1.6,    4.90,  0.04, -0.04,  0.00,   0.45,  40.5], // Continuous 3D parallax orbit + dolly push
  [27.07,    1.5,    -1.8,    4.32,  0.02, -0.22,  0.00,   0.0,   39.4], // Intimate close toward eyes with clean top HUD breathing room
  [28.50,    0.0,     0.0,    5.60,  0.00,  0.00,  0.00,   0.0,   42.0], // Clean center alignment before 28.50s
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
  const u = k0[0] === 15.98 ? easeOutCubic(rawU) : easeInOutQuint(rawU);

  let yawDeg = lerp(k0[1], k1[1], u);
  let pitchDeg = lerp(k0[2], k1[2], u);
  let dist = lerp(k0[3], k1[3], u);
  let tx = lerp(k0[4], k1[4], u);
  let ty = lerp(k0[5], k1[5], u);
  let tz = lerp(k0[6], k1[6], u);
  let rollDeg = lerp(k0[7], k1[7], u);
  let fovDeg = lerp(k0[8], k1[8], u);

  // Restrained heavy mechanical impact thump at 16.00s drop & subtle outer-ring detent settle at 18.42s
  if (t >= 16.00 && t <= 16.48) {
    const dt = t - 16.00;
    const env = Math.exp(-dt * 6.8) * (1 - smoothstep(0.32, 0.48, dt));
    pitchDeg += Math.sin(dt * 22.0) * 0.58 * env;
    rollDeg += Math.cos(dt * 17.5) * 0.42 * env;
  }
  if (t >= 18.36 && t <= 18.72) {
    const dt = t - 18.36;
    const env = Math.sin(clamp(dt / 0.36, 0, 1) * Math.PI) * Math.exp(-dt * 4.5);
    pitchDeg += Math.sin(dt * 16.0) * 0.22 * env;
  }

  // Subtle living cinema micro-breath (ZERO beat-shake, cleanly zeroed before 28.50s)
  const breathFade = smoothstep(0.6, 2.2, t) * (1 - smoothstep(27.2, 28.45, t));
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
  point: { targetH: 3.04, floorAlign: 1.66, xShift: -0.40, yOffset:  0.00, depthScale: 0.24, rimBoost: 0.18, chairDepth: false },
  squat: { targetH: 2.74, floorAlign: 1.58, xShift:  0.42, yOffset:  0.02, depthScale: 0.26, rimBoost: 0.18, chairDepth: false },
  chair: { targetH: 3.00, floorAlign: 1.66, xShift:  0.00, yOffset:  0.08, depthScale: 0.32, rimBoost: 0.30, chairDepth: true },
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

  const isSquatMode = modeKey === 'squat';

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    let wx = p[0] * scale + shiftX;
    let wy = p[1] * scale + shiftY;
    const pw = p[2];
    const pr0 = p[3];
    const pg0 = p[4];
    const pb0 = p[5];
    const pg = p[6] || 0;
    const tg = p[7] | 0;

    // Tighten magenta eye (`tg === 1`) scatter around `leftEye` so its silhouette is as crisp & round as the gold eye
    if (tg === 1 && leftEye) {
      const dxE = wx - leftEye.x;
      const dyE = wy - leftEye.y;
      const distE = Math.hypot(dxE, dyE);
      if (distE > 0.055) {
        const pullIn = isSquatMode ? 0.48 : 0.36;
        wx = lerp(wx, leftEye.x, pullIn);
        wy = lerp(wy, leftEye.y, pullIn);
      }
    }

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
    let chairMask = 0;
    if (tg === 1 || tg === 2) {
      wz = -0.22 + (SEED_C[i] - 0.5) * 0.010;
    } else if (cfg.chairDepth) {
      const chairZone = smoothstep(-0.18, 0.26, ny) * (1 - smoothstep(0.18, 0.64, nx));
      const headZone = 1 - smoothstep(0.24, 0.78, Math.hypot(wx - eyeCx, wy - eyeCy));
      const torsoFront = (1 - smoothstep(0.12, 0.52, Math.abs(nx - 0.08))) * (1 - smoothstep(0.05, 0.55, Math.abs(ny - 0.05)));
      chairMask = clamp(chairZone * (1 - headZone * 0.90) * (1 - torsoFront * 0.45), 0, 1);
      wz = convexRelief * 0.65 + foldWave + volScatter + chairMask * 0.30 - headZone * 0.16;
    } else {
      wz = convexRelief + foldWave + volScatter;
    }
    z[i] = clamp(wz, -0.44, 0.44);

    // Sculpted Stardust Gemstone Iris Shading (preserves original luminance + upper-lid shadow + pupil depth + lower crescent glow)
    if (tg === 1 || tg === 2) {
      const eyePt = tg === 1 ? leftEye : rightEye;
      const dxE = eyePt ? wx - eyePt.x : 0;
      const dyE = eyePt ? wy - eyePt.y : 0;
      const rNorm = clamp(Math.hypot(dxE, dyE * 0.92) / 0.068, 0, 1);
      const origLumE = (0.2126 * pr0 + 0.7152 * pg0 + 0.0722 * pb0) / 255;
      const vertLight = smoothstep(-0.048, 0.046, dyE); // Y-down: darker under upper eyelid, luminous on lower iris arc
      const pupilDark = 1 - smoothstep(0.0, 0.42, rNorm);
      const grainVar = (SEED_B[i] - 0.5) * 0.16;
      const irisLum = clamp(0.28 + origLumE * 0.42 + vertLight * 0.44 - pupilDark * 0.34 + grainVar, 0.18, 1.12);
      const tLow = smoothstep(0.18, 0.72, irisLum);
      const tHi = smoothstep(0.72, 1.08, irisLum);
      if (tg === 1) {
        // Ruby-magenta crystal iris: deep wine-plum pupil/lid (#4C0C30) -> ruby (#E02480) -> rose crescent (#FF7EC0)
        coreR[i] = lerp(lerp(76, 224, tLow), 255, tHi);
        coreG[i] = lerp(lerp(12, 36, tLow), 126, tHi);
        coreB[i] = lerp(lerp(48, 128, tLow), 192, tHi);
      } else {
        // Imperial topaz crystal iris: deep amber pupil/lid (#68340A) -> honey gold (#F0A626) -> champagne crescent (#FFE48A)
        coreR[i] = lerp(lerp(104, 240, tLow), 255, tHi);
        coreG[i] = lerp(lerp(52, 166, tLow), 228, tHi);
        coreB[i] = lerp(lerp(10, 38, tLow), 138, tHi);
      }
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
          ? clamp(0.88 + Math.pow(origLum, 0.66) * 0.28 + ng * 0.16, 0.84, 1.20)
          : clamp(0.82 + Math.pow(origLum, 0.70) * 0.34, 0.76, 1.14);

        let rOut = clamp(lerp(ameR, gldR, goldMix) * lumGain, 0, 255);
        let gOut = clamp(lerp(ameG, gldG, goldMix) * lumGain, 0, 255);
        let bOut = clamp(lerp(ameB, gldB, goldMix) * lumGain, 0, 255);

        if (isChair && chairMask > 0.04) {
          // Push chair-back structure toward cooler deep indigo-violet & lower luminance so figure pops cleanly!
          const chR = lerp(54, 118, mt);
          const chG = lerp(38, 86, mt);
          const chB = lerp(128, 214, mt);
          const cBlend = chairMask * 0.76;
          const cDim = lerp(1.0, 0.76, chairMask);
          rOut = lerp(rOut, chR, cBlend) * cDim;
          gOut = lerp(gOut, chG, cBlend) * cDim;
          bOut = lerp(bOut, chB, cBlend) * cDim;
        } else if (isChair && rim > 0.72) {
          // Crisp warm champagne-gold / bright silver figure rim highlight
          const figPop = smoothstep(0.72, 0.96, rim) * (1 - chairMask);
          rOut = lerp(rOut, 255, figPop * 0.22);
          gOut = lerp(gOut, 238, figPop * 0.22);
          bOut = lerp(bOut, 196, figPop * 0.20);
        }

        // Squat pose face & shoulder/neck contour gentle lift (+12%–15% cool violet/silver-white) so eyes never feel floating
        if (isSquatMode && rim > 0.28) {
          const dFace = Math.hypot(wx - eyeCx, wy - (eyeCy + 0.14));
          const faceContour = (1 - smoothstep(0.28, 0.82, dFace)) * smoothstep(0.28, 0.72, rim);
          if (faceContour > 0.02) {
            rOut = lerp(rOut, Math.min(255, rOut * 1.13 + 18), faceContour * 0.75);
            gOut = lerp(gOut, Math.min(255, gOut * 1.13 + 14), faceContour * 0.75);
            bOut = lerp(bOut, Math.min(255, bOut * 1.15 + 26), faceContour * 0.75);
          }
        }

        coreR[i] = clamp(rOut, 0, 255);
        coreG[i] = clamp(gOut, 0, 255);
        coreB[i] = clamp(bOut, 0, 255);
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
function drawObsidianDarkroomBackdrop(ctx, w, h, t, S, snareCoil, emeraldHandoff, midBreath = 0) {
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

  // Ultra-restrained darkroom sanctuary volumetric depth lift behind hero (breathes gently with mid-freq guitar!)
  const auraA = smoothstep(0.3, 2.2, t) * (0.062 + midBreath * 0.048);
  if (auraA > 0.004) {
    stampGlow(ctx, w * 0.5, h * 0.48, (490 + midBreath * 45) * S, '#3F287A', auraA, true);
    stampGlow(ctx, w * 0.5, h * 0.54, (260 + midBreath * 30) * S, '#C69648', auraA * (0.28 + midBreath * 0.16), true);
  }
}

function drawDarkroomDepthMotes3D(ctx, cam, t, S, alpha, fgAlpha, emeraldMix = 0, emberBoost = 0) {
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
    const isEmber = emberBoost > 0.02 && (i % 3 === 0);
    const a = clamp(edgeFade * tw * (isEmber ? 0.15 + emberBoost * 0.19 : 0.15) * alpha, 0, 0.35);
    if (a <= 0.012) continue;

    const depthScale = clamp(PROJ_A[3] / (cam.focal / 5.6), 0.55, 1.55);
    const sz = clamp(DUST_SZ[i] * depthScale * (isEmber ? 1.18 : 1.0) * S, 0.7 * S, 2.3 * S);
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
    shot4Kick = 0,
    shot4Env = 0,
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

    // 130 BPM Kick-locked outward concentric optical ripples during Shot 4 (18.40–27.07s)
    if (shot4Env > 0.01) {
      const beatPeriod = 60 / 130;
      const beatIdx = (t - 0.080) / beatPeriod;
      for (let k = 0; k < 3; k++) {
        const ph = fract(beatIdx * 0.5 + k / 3);
        const rad = 0.48 + easeOutCubic(ph) * 3.35;
        const a = Math.pow(1 - ph, 1.7) * (0.15 + shot4Kick * 0.11) * shot4Env * rippleAlpha;
        drawFloorCircle3D(anchorX, 0, rad, k === 1 ? '#A478F8' : goldHex, a, 1.25 - ph * 0.55);
      }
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
// 6. V12.1 Unified 3-Ring Dual-Rail Vernier Astrolabe (`00:00.00 – 28.20s`)
//    - M1: Shot 1 single whisper-thin ring (`0–6.10s`) seamlessly awakens & splits 1->3 at `6.10s`
//          with tick-etching ripple radiating from the guide star's exact angle `1.94π`.
//    - M2: 3 non-nested dual-rail graded vernier tick rings (`30° / 10° / 2.5°`), perspective-scaled
//          (`2.2–3.4px` near / `1.0–1.4px` far), subtitle-zone attenuation (`py > 0.80h`),
//          coplanar floating holds (100% face/chest-clear below waist) vs. symmetric 3D expansion,
//          plus continuous staggered tick-axis spin & 130 BPM Shot 4 sheen waves.
//    - M3: Heavy inertial anticipation + C² slow start + 4.5°–5.6° second-order underdamped lock,
//          staggered start (`+0.10s`) & lock (`+0.13s`), and `0.28s` coplanar lock sheen at `8.15/12.85/18.40s`.
// -----------------------------------------------------------------------------
const SHOT1_RING = {
  cx: 0.0,
  cy: 0.64,
  cz: 0.0,
  rx: 3.15,
  ry: 2.55,
  tiltX: 0.145,
  tiltZ: -0.042,
};

const SHOT1_STAR_END_ANG = Math.PI * 1.94;

function evalRingPoint3D(out3, ring, ang) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const M = ring.M;
  out3[0] = ring.cx + M[0] * ca * ring.rx + M[3] * sa * ring.ry;
  out3[1] = ring.cy + M[1] * ca * ring.rx + M[4] * sa * ring.ry;
  out3[2] = ring.cz + M[2] * ca * ring.rx + M[5] * sa * ring.ry;
}

function evalShot1Ring1Pt(out3, angle, t) {
  const tiltX = SHOT1_RING.tiltX + Math.sin(t * 0.38) * 0.018;
  const cX = Math.cos(tiltX);
  const sX = Math.sin(tiltX);
  const cZ = Math.cos(SHOT1_RING.tiltZ);
  const sZ = Math.sin(SHOT1_RING.tiltZ);
  const lx = Math.cos(angle) * SHOT1_RING.rx;
  const lz0 = Math.sin(angle) * SHOT1_RING.ry;
  const ly1 = -lz0 * sX;
  const lz1 = lz0 * cX;
  out3[0] = SHOT1_RING.cx + (lx * cZ - ly1 * sZ);
  out3[1] = SHOT1_RING.cy + (lx * sZ + ly1 * cZ);
  out3[2] = SHOT1_RING.cz + lz1;
}

function evalCoplanarLockSheen(t) {
  const lockTimes = [8.15, 12.85, 18.08, 18.24, 18.42];
  let best = 0;
  let phase = 0;
  for (let i = 0; i < lockTimes.length; i++) {
    const dt = t - lockTimes[i];
    if (dt >= -0.02 && dt <= 0.30) {
      const u = clamp((dt + 0.02) / 0.32, 0, 1);
      const env = Math.sin(u * Math.PI);
      if (env > best) {
        best = env;
        phase = -Math.PI * 0.5 + u * TAU;
      }
    }
  }
  return { strength: best, phase };
}

function evalVernierAstrolabeState(t, emeraldMix) {
  const introFade = smoothstep(0.25, 1.45, t);
  const closeFade = 1 - smoothstep(27.07, 28.20, t);
  const masterAlpha = introFade * closeFade;

  // Seamless 1 -> 3 mitosis starting at exact t = 6.10s (zero pop, C² smooth)
  const splitU = smoothstep5(clamp((t - 6.10) / 0.75, 0, 1));
  const railBlend = smoothstep5(clamp((t - 6.10) / 0.58, 0, 1));
  const tickIgniteU = clamp((t - 6.10) / 0.45, 0, 1);
  const splitAlpha = smoothstep(6.10, 6.72, t);

  // Double-snare decisive optical contraction (15.10s / 15.55s) -> 16.00s rock-drop expansion
  const snareContract =
    evalDetentStep(t, 15.10, 15.38, 0.085) +
    evalDetentStep(t, 15.55, 15.86, 0.085);
  const dropRelease = smoothstep5(clamp((t - 16.00) / 1.15, 0, 1));
  const burstOvershoot =
    t >= 16.00 && t <= 18.25
      ? Math.sin(clamp((t - 16.00) / 2.25, 0, 1) * Math.PI) * 0.14 * Math.exp(-(t - 16.00) * 0.90)
      : 0;
  const rScale = 1.0 - snareContract * (1 - dropRelease) + burstOvershoot;

  // Gentle horizontal plinth centering tracking Hold 2 (point left) / Hold 3 (squat right) / Hold 4 (center)
  let baseCx = 0.0;
  baseCx += smoothstep5(clamp((t - 6.10) / 1.90, 0, 1)) * -0.14;
  baseCx += smoothstep5(clamp((t - 10.85) / 1.85, 0, 1)) * 0.30;
  baseCx += smoothstep5(clamp((t - 16.00) / 2.10, 0, 1)) * -0.16;

  // Coplanar hold indicator (1 on Holds 1/2/3/4, 0 during 3D transition expansions)
  const inHold1 = 1 - smoothstep(6.05, 6.25, t);
  const inHold2 = smoothstep(7.90, 8.20, t) * (1 - smoothstep(10.75, 10.95, t));
  const inHold3 = smoothstep(12.60, 12.90, t) * (1 - smoothstep(15.90, 16.05, t));
  const inHold4 = smoothstep(18.15, 18.45, t) * (1 - smoothstep(27.05, 27.30, t));
  const holdFactor = clamp(inHold1 + inHold2 + inHold3 + inHold4, 0, 1);

  const goldHex = emeraldMix > 0.38 ? '#6EFFBE' : '#FFE5A3';
  const goldWarmHex = emeraldMix > 0.38 ? '#42D898' : '#E9BA66';
  const ameHex = emeraldMix > 0.55 ? '#58D6A4' : '#B492FF';
  const ameHiHex = emeraldMix > 0.55 ? '#B8FFE6' : '#EDE0FF';

  // Shot 1 breathing tilt for Ring 1 (smoothly blends into independent floating hold after 6.10s)
  const shot1TiltX = SHOT1_RING.tiltX + Math.sin(t * 0.38) * 0.018;
  const shot1TiltZ = SHOT1_RING.tiltZ;

  // Coplanar parallel hold baseline for Holds 2/3/4 (below waist / above wet mirror floor — 100% face-clear!)
  const holdBaseTiltX = 0.158;
  const holdBaseTiltZ = -0.028;

  // Ring definitions: staggered start (+0.10s) & staggered damped lock (+0.13s -> last ring locks at exact 8.15 / 12.85 / 18.40s!)
  const ringSpecs = [
    {
      // Ring 1 (Primary Mid Champagne-Gold Vernier Ring — directly continuous with Shot 1 ring!)
      id: 0,
      targetCy: 0.78,
      targetRx: 3.46,
      targetRy: 2.68,
      innerRatio: 0.968,
      baseColor: goldWarmHex,
      hiColor: '#FFF6DC',
      alphaScale: 0.92,
      lineW: 2.45,
      tickSpinBase: 0.14,
      floatPhase: 0.0,
      floatPeriodX: 5.8,
      floatPeriodZ: 6.6,
      floatPeriodY: 5.2,
      t1Start: 6.10, t1End: 7.89,
      t2Start: 10.85, t2End: 12.59,
      // Tiered moment of inertia on 16s Rock Drop (T3): Inner Ring 3 (lightest, locks 18.08s) -> Mid Ring 1 (medium 360°, locks 18.24s) -> Outer Ring 2 (heaviest 180°, locks 18.42s)
      t3Start: 16.08, t3End: 18.24,
      t3Weight: 1.00,
      t3FlipX: 2 * Math.PI, t3FlipZ: 0, t3YawPeak: 0.24,
      eulerDur: 2.15, eulerAmpDeg: 5.6, eulerHz: 0.56, eulerPhase: 2.2, eulerDir: 1,
      t1TickSpin: 2.8, t2TickSpin: -2.8, t3TickSpin: 4.8,
      isShot1Origin: true,
    },
    {
      // Ring 2 (Outer Widescreen Champagne-Gold & Pale-Gold Vernier Ring — heaviest moment of inertia & longest Euler's Disk tail)
      id: 1,
      targetCy: 1.06,
      targetRx: 4.32,
      targetRy: 3.26,
      innerRatio: 0.972,
      baseColor: goldHex,
      hiColor: '#FFF9E8',
      alphaScale: 0.84,
      lineW: 2.35,
      tickSpinBase: -0.10,
      floatPhase: 2.094,
      floatPeriodX: 6.4,
      floatPeriodZ: 5.6,
      floatPeriodY: 6.0,
      t1Start: 6.20, t1End: 8.02,
      t2Start: 10.95, t2End: 12.72,
      t3Start: 16.16, t3End: 18.42,
      t3Weight: 1.32,
      t3FlipX: Math.PI, t3FlipZ: 0, t3YawPeak: -0.30,
      eulerDur: 2.65, eulerAmpDeg: 6.6, eulerHz: 0.44, eulerPhase: 4.1, eulerDir: -1,
      t1TickSpin: -2.4, t2TickSpin: 2.4, t3TickSpin: -3.6,
      isShot1Origin: false,
    },
    {
      // Ring 3 (Inner Precision Amethyst-Gold Vernier Ring — lightest & most agile counter-spin)
      id: 2,
      targetCy: 1.32,
      targetRx: 2.54,
      targetRy: 1.98,
      innerRatio: 0.960,
      baseColor: ameHex,
      hiColor: ameHiHex,
      alphaScale: 0.82,
      lineW: 2.15,
      tickSpinBase: 0.18,
      floatPhase: 4.188,
      floatPeriodX: 5.3,
      floatPeriodZ: 6.9,
      floatPeriodY: 5.6,
      t1Start: 6.30, t1End: 8.15,
      t2Start: 11.05, t2End: 12.85,
      t3Start: 16.00, t3End: 18.08,
      t3Weight: 0.72,
      t3FlipX: -2 * Math.PI, t3FlipZ: 0, t3YawPeak: 0.18,
      eulerDur: 1.65, eulerAmpDeg: 4.6, eulerHz: 0.72, eulerPhase: 0.4, eulerDir: -1,
      t1TickSpin: 3.2, t2TickSpin: -3.2, t3TickSpin: 5.8,
      isShot1Origin: false,
    },
  ];

  // Subtle vertical sink on T2 (10.85–12.85s) to escort descending star & squat transition without sit-up flapping
  const t2Dip = t >= 10.85 && t <= 12.85 ? Math.sin(clamp((t - 10.85) / 2.00, 0, 1) * Math.PI) * 0.14 : 0;

  const rings = new Array(3);
  for (let idx = 0; idx < 3; idx++) {
    const sp = ringSpecs[idx];
    const rAlpha = masterAlpha * sp.alphaScale * (sp.isShot1Origin ? 1.0 : splitAlpha);

    // Alive weightless floating hold (blended in after 6.10s so Shot 1 stays 100% pure & continuous)
    const floatX = Math.sin((t * TAU) / sp.floatPeriodX + sp.floatPhase) * (1.6 * DEG2RAD) * splitU;
    const floatZ = Math.cos((t * TAU) / sp.floatPeriodZ + sp.floatPhase * 1.3) * (1.4 * DEG2RAD) * splitU;
    const floatY = Math.sin((t * TAU) / sp.floatPeriodY + sp.floatPhase * 0.7) * 0.038 * splitU;

    // Heavy tiered astrolabe flips on 16s Rock Drop (T3) -> seamless lingering low-freq Euler's Disk precession settle into Shot 4
    const flipX = sp.t3FlipX !== 0 ? evalHeavyAstrolabeFlip(t, sp.t3Start, sp.t3End, sp.t3FlipX, sp.t3Weight) : 0;
    const flipZ = sp.t3FlipZ !== 0 ? evalHeavyAstrolabeFlip(t, sp.t3Start, sp.t3End, sp.t3FlipZ, sp.t3Weight) : 0;
    const euler = evalEulerDiskSettle(t, sp.t3End - 0.34, sp.eulerDur, sp.eulerAmpDeg, sp.eulerHz, sp.eulerPhase, sp.eulerDir);
    const t3U = clamp((t - sp.t3Start) / Math.max(1e-4, sp.t3End - sp.t3Start), 0, 1);
    const t3ObliqueYaw = t >= sp.t3Start && t <= sp.t3End ? Math.sin(t3U * Math.PI) * sp.t3YawPeak : 0;

    // Closing serene slow drift (27.07–28.20s)
    const closeYaw = t > 27.07 ? easeInOutCubic(clamp((t - 27.07) / 1.13, 0, 1)) * (idx === 1 ? -0.22 : 0.20) : 0;

    // Base coplanar orientation: seamlessly blends from exact Shot 1 ring at t=6.10s to parallel holds
    const baseTiltX = lerp(shot1TiltX, holdBaseTiltX, splitU) + floatX + flipX + euler.dx;
    const baseTiltZ = lerp(shot1TiltZ, holdBaseTiltZ, splitU) + floatZ + flipZ + euler.dz;
    const totalYaw = closeYaw + t3ObliqueYaw;

    // Exact Shot 1 bit-for-bit match when totalYaw=0: matRotZ(tiltZ) * matRotX(π/2 + tiltX)
    const M = matMul(matRotY(totalYaw), matMul(matRotZ(baseTiltZ), matRotX(Math.PI * 0.5 + baseTiltX)));

    // Channel B: Continuous circumferential tick-axis rotation (decoupled from 3D tilt!)
    const tickPhase =
      Math.max(0, t - 6.10) * sp.tickSpinBase +
      evalDampedRingMotion(t, sp.t1Start, sp.t1End, sp.t1TickSpin) +
      evalDampedRingMotion(t, sp.t2Start, sp.t2End, sp.t2TickSpin) +
      evalDampedRingMotion(t, sp.t3Start, sp.t3End, sp.t3TickSpin);

    const cx = baseCx * splitU;
    const cy = lerp(SHOT1_RING.cy, sp.targetCy, splitU) + floatY + t2Dip * (0.65 + idx * 0.20);
    const cz = 0.0;
    const rx = lerp(SHOT1_RING.rx, sp.targetRx, splitU) * rScale;
    const ry = lerp(SHOT1_RING.ry, sp.targetRy, splitU) * rScale;

    rings[idx] = {
      id: idx,
      cx, cy, cz,
      rx, ry,
      innerRatio: sp.innerRatio,
      M,
      baseColor: sp.baseColor,
      hiColor: sp.hiColor,
      alpha: rAlpha,
      lineW: sp.lineW,
      railBlend: sp.isShot1Origin ? railBlend : 1.0,
      tickAlpha: sp.isShot1Origin ? smoothstep(6.10, 6.26, t) : splitAlpha,
      tickIgniteU: sp.isShot1Origin ? tickIgniteU : 1.0,
      tickIgniteOrigin: SHOT1_STAR_END_ANG,
      tickPhase,
      eulerPhi: euler.phi,
      eulerStrength: euler.strength,
      isShot1Origin: sp.isShot1Origin,
    };
  }

  // Export M4 Particle-Ring Kinematic Conjugation Driver from Ring 1
  const r1 = ringSpecs[0];
  const v1 = evalDampedRingMotionVel(t, r1.t1Start, r1.t1End, r1.t1TickSpin);
  const v2 = evalDampedRingMotionVel(t, r1.t2Start, r1.t2End, r1.t2TickSpin);
  const v3 = evalDampedRingMotionVel(t, r1.t3Start, r1.t3End, r1.t3TickSpin);
  const rawVel = v1 + v2 + v3;
  const ringSpinDir = t >= 10.85 && t < 16.00 ? -1 : 1;
  const ringSpinVel = clamp(Math.abs(rawVel) / 4.2, 0, 1.35);

  // Normalized damped lock progress aligned with Ring 3 (last ring to settle at 8.15 / 12.85 / 18.40s)
  const lockSheen = evalCoplanarLockSheen(t);

  return {
    masterAlpha,
    rScale,
    holdFactor,
    rings,
    ring1: rings[0],
    ringSpinVel,
    ringSpinDir,
    ringPlaneMat: rings[0].M,
    lockSheen,
  };
}

/**
 * Renders either the `'back'` (`zMid > splitZCam`) or `'front'` (`zMid <= splitZCam`) pass of the
 * 3 unified non-nested dual-rail vernier astrolabe rings.
 * - `0–6.10s`: `Ring 1` renders as the classic whisper-thin single champagne-gold ellipse (no ticks).
 * - `6.10–6.55s`: `Ring 1` thickens smoothly into a dual-rail vernier band with ripple-etched ticks
 *   spreading outward from the guide star's departure angle, while `Ring 2` & `Ring 3` peel apart.
 * - `6.55–28.20s`: All 3 rings render dual rails + 3-tier vernier ticks (`30°/10°/2.5°`) rotating
 *   continuously along each ring's circumference, with subtitle-zone soft attenuation (`py > 0.80h`).
 */
function renderVernierAstrolabePass3D(ctx, cam, astroState, splitZCam, pass, t, sheen, S, faceScreen, shot4Kick = 0, shot4Env = 0) {
  const rings = astroState?.rings;
  if (!rings || rings.length === 0) return;
  const isFront = pass === 'front';
  const holdFactor = astroState.holdFactor;
  const lockSheen = astroState.lockSheen;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  const fxSanct = faceScreen ? faceScreen.x : cam.w * 0.5;
  const fySanct = faceScreen ? faceScreen.y : cam.h * 0.36;
  const fRx = cam.w * 0.16;
  const fRy = cam.h * 0.25;

  const beatFrac130 = fract((t - 0.080) / (60 / 130));
  const kickWavePhase = beatFrac130 * TAU * 1.15;

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    if (ring.alpha <= 0.006) continue;

    const M = ring.M;
    const xx = M[0], xy = M[1], xz = M[2];
    const yx = M[3], yy = M[4], yz = M[5];
    const rb = ring.railBlend;
    const inRx = ring.rx * ring.innerRatio;
    const inRy = ring.ry * ring.innerRatio;

    // Project outer & inner rail vertices once per ring
    for (let s = 0; s <= ARC_SEGS; s++) {
      const ang = (s / ARC_SEGS) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const wx = ring.cx + (xx * ca * ring.rx + yx * sa * ring.ry);
      const wy = ring.cy + (xy * ca * ring.rx + yy * sa * ring.ry);
      const wz = ring.cz + (xz * ca * ring.rx + yz * sa * ring.ry);
      if (projectPoint3D(PROJ_A, wx, wy, wz, cam)) {
        ARC_SX[s] = PROJ_A[0];
        ARC_SY[s] = PROJ_A[1];
        ARC_SZ[s] = PROJ_A[2];
        ARC_OK[s] = 1;
      } else {
        ARC_OK[s] = 0;
      }

      if (rb > 0.02) {
        const iwx = ring.cx + (xx * ca * inRx + yx * sa * inRy);
        const iwy = ring.cy + (xy * ca * inRx + yy * sa * inRy);
        const iwz = ring.cz + (xz * ca * inRx + yz * sa * inRy);
        if (projectPoint3D(PROJ_B, iwx, iwy, iwz, cam)) {
          ARC_IN_SX[s] = PROJ_B[0];
          ARC_IN_SY[s] = PROJ_B[1];
          ARC_IN_SZ[s] = PROJ_B[2];
          ARC_IN_OK[s] = 1;
        } else {
          ARC_IN_OK[s] = 0;
        }
      }
    }

    // 1. Primary Outer Rail (seamlessly blends from Shot 1 ~1.0px single hairline -> perspective-scaled 2.2–3.4px near / 1.0–1.4px far)
    if (rb <= 0.01 && ring.isShot1Origin) {
      // Exact Shot 1 whisper-thin single orbital ellipse (0–6.10s)
      ctx.strokeStyle = rgba('#EAD09A', ring.alpha * (isFront ? 0.32 : 0.17));
      ctx.lineWidth = Math.max(0.65, (isFront ? 0.98 : 0.72) * S);
      ctx.beginPath();
      let drawing = false;
      for (let s = 0; s < ARC_SEGS; s++) {
        if (!ARC_OK[s] || !ARC_OK[s + 1]) { drawing = false; continue; }
        const zMid = (ARC_SZ[s] + ARC_SZ[s + 1]) * 0.5;
        if (isFront ? zMid > splitZCam : zMid <= splitZCam) { drawing = false; continue; }
        if (!drawing) { ctx.moveTo(ARC_SX[s], ARC_SY[s]); drawing = true; }
        ctx.lineTo(ARC_SX[s + 1], ARC_SY[s + 1]);
      }
      ctx.stroke();
      continue;
    }

    for (let s = 0; s < ARC_SEGS; s++) {
      if (!ARC_OK[s] || !ARC_OK[s + 1]) continue;
      const zMid = (ARC_SZ[s] + ARC_SZ[s + 1]) * 0.5;
      const inPass = isFront ? zMid <= splitZCam : zMid > splitZCam;
      if (!inPass) continue;

      const x0 = ARC_SX[s], y0 = ARC_SY[s];
      const x1 = ARC_SX[s + 1], y1 = ARC_SY[s + 1];
      if ((x0 < -90 && x1 < -90) || (x0 > cam.w + 90 && x1 > cam.w + 90)) continue;
      if ((y0 < -90 && y1 < -90) || (y0 > cam.h + 90 && y1 > cam.h + 90)) continue;

      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      let clearGain = 1.0;
      if (isFront && holdFactor > 0.05) {
        const dn = Math.hypot((mx - fxSanct) / fRx, (my - fySanct) / fRy);
        clearGain = lerp(1.0, smoothstep(0.65, 1.30, dn), holdFactor);
        if (clearGain <= 0.015) continue;
      }
      // Bottom subtitle safe-zone soft attenuation (py > 0.80h -> 26% brightness)
      if (my > cam.h * 0.80) {
        clearGain *= lerp(1.0, 0.26, smoothstep(cam.h * 0.80, cam.h * 0.90, my));
      }

      const ang = ((s + 0.5) / ARC_SEGS) * TAU;
      const depthFactor = clamp(5.6 / Math.max(1.1, zMid), 0.44, 1.48);

      // Travelling highlight wave: base sheen + 130 BPM Shot 4 kick sweep + coplanar lock sheen
      let sheenWave = Math.pow(Math.max(0, Math.cos(ang - sheen.phase + rIdx * 0.85)), 6) * sheen.intensity;
      if (shot4Env > 0.02 && shot4Kick > 0.02) {
        const kickSweep = Math.pow(Math.max(0, Math.cos(ang - kickWavePhase * (rIdx === 1 ? -1 : 1) + rIdx * 2.1)), 5);
        sheenWave += kickSweep * shot4Kick * shot4Env * 0.95;
      }
      if (lockSheen.strength > 0.02) {
        const lockWave = Math.pow(Math.max(0, Math.cos(ang - lockSheen.phase)), 4);
        sheenWave += lockWave * lockSheen.strength * 1.15;
      }
      // Subtle rolling brass specular riding the lowest dipping rim during Euler's Disk precession settle
      if (ring.eulerStrength > 0.01) {
        const eulerGlint = Math.pow(Math.max(0, Math.cos(ang - ring.eulerPhi)), 5);
        sheenWave += eulerGlint * ring.eulerStrength * 0.78;
      }

      // Enhanced foreground brass-obsidian mass & specular glint as heavy rings sweep close to camera on T3 (16.00–18.45s)
      const t3MassEnv = smoothstep(16.00, 16.25, t) * (1 - smoothstep(18.18, 18.48, t));
      const nearProx = clamp((depthFactor - 0.85) / 0.60, 0, 1);
      sheenWave += t3MassEnv * nearProx * (isFront ? 0.48 : 0.08);

      // Near 2.2–3.8px / Far 1.0–1.4px perspective line width (heavier brass feel during foreground sweeps)
      const nearFarW = lerp(1.15, ring.lineW * (1.18 + t3MassEnv * nearProx * 0.28), clamp((depthFactor - 0.50) / 0.88, 0, 1));
      const shot1W = isFront ? 0.98 : 0.72;
      const lw = clamp(lerp(shot1W, nearFarW, rb) * (0.92 + Math.min(0.48, sheenWave * 0.24)) * S, 0.65 * S, 3.95 * S);

      const segA = ring.alpha * clearGain * lerp(isFront ? 0.34 : 0.18, isFront ? 0.86 : 0.44, rb) * clamp(0.65 + depthFactor * 0.35, 0.45, 1.18);

      // Subtle optical glow sheath on near rail
      if (isFront && rb > 0.15) {
        ctx.strokeStyle = rgba(ring.baseColor, segA * (0.18 + Math.min(0.24, sheenWave * 0.15)) * rb);
        ctx.lineWidth = lw * 2.65;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // Crisp primary rail core
      ctx.strokeStyle = rgba(sheenWave > 0.45 ? ring.hiColor : ring.baseColor, clamp(segA * (0.88 + sheenWave * 0.30), 0, 0.96));
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // 2. Parallel Inner Sub-Rail (~4–6px logical separation)
      if (rb > 0.04 && ARC_IN_OK[s] && ARC_IN_OK[s + 1]) {
        const ix0 = ARC_IN_SX[s], iy0 = ARC_IN_SY[s];
        const ix1 = ARC_IN_SX[s + 1], iy1 = ARC_IN_SY[s + 1];
        const inA = segA * 0.48 * rb;
        if (inA > 0.012) {
          ctx.strokeStyle = rgba(ring.hiColor, clamp(inA * (0.85 + sheenWave * 0.35), 0, 0.72));
          ctx.lineWidth = Math.max(0.55 * S, lw * 0.38);
          ctx.beginPath();
          ctx.moveTo(ix0, iy0);
          ctx.lineTo(ix1, iy1);
          ctx.stroke();
        }
      }
    }

    // 3. Three-Tier Graded Vernier Ticks (30° Major / 10° Medium / 2.5° Fine) + Continuous Tick-Axis Spin
    if (ring.tickAlpha > 0.01 && rb > 0.04) {
      const totalTicks = 144; // 360° / 2.5° = 144 (every 4th = 10° medium, every 12th = 30° major)
      const igniteU = ring.tickIgniteU;
      const isIgniting = igniteU < 0.999;
      const baseTickA = ring.alpha * ring.tickAlpha * (isFront ? 0.85 : 0.42);

      // Batch paths for fine, medium, and major ticks (high-speed even at 4K)
      const capPts = [];
      for (let tier = 0; tier < 3; tier++) {
        // tier 0: fine (2.5°), tier 1: medium (10°), tier 2: major (30°)
        const tierAlpha = tier === 0 ? baseTickA * 0.34 : tier === 1 ? baseTickA * 0.58 : baseTickA * 0.88;
        if (tierAlpha <= 0.012) continue;
        ctx.strokeStyle = rgba(tier === 2 ? ring.hiColor : ring.baseColor, clamp(tierAlpha, 0, 0.92));
        ctx.lineWidth = Math.max(0.50, (tier === 2 ? (isFront ? 1.45 : 0.92) : tier === 1 ? (isFront ? 1.02 : 0.70) : (isFront ? 0.68 : 0.52)) * S);
        ctx.beginPath();

        for (let ti = 0; ti < totalTicks; ti++) {
          const isMajor = ti % 12 === 0;
          const isMed = !isMajor && ti % 4 === 0;
          const curTier = isMajor ? 2 : isMed ? 1 : 0;
          if (curTier !== tier) continue;

          const ang = (ti / totalTicks) * TAU + ring.tickPhase;
          if (isIgniting) {
            const dAng = Math.abs(Math.atan2(Math.sin(ang - ring.tickIgniteOrigin), Math.cos(ang - ring.tickIgniteOrigin))) / Math.PI;
            if (dAng > igniteU) continue;
          }

          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          // Outer & inner radial endpoints in the ring's own plane
          const rIn = isMajor ? ring.innerRatio - 0.016 : isMed ? ring.innerRatio - 0.004 : ring.innerRatio + 0.003;
          const rOut = isMajor ? 1.036 : isMed ? 1.018 : 1.000;

          const wx0 = ring.cx + (xx * ca * ring.rx * rIn + yx * sa * ring.ry * rIn);
          const wy0 = ring.cy + (xy * ca * ring.rx * rIn + yy * sa * ring.ry * rIn);
          const wz0 = ring.cz + (xz * ca * ring.rx * rIn + yz * sa * ring.ry * rIn);
          if (!projectPoint3D(PROJ_A, wx0, wy0, wz0, cam)) continue;

          const inPass = isFront ? PROJ_A[2] <= splitZCam : PROJ_A[2] > splitZCam;
          if (!inPass) continue;

          if (isFront && holdFactor > 0.12) {
            const dn = Math.hypot((PROJ_A[0] - fxSanct) / fRx, (PROJ_A[1] - fySanct) / fRy);
            if (dn < 1.15) continue;
          }
          // Subtitle safe-zone skip for fine ticks & dim cap
          if (PROJ_A[1] > cam.h * 0.81) {
            if (tier === 0) continue;
            if (PROJ_A[1] > cam.h * 0.86) continue;
          }

          const wx1 = ring.cx + (xx * ca * ring.rx * rOut + yx * sa * ring.ry * rOut);
          const wy1 = ring.cy + (xy * ca * ring.rx * rOut + yy * sa * ring.ry * rOut);
          const wz1 = ring.cz + (xz * ca * ring.rx * rOut + yz * sa * ring.ry * rOut);
          if (!projectPoint3D(PROJ_B, wx1, wy1, wz1, cam)) continue;

          ctx.moveTo(PROJ_A[0], PROJ_A[1]);
          ctx.lineTo(PROJ_B[0], PROJ_B[1]);

          if (isMajor && isFront && PROJ_B[1] <= cam.h * 0.80) {
            capPts.push(PROJ_B[0], PROJ_B[1], PROJ_B[2]);
          }
        }
        ctx.stroke();
      }

      // Luminous end-cap micro-dots on 30° major ticks (front pass)
      if (capPts.length > 0) {
        ctx.fillStyle = rgba(ring.hiColor, clamp(baseTickA * 0.82, 0, 0.90));
        for (let c = 0; c < capPts.length; c += 3) {
          const ds = clamp(5.6 / Math.max(1.2, capPts[c + 2]), 0.65, 1.35);
          const rCap = 1.65 * ds * S;
          ctx.fillRect(capPts[c] - rCap * 0.5, capPts[c + 1] - rCap * 0.5, rCap, rCap);
        }
      }

      // Etching wavefront sparks during Shot 1 -> 3 tick ripple ignition (`6.10s–6.55s`)
      if (isIgniting && igniteU > 0.01) {
        for (let dir = -1; dir <= 1; dir += 2) {
          const wAng = ring.tickIgniteOrigin + dir * igniteU * Math.PI;
          evalRingPoint3D(ARC_PT, ring, wAng);
          if (projectPoint3D(PROJ_A, ARC_PT[0], ARC_PT[1], ARC_PT[2], cam)) {
            const inPass = isFront ? PROJ_A[2] <= splitZCam : PROJ_A[2] > splitZCam;
            if (inPass) {
              const wFade = Math.sin(igniteU * Math.PI) * ring.alpha;
              stampGlow(ctx, PROJ_A[0], PROJ_A[1], 18 * S, '#FFE6A3', 0.42 * wFade, true);
              drawCrispCrossFlare(ctx, PROJ_A[0], PROJ_A[1], 9.5 * S, '#FFF9E8', 0.88 * wFade);
            }
          }
        }
      }

      // Subtle Vernier Reading Pointer Nodes (2 crisp micro-pips rotating with tickPhase)
      if (rb > 0.45) {
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const pAng = ring.tickPhase + pIdx * Math.PI + rIdx * 1.05;
          evalRingPoint3D(ARC_PT, ring, pAng);
          if (!projectPoint3D(PROJ_A, ARC_PT[0], ARC_PT[1], ARC_PT[2], cam)) continue;
          const inPass = isFront ? PROJ_A[2] <= splitZCam : PROJ_A[2] > splitZCam;
          if (!inPass) continue;
          if (isFront && holdFactor > 0.12) {
            const dn = Math.hypot((PROJ_A[0] - fxSanct) / fRx, (PROJ_A[1] - fySanct) / fRy);
            if (dn < 1.20) continue;
          }
          if (PROJ_A[1] > cam.h * 0.82) continue;
          const ds = clamp(5.6 / Math.max(1.2, PROJ_A[2]), 0.60, 1.30);
          const pr = 5.4 * ds * S;
          const pa = ring.alpha * rb * (isFront ? 0.78 : 0.36);
          stampGlow(ctx, PROJ_A[0], PROJ_A[1], pr * 1.9, ring.baseColor, pa * 0.28, true);
          drawCrispCrossFlare(ctx, PROJ_A[0], PROJ_A[1], pr, ring.hiColor, pa);
        }
      }
    }
  }

  ctx.restore();
}

// -----------------------------------------------------------------------------
// 7. M5 Single Continuous Guide Star `✦` Across Shots 1–4 (`00:00.00 – 18.40s`)
//    - 00.00–06.10s: Cruises along Ring 1 front arc (`1.12π -> 1.94π`)
//    - 06.10–08.15s: Departs along exact analytical tangent of Ring 1 (0° kink!) in a soaring 3D arc
//                    and settles with gentle underdamped bounce at Shot 2's fingertip celestial position
//    - 08.15–10.85s: Hovers at Shot 2 fingertip (10.00s INITIALIZATION flare + pulse ring)
//    - 10.85–12.85s: Dives smoothly from fingertip down to Shot 3's reaching hand above mirror floor
//    - 12.85–16.00s: Fallen floor star with crisp wet-mirror reflection (15.10/15.55s snare cross-flare)
//    - 16.00–18.40s: 16s Rock Drop burst vanguard -> converges cleanly into Shot 4 heterochromatic eyes!
// -----------------------------------------------------------------------------
function evalShot1StarAngle(t) {
  const p = clamp(t / 6.10, 0, 1);
  return lerp(Math.PI * 1.12, SHOT1_STAR_END_ANG, p * 0.72 + p * p * 0.28);
}

function evalGuideStarAnchors(poses, floorWorldY) {
  const ft = poses?.point?.fingerTip;
  const p2x = clamp(ft ? ft.x - 0.52 : -1.18, -1.75, -0.92);
  const p2y = clamp(ft ? ft.y - 0.02 : -1.30, -1.46, -1.08);
  const p2z = -0.06;

  const rh = poses?.squat?.reachHand;
  const p3x = rh ? rh.x - 0.18 : -0.78;
  const p3y = floorWorldY - 0.24;
  const p3z = -0.10;

  const p4x = poses?.chair ? poses.chair.eyeCx : 0.0;
  const p4y = poses?.chair ? poses.chair.eyeCy : -0.68;
  const p4z = -0.22;

  return { p2x, p2y, p2z, p3x, p3y, p3z, p4x, p4y, p4z };
}

function evalContinuousGuideStar3D(out3, t, poses, floorWorldY) {
  if (t <= 6.10) {
    const ang = evalShot1StarAngle(t);
    evalShot1Ring1Pt(out3, ang, t);
    return out3;
  }

  const anc = evalGuideStarAnchors(poses, floorWorldY);

  // Compute exact analytical departure point P0, velocity V0 & acceleration A0 at t = 6.10s on Ring 1 (true C² launch!)
  const dtEps = 0.002;
  evalShot1Ring1Pt(STAR_PT_A, evalShot1StarAngle(6.10), 6.10);
  evalShot1Ring1Pt(STAR_PT_B, evalShot1StarAngle(6.10 - dtEps), 6.10 - dtEps);
  evalShot1Ring1Pt(out3, evalShot1StarAngle(6.10 - 2 * dtEps), 6.10 - 2 * dtEps);
  const p0x = STAR_PT_A[0], p0y = STAR_PT_A[1], p0z = STAR_PT_A[2];
  const v0x = (3 * STAR_PT_A[0] - 4 * STAR_PT_B[0] + out3[0]) / (2 * dtEps);
  const v0y = (3 * STAR_PT_A[1] - 4 * STAR_PT_B[1] + out3[1]) / (2 * dtEps);
  const v0z = (3 * STAR_PT_A[2] - 4 * STAR_PT_B[2] + out3[2]) / (2 * dtEps);
  const a0x = (STAR_PT_A[0] - 2 * STAR_PT_B[0] + out3[0]) / (dtEps * dtEps);
  const a0y = (STAR_PT_A[1] - 2 * STAR_PT_B[1] + out3[1]) / (dtEps * dtEps);
  const a0z = (STAR_PT_A[2] - 2 * STAR_PT_B[2] + out3[2]) / (dtEps * dtEps);

  // Shot 2 hover micro-float helper (fades in smoothly as the spring spiral settles, zeroed by 10.85s)
  const hover2Float = (tt) => {
    const env = smoothstep(8.75, 9.35, tt) * (1 - smoothstep(10.35, 10.85, tt));
    return {
      dx: Math.sin((tt - 8.75) * 1.15) * 0.022 * env,
      dy: Math.cos((tt - 8.75) * 1.45) * 0.026 * env,
    };
  };

  if (t <= 9.50) {
    // Pure Single-Curvature Convex Sweeping Arch (6.10–7.36s) -> Analytical C^inf Damped 3D Spring Helix (7.36–9.50s):
    // 1) 6.10–7.36s: ONE pure Cubic Hermite convex arch from exact Ring 1 tangent (p0, v0) to exact helix entry (pJ, vJ)
    //                — 100% strictly monotonic slope & speed (ZERO S-bend, ZERO mid-air hops!), sweeping cleanly BEHIND her (+z).
    // 2) 7.36–8.35s: Enters flat near-final-height counterclockwise 3D spring coil (forward-tilted to counter upper-frame perspective),
    //                overshoots left, loops cleanly underneath in foreground (-z), and curls upward into the fingertip star.
    // 3) 8.35–9.50s: Settles with gentle second-order underdamped micro-overshoot (~12px) & soft rebound into alive `hover2Float`.
    const evalHelixPt = (tt, dst) => {
      const tau = tt - 7.56;
      const tailFade = 1 - smoothstep(9.05, 9.50, tt);
      const rEnv = 0.44 * Math.exp(-1.90 * Math.max(0, tau)) * Math.exp(-0.45 * Math.min(0, tau)) * tailFade;
      const omega = 5.65;
      const phi = Math.PI + tau * omega;

      const coilTiltY = -Math.sin(phi) * rEnv * 0.56;
      const ty = Math.max(0, tt - 7.72);
      const ky = 2.25;
      const wy = 5.40;
      const ySpring = 0.08 * Math.exp(-ky * ty) * (Math.cos(wy * ty) + (ky / wy) * Math.sin(wy * ty)) * tailFade;

      dst[0] = anc.p2x + Math.cos(phi) * rEnv * 1.05;
      dst[1] = anc.p2y + coilTiltY + ySpring;
      dst[2] = anc.p2z + Math.sin(phi) * rEnv * 1.12;
    };

    const tJoin = 7.36;
    const fl = hover2Float(t);
    if (t >= tJoin) {
      evalHelixPt(t, out3);
      out3[0] += fl.dx;
      out3[1] += fl.dy;
      return out3;
    }

    // Exact C² Quintic Hermite launch (6.10s) & join into the spring helix (7.36s): matches position, velocity & acceleration (zero launch jerk!)
    evalHelixPt(tJoin - dtEps, STAR_PT_A);
    evalHelixPt(tJoin + dtEps, STAR_PT_B);
    evalHelixPt(tJoin, out3);
    const pJx = out3[0], pJy = out3[1], pJz = out3[2];
    const vJx = (STAR_PT_B[0] - STAR_PT_A[0]) / (2 * dtEps);
    const vJy = (STAR_PT_B[1] - STAR_PT_A[1]) / (2 * dtEps);
    const vJz = (STAR_PT_B[2] - STAR_PT_A[2]) / (2 * dtEps);
    const aJx = (STAR_PT_B[0] - 2 * pJx + STAR_PT_A[0]) / (dtEps * dtEps);
    const aJy = (STAR_PT_B[1] - 2 * pJy + STAR_PT_A[1]) / (dtEps * dtEps);
    const aJz = (STAR_PT_B[2] - 2 * pJz + STAR_PT_A[2]) / (dtEps * dtEps);

    const dur = tJoin - 6.10;
    const dur2 = dur * dur;
    const u = clamp((t - 6.10) / dur, 0, 1);
    const u2 = u * u;
    const u3 = u2 * u;
    const u4 = u3 * u;
    const u5 = u4 * u;
    const q00 = 1 - 10 * u3 + 15 * u4 - 6 * u5;
    const q10 = (u - 6 * u3 + 8 * u4 - 3 * u5) * dur;
    const q20 = (0.5 * u2 - 1.5 * u3 + 1.5 * u4 - 0.5 * u5) * dur2;
    const q01 = 10 * u3 - 15 * u4 + 6 * u5;
    const q11 = (-4 * u3 + 7 * u4 - 3 * u5) * dur;
    const q21 = (0.5 * u3 - u4 + 0.5 * u5) * dur2;

    // C²-zero-acceleration arch envelope (sin³ has f=f'=f''=0 at both endpoints!)
    const archEnv = Math.sin(u * Math.PI);
    const arch3 = archEnv * archEnv * archEnv;

    out3[0] = q00 * p0x + q10 * v0x + q20 * a0x + q01 * pJx + q11 * vJx + q21 * aJx + fl.dx;
    out3[1] = q00 * p0y + q10 * v0y + q20 * a0y + q01 * pJy + q11 * vJy + q21 * aJy - arch3 * 0.42 + fl.dy;
    out3[2] = q00 * p0z + q10 * v0z + q20 * a0z + q01 * pJz + q11 * vJz + q21 * aJz + arch3 * 0.45;
    return out3;
  }

  if (t <= 10.85) {
    const fl = hover2Float(t);
    out3[0] = anc.p2x + fl.dx;
    out3[1] = anc.p2y + fl.dy;
    out3[2] = anc.p2z;
    return out3;
  }

  if (t <= 12.85) {
    // 10.85–12.85s: Graceful dive from Shot 2 fingertip down along stardust S-curve to Shot 3 floor star
    const u = clamp((t - 10.85) / 2.00, 0, 1);
    const s = smoothstep5(u);
    const arc = Math.sin(u * Math.PI);
    const arc2 = arc * arc;
    let settleY = 0;
    if (u > 0.78) {
      const su = (u - 0.78) / 0.22;
      settleY = Math.sin(su * Math.PI * 2.0) * Math.exp(-su * 2.2) * 0.055;
    }
    out3[0] = lerp(anc.p2x, anc.p3x, s) + Math.sin(u * Math.PI * 2.0) * 0.42 * arc;
    out3[1] = lerp(anc.p2y, anc.p3y, s) - arc2 * 0.24 + settleY;
    out3[2] = lerp(anc.p2z, anc.p3z, s) - arc2 * 0.45;
    return out3;
  }

  // 12.85–16.02s: Shot 3 fallen floor star hovering gently -> drawn inward on 15.55s second snare to ignite the 16.00s center burst
  const env = smoothstep(12.85, 13.30, t) * (1 - smoothstep(15.55, 15.90, t));
  const pullRaw = smoothstep(15.55, 16.02, t);
  const pullU = pullRaw * pullRaw * pullRaw;
  out3[0] = lerp(anc.p3x, 0.0, pullU * 0.30);
  out3[1] = lerp(anc.p3y + Math.sin((t - 12.85) * 1.7) * 0.024 * env, anc.p3y - 0.18, pullU * 0.35);
  out3[2] = anc.p3z;
  return out3;
}

function drawContinuousGuideStarPass3D(ctx, cam, poses, t, beat, floorWorldY, splitZCam, pass, S, opts = {}) {
  // Retire cleanly right as the 16.00s center anamorphic star burst detonates (completes Acts 1–3 guide-star arc!)
  if (t > 16.04) return;
  const { hit10 = 0, snareHit = 0, snareCoil = 0 } = opts;
  const isFront = pass === 'front';

  evalContinuousGuideStar3D(ARC_PT, t, poses, floorWorldY);
  if (!projectPoint3D(PROJ_A, ARC_PT[0], ARC_PT[1], ARC_PT[2], cam)) return;

  // Obey exact 3D front/back depth split through 9.10s — evaluated per-particle for the tail
  // so the rear half of the stardust ribbon stays cleanly occluded behind her hand while the star spirals forward!
  const useDepthSplit = t <= 9.10;
  const headInPass = useDepthSplit ? (isFront ? PROJ_A[2] <= splitZCam : PROJ_A[2] > splitZCam) : isFront;
  if (!useDepthSplit && !headInPass) return;

  // Silky opening ignition synced to Ring 1 reveal (0.55–1.85s): blooms smoothly in both opacity & starlight radius
  const fadeIn = smoothstep(0.55, 1.85, t);
  const extinguishFade = 1 - smoothstep(15.90, 16.02, t);
  const alpha = fadeIn * fadeIn * extinguishFade;
  if (alpha <= 0.008) return;

  const sx = PROJ_A[0];
  const sy = PROJ_A[1];
  const depthScale = clamp(PROJ_A[3] / (cam.focal / 5.6), 0.70, 1.48);
  const pulse = beat?.pulse || 0;

  // Contextual nested mini-orbital ellipses on Hold 2 (fingertip) and Hold 3 (absorbed on 15.55s second snare)
  const hold2OrbA = smoothstep(8.35, 8.75, t) * (1 - smoothstep(10.65, 10.95, t));
  const hold3OrbA = smoothstep(12.75, 13.20, t) * (1 - smoothstep(15.52, 15.86, t));
  const orbA = clamp(hold2OrbA + hold3OrbA, 0, 1);
  const orbShrink = t >= 15.52 ? 1 - smoothstep(15.52, 15.88, t) * 0.68 : 1.0;
  const pinpointU = smoothstep(15.55, 15.96, t);
  const accentHex = t >= 11.80 ? '#E9BA66' : '#A47CFF';
  const burst = hit10 * 0.95 + snareHit * 0.90 + pinpointU * 0.55;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Discrete Tapered Stardust Micro-Tail (zero hard polylines — per-particle depth-split & naturally contracts during holds!)
  const tailSteps = 24;
  const tailDt = t <= 6.10 ? 0.026 : 0.015;
  for (let k = 1; k <= tailSteps; k++) {
    const tk = t - k * tailDt;
    if (tk < 0) break;
    evalContinuousGuideStar3D(STAR_PT_A, tk, poses, floorWorldY);
    if (!projectPoint3D(PROJ_B, STAR_PT_A[0], STAR_PT_A[1], STAR_PT_A[2], cam)) continue;
    if (useDepthSplit) {
      const tailInPass = isFront ? PROJ_B[2] <= splitZCam : PROJ_B[2] > splitZCam;
      if (!tailInPass) continue;
    }
    const dScreen = Math.hypot(PROJ_B[0] - sx, PROJ_B[1] - sy);
    if (dScreen < 2.2 * S) continue; // Contracted during stationary holds
    const frac = 1 - k / (tailSteps + 1);
    const spread = (1 - frac) * 5.2 * S;
    const jAng = k * 2.39996 + t * 1.6;
    const tx = PROJ_B[0] + Math.cos(jAng) * spread * (0.25 + hash1D(k, 811) * 0.75);
    const ty = PROJ_B[1] + Math.sin(jAng) * spread * (0.25 + hash1D(k, 821) * 0.75);
    const sz = Math.max(0.7 * S, (1.85 * Math.pow(frac, 0.95) + 0.55) * depthScale * S);
    const ta = Math.pow(frac, 1.55) * 0.58 * alpha;
    ctx.fillStyle = rgba(k % 3 === 0 ? '#FFE6A3' : '#FFF6DE', ta);
    ctx.fillRect(tx - sz * 0.5, ty - sz * 0.5, sz, sz);
  }

  if (!headInPass) {
    ctx.restore();
    return;
  }

  // 2. Whisper-Thin Nested Mini-Orbital Cradles on Hold 2 & Hold 3
  if (orbA > 0.01) {
    const rx1 = (38 + burst * 12) * orbShrink * S;
    const ry1 = (15 + burst * 5) * orbShrink * S;
    const rx2 = (28 + burst * 9) * orbShrink * S;
    const ry2 = (12 + burst * 4) * orbShrink * S;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.24 + Math.sin(t * 0.55) * 0.08);
    ctx.strokeStyle = rgba('#FFE6A3', 0.44 * orbA * alpha);
    ctx.lineWidth = Math.max(0.6, 0.88 * S);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx1, ry1, 0, 0, TAU);
    ctx.stroke();

    ctx.rotate(0.68 + Math.cos(t * 0.48) * 0.08);
    ctx.strokeStyle = rgba(accentHex, 0.38 * orbA * alpha);
    ctx.lineWidth = Math.max(0.55, 0.78 * S);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx2, ry2, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 3. 10.00s INITIALIZATION Expanding Pulse Ring
  if (t >= 9.96 && t <= 10.72) {
    const pu = clamp((t - 9.96) / 0.76, 0, 1);
    const pRad = lerp(10, 118, easeOutCubic(pu)) * S;
    const pA = Math.pow(1 - pu, 1.8) * 0.62 * alpha;
    ctx.strokeStyle = rgba('#FFE6A3', pA);
    ctx.lineWidth = Math.max(0.7, (2.2 - pu * 1.4) * S);
    ctx.beginPath();
    ctx.arc(sx, sy, pRad, 0, TAU);
    ctx.stroke();
  }

  // 4. Core Four-Pointed Star `✦` (softly blooms on 0.55–1.85s; contracts into a bright platinum pinpoint on 15.55–16.00s)
  const rStar = (13.8 + pulse * 3.4 + burst * 12.5) * lerp(0.35, 1.0, easeOutCubic(fadeIn)) * lerp(1.0, 0.42, pinpointU) * depthScale * S;
  stampGlow(ctx, sx, sy, rStar * 2.5, accentHex, (0.22 + burst * 0.20) * alpha, true);
  stampGlow(ctx, sx, sy, rStar * 1.12, '#FFE6A3', (0.45 + burst * 0.26) * alpha, true);
  drawCrispCrossFlare(ctx, sx, sy, rStar * 1.32, '#FFF9E8', clamp(0.94 + burst * 0.10, 0, 1) * alpha);

  // 5. Double-Snare Razor-Thin Anamorphic Cross-Flare (15.10s / 15.55s)
  const snareAnam = hold3OrbA * clamp(snareHit * 0.95 + snareCoil * 0.45, 0, 1.1);
  if (snareAnam > 0.02) {
    const beamW = (140 + snareAnam * 280) * S;
    const grad = ctx.createLinearGradient(sx - beamW, sy, sx + beamW, sy);
    grad.addColorStop(0.0, 'rgba(255,230,163,0)');
    grad.addColorStop(0.35, rgba('#E9BA66', 0.42 * snareAnam * alpha));
    grad.addColorStop(0.50, rgba('#FFF8E4', 0.92 * snareAnam * alpha));
    grad.addColorStop(0.65, rgba('#E9BA66', 0.42 * snareAnam * alpha));
    grad.addColorStop(1.0, 'rgba(255,230,163,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(0.8, 1.45 * S);
    ctx.beginPath();
    ctx.moveTo(sx - beamW, sy);
    ctx.lineTo(sx + beamW, sy);
    ctx.stroke();
  }

  // 6. Crisp Vertical Mirror Reflection on Wet Obsidian Floor (extinguishes cleanly with star at 16.02s)
  const mirrorA = smoothstep(12.15, 12.85, t) * (1 - smoothstep(15.86, 16.02, t));
  if (mirrorA > 0.01 && ARC_PT[1] < floorWorldY) {
    const refWy = 2 * floorWorldY - ARC_PT[1];
    if (projectPoint3D(PROJ_B, ARC_PT[0], refWy, ARC_PT[2], cam)) {
      const rx = PROJ_B[0];
      const ry = PROJ_B[1];
      stampGlow(ctx, rx, ry, rStar * 1.85, '#E9BA66', (0.26 + burst * 0.18) * mirrorA * alpha, true);
      drawCrispCrossFlare(ctx, rx, ry, rStar * 0.82, '#FFE8AD', 0.66 * mirrorA * alpha);

      if (projectPoint3D(PROJ_C, ARC_PT[0], floorWorldY, ARC_PT[2], cam)) {
        ctx.save();
        ctx.translate(PROJ_C[0], PROJ_C[1]);
        ctx.scale(2.6, 0.22);
        stampGlow(ctx, 0, 0, rStar * 1.75, '#FFE6A3', (0.32 + burst * 0.20) * mirrorA * alpha, true);
        ctx.restore();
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
// 8. 16s Full-Widescreen Anamorphic Gold Burst, Emerald Oscilloscope Trace & Singularity
// -----------------------------------------------------------------------------

/**
 * 16.00s Rock Drop: Ultra-subtle, smooth fade-in/out horizontal champagne-gold anamorphic sweep
 * (zero abrupt pop-in and zero center cross flash!)
 */
function drawRockAnamorphicBurst(ctx, cam, t, S) {
  if (t < 15.90 || t > 16.60) return;
  if (!projectPoint3D(PROJ_A, 0, HERO_CY, 0, cam)) return;

  const fadeIn = smoothstep(15.90, 16.06, t);
  const fadeOut = 1 - smoothstep(16.06, 16.60, t);
  const env = fadeIn * fadeOut;
  if (env <= 0.004) return;

  const cx = PROJ_A[0];
  const cy = PROJ_A[1];
  const halfW = cam.w * (0.28 + fadeIn * 0.24);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft wide champagne-gold atmospheric ribbon
  const softGrad = ctx.createLinearGradient(cx - halfW, cy, cx + halfW, cy);
  softGrad.addColorStop(0.0, 'rgba(233,186,102,0)');
  softGrad.addColorStop(0.28, rgba('#9C72E8', env * 0.06));
  softGrad.addColorStop(0.50, rgba('#E9BA66', env * 0.14));
  softGrad.addColorStop(0.72, rgba('#9C72E8', env * 0.06));
  softGrad.addColorStop(1.0, 'rgba(233,186,102,0)');

  ctx.strokeStyle = softGrad;
  ctx.lineWidth = Math.max(2.0, 6.0 * S);
  ctx.beginPath();
  ctx.moveTo(cx - halfW, cy);
  ctx.lineTo(cx + halfW, cy);
  ctx.stroke();

  // Whisper-thin champagne-gold core filament (no center cross!)
  const coreGrad = ctx.createLinearGradient(cx - halfW * 0.88, cy, cx + halfW * 0.88, cy);
  coreGrad.addColorStop(0.0, 'rgba(233,186,102,0)');
  coreGrad.addColorStop(0.32, rgba('#E9BA66', env * 0.18));
  coreGrad.addColorStop(0.50, rgba('#FFF0C8', env * 0.34));
  coreGrad.addColorStop(0.68, rgba('#E9BA66', env * 0.18));
  coreGrad.addColorStop(1.0, 'rgba(233,186,102,0)');

  ctx.strokeStyle = coreGrad;
  ctx.lineWidth = Math.max(1.0, 1.35 * S);
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.88, cy);
  ctx.lineTo(cx + halfW * 0.88, cy);
  ctx.stroke();

  ctx.restore();
}

/**
 * 27.35–29.70s: Crisp Additive Emerald Phosphor Oscilloscope Core Trace (`#34F5B0` / `#9BFFDF`)
 * Synchronizes 1:1 with the 24,000-particle horizontal waveform collapse before contracting to `(0.5w, 0.5h)`.
 */
function drawEmeraldOscilloscopeTrace3D(ctx, cam, t, beat, S) {
  if (t < 27.30 || t > 29.72) return;
  const traceIn = smoothstep(27.35, 28.18, t);
  const traceOut = 1 - smoothstep(29.46, 29.72, t);
  const alpha = traceIn * traceOut;
  if (alpha <= 0.008) return;

  const flatP = smoothstep(28.45, 29.35, t);
  const collapseX = easeInOutQuint(smoothstep(28.50, 29.68, t));
  const halfSpan = lerp(3.85, 0.006, collapseX);
  const midDrive = 0.65 + 0.35 * (beat?.mid || 0.5);
  const waveAmp = 0.50 * (1 - flatP) * midDrive;

  const segs = 120;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Build projected waveform path once
  const ptsX = new Float32Array(segs + 1);
  const ptsY = new Float32Array(segs + 1);
  const ptsOk = new Uint8Array(segs + 1);
  for (let s = 0; s <= segs; s++) {
    const uX = (s / segs) * 2 - 1;
    const taper = Math.pow(Math.max(0, 1 - uX * uX), 0.55);
    const harmonic =
      Math.sin(uX * 12.5 + t * 9.5) * 0.55 +
      Math.sin(uX * 26.0 - t * 15.2) * 0.28 +
      Math.cos(uX * 5.2 + t * 4.8) * 0.17;
    const wx = uX * halfSpan;
    const wy = harmonic * waveAmp * taper;
    if (projectPoint3D(PROJ_A, wx, wy, 0, cam)) {
      ptsX[s] = PROJ_A[0];
      ptsY[s] = PROJ_A[1];
      ptsOk[s] = 1;
    } else {
      ptsOk[s] = 0;
    }
  }

  const strokeWave = (color, lw) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    let started = false;
    for (let s = 0; s <= segs; s++) {
      if (!ptsOk[s]) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(ptsX[s], ptsY[s]);
        started = true;
      } else {
        ctx.lineTo(ptsX[s], ptsY[s]);
      }
    }
    if (started) ctx.stroke();
  };

  // Outer phosphor halo sheath -> Mid emerald glow -> Razor-crisp `#9BFFDF` CRT electron core
  strokeWave(rgba('#34F5B0', 0.18 * alpha), Math.max(2.0, 9.5 * S));
  strokeWave(rgba('#34F5B0', 0.42 * alpha), Math.max(1.2, 3.6 * S));
  strokeWave(rgba('#9BFFDF', 0.90 * alpha), Math.max(0.8, 1.55 * S));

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
    astroState = null,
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
  // 5: 12.85–16.00 Hold 3 (`scene1_squat_cloud` + 15.10/15.55s double-snare poise + 15.60–16.00s outer-rim pre-loosen)
  // 6: 16.00–18.85 16s ROCK DROP Staggered Organic Peel (0.85s) -> Heavy Astrolabe Helix -> Extended Euler-Disk Settle into `stardust_chair`
  // 7: 18.85–27.07 Hold 4 (`stardust_chair`, Monumental pure-particle throne + slow cinema dolly push)
  // 8: 27.07–29.74 Closing Magnetic-Pinch Emerald CRT Oscilloscope -> exact `(0.5w, 0.5h)` emerald dot
  const phase =
    t < 2.60 ? 0 :
    t < 6.10 ? 1 :
    t < 8.15 ? 2 :
    t < 10.85 ? 3 :
    t < 12.85 ? 4 :
    t < 16.00 ? 5 :
    t < 18.85 ? 6 :
    t < 27.07 ? 7 : 8;

  const eGather = clamp((t - 0.08) / 2.48, 0, 1);
  const uWalkToPoint = clamp((t - 6.10) / 2.05, 0, 1);
  const uPointToSquat = clamp((t - 10.85) / 2.00, 0, 1);
  const uSquatToChair = clamp((t - 16.00) / 2.85, 0, 1);
  const preLoosenT3 = t >= 15.60 && t < 16.55 ? smoothstep(15.60, 16.00, t) * (1 - smoothstep(16.00, 16.50, t)) : 0;
  // Restored 5c9cb77 Magnetic-Pinch CRT Oscilloscope Transition (27.07–29.74s):
  // - 27.07–28.00s: In-place vertical magnetic pinch compresses seated silhouette directly onto centerline
  // - 27.82–28.08s: Crisp 0.26s electric phosphor-green color lock
  // - 28.00–29.36s: Full 1.36s widescreen high-frequency audio-reactive CRT waveform resonance
  // - 29.36–29.72s: Decisive 0.36s horizontal beam collapse into exact center emerald dot
  const rms = beat?.rms || 0.55;
  const prePinch = smoothstep(27.07, 28.00, t);
  const postCrash = smoothstep(27.96, 28.10, t);
  const pinchEase = phase === 8 ? clamp(prePinch * 0.84 + postCrash * 0.16, 0, 1) : 0;
  const beamColorMix = phase === 8 ? smoothstep(27.82, 28.08, t) : 0;
  const hCollapseEase = phase === 8 ? easeInOutQuint(smoothstep(29.36, 29.72, t)) : 0;
  const beamWaveAmpPx = lerp(52 + rms * 42, 16, smoothstep(28.00, 29.36, t)) * S;
  const streakBoost = phase === 8 ? pinchEase * (1 - hCollapseEase) * 4.2 : 0;
  const shot4High = t >= 18.40 && t < 27.07 ? clamp(high * 0.7 + Math.exp(-fract(((t - 0.080) / (60 / 130)) * 2.0) * 6.0) * 0.45, 0, 1) : 0;

  const doReflect = reflectAlpha > 0.015;
  const isHold = phase === 1 || phase === 3 || phase === 5 || phase === 7;

  // Star guide position during Shot 1 gather for subtle organic swirl attraction
  const s1Ang = evalShot1StarAngle(t);
  evalShot1Ring1Pt(ARC_PT, s1Ang, t);
  const g1x = ARC_PT[0];
  const g1y = ARC_PT[1];

  // M4 Particle-Ring Kinematic Conjugation Driver from Ring 1
  const ringSpinVel = astroState ? astroState.ringSpinVel : 0;
  const ringSpinDir = astroState ? astroState.ringSpinDir : 1;
  const rM = astroState?.ringPlaneMat || [1, 0, 0, 0, 0, 1, 0, -1, 0];
  // Extract Ring 1's plane-tilt basis (col0 = ring-X, col1 = ring-Y, col2 = ring-Normal)
  const rX0 = rM[0], rX1 = rM[1], rX2 = rM[2];
  const rY0 = rM[3], rY1 = rM[4], rY2 = rM[5];
  const rN0 = rM[6], rN1 = rM[7], rN2 = rM[8];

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
      // M4 Transition 1->2 (`06.10–08.15s`): Ring-1 Conjugated Twin-Wing Nebula Stream (co-directional + co-planar + damped lock at 8.15s)
      const ia = i < pWalk.count ? i : i % pWalk.count;
      const ib = PERM_12[i] < pPoint.count ? PERM_12[i] : PERM_12[i] % pPoint.count;
      const outerWeight = smoothstep(0.45, 0.90, pWalk.rimScore[ia]);
      const stagger = clamp((1 - outerWeight) * 0.06 + sE * 0.08, 0, 0.13);
      const uRaw = clamp((uWalkToPoint - stagger) / (1 - stagger), 0, 1);
      // Anticipation peel in first 14%, smooth glide, and final 5% lock sharpening right at 8.15s
      const u = smoothstep5(uRaw);
      const openUp = smoothstep5(clamp(uRaw / 0.24, 0, 1));
      const closeDown = 1 - smoothstep5(clamp((uRaw - 0.54) / 0.44, 0, 1));
      const wingEnv = openUp * closeDown;
      inMorph = wingEnv;

      // Subtle centrifugal anticipation loosening on outer hair/skirt particles during Ring 1's reverse coil
      const anticPeel = uRaw < 0.14 ? Math.sin((uRaw / 0.14) * Math.PI) * 0.09 * outerWeight : 0;

      // Organic swirling horizontal nebula vortex co-directional with Ring 1's 1->3 split (ZERO stiff X-cross!)
      const swirlAng = sB * TAU + (u * 2.15 + (t - 6.10) * (0.55 + ringSpinVel * 0.42)) * ringSpinDir;
      const armWave = Math.sin(swirlAng * 2.0 - u * 3.2) * 0.34;
      const wingRad = lerp(1.12, 2.68, Math.pow(sA, 0.78)) * (0.88 + sD * 0.24) + armWave;
      const plX = Math.cos(swirlAng) * wingRad * 1.12;
      const plY = Math.sin(swirlAng) * wingRad * 0.76;
      const plN = (sC - 0.5) * 0.58 + Math.sin(swirlAng + sD * TAU) * 0.22;

      const lx = rX0 * plX + rY0 * plY + rN0 * plN - 0.32 * u;
      const ly = HERO_CY + (rX1 * plX + rY1 * plY + rN1 * plN) * 0.85;
      const lz = rX2 * plX + rY2 * plY + rN2 * plN;

      const mixR = clamp(wingEnv, 0, 1);
      const baseX = lerp(pWalk.x[ia], pPoint.x[ib], u) + (pWalk.x[ia] >= 0 ? anticPeel : -anticPeel);
      const baseY = lerp(pWalk.y[ia], pPoint.y[ib], u) - anticPeel * 0.35;
      const baseZ = lerp(pWalk.z[ia], pPoint.z[ib], u);
      wx = lerp(baseX, lx, mixR);
      wy = lerp(baseY, ly, mixR);
      wz = lerp(baseZ, lz, mixR);

      // Strictly periodic color band (ZERO 0/2π seam!)
      const gld = 0.5 + 0.5 * Math.cos(swirlAng * 1.8 + sC * TAU * 0.5 - t * 1.4);
      const rR = lerp(124, 248, gld);
      const rG = lerp(74, 206, gld);
      const rB = lerp(230, 114, gld);
      cr = lerp(lerp(pWalk.coreR[ia], pPoint.coreR[ib], u), rR, mixR * 0.78);
      cg = lerp(lerp(pWalk.coreG[ia], pPoint.coreG[ib], u), rG, mixR * 0.78);
      cb = lerp(lerp(pWalk.coreB[ia], pPoint.coreB[ib], u), rB, mixR * 0.78);
      rim = clamp(lerp(pWalk.rimScore[ia], pPoint.rimScore[ib], u) + mixR * (0.08 + gld * 0.18), 0, 1);
      tg = uRaw > 0.94 ? pPoint.tag[ib] : 0;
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
      // M4 Transition 2->3 (`10.85–12.85s`): Ring-1 Conjugated Wide Horizontal S-Curve Nebula Sweep (`ringSpinDir = -1`, zero color seam!)
      const ib = PERM_12[i] < pPoint.count ? PERM_12[i] : PERM_12[i] % pPoint.count;
      const ic = PERM_23[i] < pSquat.count ? PERM_23[i] : PERM_23[i] % pSquat.count;
      const outerWeight = smoothstep(0.45, 0.90, pPoint.rimScore[ib]);
      const stagger = clamp((1 - outerWeight) * 0.07 + sD * 0.10, 0, 0.16);
      const uRaw = clamp((uPointToSquat - stagger) / (1 - stagger), 0, 1);
      const u = smoothstep5(uRaw);
      const env = Math.sin(u * Math.PI);
      const sweepEnv = Math.pow(env, 0.62);
      inMorph = sweepEnv;

      // Natural organic stardust dispersion & curved 3D drift (ZERO straight lines, ZERO dead stops!)
      // Asymmetric smooth motion: gentle release -> buoyant curved 3D swirl -> silky damped settle
      const driftEnv = Math.sin(u * Math.PI);
      const driftEnv2 = driftEnv * driftEnv;
      const swirlTheta = sB * TAU + (u * 1.85 + (t - 10.85) * (0.48 + ringSpinVel * 0.32)) * ringSpinDir;
      const spreadR = (0.42 + Math.pow(sA, 0.75) * 1.18) * driftEnv;

      // Curved 3D S-arc drift path (no linear straight-line travel) + volumetric Gaussian breath
      const arcX = Math.sin(u * Math.PI * 1.5) * 0.42 * driftEnv + Math.cos(swirlTheta) * spreadR * 0.85 + gx * 0.22 * driftEnv;
      const arcY = -driftEnv2 * 0.24 + Math.sin(swirlTheta * 0.85 + sC * TAU) * spreadR * 0.46 + gy * 0.18 * driftEnv;
      const arcZ = -driftEnv2 * 0.58 + Math.sin(swirlTheta) * spreadR * 0.72 + gz * 0.24 * driftEnv;

      // Subtle living micro-settle breathing on arrival so particles never hard-stop dead
      const settleBreath = uRaw > 0.78 ? Math.sin(((uRaw - 0.78) / 0.22) * Math.PI) * 0.025 * (sC - 0.5) : 0;

      wx = lerp(pPoint.x[ib], pSquat.x[ic], u) + arcX + settleBreath;
      wy = lerp(pPoint.y[ib], pSquat.y[ic], u) + arcY;
      wz = lerp(pPoint.z[ib], pSquat.z[ic], u) + arcZ;

      const mixF = clamp(driftEnv * 0.85, 0, 1);
      const gld = 0.5 + 0.5 * Math.cos(swirlTheta + sC * TAU * 0.5 - (t - 10.85) * 1.2);
      cr = lerp(lerp(pPoint.coreR[ib], pSquat.coreR[ic], u), lerp(132, 246, gld), mixF * 0.68);
      cg = lerp(lerp(pPoint.coreG[ib], pSquat.coreG[ic], u), lerp(82, 206, gld), mixF * 0.68);
      cb = lerp(lerp(pPoint.coreB[ib], pSquat.coreB[ic], u), lerp(230, 118, gld), mixF * 0.68);
      rim = clamp(lerp(pPoint.rimScore[ib], pSquat.rimScore[ic], u) + mixF * (0.08 + gld * 0.14), 0, 1);
      tg = uRaw > 0.94 ? pSquat.tag[ic] : uRaw < 0.12 ? pPoint.tag[ib] : 0;
    } else if (phase === 5) {
      // Hold 3: `scene1_squat_cloud` + subtle 15.60–16.00s outer-rim stardust pre-loosen anticipation
      const ic = PERM_23[i] < pSquat.count ? PERM_23[i] : PERM_23[i] % pSquat.count;
      wx = pSquat.x[ic];
      wy = pSquat.y[ic];
      wz = pSquat.z[ic];
      cr = pSquat.coreR[ic];
      cg = pSquat.coreG[ic];
      cb = pSquat.coreB[ic];
      rim = pSquat.rimScore[ic];
      tg = pSquat.tag[ic];
      if (preLoosenT3 > 0.001 && tg === 0) {
        const outerRim = smoothstep(0.50, 0.92, rim);
        const loMag = preLoosenT3 * outerRim * (0.048 + sD * 0.058);
        wx += Math.cos(sB * TAU + t * 2.2) * loMag;
        wy -= (0.45 + sA * 0.55) * loMag * 1.18;
        wz += Math.sin(sB * TAU + t * 2.2) * loMag * 0.85;
      }
    } else if (phase === 6) {
      // Creative Transition 3->4 (`16.00–18.85s` — Staggered 0.85s Organic Peel -> Heavy Astrolabe Helix -> Extended Euler-Disk Settle!)
      const ic = PERM_23[i] < pSquat.count ? PERM_23[i] : PERM_23[i] % pSquat.count;
      const id = PERM_34[i] < pChair.count ? PERM_34[i] : PERM_34[i] % pChair.count;
      const outerSquat = smoothstep(0.50, 0.92, pSquat.rimScore[ic]);
      const chairRad = Math.hypot(pChair.x[id], (pChair.y[id] - HERO_CY) * 0.72);
      const radNorm = clamp(chairRad / 1.75, 0, 1);

      // 1) Staggered outer-to-inner peel (outer hair/dress lifts at 16.00s; core torso follows ~0.18–0.24s later over a smooth 0.78s ramp)
      const peelDelay = (1 - outerSquat) * 0.20 + sE * 0.06;
      const peelStart = 16.00 + peelDelay;
      const burstUp = smoothstep5(clamp((t - peelStart) / 0.78, 0, 1));

      // 2) Extended 3-tier convergence riding the Euler's Disk settle (core locks ~18.32s, outer hair/chair glides in through 18.85s)
      const tierEnd = clamp(lerp(18.32, 18.80, radNorm) + (sE - 0.5) * 0.08, 18.24, 18.85);
      const settleStart = lerp(17.28, 17.56, radNorm);
      const settleDown = 1 - smoothstep5(clamp((t - settleStart) / Math.max(0.32, tierEnd - settleStart), 0, 1));

      const uRaw = clamp((t - (16.00 + peelDelay * 0.55)) / Math.max(0.30, tierEnd - (16.00 + peelDelay * 0.55)), 0, 1);
      const u = smoothstep5(uRaw);
      const helixEnv = burstUp * settleDown;
      inMorph = helixEnv;

      // Taut Gold & Royal-Violet Centrifugal Double-Helix Ribbons driven by the astrolabe's actual heavy angular sweep
      const strand = (i & 1) === 0 ? 0 : Math.PI;
      const sPos = sA * 2.0 - 1.0;
      const heavySweep = evalHeavyAstrolabeFlip(t, 16.08, 18.24, Math.PI * 1.45, 1.0);
      const helTheta = sPos * Math.PI * 2.1 + strand + heavySweep * ringSpinDir;
      const sphereProfile = Math.sqrt(Math.max(0.18, 1 - sPos * sPos * 0.68));
      const orbitR = lerp(1.38, 2.38, helixEnv) * sphereProfile * (0.90 + sD * 0.18);
      const ribbonThick = (0.075 + sD * 0.14) * helixEnv;
      const tubeAng = sB * TAU;

      // Local 3D double-helix tilted in direct lockstep with the massive outer ring's 180° equatorial flip
      const hx0 = Math.cos(helTheta) * orbitR + Math.cos(tubeAng) * ribbonThick;
      const hy0 = sPos * 1.78 * (0.78 + 0.26 * helixEnv) + Math.sin(tubeAng) * ribbonThick * 0.65;
      const hz0 = Math.sin(helTheta) * orbitR + Math.sin(tubeAng + 1.2) * ribbonThick;

      const outerFlip = evalHeavyAstrolabeFlip(t, 16.16, 18.42, Math.PI, 1.32);
      const tiltA = 0.42 * Math.sin(outerFlip) + 0.24;
      const tiltB = heavySweep * 0.58;
      const cA = Math.cos(tiltA), sTA = Math.sin(tiltA);
      const cB = Math.cos(tiltB), sTB = Math.sin(tiltB);
      const hy1 = hy0 * cA - hz0 * sTA;
      const hz1 = hy0 * sTA + hz0 * cA;
      const hx2 = hx0 * cB + hz1 * sTB;
      const hz2 = -hx0 * sTB + hz1 * cB;

      // Seamless handoff of 15.60–16.00s outer-rim pre-loosen into the peel
      let loX = 0, loY = 0, loZ = 0;
      if (preLoosenT3 > 0.001 && pSquat.tag[ic] === 0) {
        const loMag = preLoosenT3 * outerSquat * (0.048 + sD * 0.058);
        loX = Math.cos(sB * TAU + t * 2.2) * loMag;
        loY = -(0.45 + sA * 0.55) * loMag * 1.18;
        loZ = Math.sin(sB * TAU + t * 2.2) * loMag * 0.85;
      }

      const mixV = clamp(helixEnv, 0, 1);
      wx = lerp(lerp(pSquat.x[ic] + loX, pChair.x[id], u), hx2, mixV);
      wy = lerp(lerp(pSquat.y[ic] + loY, pChair.y[id], u), HERO_CY + hy1 * 0.86, mixV);
      wz = lerp(lerp(pSquat.z[ic] + loZ, pChair.z[id], u), hz2, mixV);

      // Twin-strand gold vs. amethyst contrast with periodic shimmer along the taut helix
      const strandGold = (i & 1) === 0 ? 0.80 + 0.20 * Math.cos(helTheta) : 0.16 + 0.28 * (0.5 + 0.5 * Math.cos(helTheta));
      const colMix = clamp(mixV * 0.92, 0, 0.92);
      cr = lerp(lerp(pSquat.coreR[ic], pChair.coreR[id], u), lerp(128, 255, strandGold), colMix);
      cg = lerp(lerp(pSquat.coreG[ic], pChair.coreG[id], u), lerp(74, 218, strandGold), colMix);
      cb = lerp(lerp(pSquat.coreB[ic], pChair.coreB[id], u), lerp(240, 126, strandGold), colMix);
      rim = clamp(lerp(pSquat.rimScore[ic], pChair.rimScore[id], u) + mixV * (0.14 + strandGold * 0.24), 0, 1);
      tg = uRaw > 0.92 ? pChair.tag[id] : burstUp < 0.16 ? pSquat.tag[ic] : 0;
    } else if (phase === 7) {
      // Hold 4: Monumental Pure-Particle `stardust_chair` + High-Freq Outer-Rim Crystal Sparkle (`3%–5%`)
      const id = PERM_34[i] < pChair.count ? PERM_34[i] : PERM_34[i] % pChair.count;
      wx = pChair.x[id];
      wy = pChair.y[id];
      wz = pChair.z[id];
      cr = pChair.coreR[id];
      cg = pChair.coreG[id];
      cb = pChair.coreB[id];
      rim = pChair.rimScore[id];
      tg = pChair.tag[id];
      if (tg === 0 && rim > 0.68 && sE > 0.952 && shot4High > 0.15) {
        extraGold = Math.max(extraGold, shot4High * 0.82);
        rim = clamp(rim + shot4High * 0.22, 0, 1);
      }
    } else {
      // Phase 8 (27.07–29.74s): Keep exact chair 3D silhouette -> screen-space vertical magnetic pinch onto CRT wave (ZERO random X-scatter!)
      const id = PERM_34[i] < pChair.count ? PERM_34[i] : PERM_34[i] % pChair.count;
      inMorph = pinchEase;
      wx = pChair.x[id];
      wy = pChair.y[id];
      wz = pChair.z[id];

      // Crisp 0.26s electric phosphor-green color lock (27.82–28.08s)
      const coreCore = 1 - smoothstep(0.0, 0.42, Math.abs(sC - 0.5) * 2.0);
      const emR = lerp(52, 155, coreCore);
      const emG = lerp(245, 255, coreCore);
      const emB = lerp(176, 223, coreCore);
      cr = lerp(pChair.coreR[id], emR, beamColorMix * 0.94);
      cg = lerp(pChair.coreG[id], emG, beamColorMix * 0.94);
      cb = lerp(pChair.coreB[id], emB, beamColorMix * 0.94);
      rim = clamp(lerp(pChair.rimScore[id], 0.76 + coreCore * 0.22, beamColorMix), 0, 1);
      tg = beamColorMix < 0.35 ? pChair.tag[id] : 0;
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
    let sx = PROJ_A[0];
    let sy = PROJ_A[1];
    const persp = PROJ_A[3];

    // Restored 5c9cb77 in-place vertical magnetic pinch + high-frequency audio-reactive CRT waveform (27.07–29.74s)
    if (pinchEase > 0.001) {
      const cxScreen = cam.hw;
      const cyScreen = cam.hh;
      const wideSx = cxScreen + (sx - cxScreen) * lerp(1.0, 1.58, pinchEase);
      const targetSx = lerp(wideSx, cxScreen, hCollapseEase);
      sx = lerp(sx, targetSx, pinchEase);
      const nxBeam = clamp((sx - cxScreen) / (760 * S), -1.15, 1.15);
      const envB = Math.max(0, 1 - nxBeam * nxBeam * 0.75) * (1 - hCollapseEase * 0.96);
      const waveY =
        (Math.sin(nxBeam * 14.0 + t * 26.0) * 0.52 +
          Math.sin(nxBeam * 31.0 - t * 44.0) * 0.28 * (0.4 + high * 1.1) +
          Math.cos(nxBeam * 53.0 + t * 62.0) * 0.16 * (0.3 + rms)) *
          beamWaveAmpPx *
          envB +
        (sC - 0.5) * (1 - pinchEase * 0.86) * 26 * S;
      sy = lerp(sy, cyScreen + waveY, pinchEase);
    }
    if (sx < -24 || sx > cam.w + 24 || sy < -24 || sy > cam.h + 24) continue;

    const depthScale = clamp(persp / (cam.focal / 5.6), 0.55, 1.85);
    const tw = 0.74 + 0.26 * Math.sin(t * TWINKLE_FREQ[i] + TWINKLE_PHASE[i]);
    const baseSz = (isActiveEye ? 1.06 : rim > 0.72 ? 1.38 : rim > 0.44 ? 1.18 : 1.58) * SIZE_JITTER[i];
    const sz = clamp(baseSz * depthScale * S * (0.90 + high * 0.08), 0.72 * S, 3.5 * S);

    const lumAlpha = clamp(alpha * particleVis * (0.80 + tw * 0.20), 0, 1);
    if (lumAlpha <= 0.03) continue;

    SCR_X[i] = sx;
    SCR_Y[i] = sy;
    SCR_SZ[i] = sz;

    if (isActiveEye) {
      // Dedicated fine-grain stardust gemstone eye pass (preserves pupil depth & micro-crystal texture)
      const eScale = lumAlpha * (0.90 + eyeSparkle * 0.12);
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
      const swMul = 1 + streakBoost * 0.85;
      const shMul = 1 - pinchEase * 0.22;
      while (head !== 0) {
        const idx = head - 1;
        const s = SCR_SZ[idx];
        const sw = s * swMul;
        const sh = Math.max(0.85 * S, s * shMul);
        ctx.fillRect(SCR_X[idx] - sw * 0.5, SCR_Y[idx] - sh * 0.5, sw, sh);
        head = NEXT_CORE[idx];
      }
    }
  }

  // Pass 2: Crisp Antique Champagne-Gold & Amethyst Sculpted Rim (`source-over`, razor-sharp zero blur!)
  if (actRimLen > 0) {
    ctx.globalCompositeOperation = 'source-over';
    const swMul = 1 + streakBoost * 0.95;
    const shMul = 1 - pinchEase * 0.24;
    for (let b = 0; b < actRimLen; b++) {
      const bucket = ACTIVE_RIM[b];
      ctx.fillStyle = COLOR_LUT[bucket];
      let head = HEAD_RIM[bucket];
      HEAD_RIM[bucket] = 0;
      while (head !== 0) {
        const idx = head - 1;
        const s = SCR_SZ[idx];
        const sw = s * swMul;
        const sh = Math.max(0.85 * S, s * shMul);
        ctx.fillRect(SCR_X[idx] - sw * 0.5, SCR_Y[idx] - sh * 0.5, sw, sh);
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
    const squatStarScale = phase === 5 ? 0.68 : 1.0;
    for (let k = 0; k < pkCount; k++) {
      const pk = activePose.starPeaks[k];
      if (!projectPoint3D(PROJ_A, pk.x, pk.y, -0.14, cam)) continue;
      // Avoid crowding active eyes
      if (eyeIgnite > 0.1 && Math.hypot(pk.x - activePose.eyeCx, pk.y - activePose.eyeCy) < 0.42) continue;
      const twPk = 0.50 + 0.50 * Math.sin(t * (3.2 + (k % 5) * 0.95) + k * 2.1);
      const rPk = (4.8 + twPk * 5.8 + high * 3.0) * (k < 3 ? 1.28 : 0.88) * squatStarScale * S;
      const colPk = k % 3 === 0 ? '#FFE6A3' : k % 3 === 1 ? '#FFF4D8' : '#CFA8FF';
      stampGlow(ctx, PROJ_A[0], PROJ_A[1], rPk * 1.4, colPk, (0.16 + twPk * 0.14) * alpha * squatStarScale, true);
      drawCrispCrossFlare(ctx, PROJ_A[0], PROJ_A[1], rPk, colPk, clamp((0.40 + twPk * 0.44) * alpha * (phase === 5 ? 0.82 : 1.0), 0, 0.90));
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
    { pt: pose.leftEye, hex: '#E8328E', star: '#FFD6EA' },
    { pt: pose.rightEye, hex: '#F4B63A', star: '#FFF4CE' },
  ];
  for (let e = 0; e < 2; e++) {
    const ep = eyes[e];
    // Soft ambient gem halo centered on iris
    if (projectPoint3D(PROJ_A, ep.pt.x, ep.pt.y, -0.22, cam)) {
      const depthScale = clamp(PROJ_A[3] / (cam.focal / 5.6), 0.65, 1.55);
      const haloR = (8.5 + eyeSparkle * 5.2) * depthScale * S;
      stampGlow(ctx, PROJ_A[0], PROJ_A[1], haloR, ep.hex, (0.10 + eyeSparkle * 0.10) * eyeIgnite, true);
    }
    // Delicate upper-left pinpoint catchlight so pupil depth stays readable & expressive
    if (!projectPoint3D(PROJ_A, ep.pt.x - 0.017, ep.pt.y - 0.016, -0.22, cam)) continue;
    const depthScale = clamp(PROJ_A[3] / (cam.focal / 5.6), 0.65, 1.55);
    const r = (3.8 + eyeSparkle * 4.0) * depthScale * S;
    drawCrispCrossFlare(ctx, PROJ_A[0], PROJ_A[1], r, ep.star, clamp(0.58 + eyeSparkle * 0.24, 0, 0.86) * eyeIgnite);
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

  // 130 BPM 3-Layer Frequency-Split Audio Resonance for Shot 4 (18.40–27.07s)
  const shot4Env = smoothstep(18.30, 18.85, t) * (1 - smoothstep(26.80, 27.20, t));
  const beatFrac130 = fract((t - 0.080) / (60 / 130));
  const shot4Kick = shot4Env * clamp(Math.exp(-beatFrac130 * 5.2) * 0.75 + (beat?.pulse || 0) * 0.45, 0, 1.1);
  const shot4Mid = shot4Env * clamp((beat?.mid || (0.5 + 0.5 * Math.sin(t * 2.6))) * 0.85, 0, 1);
  const shot4High = shot4Env * clamp((beat?.high || 0) * 0.75 + Math.exp(-fract(beatFrac130 * 2.0) * 6.5) * 0.45, 0, 1);
  if (shot4Kick > 0.02) {
    sheen.intensity = clamp(sheen.intensity + shot4Kick * 0.36, 0.2, 1.32);
  }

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

  // 1. Museum-Grade Obsidian Darkroom Depth Backdrop (breathes gently with Shot 4 mid-freq guitar!)
  drawObsidianDarkroomBackdrop(ctx, w, h, t, S, snareCoil, emeraldBackdrop, shot4Mid);

  // 2. Sparse 3-Layer Darkroom Depth Motes (velvety atmosphere + Shot 4 high-freq gold-violet embers <= 0.35!)
  const moteA = smoothstep(0.10, 1.20, t) * (1 - smoothstep(28.30, 29.55, t));
  drawDarkroomDepthMotes3D(ctx, cam, t, S, moteA, moteA * smoothstep(2.0, 4.0, t), emeraldPulse, shot4High);

  // 3. Wet Obsidian Mirror Floor Plane & Subtle Concentric Ripples (130 BPM kick ripples in Shot 4)
  const isShot1 = t < 6.10;
  const funnelSplash = smoothstep(11.45, 12.15, t) * (1 - smoothstep(12.75, 13.40, t));
  drawObsidianMirrorFloor3D(ctx, cam, t, floorWorldY, S, {
    alpha: floorVis * (isShot1 ? 0.68 : 1.0),
    rippleAlpha: floorVis * (isShot1 ? 0.36 : 1.0),
    anchorX: t >= 12.40 && t < 16.00 ? 0.42 : 0,
    funnelSplash,
    emeraldMix: emeraldPulse * 0.55 + emeraldCool * 0.45,
    beatSheen: Math.max(0, sheen.intensity - 0.22),
    shot4Kick,
    shot4Env,
  });

  // 4. Subtle Far-Left Observatory Micro-Constellation Ticks (Shots 2–4 ONLY, <= 22% luminance!)
  const microConstA = smoothstep(6.85, 7.90, t) * (1 - smoothstep(26.85, 27.55, t));
  drawFarLeftMicroConstellation(ctx, w, h, t, beat, S, microConstA);

  // 5. Unified 3-Ring Dual-Rail Vernier Astrolabe + Single Guide Star (BACK PASS, 00:00–28.20s)
  const astroState = evalVernierAstrolabeState(t, clamp(emeraldPulse * 0.55 + emeraldCool * 0.45, 0, 1));
  const hit10 = Math.exp(-Math.pow((t - 10.00) / 0.28, 2));
  const snareHit =
    Math.exp(-Math.pow((t - 15.10) / 0.16, 2)) * 0.68 +
    Math.exp(-Math.pow((t - 15.55) / 0.16, 2)) * 0.90;

  if (astroState.masterAlpha > 0.005) {
    renderVernierAstrolabePass3D(ctx, cam, astroState, splitZCam, 'back', t, sheen, S, faceScreen, shot4Kick, shot4Env);
  }
  drawContinuousGuideStarPass3D(ctx, cam, poses, t, beat, floorWorldY, splitZCam, 'back', S, { hit10, snareHit, snareCoil });

  // 6. 24,000-Particle True-3D Gilded-Obsidian Sculpture + Wet Mirror Reflection (M4 Ring-Conjugated!)
  // Two-stage eye activation: soft 62% gemstone wake right as Shot 2 forms (7.92–8.28s) -> 100% power surge on 10.00s INITIALIZATION!
  const eyeAwaken = smoothstep(7.92, 8.28, t) * 0.62;
  const eyeSurge = smoothstep(9.88, 10.12, t) * 0.38;
  const eyeIgnite = (eyeAwaken + eyeSurge) * (1 - smoothstep(27.15, 27.95, t));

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
    astroState,
  });

  // Jewel-like heterochromatic eye pinpoint glints ONLY during settled eye-visible holds
  if (t >= 8.05 && t < 10.95 && poses.point) {
    const glintStr = lerp(0.38, 1.0, smoothstep(9.88, 10.12, t)) * smoothstep(8.05, 8.32, t) * (1 - smoothstep(10.75, 10.95, t));
    drawHeroEyeGemGlints3D(ctx, poses.point, cam, S, glintStr, hit10);
  } else if (t >= 12.80 && t < 16.00 && poses.squat) {
    drawHeroEyeGemGlints3D(ctx, poses.squat, cam, S, smoothstep(12.80, 13.15, t) * 0.88, snareHit * 0.45);
  } else if (t >= 18.35 && t < 27.15 && poses.chair) {
    const chVis = smoothstep(18.35, 18.75, t) * (1 - smoothstep(26.95, 27.15, t));
    drawHeroEyeGemGlints3D(ctx, poses.chair, cam, S, chVis, Math.max(0, sheen.intensity - 0.22) * 0.30 + shot4Mid * 0.28);
  }

  // 7. Unified 3-Ring Dual-Rail Vernier Astrolabe (FRONT PASS — 100% face-clear on holds!)
  if (astroState.masterAlpha > 0.005) {
    renderVernierAstrolabePass3D(ctx, cam, astroState, splitZCam, 'front', t, sheen, S, faceScreen, shot4Kick, shot4Env);
  }

  // 8. M5 Single Continuous Guide Star `✦` (FRONT PASS, 00:00–18.40s -> merges into Shot 4 eyes)
  drawContinuousGuideStarPass3D(ctx, cam, poses, t, beat, floorWorldY, splitZCam, 'front', S, { hit10, snareHit, snareCoil });

  // 11. 16.00s Rock Drop Crisp Full-Widescreen Anamorphic Champagne-Gold Burst
  drawRockAnamorphicBurst(ctx, cam, t, S);

  // 11.5. Emerald Phosphor Oscilloscope Core Trace (`27.35–29.70s`)
  drawEmeraldOscilloscopeTrace3D(ctx, cam, t, beat, S);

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

export const __TEST_ACT1_V12 = {
  evalDampedRingMotion,
  evalSymmetricExpandAndLock,
  evalVernierAstrolabeState,
  evalRingPoint3D,
  evalContinuousGuideStar3D,
};
