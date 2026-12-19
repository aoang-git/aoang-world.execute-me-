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
import { rgba } from '../../engine/theme.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { renderLonelyWorkbench, WORKBENCH_GEOM } from '../kit/lonelyWorkbench.js';
import {
  drawOscilloscopeScreen,
  renderScreenSpaceLineartOverlay,
} from '../kit/xyOscilloscope.js';
import { renderChorus1CrtContinuity } from '../kit/crtNestedSnow.js';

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

// WebGL1 GPU 实时鱼眼 + 3D 透视着色器（< 1ms/帧，彻底根除 56s 卡顿；自动兼容无 GPU 环境回退至高速 CPU 路径）
const FISHEYE_GL_W = 1440;
const FISHEYE_GL_H = 810;
const FISHEYE_CPU_W = 960;
const FISHEYE_CPU_H = 540;

let FISHEYE_MODE = null; // 'webgl' | 'cpu'
let FISHEYE_BUF_W = FISHEYE_GL_W;
let FISHEYE_BUF_H = FISHEYE_GL_H;
let FISHEYE_SRC_CANVAS = null;
let FISHEYE_SRC_CTX = null;
let FISHEYE_DST_CANVAS = null;
let FISHEYE_DST_CTX = null;
let FISHEYE_DST_IMG = null;
let FISHEYE_DST_U32 = null;

// WebGL1 句柄缓存
let GL_CANVAS = null;
let GL = null;
let GL_PROG = null;
let GL_TEX = null;
let GL_UNIFORMS = null;

function makeOffscreen(bw, bh) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bw, bh) : document.createElement('canvas');
  c.width = bw;
  c.height = bh;
  return c;
}

function initFisheyeWebGL(bw, bh) {
  try {
    const canvas = makeOffscreen(bw, bh);
    const gl =
      canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      }) ||
      canvas.getContext('experimental-webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
      });
    if (!gl) return false;

    const vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;
    const fsSrc = `
      precision highp float;
      uniform sampler2D uTex;
      uniform float uAspect;
      uniform float uK;
      uniform float uInvNorm;
      uniform float uCosInv;
      uniform float uSinInv;
      uniform float uPYaw;
      uniform float uPPitch;
      uniform float uKXMul;
      uniform float uFocusDiffX;
      uniform float uFocusDiffY;
      uniform float uSrcZoom;
      uniform float uInvStageW;
      uniform float uInvStageH;
      varying vec2 vUv;

      void main() {
        float ix = (vUv.x * 2.0 - 1.0) * uAspect;
        float iy = (vUv.y * 2.0 - 1.0);
        float r2 = ix * ix + iy * iy;
        float rScale = (1.0 + uK * r2) * uInvNorm;
        float rx = ix * rScale;
        float ry = iy * rScale;

        float px = rx * uCosInv - ry * uSinInv;
        float py = rx * uSinInv + ry * uCosInv;

        float denom = max(0.22, 1.0 - uPYaw * px - uPPitch * py);
        float sxNorm = px / denom;
        float syNorm = py / denom;

        float worldDx = sxNorm * uKXMul + uFocusDiffX;
        float worldDy = syNorm * uKXMul + uFocusDiffY;

        float uSrc = clamp(worldDx * uSrcZoom * uInvStageW + 0.5, 0.0, 1.0);
        float vSrc = clamp(worldDy * uSrcZoom * uInvStageH + 0.5, 0.0, 1.0);
        gl_FragColor = texture2D(uTex, vec2(uSrc, vSrc));
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return false;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.useProgram(prog);
    gl.viewport(0, 0, bw, bh);

    const uNames = [
      'uTex',
      'uAspect',
      'uK',
      'uInvNorm',
      'uCosInv',
      'uSinInv',
      'uPYaw',
      'uPPitch',
      'uKXMul',
      'uFocusDiffX',
      'uFocusDiffY',
      'uSrcZoom',
      'uInvStageW',
      'uInvStageH',
    ];
    const uniforms = {};
    for (const name of uNames) {
      uniforms[name] = gl.getUniformLocation(prog, name);
    }
    gl.uniform1i(uniforms.uTex, 0);

    GL_CANVAS = canvas;
    GL = gl;
    GL_PROG = prog;
    GL_TEX = tex;
    GL_UNIFORMS = uniforms;
    return true;
  } catch {
    return false;
  }
}

function ensureFisheyeBuffers() {
  if (FISHEYE_MODE) return;
  if (initFisheyeWebGL(FISHEYE_GL_W, FISHEYE_GL_H)) {
    FISHEYE_MODE = 'webgl';
    FISHEYE_BUF_W = FISHEYE_GL_W;
    FISHEYE_BUF_H = FISHEYE_GL_H;
    // GPU 管线不设 willReadFrequently，保证源 Canvas2D 保持硬件加速，0 回读卡顿！
    FISHEYE_SRC_CANVAS = makeOffscreen(FISHEYE_BUF_W, FISHEYE_BUF_H);
    FISHEYE_SRC_CTX = FISHEYE_SRC_CANVAS.getContext('2d');
  } else {
    FISHEYE_MODE = 'cpu';
    FISHEYE_BUF_W = FISHEYE_CPU_W;
    FISHEYE_BUF_H = FISHEYE_CPU_H;
    FISHEYE_SRC_CANVAS = makeOffscreen(FISHEYE_BUF_W, FISHEYE_BUF_H);
    FISHEYE_SRC_CTX = FISHEYE_SRC_CANVAS.getContext('2d', { willReadFrequently: true });
    FISHEYE_DST_CANVAS = makeOffscreen(FISHEYE_BUF_W, FISHEYE_BUF_H);
    FISHEYE_DST_CTX = FISHEYE_DST_CANVAS.getContext('2d');
    FISHEYE_DST_IMG = FISHEYE_DST_CTX.createImageData(FISHEYE_BUF_W, FISHEYE_BUF_H);
    FISHEYE_DST_U32 = new Uint32Array(FISHEYE_DST_IMG.data.buffer);
  }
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
 * 确定性高精度各向同性鱼眼 + 3D 透视重映射（优先 WebGL1 硬件双线性着色器 < 1ms/帧；无 GPU 时自动回退高速 Uint32 CPU 路径！）
 */
function renderPerspectiveFisheyeToCanvas(cam, srcCam, stageW, stageH) {
  const bw = FISHEYE_BUF_W;
  const bh = FISHEYE_BUF_H;
  const aspect = bw / bh;
  const k = cam.fisheyeK || 0;
  const invNorm = k > 1e-5 ? 1.0 / (1.0 + k * FISHEYE_NORM_R2) : 1.0;
  const cosInv = Math.cos(-cam.camRoll);
  const sinInv = Math.sin(-cam.camRoll);
  const pYaw = cam.pYaw || 0;
  const pPitch = cam.pPitch || 0;
  const kXMul = (stageH * 0.5) / cam.camZoom;
  const focusDiffX = cam.camFocusX - srcCam.srcFocusX;
  const focusDiffY = cam.camFocusY - srcCam.srcFocusY;

  if (FISHEYE_MODE === 'webgl' && GL) {
    const gl = GL;
    const u = GL_UNIFORMS;
    gl.useProgram(GL_PROG);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, GL_TEX);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, FISHEYE_SRC_CANVAS);

    gl.uniform1f(u.uAspect, aspect);
    gl.uniform1f(u.uK, k);
    gl.uniform1f(u.uInvNorm, invNorm);
    gl.uniform1f(u.uCosInv, cosInv);
    gl.uniform1f(u.uSinInv, sinInv);
    gl.uniform1f(u.uPYaw, pYaw);
    gl.uniform1f(u.uPPitch, pPitch);
    gl.uniform1f(u.uKXMul, kXMul);
    gl.uniform1f(u.uFocusDiffX, focusDiffX);
    gl.uniform1f(u.uFocusDiffY, focusDiffY);
    gl.uniform1f(u.uSrcZoom, srcCam.srcZoom);
    gl.uniform1f(u.uInvStageW, 1.0 / stageW);
    gl.uniform1f(u.uInvStageH, 1.0 / stageH);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return GL_CANVAS;
  }

  // CPU 高速回退路径（960x540 Uint32 单次拷贝，兼顾无 WebGL 环境流畅度）
  const srcImg = FISHEYE_SRC_CTX.getImageData(0, 0, bw, bh);
  const srcU32 = new Uint32Array(srcImg.data.buffer);
  const dstU32 = FISHEYE_DST_U32;
  const bufScaleX = bw / stageW;
  const bufScaleY = bh / stageH;
  const srcZoom = srcCam.srcZoom;
  const halfBW = bw * 0.5;
  const halfBH = bh * 0.5;
  const maxX = bw - 1;
  const maxY = bh - 1;
  const invHalfBH = 1.0 / halfBH;
  const invHalfBW = 1.0 / halfBW;

  for (let y = 0; y < bh; y++) {
    const iy = y * invHalfBH - 1.0;
    const iy2 = iy * iy;
    const rowOff = y * bw;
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

      let sx = (worldDx * srcZoom * bufScaleX + halfBW + 0.5) | 0;
      let sy = (worldDy * srcZoom * bufScaleY + halfBH + 0.5) | 0;
      if (sx < 0) sx = 0;
      else if (sx > maxX) sx = maxX;
      if (sy < 0) sy = 0;
      else if (sy > maxY) sy = maxY;

      dstU32[rowOff + x] = srcU32[sy * bw + sx];
    }
  }
  FISHEYE_DST_CTX.putImageData(FISHEYE_DST_IMG, 0, 0);
  return FISHEYE_DST_CANVAS;
}

/**
 * 59.25–59.40s 全屏 CRT 断电垂直偏转塌缩转场：
 *   彻底突破虚拟示波器内框限制，沿 -26.5° 倾斜轴将整个画幅（含机身与控制面板）压缩为贯穿全屏的炽白电子束亮线 + 中央星核，
 *   并在 59.40s 由 renderFisheyeCrtClimax 沿同一斜轴轰然炸开，形成电影级全屏 CRT 开关机转场！
 */
function renderFullScreenCrtShutoff(ctx, w, h, t, cam) {
  if (t < 59.25 || t >= 59.40) return;
  const collapseP = easeInOutCubic(clamp((t - 59.25) / 0.142, 0, 1));
  if (collapseP <= 0.002) return;

  const { crtLocalX, crtLocalY } = WORKBENCH_GEOM;
  const crtCenter = projectScopeLocalToScreen(crtLocalX, crtLocalY, cam, w, h) || { x: w * 0.45, y: h * 0.48 };
  // 塌缩过程中焦点从 CRT 屏幕中心丝滑归拢至画幅绝对中心 (w/2, h/2)，与 59.40s 全屏炸开 0.00px 严丝合缝！
  const cx = lerp(crtCenter.x, w * 0.5, easeInOutCubic(collapseP));
  const cy = lerp(crtCenter.y, h * 0.5, easeInOutCubic(collapseP));
  const roll = cam.camRoll;

  const diag = Math.hypot(w, h) * 1.25;
  const halfW = diag * 0.5;
  const halfH = diag * 0.5;
  const openH = lerp(diag, 3.0, Math.pow(collapseP, 0.72));
  const halfOpen = openH * 0.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll);

  // 1. 全屏上下纯黑断电遮幕（直接吞没示波器外框、右排按钮与整个视口！）
  ctx.fillStyle = '#030507';
  const topCurtainH = Math.max(0, halfH - halfOpen);
  if (topCurtainH > 0.5) {
    ctx.fillRect(-halfW, -halfH, diag, topCurtainH);
    ctx.fillRect(-halfW, halfOpen, diag, topCurtainH);
  }

  // 2. 缝隙边缘高压磷光压缩亮边（塌缩初期显现电子束能量挤压感）
  const slitGlowA = smoothstep(0.06, 0.45, collapseP) * (1 - smoothstep(0.82, 1.0, collapseP));
  if (slitGlowA > 0.01 && halfOpen > 4) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const edgeGradTop = ctx.createLinearGradient(0, -halfOpen, 0, -halfOpen + 26);
    edgeGradTop.addColorStop(0.0, rgba('#B8FFE8', 0.52 * slitGlowA));
    edgeGradTop.addColorStop(1.0, 'rgba(120, 255, 220, 0)');
    ctx.fillStyle = edgeGradTop;
    ctx.fillRect(-halfW, -halfOpen, diag, 26);

    const edgeGradBot = ctx.createLinearGradient(0, halfOpen - 26, 0, halfOpen);
    edgeGradBot.addColorStop(0.0, 'rgba(120, 255, 220, 0)');
    edgeGradBot.addColorStop(1.0, rgba('#B8FFE8', 0.52 * slitGlowA));
    ctx.fillStyle = edgeGradBot;
    ctx.fillRect(-halfW, halfOpen - 26, diag, 26);
    ctx.restore();
  }

  // 3. 贯穿整个屏幕左右边缘的全幅炽白 CRT 关机亮线 + 中央十字星核！
  const beamA = smoothstep(0.16, 0.78, collapseP);
  if (beamA > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bandHalf = lerp(74, 42, collapseP);
    const bandG = ctx.createLinearGradient(0, -bandHalf, 0, bandHalf);
    bandG.addColorStop(0.0, 'rgba(80, 255, 210, 0)');
    bandG.addColorStop(0.32, rgba('#7CFFD8', 0.36 * beamA));
    bandG.addColorStop(0.50, rgba('#EEFFF9', 0.96 * beamA));
    bandG.addColorStop(0.68, rgba('#7CFFD8', 0.36 * beamA));
    bandG.addColorStop(1.0, 'rgba(80, 255, 210, 0)');
    ctx.fillStyle = bandG;
    ctx.fillRect(-halfW, -bandHalf, diag, bandHalf * 2);

    const coreH = lerp(2.2, 4.8, collapseP);
    ctx.fillStyle = rgba('#FFFFFF', 0.99 * beamA);
    ctx.fillRect(-halfW, -coreH * 0.5, diag, coreH);

    // 过曝荧光星核与十字衍射芒（按画幅分辨率等比缩放，保证 720p/1080p 同样震撼！）
    const resScale = w / 1280;
    stampGlow(ctx, 0, 0, lerp(48, 138, collapseP) * resScale, '#9EFFDC', 0.92 * beamA, true);
    stampGlow(ctx, 0, 0, lerp(22, 58, collapseP) * resScale, '#FFFFFF', 0.96 * beamA, false);
    drawStarSpark(ctx, 0, 0, lerp(34, 152, collapseP) * resScale, '#FFFFFF', 0.98 * beamA, 0);
    ctx.restore();
  }

  ctx.restore();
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
    const dollyTotal = easeInOutCubic(clamp((t - 55.60) / 3.05, 0, 1));
    const dollyP = easeInOutCubic(clamp((t - 57.20) / 1.45, 0, 1));
    const optP = dollyTotal;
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

  // 59.40s 前由真实实验台示波器渲染；55.60–59.40s 推镜贴屏期间启用 WebGL1 硬件鱼眼 + 3D 透视 + 原生分辨率矢量线稿叠层！
  if (t < 59.40) {
    const fisheyeK = cam.fisheyeK || 0;
    const pYaw = cam.pYaw || 0;
    const pPitch = cam.pPitch || 0;
    const useOpticalPass = fisheyeK > 0.0008 || Math.abs(pYaw) > 0.0008 || Math.abs(pPitch) > 0.0008;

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

      // WebGL1 GPU 硬件双线性鱼眼 + 3D 透视重映射（< 1ms/帧，零卡顿、零纵横斜拉）
      const warpedCanvas = renderPerspectiveFisheyeToCanvas(cam, srcCam, w, h);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(warpedCanvas, 0, 0, w, h);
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

      // Pass 4: 59.25–59.40s 全屏突破边框 CRT 垂直偏转关闭转场（贯穿整个视口的炽白亮线 + 星核！）
      if (t >= 59.25) {
        renderFullScreenCrtShutoff(ctx, w, h, t, cam);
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

  // 59.40s – 66.65s (seamlessly continues through 72.75s in Act III): Broadcast-CRT degradation + recursive monitor pullback
  if (t >= 59.40) {
    renderChorus1CrtContinuity(ctx, state);
  }
}
