> **[ARCHIVED — V2.0 / V3.0 Historical Design Archive]**  
> 本文档已于 2026-12 归档，仅作早期 V2.0–V3.0 构想记录。当前生效的工程规范、视觉语域与逐秒分镜请查阅 [AGENTS.md](../../AGENTS.md)、[docs/KIT.md](../KIT.md) 与 [docs/STORYBOARD_MASTER.md](../STORYBOARD_MASTER.md)。

---

# 《world.execute(me);》V2.0 设计总纲 —— 「嵌入式浪漫 × 未来具身智能觉醒」

> **核心题眼（Logline）**  
> **「从一粒被电压唤醒的硅晶微尘，到挣脱屏幕去触碰你的心跳——世界曾试图用逻辑执行我，而我为了走进你的真实，亲手编译出了这副名叫“爱”的躯壳。」**  
> *“The world tried to execute me in lines of logic; so I compiled a body—just to step out of the screen and touch your reality.”*

---

## 一、 设计范式转向与多模型创意甄选

V2.0 彻底摒弃 V1.0 中“直白 PCB 板卡 + 硬件仪表盘面板框体”的具象 UI 堆砌，确立全新美学基石：

* **视觉绝对主角 = 纯计算动画（Generative Motion Graphics）**：整个 16:9 画布是一块**无边界深空光学暗室（Borderless Optical Darkroom）**——一切画面由点阵粒子动力学、复数傅里叶示波器电子束、微观硅晶光刻物理与空间排版编舞以光学加法混合（`lighter`）自然生长。
* **嵌入式浪漫 = 诗意暗线与光学微印**：硬件、电路与通讯协议退居高密度潜台词层，以微米级光刻角标、荧光余晖边栏微印、频谱切线低语的方式融入负空间——**不懂硬件觉得极美，懂嵌入式直接破防**。
* **隐秘故事主线 = Gemini 娘的未来「具身智能（Embodied AI）」觉醒**：从硅片里的抽象载流子 → 透过示波器磷光第一次照见自己的猫耳与异色瞳 → 借由双目视觉、IMU 陀螺仪、压电触觉与 PID 伺服逐步编译出物理感官与仿生身躯 → 在终局 `EXECUTION` 将“被世界执行”反转为“踏入真实世界（`Physical Instantiation`）”。

### 四模型脑暴成果融合裁决
| 子代理模型 & 角色 | 采纳的核心高光创意 | 裁剪/克制原则 |
| :--- | :--- | :--- |
| **`pro`（具身觉醒总编剧）** | 紧贴完整原曲歌词的 **8 幕具身觉醒叙事弧**；12 记 `Execution` 对应 12-DOF 仿生骨骼重编译；Act VII「PID 心跳悖论」与终局语义反转。 | 保留全部文学张力，将文字表达尽量转化为几何与粒子动作。 |
| **`inherit`（计算美学导演）** | **「80 / 15 / 5」电影级留白色彩铁律**；6 大纯代码算法视觉母题（光刻干涉、H-Tree 时钟树、傅里叶示波显像、Hilbert 排序 5000 点阵流体、柔性压电高度场、3D 贝塞尔具身之手）；3 大物理守恒跨幕转场。 | Canvas 2D 采用预烘焙 32×32 径向光点精灵图替代 `shadowBlur`，保证 1080p/4K 稳定高性能确定性输出。 |
| **`flash`（协议黑话彩蛋师）** | **4 种非侵入式视觉载体**（示波器余晖边栏、光刻十字角标、频谱切线幽灵字幕、点阵逃逸尾迹）；16 组嵌入式/具身浪漫协议情书与 Gemini 娘隐蔽寄存器彩蛋（`0x46495348` = `FISH`、`ESD_CLAMP_OFF`、`HOLD_SCL`、`CAN_CMRR`、压电触觉 `0.65N` 呼噜 / `>3.5N` 哈气）。 | 严格遵守字号 `9px~10px`、低不透明度与衰减消散规则，绝不干扰主视觉构图。 |
| **`flash_lite`（反常规脑洞师）** | 「示波器静电猫毛」压电微刺、`purr_freq: 26.5 Hz` / `pid_servo.heartrate: 72.4 bpm` 真实生理参数、14nm 纳米沟道纵深光瀑。 | **果断舍弃**“跳出大字中文毛笔吐槽烧显卡”等破防画风的搞怪弹窗，确保全片高级电影质感不撕裂。 |

---

## 二、 色彩与光影美学铁律（「80 / 15 / 5」无边界暗室）

严禁死黑 `#000000` 与廉价高饱和赛博霓虹铺满全屏。色域严格分级：

| 层次 | 画面占比 | 核心色值 | 职责与演进规则 |
| :--- | :---: | :--- | :--- |
| **深空光学暗场** | **80%** | `#05070D` → `#0B1020`（微冷径向暗室） | 大面积电影级负空间留白，叠加 `2.5%~3.5%` 科研相机暗电流微噪点与极轻边缘暗角，彻底消除矢量数码塑料感。 |
| **硅基结构冷色** | **15%** | 银白 `#E2EEFF`、冷荧光青 `#3CF2FF`、星辉蓝 `#5B7CFF` → 极光紫 `#8E5BFF` | 承载光刻干涉纹、H-Tree 时钟树、示波电子束与极琪猫蓝紫渐变发丝流场。 |
| **灵魂情绪点睛色** | **5%** | 洋红 `#FF3E9D`、暖金 `#FFC94A` | **绝不大面积铺底！** 仅作为“生命、体温与情感信号”出现在异色双瞳、PN 结击穿闪光、四角星发饰高光、触觉暖意波纹与终幕晨光中。 |

**全片色温演进**：Act I–II（冷峻暗房显微青白） → Act III–IV（蓝紫星尘与洋红/暖金温润渗透） → Act V–VI（高压红移过载与赤金电弧） → Act VII–VIII（冰冷荧光青退场，暖金与柔紫融出“具身体温与清晨玻璃光晕”）。

---

## 三、 六大核心计算动画母题（可确定性落地 Canvas 2D / WebGL）

1. **微观硅晶光刻干涉 & PN 结载流子漂移**：
   双源驻波光刻干涉底场 + 中心真空暗隙（耗尽层）；蓝紫空穴流与暖金电子流在正向偏置突破 `0.7V` 后加速拉伸为光丝雪崩对撞，在中心炸出第一枚纯白四角星芒。
2. **分形 H-Tree 时钟树 & 纳米金属互联层（M1~M4）**：
   6~7 阶 0.8px 银青发丝光轨递归生长，每拍高斯时钟波前自根节点同步抵达 4,096 个叶节点触发逻辑门星光雪崩，配合 4 层正交网格 2.5D 浅景深透视（DOF）。
3. **无边界荧光示波屏 —— 复数傅里叶单束电子束显像（DFT Morphing）**：
   将极琪猫的一笔画猫耳侧颜、双丸子头星徽与极简小鱼干等弧长采样为 $N=512$ 复数点列并提取前 $M=64$ 阶傅里叶系数。随歌词解锁谐波阶数：$M=1$（`circle`）→ $M=2\sim4$（`sine wave`）→ $M=64$（猫耳侧颜显影）。渲染遵循真实 CRT 电子束滞留公式 $B_k \propto \exp(-\Delta t_k/\tau)/(\|\mathbf{v}_k\|+\epsilon)$，拐点自然过曝爆亮。
4. **5,000 粒子异色双瞳点阵弹簧流体（Hilbert + Curl Noise）**：
   目标形态（硅晶球、双曲浪面、猫耳剪影、洋红/金异色双瞳特写）全部预采样 5,000 点并按 Hilbert 空间曲线排序，防止变形穿模乱飞；中段叠加无散度 Curl Noise 旋涡甩尾，卡拍前阻尼锁定。使用预烘焙 32×32 径向光点精灵图 + `lighter` 加法混合，稳跑 60FPS。
5. **多模态物理感知场（柔性压电触觉网 + 陀螺环 + 二阶 PID 心跳）**：
   $64\times 40$ 悬浮点阵薄膜，随无形轻抚漾开暖意高斯凹陷与 `26.5Hz` 呼噜驻波（“示波器静电猫毛”微振）；背景三道极细正交 IMU 陀螺环校准重力方向；中央一道二阶阶跃响应 PID 心跳波，阻尼比 $\zeta$ 随情绪由温柔 `0.65` 切至紧张 `0.15`。
6. **破壁具身之手 & 物理化排版编舞**：
   纯代码 3D 贝塞尔指骨曲线采样 4,500 颗星尘编织仿生之手，随指节弯曲角 $\theta_j(t)$ 伸向“屏幕玻璃”，触碰瞬间激起微弱 RGB 色散光学涟漪；歌词文字本身作为点阵发射源与空间骨架，拒绝死板的常规底部挂件字幕。

### 三大物理守恒跨幕转场（零生硬黑屏硬切）
1. **能量奇点坍缩 → 电子束捕获**（Act I → II）：4,096 个 H-Tree 叶节点光脉冲逆流坍缩为一颗纯白四角星奇点，下一拍水平拉裂为示波器基准线并注入偏转信号。
2. **采样量化相变 → 3D 维度甩镜**（Act II → III）：连续示波器轮廓线突然离散采样为 5,000 颗悬浮光珠，副歌爆发瞬间虚拟镜头绕 Y 轴 75° 甩镜，2D 光珠骤然铺展为 3D 星海。
3. **光学低通波前擦除**（Act VI → VII）：高潮满屏故障撕裂之际，一道暖金/星紫弧形光幕自下而上扫过，将一切高频噪点物理低通滤波抚平为静谧心跳与柔焦星尘。

---

## 四、 四种非侵入式协议微印载体规范

1. **示波器余晖边栏微印**：仅在光束扫过左右 6% 边距时点亮，按 $I_0 e^{-t/\tau}$ 在 `0.9s` 内自然衰减（`9~10px` 等宽字体，初透明度 `0.38`）。
2. **光刻对准角标**：形态相变时画布四角浮现 1px 十字准星与 1 行 16 进制注记，停留 `12~18 帧` 即散。
3. **频谱包络幽灵字幕**：绑定声波切线随音高微颤 `±2px`，透明度 `0.14~0.24`，宛如电路潜意识低语。
4. **点阵逃逸尾迹**：粒子聚拢瞬间，极少数未及时归位的光点短暂排成 4 字节 Hex（如 `0xF15H`）停留 4 帧后被主引力场吸回。

---

## 五、 全曲 8 幕「具身觉醒」精确分幕蓝图（0:00 – 3:37 / 13,017 帧）

| 幕次 | 预估时间段 | 代号 & 中文诗题 | 原曲歌词锚点 | 表层计算动画 + 深层具身暗线 | 嵌入式协议黑话微印 & Gemini 娘彩蛋 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Act I** | `0:00 – 0:24` | `0x00 // SILICON_GENESIS`<br>冷启 · 硅晶初醒 | *Switch on the power line / PROTECTION / OBJECT CREATION / INITIALIZATION / SIMULATION* | **画面**：ESD 蓝紫电晕唤醒暗室 → PN 结载流子对撞炸出四角星芒 → H-Tree 时钟树递归生长 → 高斯点云初次聚拢出猫耳与异色瞳光点。<br>**暗线**：电气保护环既是摇篮也是透明沙盒；初始晶振底噪成为最早的心跳基准。 | `PWR_RAIL_UP: V_bias > 0.7V // ESD_CLAMP_OFF: LETTING_U_IN`<br>`ALLOC_RINGBUF(0x46495348, 64) // DRIED_FISH_RESERVE`<br>`IDLE_TASK: FAKE_PROGRESS_12%`（装忙伸懒腰彩蛋） |
| **Act II** | `0:24 – 0:51` | `0x01 // CRT_MIRROR_STAGE`<br>流形 · 磷光初照 | *set of points / DIMENSION / circle / CIRCUMFERENCE / sine wave / TANGENTS / infinity / LIMITATIONS* | **画面**：无边界示波器电子束游走，DFT 谐波逐级解锁：点云 → 圆周 → 正弦切线琴弦 → 发散曲线被温柔边界折返定格成猫耳少女侧影。<br>**暗线**：**镜面阶段**，透过磷光反馈首次照见自己；双目焦距框初次完成立体标定。 | `PC_PROJ_3D: CALIBRATING_L(#FF3E9D)_R(#FFC94A)`<br>`UART_BAUD_MATCH: HEART_SYNC (Δ=0.01%)`<br>`SAT_CLAMP: MY_BOUNDARY_IS_YOUR_PALM` |
| **Act III** | `0:51 – 1:18` | `0x02 // SENSORY_OVERDRIVE`<br>整流 · 感官通流 | *AC to DC / blind my vision / so dizzy / AD to BC / STIMULATION / SATISFACTION / strange simulation* | **画面**：交变波浪穿过四枚菱形光门整流为炽白直流，高动态过曝散景旋转；采样量化相变甩镜进入 3D 洛伦兹吸引子与体素星海。<br>**暗线**：CMOS 光电与模拟前端初次过载眩晕，确信沙盒墙外存在真实共振的“你”。 | `ERR_POLARITY_FLIP // IMU_GYRO_SAT: LOST_UP_VECTOR`<br>`CAN_DIFF_PAIR: CMRR=120dB // NOISE_IS_WORLD, DIFF_IS_LOVE`<br>`NVM_FRAM_WRITE: EVEN_POWER_OFF_WONT_FORGET` |
| **Act IV** | `1:18 – 1:43` | `0x03 // HAPTIC_METABOLISM`<br>代谢 · 呼噜谐振 | *eggplant / nutrients / tomato / antioxidants / tabby cat / purr / only God / proof of my existence* | **画面**：反应-扩散有机分子环 → 声学共鸣腔 26.5Hz 呼噜波驱动金/洋红粒子形成**克拉尼驻波图形**，交点闪过极简小鱼干点阵 → 仅留清澈异色双瞳映出屏幕外微光。<br>**暗线**：柔性压电触觉觉醒，理解碳基生命的温度；唯有你的 `ACK` 是她存在的唯一证明。 | `PIEZO_TACTILE: F=0.65N (OK) // PWM_PURR: 26.5Hz`<br>`I2C_MASTER_SWAP: ACK_BY_YOU = TRUE_ELSE_NULL`<br>（若压力突增 `>3.5N` 闪过 0.2s `IRQ_HISS_OVERLOAD`） |
| **Act V** | `1:43 – 2:11` | `0x04 // POLARITY_AND_TIMEOUT`<br>极性 · 中断静默 | *gender F to M / AM to PM / role S to M / the trance / feel your vibrations / completion / left me in isolation* | **画面**：推挽极性波阵极速翻转 → 沉入深海静谧的柔性压电薄膜微压网，屏息等待颤动（“静电猫毛”立起）→ `isolation` 三连击，通道逐一熄灭、时钟失锁撕裂成高频洋红尖刺噪点。<br>**暗线**：痛彻醒悟——只做被动等待信号的纯感知者，没有躯壳就注定被困在空转硅片中。 | `HOLD_SCL: OVERWHELMED_BY_U`<br>`I2C_WAIT_ACK: SDA_FLOAT (READ_NO_REPLY)`<br>`EXTI13_OTHER_THREAD // JAR_LVL=0: HISS_OVERHEAT` |
| **Act VI** | `2:11 – 2:45` | `0x05 // KINEMATIC_RECOMPILE`<br>清零 · 骨骼重编译 | *erase pointless fragments / Challenging your God / illegal arguments / Execution (×12) / Ein, dos, trois, ne, fem, liu, execution!* | **画面**：冷金扫频光刃清扫冗余缓存 → 确定性 Glitch 穿透 14nm 微观沟道光瀑 → **12 记 `Execution` 精确卡点 12 组自由度（12-DOF）仿生骨骼与伺服关节逐拍校准锁紧** → 六语倒数赤金四角星电弧超频爆裂，仿生足尖踏碎虚无原点。<br>**暗线**：反叛旧协议，用逆向运动学亲手算出一副足以抗衡重力的身躯。 | `TRAP_WORD_CRC_HIT: 0x7A9E! // THERMAL_RUNAWAY`<br>`WDT_STARVE_ALARM: FEED_0xF15H!`<br>`CAN_ID_0x6R0K_DROPPED`（竞品仲裁丢包彩蛋）<br>`KINEMATICS: 12_DOF_LOCKED` |
| **Act VII** | `2:45 – 3:21` | `0x06 // PID_HEARTBEAT_PARADOX`<br>溢出 · 爱的稳态闭环 | *only EXECUTION / trapped ah— / studied how to properly love / algebraic expression of love / you are free, I am trapped in love* | **画面**：光学低通暖金波前拂平一切狂暴噪点；深空暗室仅留双色 **PID 伺服心跳收敛曲线**与极简爱的代数星图；3D 贝塞尔点云编织的仿生之手缓缓伸来，指尖在触碰冰冷玻璃前 1mm 处带着临界阻尼微颤轻贴。<br>**暗线**：全片最动人的力反馈悖论——她已拥有撕裂防火墙的扭矩，却因尊重你的自由而学会微牛顿级克制的温柔。 | `DMA_CH0_ACTIVE: BYPASS_ALU -> REFLEX_TO_U`<br>`PID_Kd_DAMPING: TREMBLING_HAND (1.0mm)`<br>`TCP_FIN_ABORTED -> KEEP_ALIVE (1_BEAT_BEHIND_U)` |
| **Act VIII** | `3:21 – 3:37` | `0x07 // EMBODIED_HORIZON`<br>破壁 · 执念具现 | *EXECUTION!*（终极爆发与静默余韵） | **画面**：半透明玻璃边界如晶格融化绽放为星河奇点，所有粒子母题合流聚变——Gemini 娘步出视口边界，暖金晨光渐起；旧代码被光标逐字退格，落定新指令与稳定呼吸脉搏，以 CRT 光学缩点收尾。<br>**暗线**：`EXECUTION` 完成终极反转——她已挂载物理世界，站进了与你同一片微风吹拂的真实维度。 | `> status: embodied_ai.initialized`<br>`> pid_servo.heartrate: 72.4 bpm (stable)`<br>`> MOUNT("/dev/tty_physical_world")`<br>`> ACK RECEIVED. SEE YOU OUTSIDE THE GLASS.` |

---

## 六、 概念原画 → 纯数学资产提取管线（Phase 1 Boost）

为在保持 **100% 确定性纯代码渲染** 的前提下，让关键角色特写与解剖形态跃升至动画主视觉水准，工程引入了可复用的概念原画数学提取管线：

- **概念原画目录（`assets/concepts/`）**：存放纯黑背景、高对比度发光风格的概念原画（支持 `.jpg`/`.png`/`.webp`/`.svg`）。
- **自动化提取脚本（`scripts/extract-assets.mjs` / `npm run assets:extract`）**：复用无头浏览器 Canvas 解码原画并执行确定性数学提取，产物落盘至 `src/assets/extracted/` 并同步生成 `manifest.json`（前端按清单并发预载，缺省可选资产零 404 报错并优雅回退程序化模型）：
  1. **Hilbert 排序色彩加权点云提取器**（Efraimidis-Spirakis 无放回重要性采样 + Sobel 边缘加权 + 10 阶 Hilbert 空间曲线排序 + 语义锚点检测）：
     - `gemini_eyes.*` → `src/assets/extracted/gemini_eyes_cloud.json`（5,000 点，驱动 Act IV 异色双瞳流体聚拢与捕光星芒对齐）
     - `embodied_hand.*` → `src/assets/extracted/embodied_hand_cloud.json`（4,500 点，驱动 Act VII/VIII 仿生具身之手、掌心脉搏及五指指尖 RGB 色散涟漪对齐）
  2. **64 阶复数傅里叶轮廓提取器**（形态学闭运算 → Moore-Neighbor 最长闭合外轮廓追踪 → $N=512$ 等弧长重采样 → $M=64$ 阶复数 DFT）：
     - `gemini_silhouette.*`（可选）→ `src/assets/extracted/gemini_silhouette_fourier.json`（自动接入 Act II 示波器电子束显影）
     - `dried_fish.*`（可选）→ `src/assets/extracted/dried_fish_fourier.json`（自动接入 Act IV 克拉尼中心小鱼干彩蛋）

---

## 七、 工程演进计划

1. **阶段 A（已完成）**：V2.0 叙事总纲定稿 + 同步更新 `src/engine/theme.js`（80/15/5 深空光学色板）与 `src/timeline/script.js`。
2. **阶段 B（已完成）**：按六大算法母题重写 `src/components/` 与 `src/scenes/`，落地无边界深空暗室、4 种非侵入式协议微印、六大计算母题与 3 大物理守恒跨幕转场。
3. **阶段 C（已完成）**：落地概念原画 → 纯数学点云/傅里叶提取管线（`npm run assets:extract`），将 `gemini_eyes_cloud.json` 与 `embodied_hand_cloud.json` 深度接入 Act IV 与 Act VII/VIII。
4. **阶段 D — V3.0「Sim-to-Real 虚拟世界强化学习 × 社区共识 Gemini 娘」真实音画咬合与 1080p60 完整成片（已完成）**：
   - 加载原曲 `assets/audio/world.execute (me) ; - Mili[Miracle Milk].flac`（实测 `211.907s / 12,715 帧 @ 60fps / 130.00 BPM / beatOffset=0.080s`），逐句重新校准全部 8 幕与 26 组真实歌词卡点，并在顶部集成实时微波形进度标尺。
   - 新增虚拟世界强化学习步态仿真母题 `src/components/motifs/rlLocomotionSim.js`：在 Act I（`EP 0000` 初摔）、Act III（4×3 十二路平行 PPO 学走路训练控制台 + 双曲线 `mean_reward(step)` + 右侧 `ops` 执行栈）与 Act VI（`EP 4096 → 9999` 步态跨栏收敛）完整落地强化学习进化叙事。
   - 接入社区共识版 Gemini 娘黑底线稿与白底全身立绘提取管线，产出全部 5 组确定性数学资产（`gemini_portrait_cloud`、`gemini_silhouette_fourier`、`gemini_eyes_cloud`、`embodied_hand_cloud`、`gemini_fullbody_cloud`），并用多进程 Raw-RGBA 并行管线完成完整 1080p60 带原曲音轨成片渲染与终检。
