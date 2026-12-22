# KIT.md — Active Art × Code Symbiosis Visual & Engineering Handbook

This handbook documents the **active visual registers, rendering kits, deterministic asset extraction pipeline, and deprecated modules** currently used in the repository. It serves as the practical technical reference for maintenance, optional legacy cleanup, and reproducible local rendering across all 8 locked acts.

---

## 1. Active Visual Registers (A – H) & Module Map

Every scene across the full `00:00.00 – 03:31.91` runtime belongs to one of **8 disciplined visual registers** (7 active + 1 retired E), avoiding monotonous single-style visuals:

| Register | Name & Aesthetic Grammar | Active Code Modules | Used In |
| :--- | :--- | :--- | :--- |
| **A** | **`STARDUST_SERVO`** — Jet-black `#04040A` void, 24,000-pt rim-concentrated stardust swarms (600 L-eye `#FF3E9D` + 600 R-eye `#FFC94A` + 600 star peaks + 22,200 Hilbert body), 3D silk-ribbon corridor flights, 2.5D depth-parallax stardust offering, plus quiet `≤ 38%` peripheral FOC/CAN monospace rails. | `kit/stardustCorridor.js`<br>`kit/act34Embodiment.js`<br>`kit/stardustMorph.js`<br>`kit/focTelemetry.js` | Scene 1 (`00:00–00:29.74`)<br>Act IV (`01:14.05–01:28.82`) |
| **B** | **`INSTRUMENT_CRT`** — LiDAR-matched midnight lab desk (`KEITH-6485` ammeter, pen holder, overhead beam), Tektronix-grade XY single-beam phosphor physics (velocity brightness + multi-tap persistence + RF/harmonic noise + half-wave AC→DC + RC ripple), Fourier silhouette growth, analog CRT snow, **WebGL1 GPU fisheye + transparent-bezel masked broadcast CRT + Ping-Pong FBO perspective recursive pullback (Droste)**, and full-screen snow breakout into stardust. | `motifs/fourierOscilloscope.js`<br>`kit/lonelyWorkbench.js`<br>`kit/xyOscilloscope.js`<br>`kit/crtNestedSnow.js` | Scene 2 & Act III (`00:29.74–01:14.05`) |
| **C** | **`PRINT_PLATE`** — Sparing `0.12–0.32s` archival `#ECEAE3` off-white / obsidian / cobalt / vermilion-magenta schematic impact flashes (`SIMULATI✦N`, `NO_ACK`) on heavy percussive drops to shatter dark-room visual fatigue. | `kit/printPlate.js` | Transition accents (`15.98s`, `117.92s`) |
| **D** | **`DARKROOM_NEON`** — Unified monumental 24.4m 42U monolith dark corridor (`darkCorridorHall.js`, `y ∈ [-12.2, +12.2]` matching `serverCorridorGL.js` 1:1) with Gaussian soft-falloff wire-mesh cages, **V7.0 physical bent-glass neon sign engine** (`handcraftedNeonSign.js`: thermal-bend micro-perturbation, blackout crossover bridges, 3D cylindrical glass wall specular/shadow, cathode dark zones, catenary HV cables, 4 acrylic bolts, internal `double_hollow` cross-braces, steel cantilever trusses & `8×6` 3D perspective grids), off-axis arced 5A switch with extended `PM` & zero-blackout 5B handoff (`neonGenderSwitch.js`), continuous C² Catmull-Rom 3D neon chandelier flight (`neonAnamorphicCat.js`), and Hong Kong cantilevered neon canyon (`z = -15.5..-81.5m`) → two-stage WebGL2 ignition → early `ISOLATION` punch-through (`118.85–119.45s`, `neonIsolationCorridor.js`). | `kit/darkCorridorHall.js`<br>`kit/handcraftedNeonSign.js`<br>`kit/neonGenderSwitch.js`<br>`kit/neonAnamorphicCat.js`<br>`kit/neonIsolationCorridor.js` | Scene 5A (`01:28.82–01:36.25`)<br>Scene 5B (`01:36.25–01:51.05`)<br>Scene 5C (`01:51.05–01:58.36`) + 6A Punch (`–01:59.55`) |
| **E** | **`ATTENTION_MATRIX` *(Retired)*** — Legacy V5.5 sparse multi-head causal Self-Attention prism; replaced in Scene 5C by V6.0 unified 42U corridor isolation (`neonIsolationCorridor.js`). | `kit/vectorLatentSpace.js` *(deprecated)* | — |
| **F** | **`WEBGL2_CORRIDOR & COSMOS`** — Zero-dependency pure **WebGL2 GLSL** 24.4m infinite 42U server corridor (`BASE_FOV=62°`, 12-tap volumetric Bloom, two-stage near-field→near-to-far forward ignition, coupled 3-shot wall-skim / `45°→102°` zoom / `90°` hydraulic trench compression, physical `uExitZ` exit, beat-pulsing beacon star with `0.0px` `roll=π` lock) seamlessly handing off into V8.4 pure-cinema 3D deep-space cosmos (**16 real J2000 Gemini stars `34–1,168 ly`**, 4,200 spherical stars, 5-layer nebula, `0.55s` still-starfield hold → C² zero-jerk staggered 3-axis dive-and-bank arc with `fovScale 1.0→0.88→1.0` & soft foreground close-pass star `FLYBY_PASS_STAR` → zero-seam unbroken clockwise roll `-4.2°→0°→+3.2°` & overlapping forward push-in zoom with `α Castor × β Pollux` pure optical anamorphic twin resonance → 2-beat **Pre-Sweep 0** cool-cyan LiDAR point-cloud collapse bridge). | `kit/serverCorridorGL.js`<br>`kit/geminiCosmos3D.js` | Scene 6A (`01:58.36–02:11.68`)<br>Scene 6A-Solo (`02:11.35–02:27.66`) |
| **G** | **`LIDAR_SLAM & LINUX_TTY`** — First-person 360° `OS1-128` LiDAR room point-cloud SLAM (`30,000` pts), scanline-torn `gemini_eyes` flashes, persistent `gemini-body` RT-Linux `6.8.12-rt14` root console typing `EIN..LIU + EXECUTION`, 10-sweep room erasure, and **V2.0 Stardust Vortex Implosion → Dual-Eye Star Core Singularity** (`176.88–177.50s`) locked at `(0.50w, 0.50h)` with peak brightness `1.0` for zero-blackout handoff into Register H. | `kit/lidarScanner.js` | Scene 6B (`02:27.66–02:57.50`) |
| **H** | **`HONEYCOMB_OUTRO_ED`** — 100% deterministic flat-top hexagonal matrix driven by WeakMap-cached 1:1 Demo sliding-window AGC + causal attack/release/afterglow radial wave propagation (`audioFeatures`), **V2.0 T3 Star-Core Bloom** (`177.50–178.55s` ice-blue/lavender expanding star ring `0→0.46w`, 36 burst stardust motes, non-bouncy `0.78→1.00` cover crystallization, center-out hex wakeup), user-custom 124-cell symmetric heart mask (`Stage 1`: `sensitivity 0.90 / radialDecay 1.25 / thresh 22% / gridGap 2.0`), converged gap-fitted `particleRing` (`lift 0.26*discR`, `trailSteps<=4`), **Stage 1 Enhancement Trio** (Module A star-sea bipolar nebulae & 52 parallax depth stars + vignette; Module B restrained top telemetry micro-HUD & `12×12` view-finder corners exiting by `192.20s`; Module C 4-cue etched love formulas/code between dark grid and lit hexes cleared at `192.18s`), C² left dock (`0.27w`) compact full-matrix field (`Stage 2`: zero HUD/formula pollution, right nebulae `<30%`) + right-side offscreen-feathered movie ED credits roll & additive `gemini_fullbody` stardust hologram → `205.40s` damped-time brake, outer-to-inner indigo ring extinguish (`205.40–207.95s`), and `> world.execute(me);` / `EXECUTION.` dual-beat warm-gold ECG finale fading to pure `#020308`. | `kit/honeycombOutro.js`<br>`motifs/embodiedHand.js`<br>`motifs/pointCloudRenderer.js` | Scene 7 & Scene 8 (`02:57.50–03:31.91`) |

### Shared Infrastructure
- **Master Scheduler**: `src/scenes/index.js` (`renderMasterFrame`)
- **Darkroom Backdrop & Post-FX**: `src/components/opticalDarkroom.js` (pre-baked additive glow sprites, film grain, vignette, glitch, CRT collapse)
- **Timeline & Spatial Lyrics**: `src/timeline/script.js` (8 Acts, 50 calibrated `LYRIC_CUES`), `src/components/protocolMicroprint.js` (English-only subtitles, `59.38–88.74s` kinetic spatial lyrics, suppressed redundant bottom lyrics in the neon corridor, legacy microprint suppressed from `147.66s` onward)
- **Asset Loader**: `src/engine/assets.js` (manifest-driven zero-404 preloader with graceful procedural fallbacks)

---

## 2. Deprecated & Legacy Modules (DO NOT Reuse in New Scenes)

| File | Status | Reason / Replacement |
| :--- | :---: | :--- |
| `src/components/motifs/rlLocomotionSim.js` | **DEPRECATED** | V3.0 12-env PPO stick-figure/rig simulator; completely disconnected from `particleFluid.js`. |
| `src/components/kit/rig3d.js` | **DEPRECATED** | V4.0 procedural Canvas2D "iron-pipe man" humanoid renderer; banned by `AGENTS.md` §1.2 and completely disconnected after V9.0 `embodiedHand.js` cleanup. |
| `src/components/kit/neonWarpIsolation.js` | **DEPRECATED** | V5.1 Scene 5C warp speedlines; superseded by V6.0 `neonIsolationCorridor.js`. |
| `src/components/kit/vectorLatentSpace.js` | **DEPRECATED** | V5.5 Scene 5C sparse attention matrix; replaced in `tactileAndKinematics.js` by V6.0 `neonIsolationCorridor.js` (unified 42U dark corridor + sequential neon signs + 6A power-on handoff). |
| `src/components/kit/mocapStage.js` | **LEGACY** | V4.0 MoCap backdrop & glass cage; only `drawStarGlyphWord` is still used in Act I (disconnected from Act VII–VIII after V9.0 `honeycombOutro.js` migration). |
| `src/components/motifs/embodiedHand.js` | **ACTIVE DISPATCHER** | Clean slim dispatcher: `163.48–177.50s` delegates to `lidarScanner.js` (zero-regression protected); `177.50–211.91s` delegates to V9.0 `honeycombOutro.js`. Legacy V1–V4 hand/PID/glass-cage code removed. |

---

## 3. Canonical Assets & Deterministic Extraction Pipeline

All canonical artwork sources live in `assets/concepts/`; all deterministic extracted outputs live in `src/assets/extracted/` and are indexed by `src/assets/extracted/manifest.json` (currently **22 JSON assets**, plus 2 binary motion-cloud caches and **6 direct-loaded concept images**).

### Extraction Scripts (`scripts/`)
| Script | CLI / Usage | Outputs Produced |
| :--- | :--- | :--- |
| `scripts/extract-assets.mjs` | `npm run assets:extract` | Base point clouds (`gemini_eyes`, `embodied_hand`, `gemini_portrait`, `gemini_fullbody`), 64-order Fourier contour (`gemini_silhouette`), V5 stardust poses (`stardust_curled/portrait/chair/sprint`), `fisheye_crt_contours`, 3× LiDAR room clouds (`lidar_room_1/2/3`), and neon contours/lineart (`neon_female_contour`, `neon_male_contour`, `neon_cat_lineart`). |
| `scripts/extract-scene1-motion.mjs` | `node scripts/extract-scene1-motion.mjs` | Unified 24,000-pt Scene 1 static station clouds (`scene1_walk_cloud`, `scene1_point_cloud`, `scene1_squat_cloud`) and `SDMC` binary motion-cloud streams (`scene1_walk_motion.bin`, `scene1_squat_motion.bin`). |
| `scripts/extract-act4-clouds.mjs` | `node scripts/extract-act4-clouds.mjs` | Unified 24,000-pt Act IV dark-stardust clouds (`act4_offer_cloud`, `act4_clasp_cloud`, `act4_kneel_cloud`) with exact pixel-measured eyelid-curve anchors. |

### Unified 24,000-pt Stardust Cloud Standard (Scene 1 & Act IV)
- **Bucket Layout**: `0..599` Left Eye (`#FF3E9D`), `600..1199` Right Eye (`#FFC94A`), `1200..1799` Star Flare Peaks (`✦`), `1800..23999` Hilbert-sorted Rim/Body Particles (Sobel edge + luminance weighted Efraimidis-Spirakis sampling).
- **Direct-Loaded Raster Artworks** (loaded by `src/engine/assets.js` alongside JSON clouds):
  - `assets/concepts/gemini_fisheye_crt.jpg` → Scene 2D WebGL1 fisheye CRT reveal
  - `assets/concepts/Generated Image December 20, 2026 - 12_46AM.png` → Unified close-up & recursive CRT bezel (`crt_bezel_closeup_img` / `crt_bezel_nested_img`, fallback `crt_bezel_closeup.png`)
  - `assets/concepts/neon_gemini_female.png` & `neon_gemini_male.png` → Scene 5A darkroom neon standees
  - `assets/concepts/music_image.png` (`music_image`) → Act VII–VIII V9.4 Honeycomb Matrix primary rotating cover artwork (`SPIN_AVATAR_DISC = true`, 1 full revolution with C² inertial slowdown settling upright at `206.20s`) + deterministic 48×48 hue-bucket palette extraction
  - `assets/concepts/honeycomb_avatar.png` (`honeycomb_avatar`) → Fallback upright avatar crop

---

## 4. Dynamic Physical Particle Character Animation (Reference Playbook)

> **Anti-Pattern (Never Do This)**: Independently random-sampling particles per video frame causes severe "TV static boiling" at 60fps. True physical motion relies on **temporal correspondence** (consistent particle IDs across frames) or **single-swarm morphing between high-craft static stations**.

| Shot Type | Recommended Strategy | Notes |
| :--- | :--- | :--- |
| **Multi-Pose 3D Corridor / Offering** | **Unified 24k Static Stations + 3D Silk-Ribbon Morph** *(Proven in Scene 1 & Act IV)* | Zero boiling noise, razor-sharp face/eyes, 100% deterministic `f(t)`. |
| **Breathing / Micro-Expression / Hand Reach** | **Static Cloud + Localized Gesture Morph / Spring-Damper** *(Proven in Act IV Eyelid Compression)* | Keeps static anatomy rock-steady while moving only target limbs/eyelids. |
| **2–5s Turn / Dance / Walk Clip** | **Optical Flow Particle Advection (`SDMC` binary cache)** | Track fixed particle IDs offline via dense optical flow; interpolate at 60fps. |
| **360° Free-Orbit Full-Body Action** | **Offline 3D Mesh Surface-Bound Point Cloud** | Bind particles to fixed `(triangle_id, u, v)` barycentric coordinates in Blender/Three.js; bake 3D trajectories offline. |

---

## 5. Segment Verification Discipline (No Full-Video Auto-Exports!)

```powershell
# 1. Syntax check all JS/MJS modules
Get-ChildItem -Path src,scripts -Recurse -Include *.js,*.mjs | ForEach-Object { node --check $_.FullName }

# 2. Dense static frame audit ONLY for the active segment (0.5s or 1.0s spacing)
node scripts/snapshot.mjs --times 177.5,178.5,180,182,184,186,188,190,192 --w 1280 --h 720 --out output/audit_scene7

# 3. ONLY after static frames are approved: short local motion previews (<= 10s per clip; overlap 1-3.5s across transitions as needed; NEVER full 212s!)
npm run render:preview -- --start 177.5 --duration 10 --out output/renders/preview_scene7_p1.mp4
npm run render:preview -- --start 184.5 --duration 8 --out output/renders/preview_scene7_p2.mp4
```

**Hard Gate**: Any new full-length 1080p60/4K60 re-export still requires explicit user approval after inspecting affected segments and preview slices.
