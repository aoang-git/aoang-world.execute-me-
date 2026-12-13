/**
 * V5.0 Act VI Climax (147.66s – 162.77s) — Pure-Code First-Person 360° LiDAR SLAM Engine
 *
 * STRICT CONSTITUTION:
 *   - 100% Pure Function f(t): ZERO Math.random(), ZERO cross-frame mutable state.
 *   - 100% Pure LiDAR Point-Cloud Optics: ZERO raw pasted JPEGs! Every room & figure pixel is rendered
 *     from deterministic 30,000-point LiDAR clouds through rotating 360° laser sweep fans, leading-edge
 *     incandescent flares, phosphor persistence trails, multipath shear tears, WDT_RST hardware diagnostics,
 *     and twin heterochromatic 4-point star diffraction flares (✦).
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeOutCubic, easeOutExpo, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';

export const LIDAR_START_T = 147.66;
export const LIDAR_END_T = 162.77;

const SLOW_SWEEP_DUR = (60 / 130.0) * 2; // 0.923077s (exact 2-beat lockstep @ 130 BPM)
const FAST_SWEEP_DUR = 60 / 130.0;       // 0.461538s (2X accelerated countdown sweep)

const PHASE2_T = LIDAR_START_T + 4 * SLOW_SWEEP_DUR; // 151.3523s
const PHASE3_T = LIDAR_START_T + 8 * SLOW_SWEEP_DUR; // 155.0446s
const WDT_START_T = 157.20;
const PHASE4_T = 159.08;
const CLIMAX_T = 161.58;

const MAX_LIDAR_PTS = 30000;
const BUCKET_COUNT = 4096; // 16 x 16 x 16 true-RGB quantized color LUT (step = 17)

// Pre-baked immutable 4,096-entry hex color LUT (zero per-frame string allocations)
const COLOR_LUT = new Array(BUCKET_COUNT);
for (let ri = 0; ri < 16; ri++) {
  const rHex = (ri * 17).toString(16).padStart(2, '0');
  for (let gi = 0; gi < 16; gi++) {
    const gHex = (gi * 17).toString(16).padStart(2, '0');
    for (let bi = 0; bi < 16; bi++) {
      const bHex = (bi * 17).toString(16).padStart(2, '0');
      COLOR_LUT[(ri << 8) | (gi << 4) | bi] = `#${rHex}${gHex}${bHex}`;
    }
  }
}

// Single-frame scratch buffers (populated and consumed exclusively inside one render call)
const SCR_X = new Float32Array(MAX_LIDAR_PTS);
const SCR_Y = new Float32Array(MAX_LIDAR_PTS);
const SCR_W = new Float32Array(MAX_LIDAR_PTS);
const SCR_H = new Float32Array(MAX_LIDAR_PTS);
const BUCKET_HEAD_BASE = new Int32Array(BUCKET_COUNT);
const BUCKET_HEAD_ADD = new Int32Array(BUCKET_COUNT);
const NEXT_BASE = new Int32Array(MAX_LIDAR_PTS);
const NEXT_ADD = new Int32Array(MAX_LIDAR_PTS);
const ACTIVE_BASE_LIST = new Int32Array(BUCKET_COUNT);
const ACTIVE_ADD_LIST = new Int32Array(BUCKET_COUNT);

const LIDAR_CLOUD_CACHE = new WeakMap();

function quantBucketIndex(r, g, b) {
  const ri = r <= 0 ? 0 : r >= 255 ? 15 : (r * 15 + 127) >> 8;
  const gi = g <= 0 ? 0 : g >= 255 ? 15 : (g * 15 + 127) >> 8;
  const bi = b <= 0 ? 0 : b >= 255 ? 15 : (b * 15 + 127) >> 8;
  return (ri << 8) | (gi << 4) | bi;
}

/**
 * Compile immutable TypedArray representation for a 30,000-point LiDAR room cloud.
 */
function compileLidarCloud(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  let cached = LIDAR_CLOUD_CACHE.get(asset);
  if (cached) return cached;

  const src = asset.points;
  const count = Math.min(MAX_LIDAR_PTS, src.length);
  const u = new Float32Array(count);
  const v = new Float32Array(count);
  const w = new Float32Array(count);
  const r = new Uint8Array(count);
  const g = new Uint8Array(count);
  const b = new Uint8Array(count);
  const tag = new Uint8Array(count);
  const groundDist = new Float32Array(count);
  const centerDist = new Float32Array(count);
  const revealRank = new Float32Array(count);
  const seedA = new Float32Array(count);
  const seedB = new Float32Array(count);
  const band = new Uint8Array(count);
  const twinklePhase = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const p = src[i];
    const pu = p[0];
    const pv = p[1];
    const pw = p[2];
    const pr = p[3] | 0;
    const pg = p[4] | 0;
    const pb = p[5] | 0;
    const ptag = p[7] | 0;

    u[i] = pu;
    v[i] = pv;
    w[i] = pw;
    r[i] = pr;
    g[i] = pg;
    b[i] = pb;
    tag[i] = ptag;

    // Perspective distance from bottom-center fixed LiDAR POV (0.5, 1.04)
    const gdx = (pu - 0.5) * 1.25;
    const gdy = (pv - 1.04) * 1.08;
    groundDist[i] = clamp(Math.hypot(gdx, gdy) / 1.18, 0, 1.25);

    // Aspect-balanced radial distance from Gemini-chan center (0.50, 0.52) for climax shockwave
    const cdx = (pu - 0.50) * 1.48;
    const cdy = pv - 0.52;
    centerDist[i] = Math.hypot(cdx, cdy);

    // Bright / strong-edge points appear slightly earlier during sparse Sweep 1-2 accumulation
    const h0 = hash1D(i, 6131);
    revealRank[i] = clamp(h0 * 0.82 + (1 - pw) * 0.18, 0, 0.9999);
    seedA[i] = hash1D(i, 6197);
    seedB[i] = hash1D(i, 6247);
    band[i] = clamp(Math.floor(pv * 42), 0, 41);
    twinklePhase[i] = hash1D(i, 6311) * TAU;
  }

  const features = asset.features || {};
  cached = {
    count,
    u,
    v,
    w,
    r,
    g,
    b,
    tag,
    groundDist,
    centerDist,
    revealRank,
    seedA,
    seedB,
    band,
    twinklePhase,
    leftEye: features.leftEye || { nx: 0.4879, ny: 0.4811 },
    rightEye: features.rightEye || { nx: 0.5064, ny: 0.4728 },
  };
  LIDAR_CLOUD_CACHE.set(asset, cached);
  return cached;
}

/**
 * Draw razor-sharp geometric 4-point star diffraction flare (✦) for heterochromatic eyes.
 * When tightIris=true (climax room portrait), iris bloom stays strictly bounded (<13px radius)
 * with needle-thin saturated diffraction spikes so twin eyes remain 100% separated & face-clear.
 */
function drawEyeStarFlare(ctx, x, y, primaryHex, intensity, angleOffset = 0, spikeScale = 1.0, tightIris = false) {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Tight iris core glow (strictly bounded so twin eyes stay sharply separated)
  const outerR = tightIris ? 6.5 + intensity * 5.2 : 8 + intensity * 11;
  const innerR = tightIris ? 2.2 + intensity * 1.9 : 3.6 + intensity * 4.4;
  stampGlow(ctx, x, y, outerR, primaryHex, Math.min(0.90, 0.48 + intensity * 0.40), false);
  stampGlow(ctx, x, y, innerR, '#FFFFFF', Math.min(0.95, 0.56 + intensity * 0.36), false);

  if (intensity > 0.14 && spikeScale > 0.05) {
    const spike = easeOutCubic(clamp((intensity - 0.12) / 0.88, 0, 1)) * spikeScale;
    const longArm = tightIris ? 26 + spike * 68 : 26 + spike * 98;
    const vertArm = tightIris ? 22 + spike * 54 : 20 + spike * 72;
    const diagArm = tightIris ? 9 + spike * 20 : 10 + spike * 28;

    ctx.translate(x, y);
    ctx.rotate(angleOffset);

    // Tapered razor-thin horizontal & vertical needles
    const drawNeedle = (rx, ry, halfW, colHex, alpha, whiteCoreMix = 1.0) => {
      const grad = ctx.createLinearGradient(-rx, -ry, rx, ry);
      grad.addColorStop(0.0, rgba(colHex, 0));
      grad.addColorStop(0.28, rgba(colHex, alpha * 0.58));
      grad.addColorStop(0.50, whiteCoreMix > 0.5 ? rgba('#FFFFFF', alpha) : rgba(colHex, alpha));
      grad.addColorStop(0.72, rgba(colHex, alpha * 0.58));
      grad.addColorStop(1.0, rgba(colHex, 0));
      ctx.fillStyle = grad;
      const len = Math.max(1, Math.hypot(rx, ry));
      const nx = (-ry / len) * halfW;
      const ny = (rx / len) * halfW;
      ctx.beginPath();
      ctx.moveTo(-rx, -ry);
      ctx.lineTo(nx, ny);
      ctx.lineTo(rx, ry);
      ctx.lineTo(-nx, -ny);
      ctx.closePath();
      ctx.fill();
    };

    const mainHalfW = tightIris ? 0.78 + spike * 0.42 : 1.15 + spike * 0.95;
    const vertHalfW = tightIris ? 0.72 + spike * 0.36 : 1.05 + spike * 0.82;
    const coreHalfW = tightIris ? 0.42 : 0.65;

    // Main cross diffraction spikes (needle-thin, rich iris saturation)
    drawNeedle(longArm, 0, mainHalfW, primaryHex, 0.92 * Math.min(1, spike * 1.15), tightIris ? 0.4 : 1.0);
    drawNeedle(0, vertArm, vertHalfW, primaryHex, 0.90 * Math.min(1, spike * 1.15), tightIris ? 0.4 : 1.0);
    // Crisp pinpoint inner core needles
    drawNeedle(longArm * (tightIris ? 0.36 : 0.52), 0, coreHalfW, '#FFFFFF', 0.90 * Math.min(1, spike * 1.1), 1.0);
    drawNeedle(0, vertArm * (tightIris ? 0.38 : 0.52), coreHalfW, '#FFFFFF', 0.88 * Math.min(1, spike * 1.1), 1.0);
    // Subtle diagonal 45° micro-spikes
    if (spike > 0.35) {
      const d45 = diagArm * 0.7071;
      drawNeedle(d45, d45, tightIris ? 0.52 : 0.72, primaryHex, 0.55 * spike, 0.4);
      drawNeedle(-d45, d45, tightIris ? 0.52 : 0.72, primaryHex, 0.55 * spike, 0.4);
    }
  }

  ctx.restore();
}

/**
 * Draw volumetric rotating 360° cyan laser sweep plane + synchronized concentric radial ground wave.
 */
function drawLaserSweepOptics(ctx, w, h, scanX, waveR, opts = {}) {
  const {
    alpha = 1.0,
    isFast = false,
    isTear = false,
    t = 0,
    cloud = null,
    shockActive = 0,
  } = opts;
  if (alpha <= 0.01) return;

  const beamX = scanX * w;
  const trailWidth = w * (isFast ? 0.165 : 0.135);
  const edgeCol = isTear ? '#FF2A55' : shockActive > 0.35 ? '#FFD466' : '#40F4FF';
  const coreCol = isTear ? '#FFD8E0' : '#ECFFFF';

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Synchronized concentric radial ground-distance wave expanding from bottom-center POV
  // Suppressed during climax shockwave so 30,000 real LiDAR points carry the wavefront with zero flat geometric rings
  if (waveR > 0.02 && waveR < 1.18 && shockActive <= 0.02) {
    const ox = w * 0.5;
    const oy = h * 1.04;
    const rx = waveR * w * 0.94;
    const ry = waveR * h * 0.56;
    const waveAlpha = (1 - smoothstep(0.75, 1.15, waveR)) * (isFast ? 0.32 : 0.24) * alpha;

    ctx.strokeStyle = rgba(edgeCol, waveAlpha);
    ctx.lineWidth = isFast ? 2.0 : 1.5;
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, 0, Math.PI, TAU);
    ctx.stroke();

    // Inner echo ring
    if (waveR > 0.12) {
      ctx.strokeStyle = rgba(edgeCol, waveAlpha * 0.42);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(ox, oy, rx * 0.88, ry * 0.88, 0, Math.PI, TAU);
      ctx.stroke();
    }
  }

  // 2. Volumetric laser scan plane trailing phosphor gradient
  if (beamX > -trailWidth && beamX < w + trailWidth) {
    const grad = ctx.createLinearGradient(beamX - trailWidth, 0, beamX + 10, 0);
    grad.addColorStop(0.0, rgba(edgeCol, 0));
    grad.addColorStop(0.55, rgba(edgeCol, (isFast ? 0.055 : 0.04) * alpha));
    grad.addColorStop(0.88, rgba(edgeCol, (isFast ? 0.18 : 0.14) * alpha));
    grad.addColorStop(0.97, rgba(coreCol, (isFast ? 0.36 : 0.28) * alpha));
    grad.addColorStop(1.0, rgba(edgeCol, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(beamX - trailWidth, 0, trailWidth + 10, h);

    // Conical subtle perspective laser rays from bottom-center origin up to leading edge
    const originX = w * 0.5;
    const originY = h * 1.08;
    ctx.strokeStyle = rgba(edgeCol, 0.12 * alpha);
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(beamX, h * 0.06);
    ctx.moveTo(originX, originY);
    ctx.lineTo(beamX, h * 0.52);
    ctx.stroke();

    // Razor-thin leading laser line
    ctx.strokeStyle = rgba(coreCol, (isFast ? 0.85 : 0.72) * alpha);
    ctx.lineWidth = isFast ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(beamX, 42);
    ctx.lineTo(beamX, h - 18);
    ctx.stroke();

    // Animated range-return tick blips where the laser plane intersects objects in the cloud
    const tickSeed = Math.floor(t * 60);
    ctx.fillStyle = rgba(coreCol, 0.82 * alpha);
    if (cloud) {
      // Binary-search starting index around scanX (points sorted by u!)
      let lo = 0;
      let hi = cloud.count - 1;
      const targetU = clamp(scanX - 0.008, 0, 1);
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cloud.u[mid] < targetU) lo = mid + 1;
        else hi = mid;
      }
      let ticksDrawn = 0;
      for (let i = lo; i < cloud.count && ticksDrawn < 34; i += 5) {
        const pu = cloud.u[i];
        if (pu > scanX + 0.006) break;
        if (cloud.w[i] > 0.32) {
          const py = cloud.v[i] * h;
          const tickLen = 4 + cloud.w[i] * 11;
          ctx.fillRect(beamX - tickLen * 0.6, py - 0.6, tickLen, 1.2);
          ticksDrawn++;
        }
      }
    } else {
      for (let k = 0; k < 14; k++) {
        const py = (0.12 + hash1D(k + tickSeed, 811) * 0.78) * h;
        ctx.fillRect(beamX - 4, py, 8, 1.1);
      }
    }
  }

  ctx.restore();
}

/**
 * Render a 30,000-point LiDAR room cloud with rotating laser illumination, phosphor trail decay,
 * progressive SLAM accumulation, multipath shear tearing, selective object highlights, and golden-violet climax shockwave.
 */
function renderLidarPointCloud(ctx, w, h, cloud, params) {
  if (!cloud) return 0;

  const {
    t,
    scanX,
    waveR = -1,
    roomDensity = 1.0,
    knockedChairDensity = 1.0,
    knockedChairBoost = 0.0,
    figureLowerDensity = 1.0,
    figureUpperDensity = 1.0,
    eyeGlow = 0.0,
    baseBrightness = 1.0,
    unscannedDim = 1.0,     // < 1 on Sweep 1 / EIN so points literally paint in behind the passing beam!
    transitionJitter = 0.0, // crisp 0.12s horizontal scanline jitter at 151.35s
    tearLevel = 0.0,        // multipath interference shear & crimson/amber false returns (155.05–157.20s)
    shockR = -1,            // radial golden-violet stardust shockwave radius (161.58–162.77s)
    shockStrength = 0.0,
    isFast = false,
  } = params;

  const count = cloud.count;
  const uArr = cloud.u;
  const vArr = cloud.v;
  const wArr = cloud.w;
  const rArr = cloud.r;
  const gArr = cloud.g;
  const bArr = cloud.b;
  const tagArr = cloud.tag;
  const gDistArr = cloud.groundDist;
  const cDistArr = cloud.centerDist;
  const rankArr = cloud.revealRank;
  const seedAArr = cloud.seedA;
  const seedBArr = cloud.seedB;
  const bandArr = cloud.band;
  const twkArr = cloud.twinklePhase;

  BUCKET_HEAD_BASE.fill(-1);
  BUCKET_HEAD_ADD.fill(-1);
  let activeBaseCount = 0;
  let activeAddCount = 0;
  let visibleCount = 0;

  // Deterministic band offsets for transition jitter or multipath tear
  const jitterTick = Math.floor(t * 28);
  const tearTick = Math.floor(t * 22);
  const scanSpan = 1.30; // [-0.15 .. 1.15]
  const leadWindow = isFast ? 0.056 : 0.045;
  const trailWindow = isFast ? 0.24 : 0.19;

  for (let i = 0; i < count; i++) {
    const ptag = tagArr[i];
    const pu = uArr[i];
    const pv = vArr[i];
    const pw = wArr[i];

    // 1. Progressive SLAM accumulation filter per semantic tag (organic feathered seam on figure reveal)
    let densityCap = roomDensity;
    if (ptag === 4) {
      densityCap = knockedChairDensity;
    } else if (ptag === 3) {
      const seamMix = smoothstep(0.56, 0.66, pv + (seedAArr[i] - 0.5) * 0.08);
      densityCap = lerp(figureUpperDensity, figureLowerDensity, seamMix);
    } else if (ptag === 1 || ptag === 2) {
      densityCap = eyeGlow > 0.05 ? 1.0 : figureUpperDensity;
    }

    if (densityCap <= 0.002) continue;
    if (densityCap < 0.999 && rankArr[i] > densityCap) continue;

    // 2. Signed sweep lag behind active laser plane
    const ahead = pu > scanX;
    let dtSinceHit = scanX - pu;
    if (dtSinceHit < 0) dtSinceHit += scanSpan;

    // On first fresh sweep (Sweep 1 or EIN reboot), points ahead of beam stay mostly unmapped/dim
    if (ahead && unscannedDim < 0.99) {
      if (unscannedDim <= 0.02 || rankArr[i] > densityCap * unscannedDim) continue;
    }

    // 3. Spatial position + deterministic scanline jitter / multipath tearing
    let px = pu * w;
    let py = pv * h;

    if (transitionJitter > 0.01) {
      const bIdx = bandArr[i];
      const hShift = (hash1D(bIdx + jitterTick * 37, 701) - 0.5) * 95 * transitionJitter;
      px += hShift;
    }

    let isFalseReturn = false;
    let isAmberReturn = false;
    if (tearLevel > 0.01) {
      const bIdx = bandArr[i];
      const bandRnd = hash1D(bIdx + tearTick * 53, 739);
      const bandDrop = bandRnd < tearLevel * 0.34;
      if (bandDrop && seedAArr[i] > 0.22) continue;

      const shearMag = (42 + 165 * tearLevel) * (bandRnd > 0.55 ? 1.0 : 0.42);
      const bandShear = (hash1D(bIdx * 7 + tearTick * 19, 751) - 0.5) * 2 * shearMag;
      px += bandShear;

      // Scattered crimson/amber multipath flyaway false returns
      const flyChance = tearLevel * 0.24;
      if (seedAArr[i] < flyChance) {
        isFalseReturn = true;
        isAmberReturn = seedBArr[i] > 0.58;
        const flyDist = (35 + seedBArr[i] * 240) * tearLevel;
        const flyAng = (seedAArr[i] / Math.max(0.001, flyChance) - 0.5) * 2.4;
        px += Math.cos(flyAng) * flyDist * (seedBArr[i] > 0.5 ? 1 : -1);
        py += Math.sin(flyAng) * flyDist * 0.38;
      }
    }

    if (px < -8 || px > w + 8 || py < -8 || py > h + 8) continue;

    // 4. LiDAR Laser Illumination Physics (leading edge flare + trailing decay + ground wave pulse)
    const isLeading = dtSinceHit >= 0 && dtSinceHit < leadWindow;
    const trailGlow = dtSinceHit < trailWindow ? 1 - dtSinceHit / trailWindow : 0;
    const waveHit = waveR > 0 ? clamp(1 - Math.abs(gDistArr[i] - waveR) / 0.042, 0, 1) : 0;

    // Base LiDAR phosphor RGB from source pixel
    let cr = rArr[i];
    let cg = gArr[i];
    let cb = bArr[i];

    // Lift & crisp cold cyan-blue room points so they shine cleanly against pure #020308 black
    if (ptag === 0) {
      const lift = 0.86 + pw * 0.32;
      cr = Math.min(255, cr * lift * 0.85);
      cg = Math.min(255, cg * lift * 1.10 + 10);
      cb = Math.min(255, cb * lift * 1.18 + 18);
    } else if (ptag === 4) {
      // Knocked-over office chair: extra crisp cyan-ice pop on DOS!
      const boost = 1.05 + knockedChairBoost * 0.72;
      cr = Math.min(255, cr * boost + knockedChairBoost * 95);
      cg = Math.min(255, cg * boost + knockedChairBoost * 120);
      cb = Math.min(255, cb * boost + knockedChairBoost * 135);
    } else if (ptag === 3) {
      // Gemini-chan figure: preserve delicate lavender-violet hair, white face highlights & starry outfit!
      const boost = 1.12 + pw * 0.20;
      cr = Math.min(255, cr * boost + 10);
      cg = Math.min(255, cg * boost + 8);
      cb = Math.min(255, cb * boost + 16);
    } else if (ptag === 1) {
      // Vivid Magenta Left Eye (#FF3E9D)
      cr = 255;
      cg = Math.round(lerp(62, 130, eyeGlow * 0.5));
      cb = 165;
    } else if (ptag === 2) {
      // Vivid Gold Right Eye (#FFC94A)
      cr = 255;
      cg = Math.round(lerp(200, 232, eyeGlow * 0.5));
      cb = Math.round(lerp(72, 128, eyeGlow * 0.5));
    }

    // Apply persistent trail decay (bright behind beam, steady SLAM retention)
    let intensity = baseBrightness * (0.58 + 0.42 * trailGlow + 0.28 * waveHit);
    if (ahead && unscannedDim < 0.99) {
      intensity *= 0.42;
    }

    // Point dimensions (horizontal laser-bloom streaks on leading edge!)
    const isClimaxFigure = shockR >= 0 && shockStrength > 0.01 && ptag === 3;
    let dotW = isClimaxFigure
      ? (pw > 0.65 ? 1.50 : pw > 0.32 ? 1.32 : 1.10)
      : (pw > 0.55 ? 2.15 : pw > 0.28 ? 1.75 : 1.4);
    let dotH = dotW;
    let useAddPass = false;

    if (isLeading && !isClimaxFigure) {
      const edgeF = 1 - dtSinceHit / leadWindow;
      // Incandescent hot cyan-white leading edge flare (#ECFFFF)
      cr = Math.min(255, lerp(cr, 236, 0.72 * edgeF));
      cg = Math.min(255, lerp(cg, 255, 0.85 * edgeF));
      cb = 255;
      intensity = Math.max(intensity, 1.15);
      dotW = pw > 0.32 ? 2.6 + edgeF * 3.8 : 2.2;
      dotH = 1.55 + edgeF * 0.55;
      useAddPass = true;
    } else if (waveHit > 0.25 && !isClimaxFigure) {
      cr = Math.min(255, cr + 70 * waveHit);
      cg = Math.min(255, cg + 115 * waveHit);
      cb = Math.min(255, cb + 125 * waveHit);
      dotW *= 1.0 + waveHit * 0.35;
      dotH *= 1.0 + waveHit * 0.25;
      if (waveHit > 0.55) useAddPass = true;
    }

    if (ptag === 4 && knockedChairBoost > 0.35 && pw > 0.30) {
      dotW = Math.max(dotW, 2.25);
      dotH = Math.max(dotH, 1.85);
      useAddPass = true;
    }

    if (ptag === 1 || ptag === 2) {
      if (eyeGlow > 0.15) {
        dotW = 2.6 + eyeGlow * 1.4;
        dotH = dotW;
        intensity = 1.25;
        useAddPass = true;
      }
    }

    // 5. Multipath crimson/amber corruption override
    if (isFalseReturn) {
      if (isAmberReturn) {
        cr = 255;
        cg = 166;
        cb = 48;
      } else {
        cr = 255;
        cg = 46;
        cb = 92;
      }
      dotW = 2.2 + seedBArr[i] * 5.2;
      dotH = 1.4;
      intensity = 1.05;
      useAddPass = true;
    } else if (tearLevel > 0.35 && seedBArr[i] > 0.78) {
      cr = Math.min(255, lerp(cr, 255, tearLevel * 0.65));
      cg = Math.round(cg * (1 - tearLevel * 0.55));
      cb = Math.round(cb * (1 - tearLevel * 0.35));
    }

    // 6. Climax Golden-Violet Radial LiDAR Shockwave Transformation (161.58s – 162.77s)
    // Pure point-cloud shockwave (zero flat geometric rings!): room & chair points blaze golden-violet
    // as the wavefront expands outward, while Gemini-chan (tag=3) stays razor-crisp in fine lavender-violet + sky-cyan + pearl trim!
    if (shockR >= 0 && shockStrength > 0.01) {
      const cd = cDistArr[i];
      const delta = cd - shockR;
      if (ptag === 3) {
        // Keep Gemini-chan's adorable chin-in-hands silhouette razor-crisp (fine 1.0–1.5px dots, ZERO chunky white blow-out!)
        const twk = 0.90 + 0.14 * Math.sin(t * 6.5 + twkArr[i]);
        const isVioletHair = rArr[i] > gArr[i] + 5 || (bArr[i] > 175 && rArr[i] > 115);
        const isPearlHighlight = pw > 0.72;
        if (isPearlHighlight) {
          cr = lerp(cr, 238, 0.42 * shockStrength);
          cg = lerp(cg, 232, 0.38 * shockStrength);
          cb = lerp(cb, 255, 0.45 * shockStrength);
        } else if (isVioletHair) {
          cr = lerp(cr, 198, 0.52 * shockStrength);
          cg = lerp(cg, 142, 0.45 * shockStrength);
          cb = lerp(cb, 255, 0.58 * shockStrength);
        } else {
          // Luminous sky-cyan & lavender-violet figure contour
          cr = lerp(cr, 138, 0.36 * shockStrength);
          cg = lerp(cg, 214, 0.34 * shockStrength);
          cb = lerp(cb, 255, 0.42 * shockStrength);
        }
        // Subtle warm golden rim kiss right as the shockwave launches past her outline (never washing out face!)
        if (Math.abs(delta) < 0.06) {
          const rimF = (1 - Math.abs(delta) / 0.06) * 0.42 * shockStrength;
          cr = lerp(cr, 255, rimF);
          cg = lerp(cg, 218, rimF);
          cb = lerp(cb, 150, rimF * 0.7);
        }
        intensity = clamp(0.84 + pw * 0.24, 0.65, 1.06) * twk;
        dotW = pw > 0.72 ? 1.48 : pw > 0.34 ? 1.28 : 1.05;
        dotH = dotW;
        // Strictly Pass A (source-over) to prevent additive white muddiness; tiny pinpoint glint only on top star clips
        useAddPass = pw > 0.92 && twk > 0.98;
      } else if (ptag !== 1 && ptag !== 2) {
        // Room (tag=0) & knocked-over chair (tag=4): 30,000 real LiDAR points carry the golden-violet shockwave band!
        const crestHalfW = 0.090;
        const onCrest = Math.abs(delta) < crestHalfW;
        if (onCrest) {
          const crestF = (1 - Math.abs(delta) / crestHalfW) * shockStrength;
          // Incandescent burnished gold wavefront carried purely by real room points
          cr = Math.min(255, lerp(cr, 255, 0.92 * crestF));
          cg = Math.min(255, lerp(cg, 224, 0.88 * crestF));
          cb = Math.min(255, lerp(cb, 126, 0.82 * crestF));
          dotW = Math.max(dotW, 2.2 + crestF * 2.4);
          dotH = Math.max(dotH, 1.85 + crestF * 0.85);
          intensity = Math.max(intensity, 1.26);
          useAddPass = true;
        } else if (delta < 0) {
          // Inside shockwave wake: cold cyan room transforms into warm shimmering violet-gold stardust!
          const wakeT = clamp((-delta) / 0.14, 0, 1) * shockStrength;
          const twk = 0.84 + 0.30 * Math.sin(t * 7.8 + twkArr[i]);
          const goldBias = smoothstep(0.36, 0.82, seedAArr[i] * 0.62 + pw * 0.50);
          const warmR = lerp(192, 255, goldBias);
          const warmG = lerp(124, 220, goldBias);
          const warmB = lerp(255, 114, goldBias);

          cr = lerp(cr, warmR, wakeT * 0.90) * twk;
          cg = lerp(cg, warmG, wakeT * 0.90) * twk;
          cb = lerp(cb, warmB, wakeT * 0.90) * twk;
          intensity = Math.max(intensity, (0.94 + pw * 0.34) * twk);
          if (goldBias > 0.62 && twk > 0.88 && pw > 0.32) {
            dotW = Math.max(dotW, 2.35);
            dotH = Math.max(dotH, 2.35);
            useAddPass = true;
          }
        }
      }
    }

    // Apply intensity scaling cleanly into 0..255 RGB
    const scaleC = clamp(intensity, 0.08, 1.35);
    const fr = clamp(Math.round(cr * scaleC), 0, 255);
    const fg = clamp(Math.round(cg * scaleC), 0, 255);
    const fb = clamp(Math.round(cb * scaleC), 0, 255);
    if (fr < 10 && fg < 12 && fb < 16) continue;

    SCR_X[i] = px - dotW * 0.5;
    SCR_Y[i] = py - dotH * 0.5;
    SCR_W[i] = dotW;
    SCR_H[i] = dotH;

    const bucket = quantBucketIndex(fr, fg, fb);
    if (useAddPass) {
      if (BUCKET_HEAD_ADD[bucket] === -1) {
        ACTIVE_ADD_LIST[activeAddCount++] = bucket;
      }
      NEXT_ADD[i] = BUCKET_HEAD_ADD[bucket];
      BUCKET_HEAD_ADD[bucket] = i;
    } else {
      if (BUCKET_HEAD_BASE[bucket] === -1) {
        ACTIVE_BASE_LIST[activeBaseCount++] = bucket;
      }
      NEXT_BASE[i] = BUCKET_HEAD_BASE[bucket];
      BUCKET_HEAD_BASE[bucket] = i;
    }
    visibleCount++;
  }

  // Pass A: Crisp persistent SLAM map points
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let bIdx = 0; bIdx < activeBaseCount; bIdx++) {
    const bucket = ACTIVE_BASE_LIST[bIdx];
    ctx.fillStyle = COLOR_LUT[bucket];
    let idx = BUCKET_HEAD_BASE[bucket];
    while (idx !== -1) {
      ctx.fillRect(SCR_X[idx], SCR_Y[idx], SCR_W[idx], SCR_H[idx]);
      idx = NEXT_BASE[idx];
    }
  }

  // Pass B: Additive incandescent laser flares, horizontal streaks, eyes & shockwave sparks
  ctx.globalCompositeOperation = 'lighter';
  for (let bIdx = 0; bIdx < activeAddCount; bIdx++) {
    const bucket = ACTIVE_ADD_LIST[bIdx];
    ctx.fillStyle = COLOR_LUT[bucket];
    let idx = BUCKET_HEAD_ADD[bucket];
    while (idx !== -1) {
      ctx.fillRect(SCR_X[idx], SCR_Y[idx], SCR_W[idx], SCR_H[idx]);
      idx = NEXT_ADD[idx];
    }
  }
  ctx.restore();

  return visibleCount;
}

/**
 * Render ultra-brief 0.10s corrupted close-up point-cloud / vector contour phantom flash right at the LiDAR lens!
 *   - Flash #1 (150.10–150.20s): fisheye_crt_contours + stardust_portrait corrupted crimson-white near-clip
 *   - Flash #2 (153.66–153.76s): stardust_portrait violently zoomed right against lens with glaring eyes
 */
function renderPhantomIllusionFlash(ctx, w, h, t, assets, flashId) {
  const cx = w * 0.5;
  const cy = h * 0.50;
  const tick = Math.floor(t * 60);

  ctx.save();
  // Darken background room heavily with violent scanline blackout bands
  ctx.fillStyle = 'rgba(2, 3, 8, 0.78)';
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'lighter';

  // Corrupted crimson/white horizontal laser dropout streaks
  for (let s = 0; s < 18; s++) {
    const sy = hash1D(s * 13 + tick, flashId === 1 ? 901 : 947) * h;
    const sh = 1.5 + hash1D(s * 7 + tick, 911) * 5.0;
    const isWhite = s % 5 === 0;
    ctx.fillStyle = isWhite ? 'rgba(255, 232, 238, 0.24)' : 'rgba(255, 36, 78, 0.22)';
    ctx.fillRect(0, sy, w, sh);
  }

  // 1. Flash #1: Corrupted ultra-close-up vector scan contours (fisheye_crt_contours ONLY — single clean pair of eyes!)
  const contours = assets?.fisheye_crt_contours;
  if (flashId === 1 && contours && Array.isArray(contours.strokes)) {
    const scaleW = w * 1.18;
    const scaleH = h * 1.18;
    const ox = (w - scaleW) * 0.5;
    const oy = (h - scaleH) * 0.5 - h * 0.04;

    for (let si = 0; si < contours.strokes.length; si++) {
      const st = contours.strokes[si];
      const pts = st.pts;
      if (!pts || pts.length < 2) continue;
      const isEye = st.g === 'eye_l' || st.g === 'eye_r';
      const bandShift = (hash1D(si + tick * 7, 929) - 0.5) * (isEye ? 10 : 54);

      // Ghost double-exposure pass in crimson
      if (!isEye && si % 2 === 0) {
        ctx.strokeStyle = 'rgba(255, 36, 78, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let pi = 0; pi < pts.length; pi++) {
          const px = ox + pts[pi][0] * scaleW + bandShift + 14;
          const py = oy + pts[pi][1] * scaleH;
          if (pi === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      ctx.strokeStyle = isEye
        ? (st.g === 'eye_l' ? 'rgba(255, 62, 157, 0.98)' : 'rgba(255, 206, 76, 0.98)')
        : si % 3 === 0
          ? 'rgba(255, 244, 248, 0.86)'
          : 'rgba(255, 42, 85, 0.78)';
      ctx.lineWidth = isEye ? 3.0 : 1.75;

      ctx.beginPath();
      for (let pi = 0; pi < pts.length; pi++) {
        const px = ox + pts[pi][0] * scaleW + bandShift;
        const py = oy + pts[pi][1] * scaleH;
        if (pi === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Glaring oversized eyes right against the lens
    const lf = contours.features?.leftEye;
    const rf = contours.features?.rightEye;
    if (lf && rf) {
      drawEyeStarFlare(ctx, ox + lf.nx * scaleW, oy + lf.ny * scaleH, PALETTE.eyeMagenta, 1.0, 0.08, 1.15);
      drawEyeStarFlare(ctx, ox + rf.nx * scaleW, oy + rf.ny * scaleH, PALETTE.eyeGold, 1.0, -0.08, 1.15);
    }
  }

  // 2. Flash #2 (or fallback if contours absent): Corrupted close-up point-cloud phantom from stardust_portrait
  const portrait = assets?.stardust_portrait;
  if ((flashId === 2 || !contours) && portrait && Array.isArray(portrait.points)) {
    const pts = portrait.points;
    const scale = h * 0.78;
    const stride = 2;
    const tilt = -0.08;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yOff = h * 0.08;

    let eyeLX = 0;
    let eyeLY = 0;
    let eyeLC = 0;
    let eyeRX = 0;
    let eyeRY = 0;
    let eyeRC = 0;

    for (let i = 0; i < pts.length; i += stride) {
      const p = pts[i];
      const nx = p[0];
      const ny = p[1];
      const pw = p[2];
      const ptag = p[7] | 0;

      const rx = nx * cosT - ny * sinT;
      const ry = nx * sinT + ny * cosT;
      const bandKey = Math.floor((ry + 1.0) * 16);
      const shear = (hash1D(bandKey + tick * 11, 971) - 0.5) * (ptag === 1 || ptag === 2 ? 10 : 88);

      const px = cx + rx * scale + shear;
      const py = cy + yOff + ry * scale;
      if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;

      if (ptag === 1) {
        ctx.fillStyle = '#FF3E9D';
        ctx.fillRect(px - 2, py - 2, 4.2, 4.2);
        eyeLX += px;
        eyeLY += py;
        eyeLC++;
      } else if (ptag === 2) {
        ctx.fillStyle = '#FFC94A';
        ctx.fillRect(px - 2, py - 2, 4.2, 4.2);
        eyeRX += px;
        eyeRY += py;
        eyeRC++;
      } else {
        const bright = pw > 0.55;
        ctx.fillStyle = bright
          ? 'rgba(255, 240, 244, 0.84)'
          : i % 3 === 0
            ? 'rgba(255, 42, 85, 0.76)'
            : 'rgba(255, 110, 145, 0.46)';
        const sw = bright ? 5.5 : 2.8;
        ctx.fillRect(px - sw * 0.5, py - 0.9, sw, 1.8);
      }
    }

    if (eyeLC > 0 && eyeRC > 0) {
      drawEyeStarFlare(ctx, eyeLX / eyeLC, eyeLY / eyeLC, PALETTE.eyeMagenta, 1.0, -0.06, 1.15);
      drawEyeStarFlare(ctx, eyeRX / eyeRC, eyeRY / eyeRC, PALETTE.eyeGold, 1.0, 0.06, 1.15);
    }
  }

  // Cold sensor near-clip error banner (crisp hardware telemetry, zero exposition)
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = `700 18px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const errLine = flashId === 1
    ? 'ERR: NEAR_CLIP 0.22m // OVERLOAD_CH0..127'
    : 'ERR: NEAR_CLIP 0.19m // PHANTOM_RETURN_0xFF';
  ctx.fillStyle = 'rgba(255, 42, 85, 0.92)';
  ctx.fillText(errLine, cx, h * 0.14);

  ctx.restore();
}

/**
 * Render authentic embedded Watchdog Timer Reset (WDT_TIMEOUT -> ASSERT nRST) hardware diagnostic screen
 * during 157.20s – 159.08s on pure pitch-black #020308 void.
 */
function renderWatchdogResetTerminal(ctx, w, h, t) {
  const localT = clamp(t - WDT_START_T, 0, PHASE4_T - WDT_START_T);
  const progress = clamp(localT / (PHASE4_T - WDT_START_T), 0, 1);
  const bootReady = t >= 158.92;
  const flashOn = Math.floor(localT * 10) % 2 === 0;

  const leftX = Math.round(w * 0.23);
  const topY = Math.round(h * 0.29);
  const colW = Math.round(w * 0.54);

  ctx.save();

  // Subtle dark phosphor scanlines across void
  ctx.fillStyle = bootReady ? 'rgba(64, 244, 255, 0.025)' : 'rgba(255, 42, 85, 0.022)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  // Top hardware fault header bar (minimal hairline, zero clunky box)
  const accentHex = bootReady ? '#40F4FF' : localT > 1.10 ? '#FFB84D' : '#FF2A55';
  ctx.strokeStyle = rgba(accentHex, 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(leftX, topY - 24);
  ctx.lineTo(leftX + colW, topY - 24);
  ctx.stroke();

  // Status LED + IRQ Header
  ctx.fillStyle = rgba(accentHex, flashOn || bootReady ? 0.95 : 0.35);
  ctx.fillRect(leftX, topY - 46, 10, 10);

  ctx.font = `700 18px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(accentHex, 0.94);
  ctx.fillText(
    bootReady ? 'SYS_RST // BOOT_OK [LIDAR_2X_FAST_SCAN]' : 'WDT_TIMEOUT // ASSERT nRST',
    leftX + 20,
    topY - 41
  );

  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.45);
  ctx.fillText(`MCU_OS1 // T+${localT.toFixed(3)}s`, leftX + colW, topY - 41);

  // Staggered hardware diagnostic lines
  const lines = [
    { at: 0.00, text: '[WDT_IRQ]  SLAM_HUNG > 2000ms          ERR=0xE404', col: '#FF2A55' },
    { at: 0.22, text: '[RX_CRC ]  MULTIPATH_OVF               DROP=98.4%', col: '#FF5470' },
    { at: 0.46, text: '[GPIO_0 ]  ASSERT nRST -> LOW          HOLD=450ms', col: '#FFB84D' },
    { at: 0.72, text: '[DMA_CLR]  FLUSH MAP_BUF               0x00000000', col: '#FFB84D' },
    { at: 1.02, text: '[DRV_PWM]  SPIN_UP MOTOR -> 1300 RPM   [2X_MODE]', col: '#E2EEFF' },
    { at: 1.32, text: '[VEC_JMP]  REBOOT_VECTOR -> LIDAR_2X_FAST_SCAN', col: '#98F5FF' },
    { at: 1.56, text: '[PLL_CLK]  LASER_128CH: ARMED          LOCK=100%', col: '#40F4FF' },
    { at: 1.72, text: '[SYS_OK ]  BOOT_OK // RESUME_SCAN', col: '#40F4FF' },
  ];

  ctx.font = `500 15.5px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  const rowStep = 36;
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (localT < ln.at) break;
    const appear = clamp((localT - ln.at) / 0.08, 0, 1);
    const y = topY + 14 + i * rowStep;
    ctx.fillStyle = rgba(ln.col, (0.86 + 0.14 * appear));
    ctx.fillText(ln.text, leftX, y);
  }

  // Hardware reset progress bar & blinking cursor
  const barY = topY + 14 + lines.length * rowStep + 18;
  ctx.strokeStyle = rgba(accentHex, 0.35);
  ctx.lineWidth = 1;
  ctx.strokeRect(leftX, barY, colW, 10);
  ctx.fillStyle = rgba(accentHex, 0.85);
  ctx.fillRect(leftX + 2, barY + 2, Math.max(0, (colW - 4) * progress), 6);

  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.52);
  const rpmNow = localT < 1.02 ? 0 : Math.round(lerp(0, 1300, clamp((localT - 1.02) / 0.72, 0, 1)));
  ctx.fillText(
    `MAP_MEM: 00000 / 30000 PTS   MOTOR: ${String(rpmNow).padStart(4, '0')} RPM   nRST: ${localT < 0.92 ? 'LOW (0V)' : 'HIGH (3.3V)'}`,
    leftX,
    barY + 28
  );

  // Brief crisp cyan horizontal ignition line right as BOOT_OK triggers (158.95 – 159.08s)
  if (t >= 158.95) {
    const ign = smoothstep(158.95, 159.07, t);
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(0, h * 0.5, w, h * 0.5);
    grad.addColorStop(0, 'rgba(64, 244, 255, 0)');
    grad.addColorStop(0.5, rgba('#40F4FF', 0.55 * ign));
    grad.addColorStop(1, 'rgba(64, 244, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.5 - 1.5, w, 3);
  }

  ctx.restore();
}

/**
 * Draw restrained cold embedded LiDAR HUD (≤ 36% luminance contrast, zero prose):
 *   - Top azimuth compass strip (-55° ... 0° ... +55° with live cyan laser heading caret)
 *   - Top-left & top-right cold telemetry status
 *   - Optional knocked-over chair delta marker (DOS) & gentle target-lock brackets (LIU / EXECUTION!)
 */
function drawLidarHud(ctx, w, h, hudState) {
  const {
    scanX,
    rpmLabel,
    ptsCount,
    statusLine,
    statusHex = '#40F4FF',
    isWdt = false,
    knockedChairCallout = 0,
    targetLockAlpha = 0,
    shockActive = 0,
  } = hudState;

  ctx.save();
  const baseAlpha = isWdt ? 0.24 : 0.36;
  const cyanCol = shockActive > 0.45 ? '#FFD466' : '#40F4FF';

  // 1. Top Azimuth Compass Strip (-55° ... 0° ... +55°)
  const cX0 = w * 0.27;
  const cX1 = w * 0.73;
  const cW = cX1 - cX0;
  const cY = 26;

  ctx.strokeStyle = rgba(cyanCol, baseAlpha * 0.65);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cX0, cY);
  ctx.lineTo(cX1, cY);
  ctx.stroke();

  ctx.font = `500 10.5px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let deg = -55; deg <= 55; deg += 5) {
    const u = (deg + 55) / 110;
    const tx = cX0 + u * cW;
    const isMajor = deg % 15 === 0 || deg === 0;
    const tickH = deg === 0 ? 9 : isMajor ? 6 : 3.5;
    ctx.strokeStyle = rgba(deg === 0 ? PALETTE.silverWhite : cyanCol, baseAlpha * (isMajor ? 0.95 : 0.55));
    ctx.beginPath();
    ctx.moveTo(tx, cY);
    ctx.lineTo(tx, cY + tickH);
    ctx.stroke();

    if (deg === -55 || deg === -30 || deg === 0 || deg === 30 || deg === 55) {
      ctx.fillStyle = rgba(PALETTE.silverWhite, baseAlpha * 0.92);
      ctx.fillText(deg > 0 ? `+${deg}°` : `${deg}°`, tx, cY + 11);
    }
  }

  // Live moving cyan laser heading caret along azimuth strip
  if (!isWdt) {
    const caretU = clamp(scanX, 0, 1);
    const caretX = cX0 + caretU * cW;
    ctx.fillStyle = rgba(cyanCol, 0.82);
    ctx.beginPath();
    ctx.moveTo(caretX, cY - 2);
    ctx.lineTo(caretX - 5, cY - 9);
    ctx.lineTo(caretX + 5, cY - 9);
    ctx.closePath();
    ctx.fill();
  }

  // 2. Top-Left Embedded Sensor Status
  ctx.font = `500 11.5px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(PALETTE.silverWhite, baseAlpha * 1.05);
  ctx.fillText('OS1-128 // SLAM_FIXED_POV', 36, 26);
  ctx.fillStyle = rgba(cyanCol, baseAlpha * 1.05);
  ctx.fillText(
    `RPM: ${rpmLabel}   PTS_ACCUM: ${String(ptsCount).padStart(5, '0')}`,
    36,
    46
  );

  // 3. Top-Right Range & Occupancy / Target Lock Status
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(PALETTE.silverWhite, baseAlpha * 0.95);
  ctx.fillText('RANGE: 0.4–6.5m   FOV: 110°', w - 36, 26);
  ctx.fillStyle = rgba(statusHex, Math.min(0.72, baseAlpha * 1.45));
  ctx.fillText(statusLine, w - 36, 46);

  // 4. Subtle Knocked-Over Chair Delta Callout on DOS (159.54–160.20s)
  if (knockedChairCallout > 0.02) {
    const x1 = w * 0.235;
    const y1 = h * 0.525;
    const bw = w * 0.195;
    const bh = h * 0.225;
    const corner = 12;
    const a = knockedChairCallout * 0.48;
    ctx.strokeStyle = rgba('#40F4FF', a);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    // Top-left & bottom-right minimal brackets
    ctx.moveTo(x1, y1 + corner);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1 + corner, y1);
    ctx.moveTo(x1 + bw - corner, y1 + bh);
    ctx.lineTo(x1 + bw, y1 + bh);
    ctx.lineTo(x1 + bw, y1 + bh - corner);
    ctx.stroke();

    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba('#40F4FF', a * 1.2);
    ctx.fillText('ΔOBJ_01 // TILT=84°', x1 + 4, y1 - 10);
  }

  // 5. Gentle Target-Lock Corner Brackets framing Gemini-chan (LIU & EXECUTION! Climax)
  if (targetLockAlpha > 0.02) {
    const bx = w * 0.402;
    const by = h * 0.352;
    const bw = w * 0.196;
    const bh = h * 0.542;
    const arm = 18;
    const brCol = shockActive > 0.35 ? '#FFD466' : '#40F4FF';
    const a = targetLockAlpha * (0.52 - shockActive * 0.18);

    ctx.strokeStyle = rgba(brCol, a);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    // TL
    ctx.moveTo(bx, by + arm);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + arm, by);
    // TR
    ctx.moveTo(bx + bw - arm, by);
    ctx.lineTo(bx + bw, by);
    ctx.lineTo(bx + bw, by + arm);
    // BL
    ctx.moveTo(bx, by + bh - arm);
    ctx.lineTo(bx, by + bh);
    ctx.lineTo(bx + arm, by + bh);
    // BR
    ctx.moveTo(bx + bw - arm, by + bh);
    ctx.lineTo(bx + bw, by + bh);
    ctx.lineTo(bx + bw, by + bh - arm);
    ctx.stroke();

    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(brCol, a * 1.25);
    ctx.fillText('TARGET_LOCK // d=2.15m // HR_SYNC', bx + 4, by - 12);
  }

  ctx.restore();
}

/**
 * Draw crisp restrained beat-locked typography tucked cleanly in upper-center dark ceiling zone (y ≈ 108px)
 * so it NEVER covers Gemini-chan's face, boots, desk, or knocked-over chair.
 */
function drawLidarBeatStamp(ctx, w, h, stamp) {
  if (!stamp || !stamp.text || stamp.alpha <= 0.01) return;
  const { text, sub = '', alpha, punch = 0, size = 56, accent = '#40F4FF', isClimax = false, jitterX = 0 } = stamp;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = w * 0.5 + jitterX;
  const cy = isClimax ? 116 : size >= 44 ? 112 : 90;
  const scale = 1.0 + punch * (isClimax ? 0.08 : 0.06);

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (size >= 44) {
    // Brutalist / architectural monospace countdown stamp (EIN / DOS / TROIS / NE / FEM / LIU / EXECUTION!)
    ctx.font = `800 ${size}px ${FONTS.mono}`;
    // Subtle additive optical glow behind crisp letterforms
    ctx.fillStyle = rgba(accent, (isClimax ? 0.34 : 0.24) * alpha);
    ctx.fillText(text, 0, 2);

    ctx.fillStyle = rgba(isClimax ? '#FFF4D6' : '#ECF8FF', 0.94 * alpha);
    ctx.fillText(text, 0, 0);

    // Hairline architectural underline
    const halfLine = Math.min(w * 0.22, text.length * size * 0.32 + 28);
    const g = ctx.createLinearGradient(-halfLine, 0, halfLine, 0);
    g.addColorStop(0, rgba(accent, 0));
    g.addColorStop(0.5, rgba(accent, 0.58 * alpha));
    g.addColorStop(1, rgba(accent, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-halfLine, size * 0.58);
    ctx.lineTo(halfLine, size * 0.58);
    ctx.stroke();
  } else {
    // Subtle rhythmic EXECUTION stamp during Sweeps 1–10
    ctx.font = `600 ${size}px ${FONTS.mono}`;
    ctx.fillStyle = rgba(accent, 0.56 * alpha);
    ctx.fillText(text, 0, 0);
  }

  if (sub) {
    ctx.font = `500 11px ${FONTS.mono}`;
    ctx.fillStyle = rgba(accent, 0.55 * alpha);
    ctx.fillText(sub, 0, size >= 44 ? size * 0.58 + 14 : 18);
  }

  ctx.restore();
}

/**
 * Main Entry: Render V5.0 Act VI Climax First-Person 360° LiDAR SLAM Sequence (147.66s – 162.77s).
 */
export function renderLidarExecutionScene(ctx, state) {
  const { w, h, t, beat, assets } = state;

  // 1. Pure pitch-black LiDAR sensor void (#020308)
  ctx.save();
  ctx.fillStyle = '#020308';
  ctx.fillRect(0, 0, w, h);

  const cloud1 = compileLidarCloud(assets?.lidar_room_1);
  const cloud2 = compileLidarCloud(assets?.lidar_room_2);
  const cloud3 = compileLidarCloud(assets?.lidar_room_3);

  // Subtle intro fade-in across first 0.14s (147.66–147.80s)
  const introAlpha = smoothstep(LIDAR_START_T, LIDAR_START_T + 0.14, t);

  // === PHASE 3B: WDT_TIMEOUT -> ASSERT nRST HARDWARE RESET (157.20s – 159.08s) ===
  if (t >= WDT_START_T && t < PHASE4_T) {
    renderWatchdogResetTerminal(ctx, w, h, t);
    drawLidarHud(ctx, w, h, {
      scanX: 0.5,
      rpmLabel: t < 158.22 ? '0000 [HALT]' : 'SPIN_UP',
      ptsCount: 0,
      statusLine: t >= 158.92 ? 'BOOT_OK // LIDAR_2X_READY' : 'WDT_RST // FLUSH MAP_BUF',
      statusHex: t >= 158.92 ? '#40F4FF' : '#FF2A55',
      isWdt: true,
    });
    ctx.restore();
    return;
  }

  // === PHASE 1 (147.66s – 151.352s): Sweeps 1–4 -> lidar_room_1 + Phantom Flash #1 ===
  if (t < PHASE2_T) {
    const elapsed = Math.max(0, t - LIDAR_START_T);
    const sweepIdx = clamp(Math.floor(elapsed / SLOW_SWEEP_DUR), 0, 3);
    const sweepFrac = (elapsed - sweepIdx * SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const scanX = lerp(-0.15, 1.15, sweepFrac);
    const waveR = sweepFrac * 1.12;

    const densities = [0.21, 0.44, 0.68, 0.92];
    const prevDensity = sweepIdx === 0 ? 0.18 : densities[sweepIdx - 1];
    const currDensity = lerp(prevDensity, densities[sweepIdx], easeOutCubic(sweepFrac));
    const unscannedDim = sweepIdx === 0 ? 0.08 : 1.0;

    const isFlash1 = t >= 150.10 && t <= 150.20;
    const ptsCount = renderLidarPointCloud(ctx, w, h, cloud1, {
      t,
      scanX,
      waveR,
      roomDensity: currDensity,
      baseBrightness: isFlash1 ? 0.24 : (0.76 + sweepIdx * 0.08) * introAlpha,
      unscannedDim,
    });

    if (!isFlash1) {
      drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
        alpha: introAlpha,
        isFast: false,
        t,
        cloud: cloud1,
      });
    } else {
      renderPhantomIllusionFlash(ctx, w, h, t, assets, 1);
    }

    const punch = easeOutExpo(1 - clamp(sweepFrac * 2.4, 0, 1));
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: '650',
      ptsCount: isFlash1 ? 0 : ptsCount,
      statusLine: isFlash1 ? 'ERR: NEAR_CLIP 0.22m' : 'OCCUPANCY: 0',
      statusHex: isFlash1 ? '#FF2A55' : '#40F4FF',
    });

    if (!isFlash1) {
      drawLidarBeatStamp(ctx, w, h, {
        text: 'E X E C U T I O N',
        sub: `SWEEP_0${sweepIdx + 1} / 12`,
        alpha: (0.42 + punch * 0.45) * introAlpha,
        punch,
        size: 20,
        accent: '#40F4FF',
      });
    }

    ctx.restore();
    return;
  }

  // === PHASE 2 (151.352s – 155.045s): Sweeps 5–8 -> lidar_room_2 (MOVED EMPTY CHAIR!) + Phantom Flash #2 ===
  if (t < PHASE3_T) {
    const elapsed = Math.max(0, t - PHASE2_T);
    const sweepIdx = clamp(Math.floor(elapsed / SLOW_SWEEP_DUR), 0, 3); // Sweeps 5..8
    const sweepFrac = (elapsed - sweepIdx * SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const scanX = lerp(-0.15, 1.15, sweepFrac);
    const waveR = sweepFrac * 1.12;

    // Crisp 0.12s horizontal scanline glitch at 151.352s as the chair silently moves to center
    const transitionJitter = t < PHASE2_T + 0.12 ? 1 - (t - PHASE2_T) / 0.12 : 0;
    const densities = [0.84, 0.90, 0.96, 1.00];
    const currDensity = densities[sweepIdx];

    const isFlash2 = t >= 153.66 && t <= 153.76;
    const ptsCount = renderLidarPointCloud(ctx, w, h, cloud2, {
      t,
      scanX,
      waveR,
      roomDensity: currDensity,
      baseBrightness: isFlash2 ? 0.22 : 0.94 + sweepIdx * 0.03,
      transitionJitter,
    });

    if (!isFlash2) {
      drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
        alpha: 1.0,
        isFast: false,
        t,
        cloud: cloud2,
      });
    } else {
      renderPhantomIllusionFlash(ctx, w, h, t, assets, 2);
    }

    const punch = easeOutExpo(1 - clamp(sweepFrac * 2.4, 0, 1));
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: '650',
      ptsCount: isFlash2 ? 0 : ptsCount,
      statusLine: isFlash2 ? 'ERR: NEAR_CLIP 0.19m' : 'OCCUPANCY: 0 // TARGET_NULL',
      statusHex: isFlash2 ? '#FF2A55' : '#40F4FF',
    });

    if (!isFlash2) {
      drawLidarBeatStamp(ctx, w, h, {
        text: 'E X E C U T I O N',
        sub: `SWEEP_0${sweepIdx + 5} / 12`,
        alpha: 0.45 + punch * 0.48,
        punch,
        size: 20,
        accent: '#40F4FF',
      });
    }

    ctx.restore();
    return;
  }

  // === PHASE 3A (155.045s – 157.20s): Sweeps 9–10 -> Multipath Interference Tear -> Darkness ===
  if (t < WDT_START_T) {
    const elapsed = Math.max(0, t - PHASE3_T);
    const tearLevel = smoothstep(PHASE3_T, 157.02, t);
    const collapseFade = 1 - smoothstep(156.78, WDT_START_T, t);
    const sweepIdx = clamp(Math.floor(elapsed / SLOW_SWEEP_DUR), 0, 2);
    const rawFrac = (elapsed % SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    // Erratic stuttering laser scan under multipath interference
    const stutter = (hash1D(Math.floor(t * 24), 853) - 0.5) * 0.26 * tearLevel;
    const scanX = lerp(-0.15, 1.15, clamp(rawFrac + stutter, 0, 1));
    const waveR = clamp(rawFrac * 1.12 + stutter * 0.5, 0, 1.15);

    const ptsCount = renderLidarPointCloud(ctx, w, h, cloud2, {
      t,
      scanX,
      waveR,
      roomDensity: clamp(1.0 - tearLevel * 0.42, 0.25, 1.0),
      baseBrightness: (0.95 - tearLevel * 0.22) * collapseFade,
      tearLevel,
    });

    // Broken crimson/amber multipath interference rings & scanline glitches
    drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
      alpha: collapseFade * 0.92,
      isFast: false,
      isTear: tearLevel > 0.25,
      t,
      cloud: cloud2,
    });

    if (tearLevel > 0.15 && collapseFade > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glitchLines = Math.floor(6 + tearLevel * 18);
      const gTick = Math.floor(t * 30);
      for (let k = 0; k < glitchLines; k++) {
        const gy = hash1D(k * 17 + gTick, 877) * h;
        const gx = hash1D(k * 29 + gTick, 881) * w * 0.4;
        const gw = (0.25 + hash1D(k * 31 + gTick, 883) * 0.75) * w;
        ctx.fillStyle = k % 3 === 0
          ? rgba('#FF9E2C', 0.24 * tearLevel * collapseFade)
          : rgba('#FF2A55', 0.28 * tearLevel * collapseFade);
        ctx.fillRect(gx, gy, gw, 1.4 + tearLevel * 2.2);
      }
      ctx.restore();
    }

    const jitterX = (hash1D(Math.floor(t * 24), 887) - 0.5) * 34 * tearLevel;
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: tearLevel > 0.55 ? 'ERR [STALL]' : '648 [JITTER]',
      ptsCount,
      statusLine: 'CRC_ERR // MULTIPATH_OVF',
      statusHex: '#FF2A55',
    });

    drawLidarBeatStamp(ctx, w, h, {
      text: 'E X E C U T I O N',
      sub: `CRC_ERR // SWEEP_${String(Math.min(10, sweepIdx + 9)).padStart(2, '0')}/12`,
      alpha: (0.68 + beat.pulse * 0.25) * collapseFade,
      punch: beat.pulse * 0.6,
      size: 22,
      accent: '#FF2A55',
      jitterX,
    });

    ctx.restore();
    return;
  }

  // === PHASE 4 (159.08s – 162.77s): 2X Accelerated Reboot Scan -> lidar_room_3 + EXECUTION! Climax ===
  const p4Elapsed = Math.max(0, t - PHASE4_T);
  const isClimax = t >= CLIMAX_T;

  let stepIdx = 0;
  let stepFrac = 0;
  if (!isClimax) {
    const rawStep = p4Elapsed / FAST_SWEEP_DUR;
    stepIdx = clamp(Math.floor(rawStep), 0, 5);
    stepFrac = clamp(rawStep - stepIdx, 0, 1);
  } else {
    stepIdx = 6;
    stepFrac = clamp((t - CLIMAX_T) / (LIDAR_END_T - CLIMAX_T), 0, 1);
  }

  // Rapid 2X left->right sweep across each countdown word (EIN..LIU)
  const sweepCycle = (p4Elapsed % FAST_SWEEP_DUR) / FAST_SWEEP_DUR;
  const scanX = lerp(-0.15, 1.15, sweepCycle);
  const waveR = sweepCycle * 1.15;

  // Progressive staged reveal of lidar_room_3 across EIN -> DOS -> TROIS -> NE -> FEM -> LIU -> EXECUTION!
  let roomDensity = 1.0;
  let knockedChairDensity = 1.0;
  let knockedChairBoost = 0.0;
  let figureLowerDensity = 1.0;
  let figureUpperDensity = 1.0;
  let eyeGlow = 0.0;
  let unscannedDim = 1.0;
  let knockedChairCallout = 0.0;
  let targetLockAlpha = 0.0;
  let statusLine = 'REBOOT_SCAN // 2X';
  let statusHex = '#40F4FF';

  if (stepIdx === 0) {
    // EIN (159.08–159.54s): Floor rings, left blinds & back desk snap back rapidly!
    roomDensity = lerp(0.36, 0.56, easeOutCubic(stepFrac));
    knockedChairDensity = 0.16;
    figureLowerDensity = 0.05;
    figureUpperDensity = 0.0;
    unscannedDim = 0.06;
    statusLine = 'MAP_REBUILD // 01_EIN';
  } else if (stepIdx === 1) {
    // DOS (159.54–160.00s): KNOCKED-OVER OFFICE CHAIR ON LEFT FLOOR flashes razor-crisp!
    roomDensity = lerp(0.58, 0.76, easeOutCubic(stepFrac));
    knockedChairDensity = 1.0;
    knockedChairBoost = 0.92;
    figureLowerDensity = 0.18;
    figureUpperDensity = 0.0;
    knockedChairCallout = smoothstep(0.05, 0.25, stepFrac);
    statusLine = 'ΔOBJ_01 // CHAIR_DISPLACED';
    statusHex = '#66F6FF';
  } else if (stepIdx === 2) {
    // TROIS (160.00–160.46s): Center wooden chair + Gemini-chan boots, legs & fluffy tail ignite!
    roomDensity = lerp(0.78, 0.89, easeOutCubic(stepFrac));
    knockedChairDensity = 1.0;
    knockedChairBoost = 0.35 * (1 - stepFrac);
    figureLowerDensity = lerp(0.72, 1.0, easeOutCubic(stepFrac));
    figureUpperDensity = lerp(0.08, 0.22, stepFrac);
    knockedChairCallout = (1 - stepFrac) * 0.55;
    statusLine = 'OCCUPANCY: 1 // ANOMALY_CTR';
    statusHex = '#A88CFF';
  } else if (stepIdx === 3) {
    // NE (160.46–160.93s): GEMINI-CHAN FULL SILHOUETTE (chin-in-hands, violet hair & cat ears) snaps to ~88%!
    roomDensity = lerp(0.90, 0.96, easeOutCubic(stepFrac));
    knockedChairDensity = 1.0;
    figureLowerDensity = 1.0;
    figureUpperDensity = lerp(0.68, 0.92, easeOutCubic(stepFrac));
    eyeGlow = lerp(0.08, 0.34, stepFrac);
    statusLine = 'TARGET_ACQ // d=2.15m';
    statusHex = '#C696FF';
  } else if (stepIdx === 4) {
    // FEM (160.93–161.39s): 100% razor-sharp reveal + magenta/gold heterochromatic eyes ignite vividly!
    roomDensity = 1.0;
    knockedChairDensity = 1.0;
    figureLowerDensity = 1.0;
    figureUpperDensity = 1.0;
    eyeGlow = lerp(0.62, 0.96, easeOutCubic(stepFrac));
    targetLockAlpha = smoothstep(0.55, 1.0, stepFrac) * 0.45;
    statusLine = 'TARGET_LOCK // d=2.15m';
    statusHex = '#FF6BB8';
  } else if (stepIdx === 5) {
    // LIU (161.39–161.58s): Full lock-on brackets + vivid heterochromia!
    roomDensity = 1.0;
    knockedChairDensity = 1.0;
    figureLowerDensity = 1.0;
    figureUpperDensity = 1.0;
    eyeGlow = 1.0;
    targetLockAlpha = 1.0;
    statusLine = 'TARGET_LOCK // d=2.15m // HR_SYNC';
    statusHex = '#40F4FF';
  } else {
    // EXECUTION! Climax (161.58–162.77s): Twin ✦ star flares + golden-violet radial shockwave across all 30k points!
    roomDensity = 1.0;
    knockedChairDensity = 1.0;
    figureLowerDensity = 1.0;
    figureUpperDensity = 1.0;
    eyeGlow = 1.0;
    targetLockAlpha = 1.0 - smoothstep(0.55, 1.0, stepFrac) * 0.45;
    statusLine = 'EXECUTION // HR_SYNC_LOCKED';
    statusHex = '#FFD466';
  }

  const shockR = isClimax ? lerp(0.08, 1.18, Math.pow(stepFrac, 0.78)) : -1;
  const shockStrength = isClimax ? smoothstep(0.0, 0.06, stepFrac) : 0.0;

  const ptsCount = renderLidarPointCloud(ctx, w, h, cloud3, {
    t,
    scanX,
    waveR,
    roomDensity,
    knockedChairDensity,
    knockedChairBoost,
    figureLowerDensity,
    figureUpperDensity,
    eyeGlow,
    baseBrightness: isClimax ? 1.08 + beat.pulse * 0.08 : 0.98,
    unscannedDim,
    shockR,
    shockStrength,
    isFast: true,
  });

  // 2X laser sweep plane (softens gracefully as the 30k-point golden-violet shockwave owns the climax)
  drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
    alpha: isClimax ? (1 - stepFrac * 0.65) * 0.52 : 0.96,
    isFast: true,
    t,
    cloud: cloud3,
    shockActive: shockStrength,
  });

  // Twin heterochromatic eyes (magenta left #FF3E9D, gold right #FFC94A)
  if (cloud3 && eyeGlow > 0.05) {
    const lx = cloud3.leftEye.nx * w;
    const ly = cloud3.leftEye.ny * h;
    const rx = cloud3.rightEye.nx * w;
    const ry = cloud3.rightEye.ny * h;

    if (isClimax) {
      const flarePeak = 0.72 + easeOutExpo(clamp(stepFrac * 3.0, 0, 1)) * 0.24 + beat.pulse * 0.08;
      drawEyeStarFlare(ctx, lx, ly, PALETTE.eyeMagenta, flarePeak, 0.03, 0.95, true);
      drawEyeStarFlare(ctx, rx, ry, PALETTE.eyeGold, flarePeak, -0.03, 0.95, true);
    } else {
      // Crisp tightly-separated iris glow building across NE -> FEM -> LIU (reserves full ✦ blaze for 161.58s!)
      const preFlare = eyeGlow * 0.58;
      const microSpike = stepIdx >= 4 ? 0.24 : 0.0;
      drawEyeStarFlare(ctx, lx, ly, PALETTE.eyeMagenta, preFlare, 0, microSpike, true);
      drawEyeStarFlare(ctx, rx, ry, PALETTE.eyeGold, preFlare, 0, microSpike, true);
    }
  }

  // Cold restrained HUD
  drawLidarHud(ctx, w, h, {
    scanX,
    rpmLabel: '1300 [2X]',
    ptsCount,
    statusLine,
    statusHex,
    knockedChairCallout,
    targetLockAlpha,
    shockActive: shockStrength,
  });

  // Upper-center crisp beat stamp (EIN / DOS / TROIS / NE / FEM / LIU / EXECUTION!)
  const words = ['EIN', 'DOS', 'TROIS', 'NE', 'FEM', 'LIU', 'EXECUTION!'];
  const word = words[stepIdx];
  const wordPunch = isClimax
    ? easeOutExpo(1 - clamp(stepFrac * 1.8, 0, 1))
    : easeOutExpo(1 - clamp(stepFrac * 2.5, 0, 1));
  const wordAccent = isClimax
    ? '#FFD466'
    : stepIdx === 4
      ? '#FF5EA8'
      : stepIdx === 3
        ? '#B88CFF'
        : '#40F4FF';

  drawLidarBeatStamp(ctx, w, h, {
    text: word,
    sub: isClimax ? 'SIM_TO_REAL // 30,000 PTS LOCKED' : `SCAN_2X // 0${stepIdx + 1}/06`,
    alpha: isClimax ? 0.98 : 0.92,
    punch: wordPunch,
    size: isClimax ? 62 : 54,
    accent: wordAccent,
    isClimax,
  });

  ctx.restore();
}
