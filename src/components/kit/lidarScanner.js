/**
 * V5.1 Act VI Climax (147.66s – 163.48s) — Pure-Code First-Person 360° LiDAR SLAM Engine
 *
 * STRICT CONSTITUTION:
 *   - 100% Pure Function f(t): ZERO Math.random(), ZERO cross-frame mutable state.
 *   - 100% Pure LiDAR Point-Cloud Optics: ZERO raw pasted JPEGs!
 *
 * V5.1 PACING ARCHITECTURE (Maximum Suspense & Delayed Climax Payoff):
 *   - Phase 1  (147.66s – 151.35s, Sweeps 1–4): Scrambled 11×7 tile-dropout + ±54→6px range scatter -> unreadable floating void dots + 80ms Phantom Flash #1 (150.10–150.18s)
 *   - Phase 2  (151.35s – 156.50s, Sweeps 5–9): Sweep 5 SLAM lock-in surge (first clear room view!) -> Sweep 6 crisp lab -> 80ms Phantom Flash #2 (153.62–153.70s) -> 154.00s drum-slam chair relocate to dead-center EMPTY!
 *   - Phase 3A (156.50s – 159.10s, 2.60s): Escalating multipath shear -> crimson/amber flyaways -> blackout
 *   - Phase 3B (159.10s – 159.68s, 0.58s): Blazing high-baud UART/dmesg Watchdog Reset terminal scroll flood -> BOOT_OK
 *   - Phase 4A (159.68s – 162.63s, 2.95s): Exponential angular spin-up (180 -> 2650 RPM) on composite knocked-chair + EMPTY center wooden chair (ZERO Gemini-chan spoiler!)
 *   - Phase 4B (162.63s – 163.48s, 0.85s < 1.0s!): Blazing laser-edge reveal on "[02:42.63] If I can" painting Gemini-chan into reality -> razor-crisp fine silhouette + separated ✦ eyes + 30k-point golden-violet shockwave -> HARD CUT at 163.48s!
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeOutCubic, easeOutExpo, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';

export const LIDAR_START_T = 147.66;
export const LIDAR_END_T = 163.48;

const SLOW_SWEEP_DUR = (60 / 130.0) * 2; // 0.923077s (exact 2-beat lockstep @ 130 BPM)
const PHASE2_T = LIDAR_START_T + 4 * SLOW_SWEEP_DUR; // 151.3523s (Sweep 5 SLAM lock-in)
const CHAIR_MOVE_T = 154.00;                         // Huge drum slam (rms=0.953) -> cloud2
const PHASE3A_T = 156.50;                            // Delayed +1.46s multipath tear start
const WDT_START_T = 159.10;                          // Fast 0.58s WDT terminal scroll flood
const PHASE4A_T = 159.68;                            // Exponential spin-up on knocked+empty chair
const REVEAL_T = 162.63;                             // "[02:42.63] If I can" instant Gemini-chan reveal!
const WIPE_DUR = 0.14;                               // 162.63s -> 162.77s hyper-speed laser wipe

const MAX_LIDAR_PTS = 34000;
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

// Authentic embedded RTOS / Ouster OS1-128 high-baud boot scroll flood lines (40 lines)
const WDT_BOOT_FLOOD_LINES = [
  { col: '#FF4668', txt: '[0.000] WDT_ISR: hard_trap(0xE404) -> nRST_LOW 120ms' },
  { col: '#FF5A78', txt: '[0.008] DMA_CH0..3: abort_xfer() flush_ring(0x20004000)' },
  { col: '#FF8A4C', txt: '[0.015] MEM_CLR: zero SLAM_OCTREE_BUF (0x00000000, 12.4MB)' },
  { col: '#FFB84D', txt: '[0.024] GPIO_A4: release nRST -> 3.30V [RISE=18ns]' },
  { col: '#FFB84D', txt: '[0.032] RCC_PLL: HSE=24MHz -> SYSCLK=480.0MHz LOCK' },
  { col: '#E2EEFF', txt: '[0.041] NVIC: irq_mask=0x000003FF priority_grp=4' },
  { col: '#E2EEFF', txt: '[0.049] SPI1: probe OUSTER_OS1_128 id=0xA4F2 rev=3.1' },
  { col: '#98F5FF', txt: '[0.058] SPI1: fpga_bitstream crc32=0x9C4E12B8 OK' },
  { col: '#E2EEFF', txt: '[0.067] I2C2: imu_icm42688p whoami=0x47 gyro_fs=2000dps' },
  { col: '#E2EEFF', txt: '[0.075] I2C2: imu_bias_cal gx=-0.002 gy=+0.001 gz=+0.000' },
  { col: '#98F5FF', txt: '[0.084] UART3: debug_bus baud=921600 8N1 dma_tx=ON' },
  { col: '#E2EEFF', txt: '[0.092] PWR_RAIL: VLD_12V=12.04V VAPD=148.2V STABLE' },
  { col: '#98F5FF', txt: '[0.101] APD_BIAS: temp_comp=27.4C gain_lut=LOADED' },
  { col: '#FFB84D', txt: '[0.110] FOC_DRV: motor_en=1 target_mode=EXP_SPINUP' },
  { col: '#FFB84D', txt: '[0.119] FOC_DRV: hall_align sector=03 theta_0=1.047rad' },
  { col: '#E2EEFF', txt: '[0.128] FOC_PWM: Iq_lim=4.5A Vbus=24.1V rpm=0180' },
  { col: '#98F5FF', txt: '[0.137] ENCODER: optical_index_z=DETECTED res=0.044deg' },
  { col: '#E2EEFF', txt: '[0.146] LASER_00..31: vcsel_bias=1.82V pulse=4.0ns OK' },
  { col: '#E2EEFF', txt: '[0.155] LASER_32..63: vcsel_bias=1.84V pulse=4.0ns OK' },
  { col: '#E2EEFF', txt: '[0.164] LASER_64..95: vcsel_bias=1.81V pulse=4.0ns OK' },
  { col: '#E2EEFF', txt: '[0.173] LASER_96..127: vcsel_bias=1.83V pulse=4.0ns OK' },
  { col: '#98F5FF', txt: '[0.182] TDC_ARRAY: 128ch_cal bin_res=15.6ps jitter<3ps' },
  { col: '#E2EEFF', txt: '[0.191] RX_DSP: multipath_reject_fir=BYPASS_FAST' },
  { col: '#E2EEFF', txt: '[0.200] RX_DSP: cfar_thresh=14.2dB near_clip=0.35m' },
  { col: '#98F5FF', txt: '[0.209] ETH_PHY: link_up 1000BASE-T udp_port=7502' },
  { col: '#E2EEFF', txt: '[0.218] SLAM_EKF: reset_pose x=0.000 y=0.000 z=1.120' },
  { col: '#E2EEFF', txt: '[0.227] SLAM_EKF: cov_diag=[0.01,0.01,0.01,0.002]' },
  { col: '#98F5FF', txt: '[0.236] VOXEL_MAP: alloc_grid 256x256x64 leaf=0.025m' },
  { col: '#E2EEFF', txt: '[0.245] KD_TREE: index_ready max_pts=30000 stride=32B' },
  { col: '#FFB84D', txt: '[0.254] FOC_PWM: rotor_accel=HIGH rpm=0420 sync=LOCK' },
  { col: '#98F5FF', txt: '[0.263] SYNC_TRIG: pps_ext=LOCKED phase_err=+0.004ms' },
  { col: '#E2EEFF', txt: '[0.272] DMA_STREAM: ring_buf=0x24000000 armed=TRUE' },
  { col: '#E2EEFF', txt: '[0.281] SAFETY_IC: class1_eye_safe_check=PASS' },
  { col: '#98F5FF', txt: '[0.290] LASER_BUS: master_gate=ARMED ch_mask=0xFFFF' },
  { col: '#E2EEFF', txt: '[0.299] ICP_CORE: threads=4 fixed_pov_lock=ENABLED' },
  { col: '#98F5FF', txt: '[0.308] DIFF_DET: delta_obj_tracker=ARMED thresh=0.12m' },
  { col: '#98F5FF', txt: '[0.317] SCHED: rt_loop=200Hz wdt_kick=500ms ARMED' },
  { col: '#40F4FF', txt: '[0.326] OS1_128: emission_enable(1) -> BEAM_HOT' },
  { col: '#40F4FF', txt: '[0.335] SLAM_SYS: handover -> LIDAR_EXP_SPINUP' },
  { col: '#ECFFFF', txt: '[0.344] BOOT_OK // LIDAR_ONLINE [0x08004000]' },
];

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
const COMPOSITE_CLOUD_CACHE = new WeakMap();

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
  const scrambleRank = new Float32Array(count);
  const scatterDx = new Float32Array(count);
  const scatterDy = new Float32Array(count);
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

    const h0 = hash1D(i, 6131);
    revealRank[i] = clamp(h0 * 0.82 + (1 - pw) * 0.18, 0, 0.9999);
    // Pure uniform scramble rank (ZERO brightness/furniture bias for unreadable Sweeps 1–4!)
    scrambleRank[i] = hash1D(i, 6421);
    scatterDx[i] = (hash1D(i, 6451) - 0.5) * 2;
    scatterDy[i] = (hash1D(i, 6481) - 0.5) * 2;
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
    scrambleRank,
    scatterDx,
    scatterDy,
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
 * Deterministically build composite knocked-over ergonomic chair + EMPTY dead-center wooden chair cloud
 * (Phase 4A: 159.68s – 162.63s) with ZERO Gemini-chan pixels leaked!
 *   - All points from cloud2 EXCEPT inside the upright ergonomic chair box [0.220..0.448, 0.435..0.835]
 *   - All points from cloud3 INSIDE [0.220..0.448, 0.435..0.835] where tag === 0 || tag === 4 (strictly excludes tag 1,2,3!)
 *   - Sorted deterministically by u ascending so laser binary-search ticks work identically.
 */
function compileKnockedEmptyCloud(cloud2, cloud3) {
  if (!cloud2) return null;
  if (!cloud3) return cloud2;

  let byThird = COMPOSITE_CLOUD_CACHE.get(cloud2);
  if (byThird && byThird.has(cloud3)) {
    return byThird.get(cloud3);
  }

  // Preserve cloud2's unbroken back-desk line at [0.412..0.448, 0.435..0.515] while swapping 100% of upright chair -> knocked chair
  const inChairBox = (pu, pv) =>
    pu >= 0.220 &&
    pu <= 0.448 &&
    pv <= 0.835 &&
    (pu < 0.412 ? pv >= 0.435 : pv >= 0.515);

  const picked = [];
  for (let i = 0; i < cloud2.count; i++) {
    const pu = cloud2.u[i];
    const pv = cloud2.v[i];
    if (inChairBox(pu, pv)) continue;
    picked.push({ src: cloud2, idx: i, u: pu, v: pv });
  }
  for (let i = 0; i < cloud3.count; i++) {
    const ptag = cloud3.tag[i];
    if (ptag !== 0 && ptag !== 4) continue;
    const pu = cloud3.u[i];
    const pv = cloud3.v[i];
    if (!inChairBox(pu, pv)) continue;
    picked.push({ src: cloud3, idx: i, u: pu, v: pv });
  }

  picked.sort((a, b) => a.u - b.u || a.v - b.v || a.idx - b.idx);

  const count = Math.min(MAX_LIDAR_PTS, picked.length);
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
  const scrambleRank = new Float32Array(count);
  const scatterDx = new Float32Array(count);
  const scatterDy = new Float32Array(count);
  const seedA = new Float32Array(count);
  const seedB = new Float32Array(count);
  const band = new Uint8Array(count);
  const twinklePhase = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const { src, idx } = picked[i];
    u[i] = src.u[idx];
    v[i] = src.v[idx];
    w[i] = src.w[idx];
    r[i] = src.r[idx];
    g[i] = src.g[idx];
    b[i] = src.b[idx];
    tag[i] = src.tag[idx];
    groundDist[i] = src.groundDist[idx];
    centerDist[i] = src.centerDist[idx];
    revealRank[i] = src.revealRank[idx];
    scrambleRank[i] = src.scrambleRank[idx];
    scatterDx[i] = src.scatterDx[idx];
    scatterDy[i] = src.scatterDy[idx];
    seedA[i] = src.seedA[idx];
    seedB[i] = src.seedB[idx];
    band[i] = src.band[idx];
    twinklePhase[i] = src.twinklePhase[idx];
  }

  const composite = {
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
    scrambleRank,
    scatterDx,
    scatterDy,
    seedA,
    seedB,
    band,
    twinklePhase,
    leftEye: cloud3.leftEye,
    rightEye: cloud3.rightEye,
  };

  if (!byThird) {
    byThird = new WeakMap();
    COMPOSITE_CLOUD_CACHE.set(cloud2, byThird);
  }
  byThird.set(cloud3, composite);
  return composite;
}

/**
 * Draw razor-sharp geometric 4-point star diffraction flare (✦) for heterochromatic eyes.
 * When tightIris=true (climax room portrait), iris bloom stays strictly bounded (<12px radius)
 * with needle-thin saturated diffraction spikes so twin eyes remain 100% separated & face-clear.
 */
function drawEyeStarFlare(ctx, x, y, primaryHex, intensity, angleOffset = 0, spikeScale = 1.0, tightIris = false) {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const outerR = tightIris ? 6.5 + intensity * 5.0 : 8 + intensity * 11;
  const innerR = tightIris ? 2.2 + intensity * 1.8 : 3.6 + intensity * 4.4;
  stampGlow(ctx, x, y, outerR, primaryHex, Math.min(0.90, 0.48 + intensity * 0.40), false);
  stampGlow(ctx, x, y, innerR, '#FFFFFF', Math.min(0.95, 0.56 + intensity * 0.36), false);

  if (intensity > 0.14 && spikeScale > 0.05) {
    const spike = easeOutCubic(clamp((intensity - 0.12) / 0.88, 0, 1)) * spikeScale;
    const longArm = tightIris ? 26 + spike * 68 : 26 + spike * 98;
    const vertArm = tightIris ? 22 + spike * 54 : 20 + spike * 72;
    const diagArm = tightIris ? 9 + spike * 20 : 10 + spike * 28;

    ctx.translate(x, y);
    ctx.rotate(angleOffset);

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

    drawNeedle(longArm, 0, mainHalfW, primaryHex, 0.92 * Math.min(1, spike * 1.15), tightIris ? 0.4 : 1.0);
    drawNeedle(0, vertArm, vertHalfW, primaryHex, 0.90 * Math.min(1, spike * 1.15), tightIris ? 0.4 : 1.0);
    drawNeedle(longArm * (tightIris ? 0.36 : 0.52), 0, coreHalfW, '#FFFFFF', 0.90 * Math.min(1, spike * 1.1), 1.0);
    drawNeedle(0, vertArm * (tightIris ? 0.38 : 0.52), coreHalfW, '#FFFFFF', 0.88 * Math.min(1, spike * 1.1), 1.0);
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
 * Supports velocity-stretched trail width for Phase 4A exponential spin-up & hyper-bright wipe edge for Phase 4B!
 */
function drawLaserSweepOptics(ctx, w, h, scanX, waveR, opts = {}) {
  const {
    alpha = 1.0,
    isFast = false,
    isTear = false,
    t = 0,
    cloud = null,
    shockActive = 0,
    trailWidthFrac = null,
    hyperWipe = false,
  } = opts;
  if (alpha <= 0.01) return;

  const beamX = scanX * w;
  const trailWidth = w * (trailWidthFrac !== null ? trailWidthFrac : (isFast ? 0.165 : 0.135));
  const edgeCol = isTear ? '#FF2A55' : hyperWipe ? '#88FBFF' : shockActive > 0.35 ? '#FFD466' : '#40F4FF';
  const coreCol = isTear ? '#FFD8E0' : hyperWipe ? '#FFFFFF' : '#ECFFFF';

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Synchronized concentric radial ground-distance wave (suppressed during climax shockwave & hyper-wipe)
  if (waveR > 0.02 && waveR < 1.18 && shockActive <= 0.02 && !hyperWipe) {
    const ox = w * 0.5;
    const oy = h * 1.04;
    const rx = waveR * w * 0.94;
    const ry = waveR * h * 0.56;
    const waveAlpha = (1 - smoothstep(0.75, 1.15, waveR)) * (isFast ? 0.30 : 0.22) * alpha;

    ctx.strokeStyle = rgba(edgeCol, waveAlpha);
    ctx.lineWidth = isFast ? 1.9 : 1.4;
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, 0, Math.PI, TAU);
    ctx.stroke();

    if (waveR > 0.12) {
      ctx.strokeStyle = rgba(edgeCol, waveAlpha * 0.42);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(ox, oy, rx * 0.88, ry * 0.88, 0, Math.PI, TAU);
      ctx.stroke();
    }
  }

  // 2. Volumetric laser scan plane trailing phosphor gradient
  if (beamX > -trailWidth && beamX < w + trailWidth) {
    const leadPad = hyperWipe ? 26 : 10;
    const grad = ctx.createLinearGradient(beamX - trailWidth, 0, beamX + leadPad, 0);
    grad.addColorStop(0.0, rgba(edgeCol, 0));
    grad.addColorStop(0.55, rgba(edgeCol, (hyperWipe ? 0.14 : isFast ? 0.06 : 0.04) * alpha));
    grad.addColorStop(0.86, rgba(edgeCol, (hyperWipe ? 0.42 : isFast ? 0.19 : 0.14) * alpha));
    grad.addColorStop(0.95, rgba(coreCol, (hyperWipe ? 0.88 : isFast ? 0.36 : 0.28) * alpha));
    grad.addColorStop(1.0, rgba(edgeCol, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(beamX - trailWidth, 0, trailWidth + leadPad, h);

    // Conical subtle perspective laser rays from bottom-center origin up to leading edge
    const originX = w * 0.5;
    const originY = h * 1.08;
    ctx.strokeStyle = rgba(edgeCol, (hyperWipe ? 0.26 : 0.11) * alpha);
    ctx.lineWidth = hyperWipe ? 1.4 : 1.0;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(beamX, h * 0.06);
    ctx.moveTo(originX, originY);
    ctx.lineTo(beamX, h * 0.52);
    ctx.stroke();

    // Razor-thin leading laser line
    ctx.strokeStyle = rgba(coreCol, (hyperWipe ? 1.0 : isFast ? 0.85 : 0.72) * alpha);
    ctx.lineWidth = hyperWipe ? 3.2 : isFast ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(beamX, 42);
    ctx.lineTo(beamX, h - 18);
    ctx.stroke();

    // Animated range-return tick blips where laser plane intersects cloud objects
    const tickSeed = Math.floor(t * 60);
    ctx.fillStyle = rgba(coreCol, (hyperWipe ? 0.96 : 0.80) * alpha);
    if (cloud) {
      let lo = 0;
      let hi = cloud.count - 1;
      const targetU = clamp(scanX - 0.008, 0, 1);
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cloud.u[mid] < targetU) lo = mid + 1;
        else hi = mid;
      }
      let ticksDrawn = 0;
      const maxTicks = hyperWipe ? 52 : 32;
      for (let i = lo; i < cloud.count && ticksDrawn < maxTicks; i += 5) {
        const pu = cloud.u[i];
        if (pu > scanX + 0.006) break;
        if (cloud.w[i] > 0.30) {
          const py = cloud.v[i] * h;
          const tickLen = (hyperWipe ? 8 : 4) + cloud.w[i] * (hyperWipe ? 20 : 11);
          ctx.fillRect(beamX - tickLen * 0.6, py - 0.65, tickLen, hyperWipe ? 1.6 : 1.2);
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
 * Phase 1 scramble/tile-dropout/scatter, multipath tearing, selective object highlights,
 * horizontal laser-edge clipping (uMin..uMax), and pure point-cloud golden-violet climax shockwave.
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
    unscannedDim = 1.0,
    persistenceFloor = 0.58,
    useScrambleRank = false,
    tileDropout = 0.0,      // 11×7 spatial patch masking for unreadable Sweeps 1–4
    tileSeed = 0,
    scatterPx = 0.0,        // uncalibrated range-registration scatter jitter (±54 -> 0px)
    transitionJitter = 0.0, // crisp 0.10s horizontal scanline glitch at 154.00s
    tearLevel = 0.0,        // multipath interference shear & crimson/amber false returns
    shockR = -1,            // radial golden-violet stardust shockwave radius (Phase 4B)
    shockStrength = 0.0,
    isFast = false,
    trailWindowOverride = null,
    uMin = -0.05,           // horizontal window clip for real-time laser-edge swap (162.63–162.77s)
    uMax = 1.05,
    leadBoost = 1.0,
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
  const rankArr = useScrambleRank ? cloud.scrambleRank : cloud.revealRank;
  const scDxArr = cloud.scatterDx;
  const scDyArr = cloud.scatterDy;
  const seedAArr = cloud.seedA;
  const seedBArr = cloud.seedB;
  const bandArr = cloud.band;
  const twkArr = cloud.twinklePhase;

  BUCKET_HEAD_BASE.fill(-1);
  BUCKET_HEAD_ADD.fill(-1);
  let activeBaseCount = 0;
  let activeAddCount = 0;
  let visibleCount = 0;

  const jitterTick = Math.floor(t * 30);
  const tearTick = Math.floor(t * 22);
  const scanSpan = 1.30; // [-0.15 .. 1.15]
  const leadWindow = (isFast ? 0.056 : 0.045) * leadBoost;
  const trailWindow = trailWindowOverride !== null ? trailWindowOverride : (isFast ? 0.24 : 0.19);
  const trailSpan = Math.max(0.05, 1.0 - persistenceFloor);

  for (let i = 0; i < count; i++) {
    const pu = uArr[i];
    if (pu < uMin || pu > uMax) continue;

    const ptag = tagArr[i];
    const pv = vArr[i];
    const pw = wArr[i];

    // 1. Progressive SLAM accumulation filter per semantic tag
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

    // 1b. Spatial 11×7 tile/patch dropout during Sweeps 1–4 so NO recognizable silhouette forms early!
    if (tileDropout > 0.005) {
      const tx = Math.min(10, Math.max(0, (pu * 11) | 0));
      const ty = Math.min(6, Math.max(0, (pv * 7) | 0));
      const tileH = hash1D(ty * 13 + tx + tileSeed * 97, 6529);
      if (tileH < tileDropout) continue;
    }

    // 2. Signed sweep lag behind active laser plane
    const ahead = pu > scanX;
    let dtSinceHit = scanX - pu;
    if (dtSinceHit < 0) dtSinceHit += scanSpan;

    if (ahead && unscannedDim < 0.99) {
      if (unscannedDim <= 0.02 || rankArr[i] > densityCap * unscannedDim) continue;
    }

    // 3. Spatial position + uncalibrated range scatter / transition jitter / multipath tear
    let px = pu * w;
    let py = pv * h;

    if (scatterPx > 0.05) {
      px += scDxArr[i] * scatterPx;
      py += scDyArr[i] * scatterPx * 0.72;
    }

    if (transitionJitter > 0.01) {
      const bIdx = bandArr[i];
      const hShift = (hash1D(bIdx + jitterTick * 37, 701) - 0.5) * 110 * transitionJitter;
      px += hShift;
    }

    let isFalseReturn = false;
    let isAmberReturn = false;
    if (tearLevel > 0.01) {
      const bIdx = bandArr[i];
      const bandRnd = hash1D(bIdx + tearTick * 53, 739);
      const bandDrop = bandRnd < tearLevel * 0.36;
      if (bandDrop && seedAArr[i] > 0.22) continue;

      const shearMag = (38 + 185 * tearLevel) * (bandRnd > 0.52 ? 1.0 : 0.42);
      const bandShear = (hash1D(bIdx * 7 + tearTick * 19, 751) - 0.5) * 2 * shearMag;
      px += bandShear;

      const flyChance = tearLevel * 0.26;
      if (seedAArr[i] < flyChance) {
        isFalseReturn = true;
        isAmberReturn = seedBArr[i] > 0.58;
        const flyDist = (35 + seedBArr[i] * 260) * tearLevel;
        const flyAng = (seedAArr[i] / Math.max(0.001, flyChance) - 0.5) * 2.4;
        px += Math.cos(flyAng) * flyDist * (seedBArr[i] > 0.5 ? 1 : -1);
        py += Math.sin(flyAng) * flyDist * 0.40;
      }
    }

    if (px < -8 || px > w + 8 || py < -8 || py > h + 8) continue;

    // 4. LiDAR Laser Illumination Physics (leading edge flare + trailing decay + ground wave pulse)
    const isLeading = dtSinceHit >= 0 && dtSinceHit < leadWindow;
    const trailGlow = dtSinceHit < trailWindow ? 1 - dtSinceHit / trailWindow : 0;
    const waveHit = waveR > 0 ? clamp(1 - Math.abs(gDistArr[i] - waveR) / 0.042, 0, 1) : 0;

    let cr = rArr[i];
    let cg = gArr[i];
    let cb = bArr[i];

    if (ptag === 0) {
      const lift = 0.86 + pw * 0.32;
      cr = Math.min(255, cr * lift * 0.85);
      cg = Math.min(255, cg * lift * 1.10 + 10);
      cb = Math.min(255, cb * lift * 1.18 + 18);
    } else if (ptag === 4) {
      const boost = 1.05 + knockedChairBoost * 0.72;
      cr = Math.min(255, cr * boost + knockedChairBoost * 95);
      cg = Math.min(255, cg * boost + knockedChairBoost * 120);
      cb = Math.min(255, cb * boost + knockedChairBoost * 135);
    } else if (ptag === 3) {
      const boost = 1.10 + pw * 0.18;
      cr = Math.min(255, cr * boost + 10);
      cg = Math.min(255, cg * boost + 8);
      cb = Math.min(255, cb * boost + 16);
    } else if (ptag === 1) {
      cr = 255;
      cg = Math.round(lerp(62, 130, eyeGlow * 0.5));
      cb = 165;
    } else if (ptag === 2) {
      cr = 255;
      cg = Math.round(lerp(200, 232, eyeGlow * 0.5));
      cb = Math.round(lerp(72, 128, eyeGlow * 0.5));
    }

    let intensity = baseBrightness * (persistenceFloor + trailSpan * trailGlow + 0.26 * waveHit);
    if (ahead && unscannedDim < 0.99) {
      intensity *= 0.38;
    }

    // Crisp fine dot sizing for Gemini-chan during Phase 4B climax (ZERO chunky white wash-out!)
    const isClimaxFigure = shockR >= 0 && shockStrength > 0.01 && ptag === 3;
    let dotW = isClimaxFigure
      ? (pw > 0.68 ? 1.48 : pw > 0.32 ? 1.28 : 1.05)
      : (pw > 0.55 ? 2.10 : pw > 0.28 ? 1.72 : 1.38);
    let dotH = dotW;
    let useAddPass = false;

    if (isLeading && !isClimaxFigure) {
      const edgeF = 1 - dtSinceHit / leadWindow;
      cr = Math.min(255, lerp(cr, 236, 0.72 * edgeF));
      cg = Math.min(255, lerp(cg, 255, 0.85 * edgeF));
      cb = 255;
      intensity = Math.max(intensity, 1.15);
      dotW = pw > 0.32 ? 2.5 + edgeF * 3.8 : 2.1;
      dotH = 1.50 + edgeF * 0.55;
      useAddPass = true;
    } else if (waveHit > 0.25 && !isClimaxFigure) {
      cr = Math.min(255, cr + 68 * waveHit);
      cg = Math.min(255, cg + 112 * waveHit);
      cb = Math.min(255, cb + 122 * waveHit);
      dotW *= 1.0 + waveHit * 0.32;
      dotH *= 1.0 + waveHit * 0.22;
      if (waveHit > 0.58) useAddPass = true;
    }

    if (ptag === 4 && knockedChairBoost > 0.35 && pw > 0.30) {
      dotW = Math.max(dotW, 2.25);
      dotH = Math.max(dotH, 1.85);
      useAddPass = true;
    }

    if ((ptag === 1 || ptag === 2) && eyeGlow > 0.15) {
      dotW = 2.4 + eyeGlow * 1.1;
      dotH = dotW;
      intensity = 1.22;
      useAddPass = true;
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
    } else if (tearLevel > 0.32 && seedBArr[i] > 0.76) {
      cr = Math.min(255, lerp(cr, 255, tearLevel * 0.65));
      cg = Math.round(cg * (1 - tearLevel * 0.55));
      cb = Math.round(cb * (1 - tearLevel * 0.35));
    }

    // 6. Climax Golden-Violet Radial LiDAR Shockwave (162.63s – 163.48s)
    // Pure 30k-point wavefront (zero flat geometric rings!): room & knocked-chair points blaze gold->violet,
    // while Gemini-chan (tag=3) stays razor-crisp in fine 1.05–1.48px lavender-cyan-pearl trim!
    if (shockR >= 0 && shockStrength > 0.01) {
      const cd = cDistArr[i];
      const delta = cd - shockR;
      if (ptag === 3) {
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
          cr = lerp(cr, 138, 0.36 * shockStrength);
          cg = lerp(cg, 214, 0.34 * shockStrength);
          cb = lerp(cb, 255, 0.42 * shockStrength);
        }
        if (Math.abs(delta) < 0.06) {
          const rimF = (1 - Math.abs(delta) / 0.06) * 0.40 * shockStrength;
          cr = lerp(cr, 255, rimF);
          cg = lerp(cg, 218, rimF);
          cb = lerp(cb, 150, rimF * 0.7);
        }
        intensity = clamp(0.84 + pw * 0.24, 0.65, 1.06) * twk;
        dotW = pw > 0.72 ? 1.48 : pw > 0.34 ? 1.28 : 1.05;
        dotH = dotW;
        useAddPass = pw > 0.92 && twk > 0.98;
      } else if (ptag !== 1 && ptag !== 2) {
        const crestHalfW = 0.095;
        const onCrest = Math.abs(delta) < crestHalfW;
        if (onCrest) {
          const crestF = (1 - Math.abs(delta) / crestHalfW) * shockStrength;
          cr = Math.min(255, lerp(cr, 255, 0.92 * crestF));
          cg = Math.min(255, lerp(cg, 224, 0.88 * crestF));
          cb = Math.min(255, lerp(cb, 126, 0.82 * crestF));
          dotW = Math.max(dotW, 2.2 + crestF * 2.4);
          dotH = Math.max(dotH, 1.85 + crestF * 0.85);
          intensity = Math.max(intensity, 1.26);
          useAddPass = true;
        } else if (delta < 0) {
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
 * Render ultra-brief 80ms corrupted close-up point-cloud / vector contour phantom flash right at the LiDAR lens!
 *   - Flash #1 (150.10–150.18s): fisheye_crt_contours double-exposed crimson-white near-clip
 *   - Flash #2 (153.62–153.70s): stardust_portrait violently zoomed right against lens
 */
function renderPhantomIllusionFlash(ctx, w, h, t, assets, flashId) {
  const cx = w * 0.5;
  const cy = h * 0.50;
  const tick = Math.floor(t * 60);

  ctx.save();
  ctx.fillStyle = 'rgba(2, 3, 8, 0.80)';
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'lighter';

  for (let s = 0; s < 18; s++) {
    const sy = hash1D(s * 13 + tick, flashId === 1 ? 901 : 947) * h;
    const sh = 1.5 + hash1D(s * 7 + tick, 911) * 5.0;
    const isWhite = s % 5 === 0;
    ctx.fillStyle = isWhite ? 'rgba(255, 232, 238, 0.24)' : 'rgba(255, 36, 78, 0.22)';
    ctx.fillRect(0, sy, w, sh);
  }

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

    const lf = contours.features?.leftEye;
    const rf = contours.features?.rightEye;
    if (lf && rf) {
      drawEyeStarFlare(ctx, ox + lf.nx * scaleW, oy + lf.ny * scaleH, PALETTE.eyeMagenta, 1.0, 0.08, 1.15);
      drawEyeStarFlare(ctx, ox + rf.nx * scaleW, oy + rf.ny * scaleH, PALETTE.eyeGold, 1.0, -0.08, 1.15);
    }
  }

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
 * Phase 3B (159.10s – 159.68s, 0.58s): Blazing high-baud UART/dmesg Watchdog Reset terminal scroll flood!
 *   - 159.10–159.22s (0.12s): Instant crimson WDT_TIMEOUT trap + CPU register dump
 *   - 159.22–159.61s (0.39s): High-speed (~75 lines/sec) 40-line embedded RTOS/LiDAR driver scroll flood
 *   - 159.61–159.68s (0.07s): Crisp cyan BOOT_OK // LIDAR_ONLINE + horizontal laser ignition line
 */
function renderWatchdogScrollFlood(ctx, w, h, t) {
  const localT = clamp(t - WDT_START_T, 0, PHASE4A_T - WDT_START_T);
  const isTrap = localT < 0.12;
  const isBootOk = localT >= 0.51;

  const leftX = Math.round(w * 0.17);
  const colW = Math.round(w * 0.66);
  const vpTop = Math.round(h * 0.23);
  const vpH = Math.round(h * 0.54);

  ctx.save();

  // Subtle dark CRT phosphor scanlines
  ctx.fillStyle = isBootOk ? 'rgba(64, 244, 255, 0.03)' : 'rgba(255, 42, 85, 0.022)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  const accentHex = isBootOk ? '#40F4FF' : isTrap ? '#FF2A55' : '#FFB84D';

  // Top trap / UART header hairline
  ctx.strokeStyle = rgba(accentHex, 0.62);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(leftX, vpTop - 16);
  ctx.lineTo(leftX + colW, vpTop - 16);
  ctx.stroke();

  ctx.fillStyle = rgba(accentHex, 0.96);
  ctx.fillRect(leftX, vpTop - 38, 10, 10);

  ctx.font = `700 17px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isBootOk
      ? 'BOOT_OK // LIDAR_ONLINE [SLAM_RECOVERY]'
      : isTrap
        ? 'WDT_TIMEOUT // ASSERT nRST [ERR=0xE404]'
        : 'UART3_921600 // RTOS_LIDAR_BOOT_SEQ',
    leftX + 18,
    vpTop - 33
  );

  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.50);
  ctx.fillText(`MCU_OS1 // T+${localT.toFixed(3)}s`, leftX + colW, vpTop - 33);

  if (isTrap) {
    // 159.10–159.22s: Instant crimson trap header + CPU register snapshot
    ctx.textAlign = 'left';
    ctx.font = `700 15.5px ${FONTS.mono}`;
    ctx.fillStyle = rgba('#FF2A55', 0.96);
    ctx.fillText('*** HARDWARE WATCHDOG FAULT :: SLAM_TASK_HUNG > 2000ms ***', leftX, vpTop + 26);

    ctx.font = `500 14.5px ${FONTS.mono}`;
    ctx.fillStyle = rgba('#FF7A94', 0.90);
    ctx.fillText('PC=0x0804F2A0   SP=0x2001FF80   LR=0x0801C9B4   WDT_SR=0x01', leftX, vpTop + 62);
    ctx.fillStyle = rgba('#FFB84D', 0.88);
    ctx.fillText('R0=0x0000E404   R1=0x24000000   PSR=0x61000000  nRST=ASSERT_LOW', leftX, vpTop + 92);
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.65);
    ctx.fillText('FLUSH_MAP_BUF(0x00000000) -> JUMP REBOOT_VECTOR 0x08004000', leftX, vpTop + 132);
  } else if (!isBootOk) {
    // 159.22–159.61s: Rapid high-baud 40-line terminal scroll flood clipped cleanly inside viewport!
    const floodT = clamp((localT - 0.12) / 0.39, 0, 1);
    const totalLines = WDT_BOOT_FLOOD_LINES.length;
    const lineH = 22;
    const visibleRows = Math.floor(vpH / lineH); // ~26 rows visible
    // Scroll swiftly across all 40 lines (~76 lines/sec)
    const headLine = lerp(8, totalLines, floodT);
    const scrollPx = Math.max(0, (headLine - visibleRows) * lineH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(leftX - 4, vpTop, colW + 8, vpH);
    ctx.clip();

    ctx.font = `500 14px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const maxDraw = Math.min(totalLines, Math.ceil(headLine));
    for (let i = 0; i < maxDraw; i++) {
      const y = vpTop + 6 + i * lineH - scrollPx;
      if (y + lineH < vpTop || y > vpTop + vpH) continue;
      const ln = WDT_BOOT_FLOOD_LINES[i];
      const topFade = clamp((y - vpTop) / 48, 0.28, 1.0);
      ctx.fillStyle = rgba(ln.col, 0.92 * topFade);
      ctx.fillText(ln.txt, leftX, y);
    }

    // Active blinking terminal cursor block on newest line
    const cursorY = vpTop + 6 + (maxDraw - 1) * lineH - scrollPx;
    if (cursorY >= vpTop && cursorY <= vpTop + vpH - 12) {
      ctx.fillStyle = rgba('#40F4FF', 0.92);
      ctx.fillRect(leftX + 540, cursorY + 2, 9, 14);
    }
    ctx.restore();

    // Bottom hairline & live fast progress
    ctx.strokeStyle = rgba('#40F4FF', 0.38);
    ctx.beginPath();
    ctx.moveTo(leftX, vpTop + vpH + 10);
    ctx.lineTo(leftX + colW * floodT, vpTop + vpH + 10);
    ctx.stroke();
  } else {
    // 159.61–159.68s: Crisp cyan BOOT_OK // LIDAR_ONLINE + horizontal laser ignition beam!
    const okP = clamp((localT - 0.51) / 0.07, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 34px ${FONTS.mono}`;
    ctx.fillStyle = rgba('#ECFFFF', 0.96);
    ctx.fillText('BOOT_OK // LIDAR_ONLINE', w * 0.5, h * 0.48);

    ctx.font = `500 13px ${FONTS.mono}`;
    ctx.fillStyle = rgba('#40F4FF', 0.80);
    ctx.fillText('OS1-128 ARMED  //  MAP_MEM: 00000  //  SPIN_UP: 180 -> 2650 RPM', w * 0.5, h * 0.535);

    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(0, h * 0.5, w, h * 0.5);
    grad.addColorStop(0.0, 'rgba(64, 244, 255, 0)');
    grad.addColorStop(0.5, rgba('#88FBFF', 0.72 * (0.45 + okP * 0.55)));
    grad.addColorStop(1.0, 'rgba(64, 244, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.5 - 2, w, 4);
  }

  ctx.restore();
}

/**
 * Draw restrained cold embedded LiDAR HUD (≤ 36% luminance contrast, zero prose).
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

  // 4. Subtle Knocked-Over Chair Delta Callout
  if (knockedChairCallout > 0.02) {
    const x1 = w * 0.235;
    const y1 = h * 0.525;
    const bw = w * 0.195;
    const bh = h * 0.225;
    const corner = 12;
    const a = knockedChairCallout * 0.52;
    ctx.strokeStyle = rgba('#40F4FF', a);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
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

  // 5. Gentle Target-Lock Corner Brackets framing Gemini-chan ONLY on Phase 4B reveal (162.63–163.48s)
  if (targetLockAlpha > 0.02) {
    const bx = w * 0.402;
    const by = h * 0.352;
    const bw = w * 0.196;
    const bh = h * 0.542;
    const arm = 18;
    const brCol = shockActive > 0.35 ? '#FFD466' : '#40F4FF';
    const a = targetLockAlpha * 0.46;

    ctx.strokeStyle = rgba(brCol, a);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx, by + arm);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + arm, by);
    ctx.moveTo(bx + bw - arm, by);
    ctx.lineTo(bx + bw, by);
    ctx.lineTo(bx + bw, by + arm);
    ctx.moveTo(bx, by + bh - arm);
    ctx.lineTo(bx, by + bh);
    ctx.lineTo(bx + arm, by + bh);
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
 * Draw crisp restrained beat-locked typography tucked cleanly in upper-center dark ceiling zone (y ≈ 110px).
 */
function drawLidarBeatStamp(ctx, w, h, stamp) {
  if (!stamp || !stamp.text || stamp.alpha <= 0.01) return;
  const { text, sub = '', alpha, punch = 0, size = 54, accent = '#40F4FF', isClimax = false, jitterX = 0 } = stamp;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = w * 0.5 + jitterX;
  const cy = isClimax ? 114 : size >= 44 ? 110 : 90;
  const scale = 1.0 + punch * (isClimax ? 0.07 : 0.055);

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (size >= 44) {
    ctx.font = `800 ${size}px ${FONTS.mono}`;
    ctx.fillStyle = rgba(accent, (isClimax ? 0.34 : 0.24) * alpha);
    ctx.fillText(text, 0, 2);

    ctx.fillStyle = rgba(isClimax ? '#FFF4D6' : '#ECF8FF', 0.94 * alpha);
    ctx.fillText(text, 0, 0);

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
 * Resolve exact vocal countdown stamp during Phase 4A (159.68s – 162.63s).
 */
function getPhase4AVocalStamp(t) {
  const cues = [
    { start: 159.54, end: 160.00, word: 'DOS', sub: 'SPIN_UP // 02/06', accent: '#40F4FF' },
    { start: 160.00, end: 160.46, word: 'TROIS', sub: 'SPIN_UP // 03/06', accent: '#40F4FF' },
    { start: 160.46, end: 160.92, word: 'NE', sub: 'SPIN_UP // 04/06', accent: '#66F6FF' },
    { start: 160.92, end: 161.38, word: 'FEM', sub: 'SPIN_UP // 05/06', accent: '#8CF8FF' },
    { start: 161.38, end: 161.58, word: 'LIU', sub: 'SPIN_UP // 06/06', accent: '#B8FBFF' },
    { start: 161.58, end: 162.63, word: 'EXECUTION!', sub: 'OCCUPANCY: 0 // TARGET_NULL', accent: '#40F4FF' },
  ];
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (t >= c.start && t < c.end) {
      const frac = clamp((t - c.start) / Math.max(0.15, c.end - c.start), 0, 1);
      return { ...c, frac };
    }
  }
  return { word: 'EXECUTION!', sub: 'OCCUPANCY: 0 // TARGET_NULL', accent: '#40F4FF', frac: 1 };
}

/**
 * Main Entry: Render V5.1 Act VI Climax First-Person 360° LiDAR SLAM Sequence (147.66s – 163.48s).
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
  const cloudKnockedEmpty = compileKnockedEmptyCloud(cloud2, cloud3);

  const introAlpha = smoothstep(LIDAR_START_T, LIDAR_START_T + 0.14, t);

  // ============================================================================================
  // PHASE 1 (147.66s – 151.352s, Sweeps 1–4): Scrambled & Unreadable Void Cloud + Flash #1
  // ============================================================================================
  if (t < PHASE2_T) {
    const elapsed = Math.max(0, t - LIDAR_START_T);
    const sweepIdx = clamp(Math.floor(elapsed / SLOW_SWEEP_DUR), 0, 3);
    const sweepFrac = (elapsed - sweepIdx * SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const scanX = lerp(-0.15, 1.15, sweepFrac);
    const waveR = sweepFrac * 1.12;

    // Aggressive density holdback + 11×7 tile dropout + uncalibrated ±54->6px range scatter
    const densBounds = [
      [0.035, 0.065],
      [0.065, 0.110],
      [0.110, 0.175],
      [0.175, 0.270],
    ];
    const tileDropouts = [0.68, 0.54, 0.38, 0.20];
    const scatterBounds = [
      [54, 42],
      [34, 24],
      [16, 10],
      [6, 2],
    ];
    const currDensity = lerp(densBounds[sweepIdx][0], densBounds[sweepIdx][1], sweepFrac);
    const tileDropout = tileDropouts[sweepIdx];
    const scatterPx = lerp(scatterBounds[sweepIdx][0], scatterBounds[sweepIdx][1], sweepFrac);
    const persistenceFloor = lerp(0.16, 0.38, sweepIdx / 3);
    const unscannedDim = sweepIdx === 0 ? 0.05 : 1.0;

    // Ultra-brief 80ms Phantom Flash #1 (150.10s – 150.18s)
    const isFlash1 = t >= 150.10 && t <= 150.18;
    const ptsCount = renderLidarPointCloud(ctx, w, h, cloud1, {
      t,
      scanX,
      waveR,
      roomDensity: currDensity,
      baseBrightness: isFlash1 ? 0.18 : (0.72 + sweepIdx * 0.07) * introAlpha,
      unscannedDim,
      persistenceFloor,
      useScrambleRank: true,
      tileDropout,
      tileSeed: sweepIdx + 1,
      scatterPx,
      trailWindowOverride: 0.14,
    });

    if (!isFlash1) {
      drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
        alpha: introAlpha * 0.90,
        isFast: false,
        t,
        cloud: null, // keep ticks sparse & mysterious while uncalibrated
      });
    } else {
      renderPhantomIllusionFlash(ctx, w, h, t, assets, 1);
    }

    const punch = easeOutExpo(1 - clamp(sweepFrac * 2.4, 0, 1));
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: '650',
      ptsCount: isFlash1 ? 0 : ptsCount,
      statusLine: isFlash1
        ? 'ERR: NEAR_CLIP 0.22m'
        : sweepIdx < 3
          ? 'CAL_UNSYNC // RANGE_DRIFT'
          : 'CAL_CONVERGING',
      statusHex: isFlash1 ? '#FF2A55' : '#40F4FF',
    });

    if (!isFlash1) {
      drawLidarBeatStamp(ctx, w, h, {
        text: 'E X E C U T I O N',
        sub: `SWEEP_0${sweepIdx + 1} / 12`,
        alpha: (0.40 + punch * 0.44) * introAlpha,
        punch,
        size: 20,
        accent: '#40F4FF',
      });
    }

    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 2 (151.352s – 156.50s, Sweeps 5–9): Sweep 5 SLAM Lock-In Surge + 154.00s Chair Move!
  // ============================================================================================
  if (t < PHASE3A_T) {
    const elapsed = Math.max(0, t - PHASE2_T);
    const sweepIdx = Math.floor(elapsed / SLOW_SWEEP_DUR); // 0=Sweep5, 1=Sweep6, 2=Sweep7, 3=Sweep8, 4+=Sweep9
    const sweepFrac = (elapsed - sweepIdx * SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const scanX = lerp(-0.15, 1.15, sweepFrac);
    const waveR = sweepFrac * 1.12;

    const afterChairMove = t >= CHAIR_MOVE_T;
    const activeCloud = afterChairMove ? cloud2 : cloud1;
    // Crisp 0.10s horizontal scanline glitch right on 154.00s drum slam!
    const transitionJitter = (t >= CHAIR_MOVE_T && t < CHAIR_MOVE_T + 0.10)
      ? 1 - (t - CHAIR_MOVE_T) / 0.10
      : 0;

    // Ultra-brief 80ms Phantom Flash #2 (153.62s – 153.70s)
    const isFlash2 = t >= 153.62 && t <= 153.70;

    let currDensity = 1.0;
    let statusLine = 'OCCUPANCY: 0';
    if (sweepIdx === 0) {
      // Sweep 5 (151.35–152.28s): SLAM LOCK-IN SURGE! First moment room snaps into focus!
      currDensity = lerp(0.30, 0.68, easeOutCubic(sweepFrac));
      statusLine = 'SLAM_LOCK // CAL_OK';
    } else if (sweepIdx === 1) {
      // Sweep 6 (152.28–153.20s): Crisp normal empty lab (cloud1)
      currDensity = lerp(0.68, 0.94, easeOutCubic(sweepFrac));
      statusLine = 'OCCUPANCY: 0';
    } else if (!afterChairMove) {
      // Sweep 7 pre-154.00s: cloud1 crisp + Flash #2 at 153.62–153.70s
      currDensity = 0.95;
      statusLine = 'OCCUPANCY: 0';
    } else {
      // 154.00s – 156.50s (Sweeps 8–9): cloud2 dead-center EMPTY wooden chair!
      currDensity = lerp(0.95, 1.00, clamp((t - CHAIR_MOVE_T) / 0.85, 0, 1));
      statusLine = 'OCCUPANCY: 0 // TARGET_NULL';
    }

    const ptsCount = renderLidarPointCloud(ctx, w, h, activeCloud, {
      t,
      scanX,
      waveR,
      roomDensity: currDensity,
      baseBrightness: isFlash2 ? 0.20 : 0.94 + Math.min(0.08, sweepIdx * 0.02),
      transitionJitter,
      persistenceFloor: sweepIdx === 0 ? lerp(0.42, 0.58, sweepFrac) : 0.58,
    });

    if (!isFlash2) {
      drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
        alpha: 1.0,
        isFast: false,
        t,
        cloud: activeCloud,
      });
    } else {
      renderPhantomIllusionFlash(ctx, w, h, t, assets, 2);
    }

    const punch = easeOutExpo(1 - clamp(sweepFrac * 2.4, 0, 1));
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: '650',
      ptsCount: isFlash2 ? 0 : ptsCount,
      statusLine: isFlash2 ? 'ERR: NEAR_CLIP 0.19m' : statusLine,
      statusHex: isFlash2 ? '#FF2A55' : '#40F4FF',
    });

    if (!isFlash2) {
      const displaySweep = Math.min(9, sweepIdx + 5);
      drawLidarBeatStamp(ctx, w, h, {
        text: 'E X E C U T I O N',
        sub: `SWEEP_0${displaySweep} / 12`,
        alpha: 0.45 + punch * 0.48,
        punch,
        size: 20,
        accent: '#40F4FF',
      });
    }

    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 3A (156.50s – 159.10s, 2.60s): Escalating Multipath Interference -> Pitch Blackout
  // ============================================================================================
  if (t < WDT_START_T) {
    const elapsed = Math.max(0, t - PHASE3A_T);
    let tearLevel = 0;
    let collapseFade = 1.0;
    let rpmLabel = '648 [JITTER]';
    let statusLine = 'WARN // MULTIPATH_ECHO';

    if (t < 157.35) {
      // 156.50–157.35s: Creeping shear, occasional crimson/amber multipath echoes, RPM jitter
      const u1 = clamp((t - PHASE3A_T) / 0.85, 0, 1);
      tearLevel = lerp(0.08, 0.34, u1);
      rpmLabel = `${Math.round(lerp(648, 612, u1))} [JITTER]`;
      statusLine = 'WARN // MULTIPATH_ECHO';
    } else if (t < 158.65) {
      // 157.35–158.65s: Severe multipath tearing, wide band dropouts, stuttering/stalling rotor
      const u2 = clamp((t - 157.35) / 1.30, 0, 1);
      tearLevel = lerp(0.34, 0.96, u2);
      rpmLabel = u2 > 0.5 ? 'ERR [STALL]' : `${Math.round(lerp(612, 240, u2 * 2))} [DRIFT]`;
      statusLine = 'CRC_ERR // MULTIPATH_OVF';
    } else {
      // 158.65–159.10s: Catastrophic signal collapse into pitch darkness (black by 159.05s)
      tearLevel = 1.0;
      collapseFade = 1 - smoothstep(158.65, 159.05, t);
      rpmLabel = '0000 [HALT]';
      statusLine = 'CRC_ERR // SIGNAL_LOST';
    }

    const rawFrac = (elapsed % SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const stutter = (hash1D(Math.floor(t * 24), 853) - 0.5) * 0.32 * tearLevel;
    const scanX = lerp(-0.15, 1.15, clamp(rawFrac + stutter, 0, 1));
    const waveR = clamp(rawFrac * 1.12 + stutter * 0.5, 0, 1.15);

    let ptsCount = 0;
    if (collapseFade > 0.01) {
      ptsCount = renderLidarPointCloud(ctx, w, h, cloud2, {
        t,
        scanX,
        waveR,
        roomDensity: clamp(1.0 - tearLevel * 0.52, 0.22, 1.0),
        baseBrightness: (0.96 - tearLevel * 0.20) * collapseFade,
        tearLevel,
      });

      drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
        alpha: collapseFade * 0.92,
        isFast: false,
        isTear: tearLevel > 0.22,
        t,
        cloud: cloud2,
      });

      if (tearLevel > 0.14) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glitchLines = Math.floor(4 + tearLevel * 20);
        const gTick = Math.floor(t * 30);
        for (let k = 0; k < glitchLines; k++) {
          const gy = hash1D(k * 17 + gTick, 877) * h;
          const gx = hash1D(k * 29 + gTick, 881) * w * 0.4;
          const gw = (0.25 + hash1D(k * 31 + gTick, 883) * 0.75) * w;
          ctx.fillStyle = k % 3 === 0
            ? rgba('#FF9E2C', 0.24 * tearLevel * collapseFade)
            : rgba('#FF2A55', 0.28 * tearLevel * collapseFade);
          ctx.fillRect(gx, gy, gw, 1.3 + tearLevel * 2.4);
        }
        ctx.restore();
      }
    }

    const jitterX = (hash1D(Math.floor(t * 24), 887) - 0.5) * 38 * tearLevel;
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel,
      ptsCount,
      statusLine,
      statusHex: tearLevel > 0.30 ? '#FF2A55' : '#FFB84D',
    });

    if (collapseFade > 0.05) {
      const swNum = Math.min(12, 10 + Math.floor(elapsed / SLOW_SWEEP_DUR));
      drawLidarBeatStamp(ctx, w, h, {
        text: 'E X E C U T I O N',
        sub: `CRC_ERR // SWEEP_${String(swNum).padStart(2, '0')}/12`,
        alpha: (0.68 + beat.pulse * 0.25) * collapseFade,
        punch: beat.pulse * 0.6,
        size: 22,
        accent: tearLevel > 0.30 ? '#FF2A55' : '#FFB84D',
        jitterX,
      });
    }

    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 3B (159.10s – 159.68s, 0.58s): Blazing High-Baud Terminal Scroll Flood Watchdog Reset
  // ============================================================================================
  if (t < PHASE4A_T) {
    renderWatchdogScrollFlood(ctx, w, h, t);
    const localWdt = t - WDT_START_T;
    drawLidarHud(ctx, w, h, {
      scanX: 0.5,
      rpmLabel: localWdt < 0.24 ? '0000 [HALT]' : localWdt < 0.51 ? 'SPIN_UP' : '0180 [ARMED]',
      ptsCount: 0,
      statusLine: localWdt >= 0.51 ? 'BOOT_OK // LIDAR_ONLINE' : 'WDT_RST // FLUSH MAP_BUF',
      statusHex: localWdt >= 0.51 ? '#40F4FF' : '#FF2A55',
      isWdt: true,
    });
    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 4A (159.68s – 162.63s, 2.95s): Exponential Accelerating Spin-Up on Knocked+Empty Chair!
  // ZERO Gemini-chan Spoiler! (180 -> 2650 RPM)
  // ============================================================================================
  if (t < REVEAL_T) {
    const dur4A = REVEAL_T - PHASE4A_T; // 2.95s
    const tau = clamp((t - PHASE4A_T) / dur4A, 0, 1);
    const expK = 2.20;
    const expNum = Math.exp(expK * tau) - 1;
    const expDen = Math.exp(expK) - 1;
    const velNorm = expNum / expDen; // [0..1] exponential angular velocity climb

    // Cumulative sweeps phi: 0 -> 6.67 (period drops exponentially from ~1.05s down to ~0.13s!)
    const phi = (dur4A * 0.62 / expK) * expNum;
    const sweepIdx = Math.floor(phi);
    const sweepFrac = phi - sweepIdx;
    const scanX = lerp(-0.15, 1.15, sweepFrac);
    const waveR = sweepFrac * 1.14;

    const rpmNow = Math.round(lerp(180, 2650, velNorm));
    const rpmTag = rpmNow >= 2000 ? ' [MAX]' : rpmNow >= 1100 ? ' [2X+]' : ' [ACCEL]';

    // Density builds across first 3 sweeps:
    //   Sweep 0: slow-motion recovery painting room out of black void
    //   Sweep 1: KNOCKED-OVER OFFICE CHAIR pops dramatically (ΔOBJ_01 // TILT=84°)
    //   Sweep 2+: full 100% crisp room + knocked chair + EMPTY centered wooden chair!
    let roomDensity = 1.0;
    let knockedChairDensity = 1.0;
    let knockedChairBoost = 0.0;
    let knockedChairCallout = 0.0;
    let unscannedDim = 1.0;
    let statusLine = 'OCCUPANCY: 0 // TARGET_NULL';
    let statusHex = '#40F4FF';

    if (sweepIdx === 0) {
      roomDensity = lerp(0.16, 0.48, easeOutCubic(sweepFrac));
      knockedChairDensity = lerp(0.14, 0.46, sweepFrac);
      unscannedDim = 0.05;
      statusLine = 'SPIN_UP // MAP_REBUILD';
    } else if (sweepIdx === 1) {
      roomDensity = lerp(0.48, 0.78, easeOutCubic(sweepFrac));
      knockedChairDensity = 1.0;
      knockedChairBoost = 0.94;
      knockedChairCallout = smoothstep(0.04, 0.22, sweepFrac);
      statusLine = 'ΔOBJ_01 // CHAIR_DISPLACED';
      statusHex = '#66F6FF';
    } else {
      roomDensity = lerp(0.78, 1.00, clamp((phi - 2.0) / 1.1, 0, 1));
      knockedChairDensity = 1.0;
      knockedChairBoost = sweepIdx === 2 ? 0.42 * (1 - sweepFrac) : 0.0;
      knockedChairCallout = sweepIdx === 2 ? (1 - sweepFrac) * 0.70 : 0.0;
      statusLine = 'OCCUPANCY: 0 // TARGET_NULL';
    }

    // Velocity-stretched phosphor trail sells tactile exponential acceleration!
    const trailWindowOverride = lerp(0.14, 0.34, velNorm);
    const trailWidthFrac = lerp(0.095, 0.245, velNorm);

    const ptsCount = renderLidarPointCloud(ctx, w, h, cloudKnockedEmpty, {
      t,
      scanX,
      waveR,
      roomDensity,
      knockedChairDensity,
      knockedChairBoost,
      baseBrightness: 0.96 + velNorm * 0.08,
      unscannedDim,
      isFast: velNorm > 0.35,
      trailWindowOverride,
    });

    drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
      alpha: 0.92 + velNorm * 0.08,
      isFast: velNorm > 0.35,
      t,
      cloud: cloudKnockedEmpty,
      trailWidthFrac,
    });

    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: `${String(rpmNow).padStart(4, '0')}${rpmTag}`,
      ptsCount,
      statusLine,
      statusHex,
      knockedChairCallout,
    });

    // Real vocal cue stamp (DOS / TROIS / NE / FEM / LIU / EXECUTION!)
    const vStamp = getPhase4AVocalStamp(t);
    const punch = easeOutExpo(1 - clamp(vStamp.frac * 2.5, 0, 1));
    drawLidarBeatStamp(ctx, w, h, {
      text: vStamp.word,
      sub: vStamp.sub,
      alpha: 0.92,
      punch,
      size: vStamp.word === 'EXECUTION!' ? 60 : 54,
      accent: vStamp.accent,
      isClimax: false,
    });

    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 4B (162.63s – 163.48s, STRICTLY 0.85s < 1.0s!):
  // "[02:42.63] If I can" Instant Blinding Laser-Edge Reveal of Gemini-chan -> Hard Cut at 163.48s!
  // ============================================================================================
  const p4bElapsed = Math.max(0, t - REVEAL_T);
  const p4bDur = LIDAR_END_T - REVEAL_T; // 0.85s
  const p4bFrac = clamp(p4bElapsed / p4bDur, 0, 1);

  const isWiping = p4bElapsed < WIPE_DUR;
  const wipeFrac = clamp(p4bElapsed / WIPE_DUR, 0, 1);
  const scanX = isWiping
    ? lerp(-0.05, 1.15, wipeFrac)
    : lerp(-0.15, 1.15, ((p4bElapsed - WIPE_DUR) % 0.14) / 0.14);

  // Expanding golden-violet radial shockwave carried purely by 30,000 real room points (zero flat geometric rings!)
  const shockStart = 0.05; // triggers right as wipe slices through Gemini-chan (~162.68s)
  const shockP = clamp((p4bElapsed - shockStart) / (p4bDur - shockStart), 0, 1);
  const shockR = shockP > 0 ? lerp(0.08, 1.22, Math.pow(shockP, 0.78)) : -1;
  const shockStrength = shockP > 0 ? smoothstep(0.0, 0.08, shockP) : 0.0;

  let ptsCount = 0;
  if (isWiping) {
    // REAL-TIME LASER-EDGE SWAP (162.63s – 162.77s):
    //   Ahead of beam (pu > scanX): STILL empty wooden chair (cloudKnockedEmpty)!
    //   Behind beam (pu <= scanX): ALREADY Gemini-chan sitting chin-in-hands (cloud3)!
    const aheadCount = renderLidarPointCloud(ctx, w, h, cloudKnockedEmpty, {
      t,
      scanX,
      waveR: -1,
      roomDensity: 1.0,
      knockedChairDensity: 1.0,
      baseBrightness: 0.98,
      uMin: scanX,
      uMax: 1.05,
      isFast: true,
    });
    const behindCount = renderLidarPointCloud(ctx, w, h, cloud3, {
      t,
      scanX,
      waveR: -1,
      roomDensity: 1.0,
      knockedChairDensity: 1.0,
      figureLowerDensity: 1.0,
      figureUpperDensity: 1.0,
      eyeGlow: scanX >= 0.49 ? 1.0 : 0.0,
      baseBrightness: 1.08,
      shockR,
      shockStrength,
      uMin: -0.05,
      uMax: scanX,
      isFast: true,
      leadBoost: 1.35,
    });
    ptsCount = aheadCount + behindCount;

    drawLaserSweepOptics(ctx, w, h, scanX, -1, {
      alpha: 1.0,
      isFast: true,
      hyperWipe: true,
      t,
      cloud: cloud3,
      trailWidthFrac: 0.14,
      shockActive: 1.0,
    });
  } else {
    // 162.77s – 163.48s (0.71s): Crystal-clear 30,000-pt Gemini-chan + expanding golden-violet point-cloud shockwave
    ptsCount = renderLidarPointCloud(ctx, w, h, cloud3, {
      t,
      scanX,
      waveR: -1,
      roomDensity: 1.0,
      knockedChairDensity: 1.0,
      figureLowerDensity: 1.0,
      figureUpperDensity: 1.0,
      eyeGlow: 1.0,
      baseBrightness: 1.06 + beat.pulse * 0.06,
      shockR,
      shockStrength,
      isFast: true,
    });

    // Subtle fast finishing laser ribbon receding as the golden-violet shockwave owns the climax
    drawLaserSweepOptics(ctx, w, h, scanX, -1, {
      alpha: (1 - p4bFrac * 0.65) * 0.42,
      isFast: true,
      t,
      cloud: cloud3,
      trailWidthFrac: 0.22,
      shockActive: shockStrength,
    });
  }

  // Snap on razor-sharp tightly-separated magenta & gold ✦ eye flares the instant scanX >= 0.49 (~162.70s)!
  const eyesRevealed = !isWiping || scanX >= 0.49;
  if (cloud3 && eyesRevealed) {
    const lx = cloud3.leftEye.nx * w;
    const ly = cloud3.leftEye.ny * h;
    const rx = cloud3.rightEye.nx * w;
    const ry = cloud3.rightEye.ny * h;
    const eyeElapsed = Math.max(0, p4bElapsed - 0.06);
    const flarePeak = 0.74 + easeOutExpo(clamp(eyeElapsed * 6.0, 0, 1)) * 0.24 + beat.pulse * 0.08;
    drawEyeStarFlare(ctx, lx, ly, PALETTE.eyeMagenta, flarePeak, 0.03, 0.96, true);
    drawEyeStarFlare(ctx, rx, ry, PALETTE.eyeGold, flarePeak, -0.03, 0.96, true);
  }

  drawLidarHud(ctx, w, h, {
    scanX,
    rpmLabel: '2650 [MAX]',
    ptsCount,
    statusLine: eyesRevealed ? 'OCCUPANCY: 1 // TARGET_LOCK' : 'SCAN_WIPE // ANOMALY',
    statusHex: eyesRevealed ? '#FFD466' : '#40F4FF',
    targetLockAlpha: eyesRevealed ? smoothstep(0.06, 0.16, p4bElapsed) : 0,
    shockActive: shockStrength,
  });

  const revealPunch = easeOutExpo(1 - clamp(p4bFrac * 2.2, 0, 1));
  drawLidarBeatStamp(ctx, w, h, {
    text: 'If I can',
    sub: 'SIM_TO_REAL // 30,000 PTS LOCKED',
    alpha: 0.98,
    punch: revealPunch,
    size: 62,
    accent: '#FFD466',
    isClimax: true,
  });

  ctx.restore();
}
