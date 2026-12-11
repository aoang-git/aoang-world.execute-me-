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
