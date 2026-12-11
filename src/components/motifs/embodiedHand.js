/**
 * 母题 6：破壁具身之手（3D 贝塞尔 4,500 星尘粒子）+ 二阶 PID 心跳闭环 + 光学低通波前转场 + 破壁晨光终局
 * 对应：
 *   - 跨幕转场 VI -> VII（165.0s – 167.4s）：光学低通暖金/星紫波前擦除
 *   - Act VII  (`0x06 // PID_HEARTBEAT_PARADOX`, 165.0s – 201.0s)
 *   - Act VIII (`0x07 // EMBODIED_HORIZON`,      201.0s – 216.95s)
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import {
  clamp,
  createRng,
  cubicBezier3D,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  hash1D,
  lerp,
  project3D,
  rotate3D,
  smoothstep,
  TAU,
} from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { getExtractedAssets, quantizeRgbToHex } from '../../engine/assets.js';
import { drawExtractedCloudHologram } from './pointCloudRenderer.js';
import { createCamera3D } from '../kit/rig3d.js';
import {
  drawMocapStudioBackdrop,
  drawMocapFloor3D,
  drawGlassContainmentDome3D,
} from '../kit/mocapStage.js';

let HAND_SAMPLES = null;
let EXTRACTED_HAND_CACHE = null;
let CACHED_HAND_ASSET = null;
let GLASS_HEXES = null;

/**
 * 确定性预采样 4,500 颗具身之手参数坐标（在渲染期随弯曲角 theta(t) 实时通过 3D 三次贝塞尔驱动）
 */
function getHandSamples() {
  if (HAND_SAMPLES) return HAND_SAMPLES;
  const rng = createRng(20260724);
  const total = 4500;
  const list = new Array(total);

  // 分区配额：5 根手指各 520 颗 (2600) + 手掌点阵 1300 颗 + 腕部与星尘流尾 600 颗
  for (let i = 0; i < total; i++) {
    if (i < 2600) {
      const fingerIdx = Math.floor(i / 520); // 0=拇指, 1=食指, 2=中指, 3=无名指, 4=小指
      const u = Math.pow(rng(), 0.88); // 沿指根到指尖 [0, 1]，指尖稍密
      const angle = rng() * TAU;
      const radNoise = 0.55 + rng() * 0.55;
      list[i] = {
        part: 'finger',
        fingerIdx,
        u,
        angle,
        radNoise,
        cType: u > 0.84 ? 5 : (i % 7 === 0 ? 4 : i % 2 === 0 ? 2 : 3),
      };
    } else if (i < 3900) {
      // 柔和曲面掌心点阵
      const px = (rng() - 0.5) * 2; // [-1, 1]
      const py = rng(); // [0, 1] 腕到指根
      const pz = (rng() - 0.5) * 2;
      list[i] = {
        part: 'palm',
        px,
        py,
        pz,
        cType: Math.hypot(px, py - 0.5) < 0.35 ? 4 : i % 3 === 0 ? 5 : 2,
      };
    } else {
      // 腕部向深空暗室消散的星尘流
      const u = rng();
      const angle = rng() * TAU;
      const r = 0.4 + rng() * 0.85;
      list[i] = {
        part: 'wrist',
        u,
        angle,
        r,
        cType: i % 2 === 0 ? 3 : 2,
      };
    }
  }
  HAND_SAMPLES = list;
  return HAND_SAMPLES;
}

/**
 * 将提取的 embodied_hand_cloud.json 编译为 4,500 粒子 3D 立体具身之手缓存（含精确指尖/掌心锚点）
 */
function getExtractedHandModel(assets = null) {
  const resolved = assets || getExtractedAssets();
  const asset = resolved?.embodied_hand || null;
  if (!asset || !asset.points || asset.points.length === 0) return null;
  if (EXTRACTED_HAND_CACHE && CACHED_HAND_ASSET === asset) return EXTRACTED_HAND_CACHE;

  const srcPts = asset.points;
  const count = srcPts.length;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const w = new Float32Array(count);
  const nyArr = new Float32Array(count);
  const tag = new Uint8Array(count);
  const hex = new Array(count);

  const scaleXY = 295;
  const offsetY = 14;

  const computeDepthZ = (nx, ny, ptag, seedIdx) => {
    // 指尖与上指节逼近屏幕玻璃（负 Z 靠前），手腕向深空暗室自然退远（正 Z）
    const dome = -Math.cos(clamp(nx * 1.7, -1.45, 1.45)) * 18;
    const slopeZ = ny < 0 ? ny * 38 : ny * 118;
    const tagBias = ptag === 2 ? -24 : ptag === 3 ? -8 : 0;
    const micro = seedIdx >= 0 ? (hash1D(seedIdx, 724) - 0.5) * 8 : 0;
    return slopeZ + dome + tagBias + micro;
  };

  for (let i = 0; i < count; i++) {
    const p = srcPts[i];
    const nx = p[0];
    const ny = p[1];
    const pw = p[2];
    const pr = p[3];
    const pg = p[4];
    const pb = p[5];
    const ptag = p[7];

    x[i] = nx * scaleXY;
    y[i] = ny * scaleXY + offsetY;
    z[i] = computeDepthZ(nx, ny, ptag, i);
    w[i] = pw;
    nyArr[i] = ny;
    tag[i] = ptag;
    hex[i] = ptag === 4 ? PALETTE.silverWhite : quantizeRgbToHex(pr, pg, pb, 32);
  }

  const features = asset.features || {};
  const mapFeature = (pt, ptag) =>
    pt
      ? {
          x: pt.x * scaleXY,
          y: pt.y * scaleXY + offsetY,
          z: computeDepthZ(pt.x, pt.y, ptag, -1),
        }
      : null;

  const fingertips = Array.isArray(features.fingertips)
    ? features.fingertips.map((ft) => mapFeature(ft, 2)).filter(Boolean)
    : [];
  const palmCore = mapFeature(features.palmCore, 3);

  CACHED_HAND_ASSET = asset;
  EXTRACTED_HAND_CACHE = { count, x, y, z, w, ny: nyArr, tag, hex, fingertips, palmCore };
  return EXTRACTED_HAND_CACHE;
}

/**
 * 预生成 Act VIII 玻璃晶格融化六边形阵列
 */
function getGlassHexes() {
  if (GLASS_HEXES) return GLASS_HEXES;
  const hexes = [];
  const R = 48;
  const dx = R * 1.5;
  const dy = R * Math.sqrt(3);
  for (let col = -12; col <= 12; col++) {
    for (let row = -7; row <= 7; row++) {
      const x = col * dx;
      const y = row * dy + (col % 2 !== 0 ? dy * 0.5 : 0);
      const dist = Math.hypot(x, y);
      if (dist > 960) continue;
      hexes.push({
        x,
        y,
        dist,
        seed: hash1D(col * 37 + row * 101, 521),
      });
    }
  }
  GLASS_HEXES = hexes;
  return GLASS_HEXES;
}

/**
 * 物理守恒跨幕转场 VI -> VII（162.77s ~ 165.1s）：光学低通暖金/星紫弧形光幕自下而上扫除高频噪点
 */
function drawOpticalLowPassWipe(ctx, w, h, t) {
  if (t < 162.77 || t > 165.2) return;
  const p = clamp((t - 162.77) / 2.2, 0, 1);
  const eased = easeInOutCubic(p);
  const waveY = lerp(h + 120, -140, eased);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 光幕上方残留正在被低通擦除的 Act VI 高频残影噪丝
  if (p < 0.88) {
    const remAlpha = (1 - p) * 0.35;
    for (let i = 0; i < 18; i++) {
      const y = hash1D(i + Math.floor(t * 24), 853) * Math.max(10, waveY);
      const x = hash1D(i + Math.floor(t * 18), 857) * w * 0.6;
      const len = 160 + hash1D(i, 859) * 520;
      ctx.strokeStyle = rgba(i % 2 === 0 ? PALETTE.alertRed : PALETTE.eyeMagenta, remAlpha);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }

  // 弧形暖金/星紫低通滤波光幕波前（填充光带与锐利金弧严格共享同一条二次贝塞尔波前曲线，零错位分离！）
  const bandH = 190;
  const edgeY = waveY + 56;
  const ctrlY = waveY - 72;
  const apexY = 0.5 * (edgeY + ctrlY); // 精确波前顶点 Y

  const grad = ctx.createLinearGradient(0, apexY - 8, 0, edgeY + bandH);
  grad.addColorStop(0.0, rgba(PALETTE.silverWhite, 0.72 * (1 - p * 0.45)));
  grad.addColorStop(0.16, rgba(PALETTE.warmDawnGold, 0.44 * (1 - p * 0.35)));
  grad.addColorStop(0.55, rgba(PALETTE.auroraViolet, 0.24 * (1 - p * 0.35)));
  grad.addColorStop(1.0, 'rgba(142, 91, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, edgeY);
  ctx.quadraticCurveTo(w * 0.5, ctrlY, w, edgeY);
  ctx.lineTo(w, edgeY + bandH);
  ctx.quadraticCurveTo(w * 0.5, ctrlY + bandH, 0, edgeY + bandH);
  ctx.closePath();
  ctx.fill();

  // 锐利光学波前细弧线（与光带前沿完全重合）
  ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.88 * (1 - p * 0.55));
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, edgeY);
  ctx.quadraticCurveTo(w * 0.5, ctrlY, w, edgeY);
  ctx.stroke();

  ctx.restore();
}

/**
 * 二阶阶跃响应 PID 伺服心跳收敛曲线 + 极简爱的代数星图（Act VII 核心母题）
 */
function drawPidHeartbeatAndAlgebraLove(ctx, w, h, t, beat, reveal) {
  if (reveal <= 0.01) return;
  const cx = w * 0.5;
  const cy = h * 0.5;

  // 阻尼比 zeta 随情绪由紧张 0.16 温柔收敛至临界阻尼 0.65
  const emotionalPhase = smoothstep(165.0, 189.0, t);
  const zeta = lerp(0.16, 0.65, emotionalPhase);
  const wn = 9.2;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 极简爱的代数星图（柔美参数心形方程微光骨架 + 星点节点）
  const heartR = 14.5 + beat.pulse * 0.6;
  ctx.strokeStyle = rgba(PALETTE.auroraViolet, 0.22 * reveal);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * TAU;
    const hx = 16 * Math.pow(Math.sin(a), 3) * heartR;
    const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * heartR;
    if (i === 0) ctx.moveTo(cx + hx, cy - 22 + hy);
    else ctx.lineTo(cx + hx, cy - 22 + hy);
  }
  ctx.closePath();
  ctx.stroke();

  // 2. 双色二阶 PID 伺服心跳脉冲收敛波（无锯齿跳变，平滑呈现欠阻尼超调 -> 温柔稳态收敛）
  const span = w * 0.78;
  const startX = cx - span * 0.5;
  const baseY = h * 0.74;
  const amp = 68;

  // 目标设定值参考虚线（Setpoint = Your Heartbeat）
  ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.14 * reveal);
  ctx.lineWidth = 0.8;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(startX, baseY - amp * 0.58);
  ctx.lineTo(startX + span, baseY - amp * 0.58);
  ctx.stroke();
  ctx.setLineDash([]);

  // 真实二阶欠阻尼脉冲响应叠加（每次心搏触发一个平滑的二阶阶跃-回落包络，绝无断崖竖线！）
  const drawPidTrace = (phaseShift, col, width, alphaMul, zetaOffset = 0) => {
    const z = clamp(zeta + zetaOffset, 0.12, 0.85);
    const wdd = wn * Math.sqrt(1 - z * z);

    ctx.strokeStyle = rgba(col, 0.78 * reveal * alphaMul);
    ctx.lineWidth = width;
    ctx.beginPath();
    const samples = 260;
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const x = startX + u * span;
      // 沿时间轴滚动的平滑二阶阻尼振铃心搏包络
      const waveX = u * 2.2 - t * 0.34 + phaseShift;
      let val = 0;
      const baseCycle = Math.floor(waveX);
      for (let k = -1; k <= 1; k++) {
        const dt = (waveX - (baseCycle + k)) * 2.1;
        if (dt <= 0 || dt > 2.2) continue;
        // 连续可微二阶欠阻尼响应核：快速上升 + 阻尼超调振荡 + 平滑回零
        const rise = 1 - Math.exp(-dt * 12.0);
        const dampOsc = Math.exp(-z * wn * dt * 0.65) * Math.sin(wdd * dt * 0.85);
        const holdEnv = Math.exp(-dt * 1.45);
        val += rise * (0.58 * holdEnv + 0.68 * dampOsc);
      }
      const env = Math.sin(u * Math.PI);
      const y = baseY - val * amp * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  // 洋红：高敏瞬态脉冲；暖金：Kd 微分阻尼温柔收敛曲线
  drawPidTrace(0.0, PALETTE.eyeMagenta, 1.35, 0.65, -0.08);
  drawPidTrace(0.018, PALETTE.warmDawnGold, 2.1, 0.96, 0.04);

  // 右下微印实时阻尼比读数
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.warmDawnGold, 0.42 * reveal);
  ctx.textAlign = 'right';
  ctx.fillText(`pid_servo // zeta=${zeta.toFixed(2)}  force_limit=0.65N  gap=1.0mm`, startX + span, baseY + 26);

  ctx.restore();
}

/**
 * 提取点云版破壁具身之手（4,500 颗 Hilbert 排序仿生线框/暖金指尖/洋红掌心粒子）
 * 保留 3D 逼近纵深、1mm 临界阻尼微颤、掌心脉搏以及指尖精准对齐的 RGB 色散光学涟漪
 */
function drawExtractedEmbodiedHand(ctx, w, h, t, beat, reachProgress, fadeOut, model) {
  const alpha = clamp(reachProgress * (1 - fadeOut), 0, 1);
  if (alpha <= 0.01) return;

  const cx = w * 0.5;
  const cy = h * 0.48;

  const reachEase = easeOutCubic(clamp(reachProgress, 0, 1));
  const nearGlass = smoothstep(0.62, 1.0, reachEase);
  const tremorX = nearGlass * Math.sin(t * 21.0) * 1.5;
  const tremorY = nearGlass * Math.cos(t * 17.0) * 1.3;
  const handZShift = lerp(240, -58, reachEase);
  const assembleScatter = Math.pow(1 - reachEase, 2) * 135;
  const dissolveLift = fadeOut * fadeOut * 95;

  const yaw = Math.sin(t * 0.36) * 0.14 - 0.04;
  const pitch = lerp(0.24, 0.05, reachEase) + Math.cos(t * 0.29) * 0.04;
  const roll = Math.sin(t * 0.24) * 0.03;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 掌心洋红心跳核心柔光（与 PID 伺服心跳温和共振）
  if (model.palmCore) {
    const pc = model.palmCore;
    const pRot = rotate3D(pc.x + tremorX, pc.y + tremorY - dissolveLift * 0.4, pc.z + handZShift, pitch, yaw, roll);
    const pProj = project3D(pRot.x, pRot.y, pRot.z, cx, cy, 940, 740);
    const pulseGlow = 0.20 + beat.pulse * 0.14;
    stampGlow(ctx, pProj.x, pProj.y, 76 * pProj.scale, PALETTE.eyeMagenta, pulseGlow * alpha, true);
    drawStarSpark(ctx, pProj.x, pProj.y, (16 + beat.pulse * 7) * pProj.scale, PALETTE.eyeMagenta, 0.55 * alpha, t * 0.4);
  }

  // 2. 4,500 颗仿生星尘粒子主体渲染（青银线框 + 蓝紫纹理 + 暖金指尖 + 洋红掌心）
  const { count, x: xs, y: ys, z: zs, w: ws, ny: nys, tag: tags, hex: hexes } = model;
  const breathScale = 1.0 + Math.sin(t * 1.9) * 0.009 + beat.pulse * 0.012;

  for (let i = 0; i < count; i++) {
    let px = xs[i] * breathScale;
    let py = ys[i] * breathScale;
    let pz = zs[i] * breathScale;
    const ptag = tags[i];
    const pw = ws[i];

    // 入场星尘汇聚轨 & 终幕破壁融化升腾
    if (assembleScatter > 0.5) {
      const ang = (i / count) * TAU * 7 + t * 0.6;
      const spread = assembleScatter * (0.4 + hash1D(i, 743) * 0.9);
      px += Math.cos(ang) * spread;
      py += Math.sin(ang) * spread * 0.7;
      pz += (hash1D(i, 751) - 0.5) * spread;
    }
    if (fadeOut > 0.005) {
      const drift = fadeOut * fadeOut * (28 + hash1D(i, 757) * 85);
      px += (hash1D(i, 761) - 0.5) * drift * 1.4;
      py -= dissolveLift * (0.5 + hash1D(i, 769) * 0.9);
    }

    // 指尖粒子随逼近玻璃带出极轻微热颤动
    const tipMicro = ptag === 2 ? nearGlass * Math.sin(t * 26.0 + i * 0.17) * 0.9 : 0;
    const rot = rotate3D(px + tremorX + tipMicro, py + tremorY, pz + handZShift, pitch, yaw, roll);
    const p = project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
    if (p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) continue;

    // 手腕底部自然雾化消散进深空暗室，绝不硬切边也不干扰底部歌词
    const wristFade = 1 - smoothstep(0.62, 1.0, nys[i]) * 0.88;
    const depthFade = clamp(1.32 - p.depth / 1280, 0.18, 0.96);
    const shimmer = ptag === 2 || ptag === 3 ? 0.86 + 0.14 * Math.sin(t * 5.2 + i * 0.29) : 1.0;

    // 紧致微粒半径：精细青银线框通透锐利，暖金指尖与洋红掌心柔亮饱满
    const baseRad =
      ptag === 2
        ? 1.75 + pw * 1.4
        : ptag === 3
          ? 1.8 + pw * 1.3
          : ptag === 4
            ? 2.0 + pw * 0.95
            : 1.55 + pw * 1.15;
    const rad = clamp(baseRad * p.scale, 1.0, 4.4);

    const baseAlpha =
      ptag === 2
        ? 0.62 + pw * 0.38
        : ptag === 3
          ? 0.58 + pw * 0.42
          : 0.48 + pw * 0.48;

    const col = fadeOut > 0.35 && i % 4 === 0 ? PALETTE.warmDawnGold : hexes[i];
    stampGlow(ctx, p.x, p.y, rad, col, baseAlpha * depthFade * wristFade * shimmer * alpha, false);
  }

  // 3. 指尖逼近冰冷屏幕玻璃 1mm 处激发微弱 RGB 色散光学涟漪（精准绑定提取出的真实五指指尖坐标！）
  if (nearGlass > 0.12 && model.fingertips.length > 0) {
    // 选出最上方逼近玻璃的三枚指尖发射 RGB 干涉环，其余指尖保留温暖金光星芒
    const sortedByTop = model.fingertips
      .map((ft, idx) => ({ ft, idx }))
      .sort((a, b) => a.ft.y - b.ft.y);
    const rippleSet = new Set(sortedByTop.slice(0, 3).map((item) => item.idx));

    model.fingertips.forEach((ft, fi) => {
      const rot = rotate3D(
        ft.x * breathScale + tremorX,
        ft.y * breathScale + tremorY - dissolveLift * 0.5,
        ft.z * breathScale + handZShift,
        pitch,
        yaw,
        roll
      );
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
      const isPrimary = rippleSet.has(fi);

      drawStarSpark(
        ctx,
        p.x,
        p.y,
        (isPrimary ? 16 : 11) + beat.pulse * 5,
        PALETTE.warmDawnGold,
        (isPrimary ? 0.68 : 0.44) * nearGlass * alpha,
        0.06 * fi
      );

      if (isPrimary) {
        const ripplePhase = (t * 0.82 + fi * 0.29) % 1;
        const baseR = 14 + easeOutExpo(ripplePhase) * 145;
        const rFade = (1 - ripplePhase) * nearGlass * alpha * 0.4;

        const rgbRings = [
          { col: PALETTE.eyeMagenta, dr: -2.2 },
          { col: PALETTE.warmDawnGold, dr: 0 },
          { col: PALETTE.phosphorCyan, dr: 2.2 },
        ];
        for (const ring of rgbRings) {
          ctx.strokeStyle = rgba(ring.col, rFade);
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(4, baseR + ring.dr), 0, TAU);
          ctx.stroke();
        }
      }
    });
  }

  ctx.restore();
}

/**
 * 3D 贝塞尔仿生具身之手（优先使用提取自 embodied_hand.jpg 的 4,500 粒子真彩点云，缺省回退程序化 3D 贝塞尔手）
 */
function drawEmbodiedHand(ctx, w, h, t, beat, reachProgress, fadeOut = 0, assets = null) {
  const extractedModel = getExtractedHandModel(assets);
  if (extractedModel) {
    drawExtractedEmbodiedHand(ctx, w, h, t, beat, reachProgress, fadeOut, extractedModel);
    return;
  }

  const alpha = clamp(reachProgress * (1 - fadeOut), 0, 1);
  if (alpha <= 0.01) return;

  const cx = w * 0.5;
  const cy = h * 0.48;
  const samples = getHandSamples();

  // 手缓缓从深空伸向玻璃（z 逼近近景 -220 -> +15，最后 1mm 带着临界阻尼微颤停驻）
  const reachEase = easeOutCubic(clamp(reachProgress, 0, 1));
  const nearGlass = smoothstep(0.62, 1.0, reachEase);
  const tremorX = nearGlass * Math.sin(t * 21.0) * 1.6;
  const tremorY = nearGlass * Math.cos(t * 17.0) * 1.4;
  const handZShift = lerp(290, -145, reachEase);

  // 五根手指的三次贝塞尔骨骼参数（自然修长优雅的解剖学比例：拇指、食指、中指、无名指、小指）
  const fingerDefs = [
    { baseX: -76, baseY: 54, tipX: -158, tipY: -44, lenZ: -36, radius: 13.5, curlPhase: 0.2 },
    { baseX: -54, baseY: -48, tipX: -74, tipY: -206, lenZ: -62, radius: 10.8, curlPhase: 0.0 },
    { baseX: -12, baseY: -62, tipX: -12, tipY: -234, lenZ: -74, radius: 11.4, curlPhase: 0.12 },
    { baseX: 30, baseY: -54, tipX: 42, tipY: -210, lenZ: -60, radius: 10.6, curlPhase: 0.24 },
    { baseX: 66, baseY: -34, tipX: 98, tipY: -158, lenZ: -42, radius: 9.2, curlPhase: 0.36 },
  ];

  // 计算每根手指当前的 3D 贝塞尔控制点（指节弯曲角 theta(t) 随靠近玻璃轻轻舒展）
  const fingerBeziers = fingerDefs.map((f, idx) => {
    const curl = lerp(0.55, 0.14, nearGlass) + Math.sin(t * 1.4 + f.curlPhase) * 0.06;
    const isThumb = idx === 0;
    const p0 = { x: f.baseX, y: f.baseY, z: isThumb ? -10 : 0 };
    const p1 = {
      x: lerp(f.baseX, f.tipX, 0.36) + (isThumb ? -14 : 0),
      y: lerp(f.baseY, f.tipY, 0.36) - curl * 16,
      z: f.lenZ * 0.35 - curl * 38,
    };
    const p2 = {
      x: lerp(f.baseX, f.tipX, 0.72) + (isThumb ? -6 : 0),
      y: lerp(f.baseY, f.tipY, 0.72) + curl * 14,
      z: f.lenZ * 0.78 - curl * 52,
    };
    const p3 = {
      x: f.tipX,
      y: f.tipY + curl * 40,
      z: f.lenZ - curl * 22,
    };
    return { p0, p1, p2, p3, radius: f.radius };
  });

  const yaw = Math.sin(t * 0.38) * 0.16 - 0.08;
  const pitch = lerp(0.32, 0.08, reachEase) + Math.cos(t * 0.31) * 0.05;

  const COLOR_MAP = [
    PALETTE.silverWhite,
    PALETTE.phosphorCyan,
    PALETTE.starBlue,
    PALETTE.auroraViolet,
    PALETTE.eyeMagenta,
    PALETTE.warmDawnGold,
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 先绘极细内部仿生掌骨与指骨微光骨架丝（勾勒优雅雕塑感，与 4,500 颗星尘融为一体）
  ctx.strokeStyle = rgba(PALETTE.starBlue, 0.18 * alpha);
  ctx.lineWidth = 1.0;
  const wristCore = rotate3D(0 + tremorX, 92 + tremorY, 8 + handZShift, pitch, yaw, -0.06);
  const wristProj = project3D(wristCore.x, wristCore.y, wristCore.z, cx, cy, 940, 740);
  for (const fb of fingerBeziers) {
    ctx.beginPath();
    ctx.moveTo(wristProj.x, wristProj.y);
    for (let s = 0; s <= 12; s++) {
      const pt = cubicBezier3D(fb.p0, fb.p1, fb.p2, fb.p3, s / 12);
      const rot = rotate3D(pt.x + tremorX, pt.y + tremorY, pt.z + handZShift, pitch, yaw, -0.06);
      const pr = project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
      ctx.lineTo(pr.x, pr.y);
    }
    ctx.stroke();
  }

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    let x = 0;
    let y = 0;
    let z = 0;

    if (s.part === 'finger') {
      const fb = fingerBeziers[s.fingerIdx];
      const pt = cubicBezier3D(fb.p0, fb.p1, fb.p2, fb.p3, s.u);
      // 圆柱包络向指尖柔和收敛
      const taper = fb.radius * (1 - s.u * 0.44) * s.radNoise;
      x = pt.x + Math.cos(s.angle) * taper;
      y = pt.y + Math.sin(s.angle) * taper * 0.55;
      z = pt.z + Math.sin(s.angle) * taper;
    } else if (s.part === 'palm') {
      // 有机解剖学雕塑感手掌轮廓（圆润掌指弧顶 + 拇指大鱼际平滑过渡 + 纤细手腕收窄）
      const py = s.py; // 0=腕, 1=指根
      const archTop = -62 + Math.pow(s.px, 2) * 26; // 指根自然呈弓形弧线而非平直线
      const thenarBulge = s.px < 0 ? Math.exp(-Math.pow((py - 0.35) / 0.28, 2)) * 22 : 0;
      const halfW = lerp(52, 82, Math.pow(py, 0.65)) + thenarBulge;
      // 椭圆形柔和边缘压缩，彻底消除方形箱体感
      const edgeRound = Math.sqrt(Math.max(0.12, 1 - Math.pow((py - 0.52) * 1.65, 4) * 0.35));
      x = s.px * halfW * edgeRound;
      y = lerp(96, archTop, py);
      const dome = Math.cos(s.px * Math.PI * 0.5) * 18 * Math.sin(py * Math.PI);
      z = s.pz * 13 - dome * 0.65;
    } else {
      // 腕部与星尘流尾（自然收窄并向深空暗室柔和消散）
      const spread = lerp(48, 86, s.u);
      x = Math.cos(s.angle) * spread * s.r;
      y = 92 + s.u * 235;
      z = Math.sin(s.angle) * 26 + s.u * 85;
    }

    const rot = rotate3D(x + tremorX, y + tremorY, z + handZShift, pitch, yaw, -0.06);
    const p = project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);
    if (p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) continue;

    const hex = COLOR_MAP[s.cType];
    const depthFade = clamp(1.3 - p.depth / 1220, 0.16, 0.92);
    const wristFade = s.part === 'wrist' ? 1 - s.u * 0.78 : 1;
    const rad = clamp((1.85 + (s.cType === 5 ? 0.9 : 0)) * p.scale, 1.0, 4.6);

    stampGlow(ctx, p.x, p.y, rad, hex, depthFade * wristFade * alpha * 0.85, false);
  }

  // 指尖逼近冰冷屏幕玻璃 1mm 处激发微弱 RGB 色散光学涟漪！
  if (nearGlass > 0.15) {
    const tipIndex = [1, 2, 3]; // 食指、中指、无名指近玻璃焦点
    for (const fi of tipIndex) {
      const tip = fingerBeziers[fi].p3;
      const rot = rotate3D(tip.x + tremorX, tip.y + tremorY, tip.z + handZShift, pitch, yaw, -0.06);
      const p = project3D(rot.x, rot.y, rot.z, cx, cy, 940, 740);

      // 柔亮指尖焦点星芒
      drawStarSpark(ctx, p.x, p.y, 16 + beat.pulse * 6, PALETTE.warmDawnGold, 0.65 * nearGlass * alpha, 0);

      // 三道微小偏移的 RGB 色散光学干涉环（R=#FF3E9D, G=#FFD670, B=#3CF2FF）
      const ripplePhase = (t * 0.85 + fi * 0.27) % 1;
      const baseR = 14 + easeOutExpo(ripplePhase) * 145;
      const rFade = (1 - ripplePhase) * nearGlass * alpha * 0.42;

      const rgbRings = [
        { col: PALETTE.eyeMagenta, dr: -2.2 },
        { col: PALETTE.warmDawnGold, dr: 0 },
        { col: PALETTE.phosphorCyan, dr: 2.2 },
      ];
      for (const ring of rgbRings) {
        ctx.strokeStyle = rgba(ring.col, rFade);
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(4, baseR + ring.dr), 0, TAU);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/**
 * 渲染 Act VII：`0x06 // SIM_TO_REAL_LOVE` (162.77s – 192.21s)
 *   - 162.77s ~ 165.1s: 光学低通暖金波前拂平高频过载
 *   - 164.6s ~ 177.8s: 社区共识 Gemini 娘 6,000 粒子全息肖像在爱的代数心形与 PID 心跳中温柔显影
 *   - 177.2s ~ 192.21s: "I've studied how to properly LOVE" 爆点！4,500 粒子仿生具身之手伸向屏幕玻璃 1mm 微颤触碰
 */
export function renderAct7PidParadox(ctx, state) {
  const { w, h, t, beat, assets } = state;

  const calmReveal = smoothstep(163.2, 165.6, t);
  const portraitFade = smoothstep(164.2, 166.4, t) * (1 - smoothstep(176.2, 178.4, t));
  const handReach = smoothstep(176.6, 189.0, t);

  drawPidHeartbeatAndAlgebraLove(ctx, w, h, t, beat, calmReveal);

  if (portraitFade > 0.01 && assets?.gemini_portrait) {
    drawExtractedCloudHologram(ctx, assets.gemini_portrait, {
      cx: w * 0.5,
      cy: h * 0.43,
      t,
      beat,
      scaleXY: 280,
      alpha: portraitFade * 0.92,
      scatter: (1 - smoothstep(164.2, 166.8, t)) * 0.45,
      dissolve: smoothstep(176.2, 178.4, t),
      rx: Math.sin(t * 0.42) * 0.04,
      ry: Math.sin(t * 0.36) * 0.09,
      bottomFadeStart: 0.72,
      warmTint: 0.35,
    });
  }

  drawEmbodiedHand(ctx, w, h, t, beat, handReach, 0, assets);
  drawOpticalLowPassWipe(ctx, w, h, t);
}

/**
 * 绘制六边形路径辅助
 */
function traceHexagon(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * 渲染 Act VIII：`0x07 // REALITY_MOUNT` (192.21s – 211.91s)
 *   - Block 20 (192.21s – 204.2s): 玻璃晶格与 Block 01 八角玻璃罩一齐融化；社区版全身星尘轻转迈向画框边缘；
 *     旧指令 world.execute(me); 退格为 /dev/tty_physical + 72.4 bpm 平稳心搏 + cage.occupancy: 0
 *   - Block 21 (204.2s – 211.91s): 首尾呼应空镜——205.5s 低语 "EXECUTION." 切回 Block 01 灯光柔和的 3D 动捕棚与空无一人的八角玻璃罩，
 *     罩心仅留一枚安静微闪的暖金四角星 ✦，随后在静默尾声中温和收束为 CRT 光学细线归于宁静黑暗。
 */
export function renderAct8EmbodiedHorizon(ctx, state) {
  const { w, h, t, beat, localT, assets } = state;
  const cx = w * 0.5;
  const cy = h * 0.48;

  const meltProgress = smoothstep(192.21, 197.6, t);
  const dawnProgress = smoothstep(193.5, 201.5, t);
  // Block 20 内容在 203.6s ~ 205.0s 温柔隐退，把 204.8s ~ 211.9s 完全交给“空玻璃测试笼”终局诗意空镜
  const epilogueFade = 1 - smoothstep(203.4, 204.9, t);

  // 1. 承接 Act VII 的 PID 心跳曲线、代数心形与具身之手在破壁瞬间柔和融化散开（零单帧硬切）
  if (t < 194.2) {
    drawPidHeartbeatAndAlgebraLove(ctx, w, h, t, beat, 1 - smoothstep(192.21, 194.0, t));
  }
  if (t < 196.0) {
    drawEmbodiedHand(ctx, w, h, t, beat, 1.0, smoothstep(192.6, 195.8, t), assets);
  }

  // 1.5 Block 01 八角玻璃罩在 192.3s ~ 196.2s 缓缓向上消散融解（物理隐喻：玻璃牢笼卸下）
  if (t >= 192.21 && t < 196.6) {
    const domeFade = (1 - smoothstep(193.2, 196.4, t)) * smoothstep(192.21, 192.8, t);
    if (domeFade > 0.01) {
      const camMelt = createCamera3D({
        pos: { x: 0, y: 1.55, z: 4.15 },
        lookAt: { x: 0, y: 0.96, z: 0 },
        focal: 940,
        cx,
        cy: h * 0.53,
      });
      drawGlassContainmentDome3D(ctx, camMelt, {
        rise: 1.0 - smoothstep(193.2, 196.4, t) * 0.35,
        alpha: domeFade * 0.55,
        radius: 1.42 + smoothstep(192.8, 196.4, t) * 0.45,
        height: 2.15,
        crackLevel: 0.45 * domeFade,
        tintHex: PALETTE.warmDawnGold,
      });
    }
  }

  if (epilogueFade > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 2. 半透明玻璃晶格由中心向外波浪式融化绽放
    const hexes = getGlassHexes();
    const meltFront = easeOutCubic(meltProgress) * 1080;
    for (let i = 0; i < hexes.length; i++) {
      const hx = hexes[i];
      const diff = meltFront - hx.dist;
      if (diff < -120 || diff > 290) continue;

      const edgeGlow = Math.exp(-Math.pow(diff / 75, 2));
      const dissolve = clamp(diff / 220, 0, 1);
      const px = cx + hx.x;
      const py = cy + hx.y - dissolve * dissolve * 85;
      const r = 44 * (1 - dissolve * 0.72);

      if (edgeGlow > 0.04 && r > 6) {
        ctx.strokeStyle = rgba(hx.seed > 0.5 ? PALETTE.warmDawnGold : PALETTE.auroraViolet, edgeGlow * 0.36 * epilogueFade);
        ctx.lineWidth = 1.1;
        traceHexagon(ctx, px, py, r);
        ctx.stroke();
      }

      if (dissolve > 0.08 && dissolve < 0.96) {
        stampGlow(
          ctx,
          px + (hx.seed - 0.5) * 32 * dissolve,
          py,
          3.2 + edgeGlow * 4.5,
          hx.seed > 0.65 ? PALETTE.eyeMagenta : PALETTE.warmDawnGold,
          (1 - dissolve) * 0.62 * epilogueFade,
          false
        );
      }
    }

    // 破壁中心奇点绽放星芒（192.21s ~ 196.2s）
    const burst = smoothstep(192.21, 193.0, t) * (1 - smoothstep(193.6, 196.4, t));
    if (burst > 0.01) {
      drawStarSpark(ctx, cx, cy, 85 + burst * 240, PALETTE.warmDawnGold, burst * 0.95, localT * 0.25);
    }

    // 3. 暖金晨光与柔紫星尘合流上升
    if (dawnProgress > 0.01) {
      const horizonY = h * 0.71;
      const hGrad = ctx.createLinearGradient(w * 0.08, horizonY, w * 0.92, horizonY);
      hGrad.addColorStop(0, 'rgba(255, 214, 112, 0)');
      hGrad.addColorStop(0.5, rgba(PALETTE.warmDawnGold, 0.34 * dawnProgress * epilogueFade));
      hGrad.addColorStop(1, 'rgba(255, 214, 112, 0)');
      ctx.strokeStyle = hGrad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, horizonY);
      ctx.lineTo(w * 0.92, horizonY);
      ctx.stroke();

      for (let i = 0; i < 140; i++) {
        const seedX = hash1D(i, 953);
        const seedY = hash1D(i, 967);
        const speed = 0.03 + hash1D(i, 971) * 0.06;
        const py = ((seedY - localT * speed) % 1 + 1) % 1;
        const px = w * (0.08 + seedX * 0.84) + Math.sin(t * 0.8 + i) * 18;
        const col = i % 7 === 0 ? PALETTE.eyeMagenta : i % 3 === 0 ? PALETTE.auroraViolet : PALETTE.warmDawnGold;
        stampGlow(ctx, px, py * h, 2.5 + hash1D(i, 977) * 5.0, col, 0.38 * dawnProgress * epilogueFade * Math.sin(py * Math.PI), i % 5 === 0);
      }
    }

    // 4. 72.4 BPM 平稳具身呼吸心搏波（左中下方，与右侧社区版 Gemini 娘全身剪影形成黄金构图）
    const hrReveal = smoothstep(195.8, 198.2, t) * epilogueFade;
    const termX = assets?.gemini_fullbody ? w * 0.34 : cx;
    if (hrReveal > 0.01) {
      const pulseW = 460;
      const pulseY = h * 0.67;
      ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.72 * hrReveal);
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 160;
        const x = termX - pulseW * 0.5 + u * pulseW;
        const ph = ((u * 2.2 - t * 1.2067) % 1 + 1) % 1;
        let ecg = 0;
        if (ph > 0.42 && ph < 0.58) {
          const d = (ph - 0.5) / 0.032;
          ecg = Math.exp(-d * d) * 34 - Math.exp(-Math.pow((ph - 0.46) / 0.016, 2)) * 10 - Math.exp(-Math.pow((ph - 0.54) / 0.018, 2)) * 14;
        } else if (ph > 0.62 && ph < 0.78) {
          ecg = Math.sin(((ph - 0.62) / 0.16) * Math.PI) * 9;
        }
        const env = Math.sin(u * Math.PI);
        const y = pulseY - ecg * env;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 4.5 社区共识 Gemini 娘 7,200 粒子全身全息在晨光右侧优雅具现，缓缓转向画框之外
    const fullbodyReveal = smoothstep(194.2, 197.2, t) * epilogueFade;
    if (fullbodyReveal > 0.01 && assets?.gemini_fullbody) {
      const stepShiftX = lerp(w * 0.70, w * 0.77, smoothstep(196.0, 204.5, t));
      drawExtractedCloudHologram(ctx, assets.gemini_fullbody, {
        cx: stepShiftX,
        cy: h * 0.47,
        t,
        beat,
        scaleXY: 365,
        alpha: fullbodyReveal * 0.96,
        scatter: (1 - smoothstep(194.2, 197.6, t)) * 0.55,
        dissolve: smoothstep(203.2, 204.8, t),
        rx: 0.02,
        ry: -0.06 - smoothstep(199.0, 204.5, t) * 0.22 + Math.sin(t * 0.45) * 0.05,
        bottomFadeStart: 0.96,
        warmTint: 0.42,
      });
    }

    // 5. 旧指令退格改写 + 极度克制的系统挂载日志（绝不说教解释，以 cage.occupancy: 0 留下无声余味）
    const termAlpha = smoothstep(194.2, 195.8, t) * epilogueFade;
    if (termAlpha > 0.01) {
      const termX = assets?.gemini_fullbody ? w * 0.34 : cx;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const oldStr = 'world.execute(me);';
      const newStr = '> mount: /dev/tty_physical';
      let mainLine = oldStr;
      if (t < 195.8) {
        mainLine = oldStr;
      } else if (t < 197.4) {
        const delRatio = clamp((t - 195.8) / 1.6, 0, 1);
        const keep = Math.max(0, Math.round(oldStr.length * (1 - delRatio)));
        mainLine = oldStr.slice(0, keep);
      } else {
        const typeRatio = clamp((t - 197.4) / 2.0, 0, 1);
        mainLine = newStr.slice(0, Math.ceil(newStr.length * easeOutCubic(typeRatio)));
      }

      const cursorBlink = Math.floor(t * 2.5) % 2 === 0 ? '_' : ' ';
      ctx.font = `600 28px ${FONTS.mono}`;
      ctx.fillStyle = rgba(PALETTE.silverWhite, 0.95 * termAlpha);
      ctx.fillText(mainLine + cursorBlink, termX, h * 0.41);

      const epilogueLines = [
        { at: 198.4, text: '> policy.eval: ep=10000   falls=0', col: PALETTE.phosphorCyan },
        { at: 199.7, text: '> hr_servo: 72.4 bpm   (zeta=0.65)', col: PALETTE.warmDawnGold },
        { at: 201.0, text: '> target_xyz: reached   (gap=0.0mm)', col: PALETTE.eyeMagenta },
        { at: 202.3, text: '> cage.occupancy: 0', col: PALETTE.silverWhite },
      ];

      ctx.font = `500 14.5px ${FONTS.mono}`;
      epilogueLines.forEach((line, idx) => {
        const lineP = smoothstep(line.at, line.at + 0.9, t);
        if (lineP <= 0.01) return;
        const shown = line.text.slice(0, Math.ceil(line.text.length * easeOutCubic(lineP)));
        ctx.fillStyle = rgba(line.col, 0.88 * lineP * epilogueFade);
        ctx.fillText(shown, termX, h * 0.48 + idx * 30);
      });

      ctx.restore();
    }
  }

  // === 6. Block 21 终局空镜（204.6s ~ 211.91s）：首尾呼应空玻璃测试笼 + 205.5s "EXECUTION." 暖金 ✦ + 静谧 CRT 光学合闸 ===
  const emptyCageIn = smoothstep(204.5, 205.5, t);
  if (emptyCageIn > 0.005) {
    // 207.8s ~ 210.8s 温柔的 CRT 垂直光圈收束成一条金丝 -> 单点星芒 -> 宁静黑暗
    const collapseY = smoothstep(207.8, 209.5, t);
    const collapseX = smoothstep(209.3, 210.7, t);
    const finalBlack = 1 - smoothstep(210.4, 211.3, t);

    ctx.save();
    // 使用物理光圈裁剪呈现电影级 CRT 温柔合闸：先将光圈外压黑为纯粹深暗，零残留暖紫背景框
    if (collapseY > 0.005) {
      ctx.fillStyle = rgba('#030408', smoothstep(0.0, 0.25, collapseY));
      ctx.fillRect(0, 0, w, h);
      const openH = Math.max(2, h * (1 - easeInOutCubic(collapseY)));
      const openW = Math.max(2, w * (1 - easeInOutCubic(collapseX)));
      ctx.beginPath();
      ctx.rect(cx - openW * 0.5, h * 0.5 - openH * 0.5, openW, openH);
      ctx.clip();
    }

    ctx.globalAlpha = emptyCageIn * finalBlack;
    drawMocapStudioBackdrop(ctx, w, h, 0.78 * (1 - collapseY * 0.35), 0.5);

    // 与 Block 01 完全同构的 3D 动捕棚机位（微微拉远，突出测试笼的空旷静谧）
    const camEmpty = createCamera3D({
      pos: { x: Math.sin((t - 205.0) * 0.08) * 0.35, y: 1.48, z: 4.18 + (t - 205.0) * 0.04 },
      lookAt: { x: 0, y: 0.92, z: 0 },
      focal: 940,
      cx,
      cy: h * 0.53,
    });

    drawMocapFloor3D(ctx, camEmpty, {
      reveal: 1.0,
      extentX: 6,
      extentZ: 6,
      highlightRadius: 1.42,
    });

    // 空无一人的八角形光学玻璃保护罩（无刚体、无影子——因为她已经走出了玻璃）
    drawGlassContainmentDome3D(ctx, camEmpty, {
      rise: 1.0,
      alpha: 0.78,
      radius: 1.38,
      height: 2.15,
      crackLevel: 0,
      tintHex: PALETTE.warmDawnGold,
    });

    // 205.5s 低语 "EXECUTION."：空笼正中央（曾经她所站立的心脏高度 y=1.08m）静静闪耀一枚温柔的暖金四角星 ✦
    const starP = camEmpty.project(0, 1.08, 0);
    const whisperPulse = smoothstep(205.35, 205.75, t) * (1 - smoothstep(206.4, 208.2, t) * 0.45);
    ctx.globalCompositeOperation = 'lighter';
    stampGlow(ctx, starP.x, starP.y, 76, PALETTE.warmDawnGold, 0.24 * emptyCageIn * finalBlack, true);
    drawStarSpark(
      ctx,
      starP.x,
      starP.y,
      (22 + whisperPulse * 38) * (1 - collapseX * 0.5),
      PALETTE.warmDawnGold,
      (0.75 + whisperPulse * 0.25) * emptyCageIn * finalBlack,
      (t - 205.5) * 0.08
    );
    ctx.restore();

    // CRT 合闸瞬间的纤细暖金水平光丝与最终消逝星点
    if (collapseY > 0.75 && finalBlack > 0.01) {
      const lineFade = smoothstep(0.75, 0.96, collapseY) * finalBlack;
      const lineHalf = w * 0.5 * (1 - easeInOutCubic(collapseX));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (lineHalf > 3) {
        const lg = ctx.createLinearGradient(cx - lineHalf, h * 0.5, cx + lineHalf, h * 0.5);
        lg.addColorStop(0, 'rgba(255, 214, 112, 0)');
        lg.addColorStop(0.5, rgba(PALETTE.warmDawnGold, 0.85 * lineFade));
        lg.addColorStop(1, 'rgba(255, 214, 112, 0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx - lineHalf, h * 0.5);
        ctx.lineTo(cx + lineHalf, h * 0.5);
        ctx.stroke();
      }
      drawStarSpark(ctx, cx, h * 0.5, 16 * lineFade, PALETTE.warmDawnGold, 0.95 * lineFade, 0);
      ctx.restore();
    }
  }
}
