/**
 * V5.5 Scene 5C (`01:51.05 – 01:58.36`, Act V: `111.05s – 118.36s`, Real Audio BAR 60–63):
 * "Though you have left, you have left... you have left me in ISOLATION"
 *
 * Close-Up Macro Sparse Multi-Head Attention Matrix
 *   × Alive Granular Particle Micro-Tremor (restored asymmetric particle bounce + localized purr)
 *   × Continuous 3D Traveling Attention Focus across `(x, layerY, z)`
 *   × Lower-Triangular Causal Mask × 6-Stutter Head Dropout -> Restless Attention Sink
 *
 * Key V5.5 Upgrades:
 * 1. Close-Up Macro Framing (`camZ: 545 -> 725`, `focal: 1060`, centered on causal triangle centroid):
 *    - Triangular causal prism fills ~75–85% of the frame (zero tiny distant island!).
 *    - Unbroken C² continuous glide & subtle orbit (zero stair-step "一退一顿").
 * 2. Alive Granular Particle Tremor + Localized Purr Ripple:
 *    - Restores crisp per-particle asymmetric micro-hops (`sign(sin) * |sin|^1.45`) and localized
 *      purring ripples around moving attention peaks (zero global ocean waves).
 * 3. Continuous 3D Trajectory Across Layers (`(x(t), layerFloat(t), z(t))`):
 *    - Primary & secondary sparse Softmax peaks glide continuously across `(x, z)` AND migrate
 *      smoothly up/down through layers `[-2..+2]`, with the Residual Stream thread dynamically
 *      tracking the moving 3D focus rather than freezing at one static pillar.
 * 4. 6-Stutter Head Dropout (`111.10s + k * 1.08s`):
 *    - Peripheral heads extinguish 2 by 2 (`12/12 -> 00/12`), collapsing remaining weight into a
 *      trembling, slowly orbiting Attention Sink focus before `117.92s` `NO_ACK` impact plate.
 *
 * 100% pure deterministic function of `state.t` / `state.beat` (zero `Math.random()`).
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeOutExpo,
  hash2D,
  lerp,
  project3D,
  rotate3D,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawImuGyroRings } from '../motifs/particleFluid.js';

const NEON_CYAN = '#4CEEFF';
const GEMINI_MAGENTA = '#FF3E9D';
const GEMINI_GOLD = '#FFC94A';
const MASKED_SLATE = '#2C446E';

export const ATTENTION_START_T = 111.05;
export const ATTENTION_PLATE_T = 117.92;
export const ATTENTION_END_T = 118.36;

/**
 * 5 orthogonal Attention Head planes with crisp depth hierarchy and downbeat drawer pops:
 *   - Layer 0: immediate (`111.05s`)
 *   - Layers ±1: BAR 61 (`112.70s`, `0.36s` easeOutExpo)
 *   - Layers ±2: BAR 62 (`114.54s`, `0.36s` easeOutExpo)
 */
const LAYER_SPECS = Object.freeze([
  { id: -2, cols: 30, rows: 20, rowStep: 5, popStart: 114.54, popDur: 0.38, spanX: 920, spanZ: 580, baseAlpha: 0.62 },
  { id: +2, cols: 30, rows: 20, rowStep: 5, popStart: 114.54, popDur: 0.38, spanX: 920, spanZ: 580, baseAlpha: 0.62 },
  { id: -1, cols: 36, rows: 24, rowStep: 4, popStart: 112.70, popDur: 0.36, spanX: 945, spanZ: 595, baseAlpha: 0.80 },
  { id: +1, cols: 36, rows: 24, rowStep: 4, popStart: 112.70, popDur: 0.36, spanX: 945, spanZ: 595, baseAlpha: 0.80 },
  { id: 0,  cols: 50, rows: 34, rowStep: 4, popStart: 111.05, popDur: 0.01, spanX: 970, spanZ: 615, baseAlpha: 1.00 },
]);

/**
 * 3D continuous-trajectory Sparse Attention Heads (`x(t), layerFloat(t), z(t)`).
 * Each head glides smoothly inside the causal lower triangle AND travels vertically across
 * layers (`layerFloat`), creating unmistakable 3D spatial continuity!
 */
const TRAVELING_HEADS = Object.freeze([
  // Primary 3D traveling thought focus (survives longest, spirals into restless Attention Sink)
  {
    id: 'primary_sink',
    uBase: -0.22,
    vBase: 0.14,
    ampX: 165,
    ampZ: 115,
    freqX: 0.92,
    freqZ: 0.74,
    layerBase: 0.0,
    layerAmp: 1.55,
    layerFreq: 0.85,
    phase: 0.35,
    killHit: 99, // survives as Attention Sink
    isSink: true,
    col: GEMINI_GOLD,
  },
  // Secondary traveling heads (masked out progressively across the 6 stutters of "you have left")
  {
    id: 'head_a',
    uBase: -0.04,
    vBase: 0.28,
    ampX: 145,
    ampZ: 95,
    freqX: 1.05,
    freqZ: 0.88,
    layerBase: 0.4,
    layerAmp: 1.45,
    layerFreq: 0.96,
    phase: 1.75,
    killHit: 2,
    isSink: false,
    col: GEMINI_MAGENTA,
  },
  {
    id: 'head_b',
    uBase: -0.30,
    vBase: -0.02,
    ampX: 125,
    ampZ: 105,
    freqX: 0.84,
    freqZ: 1.12,
    layerBase: -0.5,
    layerAmp: 1.50,
    layerFreq: 0.78,
    phase: 3.20,
    killHit: 3,
    isSink: false,
    col: NEON_CYAN,
  },
  {
    id: 'head_c',
    uBase: 0.06,
    vBase: 0.34,
    ampX: 130,
    ampZ: 88,
    freqX: 1.18,
    freqZ: 0.82,
    layerBase: 0.7,
    layerAmp: 1.35,
    layerFreq: 1.08,
    phase: 4.65,
    killHit: 4,
    isSink: false,
    col: GEMINI_MAGENTA,
  },
  {
    id: 'head_d',
    uBase: -0.16,
    vBase: 0.24,
    ampX: 140,
    ampZ: 96,
    freqX: 0.96,
    freqZ: 1.02,
    layerBase: -0.7,
    layerAmp: 1.40,
    layerFreq: 0.92,
    phase: 5.50,
    killHit: 5,
    isSink: false,
    col: GEMINI_GOLD,
  },
]);

function easeInOutSine(x) {
  const u = clamp(x, 0, 1);
  return -(Math.cos(Math.PI * u) - 1) * 0.5;
}

/**
 * Evaluate all 3D traveling attention foci in continuous `(x, layerFloat, z)` space at time `t`.
 */
function computeTravelingFoci3D(t, localT, stutterPulse, shatter, maxLayerExtent) {
  const foci = [];

  for (let i = 0; i < TRAVELING_HEADS.length; i++) {
    const h = TRAVELING_HEADS[i];

    let weight = 1.0;
    if (!h.isSink) {
      const killTime = 111.10 + (h.killHit - 1) * 1.08;
      const alive = 1 - smoothstep(killTime, killTime + 0.28, t);
      const deathFlash = Math.exp(-Math.pow((t - killTime) / 0.10, 2)) * 0.65;
      weight = clamp(alive + deathFlash, 0, 1.15);
      if (weight <= 0.02) continue;
    } else {
      // Primary focus grows hotter as peripheral heads drop out, while continuing to glide smoothly!
      weight = clamp(0.88 + shatter * 0.38 + stutterPulse * 0.16, 0, 1.35);
    }

    // As shatter approaches 1, primary sink's orbit tightens gently (restless, never dead-static!)
    const orbitTighten = h.isSink ? lerp(1.0, 0.42, shatter) : 1.0;
    const rawX = h.uBase * 960 + Math.sin(localT * h.freqX + h.phase) * h.ampX * orbitTighten;
    const rawZ = h.vBase * 610 + Math.cos(localT * h.freqZ - h.phase * 0.8) * h.ampZ * orbitTighten;

    // Keep focus cleanly inside causal lower triangle (`gx / 960 <= gz / 610`)
    const clampedZ = clamp(rawZ, -225, 255);
    const maxCausalX = (clampedZ / 610) * 960 - 44;
    const x = clamp(Math.min(rawX, maxCausalX), -420, 390);

    // Continuous 3D vertical migration across layers (`[-maxLayerExtent .. +maxLayerExtent]`)
    const rawLayer = h.layerBase + Math.sin(localT * h.layerFreq + h.phase * 1.3) * h.layerAmp;
    const layerFloat = clamp(rawLayer, -maxLayerExtent, maxLayerExtent);

    foci.push({
      id: h.id,
      x,
      z: clampedZ,
      layerFloat,
      // Tight Softmax sparsity (~60-72px radius) — crisp & luminous, zero muddy blobs!
      sigma2: h.isSink ? lerp(4200, 2800, shatter) : 3400,
      weight,
      isSink: h.isSink,
      col: h.isSink && shatter > 0.72 ? PALETTE.alertRed : h.col,
      phase: h.phase,
    });
  }

  return foci;
}

/**
 * Sample sparse Softmax attention height, restored granular particle micro-tremor, localized purr
 * ripple, and Q/K crosshair indexing bands for one grid node.
 */
function sampleAttentionNode(gx, gz, r, c, cols, rows, layerId, foci, t, bassDrive, shatter, stutterPulse) {
  const uK = c / (cols - 1);
  const uQ = r / (rows - 1);
  const isMaskedFuture = uK > uQ + 0.045;
  const onCausalDiag = Math.abs(uK - uQ) <= 0.030;

  // Deterministic per-particle identity for restored crisp granular micro-tremor ("粒子轻颤感")
  const pSeedA = hash2D(c * 13 + layerId * 41, r * 17 - layerId * 29, 619);
  const pSeedB = hash2D(c * 29 - layerId * 19, r * 31 + layerId * 11, 887);

  const hopFreq = 5.6 + pSeedB * 4.4;
  const rawSin = Math.sin(t * hopFreq + pSeedA * TAU);
  // Crisp asymmetric particle pop (restoring the beloved tactile sparkle of the single-layer matrix!)
  const crispPop = Math.sign(rawSin) * Math.pow(Math.abs(rawSin), 1.45);
  const quietTremor = crispPop * (isMaskedFuture ? 1.1 : 3.4) * (pSeedA > 0.35 ? 1.0 : 0.4);

  if (isMaskedFuture) {
    return {
      gy: quietTremor,
      excitation: 0,
      peakCore: 0,
      crossBand: 0,
      isMaskedFuture: true,
      onCausalDiag: false,
      isSinkHit: false,
    };
  }

  let totalPeak = 0;
  let maxCore = 0;
  let crossBand = 0;
  let localPurr = 0;
  let isSinkHit = false;

  for (let i = 0; i < foci.length; i++) {
    const f = foci[i];
    const dL = Math.abs(layerId - f.layerFloat);
    // Tight inter-layer Gaussian coupling so the 3D focus glides smoothly from layer to layer
    // without illuminating all 5 layers equally into a muddy stack!
    const layerCoupling = Math.exp(-(dL * dL) / (f.isSink ? 1.15 : 0.68)) * f.weight;
    if (layerCoupling <= 0.03) continue;

    const dx = gx - f.x;
    const dz = gz - f.z;
    const dist2 = dx * dx + dz * dz;

    const g = Math.exp(-dist2 / f.sigma2) * layerCoupling;
    if (g > 0.01) {
      totalPeak += g;
      const core = Math.exp(-dist2 / (f.sigma2 * 0.30)) * layerCoupling;
      if (core > maxCore) {
        maxCore = core;
        isSinkHit = f.isSink;
      }

      // Restored localized purring ripple strictly around the active 3D focus (flat outside!)
      const dist = Math.sqrt(dist2);
      const purrAmp = (8.0 + bassDrive * 5.0) * layerCoupling;
      localPurr +=
        Math.sin(dist * 0.052 - t * 11.8 + f.phase + dL * 0.8) *
        purrAmp *
        Math.exp(-dist2 / (f.sigma2 * 3.8));
    }

    // Crisp narrow Q-row / K-col crosshair indexing band
    const rowBand = Math.exp(-(dz * dz) / 220) * Math.exp(-(dx * dx) / 68000);
    const colBand = Math.exp(-(dx * dx) / 220) * Math.exp(-(dz * dz) / 52000);
    crossBand = Math.max(crossBand, (rowBand + colBand) * 0.48 * layerCoupling);
  }

  // Beat-locked Query scanline sweeping smoothly down the causal rows
  const barDur = (60 / 130) * 4;
  const scanU = ((t - ATTENTION_START_T) % barDur) / barDur;
  const scanZ = lerp(-305, 305, scanU);
  const scanBand = Math.exp(-Math.pow(gz - scanZ, 2) / 340) * 0.32 * (1 - shatter * 0.45);

  const excitation = clamp(totalPeak + crossBand * 0.42 + scanBand, 0, 1.32);
  const peakCore = clamp(maxCore, 0, 1.22);

  // Alive granular vertical bounce on excited particles (capped for zero vertigo!)
  const excitedBounce =
    excitation > 0.18
      ? crispPop * (7.5 + bassDrive * 5.0 + stutterPulse * 4.0) * Math.min(1, excitation)
      : 0;

  const domeLift = Math.min(1.15, totalPeak) * (72 + bassDrive * 12 + stutterPulse * 8);
  const ridgeLift = crossBand * 9.0 + scanBand * 5.5;

  return {
    gy: domeLift + ridgeLift + localPurr + quietTremor + excitedBounce,
    excitation,
    peakCore,
    crossBand: clamp(crossBand + scanBand, 0, 1),
    isMaskedFuture: false,
    onCausalDiag,
    isSinkHit,
  };
}

/**
 * Draw dynamic Residual Stream laser threads tracking the 3D-traveling primary focus across
 * active layers (moves smoothly in 3D space as the focus glides across `(x, layerY, z)`!).
 */
function drawDynamicResidualThreads(ctx, activeLayers, foci, rotArgs, projArgs, t, shatter, stutterPulse, alpha) {
  if (activeLayers.length < 2 || alpha <= 0.01) return;

  const { rx, ry, rz } = rotArgs;
  const { cx, cy, focal, camZ, camOffX, camOffZ } = projArgs;

  const sorted = [...activeLayers].sort((a, b) => a.yOffset - b.yOffset);
  const yMin = sorted[0].yOffset;
  const yMax = sorted[sorted.length - 1].yOffset;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let fi = 0; fi < foci.length; fi++) {
    const f = foci[fi];
    if (f.weight < 0.16) continue;

    const spanHalf = f.isSink ? 2.2 : 1.15;
    const layerSpacing = 112;
    const threadYMin = Math.max(yMin - 18, (f.layerFloat - spanHalf) * layerSpacing);
    const threadYMax = Math.min(yMax + 46, (f.layerFloat + spanHalf) * layerSpacing);
    if (threadYMax <= threadYMin + 10) continue;

    const rBot = rotate3D(f.x + camOffX, threadYMin, f.z + camOffZ, rx, ry, rz);
    const rTop = rotate3D(f.x + camOffX, threadYMax, f.z + camOffZ, rx, ry, rz);
    const pBot = project3D(rBot.x, rBot.y, rBot.z, cx, cy, focal, camZ);
    const pTop = project3D(rTop.x, rTop.y, rTop.z, cx, cy, focal, camZ);

    const strength = (f.isSink ? 0.85 : 0.42) * Math.min(1.1, f.weight) * alpha;
    const grad = ctx.createLinearGradient(pBot.x, pBot.y, pTop.x, pTop.y);
    grad.addColorStop(0.0, rgba(f.col, 0.03 * strength));
    grad.addColorStop(0.28, rgba(GEMINI_MAGENTA, 0.48 * strength));
    grad.addColorStop(0.50, rgba(PALETTE.silverWhite, 0.82 * strength));
    grad.addColorStop(0.72, rgba(f.col, 0.54 * strength));
    grad.addColorStop(1.0, rgba(f.col, 0.03 * strength));

    ctx.strokeStyle = grad;
    ctx.lineWidth = f.isSink ? 1.45 + shatter * 0.75 : 0.90;
    ctx.beginPath();
    ctx.moveTo(pBot.x, pBot.y);
    ctx.lineTo(pTop.x, pTop.y);
    ctx.stroke();

    // Moving 3D focal spark right at `(f.x, f.layerFloat * layerSpacing, f.z)`!
    const rCore = rotate3D(f.x + camOffX, f.layerFloat * layerSpacing + 48, f.z + camOffZ, rx, ry, rz);
    const pCore = project3D(rCore.x, rCore.y, rCore.z, cx, cy, focal, camZ);
    stampGlow(
      ctx,
      pCore.x,
      pCore.y,
      (f.isSink ? 24 + shatter * 14 + stutterPulse * 10 : 16) * pCore.scale,
      f.col,
      (f.isSink ? 0.42 : 0.26) * alpha,
      true
    );
    drawStarSpark(
      ctx,
      pCore.x,
      pCore.y,
      (f.isSink ? 24 + shatter * 22 + stutterPulse * 12 : 14) * pCore.scale,
      f.col,
      (f.isSink ? 0.76 : 0.48) * alpha,
      t * 0.65 + fi
    );
  }

  ctx.restore();
}

/**
 * Minimalist left-rail Attention Head dropout telemetry (`<= 38%` contrast, `12 -> 00`).
 */
function drawAttentionDropoutRail(ctx, h, t, liveHeads, alpha) {
  if (alpha <= 0.01) return;
  const stripFade = smoothstep(ATTENTION_START_T, ATTENTION_START_T + 0.45, t) * alpha;
  if (stripFade <= 0.01) return;

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const x0 = 56;
  const y0 = h * 0.28;
  const isZero = liveHeads === 0;

  ctx.fillStyle = rgba(isZero ? PALETTE.alertRed : PALETTE.silverWhite, 0.38 * stripFade);
  ctx.fillText(`attn_head // ${String(liveHeads).padStart(2, '0')}/12`, x0, y0 - 20);

  for (let ch = 0; ch < 12; ch++) {
    const alive = ch < liveHeads;
    const cyRow = y0 + ch * 19;
    ctx.fillStyle = alive
      ? rgba(NEON_CYAN, 0.40 * stripFade)
      : rgba(PALETTE.alertRed, 0.22 * stripFade);
    ctx.fillRect(x0, cyRow - 3, 9, 5);

    ctx.fillStyle = alive
      ? rgba(PALETTE.silverWhite, 0.34 * stripFade)
      : rgba(PALETTE.alertRed, 0.28 * stripFade);
    ctx.fillText(`h_${String(ch).padStart(2, '0')}  ${alive ? 'lock' : 'masked'}`, x0 + 16, cyRow);
  }

  ctx.restore();
}

/**
 * Main V5.5 Scene 5C renderer (`111.05s – 118.36s`):
 * Close-Up Macro Sparse Multi-Head Attention Matrix × Alive Particle Tremor × 3D Traveling Foci.
 */
export function renderVectorLatentSpaceScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < ATTENTION_START_T || t >= ATTENTION_END_T) return;

  const localT = t - ATTENTION_START_T;
  const cx = w * 0.5;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;

  const enterFade = smoothstep(ATTENTION_START_T, ATTENTION_START_T + 0.45, t);
  const prePlateFade = 1 - smoothstep(117.78, ATTENTION_PLATE_T, t);
  const postPlateMask = t > 118.24 ? 0 : 1;
  const masterAlpha = enterFade * prePlateFade * postPlateMask;

  // Pure jet-black obsidian darkroom void
  ctx.save();
  ctx.fillStyle = '#04040A';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  if (masterAlpha <= 0.005) return;

  // 6 stutters of "you have left" (`111.10s + k * 1.08s`): 12 -> 00 heads
  const stutterElapsed = t - 111.10;
  const leftHits = stutterElapsed >= 0 ? clamp(Math.floor(stutterElapsed / 1.08) + 1, 0, 6) : 0;
  const liveHeads = Math.max(0, 12 - leftHits * 2);
  const shatter = clamp(leftHits / 6, 0, 1);
  const stutterFrac = stutterElapsed >= 0 ? (stutterElapsed % 1.08) / 1.08 : 0;
  const stutterPulse = stutterElapsed >= 0 && t < ATTENTION_PLATE_T ? Math.exp(-stutterFrac * 5.2) : 0;

  // === CLOSE-UP MACRO CONTINUOUS C² CAMERA (fills ~75–85% of viewport, ZERO distant pullback!) ===
  const u = clamp(localT / (ATTENTION_PLATE_T - ATTENTION_START_T), 0, 1);
  const uSmooth = easeInOutSine(u);

  const cy = lerp(h * 0.505, h * 0.485, uSmooth);
  const focal = 1060 + bassDrive * 20 + stutterPulse * 16;
  // Close macro distance: stays intimate & commanding across all 5 layers
  const camZ = lerp(545, 735, uSmooth);
  // Shift camera look-center toward the live causal lower-triangle centroid so it dominates center frame!
  const camOffX = lerp(125, 105, uSmooth);
  const camOffZ = lerp(-55, -40, uSmooth);
  const rx = lerp(0.58, 0.34, uSmooth);
  const ry = lerp(-0.22, 0.24, u);
  const rz = Math.sin(u * Math.PI) * 0.036;
  const layerSpacing = 112;

  // 1. Subtle architectural gyro rings framing the macro prism
  const ringAlpha = lerp(0.09, 0.14, uSmooth) * masterAlpha;
  if (ringAlpha > 0.005) {
    drawImuGyroRings(ctx, cx, cy - 8, t, lerp(440, 520, uSmooth), ringAlpha, 0.45 + shatter * 0.30);
  }

  // 2. Active orthogonal layers (crisp downbeat drawer-pop, decoupled from camera)
  const activeLayers = [];
  let maxLayerExtent = 0;
  for (let i = 0; i < LAYER_SPECS.length; i++) {
    const spec = LAYER_SPECS[i];
    const rawP = spec.id === 0 ? 1.0 : clamp((t - spec.popStart) / spec.popDur, 0, 1);
    const presence = spec.id === 0 ? 1.0 : easeOutExpo(rawP);
    if (presence <= 0.005) continue;
    const yOffset = spec.id * layerSpacing * presence;
    maxLayerExtent = Math.max(maxLayerExtent, Math.abs(spec.id) * presence);
    activeLayers.push({ spec, presence, yOffset });
  }

  // 3. Continuous 3D Traveling Attention Foci (`(x(t), layerFloat(t), z(t))`)
  const foci = computeTravelingFoci3D(t, localT, stutterPulse, shatter, maxLayerExtent);

  // 4. Dynamic Residual Stream threads tracking the moving 3D foci across layers
  drawDynamicResidualThreads(
    ctx,
    activeLayers,
    foci,
    { rx, ry, rz },
    { cx, cy, focal, camZ, camOffX, camOffZ },
    t,
    shatter,
    stutterPulse,
    masterAlpha
  );

  // 5. Render each active Macro Sparse Attention Lattice
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let li = 0; li < activeLayers.length; li++) {
    const { spec, presence, yOffset } = activeLayers[li];
    const layerId = spec.id;
    const layerAlpha = masterAlpha * presence * spec.baseAlpha;
    if (layerAlpha <= 0.005) continue;

    const { cols, rows, rowStep, spanX, spanZ } = spec;
    const birthFlash = layerId !== 0 ? Math.sin(clamp(presence, 0, 1) * Math.PI) * 0.24 : 0;

    // 5a. Crisp square matrix perimeter frame
    const hx = spanX * 0.5;
    const hz = spanZ * 0.5;
    const corners = [
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
    ];
    ctx.strokeStyle = rgba(PALETTE.starBlue, (layerId === 0 ? 0.24 : 0.14) * layerAlpha);
    ctx.lineWidth = layerId === 0 ? 0.95 : 0.65;
    ctx.beginPath();
    for (let ci = 0; ci < 4; ci++) {
      const rot = rotate3D(corners[ci][0] + camOffX, yOffset, corners[ci][1] + camOffZ, rx, ry, rz);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
      if (ci === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();

    // 5b. Crisp sparse horizontal row guides (lower-triangle causal zone)
    ctx.lineWidth = layerId === 0 ? 0.80 : 0.62;
    for (let r = 0; r < rows; r += rowStep) {
      const gz = (r / (rows - 1) - 0.5) * spanZ;
      const uQ = r / (rows - 1);
      const maxCausalCol = Math.min(cols - 1, Math.floor((uQ + 0.045) * (cols - 1)));
      if (maxCausalCol < 2) continue;

      ctx.strokeStyle = rgba(PALETTE.starBlue, (layerId === 0 ? 0.28 : 0.18 + birthFlash * 0.14) * layerAlpha);
      ctx.beginPath();
      for (let c = 0; c <= maxCausalCol; c += 2) {
        const gx = (c / (cols - 1) - 0.5) * spanX;
        const { gy } = sampleAttentionNode(gx, gz, r, c, cols, rows, layerId, foci, t, bassDrive, shatter, stutterPulse);
        const rot = rotate3D(gx + camOffX, yOffset + gy, gz + camOffZ, rx, ry, rz);
        const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
        if (c === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // 5c. Crisp Causal Mask Diagonal Boundary Hairline (`uK === uQ`)
    ctx.strokeStyle = rgba(NEON_CYAN, (layerId === 0 ? 0.44 : 0.26) * layerAlpha);
    ctx.lineWidth = layerId === 0 ? 1.20 : 0.80;
    ctx.beginPath();
    for (let d = 0; d <= 20; d++) {
      const frac = d / 20;
      const gx = (frac - 0.5) * spanX;
      const gz = (frac - 0.5) * spanZ;
      const rot = rotate3D(gx + camOffX, yOffset + 2, gz + camOffZ, rx, ry, rz);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
      if (d === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();

    // 5d. Tight jewel halos where a 3D traveling focus couples strongly onto this layer
    for (let fi = 0; fi < foci.length; fi++) {
      const f = foci[fi];
      const dL = Math.abs(layerId - f.layerFloat);
      const coupling = Math.exp(-(dL * dL) / (f.isSink ? 1.15 : 0.68)) * f.weight;
      if (coupling < 0.22) continue;
      const apexY = yOffset + Math.min(1.15, coupling) * (70 + bassDrive * 12);
      const rApex = rotate3D(f.x + camOffX, apexY, f.z + camOffZ, rx, ry, rz);
      const pApex = project3D(rApex.x, rApex.y, rApex.z, cx, cy, focal, camZ);
      stampGlow(ctx, pApex.x, pApex.y, 32 * pApex.scale, f.col, 0.26 * Math.min(1, coupling) * layerAlpha, true);
    }

    // 5e. Sparse Matrix Nodes with alive granular micro-tremor
    for (let r = 0; r < rows; r++) {
      const gz = (r / (rows - 1) - 0.5) * spanZ;
      for (let c = 0; c < cols; c++) {
        const gx = (c / (cols - 1) - 0.5) * spanX;
        const {
          gy,
          excitation,
          peakCore,
          crossBand,
          isMaskedFuture,
          onCausalDiag,
          isSinkHit,
        } = sampleAttentionNode(gx, gz, r, c, cols, rows, layerId, foci, t, bassDrive, shatter, stutterPulse);

        const rot = rotate3D(gx + camOffX, yOffset + gy, gz + camOffZ, rx, ry, rz);
        const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
        if (p.x < -24 || p.x > w + 24 || p.y < -24 || p.y > h + 24) continue;

        let col = PALETTE.starBlue;
        let dotAlpha = 0.58 + birthFlash * 0.24;
        let rad = 2.15 * p.scale;

        if (isMaskedFuture) {
          if ((r + c) % 2 !== 0) continue;
          col = MASKED_SLATE;
          dotAlpha = 0.28;
          rad = 1.40 * p.scale;
        } else if (peakCore > 0.38) {
          col = isSinkHit && shatter > 0.72 ? PALETTE.alertRed : GEMINI_GOLD;
          dotAlpha = 0.86 + clamp((peakCore - 0.38) / 0.62, 0, 1) * 0.14;
          rad = (2.85 + Math.min(1.0, peakCore) * 1.55) * p.scale;
        } else if (excitation > 0.22) {
          col = GEMINI_MAGENTA;
          dotAlpha = 0.66 + clamp((excitation - 0.22) / 0.52, 0, 1) * 0.32;
          rad = (2.40 + Math.min(1.0, excitation) * 1.25) * p.scale;
        } else if (crossBand > 0.18) {
          col = NEON_CYAN;
          dotAlpha = 0.56 + crossBand * 0.36;
          rad = 2.25 * p.scale;
        } else if (onCausalDiag) {
          col = NEON_CYAN;
          dotAlpha = 0.64;
          rad = 2.15 * p.scale;
        } else if ((r + c + Math.abs(layerId)) % 7 === 0) {
          col = PALETTE.phosphorCyan;
          dotAlpha = 0.58;
        }

        stampGlow(ctx, p.x, p.y, rad, col, dotAlpha * layerAlpha, false);

        // Upright electrostatic micro-whiskers on active Softmax peaks
        if (!isMaskedFuture && peakCore > 0.30 && (c + r) % 2 === 0) {
          const whiskerLen = (Math.min(1.1, peakCore) * 32 + bassDrive * 8) * p.scale;
          const sway = Math.sin(t * 7.8 + c * 1.3 + r * 0.7 + layerId) * 2.0;
          const wCol = isSinkHit && shatter > 0.72 ? PALETTE.alertRed : PALETTE.warmDawnGold;
          ctx.strokeStyle = rgba(wCol, (0.58 + 0.32 * Math.min(1, peakCore)) * layerAlpha);
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + sway, p.y - whiskerLen);
          ctx.stroke();
        }
      }
    }
  }

  ctx.restore();

  // 6. Minimalist left-rail Attention Head dropout telemetry (`<= 38%` contrast)
  drawAttentionDropoutRail(ctx, h, t, liveHeads, masterAlpha);
}
