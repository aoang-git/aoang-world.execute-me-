/**
 * V5.0 Scene 5C (`01:51.05 – 01:58.36`, Act V: `111.05s – 118.36s`):
 * "Though you have left, you have left... you have left me in ISOLATION"
 *
 * Pure Hyperspace Neon Warp Speedlines × Cold-Gold Sweep Wipe × Channel Dropout Telemetry
 * - ZERO octagonal glass cage, ZERO 3D mocap floor, ZERO `rig3d` puppet!
 * - Seamlessly pulls out of Scene 5B's obsidian neon darkroom (`#04040A`), sending
 *   cyan (`#4CEEFF`), magenta (`#FF3E9D`), and gold (`#FFC94A`) perspective speedlines
 *   streaming cleanly outward from the center vanishing point into hyperspace void.
 * - Audio-locked to real FLAC bars (`BAR 60–63`: `111.31s`, `112.70s`, `114.54s`, `116.39s`,
 *   `117.77s` peak) and the 6 stutters of "you have left" (`111.10s + k * 1.08s`):
 *     * Cold-gold vertical optical erasure wipe glides cleanly across the screen.
 *     * Left-rail `link_ack` telemetry clicks off 2 channels per hit (`12/12 -> 00/12`).
 * - Hands off cleanly into the `117.92–118.24s` `NO_ACK` Register C flash plate.
 *
 * 100% pure deterministic function of `state.t` (zero `Math.random()`).
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  hash1D,
  lerp,
  smoothstep,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

const NEON_CYAN = '#4CEEFF';
const NEON_MAGENTA = '#FF3E9D';
const NEON_GOLD = '#FFC94A';

/**
 * Radial hyperspace neon speedlines streaming smoothly from the vanishing point (`cx, cy`).
 * Speed is steady and smooth (never multiplying `t` by a time-varying multiplier so zero phase whip!).
 */
function drawNeonWarpSpeedlines(ctx, w, h, t, beat, intensity, shatter, stutterPulse) {
  const cx = w * 0.5;
  const cy = h * 0.48;
  const bassDrive = beat.bass ?? beat.pulse ?? 0;
  const rmsDrive = beat.rms ?? 0.35;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft vanishing-point optical depth core
  stampGlow(ctx, cx, cy, 130 + bassDrive * 36, PALETTE.starBlue, 0.13 * intensity, true);
  stampGlow(
    ctx,
    cx,
    cy,
    58 + stutterPulse * 18 + rmsDrive * 16,
    shatter > 0.55 ? PALETTE.eyeMagenta : PALETTE.phosphorCyan,
    0.11 * intensity,
    true
  );

  const lanes = 32;
  const half = lanes / 2;
  const rInner = 46;
  const rOuter = 1180;
  const elapsed = t - 111.05;

  for (let i = 0; i < lanes; i++) {
    const side = i < half ? -1 : 1;
    const idx = i % half;
    const u = (idx + 0.5) / half - 0.5; // [-0.5, 0.5]
    const angle = u * 1.62;
    const dirX = side * Math.cos(angle * 0.56);
    const dirY = Math.sin(angle * 0.88);
    const norm = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / norm;
    const uy = dirY / norm;

    // Subtle radial perspective guide ray
    const guideCol = idx % 4 === 0 ? NEON_GOLD : PALETTE.starBlue;
    ctx.strokeStyle = rgba(guideCol, (0.08 + (idx % 3 === 0 ? 0.035 : 0)) * intensity);
    ctx.lineWidth = idx % 4 === 0 ? 0.9 : 0.65;
    ctx.beginPath();
    ctx.moveTo(cx + ux * rInner, cy + uy * rInner);
    ctx.lineTo(cx + ux * rOuter, cy + uy * rOuter);
    ctx.stroke();

    // Constant per-lane speed (no t * f(t) acceleration whip!)
    const speedBase = 1.05 + (idx % 5) * 0.18;
    for (let k = 0; k < 2; k++) {
      const seedOff = hash1D(i * 19 + k * 7, 733);
      const flow = (elapsed * speedBase + k * 0.5 + seedOff) % 1;
      const easedFlow = flow * flow;
      const dist = lerp(rInner, rOuter, easedFlow);
      const tailLen = dist * (0.14 + 0.05 * stutterPulse + 0.04 * bassDrive);

      const px = cx + ux * dist;
      const py = cy + uy * dist;
      const tx = cx + ux * Math.max(rInner, dist - tailLen);
      const ty = cy + uy * Math.max(rInner, dist - tailLen);

      const colorSlot = (i + k * 3) % 6;
      const col =
        colorSlot === 0
          ? NEON_GOLD
          : colorSlot === 1 || colorSlot === 4
            ? NEON_MAGENTA
            : NEON_CYAN;

      const edgeFade = smoothstep(0.0, 0.14, flow) * (1 - smoothstep(0.86, 1.0, flow));
      const alpha = (0.24 + 0.52 * flow + 0.14 * bassDrive) * edgeFade * intensity;
      if (alpha <= 0.01) continue;

      ctx.strokeStyle = rgba(col, alpha);
      ctx.lineWidth = 0.95 + flow * 1.75;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      if (flow > 0.22 && (i + k) % 2 === 0) {
        const sparkCol = col === NEON_CYAN ? PALETTE.phosphorCyan : col;
        stampGlow(ctx, px, py, 2.8 + flow * 3.4, sparkCol, alpha * 0.65, false);
      }
    }
  }

  ctx.restore();
}

/**
 * Cold-gold vertical sweep wipe beam synced smoothly to the 2-bar cadence (`111.05s – 117.92s`).
 */
function drawSweepWipeBeam(ctx, w, h, t, intensity) {
  if (t < 111.05 || t >= 117.92 || intensity <= 0.01) return;

  // Smooth, unhurried sweep locked to 1 full bar (`1.84615s` @ 130 BPM)
  const barDur = (60 / 130) * 4;
  const cycle = ((t - 111.05) % barDur) / barDur;
  const sweepU = easeInOutCubic(clamp(cycle * 1.08, 0, 1));
  const beamEnvelope = smoothstep(0.0, 0.08, cycle) * (1 - smoothstep(0.86, 0.98, cycle));
  if (beamEnvelope <= 0.01) return;

  const bx = lerp(-130, w + 130, sweepU);
  const alpha = intensity * beamEnvelope;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const grad = ctx.createLinearGradient(bx - 115, 0, bx + 18, 0);
  grad.addColorStop(0.0, 'rgba(255, 201, 74, 0)');
  grad.addColorStop(0.68, rgba(NEON_GOLD, 0.14 * alpha));
  grad.addColorStop(0.90, rgba(PALETTE.warmDawnGold, 0.34 * alpha));
  grad.addColorStop(0.98, rgba(PALETTE.silverWhite, 0.78 * alpha));
  grad.addColorStop(1.0, 'rgba(226, 238, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(bx - 115, 0, 133, h);

  ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.72 * alpha);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(bx, 0);
  ctx.lineTo(bx, h);
  ctx.stroke();

  ctx.strokeStyle = rgba(NEON_CYAN, 0.24 * alpha);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(bx - 7, 0);
  ctx.lineTo(bx - 7, h);
  ctx.stroke();

  ctx.restore();
}

/**
 * Minimalist left-rail channel dropout telemetry (`<= 40%` visual weight, `12 -> 00`).
 */
function drawIsolationTelemetryRail(ctx, h, t, liveChannels, alpha) {
  if (alpha <= 0.01) return;
  const stripFade = smoothstep(111.05, 111.55, t) * alpha;
  if (stripFade <= 0.01) return;

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const x0 = 56;
  const y0 = h * 0.28;
  const isZero = liveChannels === 0;

  ctx.fillStyle = rgba(isZero ? PALETTE.alertRed : PALETTE.silverWhite, 0.40 * stripFade);
  ctx.fillText(`link_ack // ${String(liveChannels).padStart(2, '0')}/12`, x0, y0 - 20);

  for (let ch = 0; ch < 12; ch++) {
    const alive = ch < liveChannels;
    const cyRow = y0 + ch * 19;
    ctx.fillStyle = alive
      ? rgba(NEON_CYAN, 0.42 * stripFade)
      : rgba(PALETTE.alertRed, 0.24 * stripFade);
    ctx.fillRect(x0, cyRow - 3, 9, 5);

    ctx.fillStyle = alive
      ? rgba(PALETTE.silverWhite, 0.36 * stripFade)
      : rgba(PALETTE.alertRed, 0.30 * stripFade);
    ctx.fillText(`ch_${String(ch).padStart(2, '0')}  ${alive ? 'ok' : 'timeout'}`, x0 + 16, cyRow);
  }

  ctx.restore();
}

/**
 * Main V5.0 Scene 5C renderer (`111.05s – 118.36s`).
 */
export function renderNeonWarpIsolationScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < 111.05 || t >= 118.36) return;

  const cx = w * 0.5;
  const cy = h * 0.48;
  const enterFade = smoothstep(111.05, 111.52, t);
  const prePlateFade = 1 - smoothstep(117.78, 117.92, t);
  const postPlateMask = t > 118.24 ? 0 : 1;
  const masterAlpha = enterFade * prePlateFade * postPlateMask;

  // Deep obsidian darkroom veil bridging seamlessly out of Scene 5B
  const voidCover = lerp(0.86, 0.48, smoothstep(111.05, 112.4, t));
  ctx.save();
  ctx.fillStyle = `rgba(4, 4, 10, ${voidCover.toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  if (masterAlpha <= 0.005) return;

  // 6 stutters of "you have left" (`111.10s + k * 1.08s`): 12 -> 00
  const stutterElapsed = t - 111.10;
  const leftHits = stutterElapsed >= 0 ? clamp(Math.floor(stutterElapsed / 1.08) + 1, 0, 6) : 0;
  const liveChannels = Math.max(0, 12 - leftHits * 2);
  const shatter = clamp(leftHits / 6, 0, 1);
  const stutterFrac = stutterElapsed >= 0 ? (stutterElapsed % 1.08) / 1.08 : 0;
  const stutterPulse = stutterElapsed >= 0 && t < 117.92 ? Math.exp(-stutterFrac * 4.5) : 0;

  // 1. Pure Hyperspace Neon Warp Speedlines (ZERO cage, ZERO floor, ZERO rig3d!)
  drawNeonWarpSpeedlines(ctx, w, h, t, beat, masterAlpha, shatter, stutterPulse);

  // 2. Smooth Bar-Synced Cold-Gold Optical Sweep Wipe
  drawSweepWipeBeam(ctx, w, h, t, masterAlpha);

  // 3. Subtle Vanishing-Point Glint during late isolation stutters
  if (shatter > 0.50 && masterAlpha > 0.05) {
    const alertPulse = 0.45 + 0.55 * stutterPulse;
    drawStarSpark(
      ctx,
      cx,
      cy,
      14 + shatter * 20 * alertPulse,
      shatter >= 0.99 ? PALETTE.alertRed : NEON_GOLD,
      0.34 * shatter * masterAlpha,
      (t - 111.05) * 0.55
    );
  }

  // 4. Minimalist Left-Rail Channel Dropout Telemetry (`<= 40%` visual weight)
  drawIsolationTelemetryRail(ctx, h, t, liveChannels, masterAlpha);
}
