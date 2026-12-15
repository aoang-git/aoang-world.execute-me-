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
import {
  drawOscilloscopeScreen,
  renderFisheyeCrtClimax,
  renderScreenSpaceLineartOverlay,
} from '../kit/xyOscilloscope.js';

const START_CRT_ZOOM = 3.25;
// 经 3D 倾斜平面 + 正圆各向同性鱼眼光学拟合的终态参数，使 58.65–59.39s 虚拟 CRT 边框与右侧面板
// 和 59.40s gemini_fisheye_crt.jpg 1:1 对齐（彻底消除原非等比公式造成的左上/右下斜向拽长！）
const TARGET_CRT_FOCUS_X = 784.0;
const TARGET_CRT_FOCUS_Y = 526.0;
const TARGET_CRT_ZOOM = 2.78;
const TARGET_FISHEYE_ROLL = -0.455; // -26.1° 逆时针斜拍滚转
const TARGET_PERSP_YAW = -0.055;    // 轻微水平偏航透视
const TARGET_PERSP_PITCH = 0.215;   // 俯拍微倾透视（还原实图左右边向下微微收敛 + 右控区收窄感）
const TARGET_FISHEYE_K = 0.135;     // 物理各向同性正圆鱼眼桶形系数 (r2 = ix^2 + iy^2)
const FISHEYE_NORM_R2 = 1.4;        // 缩放解耦基准半径平方

// 离屏可复用实时鱼眼 + 3D 透视缓冲（仅 55.65s – 59.48s 启用，双线性插值零锯齿，其余 208 秒零开销！）
const FISHEYE_BUF_W = 1440;
const FISHEYE_BUF_H = 810;
let FISHEYE_SRC_CANVAS = null;
let FISHEYE_SRC_CTX = null;
let FISHEYE_DST_CANVAS = null;
let FISHEYE_DST_CTX = null;
let FISHEYE_DST_IMG = null;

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
}

/**
 * 逆光学投影：屏幕归一化坐标 (nx, ny) ∈ [0,1]^2 -> 实验台世界坐标 (worldX, worldY)
 * 严格各向同性像素半径 r2 = ix^2 + iy^2（零 16:9 纵横拉伸切变）-> 摄像机滚转 -> 3D 平面透视求交
 */
function dstNormToWorld(nx, ny, cam, stageW, stageH) {
  const aspect = stageW / stageH;
  const ix = (nx - 0.5) * 2.0 * aspect;
  const iy = (ny - 0.5) * 2.0;
  const r2 = ix * ix + iy * iy;
  const k = cam.fisheyeK || 0;
  const rScale = k > 1e-5 ? (1.0 + k * r2) / (1.0 + k * FISHEYE_NORM_R2) : 1.0;
  const rx = ix * rScale;
  const ry = iy * rScale;

  const cosInv = Math.cos(-cam.camRoll);
  const sinInv = Math.sin(-cam.camRoll);
  const px = rx * cosInv - ry * sinInv;
  const py = rx * sinInv + ry * cosInv;

  const pYaw = cam.pYaw || 0;
  const pPitch = cam.pPitch || 0;
  const denom = Math.max(0.22, 1.0 - pYaw * px - pPitch * py);
  const sxNorm = px / denom;
  const syNorm = py / denom;

  const halfH = stageH * 0.5;
  return {
    wx: (sxNorm * halfH) / cam.camZoom + cam.camFocusX,
    wy: (syNorm * halfH) / cam.camZoom + cam.camFocusY,
  };
}

/**
 * 正向光学投影：示波器局部坐标 (lx, ly) -> 最终画布像素坐标 (x, y)
 * 与 dstNormToWorld 严格互逆，用于原生分辨率矢量线稿的曲面玻璃精确裁剪与推镜锚定！
 */
function projectScopeLocalToScreen(lx, ly, cam, stageW, stageH) {
  const aspect = stageW / stageH;
  const halfH = stageH * 0.5;
  const wx = lx + WORKBENCH_GEOM.scopeCx;
  const wy = ly + WORKBENCH_GEOM.scopeCy;
  const sxNorm = ((wx - cam.camFocusX) * cam.camZoom) / halfH;
  const syNorm = ((wy - cam.camFocusY) * cam.camZoom) / halfH;

  const pYaw = cam.pYaw || 0;
  const pPitch = cam.pPitch || 0;
  const d = 1.0 + pYaw * sxNorm + pPitch * syNorm;
  if (d <= 0.08) return null;

  const px = sxNorm / d;
  const py = syNorm / d;

  const cosR = Math.cos(cam.camRoll);
  const sinR = Math.sin(cam.camRoll);
  const rx = px * cosR - py * sinR;
  const ry = px * sinR + py * cosR;

  const k = cam.fisheyeK || 0;
  let ix = rx;
  let iy = ry;
  if (k > 1e-5) {
    const rLen = Math.hypot(rx, ry);
    if (rLen > 1e-6) {
      const target = rLen * (1.0 + k * FISHEYE_NORM_R2);
      let r = rLen;
      for (let it = 0; it < 12; it++) {
        const f = r * (1.0 + k * r * r) - target;
        const df = 1.0 + 3.0 * k * r * r;
        r -= f / df;
      }
      const s = r / rLen;
      ix = rx * s;
      iy = ry * s;
    }
  }

  return {
    x: (ix / (2.0 * aspect) + 0.5) * stageW,
    y: (iy * 0.5 + 0.5) * stageH,
  };
}

/**
 * 计算源离屏缓冲的安全覆盖中心与缩放（保证任意四角像素 100% 落于源画布内，0 黑边且最高纹素密度）
 */
function computeSafeSourceCamera(cam, stageW, stageH) {
  let minWX = Infinity;
  let maxWX = -Infinity;
  let minWY = Infinity;
  let maxWY = -Infinity;
  for (let gy = 0; gy <= 4; gy++) {
    const ny = gy * 0.25;
    for (let gx = 0; gx <= 4; gx++) {
      const nx = gx * 0.25;
      const pt = dstNormToWorld(nx, ny, cam, stageW, stageH);
      if (pt.wx < minWX) minWX = pt.wx;
      if (pt.wx > maxWX) maxWX = pt.wx;
      if (pt.wy < minWY) minWY = pt.wy;
      if (pt.wy > maxWY) maxWY = pt.wy;
    }
  }
  const srcFocusX = (minWX + maxWX) * 0.5;
  const srcFocusY = (minWY + maxWY) * 0.5;
  const halfSpanX = Math.max(80, (maxWX - minWX) * 0.5 * 1.03);
  const halfSpanY = Math.max(80, (maxWY - minWY) * 0.5 * 1.03);
  const srcZoom = Math.min(cam.camZoom, (stageW * 0.5) / halfSpanX, (stageH * 0.5) / halfSpanY);
  return { srcFocusX, srcFocusY, srcZoom };
}

/**
 * 确定性高精度各向同性鱼眼 + 3D 透视像素重映射（4-Tap 双线性插值，零锯齿、零纵横切变！）
 */
function applyPerspectiveFisheyeToDst(cam, srcCam, stageW, stageH) {
  const bw = FISHEYE_BUF_W;
  const bh = FISHEYE_BUF_H;
  const srcImg = FISHEYE_SRC_CTX.getImageData(0, 0, bw, bh);
  const srcData = srcImg.data;
  const dstData = FISHEYE_DST_IMG.data;

  const aspect = bw / bh;
  const k = cam.fisheyeK || 0;
  const invNorm = k > 1e-5 ? 1.0 / (1.0 + k * FISHEYE_NORM_R2) : 1.0;
  const cosInv = Math.cos(-cam.camRoll);
  const sinInv = Math.sin(-cam.camRoll);
  const pYaw = cam.pYaw || 0;
  const pPitch = cam.pPitch || 0;

  const stageHalfH = stageH * 0.5;
  const invCamZoom = 1.0 / cam.camZoom;
  const bufScaleX = bw / stageW;
  const bufScaleY = bh / stageH;
  const srcZoom = srcCam.srcZoom;
  const focusDiffX = cam.camFocusX - srcCam.srcFocusX;
  const focusDiffY = cam.camFocusY - srcCam.srcFocusY;
  const halfBW = bw * 0.5;
  const halfBH = bh * 0.5;
  const maxX = bw - 1.001;
  const maxY = bh - 1.001;
  const rowBytes = bw << 2;

  const invHalfBH = 1.0 / halfBH;
  const invHalfBW = 1.0 / halfBW;
  const kXMul = stageHalfH * invCamZoom;

  for (let y = 0; y < bh; y++) {
    const iy = y * invHalfBH - 1.0;
    const iy2 = iy * iy;
    let di = y * rowBytes;
    for (let x = 0; x < bw; x++) {
      const ix = (x * invHalfBW - 1.0) * aspect;
      const r2 = ix * ix + iy2;
      const rScale = (1.0 + k * r2) * invNorm;
      const rx = ix * rScale;
      const ry = iy * rScale;

      const px = rx * cosInv - ry * sinInv;
      const py = rx * sinInv + ry * cosInv;

      const denomRaw = 1.0 - pYaw * px - pPitch * py;
      const invDenom = 1.0 / (denomRaw > 0.22 ? denomRaw : 0.22);
      const sxNorm = px * invDenom;
      const syNorm = py * invDenom;

      const worldDx = sxNorm * kXMul + focusDiffX;
      const worldDy = syNorm * kXMul + focusDiffY;

      let sx = worldDx * srcZoom * bufScaleX + halfBW;
      let sy = worldDy * srcZoom * bufScaleY + halfBH;
      if (sx < 0) sx = 0;
      else if (sx > maxX) sx = maxX;
      if (sy < 0) sy = 0;
      else if (sy > maxY) sy = maxY;

      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const omFx = 1.0 - fx;
      const omFy = 1.0 - fy;
      const w00 = omFx * omFy;
      const w10 = fx * omFy;
      const w01 = omFx * fy;
      const w11 = fx * fy;

      const i00 = y0 * rowBytes + (x0 << 2);
      const i10 = i00 + 4;
      const i01 = i00 + rowBytes;
      const i11 = i01 + 4;

      dstData[di] = (srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11) | 0;
      dstData[di + 1] =
        (srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11) | 0;
      dstData[di + 2] =
        (srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11) | 0;
      dstData[di + 3] = 255;
      di += 4;
    }
  }
  FISHEYE_DST_CTX.putImageData(FISHEYE_DST_IMG, 0, 0);
}

/**
 * 精确生成经鱼眼+3D透视投影后的曲面 CRT 玻璃视口路径（供原生分辨率绿色线稿裁剪与内壁压暗！）
 */
function traceProjectedCrtGlassPath(ctx, cam, stageW, stageH, inset = 0) {
  const { crtLocalX, crtLocalY, crtW, crtH } = WORKBENCH_GEOM;
  const w = crtW - inset * 2;
  const h = crtH - inset * 2;
  const x0 = crtLocalX - w * 0.5;
  const x1 = crtLocalX + w * 0.5;
  const y0 = crtLocalY - h * 0.5;
  const y1 = crtLocalY + h * 0.5;
  const bx = w * 0.042;
  const by = h * 0.042;
  const c = Math.min(30, w * 0.175, h * 0.175);

  const pts = [];
  const sampleQuad = (p0x, p0y, p1x, p1y, p2x, p2y, steps) => {
    for (let i = 0; i < steps; i++) {
      const u = i / steps;
      const m = 1 - u;
      const lx = m * m * p0x + 2 * m * u * p1x + u * u * p2x;
      const ly = m * m * p0y + 2 * m * u * p1y + u * u * p2y;
      const sp = projectScopeLocalToScreen(lx, ly, cam, stageW, stageH);
      if (sp) pts.push(sp);
    }
  };

  sampleQuad(x0 + c, y0, crtLocalX, y0 - by, x1 - c, y0, 20);
  sampleQuad(x1 - c, y0, x1, y0, x1, y0 + c, 8);
  sampleQuad(x1, y0 + c, x1 + bx, crtLocalY, x1, y1 - c, 20);
  sampleQuad(x1, y1 - c, x1, y1, x1 - c, y1, 8);
  sampleQuad(x1 - c, y1, crtLocalX, y1 + by, x0 + c, y1, 20);
  sampleQuad(x0 + c, y1, x0, y1, x0, y1 - c, 8);
  sampleQuad(x0, y1 - c, x0 - bx, crtLocalY, x0, y0 + c, 20);
  sampleQuad(x0, y0 + c, x0, y0, x0 + c, y0, 8);

  if (pts.length < 3) return false;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  return true;
}

const LOCKED_CAM_REF = Object.freeze({
  camFocusX: TARGET_CRT_FOCUS_X,
  camFocusY: TARGET_CRT_FOCUS_Y,
  camZoom: TARGET_CRT_ZOOM,
  camRoll: TARGET_FISHEYE_ROLL,
  pYaw: TARGET_PERSP_YAW,
  pPitch: TARGET_PERSP_PITCH,
  fisheyeK: TARGET_FISHEYE_K,
});

/**
 * 计算原生屏幕空间线稿跟随推镜的平滑相对变换（57.28–58.65s 随玻璃自然放大贴屏，58.65s+ 严格 0.00px 锁死 59.40s 实图！）
 */
function computeLineartScreenTransform(cam, stageW, stageH) {
  const { crtLocalX, crtLocalY, crtW } = WORKBENCH_GEOM;
  const currC = projectScopeLocalToScreen(crtLocalX, crtLocalY, cam, stageW, stageH);
  const currR = projectScopeLocalToScreen(crtLocalX + crtW * 0.42, crtLocalY, cam, stageW, stageH);
  const lockC = projectScopeLocalToScreen(crtLocalX, crtLocalY, LOCKED_CAM_REF, stageW, stageH);
  const lockR = projectScopeLocalToScreen(crtLocalX + crtW * 0.42, crtLocalY, LOCKED_CAM_REF, stageW, stageH);

  const currSpan = currC && currR ? Math.hypot(currR.x - currC.x, currR.y - currC.y) : 1;
  const lockSpan = lockC && lockR ? Math.hypot(lockR.x - lockC.x, lockR.y - lockC.y) : 1;
  const relScale = clamp(currSpan / Math.max(1, lockSpan), 0.55, 1.15);
  const anchorX = lockC ? lockC.x : stageW * 0.46;
  const anchorY = lockC ? lockC.y : stageH * 0.48;
  const shiftX = currC && lockC ? currC.x - lockC.x : 0;
  const shiftY = currC && lockC ? currC.y - lockC.y : 0;
  const rollDelta = cam.camRoll - TARGET_FISHEYE_ROLL;

  const coverW = stageH * (1024 / 542);
  const coverX0 = (stageW - coverW) * 0.5;
  return {
    coverX0,
    coverW,
    stageW,
    stageH,
    anchorX,
    anchorY,
    relScale,
    shiftX,
    shiftY,
    rollDelta,
    camRoll: cam.camRoll,
  };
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
    const waveEnv = 1 - smoothstep(55.15, 55.60, t);
    return {
      camFocusX: lerp(dizzyFocusX, revFocusX, snapP) - driftP * 8,
      camFocusY: lerp(dizzyFocusY, revFocusY, snapP) + Math.sin((t - 51.90) * 1.1) * 2.8 * waveEnv,
      camZoom: lerp(1.38, 1.40, driftP),
      camRoll: lerp(0.0, 0.045, snapP),
      dollyP: 0,
      fisheyeK: 0,
      pYaw: 0,
      pPitch: 0,
    };
  }

  // 9. 55.60–58.65s: Stage 2C-4 异色入侵 -> 推进贴近曲面 CRT + 启动正圆各向同性鱼眼与 3D 俯拍透视！
  if (t < 58.65) {
    const dollyTotal = easeInOutCubic(smoothstep(55.60, 58.65, t));
    const dollyP = easeInOutCubic(smoothstep(57.20, 58.65, t));
    const optP = easeInOutCubic(smoothstep(55.70, 58.65, t));
    return {
      camFocusX: lerp(revFocusX - 8, TARGET_CRT_FOCUS_X, dollyTotal),
      camFocusY: lerp(revFocusY, TARGET_CRT_FOCUS_Y, dollyTotal),
      camZoom: lerp(1.40, TARGET_CRT_ZOOM, dollyTotal),
      camRoll: lerp(0.045, TARGET_FISHEYE_ROLL, dollyTotal),
      dollyP,
      fisheyeK: TARGET_FISHEYE_K * optP,
      pYaw: TARGET_PERSP_YAW * optP,
      pPitch: TARGET_PERSP_PITCH * optP,
    };
  }

  // 10. 58.65–66.65s: 锁定广角鱼眼曲面 CRT 与倾斜右排绿灯按钮边框 (雪花屏 + 偏转白线塌缩 -> 59.40s 全彩鱼眼 1:1 爆破硬切！)
  const microLean = smoothstep(58.65, 59.35, t);
  return {
    camFocusX: TARGET_CRT_FOCUS_X,
    camFocusY: TARGET_CRT_FOCUS_Y,
    camZoom: lerp(TARGET_CRT_ZOOM, TARGET_CRT_ZOOM * 1.018, microLean),
    camRoll: lerp(TARGET_FISHEYE_ROLL, TARGET_FISHEYE_ROLL - 0.008, microLean),
    dollyP: 1.0,
    fisheyeK: TARGET_FISHEYE_K,
    pYaw: TARGET_PERSP_YAW,
    pPitch: TARGET_PERSP_PITCH,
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

  // 59.40s 前由真实实验台示波器渲染；55.70–59.48s 推镜贴屏期间启用正圆各向同性鱼眼 + 3D 透视缓冲 + 原生分辨率矢量线稿叠层！
  if (t < 59.48) {
    const fisheyeK = cam.fisheyeK || 0;
    const pYaw = cam.pYaw || 0;
    const pPitch = cam.pPitch || 0;
    const useOpticalPass = fisheyeK > 0.001 || Math.abs(pYaw) > 0.001 || Math.abs(pPitch) > 0.001;

    if (useOpticalPass) {
      ensureFisheyeBuffers();
      const srcCam = computeSafeSourceCamera(cam, w, h);

      // Pass 1: 源离屏画布以水平未旋转姿态 (camRoll=0) + 最高安全纹素密度渲染机箱、控制面板、网格与雪花
      FISHEYE_SRC_CTX.save();
      FISHEYE_SRC_CTX.setTransform(FISHEYE_BUF_W / w, 0, 0, FISHEYE_BUF_H / h, 0, 0);
      FISHEYE_SRC_CTX.fillStyle = '#040609';
      FISHEYE_SRC_CTX.fillRect(0, 0, w, h);
      renderLonelyWorkbench(FISHEYE_SRC_CTX, state, {
        camFocusX: srcCam.srcFocusX,
        camFocusY: srcCam.srcFocusY,
        camZoom: srcCam.srcZoom,
        camRoll: 0.0,
        warmSpill,
        beamPower,
        phosphorFlood,
        chromaSpill,
        drawScreenContent: (screenCtx, rect) => {
          drawOscilloscopeScreen(screenCtx, rect, state, {
            dollyP: cam.dollyP,
            targetZoom: TARGET_CRT_ZOOM,
            phosphorFlood,
            deferLineartToScreenSpace: true,
          });
        },
      });
      FISHEYE_SRC_CTX.restore();

      // 双线性 4-Tap 物理各向同性鱼眼 + 3D 平面透视重映射（零锯齿、零纵横斜拉）
      applyPerspectiveFisheyeToDst(cam, srcCam, w, h);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(FISHEYE_DST_CANVAS, 0, 0, w, h);
      ctx.restore();

      // Pass 2: 57.28–58.96s 原生全分辨率矢量绿色磷光人脸线稿，严格裁剪在曲面 CRT 玻璃视口内（0 锯齿、0.00px 对齐 59.40s 实图！）
      if (t >= 57.28 && t < 58.96) {
        ctx.save();
        if (traceProjectedCrtGlassPath(ctx, cam, w, h, 2)) {
          ctx.clip();
          const lineTransform = computeLineartScreenTransform(cam, w, h);
          renderScreenSpaceLineartOverlay(ctx, state, lineTransform, 1.0);
        }
        ctx.restore();
      }

      // Pass 3: 广角微距边缘景深暗角（贴近 59.40s 实图四周深沉过渡，压低右边缘噪点感）
      const vigEnv = clamp(fisheyeK / Math.max(0.001, TARGET_FISHEYE_K), 0, 1);
      if (vigEnv > 0.04) {
        ctx.save();
        const vig = ctx.createRadialGradient(w * 0.45, h * 0.48, h * 0.34, w * 0.48, h * 0.50, w * 0.72);
        vig.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(0.68, `rgba(2, 4, 8, ${(0.12 * vigEnv).toFixed(3)})`);
        vig.addColorStop(1.0, `rgba(2, 4, 8, ${(0.56 * vigEnv).toFixed(3)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    } else {
      renderLonelyWorkbench(ctx, state, {
        camFocusX: cam.camFocusX,
        camFocusY: cam.camFocusY,
        camZoom: cam.camZoom,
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
          });
        },
      });
    }
  }

  // 59.40s – 66.65s: 01:00 Chorus 1 偏转瞬开炸屏 + 消磁波纹 + RGB 三枪磁吸合拢 -> 全彩示波器鱼眼破壁凝视 + 前景逃逸星尘 + 66.55s 闪断
  if (t >= 59.40) {
    renderFisheyeCrtClimax(ctx, state);
  }
}
