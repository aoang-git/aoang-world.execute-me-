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
 * 无状态 2D 整数格点哈希，返回 [0, 1)
 */
export function hash2D(ix, iy, seed = 2026) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * 确定性 2D 平滑值噪声，返回 [-1, 1]
 */
export function valueNoise2D(x, y, seed = 2026) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  const v = a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  return v * 2 - 1;
}

/**
 * 无散度 2D Curl Noise 速度场（用于 5,000 粒子流体旋涡甩尾）
 */
export function curl2D(x, y, seed = 4096) {
  const eps = 0.015;
  const n1 = valueNoise2D(x, y + eps, seed);
  const n2 = valueNoise2D(x, y - eps, seed);
  const n3 = valueNoise2D(x + eps, y, seed);
  const n4 = valueNoise2D(x - eps, y, seed);
  const dNdy = (n1 - n2) / (2 * eps);
  const dNdx = (n3 - n4) / (2 * eps);
  return { x: dNdy, y: -dNdx };
}

/**
 * 2D Hilbert 空间填充曲线索引（将归一化坐标 [0,1]^2 映射到 1D 序，确保点阵变形不穿模乱飞）
 */
export function hilbertIndex(nx, ny, order = 10) {
  const n = 1 << order;
  let x = clamp(Math.floor(nx * n), 0, n - 1);
  let y = clamp(Math.floor(ny * n), 0, n - 1);
  let d = 0;
  for (let s = n >> 1; s > 0; s >>= 1) {
    const rx = (x & s) > 0 ? 1 : 0;
    const ry = (y & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      const tmp = x;
      x = y;
      y = tmp;
    }
  }
  return d;
}

/**
 * 3D 旋转（先绕 Y，再绕 X，再绕 Z）
 */
export function rotate3D(x, y, z, rx = 0, ry = 0, rz = 0) {
  let x1 = x;
  let y1 = y;
  let z1 = z;

  if (ry !== 0) {
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const nx = x1 * cy + z1 * sy;
    const nz = -x1 * sy + z1 * cy;
    x1 = nx;
    z1 = nz;
  }
  if (rx !== 0) {
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const ny = y1 * cx - z1 * sx;
    const nz = y1 * sx + z1 * cx;
    y1 = ny;
    z1 = nz;
  }
  if (rz !== 0) {
    const cz = Math.cos(rz);
    const sz = Math.sin(rz);
    const nx = x1 * cz - y1 * sz;
    const ny = x1 * sz + y1 * cz;
    x1 = nx;
    y1 = ny;
  }
  return { x: x1, y: y1, z: z1 };
}

/**
 * 透视投影到 1920x1080 逻辑画布
 */
export function project3D(x, y, z, cx, cy, focal = 920, camZ = 680) {
  const dz = Math.max(40, camZ + z);
  const scale = focal / dz;
  return {
    x: cx + x * scale,
    y: cy + y * scale,
    scale,
    depth: dz,
  };
}

/**
 * 3D 三次贝塞尔曲线求值（用于仿生之手指骨点阵编织）
 */
export function cubicBezier3D(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    z: uuu * p0.z + 3 * uu * t * p1.z + 3 * u * tt * p2.z + ttt * p3.z,
  };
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
