/**
 * V7.0 Act III–IV 调度适配层（particleFluid.js）
 *   - Act III (`0x02 // RL_LOCOMOTION_PPO`, 66.65s – 74.05s) -> `renderAct3ExecutionSim`
 *   - Act IV  (`0x03 // REWARD_SHAPING_PURR`, 74.05s – 88.82s) -> `renderAct4StardustOffering`
 *   - 保留 `drawImuGyroRings` 导出以维持工具函数兼容性；彻底移除已废弃的 `rlLocomotionSim.js` / `rig3d.js` 依赖。
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import { project3D, rotate3D, TAU } from '../../engine/math.js';
import { renderAct3ExecutionSim, renderAct4StardustOffering } from '../kit/act34Embodiment.js';

/**
 * 绘制三道极细正交 IMU 陀螺校准环（3D 空间姿态标定）
 */
export function drawImuGyroRings(ctx, cx, cy, t, radius = 340, alpha = 0.25, tiltAmp = 1.0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const rings = [
    { rx: t * 0.35 * tiltAmp, ry: t * 0.22, col: PALETTE.phosphorCyan, r: radius },
    { rx: Math.PI * 0.5 + t * 0.28 * tiltAmp, ry: -t * 0.31, col: PALETTE.starBlue, r: radius * 0.92 },
    { rx: Math.PI * 0.25 - t * 0.24 * tiltAmp, ry: Math.PI * 0.5 + t * 0.19, col: PALETTE.auroraViolet, r: radius * 1.08 },
  ];

  const segs = 72;
  for (const ring of rings) {
    ctx.strokeStyle = rgba(ring.col, alpha);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const rot = rotate3D(Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0, ring.rx, ring.ry, 0);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, 950, 760);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 渲染 Act III (`66.65s – 74.05s`) -> V7.0 Execution Simulation
 */
export function renderAct3SensoryOverdrive(ctx, state) {
  renderAct3ExecutionSim(ctx, state);
}

/**
 * 渲染 Act IV (`74.05s – 88.82s`) -> V7.0 Stardust Offering & Neon Condensation
 */
export function renderAct4HapticMetabolism(ctx, state) {
  renderAct4StardustOffering(ctx, state);
}
