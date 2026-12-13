/**
 * V5.0 Scene 2 — Code-Native Graphic Noir 深夜孤寂实验台与自运转示波器硬件组件
 * 美学规范：
 *   - 赛璐珞矢量 / 蓝图暗黑硬件插画风格（深靛哑光室景 + 1.2–1.6px 锐利轮廓高光 + 清晰体积冷光锥）
 *   - 零人物 / 零人手出镜：右侧 5 枚旋钮与指示灯随真实鼓点全自动旋转、闪烁
 *   - 室外极冷台灯蓝光 (#9EC9FF) 与 42.2s+ 屏内炽暖琥珀洋红光形成强烈戏剧温差对比
 *   - 100% 确定性纯函数 f(t, beat)，零 Math.random()，零帧间状态累积
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutBack, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { stampGlow } from '../opticalDarkroom.js';

// 统一世界坐标系几何基准（1920 x 1080 逻辑舞台）
const SCOPE_TILT = -0.078; // -4.47° 戏剧性斜置工作台示波器视角
const SCOPE_CX = 1006;
const SCOPE_CY = 548;
const CRT_LOCAL_X = -148;
const CRT_LOCAL_Y = -12;
const CRT_W = 644;
const CRT_H = 448;

const COS_T = Math.cos(SCOPE_TILT);
const SIN_T = Math.sin(SCOPE_TILT);

export const WORKBENCH_GEOM = Object.freeze({
  scopeCx: SCOPE_CX,
  scopeCy: SCOPE_CY,
  scopeTilt: SCOPE_TILT,
  crtLocalX: CRT_LOCAL_X,
  crtLocalY: CRT_LOCAL_Y,
  crtW: CRT_W,
  crtH: CRT_H,
  crtWorldX: SCOPE_CX + CRT_LOCAL_X * COS_T - CRT_LOCAL_Y * SIN_T,
  crtWorldY: SCOPE_CY + CRT_LOCAL_X * SIN_T + CRT_LOCAL_Y * COS_T,
});

// 48 颗预计算冷台灯光锥内部确定性微尘种子（零运行时分配）
const DUST_COUNT = 48;
const DUST_U = new Float32Array(DUST_COUNT);
const DUST_V = new Float32Array(DUST_COUNT);
const DUST_R = new Float32Array(DUST_COUNT);
const DUST_SPEED = new Float32Array(DUST_COUNT);
const DUST_PHASE = new Float32Array(DUST_COUNT);

for (let i = 0; i < DUST_COUNT; i++) {
  DUST_U[i] = 0.08 + hash1D(i, 7001) * 0.84;
  DUST_V[i] = 0.06 + hash1D(i, 7009) * 0.88;
  DUST_R[i] = 0.85 + hash1D(i, 7019) * 1.35;
  DUST_SPEED[i] = 0.012 + hash1D(i, 7027) * 0.022;
  DUST_PHASE[i] = hash1D(i, 7039) * TAU;
}

/**
 * 确定性圆角矩形路径工具
 */
function traceRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * 复古凸面 CRT 玻璃桶形超椭圆视口路径（四边微微外凸，还原真实阴极射线管曲面！）
 */
export function traceCurvedCrtPath(ctx, cx, cy, w, h, bulge = 0.042, corner = 30) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const bx = w * bulge;
  const by = h * bulge;
  const x0 = cx - hw;
  const x1 = cx + hw;
  const y0 = cy - hh;
  const y1 = cy + hh;
  const c = Math.min(corner, hw * 0.35, hh * 0.35);

  ctx.beginPath();
  ctx.moveTo(x0 + c, y0);
  // 顶边微外凸
  ctx.quadraticCurveTo(cx, y0 - by, x1 - c, y0);
  ctx.quadraticCurveTo(x1, y0, x1, y0 + c);
  // 右边微外凸
  ctx.quadraticCurveTo(x1 + bx, cy, x1, y1 - c);
  ctx.quadraticCurveTo(x1, y1, x1 - c, y1);
  // 底边微外凸
  ctx.quadraticCurveTo(cx, y1 + by, x0 + c, y1);
  ctx.quadraticCurveTo(x0, y1, x0, y1 - c);
  // 左边微外凸
  ctx.quadraticCurveTo(x0 - bx, cy, x0, y0 + c);
  ctx.quadraticCurveTo(x0, y0, x0 + c, y0);
  ctx.closePath();
}

/**
 * 计算分段步进旋转（用于真实拍点全自动机械旋钮点击动画）
 */
function stepTwist(t, onset, duration, deltaRad) {
  const p = clamp((t - onset) / Math.max(0.05, duration), 0, 1);
  if (p <= 0) return { delta: 0, glow: 0 };
  const eased = p < 1 ? easeOutBack(p, 1.15) : 1;
  const glow = Math.sin(clamp((t - onset) / (duration * 1.45), 0, 1) * Math.PI);
  return { delta: eased * deltaRad, glow };
}

/**
 * 确定性建筑师台灯午夜电压骤降闪烁函数 (51.90–55.60s A.D -> B.C 逆向时基阶段两次闪烁)
 * 其余时段严格返回 1.0，零回归影响
 */
function computeLampBrownout(t) {
  if (t < 51.9 || t > 55.65) return 1.0;
  // 第一次午夜压降 (中心 53.12s 跌至 ~0.34，伴随短暂余颤)
  const dip1 =
    Math.exp(-Math.pow((t - 53.12) / 0.16, 2)) * 0.66 +
    Math.exp(-Math.pow((t - 53.56) / 0.09, 2)) * 0.44;
  // 第二次午夜压降 (中心 54.52s 跌至 ~0.30，54.80s 微颤)
  const dip2 =
    Math.exp(-Math.pow((t - 54.52) / 0.15, 2)) * 0.70 +
    Math.exp(-Math.pow((t - 54.80) / 0.08, 2)) * 0.50;
  return clamp(1.0 - Math.max(dip1, dip2), 0.28, 1.0);
}

/**
 * 6 枚自运转旋钮（含新增 INTENS 旋钮）的确定性角度、激活态与染色环（严格匹配真实音轨节拍）
 */
export function computeAutonomousKnobStates(t, beat) {
  // Stage 2A/2B (39.75–44.51s) 失锁与限幅抖动
  const glitch2B = smoothstep(39.75, 40.55, t) * (1 - smoothstep(44.38, 44.62, t));
  const clampLock = smoothstep(43.20, 43.45, t) * (1 - smoothstep(44.40, 44.62, t));

  // Stage 2C-2 (48.30–51.90s) 过驱致盲亮度旋钮狂飙至 MAX
  const intensRamp = easeInOutCubic(smoothstep(48.30, 51.35, t)) * (1 - smoothstep(51.88, 52.12, t));
  const dizzySpin = smoothstep(48.30, 48.75, t) * (1 - smoothstep(51.85, 52.08, t));

  // Stage 2C-3 (51.90–55.60s) 逆向时基 TIME/DIV 高速逆时针倒转
  const revSweep = smoothstep(51.92, 52.20, t) * (1 - smoothstep(55.45, 55.72, t));
  const revAngle = t >= 51.92 ? -Math.min(t - 51.92, 3.7) * 3.6 : 0;

  // Stage 2C-4 (55.60–59.00s) 异色入侵：洋红与暖金交替环光，59.00–59.35s 死寂冻结
  const silenceFreeze = smoothstep(58.92, 59.04, t) * (1 - smoothstep(59.34, 59.42, t));
  const chromaInvasion = smoothstep(55.60, 56.10, t) * (1 - silenceFreeze);

  const jitterEnv = clamp(glitch2B * (1 - clampLock * 0.65) + chromaInvasion * 0.92, 0, 1);
  const jitterTrig = jitterEnv * (Math.sin(t * 23.0) * 0.55 + Math.cos(t * 41.0) * 0.25);
  const jitterCh1 = jitterEnv * (Math.cos(t * 19.5 + 1.1) * 0.65 + (beat?.pulse || 0) * 0.45);
  const jitterCh2 = jitterEnv * (-Math.sin(t * 21.0 + 0.4) * 0.62 - (beat?.mid || 0) * 0.4);
  const jitterTime = jitterEnv * (Math.sin(t * 17.0 + 2.2) * 0.72);
  const jitterPhase =
    glitch2B * ((Math.min(t, 44.5) - 39.75) * 4.8 + Math.sin(t * 31.0) * 0.35) +
    dizzySpin * ((t - 48.3) * 6.4) +
    chromaInvasion * (Math.sin(t * 27.0) * 0.85);

  const sTrig1 = stepTwist(t, 30.28, 0.42, 0.98);
  const sTrig2 = stepTwist(t, 39.50, 0.36, -0.75);
  const sTrig3 = stepTwist(t, 44.62, 0.35, 0.62);

  const sCh1a = stepTwist(t, 33.52, 0.45, -1.18);
  const sCh1b = stepTwist(t, 37.20, 0.40, 0.78);
  const sCh1c = stepTwist(t, 41.05, 0.55, 1.05); // GAIN -> INF
  const sCh1d = stepTwist(t, 44.62, 0.42, -0.78); // AC -> DC settle
  const sCh1e = stepTwist(t, 45.55, 0.42, 0.58); // Full-wave rect

  const sCh2a = stepTwist(t, 33.52, 0.45, 1.18);
  const sCh2b = stepTwist(t, 37.20, 0.40, -0.82);
  const sCh2c = stepTwist(t, 41.05, 0.55, -0.92);
  const sCh2d = stepTwist(t, 46.85, 0.45, 0.68); // RC capacitor smooth

  const sTime1 = stepTwist(t, 31.68, 0.45, 0.92);
  const sTime2 = stepTwist(t, 37.20, 0.42, 1.48);

  const sPh1 = stepTwist(t, 31.68, 0.42, 0.84);
  const sPh2 = stepTwist(t, 35.38, 0.32, 0.54);
  const sPh3 = stepTwist(t, 35.85, 0.32, 0.54);
  const sPh4 = stepTwist(t, 36.32, 0.32, 0.54);
  const sPh5 = stepTwist(t, 36.78, 0.32, 0.54);
  const sPh6 = stepTwist(t, 46.85, 0.45, 0.92);

  const useChroma = chromaInvasion > 0.15;
  const clampWarn = clampLock > 0.12;

  return {
    trig: {
      angle: -0.95 + sTrig1.delta + sTrig2.delta + sTrig3.delta + jitterTrig,
      activity: clamp(Math.max(sTrig1.glow, sTrig2.glow, sTrig3.glow, glitch2B * 0.95, chromaInvasion * 0.92), 0, 1),
      warn: glitch2B > 0.15,
      accentHex: useChroma ? '#FF3E9D' : clampWarn ? '#FF5A3B' : null,
    },
    ch1: {
      angle: -0.45 + sCh1a.delta + sCh1b.delta + sCh1c.delta + sCh1d.delta + sCh1e.delta + jitterCh1,
      activity: clamp(
        Math.max(sCh1a.glow, sCh1b.glow, sCh1c.glow, sCh1d.glow, sCh1e.glow, glitch2B * 0.85, chromaInvasion * 0.95),
        0,
        1
      ),
      warn: glitch2B > 0.35,
      accentHex: useChroma ? '#FF3E9D' : clampWarn ? '#FF5A3B' : null,
    },
    ch2: {
      angle: 0.42 + sCh2a.delta + sCh2b.delta + sCh2c.delta + sCh2d.delta + jitterCh2,
      activity: clamp(
        Math.max(sCh2a.glow, sCh2b.glow, sCh2c.glow, sCh2d.glow, glitch2B * 0.85, chromaInvasion * 0.95),
        0,
        1
      ),
      warn: glitch2B > 0.35,
      accentHex: useChroma ? '#FFC94A' : clampWarn ? '#FF5A3B' : null,
    },
    intens: {
      angle: -1.35 + intensRamp * 3.55 + chromaInvasion * Math.cos(t * 25.0) * 0.55,
      activity: clamp(Math.max(intensRamp * 1.1, chromaInvasion * 0.88), 0, 1),
      warn: false,
      accentHex: useChroma ? '#FF3E9D' : intensRamp > 0.08 ? '#A6FFD0' : null,
    },
    timeDiv: {
      angle: -1.1 + sTime1.delta + sTime2.delta + revAngle + jitterTime,
      activity: clamp(Math.max(sTime1.glow, sTime2.glow, glitch2B * 0.88, revSweep * 0.95, chromaInvasion * 0.92), 0, 1),
      warn: glitch2B > 0.25,
      accentHex: useChroma ? '#FFC94A' : revSweep > 0.12 ? '#60E8FF' : clampWarn ? '#FF5A3B' : null,
    },
    phase: {
      angle: -0.7 + sPh1.delta + sPh2.delta + sPh3.delta + sPh4.delta + sPh5.delta + sPh6.delta + jitterPhase,
      activity: clamp(
        Math.max(
          sPh1.glow,
          sPh2.glow,
          sPh3.glow,
          sPh4.glow,
          sPh5.glow,
          sPh6.glow,
          glitch2B * 0.98,
          dizzySpin * 0.92,
          chromaInvasion * 0.96
        ),
        0,
        1
      ),
      warn: glitch2B > 0.2,
      accentHex: useChroma ? '#FFC94A' : dizzySpin > 0.15 ? '#7CFFB8' : clampWarn ? '#FF5A3B' : null,
    },
  };
}

/**
 * 绘制深夜空荡实验室内墙、远景仪器架剪影与工作台桌面
 */
function drawMidnightRoomAndDesk(ctx, w, h, t, beat, lighting) {
  const { warmSpill = 0, beamPower = 0.85, phosphorFlood = 0, chromaSpill = 0, lampFlicker = 1 } = lighting;
  const coldMod = clamp((1 - warmSpill * 0.78) * lampFlicker, 0.12, 1);

  // 1. 深夜哑光深靛室景基底
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0.0, '#03050B');
  wallGrad.addColorStop(0.55, '#060A15');
  wallGrad.addColorStop(0.70, '#080D1B');
  wallGrad.addColorStop(1.0, '#04060D');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-320, -240, w + 640, h + 480);

  // 48.3–51.9s 致盲磷光过驱室景反照（从示波器屏幕向外漫射苍翠炽白光潮，短暂压过冷蓝台灯！）
  if (phosphorFlood > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const wallFlood = ctx.createRadialGradient(855, 530, 60, 880, 540, 1020);
    wallFlood.addColorStop(0.0, rgba('#D8FFEB', 0.34 * phosphorFlood));
    wallFlood.addColorStop(0.38, rgba('#3BFF98', 0.16 * phosphorFlood));
    wallFlood.addColorStop(0.75, rgba('#19A85E', 0.055 * phosphorFlood));
    wallFlood.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wallFlood;
    ctx.fillRect(-260, -200, w + 520, h + 380);
    ctx.restore();
  }

  // 2. 极克制远景实验室墙板缝与静音设备架轮廓（不抢夺前景视觉主导权）
  ctx.save();
  ctx.strokeStyle = rgba('#5D84BC', 0.055 * coldMod);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 180; x <= 1820; x += 260) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 708);
  }
  ctx.moveTo(0, 220);
  ctx.lineTo(w, 220);
  ctx.moveTo(0, 515);
  ctx.lineTo(w, 515);
  ctx.stroke();

  // 远景右侧空置实验架剪影
  ctx.fillStyle = rgba('#040710', 0.82);
  ctx.fillRect(1560, 140, 320, 568);
  ctx.strokeStyle = rgba('#4E73A8', 0.08 * lampFlicker);
  ctx.strokeRect(1560, 140, 320, 568);
  for (let sy = 250; sy <= 590; sy += 110) {
    ctx.beginPath();
    ctx.moveTo(1560, sy);
    ctx.lineTo(1880, sy);
    ctx.stroke();
  }
  // 远景待机电源极微弱休眠指示点
  ctx.fillStyle = rgba('#FF5A4E', 0.28 * (0.65 + 0.35 * Math.sin(t * 1.4)));
  ctx.beginPath();
  ctx.arc(1602, 202, 2.4, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 3. 斜面工作台台面（y = 708 起向前倾展）
  const deskY = 708;
  const deskGrad = ctx.createLinearGradient(0, deskY, 0, h + 160);
  deskGrad.addColorStop(0.0, '#0D1322');
  deskGrad.addColorStop(0.18, '#090E1A');
  deskGrad.addColorStop(0.72, '#060912');
  deskGrad.addColorStop(1.0, '#03050A');
  ctx.fillStyle = deskGrad;
  ctx.fillRect(-320, deskY, w + 640, h - deskY + 260);

  // 工作台后缘锐利冷光高光边线（受台灯照射区域最亮，过驱时染翠白光缘）
  const edgeGrad = ctx.createLinearGradient(120, deskY, 1780, deskY);
  edgeGrad.addColorStop(0.0, rgba('#6DA4E8', 0.06 * lampFlicker));
  edgeGrad.addColorStop(0.24, rgba(phosphorFlood > 0.3 ? '#B4FFD8' : '#9EC9FF', (0.32 * coldMod + phosphorFlood * 0.24)));
  edgeGrad.addColorStop(0.55, rgba(phosphorFlood > 0.3 ? '#88FFBF' : '#7FB4F2', (0.18 * coldMod + phosphorFlood * 0.28)));
  edgeGrad.addColorStop(1.0, rgba('#4A6E9E', 0.04 * lampFlicker));
  ctx.strokeStyle = edgeGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-120, deskY);
  ctx.lineTo(w + 120, deskY);
  ctx.stroke();

  // 4. 防静电深蓝灰 ESD 桌面工作垫 + 透视细网格（仅冷台灯光锥落点清晰可见）
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(310, 738);
  ctx.lineTo(1640, 738);
  ctx.lineTo(1780, 1026);
  ctx.lineTo(190, 1026);
  ctx.closePath();
  ctx.fillStyle = '#070C17';
  ctx.fill();
  ctx.strokeStyle = rgba(phosphorFlood > 0.35 ? '#7CFFB8' : '#7EB2F0', 0.14 * coldMod + phosphorFlood * 0.14);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.clip();
  // 透视细网格
  ctx.strokeStyle = rgba(phosphorFlood > 0.35 ? '#66FFA8' : '#82B6F2', 0.075 * coldMod + phosphorFlood * 0.08);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const tx = lerp(310, 1640, u);
    const bx = lerp(190, 1780, u);
    ctx.moveTo(tx, 738);
    ctx.lineTo(bx, 1026);
  }
  for (let j = 1; j <= 6; j++) {
    const v = j / 7;
    const py = lerp(738, 1026, v * v * 0.4 + v * 0.6);
    ctx.moveTo(190, py);
    ctx.lineTo(1780, py);
  }
  ctx.stroke();
  ctx.restore();

  // 5. 示波器底部柔和投射阴影
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(1040, 822, 120, 1040, 830, 620);
  shadowGrad.addColorStop(0.0, 'rgba(2, 3, 7, 0.88)');
  shadowGrad.addColorStop(0.65, 'rgba(2, 4, 9, 0.48)');
  shadowGrad.addColorStop(1.0, 'rgba(2, 4, 9, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(1045, 830, 560, 88, -0.04, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 6. 冷色台灯光斑落桌 + 翠绿荧光屏桌面反光 + 致盲翠白泛光 + 异色洋红琥珀溢光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 台灯冷蓝光池（受 52.4–55.2s 电压骤降闪烁调制）
  const coldAlpha = clamp((1 - warmSpill * 0.78) * lampFlicker * (1 - phosphorFlood * 0.35), 0.1, 1);
  const lampPool = ctx.createRadialGradient(540, 830, 20, 640, 860, 580);
  lampPool.addColorStop(0.0, rgba('#9EC9FF', 0.16 * coldAlpha));
  lampPool.addColorStop(0.45, rgba('#6DA5EE', 0.065 * coldAlpha));
  lampPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lampPool;
  ctx.fillRect(100, 708, 1300, 380);

  // 翠绿磷光屏幕前缘反光（随波形亮度呼吸，被异色入侵与暖光平滑接替）
  const greenBounce = (1 - warmSpill) * (1 - chromaSpill * 0.72) * clamp(beamPower, 0.15, 1.2);
  if (greenBounce > 0.02) {
    const gPool = ctx.createRadialGradient(845, 818, 12, 845, 848, 390);
    gPool.addColorStop(0.0, rgba('#2BFF7A', 0.13 * greenBounce));
    gPool.addColorStop(0.45, rgba('#19B85B', 0.055 * greenBounce));
    gPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gPool;
    ctx.fillRect(420, 720, 860, 340);
  }

  // 48.3–51.9s 致盲级翡翠白磷光桌面泛滥（控制范围于桌面中上区，确保底部歌词锐利可读）
  if (phosphorFlood > 0.01) {
    const floodPool = ctx.createRadialGradient(855, 792, 24, 865, 820, 620);
    floodPool.addColorStop(0.0, rgba('#E8FFF4', 0.42 * phosphorFlood));
    floodPool.addColorStop(0.32, rgba('#52FFA4', 0.24 * phosphorFlood));
    floodPool.addColorStop(0.68, rgba('#1FD872', 0.09 * phosphorFlood));
    floodPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floodPool;
    ctx.fillRect(160, 708, 1460, 290);
  }

  // 55.6–59.35s 异色入侵桌面反光（紫罗兰 + 洋红 + 暖金双频交错漫射）
  if (chromaSpill > 0.01) {
    const cPoolL = ctx.createRadialGradient(780, 816, 16, 780, 842, 460);
    cPoolL.addColorStop(0.0, rgba('#FF3E9D', 0.22 * chromaSpill));
    cPoolL.addColorStop(0.45, rgba('#9B5CFF', 0.11 * chromaSpill));
    cPoolL.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cPoolL;
    ctx.fillRect(280, 708, 1020, 340);

    const cPoolR = ctx.createRadialGradient(940, 816, 16, 940, 842, 460);
    cPoolR.addColorStop(0.0, rgba('#FFC94A', 0.20 * chromaSpill));
    cPoolR.addColorStop(0.45, rgba('#FF6E98', 0.09 * chromaSpill));
    cPoolR.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cPoolR;
    ctx.fillRect(420, 708, 1060, 340);
  }

  // 59.35s+ 屏内炽暖琥珀洋红光反照桌面
  if (warmSpill > 0.01) {
    const wPool = ctx.createRadialGradient(880, 815, 18, 880, 840, 520);
    wPool.addColorStop(0.0, rgba('#FFB85C', 0.24 * warmSpill));
    wPool.addColorStop(0.42, rgba('#FF4E9E', 0.13 * warmSpill));
    wPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wPool;
    ctx.fillRect(340, 708, 1120, 380);
  }
  ctx.restore();

  // 7. 桌面左端静默未动过的冷咖啡杯（无手、无热气，强化“所有人都已离开的凌晨三点实验室”）
  drawSolitaryCoffeeMug(ctx, 248, 792, lighting);
}

/**
 * 孤独冷咖啡杯剪影（矢量赛璐珞风格 + 台灯冷边高光 + 磷光过驱反光）
 */
function drawSolitaryCoffeeMug(ctx, x, y, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, lampFlicker = 1 } = lighting;
  const coldMod = clamp((1 - warmSpill * 0.5) * lampFlicker, 0.16, 1);
  const rimCol = phosphorFlood > 0.35 ? '#B2FFD6' : '#A8D4FF';
  const rimAlpha = clamp(0.44 * coldMod + phosphorFlood * 0.32, 0.1, 0.82);

  ctx.save();
  ctx.translate(x, y);

  // 向左拉长的冷光投射阴影
  ctx.fillStyle = 'rgba(2, 4, 9, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-42, 44, 66, 15, -0.08, 0, TAU);
  ctx.fill();

  // 杯柄（右侧受台灯微照）
  ctx.strokeStyle = '#182236';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(30, 8, 16, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.78);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(30, 8, 19.5, -Math.PI * 0.42, Math.PI * 0.32);
  ctx.stroke();

  // 哑光深灰陶瓷杯身
  const mugGrad = ctx.createLinearGradient(-30, -34, 34, 44);
  mugGrad.addColorStop(0.0, '#0C111D');
  mugGrad.addColorStop(0.68, '#141D2E');
  mugGrad.addColorStop(1.0, '#22314A');
  ctx.fillStyle = mugGrad;
  ctx.beginPath();
  ctx.moveTo(-29, -32);
  ctx.lineTo(-26, 38);
  ctx.quadraticCurveTo(0, 48, 26, 38);
  ctx.lineTo(29, -32);
  ctx.closePath();
  ctx.fill();

  // 杯口与沉静深色冷咖啡液面
  ctx.fillStyle = '#162033';
  ctx.beginPath();
  ctx.ellipse(0, -32, 29, 8.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#070A10';
  ctx.beginPath();
  ctx.ellipse(0, -30.5, 24, 6.2, 0, 0, TAU);
  ctx.fill();

  // 杯缘与右侧锐利冷蓝/磷光反光高光丝
  ctx.strokeStyle = rgba(rimCol, rimAlpha);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, -32, 29, 8.5, 0, -Math.PI * 0.32, Math.PI * 0.32);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(27.5, -28);
  ctx.lineTo(25, 34);
  ctx.stroke();

  ctx.restore();
}

/**
 * 绘制悬垂至台面边缘的 2 根同轴 BNC 探头电缆
 */
function drawDrapedCoaxCables(ctx, scopeTransform, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, lampFlicker = 1 } = lighting;
  const coldMod = clamp((1 - warmSpill * 0.45) * lampFlicker, 0.16, 1);
  const toWorld = (lx, ly) => ({
    x: scopeTransform.cx + lx * COS_T - ly * SIN_T,
    y: scopeTransform.cy + lx * SIN_T + ly * COS_T,
  });

  const p1 = toWorld(252, 256); // CH1 X BNC jack
  const p2 = toWorld(322, 256); // CH2 Y BNC jack

  const rimHex = phosphorFlood > 0.35 ? '#96FFC8' : '#7CB4F0';
  const cables = [
    {
      start: p1,
      c1: { x: p1.x - 10, y: p1.y + 115 },
      c2: { x: p1.x - 190, y: 920 },
      end: { x: p1.x - 245, y: 1120 },
      rim: rgba(rimHex, 0.28 * coldMod + phosphorFlood * 0.22),
    },
    {
      start: p2,
      c1: { x: p2.x + 28, y: p2.y + 125 },
      c2: { x: p2.x + 170, y: 905 },
      end: { x: p2.x + 260, y: 1120 },
      rim: rgba(rimHex, 0.22 * coldMod + phosphorFlood * 0.18),
    },
  ];

  ctx.save();
  ctx.lineCap = 'round';
  for (const cb of cables) {
    // 桌面投影
    ctx.strokeStyle = 'rgba(2, 3, 7, 0.72)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cb.start.x + 6, cb.start.y + 12);
    ctx.bezierCurveTo(cb.c1.x + 8, cb.c1.y + 14, cb.c2.x + 10, cb.c2.y + 12, cb.end.x + 8, cb.end.y + 8);
    ctx.stroke();

    // 哑光橡胶线缆主体
    ctx.strokeStyle = '#0D1320';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(cb.start.x, cb.start.y);
    ctx.bezierCurveTo(cb.c1.x, cb.c1.y, cb.c2.x, cb.c2.y, cb.end.x, cb.end.y);
    ctx.stroke();

    // 线缆顶部受台灯照射细微高光丝
    ctx.strokeStyle = cb.rim;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cb.start.x - 1.5, cb.start.y - 1.2);
    ctx.bezierCurveTo(cb.c1.x - 1.5, cb.c1.y - 1.5, cb.c2.x - 1.5, cb.c2.y - 1.8, cb.end.x - 1.5, cb.end.y - 1.8);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制建筑师长臂折叠台灯（左上方优雅探向示波器）+ 体积冷光锥 + 48 颗光锥内悬浮微尘
 */
function drawArchitectDeskLamp(ctx, t, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, lampFlicker = 1 } = lighting;
  const coldStrength = clamp((1 - warmSpill * 0.72) * lampFlicker, 0.14, 1);
  // 紧贴曲面 CRT 玻璃的起止两段 (29.74–30.55s 交接 & 57.25–58.35s 推进贴屏) 柔和收起外部光锥，避免斜切全屏玻璃
  const coneEnvelope = smoothstep(29.88, 30.55, t) * (1 - smoothstep(57.25, 58.35, t));
  const coneStrength = coldStrength * coneEnvelope * (1 - phosphorFlood * 0.42);

  // 台灯机械关节关键点（桌面左侧夹具 -> 下臂 -> 肘部枢轴 -> 上臂 -> 倾斜灯罩）
  const base = { x: 112, y: 742 };
  const elbow = { x: 138, y: 294 };
  const wrist = { x: 382, y: 156 };
  const shadeCenter = { x: 432, y: 204 };
  const shadeAngle = 0.72; // 指向右下角示波器顶缘与旋钮面板

  // 1. 先绘制体积冷光锥（位于灯罩下口与示波器前景上方，营造深邃午夜氛围）
  const cosA = Math.cos(shadeAngle);
  const sinA = Math.sin(shadeAngle);
  // 灯罩开口两端点（法线方向偏移）
  const mouthCx = shadeCenter.x + cosA * 38;
  const mouthCy = shadeCenter.y + sinA * 38;
  const perpX = -sinA;
  const perpY = cosA;
  const mouthHalf = 46;

  const pL0 = { x: mouthCx + perpX * mouthHalf, y: mouthCy + perpY * mouthHalf };
  const pR0 = { x: mouthCx - perpX * mouthHalf, y: mouthCy - perpY * mouthHalf };

  // 光锥落点远端（覆盖桌面与示波器上边缘）
  const coneLen = 980;
  const farHalf = 420;
  const farCx = mouthCx + cosA * coneLen;
  const farCy = mouthCy + sinA * coneLen;
  const pL1 = { x: farCx + perpX * farHalf, y: farCy + perpY * farHalf };
  const pR1 = { x: farCx - perpX * farHalf, y: farCy - perpY * farHalf };

  if (coneStrength > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 外层柔和冷蓝体积光束
    const coneGrad = ctx.createLinearGradient(mouthCx, mouthCy, farCx, farCy);
    coneGrad.addColorStop(0.0, rgba('#B8DCFF', 0.24 * coneStrength));
    coneGrad.addColorStop(0.22, rgba('#8EC2FF', 0.125 * coneStrength));
    coneGrad.addColorStop(0.58, rgba('#6DA4EC', 0.048 * coneStrength));
    coneGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(pL0.x, pL0.y);
    ctx.lineTo(pL1.x, pL1.y);
    ctx.lineTo(pR1.x, pR1.y);
    ctx.lineTo(pR0.x, pR0.y);
    ctx.closePath();
    ctx.fill();

    // 核心聚焦亮束（增强灯罩出光口立体感）
    const coreGrad = ctx.createLinearGradient(mouthCx, mouthCy, mouthCx + cosA * 460, mouthCy + sinA * 460);
    coreGrad.addColorStop(0.0, rgba('#DFF0FF', 0.28 * coneStrength));
    coreGrad.addColorStop(0.35, rgba('#A6D1FF', 0.08 * coneStrength));
    coreGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(mouthCx + perpX * 26, mouthCy + perpY * 26);
    ctx.lineTo(mouthCx + cosA * 480 + perpX * 165, mouthCy + sinA * 480 + perpY * 165);
    ctx.lineTo(mouthCx + cosA * 480 - perpX * 165, mouthCy + sinA * 480 - perpY * 165);
    ctx.lineTo(mouthCx - perpX * 26, mouthCy - perpY * 26);
    ctx.closePath();
    ctx.fill();

    // 2. 光锥内部 ~48 颗确定性缓慢漂浮冷微尘（严格裁剪于光锥之内）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pL0.x, pL0.y);
    ctx.lineTo(pL1.x, pL1.y);
    ctx.lineTo(pR1.x, pR1.y);
    ctx.lineTo(pR0.x, pR0.y);
    ctx.closePath();
    ctx.clip();

    for (let i = 0; i < DUST_COUNT; i++) {
      // u 沿光束轴向缓慢下沉/对流，v 在宽度方向微幅正弦漂移
      const vPos = (DUST_V[i] + t * DUST_SPEED[i] * 0.65) % 1;
      const uPos = clamp(DUST_U[i] + Math.sin(t * 0.55 + DUST_PHASE[i]) * 0.06, 0.05, 0.95);
      const leftX = lerp(pL0.x, pL1.x, vPos);
      const leftY = lerp(pL0.y, pL1.y, vPos);
      const rightX = lerp(pR0.x, pR1.x, vPos);
      const rightY = lerp(pR0.y, pR1.y, vPos);
      const mx = lerp(leftX, rightX, uPos);
      const my = lerp(leftY, rightY, uPos);

      const edgeSoft = Math.sin(uPos * Math.PI) * (1 - vPos * 0.68);
      const twinkle = 0.55 + 0.45 * Math.sin(t * 1.9 + DUST_PHASE[i] * 2.0);
      const ma = edgeSoft * twinkle * 0.58 * coneStrength;
      if (ma < 0.02) continue;

      ctx.fillStyle = rgba('#D4ECFF', ma);
      ctx.beginPath();
      ctx.arc(mx, my, DUST_R[i], 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  // 3. 绘制台灯机械矢量骨架（赛璐珞暗蓝哑光金属 + 锐利冷高光描边）
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 桌边金属底座夹具
  ctx.fillStyle = '#0D1320';
  ctx.strokeStyle = rgba('#78AEEC', 0.36 * coldStrength);
  ctx.lineWidth = 1.3;
  traceRoundedRect(ctx, base.x - 38, base.y - 14, 76, 28, 6);
  ctx.fill();
  ctx.stroke();

  // 下部双平行连杆（建筑师弹簧台灯经典剪影）
  const drawStrut = (a, b, offsetPx, widthPx) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * offsetPx;
    const ny = (dx / len) * offsetPx;
    ctx.strokeStyle = '#121A2A';
    ctx.lineWidth = widthPx;
    ctx.beginPath();
    ctx.moveTo(a.x + nx, a.y + ny);
    ctx.lineTo(b.x + nx, b.y + ny);
    ctx.stroke();
    ctx.strokeStyle = rgba('#8AC0FF', 0.34 * coldStrength);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(a.x + nx + 1.5, a.y + ny);
    ctx.lineTo(b.x + nx + 1.5, b.y + ny);
    ctx.stroke();
  };

  drawStrut(base, elbow, -8, 6.5);
  drawStrut(base, elbow, 8, 6.5);
  // 下臂外侧微细张力弹簧线
  ctx.strokeStyle = rgba('#6D9CD6', 0.25 * coldStrength);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(base.x + 18, base.y - 38);
  ctx.lineTo(elbow.x + 16, elbow.y + 185);
  ctx.stroke();

  // 上臂双杆
  drawStrut(elbow, wrist, -6, 6);
  drawStrut(elbow, wrist, 6, 5);
  // 腕部支架延伸至灯罩顶颈
  drawStrut(wrist, { x: shadeCenter.x - cosA * 46, y: shadeCenter.y - sinA * 46 }, 0, 7);

  // 3 枚机加工枢轴螺栓
  for (const jt of [base, elbow, wrist]) {
    ctx.fillStyle = '#141E30';
    ctx.beginPath();
    ctx.arc(jt.x, jt.y, 13.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#92C5FF', 0.48 * coldStrength);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#263856';
    ctx.beginPath();
    ctx.arc(jt.x, jt.y, 5, 0, TAU);
    ctx.fill();
  }

  // 4. 倾斜锥形台灯罩 + 内嵌冰蓝微炽灯口
  ctx.save();
  ctx.translate(shadeCenter.x, shadeCenter.y);
  ctx.rotate(shadeAngle);

  // 灯罩后颈散热筒
  ctx.fillStyle = '#101828';
  ctx.strokeStyle = rgba('#82B8F8', 0.42 * coldStrength);
  ctx.lineWidth = 1.3;
  traceRoundedRect(ctx, -56, -15, 28, 30, 6);
  ctx.fill();
  ctx.stroke();

  // 锥形灯罩本体
  const shadeGrad = ctx.createLinearGradient(-32, -48, 42, 48);
  shadeGrad.addColorStop(0.0, '#1C283E');
  shadeGrad.addColorStop(0.45, '#11192A');
  shadeGrad.addColorStop(1.0, '#090E18');
  ctx.fillStyle = shadeGrad;
  ctx.beginPath();
  ctx.moveTo(-30, -16);
  ctx.quadraticCurveTo(0, -34, 38, -48);
  ctx.lineTo(38, 48);
  ctx.quadraticCurveTo(0, 34, -30, 16);
  ctx.closePath();
  ctx.fill();

  // 灯罩上缘锐利高光轮廓
  ctx.strokeStyle = rgba('#A8D4FF', 0.56 * coldStrength);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-29, -16);
  ctx.quadraticCurveTo(0, -34, 38, -48);
  ctx.stroke();

  // 灯罩发光口椭圆（冰蓝微白内壁 + 灯丝亮核）
  ctx.fillStyle = rgba('#CFE8FF', 0.90 * coldStrength);
  ctx.beginPath();
  ctx.ellipse(38, 0, 10, 46, 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  stampGlow(ctx, 36, 0, 48, '#9EC9FF', 0.52 * coldStrength, true);
  stampGlow(ctx, 34, 0, 18, '#E2F3FF', 0.85 * coldStrength, false);
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

/**
 * 绘制单个全自动机加工旋钮（零人手，自旋转带刻线与激活态微光环）
 */
function drawRotaryEncoderKnob(ctx, x, y, radius, label, stateObj) {
  const { angle, activity, warn, accentHex } = stateObj;
  const activeHex = accentHex || (warn ? '#FFB03B' : '#3CF2FF');

  ctx.save();
  ctx.translate(x, y);

  // 旋钮外圈 18 道精细刻度丝印
  ctx.strokeStyle = rgba('#7B9CC8', 0.34);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = lerp(-Math.PI * 1.22, Math.PI * 0.22, i / 14);
    const r0 = radius + 4.5;
    const r1 = radius + (i % 7 === 0 ? 9.5 : 7.0);
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
  }
  ctx.stroke();

  // 自旋转激活发光环（旋钮自主转动时亮起柔和青/琥珀光晕）
  if (activity > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(activeHex, 0.72 * activity);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3.5, 0, TAU);
    ctx.stroke();
    stampGlow(ctx, 0, 0, radius * 1.65, activeHex, 0.28 * activity, true);
    ctx.restore();
  }

  // 凹陷暗槽阴影
  ctx.fillStyle = '#05070D';
  ctx.beginPath();
  ctx.arc(1.5, 2.5, radius + 1.5, 0, TAU);
  ctx.fill();

  // 机加工拉丝铝外倒角环
  const rimGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  rimGrad.addColorStop(0.0, '#4E6588');
  rimGrad.addColorStop(0.42, '#1D273B');
  rimGrad.addColorStop(1.0, '#0C111C');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();

  // 旋钮旋转帽体（滚花暗面 + 醒目纯白指针刻度）
  ctx.save();
  ctx.rotate(angle);

  ctx.fillStyle = '#111826';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, TAU);
  ctx.fill();

  // 细微滚花边沿齿感
  ctx.strokeStyle = rgba('#7B9DC8', 0.24);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let k = 0; k < 12; k++) {
    const ka = (k / 12) * TAU;
    ctx.moveTo(Math.cos(ka) * radius * 0.70, Math.sin(ka) * radius * 0.70);
    ctx.lineTo(Math.cos(ka) * radius * 0.80, Math.sin(ka) * radius * 0.80);
  }
  ctx.stroke();

  // 醒目纯白指示指针刻线（让自主旋转在逐帧与动图中一目了然）
  ctx.strokeStyle = activity > 0.15 ? '#FFFFFF' : '#D6E8FF';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.14);
  ctx.lineTo(0, -radius * 0.76);
  ctx.stroke();

  // 指针顶端微小光珠
  ctx.fillStyle = activity > 0.15 ? activeHex : '#9EE8FF';
  ctx.beginPath();
  ctx.arc(0, -radius * 0.76, 2.1, 0, TAU);
  ctx.fill();

  ctx.restore();

  // 旋钮下方清晰等宽标签 (>= 10px)
  ctx.font = `600 10.5px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = activity > 0.2 ? rgba(activeHex, 0.92) : rgba('#A6C0E4', 0.68);
  ctx.fillText(label, 0, radius + 12);

  ctx.restore();
}

/**
 * 绘制带背光 LED 的实体硬件按键
 */
function drawHardwareButton(ctx, x, y, w, h, label, ledColor, lit = 1) {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, 4);
  ctx.fillStyle = lit > 0.2 ? '#152033' : '#0E1421';
  ctx.fill();
  ctx.strokeStyle = lit > 0.2 ? rgba(ledColor, 0.68 * lit) : rgba('#465D82', 0.42);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 按键左端微亮 LED 灯珠
  const lx = x + 9;
  const ly = y + h * 0.5;
  ctx.fillStyle = lit > 0.1 ? rgba(ledColor, 0.92 * lit) : '#1D293B';
  ctx.beginPath();
  ctx.arc(lx, ly, 3.0, 0, TAU);
  ctx.fill();

  if (lit > 0.25) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, lx, ly, 12, ledColor, 0.45 * lit, true);
    ctx.restore();
  }

  ctx.font = `600 10px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = lit > 0.2 ? rgba('#E8F3FF', 0.88) : rgba('#7F97BA', 0.62);
  ctx.fillText(label, x + w * 0.5 + 4, ly + 0.5);
  ctx.restore();
}

/**
 * 绘制底排金属卡口 BNC 同轴输入端口
 */
function drawBncPort(ctx, x, y, label, plugged = false) {
  ctx.save();
  ctx.translate(x, y);

  // 凹槽外环
  ctx.fillStyle = '#060911';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.fill();

  // 镀铬卡口金属圈
  const metalGrad = ctx.createLinearGradient(-13, -13, 13, 13);
  metalGrad.addColorStop(0.0, '#A8C2E0');
  metalGrad.addColorStop(0.5, '#4A5D7A');
  metalGrad.addColorStop(1.0, '#1C2638');
  ctx.fillStyle = metalGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, TAU);
  ctx.fill();

  // 两侧卡口锁销
  ctx.fillStyle = '#B8CFE8';
  ctx.fillRect(-15.5, -2, 3, 4);
  ctx.fillRect(12.5, -2, 3, 4);

  // 中心绝缘介质环与插针
  ctx.fillStyle = plugged ? '#111826' : '#080C15';
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, TAU);
  ctx.fill();

  if (plugged) {
    // 已插入橡胶同轴探头尾套
    ctx.fillStyle = '#182336';
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#7FB4F0', 0.42);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#D9B15F';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, TAU);
    ctx.fill();
  }

  ctx.font = `600 10px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = rgba('#9AB6DB', 0.72);
  ctx.fillText(label, 0, -21);
  ctx.restore();
}

/**
 * 绘制自切换背光 AC / DC 耦合翘板按键（44.62s 自主机械咔嗒切至 DC 琥珀发光 + 闪晕）
 */
function drawAcDcCouplingSwitch(ctx, x, y, w, h, t) {
  const isDc = t >= 44.62;
  const snapFlash = t >= 44.62 && t <= 45.18 ? Math.sin(clamp((t - 44.62) / 0.56, 0, 1) * Math.PI) : 0;
  const halfW = w * 0.5;

  ctx.save();
  // 外壳凹槽
  traceRoundedRect(ctx, x, y, w, h, 5);
  ctx.fillStyle = '#0A0F1A';
  ctx.fill();
  ctx.strokeStyle = rgba(isDc ? '#FFB03B' : '#3CF2FF', 0.56 + snapFlash * 0.42);
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 左半 AC 胶囊 / 右半 DC 胶囊
  const activeX = isDc ? x + halfW + 1.5 : x + 1.5;
  const activeW = halfW - 3;
  const activeCol = isDc ? '#FFB03B' : '#3CF2FF';

  traceRoundedRect(ctx, activeX, y + 2, activeW, h - 4, 3.5);
  ctx.fillStyle = rgba(activeCol, 0.24 + snapFlash * 0.36);
  ctx.fill();
  ctx.strokeStyle = rgba(activeCol, 0.88);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // 44.62–45.15s 机械自主咔嗒切换瞬间发光晕环
  if (snapFlash > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, activeX + activeW * 0.5, y + h * 0.5, 28, '#FFB03B', 0.72 * snapFlash, true);
    ctx.restore();
  }

  // 中央分隔刻线
  ctx.strokeStyle = rgba('#536B94', 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + halfW, y + 3);
  ctx.lineTo(x + halfW, y + h - 3);
  ctx.stroke();

  // AC / DC 清晰等宽标签
  ctx.font = `700 10px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDc ? rgba('#6A80A4', 0.52) : '#E6FAFF';
  ctx.fillText('AC', x + halfW * 0.5, y + h * 0.5 + 0.5);
  ctx.fillStyle = isDc ? '#FFF3D6' : rgba('#6A80A4', 0.52);
  ctx.fillText('DC', x + halfW * 1.5, y + h * 0.5 + 0.5);

  ctx.restore();
}

/**
 * 绘制右侧全自动仪器控制面板（含 6 枚自旋转旋钮、AC/DC 自切换耦合键与 4 个 BNC 端口）
 */
function drawControlPanel(ctx, t, beat, knobs, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, chromaSpill = 0 } = lighting;
  const px = 204;
  const py = -262;
  const pw = 282;
  const ph = 524;

  // 控制区沉入面板底板
  traceRoundedRect(ctx, px, py, pw, ph, 10);
  ctx.fillStyle = '#090D17';
  ctx.fill();
  ctx.strokeStyle = rgba('#3A527A', 0.42);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // 分区丝印分隔线与大纲标题
  ctx.strokeStyle = rgba('#3A537C', 0.34);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 14, -142);
  ctx.lineTo(px + pw - 14, -142);
  ctx.moveTo(px + 14, 14);
  ctx.lineTo(px + pw - 14, 14);
  ctx.moveTo(px + 14, 174);
  ctx.lineTo(px + pw - 14, 174);
  ctx.stroke();

  ctx.font = `600 10.5px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = rgba('#82A4D4', 0.66);
  ctx.fillText('ACQUIRE // TRIGGER', px + 16, py + 12);
  ctx.fillText('VERTICAL  CH1 / INT / CH2', px + 16, -132);
  ctx.fillText('HORIZONTAL // XY PHASE', px + 16, 24);
  ctx.fillText('INPUT  1MΩ // 18pF', px + 16, 184);

  // 硬件指示按键状态
  const powered = smoothstep(29.82, 30.18, t);
  const unlockMode = (t >= 39.78 && t < 44.62) || (t >= 55.60 && t < 59.00);
  const clampMode = t >= 43.25 && t < 44.62;
  const unlockFlicker = unlockMode ? 0.45 + 0.55 * Math.abs(Math.sin(t * 28.0 + (beat?.pulse || 0) * 4)) : 0;
  const trigPulse = clamp(0.65 + (beat?.pulse || 0) * 0.35, 0, 1);

  drawHardwareButton(ctx, px + 16, py + 34, 82, 26, 'RUN/STOP', '#38F59A', powered);
  const isYtPhase = (t >= 37.2 && t < 39.8) || (t >= 44.51 && t < 48.30) || (t >= 51.90 && t < 55.60);
  drawHardwareButton(ctx, px + 106, py + 34, 78, 26, 'XY MODE', '#3CF2FF', powered * (isYtPhase ? 0.45 : 1.0));
  drawHardwareButton(
    ctx,
    px + 16,
    py + 68,
    82,
    26,
    clampMode ? 'CLIP' : unlockMode ? 'UNLOCK' : "TRIG'D",
    clampMode ? '#FF5238' : unlockMode ? '#FFB03B' : '#38F59A',
    unlockMode ? unlockFlicker : powered * trigPulse
  );
  // 新增背光 AC / DC 耦合翘板切换键（44.62s 自主机械咔嗒从 AC 蓝光切至 DC 琥珀光）
  drawAcDcCouplingSwitch(ctx, px + 106, py + 68, 78, 26, t);

  // 6 枚全自动机械旋钮（中置新增微型 INTENS 旋钮，48.30–51.85s 顺时针狂转至 MAX）
  drawRotaryEncoderKnob(ctx, px + 232, py + 66, 25, 'TRIG LVL', knobs.trig);
  drawRotaryEncoderKnob(ctx, px + 64, -72, 26.5, 'CH1 V/DIV', knobs.ch1);
  drawRotaryEncoderKnob(ctx, px + 141, -76, 17.5, 'INTENS', knobs.intens);
  drawRotaryEncoderKnob(ctx, px + 218, -72, 26.5, 'CH2 V/DIV', knobs.ch2);
  drawRotaryEncoderKnob(ctx, px + 76, 92, 31, 'TIME/DIV', knobs.timeDiv);
  drawRotaryEncoderKnob(ctx, px + 206, 92, 26, 'PHASE', knobs.phase);

  // 竖排 CH1 / CH2 通道启用小按键（55.6s+ 染为洋红 CH1 / 暖金 CH2！）
  const ch1Col = t >= 55.60 ? '#FF3E9D' : '#38F59A';
  const ch2Col = t >= 55.60 ? '#FFC94A' : '#3CF2FF';
  drawHardwareButton(ctx, px + 34, -16, 72, 20, 'CH1 ON', ch1Col, powered);
  drawHardwareButton(ctx, px + 176, -16, 72, 20, 'CH2 ON', ch2Col, powered);

  // 底部 4 个 BNC 同轴接口（CH1 X 与 CH2 Y 已接入悬垂电缆）
  const bncY = 232;
  drawBncPort(ctx, px + 48, bncY, 'CH1 X', true);
  drawBncPort(ctx, px + 118, bncY, 'CH2 Y', true);
  drawBncPort(ctx, px + 184, bncY, 'CH3', false);
  drawBncPort(ctx, px + 244, bncY, 'EXT', false);

  // 屏幕过驱翠白光 / 异色入侵紫金光 / 暖琥珀光侧映到控制面板左缘
  if (phosphorFlood > 0.02 || chromaSpill > 0.02 || warmSpill > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const spillCol =
      warmSpill > 0.3 ? '#FF9E5E' : chromaSpill > 0.15 ? '#FF52A8' : '#7CFFC0';
    const spillA =
      warmSpill > 0.3
        ? 0.18 * warmSpill
        : chromaSpill > 0.15
          ? 0.18 * chromaSpill
          : 0.26 * phosphorFlood;
    const wEdge = ctx.createLinearGradient(px, 0, px + 96, 0);
    wEdge.addColorStop(0, rgba(spillCol, spillA));
    wEdge.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wEdge;
    traceRoundedRect(ctx, px, py, 96, ph, 10);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * 绘制斜置台式示波器机箱 + 曲面 CRT 凹框 + 调用内部荧光屏绘制回调
 */
function drawOscilloscopeChassis(ctx, t, beat, knobs, lighting, drawScreenContent) {
  const { warmSpill = 0, beamPower = 0.85, phosphorFlood = 0, chromaSpill = 0, lampFlicker = 1 } = lighting;
  ctx.save();
  ctx.translate(SCOPE_CX, SCOPE_CY);
  ctx.rotate(SCOPE_TILT);

  const cw = 1020;
  const ch = 604;
  const hw = cw * 0.5;
  const hh = ch * 0.5;
  const coldStrength = clamp((1 - warmSpill * 0.72) * lampFlicker, 0.16, 1);

  // 1. 3/4 顶面与左侧机身立体斜坡外壳（赋予真实台式仪器厚度感）
  ctx.fillStyle = '#0D1320';
  ctx.beginPath();
  ctx.moveTo(-hw + 14, -hh);
  ctx.lineTo(-hw + 52, -hh - 34);
  ctx.lineTo(hw - 16, -hh - 34);
  ctx.lineTo(hw, -hh + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(phosphorFlood > 0.35 ? '#9EFFCA' : '#7EB6F5', 0.36 * coldStrength + phosphorFlood * 0.24);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 顶盖散热百叶窗细槽
  ctx.strokeStyle = rgba('#04070E', 0.9);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let vx = -360; vx <= 340; vx += 26) {
    ctx.moveTo(vx, -hh - 24);
    ctx.lineTo(vx + 14, -hh - 10);
  }
  ctx.stroke();

  // 机身底部橡胶支脚
  ctx.fillStyle = '#060911';
  traceRoundedRect(ctx, -hw + 66, hh - 4, 88, 22, 6);
  ctx.fill();
  traceRoundedRect(ctx, hw - 154, hh - 4, 88, 22, 6);
  ctx.fill();

  // 2. 前面板主壳体（深岩灰工业金属质感）
  const bodyGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  bodyGrad.addColorStop(0.0, '#182133');
  bodyGrad.addColorStop(0.35, '#101624');
  bodyGrad.addColorStop(1.0, '#090D16');
  traceRoundedRect(ctx, -hw, -hh, cw, ch, 18);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // 顶部受台灯冷光照射的锐利金属高光边线
  const rimGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  rimGrad.addColorStop(0.0, rgba(phosphorFlood > 0.35 ? '#C4FFE0' : '#AED7FF', 0.62 * coldStrength + phosphorFlood * 0.25));
  rimGrad.addColorStop(0.45, rgba('#5A82B8', 0.32 * coldStrength));
  rimGrad.addColorStop(1.0, rgba('#273752', 0.42));
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 四个机身内六角定位螺钉
  for (const [sx, sy] of [
    [-hw + 18, -hh + 18],
    [hw - 18, -hh + 18],
    [-hw + 18, hh - 18],
    [hw - 18, hh - 18],
  ]) {
    ctx.fillStyle = '#0B101B';
    ctx.beginPath();
    ctx.arc(sx, sy, 5.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#789AC8', 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 3. 左侧深凹曲面 CRT 遮光框与内斜壁
  const hoodX = CRT_LOCAL_X - CRT_W * 0.5 - 24;
  const hoodY = CRT_LOCAL_Y - CRT_H * 0.5 - 24;
  const hoodW = CRT_W + 48;
  const hoodH = CRT_H + 48;

  traceRoundedRect(ctx, hoodX, hoodY, hoodW, hoodH, 24);
  const hoodGrad = ctx.createLinearGradient(hoodX, hoodY, hoodX + hoodW, hoodY + hoodH);
  hoodGrad.addColorStop(0.0, '#070A12');
  hoodGrad.addColorStop(0.5, '#0D1320');
  hoodGrad.addColorStop(1.0, '#182235');
  ctx.fillStyle = hoodGrad;
  ctx.fill();
  ctx.strokeStyle = rgba('#6F9AD0', 0.28 * coldStrength);
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 内壁受屏幕发出的翠绿 / 过驱炽白 / 异色紫金 / 暖琥珀微光反照
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bezelBounceCol =
    warmSpill > 0.3
      ? '#FFA656'
      : chromaSpill > 0.15
        ? '#E85CFF'
        : phosphorFlood > 0.15
          ? '#B8FFDC'
          : '#2BFF7A';
  const bezelBounceA =
    warmSpill > 0.3
      ? 0.24 * warmSpill
      : chromaSpill > 0.15
        ? 0.24 * chromaSpill
        : phosphorFlood > 0.15
          ? 0.38 * phosphorFlood
          : 0.12 * clamp(beamPower, 0.2, 1);
  traceCurvedCrtPath(ctx, CRT_LOCAL_X, CRT_LOCAL_Y, CRT_W + 14, CRT_H + 14, 0.044, 34);
  ctx.strokeStyle = rgba(bezelBounceCol, bezelBounceA);
  ctx.lineWidth = phosphorFlood > 0.15 ? 14 : 8;
  ctx.stroke();

  // 异色入侵时右侧凹框附加金色互补光边
  if (chromaSpill > 0.15) {
    ctx.strokeStyle = rgba('#FFC94A', 0.18 * chromaSpill);
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  ctx.restore();

  // 屏幕下方克制仪器丝印型号铭文（冷硬工程风，绝非说明性文案）
  ctx.font = `600 10.5px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba('#85A6D4', 0.52);
  ctx.fillText('TEK-9400 // PHOSPHOR XY', hoodX + 10, hoodY + hoodH + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba('#6D8EB8', 0.44);
  ctx.fillText('BW 100MHz · 2.5GS/s', hoodX + hoodW - 10, hoodY + hoodH + 20);

  // 4. 右侧全自动控制面板
  drawControlPanel(ctx, t, beat, knobs, lighting);

  // 5. 曲面 CRT 玻璃视口裁剪区 -> 调用外部真实 XY 示波器内容渲染器
  ctx.save();
  traceCurvedCrtPath(ctx, CRT_LOCAL_X, CRT_LOCAL_Y, CRT_W, CRT_H, 0.042, 30);
  ctx.clip();

  if (typeof drawScreenContent === 'function') {
    drawScreenContent(ctx, {
      cx: CRT_LOCAL_X,
      cy: CRT_LOCAL_Y,
      x: CRT_LOCAL_X - CRT_W * 0.5,
      y: CRT_LOCAL_Y - CRT_H * 0.5,
      w: CRT_W,
      h: CRT_H,
    });
  }

  // 曲面玻璃冷台灯右上微反光弧 + 凹框边缘微阴影
  const glassSheen = ctx.createRadialGradient(
    CRT_LOCAL_X - CRT_W * 0.24,
    CRT_LOCAL_Y - CRT_H * 0.34,
    18,
    CRT_LOCAL_X - CRT_W * 0.12,
    CRT_LOCAL_Y - CRT_H * 0.20,
    CRT_W * 0.62
  );
  glassSheen.addColorStop(0.0, rgba('#B8DCFF', 0.10 * coldStrength));
  glassSheen.addColorStop(0.42, rgba('#7DB4F5', 0.03 * coldStrength));
  glassSheen.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glassSheen;
  ctx.fillRect(CRT_LOCAL_X - CRT_W * 0.55, CRT_LOCAL_Y - CRT_H * 0.55, CRT_W * 1.1, CRT_H * 1.1);

  ctx.restore();

  // CRT 玻璃边缘锐利收口暗线
  traceCurvedCrtPath(ctx, CRT_LOCAL_X, CRT_LOCAL_Y, CRT_W, CRT_H, 0.042, 30);
  ctx.strokeStyle = 'rgba(2, 4, 8, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 48.3–51.9s 致盲级 CRT 前向溢光（柔羽向外投射过凹框边缘，真实模拟过曝荧光管眩光）
  if (phosphorFlood > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glare = ctx.createRadialGradient(CRT_LOCAL_X, CRT_LOCAL_Y, 40, CRT_LOCAL_X, CRT_LOCAL_Y, CRT_W * 0.78);
    glare.addColorStop(0.0, rgba('#E6FFF3', 0.22 * phosphorFlood));
    glare.addColorStop(0.55, rgba('#52FFA8', 0.12 * phosphorFlood));
    glare.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glare;
    ctx.fillRect(CRT_LOCAL_X - CRT_W * 0.85, CRT_LOCAL_Y - CRT_H * 0.95, CRT_W * 1.7, CRT_H * 1.9);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * 顶层渲染入口：带无缝镜头变焦/平移/滚转的深夜孤寂实验台 + 全自动示波器
 */
export function renderLonelyWorkbench(ctx, state, opts = {}) {
  const { w, h, t, beat } = state;
  const {
    camFocusX = w * 0.5,
    camFocusY = h * 0.5,
    camZoom = 1.0,
    camRoll = 0.0,
    warmSpill = 0.0,
    beamPower = 0.85,
    phosphorFlood = 0.0,
    chromaSpill = 0.0,
    drawScreenContent = null,
  } = opts;

  const lampFlicker = computeLampBrownout(t);
  const lighting = { warmSpill, beamPower, phosphorFlood, chromaSpill, lampFlicker };
  const knobs = computeAutonomousKnobStates(t, beat);

  ctx.save();
  // 应用平滑无缝摄影机矩阵
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(camRoll);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-camFocusX, -camFocusY);

  // 1. 深夜实验室内景 + 工作台 + 防静电网格垫 + 孤寂冷咖啡杯
  drawMidnightRoomAndDesk(ctx, w, h, t, beat, lighting);

  // 2. 垂落桌前的同轴 BNC 电缆
  drawDrapedCoaxCables(ctx, { cx: SCOPE_CX, cy: SCOPE_CY }, lighting);

  // 3. 3/4 斜置台式示波器机箱 + 全自动自转旋钮 + 曲面 CRT 内容
  drawOscilloscopeChassis(ctx, t, beat, knobs, lighting, drawScreenContent);

  // 4. 左上方探出的建筑师折叠冷光台灯 + 体积光锥 + 光锥内漂浮微尘
  drawArchitectDeskLamp(ctx, t, lighting);

  ctx.restore();
}
