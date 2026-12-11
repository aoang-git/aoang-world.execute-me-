/**
 * V4.0 核心标志性母题：虚拟世界 12 平行 PPO 强化学习步态仿真控制台
 * 彻底贯彻 AGENTS.md 铁律：
 *   - 零火柴人：全部 12 路平行仿真视口均使用真 3D 投影着色刚体人偶 (rig3d.js) + 3D 地板 + 3D 障碍跨栏
 *   - 零廉价铭牌与中文直白吐槽：仅以冷冽真实的机器人学遥测日志 + 42% 焦点降暗层级传递沉默张力
 *   - 致敬 AI Warehouse (PPO 学走路) × MisakaZentai/dsh-pv (n=12 网格 + reward 曲线 + 右侧 ops 栈)
 */

import { PALETTE, FONTS, rgba } from '../../engine/theme.js';
import { clamp, easeOutCubic, hash1D, lerp, smoothstep, TAU } from '../../engine/math.js';
import { drawStarSpark, stampGlow } from '../opticalDarkroom.js';
import { createCamera3D, computeLocomotionPose, renderRig3D } from '../kit/rig3d.js';

const RL_OPS = [
  'ENV.RESET',
  'OBS.IMU_GYRO',
  'OBS.JOINT_Q',
  'OBS.TARGET_V',
  'POLICY.MLP',
  'ACT.SAMPLE',
  'TORQUE.CLAMP',
  'PHYS.STEP_2M',
  'CONTACT.IK',
  'REWARD.VEL',
  'REWARD.UP',
  'PPO.GAE_ADV',
  'PPO.CLIP_02',
  'CRITIC.MSE',
  'DOMAIN.RAND',
  'SIM2REAL.TX',
];

/**
 * 在 3D 物理跑道上绘制半透明立体障碍跨栏盒
 */
function drawHurdleBox3D(ctx, cam, hx, hHeight, hWidth = 0.22, hDepth = 0.55, alpha = 1.0) {
  const hw = hWidth * 0.5;
  const hd = hDepth * 0.5;
  const bFL = cam.project(hx - hw, 0, hd);
  const bFR = cam.project(hx + hw, 0, hd);
  const tFL = cam.project(hx - hw, hHeight, hd);
  const tFR = cam.project(hx + hw, hHeight, hd);
  const tBL = cam.project(hx - hw, hHeight, -hd);
  const tBR = cam.project(hx + hw, hHeight, -hd);

  if (!bFL.visible || !tFR.visible) return;
  ctx.save();
  // 顶面（受顶光照亮）
  ctx.fillStyle = rgba(PALETTE.auroraViolet, 0.34 * alpha);
  ctx.beginPath();
  ctx.moveTo(tFL.x, tFL.y);
  ctx.lineTo(tFR.x, tFR.y);
  ctx.lineTo(tBR.x, tBR.y);
  ctx.lineTo(tBL.x, tBL.y);
  ctx.closePath();
  ctx.fill();

  // 正面
  ctx.fillStyle = rgba('#2A2654', 0.62 * alpha);
  ctx.beginPath();
  ctx.moveTo(bFL.x, bFL.y);
  ctx.lineTo(bFR.x, bFR.y);
  ctx.lineTo(tFR.x, tFR.y);
  ctx.lineTo(tFL.x, tFL.y);
  ctx.closePath();
  ctx.fill();

  // 顶部警示高光线
  ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.65 * alpha);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(tFL.x, tFL.y);
  ctx.lineTo(tFR.x, tFR.y);
  ctx.stroke();

  ctx.strokeStyle = rgba(PALETTE.auroraViolet, 0.52 * alpha);
  ctx.lineWidth = 0.9;
  ctx.strokeRect(
    Math.min(bFL.x, bFR.x),
    Math.min(tFL.y, tFR.y),
    Math.abs(bFR.x - bFL.x),
    Math.abs(bFL.y - tFL.y)
  );
  ctx.restore();
}

/**
 * 渲染 Act III 前半段标志性场景：4×3 十二路平行 3D 刚体 PPO 强化学习走路训练台 (44.51s – 59.30s)
 */
export function drawParallelRlLocomotionGrid(ctx, w, h, t, beat, trainProgress, reveal) {
  if (reveal <= 0.01) return;

  const skillGlobal = clamp(trainProgress, 0, 1);
  const episodeNum = Math.floor(lerp(8, 4096, Math.pow(skillGlobal, 1.35)));

  // 严格留白布局：顶部留出波形栏，底部留出干净歌词空间
  const topY = 58;
  const bottomY = h - 130;
  const leftPanelX = 40;
  const leftPanelW = 304;
  const rightPanelW = 192;
  const rightPanelX = w - 40 - rightPanelW;

  const gridX = leftPanelX + leftPanelW + 20;
  const gridW = rightPanelX - 20 - gridX;
  const rewardH = 112;
  const gridH = bottomY - topY - rewardH - 16;

  ctx.save();

  const drawPanel = (x, y, pw, ph, title, accent = '#4B6494', dimFactor = 1.0) => {
    ctx.fillStyle = rgba('#080C16', 0.72 * reveal);
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = rgba(accent, 0.28 * dimFactor * reveal);
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, pw, ph);

    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.82 * dimFactor * reveal);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`| ${title}`, x + 12, y + 8);
  };

  // === 1. 左侧冷峻强化学习训练日志面板（42% 次级焦点权重，零铭牌、零大白话！）===
  drawPanel(leftPanelX, topY, leftPanelW, bottomY - topY, 'sim // ppo_trainer', '#4B6494', 0.72);

  // 顶部极简光学传感器状态卡（仅以暗面罩 + 异色双孔示意，绝不贴角色大名牌）
  const cardX = leftPanelX + 14;
  const cardY = topY + 34;
  ctx.fillStyle = rgba('#0D1322', 0.82 * reveal);
  ctx.fillRect(cardX, cardY, leftPanelW - 28, 60);
  ctx.strokeStyle = rgba('#4B6494', 0.34 * reveal);
  ctx.strokeRect(cardX, cardY, leftPanelW - 28, 60);

  // 极简面罩双孔状态徽标
  const avX = cardX + 30;
  const avY = cardY + 30;
  ctx.fillStyle = rgba('#05070C', 0.95 * reveal);
  ctx.strokeStyle = rgba(PALETTE.starBlue, 0.55 * reveal);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(avX - 18, avY - 9, 36, 18, 8);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  stampGlow(ctx, avX - 7, avY, 5.5, PALETTE.eyeMagenta, 0.9 * reveal, false);
  stampGlow(ctx, avX + 7, avY, 5.5, PALETTE.eyeGold, 0.9 * reveal, false);
  ctx.restore();

  ctx.font = `600 11.5px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.silverWhite, 0.84 * reveal);
  ctx.textAlign = 'left';
  ctx.fillText('urdf: biped_12dof', cardX + 58, cardY + 14);
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.72 * reveal);
  ctx.fillText(`ep: ${String(episodeNum).padStart(4, '0')}  ·  ppo_clip=0.2`, cardX + 58, cardY + 36);

  // 冰冷而克制的真实强化学习事件流（零煽情旁白，靠数字本身刺痛人心）
  const logEntries = [
    { at: 0.0, tag: '0008', text: 'term: torso_contact   r=-21.4', col: PALETTE.alertRed },
    { at: 0.14, tag: '0042', text: 'warn: torque_sat      hip_r', col: PALETTE.eyeMagenta },
    { at: 0.28, tag: '0128', text: 'hold: upright         0.82s', col: PALETTE.silverWhite },
    { at: 0.42, tag: '0384', text: 'bonus: 0x46495348     +10.0', col: PALETTE.warmDawnGold },
    { at: 0.56, tag: '0896', text: 'gait: 3_step_stride   0.94m/s', col: PALETTE.phosphorCyan },
    { at: 0.72, tag: '1840', text: 'hurdle_01: cleared    r=+64.8', col: PALETTE.ledGreen },
    { at: 0.86, tag: '3420', text: 'cadence: 130.0bpm     locked', col: PALETTE.phosphorSoft },
  ];

  let logY = cardY + 80;
  ctx.font = `500 11px ${FONTS.mono}`;
  for (const entry of logEntries) {
    if (skillGlobal < entry.at) break;
    const appear = smoothstep(entry.at, entry.at + 0.07, skillGlobal);
    ctx.fillStyle = rgba(entry.col, 0.84 * appear * reveal);
    ctx.fillText(`[${entry.tag}]`, cardX, logY);
    ctx.fillStyle = rgba(PALETTE.silverWhite, 0.68 * appear * reveal);
    ctx.fillText(entry.text, cardX + 54, logY);

    ctx.strokeStyle = rgba('#4B6494', 0.14 * appear * reveal);
    ctx.beginPath();
    ctx.moveTo(cardX, logY + 22);
    ctx.lineTo(cardX + leftPanelW - 28, logY + 22);
    ctx.stroke();
    logY += 36;
  }

  // 底部实时物理指标
  const statY = bottomY - 96;
  const meanVel = lerp(0.11, 2.34, easeOutCubic(skillGlobal));
  const fallRate = Math.max(0, Math.round(lerp(94, 4, skillGlobal)));
  ctx.font = `500 11px ${FONTS.mono}`;
  ctx.fillStyle = rgba('#8FA6CE', 0.72 * reveal);
  ctx.fillText(`vel_x      : ${meanVel.toFixed(2)} m/s`, cardX, statY);
  ctx.fillText(`fall_rate  : ${fallRate}%`, cardX, statY + 19);
  ctx.fillText(`entropy    : ${(lerp(1.42, 0.24, skillGlobal)).toFixed(3)}`, cardX, statY + 38);
  ctx.fillStyle = rgba(PALETTE.warmDawnGold, 0.78 * reveal);
  ctx.fillText(`token_id   : 0x46495348`, cardX, statY + 57);

  // === 2. 中央 4×3 = 12 平行真 3D 刚体仿真视口网格（视觉绝对主角 100% 权重！）===
  drawPanel(
    gridX,
    topY,
    gridW,
    gridH,
    `sim.step(envs=12, algo=PPO, ep=${String(episodeNum).padStart(4, '0')}, target=xyz)`,
    PALETTE.phosphorCyan,
    1.0
  );

  const cols = 4;
  const rows = 3;
  const padTop = 32;
  const pad = 10;
  const cellW = (gridW - pad * (cols + 1)) / cols;
  const cellH = (gridH - padTop - pad * (rows + 1)) / rows;
  const leaderIdx = 6; // #0006 领跑者全亮，其余非主焦点单元格执行 42%~64% 降暗层级法则！

  let sumReward = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const cx0 = gridX + pad + c * (cellW + pad);
      const cy0 = topY + padTop + pad + r * (cellH + pad);
      const isLeader = idx === leaderIdx;
      const focusWeight = isLeader ? 1.0 : 0.62;

      const envOffset = isLeader ? 0.14 : (hash1D(idx, 311) - 0.5) * 0.24;
      const envSkill = clamp(skillGlobal + envOffset, 0.02, 1.0);

      // 单元格暗室底色
      ctx.fillStyle = rgba('#05070D', 0.88 * reveal);
      ctx.fillRect(cx0, cy0, cellW, cellH);

      ctx.save();
      ctx.beginPath();
      ctx.rect(cx0, cy0, cellW, cellH);
      ctx.clip();

      // 为每个单元格建立独立 3D 微缩透视相机（侧面微仰视角，清晰展示 3D 刚体、地面投影与障碍跨栏！）
      const cellCam = createCamera3D({
        pos: { x: 0.0, y: 1.32, z: 4.35 },
        lookAt: { x: 0.05, y: 0.72, z: 0.0 },
        focal: cellH * 1.48,
        cx: cx0 + cellW * 0.5,
        cy: cy0 + cellH * 0.54,
      });

      // 3D 地板纵深基准线
      const pFL = cellCam.project(-2.8, 0, 0);
      const pFR = cellCam.project(2.8, 0, 0);
      ctx.strokeStyle = rgba('#5D77A8', 0.34 * focusWeight * reveal);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pFL.x, pFL.y);
      ctx.lineTo(pFR.x, pFR.y);
      ctx.stroke();

      const shift = (t * lerp(0.4, 1.8, envSkill)) % 0.8;
      ctx.strokeStyle = rgba('#4B6494', 0.16 * focusWeight * reveal);
      for (let gx = -2.4; gx <= 2.4; gx += 0.8) {
        const p1 = cellCam.project(gx - shift, 0, -0.8);
        const p2 = cellCam.project(gx - shift, 0, 0.8);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // 3D 立体障碍跨栏盒
      const hurdleX = 0.38;
      const hurdleH = 0.24 + (idx % 3) * 0.06;
      drawHurdleBox3D(ctx, cellCam, hurdleX, hurdleH, 0.2, 0.5, focusWeight * reveal);

      // 右侧暖金目标信标
      const tPt = cellCam.project(1.95, 0.88, 0);
      if (tPt.visible) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawStarSpark(ctx, tPt.x, tPt.y, (isLeader ? 10 : 7) + beat.pulse * 3, PALETTE.warmDawnGold, 0.85 * focusWeight * reveal, t * 0.4 + idx);
        ctx.restore();
      }

      // 渲染真 3D 阴影着色刚体人偶（彻底告别火柴人！）
      const pose = computeLocomotionPose({
        t,
        skill: envSkill,
        envSeed: idx + 1,
        trackSpan: 3.4,
        hurdleX,
        hurdleH,
        originX: -0.08,
        facingYaw: Math.PI * 0.5,
      });
      renderRig3D(ctx, cellCam, pose, {
        alpha: focusWeight * reveal,
        eyeGlow: pose.isFallen ? 0.35 : 0.92,
        showShadow: true,
        detailLevel: 'compact',
        beatPulse: beat.pulse,
      });

      sumReward += pose.rewardVal;

      // 单元格极简角标
      ctx.font = `500 10.5px ${FONTS.mono}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillStyle = rgba(isLeader ? PALETTE.phosphorCyan : '#7C94BE', (isLeader ? 0.92 : 0.55) * reveal);
      ctx.fillText(`#${String(idx).padStart(4, '0')}`, cx0 + 8, cy0 + 6);

      ctx.textAlign = 'right';
      const statusTxt = pose.isFallen ? 'FALL' : `${pose.rewardVal >= 0 ? '+' : ''}${pose.rewardVal.toFixed(0)}`;
      ctx.fillStyle = rgba(
        pose.isFallen ? PALETTE.alertRed : pose.rewardVal > 45 ? PALETTE.ledGreen : PALETTE.warmDawnGold,
        (isLeader ? 0.95 : 0.65) * reveal
      );
      ctx.fillText(statusTxt, cx0 + cellW - 8, cy0 + 6);

      ctx.restore();

      // 单元格外框
      ctx.strokeStyle = rgba(
        pose.isFallen ? PALETTE.alertRed : isLeader ? PALETTE.phosphorCyan : '#293B5F',
        (isLeader ? 0.92 : pose.isFallen ? 0.48 : 0.42) * reveal
      );
      ctx.lineWidth = isLeader ? 1.5 : 0.9;
      ctx.strokeRect(cx0, cy0, cellW, cellH);
    }
  }

  // === 3. 底部实时 PPO Reward 双曲线收敛区 ===
  const rewY = topY + gridH + 14;
  const meanReward = sumReward / 12;
  drawPanel(
    gridX,
    rewY,
    gridW,
    rewardH,
    `mean_reward(step) = ${meanReward >= 0 ? '+' : ''}${meanReward.toFixed(1)}   //   policy_convergence`,
    PALETTE.warmDawnGold,
    0.85
  );

  const plotX0 = gridX + 20;
  const plotX1 = gridX + gridW - 20;
  const plotY0 = rewY + 32;
  const plotY1 = rewY + rewardH - 16;
  const plotW = plotX1 - plotX0;

  const zeroY = lerp(plotY1, plotY0, 0.34);
  ctx.strokeStyle = rgba(PALETTE.silverWhite, 0.16 * reveal);
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(plotX0, zeroY);
  ctx.lineTo(plotX1, zeroY);
  ctx.stroke();
  ctx.setLineDash([]);

  const ptsCount = 120;
  const drawCount = Math.max(2, Math.floor(skillGlobal * ptsCount));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 领跑者暖金上包络
  ctx.strokeStyle = rgba(PALETTE.warmDawnGold, 0.42 * reveal);
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  for (let i = 0; i <= drawCount; i++) {
    const u = i / ptsCount;
    const bestCurve = -0.1 + 1.04 * (1 / (1 + Math.exp(-(u - 0.3) * 6.5)));
    const noise = Math.sin(u * 55 + 1.1) * 0.065 * (1.15 - u * 0.65);
    const val = clamp(bestCurve + noise, 0.06, 0.97);
    const px = plotX0 + u * plotW;
    const py = lerp(plotY1, plotY0, val);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 平均奖励冷青主曲线
  ctx.strokeStyle = rgba(PALETTE.phosphorCyan, 0.92 * reveal);
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  let lastPx = plotX0;
  let lastPy = zeroY;
  for (let i = 0; i <= drawCount; i++) {
    const u = i / ptsCount;
    const baseCurve = -0.22 + 1.14 * (1 / (1 + Math.exp(-(u - 0.42) * 6.8)));
    const explorationNoise = (Math.sin(u * 48) * 0.075 + Math.cos(u * 87) * 0.045) * (1.1 - u * 0.7);
    const val = clamp(baseCurve + explorationNoise, 0.06, 0.96);
    const px = plotX0 + u * plotW;
    const py = lerp(plotY1, plotY0, val);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
    lastPx = px;
    lastPy = py;
  }
  ctx.stroke();
  drawStarSpark(ctx, lastPx, lastPy, 11 + beat.pulse * 5, PALETTE.warmDawnGold, 0.95 * reveal, t);
  ctx.restore();

  // === 4. 右侧 ops 算子执行栈（42% 次级权重，仅激活行高对比高亮）===
  drawPanel(rightPanelX, topY, rightPanelW, bottomY - topY, 'ops // ppo_step', '#5D5299', 0.72);

  const activeOpIdx = Math.floor(beat.exactBeat * 2) % RL_OPS.length;
  const opStartY = topY + 38;
  const opRowH = (bottomY - topY - 52) / RL_OPS.length;

  ctx.font = `600 11px ${FONTS.mono}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  for (let i = 0; i < RL_OPS.length; i++) {
    const oy = opStartY + i * opRowH + opRowH * 0.5;
    const isActive = i === activeOpIdx;
    if (isActive) {
      ctx.fillStyle = rgba(PALETTE.phosphorCyan, 0.88 * reveal);
      ctx.fillRect(rightPanelX + 10, oy - opRowH * 0.42, rightPanelW - 20, opRowH * 0.84);
      ctx.fillStyle = rgba('#05070C', 0.96 * reveal);
    } else {
      const near = Math.abs(i - activeOpIdx) <= 1 ? 0.54 : 0.28;
      ctx.fillStyle = rgba('#8FA6CE', near * reveal);
    }
    ctx.fillText(RL_OPS[i], rightPanelX + 18, oy);
  }

  ctx.restore();
}
