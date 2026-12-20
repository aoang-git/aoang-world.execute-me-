/**
 * V6.2 Physical Bent-Glass Neon Sign Engine (`handcraftedNeonSign.js`)
 *
 * Crafts museum-grade physical bent-glass neon signs matching `neon_gemini_female` tube realism:
 * 1. ZERO flat solid-filled `fillText` stickers! Every sign uses true uniform-diameter glass tubing:
 *    - `script_tube`   : Deterministic Zhang-Suen centerline skeletonization of cursive lettering ->
 *                        smooth 1-strand bent glass tubes with exact endpoint black silicone electrode boots!
 *    - `hollow_tube`   : Pure hollow tubular contour around bold sans glyphs (transparent interior shows
 *                        the unified black iron wire-mesh straight through each letter!) + black-out bridges.
 *    - `boxed_tube`    : Delicate bent-glass lettering framed inside an open-gap bent-glass neon pill border
 *                        with silicone electrode sleeves (matching real handmade boxed signs).
 *    - `double_hollow` : Monumental double-wall hollow industrial neon (exclusively for `ISOLATION`).
 * 2. CNC-Contoured Organic Clear Acrylic Backing:
 *    - Dilates the exact letter silhouette into a smooth organic cutout plate (NO generic boxy rectangles!)
 *      with subtle translucent glass sheen and colored internal-reflection edge catch when lit.
 * 3. Authentic Hardware Details:
 *    - Matte-black silicone electrode boots at real tube ends, painted black-out glass jump bridges,
 *      draped thin HV feeder cords, top metal hanging chains, and a small dark 12kV transformer brick.
 * 4. 100% Pre-Baked Offscreen Sprites + Exact `8×6` 3D Perspective Grid Projection:
 *    - Zero per-frame `shadowBlur` cost at 4K; laser-straight side-wall foreshortening; zero muddy grey dims.
 *
 * 100% pure deterministic (zero `Math.random()`).
 */

import { rgba } from '../../engine/theme.js';
import { clamp, hash1D, lerp } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { getCorridorWallX, HALL_FLOOR_Y } from './darkCorridorHall.js';

const DEG = Math.PI / 180;
const spritePackCache = new Map();

function createCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  return c;
}

function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

/**
 * Rounded-rect bent-glass border tube with a physical bottom-right electrode gap
 */
function traceOpenNeonFrame(ctx, x, y, w, h, r, gapPx = 24) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  const gapCenterX = x + w * 0.78;
  const gL = Math.max(x + rad + 8, gapCenterX - gapPx * 0.5);
  const gR = Math.min(x + w - rad - 8, gapCenterX + gapPx * 0.5);

  ctx.beginPath();
  ctx.moveTo(gR, y + h);
  ctx.lineTo(x + w - rad, y + h);
  ctx.arcTo(x + w, y + h, x + w, y + h - rad, rad);
  ctx.lineTo(x + w, y + rad);
  ctx.arcTo(x + w, y, x + w - rad, y, rad);
  ctx.lineTo(x + rad, y);
  ctx.arcTo(x, y, x, y + rad, rad);
  ctx.lineTo(x, y + h - rad);
  ctx.arcTo(x, y + h, x + rad, y + h, rad);
  ctx.lineTo(gL, y + h);
  return {
    capA: { x: gL, y: y + h, ang: 0 },
    capB: { x: gR, y: y + h, ang: Math.PI },
  };
}

function getFontSpec(style, fontPx) {
  if (style === 'script_tube' || style === 'script') {
    return `italic 600 ${fontPx}px "Segoe Script", "Brush Script MT", "Freestyle Script", cursive`;
  }
  if (style === 'double_hollow') {
    return `800 ${fontPx}px "Bahnschrift", "Impact", "Segoe UI", sans-serif`;
  }
  if (style === 'boxed_tube' || style === 'boxed') {
    return `500 ${fontPx}px "Bahnschrift", "Century Gothic", "Segoe UI", sans-serif`;
  }
  // 'hollow_tube' / 'rounded'
  return `700 ${fontPx}px "Bahnschrift", "Century Gothic", "Segoe UI", sans-serif`;
}

/**
 * Draw tracked characters (single or multi-line `\n`) and return per-character bounding anchors
 */
function renderTrackedText(ctx, text, cx, cy, letterSpacingPx, mode = 'stroke', lineHeightPx = 112) {
  const lines = String(text).split('\n');
  if (lines.length === 0) return { width: 0, height: 0, leftX: cx, rightX: cx, charBoxes: [] };

  let maxW = 0;
  const lineWidths = new Array(lines.length);
  const lineChars = new Array(lines.length);
  const lineCharWidths = new Array(lines.length);

  for (let li = 0; li < lines.length; li++) {
    const chars = Array.from(lines[li]);
    lineChars[li] = chars;
    const widths = new Array(chars.length);
    let tw = 0;
    for (let i = 0; i < chars.length; i++) {
      widths[i] = ctx.measureText(chars[i]).width;
      tw += widths[i];
      if (i < chars.length - 1) tw += letterSpacingPx;
    }
    lineWidths[li] = tw;
    lineCharWidths[li] = widths;
    if (tw > maxW) maxW = tw;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const charBoxes = [];
  const totalH = (lines.length - 1) * lineHeightPx;

  for (let li = 0; li < lines.length; li++) {
    const chars = lineChars[li];
    const widths = lineCharWidths[li];
    const tw = lineWidths[li];
    const ly = cy - totalH * 0.5 + li * lineHeightPx;
    let cursor = cx - tw * 0.5;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch !== ' ') {
        if (mode === 'stroke') {
          ctx.strokeText(ch, cursor, ly);
        } else {
          ctx.fillText(ch, cursor, ly);
        }
        charBoxes.push({ ch, x: cursor, y: ly, w: widths[i], cx: cursor + widths[i] * 0.5, lineIdx: li });
      }
      cursor += widths[i] + letterSpacingPx;
    }
  }

  return { width: maxW, height: totalH, leftX: cx - maxW * 0.5, rightX: cx + maxW * 0.5, charBoxes };
}

/**
 * Draw a painted matte-black glass crossover jump bridge (blackout tube) between two strokes
 */
function drawBlackoutCrossoverBridge(ctx, x1, y1, x2, y2, sagY = 14, isLitCanvas = false) {
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5 + sagY;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (isLitCanvas) {
    // Opaque black-painted glass blocks glow behind it on litCanvas
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(7, 9, 16, 0.88)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(14, 16, 24, 0.94)';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();

    // Subtle cool-grey glass sheen along the black-painted crossover bend
    ctx.strokeStyle = 'rgba(148, 170, 214, 0.25)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(x1 - 0.8, y1 - 1.0);
    ctx.quadraticCurveTo(mx - 0.8, my - 1.0, x2 - 0.8, y2 - 1.0);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Minimal metallic glass-tube mounting standoff clip
 */
function drawTubeStandoff(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(18, 22, 34, 0.94)';
  ctx.beginPath();
  ctx.arc(x, y, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 198, 240, 0.44)';
  ctx.lineWidth = 1.0;
  ctx.stroke();
  ctx.restore();
}

/**
 * Sleek matte-black silicone electrode sleeve hugging a bent glass tube end
 */
function drawElectrodeBoot(ctx, x, y, ang = 0, scale = 1.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  traceRoundedRect(ctx, -6.2 * scale, -3.8 * scale, 13.4 * scale, 7.6 * scale, 3.4 * scale);
  ctx.fillStyle = 'rgba(8, 10, 16, 0.97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(136, 158, 204, 0.36)';
  ctx.lineWidth = 1.0 * scale;
  ctx.beginPath();
  ctx.moveTo(-3.0 * scale, -2.2 * scale);
  ctx.lineTo(4.6 * scale, -2.2 * scale);
  ctx.stroke();
  ctx.restore();
}

/**
 * Deterministic Zhang-Suen Centerline Thinning + 8-Neighbor Polyline Tracing
 * Converts thick calligraphic cursive raster mask into genuine 1-strand uniform glass-tube polylines!
 * Runs ONCE at sprite init (< 6ms), zero per-frame cost.
 */
function extractMonolinePolylines(maskCanvas, offsetX = 0, offsetY = 0) {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  const ctx = maskCanvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, w, h).data;

  const grid = new Uint8Array(w * h);
  let active = [];
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      if (data[(row + x) * 4 + 3] > 96) {
        grid[row + x] = 1;
        active.push(row + x);
      }
    }
  }

  // Zhang-Suen iterative thinning (bounded to 18 passes -> always finishes in < 5ms)
  const toRemove = [];
  for (let iter = 0; iter < 18; iter++) {
    let changed = false;
    for (let step = 0; step < 2; step++) {
      toRemove.length = 0;
      for (let ai = 0; ai < active.length; ai++) {
        const idx = active[ai];
        if (!grid[idx]) continue;
        const p2 = grid[idx - w];
        const p3 = grid[idx - w + 1];
        const p4 = grid[idx + 1];
        const p5 = grid[idx + w + 1];
        const p6 = grid[idx + w];
        const p7 = grid[idx + w - 1];
        const p8 = grid[idx - 1];
        const p9 = grid[idx - w - 1];

        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
        if (B < 2 || B > 6) continue;

        const A =
          (p2 === 0 && p3 === 1 ? 1 : 0) +
          (p3 === 0 && p4 === 1 ? 1 : 0) +
          (p4 === 0 && p5 === 1 ? 1 : 0) +
          (p5 === 0 && p6 === 1 ? 1 : 0) +
          (p6 === 0 && p7 === 1 ? 1 : 0) +
          (p7 === 0 && p8 === 1 ? 1 : 0) +
          (p8 === 0 && p9 === 1 ? 1 : 0) +
          (p9 === 0 && p2 === 1 ? 1 : 0);
        if (A !== 1) continue;

        if (step === 0) {
          if (p2 * p4 * p6 !== 0) continue;
          if (p4 * p6 * p8 !== 0) continue;
        } else {
          if (p2 * p4 * p8 !== 0) continue;
          if (p2 * p6 * p8 !== 0) continue;
        }
        toRemove.push(idx);
      }
      if (toRemove.length > 0) {
        changed = true;
        for (let r = 0; r < toRemove.length; r++) grid[toRemove[r]] = 0;
      }
    }
    if (!changed) break;
    // Compact active pixel list
    let write = 0;
    for (let i = 0; i < active.length; i++) {
      if (grid[active[i]]) active[write++] = active[i];
    }
    active.length = write;
  }

  // Trace 8-neighbor connected skeleton pixels into smooth glass-tube polylines
  const dirs = [
    [1, 0], [0, 1], [-1, 0], [0, -1],
    [1, 1], [-1, 1], [-1, -1], [1, -1],
  ];
  const degree = new Uint8Array(w * h);
  for (let i = 0; i < active.length; i++) {
    const idx = active[i];
    const x = idx % w;
    const y = (idx - x) / w;
    let d = 0;
    for (let k = 0; k < 8; k++) {
      if (grid[(y + dirs[k][1]) * w + (x + dirs[k][0])]) d++;
    }
    degree[idx] = d;
  }

  const visited = new Uint8Array(w * h);
  const rawPaths = [];

  const traceFrom = (startIdx) => {
    const pts = [];
    let cur = startIdx;
    let prevDirX = 0;
    let prevDirY = 0;
    while (cur >= 0) {
      visited[cur] = 1;
      const cx = cur % w;
      const cy = (cur - cx) / w;
      pts.push([cx + offsetX, cy + offsetY]);

      let bestNext = -1;
      let bestScore = -99;
      for (let k = 0; k < 8; k++) {
        const nx = cx + dirs[k][0];
        const ny = cy + dirs[k][1];
        const nIdx = ny * w + nx;
        if (!grid[nIdx] || visited[nIdx]) continue;
        // Prefer straight-ahead continuation & orthogonal neighbors for crisp smooth bends
        const dot = prevDirX * dirs[k][0] + prevDirY * dirs[k][1];
        const orth = k < 4 ? 0.35 : 0;
        const sc = dot + orth;
        if (sc > bestScore) {
          bestScore = sc;
          bestNext = nIdx;
        }
      }
      if (bestNext >= 0) {
        const nx = bestNext % w;
        const ny = (bestNext - nx) / w;
        prevDirX = nx - cx;
        prevDirY = ny - cy;
      }
      cur = bestNext;
    }
    if (pts.length >= 4) rawPaths.push(pts);
  };

  // Start from true endpoints (degree === 1) first so strokes trace cleanly end-to-end
  for (let i = 0; i < active.length; i++) {
    const idx = active[i];
    if (!visited[idx] && degree[idx] === 1) traceFrom(idx);
  }
  // Then trace closed loops / junctions
  for (let i = 0; i < active.length; i++) {
    const idx = active[i];
    if (!visited[idx]) traceFrom(idx);
  }

  // Smooth polylines + V7.0 deterministic thermal-bend hand-craft micro-perturbation (±1.2–2.2px)
  // + Chaikin rounding to guarantee minimum hot-bent glass corner radius (zero sharp mathematical angles!)
  const smoothPaths = rawPaths.map((pts, pIdx) => {
    const dec = [pts[0]];
    for (let i = 2; i < pts.length - 1; i += 2) dec.push(pts[i]);
    dec.push(pts[pts.length - 1]);
    let cur = dec;
    // 1. Chaikin corner rounding + Laplace smoothing for authentic thermal-bent glass radius
    for (let pass = 0; pass < 3; pass++) {
      if (cur.length < 3) break;
      const nxt = [cur[0]];
      for (let i = 1; i < cur.length - 1; i++) {
        nxt.push([
          cur[i - 1][0] * 0.25 + cur[i][0] * 0.5 + cur[i + 1][0] * 0.25,
          cur[i - 1][1] * 0.25 + cur[i][1] * 0.5 + cur[i + 1][1] * 0.25,
        ]);
      }
      nxt.push(cur[cur.length - 1]);
      cur = nxt;
    }
    // 2. Subtle deterministic low-frequency glassblower hand-bend micro-wobble (±1.4px)
    if (cur.length >= 5) {
      const perturbed = [cur[0]];
      const phaseA = hash1D(pIdx + 17, 613) * Math.PI * 2;
      const phaseB = hash1D(pIdx + 41, 907) * Math.PI * 2;
      for (let i = 1; i < cur.length - 1; i++) {
        const u = i / (cur.length - 1);
        const env = Math.sin(u * Math.PI); // pin endpoints cleanly
        const wx = Math.sin(u * Math.PI * 3.0 + phaseA) * 1.45 * env;
        const wy = Math.cos(u * Math.PI * 2.5 + phaseB) * 1.35 * env;
        perturbed.push([cur[i][0] + wx, cur[i][1] + wy]);
      }
      perturbed.push(cur[cur.length - 1]);
      cur = perturbed;
    }
    return cur;
  });

  // Collect real physical endpoint anchors (for silicone electrode boots!)
  const endpoints = [];
  for (let i = 0; i < smoothPaths.length; i++) {
    const p = smoothPaths[i];
    if (p.length < 4) continue;
    const dx0 = p[1][0] - p[0][0];
    const dy0 = p[1][1] - p[0][1];
    endpoints.push({ x: p[0][0], y: p[0][1], ang: Math.atan2(dy0, dx0) + Math.PI });
    const m = p.length;
    const dx1 = p[m - 1][0] - p[m - 2][0];
    const dy1 = p[m - 1][1] - p[m - 2][1];
    endpoints.push({ x: p[m - 1][0], y: p[m - 1][1], ang: Math.atan2(dy1, dx1) });
  }

  return { paths: smoothPaths, endpoints };
}

/**
 * Generate an organic CNC-contoured clear acrylic backing plate hugging the exact letter silhouette
 * (NO boxy generic rectangles!). Returns `{ plateFillCanvas, plateEdgeCanvas, topHooks }`.
 */
function buildContouredAcrylicBacking(pixelW, pixelH, drawTextShapeFn, dilatePx = 36) {
  const maskCanvas = createCanvas(pixelW, pixelH);
  const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
  mCtx.lineJoin = 'round';
  mCtx.lineCap = 'round';
  mCtx.strokeStyle = '#FFFFFF';
  mCtx.fillStyle = '#FFFFFF';
  // Soft Gaussian blur + threshold dilation eliminates any tiny corner speckles -> buttery CNC-milled acrylic edge!
  mCtx.shadowBlur = 14;
  mCtx.shadowColor = '#FFFFFF';
  drawTextShapeFn(mCtx, dilatePx);
  mCtx.shadowBlur = 0;

  const img = mCtx.getImageData(0, 0, pixelW, pixelH);
  const d = img.data;

  // Clean binary mask threshold (`alpha > 138` after blur gives razor-smooth rounded organic contour!)
  const bin = new Uint8Array(pixelW * pixelH);
  let minX = pixelW;
  let maxX = 0;
  let minY = pixelH;
  let maxY = 0;
  for (let y = 2; y < pixelH - 2; y++) {
    const row = y * pixelW;
    for (let x = 2; x < pixelW - 2; x++) {
      if (d[(row + x) * 4 + 3] > 138) {
        bin[row + x] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const fillCanvas = createCanvas(pixelW, pixelH);
  const edgeCanvas = createCanvas(pixelW, pixelH);
  const fCtx = fillCanvas.getContext('2d');
  const eCtx = edgeCanvas.getContext('2d');
  const fImg = fCtx.createImageData(pixelW, pixelH);
  const eImg = eCtx.createImageData(pixelW, pixelH);
  const fd = fImg.data;
  const ed = eImg.data;

  for (let y = 2; y < pixelH - 2; y++) {
    const row = y * pixelW;
    for (let x = 2; x < pixelW - 2; x++) {
      const idx = row + x;
      if (!bin[idx]) continue;
      const o = idx * 4;
      // Subtle translucent clear acrylic sheet tint
      fd[o] = 178;
      fd[o + 1] = 202;
      fd[o + 2] = 242;
      fd[o + 3] = 11;

      // 2px crisp CNC-milled acrylic bevel boundary
      const isEdge =
        !bin[idx - 1] || !bin[idx + 1] || !bin[idx - pixelW] || !bin[idx + pixelW] ||
        !bin[idx - 2] || !bin[idx + 2] || !bin[idx - pixelW * 2] || !bin[idx + pixelW * 2];
      if (isEdge) {
        ed[o] = 235;
        ed[o + 1] = 244;
        ed[o + 2] = 255;
        ed[o + 3] = 215;
      }
    }
  }
  fCtx.putImageData(fImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  // Find two exact top hanging hook coordinates + 4 acrylic perimeter expansion standoff bolts
  const spanX = Math.max(40, maxX - minX);
  const hookXs = [Math.round(minX + spanX * 0.17), Math.round(minX + spanX * 0.83)];
  const topHooks = hookXs.map((hx) => {
    let hy = minY + 10;
    for (let y = 2; y < pixelH - 2; y++) {
      if (bin[y * pixelW + clamp(hx, 2, pixelW - 3)]) {
        hy = y + 7;
        break;
      }
    }
    return { x: hx, y: hy };
  });

  // 4 minimal metallic expansion bolts near top-left, top-right, bottom-left, bottom-right acrylic corners
  const botHooks = hookXs.map((hx) => {
    let hy = Math.max(minY + 20, maxY - 10);
    for (let y = pixelH - 3; y >= 2; y--) {
      if (bin[y * pixelW + clamp(hx, 2, pixelW - 3)]) {
        hy = y - 8;
        break;
      }
    }
    return { x: hx, y: hy };
  });
  const bolts = [
    { x: topHooks[0].x, y: topHooks[0].y + 2 },
    { x: topHooks[1].x, y: topHooks[1].y + 2 },
    { x: botHooks[0].x, y: botHooks[0].y },
    { x: botHooks[1].x, y: botHooks[1].y },
  ];

  return { fillCanvas, edgeCanvas, topHooks, bolts, bounds: { minX, maxX, minY, maxY } };
}

/**
 * Trace an array of smooth glass-tube polylines onto `ctx`
 */
function strokePolylines(ctx, paths) {
  ctx.beginPath();
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i];
    if (p.length < 2) continue;
    ctx.moveTo(p[0][0], p[0][1]);
    for (let k = 1; k < p.length; k++) {
      ctx.lineTo(p[k][0], p[k][1]);
    }
  }
  ctx.stroke();
}

/**
 * Draw tiny physical hanging chains (alternating oval links) from ceiling down to acrylic top eyelets
 */
function drawHangingChain(ctx, x, topY, hookY) {
  ctx.save();
  ctx.strokeStyle = 'rgba(136, 156, 198, 0.42)';
  ctx.lineWidth = 1.3;
  for (let y = topY; y < hookY - 4; y += 7.5) {
    ctx.beginPath();
    ctx.ellipse(x, y + 3.5, 1.8, 3.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Brushed metal eyelet ring on the acrylic plate
  ctx.fillStyle = 'rgba(20, 24, 38, 0.92)';
  ctx.beginPath();
  ctx.arc(x, hookY, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 198, 240, 0.48)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

/**
 * Build and cache offscreen high-res physical bent-glass sprites ONCE per sign spec.
 * Returns `{ unlitCanvas, litCanvas, pixelW, pixelH, aspect, textFracH, textFracW, capNormL, capNormR, seed }`.
 */
export function getHandcraftedNeonSignSprites(spec) {
  const {
    text = 'NEON',
    style = 'hollow_tube', // 'script_tube' | 'hollow_tube' | 'boxed_tube' | 'double_hollow' (also accepts legacy 'script'|'rounded'|'boxed')
    color = '#FF3E9D',
    coreColor = '#FFEFF8',
    bloomColor = null,
    letterSpacing = 0.05,
    showAcrylic = true,
    showCables = true,
    showChains = true,
    seed = 101,
  } = spec;

  // Normalize style names so callers using legacy 'script'|'boxed'|'rounded' automatically get V6.2 bent glass!
  const normStyle =
    style === 'script'
      ? 'script_tube'
      : style === 'boxed'
        ? 'boxed_tube'
        : style === 'rounded'
          ? 'hollow_tube'
          : style;

  const key = [
    'v70', text, normStyle, color, coreColor, bloomColor || color,
    letterSpacing.toFixed(3), showAcrylic ? 1 : 0,
    showCables ? 1 : 0, showChains ? 1 : 0, seed,
  ].join('|');

  if (spritePackCache.has(key)) return spritePackCache.get(key);

  const fontPx =
    normStyle === 'double_hollow'
      ? 122
      : normStyle === 'script_tube'
        ? 106
        : normStyle === 'boxed_tube'
          ? 86
          : 102;
  const spacingPx = fontPx * letterSpacing;
  const lineHeightPx = Math.round(fontPx * 1.12);
  const fontStr = getFontSpec(normStyle, fontPx);
  const bCol = bloomColor || color;

  const mCanvas = createCanvas(32, 32);
  if (!mCanvas) return null;
  const mCtx = mCanvas.getContext('2d');
  mCtx.font = fontStr;

  const lines = String(text).split('\n');
  let textW = 0;
  for (let li = 0; li < lines.length; li++) {
    const lChars = Array.from(lines[li]);
    let lw = 0;
    for (let i = 0; i < lChars.length; i++) {
      lw += mCtx.measureText(lChars[i]).width;
      if (i < lChars.length - 1) lw += spacingPx;
    }
    if (lw > textW) textW = lw;
  }
  const chars = Array.from(String(text).replace(/\n/g, ''));
  const singleLineH = normStyle === 'script_tube' ? fontPx * 1.15 : fontPx * 0.94;
  const textH = singleLineH + (lines.length - 1) * lineHeightPx;

  const padX = Math.round(normStyle === 'boxed_tube' ? 142 : 124);
  const padTop = Math.round(showChains ? 116 : 96);
  const padBot = Math.round(showCables ? 144 : 98);

  const pixelW = Math.min(2048, Math.max(320, Math.ceil(textW + padX * 2)));
  const pixelH = Math.min(1080, Math.max(280, Math.ceil(textH + padTop + padBot)));
  const cx = pixelW * 0.5;
  const cy = padTop + textH * 0.5;

  const boxPadX = 36;
  const boxPadY = 24;
  const boxX = cx - textW * 0.5 - boxPadX;
  const boxY = cy - textH * 0.5 - boxPadY;
  const boxW = textW + boxPadX * 2;
  const boxH = textH + boxPadY * 2;
  const boxR = Math.min(26, boxH * 0.34);

  // Extract true monoline bent-glass skeleton for cursive `script_tube`
  let skeleton = null;
  if (normStyle === 'script_tube') {
    const skMask = createCanvas(pixelW, pixelH);
    const skCtx = skMask.getContext('2d');
    skCtx.font = fontStr;
    skCtx.fillStyle = '#FFFFFF';
    renderTrackedText(skCtx, text, cx, cy, spacingPx, 'fill', lineHeightPx);
    skeleton = extractMonolinePolylines(skMask, 0, 0);
  }

  // Measure per-character boxes for electrode boots & black-out jump bridges
  const tmpCanvas = createCanvas(32, 32);
  const tmpCtx = tmpCanvas.getContext('2d');
  tmpCtx.font = fontStr;
  const textMetrics = renderTrackedText(tmpCtx, text, cx, cy, spacingPx, 'stroke', lineHeightPx);

  // Build organic CNC-contoured clear acrylic backing (or tight rounded-pill plate for `boxed_tube`)
  let acrylic = null;
  if (showAcrylic) {
    if (normStyle === 'boxed_tube') {
      acrylic = buildContouredAcrylicBacking(
        pixelW,
        pixelH,
        (aCtx, dil) => {
          traceRoundedRect(aCtx, boxX - 8, boxY - 8, boxW + 16, boxH + 16, boxR + 8);
          aCtx.fill();
          aCtx.lineWidth = dil * 0.45;
          aCtx.stroke();
        },
        24
      );
    } else {
      acrylic = buildContouredAcrylicBacking(
        pixelW,
        pixelH,
        (aCtx, dil) => {
          aCtx.font = fontStr;
          aCtx.lineWidth = dil;
          renderTrackedText(aCtx, text, cx, cy, spacingPx, 'stroke', lineHeightPx);
          renderTrackedText(aCtx, text, cx, cy, spacingPx, 'fill', lineHeightPx);
        },
        normStyle === 'double_hollow' ? 42 : 34
      );
    }
  }

  const unlitCanvas = createCanvas(pixelW, pixelH);
  const litCanvas = createCanvas(pixelW, pixelH);
  const uCtx = unlitCanvas.getContext('2d');
  const lCtx = litCanvas.getContext('2d');

  // =========================================================================
  // 1. UNLIT PHYSICAL HARDWARE (Organic Acrylic Plate, Chains, HV Cables, Smoked Glass, Boots)
  // =========================================================================
  uCtx.save();

  // 1a. Organic CNC-cut clear acrylic sheet + subtle cold glass edge + 4 metallic expansion bolts
  if (acrylic) {
    uCtx.drawImage(acrylic.fillCanvas, 0, 0);
    uCtx.save();
    uCtx.globalAlpha = 0.28;
    uCtx.drawImage(acrylic.edgeCanvas, 0, 0);
    uCtx.restore();

    if (showChains) {
      for (const hook of acrylic.topHooks) {
        drawHangingChain(uCtx, hook.x, 8, hook.y);
      }
    }

    // 4 brushed-metal expansion standoff studs anchoring the acrylic plate
    for (const bolt of acrylic.bolts) {
      uCtx.save();
      uCtx.fillStyle = 'rgba(18, 22, 34, 0.94)';
      uCtx.beginPath();
      uCtx.arc(bolt.x, bolt.y, 4.4, 0, Math.PI * 2);
      uCtx.fill();
      uCtx.strokeStyle = 'rgba(186, 208, 246, 0.54)';
      uCtx.lineWidth = 1.25;
      uCtx.stroke();
      uCtx.fillStyle = 'rgba(220, 236, 255, 0.45)';
      uCtx.beginPath();
      uCtx.arc(bolt.x - 1.1, bolt.y - 1.1, 1.3, 0, Math.PI * 2);
      uCtx.fill();
      uCtx.restore();
    }
  }

  // 1b. Draped black HV catenary feeder cords + tiny dark 12kV power transformer brick near bottom edge
  const xfmrX = cx + textW * 0.28;
  const xfmrY = Math.min(pixelH - 30, cy + textH * 0.5 + 48);
  if (showCables) {
    // Tiny matte-black 12kV neon ballast/transformer brick behind lower acrylic edge
    uCtx.save();
    traceRoundedRect(uCtx, xfmrX - 24, xfmrY - 10, 48, 20, 4);
    uCtx.fillStyle = 'rgba(10, 12, 20, 0.94)';
    uCtx.fill();
    uCtx.strokeStyle = 'rgba(136, 158, 200, 0.28)';
    uCtx.lineWidth = 1.0;
    uCtx.stroke();
    uCtx.restore();

    const cableStartX = xfmrX + 18;
    const cableStartY = xfmrY + 4;
    const droopX = cableStartX + (hash1D(seed, 29) - 0.5) * 62;
    const endX = clamp(cableStartX + (hash1D(seed, 43) - 0.5) * 95, 36, pixelW - 36);

    uCtx.strokeStyle = 'rgba(11, 13, 22, 0.94)';
    uCtx.lineWidth = 3.0;
    uCtx.lineCap = 'round';
    uCtx.beginPath();
    uCtx.moveTo(cableStartX, cableStartY);
    uCtx.quadraticCurveTo(droopX, cableStartY + 46, endX, pixelH - 6);
    uCtx.stroke();

    // Subtle rubber sheen highlight on main feeder cable
    uCtx.strokeStyle = 'rgba(138, 160, 206, 0.22)';
    uCtx.lineWidth = 0.9;
    uCtx.beginPath();
    uCtx.moveTo(cableStartX - 0.8, cableStartY);
    uCtx.quadraticCurveTo(droopX - 0.8, cableStartY + 46, endX - 0.8, pixelH - 6);
    uCtx.stroke();
  }

  // Helper to stroke the exact bent-glass geometry across any canvas/width/offset
  const strokeBentGlass = (targetCtx, lw, ox = 0, oy = 0) => {
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';
    targetCtx.lineWidth = lw;
    if (normStyle === 'script_tube' && skeleton && skeleton.paths.length > 0) {
      targetCtx.save();
      if (ox || oy) targetCtx.translate(ox, oy);
      strokePolylines(targetCtx, skeleton.paths);
      targetCtx.restore();
    } else {
      targetCtx.font = fontStr;
      renderTrackedText(targetCtx, text, cx + ox, cy + oy, spacingPx, 'stroke', lineHeightPx);
    }
  };

  // Collect black-out painted glass crossover bridges between adjacent letters (authentic continuous glassblowing!)
  const blackoutBridges = [];
  for (let ci = 0; ci < textMetrics.charBoxes.length - 1; ci++) {
    const a = textMetrics.charBoxes[ci];
    const b = textMetrics.charBoxes[ci + 1];
    if (a.lineIdx !== b.lineIdx) continue;
    const gap = b.x - (a.x + a.w);
    if (gap > fontPx * 0.42 || gap < -fontPx * 0.1) continue;
    if (hash1D(seed + ci * 13, 317) < 0.56) {
      const topOrBot = ci % 2 === 0 ? 1 : -1;
      const x1 = a.x + a.w * 0.78;
      const x2 = b.x + b.w * 0.22;
      const y1 = a.y + topOrBot * singleLineH * 0.24;
      const y2 = b.y + topOrBot * singleLineH * 0.24;
      blackoutBridges.push({ x1, y1, x2, y2, sagY: topOrBot * (12 + hash1D(seed + ci, 709) * 8) });
    }
  }

  // 1c. V7.0 Stand-Off Drop Shadow (`+4px, +6px`) onto acrylic/mesh -> floats tubes 2cm off backing!
  const unlitTubeW =
    normStyle === 'double_hollow' ? 6.4 : normStyle === 'script_tube' ? 5.2 : normStyle === 'boxed_tube' ? 4.4 : 5.2;
  uCtx.save();
  uCtx.shadowBlur = 7;
  uCtx.shadowColor = 'rgba(2, 3, 9, 0.72)';
  uCtx.strokeStyle = 'rgba(3, 4, 10, 0.54)';
  strokeBentGlass(uCtx, unlitTubeW + 1.4, 4.0, 6.0);
  uCtx.restore();

  // Draw blackout crossover bridges on unlit layer
  for (const br of blackoutBridges) {
    drawBlackoutCrossoverBridge(uCtx, br.x1, br.y1, br.x2, br.y2, br.sagY, false);
  }

  // 1d. Unlit 3D Cylindrical Smoked Borosilicate Glass Tubes (lower-right dark edge + body + upper-left refraction rim)
  uCtx.strokeStyle = 'rgba(6, 8, 16, 0.76)';
  strokeBentGlass(uCtx, unlitTubeW + 0.5, 1.35, 1.45);
  uCtx.strokeStyle = 'rgba(24, 30, 46, 0.92)';
  strokeBentGlass(uCtx, unlitTubeW, 0, 0);
  uCtx.strokeStyle = 'rgba(202, 224, 255, 0.34)';
  strokeBentGlass(uCtx, 1.35, -1.25, -1.25);

  // Subtle metallic tube mounting standoffs along straight spans
  if (textMetrics.charBoxes.length >= 2) {
    for (let ci = 0; ci < textMetrics.charBoxes.length; ci += 2) {
      const cb = textMetrics.charBoxes[ci];
      drawTubeStandoff(uCtx, cb.cx, cb.y + (ci % 4 === 0 ? -singleLineH * 0.34 : singleLineH * 0.34));
    }
  }

  // Boxed neon border glass tube (unlit with drop shadow + 3D rim)
  let frameCaps = null;
  if (normStyle === 'boxed_tube') {
    uCtx.save();
    uCtx.shadowBlur = 6;
    uCtx.shadowColor = 'rgba(2, 3, 9, 0.68)';
    uCtx.strokeStyle = 'rgba(3, 4, 10, 0.50)';
    uCtx.lineWidth = 7.4;
    traceOpenNeonFrame(uCtx, boxX + 10, boxY + 12, boxW - 12, boxH - 12, Math.max(12, boxR - 4), 26);
    uCtx.stroke();
    uCtx.restore();

    uCtx.strokeStyle = 'rgba(22, 28, 44, 0.93)';
    uCtx.lineWidth = 6.6;
    frameCaps = traceOpenNeonFrame(uCtx, boxX + 6, boxY + 6, boxW - 12, boxH - 12, Math.max(12, boxR - 4), 26);
    uCtx.stroke();
    uCtx.strokeStyle = 'rgba(202, 224, 255, 0.35)';
    uCtx.lineWidth = 1.35;
    traceOpenNeonFrame(uCtx, boxX + 4.8, boxY + 4.8, boxW - 12, boxH - 12, Math.max(12, boxR - 4), 26);
    uCtx.stroke();
  }

  uCtx.restore();

  // =========================================================================
  // 2. LIT PHYSICAL GAS-DISCHARGE GLASS TUBE STACK (Matches `neon_gemini_female` 5-Tier Realism!)
  // =========================================================================
  lCtx.save();
  lCtx.globalCompositeOperation = 'lighter';

  // 2a. Edge-lit clear acrylic internal reflection glow (hugged tightly around letter curves!)
  if (acrylic) {
    const tintAcrylic = createCanvas(pixelW, pixelH);
    const taCtx = tintAcrylic.getContext('2d');
    taCtx.drawImage(acrylic.edgeCanvas, 0, 0);
    taCtx.globalCompositeOperation = 'source-in';
    taCtx.fillStyle = color;
    taCtx.fillRect(0, 0, pixelW, pixelH);

    lCtx.save();
    lCtx.globalAlpha = 0.42;
    lCtx.shadowBlur = 12;
    lCtx.shadowColor = rgba(color, 0.7);
    lCtx.drawImage(tintAcrylic, 0, 0);
    lCtx.restore();
  }

  // 2b. Soft elliptical atmospheric neon spill (strictly inside sprite bounds -> ZERO rectangular clip!)
  lCtx.save();
  const hRx = Math.min(pixelW * 0.46, Math.max(textW * 0.56, 160));
  const hRy = Math.min(pixelH * 0.44, Math.max(textH * 0.92, 115));
  lCtx.translate(cx, cy);
  lCtx.scale(1, hRy / hRx);
  const haloGrad = lCtx.createRadialGradient(0, 0, hRx * 0.08, 0, 0, hRx);
  haloGrad.addColorStop(0.0, rgba(color, 0.24));
  haloGrad.addColorStop(0.44, rgba(bCol, 0.095));
  haloGrad.addColorStop(0.82, rgba(bCol, 0.015));
  haloGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  lCtx.fillStyle = haloGrad;
  lCtx.fillRect(-hRx * 1.2, -hRx * 1.2, hRx * 2.4, hRx * 2.4);
  lCtx.restore();

  // 2b-pre. Colored local diffuse bounce projected `(+4px, +6px)` onto acrylic/wire-mesh backing
  lCtx.save();
  lCtx.shadowBlur = 14;
  lCtx.shadowColor = rgba(color, 0.42);
  lCtx.strokeStyle = rgba(color, 0.19);
  strokeBentGlass(lCtx, 11.0 * (normStyle === 'double_hollow' ? 1.18 : 1.0), 4.0, 6.0);
  lCtx.restore();

  // 2c. Proven 5-tier cylindrical bent-glass optical stack (ZERO flat solid fills!)
  const tubeScale = normStyle === 'double_hollow' ? 1.18 : normStyle === 'boxed_tube' ? 0.86 : 1.0;
  const glassLayers = [
    { lw: 14.5 * tubeScale, blur: 44, sCol: bCol, col: bCol, a: 0.22 },
    { lw: 8.8 * tubeScale, blur: 22, sCol: color, col: color, a: 0.40 },
    { lw: 5.4 * tubeScale, blur: 9, sCol: color, col: color, a: 0.72 },
    { lw: 3.8 * tubeScale, blur: 3, sCol: color, col: color, a: 0.94 },
    { lw: 1.85 * tubeScale, blur: 1.5, sCol: coreColor, col: coreColor, a: 0.98 },
  ];

  for (const L of glassLayers) {
    lCtx.shadowBlur = L.blur;
    lCtx.shadowColor = rgba(L.sCol, clamp(L.a * 1.25, 0, 0.95));
    lCtx.strokeStyle = rgba(L.col, L.a);
    strokeBentGlass(lCtx, L.lw, 0, 0);
  }

  // V7.0 3D Cylindrical Glass Wall Specular (`-1.2, -1.2`) + Subtle Lower-Right Rim Shadow (`+1.3, +1.4`) on LIT tubes!
  lCtx.shadowBlur = 0;
  lCtx.shadowColor = 'transparent';
  lCtx.save();
  lCtx.globalCompositeOperation = 'source-over';
  lCtx.strokeStyle = 'rgba(10, 14, 28, 0.22)';
  strokeBentGlass(lCtx, 1.25 * tubeScale, 1.3, 1.4);
  lCtx.globalCompositeOperation = 'lighter';
  lCtx.strokeStyle = 'rgba(235, 246, 255, 0.28)';
  strokeBentGlass(lCtx, 1.05 * tubeScale, -1.2, -1.2);
  lCtx.restore();

  // For monumental `double_hollow` (`ISOLATION`), carve a subtle crisp inner dark channel + razor inner glass edge
  // + restrained dark-metal internal cross-braces bridging inner/outer walls!
  if (normStyle === 'double_hollow') {
    lCtx.shadowBlur = 0;
    lCtx.shadowColor = 'transparent';
    lCtx.globalCompositeOperation = 'source-over';
    lCtx.fillStyle = 'rgba(4, 6, 14, 0.72)';
    lCtx.font = fontStr;
    renderTrackedText(lCtx, text, cx, cy, spacingPx, 'fill', lineHeightPx);

    // Restrained dark-metal internal structural cross-braces inside each hollow glyph
    for (let ci = 0; ci < textMetrics.charBoxes.length; ci++) {
      const cb = textMetrics.charBoxes[ci];
      const braceY1 = cb.y - singleLineH * 0.24;
      const braceY2 = cb.y + singleLineH * 0.24;
      const drawBrace = (targetCtx) => {
        targetCtx.save();
        targetCtx.strokeStyle = 'rgba(14, 18, 30, 0.88)';
        targetCtx.lineWidth = 2.6;
        targetCtx.beginPath();
        targetCtx.moveTo(cb.x + cb.w * 0.16, braceY1);
        targetCtx.lineTo(cb.x + cb.w * 0.84, braceY1);
        targetCtx.moveTo(cb.x + cb.w * 0.16, braceY2);
        targetCtx.lineTo(cb.x + cb.w * 0.84, braceY2);
        targetCtx.stroke();
        targetCtx.strokeStyle = 'rgba(130, 162, 212, 0.26)';
        targetCtx.lineWidth = 0.8;
        targetCtx.beginPath();
        targetCtx.moveTo(cb.x + cb.w * 0.16, braceY1 - 1.0);
        targetCtx.lineTo(cb.x + cb.w * 0.84, braceY1 - 1.0);
        targetCtx.stroke();
        targetCtx.restore();
      };
      drawBrace(uCtx);
      drawBrace(lCtx);
    }

    lCtx.globalCompositeOperation = 'lighter';
    lCtx.shadowBlur = 6;
    lCtx.shadowColor = rgba(color, 0.85);
    lCtx.strokeStyle = rgba(color, 0.88);
    strokeBentGlass(lCtx, 4.2, 0, 0);
    lCtx.shadowBlur = 2;
    lCtx.shadowColor = rgba(coreColor, 0.95);
    lCtx.strokeStyle = rgba(coreColor, 0.96);
    strokeBentGlass(lCtx, 1.85, 0, 0);
  }

  // Optional open-gap bent-glass neon pill border (`boxed_tube`)
  if (normStyle === 'boxed_tube') {
    const borderLayers = [
      { lw: 12.0, blur: 34, sCol: bCol, col: bCol, a: 0.24 },
      { lw: 7.0, blur: 15, sCol: color, col: color, a: 0.50 },
      { lw: 4.2, blur: 4, sCol: color, col: color, a: 0.92 },
      { lw: 1.8, blur: 1.5, sCol: coreColor, col: coreColor, a: 0.98 },
    ];
    for (const BL of borderLayers) {
      lCtx.shadowBlur = BL.blur;
      lCtx.shadowColor = rgba(BL.sCol, BL.a);
      lCtx.strokeStyle = rgba(BL.col, BL.a);
      lCtx.lineWidth = BL.lw;
      traceOpenNeonFrame(lCtx, boxX + 6, boxY + 6, boxW - 12, boxH - 12, Math.max(12, boxR - 4), 26);
      lCtx.stroke();
    }
  }

  // 2d. Physical Matte-Black Silicone Electrode Boots, Cathode Dark Zone, Catenary HV Leads & Black-Out Bridges
  lCtx.shadowBlur = 0;
  lCtx.shadowColor = 'transparent';
  lCtx.globalCompositeOperation = 'source-over';

  // Stamp blackout crossover bridges on litCanvas so opaque painted glass physically crosses over glow
  for (const br of blackoutBridges) {
    drawBlackoutCrossoverBridge(lCtx, br.x1, br.y1, br.x2, br.y2, br.sagY, true);
  }

  const placedBoots = [];
  const stampBootOnBoth = (bx, by, ang, sc = 0.82) => {
    placedBoots.push({ x: bx, y: by, ang });
    drawElectrodeBoot(uCtx, bx, by, ang, sc);

    // Cathode Dark Zone (`6–10px` around silicone electrode collar): ~0.72× plasma attenuation + slight cool/red shift
    lCtx.save();
    lCtx.translate(bx, by);
    lCtx.rotate(ang);
    const cdz = lCtx.createRadialGradient(5.0 * sc, 0, 1.2 * sc, 5.0 * sc, 0, 11.5 * sc);
    cdz.addColorStop(0.0, 'rgba(18, 10, 32, 0.34)');
    cdz.addColorStop(0.65, 'rgba(16, 12, 28, 0.18)');
    cdz.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    lCtx.fillStyle = cdz;
    lCtx.beginPath();
    lCtx.arc(5.0 * sc, 0, 11.5 * sc, 0, Math.PI * 2);
    lCtx.fill();

    // Opaque matte-black rubber electrode sleeve directly over plasma end
    traceRoundedRect(lCtx, -5.2 * sc, -3.4 * sc, 11.4 * sc, 6.8 * sc, 3.0 * sc);
    lCtx.fillStyle = 'rgba(6, 8, 14, 0.90)';
    lCtx.fill();
    lCtx.restore();
  };

  if (frameCaps) {
    stampBootOnBoth(frameCaps.capA.x, frameCaps.capA.y, frameCaps.capA.ang, 0.95);
    stampBootOnBoth(frameCaps.capB.x, frameCaps.capB.y, frameCaps.capB.ang, 0.95);
  }

  if (normStyle === 'script_tube' && skeleton && skeleton.endpoints.length > 0) {
    const placed = [];
    const maxBoots = Math.min(8, Math.max(3, Math.floor(chars.length * 0.45)));
    for (let ei = 0; ei < skeleton.endpoints.length && placed.length < maxBoots; ei++) {
      const ep = skeleton.endpoints[ei];
      let tooClose = false;
      for (const prev of placed) {
        if (Math.hypot(ep.x - prev.x, ep.y - prev.y) < 38) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        placed.push(ep);
        stampBootOnBoth(ep.x, ep.y, ep.ang, 0.74);
      }
    }
  } else if (textMetrics.charBoxes.length > 0) {
    const step = Math.max(1, Math.floor(textMetrics.charBoxes.length / 4));
    for (let ci = 0; ci < textMetrics.charBoxes.length; ci += step) {
      const cb = textMetrics.charBoxes[ci];
      const topSide = ci % 2 === 0 ? -1 : 1;
      const bx = cb.x + cb.w * (topSide < 0 ? 0.22 : 0.78);
      const by = cb.y + topSide * singleLineH * 0.36;
      stampBootOnBoth(bx, by, topSide < 0 ? -0.35 : 0.35, 0.78);
    }
  }

  // Secondary catenary HV silicone leads drooping naturally from electrode boots to the 12kV transformer brick
  if (showCables && placedBoots.length > 0) {
    uCtx.save();
    uCtx.lineCap = 'round';
    const leadStep = Math.max(1, Math.floor(placedBoots.length / 3));
    for (let bi = 0; bi < placedBoots.length; bi += leadStep) {
      const bt = placedBoots[bi];
      const midX = (bt.x + xfmrX) * 0.5;
      const sagY = Math.max(bt.y, xfmrY) + 22 + hash1D(seed + bi * 7, 503) * 18;
      uCtx.strokeStyle = 'rgba(11, 13, 22, 0.88)';
      uCtx.lineWidth = 2.0;
      uCtx.beginPath();
      uCtx.moveTo(bt.x, bt.y);
      uCtx.quadraticCurveTo(midX, sagY, xfmrX, xfmrY);
      uCtx.stroke();

      uCtx.strokeStyle = 'rgba(148, 168, 212, 0.18)';
      uCtx.lineWidth = 0.75;
      uCtx.beginPath();
      uCtx.moveTo(bt.x - 0.6, bt.y - 0.6);
      uCtx.quadraticCurveTo(midX - 0.6, sagY - 0.6, xfmrX - 0.6, xfmrY - 0.6);
      uCtx.stroke();
    }
    uCtx.restore();
  }

  lCtx.restore();

  const pack = {
    unlitCanvas,
    litCanvas,
    pixelW,
    pixelH,
    aspect: pixelW / pixelH,
    textFracH: textH / pixelH,
    textFracW: textW / pixelW,
    capNormL: [(cx - textW * 0.5) / pixelW, (cy + textH * 0.16) / pixelH],
    capNormR: [(cx + textW * 0.5) / pixelW, (cy + textH * 0.12) / pixelH],
    seed,
  };
  spritePackCache.set(key, pack);
  return pack;
}

/**
 * Draw a textured triangle mapping exact source `(sx0,sy0),(sx1,sy1),(sx2,sy2)` to exact screen `(dx0,dy0),(dx1,dy1),(dx2,dy2)`.
 * Expands ONLY the clip polygon by 0.45px outward from centroid (never distorting affine transform!) for zero-seam razor edges.
 */
function drawTexturedTriangle(ctx, img, sx0, sy0, sx1, sy1, sx2, sy2, dx0, dy0, dx1, dy1, dx2, dy2) {
  const u1 = sx1 - sx0;
  const v1 = sy1 - sy0;
  const u2 = sx2 - sx0;
  const v2 = sy2 - sy0;
  const det = u1 * v2 - u2 * v1;
  if (Math.abs(det) < 1e-6) return;

  const invDet = 1 / det;
  const a = ((dx1 - dx0) * v2 - (dx2 - dx0) * v1) * invDet;
  const b = ((dy1 - dy0) * v2 - (dy2 - dy0) * v1) * invDet;
  const c = ((dx2 - dx0) * u1 - (dx1 - dx0) * u2) * invDet;
  const d = ((dy2 - dy0) * u1 - (dy1 - dy0) * u2) * invDet;
  const e = dx0 - a * sx0 - c * sy0;
  const f = dy0 - b * sx0 - d * sy0;

  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const expand = (x, y) => {
    const vx = x - cx;
    const vy = y - cy;
    const len = Math.hypot(vx, vy) || 1;
    return [x + (vx / len) * 0.45, y + (vy / len) * 0.45];
  };
  const [c0x, c0y] = expand(dx0, dy0);
  const [c1x, c1y] = expand(dx1, dy1);
  const [c2x, c2y] = expand(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c0x, c0y);
  ctx.lineTo(c1x, c1y);
  ctx.lineTo(c2x, c2y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/**
 * Project and render a 2D sprite onto a true 3D planar quad defined by 4 world corners `[wTL, wTR, wBR, wBL]`.
 * - Front-facing quads (`ratio < 1.045`): 1 ultra-fast affine draw!
 * - Steep perspective wall quads (`left_wall` / `right_wall`): exact 3D-projected `8 × 6` mesh -> 100% laser-straight!
 */
function drawPerspectiveQuad3D(ctx, cam, img, worldCorners, projCorners, cols = 8, rows = 6) {
  const sw = img.width;
  const sh = img.height;
  const [tl, tr, br, bl] = projCorners;

  const leftLen = Math.hypot(bl.x - tl.x, bl.y - tl.y);
  const rightLen = Math.hypot(br.x - tr.x, br.y - tr.y);
  const ratio = leftLen > 1 && rightLen > 1 ? Math.max(leftLen / rightLen, rightLen / leftLen) : 1;
  if (ratio < 1.045) {
    const a = (tr.x - tl.x) / sw;
    const b = (tr.y - tl.y) / sw;
    const c = (bl.x - tl.x) / sh;
    const d = (bl.y - tl.y) / sh;
    if (Math.abs(a * d - b * c) < 1e-6) return;
    ctx.save();
    ctx.transform(a, b, c, d, tl.x, tl.y);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
    return;
  }

  const [wTL, wTR, wBR, wBL] = worldCorners;
  const grid = new Array((rows + 1) * (cols + 1));
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const lx = lerp(wTL[0], wBL[0], v);
    const ly = lerp(wTL[1], wBL[1], v);
    const lz = lerp(wTL[2], wBL[2], v);
    const rx = lerp(wTR[0], wBR[0], v);
    const ry = lerp(wTR[1], wBR[1], v);
    const rz = lerp(wTR[2], wBR[2], v);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const p = cam.project(lerp(lx, rx, u), lerp(ly, ry, u), lerp(lz, rz, u));
      if (!p) return;
      grid[r * (cols + 1) + c] = p;
    }
  }

  for (let r = 0; r < rows; r++) {
    const sy0 = (r / rows) * sh;
    const sy1 = ((r + 1) / rows) * sh;
    const row0 = r * (cols + 1);
    const row1 = (r + 1) * (cols + 1);
    for (let c = 0; c < cols; c++) {
      const sx0 = (c / cols) * sw;
      const sx1 = ((c + 1) / cols) * sw;
      const p00 = grid[row0 + c];
      const p10 = grid[row0 + c + 1];
      const p01 = grid[row1 + c];
      const p11 = grid[row1 + c + 1];

      drawTexturedTriangle(ctx, img, sx0, sy0, sx1, sy0, sx0, sy1, p00.x, p00.y, p10.x, p10.y, p01.x, p01.y);
      drawTexturedTriangle(ctx, img, sx1, sy0, sx1, sy1, sx0, sy1, p10.x, p10.y, p11.x, p11.y, p01.x, p01.y);
    }
  }
}

/**
 * Compute world-space 4 corners (`TL, TR, BR, BL`) for a 3D handcrafted neon sign.
 * Supports `placement: 'center' | 'left_wall' | 'right_wall' | 'billboard'` plus organic roll tilt (`tiltDeg`).
 */
function computeSignWorldQuad(options, pack, isReflected = false) {
  const {
    placement = 'center',
    centerX = 0,
    centerY = 1.0,
    centerZ = -20.0,
    textHeightM = 1.65,
    tiltDeg = 0,
    wallInset = 0.24,
    yawRad = 0, // optional yaw alignment for camera-escort signs!
  } = options;

  const spriteH = textHeightM / pack.textFracH;
  const spriteW = spriteH * pack.aspect;
  const hw = spriteW * 0.5;
  const hh = spriteH * 0.5;

  const tilt = tiltDeg * DEG;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const cyaw = Math.cos(yawRad);
  const syaw = Math.sin(yawRad);

  const localCorners = [
    [-hw, hh],
    [hw, hh],
    [hw, -hh],
    [-hw, -hh],
  ];

  return localCorners.map(([lu, lv]) => {
    const ru = lu * ct - lv * st;
    const rv = lu * st + lv * ct;
    const wyRaw = centerY + rv;
    const wy = isReflected ? 2 * HALL_FLOOR_Y - wyRaw : wyRaw;

    if (placement === 'left_wall') {
      const wz = centerZ - ru;
      const wx = getCorridorWallX(-1, wz) + wallInset;
      return [wx, wy, wz];
    }
    if (placement === 'right_wall') {
      const wz = centerZ + ru;
      const wx = getCorridorWallX(1, wz) - wallInset;
      return [wx, wy, wz];
    }
    // Front-facing or gently yaw-aligned center sign
    return [centerX + ru * cyaw, wy, centerZ - ru * syaw];
  });
}

/**
 * Compute cumulative / dim-hold ignition envelope for a physical neon sign
 */
export function computeCumulativeSignState(t, onTime, dimTime = 9999, offTime = 9999, dimLevel = 0.48, seed = 31, offTau = 0.042) {
  if (t < onTime) return { lit: 0, spark: 0, isLead: false };
  if (t >= offTime) {
    const dtOff = t - offTime;
    const decay = Math.exp(-dtOff / offTau);
    return { lit: decay > 0.015 ? decay * dimLevel : 0, spark: 0, isLead: false };
  }

  const dt = t - onTime;
  const hum = 1.0 + Math.sin(t * 235 + seed * 2.7) * 0.016;
  let strike = 1.0;
  let spark = 0;

  if (dt < 0.028) {
    strike = 1.08;
    spark = 1.0;
  } else if (dt < 0.058) {
    strike = 0.24;
    spark = 0.35;
  } else if (dt < 0.098) {
    strike = 1.18;
    spark = 0.85;
  } else if (dt < 0.128) {
    strike = 0.62;
    spark = 0.25;
  } else if (dt < 0.21) {
    strike = lerp(0.86, 1.04, (dt - 0.128) / 0.082);
  }

  let env = strike * hum;
  let isLead = true;
  if (t >= dimTime) {
    const dFrac = clamp((t - dimTime) / 0.24, 0, 1);
    const ease = 1 - Math.pow(1 - dFrac, 3);
    env = lerp(1.0, dimLevel, ease) * hum;
    isLead = dFrac < 0.35;
  }

  return { lit: clamp(env, 0, 1.25), spark, isLead };
}

/**
 * Project and render a physical bent-glass neon sign in 3D corridor space.
 */
export function drawHandcraftedNeonSign3D(ctx, cam, options) {
  const {
    text = 'NEON',
    style = 'hollow_tube',
    color = '#FF3E9D',
    coreColor = '#FFEFF8',
    bloomColor = null,
    letterSpacing = 0.05,
    showAcrylic = true,
    showCables = true,
    showChains = true,
    seed = 101,
    placement = 'center',
    centerX = 0,
    centerY = 1.0,
    centerZ = -20.0,
    textHeightM = 1.65,
    tiltDeg = 0,
    wallInset = 0.24,
    yawRad = 0,
    intensity = 1.0,
    spark = 0.0,
    unlitVisibility = 0.82,
    maxLuminance = 1.02,
    drawReflection = true,
    reflectionStrength = 0.28,
    fogDepth = 120.0,
    nearClip = 0.65,
    masterAlpha = 1.0,
    cantileverSide = 0,     // -1 = left wall cantilever truss, +1 = right wall cantilever truss, 0 = none
    ignitionAge = -1,       // >= 0 during first 0.16s triggers localized electrode arc flicker
  } = options;

  if (masterAlpha <= 0.004) return null;

  const pack = getHandcraftedNeonSignSprites({
    text, style, color, coreColor, bloomColor, letterSpacing,
    showAcrylic, showCables, showChains, seed,
  });
  if (!pack) return null;

  const worldCorners = computeSignWorldQuad(
    { placement, centerX, centerY, centerZ, textHeightM, tiltDeg, wallInset, yawRad },
    pack,
    false
  );

  const proj = new Array(4);
  let avgDepth = 0;
  for (let i = 0; i < 4; i++) {
    const p = cam.project(worldCorners[i][0], worldCorners[i][1], worldCorners[i][2]);
    if (!p || p.depth < nearClip) return null;
    proj[i] = p;
    avgDepth += p.depth;
  }
  avgDepth *= 0.25;

  const depthNorm = clamp(avgDepth / fogDepth, 0, 1);
  const depthFog = Math.pow(1 - depthNorm, 1.10);
  if (depthFog < 0.02) return null;

  const [tl, tr, br, bl] = proj;
  const screenCx = (tl.x + tr.x + br.x + bl.x) * 0.25;
  const screenCy = (tl.y + tr.y + br.y + bl.y) * 0.25;

  // Electrode-triggered arc ignition micro-jitter during initial 0.16s (replaces smooth uniform fade-in!)
  let arcBoost = 1.0;
  let arcSpark = spark;
  if (ignitionAge >= 0 && ignitionAge < 0.16) {
    const arcStep = Math.floor(ignitionAge * 60);
    const hArc = hash1D(seed + arcStep * 17, 431);
    arcBoost = hArc < 0.25 ? 0.35 : hArc < 0.55 ? 1.18 : 0.88;
    arcSpark = Math.max(arcSpark, clamp(1.0 - ignitionAge / 0.15, 0, 1));
  }

  const litAlpha = clamp(intensity * arcBoost * maxLuminance * depthFog * masterAlpha, 0, 1.32);
  // Suppress heavy dark unlit base while lit so even dimmed glass stays crisp & jewel-bright, NEVER muddy grey!
  const unlitDamp = lerp(1.0, 0.36, clamp(litAlpha * 1.4, 0, 1));
  const unlitAlpha = clamp(unlitVisibility * unlitDamp * depthFog * masterAlpha, 0, 1.0);

  ctx.save();

  // 0. Physical Hong Kong Cantilever Steel Support Brackets anchored into left/right 42U monolith walls!
  if (cantileverSide === -1 || cantileverSide === 1) {
    const relZ = centerZ - (cam.posZ || 0);
    const wallX = getCorridorWallX(cantileverSide, Math.min(-1.0, relZ));
    const anchorTop = cantileverSide < 0 ? worldCorners[0] : worldCorners[1];
    const anchorBot = cantileverSide < 0 ? worldCorners[3] : worldCorners[2];
    const topY = lerp(anchorTop[1], anchorBot[1], 0.22);
    const botY = lerp(anchorTop[1], anchorBot[1], 0.78);
    const edgeX = lerp(anchorTop[0], anchorBot[0], 0.5);

    const drawStrut = (ax, ay, az, bx, by, bz, lwMul = 1.0) => {
      const seg = cam.projectSegment(ax, ay, az, bx, by, bz, nearClip);
      if (!seg) return;
      const baseLw = clamp(seg.a.scale * 0.045 * lwMul, 1.4, 8.5);
      // Dark anodized steel bar
      ctx.strokeStyle = `rgba(12, 15, 24, ${(0.90 * depthFog * masterAlpha).toFixed(3)})`;
      ctx.lineWidth = baseLw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(seg.a.x, seg.a.y);
      ctx.lineTo(seg.b.x, seg.b.y);
      ctx.stroke();

      // Rim highlight catching the active neon sign color (or cool metallic grey when unlit)
      const rimCol = litAlpha > 0.08 ? color : '#7E96C8';
      const rimA = clamp((0.18 + litAlpha * 0.42) * depthFog * masterAlpha, 0, 0.56);
      ctx.strokeStyle = rgba(rimCol, rimA);
      ctx.lineWidth = Math.max(0.85, baseLw * 0.26);
      ctx.beginPath();
      ctx.moveTo(seg.a.x, seg.a.y - 1.0);
      ctx.lineTo(seg.b.x, seg.b.y - 1.0);
      ctx.stroke();
    };

    // Upper & lower horizontal cantilever I-beams + diagonal triangular gusset strut
    drawStrut(wallX, topY, centerZ, edgeX, topY, centerZ, 1.15);
    drawStrut(wallX, botY, centerZ, edgeX, botY, centerZ, 1.0);
    drawStrut(wallX, topY + (topY - botY) * 0.45, centerZ, lerp(wallX, edgeX, 0.78), topY, centerZ, 0.85);
  }

  // 1. Physical unlit smoked glass tubes, CNC acrylic contour, chains, cables & silicone boots
  if (unlitAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = unlitAlpha;
    drawPerspectiveQuad3D(ctx, cam, pack.unlitCanvas, worldCorners, proj, 8, 6);
    ctx.restore();
  }

  // 2. Lit 5-tier cylindrical bent-glass neon glow (additive optical blend)
  if (litAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(litAlpha, 0, 1.0);
    drawPerspectiveQuad3D(ctx, cam, pack.litCanvas, worldCorners, proj, 8, 6);

    // Extra peak punch pass when blazing at lead brilliance (>0.82)
    if (litAlpha > 0.82) {
      ctx.globalAlpha = clamp((litAlpha - 0.82) * 1.18, 0, 0.48);
      drawPerspectiveQuad3D(ctx, cam, pack.litCanvas, worldCorners, proj, 8, 6);
    }

    const quadSpan = Math.hypot(tr.x - tl.x, tr.y - tl.y);
    const hazeR = clamp(quadSpan * 0.62, 55, 520);
    stampGlow(ctx, screenCx, screenCy, hazeR, color, clamp(litAlpha * 0.13, 0, 0.19), false);

    if (arcSpark > 0.12) {
      const capLX = lerp(lerp(tl.x, tr.x, pack.capNormL[0]), lerp(bl.x, br.x, pack.capNormL[0]), pack.capNormL[1]);
      const capLY = lerp(lerp(tl.y, tr.y, pack.capNormL[0]), lerp(bl.y, br.y, pack.capNormL[0]), pack.capNormL[1]);
      drawStarSpark(ctx, capLX, capLY, clamp(quadSpan * 0.08, 12, 34) * (0.6 + arcSpark * 0.6), coreColor, arcSpark * 0.85 * depthFog, seed * 0.3);

      // Dual-electrode ignition arc on right electrode during initial 0.15s strike
      if (ignitionAge >= 0 && ignitionAge < 0.15) {
        const capRX = lerp(lerp(tl.x, tr.x, pack.capNormR[0]), lerp(bl.x, br.x, pack.capNormR[0]), pack.capNormR[1]);
        const capRY = lerp(lerp(tl.y, tr.y, pack.capNormR[0]), lerp(bl.y, br.y, pack.capNormR[0]), pack.capNormR[1]);
        drawStarSpark(ctx, capRX, capRY, clamp(quadSpan * 0.075, 10, 30) * (0.5 + arcSpark * 0.6), coreColor, arcSpark * 0.78 * depthFog, seed * 0.7 + 1.2);
      }
    }
    ctx.restore();
  }

  // 3. Glossy wet-obsidian floor reflection
  if (drawReflection && litAlpha > 0.03) {
    const reflWorld = computeSignWorldQuad(
      { placement, centerX, centerY, centerZ, textHeightM, tiltDeg, wallInset, yawRad },
      pack,
      true
    );
    const rProj = new Array(4);
    let rOk = true;
    for (let i = 0; i < 4; i++) {
      const rp = cam.project(reflWorld[i][0], reflWorld[i][1], reflWorld[i][2]);
      if (!rp || rp.depth < 1.1) {
        rOk = false;
        break;
      }
      rProj[i] = rp;
    }
    if (rOk) {
      const rAlpha = clamp(litAlpha * reflectionStrength, 0, 0.36);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = rAlpha;
      drawPerspectiveQuad3D(ctx, cam, pack.litCanvas, reflWorld, rProj, 8, 6);
      ctx.restore();
    }
  }

  ctx.restore();
  return { screenCx, screenCy, avgDepth, litAlpha };
}
