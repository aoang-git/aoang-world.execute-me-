/**
 * V8.1 Act VI Scene 6A-Solo (`131.35s – 147.66s`) — Pure 3D Gemini Deep-Space Cosmos, 3D Arc Flyby & LiDAR Bridge
 *
 * PURE CINEMA EDITION (Strictly ZERO labels, ZERO constellation lines, ZERO HUD, ZERO `rig3d`):
 *   - 100% Pure Function f(t, beat): ZERO Math.random(), ZERO mutable cross-frame drift.
 *   - Seamless Match Cut from `02:11.4` (`131.35s`): holds the stationary central magenta optical star
 *     (`μ Tejat`, 232 ly red giant) with 0px mismatch while 22 exponential-decay bokeh exit motes bleed off
 *     Scene 6A corridor momentum (`131.35–133.10s`).
 *   - Interstellar-Scale 3D Arc & Soft Close-Pass Flyby (`133.18–142.30s`): coupled 3-axis C¹ orbital arc
 *     (`yaw 73°→0°` front-loaded glide, `-18.5°/+3.2°` pitch dive-and-crest, `-11.5°` weightless banking roll,
 *     two-stage distance `210→420→695→620`, wide-to-standard focal settle `fovScale 1.0→0.88→1.0`) with one
 *     deterministically back-projected foreground pass star (`FLYBY_PASS_STAR`, `#9BEBFF`) gliding softly past
 *     the lower-right lens edge (`~135.4–137.8s`) in shallow-DOF bokeh + silk anamorphic streak.
 *   - Pure Optical Twin Resonance & Stage-2 Push-In (`142.30–146.74s`): V8.0 zero-regression locked section.
 *   - Pre-Sweep 0 LiDAR Bridge (`146.737–147.660s`): V8.0 zero-regression locked laser collapse into Sweep 1.
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  easeOutExpo,
  hash1D,
  lerp,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

export const GEMINI_COSMOS_START_T = 131.35;
export const GEMINI_COSMOS_PULL_T = 133.70; // Exact 133.70s Solo bass downbeat (f=8022), after 0.55s full-cosmos hold!
export const GEMINI_COSMOS_END_T = 147.66;

function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

const PRE_SWEEP_DUR = (60 / 130.0) * 2; // 0.923077s (exact 2-beat lockstep matching lidarScanner.js SLOW_SWEEP_DUR)
const PRE_SWEEP_START_T = GEMINI_COSMOS_END_T - PRE_SWEEP_DUR; // 146.736923s

const DEG = Math.PI / 180;
const EARTH_CAM_DIST = 635;
const CENTER_RA_DEG = 7.02 * 15;
const CENTER_DEC_DEG = 23.6;

// 16 verified J2000 Gemini stars (real RA/Dec/Distance in light-years, magnitude, blackbody tint)
const RAW_GEMINI_STARS = [
  { id: 'alpha', ra: 7 + 34 / 60 + 36 / 3600, dec: 31 + 53 / 60, dist: 52,   mag: 1.58, col: '#7EEBFF', hero: true, sextuple: true }, // Castor
  { id: 'beta',  ra: 7 + 45 / 60 + 19 / 3600, dec: 28 + 2 / 60,  dist: 34,   mag: 1.14, col: '#FFC857', hero: true },                 // Pollux
  { id: 'gamma', ra: 6 + 37 / 60 + 43 / 3600, dec: 16 + 24 / 60, dist: 109,  mag: 1.93, col: '#9EEBFF', hero: true },                 // Alhena
  { id: 'delta', ra: 7 + 20 / 60 + 7 / 3600,  dec: 21 + 59 / 60, dist: 60,   mag: 3.53, col: '#DCEEFF', hero: false },                // Wasat
  { id: 'eps',   ra: 6 + 43 / 60 + 56 / 3600, dec: 25 + 8 / 60,  dist: 860,  mag: 3.06, col: '#FFE18A', hero: true },                 // Mebsuta
  { id: 'zeta',  ra: 7 + 4 / 60 + 7 / 3600,   dec: 20 + 34 / 60, dist: 1168, mag: 3.93, col: '#FFD57A', hero: true, cepheid: true },  // Mekbuda
  { id: 'eta',   ra: 6 + 14 / 60 + 53 / 3600, dec: 22 + 30 / 60, dist: 350,  mag: 3.28, col: '#FF4E91', hero: false },                // Propus
  { id: 'theta', ra: 6 + 52 / 60 + 47 / 3600, dec: 33 + 58 / 60, dist: 189,  mag: 3.59, col: '#BEEBFF', hero: false },                // θ Gem
  { id: 'iota',  ra: 7 + 25 / 60 + 44 / 3600, dec: 27 + 48 / 60, dist: 120,  mag: 3.79, col: '#FFD284', hero: false },                // ι Gem
  { id: 'kappa', ra: 7 + 44 / 60 + 27 / 3600, dec: 24 + 24 / 60, dist: 141,  mag: 3.57, col: '#FFD68A', hero: false },                // κ Gem
  { id: 'lam',   ra: 7 + 18 / 60 + 6 / 3600,  dec: 16 + 32 / 60, dist: 101,  mag: 3.57, col: '#CBEBFF', hero: false },                // λ Gem
  { id: 'mu',    ra: 6 + 22 / 60 + 58 / 3600, dec: 22 + 31 / 60, dist: 232,  mag: 2.88, col: '#FF3E9D', hero: true, opener: true },   // Tejat (02:11.4 opener!)
  { id: 'nu',    ra: 6 + 28 / 60 + 58 / 3600, dec: 20 + 13 / 60, dist: 540,  mag: 4.16, col: '#A4D8FF', hero: false },                // ν Gem
  { id: 'xi',    ra: 6 + 45 / 60 + 17 / 3600, dec: 12 + 54 / 60, dist: 59,   mag: 3.35, col: '#F5E4B8', hero: false },                // Alzirr
  { id: 'tau',   ra: 7 + 11 / 60 + 8 / 3600,  dec: 30 + 15 / 60, dist: 392,  mag: 4.42, col: '#FFB870', hero: false },                // τ Gem
  { id: 'ups',   ra: 7 + 35 / 60 + 55 / 3600, dec: 26 + 54 / 60, dist: 253,  mag: 4.04, col: '#FF7D9C', hero: false },                // υ Gem
];

function mapLightYearsToZ(distLy) {
  const u = (Math.log(distLy) - Math.log(34)) / (Math.log(1168) - Math.log(34));
  return -230 + u * 500;
}

const GEMINI_STARS = RAW_GEMINI_STARS.map((s, idx) => {
  const raDeg = s.ra * 15;
  const dxAngle = -(raDeg - CENTER_RA_DEG) * Math.cos(CENTER_DEC_DEG * DEG);
  const dyAngle = -(s.dec - CENTER_DEC_DEG);
  const z = mapLightYearsToZ(s.dist);
  const depthFromEarth = z + EARTH_CAM_DIST;
  const coneScale = depthFromEarth * 0.0172;
  return {
    ...s,
    idx,
    x: dxAngle * coneScale,
    y: dyAngle * coneScale,
    z,
    phase: hash1D(idx * 17 + 5, 2201) * TAU,
    rate: 0.5 + (idx % 4) * 0.25,
  };
});

const MU_STAR = GEMINI_STARS.find((s) => s.id === 'mu');

// Module A1: 22 deterministic near-field bokeh motes bleeding off Scene 6A's 3.1x exit inertia (`131.35–133.10s`)
const EXIT_STREAK_MOTES = Array.from({ length: 22 }, (_, i) => {
  const angle = ((i + 0.16 + hash1D(i * 17 + 3, 2411) * 0.68) / 22) * TAU;
  const rStart = 165 + hash1D(i * 23 + 5, 2417) * 355;
  const rTravel = 240 + hash1D(i * 29 + 7, 2423) * 420;
  const radius = 4.0 + hash1D(i * 31 + 11, 2437) * 10.0;
  const baseAlpha = 0.06 + hash1D(i * 37 + 13, 2441) * 0.10;
  const col = i % 3 === 0 ? '#7EEBFF' : i % 3 === 1 ? '#FF3E9D' : '#FFC857';
  const aspectY = 0.56 + hash1D(i * 41 + 17, 2447) * 0.16;
  return { angle, rStart, rTravel, radius, baseAlpha, col, aspectY };
});

// Module A2: 40 deterministic 3D shallow-DOF foreground dust motes (`z ∈ [-340, -70]`, `133.18–146.74s`)
const FOREGROUND_DUST = Array.from({ length: 40 }, (_, i) => {
  const z = lerp(-340, -70, hash1D(i * 13 + 3, 2503));
  const isCoreTrack = i < 24;
  const x = isCoreTrack
    ? lerp(-260, 220, hash1D(i * 19 + 5, 2521))
    : lerp(-430, 340, hash1D(i * 19 + 5, 2521));
  const y = isCoreTrack
    ? lerp(-155, 155, hash1D(i * 23 + 7, 2531))
    : lerp(-230, 230, hash1D(i * 23 + 7, 2531));
  const baseAlpha = 0.08 + hash1D(i * 29 + 11, 2539) * 0.06;
  const pick = i % 4;
  const col =
    pick === 0
      ? '#7EEBFF'
      : pick === 1
        ? '#DCEEFF'
        : pick === 2
          ? '#FFC857'
          : '#FFA6CC';
  const phase = hash1D(i * 31 + 13, 2543) * TAU;
  const sizeBias = 0.85 + hash1D(i * 37 + 17, 2549) * 0.45;
  return { x, y, z, baseAlpha, col, phase, sizeBias };
});

// 28 subtle regional 3D field stars interspersed through the 34–1,350 ly cone for authentic spatial parallax
const REGIONAL_STARS = Array.from({ length: 28 }, (_, i) => {
  const angX = (hash1D(i * 11 + 1, 2213) - 0.5) * 34;
  const angY = (hash1D(i * 13 + 3, 2221) - 0.5) * 28;
  const distLy = 42 * Math.pow(32, hash1D(i * 19 + 7, 2237));
  const z = mapLightYearsToZ(clamp(distLy, 34, 1400));
  const depthFromEarth = z + EARTH_CAM_DIST;
  const coneScale = depthFromEarth * 0.0172;
  const tintPick = i % 6;
  const col =
    tintPick === 0
      ? '#9CE4FF'
      : tintPick === 1
        ? '#FFE0A6'
        : tintPick === 2
          ? '#FF96C8'
          : '#DCE8FF';
  return {
    x: angX * coneScale,
    y: angY * coneScale,
    z,
    r: 0.75 + hash1D(i * 23 + 9, 2243) * 0.85,
    baseAlpha: 0.28 + hash1D(i * 29 + 11, 2251) * 0.42,
    col,
    phase: hash1D(i * 31 + 13, 2267) * TAU,
  };
});

// 4,200 deterministic 3D celestial-sphere background stars (lush deep-space starfield with tilted Milky Way band)
const SKY_STAR_COUNT = 4200;
const SKY_STARS = Array.from({ length: SKY_STAR_COUNT }, (_, i) => {
  // 52% concentrated organically along a tilted galactic band, 48% filling the full 360° celestial sphere
  const inGalacticBand = i < SKY_STAR_COUNT * 0.52;
  const lon = hash1D(i * 7 + 1, 2309) * TAU;
  let lat;
  if (inGalacticBand) {
    const g =
      (hash1D(i * 11 + 2, 2311) +
        hash1D(i * 13 + 3, 2333) +
        hash1D(i * 17 + 4, 2339) -
        1.5) *
      0.58;
    lat = clamp(g, -1.38, 1.38);
  } else {
    lat = Math.asin(hash1D(i * 19 + 5, 2341) * 2 - 1);
  }

  // Unit sphere coords, then tilt galactic plane by 34 deg so it sweeps gracefully across the sky
  const ux0 = Math.cos(lat) * Math.cos(lon);
  const uy0 = Math.sin(lat);
  const uz0 = Math.cos(lat) * Math.sin(lon);
  const tilt = 0.58;
  const ux = ux0 * Math.cos(tilt) - uy0 * Math.sin(tilt);
  const uy = ux0 * Math.sin(tilt) + uy0 * Math.cos(tilt);
  const uz = uz0;

  const pTier = hash1D(i * 23 + 6, 2347);
  const tier = pTier > 0.942 ? 2 : pTier > 0.64 ? 1 : 0;
  const size =
    tier === 2
      ? 1.75 + hash1D(i * 29 + 7, 2351) * 1.05
      : tier === 1
        ? 1.05 + hash1D(i * 31 + 8, 2357) * 0.65
        : 0.62 + hash1D(i * 37 + 9, 2371) * 0.45;

  const spectral = hash1D(i * 41 + 10, 2377);
  const col =
    spectral < 0.26
      ? '#A8DCFF'
      : spectral < 0.64
        ? '#EEF5FF'
        : spectral < 0.82
          ? '#FFF2D6'
          : spectral < 0.94
            ? '#FFD09A'
            : '#FFA6CC';

  return {
    ux,
    uy,
    uz,
    tier,
    size,
    col,
    alpha: (tier === 2 ? 0.78 : tier === 1 ? 0.52 : 0.28) + hash1D(i * 43 + 11, 2381) * 0.26,
    phase: hash1D(i * 47 + 12, 2383) * TAU,
    twinkleRate: 1.2 + hash1D(i * 53 + 13, 2389) * 3.0,
    // Pre-baked deterministic uncalibrated LiDAR range scatter offsets (±3..±12px)
    scDx: (hash1D(i * 59 + 17, 2903) - 0.5) * 2 * lerp(3.0, 11.5, hash1D(i * 61 + 19, 2909)),
    scDy: (hash1D(i * 67 + 23, 2917) - 0.5) * 2 * lerp(3.0, 10.0, hash1D(i * 71 + 29, 2927)),
  };
});

/**
 * V8.3 C² Continuous Staggered-Inertia 3-Axis Cosmic Arc + Slow Rotational Earth Settle (`131.35s – 147.66s`):
 *   1. 131.35–133.70s: Stationary hold on `μ Tejat` dead-center (0px Match Cut preserved; cosmos & stars finish
 *      blooming by `133.15s`, giving a serene `0.55s` still-starfield contemplation before launch)
 *   2. 133.70–142.00s: True C² quintic (`smootherstep`, zero initial velocity & acceleration) staggered-inertia
 *      launch on `133.70s` Solo downbeat -> 3D dive-and-bank arc, arriving intentionally slightly off-angle
 *      (`yaw ≈ +4.0°`, `pitch ≈ +1.1°`, `roll ≈ -3.8°`) around `142.0s` so the frame never freezes dead
 *   3. 142.00–143.75s: Slow, weightless clockwise rotational settle (`yaw +4.0°→0°`, `roll -3.8°→0°`,
 *      `pitch +1.1°→0°`) gliding cleanly into exact Earth-origin alignment right before the Stage-2 push-in
 *   4. 143.80–147.66s: Continuous clockwise roll (`0°→+3.2°`) + Stage-2 gravitational push-in (`dist 608→510`,
 *      `fovScale 1.0→1.08`, V8.0 locked) into Pre-Sweep 0 LiDAR bridge
 */
function computeCosmosCamera(t) {
  if (t <= GEMINI_COSMOS_PULL_T) {
    return {
      fx: MU_STAR.x,
      fy: MU_STAR.y,
      fz: MU_STAR.z,
      yaw: 73.0 * DEG,
      pitch: 0.055,
      roll: 0,
      dist: 210,
      fovScale: 1.0,
    };
  }

  const lockT = 142.30;
  const settleT = 143.75; // Exact Earth-origin 0° alignment just before 143.80s Stage-2 push-in!

  // Staggered C² inertia launch: focus, yaw, and 3D dive/roll spool up smoothly just behind initial dist drift
  const kFocus = smootherstep(GEMINI_COSMOS_PULL_T + 0.15, 142.10, t);
  const fx = lerp(MU_STAR.x, 0, kFocus);
  const fy = lerp(MU_STAR.y, 0, kFocus);
  const fz = lerp(MU_STAR.z, 0, kFocus);

  // C² quintic yaw glide: main sweep lands at subtle +5.5° off-angle, then slowly levels +5.5° -> 0° by 143.75s
  const uYawMain = clamp((t - (GEMINI_COSMOS_PULL_T + 0.10)) / (142.20 - (GEMINI_COSMOS_PULL_T + 0.10)), 0, 1);
  const kYawBase = smootherstep(0.0, 1.0, uYawMain);
  const kYawMain = kYawBase + 0.14 * kYawBase * (1 - kYawBase) * smootherstep(0.05, 0.55, uYawMain);
  const yawMain = lerp(73.0, 5.5, kYawMain);
  const yawSettle = lerp(5.5, 0.0, smoothstep(141.10, settleT, t));
  const yaw = (yawMain - 5.5 + yawSettle) * DEG;

  // C² 3D dive-and-crest pitch arc -> gentle +1.1° residual elevation settling smoothly to 0° by 143.75s
  const uArc = clamp((t - (GEMINI_COSMOS_PULL_T + 0.15)) / (lockT - (GEMINI_COSMOS_PULL_T + 0.15)), 0, 1);
  const uArcS = smootherstep(0.0, 1.0, uArc);
  const diveBell = Math.pow(Math.sin(Math.PI * uArcS), 1.45);
  const crestBell = Math.pow(Math.sin(Math.PI * smootherstep(0.55, 1.0, uArc)), 2.0);
  const pitchTail = 1.2 * DEG * smoothstep(139.50, 141.60, t) * (1 - smoothstep(141.60, settleT, t));
  const pitch = lerp(0.055, 0.0, uArcS) - 18.5 * DEG * diveBell + 3.2 * DEG * crestBell + pitchTail;

  // V8.0 locked Stage-2 push-in envelope (`143.80s -> 147.66s`)
  const pushPhase = smoothstep(143.80, GEMINI_COSMOS_END_T, t);

  // Continuous clockwise roll: -11.5° mid-arc -> intentionally tilted ~-3.8° at 142.0s -> slowly levels to 0°
  // at 143.75s -> flows monotonically into +3.2° Stage-2 push-in roll (ZERO dead stop, ZERO reversal!)
  const orbitRollMain = -11.5 * DEG * Math.pow(Math.sin(Math.PI * uArcS), 1.55);
  const rollHoldTilt = -4.8 * DEG * smootherstep(137.80, 141.20, t) * (1 - smoothstep(141.30, settleT, t));
  const roll = orbitRollMain + rollHoldTilt + pushPhase * 3.2 * DEG;

  // C² two-stage distance rhythm: 210 -> ~420 (flyby) -> ~695 (140.4s open) -> 620 (142.3s) -> V8.0 locked 510
  const nearGlide = smootherstep(GEMINI_COSMOS_PULL_T, 137.45, t) * 210;
  const grandOpen = smootherstep(136.45, 140.55, t) * 275;
  const settleBack = smootherstep(140.15, 142.50, t) * 75;
  const holdDrift = smoothstep(141.90, 144.30, t) * 12;
  const pushIn = pushPhase * 98;
  const dist = 210 + nearGlide + grandOpen - settleBack - holdDrift - pushIn;

  // Wide-angle mid-arc expansion (fovScale 1.0 -> 0.88) -> focal settle back to 1.0 -> V8.0 1.08
  const wideDip = Math.pow(Math.sin(Math.PI * uArcS), 1.5);
  const fovScale = 1.0 - 0.12 * wideDip + pushPhase * 0.08;

  return { fx, fy, fz, yaw, pitch, roll, dist, fovScale };
}

// Module B1: Exact one-time world-space back-projection of the foreground close-pass star (`FLYBY_PASS_STAR`, `#9BEBFF`)
// Guarantees exact composition at t=137.25s: zCam=92, lower-right golden edge (cx + 0.29*w, cy + 0.18*h)
const FLYBY_PASS_STAR = (() => {
  const refW = 1920;
  const refH = 1080;
  const c0 = computeCosmosCamera(137.25);
  const fov0 = Math.min(refW, refH) * 1.15 * c0.fovScale;
  const zCam0 = 92;
  const xr0 = (0.29 * refW * zCam0) / fov0;
  const yr0 = (0.18 * refH * zCam0) / fov0;

  const cosR = Math.cos(c0.roll);
  const sinR = Math.sin(c0.roll);
  const x1 = xr0 * cosR + yr0 * sinR;
  const y2 = -xr0 * sinR + yr0 * cosR;
  const z2 = zCam0 - c0.dist;

  const cosP = Math.cos(c0.pitch);
  const sinP = Math.sin(c0.pitch);
  const ry0 = y2 * cosP + z2 * sinP;
  const z1 = -y2 * sinP + z2 * cosP;

  const cosY = Math.cos(c0.yaw);
  const sinY = Math.sin(c0.yaw);
  const rx0 = x1 * cosY + z1 * sinY;
  const rz0 = -x1 * sinY + z1 * cosY;

  return {
    x: c0.fx + rx0,
    y: c0.fy + ry0,
    z: c0.fz + rz0,
    col: '#9BEBFF',
    phase: hash1D(409, 2801) * TAU,
  };
})();

function projectPoint(wx, wy, wz, cam, cx, cy, fov) {
  const rx0 = wx - cam.fx;
  const ry0 = wy - cam.fy;
  const rz0 = wz - cam.fz;

  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);

  const x1 = rx0 * cosY - rz0 * sinY;
  const z1 = rx0 * sinY + rz0 * cosY;
  const y2 = ry0 * cosP - z1 * sinP;
  const z2 = ry0 * sinP + z1 * cosP;

  const zCam = z2 + cam.dist;
  if (zCam < 24) return null;

  let xr = x1;
  let yr = y2;
  if (cam.roll) {
    const cosR = Math.cos(cam.roll);
    const sinR = Math.sin(cam.roll);
    xr = x1 * cosR - y2 * sinR;
    yr = x1 * sinR + y2 * cosR;
  }

  const s = fov / zCam;
  return { x: cx + xr * s, y: cy + yr * s, s, zCam };
}

/**
 * Draw soft shallow-DOF cinema bokeh disc (out-of-focus optical circle, zero hard vector edge).
 */
function drawSoftBokehDisc(ctx, x, y, radius, col, alpha) {
  if (alpha <= 0.004 || radius <= 0.6) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0.0, rgba(col, alpha * 0.90));
  g.addColorStop(0.58, rgba(col, alpha * 0.68));
  g.addColorStop(0.84, rgba(col, alpha * 0.28));
  g.addColorStop(1.0, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

/**
 * Draw crisp cinema-lens 4-point optical diffraction spikes + smooth incandescent stellar core.
 */
function drawOpticalCrossStar(ctx, x, y, coreRadius, spikeLen, col, alpha) {
  if (alpha <= 0.005) return;

  // Soft outer spectral corona & luminous inner core (pre-baked darkroom sprites = ultra-fast & smooth)
  stampGlow(ctx, x, y, coreRadius * 6.2, col, alpha * 0.42, true);
  stampGlow(ctx, x, y, coreRadius * 2.45, col, alpha * 0.78, false);
  stampGlow(ctx, x, y, coreRadius * 1.15, PALETTE.silverWhite, alpha * 0.96, false);

  if (spikeLen > 4) {
    // Tapered optical diffraction rays (horizontal + vertical)
    const drawRay = (len, thick, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const rg = ctx.createLinearGradient(-len, 0, len, 0);
      rg.addColorStop(0.0, 'rgba(255,255,255,0)');
      rg.addColorStop(0.32, rgba(col, alpha * 0.24));
      rg.addColorStop(0.47, rgba(col, alpha * 0.62));
      rg.addColorStop(0.50, `rgba(255,255,255,${(alpha * 0.94).toFixed(3)})`);
      rg.addColorStop(0.53, rgba(col, alpha * 0.62));
      rg.addColorStop(0.68, rgba(col, alpha * 0.24));
      rg.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -thick, len, 0);
      ctx.quadraticCurveTo(0, thick, -len, 0);
      ctx.fill();
      ctx.restore();
    };
    const thick = clamp(coreRadius * 0.34, 0.9, 2.8);
    drawRay(spikeLen, thick, 0);
    drawRay(spikeLen * 0.94, thick, Math.PI * 0.5);
  }
}

/**
 * Draw razor-fine horizontal cinema anamorphic optical streak (used exclusively for α Castor & β Pollux twin resonance).
 */
function drawAnamorphicFlare(ctx, x, y, halfLen, thick, col, alpha) {
  if (alpha <= 0.005 || halfLen <= 8) return;
  ctx.save();
  ctx.translate(x, y);
  const rg = ctx.createLinearGradient(-halfLen, 0, halfLen, 0);
  rg.addColorStop(0.0, 'rgba(255,255,255,0)');
  rg.addColorStop(0.20, rgba(col, alpha * 0.16));
  rg.addColorStop(0.38, rgba(col, alpha * 0.54));
  rg.addColorStop(0.48, rgba(col, alpha * 0.82));
  rg.addColorStop(0.50, `rgba(255,255,255,${clamp(alpha * 1.08, 0, 0.98).toFixed(3)})`);
  rg.addColorStop(0.52, rgba(col, alpha * 0.82));
  rg.addColorStop(0.62, rgba(col, alpha * 0.54));
  rg.addColorStop(0.80, rgba(col, alpha * 0.16));
  rg.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(-halfLen, 0);
  ctx.quadraticCurveTo(0, -thick, halfLen, 0);
  ctx.quadraticCurveTo(0, thick, -halfLen, 0);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw crisp leading-edge LiDAR laser sampling pulse right where Pre-Sweep 0 captures a star's 3D coordinate.
 */
function drawLaserHitPulse(ctx, x, y, hit, ringR, isHero) {
  if (hit <= 0.01) return;
  const r = ringR * (0.72 + 0.42 * (1 - hit));
  stampGlow(ctx, x, y, isHero ? 14 : 9, '#40F4FF', hit * (isHero ? 0.62 : 0.42), false);
  ctx.fillStyle = rgba('#ECFFFF', clamp(hit * 0.96, 0, 1));
  const coreSz = isHero ? 3.4 : 2.2;
  ctx.fillRect(x - coreSz * 0.5, y - coreSz * 0.5, coreSz, coreSz);

  ctx.strokeStyle = rgba('#40F4FF', hit * (isHero ? 0.88 : 0.62));
  ctx.lineWidth = isHero ? 1.5 : 1.0;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

/**
 * Draw Pre-Sweep 0 cool-cyan LiDAR beam optics (strictly aligned with lidarScanner.js drawLaserSweepOptics; ZERO HUD text).
 */
function drawPreSweepLaserOptics(ctx, w, h, beamX, alpha) {
  if (alpha <= 0.01) return;
  const trailWidth = w * 0.135;
  const leadPad = 10;
  if (beamX <= -trailWidth || beamX >= w + trailWidth) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Volumetric trailing phosphor gradient
  const grad = ctx.createLinearGradient(beamX - trailWidth, 0, beamX + leadPad, 0);
  grad.addColorStop(0.0, rgba('#40F4FF', 0));
  grad.addColorStop(0.55, rgba('#40F4FF', 0.04 * alpha));
  grad.addColorStop(0.86, rgba('#40F4FF', 0.14 * alpha));
  grad.addColorStop(0.95, rgba('#ECFFFF', 0.28 * alpha));
  grad.addColorStop(1.0, rgba('#40F4FF', 0));
  ctx.fillStyle = grad;
  ctx.fillRect(beamX - trailWidth, 0, trailWidth + leadPad, h);

  // 2. Two delicate conical perspective laser rays from bottom-center origin up to leading edge
  const originX = w * 0.5;
  const originY = h * 1.08;
  ctx.strokeStyle = rgba('#40F4FF', 0.09 * alpha);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(originX, originY);
  ctx.lineTo(beamX, h * 0.06);
  ctx.moveTo(originX, originY);
  ctx.lineTo(beamX, h * 0.52);
  ctx.stroke();

  // 3. Razor-thin incandescent leading laser line
  ctx.strokeStyle = rgba('#ECFFFF', 0.72 * alpha);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(beamX, 0);
  ctx.lineTo(beamX, h);
  ctx.stroke();

  ctx.restore();
}

/**
 * Code-drawn pure deep-space cosmos backdrop:
 *   - Obsidian sky gradient + 5-layer Gaussian cosmic nebula veils (with Stage-2 music breathing)
 *   - 4,200 true 3D spherical background stars rotating rigidly with camera yaw/pitch/roll/fovScale
 *   - During Pre-Sweep 0 (`t >= 146.737s`), clips optical deep-space backdrop to `x >= beam0X` and
 *     collapses scanned `tier >= 1` stars on `x < beam0X` into cool-cyan LiDAR point clouds.
 */
function drawDeepSpaceBackdrop(ctx, w, h, cam, t, beat, cosmosAlpha, earthLock, preSweep) {
  const cx = w * 0.5;
  const cy = h * 0.49;
  const fov = Math.min(w, h) * 1.15 * (cam.fovScale ?? 1.0);
  const { active: inPreSweep, beamX: beam0X, tailEndFade } = preSweep;
  const clipLeft = inPreSweep ? Math.max(0, beam0X) : 0;
  const hasOpticalRight = !inPreSweep || clipLeft < w;

  if (cosmosAlpha <= 0.005) return;

  const rms = beat.rms ?? 0.32;
  const highDrive = beat.high ?? 0.18;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;

  // 1 & 2. Optical obsidian cosmic sky + 5-layer nebula veils (strictly right of Pre-Sweep 0 laser beam)
  if (hasOpticalRight) {
    ctx.save();
    if (inPreSweep) {
      ctx.beginPath();
      ctx.rect(clipLeft, 0, w - clipLeft, h);
      ctx.clip();
    }

    const bgGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, `rgba(8, 12, 26, ${(0.96 * cosmosAlpha).toFixed(3)})`);
    bgGrad.addColorStop(0.58, `rgba(4, 6, 15, ${(0.98 * cosmosAlpha).toFixed(3)})`);
    bgGrad.addColorStop(1, `rgba(2, 3, 8, ${(1.0 * cosmosAlpha).toFixed(3)})`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(clipLeft, 0, w - clipLeft, h);

    // Whisper-soft optical galactic dust veil (5 Gaussian layers, rigid-body roll & FOV synced, solo breathing 143–146.74s)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (cam.roll || (cam.fovScale && cam.fovScale !== 1.0)) {
      ctx.translate(cx, cy);
      if (cam.roll) ctx.rotate(cam.roll);
      if (cam.fovScale && cam.fovScale !== 1.0) ctx.scale(cam.fovScale, cam.fovScale);
      ctx.translate(-cx, -cy);
    }

    const veilSoloBoost = smoothstep(143.0, 146.50, t);
    const veilMusicGain = lerp(rms * 0.48, rms * 0.72 + bassDrive * 0.22, veilSoloBoost);
    const veilAlpha = cosmosAlpha * (0.82 + veilMusicGain);
    const shiftX = -Math.sin(cam.yaw) * w * 0.22;
    const shiftY = -Math.sin(cam.pitch) * h * 0.42;

    const drawVeil = (vx, vy, rx, ry, rot, rgb, a) => {
      ctx.save();
      ctx.translate(vx, vy);
      ctx.rotate(rot);
      ctx.scale(rx / ry, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
      g.addColorStop(0.0, `rgba(${rgb}, ${(a * veilAlpha).toFixed(4)})`);
      g.addColorStop(0.32, `rgba(${rgb}, ${(a * 0.55 * veilAlpha).toFixed(4)})`);
      g.addColorStop(0.65, `rgba(${rgb}, ${(a * 0.16 * veilAlpha).toFixed(4)})`);
      g.addColorStop(1.0, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, ry, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    drawVeil(cx + shiftX - w * 0.12, cy + shiftY + h * 0.05, w * 0.62, h * 0.34, -0.34, '34, 66, 148', 0.11);
    drawVeil(cx + shiftX + w * 0.16, cy + shiftY - h * 0.08, w * 0.54, h * 0.28, -0.28, '104, 42, 134', 0.072);
    drawVeil(cx + shiftX + w * 0.02, cy + shiftY + h * 0.02, w * 0.38, h * 0.20, -0.32, '142, 48, 102', 0.052);
    drawVeil(cx + shiftX - w * 0.22, cy + shiftY - h * 0.14, w * 0.42, h * 0.22, -0.36, '138, 96, 48', 0.045);
    // Module A3: 5th cool-cyan/deep-blue high-altitude nebula dark-band for richer warm/cool cosmic depth
    drawVeil(cx + shiftX + w * 0.08, cy + shiftY - h * 0.16, w * 0.58, h * 0.26, -0.30, '26, 92, 138', 0.065);

    ctx.restore();
    ctx.restore();
  }

  // 3. 4,200 True 3D Spherical Background Stars rotating rigidly with yaw/pitch/roll/fovScale
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  const cosR = Math.cos(cam.roll || 0);
  const sinR = Math.sin(cam.roll || 0);

  const exactBeat = beat.exactBeat ?? (t * 130) / 60;
  // Module C1: Dim background starfield by 30% as Earth-viewpoint Gemini formation locks
  const bgStarDim = lerp(1.0, 0.70, earthLock);
  const starMaster = cosmosAlpha * bgStarDim;
  const invDecaySpan = 1 / (w * 0.85);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < SKY_STAR_COUNT; i++) {
    const st = SKY_STARS[i];
    const x1 = st.ux * cosY - st.uz * sinY;
    const z1 = st.ux * sinY + st.uz * cosY;
    const y2 = st.uy * cosP - z1 * sinP;
    const z2 = st.uy * sinP + z1 * cosP;
    if (z2 <= 0.12) continue;

    const xr = cam.roll ? x1 * cosR - y2 * sinR : x1;
    const yr = cam.roll ? x1 * sinR + y2 * cosR : y2;

    const s = fov / z2;
    const sx = cx + xr * s;
    const sy = cy + yr * s;
    if (sx < -16 || sx > w + 16 || sy < -16 || sy > h + 16) continue;

    // Pre-Sweep 0 split: left of beam -> cool-cyan uncalibrated LiDAR point cloud; right -> optical star
    if (inPreSweep && sx < beam0X) {
      if (st.tier < 1) continue;
      const trailAge = clamp((beam0X - sx) * invDecaySpan, 0, 1);
      const decay = Math.pow(1 - trailAge, 1.45) * tailEndFade;
      if (decay <= 0.015) continue;

      const lx = sx + st.scDx;
      const ly = sy + st.scDy;
      const ptA = clamp((st.tier === 2 ? 0.92 : 0.62) * decay, 0, 1);

      if (st.tier === 2) {
        const d = st.size * 1.45;
        ctx.fillStyle = rgba('#40F4FF', ptA * 0.78);
        ctx.fillRect(lx - d * 0.5, ly - d * 0.5, d, d);
        ctx.fillStyle = rgba('#B8FCFF', ptA * 0.95);
        ctx.fillRect(lx - 0.85, ly - 0.85, 1.7, 1.7);
      } else {
        const d = st.size * 1.25;
        ctx.fillStyle = rgba('#40F4FF', ptA);
        ctx.fillRect(lx - d * 0.5, ly - d * 0.5, d, d);
      }

      if (st.tier === 2 && beam0X - sx <= 22) {
        const hit = 1 - (beam0X - sx) / 22;
        drawLaserHitPulse(ctx, sx, sy, hit, 7.5, false);
      }
      continue;
    }

    // Subtle music-responsive scintillation (piano high-frequency sparkle)
    const wave = 0.5 + 0.5 * Math.sin(exactBeat * st.twinkleRate + st.phase);
    const twinkle =
      st.tier === 2
        ? 0.62 + wave * (0.38 + highDrive * 0.65) + bassDrive * 0.15
        : st.tier === 1
          ? 0.72 + wave * (0.28 + highDrive * 0.42)
          : 0.78 + wave * 0.22;

    const a = clamp(st.alpha * twinkle * starMaster, 0, 1);
    if (a <= 0.015) continue;

    if (st.tier === 2) {
      stampGlow(ctx, sx, sy, st.size * 2.1, st.col, a * 0.65, false);
      ctx.fillStyle = rgba('#FFFFFF', a * 0.92);
      ctx.fillRect(sx - 0.8, sy - 0.8, 1.6, 1.6);
      if (inPreSweep && sx - beam0X <= 22 && sx >= beam0X) {
        const hit = 1 - (sx - beam0X) / 22;
        drawLaserHitPulse(ctx, sx, sy, hit, 7.5, false);
      }
    } else if (st.tier === 1) {
      ctx.fillStyle = rgba(st.col, a);
      const d = st.size * 1.45;
      ctx.fillRect(sx - d * 0.5, sy - d * 0.5, d, d);
    } else {
      ctx.fillStyle = rgba(st.col, a);
      const d = st.size * 1.3;
      ctx.fillRect(sx - d * 0.5, sy - d * 0.5, d, d);
    }
  }

  ctx.restore();
}

/**
 * Main V8.0 Scene 6A-Solo renderer (`131.35s – 147.66s`):
 * Pure Deep-Space 3D Gemini Starfield -> Pure Optical Twin Resonance -> Pre-Sweep 0 LiDAR Bridge.
 */
export function renderGeminiCosmosScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < GEMINI_COSMOS_START_T || t >= GEMINI_COSMOS_END_T) return;

  const cx = w * 0.5;
  const cy = h * 0.49;

  const exactBeat = beat.exactBeat ?? (t * 130) / 60;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;
  const midDrive = beat.mid ?? 0.35;
  const highDrive = beat.high ?? 0.18;
  const beatPulse = beat.pulse ?? 0;

  // Exact complementary linear crossfade in from `serverCorridorGL.js` across `131.35–131.65s`
  const openerIn = clamp((t - 131.35) / 0.30, 0, 1);
  // Deep-space cosmos & other Gemini stars bloom on the 132.30s vocal/piano swell, reaching 100% by 133.15s
  // so viewers enjoy a serene 0.55s still-starfield contemplation (`133.15–133.70s`) before C² weightless launch!
  const cosmosReveal = smoothstep(131.95, 132.95, t);
  const othersReveal = smoothstep(132.25, 133.15, t);

  const cam = computeCosmosCamera(t);
  const fov = Math.min(w, h) * 1.15 * cam.fovScale;

  // Compute Earth-origin alignment factor (`0` when oblique >= 18°, smoothly reaching `1` at `142.30s`)
  const alignAngleDeg = Math.hypot(cam.yaw, cam.pitch) / DEG;
  const earthLock = smoothstep(18, 0, alignAngleDeg);

  // Module D1: Pre-Sweep 0 LiDAR laser transition (`146.737s – 147.660s`, exact 2-beat lockstep; ZERO blackout fade!)
  const inPreSweep = t >= PRE_SWEEP_START_T;
  const sweep0Frac = inPreSweep ? clamp((t - PRE_SWEEP_START_T) / PRE_SWEEP_DUR, 0, 1) : 0;
  const scan0X = lerp(-0.15, 1.15, sweep0Frac);
  const beam0X = inPreSweep ? scan0X * w : -9999;
  const tailEndFade = inPreSweep ? 1 - smoothstep(0.88, 1.0, sweep0Frac) : 1.0;
  const preSweep = { active: inPreSweep, frac: sweep0Frac, beamX: beam0X, tailEndFade };

  // When Pre-Sweep 0 is active, lay down pixel-exact `#020308` LiDAR void across scanned zone first
  if (inPreSweep) {
    ctx.save();
    ctx.fillStyle = '#020308';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 1. Deep-space procedural cosmos background (5 nebula layers + 4,200 rigid-body 3D sky stars)
  drawDeepSpaceBackdrop(ctx, w, h, cam, t, beat, cosmosReveal, earthLock, preSweep);

  // Pre-project regional stars & 16 Gemini stars once for both optical right-side and collapsed LiDAR left-side
  const projectedRegional = [];
  if (othersReveal > 0.01) {
    for (let i = 0; i < REGIONAL_STARS.length; i++) {
      const rs = REGIONAL_STARS[i];
      const p = projectPoint(rs.x, rs.y, rs.z, cam, cx, cy, fov);
      if (!p || p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) continue;
      projectedRegional.push({ rs, idx: i, p });
    }
  }

  const projectedStars = [];
  for (let i = 0; i < GEMINI_STARS.length; i++) {
    const st = GEMINI_STARS[i];
    const p = projectPoint(st.x, st.y, st.z, cam, cx, cy, fov);
    if (!p) continue;
    projectedStars.push({ st, p });
  }
  projectedStars.sort((a, b) => b.p.zCam - a.p.zCam);

  // ============================================================================================
  // RIGHT UNSCANNED OPTICAL ZONE (`x >= beam0X`, or full frame before `146.737s`)
  // ============================================================================================
  const clipLeft = inPreSweep ? Math.max(0, beam0X) : 0;
  if (!inPreSweep || clipLeft < w) {
    ctx.save();
    if (inPreSweep) {
      ctx.beginPath();
      ctx.rect(clipLeft, 0, w - clipLeft, h);
      ctx.clip();
    }
    ctx.globalCompositeOperation = 'lighter';

    // 2A. Module A1: Exit inertia bokeh motes bleeding off Scene 6A's 3.1x rush (`131.35–133.10s`)
    if (t < 133.15) {
      const exitU = clamp((t - GEMINI_COSMOS_START_T) / 1.55, 0, 1);
      const exitGlide = easeOutExpo(exitU);
      const exitFadeIn = smoothstep(GEMINI_COSMOS_START_T, GEMINI_COSMOS_START_T + 0.14, t);
      const exitFadeOut = 1 - smoothstep(132.45, 133.10, t);
      const exitEnv = exitFadeIn * exitFadeOut;
      if (exitEnv > 0.005) {
        for (let i = 0; i < EXIT_STREAK_MOTES.length; i++) {
          const m = EXIT_STREAK_MOTES[i];
          const r = m.rStart + m.rTravel * exitGlide;
          const mx = cx + Math.cos(m.angle) * r;
          const my = cy + Math.sin(m.angle) * r * m.aspectY;
          if (mx < -40 || mx > w + 40 || my < -40 || my > h + 40) continue;
          const ma = m.baseAlpha * exitEnv;
          drawSoftBokehDisc(ctx, mx, my, m.radius * 1.45, m.col, ma);
        }
      }
    }

    // 2B. Stationary magenta star hold micro-dust motes (`131.35–134.35s`, matches 6A handoff seamlessly)
    const holdMoteAlpha = openerIn * (1 - smoothstep(133.25, 134.35, t));
    if (holdMoteAlpha > 0.01) {
      const moteCount = 68;
      for (let i = 0; i < moteCount; i++) {
        const s1 = hash1D(i * 19 + 3, 1301);
        const s2 = hash1D(i * 29 + 7, 1307);
        const axisBias = i % 2 === 0 ? Math.floor(s1 * 4) * (Math.PI * 0.5) + (s2 - 0.5) * 0.55 : s1 * TAU;
        const ang = axisBias + (t - 130.4) * (0.06 + (i % 4) * 0.02) * (i % 3 === 0 ? 1 : -1);
        const baseR = 65 + s2 * 260;
        const r = baseR * lerp(0.24, 0.52, smoothstep(131.35, 133.45, t));
        const ex = cx + Math.cos(ang) * r;
        const ey = cy + Math.sin(ang) * r * 0.78;
        const col =
          i % 4 === 0
            ? PALETTE.eyeGold
            : i % 4 === 1
              ? PALETTE.eyeMagenta
              : i % 4 === 2
                ? PALETTE.phosphorCyan
                : PALETTE.silverWhite;
        const twinkle = 0.55 + 0.45 * Math.sin(t * 4.2 + i * 2.1);
        stampGlow(ctx, ex, ey, 1.35 + (i % 3) * 0.7, col, (0.34 + 0.34 * twinkle) * holdMoteAlpha, false);
      }
    }

    // 2C. Module A2: 40 Shallow-DOF 3D Foreground Bokeh Dust Motes (`133.70–146.74s`, clipped cleanly in Pre-Sweep 0)
    const dustReveal = smoothstep(GEMINI_COSMOS_PULL_T, 135.00, t);
    if (dustReveal > 0.005) {
      for (let i = 0; i < FOREGROUND_DUST.length; i++) {
        const fd = FOREGROUND_DUST[i];
        const p = projectPoint(fd.x, fd.y, fd.z, cam, cx, cy, fov);
        if (!p || p.x < -36 || p.x > w + 36 || p.y < -36 || p.y > h + 36) continue;

        const nearBlend = smoothstep(320, 180, p.zCam);
        const bokehRadius = clamp(p.s * lerp(1.8, 3.8, nearBlend) * fd.sizeBias, 1.8, 16);
        const nearClipFade = smoothstep(26, 78, p.zCam);
        const dofDim = p.zCam < 180 ? lerp(0.68, 1.0, clamp((p.zCam - 26) / 154, 0, 1)) : 1.0;
        const breath = 0.84 + 0.16 * Math.sin(t * 1.3 + fd.phase);
        const a = clamp(fd.baseAlpha * nearClipFade * dofDim * dustReveal * breath, 0, 0.14);
        drawSoftBokehDisc(ctx, p.x, p.y, bokehRadius, fd.col, a);
      }
    }

    // 3. Regional 3D parallax field stars inside the Gemini cone (dimmed 24% when Earth viewpoint locks)
    const regStarDim = lerp(1.0, 0.76, earthLock);
    for (let i = 0; i < projectedRegional.length; i++) {
      const { rs, p } = projectedRegional[i];
      const regOptFade = inPreSweep ? smoothstep(beam0X - 4, beam0X + 6, p.x) : 1.0;
      if (regOptFade <= 0.01) continue;
      const nearFade = smoothstep(34, 62, p.zCam);
      const tw = 0.65 + 0.35 * Math.sin(exactBeat * 2.0 + rs.phase) * (0.6 + highDrive * 0.9);
      const rad = rs.r * clamp(p.s * 0.58, 0.55, 1.9);
      const regA = rs.baseAlpha * tw * othersReveal * regStarDim * regOptFade * nearFade;
      if (t > GEMINI_COSMOS_PULL_T + 0.2 && p.zCam < 220) {
        const regProx = smoothstep(220, 95, p.zCam);
        drawSoftBokehDisc(ctx, p.x, p.y, lerp(8, 30, regProx), rs.col, lerp(0.03, 0.13, regProx) * nearFade * regOptFade);
      }
      stampGlow(ctx, p.x, p.y, rad * 2.5, rs.col, regA, false);
      stampGlow(ctx, p.x, p.y, rad * 0.9, PALETTE.silverWhite, regA * 0.85, false);
    }

    // 3B. Module B2: Soft Interstellar-Style Foreground Close-Pass Star (`FLYBY_PASS_STAR`, `#9BEBFF`, ~136.6–138.4s)
    const flybyReveal = smoothstep(134.20, 135.60, t);
    if (flybyReveal > 0.005) {
      const fp = projectPoint(FLYBY_PASS_STAR.x, FLYBY_PASS_STAR.y, FLYBY_PASS_STAR.z, cam, cx, cy, fov);
      if (fp && fp.x >= -260 && fp.x <= w + 260 && fp.y >= -180 && fp.y <= h + 180) {
        const flybyEdgeFade = inPreSweep ? smoothstep(beam0X - 4, beam0X + 6, fp.x) : 1.0;
        const nearFade = smoothstep(34, 62, fp.zCam);
        const vis = flybyReveal * nearFade * flybyEdgeFade;
        if (vis > 0.005) {
          const prox = smoothstep(230, 88, fp.zCam);
          // Smoothly blend base field star -> shallow-DOF close-pass optics with ZERO step at zCam=230
          const tw = 0.74 + 0.26 * Math.sin(exactBeat * 1.8 + FLYBY_PASS_STAR.phase);
          const baseRad = 1.15 * clamp(fp.s * 0.52, 0.65, 1.6);
          const farA = 0.36 * tw * regStarDim * (1 - prox * 0.70) * vis;
          if (farA > 0.005) {
            stampGlow(ctx, fp.x, fp.y, baseRad * 2.4, FLYBY_PASS_STAR.col, farA, false);
            stampGlow(ctx, fp.x, fp.y, baseRad * 0.85, PALETTE.silverWhite, farA * 0.82, false);
          }
          if (prox > 0.005) {
            // 1. Shallow-DOF large bokeh halo (12px -> 68px, creamy feathered cinema lens out-of-focus)
            const bokehR = lerp(12, 68, prox);
            const bokehA = lerp(0.08, 0.22, prox) * prox * vis;
            const bg = ctx.createRadialGradient(fp.x, fp.y, 0, fp.x, fp.y, bokehR);
            bg.addColorStop(0.0, rgba(FLYBY_PASS_STAR.col, bokehA * 0.88));
            bg.addColorStop(0.42, rgba(FLYBY_PASS_STAR.col, bokehA * 0.56));
            bg.addColorStop(0.74, rgba(FLYBY_PASS_STAR.col, bokehA * 0.18));
            bg.addColorStop(1.0, rgba(FLYBY_PASS_STAR.col, 0));
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(fp.x, fp.y, bokehR, 0, TAU);
            ctx.fill();
            // 2. Soft incandescent cyan-white core (never clipped/harsh, capped at 0.62)
            const coreR = lerp(4.5, 16.5, prox);
            const coreA = clamp(lerp(0.18, 0.62, prox), 0, 0.62) * smoothstep(0.0, 0.22, prox) * vis;
            stampGlow(ctx, fp.x, fp.y, coreR * 2.4, FLYBY_PASS_STAR.col, coreA * 0.82, true);
            stampGlow(ctx, fp.x, fp.y, coreR * 0.95, PALETTE.silverWhite, coreA * 0.92, false);
            // 3. Restrained silk-like horizontal cinema anamorphic streak (prox > 0.25)
            if (prox > 0.25) {
              const streakFade = smoothstep(0.25, 0.55, prox);
              const halfLen = lerp(40, 210, prox);
              const streakA = 0.32 * prox * streakFade * vis;
              drawAnamorphicFlare(ctx, fp.x, fp.y, halfLen, lerp(1.1, 2.6, prox), FLYBY_PASS_STAR.col, streakA);
            }
          }
        }
      }
    }

    // 4. The 16 Real J2000 3D Gemini Stars — ZERO labels, ZERO lines, Pure Optical Twin Resonance!
    const muHoldBlend = 1 - easeInOutCubic(smoothstep(133.30, 134.85, t));
    // Module B2: Late solo rhythmic breathing build (`143.50–146.74s`)
    const soloBuild = smoothstep(143.50, 146.60, t);
    const globalRhythm = beatPulse * (0.36 + 0.24 * soloBuild) + bassDrive * (0.24 + 0.18 * soloBuild);
    // Module C2: Pure optical synchronized resonance for α Castor (#7EEBFF) & β Pollux (#FFC857)
    const twinResonance = smoothstep(142.00, 143.40, t) * earthLock;
    const twinWave = 0.5 + 0.5 * Math.sin(exactBeat * Math.PI * 0.5 - 0.4);
    const twinBreath = clamp(twinWave * 0.72 + midDrive * 0.35 + beatPulse * 0.25, 0, 1.25);

    for (let i = 0; i < projectedStars.length; i++) {
      const { st, p } = projectedStars[i];
      if (p.x < -220 || p.x > w + 220 || p.y < -220 || p.y > h + 220) continue;
      // Extinguish optical star & flare cleanly right at the laser plane (zero ghost tails protruding right!)
      const optEdgeFade = inPreSweep ? smoothstep(beam0X - 6, beam0X + 8, p.x) : 1.0;
      if (optEdgeFade <= 0.005) continue;

      const starReveal = (st.opener ? openerIn : othersReveal) * optEdgeFade;
      if (starReveal <= 0.005) continue;

      // Piano-synced melodic scintillation wave dancing across individual stars
      const pianoWave = Math.pow(
        0.5 + 0.5 * Math.sin(exactBeat * TAU * st.rate + st.phase),
        2.6
      );
      const pianoAccent = pianoWave * (0.30 + highDrive * 1.15 + midDrive * 0.42);

      // Special astronomical behavior for ζ Mekbuda (real Cepheid variable!)
      const cepheidBreath = st.cepheid
        ? 0.72 + 0.45 * (0.5 + 0.5 * Math.sin(exactBeat * Math.PI + 0.6))
        : 1.0;

      const magBoost = clamp(2.45 - st.mag * 0.34, 0.72, 2.25);
      const depthScale = clamp(p.s * 0.46, 0.68, 2.35);

      if (st.opener && muHoldBlend > 0.01) {
        // Exact pixel-matched hold halo & cross-diffraction flare from `02:11.4` (`serverCorridorGL.js`)
        const holdSwell = 1 + smoothstep(132.25, 132.65, t) * (1 - smoothstep(132.70, 133.18, t)) * 0.22;
        const bloomScale = (0.62 + bassDrive * 0.14) * holdSwell;
        const holdA = muHoldBlend * starReveal;
        stampGlow(ctx, p.x, p.y, 195 * bloomScale, PALETTE.eyeMagenta, 0.22 * holdA, true);
        stampGlow(ctx, p.x, p.y, 98 * bloomScale, PALETTE.eyeGold, 0.12 * holdA, true);
        const sparkR = (128 + bassDrive * 18 + beatPulse * 14) * holdSwell;
        drawStarSpark(ctx, p.x, p.y, sparkR, '#FF3E9D', 0.76 * holdA, 0);
        drawStarSpark(ctx, p.x, p.y, sparkR * 0.60, PALETTE.silverWhite, 0.90 * holdA, 0);
      }

      // 3D deep-space optical star rendering (stays 0 during stationary hold -> smoothly blooms as pullback begins)
      const spaceWeight = st.opener ? 1 - muHoldBlend : 1.0;
      const twinkleScale = (1.0 + pianoAccent * 0.42 + globalRhythm * 0.24) * cepheidBreath;

      // Module C1: Lift 6 hero skeleton stars by +22% and 10 member stars by +12% as Earth-viewpoint locks
      const lockCoreBoost = st.hero ? 0.34 : 0.24;
      const lockSpikeBoost = st.hero ? 0.64 : 0.28;
      const coreR = magBoost * depthScale * 2.15 * (0.92 + pianoAccent * 0.18 + earthLock * lockCoreBoost);

      const baseSpike = st.hero ? 26 + magBoost * 16 : 9 + magBoost * 7;
      const spikeLen =
        baseSpike *
        depthScale *
        (0.75 + pianoAccent * 0.68 + beatPulse * (0.34 + 0.14 * soloBuild) + earthLock * lockSpikeBoost) *
        cepheidBreath;

      const starAlpha = clamp((0.80 + pianoAccent * 0.20 + earthLock * (st.hero ? 0.18 : 0.12)) * starReveal * spaceWeight, 0, 1);

      // Module C2: Pure optical α Castor (#7EEBFF) × β Pollux (#FFC857) wide soft halo & cinema anamorphic flare
      if ((st.id === 'alpha' || st.id === 'beta') && twinResonance > 0.01) {
        const breathNorm = clamp(twinBreath, 0, 1.15);
        const haloAlpha = 0.16 * twinResonance * (0.70 + 0.30 * Math.min(1, breathNorm)) * starReveal;
        const haloR = coreR * 13.5;
        const hg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR);
        hg.addColorStop(0.0, rgba(st.col, haloAlpha));
        hg.addColorStop(0.38, rgba(st.col, haloAlpha * 0.50));
        hg.addColorStop(0.72, rgba(st.col, haloAlpha * 0.15));
        hg.addColorStop(1.0, rgba(st.col, 0));
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, haloR, 0, TAU);
        ctx.fill();

        const anamorphicLen = spikeLen * (1.45 + 0.45 * twinBreath) * twinResonance;
        const anamorphicThick = clamp(coreR * 0.24, 0.85, 2.1);
        const anamorphicAlpha = clamp(lerp(0.38, 0.62, Math.min(1, breathNorm)) * twinResonance * starReveal, 0, 0.66);
        drawAnamorphicFlare(ctx, p.x, p.y, anamorphicLen, anamorphicThick, st.col, anamorphicAlpha);
      }

      drawOpticalCrossStar(ctx, p.x, p.y, coreR * twinkleScale * 0.92, spikeLen, st.col, starAlpha);

      // Subtle real-astronomy optical multiplicity shimmer inside α Castor (sextuple star system — zero lines!)
      if (st.sextuple && p.s > 1.35 && starReveal > 0.25) {
        const subVis = smoothstep(1.35, 2.4, p.s) * starReveal;
        const orbAng = t * 0.85;
        const sep = 6.5 * p.s * 0.48;
        stampGlow(
          ctx,
          p.x + Math.cos(orbAng) * sep,
          p.y + Math.sin(orbAng) * sep * 0.65,
          coreR * 0.85,
          '#D8F6FF',
          0.52 * subVis,
          false
        );
        stampGlow(
          ctx,
          p.x - Math.cos(orbAng) * sep * 1.45,
          p.y - Math.sin(orbAng) * sep * 0.95,
          coreR * 0.55,
          '#FF6AA8',
          0.38 * subVis,
          false
        );
      }
    }

    ctx.restore();
  }

  // ============================================================================================
  // MODULE D2: PRE-SWEEP 0 LEFT SCANNED LIDAR POINT CLOUD + LEADING-EDGE SAMPLING PULSES (`146.737–147.660s`)
  // ============================================================================================
  if (inPreSweep) {
    const invDecaySpan = 1 / (w * 0.85);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Scanned Regional Stars -> cool-cyan uncalibrated LiDAR points
    for (let i = 0; i < projectedRegional.length; i++) {
      const { idx, p } = projectedRegional[i];
      const dxBeam = p.x - beam0X;
      if (Math.abs(dxBeam) <= 22) {
        const hit = 1 - Math.abs(dxBeam) / 22;
        drawLaserHitPulse(ctx, p.x, p.y, hit, 9.0, false);
      }
      if (p.x >= beam0X) continue;

      const trailAge = clamp((beam0X - p.x) * invDecaySpan, 0, 1);
      const decay = Math.pow(1 - trailAge, 1.45) * tailEndFade;
      if (decay <= 0.015) continue;

      const scX = (hash1D(idx * 37 + 5, 2953) - 0.5) * 2 * lerp(3.5, 11.5, hash1D(idx * 41 + 7, 2957));
      const scY = (hash1D(idx * 43 + 11, 2963) - 0.5) * 2 * lerp(3.5, 10.0, hash1D(idx * 47 + 13, 2969));
      const lx = p.x + scX;
      const ly = p.y + scY;

      ctx.fillStyle = rgba('#40F4FF', clamp(0.78 * decay, 0, 1));
      ctx.fillRect(lx - 1.4, ly - 1.4, 2.8, 2.8);
      ctx.fillStyle = rgba('#B8FCFF', clamp(0.90 * decay, 0, 1));
      ctx.fillRect(lx - 0.75, ly - 0.75, 1.5, 1.5);

      // 2 faint uncalibrated scatter micro-points
      for (let k = 0; k < 2; k++) {
        const ox = (hash1D(idx * 53 + k * 17, 2971) - 0.5) * 22;
        const oy = (hash1D(idx * 59 + k * 19, 2999) - 0.5) * 18;
        ctx.fillStyle = rgba('#40F4FF', clamp(0.42 * decay, 0, 1));
        ctx.fillRect(lx + ox - 0.9, ly + oy - 0.9, 1.8, 1.8);
      }
    }

    // Scanned 16 Gemini Stars -> stripped of warmth & flares, collapsed into `#40F4FF` / `#B8FCFF` 3D LiDAR point clusters
    for (let i = 0; i < projectedStars.length; i++) {
      const { st, p } = projectedStars[i];
      if (p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) continue;

      const dxBeam = p.x - beam0X;
      if (Math.abs(dxBeam) <= 22) {
        const hit = 1 - Math.abs(dxBeam) / 22;
        drawLaserHitPulse(ctx, p.x, p.y, hit, st.hero ? 14.0 : 9.5, st.hero);
      }
      if (p.x >= beam0X) continue;

      const trailAge = clamp((beam0X - p.x) * invDecaySpan, 0, 1);
      const decay = Math.pow(1 - trailAge, 1.45) * tailEndFade;
      if (decay <= 0.015) continue;

      // Uncalibrated range-registration scatter (±3px ~ ±14px, matching lidarScanner.js Phase 1 CAL_UNSYNC)
      const scMagX = lerp(3.0, 14.0, hash1D(st.idx * 23 + 3, 3001));
      const scMagY = lerp(3.0, 12.0, hash1D(st.idx * 29 + 5, 3011));
      const scX = (hash1D(st.idx * 31 + 7, 3019) - 0.5) * 2 * scMagX;
      const scY = (hash1D(st.idx * 37 + 11, 3023) - 0.5) * 2 * scMagY;
      const lx = p.x + scX;
      const ly = p.y + scY;

      // Primary LiDAR return node (compact cyan halo + sharp bright `#B8FCFF` core, ZERO diffraction spikes)
      const coreSz = st.hero ? 3.8 : 2.6;
      stampGlow(ctx, lx, ly, st.hero ? 11.5 : 7.5, '#40F4FF', clamp(0.62 * decay, 0, 1), false);
      ctx.fillStyle = rgba('#40F4FF', clamp(0.88 * decay, 0, 1));
      ctx.fillRect(lx - coreSz * 0.5, ly - coreSz * 0.5, coreSz, coreSz);
      ctx.fillStyle = rgba('#B8FCFF', clamp(0.96 * decay, 0, 1));
      ctx.fillRect(lx - coreSz * 0.28, ly - coreSz * 0.28, coreSz * 0.56, coreSz * 0.56);

      // 4–6 deterministic cool-cyan point-cloud scatter sub-points around each sampled star
      const subCount = st.hero ? 6 : 4;
      for (let k = 0; k < subCount; k++) {
        const ang = hash1D(st.idx * 67 + k * 13 + 1, 3037) * TAU;
        const rad = lerp(5.0, st.hero ? 24.0 : 16.0, hash1D(st.idx * 71 + k * 17 + 3, 3041));
        const sx = lx + Math.cos(ang) * rad;
        const sy = ly + Math.sin(ang) * rad * 0.82;
        const sz = lerp(1.5, st.hero ? 2.6 : 2.1, hash1D(st.idx * 73 + k * 19 + 5, 3049));
        const subA = clamp(lerp(0.38, 0.82, hash1D(st.idx * 79 + k * 23 + 7, 3061)) * decay, 0, 1);
        ctx.fillStyle = k === 0 ? rgba('#B8FCFF', subA) : rgba('#40F4FF', subA);
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }

    ctx.restore();

    // Pre-Sweep 0 Cool-Cyan Laser Beam Optics (strictly ZERO HUD/text until 147.66s!)
    drawPreSweepLaserOptics(ctx, w, h, beam0X, 0.90);
  }
}
