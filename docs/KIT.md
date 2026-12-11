# KIT.md — V5.0 Art × Code Symbiosis Visual & Engineering Handbook

This handbook replaces the deprecated V4.0 procedural 3D "iron-pipe man" (`rig3d.js`) with a cinema-grade **Art × Code Symbiosis** toolkit designed around **Stardust-Contour Particle Morphing**, **Live FOC/CAN Embodied Control Telemetry**, **Real XY-Mode Oscilloscope Physics**, and **Curved Fisheye CRT Optics**.

---

## 1. Visual Registers (V5.0 三大视觉语域)

### Register A — Stardust Void × Servo Telemetry (`STARDUST_SERVO`)
*Primary for Scene 1 (`00:00 – 00:29.74`) and future latent-space / embodied-motion beats.*
- **Ground**: Pure optical jet-black `#04040A` (maximizes micro-sparkle contrast; avoids muddy dark-blue wash).
- **Subject Grammar**: Dark-interior canonical Gemini-chan silhouettes drawn **exclusively** from shimmering rim-concentrated particles:
  - **Tier 1 (80%) — Micro-Stardust**: `0.7–1.2px` crisp particles in electric lavender `#8F7BFF`, twilight blue `#5588FF`, soft cyan `#6AE6FF`, and pearl white `#EEF4FF`.
  - **Tier 2 (15%) — Chroma Rim Beads**: `1.5–2.4px` colored rim particles tracing hair strands, cat-ear inner fluff, star-pinned cuffs, and billowing hem edges.
  - **Tier 3 (5%) — Specular Star Flares (`✦`)**: Razor-sharp geometric 4-pointed cross-flares (`#FFF4D6`, `#FFE07D`, `#E6D4FF`) twinkling deterministically on audio high-frequency transients and hair-clip star vertices.
  - **Focal Anchors (Highest Luminance)**: Asymmetric heterochromatic eyes — Left `#FF3E9D` (magenta-rose) / Right `#FFC94A` (amber-gold) — rendered with higher density, soft inner iris bloom, and temporal persistence (locking **0.12s earlier** and dispersing **0.12s later** than body dust so her gaze stays hauntedly alive across morphs).
- **Peripheral Telemetry (`≤ 38–42%` contrast)**: Razor-crisp `11–12px` monospace scrolling rails pinned to outer margins (`left: 2%–18%`, `right: 82%–98%`), never intruding on her face or silhouette.

### Register B — Real Lab Instrument Optics (`INSTRUMENT_CRT`)
*Primary for Scene 2 (`00:29.74 – 00:44.51`) and future hardware/tactile calibration beats.*
- **Phase 1 — Tektronix-Grade XY-Mode Oscilloscope**:
  - Dark matte phosphor glass `#070C0B` with subtle calibrated `10×8` division graticule (`alpha ≈ 0.14`), fine center-axis sub-ticks, and realistic bench instrument frame cues (trigger indicator, CH1/CH2 `V/div`, timebase, `XY MODE`, `TRIG'D` LED).
  - **Single Electron Beam Physics**:
    - Velocity-dependent intensity: slower beam segments glow hot pale emerald-white (`#D8FFE8` core + `#2BFF7A` halo); rapid retrace jumps drop to thin translucent green (`#147A3C`).
    - Multi-step phosphor persistence (deterministic `t - k·dt` ghost sub-passes) so moving shapes leave silky physical afterglow tails.
    - **Audio-Reactive RF / Harmonic Noise**: Real `audio-features.json` bass/mid/treble transients inject high-frequency orthogonal jitter, phase ring-modulation spikes, and momentary sync glitches directly onto the live beam!
- **Phase 2 — Curved Convex CRT & Fisheye Optical Convergence**:
  - Seamless physical bridge from monochrome green XY vector trace → progressive harmonic sharpening of Gemini-chan's close-up silhouette → **RGB phosphor triad separation & scanline convergence** → full-color luminous **fisheye CRT stare** (`assets/concepts/gemini_fisheye_crt.jpg`).
  - Real curved bezel vignette, subtle CRT RGB shadow-mask/scanline texture, glass reflection specular arc across the upper-right curvature, gentle optical breathing/parallax sway, and vocal-synced 4-point star flare pulsing inside both eyes.

### Register C — Archival Blueprint / Lithograph Impact Plate (`PRINT_PLATE`)
*Used sparingly (`0.12s–0.22s`) on heavy percussive drops (`4.00s`, `16.00s`, etc.) to punctuate dark continuity.*
- Warm off-white archival stock `#ECEAE3` with obsidian `#12151E`, blueprint cobalt `#2E4CFF`, and signal vermilion-magenta `#E82874` hairline schematics + slight beat-driven ink misregistration.

---

## 2. Canonical Asset Staging & Deterministic Extraction Plan

### Staged V5.0 Assets Currently in `assets/concepts/`
| File | Visual Pose / Role | Target Scene & Usage |
| :--- | :--- | :--- |
| `assets/concepts/stardust_curled.jpg` | Curled hugging knees in faint glass corner, subtle tears, curled tail | **Scene 1 — Pose A** (`PROTECTION` / cold-boot containment) |
| `assets/concepts/stardust_portrait.jpg` | Hooded cat ears, looking upward, glowing magenta/gold eyes & `✦` star clip | **Scene 1 — Pose B** (`OBJECT CREATION` / `INITIALIZATION` awakening) |
| `assets/concepts/stardust_chair.webp` | Sitting backward on chair, looking back over shoulder, tail swaying | **Scene 1 — Pose C** (`Set up our new world` / awareness & spatial orientation) |
| `assets/concepts/stardust_sprint.webp` | Dynamic sprinting profile, hair & starry sleeve streaming particle wake | **Scene 1 — Pose D** (`SIMULATION` rock intro drop / active embodied locomotion) |
| `assets/concepts/gemini_fisheye_crt.jpg` | Extreme fisheye CRT close-up peering through curved glass, glowing star eyes | **Scene 2 — Climax Reveal** (`infinity` → `LIMITATIONS` fourth-wall stare) |

### Deterministic Multi-Pose Particle & Vector Extraction Spec (Pure `f(t)`)
1. **Multi-Pose Stardust Cloud Extractor**:
   - Extract `N = 16,000` (or `20,000`) **index-matched** particles for every pose (`stardust_curled`, `stardust_portrait`, `stardust_chair`, `stardust_sprint`) into `src/assets/extracted/`.
   - Sampling weights: prioritize **high luminance + high Sobel edge magnitude** (preserving pure jet-black interiors and crisp contour sparkle), explicitly tagging **eye-region particles** (`isEye: 1`, magenta/gold) and **star-flare peak particles** (`isStar: 1`).
   - **Optimal Morph Pairing**: Sort particles deterministically by polar angle / Hilbert curve order (or eye-to-eye + body-to-body spatial bucket matching) so morphing from Pose A → B → C → D produces **graceful swirling ribbons**, never chaotic random static.
   - **Pure Deterministic Morph Math `P(i, t)`**:
     - Given morph progress `u ∈ [0, 1]`, interpolate along a **curl-noise displaced cubic Bézier / swirling vortex arc** keyed by deterministic hash `seed(i)` and audio kick impulse `kick(t)`:
       - At `u = 0` or `u = 1`: particles lock crisply onto the target pose with subtle audio-reactive breathing, micro-orbital shimmer, and trailing wake emissions (especially behind `stardust_sprint`'s sleeve and hair).
       - At `u ≈ 0.4–0.6`: particles disperse into a dramatic 3D-projected stardust ribbon / toroidal vortex pulsing with the bass drum before snapping cleanly into the next pose on the exact downbeat!
2. **Oscilloscope Vector Contour Extractor (for Scene 2)**:
   - Extract an ordered continuous 1D closed/multi-stroke XY contour path (`x(s), y(s)` for `s ∈ [0, 1]`) from `gemini_fisheye_crt.jpg` (face boundary, bangs, cat ears, star hairclip, left/right eyes, smile, bezel frame).
   - Compute its **Fourier / progressive-detail representation** so the oscilloscope beam can smoothly morph from `point → circle → sine wave → tangents` directly into a **low-bandwidth noisy green vector trace** of her face, then ramp bandwidth/harmonics up until every strand and star eye snaps razor-sharp right before RGB CRT ignition!

---

## 3. Authentic Peripheral FOC / CAN-FD / Action-Command Telemetry Spec

Used along the quiet outer rails during Scene 1 (`≤ 38%` contrast, zero explanatory prose):

1. **Left Rail — FOC Servo & Inverter Loop (`20 kHz ISR`)**:
   - Live deterministic values coupled to the active pose's physical exertion:
     - `CURLED (idle/standby)`: low current (`Iq: 0.42 A`, `Id: 0.00 A`, `Vbus: 48.02 V`, `pwm: 12.4%`, `state: HOLD_CLAMP`).
     - `PORTRAIT / CHAIR (balance/orient)`: rising torque (`Iq: 3.18 A`, `Vq: 9.4 V`, `theta_e: 142.8°`, `imu_pitch: -1.4°`).
     - `SPRINT (16s rock drop)`: high dynamic drive (`Iq: 18.64 A`, `Vd: -2.14 V`, `Vq: 31.8 V`, `pwm_u/v/w: 0.81/0.44/0.19`, `tau_hip_L: 16.4 N·m`).
   - Miniature live 3-phase `Ia / Ib / Ic` (or `Id / Iq`) hairline waveform sparkline tucked cleanly at the bottom of the left rail.
2. **Right Rail — CAN-FD / EtherCAT Bus & 12-DOF Action Commands**:
   - Scrolling fixed-width frames at audio-locked cadence (accelerated on 16th-note hi-hats):
     - `RX 0x141 [8] q=+0.312 dq=+1.84 tau=+4.21 crc:OK`
     - `TX 0x201 ACT_CMD [hip_p, hip_r, knee, ank] kp=65.0 kd=2.4`
     - `RTT: 0.16ms  LOSS: 0.00%  SYNC: PLL_LOCK`
     - Subtle unspoken motif drops buried naturally in hex/config lines: `SEED: 0x594F55`, `RWD_TOK: 0x46495348`, `RES_HZ: 26.5`.

---

## 4. Segment Verification Discipline (No Full-Video Auto-Exports!)

```powershell
# 1. Syntax check modified modules
Get-ChildItem -Path src,scripts -Recurse -Include *.js,*.mjs | ForEach-Object { node --check $_.FullName }

# 2. Dense static frame audit ONLY for the active segment (e.g., 0.5s or 1.0s spacing)
node scripts/snapshot.mjs --times 0,1,2,3,4,5,6,7,8,9,10 --w 1280 --h 720 --out output/audit_v5_seg1

# 3. ONLY after static frames are approved: short local motion preview (NEVER full 212s!)
npm run render:preview -- --start 0 --duration 15 --out output/renders/preview_v5_scene1a.mp4
```

**Hard Gate**: Full-length 1080p60/4K60 master export is **strictly prohibited** until every single block in the entire track has been individually elevated, audited, and explicitly approved by the user.
