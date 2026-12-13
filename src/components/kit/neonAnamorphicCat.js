/**
 * V5.0 Scene 5B (`01:36.25 – 01:51.05`, Act V):
 * "Oh switch my role to S to M / So we can enter the trance, the trance /
 *  If I can feel your VIBRATIONS / Then I can finally be COMPLETION"
 *
 * 3D Anamorphic Neon Circuit Sculpture (三维错视投影霓虹电路矩阵):
 * - Exists inside the EXACT SAME `#04040A` obsidian darkroom studio as Scene 5A (`neonGenderSwitch.js`),
 *   allowing a seamless one-take camera glide across `95.60s – 96.75s` with ZERO hard cut.
 * - Uses exact 3D perspective unprojection from a canonical 26-tube 2D Gemini Cat-Head neon sign
 *   (pointed violet cat ears, concave 4-point Gemini `✦` logo hairpin, electric magenta `#FF3E9D`
 *   left eye × radiant gold `#FFC94A` right eye, `ω` cat mouth & 3+3 whiskers) into a deep
 *   `Z ∈ [-360, +360]` suspended 3D neon circuit array.
 * - From the initial scrambled vantage (`yaw = -68°`, `pitch = +11.2°`), tubes scatter wildly in depth
 *   as an abstract hypnotic neon circuit installation with 1–2 beat-locked tubes striking ON at a time.
 * - On the `103.72s` Chorus 2 drop, the camera sweeps smoothly in 3D orbit while tubes cascade ON
 *   (`4 → 7 → 11 → 16 → 21 → 24 → 26`), locking dead-center at `yaw = 0.0°`, `pitch = 0.0°` on
 *   `107.85s / 108.32s` (`COMPLETION`) to reveal the razor-sharp 2D Gemini Cat-Head neon sign!
 *
 * Purely deterministic pure function of `state.t` (zero `Math.random()`, zero mutable frame drift).
 */

import { FONTS, rgba } from '../../engine/theme.js';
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

// Exact Sweet-Spot projection constants (guaranteed 1:1 exact pixel reconstruction at yaw=0, pitch=0)
const SWEET_DIST = 1280;
const BASE_FOCAL = 1060;
const SIGN_CX = 960;
const SIGN_CY = 466;
const FLOOR_WORLD_Y = 322; // Projects cleanly to y ≈ 733..736 at Z=0, matching Scene 5A worldHorizonY=736!
const RIG_CEILING_Y = -318; // Suspended overhead dark bus-bar matrix height

// Gas-discharge optical color recipes (matching Scene 5A's multi-pass Gaussian bloom craft)
const GAS_PALETTES = Object.freeze({
  violet: {
    primary: '#B578FF',
    core: '#F6EEFF',
    body: '#D0A6FF',
    bloom: '#8B46FF',
    afterglow: '#5A28B8',
    spec: '#C49BFF',
    rgb: [181, 120, 255],
  },
  indigo: {
    primary: '#8692FF',
    core: '#EEF2FF',
    body: '#B2BCFF',
    bloom: '#5A62FF',
    afterglow: '#3238A8',
    spec: '#9BA8FF',
    rgb: [134, 146, 255],
  },
  magenta: {
    primary: '#FF3E9D',
    core: '#FFF0F8',
    body: '#FF84C2',
    bloom: '#E61E88',
    afterglow: '#9E1454',
    spec: '#FF7EC0',
    rgb: [255, 62, 157],
  },
  rose: {
    primary: '#FF6EB8',
    core: '#FFF0F8',
    body: '#FFA4D4',
    bloom: '#DE429A',
    afterglow: '#9A2264',
    spec: '#FF98CE',
    rgb: [255, 110, 184],
  },
  gold: {
    primary: '#FFC94A',
    core: '#FFFBEB',
    body: '#FFE08C',
    bloom: '#FF981E',
    afterglow: '#B55B10',
    spec: '#FFD978',
    rgb: [255, 201, 74],
  },
  cyan: {
    primary: '#52EEFF',
    core: '#F2FEFF',
    body: '#9CF7FF',
    bloom: '#22B8FF',
    afterglow: '#1864B0',
    spec: '#84F2FF',
    rgb: [82, 238, 255],
  },
});

// Reusable deterministic offscreen reflection scratch buffer
let matrixReflBuffer = null;
let cachedTubes3D = null;
let cachedRigGrid3D = null;

function createOffscreenCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// --- Curve Sampling Helpers (Pure Deterministic Geometry) ---

function sampleCubic(p0, p1, p2, p3, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const uu = u * u;
    const tt = t * t;
    pts.push([
      uu * u * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + tt * t * p3[0],
      uu * u * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + tt * t * p3[1],
    ]);
  }
  return pts;
}

function sampleQuad(p0, p1, p2, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]);
  }
  return pts;
}

function joinCurves(segments) {
  const out = [];
  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    for (let i = s === 0 ? 0 : 1; i < seg.length; i++) {
      out.push(seg[i]);
    }
  }
  return out;
}

function mirrorPtsX(pts) {
  return pts.map(([u, v]) => [-u, v]).reverse();
}

function sampleOvalArc(cx, cy, rx, ry, a0, a1, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = lerp(a0, a1, i / steps);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/**
 * Sample an authentic concave 4-pointed Gemini sparkle star (`✦`) as one sleek continuous bent-glass neon tube
 * with a tiny physical electrode gap near the lower-right cusp.
 */
function sampleGeminiStar(cx, cy, radius, rotRad, pinchRatio = 0.165, stepsPerArm = 11) {
  const tips = [];
  for (let k = 0; k < 4; k++) {
    const a = rotRad + k * (Math.PI * 0.5);
    tips.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const pStart = tips[k];
    const pEnd = tips[(k + 1) % 4];
    const midA = rotRad + (k + 0.5) * (Math.PI * 0.5);
    const ctrl = [cx + Math.cos(midA) * radius * pinchRatio, cy + Math.sin(midA) * radius * pinchRatio];
    const seg = sampleQuad(pStart, ctrl, pEnd, stepsPerArm);
    for (let i = k === 0 ? 0 : 1; i < seg.length; i++) {
      pts.push(seg[i]);
    }
  }
  // Trim the last 2 points to leave an authentic ~4px glass electrode entry gap
  return pts.slice(0, pts.length - 2);
}

/**
 * Build the 26 canonical 2D Gemini Cat-Head neon tubes and unproject every vertex
 * with exact perspective inverse math into deep 3D space (`Z ∈ [-360, +360]`).
 */
function getAnamorphicTubes3D() {
  if (cachedTubes3D) return cachedTubes3D;

  // --- 1. Sculpted 2D Gemini Cat-Head Neon Artwork (u ∈ [-276, +276], v ∈ [-216, +158]) ---
  const earLOuterPts = joinCurves([
    sampleCubic([-148, -54], [-172, -112], [-176, -172], [-164, -206], 16),
    sampleQuad([-164, -206], [-158, -217], [-146, -208], 6),
    sampleCubic([-146, -208], [-116, -186], [-82, -156], [-54, -132], 14),
  ]);

  // Right ear leaves crisp ~12px optical jewelry clearance above the Gemini 4-point star hairpin at (+144, -76)!
  const earROuterPts = joinCurves([
    sampleCubic([54, -132], [82, -156], [116, -186], [146, -208], 14),
    sampleQuad([146, -208], [158, -217], [164, -206], 6),
    sampleCubic([164, -206], [171, -184], [169, -152], [158, -122], 12),
  ]);

  const earLInnerPts = joinCurves([
    sampleCubic([-134, -84], [-145, -118], [-148, -148], [-142, -166], 10),
    sampleQuad([-142, -166], [-138, -172], [-131, -166], 4),
    sampleCubic([-131, -166], [-116, -152], [-98, -136], [-82, -124], 10),
  ]);

  const earRInnerPts = joinCurves([
    sampleCubic([82, -124], [98, -136], [116, -152], [131, -166], 10),
    sampleQuad([131, -166], [138, -172], [142, -166], 4),
    sampleCubic([142, -166], [146, -152], [144, -136], [139, -120], 8),
  ]);

  const crownTopPts = sampleQuad([-44, -134], [0, -144], [44, -134], 16);
  // Dainty warm-rose cheek blush strokes tucked gently inward right below outer eye corners!
  const blushLPts = sampleQuad([-114, 58], [-104, 55], [-95, 53], 8);
  const blushRPts = sampleQuad([95, 53], [104, 55], [114, 58], 8);

  const cheekLPts = sampleCubic([-154, -36], [-174, 18], [-158, 88], [-94, 126], 20);
  const cheekRPts = sampleCubic([158, -24], [174, 24], [158, 88], [94, 126], 20);
  const chinArcPts = sampleCubic([-78, 134], [-36, 156], [36, 156], [78, 134], 18);

  // Iconic Gemini 4-pointed concave star logo hairpin (`✦`) + crisp satellite spark!
  const geminiStarMainPts = sampleGeminiStar(144, -76, 37, -0.16, 0.165, 11);
  const geminiStarSubPts = sampleGeminiStar(194, -124, 16, 0.18, 0.175, 8);

  // Heterochromatic Eyes: Left = Electric Magenta (#FF3E9D), Right = Radiant Gold (#FFC94A)
  const eyeLLashPts = joinCurves([
    sampleQuad([-128, 4], [-118, 10], [-110, -2], 6), // Playful feline outer lash flick
    sampleCubic([-110, -2], [-96, -24], [-56, -26], [-32, -2], 16),
  ]);
  const eyeLLowerPts = sampleCubic([-104, 38], [-84, 48], [-62, 48], [-42, 36], 14);
  // Sleeker tall anime cat-eye oval (`rx = 15.8, ry = 19.5`) with top electrode break tucked behind upper lash!
  const eyeLIrisPts = sampleOvalArc(-74, 12, 15.8, 19.5, -Math.PI * 0.36, Math.PI * 1.36, 28);

  const eyeRLashPts = mirrorPtsX(eyeLLashPts);
  const eyeRLowerPts = mirrorPtsX(eyeLLowerPts);
  const eyeRIrisPts = sampleOvalArc(74, 12, 15.8, 19.5, -Math.PI * 0.36, Math.PI * 1.36, 28);

  // Cute tiny inverted-triangle cat nose & `:3` / `ω` cat mouth
  const nosePts = joinCurves([
    sampleQuad([-9, 55], [0, 52], [9, 55], 6),
    sampleQuad([9, 55], [5, 62], [0, 65], 6),
    sampleQuad([0, 65], [-5, 62], [-8, 56], 6),
  ]);
  const mouthOmegaPts = joinCurves([
    sampleCubic([-34, 82], [-28, 102], [-6, 100], [0, 78], 14),
    sampleCubic([0, 78], [6, 100], [28, 102], [34, 82], 14),
  ]);

  // 3 + 3 Crisp Cat Whiskers
  const whiskerL1Pts = sampleQuad([-182, 18], [-224, 10], [-268, 4], 12);
  const whiskerL2Pts = sampleQuad([-186, 52], [-232, 52], [-276, 56], 12);
  const whiskerL3Pts = sampleQuad([-176, 84], [-218, 94], [-258, 106], 12);
  const whiskerR1Pts = mirrorPtsX(whiskerL1Pts);
  const whiskerR2Pts = mirrorPtsX(whiskerL2Pts);
  const whiskerR3Pts = mirrorPtsX(whiskerL3Pts);

  // --- 2. 26-Tube Manifest with Wide 3D Depth Distribution (`Z ∈ [-355, +355]`) ---
  // Adjacent facial strokes are assigned wildly opposing Z planes + smooth 3D Z curvature
  // so at `yaw = -68°`, the sculpture reads as a pure abstract 3D neon circuit matrix!
  const defs = [
    { id: 'ear_L_outer', pts2D: earLOuterPts, gas: 'violet', zBase: 320, zCurve: -55, lw: 1.08, role: 'ear' },
    { id: 'ear_R_outer', pts2D: earROuterPts, gas: 'violet', zBase: -295, zCurve: 50, lw: 1.08, role: 'ear' },
    { id: 'ear_L_inner', pts2D: earLInnerPts, gas: 'rose', zBase: -210, zCurve: 35, lw: 0.90, role: 'ear' },
    { id: 'ear_R_inner', pts2D: earRInnerPts, gas: 'rose', zBase: 265, zCurve: -40, lw: 0.90, role: 'ear' },
    { id: 'crown_top', pts2D: crownTopPts, gas: 'indigo', zBase: 145, zCurve: -45, lw: 0.96, role: 'face' },
    { id: 'blush_L', pts2D: blushLPts, gas: 'rose', zBase: -340, zCurve: 20, lw: 0.68, role: 'blush' },
    { id: 'blush_R', pts2D: blushRPts, gas: 'rose', zBase: 215, zCurve: -20, lw: 0.68, role: 'blush' },
    { id: 'cheek_L', pts2D: cheekLPts, gas: 'indigo', zBase: -165, zCurve: 65, lw: 1.05, role: 'face' },
    { id: 'cheek_R', pts2D: cheekRPts, gas: 'indigo', zBase: 285, zCurve: -60, lw: 1.05, role: 'face' },
    { id: 'chin_arc', pts2D: chinArcPts, gas: 'indigo', zBase: -355, zCurve: 45, lw: 1.02, role: 'face' },
    { id: 'gemini_star_main', pts2D: geminiStarMainPts, gas: 'cyan', zBase: 355, zCurve: -18, lw: 1.06, role: 'star' },
    { id: 'gemini_star_sub', pts2D: geminiStarSubPts, gas: 'cyan', zBase: -250, zCurve: 16, lw: 0.86, role: 'star' },
    { id: 'eye_L_lash', pts2D: eyeLLashPts, gas: 'magenta', zBase: -225, zCurve: 35, lw: 1.16, role: 'eyeL' },
    { id: 'eye_L_lower', pts2D: eyeLLowerPts, gas: 'magenta', zBase: 185, zCurve: -25, lw: 0.90, role: 'eyeL' },
    { id: 'eye_L_iris', pts2D: eyeLIrisPts, gas: 'magenta', zBase: 95, zCurve: -26, lw: 1.08, role: 'eyeL' },
    { id: 'eye_R_lash', pts2D: eyeRLashPts, gas: 'gold', zBase: 250, zCurve: -35, lw: 1.16, role: 'eyeR' },
    { id: 'eye_R_lower', pts2D: eyeRLowerPts, gas: 'gold', zBase: -185, zCurve: 30, lw: 0.90, role: 'eyeR' },
    { id: 'eye_R_iris', pts2D: eyeRIrisPts, gas: 'gold', zBase: -110, zCurve: 26, lw: 1.08, role: 'eyeR' },
    { id: 'nose', pts2D: nosePts, gas: 'rose', zBase: 310, zCurve: -14, lw: 0.88, role: 'mouth' },
    { id: 'mouth_omega', pts2D: mouthOmegaPts, gas: 'rose', zBase: -315, zCurve: 40, lw: 1.02, role: 'mouth' },
    { id: 'whisker_L1', pts2D: whiskerL1Pts, gas: 'cyan', zBase: 340, zCurve: -40, lw: 0.88, role: 'whisker' },
    { id: 'whisker_L2', pts2D: whiskerL2Pts, gas: 'violet', zBase: -275, zCurve: 45, lw: 0.88, role: 'whisker' },
    { id: 'whisker_L3', pts2D: whiskerL3Pts, gas: 'cyan', zBase: 125, zCurve: -35, lw: 0.88, role: 'whisker' },
    { id: 'whisker_R1', pts2D: whiskerR1Pts, gas: 'cyan', zBase: -335, zCurve: 40, lw: 0.88, role: 'whisker' },
    { id: 'whisker_R2', pts2D: whiskerR2Pts, gas: 'violet', zBase: 230, zCurve: -45, lw: 0.88, role: 'whisker' },
    { id: 'whisker_R3', pts2D: whiskerR3Pts, gas: 'cyan', zBase: -140, zCurve: 35, lw: 0.88, role: 'whisker' },
  ];

  // --- 3. Exact Perspective Unprojection into World 3D Space ---
  // Invariant: at Sweet Spot camera C = (0, 0, SWEET_DIST), every point projects back to EXACT (u, v)!
  cachedTubes3D = defs.map((def, idx) => {
    const n = def.pts2D.length;
    const pts3D = new Array(n);
    const refl3D = new Array(n);
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;

    for (let i = 0; i < n; i++) {
      const s = n > 1 ? i / (n - 1) : 0;
      const [u, v] = def.pts2D[i];
      const z = def.zBase + def.zCurve * Math.sin(s * Math.PI);
      const scale = (SWEET_DIST - z) / BASE_FOCAL;
      const x = u * scale;
      const y = v * scale;
      pts3D[i] = [x, y, z];
      // Exact mirror image across horizontal obsidian floor plane Y = FLOOR_WORLD_Y
      refl3D[i] = [x, 2 * FLOOR_WORLD_Y - y, z];
      sumX += x;
      sumY += y;
      sumZ += z;
    }

    const startPt = pts3D[0];
    const endPt = pts3D[n - 1];
    const cx = sumX / n;
    const cy = sumY / n;
    const cz = sumZ / n;

    // Suspension dropper anchors straight up to the overhead bus-bar matrix (`Y = RIG_CEILING_Y`)
    const hangers = [
      { bottom: startPt, top: [startPt[0], RIG_CEILING_Y, startPt[2]] },
      { bottom: endPt, top: [endPt[0], RIG_CEILING_Y, endPt[2]] },
    ];

    return {
      index: idx,
      id: def.id,
      gas: def.gas,
      palette: GAS_PALETTES[def.gas],
      lw: def.lw,
      role: def.role,
      pts3D,
      refl3D,
      center3D: [cx, cy, cz],
      hangers,
    };
  });

  return cachedTubes3D;
}

/**
 * Build subtle overhead metallic HV bus-bar suspension frame lines (`Y = RIG_CEILING_Y`)
 * so the scrambled side view reads unmistakably as a suspended 3D neon circuit matrix!
 */
function getOverheadRigGrid3D() {
  if (cachedRigGrid3D) return cachedRigGrid3D;
  const lines = [];
  const xs = [-360, -180, 0, 180, 360];
  const zs = [-380, -190, 0, 190, 380];
  for (const z of zs) {
    lines.push({ a: [-380, RIG_CEILING_Y, z], b: [380, RIG_CEILING_Y, z] });
  }
  for (const x of xs) {
    lines.push({ a: [x, RIG_CEILING_Y, -400], b: [x, RIG_CEILING_Y, 400] });
  }
  const nodes = [];
  for (const x of xs) {
    for (const z of zs) {
      nodes.push([x, RIG_CEILING_Y, z]);
    }
  }
  cachedRigGrid3D = { lines, nodes };
  return cachedRigGrid3D;
}

// --- Exact 3D Orbiting Camera Math (Y-Down Right-Handed Basis) ---

function buildOrbitCamera(yawRad, pitchRad, dist, focal, cx, cy) {
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  // Camera position orbiting origin (positive pitch elevates camera upward => negative Y in screen Y-down coords)
  const camX = dist * sinY * cosP;
  const camY = -dist * sinP;
  const camZ = dist * cosY * cosP;

  // Forward points from camera toward origin
  const fx = -sinY * cosP;
  const fy = sinP;
  const fz = -cosY * cosP;

  // Right = normalize(forward x worldDown), where worldDown = (0, 1, 0)
  let rx = -fz;
  let ry = 0;
  let rz = fx;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  rz /= rLen;

  // Down = right x forward (gives exact (0, 1, 0) at yaw=0, pitch=0!)
  const dx = ry * fz - rz * fy;
  const dy = rz * fx - rx * fz;
  const dz = rx * fy - ry * fx;

  return {
    camX,
    camY,
    camZ,
    focal,
    cx,
    cy,
    yawRad,
    pitchRad,
    dist,
    project(pt) {
      const vx = pt[0] - camX;
      const vy = pt[1] - camY;
      const vz = pt[2] - camZ;
      const xCam = vx * rx + vy * ry + vz * rz;
      const yCam = vx * dx + vy * dy + vz * dz;
      const zCam = vx * fx + vy * fy + vz * fz;
      const safeZ = Math.max(80, zCam);
      const scale = focal / safeZ;
      return {
        x: cx + xCam * scale,
        y: cy + yCam * scale,
        zCam,
        scale,
        visible: zCam > 80,
      };
    },
  };
}

/**
 * Deterministic 3D Orbital Camera Choreography (`95.60s – 111.05s`)
 */
function computeMatrixCameraParams(t, beat) {
  let yawDeg = -68.0;
  let pitchDeg = 11.2;
  let dist = 1350;
  let focal = BASE_FOCAL;
  let vibX = 0;
  let vibY = 0;

  if (t < 96.28) {
    // Pre-mounted unlit darkroom sculpture waiting at scrambled sculptural angle
    yawDeg = -68.5;
    pitchDeg = 11.4;
    dist = 1350;
  } else if (t < 103.72) {
    // Phase 1 ("S to M / enter the trance"): Hold scrambled sculptural vantage with slow living 3D drift
    const p = clamp((t - 96.28) / (103.72 - 96.28), 0, 1);
    const drift = Math.sin((t - 96.28) * 0.72) * 1.35;
    yawDeg = lerp(-68.5, -58.0, easeInOutCubic(p)) + drift;
    pitchDeg = lerp(11.4, 9.0, p) + Math.cos((t - 96.28) * 0.58) * 0.45;
    dist = lerp(1350, 1300, p);
  } else if (t < 108.08) {
    // Phase 2 ("If I can feel your VIBRATIONS"): Grand 3D Orbital Sweep gliding seamlessly into exact 0.0° lock!
    const p = clamp((t - 103.72) / (108.08 - 103.72), 0, 1);
    // Pure cinematic S-curve so 107.40s holds dramatic ~-4.5° pre-lock tension before clicking dead-on at 107.95s!
    const orbitEase = easeInOutCubic(p);
    yawDeg = lerp(-58.0, 0.0, orbitEase);
    pitchDeg = lerp(9.0, 0.0, orbitEase);
    dist = lerp(1300, SWEET_DIST, orbitEase);

    // Subtle resonant tactile vibration tremor right on major Chorus 2 kicks ("VIBRATIONS")
    const vibKicks = [103.72, 105.08, 106.00, 106.92];
    let vibEnv = 0;
    for (let i = 0; i < vibKicks.length; i++) {
      const dt = t - vibKicks[i];
      if (dt >= 0 && dt < 0.32) {
        vibEnv = Math.max(vibEnv, Math.exp(-dt / 0.095));
      }
    }
    const vibDamp = 1 - smoothstep(107.45, 108.05, t);
    vibX = Math.sin(t * 78.0) * 1.4 * vibEnv * vibDamp;
    vibY = Math.cos(t * 92.0) * 1.1 * vibEnv * vibDamp;
  } else {
    // Phase 3 ("Then I can finally be COMPLETION"): EXACT SWEET-SPOT LOCK (`yaw = 0.0°, pitch = 0.0°`)!
    yawDeg = 0.0;
    pitchDeg = 0.0;
    dist = SWEET_DIST;
    // Uniform focal breathing on kicks preserves 100.00% exact 2D anamorphic alignment!
    const completionPunch =
      (t >= 108.32 ? Math.exp(-(t - 108.32) / 0.24) * 18 : 0) +
      (t >= 109.72 ? Math.exp(-(t - 109.72) / 0.20) * 10 : 0) +
      beat.pulse * 5.5;
    focal = BASE_FOCAL + completionPunch;
  }

  return {
    yawDeg,
    pitchDeg,
    yawRad: (yawDeg * Math.PI) / 180,
    pitchRad: (pitchDeg * Math.PI) / 180,
    dist,
    focal,
    vibX,
    vibY,
    isLocked: Math.abs(yawDeg) < 0.35 && Math.abs(pitchDeg) < 0.2,
  };
}

// --- Beat-Locked Real-Audio Tube Sequencer (`96.28s – 111.05s`) ---

// Phase 1 (`96.28s – 103.65s`): STRICTLY 1–2 tubes lit at a time (2–3 in final trance build `101.6–103.65s`),
// cycling across magenta, cyan, violet, gold, and wide 3D depths so the cat head stays 100% hidden!
const TRANCE_CUES = Object.freeze([
  // 96.28s kick (rms=0.83) — FIRST HV strike right inside the seamless camera glide!
  { start: 96.28, end: 97.02, ids: ['gemini_star_main', 'cheek_L'] },
  { start: 97.00, end: 97.46, ids: ['eye_L_lash'] },
  // 97.47s peak (rms=0.96)
  { start: 97.47, end: 97.96, ids: ['ear_L_outer', 'eye_R_iris'] },
  // 97.93s peak (rms=0.94)
  { start: 97.93, end: 98.54, ids: ['whisker_R2', 'mouth_omega'] },
  // 98.52s — crisp 2-tube magenta + indigo sculptural chord
  { start: 98.52, end: 99.28, ids: ['cheek_R', 'eye_L_iris'] },
  // 99.32s peak (rms=0.91)
  { start: 99.32, end: 99.96, ids: ['ear_R_outer', 'whisker_L1'] },
  // 100.00s peak (rms=0.94) — blazing gold + cyan sculptural contrast
  { start: 100.00, end: 100.64, ids: ['eye_R_lash', 'gemini_star_main'] },
  { start: 100.62, end: 101.20, ids: ['chin_arc', 'ear_L_inner'] },
  { start: 101.18, end: 101.66, ids: ['eye_L_lash', 'whisker_R1'] },
  // 101.65s–103.65s ("the trance, the trance"): slightly faster 2–3 tube kinetic build!
  { start: 101.65, end: 102.12, ids: ['ear_L_outer', 'nose'] },
  { start: 102.10, end: 102.58, ids: ['eye_L_iris', 'eye_R_iris', 'crown_top'] },
  { start: 102.56, end: 103.00, ids: ['cheek_L', 'whisker_R2', 'ear_R_inner'] },
  { start: 102.98, end: 103.38, ids: ['gemini_star_main', 'mouth_omega', 'ear_R_outer'] },
  { start: 103.36, end: 103.70, ids: ['eye_R_lash', 'cheek_R', 'whisker_L2'] },
]);

// Phase 2 & 3 (`103.72s – 111.05s`): Progressive kick-locked lock-in (`4 → 7 → 11 → 16 → 21 → 24 → 26`)!
// Heterochromatic iris cores (`eye_L_iris`, `eye_R_iris`) ignite LAST right on `107.85s` as sweet-spot locks!
const CONVERGENCE_IGNITION_TIME = Object.freeze({
  // Wave 1 — 103.72s (Chorus 2 Drop Kick, rms=0.95): 4 tubes
  ear_L_outer: 103.72,
  ear_R_outer: 103.74,
  cheek_L: 103.75,
  cheek_R: 103.76,
  // Wave 2 — 104.63s (Kick, rms=0.86): +3 => 7 tubes
  crown_top: 104.63,
  chin_arc: 104.65,
  gemini_star_main: 104.66,
  // Wave 3 — 105.08s (Kick, rms=0.94): +4 => 11 tubes
  eye_L_lash: 105.08,
  eye_R_lash: 105.10,
  whisker_L1: 105.12,
  whisker_R1: 105.13,
  // Wave 4 — 106.00s (Kick, rms=0.86): +5 => 16 tubes
  ear_L_inner: 106.00,
  ear_R_inner: 106.02,
  blush_L: 106.04,
  blush_R: 106.05,
  gemini_star_sub: 106.07,
  // Wave 5 — 106.92s (Kick, rms=0.90): +5 => 21 tubes
  eye_L_lower: 106.92,
  eye_R_lower: 106.94,
  whisker_L2: 106.95,
  whisker_R2: 106.96,
  nose: 106.98,
  // Wave 6 — 107.38s (Kick, rms=0.83): +3 => 24 tubes
  whisker_L3: 107.38,
  whisker_R3: 107.39,
  mouth_omega: 107.40,
  // Wave 7 — 107.85s (COMPLETION Lock Peak, rms=0.92): Heterochromatic iris cores ignite -> 26/26 FULL!
  eye_L_iris: 107.85,
  eye_R_iris: 107.87,
});

/**
 * Compute authentic HV neon gas-discharge power envelope for a single activation window `[tStart, tEnd]`
 * (HV ballast strike flicker + fast plasma travel sweep + 120Hz hum + 0.24s plasma afterglow decay).
 */
function evalPulseEnvelope(t, tStart, tEnd, seed, hum, beatPulse) {
  if (t < tStart) return null;

  // After power-cut -> realistic ~0.24s plasma afterglow decay
  if (t >= tEnd) {
    const dtOff = t - tEnd;
    if (dtOff > 0.34) return null;
    const decay = Math.exp(-dtOff / 0.088);
    return {
      glow: decay > 0.025 ? decay * 0.82 : 0,
      sweep: 1.0,
      spark: 0,
      afterglow: decay > 0.015 ? decay : 0,
      active: false,
    };
  }

  const dt = t - tStart;
  let glow = 1.0;
  let sweep = 1.0;
  let spark = 0;
  let afterglow = 0;

  // Crisp 2-pulse HV ballast strike flicker + fast plasma sweep (~0.11s)
  if (dt < 0.030) {
    glow = 1.12;
    sweep = clamp(dt / 0.042, 0.36, 0.76);
    spark = 1.0;
  } else if (dt < 0.058) {
    glow = 0.28 + (seed % 3) * 0.06;
    sweep = 0.74;
    afterglow = 0.42;
  } else if (dt < 0.105) {
    const p = (dt - 0.058) / 0.047;
    glow = lerp(1.24, 1.04, easeOutCubic(p));
    sweep = lerp(0.72, 1.0, easeOutCubic(p));
    spark = (1 - p) * 0.75;
  } else {
    const settle = Math.exp(-(dt - 0.105) / 0.22) * 0.14;
    glow = (0.96 + settle + beatPulse * 0.09) * hum;
    sweep = 1.0;
  }

  return { glow, sweep, spark, afterglow, active: true };
}

/**
 * Compute power states for all 26 tubes at exact timestamp `t` (pure function!)
 */
function computeAllTubeStates(t, beat, tubes) {
  const states = new Array(tubes.length);
  let activeCount = 0;
  let totalGlow = 0;

  // Clean tail power-down right before Act V Isolation (`110.82s -> 111.05s`)
  const tailFade = 1 - smoothstep(110.82, 111.05, t);
  // Completion peak surge right on `108.32s` ("COMPLETION" rms=0.92) & `109.72s`
  const compSurge =
    (t >= 107.85 && t < 108.55 ? Math.exp(-(t - 107.85) / 0.24) * 0.14 : 0) +
    (t >= 108.32 && t < 109.10 ? Math.exp(-(t - 108.32) / 0.30) * 0.24 : 0) +
    (t >= 109.72 && t < 110.30 ? Math.exp(-(t - 109.72) / 0.22) * 0.12 : 0);

  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const hum = 0.965 + 0.035 * Math.sin(t * 242.0 + i * 1.13);
    let best = { glow: 0, sweep: 1, spark: 0, afterglow: 0, active: false };

    if (t >= 96.25 && t < 104.05) {
      for (let c = 0; c < TRANCE_CUES.length; c++) {
        const cue = TRANCE_CUES[c];
        if (t < cue.start || t > cue.end + 0.36) continue;
        if (!cue.ids.includes(tube.id)) continue;
        const env = evalPulseEnvelope(t, cue.start, cue.end, i + c, hum, beat.pulse);
        if (env && env.glow > best.glow) {
          best = env;
        }
      }
    }

    const convStart = CONVERGENCE_IGNITION_TIME[tube.id];
    if (convStart !== undefined && t >= convStart) {
      const env = evalPulseEnvelope(t, convStart, 111.08, i * 3 + 7, hum, beat.pulse);
      if (env && env.glow >= best.glow) {
        best = env;
      }
    }

    if (best.glow > 0.005) {
      // Hero accents (heterochromatic eyes & Gemini 4-point star) shine slightly brighter on COMPLETION;
      // dainty cheek blushes stay softly dimmed (~0.68x) so they read immediately as adorable soft blushes!
      const roleBoost =
        tube.role === 'blush'
          ? 0.68
          : t >= 107.85 && (tube.role === 'eyeL' || tube.role === 'eyeR' || tube.role === 'star')
            ? 1.12
            : 1.0;
      best.glow = clamp((best.glow + (best.active ? compSurge : 0)) * roleBoost * tailFade, 0, 1.38);
      if (best.active && tailFade > 0.25) activeCount++;
      totalGlow += best.glow;
    }

    states[i] = best;
  }

  return { states, activeCount, totalGlow };
}

/**
 * Exported summary state helper for header / cross-scene coordination
 */
export function getNeonMatrixState(t, beat) {
  const tubes = getAnamorphicTubes3D();
  const camParams = computeMatrixCameraParams(t, beat || { pulse: 0 });
  const { activeCount, totalGlow } = computeAllTubeStates(t, beat || { pulse: 0 }, tubes);
  return {
    activeCount,
    totalTubes: tubes.length,
    yawDeg: camParams.yawDeg,
    pitchDeg: camParams.pitchDeg,
    isLocked: camParams.isLocked,
    totalGlow,
  };
}

// --- Cinema-Grade 3D Optical Neon Rendering Helpers ---

function traceProjectedPolyline(ctx, projPts, sweepFrac = 1) {
  const n = projPts.length;
  if (n < 2 || sweepFrac <= 0.005) return null;
  const maxFloat = (n - 1) * clamp(sweepFrac, 0, 1);
  const fullIdx = Math.floor(maxFloat);
  const rem = maxFloat - fullIdx;

  ctx.beginPath();
  ctx.moveTo(projPts[0].x, projPts[0].y);
  for (let i = 1; i <= fullIdx; i++) {
    ctx.lineTo(projPts[i].x, projPts[i].y);
  }
  let tipX = projPts[fullIdx].x;
  let tipY = projPts[fullIdx].y;
  if (rem > 1e-3 && fullIdx < n - 1) {
    const a = projPts[fullIdx];
    const b = projPts[fullIdx + 1];
    tipX = lerp(a.x, b.x, rem);
    tipY = lerp(a.y, b.y, rem);
    ctx.lineTo(tipX, tipY);
  }
  return { tipX, tipY };
}

function traceCapsulePath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

/**
 * Draw one projected 3D bent-glass neon tube with:
 * - Smoked dark borosilicate unlit glass tube + subtle ambient specular rim glint
 * - True multi-pass Gaussian `shadowBlur` optical plasma bloom (ZERO hard unblurred ribbon edges!)
 * - Sleek rounded-pill silicone electrode boots + HV ignition micro-sparks
 */
function drawProjectedNeonTube(ctx, tube, projPts, avgScale, tubeState, ambientPower, options = {}) {
  const { isReflection = false, unlitVisibility = 1.0, ambientSpecCol = '#6CE8FF', lockFrac = 0 } = options;
  const pal = tube.palette;
  const { glow, sweep, spark, afterglow } = tubeState;

  // Perspective-scaled tube width (gently clamped so foreground tubes never bloat and deep tubes stay crisp)
  const depthScale = clamp(avgScale * 1.18, 0.72, 1.38);
  const wMul = tube.lw * depthScale;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // --- Layer 0: Unlit Smoked Borosilicate Dark-Glass Body + Subtle Specular Glint ---
  if (!isReflection && unlitVisibility > 0.01) {
    const glassAlpha = clamp((0.66 - glow * 0.52) * unlitVisibility, 0, 0.72);
    if (glassAlpha > 0.02) {
      ctx.strokeStyle = `rgba(18, 22, 36, ${glassAlpha.toFixed(3)})`;
      ctx.lineWidth = 4.5 * wMul;
      traceProjectedPolyline(ctx, projPts, 1);
      ctx.stroke();

      // Subtle darkroom specular glint along the upper glass curve (4–18% depending on room neon light)
      const specAlpha = clamp((0.05 + ambientPower * 0.11) * unlitVisibility * (1 - glow * 0.82), 0, 0.19);
      ctx.strokeStyle = ambientPower > 0.10 ? rgba(ambientSpecCol, specAlpha) : `rgba(165, 188, 232, ${specAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.0 * depthScale;
      ctx.save();
      ctx.translate(-1.0 * depthScale, -1.0 * depthScale);
      traceProjectedPolyline(ctx, projPts, 1);
      ctx.stroke();
      ctx.restore();
    }
  }

  // --- Layers 1–5: True Multi-Pass Gaussian `shadowBlur` Gas-Discharge Plasma Stack ---
  if (glow > 0.012) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = clamp(glow, 0, 1.38);
    const coolShift = afterglow > 0.25 && glow < 0.55;
    const activePrimary = coolShift ? pal.afterglow : pal.primary;
    const activeBloom = coolShift ? pal.afterglow : pal.bloom;

    // Slight bloom discipline when all 26 tubes are locked together so facial features stay razor-crisp!
    const bloomMod = lerp(1.0, 0.84, lockFrac);

    const layers = isReflection
      ? [
          { lw: 11.5 * wMul, blur: 28 * depthScale, sCol: activeBloom, col: activeBloom, a: 0.15 * g },
          { lw: 7.0 * wMul, blur: 14 * depthScale, sCol: activePrimary, col: activePrimary, a: 0.26 * g },
          { lw: 3.8 * wMul, blur: 5 * depthScale, sCol: activePrimary, col: pal.body, a: 0.40 * g },
        ]
      : [
          { lw: 13.0 * wMul, blur: 44 * depthScale * bloomMod, sCol: activeBloom, col: activeBloom, a: 0.15 * g * bloomMod },
          { lw: 8.0 * wMul, blur: 22 * depthScale * bloomMod, sCol: activePrimary, col: activePrimary, a: 0.29 * g },
          { lw: 4.9 * wMul, blur: 10 * depthScale, sCol: activePrimary, col: pal.body, a: 0.56 * g },
          { lw: 3.6 * wMul, blur: 3 * depthScale, sCol: activePrimary, col: activePrimary, a: 0.90 * Math.min(1.08, g) },
          { lw: 1.75 * wMul, blur: 2 * depthScale, sCol: pal.core, col: pal.core, a: 0.96 * Math.min(1.12, g * (coolShift ? 0.45 : 1.0)) },
        ];

    let sweepTip = null;
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      ctx.shadowBlur = L.blur;
      ctx.shadowColor = rgba(L.sCol, clamp(L.a * 1.32, 0, 0.95));
      ctx.strokeStyle = rgba(L.col, clamp(L.a, 0, 1));
      ctx.lineWidth = L.lw;
      const tip = traceProjectedPolyline(ctx, projPts, sweep);
      if (tip) {
        ctx.stroke();
        if (li === 0 && sweep > 0.05 && sweep < 0.98) {
          sweepTip = tip;
        }
      }
    }

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    if (!isReflection && sweepTip) {
      stampGlow(ctx, sweepTip.tipX, sweepTip.tipY, 15 * depthScale, pal.core, 0.85 * g, true);
      drawStarSpark(ctx, sweepTip.tipX, sweepTip.tipY, 12 * depthScale, pal.core, 0.72 * g, 0.4);
    }
    ctx.restore();
  }

  // --- Layer 6: Sleek Rounded-Pill Silicone Electrode Boots at Both Tube Ends ---
  if (!isReflection && unlitVisibility > 0.01 && projPts.length >= 2) {
    const capVis = clamp(Math.max(unlitVisibility * 0.72, glow * 0.92), 0, 1);
    const fineDetailMul =
      tube.id === 'eye_L_iris' ||
      tube.id === 'eye_R_iris' ||
      tube.id === 'nose' ||
      tube.id === 'blush_L' ||
      tube.id === 'blush_R'
        ? 0.68
        : 1.0;
    const n = projPts.length;
    const ends = [
      { pt: projPts[0], next: projPts[1] },
      { pt: projPts[n - 1], next: projPts[n - 2] },
    ];
    for (let ei = 0; ei < ends.length; ei++) {
      const { pt, next } = ends[ei];
      const ang = Math.atan2(next.y - pt.y, next.x - pt.x);
      const s = clamp(pt.scale * 1.15, 0.72, 1.32) * fineDetailMul;

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);

      // Sleek matte-charcoal silicone electrode sleeve (~6.8 x 4.2px scaled by depth)
      traceCapsulePath(ctx, -2.4 * s, -2.1 * s, 6.8 * s, 4.2 * s, 2.0 * s);
      ctx.fillStyle = `rgba(10, 11, 18, ${(0.94 * capVis).toFixed(3)})`;
      ctx.fill();

      // Subtle metallic crimp rim highlight
      ctx.strokeStyle = `rgba(140, 160, 204, ${(0.24 * capVis).toFixed(3)})`;
      ctx.lineWidth = 0.7 * s;
      ctx.beginPath();
      ctx.moveTo(-0.8 * s, -1.4 * s);
      ctx.lineTo(2.8 * s, -1.4 * s);
      ctx.stroke();

      // Hot cathode collar glow where plasma enters the silicone boot
      if (glow > 0.14) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba(pal.primary, clamp(0.42 * glow, 0, 0.72));
        ctx.beginPath();
        ctx.arc(3.8 * s, 0, 1.45 * s, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // High-voltage ignition micro-arc at electrodes during strike frames
      if (spark > 0.18 && ei === 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawStarSpark(ctx, pt.x, pt.y, (9 + spark * 9) * s, pal.core, spark * 0.78, tube.index * 0.7);
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * Draw subtle overhead dark-anodized HV bus-bar suspension frame & fine vertical dropper wires
 * (Reinforces the 3D Neon Circuit Matrix sculpture depth, while staying ultra-clean at 0° lock!)
 */
function drawOverheadCircuitRig(ctx, cam, tubes, tubeStates, rigVis, lockFrac) {
  if (rigVis <= 0.01) return;
  const grid = getOverheadRigGrid3D();
  // Soften rigging smoothly as we lock onto the pure 2D cat-head neon sign so the face owns 100% of the eye
  const rigAlpha = rigVis * lerp(1.0, 0.34, lockFrac);

  ctx.save();
  // 1. Sleek dark-anodized overhead bus-bar rails (whisper-soft, never an overly crisp wireframe box)
  ctx.strokeStyle = `rgba(62, 76, 112, ${(0.105 * rigAlpha).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  for (let i = 0; i < grid.lines.length; i++) {
    const seg = grid.lines[i];
    const pA = cam.project(seg.a);
    const pB = cam.project(seg.b);
    if (!pA.visible || !pB.visible) continue;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
  }

  // Faint anodized corner/junction node glints
  ctx.fillStyle = `rgba(132, 156, 212, ${(0.18 * rigAlpha).toFixed(3)})`;
  for (let i = 0; i < grid.nodes.length; i++) {
    const p = cam.project(grid.nodes[i]);
    if (!p.visible) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(1.35 * p.scale, 0.9, 2.0), 0, TAU);
    ctx.fill();
  }

  // 2. Ultra-fine vertical dropper filaments from bus-bar down to each neon tube's electrodes
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const st = tubeStates[i];
    const g = st.glow;
    for (let h = 0; h < tube.hangers.length; h++) {
      const pTop = cam.project(tube.hangers[h].top);
      const pBot = cam.project(tube.hangers[h].bottom);
      if (!pTop.visible || !pBot.visible) continue;

      // Subtle vertical gradient: dark steel near ceiling, faint plasma bounce kiss near active electrode!
      const grad = ctx.createLinearGradient(pTop.x, pTop.y, pBot.x, pBot.y);
      grad.addColorStop(0.0, `rgba(68, 84, 122, ${(0.075 * rigAlpha).toFixed(3)})`);
      grad.addColorStop(0.76, `rgba(88, 108, 152, ${(0.085 * rigAlpha).toFixed(3)})`);
      if (g > 0.12) {
        grad.addColorStop(1.0, rgba(tube.palette.spec, clamp(0.22 * g * rigAlpha, 0, 0.26)));
      } else {
        grad.addColorStop(1.0, `rgba(88, 108, 152, ${(0.075 * rigAlpha).toFixed(3)})`);
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = clamp(0.68 * pBot.scale, 0.45, 0.95);
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Draw real 3D perspective floor reflections + additive colored neon bounce pools onto glossy studio floor
 */
function drawMatrixFloorReflections(ctx, w, h, worldHorizonY, cam, sortedTubes, tubeStates, masterVis, lockFrac, drawFloorBase) {
  // 1. Optional seamless velvety obsidian studio floor base (ZERO hard horizontal horizon stroke!)
  if (drawFloorBase) {
    const floorGrad = ctx.createLinearGradient(0, worldHorizonY - 72, 0, h + 160);
    floorGrad.addColorStop(0.0, 'rgba(4, 4, 10, 0)');
    floorGrad.addColorStop(0.26, 'rgba(8, 10, 20, 0.56)');
    floorGrad.addColorStop(0.56, 'rgba(6, 7, 15, 0.90)');
    floorGrad.addColorStop(1.0, 'rgba(3, 3, 8, 1)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-100, worldHorizonY - 72, w + 200, h - worldHorizonY + 260);
  }

  // 2. Real 3D mirrored tubes rendered onto reusable offscreen buffer with smooth wet-floor falloff mask
  const bufTopY = worldHorizonY - 60;
  const bufH = h - bufTopY;
  if (!matrixReflBuffer || matrixReflBuffer.width !== w || matrixReflBuffer.height !== bufH) {
    matrixReflBuffer = createOffscreenCanvas(w, bufH);
  }

  let hasLit = false;
  for (let i = 0; i < tubeStates.length; i++) {
    if (tubeStates[i].glow > 0.02) {
      hasLit = true;
      break;
    }
  }
  if (!hasLit || masterVis <= 0.01) return;

  if (matrixReflBuffer) {
    const rctx = matrixReflBuffer.getContext('2d');
    rctx.clearRect(0, 0, w, bufH);
    rctx.save();
    rctx.translate(0, -bufTopY);

    // Vertically squash reflections gently around floor contact line to match glossy darkroom grazing optics
    for (let i = 0; i < sortedTubes.length; i++) {
      const item = sortedTubes[i];
      const st = tubeStates[item.tube.index];
      if (st.glow <= 0.02) continue;

      const reflProj = item.tube.refl3D.map((p) => {
        const pr = cam.project(p);
        // Gentle grazing-angle compression below floor contact so reflection sits cleanly above bottom lyrics!
        const floorRef = cam.project([p[0], FLOOR_WORLD_Y, p[2]]);
        const compressedY = floorRef.y + (pr.y - floorRef.y) * 0.44;
        return { x: pr.x, y: compressedY, zCam: pr.zCam, scale: pr.scale, visible: pr.visible };
      });

      drawProjectedNeonTube(
        rctx,
        item.tube,
        reflProj,
        item.avgScale,
        { ...st, glow: st.glow * 0.62 * masterVis },
        0,
        { isReflection: true, unlitVisibility: 0, lockFrac }
      );
    }
    rctx.restore();

    // Smooth wet-floor depth mask: velvety soft horizon blend + clean fade before bottom lyrics (y=960)!
    rctx.save();
    rctx.globalCompositeOperation = 'destination-out';
    const topFade = rctx.createLinearGradient(0, 0, 0, 118);
    topFade.addColorStop(0.0, 'rgba(0,0,0,1.0)');
    topFade.addColorStop(0.50, 'rgba(0,0,0,0.48)');
    topFade.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    rctx.fillStyle = topFade;
    rctx.fillRect(0, 0, w, 122);

    const botFade = rctx.createLinearGradient(0, bufH * 0.28, 0, bufH - 82);
    botFade.addColorStop(0.0, 'rgba(0,0,0,0.04)');
    botFade.addColorStop(0.45, 'rgba(0,0,0,0.46)');
    botFade.addColorStop(0.82, 'rgba(0,0,0,0.92)');
    botFade.addColorStop(1.0, 'rgba(0,0,0,1.0)');
    rctx.fillStyle = botFade;
    rctx.fillRect(0, bufH * 0.26, w, bufH);
    rctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.84 * masterVis;
    ctx.drawImage(matrixReflBuffer, 0, bufTopY);
    ctx.restore();
  }

  // 3. Wide Soft Additive Colored Neon Bounce Pools nestled cleanly deeper inside the wet floor reflection band
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const litCount = sortedTubes.filter((s) => tubeStates[s.tube.index].glow > 0.1).length;
  const poolScale = lerp(1.0, 0.30, clamp((litCount - 2) / 22, 0, 1));
  for (let i = 0; i < sortedTubes.length; i++) {
    const item = sortedTubes[i];
    const st = tubeStates[item.tube.index];
    if (st.glow <= 0.04) continue;
    const c = item.tube.center3D;
    const floorPt = cam.project([c[0], FLOOR_WORLD_Y + 6, c[2]]);
    if (!floorPt.visible) continue;
    const rad = clamp(250 * floorPt.scale, 140, 330);
    const alpha = clamp(0.13 * st.glow * poolScale * masterVis, 0, 0.18);
    // Keep bounce pools organically anchored inside the wet obsidian floor band (worldHorizonY + 48..130, zero chin seam!)
    const poolY = Math.max(worldHorizonY + 48, floorPt.y + 42);

    ctx.save();
    ctx.translate(floorPt.x, poolY);
    ctx.scale(1, 0.30);
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, rad);
    grad.addColorStop(0, rgba(item.tube.palette.primary, alpha));
    grad.addColorStop(0.45, rgba(item.tube.palette.bloom, alpha * 0.42));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draw crisp star specular glints on the Gemini 4-point hairpin & heterochromatic cat eyes when lit!
 */
function drawCatIdentityStarGlints(ctx, cam, tubes, tubeStates, t, beat, masterVis, lockFrac) {
  if (masterVis <= 0.05) return;

  const findTube = (id) => {
    for (let i = 0; i < tubes.length; i++) {
      if (tubes[i].id === id) return { tube: tubes[i], st: tubeStates[i] };
    }
    return null;
  };

  const starMain = findTube('gemini_star_main');
  const starSub = findTube('gemini_star_sub');
  const eyeL = findTube('eye_L_iris');
  const eyeR = findTube('eye_R_iris');

  const compBurst =
    (t >= 107.85 && t < 108.45 ? Math.exp(-(t - 107.85) / 0.24) * 0.9 : 0) +
    (t >= 108.32 && t < 109.10 ? Math.exp(-(t - 108.32) / 0.28) * 1.15 : 0);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Gemini 4-Pointed Logo Hairpin radiant diamond sparkle
  if (starMain && starMain.st.glow > 0.20) {
    const p = cam.project(starMain.tube.center3D);
    if (p.visible) {
      const tw = 0.65 + 0.35 * Math.sin(t * 5.2 + 0.4);
      const r = (22 + 12 * lockFrac + beat.pulse * 8 + compBurst * 18) * p.scale * (0.75 + 0.25 * tw);
      const a = clamp((0.55 + 0.30 * lockFrac + compBurst * 0.25) * starMain.st.glow * masterVis, 0, 0.96);
      drawStarSpark(ctx, p.x, p.y, r, '#7CF6FF', a, -0.16);
    }
  }
  if (starSub && starSub.st.glow > 0.20) {
    const p = cam.project(starSub.tube.center3D);
    if (p.visible) {
      const tw = 0.55 + 0.45 * Math.sin(t * 6.4 + 2.1);
      const r = (12 + 5 * lockFrac + compBurst * 8) * p.scale * (0.7 + 0.3 * tw);
      drawStarSpark(ctx, p.x, p.y, r, '#B8FAFF', clamp(0.65 * starSub.st.glow * masterVis, 0, 0.9), 0.18);
    }
  }

  // 2. Heterochromatic Cat-Eye inner specular star catchlights (subtle vertical feline glint + star flare!)
  const drawEyeCatchlight = (entry, offsetU, colHex, coreHex, rotSign) => {
    if (!entry || entry.st.glow <= 0.22) return;
    // Project catchlight at exact eye depth so it tracks 3D orbit seamlessly!
    const z = entry.tube.center3D[2];
    const sc = (SWEET_DIST - z) / BASE_FOCAL;
    const p = cam.project([(offsetU - 5) * sc, 5 * sc, z]);
    const pCenter = cam.project([offsetU * sc, 12 * sc, z]);
    if (!p.visible) return;

    const tw = 0.65 + 0.35 * Math.sin(t * 4.8 + rotSign * 1.3);
    const r = (12.5 + 8.5 * lockFrac + beat.pulse * 5 + compBurst * 14) * p.scale * (0.76 + 0.24 * tw);
    const a = clamp((0.54 + 0.34 * lockFrac + compBurst * 0.22) * entry.st.glow * masterVis, 0, 0.96);
    drawStarSpark(ctx, p.x, p.y, r, colHex, a, rotSign * t * 0.22);

    // Subtle feline vertical slit pupil glow core when converging / locked
    if (lockFrac > 0.25 && pCenter.visible) {
      const slitA = clamp(0.32 * lockFrac * entry.st.glow * masterVis, 0, 0.45);
      const slitGrad = ctx.createRadialGradient(pCenter.x, pCenter.y, 1, pCenter.x, pCenter.y, 11.5 * pCenter.scale);
      slitGrad.addColorStop(0, rgba(coreHex, slitA));
      slitGrad.addColorStop(0.55, rgba(colHex, slitA * 0.55));
      slitGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = slitGrad;
      ctx.beginPath();
      ctx.ellipse(pCenter.x, pCenter.y, 4.0 * pCenter.scale, 11.5 * pCenter.scale, 0, 0, TAU);
      ctx.fill();
    }
  };

  drawEyeCatchlight(eyeL, -74, '#FF5CB2', '#FFE8F6', 1);
  drawEyeCatchlight(eyeR, 74, '#FFD45C', '#FFF8DC', -1);

  ctx.restore();
}

/**
 * Suspended darkroom dust motes catching active 3D matrix neon colors
 */
function drawMatrixDustMotes(ctx, w, h, t, totalGlow, beat, masterVis, lockFrac) {
  const power = clamp(totalGlow * 0.26, 0, 1.4) * masterVis;
  if (power <= 0.04) return;

  const colors = ['#FF3E9D', '#52EEFF', '#B578FF', '#FFC94A', '#EEF4FF'];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const count = 48;
  for (let i = 0; i < count; i++) {
    const bx = hash1D(i, 9511);
    const by = hash1D(i, 9521);
    const speedY = 0.007 + hash1D(i, 9533) * 0.015;
    const driftX = (hash1D(i, 9539) - 0.5) * 34;
    const px = ((bx * w + Math.sin(t * 0.52 + i * 1.4) * driftX) % w + w) % w;
    const py = (((by - (t - 96.0) * speedY) % 1) + 1) % 1 * (h * 0.86) + 48;

    const dx = (px - w * 0.5) / (w * 0.44);
    const dy = (py - h * 0.48) / (h * 0.44);
    const field = Math.exp(-(dx * dx + dy * dy) * 1.2);
    if (field < 0.06) continue;

    const shimmer = 0.36 + 0.64 * Math.sin(t * (2.2 + (i % 5) * 0.65) + i * 1.9);
    const col = colors[i % colors.length];
    const alpha = clamp(field * shimmer * power * (0.36 + 0.14 * lockFrac + beat.pulse * 0.18), 0, 0.68);
    const r = (1.2 + hash1D(i, 9551) * 2.0) * (0.85 + beat.pulse * 0.20);
    stampGlow(ctx, px, py, r * 2.3, col, alpha, false);
  }
  ctx.restore();
}

/**
 * Minimal cold engineering margin telemetry (<= 32% luminance, anti-exposition compliant!)
 */
function drawMatrixHardwareTelemetry(ctx, w, h, t, camParams, activeCount, totalTubes, totalGlow) {
  const fadeIn = smoothstep(96.46, 96.82, t);
  const fadeOut = 1 - smoothstep(110.82, 111.05, t);
  const env = fadeIn * fadeOut;
  if (env <= 0.01) return;

  const neutralLabel = '#B8C8E6';
  const mutedSlate = '#7B88A6';
  const cyanCol = '#6AE8FF';
  const magCol = '#F47BB8';
  const goldCol = '#FFD46E';
  const violetCol = '#C49BFF';

  const isLocked = camParams.isLocked && t >= 107.85;
  const loadMa = clamp((activeCount / totalTubes) * 28.0 + clamp(totalGlow * 0.35, 0, 4.0), 0, 32.0);
  const loadFrac = clamp(loadMa / 32.0, 0, 1);

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  // --- Left Margin Hardware Rail (x = 42, y = 260..390) ---
  const lx = 42;
  let ly = 260;
  ctx.textAlign = 'left';

  ctx.fillStyle = rgba(neutralLabel, 0.38 * env);
  ctx.fillText(`MATRIX_BUS   12.0kV / ${totalTubes}CH`, lx, ly);
  ly += 20;
  ctx.fillStyle = rgba(violetCol, 0.48 * env);
  ctx.fillText('GAS_MIX      Ne-10 / Ar-Hg / Xe-Au', lx, ly);
  ly += 20;
  const countStr = `${String(activeCount).padStart(2, '0')}/${totalTubes}`;
  ctx.fillStyle = isLocked ? rgba(goldCol, 0.62 * env) : rgba(cyanCol, 0.54 * env);
  ctx.fillText(`ACTIVE_TUBES ${countStr}${isLocked ? '  [FULL]' : ''}`, lx, ly);
  ly += 24;

  // Compact live HV bus current bar
  ctx.fillStyle = rgba(neutralLabel, 0.36 * env);
  ctx.fillText('I_BUS', lx, ly);
  const bx = lx + 48;
  const bw = 96;
  ctx.fillStyle = `rgba(140, 165, 210, ${(0.14 * env).toFixed(3)})`;
  ctx.fillRect(bx, ly - 2.5, bw, 5);
  if (loadFrac > 0.01) {
    ctx.fillStyle = rgba(isLocked ? goldCol : cyanCol, 0.58 * env);
    ctx.fillRect(bx, ly - 2.5, bw * loadFrac, 5);
  }
  ctx.fillStyle = rgba(isLocked ? goldCol : cyanCol, 0.52 * env);
  ctx.fillText(`${loadMa.toFixed(1).padStart(4, ' ')}mA`, bx + bw + 8, ly);
  ly += 22;

  ctx.fillStyle = rgba(mutedSlate, 0.36 * env);
  ctx.fillText('Z_SPAN       [-360 .. +360 mm]', lx, ly);

  // --- Right Margin Anamorphic Optical Rail (x = w - 42, y = 260..370) ---
  const rx = w - 42;
  let ry = 260;
  ctx.textAlign = 'right';

  const cleanYaw = Math.abs(camParams.yawDeg) < 0.05 ? 0 : camParams.yawDeg;
  const cleanPitch = Math.abs(camParams.pitchDeg) < 0.05 ? 0 : camParams.pitchDeg;
  const azStr = cleanYaw === 0 ? '0.0°' : `${cleanYaw > 0 ? '+' : ''}${cleanYaw.toFixed(1)}°`;
  const elStr = cleanPitch === 0 ? '0.0°' : `${cleanPitch > 0 ? '+' : ''}${cleanPitch.toFixed(1)}°`;
  const phaseTag =
    t < 103.72
      ? 'MODE         TRANCE // SEQ'
      : !isLocked
        ? 'MODE         ORBIT // SWEEP'
        : 'MODE         COMPLETION // 2D';

  ctx.fillStyle = isLocked ? rgba(goldCol, 0.64 * env) : rgba(cyanCol, 0.54 * env);
  ctx.fillText(`ANAMORPH_AZ  ${azStr}${isLocked ? ' [LOCK]' : ''}`, rx, ry);
  ry += 20;
  ctx.fillStyle = rgba(neutralLabel, 0.38 * env);
  ctx.fillText(`ANAMORPH_EL  ${elStr}`, rx, ry);
  ry += 20;
  ctx.fillStyle = rgba(t < 103.72 ? magCol : isLocked ? goldCol : cyanCol, 0.52 * env);
  ctx.fillText(phaseTag, rx, ry);
  ry += 22;
  ctx.fillStyle = rgba(mutedSlate, 0.38 * env);
  ctx.fillText(`PROJ_FOCAL   ${Math.round(camParams.focal)} mm`, rx, ry);
  ry += 18;
  ctx.fillStyle = rgba(mutedSlate, 0.34 * env);
  ctx.fillText(`CAM_DIST     ${Math.round(camParams.dist)} mm`, rx, ry);

  ctx.restore();
}

/**
 * Main Scene 5B Renderer (`96.25s – 111.05s`) AND Seamless One-Take Overlay (`95.60s – 96.75s`)
 *
 * Options (used during the seamless `95.60s – 96.75s` handoff out of Scene 5A):
 * - `isOverlay`: true when compositing inside Scene 5A's shared darkroom (skips clearing `#04040A` & floor base)
 * - `panP`: 0..1 continuous camera glide from upper-right background (`0`) into dead-center (`1`)
 * - `unlitVis`: 0..1 visibility of unlit dark-glass silhouette during pre-mount (`95.60s–96.00s`)
 * - `ambientSpill`: external neon ambient power from Scene 5A's dying PM glow catching the dark glass!
 */
export function renderNeonAnamorphicCatScene(ctx, state, options = {}) {
  const { w, h, t, beat } = state;
  const {
    isOverlay = false,
    panP = 1.0,
    unlitVis = 1.0,
    rigVis = null,
    ambientSpill = 0.0,
    horizonY = 736,
  } = options;

  const tubes = getAnamorphicTubes3D();
  const camParams = computeMatrixCameraParams(t, beat);
  const { states: tubeStates, activeCount, totalGlow } = computeAllTubeStates(t, beat, tubes);

  const tailVis = 1 - smoothstep(110.88, 111.05, t);
  const masterVis = tailVis;
  const lockFrac = clamp(1 - Math.abs(camParams.yawDeg) / 14.0, 0, 1);

  // Smooth one-take spatial placement during `95.60s – 96.75s`:
  // At panP=0 (95.60–95.95s): mounted cleanly in upper-right darkroom background (zero overlap with 5A figures!)
  // At panP=1 (96.75s+): exact dead-center (SIGN_CX = 960, SIGN_CY = 466, scale = 1.0)
  const slideX = (1 - panP) * 535;
  const slideY = -(1 - panP) * 62;
  const slideFocalMul = lerp(0.74, 1.0, panP);

  const cam = buildOrbitCamera(
    camParams.yawRad,
    camParams.pitchRad,
    camParams.dist,
    camParams.focal * slideFocalMul,
    SIGN_CX + slideX + camParams.vibX,
    SIGN_CY + slideY + camParams.vibY
  );

  ctx.save();

  // 1. Pure Darkroom Studio Void (`#04040A`) when standalone (skipped in handoff overlay)
  if (!isOverlay) {
    ctx.fillStyle = '#04040A';
    ctx.fillRect(0, 0, w, h);
  }

  // Compute true dominant RGB color of currently lit neon tubes (eliminates static teal center fog!)
  let domR = 160;
  let domG = 120;
  let domB = 255;
  if (totalGlow > 0.01) {
    let wr = 0;
    let wg = 0;
    let wb = 0;
    let wSum = 0;
    for (let i = 0; i < tubes.length; i++) {
      const g = tubeStates[i].glow;
      if (g <= 0.01) continue;
      const rgb = tubes[i].palette.rgb;
      wr += rgb[0] * g;
      wg += rgb[1] * g;
      wb += rgb[2] * g;
      wSum += g;
    }
    if (wSum > 0.01) {
      domR = Math.round(wr / wSum);
      domG = Math.round(wg / wSum);
      domB = Math.round(wb / wSum);
    }
  }

  // 2. Ultra-Velvety Darkroom Atmospheric Haze dynamically tinted to the EXACT currently lit tubes!
  if (totalGlow > 0.02 && masterVis > 0.01) {
    const hazePower = clamp(totalGlow * 0.042, 0, 0.115) * masterVis;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hx = SIGN_CX + slideX;
    const hy = SIGN_CY + slideY;
    const g = ctx.createRadialGradient(hx, hy, 24, hx, hy, w * 0.44);
    g.addColorStop(0.0, `rgba(${domR}, ${domG}, ${domB}, ${(hazePower * 0.85).toFixed(3)})`);
    g.addColorStop(0.42, `rgba(${domR}, ${domG}, ${domB}, ${(hazePower * 0.30).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 3. Project all 26 3D tubes & Painter-Sort strictly back-to-front by camera-space depth `zCam`!
  const projectedList = new Array(tubes.length);
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const projPts = new Array(tube.pts3D.length);
    let sumZ = 0;
    let sumScale = 0;
    for (let k = 0; k < tube.pts3D.length; k++) {
      const pr = cam.project(tube.pts3D[k]);
      projPts[k] = pr;
      sumZ += pr.zCam;
      sumScale += pr.scale;
    }
    const invN = 1 / tube.pts3D.length;
    projectedList[i] = {
      tube,
      projPts,
      avgZ: sumZ * invN,
      avgScale: sumScale * invN,
    };
  }
  projectedList.sort((a, b) => b.avgZ - a.avgZ);

  // 4. Shared Obsidian Studio Floor (`worldHorizonY = 736`) + Real 3D Perspective Floor Reflections
  const worldHorizonY = horizonY;
  drawMatrixFloorReflections(
    ctx,
    w,
    h,
    worldHorizonY,
    cam,
    projectedList,
    tubeStates,
    masterVis,
    lockFrac,
    !isOverlay
  );

  // 5. Overhead Dark Bus-Bar Matrix & Ultra-Fine Suspension Filaments
  const effUnlitVis = clamp(unlitVis * masterVis, 0, 1);
  const effRigVis = clamp((rigVis !== null ? rigVis : unlitVis) * masterVis, 0, 1);
  drawOverheadCircuitRig(ctx, cam, tubes, tubeStates, effRigVis, lockFrac);

  // 6. Painter-Sorted 3D Bent-Glass Neon Tubes (Unlit Glass + True Gaussian Plasma Bloom + Silicone Boots)
  const roomAmbient = clamp(ambientSpill + totalGlow * 0.12, 0, 1.2);
  const domHex = `#${domR.toString(16).padStart(2, '0')}${domG.toString(16).padStart(2, '0')}${domB.toString(16).padStart(2, '0')}`;
  const ambientCol = ambientSpill > 0.25 && totalGlow < 0.08 ? '#6CE8FF' : domHex;

  for (let i = 0; i < projectedList.length; i++) {
    const item = projectedList[i];
    const st = tubeStates[item.tube.index];
    drawProjectedNeonTube(
      ctx,
      item.tube,
      item.projPts,
      item.avgScale,
      st,
      roomAmbient,
      {
        isReflection: false,
        unlitVisibility: effUnlitVis,
        ambientSpecCol: ambientCol,
        lockFrac,
      }
    );
  }

  // 7. Radiant 4-Point Star Flares (`✦`) on Gemini Hairpin & Heterochromatic Eyes
  drawCatIdentityStarGlints(ctx, cam, tubes, tubeStates, t, beat, masterVis, lockFrac);

  // 8. Suspended Darkroom Dust Motes (drawn standalone; during handoff Scene 5A draws shared dust until 96.25s)
  if (!isOverlay || t >= 96.25) {
    drawMatrixDustMotes(ctx, w, h, t, totalGlow, beat, masterVis, lockFrac);
  }

  // 9. Minimal Cold Engineering Margin Telemetry (extreme outer margins, <= 32% luminance)
  drawMatrixHardwareTelemetry(ctx, w, h, t, camParams, activeCount, tubes.length, totalGlow);

  ctx.restore();
}
