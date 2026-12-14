/**
 * V5.0 Scene 6A (`01:58.36 – 02:13.20`, Act VI: `118.36s – 133.20s`, Real Audio BAR 64–71):
 * "If I can erase all the pointless FRAGMENTS / Then maybe you won't leave me so DISHEARTENED /
 *  Challenging your God / You have made some ILLEGAL ARGUMENTS"
 *
 * V5.2 Overhaul — Pure Granular Particle Bounce (ZERO Water/Cloth Waves, ZERO Vertigo)
 *               × Neural Cross-Layer Firing (`1 -> 3 -> 5 -> 7` Parallel Particle Lattices)
 *               × Pure Optical Focus-In Gemini Starlight Reveal (`✦`, ZERO Vector Sticker Borders!)
 *
 * Exact Real-Audio Bar Schedule (`audio-features.json`, 130.00 BPM, beatOffset = 0.080s):
 * - BAR 64–65 (`118.36s – 121.93s`): Calm, steady **1-layer** crisp particle plane (`60×36`),
 *   faithfully matching the original `drawPiezoTactileMembrane` texture: quiet flat base plane,
 *   localized purring vibration around the slow-drifting magenta-pink + golden-yellow core,
 *   delicate independent per-particle micro-hops, electrostatic whiskers, unstable orbital gyro
 *   rings, and subtle thin horizontal light lines.
 * - BAR 66 (`121.93s` downbeat): Smoothly expands to **3 parallel particle lattices** (`[-1, 0, +1]`).
 * - BAR 67 (`123.77s` downbeat): Smoothly expands to **5 parallel particle lattices** (`[-2..+2]`).
 * - BAR 68 (`125.62s` downbeat): Smoothly expands to **7 parallel particle lattices** (`[-3..+3]`).
 * - BAR 69–70 (`127.46s – 130.40s`): Discrete neural-firing chaos — ZERO water waves, ZERO 30Hz
 *   full-screen strobing! Particles across adjacent layers ignite asynchronously into magenta-pink
 *   with warm golden-yellow hot cores, hopping independently off their planes (strictly capped)
 *   until ~55%–65% of the 3D lattice crackles with resonant thought while cool blue outer particles
 *   preserve crisp spatial contrast.
 * - BAR 70 tail -> BAR 71 (`130.40s – 133.20s`): Outer lattice fades down -> inward stardust
 *   condensation ignites a pure optical starlight point -> anamorphic light bloom & optical
 *   focus-in smoothly reveals a borderless, soft-feathered, graceful Gemini four-pointed star (`✦`)
 *   pulsing cleanly on the real `132.54s` audio surge.
 *
 * 100% pure deterministic function of `state.t` / `state.beat` (zero `Math.random()`).
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  hash1D,
  hash2D,
  lerp,
  project3D,
  rotate3D,
  smoothstep,
  TAU,
  valueNoise2D,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawImuGyroRings } from '../motifs/particleFluid.js';

const NEON_CYAN = '#4CEEFF';
const GEMINI_BLUE = '#6B8CFF';
const GEMINI_VIOLET = '#A874FF';
const GEMINI_MAGENTA = '#FF3E9D';
const GEMINI_GOLD = '#FFC94A';

/**
 * Real musical downbeats from `audio-features.json` (130 BPM, offset 0.080s):
 *   BAR 66 = 121.93s (1 -> 3 layers)
 *   BAR 67 = 123.77s (3 -> 5 layers)
 *   BAR 68 = 125.62s (5 -> 7 layers)
 * Layer 0 uses a crisp 60×36 micro-particle grid (faithful to original 64×40 density);
 * outer layers taper cleanly (total ~5,244 particles at 7 layers -> fast & crystal clear).
 */
const LAYER_SPECS = Object.freeze([
  { id: -3, cols: 28, rows: 16, rowStep: 5, bloomStart: 125.62, bloomEnd: 126.70, spanX: 940, spanZ: 570, baseAlpha: 0.66 },
  { id: +3, cols: 28, rows: 16, rowStep: 5, bloomStart: 125.62, bloomEnd: 126.70, spanX: 940, spanZ: 570, baseAlpha: 0.66 },
  { id: -2, cols: 32, rows: 20, rowStep: 5, bloomStart: 123.77, bloomEnd: 124.85, spanX: 960, spanZ: 590, baseAlpha: 0.76 },
  { id: +2, cols: 32, rows: 20, rowStep: 5, bloomStart: 123.77, bloomEnd: 124.85, spanX: 960, spanZ: 590, baseAlpha: 0.76 },
  { id: -1, cols: 38, rows: 24, rowStep: 4, bloomStart: 121.93, bloomEnd: 123.00, spanX: 972, spanZ: 608, baseAlpha: 0.86 },
  { id: +1, cols: 38, rows: 24, rowStep: 4, bloomStart: 121.93, bloomEnd: 123.00, spanX: 972, spanZ: 608, baseAlpha: 0.86 },
  { id: 0,  cols: 60, rows: 36, rowStep: 4, bloomStart: 118.36, bloomEnd: 118.36, spanX: 985, spanZ: 622, baseAlpha: 1.00 },
]);

/**
 * Calm, constant-frequency drifting thought focus (ZERO `t * speedMul(t)` phase whipping!).
 * Starts as 1 smooth central region; after BAR 67–68, two slow secondary neural excitation
 * regions gently bleed onto upper/lower layers so activity jumps across layers organically.
 */
function computeThoughtCenters(t, localT, chaos) {
  const spreadMul = lerp(1.0, 2.15, easeInOutCubic(chaos));

  const centers = [
    {
      x: Math.sin(localT * 0.58 + 0.35) * 142,
      z: Math.cos(localT * 0.44 - 0.22) * 86,
      layerFloat: Math.sin(localT * 0.34) * 0.60 * chaos,
      sigma2: 26500 * spreadMul,
      weight: 1.0,
      phase: 0.0,
    },
  ];

  const wUpper = smoothstep(123.77, 126.20, t);
  if (wUpper > 0.01) {
    centers.push({
      x: Math.cos(localT * 0.36 + 1.25) * 235,
      z: Math.sin(localT * 0.30 + 0.70) * 142,
      layerFloat: lerp(0.9, 1.9, smoothstep(124.5, 128.4, t)) + Math.sin(localT * 0.38) * 0.42,
      sigma2: 33000 * lerp(0.95, 1.65, chaos),
      weight: wUpper * 0.88,
      phase: 1.7,
    });
  }

  const wLower = smoothstep(125.62, 128.00, t);
  if (wLower > 0.01) {
    centers.push({
      x: -Math.sin(localT * 0.33 + 2.15) * 242,
      z: Math.cos(localT * 0.28 - 0.95) * 146,
      layerFloat: -lerp(0.9, 1.9, smoothstep(126.0, 129.2, t)) + Math.cos(localT * 0.35) * 0.42,
      sigma2: 34000 * lerp(0.95, 1.70, chaos),
      weight: wLower * 0.85,
      phase: 3.3,
    });
  }

  return centers;
}

/**
 * Sample pure granular particle physics on a flat quiet base plane (ZERO water/ocean waves!).
 * - Quiescent base plane: `y = 0` + tiny asynchronous per-particle micro-hover (`±2–4px`).
 * - Active thought zone: classic original `gauss * 72` dome + crisp localized `purr` vibration
 *   that fades to flat stillness outside the zone.
 * - Escalating neural chaos: discrete particle-by-particle sparking/firing across layers (`k±1..k±3`)
 *   with strictly bounded asynchronous vertical hops (`<= ±22px`) -> alive crackling particle feel,
 *   ZERO fluid wave look and ZERO dizzying strobing!
 */
function sampleParticleState(gx, gz, r, c, layerId, centers, t, chaos, bassDrive, midDrive) {
  const layerCouplingDenom = lerp(0.55, 4.2, easeInOutCubic(chaos));
  let totalGauss = 0;
  let maxCore = 0;
  let localPurr = 0;

  for (let i = 0; i < centers.length; i++) {
    const h = centers[i];
    const dL = Math.abs(layerId - h.layerFloat);
    const coupling = Math.exp(-(dL * dL) / layerCouplingDenom) * h.weight;
    if (coupling <= 0.015) continue;

    const dx = gx - h.x;
    const dz = gz - h.z;
    const dist2 = dx * dx + dz * dz;
    const g = Math.exp(-dist2 / h.sigma2) * coupling;
    totalGauss += g;

    // Warm golden-yellow core stays strictly localized inside the pink thought zone
    const coreSigma2 = h.sigma2 * lerp(0.42, 0.28, chaos);
    const core = Math.exp(-dist2 / coreSigma2) * Math.pow(coupling, 1.25);
    if (core > maxCore) maxCore = core;

    // Classic original localized purring ripple (ONLY inside/around the thought zone — flat outside!)
    if (g > 0.018) {
      const dist = Math.sqrt(dist2);
      const purrAmp = (8.5 + bassDrive * 5.0) * coupling;
      localPurr +=
        Math.sin(dist * 0.048 - t * 11.2 + h.phase + dL * 0.75) *
        purrAmp *
        Math.exp(-dist2 / (h.sigma2 * 4.2));
    }
  }

  // Deterministic per-particle identity for asynchronous discrete jumping & neural firing
  const pSeedA = hash2D(c * 13 + layerId * 41, r * 17 - layerId * 29, 619);
  const pSeedB = hash2D(c * 29 - layerId * 19, r * 31 + layerId * 11, 887);

  // Discrete neural-firing chaos (`123.5s – 130.4s`):
  // Uses smooth patchy spatial probability + per-particle staggered firing pulse so outer &
  // cross-layer particles ignite as crisp discrete sparks/clusters (never smooth liquid smears!)
  let neuralFire = 0;
  if (chaos > 0.06) {
    const clusterField = valueNoise2D(gx * 0.0068 + layerId * 2.1, gz * 0.0068 - layerId * 1.7 + t * 0.16, 433);
    const normR = Math.hypot(gx / 560, gz / 360);
    const radialWeight = clamp(1.08 - normR * 0.68, 0, 1);
    const fireProb = radialWeight * (0.45 + 0.55 * clamp(clusterField * 0.5 + 0.5, 0, 1));

    // Asynchronous per-particle slow-medium firing cadence (`2.2–4.8 rad/s`, ZERO 30Hz strobe!)
    const fireWave = 0.5 + 0.5 * Math.sin(t * (2.2 + pSeedA * 2.6) + pSeedB * TAU);
    const thresh = lerp(0.92, 0.24, smoothstep(123.6, 129.8, t));
    const score = fireProb * (0.62 + 0.38 * fireWave) + (pSeedA - 0.5) * 0.26;
    if (score > thresh) {
      neuralFire = clamp((score - thresh) / 0.34, 0, 1) * smoothstep(123.5, 126.5, t);
    }
  }

  const excitation = clamp(totalGauss + neuralFire * (0.48 + 0.12 * midDrive), 0, 1.28);
  const peakCore = clamp(maxCore, 0, 1.15);

  // Granular per-particle vertical hop ("跳动感" — independent per dot, strictly capped so zero vertigo!):
  // - Quiet dots: subtle ±2.5px alive micro-hover
  // - Excited/firing dots: crisp ±8..19px asynchronous vertical bounce
  const hopFreq = 5.4 + pSeedB * 4.2;
  const rawSin = Math.sin(t * hopFreq + pSeedA * TAU);
  // Crisp asymmetric pop shape (snappier vertical pulse than sine wave -> authentic particle bounce!)
  const crispPop = Math.sign(rawSin) * Math.pow(Math.abs(rawSin), 1.45);
  const quietHop = crispPop * (2.2 + 2.8 * chaos) * (pSeedA > 0.42 ? 1 : 0.35);
  const excitedHop =
    excitation > 0.16
      ? crispPop * (6.5 + 11.5 * chaos + bassDrive * 4.5) * Math.min(1, excitation)
      : 0;

  // Notice: ZERO global `baseUndulation`! Plane stays flat outside active zone & discrete particle hops!
  const domeLift = Math.min(1.05, totalGauss) * (72 + bassDrive * 10) + neuralFire * 18;
  const gy = domeLift + localPurr + quietHop + excitedHop;

  return { gy, excitation, peakCore, neuralFire };
}

/**
 * Draw subtle unstable thin light horizontal scan lines across the screen (reference motif).
 */
function drawUnstableHorizontalLines(ctx, w, h, t, beat, chaos, convergeP, alpha) {
  if (alpha <= 0.01) return;

  const lineCount = Math.round(lerp(4, 9, chaos));
  const cy = h * 0.49;
  const midDrive = beat.mid ?? 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < lineCount; i++) {
    const rate = 2.0 + (i % 3) * 0.85;
    const phase = t * rate + i * 1.73;
    const bucket = Math.floor(phase);
    const frac = phase - bucket;
    const smoothEnv = Math.sin(frac * Math.PI);
    if (smoothEnv <= 0.02) continue;

    const vis = hash1D(bucket * 17 + i * 29, 941);
    if (vis < lerp(0.45, 0.22, chaos)) continue;

    const rawY = hash1D(bucket * 31 + i * 13, 947) * h;
    const y = lerp(rawY, cy + (rawY - cy) * 0.14, easeInOutCubic(convergeP));
    const sx = hash1D(bucket * 43 + i * 19, 953) * w * 0.36;
    const sw = w * lerp(0.28, 0.78, hash1D(bucket * 53 + i * 23, 967)) * (1 - convergeP * 0.45);
    const drift = Math.sin(t * 1.4 + i * 2.1) * (8 + chaos * 14);

    const colPick = i % 4;
    const col =
      colPick === 0
        ? PALETTE.silverWhite
        : colPick === 1
          ? NEON_CYAN
          : colPick === 2
            ? PALETTE.starBlue
            : GEMINI_MAGENTA;

    const lineAlpha = (0.06 + 0.08 * chaos + 0.04 * midDrive) * smoothEnv * alpha * (1 - convergeP * 0.78);
    if (lineAlpha <= 0.005) continue;

    const grad = ctx.createLinearGradient(sx + drift, y, sx + drift + sw, y);
    grad.addColorStop(0.0, rgba(col, 0));
    grad.addColorStop(0.20, rgba(col, lineAlpha));
    grad.addColorStop(0.80, rgba(col, lineAlpha * 0.85));
    grad.addColorStop(1.0, rgba(col, 0));

    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 3 === 0 ? 1.05 : 0.70;
    ctx.beginPath();
    ctx.moveTo(sx + drift, y);
    ctx.lineTo(sx + drift + sw, y);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draw delicate translucent vertical neural-coupling sparks jumping between adjacent layers (`k <-> k+1`).
 */
function drawCrossLayerNeuralLinks(ctx, activeLayers, centers, rotArgs, projArgs, chaos, alpha) {
  if (chaos <= 0.14 || activeLayers.length < 2 || alpha <= 0.01) return;

  const { rx, ry, rz } = rotArgs;
  const { cx, cy, focal, camZ } = projArgs;
  const linkAlpha = smoothstep(0.14, 0.50, chaos) * alpha;

  const yByLayer = new Map();
  for (const item of activeLayers) {
    yByLayer.set(item.spec.id, item.yOffset);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let hi = 0; hi < centers.length; hi++) {
    const h = centers[hi];
    if (h.weight < 0.15) continue;

    for (let li = -3; li < 3; li++) {
      if (!yByLayer.has(li) || !yByLayer.has(li + 1)) continue;
      const dMid = Math.abs(li + 0.5 - h.layerFloat);
      const strength = Math.exp(-(dMid * dMid) / lerp(0.85, 3.2, chaos)) * h.weight * linkAlpha;
      if (strength <= 0.06) continue;

      for (let f = 0; f < 2; f++) {
        const ox = (hash1D(hi * 37 + li * 13 + f * 7, 509) - 0.5) * 96;
        const oz = (hash1D(hi * 41 + li * 17 + f * 11, 521) - 0.5) * 74;
        const rA = rotate3D(h.x + ox, yByLayer.get(li) + 32, h.z + oz, rx, ry, rz);
        const rB = rotate3D(h.x + ox * 0.82, yByLayer.get(li + 1) + 32, h.z + oz * 0.82, rx, ry, rz);
        const pA = project3D(rA.x, rA.y, rA.z, cx, cy, focal, camZ);
        const pB = project3D(rB.x, rB.y, rB.z, cx, cy, focal, camZ);

        const col = f === 0 ? GEMINI_MAGENTA : GEMINI_GOLD;
        const grad = ctx.createLinearGradient(pA.x, pA.y, pB.x, pB.y);
        grad.addColorStop(0.0, rgba(col, 0.06 * strength));
        grad.addColorStop(0.5, rgba(col, 0.36 * strength));
        grad.addColorStop(1.0, rgba(col, 0.06 * strength));

        ctx.strokeStyle = grad;
        ctx.lineWidth = f === 0 ? 1.1 : 0.72;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/**
 * Trace the graceful, full-bodied Google Gemini four-pointed star (`✦`) — ZERO skinny needle tails!
 * Control points flare subtly (`flare = 0.085 * R`) off-axis so all 4 lobes sweep smoothly
 * and cleanly to confident, sculptural points rather than thin spiky antennae.
 */
function traceGracefulGeminiStar(ctx, cx, cy, R) {
  const pull = R * 0.50;
  const flare = R * 0.085;
  ctx.beginPath();
  ctx.moveTo(cx, cy - R);
  ctx.bezierCurveTo(cx + flare, cy - pull, cx + pull, cy - flare, cx + R, cy);
  ctx.bezierCurveTo(cx + pull, cy + flare, cx + flare, cy + pull, cx, cy + R);
  ctx.bezierCurveTo(cx - flare, cy + pull, cx - pull, cy + flare, cx - R, cy);
  ctx.bezierCurveTo(cx - pull, cy - flare, cx - flare, cy - pull, cx, cy - R);
  ctx.closePath();
}

/**
 * Phase 4 (`130.40s – 133.20s`, BAR 70 tail -> BAR 71):
 * Pure Optical Starlight Focus-In Reveal ("奇点聚光 → 强光对焦显影") — ZERO hard vector borders,
 * ZERO pasted inner cutout stars, ZERO rigid target circles!
 *
 * 1. `130.40–131.30s` (Singularity Condensation): Fine residual stardust condenses inward, igniting
 *    a pure, razor-bright optical starlight point with delicate cross-diffraction (matching Image 3).
 * 2. `131.30–132.25s` (Optical Overexposure -> Focus-In): Anamorphic light rays bloom gently along
 *    horizontal & vertical axes as a soft white-gold/magenta flash settles into focus, revealing the
 *    borderless, soft-feathered luminous Gemini star emerging organically out of pure light.
 * 3. `132.25–133.20s` (Luminous Hold & Breath): Softly breathes on the real `132.54s` audio surge
 *    with delicate stardust motes drifting gracefully outward along the 4 star axes.
 */
function drawOpticalGeminiStarReveal(ctx, w, h, t, beat) {
  if (t < 130.38 || t >= 133.22) return;

  const cx = w * 0.5;
  const cy = h * 0.49;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;

  const pointIgnite = smoothstep(130.42, 131.28, t);
  // Soft focus-in emergence (star appears as the blinding core flash settles, NOT a PowerPoint zoom!)
  const focusProgress = easeInOutCubic(smoothstep(131.22, 132.25, t));
  // Gentle optical flash peak right at `131.55s` as light transitions from point -> sculpted star
  const flashPeak =
    smoothstep(131.15, 131.58, t) * (1 - smoothstep(131.60, 132.35, t));
  const holdOut = 1 - smoothstep(132.94, 133.20, t);
  const master = pointIgnite * holdOut;
  if (master <= 0.005) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Condensing -> gently radiating stardust motes (unifies star with the 7-layer particle world!)
  const moteCount = 68;
  for (let i = 0; i < moteCount; i++) {
    const s1 = hash1D(i * 19 + 3, 1301);
    const s2 = hash1D(i * 29 + 7, 1307);
    // Bias half the motes gently near the 4 cardinal star axes for natural optical cohesion
    const axisBias = i % 2 === 0 ? Math.floor(s1 * 4) * (Math.PI * 0.5) + (s2 - 0.5) * 0.55 : s1 * TAU;
    const ang = axisBias + (t - 130.4) * (0.06 + (i % 4) * 0.02) * (i % 3 === 0 ? 1 : -1);
    const baseR = 65 + s2 * 260;

    const radialMul =
      t < 131.35
        ? lerp(1.32, 0.24, easeInOutCubic(smoothstep(130.45, 131.35, t)))
        : lerp(0.42, 1.18, easeOutCubic(smoothstep(131.35, 133.10, t)));
    const r = baseR * radialMul;
    const ex = cx + Math.cos(ang) * r;
    const ey = cy + Math.sin(ang) * r * (t < 131.35 ? 0.72 : 0.92);

    const col =
      i % 4 === 0
        ? PALETTE.eyeGold
        : i % 4 === 1
          ? PALETTE.eyeMagenta
          : i % 4 === 2
            ? PALETTE.phosphorCyan
            : PALETTE.silverWhite;
    const twinkle = 0.55 + 0.45 * Math.sin(t * 4.2 + i * 2.1);
    const mAlpha = (0.34 + 0.34 * twinkle) * master;
    stampGlow(ctx, ex, ey, 1.35 + (i % 3) * 0.7, col, mAlpha, false);
  }

  // 2. Cinema-lens atmospheric halation bloom (soft wide color cloud behind the star)
  const bloomScale = lerp(0.55, 1.15, focusProgress) * (1 + bassDrive * 0.12 + flashPeak * 0.35);
  stampGlow(ctx, cx - 28 * focusProgress, cy - 24 * focusProgress, 240 * bloomScale, PALETTE.starBlue, 0.20 * focusProgress * master, true);
  stampGlow(ctx, cx - 36 * focusProgress, cy - 18 * focusProgress, 175 * bloomScale, PALETTE.phosphorCyan, 0.14 * focusProgress * master, true);
  stampGlow(ctx, cx + 32 * focusProgress, cy + 24 * focusProgress, 225 * bloomScale, PALETTE.eyeMagenta, (0.20 + 0.10 * focusProgress) * master, true);
  stampGlow(ctx, cx + 12 * focusProgress, cy + 8 * focusProgress, 155 * bloomScale, PALETTE.eyeGold, (0.16 + 0.14 * flashPeak) * master, true);

  // 3. Pure optical starlight pinpoint & delicate anamorphic flares during ignition (`130.4–131.85s`)
  const pointPresence = pointIgnite * (1 - smoothstep(131.55, 132.25, t) * 0.85);
  if (pointPresence > 0.02) {
    const sparkR = lerp(34, 118, smoothstep(130.45, 131.60, t)) + bassDrive * 16;
    drawStarSpark(ctx, cx, cy, sparkR, GEMINI_MAGENTA, 0.72 * pointPresence * holdOut, 0);
    drawStarSpark(ctx, cx, cy, sparkR * 0.62, PALETTE.silverWhite, 0.88 * pointPresence * holdOut, 0);
  }

  // 4. Borderless, Soft-Feathered Optical Gemini Star (`✦`) emerging out of the focus-in light
  if (focusProgress > 0.01) {
    // Radius opens gently from a soft luminous core (~88px -> 146px) as optical clarity sharpens
    const R = lerp(92, 146, easeOutCubic(focusProgress)) * (1 + bassDrive * 0.04);
    const starVis = smoothstep(0.0, 0.75, focusProgress) * holdOut;

    // 4a. 6 feathered soft outer glow passes (NO hard vector stroke! Genuine optical edge bloom!)
    const featherSteps = [
      { mul: 1.34, a: 0.035 },
      { mul: 1.24, a: 0.055 },
      { mul: 1.16, a: 0.085 },
      { mul: 1.10, a: 0.125 },
      { mul: 1.05, a: 0.175 },
      { mul: 1.015, a: 0.24 },
    ];
    for (let k = 0; k < featherSteps.length; k++) {
      const f = featherSteps[k];
      const Rf = R * f.mul;
      traceGracefulGeminiStar(ctx, cx, cy, Rf);
      const haloGrad = ctx.createLinearGradient(cx - Rf * 0.72, cy - Rf * 0.72, cx + Rf * 0.72, cy + Rf * 0.72);
      haloGrad.addColorStop(0.0, rgba(NEON_CYAN, f.a * starVis));
      haloGrad.addColorStop(0.36, rgba(GEMINI_BLUE, f.a * starVis));
      haloGrad.addColorStop(0.68, rgba(GEMINI_VIOLET, f.a * starVis));
      haloGrad.addColorStop(1.0, rgba(GEMINI_MAGENTA, f.a * starVis));
      ctx.fillStyle = haloGrad;
      ctx.fill();
    }

    // 4b. Seamless translucent optical star body (single continuous multi-stop gradient — ZERO border!)
    ctx.globalCompositeOperation = 'source-over';
    traceGracefulGeminiStar(ctx, cx, cy, R);
    const bodyGrad = ctx.createLinearGradient(cx - R * 0.72, cy - R * 0.72, cx + R * 0.72, cy + R * 0.72);
    bodyGrad.addColorStop(0.0, rgba('#7CEBFF', 0.92 * starVis));
    bodyGrad.addColorStop(0.28, rgba(GEMINI_BLUE, 0.94 * starVis));
    bodyGrad.addColorStop(0.58, rgba(GEMINI_VIOLET, 0.94 * starVis));
    bodyGrad.addColorStop(0.84, rgba(GEMINI_MAGENTA, 0.95 * starVis));
    bodyGrad.addColorStop(1.0, rgba('#FF9AC8', 0.95 * starVis));
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // 4c. Ultra-smooth radial incandescent heart fading seamlessly across the whole star (ZERO white disk clip!)
    ctx.globalCompositeOperation = 'lighter';
    traceGracefulGeminiStar(ctx, cx, cy, R);
    const heartGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.86);
    heartGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(0.68 * starVis).toFixed(3)})`);
    heartGrad.addColorStop(0.24, `rgba(248, 240, 255, ${(0.36 * starVis).toFixed(3)})`);
    heartGrad.addColorStop(0.54, `rgba(232, 212, 255, ${(0.14 * starVis).toFixed(3)})`);
    heartGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = heartGrad;
    ctx.fill();

    // 4d. Whisper-soft optical cross-glint (very delicate, never hard grey needles!)
    const drawSoftRay = (len, thick, a, rot) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      const rg = ctx.createLinearGradient(-len, 0, len, 0);
      rg.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
      rg.addColorStop(0.36, rgba('#D8E6FF', a * 0.22));
      rg.addColorStop(0.50, rgba('#FFFFFF', a));
      rg.addColorStop(0.64, rgba('#FFD6EC', a * 0.22));
      rg.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -thick, len, 0);
      ctx.quadraticCurveTo(0, thick, -len, 0);
      ctx.fill();
      ctx.restore();
    };
    const rayAlpha = (0.34 + 0.36 * flashPeak + 0.10 * bassDrive) * starVis;
    drawSoftRay(R * 1.95, 2.2 + flashPeak * 3.5, rayAlpha, 0);
    drawSoftRay(R * 1.95, 2.2 + flashPeak * 3.5, rayAlpha, Math.PI * 0.5);
  }

  // 5. Soft optical overexposure focus-flash veil peaking at `131.58s` then settling cleanly into star
  if (flashPeak > 0.01) {
    stampGlow(ctx, cx, cy, 195 + flashPeak * 95, PALETTE.silverWhite, 0.52 * flashPeak * holdOut, true);
    stampGlow(ctx, cx, cy, 92 + flashPeak * 45, PALETTE.silverWhite, 0.68 * flashPeak * holdOut, false);
  }

  ctx.restore();
}

/**
 * Main V5.0 Scene 6A renderer (`118.36s – 133.20s`).
 */
export function renderVectorLatentSpaceScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < 118.36 || t >= 133.25) return;

  const localT = t - 118.36;
  const cx = w * 0.5;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;
  const midDrive = beat.mid ?? 0.5;

  const sceneFadeIn = smoothstep(118.36, 118.92, t);
  const latticeFadeOut = 1 - smoothstep(130.40, 131.30, t);
  const latticeAlpha = sceneFadeIn * latticeFadeOut;

  // Real-bar dimensional expansion (`BAR 66: 121.93`, `BAR 67: 123.77`, `BAR 68: 125.62`)
  const stackExpand =
    (smoothstep(121.93, 123.00, t) +
      smoothstep(123.77, 124.85, t) +
      smoothstep(125.62, 126.70, t)) /
    3;
  const chaos = smoothstep(121.50, 130.10, t);
  const phase4Converge = smoothstep(130.40, 131.30, t);

  // Rock-steady, comfortable 3D camera framing (gentle slow drift, ZERO dizzying sway)
  const cy = lerp(h * 0.52, h * 0.495, stackExpand);
  const focal = 980;
  const camZ = lerp(820, 1255, stackExpand);
  const rx = lerp(0.56, 0.28, stackExpand) + Math.cos(localT * 0.20) * 0.018 * stackExpand;
  const ry = lerp(0.04, 0.20, stackExpand) + Math.sin(localT * 0.22) * lerp(0.10, 0.13, stackExpand);
  const rz = 0;
  const layerSpacing = 92;

  // 1. Faint unstable orbital gyro rings (preserving reference frame silhouette!)
  const ringAlpha =
    lerp(0.14, 0.20, chaos) *
    sceneFadeIn *
    (1 - smoothstep(130.50, 131.40, t));
  if (ringAlpha > 0.005) {
    const ringRadius = lerp(410, 468, stackExpand) * lerp(1.0, 0.40, phase4Converge);
    drawImuGyroRings(
      ctx,
      cx,
      cy - 18,
      t,
      ringRadius,
      ringAlpha,
      0.55 + chaos * 0.55
    );
  }

  // 2. Calm, eerie unstable thin light horizontal scan lines
  const linesAlpha = sceneFadeIn * (1 - smoothstep(130.70, 131.35, t));
  if (linesAlpha > 0.005) {
    drawUnstableHorizontalLines(ctx, w, h, t, beat, chaos, phase4Converge, linesAlpha);
  }

  // 3. Multi-Layer Granular Particle Vector Space (`1 -> 3 -> 5 -> 7` Parallel Particle Planes)
  if (latticeAlpha > 0.005) {
    const centers = computeThoughtCenters(t, localT, chaos);

    const activeLayers = [];
    for (let i = 0; i < LAYER_SPECS.length; i++) {
      const spec = LAYER_SPECS[i];
      const presence =
        spec.id === 0
          ? 1.0
          : easeOutCubic(smoothstep(spec.bloomStart, spec.bloomEnd, t));
      if (presence <= 0.005) continue;

      const yOffset = spec.id * layerSpacing * presence * lerp(1.0, 0.65, phase4Converge);
      activeLayers.push({ spec, presence, yOffset });
    }

    // 3a. Delicate cross-layer neural coupling filaments
    drawCrossLayerNeuralLinks(
      ctx,
      activeLayers,
      centers,
      { rx, ry, rz },
      { cx, cy, focal, camZ },
      chaos,
      latticeAlpha
    );

    // 3b. Render each active parallel particle lattice (ZERO global water waves, ZERO CAD boxes!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let li = 0; li < activeLayers.length; li++) {
      const { spec, presence, yOffset } = activeLayers[li];
      const layerId = spec.id;
      const layerAlpha = latticeAlpha * presence * spec.baseAlpha;
      if (layerAlpha <= 0.005) continue;

      const { cols, rows, rowStep, spanX, spanZ } = spec;
      const birthPulse = layerId !== 0 ? Math.sin(presence * Math.PI) * 0.20 : 0;

      // Sparse faint row guide lines (`stepLine = 4/5`, faithful to original micro-kinked skeleton!)
      ctx.lineWidth = layerId === 0 ? 0.68 : 0.56;
      for (let r = 0; r < rows; r += rowStep) {
        const gz = (r / (rows - 1) - 0.5) * spanZ;
        ctx.strokeStyle = rgba(PALETTE.starBlue, (layerId === 0 ? 0.15 : 0.11 + birthPulse * 0.10) * layerAlpha);
        ctx.beginPath();
        for (let c = 0; c < cols; c += 2) {
          const gx = (c / (cols - 1) - 0.5) * spanX;
          const { gy } = sampleParticleState(gx, gz, r, c, layerId, centers, t, chaos, bassDrive, midDrive);
          const rot = rotate3D(gx, yOffset + gy, gz, rx, ry, rz);
          const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
          if (c === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // Independent luminous micro-particles + crisp electrostatic whiskers (`微刺`)
      for (let r = 0; r < rows; r++) {
        const gz = (r / (rows - 1) - 0.5) * spanZ;
        for (let c = 0; c < cols; c++) {
          const gx = (c / (cols - 1) - 0.5) * spanX;
          const { gy, excitation, peakCore, neuralFire } = sampleParticleState(
            gx,
            gz,
            r,
            c,
            layerId,
            centers,
            t,
            chaos,
            bassDrive,
            midDrive
          );

          const rot = rotate3D(gx, yOffset + gy, gz, rx, ry, rz);
          const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
          if (p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) continue;

          // Color hierarchy faithful to original reference:
          //   - Quiet particle -> cool deep starBlue / sparse phosphorCyan
          //   - Active thought / fired neuron -> vibrant MAGENTA-PINK (#FF3E9D)
          //   - Inner hot core -> warm GOLDEN-YELLOW (#FFC94A)
          let col = PALETTE.starBlue;
          let dotAlpha = 0.42 + birthPulse * 0.22;
          let rad = 1.95 * p.scale;

          if (peakCore > 0.52) {
            col = GEMINI_GOLD;
            dotAlpha = 0.72 + clamp((peakCore - 0.52) / 0.48, 0, 1) * 0.25;
            rad = (2.6 + Math.min(1.0, peakCore) * 1.45) * p.scale;
          } else if (excitation > 0.20) {
            col = GEMINI_MAGENTA;
            dotAlpha = 0.52 + clamp((excitation - 0.20) / 0.55, 0, 1) * 0.40;
            rad = (2.25 + Math.min(1.05, excitation) * 1.35 + neuralFire * 0.35) * p.scale;
          } else if ((r + c + Math.abs(layerId)) % 7 === 0) {
            col = PALETTE.phosphorCyan;
            dotAlpha = 0.46 + birthPulse * 0.16;
          }

          stampGlow(ctx, p.x, p.y, rad, col, dotAlpha * layerAlpha, false);

          // Upright electrostatic micro-whiskers (`微刺`) on active particles
          const whiskerMod = layerId === 0 ? 8 : 10;
          if ((c + r * 3 + Math.abs(layerId)) % whiskerMod === 0 && excitation > 0.20) {
            const whiskerLen = (Math.min(1.05, excitation) * 23 + neuralFire * 8 + bassDrive * 5) * p.scale;
            const sway = Math.sin(t * 7.5 + c * 1.3 + r * 0.7 + layerId) * 2.0;
            const wCol = peakCore > 0.52 ? PALETTE.warmDawnGold : GEMINI_MAGENTA;
            ctx.strokeStyle = rgba(wCol, (0.40 + 0.22 * Math.min(1, excitation)) * layerAlpha);
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + sway, p.y - whiskerLen);
            ctx.stroke();
          }
        }
      }
    }

    ctx.restore();
  }

  // 4. Phase 4 (`130.40s – 133.20s`): Pure Optical Starlight Focus-In -> Borderless Gemini Star (`✦`)
  drawOpticalGeminiStarReveal(ctx, w, h, t, beat);
}
