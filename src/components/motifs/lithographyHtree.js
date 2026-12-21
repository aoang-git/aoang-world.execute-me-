/**
 * Act I (`00:00.00 – 29.74s`) — True-3D Obsidian Astrolabe & Volumetric 24,000-Particle Genesis Entry
 *
 * Routes the entire Act I cleanly to `renderObsidianAstrolabeAct1(ctx, state)`:
 * ZERO legacy corridor strips, ZERO legacy FOC/CAN side panels, ZERO pasted raster photos.
 */

import { renderObsidianAstrolabeAct1 } from '../kit/obsidianAstrolabe.js';

export function renderAct1SiliconGenesis(ctx, state) {
  renderObsidianAstrolabeAct1(ctx, state);
}
