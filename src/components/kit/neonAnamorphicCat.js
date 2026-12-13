/**
 * V5.0 Scene 5B (`01:36.25 – 01:51.05`, Act V):
 * "Oh switch my role to S to M / So we can enter the trance, the trance /
 *  If I can feel your VIBRATIONS / Then I can finally be COMPLETION"
 *
 * 3D Anamorphic Neon Lightning Circuit Matrix (三维错视投影闪电霓虹矩阵):
 * - Lives inside the EXACT SAME `#04040A` obsidian darkroom studio as Scene 5A (`neonGenderSwitch.js`)
 *   for a seamless one-take camera glide across `95.60s – 96.75s` with ZERO hard cut.
 * - Driven by the canonical Gemini-chan Chin-in-Hands anime line-art (`assets/concepts/neon_cat_lineart.png`,
 *   extracted deterministically into `src/assets/extracted/neon_cat_lineart.json`) — directly foreshadowing
 *   Act VI's LiDAR room Gemini reveal!
 * - **Exact Radial-Z Parallax Lightning Unprojection (ZERO CHEATING)**:
 *   Every 2D stroke `(u(s), v(s))` is subdivided and unprojected across a MASSIVE 3D depth span
 *   (`Z ∈ [-465, +465]`, `|ΔZ| = 480..900` world units with 1–2 crisp angular lightning bends along the ray!):
 *     `X(s) = u(s) * (D - Z(s)) / f`,  `Y(s) = v(s) * (D - Z(s)) / f`.
 *   - From the scrambled side vantage (`yaw ≈ -72°`, `96.28s–103.65s`), every tube stretches `380–720px`
 *     across the darkroom like blazing high-voltage electric lightning bolts inside a complex 3D glass matrix!
 *   - Across `103.72s–108.08s`, the grand 3D orbital sweep folds every 600px lightning bolt back along
 *     the sightlines while tubes cascade ON, holding the heterochromatic eyes dark until `107.85s`!
 *   - At Sweet-Spot Lock (`yaw = 0.0°`, `pitch = 0.0°`, `107.85s–111.05s`), every single lightning rod
 *     mathematically collapses into razor-crisp 2D anime linework: Gemini-chan resting her chin in both hands
 *     (pointed violet cat ears, ahoge, twin buns, diamond-cyan Gemini `✦` star hairpins & collar star,
 *     blazing `#FF3E9D` magenta left eye × `#FFC94A` radiant gold right eye, rose blushes & hands),
 *     while the real 3D glossy floor reflection STILL betrays the long scrambled 3D lightning beams beneath!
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
const SWEET_DIST = 1360;
const BASE_FOCAL = 1080;
const SIGN_CX = 960;
const SIGN_CY = 444;
const PORTRAIT_HALF_SCALE = 256; // Maps normalized [-1, +1] -> 512×512px hero portrait (y: 188..700)
const FLOOR_WORLD_Y = 368;       // Projects cleanly to y ≈ 736 at Z=0, matching Scene 5A worldHorizonY=736!
const RIG_CEILING_Y = -362;      // Overhead dark anodized HV bus-bar suspension lattice

const GAS_KEYS = Object.freeze(['indigo', 'violet', 'rose', 'cyan', 'magenta', 'gold']);

// Gas-discharge optical color recipes (with exact RGB channels for true lit-tube atmospheric haze)
const GAS_PALETTES = Object.freeze({
  violet: {
    primary: '#B574FF',
    core: '#F8F0FF',
    body: '#D4AAFF',
    bloom: '#8A42FF',
    afterglow: '#5824B2',
    spec: '#C8A0FF',
    rgb: [181, 116, 255],
  },
  indigo: {
    primary: '#7D92FF',
    core: '#EEF3FF',
    body: '#B0BEFF',
    bloom: '#5464FF',
    afterglow: '#303CA8',
    spec: '#98AAFF',
    rgb: [125, 146, 255],
  },
  magenta: {
    primary: '#FF3E9D',
    core: '#FFF2F9',
    body: '#FF86C4',
    bloom: '#E61E88',
    afterglow: '#9E1454',
    spec: '#FF7EC0',
    rgb: [255, 62, 157],
  },
  rose: {
    primary: '#FF7CC2',
    core: '#FFF4FA',
    body: '#FFB0DC',
    bloom: '#E0489E',
    afterglow: '#9A2468',
    spec: '#FFA0D4',
    rgb: [255, 124, 194],
  },
  gold: {
    primary: '#FFC640',
    core: '#FFFBEB',
    body: '#FFDC82',
    bloom: '#E88412',
    afterglow: '#AD540C',
    spec: '#FFD468',
    rgb: [255, 198, 64],
  },
  cyan: {
    primary: '#52F0FF',
    core: '#F4FEFF',
    body: '#A0F8FF',
    bloom: '#20BCFF',
    afterglow: '#1668B4',
    spec: '#88F4FF',
    rgb: [82, 240, 255],
  },
});

// Reusable deterministic caches
const builtSculptureCache = new WeakMap();
let fallbackSculpture = null;
let matrixReflBuffer = null;
let cachedRigGrid3D = null;

function createOffscreenCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Resample a 2D polyline to at least `minSteps` evenly spaced arc-length vertices so every tube
 * supports crisp 3D lightning Z-bends while keeping exact 2D fidelity at `yaw = 0°`!
 */
function resamplePolyline2D(pts, targetCount) {
  const n = pts.length;
  if (n < 2) return pts;
  const cum = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  const total = cum[n - 1];
  if (total < 1e-5) return pts;

  const count = Math.max(targetCount, n);
  const out = new Array(count);
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const s = i / (count - 1);
    const target = s * total;
    while (seg < n - 2 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const f = clamp((target - cum[seg]) / segLen, 0, 1);
    out[i] = {
      u: lerp(pts[seg][0], pts[seg + 1][0], f),
      v: lerp(pts[seg][1], pts[seg + 1][1], f),
      s,
    };
  }
  return out;
}

/**
 * Build deterministic 3D Radial-Z Lightning Sculpture from extracted `neon_cat_lineart` JSON.
 * Every stroke stretches dramatically across `Z ∈ [-465, +465]` (`|ΔZ| = 480..900` world units)
 * with 1–2 sharp angular lightning bends along the Sweet-Spot viewing ray!
 */
function buildSculptureFromLineart(lineart) {
  if (lineart && builtSculptureCache.has(lineart)) {
    return builtSculptureCache.get(lineart);
  }
  if (!lineart && fallbackSculpture) {
    return fallbackSculpture;
  }

  const rawStrokes = lineart && Array.isArray(lineart.strokes) && lineart.strokes.length > 0
    ? lineart.strokes
    : [
        // Minimal graceful fallback if asset JSON is unavailable
        { id: 'fallback_earL', gas: 'violet', role: 'ear', lw: 1.0, arcPx: 140, pts: [[-0.6, -0.2], [-0.68, -0.85], [-0.2, -0.55]] },
        { id: 'fallback_earR', gas: 'violet', role: 'ear', lw: 1.0, arcPx: 140, pts: [[0.2, -0.55], [0.68, -0.85], [0.6, -0.2]] },
        { id: 'fallback_eyeL', gas: 'magenta', role: 'eyeL', lw: 1.1, arcPx: 90, pts: [[-0.4, 0.0], [-0.28, -0.1], [-0.14, 0.0]] },
        { id: 'fallback_eyeR', gas: 'gold', role: 'eyeR', lw: 1.1, arcPx: 90, pts: [[0.14, 0.0], [0.28, -0.1], [0.4, 0.0]] },
      ];

  const totalCount = rawStrokes.length;

  // Build 3D lightning-unprojected tubes
  const tubes = rawStrokes.map((st, idx) => {
    const gas = GAS_PALETTES[st.gas] ? st.gas : 'violet';
    const pal = GAS_PALETTES[gas];
    const scaled2D = st.pts.map(([nx, ny]) => [nx * PORTRAIT_HALF_SCALE, ny * PORTRAIT_HALF_SCALE]);

    // Measure 2D stroke vertical & horizontal extent to assign diverse criss-crossing 3D lightning archetypes!
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const [u, v] of scaled2D) {
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const spanV = maxV - minV;
    const spanU = maxU - minU;

    // Subdivide so every tube supports crisp multi-elbow lightning Z-bends while keeping exact 2D fidelity at yaw=0°!
    const targetVerts = clamp(Math.round(18 + (st.arcPx || 40) * 0.06), 18, 32);
    const sampled = resamplePolyline2D(scaled2D, targetVerts);

    const h0 = hash1D(idx, 701);
    const h1 = hash1D(idx, 709);
    const h2 = hash1D(idx, 719);
    const h3 = hash1D(idx, 727);
    const h4 = hash1D(idx, 733);
    const h5 = hash1D(idx, 739);
    const h6 = hash1D(idx, 743);
    const h7 = hash1D(idx, 751);

    // 3 Diverse 3D Lightning Archetypes (breaks up parallel horizontal stripes into a true criss-crossing 3D web!):
    //   - Archetype A (Steep Diagonal / Vertical-Slashing Beams): tall strokes (spanV >= 55px) use opposing
    //     moderate-to-wide Z-slopes (`|ΔZ| = 150..420`) + varied zMid so they slash steeply at ±45°..±80°!
    //   - Archetype B (Jagged Multi-Elbow Tesla Lightning Bolts): wide `|ΔZ| = 540..840` with 3–4 sharp
    //     high-amplitude Z-reversal zigzags (`±190..310`) that crackle dramatically across the steep beams!
    //   - Archetype C (Cross-Slashing Deep Diagonal Spears): alternating front-to-back & back-to-front steep diagonals!
    const dir = idx % 2 === 0 ? 1 : -1;
    let archetype = 'B';
    let knots;
    if (spanV >= 52 && h7 < 0.62) {
      // Archetype A: Steep ±45°..±80° criss-crossing diagonal & vertical-slashing beam!
      archetype = 'A';
      const zMid = lerp(-320, 320, h0);
      const halfDz = lerp(75, 225, h1);
      const zS = clamp(zMid - dir * halfDz, -460, 460);
      const zE = clamp(zMid + dir * halfDz, -460, 460);
      const sMid = lerp(0.38, 0.64, h2);
      const kink = (h3 > 0.5 ? 1 : -1) * lerp(95, 200, h4);
      knots = [
        [0, zS],
        [sMid, clamp(lerp(zS, zE, sMid) + kink, -465, 465)],
        [1, zE],
      ];
    } else if (h7 < 0.85 || spanV < 42) {
      // Archetype B: Sharp 3-to-4-elbow Jagged Tesla Lightning Arc (`|ΔZ| = 540..860`)!
      archetype = 'B';
      const zS = dir * lerp(-460, -240, h0);
      const zE = dir * lerp(240, 460, h1);
      const s1 = lerp(0.18, 0.30, h2);
      const s2 = lerp(0.42, 0.56, h3);
      const s3 = lerp(0.68, 0.82, h4);
      const sgn = h5 > 0.5 ? 1 : -1;
      const z1 = clamp(lerp(zS, zE, s1) + sgn * lerp(190, 310, h6), -465, 465);
      const z2 = clamp(lerp(zS, zE, s2) - sgn * lerp(190, 300, h2), -465, 465);
      const z3 = clamp(lerp(zS, zE, s3) + sgn * lerp(175, 290, h3), -465, 465);
      knots = [
        [0, zS],
        [s1, z1],
        [s2, z2],
        [s3, z3],
        [1, zE],
      ];
    } else {
      // Archetype C: Cross-slashing long diagonal spear with 2 sharp opposing bends!
      archetype = 'C';
      const zS = dir * lerp(-450, -190, h0);
      const zE = dir * lerp(190, 450, h1);
      const s1 = lerp(0.28, 0.44, h2);
      const s2 = lerp(0.60, 0.78, h3);
      const sgn = h4 > 0.5 ? 1 : -1;
      knots = [
        [0, zS],
        [s1, clamp(lerp(zS, zE, s1) + sgn * lerp(180, 280, h5), -465, 465)],
        [s2, clamp(lerp(zS, zE, s2) - sgn * lerp(165, 265, h6), -465, 465)],
        [1, zE],
      ];
    }

    const zStart = knots[0][1];
    const zEnd = knots[knots.length - 1][1];
    const zSpan = Math.abs(zEnd - zStart) + (archetype === 'A' ? spanV * 1.4 : 0);

    const evalLightningZ = (s) => {
      for (let k = 0; k < knots.length - 1; k++) {
        if (s <= knots[k + 1][0] || k === knots.length - 2) {
          const frac = clamp((s - knots[k][0]) / Math.max(1e-4, knots[k + 1][0] - knots[k][0]), 0, 1);
          return lerp(knots[k][1], knots[k + 1][1], frac);
        }
      }
      return zEnd;
    };

    const n = sampled.length;
    const pts3D = new Array(n);
    const refl3D = new Array(n);
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;

    for (let i = 0; i < n; i++) {
      const { u, v, s } = sampled[i];
      const z = evalLightningZ(s);
      // EXACT PERSPECTIVE UNPROJECTION: projects back to EXACT (u, v) at yaw=0, pitch=0, dist=SWEET_DIST!
      const sc = (SWEET_DIST - z) / BASE_FOCAL;
      const x = u * sc;
      const y = v * sc;
      pts3D[i] = [x, y, z];
      refl3D[i] = [x, 2 * FLOOR_WORLD_Y - y, z];
      sumX += x;
      sumY += y;
      sumZ += z;
    }

    const bend3D = [];
    for (let k = 1; k < knots.length - 1; k++) {
      const bi = Math.max(1, Math.min(n - 2, Math.round(knots[k][0] * (n - 1))));
      bend3D.push(pts3D[bi]);
    }

    const startPt = pts3D[0];
    const endPt = pts3D[n - 1];

    // Assign deterministic convergence wave (0..5 for non-eyes, wave 6 = EYES LAST at 107.85s!)
    let wave = 0;
    if (st.role === 'eyeL' || st.role === 'eyeR') {
      wave = 6; // Dramatic final heterochromatic eye ignition right at sweet-spot lock!
    } else if (st.role === 'star') {
      wave = idx % 2 === 0 ? 1 : 3;
    } else if (st.role === 'ear') {
      wave = idx % 3 === 0 ? 0 : idx % 3 === 1 ? 2 : 4;
    } else if (st.role === 'mouth' || st.role === 'blush') {
      wave = 5;
    } else if (st.role === 'hands') {
      wave = 3 + (idx % 3); // waves 3..5
    } else {
      wave = Math.floor(hash1D(idx, 811) * 6); // spread hair evenly across waves 0..5
    }

    return {
      index: idx,
      id: st.id,
      gas,
      palette: pal,
      role: st.role || 'hair',
      lw: st.lw || 0.96,
      arcPx: st.arcPx || 40,
      zSpan,
      archetype,
      wave,
      waveJitter: hash1D(idx, 829) * 0.24,
      pts3D,
      refl3D,
      center3D: [sumX / n, sumY / n, sumZ / n],
      bend3D,
      hangers: [
        { bottom: startPt, top: [startPt[0], RIG_CEILING_Y, startPt[2]] },
        { bottom: endPt, top: [endPt[0], RIG_CEILING_Y, endPt[2]] },
      ],
      isStructuralGlass: false,
      hasHanger: false,
    };
  });

  // Curate 58 architectural dark-glass tubes balancing ALL 3 directional archetypes (steep diagonals + jagged bolts!)
  const bySpan = [...tubes].sort((a, b) => b.zSpan - a.zSpan || b.arcPx - a.arcPx);
  const archA = bySpan.filter((tb) => tb.archetype === 'A');
  const archBC = bySpan.filter((tb) => tb.archetype !== 'A');
  const curated = [];
  for (let i = 0; i < 32; i++) {
    if (i < archA.length) curated.push(archA[i]);
    if (i < archBC.length) curated.push(archBC[i]);
  }
  for (let i = 0; i < Math.min(58, curated.length); i++) {
    curated[i].isStructuralGlass = true;
    if (i < 26) curated[i].hasHanger = true;
  }

  // Build color-balanced pools split by archetype so every trance cue pairs a JAGGED TESLA BOLT with a STEEP CROSS-SLASHING BEAM!
  const poolsByGas = { magenta: [], cyan: [], gold: [], violet: [], rose: [], indigo: [] };
  const steepByGas = { magenta: [], cyan: [], gold: [], violet: [], rose: [], indigo: [] };
  for (const tb of bySpan) {
    poolsByGas[tb.gas].push(tb.index);
    if (tb.archetype === 'A') steepByGas[tb.gas].push(tb.index);
  }
  const pickBolt = (gasName, rank, preferSteep = false) => {
    const arr = preferSteep && steepByGas[gasName].length > 0 ? steepByGas[gasName] : poolsByGas[gasName];
    if (arr && arr.length > 0) return arr[rank % arr.length];
    return bySpan[rank % bySpan.length].index;
  };

  // Phase 1 (`96.28s – 103.65s`): Beat-locked 1–3 CRISS-CROSSING LIGHTNING BOLTS per audio peak!
  // Pairs jagged Tesla Z-bolts with steep ±55° diagonal beams so the matrix crackles in ALL directions!
  const tranceCues = [
    // 96.28s kick (rms=0.83) — FIRST 2 blazing criss-crossing beams right inside the seamless camera glide!
    { start: 96.28, end: 97.02, indices: [pickBolt('cyan', 0, false), pickBolt('violet', 0, true)] },
    { start: 97.00, end: 97.46, indices: [pickBolt('magenta', 0, false)] },
    // 97.47s peak (rms=0.96)
    { start: 97.47, end: 97.96, indices: [pickBolt('magenta', 1, false), pickBolt('gold', 0, false), pickBolt('violet', 1, true)] },
    // 97.93s peak (rms=0.94)
    { start: 97.93, end: 98.54, indices: [pickBolt('cyan', 1, false), pickBolt('rose', 0, true)] },
    // 98.52s — crisp criss-crossing magenta bolt + steep indigo slash!
    { start: 98.52, end: 99.28, indices: [pickBolt('indigo', 0, true), pickBolt('magenta', 2, false)] },
    // 99.32s peak (rms=0.91)
    { start: 99.32, end: 99.96, indices: [pickBolt('violet', 2, true), pickBolt('cyan', 2, false)] },
    // 100.00s peak (rms=0.94) — blazing gold jagged arc crossing steep violet + cyan!
    { start: 100.00, end: 100.64, indices: [pickBolt('gold', 1, false), pickBolt('cyan', 3, true)] },
    { start: 100.62, end: 101.20, indices: [pickBolt('rose', 1, true), pickBolt('violet', 3, false)] },
    { start: 101.18, end: 101.66, indices: [pickBolt('magenta', 3, false), pickBolt('indigo', 1, true)] },
    // 101.65s–103.65s ("the trance, the trance"): accelerating 2–3 criss-crossing high-voltage lightning bolts!
    { start: 101.65, end: 102.12, indices: [pickBolt('violet', 4, true), pickBolt('gold', 2, false)] },
    { start: 102.10, end: 102.58, indices: [pickBolt('magenta', 0, false), pickBolt('gold', 3, false), pickBolt('cyan', 0, true)] },
    { start: 102.56, end: 103.00, indices: [pickBolt('indigo', 2, true), pickBolt('rose', 2, false), pickBolt('violet', 5, true)] },
    { start: 102.98, end: 103.38, indices: [pickBolt('cyan', 4, false), pickBolt('magenta', 4, false), pickBolt('gold', 4, true)] },
    { start: 103.36, end: 103.70, indices: [pickBolt('violet', 6, true), pickBolt('rose', 3, true), pickBolt('cyan', 5, false)] },
  ];

  // Reverse lookup: tube index -> list of trance cues activating it
  const tubeTranceCues = Array.from({ length: totalCount }, () => []);
  for (let c = 0; c < tranceCues.length; c++) {
    for (const idx of tranceCues[c].indices) {
      tubeTranceCues[idx].push(tranceCues[c]);
    }
  }

  // Exact anchor coordinates for radiant 4-point star flares (`✦`) at sweet-spot lock
  const rawAnchors = lineart?.anchors || {
    leftEye: { u: -0.21, v: 0.10 },
    rightEye: { u: 0.24, v: 0.01 },
    bigStar: { u: 0.49, v: -0.35 },
    smallStar: { u: 0.40, v: -0.18 },
    chestStar: { u: 0.11, v: 0.82 },
  };
  const makeAnchor3D = (a, z) => {
    const sc = (SWEET_DIST - z) / BASE_FOCAL;
    return [a.u * PORTRAIT_HALF_SCALE * sc, a.v * PORTRAIT_HALF_SCALE * sc, z];
  };
  const anchors3D = {
    leftEye: makeAnchor3D(rawAnchors.leftEye, 110),
    rightEye: makeAnchor3D(rawAnchors.rightEye, -110),
    bigStar: makeAnchor3D(rawAnchors.bigStar, 320),
    smallStar: makeAnchor3D(rawAnchors.smallStar, -220),
    chestStar: makeAnchor3D(rawAnchors.chestStar, 260),
  };

  const sculpture = { tubes, tubeTranceCues, anchors3D, totalCount };
  if (lineart) {
    builtSculptureCache.set(lineart, sculpture);
  } else {
    fallbackSculpture = sculpture;
  }
  return sculpture;
}

/**
 * Subtle overhead dark anodized metallic HV bus-bar suspension frame (`Y = RIG_CEILING_Y`)
 */
function getOverheadRigGrid3D() {
  if (cachedRigGrid3D) return cachedRigGrid3D;
  const lines = [];
  const xs = [-420, -210, 0, 210, 420];
  const zs = [-460, -230, 0, 230, 460];
  for (const z of zs) lines.push({ a: [-440, RIG_CEILING_Y, z], b: [440, RIG_CEILING_Y, z] });
  for (const x of xs) lines.push({ a: [x, RIG_CEILING_Y, -470], b: [x, RIG_CEILING_Y, 470] });
  const nodes = [];
  for (const x of xs) {
    for (const z of zs) nodes.push([x, RIG_CEILING_Y, z]);
  }
  cachedRigGrid3D = { lines, nodes };
  return cachedRigGrid3D;
}

// --- Exact 3D Orbiting Camera Math (Y-Down Right-Handed Basis) ---

function buildOrbitCamera(yawRad, pitchRad, rollRad, dist, focal, cx, cy) {
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const camX = dist * sinY * cosP;
  const camY = -dist * sinP;
  const camZ = dist * cosY * cosP;

  const fx = -sinY * cosP;
  const fy = sinP;
  const fz = -cosY * cosP;

  let rx0 = -fz;
  let ry0 = 0;
  let rz0 = fx;
  const rLen = Math.hypot(rx0, ry0, rz0) || 1;
  rx0 /= rLen;
  rz0 /= rLen;

  const dx0 = ry0 * fz - rz0 * fy;
  const dy0 = rz0 * fx - rx0 * fz;
  const dz0 = rx0 * fy - ry0 * fx;

  // Apply smooth camera roll (0.0° at sweet spot => exact identity!)
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const rx = rx0 * cosR + dx0 * sinR;
  const ry = ry0 * cosR + dy0 * sinR;
  const rz = rz0 * cosR + dz0 * sinR;
  const dx = -rx0 * sinR + dx0 * cosR;
  const dy = -ry0 * sinR + dy0 * cosR;
  const dz = -rz0 * sinR + dz0 * cosR;

  return {
    camX,
    camY,
    camZ,
    focal,
    cx,
    cy,
    project(pt) {
      const vx = pt[0] - camX;
      const vy = pt[1] - camY;
      const vz = pt[2] - camZ;
      const xCam = vx * rx + vy * ry + vz * rz;
      const yCam = vx * dx + vy * dy + vz * dz;
      const zCam = vx * fx + vy * fy + vz * fz;
      const safeZ = Math.max(90, zCam);
      const scale = focal / safeZ;
      return {
        x: cx + xCam * scale,
        y: cy + yCam * scale,
        zCam,
        scale,
        visible: zCam > 90,
      };
    },
  };
}

/**
 * Deterministic 3D Orbital Camera Choreography (`95.60s – 111.05s`)
 */
function computeMatrixCameraParams(t, beat) {
  let yawDeg = -72.0;
  let pitchDeg = 12.2;
  let rollDeg = -10.5;
  let dist = 1420;
  let focal = BASE_FOCAL;
  let vibX = 0;
  let vibY = 0;

  if (t < 96.28) {
    yawDeg = -72.5;
    pitchDeg = 12.4;
    rollDeg = -10.5;
    dist = 1420;
  } else if (t < 103.72) {
    // Phase 1 ("S to M / enter the trance"): Dynamic angled 3D vantage so lightning tubes slash diagonally across the darkroom!
    const p = clamp((t - 96.28) / (103.72 - 96.28), 0, 1);
    const drift = Math.sin((t - 96.28) * 0.72) * 1.45;
    yawDeg = lerp(-72.5, -60.0, easeInOutCubic(p)) + drift;
    pitchDeg = lerp(12.4, 9.6, p) + Math.cos((t - 96.28) * 0.58) * 0.45;
    rollDeg = lerp(-10.5, -7.2, easeInOutCubic(p)) + Math.sin((t - 96.28) * 0.45) * 0.8;
    dist = lerp(1420, 1380, p);
  } else if (t < 108.06) {
    // Phase 2 ("If I can feel your VIBRATIONS"): Grand 3D Orbital Sweep folding 600px lightning spears into anime lineart!
    const p = clamp((t - 103.72) / (108.06 - 103.72), 0, 1);
    const orbitEase = easeInOutCubic(p);
    yawDeg = lerp(-60.0, 0.0, orbitEase);
    pitchDeg = lerp(9.6, 0.0, orbitEase);
    rollDeg = lerp(-7.2, 0.0, orbitEase);
    dist = lerp(1380, SWEET_DIST, orbitEase);

    // Subtle resonant kick vibration tremor echoing "VIBRATIONS"
    const vibKicks = [103.72, 105.08, 106.00, 106.92];
    let vibEnv = 0;
    for (let i = 0; i < vibKicks.length; i++) {
      const dt = t - vibKicks[i];
      if (dt >= 0 && dt < 0.30) {
        vibEnv = Math.max(vibEnv, Math.exp(-dt / 0.095));
      }
    }
    const vibDamp = 1 - smoothstep(107.40, 108.00, t);
    vibX = Math.sin(t * 78.0) * 1.35 * vibEnv * vibDamp;
    vibY = Math.cos(t * 92.0) * 1.05 * vibEnv * vibDamp;
  } else {
    // Phase 3 ("Then I can finally be COMPLETION"): EXACT SWEET-SPOT LOCK (`yaw = 0.0°, pitch = 0.0°, roll = 0.0°`)!
    yawDeg = 0.0;
    pitchDeg = 0.0;
    rollDeg = 0.0;
    dist = SWEET_DIST;
    const completionPunch =
      (t >= 108.32 ? Math.exp(-(t - 108.32) / 0.24) * 16 : 0) +
      (t >= 109.72 ? Math.exp(-(t - 109.72) / 0.20) * 9 : 0) +
      beat.pulse * 4.5;
    focal = BASE_FOCAL + completionPunch;
  }

  return {
    yawDeg,
    pitchDeg,
    rollDeg,
    yawRad: (yawDeg * Math.PI) / 180,
    pitchRad: (pitchDeg * Math.PI) / 180,
    rollRad: (rollDeg * Math.PI) / 180,
    dist,
    focal,
    vibX,
    vibY,
    isLocked: Math.abs(yawDeg) < 0.35 && Math.abs(pitchDeg) < 0.2,
  };
}

// 7 Kick-Locked Convergence Waves (Wave 0..5 across non-eyes, Wave 6 = Heterochromatic Eyes LAST at 107.85s!)
const WAVE_START_TIMES = Object.freeze([
  103.72, // Wave 0: Chorus 2 drop kick (rms=0.95)
  104.63, // Wave 1: Kick (rms=0.86)
  105.08, // Wave 2: Kick (rms=0.94)
  106.00, // Wave 3: Kick (rms=0.86)
  106.92, // Wave 4: Kick (rms=0.90)
  107.38, // Wave 5: Pre-lock kick (rms=0.83) -> 90%+ lit, ONLY heterochromatic eyes held dark!
  107.85, // Wave 6: COMPLETION Lock Peak (rms=0.92) -> Magenta Left Eye & Gold Right Eye IGNITE!
]);

/**
 * Authentic HV neon gas-discharge power envelope (ballast strike flicker + fast plasma lightning sweep + 0.24s afterglow)
 */
function evalPulseEnvelope(t, tStart, tEnd, seed, hum, beatPulse) {
  if (t < tStart) return null;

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

  // Crisp 2-pulse HV lightning strike flicker + fast plasma travel sweep along the 600px bolt (~0.11s)
  if (dt < 0.032) {
    glow = 1.18;
    sweep = clamp(dt / 0.044, 0.32, 0.76);
    spark = 1.0;
  } else if (dt < 0.058) {
    glow = 0.28 + (seed % 3) * 0.06;
    sweep = 0.74;
    afterglow = 0.42;
  } else if (dt < 0.110) {
    const p = (dt - 0.058) / 0.052;
    glow = lerp(1.28, 1.04, easeOutCubic(p));
    sweep = lerp(0.72, 1.0, easeOutCubic(p));
    spark = (1 - p) * 0.85;
  } else {
    const settle = Math.exp(-(dt - 0.110) / 0.22) * 0.15;
    glow = (0.96 + settle + beatPulse * 0.08) * hum;
    sweep = 1.0;
  }

  return { glow, sweep, spark, afterglow, active: true };
}

/**
 * Compute power states for every tube at timestamp `t` (pure function!)
 */
function computeAllTubeStates(t, beat, sculpture) {
  const { tubes, tubeTranceCues } = sculpture;
  const states = new Array(tubes.length);
  let activeCount = 0;
  let totalGlow = 0;

  const tailFade = 1 - smoothstep(110.82, 111.05, t);
  const compSurge =
    (t >= 107.85 && t < 108.55 ? Math.exp(-(t - 107.85) / 0.24) * 0.14 : 0) +
    (t >= 108.32 && t < 109.10 ? Math.exp(-(t - 108.32) / 0.30) * 0.22 : 0) +
    (t >= 109.72 && t < 110.30 ? Math.exp(-(t - 109.72) / 0.22) * 0.12 : 0);

  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const hum = 0.965 + 0.035 * Math.sin(t * 242.0 + i * 1.13);
    let best = { glow: 0, sweep: 1, spark: 0, afterglow: 0, active: false };

    if (t >= 96.25 && t < 104.05) {
      const cues = tubeTranceCues[i];
      for (let c = 0; c < cues.length; c++) {
        const cue = cues[c];
        if (t < cue.start || t > cue.end + 0.36) continue;
        const env = evalPulseEnvelope(t, cue.start, cue.end, i + c, hum, beat.pulse);
        if (env && env.glow > best.glow) best = env;
      }
    }

    const waveStart = WAVE_START_TIMES[tube.wave] + (tube.wave === 6 ? (tube.role === 'eyeR' ? 0.025 : 0) : tube.waveJitter);
    if (t >= waveStart) {
      const env = evalPulseEnvelope(t, waveStart, 111.08, i * 3 + 7, hum, beat.pulse);
      if (env && env.glow >= best.glow) best = env;
    }

    if (best.glow > 0.005) {
      const roleBoost =
        tube.role === 'blush'
          ? 0.72
          : tube.role === 'eyeR'
            ? (t >= 107.85 ? 0.94 : 1.0)
            : t >= 107.85 && (tube.role === 'eyeL' || tube.role === 'star')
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

// --- Cinema-Grade 3D Lightning & Anime Neon Rendering Helpers ---

function appendPolylineToPath(ctx, projPts, sweepFrac = 1) {
  const n = projPts.length;
  if (n < 2 || sweepFrac <= 0.005) return null;
  const maxFloat = (n - 1) * clamp(sweepFrac, 0, 1);
  const fullIdx = Math.floor(maxFloat);
  const rem = maxFloat - fullIdx;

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
 * Draw individual high-voltage lightning neon tube (used during Trance strikes, sweeps, afterglow, and sweeps < 1)
 */
function drawSingleLightningTube(ctx, item, st, cam, options = {}) {
  const { isReflection = false, lockFrac = 0 } = options;
  const { tube, projPts, avgScale } = item;
  const pal = tube.palette;
  const { glow, sweep, spark, afterglow } = st;
  if (glow <= 0.012) return;

  const depthScale = clamp(avgScale * 1.12, 0.72, 1.32);
  // Bold electric lightning presence during scrambled trance -> sleek refined anime linework as lockFrac -> 1!
  const widthMode = lerp(1.18, 0.64, lockFrac);
  const wMul = tube.lw * depthScale * widthMode;

  const g = clamp(glow, 0, 1.38);
  const coolShift = afterglow > 0.25 && glow < 0.55;
  const activePrimary = coolShift ? pal.afterglow : pal.primary;
  const activeBloom = coolShift ? pal.afterglow : pal.bloom;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';

  const layers = isReflection
    ? [
        { lw: 10.5 * wMul, blur: 24 * depthScale, sCol: activeBloom, col: activeBloom, a: 0.14 * g },
        { lw: 6.2 * wMul, blur: 12 * depthScale, sCol: activePrimary, col: activePrimary, a: 0.24 * g },
        { lw: 3.2 * wMul, blur: 4 * depthScale, sCol: activePrimary, col: pal.body, a: 0.38 * g },
      ]
    : [
        { lw: 13.5 * wMul, blur: 44 * depthScale, sCol: activeBloom, col: activeBloom, a: 0.17 * g },
        { lw: 8.2 * wMul, blur: 22 * depthScale, sCol: activePrimary, col: activePrimary, a: 0.32 * g },
        { lw: 4.8 * wMul, blur: 9 * depthScale, sCol: activePrimary, col: pal.body, a: 0.58 * g },
        { lw: 3.4 * wMul, blur: 3 * depthScale, sCol: activePrimary, col: activePrimary, a: 0.92 * Math.min(1.08, g) },
        { lw: 1.65 * wMul, blur: 2 * depthScale, sCol: pal.core, col: pal.core, a: 0.98 * Math.min(1.12, g * (coolShift ? 0.45 : 1.0)) },
      ];

  let sweepTip = null;
  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    ctx.shadowBlur = L.blur;
    ctx.shadowColor = rgba(L.sCol, clamp(L.a * 1.35, 0, 0.96));
    ctx.strokeStyle = rgba(L.col, clamp(L.a, 0, 1));
    ctx.lineWidth = L.lw;
    ctx.beginPath();
    const tip = appendPolylineToPath(ctx, projPts, sweep);
    if (tip) {
      ctx.stroke();
      if (li === 0 && sweep > 0.05 && sweep < 0.98) sweepTip = tip;
    }
  }

  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  // Electric ionization front bead during fast lightning plasma travel sweep
  if (!isReflection && sweepTip) {
    stampGlow(ctx, sweepTip.tipX, sweepTip.tipY, 18 * depthScale, pal.core, 0.90 * g, true);
    drawStarSpark(ctx, sweepTip.tipX, sweepTip.tipY, 15 * depthScale, pal.core, 0.80 * g, 0.4);
  }

  // Crackling high-voltage sparks at lightning bends & electrodes on ignition strike frames (scrambled mode!)
  if (!isReflection && spark > 0.15 && lockFrac < 0.65) {
    const sparkScale = (1 - lockFrac) * spark;
    for (let bi = 0; bi < tube.bend3D.length; bi++) {
      const bp = cam.project(tube.bend3D[bi]);
      if (bp.visible) {
        drawStarSpark(ctx, bp.x, bp.y, (12 + 12 * sparkScale) * bp.scale, pal.core, sparkScale * 0.82, tube.index + bi * 1.1);
      }
    }
    const p0 = projPts[0];
    if (p0) drawStarSpark(ctx, p0.x, p0.y, (10 + 10 * sparkScale) * depthScale, pal.core, sparkScale * 0.78, tube.index * 0.7);
  }

  ctx.restore();
}

/**
 * Draw batched steady-lit tubes grouped by gas color (37x faster AND razor-crisp anime lineart with ZERO muddy hotspots!)
 */
function drawBatchedGasGroup(ctx, items, gasKey, avgGlow, lockFrac, isReflection = false) {
  if (items.length === 0 || avgGlow <= 0.015) return;
  const pal = GAS_PALETTES[gasKey];
  const g = clamp(avgGlow, 0, 1.32);

  // Perceptual luminance discipline at 0° lock:
  // Gold (high-luma yellow) gets sleeker 0.78x width & 0.74x bloom so Right Eye reads JUST as razor-crisp as Magenta Left Eye!
  const lockedWidthMul =
    gasKey === 'gold'
      ? lerp(1.04, 0.78, lockFrac)
      : gasKey === 'cyan'
        ? 1.12
        : gasKey === 'magenta'
          ? 1.06
          : 1.0;
  const baseW = lerp(3.4, 2.35, lockFrac) * lockedWidthMul;
  const bloomScale =
    gasKey === 'gold'
      ? lerp(0.95, 0.70, lockFrac)
      : gasKey === 'cyan'
        ? lerp(1.0, 0.96, lockFrac)
        : gasKey === 'magenta'
          ? lerp(1.0, 0.88, lockFrac)
          : lerp(1.0, 0.76, lockFrac);
  const goldAlphaTrim = gasKey === 'gold' ? lerp(1.0, 0.82, lockFrac) : 1.0;

  const layers = isReflection
    ? [
        { lw: baseW * 3.1, blur: 22, sCol: pal.bloom, col: pal.bloom, a: 0.12 * g },
        { lw: baseW * 1.8, blur: 10, sCol: pal.primary, col: pal.primary, a: 0.22 * g },
        { lw: baseW * 0.95, blur: 3, sCol: pal.primary, col: pal.body, a: 0.34 * g },
      ]
    : [
        { lw: baseW * 3.1, blur: 28 * bloomScale, sCol: pal.bloom, col: pal.bloom, a: 0.14 * g * bloomScale * goldAlphaTrim },
        { lw: baseW * 1.85, blur: 12 * bloomScale, sCol: pal.primary, col: pal.primary, a: 0.28 * g * goldAlphaTrim },
        { lw: baseW * 1.06, blur: 3.2, sCol: pal.primary, col: pal.primary, a: 0.88 * Math.min(1.06, g) },
        { lw: baseW * 0.46, blur: 1.1, sCol: pal.core, col: pal.core, a: 0.94 * Math.min(1.08, g) * (gasKey === 'gold' ? lerp(1.0, 0.86, lockFrac) : 1.0) },
      ];

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';

  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    ctx.shadowBlur = L.blur;
    ctx.shadowColor = rgba(L.sCol, clamp(L.a * 1.32, 0, 0.94));
    ctx.strokeStyle = rgba(L.col, clamp(L.a, 0, 1));
    ctx.lineWidth = L.lw;
    ctx.beginPath();
    for (let i = 0; i < items.length; i++) {
      appendPolylineToPath(ctx, items[i].projPts, 1);
    }
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.restore();
}

/**
 * Draw sleek dark-glass unlit 3D matrix tubes + silicone electrode boots (only on curated architectural tubes!)
 */
function drawUnlitGlassMatrix(ctx, projectedList, tubeStates, unlitVis, roomAmbient, ambientCol, lockFrac) {
  if (unlitVis <= 0.01) return;

  // Fade unlit glass smoothly when nearly all tubes lock on at 0° so pure glowing anime line-art owns the frame!
  const unlitFade = unlitVis * (1 - smoothstep(0.55, 0.95, lockFrac) * 0.85);
  if (unlitFade <= 0.01) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Batched smoked dark borosilicate glass tubes
  ctx.strokeStyle = `rgba(18, 22, 36, ${(0.56 * unlitFade).toFixed(3)})`;
  ctx.lineWidth = 4.0;
  ctx.beginPath();
  for (let i = 0; i < projectedList.length; i++) {
    const item = projectedList[i];
    if (!item.tube.isStructuralGlass) continue;
    if (tubeStates[item.tube.index].glow > 0.35) continue;
    appendPolylineToPath(ctx, item.projPts, 1);
  }
  ctx.stroke();

  // 2. Subtle darkroom specular glint along smoked dark glass catching active room neon light
  const specAlpha = clamp((0.045 + roomAmbient * 0.10) * unlitFade, 0, 0.16);
  if (specAlpha > 0.01) {
    ctx.save();
    ctx.translate(-1.0, -1.0);
    ctx.strokeStyle = roomAmbient > 0.08 ? rgba(ambientCol, specAlpha) : `rgba(165, 188, 232, ${specAlpha.toFixed(3)})`;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    for (let i = 0; i < projectedList.length; i++) {
      const item = projectedList[i];
      if (!item.tube.isStructuralGlass) continue;
      if (tubeStates[item.tube.index].glow > 0.35) continue;
      appendPolylineToPath(ctx, item.projPts, 1);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Sleek rounded-pill silicone electrode boots on long scrambled tubes (fade cleanly before 0° anime portrait lock!)
  const capFade = unlitVis * (1 - smoothstep(0.32, 0.85, lockFrac));
  if (capFade > 0.02) {
    for (let i = 0; i < projectedList.length; i++) {
      const item = projectedList[i];
      const st = tubeStates[item.tube.index];
      if (!item.tube.isStructuralGlass && st.glow <= 0.10) continue;
      const pts = item.projPts;
      if (pts.length < 2) continue;

      const ends = [
        { pt: pts[0], next: pts[1] },
        { pt: pts[pts.length - 1], next: pts[pts.length - 2] },
      ];
      const vis = clamp(Math.max(capFade * 0.72, st.glow * capFade * 0.95), 0, 1);
      for (let ei = 0; ei < ends.length; ei++) {
        const { pt, next } = ends[ei];
        const ang = Math.atan2(next.y - pt.y, next.x - pt.x);
        const s = clamp(pt.scale * 1.05, 0.68, 1.20);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(ang);
        traceCapsulePath(ctx, -2.2 * s, -1.9 * s, 6.2 * s, 3.8 * s, 1.8 * s);
        ctx.fillStyle = `rgba(10, 11, 18, ${(0.92 * vis).toFixed(3)})`;
        ctx.fill();
        if (st.glow > 0.14) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = rgba(item.tube.palette.primary, clamp(0.42 * st.glow * capFade, 0, 0.70));
          ctx.beginPath();
          ctx.arc(3.4 * s, 0, 1.3 * s, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * Draw sleek overhead dark-anodized HV bus-bar lattice & delicate vertical suspension filaments
 */
function drawOverheadCircuitRig(ctx, cam, tubes, tubeStates, rigVis, lockFrac) {
  if (rigVis <= 0.01) return;
  const grid = getOverheadRigGrid3D();
  const rigAlpha = rigVis * lerp(1.0, 0.24, lockFrac);

  ctx.save();
  ctx.strokeStyle = `rgba(62, 76, 112, ${(0.10 * rigAlpha).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 0; i < grid.lines.length; i++) {
    const pA = cam.project(grid.lines[i].a);
    const pB = cam.project(grid.lines[i].b);
    if (!pA.visible || !pB.visible) continue;
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
  }
  ctx.stroke();

  ctx.fillStyle = `rgba(132, 156, 212, ${(0.17 * rigAlpha).toFixed(3)})`;
  for (let i = 0; i < grid.nodes.length; i++) {
    const p = cam.project(grid.nodes[i]);
    if (!p.visible) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(1.3 * p.scale, 0.85, 1.9), 0, TAU);
    ctx.fill();
  }

  // Delicate vertical dropper wires only on curated structural tubes (clean architectural look!)
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    if (!tube.hasHanger) continue;
    const g = tubeStates[i].glow;
    for (let h = 0; h < tube.hangers.length; h++) {
      const pTop = cam.project(tube.hangers[h].top);
      const pBot = cam.project(tube.hangers[h].bottom);
      if (!pTop.visible || !pBot.visible) continue;

      const grad = ctx.createLinearGradient(pTop.x, pTop.y, pBot.x, pBot.y);
      grad.addColorStop(0.0, `rgba(68, 84, 122, ${(0.07 * rigAlpha).toFixed(3)})`);
      grad.addColorStop(0.76, `rgba(88, 108, 152, ${(0.08 * rigAlpha).toFixed(3)})`);
      if (g > 0.12) {
        grad.addColorStop(1.0, rgba(tube.palette.spec, clamp(0.22 * g * rigAlpha, 0, 0.26)));
      } else {
        grad.addColorStop(1.0, `rgba(88, 108, 152, ${(0.07 * rigAlpha).toFixed(3)})`);
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = clamp(0.65 * pBot.scale, 0.45, 0.90);
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Draw real 3D perspective floor reflections + wide soft additive bounce pools (ZERO horizontal seam!)
 * Notice: because every tube spans `Z ∈ [-465, +465]`, even when the floating portrait locks into 2D at `0.0°`,
 * its true 3D floor reflection STILL reveals the wild, long, intersecting 3D neon lightning bars!
 */
function drawMatrixFloorReflections(ctx, w, h, worldHorizonY, cam, projectedList, tubeStates, masterVis, lockFrac, drawFloorBase) {
  if (drawFloorBase) {
    const floorGrad = ctx.createLinearGradient(0, worldHorizonY - 72, 0, h + 160);
    floorGrad.addColorStop(0.0, 'rgba(4, 4, 10, 0)');
    floorGrad.addColorStop(0.26, 'rgba(8, 10, 20, 0.56)');
    floorGrad.addColorStop(0.56, 'rgba(6, 7, 15, 0.90)');
    floorGrad.addColorStop(1.0, 'rgba(3, 3, 8, 1)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-100, worldHorizonY - 72, w + 200, h - worldHorizonY + 260);
  }

  let litCount = 0;
  for (let i = 0; i < tubeStates.length; i++) {
    if (tubeStates[i].glow > 0.025) litCount++;
  }
  if (litCount === 0 || masterVis <= 0.01) return;

  const bufTopY = worldHorizonY - 56;
  const bufH = h - bufTopY;
  if (!matrixReflBuffer || matrixReflBuffer.width !== w || matrixReflBuffer.height !== bufH) {
    matrixReflBuffer = createOffscreenCanvas(w, bufH);
  }

  if (matrixReflBuffer) {
    const rctx = matrixReflBuffer.getContext('2d');
    rctx.clearRect(0, 0, w, bufH);
    rctx.save();
    rctx.translate(0, -bufTopY);

    // Project active tubes' true 3D mirror images (subsample floor reflections slightly when 150+ lit to keep glossy floor tasteful & fast!)
    const reflStride = litCount > 45 ? 3 : 1;
    const reflBatches = { indigo: [], violet: [], rose: [], cyan: [], magenta: [], gold: [] };
    const reflGlowSums = { indigo: 0, violet: 0, rose: 0, cyan: 0, magenta: 0, gold: 0 };

    for (let i = 0; i < projectedList.length; i++) {
      const item = projectedList[i];
      const st = tubeStates[item.tube.index];
      if (st.glow <= 0.025) continue;
      if (reflStride > 1 && item.tube.index % reflStride !== 0 && item.tube.role !== 'star' && item.tube.role !== 'eyeL' && item.tube.role !== 'eyeR') {
        continue;
      }

      const reflProj = item.tube.refl3D.map((p) => {
        const pr = cam.project(p);
        const floorRef = cam.project([p[0], FLOOR_WORLD_Y, p[2]]);
        const compressedY = floorRef.y + (pr.y - floorRef.y) * 0.42;
        return { x: pr.x, y: compressedY, zCam: pr.zCam, scale: pr.scale, visible: pr.visible };
      });

      if (litCount <= 12 || st.sweep < 0.99) {
        drawSingleLightningTube(
          rctx,
          { ...item, projPts: reflProj },
          { ...st, glow: st.glow * 0.62 * masterVis },
          cam,
          { isReflection: true, lockFrac }
        );
      } else {
        reflBatches[item.tube.gas].push({ projPts: reflProj });
        reflGlowSums[item.tube.gas] += st.glow;
      }
    }

    if (litCount > 12) {
      for (const gk of GAS_KEYS) {
        const list = reflBatches[gk];
        if (list.length === 0) continue;
        const avgG = (reflGlowSums[gk] / list.length) * 0.56 * masterVis;
        drawBatchedGasGroup(rctx, list, gk, avgG, lockFrac, true);
      }
    }
    rctx.restore();

    // Smooth wet-floor depth fade mask (velvety horizon transition + clean fade well above bottom lyrics!)
    rctx.save();
    rctx.globalCompositeOperation = 'destination-out';
    const topFade = rctx.createLinearGradient(0, 0, 0, 110);
    topFade.addColorStop(0.0, 'rgba(0,0,0,1.0)');
    topFade.addColorStop(0.50, 'rgba(0,0,0,0.46)');
    topFade.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    rctx.fillStyle = topFade;
    rctx.fillRect(0, 0, w, 114);

    const botFade = rctx.createLinearGradient(0, bufH * 0.28, 0, bufH - 82);
    botFade.addColorStop(0.0, 'rgba(0,0,0,0.04)');
    botFade.addColorStop(0.46, 'rgba(0,0,0,0.48)');
    botFade.addColorStop(0.82, 'rgba(0,0,0,0.92)');
    botFade.addColorStop(1.0, 'rgba(0,0,0,1.0)');
    rctx.fillStyle = botFade;
    rctx.fillRect(0, bufH * 0.26, w, bufH);
    rctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.82 * masterVis;
    ctx.drawImage(matrixReflBuffer, 0, bufTopY);
    ctx.restore();
  }

  // Wide Soft Additive Floor Bounce Pools nestled deeper inside the wet floor band (ZERO chin seam!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const poolStride = litCount > 24 ? Math.ceil(litCount / 16) : 1;
  const poolAlphaBase = lerp(0.14, 0.045, clamp((litCount - 2) / 36, 0, 1));
  let poolDrawn = 0;
  for (let i = 0; i < projectedList.length; i++) {
    const item = projectedList[i];
    const st = tubeStates[item.tube.index];
    if (st.glow <= 0.06) continue;
    poolDrawn++;
    if (poolStride > 1 && poolDrawn % poolStride !== 0) continue;

    const c = item.tube.center3D;
    const floorPt = cam.project([c[0], FLOOR_WORLD_Y + 6, c[2]]);
    if (!floorPt.visible) continue;
    const rad = clamp(270 * floorPt.scale, 150, 360);
    const alpha = clamp(poolAlphaBase * st.glow * masterVis, 0, 0.18);
    const poolY = Math.max(worldHorizonY + 52, floorPt.y + 44);

    ctx.save();
    ctx.translate(floorPt.x, poolY);
    ctx.scale(1, 0.30);
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, rad);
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
 * Radiant 4-point star specular flares (`✦`) on Gemini-chan's hairpins, collar star & heterochromatic eyes at lock!
 */
function drawPortraitIdentityStarGlints(ctx, cam, sculpture, tubeStates, t, beat, masterVis, lockFrac) {
  if (masterVis <= 0.05 || lockFrac < 0.25) return;
  const { anchors3D, tubes } = sculpture;

  // Measure live glow of eyes & stars
  let eyeLGlow = 0;
  let eyeRGlow = 0;
  let starGlow = 0;
  for (let i = 0; i < tubes.length; i++) {
    const r = tubes[i].role;
    const g = tubeStates[i].glow;
    if (r === 'eyeL' && g > eyeLGlow) eyeLGlow = g;
    if (r === 'eyeR' && g > eyeRGlow) eyeRGlow = g;
    if (r === 'star' && g > starGlow) starGlow = g;
  }

  const compBurst =
    (t >= 107.85 && t < 108.45 ? Math.exp(-(t - 107.85) / 0.24) * 0.9 : 0) +
    (t >= 108.32 && t < 109.10 ? Math.exp(-(t - 108.32) / 0.28) * 1.15 : 0);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (starGlow > 0.20) {
    const pBig = cam.project(anchors3D.bigStar);
    if (pBig.visible) {
      const tw = 0.65 + 0.35 * Math.sin(t * 5.2 + 0.4);
      const r = (18 + 8 * lockFrac + beat.pulse * 6 + compBurst * 14) * pBig.scale * (0.76 + 0.24 * tw);
      drawStarSpark(ctx, pBig.x, pBig.y, r, '#7CF6FF', clamp(0.58 * starGlow * lockFrac * masterVis, 0, 0.85), -0.14);
    }
    const pSmall = cam.project(anchors3D.smallStar);
    if (pSmall.visible) {
      const tw = 0.55 + 0.45 * Math.sin(t * 6.4 + 2.0);
      const r = (10 + 4 * lockFrac + compBurst * 6) * pSmall.scale * (0.72 + 0.28 * tw);
      drawStarSpark(ctx, pSmall.x, pSmall.y, r, '#B8FAFF', clamp(0.52 * starGlow * lockFrac * masterVis, 0, 0.78), 0.16);
    }
    const pChest = cam.project(anchors3D.chestStar);
    if (pChest.visible) {
      const tw = 0.60 + 0.40 * Math.sin(t * 4.6 + 1.1);
      const r = (12 + 5 * lockFrac + compBurst * 8) * pChest.scale * (0.75 + 0.25 * tw);
      drawStarSpark(ctx, pChest.x, pChest.y, r, '#88F6FF', clamp(0.55 * starGlow * lockFrac * masterVis, 0, 0.80), 0.0);
    }
  }

  if (eyeLGlow > 0.22) {
    const pL = cam.project(anchors3D.leftEye);
    if (pL.visible) {
      const tw = 0.65 + 0.35 * Math.sin(t * 4.8 + 1.2);
      const r = (9 + 5 * lockFrac + beat.pulse * 4 + compBurst * 10) * pL.scale * (0.78 + 0.22 * tw);
      drawStarSpark(ctx, pL.x, pL.y, r, '#FF5CB2', clamp(0.62 * eyeLGlow * lockFrac * masterVis, 0, 0.85), t * 0.22);
    }
  }
  if (eyeRGlow > 0.22) {
    const pR = cam.project(anchors3D.rightEye);
    if (pR.visible) {
      const tw = 0.65 + 0.35 * Math.sin(t * 4.8 - 1.2);
      const r = (7.5 + 4 * lockFrac + beat.pulse * 3 + compBurst * 8) * pR.scale * (0.78 + 0.22 * tw);
      drawStarSpark(ctx, pR.x, pR.y, r, '#FFC84A', clamp(0.46 * eyeRGlow * lockFrac * masterVis, 0, 0.70), -t * 0.22);
    }
  }

  ctx.restore();
}

/**
 * Suspended darkroom dust motes catching active 3D neon colors
 */
function drawMatrixDustMotes(ctx, w, h, t, totalGlow, beat, masterVis, lockFrac) {
  const power = clamp(totalGlow * 0.14, 0, 1.35) * masterVis;
  if (power <= 0.04) return;

  const colors = ['#FF3E9D', '#52F0FF', '#B574FF', '#FFC94A', '#EEF4FF'];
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
    const alpha = clamp(field * shimmer * power * (0.34 + 0.14 * lockFrac + beat.pulse * 0.18), 0, 0.65);
    const r = (1.2 + hash1D(i, 9551) * 2.0) * (0.85 + beat.pulse * 0.20);
    stampGlow(ctx, px, py, r * 2.3, col, alpha, false);
  }
  ctx.restore();
}

/**
 * Minimal cold engineering margin telemetry (<= 32% luminance, clean `0.0° [LOCK]` without `-0.0°`!)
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
  const loadMa = clamp((activeCount / Math.max(1, totalTubes)) * 28.5 + clamp(totalGlow * 0.08, 0, 3.5), 0, 32.0);
  const loadFrac = clamp(loadMa / 32.0, 0, 1);

  ctx.save();
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';

  // --- Left Margin Hardware Rail ---
  const lx = 42;
  let ly = 260;
  ctx.textAlign = 'left';

  ctx.fillStyle = rgba(neutralLabel, 0.38 * env);
  ctx.fillText(`MATRIX_BUS   12.0kV / ${totalTubes}CH`, lx, ly);
  ly += 20;
  ctx.fillStyle = rgba(violetCol, 0.48 * env);
  ctx.fillText('GAS_MIX      Ne-10 / Ar-Hg / Xe-Au', lx, ly);
  ly += 20;
  const countStr = `${String(activeCount).padStart(3, '0')}/${totalTubes}`;
  ctx.fillStyle = isLocked ? rgba(goldCol, 0.62 * env) : rgba(cyanCol, 0.54 * env);
  ctx.fillText(`ACTIVE_TUBES ${countStr}${isLocked ? '  [FULL]' : ''}`, lx, ly);
  ly += 24;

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
  ctx.fillText('Z_SPAN       [-465 .. +465 mm]', lx, ly);

  // --- Right Margin Anamorphic Optical Rail ---
  const rx = w - 42;
  let ry = 260;
  ctx.textAlign = 'right';

  const cleanYaw = Math.abs(camParams.yawDeg) < 0.05 ? 0 : camParams.yawDeg;
  const cleanPitch = Math.abs(camParams.pitchDeg) < 0.05 ? 0 : camParams.pitchDeg;
  const azStr = cleanYaw === 0 ? '0.0°' : `${cleanYaw > 0 ? '+' : ''}${cleanYaw.toFixed(1)}°`;
  const elStr = cleanPitch === 0 ? '0.0°' : `${cleanPitch > 0 ? '+' : ''}${cleanPitch.toFixed(1)}°`;
  const phaseTag =
    t < 103.72
      ? 'MODE         TRANCE // HV_ARC'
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
 */
export function renderNeonAnamorphicCatScene(ctx, state, options = {}) {
  const { w, h, t, beat, assets } = state;
  const {
    isOverlay = false,
    panP = 1.0,
    unlitVis = 1.0,
    rigVis = null,
    ambientSpill = 0.0,
    horizonY = 736,
  } = options;

  const sculpture = buildSculptureFromLineart(assets?.neon_cat_lineart || null);
  const { tubes, totalCount } = sculpture;
  const camParams = computeMatrixCameraParams(t, beat);
  const { states: tubeStates, activeCount, totalGlow } = computeAllTubeStates(t, beat, sculpture);

  const tailVis = 1 - smoothstep(110.88, 111.05, t);
  const masterVis = tailVis;
  const lockFrac = smoothstep(20.0, 0.4, Math.abs(camParams.yawDeg));

  // Seamless one-take spatial handoff across `95.60s – 96.75s`
  const slideX = (1 - panP) * 535;
  const slideY = -(1 - panP) * 54;
  const slideFocalMul = lerp(0.74, 1.0, panP);

  const cam = buildOrbitCamera(
    camParams.yawRad,
    camParams.pitchRad,
    camParams.rollRad,
    camParams.dist,
    camParams.focal * slideFocalMul,
    SIGN_CX + slideX + camParams.vibX,
    SIGN_CY + slideY + camParams.vibY
  );

  ctx.save();

  // 1. Pure Darkroom Studio Void (`#04040A`) when standalone
  if (!isOverlay) {
    ctx.fillStyle = '#04040A';
    ctx.fillRect(0, 0, w, h);
  }

  // Compute true dominant RGB color of currently lit neon tubes (zero static teal center fog!)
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

  // 2. Ultra-Velvety Darkroom Atmospheric Haze dynamically tinted to currently lit tubes
  if (totalGlow > 0.02 && masterVis > 0.01) {
    const hazePower = clamp(totalGlow * 0.016, 0, 0.105) * masterVis;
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

  // 3. Project all 3D lightning tubes & Painter-Sort back-to-front by camera-space depth `zCam`
  const projectedList = new Array(tubes.length);
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const pts3D = tube.pts3D;
    const projPts = new Array(pts3D.length);
    let sumZ = 0;
    let sumScale = 0;
    for (let k = 0; k < pts3D.length; k++) {
      const pr = cam.project(pts3D[k]);
      projPts[k] = pr;
      sumZ += pr.zCam;
      sumScale += pr.scale;
    }
    const invN = 1 / pts3D.length;
    projectedList[i] = {
      tube,
      projPts,
      avgZ: sumZ * invN,
      avgScale: sumScale * invN,
    };
  }
  projectedList.sort((a, b) => b.avgZ - a.avgZ);

  // 4. Shared Obsidian Studio Floor + Real 3D Perspective Lightning Reflections
  drawMatrixFloorReflections(
    ctx,
    w,
    h,
    horizonY,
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

  // 6. Smoked Borosilicate Dark-Glass Unlit Matrix + Electrode Boots
  const roomAmbient = clamp(ambientSpill + totalGlow * 0.04, 0, 1.2);
  const domHex = `#${domR.toString(16).padStart(2, '0')}${domG.toString(16).padStart(2, '0')}${domB.toString(16).padStart(2, '0')}`;
  const ambientCol = ambientSpill > 0.25 && totalGlow < 0.08 ? '#6CE8FF' : domHex;
  drawUnlitGlassMatrix(ctx, projectedList, tubeStates, effUnlitVis, roomAmbient, ambientCol, lockFrac);

  // 7. Blazing Active 3D Neon Lightning Tubes & Batched Razor-Crisp Anime Linework!
  //    - During scrambled trance / individual strike sweeps / cooling afterglow: render individually with HV bend sparks!
  //    - During multi-tube orbital convergence & 0.0° lock: batch steady tubes by gas color for 37x speed & ZERO muddy blobbing!
  const steadyBatches = { indigo: [], violet: [], rose: [], cyan: [], magenta: [], gold: [] };
  const steadyGlowSums = { indigo: 0, violet: 0, rose: 0, cyan: 0, magenta: 0, gold: 0 };
  const useBatching = activeCount > 10;

  for (let i = 0; i < projectedList.length; i++) {
    const item = projectedList[i];
    const st = tubeStates[item.tube.index];
    if (st.glow <= 0.012) continue;

    if (!useBatching || st.sweep < 0.99 || st.afterglow > 0.15 || st.spark > 0.10) {
      drawSingleLightningTube(ctx, item, st, cam, { isReflection: false, lockFrac });
    } else {
      const gk = item.tube.gas;
      steadyBatches[gk].push(item);
      steadyGlowSums[gk] += st.glow;
    }
  }

  if (useBatching) {
    // Draw in semantic z-priority order: hair/indigo -> ears/violet -> hands/rose -> stars/cyan -> eyes/magenta & gold on top!
    for (const gk of GAS_KEYS) {
      const list = steadyBatches[gk];
      if (list.length === 0) continue;
      const avgG = (steadyGlowSums[gk] / list.length) * masterVis;
      drawBatchedGasGroup(ctx, list, gk, avgG, lockFrac, false);
    }
  }

  // 8. Radiant 4-Point Star Flares (`✦`) on Gemini Hairpins, Collar Star & Heterochromatic Eyes
  drawPortraitIdentityStarGlints(ctx, cam, sculpture, tubeStates, t, beat, masterVis, lockFrac);

  // 9. Suspended Darkroom Dust Motes
  if (!isOverlay || t >= 96.25) {
    drawMatrixDustMotes(ctx, w, h, t, totalGlow, beat, masterVis, lockFrac);
  }

  // 10. Minimal Cold Engineering Margin Telemetry
  drawMatrixHardwareTelemetry(ctx, w, h, t, camParams, activeCount, totalCount, totalGlow);

  ctx.restore();
}
