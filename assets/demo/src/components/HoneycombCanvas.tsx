import React, { useEffect, useRef } from 'react';
import { HexAudioEngine } from '../audio/audioEngine';
import { resolveMorphedTheme } from '../data/presets';
import {
  BrushMode,
  HexCell,
  NeonTheme,
  SymmetryMode,
  VisualizerSettings,
} from '../types/visualizer';
import {
  getBrushAffectedKeys,
  HUB_POINTY_APOTHEM_UNITS,
  planeToAxial,
  SQRT3,
} from '../utils/hexMatrix';

interface HoneycombCanvasProps {
  audioEngine: HexAudioEngine;
  cells: HexCell[];
  validKeySet: Set<string>;
  activeMask: Set<string>;
  theme: NeonTheme;
  coverTheme: NeonTheme;
  settings: VisualizerSettings;
  coverUrl: string;
  isPlaying: boolean;
  isEditingMask: boolean;
  brushMode: BrushMode;
  brushRadius: number;
  symmetry: SymmetryMode;
  onApplyMaskKeys: (keys: string[], mode: BrushMode) => void;
  onTogglePlay: () => void;
  onUpdateCoverPosition: (offsetX: number, offsetY: number) => void;
}

interface FlatParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'dot' | 'hex' | 'dash';
  angle: number;
  colorMix: number;
}

interface RippleWave {
  wavePos: number;
  maxWavePos: number;
  speed: number;
  strength: number;
  colorTier: number;
}

// Flat-top angles (0°, 60°, ...) for matrix cells
const FLAT_HEX_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i);
// Pointy-top angles (30°, 90°, ...) for the zero-clipping central hexagon
const POINTY_HEX_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i + Math.PI / 6);

function traceHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angles = FLAT_HEX_ANGLES
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = cx + Math.cos(angles[i]) * radius;
    const y = cy + Math.sin(angles[i]) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Traces a silky C1-smooth closed quadratic midpoint spline through polar-sampled points */
function traceSmoothClosedCurve(
  ctx: CanvasRenderingContext2D,
  xs: Float32Array,
  ys: Float32Array,
  count: number
) {
  if (count < 3) return;
  const startMx = (xs[count - 1] + xs[0]) * 0.5;
  const startMy = (ys[count - 1] + ys[0]) * 0.5;
  ctx.beginPath();
  ctx.moveTo(startMx, startMy);
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    const mx = (xs[i] + xs[next]) * 0.5;
    const my = (ys[i] + ys[next]) * 0.5;
    ctx.quadraticCurveTo(xs[i], ys[i], mx, my);
  }
  ctx.closePath();
}

function getHexVertices(
  cx: number,
  cy: number,
  radius: number,
  angles = FLAT_HEX_ANGLES
): Array<[number, number]> {
  const verts: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    verts.push([cx + Math.cos(angles[i]) * radius, cy + Math.sin(angles[i]) * radius]);
  }
  return verts;
}

/** Exact pointy-top hexagon containment test */
function isPointInPointyHex(dx: number, dy: number, radius: number): boolean {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const apothem = (radius * SQRT3) / 2;
  if (ax > apothem || ay > radius) return false;
  return ax + SQRT3 * ay <= SQRT3 * radius;
}

function lerpColor(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  const cl = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * cl),
    Math.round(c1[1] + (c2[1] - c1[1]) * cl),
    Math.round(c1[2] + (c2[2] - c1[2]) * cl),
  ];
}

function rgba(rgb: [number, number, number], a: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`;
}

export const HoneycombCanvas: React.FC<HoneycombCanvasProps> = ({
  audioEngine,
  cells,
  validKeySet,
  activeMask,
  theme,
  coverTheme,
  settings,
  coverUrl,
  isPlaying,
  isEditingMask,
  brushMode,
  brushRadius,
  symmetry,
  onApplyMaskKeys,
  onTogglePlay,
  onUpdateCoverPosition,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef({
    activeMask,
    theme,
    coverTheme,
    settings,
    isPlaying,
    isEditingMask,
    brushMode,
    brushRadius,
    symmetry,
  });

  stateRef.current = {
    activeMask,
    theme,
    coverTheme,
    settings,
    isPlaying,
    isEditingMask,
    brushMode,
    brushRadius,
    symmetry,
  };

  const coverImageRef = useRef<HTMLImageElement | null>(null);
  const coverLoadedRef = useRef(false);
  const coverAngleRef = useRef(0);
  const spinVelocityRef = useRef(0);
  const colorPhaseRef = useRef(0);

  const layoutRef = useRef({
    width: 1440,
    height: 900,
    cx: 720,
    cy: 450,
    unitSize: 32,
  });

  const hoveredKeysRef = useRef<Set<string>>(new Set());
  const isPointerDownRef = useRef(false);
  const lastPaintedCellRef = useRef<string | null>(null);
  const hoverCenterHubRef = useRef(false);
  const coverDragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    moved: false,
  });

  useEffect(() => {
    coverLoadedRef.current = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      coverImageRef.current = img;
      coverLoadedRef.current = true;
    };
    img.onerror = () => {
      coverImageRef.current = null;
      coverLoadedRef.current = false;
    };
    img.src = coverUrl;
  }, [coverUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let rippleCooldown = 0;
    let rippleCounter = 0;

    // Pre-allocated radial wave propagation ring buffer (zero per-frame GC allocations)
    const RING_HISTORY_LEN = 48;
    const bandHistory: Float32Array[] = Array.from(
      { length: RING_HISTORY_LEN },
      () => new Float32Array(64)
    );
    const fluxHistory: Float32Array[] = Array.from(
      { length: RING_HISTORY_LEN },
      () => new Float32Array(64)
    );
    const beatHistory = new Float32Array(RING_HISTORY_LEN);
    const overallHistory = new Float32Array(RING_HISTORY_LEN);
    let historyCursor = 0;

    // Pre-allocated circular spectrum buffers for cover border skins (zero per-frame GC)
    const RING_DOTS = 108;
    const EQ_BARS = 96;
    const WAVE_PTS = 72;
    const ringSmooth = new Float32Array(RING_DOTS);
    const ringTempA = new Float32Array(RING_DOTS);
    const ringTempB = new Float32Array(RING_DOTS);
    const ringCurveXs = new Float32Array(RING_DOTS);
    const ringCurveYs = new Float32Array(RING_DOTS);
    const eqSmooth = new Float32Array(EQ_BARS);
    const eqTemp = new Float32Array(EQ_BARS);
    const waveSmooth = new Float32Array(WAVE_PTS);
    const waveTempA = new Float32Array(WAVE_PTS);
    const waveTempB = new Float32Array(WAVE_PTS);
    const waveXs = new Float32Array(WAVE_PTS);
    const waveYs = new Float32Array(WAVE_PTS);

    // Floating soft bokeh water droplets for the 'waterWave' border skin
    const waterBokeh = Array.from({ length: 9 }, (_, i) => ({
      baseAngle: (i / 9) * Math.PI * 2 + (i % 2) * 0.38,
      orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.06 + (i % 4) * 0.025),
      distMul: 1.2 + (i % 4) * 0.14,
      sizeMul: 0.03 + (i % 3) * 0.016,
      phase: i * 1.61,
      colorIdx: i % 3,
    }));

    const particles: FlatParticle[] = [];
    const ripples: RippleWave[] = [];

    const spawnParticle = (
      w: number,
      h: number,
      cx: number,
      cy: number,
      nearCenter = false
    ): FlatParticle => {
      const hexDir = Math.floor(Math.random() * 6) * (Math.PI / 3);
      const spreadAngle = Math.random() * Math.PI * 2;
      const dist = nearCenter
        ? layoutRef.current.unitSize * (4.1 + Math.random() * 1.4)
        : Math.random() * Math.max(w, h) * 0.56;
      const speed = 10 + Math.random() * 18;
      const rKind = Math.random();
      const kind: FlatParticle['kind'] =
        rKind < 0.45 ? 'dot' : rKind < 0.78 ? 'hex' : 'dash';

      return {
        x: cx + Math.cos(spreadAngle) * dist,
        y: cy + Math.sin(spreadAngle) * dist,
        vx: Math.cos(hexDir) * speed,
        vy: Math.sin(hexDir) * speed,
        size: kind === 'hex' ? 2.2 + Math.random() * 2.0 : 1.3 + Math.random() * 1.4,
        alpha: 0.12 + Math.random() * 0.22,
        life: Math.random() * 7,
        maxLife: 6 + Math.random() * 7,
        kind,
        angle: hexDir,
        colorMix: Math.random(),
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Expanded full-viewport coverage: fills 16:9 & ultrawide canvases edge-to-edge
      const unitByW = w / 51.0;
      const unitByH = h / 30.5;
      const unitSize = Math.max(15, Math.min(35, Math.min(unitByW, unitByH)));

      layoutRef.current = {
        width: w,
        height: h,
        cx: w * 0.5,
        cy: h * 0.49,
        unitSize,
      };

      if (particles.length === 0) {
        for (let i = 0; i < 60; i++) {
          particles.push(spawnParticle(w, h, w * 0.5, h * 0.49, false));
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (now: number) => {
      animId = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const timeSec = now * 0.001;

      const {
        activeMask: mask,
        theme: baseTheme,
        coverTheme: liveCoverTheme,
        settings: cfg,
        isPlaying: playing,
        isEditingMask: editing,
        brushMode: bMode,
      } = stateRef.current;

      const { width: w, height: h, cx, cy, unitSize } = layoutRef.current;
      const { bands, fluxBands, metrics } = audioEngine.getAnalysis(
        cfg.sensitivity,
        cfg.dynamicContrast
      );

      // Push current frame's spectrum into radial wave propagation history buffer
      historyCursor = (historyCursor + 1) % RING_HISTORY_LEN;
      const curBandSlot = bandHistory[historyCursor];
      const curFluxSlot = fluxHistory[historyCursor];
      for (let b = 0; b < 64; b++) {
        curBandSlot[b] = bands[b] || 0;
        curFluxSlot[b] = fluxBands[b] || 0;
      }
      beatHistory[historyCursor] = metrics.beatPulse;
      overallHistory[historyCursor] = metrics.overall;

      // Advance automatic palette morphing smoothly (with subtle beat momentum when playing)
      if (cfg.autoColorMode !== 'off') {
        const beatMomentum = playing ? 1 + metrics.beatPulse * 0.85 : 0.45;
        colorPhaseRef.current += dt * 0.14 * cfg.colorCycleSpeed * beatMomentum;
      }
      const th = resolveMorphedTheme(
        baseTheme,
        liveCoverTheme,
        cfg.autoColorMode,
        colorPhaseRef.current
      );

      // Two Independent Layers Geometry:
      // 1) Bottom Layer — Continuous full honeycomb matrix scaled independently by `cfg.hexScale`
      const baseUnitSize = unitSize;
      const hexUnitSize = baseUnitSize * cfg.hexScale;
      const gapPx = Math.min(
        cfg.gridGap * Math.max(0.72, Math.min(1.35, cfg.hexScale)),
        hexUnitSize * 0.45
      );
      const rCell = Math.max(3.5, hexUnitSize - gapPx / SQRT3);

      // 2) Top Layer — Floating cover hub positioned at (coverCx, coverCy), scaled independently by `cfg.coverScale`
      const coverCx = cx + cfg.coverOffsetX * w;
      const coverCy = cy + cfg.coverOffsetY * h;
      const hubApothem = HUB_POINTY_APOTHEM_UNITS * baseUnitSize * cfg.coverScale;
      const hubHexR = (hubApothem * 2) / SQRT3;

      // Wave propagation normalization metrics anchored at (coverCx, coverCy)
      const invBaseUnit = 1 / Math.max(12, baseUnitSize);
      const maxReachPx = baseUnitSize * 18.0;

      // 1. Clean Pure 2D Matte Canvas Background
      ctx.fillStyle = th.bgBase;
      ctx.fillRect(0, 0, w, h);

      // Soft Cover-Harmonized Ambient Color Bleed anchored right behind the Floating Cover Layer
      if (cfg.glowIntensity > 0.02) {
        const auraR = hubHexR * (2.8 + metrics.bass * 0.85);
        const aura = ctx.createRadialGradient(coverCx, coverCy, hubHexR * 0.4, coverCx, coverCy, auraR);
        aura.addColorStop(
          0,
          rgba(th.glowRgb, (0.11 + metrics.bass * 0.1) * cfg.glowIntensity)
        );
        aura.addColorStop(
          0.48,
          rgba(th.secondaryRgb, (0.045 + metrics.mid * 0.055) * cfg.glowIntensity)
        );
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, w, h);
      }

      // 2. Crisp Flat Geometric Background Particles (near-center ones radiate from coverCx, coverCy)
      const targetParticles = Math.floor(64 * cfg.particleDensity);
      while (particles.length < targetParticles) {
        particles.push(spawnParticle(w, h, coverCx, coverCy, true));
      }
      if (particles.length > targetParticles) {
        particles.length = targetParticles;
      }

      const speedMul = 1 + metrics.overall * 1.7 + metrics.beatPulse * 1.6;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += dt;
        p.x += p.vx * speedMul * dt;
        p.y += p.vy * speedMul * dt;

        if (
          p.life >= p.maxLife ||
          p.x < -30 ||
          p.x > w + 30 ||
          p.y < -30 ||
          p.y > h + 30
        ) {
          particles[i] = spawnParticle(w, h, coverCx, coverCy, Math.random() > 0.45);
          particles[i].life = 0;
          continue;
        }

        const fade = Math.sin((p.life / p.maxLife) * Math.PI);
        const a = fade * p.alpha * (0.7 + metrics.overall * 0.6);
        const rgb =
          p.colorMix < 0.55
            ? th.glowRgb
            : p.colorMix < 0.85
            ? th.secondaryRgb
            : th.accentRgb;

        ctx.fillStyle = rgba(rgb, a);
        ctx.strokeStyle = rgba(rgb, a);

        if (p.kind === 'dot') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'hex') {
          traceHex(ctx, p.x, p.y, p.size);
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.lineWidth = 1.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(
            p.x - Math.cos(p.angle) * (5 + metrics.overall * 7),
            p.y - Math.sin(p.angle) * (5 + metrics.overall * 7)
          );
          ctx.stroke();
        }
      }

      // 3. Beat-Triggered Ripple Wave Engine radiating strictly from (coverCx, coverCy)
      rippleCooldown = Math.max(0, rippleCooldown - dt);
      const maxWaveSpan = Math.hypot(w, h) * invBaseUnit + 4;
      if (playing && metrics.beatPulse > 0.34 && rippleCooldown <= 0) {
        ripples.push({
          wavePos: 0.4,
          maxWavePos: maxWaveSpan,
          speed: 14.5 + metrics.bass * 8.5,
          strength: Math.min(1, 0.68 + metrics.beatPulse * 0.42),
          colorTier: rippleCounter++ % 3,
        });
        rippleCooldown = cfg.effectMode === 'ripple' ? 0.16 : 0.24;
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].wavePos += ripples[i].speed * dt;
        if (ripples[i].wavePos > ripples[i].maxWavePos) {
          ripples.splice(i, 1);
        }
      }

      // 4. Update Per-Cell Outward Wave Propagation anchored at (coverCx, coverCy)
      const innerBeatRadiusPx = hubHexR * 1.48;
      const standbyRadiusPx = hubHexR * 1.65;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        const isMasked = mask.has(c.key);

        if (!isMasked) {
          c.energy += (0 - c.energy) * Math.min(1, dt * 14);
          c.peak *= 0.86;
          c.afterglow *= 0.86;
          c.rippleEnergy *= 0.84;
          c.isLit = false;
          c.litFade *= 0.82;
          if (c.litFade < 0.004) c.litFade = 0;
          continue;
        }

        // Compute cell's live screen distance from the floating cover's bottom center!
        const cellX = cx + c.nx * hexUnitSize;
        const cellY = cy + c.ny * hexUnitSize;
        const distPxFromCover = Math.hypot(cellX - coverCx, cellY - coverCy);
        const waveDistUnits = distPxFromCover * invBaseUnit;
        const effectiveEdgePx = Math.max(0, distPxFromCover - hubApothem * 0.65);
        const rawNormDist = effectiveEdgePx / maxReachPx;

        // Compute discrete beat ripple impulse emanating from (coverCx, coverCy)
        let maxRip = 0;
        for (let rIdx = 0; rIdx < ripples.length; rIdx++) {
          const rw = ripples[rIdx];
          const diff = Math.abs(waveDistUnits - rw.wavePos);
          if (diff < 2.2) {
            const val = (1 - diff / 2.2) * rw.strength;
            if (val > maxRip) maxRip = val;
          }
        }
        c.rippleEnergy += (maxRip - c.rippleEnergy) * Math.min(1, dt * 22);

        // True exponential outward distance attenuation measured dynamically from cover center
        // (No artificial floor — distant cells cleanly attenuate to zero as waves travel outward!)
        const baseAttenuation = Math.exp(-rawNormDist * cfg.radialDecay * 2.15);

        let target = 0;
        let waveSurge = 0;

        if (playing) {
          // Sample delayed spectrum slice so color & energy waves flow outward from cover center
          const delayFrames = Math.min(
            RING_HISTORY_LEN - 1,
            Math.round(effectiveEdgePx * invBaseUnit * 1.15)
          );
          const delayedIdx =
            (historyCursor - delayFrames + RING_HISTORY_LEN) % RING_HISTORY_LEN;
          const delayedBands = bandHistory[delayedIdx];
          const delayedFlux = fluxHistory[delayedIdx];
          const delayedBeat = beatHistory[delayedIdx];
          const delayedOverall = overallHistory[delayedIdx];

          const primaryVal = delayedBands[c.freqBin] || 0;
          const secondaryVal = delayedBands[c.secondaryBin] || 0;
          const fluxSpike = delayedFlux[c.freqBin] || 0;

          // Subtle organic traveling wave radiating outward from cover center
          const breathWave =
            0.84 + 0.16 * Math.sin(timeSec * 2.4 - waveDistUnits * 0.42 + c.phaseOffset);

          const rawSignal =
            (primaryVal * 0.66 + secondaryVal * 0.14 + fluxSpike * 0.30) *
            c.clusterWeight *
            breathWave;

          // Strong beats & dense drops dynamically push the active illuminated radius farther outward
          const beatReachBoost = 1 + delayedBeat * 0.62 + delayedOverall * 0.28;
          const innerBeat =
            distPxFromCover < innerBeatRadiusPx
              ? metrics.beatPulse * 0.30 * (1 - distPxFromCover / innerBeatRadiusPx)
              : 0;

          target = Math.min(1, rawSignal * baseAttenuation * beatReachBoost + innerBeat);
          waveSurge = c.rippleEnergy * Math.min(1, baseAttenuation * 1.45);
        } else {
          // Calm standby halo anchored right beneath & around the cover's live position
          if (distPxFromCover <= standbyRadiusPx) {
            const idle =
              (Math.sin(timeSec * 1.6 - waveDistUnits * 0.45 + c.phaseOffset * 0.35) + 1) * 0.5;
            const haloFalloff = 1 - (distPxFromCover / standbyRadiusPx) * 0.55;
            target = (0.08 + idle * 0.11) * haloFalloff;
          } else {
            target = 0;
          }
        }

        // Asymmetric Spring-Like Envelope: instant snap up, crisp rhythmic release
        const attackRate = 28;
        const releaseRate = 8.8;
        const rate = target > c.energy ? attackRate : releaseRate;
        c.energy += (target - c.energy) * Math.min(1, dt * rate);

        // Peak hold & smooth trailing afterglow
        c.peak = Math.max(c.energy, c.peak - dt * 0.85);
        const afterglowInput = Math.max(c.energy, waveSurge * 0.88);
        if (afterglowInput > c.afterglow) {
          c.afterglow = afterglowInput;
        } else {
          c.afterglow = Math.max(0, c.afterglow - dt * 1.25);
        }

        // Dual-Threshold Schmitt Trigger Hysteresis Gate:
        // Low-luminance cells extinguish completely below offThreshold and stay dark
        // until a stronger beat/afterglow wave crosses the higher onThreshold!
        const onThreshold = cfg.ignitionThreshold + Math.min(1.4, rawNormDist) * 0.16;
        const offThreshold = onThreshold * 0.42;
        const triggerLevel = Math.max(target, waveSurge);

        if (playing) {
          if (!c.isLit) {
            if (triggerLevel >= onThreshold) {
              c.isLit = true;
              c.afterglow = Math.max(c.afterglow, Math.min(1, triggerLevel * 1.06));
            }
          } else {
            if (
              c.energy < offThreshold &&
              c.afterglow < offThreshold &&
              waveSurge < offThreshold
            ) {
              c.isLit = false;
            }
          }
        } else {
          c.isLit = distPxFromCover <= standbyRadiusPx;
        }

        const fadeTarget = c.isLit ? 1 : 0;
        const fadeRate = c.isLit ? 18.0 : 4.2;
        c.litFade += (fadeTarget - c.litFade) * Math.min(1, dt * fadeRate);
        if (!c.isLit && c.litFade < 0.004) c.litFade = 0;
      }

      // 5. Render Bottom Layer — 100% Continuous, Unclipped Pure 2D Flat Honeycomb Matrix
      const hoverKeys = hoveredKeysRef.current;
      const baseBorderAlpha = editing
        ? Math.max(0.22, cfg.borderOpacity * 2.0)
        : cfg.borderOpacity;
      const cullMargin = rCell * 2.2;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        const x = cx + c.nx * hexUnitSize;
        const y = cy + c.ny * hexUnitSize;

        // Viewport culling for smooth 60fps across expanded full-screen matrix
        if (
          x < -cullMargin ||
          x > w + cullMargin ||
          y < -cullMargin ||
          y > h + cullMargin
        ) {
          continue;
        }

        const isMasked = mask.has(c.key);
        const isHovered = editing && hoverKeys.has(c.key);

        // Unmasked cells: calm, ultra-faint architectural flat grid
        if (!isMasked) {
          if (baseBorderAlpha > 0.005 || isHovered) {
            traceHex(ctx, x, y, rCell);
            if (isHovered) {
              ctx.fillStyle =
                bMode === 'paint'
                  ? rgba(th.glowRgb, 0.18)
                  : 'rgba(244, 63, 94, 0.18)';
              ctx.fill();
            }
            ctx.strokeStyle = isHovered
              ? bMode === 'paint'
                ? th.primary
                : '#FB7185'
              : `rgba(255, 255, 255, ${baseBorderAlpha.toFixed(3)})`;
            ctx.lineWidth = isHovered ? 1.5 : 0.75;
            ctx.stroke();
          }
          continue;
        }

        // Masked Active Cells — Outward radial tonal color mapping originating from (coverCx, coverCy)
        const e = c.energy;
        const dxCover = x - coverCx;
        const dyCover = y - coverCy;
        const distFromCover = Math.hypot(dxCover, dyCover);
        const angleFromCover = Math.atan2(dyCover, dxCover);
        const normGrad = Math.min(
          1,
          Math.max(0, (distFromCover - hubApothem * 0.45) / (maxReachPx * 0.88))
        );
        const colorGradPos = Math.min(
          1,
          Math.max(0, normGrad + Math.sin(angleFromCover * 2) * 0.12)
        );
        let baseRgb = lerpColor(th.glowRgb, th.secondaryRgb, colorGradPos);
        const highlightDrive = Math.max(e, c.afterglow * 0.85);
        if (highlightDrive > 0.52) {
          baseRgb = lerpColor(
            baseRgb,
            th.accentRgb,
            Math.min(1, (highlightDrive - 0.52) / 0.48)
          );
        }

        const isFlatMode = cfg.effectMode === 'flat';
        const litFade = c.litFade;

        // Quiet faint matrix outline bed:
        // In flat mode, extinguished cells vanish cleanly into the dark matte grid (zero color wash!)
        traceHex(ctx, x, y, rCell);
        if (editing) {
          ctx.fillStyle = rgba(baseRgb, 0.06 + e * 0.06);
          ctx.fill();
        } else if (!isFlatMode) {
          ctx.fillStyle = rgba(baseRgb, (0.015 + e * 0.04) * Math.max(0.2, litFade));
          ctx.fill();
        }

        if (isHovered) {
          ctx.strokeStyle = bMode === 'erase' ? '#FB7185' : '#67E8F9';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else if (isFlatMode) {
          if (litFade > 0.01) {
            ctx.strokeStyle = rgba(
              baseRgb,
              Math.max(baseBorderAlpha, (0.1 + c.afterglow * 0.34) * litFade)
            );
            ctx.lineWidth = 0.85;
            ctx.stroke();
          } else if (baseBorderAlpha > 0.005) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${baseBorderAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        } else {
          ctx.strokeStyle = rgba(
            baseRgb,
            Math.max(baseBorderAlpha * 1.15, (0.08 + c.afterglow * 0.3) * Math.max(0.25, litFade))
          );
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        // Dispatch Pure 2D Modern Flat Effect Mode
        switch (cfg.effectMode) {
          case 'flat': {
            // Extinguished cells render NOTHING above the faint matte grid — true dynamic area expansion/contraction!
            if (litFade <= 0.008) break;

            const activeLevel = Math.min(
              1,
              Math.max(e * 0.94, c.afterglow * 0.68) + c.rippleEnergy * 0.2
            );

            // Elastic bounded breathing scale (always <= 1.0, gently contracts as cell extinguishes)
            const breathScale =
              (0.58 + Math.pow(activeLevel, 0.78) * 0.42) * (0.82 + 0.18 * litFade);
            const tileR = rCell * breathScale;

            // High-contrast 3-stage flat color luminosity (deep glow -> rich pure -> luminous peak)
            let tileRgb = baseRgb;
            if (activeLevel > 0.68) {
              tileRgb = lerpColor(
                baseRgb,
                [255, 255, 255],
                ((activeLevel - 0.68) / 0.32) * 0.26
              );
            }

            const fillAlpha = litFade * (0.08 + Math.pow(activeLevel, 1.05) * 0.86);

            ctx.save();
            if (cfg.glowIntensity > 0.05 && activeLevel * litFade > 0.34) {
              ctx.shadowColor = rgba(baseRgb, 0.72 * cfg.glowIntensity * litFade);
              ctx.shadowBlur = 16 * activeLevel * cfg.glowIntensity * litFade;
            }
            traceHex(ctx, x, y, tileR);
            ctx.fillStyle = rgba(tileRgb, fillAlpha);
            ctx.fill();
            ctx.restore();

            // Subtle inner flat bevel hairline on vivid peaks
            if (activeLevel * litFade > 0.48) {
              traceHex(ctx, x, y, tileR * 0.86);
              ctx.strokeStyle = rgba([255, 255, 255], (activeLevel * litFade - 0.48) * 0.44);
              ctx.lineWidth = 0.9;
              ctx.stroke();
            }

            // Crisp decaying beat afterglow perimeter frame
            if (c.afterglow > e + 0.06 && c.afterglow * litFade > 0.12) {
              traceHex(ctx, x, y, rCell);
              ctx.strokeStyle = rgba(
                baseRgb,
                Math.min(0.75, (c.afterglow - e * 0.55) * 0.72 * litFade)
              );
              ctx.lineWidth = 1.15;
              ctx.stroke();
            }
            break;
          }

          case 'nested': {
            const innerScale = 0.16 + e * 0.82;
            const innerR = rCell * innerScale;
            const stepRgb =
              e > 0.72 ? th.accentRgb : e > 0.36 ? th.secondaryRgb : th.glowRgb;
            const fillRgb = lerpColor(baseRgb, stepRgb, 0.5);

            ctx.save();
            if (cfg.glowIntensity > 0.05 && e > 0.32) {
              ctx.shadowColor = rgba(fillRgb, 0.72 * cfg.glowIntensity);
              ctx.shadowBlur = 13 * e * cfg.glowIntensity;
            }
            traceHex(ctx, x, y, innerR);
            ctx.fillStyle = rgba(fillRgb, 0.06 + e * 0.86);
            ctx.fill();
            ctx.restore();

            if (c.peak > 0.26) {
              traceHex(ctx, x, y, rCell * Math.min(0.98, 0.2 + c.peak * 0.78));
              ctx.strokeStyle = rgba(fillRgb, 0.22 + c.peak * 0.58);
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }
            break;
          }

          case 'trisplit': {
            const verts = getHexVertices(x, y, rCell * 0.95);
            const activeFacets = e * 6.3;
            const spinStep = Math.floor(timeSec * (1.8 + metrics.mid * 3.2) + c.triSeed) % 6;

            for (let t = 0; t < 6; t++) {
              const idx = (t + spinStep) % 6;
              const facetStrength = Math.max(0, Math.min(1, activeFacets - t));
              if (facetStrength <= 0.05) continue;

              const [vx1, vy1] = verts[idx];
              const [vx2, vy2] = verts[(idx + 1) % 6];
              const facetRgb =
                t % 3 === 0 ? th.glowRgb : t % 3 === 1 ? th.secondaryRgb : th.accentRgb;

              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(vx1, vy1);
              ctx.lineTo(vx2, vy2);
              ctx.closePath();

              ctx.fillStyle = rgba(facetRgb, 0.1 + facetStrength * 0.82);
              ctx.fill();

              ctx.strokeStyle = rgba([6, 9, 16], 0.55);
              ctx.lineWidth = 0.85;
              ctx.stroke();
            }

            if (e > 0.78) {
              traceHex(ctx, x, y, rCell * 0.96);
              ctx.strokeStyle = rgba([255, 255, 255], 0.55);
              ctx.lineWidth = 1.15;
              ctx.stroke();
            }
            break;
          }

          case 'ripple': {
            const combined = Math.min(1, c.rippleEnergy * 0.88 + e * 0.42);
            const waveRgb =
              c.rippleEnergy > 0.45
                ? lerpColor(th.glowRgb, th.accentRgb, c.rippleEnergy)
                : baseRgb;
            const quant = Math.ceil(combined * 4) / 4;

            ctx.save();
            if (cfg.glowIntensity > 0.05 && combined > 0.35) {
              ctx.shadowColor = rgba(waveRgb, 0.78 * cfg.glowIntensity);
              ctx.shadowBlur = 14 * combined * cfg.glowIntensity;
            }
            traceHex(ctx, x, y, rCell * (0.56 + combined * 0.44));
            ctx.fillStyle = rgba(waveRgb, 0.04 + quant * 0.84);
            ctx.fill();
            ctx.restore();

            if (c.rippleEnergy > 0.25) {
              traceHex(ctx, x, y, rCell);
              ctx.strokeStyle = rgba(waveRgb, 0.3 + c.rippleEnergy * 0.65);
              ctx.lineWidth = 1.45;
              ctx.stroke();
            }
            break;
          }

          case 'circuit': {
            const verts = getHexVertices(x, y, rCell);
            traceHex(ctx, x, y, rCell * 0.88);
            ctx.fillStyle = rgba(baseRgb, 0.02 + e * 0.2);
            ctx.fill();

            if (e > 0.16) {
              const litEdges = Math.max(1, Math.min(6, Math.round(e * 6.2)));
              const startEdge = Math.floor(timeSec * 3.8 + c.ring + c.triSeed) % 6;

              ctx.save();
              if (cfg.glowIntensity > 0.05) {
                ctx.shadowColor = rgba(baseRgb, 0.85 * cfg.glowIntensity);
                ctx.shadowBlur = 10 * cfg.glowIntensity;
              }
              ctx.strokeStyle = rgba(baseRgb, 0.42 + e * 0.58);
              ctx.lineWidth = 1.5 + e * 1.1;
              ctx.lineCap = 'round';

              for (let k = 0; k < litEdges; k++) {
                const idx = (startEdge + k) % 6;
                const [x1, y1] = verts[idx];
                const [x2, y2] = verts[(idx + 1) % 6];
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();

                if (e > 0.5 && k === litEdges - 1) {
                  ctx.fillStyle = rgba([255, 255, 255], 0.5 + e * 0.5);
                  ctx.beginPath();
                  ctx.arc(x2, y2, 1.9 + e * 1.1, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
              ctx.restore();
            }
            break;
          }
        }
      }

      // 6. Top Floating Layer — Independently Scaled & Repositionable Cover Hub with 4 Switchable Border Skins
      // Floats crisply above the full continuous honeycomb grid; translucent during mask editing so users can paint underneath!
      ctx.save();
      if (editing) {
        ctx.globalAlpha = 0.24;
      }

      const borderStyle = cfg.coverBorderStyle;
      const beatCoverScale = 1 + metrics.beatPulse * 0.022;
      const innerCircleR = hubApothem * 0.85 * beatCoverScale;

      // Soft matte separation shadow beneath the floating cover hub (defines clear 2-layer depth)
      const haloOuterR = borderStyle === 'hexagon' ? hubHexR * 1.48 : innerCircleR * 1.62;
      const dropHalo = ctx.createRadialGradient(
        coverCx,
        coverCy,
        innerCircleR * 0.72,
        coverCx,
        coverCy,
        haloOuterR
      );
      dropHalo.addColorStop(0, 'rgba(4, 6, 12, 0.78)');
      dropHalo.addColorStop(0.62, 'rgba(4, 6, 12, 0.32)');
      dropHalo.addColorStop(1, 'rgba(4, 6, 12, 0)');
      ctx.fillStyle = dropHalo;
      ctx.beginPath();
      ctx.arc(coverCx, coverCy, haloOuterR, 0, Math.PI * 2);
      ctx.fill();

      // ---- BORDER SKIN RENDERING (BEHIND CIRCULAR COVER) ----
      if (borderStyle === 'hexagon') {
        const hubVerts = getHexVertices(coverCx, coverCy, hubHexR, POINTY_HEX_ANGLES);

        ctx.save();
        traceHex(ctx, coverCx, coverCy, hubHexR, POINTY_HEX_ANGLES);
        ctx.fillStyle = th.hubFill;
        ctx.fill();

        const hubInnerTint = ctx.createRadialGradient(
          coverCx,
          coverCy,
          hubApothem * 0.55,
          coverCx,
          coverCy,
          hubHexR
        );
        hubInnerTint.addColorStop(0, rgba(th.glowRgb, 0.14 + metrics.bass * 0.16));
        hubInnerTint.addColorStop(0.75, rgba(th.secondaryRgb, 0.07 + metrics.mid * 0.08));
        hubInnerTint.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hubInnerTint;
        ctx.fill();

        if (cfg.glowIntensity > 0.05 && (metrics.beatPulse > 0.15 || coverDragRef.current.active)) {
          ctx.shadowColor = rgba(th.glowRgb, 0.6 * cfg.glowIntensity);
          ctx.shadowBlur = (coverDragRef.current.active ? 20 : 14) * cfg.glowIntensity;
        }
        ctx.strokeStyle = rgba(
          th.glowRgb,
          coverDragRef.current.active
            ? 0.85
            : 0.28 + metrics.bass * 0.42 + metrics.beatPulse * 0.28
        );
        ctx.lineWidth = (coverDragRef.current.active ? 2.0 : 1.35) + metrics.beatPulse * 0.55;
        ctx.stroke();
        ctx.restore();

        // 6 Minimal Flat Corner Micro-Accents nestled gracefully in the spare hex corners
        if (metrics.beatPulse > 0.08 || metrics.bass > 0.12 || hoverCenterHubRef.current) {
          const accentAlpha = Math.min(
            0.88,
            (hoverCenterHubRef.current ? 0.45 : 0.16) + metrics.beatPulse * 0.65
          );
          ctx.save();
          ctx.strokeStyle = rgba(th.accentRgb, accentAlpha);
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          for (let k = 0; k < 6; k++) {
            const [vx, vy] = hubVerts[k];
            const [prevX, prevY] = hubVerts[(k + 5) % 6];
            const [nextX, nextY] = hubVerts[(k + 1) % 6];
            const inset = 0.89;
            const kx = coverCx + (vx - coverCx) * inset;
            const ky = coverCy + (vy - coverCy) * inset;
            const seg = 0.14 + metrics.beatPulse * 0.06;
            const px = kx + (prevX - vx) * seg;
            const py = ky + (prevY - vy) * seg;
            const nx = kx + (nextX - vx) * seg;
            const ny = ky + (nextY - vy) * seg;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(kx, ky);
            ctx.lineTo(nx, ny);
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (borderStyle === 'waterWave') {
        // Skin 2: 「水波」 — Layered silky translucent liquid ripples + floating soft bokeh droplets
        const attack = Math.min(1, dt * 13);
        const release = Math.min(1, dt * 5.2);
        for (let i = 0; i < WAVE_PTS; i++) {
          let raw = 0;
          if (playing) {
            const binF = (i / WAVE_PTS) * 58;
            const b0 = Math.min(63, Math.floor(binF));
            const b1 = Math.min(63, b0 + 1);
            const frac = binF - b0;
            const val = (bands[b0] || 0) * (1 - frac) + (bands[b1] || 0) * frac;
            const flx = (fluxBands[b0] || 0) * 0.35;
            raw = Math.min(1, val * 0.92 + flx);
          } else {
            raw = 0.09 + 0.06 * Math.sin(timeSec * 1.5 + (i / WAVE_PTS) * Math.PI * 4);
          }
          const rate = raw > waveSmooth[i] ? attack : release;
          waveSmooth[i] += (raw - waveSmooth[i]) * rate;
        }

        // Multi-pass circular smoothing for pure liquid organic curves (zero jagged corners)
        for (let i = 0; i < WAVE_PTS; i++) {
          const p = waveSmooth[(i - 1 + WAVE_PTS) % WAVE_PTS];
          const c = waveSmooth[i];
          const n = waveSmooth[(i + 1) % WAVE_PTS];
          waveTempA[i] = p * 0.25 + c * 0.5 + n * 0.25;
        }
        for (let i = 0; i < WAVE_PTS; i++) {
          const p = waveTempA[(i - 1 + WAVE_PTS) % WAVE_PTS];
          const c = waveTempA[i];
          const n = waveTempA[(i + 1) % WAVE_PTS];
          waveTempB[i] = p * 0.25 + c * 0.5 + n * 0.25;
        }
        for (let i = 0; i < WAVE_PTS; i++) {
          const p = waveTempB[(i - 1 + WAVE_PTS) % WAVE_PTS];
          const c = waveTempB[i];
          const n = waveTempB[(i + 1) % WAVE_PTS];
          waveTempA[i] = p * 0.25 + c * 0.5 + n * 0.25;
        }

        // 3 overlapping translucent liquid wave membranes (secondary -> primary -> accent)
        const waveLayers: Array<{
          rgb: [number, number, number];
          baseMul: number;
          ampMul: number;
          fillAlpha: number;
          strokeAlpha: number;
          phaseOffset: number;
          rotDrift: number;
          harmonicAmp: number;
        }> = [
          {
            rgb: th.secondaryRgb,
            baseMul: 1.03,
            ampMul: 0.44,
            fillAlpha: 0.26,
            strokeAlpha: 0.34,
            phaseOffset: 0,
            rotDrift: 0.14,
            harmonicAmp: 0.055,
          },
          {
            rgb: th.glowRgb,
            baseMul: 1.022,
            ampMul: 0.3,
            fillAlpha: 0.3,
            strokeAlpha: 0.44,
            phaseOffset: 1.85,
            rotDrift: -0.19,
            harmonicAmp: 0.045,
          },
          {
            rgb: th.accentRgb,
            baseMul: 1.016,
            ampMul: 0.21,
            fillAlpha: 0.2,
            strokeAlpha: 0.38,
            phaseOffset: 3.7,
            rotDrift: 0.24,
            harmonicAmp: 0.038,
          },
        ];

        const baseStartAngle = Math.PI * 0.94;
        for (let l = 0; l < waveLayers.length; l++) {
          const layer = waveLayers[l];
          const phase = timeSec * (1.25 + metrics.overall * 0.8) * (l % 2 === 0 ? 1 : -1) + layer.phaseOffset;
          const idxShift = Math.floor(((l * 7 + timeSec * layer.rotDrift * 10) % WAVE_PTS + WAVE_PTS) % WAVE_PTS);

          for (let i = 0; i < WAVE_PTS; i++) {
            const angle = baseStartAngle + (i / WAVE_PTS) * Math.PI * 2;
            const sample = waveTempA[(i + idxShift) % WAVE_PTS];
            // Soft multi-harmonic liquid wobble + directional bass/low-mid teardrop bulge
            const harmonic =
              (Math.sin(angle * 2 + phase) * 0.6 + Math.cos(angle * 3 - phase * 0.7) * 0.4) *
              layer.harmonicAmp *
              (0.55 + metrics.overall * 0.95);
            const lobe = Math.pow(sample, 1.15) * layer.ampMul * (0.85 + metrics.beatPulse * 0.45);
            const r = innerCircleR * (layer.baseMul + Math.max(-0.01, harmonic + lobe));
            waveXs[i] = coverCx + Math.cos(angle) * r;
            waveYs[i] = coverCy + Math.sin(angle) * r;
          }

          ctx.save();
          traceSmoothClosedCurve(ctx, waveXs, waveYs, WAVE_PTS);
          ctx.fillStyle = rgba(layer.rgb, layer.fillAlpha + metrics.bass * 0.08);
          ctx.fill();
          ctx.strokeStyle = rgba(layer.rgb, layer.strokeAlpha + metrics.beatPulse * 0.2);
          ctx.lineWidth = 1.15;
          ctx.stroke();
          ctx.restore();
        }

        // Soft glowing bokeh water droplets floating gently around the fluid halo
        for (let d = 0; d < waterBokeh.length; d++) {
          const b = waterBokeh[d];
          const ang = b.baseAngle + timeSec * b.orbitSpeed;
          const drift = Math.sin(timeSec * 0.9 + b.phase) * 0.08 + metrics.beatPulse * 0.07;
          const dist = innerCircleR * (b.distMul + drift);
          const bx = coverCx + Math.cos(ang) * dist;
          const by = coverCy + Math.sin(ang) * dist;
          const br = Math.max(3.5, innerCircleR * b.sizeMul * (0.9 + metrics.bass * 0.35));
          const bRgb =
            b.colorIdx === 0 ? th.glowRgb : b.colorIdx === 1 ? th.secondaryRgb : th.accentRgb;
          const bAlpha = (0.38 + 0.28 * Math.sin(timeSec * 1.4 + b.phase) + metrics.beatPulse * 0.25);

          const grad = ctx.createRadialGradient(bx, by, 0, bx, by, br * 2.2);
          grad.addColorStop(0, rgba(bRgb, Math.min(0.85, bAlpha)));
          grad.addColorStop(0.45, rgba(bRgb, Math.min(0.42, bAlpha * 0.48)));
          grad.addColorStop(1, rgba(bRgb, 0));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(bx, by, br * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (borderStyle === 'particleRing') {
        // Skin 3: 「粒子」 — Thin continuous inner audio line + 108 circular pearl dots with radial fading trails
        const attack = Math.min(1, dt * 18);
        const release = Math.min(1, dt * 6.5);
        for (let i = 0; i < RING_DOTS; i++) {
          let raw = 0;
          if (playing) {
            const binF = (i / RING_DOTS) * 60;
            const b0 = Math.min(63, Math.floor(binF));
            const b1 = Math.min(63, b0 + 1);
            const frac = binF - b0;
            const val = (bands[b0] || 0) * (1 - frac) + (bands[b1] || 0) * frac;
            const flx = (fluxBands[b0] || 0) * 0.32;
            raw = Math.min(1, Math.pow(Math.max(0, val * 0.94 + flx - 0.04), 1.15));
          } else {
            raw = 0.04 + 0.03 * Math.sin(timeSec * 1.8 + (i / RING_DOTS) * Math.PI * 6);
          }
          const rate = raw > ringSmooth[i] ? attack : release;
          ringSmooth[i] += (raw - ringSmooth[i]) * rate;
        }

        // 2-pass circular Gaussian-like smoothing for graceful rounded audio contours
        for (let i = 0; i < RING_DOTS; i++) {
          ringTempA[i] =
            ringSmooth[(i - 1 + RING_DOTS) % RING_DOTS] * 0.24 +
            ringSmooth[i] * 0.52 +
            ringSmooth[(i + 1) % RING_DOTS] * 0.24;
        }
        for (let i = 0; i < RING_DOTS; i++) {
          ringTempB[i] =
            ringTempA[(i - 1 + RING_DOTS) % RING_DOTS] * 0.24 +
            ringTempA[i] * 0.52 +
            ringTempA[(i + 1) % RING_DOTS] * 0.24;
        }

        const startAngle = Math.PI * 0.96;
        const innerLineBaseR = innerCircleR * 1.095;
        const dotBaseR = innerCircleR * 1.155;
        const baseDotR = Math.max(1.35, innerCircleR * 0.0175);

        // 1) Delicate thin continuous inner wave contour line
        for (let i = 0; i < RING_DOTS; i++) {
          const ang = startAngle + (i / RING_DOTS) * Math.PI * 2;
          const v = ringTempB[i];
          const rLine = innerLineBaseR + v * innerCircleR * 0.11;
          ringCurveXs[i] = coverCx + Math.cos(ang) * rLine;
          ringCurveYs[i] = coverCy + Math.sin(ang) * rLine;
        }
        ctx.save();
        traceSmoothClosedCurve(ctx, ringCurveXs, ringCurveYs, RING_DOTS);
        ctx.strokeStyle = rgba(th.glowRgb, 0.44 + metrics.overall * 0.24);
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.restore();

        // 2) Circular pearl dots + soft feathery radial trailing dots when lifted outward
        ctx.save();
        for (let i = 0; i < RING_DOTS; i++) {
          const ang = startAngle + (i / RING_DOTS) * Math.PI * 2;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const v = ringTempB[i];
          const lift = v * innerCircleR * 0.4;
          const dotRgb =
            v > 0.45
              ? lerpColor(th.glowRgb, th.accentRgb, Math.min(1, (v - 0.45) / 0.55))
              : lerpColor(th.glowRgb, th.secondaryRgb, (Math.sin(ang) + 1) * 0.35);

          // Feathery fading radial echo trail behind lifted outer particle
          if (lift > 3.2) {
            const trailSteps = Math.min(6, Math.max(2, Math.floor(lift / 5.5)));
            for (let s = 1; s <= trailSteps; s++) {
              const frac = s / (trailSteps + 1);
              const tr = dotBaseR + lift * frac;
              const tAlpha = (0.07 + frac * frac * 0.36) * Math.min(1, v * 1.8);
              const tRadius = baseDotR * (0.62 + frac * 0.38);
              ctx.fillStyle = rgba(dotRgb, tAlpha);
              ctx.beginPath();
              ctx.arc(coverCx + cosA * tr, coverCy + sinA * tr, tRadius, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Primary crisp pearl dot at peak radius
          const peakR = dotBaseR + lift;
          const px = coverCx + cosA * peakR;
          const py = coverCy + sinA * peakR;
          const pr = baseDotR * (0.95 + v * 0.45);
          ctx.fillStyle = rgba(dotRgb, 0.72 + v * 0.28);
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (borderStyle === 'equalizer') {
        // Skin 4: 「音阶」 — Circular ring of 96 rounded capsule bars (quiet = crisp neat dots, active = radial pills)
        const attack = Math.min(1, dt * 24);
        const release = Math.min(1, dt * 8.5);
        for (let i = 0; i < EQ_BARS; i++) {
          let raw = 0;
          if (playing) {
            const binF = (i / EQ_BARS) * 62;
            const b0 = Math.min(63, Math.floor(binF));
            const b1 = Math.min(63, b0 + 1);
            const frac = binF - b0;
            const val = (bands[b0] || 0) * (1 - frac) + (bands[b1] || 0) * frac;
            const flx = (fluxBands[b0] || 0) * 0.28;
            // Clean noise gate so quiet bins snap neatly down to crisp resting dots
            const gated = Math.max(0, val * 0.96 + flx - 0.14) / 0.86;
            raw = Math.min(1, Math.pow(gated, 1.25));
          } else {
            const idleWave = Math.sin(timeSec * 2.0 + (i / EQ_BARS) * Math.PI * 4);
            raw = idleWave > 0.55 ? (idleWave - 0.55) * 0.22 : 0;
          }
          const rate = raw > eqSmooth[i] ? attack : release;
          eqSmooth[i] += (raw - eqSmooth[i]) * rate;
        }

        // Light neighbor polish while preserving crisp distinct bar spikes
        for (let i = 0; i < EQ_BARS; i++) {
          eqTemp[i] =
            eqSmooth[(i - 1 + EQ_BARS) % EQ_BARS] * 0.15 +
            eqSmooth[i] * 0.7 +
            eqSmooth[(i + 1) % EQ_BARS] * 0.15;
        }

        const startAngle = Math.PI * 0.96;
        const barBaseR = innerCircleR * 1.1;
        const barWidth = Math.max(2.0, innerCircleR * 0.031);

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = barWidth;

        for (let i = 0; i < EQ_BARS; i++) {
          const ang = startAngle + (i / EQ_BARS) * Math.PI * 2;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const v = eqTemp[i];
          const barLen = v * innerCircleR * 0.48;

          const barRgb =
            v > 0.55
              ? lerpColor(th.secondaryRgb, th.accentRgb, Math.min(1, (v - 0.55) / 0.45))
              : lerpColor(th.glowRgb, th.secondaryRgb, Math.min(1, 0.35 + v * 0.65));

          const x1 = coverCx + cosA * barBaseR;
          const y1 = coverCy + sinA * barBaseR;

          if (barLen < 1.3) {
            // Quiet bin: crisp circular resting dot (exact match to screenshot!)
            ctx.fillStyle = rgba(barRgb, 0.56);
            ctx.beginPath();
            ctx.arc(x1, y1, barWidth * 0.52, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Active bin: rounded radial capsule bar stretching outward
            const x2 = coverCx + cosA * (barBaseR + barLen);
            const y2 = coverCy + sinA * (barBaseR + barLen);
            ctx.strokeStyle = rgba(barRgb, 0.7 + v * 0.3);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Smooth Cover Rotation Physics
      const targetSpinVel = playing ? 0.45 * cfg.coverSpinSpeed : 0;
      spinVelocityRef.current += (targetSpinVel - spinVelocityRef.current) * Math.min(1, dt * 4.5);
      coverAngleRef.current = (coverAngleRef.current + spinVelocityRef.current * dt) % (Math.PI * 2);

      // Draw Embedded Rotating Circular Cover Art (ZERO center hole/dot obstructing artwork!)
      ctx.save();
      ctx.beginPath();
      ctx.arc(coverCx, coverCy, innerCircleR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      ctx.translate(coverCx, coverCy);
      ctx.rotate(coverAngleRef.current);

      if (coverLoadedRef.current && coverImageRef.current) {
        const img = coverImageRef.current;
        const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const diam = innerCircleR * 2.02;
        let drawW = diam;
        let drawH = diam;
        if (imgAspect > 1) {
          drawW = diam * imgAspect;
        } else {
          drawH = diam / imgAspect;
        }
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.fillStyle = th.hubFill;
        ctx.fillRect(-innerCircleR, -innerCircleR, innerCircleR * 2, innerCircleR * 2);
      }

      // Soft edge feather vignette (outer 16%) so cover melts harmoniously into the active skin
      ctx.rotate(-coverAngleRef.current);
      const feather = ctx.createRadialGradient(0, 0, innerCircleR * 0.84, 0, 0, innerCircleR);
      feather.addColorStop(0, 'rgba(0,0,0,0)');
      feather.addColorStop(1, rgba(th.glowRgb, borderStyle === 'waterWave' ? 0.28 : 0.18));
      ctx.fillStyle = feather;
      ctx.fillRect(-innerCircleR, -innerCircleR, innerCircleR * 2, innerCircleR * 2);
      ctx.restore();

      // Delicate Harmonic Outer Rim around the Circular Cover
      ctx.save();
      if (cfg.glowIntensity > 0.05) {
        ctx.shadowColor = rgba(th.glowRgb, (0.42 + metrics.beatPulse * 0.38) * cfg.glowIntensity);
        ctx.shadowBlur = (8 + metrics.beatPulse * 10) * cfg.glowIntensity;
      }
      ctx.beginPath();
      ctx.arc(coverCx, coverCy, innerCircleR, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(
        th.glowRgb,
        borderStyle === 'hexagon'
          ? 0.45 + metrics.beatPulse * 0.45
          : 0.26 + metrics.beatPulse * 0.34
      );
      ctx.lineWidth = borderStyle === 'hexagon' ? 1.6 : 1.15;
      ctx.stroke();
      ctx.restore();

      // Clean Flat Hover Overlay on Floating Cover for Play/Pause (hidden while dragging)
      if (!editing && hoverCenterHubRef.current && !coverDragRef.current.moved) {
        ctx.beginPath();
        ctx.arc(coverCx, coverCy, innerCircleR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(7, 10, 18, 0.34)';
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        const iconR = Math.max(9, innerCircleR * 0.17);
        if (!playing) {
          ctx.beginPath();
          ctx.moveTo(coverCx - iconR * 0.4, coverCy - iconR * 0.7);
          ctx.lineTo(coverCx + iconR * 0.8, coverCy);
          ctx.lineTo(coverCx - iconR * 0.4, coverCy + iconR * 0.7);
          ctx.closePath();
          ctx.fill();
        } else {
          const barW = iconR * 0.32;
          const barH = iconR * 1.15;
          ctx.fillRect(coverCx - barW * 1.35, coverCy - barH / 2, barW, barH);
          ctx.fillRect(coverCx + barW * 0.35, coverCy - barH / 2, barW, barH);
        }
      }

      ctx.restore();
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [audioEngine, cells]);

  const computeHitCell = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { keys: [] as string[], inHub: false, centerKey: null as string | null };
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const { width: w, height: h, cx, cy, unitSize } = layoutRef.current;
    const {
      settings: cfg,
      brushRadius: bRadius,
      symmetry: sym,
      isEditingMask: editing,
    } = stateRef.current;

    const coverCx = cx + cfg.coverOffsetX * w;
    const coverCy = cy + cfg.coverOffsetY * h;
    const hubApothem = HUB_POINTY_APOTHEM_UNITS * unitSize * cfg.coverScale;
    const hubHexR = (hubApothem * 2) / SQRT3;
    const coverHitR = hubApothem * 0.96;

    // When NOT editing mask, top floating cover captures clicks & drags (shape-aware per border skin)
    const inCover =
      cfg.coverBorderStyle === 'hexagon'
        ? isPointInPointyHex(x - coverCx, y - coverCy, hubHexR)
        : Math.hypot(x - coverCx, y - coverCy) <= coverHitR;

    if (!editing && inCover) {
      return { keys: [], inHub: true, centerKey: null };
    }

    // Map pointer onto bottom honeycomb grid using independent `cfg.hexScale`
    const hexUnitSize = unitSize * cfg.hexScale;
    const nx = (x - cx) / hexUnitSize;
    const ny = (y - cy) / hexUnitSize;
    const { q, r } = planeToAxial(nx, ny);
    const keys = getBrushAffectedKeys(q, r, bRadius, sym, validKeySet);
    return { keys, inHub: false, centerKey: `${q},${r}` };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = computeHitCell(e.clientX, e.clientY);
    if (!isEditingMask) {
      if (hit.inHub) {
        const { settings: cfg } = stateRef.current;
        coverDragRef.current = {
          active: true,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          startOffsetX: cfg.coverOffsetX,
          startOffsetY: cfg.coverOffsetY,
          moved: false,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        if (canvasRef.current) {
          canvasRef.current.style.cursor = 'grabbing';
        }
      }
      return;
    }

    isPointerDownRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (hit.keys.length > 0) {
      lastPaintedCellRef.current = hit.centerKey;
      onApplyMaskKeys(hit.keys, brushMode);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Handle live top-layer cover dragging
    if (coverDragRef.current.active) {
      const drag = coverDragRef.current;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
      }
      if (drag.moved) {
        const { width: w, height: h } = layoutRef.current;
        const nextX = Math.max(
          -0.42,
          Math.min(0.42, drag.startOffsetX + dx / Math.max(1, w))
        );
        const nextY = Math.max(
          -0.38,
          Math.min(0.38, drag.startOffsetY + dy / Math.max(1, h))
        );
        // Immediate ref update for zero-latency 60fps feedback + sync React state
        stateRef.current.settings = {
          ...stateRef.current.settings,
          coverOffsetX: nextX,
          coverOffsetY: nextY,
        };
        onUpdateCoverPosition(nextX, nextY);
      }
      if (canvasRef.current) {
        canvasRef.current.style.cursor = 'grabbing';
      }
      return;
    }

    const hit = computeHitCell(e.clientX, e.clientY);
    hoverCenterHubRef.current = hit.inHub;

    if (!isEditingMask) {
      hoveredKeysRef.current = new Set();
      if (canvasRef.current) {
        canvasRef.current.style.cursor = hit.inHub ? 'grab' : 'default';
      }
      return;
    }

    if (canvasRef.current) {
      canvasRef.current.style.cursor = 'crosshair';
    }
    hoveredKeysRef.current = new Set(hit.keys);

    if (
      isPointerDownRef.current &&
      hit.keys.length > 0 &&
      hit.centerKey !== lastPaintedCellRef.current
    ) {
      lastPaintedCellRef.current = hit.centerKey;
      onApplyMaskKeys(hit.keys, brushMode);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (coverDragRef.current.active) {
      const wasClick = !coverDragRef.current.moved;
      coverDragRef.current.active = false;
      coverDragRef.current.moved = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
      if (canvasRef.current) {
        canvasRef.current.style.cursor = hoverCenterHubRef.current ? 'grab' : 'default';
      }
      if (wasClick) {
        onTogglePlay();
      }
      return;
    }

    if (isPointerDownRef.current) {
      isPointerDownRef.current = false;
      lastPaintedCellRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
    }
  };

  const handlePointerLeave = () => {
    if (!coverDragRef.current.active) {
      hoverCenterHubRef.current = false;
    }
    hoveredKeysRef.current = new Set();
    isPointerDownRef.current = false;
    lastPaintedCellRef.current = null;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      className="fixed inset-0 w-full h-full block select-none touch-none"
      aria-label="HexPulse 2D 扁平六角蜂窝音乐可视化画布"
    />
  );
};
