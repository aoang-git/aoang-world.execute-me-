# AGENTS.md — Autonomous Aesthetic & Engineering Constitution (Active)

> This repository is an **art-grade code-rendered MV project** for *world.execute(me);* (Mili, `211.907s`, `130.00 BPM`).
> **Current Project Status (~84% Complete)**:
> - **Implemented & Audited (`00:00.00 – 02:57.50`)**: Scene 1 (`stardustCorridor.js`), Extended Scene 2 (`lonelyWorkbench.js` + `xyOscilloscope.js` + WebGL1 Fisheye), Act III–IV (`act34Embodiment.js`), Scene 5A (`neonGenderSwitch.js`), Scene 5B (`neonAnamorphicCat.js`), Scene 5C (`vectorLatentSpace.js`), Scene 6A (`serverCorridorGL.js` WebGL2), Scene 6A-Solo (`geminiCosmos3D.js`), and Scene 6B (`lidarScanner.js`).
> - **Remaining Work (`02:57.50 – 03:31.91`)**: Scene 7 (Love Bridge, `177.50–192.21s`) and Scene 8 (Quiet Outro, `192.21–211.91s`) still run legacy `embodiedHand.js` and await redesign & implementation.
> - **Hard Rule**: Never rush, never batch-rewrite unconfirmed segments at once, and **NEVER presume completion or trigger a full-length MP4 render without explicit user approval.**

---

## 1. Aesthetic Doctrine — Metaphor Over Exposition (反直白铁律)

> *"MOSS forbade metaphor, rhetorical questions, and implication — yet in art, humans cherish precisely those things. Spelling out the theme explicitly, shoving recognition in the viewer's face afraid they won't get it, is low art (`下品`)."*

### 1.1 Show, Never Explain (严禁把主题写成大白话)
- **FORBIDDEN**: Explanatory captions, narrator commentary, jokey Chinese logs, or character nameplate cards (`Gemini 娘 · 极琪猫`, `// Stepping across the glass boundary...`).
- **REQUIRED**: Let **visual contrast, physical signal behavior, and authentic cold engineering telemetry** carry the metaphor:
  - **Identity without nameplates**: Pure dark-void stardust contours, glowing `#FF3E9D` (left magenta) & `#FFC94A` (right gold) heterochromatic eyes with four-pointed star (`✦`) specular flares, feline ear silhouettes, flowing violet-cyan hair/tail wakes. Those who know, recognize her in 0.1 seconds.
  - **Implicit Embodied Engineering**: Never draw clumsy literal robots falling over to "explain" training. Instead, juxtapose **luminous art-driven particle/optical/neon/LiDAR choreography** with **authentic, terse hardware & ML telemetry** (FOC `Id/Iq/Vd/Vq/PWM`, CAN-FD `0x141..0x14C`, `KEITH-6485` ammeter, Sparse Attention Sink, `OS1-128` LiDAR SLAM, `6.8.12-rt14` Linux console).
  - **Observer Reversal**: Turn mathematical lyrics (*points / circle / sine wave / tangents*) into real instrument signals and fourth-wall optical reversals (curved fisheye CRT gaze, 360° LiDAR scan of the real midnight lab desk).

### 1.2 Hard Visual Redlines (绝对禁止的廉价视觉)
1. **NO 2D Stick Figures AND NO Procedural 3D "Iron-Pipe Men" (严禁火柴人与金属铁管人)**:
   - Both 2D stick figures AND procedural Canvas2D cylinder/sphere humanoid puppets (`src/components/kit/rig3d.js`, `src/components/motifs/rlLocomotionSim.js`) are **DEPRECATED & BANNED** for all new/redesigned scenes.
   - **Use Art × Code Symbiosis**: Drive high-craft canonical artworks (`assets/concepts/`) through deterministic 24k stardust particle physics, authentic XY oscilloscope beams, optical CRT fisheye shaders, physical bent-glass neon tubes, WebGL2 architectural corridors, real J2000 3D starfields, and 30k-pt LiDAR SLAM clouds.
2. **NO Dead Seconds / Screensaver Loops**:
   - Every single **1.0 second** must contain deliberate creative invention, micro-detail, or musical reactivity. Never let a static image or generic looping dots coast for 3–4 seconds.
3. **NO Visual Equality Clutter (42% Focus Hierarchy Rule)**:
   - Every frame has **one unmistakable visual lead**. Peripheral FOC/CAN scrolling rails, oscilloscope graticules, and secondary HUDs stay at **≤ 35–42% luminance/contrast**.
4. **NO Unreadable Smudge Text**:
   - Telemetry must be razor-crisp monospace (`≥ 11px`, clean alignment, authentic embedded/ML/robotics syntax) or omitted entirely.
5. **Disciplined Visual Registers** (full specs & active module map in [docs/KIT.md](docs/KIT.md)):
   - **A (`STARDUST_SERVO`)**: Pure `#04040A` void, 24k stardust sculpture swarms + peripheral FOC/CAN rails.
   - **B (`INSTRUMENT_CRT`)**: Real lab benchtop oscilloscope + XY phosphor beam + WebGL1 fisheye CRT.
   - **C (`PRINT_PLATE`)**: Sparing `0.12–0.32s` high-contrast archival `#ECEAE3` three-ink impact flashes on heavy drops.
   - **D (`DARKROOM_NEON`)**: Glossy darkroom bent-glass neon figures & 3D anamorphic neon lightning sculpture.
   - **E (`ATTENTION_MATRIX`)**: Macro 3D sparse multi-head causal attention prism & attention-sink collapse.
   - **F (`WEBGL2_CORRIDOR & COSMOS`)**: Zero-dependency WebGL2 infinite 42U server corridor → real J2000 3D Gemini deep-space cosmos.
   - **G (`LIDAR_SLAM & LINUX_TTY`)**: First-person 360° LiDAR room SLAM + persistent `gemini-body` RT-Linux root console + authentic CRT power-off collapse.

---

## 2. Production Workflow & Engineering Iron Laws

### 2.1 HARD STOP RULE — NEVER Auto-Export Full Video (严禁自作主张导出成品)
- **STRICTLY FORBIDDEN**: Do **NOT** declare the whole MV finished and do **NOT** run full-length 212-second MP4 exports (`npm run render:1080p` / `npm run render:4k`) on your own initiative.
- Until the user explicitly inspects and signs off on **all** segments (including redesigned Scenes 7 & 8) and explicitly instructs *"export the full video"*, **ONLY** generate:
  1. Fast targeted still-frame audits (`scripts/snapshot.mjs` at `0.5s` or `1.0s` intervals for the active segment only), and
  2. Short segment previews (`5s–15s` at 720p30 via `npm run render:preview -- --start X --duration Y`) **only after** static frames for that segment are reviewed and approved.

### 2.2 Strict One-Segment-at-a-Time Rule (绝不一次改全篇)
- Focus exclusively on **one scene / 10–15 second segment at a time**:
  1. **Second-by-Second Creative Spec**: Design every second's visual hook, audio lock, motion detail, and metaphor in `docs/STORYBOARD_MASTER.md` and align with the user.
  2. **Asset Extraction & Prototype**: Extract deterministic particle clouds / vector paths / optical layers needed for that segment only.
  3. **Fine-Grained Visual Inspection**: Capture dense stills (`0.5s–1.0s` spacing) of ONLY that segment, inspect every frame, ruthlessly critique and refine every detail.
  4. **User Review Gate**: Present the audited frames (and short segment preview if requested) to the user before moving to the next segment.

### 2.3 Mandatory Milestone Git Commit Rule (阶段性成果必提交铁律)
- **ALWAYS Commit Verified Milestones**: Every time a segment, visual overhaul, or meaningful engineering milestone passes syntax (`node --check`), zero-error Playwright runtime checks, and visual frame audit, record a clean, descriptive `git commit` locally.
- **Commit Hygiene**: Stage only source code, docs, canonical concept assets (`assets/concepts/`), and deterministic extracted caches (`src/assets/extracted/`). Never commit raw copyrighted audio, rendered `.mp4` videos, or temporary `output/` audit snapshots. Only `git push` when explicitly requested by the user.

### 2.4 Mandatory Milestone Documentation Sync Rule (里程碑文档同步铁律)
- **NO Silent Drift**: Whenever a scene is redesigned, switched to a new renderer, changes time boundaries, or introduces new visual registers / extracted assets, update the living docs **in the same milestone**:
  1. **`docs/STORYBOARD_MASTER.md`**: Update the segment's exact time window, active module/renderer, status tag, and shot choreography.
  2. **`docs/KIT.md`**: Update only when adding/retiring a visual register, kit module, extraction script, or asset type.
  3. **`README.md` & `AGENTS.md`**: Update progress percentage, remaining segments, and top-level architecture whenever a major scene or rendering tier changes.

---

## 3. Technical Invariants (不可破坏的工程铁律)

- **Pure Determinism**: `renderFrame(frameIndex)` must be a pure function of `frameIndex` (and immutable preloaded audio/math/image assets). No `Math.random()`, no mutable frame-to-frame accumulator drift that breaks seeking or multi-worker parallelism.
- **Hybrid Canvas 2D + WebGL1/WebGL2 Determinism**:
  - Core logical coordinate system is `1920×1080` (with `2×` scaling for 4K).
  - GPU-accelerated sub-engines (`fourierOscilloscope.js` WebGL1 fisheye shader with CPU fallback; `serverCorridorGL.js` zero-dependency WebGL2 GLSL corridor) must remain 100% deterministic across arbitrary frame seeks and headless Chromium worker processes.
- **Real Audio Source of Truth**:
  - Track: `assets/audio/world.execute (me) ; - Mili[Miracle Milk].flac`
  - Exact duration: `211.907s` (`12,715` frames @ `60fps`), `130.00 BPM`, `beatOffsetSec = 0.080s`
  - Key real-audio landmarks: `1.25s` kick, `4.00s` impact, `7.25s` kick, `10.00s` impact, `16.00s` rock intro drop, `29.74s` Verse 1, `44.51s` Pre-Chorus 1, `59.40s` Chorus 1 drop, `74.05s` Verse 2, `88.82s` Pre-Chorus 2, `103.60s` Chorus 2, `118.36s` Act VI Corridor, `131.35s` Deep-Space Match Cut, `147.66s` LiDAR Execution Climax, `159.08s` 6-language countdown (`0.4615s`/word), `162.63s` `If I can` Reveal, `177.50s` Love Bridge, `192.21s` Quiet Outro, `205.50s` whispered `EXECUTION.`, `207.4s–211.9s` silence tail.
- **Zero Runtime Errors & Clean Syntax**: All `.js` / `.mjs` files pass `node --check` and execute in Playwright headless Chromium with `0` console errors, `0` uncaught exceptions, and `0` unexpected HTTP `>=400` responses.
- **Asset Hygiene**: Canonical visual sources live in `assets/concepts/`; deterministic extracted JSON/bin caches live in `src/assets/extracted/` (indexed by `manifest.json`). Never commit raw copyrighted audio or large `.mp4` renders to git.

---

## 4. Repository Document Map

| File | Role | Status |
| :--- | :--- | :---: |
| [README.md](README.md) | Project overview, current architecture, asset pipeline & CLI quickstart | **Active** |
| [AGENTS.md](AGENTS.md) | Engineering & aesthetic constitution, redlines, workflow & doc-sync rules | **Active** |
| [docs/STORYBOARD_MASTER.md](docs/STORYBOARD_MASTER.md) | Second-by-second master storyboard (`00:00–02:57.50` locked; Scenes 7–8 pending) | **Active** |
| [docs/KIT.md](docs/KIT.md) | Active Visual Registers (A–G), kit module map, asset spec & deprecated list | **Active** |
| [docs/archive/DESIGN_V2_V3.md](docs/archive/DESIGN_V2_V3.md) | Historical V2.0–V3.0 design spec archive | **Archived** |
| [docs/archive/BENCHMARK_RESEARCH.md](docs/archive/BENCHMARK_RESEARCH.md) | Historical V3.0→V4.0 open-source MV teardown archive | **Archived** |
