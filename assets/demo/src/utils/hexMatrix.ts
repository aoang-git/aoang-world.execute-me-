import { HexCell, MaskPresetId, SavedMaskPreset, SymmetryMode } from '../types/visualizer';

export const SQRT3 = Math.sqrt(3);

/**
 * Zero-Clipping Geometric Alignment Constants:
 * On a flat-top axial grid (unit pitch S = 1), excluding rings 0, 1, and 2 (19 cells)
 * leaves Ring 3+ as 100% WHOLE, UNCLIPPED uniform hexagons!
 * Remarkably, all 12 inner side vertices of Ring 3 lie at EXACT perpendicular distance
 * `3.5 * S` along the 6 face normals of a concentric POINTY-TOP central hexagon.
 * Thus a pointy-top central hexagon with apothem `3.5 * S + gap/SQRT3 - gap` sits
 * flush against all 12 surrounding cells at exact `gap` clearance with ZERO sliced hexagons!
 */
export const HUB_POINTY_APOTHEM_UNITS = 3.5;

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

/** Flat-top axial hex to normalized 2D coordinates (unit hex radius = 1) */
export function axialToPlane(q: number, r: number): { nx: number; ny: number } {
  const nx = 1.5 * q;
  const ny = SQRT3 * (r + q * 0.5);
  return { nx, ny };
}

/** Convert plane coords back to nearest axial hex coordinate (cube rounding) */
export function planeToAxial(nx: number, ny: number): { q: number; r: number } {
  const fq = (2 / 3) * nx;
  const fr = (-1 / 3) * nx + (SQRT3 / 3) * ny;
  const fs = -fq - fr;

  let rq = Math.round(fq);
  let rr = Math.round(fr);
  const rs = Math.round(fs);

  const dq = Math.abs(rq - fq);
  const dr = Math.abs(rr - fr);
  const ds = Math.abs(rs - fs);

  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  }
  return { q: rq, r: rr };
}

/** Hex grid integer ring distance in cube space */
export function hexDistance(q1: number, r1: number, q2: number, r2: number): number {
  const dq = q1 - q2;
  const dr = r1 - r2;
  const ds = -q1 - r1 - (-q2 - r2);
  return Math.round((Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2);
}

function hash2D(q: number, r: number): number {
  const n = Math.sin(q * 127.1 + r * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates a 100% continuous, uniform flat-top hexagonal matrix with NO center cutout,
 * spanning generously beyond standard widescreen bounds so independent honeycomb scaling
 * (0.6x - 1.8x) always fills the viewport seamlessly beneath the floating cover layer.
 */
export function generateHexMatrix(): HexCell[] {
  const cells: HexCell[] = [];
  const maxQ = 28;
  const maxR = 26;

  for (let q = -maxQ; q <= maxQ; q++) {
    for (let r = -maxR; r <= maxR; r++) {
      const ring = hexDistance(q, r, 0, 0);

      const { nx, ny } = axialToPlane(q, r);
      const dist = Math.hypot(nx, ny);

      // Generous full-viewport envelope (keeps viewport filled even when zoomed out to 0.6x)
      if (Math.abs(nx) > 38.0 || Math.abs(ny) > 23.5) continue;

      const angle = Math.atan2(ny, nx);
      const rnd = hash2D(q, r);

      // Decoupled Spatial-Harmonic Frequency Mapping across continuous field:
      const normDist = Math.max(0, Math.min(1, dist / 26.0));
      const sectorNorm =
        Math.abs(((angle + Math.PI) % (Math.PI / 1.5)) / (Math.PI / 1.5) - 0.5) * 2;
      const organicJitter = (rnd - 0.5) * 14;

      const freqBin = Math.min(
        63,
        Math.max(0, Math.floor(normDist * 30 + sectorNorm * 28 + organicJitter))
      );
      const secondaryBin = Math.min(
        63,
        Math.max(0, Math.floor((1 - normDist) * 18 + sectorNorm * 34 + (0.5 - rnd) * 10))
      );

      const clusterWave =
        0.5 +
        0.25 * Math.sin(nx * 0.42 + ny * 0.3) +
        0.25 * Math.cos(nx * 0.26 - ny * 0.48);

      cells.push({
        key: hexKey(q, r),
        q,
        r,
        nx,
        ny,
        dist,
        ring,
        angle,
        freqBin,
        secondaryBin,
        clusterWeight: 0.76 + clusterWave * 0.4,
        phaseOffset: rnd * Math.PI * 2,
        energy: 0,
        peak: 0,
        afterglow: 0,
        isLit: false,
        litFade: 0,
        rippleEnergy: 0,
        triSeed: Math.floor(rnd * 6),
      });
    }
  }

  cells.sort((a, b) => a.ring - b.ring || a.angle - b.angle);
  return cells;
}

function pointInPolygon(x: number, y: number, poly: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildStarPolygon(
  points: number,
  outerR: number,
  innerR: number,
  rotOffset: number
): Array<[number, number]> {
  const verts: Array<[number, number]> = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotOffset + (i * Math.PI) / points;
    verts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return verts;
}

function buildTrianglePolygon(radius: number, rotOffset: number): Array<[number, number]> {
  const verts: Array<[number, number]> = [];
  for (let i = 0; i < 3; i++) {
    const a = rotOffset + (i * Math.PI * 2) / 3;
    verts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return verts;
}

const STAR_5_POLY = buildStarPolygon(5, 16.0, 6.9, -Math.PI / 2);
const TRI_UP = buildTrianglePolygon(15.4, -Math.PI / 2);
const TRI_DOWN = buildTrianglePolygon(15.4, Math.PI / 2);

/** Generates active hex key set for any preset geometric mask */
export function computePresetMask(presetId: MaskPresetId, cells: HexCell[]): Set<string> {
  const active = new Set<string>();

  for (const c of cells) {
    const { nx, ny, ring } = c;
    let included = false;

    switch (presetId) {
      case 'full':
        included = true;
        break;

      case 'star':
        included = pointInPolygon(nx, ny + 0.45, STAR_5_POLY);
        break;

      case 'heart': {
        const x = nx / 12.2;
        const y = (-ny + 1.2) / 11.2;
        const eq = Math.pow(x * x + y * y - 1, 3) - x * x * Math.pow(y, 3);
        included = eq <= 0.04;
        break;
      }

      case 'hexagram':
        included = pointInPolygon(nx, ny, TRI_UP) || pointInPolygon(nx, ny, TRI_DOWN);
        break;

      case 'ring':
        included = ring === 0 || ring === 1 || ring === 3 || ring === 4 || ring === 7 || ring === 8 || ring === 11;
        break;

      case 'butterfly': {
        const ax = Math.abs(nx);
        const upperWing =
          Math.hypot((ax - 9.8) / 9.2, (ny + 4.4) / 7.6) <= 1.0 && ax >= 2.2;
        const lowerWing =
          Math.hypot((ax - 8.0) / 7.2, (ny - 5.6) / 6.0) <= 1.0 && ax >= 1.8;
        included = upperWing || lowerWing;
        break;
      }

      case 'diamond':
        included = Math.abs(nx) / 21.0 + Math.abs(ny) / 14.5 <= 1.0;
        break;

      case 'wave': {
        const band = 4.6 + 3.8 * Math.cos(nx * 0.32);
        included = Math.abs(ny) <= band;
        break;
      }

      default:
        included = true;
        break;
    }

    if (included) {
      active.add(c.key);
    }
  }

  return active;
}

export function getBrushAffectedKeys(
  centerQ: number,
  centerR: number,
  brushRadius: number,
  symmetry: SymmetryMode,
  validKeySet: Set<string>
): string[] {
  const seeds: Array<{ q: number; r: number }> = [{ q: centerQ, r: centerR }];

  if (symmetry === 'mirrorX') {
    const { nx, ny } = axialToPlane(centerQ, centerR);
    seeds.push(planeToAxial(-nx, ny));
  } else if (symmetry === 'radial6') {
    let q = centerQ;
    let r = centerR;
    for (let i = 0; i < 5; i++) {
      const nextQ = -r;
      const nextR = q + r;
      q = nextQ;
      r = nextR;
      seeds.push({ q, r });
    }
  }

  const out = new Set<string>();
  const radiusOffset = brushRadius - 1;

  for (const seed of seeds) {
    for (let dq = -radiusOffset; dq <= radiusOffset; dq++) {
      for (let dr = -radiusOffset; dr <= radiusOffset; dr++) {
        if (hexDistance(0, 0, dq, dr) <= radiusOffset) {
          const k = hexKey(seed.q + dq, seed.r + dr);
          if (validKeySet.has(k)) {
            out.add(k);
          }
        }
      }
    }
  }

  return Array.from(out);
}

const STORAGE_KEY = 'hexpulse_saved_masks_v1';

export function loadSavedMasks(): SavedMaskPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedMaskPreset =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        Array.isArray(item.keys)
    );
  } catch {
    return [];
  }
}

export function persistSavedMasks(presets: SavedMaskPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export interface PresetMeta {
  id: Exclude<MaskPresetId, 'custom'>;
  label: string;
}

export const MASK_PRESET_LIST: PresetMeta[] = [
  { id: 'star', label: '五角星' },
  { id: 'heart', label: '心形' },
  { id: 'full', label: '全矩阵' },
  { id: 'hexagram', label: '六芒星' },
  { id: 'ring', label: '能量双环' },
  { id: 'butterfly', label: '蝶翼' },
  { id: 'diamond', label: '菱钻' },
  { id: 'wave', label: '声浪翼' },
];
