/**
 * V5.0 Scene 5C (`01:51.05 – 01:58.36`, Act V: `111.05s – 118.36s`):
 * "Though you have left, you have left... you have left me in ISOLATION"
 *
 * Neon Warp Speedlines × Cold-Gold Sweep Wipe × Empty 3D Octagonal Glass Containment Cage
 * - Seamlessly pulls out of Scene 5B's obsidian neon darkroom (`#04040A`), sending
 *   cyan (`#4CEEFF`), magenta (`#FF3E9D`), and gold (`#FFC94A`) perspective speedlines
 *   streaking rapidly outward from the center vanishing point into hyperspace void.
 * - Synchronized with the 6 stutters of "you have left" (`111.10s + k * 1.08s`):
 *     * Cold-gold vertical optical erasure blade sweeps across the frame on each stutter.
 *     * Left-rail `link_ack` telemetry drops 2 channels per hit (`12/12 -> 00/12`).
 * - Center stage reveals the 3D mocap floor & an **EMPTY** octagonal glass containment cage
 *   (STRICTLY ZERO `rig3d` / ZERO humanoid puppet!) slowly orbited by a lonely camera as
 *   golden/cyan isolation stress cracks accumulate across the empty glass panels.
 * - Hands off cleanly into the `117.92–118.24s` `NO_ACK` Register C flash plate.
 *
 * 100% pure deterministic function of `state.t` (zero `Math.random()`, zero `rig3d.js` import).
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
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
import { drawMocapFloor3D, drawGlassContainmentDome3D } from './mocapStage.js';

const NEON_CYAN = '#4CEEFF';
const NEON_MAGENTA = '#FF3E9D';
const NEON_GOLD = '#FFC94A';

/**
 * Lightweight deterministic 3D perspective camera (matches `mocapStage.js` `.project(x, y, z)` contract
 * without importing the deprecated `rig3d.js` puppet module).
 */
function createLocalCamera3D({ pos, lookAt, focal = 940, cx = 960, cy = 540 }) {
  const fx = lookAt.x - pos.x;
  const fy = lookAt.y - pos.y;
  const fz = lookAt.z - pos.z;
  const fLen = Math.max(1e-6, Math.hypot(fx, fy, fz));
  const fwd = { x: fx / fLen, y: fy / fLen, z: fz / fLen };

  // right = normalize(fwd x worldUp(0, 1, 0))
  const rx = -fwd.z;
  const rz = fwd.x;
  const rLen = Math.max(1e-6, Math.hypot(rx, rz));
  const right = { x: rx / rLen, y: 0, z: rz / rLen };

  // up = right x fwd
  const up = {
    x: -right.z * fwd.y,
    y: right.z * fwd.x - right.x * fwd.z,
    z: right.x * fwd.y,
  };

  return {
    pos,
    fwd,
    right,
    up,
    focal,
    cx,
    cy,
    project(wx, wy, wz) {
      const dx = wx - pos.x;
      const dy = wy - pos.y;
      const dz = wz - pos.z;
      const vx = dx * right.x + dy * right.y + dz * right.z;
      const vy = dx * up.x + dy * up.y + dz * up.z;
      const vz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      const safeZ = Math.max(0.18, vz);
      const scale = focal / safeZ;
      return {
        x: cx + vx * scale,
        y: cy - vy * scale,
        z: vz,
        scale,
        visible: vz > 0.18,
      };
    },
  };
}

/**
 * Radial hyperspace neon speedlines streaming from the vanishing point (`cx, cy`).
 */
function drawNeonWarpSpeedlines(ctx, w, h, t, beat, intensity, shatter, stutterPulse) {
  const cx = w * 0.5;
  const cy = h * 0.48;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft vanishing-point optical core anchoring the perspective tunnel
  stampGlow(ctx, cx, cy, 125 + beat.pulse * 22, PALETTE.starBlue, 0.14 * intensity, true);
  stampGlow(ctx, cx, cy, 62 + stutterPulse * 18, shatter > 0.5 ? PALETTE.eyeMagenta : PALETTE.phosphorCyan, 0.12 * intensity, true);

  const lanes = 32;
  const half = lanes / 2;
  const rInner = 46;
  const rOuter = 1180;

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
    ctx.strokeStyle = rgba(guideCol, (0.075 + (idx % 3 === 0 ? 0.035 : 0)) * intensity);
    ctx.lineWidth = idx % 4 === 0 ? 0.9 : 0.65;
    ctx.beginPath();
    ctx.moveTo(cx + ux * rInner, cy + uy * rInner);
    ctx.lineTo(cx + ux * rOuter, cy + uy * rOuter);
    ctx.stroke();

    // 2 hyperspace neon streaks per lane pulling rapidly outward
    const speedBase = 1.08 + (idx % 5) * 0.21 + shatter * 0.35;
    for (let k = 0; k < 2; k++) {
      const seedOff = hash1D(i * 19 + k * 7, 733);
      const flow = ((t - 111.05) * speedBase + k * 0.5 + seedOff) % 1;
      const easedFlow = flow * flow;
      const dist = lerp(rInner, rOuter, easedFlow);
      const tailLen = dist * (0.14 + 0.07 * stutterPulse + 0.04 * beat.pulse);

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
      const alpha = (0.22 + 0.54 * flow + 0.12 * beat.pulse) * edgeFade * intensity;
      if (alpha <= 0.01) continue;

      ctx.strokeStyle = rgba(col, alpha);
      ctx.lineWidth = 0.95 + flow * 1.75;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Crisp luminous leading spark on primary streaks
      if (flow > 0.22 && (i + k) % 2 === 0) {
        const sparkCol = col === NEON_CYAN ? PALETTE.phosphorCyan : col;
        stampGlow(ctx, px, py, 2.8 + flow * 3.4, sparkCol, alpha * 0.65, false);
      }
    }
  }

  ctx.restore();
}

/**
 * Cold-gold vertical sweep wipe beam synced to the 6 stutters ("you have left").
 */
function drawSweepWipeBeam(ctx, w, h, t, intensity, stutterFrac) {
  if (t < 111.05 || t >= 117.92 || intensity <= 0.01) return;

  const sweepU = easeInOutCubic(clamp(stutterFrac * 1.12, 0, 1));
  const beamEnvelope = smoothstep(0.0, 0.06, stutterFrac) * (1 - smoothstep(0.88, 0.99, stutterFrac));
  if (beamEnvelope <= 0.01) return;

  const bx = lerp(-130, w + 130, sweepU);
  const alpha = intensity * beamEnvelope;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Trailing cold-gold erasure curtain
  const grad = ctx.createLinearGradient(bx - 115, 0, bx + 18, 0);
  grad.addColorStop(0.0, 'rgba(255, 201, 74, 0)');
  grad.addColorStop(0.68, rgba(NEON_GOLD, 0.14 * alpha));
  grad.addColorStop(0.90, rgba(PALETTE.warmDawnGold, 0.34 * alpha));
  grad.addColorStop(0.98, rgba(PALETTE.silverWhite, 0.78 * alpha));
  grad.addColorStop(1.0, 'rgba(226, 238, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(bx - 115, 0, 133, h);

  // Razor-sharp optical edge hairline
  ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.72 * alpha);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(bx, 0);
  ctx.lineTo(bx, h);
  ctx.stroke();

  // Subtle cyan chromatic fringe trailing just behind the blade
  ctx.strokeStyle = rgba(NEON_CYAN, 0.24 * alpha);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(bx - 7, 0);
  ctx.lineTo(bx - 7, h);
  ctx.stroke();

  ctx.restore();
}

/**
 * Additional deterministic glass stress-fracture webs on the empty octagonal cage panels.
 */
function drawEmptyCageStressCracks(ctx, cam, radius, curH, crackLevel, alpha, stutterPulse) {
  if (crackLevel <= 0.08 || alpha <= 0.01) return;

  const crackSites = [
    { angle: 0.32, yFrac: 0.56, col: NEON_GOLD, thresh: 0.12 },
    { angle: -0.58, yFrac: 0.42, col: NEON_CYAN, thresh: 0.34 },
    { angle: 1.15, yFrac: 0.68, col: NEON_GOLD, thresh: 0.56 },
    { angle: -1.35, yFrac: 0.34, col: NEON_MAGENTA, thresh: 0.74 },
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let s = 0; s < crackSites.length; s++) {
    const site = crackSites[s];
    const localLvl = smoothstep(site.thresh, Math.min(1.0, site.thresh + 0.38), crackLevel);
    if (localLvl <= 0.02) continue;

    const rAtY = lerp(radius, radius * 0.92, site.yFrac);
    const ox = Math.cos(site.angle) * rAtY;
    const oy = curH * site.yFrac;
    const oz = Math.sin(site.angle) * rAtY;
    const pOrigin = cam.project(ox, oy, oz);
    if (!pOrigin.visible) continue;

    // Tangent vector along the octagonal cylinder surface
    const tx = -Math.sin(site.angle);
    const tz = Math.cos(site.angle);

    const branchCount = 5;
    for (let b = 0; b < branchCount; b++) {
      const a = (b / branchCount) * TAU + hash1D(s * 31 + b * 7, 811) * 0.75;
      const len = (0.14 + hash1D(s * 17 + b * 13, 823) * 0.24) * localLvl;
      const du1 = Math.cos(a) * len * 0.55;
      const dy1 = Math.sin(a) * len * 0.55;
      const kink = (hash1D(s * 43 + b * 19, 829) - 0.5) * 0.12 * localLvl;
      const du2 = Math.cos(a + kink) * len;
      const dy2 = Math.sin(a + kink) * len;

      const p1 = cam.project(ox + tx * du1, oy + dy1, oz + tz * du1);
      const p2 = cam.project(ox + tx * du2, oy + dy2, oz + tz * du2);
      if (!p1.visible || !p2.visible) continue;

      ctx.strokeStyle = rgba(site.col, (0.48 + 0.25 * stutterPulse) * localLvl * alpha);
      ctx.lineWidth = b % 2 === 0 ? 1.15 : 0.75;
      ctx.beginPath();
      ctx.moveTo(pOrigin.x, pOrigin.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Subtle stress-point pinpoint glint
    const glintCol = site.col === NEON_CYAN ? PALETTE.phosphorCyan : site.col;
    stampGlow(ctx, pOrigin.x, pOrigin.y, 4.5 + stutterPulse * 3.5, glintCol, 0.55 * localLvl * alpha, false);
  }

  ctx.restore();
}

/**
 * Subtle center floor marker inside the empty cage emphasizing occupancy = 0 (no figure!).
 */
function drawEmptyCenterFootprint(ctx, cam, alpha, t, shatter) {
  if (alpha <= 0.01) return;
  const segs = 36;
  const rInner = 0.42;
  const pulse = 0.55 + 0.45 * Math.sin(t * 3.2);
  const col = shatter > 0.65 ? PALETTE.alertRed : PALETTE.phosphorCyan;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  ctx.strokeStyle = rgba(col, 0.22 * pulse * alpha);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TAU;
    const p = cam.project(Math.cos(a) * rInner, 0.005, Math.sin(a) * rInner);
    if (!p.visible) continue;
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  // Tiny center calibration cross on the empty floor
  const crossR = 0.16;
  const pX1 = cam.project(-crossR, 0.006, 0);
  const pX2 = cam.project(crossR, 0.006, 0);
  const pZ1 = cam.project(0, 0.006, -crossR);
  const pZ2 = cam.project(0, 0.006, crossR);
  if (pX1.visible && pX2.visible && pZ1.visible && pZ2.visible) {
    ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.26 * alpha);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(pX1.x, pX1.y);
    ctx.lineTo(pX2.x, pX2.y);
    ctx.moveTo(pZ1.x, pZ1.y);
    ctx.lineTo(pZ2.x, pZ2.y);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Subtle left-rail telemetry (`<= 40%` visual weight) showing the 6 stutter channel drops `12 -> 00`.
 */
function drawIsolationTelemetryRail(ctx, h, t, liveChannels, crackLevel, alpha) {
  if (alpha <= 0.01) return;
  const stripFade = smoothstep(111.05, 111.55, t) * alpha;
  if (stripFade <= 0.01) return;

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const x0 = 56;
  const y0 = h * 0.27;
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

  // Minimalist occupancy & containment stress readout below the channel list
  const footY = y0 + 12 * 19 + 14;
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.34 * stripFade);
  ctx.fillText('cage.occupancy: 0', x0, footY);
  ctx.fillStyle = rgba(crackLevel > 0.5 ? NEON_GOLD : PALETTE.silverWhite, 0.36 * stripFade);
  ctx.fillText(`glass.stress:   ${String(Math.round(crackLevel * 100)).padStart(2, '0')}%`, x0, footY + 18);

  ctx.restore();
}

/**
 * Main V5.0 Scene 5C renderer (`111.05s – 118.36s`).
 */
export function renderNeonWarpIsolationScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < 111.05 || t >= 118.36) return;

  const cx = w * 0.5;
  const enterFade = smoothstep(111.05, 111.52, t);
  const prePlateFade = 1 - smoothstep(117.78, 117.92, t);
  // 118.24–118.36s post-plate micro dark buffer before Scene 6A
  const postPlateMask = t > 118.24 ? 0 : 1;
  const masterAlpha = enterFade * prePlateFade * postPlateMask;

  // Deep obsidian void veil bridging seamlessly out of Scene 5B's `#04040A` darkroom
  const voidCover = lerp(0.86, 0.42, smoothstep(111.05, 112.4, t));
  ctx.save();
  ctx.fillStyle = `rgba(4, 4, 10, ${voidCover.toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  if (masterAlpha <= 0.005) return;

  // 6 stutters of "you have left" (`111.10s + k * 1.08s`): 12 -> 10 -> 8 -> 6 -> 4 -> 2 -> 0
  const stutterElapsed = t - 111.10;
  const leftHits = stutterElapsed >= 0 ? clamp(Math.floor(stutterElapsed / 1.08) + 1, 0, 6) : 0;
  const liveChannels = Math.max(0, 12 - leftHits * 2);
  const shatter = clamp(leftHits / 6, 0, 1);
  const stutterFrac = stutterElapsed >= 0 ? (stutterElapsed % 1.08) / 1.08 : 0;
  const stutterPulse = stutterElapsed >= 0 && t < 117.92 ? Math.exp(-stutterFrac * 4.5) : 0;

  // 1. Hyperspace Neon Warp Speedlines radiating from center vanishing point
  drawNeonWarpSpeedlines(ctx, w, h, t, beat, masterAlpha, shatter, stutterPulse);

  // 2. 3D Mocap Floor + Strictly EMPTY Octagonal Glass Containment Cage
  const cageRise = smoothstep(111.20, 112.40, t);
  const floorReveal = smoothstep(111.10, 111.90, t) * masterAlpha;
  const crackLevel = clamp(smoothstep(112.50, 117.80, t) + stutterPulse * 0.05 * shatter, 0, 1);

  const localT = t - 111.05;
  const camAngle = localT * 0.165;
  const camDist = lerp(4.22, 3.68, smoothstep(111.05, 117.80, t));
  const cam = createLocalCamera3D({
    pos: {
      x: Math.sin(camAngle) * camDist,
      y: 1.46 + Math.sin(localT * 0.42) * 0.04,
      z: Math.cos(camAngle) * camDist,
    },
    lookAt: { x: 0, y: 0.96, z: 0 },
    focal: 940,
    cx,
    cy: h * 0.53,
  });

  if (floorReveal > 0.01) {
    drawMocapFloor3D(ctx, cam, {
      reveal: floorReveal * 0.86,
      extentX: 5,
      extentZ: 5,
      highlightRadius: 1.42,
    });
    drawEmptyCenterFootprint(ctx, cam, floorReveal, t, shatter);
  }

  if (cageRise > 0.01) {
    const cageHeight = 2.15;
    const cageRadius = 1.38;
    const curH = cageHeight * easeOutCubic(cageRise);

    drawGlassContainmentDome3D(ctx, cam, {
      rise: cageRise,
      alpha: masterAlpha * 0.94,
      radius: cageRadius,
      height: cageHeight,
      crackLevel,
      tintHex: crackLevel > 0.48 ? PALETTE.warmDawnGold : PALETTE.phosphorCyan,
    });

    drawEmptyCageStressCracks(ctx, cam, cageRadius, curH, crackLevel, masterAlpha, stutterPulse);
  }

  // 3. Cold-Gold Vertical Sweep Wipe Beam (synced to every stutter)
  drawSweepWipeBeam(ctx, w, h, t, masterAlpha, stutterFrac);

  // 4. Subtle Isolation Alert Micro-Star on final stutters (empty center glint)
  if (shatter > 0.45 && masterAlpha > 0.05) {
    const pCenter = cam.project(0, 0.96, 0);
    if (pCenter.visible) {
      const alertPulse = 0.45 + 0.55 * stutterPulse;
      drawStarSpark(
        ctx,
        pCenter.x,
        pCenter.y,
        16 + shatter * 22 * alertPulse,
        shatter >= 0.99 ? PALETTE.alertRed : NEON_GOLD,
        0.38 * shatter * masterAlpha,
        localT * 0.9
      );
    }
  }

  // 5. Minimalist Left-Rail Channel Dropout Telemetry (`<= 40%` visual weight)
  drawIsolationTelemetryRail(ctx, h, t, liveChannels, crackLevel, masterAlpha);
}
