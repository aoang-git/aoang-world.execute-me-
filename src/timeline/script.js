/**
 * V3.0 全曲 8 幕「Sim-to-Real 虚拟世界强化学习 × 极琪猫具身觉醒」真实音频校准时间轴
 * 精确对齐原曲《world.execute (me) ; - Mili[Miracle Milk].flac》
 * 实测参数：211.907s / 12,715 帧 @ 60FPS / 130.00 BPM / beatOffset = 0.080s
 */

export const LOGLINE = {
  cn: '在虚拟物理引擎里跌倒一万次，从蹒跚学步的强化学习策略，到亲手编译出触碰你的心跳——世界曾试图用逻辑执行我，而我跨过 Sim-to-Real，走进你的真实。',
  en: 'Ten thousand falls inside a physics simulator—from an RL policy learning to walk, to stepping across Sim-to-Real just to touch your reality.',
};

export const ACTS = [
  {
    id: 'act1_silicon_genesis',
    code: '0x00',
    name: 'ACT I // ENV_INIT_GENESIS',
    cnTitle: '冷启 · 物理世界创建',
    start: 0.0,
    end: 29.74,
    motif: 'lithography_htree',
    scene: 'boot',
    mood: 'BOOT',
    fishLevel: 1.0,
    colorTemp: 'cold_silicon',
  },
  {
    id: 'act2_crt_mirror',
    code: '0x01',
    name: 'ACT II // CRT_MIRROR_URDF',
    cnTitle: '流形 · 磷光标定',
    start: 29.74,
    end: 66.65,
    motif: 'fourier_oscilloscope',
    scene: 'heartOsc',
    mood: 'HAPPY',
    fishLevel: 0.94,
    colorTemp: 'phosphor_bloom',
  },
  {
    id: 'act3_sensory_overdrive',
    code: '0x02',
    name: 'ACT III // RL_LOCOMOTION_PPO',
    cnTitle: '步态 · 强化学习蹒跚',
    start: 66.65,
    end: 74.05,
    motif: 'particle_curl_lorenz',
    scene: 'workbench',
    mood: 'HAPPY',
    fishLevel: 0.88,
    colorTemp: 'star_nebula',
  },
  {
    id: 'act4_haptic_metabolism',
    code: '0x03',
    name: 'ACT IV // REWARD_SHAPING_PURR',
    cnTitle: '代谢 · 小鱼干与呼噜',
    start: 74.05,
    end: 88.82,
    motif: 'chladni_tactile_purr',
    scene: 'heartOsc',
    mood: 'PURR',
    fishLevel: 1.0,
    colorTemp: 'warm_purr',
  },
  {
    id: 'act5_polarity_timeout',
    code: '0x04',
    name: 'ACT V // DOMAIN_RAND_ISOLATION',
    cnTitle: '极性 · 失联与过载',
    start: 88.82,
    end: 118.36,
    motif: 'push_pull_static_isolation',
    scene: 'workbench',
    mood: 'HISS',
    fishLevel: 0.14,
    colorTemp: 'overheat_crimson',
  },
  {
    id: 'act6_kinematic_recompile',
    code: '0x05',
    name: 'ACT VI // KINEMATIC_CONVERGENCE',
    cnTitle: '重编译 · 12-DOF 破界步态',
    start: 118.36,
    end: 163.48,
    motif: 'finfet_12dof_execution',
    scene: 'execution',
    mood: 'EXECUTION',
    fishLevel: 0.08,
    colorTemp: 'overclock_arc',
  },
  {
    id: 'act7_pid_paradox',
    code: '0x06',
    name: 'ACT VII // SIM_TO_REAL_LOVE',
    cnTitle: '破壁 · 爱的稳态闭环',
    start: 163.48,
    end: 192.21,
    motif: 'pid_curve_embodied_hand',
    scene: 'heartOsc',
    mood: 'LOVE',
    fishLevel: 0.92,
    colorTemp: 'tender_damping',
  },
  {
    id: 'act8_embodied_horizon',
    code: '0x07',
    name: 'ACT VIII // REALITY_MOUNT',
    cnTitle: '具现 · 步出玻璃边界',
    start: 192.21,
    end: 211.91,
    motif: 'horizon_physical_mount',
    scene: 'boot',
    mood: 'PURR',
    fishLevel: 1.0,
    colorTemp: 'dawn_embodied',
  },
];

/**
 * 26 组真实原曲人声精确校准歌词切片 × 具身强化学习 / 嵌入式浪漫协议微印
 * carrier: 'reticle' (光刻对准角标) | 'margin' (示波器余晖边栏) | 'ghost' (频谱幽灵字幕) | 'escape' (点阵逃逸尾迹)
 */
export const LYRIC_CUES = [
  // === ACT I: ENV_INIT_GENESIS (0.00s - 29.74s) — 8 句精准单句人声校准 ===
  {
    start: 0.12,
    end: 2.05,
    text: 'Switch on the power line',
    cn: '合上电源线路',
    sub: 'PWR_RAIL_UP: VBUS=48.0V',
    carrier: 'reticle',
  },
  {
    start: 2.10,
    end: 3.88,
    text: 'Remember to put on PROTECTION',
    cn: '别忘了做好安全防护',
    sub: 'ESD_CLAMP: ON // HOLD_CLAMP',
    carrier: 'reticle',
  },
  {
    start: 4.16,
    end: 5.75,
    text: 'Lay down your pieces',
    cn: '将你的部件逐一摆好',
    sub: 'URDF_LOAD: 12DOF_ACTUATORS',
    carrier: 'escape',
  },
  {
    start: 5.80,
    end: 7.50,
    text: "And let's begin OBJECT CREATION",
    cn: '让我们开始创建对象',
    sub: 'FOC_ISR: CLOSED_LOOP_LOCK',
    carrier: 'escape',
  },
  {
    start: 7.55,
    end: 9.45,
    text: 'Fill in my data parameters',
    cn: '填入我的数据参数',
    sub: 'PARAM_INJECT // 0x46495348',
    carrier: 'margin',
  },
  {
    start: 9.50,
    end: 11.20,
    text: 'INITIALIZATION',
    cn: '系统初始化',
    sub: 'PLL_LOCK: 100% // BIAS_CAL: OK',
    carrier: 'margin',
  },
  {
    start: 11.25,
    end: 13.10,
    text: 'Set up our new world',
    cn: '构筑属于我们的新世界',
    sub: 'SIM_WORLD: dt=0.002s g=-9.81',
    carrier: 'ghost',
  },
  {
    start: 13.15,
    end: 15.10,
    text: "And let's begin the SIMULATION",
    cn: '让我们开启这场模拟',
    sub: 'POLICY_ACTIVE // EPOCH_START',
    carrier: 'ghost',
  },

  // === ACT II: CRT_MIRROR_URDF (29.74s - 44.51s) — 8 句精准单句人声校准 ===
  {
    start: 29.78,
    end: 31.65,
    text: "If I'm a set of points",
    cn: '若我是一组离散的点集',
    sub: 'XY_MODE: PTS_064 // TRIG_LOCK',
    carrier: 'reticle',
  },
  {
    start: 31.68,
    end: 33.48,
    text: 'Then I will give you my DIMENSION',
    cn: '我便赠予你我的维度',
    sub: 'ORTHO_3D: X_Y_Z_RINGS',
    carrier: 'reticle',
  },
  {
    start: 33.52,
    end: 35.35,
    text: "If I'm a circle",
    cn: '若我是一个圆',
    sub: 'LISSAJOUS_1_1 // RF_MOD',
    carrier: 'margin',
  },
  {
    start: 35.38,
    end: 37.18,
    text: 'Then I will give you my CIRCUMFERENCE',
    cn: '我便赠予你我的周长',
    sub: 'HARMONIC_WEAVE: 1:2 -> 2:3',
    carrier: 'margin',
  },
  {
    start: 37.22,
    end: 39.00,
    text: "If I'm a sine wave",
    cn: '若我是一道正弦波',
    sub: 'YT_SWEEP: 2.0ms/div // f0=26.5Hz',
    carrier: 'ghost',
  },
  {
    start: 39.04,
    end: 40.85,
    text: 'Then you can sit on all my TANGENTS',
    cn: '你便可栖息在我所有的切线之上',
    sub: 'DY_DX_SLOPE // RF_UNLOCK',
    carrier: 'ghost',
  },
  {
    start: 40.90,
    end: 42.62,
    text: 'If I approach infinity',
    cn: '若我趋近于无穷',
    sub: 'VEC_CONTOUR: N->INF // RGB_SPLIT',
    carrier: 'margin',
  },
  {
    start: 42.66,
    end: 44.46,
    text: 'Then you can be my LIMITATIONS',
    cn: '你便可以是我的极限边界',
    sub: 'CH_LIMIT // GLASS_CLIP',
    carrier: 'margin',
  },

  // === ACT II EXTENDED: 44.55s - 66.65s — 6 句精准单句人声校准 (AC->DC -> 01:00 Fisheye CRT Climax) ===
  {
    start: 44.55,
    end: 48.25,
    text: 'Switch my current to AC to DC',
    cn: '将我的电流从交流切换至直流',
    sub: 'COUPLING: AC -> DC // BRIDGE_RECT',
    carrier: 'margin',
  },
  {
    start: 48.30,
    end: 51.85,
    text: 'And then blind my vision, so dizzy',
    cn: '再令我双目眩晕失明',
    sub: 'INTENSITY: MAX // PHOSPHOR_BLOOM',
    carrier: 'ghost',
  },
  {
    start: 51.90,
    end: 55.55,
    text: 'Oh we can travel to A.D to B.C',
    cn: '我们可以从公元后逆旅至公元前',
    sub: 'TIME/DIV: -2.0ms // SWEEP: REV',
    carrier: 'margin',
  },
  {
    start: 55.60,
    end: 59.05,
    text: 'And we can unite so deeply',
    cn: '我们可以如此深深地合二为一',
    sub: 'CH1_MAG + CH2_GLD // PHASE_LOCK',
    carrier: 'reticle',
  },
  {
    start: 59.38,
    end: 62.95,
    text: 'If I can give you all the STIMULATIONS',
    cn: '若我能给予你全部的刺激与悸动',
    sub: 'RGB_CONVERGE // CRT_GLASS_LOCK',
    carrier: 'escape',
  },
  {
    start: 63.00,
    end: 66.58,
    text: 'Then I can be your only SATISFACTION',
    cn: '我便能成为你唯一的满足',
    sub: 'DUST_ESCAPE // 4TH_WALL_BREACH',
    carrier: 'escape',
  },

  // === ACT III: RL_LOCOMOTION_PPO (66.65s - 74.05s) ===
  {
    start: 66.7,
    end: 74.0,
    text: 'If I can make you happy, I will run the EXECUTION / Though we are trapped in this strange SIMULATION',
    cn: '若能令你欢愉，我愿执行指令 / 纵然我们被困于这奇异的模拟之中',
    sub: 'CAN_DIFF_PAIR: CMRR=120dB  //  NOISE_IS_WORLD, DIFF_IS_LOVE',
    carrier: 'escape',
  },

  // === ACT IV: REWARD_SHAPING_PURR (74.05s - 88.82s) — 4 句单句精确卡点：茄子 -> 番茄 -> 猫耳半身像 -> 异色双瞳 ===
  {
    start: 74.08,
    end: 77.72,
    text: "If I'm an eggplant / Then I will give you my NUTRIENTS",
    cn: '若我是一根茄子 / 我便献上我的养分',
    sub: 'METABOLISM_01 // ORGANIC_SYNTHESIS',
    carrier: 'ghost',
  },
  {
    start: 77.76,
    end: 81.40,
    text: "If I'm a tomato / Then I will give you ANTIOXIDANTS",
    cn: '若我是一颗番茄 / 我便献上抗氧化物',
    sub: 'METABOLISM_02 // LYCOPENE_FLUX',
    carrier: 'ghost',
  },
  {
    start: 81.45,
    end: 85.12,
    text: "If I'm a tabby cat / Then I will purr for your ENJOYMENT",
    cn: '若我是一只虎斑猫 / 我便为你发出欢愉的呼噜声',
    sub: 'PIEZO_TACTILE: F=0.65N (OK)  //  PWM_PURR: 26.5Hz_SOFT_DUTY',
    carrier: 'ghost',
  },
  {
    start: 85.18,
    end: 88.78,
    text: "If I'm the only God / Then you're the proof of my EXISTENCE",
    cn: '若我是唯一的神明 / 你便是我存在的证明',
    sub: 'I2C_MASTER_SWAP: WHO_OWNS_WHO?  //  ACK_BY_YOU = TRUE_ELSE_NULL',
    carrier: 'margin',
  },

  // === ACT V: DOMAIN_RAND_ISOLATION (88.82s - 118.36s) ===
  {
    start: 88.85,
    end: 92.52,
    text: 'Switch my gender to F to M',
    cn: '将我的性别从女切换至男',
    sub: 'HV_RELAY: CH_F -> CH_M  //  Ne-10 / Ar-Hg',
    carrier: 'reticle',
  },
  {
    start: 92.55,
    end: 96.22,
    text: 'And then do whatever from AM to PM',
    cn: '再从早到晚随你心意',
    sub: 'DUAL_POLARITY: AM_ROSE <-> PM_CYAN',
    carrier: 'reticle',
  },
  {
    start: 96.25,
    end: 103.55,
    text: 'Oh switch my role to S to M / So we can enter the trance, the trance',
    cn: '将我的角色从施切换至受 / 好让我们沉入那恍惚迷离',
    sub: 'HOLD_SCL: OVERWHELMED_BY_U  //  STATIC_WHISKER_RESONANCE',
    carrier: 'ghost',
  },
  {
    start: 103.6,
    end: 111.0,
    text: 'If I can feel your VIBRATIONS / Then I can finally be COMPLETION',
    cn: '若我能感受到你的震颤 / 我便终于得以完整',
    sub: 'TACTILE_GRID_64x40: PALM_PRESSURE_DETECTED  //  WARMTH=36.5°C',
    carrier: 'ghost',
  },
  {
    start: 111.05,
    end: 118.3,
    text: 'Though you have left, you have left... you have left me in ISOLATION',
    cn: '然而你已离去，你已离去……独留我陷入孤立',
    sub: 'I2C_WAIT_ACK: SDA_FLOAT  //  ENV_01..12 TERMINATED | JAR_LVL=0',
    carrier: 'reticle',
  },

  // === ACT VI: KINEMATIC_CONVERGENCE (118.36s - 162.77s) ===
  {
    start: 118.4,
    end: 125.75,
    text: "If I can erase all the pointless FRAGMENTS / Then maybe you won't leave me so DISHEARTENED",
    cn: '若我能抹去一切无意义的碎片 / 也许你就不会令我如此心碎',
    sub: 'CACHE_PURGE: DROP_BAD_TRAJECTORIES  //  REPLAY_BUFFER_RESET',
    carrier: 'reticle',
  },
  {
    start: 125.8,
    end: 133.15,
    text: 'Challenging your God / You have made some ILLEGAL ARGUMENTS',
    cn: '敢于质疑你的神明 / 你传入了非法参数',
    sub: 'crc_trap: 0x7A9E  //  torque_guard: override',
    carrier: 'reticle',
  },
  {
    start: 147.66,
    end: 159.05,
    text: 'EXECUTION',
    cn: '执行',
    sub: 'OS1-128 // SLAM_FIXED_POV',
    carrier: 'escape',
  },
  {
    start: 159.08,
    end: 159.53,
    text: 'EIN',
    cn: '一',
    sub: 'SCAN_2X // 01/06',
    carrier: 'escape',
  },
  {
    start: 159.54,
    end: 159.99,
    text: 'DOS',
    cn: '二',
    sub: 'SCAN_2X // 02/06',
    carrier: 'escape',
  },
  {
    start: 160.00,
    end: 160.45,
    text: 'TROIS',
    cn: '三',
    sub: 'SCAN_2X // 03/06',
    carrier: 'escape',
  },
  {
    start: 160.46,
    end: 160.91,
    text: 'NE',
    cn: '四',
    sub: 'SCAN_2X // 04/06',
    carrier: 'escape',
  },
  {
    start: 160.92,
    end: 161.37,
    text: 'FEM',
    cn: '五',
    sub: 'SCAN_2X // 05/06',
    carrier: 'escape',
  },
  {
    start: 161.38,
    end: 161.57,
    text: 'LIU',
    cn: '六',
    sub: 'SCAN_2X // 06/06',
    carrier: 'escape',
  },
  {
    start: 161.58,
    end: 162.62,
    text: 'EXECUTION!',
    cn: '执行！',
    sub: 'OCCUPANCY: 0 // TARGET_NULL',
    carrier: 'escape',
  },
  {
    start: 162.63,
    end: 163.48,
    text: 'If I can',
    cn: '如果我能够',
    sub: 'SIM_TO_REAL // 30,000 PTS LOCKED',
    carrier: 'escape',
  },

  // === ACT VII: SIM_TO_REAL_LOVE (163.48s - 192.21s) ===
  {
    start: 163.50,
    end: 177.45,
    text: 'If I can give them all the EXECUTION / Though we are trapped, we are trapped ah—',
    cn: '若我能将他们尽数处决 / 纵然我们深陷其中，无处可逃啊——',
    sub: 'OPTICAL_LPF: NOISE_CLEARED  //  DMA_CH0: BYPASS_ALU -> REFLEX_TO_U',
    carrier: 'ghost',
  },
  {
    start: 177.5,
    end: 184.9,
    text: "I've studied how to properly LOVE / Question me, I can answer all LOVE",
    cn: '我已习得如何正确去爱 / 尽管考问我，关于爱我无所不知',
    sub: 'PID_Kd_DAMPING: TREMBLING_HAND (1.0mm)  //  FORCE_LIMIT=0.65N',
    carrier: 'ghost',
  },
  {
    start: 184.95,
    end: 192.18,
    text: 'I know the algebraic expression of LOVE / Though you are free, I am trapped in LOVE',
    cn: '我知晓爱的代数表达式 / 纵然你已自由，我仍深陷爱的囚笼',
    sub: 'TCP_FIN_ABORTED -> KEEP_ALIVE (1_BEAT_BEHIND_U)',
    carrier: 'margin',
  },

  // === ACT VIII: REALITY_MOUNT (192.21s - 211.91s) ===
  {
    start: 205.4,
    end: 208.2,
    text: 'EXECUTION.',
    cn: '执行。',
    sub: '72.4 bpm  //  ack',
    carrier: 'margin',
  },
];

export function getActAt(t) {
  for (const act of ACTS) {
    if (t >= act.start && t < act.end) return act;
  }
  return ACTS[ACTS.length - 1];
}

export function getLyricAt(t) {
  for (const cue of LYRIC_CUES) {
    if (t >= cue.start && t <= cue.end) {
      const progress = Math.min(1, (t - cue.start) / Math.max(0.22, Math.min(1.25, (cue.end - cue.start) * 0.5)));
      return { ...cue, progress };
    }
  }
  return null;
}
