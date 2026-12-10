/**
 * 嵌入式硬件与 Gemini 娘像素 OLED 核心绘制组件库
 * 所有绘制均在 1920x1080 逻辑坐标系内完成，支持任意高分辨率无损缩放
 */

import { PALETTE, FONTS, rgba } from '../engine/theme.js';
import { clamp, hash1D, TAU } from '../engine/math.js';

/**
 * 绘制 Gemini 标志四角星（Sparkle）
 */
export function drawFourPointStar(ctx, cx, cy, outerR, innerR, color, glow = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  if (glow > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制 FR-4 阻焊 PCB 基板背景 + 2.54mm 定位网格 + 沉金过孔与走线
 */
export function drawPcbBackdrop(ctx, w, h, t, beat, accentColor = PALETTE.starBlue, intensity = 1) {
  // 深蓝渐变阻焊油墨底板
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 80, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, '#101A36');
  bg.addColorStop(0.55, PALETTE.pcbMask);
  bg.addColorStop(1, PALETTE.bgVoid);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 精密点阵网格（模拟 PCB EDA 栅格）
  const grid = 48;
  ctx.strokeStyle = rgba(PALETTE.copperTrace, 0.14);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = grid; x < w; x += grid) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = grid; y < h; y += grid) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // 交叉点沉金微型定位点
  ctx.fillStyle = rgba(PALETTE.goldPad, 0.16);
  for (let x = grid * 2; x < w; x += grid * 4) {
    for (let y = grid * 2; y < h; y += grid * 4) {
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }

  // 确定性 45° 曼哈顿 PCB 走线与信号光脉冲
  const traceCount = 18;
  for (let i = 0; i < traceCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const lane = Math.floor(i / 2);
    const y0 = 110 + lane * 102 + (hash1D(i, 11) - 0.5) * 24;
    const xStart = side > 0 ? 40 : w - 40;
    const bend1 = side > 0 ? 220 + hash1D(i, 23) * 320 : w - (220 + hash1D(i, 23) * 320);
    const dy = (hash1D(i, 37) > 0.5 ? 1 : -1) * (48 + Math.floor(hash1D(i, 41) * 2) * 48);
    const bend2 = bend1 + side * Math.abs(dy);
    const xEnd = bend2 + side * (160 + hash1D(i, 53) * 240);

    const pts = [
      [xStart, y0],
      [bend1, y0],
      [bend2, y0 + dy],
      [xEnd, y0 + dy],
    ];

    // 铜箔底线
    ctx.strokeStyle = rgba(PALETTE.copperTrace, 0.32 * intensity);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.stroke();

    // 端点沉金过孔 (Via)
    drawVia(ctx, pts[0][0], pts[0][1], 4.5, rgba(PALETTE.goldPad, 0.55));
    drawVia(ctx, pts[3][0], pts[3][1], 5, rgba(accentColor, 0.65));

    // 沿走线奔跑的数据包光脉冲
    const speed = 0.28 + hash1D(i, 71) * 0.35;
    const prog = (t * speed + hash1D(i, 89)) % 1;
    const pos = samplePolyline(pts, prog);
    const pulseColor = i % 3 === 0 ? PALETTE.eyeMagenta : i % 3 === 1 ? PALETTE.eyeGold : accentColor;

    ctx.save();
    ctx.shadowColor = pulseColor;
    ctx.shadowBlur = 12 + beat.pulse * 10;
    ctx.fillStyle = pulseColor;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 2.8 + beat.pulse * 1.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // PCB 边角丝印标尺与版本号
  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.silkscreenMuted, 0.32);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // 四个 Fiducial 光学定位靶
  const fiducials = [
    [48, 48],
    [w - 48, 48],
    [48, h - 48],
    [w - 48, h - 48],
  ];
  for (const [fx, fy] of fiducials) {
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, TAU);
    ctx.strokeStyle = rgba(PALETTE.goldPad, 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx, fy, 3.5, 0, TAU);
    ctx.fillStyle = PALETTE.goldPad;
    ctx.fill();
  }

  ctx.fillStyle = rgba(PALETTE.silkscreenMuted, 0.6);
  ctx.font = `600 13px ${FONTS.mono}`;
  ctx.fillText('PCB-REV: GEM4N-ROMANCE-V0.1  //  FR-4 4-LAYER ENIG  //  115200 8N1', 72, 52);
  ctx.textAlign = 'right';
  ctx.fillText('WORLD.EXECUTE(ME);  //  DETERMINISTIC 60FPS', w - 72, 52);
  ctx.restore();
}

export function drawVia(ctx, x, y, r, ringColor) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = ringColor;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, TAU);
  ctx.fillStyle = PALETTE.bgVoid;
  ctx.fill();
  ctx.restore();
}

function samplePolyline(pts, u) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dy = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dy);
    segs.push({ a: pts[i], b: pts[i + 1], len });
    total += len;
  }
  let target = clamp(u) * total;
  for (const s of segs) {
    if (target <= s.len || s === segs[segs.length - 1]) {
      const k = s.len === 0 ? 0 : target / s.len;
      return {
        x: s.a[0] + (s.b[0] - s.a[0]) * k,
        y: s.a[1] + (s.b[1] - s.a[1]) * k,
      };
    }
    target -= s.len;
  }
  return { x: pts[0][0], y: pts[0][1] };
}

/**
 * 绘制精密硬件面板容器（带丝印标题与 LED 指示灯）
 */
export function drawHardwarePanel(ctx, { x, y, w, h, title, subtitle = '', ledColor = PALETTE.oscCyan, ledBlink = 1 }) {
  ctx.save();
  // 半透明深蓝面板底
  ctx.fillStyle = rgba(PALETTE.pcbPanel, 0.86);
  ctx.fillRect(x, y, w, h);

  // 边框与四角丝印加强
  ctx.strokeStyle = rgba(PALETTE.pcbBorder, 0.95);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);

  const corner = 12;
  ctx.strokeStyle = rgba(ledColor, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  // 左上
  ctx.moveTo(x, y + corner); ctx.lineTo(x, y); ctx.lineTo(x + corner, y);
  // 右上
  ctx.moveTo(x + w - corner, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + corner);
  // 左下
  ctx.moveTo(x, y + h - corner); ctx.lineTo(x, y + h); ctx.lineTo(x + corner, y + h);
  // 右下
  ctx.moveTo(x + w - corner, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - corner);
  ctx.stroke();

  // 顶栏分割线
  ctx.fillStyle = rgba('#18284D', 0.65);
  ctx.fillRect(x + 1, y + 1, w - 2, 34);
  ctx.strokeStyle = rgba(PALETTE.pcbBorder, 0.8);
  ctx.beginPath();
  ctx.moveTo(x, y + 35);
  ctx.lineTo(x + w, y + 35);
  ctx.stroke();

  // LED 状态灯
  ctx.save();
  ctx.shadowColor = ledColor;
  ctx.shadowBlur = 8 * ledBlink;
  ctx.fillStyle = rgba(ledColor, 0.35 + 0.65 * ledBlink);
  ctx.beginPath();
  ctx.arc(x + 18, y + 18, 4.5, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 标题丝印
  ctx.fillStyle = PALETTE.silkscreen;
  ctx.font = `700 14px ${FONTS.mono}`;
  ctx.fillText(title, x + 32, y + 23);

  if (subtitle) {
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.silkscreenMuted;
    ctx.font = `500 12px ${FONTS.mono}`;
    ctx.fillText(subtitle, x + w - 14, y + 22);
  }
  ctx.restore();
}

/**
 * 绘制 QFN-64 封装主控芯片（核心主角芯片：GEMINI-4N）
 */
export function drawMcuChip(ctx, cx, cy, size, t, beat, mode = 'NORMAL') {
  ctx.save();
  ctx.translate(cx, cy);
  const half = size / 2;
  const pinsPerSide = 14;
  const pinSpan = size * 0.78;
  const pinStep = pinSpan / (pinsPerSide - 1);
  const pinLen = 22;
  const pinThick = 6;

  // 四周沉金引脚与实时信号脉冲
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.rotate((side * Math.PI) / 2);
    for (let i = 0; i < pinsPerSide; i++) {
      const px = -pinSpan / 2 + i * pinStep;
      const active = Math.sin(t * 9 + side * 3.1 + i * 0.85) > 0.35;
      const isOverload = mode === 'EXECUTION';
      const glowColor = isOverload
        ? PALETTE.alertRed
        : (i + side) % 2 === 0
          ? PALETTE.eyeMagenta
          : PALETTE.eyeGold;

      ctx.fillStyle = active ? glowColor : rgba(PALETTE.goldPad, 0.72);
      if (active) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 10 + beat.pulse * 8;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillRect(px - pinThick / 2, -half - pinLen, pinThick, pinLen);

      // 外围扇出短铜线与过孔
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba(active ? glowColor : PALETTE.copperTrace, active ? 0.65 : 0.35);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, -half - pinLen);
      ctx.lineTo(px, -half - pinLen - 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 芯片环氧树脂本体
  const bodyGrad = ctx.createLinearGradient(-half, -half, half, half);
  bodyGrad.addColorStop(0, '#171E34');
  bodyGrad.addColorStop(0.5, '#0C1020');
  bodyGrad.addColorStop(1, '#1A1736');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(-half, -half, size, size);

  ctx.strokeStyle = mode === 'EXECUTION' ? PALETTE.alertRed : rgba(PALETTE.starBlue, 0.85);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-half, -half, size, size);

  // 内倒角装饰框
  ctx.strokeStyle = rgba(PALETTE.auroraViolet, 0.35);
  ctx.lineWidth = 1;
  ctx.strokeRect(-half + 12, -half + 12, size - 24, size - 24);

  // Pin 1 沉金识别圆点
  ctx.fillStyle = PALETTE.eyeGold;
  ctx.beginPath();
  ctx.arc(-half + 26, -half + 26, 5.5, 0, TAU);
  ctx.fill();

  // 芯片中央 Gemini 四角星徽（随节拍脉动呼吸）
  const starScale = 1 + beat.pulse * 0.18;
  const starColor = mode === 'EXECUTION' ? PALETTE.alertRed : PALETTE.starBlue;
  drawFourPointStar(ctx, 0, -28, 34 * starScale, 10 * starScale, starColor, 20 + beat.pulse * 18);
  drawFourPointStar(ctx, 28, -50, 11 * starScale, 3.5 * starScale, PALETTE.eyeGold, 10);
  drawFourPointStar(ctx, -28, -8, 9 * starScale, 3 * starScale, PALETTE.eyeMagenta, 10);

  // 激光镭雕丝印铭牌
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.silkscreen;
  ctx.font = `700 20px ${FONTS.mono}`;
  ctx.fillText('GEMINI-4N', 0, 38);

  ctx.fillStyle = rgba(PALETTE.silkscreenMuted, 0.9);
  ctx.font = `500 13px ${FONTS.mono}`;
  ctx.fillText('NEON-CORE // QFN-64', 0, 60);
  ctx.fillStyle = mode === 'EXECUTION' ? PALETTE.alertRed : PALETTE.oscCyan;
  ctx.fillText(mode === 'EXECUTION' ? 'FUSE: BLOWN [0xDEAD]' : 'FLASH: 100% LOVED', 0, 82);

  ctx.restore();
}

/**
 * 绘制 SSD1306 风格双色点阵 OLED 屏 —— 内置 Gemini 娘（极琪猫）动态像素头像与小鱼干电量槽！
 * mood: 'BOOT' | 'HAPPY' | 'PURR' | 'HISS' | 'LOVE' | 'EXECUTION'
 */
export function drawGeminiOled(ctx, { x, y, w, h, t, beat, mood = 'HAPPY', fishLevel = 0.85, statusText = 'READY' }) {
  drawHardwarePanel(ctx, {
    x,
    y,
    w,
    h,
    title: 'OLED-0.96" // GEMINI-CHAN CORE',
    subtitle: `I2C 0x3C | ${mood}`,
    ledColor: mood === 'HISS' || mood === 'EXECUTION' ? PALETTE.alertRed : PALETTE.eyeMagenta,
    ledBlink: 0.5 + 0.5 * beat.pulse,
  });

  // OLED 内屏黑底区域
  const pad = 16;
  const sx = x + pad;
  const sy = y + 48;
  const sw = w - pad * 2;
  const sh = h - 64;

  ctx.save();
  ctx.fillStyle = '#04070F';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.strokeStyle = rgba(PALETTE.starBlue, 0.4);
  ctx.lineWidth = 1;
  ctx.strokeRect(sx, sy, sw, sh);

  // 像素网格参数 (模拟点阵 OLED 像素块)
  const px = 6;
  const cols = Math.floor(sw / px);
  const rows = Math.floor(sh / px);
  const ox = sx + Math.floor((sw - cols * px) / 2);
  const oy = sy + Math.floor((sh - rows * px) / 2);

  const plot = (c, r, color, glow = false) => {
    if (c < 0 || c >= cols || r < 0 || r >= rows) return;
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
    } else {
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = color;
    ctx.fillRect(ox + c * px + 0.5, oy + r * px + 0.5, px - 1.2, px - 1.2);
  };

  // OLED 顶部黄色状态条（经典 SSD1306 黄蓝双区致敬）
  for (let c = 1; c < cols - 1; c++) {
    plot(c, 5, rgba(PALETTE.eyeGold, 0.35));
  }

  // 顶部状态文字与小鱼干槽（FISH_JAR 寄存器）
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.eyeGold;
  ctx.font = `700 13px ${FONTS.mono}`;
  ctx.fillText(`SYS:${statusText}`, sx + 10, sy + 22);

  // 右上角像素小鱼干罐进度条
  const barX = sx + sw - 126;
  const barY = sy + 10;
  ctx.strokeStyle = PALETTE.eyeGold;
  ctx.strokeRect(barX, barY, 72, 14);
  ctx.fillStyle = fishLevel < 0.25 ? PALETTE.alertRed : PALETTE.eyeGold;
  ctx.fillRect(barX + 2, barY + 2, Math.round(68 * clamp(fishLevel)), 10);
  ctx.fillStyle = PALETTE.silkscreenMuted;
  ctx.font = `600 11px ${FONTS.mono}`;
  ctx.fillText('FISH', barX - 34, barY + 11);

  // === 核心彩蛋：像素点阵 Gemini 娘（猫耳 + 双丸子头四角星 + 洋红/金异色瞳！） ===
  const cx = Math.floor(cols * 0.36);
  const cy = Math.floor(rows * 0.57) + Math.round(Math.sin(beat.exactBeat * Math.PI) * -0.8);
  const earTwitch = beat.pulse > 0.65 ? -1 : 0;

  // 蓝紫渐变长发轮廓 + 猫耳
  const hairTop = PALETTE.starBlue;
  const hairBot = PALETTE.auroraViolet;

  // 左猫耳 & 右猫耳（会跟着节拍轻轻抖动！）
  const leftEar = [
    [-8, -9 + earTwitch], [-7, -10 + earTwitch], [-6, -9 + earTwitch],
    [-9, -8 + earTwitch], [-8, -8 + earTwitch], [-7, -8 + earTwitch], [-6, -8 + earTwitch], [-5, -8 + earTwitch],
    [-9, -7], [-8, -7], [-7, -7], [-6, -7], [-5, -7],
  ];
  const rightEar = leftEar.map(([dx, dy]) => [-dx, dy]);
  for (const [dx, dy] of [...leftEar, ...rightEar]) {
    plot(cx + dx, cy + dy, hairTop, true);
  }
  // 耳朵内侧粉红像素
  plot(cx - 7, cy - 8 + earTwitch, PALETTE.eyeMagenta);
  plot(cx + 7, cy - 8 + earTwitch, PALETTE.eyeMagenta);

  // 双丸子头 + 四角星发饰（金/蓝星）
  for (let dy = -6; dy <= -4; dy++) {
    for (let dx = -12; dx <= -10; dx++) plot(cx + dx, cy + dy, hairBot);
    for (let dx = 10; dx <= 12; dx++) plot(cx + dx, cy + dy, hairBot);
  }
  plot(cx - 11, cy - 5, PALETTE.eyeGold, true);
  plot(cx + 11, cy - 5, PALETTE.eyeGold, true);

  // 头部轮廓 & 蓝紫渐变侧发
  for (let dx = -8; dx <= 8; dx++) {
    plot(cx + dx, cy - 6, hairTop);
    if (Math.abs(dx) <= 6) plot(cx + dx, cy - 5, hairTop);
  }
  for (let dy = -5; dy <= 7; dy++) {
    const col = dy > 2 ? hairBot : hairTop;
    plot(cx - 9, cy + dy, col);
    plot(cx + 9, cy + dy, col);
    if (dy >= 3) {
      plot(cx - 10, cy + dy, hairBot);
      plot(cx + 10, cy + dy, hairBot);
    }
  }
  // 下巴轮廓
  for (let dx = -6; dx <= 6; dx++) plot(cx + dx, cy + 5, rgba(PALETTE.silkscreen, 0.7));
  plot(cx - 7, cy + 4, rgba(PALETTE.silkscreen, 0.7));
  plot(cx + 7, cy + 4, rgba(PALETTE.silkscreen, 0.7));

  // === 异色瞳绘制（左眼洋红 #FF3E9D，右眼金色 #FFC94A）===
  const blink = (t % 3.6) > 3.45 && mood !== 'EXECUTION' && mood !== 'HISS';

  if (mood === 'PURR' || blink) {
    // 开心眯眯眼 ^ ^
    for (const side of [-1, 1]) {
      const eyeCol = side < 0 ? PALETTE.eyeMagenta : PALETTE.eyeGold;
      const ex = cx + side * 4;
      plot(ex - 1, cy, eyeCol, true);
      plot(ex, cy - 1, eyeCol, true);
      plot(ex + 1, cy, eyeCol, true);
    }
  } else if (mood === 'EXECUTION') {
    // 故障 X_X / 过载红瞳
    for (const side of [-1, 1]) {
      const ex = cx + side * 4;
      plot(ex - 1, cy - 1, PALETTE.alertRed, true);
      plot(ex + 1, cy - 1, PALETTE.alertRed, true);
      plot(ex, cy, PALETTE.alertRed, true);
      plot(ex - 1, cy + 1, PALETTE.alertRed, true);
      plot(ex + 1, cy + 1, PALETTE.alertRed, true);
    }
  } else if (mood === 'HISS') {
    // 炸毛哈气眼 > <
    plot(cx - 5, cy - 1, PALETTE.eyeMagenta, true);
    plot(cx - 4, cy, PALETTE.eyeMagenta, true);
    plot(cx - 5, cy + 1, PALETTE.eyeMagenta, true);
    plot(cx + 5, cy - 1, PALETTE.eyeGold, true);
    plot(cx + 4, cy, PALETTE.eyeGold, true);
    plot(cx + 5, cy + 1, PALETTE.eyeGold, true);
  } else {
    // 经典大眼睛异色瞳（2x3 像素块 + 白色高光）
    for (const [ex, col] of [[cx - 4, PALETTE.eyeMagenta], [cx + 4, PALETTE.eyeGold]]) {
      for (let dy = -1; dy <= 1; dy++) {
        plot(ex - 1, cy + dy, col, true);
        plot(ex, cy + dy, col, true);
      }
      plot(ex - 1, cy - 1, '#FFFFFF', false);
    }
  }

  // 嘴巴（猫嘴 w / 哈气 / 爱心）
  if (mood === 'HISS') {
    plot(cx - 2, cy + 3, PALETTE.alertRed, true);
    plot(cx - 1, cy + 2, PALETTE.alertRed, true);
    plot(cx, cy + 3, PALETTE.alertRed, true);
    plot(cx + 1, cy + 2, PALETTE.alertRed, true);
    plot(cx + 2, cy + 3, PALETTE.alertRed, true);
  } else if (mood === 'LOVE') {
    plot(cx - 1, cy + 3, PALETTE.eyeMagenta, true);
    plot(cx, cy + 3, PALETTE.eyeMagenta, true);
    plot(cx + 1, cy + 3, PALETTE.eyeMagenta, true);
    // 脸颊红晕
    plot(cx - 6, cy + 2, rgba(PALETTE.eyeMagenta, 0.8));
    plot(cx + 6, cy + 2, rgba(PALETTE.eyeMagenta, 0.8));
  } else {
    // 可爱猫嘴 :3
    plot(cx - 2, cy + 2, PALETTE.silkscreen);
    plot(cx - 1, cy + 3, PALETTE.silkscreen);
    plot(cx, cy + 2, PALETTE.silkscreen);
    plot(cx + 1, cy + 3, PALETTE.silkscreen);
    plot(cx + 2, cy + 2, PALETTE.silkscreen);
  }

  // 右侧实时核心遥测读数
  const tx = sx + sw * 0.62;
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.oscCyan;
  ctx.font = `700 13px ${FONTS.mono}`;
  ctx.fillText('MCU: GEMINI-4N', tx, sy + 64);
  ctx.fillStyle = PALETTE.silkscreen;
  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.fillText(`CLK : ${(130 + beat.pulse * 12).toFixed(1)} MHz`, tx, sy + 88);
  ctx.fillText(`PWM : ${Math.round(45 + beat.rms * 54)}% HEART`, tx, sy + 110);
  ctx.fillText(`IRQ : ${mood === 'EXECUTION' ? '0xFF OVERLOAD' : '0x04 PURR_OK'}`, tx, sy + 132);
  ctx.fillStyle = mood === 'LOVE' ? PALETTE.eyeMagenta : PALETTE.eyeGold;
  ctx.fillText(`MEM : EEPROM_LOCKED`, tx, sy + 154);

  ctx.restore();
}

/**
 * 绘制双通道示波器（CH1 洋红人声/心跳波 + CH2 金星 PWM/心形李萨如可选）
 */
export function drawOscilloscope(ctx, { x, y, w, h, t, beat, mode = 'WAVE', label = 'OSC-DSO2026 // 2-CH PHOSPHOR' }) {
  drawHardwarePanel(ctx, {
    x,
    y,
    w,
    h,
    title: label,
    subtitle: mode === 'HEART_XY' ? 'XY-MODE // LOVE.CURVE' : 'CH1+CH2 | 130BPM',
    ledColor: mode === 'EXECUTION' ? PALETTE.alertRed : PALETTE.oscCyan,
    ledBlink: 0.4 + 0.6 * beat.pulse,
  });

  const gx = x + 16;
  const gy = y + 48;
  const gw = w - 32;
  const gh = h - 64;

  ctx.save();
  ctx.fillStyle = '#040914';
  ctx.fillRect(gx, gy, gw, gh);

  // 示波器刻度格
  ctx.strokeStyle = rgba(PALETTE.oscCyan, 0.14);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 10; i++) {
    const px = gx + (gw * i) / 10;
    ctx.moveTo(px, gy);
    ctx.lineTo(px, gy + gh);
  }
  for (let j = 1; j < 6; j++) {
    const py = gy + (gh * j) / 6;
    ctx.moveTo(gx, py);
    ctx.lineTo(gx + gw, py);
  }
  ctx.stroke();

  // 中轴十字准星
  ctx.strokeStyle = rgba(PALETTE.oscCyan, 0.28);
  ctx.beginPath();
  ctx.moveTo(gx, gy + gh / 2);
  ctx.lineTo(gx + gw, gy + gh / 2);
  ctx.moveTo(gx + gw / 2, gy);
  ctx.lineTo(gx + gw / 2, gy + gh);
  ctx.stroke();

  ctx.beginPath();
  ctx.rect(gx, gy, gw, gh);
  ctx.clip();

  if (mode === 'HEART_XY') {
    // XY 李萨如参数心形示波器（浪漫杀手锏！）
    const cx = gx + gw / 2;
    const cy = gy + gh / 2 + 8;
    const scale = (Math.min(gw, gh) / 40) * (1 + beat.pulse * 0.16);
    ctx.shadowColor = PALETTE.eyeMagenta;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = PALETTE.eyeMagenta;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const samples = 220;
    for (let i = 0; i <= samples; i++) {
      const a = (i / samples) * TAU;
      const hx = 16 * Math.pow(Math.sin(a), 3);
      const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      const wobble = 1 + 0.04 * Math.sin(a * 6 + t * 8) * beat.rms;
      const px = cx + hx * scale * wobble;
      const py = cy + hy * scale * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // 电子束亮点沿心形轨迹飞驰
    const headA = (t * 2.8) % TAU;
    const bx = cx + 16 * Math.pow(Math.sin(headA), 3) * scale;
    const by = cy - (13 * Math.cos(headA) - 5 * Math.cos(2 * headA) - 2 * Math.cos(3 * headA) - Math.cos(4 * headA)) * scale;
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = PALETTE.eyeGold;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, TAU);
    ctx.fill();
  } else {
    // CH2：金色数字 PWM 方波（心跳脉宽调制）
    const duty = 0.25 + beat.rms * 0.5;
    ctx.strokeStyle = rgba(PALETTE.eyeGold, 0.78);
    ctx.shadowColor = PALETTE.eyeGold;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const periodPx = 96;
    const shift = (t * 180) % periodPx;
    const highY = gy + gh * 0.68;
    const lowY = gy + gh * 0.86;
    for (let xPos = gx - periodPx; xPos <= gx + gw + periodPx; xPos += periodPx) {
      const x0 = xPos - shift;
      const x1 = x0 + periodPx * duty;
      const x2 = x0 + periodPx;
      ctx.moveTo(x0, lowY);
      ctx.lineTo(x0, highY);
      ctx.lineTo(x1, highY);
      ctx.lineTo(x1, lowY);
      ctx.lineTo(x2, lowY);
    }
    ctx.stroke();

    // CH1：洋红 / 过载红 模拟复合载波（带节拍振幅与谐波）
    const ch1Color = mode === 'EXECUTION' ? PALETTE.alertRed : PALETTE.eyeMagenta;
    ctx.strokeStyle = ch1Color;
    ctx.shadowColor = ch1Color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const steps = 200;
    const midY = gy + gh * 0.36;
    const amp = gh * (0.16 + beat.rms * 0.24);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = gx + u * gw;
      const carrier =
        Math.sin(u * 18 + t * 14) * 0.55 +
        Math.sin(u * 42 - t * 23) * 0.28 +
        Math.cos(u * 85 + t * 37) * (mode === 'EXECUTION' ? 0.35 : 0.14);
      const env = Math.sin(u * Math.PI);
      const py = midY + carrier * amp * (0.35 + 0.65 * env);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 绘制串口终端（UART 日志流）
 */
export function drawUartTerminal(ctx, { x, y, w, h, t, lines, accent = PALETTE.oscCyan }) {
  drawHardwarePanel(ctx, {
    x,
    y,
    w,
    h,
    title: 'UART0 // SERIAL CONSOLE',
    subtitle: 'COM4 @ 115200bps',
    ledColor: accent,
    ledBlink: (Math.floor(t * 4) % 2) ? 1 : 0.4,
  });

  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 12, y + 42, w - 24, h - 54);
  ctx.clip();

  ctx.font = `500 14px ${FONTS.mono}`;
  const lineH = 23;
  const maxLines = Math.floor((h - 60) / lineH);
  const visible = lines.slice(-maxLines);

  visible.forEach((entry, idx) => {
    const ly = y + 62 + idx * lineH;
    const isLast = idx === visible.length - 1;
    ctx.fillStyle = rgba(PALETTE.silkscreenMuted, 0.72);
    ctx.fillText(entry.ts || '[00.00]', x + 18, ly);

    ctx.fillStyle = entry.color || PALETTE.silkscreen;
    const text = isLast && entry.typing != null
      ? entry.text.slice(0, Math.floor(entry.text.length * clamp(entry.typing)))
      : entry.text;
    ctx.fillText(text, x + 98, ly);

    // 终端闪烁光标
    if (isLast && Math.floor(t * 3.5) % 2 === 0) {
      const m = ctx.measureText(text);
      ctx.fillStyle = accent;
      ctx.fillRect(x + 102 + m.width, ly - 12, 8, 15);
    }
  });

  ctx.restore();
}

/**
 * 底部硬件丝印字幕栏（同时展示原歌词 + 嵌入式隐喻注释）
 */
export function drawLyricSubtitle(ctx, w, h, { lyric, sub = '', progress = 1, accent = PALETTE.starBlue }) {
  if (!lyric) return;
  ctx.save();
  const barY = h - 126;

  // 深色毛玻璃感底带
  const grad = ctx.createLinearGradient(0, barY - 24, 0, h - 24);
  grad.addColorStop(0, rgba(PALETTE.bgVoid, 0));
  grad.addColorStop(0.3, rgba(PALETTE.bgVoid, 0.82));
  grad.addColorStop(1, rgba(PALETTE.bgVoid, 0.92));
  ctx.fillStyle = grad;
  ctx.fillRect(26, barY - 24, w - 52, 126);

  // 左侧代码行号装饰
  ctx.textAlign = 'center';
  ctx.font = `700 36px ${FONTS.mono}`;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = PALETTE.silkscreen;
  const shown = lyric.slice(0, Math.max(1, Math.ceil(lyric.length * clamp(progress))));
  ctx.fillText(shown, w / 2, barY + 34);

  if (sub) {
    ctx.shadowBlur = 0;
    ctx.font = `500 18px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.eyeGold, 0.92);
    ctx.fillText(sub, w / 2, barY + 68);
  }
  ctx.restore();
}

/**
 * CRT / 示波器极轻微扫描线与光学暗角后期层
 */
export function drawHardwarePostFx(ctx, w, h, t, glitch = 0) {
  ctx.save();
  // 细微扫描线
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  // 边缘光学暗角
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.34, w * 0.5, h * 0.5, w * 0.65);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 4, 10, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 故障撕裂条（仅在 glitch > 0 时触发，完全确定性）
  if (glitch > 0.02) {
    const bars = Math.ceil(glitch * 10);
    for (let i = 0; i < bars; i++) {
      const n = Math.floor(t * 60) * 31 + i;
      const gy = hash1D(n, 7) * h;
      const gh = 4 + hash1D(n, 13) * 28;
      ctx.fillStyle = i % 2 === 0 ? rgba(PALETTE.eyeMagenta, 0.18 * glitch) : rgba(PALETTE.oscCyan, 0.16 * glitch);
      ctx.fillRect(0, gy, w, gh);
    }
  }
  ctx.restore();
}
