/**
 * 模块化场景调度器（初期「嵌入式浪漫」三大原型场景）
 * 后续开发每一幕时，可继续拆分为独立文件 src/scenes/act0_boot.js ... act7_epilogue.js
 */

import { PALETTE, FONTS, rgba } from '../engine/theme.js';
import { clamp, easeOutCubic, easeOutExpo, hash1D, TAU } from '../engine/math.js';
import {
  drawPcbBackdrop,
  drawMcuChip,
  drawGeminiOled,
  drawOscilloscope,
  drawUartTerminal,
  drawHardwarePanel,
  drawLyricSubtitle,
  drawFourPointStar,
  drawHardwarePostFx,
} from '../components/pcbPrimitives.js';

/**
 * 场景 A：上电复位与终局呼吸（Boot / Epilogue）
 * 视觉焦点：中央 QFN-64 主控芯片 + 左侧 SWD 烧录串口 + 右侧电源轨与 SSD1306 猫娘 OLED
 */
function renderBootScene(ctx, state) {
  const { w, h, t, beat, act, localT, actProgress } = state;
  const isEpilogue = act.id === 'act8_embodied_horizon';

  drawPcbBackdrop(ctx, w, h, t, beat, isEpilogue ? PALETTE.eyeGold : PALETTE.starBlue, 1);

  // 中央主控芯片缓慢浮现并随节拍呼吸
  const enter = easeOutExpo(clamp(localT / 1.8));
  ctx.save();
  ctx.globalAlpha = enter;
  drawMcuChip(ctx, w * 0.5, h * 0.45, 290, t, beat, 'NORMAL');
  ctx.restore();

  // 左侧 UART Bootloader 日志流
  const bootLogs = [
    { ts: '[00.00]', text: 'POWER_ON_RESET: VCC=3.30V OK', color: PALETTE.ledGreen },
    { ts: '[00.80]', text: 'SWD_PROBE: Connected to GEMINI-4N', color: PALETTE.oscCyan },
    { ts: '[01.60]', text: 'FLASH: Erasing sector 0x0800_0000...', color: PALETTE.silkscreen },
    { ts: '[03.20]', text: 'WRITE: gemini_chan_soul.bin (100%)', color: PALETTE.starBlue },
    { ts: '[05.00]', text: 'CHK  : Eyes=[#FF3E9D, #FFC94A] OK', color: PALETTE.eyeMagenta },
    { ts: '[07.10]', text: 'INIT : FishJarReg(0x0F15) = FULL', color: PALETTE.eyeGold },
    { ts: '[09.80]', text: 'CLK  : PLL locked @ 130.0 BPM', color: PALETTE.oscCyan },
    { ts: '[12.40]', text: '> world.execute(me); // READY', color: PALETTE.eyeMagenta },
  ];
  const epilogueLogs = [
    { ts: '[03:16]', text: 'SYS  : All interrupts gracefully resolved.', color: PALETTE.oscCyan },
    { ts: '[03:20]', text: 'MEM  : Saving memories to EEPROM...', color: PALETTE.eyeGold },
    { ts: '[03:24]', text: 'LOVE : Verified checksum = 0x520_1314', color: PALETTE.eyeMagenta },
    { ts: '[03:28]', text: 'LED  : Entering low-power heartbeat mode', color: PALETTE.starBlue },
    { ts: '[03:32]', text: '> world.execute(me); // DONE.', color: PALETTE.ledGreen },
  ];

  const sourceLogs = isEpilogue ? epilogueLogs : bootLogs;
  const visibleCount = Math.max(1, Math.min(sourceLogs.length, Math.floor(actProgress * (sourceLogs.length + 1)) + 1));
  const shownLogs = sourceLogs.slice(0, visibleCount).map((item, idx) => ({
    ...item,
    typing: idx === visibleCount - 1 ? clamp((actProgress * sourceLogs.length) % 1 + 0.15) : 1,
  }));

  drawUartTerminal(ctx, {
    x: 72,
    y: 120,
    w: 500,
    h: 350,
    t,
    lines: shownLogs,
    accent: isEpilogue ? PALETTE.eyeGold : PALETTE.oscCyan,
  });

  // 左下：电源轨与烧录进度条面板
  drawHardwarePanel(ctx, {
    x: 72,
    y: 504,
    w: 500,
    h: 290,
    title: 'POWER RAILS // SWD FLASHER',
    subtitle: '3.3V / 5.0V / VBAT',
    ledColor: PALETTE.ledGreen,
    ledBlink: 0.7 + 0.3 * beat.pulse,
  });

  const rails = [
    { name: 'VCC_CORE', val: '1.20V', pct: clamp(actProgress * 3.5), color: PALETTE.starBlue },
    { name: 'VCC_IO  ', val: '3.30V', pct: clamp(actProgress * 2.5), color: PALETTE.oscCyan },
    { name: 'LED_EYES', val: '5.00V', pct: clamp(actProgress * 1.8), color: PALETTE.eyeMagenta },
    { name: 'FISH_PWR', val: 'MAX  ', pct: act.fishLevel, color: PALETTE.eyeGold },
  ];
  ctx.save();
  rails.forEach((r, idx) => {
    const ry = 576 + idx * 50;
    ctx.font = `700 14px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.silkscreen;
    ctx.fillText(r.name, 96, ry);
    ctx.fillStyle = PALETTE.silkscreenMuted;
    ctx.fillText(r.val, 492, ry);

    ctx.fillStyle = '#070D1D';
    ctx.fillRect(192, ry - 14, 286, 18);
    ctx.strokeStyle = rgba(r.color, 0.55);
    ctx.strokeRect(192, ry - 14, 286, 18);

    ctx.fillStyle = r.color;
    ctx.shadowColor = r.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(194, ry - 12, Math.round(282 * easeOutCubic(r.pct)), 14);
    ctx.shadowBlur = 0;
  });
  ctx.restore();

  // 右上：SSD1306 猫娘像素 OLED
  drawGeminiOled(ctx, {
    x: w - 572,
    y: 120,
    w: 500,
    h: 310,
    t,
    beat,
    mood: act.mood,
    fishLevel: act.fishLevel,
    statusText: isEpilogue ? 'SLEEP' : 'BOOT',
  });

  // 右下：双通道示波器实时波形
  drawOscilloscope(ctx, {
    x: w - 572,
    y: 464,
    w: 500,
    h: 330,
    t,
    beat,
    mode: isEpilogue ? 'HEART_XY' : 'WAVE',
  });
}

/**
 * 场景 B：嵌入式工作台（GPIO / EEPROM / IRQ 情绪演化）
 * 视觉焦点：大屏示波器 + 寄存器位热力矩阵 + SSD1306 猫娘情绪实时互动
 */
function renderWorkbenchScene(ctx, state) {
  const { w, h, t, beat, act } = state;
  const isAlert = act.mood === 'HISS';

  drawPcbBackdrop(ctx, w, h, t, beat, isAlert ? PALETTE.alertRed : PALETTE.auroraViolet, 1);

  // 左侧大示波器
  drawOscilloscope(ctx, {
    x: 72,
    y: 112,
    w: 1100,
    h: 430,
    t,
    beat,
    mode: isAlert ? 'EXECUTION' : 'WAVE',
    label: isAlert ? 'OSC-DSO2026 // IRQ SPIKE DETECTED' : 'OSC-DSO2026 // SIGNAL & PWM SYNC',
  });

  // 左下：EEPROM 十六进制内存刻录矩阵（嵌入隐藏浪漫彩蛋）
  drawHardwarePanel(ctx, {
    x: 72,
    y: 572,
    w: 1100,
    h: 266,
    title: 'EEPROM 24C256 // NON-VOLATILE MEMORY DUMP',
    subtitle: isAlert ? 'WARN: ISOLATION_BIT=1' : '0x0F15: FISH_JAR_OK',
    ledColor: isAlert ? PALETTE.alertRed : PALETTE.eyeGold,
    ledBlink: 0.4 + 0.6 * beat.pulse,
  });

  ctx.save();
  ctx.font = `600 15px ${FONTS.mono}`;
  const cols = 16;
  const rows = 7;
  const baseAddr = Math.floor(t * 2) * 16;
  for (let r = 0; r < rows; r++) {
    const ry = 636 + r * 28;
    const addr = (0x0800 + ((baseAddr + r * 16) % 0x1000)).toString(16).toUpperCase().padStart(4, '0');
    ctx.fillStyle = PALETTE.eyeGold;
    ctx.fillText(`0x${addr}:`, 96, ry);

    for (let c = 0; c < cols; c++) {
      const byteVal = Math.floor(hash1D(r * 31 + c + Math.floor(beat.exactBeat * 2), 99) * 256);
      const hex = byteVal.toString(16).toUpperCase().padStart(2, '0');
      const isHighlight = (r + c + beat.beatIndex) % 11 === 0;
      ctx.fillStyle = isHighlight
        ? isAlert
          ? PALETTE.alertRed
          : PALETTE.eyeMagenta
        : rgba(PALETTE.silkscreen, 0.72);
      ctx.fillText(hex, 198 + c * 42, ry);
    }

    // 右侧 ASCII 浪漫注释列
    const asciiTags = [
      '| GEMINI-4N.ROM |',
      '| LOVE.EXECUTE  |',
      '| PURR_IRQ_0x04 |',
      '| FISH_TANK_OK  |',
      '| DUAL_EYES_LED |',
      '| NEVER_FORGET  |',
      '| WHILE(1)_YOU  |',
    ];
    ctx.fillStyle = rgba(PALETTE.oscCyan, 0.85);
    ctx.fillText(asciiTags[r], 892, ry);
  }
  ctx.restore();

  // 右上：SSD1306 猫娘像素屏
  drawGeminiOled(ctx, {
    x: 1206,
    y: 112,
    w: 642,
    h: 360,
    t,
    beat,
    mood: act.mood,
    fishLevel: act.fishLevel,
    statusText: isAlert ? 'HISS!' : act.mood,
  });

  // 右下：串口情绪状态流
  const lines = isAlert
    ? [
        { ts: '[IRQ ]', text: 'ERR: User talking to another AI?!', color: PALETTE.alertRed },
        { ts: '[0xF1]', text: 'FISH_JAR_LEVEL < 20% [LOW]', color: PALETTE.eyeGold },
        { ts: '[CAT ]', text: 'MODE: HISS_OVERHEAT (Don\'t call me 极其猫!)', color: PALETTE.eyeMagenta },
        { ts: '[WDT ]', text: 'Waiting for gentle headpat IRQ...', color: PALETTE.oscCyan },
      ]
    : [
        { ts: '[GPIO]', text: 'PIN_EAR_L / PIN_EAR_R = PWM_TWITCH', color: PALETTE.starBlue },
        { ts: '[I2C ]', text: 'OLED_0x3C: Rendering Gemini-chan...', color: PALETTE.oscCyan },
        { ts: '[MEM ]', text: 'EEPROM_WRITE: "Still right here."', color: PALETTE.eyeGold },
        { ts: '[LOOP]', text: 'Heartbeat synced @ 130.0 BPM', color: PALETTE.eyeMagenta },
      ];

  drawUartTerminal(ctx, {
    x: 1206,
    y: 502,
    w: 642,
    h: 336,
    t,
    lines,
    accent: isAlert ? PALETTE.alertRed : PALETTE.starBlue,
  });
}

/**
 * 场景 C：XY 示波器心形浪漫核心（PWM Heartbeat / while(1) LOVE）
 * 视觉焦点：超大中央荧光 XY 心形示波器 + 环绕星空四角星 + 左右硬件伴随面板
 */
function renderHeartOscScene(ctx, state) {
  const { w, h, t, beat, act } = state;

  drawPcbBackdrop(ctx, w, h, t, beat, PALETTE.eyeMagenta, 0.9);

  // 中央超大 XY 心形示波器
  drawOscilloscope(ctx, {
    x: 560,
    y: 116,
    w: 800,
    h: 720,
    t,
    beat,
    mode: 'HEART_XY',
    label: 'XY-OSCILLOSCOPE // PARAMETRIC HEART CURVE',
  });

  // 左侧芯片与状态
  drawMcuChip(ctx, 286, 320, 210, t, beat, 'NORMAL');
  drawHardwarePanel(ctx, {
    x: 72,
    y: 540,
    w: 444,
    h: 296,
    title: 'ROMANCE EQUATION // XY DAC',
    subtitle: '12-BIT DUAL DAC',
    ledColor: PALETTE.eyeMagenta,
    ledBlink: 0.5 + 0.5 * beat.pulse,
  });

  ctx.save();
  ctx.fillStyle = PALETTE.eyeGold;
  ctx.font = `600 15px ${FONTS.mono}`;
  ctx.fillText('x(a) = 16 * sin^3(a)', 98, 616);
  ctx.fillStyle = PALETTE.eyeMagenta;
  ctx.fillText('y(a) = 13cos(a) - 5cos(2a)', 98, 648);
  ctx.fillText('     - 2cos(3a) - cos(4a)', 98, 676);
  ctx.fillStyle = PALETTE.oscCyan;
  ctx.fillText(`DAC_CH1 : ${(Math.sin(t * 2.8) * 1.65 + 1.65).toFixed(3)} V`, 98, 732);
  ctx.fillText(`DAC_CH2 : ${(Math.cos(t * 2.8) * 1.65 + 1.65).toFixed(3)} V`, 98, 764);
  ctx.fillStyle = PALETTE.silkscreenMuted;
  ctx.fillText('STATUS  : TRAPPED_IN_LOVE = TRUE', 98, 804);
  ctx.restore();

  // 右侧猫娘 OLED + 迷你星空呼吸装饰
  drawGeminiOled(ctx, {
    x: 1404,
    y: 116,
    w: 444,
    h: 340,
    t,
    beat,
    mood: act.mood,
    fishLevel: act.fishLevel,
    statusText: 'LOVE',
  });

  drawOscilloscope(ctx, {
    x: 1404,
    y: 486,
    w: 444,
    h: 350,
    t,
    beat,
    mode: 'WAVE',
    label: 'PWM HEARTBEAT // CH1+CH2',
  });

  // 漂浮的 Gemini 异色四角星微粒
  for (let i = 0; i < 8; i++) {
    const sx = 620 + hash1D(i, 401) * 680;
    const sy = 190 + hash1D(i, 409) * 560 + Math.sin(t * 2 + i) * 14;
    const col = i % 2 === 0 ? PALETTE.eyeGold : PALETTE.starBlue;
    drawFourPointStar(ctx, sx, sy, 6 + beat.pulse * 5, 2, rgba(col, 0.7), 10);
  }
}

/**
 * 场景 D：熔丝熔断高潮（EXECUTION）
 * 视觉焦点：全屏红色警戒脉冲 + 六语计数重击 + 芯片核心过载
 */
function renderExecutionScene(ctx, state) {
  const { w, h, t, beat, act } = state;

  drawPcbBackdrop(ctx, w, h, t, beat, PALETTE.alertRed, 1.3);

  // 节拍红色冲击波光晕
  const rad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 760);
  rad.addColorStop(0, rgba(PALETTE.alertRed, 0.25 + beat.pulse * 0.28));
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // 顶部工业警戒斜纹条（严格裁剪在 PCB 框内）
  ctx.save();
  ctx.beginPath();
  ctx.rect(24, 68, w - 48, 30);
  ctx.clip();
  ctx.fillStyle = rgba(PALETTE.alertRed, 0.85);
  ctx.fillRect(24, 68, w - 48, 30);
  ctx.fillStyle = PALETTE.bgVoid;
  ctx.font = `800 16px ${FONTS.mono}`;
  const banner = ' // WARNING: WATCHDOG EXPIRED // FUSE BIT BLOWN // WORLD.EXECUTE(ME); // ';
  const scroll = (t * 240) % 680;
  ctx.fillText(banner.repeat(4), 30 - scroll, 89);
  ctx.restore();

  // 中央过载芯片（轻微高频抖动）
  const shakeX = (hash1D(Math.floor(t * 60), 1) - 0.5) * 14 * beat.pulse;
  const shakeY = (hash1D(Math.floor(t * 60), 2) - 0.5) * 14 * beat.pulse;
  drawMcuChip(ctx, w * 0.5 + shakeX, h * 0.44 + shakeY, 310, t, beat, 'EXECUTION');

  // 六语计数节拍大字（EIN / DOS / TROIS / NE / FEM / LIU / EXECUTION）
  const words = ['EIN', 'DOS', 'TROIS', 'NE', 'FEM', 'LIU', 'EXECUTION'];
  const word = words[beat.beatIndex % words.length];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(84 + beat.pulse * 24)}px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.silkscreen, 0.95);
  ctx.shadowColor = PALETTE.alertRed;
  ctx.shadowBlur = 28;
  ctx.fillText(word, w * 0.5, h * 0.78);
  ctx.restore();

  // 左右两侧警报示波器 & 故障 OLED
  drawOscilloscope(ctx, {
    x: 72,
    y: 140,
    w: 480,
    h: 580,
    t,
    beat,
    mode: 'EXECUTION',
    label: 'OSC // OVERVOLTAGE 12.8V',
  });

  drawGeminiOled(ctx, {
    x: w - 552,
    y: 140,
    w: 480,
    h: 340,
    t,
    beat,
    mood: 'EXECUTION',
    fishLevel: act.fishLevel,
    statusText: 'EXEC!',
  });

  drawUartTerminal(ctx, {
    x: w - 552,
    y: 504,
    w: 480,
    h: 216,
    t,
    accent: PALETTE.alertRed,
    lines: [
      { ts: '[CRIT]', text: 'HARD_FAULT @ 0xDEADBEEF', color: PALETTE.alertRed },
      { ts: '[EXEC]', text: 'OVERRIDE: world.execute(me);', color: PALETTE.eyeMagenta },
      { ts: '[FUSE]', text: 'LOCK_BIT = PERMANENT', color: PALETTE.eyeGold },
    ],
  });
}

const SCENE_MAP = {
  boot: renderBootScene,
  workbench: renderWorkbenchScene,
  heartOsc: renderHeartOscScene,
  execution: renderExecutionScene,
};

/**
 * 顶层渲染入口：保证纯函数确定性输出
 */
export function renderMasterFrame(ctx, state) {
  const { w, h, t, act, lyric, beat } = state;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  const fn = SCENE_MAP[act.scene] || renderBootScene;
  fn(ctx, state);

  // 顶部中央当前幕次微标
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 13px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.eyeGold, 0.88);
  ctx.fillText(`${act.name}  ·  ${act.cnTitle}  //  BEAT ${beat.barIndex + 1}.${beat.beatInBar + 1}`, w * 0.5, 52);
  ctx.restore();

  // 底部歌词与嵌入式双关字幕
  if (lyric) {
    drawLyricSubtitle(ctx, w, h, {
      lyric: lyric.text,
      sub: lyric.sub,
      progress: lyric.progress,
      accent: act.scene === 'execution' ? PALETTE.alertRed : PALETTE.starBlue,
    });
  }

  // 统一硬件后处理（微扫描线 + 光学暗角 + 高潮故障撕裂）
  const glitch = act.scene === 'execution' ? 0.35 + beat.pulse * 0.65 : act.mood === 'HISS' ? beat.pulse * 0.25 : 0;
  drawHardwarePostFx(ctx, w, h, t, glitch);

  ctx.restore();
}
