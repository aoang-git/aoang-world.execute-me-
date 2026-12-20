/**
 * V5.2 Scene 5B (`01:36.25 – 01:51.05`, Act V):
 * "Oh switch my role to S to M / So we can enter the trance, the trance /
 *  If I can feel your VIBRATIONS / Then I can finally be COMPLETION"
 *
 * 3D Anamorphic Neon Lightning Sculpture × "只缘身在此山中" Ultra-Close Inside-The-Matrix Cinematography:
 * - Lives inside the EXACT SAME `#04040A` pure jet-black darkroom studio as Scene 5A (`neonGenderSwitch.js`),
 *   entered via a seamless **Forward Dolly Plunge (`95.90s – 96.70s`)** straight past the darkened figures!
 * - **Zero Venetian Blinds**: Unlit tubes stay hidden in velvety obsidian darkness (`#04040A`) — blazing
 *   giant neon lightning bolts rip dramatically out of pure blackness and reflect on the glossy floor below.
 * - **Exact 3D Radial-Z Parallax + Near-Plane Segment Clipping (`zNear = 70`)**:
 *   All 143 canonical anime line-art strokes (`neon_cat_lineart.json`) are unprojected along exact Sweet-Spot
 *   rays across `Z ∈ [-465, +465]` with multi-directional archetypes (steep diagonal beams + jagged Tesla bolts).
 * - **"只缘身在此山中" (`96.28s – 103.65s`)**: Camera plunges ultra-close INSIDE the sculpture (`dist: 480–560`)
 *   with wildly varying 3D yaw, pitch, roll & drift so 1–2 lit bolts slash edge-to-edge (65%–95% of screen!)
 *   at completely different angles every beat.
 * - **Grand Pullback (`103.72s – 106.85s`)**: Pulls smoothly out of the neon forest (`dist: 485 → 1360`,
 *   unwinding yaw/pitch/roll → `0.0°`) with restrained rhythmic flickering so the portrait stays unspoiled!
 * - **Patient 4-Stage Ordered Reveal AFTER `0.0°` Lock (`106.85s – 111.05s`)**:
 *   1. `106.90–107.68s`: Clockwise outer silhouette contour sweep (ears, ahoge, twin buns, outer flowing hair).
 *   2. `107.68–108.28s`: Flowing inner bangs, rose chin-cupping hands, cheek blushes (`///`) & sweet smile.
 *   3. `108.32s → 108.62s → 108.92s`: Core identity colors strike sequentially — Diamond-Cyan Gemini `✦` Stars
 *      → Electric Magenta `#FF3E9D` Left Eye → Warm Radiant Gold `#FFC640` Right Eye (`143/143 [FULL]`)!
 *   4. `108.92–111.05s`: Radiant full anime neon portrait hold above wild scrambled 3D lightning floor reflection.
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
import {
  createHallCamera,
  drawArchitecturalDarkCorridor,
} from './darkCorridorHall.js';

// Exact Sweet-Spot projection constants (guaranteed 1:1 exact pixel reconstruction at yaw=0, pitch=0, roll=0)
export const SWEET_DIST = 1360;
export const BASE_FOCAL = 1080;
export const SIGN_CX = 960;
export const SIGN_CY = 444;
const PORTRAIT_HALF_SCALE = 256; // Maps normalized [-1, +1] -> 512×512px hero portrait (y: 188..700)
const FLOOR_WORLD_Y = 368;       // Projects cleanly to y ≈ 736 at Z=0, matching Scene 5A worldHorizonY=736!
const Z_NEAR_CLIP = 70;          // Exact 3D camera-space near clipping plane for ultra-close inside-sculpture shots!

export const GAS_KEYS = Object.freeze(['indigo', 'violet', 'rose', 'cyan', 'magenta', 'gold']);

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

function createOffscreenCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Resample a 2D polyline to evenly spaced arc-length vertices so every tube supports crisp 3D lightning Z-bends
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

// --- Exact 3D Orbiting Camera Math + Safe Near-Plane Clipping (`zNear = 70`) ---

export function buildOrbitCamera(yawRad, pitchRad, rollRad, dist, focal, cx, cy, targetX = 0, targetY = 0, targetZ = 0) {
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const camX = targetX + dist * sinY * cosP;
  const camY = targetY - dist * sinP;
  const camZ = targetZ + dist * cosY * cosP;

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

  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const rx = rx0 * cosR + dx0 * sinR;
  const ry = ry0 * cosR + dy0 * sinR;
  const rz = rz0 * cosR + dz0 * sinR;
  const dx = -rx0 * sinR + dx0 * cosR;
  const dy = -ry0 * sinR + dy0 * cosR;
  const dz = -rz0 * sinR + dz0 * cosR;

  const toCamSpace = (pt) => {
    const vx = pt[0] - camX;
    const vy = pt[1] - camY;
    const vz = pt[2] - camZ;
    return {
      x: vx * rx + vy * ry + vz * rz,
      y: vx * dx + vy * dy + vz * dz,
      z: vx * fx + vy * fy + vz * fz,
    };
  };

  const projectCamPt = (c) => {
    const scale = focal / c.z;
    return {
      x: cx + c.x * scale,
      y: cy + c.y * scale,
      zCam: c.z,
      scale,
      visible: true,
    };
  };

  return {
    camX,
    camY,
    camZ,
    focal,
    cx,
    cy,
    toCamSpace,
    projectCamPt,
    project(pt) {
      const c = toCamSpace(pt);
      if (c.z < Z_NEAR_CLIP) {
        return { x: 0, y: 0, zCam: c.z, scale: 0, visible: false };
      }
      return projectCamPt(c);
    },
    /**
     * Exact 3D near-plane polyline clipper (`z >= Z_NEAR_CLIP`), returning 0..N clean clipped screen-space runs!
     * Guarantees ZERO projection spikes even when neon bolts fly right past the ultra-close camera lens!
     */
    projectClippedPolyline(pts3D, sweepFrac = 1) {
      const n = pts3D.length;
      if (n < 2 || sweepFrac <= 0.005) return { runs: [], avgZ: 9999, avgScale: 1, tip: null };

      // Build active swept world-space vertices
      const maxFloat = (n - 1) * clamp(sweepFrac, 0, 1);
      const fullIdx = Math.floor(maxFloat);
      const rem = maxFloat - fullIdx;
      const camPts = [];
      for (let i = 0; i <= fullIdx; i++) {
        camPts.push(toCamSpace(pts3D[i]));
      }
      if (rem > 1e-3 && fullIdx < n - 1) {
        const a = pts3D[fullIdx];
        const b = pts3D[fullIdx + 1];
        camPts.push(toCamSpace([lerp(a[0], b[0], rem), lerp(a[1], b[1], rem), lerp(a[2], b[2], rem)]));
      }

      const runs = [];
      let curRun = null;
      let sumZ = 0;
      let sumScale = 0;
      let cnt = 0;

      const pushProj = (cp) => {
        const pr = projectCamPt(cp);
        if (!curRun) {
          curRun = [];
          runs.push(curRun);
        }
        curRun.push(pr);
        sumZ += pr.zCam;
        sumScale += pr.scale;
        cnt++;
        return pr;
      };

      const m = camPts.length;
      for (let i = 0; i < m - 1; i++) {
        const a = camPts[i];
        const b = camPts[i + 1];
        const aIn = a.z >= Z_NEAR_CLIP;
        const bIn = b.z >= Z_NEAR_CLIP;

        if (aIn && bIn) {
          if (!curRun) pushProj(a);
          pushProj(b);
        } else if (aIn && !bIn) {
          if (!curRun) pushProj(a);
          const f = (Z_NEAR_CLIP - a.z) / (b.z - a.z);
          pushProj({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: Z_NEAR_CLIP });
          curRun = null;
        } else if (!aIn && bIn) {
          const f = (Z_NEAR_CLIP - a.z) / (b.z - a.z);
          curRun = null;
          pushProj({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: Z_NEAR_CLIP });
          pushProj(b);
        } else {
          curRun = null;
        }
      }

      const lastCam = camPts[m - 1];
      const tip = lastCam.z >= Z_NEAR_CLIP ? projectCamPt(lastCam) : null;
      return {
        runs: runs.filter((r) => r.length >= 2),
        avgZ: cnt > 0 ? sumZ / cnt : 9999,
        avgScale: cnt > 0 ? sumScale / cnt : 1,
        tip,
      };
    },
  };
}

/**
 * Catmull-Rom 1D cubic spline evaluation (`p0, p1, p2, p3` at `u in [0,1]`)
 */
function catmullRom1D(p0, p1, p2, p3, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

// One continuous C²-smooth 3D flight spline (`96.18s – 107.25s`):
// ZERO stop-start velocity zeros, ZERO windshield-wiper back-and-forth reversal!
// Sweeps in one grand unidirectional corkscrew arc (`-116° -> +36°`) across the neon chandelier,
// then spirals cleanly back out to exact `0.0°` (`SWEET_DIST`) by `107.25s`!
const FLIGHT_SPLINE = Object.freeze([
  // [t, yawDeg, pitchDeg, rollDeg, dist, tx, ty, tz]
  [96.18, -116.0, -20.0, 22.0, 740, -10, -8, 18],
  [97.80, -90.0, -13.0, 18.0, 485, -18, -16, 28],
  [99.50, -52.0, 8.5, 9.5, 442, 10, 14, -24],
  [101.20, -4.0, 15.0, -11.0, 462, 18, 16, -32],
  [102.95, 34.0, -7.0, -20.0, 498, -12, -12, 22],
  [104.45, 20.0, -3.6, -7.5, 920, -5, -4, 6],
  [105.60, 4.2, -0.7, -1.4, 1280, -0.8, -0.8, 0.8],
  [106.35, 0.0, 0.0, 0.0, SWEET_DIST, 0, 0, 0],
]);

function evalFlightSpline(t) {
  const n = FLIGHT_SPLINE.length;
  if (t <= FLIGHT_SPLINE[0][0]) return FLIGHT_SPLINE[0];
  if (t >= FLIGHT_SPLINE[n - 1][0]) return FLIGHT_SPLINE[n - 1];

  // Find segment index `i` such that knot[i].t <= t <= knot[i+1].t
  let i = 0;
  for (let k = 0; k < n - 1; k++) {
    if (t >= FLIGHT_SPLINE[k][0] && t <= FLIGHT_SPLINE[k + 1][0]) {
      i = k;
      break;
    }
  }
  const k0 = FLIGHT_SPLINE[Math.max(0, i - 1)];
  const k1 = FLIGHT_SPLINE[i];
  const k2 = FLIGHT_SPLINE[i + 1];
  const k3 = FLIGHT_SPLINE[Math.min(n - 1, i + 2)];

  const segDur = Math.max(1e-4, k2[0] - k1[0]);
  let u = clamp((t - k1[0]) / segDur, 0, 1);
  // Gentle underdamped landing ease ONLY on final arrival segment (`106.20 -> 107.25s`)
  if (i === n - 2) {
    u = 1 - Math.pow(1 - u, 2.15);
  }

  const out = [t];
  for (let c = 1; c < 8; c++) {
    out.push(catmullRom1D(k0[c], k1[c], k2[c], k3[c], u));
  }
  return out;
}

/**
 * V6.2 Cinematography Camera Choreography (`96.18s – 111.05s`):
 * - `96.18 – 107.25s`: Single continuous C² Catmull-Rom 3D flight spline (ZERO stop-start, ZERO oscillation!)
 * - `105.98 – 106.40s` ("VIBRATIONS"): Resonant phosphor vibration hum right as outer silhouette closes!
 * - `107.25 – 111.05s` ("Then I can ... COMPLETION"): Exact `0.0°` collinear lock with living focal push-in &
 *   exact beat-locked punch on `109.15s` ("COMPLETION") + `0.25s` pre-5C anticipation tighten!
 */
function computeMatrixCameraParams(t, beat) {
  let yawDeg = 0.0;
  let pitchDeg = 0.0;
  let rollDeg = 0.0;
  let dist = SWEET_DIST;
  let targetX = 0;
  let targetY = 0;
  let targetZ = 0;
  let focal = BASE_FOCAL;
  let vibX = 0;
  let vibY = 0;

  if (t < 106.35) {
    // Subtle 130 BPM speed-ramp modulation along spline time (keeps velocity > 0 everywhere, adds musical momentum!)
    const barWave = Math.sin(((t - 96.25) / 1.84615) * TAU) * 0.072 * (1 - smoothstep(104.2, 106.1, t));
    const tSpline = clamp(t + barWave, FLIGHT_SPLINE[0][0], FLIGHT_SPLINE[FLIGHT_SPLINE.length - 1][0]);
    const sample = evalFlightSpline(tSpline);
    yawDeg = sample[1];
    pitchDeg = sample[2];
    rollDeg = sample[3];
    dist = sample[4];
    targetX = sample[5];
    targetY = sample[6];
    targetZ = sample[7];

    // Resonant vibration hum right on "VIBRATIONS" (`105.98s`) & Chorus 2 kicks (`103.68, 104.60, 105.32, 106.00`)
    const vibKicks = [103.68, 104.60, 105.32, 106.00];
    let vibEnv = 0;
    for (let i = 0; i < vibKicks.length; i++) {
      const dt = t - vibKicks[i];
      if (dt >= 0 && dt < 0.34) {
        const weight = i === 3 ? 1.45 : 0.9;
        vibEnv = Math.max(vibEnv, Math.exp(-dt / 0.11) * weight);
      }
    }
    const damp = 1 - smoothstep(106.05, 106.35, t);
    vibX = Math.sin(t * 78.0) * 1.4 * vibEnv * damp;
    vibY = Math.cos(t * 92.0) * 1.1 * vibEnv * damp;
  } else {
    // 106.35s – 111.05s: Exact `0.0°` collinear alignment with living hypnotic push-in & COMPLETION climax punch!
    yawDeg = 0.0;
    pitchDeg = 0.0;
    const holdP = clamp((t - 106.35) / (111.05 - 106.35), 0, 1);
    const pushCurve = easeInOutCubic(holdP);
    rollDeg = Math.sin(holdP * Math.PI) * 0.45 * Math.sin(holdP * Math.PI * 1.5);
    dist = SWEET_DIST;
    targetX = 0;
    targetY = 0;
    targetZ = 0;

    // Beat-locked focal pulses: 106.35 (lock), 107.30 ("Then I can"), 108.22 ("then I can"), 109.15 ("COMPLETION!"), 109.80
    const compPunch =
      (t >= 106.35 ? Math.exp(-(t - 106.35) / 0.24) * 9 : 0) +
      (t >= 107.30 ? Math.exp(-(t - 107.30) / 0.22) * 8 : 0) +
      (t >= 108.22 ? Math.exp(-(t - 108.22) / 0.22) * 10 : 0) +
      (t >= 109.15 ? Math.exp(-(t - 109.15) / 0.28) * 18 : 0) +
      (t >= 109.80 ? Math.exp(-(t - 109.80) / 0.24) * 11 : 0) +
      (t >= 109.15 ? beat.pulse * 4.5 : 0);
    const preTripTighten = smoothstep(110.78, 111.05, t) * 18;
    focal = BASE_FOCAL * lerp(1.0, 1.064, pushCurve) + compPunch + preTripTighten;
  }

  return {
    yawDeg,
    pitchDeg,
    rollDeg,
    yawRad: (yawDeg * Math.PI) / 180,
    pitchRad: (pitchDeg * Math.PI) / 180,
    rollRad: (rollDeg * Math.PI) / 180,
    dist,
    targetX,
    targetY,
    targetZ,
    focal,
    vibX,
    vibY,
    isLocked: t >= 106.30 && Math.abs(yawDeg) < 0.25 && Math.abs(pitchDeg) < 0.25,
  };
}

/**
 * Evaluate how dramatically a candidate 3D tube frames inside the 1920x1080 viewport at a specific timestamp
 * (Used ONCE at build time so every single Trance beat deterministically lights GIANT edge-to-edge criss-crossing bolts!)
 */
function measureTubeScreenFraming(tube, cam) {
  const { runs } = cam.projectClippedPolyline(tube.pts3D, 1);
  if (runs.length === 0) return { score: -1, screenSpan: 0, angle: 0 };

  let bestSpan = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let inViewPts = 0;
  let totalPts = 0;
  let mainDx = 1;
  let mainDy = 0;

  for (const run of runs) {
    const p0 = run[0];
    const p1 = run[run.length - 1];
    const span = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (span > bestSpan) {
      bestSpan = span;
      mainDx = p1.x - p0.x;
      mainDy = p1.y - p0.y;
    }
    for (const p of run) {
      totalPts++;
      if (p.x >= 40 && p.x <= 1880 && p.y >= 55 && p.y <= 920) {
        inViewPts++;
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
    }
  }

  if (inViewPts < 3 || !Number.isFinite(minX)) return { score: -1, screenSpan: 0, angle: 0 };
  const visSpan = Math.hypot(maxX - minX, maxY - minY);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const centerDist = Math.hypot((cx - 960) / 760, (cy - 470) / 380);
  const inFrac = inViewPts / Math.max(1, totalPts);
  const angle = Math.atan2(mainDy, mainDx);

  // Strongly reward giant bolts filling 60%–95% of viewport (visSpan ~ 950–1750px) passing cleanly through center!
  const spanScore = visSpan >= 720 ? Math.min(visSpan, 1780) / 1400 : visSpan / 1800;
  const centerScore = Math.max(0.05, 1.15 - centerDist * 0.65);
  const score = spanScore * centerScore * (0.45 + 0.55 * inFrac);
  return { score, screenSpan: visSpan, angle };
}

/**
 * Build deterministic 3D Radial-Z Lightning Sculpture + Camera-Aware Giant Trance Cues + 4-Stage Lock Schedule
 */
export function buildSculptureFromLineart(lineart) {
  if (lineart && builtSculptureCache.has(lineart)) {
    return builtSculptureCache.get(lineart);
  }
  if (!lineart && fallbackSculpture) {
    return fallbackSculpture;
  }

  const rawStrokes = lineart && Array.isArray(lineart.strokes) && lineart.strokes.length > 0
    ? lineart.strokes
    : [
        { id: 'fallback_earL', gas: 'violet', role: 'ear', lw: 1.0, arcPx: 140, pts: [[-0.6, -0.2], [-0.68, -0.85], [-0.2, -0.55]] },
        { id: 'fallback_earR', gas: 'violet', role: 'ear', lw: 1.0, arcPx: 140, pts: [[0.2, -0.55], [0.68, -0.85], [0.6, -0.2]] },
        { id: 'fallback_eyeL', gas: 'magenta', role: 'eyeL', lw: 1.1, arcPx: 90, pts: [[-0.4, 0.0], [-0.28, -0.1], [-0.14, 0.0]] },
        { id: 'fallback_eyeR', gas: 'gold', role: 'eyeR', lw: 1.1, arcPx: 90, pts: [[0.14, 0.0], [0.28, -0.1], [0.4, 0.0]] },
      ];

  const totalCount = rawStrokes.length;

  // 1. Build exact 3D Radial-Z Lightning Tubes across 3 criss-crossing directional archetypes
  const tubes = rawStrokes.map((st, idx) => {
    const gas = GAS_PALETTES[st.gas] ? st.gas : 'violet';
    const pal = GAS_PALETTES[gas];
    const scaled2D = st.pts.map(([nx, ny]) => [nx * PORTRAIT_HALF_SCALE, ny * PORTRAIT_HALF_SCALE]);

    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    let sumNormU = 0;
    let sumNormV = 0;
    for (let i = 0; i < st.pts.length; i++) {
      sumNormU += st.pts[i][0];
      sumNormV += st.pts[i][1];
      const [u, v] = scaled2D[i];
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const meanNormU = sumNormU / st.pts.length;
    const meanNormV = sumNormV / st.pts.length;
    const spanV = maxV - minV;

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

    const dir = idx % 2 === 0 ? 1 : -1;
    let archetype = 'B';
    let knots;
    if (spanV >= 52 && h7 < 0.58) {
      // Archetype A: Steep ±45°..±80° criss-crossing diagonal & vertical-slashing beam
      archetype = 'A';
      const zMid = lerp(-290, 290, h0);
      const halfDz = lerp(95, 250, h1);
      const zS = clamp(zMid - dir * halfDz, -460, 460);
      const zE = clamp(zMid + dir * halfDz, -460, 460);
      const sMid = lerp(0.36, 0.64, h2);
      const kink = (h3 > 0.5 ? 1 : -1) * lerp(110, 220, h4);
      knots = [
        [0, zS],
        [sMid, clamp(lerp(zS, zE, sMid) + kink, -465, 465)],
        [1, zE],
      ];
    } else if (h7 < 0.85 || spanV < 42) {
      // Archetype B: Sharp 3-to-4-elbow Jagged Tesla Lightning Arc (`|ΔZ| = 540..860`)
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
      // Archetype C: Cross-slashing long diagonal spear
      archetype = 'C';
      const zS = dir * lerp(-450, -200, h0);
      const zE = dir * lerp(200, 450, h1);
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

    const evalLightningZ = (s) => {
      for (let k = 0; k < knots.length - 1; k++) {
        if (s <= knots[k + 1][0] || k === knots.length - 2) {
          const frac = clamp((s - knots[k][0]) / Math.max(1e-4, knots[k + 1][0] - knots[k][0]), 0, 1);
          return lerp(knots[k][1], knots[k + 1][1], frac);
        }
      }
      return knots[knots.length - 1][1];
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
      // EXACT PERSPECTIVE UNPROJECTION along Sweet-Spot ray!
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

    // --- 2. V6.2 Real-Audio Beat-Locked 3-Stage Reveal:
    //   - Stage 1 (`104.55s – 106.02s`): Clockwise outer cat-ear & hair silhouette sweeps closed EXACT on `106.00s` ("VIBRATIONS"!)
    //   - Stage 2A (`107.30s`): Inner hair bangs & face contour ignite on first "Then I can" right as camera locks at 0.0°!
    //   - Stage 2B (`108.22s`): Hands, blush, smile & collar ignite on second "then I can"!
    //   - Stage 3  (`109.15s`): Heterochromatic Magenta/Gold eyes + diamond-cyan ✦ stars ignite in full glory on "COMPLETION!!" ---
    const role = st.role || 'hair';
    const normRadius = Math.hypot(meanNormU, meanNormV);
    const cwAngle = ((Math.atan2(meanNormV, meanNormU) + Math.PI * 0.5) % TAU + TAU) % TAU;
    const cwFrac = cwAngle / TAU;

    let revealStart = 109.15;
    let revealStage = 3;

    if (role === 'ear' || (role === 'hair' && (normRadius >= 0.54 || meanNormV < -0.44 || Math.abs(meanNormU) > 0.44))) {
      // Stage 1 — finishes closing cleanly right on 106.00s "VIBRATIONS"!
      revealStage = 1;
      revealStart = lerp(104.55, 106.02, cwFrac);
    } else if (role === 'star' || role === 'eyeL' || role === 'eyeR') {
      // Stage 3 — Heterochromatic eyes & ✦ star hairpins snap ON right on 109.15s "COMPLETION!!"
      revealStage = 3;
      revealStart = 109.15 + hash1D(idx, 907) * 0.022;
    } else if (role === 'hair' || meanNormV < 0.05) {
      // Stage 2A — Inner bangs & upper face contour ignite on 107.30s ("Then I can")
      revealStage = 2;
      revealStart = 107.30 + hash1D(idx, 821) * 0.18;
    } else {
      // Stage 2B — Chin-in-hands, blush, smile & collar ignite on 108.22s ("then I can")
      revealStage = 2;
      revealStart = 108.22 + hash1D(idx, 883) * 0.16;
    }

    return {
      index: idx,
      id: st.id,
      gas,
      palette: pal,
      role,
      lw: st.lw || 0.96,
      arcPx: st.arcPx || 40,
      archetype,
      revealStage,
      revealStart,
      pts3D,
      refl3D,
      center3D: [sumX / n, sumY / n, sumZ / n],
      bend3D,
    };
  });

  // --- 3. Deterministic Camera-Aware Giant Edge-to-Edge Cue Selector (`96.28s – 106.75s`) ---
  // Evaluates the EXACT live ultra-close 3D camera at every beat cue so every lit lightning bolt
  // slashes cleanly across 65%–95% of the screen at strongly contrasting angles!
  const cueSpecs = [
    // Phase 1: Ultra-Close Inside-The-Mountain Giant Lightning Trance (`96.08s – 103.65s`)
    { start: 96.08, end: 97.02, gases: ['cyan', 'violet'] },         // First giant strike peeks behind parting 5A figures (zero blackout!)
    { start: 97.00, end: 97.46, gases: ['magenta'] },
    { start: 97.47, end: 97.96, gases: ['magenta', 'gold'] },        // 97.50s audit: giant worm's-eye magenta + gold X!
    { start: 97.93, end: 98.54, gases: ['cyan', 'rose'] },
    { start: 98.52, end: 99.28, gases: ['indigo', 'magenta'] },      // 98.60s audit: cross-plunge roll inversion!
    { start: 99.32, end: 99.96, gases: ['violet', 'cyan'] },
    { start: 100.00, end: 100.64, gases: ['gold', 'cyan'] },         // 100.05s audit: steep inverted gold + cyan!
    { start: 100.62, end: 101.20, gases: ['rose', 'violet'] },
    { start: 101.18, end: 101.66, gases: ['magenta', 'indigo'] },
    { start: 101.65, end: 102.12, gases: ['violet', 'gold'] },
    { start: 102.10, end: 102.60, gases: ['magenta', 'cyan', 'gold'] }, // 102.20s audit: 3-bolt trance climax!
    { start: 102.58, end: 103.02, gases: ['indigo', 'rose'] },
    { start: 103.00, end: 103.40, gases: ['cyan', 'magenta'] },
    { start: 103.38, end: 103.72, gases: ['violet', 'gold'] },

    // Phase 2 Launch (`103.72s – 104.70s`): Brief pullback spark handoff before the moving outer silhouette takes over at `104.60s`!
    { start: 103.72, end: 104.58, gases: ['cyan', 'violet', 'magenta', 'indigo'] },
    { start: 104.30, end: 104.72, gases: ['violet', 'indigo'] },
  ];

  const recentUsed = new Map();
  const tranceCues = cueSpecs.map((spec, cIdx) => {
    const tSample = spec.start + Math.min(0.24, (spec.end - spec.start) * 0.45);
    const cp = computeMatrixCameraParams(tSample, { pulse: 0 });
    const cam = buildOrbitCamera(
      cp.yawRad,
      cp.pitchRad,
      cp.rollRad,
      cp.dist,
      cp.focal,
      SIGN_CX,
      SIGN_CY,
      cp.targetX,
      cp.targetY,
      cp.targetZ
    );

    const chosen = [];
    const chosenAngles = [];
    for (let gIdx = 0; gIdx < spec.gases.length; gIdx++) {
      const wantGas = spec.gases[gIdx];
      let bestIdx = -1;
      let bestScore = -1;
      let bestAngle = 0;

      for (let i = 0; i < tubes.length; i++) {
        if (chosen.includes(i)) continue;
        const tb = tubes[i];
        // Strictly match desired gas color (or fallback if none visible)
        if (tb.gas !== wantGas) continue;

        const m = measureTubeScreenFraming(tb, cam);
        if (m.score <= 0) continue;

        // Avoid repeating the exact same tube on adjacent cues
        const lastCue = recentUsed.get(i);
        const repeatPen = lastCue !== undefined && cIdx - lastCue <= 2 ? 0.28 : 1.0;

        // Strongly reward dramatic angular criss-crossing vs already-picked bolts in this cue!
        let angleBonus = 1.0;
        for (const prevA of chosenAngles) {
          let diff = Math.abs(m.angle - prevA) % Math.PI;
          if (diff > Math.PI * 0.5) diff = Math.PI - diff;
          // 0° diff => 0.45x penalty; 45°–90° criss-cross => 1.55x bonus!
          angleBonus *= lerp(0.42, 1.58, clamp(diff / (Math.PI * 0.42), 0, 1));
        }

        const totalScore = m.score * repeatPen * angleBonus;
        if (totalScore > bestScore) {
          bestScore = totalScore;
          bestIdx = i;
          bestAngle = m.angle;
        }
      }

      // Fallback across all gases if no tube of wantGas was inside frustum
      if (bestIdx < 0) {
        for (let i = 0; i < tubes.length; i++) {
          if (chosen.includes(i)) continue;
          const m = measureTubeScreenFraming(tubes[i], cam);
          if (m.score > bestScore) {
            bestScore = m.score;
            bestIdx = i;
            bestAngle = m.angle;
          }
        }
      }

      if (bestIdx >= 0) {
        chosen.push(bestIdx);
        chosenAngles.push(bestAngle);
        recentUsed.set(bestIdx, cIdx);
      }
    }

    return { start: spec.start, end: spec.end, indices: chosen };
  });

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
 * Authentic HV neon gas-discharge power envelope (ballast strike flicker + fast lightning plasma sweep + 0.24s afterglow)
 */
function evalPulseEnvelope(t, tStart, tEnd, seed, hum, beatPulse) {
  if (t < tStart) return null;

  if (t >= tEnd) {
    const dtOff = t - tEnd;
    if (dtOff > 0.32) return null;
    const decay = Math.exp(-dtOff / 0.085);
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

  if (dt < 0.032) {
    glow = 1.18;
    sweep = clamp(dt / 0.044, 0.34, 0.78);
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

  // Zero fade-out at 111.05s -> seamless handoff into Scene 5C! Only a subtle 12% pre-trip voltage sag right before 111.05s.
  const preTripSag = 1 - smoothstep(110.84, 111.03, t) * 0.12;
  const tailFade = preTripSag;
  const compSurge =
    (t >= 106.00 && t < 106.55 ? Math.exp(-(t - 106.00) / 0.22) * 0.20 : 0) +
    (t >= 107.30 && t < 107.85 ? Math.exp(-(t - 107.30) / 0.20) * 0.14 : 0) +
    (t >= 108.22 && t < 108.75 ? Math.exp(-(t - 108.22) / 0.20) * 0.16 : 0) +
    (t >= 109.15 && t < 109.85 ? Math.exp(-(t - 109.15) / 0.28) * 0.30 : 0) +
    (t >= 109.80 && t < 110.35 ? Math.exp(-(t - 109.80) / 0.22) * 0.16 : 0);

  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const hum = 0.965 + 0.035 * Math.sin(t * 242.0 + i * 1.13);
    let best = { glow: 0, sweep: 1, spark: 0, afterglow: 0, active: false };

    // Phase 1 & Early Pullback (`96.05s – 105.10s`): Trance giant lightning & pullback launch handoff
    if (t >= 96.05 && t < 105.15) {
      const cues = tubeTranceCues[i];
      for (let c = 0; c < cues.length; c++) {
        const cue = cues[c];
        if (t < cue.start || t > cue.end + 0.34) continue;
        const env = evalPulseEnvelope(t, cue.start, cue.end, i + c, hum, beat.pulse);
        if (env && env.glow > best.glow) best = env;
      }
    }

    // Phase 2B & 3 (`104.60s – 111.05s`): Moving Outer Silhouette Sweep -> Poised Pause -> 107.85s Instant Full-Detail Flash!
    if (t >= tube.revealStart) {
      const env = evalPulseEnvelope(t, tube.revealStart, 111.08, i * 3 + 7, hum, beat.pulse);
      if (env && env.glow >= best.glow) best = env;
    }

    if (best.glow > 0.005) {
      const roleBoost =
        tube.role === 'blush'
          ? 0.72
          : tube.role === 'eyeR'
            ? (t >= 109.15 ? 0.96 : 1.0)
            : t >= 109.15 && (tube.role === 'eyeL' || tube.role === 'star')
              ? 1.15
              : 1.0;
      best.glow = clamp((best.glow + (best.active ? compSurge : 0)) * roleBoost * tailFade, 0, 1.38);
      if (best.active && best.glow > 0.05) activeCount++;
      totalGlow += best.glow;
    }

    states[i] = best;
  }

  return { states, activeCount, totalGlow };
}

// --- Cinema-Grade 3D Lightning & Anime Neon Rendering Helpers ---

function appendClippedRunsToPath(ctx, runs) {
  for (let r = 0; r < runs.length; r++) {
    const pts = runs[r];
    if (pts.length < 2) continue;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  }
}

/**
 * Draw one giant high-voltage lightning neon tube (used during inside-the-mountain Trance, Pullback, and Stage-1/2/3 strikes!)
 */
function drawSingleLightningTube(ctx, tube, clipped, st, cam, options = {}) {
  const { isReflection = false, lockFrac = 0, closeBoost = 0 } = options;
  const { runs, avgScale, tip } = clipped;
  if (runs.length === 0 || st.glow <= 0.012) return;

  const pal = tube.palette;
  const { glow, sweep, spark, afterglow } = st;
  const depthScale = clamp(avgScale * (0.96 + closeBoost * 0.24), 0.74, 1.68);
  // Bold powerful electric lightning bolts when ultra-close -> sleek razor-crisp anime linework at 0.0° lock!
  const widthMode = lerp(1.26, 0.64, lockFrac);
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
        { lw: 11.0 * wMul, blur: 26, sCol: activeBloom, col: activeBloom, a: 0.14 * g },
        { lw: 6.4 * wMul, blur: 13, sCol: activePrimary, col: activePrimary, a: 0.24 * g },
        { lw: 3.3 * wMul, blur: 4, sCol: activePrimary, col: pal.body, a: 0.38 * g },
      ]
    : [
        { lw: 15.0 * wMul, blur: 48, sCol: activeBloom, col: activeBloom, a: 0.18 * g },
        { lw: 9.0 * wMul, blur: 24, sCol: activePrimary, col: activePrimary, a: 0.34 * g },
        { lw: 5.2 * wMul, blur: 10, sCol: activePrimary, col: pal.body, a: 0.60 * g },
        { lw: 3.6 * wMul, blur: 3, sCol: activePrimary, col: activePrimary, a: 0.94 * Math.min(1.08, g) },
        { lw: 1.75 * wMul, blur: 2, sCol: pal.core, col: pal.core, a: 0.98 * Math.min(1.12, g * (coolShift ? 0.45 : 1.0)) },
      ];

  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    ctx.shadowBlur = L.blur;
    ctx.shadowColor = rgba(L.sCol, clamp(L.a * 1.36, 0, 0.96));
    ctx.strokeStyle = rgba(L.col, clamp(L.a, 0, 1));
    ctx.lineWidth = L.lw;
    ctx.beginPath();
    appendClippedRunsToPath(ctx, runs);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  if (!isReflection && tip && sweep > 0.05 && sweep < 0.98) {
    stampGlow(ctx, tip.x, tip.y, 20 * clamp(tip.scale, 0.8, 1.5), pal.core, 0.92 * g, true);
    drawStarSpark(ctx, tip.x, tip.y, 17 * clamp(tip.scale, 0.8, 1.5), pal.core, 0.84 * g, 0.4);
  }

  // Crackling high-voltage ionization sparks at visible lightning elbows on strike frames!
  if (!isReflection && spark > 0.15 && lockFrac < 0.65) {
    const sparkScale = (1 - lockFrac) * spark;
    for (let bi = 0; bi < tube.bend3D.length; bi++) {
      const bp = cam.project(tube.bend3D[bi]);
      if (bp.visible && bp.x > -40 && bp.x < 1960 && bp.y > -40 && bp.y < 1120) {
        drawStarSpark(ctx, bp.x, bp.y, (13 + 13 * sparkScale) * clamp(bp.scale, 0.7, 1.5), pal.core, sparkScale * 0.86, tube.index + bi * 1.1);
      }
    }
  }

  ctx.restore();
}

/**
 * Draw batched steady-lit tubes grouped by gas color (37x faster & ZERO muddy intersections at 0.0° lock!)
 */
export function drawBatchedGasGroup(ctx, runLists, gasKey, avgGlow, lockFrac, isReflection = false) {
  if (runLists.length === 0 || avgGlow <= 0.015) return;
  const pal = GAS_PALETTES[gasKey];
  const g = clamp(avgGlow, 0, 1.32);

  // Perceptual luminance balance at 0° lock (crisp gold Right Eye matching magenta Left Eye!)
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
    for (let i = 0; i < runLists.length; i++) {
      appendClippedRunsToPath(ctx, runLists[i]);
    }
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.restore();
}

/**
 * Draw glossy obsidian studio floor + real 3D perspective reflections of active lightning bolts (ZERO horizontal seam!)
 */
export function drawMatrixFloorReflections(ctx, w, h, worldHorizonY, cam, tubes, tubeStates, masterVis, lockFrac, closeBoost, drawFloorBase) {
  if (drawFloorBase) {
    const floorGrad = ctx.createLinearGradient(0, worldHorizonY - 72, 0, h + 160);
    floorGrad.addColorStop(0.0, 'rgba(4, 4, 10, 0)');
    floorGrad.addColorStop(0.28, 'rgba(8, 10, 20, 0.54)');
    floorGrad.addColorStop(0.58, 'rgba(6, 7, 15, 0.90)');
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

    const reflStride = litCount > 45 ? 3 : 1;
    const reflBatches = { indigo: [], violet: [], rose: [], cyan: [], magenta: [], gold: [] };
    const reflGlowSums = { indigo: 0, violet: 0, rose: 0, cyan: 0, magenta: 0, gold: 0 };

    for (let i = 0; i < tubes.length; i++) {
      const tube = tubes[i];
      const st = tubeStates[i];
      if (st.glow <= 0.025) continue;
      if (reflStride > 1 && i % reflStride !== 0 && tube.role !== 'star' && tube.role !== 'eyeL' && tube.role !== 'eyeR') {
        continue;
      }

      const clippedRefl = cam.projectClippedPolyline(tube.refl3D, st.sweep);
      if (clippedRefl.runs.length === 0) continue;

      // Gently compress reflection vertically toward glossy floor plane when locked at 0°
      if (lockFrac > 0.35) {
        const compFactor = lerp(0.75, 0.42, lockFrac);
        for (const run of clippedRefl.runs) {
          for (const p of run) {
            p.y = worldHorizonY + (p.y - worldHorizonY) * compFactor;
          }
        }
      }

      const useReflBatching = litCount > 6;
      if (!useReflBatching) {
        drawSingleLightningTube(
          rctx,
          tube,
          clippedRefl,
          { ...st, glow: st.glow * 0.58 * masterVis },
          cam,
          { isReflection: true, lockFrac, closeBoost }
        );
      } else {
        reflBatches[tube.gas].push(clippedRefl.runs);
        reflGlowSums[tube.gas] += st.glow;
      }
    }

    if (litCount > 6) {
      for (const gk of GAS_KEYS) {
        const list = reflBatches[gk];
        if (list.length === 0) continue;
        const avgG = (reflGlowSums[gk] / list.length) * 0.56 * masterVis;
        drawBatchedGasGroup(rctx, list, gk, avgG, lockFrac, true);
      }
    }
    rctx.restore();

    // Smooth wet-floor depth mask (velvety top transition + clean fade well above bottom lyrics!)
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
    ctx.globalAlpha = 0.80 * masterVis;
    ctx.drawImage(matrixReflBuffer, 0, bufTopY);
    ctx.restore();
  }

  // Wide Soft Additive Floor Bounce Pools nestled organically in the wet reflection band
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const poolStride = litCount > 24 ? Math.ceil(litCount / 16) : 1;
  const poolAlphaBase = lerp(0.16, 0.045, clamp((litCount - 2) / 36, 0, 1));
  let poolDrawn = 0;
  for (let i = 0; i < tubes.length; i++) {
    const st = tubeStates[i];
    if (st.glow <= 0.06) continue;
    poolDrawn++;
    if (poolStride > 1 && poolDrawn % poolStride !== 0) continue;

    const c = tubes[i].center3D;
    const floorPt = cam.project([c[0], FLOOR_WORLD_Y + 6, c[2]]);
    const px = floorPt.visible ? clamp(floorPt.x, 120, w - 120) : w * 0.5;
    const py = floorPt.visible ? Math.max(worldHorizonY + 52, Math.min(h - 140, floorPt.y + 42)) : worldHorizonY + 95;
    const rad = clamp(290 * (floorPt.visible ? floorPt.scale : 1), 170, 420);
    const alpha = clamp(poolAlphaBase * st.glow * masterVis, 0, 0.18);

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, 0.28);
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, rad);
    grad.addColorStop(0, rgba(tubes[i].palette.primary, alpha));
    grad.addColorStop(0.45, rgba(tubes[i].palette.bloom, alpha * 0.42));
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
 * Radiant 4-point star specular flares (`✦`) igniting cleanly in Stage 3 (108.32s stars -> 108.62s eyeL -> 108.92s eyeR!)
 */
export function drawPortraitIdentityStarGlints(ctx, cam, sculpture, tubeStates, t, beat, masterVis, lockFrac) {
  if (masterVis <= 0.05 || lockFrac < 0.45) return;
  const { anchors3D, tubes } = sculpture;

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

  const flashBurst = t >= 109.15 && t < 109.85 ? Math.exp(-(t - 109.15) / 0.26) * 1.25 : 0;
  const starBurst = flashBurst + (t >= 109.45 && t < 110.05 ? Math.exp(-(t - 109.45) / 0.22) * 0.55 : 0);
  const eyeLBurst = flashBurst + (t >= 109.45 && t < 110.05 ? Math.exp(-(t - 109.45) / 0.22) * 0.50 : 0);
  const eyeRBurst = flashBurst + (t >= 109.45 && t < 110.05 ? Math.exp(-(t - 109.45) / 0.24) * 0.50 : 0);
  const beatSpark = t >= 109.80 && t < 110.45 ? Math.exp(-(t - 109.80) / 0.24) * 0.75 : 0;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (starGlow > 0.20) {
    const pBig = cam.project(anchors3D.bigStar);
    if (pBig.visible) {
      const tw = 0.65 + 0.35 * Math.sin(t * 5.2 + 0.4);
      const r = (18 + 7 * lockFrac + beat.pulse * 5 + (starBurst + beatSpark) * 14) * pBig.scale * (0.76 + 0.24 * tw);
      drawStarSpark(ctx, pBig.x, pBig.y, r, '#7CF6FF', clamp(0.60 * starGlow * lockFrac * masterVis, 0, 0.88), -0.14);
    }
    const pSmall = cam.project(anchors3D.smallStar);
    if (pSmall.visible) {
      const tw = 0.55 + 0.45 * Math.sin(t * 6.4 + 2.0);
      const r = (10 + 4 * lockFrac + (starBurst + beatSpark) * 7) * pSmall.scale * (0.72 + 0.28 * tw);
      drawStarSpark(ctx, pSmall.x, pSmall.y, r, '#B8FAFF', clamp(0.54 * starGlow * lockFrac * masterVis, 0, 0.80), 0.16);
    }
    const pChest = cam.project(anchors3D.chestStar);
    if (pChest.visible) {
      const tw = 0.60 + 0.40 * Math.sin(t * 4.6 + 1.1);
      const r = (12 + 5 * lockFrac + (starBurst + beatSpark) * 9) * pChest.scale * (0.75 + 0.25 * tw);
      drawStarSpark(ctx, pChest.x, pChest.y, r, '#88F6FF', clamp(0.56 * starGlow * lockFrac * masterVis, 0, 0.82), 0.0);
    }
  }

  if (eyeLGlow > 0.22) {
    const pL = cam.project(anchors3D.leftEye);
    if (pL.visible) {
      const tw = 0.65 + 0.35 * Math.sin(t * 4.8 + 1.2);
      const r = (9 + 5 * lockFrac + beat.pulse * 4 + (eyeLBurst + beatSpark) * 10) * pL.scale * (0.78 + 0.22 * tw);
      drawStarSpark(ctx, pL.x, pL.y, r, '#FF5CB2', clamp(0.62 * eyeLGlow * lockFrac * masterVis, 0, 0.86), t * 0.22);
    }
  }
  if (eyeRGlow > 0.22) {
    const pR = cam.project(anchors3D.rightEye);
    if (pR.visible) {
      const tw = 0.65 + 0.35 * Math.sin(t * 4.8 - 1.2);
      const r = (7.5 + 4 * lockFrac + beat.pulse * 3 + (eyeRBurst + beatSpark) * 8) * pR.scale * (0.78 + 0.22 * tw);
      drawStarSpark(ctx, pR.x, pR.y, r, '#FFC84A', clamp(0.46 * eyeRGlow * lockFrac * masterVis, 0, 0.72), -t * 0.22);
    }
  }

  ctx.restore();
}

/**
 * Suspended darkroom dust motes catching active neon colors
 */
function drawMatrixDustMotes(ctx, w, h, t, totalGlow, beat, masterVis, lockFrac) {
  const power = clamp(totalGlow * 0.14, 0, 1.35) * masterVis;
  if (power <= 0.04) return;

  const colors = ['#FF3E9D', '#52F0FF', '#B574FF', '#FFC640', '#EEF4FF'];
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
 * Minimal cold engineering margin telemetry (<= 32% luminance, clean `0.0° [LOCK]`, zero `-0.0°`!)
 */
function drawMatrixHardwareTelemetry(ctx, w, h, t, camParams, activeCount, totalTubes, totalGlow) {
  const fadeIn = smoothstep(96.52, 96.88, t);
  const fadeOut = 1 - smoothstep(110.82, 111.05, t);
  const env = fadeIn * fadeOut;
  if (env <= 0.01) return;

  const neutralLabel = '#B8C8E6';
  const mutedSlate = '#7B88A6';
  const cyanCol = '#6AE8FF';
  const magCol = '#F47BB8';
  const goldCol = '#FFD46E';
  const violetCol = '#C49BFF';

  const isLocked = camParams.isLocked;
  const isFull = activeCount >= totalTubes - 1 && t >= 107.85;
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
  ctx.fillStyle = isFull ? rgba(goldCol, 0.62 * env) : rgba(cyanCol, 0.54 * env);
  ctx.fillText(`ACTIVE_TUBES ${countStr}${isFull ? '  [FULL]' : ''}`, lx, ly);
  ly += 24;

  ctx.fillStyle = rgba(neutralLabel, 0.36 * env);
  ctx.fillText('I_BUS', lx, ly);
  const bx = lx + 48;
  const bw = 96;
  ctx.fillStyle = `rgba(140, 165, 210, ${(0.14 * env).toFixed(3)})`;
  ctx.fillRect(bx, ly - 2.5, bw, 5);
  if (loadFrac > 0.01) {
    ctx.fillStyle = rgba(isFull ? goldCol : cyanCol, 0.58 * env);
    ctx.fillRect(bx, ly - 2.5, bw * loadFrac, 5);
  }
  ctx.fillStyle = rgba(isFull ? goldCol : cyanCol, 0.52 * env);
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
      ? 'MODE         INSIDE // HV_ARC'
      : !isLocked
        ? 'MODE         PULLBACK // SWEEP'
        : !isFull
          ? 'MODE         IGNITE // SEQ'
          : 'MODE         COMPLETION // 2D';

  ctx.fillStyle = isLocked ? rgba(goldCol, 0.64 * env) : rgba(cyanCol, 0.54 * env);
  ctx.fillText(`ANAMORPH_AZ  ${azStr}${isLocked ? ' [LOCK]' : ''}`, rx, ry);
  ry += 20;
  ctx.fillStyle = rgba(neutralLabel, 0.38 * env);
  ctx.fillText(`ANAMORPH_EL  ${elStr}`, rx, ry);
  ry += 20;
  ctx.fillStyle = rgba(t < 103.72 ? magCol : isFull ? goldCol : cyanCol, 0.52 * env);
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
 * Main Scene 5B Renderer (`96.25s – 111.05s`) AND Seamless Forward-Plunge Overlay (`96.18s – 96.70s`)
 */
export function renderNeonAnamorphicCatScene(ctx, state, options = {}) {
  const { w, h, t, beat, assets } = state;
  const {
    isOverlay = false,
    horizonY = 736,
  } = options;

  const sculpture = buildSculptureFromLineart(assets?.neon_cat_lineart || null);
  const { tubes, totalCount } = sculpture;
  const camParams = computeMatrixCameraParams(t, beat);
  const { states: tubeStates, activeCount, totalGlow } = computeAllTubeStates(t, beat, sculpture);

  // Continuous handoff into Scene 5C at 111.05s (ZERO fade-to-black seam!)
  const masterVis = 1.0;
  const lockFrac = smoothstep(18.0, 0.3, Math.abs(camParams.yawDeg)) * smoothstep(900, SWEET_DIST - 40, camParams.dist);
  const closeBoost = clamp((920 - camParams.dist) / 420, 0, 1);

  const cam = buildOrbitCamera(
    camParams.yawRad,
    camParams.pitchRad,
    camParams.rollRad,
    camParams.dist,
    camParams.focal,
    SIGN_CX + camParams.vibX,
    SIGN_CY + camParams.vibY,
    camParams.targetX,
    camParams.targetY,
    camParams.targetZ
  );

  ctx.save();

  // 1. Pure Jet-Black Darkroom Studio Void (`#04040A`) when standalone (ZERO Venetian blinds!)
  if (!isOverlay) {
    ctx.fillStyle = '#04040A';
    ctx.fillRect(0, 0, w, h);
  }

  // Compute true dominant RGB color of currently lit neon tubes (zero static teal fog!)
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

  // 1b. Shared Unpowered 42U Monolith Corridor Architecture synced to 5B's 3D orbit camera
  if (!isOverlay) {
    const domHex = `#${domR.toString(16).padStart(2, '0')}${domG.toString(16).padStart(2, '0')}${domB.toString(16).padStart(2, '0')}`;
    const hallAlpha = smoothstep(96.45, 97.10, t);
    const hallCam = createHallCamera({
      w,
      h,
      posX: clamp(Math.sin(camParams.yawRad) * 2.8, -4.5, 4.5),
      posY: clamp(Math.sin(camParams.pitchRad) * 1.4, -1.8, 1.8),
      posZ: -18.0 + (camParams.dist - SWEET_DIST) * 0.016,
      yawRad: clamp(-camParams.yawRad * 0.28, -0.34, 0.34),
      pitchRad: clamp(camParams.pitchRad * 0.22, -0.22, 0.22),
      rollRad: clamp(camParams.rollRad * 0.45, -0.45, 0.45),
      fovDeg: clamp(70 + closeBoost * 10, 66, 82),
      cx: w * 0.5,
      cy: h * 0.5,
    });
    const litPower = clamp(totalGlow * 0.032, 0.12, 0.85);
    drawArchitecturalDarkCorridor(ctx, hallCam, {
      t,
      alpha: hallAlpha,
      leftLight: { col: domHex, intensity: litPower * 0.65 },
      rightLight: { col: '#4CEEFF', intensity: litPower * 0.52 },
      centerLight: { col: domHex, intensity: litPower * 0.85 },
      rackVisibility: lerp(0.55, 0.80, lockFrac),
      powerOnProgress: 0,
      travelOffsetZ: 18.0 + (t - 96.25) * 0.6,
      drawFloorGrid: false,
    });
  }

  // 2. Ultra-Velvety Darkroom Atmospheric Haze dynamically tinted to the exact active lightning tubes
  if (totalGlow > 0.02 && masterVis > 0.01) {
    const hazePower = clamp(totalGlow * 0.018, 0, 0.105) * masterVis;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(SIGN_CX, SIGN_CY, 24, SIGN_CX, SIGN_CY, w * 0.46);
    g.addColorStop(0.0, `rgba(${domR}, ${domG}, ${domB}, ${(hazePower * 0.85).toFixed(3)})`);
    g.addColorStop(0.42, `rgba(${domR}, ${domG}, ${domB}, ${(hazePower * 0.28).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 3. Shared Obsidian Studio Floor + Real 3D Perspective Lightning Reflections
  drawMatrixFloorReflections(
    ctx,
    w,
    h,
    horizonY,
    cam,
    tubes,
    tubeStates,
    masterVis,
    lockFrac,
    closeBoost,
    !isOverlay
  );

  // 3b. Subtle Unlit Smoked-Glass 3D Chandelier Depth Tubes during interior flight (`closeBoost > 0.06`)
  //     1 single batched stroke pass (<0.4ms): makes the viewer unmistakably fly INSIDE a dense 3D neon forest!
  if (!isOverlay && closeBoost > 0.06 && totalGlow > 0.02) {
    const glassVis = clamp(closeBoost * (0.35 + totalGlow * 0.22), 0, 1.0);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    // Draw every 2nd unlit tube as subtle dark smoked glass catching ambient colored rim from active lightning!
    for (let i = 0; i < tubes.length; i += 2) {
      if (tubeStates[i].glow > 0.04) continue;
      const clipped = cam.projectClippedPolyline(tubes[i].pts3D, 1.0);
      if (clipped.runs.length === 0) continue;
      appendClippedRunsToPath(ctx, clipped.runs);
    }
    ctx.strokeStyle = `rgba(38, 48, 76, ${(0.24 * glassVis).toFixed(3)})`;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${domR}, ${domG}, ${domB}, ${(0.088 * glassVis).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Project active lit tubes with exact 3D near-plane clipping
  const activeProjected = [];
  for (let i = 0; i < tubes.length; i++) {
    const st = tubeStates[i];
    if (st.glow <= 0.012) continue;
    const clipped = cam.projectClippedPolyline(tubes[i].pts3D, st.sweep);
    if (clipped.runs.length === 0) continue;
    activeProjected.push({ tube: tubes[i], st, clipped });
  }
  activeProjected.sort((a, b) => b.clipped.avgZ - a.clipped.avgZ);

  // 5. Render Giant Blazing Lightning Bolts & Batched Razor-Crisp Locked Anime Portrait!
  // CRITICAL PERF INVARIANT: Always batch by gas color whenever `activeProjected.length > 6`
  // (NEVER key off `activeCount` or `st.sweep`, otherwise 143 simultaneous fade-out / flash tubes
  // fall out of batching into 715 full-canvas shadowBlur passes and freeze the browser for 5–10s!)
  const steadyBatches = { indigo: [], violet: [], rose: [], cyan: [], magenta: [], gold: [] };
  const steadyGlowSums = { indigo: 0, violet: 0, rose: 0, cyan: 0, magenta: 0, gold: 0 };
  const useBatching = activeProjected.length > 6;

  if (!useBatching) {
    for (let i = 0; i < activeProjected.length; i++) {
      const { tube, st, clipped } = activeProjected[i];
      drawSingleLightningTube(ctx, tube, clipped, st, cam, { isReflection: false, lockFrac, closeBoost });
    }
  } else {
    let tipSparksDrawn = 0;
    for (let i = 0; i < activeProjected.length; i++) {
      const { tube, st, clipped } = activeProjected[i];
      const gk = tube.gas;
      steadyBatches[gk].push(clipped.runs);
      steadyGlowSums[gk] += st.glow;

      if (tipSparksDrawn < 12 && clipped.tip && st.sweep > 0.05 && st.sweep < 0.98) {
        tipSparksDrawn++;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sR = clamp(clipped.tip.scale, 0.75, 1.3);
        stampGlow(ctx, clipped.tip.x, clipped.tip.y, 16 * sR, tube.palette.core, 0.86 * st.glow * masterVis, true);
        drawStarSpark(ctx, clipped.tip.x, clipped.tip.y, 13 * sR, tube.palette.core, 0.76 * st.glow * masterVis, 0.4);
        ctx.restore();
      }
    }

    for (const gk of GAS_KEYS) {
      const list = steadyBatches[gk];
      if (list.length === 0) continue;
      const avgG = (steadyGlowSums[gk] / list.length) * masterVis;
      drawBatchedGasGroup(ctx, list, gk, avgG, lockFrac, false);
    }
  }

  // 6. Radiant 4-Point Star Flares (`✦`) igniting cleanly in Stage 3 (108.32s -> 108.62s -> 108.92s)
  drawPortraitIdentityStarGlints(ctx, cam, sculpture, tubeStates, t, beat, masterVis, lockFrac);

  // 7. Suspended Darkroom Dust Motes
  if (!isOverlay || t >= 96.30) {
    drawMatrixDustMotes(ctx, w, h, t, totalGlow, beat, masterVis, lockFrac);
  }

  // 8. Minimal Cold Engineering Margin Telemetry
  drawMatrixHardwareTelemetry(ctx, w, h, t, camParams, activeCount, totalCount, totalGlow);

  ctx.restore();
}
