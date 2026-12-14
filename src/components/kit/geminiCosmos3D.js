/**
 * V5.0 Act VI Scene 6A-Solo (`131.35s – 147.66s`) — Pure 3D Gemini Deep-Space Cosmos
 *
 * PURE CINEMA EDITION (Strictly ZERO labels, ZERO constellation lines, ZERO HUD, ZERO `rig3d`):
 *   - 100% Pure Function f(t, beat): ZERO Math.random(), ZERO mutable cross-frame drift.
 *   - Seamless Match Cut from `02:11.4` (`131.35s`): holds the stationary central magenta optical star
 *     (`μ Tejat`, 232 ly red giant) glowing serenely until the first crisp piano beat (`133.18s`), then
 *     pulls backward through 16 real J2000 3D Gemini stars (`34 → 1,168 ly`) against a 2,200-star
 *     procedural 3D spherical deep-space cosmos, sweeping smoothly back to Earth's exact viewpoint (`Δθ = 0°`)
 *     on the wide string swell (`140.38–145.15s`), locking into the pure unlined Gemini star formation,
 *     and extinguishing cleanly to `#020308` blackout (`147.08–147.62s`) for `147.66s` LiDAR `EXECUTION`.
 */

import { PALETTE, rgba } from '../../engine/theme.js';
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

export const GEMINI_COSMOS_START_T = 131.35;
export const GEMINI_COSMOS_PULL_T = 133.18;
export const GEMINI_COSMOS_END_T = 147.66;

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
  };
});

/**
 * Smooth multi-stage 3D camera trajectory matching User's 7 reference keyframes:
 *   - 131.35–133.18s: Fixed stationary hold on `μ Tejat` dead-center (Image 1)
 *   - 133.18–135.20s: Pullback revealing `ε Mebsuta` & `ζ Mekbuda` (Images 2–3)
 *   - 135.20–137.40s: Oblique pullback revealing `α Castor` & `γ Alhena` (Image 4)
 *   - 137.40–140.38s: Full 34–1,168 ly expanse revealing `β Pollux` (Image 5)
 *   - 140.38–145.15s: Sweeping wide-string orbital arc back to Earth origin `Δθ → 0°` (Image 6)
 *   - 145.15–147.66s: Locked Earth-viewpoint Gemini formation + gentle push-in -> blackout (Image 7)
 */
function computeCosmosCamera(t) {
  if (t <= GEMINI_COSMOS_PULL_T) {
    return {
      fx: MU_STAR.x,
      fy: MU_STAR.y,
      fz: MU_STAR.z,
      yaw: 73.0 * DEG,
      pitch: 0.055,
      dist: 210,
    };
  }
  if (t <= 135.25) {
    const u = easeInOutCubic(smoothstep(GEMINI_COSMOS_PULL_T, 135.25, t));
    return {
      fx: lerp(MU_STAR.x, MU_STAR.x * 0.46, u),
      fy: lerp(MU_STAR.y, MU_STAR.y * 0.44, u),
      fz: lerp(MU_STAR.z, MU_STAR.z * 0.56, u),
      yaw: lerp(73.0, 51.8, u) * DEG,
      pitch: lerp(0.055, 0.045, u),
      dist: lerp(210, 428, u),
    };
  }
  if (t <= 137.55) {
    const u = easeInOutCubic(smoothstep(135.25, 137.55, t));
    return {
      fx: lerp(MU_STAR.x * 0.46, MU_STAR.x * 0.14, u),
      fy: lerp(MU_STAR.y * 0.44, MU_STAR.y * 0.12, u),
      fz: lerp(MU_STAR.z * 0.56, 22, u),
      yaw: lerp(51.8, 49.0, u) * DEG,
      pitch: lerp(0.045, 0.036, u),
      dist: lerp(428, 565, u),
    };
  }
  if (t <= 140.38) {
    const u = easeInOutCubic(smoothstep(137.55, 140.38, t));
    return {
      fx: lerp(MU_STAR.x * 0.14, 0, u),
      fy: lerp(MU_STAR.y * 0.12, 0, u),
      fz: lerp(22, 10, u),
      yaw: lerp(49.0, 46.2, u) * DEG,
      pitch: lerp(0.036, 0.024, u),
      dist: lerp(565, 672, u),
    };
  }
  if (t <= 145.15) {
    const u = easeInOutCubic(smoothstep(140.38, 145.15, t));
    return {
      fx: 0,
      fy: 0,
      fz: lerp(10, 0, u),
      yaw: lerp(46.2, 0.0, u) * DEG,
      pitch: lerp(0.024, 0.0, u),
      dist: lerp(672, 616, u),
    };
  }
  const u = easeOutCubic(smoothstep(145.15, GEMINI_COSMOS_END_T, t));
  return {
    fx: 0,
    fy: 0,
    fz: 0,
    yaw: 0,
    pitch: 0,
    dist: lerp(616, 578, u),
  };
}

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
  const s = fov / zCam;
  return { x: cx + x1 * s, y: cy + y2 * s, s, zCam };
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
 * Code-drawn pure deep-space cosmos backdrop: obsidian sky gradient + subtle galactic star-dust veil
 * + 2,200 spherical 3D stars rotating synchronously with camera orientation and twinkling to music.
 */
function drawDeepSpaceBackdrop(ctx, w, h, cam, t, beat, cosmosAlpha, blackoutFade) {
  const cx = w * 0.5;
  const cy = h * 0.49;
  const fov = Math.min(w, h) * 1.15;

  // 1. Seamless obsidian-navy cosmic void (matches Scene 6A darkroom seamlessly at 131.35s, dips to #020308 at 147.6s)
  const bgFade = 1 - blackoutFade;
  if (bgFade > 0.005) {
    const bgGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, `rgba(8, 12, 26, ${(0.96 * cosmosAlpha * bgFade).toFixed(3)})`);
    bgGrad.addColorStop(0.58, `rgba(4, 6, 15, ${(0.98 * cosmosAlpha * bgFade).toFixed(3)})`);
    bgGrad.addColorStop(1, `rgba(2, 3, 8, ${(1.0 * cosmosAlpha * bgFade).toFixed(3)})`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);
  }

  if (cosmosAlpha * bgFade <= 0.005) return;

  const rms = beat.rms ?? 0.32;
  const highDrive = beat.high ?? 0.18;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;

  // 2. Whisper-soft optical galactic dust veil (wide smooth Gaussian falloff — ZERO ellipse edge!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const veilAlpha = cosmosAlpha * bgFade * (0.82 + rms * 0.48);
  const shiftX = -Math.sin(cam.yaw) * w * 0.22;
  const shiftY = Math.sin(cam.pitch) * h * 0.18;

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

  // 3. 2,200 True 3D Spherical Background Stars rotating seamlessly with camera
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);

  const exactBeat = beat.exactBeat ?? (t * 130) / 60;
  const starMaster = cosmosAlpha * bgFade;

  for (let i = 0; i < SKY_STAR_COUNT; i++) {
    const st = SKY_STARS[i];
    const x1 = st.ux * cosY - st.uz * sinY;
    const z1 = st.ux * sinY + st.uz * cosY;
    const y2 = st.uy * cosP - z1 * sinP;
    const z2 = st.uy * sinP + z1 * cosP;
    if (z2 <= 0.12) continue;

    const s = fov / z2;
    const sx = cx + x1 * s;
    const sy = cy + y2 * s;
    if (sx < -16 || sx > w + 16 || sy < -16 || sy > h + 16) continue;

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
 * Main V5.0 Scene 6A-Solo renderer (`131.35s – 147.66s`):
 * Pure Deep-Space 3D Gemini Starfield (ZERO labels, ZERO lines, ZERO HUD).
 */
export function renderGeminiCosmosScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < GEMINI_COSMOS_START_T || t >= GEMINI_COSMOS_END_T) return;

  const cx = w * 0.5;
  const cy = h * 0.49;
  const fov = Math.min(w, h) * 1.15;

  const exactBeat = beat.exactBeat ?? (t * 130) / 60;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;
  const midDrive = beat.mid ?? 0.35;
  const highDrive = beat.high ?? 0.18;
  const beatPulse = beat.pulse ?? 0;

  // Exact complementary linear crossfade in from `vectorLatentSpace.js` across `131.35–131.65s`
  const openerIn = clamp((t - 131.35) / 0.30, 0, 1);
  // Deep-space cosmos & other Gemini stars bloom gently as the hold transitions into the pullback
  const cosmosReveal = smoothstep(132.20, 133.75, t);
  const othersReveal = smoothstep(132.60, 133.85, t);
  // Final clean blackout before `147.66s` LiDAR `EXECUTION`
  const blackoutFade = smoothstep(147.06, 147.60, t);
  const masterVis = 1 - blackoutFade;

  const cam = computeCosmosCamera(t);

  // 1. Deep-space procedural cosmos background (fades in smoothly over Scene 6A darkroom)
  drawDeepSpaceBackdrop(ctx, w, h, cam, t, beat, cosmosReveal, blackoutFade);

  if (masterVis <= 0.005) {
    ctx.save();
    ctx.fillStyle = '#020308';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 2. Stationary magenta star hold micro-dust motes (`131.35–133.45s`, matches `vectorLatentSpace.js` seamlessly!)
  const holdMoteAlpha = openerIn * (1 - smoothstep(132.85, 133.75, t)) * masterVis;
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

  // 3. Regional 3D parallax field stars inside the Gemini cone
  if (othersReveal > 0.01) {
    for (let i = 0; i < REGIONAL_STARS.length; i++) {
      const rs = REGIONAL_STARS[i];
      const p = projectPoint(rs.x, rs.y, rs.z, cam, cx, cy, fov);
      if (!p || p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) continue;
      const tw = 0.65 + 0.35 * Math.sin(exactBeat * 2.0 + rs.phase) * (0.6 + highDrive * 0.9);
      const rad = rs.r * clamp(p.s * 0.58, 0.55, 1.9);
      stampGlow(ctx, p.x, p.y, rad * 2.5, rs.col, rs.baseAlpha * tw * othersReveal * masterVis, false);
      stampGlow(ctx, p.x, p.y, rad * 0.9, PALETTE.silverWhite, rs.baseAlpha * 0.85 * tw * othersReveal * masterVis, false);
    }
  }

  // 4. The 16 Real J2000 3D Gemini Stars — ZERO labels, ZERO stick lines, musical twinkle!
  // Compute Earth-origin alignment factor (`0` when oblique, `1` when locked on Earth viewpoint)
  const alignAngleDeg = Math.hypot(cam.yaw, cam.pitch) / DEG;
  const earthLock = clamp(1 - alignAngleDeg / 18, 0, 1);

  // Project and sort back-to-front
  const projectedStars = [];
  for (let i = 0; i < GEMINI_STARS.length; i++) {
    const st = GEMINI_STARS[i];
    const p = projectPoint(st.x, st.y, st.z, cam, cx, cy, fov);
    if (!p) continue;
    projectedStars.push({ st, p });
  }
  projectedStars.sort((a, b) => b.p.zCam - a.p.zCam);

  // Hold-to-space transition factor for `μ Tejat` (exact match to 02:11.4 spark during hold -> crisp 3D red giant during flight)
  const muHoldBlend = 1 - easeInOutCubic(smoothstep(133.15, 134.35, t));

  for (let i = 0; i < projectedStars.length; i++) {
    const { st, p } = projectedStars[i];
    if (p.x < -180 || p.x > w + 180 || p.y < -180 || p.y > h + 180) continue;

    const starReveal = st.opener ? openerIn : othersReveal;
    if (starReveal <= 0.005) continue;

    // Piano-synced melodic scintillation wave dancing across individual stars!
    const pianoWave = Math.pow(
      0.5 + 0.5 * Math.sin(exactBeat * TAU * st.rate + st.phase),
      2.6
    );
    const pianoAccent = pianoWave * (0.30 + highDrive * 1.15 + midDrive * 0.42);
    const globalRhythm = beatPulse * 0.36 + bassDrive * 0.24;

    // Special astronomical behavior for ζ Mekbuda (real Cepheid variable!)
    const cepheidBreath = st.cepheid
      ? 0.72 + 0.45 * (0.5 + 0.5 * Math.sin(exactBeat * Math.PI + 0.6))
      : 1.0;

    const magBoost = clamp(2.45 - st.mag * 0.34, 0.72, 2.25);
    const depthScale = clamp(p.s * 0.46, 0.68, 2.35);

    if (st.opener && muHoldBlend > 0.01) {
      // Exact pixel-matched hold halo & cross-diffraction flare from `02:11.4` (`vectorLatentSpace.js`)
      const holdSwell = 1 + smoothstep(132.25, 132.65, t) * (1 - smoothstep(132.70, 133.18, t)) * 0.22;
      const bloomScale = (0.62 + bassDrive * 0.14) * holdSwell;
      const holdA = muHoldBlend * starReveal * masterVis;
      stampGlow(ctx, p.x, p.y, 195 * bloomScale, PALETTE.eyeMagenta, 0.22 * holdA, true);
      stampGlow(ctx, p.x, p.y, 98 * bloomScale, PALETTE.eyeGold, 0.12 * holdA, true);
      const sparkR = (128 + bassDrive * 18 + beatPulse * 14) * holdSwell;
      drawStarSpark(ctx, p.x, p.y, sparkR, '#FF3E9D', 0.76 * holdA, 0);
      drawStarSpark(ctx, p.x, p.y, sparkR * 0.60, PALETTE.silverWhite, 0.90 * holdA, 0);
    }

    // 3D deep-space optical star rendering (stays 0 during stationary hold -> smoothly blooms as pullback begins)
    const spaceWeight = st.opener ? 1 - muHoldBlend : 1.0;
    const twinkleScale = (1.0 + pianoAccent * 0.42 + globalRhythm * 0.24) * cepheidBreath;
    const coreR = magBoost * depthScale * 2.15 * (0.92 + pianoAccent * 0.18 + earthLock * 0.14);

    // Diffraction spike length grows gracefully on piano hits & when Earth-origin Gemini locks!
    const baseSpike = st.hero ? 26 + magBoost * 16 : 9 + magBoost * 7;
    const spikeLen =
      baseSpike *
      depthScale *
      (0.75 + pianoAccent * 0.68 + beatPulse * 0.34 + earthLock * (st.hero ? 0.48 : 0.16)) *
      cepheidBreath;

    const starAlpha = clamp((0.80 + pianoAccent * 0.20 + earthLock * 0.12) * starReveal * spaceWeight * masterVis, 0, 1);

    drawOpticalCrossStar(ctx, p.x, p.y, coreR * twinkleScale * 0.92, spikeLen, st.col, starAlpha);

    // Subtle real-astronomy optical multiplicity shimmer inside α Castor (sextuple star system — zero lines!)
    if (st.sextuple && p.s > 1.35 && starReveal > 0.25) {
      const subVis = smoothstep(1.35, 2.4, p.s) * starReveal * masterVis;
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

  // 5. Final crisp fade into obsidian `#020308` blackout (`147.06–147.62s`) for LiDAR handoff
  if (blackoutFade > 0.005) {
    ctx.save();
    ctx.fillStyle = `rgba(2, 3, 8, ${blackoutFade.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
