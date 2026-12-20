/**
 * V7.0 Scene 5C (`01:51.05 – 01:58.36`) & Scene 6A `ISOLATION` Punch-Through Bridge (`118.36s – 119.55s`):
 * "Though you have left, you have left ... you have left me in ISOLATION" -> "If I can erase all the pointless FRAGMENTS"
 *
 * V7.0 Hong Kong Cantilevered Neon Canyon Architecture:
 * 1. Monumental Cantilevered Depth Staging (`z = -15.5m .. -81.5m`, `ISOLATION` at `-98.0m`):
 *    - 6 oversized physical bent-glass neon signs (`1.45m–1.95m` tall) cantilevered inward from the left/right
 *      24.4m tall 42U monolith walls on dark anodized steel support trusses.
 *    - Strict painter's order (far -> near) creates authentic physical occlusion & dramatic lens-grazing parallax.
 *    - Restrained single-lead illumination: only the current beat's giant cantilevered sign blazes full-bright
 *      while the previous sign decays to dark smoked glass and whips past the lens edges; upcoming signs wait
 *      as low-contrast dark glass & steel truss silhouettes.
 * 2. Low-Angle Upward Canyon Camera (`pitch +3.0°..+4.5°`, `posZ: 0 -> -83.2m`):
 *    - Beat-locked `easeOutExpo` forward plunge pulses whip each passed sign dramatically off the left/right edges.
 *    - Restrained chase-light yaw (`±4.2°..±5.8°`) + banking roll (`±2.0°..±2.8°`) with underdamped spring arrival.
 *    - At `116.92s`, Sign 6 whips past the lens, instantly clearing the canyon to reveal lone monumental `ISOLATION`
 *      (`z = -98.0m`) and the distant needle-point magenta beacon star.
 * 3. Two-Stage Ignition Handoff & Early `ISOLATION` Punch-Through (`117.15s – 119.45s`):
 *    - `117.15s`: `ISOLATION` strikes ON with damped recoil hold (`~0.35s`).
 *    - `117.35–118.32s`: Stage 1 Near-Field Power-On wraps near 42U walls in restrained cold cyan/blue (~20% lum).
 *    - `118.36–118.85s`: Brief 0.49s camera escort while Stage 2 Near-to-Far Ignition Wave roars down the corridor.
 *    - `118.85–119.45s`: Accelerated hyperspeed punch-through clears `ISOLATION` completely before `FRAGMENTS`!
 *
 * 100% deterministic pure function of `state.t` & `state.beat`.
 */

import { FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  easeInOutCubic,
  easeOutExpo,
  hash1D,
  lerp,
  smoothstep,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import {
  createHallCamera,
  drawArchitecturalDarkCorridor,
} from './darkCorridorHall.js';
import {
  computeCumulativeSignState,
  drawHandcraftedNeonSign3D,
} from './handcraftedNeonSign.js';
import {
  CORRIDOR_START_T,
  getServerCorridorCameraPose,
  renderServerCorridorPreIgnition,
} from './serverCorridorGL.js';
import {
  BASE_FOCAL,
  GAS_KEYS,
  SIGN_CX,
  SIGN_CY,
  SWEET_DIST,
  buildOrbitCamera,
  buildSculptureFromLineart,
  drawBatchedGasGroup,
  drawMatrixFloorReflections,
} from './neonAnamorphicCat.js';

const DEG = Math.PI / 180;

export const ISOLATION_START_T = 111.05;
export const ISOLATION_END_T = 118.36;
export const ISOLATION_ESCORT_END_T = 119.55;

// Exact audio-calibrated 130 BPM timestamps
const STUTTER_TIMES = Object.freeze([111.08, 112.00, 112.92, 113.85, 114.77, 115.69]);
const ALL_TRIP_T = 116.92;              // Sign 6 whips past lens -> canyon clears!
const ISOLATION_HIT_T = 117.15;         // Exact vocal downbeat of "I-SO-LA-TION"
const POWER_ON_START_T = 117.35;        // Stage 1 near-field 42U server wall ballast wrap
const ISOLATION_PUNCH_START_T = 118.85; // V7.0: 0.75s earlier punch-through!
const ISOLATION_PUNCH_END_T = 119.45;

// Scene 6A exact V7.0 entry pose at t = 118.36s (shared invariant -> 0.0px handoff jump!)
const ENTRY_6A_POS_X = -6.80;
const ENTRY_6A_YAW_DEG = 12.5;
const ENTRY_6A_ROLL_DEG = -10.0;
const ENTRY_6A_FOV_DEG = 62.0;

// 6 Monumental Hong Kong Cantilevered Bent-Glass Neon Signs staggered deep along `-Z` (`-15.5m .. -81.5m`)
const GALLERY_SIGNS = Object.freeze([
  {
    text: 'Though you have left',
    style: 'script_tube',
    color: '#FF70A8',
    coreColor: '#FFF0F6',
    bloomColor: '#E83A8A',
    letterSpacing: 0.02,
    x: -6.25,
    y: 5.95, // High upper-left cantilever -> 100% ZERO overlap with center cat ears & ahoge!
    z: -15.5,
    textHeightM: 1.24,
    tiltDeg: -5.5,
    side: -1,
    seed: 101,
    drawReflection: false,
  },
  {
    text: 'You have left',
    style: 'boxed_tube',
    color: '#FF3E9D',
    coreColor: '#FFEBF5',
    bloomColor: '#C83BFF',
    letterSpacing: 0.06,
    x: 6.45,
    y: 3.75, // Cantilevered cleanly right of the fading cat eyes & hair star (zero overlap!)
    z: -27.5,
    textHeightM: 1.50,
    tiltDeg: 3.6,
    side: 1,
    seed: 207,
    drawReflection: false,
  },
  {
    text: 'You have\nleft', // Compact 2-line vertical boxed neon frame for horizontal/vertical silhouette contrast!
    style: 'boxed_tube',
    color: '#4CEEFF',
    coreColor: '#EEFDFF',
    bloomColor: '#2E96FF',
    letterSpacing: 0.07,
    x: -4.25,
    y: -0.80,
    z: -40.5,
    textHeightM: 1.75,
    tiltDeg: 4.5,
    side: -1,
    seed: 313,
    drawReflection: true,
    reflectionStrength: 0.24,
  },
  {
    text: 'You have left',
    style: 'script_tube',
    color: '#FFC94A',
    coreColor: '#FFF9E2',
    bloomColor: '#FF8A28',
    letterSpacing: 0.02,
    x: 4.05,
    y: 4.20,
    z: -54.0,
    textHeightM: 1.85,
    tiltDeg: -5.2,
    side: 1,
    seed: 419,
    drawReflection: false,
  },
  {
    text: 'You have left',
    style: 'hollow_tube',
    color: '#B66CFF',
    coreColor: '#F6EEFF',
    bloomColor: '#6B4DFF',
    letterSpacing: 0.06,
    x: -4.15,
    y: 1.40,
    z: -68.0,
    textHeightM: 1.95,
    tiltDeg: -4.0,
    side: -1,
    seed: 523,
    drawReflection: false,
  },
  {
    text: 'You have left me in',
    style: 'script_tube',
    color: '#FFD8EE',
    coreColor: '#FFFFFF',
    bloomColor: '#FF58A6',
    letterSpacing: 0.02,
    x: 3.65,
    y: -1.60,
    z: -81.5,
    textHeightM: 1.85,
    tiltDeg: -2.8,
    side: 1,
    seed: 631,
    drawReflection: true,
    reflectionStrength: 0.28,
  },
]);

const ISOLATION_WORLD_Z = -98.0;

// Beat-locked low-angle canyon plunge keyframes (`posZ: 0 -> -84.2m`, `pitch: +3.0°..+4.5°`)
const CAMERA_BEATS = Object.freeze([
  { t: 111.05, posX: 0.00, posY: -0.35, posZ: 0.0,   yawDeg: 0.0,  pitchDeg: 2.2, rollDeg: 0.0,  fovDeg: 64.0 },
  { t: 111.08, posX: -0.65, posY: -0.70, posZ: -2.2, yawDeg: -4.4, pitchDeg: 4.2, rollDeg: -2.2, fovDeg: 64.5 },
  { t: 112.00, posX: 0.72,  posY: -0.82, posZ: -14.2, yawDeg: 5.2,  pitchDeg: 3.8, rollDeg: 2.5,  fovDeg: 65.5 },
  { t: 112.92, posX: -0.78, posY: -0.95, posZ: -27.2, yawDeg: -5.4, pitchDeg: 3.2, rollDeg: -2.6, fovDeg: 66.5 },
  { t: 113.85, posX: 0.74,  posY: -0.80, posZ: -40.6, yawDeg: 5.0,  pitchDeg: 4.3, rollDeg: 2.4,  fovDeg: 67.5 },
  { t: 114.77, posX: -0.70, posY: -0.88, posZ: -54.5, yawDeg: -4.8, pitchDeg: 3.6, rollDeg: -2.3, fovDeg: 68.5 },
  { t: 115.69, posX: 0.55,  posY: -0.92, posZ: -68.2, yawDeg: 4.2,  pitchDeg: 3.0, rollDeg: 2.0,  fovDeg: 69.5 },
  { t: 116.62, posX: 0.00,  posY: -0.35, posZ: -84.2, yawDeg: 0.0,  pitchDeg: 1.4, rollDeg: 0.0,  fovDeg: 66.0 },
]);

function whipSpringEase(u) {
  const x = clamp(u, 0, 1);
  const base = 1 - Math.pow(1 - x, 4.2);
  const overshoot = Math.sin(x * Math.PI * 1.45) * Math.exp(-x * 4.5) * 0.09;
  return base + overshoot;
}

/**
 * Evaluate Scene 5C low-angle cantilevered canyon camera -> converges pixel-exact onto Scene 6A V7.0 entry at 118.36s!
 */
function computeIsolationCameraPose(t, lt) {
  let posX = 0;
  let posY = -0.35;
  let posZ = 0;
  let yawDeg = 0;
  let pitchDeg = 2.2;
  let rollDeg = 0;
  let fovDeg = 64.0;

  if (t < ISOLATION_HIT_T) {
    let idx = 0;
    for (let i = 1; i < CAMERA_BEATS.length; i++) {
      if (t >= CAMERA_BEATS[i].t) idx = i;
    }
    const cur = CAMERA_BEATS[idx];
    const prev = idx > 0 ? CAMERA_BEATS[idx - 1] : cur;
    const dt = Math.max(0, t - cur.t);
    const nextT = idx < CAMERA_BEATS.length - 1 ? CAMERA_BEATS[idx + 1].t : ISOLATION_HIT_T;
    const segDur = Math.max(0.18, nextT - cur.t);
    const transDur = idx === 7 ? 0.18 : 0.34;

    // Chase-light yaw/roll/lateral spring with slight underdamped overshoot
    const wAngles = idx === 0 ? 1 : whipSpringEase(dt / transDur);
    // Forward Z plunge uses easeOutExpo beat surge + continuous forward cruise so passed signs whip past lens!
    const zFrac = clamp(dt / segDur, 0, 1);
    const zPulse = idx === 0 ? 0 : easeOutExpo(clamp(dt / (idx === 7 ? 0.28 : 0.48), 0, 1)) * 0.68 + zFrac * 0.32;

    posX = lerp(prev.posX, cur.posX, wAngles);
    posY = lerp(prev.posY, cur.posY, wAngles);
    posZ = idx === 0 ? 0 : lerp(prev.posZ, cur.posZ, clamp(zPulse, 0, 1));
    yawDeg = lerp(prev.yawDeg, cur.yawDeg, wAngles);
    pitchDeg = lerp(prev.pitchDeg, cur.pitchDeg, wAngles);
    rollDeg = lerp(prev.rollDeg, cur.rollDeg, wAngles);
    fovDeg = lerp(prev.fovDeg, cur.fovDeg, wAngles);

    // Subtle living camera breath (never dead-static!)
    posY += Math.sin(lt * 1.6) * 0.055;
    rollDeg += Math.sin(lt * 1.2) * 0.16;

    // Final canyon acceleration & micro-voltage tremor just before Sign 6 clears at 116.92s
    if (t >= 116.20 && t < ALL_TRIP_T) {
      const stutterP = smoothstep(116.20, 116.85, t);
      const jitter = (hash1D(Math.floor(t * 48), 811) - 0.5) * 0.55 * stutterP;
      rollDeg += jitter;
      fovDeg += stutterP * 1.5;
    }
  } else {
    // 117.15s – 118.36s:
    // 117.15–117.50s (~0.35s): Damped recoil hold as ISOLATION explodes ON at z = -98.0m
    // 117.50–118.36s: Smooth banking glide onto Scene 6A exact V7.0 left-wall skim entry pose!
    const dtIso = t - ISOLATION_HIT_T;
    const isoBurst = whipSpringEase(dtIso / 0.22);
    const isoFov = lerp(66.0, 71.5, isoBurst);
    const isoPosZ = lerp(-84.2, -83.4, isoBurst); // crisp 0.8m recoil kickback
    const isoRoll = Math.exp(-dtIso * 8.5) * Math.sin(dtIso * 22.0) * 1.1;

    const glideTo6A = easeInOutCubic(smoothstep(117.48, ISOLATION_END_T, t));
    posX = lerp(0.0, ENTRY_6A_POS_X, glideTo6A);
    posY = lerp(-0.35, 0.0, glideTo6A);
    posZ = lerp(isoPosZ, -84.2, glideTo6A);
    yawDeg = lerp(0.0, ENTRY_6A_YAW_DEG, glideTo6A);
    pitchDeg = lerp(1.4, 0.0, glideTo6A);
    rollDeg = lerp(isoRoll, ENTRY_6A_ROLL_DEG, glideTo6A);
    fovDeg = lerp(isoFov, ENTRY_6A_FOV_DEG, glideTo6A);
  }

  return { posX, posY, posZ, yawDeg, pitchDeg, rollDeg, fovDeg };
}

function getTubeTripStage(tube, index) {
  if (tube.gas === 'magenta') return 4;
  if (tube.gas === 'gold') return 3;
  if (tube.gas === 'cyan') return 2;
  if (tube.gas === 'rose') return 1;
  return index % 2 === 0 ? 0 : 1;
}

const PORTRAIT_TRIP_TIMES = Object.freeze([111.10, 111.96, 112.44, 112.88, 113.32]);

function computeIsolationTubeStates(t, beat, sculpture) {
  const { tubes } = sculpture;
  const states = new Array(tubes.length);
  let activeCount = 0;
  let totalGlow = 0;

  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const stage = getTubeTripStage(tube, i);
    const jitter = (hash1D(i, 419) - 0.5) * 0.10;
    const tripT = PORTRAIT_TRIP_TIMES[stage] + jitter;

    let glow = 0;
    let spark = 0;
    if (t < tripT) {
      const hum = 0.96 + 0.04 * Math.sin(t * 90 + i * 1.7);
      const preWarn = smoothstep(tripT - 0.18, tripT, t);
      const warnFlicker = preWarn > 0.05 && hash1D(i + Math.floor(t * 40), 733) < preWarn * 0.42 ? 0.30 : 1.0;
      glow = (0.98 + beat.pulse * 0.06) * hum * warnFlicker;
    } else {
      const dt = t - tripT;
      const decayTau = stage >= 3 ? (stage === 4 ? 0.24 : 0.18) : 0.11;
      const decay = Math.exp(-dt / decayTau);
      glow = decay > 0.018 ? decay * 0.90 : 0;
      if (dt < 0.04) spark = (1 - dt / 0.04) * 0.6;
    }

    const cleanCutoff = 1 - smoothstep(113.45, 113.85, t);
    glow *= cleanCutoff;

    if (glow > 0.03) activeCount++;
    totalGlow += glow;
    states[i] = { glow, sweep: 1, spark };
  }

  return { states, activeCount, totalGlow };
}

function drawIsolationTelemetry(ctx, w, t, activeCount, totalCount, activeSignIdx, powerOn) {
  const fadeOut = 1 - smoothstep(117.75, 118.28, t);
  if (fadeOut <= 0.01) return;

  const neutral = '#B8C8E6';
  const muted = '#7B88A6';
  const cyan = '#6AE8FF';
  const mag = '#F47BB8';

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  const lx = 42;
  let ly = 260;
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(neutral, 0.34 * fadeOut);
  ctx.fillText(`MATRIX_BUS   ${activeCount > 0 ? 'DROP // BREAKER' : '0.0kV // OPEN'}`, lx, ly);
  ly += 20;
  ctx.fillStyle = rgba(activeCount > 12 ? cyan : mag, 0.46 * fadeOut);
  ctx.fillText(`PORTRAIT_CH  ${String(activeCount).padStart(3, '0')}/${totalCount}`, lx, ly);
  ly += 20;
  ctx.fillStyle = rgba(muted, 0.34 * fadeOut);
  const bankStr = activeSignIdx >= 0 ? `GATE_0${activeSignIdx + 1}/06  ACTIVE` : t >= ALL_TRIP_T ? 'GATE_00/06  CLEAR' : 'GATE_00/06  IDLE';
  ctx.fillText(`CANYON_BUS   ${bankStr}`, lx, ly);

  const rx = w - 42;
  let ry = 260;
  ctx.textAlign = 'right';
  const modeStr =
    powerOn > 0.05
      ? 'HALL_BUS     42U // STAGE_1'
      : t >= ISOLATION_HIT_T
        ? 'STATE        ISOLATION'
        : t >= ALL_TRIP_T
          ? 'STATE        CLEAR_AXIS'
          : 'STATE        CANYON_RUN';
  ctx.fillStyle = rgba(powerOn > 0.05 || t >= ISOLATION_HIT_T ? cyan : mag, 0.48 * fadeOut);
  ctx.fillText(modeStr, rx, ry);
  ry += 20;
  ctx.fillStyle = rgba(muted, 0.34 * fadeOut);
  ctx.fillText('ACK_WAIT     TIMEOUT', rx, ry);

  ctx.restore();
}

/**
 * Helper: compute world-space center `(wx, wy, wz)` along a camera's forward gaze ray at `dist` meters.
 */
function pointAlongCameraRay(camPose, dist, yOffset = 0.20) {
  const cy = Math.cos(camPose.yawRad);
  const sy = Math.sin(camPose.yawRad);
  const cp = Math.cos(camPose.pitchRad);
  const sp = Math.sin(camPose.pitchRad);
  return {
    x: camPose.posX - sy * cp * dist,
    y: camPose.posY + sp * dist + yOffset,
    z: (camPose.posZ || 0) - cy * cp * dist,
  };
}

/**
 * Main Scene 5C Renderer (`111.05s – 118.36s`)
 */
export function renderNeonIsolationCorridorScene(ctx, state) {
  const { w, h, t, beat, assets } = state;

  const lt = clamp(t - ISOLATION_START_T, 0, ISOLATION_END_T - ISOLATION_START_T);
  const sculpture = buildSculptureFromLineart(assets?.neon_cat_lineart || null);
  const { tubes, totalCount } = sculpture;
  const { states: tubeStates, activeCount, totalGlow } = computeIsolationTubeStates(t, beat, sculpture);

  const camPose = computeIsolationCameraPose(t, lt);

  // V7.0 Two-Stage Ignition Progress:
  // Stage 1 (`117.35s – 118.32s`): `powerOn` ramps `0.0 -> 0.45` (near-field ballast wrap around lens!)
  // Stage 2 (`118.32s – 119.10s`): `powerOn` surges `0.45 -> 1.0` (high-energy near-to-far wave!)
  const stage1P = smoothstep(POWER_ON_START_T, 118.32, t) * 0.45;
  const stage2Pre = smoothstep(118.32, 119.10, t) * 0.55;
  const powerOnProgress = clamp(stage1P + stage2Pre, 0, 1);

  const hallCam = createHallCamera({
    w,
    h,
    posX: camPose.posX,
    posY: camPose.posY,
    posZ: camPose.posZ,
    yawRad: camPose.yawDeg * DEG,
    pitchRad: camPose.pitchDeg * DEG,
    rollRad: camPose.rollDeg * DEG,
    fovDeg: camPose.fovDeg,
    cx: w * 0.5,
    cy: h * 0.5,
  });

  // Evaluate RESTRAINED SINGLE-LEAD lighting for all 6 giant cantilevered signs:
  // Only the active beat's sign blazes 100%; previous sign decays quickly (`dimLevel = 0.08`) into dark glass
  // as it whips off the lens edge; upcoming signs remain low-contrast dark silhouettes for depth!
  const signStates = new Array(GALLERY_SIGNS.length);
  const localLights = [];
  let leftGlow = 0;
  let leftCol = '#FF3E9D';
  let rightGlow = 0;
  let rightCol = '#4CEEFF';
  let activeSignIdx = -1;

  for (let k = 0; k < GALLERY_SIGNS.length; k++) {
    const sp = GALLERY_SIGNS[k];
    const onT = STUTTER_TIMES[k];
    const nextT = k < GALLERY_SIGNS.length - 1 ? STUTTER_TIMES[k + 1] : ALL_TRIP_T;
    const st = computeCumulativeSignState(t, onT, nextT, nextT + 0.14, 0.10, sp.seed, 0.14);
    const ignitionAge = t >= onT ? t - onT : -1;
    signStates[k] = { lit: st.lit, spark: st.spark, isLead: st.isLead, ignitionAge };

    if (st.isLead && st.lit > 0.25) activeSignIdx = k;
    if (st.lit > 0.05) {
      localLights.push({ side: sp.side, wz: sp.z, col: sp.color, intensity: st.lit * 1.15, radius: 18.0 });
      if (sp.side < 0 && st.lit > leftGlow) {
        leftGlow = st.lit;
        leftCol = sp.color;
      } else if (sp.side > 0 && st.lit > rightGlow) {
        rightGlow = st.lit;
        rightCol = sp.color;
      }
    }
  }

  // Monumental `ISOLATION` ignites at 117.15s and stays lit across 118.36s into Scene 6A early punch-through!
  const isoState = computeCumulativeSignState(t, ISOLATION_HIT_T, 9999, 9999, 1.0, 907);
  const isoIgnitionAge = t >= ISOLATION_HIT_T ? t - ISOLATION_HIT_T : -1;
  if (isoState.lit > 0.04) {
    localLights.push({ side: 0, wz: ISOLATION_WORLD_Z, col: '#3CE8FF', intensity: isoState.lit * 1.2, radius: 26.0 });
  }

  ctx.save();

  // 1. Pure Darkroom Void
  ctx.fillStyle = '#04040A';
  ctx.fillRect(0, 0, w, h);

  // 2. Shared Exact-Height 24.4m 42U Monolith Corridor Architecture (`HALL_HALF_HEIGHT = 12.2` matching 6A!)
  const portraitPower = clamp(totalGlow * 0.024, 0, 0.72);
  const darkHallFade = 1 - smoothstep(118.05, 118.36, t);
  if (darkHallFade > 0.01) {
    drawArchitecturalDarkCorridor(ctx, hallCam, {
      t,
      alpha: darkHallFade,
      leftLight: {
        col: isoState.lit > 0.25 ? '#3CE8FF' : leftGlow > 0.08 ? leftCol : '#FF3E9D',
        intensity: clamp(portraitPower * 0.50 + leftGlow * 0.78 + isoState.lit * 0.65, 0.14, 1.0),
      },
      rightLight: {
        col: isoState.lit > 0.25 ? '#3CE8FF' : rightGlow > 0.08 ? rightCol : '#4CEEFF',
        intensity: clamp(portraitPower * 0.50 + rightGlow * 0.78 + isoState.lit * 0.65, 0.14, 1.0),
      },
      centerLight: {
        col: isoState.lit > 0.2 ? '#3CE8FF' : '#B46BFF',
        intensity: clamp(portraitPower * 0.55 + Math.max(leftGlow, rightGlow) * 0.45 + isoState.lit * 0.85, 0.15, 1.0),
      },
      localLights,
      rackVisibility: 0.90,
      powerOnProgress: 0,
      travelOffsetZ: -camPose.posZ, // Locks 42U rack bays physically in world space as camera plunges -83m!
      drawFloorGrid: true,
    });
  }

  // 2b. REAL WebGL2 42U Server Walls Stage-1 Near-Field Ignition Wrap (`117.35s – 118.36s`)
  if (powerOnProgress > 0.004) {
    const dtPre = t - CORRIDOR_START_T;
    const preTravel = dtPre * (0.38 * 54.0) * 0.55;
    renderServerCorridorPreIgnition(ctx, state, {
      powerOnProgress,
      travelOverride: preTravel,
      alpha: smoothstep(117.35, 117.65, t),
      camOverride: {
        posX: camPose.posX,
        posY: camPose.posY,
        pitch: camPose.pitchDeg * DEG,
        yaw: camPose.yawDeg * DEG,
        roll: camPose.rollDeg * DEG,
        fov: camPose.fovDeg,
        flareIntensity: 0.06 * smoothstep(117.35, 118.36, t),
        flareScale: 0.18,
      },
    });
  }

  // 3. Vanishing-Point Needle-Point Magenta Beacon Star (`113.35s -> 118.36s`)
  const starEmergence = smoothstep(113.35, 114.15, t);
  if (starEmergence > 0.01) {
    const vp = hallCam.project(0, 0, camPose.posZ - 244.0);
    const sx = vp ? vp.x : w * 0.5;
    const sy = vp ? vp.y : h * 0.5;
    const isoDim = 1 - isoState.lit * 0.48;
    const starAlpha = starEmergence * isoDim * (1 - smoothstep(117.95, 118.34, t)) * 0.58;
    const starR = 13 + beat.pulse * 4.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, sx, sy, starR * 2.4, '#FF3E9D', 0.22 * starAlpha, true);
    drawStarSpark(ctx, sx, sy, starR, '#FF3E9D', 0.72 * starAlpha, 0);
    drawStarSpark(ctx, sx, sy, starR * 0.48, '#FFF2FA', 0.85 * starAlpha, 0);
    ctx.restore();
  }

  // 4. Painter's Order (FAR -> NEAR): Monumental `ISOLATION` Gate (`z = -98m`) THEN 6 Cantilevered Canyon Signs (`k = 5 -> 0`)!
  //    Guarantees near unlit dark-glass signs physically occlude far lit signs for authentic Hong Kong neon canyon parallax!
  if (t >= 115.40) {
    const isoUnlit = smoothstep(115.40, 116.85, t) * 0.24;
    const lockOntoRay = easeInOutCubic(smoothstep(117.48, ISOLATION_END_T, t));
    const rayPt = pointAlongCameraRay(
      {
        posX: camPose.posX,
        posY: camPose.posY,
        posZ: camPose.posZ,
        yawRad: camPose.yawDeg * DEG,
        pitchRad: camPose.pitchDeg * DEG,
      },
      13.8,
      0.16
    );
    const isoX = lerp(0.0, rayPt.x, lockOntoRay);
    const isoY = lerp(0.55, rayPt.y, lockOntoRay);
    const isoZ = lerp(ISOLATION_WORLD_Z, rayPt.z, lockOntoRay);
    const isoYaw = lerp(0.0, camPose.yawDeg * DEG, lockOntoRay);
    const isoTilt = lerp(-1.0, -0.3, lockOntoRay);
    const isoHeight = lerp(2.35, 1.98, lockOntoRay);

    drawHandcraftedNeonSign3D(ctx, hallCam, {
      text: 'ISOLATION',
      style: 'double_hollow',
      color: '#3CE8FF',
      coreColor: '#F4FEFF',
      bloomColor: '#3B78FF',
      letterSpacing: 0.12,
      showAcrylic: true,
      showCables: true,
      showChains: lockOntoRay < 0.35,
      seed: 907,
      placement: 'center',
      centerX: isoX,
      centerY: isoY,
      centerZ: isoZ,
      textHeightM: isoHeight,
      tiltDeg: isoTilt,
      yawRad: isoYaw,
      intensity: isoState.lit,
      spark: isoState.spark,
      ignitionAge: isoIgnitionAge,
      unlitVisibility: isoUnlit * (1 - lockOntoRay),
      maxLuminance: 1.08,
      drawReflection: lockOntoRay < 0.55,
      reflectionStrength: 0.26 * (1 - lockOntoRay),
      fogDepth: 120,
      masterAlpha: 1.0,
    });
  }

  // 6 Monumental Cantilevered Signs drawn strictly FAR -> NEAR (`k = 5` down to `k = 0`)
  const canyonFade = 1 - smoothstep(117.10, 117.45, t);
  if (canyonFade > 0.01) {
    for (let k = GALLERY_SIGNS.length - 1; k >= 0; k--) {
      const sp = GALLERY_SIGNS[k];
      const st = signStates[k];
      const relDepth = camPose.posZ - sp.z; // positive when sign is ahead of camera
      if (relDepth < 0.65 || relDepth > 95.0) continue;

      // Upcoming unlit signs wait as restrained low-contrast silhouettes (`0.42–0.56`);
      // Passed decaying signs stay crisp dark glass (`0.78`) so they physically occlude signs behind them as they whip past!
      const isUpcoming = t < STUTTER_TIMES[k];
      const unlitVis = isUpcoming ? 0.44 : 0.78;
      // Smooth edge fade only in the final 1.2m right before passing behind lens plane
      const nearExitFade = smoothstep(0.65, 1.9, relDepth);

      drawHandcraftedNeonSign3D(ctx, hallCam, {
        text: sp.text,
        style: sp.style,
        color: sp.color,
        coreColor: sp.coreColor,
        bloomColor: sp.bloomColor,
        letterSpacing: sp.letterSpacing,
        showAcrylic: true,
        showCables: true,
        showChains: false, // Cantilevered from side walls via steel trusses!
        cantileverSide: sp.side,
        seed: sp.seed,
        placement: 'center',
        centerX: sp.x,
        centerY: sp.y,
        centerZ: sp.z,
        textHeightM: sp.textHeightM,
        tiltDeg: sp.tiltDeg,
        intensity: st.lit * canyonFade * nearExitFade,
        spark: st.spark,
        ignitionAge: st.ignitionAge,
        unlitVisibility: unlitVis * canyonFade * nearExitFade,
        maxLuminance: st.isLead ? 1.08 : 0.72,
        drawReflection: sp.drawReflection,
        reflectionStrength: sp.reflectionStrength || 0.24,
        fogDepth: 96,
        nearClip: 0.62,
        masterAlpha: canyonFade * nearExitFade,
      });
    }
  }

  // 5. Foreground 143-Tube Cat Portrait (`111.05s – 113.85s`, front-aligned `yaw <= 0.8°`, ZERO eye smear!)
  //    Stays anchored at origin & naturally recedes/shrinks slightly as camera plunges into the canyon!
  if (totalGlow > 0.015) {
    const centerAnchor = hallCam.project(0, 0.15, camPose.posZ - 12.0);
    const pCx = centerAnchor ? lerp(SIGN_CX, centerAnchor.x, smoothstep(111.05, 111.45, t) * 0.45) : SIGN_CX;
    const pCy = centerAnchor ? lerp(SIGN_CY, centerAnchor.y - 36, smoothstep(111.05, 111.45, t) * 0.45) : SIGN_CY;
    const recede = clamp(-camPose.posZ / 36.0, 0, 1.0);
    const pDist = SWEET_DIST * (1 + recede * 0.65);

    const pYaw = clamp(-camPose.yawDeg * 0.10, -0.75, 0.75) * DEG;
    const pPitch = clamp((camPose.pitchDeg - 2.2) * 0.12, -0.5, 0.6) * DEG;
    const pRoll = camPose.rollDeg * 0.38 * DEG;
    const lockFrac = 0.96;

    const pCam = buildOrbitCamera(
      pYaw,
      pPitch,
      pRoll,
      pDist,
      lerp(BASE_FOCAL * 1.078, BASE_FOCAL, smoothstep(111.05, 111.45, t)),
      pCx,
      pCy,
      0,
      0,
      0
    );

    drawMatrixFloorReflections(ctx, w, h, 736, pCam, tubes, tubeStates, 1.0, lockFrac, 0, false);

    const batches = { indigo: [], violet: [], rose: [], cyan: [], magenta: [], gold: [] };
    const glowSums = { indigo: 0, violet: 0, rose: 0, cyan: 0, magenta: 0, gold: 0 };

    for (let i = 0; i < tubes.length; i++) {
      const st = tubeStates[i];
      if (st.glow <= 0.012) continue;
      const clipped = pCam.projectClippedPolyline(tubes[i].pts3D, 1.0);
      if (clipped.runs.length === 0) continue;
      const gk = tubes[i].gas;
      batches[gk].push(clipped.runs);
      glowSums[gk] += st.glow;
    }

    for (const gk of GAS_KEYS) {
      const list = batches[gk];
      if (list.length === 0) continue;
      const avgG = glowSums[gk] / list.length;
      drawBatchedGasGroup(ctx, list, gk, avgG, lockFrac, false);
    }
  }

  // 6. Subtle Darkroom Dust Motes catching active sign light
  const sceneLight = clamp(Math.max(leftGlow, rightGlow, isoState.lit), 0, 1.0);
  if (sceneLight > 0.06 && powerOnProgress < 0.7) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const dustEnv = sceneLight * (1 - powerOnProgress);
    for (let i = 0; i < 28; i++) {
      const bx = hash1D(i, 7103);
      const by = hash1D(i, 7121);
      const px = ((bx * w - camPose.yawDeg * 14 + Math.sin(t * 0.7 + i) * 18) % w + w) % w;
      const py = (((by - lt * (0.012 + hash1D(i, 7129) * 0.014)) % 1) + 1) % 1 * (h * 0.82) + 60;
      const shimmer = 0.35 + 0.65 * Math.sin(t * 3.1 + i * 1.9);
      const col = isoState.lit > 0.2 ? '#4CEEFF' : i % 2 === 0 ? leftCol : rightCol;
      stampGlow(ctx, px, py, 2.2 + hash1D(i, 7151) * 2.2, col, 0.28 * shimmer * dustEnv, false);
    }
    ctx.restore();
  }

  // 7. Restrained Margin Telemetry
  drawIsolationTelemetry(ctx, w, t, activeCount, totalCount, activeSignIdx, powerOnProgress);

  ctx.restore();
}

/**
 * V7.0 Scene 6A Overlay (`118.36s – 119.55s`): Tight `ISOLATION` Camera-Escort & Early Accelerated Punch-Through!
 * - `118.36s – 118.85s` (`0.49s` Escort): `ISOLATION` looms ahead (`13.8m -> 10.2m`) as Stage 2 Near-to-Far
 *   power-on light wave roars down the 42U server canyon.
 * - `118.85s – 119.45s` (`0.60s` Punch-Through — 0.75s earlier than V6.2!): Camera rockets straight through the
 *   glowing hollow letters (`10.2m -> 0.68m`) and clears 100% before `FRAGMENTS`!
 */
export function renderIsolationEscortOverlay(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < ISOLATION_END_T || t >= ISOLATION_ESCORT_END_T) return;

  const ch = getServerCorridorCameraPose(t, beat);
  const cam6A = createHallCamera({
    w,
    h,
    posX: ch.posX,
    posY: ch.posY,
    posZ: 0,
    yawRad: ch.yaw,
    pitchRad: ch.pitch,
    rollRad: ch.roll,
    fovDeg: ch.fov,
    cx: w * 0.5,
    cy: h * 0.5,
  });

  let depth = 13.8;
  let punchAlpha = 1.0;
  let bloomKiss = 0.0;

  if (t < ISOLATION_PUNCH_START_T) {
    const ep = clamp((t - ISOLATION_END_T) / (ISOLATION_PUNCH_START_T - ISOLATION_END_T), 0, 1);
    depth = lerp(13.8, 10.2, easeInOutCubic(ep)) - (beat?.pulse || 0) * 0.22;
  } else {
    const pp = clamp((t - ISOLATION_PUNCH_START_T) / (ISOLATION_PUNCH_END_T - ISOLATION_PUNCH_START_T), 0, 1);
    const accel = Math.pow(pp, 2.25);
    depth = lerp(10.2, 0.68, accel);
    punchAlpha = 1 - smoothstep(0.72, 1.0, pp);
    bloomKiss = Math.sin(smoothstep(0.55, 1.0, pp) * Math.PI);
  }

  const rayPt = pointAlongCameraRay(
    { posX: ch.posX, posY: ch.posY, posZ: 0, yawRad: ch.yaw, pitchRad: ch.pitch },
    depth,
    0.16 * (1 - smoothstep(118.85, 119.35, t))
  );

  const hum = 0.97 + 0.03 * Math.sin(t * 230.0) + (beat?.pulse || 0) * 0.08;

  drawHandcraftedNeonSign3D(ctx, cam6A, {
    text: 'ISOLATION',
    style: 'double_hollow',
    color: '#3CE8FF',
    coreColor: '#F4FEFF',
    bloomColor: '#3B78FF',
    letterSpacing: 0.12,
    showAcrylic: true,
    showCables: false,
    showChains: false,
    seed: 907,
    placement: 'center',
    centerX: rayPt.x,
    centerY: rayPt.y,
    centerZ: rayPt.z,
    textHeightM: 1.98,
    tiltDeg: -0.3,
    yawRad: ch.yaw,
    intensity: hum,
    spark: 0,
    unlitVisibility: 0.0,
    maxLuminance: 1.06,
    drawReflection: false,
    fogDepth: 110,
    nearClip: 0.55,
    masterAlpha: punchAlpha,
  });

  // Crisp cold-cyan optical bloom kiss as the hollow tubes whip past the lens edges (`119.15–119.45s`)
  if (bloomKiss > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.58);
    g.addColorStop(0.0, rgba('#DFFBFF', 0.07 * bloomKiss));
    g.addColorStop(0.45, rgba('#3CE8FF', 0.16 * bloomKiss));
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
