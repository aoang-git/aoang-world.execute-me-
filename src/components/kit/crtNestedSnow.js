/**
 * 59.40s – 72.85s Chorus 1 连续模拟 CRT 光学劣化 + 实体示波器透视递归退镜 + 雪花破壁过载引擎
 *
 * 物理分层架构（严格区分「屏内显像层」与「实体机身 / 全屏镜头层」）：
 *   1. Stage A (59.40 – 66.65s): 鱼眼近景示波器
 *      - 屏内层：原画 + 消磁涟漪 + 恢复 `-26.5°` 倾斜 H-Sync 微撕裂 + 恢复矢量磷光描边扫光 +
 *                WebGL1 广播级 CRT 光学降清（水平柔化、特丽珑 RGB 光栅、扫描线、高频 RF 热噪点）
 *      - 机身遮罩层：叠加 1:1 像素对齐的透明屏近景机身 (`crt_bezel_closeup_img`)，所有屏内特效严格锁在玻璃内，
 *                    右侧旋钮、BNC 接口与 RUN/STOP 绿灯零噪点污染！
 *      - 表层/前景层：异色双瞳 `✦` 衍射星芒、暖琥珀玻璃内缘反光、前景逃逸星尘（飘在玻璃前方）
 *   2. Stage B (66.65 – 72.10s): 真·透视单应矩阵 (Homography) + Ping-Pong FBO 递归套娃退镜
 *      - 使用实拍/精绘级完整机身透明屏 (`crt_bezel_nested_img`) 的精确 4 角点透视投影
 *      - 每一层递归都在玻璃屏内部独立叠加强化 CRT 劣化（RGB 光栅 -> 强曲率粗线黑白 + P3 琥珀一闪 ->
 *        VHS 追踪撕裂 + AC 滚屏暗带 + 屏内雪花爬升），而金属机壳、旋钮、绿灯与暗房桌面始终保持锐利真实！
 *      - 最外层退镜引入 `outerEnv = smoothstep(0, 0.22, frac)` 边界连续匹配，跨层 `1.0 / 2.0 / 3.0` 零跳变！
 *   3. Stage C (72.10 – 72.85s): 雪花破壁过载
 *      - 雪花冲破屏幕遮罩铺满全屏 16:9，机身融隐入 `#04040A` 暗底，无缝移交 `act34Embodiment.js` 的 24,000 颗雪花转星尘汇集！
 *
 * 全链路确定性：零 Math.random()，仅依赖时间 t 与确定性哈希，完全兼容 1080p / 4K 离屏逐帧渲染。
 */

import { PALETTE, rgba } from '../../engine/theme.js';
import { clamp, easeInOutCubic, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';

// ============================================================================
// 1. 精确标定的近景半框示波器屏口 4 角点（Canvas2D 顶左坐标系 [0..1]）
//    来自 Generated Image December 20, 2026 - 12_46AM.png (2781x1472 RGBA)
//    铺满 99.5% 玻璃开口，彻底消除内层周围黑洞！
// ============================================================================
const NESTED_SCREEN_QUAD_TOPDOWN = [
  [0.004, 0.015], // TL
  [0.875, 0.004], // TR
  [0.785, 0.895], // BR
  [0.018, 0.996], // BL
];

// 转换为 WebGL 底左坐标系 (y -> 1 - y)
const NESTED_SCREEN_QUAD_GL = NESTED_SCREEN_QUAD_TOPDOWN.map(([x, y]) => [x, 1.0 - y]);
const UNIT_QUAD_GL = [
  [0.0, 1.0], // TL
  [1.0, 1.0], // TR
  [1.0, 0.0], // BR
  [0.0, 0.0], // BL
];

// ============================================================================
// 2. 确定性 3x3 透视单应矩阵求解器（高斯消元 + 列主序输出给 WebGL uniformMatrix3fv）
// ============================================================================
function solveHomography3x3ColMajor(src4, dst4) {
  // 求解 8x8 线性方程组 A * h = b，令 h8 = 1.0
  const A = new Array(8);
  const b = new Float64Array(8);
  for (let i = 0; i < 4; i++) {
    const x = src4[i][0];
    const y = src4[i][1];
    const u = dst4[i][0];
    const v = dst4[i][1];
    A[i * 2] = new Float64Array([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b[i * 2] = u;
    A[i * 2 + 1] = new Float64Array([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b[i * 2 + 1] = v;
  }

  for (let col = 0; col < 8; col++) {
    let pivot = col;
    let maxVal = Math.abs(A[col][col]);
    for (let row = col + 1; row < 8; row++) {
      const v = Math.abs(A[row][col]);
      if (v > maxVal) {
        maxVal = v;
        pivot = row;
      }
    }
    if (pivot !== col) {
      const tmpRow = A[col];
      A[col] = A[pivot];
      A[pivot] = tmpRow;
      const tmpB = b[col];
      b[col] = b[pivot];
      b[pivot] = tmpB;
    }
    const diag = Math.abs(A[col][col]) < 1e-12 ? 1e-12 : A[col][col];
    for (let row = col + 1; row < 8; row++) {
      const f = A[row][col] / diag;
      if (f === 0) continue;
      for (let k = col; k < 8; k++) A[row][k] -= f * A[col][k];
      b[row] -= f * b[col];
    }
  }

  const h = new Float64Array(9);
  h[8] = 1.0;
  for (let row = 7; row >= 0; row--) {
    let s = b[row];
    for (let k = row + 1; k < 8; k++) s -= A[row][k] * h[k];
    const diag = Math.abs(A[row][row]) < 1e-12 ? 1e-12 : A[row][row];
    h[row] = s / diag;
  }

  // 转列主序 Float32Array 给 WebGL mat3
  return new Float32Array([
    h[0], h[3], h[6],
    h[1], h[4], h[7],
    h[2], h[5], h[8],
  ]);
}

const IDENTITY_MAT3 = new Float32Array([
  1, 0, 0,
  0, 1, 0,
  0, 0, 1,
]);

// H_out: 将嵌套机身图 UV (位于白屏内部) 逆映射回 [0..1]^2 屏内采样坐标
const NESTED_SCREEN_INV_MAT3 = solveHomography3x3ColMajor(NESTED_SCREEN_QUAD_GL, UNIT_QUAD_GL);

// ============================================================================
// 3. WebGL1 着色器源码（屏内 CRT 光学劣化 + 透视嵌套合成 + 最终镜头推拉/雪花破壁）
// ============================================================================
const FULLSCREEN_VS = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const CRT_COMPOSE_FS = `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uInnerTex;
  uniform sampler2D uBezelTex;
  uniform float uUseBezel;
  uniform float uBezelAlpha;
  uniform mat3 uScreenMat;

  uniform vec2 uRes;
  uniform float uTime;
  uniform float uTiltAngle;

  uniform float uCurvature;
  uniform float uSoftness;
  uniform float uGrilleStrength;
  uniform float uScanStrength;
  uniform float uScanLines;
  uniform float uVignette;
  uniform float uGlassSpec;
  uniform float uMonoMix;
  uniform float uAmberMix;
  uniform float uNoiseAmount;
  uniform float uSnowAmount;
  uniform float uVhsTear;
  uniform float uHumBar;
  uniform float uInterlace;
  uniform float uChromaSplit;
  uniform float uDegauss;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  vec2 barrelWarp(vec2 uv, float k) {
    vec2 cc = uv * 2.0 - 1.0;
    float r2 = dot(cc, cc);
    float bend = 1.0 + k * (0.20 * r2 + 0.09 * r2 * r2);
    return cc * bend * 0.5 + 0.5;
  }

  vec3 sampleBroadcastSoft(sampler2D tex, vec2 uv, vec2 texel, float soft, float chromaPx) {
    float cOff = chromaPx * texel.x;
    float hSpan = (0.75 + soft * 2.6) * texel.x;
    float vSpan = (0.25 + soft * 0.65) * texel.y;

    vec3 c0 = texture2D(tex, uv).rgb;
    vec3 cL = texture2D(tex, uv - vec2(hSpan, 0.0)).rgb;
    vec3 cR = texture2D(tex, uv + vec2(hSpan, 0.0)).rgb;
    vec3 cU = texture2D(tex, uv + vec2(0.0, vSpan)).rgb;
    vec3 cD = texture2D(tex, uv - vec2(0.0, vSpan)).rgb;
    vec3 blurred = c0 * 0.38 + (cL + cR) * 0.22 + (cU + cD) * 0.09;
    vec3 base = mix(c0, blurred, clamp(soft, 0.0, 1.0));

    if (chromaPx > 0.05) {
      float rS = texture2D(tex, uv + vec2(cOff, cOff * 0.22)).r;
      float bS = texture2D(tex, uv - vec2(cOff, cOff * 0.22)).b;
      base.r = mix(base.r, rS, 0.78);
      base.b = mix(base.b, bS, 0.78);
    }
    return base;
  }

  void main() {
    vec4 bez = vec4(0.0);
    float effBezelA = 0.0;
    vec2 sUv = vUv;

    if (uUseBezel > 0.5) {
      bez = texture2D(uBezelTex, vUv);
      effBezelA = bez.a * uBezelAlpha;
      if (effBezelA > 0.994) {
        gl_FragColor = vec4(bez.rgb, 1.0);
        return;
      }
      vec3 proj = uScreenMat * vec3(vUv, 1.0);
      sUv = proj.xy / max(0.0001, proj.z);
    }

    // 1. 屏内球面桶形曲率畸变
    vec2 uv = barrelWarp(sUv, uCurvature);

    // 2. 消磁线圈电磁波纹
    if (uDegauss > 0.005) {
      float rip = sin(uv.y * 16.0 - uTime * 36.0) * 0.015 * uDegauss * sin(clamp(uv.y, 0.0, 1.0) * 3.14159);
      uv.x += rip;
    }

    float tick = floor(uTime * 60.0);
    vec2 texel = 1.0 / max(uRes, vec2(1.0));

    // 3. 奇偶场隔行扫描微抖动
    float fieldParity = mod(tick, 2.0) * 2.0 - 1.0;
    uv.y += fieldParity * uInterlace * 0.85 * texel.y;

    // 4. VHS 磁头追踪撕裂 & 水平同步抖动（仅限屏内）
    float tearLineGlow = 0.0;
    if (uVhsTear > 0.01) {
      float rowBucket = floor(uv.y * 92.0);
      float r1 = hash11(rowBucket * 13.7 + tick * 0.73);
      float tearBand = step(1.0 - uVhsTear * 0.24, r1);
      float tearShift = (hash11(rowBucket * 29.1 + tick * 1.19) - 0.5) * 0.095 * uVhsTear * tearBand;

      float headY = fract(0.11 + uTime * 0.09);
      float headDist = abs(uv.y - headY);
      float headEnv = smoothstep(0.075, 0.0, headDist) * uVhsTear;
      float headJitter = (hash11(floor(uv.y * 210.0) + tick * 2.3) - 0.5) * 0.068 * headEnv;

      float fineRow = (hash11(floor(uv.y * 170.0) + tick * 3.1) - 0.5) * 0.012 * uVhsTear;

      uv.x += tearShift + headJitter + fineRow;
      tearLineGlow = clamp(tearBand * 0.42 + headEnv * 0.65, 0.0, 1.0) * uVhsTear;
    }

    // 屏幕外缘软黑边框（仅在强曲率嵌套下保护圆角边缘）
    float inEdge =
      smoothstep(-0.015, 0.012, uv.x) *
      smoothstep(1.015, 0.988, uv.x) *
      smoothstep(-0.015, 0.012, uv.y) *
      smoothstep(1.015, 0.988, uv.y);

    vec2 clampedUv = clamp(uv, vec2(0.001), vec2(0.999));

    // 5. 广播级水平柔化 + 三枪色散采样
    float chromaPx = uChromaSplit + uDegauss * 6.5 + tearLineGlow * 4.5;
    vec3 col = sampleBroadcastSoft(uInnerTex, clampedUv, texel, uSoftness, chromaPx);

    // 6. 黑白显像管 / P3 暖琥珀单色荧光转换
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 bwCol = vec3(pow(clamp(luma * 1.08, 0.0, 1.0), 0.94));
    col = mix(col, bwCol, clamp(uMonoMix, 0.0, 1.0));

    if (uAmberMix > 0.005) {
      float al = pow(clamp(luma * 1.18, 0.0, 1.0), 0.88);
      vec3 amberCol = vec3(al * 1.16, al * 0.56, al * 0.11);
      col = mix(col, amberCol, clamp(uAmberMix, 0.0, 1.0));
    }

    // 7. 倾斜或水平扫描线暗沟槽 + 特丽珑垂直 RGB 光栅
    float cA = cos(uTiltAngle);
    float sA = sin(uTiltAngle);
    vec2 centered = uv - 0.5;
    vec2 rotUv = vec2(centered.x * cA - centered.y * sA, centered.x * sA + centered.y * cA) + 0.5;

    float scanPhase = rotUv.y * uScanLines * 3.14159265;
    float scanWave = 0.5 + 0.5 * cos(scanPhase * 2.0);
    float scanMask = mix(1.0, 0.34 + 0.66 * pow(scanWave, 1.3), clamp(uScanStrength, 0.0, 1.0));
    col *= scanMask;

    if (uGrilleStrength > 0.005) {
      float pitch = max(2.2, uRes.x / 460.0);
      float pxX = rotUv.x * uRes.x;
      float triad = mod(pxX / pitch, 3.0);
      vec3 grille = vec3(
        smoothstep(0.0, 0.35, triad) * (1.0 - smoothstep(0.95, 1.25, triad)),
        smoothstep(0.95, 1.25, triad) * (1.0 - smoothstep(1.95, 2.25, triad)),
        smoothstep(1.95, 2.25, triad) * (1.0 - smoothstep(2.90, 3.05, triad))
      );
      grille = 0.44 + 0.86 * grille;
      col *= mix(vec3(1.0), grille, clamp(uGrilleStrength, 0.0, 1.0));
    }

    // 8. 50/60Hz 交流滚动暗带与激发亮带
    if (uHumBar > 0.005) {
      float humPos = fract(rotUv.y + uTime * 0.44);
      float darkBand = smoothstep(0.0, 0.17, humPos) * (1.0 - smoothstep(0.17, 0.38, humPos));
      float brightEdge = smoothstep(0.15, 0.18, humPos) * (1.0 - smoothstep(0.18, 0.22, humPos));
      col *= 1.0 - darkBand * 0.30 * uHumBar;
      col += vec3(0.10, 0.11, 0.13) * brightEdge * uHumBar;
    }

    // 9. 屏内 RF 射频热噪点 + 失谐雪花静电干扰
    vec2 grainCell = floor(uv * vec2(uRes.x * 0.52, uRes.y * 0.52));
    float n1 = hash12(grainCell + vec2(tick * 17.3, tick * 31.7));
    float n2 = hash12(grainCell * 0.5 + vec2(tick * 43.1, tick * 11.9));
    float rfGrain = (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.45;
    col += vec3(rfGrain) * uNoiseAmount * 0.65;

    if (uSnowAmount > 0.005) {
      float snowRaw = hash12(grainCell + vec2(tick * 59.7, tick * 83.3));
      float snowSpark = step(0.84, snowRaw) * 0.42 + snowRaw * 0.72;
      float streakRow = floor(uv.y * 230.0);
      float streak = step(0.955, hash11(streakRow + tick * 7.1)) * 0.42;
      vec3 snowCol = vec3(clamp(snowSpark + streak, 0.0, 1.0));
      snowCol *= mix(1.0, 0.68 + 0.32 * scanWave, 0.55);
      col = mix(col, snowCol, clamp(uSnowAmount, 0.0, 0.96));
    }

    if (tearLineGlow > 0.02) {
      float tearSpeck = hash12(vec2(floor(uv.x * 340.0), floor(uv.y * 190.0)) + tick);
      col += vec3(0.50, 0.56, 0.62) * tearLineGlow * step(0.52, tearSpeck) * 0.40;
    }

    // 10. 显像管内框暗角与凸面玻璃高光弧光
    vec2 vc = sUv * 2.0 - 1.0;
    float rLen = length(vc * vec2(1.0, 1.04));
    float vig = 1.0 - smoothstep(0.60, 1.40, rLen) * uVignette;
    col *= clamp(vig, 0.08, 1.0);

    if (uGlassSpec > 0.005) {
      float spec1 = exp(-dot(sUv - vec2(0.24, 0.78), sUv - vec2(0.24, 0.78)) * 7.0);
      float spec2 = exp(-dot(sUv - vec2(0.76, 0.84), sUv - vec2(0.76, 0.84)) * 12.0);
      col += vec3(0.88, 0.92, 1.0) * (spec1 * 0.11 + spec2 * 0.07) * uGlassSpec;
    }

    col *= inEdge;

    if (uUseBezel > 0.5) {
      // 透明屏实拍机身按 uBezelAlpha 平滑滑入覆盖在屏内 CRT 之上（消除跨层边角突然弹出！）
      col = mix(col, bez.rgb, effBezelA);
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

const CAM_FINAL_FS = `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uFrameTex;
  uniform sampler2D uBezelTex;
  uniform mat3 uCamMat;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uOuterBezelAlpha;
  uniform float uGlobalScan;
  uniform float uGlobalVhs;
  uniform float uGlobalSnow;
  uniform float uBreakoutSnow;
  uniform float uVoidFade;
  uniform float uFilmGrain;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  void main() {
    vec3 proj = uCamMat * vec3(vUv, 1.0);
    vec2 fUv = proj.xy / max(0.0001, proj.z);
    vec2 cUv = clamp(fUv, vec2(0.0005), vec2(0.9995));
    float inBounds =
      smoothstep(-0.004, 0.002, fUv.x) *
      smoothstep(1.004, 0.998, fUv.x) *
      smoothstep(-0.004, 0.002, fUv.y) *
      smoothstep(1.004, 0.998, fUv.y);

    float tick = floor(uTime * 60.0);
    // 实时判断当前像素是否位于最外层示波器「玻璃屏内」（1 = 屏内，0 = 外壳旋钮与绿灯）
    float outerBezA = texture2D(uBezelTex, cUv).a * uOuterBezelAlpha;
    float isScreen = clamp(1.0 - outerBezA, 0.0, 1.0);

    // 最外层连续时间驱动的轻微 VHS 屏内水平撕裂（不随跨层重置，彻底无跳变！）
    vec2 sampleUv = cUv;
    if (uGlobalVhs > 0.01 && isScreen > 0.05) {
      float rowB = floor(vUv.y * 88.0);
      float rTear = hash11(rowB * 17.3 + tick * 0.89);
      float tBand = step(1.0 - uGlobalVhs * 0.22, rTear);
      float tShift = (hash11(rowB * 31.7 + tick * 1.41) - 0.5) * 0.045 * uGlobalVhs * tBand * isScreen;
      sampleUv.x = clamp(sampleUv.x + tShift, 0.0005, 0.9995);
    }

    vec3 col = texture2D(uFrameTex, sampleUv).rgb * inBounds;

    // 连续时间驱动的最外层屏内 CRT 光学纹理（斜向扫描线 + 滚屏暗带 + 屏内雪花，跨层 0 亮度跳变！）
    if (isScreen > 0.01) {
      float cA = cos(-0.463);
      float sA = sin(-0.463);
      vec2 cc = vUv - 0.5;
      vec2 rUv = vec2(cc.x * cA - cc.y * sA, cc.x * sA + cc.y * cA) + 0.5;

      float scanW = 0.5 + 0.5 * cos(rUv.y * 235.0 * 6.2831853);
      col *= mix(1.0, 0.56 + 0.44 * scanW, uGlobalScan * isScreen);

      if (uGlobalVhs > 0.01) {
        float humPos = fract(rUv.y + uTime * 0.44);
        float darkBand = smoothstep(0.0, 0.16, humPos) * (1.0 - smoothstep(0.16, 0.36, humPos));
        col *= 1.0 - darkBand * 0.22 * uGlobalVhs * isScreen;
      }

      if (uGlobalSnow > 0.01) {
        vec2 sCell = floor(vUv * vec2(uRes.x * 0.54, uRes.y * 0.54));
        float sn = hash12(sCell + vec2(tick * 53.1, tick * 79.7));
        float sp = step(0.83, sn) * 0.42 + sn * 0.72;
        vec3 snCol = vec3(clamp(sp * (0.74 + 0.26 * scanW), 0.0, 1.0));
        col = mix(col, snCol, clamp(uGlobalSnow * isScreen, 0.0, 0.88));
      }
    }

    // 极克制摄影机底噪（仅 1.5% 质感呼吸，绝不破坏机身材质）
    if (uFilmGrain > 0.001) {
      float fg = hash12(floor(vUv * uRes * 0.75) + vec2(tick * 13.7, tick * 29.3)) - 0.5;
      col += vec3(fg) * uFilmGrain;
    }

    // Stage C (71.82s+): 雪花破壁过载 —— 冲破示波器玻璃边界炸满 16:9 全屏！
    if (uBreakoutSnow > 0.005) {
      vec2 gCell = floor(vUv * vec2(uRes.x * 0.56, uRes.y * 0.56));
      float sRaw = hash12(gCell + vec2(tick * 67.3, tick * 91.1));
      float sSpark = step(0.79, sRaw) * 0.50 + sRaw * 0.72;
      float rowH = floor(vUv.y * 250.0);
      float streak = step(0.925, hash11(rowH + tick * 5.7)) * 0.52;
      float scanW = 0.74 + 0.26 * cos(vUv.y * 250.0 * 6.2831853);
      vec3 snow = vec3(clamp((sSpark + streak) * scanW, 0.0, 1.0));
      // 破壁瞬间 72.24s 短促 RF 高压过载闪白，增强冲破屏幕的冲击力
      float rfPeak = exp(-pow((uTime - 72.24) / 0.075, 2.0)) * 0.28;
      snow = clamp(snow * vec3(0.97, 0.96, 1.04) + vec3(rfPeak), 0.0, 1.0);
      col = mix(col, snow, clamp(uBreakoutSnow, 0.0, 0.98));
    }

    // 72.32–72.72s 在 24,000 颗雪花星尘粒子原地就位后，平滑退入 #04040A 黑曜石虚空（零硬切！）
    vec3 voidCol = vec3(0.01568, 0.01568, 0.03922);
    col = mix(col, voidCol, clamp(uVoidFade, 0.0, 1.0));

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

// ============================================================================
// 4. 单例 WebGL1 渲染器 + 双缓冲 Ping-Pong FBO
// ============================================================================
let crtGlState = null;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function linkProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function createTexture(gl) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function createFbo(gl, w, h) {
  const tex = createTexture(gl);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fb, tex, w, h };
}

function ensureFboSize(gl, slot, w, h) {
  if (slot && slot.w === w && slot.h === h) return slot;
  if (slot) {
    gl.deleteFramebuffer(slot.fb);
    gl.deleteTexture(slot.tex);
  }
  return createFbo(gl, w, h);
}

function getCrtGlRenderer(w, h) {
  const rw = Math.max(2, Math.round(w));
  const rh = Math.max(2, Math.round(h));
  if (crtGlState) {
    if (crtGlState.failed) return null;
    if (crtGlState.canvas.width !== rw || crtGlState.canvas.height !== rh) {
      crtGlState.canvas.width = rw;
      crtGlState.canvas.height = rh;
      crtGlState.srcCanvas.width = rw;
      crtGlState.srcCanvas.height = rh;
      crtGlState.fboA = ensureFboSize(crtGlState.gl, crtGlState.fboA, rw, rh);
      crtGlState.fboB = ensureFboSize(crtGlState.gl, crtGlState.fboB, rw, rh);
    }
    return crtGlState;
  }

  if (typeof document === 'undefined') {
    crtGlState = { failed: true };
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = rw;
  canvas.height = rh;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = rw;
  srcCanvas.height = rh;
  const srcCtx = srcCanvas.getContext('2d');

  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
  });
  if (!gl) {
    crtGlState = { failed: true };
    return null;
  }

  const composeProg = linkProgram(gl, FULLSCREEN_VS, CRT_COMPOSE_FS);
  const camProg = linkProgram(gl, FULLSCREEN_VS, CAM_FINAL_FS);
  if (!composeProg || !camProg) {
    crtGlState = { failed: true };
    return null;
  }

  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  // 统一所有上传纹理与 FBO 为 WebGL 底左坐标 (FLIP_Y = true)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const srcTex = createTexture(gl);
  const bezelTex = createTexture(gl);
  // 初始化 1x1 全透明默认 bezelTex
  gl.bindTexture(gl.TEXTURE_2D, bezelTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

  const fboA = createFbo(gl, rw, rh);
  const fboB = createFbo(gl, rw, rh);

  const composeNames = [
    'uInnerTex', 'uBezelTex', 'uUseBezel', 'uBezelAlpha', 'uScreenMat',
    'uRes', 'uTime', 'uTiltAngle',
    'uCurvature', 'uSoftness', 'uGrilleStrength', 'uScanStrength', 'uScanLines',
    'uVignette', 'uGlassSpec', 'uMonoMix', 'uAmberMix', 'uNoiseAmount', 'uSnowAmount',
    'uVhsTear', 'uHumBar', 'uInterlace', 'uChromaSplit', 'uDegauss',
  ];
  const composeU = {};
  for (const n of composeNames) composeU[n] = gl.getUniformLocation(composeProg, n);

  const camNames = [
    'uFrameTex', 'uBezelTex', 'uCamMat', 'uRes', 'uTime',
    'uOuterBezelAlpha', 'uGlobalScan', 'uGlobalVhs', 'uGlobalSnow',
    'uBreakoutSnow', 'uVoidFade', 'uFilmGrain',
  ];
  const camU = {};
  for (const n of camNames) camU[n] = gl.getUniformLocation(camProg, n);

  crtGlState = {
    failed: false,
    canvas,
    srcCanvas,
    srcCtx,
    gl,
    composeProg,
    camProg,
    composeAttr: gl.getAttribLocation(composeProg, 'aPos'),
    camAttr: gl.getAttribLocation(camProg, 'aPos'),
    composeU,
    camU,
    vbo,
    srcTex,
    bezelTex,
    uploadedBezelImg: null,
    fboA,
    fboB,
  };
  return crtGlState;
}

function bindFullscreenQuad(gl, vbo, attrLoc) {
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.enableVertexAttribArray(attrLoc);
  gl.vertexAttribPointer(attrLoc, 2, gl.FLOAT, false, 0, 0);
}

function runComposePass(glState, targetFbo, innerTex, useBezel, params, w, h, t) {
  const { gl, composeProg, composeAttr, composeU, vbo, bezelTex } = glState;
  gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo ? targetFbo.fb : null);
  gl.viewport(0, 0, w, h);
  gl.useProgram(composeProg);
  bindFullscreenQuad(gl, vbo, composeAttr);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, innerTex);
  gl.uniform1i(composeU.uInnerTex, 0);

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, bezelTex);
  gl.uniform1i(composeU.uBezelTex, 1);

  gl.uniform1f(composeU.uUseBezel, useBezel ? 1.0 : 0.0);
  gl.uniform1f(composeU.uBezelAlpha, params.bezelAlpha ?? 1.0);
  gl.uniformMatrix3fv(composeU.uScreenMat, false, NESTED_SCREEN_INV_MAT3);
  gl.uniform2f(composeU.uRes, w, h);
  gl.uniform1f(composeU.uTime, t);
  gl.uniform1f(composeU.uTiltAngle, params.tiltAngle ?? 0.0);

  gl.uniform1f(composeU.uCurvature, params.curvature ?? 0.0);
  gl.uniform1f(composeU.uSoftness, params.softness ?? 0.0);
  gl.uniform1f(composeU.uGrilleStrength, params.grilleStrength ?? 0.0);
  gl.uniform1f(composeU.uScanStrength, params.scanStrength ?? 0.0);
  gl.uniform1f(composeU.uScanLines, params.scanLines ?? 320.0);
  gl.uniform1f(composeU.uVignette, params.vignette ?? 0.0);
  gl.uniform1f(composeU.uGlassSpec, params.glassSpec ?? 0.0);
  gl.uniform1f(composeU.uMonoMix, params.monoMix ?? 0.0);
  gl.uniform1f(composeU.uAmberMix, params.amberMix ?? 0.0);
  gl.uniform1f(composeU.uNoiseAmount, params.noiseAmount ?? 0.0);
  gl.uniform1f(composeU.uSnowAmount, params.snowAmount ?? 0.0);
  gl.uniform1f(composeU.uVhsTear, params.vhsTear ?? 0.0);
  gl.uniform1f(composeU.uHumBar, params.humBar ?? 0.0);
  gl.uniform1f(composeU.uInterlace, params.interlace ?? 0.0);
  gl.uniform1f(composeU.uChromaSplit, params.chromaSplit ?? 0.0);
  gl.uniform1f(composeU.uDegauss, params.degauss ?? 0.0);

  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

function runCamFinalPass(
  glState,
  frameTex,
  camMat3,
  w,
  h,
  t,
  breakoutSnow,
  voidFade,
  filmGrain,
  outerBezelAlpha = 0.0,
  globalScan = 0.0,
  globalVhs = 0.0,
  globalSnow = 0.0
) {
  const { gl, camProg, camAttr, camU, vbo, bezelTex } = glState;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.useProgram(camProg);
  bindFullscreenQuad(gl, vbo, camAttr);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, frameTex);
  gl.uniform1i(camU.uFrameTex, 0);

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, bezelTex);
  gl.uniform1i(camU.uBezelTex, 1);

  gl.uniformMatrix3fv(camU.uCamMat, false, camMat3);
  gl.uniform2f(camU.uRes, w, h);
  gl.uniform1f(camU.uTime, t);
  gl.uniform1f(camU.uOuterBezelAlpha, outerBezelAlpha);
  gl.uniform1f(camU.uGlobalScan, globalScan);
  gl.uniform1f(camU.uGlobalVhs, globalVhs);
  gl.uniform1f(camU.uGlobalSnow, globalSnow);
  gl.uniform1f(camU.uBreakoutSnow, breakoutSnow);
  gl.uniform1f(camU.uVoidFade, voidFade);
  gl.uniform1f(camU.uFilmGrain, filmGrain);

  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

// ============================================================================
// 5. 节奏、运镜与劣化曲线
// ============================================================================
function rfNoise(t, freq = 24, seed = 7711) {
  const tick = Math.floor(t * freq);
  return hash1D(tick, seed) * 2 - 1;
}

function computeChorus1Kick(t) {
  const hits = [
    [59.40, 1.15, 0.13],
    [59.85, 0.92, 0.12],
    [60.32, 0.65, 0.11],
    [61.25, 0.95, 0.12],
    [62.17, 1.12, 0.13],
    [63.10, 0.85, 0.12],
    [64.02, 0.88, 0.12],
    [64.95, 0.92, 0.12],
    [65.87, 1.25, 0.15],
    [66.79, 1.05, 0.13],
    [67.71, 0.88, 0.12],
    [68.64, 1.02, 0.13],
    [69.56, 0.95, 0.12],
    [70.48, 1.12, 0.13],
    [71.40, 1.18, 0.13],
    [72.12, 1.32, 0.15],
  ];
  let sum = 0;
  for (let i = 0; i < hits.length; i++) {
    const [ht, amp, w] = hits[i];
    const d = (t - ht) / w;
    if (d > -3.5 && d < 3.5) sum += Math.exp(-d * d) * amp;
  }
  return sum;
}

/**
 * 66.65 – 72.10s 非对称变速递归退镜深度 d ∈ [0.0, 3.18]
 *   - 66.65s 起平滑离屏（d = 0.000 严格无缝承接 Stage A）
 *   - 每跨过 1.0 / 2.0 / 3.0，镜头连续拉出新一层真实示波器机身与暗房桌面
 */
function computePullbackDepth(t) {
  if (t <= 66.65) return 0;
  const u = clamp((t - 66.65) / 5.30, 0, 1);
  // 非对称变速退镜：起步柔和离屏 -> 中段加速纵深套娃 -> 末段在雪花破壁前拉足空间感
  const eased = Math.pow(u, 1.18) * (1 - 0.08 * Math.pow(u, 2.6));
  const breath = Math.sin(u * Math.PI * 3.0) * 0.024 * smoothstep(0.05, 0.28, u) * (1 - smoothstep(0.88, 1.0, u));
  return clamp(eased * 3.45 + breath, 0, 3.50);
}

/**
 * 屏内 CRT 光学参数曲线（按阶段平滑阶梯劣化）
 */
function computeStage1CrtParams(t, kick, degaussEnv) {
  const dt = Math.max(0, t - 59.40);
  const settle = smoothstep(59.40, 59.85, t);
  const prePull = smoothstep(65.60, 66.65, t);
  return {
    tiltAngle: -0.463, // 与 59s 示波器 -26.5° 倾角一致
    curvature: lerp(0.04, 0.075, prePull) + kick * 0.012,
    softness: lerp(0.46, 0.58, settle) + prePull * 0.08,
    grilleStrength: lerp(0.24, 0.34, settle) + prePull * 0.08,
    scanStrength: lerp(0.32, 0.44, settle) + prePull * 0.06,
    scanLines: lerp(355, 315, settle) - prePull * 25,
    vignette: 0.24 + prePull * 0.08,
    glassSpec: 0.24,
    monoMix: 0.0,
    amberMix: 0.0,
    noiseAmount: lerp(0.11, 0.16, settle) + kick * 0.045,
    snowAmount: 0.0,
    vhsTear: clamp(Math.max(0, kick - 0.78) * 0.22 + prePull * 0.08, 0, 0.28),
    humBar: 0.14 + 0.06 * Math.sin(dt * 1.4),
    interlace: 0.28 + kick * 0.18,
    chromaSplit: 0.85 + kick * 1.15 + prePull * 0.55,
    degauss: degaussEnv,
  };
}

function computeNestedLayerCrtParams(t, kick, layerLevel, outerEnv, bezelAlpha) {
  // 4 阶递进劣化：最外层增量全部由 outerEnv 从 0 平滑起坡（保证跨层 0 亮度/对比度跳变！），
  // 实时外屏 CRT 扫描线/VHS/雪花由 CAM_FINAL_FS 连续时间层持续驱动。
  const pRgb = smoothstep(66.65, 68.30, t);
  const pBwIn = smoothstep(68.30, 68.85, t);
  const pBwOut = smoothstep(70.12, 70.62, t);
  const pAmber = smoothstep(69.25, 69.34, t) * (1 - smoothstep(69.50, 69.64, t));
  const pVhs = smoothstep(70.05, 71.05, t);
  const pSnowIn = smoothstep(70.50, 71.95, t);

  const monoMix = clamp(pBwIn * (1 - pBwOut * 0.62) * (1 - pAmber * 0.85), 0, 0.92);
  const depthBoost = clamp(layerLevel * 0.05, 0, 0.18);

  return {
    bezelAlpha,
    tiltAngle: -0.463, // 与 12_46AM.png 的 -26.5° 示波器倾角严格对齐
    curvature: (0.11 + pRgb * 0.16 + pBwIn * 0.14 + depthBoost * 0.20) * outerEnv,
    softness: (0.24 + pRgb * 0.20 + pVhs * 0.14) * outerEnv,
    grilleStrength: (0.22 + pRgb * 0.22 - monoMix * 0.14) * outerEnv,
    scanStrength: (0.26 + pRgb * 0.20 + pBwIn * 0.10) * outerEnv,
    scanLines: lerp(295, 175, clamp(pRgb * 0.5 + pBwIn * 0.5, 0, 1)),
    vignette: (0.20 + pRgb * 0.14 + pBwIn * 0.10) * outerEnv,
    glassSpec: (0.22 + pRgb * 0.08) * outerEnv,
    monoMix: monoMix * outerEnv,
    amberMix: pAmber * 0.86 * outerEnv,
    noiseAmount: (0.10 + pRgb * 0.12 + pVhs * 0.20 + kick * 0.04) * outerEnv,
    snowAmount: clamp(pSnowIn * 0.72 * outerEnv, 0, 0.76),
    vhsTear: clamp((pVhs * 0.54 + Math.max(0, kick - 0.80) * 0.16) * outerEnv, 0, 0.70),
    humBar: (0.14 + pVhs * 0.46) * outerEnv,
    interlace: (0.22 + pVhs * 0.36 + kick * 0.12) * outerEnv,
    chromaSplit: (0.75 + pRgb * 0.95 + pVhs * 1.30 + kick * 0.75) * outerEnv,
    degauss: 0.0,
  };
}

// ============================================================================
// 6. 恢复原版 59.40–66.65s 屏内核心细节：倾斜 H-Sync 微撕裂 + 矢量磷光描边扫过
// ============================================================================
function drawClimaxTiltedMicroTear(ctx, img, drawX, drawY, drawW, drawH, w, h, t, shutoffRoll) {
  const wins = [
    { t0: 60.28, t1: 60.38, count: 3, maxShift: 18 },
    { t0: 61.22, t1: 61.34, count: 4, maxShift: 26 },
    { t0: 62.14, t1: 62.27, count: 5, maxShift: 32 },
    { t0: 63.98, t1: 64.10, count: 4, maxShift: 24 },
    { t0: 65.84, t1: 66.04, count: 5, maxShift: 34 },
  ];
  let active = null;
  let env = 0;
  for (const win of wins) {
    if (t >= win.t0 && t <= win.t1) {
      const u = (t - win.t0) / (win.t1 - win.t0);
      active = win;
      env = Math.sin(u * Math.PI);
      break;
    }
  }
  if (!active || env < 0.08) return;

  const tick = Math.floor(t * 60);
  const diag = Math.hypot(w, h) * 1.25;
  const cosR = Math.cos(shutoffRoll);
  const sinR = Math.sin(shutoffRoll);

  for (let i = 0; i < active.count; i++) {
    const bandY = (hash1D(tick * 31 + i * 19, 9403) - 0.5) * h * 0.90;
    const bandH = (10 + hash1D(tick * 17 + i * 29, 9419) * 22) * (h / 720);
    const dir = hash1D(tick * 23 + i * 11, 9431) > 0.5 ? 1 : -1;
    const shift = dir * (0.4 + 0.6 * hash1D(tick * 41 + i * 7, 9439)) * active.maxShift * env * (w / 1280);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(shutoffRoll);
    ctx.beginPath();
    ctx.rect(-diag * 0.5, bandY - bandH * 0.5, diag, bandH);
    ctx.clip();
    ctx.rotate(-shutoffRoll);
    ctx.translate(-w * 0.5, -h * 0.5);

    ctx.globalAlpha = 0.98;
    ctx.drawImage(img, drawX + shift * cosR, drawY + shift * sinR, drawW, drawH);
    ctx.restore();

    if (i < 2) {
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(shutoffRoll);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(i === 0 ? '#9EFFDC' : '#FF7EB8', 0.34 * env);
      ctx.fillRect(-diag * 0.5, bandY - bandH * 0.5, diag, 1.4 * (h / 720));
      ctx.restore();
    }
  }
}

function drawClimaxVectorGhostSweep(ctx, contours, drawX, drawY, drawW, drawH, w, h, t, shutoffRoll, burstOpen) {
  if (!contours || !Array.isArray(contours.strokes) || burstOpen < 0.5) return;
  const sweeps = [
    { t0: 60.26, t1: 60.78, dir: 1, halo: '#16C85E', body: '#52FFA8', core: '#ECFFF6', peakA: 0.62 },
    { t0: 61.18, t1: 61.74, dir: 1, halo: '#16C85E', body: '#52FFA8', core: '#ECFFF6', peakA: 0.78 },
    { t0: 62.12, t1: 62.70, dir: -1, halo: '#E83294', body: '#FF70BA', core: '#FFF3D4', peakA: 0.74 },
    { t0: 63.95, t1: 64.52, dir: 1, halo: '#24D8E8', body: '#7AF6FF', core: '#F2FFFF', peakA: 0.68 },
    { t0: 65.80, t1: 66.38, dir: 1, halo: '#22D874', body: '#7CFFC0', core: '#FFFFFF', peakA: 0.84 },
    // 退镜初段保留一记余韵扫描，让里层画面在递归时依然鲜活
    { t0: 67.65, t1: 68.25, dir: -1, halo: '#E83294', body: '#FF70BA', core: '#FFF3D4', peakA: 0.66 },
  ];
  let sw = null;
  let u = 0;
  for (const s of sweeps) {
    if (t >= s.t0 && t <= s.t1) {
      sw = s;
      u = (t - s.t0) / (s.t1 - s.t0);
      break;
    }
  }
  if (!sw) return;

  const env = Math.sin(u * Math.PI) * burstOpen;
  if (env < 0.02) return;

  const diag = Math.hypot(w, h) * 1.25;
  const bandW = w * 0.28;
  const pos = sw.dir > 0 ? lerp(-w * 0.62, w * 0.62, u) : lerp(w * 0.62, -w * 0.62, u);
  const resScale = w / 1280;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(shutoffRoll + Math.PI * 0.14);
  ctx.beginPath();
  ctx.rect(pos - bandW * 0.5, -diag * 0.5, bandW, diag);
  ctx.clip();
  ctx.rotate(-(shutoffRoll + Math.PI * 0.14));
  ctx.translate(-w * 0.5, -h * 0.5);

  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawPass = (col, lw, a) => {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i < contours.strokes.length; i++) {
      const pts = contours.strokes[i].pts;
      if (!pts || pts.length < 2) continue;
      ctx.moveTo(drawX + pts[0][0] * drawW, drawY + pts[0][1] * drawH);
      for (let k = 1; k < pts.length; k++) {
        ctx.lineTo(drawX + pts[k][0] * drawW, drawY + pts[k][1] * drawH);
      }
    }
    ctx.stroke();
  };

  const effA = sw.peakA * env;
  drawPass(sw.halo, 5.4 * resScale, 0.34 * effA);
  drawPass(sw.body, 1.95 * resScale, 0.82 * effA);
  drawPass(sw.core, 0.90 * resScale, 0.76 * effA);
  ctx.restore();
}

// ============================================================================
// 7. 屏内底图构建（供 Stage A 与 Stage B 里层实时复用）
// ============================================================================
function buildStage1ScreenSource(dstCtx, w, h, t, img, contours, kick, dt, degaussEnv, burstOpen) {
  const shutoffRoll = -0.463;
  const pushP = easeInOutCubic(clamp(dt / 2.80, 0, 1));
  const easeBackP = easeInOutCubic(clamp((t - 62.20) / 4.20, 0, 1));
  const hvSagBoost = Math.exp(-dt / 0.11) * 0.048;
  const baseBreath = lerp(1.0, 1.055, pushP) - easeBackP * 0.032;
  const vHoldTremor = smoothstep(65.82, 66.10, t) * (1 - smoothstep(66.15, 66.65, t)) * Math.sin(t * 58.0) * 3.0 * (h / 720);
  const liveScale = baseBreath + hvSagBoost + kick * 0.0085 + Math.sin(dt * 1.65) * 0.0055 * pushP;
  const swayX = (Math.sin(dt * 1.35) * 5.0 * pushP + rfNoise(t, 11, 8801) * kick * 2.0) * (w / 1280);
  const swayY = (Math.cos(dt * 1.05) * 3.2 * pushP + rfNoise(t, 29, 8807) * kick * 1.6) * (h / 720) + vHoldTremor;

  const aspect = img ? img.naturalWidth / Math.max(1, img.naturalHeight) : contours?.aspect || 1024 / 542;
  const baseH = h;
  const baseW = baseH * aspect;
  const drawW = baseW * liveScale;
  const drawH = baseH * liveScale;
  const drawX = (w - drawW) * 0.5 + swayX;
  const drawY = (h - drawH) * 0.5 + swayY;

  dstCtx.save();
  dstCtx.fillStyle = '#04040A';
  dstCtx.fillRect(0, 0, w, h);

  if (img) {
    dstCtx.imageSmoothingEnabled = true;
    dstCtx.imageSmoothingQuality = 'high';
    dstCtx.drawImage(img, drawX, drawY, drawW, drawH);

    // 1) 恢复原版重拍 -26.5° 倾斜 H-Sync 微撕裂（在屏内层执行，绝不污染外壳！）
    drawClimaxTiltedMicroTear(dstCtx, img, drawX, drawY, drawW, drawH, w, h, t, shutoffRoll);

    // 2) 59.40–59.62s RGB 三枪磁吸收敛 + 重拍径向微散
    const convergeP = easeOutCubic(clamp(dt / 0.22, 0, 1));
    const snapOff = (1 - convergeP) * 14.0 * (w / 1280);
    const kickRadial = Math.max(0, kick - 0.58) * 0.013;
    if (snapOff > 0.35 || kickRadial > 0.0012) {
      const fAlpha = clamp((1 - convergeP) * 0.25 + Math.max(0, kick - 0.58) * 0.15, 0, 0.28);
      dstCtx.save();
      dstCtx.globalCompositeOperation = 'lighter';
      dstCtx.globalAlpha = fAlpha;
      const ow = drawW * (1 + kickRadial);
      const oh = drawH * (1 + kickRadial);
      const iw = drawW * (1 - kickRadial);
      const ih = drawH * (1 - kickRadial);
      dstCtx.drawImage(img, drawX + (drawW - ow) * 0.5 - snapOff, drawY + (drawH - oh) * 0.5 - snapOff * 0.35, ow, oh);
      dstCtx.drawImage(img, drawX + (drawW - iw) * 0.5 + snapOff, drawY + (drawH - ih) * 0.5 + snapOff * 0.35, iw, ih);
      dstCtx.restore();
    }
  }

  // 3) 恢复原版轮廓矢量磷光扫光幽灵（仅在屏内点亮发丝与星瞳轮廓！）
  drawClimaxVectorGhostSweep(dstCtx, contours, drawX, drawY, drawW, drawH, w, h, t, shutoffRoll, burstOpen);

  // 4) 极克制屏内 10x8 视差示波器内刻线（59.40–66.65s 衔接前半段示波器语言）
  const gratAlpha = 0.048 * burstOpen * (1 - smoothstep(66.50, 67.10, t));
  if (gratAlpha > 0.004) {
    dstCtx.save();
    dstCtx.translate(w * 0.5, h * 0.5);
    dstCtx.rotate(shutoffRoll);
    const pxOff = -swayX * 0.42;
    const pyOff = -swayY * 0.42;
    const gw = w * 0.86;
    const gh = h * 0.94;
    const gx0 = -gw * 0.5 + pxOff;
    const gy0 = -gh * 0.5 + pyOff;
    dstCtx.strokeStyle = rgba('#78F5B4', gratAlpha);
    dstCtx.lineWidth = Math.max(0.8, 0.9 * (w / 1280));
    dstCtx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const lx = gx0 + (i / 10) * gw;
      dstCtx.moveTo(lx, gy0);
      dstCtx.lineTo(lx, gy0 + gh);
    }
    for (let j = 0; j <= 8; j++) {
      const ly = gy0 + (j / 8) * gh;
      dstCtx.moveTo(gx0, ly);
      dstCtx.lineTo(gx0 + gw, ly);
    }
    dstCtx.stroke();
    dstCtx.restore();
  }

  dstCtx.restore();
  return { drawX, drawY, drawW, drawH, swayX, swayY };
}

/**
 * 玻璃表层光学 + 异色双瞳 ✦ 星芒 + 前景逃逸星尘（绘制于近景实体机身之上）
 */
function drawStage1SurfaceAndForeground(ctx, w, h, t, dt, beat, geom, contours, kick, burstOpen) {
  const resScale = w / 1280;
  const feat = contours?.features || {
    leftEye: { nx: 0.3902, ny: 0.6845 },
    rightEye: { nx: 0.5963, ny: 0.4145 },
    starClip: { nx: 0.6447, ny: 0.0571 },
  };
  const eyeFade = 1 - smoothstep(69.2, 70.6, t);
  const eyeFlarePower = burstOpen * eyeFade * (0.64 + (beat?.mid || 0.3) * 0.32 + kick * 0.48);
  if (eyeFlarePower > 0.02) {
    const lx = geom.drawX + feat.leftEye.nx * geom.drawW;
    const ly = geom.drawY + feat.leftEye.ny * geom.drawH;
    const rx = geom.drawX + feat.rightEye.nx * geom.drawW;
    const ry = geom.drawY + feat.rightEye.ny * geom.drawH;
    const sx = geom.drawX + feat.starClip.nx * geom.drawW;
    const sy = geom.drawY + feat.starClip.ny * geom.drawH;
    const rotWobble = Math.sin(t * 2.2) * 0.09;
    drawStarSpark(ctx, lx, ly, (42 + kick * 24 + (beat?.mid || 0) * 12) * resScale, PALETTE.eyeMagenta, 0.84 * eyeFlarePower, 0.14 + rotWobble);
    drawStarSpark(ctx, rx, ry, (44 + kick * 26 + (beat?.mid || 0) * 12) * resScale, PALETTE.eyeGold, 0.86 * eyeFlarePower, -0.10 - rotWobble);
    drawStarSpark(ctx, sx, sy, (24 + kick * 14) * resScale, '#DCEEFF', 0.64 * eyeFlarePower, 0.22);
  }

  // 暖琥珀/玫红凸面玻璃边晕 + 59.40s 爆彩高压脉冲
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warmBreath = (0.76 + 0.24 * Math.sin(dt * 2.1) + kick * 0.20) * burstOpen * eyeFade;
  if (warmBreath > 0.02) {
    const glassArc = ctx.createRadialGradient(w * 0.80, h * 0.12, 16 * resScale, w * 0.76, h * 0.18, w * 0.30);
    glassArc.addColorStop(0.0, rgba('#FFE5BF', 0.13 * warmBreath));
    glassArc.addColorStop(0.45, rgba('#FF8EB8', 0.05 * warmBreath));
    glassArc.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glassArc;
    ctx.fillRect(0, 0, w, h);
  }
  const dropFlash = Math.exp(-Math.pow(dt / 0.10, 2));
  if (dropFlash > 0.02) {
    const fGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40 * resScale, w * 0.5, h * 0.5, w * 0.68);
    fGrad.addColorStop(0.0, rgba('#FFF6E8', 0.20 * dropFlash));
    fGrad.addColorStop(0.5, rgba('#FF7EB8', 0.11 * dropFlash));
    fGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fGrad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 62.20–66.90s 少量前景逃逸星尘（飘浮于曲面玻璃前方）
  const dustEnv = smoothstep(62.20, 63.35, t) * (1 - smoothstep(66.55, 67.35, t));
  if (dustEnv > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const colors = ['#D6C4FF', '#9EFFDC', '#FF7EB8', '#FFD978'];
    for (let i = 0; i < 64; i++) {
      const seed = 4100 + i * 37;
      const sx0 = hash1D(seed, 11) * w;
      const sy0 = hash1D(seed, 23) * h;
      const speed = 16 + hash1D(seed, 31) * 44;
      const phase = (t - 62.20) * (0.32 + hash1D(seed, 47) * 0.45);
      const px = (sx0 + Math.sin(phase * 1.4 + i) * 28 * resScale + phase * speed * 0.22 * resScale + w) % w;
      const py = (sy0 - phase * speed * 0.62 * resScale + h * 4) % h;
      const r = (1.1 + hash1D(seed, 59) * 2.4) * resScale;
      const tw = 0.45 + 0.55 * Math.sin(t * (2.6 + (i % 5) * 0.6) + i);
      ctx.fillStyle = rgba(colors[i % colors.length], 0.36 * dustEnv * tw);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ============================================================================
// 8. 摄像头连续拉远单应矩阵（frac = 0 满屏贴合屏口 Q，frac = 1 展示完整 16:9 机身）
// ============================================================================
function buildPullbackCameraMat3(frac, t, kick) {
  // 感知等速指数缩放曲线，避免线性拉远前快后慢
  const p = (Math.pow(2.15, clamp(frac, 0, 1)) - 1.0) / 1.15;

  // 轻微有机呼吸漂移与微滚转（严格在安全余量内，不露黑边）
  const driftEnv = smoothstep(0.08, 0.35, frac) * (1 - smoothstep(0.88, 1.0, frac));
  const dx = (Math.sin(t * 1.32) * 0.0065 + rfNoise(t, 14, 9201) * kick * 0.0022) * driftEnv;
  const dy = (Math.cos(t * 1.08) * 0.0050 + rfNoise(t, 17, 9209) * kick * 0.0018) * driftEnv;

  const viewQuad = [
    [lerp(NESTED_SCREEN_QUAD_GL[0][0], 0.0, p) + dx, lerp(NESTED_SCREEN_QUAD_GL[0][1], 1.0, p) + dy],
    [lerp(NESTED_SCREEN_QUAD_GL[1][0], 1.0, p) + dx, lerp(NESTED_SCREEN_QUAD_GL[1][1], 1.0, p) + dy],
    [lerp(NESTED_SCREEN_QUAD_GL[2][0], 1.0, p) + dx, lerp(NESTED_SCREEN_QUAD_GL[2][1], 0.0, p) + dy],
    [lerp(NESTED_SCREEN_QUAD_GL[3][0], 0.0, p) + dx, lerp(NESTED_SCREEN_QUAD_GL[3][1], 0.0, p) + dy],
  ];

  // 将输出 UV (UNIT_QUAD_GL) 映射到当前可见视口四边形 viewQuad
  return solveHomography3x3ColMajor(UNIT_QUAD_GL, viewQuad);
}

// ============================================================================
// 9. 兼容导出：活动视口估算矩形（供外部需要时查询）
// ============================================================================
export function getActiveCrtViewportRect(w, h, t) {
  if (t <= 66.65) return { x: 0, y: 0, w, h, depth: 0 };
  const depth = computePullbackDepth(t);
  const scale = Math.pow(0.62, Math.min(depth, 2.5));
  const vw = w * scale;
  const vh = h * scale;
  return { x: (w - vw) * 0.5, y: (h - vh) * 0.5, w: vw, h: vh, depth };
}

// ============================================================================
// 10. 主渲染入口：59.40s – 72.85s 完整连贯镜头
// ============================================================================
export function renderChorus1CrtContinuity(ctx, state) {
  const { w, h, t, beat, assets } = state;
  if (t < 59.40 || t > 72.88) return;

  const img = assets?.gemini_fisheye_crt_img || null;
  const contours = assets?.fisheye_crt_contours || null;
  const closeupBezel = assets?.crt_bezel_closeup_img || null;
  const nestedBezel = assets?.crt_bezel_nested_img || null;

  const dt = Math.max(0, t - 59.40);
  const shutoffRoll = -0.463;
  const burstOpen = easeOutCubic(clamp(dt / 0.085, 0, 1));
  const degaussEnv = dt < 0.36 ? Math.exp(-dt / 0.095) : 0;
  const kick = computeChorus1Kick(t);
  const resScale = w / 1280;

  const glState = getCrtGlRenderer(w, h);
  if (!glState) {
    // 极端无 WebGL 环境保底
    ctx.save();
    ctx.fillStyle = '#04040A';
    ctx.fillRect(0, 0, w, h);
    if (img) ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
    return;
  }

  const { gl, srcCanvas, srcCtx, srcTex, bezelTex, fboA, fboB } = glState;

  // 若嵌套实拍机身已加载且尚未上传到 GPU，上传一次即可永久复用
  if (nestedBezel && glState.uploadedBezelImg !== nestedBezel) {
    gl.bindTexture(gl.TEXTURE_2D, bezelTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nestedBezel);
    glState.uploadedBezelImg = nestedBezel;
  }

  // Step 1: 在离屏 srcCanvas 绘制「屏内原始内容」（原画 + 恢复倾斜微撕裂 + 恢复矢量描边扫过 + 示波器内刻线）
  const geom = buildStage1ScreenSource(srcCtx, w, h, t, img, contours, kick, dt, degaussEnv, burstOpen);

  // 上传屏内底图到 GPU srcTex
  gl.bindTexture(gl.TEXTURE_2D, srcTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);

  // Step 2: 在 GPU 上对屏内底图跑广播级 CRT 光学劣化（输出到主画布或 fboA）
  const stage1Params = computeStage1CrtParams(t, kick, degaussEnv);

  if (t <= 66.65 || !nestedBezel) {
    // ---------------- STAGE A (59.40 – 66.65s): 精确遮罩鱼眼近景示波器 ----------------
    runComposePass(glState, null, srcTex, false, stage1Params, w, h, t);

    ctx.save();
    const isBurstClipping = burstOpen < 0.999;
    if (isBurstClipping) {
      ctx.fillStyle = '#030507';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      const diag = Math.hypot(w, h) * 1.25;
      const openH = Math.max(4, diag * burstOpen);
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(shutoffRoll);
      ctx.beginPath();
      ctx.rect(-diag * 0.5, -openH * 0.5, diag, openH);
      ctx.clip();
      ctx.rotate(-shutoffRoll);
      ctx.translate(-w * 0.5, -h * 0.5);
    }

    // 绘制屏内 CRT 劣化结果
    ctx.drawImage(glState.canvas, 0, 0, w, h);

    // 精确叠盖透明屏近景示波器机身：右侧旋钮/外壳/绿灯 100% 洁净无噪点！
    if (closeupBezel) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(closeupBezel, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
    }

    // 玻璃表层星芒 + 前景逃逸星尘
    drawStage1SurfaceAndForeground(ctx, w, h, t, dt, beat, geom, contours, kick, burstOpen);

    // 59.40–59.485s 斜向关机亮线瞬开余辉
    if (isBurstClipping) {
      ctx.restore();
      const flashDecay = Math.pow(1 - burstOpen, 1.35);
      if (flashDecay > 0.015) {
        const diag = Math.hypot(w, h) * 1.25;
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5);
        ctx.rotate(shutoffRoll);
        ctx.globalCompositeOperation = 'lighter';
        const bandHalf = lerp(42, 84, burstOpen) * resScale;
        const bGrad = ctx.createLinearGradient(0, -bandHalf, 0, bandHalf);
        bGrad.addColorStop(0.0, 'rgba(120, 255, 220, 0)');
        bGrad.addColorStop(0.5, rgba('#EEFFF9', 0.92 * flashDecay));
        bGrad.addColorStop(1.0, 'rgba(120, 255, 220, 0)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(-diag * 0.5, -bandHalf, diag, bandHalf * 2);
        const coreH = lerp(4.8, 1.8, burstOpen) * resScale;
        ctx.fillStyle = rgba('#FFFFFF', 0.98 * flashDecay);
        ctx.fillRect(-diag * 0.5, -coreH * 0.5, diag, coreH);
        stampGlow(ctx, 0, 0, lerp(138, 190, burstOpen) * resScale, '#9EFFDC', 0.85 * flashDecay, true);
        drawStarSpark(ctx, 0, 0, lerp(152, 110, burstOpen) * resScale, '#FFFFFF', 0.96 * flashDecay, 0);
        ctx.restore();
      }
    }

    // 若缺少 nestedBezel 的兜底全屏雪花破壁（确保 72.1s 后依然能无缝接 Act IV）
    if (t >= 72.05) {
      const bSnow = smoothstep(72.08, 72.46, t);
      const vFade = smoothstep(72.48, 72.82, t);
      runCamFinalPass(glState, srcTex, IDENTITY_MAT3, w, h, t, bSnow, vFade, 0.015);
      ctx.drawImage(glState.canvas, 0, 0, w, h);
    }

    ctx.restore();
    return;
  }

  // ---------------- STAGE B & C (66.65 – 72.85s): 真实示波器透视递归套娃 + 雪花破壁 ----------------
  // 1) 先把完整的 Stage A 画面（含近景机身遮罩与星芒）合成到 srcCanvas，作为递归最深层 Level 0
  runComposePass(glState, null, srcTex, false, stage1Params, w, h, t);
  srcCtx.save();
  srcCtx.clearRect(0, 0, w, h);
  srcCtx.drawImage(glState.canvas, 0, 0, w, h);
  if (closeupBezel) {
    srcCtx.imageSmoothingEnabled = true;
    srcCtx.imageSmoothingQuality = 'high';
    srcCtx.drawImage(closeupBezel, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
  }
  drawStage1SurfaceAndForeground(srcCtx, w, h, t, dt, beat, geom, contours, kick, 1.0);
  srcCtx.restore();

  // 上传 Level 0 完整近景帧到 srcTex
  gl.bindTexture(gl.TEXTURE_2D, srcTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);

  // 2) 计算连续退镜深度 d = layerIdx + frac
  const depth = computePullbackDepth(t);
  const layerIdx = Math.min(3, Math.floor(depth));
  const frac = depth - layerIdx;

  // Ping-Pong FBO 递归合成：Level 0 -> Level 1 -> ... -> Level (layerIdx + 1)
  let currentTex = srcTex;
  let targetSlot = fboA;
  const totalPasses = layerIdx + 1;

  const outerBezelAlpha = smoothstep(0.0, 0.32, frac);
  for (let pass = 0; pass < totalPasses; pass++) {
    const isOutermost = pass === totalPasses - 1;
    // 最外层机身与增量畸变均在 frac = 0 时为 0，随拉远丝滑滑入：跨整数层界 0 边角弹出、0 亮度跳变！
    const outerEnv = isOutermost ? smoothstep(0.0, 0.38, frac) : 1.0;
    const bezelAlpha = isOutermost ? outerBezelAlpha : 1.0;
    const layerParams = computeNestedLayerCrtParams(t, kick, totalPasses - 1 - pass, outerEnv, bezelAlpha);

    runComposePass(glState, targetSlot, currentTex, true, layerParams, w, h, t + pass * 0.037);
    currentTex = targetSlot.tex;
    targetSlot = targetSlot === fboA ? fboB : fboA;
  }

  // 3) 摄像头连续退镜投影 + 连续时间驱动的最外层屏内 CRT（永不跨层重置）+ Stage C 雪花破壁过载
  const camMat3 = buildPullbackCameraMat3(frac, t, kick);
  const breakoutSnow = smoothstep(71.82, 72.24, t);
  const voidFade = smoothstep(72.32, 72.72, t);
  const globalScan = 0.24 + smoothstep(66.65, 69.50, t) * 0.26;
  const globalVhs = smoothstep(70.00, 71.10, t) * 0.72;
  const globalSnow = smoothstep(70.55, 71.95, t) * 0.78;
  runCamFinalPass(
    glState,
    currentTex,
    camMat3,
    w,
    h,
    t,
    breakoutSnow,
    voidFade,
    0.016,
    outerBezelAlpha,
    globalScan,
    globalVhs,
    globalSnow
  );

  ctx.save();
  ctx.drawImage(glState.canvas, 0, 0, w, h);
  ctx.restore();
}
