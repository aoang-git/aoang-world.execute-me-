/**
 * V2.0 无边界深空光学暗室 —— 全曲 8 幕「具身觉醒」主场景调度器
 * 彻底取代 V1.0 的具象 PCB 面板堆砌，全部 8 幕分别由六大纯计算动画母题驱动，
 * 辅以 3 大物理守恒跨幕转场、4 种非侵入式协议黑话微印载体与科研暗室光学后处理。
 */

import { smoothstep } from '../engine/math.js';
import { drawOpticalDarkroom, drawOpticalPostFx } from '../components/opticalDarkroom.js';
import { drawMinimalDarkroomHeader, drawSpatialLyricAndMicroprint } from '../components/protocolMicroprint.js';
import { renderAct1SiliconGenesis } from '../components/motifs/lithographyHtree.js';
import { renderAct2CrtMirror } from '../components/motifs/fourierOscilloscope.js';
import { renderAct3SensoryOverdrive, renderAct4HapticMetabolism } from '../components/motifs/particleFluid.js';
import { renderAct5PolarityTimeout, renderAct6KinematicRecompile } from '../components/motifs/tactileAndKinematics.js';
import { renderAct7PidParadox, renderAct8EmbodiedHorizon } from '../components/motifs/embodiedHand.js';

const MOTIF_MAP = {
  lithography_htree: renderAct1SiliconGenesis,
  fourier_oscilloscope: renderAct2CrtMirror,
  particle_curl_lorenz: renderAct3SensoryOverdrive,
  chladni_tactile_purr: renderAct4HapticMetabolism,
  push_pull_static_isolation: renderAct5PolarityTimeout,
  finfet_12dof_execution: renderAct6KinematicRecompile,
  pid_curve_embodied_hand: renderAct7PidParadox,
  horizon_physical_mount: renderAct8EmbodiedHorizon,
};

/**
 * 顶层渲染入口：绝对确定性纯函数，任意帧号 seek 皆与顺序播放逐像素一致
 */
export function renderMasterFrame(ctx, state) {
  const { w, h, frame, t, act, beat } = state;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 1. 80% 深空光学暗场（Act I、Act II、Act III–IV 纯黑星尘暗室、Act V Scene 5A+5B 暗室霓虹及 Act VI–VII LiDAR 高潮/消隐段拥有专属纯黑暗场，跳过通用暗室基底）
  const isAct34PureDarkroom = t >= 66.65 && t < 88.82;
  const isLidarClimax = t >= 147.66 && t < 177.50;
  const isHoneycombOutro = t >= 177.50;
  const isGeminiCosmosSolo = t >= 131.35 && t < 147.66;
  const isServerCorridor = t >= 118.36 && t < 131.68;
  const isAttentionMatrix = t >= 111.05 && t < 118.36;
  const isNeonDarkroomAct5 = t >= 88.82 && t < 111.05;
  const dawnAmount = 0;
  if (
    act.id !== 'act1_silicon_genesis' &&
    act.id !== 'act2_crt_mirror' &&
    !isAct34PureDarkroom &&
    !isLidarClimax &&
    !isHoneycombOutro &&
    !isNeonDarkroomAct5 &&
    !isAttentionMatrix &&
    !isServerCorridor
  ) {
    drawOpticalDarkroom(ctx, w, h, t, act.colorTemp, beat, { dawnAmount });
  }

  // 2. 分幕纯计算动画母题主视觉
  const renderScene = MOTIF_MAP[act.motif] || renderAct1SiliconGenesis;
  renderScene(ctx, state);

  // 3. 顶部极细暗室光学波形时间轴（致敬开源终端美学，低不透明度不侵占负空间）
  drawMinimalDarkroomHeader(ctx, w, act, beat, state);

  // 4. 物理化空间歌词 + 4 种非侵入式协议黑话微印载体（边栏/角标/幽灵字幕/逃逸尾迹）
  drawSpatialLyricAndMicroprint(ctx, state);

  // 5. 统一深空暗室光学后处理（科研相机暗电流微噪点 + 暗角 + 高潮失锁裂隙 + 终幕 CRT 缩点）
  let glitchIntensity = 0;
  if (isAct34PureDarkroom || isLidarClimax || isHoneycombOutro || isNeonDarkroomAct5 || isAttentionMatrix || isServerCorridor || isGeminiCosmosSolo) {
    glitchIntensity = 0;
  } else if (act.id === 'act5_polarity_timeout') {
    glitchIntensity = smoothstep(111.5, 118.2, t) * (0.12 + beat.pulse * 0.18);
  } else if (act.id === 'act6_kinematic_recompile') {
    glitchIntensity = 0;
  }

  const crtCollapse = isHoneycombOutro ? 0 : (t >= 208.8 ? smoothstep(208.8, 211.2, t) : 0);

  const lidarVignette = isLidarClimax ? 0.22 * (1 - smoothstep(170.5, 173.3, t)) : 0;
  const outroBlackFade = isHoneycombOutro ? (1 - smoothstep(209.40, 211.65, t)) : 1;

  drawOpticalPostFx(ctx, w, h, frame, t, {
    grainAlpha: isAct34PureDarkroom ? 0.018 : isLidarClimax ? 0.016 : isHoneycombOutro ? 0.014 * outroBlackFade : isServerCorridor ? 0.010 : isGeminiCosmosSolo ? 0.015 : (isNeonDarkroomAct5 || isAttentionMatrix) ? 0.020 : 0.03,
    vignetteStrength: isAct34PureDarkroom ? 0.24 : isLidarClimax ? lidarVignette : isHoneycombOutro ? 0.22 * outroBlackFade : (isGeminiCosmosSolo || isServerCorridor) ? 0.0 : (isNeonDarkroomAct5 || isAttentionMatrix) ? 0.24 : act.id === 'act8_embodied_horizon' ? 0.36 : 0.48,
    glitchIntensity,
    crtCollapse,
  });

  ctx.restore();
}
