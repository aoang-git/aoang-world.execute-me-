# KIT.md — Active Art × Code Symbiosis Visual & Engineering Handbook

This handbook documents the **active visual registers, rendering kits, deterministic asset extraction pipeline, and deprecated modules** currently used in the repository. It serves as the practical technical reference when designing and building the remaining segments (Scenes 7 & 8).

---

## 1. Active Visual Registers (A – G) & Module Map

Every scene in `00:00.00 – 02:57.50` belongs to one of **7 disciplined visual registers**, avoiding monotonous single-style visuals across the 3m32s runtime:

| Register | Name & Aesthetic Grammar | Active Code Modules | Used In |
| :--- | :--- | :--- | :--- |
| **A** | **`STARDUST_SERVO`** — Jet-black `#04040A` void, 24,000-pt rim-concentrated stardust swarms (600 L-eye `#FF3E9D` + 600 R-eye `#FFC94A` + 600 star peaks + 22,200 Hilbert body), 3D silk-ribbon corridor flights, 2.5D depth-parallax stardust offering, plus quiet `≤ 38%` peripheral FOC/CAN monospace rails. | `kit/stardustCorridor.js`<br>`kit/act34Embodiment.js`<br>`kit/stardustMorph.js`<br>`kit/focTelemetry.js` | Scene 1 (`00:00–00:29.74`)<br>Act IV (`01:14.05–01:28.82`) |
| **B** | **`INSTRUMENT_CRT`** — LiDAR-matched midnight lab desk (`KEITH-6485` ammeter, pen holder, overhead beam), Tektronix-grade XY single-beam phosphor physics (velocity brightness + multi-tap persistence + RF/harmonic noise + half-wave AC→DC + RC ripple), Fourier silhouette growth, analog CRT snow, **WebGL1 GPU fisheye + transparent-bezel masked broadcast CRT + Ping-Pong FBO perspective recursive pullback (Droste)**, and full-screen snow breakout into stardust. | `motifs/fourierOscilloscope.js`<br>`kit/lonelyWorkbench.js`<br>`kit/xyOscilloscope.js`<br>`kit/crtNestedSnow.js` | Scene 2 & Act III (`00:29.74–01:14.05`) |
| **C** | **`PRINT_PLATE`** — Sparing `0.12–0.32s` archival `#ECEAE3` off-white / obsidian / cobalt / vermilion-magenta schematic impact flashes (`SIMULATI✦N`, `NO_ACK`) on heavy percussive drops to shatter dark-room visual fatigue. | `kit/printPlate.js` | Transition accents (`15.98s`, `117.92s`) |
| **D** | **`DARKROOM_NEON`** — Glossy reflective `#04040A` studio floor with physical bent-glass outer neon tube contours (`Ne-10` magenta `#FF3E9D` / `Ar-Hg` cyan-indigo `#4CEEFF`), HV ballast strike flicker, plasma travel sweep, `0.24s` afterglow, Fresnel rim lighting, and an inside-the-mountain 3D anamorphic neon lightning sculpture. | `kit/neonGenderSwitch.js`<br>`kit/neonAnamorphicCat.js` | Scene 5A (`01:28.82–01:36.25`)<br>Scene 5B (`01:36.25–01:51.05`) |
| **E** | **`ATTENTION_MATRIX`** — Close-up macro 3D lower-triangular causal Self-Attention prism (`~75–85%` frame fill), alive asymmetric granular particle micro-tremor, localized purr ripples around migrating 3D Softmax attention peaks, and 6-stutter multi-head dropout collapsing into an Attention Sink. | `kit/vectorLatentSpace.js` | Scene 5C (`01:51.05–01:58.36`) |
| **F** | **`WEBGL2_CORRIDOR & COSMOS`** — Zero-dependency pure **WebGL2 GLSL** infinite 42U server corridor (`dv/dt ≥ 0` monotonic acceleration, world-space `uExitZ` physical hall exit, magenta starburst match cut) seamlessly handing off into a pure-cinema 3D deep-space cosmos of **16 real J2000 Gemini stars (`34–1,168 ly`)** + 4,200 procedural background stars. | `kit/serverCorridorGL.js`<br>`kit/geminiCosmos3D.js` | Scene 6A (`01:58.36–02:11.68`)<br>Scene 6A-Solo (`02:11.35–02:27.66`) |
| **G** | **`LIDAR_SLAM & LINUX_TTY`** — First-person 360° `OS1-128` LiDAR room point-cloud SLAM (`30,000` pts), scanline-torn `gemini_eyes` flashes, persistent `gemini-body` RT-Linux `6.8.12-rt14` root console typing `EIN..LIU + EXECUTION`, 10-sweep room erasure, and authentic CRT monitor power-off collapse. | `kit/lidarScanner.js` | Scene 6B (`02:27.66–02:57.50`) |

### Shared Infrastructure
- **Master Scheduler**: `src/scenes/index.js` (`renderMasterFrame`)
- **Darkroom Backdrop & Post-FX**: `src/components/opticalDarkroom.js` (pre-baked additive glow sprites, film grain, vignette, glitch, CRT collapse)
- **Timeline & Spatial Lyrics**: `src/timeline/script.js` (8 Acts, 50 calibrated `LYRIC_CUES`), `src/components/protocolMicroprint.js` (top micro-waveform bar + 4 non-intrusive microprint carriers)
- **Asset Loader**: `src/engine/assets.js` (manifest-driven zero-404 preloader with graceful procedural fallbacks)

---

## 2. Deprecated & Legacy Modules (DO NOT Reuse in New Scenes)

| File | Status | Reason / Replacement |
| :--- | :---: | :--- |
| `src/components/motifs/rlLocomotionSim.js` | **DEPRECATED** | V3.0 12-env PPO stick-figure/rig simulator; completely disconnected from `particleFluid.js`. |
| `src/components/kit/rig3d.js` | **DEPRECATED** | V4.0 procedural Canvas2D "iron-pipe man" humanoid renderer; banned by `AGENTS.md` §1.2 (only `createCamera3D` is still referenced by legacy `embodiedHand.js`). |
| `src/components/kit/neonWarpIsolation.js` | **DEPRECATED** | V5.1 Scene 5C warp speedlines; replaced in `tactileAndKinematics.js` by `vectorLatentSpace.js` (V5.5 Sparse Attention Matrix). |
| `src/components/kit/mocapStage.js` | **LEGACY** | V4.0 MoCap backdrop & glass cage; only `drawStarGlyphWord` is used in Act I, and legacy Act VII–VIII still calls backdrop/dome helpers pending redesign. |
| `src/components/motifs/embodiedHand.js` (`t ≥ 177.50s`) | **PENDING REDESIGN** | `163.48–177.50s` delegates to `lidarScanner.js`; `177.50–211.91s` still renders legacy V2/V4 hand/PID/glass-melt visuals awaiting Scene 7 & 8 redesign. |

---

## 3. Canonical Assets & Deterministic Extraction Pipeline

All canonical artwork sources live in `assets/concepts/`; all deterministic extracted outputs live in `src/assets/extracted/` and are indexed by `src/assets/extracted/manifest.json` (currently **22 JSON assets**, plus 2 binary motion-cloud caches and 3 direct-loaded concept images).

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
  - `assets/concepts/neon_gemini_female.png` & `neon_gemini_male.png` → Scene 5A darkroom neon standees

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

# 3. ONLY after static frames are approved: short local motion preview (NEVER full 212s!)
npm run render:preview -- --start 177.5 --duration 15 --out output/renders/preview_scene7.mp4
```

**Hard Gate**: Full-length 1080p60/4K60 master export is **strictly prohibited** until Scenes 7 & 8 are redesigned, audited, and explicitly approved by the user.
