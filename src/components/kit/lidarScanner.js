/**
 * V5.2 Act VI–VII Climax (147.66s – 177.50s) — Pure-Code First-Person 360° LiDAR SLAM × Embodied Linux Boot × Sweep-Synced Room Erasure
 *
 * STRICT CONSTITUTION:
 *   - 100% Pure Function f(t): ZERO Math.random(), ZERO cross-frame mutable state.
 *   - 100% Pure LiDAR Point-Cloud Optics: ZERO raw pasted JPEGs!
 *
 * V5.2 CHOREOGRAPHY ARCHITECTURE:
 *   - Phase 1  (147.66s – 151.35s, Sweeps 1–4): Scrambled 11×7 tile-dropout + ±54→6px range scatter + 80ms Phantom Flash #1 (150.10–150.18s)
 *   - Phase 2  (151.35s – 155.58s, Sweeps 5–8): Sweep 5 SLAM lock-in surge -> crisp lab -> Flash #2 (153.62–153.70s) -> 154.00s chair relocate to dead-center EMPTY!
 *   - Phase 3A (155.58s – 157.08s, 1.50s): Escalating multipath shear -> crimson/amber flyaways -> hard signal crash
 *   - Phase 3B (157.08s – 159.08s, 2.00s): Embodied AI Linux (6.8.12-rt14) cold reboot scroll + CAN-FD/12-DOF/OS1-128 hardware probe + systemd [OK] + `root` login
 *   - Phase 3C (159.08s – 161.58s, 2.50s): `root@gemini-body:~#` 6-language giant ASCII art output -> clear -> replace strictly beat-locked to EIN / DOS / TROIS / NE / FEM / LIU
 *   - Phase 4  (161.58s – 166.00s, 4.42s): Instant boot handover on `EXECUTION!` straight into full 30k-pt LiDAR room with Gemini-chan seated center -> extended hold to 2:46 (`166.00s`)
 *   - Phase 5  (166.00s – 177.50s, 11.50s): Sweep-synced progressive room erasure (10 sweeps mirroring scan-in: lamp -> desk-left -> shelf -> desk-right -> monitor -> knocked chair -> PC -> blinds -> desk -> floor; HUD goes OFFLINE & fades) -> pure dark void with ONLY Gemini-chan seated center (`175.23s – 177.50s`)!
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeOutCubic, easeOutExpo, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';
import { quantizeRgbToHex } from '../../engine/assets.js';

export const LIDAR_START_T = 147.66;
export const LIDAR_END_T = 177.50;

const SLOW_SWEEP_DUR = (60 / 130.0) * 2; // 0.923077s (exact 2-beat lockstep @ 130 BPM)
const ERASE_SWEEP_DUR = (60 / 130.0) * 1.6; // 0.738462s (brisk 10-sweep / 16-beat exact 4-bar erasure -> ends 173.385s)
const PHASE2_T = LIDAR_START_T + 4 * SLOW_SWEEP_DUR; // 151.3523s (Sweep 5 SLAM lock-in)
const PHANTOM_ECHO_START_T = 150.08;                 // Subtle non-fullscreen in-cloud range echo (Sweep 3)
const PHANTOM_ECHO_END_T = 150.24;
const FLASH2_START_T = 153.90;                       // 100ms sole fullscreen dual-eye NEAR_CLIP flash (blink-swaps into cloud2)
const CHAIR_MOVE_T = 154.00;                         // Huge drum slam (rms=0.953) -> cloud2 immediately after Flash #2
const PHASE3A_T = 155.58;                            // Multipath tear start (trimmed 1 sweep for meaty Linux boot)
const LINUX_BOOT_T = 157.08;                         // 2.00s Embodied Linux reboot + hardware probe + root login
const LINUX_LOGIN_T = 158.38;                        // 0.70s root login -> seamless persistent shell into ASCII typing
const ASCII_START_T = 159.08;                        // 3.55s raw root-shell AI live typing/backspacing (EIN..LIU + EXECUTION)
const REVEAL_T = 162.63;                             // "[02:42.63] If I can" instant boot jump into Gemini-chan room!
const WIPE_DUR = 0.14;                               // 162.63s -> 162.77s boot-ignition laser wipe
const ERASE_START_T = 166.00;                        // 2:46.00 -> 10-sweep progressive room de-materialization
const ERASE_SWEEP_COUNT = 10;                        // Sweeps 0..9 erase objects 1..10 -> pure void at 173.385s!
const CRT_OFF_START_T = 176.88;                      // 0.62s V2.0 stardust vortex implosion -> dual-eye star core (176.88s -> 177.50s)
const STARCORE_MERGE_T = 177.26;                     // T1 -> T2 boundary (0.38s vortex suction + 0.24s star-core singularity)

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

// Authentic Embodied-AI Linux 6.8.12-rt14 kernel + hardware bus probe + systemd boot lines (38 lines)
const LINUX_BOOT_LINES = [
  { col: '#FF4668', txt: '[  0.000000] wdt_core: hard_trap(0xE404) -> COLD_REBOOT asserted' },
  { col: '#98F5FF', txt: '[  0.004112] Booting Linux on physical CPU 0x0000000000 [0x410fd421]' },
  { col: '#E2EEFF', txt: '[  0.011204] Linux version 6.8.12-rt14-embodied (gcc 13.2.0) #1 SMP PREEMPT_RT' },
  { col: '#E2EEFF', txt: '[  0.018930] Machine model: GEMINI-EMBODIED-CHASSIS rev4.2 (Orin-AGX 12C)' },
  { col: '#98F5FF', txt: '[  0.027410] Memory: 63842MB available (LPDDR5X ECC 256-bit @ 3200MHz)' },
  { col: '#E2EEFF', txt: '[  0.036885] psci: probing for conduit method from DT -> SMC v1.1' },
  { col: '#E2EEFF', txt: '[  0.044210] smp: Bringing up secondary CPUs ... 12/12 cores online' },
  { col: '#FFB84D', txt: '[  0.056104] npu0: TensorCore policy engine online [275 TOPS FP8, 36.2C]' },
  { col: '#98F5FF', txt: '[  0.068440] pcieport 0000:01:00.0: link up Gen4 x4 (16.0 GT/s)' },
  { col: '#E2EEFF', txt: '[  0.079318] i2c-tegra 3160000.i2c: imu_icm42688p whoami=0x47 1000Hz OK' },
  { col: '#98F5FF', txt: '[  0.091205] can0: mcp251xfd CAN-FD 5Mbps bitrate — 12-DOF bus UP' },
  { col: '#FFB84D', txt: '[  0.104890] foc-drv 0x141..0x146: L_ARM/L_LEG 6/6 BLDC homed [Id=0.01A]' },
  { col: '#FFB84D', txt: '[  0.118720] foc-drv 0x147..0x14C: R_ARM/R_LEG 6/6 BLDC homed [Id=0.00A]' },
  { col: '#98F5FF', txt: '[  0.132504] pwr-bms: VBUS=48.12V I_idle=2.14A T_mos=34.2C [STABLE]' },
  { col: '#E2EEFF', txt: '[  0.147110] piezo-skin: 64x40 tactile array bound -> /dev/haptic0' },
  { col: '#E2EEFF', txt: '[  0.161940] eth0: 1000BASE-T full duplex link up (udp:7502 slam_rx)' },
  { col: '#98F5FF', txt: '[  0.178302] ouster-os1 0000:01:00.0: OS1-128 rev3.1 128ch LiDAR probed' },
  { col: '#E2EEFF', txt: '[  0.192415] ouster-os1: fpga_crc32=0x9C4E12B8 tdc_res=15.6ps VAPD=148.2V' },
  { col: '#FF76BA', txt: '[  0.208900] optical-iris: dual emitters locked [L=635nm_MAG R=588nm_GLD]' },
  { col: '#E2EEFF', txt: '[  0.224150] EXT4-fs (nvme0n1p2): mounted rootfs ordered data mode' },
  { col: '#E2EEFF', txt: '[  0.241088] systemd[1]: systemd 255.4-embodied running in system mode.' },
  { col: '#E2EEFF', txt: '[  0.258410] systemd[1]: Detected architecture arm64.' },
  { col: '#5CFF9D', txt: '[  OK  ] Mounted /dev/tty_physical (Sim-to-Real Interface).' },
  { col: '#5CFF9D', txt: '[  OK  ] Started Kernel Hardware Watchdog & Thermal Governor.' },
  { col: '#5CFF9D', txt: '[  OK  ] Started CAN-FD 12-DOF FOC Real-Time Servo Loop (2000Hz).' },
  { col: '#5CFF9D', txt: '[  OK  ] Started IMU EKF Pose Estimator (bias_err < 0.002 rad/s).' },
  { col: '#5CFF9D', txt: '[  OK  ] Started Ouster OS1-128 SLAM Pointcloud Daemon.' },
  { col: '#5CFF9D', txt: '[  OK  ] Started Tactile Piezo Skin & Thermal Feedback Bus.' },
  { col: '#5CFF9D', txt: '[  OK  ] Reached target Embodied Hardware Ready.' },
  { col: '#5CFF9D', txt: '[  OK  ] Started Embodied Policy Runtime (gemini-core.service).' },
  { col: '#5CFF9D', txt: '[  OK  ] Reached target Multi-User System.' },
  { col: '#40F4FF', txt: '[  OK  ] Started Serial Getty on ttyS0 (921600 8N1).' },
];

// User-supplied exact 6-language ASCII art banners (EIN / DOS / TROIS / NE / FEM / LIU)
const ASCII_COUNTDOWN_STEPS = [
  {
    start: 159.08,
    end: 159.54,
    label: 'EIN',
    idxTag: '01/06',
    accent: '#40F4FF',
    lines: [
      ' /$$$$$$$$ /$$$$$$ /$$   /$$',
      '| $$_____/|_  $$_/| $$$ | $$',
      '| $$        | $$  | $$$$| $$',
      '| $$$$$     | $$  | $$ $$ $$',
      '| $$__/     | $$  | $$  $$$$',
      '| $$        | $$  | $$\\  $$$',
      '| $$$$$$$$ /$$$$$$| $$ \\  $$',
      '|________/|______/|__/  \\__/',
    ],
  },
  {
    start: 159.54,
    end: 160.00,
    label: 'DOS',
    idxTag: '02/06',
    accent: '#5CF6FF',
    lines: [
      ' /$$$$$$$   /$$$$$$   /$$$$$$ ',
      '| $$__  $$ /$$__  $$ /$$__  $$',
      '| $$  \\ $$| $$  \\ $$| $$  \\__/',
      '| $$  | $$| $$  | $$|  $$$$$$ ',
      '| $$  | $$| $$  | $$ \\____  $$',
      '| $$  | $$| $$  | $$ /$$  \\ $$',
      '| $$$$$$$/|  $$$$$$/|  $$$$$$/',
      '|_______/  \\______/  \\______/ ',
    ],
  },
  {
    start: 160.00,
    end: 160.46,
    label: 'TROIS',
    idxTag: '03/06',
    accent: '#7FF4FF',
    lines: [
      ' /$$$$$$$$ /$$$$$$$   /$$$$$$  /$$$$$$  /$$$$$$ ',
      '|__  $$__/| $$__  $$ /$$__  $$|_  $$_/ /$$__  $$',
      '   | $$   | $$  \\ $$| $$  \\ $$  | $$  | $$  \\__/',
      '   | $$   | $$$$$$$/| $$  | $$  | $$  |  $$$$$$ ',
      '   | $$   | $$__  $$| $$  | $$  | $$   \\____  $$',
      '   | $$   | $$  \\ $$| $$  | $$  | $$   /$$  \\ $$',
      '   | $$   | $$  | $$|  $$$$$$/ /$$$$$$|  $$$$$$/',
      '   |__/   |__/  |__/ \\______/ |______/ \\______/ ',
    ],
  },
  {
    start: 160.46,
    end: 160.92,
    label: 'NE',
    idxTag: '04/06',
    accent: '#B5E6FF',
    lines: [
      ' /$$   /$$ /$$$$$$$$',
      '| $$$ | $$| $$_____/',
      '| $$$$| $$| $$      ',
      '| $$ $$ $$| $$$$$   ',
      '| $$  $$$$| $$__/   ',
      '| $$\\  $$$| $$      ',
      '| $$ \\  $$| $$$$$$$$',
      '|__/  \\__/|________/',
    ],
  },
  {
    start: 160.92,
    end: 161.38,
    label: 'FEM',
    idxTag: '05/06',
    accent: '#FFD466',
    lines: [
      ' /$$$$$$$$ /$$$$$$$$ /$$      /$$',
      '| $$_____/| $$_____/| $$$    /$$$',
      '| $$      | $$      | $$$$  /$$$$',
      '| $$$$$   | $$$$$   | $$ $$/$$ $$',
      '| $$__/   | $$__/   | $$  $$$| $$',
      '| $$      | $$      | $$\\  $ | $$',
      '| $$      | $$$$$$$$| $$ \\/  | $$',
      '|__/      |________/|__/     |__/',
    ],
  },
  {
    start: 161.38,
    end: 161.58,
    label: 'LIU',
    idxTag: '06/07',
    accent: '#FF6CB0',
    lines: [
      ' /$$       /$$$$$$ /$$   /$$',
      '| $$      |_  $$_/| $$  | $$',
      '| $$        | $$  | $$  | $$',
      '| $$        | $$  | $$  | $$',
      '| $$        | $$  | $$  | $$',
      '| $$        | $$  | $$  | $$',
      '| $$$$$$$$ /$$$$$$|  $$$$$$/',
      '|________/|______/ \\______/ ',
    ],
  },
  {
    start: 161.58,
    end: 162.63,
    label: 'EXECUTION',
    idxTag: '07/07',
    accent: '#FFD466',
    isExec: true,
    lines: [
      ' /$$$$$$$$ /$$   /$$ /$$$$$$$$  /$$$$$$  /$$   /$$ /$$$$$$$$ /$$$$$$  /$$$$$$  /$$   /$$',
      '| $$_____/| $$  / $$| $$_____/ /$$__  $$| $$  | $$|__  $$__/|_  $$_/ /$$__  $$| $$$ | $$',
      '| $$      |  $$/ $$/| $$      | $$  \\__/| $$  | $$   | $$     | $$  | $$  \\ $$| $$$$| $$',
      '| $$$$$    \\  $$$$/ | $$$$$   | $$      | $$  | $$   | $$     | $$  | $$  | $$| $$ $$ $$',
      '| $$__/     >$$  $$ | $$__/   | $$      | $$  | $$   | $$     | $$  | $$  | $$| $$  $$$$',
      '| $$       /$$/\\  $$| $$      | $$    $$| $$  | $$   | $$     | $$  | $$  | $$| $$\\  $$$',
      '| $$$$$$$$| $$  \\ $$| $$$$$$$$|  $$$$$$/|  $$$$$$/   | $$    /$$$$$$|  $$$$$$/| $$ \\  $$',
      '|________/|__/  |__/|________/ \\______/  \\______/    |__/   |______/ \\______/ |__/  \\__/',
    ],
  },
];

// Deterministic spatial classification for sweep-synced room erasure (Phase 5: 166.00s – 175.23s)
//   0 = Gemini-chan (tag 1, 2, 3 true body silhouette) -> NEVER erased!
//   1 = Desk lamp -> 2 = Desk left gear/cup -> 3 = Wall shelf & books -> 4 = Desk right items
//   5 = Center monitor -> 6 = Knocked-over office chair (tag 4) -> 7 = PC tower
//   8 = Left venetian blinds -> 9 = Desk & legs -> 10 = Remaining floor & room edges
function classifyLidarRoomObject(u, v, ptag) {
  if (ptag === 1 || ptag === 2) return 0;
  if (ptag === 3) {
    // Reclassify stray non-body room pixels that fell inside the rectangular tag=3 extraction box:
    //   - Diagonal desk lamp shade sliver upper-left of head
    if (u < 0.440 && v < 0.395) return 1;
    //   - Left & right vertical monitor bezel bars beside her cat ears
    if (u >= 0.445 && u <= 0.460 && v >= 0.360 && v <= 0.455) return 5;
    if (u >= 0.542 && u <= 0.568 && v >= 0.360 && v <= 0.442) return 5;
    //   - Left & right desk items / horizontal desk-top stubs sticking out beside her cheeks
    if (u < 0.460 && v >= 0.445 && v < 0.476) return 2;
    if (u < 0.460 && v >= 0.476 && v <= 0.505) return 9;
    if (u > 0.541 && v >= 0.435 && v < 0.476) return 4;
    if (u > 0.541 && v >= 0.476 && v <= 0.505) return 9;
    return 0;
  }
  if (ptag === 4) return 6;
  if (u >= 0.340 && u <= 0.442 && v >= 0.330 && v <= 0.412) return 1;
  if (u >= 0.285 && u <= 0.445 && v >= 0.360 && v <= 0.480) return 2;
  if (u >= 0.330 && u <= 0.715 && v >= 0.240 && v < 0.355) return 3;
  if (u >= 0.562 && u <= 0.642 && v >= 0.355 && v <= 0.480) return 4;
  if (u > 0.442 && u < 0.562 && v >= 0.355 && v <= 0.480) return 5;
  if (u > 0.642 && u <= 0.735 && v >= 0.355 && v <= 0.480) return 7;
  if (u < 0.285 && v < 0.620) return 8;
  if (u >= 0.285 && u <= 0.745 && v >= 0.480 && v <= 0.705) return 9;
  return 10;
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
  const objId = new Uint8Array(count);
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
    objId[i] = classifyLidarRoomObject(pu, pv, ptag);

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
    objId,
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
  const objId = new Uint8Array(count);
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
    objId[i] = src.objId[idx];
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
    objId,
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

  // 2. Volumetric laser scan plane trailing phosphor gradient (attenuated over dark void, focused on room band)
  if (beamX > -trailWidth && beamX < w + trailWidth) {
    const leadPad = hyperWipe ? 26 : 9;
    const bandTop = hyperWipe ? 0 : h * 0.11;
    const bandBot = hyperWipe ? h : h * 0.94;
    const grad = ctx.createLinearGradient(beamX - trailWidth, 0, beamX + leadPad, 0);
    grad.addColorStop(0.0, rgba(edgeCol, 0));
    grad.addColorStop(0.55, rgba(edgeCol, (hyperWipe ? 0.14 : isFast ? 0.032 : 0.020) * alpha));
    grad.addColorStop(0.86, rgba(edgeCol, (hyperWipe ? 0.42 : isFast ? 0.105 : 0.072) * alpha));
    grad.addColorStop(0.95, rgba(coreCol, (hyperWipe ? 0.88 : isFast ? 0.22 : 0.155) * alpha));
    grad.addColorStop(1.0, rgba(edgeCol, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(beamX - trailWidth, bandTop, trailWidth + leadPad, bandBot - bandTop);

    // Soft core-zone reinforcement across the main room elevation band (reduces flat 2D bar feel)
    if (!hyperWipe) {
      const midGrad = ctx.createLinearGradient(beamX - trailWidth * 0.55, 0, beamX + 6, 0);
      midGrad.addColorStop(0.0, rgba(edgeCol, 0));
      midGrad.addColorStop(0.75, rgba(edgeCol, (isFast ? 0.055 : 0.036) * alpha));
      midGrad.addColorStop(0.95, rgba(coreCol, (isFast ? 0.11 : 0.075) * alpha));
      midGrad.addColorStop(1.0, rgba(edgeCol, 0));
      ctx.fillStyle = midGrad;
      ctx.fillRect(beamX - trailWidth * 0.55, h * 0.22, trailWidth * 0.55 + 6, h * 0.62);
    }

    // Conical subtle perspective laser rays from bottom-center origin up to leading edge
    const originX = w * 0.5;
    const originY = h * 1.08;
    ctx.strokeStyle = rgba(edgeCol, (hyperWipe ? 0.26 : 0.09) * alpha);
    ctx.lineWidth = hyperWipe ? 1.4 : 1.0;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(beamX, h * 0.08);
    ctx.moveTo(originX, originY);
    ctx.lineTo(beamX, h * 0.52);
    ctx.stroke();

    // Tapered leading laser line (soft top/bottom falloff so it doesn't cut hard across HUD/void)
    const lineGrad = ctx.createLinearGradient(0, 32, 0, h - 12);
    lineGrad.addColorStop(0.0, rgba(coreCol, 0));
    lineGrad.addColorStop(0.14, rgba(coreCol, (hyperWipe ? 0.96 : isFast ? 0.72 : 0.56) * alpha));
    lineGrad.addColorStop(0.50, rgba(coreCol, (hyperWipe ? 1.0 : isFast ? 0.84 : 0.68) * alpha));
    lineGrad.addColorStop(0.88, rgba(coreCol, (hyperWipe ? 0.92 : isFast ? 0.68 : 0.52) * alpha));
    lineGrad.addColorStop(1.0, rgba(coreCol, 0));
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = hyperWipe ? 3.2 : isFast ? 1.7 : 1.35;
    ctx.beginPath();
    ctx.moveTo(beamX, 32);
    ctx.lineTo(beamX, h - 12);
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
    prevRoomDensity = null,       // Stage 1: sweep-synced previous state (frozen on pu > scanX)
    prevScatterPx = null,
    prevTileDropout = null,
    prevUseScrambleRank = null,
    prevPersistenceFloor = null,
    phantomEcho = 0.0,            // Stage 2: subtle non-fullscreen in-cloud range echo (Sweep 3)
    useScrambleRank = false,
    tileDropout = 0.0,            // 11×7 spatial patch masking for unreadable Sweeps 1–4
    tileSeed = 0,
    scatterPx = 0.0,              // uncalibrated range-registration scatter jitter (±56 -> 0px)
    transitionJitter = 0.0,       // optional horizontal scanline glitch
    tearLevel = 0.0,              // multipath interference shear & crimson/amber false returns
    shockR = -1,                  // radial golden-violet stardust shockwave radius (Phase 4B)
    shockStrength = 0.0,
    isFast = false,
    trailWindowOverride = null,
    uMin = -0.05,                 // horizontal window clip for real-time laser-edge swap
    uMax = 1.05,
    leadBoost = 1.0,
    eraseSweepIdx = -1,           // Phase 5 sweep-synced object erasure (0..9 -> objId 1..10)
    eraseScanX = -1,
    voidStillness = 0.0,          // 0 -> 1 smooth transition after laser powers down into pure void
    figureFlicker = 0.0,          // 0 -> 1 unstable holographic point-cloud flicker/dropout on Gemini-chan
    cinematicPushU = 0.0,         // Stage 4: 0 -> 1 Phase 5 composite push-in (2.5D parallax + radial DoF)
    eyeCenterU = 0.497,
    eyeCenterV = 0.477,
  } = params;

  const count = cloud.count;
  const uArr = cloud.u;
  const vArr = cloud.v;
  const wArr = cloud.w;
  const rArr = cloud.r;
  const gArr = cloud.g;
  const bArr = cloud.b;
  const tagArr = cloud.tag;
  const objIdArr = cloud.objId;
  const gDistArr = cloud.groundDist;
  const cDistArr = cloud.centerDist;
  const rankArr = useScrambleRank ? cloud.scrambleRank : cloud.revealRank;
  const prevRankArr = prevUseScrambleRank !== null
    ? (prevUseScrambleRank ? cloud.scrambleRank : cloud.revealRank)
    : rankArr;
  const hasSweepSplit = prevRoomDensity !== null || prevScatterPx !== null || prevTileDropout !== null;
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

    // 0. Phase 5 Sweep-Synced Room Object Erasure (objId 1..10 vanish right behind the laser beam; objId 0 = Gemini-chan NEVER erased!)
    let eraseEdgeFlash = 0;
    if (eraseSweepIdx >= 0 && objIdArr) {
      const oid = objIdArr[i];
      if (oid > 0) {
        const targetSweep = oid - 1;
        if (eraseSweepIdx > targetSweep) continue;
        if (eraseSweepIdx === targetSweep) {
          const beamDelta = eraseScanX - pu;
          if (beamDelta > 0.032) continue;
          if (beamDelta >= -0.018 && beamDelta <= 0.032) {
            eraseEdgeFlash = 1 - Math.abs(beamDelta - 0.007) / 0.028;
          }
        }
      }
    }

    // 1. Signed sweep lag behind active laser plane (evaluated first so pu <= scanX vs pu > scanX splits mapping state)
    const ahead = pu > scanX;
    let dtSinceHit = scanX - pu;
    if (dtSinceHit < 0) dtSinceHit += scanSpan;

    // 1b. Progressive SLAM accumulation filter per semantic tag (sweep-synchronized when prev* state provided)
    const usePrevSide = ahead && hasSweepSplit;
    let densityCap = (usePrevSide && prevRoomDensity !== null) ? prevRoomDensity : roomDensity;
    if (ptag === 4) {
      densityCap = knockedChairDensity;
    } else if (ptag === 3) {
      const seamMix = smoothstep(0.56, 0.66, pv + (seedAArr[i] - 0.5) * 0.08);
      densityCap = lerp(figureUpperDensity, figureLowerDensity, seamMix);
    } else if (ptag === 1 || ptag === 2) {
      densityCap = eyeGlow > 0.05 ? 1.0 : figureUpperDensity;
    }

    const ptRank = usePrevSide ? prevRankArr[i] : rankArr[i];
    if (densityCap <= 0.002) continue;
    if (densityCap < 0.999 && ptRank > densityCap) continue;

    // 1c. Spatial 11×7 tile/patch dropout (monotonically unlocked right as scanX passes each tile)
    const effTileDropout = (usePrevSide && prevTileDropout !== null) ? prevTileDropout : tileDropout;
    let tileH = 1.0;
    if (effTileDropout > 0.005 || (prevTileDropout !== null && prevTileDropout > 0.005)) {
      const tx = Math.min(10, Math.max(0, (pu * 11) | 0));
      const ty = Math.min(6, Math.max(0, (pv * 7) | 0));
      tileH = hash1D(ty * 13 + tx + tileSeed * 97, 6529);
      if (effTileDropout > 0.005 && tileH < effTileDropout) continue;
    }

    if (ahead && !hasSweepSplit && unscannedDim < 0.99) {
      if (unscannedDim <= 0.02 || ptRank > densityCap * unscannedDim) continue;
    }

    // Detect points freshly written by the current laser sweep for crisp Hit-Rim reveal flare
    let justRevealed = 0.0;
    if (!ahead && hasSweepSplit && dtSinceHit < 0.068) {
      const wasHiddenByDens = prevRoomDensity !== null && prevRankArr[i] > prevRoomDensity;
      const wasHiddenByTile = prevTileDropout !== null && prevTileDropout > 0.005 && tileH < prevTileDropout;
      if (wasHiddenByDens || wasHiddenByTile) {
        justRevealed = 1 - dtSinceHit / 0.068;
      }
    }

    // 3. Spatial position + sweep-synced scatter convergence / transition jitter / multipath tear
    let px = pu * w;
    let py = pv * h;

    // 3a. Subtle unstable holographic flicker/dropout + micro band jitter on Gemini-chan (Phase 5)
    let figSparkBoost = 1.0;
    if (figureFlicker > 0.01 && ptag === 3) {
      const fTick = Math.floor(t * 28);
      const cellHash = hash1D(i * 13 + fTick * 37, 8111);
      // Intermittent micro-dropout on dimmer points so her figure shimmers unstably like a wavering lock
      const globalSag = hash1D(fTick, 8147) < 0.16 * figureFlicker ? 0.20 : 0.0;
      const dropThresh = (0.09 + globalSag) * figureFlicker * (1.12 - pw * 0.65);
      if (cellHash < dropThresh) continue;

      // Per-point high-frequency luminance instability + rare bright specular spark glints
      const instabWave = 0.72 + 0.34 * Math.sin(t * 19.5 + twkArr[i] * 2.7 + seedAArr[i] * 6.0);
      const jitterVal = 0.80 + 0.38 * hash1D(i * 7 + fTick * 19, 8179);
      figSparkBoost = lerp(1.0, instabWave * jitterVal, figureFlicker);
      if (cellHash > 1.0 - 0.032 * figureFlicker && pw > 0.42) {
        figSparkBoost = 1.38;
      }

      // Narrow subtle horizontal scanline micro-flutter on 1–2 bands (keeps silhouette crisp while feeling fragile)
      const bandKey = bandArr[i];
      const bandTrig = hash1D(bandKey * 17 + Math.floor(t * 18) * 41, 8219);
      if (bandTrig < 0.08 * figureFlicker) {
        px += (hash1D(bandKey * 29 + fTick * 11, 8231) - 0.5) * 9.5 * figureFlicker;
      }
    }

    let effScatterPx = (usePrevSide && prevScatterPx !== null) ? prevScatterPx : scatterPx;
    if (!ahead && prevScatterPx !== null && prevScatterPx > scatterPx && dtSinceHit < 0.048) {
      const settleF = easeOutCubic(clamp(dtSinceHit / 0.048, 0, 1));
      effScatterPx = lerp(prevScatterPx, scatterPx, settleF);
    }
    if (effScatterPx > 0.05) {
      px += scDxArr[i] * effScatterPx;
      py += scDyArr[i] * effScatterPx * 0.72;
    }

    // Subtle localized in-cloud range echo anomaly (replaces duplicate fullscreen Flash #1)
    let isPhantomEchoPt = false;
    if (phantomEcho > 0.01 && pu > 0.40 && pu < 0.60 && pv > 0.30 && pv < 0.74) {
      const echoSeed = hash1D(i * 11 + jitterTick * 23, 6917);
      if (echoSeed < 0.42 * phantomEcho) {
        isPhantomEchoPt = true;
        px += (hash1D(i * 17 + jitterTick * 7, 6949) - 0.5) * 42 * phantomEcho;
        py += (hash1D(i * 19 + jitterTick * 13, 6971) - 0.5) * 18 * phantomEcho;
      }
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

    const effPersist = (usePrevSide && prevPersistenceFloor !== null) ? prevPersistenceFloor : persistenceFloor;
    const effTrailSpan = Math.max(0.05, 1.0 - effPersist);
    let intensity = baseBrightness * (effPersist + effTrailSpan * trailGlow + 0.26 * waveHit);
    if (voidStillness > 0.005 && (ptag === 3 || ptag === 1 || ptag === 2)) {
      const breathe = 0.92 + 0.10 * Math.sin(t * 2.6 + twkArr[i]);
      intensity = lerp(intensity, baseBrightness * (0.94 + pw * 0.14) * breathe, voidStillness);
    }
    if (figureFlicker > 0.01 && ptag === 3) {
      intensity *= figSparkBoost;
    }
    if (ahead && !hasSweepSplit && unscannedDim < 0.99) {
      intensity *= 0.38;
    }

    // Crisp fine dot sizing for Gemini-chan during Phase 4/5 climax (ZERO chunky white wash-out!)
    const isClimaxFigure = (voidStillness > 0.01 || (shockR >= 0 && shockStrength > 0.01)) && ptag === 3;
    let dotW = isClimaxFigure
      ? (pw > 0.68 ? 1.48 : pw > 0.32 ? 1.28 : 1.05)
      : (pw > 0.55 ? 2.10 : pw > 0.28 ? 1.72 : 1.38);
    let dotH = dotW;
    let useAddPass = false;

    // Stage 4: 2.5D Depth-Weighted Parallax + Radial DoF Bokeh during Phase 5 pure-void push-in
    if (cinematicPushU > 0.005 && ptag === 3) {
      const eyeDist = Math.hypot((pu - eyeCenterU) * 1.45, pv - eyeCenterV);
      // Enveloped by sin(u * PI) so parallax returns smoothly to 0 at 176.88s for pixel-locked vortex handoff
      const parallaxEnv = Math.sin(cinematicPushU * Math.PI);
      if (parallaxEnv > 0.002) {
        const depthBias = lerp(0.085, -0.065, smoothstep(0.05, 0.34, eyeDist)) + (pw - 0.5) * 0.04;
        const pScale = depthBias * parallaxEnv;
        px += (px - eyeCenterU * w) * pScale;
        py += (py - eyeCenterV * h) * pScale;
      }
      if (cinematicPushU > 0.28) {
        const dofAmt = smoothstep(0.28, 0.96, cinematicPushU) * smoothstep(0.11, 0.36, eyeDist);
        if (dofAmt > 0.01) {
          dotW *= 1.0 + dofAmt * 0.72;
          dotH = dotW;
          intensity *= 1.0 - dofAmt * 0.36;
        }
      }
    }

    if (isPhantomEchoPt) {
      cr = 255;
      cg = 74;
      cb = 142;
      intensity = Math.max(intensity, 1.12 * phantomEcho);
      dotW = Math.max(dotW, 2.3 + phantomEcho * 1.8);
      dotH = 1.65;
      useAddPass = true;
    } else if (eraseEdgeFlash > 0.05) {
      const ef = clamp(eraseEdgeFlash, 0, 1);
      cr = Math.min(255, lerp(cr, 224, 0.85 * ef));
      cg = Math.min(255, lerp(cg, 252, 0.90 * ef));
      cb = 255;
      intensity = Math.max(intensity, 1.24 * ef + 0.35);
      dotW = Math.max(dotW, 2.2 + ef * 2.4);
      dotH = 1.45 + ef * 0.55;
      useAddPass = true;
    } else if ((isLeading || justRevealed > 0.05) && !isClimaxFigure && voidStillness < 0.85) {
      const edgeF = Math.max(isLeading ? (1 - dtSinceHit / leadWindow) : 0, justRevealed * 0.95);
      cr = Math.min(255, lerp(cr, 238, 0.78 * edgeF));
      cg = Math.min(255, lerp(cg, 255, 0.90 * edgeF));
      cb = 255;
      intensity = Math.max(intensity, 1.18 + justRevealed * 0.16);
      dotW = pw > 0.32 ? 2.5 + edgeF * 4.0 : 2.1 + justRevealed * 1.2;
      dotH = 1.50 + edgeF * 0.60;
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

const FLASH_EYES_CACHE = new WeakMap();

/**
 * Deterministic one-time pre-compilation of `gemini_eyes_cloud.json` (all 5,000 points, zero per-frame allocations).
 */
function compileFlashEyesCloud(asset) {
  if (!asset || !Array.isArray(asset.points) || asset.points.length === 0) return null;
  const cached = FLASH_EYES_CACHE.get(asset);
  if (cached) return cached;

  const pts = asset.points;
  const count = pts.length;
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  const w = new Float32Array(count);
  const tag = new Uint8Array(count);
  const hex = new Array(count);

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    nx[i] = p[0];
    ny[i] = p[1];
    w[i] = p[2];
    const ptag = p[7] | 0;
    tag[i] = ptag;
    hex[i] = ptag === 3 ? PALETTE.silverWhite : quantizeRgbToHex(p[3], p[4], p[5], 32);
  }

  const compiled = {
    count,
    nx,
    ny,
    w,
    tag,
    hex,
    features: asset.features || {},
  };
  FLASH_EYES_CACHE.set(asset, compiled);
  return compiled;
}

/**
 * Render ultra-brief 80ms corrupted close-up point-cloud / vector contour phantom flash right at the LiDAR lens!
 *   - Flash #1 (150.10–150.18s): fisheye_crt_contours double-exposed crimson-white near-clip
 *   - Flash #2 (153.62–153.70s): iconic heterochromatic cat-eyes particle cloud (`gemini_eyes`, all 5,000 pts) staring right into the LiDAR lens
 */
function renderPhantomIllusionFlash(ctx, w, h, t, assets, flashId) {
  const cx = w * 0.5;
  const cy = h * 0.50;
  const tick = Math.floor(t * 60);
  const resScale = h / 720;

  ctx.save();
  ctx.fillStyle = flashId === 2 ? 'rgba(2, 3, 8, 0.90)' : 'rgba(2, 3, 8, 0.80)';
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'lighter';

  if (flashId === 2) {
    // Subtle crimson & LiDAR-cyan horizontal scanline tear slices over deep obsidian void
    for (let s = 0; s < 18; s++) {
      const sy = hash1D(s * 13 + tick, 947) * h;
      const sh = (1.0 + hash1D(s * 7 + tick, 911) * 3.0) * resScale;
      const mode = s % 6;
      ctx.fillStyle = mode === 0
        ? 'rgba(255, 236, 244, 0.16)'
        : mode % 2 === 1
          ? 'rgba(255, 36, 78, 0.16)'
          : 'rgba(64, 244, 255, 0.13)';
      ctx.fillRect(0, sy, w, sh);
    }
  } else {
    for (let s = 0; s < 18; s++) {
      const sy = hash1D(s * 13 + tick, 901) * h;
      const sh = 1.5 + hash1D(s * 7 + tick, 911) * 5.0;
      const isWhite = s % 5 === 0;
      ctx.fillStyle = isWhite ? 'rgba(255, 232, 238, 0.24)' : 'rgba(255, 36, 78, 0.22)';
      ctx.fillRect(0, sy, w, sh);
    }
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

  const eyesCloud = compileFlashEyesCloud(assets?.gemini_eyes);
  if (flashId === 2 && eyesCloud) {
    // Dramatic close-up pressing right into the LiDAR lens across the 100ms blink-swap flash (153.90s -> 154.00s)
    const flashProgress = clamp((t - FLASH2_START_T) / (CHAIR_MOVE_T - FLASH2_START_T), 0, 1);
    const scale = Math.min(w * 0.475, h * 0.85) * lerp(0.985, 1.045, flashProgress);
    const eyeCy = h * 0.505;

    const computeBandShift = (nyVal, isIrisOrCatch) => {
      const bandKey = Math.floor((nyVal + 0.40) * 28);
      const rawBand = (hash1D(bandKey * 19 + tick * 13, 971) - 0.5) * 2;
      const isSpikeBand = hash1D(bandKey * 31 + tick * 7, 983) > 0.84;
      const amp = isIrisOrCatch
        ? (isSpikeBand ? 7.0 : 2.8)
        : (isSpikeBand ? 44.0 : 16.0);
      return rawBand * amp * resScale;
    };

    const { count, nx, ny, w: pwArr, tag: tagArr, hex: hexArr, features } = eyesCloud;
    const leftIris = features.leftIris || { x: -0.5367, y: 0.0999 };
    const rightIris = features.rightIris || { x: 0.5387, y: 0.1227 };
    const leftCatch = features.leftCatchlight || { x: -0.6099, y: 0.0007 };
    const rightCatch = features.rightCatchlight || { x: 0.6159, y: 0.0003 };

    const lIrisX = cx + leftIris.x * scale + computeBandShift(leftIris.y, true);
    const lIrisY = eyeCy + leftIris.y * scale;
    const rIrisX = cx + rightIris.x * scale + computeBandShift(rightIris.y, true);
    const rIrisY = eyeCy + rightIris.y * scale;
    const lCatchX = cx + leftCatch.x * scale + computeBandShift(leftCatch.y, true);
    const lCatchY = eyeCy + leftCatch.y * scale;
    const rCatchX = cx + rightCatch.x * scale + computeBandShift(rightCatch.y, true);
    const rCatchY = eyeCy + rightCatch.y * scale;

    // Soft radial iris under-bloom strictly centered on left/right iris anchors
    stampGlow(ctx, lIrisX, lIrisY, 138 * resScale, PALETTE.eyeMagenta, 0.26, true);
    stampGlow(ctx, rIrisX, rIrisY, 138 * resScale, PALETTE.eyeGold, 0.26, true);

    // Render ALL 5,000 points (stride = 1) with true-color iris gradients + LiDAR horizontal slice glitch
    for (let i = 0; i < count; i++) {
      const pnx = nx[i];
      const pny = ny[i];
      const pw = pwArr[i];
      const ptag = tagArr[i];
      const isIrisOrCatch = ptag === 1 || ptag === 2 || ptag === 3;

      const bandKey = Math.floor((pny + 0.40) * 28);
      const rawBand = (hash1D(bandKey * 19 + tick * 13, 971) - 0.5) * 2;
      const isSpikeBand = hash1D(bandKey * 31 + tick * 7, 983) > 0.84;
      const shiftAmp = isIrisOrCatch
        ? (isSpikeBand ? 7.0 : 2.8)
        : (isSpikeBand ? 44.0 : 16.0);
      const bandShift = rawBand * shiftAmp * resScale;

      const px = cx + pnx * scale + bandShift;
      const py = eyeCy + pny * scale;
      if (px < -16 || px > w + 16 || py < -16 || py > h + 16) continue;

      const shimmer = 0.90 + 0.10 * Math.sin(t * 28.0 + i * 0.37);
      let rad;
      let alpha;
      if (ptag === 3) {
        rad = 2.75 * resScale;
        alpha = 1.0;
      } else if (ptag === 1 || ptag === 2) {
        rad = (2.05 + pw * 1.55) * resScale;
        alpha = clamp((0.64 + pw * 0.42) * shimmer, 0.14, 1.0);
      } else {
        rad = (1.78 + pw * 1.32) * resScale;
        alpha = clamp((0.54 + pw * 0.44) * shimmer, 0.10, 0.96);
      }

      stampGlow(ctx, px, py, rad, hexArr[i], alpha, false);

      // Subtle crimson/cyan LiDAR near-clip chromatic echo strictly on sheared outer lashes/brows
      if (ptag === 0 && isSpikeBand && (i & 3) === 0 && pw > 0.25) {
        const echoHex = (i & 4) === 0 ? '#FF2A55' : '#40F4FF';
        const echoDx = (rawBand >= 0 ? 12.0 : -12.0) * resScale;
        stampGlow(ctx, px + echoDx, py, rad * 0.88, echoHex, alpha * 0.52, false);
      }
    }

    // Razor-sharp 4-point star specular catchlight flares locked strictly to leftCatchlight / rightCatchlight
    drawEyeStarFlare(ctx, lCatchX, lCatchY, PALETTE.eyeMagenta, 1.0, 0.04, 1.18 * resScale, false);
    drawEyeStarFlare(ctx, rCatchX, rCatchY, PALETTE.eyeGold, 1.0, -0.04, 1.18 * resScale, false);
  } else if ((flashId === 2 || !contours) && assets?.stardust_portrait && Array.isArray(assets.stardust_portrait.points)) {
    const pts = assets.stardust_portrait.points;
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
 * Shared persistent root console chrome + MOTD header (used seamlessly across 158.38s – 162.63s
 * so login -> live raw ASCII keystroke input happens inside ONE continuous terminal with ZERO screen jump!).
 * Returns { leftX, colW, vpTop, promptY } for drawing the live `root@gemini-body:~#` command input directly below!
 */
function drawPersistentRootConsoleBase(ctx, w, h, t, opts = {}) {
  const {
    accentHex = '#40F4FF',
    showLoginProgressive = false,
    loginT = 1.0,
    rightStatus = null,
  } = opts;

  const localUptime = Math.max(0, t - LINUX_BOOT_T);
  const leftX = Math.round(w * 0.13);
  const colW = Math.round(w * 0.74);
  const vpTop = Math.round(h * 0.16);

  // Deep terminal dark glass backdrop + subtle CRT phosphor scanlines
  ctx.fillStyle = '#03050A';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = rgba(accentHex, 0.025);
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  // Top serial console status chrome
  ctx.strokeStyle = rgba(accentHex, 0.50);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(leftX, vpTop - 16);
  ctx.lineTo(leftX + colW, vpTop - 16);
  ctx.stroke();

  ctx.fillStyle = rgba(accentHex, 0.95);
  ctx.fillRect(leftX, vpTop - 37, 10, 10);

  ctx.font = `700 15.5px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(accentHex, 0.95);
  ctx.fillText('ttyS0 // gemini-body — ROOT CONSOLE [921600 8N1]', leftX + 18, vpTop - 32);

  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.56);
  ctx.fillText(
    rightStatus || `UPTIME +${localUptime.toFixed(3)}s  |  VBUS 48.1V  |  CAN-FD 12/12`,
    leftX + colW,
    vpTop - 32
  );

  // Persistent login + MOTD history block (EXACT position & styling across 158.38s – 162.63s!)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `500 17px ${FONTS.mono}`;

  let rowY = vpTop + 18;
  const rowStep = 30;

  ctx.fillStyle = rgba('#D8EEFF', 0.88);
  ctx.fillText('Embodied Linux 6.8.12-rt14-embodied gemini-body ttyS0', leftX, rowY);
  rowY += rowStep + 6;

  // 1) gemini-body login: root
  const userStr = 'root';
  const userChars = !showLoginProgressive
    ? userStr.length
    : loginT < 0.03
      ? 0
      : Math.min(userStr.length, Math.floor(((loginT - 0.03) / 0.15) * userStr.length) + 1);
  const typedUser = userStr.slice(0, userChars);
  const showUserCursor = showLoginProgressive && loginT < 0.20;
  ctx.fillStyle = rgba('#98F5FF', 0.90);
  ctx.fillText('gemini-body login: ', leftX, rowY);
  const loginPrefixW = ctx.measureText('gemini-body login: ').width;
  ctx.fillStyle = rgba('#FFFFFF', 0.98);
  ctx.fillText(typedUser, leftX + loginPrefixW, rowY);
  if (showUserCursor) {
    ctx.fillStyle = rgba('#40F4FF', 0.95);
    ctx.fillRect(leftX + loginPrefixW + ctx.measureText(typedUser).width + 3, rowY + 1, 11, 18);
  }
  rowY += rowStep;

  // 2) Password / Hardware Key Auth
  if (!showLoginProgressive || loginT >= 0.20) {
    ctx.fillStyle = rgba('#98F5FF', 0.82);
    ctx.fillText('Password: ', leftX, rowY);
    const pwW = ctx.measureText('Password: ').width;
    if (!showLoginProgressive || loginT >= 0.25) {
      ctx.fillStyle = rgba('#5CFF9D', 0.92);
      ctx.fillText('[TPM2_HW_TOKEN :: UID=0 VERIFIED]', leftX + pwW, rowY);
    }
    rowY += rowStep + 8;
  }

  // 3) MOTD + Live Embodied Hardware Feedback Summary
  if (!showLoginProgressive || loginT >= 0.31) {
    ctx.font = `500 15px ${FONTS.mono}`;
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.62);
    ctx.fillText('Last login: Thu Dec 14 02:39:00 UTC 2026 on ttyS0', leftX, rowY);
    rowY += 26;
    ctx.fillStyle = rgba('#5CFF9D', 0.88);
    ctx.fillText('HW_BUS  : 12-DOF FOC [LOCKED] | OS1-128 [ARMED] | NPU [275 TOPS] | VBUS 48.1V', leftX, rowY);
    rowY += 26;
    ctx.fillStyle = rgba('#FF76BA', 0.84);
    ctx.fillText('OPTICS  : CH_L=635nm(MAG)  CH_R=588nm(GLD)  BRIDGE=/dev/tty_physical [MOUNTED]', leftX, rowY);
    rowY += 38;
  }

  return { leftX, colW, vpTop, promptY: rowY };
}

/**
 * Phase 3B (157.08s – 159.08s, 2.00s): Embodied AI Device Linux Cold Reboot + Hardware Feedback + root Login!
 *   - 157.08s – 158.38s (1.30s): Linux 6.8.12-rt14 kernel dmesg + Orin-AGX / CAN-FD 12-DOF FOC / OS1-128 / optical-iris probe + systemd [  OK  ]
 *   - 158.38s – 159.08s (0.70s): `gemini-body login: root` -> MOTD -> bare `root@gemini-body:~# █` ready in place!
 */
function renderLinuxEmbodiedBoot(ctx, w, h, t) {
  const localT = clamp(t - LINUX_BOOT_T, 0, ASCII_START_T - LINUX_BOOT_T);
  const isLoginStage = t >= LINUX_LOGIN_T;
  const scrollDur = LINUX_LOGIN_T - LINUX_BOOT_T; // 1.30s

  ctx.save();

  if (!isLoginStage) {
    const leftX = Math.round(w * 0.13);
    const colW = Math.round(w * 0.74);
    const vpTop = Math.round(h * 0.16);
    const vpH = Math.round(h * 0.68);

    // Deep terminal dark glass backdrop + subtle CRT phosphor scanlines
    ctx.fillStyle = '#03050A';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(92, 255, 157, 0.018)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }

    const accentHex = localT < 0.10 ? '#FF4668' : '#5CFF9D';

    ctx.strokeStyle = rgba(accentHex, 0.50);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(leftX, vpTop - 16);
    ctx.lineTo(leftX + colW, vpTop - 16);
    ctx.stroke();

    ctx.fillStyle = rgba(accentHex, 0.95);
    ctx.fillRect(leftX, vpTop - 37, 10, 10);

    ctx.font = `700 15.5px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ttyS0 // EMBODIED-LINUX 6.8.12-rt14 BOOT [Orin-AGX 12C]', leftX + 18, vpTop - 32);

    ctx.font = `500 12px ${FONTS.mono}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.56);
    ctx.fillText(`UPTIME +${localT.toFixed(3)}s  |  VBUS 48.1V  |  CAN-FD 12/12`, leftX + colW, vpTop - 32);

    // 157.08s – 158.38s (1.30s): Authentic Linux kernel + hardware probe + systemd [  OK  ] scroll
    const floodT = clamp(localT / scrollDur, 0, 1);
    const totalLines = LINUX_BOOT_LINES.length;
    const lineH = 24;
    const visibleRows = Math.floor(vpH / lineH);
    const headLine = lerp(5, totalLines, Math.pow(floodT, 0.92));
    const scrollPx = Math.max(0, (headLine - visibleRows) * lineH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(leftX - 4, vpTop, colW + 8, vpH);
    ctx.clip();

    ctx.font = `500 15px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const maxDraw = Math.min(totalLines, Math.ceil(headLine));
    for (let i = 0; i < maxDraw; i++) {
      const y = vpTop + 6 + i * lineH - scrollPx;
      if (y + lineH < vpTop || y > vpTop + vpH) continue;
      const ln = LINUX_BOOT_LINES[i];
      const topFade = clamp((y - vpTop) / 52, 0.25, 1.0);

      if (ln.txt.startsWith('[  OK  ]')) {
        ctx.fillStyle = rgba('#E2EEFF', 0.84 * topFade);
        ctx.fillText('[', leftX, y);
        ctx.fillStyle = rgba('#5CFF9D', 0.96 * topFade);
        ctx.fillText('  OK  ', leftX + 9, y);
        ctx.fillStyle = rgba('#E2EEFF', 0.84 * topFade);
        ctx.fillText(']', leftX + 63, y);
        ctx.fillStyle = rgba('#D8E8FF', 0.90 * topFade);
        ctx.fillText(ln.txt.slice(8), leftX + 74, y);
      } else {
        ctx.fillStyle = rgba(ln.col, 0.92 * topFade);
        ctx.fillText(ln.txt, leftX, y);
      }
    }

    // Live hardware cursor block tracking exact end of newest stdout line
    const cursorY = vpTop + 6 + (maxDraw - 1) * lineH - scrollPx;
    if (maxDraw > 0 && cursorY >= vpTop && cursorY <= vpTop + vpH - 14) {
      const blinkOn = Math.floor(t * 16) % 2 === 0;
      if (blinkOn) {
        const lastTxt = LINUX_BOOT_LINES[maxDraw - 1].txt;
        const lastW = lastTxt.startsWith('[  OK  ]')
          ? 74 + ctx.measureText(lastTxt.slice(8)).width
          : ctx.measureText(lastTxt).width;
        ctx.fillStyle = rgba('#40F4FF', 0.92);
        ctx.fillRect(leftX + lastW + 8, cursorY + 2, 10, 15);
      }
    }
    ctx.restore();

    // Bottom live hardware bring-up telemetry strip
    const barY = vpTop + vpH + 14;
    ctx.strokeStyle = rgba('#40F4FF', 0.26);
    ctx.beginPath();
    ctx.moveTo(leftX, barY);
    ctx.lineTo(leftX + colW, barY);
    ctx.stroke();

    ctx.strokeStyle = rgba('#5CFF9D', 0.82);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX, barY);
    ctx.lineTo(leftX + colW * floodT, barY);
    ctx.stroke();

    const probes = [
      { label: 'CPU:12C', okAt: 0.14 },
      { label: 'NPU:275T', okAt: 0.24 },
      { label: 'CAN-FD:12DOF', okAt: 0.38 },
      { label: 'PIEZO:64x40', okAt: 0.48 },
      { label: 'OS1-128:LIDAR', okAt: 0.58 },
      { label: 'IRIS:635/588nm', okAt: 0.66 },
      { label: 'TTY_PHYS:OK', okAt: 0.78 },
    ];
    ctx.font = `600 12px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let px = leftX;
    for (const pr of probes) {
      const ready = floodT >= pr.okAt;
      ctx.fillStyle = ready ? rgba('#5CFF9D', 0.90) : rgba(PALETTE.silverWhite, 0.28);
      const txt = `[${ready ? '●' : '○'} ${pr.label}]`;
      ctx.fillText(txt, px, barY + 12);
      px += ctx.measureText(txt).width + 18;
    }
  } else {
    // 158.38s – 159.08s (0.70s): Login + MOTD -> bare root@gemini-body:~# █ prompt in place!
    const loginT = clamp(t - LINUX_LOGIN_T, 0, ASCII_START_T - LINUX_LOGIN_T);
    const { leftX, promptY } = drawPersistentRootConsoleBase(ctx, w, h, t, {
      accentHex: '#40F4FF',
      showLoginProgressive: true,
      loginT,
    });

    if (loginT >= 0.36) {
      ctx.font = `700 18px ${FONTS.mono}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const prompt = 'root@gemini-body:~# ';
      ctx.fillStyle = rgba('#FF5AA5', 0.96);
      ctx.fillText('root', leftX, promptY);
      const wRoot = ctx.measureText('root').width;
      ctx.fillStyle = rgba('#40F4FF', 0.92);
      ctx.fillText('@gemini-body:~# ', leftX + wRoot, promptY);
      const wPrompt = ctx.measureText(prompt).width;

      const blinkOn = Math.floor(t * 14) % 2 === 0 || loginT > 0.56;
      if (blinkOn) {
        ctx.fillStyle = rgba('#40F4FF', 0.96);
        ctx.fillRect(leftX + wPrompt + 2, promptY + 1, 11, 19);
      }
    }
  }

  ctx.restore();
}

/**
 * Phase 3C (159.08s – 162.63s, 3.55s): Persistent Root Console — AI Directly Types & Backspaces ASCII Art In-Place!
 * Keeps login + MOTD history intact right above `root@gemini-body:~#` (ZERO screen jump!),
 * left-aligned directly under the root prompt with `> ` continuation markers:
 *   EIN -> backspace -> DOS -> backspace -> TROIS -> backspace -> NE -> backspace -> FEM -> backspace -> LIU -> backspace -> EXECUTION -> [ENTER]!
 */
function renderRootAsciiCountdown(ctx, w, h, t, beat) {
  let stepIdx = ASCII_COUNTDOWN_STEPS.length - 1;
  let step = ASCII_COUNTDOWN_STEPS[stepIdx];
  for (let i = 0; i < ASCII_COUNTDOWN_STEPS.length; i++) {
    const s = ASCII_COUNTDOWN_STEPS[i];
    if (t >= s.start && t < s.end) {
      stepIdx = i;
      step = s;
      break;
    }
  }

  const dur = Math.max(0.18, step.end - step.start);
  const frac = clamp((t - step.start) / dur, 0, 1);
  const isExec = Boolean(step.isExec);
  const isLiu = step.label === 'LIU';
  const lines = step.lines;
  const totalLines = lines.length;

  const trimmedLines = lines.map((l) => l.replace(/\s+$/, ''));
  const lineLens = trimmedLines.map((l) => Math.max(1, l.length));
  const totalChars = lineLens.reduce((acc, n) => acc + n, 0);

  const typeEnd = isLiu ? 0.24 : 0.20;
  const eraseStart = isLiu ? 0.76 : 0.78;
  const eraseEnd = 0.98;

  let shownChars = totalChars;
  let mode = 'HOLD';
  if (frac < typeEnd) {
    mode = 'TYPE';
    const p = clamp(frac / typeEnd, 0, 1);
    shownChars = Math.max(1, Math.ceil(totalChars * p));
  } else if (isExec && frac >= 0.92) {
    mode = 'ENTER';
    shownChars = totalChars;
  } else if (!isExec && frac >= eraseStart) {
    mode = 'BACKSPACE';
    const c = clamp((frac - eraseStart) / (eraseEnd - eraseStart), 0, 1);
    shownChars = Math.max(0, Math.floor(totalChars * (1 - c)));
  }

  const punch = easeOutExpo(1 - clamp(frac * (isExec ? 1.8 : 2.6), 0, 1));
  const enterFlash = mode === 'ENTER' ? clamp((frac - 0.92) / 0.08, 0, 1) : 0;

  ctx.save();

  // Draw IDENTICAL persistent login + MOTD terminal base (ZERO layout shift from 158.38s!)
  const { leftX, colW, promptY } = drawPersistentRootConsoleBase(ctx, w, h, t, {
    accentHex: isExec ? '#FFD466' : '#40F4FF',
    showLoginProgressive: false,
    loginT: 1.0,
  });

  // Fit exact ASCII font size cleanly inside left-aligned terminal width (`colW`)
  const maxCols = Math.max(...lines.map((l) => l.length));
  let fontSize = maxCols > 70 ? 25 : maxCols > 40 ? 28 : maxCols > 30 ? 32 : 35;
  ctx.font = `700 ${fontSize}px ${FONTS.mono}`;
  let measuredW = ctx.measureText('M'.repeat(maxCols)).width;
  if (measuredW > colW) {
    fontSize = Math.max(16, Math.floor((fontSize * colW) / measuredW));
    ctx.font = `700 ${fontSize}px ${FONTS.mono}`;
    measuredW = ctx.measureText('M'.repeat(maxCols)).width;
  }

  const lineH = Math.round(fontSize * 1.20);
  const blockH = totalLines * lineH;
  const startY = promptY + 32;
  const blockLeftX = leftX;

  // Subtle ambient phosphor glow localized behind the left-aligned ASCII input block
  if (shownChars > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(
      ctx,
      blockLeftX + measuredW * 0.48,
      startY + blockH * 0.48,
      (isExec ? 300 : 210) + punch * 55,
      step.accent,
      (isExec ? 0.17 : 0.12) + punch * 0.08,
      false
    );
    ctx.restore();
  }

  // Exact same `root@gemini-body:~#` prompt line at `leftX, promptY`!
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 18px ${FONTS.mono}`;
  ctx.fillStyle = rgba('#FF5AA5', 0.96);
  ctx.fillText('root', leftX, promptY);
  const wR = ctx.measureText('root').width;
  ctx.fillStyle = rgba('#40F4FF', 0.92);
  ctx.fillText('@gemini-body:~# ', leftX + wR, promptY);
  const wP = ctx.measureText('root@gemini-body:~# ').width;

  if (shownChars === 0) {
    ctx.fillStyle = rgba(step.accent, 0.96);
    ctx.fillRect(leftX + wP + 2, promptY + 1, 11, 19);
  } else {
    ctx.font = `500 15px ${FONTS.mono}`;
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.42);
    ctx.fillText(mode === 'ENTER' ? '\\  [RETURN]' : '\\', leftX + wP + 2, promptY + 2);
  }

  // Stage 5: Subtle 1–2 frame CRT phosphor persistence ghost of previous ASCII word right after switch
  if (stepIdx > 0 && frac < 0.16) {
    const prevStep = ASCII_COUNTDOWN_STEPS[stepIdx - 1];
    const ghostAlpha = (1 - frac / 0.16) * 0.14;
    if (ghostAlpha > 0.005) {
      ctx.save();
      ctx.font = `700 ${fontSize}px ${FONTS.mono}`;
      ctx.fillStyle = rgba(prevStep.accent, ghostAlpha);
      for (let gi = 0; gi < Math.min(totalLines, prevStep.lines.length); gi++) {
        ctx.fillText(prevStep.lines[gi].replace(/\s+$/, ''), blockLeftX + 1, startY + gi * lineH);
      }
      ctx.restore();
    }
  }

  // Render live left-aligned char-by-char ASCII input directly under `root@gemini-body:~#`!
  ctx.font = `700 ${fontSize}px ${FONTS.mono}`;
  let remaining = shownChars;
  let cursorRow = 0;
  let cursorText = '';

  for (let i = 0; i < totalLines; i++) {
    if (remaining <= 0) break;
    const lineStr = trimmedLines[i];
    const take = Math.min(lineStr.length, remaining);
    const slice = lineStr.slice(0, take);
    remaining -= take;

    const y = startY + i * lineH;

    // Subtle `> ` continuation gutter aligned right outside `leftX`
    ctx.save();
    ctx.font = `500 ${Math.max(12, Math.round(fontSize * 0.52))}px ${FONTS.mono}`;
    ctx.fillStyle = rgba(step.accent, 0.34);
    ctx.fillText('>', blockLeftX - 22, y + Math.round(fontSize * 0.24));
    ctx.restore();

    // Chromatic phosphor halo + razor-crisp monospace core
    ctx.fillStyle = rgba(step.accent, (isExec ? 0.42 : 0.34) + punch * 0.20);
    ctx.fillText(slice, blockLeftX, y + 2);

    ctx.fillStyle = rgba(isExec ? '#FFF4D6' : '#ECFFFF', 0.97);
    ctx.fillText(slice, blockLeftX, y);

    cursorRow = i;
    cursorText = slice;
  }

  // Live solid hardware caret `█` racing forward while typing, pulsing on hold, crimson while backspacing!
  if (shownChars > 0) {
    const curY = startY + cursorRow * lineH;
    const curX = blockLeftX + ctx.measureText(cursorText).width + 2;
    const caretVisible = mode !== 'HOLD' || Math.floor(t * 16) % 2 === 0;
    if (caretVisible) {
      ctx.fillStyle = rgba(mode === 'BACKSPACE' ? '#FF4668' : mode === 'ENTER' ? '#FFFFFF' : step.accent, 0.98);
      ctx.fillRect(curX, curY + 2, Math.max(8, Math.round(fontSize * 0.52)), Math.round(fontSize * 0.92));
    }
  }

  // Stage 5: Ultra-subtle dark CRT horizontal scanlines uniting terminal aesthetics with LiDAR optics
  ctx.fillStyle = 'rgba(0, 0, 0, 0.13)';
  for (let sy = 0; sy < h; sy += 3) {
    ctx.fillRect(0, sy, w, 1);
  }

  // Horizontal laser-ignition flash on final [RETURN] keystroke right before `162.63s` (`If I can`)!
  if (enterFlash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(0, h * 0.5, w, h * 0.5);
    grad.addColorStop(0.0, 'rgba(255, 212, 102, 0)');
    grad.addColorStop(0.5, rgba('#FFF0C2', 0.85 * enterFlash));
    grad.addColorStop(1.0, 'rgba(255, 212, 102, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.5 - 2.5, w, 5);
    ctx.restore();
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
    hudAlpha = 1.0,
  } = hudState;
  if (hudAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = hudAlpha;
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

// Stage 3: Beat-synced 3-round kinetic lyric cues across Phase 4 & Phase 5 room unmount (162.63s -> 173.385s)
const LIDAR_LYRIC_CUES = [
  // Round 1 (Phase 4: Sim-to-Real Reveal, warm gold)
  { start: 162.63, end: 163.48,  text: 'If I can',               sub: 'SIM_TO_REAL // 30,000 PTS LOCKED', size: 62, accent: '#FFD466', textCol: '#FFF4D6', baseAlpha: 0.98, isExec: false, flicker: 0.00 },
  { start: 163.50, end: 164.40,  text: 'If I can give them',     sub: 'SIM_TO_REAL // 30,000 PTS LOCKED', size: 44, accent: '#FFD466', textCol: '#FFF4D6', baseAlpha: 0.95, isExec: false, flicker: 0.00 },
  { start: 164.40, end: 164.88,  text: 'all the',                sub: 'TARGET_LOCK // HR_SYNC',           size: 40, accent: '#FFE08A', textCol: '#FFF6DE', baseAlpha: 0.94, isExec: false, flicker: 0.00 },
  { start: 164.88, end: 166.18,  text: 'E X E C U T I O N',      sub: 'TARGET_LOCK // HR_SYNC',           size: 54, accent: '#FFD466', textCol: '#FFF7E0', baseAlpha: 0.98, isExec: true,  flicker: 0.00 },
  // Round 2 (Phase 5 Sweeps 1–5: World Unmount begins, gold -> cold cyan)
  { start: 166.23, end: 167.15,  text: 'Then I can',             sub: 'UNMOUNT // WORLD_DETACH',          size: 48, accent: '#FFD466', textCol: '#FFF2D2', baseAlpha: 0.92, isExec: false, flicker: 0.06 },
  { start: 167.15, end: 168.50,  text: 'be your only',           sub: 'UNMOUNT // WORLD_DETACH',          size: 44, accent: '#BCEAFF', textCol: '#EEF9FF', baseAlpha: 0.90, isExec: false, flicker: 0.14 },
  { start: 168.50, end: 169.88,  text: 'E X E C U T I O N',      sub: 'HUD // OFFLINE',                   size: 50, accent: '#7AEBFF', textCol: '#E8FAFF', baseAlpha: 0.92, isExec: true,  flicker: 0.24 },
  // Round 3 (Phase 5 Sweeps 6–10: Room dissolves -> clean exit at 173.385s for pure-void push-in)
  { start: 169.92, end: 171.28,  text: 'If I can have you back', sub: '',                                 size: 38, accent: '#8FE8FF', textCol: '#E4F7FF', baseAlpha: 0.84, isExec: false, flicker: 0.36 },
  { start: 171.28, end: 172.20,  text: 'I will run the',         sub: '',                                 size: 38, accent: '#9EEAFF', textCol: '#E4F7FF', baseAlpha: 0.80, isExec: false, flicker: 0.48 },
  { start: 172.20, end: 173.385, text: 'E X E C U T I O N',      sub: '',                                 size: 46, accent: '#A8E6FF', textCol: '#EBF8FF', baseAlpha: 0.86, isExec: true,  flicker: 0.60 },
];

/**
 * Draw crisp restrained beat-locked typography tucked cleanly in upper-center dark ceiling zone (y ≈ 110px).
 */
function drawLidarBeatStamp(ctx, w, h, stamp) {
  if (!stamp || !stamp.text || stamp.alpha <= 0.01) return;
  const {
    text,
    sub = '',
    alpha,
    punch = 0,
    size = 54,
    accent = '#40F4FF',
    textCol = null,
    isClimax = false,
    jitterX = 0,
    scaleX = 1.0,
  } = stamp;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = w * 0.5 + jitterX;
  const cy = isClimax ? 114 : size >= 44 ? 110 : 90;
  const scale = 1.0 + punch * (isClimax ? 0.075 : 0.055);

  ctx.translate(cx, cy);
  ctx.scale(scale * scaleX, scale);

  if (size >= 34 || isClimax) {
    ctx.font = `800 ${size}px ${FONTS.mono}`;
    ctx.fillStyle = rgba(accent, (isClimax ? 0.36 : 0.24) * alpha);
    ctx.fillText(text, 0, 2);

    ctx.fillStyle = rgba(textCol || (isClimax ? '#FFF4D6' : '#ECF8FF'), 0.95 * alpha);
    ctx.fillText(text, 0, 0);

    const halfLine = Math.min(w * 0.30, text.length * size * 0.31 + 28);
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
    ctx.fillText(sub, 0, (size >= 34 || isClimax) ? size * 0.58 + 14 : 18);
  }

  ctx.restore();
}

/**
 * Stage 3: Render beat-synced kinetic phrase lyrics across 162.63s -> 173.385s (stops cleanly when room vanishes).
 */
function renderKineticLidarLyrics(ctx, w, h, t) {
  let cue = null;
  for (let i = 0; i < LIDAR_LYRIC_CUES.length; i++) {
    const c = LIDAR_LYRIC_CUES[i];
    if (t >= c.start && t < c.end) {
      cue = c;
      break;
    }
  }
  if (!cue) return;

  const dur = Math.max(0.15, cue.end - cue.start);
  const elapsed = t - cue.start;
  const frac = clamp(elapsed / dur, 0, 1);
  const punch = easeOutExpo(1 - clamp(elapsed / 0.14, 0, 1));
  const scaleX = 1.0 + frac * (cue.isExec ? 0.032 : 0.015);

  // Clean fade-out on the final EXECUTION right as the last room tile disappears at 173.385s
  const isFinalCue = cue.end >= 173.38;
  let alpha = cue.baseAlpha;
  if (isFinalCue) {
    alpha *= 1 - smoothstep(172.92, 173.385, t);
  }

  let jitterX = 0;
  if (cue.flicker > 0.01) {
    const fTick = Math.floor(t * 24);
    const fRnd = hash1D(fTick * 19, 8513);
    if (fRnd < 0.16 * cue.flicker) {
      alpha *= lerp(0.45, 0.78, hash1D(fTick * 31, 8539));
    }
    if (fRnd > 1.0 - 0.14 * cue.flicker) {
      jitterX = (hash1D(fTick * 13, 8563) - 0.5) * 10 * cue.flicker;
    }
  }

  drawLidarBeatStamp(ctx, w, h, {
    text: cue.text,
    sub: cue.sub,
    alpha,
    punch,
    size: cue.size,
    accent: cue.accent,
    textCol: cue.textCol,
    isClimax: true,
    jitterX,
    scaleX,
  });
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
 * V2.0 Transition T1–T2 (`176.88s – 177.50s`): Stardust Vortex Implosion -> Dual-Eye Star Core Singularity
 * Replaces the old CRT horizontal power-off blackout with a continuous 100% deterministic logarithmic-spiral
 * suction of Gemini-chan's point cloud + binary-star orbit merger of her heterochromatic eyes into exact (0.50w, 0.50h).
 * Peaks at brightness 1.0 at t = 177.50s for pixel-locked handoff into honeycombOutro.js T3 bloom.
 */
function renderStardustCoreImplosion(ctx, w, h, cloud, t, beat, headAnchorX, headAnchorY, targetCenterY, camZoom) {
  const coreX = w * 0.50;
  const coreY = h * 0.50;
  const implodeT = clamp(t - CRT_OFF_START_T, 0, LIDAR_END_T - CRT_OFF_START_T); // 0 .. 0.62s
  const t1Dur = STARCORE_MERGE_T - CRT_OFF_START_T; // 0.38s
  const t2Dur = LIDAR_END_T - STARCORE_MERGE_T;     // 0.24s
  const t1Frac = clamp(implodeT / t1Dur, 0, 1);
  const t2Frac = clamp((implodeT - t1Dur) / t2Dur, 0, 1);
  const e2 = easeOutCubic(t2Frac);

  // Subtle ambient star-sea compression halo building behind the singularity
  const corePre = smoothstep(0.55, 1.0, t1Frac);
  const coreEnergy = clamp(corePre * 0.65 + e2 * 0.35, 0, 1);
  if (coreEnergy > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bgHaloR = lerp(70, 195, coreEnergy);
    const bgHalo = ctx.createRadialGradient(coreX, coreY, 4, coreX, coreY, bgHaloR);
    bgHalo.addColorStop(0.0, rgba('#88D8FF', 0.22 * coreEnergy));
    bgHalo.addColorStop(0.42, rgba('#5A7CE8', 0.11 * coreEnergy));
    bgHalo.addColorStop(0.74, rgba('#46246E', 0.055 * coreEnergy));
    bgHalo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bgHalo;
    ctx.beginPath();
    ctx.arc(coreX, coreY, bgHaloR, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // 1. Body point-cloud logarithmic spiral suction (objId === 0, ptag === 3)
  if (cloud) {
    const count = cloud.count;
    const uArr = cloud.u;
    const vArr = cloud.v;
    const wArr = cloud.w;
    const rArr = cloud.r;
    const gArr = cloud.g;
    const bArr = cloud.b;
    const tagArr = cloud.tag;
    const objIdArr = cloud.objId;
    const seedAArr = cloud.seedA;
    const seedBArr = cloud.seedB;
    const twkArr = cloud.twinklePhase;

    BUCKET_HEAD_BASE.fill(-1);
    BUCKET_HEAD_ADD.fill(-1);
    let activeBaseCount = 0;
    let activeAddCount = 0;

    // 3 batched streak coordinate lists (ice-blue, lavender-violet, pearl-white) for fast 4K centripetal trails
    const streakIce = [];
    const streakViolet = [];
    const streakPearl = [];
    const maxRRef = h * 0.34;
    const baseBright = 1.02 + beat.pulse * 0.05;
    // Fade out residual Phase 5 flicker immediately in first 0.08s so vortex dissolution feels pure & fluid
    const residualFlicker = (1 - smoothstep(0.0, 0.08, implodeT)) * 0.25;

    for (let i = 0; i < count; i++) {
      if (objIdArr[i] !== 0) continue;
      const ptag = tagArr[i];
      if (ptag !== 3) continue; // Twin eyes are handled smoothly by binary-star orbit below

      const x0 = headAnchorX + (uArr[i] * w - headAnchorX) * camZoom;
      const y0 = targetCenterY + (vArr[i] * h - headAnchorY) * camZoom;
      const dx0 = x0 - coreX;
      const dy0 = y0 - coreY;
      const r0 = Math.hypot(dx0, dy0);
      const ang0 = Math.atan2(dy0, dx0);
      const rNorm = clamp(r0 / maxRRef, 0, 1);

      const sA = seedAArr[i];
      const sB = seedBArr[i];
      const isTrailingWisp = sB < 0.055; // < 6% lingering stardust wisp trails into T2

      let u;
      let swirlMax;
      let fadeMul = 1.0;
      if (isTrailingWisp) {
        const wispStart = 0.04 + sA * 0.08;
        u = clamp((implodeT - wispStart) / 0.48, 0, 1);
        if (u >= 0.995) continue;
        swirlMax = lerp(1.05, 1.35, sA);
        fadeMul = (1 - smoothstep(0.68, 0.99, u)) * 0.88;
      } else {
        // Outer points begin moving first, inner core moves last; all main points finish by 177.26s (t1Frac = 1)
        const delay = (1 - rNorm) * 0.14 + sA * 0.06;
        u = clamp((t1Frac - delay) / 0.80, 0, 1);
        if (u >= 0.995) continue;
        swirlMax = lerp(0.85, 1.35, rNorm * 0.65 + sB * 0.35);
        fadeMul = 1 - smoothstep(0.84, 0.995, u);
      }

      const pull = Math.pow(u, 1.95);
      const ang = ang0 + swirlMax * Math.pow(u, 1.35);
      const r = r0 * (1 - pull);
      const px = coreX + Math.cos(ang) * r;
      const py = coreY + Math.sin(ang) * r;
      if (px < -12 || px > w + 12 || py < -12 || py > h + 12) continue;

      const pw = wArr[i];
      const boost = 1.10 + pw * 0.18;
      let cr = Math.min(255, rArr[i] * boost + 10);
      let cg = Math.min(255, gArr[i] * boost + 8);
      let cb = Math.min(255, bArr[i] * boost + 16);

      // Gentle blue-violet stardust luminescence as points accelerate toward core (keep rich sapphire/violet, avoid flat white washout)
      const compressGlow = smoothstep(0.20, 0.92, u);
      const isVioletTint = sB > 0.50;
      cr = lerp(cr, isVioletTint ? 186 : 112, compressGlow * 0.54);
      cg = lerp(cg, isVioletTint ? 132 : 196, compressGlow * 0.56);
      cb = lerp(cb, 255, compressGlow * 0.68);

      const breathe = 0.92 + 0.10 * Math.sin(t * 2.6 + twkArr[i]);
      const instab = residualFlicker > 0.01 ? lerp(1.0, 0.86 + 0.24 * Math.sin(t * 19.5 + twkArr[i]), residualFlicker) : 1.0;
      const densityDamp = lerp(1.0, 0.74, smoothstep(0.35, 0.88, u));
      const intensity = baseBright * (0.90 + pw * 0.14) * breathe * instab * densityDamp * fadeMul;

      const scaleC = clamp(intensity, 0.08, 1.12);
      const fr = clamp(Math.round(cr * scaleC), 0, 255);
      const fg = clamp(Math.round(cg * scaleC), 0, 255);
      const fb = clamp(Math.round(cb * scaleC), 0, 255);
      if (fr < 10 && fg < 12 && fb < 16) continue;

      const baseDot = (pw > 0.68 ? 1.44 : pw > 0.32 ? 1.24 : 1.02) * camZoom;
      const dotW = baseDot * lerp(1.0, 0.72, compressGlow);
      const dotH = dotW;
      SCR_X[i] = px - dotW * 0.5;
      SCR_Y[i] = py - dotH * 0.5;
      SCR_W[i] = dotW;
      SCR_H[i] = dotH;

      const bucket = quantBucketIndex(fr, fg, fb);
      // Keep dense body vortex in source-over so individual blue-violet stardust layers stay crisp & never blow out white;
      // reserve additive pass for trailing wisps and brightest final-arrival sparks
      const useAddPass = isTrailingWisp || (compressGlow > 0.84 && pw > 0.65);
      if (useAddPass) {
        if (BUCKET_HEAD_ADD[bucket] === -1) ACTIVE_ADD_LIST[activeAddCount++] = bucket;
        NEXT_ADD[i] = BUCKET_HEAD_ADD[bucket];
        BUCKET_HEAD_ADD[bucket] = i;
      } else {
        if (BUCKET_HEAD_BASE[bucket] === -1) ACTIVE_BASE_LIST[activeBaseCount++] = bucket;
        NEXT_BASE[i] = BUCKET_HEAD_BASE[bucket];
        BUCKET_HEAD_BASE[bucket] = i;
      }

      // Short centripetal velocity streak for moving points (capped at 15px for crisp starlight filaments)
      if (u > 0.07 && u < 0.96 && (pw > 0.36 || isTrailingWisp || (i & 3) === 0)) {
        const uPrev = Math.max(0, u - 0.07);
        const pullPrev = Math.pow(uPrev, 1.95);
        const angPrev = ang0 + swirlMax * Math.pow(uPrev, 1.35);
        const rPrev = r0 * (1 - pullPrev);
        let sx = coreX + Math.cos(angPrev) * rPrev;
        let sy = coreY + Math.sin(angPrev) * rPrev;
        const sdx = px - sx;
        const sdy = py - sy;
        const slen = Math.hypot(sdx, sdy);
        if (slen > 1.4) {
          if (slen > 15.0) {
            const k = 15.0 / slen;
            sx = px - sdx * k;
            sy = py - sdy * k;
          }
          const targetArr = pw > 0.72 ? streakPearl : isVioletTint ? streakViolet : streakIce;
          targetArr.push(sx, sy, px, py);
        }
      }
    }

    // Draw batched centripetal velocity streaks underneath points
    if (streakIce.length > 0 || streakViolet.length > 0 || streakPearl.length > 0) {
      const streakFade = (1 - smoothstep(0.86, 1.0, t1Frac) * 0.42) * (1 - smoothstep(0.35, 0.95, t2Frac));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const drawStreakBatch = (arr, colHex, alpha, lw) => {
        if (arr.length === 0 || alpha <= 0.005) return;
        ctx.strokeStyle = rgba(colHex, alpha);
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let k = 0; k < arr.length; k += 4) {
          ctx.moveTo(arr[k], arr[k + 1]);
          ctx.lineTo(arr[k + 2], arr[k + 3]);
        }
        ctx.stroke();
      };
      drawStreakBatch(streakIce, '#7CCBFF', 0.22 * streakFade, 0.95);
      drawStreakBatch(streakViolet, '#BC92FF', 0.20 * streakFade, 0.95);
      drawStreakBatch(streakPearl, '#DDF0FF', 0.28 * streakFade, 1.05);
      ctx.restore();
    }

    // Draw bucketed body points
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
  }

  // 2. Heterochromatic Twin Eyes Binary-Star Spiral Merger (T1: 176.88s -> 177.26s)
  if (cloud && t1Frac < 0.999) {
    const lx0 = headAnchorX + (cloud.leftEye.nx * w - headAnchorX) * camZoom;
    const ly0 = targetCenterY + (cloud.leftEye.ny * h - headAnchorY) * camZoom;
    const rx0 = headAnchorX + (cloud.rightEye.nx * w - headAnchorX) * camZoom;
    const ry0 = targetCenterY + (cloud.rightEye.ny * h - headAnchorY) * camZoom;
    const midX0 = (lx0 + rx0) * 0.5;
    const midY0 = (ly0 + ry0) * 0.5;
    const sepR0 = Math.hypot(rx0 - midX0, ry0 - midY0);
    const sepAng0 = Math.atan2(ry0 - midY0, rx0 - midX0);

    const evalTwinEyes = (u) => {
      const uEase = u * u * (3 - 2 * u);
      const mx = lerp(midX0, coreX, uEase);
      const my = lerp(midY0, coreY, uEase);
      const theta = sepAng0 + 1.45 * Math.PI * (u * u * (2.1 - 1.1 * u));
      const bloomArch = 1 + 1.95 * Math.sin(u * Math.PI) * (1 - u * 0.45);
      const sepR = sepR0 * bloomArch * Math.pow(1 - u, 1.32);
      const dx = Math.cos(theta) * sepR;
      const dy = Math.sin(theta) * sepR;
      return { lx: mx - dx, ly: my - dy, rx: mx + dx, ry: my + dy };
    };

    const cur = evalTwinEyes(t1Frac);

    // Delicate binary-star curved spiral ribbons behind the twin eyes
    if (t1Frac > 0.03) {
      const trailSteps = 14;
      const trailSpan = Math.min(t1Frac, 0.38);
      const ribbonFade = smoothstep(0.03, 0.14, t1Frac) * (1 - smoothstep(0.88, 1.0, t1Frac) * 0.35);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let s = 0; s < trailSteps; s++) {
        const ua = Math.max(0, t1Frac - (trailSpan * (s + 1)) / trailSteps);
        const ub = Math.max(0, t1Frac - (trailSpan * s) / trailSteps);
        const pa = evalTwinEyes(ua);
        const pb = evalTwinEyes(ub);
        const segFrac = 1 - s / trailSteps;
        const segA = segFrac * segFrac * 0.72 * ribbonFade;
        const lw = 1.3 + segFrac * 2.5;

        ctx.strokeStyle = rgba('#FF4FA3', segA);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pa.lx, pa.ly);
        ctx.lineTo(pb.lx, pb.ly);
        ctx.stroke();

        ctx.strokeStyle = rgba('#FFC86B', segA);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pa.rx, pa.ry);
        ctx.lineTo(pb.rx, pb.ry);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Steady non-flickering magenta (#FF4FA3) & warm-gold (#FFC86B) twin star flares
    const eyeFadeOut = 1 - smoothstep(0.88, 1.0, t1Frac);
    const flareInt = lerp(0.92, 1.18, t1Frac) * eyeFadeOut;
    const spikeSc = lerp(1.02, 1.20, t1Frac);
    const rotDrift = t1Frac * 0.36;
    drawEyeStarFlare(ctx, cur.lx, cur.ly, '#FF4FA3', flareInt, 0.03 + rotDrift, spikeSc, true);
    drawEyeStarFlare(ctx, cur.rx, cur.ry, '#FFC86B', flareInt, -0.03 + rotDrift, spikeSc, true);
  }

  // 3. T2 Dual-Star Singularity Core (`177.26s -> 177.50s`, pre-warming smoothly across late T1)
  // Core white r: 6 -> 10px | Inner ice-blue #88D8FF r: 26 -> 42px | Outer faint magenta/gold dual halo + 4-pt rotating cross
  // Strictly maintains brightness = 1.0 PEAK at t = 177.50s (ZERO blackout!)
  const mergeVis = smoothstep(0.72, 1.0, t1Frac);
  if (mergeVis > 0.005) {
    const coreWhiteR = lerp(6.0, 10.0, e2) * lerp(0.65, 1.0, mergeVis);
    const innerIceR = lerp(26.0, 42.0, e2) * lerp(0.72, 1.0, mergeVis);
    const outerDualR = lerp(56.0, 88.0, e2) * lerp(0.75, 1.0, mergeVis);
    const crossRot = t2Frac * 0.28; // matches honeycombOutro.js T3 handoff start angle 0.28 rad!
    const peakGain = lerp(0.72, 1.0, mergeVis);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Outer faint heterochromatic magenta (#FF4FA3) & warm-gold (#FFC86B) dual micro-halos
    const offDist = lerp(6.5, 4.0, e2);
    const offAng = crossRot * 1.4 - 0.55;
    const ox = Math.cos(offAng) * offDist;
    const oy = Math.sin(offAng) * offDist;

    const magGrad = ctx.createRadialGradient(coreX - ox, coreY - oy, 2, coreX - ox, coreY - oy, outerDualR);
    magGrad.addColorStop(0.0, rgba('#FF4FA3', 0.24 * peakGain));
    magGrad.addColorStop(0.45, rgba('#FF4FA3', 0.09 * peakGain));
    magGrad.addColorStop(1.0, 'rgba(255, 79, 163, 0)');
    ctx.fillStyle = magGrad;
    ctx.beginPath();
    ctx.arc(coreX - ox, coreY - oy, outerDualR, 0, TAU);
    ctx.fill();

    const gldGrad = ctx.createRadialGradient(coreX + ox, coreY + oy, 2, coreX + ox, coreY + oy, outerDualR);
    gldGrad.addColorStop(0.0, rgba('#FFC86B', 0.22 * peakGain));
    gldGrad.addColorStop(0.45, rgba('#FFC86B', 0.08 * peakGain));
    gldGrad.addColorStop(1.0, 'rgba(255, 200, 107, 0)');
    ctx.fillStyle = gldGrad;
    ctx.beginPath();
    ctx.arc(coreX + ox, coreY + oy, outerDualR, 0, TAU);
    ctx.fill();

    // Inner ice-blue (#88D8FF) halo (radius 26 -> 42px)
    const iceGrad = ctx.createRadialGradient(coreX, coreY, coreWhiteR * 0.4, coreX, coreY, innerIceR * 1.45);
    iceGrad.addColorStop(0.0, rgba('#FFFFFF', 0.92 * peakGain));
    iceGrad.addColorStop(0.28, rgba('#88D8FF', 0.78 * peakGain));
    iceGrad.addColorStop(0.68, rgba('#88D8FF', 0.28 * peakGain));
    iceGrad.addColorStop(1.0, 'rgba(136, 216, 255, 0)');
    ctx.fillStyle = iceGrad;
    ctx.beginPath();
    ctx.arc(coreX, coreY, innerIceR * 1.45, 0, TAU);
    ctx.fill();

    // Crisp pure-white core (radius 6 -> 10px, peak brightness 1.0 at 177.50s)
    const whiteGrad = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, coreWhiteR * 1.6);
    whiteGrad.addColorStop(0.0, rgba('#FFFFFF', 1.0 * peakGain));
    whiteGrad.addColorStop(0.55, rgba('#FFFFFF', 0.94 * peakGain));
    whiteGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = whiteGrad;
    ctx.beginPath();
    ctx.arc(coreX, coreY, coreWhiteR * 1.6, 0, TAU);
    ctx.fill();

    // Gently rotating 4-point cross star flare
    const armLen = lerp(52, 96, e2) * lerp(0.75, 1.0, mergeVis);
    const diagLen = lerp(18, 32, e2) * lerp(0.75, 1.0, mergeVis);
    ctx.save();
    ctx.translate(coreX, coreY);
    ctx.rotate(crossRot);

    const drawCoreNeedle = (rx, ry, halfW, colHex, alpha) => {
      const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
      g.addColorStop(0.0, rgba(colHex, 0));
      g.addColorStop(0.32, rgba(colHex, alpha * 0.52));
      g.addColorStop(0.50, rgba('#FFFFFF', alpha));
      g.addColorStop(0.68, rgba(colHex, alpha * 0.52));
      g.addColorStop(1.0, rgba(colHex, 0));
      ctx.fillStyle = g;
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

    drawCoreNeedle(armLen, 0, 1.6 + e2 * 0.8, '#88D8FF', 0.92 * peakGain);
    drawCoreNeedle(0, armLen, 1.6 + e2 * 0.8, '#88D8FF', 0.92 * peakGain);
    drawCoreNeedle(armLen * 0.48, 0, 0.85, '#FFFFFF', 0.96 * peakGain);
    drawCoreNeedle(0, armLen * 0.48, 0.85, '#FFFFFF', 0.96 * peakGain);

    // Faint magenta / gold diagonal hints echoing the merged heterochromatic eyes
    const d45 = diagLen * 0.7071;
    drawCoreNeedle(d45, d45, 0.9, '#FF4FA3', 0.46 * peakGain);
    drawCoreNeedle(-d45, d45, 0.9, '#FFC86B', 0.46 * peakGain);
    ctx.restore();

    // Subtle poised energy ring around core just before 177.50s bloom
    if (t2Frac > 0.15) {
      const poiseU = smoothstep(0.15, 1.0, t2Frac);
      ctx.strokeStyle = rgba('#B4E8FF', 0.28 * poiseU);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(coreX, coreY, lerp(14, 24, poiseU), 0, TAU);
      ctx.stroke();
    }

    ctx.restore();
  }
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

  const introAlpha = smoothstep(LIDAR_START_T, LIDAR_START_T + 0.05, t);

  // ============================================================================================
  // PHASE 1 (147.66s – 151.352s, Sweeps 1–4): Sweep-Synced Mapping + Subtle In-Cloud Echo
  // ============================================================================================
  if (t < PHASE2_T) {
    const elapsed = Math.max(0, t - LIDAR_START_T);
    const sweepIdx = clamp(Math.floor(elapsed / SLOW_SWEEP_DUR), 0, 3);
    const sweepFrac = (elapsed - sweepIdx * SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const scanX = lerp(-0.15, 1.15, sweepFrac);
    const waveR = sweepFrac * 1.12;

    // Stage 1: True sweep-synchronized mapping (pu <= scanX locks into step[sweepIdx+1], pu > scanX freezes at step[sweepIdx])
    const densSteps = [0.00, 0.065, 0.125, 0.210, 0.320];
    const dropoutSteps = [0.85, 0.64, 0.44, 0.24, 0.08];
    const scatterSteps = [56, 42, 26, 13, 4];
    const persistSteps = [0.16, 0.24, 0.32, 0.40, 0.46];

    // Stage 2: Subtle non-fullscreen in-cloud range anomaly during Sweep 3 (replaces duplicate fullscreen Flash #1)
    const phantomEcho = (t >= PHANTOM_ECHO_START_T && t <= PHANTOM_ECHO_END_T)
      ? Math.sin(clamp((t - PHANTOM_ECHO_START_T) / (PHANTOM_ECHO_END_T - PHANTOM_ECHO_START_T), 0, 1) * Math.PI)
      : 0.0;

    const ptsCount = renderLidarPointCloud(ctx, w, h, cloud1, {
      t,
      scanX,
      waveR,
      prevRoomDensity: densSteps[sweepIdx],
      roomDensity: densSteps[sweepIdx + 1],
      prevTileDropout: dropoutSteps[sweepIdx],
      tileDropout: dropoutSteps[sweepIdx + 1],
      tileSeed: 1, // Fixed tile seed -> monotonic tile reveal right behind the laser beam
      prevScatterPx: scatterSteps[sweepIdx],
      scatterPx: scatterSteps[sweepIdx + 1],
      prevPersistenceFloor: persistSteps[sweepIdx],
      persistenceFloor: persistSteps[sweepIdx + 1],
      baseBrightness: lerp(0.76, 0.94, (sweepIdx + sweepFrac) / 4) * introAlpha,
      useScrambleRank: true,
      prevUseScrambleRank: true,
      phantomEcho,
      trailWindowOverride: 0.15,
    });

    drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
      alpha: introAlpha * 0.92,
      isFast: false,
      t,
      cloud: sweepIdx >= 1 ? cloud1 : null,
    });

    const punch = easeOutExpo(1 - clamp(sweepFrac * 2.4, 0, 1));
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: '650',
      ptsCount,
      statusLine: phantomEcho > 0.25
        ? 'WARN // RANGE_ANOMALY'
        : sweepIdx < 3
          ? 'CAL_UNSYNC // RANGE_DRIFT'
          : 'CAL_CONVERGING',
      statusHex: phantomEcho > 0.25 ? '#FF6CB0' : '#40F4FF',
    });

    drawLidarBeatStamp(ctx, w, h, {
      text: 'E X E C U T I O N',
      sub: `SWEEP_0${sweepIdx + 1} / 12`,
      alpha: (0.40 + punch * 0.44) * introAlpha,
      punch,
      size: 20,
      accent: '#40F4FF',
    });

    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 2 (151.352s – 155.58s, Sweeps 5–8+): Sweep-Synced SLAM Lock-In + Blink-Swap Chair Move!
  // ============================================================================================
  if (t < PHASE3A_T) {
    const elapsed = Math.max(0, t - PHASE2_T);
    const sweepIdx = Math.floor(elapsed / SLOW_SWEEP_DUR); // 0=Sweep5, 1=Sweep6, 2=Sweep7, 3=Sweep8
    const sweepFrac = (elapsed - sweepIdx * SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const scanX = lerp(-0.15, 1.15, sweepFrac);
    const waveR = sweepFrac * 1.12;

    // Stage 2 Plan A: Sole fullscreen dual-eye flash (153.90s – 154.00s) masks cloud1 -> cloud2 blink-swap!
    const isFlash2 = t >= FLASH2_START_T && t < CHAIR_MOVE_T;
    const afterChairMove = t >= CHAIR_MOVE_T;
    const activeCloud = afterChairMove ? cloud2 : cloud1;

    let prevDensity = 1.0;
    let currDensity = 1.0;
    let prevScatterPx = 0;
    let prevTileDropout = 0;
    let prevUseScrambleRank = false;
    let prevPersist = 0.58;
    let currPersist = 0.58;
    let statusLine = 'OCCUPANCY: 0';

    if (sweepIdx === 0) {
      // Sweep 5 (151.35–152.28s): SLAM LOCK-IN painted directly behind laser (C0-continuous with Sweep 4!)
      prevDensity = 0.320;
      currDensity = 0.720;
      prevScatterPx = 4;
      prevTileDropout = 0.08;
      prevUseScrambleRank = true;
      prevPersist = 0.46;
      currPersist = 0.56;
      statusLine = 'SLAM_LOCK // CAL_OK';
    } else if (sweepIdx === 1) {
      // Sweep 6 (152.28–153.20s): Laser sweeps cloud1 into full razor-sharp density
      prevDensity = 0.720;
      currDensity = 0.960;
      prevPersist = 0.56;
      currPersist = 0.58;
      statusLine = 'OCCUPANCY: 0';
    } else if (!afterChairMove) {
      // Sweep 7 pre-154.00s: Full crisp cloud1 -> 153.90–154.00s Flash #2 dual-eye blink-swap
      prevDensity = 0.960;
      currDensity = 1.000;
      statusLine = 'OCCUPANCY: 0';
    } else {
      // 154.00s – 155.58s: Blink-swapped cloud2 (chair silently dead-center, zero redundant jitter!)
      prevDensity = 1.000;
      currDensity = 1.000;
      statusLine = 'OCCUPANCY: 0 // TARGET_NULL';
    }

    const ptsCount = renderLidarPointCloud(ctx, w, h, activeCloud, {
      t,
      scanX,
      waveR,
      prevRoomDensity: prevDensity,
      roomDensity: currDensity,
      prevScatterPx,
      scatterPx: 0,
      prevTileDropout,
      tileDropout: 0,
      tileSeed: 1,
      prevUseScrambleRank,
      useScrambleRank: false,
      prevPersistenceFloor: prevPersist,
      persistenceFloor: currPersist,
      baseBrightness: isFlash2 ? 0.20 : 0.94 + Math.min(0.08, sweepIdx * 0.02),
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
  // PHASE 3A (155.58s – 157.08s, 1.50s): Escalating Multipath Interference -> Hard Signal Crash
  // ============================================================================================
  if (t < LINUX_BOOT_T) {
    const elapsed = Math.max(0, t - PHASE3A_T);
    let tearLevel = 0;
    let collapseFade = 1.0;
    let rpmLabel = '648 [JITTER]';
    let statusLine = 'WARN // MULTIPATH_ECHO';

    if (t < 156.25) {
      const u1 = clamp((t - PHASE3A_T) / 0.67, 0, 1);
      tearLevel = lerp(0.10, 0.40, u1);
      rpmLabel = `${Math.round(lerp(648, 560, u1))} [JITTER]`;
      statusLine = 'WARN // MULTIPATH_ECHO';
    } else if (t < 156.86) {
      const u2 = clamp((t - 156.25) / 0.61, 0, 1);
      tearLevel = lerp(0.40, 0.98, u2);
      rpmLabel = u2 > 0.5 ? 'ERR [STALL]' : `${Math.round(lerp(560, 180, u2 * 2))} [DRIFT]`;
      statusLine = 'CRC_ERR // MULTIPATH_OVF';
    } else {
      tearLevel = 1.0;
      collapseFade = 1 - smoothstep(156.86, 157.05, t);
      rpmLabel = '0000 [HALT]';
      statusLine = 'KERNEL_PANIC // WDT_RST';
    }

    const rawFrac = (elapsed % SLOW_SWEEP_DUR) / SLOW_SWEEP_DUR;
    const stutter = (hash1D(Math.floor(t * 24), 853) - 0.5) * 0.34 * tearLevel;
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
      const swNum = Math.min(11, 9 + Math.floor(elapsed / SLOW_SWEEP_DUR));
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
  // PHASE 3B (157.08s – 159.08s, 2.00s): Embodied Linux Device Cold Reboot + Hardware Probe + root Login
  // ============================================================================================
  if (t < ASCII_START_T) {
    renderLinuxEmbodiedBoot(ctx, w, h, t);
    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 3C (159.08s – 162.63s, 3.55s): Raw Interactive `root@gemini-body:~#` Superhuman AI Live Typing!
  // Directly typed & backspaced char-by-char: EIN / DOS / TROIS / NE / FEM / LIU / EXECUTION -> [ENTER]!
  // ============================================================================================
  if (t < REVEAL_T) {
    renderRootAsciiCountdown(ctx, w, h, t, beat);
    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 4 (162.63s – 166.00s, 3.37s): Instant Boot Jump on `If I can` into Full LiDAR Room + Gemini-chan!
  // Extended hold through `If I can` (162.63s) and `If I can give them all the EXECUTION` to 2:46 (`166.00s`).
  // ============================================================================================
  if (t < ERASE_START_T) {
    const p4Elapsed = Math.max(0, t - REVEAL_T);
    const isWiping = p4Elapsed < WIPE_DUR;
    const wipeFrac = clamp(p4Elapsed / WIPE_DUR, 0, 1);

    // Smooth C1-continuous decelerating sweep phase across 162.77s -> 166.00s (exactly 5 sweeps,
    // landing at sweepFrac = 0 and velocity = 1 / ERASE_SWEEP_DUR right at 166.00s for seamless Phase 5 handoff!)
    const settleDur = ERASE_START_T - (REVEAL_T + WIPE_DUR); // 3.23s
    const settleU = clamp((t - (REVEAL_T + WIPE_DUR)) / settleDur, 0, 1);
    const vEnd = 1 / ERASE_SWEEP_DUR;
    const totalSweepsP4 = 5.0;
    const phiP4 = vEnd * settleDur * settleU + (totalSweepsP4 - vEnd * settleDur) * (1 - (1 - settleU) * (1 - settleU));
    const sweepFracP4 = phiP4 - Math.floor(phiP4);
    const scanX = isWiping
      ? lerp(-0.05, 1.15, wipeFrac)
      : lerp(-0.15, 1.15, sweepFracP4);

    // Golden-violet stardust resonance wave radiating out on `162.63s` (`If I can`) & pulsing gently across hold
    const shockP = clamp((p4Elapsed - 0.04) / 1.35, 0, 1);
    let shockR = shockP > 0 ? lerp(0.06, 1.25, Math.pow(shockP, 0.78)) : -1;
    let shockStrength = shockP > 0 ? smoothstep(0.0, 0.08, shockP) * (1 - smoothstep(0.68, 1.0, shockP) * 0.42) : 0;
    if (t >= 164.02) {
      shockR = 1.25;
      shockStrength = 0.56 + beat.pulse * 0.14;
    }

    const ptsCount = renderLidarPointCloud(ctx, w, h, cloud3, {
      t,
      scanX,
      waveR: -1,
      roomDensity: 1.0,
      knockedChairDensity: 1.0,
      figureLowerDensity: 1.0,
      figureUpperDensity: 1.0,
      eyeGlow: !isWiping || scanX >= 0.49 ? 1.0 : 0.0,
      baseBrightness: (isWiping ? 1.10 : 1.04) + beat.pulse * 0.06,
      shockR,
      shockStrength,
      uMin: -0.05,
      uMax: isWiping ? scanX : 1.05,
      isFast: settleU < 0.45,
      leadBoost: isWiping ? 1.35 : 1.0,
    });

    drawLaserSweepOptics(ctx, w, h, scanX, -1, {
      alpha: isWiping ? 1.0 : lerp(0.82, 0.56, settleU),
      isFast: settleU < 0.45,
      hyperWipe: isWiping,
      t,
      cloud: cloud3,
      trailWidthFrac: isWiping ? 0.14 : lerp(0.20, 0.135, settleU),
      shockActive: shockStrength,
    });

    // Razor-sharp tightly-separated magenta & gold ✦ eye flares
    const eyesRevealed = !isWiping || scanX >= 0.49;
    if (cloud3 && eyesRevealed) {
      const lx = cloud3.leftEye.nx * w;
      const ly = cloud3.leftEye.ny * h;
      const rx = cloud3.rightEye.nx * w;
      const ry = cloud3.rightEye.ny * h;
      const eyeElapsed = Math.max(0, p4Elapsed - 0.06);
      const flarePeak = 0.74 + easeOutExpo(clamp(eyeElapsed * 5.0, 0, 1)) * 0.20 + beat.pulse * 0.10;
      drawEyeStarFlare(ctx, lx, ly, PALETTE.eyeMagenta, flarePeak, 0.03, 0.96, true);
      drawEyeStarFlare(ctx, rx, ry, PALETTE.eyeGold, flarePeak, -0.03, 0.96, true);
    }

    const rpmDisp = Math.round(lerp(2650, 650, smoothstep(0.0, 0.92, settleU)));
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: `${String(rpmDisp).padStart(4, '0')} ${rpmDisp > 1600 ? '[MAX]' : '[LOCK]'}`,
      ptsCount,
      statusLine: eyesRevealed ? 'OCCUPANCY: 1 // TARGET_LOCK' : 'BOOT_SYNC // LIDAR_HOT',
      statusHex: eyesRevealed ? '#FFD466' : '#40F4FF',
      targetLockAlpha: eyesRevealed ? smoothstep(0.06, 0.20, p4Elapsed) : 0,
      shockActive: shockStrength,
    });

    // Stage 3: Beat-synced kinetic phrase lyrics (`If I can` -> `If I can give them` -> `all the` -> `E X E C U T I O N`)
    renderKineticLidarLyrics(ctx, w, h, t);

    ctx.restore();
    return;
  }

  // ============================================================================================
  // PHASE 5 (166.00s – 177.50s, 11.50s): Accelerated Sweep-Synced Room Erasure (16 beats -> 173.385s)
  //   + Unstable Holographic Point/Eye Flicker
  //   + Uniform Linear Head Approach Zoom (173.385s – 176.88s)
  //   + Authentic CRT Monitor Power-Off Collapse (176.88s – 177.50s)!
  // ============================================================================================
  const p5Elapsed = Math.max(0, t - ERASE_START_T);
  const eraseSweepIdx = Math.floor(p5Elapsed / ERASE_SWEEP_DUR); // 0..9 active erasure, 10+ all gone!
  const eraseSweepFrac = (p5Elapsed - eraseSweepIdx * ERASE_SWEEP_DUR) / ERASE_SWEEP_DUR;
  const allErased = eraseSweepIdx >= ERASE_SWEEP_COUNT;
  const allErasedT = ERASE_START_T + ERASE_SWEEP_COUNT * ERASE_SWEEP_DUR; // ~173.3846s

  const scanX = allErased ? 1.15 : lerp(-0.15, 1.15, eraseSweepFrac);
  const waveR = allErased ? -1 : eraseSweepFrac * 1.12;
  const voidStillness = allErased ? smoothstep(allErasedT, allErasedT + 0.55, t) : 0.0;
  const laserAlpha = allErased
    ? (1 - smoothstep(allErasedT, allErasedT + 0.45, t)) * 0.56
    : lerp(0.56, 0.36, clamp(eraseSweepIdx / ERASE_SWEEP_COUNT, 0, 1));

  // Unstable holographic point-cloud & eye emitter flicker ramping smoothly through erasure into pure void
  const figureFlicker = smoothstep(166.6, 173.6, t) * 0.92 + 0.12;

  // Stage 4: Cinematic composite push-in camera (`173.385s -> 176.88s`)
  //   - Non-linear breathing zoom (1.00x -> 1.48x) + subtle pre-implosion inhale dip (-0.025x)
  //   - Y-axis framing lift eating up dead black ceiling + enveloped micro-drift & restrained Dutch roll (0 -> +1.78° -> 0)
  const zoomU = allErased ? clamp((t - allErasedT) / (CRT_OFF_START_T - allErasedT), 0, 1) : 0;
  const pushCurve = 0.55 * (0.5 - 0.5 * Math.cos(Math.PI * zoomU)) + 0.45 * Math.pow(zoomU, 1.85);
  const inhaleDip = smoothstep(0.905, 0.965, zoomU) * (1 - smoothstep(0.965, 1.0, zoomU));
  const camZoom = 1.0 + pushCurve * 0.48 - inhaleDip * 0.025;
  const eyeCenterU = cloud3 ? (cloud3.leftEye.nx + cloud3.rightEye.nx) * 0.5 : 0.497;
  const eyeCenterV = cloud3 ? (cloud3.leftEye.ny + cloud3.rightEye.ny) * 0.5 : 0.477;
  const headAnchorX = eyeCenterU * w;
  const headAnchorY = eyeCenterV * h;
  const finalTargetCenterY = lerp(headAnchorY, h * 0.475, 0.85);

  // V2.0 Transition T1–T2 (`176.88s -> 177.50s`, 0.62s): pixel-locked handoff at camZoom = 1.48, roll = 0
  const isStarCoreImplode = t >= CRT_OFF_START_T;
  if (isStarCoreImplode) {
    renderStardustCoreImplosion(ctx, w, h, cloud3, t, beat, headAnchorX, headAnchorY, finalTargetCenterY, 1.48);
    ctx.restore();
    return;
  }

  // Gentle golden-violet warmth tapers softly into cold unstable void starlight
  const residualShock = (1 - smoothstep(166.0, 173.2, t)) * 0.42;

  let ptsCount = 0;

  // Stage 4: Subtle floating void stardust motes & fading ground anchor ring during pure-void approach
  if (allErased) {
    const dustEnv = Math.sin(zoomU * Math.PI) * (1 - smoothstep(0.88, 1.0, zoomU));
    if (dustEnv > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let m = 0; m < 48; m++) {
        const mx0 = hash1D(m * 17, 9103) * w;
        const my0 = hash1D(m * 29, 9127) * h;
        const speedY = 12 + hash1D(m * 13, 9151) * 26;
        const driftX = Math.sin(t * (0.9 + hash1D(m * 7, 9173)) + m) * 14;
        const mx = mx0 + driftX;
        const my = (my0 - (t - allErasedT) * speedY + h * 2) % h;
        const mAlpha = (0.14 + 0.24 * hash1D(m * 37, 9199)) * dustEnv;
        const mSize = 1.1 + hash1D(m * 43, 9221) * 1.5;
        ctx.fillStyle = m % 3 === 0 ? rgba('#A8E6FF', mAlpha) : m % 3 === 1 ? rgba('#D4B8FF', mAlpha) : rgba('#FFF0D4', mAlpha * 0.85);
        ctx.fillRect(mx, my, mSize, mSize);
      }
      ctx.restore();
    }
  }

  // Render Gemini-chan (+ remaining room during sweeps 0..9) under Stage 4 composite camera
  ctx.save();
  if (zoomU > 0.0005) {
    const camEnv = Math.sin(zoomU * Math.PI);
    const driftX = Math.sin(t * 1.35) * 4.2 * camEnv;
    const driftY = Math.cos(t * 1.05) * 2.6 * camEnv;
    const camRoll = camEnv * 0.031; // 0° -> +1.78° -> 0°
    const targetCenterY = lerp(headAnchorY, finalTargetCenterY, easeOutCubic(zoomU));
    ctx.translate(headAnchorX + driftX, targetCenterY + driftY);
    ctx.rotate(camRoll);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-headAnchorX, -headAnchorY);
  }

  // Subtle fading ground laser anchor ring beneath Gemini-chan's feet right after room disappears
  if (allErased) {
    const ringAlpha = (1 - smoothstep(0.0, 0.78, zoomU)) * 0.16;
    if (ringAlpha > 0.005) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#7AEBFF', ringAlpha);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(headAnchorX, h * 0.87, w * 0.11, h * 0.022, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  ptsCount = renderLidarPointCloud(ctx, w, h, cloud3, {
    t,
    scanX,
    waveR,
    roomDensity: 1.0,
    knockedChairDensity: 1.0,
    figureLowerDensity: 1.0,
    figureUpperDensity: 1.0,
    eyeGlow: 1.0,
    baseBrightness: 1.02 + beat.pulse * 0.05,
    persistenceFloor: lerp(0.58, 0.90, voidStillness),
    shockR: 1.25,
    shockStrength: residualShock,
    eraseSweepIdx,
    eraseScanX: scanX,
    voidStillness,
    figureFlicker,
    cinematicPushU: zoomU,
    eyeCenterU,
    eyeCenterV,
    isFast: false,
  });

  if (laserAlpha > 0.01) {
    drawLaserSweepOptics(ctx, w, h, scanX, waveR, {
      alpha: laserAlpha,
      isFast: false,
      t,
      cloud: null,
      trailWidthFrac: 0.135,
      shockActive: residualShock * 0.6,
    });
  }

  // Unstable heterochromatic ✦ eye emitters (asymmetric voltage-sag dips + sharp re-ignition spikes!)
  if (cloud3) {
    const lx = cloud3.leftEye.nx * w;
    const ly = cloud3.leftEye.ny * h;
    const rx = cloud3.rightEye.nx * w;
    const ry = cloud3.rightEye.ny * h;

    const eyeTick = Math.floor(t * 26);
    const lRand = hash1D(eyeTick * 17, 8311);
    const rRand = hash1D(eyeTick * 17 + 7, 8329);
    const lDip = lRand < 0.14 * figureFlicker ? lerp(0.24, 0.50, hash1D(eyeTick, 8353)) : lRand > 0.90 ? 1.22 : 1.0;
    const rDip = rRand < 0.14 * figureFlicker ? lerp(0.24, 0.50, hash1D(eyeTick, 8369)) : rRand > 0.90 ? 1.22 : 1.0;
    const lWave = 0.88 + 0.14 * Math.sin(t * 23.0) + 0.07 * Math.sin(t * 41.3);
    const rWave = 0.88 + 0.14 * Math.sin(t * 19.7 + 1.4) + 0.07 * Math.sin(t * 37.9);

    const baseEye = 0.76 + beat.pulse * 0.10;
    const flareL = clamp(baseEye * lerp(1.0, lWave * lDip, figureFlicker), 0.16, 1.30);
    const flareR = clamp(baseEye * lerp(1.0, rWave * rDip, figureFlicker), 0.16, 1.30);
    const spikeScaleL = clamp(0.84 + flareL * 0.18, 0.45, 1.16);
    const spikeScaleR = clamp(0.84 + flareR * 0.18, 0.45, 1.16);

    drawEyeStarFlare(ctx, lx, ly, PALETTE.eyeMagenta, flareL, 0.03, spikeScaleL, true);
    drawEyeStarFlare(ctx, rx, ry, PALETTE.eyeGold, flareR, -0.03, spikeScaleR, true);
  }

  ctx.restore();

  // Stage 3: Beat-synced kinetic lyrics continue through room erasure and stop cleanly at 173.385s!
  if (!allErased) {
    renderKineticLidarLyrics(ctx, w, h, t);
  }

  // Progressive HUD offline & fade-out (`166.00s -> 171.20s`, accelerated alongside faster erasure!)
  const hudFade = 1 - smoothstep(169.00, 171.20, t);
  if (hudFade > 0.01) {
    const targetBracketFade = 1 - smoothstep(166.20, 168.10, t);
    const hudOffline = t >= 168.70;
    drawLidarHud(ctx, w, h, {
      scanX,
      rpmLabel: hudOffline ? '0000 [OFFLINE]' : '0650 [UNMOUNT]',
      ptsCount,
      statusLine: hudOffline
        ? 'HUD // OFFLINE'
        : `UNMOUNT // NODE_${String(Math.min(ERASE_SWEEP_COUNT, eraseSweepIdx + 1)).padStart(2, '0')}/${ERASE_SWEEP_COUNT}`,
      statusHex: hudOffline ? '#8FA8C8' : '#40F4FF',
      targetLockAlpha: targetBracketFade,
      shockActive: residualShock,
      hudAlpha: hudFade,
    });
  }

  ctx.restore();
}
