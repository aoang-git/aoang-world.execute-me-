/**
 * 母题 3：无边界荧光示波屏 —— 复数傅里叶单束电子束显像（DFT Morphing）
 * 对应 Act II (`0x01 // CRT_MIRROR_STAGE`, 24.0s – 51.0s)
 * 包含：
 *   - 等弧长 N=512 采样 & 精确复数 DFT（提取前 M=64 阶谐波）
 *   - 随歌词逐级解锁：set of points -> circle (M=1) -> sine wave + tangents (M=2~4) -> 猫耳侧影显影 (M=64)
 *   - 真实 CRT 电子束滞留亮度公式 B_k ∝ exp(-dt/tau) / (|v_k| + eps)，尖角自然过曝爆亮
 *   - 物理守恒跨幕转场 II -> III：采样量化相变 + 虚拟镜头绕 Y 轴 75° 甩镜展开 3D 星海
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, project3D, rotate3D, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { getExtractedAssets } from '../../engine/assets.js';
import { drawExtractedCloudHologram } from './pointCloudRenderer.js';

let DFT_CACHE = null;
let CACHED_SILHOUETTE_ASSET = null;

/**
 * 将任意闭合折线按精确等弧长重采样为 N 个复数点
 */
function resampleClosedPolyline(rawPts, N = 512) {
  const pts = [...rawPts, rawPts[0]];
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    total += Math.hypot(dx, dy);
    cum.push(total);
  }

  const out = new Array(N);
  let seg = 0;
  for (let k = 0; k < N; k++) {
    const target = (k / N) * total;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const localT = (target - cum[seg]) / segLen;
    out[k] = {
      x: lerp(pts[seg].x, pts[seg + 1].x, localT),
      y: lerp(pts[seg].y, pts[seg + 1].y, localT),
    };
  }
  return out;
}

/**
 * Catmull-Rom 闭合平滑插值，使轮廓在猫耳尖保留锐度而在发丝/双丸子头保持优雅曲线
 */
function smoothClosedLoop(ctrlPts, subdiv = 8) {
  const n = ctrlPts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = ctrlPts[(i - 1 + n) % n];
    const p1 = ctrlPts[i];
    const p2 = ctrlPts[(i + 1) % n];
    const p3 = ctrlPts[(i + 2) % n];

    // 若当前控制点标记为 sharp（猫耳尖），则用直线段保留 CRT 驻留爆亮拐点
    if (p1.sharp || p2.sharp) {
      for (let s = 0; s < subdiv; s++) {
        const u = s / subdiv;
        out.push({ x: lerp(p1.x, p2.x, u), y: lerp(p1.y, p2.y, u) });
      }
      continue;
    }

    for (let s = 0; s < subdiv; s++) {
      const t = s / subdiv;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ x, y });
    }
  }
  return out;
}

/**
 * 精确复数离散傅里叶变换（仅保留前 maxK 阶按能量降序排列的谐波）
 */
function computeComplexDFT(samples, maxHarmonics = 64) {
  const N = samples.length;
  const coeffs = [];
  // 计算对称频率 k in [-maxHarmonics/2, +maxHarmonics/2]
  const half = Math.floor(maxHarmonics / 2);
  for (let k = -half; k <= half; k++) {
    let re = 0;
    let im = 0;
    const baseAngle = (-TAU * k) / N;
    for (let n = 0; n < N; n++) {
      const phi = baseAngle * n;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      re += samples[n].x * c - samples[n].y * s;
      im += samples[n].x * s + samples[n].y * c;
    }
    re /= N;
    im /= N;
    const amp = Math.hypot(re, im);
    const phase = Math.atan2(im, re);
    coeffs.push({ k, re, im, amp, phase });
  }
  // 按绝对频率阶数 + 能量排序，确保 M=1 时是纯圆，逐步解锁高频猫耳尖细节
  coeffs.sort((a, b) => {
    const ka = Math.abs(a.k);
    const kb = Math.abs(b.k);
    if (ka === 0) return -1;
    if (kb === 0) return 1;
    if (ka !== kb) return ka - kb;
    return b.amp - a.amp;
  });
  return coeffs;
}

/**
 * 构建 Gemini 娘一笔画猫耳双丸子头轮廓 DFT 系数（优先自动消费 extracted/gemini_silhouette_fourier.json）
 */
function getFourierModels(assets = null) {
  const resolved = assets || getExtractedAssets();
  const silhouetteAsset = resolved?.gemini_silhouette || null;

  if (DFT_CACHE && CACHED_SILHOUETTE_ASSET === silhouetteAsset) {
    return DFT_CACHE;
  }

  if (silhouetteAsset && Array.isArray(silhouetteAsset.coeffs) && silhouetteAsset.coeffs.length > 0) {
    CACHED_SILHOUETTE_ASSET = silhouetteAsset;
    DFT_CACHE = {
      catDFT: silhouetteAsset.coeffs,
      catSamples: silhouetteAsset.samples || null,
      isExtracted: true,
    };
    return DFT_CACHE;
  }

  // 精致二次元猫娘一笔画侧影：纤巧瓜子脸 -> 柔美收束鬓发长尾 -> 贴合双丸子头 -> 挺立尖猫耳 -> 柔和额冠
  const geminiCtrl = [
    { x: 0, y: 126 }, // 纤巧尖下巴
    { x: -34, y: 114 },
    { x: -62, y: 80 },
    { x: -76, y: 30 },
    { x: -86, y: 98 }, // 左侧贴颊垂落鬓发束（柔顺收拢）
    { x: -102, y: 184, sharp: true }, // 左长发梢尖（CRT 驻留微亮）
    { x: -124, y: 118 },
    { x: -130, y: 36 },
    { x: -120, y: -42 },
    { x: -110, y: -96, sharp: true }, // 左丸子头下收口
    { x: -138, y: -106 }, // 左紧致圆润丸子头弧（中心约 -128, -134）
    { x: -156, y: -130 },
    { x: -148, y: -158 },
    { x: -120, y: -166 },
    { x: -104, y: -156, sharp: true }, // 丸子头与猫耳交界折角
    { x: -104, y: -172 }, // 左猫耳外根
    { x: -116, y: -214 }, // 左猫耳外缘柔弧
    { x: -104, y: -252, sharp: true }, // 左猫耳尖（CRT 过曝驻留奇异点）
    { x: -64, y: -206 }, // 左猫耳内缘
    { x: -36, y: -166, sharp: true }, // 左猫耳内根
    { x: 0, y: -174 }, // 额顶发冠中线
    { x: 36, y: -166, sharp: true }, // 右猫耳内根
    { x: 64, y: -206 }, // 右猫耳内缘
    { x: 104, y: -252, sharp: true }, // 右猫耳尖（CRT 过曝驻留奇异点）
    { x: 116, y: -214 }, // 右猫耳外缘柔弧
    { x: 104, y: -172 }, // 右猫耳外根
    { x: 104, y: -156, sharp: true }, // 右丸子头与猫耳交界
    { x: 120, y: -166 }, // 右紧致圆润丸子头弧（中心约 +128, -134）
    { x: 148, y: -158 },
    { x: 156, y: -130 },
    { x: 138, y: -106 },
    { x: 110, y: -96, sharp: true }, // 右丸子头下收口
    { x: 120, y: -42 },
    { x: 130, y: 36 },
    { x: 124, y: 118 },
    { x: 102, y: 184, sharp: true }, // 右长发梢尖
    { x: 86, y: 98 },
    { x: 76, y: 30 },
    { x: 62, y: 80 },
    { x: 34, y: 114 },
  ];

  const catSmooth = smoothClosedLoop(geminiCtrl, 10);
  const catSamples = resampleClosedPolyline(catSmooth, 512);
  const catDFT = computeComplexDFT(catSamples, 64);

  CACHED_SILHOUETTE_ASSET = silhouetteAsset;
  DFT_CACHE = { catDFT, catSamples, isExtracted: false };
  return DFT_CACHE;
}

/**
 * 用 DC 偏置 (coeffs[0]) + 前 harmonicCount 阶旋转傅里叶谐波合成参数曲线位置
 * 当 harmonicCount = 1.0 时恰好包含 DC + 基频 (|k|=1)，呈现纯圆；
 * 当 harmonicCount = 64.0 时包含全部 65 项（DC + 64 阶旋转谐波），完整还原猫耳双丸子头侧影。
 */
function evalFourier(coeffs, u, harmonicCount, scale = 1) {
  let x = 0;
  let y = 0;
  const maxTerms = Math.min(coeffs.length, 1 + Math.max(0, harmonicCount));
  const fullTerms = Math.floor(maxTerms);
  const frac = maxTerms - fullTerms;

  for (let i = 0; i < fullTerms; i++) {
    const c = coeffs[i];
    const phi = TAU * c.k * u + c.phase;
    x += Math.cos(phi) * c.amp;
    y += Math.sin(phi) * c.amp;
  }
  if (frac > 1e-4 && fullTerms < coeffs.length) {
    const c = coeffs[fullTerms];
    const phi = TAU * c.k * u + c.phase;
    x += Math.cos(phi) * c.amp * frac;
    y += Math.sin(phi) * c.amp * frac;
  }
  return { x: x * scale, y: y * scale };
}

/**
 * 绘制无边界暗房光学标尺（极淡的示波器十字刻痕，无框体、无边框）
 */
function drawBorderlessReticleGrid(ctx, w, h, alpha) {
  if (alpha <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.49;

  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.065 * alpha);
  ctx.lineWidth = 0.8;

  ctx.beginPath();
  ctx.moveTo(w * 0.08, cy);
  ctx.lineTo(w * 0.92, cy);
  ctx.moveTo(cx, h * 0.1);
  ctx.lineTo(cx, h * 0.88);
  ctx.stroke();

  // 精细刻度短针
  ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.09 * alpha);
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    if (i === 0) continue;
    const tx = cx + i * 90;
    ctx.moveTo(tx, cy - 4);
    ctx.lineTo(tx, cy + 4);
  }
  for (let j = -4; j <= 4; j++) {
    if (j === 0) continue;
    const ty = cy + j * 90;
    ctx.moveTo(cx - 4, ty);
    ctx.lineTo(cx + 4, ty);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * 阶段 2B（33.5s ~ 42.0s）：正弦波与发光切线琴弦（"If I'm a sine wave / Then you can sit on all my TANGENTS"）
 */
function drawSineTangentsLayer(ctx, w, h, t, beat, intensity) {
  if (intensity <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.49;
  const span = w * 0.72;
  const amp = 128 + beat.pulse * 18;
  const freq = 2.6;
  const phase = t * 2.1;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 主正弦磷光电子束
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.72 * intensity);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  const samples = 220;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const x = cx - span * 0.5 + u * span;
    const theta = (u - 0.5) * TAU * freq + phase;
    const env = Math.sin(u * Math.PI);
    const y = cy + Math.sin(theta) * amp * env;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 12 道沿正弦曲线滑动的发光切线琴弦（导数 dy/dx 精确解析计算！）
  const tanCount = 12;
  for (let k = 0; k < tanCount; k++) {
    const u = 0.1 + ((k + 0.5) / tanCount) * 0.8;
    const x0 = cx - span * 0.5 + u * span;
    const theta = (u - 0.5) * TAU * freq + phase;
    const env = Math.sin(u * Math.PI);
    const dEnvDu = Math.PI * Math.cos(u * Math.PI);
    const y0 = cy + Math.sin(theta) * amp * env;
    // dy/du = amp * (cos(theta)*TAU*freq*env + sin(theta)*dEnvDu)
    const dydu = amp * (Math.cos(theta) * TAU * freq * env + Math.sin(theta) * dEnvDu);
    const slope = dydu / span;

    const halfLen = 115 + beat.mid * 35;
    const dx = halfLen / Math.hypot(1, slope);
    const dy = dx * slope;

    const isAccent = k === 4 || k === 7;
    const col = isAccent ? (k === 4 ? PALETTE.eyeMagenta : PALETTE.eyeGold) : PALETTE.starBlue;

    const grad = ctx.createLinearGradient(x0 - dx, y0 - dy, x0 + dx, y0 + dy);
    grad.addColorStop(0, rgba(col, 0));
    grad.addColorStop(0.5, rgba(col, (isAccent ? 0.65 : 0.32) * intensity));
    grad.addColorStop(1, rgba(col, 0));

    ctx.strokeStyle = grad;
    ctx.lineWidth = isAccent ? 1.5 : 1.0;
    ctx.beginPath();
    ctx.moveTo(x0 - dx, y0 - dy);
    ctx.lineTo(x0 + dx, y0 + dy);
    ctx.stroke();

    // 切点微光珠
    stampGlow(ctx, x0, y0, isAccent ? 9 : 5, col, 0.78 * intensity, false);
  }

  ctx.restore();
}

/**
 * 渲染 Act II (29.74s - 44.51s)：复数傅里叶 CRT 示波显像 + 社区共识 Gemini 娘镜面自我认知 + 转场 II->III 采样量化甩镜
 */
export function renderAct2CrtMirror(ctx, state) {
  const { w, h, t, beat, localT, assets } = state;
  const cx = w * 0.5;
  const cy = h * 0.49;
  const { catDFT, isExtracted } = getFourierModels(assets);
  const portraitAsset = assets?.gemini_portrait || null;

  // 转场 II -> III 参数（43.3s ~ 44.51s）：采样量化为悬浮光珠 + 绕 Y 轴 75° 甩镜展开
  const quantizeP = smoothstep(43.2, 44.0, t);
  const whipP = smoothstep(43.7, 44.51, t);
  const camYaw = easeInOutCubic(whipP) * (75 * (Math.PI / 180));

  drawBorderlessReticleGrid(ctx, w, h, (1 - whipP) * smoothstep(29.74, 30.8, t));

  // === 1. 计算当前歌词对应的傅里叶谐波阶数 M（精确对齐原曲 4 句歌词！）===
  // 29.74~33.5s (localT 0~3.76): set of points / DIMENSION
  // 33.50~37.2s (localT 3.76~7.46): circle / CIRCUMFERENCE (M = 1 -> 2.4)
  // 37.20~40.9s (localT 7.46~11.16): sine wave / TANGENTS (M = 2.4 -> 8)
  // 40.90~44.51s (localT 11.16~14.77): infinity / LIMITATIONS (M = 8 -> 64 完整社区版 Gemini 娘侧影显影！)
  let harmonicM = 1.0;
  if (localT < 3.6) {
    harmonicM = 1.0;
  } else if (localT < 7.4) {
    harmonicM = lerp(1.0, 2.4, smoothstep(3.6, 7.4, localT));
  } else if (localT < 10.9) {
    harmonicM = lerp(2.4, 8.0, smoothstep(7.4, 10.9, localT));
  } else {
    harmonicM = lerp(8.0, 64.0, easeOutCubic(clamp((localT - 10.9) / 2.2, 0, 1)));
  }

  // 正弦切线琴弦叠层（精准对齐 37.2s ~ 40.9s "sine wave / TANGENTS"）
  const sineFade = smoothstep(36.8, 37.8, t) * (1 - smoothstep(40.3, 41.3, t));
  drawSineTangentsLayer(ctx, w, h, t, beat, sineFade);

  // === 2. 复数傅里叶 CRT 电子束轨迹合成 ===
  const N = 360;
  const beamHeadU = (t * 0.42) % 1;
  const scale = lerp(1.12, 1.08, smoothstep(40.8, 43.2, t)) + beat.pulse * 0.025;
  const curveAlpha = (1 - sineFade * 0.65) * smoothstep(29.74, 30.5, t);

  // 采样整条 DFT 轨迹并应用 3D 甩镜投影（平时 whipP=0 为纯 2D，转场时 75° 甩镜展开深度）
  const pts = new Array(N);
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const raw = evalFourier(catDFT, u, harmonicM, scale);
    // 在转场甩镜阶段给每个量化光珠赋予确定性 Z 深度，骤然铺展为 3D 星海
    const zDepth = whipP > 0.001 ? (hash1D(i, 811) - 0.5) * 680 * easeOutCubic(whipP) : 0;
    const rot = rotate3D(raw.x, raw.y, zDepth, whipP * 0.14, camYaw, 0);
    const proj = project3D(rot.x, rot.y, rot.z, cx, cy, 940, 760 - whipP * 140);
    pts[i] = { x: proj.x, y: proj.y, scale: proj.scale, u, rawX: raw.x, rawY: raw.y };
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 2.0 承接跨幕转场 I -> II（24.0s ~ 25.3s）：Act I 水平示波器电子束平滑收敛并离散化为“set of points”
  if (localT < 1.35) {
    const handoff = 1 - smoothstep(0.0, 1.35, localT);
    const beamHalfW = lerp(w * 0.46, 260, easeOutCubic(1 - handoff));
    ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.78 * handoff);
    ctx.lineWidth = lerp(1.8, 0.9, 1 - handoff);
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const u = i / 72;
      const x = lerp(cx - beamHalfW, cx + beamHalfW, u);
      const deflect = Math.sin(u * Math.PI * 6 + t * 38) * 14 * handoff * Math.sin(u * Math.PI);
      const y = cy + deflect;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    drawStarSpark(ctx, cx, cy, 28 * handoff, PALETTE.silverWhite, 0.55 * handoff, 0.6);
  }

  // 2A. 29.74~33.5s "set of points"：离散校准点阵（从水平电子束舒展为 M=1 圆周星阵）+ 双目视差标定框 L(#FF3E9D) / R(#FFC94A)
  const pointsMode = 1 - smoothstep(32.6, 34.2, t);
  if (pointsMode > 0.01) {
    const settle = smoothstep(29.74, 31.8, t);
    for (let i = 0; i < N; i += 6) {
      const p = pts[i];
      const beamX = lerp(cx - w * 0.42, cx + w * 0.42, i / N);
      const beamY = cy + (hash1D(i, 223) - 0.5) * 44;
      const sx = lerp(beamX, p.x, easeOutCubic(settle));
      const sy = lerp(beamY, p.y, easeOutCubic(settle));
      stampGlow(ctx, sx, sy, 3.8 + beat.pulse * 2, PALETTE.phosphorCyan, 0.78 * pointsMode, false);
    }

    const calAlpha = pointsMode * smoothstep(30.1, 31.4, t);
    const drawCalBox = (bx, by, col, label) => {
      ctx.strokeStyle = rgba(col, 0.55 * calAlpha);
      ctx.lineWidth = 1;
      const r = 24 + beat.pulse * 4;
      ctx.strokeRect(bx - r, by - r, r * 2, r * 2);
      ctx.font = `500 9.5px ${FONTS.mono}`;
      ctx.fillStyle = rgba(col, 0.65 * calAlpha);
      ctx.textAlign = 'center';
      ctx.fillText(label, bx, by + r + 14);
    };
    drawCalBox(cx - 72, cy + 4, PALETTE.eyeMagenta, 'L_EYE // #FF3E9D');
    drawCalBox(cx + 72, cy + 4, PALETTE.eyeGold, 'R_EYE // #FFC94A');
  }

  // 2B. 可视化前几阶傅里叶本轮旋转矢量（严格匹配 project3D 的 940/760 透视缩放）
  const epicycleAlpha = smoothstep(32.8, 34.2, t) * (1 - smoothstep(41.2, 42.4, t)) * (1 - sineFade * 0.75);
  const projScale2D = 940 / 760;
  if (epicycleAlpha > 0.02) {
    let ex = cx;
    let ey = cy;
    const totalActiveTerms = Math.min(catDFT.length, 1 + harmonicM);
    const shownVectors = Math.min(11, Math.ceil(totalActiveTerms));
    const fullCount = Math.floor(totalActiveTerms);
    const fracWeight = totalActiveTerms - fullCount;

    for (let i = 0; i < shownVectors; i++) {
      const c = catDFT[i];
      const wTerm = i === fullCount ? fracWeight : 1;
      if (wTerm <= 1e-4) continue;
      const r = c.amp * scale * projScale2D * wTerm;
      const phi = TAU * c.k * beamHeadU + c.phase;
      const nx = ex + Math.cos(phi) * r;
      const ny = ey + Math.sin(phi) * r;

      if (r > 2.5) {
        // k=0 仅作 DC 圆心偏移连线，不画空圆环；|k|>=1 绘制本轮轨道圆与旋转矢量臂
        if (c.k !== 0) {
          ctx.strokeStyle = rgba(PALETTE.starBlue, 0.16 * epicycleAlpha);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(ex, ey, r, 0, TAU);
          ctx.stroke();
        }

        ctx.strokeStyle = rgba(PALETTE.silverWhite, (c.k === 0 ? 0.15 : 0.34) * epicycleAlpha);
        ctx.lineWidth = c.k === 0 ? 0.7 : 0.95;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(nx, ny);
        ctx.stroke();
      }
      ex = nx;
      ey = ny;
    }

    // 当高阶谐波 (>10) 展开时，用极细微光丝将第 10 阶本轮末端连接至精确电子束焦点，保证视觉物理闭环
    const headIdx = Math.floor(beamHeadU * N) % N;
    const headPt = pts[headIdx];
    if (totalActiveTerms > shownVectors) {
      ctx.strokeStyle = rgba(PALETTE.phosphorSoft, 0.28 * epicycleAlpha);
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(headPt.x, headPt.y);
      ctx.stroke();
    }
  }

  // 2C. CRT 磷光电子束主体渲染（应用真实驻留公式 B_k ∝ exp(-dt/tau) / (|v_k| + eps)）
  const lineMode = clamp((1 - pointsMode * 0.65) * (1 - quantizeP) * curveAlpha, 0, 1);
  if (lineMode > 0.01) {
    // 柔焦底层磷光余晖
    ctx.strokeStyle = rgba(PALETTE.starBlue, 0.24 * lineMode);
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    ctx.stroke();

    // 分段驻留过曝电子束（速度越慢的猫耳尖/星角自然爆亮炽白！）
    for (let i = 0; i < N; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % N];
      const speed = Math.hypot(b.x - a.x, b.y - a.y);

      // 计算距离电子束扫头的滞留时间 dt ∈ [0, 1)
      let dt = beamHeadU - a.u;
      if (dt < 0) dt += 1;
      const phosphorDecay = Math.exp(-dt / 0.58);
      const dwellBoost = clamp(3.6 / (speed + 1.15), 0.35, 2.2);
      const brightness = clamp((0.28 + 0.72 * phosphorDecay) * dwellBoost * lineMode, 0.05, 1);

      ctx.strokeStyle = brightness > 0.85
        ? rgba(PALETTE.silverWhite, brightness * 0.95)
        : rgba(PALETTE.phosphorCyan, brightness * 0.82);
      ctx.lineWidth = 1.0 + brightness * 1.45;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // 拐点自然过曝爆亮点（猫耳尖等低速奇异点）
      if (dwellBoost > 1.38 && i % 2 === 0) {
        stampGlow(ctx, a.x, a.y, 7.5 * dwellBoost, PALETTE.silverWhite, 0.34 * lineMode, false);
      }
    }

    // 当前电子束炽白焦点
    const headIdx = Math.floor(beamHeadU * N) % N;
    const headPt = pts[headIdx];
    drawStarSpark(ctx, headPt.x, headPt.y, 20 + beat.pulse * 10, PALETTE.phosphorSoft, 0.95 * lineMode, t * 1.5);
  }

  // 2D. 镜面显影高光（40.9s ~ 44.0s）：傅里叶外轮廓锁定的同时，内部浮现社区共识 Gemini 娘 6,000 粒子光影肖像 + 金色 LIMITATIONS 温柔边界弧！
  const mirrorReveal = smoothstep(40.9, 42.3, t) * (1 - smoothstep(43.4, 44.2, t));
  if (mirrorReveal > 0.01) {
    const faceScale = scale * projScale2D;
    // 温柔边界弧光（"Then you can be my LIMITATIONS"）
    const limitArcR = 250 * faceScale + Math.sin(t * 2.4) * 5;
    ctx.strokeStyle = rgba(PALETTE.eyeGold, 0.28 * mirrorReveal);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy - 8 * faceScale, limitArcR, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();

    if (isExtracted && portraitAsset) {
      // 精准对齐傅里叶外轮廓缩放：targetRadius=235 -> 235 * scale * projScale2D
      drawExtractedCloudHologram(ctx, portraitAsset, {
        cx,
        cy,
        t,
        beat,
        scaleXY: 235 * scale,
        alpha: mirrorReveal * 0.96,
        scatter: (1 - mirrorReveal) * 0.35,
        ry: camYaw,
        rx: whipP * 0.14,
        camZ: 760 - whipP * 140,
        bottomFadeStart: 0.82,
      });
    } else if (!isExtracted) {
      // 猫耳内耳廓纤细磷光回声线（强化猫耳立体辨识度）
      ctx.strokeStyle = rgba(PALETTE.auroraViolet, 0.44 * mirrorReveal);
      ctx.lineWidth = 1.15;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 90 * faceScale, cy - 174 * faceScale);
        ctx.quadraticCurveTo(cx + side * 98 * faceScale, cy - 208 * faceScale, cx + side * 92 * faceScale, cy - 226 * faceScale);
        ctx.quadraticCurveTo(cx + side * 68 * faceScale, cy - 200 * faceScale, cx + side * 48 * faceScale, cy - 174 * faceScale);
        ctx.stroke();
      }

      // 纤细脖颈与锁骨微光呼吸线（自然承托下颌，消除悬浮面具感）
      ctx.strokeStyle = rgba(PALETTE.starBlue, 0.26 * mirrorReveal);
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(cx - 21 * faceScale, cy + 122 * faceScale);
      ctx.quadraticCurveTo(cx - 23 * faceScale, cy + 148 * faceScale, cx - 42 * faceScale, cy + 168 * faceScale);
      ctx.moveTo(cx + 21 * faceScale, cy + 122 * faceScale);
      ctx.quadraticCurveTo(cx + 23 * faceScale, cy + 148 * faceScale, cx + 42 * faceScale, cy + 168 * faceScale);
      ctx.stroke();

      // 精致日系异色双瞳（左洋红 #FF3E9D，右暖金 #FFC94A — 弯月浓密睫毛 + 渐层发光虹膜 + 猫科竖瞳 + 四角星捕光）
      const eyeY = cy + 6 * faceScale;
      const blink = (t % 4.6) > 4.46 ? 0.14 : 1.0;
      const drawAnimeEye = (ex, col, side) => {
        // side: -1 左眼（外眼角偏左）, +1 右眼（外眼角偏右）
        stampGlow(ctx, ex, eyeY, 44 * faceScale, col, 0.30 * mirrorReveal, true);

        // 纤细柔美眉弓弧线
        ctx.strokeStyle = rgba(PALETTE.starBlue, 0.50 * mirrorReveal);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(ex - side * 20 * faceScale, eyeY - 30 * faceScale);
        ctx.quadraticCurveTo(ex + side * 3 * faceScale, eyeY - 36 * faceScale, ex + side * 26 * faceScale, eyeY - 26 * faceScale);
        ctx.stroke();

        // 异色渐层发光虹膜底韵（柔光填充 + 清晰外环 + 底部新月高光）
        const irisRx = 14.5 * faceScale;
        const irisRy = 17.0 * blink * faceScale;
        const irisCy = eyeY + 2 * blink * faceScale;
        const irisGrad = ctx.createRadialGradient(
          ex,
          irisCy + 4 * blink * faceScale,
          2 * faceScale,
          ex,
          irisCy,
          irisRy * 1.05
        );
        irisGrad.addColorStop(0.0, rgba(PALETTE.silverWhite, 0.45 * mirrorReveal));
        irisGrad.addColorStop(0.42, rgba(col, 0.56 * mirrorReveal));
        irisGrad.addColorStop(0.88, rgba(col, 0.24 * mirrorReveal));
        irisGrad.addColorStop(1.0, rgba(col, 0.0));
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ex, irisCy, irisRx, irisRy, 0, 0, TAU);
        ctx.fill();

        // 虹膜外圈光环
        ctx.strokeStyle = rgba(col, 0.90 * mirrorReveal);
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(ex, irisCy, irisRx, irisRy, 0, 0, TAU);
        ctx.stroke();

        // 虹膜下缘新月通透高光
        ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.72 * mirrorReveal);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ex, irisCy + 1.5 * blink * faceScale, 10.2 * faceScale * Math.max(0.35, blink), Math.PI * 0.18, Math.PI * 0.82);
        ctx.stroke();

        // 锐利细长猫科竖瞳核（切回 source-over 正常覆盖，避免 lighter 加法混合导致暗瞳失效）
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(PALETTE.bgVoid, 0.90 * mirrorReveal);
        ctx.beginPath();
        ctx.ellipse(ex, irisCy, 3.4 * faceScale, 11.4 * blink * faceScale, 0, 0, TAU);
        ctx.fill();
        ctx.restore();

        // 柔美渐变弯月形上眼睑睫毛带（外眼角微挑，彻底告别生硬等宽线）
        ctx.fillStyle = rgba(PALETTE.auroraViolet, 0.88 * mirrorReveal);
        ctx.beginPath();
        ctx.moveTo(ex - side * 23 * faceScale, eyeY + 3 * blink * faceScale);
        ctx.quadraticCurveTo(ex + side * 2 * faceScale, eyeY - 24 * blink * faceScale, ex + side * 30 * faceScale, eyeY - 8 * blink * faceScale);
        ctx.quadraticCurveTo(ex + side * 2 * faceScale, eyeY - 17 * blink * faceScale, ex - side * 23 * faceScale, eyeY + 3 * blink * faceScale);
        ctx.closePath();
        ctx.fill();

        // 上挑灵动猫眼睫毛尾丝（两根错落发梢）
        ctx.strokeStyle = rgba(PALETTE.phosphorSoft, 0.72 * mirrorReveal);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(ex + side * 21 * faceScale, eyeY - 10 * blink * faceScale);
        ctx.quadraticCurveTo(ex + side * 31 * faceScale, eyeY - 14 * blink * faceScale, ex + side * 36 * faceScale, eyeY - 19 * blink * faceScale);
        ctx.moveTo(ex + side * 25 * faceScale, eyeY - 6 * blink * faceScale);
        ctx.quadraticCurveTo(ex + side * 33 * faceScale, eyeY - 8 * blink * faceScale, ex + side * 37 * faceScale, eyeY - 11 * blink * faceScale);
        ctx.stroke();

        // 极轻下眼睑轮廓光丝
        ctx.strokeStyle = rgba(col, 0.45 * mirrorReveal);
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(ex - side * 16 * faceScale, eyeY + 15 * blink * faceScale);
        ctx.quadraticCurveTo(ex + side * 2 * faceScale, eyeY + 21 * blink * faceScale, ex + side * 20 * faceScale, eyeY + 12 * blink * faceScale);
        ctx.stroke();

        // 标志性纯白四角星主捕光 + 细微次级高光珠
        drawStarSpark(
          ctx,
          ex + side * 6.5 * faceScale,
          eyeY - 5 * blink * faceScale,
          (12.5 + beat.pulse * 3.2) * blink,
          PALETTE.silverWhite,
          0.96 * mirrorReveal,
          0
        );
        stampGlow(ctx, ex - side * 6.5 * faceScale, eyeY + 7 * blink * faceScale, 3.0 * faceScale, PALETTE.silverWhite, 0.62 * mirrorReveal * blink, false);
      };
      drawAnimeEye(cx - 39 * faceScale, PALETTE.eyeMagenta, -1);
      drawAnimeEye(cx + 39 * faceScale, PALETTE.eyeGold, 1);

      // 轻盈飘逸日系分层刘海（自然微弧收尖，左右不对称灵动感，避免死板竖直线）
      ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.46 * mirrorReveal);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      // 中央偏分轻盈微弯发束（发梢轻落在眉心下方）
      ctx.moveTo(cx - 10 * faceScale, cy - 156 * faceScale);
      ctx.quadraticCurveTo(cx - 22 * faceScale, cy - 92 * faceScale, cx - 4 * faceScale, cy - 22 * faceScale);
      ctx.quadraticCurveTo(cx + 6 * faceScale, cy - 82 * faceScale, cx + 6 * faceScale, cy - 156 * faceScale);
      // 左/右眉梢侧分柔弧发束
      ctx.moveTo(cx - 18 * faceScale, cy - 152 * faceScale);
      ctx.quadraticCurveTo(cx - 48 * faceScale, cy - 98 * faceScale, cx - 54 * faceScale, cy - 36 * faceScale);
      ctx.moveTo(cx + 16 * faceScale, cy - 152 * faceScale);
      ctx.quadraticCurveTo(cx + 46 * faceScale, cy - 100 * faceScale, cx + 56 * faceScale, cy - 34 * faceScale);
      // 太阳穴贴颊收束发丝
      ctx.moveTo(cx - 56 * faceScale, cy - 122 * faceScale);
      ctx.quadraticCurveTo(cx - 82 * faceScale, cy - 58 * faceScale, cx - 72 * faceScale, cy + 20 * faceScale);
      ctx.moveTo(cx + 56 * faceScale, cy - 122 * faceScale);
      ctx.quadraticCurveTo(cx + 82 * faceScale, cy - 58 * faceScale, cx + 72 * faceScale, cy + 20 * faceScale);
      ctx.stroke();

      // 极简日系小鼻尖微光点 + 柔粉腮红暖晕 + 精致 “ω” 猫嘴
      stampGlow(ctx, cx, cy + 40 * faceScale, 2.2 * faceScale, PALETTE.silverWhite, 0.32 * mirrorReveal, false);
      stampGlow(ctx, cx - 48 * faceScale, cy + 36 * faceScale, 18 * faceScale, PALETTE.eyeMagenta, 0.16 * mirrorReveal, true);
      stampGlow(ctx, cx + 48 * faceScale, cy + 36 * faceScale, 18 * faceScale, PALETTE.eyeMagenta, 0.16 * mirrorReveal, true);

      ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.68 * mirrorReveal);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx - 12 * faceScale, cy + 68 * faceScale);
      ctx.quadraticCurveTo(cx - 6 * faceScale, cy + 76 * faceScale, cx, cy + 69 * faceScale);
      ctx.quadraticCurveTo(cx + 6 * faceScale, cy + 76 * faceScale, cx + 12 * faceScale, cy + 68 * faceScale);
      ctx.stroke();

      // 双丸子头四角星徽发饰（精准居中对齐紧致双丸子头 ±128, -134）
      drawStarSpark(ctx, cx - 128 * faceScale, cy - 134 * faceScale, 20 + beat.pulse * 4.5, PALETTE.eyeGold, 0.94 * mirrorReveal, 0.12);
      drawStarSpark(ctx, cx + 128 * faceScale, cy - 134 * faceScale, 20 + beat.pulse * 4.5, PALETTE.phosphorCyan, 0.94 * mirrorReveal, -0.12);
    }
  }

  // 2E. 跨幕转场 II -> III（48.8s ~ 51.0s）：采样量化光珠 + 绕 Y 轴 75° 甩镜爆展 3D 星海
  if (quantizeP > 0.01) {
    const beadCount = 680;
    for (let i = 0; i < beadCount; i++) {
      const idx = Math.floor((i / beadCount) * N) % N;
      const base = pts[idx];
      // 甩镜后光珠带出 3D 体积星尘层次
      const spread = easeOutCubic(whipP) * 280;
      const sx = base.x + (hash1D(i, 919) - 0.5) * spread;
      const sy = base.y + (hash1D(i, 929) - 0.5) * spread * 0.72;
      const col = i % 11 === 0
        ? PALETTE.eyeMagenta
        : i % 13 === 0
          ? PALETTE.eyeGold
          : i % 2 === 0
            ? PALETTE.phosphorCyan
            : PALETTE.starBlue;
      stampGlow(ctx, sx, sy, (2.6 + hash1D(i, 937) * 2.8) * base.scale, col, (0.55 + 0.4 * quantizeP), false);
    }
  }

  ctx.restore();
}
