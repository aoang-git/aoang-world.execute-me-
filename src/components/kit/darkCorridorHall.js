/**
 * Act V Shared Architectural Dark Corridor Engine
 * (`01:28.82 – 01:58.36`, unifying Scene 5A, 5B, 5C and seamlessly revealing Scene 6A's 42U Server Hall)
 *
 * Core Aesthetic Principles:
 * 1. Architectural Continuity: Matte-obsidian 42U server-rack monolith walls, subtle ceiling trusses,
 *    and wet-mirror dark floor dynamically catching local colored neon light from handcrafted signs.
 * 2. Strict Focus Hierarchy (<= 42% luminance for background architecture when hero is lit).
 * 3. Geometric Continuity into Scene 6A (`serverCorridorGL.js`):
 *    Shares identical corridor proportions (`HALF_W = 8.6`, `HALF_H = 9.5`, `+2.0°` wall splay, `BASE_FOV = 70°`)
 *    and exact 3-color LED palette (Electric Cyan, Neon Magenta, Warm Amber) so the rack walls powering ON
 *    at `117.72s–118.36s` hand off seamlessly into WebGL2 `serverCorridorGL.js`.
 *
 * 100% deterministic pure functions of time/camera parameters (zero `Math.random()`).
 */

import { rgba } from '../../engine/theme.js';
import { clamp, hash2D, lerp, smoothstep } from '../../engine/math.js';

const DEG = Math.PI / 180;

// Shared proportions aligned with `serverCorridorGL.js` (V7.0 monumental 24.4m tall 42U monolith walls)
export const HALL_HALF_WIDTH = 8.6;
export const HALL_HALF_HEIGHT = 12.2;
export const HALL_FLOOR_Y = -4.25; // Camera eye height 4.25m above wet obsidian floor (projects to y≈736 at level gaze)
export const HALL_CEIL_Y = 9.2;
export const HALL_SPLAY_DEG = 2.0;
export const HALL_BASE_FOV_DEG = 62.0;

/**
 * Deterministic 3D Perspective Camera matching `serverCorridorGL.js` conventions:
 * - World +X right, +Y up, -Z forward into the corridor.
 */
export function createHallCamera({
  w = 1920,
  h = 1080,
  posX = 0,
  posY = 0,
  posZ = 0,
  yawRad = 0,
  pitchRad = 0,
  rollRad = 0,
  fovDeg = HALL_BASE_FOV_DEG,
  cx = w * 0.5,
  cy = h * 0.5,
} = {}) {
  const focal = (h * 0.5) / Math.tan((fovDeg * DEG) * 0.5);
  const cyaw = Math.cos(-yawRad);
  const syaw = Math.sin(-yawRad);
  const cpitch = Math.cos(-pitchRad);
  const spitch = Math.sin(-pitchRad);
  const croll = Math.cos(-rollRad);
  const sroll = Math.sin(-rollRad);

  function toCam(wx, wy, wz) {
    const dx = wx - posX;
    const dy = wy - posY;
    const dz = wz - posZ;
    // RotY(-yaw)
    const x1 = dx * cyaw + dz * syaw;
    const z1 = -dx * syaw + dz * cyaw;
    // RotX(-pitch)
    const y2 = dy * cpitch - z1 * spitch;
    const z2 = dy * spitch + z1 * cpitch;
    // RotZ(-roll)
    const x3 = x1 * croll - y2 * sroll;
    const y3 = x1 * sroll + y2 * croll;
    return { x: x3, y: y3, z: z2 };
  }

  function projectCam(c) {
    const depth = -c.z; // forward is -Z
    if (depth <= 0.15) return null;
    const scale = focal / depth;
    return {
      x: cx + c.x * scale,
      y: cy - c.y * scale,
      depth,
      scale,
    };
  }

  function project(wx, wy, wz) {
    return projectCam(toCam(wx, wy, wz));
  }

  /**
   * Project a 3D segment with exact near-plane clipping (`depth >= nearDepth`).
   */
  function projectSegment(ax, ay, az, bx, by, bz, nearDepth = 0.6) {
    const ca = toCam(ax, ay, az);
    const cb = toCam(bx, by, bz);
    const da = -ca.z;
    const db = -cb.z;
    if (da < nearDepth && db < nearDepth) return null;

    let p1 = ca;
    let p2 = cb;
    if (da < nearDepth) {
      const f = (nearDepth - da) / (db - da);
      p1 = { x: lerp(ca.x, cb.x, f), y: lerp(ca.y, cb.y, f), z: -nearDepth };
    } else if (db < nearDepth) {
      const f = (nearDepth - db) / (da - db);
      p2 = { x: lerp(cb.x, ca.x, f), y: lerp(cb.y, ca.y, f), z: -nearDepth };
    }

    const sa = projectCam(p1);
    const sb = projectCam(p2);
    if (!sa || !sb) return null;
    return { a: sa, b: sb, avgDepth: (sa.depth + sb.depth) * 0.5 };
  }

  return {
    w,
    h,
    cx,
    cy,
    focal,
    posX,
    posY,
    posZ,
    yawRad,
    pitchRad,
    rollRad,
    toCam,
    projectCam,
    project,
    projectSegment,
  };
}

/**
 * Exact wall X-coordinate at corridor depth `wz` (negative forward), matching `serverCorridorGL.js` +2° splay.
 */
export function getCorridorWallX(side, wz) {
  const distFrac = clamp(-wz / 250.0, 0, 1);
  const splayNorm = HALL_SPLAY_DEG / 15.0;
  const nearHalf = HALL_HALF_WIDTH * (1.0 + splayNorm * 0.92);
  const farHalf = HALL_HALF_WIDTH * (1.0 - splayNorm * 0.72);
  return side * lerp(nearHalf, farHalf, distFrac);
}

/**
 * Compute ballast ignition flicker curve (0..1) for a neon sign turned on at `onTime`.
 */
export function computeSignIgnition(t, onTime, offTime = 9999, seed = 17) {
  if (t < onTime) return 0;
  if (t >= offTime) {
    const dtOff = t - offTime;
    return Math.exp(-dtOff / 0.16); // clean phosphor/gas decay
  }
  const dt = t - onTime;
  if (dt < 0.03) return 0.95;
  if (dt < 0.065) return 0.22;
  if (dt < 0.105) return 1.12;
  if (dt < 0.135) return 0.58;
  const settle = smoothstep(0.135, 0.24, dt);
  const hum = 1.0 + Math.sin(t * 240 + seed * 3.1) * 0.015;
  return lerp(0.88, 1.0, settle) * hum;
}

/**
 * Render the architectural unpowered (or powering-ON) 42U monolith corridor structure:
 * - Matte-black recessed rack bays, vertical structural stanchions, horizontal 42U guide rails,
 *   overhead dark gantry beams, and subtle wet-obsidian floor specular lines.
 * - Dynamically catches ambient spill from active neon subjects (left/right/center RGB glow).
 * - When `powerOnProgress > 0` (`117.45s–118.36s`), illuminates 42U server LED blades & rails
 *   in a deterministic far-to-near wave matching `serverCorridorGL.js`.
 */
export function drawArchitecturalDarkCorridor(ctx, cam, options = {}) {
  const {
    t = 0,
    alpha = 1.0,
    leftLight = { col: '#FF3E9D', intensity: 0 },
    rightLight = { col: '#4CEEFF', intensity: 0 },
    centerLight = { col: '#9B7CFF', intensity: 0.2 },
    localLights = [],      // Optional [{ side: -1|0|1, wz, col, intensity, radius }] for physical bay illumination
    rackVisibility = 0.72,
    powerOnProgress = 0.0, // 0 = dark architectural hall, 0..1 = 42U LEDs igniting far -> near
    travelOffsetZ = 0.0,   // scrolls rack bays forward toward camera
    drawFloorGrid = true,
  } = options;

  if (alpha <= 0.004) return;

  const { w, h } = cam;
  const baySpacing = 3.3; // Exact match to `RACK_BAY_LENGTH = 3.3` in `serverCorridorGL.js`
  const maxDepth = 155;
  const numBays = 44;

  ctx.save();

  // 1. Subtle architectural depth vignette & deep darkroom atmospheric haze (prevents crushed flat-black mud)
  const vp = cam.project(0, 0, cam.posZ - 240);
  const vpX = vp ? vp.x : w * 0.5;
  const vpY = vp ? vp.y : h * 0.5;

  const depthGrad = ctx.createRadialGradient(vpX, vpY, 24, vpX, vpY, w * 0.78);
  depthGrad.addColorStop(0.0, `rgba(18, 24, 44, ${(0.24 * alpha).toFixed(3)})`);
  depthGrad.addColorStop(0.42, `rgba(9, 12, 24, ${(0.16 * alpha).toFixed(3)})`);
  depthGrad.addColorStop(1.0, 'rgba(4, 4, 10, 0)');
  ctx.fillStyle = depthGrad;
  ctx.fillRect(0, 0, w, h);

  // Faint ambient bounce on left/right rack walls from active neon lights
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (leftLight.intensity > 0.01) {
    const gL = ctx.createRadialGradient(w * 0.16, h * 0.46, 20, w * 0.22, h * 0.48, w * 0.46);
    gL.addColorStop(0.0, rgba(leftLight.col, 0.125 * leftLight.intensity * alpha));
    gL.addColorStop(0.55, rgba(leftLight.col, 0.038 * leftLight.intensity * alpha));
    gL.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, w, h);
  }
  if (rightLight.intensity > 0.01) {
    const gR = ctx.createRadialGradient(w * 0.84, h * 0.46, 20, w * 0.78, h * 0.48, w * 0.46);
    gR.addColorStop(0.0, rgba(rightLight.col, 0.125 * rightLight.intensity * alpha));
    gR.addColorStop(0.55, rgba(rightLight.col, 0.038 * rightLight.intensity * alpha));
    gR.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = gR;
    ctx.fillRect(0, 0, w, h);
  }
  if (centerLight.intensity > 0.01) {
    const gC = ctx.createRadialGradient(vpX, vpY, 10, vpX, vpY, w * 0.38);
    gC.addColorStop(0.0, rgba(centerLight.col, 0.072 * centerLight.intensity * alpha));
    gC.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = gC;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 2. Longitudinal 42U Guide Rails (15 exact tiers matching `serverCorridorGL.js` `WALL_HALF_HEIGHT = 9.5`!)
  const railYs = [];
  for (let i = 0; i < 15; i++) {
    const norm = (i / 14) * 2 - 1;
    railYs.push(Math.sign(norm) * Math.pow(Math.abs(norm), 1.06) * HALL_HALF_HEIGHT);
  }
  const zNearRel = -1.2;
  const zFarRel = -maxDepth;
  const zNear = cam.posZ + zNearRel;
  const zFar = cam.posZ + zFarRel;

  for (const side of [-1, 1]) {
    const sideLight = side < 0 ? leftLight : rightLight;
    const baseCol = sideLight.intensity > 0.12 ? sideLight.col : '#88A0D8';
    const wallLit = clamp(0.28 + sideLight.intensity * 0.62 + centerLight.intensity * 0.28, 0, 1.15);

    for (let r = 0; r < railYs.length; r++) {
      const ry = railYs[r];
      const isEdge = r === 0 || r === railYs.length - 1 || r === 7;
      const seg = cam.projectSegment(
        getCorridorWallX(side, zNearRel), ry, zNear,
        getCorridorWallX(side, zFarRel), ry, zFar,
        0.8
      );
      if (!seg) continue;

      const railAlpha = (isEdge ? 0.18 : 0.082) * rackVisibility * wallLit * alpha;
      if (railAlpha > 0.004) {
        const grad = ctx.createLinearGradient(seg.a.x, seg.a.y, seg.b.x, seg.b.y);
        grad.addColorStop(0.0, rgba(baseCol, clamp(railAlpha * 1.18, 0, 0.40)));
        grad.addColorStop(0.45, rgba('#94ACE2', clamp(railAlpha * 0.72, 0, 0.28)));
        grad.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = isEdge ? 1.25 : 0.78;
        ctx.beginPath();
        ctx.moveTo(seg.a.x, seg.a.y);
        ctx.lineTo(seg.b.x, seg.b.y);
        ctx.stroke();
      }
    }
  }

  // 3. Vertical 42U Server Rack Stanchions + Overhead Dark Gantries + Optional Power-On LED Blades
  const scrollMod = ((travelOffsetZ % baySpacing) + baySpacing) % baySpacing;
  const ledColors = ['#3CE4FF', '#F03C9C', '#F0BC58', '#DFFEF6'];

  for (let b = 0; b < numBays; b++) {
    const relZ = -(b * baySpacing + (baySpacing - scrollMod) + 1.4);
    if (relZ < -maxDepth || relZ > -1.0) continue;
    const wz = cam.posZ + relZ;

    const depthNorm = clamp(-relZ / maxDepth, 0, 1);
    const fog = Math.pow(1 - depthNorm, 1.32);
    if (fog < 0.025) continue;

    // Subtle overhead cross-beam every 3 bays (anchors true 3D ceiling perspective)
    if (b % 3 === 0) {
      const lx = getCorridorWallX(-1, relZ);
      const rx = getCorridorWallX(1, relZ);
      const beamSeg = cam.projectSegment(lx, HALL_CEIL_Y, wz, rx, HALL_CEIL_Y, wz, 1.0);
      if (beamSeg) {
        let localBeamBoost = 0;
        let beamCol = '#859CD0';
        for (let li = 0; li < localLights.length; li++) {
          const L = localLights[li];
          const dz = Math.abs(wz - L.wz);
          const rad = L.radius || 16;
          if (dz < rad) {
            const wgt = (1 - dz / rad) * (1 - dz / rad) * L.intensity;
            if (wgt > localBeamBoost) {
              localBeamBoost = wgt;
              beamCol = L.col;
            }
          }
        }
        const bAlpha = (0.125 + localBeamBoost * 0.24) * fog * rackVisibility * (0.52 + centerLight.intensity * 0.48) * alpha;
        if (bAlpha > 0.004) {
          ctx.strokeStyle = rgba(beamCol, clamp(bAlpha, 0, 0.46));
          ctx.lineWidth = clamp(beamSeg.a.scale * 0.014, 0.65, 2.1);
          ctx.beginPath();
          ctx.moveTo(beamSeg.a.x, beamSeg.a.y);
          ctx.lineTo(beamSeg.b.x, beamSeg.b.y);
          ctx.stroke();
        }
      }
    }

    for (const side of [-1, 1]) {
      const wx = getCorridorWallX(side, relZ);
      const sideLight = side < 0 ? leftLight : rightLight;
      let edgeCol = sideLight.intensity > 0.14 ? sideLight.col : '#869ED4';
      let localBoost = 0;

      // Local physical bounce from nearby lit handcrafted neon signs!
      for (let li = 0; li < localLights.length; li++) {
        const L = localLights[li];
        if (L.side !== 0 && L.side !== side) continue;
        const dz = Math.abs(wz - L.wz);
        const rad = L.radius || 15;
        if (dz < rad) {
          const falloff = 1 - dz / rad;
          const wgt = falloff * falloff * L.intensity;
          if (wgt > localBoost) {
            localBoost = wgt;
            edgeCol = L.col;
          }
        }
      }

      const postSeg = cam.projectSegment(wx, -HALL_HALF_HEIGHT, wz, wx, HALL_HALF_HEIGHT, wz, 0.9);
      if (!postSeg) continue;

      const isMajorPost = b % 2 === 0;
      const postAlpha =
        (isMajorPost ? 0.18 : 0.085) *
        fog *
        rackVisibility *
        (0.46 + sideLight.intensity * 0.75 + centerLight.intensity * 0.26 + localBoost * 1.45) *
        alpha;

      if (postAlpha > 0.004) {
        ctx.strokeStyle = rgba(edgeCol, clamp(postAlpha, 0, 0.56));
        ctx.lineWidth = clamp(postSeg.a.scale * (isMajorPost ? 0.016 : 0.008), 0.6, 2.6);
        ctx.beginPath();
        ctx.moveTo(postSeg.a.x, postSeg.a.y);
        ctx.lineTo(postSeg.b.x, postSeg.b.y);
        ctx.stroke();
      }

      // 42U Server Rack LED Power-On Wave (`powerOnProgress: 0 -> 1`, igniting far -> near to match 6A!)
      if (powerOnProgress > 0.005) {
        // Wave travels from depthNorm=1.0 (vanishing point) to depthNorm=0.0 (camera)
        const baySeed = hash2D(b + Math.floor(travelOffsetZ / baySpacing), side < 0 ? 11 : 29);
        const threshold = 1.0 - depthNorm + (baySeed - 0.5) * 0.14;
        const bayLit = smoothstep(threshold - 0.14, threshold + 0.06, powerOnProgress * 1.18);
        if (bayLit > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const tiers = 13;
          const wallBot = lerp(HALL_FLOOR_Y + 0.35, -HALL_HALF_HEIGHT + 0.4, powerOnProgress);
          const wallTop = lerp(HALL_CEIL_Y - 0.35, HALL_HALF_HEIGHT - 0.4, powerOnProgress);
          for (let ti = 0; ti < tiers; ti++) {
            const hSeed = hash2D(b * 19 + ti, side < 0 ? 71 : 103);
            if (hSeed < 0.28) continue;
            const ty = lerp(wallBot, wallTop, (ti + 0.5) / tiers);
            const z0 = wz + 0.35;
            const z1 = wz - baySpacing * (0.45 + hSeed * 0.38);
            const ledSeg = cam.projectSegment(
              getCorridorWallX(side, z0), ty, z0,
              getCorridorWallX(side, z1), ty, z1,
              0.9
            );
            if (!ledSeg) continue;

            const cIdx = hSeed < 0.62 ? 0 : hSeed < 0.84 ? 1 : hSeed < 0.96 ? 2 : 3;
            const col = ledColors[cIdx];
            const flicker = 0.78 + 0.22 * Math.sin(t * (14 + ti * 3.1) + hSeed * 40);
            const ledAlpha = clamp(bayLit * fog * flicker * (0.58 + powerOnProgress * 0.38) * alpha, 0, 0.95);
            const lw = clamp(ledSeg.a.scale * 0.022, 0.8, 4.4);

            // Soft outer halo
            ctx.strokeStyle = rgba(col, ledAlpha * 0.32);
            ctx.lineWidth = lw * 2.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(ledSeg.a.x, ledSeg.a.y);
            ctx.lineTo(ledSeg.b.x, ledSeg.b.y);
            ctx.stroke();

            // Crisp LED bar core
            ctx.strokeStyle = rgba(col, ledAlpha);
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(ledSeg.a.x, ledSeg.a.y);
            ctx.lineTo(ledSeg.b.x, ledSeg.b.y);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
  }

  // 4. Subtle Wet-Mirror Floor Perspective Seams (anchors character & reflections into the corridor)
  if (drawFloorGrid) {
    const laneXs = [-5.4, -2.4, 2.4, 5.4];
    for (let i = 0; i < laneXs.length; i++) {
      const lx = laneXs[i];
      const seg = cam.projectSegment(lx, HALL_FLOOR_Y, cam.posZ - 1.5, lx * 0.72, HALL_FLOOR_Y, cam.posZ - 120, 0.9);
      if (!seg) continue;
      const laneAlpha = 0.065 * rackVisibility * (0.4 + centerLight.intensity * 0.6) * alpha;
      if (laneAlpha <= 0.003) continue;
      const grad = ctx.createLinearGradient(seg.a.x, seg.a.y, seg.b.x, seg.b.y);
      grad.addColorStop(0.0, rgba('#7E96C8', laneAlpha));
      grad.addColorStop(0.65, rgba('#7E96C8', laneAlpha * 0.35));
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(seg.a.x, seg.a.y);
      ctx.lineTo(seg.b.x, seg.b.y);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draw ONE continuous industrial black-iron wire-mesh cage illuminated dynamically by nearby lit neon signs.
 * Replaces isolated tilted mini-grids with a cohesive physical architectural rack cage!
 *
 * Supports:
 * - `mode: 'gallery_plane'` : Continuous vertical wire-mesh wall framing the Scene 5C neon sign gallery at `planeZ`
 * - `mode: 'side_walls'`    : Continuous wire-mesh panels along the left & right 42U walls (for Scene 5A `F/M/AM/PM`)
 *
 * Lights are `{ wx, wy, wz, col, intensity, radius }` in world meters.
 */
export function drawUnifiedWireMeshCage(ctx, cam, options = {}) {
  const {
    mode = 'gallery_plane', // 'gallery_plane' | 'side_walls'
    planeZ = -13.6,
    minX = -8.5,
    maxX = 8.5,
    minY = -4.25,
    maxY = 7.2,
    zStart = -14.0,
    zEnd = -28.0,
    spacing = 0.56,         // Industrial square wire-mesh cell size in meters
    lights = [],
    baseAlpha = 0.045,
    alpha = 1.0,
  } = options;

  if (alpha <= 0.005) return;

  ctx.save();

  if (mode === 'gallery_plane') {
    // 1. Subtle radial color bounce wash onto the dark matte backing behind the wire cage
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let li = 0; li < lights.length; li++) {
      const L = lights[li];
      if (!L || L.intensity <= 0.02) continue;
      const p = cam.project(L.wx, L.wy, planeZ);
      if (!p || p.depth < 1.0) continue;
      const radPx = clamp((L.radius || 5.0) * p.scale, 80, 560);
      const grad = ctx.createRadialGradient(p.x, p.y, radPx * 0.08, p.x, p.y, radPx);
      grad.addColorStop(0.0, rgba(L.col, clamp(0.16 * L.intensity * alpha, 0, 0.24)));
      grad.addColorStop(0.48, rgba(L.col, clamp(0.055 * L.intensity * alpha, 0, 0.10)));
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - radPx, p.y - radPx, radPx * 2, radPx * 2);
    }
    ctx.restore();

    // Helper: evaluate total illumination & dominant color at any 3D point on the mesh plane
    // V7.0: Smooth Gaussian radial falloff `exp(-d² / (2σ²))` eliminates square mesh clip boundaries!
    const spanX = Math.max(1.0, maxX - minX);
    const spanY = Math.max(1.0, maxY - minY);
    const evalLight = (wx, wy) => {
      let bestI = 0;
      let sumI = 0;
      let col = '#6A80B0';
      // Soft feather near outer cage perimeter so mesh never shows a hard rectangular border
      const ex = Math.min((wx - minX) / (spanX * 0.16), (maxX - wx) / (spanX * 0.16));
      const ey = Math.min((wy - minY) / (spanY * 0.16), (maxY - wy) / (spanY * 0.16));
      const edgeFeather = clamp(Math.min(ex, ey), 0, 1);
      if (edgeFeather <= 0.005) return { sumI: 0, col };

      for (let li = 0; li < lights.length; li++) {
        const L = lights[li];
        if (!L || L.intensity <= 0.015) continue;
        const sigma = (L.radius || 5.2) * 0.46;
        const dx = wx - L.wx;
        const dy = wy - L.wy;
        const d2 = dx * dx + dy * dy;
        const wgt = Math.exp(-d2 / (2 * sigma * sigma)) * L.intensity * edgeFeather;
        if (wgt < 0.004) continue;
        sumI += wgt;
        if (wgt > bestI) {
          bestI = wgt;
          col = L.col;
        }
      }
      return { sumI: clamp(sumI, 0, 1.35), col };
    };

    // 2. Vertical & Horizontal industrial iron wire grid (subdivided into short local-lit cells for smooth radial reveal!)
    const xs = [];
    for (let x = minX; x <= maxX + 1e-4; x += spacing) xs.push(x);
    const ys = [];
    for (let y = minY; y <= maxY + 1e-4; y += spacing) ys.push(y);

    // Project grid vertices once
    const cols = xs.length;
    const rows = ys.length;
    const pts = new Array(rows * cols);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pts[r * cols + c] = cam.project(xs[c], ys[r], planeZ);
      }
    }

    // 2a. Faint unlit dark metal wire base across the whole rack cage
    ctx.strokeStyle = `rgba(54, 66, 94, ${(baseAlpha * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const a = pts[r * cols];
      const b = pts[r * cols + cols - 1];
      if (a && b) {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
    }
    for (let c = 0; c < cols; c++) {
      const a = pts[c];
      const b = pts[(rows - 1) * cols + c];
      if (a && b) {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
    }
    ctx.stroke();

    // 2b. Illuminated metallic wire reflections + welded intersection glints ONLY near lit neon signs!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p0 = pts[r * cols + c];
        if (!p0) continue;
        const lit = evalLight(xs[c], ys[r]);
        if (lit.sumI < 0.03) continue;

        const wireAlpha = clamp(lit.sumI * 0.38 * alpha, 0, 0.56);
        ctx.strokeStyle = rgba(lit.col, wireAlpha);
        ctx.lineWidth = clamp(p0.scale * 0.018, 0.85, 1.85);
        ctx.beginPath();
        if (c + 1 < cols && pts[r * cols + c + 1]) {
          const pr = pts[r * cols + c + 1];
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(pr.x, pr.y);
        }
        if (r + 1 < rows && pts[(r + 1) * cols + c]) {
          const pd = pts[(r + 1) * cols + c];
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(pd.x, pd.y);
        }
        ctx.stroke();

        // Crisp metallic weld glint at wire cross points
        if (lit.sumI > 0.16) {
          ctx.fillStyle = rgba('#F4F9FF', clamp(lit.sumI * 0.34 * alpha, 0, 0.52));
          ctx.fillRect(p0.x - 1.0, p0.y - 1.0, 2.0, 2.0);
        }
      }
    }
    ctx.restore();
  } else if (mode === 'side_walls') {
    // Continuous wire-mesh panels mounted flush on left & right 42U corridor walls (for Scene 5A F / M / AM / PM!)
    const zs = [];
    for (let z = zStart; z >= zEnd - 1e-4; z -= spacing * 1.15) zs.push(z);
    const ys = [];
    for (let y = minY; y <= maxY + 1e-4; y += spacing * 1.15) ys.push(y);
    const cols = zs.length;
    const rows = ys.length;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const sideLights = lights.filter((L) => L && L.intensity > 0.02 && (L.side === 0 || L.side === side));
      if (sideLights.length === 0) continue;

      const pts = new Array(rows * cols);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wz = zs[c];
          const wx = getCorridorWallX(side, wz) + (side < 0 ? 0.14 : -0.14);
          pts[r * cols + c] = cam.project(wx, ys[r], wz);
        }
      }

      const spanZ = Math.max(1.0, Math.abs(zStart - zEnd));
      const spanY = Math.max(1.0, maxY - minY);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p0 = pts[r * cols + c];
          if (!p0) continue;
          const ez = Math.min(Math.abs(zs[c] - zStart) / (spanZ * 0.16), Math.abs(zs[c] - zEnd) / (spanZ * 0.16));
          const ey = Math.min((ys[r] - minY) / (spanY * 0.16), (maxY - ys[r]) / (spanY * 0.16));
          const edgeFeather = clamp(Math.min(ez, ey), 0, 1);
          if (edgeFeather <= 0.005) continue;

          let sumI = 0;
          let bestI = 0;
          let col = '#6A80B0';
          for (let li = 0; li < sideLights.length; li++) {
            const L = sideLights[li];
            const sigma = (L.radius || 5.2) * 0.46;
            const dz = zs[c] - L.wz;
            const dy = ys[r] - L.wy;
            const d2 = dz * dz + dy * dy;
            const wgt = Math.exp(-d2 / (2 * sigma * sigma)) * L.intensity * edgeFeather;
            if (wgt < 0.004) continue;
            sumI += wgt;
            if (wgt > bestI) {
              bestI = wgt;
              col = L.col;
            }
          }
          if (sumI < 0.018) continue;

          ctx.strokeStyle = rgba(col, clamp(sumI * 0.34 * alpha, 0, 0.48));
          ctx.lineWidth = clamp(p0.scale * 0.016, 0.75, 1.65);
          ctx.beginPath();
          if (c + 1 < cols && pts[r * cols + c + 1]) {
            const pr = pts[r * cols + c + 1];
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(pr.x, pr.y);
          }
          if (r + 1 < rows && pts[(r + 1) * cols + c]) {
            const pd = pts[(r + 1) * cols + c];
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(pd.x, pd.y);
          }
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  ctx.restore();
}
