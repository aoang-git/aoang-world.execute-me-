export type AudioSourceMode = 'synth' | 'file' | 'mic';

export type NeonThemeId = 'cover' | 'cyber' | 'solar' | 'aurora' | 'crimson' | 'mono';

export type AutoColorMode = 'off' | 'prism' | 'twilight' | 'ember' | 'coverDrift';

export type FlatEffectMode = 'flat' | 'nested' | 'trisplit' | 'ripple' | 'circuit';

export type CoverBorderStyle = 'hexagon' | 'waterWave' | 'particleRing' | 'equalizer';

export type MaskPresetId =
  | 'full'
  | 'star'
  | 'heart'
  | 'hexagram'
  | 'ring'
  | 'butterfly'
  | 'diamond'
  | 'wave'
  | 'custom';

export type BrushMode = 'paint' | 'erase';

export type SymmetryMode = 'none' | 'mirrorX' | 'radial6';

export type InspectorTab = 'effect' | 'mask' | 'theme' | 'audio' | null;

export interface NeonTheme {
  id: NeonThemeId;
  name: string;
  subtitle: string;
  primary: string;
  secondary: string;
  accent: string;
  bgBase: string;
  hubFill: string;
  cellBase: string;
  glowRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  accentRgb: [number, number, number];
}

export interface DemoTrack {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  durationSec: number;
  coverUrl: string;
  defaultTheme: Exclude<NeonThemeId, 'cover'>;
  style: 'synthwave' | 'deepPulse' | 'hyperBass';
}

export interface SavedMaskPreset {
  id: string;
  name: string;
  keys: string[];
  createdAt: number;
}

export interface VisualizerSettings {
  effectMode: FlatEffectMode;
  coverBorderStyle: CoverBorderStyle;
  autoColorMode: AutoColorMode;
  colorCycleSpeed: number; // 0.2 - 2.5
  hexScale: number; // 0.6 - 1.8 independent bottom honeycomb layer zoom
  coverScale: number; // 0.5 - 1.8 independent top cover hub zoom
  coverOffsetX: number; // -0.42 - 0.42 normalized viewport X offset
  coverOffsetY: number; // -0.38 - 0.38 normalized viewport Y offset
  radialDecay: number; // 0.2 - 1.8 outward distance attenuation
  ignitionThreshold: number; // 0.06 - 0.50 hysteresis activation/extinction gate
  gridGap: number; // uniform gap in px (2 - 8)
  sensitivity: number; // 0.5 - 2.0
  dynamicContrast: number; // 1.0 - 3.0 gamma/flux punchiness
  particleDensity: number; // 0 - 1.5
  coverSpinSpeed: number; // 0 - 2.0
  borderOpacity: number; // faint matrix outline opacity (0.02 - 0.24)
  glowIntensity: number; // restrained flat aura (0 - 1.0)
}

export interface AudioMetrics {
  bass: number;
  mid: number;
  treble: number;
  overall: number;
  beatPulse: number;
}

export interface HexCell {
  key: string;
  q: number;
  r: number;
  nx: number; // normalized plane X relative to center
  ny: number; // normalized plane Y relative to center
  dist: number; // Euclidean distance from origin in unit hex pitch
  ring: number; // exact integer hex ring distance from origin
  angle: number; // radians from center
  freqBin: number; // mapped spectrum index 0..63
  secondaryBin: number; // secondary harmonic bin for organic diversity
  clusterWeight: number; // deterministic organic breathing weight 0..1
  phaseOffset: number;
  energy: number; // smoothed 0..1 audio energy
  peak: number; // decaying peak hold 0..1
  afterglow: number; // smooth trailing glow 0..1
  isLit: boolean; // Schmitt-trigger hysteresis lit state
  litFade: number; // smooth visual fade 0..1 when igniting/extinguishing
  rippleEnergy: number; // discrete wave ring impulse 0..1
  triSeed: number; // deterministic seed for tri-split facet sequencing
}
