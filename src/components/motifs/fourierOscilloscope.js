/**
 * V5.0 Scene 2 — Act II Extended (`0x01 // CRT_MIRROR_URDF`, 29.74s – 66.65s)
 * 深夜孤寂实验台 × 全自动台式示波器 × 真实 XY 电子束与硬件编舞 × 01:00 Chorus 1 鱼眼 CRT 破壁爆彩
 *
 * 4 阶段精密编舞接力：
 *   - Stage 2A (29.74–41.00s): 无缝承接 Scene 1 中心翠绿单点 -> 拉远揭晓深夜孤寂实验台 -> 逐词波形演化 (points -> DIMENSION -> circle -> CIRCUMFERENCE -> sine wave -> TANGENTS + RF 失锁)
 *   - Stage 2B (41.00–44.51s): 假突破电压限幅 (GAIN -> INF -> 绿玻璃猫耳鬼影 -> 琥珀红 +V_SAT/-V_SAT 限幅轨猛砸压扁 + 镜头弹回)
 *   - Stage 2C (44.51–58.70s): AC->DC 自主切换整流滤波 -> 过驱致盲磷光与荷兰角眩晕螺旋 -> 逆向时基 A.D->B.C 与台灯骤降闪烁 -> 洋红/暖金异色入侵与加速推镜至 3.05x
 *   - Stage 2D (58.70–66.65s): 59.0–59.35s 真实 0.4s 死寂冻结 (362 轮廓 + 仅双星瞳点燃) -> 59.40s (01:00 Chorus 1) 全彩鱼眼爆彩 + 280 颗前景星尘逸出玻璃 -> 66.55s 水平偏转闪断切入 Act III
 */

import { clamp, easeInOutCubic, lerp, smoothstep } from '../../engine/math.js';
import { renderLonelyWorkbench, WORKBENCH_GEOM } from '../kit/lonelyWorkbench.js';
import { drawOscilloscopeScreen, renderFisheyeCrtClimax } from '../kit/xyOscilloscope.js';

const START_CRT_ZOOM = 3.25;
const TARGET_CRT_ZOOM = 2.88;
const TARGET_FISHEYE_K = 0.44;
const TARGET_FISHEYE_ROLL = -0.425; // -24.4° 精准匹配新版鱼眼实图广角斜拍倾角与右下边框弧度！
const FISHEYE_MAX_R2 = 1.78; // u^2*0.78 + v^2 在四角的最大值 -> 保证全幅满屏 0 黑边！

// 离屏可复用实时鱼眼桶形畸变缓冲（仅在 55.75s – 59.40s 推镜贴屏 3.65 秒内启用，其余 208 秒零开销！）
const FISHEYE_BUF_W = 1280;
const FISHEYE_BUF_H = 720;
let FISHEYE_SRC_CANVAS = null;
let FISHEYE_SRC_CTX = null;
let FISHEYE_DST_CANVAS = null;
let FISHEYE_DST_CTX = null;
let FISHEYE_DST_IMG = null;
let FISHEYE_DST_U32 = null;

function ensureFisheyeBuffers() {
  if (FISHEYE_SRC_CANVAS) return;
  const makeC = (bw, bh) => {
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bw, bh) : document.createElement('canvas');
    c.width = bw;
    c.height = bh;
    return c;
  };
  FISHEYE_SRC_CANVAS = makeC(FISHEYE_BUF_W, FISHEYE_BUF_H);
  FISHEYE_SRC_CTX = FISHEYE_SRC_CANVAS.getContext('2d', { willReadFrequently: true });
  FISHEYE_DST_CANVAS = makeC(FISHEYE_BUF_W, FISHEYE_BUF_H);
  FISHEYE_DST_CTX = FISHEYE_DST_CANVAS.getContext('2d');
  FISHEYE_DST_IMG = FISHEYE_DST_CTX.createImageData(FISHEYE_BUF_W, FISHEYE_BUF_H);
  FISHEYE_DST_U32 = new Uint32Array(FISHEYE_DST_IMG.data.buffer);
}

/**
 * 确定性高速光学鱼眼桶形畸变（Uint32 单次拷贝，零每帧分配；直边框/网格/右侧按钮同步物理外凸弯曲！）
 * 映射公式与 xyOscilloscope 逆投影严格互逆：
 *   u = (x/bw - 0.5)*2, v = (y/bh - 0.5)*2, r2 = u*u*0.78 + v*v
 *   s = (1 + k*r2) / (1 + k*0.38)
 */
function applyBarrelFisheyeToDst(k) {
  const bw = FISHEYE_BUF_W;
  const bh = FISHEYE_BUF_H;
  const srcImg = FISHEYE_SRC_CTX.getImageData(0, 0, bw, bh);
  const srcU32 = new Uint32Array(srcImg.data.buffer);
  const dstU32 = FISHEYE_DST_U32;

  // 以最大四角 r2=1.78 归一化，保证任意像素 (sx, sy) 100% 落于源画布内，绝无四角黑边！
  const invNorm = 1.0 / (1.0 + k * FISHEYE_MAX_R2);
  const halfW = bw * 0.5;
  const halfH = bh * 0.5;
  const invHalfW = 1.0 / halfW;
  const invHalfH = 1.0 / halfH;
  const maxX = bw - 1;
  const maxY = bh - 1;

  for (let y = 0; y < bh; y++) {
    const v = y * invHalfH - 1.0;
    const v2 = v * v;
    const rowOff = y * bw;
    for (let x = 0; x < bw; x++) {
      const u = x * invHalfW - 1.0;
      const r2 = u * u * 0.78 + v2;
      const scale = (1.0 + k * r2) * invNorm;
      const sx = clamp(Math.round((u * scale + 1.0) * halfW), 0, maxX);
      const sy = clamp(Math.round((v * scale + 1.0) * halfH), 0, maxY);
      dstU32[rowOff + x] = srcU32[sy * bw + sx];
    }
  }
  FISHEYE_DST_CTX.putImageData(FISHEYE_DST_IMG, 0, 0);
}

/**
 * 确定性摄影机轨迹计算：
 *   - 29.74s 与 Scene 1 中心翠绿单点 0 跳切
 *   - 31.15–44.5s 水平摆正实验台（左笔筒 + 中示波器 + 右高精度电流表），42s 假突破限幅弹回
 *   - 44.5–48.3s 轻移偏右令示波器 AC/DC 键与右侧高精度电流表同框联动 (46.68s 踩 "DC" 切换半波直流 -> RC 滤波)
 *   - 55.6–58.7s 加速推镜至 (bezelFocusX, bezelFocusY) 2.38x，让深黑边框与右排绿灯按钮稳居右缘，完美衔接 59.40s 新版示波器鱼眼实图！
 */
function computeScene2Camera(w, h, t) {
  const { scopeCx, scopeCy, crtWorldX, crtWorldY, bezelFocusX, bezelFocusY } = WORKBENCH_GEOM;
  const stageCx = w * 0.5;
  const stageCy = h * 0.5;

  // 35s 起镜头重心稳稳推向示波器本体，让右侧高精度电流表自然退居画外边缘不抢镜！
  const scopeHeroX = scopeCx - 16;
  const scopeHeroY = scopeCy + 4;

  const leanFocusX = lerp(scopeHeroX, crtWorldX, 0.42);
  const leanFocusY = lerp(scopeHeroY, crtWorldY, 0.35);

  const bounceFocusX = scopeHeroX + 14;
  const bounceFocusY = scopeHeroY;

  // AC -> DC 阶段聚焦示波器屏幕 + 示波器自身 AC/DC 拨键（电流表仅在最右缘隐约露出半边，绝不抢主戏！）
  const panelFocusX = scopeCx + 18;
  const panelFocusY = scopeCy + 2;

  const dizzyFocusX = scopeCx - 42;
  const dizzyFocusY = scopeCy - 2;

  const revFocusX = scopeCx - 36;
  const revFocusY = scopeCy + 8;

  // 1. 29.74–31.15s: 从全屏中心翠绿单点平滑拉远揭晓水平摆正的深夜实验台
  if (t < 31.15) {
    const p = easeInOutCubic(smoothstep(29.74, 31.15, t));
    return {
      camFocusX: lerp(crtWorldX, stageCx, p),
      camFocusY: lerp(crtWorldY, stageCy, p),
      camZoom: lerp(START_CRT_ZOOM, 1.0, p),
      camRoll: 0.0,
      dollyP: 0,
    };
  }

  // 2. 31.15–35.35s: 静谧深夜实验台全景建立镜（完整交代左笔筒 + 示波器 + 右电流表空间布局）
  if (t < 35.35) {
    const dt = t - 31.15;
    const breathEnv = Math.sin(clamp(dt / 4.2, 0, 1) * Math.PI);
    return {
      camFocusX: stageCx + Math.sin(dt * 0.62) * 5.0 * breathEnv,
      camFocusY: stageCy + Math.cos(dt * 0.48) * 3.5 * breathEnv,
      camZoom: 1.0 + Math.sin(dt * 0.55) * 0.012 * breathEnv,
      camRoll: 0.0,
      dollyP: 0,
    };
  }

  // 3. 35.35–39.80s: 向示波器平滑推镜 (1.00x -> 1.28x)，将右侧电流表自然边缘化、示波器牢牢占领画面绝对主体！
  if (t < 39.80) {
    const p = easeInOutCubic(smoothstep(35.35, 39.80, t));
    return {
      camFocusX: lerp(stageCx, scopeHeroX, p),
      camFocusY: lerp(stageCy, scopeHeroY, p),
      camZoom: lerp(1.0, 1.28, p),
      camRoll: 0.0,
      dollyP: 0,
    };
  }

  // 4. 39.80–43.25s: Stage 2B 进一步推近示波器 (1.28x -> 1.38x)，右侧电流表已退至最右边缘！
  if (t < 43.25) {
    const p = easeInOutCubic(smoothstep(39.80, 43.25, t));
    return {
      camFocusX: lerp(scopeHeroX, leanFocusX, p),
      camFocusY: lerp(scopeHeroY, leanFocusY, p),
      camZoom: lerp(1.28, 1.38, p),
      camRoll: lerp(0.0, -0.016, p),
      dollyP: 0,
    };
  }

  // 5. 43.25–44.51s: Stage 2B LIMITATIONS 限幅轨猛砸 -> 冲击微震并轻度回弹 (1.38x -> 1.24x，仍牢牢以示波器为主体)
  if (t < 44.51) {
    const p = easeInOutCubic(smoothstep(43.25, 44.51, t));
    const impactRecoil = Math.exp(-Math.pow((t - 43.31) / 0.09, 2));
    return {
      camFocusX: lerp(leanFocusX, bounceFocusX, p),
      camFocusY: lerp(leanFocusY, bounceFocusY, p) + Math.sin(t * 78.0) * 4.5 * impactRecoil,
      camZoom: lerp(1.38, 1.24, p) - impactRecoil * 0.025,
      camRoll: lerp(-0.016, 0.0, p),
      dollyP: 0,
    };
  }

  // 6. 44.51–48.30s: Stage 2C-1 示波器主体特写 (1.24x -> 1.30x)：CRT 屏幕 + 示波器自身 AC/DC 键居中，电流表退居右缘不抢镜！
  if (t < 48.30) {
    const p = easeInOutCubic(smoothstep(44.51, 45.85, t));
    const settle = smoothstep(45.85, 48.30, t);
    return {
      camFocusX: lerp(bounceFocusX, panelFocusX, p) + Math.sin((t - 44.51) * 0.9) * 3.0 * settle,
      camFocusY: lerp(bounceFocusY, panelFocusY, p),
      camZoom: lerp(1.24, 1.30, smoothstep(44.51, 47.90, t)),
      camRoll: 0.0,
      dollyP: 0,
    };
  }

  // 7. 48.30–51.90s: Stage 2C-2 致盲磷光过驱 + 催眠荷兰角滚转 (±5.5°) + 鼓点呼吸推进 (1.30x -> 1.38x)
  if (t < 51.90) {
    const p = easeInOutCubic(smoothstep(48.30, 51.90, t));
    const rollEnv = smoothstep(48.30, 48.92, t) * (1 - smoothstep(51.45, 51.90, t));
    const dutchRoll = Math.sin((t - 48.30) * 1.85) * 0.096 * rollEnv; // ±5.5°
    const kickZoom =
      Math.exp(-Math.pow((t - 48.32) / 0.16, 2)) * 0.018 +
      Math.exp(-Math.pow((t - 50.15) / 0.18, 2)) * 0.024 +
      Math.exp(-Math.pow((t - 51.55) / 0.16, 2)) * 0.020;
    return {
      camFocusX: lerp(panelFocusX, dizzyFocusX, p),
      camFocusY: lerp(panelFocusY, dizzyFocusY, p),
      camZoom: lerp(1.30, 1.38, p) + kickZoom,
      camRoll: dutchRoll,
      dollyP: 0,
    };
  }

  // 8. 51.90–55.60s: Stage 2C-3 逆向时基 A.D -> B.C 干脆切入微斜冷峻构图 (1.38x -> 1.40x)
  if (t < 55.60) {
    const snapP = easeInOutCubic(smoothstep(51.90, 52.35, t));
    const driftP = smoothstep(52.35, 55.60, t);
    return {
      camFocusX: lerp(dizzyFocusX, revFocusX, snapP) - driftP * 8,
      camFocusY: lerp(dizzyFocusY, revFocusY, snapP) + Math.sin((t - 51.90) * 1.1) * 2.8,
      camZoom: lerp(1.38, 1.40, driftP),
      camRoll: lerp(0.0, 0.045, snapP),
      dollyP: 0,
    };
  }

  // 9. 55.60–58.65s: Stage 2C-4 异色入侵 -> 推进贴近曲面 CRT + 启动全幅满屏渐进式广角鱼眼畸变与 -24.4° 斜拍倾角！
  if (t < 58.65) {
    const dollyTotal = easeInOutCubic(smoothstep(55.60, 58.65, t));
    const dollyP = easeInOutCubic(smoothstep(57.20, 58.65, t));
    const fisheyeP = easeInOutCubic(smoothstep(55.75, 58.65, t));
    return {
      camFocusX: lerp(revFocusX - 8, bezelFocusX - 24, dollyTotal),
      camFocusY: lerp(revFocusY, bezelFocusY + 8, dollyTotal),
      camZoom: lerp(1.40, TARGET_CRT_ZOOM, dollyTotal),
      camRoll: lerp(0.045, TARGET_FISHEYE_ROLL, dollyTotal),
      dollyP,
      fisheyeK: TARGET_FISHEYE_K * fisheyeP,
    };
  }

  // 10. 58.65–66.65s: 锁定广角鱼眼曲面 CRT 与倾斜右排绿灯按钮边框 (雪花屏 + 偏转白线塌缩 -> 59.40s 全彩鱼眼 1:1 爆破硬切！)
  const microLean = smoothstep(58.65, 59.35, t);
  return {
    camFocusX: bezelFocusX - 24,
    camFocusY: bezelFocusY + 8,
    camZoom: lerp(TARGET_CRT_ZOOM, TARGET_CRT_ZOOM * 1.025, microLean),
    camRoll: lerp(TARGET_FISHEYE_ROLL, TARGET_FISHEYE_ROLL - 0.012, microLean),
    dollyP: 1.0,
    fisheyeK: TARGET_FISHEYE_K,
  };
}

/**
 * 渲染 Act II Extended / Scene 2 (29.74s – 66.65s)
 */
export function renderAct2CrtMirror(ctx, state) {
  const { w, h, t, beat } = state;

  const cam = computeScene2Camera(w, h, t);

  // 动态环境光包络：过驱致盲绿白光 (48.3–51.9s) -> 异色双螺旋紫金溢光 (55.6–57.45s，剪影回归纯绿后退场) -> 暖琥珀爆彩 (59.40s+)
  const dizzyKick =
    Math.exp(-Math.pow((t - 48.32) / 0.18, 2)) * 0.25 +
    Math.exp(-Math.pow((t - 50.15) / 0.20, 2)) * 0.35 +
    Math.exp(-Math.pow((t - 51.55) / 0.18, 2)) * 0.28;
  const phosphorFlood = clamp(
    smoothstep(48.35, 49.45, t) * (1 - smoothstep(51.72, 52.02, t)) * (0.78 + dizzyKick + (beat?.rms || 0.4) * 0.16),
    0,
    1
  );
  const chromaSpill = smoothstep(55.60, 56.25, t) * (1 - smoothstep(57.15, 57.48, t));
  const warmSpill = smoothstep(59.38, 59.75, t);
  const beamPower = clamp(0.65 + (beat?.rms || 0.4) * 0.55 + (beat?.pulse || 0) * 0.25, 0.4, 1.25);

  // 59.40s 前由真实实验台示波器渲染；55.75–59.40s 推镜贴屏期间启用全幅无黑边光学鱼眼桶形畸变，令黑框/网格/右排绿灯按钮平滑弯成与实图一致的鱼眼视角！
  if (t < 59.48) {
    const fisheyeK = cam.fisheyeK || 0;
    // 因全幅无黑边鱼眼会将中心放大 (1 + k * FISHEYE_MAX_R2) 倍，渲染源画布时做精确反向缩放补偿！
    const srcZoom = fisheyeK > 0.002 ? cam.camZoom / (1.0 + fisheyeK * 1.15) : cam.camZoom;
    const renderOpts = {
      camFocusX: cam.camFocusX,
      camFocusY: cam.camFocusY,
      camZoom: srcZoom,
      camRoll: cam.camRoll,
      warmSpill,
      beamPower,
      phosphorFlood,
      chromaSpill,
      drawScreenContent: (screenCtx, rect) => {
        drawOscilloscopeScreen(screenCtx, rect, state, {
          dollyP: cam.dollyP,
          targetZoom: TARGET_CRT_ZOOM,
          phosphorFlood,
          fisheyeCamera: {
            k: fisheyeK,
            maxR2: FISHEYE_MAX_R2,
            camFocusX: cam.camFocusX,
            camFocusY: cam.camFocusY,
            camZoom: srcZoom,
            camRoll: cam.camRoll,
            scopeCx: WORKBENCH_GEOM.scopeCx,
            scopeCy: WORKBENCH_GEOM.scopeCy,
            stageW: w,
            stageH: h,
          },
        });
      },
    };

    if (fisheyeK > 0.002) {
      ensureFisheyeBuffers();
      FISHEYE_SRC_CTX.save();
      FISHEYE_SRC_CTX.setTransform(FISHEYE_BUF_W / w, 0, 0, FISHEYE_BUF_H / h, 0, 0);
      FISHEYE_SRC_CTX.fillStyle = '#040609';
      FISHEYE_SRC_CTX.fillRect(0, 0, w, h);
      renderLonelyWorkbench(FISHEYE_SRC_CTX, state, renderOpts);
      FISHEYE_SRC_CTX.restore();

      applyBarrelFisheyeToDst(fisheyeK);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(FISHEYE_DST_CANVAS, 0, 0, w, h);
      ctx.restore();
    } else {
      renderLonelyWorkbench(ctx, state, renderOpts);
    }
  }

  // 59.40s – 66.65s: 01:00 Chorus 1 偏转瞬开炸屏 + 消磁波纹 + RGB 三枪磁吸合拢 -> 全彩示波器鱼眼破壁凝视 + 前景逃逸星尘 + 66.55s 闪断
  if (t >= 59.40) {
    renderFisheyeCrtClimax(ctx, state);
  }
}
