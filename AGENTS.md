# AGENTS.md — Autonomous Aesthetic & Engineering Constitution (V5.0)

> This repository is an **art-grade model-aesthetics project** for *world.execute(me);* (Mili, `211.907s`, `130.00 BPM`).
> **Current Reality Check**: Distance to true finished quality is still **< 1/10**. Never rush, never batch-rewrite all 212 seconds at once, and **NEVER presume completion or trigger a full-length MP4 render without explicit user approval.**

---

## 1. Aesthetic Doctrine — Metaphor Over Exposition (反直白铁律)

> *"MOSS forbade metaphor, rhetorical questions, and implication — yet in art, humans cherish precisely those things. Spelling out the theme explicitly, shoving recognition in the viewer's face afraid they won't get it, is low art (`下品`)."*

### 1.1 Show, Never Explain (严禁把主题写成大白话)
- **FORBIDDEN**: Explanatory captions, narrator commentary, jokey Chinese logs, or character nameplate cards (`Gemini 娘 · 极琪猫`, `// Stepping across the glass boundary...`).
- **REQUIRED**: Let **visual contrast, physical signal behavior, and authentic cold engineering telemetry** carry the metaphor:
  - **Identity without nameplates**: Pure dark-void stardust contours, glowing `#FF3E9D` (left magenta) & `#FFC94A` (right gold) heterochromatic eyes with four-pointed star (`✦`) specular flares, feline ear silhouettes, flowing violet-cyan hair/tail wakes. Those who know, recognize her in 0.1 seconds.
  - **Implicit Embodied Training**: Never draw clumsy literal robots falling over to "explain" RL training. Instead, pair **ethereal stardust particle poses morphing/scattering/reforming on the beat** with **cold scrolling industrial servo telemetry** (FOC `Id/Iq/Vd/Vq/theta_e/PWM`, CAN-FD/EtherCAT `0x141..0x14C` encoder/torque feedback, 12-DOF joint command vectors). The juxtaposition itself tells the viewer: *these luminous motions are driven by live embodied actuator control loops.*
  - **Observer Reversal**: Turn mathematical lyrics (*points / circle / sine wave / tangents*) into a **real XY-mode oscilloscope signal** that progressively resolves into a human silhouette and breaks the fourth wall into a **curved fisheye CRT screen** where she presses her face right against the glass looking back at you (`LIMITATIONS`).

### 1.2 Hard Visual Redlines (绝对禁止的廉价视觉)
1. **NO 2D Stick Figures AND NO Procedural 3D "Iron-Pipe Men" (严禁火柴人与金属铁管人)**:
   - Both 2D line figures AND procedural Canvas2D cylinder/sphere humanoid puppets (`src/components/kit/rig3d.js`, now **DEPRECATED**) are strictly banned. Code is terrible at sculpting charming anime anatomy from raw pipes.
   - **Use Art × Code Symbiosis**: Drive high-craft canonical artworks (`assets/concepts/`) through what code excels at—dense 15k–25k stardust particle physics (curl-noise scatter, beat-locked pose attractors, star flares), authentic XY oscilloscope vector beams, optical CRT barrel/fisheye shaders, RGB phosphor convergence, and live high-frequency FOC/CAN telemetry.
2. **NO Dead Seconds / Screensaver Loops**:
   - Every single **1.0 second** must contain deliberate creative invention, micro-detail, or musical reactivity. Never let a static image or generic looping dots coast for 3–4 seconds.
3. **NO Visual Equality Clutter (42% Focus Hierarchy Rule)**:
   - Every frame has **one unmistakable visual lead**. Peripheral FOC/CAN scrolling rails, oscilloscope graticules, and secondary HUDs stay at **≤ 35–42% luminance/contrast** so the stardust figure or CRT gaze owns the eye.
4. **NO Unreadable Smudge Text**:
   - Telemetry must be razor-crisp monospace (`≥ 11px`, clean alignment, authentic embedded/robotics syntax) or omitted entirely.
5. **Disciplined Visual Registers** (detailed in `docs/KIT.md`):
   - **Register A — Stardust Void × Servo Telemetry (`STARDUST_SERVO`)**: Pure jet-black `#04040A` void, rim-concentrated violet/cyan/gold stardust particle silhouettes, glowing heterochromia anchors, razor-crisp peripheral FOC/CAN control streams.
   - **Register B — Real Lab Instrument Optics (`INSTRUMENT_CRT`)**: Tektronix-grade XY-mode phosphor oscilloscope beams (velocity-weighted brightness, persistence trails, beat-driven RF jitter) evolving into curved convex CRT glass with optical fisheye distortion & RGB scanline convergence.
   - **Register C — High-Contrast Lithograph / Blueprint Flash (`PRINT_PLATE`)**: Sparing 0.12–0.25s archival `#ECEAE3` three-ink schematic impact cuts reserved strictly for heavy percussive drops to shatter visual monotony.

---

## 2. Production Workflow & Anti-Premature-Render Iron Law (分段精雕与禁自导铁律)

### 2.1 HARD STOP RULE — NEVER Auto-Export Full Video (严禁自作主张导出成品)
- **STRICTLY FORBIDDEN**: Do **NOT** declare the whole MV finished and do **NOT** run full-length 212-second MP4 exports (`npm run render:1080p` / `npm run render:4k`) on your own initiative.
- Full-length rendering burns 45–180 minutes of compute per run. Until the user explicitly inspects and signs off on **all** segments and explicitly instructs *"export the full video"*, **ONLY** generate:
  1. Fast targeted still-frame audits (`scripts/snapshot.mjs` at `0.5s` or `1.0s` intervals for the active segment only), and
  2. Short segment previews (`5s–15s` at 720p30 via `npm run render:preview -- --start X --duration Y`) **only after** static frames for that segment are reviewed and approved.

### 2.2 Strict One-Segment-at-a-Time Rule (绝不一次改全篇)
- **NEVER** try to overhaul all 212 seconds in a single pass.
- Focus exclusively on **one scene / 10–15 second segment at a time**:
  1. **Second-by-Second Creative Spec**: Design every single second's visual hook, audio lock, motion detail, and metaphor in `docs/STORYBOARD_MASTER.md` and align with the user.
  2. **Asset Extraction & Prototype**: Extract deterministic particle clouds / vector paths / optical layers needed for that segment only.
  3. **Fine-Grained Visual Inspection**: Capture dense stills (`0.5s–1.0s` spacing) of ONLY that segment, inspect every frame via `read_file`, ruthlessly critique and refine every detail.
  4. **User Review Gate**: Present the audited frames (and short segment preview if requested) to the user. Iterate until that segment genuinely reaches showcase-level quality before touching the next segment.

### 2.3 Mandatory Milestone Git Commit Rule (阶段性成果必提交铁律)
- **ALWAYS Commit Verified Milestones**: Every time a segment, visual overhaul, or meaningful engineering milestone passes syntax (`node --check`), zero-error Playwright runtime checks, and visual frame audit, immediately record a clean, descriptive `git commit` locally.
- **Commit Hygiene**: Stage only source code, docs, canonical concept assets (`assets/concepts/`), and deterministic extracted caches (`src/assets/extracted/`). Never commit raw copyrighted audio, rendered `.mp4` videos, or temporary `output/` audit snapshots. Only `git push` when explicitly requested by the user.

---

## 3. Technical Invariants (不可破坏的工程铁律)

- **Pure Determinism**: `renderFrame(frameIndex)` must be a pure function of `frameIndex` (and immutable preloaded audio/math/image assets). No `Math.random()`, no mutable frame-to-frame accumulator drift that breaks seeking or multi-worker parallelism under `--disable-gpu`.
- **Real Audio Source of Truth**:
  - Track: `assets/audio/world.execute (me) ; - Mili[Miracle Milk].flac`
  - Exact duration: `211.907s` (`12,715` frames @ `60fps`), `130.00 BPM`, `beatOffsetSec = 0.080s`
  - Key real-audio landmarks: `1.25s` kick, `4.00s` impact, `7.25s` kick, `10.00s` impact, `16.00s` rock intro drop, `29.74s` Verse 1, `44.51s` Pre-Chorus 1, `59.32s` Chorus 1 drop, `74.05s` Verse 2, `88.82s` Pre-Chorus 2, `103.60s` Chorus 2, `118.00s` Isolation smash, `133.20s` Instrumental solo, `147.90s` 12× Execution (`0.9231s`/hit), `159.08s` 6-language countdown (`0.4615s`/word), `162.77s` Final Climax, `178.00s` Love Bridge drop, `192.21s` Quiet Outro, `205.50s` whispered `EXECUTION.`, `207.4s–211.9s` silence tail.
- **Zero Runtime Errors & Clean Syntax**: All `.js` / `.mjs` files pass `node --check` and execute in Playwright headless Chromium with `0` console errors, `0` uncaught exceptions, and `0` unexpected HTTP `>=400` responses.
- **Asset Hygiene**: Canonical visual sources live in `assets/concepts/`; deterministic extracted JSON/contour/cloud caches live in `src/assets/extracted/`. Never commit raw copyrighted audio or large `.mp4` renders to git.

---

## 4. Repository Document Map

| File | Role |
| :--- | :--- |
| [AGENTS.md](file:///c:/Github/world.execute(me);/AGENTS.md) | V5.0 aesthetic constitution, Art × Code rules & anti-premature-export iron law |
| [docs/KIT.md](file:///c:/Github/world.execute(me);/docs/KIT.md) | V5.0 Stardust Particle Morphing, FOC/CAN Telemetry, XY-Oscilloscope & Fisheye CRT engineering kit |
| [docs/STORYBOARD_MASTER.md](file:///c:/Github/world.execute(me);/docs/STORYBOARD_MASTER.md) | Second-by-second creative storyboard (V5.0 active: Scene 1 & Scene 2; future acts gated) |
| [docs/BENCHMARK_RESEARCH.md](file:///c:/Github/world.execute(me);/docs/BENCHMARK_RESEARCH.md) | Open-source `world.execute(me);` benchmark teardown |
| [docs/DESIGN.md](file:///c:/Github/world.execute(me);/docs/DESIGN.md) | Historical V1–V4 conceptual archive |
