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
const TARGET_CRT_ZOOM = 2.38;

/**
 * 确定性摄影机轨迹计算：
 *   - 29.74s 与 Scene 1 中心翠绿单点 0 跳切
 *   - 31.15–44.5s 水平摆正实验台（左笔筒 + 中示波器 + 右高精度电流表），42s 假突破限幅弹回
 *   - 44.5–48.3s 轻移偏右令示波器 AC/DC 键与右侧高精度电流表同框联动 (46.68s 踩 "DC" 切换半波直流 -> RC 滤波)
 *   - 55.6–58.7s 加速推镜至 (bezelFocusX, bezelFocusY) 2.38x，让深黑边框与右排绿灯按钮稳居右缘，完美衔接 59.40s 新版示波器鱼眼实图！
 */
function computeScene2Camera(w, h, t) {
  const { crtWorldX, crtWorldY, bezelFocusX, bezelFocusY } = WORKBENCH_GEOM;
  const stageCx = w * 0.5;
  const stageCy = h * 0.5;

  const midFocusX = lerp(stageCx, crtWorldX, 0.38);
  const midFocusY = lerp(stageCy, crtWorldY, 0.38);

  const leanFocusX = lerp(stageCx, crtWorldX, 0.56);
  const leanFocusY = lerp(stageCy, crtWorldY, 0.56);

  const bounceFocusX = stageCx + 28;
  const bounceFocusY = stageCy + 2;

  // AC -> DC 阶段偏右取景：令示波器屏 + AC/DC 拨键 + 右侧高精度电流表共享核心舞台！
  const panelFocusX = stageCx + 148;
  const panelFocusY = stageCy + 4;

  const dizzyFocusX = stageCx - 38;
  const dizzyFocusY = stageCy - 2;

  const revFocusX = stageCx - 28;
  const revFocusY = stageCy + 10;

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

  // 2. 31.15–35.35s: 静谧深夜顶光定镜 + 极细微呼吸漂移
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

  // 3. 35.35–39.80s: 催眠式缓慢前推 (1.00x -> 1.16x)
  if (t < 39.80) {
    const p = smoothstep(35.35, 39.80, t);
    return {
      camFocusX: lerp(stageCx, midFocusX, p),
      camFocusY: lerp(stageCy, midFocusY, p),
      camZoom: lerp(1.0, 1.16, p),
      camRoll: 0.0,
      dollyP: 0,
    };
  }

  // 4. 39.80–43.25s: Stage 2B 轻度前倾靠近 CRT (1.16x -> 1.24x)，保持外框与自转旋钮清晰可见！
  if (t < 43.25) {
    const p = easeInOutCubic(smoothstep(39.80, 43.25, t));
    return {
      camFocusX: lerp(midFocusX, leanFocusX, p),
      camFocusY: lerp(midFocusY, leanFocusY, p),
      camZoom: lerp(1.16, 1.24, p),
      camRoll: lerp(0.0, -0.018, p),
      dollyP: 0,
    };
  }

  // 5. 43.25–44.51s: Stage 2B LIMITATIONS 限幅轨猛砸 -> 冲击微震并平滑弹回 (1.24x -> 1.06x)
  if (t < 44.51) {
    const p = easeInOutCubic(smoothstep(43.25, 44.51, t));
    const impactRecoil = Math.exp(-Math.pow((t - 43.31) / 0.09, 2));
    return {
      camFocusX: lerp(leanFocusX, bounceFocusX, p),
      camFocusY: lerp(leanFocusY, bounceFocusY, p) + Math.sin(t * 78.0) * 4.5 * impactRecoil,
      camZoom: lerp(1.24, 1.06, p) - impactRecoil * 0.025,
      camRoll: lerp(-0.018, 0.0, p),
      dollyP: 0,
    };
  }

  // 6. 44.51–48.30s: Stage 2C-1 右移取景，示波器屏幕 + AC/DC 键 + 右侧高精度电流表同框联动！
  if (t < 48.30) {
    const p = easeInOutCubic(smoothstep(44.51, 45.85, t));
    const settle = smoothstep(45.85, 48.30, t);
    return {
      camFocusX: lerp(bounceFocusX, panelFocusX, p) + Math.sin((t - 44.51) * 0.9) * 3.0 * settle,
      camFocusY: lerp(bounceFocusY, panelFocusY, p),
      camZoom: lerp(1.06, 1.12, smoothstep(44.51, 47.90, t)),
      camRoll: 0.0,
      dollyP: 0,
    };
  }

  // 7. 48.30–51.90s: Stage 2C-2 致盲磷光过驱 + 催眠荷兰角滚转 (±5.5°) + 鼓点呼吸推进 (1.12x -> 1.24x)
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
      camZoom: lerp(1.12, 1.24, p) + kickZoom,
      camRoll: dutchRoll,
      dollyP: 0,
    };
  }

  // 8. 51.90–55.60s: Stage 2C-3 逆向时基 A.D -> B.C 干脆切入微斜冷峻构图 (1.24x -> 1.26x)
  if (t < 55.60) {
    const snapP = easeInOutCubic(smoothstep(51.90, 52.35, t));
    const driftP = smoothstep(52.35, 55.60, t);
    return {
      camFocusX: lerp(dizzyFocusX, revFocusX, snapP) - driftP * 8,
      camFocusY: lerp(dizzyFocusY, revFocusY, snapP) + Math.sin((t - 51.90) * 1.1) * 2.8,
      camZoom: lerp(1.24, 1.26, driftP),
      camRoll: lerp(0.0, 0.048, snapP),
      dollyP: 0,
    };
  }

  // 9. 55.60–58.70s: Stage 2C-4 异色入侵 -> 推进贴近曲面 CRT 并保留右侧黑框与绿灯示波器按钮列 (1.26x -> 2.38x)
  if (t < 58.70) {
    const dollyTotal = easeInOutCubic(smoothstep(55.60, 58.70, t));
    const dollyP = easeInOutCubic(smoothstep(57.20, 58.70, t));
    return {
      camFocusX: lerp(revFocusX - 8, bezelFocusX, dollyTotal),
      camFocusY: lerp(revFocusY, bezelFocusY, dollyTotal),
      camZoom: lerp(1.26, TARGET_CRT_ZOOM, dollyTotal),
      camRoll: lerp(0.048, -0.055, dollyTotal),
      dollyP,
    };
  }

  // 10. 58.70–66.65s: 锁定曲面 CRT 与右侧按钮边框 (雪花屏 + 偏转白线塌缩 -> 59.40s 全彩鱼眼爆破硬切！)
  const microLean = smoothstep(58.70, 59.35, t);
  return {
    camFocusX: bezelFocusX,
    camFocusY: bezelFocusY,
    camZoom: lerp(TARGET_CRT_ZOOM, TARGET_CRT_ZOOM * 1.03, microLean),
    camRoll: lerp(-0.055, -0.072, microLean),
    dollyP: 1.0,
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

  // 59.40s 前由真实实验台示波器渲染 (含 58.94–59.39s 雪花屏与偏转白线塌缩)；59.40s 副歌重拍起由全彩鱼眼硬切炸屏接管！
  if (t < 59.48) {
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

  // 59.40s – 66.65s: 01:00 Chorus 1 偏转瞬开炸屏 + 消磁波纹 + RGB 三枪磁吸合拢 -> 全彩示波器鱼眼破壁凝视 + 前景逃逸星尘 + 66.55s 闪断
  if (t >= 59.40) {
    renderFisheyeCrtClimax(ctx, state);
  }
}
