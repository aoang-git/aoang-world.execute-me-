/**
 * V5.0 Scene 2 — Act II (`0x01 // CRT_MIRROR_URDF`, 29.74s – 44.51s)
 * 深夜孤寂实验台 × 全自动台式示波器 × 真实 XY 电子束与射频噪声 × 鱼眼 CRT 破壁凝视
 *
 * 严格编舞接力：
 *   - 29.74s: 无缝承接 Scene 1 (29.72s) 屏幕正中唯一翠绿磷光单点 -> 29.74–31.15s 镜头平滑拉远揭晓凌晨三点空荡实验台
 *   - 31.15–39.80s: 建筑师冷光台灯 + 漂浮微尘 + 无手自转旋钮 + 逐词演化 (points -> DIMENSION -> circle -> CIRCUMFERENCE -> sine wave -> TANGENTS)
 *   - 39.80–42.65s: 触发失锁 (UNLOCK 琥珀闪烁) + 镜头平滑推进贴近曲面玻璃 + 实时描绘 fisheye_crt_contours + RGB 三原色色散点燃
 *   - 42.65–44.51s: RGB 扫描线 1:1 收敛为鲜活彩色鱼眼 CRT 凝视 (LIMITATIONS) + 异色星瞳衍射芒 + 44.43s 水平偏转闪断切入 Act III
 */

import { clamp, easeInOutCubic, lerp, smoothstep } from '../../engine/math.js';
import { renderLonelyWorkbench, WORKBENCH_GEOM } from '../kit/lonelyWorkbench.js';
import { drawOscilloscopeScreen, renderFisheyeCrtClimax } from '../kit/xyOscilloscope.js';

const TARGET_CRT_ZOOM = 3.05;

/**
 * 确定性摄影机轨迹计算：保障 29.74s 与 Scene 1 中心单点 0 跳切，42.65s 与鱼眼实图 0.00px 严丝合缝对齐
 */
function computeScene2Camera(w, h, t) {
  const { crtWorldX, crtWorldY, scopeTilt } = WORKBENCH_GEOM;
  const stageCx = w * 0.5;
  const stageCy = h * 0.5;
  const midFocusX = lerp(stageCx, crtWorldX, 0.42);
  const midFocusY = lerp(stageCy, crtWorldY, 0.42);

  // 1. 29.74–31.15s: 从全屏中心翠绿单点平滑拉远揭晓整个深夜实验台
  if (t < 31.15) {
    const p = easeInOutCubic(smoothstep(29.74, 31.15, t));
    return {
      camFocusX: lerp(crtWorldX, stageCx, p),
      camFocusY: lerp(crtWorldY, stageCy, p),
      camZoom: lerp(TARGET_CRT_ZOOM, 1.0, p),
      camRoll: lerp(-scopeTilt, 0.0, p),
      dollyP: 0,
    };
  }

  // 2. 31.15–35.35s: 静谧深夜台灯定镜 + 极细微呼吸漂移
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

  // 3. 35.35–39.80s: 催眠式缓慢前推 (1.00x -> 1.18x)
  if (t < 39.80) {
    const p = smoothstep(35.35, 39.80, t);
    return {
      camFocusX: lerp(stageCx, midFocusX, p),
      camFocusY: lerp(stageCy, midFocusY, p),
      camZoom: lerp(1.0, 1.18, p),
      camRoll: lerp(0.0, -scopeTilt * 0.25, p),
      dollyP: 0,
    };
  }

  // 4. 39.80–42.65s: 加速推进贴紧曲面 CRT 玻璃并平滑滚转对齐，使轮廓与 1920x1080 鱼眼实图 1:1 重合
  const dollyTotal = easeInOutCubic(smoothstep(39.80, 42.65, t));
  const dollyP = easeInOutCubic(smoothstep(40.88, 42.65, t));
  return {
    camFocusX: lerp(midFocusX, crtWorldX, dollyTotal),
    camFocusY: lerp(midFocusY, crtWorldY, dollyTotal),
    camZoom: lerp(1.18, TARGET_CRT_ZOOM, dollyTotal),
    camRoll: lerp(-scopeTilt * 0.25, -scopeTilt, dollyTotal),
    dollyP,
  };
}

/**
 * 渲染 Act II / Scene 2 (29.74s – 44.51s)
 */
export function renderAct2CrtMirror(ctx, state) {
  const { w, h, t, beat } = state;

  const cam = computeScene2Camera(w, h, t);
  const warmSpill = smoothstep(42.0, 42.95, t);
  const beamPower = clamp(0.65 + (beat?.rms || 0.4) * 0.55 + (beat?.pulse || 0) * 0.25, 0.4, 1.25);

  // 43.22s 后全彩鱼眼实图已完全不透明覆盖视口，跳过底层被完全遮挡的桌面渲染以维持极速帧率
  if (t <= 43.25) {
    renderLonelyWorkbench(ctx, state, {
      camFocusX: cam.camFocusX,
      camFocusY: cam.camFocusY,
      camZoom: cam.camZoom,
      camRoll: cam.camRoll,
      warmSpill,
      beamPower,
      drawScreenContent: (screenCtx, rect) => {
        drawOscilloscopeScreen(screenCtx, rect, state, {
          dollyP: cam.dollyP,
          targetZoom: TARGET_CRT_ZOOM,
        });
      },
    });
  }

  // 42.60s – 44.51s: RGB 扫描线收敛 -> 全彩鲜活鱼眼 CRT 第四面墙破壁凝视 + 44.43s 水平闪断
  if (t >= 42.60) {
    renderFisheyeCrtClimax(ctx, state);
  }
}
