/**
 * V7.0 Scene 6A (`01:58.36 – 02:11.68`, Act VI: `118.36s – 131.68s`, Real Audio BAR 64–70):
 * "If I can erase all the pointless FRAGMENTS / Then maybe you won't leave me so DISHEARTENED /
 *  Challenging your God / You have made some ILLEGAL ARGUMENTS"
 *
 * Infinite 42U Server Corridor — Zero-Dependency Pure WebGL2 GLSL Engine (V7.0 Cinema Upgrade)
 *
 * V7.0 Engineering & Cinema Craft Highlights:
 *   1. Monumental Architectural Proportions & Cinema Bloom (`image_5806de.jpg` benchmark):
 *      - `WALL_HALF_HEIGHT = 12.2m` (24.4m tall 42U server monoliths, synced 1:1 with `darkCorridorHall.js`),
 *        `BASE_FOV = 62°`, denser 26-row LED arrays, and 12-tap large-radius volumetric cinema Bloom.
 *   2. Two-Stage Forward Ignition (`uPowerOn`):
 *      - Stage 1 (`117.35–118.32s`, `uPowerOn ∈ [0, 0.45]`): Near-field ballast wrap (`z > -38m`) at restrained
 *        18%–24% cold cyan/blue so center `ISOLATION` owns the frame while establishing giant room envelopment.
 *      - Stage 2 (`118.32–119.10s`, `uPowerOn ∈ [0.45, 1.0]`): High-energy near-to-far light wave roaring down
 *        the corridor in the exact direction of camera acceleration with `1.25× -> 1.0×` column overshoot!
 *   3. Three-Act Coupled Choreography (`evaluateCorridorChoreography`):
 *      - Shot 1 (`0.00–4.20s`): Ultra-close left-wall skim (`1.8m` clearance, `posX = -6.8m`, `roll = -14°`,
 *        `yaw = +12.5°`) -> crisp beat-locked Whip-to-Center (`3.10–4.20s`, velocity step `0.38× -> 0.80×`).
 *      - Shot 2 (`4.20–8.00s`): Draw-Bow Telephoto compression (`4.20–6.10s`, `FOV 62° -> 45°`, steady `0.80× -> 0.92×`)
 *        -> Release-Arrow Wide-Angle Hyperspeed Blast (`6.10–8.00s`, `FOV 45° -> 102° -> 88°`, velocity `0.92× -> 1.75×`).
 *      - Shot 3 (`8.00–13.15s`): Single comfortable `0° -> 180°` axial roll + Dynamic Hydraulic Trench Compression
 *        around `90°` (`CORRIDOR_WIDTH: 8.6m -> 5.2m`, `WALL_SPLAY: +2.0° -> -1.5°`, velocity `1.75× -> 3.20×`) ->
 *        physical exit breakout (`uExitZ`) into serene starlight void!
 *   4. Beacon Cross-Star & Pixel-Exact `roll = π` Lock (0.0px deviation):
 *      - Dim early needle-point (`0.06 -> 0.16`), 130 BPM beat-driven spike pulse (`+45%–70%`), physical Z-approach
 *        (`-244m -> -138m`), and exact `proj * view` screen projection shared between WebGL2 `flareProg` and 2D
 *        `drawStarSpark` so the `130.85–131.65s` handoff into `geminiCosmos3D.js` has ZERO ghosting or offset!
 *
 * 100% pure deterministic function of `state.t` & `state.beat`.
 */

import { PALETTE } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutExpo, lerp, smoothstep } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

export const CORRIDOR_START_T = 118.36;
export const CORRIDOR_HANDOFF_T = 131.35;
export const CORRIDOR_END_T = 131.68;

const DEG = Math.PI / 180;
const BASE_VELOCITY = 54.0;

// V7.3 Monumental architectural corridor geometry (matches reference `corridorWidth = 9.8m`, `wallHalfHeight -> 23.5m`, `splay -> 0.0°`)
const CORRIDOR_WIDTH = 9.8;
const WALL_HALF_HEIGHT = 12.2; // Base half-height; smoothly towers to exact 23.5m during final spiral dive!
const WALL_SPLAY_DEG = 1.0;
const BASE_FOV = 62.0;

const CORRIDOR_DEPTH = 264.0;
const NEAR_WRAP_Z = 14.0;
const VANISHING_Z = -250.0;
const RACK_BAY_LENGTH = 3.3;
const RAIL_TIERS = 19;
const STREAK_COUNT = 148;
const BLADE_BAR_COUNT = 230;

const PALETTE_RGB = [
  { rgb: [0.235, 0.894, 1.0], weight: 0.46 },   // Electric Cyan
  { rgb: [0.941, 0.235, 0.612], weight: 0.28 }, // Neon Magenta
  { rgb: [0.941, 0.737, 0.345], weight: 0.20 }, // Warm Amber
  { rgb: [0.875, 0.996, 0.965], weight: 0.06 }, // Mint White
];

// ============================================================================
// Deterministic Seeded PRNG (Mulberry32) & Minimal 4x4 Matrix Math
// ============================================================================

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickPaletteRgb(rand) {
  const r = rand();
  let acc = 0;
  for (let i = 0; i < PALETTE_RGB.length; i++) {
    acc += PALETTE_RGB[i].weight;
    if (r <= acc) return PALETTE_RGB[i].rgb;
  }
  return PALETTE_RGB[0].rgb;
}

function computeRailTierYs(tierCount = RAIL_TIERS, halfHeight = WALL_HALF_HEIGHT) {
  const ys = [];
  for (let i = 0; i < tierCount; i++) {
    const norm = (i / (tierCount - 1)) * 2 - 1;
    const shaped = Math.sign(norm) * Math.pow(Math.abs(norm), 1.06);
    ys.push(shaped * halfHeight);
  }
  return ys;
}

function mat4Identity(out = new Float32Array(16)) {
  out.fill(0);
  out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
  return out;
}

function mat4Multiply(a, b, out = new Float32Array(16)) {
  const res = out === a || out === b ? new Float32Array(16) : out;
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    res[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    res[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    res[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    res[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  if (res !== out) out.set(res);
  return out;
}

function mat4Perspective(fovRad, aspect, near, far, out = new Float32Array(16)) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function mat4Translate(tx, ty, tz, out = new Float32Array(16)) {
  mat4Identity(out);
  out[12] = tx; out[13] = ty; out[14] = tz;
  return out;
}

function mat4RotX(a, out = new Float32Array(16)) {
  mat4Identity(out);
  const c = Math.cos(a), s = Math.sin(a);
  out[5] = c; out[6] = s; out[9] = -s; out[10] = c;
  return out;
}

function mat4RotY(a, out = new Float32Array(16)) {
  mat4Identity(out);
  const c = Math.cos(a), s = Math.sin(a);
  out[0] = c; out[2] = -s; out[8] = s; out[10] = c;
  return out;
}

function mat4RotZ(a, out = new Float32Array(16)) {
  mat4Identity(out);
  const c = Math.cos(a), s = Math.sin(a);
  out[0] = c; out[1] = s; out[4] = -s; out[5] = c;
  return out;
}

function buildCameraViewMatrix(px, py, pitch, yaw, roll) {
  const m = mat4RotZ(-roll);
  mat4Multiply(m, mat4RotX(-pitch), m);
  mat4Multiply(m, mat4RotY(-yaw), m);
  mat4Multiply(m, mat4Translate(-px, -py, 0), m);
  return m;
}

/**
 * Exact 3D -> 2D screen-space projection using the same column-major `proj * view` matrices as WebGL2.
 * Guarantees 0.0px pixel-exact alignment between WebGL2 `flareProg` and 2D `drawStarSpark` at any `roll`!
 */
function projectWorldToScreen(proj, view, wx, wy, wz, w, h) {
  const vx = view[0] * wx + view[4] * wy + view[8] * wz + view[12];
  const vy = view[1] * wx + view[5] * wy + view[9] * wz + view[13];
  const vz = view[2] * wx + view[6] * wy + view[10] * wz + view[14];
  const vw = view[3] * wx + view[7] * wy + view[11] * wz + view[15];

  const cx = proj[0] * vx + proj[4] * vy + proj[8] * vz + proj[12] * vw;
  const cy = proj[1] * vx + proj[5] * vy + proj[9] * vz + proj[13] * vw;
  const cw = proj[3] * vx + proj[7] * vy + proj[11] * vz + proj[15] * vw;
  if (Math.abs(cw) < 1e-5) return { x: w * 0.5, y: h * 0.5 };
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  return {
    x: (ndcX * 0.5 + 0.5) * w,
    y: (1.0 - (ndcY * 0.5 + 0.5)) * h,
  };
}

/**
 * Compute dynamic left/right wall model matrices for arbitrary `(halfWidth, splayDeg)`.
 * Supports real-time hydraulic trench compression (`8.6m -> 5.2m`, `+2.0° -> -1.5°`) during Shot 3's 90° roll!
 */
function computeWallMatrices(halfWidth, splayDeg, centerZ) {
  const splayNorm = splayDeg / 15.0;
  const nearHalf = halfWidth * (1.0 + splayNorm * 0.92);
  const farHalf = halfWidth * (1.0 - splayNorm * 0.72);
  const wallYawRad = Math.atan2(nearHalf - farHalf, Math.abs(VANISHING_Z));

  const leftGroupModel = mat4Multiply(
    mat4Translate(-nearHalf, 0, 0),
    mat4RotY(-wallYawRad)
  );
  const rightGroupModel = mat4Multiply(
    mat4Translate(nearHalf, 0, 0),
    mat4RotY(wallYawRad)
  );

  const leftWallModel = mat4Multiply(
    leftGroupModel,
    mat4Multiply(mat4Translate(0, 0, centerZ), mat4RotY(Math.PI * 0.5))
  );
  const rightWallModel = mat4Multiply(
    rightGroupModel,
    mat4Multiply(mat4Translate(0, 0, centerZ), mat4RotY(-Math.PI * 0.5))
  );

  return { leftGroupModel, rightGroupModel, leftWallModel, rightWallModel };
}

// ============================================================================
// V7.0 Coupled Velocity Profile & 3-Shot Cinema Choreography
// ============================================================================

/**
 * V7.3 Strictly monotonic accelerating velocity curve (`dv/dt > 0` EVERYWHERE, ZERO perceived slowdown!):
 *   - Act 1 Wall-Skim (`0.00–4.50s`): calm `0.55×` entry -> `1.05×` skim -> strong `1.85×` return-to-center boost
 *     (actively compensates for leaving the close wall so perceived optical flow NEVER dips!)
 *   - Act 2 Earlier Dolly Zoom (`4.50–7.60s`): surges `1.85× -> 2.85×`
 *   - Act 3 Single-Turn Spiral (`7.60–12.45s`): climbs `2.85× -> 3.85×` right through `uExitZ`!
 */
function evaluateCorridorVelocityMul(lt) {
  const t = clamp(lt, 0, 14.0);
  const v0 = 0.55;
  const p1 = smoothstep(0.0, 2.80, t) * 0.50;              // 0.55 -> 1.05 readable wall-skim
  const p2 = smoothstep(2.40, 5.20, t) * 0.95;             // strong boost through return-to-center & zoom start!
  const p3 = smoothstep(4.50, 8.20, t) * 0.95;             // exhilarated Dolly Zoom acceleration
  const p4 = smoothstep(7.60, 12.45, t) * 0.90;            // relentless spiral dive -> 3.85x exit!
  return v0 + p1 + p2 + p3 + p4;
}

/**
 * 100% deterministic analytical integral of `travel(lt)` via 96-step midpoint quadrature.
 */
function integrateTravelDistance(lt) {
  if (lt <= 0) return 0;
  const steps = 96;
  const h = lt / steps;
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    sum += evaluateCorridorVelocityMul((i + 0.5) * h);
  }
  return sum * h * BASE_VELOCITY;
}

// Physical end of the server hall: trailing edge passes behind lens (`z = +14`) at `lt = 12.45s` (`t = 130.81s`)
const CORRIDOR_EXIT_LT = 12.45;
const HALL_EXIT_COORD = -integrateTravelDistance(CORRIDOR_EXIT_LT) + NEAR_WRAP_Z;

/**
 * Pure deterministic V7.3 Balanced 3-Act Choreography (`lt = t - 118.36`):
 *   - Act 1 (`0.00–4.50s`): Calm entry -> generous close left-wall skim -> reference `wallSkim` return-to-center with strong velocity boost!
 *   - Act 2 (`4.50–7.60s`): Earlier independent Hitchcock Dolly Zoom (`62° -> 52° -> 86°`) with zero slowdown!
 *   - Act 3 (`7.60–12.45s`): Independent Single-Turn 360° Spiral Dive (`barrelRoll`) rising smoothly to exact reference
 *     `wallHalfHeight = 23.5m` with natural `corridorHalfW: 9.8m -> 7.8m` & `wallSplay: +1.0° -> 0.0°` (NOT over-pinched!)
 */
function evaluateCorridorChoreography(lt, beat) {
  const bassDrive = beat?.bass ?? beat?.pulse ?? 0;
  const beatPulse = beat?.pulse ?? 0;
  const safeMaxX = CORRIDOR_WIDTH - 2.2; // 7.6

  // --- V7.4 Continuous C1 FPV Banking S-Curve (`0.00–7.44s`) -> 360° Spiral Dive (`7.44–12.45s`) ---
  // Eliminates the abrupt `02:01` wall-return snap and the 4-second rigid center lock!
  const entryCarry = 1.0 - smoothstep(0.0, 1.35, lt);
  const leftSkim = smoothstep(0.0, 1.25, lt) * (1.0 - smoothstep(2.15, 3.85, lt));
  const rightSweep = smoothstep(2.85, 4.95, lt) * (1.0 - smoothstep(5.65, 7.48, lt));

  // Phase-leading FPV wing bank: roll leads lateral posX by ~0.26s for true aerodynamic feel!
  const bankLeftLead = smoothstep(0.0, 1.05, lt) * (1.0 - smoothstep(1.90, 3.45, lt));
  const bankRightLead = smoothstep(2.55, 4.55, lt) * (1.0 - smoothstep(5.35, 7.25, lt));

  // Act 3 (`7.44s -> 12.45s`, right on 125.80s 'Challenging your God'): Single-turn 360° spiral dive
  const pRoll = clamp((lt - 7.44) / 4.80, 0, 1);
  const spiralRoll = easeInOutCubic(pRoll) * Math.PI * 2.0;
  const exitRelease = 1.0 - smoothstep(12.25, 12.60, lt);
  const spiralOrbitEnv = Math.sin(pRoll * Math.PI) * exitRelease;
  const spiralRadius = 1.55;

  // Smooth continuous 3D flight path (Left wall-skim -> sweeping low-right pass -> spiral lift-off)
  let posX =
    -0.90 * entryCarry
    - safeMaxX * 0.76 * leftSkim
    + safeMaxX * 0.56 * rightSweep
    + Math.sin(spiralRoll) * spiralRadius * spiralOrbitEnv;

  const lowDive = smoothstep(2.60, 4.85, lt) * (1.0 - smoothstep(5.90, 7.50, lt));
  let posY =
    1.15 * Math.sin(smoothstep(0.0, 3.40, lt) * Math.PI)
    - 2.65 * lowDive
    + (Math.cos(spiralRoll) - 1.0) * spiralRadius * 0.55 * spiralOrbitEnv;

  // Look-At Vanishing Point Coupling (`(0, 0, -58m)`): keeps distant beacon steady during S-curve,
  // then smoothly releases to 0.0 for analytical pixel-exact star lock during the 360° roll!
  const lookWeight = 1.0 - smoothstep(6.70, 8.10, lt);
  const yaw = (1.8 * DEG * entryCarry) + Math.atan2(-posX, 58.0) * (1.0 - entryCarry) * lookWeight;
  const pitch = Math.atan2(-posY, 58.0) * (1.0 - entryCarry) * lookWeight;

  // Combined continuous roll (entry -> left bank -> right bank -> seamless 360° spiral dive)
  const roll =
    (-1.5 * entryCarry - 14.2 * bankLeftLead + 13.4 * bankRightLead) * DEG
    + spiralRoll;

  // Continuous Hitchcock Dolly Zoom (`4.20–7.44s` while carving low-right arc) -> majestic spiral settle
  const exitSettle = smoothstep(12.45, 13.10, lt);
  let fov = BASE_FOV;
  let fovRateNorm = 0;
  if (lt < 4.20) {
    const bankFov = Math.sin(smoothstep(2.10, 4.20, lt) * Math.PI);
    fov = BASE_FOV + 3.0 * bankFov;
    fovRateNorm = bankFov * 0.28;
  } else if (lt < 5.35) {
    const u = easeInOutCubic((lt - 4.20) / 1.15);
    fov = lerp(BASE_FOV, 50.0, u);
    fovRateNorm = Math.sin(((lt - 4.20) / 1.15) * Math.PI) * 0.46;
  } else if (lt < 7.44) {
    const u = easeInOutCubic((lt - 5.35) / 2.09);
    fov = lerp(50.0, 88.0, u);
    fovRateNorm = Math.sin(((lt - 5.35) / 2.09) * Math.PI) * 0.85;
  } else {
    const diveFov = lerp(88.0, 74.0, easeInOutCubic(pRoll));
    fov = lerp(diveFov, 58.0, exitSettle);
    fovRateNorm = smoothstep(7.44, 11.80, lt) * (1 - exitSettle) * 0.58;
  }

  // Stage 3: Lyric-Synced Corridor State Evolution
  //   - purgeLevel (121.56–125.80s 'FRAGMENTS / DISHEARTENED'): sweeping cache-purge dim/cool waves
  //   - alertLevel (125.80–130.81s 'Challenging your God / ILLEGAL ARGUMENTS'): progressive per-bay fault cascade
  //     Starts with ~16% sporadic faulty racks at 125.80s (lt=7.44s), escalating steadily to ~86% by 130.51s (lt=12.15s)
  const purgeLevel = smoothstep(3.20, 4.30, lt) * (1.0 - smoothstep(6.95, 7.44, lt));
  const alertOnset = smoothstep(7.36, 7.72, lt);
  const alertCascade = Math.pow(smoothstep(7.60, 12.15, lt), 1.15);
  const alertOut = 1.0 - smoothstep(12.40, 12.80, lt);
  const alertLevel = (alertOnset * 0.16 + alertCascade * 0.70) * alertOut;

  // Monotonic Towering & Gentle Narrowing during Act 3 (`7.44s -> 12.10s`, cathedral scale 23.5m)
  const crushP = easeInOutCubic(smoothstep(7.44, 12.10, lt));
  const wallHalfHeight = lerp(WALL_HALF_HEIGHT, 23.5, crushP);
  const corridorHalfW = lerp(CORRIDOR_WIDTH, 7.8, crushP);
  const wallSplayDeg = lerp(WALL_SPLAY_DEG, 0.0, crushP);

  // Strictly monotonic accelerating velocity & coupled streaks/aberration
  const velMul = evaluateCorridorVelocityMul(lt);
  const speedNorm = clamp((velMul - 0.55) / 3.0, 0, 1.5);
  const boost = clamp((velMul - 1.85) / 2.0, 0, 1.0);
  const inCorridor = 1 - smoothstep(12.35, 12.65, lt);

  const streakBoost = (0.18 + speedNorm * 0.88 + fovRateNorm * 0.45 + alertLevel * 0.35) * inCorridor;
  const aberration = lerp(0.0003, 0.0014 + speedNorm * 0.0026 + fovRateNorm * 0.0022 + alertLevel * 0.0014, inCorridor);
  const shake = (0.005 + speedNorm * 0.014 + crushP * 0.006 + alertLevel * 0.008) * inCorridor;

  // Beacon Cross-Star Arc (Dim early -> Physical Approach -> Blaze -> Serene Match-Cut Lock):
  const earlyStage = smoothstep(0.0, 4.20, lt);
  const midApproach = smoothstep(4.20, 8.20, lt);
  const lateBlaze = smoothstep(8.20, 12.20, lt) * (1 - smoothstep(12.45, 13.10, lt));

  const baseIntensity =
    lerp(0.06, 0.18, earlyStage) +
    lerp(0.0, 0.62, midApproach) +
    lateBlaze * 1.32 +
    exitSettle * 0.25;
  const flareIntensity = baseIntensity * (1.0 + beatPulse * 0.55);

  const approachP = smoothstep(4.80, 12.35, lt);
  const starZ = lerp(VANISHING_Z + 6.0, -138.0, Math.pow(approachP, 1.35));
  const flareScale =
    (lerp(0.18, 0.30, earlyStage) +
      lerp(0.0, 0.46, Math.pow(midApproach, 1.2)) +
      lateBlaze * 1.55) *
    (1 - exitSettle * 0.42);

  // Deterministic micro-shake (silences cleanly to 0 after exiting physical corridor)
  const shakeAmt = (shake + bassDrive * 0.004) * inCorridor;
  posX += Math.sin(lt * 41.3) * shakeAmt;
  posY += Math.cos(lt * 37.1) * shakeAmt;

  return {
    posX,
    posY,
    pitch,
    yaw,
    roll,
    fov: fov + bassDrive * 0.8 * inCorridor,
    wallHalfHeight,
    corridorHalfW,
    wallSplayDeg,
    purgeLevel,
    alertLevel,
    starZ,
    flareIntensity,
    flareScale,
    beatPulse,
    streakBoost,
    aberration,
    speedNorm,
    boost,
    flickerRate: 0.78 + speedNorm * 1.15 + boost * 0.85 + alertLevel * 0.55,
    loadActivity: 0.78 + bassDrive * 0.22,
    lengthScale: 0.76 + speedNorm * 1.25 + streakBoost * 0.55,
    streakOpacity: 0.56 + speedNorm * 0.34 + streakBoost * 0.25,
  };
}

// ============================================================================
// GLSL Shaders (24.4m Monumental 42U Walls + Two-Stage Ignition + Beacon Pulse + Cinema Bloom)
// ============================================================================

const SERVER_WALL_VS = `#version 300 es
precision highp float;
in vec3 aPos;
in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform float uWallSide;
uniform float uCenterZ;
uniform float uWallHeightScale;

out vec2 vWallPos;
out vec2 vUv;

void main() {
  vUv = aUv;
  float scaledY = aPos.y * uWallHeightScale;
  float corridorZ = uCenterZ + aPos.x * uWallSide;
  vWallPos = vec2(corridorZ, scaledY);
  gl_Position = uProj * uView * uModel * vec4(aPos.x, scaledY, aPos.z, 1.0);
}
`;

const SERVER_WALL_FS = `#version 300 es
precision highp float;

uniform float uTime;
uniform float uTravel;
uniform float uExitZ;
uniform float uFlickerRate;
uniform float uLoadActivity;
uniform float uSpeedNorm;
uniform float uBoost;
uniform float uWallSide;
uniform float uBayLength;
uniform float uFarZ;
uniform float uNearZ;
uniform float uWallHalfHeight;
uniform float uPowerOn;
uniform float uPurgeLevel;
uniform float uAlertLevel;
uniform float uBeatPulse;

in vec2 vWallPos;
in vec2 vUv;
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

vec3 pickServerColor(float h) {
  if (h < 0.49) return vec3(0.18, 0.88, 1.00);   // Electric Cyan
  if (h < 0.74) return vec3(0.96, 0.24, 0.64);   // Magenta Pink
  if (h < 0.93) return vec3(0.96, 0.72, 0.28);   // Warm Amber
  return vec3(0.84, 0.99, 0.96);                 // Mint White
}

float serverBlink(float t, float seed, float rate) {
  float ft = t * rate + seed * 61.7;
  float packetA = step(0.15, sin(ft * 2.7 + sin(ft * 0.63) * 2.1));
  float packetB = step(-0.1, sin(ft * 7.9 + seed * 19.3));
  float packetC = 0.5 + 0.5 * sin(ft * 15.4 + seed * 37.1);
  float burst = packetA * (0.35 + 0.65 * packetB) * (0.65 + 0.35 * packetC);
  return mix(0.10, 1.0, burst);
}

void main() {
  float worldZ = vWallPos.x;
  float worldY = vWallPos.y;

  // REAL PHYSICAL CORRIDOR EXIT: racks terminate cleanly at uExitZ and fly past the camera!
  if (worldZ < uExitZ) discard;
  if (abs(worldY) > uWallHalfHeight * 1.03) discard;

  float scrollZ = worldZ - uTravel;

  float depthNorm = clamp((worldZ - uFarZ) / (uNearZ - uFarZ), 0.0, 1.0);
  float farFade = smoothstep(0.0, 0.11, depthNorm);
  float nearFade = 1.0 - smoothstep(0.955, 1.0, depthNorm);
  float verticalNorm = abs(worldY) / max(1.0, uWallHalfHeight);
  float verticalFade = 1.0 - smoothstep(0.78, 1.0, verticalNorm);

  float bayCoord = scrollZ / uBayLength;
  float bayIndex = floor(bayCoord);
  float bayU = fract(bayCoord);

  float sideSeed = uWallSide * 13.7;
  float bayHash = hash12(vec2(bayIndex, sideSeed));

  float rackTierHeight = 10.4;
  float rackTierIdx = floor((worldY + rackTierHeight * 0.5) / rackTierHeight);
  float rackLocalY = fract((worldY + rackTierHeight * 0.5) / rackTierHeight);

  float insideBayX = smoothstep(0.048, 0.066, bayU) * smoothstep(0.952, 0.934, bayU);
  float insideDeckY = smoothstep(0.010, 0.022, rackLocalY) * smoothstep(0.990, 0.978, rackLocalY);
  float inCabinet = insideBayX * insideDeckY;

  vec3 color = vec3(0.0);
  float cabinetBase = inCabinet * 0.018;
  color += vec3(0.010, 0.012, 0.024) * cabinetBase;

  if (bayHash > 0.52) {
    float edgeStripL = exp(-pow((bayU - 0.044) * 150.0, 2.0));
    float edgeStripR = exp(-pow((bayU - 0.956) * 150.0, 2.0));
    float stripMask = (edgeStripL + edgeStripR) * insideDeckY;
    vec3 stripCol = bayHash > 0.78 ? vec3(0.95, 0.25, 0.65) : vec3(0.18, 0.86, 1.0);
    float stripPulse = 0.68 + 0.32 * sin(uTime * 1.4 + bayHash * 25.0);
    color += stripCol * stripMask * 0.38 * stripPulse;
  }

  // V7.0 denser 26-row LED arrays -> lush luminous "ice wall of light" matching prototype!
  float bladeRows = 26.0;
  float bladeCoordY = rackLocalY * bladeRows;
  float bladeIdx = floor(bladeCoordY);
  float bladeV = fract(bladeCoordY);

  vec2 bladeId = vec2(bayIndex + rackTierIdx * 71.0, bladeIdx + sideSeed);
  vec2 bladeRand = hash22(bladeId);
  float bladeType = bladeRand.x;
  float bladeSeed = bladeRand.y;

  float inBladeY = smoothstep(0.06, 0.13, bladeV) * smoothstep(0.94, 0.87, bladeV);
  float bladeMask = inCabinet * inBladeY;

  float bladeFaceRim = (exp(-pow((bladeV - 0.13) * 42.0, 2.0)) + exp(-pow((bladeV - 0.87) * 42.0, 2.0))) * inCabinet;
  color += vec3(0.055, 0.052, 0.105) * bladeFaceRim * 0.42;

  float bU = clamp((bayU - 0.066) / 0.868, 0.0, 1.0);

  if (bladeMask > 0.01 && bladeType > 0.11) {
    vec3 primaryCol = pickServerColor(fract(bladeSeed * 3.17));
    vec3 accentCol  = pickServerColor(fract(bladeSeed * 7.41 + 0.37));

    float ventGridX = smoothstep(0.25, 0.65, sin(bU * 95.0) * 0.5 + 0.5);
    float ventGridY = smoothstep(0.25, 0.65, sin(bladeV * 24.0) * 0.5 + 0.5);
    float ventGlow = ventGridX * ventGridY * smoothstep(0.18, 0.35, bladeV) * smoothstep(0.82, 0.65, bladeV);
    color += primaryCol * ventGlow * 0.034 * uLoadActivity * bladeMask;

    if (bladeType < 0.52) {
      float cols = bladeSeed > 0.5 ? 14.0 : 10.0;
      if (bU > 0.08 && bU < 0.88) {
        float cellX = (bU - 0.08) / 0.80 * cols;
        float colIdx = floor(cellX);
        float cu = fract(cellX);

        float ledHash = hash12(bladeId + vec2(colIdx * 3.7, 1.9));
        float stretch = 1.0 + uSpeedNorm * 0.40 + uBoost * 0.65;

        vec2 dTop = vec2((cu - 0.28) * 3.6 / stretch, (bladeV - 0.62) * 6.0);
        float topDot = exp(-dot(dTop, dTop) * 2.8);
        float topCore = exp(-dot(dTop, dTop) * 14.0);

        vec2 dBot = vec2((cu - 0.28) * 3.6 / stretch, (bladeV - 0.36) * 6.0);
        float botDot = exp(-dot(dBot, dBot) * 2.8);
        float botCore = exp(-dot(dBot, dBot) * 14.0);

        float driveOnline = step(0.14, ledHash);
        float ioBlink = serverBlink(uTime, ledHash + bladeSeed, (1.6 + ledHash * 4.8) * uFlickerRate);

        vec3 powerCol = ledHash > 0.85 ? vec3(0.95, 0.26, 0.65) : vec3(0.20, 0.88, 1.0);
        vec3 ioCol = pickServerColor(fract(ledHash * 2.9 + 0.52));

        color += (powerCol * topDot * 0.62 + mix(powerCol, vec3(1.0), 0.55) * topCore * 1.02) * driveOnline * bladeMask;
        color += (ioCol * botDot * 0.72 + mix(ioCol, vec3(1.0), 0.50) * botCore * 1.22) * ioBlink * driveOnline * uLoadActivity * bladeMask;
      }
    } else if (bladeType < 0.82) {
      float barStart = 0.07 + bladeSeed * 0.11;
      float barEnd = 0.92 - fract(bladeSeed * 5.3) * 0.16;
      float barMaskX = smoothstep(barStart, barStart + 0.02, bU) * smoothstep(barEnd, barEnd - 0.02, bU);

      float dy = abs(bladeV - 0.50) * 2.0;
      float barCore = exp(-dy * dy * 42.0);
      float barHalo = exp(-dy * 3.8) * 0.44;

      float segWave = 0.84 + 0.16 * smoothstep(-0.2, 0.3, sin(bU * 52.0));
      float blinkMod = 0.58 + 0.52 * serverBlink(uTime, bladeSeed, (1.1 + bladeSeed * 2.4) * uFlickerRate);
      float scanPulse = 0.84 + 0.38 * exp(-pow((bU - fract(uTime * 0.45 * uFlickerRate + bladeSeed)) * 6.0, 2.0));

      vec3 barCol = primaryCol;
      if (bladeSeed > 0.62) {
        barCol = mix(primaryCol, accentCol, smoothstep(0.42, 0.58, bU));
      }

      color += (barCol * barHalo + mix(barCol, vec3(0.96, 0.99, 1.0), 0.28) * barCore * 1.32)
             * barMaskX * segWave * blinkMod * scanPulse * bladeMask;
    } else {
      float ports = 16.0;
      if (bU > 0.08 && bU < 0.92) {
        float pCoord = (bU - 0.08) / 0.84 * ports;
        float pIdx = floor(pCoord);
        float pu = fract(pCoord);

        float loadLevel = 0.30 + 0.62 * (0.5 + 0.5 * sin(uTime * (1.8 + bladeSeed * 3.0) * uFlickerRate + bladeSeed * 19.0)) * uLoadActivity;
        float isLit = step(pIdx / ports, loadLevel);

        float segX = smoothstep(0.12, 0.24, pu) * smoothstep(0.88, 0.76, pu);
        float segY = smoothstep(0.26, 0.38, bladeV) * smoothstep(0.74, 0.62, bladeV);
        float segGlow = exp(-pow((bladeV - 0.5) * 4.2, 2.0)) * 0.48;

        float ratio = pIdx / ports;
        vec3 meterCol = ratio < 0.55
          ? vec3(0.18, 0.88, 1.0)
          : (ratio < 0.80 ? vec3(0.96, 0.72, 0.30) : vec3(0.98, 0.24, 0.64));

        float portJitter = 0.65 + 0.35 * serverBlink(uTime, hash12(bladeId + vec2(pIdx, 9.1)), 5.0 * uFlickerRate);
        color += meterCol * (segX * segY * 1.30 + segX * segGlow) * isLit * portJitter * bladeMask;
      }
    }

    vec2 dEarL = vec2((bU - 0.040) * 34.0, (bladeV - 0.50) * 6.0);
    float earL = exp(-dot(dEarL, dEarL) * 2.4);
    float earLBlink = 0.5 + 0.5 * serverBlink(uTime, bladeSeed + 0.41, 3.6 * uFlickerRate);
    color += vec3(0.26, 0.92, 1.0) * earL * (0.58 + 0.52 * earLBlink) * bladeMask;

    vec2 dEarR = vec2((bU - 0.960) * 34.0, (bladeV - 0.50) * 6.0);
    float earR = exp(-dot(dEarR, dEarR) * 2.4);
    float earRBlink = serverBlink(uTime, bladeSeed + 0.83, 5.2 * uFlickerRate);
    vec3 earRCol = bladeSeed > 0.55 ? vec3(0.98, 0.26, 0.66) : vec3(0.96, 0.75, 0.32);
    color += earRCol * earR * earRBlink * 1.18 * bladeMask;
  }

  // Crisp luminous rim edge right along the physical exit portal of the server hall!
  float exitDist = worldZ - uExitZ;
  float exitRim = exp(-exitDist * 1.6) * 0.52 * step(uFarZ + 2.0, uExitZ);
  color += vec3(0.96, 0.28, 0.68) * exitRim * (0.4 + 0.6 * (1.0 - verticalNorm));

  float singularityBounce = exp(-depthNorm * 12.5) * 0.16 * inCabinet;
  color += vec3(0.85, 0.18, 0.58) * singularityBounce * (0.4 + 0.6 * (1.0 - verticalNorm));

  // Stage 3A: Cache Purge Wave (FRAGMENTS / DISHEARTENED, 121.56s -> 125.80s)
  // Sweeps cold-blue/blank purge bands across chaotic multi-color racks to visualize erasing fragments
  if (uPurgeLevel > 0.005) {
    float purgeWave = 0.5 + 0.5 * sin(scrollZ * 0.082 - uTime * 3.6 + sideSeed * 0.45);
    float bayPurge = smoothstep(0.28, 0.74, purgeWave * 0.68 + bayHash * 0.48);
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 iceCool = vec3(0.16, 0.72, 1.00) * (luma * 1.15);
    float dimMask = mix(1.0, 0.22, bayPurge * uPurgeLevel);
    color = mix(color, iceCool, uPurgeLevel * (0.48 + 0.36 * bayPurge)) * dimMask;
  }

  // Stage 3B: Progressive Cascading Fault Infection (Challenging your God / ILLEGAL ARGUMENTS, 125.80s -> 130.81s)
  // Individual server cabinets trip into Crimson/Magenta fault one by one as uAlertLevel climbs 0.16 -> 0.86,
  // with a hot overload flash on the trigger wavefront while uninfected bays remain crisp cool cyan!
  if (uAlertLevel > 0.005) {
    float faultRank = hash12(vec2(bayIndex * 1.37 + rackTierIdx * 19.3, sideSeed + 7.1));
    float infect = smoothstep(uAlertLevel + 0.045, uAlertLevel - 0.045, faultRank);
    float triggerFlash = exp(-pow((faultRank - uAlertLevel) * 26.0, 2.0)) * smoothstep(0.02, 0.12, uAlertLevel);
    float luma = dot(color, vec3(0.299, 0.587, 0.114));

    vec3 faultHue = hash12(vec2(bayIndex * 2.1, sideSeed + 3.3)) > 0.28
      ? vec3(1.00, 0.11, 0.28)
      : vec3(1.00, 0.20, 0.62);
    float faultPulse = 0.82 + 0.36 * uBeatPulse + 0.20 * sin(uTime * 11.5 + faultRank * 18.0);
    vec3 faultRgb = faultHue * (luma * 1.38 * faultPulse);
    vec3 tripFlashRgb = vec3(1.00, 0.74, 0.80) * (luma * 1.55 + inCabinet * 0.26) * triggerFlash;

    color = mix(color, faultRgb, infect * 0.92) + tripFlashRgb;
  }

  float finalMask = farFade * nearFade * verticalFade;
  color *= finalMask;

  // V7.0 Two-Stage Forward Ignition:
  //   Stage 1 (uPowerOn in [0.00, 0.45]): Near-field wrap (worldZ > -38m) at restrained 18–24% cool cyan/blue + ballast flicker
  //   Stage 2 (uPowerOn in [0.45, 1.00]): High-energy NEAR -> FAR light wave roaring forward with 1.25x -> 1.0x overshoot!
  if (uPowerOn < 0.999) {
    float bayPwrSeed = hash12(vec2(bayIndex * 1.7 + rackTierIdx * 13.0, sideSeed + 5.1));
    float nearZone = smoothstep(-46.0, -14.0, worldZ);

    // Stage 1: restrained near-field cool cyan/blue ballast wrap (18%–24% luminance)
    float s1 = clamp(uPowerOn / 0.45, 0.0, 1.0);
    float s1Flicker = 0.72 + 0.28 * step(0.28, sin(uTime * 34.0 + bayPwrSeed * 19.0));
    float stage1Mask = nearZone * smoothstep(0.0, 0.65, s1) * 0.24 * s1Flicker;

    // Stage 2: near-to-far wavefront (distFromNear: 0 at camera -> 1 at vanishing point)
    float s2 = clamp((uPowerOn - 0.45) / 0.55, 0.0, 1.0);
    float distFromNear = 1.0 - depthNorm;
    float waveFront = s2 * 1.28 - (distFromNear * 0.96 + bayPwrSeed * 0.16);
    float stage2Mask = 0.0;
    if (waveFront > 0.0) {
      float rise = smoothstep(0.0, 0.09, waveFront);
      // 1.25x bright leading wave crest -> settles cleanly to 1.0x!
      float crest = 1.0 + 0.28 * exp(-pow((waveFront - 0.11) * 9.0, 2.0));
      stage2Mask = rise * crest;
    }

    vec3 stage1Col = mix(color, vec3(0.18, 0.78, 1.0) * dot(color, vec3(0.3, 0.55, 0.25)), 0.55);
    color = mix(stage1Col * stage1Mask, color * max(stage1Mask, stage2Mask), smoothstep(0.0, 0.12, stage2Mask));
  }

  fragColor = vec4(color, 1.0);
}
`;

const RAIL_VS = `#version 300 es
precision highp float;
in vec3 aPos;
in vec3 aColor;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform float uWallHeightScale;

out float vZ;
out vec3 vColor;

void main() {
  vZ = aPos.z;
  vColor = aColor;
  gl_Position = uProj * uView * uModel * vec4(aPos.x, aPos.y * uWallHeightScale, aPos.z, 1.0);
}
`;

const RAIL_FS = `#version 300 es
precision highp float;
uniform float uFarZ;
uniform float uNearZ;
uniform float uExitZ;
uniform float uTime;

in float vZ;
in vec3 vColor;
out vec4 fragColor;

void main() {
  if (vZ < uExitZ) discard;
  float t = clamp((vZ - uFarZ) / (uNearZ - uFarZ), 0.0, 1.0);
  float wave = 0.86 + 0.14 * sin(vZ * 0.08 + uTime * 3.0);
  float farFade = smoothstep(0.0, 0.12, t);
  float nearFade = 1.0 - smoothstep(0.92, 1.0, t);
  float alpha = farFade * nearFade * 0.26 * wave;
  fragColor = vec4(vColor * alpha, 1.0);
}
`;

const STREAK_VS = `#version 300 es
precision highp float;
in vec2 aQuadPos;
in vec2 aQuadUv;
in vec3 aAnchor;
in vec4 aParams;
in vec3 aColorA;
in vec3 aColorB;
in vec4 aFlags;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform float uTime;
uniform float uTravel;
uniform float uExitZ;
uniform float uNearWrapZ;
uniform float uCorridorDepth;
uniform float uLengthScale;
uniform float uFlickerRate;
uniform float uWallHeightScale;

out vec2 vUv;
out vec3 vColorA;
out vec3 vColorB;
out float vIsDual;
out float vAlpha;
out float vFlicker;
out float vDepthNorm;
out float vVisRank;

void main() {
  vUv = aQuadUv;
  vColorA = aColorA;
  vColorB = aColorB;
  vIsDual = aFlags.x;
  vVisRank = aFlags.z;

  float farZ = uNearWrapZ - uCorridorDepth;
  float rawZ = aAnchor.z + uTravel * aParams.z;
  float wrappedZ = farZ + mod(mod(rawZ - farZ, uCorridorDepth) + uCorridorDepth, uCorridorDepth);

  float lengthZ = aParams.x * uLengthScale;
  float distFromCam = max(1.5, -wrappedZ);
  float ribbonHalfHeight = (aParams.y * 0.38 + distFromCam * 0.0012) * 2.0;

  float localZ = wrappedZ + aQuadPos.x * lengthZ;
  float localY = aAnchor.y * uWallHeightScale + aQuadPos.y * ribbonHalfHeight * 2.0;
  float localX = aAnchor.x;

  float t = uTime * aFlags.y * uFlickerRate + aParams.w;
  float carrier = 0.5 + 0.5 * sin(t * 2.1);
  float burst = pow(0.5 + 0.5 * sin(t * 6.3 + aParams.w * 1.9), 4.0);
  vFlicker = 0.38 + 0.55 * carrier + 0.45 * burst;

  float depthNorm = clamp((wrappedZ - farZ) / uCorridorDepth, 0.0, 1.0);
  vDepthNorm = depthNorm;
  float farFade = smoothstep(0.0, 0.14, depthNorm);
  float nearFade = 1.0 - smoothstep(0.92, 0.995, depthNorm);
  float exitMask = smoothstep(uExitZ - 4.0, uExitZ + 6.0, wrappedZ);
  vAlpha = farFade * nearFade * exitMask;

  gl_Position = uProj * uView * uModel * vec4(localX, localY, localZ, 1.0);
}
`;

const STREAK_FS = `#version 300 es
precision highp float;
uniform float uGlowBoost;
uniform float uAlertLevel;

in vec2 vUv;
in vec3 vColorA;
in vec3 vColorB;
in float vIsDual;
in float vAlpha;
in float vFlicker;
in float vDepthNorm;
in float vVisRank;
out vec4 fragColor;

void main() {
  if (vAlpha < 0.004) discard;

  float along = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
  float dy = abs(vUv.y - 0.5) * 2.0;
  float core = exp(-dy * dy * 92.0);
  float halo = exp(-dy * 6.5) * 0.26;

  vec3 baseColor = vColorA;
  float midHotspot = 0.0;
  if (vIsDual > 0.5) {
    baseColor = mix(vColorA, vColorB, smoothstep(0.40, 0.60, vUv.x));
    float dMid = abs(vUv.x - 0.5);
    midHotspot = exp(-dMid * dMid * 150.0) * exp(-dy * dy * 45.0) * 0.85;
  }
  float streakInfect = 0.0;
  if (uAlertLevel > 0.005) {
    streakInfect = smoothstep(uAlertLevel + 0.05, uAlertLevel - 0.05, vVisRank);
    vec3 alertTint = mix(vec3(1.0, 0.12, 0.32), vec3(1.0, 0.22, 0.66), vUv.x);
    baseColor = mix(baseColor, alertTint, streakInfect * 0.90);
  }

  float tipDistX = (vUv.x - 0.955) * 24.0;
  float tipDistY = (vUv.y - 0.5) * 5.2;
  float tipSpark = exp(-(tipDistX * tipDistX + tipDistY * tipDistY) * 2.8);

  vec3 coreTint = mix(baseColor, vec3(0.97, 0.99, 1.0), 0.18 + streakInfect * 0.14);
  vec3 rgb = baseColor * halo
           + coreTint * core * 1.18
           + mix(baseColor, vec3(1.0), 0.75) * (midHotspot + tipSpark * 0.82);

  float intensity = vFlicker * vAlpha * uGlowBoost * (0.42 + 0.65 * vDepthNorm);
  fragColor = vec4(rgb * along * intensity, 1.0);
}
`;

const BLADE_BAR_VS = `#version 300 es
precision highp float;
in vec2 aQuadPos;
in vec3 aAnchor;
in vec3 aParams;
in vec3 aColor;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform float uTime;
uniform float uTravel;
uniform float uExitZ;
uniform float uNearWrapZ;
uniform float uCorridorDepth;
uniform float uFlickerRate;
uniform float uWallHeightScale;

out vec3 vColor;
out float vAlpha;
out float vSeed;

void main() {
  float farZ = uNearWrapZ - uCorridorDepth;
  float rawZ = aAnchor.z + uTravel;
  float wrappedZ = farZ + mod(mod(rawZ - farZ, uCorridorDepth) + uCorridorDepth, uCorridorDepth);

  float depthNorm = clamp((wrappedZ - farZ) / uCorridorDepth, 0.0, 1.0);
  float farFade = smoothstep(0.0, 0.14, depthNorm);
  float nearFade = 1.0 - smoothstep(0.93, 0.99, depthNorm);
  float exitMask = step(uExitZ, wrappedZ);

  float blink = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * aParams.z * uFlickerRate + aParams.y));
  vColor = aColor;
  vAlpha = farFade * nearFade * exitMask * blink * 0.72;
  vSeed = fract(aParams.y * 0.15915494);

  float localZ = wrappedZ + aQuadPos.x * aParams.x;
  float localY = aAnchor.y * uWallHeightScale + aQuadPos.y * 0.082;
  gl_Position = uProj * uView * uModel * vec4(aAnchor.x, localY, localZ, 1.0);
}
`;

const BLADE_BAR_FS = `#version 300 es
precision highp float;
uniform float uAlertLevel;
in vec3 vColor;
in float vAlpha;
in float vSeed;
out vec4 fragColor;

void main() {
  if (vAlpha < 0.004) discard;
  vec3 col = vColor;
  if (uAlertLevel > 0.005) {
    float bladeInfect = smoothstep(uAlertLevel + 0.05, uAlertLevel - 0.05, vSeed);
    col = mix(vColor, vec3(1.0, 0.14, 0.36), bladeInfect * 0.90);
  }
  fragColor = vec4(col * vAlpha, 1.0);
}
`;

const FLARE_VS = `#version 300 es
precision highp float;
in vec2 aQuadPos;
in vec2 aQuadUv;

uniform mat4 uView;
uniform mat4 uProj;
uniform float uScale;
uniform vec3 uStarPos;

out vec2 vUv;

void main() {
  vUv = aQuadUv;
  vec3 pos = vec3(uStarPos.xy + aQuadPos * uScale, uStarPos.z);
  gl_Position = uProj * uView * vec4(pos, 1.0);
}
`;

const FLARE_FS = `#version 300 es
precision highp float;
uniform float uTime;
uniform float uIntensity;
uniform float uBoost;
uniform float uBeatPulse;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);

  // V7.0 Alive Gravity Beacon: low-freq breathing + 130 BPM beat spike surge (+45%–70%) + high-freq star shimmer!
  float breathe = 1.0 + 0.08 * sin(uTime * 2.4) + 0.04 * sin(uTime * 5.7 + 0.8);
  float shimmer = 1.0 + 0.14 * sin(uTime * 16.5) * (1.0 + uBoost * 1.2) + uBeatPulse * 0.52;
  float spikeReach = 1.0 + uBeatPulse * 0.62 + uBoost * 0.22;
  float scale = (1.0 + uBoost * 0.25 + uBeatPulse * 0.14) * breathe;
  vec2 sp = p / scale;
  float sr = length(sp);

  float outerMist = exp(-sr * 3.2) * 0.34;
  float midHalo   = exp(-sr * 9.0) * 0.68;
  float innerGlow = exp(-sr * 26.0) * 1.25;

  float ang = 0.04;
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 rp = vec2(ca * sp.x - sa * sp.y, sa * sp.x + ca * sp.y);

  float decaySpike = 7.4 / spikeReach;
  float horizSpike = exp(-abs(rp.y) * 230.0) * exp(-abs(rp.x) * decaySpike);
  float horizSoft  = exp(-abs(rp.y) * 58.0) * exp(-abs(rp.x) * (decaySpike * 1.35)) * 0.28;
  float vertSpike  = exp(-abs(rp.x) * 235.0) * exp(-abs(rp.y) * (decaySpike * 1.08));
  float vertSoft   = exp(-abs(rp.x) * 62.0) * exp(-abs(rp.y) * (decaySpike * 1.42)) * 0.25;

  vec2 dp = vec2(0.7071 * (sp.x - sp.y), 0.7071 * (sp.x + sp.y));
  float diagA = exp(-abs(dp.y) * 220.0) * exp(-abs(dp.x) * (20.0 / spikeReach)) * 0.28;
  float diagB = exp(-abs(dp.x) * 220.0) * exp(-abs(dp.y) * (20.0 / spikeReach)) * 0.28;

  float coreHot = (exp(-sr * 78.0) * 2.5 + exp(-sr * 175.0) * 4.2) * (1.0 + uBeatPulse * 0.45);

  vec3 deepPlum   = vec3(0.36, 0.04, 0.30);
  vec3 hotMagenta = vec3(0.96, 0.22, 0.64);
  vec3 softPink   = vec3(1.00, 0.56, 0.84);
  vec3 whiteCore  = vec3(1.00, 0.96, 0.99);

  vec3 color = deepPlum * outerMist
             + mix(deepPlum, hotMagenta, 0.68) * midHalo
             + softPink * innerGlow
             + mix(hotMagenta, softPink, 0.65) * (horizSpike + vertSpike) * 1.65 * shimmer
             + hotMagenta * (horizSoft + vertSoft + diagA + diagB) * (1.0 + uBeatPulse * 0.35)
             + whiteCore * coreHot;

  float edgeMask = 1.0 - smoothstep(0.68, 0.98, r);
  color *= edgeMask * uIntensity;
  fragColor = vec4(color, 1.0);
}
`;

const POST_VS = `#version 300 es
precision highp float;
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const POST_FS = `#version 300 es
precision highp float;
uniform sampler2D uSceneTex;
uniform vec2 uTexel;
uniform float uAberration;
uniform float uVignette;
uniform float uTime;

in vec2 vUv;
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 offset = vUv - 0.5;
  float dist = length(offset);
  vec2 dir = offset * dist * uAberration;

  float r = texture(uSceneTex, vUv - dir).r;
  float g = texture(uSceneTex, vUv).g;
  float b = texture(uSceneTex, vUv + dir).b;
  vec3 base = vec3(r, g, b);

  // V7.0 12-tap dual-radius volumetric cinema Bloom -> lush glowing ice-wall atmosphere!
  vec3 bloom = vec3(0.0);
  vec2 t1 = uTexel * 3.0;
  vec2 t2 = uTexel * 8.5;
  vec2 t3 = uTexel * 16.5;
  float th = 0.28;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2( t1.x, 0.0)).rgb - th);
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(-t1.x, 0.0)).rgb - th);
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(0.0,  t1.y)).rgb - th);
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(0.0, -t1.y)).rgb - th);

  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2( t2.x,  t2.y)).rgb - th) * 0.72;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(-t2.x,  t2.y)).rgb - th) * 0.72;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2( t2.x, -t2.y)).rgb - th) * 0.72;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(-t2.x, -t2.y)).rgb - th) * 0.72;

  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2( t3.x, 0.0)).rgb - th) * 0.48;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(-t3.x, 0.0)).rgb - th) * 0.48;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(0.0,  t3.y)).rgb - th) * 0.48;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(0.0, -t3.y)).rgb - th) * 0.48;
  bloom *= 0.165;

  vec3 color = acesToneMap((base + bloom) * 1.10);

  float vig = smoothstep(0.98, 0.24, dist * (1.0 + uVignette));
  color *= mix(0.68, 1.0, vig);

  float grain = (hash12(vUv * 1024.0 + fract(uTime)) - 0.5) * 0.010;
  color = max(vec3(0.015, 0.014, 0.035), color + grain);

  fragColor = vec4(color, 1.0);
}
`;

// ============================================================================
// Offscreen WebGL2 Pipeline Singleton (Lazy-Initialized, Resize-Safe)
// ============================================================================

let glState = null;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`WebGL2 shader compile failed: ${log}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`WebGL2 program link failed: ${log}`);
  }
  return prog;
}

function initWebGL2Corridor(width, height) {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const wallProg = createProgram(gl, SERVER_WALL_VS, SERVER_WALL_FS);
  const railProg = createProgram(gl, RAIL_VS, RAIL_FS);
  const streakProg = createProgram(gl, STREAK_VS, STREAK_FS);
  const bladeProg = createProgram(gl, BLADE_BAR_VS, BLADE_BAR_FS);
  const flareProg = createProgram(gl, FLARE_VS, FLARE_FS);
  const postProg = createProgram(gl, POST_VS, POST_FS);

  // 1. Server Wall Quad VAO (`CORRIDOR_DEPTH × 2*WALL_HALF_HEIGHT`)
  const hw = CORRIDOR_DEPTH * 0.5;
  const hh = WALL_HALF_HEIGHT;
  const wallVerts = new Float32Array([
    -hw, -hh, 0,  0, 0,
     hw, -hh, 0,  1, 0,
     hw,  hh, 0,  1, 1,
    -hw, -hh, 0,  0, 0,
     hw,  hh, 0,  1, 1,
    -hw,  hh, 0,  0, 1,
  ]);
  const wallVao = gl.createVertexArray();
  gl.bindVertexArray(wallVao);
  const wallVbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, wallVbo);
  gl.bufferData(gl.ARRAY_BUFFER, wallVerts, gl.STATIC_DRAW);
  const wPosLoc = gl.getAttribLocation(wallProg, 'aPos');
  const wUvLoc = gl.getAttribLocation(wallProg, 'aUv');
  gl.enableVertexAttribArray(wPosLoc);
  gl.vertexAttribPointer(wPosLoc, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(wUvLoc);
  gl.vertexAttribPointer(wUvLoc, 2, gl.FLOAT, false, 20, 12);

  // 2. Perspective Rail Lines VAO
  const tierYs = computeRailTierYs();
  const railColors = [
    [0.32, 0.25, 0.39],
    [0.23, 0.33, 0.44],
    [0.42, 0.31, 0.22],
  ];
  const buildRailVao = (localX) => {
    const data = new Float32Array(tierYs.length * 2 * 6);
    for (let i = 0; i < tierYs.length; i++) {
      const y = tierYs[i];
      const c = railColors[i % railColors.length];
      const o = i * 12;
      data[o]     = localX; data[o + 1] = y; data[o + 2] = NEAR_WRAP_Z;
      data[o + 3] = c[0];   data[o + 4] = c[1]; data[o + 5] = c[2];
      data[o + 6] = localX; data[o + 7] = y; data[o + 8] = VANISHING_Z;
      data[o + 9] = c[0];   data[o + 10] = c[1]; data[o + 11] = c[2];
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const pLoc = gl.getAttribLocation(railProg, 'aPos');
    const cLoc = gl.getAttribLocation(railProg, 'aColor');
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(cLoc);
    gl.vertexAttribPointer(cLoc, 3, gl.FLOAT, false, 24, 12);
    return { vao, count: tierYs.length * 2 };
  };
  const leftRails = buildRailVao(0.04);
  const rightRails = buildRailVao(-0.04);

  const unitQuad = new Float32Array([
    -0.5, -0.5,  0, 0,
     0.5, -0.5,  1, 0,
     0.5,  0.5,  1, 1,
    -0.5, -0.5,  0, 0,
     0.5,  0.5,  1, 1,
    -0.5,  0.5,  0, 1,
  ]);
  const unitQuadVbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, unitQuadVbo);
  gl.bufferData(gl.ARRAY_BUFFER, unitQuad, gl.STATIC_DRAW);

  // 3. Instanced Optical Light Streaks (clipped strictly within WALL_HALF_HEIGHT = 12.2)
  const streakRand = createSeededRandom(20261216);
  const streakLeftData = [];
  const streakRightData = [];
  for (let i = 0; i < STREAK_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const y = tierYs[Math.floor(streakRand() * tierYs.length)] + (streakRand() - 0.5) * 0.035;
    const stratum = (i + streakRand()) / STREAK_COUNT;
    const z = NEAR_WRAP_Z - stratum * CORRIDOR_DEPTH;
    const length = 6.5 + Math.pow(streakRand(), 1.35) * 21.0;
    const thickness = 0.032 + streakRand() * 0.025;
    const speedRatio = 0.88 + streakRand() * 0.34;
    const phase = streakRand() * Math.PI * 2;
    const flickerFreq = 1.2 + streakRand() * 3.8;
    const colA = pickPaletteRgb(streakRand);
    const isDual = streakRand() < 0.24 ? 1.0 : 0.0;
    const colB = isDual > 0.5 ? pickPaletteRgb(streakRand) : colA;
    const visRank = streakRand();
    const localX = side === -1 ? 0.16 : -0.16;

    const arr = side === -1 ? streakLeftData : streakRightData;
    arr.push(
      localX, y, z,
      length, thickness, speedRatio, phase,
      colA[0], colA[1], colA[2],
      colB[0], colB[1], colB[2],
      isDual, flickerFreq, visRank, side
    );
  }

  const buildStreakVao = (flatArr) => {
    const stride = 17 * 4;
    const count = flatArr.length / 17;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, unitQuadVbo);
    const qpLoc = gl.getAttribLocation(streakProg, 'aQuadPos');
    const quLoc = gl.getAttribLocation(streakProg, 'aQuadUv');
    gl.enableVertexAttribArray(qpLoc);
    gl.vertexAttribPointer(qpLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(quLoc);
    gl.vertexAttribPointer(quLoc, 2, gl.FLOAT, false, 16, 8);

    const instVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flatArr), gl.STATIC_DRAW);

    const bindInst = (name, size, byteOff) => {
      const loc = gl.getAttribLocation(streakProg, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, byteOff);
      gl.vertexAttribDivisor(loc, 1);
    };
    bindInst('aAnchor', 3, 0);
    bindInst('aParams', 4, 12);
    bindInst('aColorA', 3, 28);
    bindInst('aColorB', 3, 40);
    bindInst('aFlags', 4, 52);

    return { vao, count };
  };
  const leftStreaks = buildStreakVao(streakLeftData);
  const rightStreaks = buildStreakVao(streakRightData);

  // 4. Instanced 3D Protruding Blade Light Bars (strictly within `±WALL_HALF_HEIGHT * 0.90`)
  const bladeRand = createSeededRandom(773109);
  const totalBays = Math.floor(CORRIDOR_DEPTH / RACK_BAY_LENGTH);
  const bladePitchY = 10.4 / 26;
  const maxBladeRows = Math.floor((WALL_HALF_HEIGHT * 0.90) / bladePitchY);
  const bladeLeftData = [];
  const bladeRightData = [];
  for (let i = 0; i < BLADE_BAR_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bayIdx = Math.floor(bladeRand() * totalBays);
    const bayZ = NEAR_WRAP_Z - (bayIdx + 0.5) * RACK_BAY_LENGTH;
    const rowOff = Math.floor((bladeRand() * 2 - 1) * maxBladeRows);
    const y = (rowOff + 0.5) * bladePitchY;
    const lenZ = RACK_BAY_LENGTH * (0.42 + bladeRand() * 0.36);
    const z = bayZ + (bladeRand() - 0.5) * (RACK_BAY_LENGTH * 0.14);
    const phase = bladeRand() * Math.PI * 2;
    const freq = 1.6 + bladeRand() * 4.8;
    const col = pickPaletteRgb(bladeRand);
    const localX = side === -1 ? 0.08 : -0.08;

    const arr = side === -1 ? bladeLeftData : bladeRightData;
    arr.push(localX, y, z, lenZ, phase, freq, col[0], col[1], col[2]);
  }

  const buildBladeVao = (flatArr) => {
    const stride = 9 * 4;
    const count = flatArr.length / 9;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, unitQuadVbo);
    const qpLoc = gl.getAttribLocation(bladeProg, 'aQuadPos');
    gl.enableVertexAttribArray(qpLoc);
    gl.vertexAttribPointer(qpLoc, 2, gl.FLOAT, false, 16, 0);

    const instVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flatArr), gl.STATIC_DRAW);

    const bindInst = (name, size, byteOff) => {
      const loc = gl.getAttribLocation(bladeProg, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, byteOff);
      gl.vertexAttribDivisor(loc, 1);
    };
    bindInst('aAnchor', 3, 0);
    bindInst('aParams', 3, 12);
    bindInst('aColor', 3, 24);
    return { vao, count };
  };
  const leftBlades = buildBladeVao(bladeLeftData);
  const rightBlades = buildBladeVao(bladeRightData);

  // 5. Center Starburst Quad VAO
  const flareVao = gl.createVertexArray();
  gl.bindVertexArray(flareVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, unitQuadVbo);
  const fPosLoc = gl.getAttribLocation(flareProg, 'aQuadPos');
  const fUvLoc = gl.getAttribLocation(flareProg, 'aQuadUv');
  gl.enableVertexAttribArray(fPosLoc);
  gl.vertexAttribPointer(fPosLoc, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(fUvLoc);
  gl.vertexAttribPointer(fUvLoc, 2, gl.FLOAT, false, 16, 8);

  // 6. Post-Process Fullscreen Quad VAO
  const postVao = gl.createVertexArray();
  gl.bindVertexArray(postVao);
  const postVbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, postVbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]),
    gl.STATIC_DRAW
  );
  const postLoc = gl.getAttribLocation(postProg, 'aPos');
  gl.enableVertexAttribArray(postLoc);
  gl.vertexAttribPointer(postLoc, 2, gl.FLOAT, false, 0, 0);

  // 7. Offscreen Scene FBO
  const fbo = gl.createFramebuffer();
  const sceneTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, sceneTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const centerZ = NEAR_WRAP_Z - CORRIDOR_DEPTH * 0.5;

  return {
    canvas,
    gl,
    width,
    height,
    fbo,
    sceneTex,
    wallProg,
    railProg,
    streakProg,
    bladeProg,
    flareProg,
    postProg,
    wallVao,
    leftRails,
    rightRails,
    leftStreaks,
    rightStreaks,
    leftBlades,
    rightBlades,
    flareVao,
    postVao,
    centerZ,
  };
}

function ensureWebGL2Corridor(targetW, targetH) {
  const w = Math.min(1920, Math.max(640, Math.round(targetW)));
  const h = Math.min(1080, Math.max(360, Math.round(targetH)));
  if (!glState) {
    glState = initWebGL2Corridor(w, h);
    return glState;
  }
  if (glState.width !== w || glState.height !== h) {
    const { gl, canvas, sceneTex } = glState;
    canvas.width = w;
    canvas.height = h;
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    glState.width = w;
    glState.height = h;
  }
  return glState;
}

function renderWebGL2Frame(st, lt, beat, opts = {}) {
  const { gl, width, height } = st;
  const baseCh = evaluateCorridorChoreography(Math.max(0, lt), beat);
  const ch = opts.camOverride ? { ...baseCh, ...opts.camOverride } : baseCh;
  const powerOn = opts.powerOn !== undefined ? clamp(opts.powerOn, 0, 1) : 1.0;
  const travel = opts.travelOverride !== undefined ? opts.travelOverride : integrateTravelDistance(Math.max(0, lt));
  const exitZ = HALL_EXIT_COORD + travel;

  const proj = mat4Perspective(ch.fov * DEG, width / height, 0.1, 460.0);
  const view = buildCameraViewMatrix(ch.posX, ch.posY, ch.pitch, ch.yaw, ch.roll);

  // Dynamic corridor wall matrices (supports Shot 3's 90° hydraulic trench compression!)
  const { leftGroupModel, rightGroupModel, leftWallModel, rightWallModel } = computeWallMatrices(
    ch.corridorHalfW,
    ch.wallSplayDeg,
    st.centerZ
  );

  // Analytically solve world-space star position so that during `lt ∈ [12.45, 13.15s]` it converges
  // smoothly onto EXACT NDC `(0, +0.02)` (screen `w * 0.5, h * 0.49`) regardless of `roll = π`!
  const alignP = smoothstep(12.45, 13.10, lt);
  const targetCamY = 0.02 * Math.abs(ch.starZ) * Math.tan(ch.fov * 0.5 * DEG) * alignP;
  // Inverse RotZ(-roll) is RotZ(+roll): maps camera-space `(0, targetCamY)` to `(-sin(roll)*targetCamY, cos(roll)*targetCamY)`
  const starWorldX = -Math.sin(ch.roll) * targetCamY;
  const starWorldY = Math.cos(ch.roll) * targetCamY;
  const starWorldZ = ch.starZ;

  // --- PASS 1: Render 3D Additive Server Corridor into Offscreen FBO ---
  gl.bindFramebuffer(gl.FRAMEBUFFER, st.fbo);
  gl.viewport(0, 0, width, height);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.clearColor(0.016, 0.015, 0.039, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  if (exitZ < NEAR_WRAP_Z) {
    const wallHalfHeight = ch.wallHalfHeight || WALL_HALF_HEIGHT;
    const wallHeightScale = wallHalfHeight / WALL_HALF_HEIGHT;

    // 1a. Left & Right Monolith 42U Procedural Server Rack Walls (dynamically towers to 39m during crush!)
    gl.useProgram(st.wallProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.wallProg, 'uView'), false, view);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.wallProg, 'uProj'), false, proj);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uTime'), lt);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uTravel'), travel);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uExitZ'), exitZ);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uFlickerRate'), ch.flickerRate);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uLoadActivity'), ch.loadActivity);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uSpeedNorm'), ch.speedNorm);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uBoost'), ch.boost);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uBayLength'), RACK_BAY_LENGTH);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uFarZ'), VANISHING_Z);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uNearZ'), NEAR_WRAP_Z);
    const purgeLevel = ch.purgeLevel || 0.0;
    const alertLevel = ch.alertLevel || 0.0;
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uWallHalfHeight'), wallHalfHeight);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uWallHeightScale'), wallHeightScale);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uPowerOn'), powerOn);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uCenterZ'), st.centerZ);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uPurgeLevel'), purgeLevel);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uAlertLevel'), alertLevel);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uBeatPulse'), ch.beatPulse || 0);

    gl.bindVertexArray(st.wallVao);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.wallProg, 'uModel'), false, leftWallModel);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uWallSide'), -1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.wallProg, 'uModel'), false, rightWallModel);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uWallSide'), 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 1b. Perspective Guide Rails
    gl.useProgram(st.railProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.railProg, 'uView'), false, view);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.railProg, 'uProj'), false, proj);
    gl.uniform1f(gl.getUniformLocation(st.railProg, 'uFarZ'), VANISHING_Z);
    gl.uniform1f(gl.getUniformLocation(st.railProg, 'uNearZ'), NEAR_WRAP_Z);
    gl.uniform1f(gl.getUniformLocation(st.railProg, 'uExitZ'), exitZ);
    gl.uniform1f(gl.getUniformLocation(st.railProg, 'uTime'), lt);
    gl.uniform1f(gl.getUniformLocation(st.railProg, 'uWallHeightScale'), wallHeightScale);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.railProg, 'uModel'), false, leftGroupModel);
    gl.bindVertexArray(st.leftRails.vao);
    gl.drawArrays(gl.LINES, 0, st.leftRails.count);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.railProg, 'uModel'), false, rightGroupModel);
    gl.bindVertexArray(st.rightRails.vao);
    gl.drawArrays(gl.LINES, 0, st.rightRails.count);


    // 1c. Instanced 3D Protruding Blade Light Bars (ignite with Stage 2 wave!)
    if (powerOn > 0.48) {
      gl.useProgram(st.bladeProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uView'), false, view);
      gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uProj'), false, proj);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uTime'), lt);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uTravel'), travel);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uExitZ'), exitZ);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uNearWrapZ'), NEAR_WRAP_Z);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uCorridorDepth'), CORRIDOR_DEPTH);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uFlickerRate'), ch.flickerRate);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uWallHeightScale'), wallHeightScale);
      gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uAlertLevel'), alertLevel);

      gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uModel'), false, leftGroupModel);
      gl.bindVertexArray(st.leftBlades.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.leftBlades.count);

      gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uModel'), false, rightGroupModel);
      gl.bindVertexArray(st.rightBlades.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.rightBlades.count);
    }

    // 1d. Instanced High-Speed Optical Light Streaks (roar ON with Stage 2 near-to-far wave!)
    const streakOp = ch.streakOpacity * smoothstep(0.50, 1.0, powerOn);
    if (streakOp > 0.01) {
      gl.useProgram(st.streakProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(st.streakProg, 'uView'), false, view);
      gl.uniformMatrix4fv(gl.getUniformLocation(st.streakProg, 'uProj'), false, proj);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uTime'), lt);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uTravel'), travel);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uExitZ'), exitZ);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uNearWrapZ'), NEAR_WRAP_Z);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uCorridorDepth'), CORRIDOR_DEPTH);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uLengthScale'), ch.lengthScale);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uFlickerRate'), ch.flickerRate);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uWallHeightScale'), wallHeightScale);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uGlowBoost'), streakOp);
      gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uAlertLevel'), alertLevel);

      gl.uniformMatrix4fv(gl.getUniformLocation(st.streakProg, 'uModel'), false, leftGroupModel);
      gl.bindVertexArray(st.leftStreaks.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.leftStreaks.count);

      gl.uniformMatrix4fv(gl.getUniformLocation(st.streakProg, 'uModel'), false, rightGroupModel);
      gl.bindVertexArray(st.rightStreaks.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.rightStreaks.count);
    }
  }

  // 1e. Beacon Cross-Star Singularity (exact world pos + 130 BPM beat pulse + physical approach!)
  gl.useProgram(st.flareProg);
  gl.uniformMatrix4fv(gl.getUniformLocation(st.flareProg, 'uView'), false, view);
  gl.uniformMatrix4fv(gl.getUniformLocation(st.flareProg, 'uProj'), false, proj);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uScale'), 96.0 * ch.flareScale);
  gl.uniform3f(gl.getUniformLocation(st.flareProg, 'uStarPos'), starWorldX, starWorldY, starWorldZ);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uTime'), lt);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uIntensity'), ch.flareIntensity);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uBoost'), ch.boost);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uBeatPulse'), ch.beatPulse || 0);
  gl.bindVertexArray(st.flareVao);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  // --- PASS 2: 12-Tap Volumetric Cinema Bloom + Chromatic Aberration + ACES Filmic Post-Pass ---
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, width, height);
  gl.disable(gl.BLEND);
  gl.useProgram(st.postProg);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, st.sceneTex);
  gl.uniform1i(gl.getUniformLocation(st.postProg, 'uSceneTex'), 0);
  gl.uniform2f(gl.getUniformLocation(st.postProg, 'uTexel'), 1.0 / width, 1.0 / height);
  gl.uniform1f(gl.getUniformLocation(st.postProg, 'uAberration'), ch.aberration);
  gl.uniform1f(gl.getUniformLocation(st.postProg, 'uVignette'), 0.32);
  gl.uniform1f(gl.getUniformLocation(st.postProg, 'uTime'), lt);
  gl.bindVertexArray(st.postVao);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  gl.finish();

  return {
    starScreenNorm: projectWorldToScreen(proj, view, starWorldX, starWorldY, starWorldZ, 1.0, 1.0),
  };
}

/**
 * Expose exact Scene 6A WebGL2 camera pose so Scene 5C's `ISOLATION` sign rides smoothly ahead of the lens!
 */
export function getServerCorridorCameraPose(t, beat) {
  const lt = Math.max(0, t - CORRIDOR_START_T);
  return evaluateCorridorChoreography(lt, beat);
}

/**
 * Pre-Ignition WebGL2 Corridor Renderer for Scene 5C (`117.35s – 118.36s`):
 * Stage 1 near-field 24.4m 42U server wall ballast wrap -> ZERO jump at 118.36s!
 */
export function renderServerCorridorPreIgnition(ctx, state, options = {}) {
  const { w, h, t, beat } = state;
  const {
    powerOnProgress = 0.0,
    camOverride = null,
    travelOverride = 0.0,
    alpha = 1.0,
  } = options;
  if (powerOnProgress <= 0.004 || alpha <= 0.004) return false;

  const st = ensureWebGL2Corridor(w, h);
  if (!st) return false;

  const lt = t - CORRIDOR_START_T;
  renderWebGL2Frame(st, lt, beat, {
    powerOn: powerOnProgress,
    camOverride,
    travelOverride,
  });

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(st.canvas, 0, 0, w, h);
  ctx.restore();
  return true;
}

/**
 * Main V7.0 Scene 6A renderer (`118.36s – 131.68s`).
 */
export function renderServerCorridorScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < CORRIDOR_START_T || t >= CORRIDOR_END_T) return;

  const lt = t - CORRIDOR_START_T;
  // Exact match to Scene 5C's Stage 1 -> Stage 2 Two-Stage Ignition (`0.45` at `118.32s` -> `1.0` at `119.10s`)!
  const stage1P = smoothstep(117.35, 118.32, t) * 0.45;
  const stage2P = smoothstep(118.32, 119.10, t) * 0.55;
  const powerOn = clamp(stage1P + stage2P, 0, 1);

  const handoffOut = 1 - clamp((t - CORRIDOR_HANDOFF_T) / 0.30, 0, 1);
  const masterAlpha = handoffOut;
  if (masterAlpha <= 0.004) return;

  const st = ensureWebGL2Corridor(w, h);
  let starScreen = { x: w * 0.5, y: h * 0.49 };

  if (st) {
    const res = renderWebGL2Frame(st, lt, beat, { powerOn });
    if (res?.starScreenNorm) {
      starScreen = { x: res.starScreenNorm.x * w, y: res.starScreenNorm.y * h };
    }
    ctx.save();
    ctx.globalAlpha = masterAlpha;
    ctx.drawImage(st.canvas, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = '#04040A';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Pixel-exact optical magenta cross-star anchor locked 0.0px to WebGL2 `proj * view` projection (`130.85–131.65s`)!
  if (t >= 130.85) {
    const matchIn = smoothstep(130.85, 131.32, t);
    const matchAlpha = matchIn * handoffOut;
    if (matchAlpha > 0.005) {
      const cx = starScreen.x;
      const cy = starScreen.y;
      const bassDrive = beat?.bass ?? beat?.pulse ?? 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      stampGlow(ctx, cx, cy, 135, PALETTE.eyeMagenta, 0.16 * matchAlpha, true);
      const sparkR = 122 + bassDrive * 14;
      drawStarSpark(ctx, cx, cy, sparkR, '#FF3E9D', 0.72 * matchAlpha, 0);
      drawStarSpark(ctx, cx, cy, sparkR * 0.58, PALETTE.silverWhite, 0.88 * matchAlpha, 0);
      ctx.restore();
    }
  }
}
