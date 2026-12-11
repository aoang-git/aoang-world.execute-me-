/**
 * V4.0 语域 B：建筑蓝图 / 三墨版画冲击板套件 (PRINT_PLATE)
 * 灵感借鉴 Nyankomintsu v4 Three-Ink Lithograph & TQSY114514：
 *   - 米白档案纸底色 (#ECEAE3) + 碳黑主墨 (#12151E) + 钴蓝结构墨 (#2A4AFF) + 绯红/暖金信号墨 (#E82874 / #D9961E)
 *   - 专用于强节拍瞬闪（如 4.00s OBJECT CREATION 蓝图板、59.32s 副歌 1 反转、118.0s NO_ACK 失联板、159s 超频板）
 *   - 打破 3.5 分钟全程黑底霓虹的视觉疲劳，带来日本动画 OP 级平面张力
 */

import { FONTS, rgba } from '../../engine/theme.js';
import { clamp, TAU } from '../../engine/math.js';

/**
 * 绘制精细四角套准十字与档案网格底纹（三墨印刷工艺细节）
 */
function drawLithoPlateChrome(ctx, w, h, inkPrimary, inkBlue, inkSignal, headerLeft, headerRight, alpha) {
  // 极细 1px 档案工程框线与对准十字
  const m = 44;
  ctx.strokeStyle = rgba(inkPrimary, 0.22 * alpha);
  ctx.lineWidth = 1;
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);

  // 稀薄建筑毫米刻度线
  ctx.strokeStyle = rgba(inkBlue, 0.12 * alpha);
  ctx.beginPath();
  for (let x = m + 80; x < w - m; x += 80) {
    ctx.moveTo(x, m);
    ctx.lineTo(x, m + 10);
    ctx.moveTo(x, h - m);
    ctx.lineTo(x, h - m - 10);
  }
  ctx.stroke();

  // 四角印刷套准靶心
  const corners = [
    [m, m],
    [w - m, m],
    [m, h - m],
    [w - m, h - m],
  ];
  ctx.strokeStyle = rgba(inkSignal, 0.65 * alpha);
  ctx.lineWidth = 1.1;
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx + 14, cy);
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx, cy + 14);
    ctx.stroke();
  }

  // 顶部与底部档案注记
  ctx.font = `600 12px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(inkPrimary, 0.78 * alpha);
  ctx.textAlign = 'left';
  ctx.fillText(headerLeft, m + 20, m + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(inkBlue, 0.85 * alpha);
  ctx.fillText(headerRight, w - m - 20, m + 24);
}

/**
 * 渲染米白三墨正交 URDF 蓝图冲击板（4.00s OBJECT CREATION 强鼓点瞬闪用）
 */
export function drawUrdfBlueprintPlate(ctx, w, h, opts = {}) {
  const {
    alpha = 1.0,
    misreg = 2.5,
    title = 'OBJECT CREATION',
    code = 'SPEC // URDF_12DOF_BIPED // REV 04',
    subRight = 'MASS 42.0KG  ·  LINKS 18  ·  G -9.81',
  } = opts;

  if (alpha <= 0.01) return;
  const paper = '#ECEAE3';
  const ink = '#12151E';
  const blue = '#2C4CFF';
  const magenta = '#E82874';
  const gold = '#D9961E';

  ctx.save();
  ctx.fillStyle = rgba(paper, alpha);
  ctx.fillRect(0, 0, w, h);

  drawLithoPlateChrome(ctx, w, h, ink, blue, magenta, code, subRight, alpha);

  const cx = w * 0.5;
  const cy = h * 0.49;

  // 正交三视图比例参考圆与基准轴（带 2.5px 三墨轻微套印错位感）
  const drawOrthoLines = (ox, oy, col, lw, a) => {
    ctx.strokeStyle = rgba(col, a * alpha);
    ctx.lineWidth = lw;
    ctx.beginPath();
    // 主垂直中心轴与水平骨盆/肩线/头冠参考线
    ctx.moveTo(cx + ox, 120 + oy);
    ctx.lineTo(cx + ox, h - 120 + oy);
    for (const dy of [-250, -140, 15, 190, 310]) {
      ctx.moveTo(cx - 260 + ox, cy + dy + oy);
      ctx.lineTo(cx + 260 + ox, cy + dy + oy);
    }
    ctx.stroke();

    // 蓝图人偶正交测绘轮廓（流线头壳 + 猫耳角线 + 双声学丸子舱 + 收腰胸廓 + 纤长下肢与平衡尾弧）
    ctx.beginPath();
    ctx.arc(cx + ox, cy - 195 + oy, 50, 0, TAU);
    ctx.stroke();

    // 猫耳正交测绘角线与侧耳声学舱
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 42 + ox, cy - 224 + oy);
      ctx.lineTo(cx + s * 62 + ox, cy - 294 + oy);
      ctx.lineTo(cx + s * 14 + ox, cy - 242 + oy);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + s * 56 + ox, cy - 210 + oy, 16, 0, TAU);
      ctx.stroke();
    }

    // 流线收腰胸廓 + 骨盆菱形测绘线
    ctx.beginPath();
    ctx.moveTo(cx - 58 + ox, cy - 122 + oy);
    ctx.lineTo(cx + 58 + ox, cy - 122 + oy);
    ctx.lineTo(cx + 32 + ox, cy - 18 + oy);
    ctx.lineTo(cx - 32 + ox, cy - 18 + oy);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 32 + ox, cy - 18 + oy);
    ctx.lineTo(cx + 32 + ox, cy - 18 + oy);
    ctx.lineTo(cx + 46 + ox, cy + 44 + oy);
    ctx.lineTo(cx + ox, cy + 72 + oy);
    ctx.lineTo(cx - 46 + ox, cy + 44 + oy);
    ctx.closePath();
    ctx.stroke();

    // 双腿中心线与关节圈 + S 形平衡尾曲线
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 30 + ox, cy + 56 + oy);
      ctx.lineTo(cx + s * 36 + ox, cy + 305 + oy);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + s * 33 + ox, cy + 185 + oy, 11, 0, TAU);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx + 36 + ox, cy + 42 + oy);
    ctx.bezierCurveTo(cx + 125 + ox, cy + 78 + oy, cx + 165 + ox, cy - 12 + oy, cx + 148 + ox, cy - 92 + oy);
    ctx.stroke();

    // 黄金外接比例圆
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, 305, 0, TAU);
    ctx.stroke();
  };

  // 三墨套印叠加
  drawOrthoLines(-misreg, 0, blue, 1.2, 0.55);
  drawOrthoLines(misreg, 1, magenta, 1.0, 0.35);
  drawOrthoLines(0, 0, ink, 1.5, 0.88);

  // 左右非对称光学传感器色标与微米 ✦ 标记
  ctx.fillStyle = rgba(magenta, 0.92 * alpha);
  ctx.beginPath();
  ctx.arc(cx - 18, cy - 195, 6, 0, TAU);
  ctx.fill();

  ctx.fillStyle = rgba(gold, 0.95 * alpha);
  ctx.beginPath();
  ctx.arc(cx + 18, cy - 195, 6, 0, TAU);
  ctx.fill();

  // 巨幅版画衬线/无衬线冲击标题（极高平面辨识度）
  ctx.font = `800 84px ${FONTS.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(blue, 0.24 * alpha);
  ctx.fillText(title, cx - misreg * 1.4, cy + 12);
  ctx.fillStyle = rgba(ink, 0.92 * alpha);
  ctx.fillText(title, cx, cy + 12);

  // 右下机械尺寸标注
  ctx.font = `600 12px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(ink, 0.65 * alpha);
  ctx.fillText('H = 1580mm  |  DOF = 12  |  TAIL_LINKS = 06', w - 66, h - 66);

  ctx.restore();
}

/**
 * 渲染通用极简三墨文字冲击板（用于 59.32s 副歌 1、118.0s NO_ACK 失联、159s 超频等瞬间反转）
 */
export function drawInvertedImpactPlate(ctx, w, h, opts = {}) {
  const {
    alpha = 1.0,
    headline = 'NO_ACK',
    codeLeft = 'ERR // 0x00',
    codeRight = 'SDA_FLOAT',
    accent = '#E82874',
    invertedDark = false,
  } = opts;

  if (alpha <= 0.01) return;
  const bg = invertedDark ? '#111318' : '#ECEAE3';
  const fg = invertedDark ? '#ECEAE3' : '#12151E';
  const blue = '#2C4CFF';

  ctx.save();
  ctx.fillStyle = rgba(bg, alpha);
  ctx.fillRect(0, 0, w, h);

  drawLithoPlateChrome(ctx, w, h, fg, blue, accent, codeLeft, codeRight, alpha);

  const cx = w * 0.5;
  const cy = h * 0.5;

  // 粗重版画裁切线
  ctx.strokeStyle = rgba(accent, 0.85 * alpha);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.16, cy - 84);
  ctx.lineTo(w * 0.84, cy - 84);
  ctx.moveTo(w * 0.16, cy + 84);
  ctx.lineTo(w * 0.84, cy + 84);
  ctx.stroke();

  ctx.font = `900 116px ${FONTS.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(accent, 0.35 * alpha);
  ctx.fillText(headline, cx + 4, cy + 2);
  ctx.fillStyle = rgba(fg, 0.95 * alpha);
  ctx.fillText(headline, cx, cy);

  ctx.restore();
}

/**
 * 辅助：在三墨档案板上绘制锐利几何 4 芒星徽 (✦)
 */
function drawPlateStarGlyph(ctx, x, y, r, col, alpha) {
  const t = Math.max(1.2, r * 0.14);
  ctx.fillStyle = rgba(col, alpha);
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x - t, y - t);
  ctx.lineTo(x, y - r);
  ctx.lineTo(x + t, y - t);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + t, y + t);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - t, y + t);
  ctx.closePath();
  ctx.fill();
}

/**
 * 辅助：在三墨档案板上绘制带四角星 ✦ 替换字形的粗体标题
 */
function drawPlateHeadlineWithStar(ctx, text, cx, cy, fontSize, fgHex, accentHex, misreg, alpha) {
  ctx.font = `900 ${fontSize}px ${FONTS.display}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const chars = [...text];
  const spacing = fontSize * 0.08;
  const widths = chars.map((ch) => (ch === '✦' ? fontSize * 0.72 : ctx.measureText(ch).width));
  const totalW = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
  let curX = cx - totalW * 0.5;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cw = widths[i];
    const x = curX + cw * 0.5;
    if (ch === '✦') {
      drawPlateStarGlyph(ctx, x - misreg, cy, fontSize * 0.44, accentHex, 0.42 * alpha);
      drawPlateStarGlyph(ctx, x, cy, fontSize * 0.44, fgHex, 0.95 * alpha);
    } else {
      ctx.fillStyle = rgba(accentHex, 0.28 * alpha);
      ctx.fillText(ch, x - misreg * 1.3, cy + 1.5);
      ctx.fillStyle = rgba(fgHex, 0.95 * alpha);
      ctx.fillText(ch, x, cy);
    }
    curX += cw + spacing;
  }
}

/**
 * V5.0 语域 C 蓝图冲击板 1 (4.00s OBJECT CREATI✦N)：
 * 零人形火柴人！纯正 FOC Clarke/Park d-q 矢量相量圆 + 3 相 U/V/W 轴刻度 + 12-DOF 矩阵括号 + ✦ 几何准星
 */
export function drawFocControlBlueprintPlate(ctx, w, h, opts = {}) {
  const {
    alpha = 1.0,
    misreg = 2.6,
    title = 'OBJECT CREATI✦N',
    code = 'SPEC // FOC_12DOF_PARK_CLARKE // REV 05',
    subRight = 'VBUS 48.0V  ·  20.0kHz ISR  ·  G -9.81',
  } = opts;

  if (alpha <= 0.01) return;
  const paper = '#ECEAE3';
  const ink = '#12151E';
  const blue = '#2C4CFF';
  const magenta = '#E82874';
  const gold = '#C88412';

  ctx.save();
  ctx.fillStyle = rgba(paper, alpha);
  ctx.fillRect(0, 0, w, h);

  drawLithoPlateChrome(ctx, w, h, ink, blue, magenta, code, subRight, alpha);

  const cx = w * 0.5;
  const cy = h * 0.5;

  const drawVectorSchematic = (ox, oy, col, lw, a) => {
    ctx.strokeStyle = rgba(col, a * alpha);
    ctx.lineWidth = lw;

    // 1. Clarke/Park 同心校准矢量圆 (r = 165, 272, 348)
    for (const r of [165, 272, 348]) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, r, 0, TAU);
      ctx.stroke();
    }

    // 30° 精细分度刻度
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      const inner = deg % 30 === 0 ? 334 : 342;
      ctx.beginPath();
      ctx.moveTo(cx + ox + Math.cos(rad) * inner, cy + oy + Math.sin(rad) * inner);
      ctx.lineTo(cx + ox + Math.cos(rad) * 356, cy + oy + Math.sin(rad) * 356);
      ctx.stroke();
    }

    // 2. 静止 3 相 U / V / W 轴 (0°, 120°, 240°)
    for (let k = 0; k < 3; k++) {
      const rad = (k * 120 - 90) * (Math.PI / 180);
      ctx.beginPath();
      ctx.moveTo(cx + ox - Math.cos(rad) * 395, cy + oy - Math.sin(rad) * 395);
      ctx.lineTo(cx + ox + Math.cos(rad) * 395, cy + oy + Math.sin(rad) * 395);
      ctx.stroke();
    }

    // 3. 旋转 d-q 正交参考系（旋转角 theta_e = 34°）
    const theta = -0.58;
    const drawRay = (ang, len) => {
      const ex = cx + ox + Math.cos(ang) * len;
      const ey = cy + oy + Math.sin(ang) * len;
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      // 箭头尖刺
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang - 0.35) * 14, ey - Math.sin(ang - 0.35) * 14);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang + 0.35) * 14, ey - Math.sin(ang + 0.35) * 14);
      ctx.stroke();
    };
    drawRay(theta, 310);                 // d-axis
    drawRay(theta - Math.PI * 0.5, 310); // q-axis

    // 4. 左右 12-DOF 控制矩阵括号框线
    const bx = 540;
    const bh = 210;
    for (const s of [-1, 1]) {
      const x = cx + ox + s * bx;
      ctx.beginPath();
      ctx.moveTo(x - s * 22, cy + oy - bh);
      ctx.lineTo(x, cy + oy - bh);
      ctx.lineTo(x, cy + oy + bh);
      ctx.lineTo(x - s * 22, cy + oy + bh);
      ctx.stroke();
    }
  };

  // 三墨轻微套印错位叠加
  drawVectorSchematic(-misreg, 0, blue, 1.15, 0.52);
  drawVectorSchematic(misreg, 1, magenta, 0.95, 0.34);
  drawVectorSchematic(0, 0, ink, 1.35, 0.72);

  // 合成定子电流矢量 I_s (洋红信号墨) 与相位角弧 theta_e (钴蓝墨)
  const isAng = -1.12;
  const isLen = 272;
  ctx.strokeStyle = rgba(magenta, 0.9 * alpha);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(isAng) * isLen, cy + Math.sin(isAng) * isLen);
  ctx.stroke();

  ctx.strokeStyle = rgba(blue, 0.85 * alpha);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, isAng, -0.58);
  ctx.stroke();

  // 中心几何 4 芒星准星 + 左右异色传感器校验点 (无任何人形线条)
  drawPlateStarGlyph(ctx, cx, cy, 24, magenta, 0.35 * alpha);
  drawPlateStarGlyph(ctx, cx, cy, 18, ink, 0.85 * alpha);

  // 相量轴与 12-DOF 矩阵文字标注
  ctx.font = `600 13px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(ink, 0.78 * alpha);
  ctx.textAlign = 'center';
  ctx.fillText('PHASE_U (0°)', cx, cy - 412);
  ctx.fillText('PHASE_V (120°)', cx + 382, cy + 216);
  ctx.fillText('PHASE_W (240°)', cx - 382, cy + 216);

  ctx.fillStyle = rgba(magenta, 0.92 * alpha);
  ctx.fillText('I_s = Id + j·Iq', cx + Math.cos(isAng) * 300 + 26, cy + Math.sin(isAng) * 288);
  ctx.fillStyle = rgba(blue, 0.9 * alpha);
  ctx.fillText('d-AXIS', cx + Math.cos(-0.58) * 336, cy + Math.sin(-0.58) * 336);
  ctx.fillText('q-AXIS', cx + Math.cos(-0.58 - Math.PI * 0.5) * 336, cy + Math.sin(-0.58 - Math.PI * 0.5) * 336);

  ctx.font = `600 12px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(ink, 0.72 * alpha);
  ctx.fillText('q_des ∈ R^12', cx - 640, cy - 160);
  ctx.fillText('τ = J^T·F + Kp·e', cx - 640, cy - 134);
  ctx.fillText('Id_ref = 0.00 A', cx - 640, cy + 140);
  ctx.fillStyle = rgba(gold, 0.92 * alpha);
  ctx.fillText('PWM_SVM = 20.0kHz', cx - 640, cy + 166);

  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(ink, 0.72 * alpha);
  ctx.fillText('ENC_12DOF // LOCK', cx + 640, cy - 160);
  ctx.fillText('CLARK/PARK -> DQ', cx + 640, cy - 134);
  ctx.fillText('SEED: 0x594F55', cx + 640, cy + 140);
  ctx.fillStyle = rgba(magenta, 0.88 * alpha);
  ctx.fillText('TOK: 0x46495348', cx + 640, cy + 166);

  // 中央粗体三墨标题（带纯黑底白描边裁切条，极致清晰）
  ctx.fillStyle = rgba(paper, 0.88 * alpha);
  ctx.fillRect(cx - 460, cy - 58, 920, 116);
  ctx.strokeStyle = rgba(ink, 0.72 * alpha);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 460, cy - 58);
  ctx.lineTo(cx + 460, cy - 58);
  ctx.moveTo(cx - 460, cy + 58);
  ctx.lineTo(cx + 460, cy + 58);
  ctx.stroke();

  drawPlateHeadlineWithStar(ctx, title, cx, cy + 2, 78, ink, blue, misreg, alpha);

  ctx.font = `600 12px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(ink, 0.65 * alpha);
  ctx.fillText('DOF = 12  |  FOC_BW = 1.2kHz  |  CAN_FD = 5Mbps', w - 66, h - 66);

  ctx.restore();
}

/**
 * V5.0 语域 C 蓝图冲击板 2 (16.00s SIMULATI✦N)：
 * 阶跃响应阻尼曲线 + 相平面收敛螺线 + 精细刻尺 + 三墨粗体 SIMULATI✦N
 */
export function drawSimulationPhasePlate(ctx, w, h, opts = {}) {
  const {
    alpha = 1.0,
    misreg = 2.6,
    title = 'SIMULATI✦N',
    codeLeft = 'EPISODE // 0001',
    codeRight = 'FOC_IQ: 18.9A  ·  20.0kHz  ·  G -9.81',
  } = opts;

  if (alpha <= 0.01) return;
  const paper = '#ECEAE3';
  const ink = '#12151E';
  const blue = '#2C4CFF';
  const magenta = '#E82874';

  ctx.save();
  ctx.fillStyle = rgba(paper, alpha);
  ctx.fillRect(0, 0, w, h);

  drawLithoPlateChrome(ctx, w, h, ink, blue, magenta, codeLeft, codeRight, alpha);

  const cx = w * 0.5;
  const cy = h * 0.5;

  // 背景控制理论阶跃响应曲线 (欠阻尼二阶系统收敛至 1.0 稳态线)
  const plotX0 = w * 0.12;
  const plotX1 = w * 0.88;
  const baseLineY = cy + 165;
  const setPointY = cy - 125;

  // 刻度网格与目标稳态虚线
  ctx.strokeStyle = rgba(ink, 0.16 * alpha);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(plotX0, baseLineY);
  ctx.lineTo(plotX1, baseLineY);
  ctx.moveTo(plotX0, setPointY - 120);
  ctx.lineTo(plotX0, baseLineY + 24);
  ctx.stroke();

  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = rgba(blue, 0.45 * alpha);
  ctx.beginPath();
  ctx.moveTo(plotX0, setPointY);
  ctx.lineTo(plotX1, setPointY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 阶跃响应曲线（三墨双线）
  const drawStepCurve = (ox, col, lw, a) => {
    ctx.strokeStyle = rgba(col, a * alpha);
    ctx.lineWidth = lw;
    ctx.beginPath();
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const tau = u * 9.5;
      const yNorm = 1 - Math.exp(-0.48 * tau) * (Math.cos(2.35 * tau) + 0.2 * Math.sin(2.35 * tau));
      const sx = plotX0 + u * (plotX1 - plotX0) + ox;
      const sy = baseLineY - yNorm * (baseLineY - setPointY);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  };
  drawStepCurve(-misreg, blue, 1.8, 0.55);
  drawStepCurve(misreg, magenta, 1.3, 0.42);
  drawStepCurve(0, ink, 2.0, 0.82);

  // 左右相平面收敛螺线 (q vs dq/dt)
  for (const [sx, sSign] of [[w * 0.22, 1], [w * 0.78, -1]]) {
    ctx.strokeStyle = rgba(blue, 0.34 * alpha);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let k = 0; k <= 120; k++) {
      const u = k / 120;
      const ang = u * TAU * 3.2 * sSign;
      const rad = (1 - u * 0.88) * 112;
      const px = sx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad * 0.75;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    drawPlateStarGlyph(ctx, sx, cy, 10, magenta, 0.78 * alpha);
  }

  // 粗重三墨裁切条 + SIMULATI✦N 主标题
  ctx.fillStyle = rgba(paper, 0.9 * alpha);
  ctx.fillRect(w * 0.16, cy - 82, w * 0.68, 164);
  ctx.strokeStyle = rgba(blue, 0.85 * alpha);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(w * 0.16, cy - 82);
  ctx.lineTo(w * 0.84, cy - 82);
  ctx.moveTo(w * 0.16, cy + 82);
  ctx.lineTo(w * 0.84, cy + 82);
  ctx.stroke();

  drawPlateHeadlineWithStar(ctx, title, cx, cy + 2, 108, ink, blue, misreg, alpha);

  ctx.font = `600 12px ${FONTS.mono}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(ink, 0.68 * alpha);
  ctx.fillText('PHASE_PORTRAIT (q, dq/dt) // DAMPING ζ = 0.20', 66, h - 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(magenta, 0.85 * alpha);
  ctx.fillText('STEP_SETTLE: 1.84s  |  POLICY: PPO_ACTIVE', w - 66, h - 66);

  ctx.restore();
}
