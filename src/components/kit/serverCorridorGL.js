/**
 * V5.5 Scene 6A (`01:58.36 – 02:11.65`, Act VI: `118.36s – 131.65s`, Real Audio BAR 64–70):
 * "If I can erase all the pointless FRAGMENTS / Then maybe you won't leave me so DISHEARTENED /
 *  Challenging your God / You have made some ILLEGAL ARGUMENTS"
 *
 * Infinite 42U Server Corridor — Zero-Dependency Pure WebGL2 GLSL Engine
 *
 * V5.5 Director-Spec Precision Calibration:
 *   1. Architectural Proportions (spacious, zero claustrophobia):
 *      - `CORRIDOR_WIDTH = 8.6`, `WALL_HALF_HEIGHT = 9.5`, `WALL_SPLAY_DEG = +2.0°`, `BASE_FOV = 70°`
 *   2. Strictly Monotonic Zero-Deceleration Velocity Curve (`dv/dt >= 0` everywhere!):
 *      - Entry (`lt = 0.00s`): calm `0.30×` cruise during left-wall Wall-Skim Whip (`0.00–4.30s`),
 *        accelerating smoothly across the whip back to center (`0.30× -> 0.68×`).
 *      - Connected Dolly Zoom Surge (`4.30–8.00s`): continues seamlessly from `0.68×` with ZERO
 *        speed drop, ramping smoothly `0.68× -> 1.15×` as FOV widens & center starlight awakens.
 *      - Single Slow Roll + 90° Breakout Surge (`8.00–12.55s`): ONE slow, comfortable axial roll
 *        (`0° -> 180°`, zero dizzying double roll!). Right as roll crosses `90°` (`lt ≈ 10.10s`),
 *        velocity surges sharply (`1.38× -> 3.05×`), physically bursting out the end of the hall!
 *   3. Real Physical Corridor Exit (`uExitZ` world-space clip, ZERO mid-air opacity fade!):
 *      - Beyond the physical end of the server hall (`worldZ < uExitZ`), racks, rails, blades,
 *        and streaks physically terminate so the final cabinet bays rush past both sides of the
 *        lens by `lt = 12.55s` (`t = 130.91s`), bursting into pure void with ONLY the blazing
 *        magenta 4-point starlight dead ahead -> pixel-exact Match Cut into `geminiCosmos3D.js`!
 *   4. Progressive Starlight Arc:
 *      - Dim/distant at entry (`0.10 -> 0.24`), awakens cleanly mid-corridor (`0.24 -> 0.95`),
 *        blazes bright during the 90° breakout surge (`0.95 -> 1.75`), settles cleanly at `131.35s`.
 *
 * 100% pure deterministic function of `state.t` & `state.beat` (zero `dt` state drift!).
 */

import { PALETTE } from '../../engine/theme.js';
import { clamp, easeInOutCubic, lerp, smoothstep } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

export const CORRIDOR_START_T = 118.36;
export const CORRIDOR_HANDOFF_T = 131.35;
export const CORRIDOR_END_T = 131.68;

const DEG = Math.PI / 180;
const BASE_VELOCITY = 54.0;

// Exact director-specified airy corridor geometry
const CORRIDOR_WIDTH = 8.6;
const WALL_HALF_HEIGHT = 9.5;
const WALL_SPLAY_DEG = 2.0;
const BASE_FOV = 70.0;

const CORRIDOR_DEPTH = 264.0;
const NEAR_WRAP_Z = 14.0;
const VANISHING_Z = -250.0;
const RACK_BAY_LENGTH = 3.3;
const RAIL_TIERS = 15;
const STREAK_COUNT = 130;
const BLADE_BAR_COUNT = 190;

// Exact wall splay transform (`computeWallTransform(8.6, +2.0, 250)`)
const SPLAY_NORM = WALL_SPLAY_DEG / 15.0;
const NEAR_HALF_WIDTH = CORRIDOR_WIDTH * (1.0 + SPLAY_NORM * 0.92);
const FAR_HALF_WIDTH = CORRIDOR_WIDTH * (1.0 - SPLAY_NORM * 0.72);
const WALL_YAW_RAD = Math.atan2(NEAR_HALF_WIDTH - FAR_HALF_WIDTH, Math.abs(VANISHING_Z));

const PALETTE_RGB = [
  { rgb: [0.235, 0.894, 1.0], weight: 0.45 },   // Electric Cyan
  { rgb: [0.941, 0.235, 0.612], weight: 0.29 }, // Neon Magenta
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

// ============================================================================
// Monotonic Zero-Deceleration Velocity & Seamless 3-Move Choreography
// ============================================================================

/**
 * Strictly monotonic non-decreasing velocity multiplier (`dv/dt >= 0` everywhere!):
 *   - `0.00–4.30s` (Wall-Skim Whip): enters calm at `0.30×`, smoothly accelerates to `0.68×`
 *   - `4.30–8.00s` (Dolly Zoom Surge): continues directly from `0.68× -> 1.15×` (ZERO slowdown!)
 *   - `8.00–10.10s` (Slow Roll `0° -> 90°`): climbs smoothly `1.15× -> 1.42×`
 *   - `10.10–12.55s` (90° Breakout Surge -> Exit): accelerates strongly `1.42× -> 3.05×`
 */
function evaluateCorridorVelocityMul(lt) {
  const t = Math.max(0, lt);
  // Base calm 0.30× entry
  const v0 = 0.30;
  // Phase 1 whip acceleration (`0.30 -> 0.68`)
  const p1 = smoothstep(1.90, 4.30, t) * 0.38;
  // Phase 2 Dolly Zoom seamless ramp (`0.68 -> 1.15`)
  const p2 = smoothstep(4.30, 8.00, t) * 0.47;
  // Phase 3a Slow Roll 0° -> 90° (`1.15 -> 1.42`)
  const p3a = smoothstep(8.00, 10.10, t) * 0.27;
  // Phase 3b 90° Breakout Hyperspeed Surge (`1.42 -> 3.05`)
  const p3b = Math.pow(smoothstep(10.00, 12.40, t), 1.35) * 1.63;
  return v0 + p1 + p2 + p3a + p3b;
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

// Physical end of the server hall: trailing edge passes behind lens (`z = +14`) at `lt = 12.55s` (`t = 130.91s`)
const CORRIDOR_EXIT_LT = 12.55;
const HALL_EXIT_COORD = -integrateTravelDistance(CORRIDOR_EXIT_LT) + NEAR_WRAP_Z;

/**
 * Pure deterministic camera pose, starlight progression & optical parameters at `lt = t - 118.36`.
 */
function evaluateCorridorChoreography(lt, beat) {
  const bassDrive = beat?.bass ?? beat?.pulse ?? 0;
  const safeMaxX = CORRIDOR_WIDTH - 2.2; // 6.4

  let posX = 0;
  let posY = 0;
  let pitch = 0;
  let yaw = 0;
  let roll = 0;
  let fov = BASE_FOV;
  let streakBoost = 0.0;
  let aberration = 0.0014;
  let shake = 0.0;

  if (lt < 4.30) {
    // Shot 1 (`0.00–4.30s`): Calm 0.3× Entry -> Wall-Skim Whip smoothly to dead center (`0.68×`)
    const p = clamp(lt / 4.30, 0, 1);
    const hugFactor = 1.0 - smoothstep(0.32, 0.86, p);
    const whipEnv = Math.sin(smoothstep(0.36, 0.96, p) * Math.PI);

    posX = -safeMaxX * 0.84 * hugFactor;
    posY = Math.sin(p * Math.PI) * 0.85 * hugFactor;
    yaw = 11.5 * DEG * hugFactor;
    pitch = 2.2 * DEG * Math.sin(p * Math.PI) * (1 - smoothstep(0.75, 1.0, p));
    roll = -11.5 * DEG * smoothstep(0.0, 0.20, p) * hugFactor;
    fov = BASE_FOV + 4.5 * whipEnv;
    streakBoost = 0.25 * smoothstep(0.45, 1.0, p);
    aberration = 0.0014 + 0.0014 * whipEnv;
    shake = 0.008 * whipEnv;
  } else if (lt < 8.00) {
    // Shot 2 (`4.30–8.00s`): Connected Hitchcock Dolly Zoom Surge (`0.68× -> 1.15×`, ZERO speed drop!)
    const p = clamp((lt - 4.30) / 3.70, 0, 1);
    // Smooth wide-angle vertigo push: starts cleanly at BASE_FOV (70°), widens to 88°, eases to 76°
    const surgeBell = Math.sin(p * Math.PI);
    const rampUp = easeInOutCubic(p);
    fov = BASE_FOV + 6.0 * rampUp + 14.5 * Math.pow(surgeBell, 0.9);
    roll = 2.2 * DEG * Math.sin(p * Math.PI);
    streakBoost = 0.25 + 0.40 * rampUp;
    aberration = 0.0016 + 0.0024 * surgeBell;
    shake = 0.012 * surgeBell;
  } else {
    // Shot 3 (`8.00–13.29s`): Single Slow Axial Roll (`0° -> 180°`) + 90° Breakout Hyperspeed Surge!
    const pRoll = clamp((lt - 8.00) / 4.55, 0, 1);
    // ONE slow, comfortable 180° roll (reaches exact 90° around lt = 10.10s!)
    roll = easeInOutCubic(pRoll) * Math.PI;
    const surge90 = smoothstep(9.95, 12.10, lt) * (1 - smoothstep(12.45, 13.05, lt));

    // Gentle orbital float during roll that settles dead-center as we exit the hall
    const orbitEnv = Math.sin(pRoll * Math.PI);
    posX = Math.sin(roll) * 0.65 * orbitEnv;
    posY = (Math.cos(roll) - 1.0) * 0.30 * orbitEnv;

    fov = lerp(BASE_FOV + 6.0, 92.0, surge90) * (1 - smoothstep(12.50, 13.15, lt)) + 58.0 * smoothstep(12.50, 13.15, lt);
    streakBoost = 0.65 + 0.85 * surge90;
    aberration = lerp(0.0022, 0.0052, surge90) * (1 - smoothstep(12.45, 13.10, lt)) + 0.0004;
    shake = 0.022 * surge90;

    // After exiting the corridor (`12.55–13.29s`), subtly align center star with `geminiCosmos3D` (`h * 0.49`)
    pitch = lerp(0, -0.011, smoothstep(12.50, 13.15, lt));
  }

  // Progressive Center Starlight Arc:
  //   - Early (`0–4.2s`): very dim / faint distant glimmer (`0.09 -> 0.24`)
  //   - Mid (`4.2–8.5s`): awakens cleanly as Dolly Zoom locks on (`0.24 -> 0.96`)
  //   - Late (`8.5–12.55s`): blazes up strongly during 90° breakout surge (`0.96 -> 1.72`)
  //   - Match Cut (`12.55–13.29s`): settles cleanly to `0.95` for pixel-exact `μ Tejat` handoff
  const starAwaken = smoothstep(3.40, 8.20, lt);
  const starBlaze = smoothstep(8.80, 12.20, lt) * (1 - smoothstep(12.50, 13.15, lt));
  const starSettle = smoothstep(12.50, 13.15, lt);
  const flareIntensity =
    lerp(0.10, 0.96, starAwaken) +
    starBlaze * 0.78 -
    starSettle * 0.04 +
    bassDrive * 0.14 * starAwaken;

  // Optical Dolly-Zoom size lock + progressive starlight growth
  const tanBase = Math.tan(BASE_FOV * 0.5 * DEG);
  const tanCur = Math.tan(fov * 0.5 * DEG);
  const fovComp = clamp(tanCur / tanBase, 0.75, 1.55);
  const flareScale =
    lerp(0.46, 1.05, starAwaken) * fovComp * (1 + starBlaze * 0.22) * (1 - starSettle * 0.15);

  const velMul = evaluateCorridorVelocityMul(lt);
  const speedNorm = clamp((velMul - 0.30) / 2.2, 0, 1.5);
  const boost = clamp((velMul - 1.35) / 1.7, 0, 1.0);

  // Deterministic beat-locked micro-trauma shake (fades to 0 once in pure void)
  const inCorridor = 1 - smoothstep(12.40, 12.75, lt);
  const shakeAmt = (shake + bassDrive * 0.006) * inCorridor;
  posX += Math.sin(lt * 41.3) * shakeAmt;
  posY += Math.cos(lt * 37.1) * shakeAmt;

  return {
    posX,
    posY,
    pitch,
    yaw,
    roll,
    fov: fov + bassDrive * 1.0 * inCorridor,
    flareIntensity,
    flareScale,
    streakBoost,
    aberration,
    speedNorm,
    boost,
    flickerRate: 0.75 + speedNorm * 0.95,
    loadActivity: 0.76 + bassDrive * 0.22,
    lengthScale: 0.72 + speedNorm * 1.15 + streakBoost * 0.55,
    streakOpacity: 0.54 + speedNorm * 0.32 + streakBoost * 0.28,
  };
}

// ============================================================================
// GLSL Shaders (Faithful 42U Server Corridor + Physical Corridor Exit `uExitZ`)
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

out vec2 vWallPos;
out vec2 vUv;

void main() {
  vUv = aUv;
  // Left wall (uWallSide=-1) rotates +90deg Y (+x -> -z); right wall (uWallSide=+1) rotates -90deg Y (+x -> +z)
  float corridorZ = uCenterZ + aPos.x * uWallSide;
  vWallPos = vec2(corridorZ, aPos.y);
  gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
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
  if (h < 0.48) return vec3(0.18, 0.88, 1.00);   // Electric Cyan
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
  return mix(0.08, 1.0, burst);
}

void main() {
  float worldZ = vWallPos.x;
  float worldY = vWallPos.y;

  // REAL PHYSICAL CORRIDOR EXIT: racks terminate cleanly at uExitZ and fly past the camera!
  if (worldZ < uExitZ) discard;
  if (abs(worldY) > uWallHalfHeight * 1.03) discard;

  // Forward-locked wall scroll coordinate (hallZ = worldZ - uTravel, synced 1:1 with 3D blade bars!)
  float scrollZ = worldZ - uTravel;

  float depthNorm = clamp((worldZ - uFarZ) / (uNearZ - uFarZ), 0.0, 1.0);
  float farFade = smoothstep(0.0, 0.12, depthNorm);
  float nearFade = 1.0 - smoothstep(0.95, 1.0, depthNorm);
  float verticalNorm = abs(worldY) / max(1.0, uWallHalfHeight);
  float verticalFade = 1.0 - smoothstep(0.76, 1.0, verticalNorm);

  float bayCoord = scrollZ / uBayLength;
  float bayIndex = floor(bayCoord);
  float bayU = fract(bayCoord);

  float sideSeed = uWallSide * 13.7;
  float bayHash = hash12(vec2(bayIndex, sideSeed));

  float rackTierHeight = 9.6;
  float rackTierIdx = floor((worldY + rackTierHeight * 0.5) / rackTierHeight);
  float rackLocalY = fract((worldY + rackTierHeight * 0.5) / rackTierHeight);

  float insideBayX = smoothstep(0.055, 0.072, bayU) * smoothstep(0.945, 0.928, bayU);
  float insideDeckY = smoothstep(0.012, 0.024, rackLocalY) * smoothstep(0.988, 0.976, rackLocalY);
  float inCabinet = insideBayX * insideDeckY;

  vec3 color = vec3(0.0);
  float cabinetBase = inCabinet * 0.014;
  color += vec3(0.008, 0.009, 0.018) * cabinetBase;

  if (bayHash > 0.58) {
    float edgeStripL = exp(-pow((bayU - 0.048) * 160.0, 2.0));
    float edgeStripR = exp(-pow((bayU - 0.952) * 160.0, 2.0));
    float stripMask = (edgeStripL + edgeStripR) * insideDeckY;
    vec3 stripCol = bayHash > 0.80 ? vec3(0.95, 0.25, 0.65) : vec3(0.18, 0.84, 1.0);
    float stripPulse = 0.65 + 0.35 * sin(uTime * 1.4 + bayHash * 25.0);
    color += stripCol * stripMask * 0.34 * stripPulse;
  }

  float bladeRows = 22.0;
  float bladeCoordY = rackLocalY * bladeRows;
  float bladeIdx = floor(bladeCoordY);
  float bladeV = fract(bladeCoordY);

  vec2 bladeId = vec2(bayIndex + rackTierIdx * 71.0, bladeIdx + sideSeed);
  vec2 bladeRand = hash22(bladeId);
  float bladeType = bladeRand.x;
  float bladeSeed = bladeRand.y;

  float inBladeY = smoothstep(0.07, 0.14, bladeV) * smoothstep(0.93, 0.86, bladeV);
  float bladeMask = inCabinet * inBladeY;

  float bladeFaceRim = (exp(-pow((bladeV - 0.14) * 45.0, 2.0)) + exp(-pow((bladeV - 0.86) * 45.0, 2.0))) * inCabinet;
  color += vec3(0.05, 0.045, 0.095) * bladeFaceRim * 0.38;

  float bU = clamp((bayU - 0.072) / 0.856, 0.0, 1.0);

  if (bladeMask > 0.01 && bladeType > 0.14) {
    vec3 primaryCol = pickServerColor(fract(bladeSeed * 3.17));
    vec3 accentCol  = pickServerColor(fract(bladeSeed * 7.41 + 0.37));

    float ventGridX = smoothstep(0.25, 0.65, sin(bU * 95.0) * 0.5 + 0.5);
    float ventGridY = smoothstep(0.25, 0.65, sin(bladeV * 24.0) * 0.5 + 0.5);
    float ventGlow = ventGridX * ventGridY * smoothstep(0.18, 0.35, bladeV) * smoothstep(0.82, 0.65, bladeV);
    color += primaryCol * ventGlow * 0.026 * uLoadActivity * bladeMask;

    if (bladeType < 0.54) {
      float cols = bladeSeed > 0.5 ? 12.0 : 8.0;
      if (bU > 0.10 && bU < 0.86) {
        float cellX = (bU - 0.10) / 0.76 * cols;
        float colIdx = floor(cellX);
        float cu = fract(cellX);

        float ledHash = hash12(bladeId + vec2(colIdx * 3.7, 1.9));
        float stretch = 1.0 + uSpeedNorm * 0.35 + uBoost * 0.6;

        vec2 dTop = vec2((cu - 0.28) * 3.8 / stretch, (bladeV - 0.62) * 6.5);
        float topDot = exp(-dot(dTop, dTop) * 3.2);
        float topCore = exp(-dot(dTop, dTop) * 16.0);

        vec2 dBot = vec2((cu - 0.28) * 3.8 / stretch, (bladeV - 0.36) * 6.5);
        float botDot = exp(-dot(dBot, dBot) * 3.2);
        float botCore = exp(-dot(dBot, dBot) * 16.0);

        float bayDivider = exp(-pow((cu - 0.04) * 38.0, 2.0)) * 0.04;
        color += vec3(0.06, 0.06, 0.11) * bayDivider * bladeMask;

        float driveOnline = step(0.16, ledHash);
        float ioBlink = serverBlink(uTime, ledHash + bladeSeed, (1.6 + ledHash * 4.8) * uFlickerRate);

        vec3 powerCol = ledHash > 0.85 ? vec3(0.95, 0.26, 0.65) : vec3(0.20, 0.88, 1.0);
        vec3 ioCol = pickServerColor(fract(ledHash * 2.9 + 0.52));

        color += (powerCol * topDot * 0.55 + mix(powerCol, vec3(1.0), 0.55) * topCore * 0.95) * driveOnline * bladeMask;
        color += (ioCol * botDot * 0.65 + mix(ioCol, vec3(1.0), 0.5) * botCore * 1.15) * ioBlink * driveOnline * uLoadActivity * bladeMask;
      }
    } else if (bladeType < 0.82) {
      float barStart = 0.08 + bladeSeed * 0.12;
      float barEnd = 0.90 - fract(bladeSeed * 5.3) * 0.18;
      float barMaskX = smoothstep(barStart, barStart + 0.02, bU) * smoothstep(barEnd, barEnd - 0.02, bU);

      float dy = abs(bladeV - 0.50) * 2.0;
      float barCore = exp(-dy * dy * 48.0);
      float barHalo = exp(-dy * 4.5) * 0.36;

      float segWave = 0.82 + 0.18 * smoothstep(-0.2, 0.3, sin(bU * 52.0));
      float blinkMod = 0.55 + 0.55 * serverBlink(uTime, bladeSeed, (1.1 + bladeSeed * 2.4) * uFlickerRate);
      float scanPulse = 0.82 + 0.38 * exp(-pow((bU - fract(uTime * 0.45 * uFlickerRate + bladeSeed)) * 6.0, 2.0));

      vec3 barCol = primaryCol;
      if (bladeSeed > 0.62) {
        barCol = mix(primaryCol, accentCol, smoothstep(0.42, 0.58, bU));
      }

      color += (barCol * barHalo + mix(barCol, vec3(0.96, 0.99, 1.0), 0.25) * barCore * 1.25)
             * barMaskX * segWave * blinkMod * scanPulse * bladeMask;
    } else {
      float ports = 16.0;
      if (bU > 0.08 && bU < 0.92) {
        float pCoord = (bU - 0.08) / 0.84 * ports;
        float pIdx = floor(pCoord);
        float pu = fract(pCoord);

        float loadLevel = 0.28 + 0.62 * (0.5 + 0.5 * sin(uTime * (1.8 + bladeSeed * 3.0) * uFlickerRate + bladeSeed * 19.0)) * uLoadActivity;
        float isLit = step(pIdx / ports, loadLevel);

        float segX = smoothstep(0.12, 0.24, pu) * smoothstep(0.88, 0.76, pu);
        float segY = smoothstep(0.28, 0.40, bladeV) * smoothstep(0.72, 0.60, bladeV);
        float segGlow = exp(-pow((bladeV - 0.5) * 4.5, 2.0)) * 0.42;

        float ratio = pIdx / ports;
        vec3 meterCol = ratio < 0.55
          ? vec3(0.18, 0.88, 1.0)
          : (ratio < 0.80 ? vec3(0.96, 0.72, 0.30) : vec3(0.98, 0.24, 0.64));

        float portJitter = 0.65 + 0.35 * serverBlink(uTime, hash12(bladeId + vec2(pIdx, 9.1)), 5.0 * uFlickerRate);
        color += meterCol * (segX * segY * 1.25 + segX * segGlow) * isLit * portJitter * bladeMask;
      }
    }

    vec2 dEarL = vec2((bU - 0.042) * 34.0, (bladeV - 0.50) * 6.0);
    float earL = exp(-dot(dEarL, dEarL) * 2.4);
    float earLBlink = 0.5 + 0.5 * serverBlink(uTime, bladeSeed + 0.41, 3.6 * uFlickerRate);
    color += vec3(0.26, 0.92, 1.0) * earL * (0.55 + 0.55 * earLBlink) * bladeMask;

    vec2 dEarR = vec2((bU - 0.958) * 34.0, (bladeV - 0.50) * 6.0);
    float earR = exp(-dot(dEarR, dEarR) * 2.4);
    float earRBlink = serverBlink(uTime, bladeSeed + 0.83, 5.2 * uFlickerRate);
    vec3 earRCol = bladeSeed > 0.55 ? vec3(0.98, 0.26, 0.66) : vec3(0.96, 0.75, 0.32);
    color += earRCol * earR * earRBlink * 1.15 * bladeMask;
  }

  // Crisp luminous rim edge right along the physical exit portal of the server hall!
  float exitDist = worldZ - uExitZ;
  float exitRim = exp(-exitDist * 1.6) * 0.48 * step(uFarZ + 2.0, uExitZ);
  color += vec3(0.96, 0.28, 0.68) * exitRim * (0.4 + 0.6 * (1.0 - verticalNorm));

  float singularityBounce = exp(-depthNorm * 12.5) * 0.14 * inCabinet;
  color += vec3(0.85, 0.18, 0.58) * singularityBounce * (0.4 + 0.6 * (1.0 - verticalNorm));

  float finalMask = farFade * nearFade * verticalFade;
  color *= finalMask;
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

out float vZ;
out vec3 vColor;

void main() {
  vZ = aPos.z;
  vColor = aColor;
  gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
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
  float alpha = farFade * nearFade * 0.24 * wave;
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

out vec2 vUv;
out vec3 vColorA;
out vec3 vColorB;
out float vIsDual;
out float vAlpha;
out float vFlicker;
out float vDepthNorm;

void main() {
  vUv = aQuadUv;
  vColorA = aColorA;
  vColorB = aColorB;
  vIsDual = aFlags.x;

  float farZ = uNearWrapZ - uCorridorDepth;
  float rawZ = aAnchor.z + uTravel * aParams.z;
  float wrappedZ = farZ + mod(mod(rawZ - farZ, uCorridorDepth) + uCorridorDepth, uCorridorDepth);

  float lengthZ = aParams.x * uLengthScale;
  float distFromCam = max(1.5, -wrappedZ);
  float ribbonHalfHeight = (aParams.y * 0.36 + distFromCam * 0.0012) * 2.0;

  float localZ = wrappedZ + aQuadPos.x * lengthZ;
  float localY = aAnchor.y + aQuadPos.y * ribbonHalfHeight * 2.0;
  float localX = aAnchor.x;

  float t = uTime * aFlags.y * uFlickerRate + aParams.w;
  float carrier = 0.5 + 0.5 * sin(t * 2.1);
  float burst = pow(0.5 + 0.5 * sin(t * 6.3 + aParams.w * 1.9), 4.0);
  vFlicker = 0.38 + 0.55 * carrier + 0.45 * burst;

  float depthNorm = clamp((wrappedZ - farZ) / uCorridorDepth, 0.0, 1.0);
  vDepthNorm = depthNorm;
  float farFade = smoothstep(0.0, 0.14, depthNorm);
  float nearFade = 1.0 - smoothstep(0.92, 0.995, depthNorm);
  // Clip streaks physically once beyond the server hall exit
  float exitMask = smoothstep(uExitZ - 4.0, uExitZ + 6.0, wrappedZ);
  vAlpha = farFade * nearFade * exitMask;

  gl_Position = uProj * uView * uModel * vec4(localX, localY, localZ, 1.0);
}
`;

const STREAK_FS = `#version 300 es
precision highp float;
uniform float uGlowBoost;

in vec2 vUv;
in vec3 vColorA;
in vec3 vColorB;
in float vIsDual;
in float vAlpha;
in float vFlicker;
in float vDepthNorm;
out vec4 fragColor;

void main() {
  if (vAlpha < 0.004) discard;

  float along = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
  float dy = abs(vUv.y - 0.5) * 2.0;
  float core = exp(-dy * dy * 98.0);
  float halo = exp(-dy * 7.0) * 0.22;

  vec3 baseColor = vColorA;
  float midHotspot = 0.0;
  if (vIsDual > 0.5) {
    baseColor = mix(vColorA, vColorB, smoothstep(0.40, 0.60, vUv.x));
    float dMid = abs(vUv.x - 0.5);
    midHotspot = exp(-dMid * dMid * 150.0) * exp(-dy * dy * 45.0) * 0.85;
  }

  float tipDistX = (vUv.x - 0.955) * 24.0;
  float tipDistY = (vUv.y - 0.5) * 5.2;
  float tipSpark = exp(-(tipDistX * tipDistX + tipDistY * tipDistY) * 2.8);

  vec3 coreTint = mix(baseColor, vec3(0.97, 0.99, 1.0), 0.18);
  vec3 rgb = baseColor * halo
           + coreTint * core * 1.15
           + mix(baseColor, vec3(1.0), 0.75) * (midHotspot + tipSpark * 0.8);

  float intensity = vFlicker * vAlpha * uGlowBoost * (0.4 + 0.65 * vDepthNorm);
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

out vec3 vColor;
out float vAlpha;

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
  vAlpha = farFade * nearFade * exitMask * blink * 0.68;

  float localZ = wrappedZ + aQuadPos.x * aParams.x;
  float localY = aAnchor.y + aQuadPos.y * 0.075;
  gl_Position = uProj * uView * uModel * vec4(aAnchor.x, localY, localZ, 1.0);
}
`;

const BLADE_BAR_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 fragColor;

void main() {
  if (vAlpha < 0.004) discard;
  fragColor = vec4(vColor * vAlpha, 1.0);
}
`;

const FLARE_VS = `#version 300 es
precision highp float;
in vec2 aQuadPos;
in vec2 aQuadUv;

uniform mat4 uView;
uniform mat4 uProj;
uniform float uScale;
uniform float uZ;

out vec2 vUv;

void main() {
  vUv = aQuadUv;
  vec3 pos = vec3(aQuadPos * uScale, uZ);
  gl_Position = uProj * uView * vec4(pos, 1.0);
}
`;

const FLARE_FS = `#version 300 es
precision highp float;
uniform float uTime;
uniform float uIntensity;
uniform float uBoost;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);

  float breathe = 1.0 + 0.055 * sin(uTime * 2.2) + 0.03 * sin(uTime * 5.3 + 0.8);
  float shimmer = 1.0 + 0.055 * sin(uTime * 11.4) * (1.0 + uBoost * 1.4);
  float scale = (1.0 + uBoost * 0.25) * breathe;
  vec2 sp = p / scale;
  float sr = length(sp);

  float outerMist = exp(-sr * 3.4) * 0.30;
  float midHalo   = exp(-sr * 9.5) * 0.62;
  float innerGlow = exp(-sr * 28.0) * 1.15;

  float ang = 0.05;
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 rp = vec2(ca * sp.x - sa * sp.y, sa * sp.x + ca * sp.y);

  float horizSpike = exp(-abs(rp.y) * 235.0) * exp(-abs(rp.x) * 8.0);
  float horizSoft  = exp(-abs(rp.y) * 62.0) * exp(-abs(rp.x) * 11.5) * 0.24;
  float vertSpike  = exp(-abs(rp.x) * 245.0) * exp(-abs(rp.y) * 8.8);
  float vertSoft   = exp(-abs(rp.x) * 68.0) * exp(-abs(rp.y) * 12.5) * 0.22;

  vec2 dp = vec2(0.7071 * (sp.x - sp.y), 0.7071 * (sp.x + sp.y));
  float diagA = exp(-abs(dp.y) * 230.0) * exp(-abs(dp.x) * 24.0) * 0.24;
  float diagB = exp(-abs(dp.x) * 230.0) * exp(-abs(dp.y) * 24.0) * 0.24;

  float coreHot = exp(-sr * 82.0) * 2.3 + exp(-sr * 185.0) * 3.8;

  vec3 deepPlum   = vec3(0.36, 0.04, 0.30);
  vec3 hotMagenta = vec3(0.96, 0.22, 0.64);
  vec3 softPink   = vec3(1.00, 0.56, 0.84);
  vec3 whiteCore  = vec3(1.00, 0.96, 0.99);

  vec3 color = deepPlum * outerMist
             + mix(deepPlum, hotMagenta, 0.68) * midHalo
             + softPink * innerGlow
             + mix(hotMagenta, softPink, 0.65) * (horizSpike + vertSpike) * 1.55 * shimmer
             + hotMagenta * (horizSoft + vertSoft + diagA + diagB)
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

  vec3 bloom = vec3(0.0);
  vec2 t1 = uTexel * 2.5;
  vec2 t2 = uTexel * 6.5;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2( t1.x, 0.0)).rgb - 0.38);
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(-t1.x, 0.0)).rgb - 0.38);
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(0.0,  t1.y)).rgb - 0.38);
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(0.0, -t1.y)).rgb - 0.38);
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2( t2.x,  t2.y)).rgb - 0.38) * 0.65;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(-t2.x,  t2.y)).rgb - 0.38) * 0.65;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2( t2.x, -t2.y)).rgb - 0.38) * 0.65;
  bloom += max(vec3(0.0), texture(uSceneTex, vUv + vec2(-t2.x, -t2.y)).rgb - 0.38) * 0.65;
  bloom *= 0.14;

  vec3 color = acesToneMap((base + bloom) * 1.08);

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

  // 3. Instanced Optical Light Streaks (clipped strictly within WALL_HALF_HEIGHT = 9.5)
  const streakRand = createSeededRandom(20261216);
  const streakLeftData = [];
  const streakRightData = [];
  for (let i = 0; i < STREAK_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const y = tierYs[Math.floor(streakRand() * tierYs.length)] + (streakRand() - 0.5) * 0.035;
    const stratum = (i + streakRand()) / STREAK_COUNT;
    const z = NEAR_WRAP_Z - stratum * CORRIDOR_DEPTH;
    const length = 6.5 + Math.pow(streakRand(), 1.35) * 21.0;
    const thickness = 0.030 + streakRand() * 0.024;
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
  const bladePitchY = 9.6 / 22;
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

  // Precomputed Static Wall Model Matrices with exact `+2°` splay (`NEAR_HALF_WIDTH`, `WALL_YAW_RAD`)
  const centerZ = NEAR_WRAP_Z - CORRIDOR_DEPTH * 0.5;
  const leftGroupModel = mat4Multiply(
    mat4Translate(-NEAR_HALF_WIDTH, 0, 0),
    mat4RotY(-WALL_YAW_RAD)
  );
  const rightGroupModel = mat4Multiply(
    mat4Translate(NEAR_HALF_WIDTH, 0, 0),
    mat4RotY(WALL_YAW_RAD)
  );

  const leftWallModel = mat4Multiply(
    leftGroupModel,
    mat4Multiply(mat4Translate(0, 0, centerZ), mat4RotY(Math.PI * 0.5))
  );
  const rightWallModel = mat4Multiply(
    rightGroupModel,
    mat4Multiply(mat4Translate(0, 0, centerZ), mat4RotY(-Math.PI * 0.5))
  );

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
    leftGroupModel,
    rightGroupModel,
    leftWallModel,
    rightWallModel,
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

function renderWebGL2Frame(st, lt, beat) {
  const { gl, width, height } = st;
  const ch = evaluateCorridorChoreography(lt, beat);
  const travel = integrateTravelDistance(lt);
  // Real world-space Z coordinate of the physical end of the server hall!
  const exitZ = HALL_EXIT_COORD + travel;

  const proj = mat4Perspective(ch.fov * DEG, width / height, 0.1, 460.0);
  const view = buildCameraViewMatrix(ch.posX, ch.posY, ch.pitch, ch.yaw, ch.roll);

  // --- PASS 1: Render 3D Additive Server Corridor into Offscreen FBO ---
  gl.bindFramebuffer(gl.FRAMEBUFFER, st.fbo);
  gl.viewport(0, 0, width, height);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.clearColor(0.016, 0.015, 0.039, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  // Only draw server corridor geometry while its trailing exit hasn't passed completely behind the lens
  if (exitZ < NEAR_WRAP_Z) {
    // 1a. Left & Right 42U Procedural Server Rack Walls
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
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uWallHalfHeight'), WALL_HALF_HEIGHT);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uCenterZ'), st.centerZ);

    gl.bindVertexArray(st.wallVao);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.wallProg, 'uModel'), false, st.leftWallModel);
    gl.uniform1f(gl.getUniformLocation(st.wallProg, 'uWallSide'), -1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.wallProg, 'uModel'), false, st.rightWallModel);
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

    gl.uniformMatrix4fv(gl.getUniformLocation(st.railProg, 'uModel'), false, st.leftGroupModel);
    gl.bindVertexArray(st.leftRails.vao);
    gl.drawArrays(gl.LINES, 0, st.leftRails.count);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.railProg, 'uModel'), false, st.rightGroupModel);
    gl.bindVertexArray(st.rightRails.vao);
    gl.drawArrays(gl.LINES, 0, st.rightRails.count);

    // 1c. Instanced 3D Protruding Blade Light Bars
    gl.useProgram(st.bladeProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uView'), false, view);
    gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uProj'), false, proj);
    gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uTime'), lt);
    gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uTravel'), travel);
    gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uExitZ'), exitZ);
    gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uNearWrapZ'), NEAR_WRAP_Z);
    gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uCorridorDepth'), CORRIDOR_DEPTH);
    gl.uniform1f(gl.getUniformLocation(st.bladeProg, 'uFlickerRate'), ch.flickerRate);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uModel'), false, st.leftGroupModel);
    gl.bindVertexArray(st.leftBlades.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.leftBlades.count);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.bladeProg, 'uModel'), false, st.rightGroupModel);
    gl.bindVertexArray(st.rightBlades.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.rightBlades.count);

    // 1d. Instanced High-Speed Optical Light Streaks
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
    gl.uniform1f(gl.getUniformLocation(st.streakProg, 'uGlowBoost'), ch.streakOpacity);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.streakProg, 'uModel'), false, st.leftGroupModel);
    gl.bindVertexArray(st.leftStreaks.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.leftStreaks.count);

    gl.uniformMatrix4fv(gl.getUniformLocation(st.streakProg, 'uModel'), false, st.rightGroupModel);
    gl.bindVertexArray(st.rightStreaks.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, st.rightStreaks.count);
  }

  // 1e. Progressive Center Vanishing-Point Magenta 4-Point Starburst Singularity
  gl.useProgram(st.flareProg);
  gl.uniformMatrix4fv(gl.getUniformLocation(st.flareProg, 'uView'), false, view);
  gl.uniformMatrix4fv(gl.getUniformLocation(st.flareProg, 'uProj'), false, proj);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uScale'), 118.0 * ch.flareScale);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uZ'), VANISHING_Z + 6.0);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uTime'), lt);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uIntensity'), ch.flareIntensity);
  gl.uniform1f(gl.getUniformLocation(st.flareProg, 'uBoost'), ch.boost);
  gl.bindVertexArray(st.flareVao);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  // --- PASS 2: Cinema Bloom + Radial Chromatic Aberration + ACES Filmic Post-Pass ---
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, width, height);
  gl.disable(gl.BLEND);
  gl.useProgram(st.postProg);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, st.sceneTex);
  gl.uniform1i(gl.getUniformLocation(st.postProg, 'uSceneTex'), 0);
  gl.uniform2f(gl.getUniformLocation(st.postProg, 'uTexel'), 1.0 / width, 1.0 / height);
  gl.uniform1f(gl.getUniformLocation(st.postProg, 'uAberration'), ch.aberration);
  gl.uniform1f(gl.getUniformLocation(st.postProg, 'uVignette'), 0.34);
  gl.uniform1f(gl.getUniformLocation(st.postProg, 'uTime'), lt);
  gl.bindVertexArray(st.postVao);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  gl.finish();
}

/**
 * Main V5.5 Scene 6A renderer (`118.36s – 131.68s`).
 */
export function renderServerCorridorScene(ctx, state) {
  const { w, h, t, beat } = state;
  if (t < CORRIDOR_START_T || t >= CORRIDOR_END_T) return;

  const lt = t - CORRIDOR_START_T;
  const enterFade = smoothstep(CORRIDOR_START_T, CORRIDOR_START_T + 0.35, t);
  const handoffOut = 1 - clamp((t - CORRIDOR_HANDOFF_T) / 0.30, 0, 1);
  const masterAlpha = enterFade * handoffOut;
  if (masterAlpha <= 0.004) return;

  const st = ensureWebGL2Corridor(w, h);

  if (st) {
    renderWebGL2Frame(st, lt, beat);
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

  // Pixel-exact optical magenta cross-star anchor once we exit the corridor (`130.91–131.65s`)
  if (t >= 130.85) {
    const matchIn = smoothstep(130.85, 131.32, t);
    const matchAlpha = matchIn * handoffOut;
    if (matchAlpha > 0.005) {
      const cx = w * 0.5;
      const cy = h * 0.49;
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
