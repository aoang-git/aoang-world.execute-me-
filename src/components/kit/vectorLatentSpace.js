/**
 * V5.4 Scene 5C (`01:51.05 – 01:58.36`, Act V: `111.05s – 118.36s`, Real Audio BAR 60–63):
 * "Though you have left, you have left... you have left me in ISOLATION"
 *
 * Sparse Multi-Head Self-Attention Matrix × Causal Mask × Residual Stream × Attention Sink Collapse
 *
 * Theoretical & Aesthetic Architecture:
 * 1. Softmax Sparsity (10–15% active area vs 85–90% ice-cold dark-blue quiet lattice):
 *    - Real attention weights α_ij = softmax(Q·K^T / √d_k) concentrate into razor-sharp,
 *      high-contrast focal peaks + crisp Query-row / Key-column crosshair indexing bands.
 *    - Eliminates the muddy overlapping magenta/gold soup of previous V5.2 7-layer blobs.
 * 2. Lower-Triangular Causal Mask (j <= i live, j > i strictly masked dark slate):
 *    - Subtle architectural diagonal contrast that instantly reads as decoder-only attention.
 * 3. 5 Orthogonal Head Layers (`[-2, -1, 0, +1, +2]`, generous Y spacing `118` units):
 *    - Pop open cleanly on real audio downbeats (`111.05s` -> 1, `112.70s` -> 3, `114.54s` -> 5)
 *      with crisp `easeOutExpo` drawer-snap, completely DECOUPLED from camera motion.
 *    - Each layer hosts orthogonal head peaks connected vertically by razor-thin Residual Stream
 *      skip-connection laser threads.
 * 4. 6-Stutter KV-Cache / Head Masking Collapse (`111.10s + k * 1.08s`, `k = 0..5`):
 *    - Each stutter of "you have left" masks out 2 peripheral heads (`12/12 -> 00/12`), forcing
 *      remaining probability mass to collapse into a single blazing Attention Sink pillar
 *      before snapping cleanly into the `117.92–118.24s` `NO_ACK` impact plate.
 * 5. Silky C² Continuous Cinema Camera (ZERO stop-start "一退一顿"):
 *    - Unbroken slow inertial crane-pullback + horizontal orbit arc across the entire 7.31s.
 *    - Musical beat-locking delivered via micro-FOV optical breathing + internal matrix pulses.
 *
 * 100% pure deterministic function of `state.t` / `state.beat` (zero `Math.random()`).
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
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
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { drawImuGyroRings } from '../motifs/particleFluid.js';

const NEON_CYAN = '#4CEEFF';
const GEMINI_MAGENTA = '#FF3E9D';
const GEMINI_GOLD = '#FFC94A';
const MASKED_SLATE = '#223354';

export const ATTENTION_START_T = 111.05;
export const ATTENTION_PLATE_T = 117.92;
export const ATTENTION_END_T = 118.36;

/**
 * 5 orthogonal Attention Head planes (down from 7 overcrowded layers) with crisp depth hierarchy.
 * Exact real-audio downbeat drawer pops:
 *   - Layer 0: immediate (`111.05s`)
 *   - Layers ±1: BAR 61 (`112.70s`, `0.36s` snappy easeOutExpo)
 *   - Layers ±2: BAR 62 (`114.54s`, `0.36s` snappy easeOutExpo)
 */
const LAYER_SPECS = Object.freeze([
  { id: -2, cols: 30, rows: 20, rowStep: 5, popStart: 114.54, popDur: 0.38, spanX: 900, spanZ: 560, baseAlpha: 0.60 },
  { id: +2, cols: 30, rows: 20, rowStep: 5, popStart: 114.54, popDur: 0.38, spanX: 900, spanZ: 560, baseAlpha: 0.60 },
  { id: -1, cols: 36, rows: 24, rowStep: 4, popStart: 112.70, popDur: 0.36, spanX: 925, spanZ: 580, baseAlpha: 0.78 },
  { id: +1, cols: 36, rows: 24, rowStep: 4, popStart: 112.70, popDur: 0.36, spanX: 925, spanZ: 580, baseAlpha: 0.78 },
  { id: 0,  cols: 48, rows: 32, rowStep: 4, popStart: 111.05, popDur: 0.01, spanX: 950, spanZ: 600, baseAlpha: 1.00 },
]);

/**
 * 10 peripheral orthogonal Attention Heads distributed strictly inside the lower-triangular
 * causal zone (`u <= v`, i.e. `x <= z * aspect`), plus 2 shared Attention Sink anchors.
 * Each head has a distinct `killHit` (1..6) so each stutter of "you have left" cleanly masks
 * out 2 peripheral heads (`12 -> 10 -> 8 -> 6 -> 4 -> 2 -> 0`).
 */
const HEAD_SPECS = Object.freeze([
  // Layer 0 (center)
  { layerId: 0,  u0: -0.26, v0:  0.14, driftX: 46, driftZ: 28, freq: 0.62, phase: 0.2, killHit: 1, col: GEMINI_MAGENTA },
  { layerId: 0,  u0:  0.04, v0:  0.34, driftX: 42, driftZ: 24, freq: 0.54, phase: 1.8, killHit: 4, col: GEMINI_GOLD },
  // Layer +1
  { layerId: +1, u0: -0.32, v0:  0.02, driftX: 38, driftZ: 26, freq: 0.58, phase: 2.5, killHit: 2, col: GEMINI_MAGENTA },
  { layerId: +1, u0: -0.06, v0:  0.26, driftX: 40, driftZ: 22, freq: 0.48, phase: 4.1, killHit: 5, col: NEON_CYAN },
  // Layer -1
  { layerId: -1, u0: -0.18, v0:  0.22, driftX: 44, driftZ: 25, freq: 0.52, phase: 0.9, killHit: 2, col: GEMINI_GOLD },
  { layerId: -1, u0:  0.12, v0:  0.38, driftX: 36, driftZ: 22, freq: 0.66, phase: 3.4, killHit: 3, col: GEMINI_MAGENTA },
  // Layer +2
  { layerId: +2, u0: -0.36, v0: -0.10, driftX: 34, driftZ: 22, freq: 0.56, phase: 5.0, killHit: 3, col: NEON_CYAN },
  { layerId: +2, u0: -0.10, v0:  0.32, driftX: 38, driftZ: 24, freq: 0.50, phase: 1.3, killHit: 5, col: GEMINI_MAGENTA },
  // Layer -2
  { layerId: -2, u0: -0.28, v0:  0.08, driftX: 36, driftZ: 24, freq: 0.60, phase: 2.9, killHit: 1, col: GEMINI_GOLD },
  { layerId: -2, u0:  0.02, v0:  0.36, driftX: 34, driftZ: 20, freq: 0.46, phase: 4.7, killHit: 4, col: GEMINI_MAGENTA },
]);

// Attention Sink anchor coordinate (token k=0 column inside causal triangle)
const SINK_X = -275;
const SINK_Z = 148;

function easeInOutSine(x) {
  const u = clamp(x, 0, 1);
  return -(Math.cos(Math.PI * u) - 1) * 0.5;
}

/**
 * Evaluate active sparse Softmax peaks for a given layer at time `t`.
 * Returns:
 *   - `peaks`: array of sharp `{ x, z, sigma2, weight, isSink, col }`
 *   - `sinkStrength`: [0..1] intensity of the collapsed Attention Sink column
 */
function computeLayerAttentionPeaks(layerId, t, localT, leftHits, stutterPulse, shatter) {
  const peaks = [];

  for (let i = 0; i < HEAD_SPECS.length; i++) {
    const h = HEAD_SPECS[i];
    if (h.layerId !== layerId) continue;

    // Smoothly mask out head when its `killHit` stutter fires
    const killTime = 111.10 + (h.killHit - 1) * 1.08;
    const alive = 1 - smoothstep(killTime, killTime + 0.24, t);
    // Brief pre-death flare when masked out (`-inf` snap)
    const deathFlash = Math.exp(-Math.pow((t - killTime) / 0.09, 2)) * 0.65;
    const weight = clamp(alive + deathFlash, 0, 1.15);
    if (weight <= 0.02) continue;

    const rawX = h.u0 * 950 + Math.sin(localT * h.freq + h.phase) * h.driftX;
    const rawZ = h.v0 * 600 + Math.cos(localT * (h.freq * 0.85) - h.phase) * h.driftZ;
    // Clamp strictly inside causal lower triangle (`gx / 950 <= gz / 600`)
    const maxCausalX = (rawZ / 600) * 950 - 38;
    const x = Math.min(rawX, maxCausalX);

    peaks.push({
      x,
      z: rawZ,
      // Razor-tight Softmax sparsity (~55-68px radius, ZERO giant muddy blobs!)
      sigma2: 2900 + stutterPulse * 480,
      weight,
      isSink: false,
      col: h.col,
    });
  }

  // Attention Sink column: grows sharper and hotter as peripheral heads drop out (`shatter: 0 -> 1`)
  const sinkPresence = clamp(0.28 + shatter * 0.88 + stutterPulse * 0.18, 0, 1.25);
  const sinkDriftX = SINK_X + Math.sin(localT * 0.45) * 14 * (1 - shatter * 0.65);
  const sinkDriftZ = SINK_Z + Math.cos(localT * 0.38) * 12 * (1 - shatter * 0.65);
  peaks.push({
    x: sinkDriftX,
    z: sinkDriftZ,
    sigma2: lerp(3800, 2100, shatter),
    weight: sinkPresence,
    isSink: true,
    col: shatter > 0.72 ? PALETTE.alertRed : GEMINI_GOLD,
  });

  return { peaks, sinkX: sinkDriftX, sinkZ: sinkDriftZ, sinkPresence };
}

/**
 * Sample sparse Softmax attention height, crosshair Q/K band energy, and color role for one grid node.
 */
function sampleAttentionNode(gx, gz, r, c, cols, rows, layerId, peaks, t, bassDrive, shatter, stutterPulse) {
  // Lower-triangular causal mask: normalized token indices `u_k` (key col) vs `u_q` (query row)
  const uK = c / (cols - 1);
  const uQ = r / (rows - 1);
  const isMaskedFuture = uK > uQ + 0.045;
  const onCausalDiag = Math.abs(uK - uQ) <= 0.032;

  // Tiny asynchronous granular micro-hover so the matrix feels alive yet razor-clean
  const pSeedA = hash2D(c * 13 + layerId * 41, r * 17 - layerId * 29, 619);
  const pSeedB = hash2D(c * 29 - layerId * 19, r * 31 + layerId * 11, 887);
  const microHover = Math.sin(t * (3.6 + pSeedB * 2.4) + pSeedA * TAU) * (isMaskedFuture ? 0.8 : 2.1);

  if (isMaskedFuture) {
    return {
      gy: microHover,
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
  let isSinkHit = false;

  for (let i = 0; i < peaks.length; i++) {
    const p = peaks[i];
    const dx = gx - p.x;
    const dz = gz - p.z;
    const dist2 = dx * dx + dz * dz;

    // Sharp needle-like Softmax peak
    const g = Math.exp(-dist2 / p.sigma2) * p.weight;
    if (g > 0.01) {
      totalPeak += g;
      const core = Math.exp(-dist2 / (p.sigma2 * 0.28)) * p.weight;
      if (core > maxCore) {
        maxCore = core;
        isSinkHit = p.isSink;
      }
    }

    // Crisp Q-row / K-column crosshair indexing band (very narrow, stays within causal zone)
    const rowBand = Math.exp(-(dz * dz) / 210) * Math.exp(-(dx * dx) / 72000);
    const colBand = Math.exp(-(dx * dx) / 210) * Math.exp(-(dz * dz) / 56000);
    crossBand = Math.max(crossBand, (rowBand + colBand) * 0.52 * p.weight);
  }

  // Crisp beat-locked Query scanline sweeping down the causal rows
  const barDur = (60 / 130) * 4;
  const scanU = ((t - ATTENTION_START_T) % barDur) / barDur;
  const scanZ = lerp(-300, 300, scanU);
  const scanBand = Math.exp(-Math.pow(gz - scanZ, 2) / 360) * 0.34 * (1 - shatter * 0.55);

  const excitation = clamp(totalPeak + crossBand * 0.42 + scanBand, 0, 1.3);
  const peakCore = clamp(maxCore, 0, 1.2);

  // Clean vertical dome lift strictly confined to sparse focal peaks (zero global waves!)
  const domeLift = Math.min(1.15, totalPeak) * (66 + bassDrive * 14 + stutterPulse * 10);
  const ridgeLift = crossBand * 9.5 + scanBand * 6.0;
  const hop =
    excitation > 0.25
      ? Math.sin(t * (7.2 + pSeedA * 4.0) + pSeedB * TAU) * (3.5 + bassDrive * 3.5) * Math.min(1, excitation)
      : 0;

  return {
    gy: domeLift + ridgeLift + microHover + hop,
    excitation,
    peakCore,
    crossBand: clamp(crossBand + scanBand, 0, 1),
    isMaskedFuture: false,
    onCausalDiag,
    isSinkHit,
  };
}

/**
 * Draw razor-thin vertical Residual Stream laser threads piercing across all active layers
 * at the exact Attention Sink column and live head intersections.
 */
function drawResidualStreamPillars(ctx, activeLayers, sinkX, sinkZ, sinkPresence, rotArgs, projArgs, t, shatter, stutterPulse, alpha) {
  if (activeLayers.length < 2 || alpha <= 0.01) return;

  const { rx, ry, rz } = rotArgs;
  const { cx, cy, focal, camZ } = projArgs;

  const sorted = [...activeLayers].sort((a, b) => a.yOffset - b.yOffset);
  const yMin = sorted[0].yOffset;
  const yMax = sorted[sorted.length - 1].yOffset;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Primary Attention Sink Residual Pillar (pierces all active layers cleanly)
  const rTop = rotate3D(sinkX, yMax + 72, sinkZ, rx, ry, rz);
  const rBot = rotate3D(sinkX, yMin - 24, sinkZ, rx, ry, rz);
  const pTop = project3D(rTop.x, rTop.y, rTop.z, cx, cy, focal, camZ);
  const pBot = project3D(rBot.x, rBot.y, rBot.z, cx, cy, focal, camZ);

  const pillarCol = shatter > 0.72 ? PALETTE.alertRed : GEMINI_GOLD;
  const pillarStrength = clamp(0.32 + sinkPresence * 0.58 + stutterPulse * 0.22, 0, 1.1) * alpha;

  const grad = ctx.createLinearGradient(pBot.x, pBot.y, pTop.x, pTop.y);
  grad.addColorStop(0.0, rgba(pillarCol, 0.05 * pillarStrength));
  grad.addColorStop(0.22, rgba(GEMINI_MAGENTA, 0.52 * pillarStrength));
  grad.addColorStop(0.50, rgba(PALETTE.silverWhite, 0.85 * pillarStrength));
  grad.addColorStop(0.78, rgba(pillarCol, 0.58 * pillarStrength));
  grad.addColorStop(1.0, rgba(pillarCol, 0.04 * pillarStrength));

  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.35 + shatter * 0.85;
  ctx.beginPath();
  ctx.moveTo(pBot.x, pBot.y);
  ctx.lineTo(pTop.x, pTop.y);
  ctx.stroke();

  // Soft optical bloom nodes where the Residual Stream intersects each layer plane
  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    const rNode = rotate3D(sinkX, item.yOffset + 54 * sinkPresence, sinkZ, rx, ry, rz);
    const pNode = project3D(rNode.x, rNode.y, rNode.z, cx, cy, focal, camZ);
    stampGlow(ctx, pNode.x, pNode.y, (10 + shatter * 10 + stutterPulse * 8) * pNode.scale, pillarCol, 0.42 * item.presence * alpha, true);
    if (item.spec.id === 0) {
      drawStarSpark(ctx, pNode.x, pNode.y, (18 + shatter * 26 + stutterPulse * 14) * pNode.scale, pillarCol, 0.65 * alpha, t * 0.6);
    }
  }

  // 2. Two delicate secondary residual-skip threads (fade out as heads die)
  const secondaryFade = (1 - shatter * 0.85) * alpha;
  if (secondaryFade > 0.04) {
    const secCoords = [
      { x: -120, z: 165, col: NEON_CYAN },
      { x: 25, z: 215, col: GEMINI_MAGENTA },
    ];
    for (let s = 0; s < secCoords.length; s++) {
      const sc = secCoords[s];
      const a3 = rotate3D(sc.x, yMin, sc.z, rx, ry, rz);
      const b3 = rotate3D(sc.x, yMax + 24, sc.z, rx, ry, rz);
      const pa = project3D(a3.x, a3.y, a3.z, cx, cy, focal, camZ);
      const pb = project3D(b3.x, b3.y, b3.z, cx, cy, focal, camZ);

      const sg = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
      sg.addColorStop(0.0, rgba(sc.col, 0.02 * secondaryFade));
      sg.addColorStop(0.5, rgba(sc.col, 0.28 * secondaryFade));
      sg.addColorStop(1.0, rgba(sc.col, 0.02 * secondaryFade));
      ctx.strokeStyle = sg;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Minimalist left-rail KV-cache / Attention Head dropout telemetry (`<= 38%` contrast, `12 -> 00`).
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
 * Main V5.4 Scene 5C renderer (`111.05s – 118.36s`):
 * Sparse Multi-Head Attention Matrix × Continuous C² Crane Orbit × 6-Stutter Attention Sink Collapse.
 */
export function renderVectorLatentSpaceScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < ATTENTION_START_T || t >= ATTENTION_END_T) return;

  const localT = t - ATTENTION_START_T;
  const cx = w * 0.5;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;

  const enterFade = smoothstep(ATTENTION_START_T, ATTENTION_START_T + 0.48, t);
  const prePlateFade = 1 - smoothstep(117.78, ATTENTION_PLATE_T, t);
  const postPlateMask = t > 118.24 ? 0 : 1;
  const masterAlpha = enterFade * prePlateFade * postPlateMask;

  // Pure jet-black obsidian darkroom void (seamless bridge out of Scene 5B)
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

  // === DECOUPLED CONTINUOUS C² CINEMA CAMERA (ZERO stair-step / ZERO "一退一顿"!) ===
  const u = clamp(localT / (ATTENTION_PLATE_T - ATTENTION_START_T), 0, 1);
  const uSmooth = easeInOutSine(u);

  const cy = lerp(h * 0.515, h * 0.495, uSmooth);
  // Subtle optical FOV breathing on real beats & stutters (camera position stays silky smooth!)
  const focal = 980 + bassDrive * 22 + stutterPulse * 18;
  // Unbroken continuous inertial pullback + rising crane + constant-momentum horizontal orbit
  const camZ = lerp(745, 1185, uSmooth);
  const rx = lerp(0.60, 0.30, uSmooth);
  const ry = lerp(-0.26, 0.32, u);
  const rz = Math.sin(u * Math.PI) * 0.042;
  const layerSpacing = 118;

  // 1. Subtle architectural gyro rings framing the darkroom space (<= 16% weight)
  const ringAlpha = lerp(0.10, 0.16, uSmooth) * masterAlpha;
  if (ringAlpha > 0.005) {
    drawImuGyroRings(ctx, cx, cy - 12, t, lerp(395, 465, uSmooth), ringAlpha, 0.45 + shatter * 0.35);
  }

  // 2. Active orthogonal layers (crisp downbeat drawer-pop, decoupled from camera)
  const activeLayers = [];
  for (let i = 0; i < LAYER_SPECS.length; i++) {
    const spec = LAYER_SPECS[i];
    const rawP = spec.id === 0 ? 1.0 : clamp((t - spec.popStart) / spec.popDur, 0, 1);
    const presence = spec.id === 0 ? 1.0 : easeOutExpo(rawP);
    if (presence <= 0.005) continue;
    const yOffset = spec.id * layerSpacing * presence;
    activeLayers.push({ spec, presence, yOffset });
  }

  // 3. Evaluate Attention Sink coordinate once (shared vertically across all layers)
  const centerEval = computeLayerAttentionPeaks(0, t, localT, leftHits, stutterPulse, shatter);

  // 4. Vertical Residual Stream laser threads piercing the Attention Sink & active columns
  drawResidualStreamPillars(
    ctx,
    activeLayers,
    centerEval.sinkX,
    centerEval.sinkZ,
    centerEval.sinkPresence,
    { rx, ry, rz },
    { cx, cy, focal, camZ },
    t,
    shatter,
    stutterPulse,
    masterAlpha
  );

  // 5. Render each active Sparse Multi-Head Attention Lattice
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let li = 0; li < activeLayers.length; li++) {
    const { spec, presence, yOffset } = activeLayers[li];
    const layerId = spec.id;
    const layerAlpha = masterAlpha * presence * spec.baseAlpha;
    if (layerAlpha <= 0.005) continue;

    const { cols, rows, rowStep, spanX, spanZ } = spec;
    const birthFlash = layerId !== 0 ? Math.sin(clamp(presence, 0, 1) * Math.PI) * 0.24 : 0;
    const { peaks } =
      layerId === 0
        ? centerEval
        : computeLayerAttentionPeaks(layerId, t, localT, leftHits, stutterPulse, shatter);

    // 5a. Crisp square matrix perimeter frame (makes the N×N matrix + causal lower-triangle mask instantly legible!)
    const hx = spanX * 0.5;
    const hz = spanZ * 0.5;
    const corners = [
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
    ];
    ctx.strokeStyle = rgba(PALETTE.starBlue, (layerId === 0 ? 0.26 : 0.15) * layerAlpha);
    ctx.lineWidth = layerId === 0 ? 0.95 : 0.65;
    ctx.beginPath();
    for (let ci = 0; ci < 4; ci++) {
      const rot = rotate3D(corners[ci][0], yOffset, corners[ci][1], rx, ry, rz);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
      if (ci === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();

    // 5b. Crisp sparse horizontal row guides (lower-triangle causal zone only)
    ctx.lineWidth = layerId === 0 ? 0.78 : 0.60;
    for (let r = 0; r < rows; r += rowStep) {
      const gz = (r / (rows - 1) - 0.5) * spanZ;
      const uQ = r / (rows - 1);
      const maxCausalCol = Math.min(cols - 1, Math.floor((uQ + 0.045) * (cols - 1)));
      if (maxCausalCol < 2) continue;

      ctx.strokeStyle = rgba(PALETTE.starBlue, (layerId === 0 ? 0.28 : 0.18 + birthFlash * 0.14) * layerAlpha);
      ctx.beginPath();
      for (let c = 0; c <= maxCausalCol; c += 2) {
        const gx = (c / (cols - 1) - 0.5) * spanX;
        const { gy } = sampleAttentionNode(gx, gz, r, c, cols, rows, layerId, peaks, t, bassDrive, shatter, stutterPulse);
        const rot = rotate3D(gx, yOffset + gy, gz, rx, ry, rz);
        const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
        if (c === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // 5c. Crisp Causal Mask Diagonal Boundary Hairline (`uK === uQ`)
    ctx.strokeStyle = rgba(NEON_CYAN, (layerId === 0 ? 0.42 : 0.24) * layerAlpha);
    ctx.lineWidth = layerId === 0 ? 1.15 : 0.78;
    ctx.beginPath();
    for (let d = 0; d <= 20; d++) {
      const frac = d / 20;
      const gx = (frac - 0.5) * spanX;
      const gz = (frac - 0.5) * spanZ;
      const rot = rotate3D(gx, yOffset + 2, gz, rx, ry, rz);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
      if (d === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();

    // 5d. Tight optical jewel halos strictly on sparse live Softmax peaks (zero muddy overlap!)
    for (let pi = 0; pi < peaks.length; pi++) {
      const pk = peaks[pi];
      if (pk.weight < 0.12) continue;
      const apexY = yOffset + Math.min(1.15, pk.weight) * (66 + bassDrive * 14);
      const rApex = rotate3D(pk.x, apexY, pk.z, rx, ry, rz);
      const pApex = project3D(rApex.x, rApex.y, rApex.z, cx, cy, focal, camZ);
      const haloR = (pk.isSink ? 38 : 30) * pApex.scale;
      stampGlow(ctx, pApex.x, pApex.y, haloR, pk.col, (pk.isSink ? 0.34 : 0.26) * Math.min(1, pk.weight) * layerAlpha, true);
      if (!pk.isSink) {
        drawStarSpark(ctx, pApex.x, pApex.y, 13 * pApex.scale, pk.col, 0.52 * Math.min(1, pk.weight) * layerAlpha, t * 0.4 + pi);
      }
    }

    // 5e. Sparse Matrix Nodes (85% crystalline sapphire-blue, 15% razor-sharp Softmax spikes + Q/K hairlines)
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
        } = sampleAttentionNode(gx, gz, r, c, cols, rows, layerId, peaks, t, bassDrive, shatter, stutterPulse);

        const rot = rotate3D(gx, yOffset + gy, gz, rx, ry, rz);
        const p = project3D(rot.x, rot.y, rot.z, cx, cy, focal, camZ);
        if (p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) continue;

        let col = PALETTE.starBlue;
        let dotAlpha = 0.58 + birthFlash * 0.24;
        let rad = 2.15 * p.scale;

        if (isMaskedFuture) {
          // Masked future token (j > i): readable quiet dark slate grid
          if ((r + c) % 2 !== 0) continue;
          col = '#2E4670';
          dotAlpha = 0.30;
          rad = 1.45 * p.scale;
        } else if (peakCore > 0.40) {
          // Blazing needle-sharp Softmax peak core
          col = isSinkHit && shatter > 0.72 ? PALETTE.alertRed : GEMINI_GOLD;
          dotAlpha = 0.86 + clamp((peakCore - 0.40) / 0.60, 0, 1) * 0.14;
          rad = (2.85 + Math.min(1.0, peakCore) * 1.55) * p.scale;
        } else if (excitation > 0.24) {
          // Sparse active attention skirt
          col = GEMINI_MAGENTA;
          dotAlpha = 0.66 + clamp((excitation - 0.24) / 0.52, 0, 1) * 0.32;
          rad = (2.40 + Math.min(1.0, excitation) * 1.25) * p.scale;
        } else if (crossBand > 0.18) {
          // Crisp Q-row / K-col indexing band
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

        // Upright precision vector needles strictly on top Softmax peaks (zero clutter!)
        if (!isMaskedFuture && peakCore > 0.32 && (c + r) % 2 === 0) {
          const whiskerLen = (Math.min(1.1, peakCore) * 32 + bassDrive * 8) * p.scale;
          const wCol = isSinkHit && shatter > 0.72 ? PALETTE.alertRed : PALETTE.warmDawnGold;
          ctx.strokeStyle = rgba(wCol, (0.58 + 0.32 * Math.min(1, peakCore)) * layerAlpha);
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x, p.y - whiskerLen);
          ctx.stroke();
        }
      }
    }
  }

  ctx.restore();

  // 6. Minimalist left-rail Attention Head dropout telemetry (`<= 38%` contrast)
  drawAttentionDropoutRail(ctx, h, t, liveHeads, masterAlpha);
}
