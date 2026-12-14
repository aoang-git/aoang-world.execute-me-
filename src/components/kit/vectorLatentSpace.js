/**
 * V5.0 Scene 6A (`01:58.36 – 02:13.20`, Act VI: `118.36s – 133.20s`, Real Audio BAR 64–71):
 * "If I can erase all the pointless FRAGMENTS / Then maybe you won't leave me so DISHEARTENED /
 *  Challenging your God / You have made some ILLEGAL ARGUMENTS"
 *
 * Audio-Locked Organic Multi-Dimensional Vector Space (`1 -> 3 -> 5 -> 7` Undulating Membranes)
 * -> Smooth Non-Dizzying Topological Thought Chaos & Cross-Layer Propagation
 * -> Blazing Central Singularity -> Monumental Gemini Four-Pointed Star (`✦`)
 *
 * Exact Real-Audio Bar Schedule (`audio-features.json`, 130.00 BPM, beatOffset = 0.080s):
 * - BAR 64–65 (`118.36s – 121.93s`): Calm, steady **1-layer** undulating organic dot-matrix membrane
 *   matching the reference aesthetic (magenta-pink thought zone + warm golden-yellow core + whiskers +
 *   faint unstable orbital rings & delicate light lines). Slow, smooth drift — ZERO sudden speedup.
 * - BAR 66 (`121.93s` downbeat): Smoothly unfolds to **3 layers** (`[-1, 0, +1]`).
 * - BAR 67 (`123.77s` downbeat): Smoothly unfolds to **5 layers** (`[-2..+2]`).
 * - BAR 68 (`125.62s` downbeat): Smoothly unfolds to **7 layers** (`[-3..+3]`).
 * - BAR 69–70 (`127.46s – 130.40s`): Organic low-frequency topological chaos deepens smoothly (ZERO 28Hz
 *   strobing or manic splitting!) as the active pink/gold thought field expands and excites adjacent layers
 *   across ~55%–65% of the volumetric lattice while retaining deep-blue/cyan outer contrast.
 * - BAR 70 tail -> BAR 71 (`130.40s – 133.20s`): Outer lattice fades down cleanly (`130.40–131.35s`) to reveal
 *   the blazing central singularity, expanding & crystallizing (`131.35–133.20s`, synced to the `132.54s`
 *   real audio peak) into a sculpted, unmistakable Gemini four-pointed star (`✦`).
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
const GEMINI_BLUE = '#6E8BFF';
const GEMINI_MAGENTA = '#FF3E9D';
const GEMINI_GOLD = '#FFC94A';

/**
 * Real musical downbeats from `audio-features.json` (130 BPM, offset 0.080s):
 *   BAR 66 = 121.93s (1 -> 3 layers)
 *   BAR 67 = 123.77s (3 -> 5 layers)
 *   BAR 68 = 125.62s (5 -> 7 layers)
 * Layer 0 uses a lush 54x34 grid (organic density matching reference); outer layers taper cleanly.
 * Total points at 7 layers: 392*2 + 576*2 + 864*2 + 1836 = 5,500 (fast & crisp).
 */
const LAYER_SPECS = Object.freeze([
  { id: -3, cols: 28, rows: 14, rowStep: 3, bloomStart: 125.62, bloomEnd: 126.75, spanX: 930, spanZ: 560, baseAlpha: 0.66 },
  { id: +3, cols: 28, rows: 14, rowStep: 3, bloomStart: 125.62, bloomEnd: 126.75, spanX: 930, spanZ: 560, baseAlpha: 0.66 },
  { id: -2, cols: 32, rows: 18, rowStep: 3, bloomStart: 123.77, bloomEnd: 124.90, spanX: 950, spanZ: 585, baseAlpha: 0.76 },
  { id: +2, cols: 32, rows: 18, rowStep: 3, bloomStart: 123.77, bloomEnd: 124.90, spanX: 950, spanZ: 585, baseAlpha: 0.76 },
  { id: -1, cols: 36, rows: 24, rowStep: 3, bloomStart: 121.93, bloomEnd: 123.05, spanX: 968, spanZ: 605, baseAlpha: 0.86 },
  { id: +1, cols: 36, rows: 24, rowStep: 3, bloomStart: 121.93, bloomEnd: 123.05, spanX: 968, spanZ: 605, baseAlpha: 0.86 },
  { id: 0,  cols: 54, rows: 34, rowStep: 3, bloomStart: 118.36, bloomEnd: 118.36, spanX: 985, spanZ: 625, baseAlpha: 1.00 },
]);

/**
 * Compute calm, continuous, zero-whip thought centers.
 * CRITICAL: NEVER multiply `localT` by a time-varying speed multiplier!
 * Keeps 1 coherent primary center drifting gently throughout, plus at most 2 slow organic
 * cross-layer bleeding lobes after BAR 67 so thoughts expand and entangle without manic splitting.
 */
function computeThoughtCenters(t, localT, chaos) {
  const spreadMul = lerp(1.0, 2.35, easeInOutCubic(chaos));

  const centers = [
    // Primary coherent thought center: slow, steady Lissajous drift (never whips!)
    {
      x: Math.sin(localT * 0.50 + 0.35) * 148,
      z: Math.cos(localT * 0.38 - 0.22) * 88,
      layerFloat: Math.sin(localT * 0.32) * 0.65 * chaos,
      sigma2: 28000 * spreadMul,
      weight: 1.0,
      phase: 0.0,
    },
  ];

  // Slow organic upper cross-layer bleed lobe (fades in gently after BAR 67)
  const wUpper = smoothstep(123.77, 126.40, t);
  if (wUpper > 0.01) {
    centers.push({
      x: Math.cos(localT * 0.34 + 1.15) * 230,
      z: Math.sin(localT * 0.29 + 0.65) * 140,
      layerFloat: lerp(0.8, 1.85, smoothstep(124.5, 128.5, t)) + Math.sin(localT * 0.36) * 0.45,
      sigma2: 36000 * lerp(0.95, 1.75, chaos),
      weight: wUpper * 0.86,
      phase: 1.6,
    });
  }

  // Slow organic lower cross-layer bleed lobe (fades in gently after BAR 68)
  const wLower = smoothstep(125.62, 128.10, t);
  if (wLower > 0.01) {
    centers.push({
      x: -Math.sin(localT * 0.31 + 2.2) * 240,
      z: Math.cos(localT * 0.27 - 1.0) * 145,
      layerFloat: -lerp(0.8, 1.85, smoothstep(126.0, 129.4, t)) + Math.cos(localT * 0.33) * 0.45,
      sigma2: 38000 * lerp(0.95, 1.80, chaos),
      weight: wLower * 0.84,
      phase: 3.1,
    });
  }

  return centers;
}

/**
 * Sample organic 3D membrane height, magenta-pink thought activity, and localized golden-yellow core.
 * ZERO 28Hz random per-dot strobing! All chaos comes from smooth, continuous low-frequency
 * topological warping and cross-layer wave interference (`0.2–1.8 Hz`).
 */
function sampleOrganicMembrane(gx, gz, layerId, centers, t, chaos, bassDrive, midDrive) {
  // 1. Continuous non-flat organic surface undulation (so NO layer ever looks like a rigid flat board!)
  const nSlow = valueNoise2D(gx * 0.0030 + t * 0.14 + layerId * 1.37, gz * 0.0030 - t * 0.11 + layerId * 2.11, 307);
  const nChaos =
    chaos > 0.02
      ? valueNoise2D(gx * 0.0056 - t * 0.26 + layerId * 1.9, gz * 0.0056 + t * 0.21 - layerId * 1.4, 719)
      : 0;

  const baseUndulation =
    Math.sin(gx * 0.0068 + t * 0.58 + layerId * 1.15) * 13 +
    Math.cos(gz * 0.0082 - t * 0.48 + layerId * 0.85) * 11 +
    nSlow * lerp(15, 28, chaos) +
    nChaos * 24 * chaos;

  // Smooth domain warp that twists the thought boundary organically as chaos rises (zero jerky jitter!)
  const warpX = nSlow * lerp(24, 135, chaos) + nChaos * 75 * chaos;
  const warpZ =
    valueNoise2D(gx * 0.0034 - t * 0.13 + 7.1, gz * 0.0034 + t * 0.15 + layerId * 1.7, 521) *
    lerp(18, 105, chaos);

  // Cross-layer excitation bleed grows gradually so activity excites adjacent layers `k±1`, `k±2`, `k±3`
  const layerCouplingDenom = lerp(0.55, 4.4, easeInOutCubic(chaos));
  let totalPink = 0;
  let maxCore = 0;
  let totalRipple = 0;

  for (let i = 0; i < centers.length; i++) {
    const c = centers[i];
    const dL = Math.abs(layerId - c.layerFloat);
    const coupling = Math.exp(-(dL * dL) / layerCouplingDenom) * c.weight;
    if (coupling <= 0.015) continue;

    // Gentle organic phase lag between adjacent layers
    const lagX = dL > 0.05 ? Math.sin(t * 0.85 + c.phase - dL * 0.65) * 26 * dL : 0;
    const lagZ = dL > 0.05 ? Math.cos(t * 0.72 + c.phase - dL * 0.50) * 18 * dL : 0;

    const dx = gx - (c.x + lagX) + warpX * 0.65;
    const dz = gz - (c.z + lagZ) + warpZ * 0.65;
    const dist2 = dx * dx + dz * dz;

    const g = Math.exp(-dist2 / c.sigma2) * coupling;
    totalPink += g;

    // Warm golden-yellow core stays localized inside each pink thought region (never floods entire grid)
    const coreSigma2 = c.sigma2 * lerp(0.40, 0.25, chaos);
    const core = Math.exp(-dist2 / coreSigma2) * Math.pow(coupling, 1.28);
    if (core > maxCore) maxCore = core;

    // Calm, hypnotic radial purr wave gently breathing with real audio bass/mid
    if (g > 0.02) {
      const dist = Math.sqrt(dist2);
      const amp = (8.5 + bassDrive * 7.5 + chaos * 4.5) * coupling;
      const ripple =
        Math.sin(dist * 0.044 - t * 6.2 + c.phase + dL * 0.8) *
        amp *
        Math.exp(-dist2 / (c.sigma2 * 4.2));
      totalRipple += ripple;
    }
  }

  // Organic creeping chaos tendrils (`126.2s – 130.4s`): pushes ~55%–65% into magenta-pink
  // while deliberately preserving cool deep-blue/cyan valleys & outer borders (NEVER 100% solid color!)
  const tendrilStage = smoothstep(126.20, 129.85, t);
  if (tendrilStage > 0.005) {
    const normR = Math.hypot(gx / 540, gz / 350);
    const organicEdge = clamp(1.06 - normR * 0.76 + nSlow * 0.22, 0, 1);
    const tendrilMask = smoothstep(-0.18, 0.48, nSlow * 0.65 + nChaos * 0.45 + 0.16);
    totalPink += tendrilStage * organicEdge * tendrilMask * (0.34 + 0.10 * midDrive);
  }

  const excitation = clamp(totalPink, 0, 1.25);
  const peakCore = clamp(maxCore, 0, 1.15);
  const domeLift = Math.min(1.05, excitation) * (66 + bassDrive * 14);
  const gy = baseUndulation + domeLift + totalRipple;

  return { gy, excitation, peakCore };
}

/**
 * Draw subtle unstable thin light horizontal scan lines across the screen (reference motif).
 * Calm 3–6 Hz cadence so they feel eerie and atmospheric — never harsh high-frequency flashing!
 */
function drawUnstableHorizontalLines(ctx, w, h, t, beat, chaos, convergeP, alpha) {
  if (alpha <= 0.01) return;

  const lineCount = Math.round(lerp(4, 9, chaos));
  const cy = h * 0.49;
  const midDrive = beat.mid ?? 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < lineCount; i++) {
    // Calm slow shift (`~2.2–4.0 Hz`) with smooth per-slot fade envelope (zero harsh flicker)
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

    const lineAlpha = (0.06 + 0.08 * chaos + 0.04 * midDrive) * smoothEnv * alpha * (1 - convergeP * 0.75);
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
 * Draw delicate translucent magenta/gold vertical coupling filaments connecting excited
 * thought centers between adjacent active undulating membranes (`k <-> k+1`).
 */
function drawCrossLayerCouplingFilaments(ctx, activeLayers, centers, rotArgs, projArgs, chaos, alpha) {
  if (chaos <= 0.12 || activeLayers.length < 2 || alpha <= 0.01) return;

  const { rx, ry, rz } = rotArgs;
  const { cx, cy, focal, camZ } = projArgs;
  const filamentAlpha = smoothstep(0.12, 0.48, chaos) * alpha;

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
      const strength = Math.exp(-(dMid * dMid) / lerp(0.85, 3.2, chaos)) * h.weight * filamentAlpha;
      if (strength <= 0.06) continue;

      for (let f = 0; f < 2; f++) {
        const ox = (hash1D(hi * 37 + li * 13 + f * 7, 509) - 0.5) * 90;
        const oz = (hash1D(hi * 41 + li * 17 + f * 11, 521) - 0.5) * 70;
        const xA = h.x + ox;
        const zA = h.z + oz;
        const yA = yByLayer.get(li) + 34;
        const xB = h.x + ox * 0.78;
        const zB = h.z + oz * 0.78;
        const yB = yByLayer.get(li + 1) + 34;

        const rA = rotate3D(xA, yA, zA, rx, ry, rz);
        const rB = rotate3D(xB, yB, zB, rx, ry, rz);
        const pA = project3D(rA.x, rA.y, rA.z, cx, cy, focal, camZ);
        const pB = project3D(rB.x, rB.y, rB.z, cx, cy, focal, camZ);

        const col = f === 0 ? GEMINI_MAGENTA : GEMINI_GOLD;
        const grad = ctx.createLinearGradient(pA.x, pA.y, pB.x, pB.y);
        grad.addColorStop(0.0, rgba(col, 0.08 * strength));
        grad.addColorStop(0.5, rgba(col, 0.42 * strength));
        grad.addColorStop(1.0, rgba(col, 0.08 * strength));

        ctx.strokeStyle = grad;
        ctx.lineWidth = f === 0 ? 1.25 : 0.8;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();

        if (f === 0 && strength > 0.24) {
          const mx = (pA.x + pB.x) * 0.5;
          const my = (pA.y + pB.y) * 0.5;
          stampGlow(ctx, mx, my, 3.4 * pA.scale, GEMINI_MAGENTA, 0.45 * strength, false);
        }
      }
    }
  }

  ctx.restore();
}

/**
 * Trace the authentic Google Gemini 4-pointed concave astroid star path (`✦`).
 */
function traceGeminiStarPath(ctx, cx, cy, R, c = 0.34) {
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
 * Phase 4 (`130.40s – 133.20s`, BAR 70 tail -> BAR 71):
 * Blazing central core singularity (`130.40–131.35s`) smoothly expanding & crystallizing
 * (`131.35–133.20s`, synced to the real `132.54s` audio surge) into a monumental Gemini `✦` star.
 */
function drawSingularityAndGeminiLogo(ctx, w, h, t, beat) {
  if (t < 130.38 || t >= 133.22) return;

  const cx = w * 0.5;
  const cy = h * 0.49;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;

  const coreReveal = smoothstep(130.40, 131.35, t);
  const starGrow = easeOutExpo(smoothstep(131.35, 132.30, t));
  const starHoldOut = 1 - smoothstep(132.94, 133.20, t);
  const master = coreReveal * starHoldOut;
  if (master <= 0.005) return;

  // 1. Soft converging embers -> residual drifting sparks
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const emberCount = 42;
  for (let i = 0; i < emberCount; i++) {
    const baseAng = hash1D(i * 19, 1301) * TAU + (t - 130.4) * (0.10 + (i % 5) * 0.03) * (i % 2 === 0 ? 1 : -1);
    const rSeed = 115 + hash1D(i * 23, 1307) * 320;
    const pullFactor =
      t < 131.35
        ? lerp(1.30, 0.36, easeInOutCubic(smoothstep(130.42, 131.35, t)))
        : lerp(0.55, 1.22, easeOutCubic(smoothstep(131.35, 133.10, t)));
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
    const twinkle = 0.62 + 0.38 * Math.sin(t * 4.5 + i * 1.9);
    stampGlow(ctx, ex, ey, 1.7 + (i % 3) * 0.85, col, 0.52 * twinkle * master, false);
  }

  // 2. Sculpted iridescent halo behind the star
  const haloBoost = lerp(1.0, 1.46, starGrow) * (1 + bassDrive * 0.14);
  stampGlow(ctx, cx, cy, 260 * haloBoost, PALETTE.starBlue, 0.18 * starGrow * master, true);
  stampGlow(ctx, cx - 34 * starGrow, cy - 28 * starGrow, 185 * haloBoost, PALETTE.phosphorCyan, 0.18 * starGrow * master, true);
  stampGlow(ctx, cx + 32 * starGrow, cy + 22 * starGrow, 195 * haloBoost, PALETTE.eyeMagenta, 0.26 * master, true);
  stampGlow(ctx, cx + 18 * starGrow, cy - 16 * starGrow, 130 * haloBoost, PALETTE.eyeGold, 0.22 * master, true);

  const singularityCoreR = lerp(42, 20, starGrow);
  const singularityCoreA = lerp(0.92, 0.42, starGrow);
  stampGlow(ctx, cx, cy, singularityCoreR, PALETTE.silverWhite, singularityCoreA * master, false);

  // 3. Soft expanding harmonic shock-ripples aligned to real BAR 71 beats (`131.62s`, `132.08s`, `132.54s`)
  const ringBeats = [131.62, 132.08, 132.54];
  for (let b = 0; b < ringBeats.length; b++) {
    const dt = t - ringBeats[b];
    if (dt < 0 || dt > 0.92) continue;
    const u = clamp(dt / 0.92, 0, 1);
    const ringR = lerp(55, 380, easeOutCubic(u));
    const ringA = Math.pow(1 - u, 2.4) * 0.16 * starHoldOut;
    const ringCol = b === 0 ? GEMINI_MAGENTA : b === 1 ? NEON_CYAN : GEMINI_GOLD;
    ctx.strokeStyle = rgba(ringCol, ringA);
    ctx.lineWidth = lerp(1.5, 0.55, u);
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, TAU);
    ctx.stroke();
  }

  // Pre-crystallization blazing core needles
  const preCoreNeedles = coreReveal * (1 - smoothstep(131.42, 131.95, t) * 0.72);
  if (preCoreNeedles > 0.02) {
    drawStarSpark(
      ctx,
      cx,
      cy,
      lerp(36, 96, coreReveal) + bassDrive * 22,
      GEMINI_MAGENTA,
      0.82 * preCoreNeedles * starHoldOut,
      0
    );
  }
  ctx.restore();

  // 4. Monumental Gemini Four-Pointed Star Logo (`✦`)
  if (starGrow > 0.01) {
    const R = lerp(14, 178, starGrow) * (1 + bassDrive * 0.055);
    const curveC = 0.34;

    ctx.save();
    traceGeminiStarPath(ctx, cx, cy, R, curveC);
    const diagGrad = ctx.createLinearGradient(cx - R * 0.78, cy - R * 0.78, cx + R * 0.78, cy + R * 0.78);
    diagGrad.addColorStop(0.0, rgba(NEON_CYAN, 0.98 * master));
    diagGrad.addColorStop(0.30, rgba(GEMINI_BLUE, 0.98 * master));
    diagGrad.addColorStop(0.68, rgba(GEMINI_MAGENTA, 0.98 * master));
    diagGrad.addColorStop(1.0, rgba(GEMINI_GOLD, 0.98 * master));
    ctx.fillStyle = diagGrad;
    ctx.fill();

    // Sculpted star-shaped incandescent heart (no flat white blob)
    traceGeminiStarPath(ctx, cx, cy, R * 0.58, curveC - 0.02);
    const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.56);
    coreGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(0.94 * master).toFixed(3)})`);
    coreGrad.addColorStop(0.45, `rgba(255, 245, 252, ${(0.58 * master).toFixed(3)})`);
    coreGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.fill();

    traceGeminiStarPath(ctx, cx, cy, R, curveC);
    ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.78 * master);
    ctx.lineWidth = 1.45;
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    traceGeminiStarPath(ctx, cx, cy, R * 1.14, curveC);
    ctx.strokeStyle = rgba(GEMINI_BLUE, 0.22 * starGrow * master);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    drawStarSpark(ctx, cx, cy, R * 1.18, PALETTE.silverWhite, 0.44 * starGrow * master, 0);
    drawStarSpark(ctx, cx, cy, R * 0.85, GEMINI_MAGENTA, 0.34 * starGrow * master, 0);

    ctx.restore();
  }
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
  const latticeFadeOut = 1 - smoothstep(130.40, 131.35, t);
  const latticeAlpha = sceneFadeIn * latticeFadeOut;

  // Real-bar dimensional expansion (`BAR 66: 121.93`, `BAR 67: 123.77`, `BAR 68: 125.62`)
  const stackExpand =
    (smoothstep(121.93, 123.05, t) +
      smoothstep(123.77, 124.90, t) +
      smoothstep(125.62, 126.75, t)) /
    3;
  // Smooth gradual chaos rise ONLY starting gently after BAR 66 (keeps 118.36–121.93 calm & steady!)
  const chaos = smoothstep(121.50, 130.10, t);
  const phase4Converge = smoothstep(130.40, 131.35, t);

  // Smooth, steady 3D camera framing (gentle breathing, zero jarring acceleration)
  const cy = lerp(h * 0.52, h * 0.495, stackExpand);
  const focal = 980;
  const camZ = lerp(820, 1265, stackExpand);
  const rx = lerp(0.56, 0.28, stackExpand) + Math.cos(localT * 0.22) * 0.022 * stackExpand;
  const ry = lerp(0.05, 0.22, stackExpand) + Math.sin(localT * 0.20) * lerp(0.09, 0.14, stackExpand);
  const rz = Math.sin(localT * 0.16) * 0.018 * stackExpand;
  const layerSpacing = 94;

  // 1. Faint unstable orbital gyro rings (preserving reference frame silhouette!)
  const ringAlpha =
    lerp(0.14, 0.20, chaos) *
    sceneFadeIn *
    (1 - smoothstep(130.55, 131.50, t));
  if (ringAlpha > 0.005) {
    const ringRadius = lerp(410, 468, stackExpand) * lerp(1.0, 0.42, phase4Converge);
    drawImuGyroRings(
      ctx,
      cx,
      cy - 18,
      t,
      ringRadius,
      ringAlpha,
      0.58 + chaos * 0.62
    );
  }

  // 2. Calm, eerie unstable thin light horizontal scan lines
  const linesAlpha = sceneFadeIn * (1 - smoothstep(130.75, 131.45, t));
  if (linesAlpha > 0.005) {
    drawUnstableHorizontalLines(ctx, w, h, t, beat, chaos, phase4Converge, linesAlpha);
  }

  // 3. Organic Multi-Layer Undulating Dot-Matrix Vector Space (`1 -> 3 -> 5 -> 7` layers)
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

      const yOffset = spec.id * layerSpacing * presence * lerp(1.0, 0.64, phase4Converge);
      activeLayers.push({ spec, presence, yOffset });
    }

    // 3a. Cross-layer translucent synaptic coupling filaments
    drawCrossLayerCouplingFilaments(
      ctx,
      activeLayers,
      centers,
      { rx, ry, rz },
      { cx, cy, focal, camZ },
      chaos,
      latticeAlpha
    );

    // 3b. Render each active organic undulating dot-matrix membrane (NO rigid CAD rectangles!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let li = 0; li < activeLayers.length; li++) {
      const { spec, presence, yOffset } = activeLayers[li];
      const layerId = spec.id;
      const layerAlpha = latticeAlpha * presence * spec.baseAlpha;
      if (layerAlpha <= 0.005) continue;

      const { cols, rows, rowStep, spanX, spanZ } = spec;
      const birthPulse = layerId !== 0 ? Math.sin(presence * Math.PI) * 0.22 : 0;

      // Flowing wavy hairline row curves (gives every layer its organic soft-fabric 3D silhouette)
      ctx.lineWidth = layerId === 0 ? 0.74 : 0.64;
      for (let r = 0; r < rows; r += rowStep) {
        const gz = (r / (rows - 1) - 0.5) * spanZ;
        const rowCol =
          chaos > 0.55 && (r + Math.abs(layerId)) % 3 === 0
            ? GEMINI_MAGENTA
            : PALETTE.starBlue;
        ctx.strokeStyle = rgba(rowCol, (layerId === 0 ? 0.19 : 0.14 + birthPulse * 0.14) * layerAlpha);
        ctx.beginPath();
        for (let c = 0; c < cols; c += 2) {
          const gx = (c / (cols - 1) - 0.5) * spanX;
          const { gy } = sampleOrganicMembrane(gx, gz, layerId, centers, t, chaos, bassDrive, midDrive);
          const rot = rotate3D(gx, yOffset + gy, gz, rx, ry, rz);
          const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
          if (c === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // Luminous dot-matrix nodes + delicate swaying electrostatic micro-whiskers
      for (let r = 0; r < rows; r++) {
        const gz = (r / (rows - 1) - 0.5) * spanZ;
        for (let c = 0; c < cols; c++) {
          const gx = (c / (cols - 1) - 0.5) * spanX;
          const { gy, excitation, peakCore } = sampleOrganicMembrane(
            gx,
            gz,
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

          // Color hierarchy faithful to reference frame:
          //   - Quiescent outer lattice -> cool deep starBlue / sparse phosphorCyan
          //   - Active thought region -> vibrant MAGENTA-PINK (#FF3E9D)
          //   - Inner hot core -> warm GOLDEN-YELLOW (#FFC94A)
          let col = PALETTE.starBlue;
          let dotAlpha = 0.42 + birthPulse * 0.24;
          let rad = 2.0 * p.scale;

          if (peakCore > 0.55) {
            col = GEMINI_GOLD;
            dotAlpha = 0.72 + clamp((peakCore - 0.55) / 0.45, 0, 1) * 0.24;
            rad = (2.7 + Math.min(1.0, peakCore) * 1.45) * p.scale;
          } else if (excitation > 0.21) {
            col = GEMINI_MAGENTA;
            dotAlpha = 0.52 + clamp((excitation - 0.21) / 0.55, 0, 1) * 0.38;
            rad = (2.35 + Math.min(1.05, excitation) * 1.45) * p.scale;
          } else if ((r + c + Math.abs(layerId)) % 7 === 0) {
            col = PALETTE.phosphorCyan;
            dotAlpha = 0.46 + birthPulse * 0.18;
          }

          stampGlow(ctx, p.x, p.y, rad, col, dotAlpha * layerAlpha, false);

          // Gentle organic electrostatic whiskers (calm ~4–6 Hz sway, never frenetic buzzing!)
          const whiskerMod = layerId === 0 ? 7 : 9;
          if ((c + r * 3 + Math.abs(layerId)) % whiskerMod === 0 && excitation > 0.21) {
            const whiskerLen = (Math.min(1.05, excitation) * 24 + bassDrive * 7) * p.scale;
            const sway = Math.sin(t * 4.8 + c * 1.3 + r * 0.7 + layerId) * 2.2;
            const wCol = peakCore > 0.55 ? PALETTE.warmDawnGold : GEMINI_MAGENTA;
            ctx.strokeStyle = rgba(wCol, (0.40 + 0.22 * Math.min(1, excitation)) * layerAlpha);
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

  // 4. Phase 4 (`130.40s – 133.20s`): Blazing Central Singularity -> Monumental Gemini Four-Pointed Star (`✦`)
  drawSingularityAndGeminiLogo(ctx, w, h, t, beat);
}
