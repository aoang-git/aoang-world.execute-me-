/**
 * 确定性数学、缓动与节拍工具库
 * 原则：严禁在渲染路径中调用 Math.random() 或 Date.now()
 */

export const TAU = Math.PI * 2;

export function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function invLerp(a, b, v) {
  if (a === b) return 0;
  return clamp((v - a) / (b - a), 0, 1);
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t) {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutExpo(t) {
  const x = clamp(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeOutBack(t, overshoot = 1.70158) {
  const x = clamp(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

/**
 * Mulberry32 确定性伪随机数生成器
 */
export function createRng(seed = 20261211) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 无状态 1D 哈希噪声，返回 [0, 1)
 */
export function hash1D(n, seed = 1337) {
  let x = (Math.imul(n | 0, 374761393) + Math.imul(seed | 0, 668265263)) | 0;
  x = (x ^ (x >>> 13)) | 0;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * 节拍状态计算（支持合成节拍 + 真实音频分析包络融合）
 */
export function computeBeatState(t, bpm = 130, offsetSec = 0, audioFrame = null) {
  const shifted = Math.max(0, t - offsetSec);
  const secPerBeat = 60 / bpm;
  const exactBeat = shifted / secPerBeat;
  const beatIndex = Math.floor(exactBeat);
  const beatPhase = exactBeat - beatIndex; // [0, 1)
  const barIndex = Math.floor(beatIndex / 4);
  const beatInBar = beatIndex % 4;

  // 合成指数衰减鼓点冲击波
  const synthPulse = Math.exp(-beatPhase * 5.2);
  const halfBeatPhase = (exactBeat * 2) % 1;
  const eighthPulse = Math.exp(-halfBeatPhase * 7.0);

  if (audioFrame) {
    return {
      bpm,
      exactBeat,
      beatIndex,
      barIndex,
      beatInBar,
      beatPhase,
      pulse: clamp(audioFrame.bass * 0.75 + synthPulse * 0.25),
      rms: clamp(audioFrame.rms),
      bass: clamp(audioFrame.bass),
      mid: clamp(audioFrame.mid),
      high: clamp(audioFrame.high),
      eighthPulse,
      hasAudioFeatures: true,
    };
  }

  // 无真实音频特征时，用确定性节拍模拟丰富的能量起伏
  const accent = beatInBar === 0 ? 1.0 : beatInBar === 2 ? 0.82 : 0.62;
  const syntheticRms = clamp(0.25 + synthPulse * 0.55 * accent + 0.1 * Math.sin(t * 1.7));
  return {
    bpm,
    exactBeat,
    beatIndex,
    barIndex,
    beatInBar,
    beatPhase,
    pulse: synthPulse * accent,
    rms: syntheticRms,
    bass: synthPulse * accent,
    mid: clamp(0.3 + eighthPulse * 0.45),
    high: clamp(0.2 + Math.abs(Math.sin(exactBeat * Math.PI * 2)) * 0.4),
    eighthPulse,
    hasAudioFeatures: false,
  };
}
