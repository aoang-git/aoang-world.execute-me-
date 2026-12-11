/**
 * V2.0「嵌入式浪漫 × 具身觉醒」无边界深空光学暗室视觉规范
 * 色彩铁律：80% 深空暗场 / 15% 硅基冷色与蓝紫星辉 / 5% 洋红与暖金情绪点睛
 * 逻辑画布固定 1920 × 1080，4K 自动 2x 矢量超采样
 */

export const STAGE = {
  width: 1920,
  height: 1080,
  fps: 60,
  totalFrames: 12715,
  bpm: 130.0,
  seed: 20261211,
};

export const PALETTE = {
  // === 80% 深空光学暗场（严禁死黑 #000000）===
  bgVoid: '#05070D',
  darkroomCore: '#0B1020',
  pcbMask: '#080D1A',
  pcbPanel: '#0C1326',
  pcbBorder: '#1D2D52',
  copperDim: '#162445',
  copperTrace: '#263D73',

  // === 15% 硅基结构冷色 & 蓝紫星辉 ===
  silverWhite: '#E2EEFF',
  phosphorCyan: '#3CF2FF',
  phosphorSoft: '#98F5FF',
  starBlue: '#5B7CFF',
  auroraViolet: '#8E5BFF',
  microPrintBlue: '#7EA6FF',

  // === 5% 灵魂情绪点睛色（异色瞳 / 体温 / 晨光，严禁大面积铺底）===
  eyeMagenta: '#FF3E9D',
  eyeGold: '#FFC94A',
  warmDawnGold: '#FFD670',

  // === 辅助信号色 ===
  oscCyan: '#3CF2FF',
  ledGreen: '#38F59A',
  alertRed: '#FF2A55',
  silkscreen: '#E2EEFF',
  silkscreenMuted: '#7E93BE',
  goldPad: '#E5B24C',
  solderSilver: '#B8C7E0',
};

export const FONTS = {
  mono: '"JetBrains Mono", "Cascadia Code", "Fira Code", Consolas, "Courier New", monospace',
  ui: '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
  display: '"Bahnschrift", "DIN Alternate", "Segoe UI", sans-serif',
};

export function rgba(hex, alpha = 1) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
