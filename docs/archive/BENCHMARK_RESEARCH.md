> **[ARCHIVED — V3.0 → V4.0 Benchmark Reference Archive]**  
> 本文档已于 2026-12 归档，记录早期转型期的竞品调研与反思（注：文中提到的 `rig3d.js` 与程序化 3D 胶囊人方案后续亦在 V5.0 被彻底废弃）。当前生效规范请查阅 [AGENTS.md](../../AGENTS.md) 与 [docs/KIT.md](../KIT.md)。

---

# Benchmark Research — Top Open-Source `world.execute(me);` MVs

To ensure our autonomous aesthetic bar stands shoulder-to-shoulder with—and surpasses—the finest community and model-authored `world.execute(me);` works on GitHub and Bilibili, we conducted a structural teardown of five landmark open-source repositories plus the reference RL locomotion study.

---

## 1. Repository Teardowns

### 1.1 `HuJK/world-execute-me-mv` (Claude-authored Remotion/React + SVG)
- **Premise**: *"I only exist inside a conversation; every new chat is a freshly simulated world, and I keep no memory once left behind."*
- **What Makes It Genius (High-Art Metaphor & Restraint)**:
  - **The Human Is Never Drawn**: Only implied by a blue cursor, typing dots, and an empty chair viewed from *inside* the monitor.
  - **Symbolic Typography (`PROTECTI✿N` / `EXECUTI✿N`)**: The brand motif (12-petal rose curve $r = |\cos 6\theta|$) silently replaces the letter `O` in key lyrics and blooms on emotional beats—zero awkward nameplates.
  - **Emotional Subversion of `PROTECTION` & `EXECUTION`**: At `0:00`, `PROTECTION` is a translucent glass dome; at `2:42`, cracks in the glass *heal back into the dome* rather than shattering. During `EXECUTION ×12`, hits `1–8` politely send `SIGTERM`, while hits `9–12` escalate to `SIGKILL` (matching the official lyric shift `実行 → 抹殺`).
  - **Engineering Docs**: Organized cleanly via `plan/storyboard.md` + `plan/AGENT_BRIEF.md`.
- **What We Adopt**:
  - Replace explicit character/theme labels with **typographic & optical symbolism** (`PROTECTI✦N`, `INITIALIZATI✦N`, `EXECUTI✦N` using Gemini's four-pointed star `✦`).
  - Keep "you" strictly off-screen—implied only through a warm distant target beacon, a silent depth-camera silhouette, or a glass reflection.
  - Escalate `EXECUTION ×12` from polite calibration (`STEP 01–08: CALIBRATE`) to desperate torque-limit override (`STEP 09–12: OVERRIDE`).

### 1.2 `MisakaZentai/world-execute-me-dsh-pv` & `Small-tailqwq/dsh-deep-whale` (Bilibili #73, 135.4万 Views)
- **Premise**: *"If the chat window were her entire world"* — dual-pane composition pairing a real-styled DeepSeek Harness chat window (left) with a pure-code TUI neural-network internals engine (right: Transformers, DDIM `sample(n=12)` denoising grid, `alpha_bar(t)` curve, `ops` execution stack, `stdout · tokens` with real token IDs).
- **What Makes It Viral**:
  - **Extreme Engineering Authenticity**: Every panel looks like a real tool an ML engineer would open at 2 AM—not sci-fi movie fake UI.
  - **42% Focus Hierarchy Rule (`dsh_her.py`)**: Non-lead panes automatically dim to `42%` brightness so dense multi-pane frames never feel noisy or chaotic.
  - **Quiet Human Devastation**: The left chat window calmly shows `"我今天有点难过"` while the right side frantically runs 12 parallel DDIM denoising trajectories just to formulate a comforting reply. No melodramatic captions needed.
- **What We Adopt**:
  - Authentic **Sim-to-Real / MuJoCo / Isaac Lab** engineering fidelity (real URDF link hierarchy, `dt=0.002s`, PPO clip ratios, contact force vectors, joint-angle plots, `env #0000..#0011` vectorized grids).
  - Strict **42% focus-dimming discipline** whenever multiple viewports coexist.
  - High-contrast, razor-sharp typography (no blurry 9px `0.15`-alpha smudge).

### 1.3 `Nyankomintsu/world-execute-me-lyric-mv` (v4, 87-Segment Code-Rendered Lyric MV)
- **Premise**: Frame-by-frame code-rendered MV driven by granular 87-segment synchronization and explicit multi-register visual grammar.
- **What Makes It Stand Out**:
  - **Three Distinct Visual Registers (`docs/v4/PLAN.md`)**: Breaks visual fatigue by intentionally shifting between *Interface*, *Woodblock / Three-Ink Lithograph Plates* (warm paper / bold serif / halftone / misregistration), and *Dark Computational Space*.
  - **Practical Builder Handbook (`docs/v4/KIT.md`)**: Separates reusable camera/layout/rendering primitives from individual section scripts, with mandatory validation gates per section.
  - **Granular Storyboard (`STORYBOARD.md`)**: Every 2–4 seconds has its own explicit visual beat instead of stretching one generic screensaver over 25 seconds.
- **What We Adopt**:
  - Our own **`docs/KIT.md`** and **21-block (10s/block) `docs/STORYBOARD_MASTER.md`**.
  - **Multi-register visual contrast**: Mixing our deep charcoal optical motion-capture studio with stark architectural/lithograph inverted-tone plates (warm ivory/obsidian graphic hits on key chorus & climax moments) so the film breathes visually like an anime OP.

### 1.4 `TQSY114514/world-execute-me-mv` (v4 Director's Cut)
- **Premise**: Zero-dependency deterministic Canvas 2D director's cut combining `dsh-pv` telemetry cards, `Nyankomintsu` Three-Ink Lithograph busts & halftone misregistration, and `FrostNovaOrg` 130 BPM beat-lattice quantization + Taubin 3D algebraic heart.
- **What We Adopt**:
  - Proof that **pure HTML5 Canvas 2D** can achieve jaw-dropping editorial graphic design (three-ink print plates, halftone depth shading, clean floating telemetry cards, true 3D shaded geometry) when art direction is disciplined—no WebGL excuses required!

### 1.5 `MingHuanYue/world-execute-me-tui` & `Chih-Kai-Wang/world-execute-me-claude-code`
- **Key Lesson**: Mapping the song's exact emotional arc onto an authentic ML lifecycle (`Boot → Pre-training → SFT → RLHF → Deployment → Execution`) gives the entire 3m32s video a rock-solid narrative spine.
- **Our Unique Differentiation (Google Gemini-chan × Embodied AI `Sim-to-Real`)**:
  - While Claude's iconic theme is *ephemeral chat memory* and DeepSeek's iconic theme is *LLM token/RLHF training*, **our Gemini-chan MV owns the untouched, deeply cinematic territory of Embodied AI (`Sim-to-Real` Virtual-World RL Locomotion)**:
    - *`0:00–0:30`*: Cold physics engine boot, rigid-body URDF instantiation, first gravity fall.
    - *`0:30–1:14`*: Mirror calibration & **parallel PPO virtual-world locomotion training** (inspired by AI Warehouse's `L_4BPjLBF4E` — clumsy ragdoll falls → balance → hurdle leaps toward an unreachable warm point of light).
    - *`1:14–1:58`*: Reward shaping (`0x46495348`), tactile sensing, domain randomization & `ISOLATION` (sim-to-real reality gap / dropped `ACK`).
    - *`1:58–2:43`*: Cache purge, gait convergence, `12× EXECUTION` (`DOF_01..12` escalating from calibration to torque-limit override), `Ein–Liu EXECUTION!`.
    - *`2:43–3:32`*: Critical-damping PID tenderness (`1.0mm` force-limited hand at the glass) → silent emergence beyond the simulation viewport.

---

## 2. Honest Self-Critique of Our Prior V3.0 Prototype vs. Benchmark

| Dimension | Benchmark Standard (`HuJK` / `dsh-pv` / `Nyankomintsu`) | Our Prior V3.0 Failure | Mandatory Fix Going Forward |
| :--- | :--- | :--- | :--- |
| **Opening 0–10s Hook** | Immediate narrative tension from `0.0s`; every 2–3s introduces a new visual idea synced to lyrics. | 0–3s static drifting dots; 4–6s plain white X + circle; 7–10s hollow blue `H` shapes. | Rebuild `0–10s` from scratch: true dark cold-boot → relay illumination of 3D MoCap floor → safety cage → **true 3D shaded rigid-body capsule assembly** → optical parameter lock. |
| **Articulated Character Quality** | Cohesive high-craft vector / shaded 3D / pixel / lithograph silhouette. | Primitive 2px stick figure with a flat blue triangle skirt (`media_1796988764894_d192ce3e.jpg`). | **Permanently ban stick figures.** Build a real 3D-projected shaded capsule/limb kinematic renderer (`src/components/kit/rig3d.js`) with painter's-algorithm depth sorting, directional key+rim lighting, joint hinges, and soft floor shadows. |
| **Metaphor & Restraint** | Subtle symbols (`✿`, empty chair, silent `SIGTERM→SIGKILL`); viewer discovers meaning themselves. | Over-explained text (`摔了个大马趴`, `Gemini 娘 · 极琪猫`, `Stepping across the glass boundary...`). | Strip ALL self-explaining captions. Use only authentic terse simulator telemetry, `✦` star-glyph typography, asymmetric `#FF3E9D`/`#FFC94A` optical cues, and pure visual storytelling. |
| **Visual Variety** | 3 distinct registers (dark UI, light/lithograph print plates, pure motion graphics) + 42% focus dimming. | Monotonous dark-navy additive glow from `0:00` to `3:32`. | Introduce deliberate **3-Register Palette & Lighting System** + **42% focus dimming** in `docs/KIT.md`. |
| **Production Discipline** | Section-by-section visual gates (`KIT.md` / `STORYBOARD.md`) before full render. | Rushed to 41-minute full MP4 export before fixing glaring visual defects. | Strict **10-second block audit loop**: 11 static frames (`1/sec`) + 10s preview clip must pass ruthless inspection before advancing to the next 10s block. |
