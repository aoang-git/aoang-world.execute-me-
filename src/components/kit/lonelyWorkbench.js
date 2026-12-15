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

// 统一世界坐标系几何基准（1920 x 1080 逻辑舞台，严格匹配 LiDAR 实验室桌面右半区水平布局）
const SCOPE_TILT = 0.0; // 水平摆正，与 lidar_room_1_normal.jpg 桌面实景完全统一
const SCOPE_CX = 890;
const SCOPE_CY = 524;
const CRT_LOCAL_X = -140;
const CRT_LOCAL_Y = -10;
const CRT_W = 602;
const CRT_H = 420;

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
  // 推镜终点略偏右以把深黑边框与右排绿灯按键纳入画面右缘，严丝合缝匹配新版示波器鱼眼图！
  bezelFocusX: SCOPE_CX + CRT_LOCAL_X + 64,
  bezelFocusY: SCOPE_CY + CRT_LOCAL_Y,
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

  // Stage 2C-4 (55.60–57.65s) 异色入侵：洋红与暖金交替环光；57.15–57.65s 随屏幕回归纯绿线稿而平滑退暗，避免右侧面板抢戏
  const silenceFreeze = smoothstep(58.92, 59.04, t) * (1 - smoothstep(59.34, 59.42, t));
  const chromaInvasion = smoothstep(55.60, 56.10, t) * (1 - smoothstep(57.15, 57.65, t)) * (1 - silenceFreeze);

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
  const sTrig3 = stepTwist(t, 46.68, 0.35, 0.68); // 精准踩在歌词唱出 "DC" (46.68s)

  const sCh1a = stepTwist(t, 33.52, 0.45, -1.18);
  const sCh1b = stepTwist(t, 37.20, 0.40, 0.78);
  const sCh1c = stepTwist(t, 41.05, 0.55, 1.05); // GAIN -> INF
  const sCh1d = stepTwist(t, 46.68, 0.38, -0.78); // AC -> DC 半波整流切入 (46.68s "DC")
  const sCh1e = stepTwist(t, 47.24, 0.46, 0.64); // RC 电容滤波拉平直流

  const sCh2a = stepTwist(t, 33.52, 0.45, 1.18);
  const sCh2b = stepTwist(t, 37.20, 0.40, -0.82);
  const sCh2c = stepTwist(t, 41.05, 0.55, -0.92);
  const sCh2d = stepTwist(t, 47.24, 0.48, 0.72); // RC capacitor smooth

  const sTime1 = stepTwist(t, 31.68, 0.45, 0.92);
  const sTime2 = stepTwist(t, 37.20, 0.42, 1.48);

  const sPh1 = stepTwist(t, 31.68, 0.42, 0.84);
  const sPh2 = stepTwist(t, 35.38, 0.32, 0.54);
  const sPh3 = stepTwist(t, 35.85, 0.32, 0.54);
  const sPh4 = stepTwist(t, 36.32, 0.32, 0.54);
  const sPh5 = stepTwist(t, 36.78, 0.32, 0.54);
  const sPh6 = stepTwist(t, 47.24, 0.48, 0.92);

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

  // 2. 极克制远景实验室墙板缝 + 同款 LiDAR 房间上方置物架与收纳盒/文档剪影（低对比 ≤ 22%，强化空间延续感）
  ctx.save();
  ctx.strokeStyle = rgba('#5D84BC', 0.045 * coldMod);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 220; x <= 1820; x += 280) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 735);
  }
  ctx.moveTo(0, 480);
  ctx.lineTo(w, 480);
  ctx.stroke();

  // 后墙上方置物架横板（与 lidar_room_1_normal.jpg 同款右段置物架、两个零件盒与一排竖放手册）
  const shelfY = 178;
  ctx.fillStyle = '#070B14';
  ctx.fillRect(340, shelfY, 1520, 14);
  ctx.strokeStyle = rgba('#7EB4F0', 0.14 * coldMod + phosphorFlood * 0.10);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(340, shelfY);
  ctx.lineTo(1860, shelfY);
  ctx.stroke();

  // 置物架左侧与右侧钢制立柱支架
  ctx.fillStyle = '#060911';
  ctx.fillRect(365, shelfY + 14, 10, 544);
  ctx.fillRect(1826, shelfY + 14, 10, 544);
  ctx.strokeStyle = rgba('#5A80B4', 0.09 * coldMod);
  ctx.strokeRect(365, shelfY + 14, 10, 544);
  ctx.strokeRect(1826, shelfY + 14, 10, 544);

  // 置物架上的暗影收纳盒 (左两只，带极淡冷顶高光)
  for (const box of [
    { x: 540, w: 195, h: 112 },
    { x: 775, w: 225, h: 128 },
    { x: 1095, w: 190, h: 106 },
  ]) {
    ctx.fillStyle = '#060912';
    ctx.fillRect(box.x, shelfY - box.h, box.w, box.h);
    ctx.strokeStyle = rgba('#6D97CE', 0.11 * coldMod);
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x, shelfY - box.h, box.w, box.h);
    // 盒身抠手孔剪影
    ctx.fillStyle = '#03050A';
    ctx.fillRect(box.x + box.w * 0.5 - 22, shelfY - box.h * 0.56, 44, 12);
  }
  // 置物架最右侧一排竖立的工程手册/文件夹（呼应 lidar_room 右上角书排）
  let bx = 1350;
  for (let i = 0; i < 11; i++) {
    const bw = 24 + (i % 3) * 8;
    const bh = 112 + (i % 4) * 14;
    ctx.fillStyle = i % 2 === 0 ? '#070B15' : '#050810';
    ctx.fillRect(bx, shelfY - bh, bw, bh);
    ctx.strokeStyle = rgba('#6A94CA', 0.095 * coldMod);
    ctx.strokeRect(bx, shelfY - bh, bw, bh);
    bx += bw + 4;
  }

  // 最左边缘若隐若现的关机电脑显示器暗影（与 lidar_room 中央显示器位置对应，保持极低存在感）
  ctx.fillStyle = '#050810';
  traceRoundedRect(ctx, -40, 268, 212, 368, 10);
  ctx.fill();
  ctx.strokeStyle = rgba('#78A8E2', 0.16 * coldMod);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // 显示器内屏哑光暗玻璃
  ctx.fillStyle = '#030509';
  ctx.fillRect(-30, 282, 186, 336);
  // 显示器支架阴影
  ctx.fillStyle = '#060A13';
  ctx.fillRect(10, 636, 42, 100);
  ctx.fillRect(-20, 730, 125, 12);
  // 右下角极微弱休眠橙红小 LED
  ctx.fillStyle = rgba('#FF6848', 0.34 * (0.65 + 0.35 * Math.sin(t * 1.4)));
  ctx.beginPath();
  ctx.arc(146, 626, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 3. 水平实验工作台台面（y = 735 起向前倾展）
  const deskY = 735;
  const deskGrad = ctx.createLinearGradient(0, deskY, 0, h + 160);
  deskGrad.addColorStop(0.0, '#0C111E');
  deskGrad.addColorStop(0.18, '#080C16');
  deskGrad.addColorStop(0.72, '#050810');
  deskGrad.addColorStop(1.0, '#030409');
  ctx.fillStyle = deskGrad;
  ctx.fillRect(-320, deskY, w + 640, h - deskY + 260);

  // 工作台后缘锐利冷光高光边线（受屏外上方冷光照射，过驱时染翠白光缘）
  const edgeGrad = ctx.createLinearGradient(120, deskY, 1780, deskY);
  edgeGrad.addColorStop(0.0, rgba('#6DA4E8', 0.08 * lampFlicker));
  edgeGrad.addColorStop(0.28, rgba(phosphorFlood > 0.3 ? '#B4FFD8' : '#9EC9FF', 0.30 * coldMod + phosphorFlood * 0.24));
  edgeGrad.addColorStop(0.58, rgba(phosphorFlood > 0.3 ? '#88FFBF' : '#7FB4F2', 0.20 * coldMod + phosphorFlood * 0.28));
  edgeGrad.addColorStop(1.0, rgba('#4A6E9E', 0.06 * lampFlicker));
  ctx.strokeStyle = edgeGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-120, deskY);
  ctx.lineTo(w + 120, deskY);
  ctx.stroke();

  // 4. 防静电深蓝灰 ESD 桌面工作垫 + 透视细网格
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(220, 760);
  ctx.lineTo(1760, 760);
  ctx.lineTo(1880, 1036);
  ctx.lineTo(100, 1036);
  ctx.closePath();
  ctx.fillStyle = '#060A13';
  ctx.fill();
  ctx.strokeStyle = rgba(phosphorFlood > 0.35 ? '#7CFFB8' : '#7EB2F0', 0.13 * coldMod + phosphorFlood * 0.14);
  ctx.lineWidth = 1.0;
  ctx.stroke();

  ctx.clip();
  ctx.strokeStyle = rgba(phosphorFlood > 0.35 ? '#66FFA8' : '#82B6F2', 0.065 * coldMod + phosphorFlood * 0.08);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const tx = lerp(220, 1760, u);
    const bx = lerp(100, 1880, u);
    ctx.moveTo(tx, 760);
    ctx.lineTo(bx, 1036);
  }
  for (let j = 1; j <= 6; j++) {
    const v = j / 7;
    const py = lerp(760, 1036, v * v * 0.4 + v * 0.6);
    ctx.moveTo(100, py);
    ctx.lineTo(1880, py);
  }
  ctx.stroke();
  ctx.restore();

  // 5. 示波器与右侧高精度电流表底部柔和投射阴影
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(890, 818, 120, 890, 824, 540);
  shadowGrad.addColorStop(0.0, 'rgba(2, 3, 7, 0.90)');
  shadowGrad.addColorStop(0.68, 'rgba(2, 4, 9, 0.50)');
  shadowGrad.addColorStop(1.0, 'rgba(2, 4, 9, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(890, 824, 510, 62, 0, 0, TAU);
  ctx.fill();

  const amShadow = ctx.createRadialGradient(1660, 816, 40, 1660, 820, 260);
  amShadow.addColorStop(0.0, 'rgba(2, 3, 7, 0.88)');
  amShadow.addColorStop(0.7, 'rgba(2, 4, 9, 0.45)');
  amShadow.addColorStop(1.0, 'rgba(2, 4, 9, 0)');
  ctx.fillStyle = amShadow;
  ctx.beginPath();
  ctx.ellipse(1660, 820, 240, 44, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 6. 屏外上方冷光落桌 + 翠绿荧光屏桌面反光 + 致盲翠白泛光 + 异色洋红琥珀溢光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 屏外上方冷蓝台灯落桌光池（受 52.4–55.2s 电压骤降闪烁调制）
  const coldAlpha = clamp((1 - warmSpill * 0.78) * lampFlicker * (1 - phosphorFlood * 0.35), 0.1, 1);
  const lampPool = ctx.createRadialGradient(780, 835, 30, 820, 860, 680);
  lampPool.addColorStop(0.0, rgba('#9EC9FF', 0.14 * coldAlpha));
  lampPool.addColorStop(0.45, rgba('#6DA5EE', 0.055 * coldAlpha));
  lampPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lampPool;
  ctx.fillRect(100, deskY, 1500, 360);

  // 翠绿磷光屏幕前缘反光（以水平摆正的 CRT 屏幕中心 x=750 为中心）
  const greenBounce = (1 - warmSpill) * (1 - chromaSpill * 0.72) * clamp(beamPower, 0.15, 1.2);
  if (greenBounce > 0.02) {
    const gPool = ctx.createRadialGradient(750, 818, 12, 750, 848, 390);
    gPool.addColorStop(0.0, rgba('#2BFF7A', 0.13 * greenBounce));
    gPool.addColorStop(0.45, rgba('#19B85B', 0.055 * greenBounce));
    gPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gPool;
    ctx.fillRect(320, 735, 860, 340);
  }

  // 48.3–51.9s 致盲级翡翠白磷光桌面泛滥
  if (phosphorFlood > 0.01) {
    const floodPool = ctx.createRadialGradient(760, 800, 24, 780, 828, 620);
    floodPool.addColorStop(0.0, rgba('#E8FFF4', 0.42 * phosphorFlood));
    floodPool.addColorStop(0.32, rgba('#52FFA4', 0.24 * phosphorFlood));
    floodPool.addColorStop(0.68, rgba('#1FD872', 0.09 * phosphorFlood));
    floodPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floodPool;
    ctx.fillRect(120, deskY, 1460, 290);
  }

  // 55.6–59.35s 异色入侵桌面反光
  if (chromaSpill > 0.01) {
    const cPoolL = ctx.createRadialGradient(690, 818, 16, 690, 845, 440);
    cPoolL.addColorStop(0.0, rgba('#FF3E9D', 0.22 * chromaSpill));
    cPoolL.addColorStop(0.45, rgba('#9B5CFF', 0.11 * chromaSpill));
    cPoolL.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cPoolL;
    ctx.fillRect(220, deskY, 960, 340);

    const cPoolR = ctx.createRadialGradient(840, 818, 16, 840, 845, 440);
    cPoolR.addColorStop(0.0, rgba('#FFC94A', 0.20 * chromaSpill));
    cPoolR.addColorStop(0.45, rgba('#FF6E98', 0.09 * chromaSpill));
    cPoolR.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cPoolR;
    ctx.fillRect(360, deskY, 1020, 340);
  }

  // 59.35s+ 屏内炽暖琥珀洋红光反照桌面
  if (warmSpill > 0.01) {
    const wPool = ctx.createRadialGradient(780, 815, 18, 780, 840, 520);
    wPool.addColorStop(0.0, rgba('#FFB85C', 0.24 * warmSpill));
    wPool.addColorStop(0.42, rgba('#FF4E9E', 0.13 * warmSpill));
    wPool.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wPool;
    ctx.fillRect(260, deskY, 1120, 380);
  }
  ctx.restore();

  // 7. 桌面左侧金属工具筒（镊子/烙铁芯/精密起子）+ 左前侧锥形按压玻璃酒精瓶
  drawDeskPenHolder(ctx, 294, 756, lighting);
  drawDeskAlcoholBottle(ctx, 206, 782, lighting);
}

/**
 * 桌面左侧硬核电子工具筒（内插 ESD 尖头镊子、C245-K 刀头烙铁芯、滚花精密螺丝刀、C210 尖头烙铁芯与一字微起子）
 */
function drawDeskPenHolder(ctx, x, y, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, chromaSpill = 0, lampFlicker = 1 } = lighting;
  const coldMod = clamp((1 - warmSpill * 0.5) * lampFlicker, 0.16, 1);
  const rimCol = phosphorFlood > 0.35 ? '#B2FFD6' : '#A8D4FF';
  const rimAlpha = clamp(0.46 * coldMod + phosphorFlood * 0.30, 0.12, 0.85);
  const screenSideCol =
    chromaSpill > 0.15 ? '#FF5EB0' : phosphorFlood > 0.2 ? '#7CFFC0' : '#38F59A';
  const bounceAlpha = clamp(0.22 + phosphorFlood * 0.34 + chromaSpill * 0.22, 0.1, 0.65);

  ctx.save();
  ctx.translate(x, y);

  // 1. 向右下微倾的桌面投影
  ctx.fillStyle = 'rgba(2, 4, 9, 0.78)';
  ctx.beginPath();
  ctx.ellipse(18, 52, 68, 16, 0.04, 0, TAU);
  ctx.fill();

  // 2. 工具筒深暗内腔与后缘金属滚边（绘制在工具之前，确保工具真实插在筒口内部！）
  ctx.fillStyle = '#05080F';
  ctx.beginPath();
  ctx.ellipse(0, -52, 42, 9.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.62);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, -52, 42, 9.5, 0, Math.PI, TAU);
  ctx.stroke();

  // 3. 工具筒内 5 件辨识度拉满的精密电子维修工具（位于后缘之前、前壁之后）
  // 3a. 最左侧：ESD 防静电黑化尖头镊子（标志性双岔微张倒 V 尖嘴）
  ctx.save();
  ctx.translate(-22, -48);
  ctx.rotate(-0.22);
  // 左片镊臂
  ctx.fillStyle = '#131926';
  ctx.beginPath();
  ctx.moveTo(-4.8, 28);
  ctx.lineTo(-5.8, -32);
  ctx.quadraticCurveTo(-5.4, -68, -2.5, -96);
  ctx.lineTo(-1.1, -95);
  ctx.quadraticCurveTo(-2.2, -66, -1.6, -32);
  ctx.lineTo(-1.4, 28);
  ctx.closePath();
  ctx.fill();
  // 右片镊臂（中间留出清晰暗缝！）
  ctx.fillStyle = '#101622';
  ctx.beginPath();
  ctx.moveTo(1.2, 28);
  ctx.lineTo(1.6, -32);
  ctx.quadraticCurveTo(2.4, -66, 2.2, -94);
  ctx.lineTo(3.6, -95);
  ctx.quadraticCurveTo(5.6, -68, 5.4, -32);
  ctx.lineTo(4.6, 28);
  ctx.closePath();
  ctx.fill();
  // 左外侧冷蓝刃口高光 + 金属尖微亮
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.85);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-4.8, 20);
  ctx.lineTo(-5.8, -32);
  ctx.quadraticCurveTo(-5.4, -68, -2.3, -96);
  ctx.stroke();
  ctx.strokeStyle = rgba('#DCEBFF', 0.46 * coldMod + phosphorFlood * 0.25);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(2.5, -94.5);
  ctx.quadraticCurveTo(4.7, -72, 4.9, -42);
  ctx.stroke();
  ctx.restore();

  // 3b. 左中：C245 / T12 刀头电烙铁加热芯（K 头斜切刀面 + 陶瓷绝缘色环 + 镀锡尖高光）
  ctx.save();
  ctx.translate(-10, -47);
  ctx.rotate(-0.095);
  // 不锈钢细长管身
  const kShaftGrad = ctx.createLinearGradient(-3.0, 0, 3.0, 0);
  kShaftGrad.addColorStop(0.0, '#364A68');
  kShaftGrad.addColorStop(0.42, '#1E2A3D');
  kShaftGrad.addColorStop(1.0, '#0F1622');
  ctx.fillStyle = kShaftGrad;
  ctx.fillRect(-2.7, -86, 5.4, 118);
  // 加热芯标志性两道深色陶瓷绝缘环 + 低饱和蓝钢定位环
  ctx.fillStyle = '#0A0E16';
  ctx.fillRect(-3.1, -34, 6.2, 5.0);
  ctx.fillRect(-3.1, -46, 6.2, 4.2);
  ctx.fillStyle = rgba('#5A87BA', 0.55 * coldMod + phosphorFlood * 0.2);
  ctx.fillRect(-3.0, -40.8, 6.0, 4.5);
  // 颈部极克制的热氧化暗金过渡段
  ctx.fillStyle = rgba('#8E6F46', 0.42 * coldMod + warmSpill * 0.2);
  ctx.fillRect(-2.6, -94, 5.2, 9);
  // 顶部标志性 K 刀头斜切多边形（左高右低斜角刃）
  ctx.fillStyle = '#2A3950';
  ctx.beginPath();
  ctx.moveTo(-2.6, -94);
  ctx.lineTo(-2.6, -118);
  ctx.lineTo(-0.4, -120);
  ctx.lineTo(3.4, -104);
  ctx.lineTo(2.6, -94);
  ctx.closePath();
  ctx.fill();
  // 刀头斜刃镀锡银白高光面
  ctx.fillStyle = rgba('#D6EAFF', 0.72 * coldMod + phosphorFlood * 0.28);
  ctx.beginPath();
  ctx.moveTo(-1.2, -119);
  ctx.lineTo(3.4, -104);
  ctx.lineTo(1.8, -102.5);
  ctx.lineTo(-2.1, -116);
  ctx.closePath();
  ctx.fill();
  // 左侧锐利金属高光线
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.85);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-2.7, 20);
  ctx.lineTo(-2.7, -118);
  ctx.stroke();
  ctx.restore();

  // 3c. 正中：精密滚花螺丝刀（铝合金滚花粗手柄朝上 + 阳极暗琥珀环 + 独立旋转尾帽）
  ctx.save();
  ctx.translate(2, -46);
  ctx.rotate(0.025);
  // 粗手柄主体
  const drvGrad = ctx.createLinearGradient(-5.5, 0, 5.5, 0);
  drvGrad.addColorStop(0.0, '#2C3A52');
  drvGrad.addColorStop(0.38, '#192233');
  drvGrad.addColorStop(1.0, '#0C111C');
  ctx.fillStyle = drvGrad;
  traceRoundedRect(ctx, -5.2, -80, 10.4, 112, 2.2);
  ctx.fill();
  // 手柄竖向微滚花防滑纹理槽
  ctx.strokeStyle = rgba('#7CA6DA', 0.16 * coldMod + phosphorFlood * 0.12);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let kx = -3.0; kx <= 3.0; kx += 2.0) {
    ctx.moveTo(kx, -68);
    ctx.lineTo(kx, -14);
  }
  ctx.stroke();
  // 工业阳极氧化暗琥珀/铜金辨识色环（压低饱和度不抢戏）
  ctx.fillStyle = rgba('#B8843E', 0.68 * coldMod + warmSpill * 0.22);
  ctx.fillRect(-5.2, -77, 10.4, 4.8);
  // 轴承旋转尾帽收腰暗槽
  ctx.fillStyle = '#070A12';
  ctx.fillRect(-3.8, -84.5, 7.6, 4.8);
  // 顶部略宽倒角自由旋转尾帽
  ctx.fillStyle = '#253348';
  ctx.beginPath();
  ctx.moveTo(-4.8, -84.5);
  ctx.lineTo(-5.4, -95.5);
  ctx.lineTo(-3.4, -99.0);
  ctx.lineTo(3.4, -99.0);
  ctx.lineTo(5.4, -95.5);
  ctx.lineTo(4.8, -84.5);
  ctx.closePath();
  ctx.fill();
  // 尾帽顶缘与左侧冷光轮廓丝
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.86);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-5.2, 18);
  ctx.lineTo(-5.2, -80);
  ctx.moveTo(-5.4, -95.5);
  ctx.lineTo(-3.4, -99.0);
  ctx.lineTo(3.4, -99.0);
  ctx.stroke();
  ctx.restore();

  // 3d. 右中：C210 细尖锥头电烙铁加热芯（修长钢针 + 绝缘环 + 极细镀锡针尖）
  ctx.save();
  ctx.translate(13, -47);
  ctx.rotate(0.115);
  const iShaftGrad = ctx.createLinearGradient(-2.1, 0, 2.1, 0);
  iShaftGrad.addColorStop(0.0, '#3D5272');
  iShaftGrad.addColorStop(0.5, '#1D293B');
  iShaftGrad.addColorStop(1.0, '#0E1521');
  ctx.fillStyle = iShaftGrad;
  ctx.fillRect(-2.0, -90, 4.0, 122);
  // 阶梯卡套 + 绝缘环
  ctx.fillStyle = '#141D2C';
  ctx.fillRect(-2.7, -36, 5.4, 14);
  ctx.fillStyle = '#090D15';
  ctx.fillRect(-2.8, -42, 5.6, 3.6);
  ctx.fillRect(-2.8, -51, 5.6, 3.6);
  // 细锥形尖头（I 型针头）+ 镀锡银尖
  ctx.fillStyle = '#2F415B';
  ctx.beginPath();
  ctx.moveTo(-2.0, -90);
  ctx.lineTo(-0.45, -121);
  ctx.lineTo(0.45, -121);
  ctx.lineTo(2.0, -90);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#E2F2FF', 0.78 * coldMod + phosphorFlood * 0.22);
  ctx.beginPath();
  ctx.moveTo(-0.95, -108);
  ctx.lineTo(-0.35, -121.5);
  ctx.lineTo(0.35, -121.5);
  ctx.lineTo(0.95, -108);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.72);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-2.0, 16);
  ctx.lineTo(-2.0, -90);
  ctx.stroke();
  ctx.restore();

  // 3e. 最右侧：一字微精密起子（批头朝上：深色阶梯护套 + 细钢杆 + 标志性小扁凿头）
  ctx.save();
  ctx.translate(22, -48);
  ctx.rotate(0.22);
  // 下段防滑护套（伸入筒内）
  ctx.fillStyle = '#182132';
  traceRoundedRect(ctx, -4.0, -34, 8.0, 64, 2);
  ctx.fill();
  // 锥形金属收口夹头
  ctx.fillStyle = '#27364E';
  ctx.beginPath();
  ctx.moveTo(-3.8, -34);
  ctx.lineTo(-1.7, -45);
  ctx.lineTo(1.7, -45);
  ctx.lineTo(3.8, -34);
  ctx.closePath();
  ctx.fill();
  // 细亮钢批头杆
  ctx.fillStyle = '#2E405B';
  ctx.fillRect(-1.35, -83, 2.7, 39);
  // 顶部标志性微扁一字起子头
  ctx.fillStyle = rgba('#CFE5FF', 0.72 * coldMod + phosphorFlood * 0.24);
  ctx.beginPath();
  ctx.moveTo(-1.35, -82);
  ctx.lineTo(-2.3, -90);
  ctx.lineTo(2.3, -90);
  ctx.lineTo(1.35, -82);
  ctx.closePath();
  ctx.fill();
  // 左侧冷光 + 右侧屏幕反光丝
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.72);
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-4.0, 18);
  ctx.lineTo(-4.0, -34);
  ctx.moveTo(-1.35, -45);
  ctx.lineTo(-1.35, -83);
  ctx.stroke();
  ctx.strokeStyle = rgba(screenSideCol, bounceAlpha * 0.8);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(4.0, 18);
  ctx.lineTo(4.0, -34);
  ctx.stroke();
  ctx.restore();

  // 4. 哑光深炭黑金属网纹工具筒前壁本体（顶部沿前唇弧线闭合，真实遮挡插在筒内的工具下段！）
  const cupGrad = ctx.createLinearGradient(-44, -52, 46, 52);
  cupGrad.addColorStop(0.0, '#1C2536');
  cupGrad.addColorStop(0.32, '#111724');
  cupGrad.addColorStop(0.78, '#0A0E17');
  cupGrad.addColorStop(1.0, '#070A11');
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.ellipse(0, -52, 42, 9.5, 0, 0, Math.PI, false); // 从右前缘经前唇最低点画到左前缘
  ctx.lineTo(-37, 46);
  ctx.quadraticCurveTo(0, 58, 37, 46);
  ctx.closePath();
  ctx.fill();

  // 筒身表面精细冲孔竖向微网格纹理（工业实验室金属网筒质感）
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba('#6D92C4', 0.08 * coldMod + phosphorFlood * 0.08);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let gx = -36; gx <= 36; gx += 8) {
    ctx.moveTo(gx, -46);
    ctx.lineTo(gx * 0.92, 50);
  }
  for (let gy = -36; gy <= 40; gy += 10) {
    ctx.moveTo(-42, gy);
    ctx.lineTo(42, gy);
  }
  ctx.stroke();
  ctx.restore();

  // 5. 工具筒前缘金属滚边高光（仅描前半弧 0..π，清脆压在工具前方！）
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.98);
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(0, -52, 42, 9.5, 0, 0, Math.PI, false);
  ctx.stroke();

  // 左侧冷光轮廓高光 + 右侧来自示波器屏幕的实时色温反光丝
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.72);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-41, -48);
  ctx.lineTo(-36.5, 43);
  ctx.stroke();

  ctx.strokeStyle = rgba(screenSideCol, bounceAlpha);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(40.5, -46);
  ctx.lineTo(36, 42);
  ctx.stroke();

  ctx.restore();
}

/**
 * 桌面左前侧按压式锥形玻璃酒精瓶（IPA Dispenser Bottle：圆台玻璃瓶身 + 半瓶液体液面 + 折射吸管 + 暗琥珀翻盖按压泵）
 */
function drawDeskAlcoholBottle(ctx, x, y, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, chromaSpill = 0, lampFlicker = 1 } = lighting;
  const coldMod = clamp((1 - warmSpill * 0.5) * lampFlicker, 0.16, 1);
  const rimCol = phosphorFlood > 0.35 ? '#B2FFD6' : '#A8D4FF';
  const rimAlpha = clamp(0.46 * coldMod + phosphorFlood * 0.30, 0.12, 0.85);
  const screenSideCol =
    chromaSpill > 0.15 ? '#FF5EB0' : phosphorFlood > 0.2 ? '#7CFFC0' : '#38F59A';
  const bounceAlpha = clamp(0.24 + phosphorFlood * 0.38 + chromaSpill * 0.26, 0.12, 0.72);

  // 锥台玻璃瓶轮廓路径辅助（颈底 y=-26 hw=13.5 -> 瓶底圆角 y=+32 hw=30）
  const traceBottleBody = () => {
    ctx.beginPath();
    ctx.moveTo(-13.5, -26);
    ctx.lineTo(13.5, -26);
    ctx.quadraticCurveTo(16.0, -21, 18.5, -13);
    ctx.lineTo(29.0, 21);
    ctx.quadraticCurveTo(31.2, 29, 25.0, 34);
    ctx.quadraticCurveTo(0, 40.5, -25.0, 34);
    ctx.quadraticCurveTo(-31.2, 29, -29.0, 21);
    ctx.lineTo(-18.5, -13);
    ctx.quadraticCurveTo(-16.0, -21, -13.5, -26);
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(x, y);

  // 1. 贴合桌面的柔和投影（与工具筒同向微偏右下）
  ctx.fillStyle = 'rgba(2, 4, 9, 0.74)';
  ctx.beginPath();
  ctx.ellipse(10, 37, 42, 11.5, 0.04, 0, TAU);
  ctx.fill();

  // 2. 半透明冷暗玻璃瓶体基底（透出后方深靛桌面，营造通透材质对比）
  traceBottleBody();
  const glassGrad = ctx.createLinearGradient(-30, -24, 30, 34);
  glassGrad.addColorStop(0.0, rgba('#608EC7', 0.24 * coldMod + phosphorFlood * 0.12));
  glassGrad.addColorStop(0.32, rgba('#152236', 0.56));
  glassGrad.addColorStop(0.75, rgba('#0A101C', 0.64));
  glassGrad.addColorStop(1.0, rgba(screenSideCol, bounceAlpha * 0.34));
  ctx.fillStyle = glassGrad;
  ctx.fill();

  // 3. 瓶体内部裁剪层：液体容积 + 折光吸管 + 玻璃厚底 + 液面高光
  ctx.save();
  traceBottleBody();
  ctx.clip();

  // 3a. 上半段空气中斜插的细吸管（从瓶盖中心向下微偏右）
  const meniscusY = 3.5;
  ctx.strokeStyle = rgba('#B4D4F8', 0.34 * coldMod + phosphorFlood * 0.16);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(4.2, meniscusY);
  ctx.stroke();

  // 3b. 下半段 IPA 无水酒精液体体积（~58% 液位）
  const liqGrad = ctx.createLinearGradient(-29, meniscusY, 29, 36);
  liqGrad.addColorStop(0.0, rgba('#78B0EE', 0.25 * coldMod + phosphorFlood * 0.14));
  liqGrad.addColorStop(0.45, rgba('#274368', 0.44));
  liqGrad.addColorStop(0.84, rgba('#162842', 0.48));
  liqGrad.addColorStop(1.0, rgba(screenSideCol, bounceAlpha * 0.46));
  ctx.fillStyle = liqGrad;
  ctx.fillRect(-34, meniscusY, 68, 40);

  // 3c. 液体中因折射产生微小横向错位的下段吸管（直抵瓶底！）
  ctx.strokeStyle = rgba('#CBE4FF', 0.38 * coldMod + phosphorFlood * 0.18);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(5.8, meniscusY + 0.5);
  ctx.lineTo(10.8, 31.5);
  ctx.stroke();
  ctx.strokeStyle = rgba('#050911', 0.55);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(7.1, meniscusY + 0.5);
  ctx.lineTo(12.1, 31.5);
  ctx.stroke();

  // 3d. 透明酒精液面椭圆（左冷蓝高光 + 右侧示波器屏幕倒影高光弧！）
  ctx.fillStyle = rgba('#9AC8FA', 0.15 * coldMod + phosphorFlood * 0.14);
  ctx.beginPath();
  ctx.ellipse(0, meniscusY, 22.8, 4.3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.72);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(0, meniscusY, 22.8, 4.3, 0, Math.PI * 0.62, Math.PI * 1.48);
  ctx.stroke();
  ctx.strokeStyle = rgba(screenSideCol, bounceAlpha * 0.92);
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(0, meniscusY, 22.8, 4.3, 0, -Math.PI * 0.32, Math.PI * 0.36);
  ctx.stroke();

  // 3e. 底部厚重玻璃折光底缘（典型实验室锥形玻璃瓶特征）
  ctx.fillStyle = rgba('#5D8CC4', 0.20 * coldMod + phosphorFlood * 0.14);
  ctx.beginPath();
  ctx.ellipse(0, 32.5, 27.5, 5.8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.52);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(0, 31.2, 26.2, 4.8, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // 3f. 极简玻璃液位刻度微线（无模糊文字，3 道干净短刻度）
  ctx.strokeStyle = rgba('#9AC4F4', 0.24 * coldMod + phosphorFlood * 0.12);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-19.5, 16);
  ctx.lineTo(-13.5, 16);
  ctx.moveTo(-17.2, 6);
  ctx.lineTo(-12.2, 6);
  ctx.moveTo(-14.6, -4);
  ctx.lineTo(-10.8, -4);
  ctx.stroke();

  ctx.restore();

  // 4. 玻璃外轮廓锐利高光（左冷台灯折射带 + 右示波器屏幕色温反光带）
  traceBottleBody();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.42);
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // 左侧弯曲冷白玻璃反光高光弧
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.92);
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-14.2, -16);
  ctx.lineTo(-24.6, 19);
  ctx.quadraticCurveTo(-26.0, 24.5, -21.5, 28.0);
  ctx.stroke();

  // 右侧玻璃斜壁示波器反光丝
  ctx.strokeStyle = rgba(screenSideCol, bounceAlpha * 0.95);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(15.5, -14);
  ctx.lineTo(26.2, 20);
  ctx.quadraticCurveTo(27.2, 25.0, 22.5, 28.5);
  ctx.stroke();

  // 5. 瓶颈螺旋口 + 暗夜低饱和工业暗琥珀拧盖 + 顶部不锈钢按压碟与翻盖铰链
  // 玻璃颈环
  ctx.fillStyle = '#101827';
  traceRoundedRect(ctx, -13.2, -32, 26.4, 7.5, 2);
  ctx.fill();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.55);
  ctx.lineWidth = 0.95;
  ctx.stroke();

  // 压暗工业暗琥珀拧盖（致敬经典黄盖按压瓶，但严格压入暗夜色域绝不刺眼！）
  const capGrad = ctx.createLinearGradient(-15, -47, 15, -31);
  capGrad.addColorStop(0.0, '#6B5324');
  capGrad.addColorStop(0.42, '#423316');
  capGrad.addColorStop(1.0, '#221A0B');
  ctx.fillStyle = capGrad;
  traceRoundedRect(ctx, -14.5, -46.5, 29.0, 15.5, 2.5);
  ctx.fill();

  // 拧盖防滑竖棱纹
  ctx.strokeStyle = rgba('#D4B16A', 0.16 * coldMod + warmSpill * 0.15);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let rx = -10; rx <= 10; rx += 4) {
    ctx.moveTo(rx, -44.5);
    ctx.lineTo(rx, -33.0);
  }
  ctx.stroke();

  // 拧盖冷光左侧描边 + 右侧微反光
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.80);
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(-14.5, -31.5);
  ctx.lineTo(-14.5, -45.0);
  ctx.lineTo(13.0, -45.0);
  ctx.stroke();

  // 顶部标志性不锈钢按压泵碟（凹碟 + 中心喷液孔 + 右侧翻盖小铰链耳）
  ctx.fillStyle = '#253247';
  ctx.beginPath();
  ctx.ellipse(0, -47.0, 12.6, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(rimCol, rimAlpha * 0.90);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // 中央按压阀口微暗圆点
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.ellipse(0, -47.2, 3.2, 1.0, 0, 0, TAU);
  ctx.fill();
  // 右侧翻盖铰链小卡扣轮廓
  ctx.fillStyle = '#382B13';
  ctx.fillRect(13.5, -47.8, 3.2, 5.0);

  ctx.restore();
}

/**
 * 右侧台式高精度电流表（严格呼应 lidar_room_1_normal.jpg 示波器右侧仪器 + 实时联动 AC/DC / 限幅过载 / 逆向电流！）
 */
function drawBenchtopAmmeter(ctx, cx, cy, t, beat, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, chromaSpill = 0, lampFlicker = 1 } = lighting;
  const coldStrength = clamp((1 - warmSpill * 0.72) * lampFlicker, 0.16, 1);

  const w = 412;
  const h = 342;
  const hw = w * 0.5;
  const hh = h * 0.5;

  // 确定性电流表读数与状态机（与示波器 AC->DC 切换及全剧目严格实时耦合！）
  const powered = smoothstep(29.85, 30.25, t);
  const isInf = t >= 40.90 && t < 43.25;
  const isClamp = t >= 43.25 && t < 44.55;
  const isAcStage = t >= 44.55 && t < 46.68;
  const isDcStage = t >= 46.68 && t < 48.30;
  const isDizzy = t >= 48.30 && t < 51.90;
  const isRev = t >= 51.90 && t < 55.60;
  const isChroma = t >= 55.60;
  // 与示波器自身 AC/DC 耦合拨键 (drawAcDcCouplingSwitch: t >= 46.68) 严格同步，46.68s 切入 DC 后绝不回跳 AC！
  const isDcCoupled = t >= 46.68;
  // 与示波器 RC 电容滤波切入时序 (47.15–48.05s) 严格同步
  const isRcFilterOn = t >= 47.15 && t < 51.90;

  let modeTag = 'AC RMS';
  let displayStr = ' 0.420 A';
  let subStr = 'AUTO  RNG 2A   NPLC 1.0';
  let vfdCol = '#4CF6C8';
  let warnLed = false;
  let barFrac = 0.22;

  const bass = beat?.bass || 0;
  const pulse = beat?.pulse || 0;
  const tickVal = hash1D(Math.floor(t * 14), 8821) - 0.5;

  if (powered < 0.2) {
    displayStr = ' --.--- A';
    subStr = 'INIT  SELF-TEST...';
    barFrac = 0.04;
  } else if (isInf) {
    const p = smoothstep(40.90, 43.15, t);
    const cur = lerp(1.12, 9.86, p * p) + bass * 0.35 + tickVal * 0.08;
    modeTag = 'AC PEAK';
    displayStr = `+${cur.toFixed(3)} A`;
    subStr = 'RNG 10A  SURGE_TRACK';
    vfdCol = '#FFB64C';
    warnLed = p > 0.65;
    barFrac = clamp(cur / 10.0, 0.1, 1.0);
  } else if (isClamp) {
    modeTag = 'CLAMP!';
    displayStr = ' OVLD  A';
    subStr = 'I_MAX ±9.99A // LIMIT';
    vfdCol = '#FF5C3E';
    warnLed = true;
    barFrac = 1.0;
  } else if (isAcStage) {
    const acHit = Math.exp(-Math.pow((t - 46.00) / 0.18, 2)); // 唱出 "AC" 时脉冲微升
    const cur = 1.420 + Math.sin(t * 9.5) * 0.18 + acHit * 0.48 + bass * 0.12;
    modeTag = 'AC ~';
    displayStr = `~${cur.toFixed(3)} A`;
    subStr = 'CPL: AC 60Hz  TRUE RMS';
    vfdCol = '#4CEEFF';
    barFrac = clamp(cur / 5.0, 0.15, 0.65);
  } else if (isDcStage) {
    // 46.68s "DC" 瞬间切入半波直流 -> 47.15–48.05s RC 滤波与示波器同步平滑收敛至 +5.000 A！
    const smoothP = easeInOutCubic(smoothstep(47.15, 48.05, t));
    const liveRippleMv = Math.round(lerp(480, 12, smoothP));
    const halfWaveRipple = (1 - smoothP) * Math.max(0, Math.sin((t - 46.68) * 18.0)) * 0.85;
    const cur = lerp(1.592 + halfWaveRipple, 5.000 + tickVal * 0.004, smoothP);
    modeTag = 'DC =';
    displayStr = `+${cur.toFixed(3)} A`;
    subStr = smoothP > 0.12 ? `RC_FILT: ON   RIP ${String(liveRippleMv).padStart(3, ' ')}mV` : 'HALF_WAVE_DC // DIODE';
    vfdCol = '#FFC05C';
    barFrac = clamp(cur / 6.0, 0.25, 0.86);
  } else if (isDizzy) {
    const p = smoothstep(48.30, 51.40, t);
    const cur = lerp(6.8, 18.64, p) + pulse * 1.4;
    modeTag = 'DC MAX';
    displayStr = `+${cur.toFixed(2)} A`;
    subStr = 'BEAM_DRV OVERDRIVE';
    vfdCol = '#DCFFF0';
    warnLed = p > 0.55;
    barFrac = clamp(cur / 20.0, 0.4, 1.0);
  } else if (isRev) {
    const cur = -2.048 - Math.sin(t * 7.2) * 0.14 - bass * 0.12;
    modeTag = 'REV DC';
    displayStr = `${cur.toFixed(3)} A`;
    subStr = 'POL: INVERT // dt < 0';
    vfdCol = '#6CEAFF';
    barFrac = 0.48;
  } else if (isChroma) {
    const cur = 4.28 + Math.sin(t * 11.0) * 0.65 + pulse * 0.42;
    modeTag = 'CH1+2';
    displayStr = `±${cur.toFixed(2)} A`;
    subStr = 'SYNC_DRIFT // UNITE';
    vfdCol = Math.sin(t * 6.0) > 0 ? '#FF6EB8' : '#FFD068';
    barFrac = clamp(cur / 6.0, 0.4, 0.95);
  } else {
    const cur = 0.418 + bass * 0.085 + tickVal * 0.012;
    modeTag = 'AC RMS';
    displayStr = ` ${cur.toFixed(3)} A`;
    subStr = 'AUTO  RNG 2A   NPLC 1.0';
    vfdCol = '#4CF6C8';
    barFrac = clamp(cur / 1.5, 0.18, 0.5);
  }

  ctx.save();
  ctx.translate(cx, cy);

  // 1. 3/4 顶面外壳深度斜坡
  ctx.fillStyle = '#0A0D14';
  ctx.beginPath();
  ctx.moveTo(-hw + 10, -hh);
  ctx.lineTo(-hw + 30, -hh - 22);
  ctx.lineTo(hw - 12, -hh - 22);
  ctx.lineTo(hw, -hh + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(phosphorFlood > 0.35 ? '#9EFFCA' : '#78ACE8', 0.30 * coldStrength + phosphorFlood * 0.20);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 橡胶支脚（与示波器齐平落于桌面）
  ctx.fillStyle = '#05070C';
  traceRoundedRect(ctx, -hw + 28, hh - 3, 52, 14, 4);
  ctx.fill();
  traceRoundedRect(ctx, hw - 80, hh - 3, 52, 14, 4);
  ctx.fill();

  // 2. 哑光炭黑工业机箱前面板（与新版示波器配色严格一致）
  const bodyGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  bodyGrad.addColorStop(0.0, '#141922');
  bodyGrad.addColorStop(0.42, '#0C0F16');
  bodyGrad.addColorStop(1.0, '#07090E');
  traceRoundedRect(ctx, -hw, -hh, w, h, 14);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  const rimGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  rimGrad.addColorStop(0.0, rgba(phosphorFlood > 0.35 ? '#BEFFDC' : '#9EC9FF', 0.52 * coldStrength + phosphorFlood * 0.25));
  rimGrad.addColorStop(0.45, rgba('#5474A2', 0.28 * coldStrength));
  rimGrad.addColorStop(1.0, rgba('#243045', 0.38));
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 顶栏极克制仪器铭牌
  ctx.font = `600 9.5px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#82A2CE', 0.56);
  ctx.fillText('KEITH-6485 // PRECISION AMMETER', -hw + 18, -hh + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba('#6986AE', 0.45);
  ctx.fillText('7½ DIGIT', hw - 18, -hh + 20);

  // 3. 嵌入式 VFD 荧光数字显示屏
  const dx = -hw + 18;
  const dy = -hh + 36;
  const dw = w - 36;
  const dh = 128;

  traceRoundedRect(ctx, dx, dy, dw, dh, 8);
  ctx.fillStyle = '#04080B';
  ctx.fill();
  ctx.strokeStyle = rgba('#3A5070', 0.55);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // VFD 屏内微弱荧光基底泛光（克制亮度 ≤ 68%，严守 42% 焦点层级，绝不抢示波器主戏！）
  const vfdDim = 0.68;
  if (powered > 0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const vg = ctx.createRadialGradient(0, dy + dh * 0.48, 12, 0, dy + dh * 0.48, dw * 0.52);
    vg.addColorStop(0.0, rgba(vfdCol, 0.09 * powered * vfdDim));
    vg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = vg;
    ctx.fillRect(dx + 2, dy + 2, dw - 4, dh - 4);
    ctx.restore();

    // 左上模式胶囊 (AC ~ / DC = / CLAMP!)
    traceRoundedRect(ctx, dx + 12, dy + 10, 68, 20, 3);
    ctx.fillStyle = rgba(vfdCol, 0.12 * powered * vfdDim);
    ctx.fill();
    ctx.strokeStyle = rgba(vfdCol, 0.52 * powered * vfdDim);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = `700 10px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(vfdCol, 0.78 * powered * vfdDim);
    ctx.fillText(modeTag, dx + 46, dy + 20.5);

    // 右上 4-WIRE / FILTER / 极性指示字（与 VFD 模式及示波器时序严格一致！）
    const rightIndStr = isRcFilterOn
      ? 'FILT: RC_ON'
      : isDcStage
        ? 'RECT: 1/2W'
        : isRev
          ? 'POL: -DC'
          : isChroma
            ? 'CPL: DC_DUAL'
            : 'SENS: 10nA';
    ctx.font = `600 9.5px ${FONTS.mono}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba('#82A8B8', 0.48 * powered * vfdDim);
    ctx.fillText(rightIndStr, dx + dw - 12, dy + 20);

    // 克制清晰高精度主数字读数
    ctx.font = `700 34px ${FONTS.mono}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(vfdCol, 0.14 * powered * vfdDim);
    ctx.fillText(displayStr, dx + dw - 16, dy + 68);
    ctx.restore();
    ctx.fillStyle = rgba(vfdCol, 0.76 * powered * vfdDim);
    ctx.fillText(displayStr, dx + dw - 16, dy + 68);

    // 底部 24 格实时电流水平条形刻度图 + 子状态字
    const bx0 = dx + 12;
    const by0 = dy + dh - 30;
    const bw = dw - 24;
    const segs = 24;
    const litSegs = Math.round(barFrac * segs);
    for (let i = 0; i < segs; i++) {
      const sx = bx0 + (i / segs) * bw;
      const sw = bw / segs - 2.5;
      ctx.fillStyle = i < litSegs ? rgba(i > 19 ? '#FF5E42' : vfdCol, 0.62 * powered * vfdDim) : rgba('#2A3C48', 0.28);
      ctx.fillRect(sx, by0, sw, 5);
    }

    ctx.font = `600 9.5px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = rgba(vfdCol, 0.50 * powered * vfdDim);
    ctx.fillText(subStr, dx + 12, dy + dh - 6);
  }

  // 4. 下半区：4 枚功能小键 + 量程小旋钮 + 3 个香蕉头输入端子 (HI A / LO / GND)
  const keyY = dy + dh + 18;
  const dcSwitchFlash = t >= 46.68 && t <= 47.24 ? Math.sin(clamp((t - 46.68) / 0.56, 0, 1) * Math.PI) : 0;
  const dcBtnCol = isRev ? '#6CEAFF' : isDizzy ? '#B4FFD8' : '#FFC05C';
  drawHardwareButton(
    ctx,
    -hw + 18,
    keyY,
    76,
    24,
    isDcCoupled ? 'DC =' : 'AC ~',
    isDcCoupled ? dcBtnCol : '#4CEEFF',
    powered * (0.85 + dcSwitchFlash * 0.4)
  );
  drawHardwareButton(ctx, -hw + 102, keyY, 76, 24, 'RANGE', '#38F59A', powered * 0.72);
  drawHardwareButton(
    ctx,
    -hw + 186,
    keyY,
    76,
    24,
    'FILTER',
    isRcFilterOn ? '#FFC05C' : '#38F59A',
    powered * (isRcFilterOn ? 1.0 : 0.42)
  );
  drawHardwareButton(ctx, -hw + 270, keyY, 82, 24, warnLed ? 'CLAMP' : 'ZERO', warnLed ? '#FF5238' : '#3CF2FF', warnLed ? 1.0 : powered * 0.55);

  // 底排左侧小型精度旋钮 + 右侧 3 个安全护套香蕉头端子
  const botY = hh - 56;
  drawRotaryEncoderKnob(ctx, -hw + 64, botY - 4, 21, 'NULL', {
    angle: -0.6 + (isDcCoupled ? 1.15 : 0) + (isRev ? -1.4 : 0),
    activity: dcSwitchFlash > 0.05 ? dcSwitchFlash : isClamp ? 0.8 : 0.08,
    warn: warnLed,
    accentHex: isDcCoupled ? dcBtnCol : null,
  });

  const drawBananaJack = (jx, jy, ringCol, lbl) => {
    ctx.save();
    ctx.translate(jx, jy);
    ctx.fillStyle = '#06080E';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(ringCol, 0.78);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#182130';
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#05070C';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, TAU);
    ctx.fill();
    ctx.font = `600 9.5px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = rgba('#8CA6CC', 0.72);
    ctx.fillText(lbl, 0, 19);
    ctx.restore();
  };

  drawBananaJack(26, botY, '#E84A5F', 'HI 10A');
  drawBananaJack(92, botY, '#687C9C', 'LO COM');
  drawBananaJack(158, botY, '#36C87E', 'GUARD');

  // 来自左侧示波器屏幕的微弱反光漫射到电流表左侧边框
  if (phosphorFlood > 0.03 || chromaSpill > 0.03 || warmSpill > 0.03) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sc = warmSpill > 0.3 ? '#FF9E5E' : chromaSpill > 0.15 ? '#FF52A8' : '#7CFFC0';
    const sa = warmSpill > 0.3 ? 0.18 * warmSpill : chromaSpill > 0.15 ? 0.16 * chromaSpill : 0.24 * phosphorFlood;
    const edgeG = ctx.createLinearGradient(-hw, 0, -hw + 72, 0);
    edgeG.addColorStop(0, rgba(sc, sa));
    edgeG.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = edgeG;
    traceRoundedRect(ctx, -hw, -hh, 72, h, 14);
    ctx.fill();
    ctx.restore();
  }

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

  const p1 = toWorld(228, 224); // CH1 X BNC jack
  const p2 = toWorld(294, 224); // CH2 Y BNC jack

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
 * 绘制来自屏幕外左上方的午夜冷光体积光束 + 48 颗悬浮微尘（无画内台灯实体，与 LiDAR 房间左区台灯空间严格一致！）
 */
function drawOverheadOffscreenLight(ctx, t, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, lampFlicker = 1 } = lighting;
  const coldStrength = clamp((1 - warmSpill * 0.72) * lampFlicker, 0.14, 1);
  // 紧贴曲面 CRT 玻璃的起止两段柔和收起外部光锥，避免斜切全屏玻璃
  const coneEnvelope = smoothstep(29.88, 30.55, t) * (1 - smoothstep(56.85, 58.00, t));
  const coneStrength = coldStrength * coneEnvelope * (1 - phosphorFlood * 0.42);
  if (coneStrength <= 0.01) return;

  // 光源位于画面外左上方 (LiDAR 房间电脑显示器更左侧的建筑师台灯位置)
  const srcX = 110;
  const srcY = -170;
  const beamAngle = 0.96; // 斜向下右照射笔筒、示波器顶缘与桌面
  const cosA = Math.cos(beamAngle);
  const sinA = Math.sin(beamAngle);
  const perpX = -sinA;
  const perpY = cosA;

  const mouthHalf = 210;
  const coneLen = 1320;
  const farHalf = 740;
  const farCx = srcX + cosA * coneLen;
  const farCy = srcY + sinA * coneLen;

  const pL0 = { x: srcX + perpX * mouthHalf, y: srcY + perpY * mouthHalf };
  const pR0 = { x: srcX - perpX * mouthHalf, y: srcY - perpY * mouthHalf };
  const pL1 = { x: farCx + perpX * farHalf, y: farCy + perpY * farHalf };
  const pR1 = { x: farCx - perpX * farHalf, y: farCy - perpY * farHalf };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 柔和宽幅屏外顶光体积束
  const coneGrad = ctx.createLinearGradient(srcX, srcY, farCx, farCy);
  coneGrad.addColorStop(0.0, rgba('#C2E2FF', 0.17 * coneStrength));
  coneGrad.addColorStop(0.28, rgba('#8EC2FF', 0.095 * coneStrength));
  coneGrad.addColorStop(0.65, rgba('#689EE6', 0.036 * coneStrength));
  coneGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(pL0.x, pL0.y);
  ctx.lineTo(pL1.x, pL1.y);
  ctx.lineTo(pR1.x, pR1.y);
  ctx.lineTo(pR0.x, pR0.y);
  ctx.closePath();
  ctx.fill();

  // 核心冷白光脊
  const coreGrad = ctx.createLinearGradient(srcX, srcY, srcX + cosA * 760, srcY + sinA * 760);
  coreGrad.addColorStop(0.0, rgba('#E2F2FF', 0.16 * coneStrength));
  coreGrad.addColorStop(0.45, rgba('#9EC9FF', 0.055 * coneStrength));
  coreGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(srcX + perpX * 85, srcY + perpY * 85);
  ctx.lineTo(srcX + cosA * 760 + perpX * 320, srcY + sinA * 760 + perpY * 320);
  ctx.lineTo(srcX + cosA * 760 - perpX * 320, srcY + sinA * 760 - perpY * 320);
  ctx.lineTo(srcX - perpX * 85, srcY - perpY * 85);
  ctx.closePath();
  ctx.fill();

  // 2. 光锥内部 48 颗缓慢漂浮的冷光微尘
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pL0.x, pL0.y);
  ctx.lineTo(pL1.x, pL1.y);
  ctx.lineTo(pR1.x, pR1.y);
  ctx.lineTo(pR0.x, pR0.y);
  ctx.closePath();
  ctx.clip();

  for (let i = 0; i < DUST_COUNT; i++) {
    const vPos = (DUST_V[i] + t * DUST_SPEED[i] * 0.55) % 1;
    const uPos = clamp(DUST_U[i] + Math.sin(t * 0.52 + DUST_PHASE[i]) * 0.05, 0.06, 0.94);
    const leftX = lerp(pL0.x, pL1.x, vPos);
    const leftY = lerp(pL0.y, pL1.y, vPos);
    const rightX = lerp(pR0.x, pR1.x, vPos);
    const rightY = lerp(pR0.y, pR1.y, vPos);
    const mx = lerp(leftX, rightX, uPos);
    const my = lerp(leftY, rightY, uPos);

    const edgeSoft = Math.sin(uPos * Math.PI) * (1 - vPos * 0.65);
    const twinkle = 0.55 + 0.45 * Math.sin(t * 1.9 + DUST_PHASE[i] * 2.0);
    const ma = edgeSoft * twinkle * 0.52 * coneStrength;
    if (ma < 0.02) continue;

    ctx.fillStyle = rgba('#D4ECFF', ma);
    ctx.beginPath();
    ctx.arc(mx, my, DUST_R[i], 0, TAU);
    ctx.fill();
  }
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
 * 绘制自切换背光 AC / DC 耦合翘板按键（严格对齐歌词唱出 "DC" 的 46.68s 自主机械咔嗒切至 DC 琥珀发光 + 闪晕！）
 */
function drawAcDcCouplingSwitch(ctx, x, y, w, h, t) {
  const isDc = t >= 46.68;
  const snapFlash = t >= 46.68 && t <= 47.24 ? Math.sin(clamp((t - 46.68) / 0.56, 0, 1) * Math.PI) : 0;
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
 * 绘制右侧全自动仪器控制面板（含 6 枚自旋转旋钮、AC/DC 自切换耦合键与 4 个 BNC 端口，严格对齐新版鱼眼图示波器按钮！）
 */
function drawControlPanel(ctx, t, beat, knobs, lighting) {
  const { warmSpill = 0, phosphorFlood = 0, chromaSpill = 0 } = lighting;
  const px = 186;
  const py = -242;
  const pw = 264;
  const ph = 484;

  // 控制区沉入面板底板（深炭黑工业漆面，无缝呼应新版鱼眼实图边框）
  traceRoundedRect(ctx, px, py, pw, ph, 10);
  ctx.fillStyle = '#07090E';
  ctx.fill();
  ctx.strokeStyle = rgba('#324462', 0.42);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // 分区丝印分隔线与大纲标题
  ctx.strokeStyle = rgba('#364968', 0.34);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 12, -130);
  ctx.lineTo(px + pw - 12, -130);
  ctx.moveTo(px + 12, 16);
  ctx.lineTo(px + pw - 12, 16);
  ctx.moveTo(px + 12, 164);
  ctx.lineTo(px + pw - 12, 164);
  ctx.stroke();

  ctx.font = `600 10px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = rgba('#82A4D4', 0.66);
  ctx.fillText('ACQUIRE // TRIGGER', px + 14, py + 11);
  ctx.fillText('VERTICAL  CH1 / INT / CH2', px + 14, -120);
  ctx.fillText('HORIZONTAL // XY PHASE', px + 14, 25);
  ctx.fillText('INPUT  1MΩ // 18pF', px + 14, 173);

  // 硬件指示按键状态
  const powered = smoothstep(29.82, 30.18, t);
  const unlockMode = (t >= 39.78 && t < 44.62) || (t >= 55.60 && t < 58.95);
  const clampMode = t >= 43.25 && t < 44.62;
  const unlockFlicker = unlockMode ? 0.45 + 0.55 * Math.abs(Math.sin(t * 28.0 + (beat?.pulse || 0) * 4)) : 0;
  const trigPulse = clamp(0.65 + (beat?.pulse || 0) * 0.35, 0, 1);

  drawHardwareButton(ctx, px + 14, py + 31, 78, 24, 'RUN/STOP', '#38F59A', powered);
  const isYtPhase = (t >= 37.2 && t < 39.8) || (t >= 44.51 && t < 48.30) || (t >= 51.90 && t < 55.60);
  drawHardwareButton(ctx, px + 98, py + 31, 74, 24, 'XY MODE', '#3CF2FF', powered * (isYtPhase ? 0.45 : 1.0));
  drawHardwareButton(
    ctx,
    px + 14,
    py + 62,
    78,
    24,
    clampMode ? 'CLIP' : unlockMode ? 'UNLOCK' : "TRIG'D",
    clampMode ? '#FF5238' : unlockMode ? '#FFB03B' : '#38F59A',
    unlockMode ? unlockFlicker : powered * trigPulse
  );
  // 背光 AC / DC 耦合翘板切换键（精准在 46.68s 唱出 "DC" 时机械咔嗒切至 DC 琥珀光）
  drawAcDcCouplingSwitch(ctx, px + 98, py + 62, 74, 24, t);

  // 6 枚全自动机械旋钮
  drawRotaryEncoderKnob(ctx, px + 216, py + 60, 23, 'TRIG LVL', knobs.trig);
  drawRotaryEncoderKnob(ctx, px + 58, -64, 24, 'CH1 V/DIV', knobs.ch1);
  drawRotaryEncoderKnob(ctx, px + 132, -68, 16, 'INTENS', knobs.intens);
  drawRotaryEncoderKnob(ctx, px + 204, -64, 24, 'CH2 V/DIV', knobs.ch2);
  drawRotaryEncoderKnob(ctx, px + 70, 88, 28, 'TIME/DIV', knobs.timeDiv);
  drawRotaryEncoderKnob(ctx, px + 192, 88, 24, 'PHASE', knobs.phase);

  // 通道启用小按键（统一保留经典绿灯风格，与新版鱼眼示波器右侧按钮呼应！）
  drawHardwareButton(ctx, px + 28, -12, 68, 19, 'CH1 ON', '#38F59A', powered);
  drawHardwareButton(ctx, px + 164, -12, 68, 19, 'CH2 ON', '#38F59A', powered);

  // 底部 4 个 BNC 同轴接口（CH1 X 与 CH2 Y 已接入悬垂电缆）
  const bncY = 216;
  drawBncPort(ctx, px + 42, bncY, 'CH1 X', true);
  drawBncPort(ctx, px + 108, bncY, 'CH2 Y', true);
  drawBncPort(ctx, px + 170, bncY, 'CH3', false);
  drawBncPort(ctx, px + 228, bncY, 'EXT', false);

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
    const wEdge = ctx.createLinearGradient(px, 0, px + 88, 0);
    wEdge.addColorStop(0, rgba(spillCol, spillA));
    wEdge.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wEdge;
    traceRoundedRect(ctx, px, py, 88, ph, 10);
    ctx.fill();
    ctx.restore();
  }

  // 56.80–58.45s 贴屏特写渐暗罩层：让右侧控制面板自然沉入深暗低饱和背景，与 59.40s 实图右缘暗调硬件无缝衔接！
  const closeupPanelDim = smoothstep(56.80, 58.45, t) * (1 - smoothstep(59.35, 59.48, t));
  if (closeupPanelDim > 0.01) {
    ctx.save();
    traceRoundedRect(ctx, px - 2, py - 2, pw + 4, ph + 4, 12);
    ctx.fillStyle = rgba('#04060A', 0.56 * closeupPanelDim);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * 绘制水平摆正台式示波器机箱 + 曲面 CRT 凹框 + 调用内部荧光屏绘制回调
 */
function drawOscilloscopeChassis(ctx, t, beat, knobs, lighting, drawScreenContent) {
  const { warmSpill = 0, beamPower = 0.85, phosphorFlood = 0, chromaSpill = 0, lampFlicker = 1 } = lighting;
  ctx.save();
  ctx.translate(SCOPE_CX, SCOPE_CY);
  ctx.rotate(SCOPE_TILT);

  const cw = 940;
  const ch = 556;
  const hw = cw * 0.5;
  const hh = ch * 0.5;
  const coldStrength = clamp((1 - warmSpill * 0.72) * lampFlicker, 0.16, 1);

  // 1. 3/4 顶面立体斜坡外壳（深炭黑工业漆面，与新版鱼眼示波器壳体材质统一）
  ctx.fillStyle = '#0A0D13';
  ctx.beginPath();
  ctx.moveTo(-hw + 14, -hh);
  ctx.lineTo(-hw + 44, -hh - 28);
  ctx.lineTo(hw - 14, -hh - 28);
  ctx.lineTo(hw, -hh + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(phosphorFlood > 0.35 ? '#9EFFCA' : '#7EB6F5', 0.34 * coldStrength + phosphorFlood * 0.24);
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 顶盖散热百叶窗细槽
  ctx.strokeStyle = rgba('#04050A', 0.92);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let vx = -330; vx <= 320; vx += 26) {
    ctx.moveTo(vx, -hh - 20);
    ctx.lineTo(vx + 12, -hh - 8);
  }
  ctx.stroke();

  // 机身底部橡胶支脚
  ctx.fillStyle = '#05070B';
  traceRoundedRect(ctx, -hw + 58, hh - 4, 82, 18, 5);
  ctx.fill();
  traceRoundedRect(ctx, hw - 140, hh - 4, 82, 18, 5);
  ctx.fill();

  // 2. 前面板主壳体（深哑光黑曜石工业金属，匹配新版鱼眼实图边框）
  const bodyGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  bodyGrad.addColorStop(0.0, '#131822');
  bodyGrad.addColorStop(0.35, '#0B0E15');
  bodyGrad.addColorStop(1.0, '#06080D');
  traceRoundedRect(ctx, -hw, -hh, cw, ch, 16);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // 顶部受屏外冷光照射的锐利金属高光边线
  const rimGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  rimGrad.addColorStop(0.0, rgba(phosphorFlood > 0.35 ? '#C4FFE0' : '#A6D2FF', 0.58 * coldStrength + phosphorFlood * 0.25));
  rimGrad.addColorStop(0.45, rgba('#5474A2', 0.30 * coldStrength));
  rimGrad.addColorStop(1.0, rgba('#202B3F', 0.42));
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 四个机身内六角定位螺钉
  for (const [sx, sy] of [
    [-hw + 16, -hh + 16],
    [hw - 16, -hh + 16],
    [-hw + 16, hh - 16],
    [hw - 16, hh - 16],
  ]) {
    ctx.fillStyle = '#090C13';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.8, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#6F8BB5', 0.32);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 3. 左侧深凹曲面 CRT 遮光框与内斜壁
  const hoodX = CRT_LOCAL_X - CRT_W * 0.5 - 22;
  const hoodY = CRT_LOCAL_Y - CRT_H * 0.5 - 22;
  const hoodW = CRT_W + 44;
  const hoodH = CRT_H + 44;

  traceRoundedRect(ctx, hoodX, hoodY, hoodW, hoodH, 22);
  const hoodGrad = ctx.createLinearGradient(hoodX, hoodY, hoodX + hoodW, hoodY + hoodH);
  hoodGrad.addColorStop(0.0, '#05070B');
  hoodGrad.addColorStop(0.5, '#090C14');
  hoodGrad.addColorStop(1.0, '#121825');
  ctx.fillStyle = hoodGrad;
  ctx.fill();
  ctx.strokeStyle = rgba('#6A90C4', 0.24 * coldStrength);
  ctx.lineWidth = 1.2;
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

  // 1. 深夜实验室内景 + 置物架 + 左边显示器暗影 + 水平工作台 + 左侧金属笔筒
  drawMidnightRoomAndDesk(ctx, w, h, t, beat, lighting);

  // 2. 垂落桌前的同轴 BNC 电缆
  drawDrapedCoaxCables(ctx, { cx: SCOPE_CX, cy: SCOPE_CY }, lighting);

  // 3. 右侧台式高精度电流表（作为低存在感配角置于右侧，35s 推镜后自然边缘化！）
  drawBenchtopAmmeter(ctx, 1660, 632, t, beat, lighting);

  // 4. 水平摆正台式示波器机箱 + 全自动自转旋钮 + 曲面 CRT 内容
  drawOscilloscopeChassis(ctx, t, beat, knobs, lighting, drawScreenContent);

  // 5. 屏外左上方冷蓝体积光束与 48 颗悬浮微尘（无画内台灯实体）
  drawOverheadOffscreenLight(ctx, t, lighting);

  ctx.restore();
}
