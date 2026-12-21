/**
 * Act I (`00:00.00 – 29.74s`) — True-3D Obsidian Astrolabe & Volumetric 24,000-Particle Genesis Entry
 *
 * V12.0 Synthesis:
 *   - Primary visual lead: `renderObsidianAstrolabeAct1(ctx, state)` (3D obsidian stardust statues & mirror floor).
 *   - Restrained cold-start `focTelemetry` outer-margin rails (`alpha <= 0.21`) restoring hardware/ML ritual
 *     from `00:00.35s` VBUS cold-start through `18.40–27.07s` `EP 0001->1024 / POLICY_CONV`, fading to `0` by `28.60s`.
 */

import { PALETTE } from '../../engine/theme.js';
import { clamp, lerp, smoothstep } from '../../engine/math.js';
import { renderObsidianAstrolabeAct1 } from '../kit/obsidianAstrolabe.js';
import { drawFocCanTelemetry } from '../kit/focTelemetry.js';

export function renderAct1SiliconGenesis(ctx, state) {
  renderObsidianAstrolabeAct1(ctx, state);

  const { w, h, t, beat } = state;
  const endFade = 1 - smoothstep(27.80, 28.60, t);
  if (endFade <= 0.005) return;

  const pulse = beat?.pulse || 0;
  const isColdStart = t < 1.50;
  const isGaitInit = t >= 1.50 && t < 6.10;
  const isChorus = t >= 18.40 && t < 27.07;

  // Strictly capped <= 0.21 so central obsidian astrolabe remains undisputed hero
  let leftAlpha = 0;
  let rightAlpha = 0;
  let visibleKvRows = 8;
  let showPwm = true;
  let waveReveal = 1.0;
  let stateLabel = 'HOLD_CLAMP';
  let stateColor = PALETTE.phosphorCyan;

  if (isColdStart) {
    leftAlpha = smoothstep(0.35, 1.45, t) * 0.095;
    rightAlpha = 0;
    visibleKvRows = 1; // VBUS_DC cold-start only
    showPwm = false;
    waveReveal = 0;
    stateLabel = 'VBUS_COLD';
  } else if (isGaitInit) {
    const p = smoothstep(1.50, 5.40, t);
    leftAlpha = lerp(0.095, 0.175, p);
    rightAlpha = smoothstep(2.40, 5.40, t) * 0.155;
    visibleKvRows = Math.max(1, Math.round(lerp(1, 8, smoothstep(1.50, 4.60, t))));
    showPwm = t >= 3.40;
    waveReveal = smoothstep(2.20, 5.40, t) * 0.88;
    stateLabel = 'GAIT_INIT';
  } else if (t < 18.40) {
    leftAlpha = 0.175 + pulse * 0.018;
    rightAlpha = 0.165 + pulse * 0.018;
    stateLabel = t < 10.85 ? 'PARAM_SYNC' : t < 16.00 ? 'TORQUE_ARM' : 'COMET_SLEW';
    if (t >= 16.00) stateColor = PALETTE.eyeGold;
  } else if (isChorus) {
    leftAlpha = 0.185 + pulse * 0.025;
    rightAlpha = 0.185 + pulse * 0.025;
    stateLabel = 'POLICY_CONV';
    stateColor = PALETTE.eyeGold;
  } else {
    leftAlpha = 0.17;
    rightAlpha = 0.17;
    stateLabel = 'XY_REDIRECT';
    stateColor = PALETTE.ledGreen;
  }

  leftAlpha = clamp(leftAlpha * endFade, 0, 0.21);
  rightAlpha = clamp(rightAlpha * endFade, 0, 0.21);

  const injectProgress = t >= 7.70 && t <= 9.60 ? clamp((t - 7.70) / 1.85, 0, 1) : -1;
  const chorusU = isChorus ? clamp((t - 18.40) / 8.67, 0, 1) : 0;
  const rlEpisode = isChorus ? Math.round(lerp(1, 1024, chorusU)) : -1;
  const rlMeanR = isChorus ? lerp(-14.2, 86.4, smoothstep(0.0, 0.92, chorusU)) : 0;
  const rlVel = isChorus ? lerp(0.18, 1.42, smoothstep(0.05, 0.88, chorusU)) : 0;
  const rlFalls = isChorus ? Math.max(0, Math.round(lerp(7, 0, smoothstep(0.0, 0.65, chorusU)))) : 0;

  const iqAmp = isChorus ? 11.4 + pulse * 4.2 : t >= 16.00 && t < 18.40 ? 14.8 : 1.6 + pulse * 1.4;
  drawFocCanTelemetry(ctx, w, h, t, beat, {
    leftAlpha,
    rightAlpha,
    vbus: lerp(12.4, 48.0, smoothstep(0.25, 1.85, t)),
    iqRef: iqAmp,
    iqMeas: iqAmp - 0.12 + Math.sin(t * 5.2) * 0.08,
    vd: -0.14 + Math.cos(t * 2.1) * 0.05,
    vq: isChorus ? 12.6 + pulse * 3.0 : 2.4 + smoothstep(1.5, 16.0, t) * 4.2,
    errQ: isChorus ? lerp(0.068, 0.012, chorusU) : 0.024,
    kp: isChorus ? 52.0 : 40.0,
    kd: isChorus ? 2.4 : 1.8,
    elecHz: isChorus ? 3.2 : 1.5,
    waveReveal,
    stateLabel,
    stateColor,
    scrollRate: isChorus ? 10.5 : 5.5,
    torqueScale: isChorus ? 1.55 : 0.75,
    injectProgress,
    rlEpisode,
    rlMeanR,
    rlVel,
    rlFalls,
    redirectMode: t >= 27.10,
    visibleKvRows,
    showPwm,
  });
}
