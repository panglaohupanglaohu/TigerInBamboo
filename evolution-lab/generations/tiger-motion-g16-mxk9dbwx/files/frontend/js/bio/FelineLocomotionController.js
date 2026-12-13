// 状态机动画驱动器：严格的解剖学行走摆动控制
// 运行时只操纵骨骼旋转矩阵，不触碰几何体与着色器
// 状态：'IDLE'（呼吸/扫视）| 'WALK'（对角步态 / 兔科双跃）| 'ROAR'（昂首张嘴）| 'STALK'（匍匐潜行）
// 步态分支：DIGITIGRADE/UNGULIGRADE 对角交替；SALTATORIAL 双后肢同频蹬跃
import * as THREE from "../../assets/vendor/three/three.module.js";

// 猫科对角步态相位：左后0 → 左前0.25 → 右后0.5 → 右前0.75
const LEGS = [
  { k1: "FL1", k2: "FL2", kF: "FLFoot", phase: 0.25, front: true },
  { k1: "FR1", k2: "FR2", kF: "FRFoot", phase: 0.75, front: true },
  { k1: "BL1", k2: "BL2", kF: "BLFoot", phase: 0.0, front: false },
  { k1: "BR1", k2: "BR2", kF: "BRFoot", phase: 0.5, front: false },
];
const SWING = 0.35; // 【回滚值】旧固定摆动期占比（支撑期 0.65）；GAIT_STRIDE_SOLVE=false 时沿用

// —— 步幅解算（回滚点）——
//   GAIT_STRIDE_SOLVE = true ：步幅由髋-膝-腕链支撑期扫掠解算、摆动期占比随速度变化、支撑期
//                              追加踝部滚动补偿 → 足端 world 速度≈0、爪印与身体位移严格对齐。
//   GAIT_STRIDE_SOLVE = false：还原旧实现（固定 SWING=0.35、步幅硬编码 1.25m、刚性足底无踝补偿）
//                              → 复现「太空步打滑」。tiger.js 相位积分经 solveStrideLen 同步退化。
const GAIT_STRIDE_SOLVE = true;
const LEGACY_STRIDE = 1.25; // 旧硬编码步幅（m/周期），回滚时 tiger.js _gaitCyc 退化到此值

// 髋摆极限与传动比（与 _gait 内字面量同源，供步幅解算复用，避免两处漂移）
const HIP_REAR = 0.42;                          // 髋后摆极限（rotation.x 正=向后摆）
const HIP_FWD = { front: -0.62, hind: -0.48 };  // 髋前探极限（前腿跨幅更深）
const HIP_SCALE = { front: 0.65, hind: 0.55 };  // 肩/髋关节传动比
// 足端支撑期扫掠弧长标定（m）：髋摆幅×有效摆臂长，使任一足在支撑期相对身体的后移量 == 身体在
// 同一支撑期的前移量（world 速度≈0）。参照猫科行走足印间距 0.7~0.85m 取中值。
const FOOT_SWEEP = 0.78;
// 踝部滚动补偿增益：支撑期腕/飞节随髋角反滚，足底切向贴地 → 接触点滚动而非拖滑
const ANKLE_ROLL_GAIN = { front: 0.5, hind: 0.6 };

// —— 飞扑腾空相位（回滚点，唯一开关）——
//   LEAP_AIR_PHASE = true ：_leapPose 读取 ctx.air/ctx.arc，把飞扑展开成可读的四段姿态
//                           （离地展体抬头 → 弧顶收肢 → 落地前掌先探 → 后肢前收缓冲），
//                           体轴带俯仰；tiger.js 枢轴叠加经 leapPose() 共用同一套包络。
//   LEAP_AIR_PHASE = false：还原旧实现 —— _leapPose 只按 k 做线性姿态混合，air/arc 仍是死参数，
//                           虎在空中是一具不变形的刚性平板；leapPose() 返回 null，调用方退回旧分支。
const LEAP_AIR_PHASE = true;

// —— 奔跃腾空/冲击相位（回滚点，唯一开关）——
//   GALLOP_FLIGHT_PHASE = true ：_gallop 改用旋转型落足序列（BL 0.00 → BR 0.10 → FR 0.42 → FL 0.52），
//     支撑期占比 后肢 0.14 / 前肢 0.20 → 一个步态周期内出现两个【全腾空窗】[0.24,0.42]（展体）与
//     [0.72,1.00]（收肢）；窗内躯干上抛 GALLOP_LIFT、四肢收拢（前屈后 gather）；支撑期不再 fold=0，
//     改为触地冲击包络（触地后 0.08 周期内冲到峰值再回弹过伸 → 腕/飞节弹性压缩-回弹，吃掉 2~3 倍体重冲击）；
//     脊柱弓峰相对躯干升降前移 π/2 → 弓背发生在腾空收肢段（g≈0.61）而不是最高点上。
//     相位/包络由 gallopPhase() 单点解算，tiger.js 奔跃枢轴叠加共用同一套 → 两条渲染路径不漂移。
//   GALLOP_FLIGHT_PHASE = false：还原旧实现（_gallop 内 legacyPhase 分支）—— 固定相位 0/0.12/0.55/0.65、
//     SWING=0.45、支撑期 fold=0、Root.y 仅 6cm 且与脊柱波同相；任意时刻至少两腿支撑、从未全腾空，
//     触地那一帧腿从全折叠瞬跳全伸直 → 复现「四根木桩戳地」。
const GALLOP_FLIGHT_PHASE = true;
// 旋转型落足表：td = 触地相位（占一个步态周期），落足顺序 BL → BR → FR → FL
const GALLOP_LEGS = [
  { k1: "FL1", k2: "FL2", kF: "FLFoot", td: 0.52, front: true },
  { k1: "FR1", k2: "FR2", kF: "FRFoot", td: 0.42, front: true },
  { k1: "BL1", k2: "BL2", kF: "BLFoot", td: 0.00, front: false },
  { k1: "BR1", k2: "BR2", kF: "BRFoot", td: 0.10, front: false },
];
const GALLOP_STANCE = { front: 0.20, hind: 0.14 };    // 支撑期占比：前肢承重久、后肢蹬离快
const GALLOP_AIR_WIN = [[0.24, 0.18], [0.72, 0.28]];  // 两个全腾空窗 [起点, 宽度]：展体 / 收肢
const GALLOP_AIR_RAMP = 0.05;                         // 腾空窗进出平滑段（周期占比）
const GALLOP_IMPACT_WIN = 0.08;                       // 触地冲击包络时长（≈31ms @2.6Hz）
const GALLOP_IMPACT_FOLD = 0.55;                      // 冲击期腕/飞节压缩折角上限(rad)
const GALLOP_LIFT = 0.14;                             // 腾空窗躯干上抛(m) —— 腹部真正离地
const GALLOP_DIP = 0.05;                              // 触地冲击躯干下沉(m) —— 落地缓冲
const GALLOP_REACH = { front: -1.02, hind: -0.85 };   // 髋前探极限（前腿跨幅更深）
const GALLOP_TRAIL = { front: 0.80, hind: 0.88 };     // 髋后摆极限

// —— 匍匐/潜行姿态解算（回滚点，唯一开关）——
//   STALK_TUCK_SOLVE = true ：匍匐靠「肩胛前送 + 肘内收 + 躯干下沉」压低重心，四肢始终收在体下投影内。
//     猫科肩带是肌肉悬吊的可动结构而非球窝关节：前肢外展极限 20~30°、后肢髋外展更窄，超过即脱位。
//     故肩外展封顶 0.32rad(≈18°)、髋 0.24rad(≈14°)（验收线 ≤45°）；肘/膝 z 系数由旧「反向回带 +1.25」
//     改为 -0.5（同向内收）→ 肘尖朝后下而非指向体侧；压低身位改由 stanceFlex/fold 折角 + Root 下沉承担。
//     _stalk（STALK/CREEP 状态）、update 的 crouch 分支、tiger.js 枢轴叠加共用 stalkPose() 单点解算，
//     同一姿态只有一处定义 —— 消除「_stalk 注释说少外展、crouch 分支却外展 92°」的互斥双定义。
//   STALK_TUCK_SOLVE = false：还原旧实现 —— ROOT_SPLAY=1.6rad(≈92°) 肩髋大幅外展、下腿反向回带 1.25 倍，
//     四肢横摊如蛛行（画面上是螃蟹/蜘蛛虎）；_stalk 退回 legacy 解算，tiger.js 退回旧的「四肢后压」叠加。
const STALK_TUCK_SOLVE = true;
const ROOT_SPLAY_LEGACY = 1.6;                            // 【回滚值】旧根部外展上限(rad)≈92°
const ROOT_SPLAY = { front: 0.32, hind: 0.24 };           // 新外展上限(rad)：肩≈18°、髋≈14°，均 ≤45°
const ELBOW_TUCK = -0.5;                                  // 肘/膝 z 系数：旧 +1.25 反向回带 → -0.5 同向内收
const CROUCH_FOLD = 0.55;                                 // crouch 肘/膝深折增量(rad)，并入 stanceFlex
const CROUCH_DROP = 0.11;                                 // crouch 躯干下沉增量(m)，并入 stalkPose.low

// —— 耗氧-恢复（喘息）与体重转移模型（回滚点，唯一总开关）——
//   EXERTION_BREATH = true ：
//     ① 引入 ctx.exertion（0..1 氧债）：exertionStep() 单点积分 —— 奔袭/飞扑 +1.5/s，其余按
//        EPOC 恢复消散（满负荷时恰为 -1/8/s，尾段随氧债下降而变慢 → 喘息持续 10~20s 量级）。
//     ② 呼吸频率 lerp(0.27,1.4)Hz（16 → 84 次/分）、振幅 lerp(0.008,0.03)m；相位按 hz 积分，
//        频率变化时不跳相（breathPhaseStep）。
//     ③ 呼吸的主载体改为胸廓/腹壁：Chest.rotation.x += breath*0.05、Mid.rotation.x -= breath*0.03，
//        Root 只保留 BREATH_ROOT_SHARE(30%) 分量 → 肋腹一起一伏，而不是"整只虎上下飘"。
//     ④ 喘息（exertion 高）时下颌目标 0.03→0.12rad，叠加随呼吸起伏与 6.5Hz 高频抖动 → 张口喘。
//     ⑤ 垂直浮动改为 |sin(2π·gait)|（对角步态每周期两次体重转移），并叠加左右支撑相承重差驱动的
//        侧倾 root.rotation.z → 行走时左右交替压重，取代旧的 |脊椎 yaw 波| 弹跳（每周期一次、无因果）。
//   EXERTION_BREATH = false：还原旧实现 —— 呼吸恒 1.7rad/s(≈0.27Hz)、只作用于 Root.y 8mm、
//        弹跳由 Math.abs(脊椎 yaw 波) 驱动、无喘息张口、无体重转移侧倾；exertionStep 恒返回 0，
//        tiger.js 枢轴路径（TIGER_EXERTION_PANT）随之全部退回旧行为。
const EXERTION_BREATH = true;
const EXERTION_GAIN = 1.5;                       // 奔袭/飞扑期氧债累积速率(/s)
const EXERTION_RECOVER = 1 / 8;                  // 恢复期基础消散速率(/s)：满负荷时即诊断卡口径 -dt/8
const BREATH_HZ = { rest: 0.27, pant: 1.4 };     // 呼吸率(Hz)：静息 16 次/分 → EPOC 恢复期 84 次/分
const BREATH_AMP = { rest: 0.008, pant: 0.03 };  // 呼吸振幅(m)：8mm → 30mm
const BREATH_ROOT_SHARE = 0.3;                   // 呼吸分量中留在 Root 平移的比例（其余交给胸腹）
const BREATH_CHEST = 0.05;                       // 胸廓扩张：Chest.rotation.x(rad)
const BREATH_MID = 0.03;                         // 腹壁/腰腹：Mid.rotation.x 反向(rad)
const PANT_JAW = { rest: 0.03, pant: 0.12 };     // 下颌开度(rad)：静息微张 → 喘息大张
const PANT_JITTER = { amp: 0.035, hz: 6.5 };     // 喘息高频抖动(rad, Hz)
const PANT_GATE = 0.12;                          // 低于此氧债不再表现为喘息（收兵阈值）
const WEIGHT_SHIFT = 0.09;                       // 对角支撑相承重差 → 侧倾增益(rad)
const WALK_BOB = 0.02;                           // 每周期两次体重转移的垂直起伏(m)

// —— 骨骼安全访问（回滚点，唯一开关）——
//   BONE_SAFE_ACCESS = true ：所有 boneMap.get() 统一经 boneAt() 访问器取值，写入前一律做存在性判断。
//     缺骨时该关节静默不动（"该关节不动"降级），update 全程不抛异常 → DIGITIGRADE / UNGULIGRADE /
//     SALTATORIAL 任意异构装配都不会中断动画帧（不再"缺骨即整帧冻结 + 控制台每帧 TypeError"）。
//     update 入口另做一次主链能力探测：缺 FL1 即判定装配不兼容，直接 return，且只 warn 一次（WeakSet 去重）。
//   BONE_SAFE_ACCESS = false：还原旧实现语义 —— boneAt() 在缺骨时抛 TypeError（等价于旧的裸解引用
//     `boneMap.get(k).rotation.x`），整帧动画冻结、控制台逐帧报错；入口能力探测同时失效。
//     回滚方式：把本常量改为 false（或整体 revert 本文件），其余常量与步态/呼吸/奔跃逻辑一律不动。
const BONE_SAFE_ACCESS = true;
const _incompatibleRigs = new WeakSet(); // 已告警过的 boneMap：缺主链只 warn 一次，不逐帧刷屏

/** 统一骨骼访问器：name → Bone（缺骨返回 undefined，调用点自行 if(b) 降级）。
 *  BONE_SAFE_ACCESS=false 时缺骨即抛 —— 忠实还原修复前"裸解引用炸整帧"的失败模式，供回滚对照。 */
function boneAt(boneMap, name) {
  const b = boneMap.get(name);
  if (!b && !BONE_SAFE_ACCESS) {
    throw new TypeError(`[FelineLocomotionController] 缺骨 "${name}"：装配异构且未做存在性保护`);
  }
  return b;
}

/** 触地冲击包络：u=0 触地 → 0.04 压缩峰值 → 0.08 归零 → 0.12 回弹过伸(-0.32) → 0.16 归零。
 *  模拟腕/飞节在 2~3 倍体重冲击下的弹性压缩-回弹，取代旧实现「支撑期 fold=0」的刚性落地。 */
function gallopImpactEnv(u) {
  const W = GALLOP_IMPACT_WIN;
  if (u < 0 || u > W * 2) return 0;
  const compress = Math.sin(Math.PI * Math.min(u / W, 1));
  const rebound = u > W ? -0.32 * Math.sin(Math.PI * (u - W) / W) : 0;
  return compress + rebound;
}

export class FelineLocomotionController {
  /**
   * @param {Map} boneMap - 装配器输出的 name → Bone 索引
   * @param {Object} ctx - { time, dt, state, gait, moving }
   *   time: 累计时钟(s)；dt: 帧间隔；state: 'IDLE'|'WALK'|'ROAR'
   *   gait: 步态周期相位 0..1（由移动速度积分）；moving: 移动混合因子 0..1
   */
  static update(boneMap, ctx) {
    if (!boneMap || boneMap.size === 0) return;
    // —— 主链能力探测：FL1（前肢主链）缺失即说明这套装配与猫科步态控制器不兼容 ——
    //   与其在某个关节上炸掉整帧（虎定住 + 每帧 TypeError），不如整帧跳过：骨骼保持装配器给的
    //   静止姿态，动画循环照常推进。警告按 boneMap 去重（WeakSet），只报一次，避免逐帧刷屏。
    if (BONE_SAFE_ACCESS && !boneMap.has("FL1")) {
      if (!_incompatibleRigs.has(boneMap)) {
        _incompatibleRigs.add(boneMap);
        console.warn("[FelineLocomotionController] 装配缺主链骨 FL1，跳过骨骼驱动（该骨架不兼容猫科步态控制器）");
      }
      return;
    }
    const { time: t, dt, state, gait, moving = 1, anatomyType = "DIGITIGRADE",
            gaitAmp = 1, spineAmp = 1, tailAmp = 1, leap = 0, air = 0, arc = 0 } = ctx;

    // —— 耗氧-呼吸相位：必须在所有分支（含 STALK/CREEP 与 crouch 早退）之前积分 ——
    //   否则匍匐/思量低伏期呼吸相位冻结，扑空后"站定喘息"恰好走的就是那条早退分支。
    //   相位存 root.userData（每具骨架独立）并回写 ctx，调用方也可自带持久相位。
    const B = FelineLocomotionController.breathModel(ctx.exertion ?? 0);
    const rootB = boneMap.get("Root");
    const breathPhase = FelineLocomotionController.breathPhaseStep(
      ctx.breathPhase ?? rootB?.userData?.breathPhase ?? 0, dt, B.e);
    ctx.breathPhase = breathPhase;
    if (rootB) rootB.userData.breathPhase = breathPhase;
    const breath = Math.sin(breathPhase * Math.PI * 2);   // -1..1：吸 → 呼

    // 匍匐潜行 / 实验室匍匐：独立状态分支，完全自管姿态（避开行走/匍匐通用逻辑冲突）
    if (state === "STALK" || state === "CREEP") { this._stalk(boneMap, { ...ctx, state: "STALK" }); return; }

    // —— 匍匐强度 crouch：与 _stalk 合并为同一实现（不再另立外展分支）——
    //   旧实现在下方另立一套「ROOT_SPLAY=1.6rad(≈92°) 肩髋外展 + 下腿反向回带 1.25」的蛛行分支，
    //   与 _stalk 的文档注释（"慢、低、稳、少抬爪，而不是爬行动物式外展"）互斥，渲染结果取决于走哪条。
    //   现统一交给 _stalk：肩胛前送 + 肘内收 + 躯干下沉，肩/髋外展封顶 0.32/0.24rad（≈18°/14°），
    //   肘尖朝后下、四肢收在体下投影内。blend=cz → 与当前步态平滑混合，低匍匐不破坏行走/奔跃/飞扑。
    const czIn = ctx.crouch ?? 0;
    if (czIn > 0.02 && STALK_TUCK_SOLVE && !(ctx.leap > 0.02)
        && ctx.locomotion !== "gallop" && anatomyType !== "SALTATORIAL") {
      this._stalk(boneMap, { ...ctx, state: "STALK", crouch: czIn, blend: czIn });
      return;
    }

    // —— 脊椎：行进时沿体长轻微 S 形波动（缺骨的那一节静默不动，不再裸解引用）——
    const wave = Math.sin(gait * Math.PI * 2);
    const sway = state === "WALK" ? moving : 0;
    const pelvisB = boneAt(boneMap, "Pelvis");
    const midB = boneAt(boneMap, "Mid");
    const chestB = boneAt(boneMap, "Chest");
    if (pelvisB) pelvisB.rotation.y = wave * 0.04 * sway * spineAmp;
    if (midB) midB.rotation.y = Math.sin(gait * Math.PI * 2 - 0.6) * 0.05 * sway * spineAmp;
    if (chestB) chestB.rotation.y = Math.sin(gait * Math.PI * 2 - 1.2) * 0.04 * sway * spineAmp;
    const root = boneAt(boneMap, "Root");

    // —— 耗氧-呼吸的 Root 分量 + 体重转移 ——
    //   呼吸只保留 BREATH_ROOT_SHARE(30%) 在 Root 平移（其余由胸腹承担，见步态之后的 chest/mid 增量）；
    //   垂直浮动改为 |sin(2π·gait)| —— 对角步态每周期两次体重转移，取代旧的 |脊椎 yaw 波| 弹跳
    //   （把扭转振幅当弹跳来源、物理无因果、且每周期只弹一次）。
    const W = FelineLocomotionController.weightShift(
      gait, moving, FelineLocomotionController.swingRatio(moving));
    const bobAmp = state === "WALK" ? WALK_BOB * sway * spineAmp : 0;
    if (root) {
      if (EXERTION_BREATH) {
        root.position.y = root.userData.baseY
          + breath * B.amp * BREATH_ROOT_SHARE
          + bobAmp * W.bob;
      } else {
        // 【回滚分支】旧实现：恒定 1.7rad/s(≈0.27Hz) 呼吸、只平移 Root 8mm、弹跳由 |脊椎 yaw 波| 驱动
        root.position.y = root.userData.baseY + Math.sin(t * 1.7) * 0.008 + Math.abs(wave) * 0.02 * sway * spineAmp;
      }
    }
    if (root) root.rotation.x *= Math.max(0, 1 - (dt ?? 0.016) * 5);

    // —— 四肢（leap 姿态在末尾统一覆盖） ——
    if (state === "WALK" && !(ctx.leap > 0.02)) {
      if (anatomyType === "SALTATORIAL") this._hop(boneMap, gait, moving * gaitAmp);
      else if (ctx.locomotion === "gallop") this._gallop(boneMap, gait, moving * gaitAmp);
      else this._gait(boneMap, gait, moving * gaitAmp);
    } else if (!(ctx.leap > 0.02)) this._legsRelax(boneMap, dt);

    // —— 呼吸驱动胸腹（肋腹一起一伏）：吸气胸廓抬起、腹壁/腰腹反向下沉 ——
    //   必须放在步态之后：_gallop/_hop 会绝对重写 Mid/Chest.rotation.x，先写会被整段覆盖掉。
    if (EXERTION_BREATH) {
      const k = 0.3 + 0.7 * B.e;                 // 静息 30% → 喘息满幅
      const chest = boneAt(boneMap, "Chest"), mid = boneAt(boneMap, "Mid");
      if (chest) chest.rotation.x += breath * BREATH_CHEST * k;
      if (mid) mid.rotation.x -= breath * BREATH_MID * k;
    }

    // —— 匍匐·蛛行【回滚分支】：仅 STALK_TUCK_SOLVE=false 时执行 ——
    //   旧实现：肘膝深折 + 肩髋 ROOT_SPLAY=1.6rad(≈92°) 大幅外展、下腿反向回带 1.25 倍。
    //   解剖学不可能（猫科前肢外展极限 20~30°、后肢髋外展更窄），画面上是四条腿横摊的蜘蛛虎；
    //   且与 _stalk 的"少外展"注释互斥。整段保留仅为可还原，默认不再执行。
    const cz = ctx.crouch ?? 0;
    if (cz > 0.02 && !STALK_TUCK_SOLVE) {
      const kb = cz * 1.0;  // 肘/膝深折（托住下沉的躯干，防爪没入雪中）
      const kf = cz * 0.35; // 腕/飞节随折抬爪
      for (const n of ["FL2", "FR2", "BL2", "BR2"]) {
        const b = boneMap.get(n);
        if (b) b.rotation.x += kb;
      }
      for (const n of ["FLFoot", "FRFoot", "BLFoot", "BRFoot"]) {
        const b = boneMap.get(n);
        if (b) b.rotation.x += kf;
      }
      const ROOT_SPLAY = ROOT_SPLAY_LEGACY; // 根部外展上限(rad)，≈92°（旧值）
      for (const L of LEGS) {
        const splay = ROOT_SPLAY * cz * (L.front ? 1 : 0.9);
        const sideSign = L.k1[1] === "L" ? -1 : 1; // 左肢外摆为负 z 旋，右肢反之
        const k1 = boneMap.get(L.k1), k2 = boneMap.get(L.k2);
        if (k1) k1.rotation.z = sideSign * splay;               // 肩/髋：大幅外展，肘/膝尖朝体侧
        if (k2) k2.rotation.z = -sideSign * splay * 1.25;       // 肘/膝：反向回带更多，爪落回体下
      }
      if (root) root.position.y -= cz * 0.08;
    } else if (cz > 0.02) {
      // 奔跃/飞扑/兔形目分支下的匍匐（上方已 early-return 的情形除外）：只加深折角 + 下沉躯干，
      // 绝不施加肩髋外展 —— 旧实现在此也外展 92°，是"蜘蛛虎"的另一处来源。
      const kb = cz * CROUCH_FOLD;  // 肘/膝深折 0.55rad：托住下沉的躯干，爪不落雪
      const kf = cz * 0.35;         // 腕/飞节随折抬爪
      for (const n of ["FL2", "FR2", "BL2", "BR2"]) {
        const b = boneMap.get(n);
        if (b) b.rotation.x += kb;
      }
      for (const n of ["FLFoot", "FRFoot", "BLFoot", "BRFoot"]) {
        const b = boneMap.get(n);
        if (b) b.rotation.x += kf;
      }
      if (root) root.position.y -= cz * CROUCH_DROP; // 0.11m：取消外展后身位抬高，靠下沉补回
    } else {
      // 非匍匐：腿根/膝 z 旋回正（步态每帧只写 x，z 须显式复位）
      const k = Math.max(0, 1 - (dt ?? 0.016) * 5);
      for (const L of LEGS) {
        const k1 = boneMap.get(L.k1), k2 = boneMap.get(L.k2);
        if (k1) k1.rotation.z *= k;
        if (k2) k2.rotation.z *= k;
      }
    }

    // —— 雪面打滑：足底侧向打滑 + 躯干侧倾摆动（仅当环境雪面易滑且正在行进）——
    // 由 ctx.env 传入：{ isSnow, slick }。slick 0(抓地)..1(极滑)。
    const slick = ctx.env?.slick ?? 0;
    const onSnow = (ctx.env?.isSnow ?? false) || slick > 0.3;
    // 体重转移侧倾：左右支撑相承重差驱动（+z 旋 = 左侧下沉 = 重量压向左对角）。
    // 奔跃腾空占比高，侧倾减半以免读成"翻覆"；EXERTION_BREATH=false 时恒 0 → 完全旧行为。
    const rollW = (EXERTION_BREATH && state === "WALK")
      ? W.roll * sway * (ctx.locomotion === "gallop" ? 0.4 : 1)
      : 0;
    if (onSnow && state === "WALK") {
      const skid = Math.sin(t * 6.3) * slick * 0.5;        // 周期性侧向打滑
      const lean = Math.sin(t * 4.1 + 0.7) * slick * 0.06; // 躯干轻微侧倾
      if (root) root.rotation.z = lean + rollW;
      for (const L of LEGS) {
        const foot = boneMap.get(L.kF);
        if (foot) foot.rotation.z = skid * (L.k1[1] === "L" ? -1 : 1);
      }
    } else if (root) {
      const kz = Math.max(0, 1 - (dt ?? 0.016) * 6);
      root.rotation.z += (rollW - root.rotation.z) * Math.min(1, (dt ?? 0.016) * 12);
      for (const L of LEGS) { const foot = boneMap.get(L.kF); if (foot) foot.rotation.z *= kz; }
    }

    // —— 头颈（缺骨则该项静默不动，绝不因缺骨中断整帧）——
    const Neck = boneAt(boneMap, "Neck"), Head = boneAt(boneMap, "Head"), Jaw = boneAt(boneMap, "Jaw");
    // 下颌开度：静息 0.03rad 微张 → 喘息 0.12rad 大张，叠加随呼吸起伏与 6.5Hz 高频抖动。
    // exertion=0 时 J.target 与旧式 `0.03 + sin(t*1.7)*0.015` 逐项相同 → 静息行为零变化。
    const J = FelineLocomotionController.pantJaw(ctx.exertion ?? 0, breathPhase, t);
    if (state === "ROAR") {
      // 咆哮：昂首 + 下颌大张
      if (Neck) {
        Neck.rotation.x += (-0.22 - Neck.rotation.x) * Math.min(dt * 3, 1);
        Neck.rotation.y += (0 - Neck.rotation.y) * Math.min(dt * 3, 1);
      }
      if (Head) Head.rotation.x += (-0.15 - Head.rotation.x) * Math.min(dt * 3, 1);
      if (Jaw) Jaw.rotation.x += (0.45 - Jaw.rotation.x) * Math.min(dt * 6, 1);
    } else if (state === "IDLE") {
      // 驻足：昂首远眺、缓慢扫视；下颌随呼吸微张，耗氧未平时张口喘息
      if (Neck) {
        Neck.rotation.y += (Math.sin(t * 0.9) * 0.4 - Neck.rotation.y) * Math.min(dt * 3, 1);
        Neck.rotation.x += (-0.18 - Neck.rotation.x) * Math.min(dt * 3, 1);
      }
      if (Head) Head.rotation.y += (Math.sin(t * 0.7) * 0.25 - Head.rotation.y) * Math.min(dt * 3, 1);
      if (Jaw) Jaw.rotation.x += (J.target - Jaw.rotation.x) * Math.min(dt * 6, 1);
    } else {
      // 巡游：平视、小幅扫视；奔袭后仍在恢复期则边巡游边喘
      if (Neck) {
        Neck.rotation.y += (Math.sin(t * 0.55) * 0.22 - Neck.rotation.y) * Math.min(dt * 2, 1);
        Neck.rotation.x += (0.03 - Neck.rotation.x) * Math.min(dt * 2, 1);
      }
      if (Head) Head.rotation.y += (Math.sin(t * 0.4) * 0.15 - Head.rotation.y) * Math.min(dt * 2, 1);
      if (Jaw) Jaw.rotation.x += (J.target - Jaw.rotation.x) * Math.min(dt * 6, 1);
    }

    // —— 尾：五节链甩鞭 —— 行进与步态耦合、驻足以时间摆动；
    // 根→梢相位延迟 0.45rad、振幅递增（甩鞭流体波浪），尾尖保持上翘
    const waveT = state === "WALK" ? gait * Math.PI * 2 : t * 1.4;
    const tailSway = (state === "WALK" ? moving : 0.55) * tailAmp;
    for (let i = 1; i <= 5; i++) {
      const tb = boneMap.get(`Tail${i}`);
      if (!tb) break;
      tb.rotation.y = Math.sin(waveT - (i - 1) * 0.45) * (0.1 + i * 0.07) * tailSway;
    }
    const tail1 = boneAt(boneMap, "Tail1"), tail5 = boneAt(boneMap, "Tail5");
    if (tail1) tail1.rotation.x = 0.06 + Math.cos(waveT * 2) * 0.05; // 尾根微起伏
    if (tail5) tail5.rotation.x = 0.22; // 尾尖自信上翘

    // —— 兔耳（仅 SALTATORIAL 装配）：静时微颤，跃时随蹬地冲量惯性后仰 ——
    const earL = boneMap.get("Ear_L"), earR = boneMap.get("Ear_R");
    if (earL && earR) {
      const lag = state === "WALK" ? Math.max(0, Math.sin(gait * Math.PI * 2)) * 0.35 * moving * gaitAmp : 0;
      earL.rotation.x = -0.05 - lag + Math.sin(t * 2.3) * 0.04;
      earR.rotation.x = -0.05 - lag + Math.sin(t * 2.3 + 0.3) * 0.04;
    }

    // —— 飞跃姿态：末帧统一覆盖（优先级最高）——
    //    air/arc 是腾空相位（air 0 起跳→1 弧顶→0 落地；arc 0 起跳→1 落地），
    //    交给 _leapPose 展开成展体/收肢/前探/后收四段包络 —— 不再是死参数。
    if (leap > 0.02) this._leapPose(boneMap, leap, { ...ctx, air, arc });
  }

  /** 匍匐/潜行姿态解算（纯函数，不触碰骨骼）：肩胛前送 + 肘内收 + 躯干下沉，四肢收在体下投影内。
   *  猫科肩带是肌肉悬吊的可动结构而非球窝关节：前肢外展极限 20~30°、后肢髋外展更窄，超过即脱位。
   *  因此压低身位靠「折角 + 下沉」，外展只保留"后足贴前足轨迹"所需的贴印量：肩 ≤0.32rad(≈18°)、
   *  髋 ≤0.24rad(≈14°)，均远低于 45° 验收线；肘/膝 z 同向内收（系数 -0.5）→ 肘尖朝后下而非指向体侧。
   *  _stalk / update 的 crouch 分支 / tiger.js 枢轴叠加共用此解算，同一姿态只有一处定义 ——
   *  不再出现「注释说少外展、代码却外展 92°」的互斥双定义。
   *  ctx.crouch：匍匐强度 0..1（0=直立步态、1=满匍匐）。返回 legs 与 GALLOP_LEGS 同序（FL,FR,BL,BR）。
   *  STALK_TUCK_SOLVE=false 时返回 null，调用方据此退回旧的 ROOT_SPLAY 外展实现。 */
  static stalkPose(gait = 0, ctx = {}) {
    if (!STALK_TUCK_SOLVE) return null;
    return FelineLocomotionController._stalkSolve(gait, ctx, false);
  }

  /** 匍匐姿态内层解算：legacy=true 逐项还原旧 _stalk（旧折角、旧 trackSplay 外展、旧反向回带 0.72、
   *  creepLow 上限 0.32）；legacy=false 为新的「肘内收 + 躯干下沉」实现。两条分支共用同一套四拍落足
   *  与盆-胸 S 波，回滚只换常量、不换结构 —— 避免再长出第二份实现。 */
  static _stalkSolve(gait = 0, ctx = {}, legacy = false) {
    const g = ((gait ?? 0) % 1 + 1) % 1;
    const phase = g * Math.PI * 2;
    const cz = legacy ? 0 : THREE.MathUtils.clamp(ctx.crouch ?? 0, 0, 1);
    const gaitAmp = THREE.MathUtils.clamp(ctx.gaitAmp ?? 0.82, 0.45, 1.15);
    const stepLen = THREE.MathUtils.clamp(ctx.stepLen ?? 0.16, 0.06, 0.28);
    // 重心压低但保留胸腹离地：虎是伏击潜行，不是腹部拖地爬行。
    // 取消 92° 外展后身位会抬高 → crouch 每满一分多沉 CROUCH_DROP，把身位损失补回来。
    const low = THREE.MathUtils.clamp((ctx.creepLow ?? 0.2) + cz * CROUCH_DROP, 0.08, legacy ? 0.32 : 0.43);
    const directRegister = THREE.MathUtils.clamp(ctx.directRegister ?? 0.85, 0, 1);
    const lean = THREE.MathUtils.clamp(ctx.lean ?? 0.12, -0.05, 0.32);
    const ease = (x) => x * x * (3 - 2 * x);
    // 四拍序列：同侧后足紧跟前足之后进入摆动，形成"贴印"感（后足落进前足爪印）
    const hindDelay = THREE.MathUtils.lerp(0.18, 0.27, directRegister);
    const swingWindow = THREE.MathUtils.lerp(0.2, 0.26, 1 - directRegister);
    const trackSplay = THREE.MathUtils.lerp(0.18, 0.08, directRegister);
    const table = [
      { k1: "FL1", k2: "FL2", kF: "FLFoot", front: true, side: -1, beat: 0 },
      { k1: "FR1", k2: "FR2", kF: "FRFoot", front: true, side: 1, beat: 0.5 },
      { k1: "BL1", k2: "BL2", kF: "BLFoot", front: false, side: -1, beat: hindDelay },
      { k1: "BR1", k2: "BR2", kF: "BRFoot", front: false, side: 1, beat: (0.5 + hindDelay) % 1 },
    ];
    const legs = [];
    for (const L of table) {
      const p = ((g - L.beat) % 1 + 1) % 1;
      const inSwing = p < swingWindow;
      const s = inSwing ? ease(p / swingWindow) : ease((p - swingWindow) / (1 - swingWindow));
      const reach = stepLen * (L.front ? 2.25 : 1.9) * gaitAmp;
      const hipX = inSwing
        ? THREE.MathUtils.lerp(0.22, -reach, s)
        : THREE.MathUtils.lerp(-reach, 0.22, s);
      const lift = inSwing ? Math.sin(Math.PI * s) : 0;
      // 支撑折角 = 压低身位的主力（取代旧「外展 92°」）：肘/膝深折把躯干托在四肢之间，
      // crouch 越满折得越深（旧 crouch 分支的 += cz*0.55 并入此处），爪始终落在体下投影内。
      const stanceFlex = (L.front ? 0.34 + low * 0.75 : 0.42 + low * 0.68) + cz * CROUCH_FOLD;
      const fold = stanceFlex + lift * (L.front ? 0.36 : 0.32);
      // 肩/髋外展：解剖学上限封顶，只保留贴印所需的极小量（≤45° 验收线）
      const splay = legacy
        ? trackSplay * (L.front ? 0.75 : 0.9)
        : Math.min(trackSplay * (L.front ? 0.75 : 0.9), ROOT_SPLAY[L.front ? "front" : "hind"]);
      legs.push({
        k1: L.k1, k2: L.k2, kF: L.kF, front: L.front, side: L.side,
        hipX, fold, lift, splay,
        footX: (L.front ? 0.08 : 0.14) + lift * 0.16 - hipX * 0.16,
        splayZ1: L.side * splay,                 // 肩/髋：小幅外展（≤18°/14°）
        splayZ2: legacy ? -L.side * splay * 0.72 // 肘/膝：旧反向回带
          : -L.side * splay * ELBOW_TUCK,        // 新：同向内收（系数 -0.5）→ 肘尖朝后下
        splayZF: -L.side * splay * 0.28,         // 腕/飞节：随之内收
      });
    }
    return {
      g, cz, low, lean, phase, gaitAmp, legacy,
      rootY: -low + Math.sin(phase * 2) * 0.008,
      rootPitch: -lean * 0.1,
      spine: {
        pelvisY: -Math.sin(phase) * 0.1 * gaitAmp, pelvisX: -0.03,
        midY: Math.sin(phase + 0.45) * 0.14 * gaitAmp, midX: 0.04 + low * 0.16,
        chestY: Math.sin(phase + 0.95) * 0.12 * gaitAmp, chestX: 0.03 + lean * 0.12,
      },
      legs,
    };
  }

  /** 猫科潜行 STALK：低重心、四拍落足、肩胛参与步长、后足尽量贴近前足轨迹。
   *  依据：猫在隐蔽接近时会降低质心与髋高，采用更均匀的四足落点来换稳定；
   *  虎是伏击型猎手，因此这里模拟“慢、低、稳、少抬爪”，而不是爬行动物式外展。
   *  姿态全部由 _stalkSolve() 单点解算（update 的 crouch 分支与 tiger.js 枢轴叠加共用同一套）：
   *  肩胛前送 + 肘内收 + 躯干下沉，肩/髋外展封顶 0.32/0.24rad（≈18°/14°，≤45° 验收线），
   *  肘/膝 z 同向内收 → 肘尖朝后下，四肢始终收在体下投影内 —— 代码与注释同一套定义，不再有第二套。
   *  ctx.crouch：匍匐强度 0..1；ctx.blend：与当前姿态的混入权重（缺省 1 = 完全覆盖，保持 STALK 状态原行为）。 */
  static _stalk(boneMap, ctx) {
    const S = FelineLocomotionController._stalkSolve(ctx.gait ?? 0, ctx, !STALK_TUCK_SOLVE);
    const w = THREE.MathUtils.clamp(ctx.blend ?? 1, 0, 1);
    const root = boneAt(boneMap, "Root");
    if (root) {
      root.position.y = THREE.MathUtils.lerp(root.position.y, root.userData.baseY + S.rootY, w);
      root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, S.rootPitch, w);
    }

    // —— 脊椎：盆-胸反相小幅 S 波，肩区前送来补足潜行步长；腰背随 low 压低成一条流畅弧线 ——
    const pelvis = boneAt(boneMap, "Pelvis");
    const mid = boneAt(boneMap, "Mid");
    const chest = boneAt(boneMap, "Chest");
    if (pelvis) {
      pelvis.rotation.y = THREE.MathUtils.lerp(pelvis.rotation.y, S.spine.pelvisY, w);
      pelvis.rotation.x = THREE.MathUtils.lerp(pelvis.rotation.x, S.spine.pelvisX, w);
    }
    if (mid) {
      mid.rotation.y = THREE.MathUtils.lerp(mid.rotation.y, S.spine.midY, w);
      mid.rotation.x = THREE.MathUtils.lerp(mid.rotation.x, S.spine.midX, w);
    }
    if (chest) {
      chest.rotation.y = THREE.MathUtils.lerp(chest.rotation.y, S.spine.chestY, w);
      chest.rotation.x = THREE.MathUtils.lerp(chest.rotation.x, S.spine.chestX, w);
    }

    // 四肢：髋/肩小幅外展（封顶 18°/14°）+ 肘/膝深折内收 —— 爪落在体下投影内，绝不横摊
    for (const L of S.legs) {
      const k1 = boneAt(boneMap, L.k1), k2 = boneAt(boneMap, L.k2), foot = boneAt(boneMap, L.kF);
      if (k1) {
        k1.rotation.x = THREE.MathUtils.lerp(k1.rotation.x, L.hipX * (L.front ? 0.72 : 0.62), w);
        k1.rotation.z = THREE.MathUtils.lerp(k1.rotation.z, L.splayZ1, w);
      }
      if (k2) {
        k2.rotation.x = THREE.MathUtils.lerp(k2.rotation.x, L.fold, w);
        k2.rotation.z = THREE.MathUtils.lerp(k2.rotation.z, L.splayZ2, w);
      }
      if (foot) {
        foot.rotation.x = THREE.MathUtils.lerp(foot.rotation.x, L.footX, w);
        foot.rotation.z = THREE.MathUtils.lerp(foot.rotation.z, L.splayZF, w);
      }
    }

    // —— 头颈：前低、视线锁定；颈部对冲胸腰扭动，避免头像被身体甩走 ——
    const neck = boneAt(boneMap, "Neck"), head = boneAt(boneMap, "Head"), jaw = boneAt(boneMap, "Jaw");
    const midY = mid ? mid.rotation.y : 0, chestY = chest ? chest.rotation.y : 0;
    if (neck) {
      neck.rotation.x = THREE.MathUtils.lerp(neck.rotation.x, 0.18 + S.lean * 0.42, w);
      neck.rotation.y = THREE.MathUtils.lerp(neck.rotation.y, -(midY * 0.7 + chestY), w);
    }
    if (head) {
      const neckY = neck ? neck.rotation.y : 0;
      head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0.08 + S.lean * 0.5, w);
      head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, -neckY * 0.22, w);
    }
    if (jaw) {
      // 喘息：匍匐/思量低伏时同样张口喘（扑空后的"站定喘息"走的正是这条低伏分支）。
      // exertion=0 时 open=0 → 目标仍是旧值 0.02，静息潜行行为零变化。
      const J = FelineLocomotionController.pantJaw(ctx.exertion ?? 0, ctx.breathPhase ?? 0, ctx.time ?? 0);
      jaw.rotation.x = THREE.MathUtils.lerp(jaw.rotation.x, 0.02 + J.open, w);
    }

    // —— 尾：低位配平，小幅相位延迟扫尾，避免潜行时尾尖过度兴奋 ——
    const tailAmp = THREE.MathUtils.clamp(ctx.tail ?? 0.18, 0, 0.5);
    for (let i = 1; i <= 5; i++) {
      const tb = boneMap.get(`Tail${i}`);
      if (!tb) break;
      tb.rotation.x = THREE.MathUtils.lerp(tb.rotation.x, 0.2 + S.low * 0.45 - i * 0.012, w);
      tb.rotation.y = THREE.MathUtils.lerp(tb.rotation.y, Math.sin(S.phase - i * 0.38) * (0.05 + i * 0.025) * tailAmp, w);
    }
  }

  /** 奔跃相位解算（纯函数，不触碰骨骼）：旋转型落足序列 + 两个全腾空窗 + 触地冲击压缩-回弹 + 弓-展行波。
   *  两条渲染路径共用：_gallop（髋/膝/腕三节骨骼 rig）与 tiger.js 奔跃枢轴叠加（单节腿枢轴 + 躯干升降/俯仰），
   *  保证「骨骼虎」与「湖沼虎枢轴」相位完全一致，不会两处漂移。
   *  返回 { g, m, extend, gather, flight, lift, pitch, archMid, archChest, archPelvis, legs[] }；
   *  legs[i] 与 GALLOP_LEGS 同序（FL,FR,BL,BR —— 与 tiger.js anatomyLegs 一致）：
   *  { td, u, stance, impact, hipX, fold, footX }，角度/升抛均已乘 moving。
   *  GALLOP_FLIGHT_PHASE=false 时返回 null，调用方据此退回旧的刚性奔跃分支。 */
  static gallopPhase(gait = 0, moving = 1) {
    if (!GALLOP_FLIGHT_PHASE) return null;
    const g = ((gait ?? 0) % 1 + 1) % 1;
    const m = THREE.MathUtils.clamp(moving ?? 1, 0, 1);
    // 环形窗包络：窗内 0→1→0 平滑梯形（进出各 GALLOP_AIR_RAMP）
    const envWin = (x, a, w) => {
      const d = ((x - a) % 1 + 1) % 1;
      if (d > w) return 0;
      return Math.min(THREE.MathUtils.smoothstep(d, 0, GALLOP_AIR_RAMP),
        1 - THREE.MathUtils.smoothstep(d, w - GALLOP_AIR_RAMP, w));
    };
    const extend = envWin(g, GALLOP_AIR_WIN[0][0], GALLOP_AIR_WIN[0][1]); // 展体腾空 [0.24,0.42]
    const gather = envWin(g, GALLOP_AIR_WIN[1][0], GALLOP_AIR_WIN[1][1]); // 收肢腾空 [0.72,1.00]
    const flight = Math.max(extend, gather);
    // 弓-展行波：取样相位前移 π/2（=0.25 周期）→ 弓峰落在 g≈0.61（后肢蹬离、四肢开始收拢），
    // 展峰落在 g≈0.08（后肢蹬伸推地）；躯干升降峰在窗中点 0.33/0.86 —— 弓背不再与最高点同相。
    const LEAD = 0.25;
    const archAt = (x) => {
      const y = ((x + LEAD) % 1 + 1) % 1;
      return envWin(y, GALLOP_AIR_WIN[1][0], GALLOP_AIR_WIN[1][1])
        - 0.85 * envWin(y, GALLOP_AIR_WIN[0][0], GALLOP_AIR_WIN[0][1]);
    };
    const legs = [];
    let sink = 0;
    for (const L of GALLOP_LEGS) {
      const D = GALLOP_STANCE[L.front ? "front" : "hind"];
      const u = ((g - L.td) % 1 + 1) % 1;   // 距本腿触地的周期进度
      const reach = GALLOP_REACH[L.front ? "front" : "hind"];
      const trail = GALLOP_TRAIL[L.front ? "front" : "hind"];
      let hipX, fold, footX, impact = 0;
      if (u < D) {
        // 支撑期：触地前探 → 蹬地后摆；叠加冲击包络（腕/飞节弹性压缩-回弹），不再是 fold=0 刚性
        const s = u / D;
        hipX = THREE.MathUtils.lerp(reach, trail, s);
        impact = gallopImpactEnv(u);
        fold = impact * GALLOP_IMPACT_FOLD;
        footX = -impact * (L.front ? 0.40 : 0.32) - hipX * 0.18; // 触地腕/飞节下沉 → 回弹上顶
        sink += impact * (L.front ? 1 : 0.55);  // 前肢承重：下沉更明显；回弹段为负 → 躯干再弹起
      } else {
        // 摆动期：后摆 → 前探，折肢防蹭地
        const s = (u - D) / (1 - D);
        const e = s * s * (3 - 2 * s);
        hipX = THREE.MathUtils.lerp(trail, reach, e);
        fold = Math.sin(Math.PI * s) * (L.front ? 1.02 : 1.14);
        footX = fold * 0.42;
      }
      // 腾空收肢/展体：收肢窗内前屈后 gather（四肢向体轴收拢），展体窗内前后放开
      fold += gather * (L.front ? 0.50 : 0.70);
      const air = L.front ? gather * 0.22 - extend * 0.22 : gather * -0.34 + extend * 0.26;
      legs.push({
        td: L.td, u, stance: u < D, impact,
        hipX: (hipX + air) * m, fold: fold * m, footX: footX * m,
      });
    }
    return {
      g, m, extend, gather, flight,
      // 躯干垂直：腾空窗上抛（腹部离地）− 触地冲击下沉（缓冲），回弹段自动上顶
      lift: (flight * GALLOP_LIFT - THREE.MathUtils.clamp(sink, -0.6, 1.4) * GALLOP_DIP) * m,
      pitch: (-0.06 * gather + 0.05 * extend) * m,  // 收肢段前躯抬起、展体段压平
      archMid: archAt(g) * 0.24 * m,
      archChest: archAt(g - 0.05) * 0.17 * m,
      archPelvis: archAt(g + 0.05) * 0.13 * m,
      legs,
    };
  }

  /** 奔跃步态（rotary gallop）：旋转型落足序列 + 两个全腾空窗 + 触地冲击压缩-回弹 + 脊柱弓-展推进
   *  关节量程参照猫科奔袭数据：髋 45~110°、膝 50~115°（摆幅远超对角步态）
   *  相位/包络统一由 gallopPhase() 解算（tiger.js 枢轴叠加共用同一套 → 两条渲染路径不漂移）。
   *  GALLOP_FLIGHT_PHASE=false 时走 legacyPhase 回滚分支：旧刚性奔跃（四根木桩戳地）。 */
  static _gallop(boneMap, gait, moving) {
    const legacyPhase = !GALLOP_FLIGHT_PHASE; // 回滚开关：true → 还原旧实现
    const G = legacyPhase ? null : FelineLocomotionController.gallopPhase(gait, moving);
    if (!G) {
      // 【回滚分支】旧实现：固定相位 0/0.12/0.55/0.65、SWING=0.45、支撑期 fold=0、Root.y 仅 6cm 同相浮沉
      const LEGS = [
        { k1: "FL1", k2: "FL2", kF: "FLFoot", phase: 0.0, front: true },
        { k1: "FR1", k2: "FR2", kF: "FRFoot", phase: 0.12, front: true },
        { k1: "BL1", k2: "BL2", kF: "BLFoot", phase: 0.55, front: false },
        { k1: "BR1", k2: "BR2", kF: "BRFoot", phase: 0.65, front: false },
      ];
      const SWING = 0.45; // 摆动期长（离地占比高，奔跃特征）
      for (const L of LEGS) {
        const p = ((gait + L.phase) % 1 + 1) % 1;
        const fwd = L.front ? -1.02 : -0.85; // 前腿前探更深：虎掌大幅越过头位
        let hipX, fold;
        if (p < SWING) {
          // 摆动期：腿由后向前大幅前探（虎掌前探可越头位）
          const s = p / SWING;
          hipX = THREE.MathUtils.lerp(0.78, fwd, Math.pow(s, 0.7));
          fold = Math.sin(Math.PI * s) * 1.15;
        } else {
          // 支撑期：蹬地后摆
          const s = (p - SWING) / (1 - SWING);
          hipX = THREE.MathUtils.lerp(fwd, 0.78, s);
          fold = 0;
        }
        hipX *= moving; fold *= moving;
        const k1 = boneAt(boneMap, L.k1), k2 = boneAt(boneMap, L.k2), kF = boneAt(boneMap, L.kF);
        if (L.front) {
          if (k1) k1.rotation.x = hipX * 0.8;
          if (k2) k2.rotation.x = fold * 0.9;
          if (kF) kF.rotation.x = fold * 0.45 - hipX * 0.3;
        } else {
          if (k1) k1.rotation.x = hipX * 0.75;
          if (k2) k2.rotation.x = fold * 1.0;
          if (kF) kF.rotation.x = fold * 0.6;
        }
      }
      // 脊柱弓张：躯干弓起↔伸展（gallop 的核心推进器）—— 缺骨的那一节静默不动
      const tick = gait * Math.PI * 2;
      const midL = boneAt(boneMap, "Mid"), chestL = boneAt(boneMap, "Chest"), pelvisL = boneAt(boneMap, "Pelvis");
      if (midL) midL.rotation.x = Math.sin(tick) * 0.17 * moving;
      if (chestL) chestL.rotation.x = Math.sin(tick + 0.5) * 0.13 * moving;
      if (pelvisL) pelvisL.rotation.x = Math.sin(tick - 0.4) * 0.1 * moving;
      // 离地浮沉：腾空期上抛
      const rootL = boneAt(boneMap, "Root");
      if (rootL) rootL.position.y += Math.max(0, Math.sin(tick)) * 0.06 * moving;
      return;
    }

    // —— 新相位：四肢按落足表扫掠；支撑期施加触地冲击包络；腾空窗内收拢 + 躯干上抛 ——
    for (let i = 0; i < G.legs.length; i++) {
      const L = GALLOP_LEGS[i], R = G.legs[i];
      const k1 = boneAt(boneMap, L.k1), k2 = boneAt(boneMap, L.k2), kF = boneAt(boneMap, L.kF);
      if (!k1 || !k2 || !kF) continue;
      k1.rotation.x = R.hipX;   // 髋/肩：触地前探 → 蹬地后摆 → 摆动期回甩
      k2.rotation.x = R.fold;   // 肘/膝：冲击压缩-回弹 + 摆动折肢 + 腾空收肢
      kF.rotation.x = R.footX;  // 腕/飞节：触地瞬间下沉一下再弹起（冲击被形变吃掉）
    }
    // 脊柱弓-展推进：弓峰相对躯干升降前移 π/2 → 弓背发生在腾空收肢段（g≈0.61）而非最高点上，
    // 展峰落在后肢蹬伸推地段（g≈0.08）；行波自胸向腰传递，形成真正的弓-展推进。
    const mid = boneAt(boneMap, "Mid"), chest = boneAt(boneMap, "Chest"), pelvis = boneAt(boneMap, "Pelvis");
    if (mid) mid.rotation.x = G.archMid;
    if (chest) chest.rotation.x = G.archChest;
    if (pelvis) pelvis.rotation.x = G.archPelvis;
    // 腾空上抛 − 触地冲击下沉：腹部真正离地（0.14m），落地时躯干再沉一下弹起
    const root = boneAt(boneMap, "Root");
    if (root) {
      root.position.y += G.lift;
      root.rotation.x = G.pitch;
    }
  }

  /** 飞扑腾空相位解算（纯函数，不触碰骨骼）：把每帧传入的 air/arc 展开成四段姿态包络。
   *  air: 0 起跳 → 1 弧顶 → 0 落地；arc: 0 起跳 → 1 落地（线性进度）。
   *  ① extend 离地展体（脊背拉长、颈前伸、后肢蹬直推地）
   *  ② tuck   弧顶收肢（四肢收拢腹下、折肘屈膝）
   *  ③ reachF 落地前探（前掌单独下探扒握猎物）
   *  ④ tuckH  后肢前收缓冲（触地前把后腿收到体下）
   *  pitch 为体轴俯仰（负=抬头，正=压平/俯冲）。_leapPose 与 tiger.js 枢轴叠加共用此函数，
   *  保证「骨骼 rig」与「湖沼虎枢轴」两条渲染路径的相位完全一致，不会两处漂移。 */
  static leapPhase(air = 0, arc = 0) {
    const a = THREE.MathUtils.clamp(air ?? 0, 0, 1);
    const g = THREE.MathUtils.clamp(arc ?? 0, 0, 1);
    const ss = (e0, e1, x) => THREE.MathUtils.smoothstep(x, e0, e1);
    const easeOut = (x) => 1 - (1 - x) * (1 - x);
    // 体轴俯仰：起跳抬头(-0.30) → 弧顶放平 → 落地压平微俯冲(+0.14)
    const pitch = THREE.MathUtils.lerp(-0.3, 0.14, easeOut(g));
    // ① 离地展体：起跳即生效（0.7 底值，不再等 air 爬升），弧顶前收尽
    const extend = (1 - ss(0.22, 0.56, g)) * (0.7 + 0.3 * ss(0.0, 0.1, g));
    // ② 弧顶收肢：约 30%~70% 段最紧
    const tuck = ss(0.2, 0.46, g) * (1 - ss(0.6, 0.88, g));
    // ③ 落地前探：落点前 45% 段前掌单独放出（前肢时序与后肢错开）
    const reachF = ss(0.55, 1.0, g);
    // ④ 后肢前收缓冲：触地前收腿（arc<0.4 时恒为 0 → 后肢保持蹬直）
    const tuckH = ss(0.62, 0.96, g);
    // 总混入权重：任一包络激活即生效 —— 起跳瞬间就有姿态，空中不再是刚性平板
    const w = Math.max(extend, tuck, reachF, tuckH, a * 0.4);
    return { a, g, pitch, extend, tuck, reachF, tuckH, w };
  }

  /** 飞扑相位入口（tiger.js 枢轴叠加用）：LEAP_AIR_PHASE=false 时返回 null，
   *  调用方据此退回旧的 air/reach 线性混合分支 —— 单一开关同时关掉骨骼与枢轴两条路径。 */
  static leapPose(air = 0, arc = 0) {
    if (!LEAP_AIR_PHASE) return null;
    return FelineLocomotionController.leapPhase(air, arc);
  }

  /** 飞跃姿态：四段相位（展体→收肢→前探→后收）+ 体轴俯仰 + 脊背拉长/收腹。
   *  ctx 缺省 air/arc 或 LEAP_AIR_PHASE=false 时退回旧的 k-only 线性混合（刚性平板，回滚分支）。 */
  static _leapPose(boneMap, k, ctx) {
    const set = (n, v) => { const b = boneAt(boneMap, n); if (b) b.rotation.x = v * k; };
    const tail = (lift) => {
      for (let i = 1; i <= 5; i++) {
        const tb = boneMap.get(`Tail${i}`);
        if (!tb) break;
        tb.rotation.y *= 1 - k;                          // 尾摆收拢
        tb.rotation.x = (0.08 + i * 0.015 + lift * i * 0.02) * k; // 尾顺体拉直
      }
    };
    const air = ctx?.air ?? 0, arc = ctx?.arc ?? 0;
    if (!LEAP_AIR_PHASE || (air <= 0 && arc <= 0)) {
      // 【回滚分支】旧实现：仅按 k 线性混合 → 空中一具不变形的刚性平板
      set("FL1", -1.05); set("FL2", 0.22); set("FLFoot", 0.1); // 前掌尽量前够（扑击落点）
      set("FR1", -1.05); set("FR2", 0.22); set("FRFoot", 0.1);
      set("BL1", 0.72); set("BL2", 0.45); set("BLFoot", 0.32);
      set("BR1", 0.72); set("BR2", 0.45); set("BRFoot", 0.32);
      set("Mid", -0.09); set("Chest", -0.07);
      set("Neck", 0.18); set("Head", 0.08);
      tail(0);
      return;
    }
    const P = FelineLocomotionController.leapPhase(air, arc);
    // 体轴俯仰：起跳抬头 → 弧顶放平 → 落地压平（空中有明确俯仰，不再是水平硬板）
    const root = boneMap.get("Root");
    if (root) root.rotation.x = P.pitch * k;
    // 脊背：展体段胸腰反张拉长，收肢段收腹弓起
    const pelvis = boneMap.get("Pelvis"), mid = boneMap.get("Mid"), chest = boneMap.get("Chest");
    if (pelvis) pelvis.rotation.x = (0.12 * P.extend - 0.1 * P.tuck) * k;
    if (mid) mid.rotation.x = (-0.18 * P.extend + 0.22 * P.tuck) * k;
    if (chest) chest.rotation.x = (-0.13 * P.extend + 0.17 * P.tuck) * k;
    // 前肢：展体前够 → 弧顶折肘收拢 → 落地深探、爪下压扒住猎物
    const fHip = -1.28 * P.extend - 0.26 * P.tuck - 1.42 * P.reachF;
    const fElbow = 0.12 * P.extend + 1.05 * P.tuck + 0.06 * P.reachF;
    const fFoot = 0.08 * P.extend + 0.3 * P.tuck - 0.22 * P.reachF;
    for (const n of ["FL", "FR"]) { set(`${n}1`, fHip); set(`${n}2`, fElbow); set(`${n}Foot`, fFoot); }
    // 后肢：起跳蹬直推地（arc<0.4 保持蹬直）→ 弧顶折叠腹下 → 落地前收缓冲
    const hHip = 0.9 * P.extend + 0.34 * P.tuck - 0.5 * P.tuckH;
    const hKnee = 0.14 * P.extend + 1.15 * P.tuck + 0.82 * P.tuckH;
    const hFoot = 0.42 * P.extend + 0.5 * P.tuck + 0.16 * P.tuckH;
    for (const n of ["BL", "BR"]) { set(`${n}1`, hHip); set(`${n}2`, hKnee); set(`${n}Foot`, hFoot); }
    // 颈头：展体段前伸抬头，落段低头锁定猎物
    const neck = boneMap.get("Neck"), head = boneMap.get("Head");
    if (neck) neck.rotation.x = (-0.3 * P.extend + 0.24 * P.reachF) * k;
    if (head) head.rotation.x = (-0.18 * P.extend + 0.18 * P.reachF) * k;
    tail(P.tuck * 0.6);
  }

  /** 跳跃行步态（兔形目）：双后肢同频蹬跃、前肢落地支撑、脊椎弓张如箭。
   *  全部关节经 boneAt() 访问：SALTATORIAL 装配若缺任一骨（腕/飞节、前肢主链、Root 等），
   *  该关节静默保持原值、其余关节照常运动 —— 绝不因缺骨抛异常而冻结整帧动画。 */
  static _hop(boneMap, gait, moving) {
    const tick = gait * Math.PI * 2;          // 每个步态周期一次腾跃
    const push = Math.max(0, Math.sin(tick)); // 蹬地冲量 0→1→0
    // 脊椎：弓起 ↔ 舒展（弓箭式）
    const mid = boneAt(boneMap, "Mid"), chest = boneAt(boneMap, "Chest");
    if (mid) mid.rotation.x = Math.sin(tick) * 0.16 * moving;
    if (chest) chest.rotation.x = Math.sin(tick + 0.4) * 0.1 * moving;
    // 腾空抛物线叠加于根骨呼吸浮动之上
    const root = boneAt(boneMap, "Root");
    if (root) root.position.y += push * 0.06 * moving;
    // 双后肢同频：蹬地伸直 ↔ 腾空深折（不再镜像交替）
    const hip = (-0.1 + push * 0.4) * moving;
    const knee = (0.85 - push * 0.7) * moving;
    for (const k of ["BL1", "BR1"]) { const b = boneAt(boneMap, k); if (b) b.rotation.x = hip; }
    for (const k of ["BL2", "BR2"]) { const b = boneAt(boneMap, k); if (b) b.rotation.x = knee; }
    for (const k of ["BLFoot", "BRFoot"]) { const b = boneAt(boneMap, k); if (b) b.rotation.x = (0.3 - push * 0.5) * moving; }
    // 前肢落地支撑，微微错开防呆板
    const fl1 = boneAt(boneMap, "FL1"), fr1 = boneAt(boneMap, "FR1");
    const fl2 = boneAt(boneMap, "FL2"), fr2 = boneAt(boneMap, "FR2");
    if (fl1) fl1.rotation.x = Math.cos(tick) * 0.3 * moving;
    if (fr1) fr1.rotation.x = Math.cos(tick + 0.25) * 0.3 * moving;
    if (fl2) fl2.rotation.x = Math.max(0, -Math.sin(tick)) * 0.45 * moving;
    if (fr2) fr2.rotation.x = Math.max(0, -Math.sin(tick + 0.25)) * 0.45 * moving;
  }

  /** 摆动期占比：低速占空比高（步幅短、步频高），高速摆动期长；回滚时恒为 0.35。
   *  tiger.js 落爪检测（_updatePrints）须用同一值，保证爪印落在真实触地相位、与位移对齐。 */
  static swingRatio(moving = 1) {
    if (!GAIT_STRIDE_SOLVE) return SWING;
    const m = THREE.MathUtils.clamp(moving, 0, 1);
    return THREE.MathUtils.lerp(0.28, 0.42, m);
  }

  /** 步幅解算（m/周期）：支撑期足端扫掠弧长 ÷ 支撑期占比。tiger.js 以此积分步态相位
   *  _gaitCyc += (speed/strideLen)*dt，使「每周期身体位移 == 足端支撑期扫掠」，足端不打滑、
   *  爪印与位移严格对齐；低速 strideLen 缩短、步频自动升高（不再整段慢放）。
   *  回滚（GAIT_STRIDE_SOLVE=false）时退化为常量 1.25。 */
  static solveStrideLen(moving = 1, anatomyType = "DIGITIGRADE") {
    if (!GAIT_STRIDE_SOLVE || anatomyType === "SALTATORIAL") return LEGACY_STRIDE;
    const swing = FelineLocomotionController.swingRatio(moving);
    return FOOT_SWEEP / Math.max(1 - swing, 0.2);
  }

  /** 步态：趾行关节方向 —— 前肢肘只向后弯；后肢 Z 形（膝前凸、飞节后折）
   *  支撑期足端 world 速度≈0：髋摆扫掠与 solveStrideLen 解算一致，并追加踝部滚动补偿使足底
   *  切向贴地（GAIT_STRIDE_SOLVE 回滚时退化为旧线性髋摆 + 刚性足底，复现打滑）。 */
  static _gait(boneMap, gait, moving) {
    // 约定 rotation.x 为正 = 腿向后摆、为负 = 向前摆
    const swing = FelineLocomotionController.swingRatio(moving); // 摆动期占比随速度变化（低速 duty↑）
    const solve = GAIT_STRIDE_SOLVE;
    for (const L of LEGS) {
      const p = ((gait + L.phase) % 1 + 1) % 1;
      const side = L.front ? "front" : "hind";
      const fwd = HIP_FWD[side];   // 前腿前探极限比后腿更深：虎掌向前跨幅更大（匍匐同走此分支）
      const scale = HIP_SCALE[side];
      let hipX, fold, ankleRoll = 0;
      if (p < swing) {
        // 摆动期：腿由后向前摆（hipX +→−），关节主动折叠防爪蹭地
        const s = p / swing;
        hipX = THREE.MathUtils.lerp(HIP_REAR, fwd, Math.pow(s, 0.75));
        fold = Math.sin(Math.PI * s); // 0→1→0，摆动中段折叠最深
      } else {
        // 支撑期：爪钉地，腿整体由前向后蹬（hipX −→+），关节舒展
        const s = (p - swing) / (1 - swing);
        hipX = THREE.MathUtils.lerp(fwd, HIP_REAR, s);
        fold = 0;
        // 踝部滚动补偿：腕/飞节随髋角反滚，足底切向始终贴地 → 接触点滚动而非拖滑。
        // 步幅已解算时由此掩盖残余微滑；回滚分支（solve=false）不施加，复现旧刚性足底。
        if (solve) ankleRoll = -hipX * scale * ANKLE_ROLL_GAIN[side];
      }
      hipX *= moving; fold *= moving; ankleRoll *= moving;
      const k1 = boneAt(boneMap, L.k1), k2 = boneAt(boneMap, L.k2), kF = boneAt(boneMap, L.kF);
      if (L.front) {
        if (k1) k1.rotation.x = hipX * scale;                         // 肩：前后摆
        if (k2) k2.rotation.x = fold * 0.95;                          // 肘：仅向后折（绝不前凸）
        if (kF) kF.rotation.x = fold * 0.4 - hipX * 0.25 + ankleRoll; // 腕：抬爪后收 + 支撑期踝滚贴地
      } else {
        if (k1) k1.rotation.x = hipX * scale;                         // 髋：前后摆
        if (k2) k2.rotation.x = fold * 0.9;                           // 膝：屈曲 → 小腿后收、膝盖前凸
        if (kF) kF.rotation.x = fold * 0.55 + ankleRoll;              // 飞节（踝）：向后折 + 支撑期踝滚贴地
      }
    }
  }

  /** 非行走状态：四肢缓慢回正。缺骨（异构装配）时该关节静默保持原值，不抛异常、不冻结整帧。 */
  static _legsRelax(boneMap, dt) {
    const k = Math.min(dt * 4, 1);
    for (const L of LEGS) {
      for (const key of [L.k1, L.k2, L.kF]) {
        const b = boneAt(boneMap, key);
        if (b) b.rotation.x += (0 - b.rotation.x) * k;
      }
    }
  }

  // ——————— 耗氧-恢复（喘息）与体重转移：纯函数解算 ———————
  // 全部为无副作用纯函数，骨骼路径（update/_stalk）与 tiger.js 枢轴路径共用同一套系数，
  // 两条渲染路径不会漂移；EXERTION_BREATH=false 时全部退回旧行为（见文件头回滚说明）。

  /** 耗氧负荷积分：奔袭/飞扑 +EXERTION_GAIN/s（氧债累积），其余按 EPOC 恢复消散。
   *  恢复速率 = EXERTION_RECOVER × (0.45 + 0.55·prev)：满负荷时恰为诊断卡口径 -dt/8，
   *  尾段随氧债下降而变慢 → 喘息可持续 10~20s（旧实现无论静息还是刚奔袭完都是 0.27Hz）。
   *  EXERTION_BREATH=false 时恒返回 0 → 下游呼吸/喘息/侧倾全部退回旧行为。 */
  static exertionStep(prev = 0, dt = 0.016, intense = false) {
    if (!EXERTION_BREATH) return 0;
    const p = THREE.MathUtils.clamp(prev ?? 0, 0, 1);
    const d = dt ?? 0;
    if (intense) return THREE.MathUtils.clamp(p + EXERTION_GAIN * d, 0, 1);
    return THREE.MathUtils.clamp(p - EXERTION_RECOVER * (0.45 + 0.55 * p) * d, 0, 1);
  }

  /** 呼吸模型：由耗氧负荷解出频率/振幅/喘息强度。
   *  静息 0.27Hz(16 次/分)、振幅 8mm → EPOC 恢复期 1.4Hz(84 次/分)、振幅 30mm。 */
  static breathModel(exertion = 0) {
    const e = EXERTION_BREATH ? THREE.MathUtils.clamp(exertion ?? 0, 0, 1) : 0;
    return {
      e,
      hz: THREE.MathUtils.lerp(BREATH_HZ.rest, BREATH_HZ.pant, e),
      amp: THREE.MathUtils.lerp(BREATH_AMP.rest, BREATH_AMP.pant, e),
      pant: THREE.MathUtils.smoothstep(e, PANT_GATE, 0.55),
    };
  }

  /** 呼吸相位积分：返回 0..1 的周期计数。频率随耗氧连续变化时相位不跳变
   *  （若直接用 t×hz，时钟很大时频率一变就会整相跳变 → 呼吸变成频闪）。 */
  static breathPhaseStep(prev = 0, dt = 0.016, exertion = 0) {
    const { hz } = FelineLocomotionController.breathModel(exertion);
    return (((prev ?? 0) + (dt ?? 0) * hz) % 1 + 1) % 1;
  }

  /** 喘息下颌开度：静息微张 → 喘息大张 + 随呼吸起伏 + 高频抖动。
   *  返回 { target, open }：target = 绝对开度(rad，骨骼路径直接插值到此值)；
   *  open = 相对静息微张的增量(rad，枢轴路径按增量叠加 → 静息时与旧行为完全一致)。 */
  static pantJaw(exertion = 0, breathPhase = 0, t = 0) {
    const B = FelineLocomotionController.breathModel(exertion);
    const tt = t ?? 0;
    const rest = PANT_JAW.rest + Math.sin(tt * 1.7) * 0.015 * (1 - B.pant); // 旧静息微张（保留）
    const open = (PANT_JAW.pant - PANT_JAW.rest) * B.pant
      + Math.sin((breathPhase ?? 0) * Math.PI * 2) * 0.02 * B.pant
      + Math.sin(tt * PANT_JITTER.hz * Math.PI * 2) * PANT_JITTER.amp * B.pant;
    return { target: rest + open, open };
  }

  /** 体重转移：垂直起伏每周期两次（|sin| 双峰，四足对角步态两次重心转移），
   *  侧倾由左右两侧支撑相承重差驱动（左前+左后 vs 右前+右后）→ 行走时左右交替压重而非匀速平移。
   *  返回 { bob, roll, load }：bob 0..1；roll 为 Root/躯干的 z 旋目标(rad，已乘 moving，+z=左侧下沉)。
   *  EXERTION_BREATH=false 时全 0 → 调用方退回旧的 |脊椎 yaw 波| 弹跳、无侧倾。 */
  static weightShift(gait = 0, moving = 1, swing = 0.35) {
    if (!EXERTION_BREATH) return { bob: 0, roll: 0, load: 0 };
    const m = THREE.MathUtils.clamp(moving ?? 1, 0, 1);
    const g = ((gait ?? 0) % 1 + 1) % 1;
    const sw = THREE.MathUtils.clamp(swing ?? 0.35, 0.05, 0.9);
    const bob = Math.abs(Math.sin(g * Math.PI * 2));   // 每周期两次体重转移
    let l = 0, r = 0;
    for (const L of LEGS) {
      const p = ((g + L.phase) % 1 + 1) % 1;
      // 支撑相承重包络：触地→蹬离 0→1→0；摆动期不承重
      const load = p < sw ? 0 : Math.sin(Math.PI * (p - sw) / (1 - sw));
      if (L.k1[1] === "L") l += load; else r += load;
    }
    return { bob, roll: (l - r) * 0.5 * WEIGHT_SHIFT * m, load: (l + r) * 0.5 };
  }
}
