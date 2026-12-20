import {
  AutoColorMode,
  CoverBorderStyle,
  DemoTrack,
  FlatEffectMode,
  NeonTheme,
  NeonThemeId,
  VisualizerSettings,
} from '../types/visualizer';

export const STATIC_NEON_THEMES: Record<Exclude<NeonThemeId, 'cover'>, NeonTheme> = {
  cyber: {
    id: 'cyber',
    name: '青紫霓虹',
    subtitle: '电光青 · 靛紫 · 玫粉',
    primary: '#22D3EE',
    secondary: '#818CF8',
    accent: '#F472B6',
    bgBase: '#070A12',
    hubFill: '#0D1220',
    cellBase: '#0B101C',
    glowRgb: [34, 211, 238],
    secondaryRgb: [129, 140, 248],
    accentRgb: [244, 114, 182],
  },
  solar: {
    id: 'solar',
    name: '熔金日落',
    subtitle: '琥珀金 · 珊瑚橙 · 浅绯',
    primary: '#FBBF24',
    secondary: '#FB923C',
    accent: '#FB7185',
    bgBase: '#0B090B',
    hubFill: '#151114',
    cellBase: '#120E11',
    glowRgb: [251, 191, 36],
    secondaryRgb: [251, 146, 60],
    accentRgb: [251, 113, 133],
  },
  aurora: {
    id: 'aurora',
    name: '极光薄荷',
    subtitle: '薄荷绿 · 天青蓝 · 冰蓝',
    primary: '#34D399',
    secondary: '#38BDF8',
    accent: '#60A5FA',
    bgBase: '#060B0F',
    hubFill: '#0C151D',
    cellBase: '#0A1219',
    glowRgb: [52, 211, 153],
    secondaryRgb: [56, 189, 248],
    accentRgb: [96, 165, 250],
  },
  crimson: {
    id: 'crimson',
    name: '暗夜莓红',
    subtitle: '炽红粉 · 紫罗兰 · 亮洋红',
    primary: '#FB7185',
    secondary: '#C084FC',
    accent: '#F43F5E',
    bgBase: '#0A070E',
    hubFill: '#140E1C',
    cellBase: '#110C18',
    glowRgb: [251, 113, 133],
    secondaryRgb: [192, 132, 252],
    accentRgb: [244, 63, 94],
  },
  mono: {
    id: 'mono',
    name: '瑞士极简',
    subtitle: '冷月白 · 浅钢灰 · 冰青点缀',
    primary: '#F1F5F9',
    secondary: '#94A3B8',
    accent: '#38BDF8',
    bgBase: '#090B10',
    hubFill: '#11151F',
    cellBase: '#0E121B',
    glowRgb: [241, 245, 249],
    secondaryRgb: [148, 163, 184],
    accentRgb: [56, 189, 248],
  },
};

export interface PaletteKeyframe {
  glowRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  accentRgb: [number, number, number];
  bgRgb: [number, number, number];
  hubRgb: [number, number, number];
}

export interface AutoColorPresetMeta {
  id: Exclude<AutoColorMode, 'off'>;
  name: string;
  subtitle: string;
  previewGradient: string;
  stops: PaletteKeyframe[];
}

export const AUTO_COLOR_PRESETS: AutoColorPresetMeta[] = [
  {
    id: 'prism',
    name: '全谱流光循环',
    subtitle: '青紫 → 莓红 → 熔金 → 极光 丝滑循环',
    previewGradient: 'linear-gradient(90deg, #22D3EE, #C084FC, #FB7185, #FBBF24, #34D399)',
    stops: [
      {
        glowRgb: [34, 211, 238],
        secondaryRgb: [129, 140, 248],
        accentRgb: [244, 114, 182],
        bgRgb: [7, 10, 18],
        hubRgb: [13, 18, 32],
      },
      {
        glowRgb: [251, 113, 133],
        secondaryRgb: [192, 132, 252],
        accentRgb: [244, 63, 94],
        bgRgb: [11, 7, 14],
        hubRgb: [20, 14, 28],
      },
      {
        glowRgb: [251, 191, 36],
        secondaryRgb: [251, 146, 60],
        accentRgb: [251, 113, 133],
        bgRgb: [12, 9, 11],
        hubRgb: [22, 17, 20],
      },
      {
        glowRgb: [52, 211, 153],
        secondaryRgb: [56, 189, 248],
        accentRgb: [129, 140, 248],
        bgRgb: [6, 11, 15],
        hubRgb: [12, 21, 29],
      },
    ],
  },
  {
    id: 'twilight',
    name: '暮光极昼漫游',
    subtitle: '深海电蓝 → 极光青绿 → 薰衣草 → 樱花粉',
    previewGradient: 'linear-gradient(90deg, #38BDF8, #2DD4BF, #A78BFA, #F472B6)',
    stops: [
      {
        glowRgb: [56, 189, 248],
        secondaryRgb: [99, 102, 241],
        accentRgb: [34, 211, 238],
        bgRgb: [6, 10, 18],
        hubRgb: [12, 18, 32],
      },
      {
        glowRgb: [45, 212, 191],
        secondaryRgb: [52, 211, 153],
        accentRgb: [103, 232, 249],
        bgRgb: [6, 12, 14],
        hubRgb: [11, 22, 26],
      },
      {
        glowRgb: [167, 139, 250],
        secondaryRgb: [129, 140, 248],
        accentRgb: [232, 121, 249],
        bgRgb: [10, 8, 18],
        hubRgb: [18, 15, 32],
      },
      {
        glowRgb: [244, 114, 182],
        secondaryRgb: [192, 132, 252],
        accentRgb: [251, 146, 60],
        bgRgb: [13, 8, 14],
        hubRgb: [24, 14, 26],
      },
    ],
  },
  {
    id: 'ember',
    name: '炽阳晚霞渐变',
    subtitle: '暖琥珀 → 珊瑚红 → 晚霞洋红 → 蜜桃金',
    previewGradient: 'linear-gradient(90deg, #FBBF24, #FB7185, #E879F9, #FDBA74)',
    stops: [
      {
        glowRgb: [251, 191, 36],
        secondaryRgb: [249, 115, 22],
        accentRgb: [253, 224, 71],
        bgRgb: [13, 9, 8],
        hubRgb: [24, 17, 14],
      },
      {
        glowRgb: [251, 113, 133],
        secondaryRgb: [244, 63, 94],
        accentRgb: [251, 146, 60],
        bgRgb: [13, 8, 10],
        hubRgb: [24, 14, 18],
      },
      {
        glowRgb: [232, 121, 249],
        secondaryRgb: [192, 132, 252],
        accentRgb: [251, 113, 133],
        bgRgb: [12, 7, 15],
        hubRgb: [22, 13, 28],
      },
      {
        glowRgb: [253, 186, 116],
        secondaryRgb: [251, 113, 133],
        accentRgb: [251, 191, 36],
        bgRgb: [12, 9, 10],
        hubRgb: [22, 16, 18],
      },
    ],
  },
  {
    id: 'coverDrift',
    name: '封面色相呼吸',
    subtitle: '以当前封面为主轴，沿邻近与互补色温和游走',
    previewGradient: 'linear-gradient(90deg, #818CF8, #F472B6, #38BDF8, #C084FC)',
    stops: [], // Dynamically computed from the live coverTheme!
  },
];

function lerpTuple(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbTupleToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

/** Rotates an RGB color's hue smoothly by `deg` degrees while keeping perceptual brightness crisp */
function rotateRgbHue([r, g, b]: [number, number, number], deg: number): [number, number, number] {
  const rad = (deg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const k = 1 / 3;
  const sq = Math.sqrt(k);

  const m00 = cosA + (1 - cosA) * k;
  const m01 = k * (1 - cosA) - sq * sinA;
  const m02 = k * (1 - cosA) + sq * sinA;
  const m10 = k * (1 - cosA) + sq * sinA;
  const m11 = cosA + k * (1 - cosA);
  const m12 = k * (1 - cosA) - sq * sinA;
  const m20 = k * (1 - cosA) - sq * sinA;
  const m21 = k * (1 - cosA) + sq * sinA;
  const m22 = cosA + k * (1 - cosA);

  return [
    Math.max(0, Math.min(255, Math.round(r * m00 + g * m01 + b * m02))),
    Math.max(0, Math.min(255, Math.round(r * m10 + g * m11 + b * m12))),
    Math.max(0, Math.min(255, Math.round(r * m20 + g * m21 + b * m22))),
  ];
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [8, 11, 18];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Evaluates the live interpolated NeonTheme at continuous `phase` (0..Infinity)
 * for smooth 60fps automatic color transitions.
 */
export function resolveMorphedTheme(
  baseTheme: NeonTheme,
  coverTheme: NeonTheme,
  mode: AutoColorMode,
  phase: number
): NeonTheme {
  if (mode === 'off') return baseTheme;

  if (mode === 'coverDrift') {
    // Smooth sinusoidal hue drift anchored on the current album cover's extracted palette
    const shiftDeg = Math.sin(phase * 0.9) * 58 + Math.sin(phase * 0.42) * 24;
    const glowRgb = rotateRgbHue(coverTheme.glowRgb, shiftDeg);
    const secondaryRgb = rotateRgbHue(coverTheme.secondaryRgb, shiftDeg * 1.15);
    const accentRgb = rotateRgbHue(coverTheme.accentRgb, shiftDeg * 0.85);
    const bgRgb = rotateRgbHue(hexToRgbTuple(coverTheme.bgBase), shiftDeg);
    const hubRgb = rotateRgbHue(hexToRgbTuple(coverTheme.hubFill), shiftDeg);

    return {
      ...coverTheme,
      primary: rgbTupleToHex(glowRgb),
      secondary: rgbTupleToHex(secondaryRgb),
      accent: rgbTupleToHex(accentRgb),
      bgBase: rgbTupleToHex(bgRgb),
      hubFill: rgbTupleToHex(hubRgb),
      glowRgb,
      secondaryRgb,
      accentRgb,
    };
  }

  const preset = AUTO_COLOR_PRESETS.find((p) => p.id === mode);
  if (!preset || preset.stops.length < 2) return baseTheme;

  const stops = preset.stops;
  const total = stops.length;
  const wrapped = ((phase % total) + total) % total;
  const idxA = Math.floor(wrapped) % total;
  const idxB = (idxA + 1) % total;
  const rawT = wrapped - Math.floor(wrapped);
  // Smoothstep easing so transitions dwell pleasantly on each palette and glide seamlessly between them
  const t = rawT * rawT * (3 - 2 * rawT);

  const a = stops[idxA];
  const b = stops[idxB];

  const glowRgb = lerpTuple(a.glowRgb, b.glowRgb, t);
  const secondaryRgb = lerpTuple(a.secondaryRgb, b.secondaryRgb, t);
  const accentRgb = lerpTuple(a.accentRgb, b.accentRgb, t);
  const bgRgb = lerpTuple(a.bgRgb, b.bgRgb, t);
  const hubRgb = lerpTuple(a.hubRgb, b.hubRgb, t);

  return {
    ...baseTheme,
    primary: rgbTupleToHex(glowRgb),
    secondary: rgbTupleToHex(secondaryRgb),
    accent: rgbTupleToHex(accentRgb),
    bgBase: rgbTupleToHex(bgRgb),
    hubFill: rgbTupleToHex(hubRgb),
    glowRgb,
    secondaryRgb,
    accentRgb,
  };
}

export interface FlatEffectMeta {
  id: FlatEffectMode;
  name: string;
  shortDesc: string;
}

export const FLAT_EFFECT_MODES: FlatEffectMeta[] = [
  {
    id: 'flat',
    name: '极简呼吸色块',
    shortDesc: '径向扩散衰减 + 动态阈值点亮熄灭的活体呼吸声场',
  },
  {
    id: 'nested',
    name: '嵌套几何缩放',
    shortDesc: '内芯同心六边形随节奏扩张回弹与色阶切换',
  },
  {
    id: 'trisplit',
    name: '六角三角切分',
    shortDesc: '将每个六边形拆为 6 片等边三角形律动闪烁',
  },
  {
    id: 'ripple',
    name: '离散波纹脉冲',
    shortDesc: '重拍从中心向蜂窝外圈逐环发射平面涟漪',
  },
  {
    id: 'circuit',
    name: '网格边线光轨',
    shortDesc: '极细扁平光轨沿 60° 蜂窝边线与节点穿梭',
  },
];

export const DEMO_TRACKS: DemoTrack[] = [
  {
    id: 'neon-pulse',
    title: '霓虹脉动 · Neon Pulse',
    artist: 'HexPulse Synth Lab',
    bpm: 124,
    durationSec: 180,
    coverUrl: '/src/assets/images/cover_neon_pulse_1797513760006.jpg',
    defaultTheme: 'cyber',
    style: 'synthwave',
  },
  {
    id: 'solar-drift',
    title: '日落熔金 · Solar Drift',
    artist: 'HexPulse Synth Lab',
    bpm: 108,
    durationSec: 180,
    coverUrl: '/src/assets/images/cover_solar_drift_1797513760507.jpg',
    defaultTheme: 'solar',
    style: 'deepPulse',
  },
  {
    id: 'aurora-echo',
    title: '极光回响 · Aurora Echo',
    artist: 'HexPulse Synth Lab',
    bpm: 132,
    durationSec: 180,
    coverUrl: '/src/assets/images/cover_aurora_echo_1797513758916.jpg',
    defaultTheme: 'aurora',
    style: 'hyperBass',
  },
];

export interface CoverBorderMeta {
  id: CoverBorderStyle;
  name: string;
  shortDesc: string;
}

export const COVER_BORDER_STYLES: CoverBorderMeta[] = [
  {
    id: 'hexagon',
    name: '六角形',
    shortDesc: '极简几何六角外框与顶点节拍徽标',
  },
  {
    id: 'waterWave',
    name: '水波',
    shortDesc: '多层半透液态流体光晕与柔和漂浮光斑',
  },
  {
    id: 'particleRing',
    name: '粒子',
    shortDesc: '环状细腻光点随音浪跃动并拖出渐隐尾迹',
  },
  {
    id: 'equalizer',
    name: '音阶',
    shortDesc: '静息为圆点环、有声时放射圆角频谱音柱',
  },
];

export const DEFAULT_VISUALIZER_SETTINGS: VisualizerSettings = {
  effectMode: 'flat',
  coverBorderStyle: 'hexagon',
  autoColorMode: 'prism',
  colorCycleSpeed: 0.8,
  hexScale: 1.0,
  coverScale: 1.0,
  coverOffsetX: 0,
  coverOffsetY: 0,
  radialDecay: 1.1,
  ignitionThreshold: 0.22,
  gridGap: 4.5,
  sensitivity: 1.15,
  dynamicContrast: 1.9,
  particleDensity: 0.7,
  coverSpinSpeed: 1.0,
  borderOpacity: 0.06,
  glowIntensity: 0.45,
};
