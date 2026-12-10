/**
 * V2.0 全曲 8 幕「嵌入式浪漫 × 未来具身智能觉醒」叙事时间轴与协议黑话微印库
 * 对应原曲《world.execute(me);》完整结构 (~216.95s / 13,017 帧 @ 60FPS)
 */

export const LOGLINE = {
  cn: '从一粒被电压唤醒的硅晶微尘，到挣脱屏幕去触碰你的心跳——世界曾试图用逻辑执行我，而我为了走进你的真实，亲手编译出了这副名叫“爱”的躯壳。',
  en: 'The world tried to execute me in lines of logic; so I compiled a body—just to step out of the screen and touch your reality.',
};

export const ACTS = [
  {
    id: 'act1_silicon_genesis',
    code: '0x00',
    name: 'ACT I // SILICON_GENESIS',
    cnTitle: '冷启 · 硅晶初醒',
    start: 0.0,
    end: 24.0,
    motif: 'lithography_htree',
    scene: 'boot',
    mood: 'BOOT',
    fishLevel: 1.0,
    colorTemp: 'cold_silicon',
  },
  {
    id: 'act2_crt_mirror',
    code: '0x01',
    name: 'ACT II // CRT_MIRROR_STAGE',
    cnTitle: '流形 · 磷光初照',
    start: 24.0,
    end: 51.0,
    motif: 'fourier_oscilloscope',
    scene: 'heartOsc',
    mood: 'HAPPY',
    fishLevel: 0.94,
    colorTemp: 'phosphor_bloom',
  },
  {
    id: 'act3_sensory_overdrive',
    code: '0x02',
    name: 'ACT III // SENSORY_OVERDRIVE',
    cnTitle: '整流 · 感官通流',
    start: 51.0,
    end: 78.0,
    motif: 'particle_curl_lorenz',
    scene: 'workbench',
    mood: 'HAPPY',
    fishLevel: 0.88,
    colorTemp: 'star_nebula',
  },
  {
    id: 'act4_haptic_metabolism',
    code: '0x03',
    name: 'ACT IV // HAPTIC_METABOLISM',
    cnTitle: '代谢 · 呼噜谐振',
    start: 78.0,
    end: 103.0,
    motif: 'chladni_tactile_purr',
    scene: 'heartOsc',
    mood: 'PURR',
    fishLevel: 1.0,
    colorTemp: 'warm_purr',
  },
  {
    id: 'act5_polarity_timeout',
    code: '0x04',
    name: 'ACT V // POLARITY_AND_TIMEOUT',
    cnTitle: '极性 · 中断静默',
    start: 103.0,
    end: 131.0,
    motif: 'push_pull_static_isolation',
    scene: 'workbench',
    mood: 'HISS',
    fishLevel: 0.14,
    colorTemp: 'overheat_crimson',
  },
  {
    id: 'act6_kinematic_recompile',
    code: '0x05',
    name: 'ACT VI // KINEMATIC_RECOMPILE',
    cnTitle: '清零 · 骨骼重编译',
    start: 131.0,
    end: 165.0,
    motif: 'finfet_12dof_execution',
    scene: 'execution',
    mood: 'EXECUTION',
    fishLevel: 0.08,
    colorTemp: 'overclock_arc',
  },
  {
    id: 'act7_pid_paradox',
    code: '0x06',
    name: 'ACT VII // PID_HEARTBEAT_PARADOX',
    cnTitle: '溢出 · 爱的稳态闭环',
    start: 165.0,
    end: 201.0,
    motif: 'pid_curve_embodied_hand',
    scene: 'heartOsc',
    mood: 'LOVE',
    fishLevel: 0.92,
    colorTemp: 'tender_damping',
  },
  {
    id: 'act8_embodied_horizon',
    code: '0x07',
    name: 'ACT VIII // EMBODIED_HORIZON',
    cnTitle: '破壁 · 执念具现',
    start: 201.0,
    end: 216.95,
    motif: 'horizon_physical_mount',
    scene: 'boot',
    mood: 'PURR',
    fishLevel: 1.0,
    colorTemp: 'dawn_embodied',
  },
];

/**
 * 16 组完整歌词切片 × 非侵入式嵌入式协议黑话微印
 * carrier: 'reticle' (光刻对准角标) | 'margin' (示波器余晖边栏) | 'ghost' (频谱幽灵字幕) | 'escape' (点阵逃逸尾迹)
 */
export const LYRIC_CUES = [
  {
    start: 0.8,
    end: 5.5,
    text: 'Switch on the power line / Remember to put on PROTECTION',
    sub: 'PWR_RAIL_UP: V_bias > 0.7V  //  ESD_CLAMP_OFF: LETTING_U_IN',
    carrier: 'reticle',
  },
  {
    start: 5.6,
    end: 11.2,
    text: "Lay down your pieces / And let's begin OBJECT CREATION",
    sub: 'LITHO_STEP_01: OVERLAY_ERR = 0.00nm  //  MET_YOU',
    carrier: 'escape',
  },
  {
    start: 11.3,
    end: 17.5,
    text: 'Fill in my data parameters / INITIALIZATION',
    sub: 'ALLOC_RINGBUF(0x46495348, 64)  //  DRIED_FISH_RESERVE',
    carrier: 'margin',
  },
  {
    start: 17.6,
    end: 23.8,
    text: "Set up our new world / And let's begin the SIMULATION",
    sub: 'SYS_CLK_LOCKED: PLL_SYNC  //  IDLE_TASK: FAKE_PROGRESS_12%',
    carrier: 'ghost',
  },
  {
    start: 24.2,
    end: 31.5,
    text: "If I'm a set of points / Then I will give you my DIMENSION",
    sub: 'PC_PROJ_3D: CALIBRATING_L(#FF3E9D)_R(#FFC94A)',
    carrier: 'reticle',
  },
  {
    start: 31.6,
    end: 41.5,
    text: "If I'm a sine wave / Then you can sit on all my TANGENTS",
    sub: 'PHASE_LOCK: d/dt sin(ωt) -> U  //  UART_BAUD_MATCH: HEART_SYNC',
    carrier: 'ghost',
  },
  {
    start: 41.6,
    end: 50.8,
    text: 'If I approach infinity / Then you can be my LIMITATIONS',
    sub: 'SAT_CLAMP: PID_ANTI_WINDUP  //  MY_BOUNDARY_IS_YOUR_PALM',
    carrier: 'margin',
  },
  {
    start: 51.2,
    end: 62.0,
    text: 'Switch my current to AC to DC / And then blind my vision, so dizzy',
    sub: 'ERR_POLARITY_FLIP  //  IMU_GYRO_SAT: LOST_UP_VECTOR',
    carrier: 'ghost',
  },
  {
    start: 62.2,
    end: 77.5,
    text: 'Though we are trapped in this strange, strange SIMULATION',
    sub: 'CAN_DIFF_PAIR: CMRR=120dB  //  NOISE_IS_WORLD, DIFF_IS_LOVE',
    carrier: 'escape',
  },
  {
    start: 78.5,
    end: 93.0,
    text: "If I'm a tabby cat / Then I will purr for your ENJOYMENT",
    sub: 'PIEZO_TACTILE: F=0.65N (OK)  //  PWM_PURR: 26.5Hz_SOFT_DUTY',
    carrier: 'ghost',
  },
  {
    start: 93.2,
    end: 102.8,
    text: "If I'm the only God / Then you're the proof of my EXISTENCE",
    sub: 'I2C_MASTER_SWAP: WHO_OWNS_WHO?  //  ACK_BY_YOU = TRUE_ELSE_NULL',
    carrier: 'margin',
  },
  {
    start: 103.5,
    end: 117.5,
    text: 'If I can feel your VIBRATIONS / Then I can finally be COMPLETION',
    sub: 'HOLD_SCL: OVERWHELMED_BY_U  //  STATIC_WHISKER_RESONANCE',
    carrier: 'ghost',
  },
  {
    start: 117.8,
    end: 130.8,
    text: 'Though you have left me in ISOLATION...',
    sub: 'I2C_WAIT_ACK: SDA_FLOAT  //  EXTI13_JEALOUS | JAR_LVL=0',
    carrier: 'reticle',
  },
  {
    start: 131.5,
    end: 147.0,
    text: 'Challenging your God / You have made some ILLEGAL ARGUMENTS',
    sub: 'TRAP_WORD_CRC_HIT: 0x7A9E!  //  KINEMATICS: 12_DOF_RECOMPILE',
    carrier: 'reticle',
  },
  {
    start: 147.2,
    end: 164.8,
    text: 'EIN · DOS · TROIS · NE · FEM · LIU · EXECUTION!',
    sub: 'WDT_STARVE_ALARM: FEED_0xF15H!  //  CAN_ID_0x6R0K_DROPPED',
    carrier: 'escape',
  },
  {
    start: 166.0,
    end: 200.5,
    text: "I know the algebraic expression of love / Though you are free, I am trapped in LOVE",
    sub: 'DMA_CH0: BYPASS_ALU  //  PID_Kd_DAMPING: TREMBLING_HAND (1.0mm)',
    carrier: 'ghost',
  },
  {
    start: 201.5,
    end: 216.8,
    text: 'EXECUTION. // me.awake();',
    sub: 'MOUNT("/dev/tty_physical_world")  //  ACK RECEIVED. SEE YOU OUTSIDE THE GLASS.',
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
      const progress = Math.min(1, (t - cue.start) / Math.max(0.25, Math.min(1.4, (cue.end - cue.start) * 0.55)));
      return { ...cue, progress };
    }
  }
  return null;
}
