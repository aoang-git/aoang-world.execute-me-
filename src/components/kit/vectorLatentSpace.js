/**
 * V5.0 Scene 6A (`01:58.36 – 02:13.20`, Act VI: `118.36s – 133.20s`):
 * "If I can erase all the pointless FRAGMENTS / Then maybe you won't leave me so DISHEARTENED /
 *  Challenging your God / You have made some ILLEGAL ARGUMENTS"
 *
 * Multi-Dimensional Vector Latent Space (1 -> 3 -> 5 -> 7 Stacked Dot-Matrix Planes)
 * -> Escalating Pink/Gold Thought Chaos & Cross-Layer Coupling
 * -> Blazing Central Singularity -> Monumental Gemini Four-Pointed Star (`✦`)
 *
 * Choreography:
 * - Phase 1 (`118.36s – 120.60s`): Single-layer calm undulating dot-matrix plane faithfully preserving
 *   the iconic perspective wave rows, magenta-pink thought region with warm golden-yellow hot core,
 *   electrostatic micro-whiskers, unstable faint orbital gyro rings, and delicate thin horizontal scan lines.
 * - Phase 2 (`120.60s – 127.60s`): Beat-locked symmetric dimensional expansion (`1 -> 3 -> 5 -> 7`
 *   parallel 3D dot-matrix hyperplanes blooming outward along Y with gentle 3D camera parallax).
 * - Phase 3 (`121.00s – 130.50s`): Progressive chaos (`0 -> 1`), expanding multi-cluster pink/gold
 *   activation zones, vertical turbulence, electrostatic whiskers, and cross-layer excitation filaments
 *   until ~65%–75% of the 7-layer lattice blazes in resonant magenta-pink & golden-yellow.
 * - Phase 4 (`130.50s – 133.20s`): Outer 7-layer lattice gracefully fades down (`130.50–131.55s`) to
 *   reveal a blazing white-hot/magenta/gold central singularity that expands and crystallizes
 *   (`131.55–133.20s`) into a monumental, razor-sharp Gemini four-pointed star logo (`✦`) with
 *   multi-stop iridescent optical fill, cross-diffraction needles, beat shock rings, and drifting embers.
 *
 * 100% pure deterministic function of `state.t` / `state.frame` (zero `Math.random()`).
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  hash1D,
  lerp,
  project3D,
  rotate3D,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawImuGyroRings } from '../motifs/particleFluid.js';

const NEON_CYAN = '#4CEEFF';
const GEMINI_BLUE = '#6E8BFF';
const GEMINI_MAGENTA = '#FF3E9D';
const GEMINI_GOLD = '#FFC94A';

/**
 * Layer definitions ordered back/outer -> center so additive glow stacks cleanly.
 * Total points at 7 layers: 416*2 + 540*2 + 792*2 + 1232 = 4,728 (fast <20ms/frame).
 */
const LAYER_SPECS = Object.freeze([
  { id: -3, cols: 26, rows: 16, rowStep: 5, bloomStart: 125.40, bloomEnd: 126.15, spanX: 920, spanZ: 560, baseAlpha: 0.72 },
  { id: +3, cols: 26, rows: 16, rowStep: 5, bloomStart: 125.40, bloomEnd: 126.15, spanX: 920, spanZ: 560, baseAlpha: 0.72 },
  { id: -2, cols: 30, rows: 18, rowStep: 4, bloomStart: 123.00, bloomEnd: 123.75, spanX: 945, spanZ: 585, baseAlpha: 0.80 },
  { id: +2, cols: 30, rows: 18, rowStep: 4, bloomStart: 123.00, bloomEnd: 123.75, spanX: 945, spanZ: 585, baseAlpha: 0.80 },
  { id: -1, cols: 36, rows: 22, rowStep: 4, bloomStart: 120.60, bloomEnd: 121.35, spanX: 965, spanZ: 605, baseAlpha: 0.88 },
  { id: +1, cols: 36, rows: 22, rowStep: 4, bloomStart: 120.60, bloomEnd: 121.35, spanX: 965, spanZ: 605, baseAlpha: 0.88 },
  { id: 0,  cols: 44, rows: 28, rowStep: 3, bloomStart: 118.36, bloomEnd: 118.36, spanX: 980, spanZ: 620, baseAlpha: 1.00 },
]);

/**
 * Deterministic wandering thought hotspots across the 7-layer vector space.
 * Starts with 1 calm core on Layer 0 (`118.36s`), then multiplies and expands across layers.
 */
function computeThoughtHotspots(t, localT, chaos, saturation) {
  const speedMul = lerp(1.0, 2.35, chaos);
  const sigmaScale = lerp(1.0, 2.05, saturation);

  const raw = [
    // H0: Primary calm central thought core (active from 118.36s, matches reference frame)
    {
      x: Math.sin(localT * 0.76 * speedMul + 0.35) * lerp(142, 265, chaos),
      z: Math.cos(localT * 0.58 * speedMul - 0.25) * lerp(84, 175, chaos),
      layerFloat: Math.sin(localT * 0.48) * 0.45 * chaos,
      sigma2: 26000 * sigmaScale,
      weight: 1.0,
      phase: 0.0,
    },
    // H1: Upper-inner thought cluster (+1 / -1)
    {
      x: Math.cos(localT * 0.92 * speedMul + 1.4) * 310,
      z: Math.sin(localT * 0.74 * speedMul + 0.8) * 185,
      layerFloat: 1.0 + Math.sin(localT * 0.82 + 0.6) * 0.85,
      sigma2: 31000 * sigmaScale,
      weight: smoothstep(120.85, 122.40, t),
      phase: 1.3,
    },
    // H2: Lower-inner thought cluster (-1)
    {
      x: -Math.sin(localT * 0.86 * speedMul + 2.5) * 320,
      z: Math.cos(localT * 0.68 * speedMul + 1.9) * 195,
      layerFloat: -1.0 + Math.cos(localT * 0.76 - 0.5) * 0.85,
      sigma2: 32000 * sigmaScale,
      weight: smoothstep(121.60, 123.30, t),
      phase: 2.7,
    },
    // H3: Mid-outer cluster (+2)
    {
      x: Math.sin(localT * 1.08 * speedMul - 1.1) * 345,
      z: -Math.sin(localT * 0.84 * speedMul + 0.4) * 205,
      layerFloat: 2.0 + Math.sin(localT * 0.94 + 2.1) * 0.95,
      sigma2: 36000 * sigmaScale,
      weight: smoothstep(123.25, 125.10, t),
      phase: 4.1,
    },
    // H4: Mid-outer cluster (-2)
    {
      x: -Math.cos(localT * 1.02 * speedMul + 0.9) * 355,
      z: Math.cos(localT * 0.90 * speedMul - 1.6) * 205,
      layerFloat: -2.0 + Math.cos(localT * 0.88 + 1.2) * 0.95,
      sigma2: 36000 * sigmaScale,
      weight: smoothstep(124.20, 126.10, t),
      phase: 5.2,
    },
    // H5: Hyper-resonant outer sweep across layers (-3 .. +3)
    {
      x: Math.sin(localT * 1.24 * speedMul + 3.1) * 380,
      z: Math.sin(localT * 0.96 * speedMul - 2.3) * 220,
      layerFloat: Math.sin(localT * 1.15) * 2.85,
      sigma2: 44000 * sigmaScale,
      weight: smoothstep(125.60, 128.00, t),
      phase: 0.8,
    },
    // H6: Secondary late saturation surge filling opposite quadrant
    {
      x: -Math.sin(localT * 1.16 * speedMul - 0.7) * 365,
      z: -Math.cos(localT * 0.92 * speedMul + 1.4) * 215,
      layerFloat: Math.cos(localT * 1.05 + 1.7) * 2.6,
      sigma2: 48000 * sigmaScale,
      weight: smoothstep(127.00, 129.20, t),
      phase: 3.4,
    },
  ];

  return raw.filter((h) => h.weight > 0.01);
}

/**
 * Evaluate combined thought excitation & vertical wave displacement at a 3D lattice point.
 */
function sampleLayerExcitation(gx, gz, layerId, hotspots, t, chaos, saturation, beat) {
  const layerCouplingDenom = lerp(0.58, 3.6, chaos);
  let totalPink = 0;
  let maxCore = 0;
  let totalRipple = 0;

  for (let i = 0; i < hotspots.length; i++) {
    const h = hotspots[i];
    const dL = Math.abs(layerId - h.layerFloat);
    const coupling = Math.exp(-(dL * dL) / layerCouplingDenom) * h.weight;
    if (coupling <= 0.015) continue;

    // Slight phase lag across coupled adjacent planes
    const lagShiftX = dL > 0.1 ? Math.sin(t * 2.4 + h.phase - dL * 0.55) * 18 * dL : 0;
    const dx = gx - (h.x + lagShiftX);
    const dz = gz - (h.z + (dL > 0.1 ? Math.cos(t * 2.0 + h.phase) * 12 * dL : 0));
    const dist2 = dx * dx + dz * dz;

    const g = Math.exp(-dist2 / h.sigma2) * coupling;
    totalPink += g;

    // Localized hot golden-yellow core stays tight inside each pink thought zone (never floods whole grid)
    const coreSigma2 = h.sigma2 * lerp(0.38, 0.26, saturation);
    const core = Math.exp(-dist2 / coreSigma2) * Math.pow(coupling, 1.35);
    if (core > maxCore) maxCore = core;

    if (g > 0.025) {
      const dist = Math.sqrt(dist2);
      const waveFreq = lerp(0.046, 0.058, chaos);
      const waveSpeed = lerp(13.5, 19.0, chaos);
      const ripple =
        Math.sin(dist * waveFreq - t * waveSpeed + h.phase + dL * 0.7) *
        lerp(10.5, 16.5, chaos) *
        Math.exp(-dist2 / (h.sigma2 * 4.8)) *
        coupling;
      totalRipple += ripple;
    }
  }

  // Late resonant surge (`126.5–130.5s`) sweeps >65%–75% of the 7-layer lattice into vibrant MAGENTA-PINK
  const lateSurge = smoothstep(126.40, 129.85, t);
  if (lateSurge > 0.005) {
    const normR = Math.hypot(gx / 560, gz / 360);
    const radialMask = clamp(1.16 - normR * 0.65, 0, 1);
    const waveMod = 0.5 + 0.5 * Math.sin(gx * 0.010 + gz * 0.013 - t * 4.4 + layerId * 0.95);
    totalPink += lateSurge * radialMask * (0.42 + 0.34 * waveMod + 0.09 * beat.pulse);
  }

  const excitation = clamp(totalPink, 0, 1.35);
  return { excitation, peakCore: clamp(maxCore, 0, 1.15), ripple: totalRipple };
}

/**
 * Draw delicate unstable faint horizontal light glitch / scan lines across the frame.
 * Stays atmospheric (`<= 24%` alpha) and converges cleanly into center during Phase 4 (`130.50–131.55s`).
 */
function drawUnstableHorizontalLines(ctx, w, h, frame, t, beat, chaos, convergeP, alpha) {
  if (alpha <= 0.01) return;

  const lineCount = Math.round(lerp(4, 13, chaos));
  const cy = h * 0.49;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < lineCount; i++) {
    // Deterministic unstable flicker bucket (shifts smoothly at ~12–24 Hz)
    const bucket = Math.floor(t * (10 + (i % 3) * 6) + i * 7);
    const vis = hash1D(bucket * 17 + i * 29, 941);
    if (vis < lerp(0.42, 0.14, chaos)) continue;

    const rawY = hash1D(bucket * 31 + i * 13, 947) * h;
    // During Phase 4 dissolve, pull lines gently toward screen vertical center before fading out
    const y = lerp(rawY, cy + (rawY - cy) * 0.12, easeInOutCubic(convergeP));
    const sx = hash1D(bucket * 43 + i * 19, 953) * w * 0.38;
    const sw = w * lerp(0.28, 0.82, hash1D(bucket * 53 + i * 23, 967)) * (1 - convergeP * 0.45);
    const drift = (hash1D(frame * 7 + i * 11, 971) - 0.5) * (6 + chaos * 24);

    const colPick = i % 4;
    const col =
      colPick === 0
        ? PALETTE.silverWhite
        : colPick === 1
          ? NEON_CYAN
          : colPick === 2
            ? PALETTE.starBlue
            : GEMINI_MAGENTA;

    const lineAlpha = (0.065 + 0.11 * chaos + 0.05 * beat.pulse) * alpha * (1 - convergeP * 0.72);
    if (lineAlpha <= 0.005) continue;

    const grad = ctx.createLinearGradient(sx + drift, y, sx + drift + sw, y);
    grad.addColorStop(0.0, rgba(col, 0));
    grad.addColorStop(0.18, rgba(col, lineAlpha));
    grad.addColorStop(0.82, rgba(col, lineAlpha * 0.85));
    grad.addColorStop(1.0, rgba(col, 0));

    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 3 === 0 ? 1.15 : 0.72;
    ctx.beginPath();
    ctx.moveTo(sx + drift, y);
    ctx.lineTo(sx + drift + sw, y);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draw translucent magenta-pink & gold synaptic coupling filaments connecting excited
 * thought hotspots between adjacent active 3D lattice layers (`k` <-> `k+1`).
 */
function drawCrossLayerCouplingFilaments(ctx, activeLayers, hotspots, layerSpacing, rotArgs, projArgs, chaos, alpha) {
  if (chaos <= 0.10 || activeLayers.length < 2 || alpha <= 0.01) return;

  const { rx, ry, rz } = rotArgs;
  const { cx, cy, focal, camZ } = projArgs;
  const filamentAlpha = smoothstep(0.10, 0.45, chaos) * alpha;

  // Map active layer IDs -> their current Y offset
  const yByLayer = new Map();
  for (const item of activeLayers) {
    yByLayer.set(item.spec.id, item.yOffset);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let hi = 0; hi < hotspots.length; hi++) {
    const h = hotspots[hi];
    if (h.weight < 0.2) continue;

    for (let li = -3; li < 3; li++) {
      if (!yByLayer.has(li) || !yByLayer.has(li + 1)) continue;
      const dMid = Math.abs(li + 0.5 - h.layerFloat);
      const strength = Math.exp(-(dMid * dMid) / lerp(0.75, 2.8, chaos)) * h.weight * filamentAlpha;
      if (strength <= 0.06) continue;

      // 2 slender offset filaments per coupled hotspot-pair
      for (let f = 0; f < 2; f++) {
        const ox = (hash1D(hi * 37 + li * 13 + f * 7, 509) - 0.5) * 95;
        const oz = (hash1D(hi * 41 + li * 17 + f * 11, 521) - 0.5) * 75;
        const xA = h.x + ox;
        const zA = h.z + oz;
        const yA = yByLayer.get(li) + 26;
        const xB = h.x + ox * 0.75;
        const zB = h.z + oz * 0.75;
        const yB = yByLayer.get(li + 1) + 26;

        const rA = rotate3D(xA, yA, zA, rx, ry, rz);
        const rB = rotate3D(xB, yB, zB, rx, ry, rz);
        const pA = project3D(rA.x, rA.y, rA.z, cx, cy, focal, camZ);
        const pB = project3D(rB.x, rB.y, rB.z, cx, cy, focal, camZ);

        const col = f === 0 ? GEMINI_MAGENTA : GEMINI_GOLD;
        const grad = ctx.createLinearGradient(pA.x, pA.y, pB.x, pB.y);
        grad.addColorStop(0.0, rgba(col, 0.12 * strength));
        grad.addColorStop(0.5, rgba(col, 0.52 * strength));
        grad.addColorStop(1.0, rgba(col, 0.12 * strength));

        ctx.strokeStyle = grad;
        ctx.lineWidth = f === 0 ? 1.35 : 0.85;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();

        if (f === 0 && strength > 0.22) {
          const mx = (pA.x + pB.x) * 0.5;
          const my = (pA.y + pB.y) * 0.5;
          stampGlow(ctx, mx, my, 3.6 * pA.scale, GEMINI_MAGENTA, 0.52 * strength, false);
        }
      }
    }
  }

  ctx.restore();
}

/**
 * Trace the authentic Google Gemini 4-pointed concave astroid star path (`✦`).
 * Control factor `c = 0.42` yields crisp vertical/horizontal point tangents and an
 * exact sleek concave waist (`0.2825 * R`) matching the iconic Gemini emblem.
 */
function traceGeminiStarPath(ctx, cx, cy, R, c = 0.42) {
  const k = R * c;
  ctx.beginPath();
  ctx.moveTo(cx, cy - R);
  ctx.bezierCurveTo(cx, cy - k, cx + k, cy, cx + R, cy);
  ctx.bezierCurveTo(cx + k, cy, cx, cy + k, cx, cy + R);
  ctx.bezierCurveTo(cx, cy + k, cx - k, cy, cx - R, cy);
  ctx.bezierCurveTo(cx - k, cy, cx, cy - k, cx, cy - R);
  ctx.closePath();
}

/**
 * Phase 4 (`130.50s – 133.20s`):
 * Blazing central core singularity (`130.50–131.55s`) smoothly expanding & crystallizing
 * into the monumental, razor-sharp Gemini four-pointed star logo (`131.55–133.20s`).
 */
function drawSingularityAndGeminiLogo(ctx, w, h, t, beat) {
  if (t < 130.48 || t >= 133.22) return;

  const cx = w * 0.5;
  const cy = h * 0.49;

  const coreReveal = smoothstep(130.52, 131.52, t);
  const starGrow = easeOutExpo(smoothstep(131.55, 132.38, t));
  const starHoldOut = 1 - smoothstep(132.94, 133.20, t);
  const master = coreReveal * starHoldOut;
  if (master <= 0.005) return;

  // 1. Soft converging embers from the dissolved 7-layer lattice -> residual drifting sparks
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const emberCount = 44;
  for (let i = 0; i < emberCount; i++) {
    const baseAng = hash1D(i * 19, 1301) * TAU + (t - 130.5) * (0.14 + (i % 5) * 0.04) * (i % 2 === 0 ? 1 : -1);
    const rSeed = 115 + hash1D(i * 23, 1307) * 320;
    // Before 131.55s embers pull inward toward the singularity; after 131.55s they drift gracefully outward
    const pullFactor =
      t < 131.55
        ? lerp(1.35, 0.35, easeInOutCubic(smoothstep(130.55, 131.55, t)))
        : lerp(0.55, 1.25, easeOutCubic(smoothstep(131.55, 133.10, t)));
    const r = rSeed * pullFactor;
    const ex = cx + Math.cos(baseAng) * r;
    const ey = cy + Math.sin(baseAng) * r * 0.72;
    const col =
      i % 4 === 0
        ? PALETTE.eyeGold
        : i % 4 === 1
          ? PALETTE.eyeMagenta
          : i % 4 === 2
            ? PALETTE.phosphorCyan
            : PALETTE.silverWhite;
    const twinkle = 0.55 + 0.45 * Math.sin(t * 7.5 + i * 1.9);
    stampGlow(ctx, ex, ey, 1.7 + (i % 3) * 0.9, col, 0.55 * twinkle * master, false);
  }

  // 2. Blazing central singularity optical halo (sculpted iridescent bloom — never washing out star arms!)
  const haloBoost = lerp(1.0, 1.48, starGrow) * (1 + beat.pulse * 0.12);
  stampGlow(ctx, cx, cy, 260 * haloBoost, PALETTE.starBlue, 0.18 * starGrow * master, true);
  stampGlow(ctx, cx - 34 * starGrow, cy - 28 * starGrow, 185 * haloBoost, PALETTE.phosphorCyan, 0.18 * starGrow * master, true);
  stampGlow(ctx, cx + 32 * starGrow, cy + 22 * starGrow, 195 * haloBoost, PALETTE.eyeMagenta, 0.26 * master, true);
  stampGlow(ctx, cx + 18 * starGrow, cy - 16 * starGrow, 130 * haloBoost, PALETTE.eyeGold, 0.22 * master, true);
  // Pre-crystallization white singularity shrinks smoothly as the sculpted Gemini star takes over
  const singularityCoreR = lerp(42, 20, starGrow);
  const singularityCoreA = lerp(0.92, 0.42, starGrow);
  stampGlow(ctx, cx, cy, singularityCoreR, PALETTE.silverWhite, singularityCoreA * master, false);

  // 3. Soft expanding harmonic shock-ripples on beat during the Gemini star reveal (`131.55–133.15s`)
  const ringBeats = [131.56, 132.02, 132.48];
  for (let b = 0; b < ringBeats.length; b++) {
    const dt = t - ringBeats[b];
    if (dt < 0 || dt > 0.92) continue;
    const u = clamp(dt / 0.92, 0, 1);
    const ringR = lerp(55, 380, easeOutCubic(u));
    const ringA = Math.pow(1 - u, 2.4) * 0.16 * starHoldOut;
    const ringCol = b === 0 ? GEMINI_MAGENTA : b === 1 ? NEON_CYAN : GEMINI_GOLD;
    ctx.strokeStyle = rgba(ringCol, ringA);
    ctx.lineWidth = lerp(1.6, 0.55, u);
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, TAU);
    ctx.stroke();
  }

  // Pre-crystallization blazing core needles (`130.55–131.70s`)
  const preCoreNeedles = coreReveal * (1 - smoothstep(131.58, 132.05, t) * 0.72);
  if (preCoreNeedles > 0.02) {
    drawStarSpark(
      ctx,
      cx,
      cy,
      lerp(36, 98, coreReveal) + beat.pulse * 18,
      GEMINI_MAGENTA,
      0.82 * preCoreNeedles * starHoldOut,
      0
    );
  }
  ctx.restore();

  // 4. Monumental Gemini Four-Pointed Star Logo (`✦`) (`131.55s – 133.20s`)
  if (starGrow > 0.01) {
    const R = lerp(14, 178, starGrow) * (1 + beat.pulse * 0.045);
    const curveC = 0.34; // Authentic sculpted concave Gemini emblem waist

    ctx.save();
    // 4a. Rich multi-stop iridescent Gemini optical fill (cyan -> cobalt blue -> vibrant magenta -> warm gold)
    traceGeminiStarPath(ctx, cx, cy, R, curveC);
    const diagGrad = ctx.createLinearGradient(cx - R * 0.78, cy - R * 0.78, cx + R * 0.78, cy + R * 0.78);
    diagGrad.addColorStop(0.0, rgba(NEON_CYAN, 0.98 * master));
    diagGrad.addColorStop(0.30, rgba(GEMINI_BLUE, 0.98 * master));
    diagGrad.addColorStop(0.68, rgba(GEMINI_MAGENTA, 0.98 * master));
    diagGrad.addColorStop(1.0, rgba(GEMINI_GOLD, 0.98 * master));
    ctx.fillStyle = diagGrad;
    ctx.fill();

    // 4b. Restrained incandescent star-shaped inner heart (preserves sculpted 4-lobe silhouette — NO flat white circle!)
    traceGeminiStarPath(ctx, cx, cy, R * 0.58, curveC - 0.02);
    const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.56);
    coreGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(0.94 * master).toFixed(3)})`);
    coreGrad.addColorStop(0.45, `rgba(255, 245, 252, ${(0.58 * master).toFixed(3)})`);
    coreGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.fill();

    // 4c. Razor-sharp outer specular edge stroke
    traceGeminiStarPath(ctx, cx, cy, R, curveC);
    ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.78 * master);
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // 4d. Subtle secondary faint outer echo star outline for monumental optical depth
    ctx.globalCompositeOperation = 'lighter';
    traceGeminiStarPath(ctx, cx, cy, R * 1.14, curveC);
    ctx.strokeStyle = rgba(GEMINI_BLUE, 0.22 * starGrow * master);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 4e. Delicate N/S/E/W optical diffraction needles extending cleanly past the 4 tips
    drawStarSpark(ctx, cx, cy, R * 1.18, PALETTE.silverWhite, 0.44 * starGrow * master, 0);
    drawStarSpark(ctx, cx, cy, R * 0.85, GEMINI_MAGENTA, 0.34 * starGrow * master, 0);

    ctx.restore();
  }
}

/**
 * Main V5.0 Scene 6A renderer (`118.36s – 133.20s`).
 */
export function renderVectorLatentSpaceScene(ctx, state) {
  const { w, h, frame, t, beat } = state;
  if (t < 118.36 || t >= 133.25) return;

  const localT = t - 118.36;
  const cx = w * 0.5;

  const sceneFadeIn = smoothstep(118.36, 118.92, t);
  const latticeFadeOut = 1 - smoothstep(130.50, 131.55, t);
  const latticeAlpha = sceneFadeIn * latticeFadeOut;

  // Progressive dimensional expansion (`1 -> 3 -> 5 -> 7`), chaos (`0 -> 1`), and pink/gold saturation
  const stackExpand =
    (smoothstep(120.60, 121.35, t) +
      smoothstep(123.00, 123.75, t) +
      smoothstep(125.40, 126.15, t)) /
    3;
  const chaos = smoothstep(120.80, 130.10, t);
  const saturation = smoothstep(121.80, 129.85, t);
  const phase4Converge = smoothstep(130.50, 131.55, t);

  // Camera framing smoothly pulls back & lowers pitch so all 7 stacked planes read with crisp 3D vertical separation
  const cy = lerp(h * 0.52, h * 0.495, stackExpand);
  const focal = 980;
  const camZ = lerp(820, 1265, stackExpand) - beat.pulse * 12 * chaos;
  const rx = lerp(0.56, 0.27, stackExpand) + Math.cos(localT * 0.34) * 0.03 * stackExpand;
  const ry = lerp(0.04, 0.24, stackExpand) + Math.sin(localT * 0.28) * lerp(0.10, 0.16, stackExpand);
  const rz = Math.sin(localT * 0.21) * 0.025 * stackExpand;
  const layerSpacing = 96;

  // 1. Unstable faint light orbital gyro rings (preserving reference frame silhouette!)
  const ringAlpha =
    lerp(0.14, 0.23, chaos) *
    sceneFadeIn *
    (1 - smoothstep(130.65, 131.70, t));
  if (ringAlpha > 0.005) {
    const ringRadius = lerp(410, 472, stackExpand) * lerp(1.0, 0.42, phase4Converge);
    drawImuGyroRings(
      ctx,
      cx,
      cy - 18,
      t,
      ringRadius,
      ringAlpha,
      0.72 + chaos * 1.55
    );
  }

  // 2. Subtle unstable thin light horizontal scan / telemetry lines
  const linesAlpha = sceneFadeIn * (1 - smoothstep(130.90, 131.65, t));
  if (linesAlpha > 0.005) {
    drawUnstableHorizontalLines(ctx, w, h, frame, t, beat, chaos, phase4Converge, linesAlpha);
  }

  // 3. Multi-Layer 3D Undulating Dot-Matrix Vector Space (`1 -> 3 -> 5 -> 7` layers)
  if (latticeAlpha > 0.005) {
    const hotspots = computeThoughtHotspots(t, localT, chaos, saturation);

    // Resolve active layers & their smooth outward-sliding Y offsets
    const activeLayers = [];
    for (let i = 0; i < LAYER_SPECS.length; i++) {
      const spec = LAYER_SPECS[i];
      const presence =
        spec.id === 0
          ? 1.0
          : easeOutCubic(smoothstep(spec.bloomStart, spec.bloomEnd, t));
      if (presence <= 0.005) continue;

      // Slight gentle contraction toward center during Phase 4 dissolve
      const yOffset = spec.id * layerSpacing * presence * lerp(1.0, 0.62, phase4Converge);
      activeLayers.push({ spec, presence, yOffset });
    }

    // 3a. Cross-layer magenta/gold synaptic coupling filaments between adjacent layers
    drawCrossLayerCouplingFilaments(
      ctx,
      activeLayers,
      hotspots,
      layerSpacing,
      { rx, ry, rz },
      { cx, cy, focal, camZ },
      chaos,
      latticeAlpha
    );

    // 3b. Render each active 3D undulating dot-matrix plane
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const jitterBucket = Math.floor(t * 28);

    for (let li = 0; li < activeLayers.length; li++) {
      const { spec, presence, yOffset } = activeLayers[li];
      const layerId = spec.id;
      const layerAlpha = latticeAlpha * presence * spec.baseAlpha;
      if (layerAlpha <= 0.005) continue;

      const { cols, rows, rowStep, spanX, spanZ } = spec;

      // Subtle blooming ripple pulse right as a new layer pair slides into existence
      const birthPulse = layerId !== 0 ? Math.sin(presence * Math.PI) * 0.25 : 0;

      // Delicate architectural perimeter border around each stacked plane once multi-layer mode begins
      // (makes 1 -> 3 -> 5 -> 7 parallel floating hyperplanes unmistakably legible in 3D space!)
      if (stackExpand > 0.02) {
        const hx = spanX * 0.5;
        const hz = spanZ * 0.5;
        const corners = [
          rotate3D(-hx, yOffset, -hz, rx, ry, rz),
          rotate3D(+hx, yOffset, -hz, rx, ry, rz),
          rotate3D(+hx, yOffset, +hz, rx, ry, rz),
          rotate3D(-hx, yOffset, +hz, rx, ry, rz),
        ].map((pt) => project3D(pt.x, pt.y, pt.z, cx, cy, focal, camZ));

        const borderCol = layerId === 0 ? NEON_CYAN : saturation > 0.55 ? GEMINI_MAGENTA : PALETTE.starBlue;
        const borderA = (layerId === 0 ? 0.22 : 0.16 + birthPulse * 0.22) * stackExpand * layerAlpha;
        ctx.strokeStyle = rgba(borderCol, borderA);
        ctx.lineWidth = layerId === 0 ? 0.95 : 0.72;
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        ctx.lineTo(corners[1].x, corners[1].y);
        ctx.lineTo(corners[2].x, corners[2].y);
        ctx.lineTo(corners[3].x, corners[3].y);
        ctx.closePath();
        ctx.stroke();
      }

      // Hairline perspective wave row lines (gives the undulating lattice sheet silhouette)
      ctx.lineWidth = layerId === 0 ? 0.74 : 0.62;
      for (let r = 0; r < rows; r += rowStep) {
        const gz = (r / (rows - 1) - 0.5) * spanZ;
        // Tint row hairline subtly pink as lattice nears magenta saturation
        const rowCol = saturation > 0.48 && (r + Math.abs(layerId)) % 2 === 0
          ? GEMINI_MAGENTA
          : PALETTE.starBlue;
        ctx.strokeStyle = rgba(rowCol, (layerId === 0 ? 0.18 : 0.13) * layerAlpha);
        ctx.beginPath();
        for (let c = 0; c < cols; c += 2) {
          const gx = (c / (cols - 1) - 0.5) * spanX;
          const { excitation, ripple } = sampleLayerExcitation(
            gx,
            gz,
            layerId,
            hotspots,
            t,
            chaos,
            saturation,
            beat
          );
          const spike =
            chaos > 0.08
              ? (hash1D(r * 73 + c * 17 + layerId * 31 + jitterBucket, 611) - 0.5) *
                (26 + beat.pulse * 22) *
                chaos *
                clamp(excitation + 0.18, 0, 1.2)
              : 0;
          const gy = yOffset + Math.min(1.1, excitation) * 70 + ripple + spike;

          const rot = rotate3D(gx, gy, gz, rx, ry, rz);
          const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
          if (c === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // Luminous dot-matrix nodes + electrostatic micro-whiskers (`微刺`)
      for (let r = 0; r < rows; r++) {
        const gz = (r / (rows - 1) - 0.5) * spanZ;
        for (let c = 0; c < cols; c++) {
          const gx = (c / (cols - 1) - 0.5) * spanX;
          const { excitation, peakCore, ripple } = sampleLayerExcitation(
            gx,
            gz,
            layerId,
            hotspots,
            t,
            chaos,
            saturation,
            beat
          );

          const spike =
            chaos > 0.06
              ? (hash1D(r * 97 + c * 13 + layerId * 41 + jitterBucket, 619) - 0.5) *
                (34 + beat.pulse * 28) *
                chaos *
                clamp(excitation + 0.15, 0, 1.25)
              : 0;

          const gy = yOffset + Math.min(1.12, excitation) * 72 + ripple + spike;
          const rot = rotate3D(gx, gy, gz, rx, ry, rz);
          const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);

          if (p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) continue;

          // Color mapping faithful to user spec & reference image:
          //   - Quiescent lattice -> cool deep starBlue / sparse phosphorCyan
          //   - Active thought regions (expanding to >65% of 3D lattice!) -> DOMINANT vibrant MAGENTA-PINK (#FF3E9D)
          //   - Tight hot focal center inside each active cluster -> warm GOLDEN-YELLOW (#FFC94A)
          let col = PALETTE.starBlue;
          let dotAlpha = 0.42 + birthPulse * 0.25;
          let rad = 2.0 * p.scale;

          if (peakCore > 0.58) {
            col = GEMINI_GOLD;
            dotAlpha = 0.72 + clamp((peakCore - 0.58) / 0.45, 0, 1) * 0.26;
            rad = (2.85 + Math.min(1.0, peakCore) * 1.45) * p.scale;
          } else if (excitation > 0.20) {
            col = GEMINI_MAGENTA;
            dotAlpha = 0.54 + clamp((excitation - 0.20) / 0.55, 0, 1) * 0.40;
            rad = (2.45 + Math.min(1.1, excitation) * 1.55) * p.scale;
          } else if ((r + c + Math.abs(layerId)) % 7 === 0) {
            col = PALETTE.phosphorCyan;
            dotAlpha = 0.46 + birthPulse * 0.2;
          }

          stampGlow(ctx, p.x, p.y, rad, col, dotAlpha * layerAlpha, false);

          // Electrostatic micro-whiskers (`微刺`) lifting off excited magenta/gold points
          const whiskerMod = layerId === 0 ? 7 : 9;
          if ((c + r * 3 + Math.abs(layerId)) % whiskerMod === 0 && excitation > 0.20) {
            const whiskerLen = (Math.min(1.1, excitation) * 24 + chaos * 13 + beat.pulse * 6) * p.scale;
            const sway = Math.sin(t * (20 + chaos * 14) + c * 1.3 + r * 0.7 + layerId) * (2.6 + chaos * 2.5);
            const wCol = peakCore > 0.58 ? PALETTE.warmDawnGold : GEMINI_MAGENTA;
            ctx.strokeStyle = rgba(wCol, (0.42 + 0.24 * Math.min(1, excitation)) * layerAlpha);
            ctx.lineWidth = 0.78;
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

  // 4. Phase 4 (`130.50s – 133.20s`): Blazing Central Singularity -> Monumental Gemini Four-Pointed Star (`✦`)
  drawSingularityAndGeminiLogo(ctx, w, h, t, beat);
}
