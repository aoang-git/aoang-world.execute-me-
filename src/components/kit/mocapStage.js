/**
 * V4.0 语域 A：光学动捕物理测试场套件 (MOCAP_VOID)
 * 提供：
 *   - 带真实透视衰减与顶光池的 3D 动捕物理地板 (y = 0)
 *   - 八角形半透明光学玻璃安全罩（既是保护摇篮，也是隔绝边界——不言自明）
 *   - 水平体积激光扫描初始化平面
 *   - 四角星符号排版工具 (PROTECTI✦N / INITIALIZATI✦N / EXECUTI✦N)
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeOutCubic, lerp, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

/**
 * 渲染光学动捕棚背景底色与中央顶光池（克制中性建筑暗灰蓝，告别廉价高饱和赛博蓝）
 */
export function drawMocapStudioBackdrop(ctx, w, h, lightPower = 1.0, focusShiftX = 0.5) {
  ctx.save();
  // 深炭蓝暗室底色
  ctx.fillStyle = '#05070C';
  ctx.fillRect(0, 0, w, h);

  if (lightPower > 0.005) {
    const cx = w * focusShiftX;
    // 顶部光学柔光池（随 1.25s 继电器合闸点亮）
    const topPool = ctx.createRadialGradient(cx, h * 0.14, 10, cx, h * 0.42, w * 0.56);
    topPool.addColorStop(0, `rgba(210, 228, 255, ${(0.11 * lightPower).toFixed(4)})`);
    topPool.addColorStop(0.45, `rgba(74, 106, 168, ${(0.075 * lightPower).toFixed(4)})`);
    topPool.addColorStop(1, 'rgba(5, 7, 12, 0)');
    ctx.fillStyle = topPool;
    ctx.fillRect(0, 0, w, h);

    // 地板中心柔光反射光斑
    const floorPool = ctx.createRadialGradient(cx, h * 0.72, 12, cx, h * 0.72, w * 0.36);
    floorPool.addColorStop(0, `rgba(116, 178, 255, ${(0.095 * lightPower).toFixed(4)})`);
    floorPool.addColorStop(1, 'rgba(5, 7, 12, 0)');
    ctx.fillStyle = floorPool;
    ctx.fillRect(0, h * 0.48, w, h * 0.52);
  }

  ctx.restore();
}

/**
 * 渲染 3D 透视动捕地板网格（y = 0，1m 建筑刻度 + 原点校准十字）
 */
export function drawMocapFloor3D(ctx, cam, opts = {}) {
  const {
    reveal = 1.0,
    extentX = 7,
    extentZ = 7,
    step = 1.0,
    scrollX = 0,
    highlightRadius = 2.4,
  } = opts;

  if (reveal <= 0.005) return;

  ctx.save();
  const maxExt = Math.max(extentX, extentZ) * easeOutCubic(clamp(reveal, 0, 1));

  // Z 向纵深网格线
  for (let gx = -extentX; gx <= extentX; gx += step) {
    const wx = gx - (scrollX % step);
    const distFade = clamp(1 - Math.abs(wx) / (extentX + 1.5), 0.08, 1);
    const pNear = cam.project(wx, 0, -Math.min(extentZ, maxExt));
    const pFar = cam.project(wx, 0, Math.min(extentZ, maxExt));
    if (!pNear.visible && !pFar.visible) continue;

    const isAxis = Math.abs(wx) < 0.05;
    ctx.strokeStyle = isAxis
      ? rgba(PALETTE.phosphorCyan, 0.24 * reveal)
      : rgba('#6E84B0', 0.14 * distFade * reveal);
    ctx.lineWidth = isAxis ? 1.15 : 0.75;
    ctx.beginPath();
    ctx.moveTo(pNear.x, pNear.y);
    ctx.lineTo(pFar.x, pFar.y);
    ctx.stroke();
  }

  // X 向横向深度线
  for (let gz = -extentZ; gz <= extentZ; gz += step) {
    if (Math.abs(gz) > maxExt + 0.5) continue;
    const distFade = clamp(1 - Math.abs(gz) / (extentZ + 1.5), 0.08, 1);
    const pL = cam.project(-Math.min(extentX, maxExt), 0, gz);
    const pR = cam.project(Math.min(extentX, maxExt), 0, gz);
    if (!pL.visible && !pR.visible) continue;

    const isAxis = Math.abs(gz) < 0.05;
    ctx.strokeStyle = isAxis
      ? rgba(PALETTE.phosphorCyan, 0.22 * reveal)
      : rgba('#6E84B0', 0.13 * distFade * reveal);
    ctx.lineWidth = isAxis ? 1.15 : 0.75;
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.stroke();
  }

  // 中心安全区地板刻度环（r = highlightRadius）
  if (highlightRadius > 0) {
    const segs = 48;
    ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.24 * reveal);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const p = cam.project(Math.cos(a) * highlightRadius, 0.004, Math.sin(a) * highlightRadius);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();

    // 8 方位 15cm 机械定位短刻度
    ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.42 * reveal);
    ctx.lineWidth = 1.25;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const p1 = cam.project(Math.cos(a) * (highlightRadius - 0.12), 0.005, Math.sin(a) * (highlightRadius - 0.12));
      const p2 = cam.project(Math.cos(a) * (highlightRadius + 0.14), 0.005, Math.sin(a) * (highlightRadius + 0.14));
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * 渲染八角形半透明光学玻璃保护罩 / 测试笼（支持升起动画、裂纹应力态、融解态）
 * 隐喻：既是保护她的玻璃穹顶，也是把她隔绝在仿真里的透明边界
 */
export function drawGlassContainmentDome3D(ctx, cam, opts = {}) {
  const {
    rise = 1.0,
    alpha = 1.0,
    radius = 1.38,
    height = 2.15,
    crackLevel = 0,
    tintHex = PALETTE.phosphorCyan,
    rotOffset = 0,
  } = opts;

  if (rise <= 0.01 || alpha <= 0.01) return;
  const curH = height * easeOutCubic(clamp(rise, 0, 1));
  const sides = 8;

  ctx.save();
  // 先画轻透玻璃内壁渐变光感（微弱菲涅尔边缘，不挡住内部 3D 人偶）
  for (let i = 0; i < sides; i++) {
    const a1 = (i / sides) * TAU + Math.PI / 8 + rotOffset;
    const a2 = ((i + 1) / sides) * TAU + Math.PI / 8 + rotOffset;
    const b1 = cam.project(Math.cos(a1) * radius, 0, Math.sin(a1) * radius);
    const b2 = cam.project(Math.cos(a2) * radius, 0, Math.sin(a2) * radius);
    const t1 = cam.project(Math.cos(a1) * radius * 0.92, curH, Math.sin(a1) * radius * 0.92);
    const t2 = cam.project(Math.cos(a2) * radius * 0.92, curH, Math.sin(a2) * radius * 0.92);
    if (!b1.visible || !b2.visible || !t1.visible || !t2.visible) continue;

    // 侧视角度越掠射（菲涅尔效应），玻璃边缘微光越亮
    const edgeFactor = Math.abs(Math.cos((a1 + a2) * 0.5));
    const paneAlpha = (0.018 + edgeFactor * 0.042) * alpha;
    ctx.fillStyle = rgba(tintHex, paneAlpha);
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.closePath();
    ctx.fill();
  }

  // 8 根精细玻璃立柱棱线 + 上下八角承压环
  ctx.lineWidth = 1.05;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU + Math.PI / 8 + rotOffset;
    const b = cam.project(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    const top = cam.project(Math.cos(a) * radius * 0.92, curH, Math.sin(a) * radius * 0.92);
    if (!b.visible || !top.visible) continue;

    const grad = ctx.createLinearGradient(b.x, b.y, top.x, top.y);
    grad.addColorStop(0, rgba(tintHex, 0.42 * alpha));
    grad.addColorStop(0.55, rgba(PALETTE.silverWhite, 0.22 * alpha));
    grad.addColorStop(1, rgba(tintHex, 0.52 * alpha));
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
  }

  // 顶部与腰部水平激光束缚环
  for (const frac of [0.02, 0.52, 1.0]) {
    const y = curH * frac;
    const r = lerp(radius, radius * 0.92, frac);
    ctx.strokeStyle = rgba(frac === 1.0 ? PALETTE.silverWhite : tintHex, (frac === 1.0 ? 0.48 : 0.24) * alpha);
    ctx.lineWidth = frac === 1.0 ? 1.25 : 0.85;
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU + Math.PI / 8 + rotOffset;
      const p = cam.project(Math.cos(a) * r, y, Math.sin(a) * r);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  // 可选玻璃应力微裂纹（Act VI 反叛超频时显现）
  if (crackLevel > 0.05) {
    ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.65 * crackLevel * alpha);
    ctx.lineWidth = 1.1;
    const c0 = cam.project(0.25, curH * 0.54, radius * 0.96);
    const branches = [
      [0.14, 0.18],
      [-0.22, 0.14],
      [0.26, -0.15],
      [-0.18, -0.22],
    ];
    for (const [bx, by] of branches) {
      const p1 = cam.project(0.25 + bx * crackLevel, curH * 0.54 + by * crackLevel, radius * 0.96);
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * 渲染水平光学激光初始化扫描环（沿 Y 轴自脚底扫至头顶）
 */
export function drawOpticalScanPlane3D(ctx, cam, scanY, radius = 1.15, alpha = 1.0) {
  if (alpha <= 0.01) return;
  const segs = 40;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.82 * alpha);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TAU;
    const p = cam.project(Math.cos(a) * radius, scanY, Math.sin(a) * radius);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  const pL = cam.project(-radius, scanY, 0);
  const pR = cam.project(radius, scanY, 0);
  const grad = ctx.createLinearGradient(pL.x, pL.y, pR.x, pR.y);
  grad.addColorStop(0, rgba(PALETTE.phosphorCyan, 0));
  grad.addColorStop(0.5, rgba(PALETTE.phosphorSoft, 0.48 * alpha));
  grad.addColorStop(1, rgba(PALETTE.phosphorCyan, 0));
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(pL.x, pL.y);
  ctx.lineTo(pR.x, pR.y);
  ctx.stroke();

  const pC = cam.project(0, scanY, 0);
  stampGlow(ctx, pC.x, pC.y, 68, PALETTE.phosphorCyan, 0.24 * alpha, true);
  ctx.restore();
}

/**
 * 隐喻排版：绘制含四角星符号字形 ✦ 的高阶编辑标题（如 PROTECTI✦N / INITIALIZATI✦N / EXECUTI✦N）
 * 借鉴 HuJK 的 PROTECTI✿N 诗意克制——绝不解释含义，仅以星芒轻点
 */
export function drawStarGlyphWord(ctx, text, x, y, opts = {}) {
  const {
    fontSize = 54,
    alpha = 1.0,
    color = PALETTE.silverWhite,
    starColor = PALETTE.warmDawnGold,
    letterSpacing = 10,
    starPulse = 0,
    align = 'center',
  } = opts;

  if (alpha <= 0.01) return;
  ctx.save();
  ctx.font = `300 ${fontSize}px ${FONTS.display}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const chars = [...text];
  const widths = chars.map((ch) => (ch === '✦' ? fontSize * 0.72 : ctx.measureText(ch).width));
  const totalW = widths.reduce((a, b) => a + b, 0) + letterSpacing * Math.max(0, chars.length - 1);

  let curX = align === 'left' ? x : align === 'right' ? x - totalW : x - totalW * 0.5;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cw = widths[i];
    const cx = curX + cw * 0.5;

    if (ch === '✦') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawStarSpark(ctx, cx, y, fontSize * (0.44 + starPulse * 0.16), starColor, alpha, 0);
      ctx.restore();
    } else {
      ctx.fillStyle = rgba(color, alpha);
      ctx.fillText(ch, cx, y);
    }
    curX += cw + letterSpacing;
  }
  ctx.restore();
}
