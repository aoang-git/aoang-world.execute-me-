/**
 * Act VII (`163.48s – 192.21s`) 与 Act VIII (`192.21s – 211.91s`) 调度入口
 *   - 163.48s – 177.50s：Scene 6B LiDAR 高潮与 CRT 关机合闸（零回归保护区，直通 lidarScanner.js）
 *   - 177.50s – 211.91s：V9.0 心形蜂窝矩阵 + 电影落幕式片尾 ED（honeycombOutro.js，正式退役旧版 V1–V4 粒子手与玻璃笼）
 */

import { renderLidarExecutionScene } from '../kit/lidarScanner.js';
import { renderHoneycombOutroScene } from '../kit/honeycombOutro.js';

/**
 * Act VII (`163.48s – 192.21s`)
 */
export function renderAct7PidParadox(ctx, state) {
  if (state.t < 177.50) {
    renderLidarExecutionScene(ctx, state);
    return;
  }
  renderHoneycombOutroScene(ctx, state);
}

/**
 * Act VIII (`192.21s – 211.91s`)
 */
export function renderAct8EmbodiedHorizon(ctx, state) {
  renderHoneycombOutroScene(ctx, state);
}
