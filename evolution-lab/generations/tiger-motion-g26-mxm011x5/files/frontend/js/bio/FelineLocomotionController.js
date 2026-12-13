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
const SWING = 0.35; // 摆动期占比（支撑期 0.65，符合猫科行走占空比）

// ==================== 呼吸-耗氧耦合（issue tiger-motion-4） ====================
// 回滚点：把 TIGER_BREATH_EXERTION 改成 false（或传 ctx.breathModel = false），
//         即还原旧实现「呼吸频率恒 1.7rad/s、只作用于 Root 的 Y 平移、胸腹无扩张」。
const TIGER_BREATH_EXERTION = true;
const BREATH = {
  HZ_REST: 0.27,     // 静息呼吸率 Hz（≈16 次/分，等价旧实现的 1.7rad/s）
  HZ_PANT: 1.4,      // EPOC 恢复期喘息率 Hz（≈84 次/分）
  AMP_REST: 0.008,   // 静息 Root 垂直分量振幅(m)
  AMP_PANT: 0.03,    // 喘息 Root 垂直分量振幅(m)
  ROOT_SHARE: 0.3,   // Root 只保留 30% 呼吸分量，其余交给胸腹
  CHEST: 0.05,       // 胸廓俯仰系数(rad)
  MID: -0.03,        // 腰荐/腹壁反相系数(rad)
  BELLY: 0.04,       // 腹壁扩张系数(rad，装配含 Belly 枢轴时生效)
  JAW_REST: 0.03,    // 静息下颌开度(rad)
  JAW_PANT: 0.12,    // 喘息下颌开度(rad)
  JAW_JITTER: 0.035, // 喘息高频抖动(rad)
  BOB: 0.02,         // 体重转移垂直起伏(m)
  ROLL: 0.07,        // 对角支撑相侧倾(rad)
  NECK_Y: 1.35,      // 颈/头 yaw 解剖限位(rad)
};

// ==================== 头颈归正限位（复核：首帧下巴朝天 / 脖子拧转） ====================
// 回滚点：把 HEAD_LEVEL 三个阈值改成 Infinity（pitchMin→-Infinity、yawMax/rollMax→Infinity），
//         即还原旧实现「头颈姿态完全交给底层 update 与上层瞄准增量，无任何解剖下限」。
const HEAD_LEVEL = {
  pitchMin: -0.05,   // 允许的最大仰头量(rad)：rotation.x 负=下巴朝天，超过即压回水平
  yawMax: 0.12,      // 允许的头骨 yaw 残留(rad)：静止/巡游期不该有拧颈
  rollMax: 0.10,     // 允许的头侧扭(rad)：歪头/塌耳超限即压回
};
// 呼吸相位累积器：频率随耗氧连续变化，直接用 t*hz 会在变速瞬间跳相，故按帧积分
const _breathPhase = new WeakMap();
// 支撑相承重曲线：摆动期 0、支撑期中段 1（对角体重转移的唯一输入）
const stanceLoad = (phase) => {
  const q = ((phase % 1) + 1) % 1;
  return q < SWING ? 0 : Math.sin(((q - SWING) / (1 - SWING)) * Math.PI);
};

export class FelineLocomotionController {
  /**
   * @param {Map} boneMap - 装配器输出的 name → Bone 索引
   * @param {Object} ctx - { time, dt, state, gait, moving }
   *   time: 累计时钟(s)；dt: 帧间隔；state: 'IDLE'|'WALK'|'ROAR'
   *   gait: 步态周期相位 0..1（由移动速度积分）；moving: 移动混合因子 0..1
   */
  /** 呼吸相位积分（bio 侧与场景侧共用同一套耗氧-喘息曲线，保证画面一致）。
   *  @param {Object} key - 相位宿主（boneMap / entity），作 WeakMap 键
   *  @param {Object} ctx - { dt, exertion, breathModel }
   *  @returns {{hz:number, ex:number, phase:number, breath:number, amp:number, pant:number, jaw:number}} */
  static breathPhase(key, ctx) {
    const d = Number.isFinite(ctx?.dt) ? ctx.dt : 0.016;
    const ex = THREE.MathUtils.clamp(Number.isFinite(ctx?.exertion) ? ctx.exertion : 0, 0, 1);
    const on = (ctx?.breathModel ?? TIGER_BREATH_EXERTION) !== false;
    const hz = on ? THREE.MathUtils.lerp(BREATH.HZ_REST, BREATH.HZ_PANT, ex) : BREATH.HZ_REST;
    let ph = _breathPhase.get(key) ?? 0;
    ph += d * hz * Math.PI * 2;
    if (ph > Math.PI * 2) ph -= Math.PI * 2;
    _breathPhase.set(key, ph);
    return {
      hz, ex, phase: ph,
      breath: Math.sin(ph),
      amp: on ? THREE.MathUtils.lerp(BREATH.AMP_REST, BREATH.AMP_PANT, ex) : BREATH.AMP_REST,
      pant: on ? THREE.MathUtils.smoothstep(ex, 0.16, 0.7) : 0,
      jaw: on ? THREE.MathUtils.lerp(BREATH.JAW_REST, BREATH.JAW_PANT, ex) : BREATH.JAW_REST,
    };
  }

  /** 对角步态髋角目标(rad)：i=0..3 → [FL, FR, BL, BR]，相位取 LEG_PHASES。
   *  摆动期 +amp→−amp（腿由后向前扫）、支撑期 −amp→+amp（蹬地后摆），smoothstep 缓动防折线感。
   *  约定 rotation.x 正=向后摆、负=向前摆（与 _gait / _leapPose 同）。 */
  static hipTarget(i, gait, amp) {
    const ph = FelineLocomotionController.LEG_PHASES[i] ?? 0;
    const p = ((gait + ph) % 1 + 1) % 1;
    const sw = FelineLocomotionController.SWING_RATIO;
    const ease = (x) => x * x * (3 - 2 * x);
    return p < sw
      ? amp * (1 - 2 * ease(p / sw))
      : amp * (2 * ease((p - sw) / (1 - sw)) - 1);
  }

  /** 奔跃（rotary gallop）髋角目标(rad)：后肢对几乎同相先着地、前肢对随后成簇落地，
   *  相位取 RUN_PHASES（与 tiger.js 足迹表 PRINT_PHASES.gallop 同源），摆动期占比更长（离地占比高）。
   *  约定与 hipTarget 一致：rotation.x 正=向后摆、负=向前摆。
   *  回滚：tiger.js 侧不调用本方法即退回「全程对角步序 hipTarget」。 */
  static hipTargetRun(i, gait, amp) {
    const ph = FelineLocomotionController.RUN_PHASES[i] ?? 0;
    const p = ((gait + ph) % 1 + 1) % 1;
    const sw = FelineLocomotionController.RUN_SWING_RATIO;
    const ease = (x) => x * x * (3 - 2 * x);
    return p < sw
      ? amp * (1 - 2 * ease(p / sw))
      : amp * (2 * ease((p - sw) / (1 - sw)) - 1);
  }

  /** 尾链行波目标 yaw(rad)：第 i 节（0 起）相对波前延迟 TAIL_LAG，摆幅自根到梢递增（甩鞭流体波）。 */
  static tailWave(i, waveT, amp) {
    return Math.sin(waveT - i * FelineLocomotionController.TAIL_LAG)
      * (FelineLocomotionController.TAIL_BASE + i * FelineLocomotionController.TAIL_STEP) * amp;
  }

  /** 吻端仰角归正解(rad，≥0)：把「当前吻端世界仰角」精确解到「允许仰角」。
   *  判据推导：父链只含 yaw/俯仰时 fwdY = −sin(rx + p)，故 rx = −asin(fwdY) − p，
   *  要把 fwdY 压到 upLim 只需 rx 增加 asin(fwdY) − asin(upLim) —— **与父链俯仰 p 无关**，
   *  躯干抬起多少、头骨就补偿多少，卧息坐定（躯干 −0.48rad）也不会把整头顶成朝天。
   *  旧实现用线性近似 (fwdY−upLim)/cos(rx) 并截顶 0.4rad：仰角越大越钳不住，
   *  基线仰头一旦超过 0.4+asin(upLim) 就永久翻头，且修正每帧被 undoPose 撤销、从不累积
   *  （监工 g23「守卫每帧都调用了却拦不住翻头」的数学根因）。
   *  回滚：tiger.js 侧 TIGER_POSE_GUARD_V2=false 即不调用本方法，退回旧线性公式。 */
  static solvePitchDown(fwdY, upLim, maxAdd) {
    if (!Number.isFinite(fwdY) || !Number.isFinite(upLim)) return 0;
    if (fwdY <= upLim) return 0;
    const cap = Number.isFinite(maxAdd)
      ? maxAdd
      : (FelineLocomotionController.HEAD_PITCH_MAX_ADD ?? 1.6);
    const cur = Math.asin(THREE.MathUtils.clamp(fwdY, -1, 1));
    const lim = Math.asin(THREE.MathUtils.clamp(upLim, -1, 1));
    const add = THREE.MathUtils.clamp(cur - lim, 0, cap);
    return Number.isFinite(add) ? add : 0;
  }

  static update(boneMap, ctx) {
    if (!boneMap || boneMap.size === 0) return;
    const { time: t, dt, state, gait: gaitRaw, moving = 1, anatomyType = "DIGITIGRADE",
            gaitAmp = 1, spineAmp = 1, tailAmp = 1 } = ctx;
    const d = Number.isFinite(dt) ? dt : 0.016;
    const gait = Number.isFinite(gaitRaw) ? gaitRaw : 0;

    // 耗氧-恢复相位积分（exertion 由上层积分：奔跃/飞扑 +=dt*1.5，其余按恢复秒数缓释；缺省 0 与旧行为一致）。
    // 必须排在所有状态分支之前：STALK/CREEP 会提前 return，若把积分留在其后，潜行期 boneMap 侧相位停摆、
    // 场景侧（tiger.js 用 actor 作键）仍在推进，两把相位就此失步 → 胸腹起伏与张口喘息不同相。
    const BR = this.breathPhase(boneMap, { dt: d, exertion: ctx.exertion, breathModel: ctx.breathModel });

    // 匍匐潜行 / 实验室匍匐：独立状态分支，完全自管姿态（避开行走/匍匐通用逻辑冲突）
    if (state === "STALK" || state === "CREEP") { this._stalk(boneMap, { ...ctx, state: "STALK" }); return; }

    // —— 脊椎：行进时沿体长轻微 S 形波动；呼吸改由胸腹承担，Root 只留 30% ——
    const wave = Math.sin(gait * Math.PI * 2);
    const sway = state === "WALK" ? moving : 0;
    const pelvis = boneMap.get("Pelvis"), mid = boneMap.get("Mid"), chest = boneMap.get("Chest");
    if (pelvis) pelvis.rotation.y = wave * 0.04 * sway * spineAmp;
    if (mid) mid.rotation.y = Math.sin(gait * Math.PI * 2 - 0.6) * 0.05 * sway * spineAmp;
    if (chest) chest.rotation.y = Math.sin(gait * Math.PI * 2 - 1.2) * 0.04 * sway * spineAmp;
    const root = boneMap.get("Root");
    if (root) {
      const ud = root.userData ?? (root.userData = {});
      if (!Number.isFinite(ud.baseY)) ud.baseY = root.position.y; // 缺 baseY 时自愈，杜绝 NaN
      // 体重转移：|sin(2π·gait)| 每周期两次（对角步态两次承重），不再拿脊椎 yaw 波当弹跳源
      const bob = Math.abs(Math.sin(gait * Math.PI * 2));
      root.position.y = ud.baseY + BR.breath * BR.amp * BREATH.ROOT_SHARE + bob * BREATH.BOB * sway * spineAmp;
      root.rotation.x *= Math.max(0, 1 - d * 5);
    }
    // 对角支撑相体重转移：左/右两侧承重差 → 躯干左右交替压重（行走不再是匀速平移）
    const rollZ = (stanceLoad(gait + 0.25) + stanceLoad(gait)
                - stanceLoad(gait + 0.75) - stanceLoad(gait + 0.5)) * 0.5 * BREATH.ROLL * sway * spineAmp;

    // —— 四肢（leap 姿态在末尾统一覆盖） ——
    if (state === "WALK" && !(ctx.leap > 0.02)) {
      if (anatomyType === "SALTATORIAL") this._hop(boneMap, gait, moving * gaitAmp);
      else if (ctx.locomotion === "gallop") this._gallop(boneMap, gait, moving * gaitAmp);
      else this._gait(boneMap, gait, moving * gaitAmp);
    } else if (!(ctx.leap > 0.02)) this._legsRelax(boneMap, d);

    // —— 呼吸驱动胸腹：胸廓抬起 ↔ 腰腹回缩（喘息时幅度放大），Root 只留 30% 分量 ——
    // 必须放在步态分支之后：_gallop/_hop 会绝对重写 Mid/Chest 的 rotation.x，此处叠加才不会被冲掉
    {
      const bAmp = 0.6 + 0.7 * BR.ex; // 静息 0.6× → 满耗氧 1.3×
      if (chest) chest.rotation.x += BR.breath * BREATH.CHEST * bAmp;
      if (mid) mid.rotation.x += BR.breath * BREATH.MID * bAmp;
      const belly = boneMap.get("Belly");
      if (belly) belly.rotation.x += BR.breath * BREATH.BELLY * bAmp;
    }

    // —— 匍匐·蛛行：肘膝关节深折压低身位，肘/膝向体侧外展如蛛行（狩猎潜行） ——
    const cz = ctx.crouch ?? 0;
    if (cz > 0.02) {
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
      // 肘膝外展：四肢根部（肩/髋）大幅外摆、下腿反向回带 —— 肘/膝尖指向体侧外，爪仍落于体下
      // 关键：匍匐潜行时根部弯曲量远大于行走。满匍匐(cz=1)根部外展达 ~1.6rad(≈92°) 甚至以上，
      //       行走(cz→0)根部几乎不外展；下腿反向回带更多，把爪拉回体下支撑。
      const ROOT_SPLAY = 1.6; // 根部外展上限(rad)，≈92°
      for (const L of LEGS) {
        const splay = ROOT_SPLAY * cz * (L.front ? 1 : 0.9);
        const sideSign = L.k1[1] === "L" ? -1 : 1; // 左肢外摆为负 z 旋，右肢反之
        const k1 = boneMap.get(L.k1), k2 = boneMap.get(L.k2);
        if (k1) k1.rotation.z = sideSign * splay;               // 肩/髋：大幅外展，肘/膝尖朝体侧
        if (k2) k2.rotation.z = -sideSign * splay * 1.25;       // 肘/膝：反向回带更多，爪落回体下
      }
      if (root) root.position.y -= cz * 0.08;
    } else {
      // 非匍匐：腿根/膝 z 旋回正（步态每帧只写 x，z 须显式复位）
      const k = Math.max(0, 1 - d * 5);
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
    if (onSnow && state === "WALK") {
      const skid = Math.sin(t * 6.3) * slick * 0.5;        // 周期性侧向打滑
      const lean = Math.sin(t * 4.1 + 0.7) * slick * 0.06; // 躯干轻微侧倾
      if (root) root.rotation.z = rollZ + lean;            // 体重转移侧倾 ⊕ 雪面打滑侧倾
      for (const L of LEGS) {
        const foot = boneMap.get(L.kF);
        if (foot) foot.rotation.z = skid * (L.k1[1] === "L" ? -1 : 1);
      }
    } else if (root) {
      const kz = Math.max(0, 1 - d * 6);
      // 行走中：侧倾由体重转移绝对接管；非行走：残值衰减归零（不再与 rollZ 复利叠加）
      root.rotation.z = state === "WALK" ? rollZ : root.rotation.z * kz;
      for (const L of LEGS) { const foot = boneMap.get(L.kF); if (foot) foot.rotation.z *= kz; }
    }

    // —— 头颈 ——
    const Neck = boneMap.get("Neck"), Head = boneMap.get("Head"), Jaw = boneMap.get("Jaw");
    // 喘息下颌：开度随耗氧由 0.03 抬到 0.12rad，并叠 2× 呼吸频率的高频抖动（EPOC 胸腹式喘气）
    const jawTarget = BR.jaw + BR.breath * 0.012 * (0.4 + BR.ex)
                    + BR.pant * BREATH.JAW_JITTER * Math.sin(BR.phase * 2);
    if (state === "ROAR") {
      // 咆哮：昂首 + 下颌大张
      if (Neck) {
        Neck.rotation.x += (-0.22 - Neck.rotation.x) * Math.min(d * 3, 1);
        Neck.rotation.y += (0 - Neck.rotation.y) * Math.min(d * 3, 1);
      }
      if (Head) Head.rotation.x += (-0.15 - Head.rotation.x) * Math.min(d * 3, 1);
      if (Jaw) Jaw.rotation.x += (0.45 - Jaw.rotation.x) * Math.min(d * 6, 1);
    } else if (state === "IDLE") {
      // 驻足：昂首远眺、缓慢扫视；下颌随呼吸/喘息张合
      if (Neck) {
        Neck.rotation.y += (THREE.MathUtils.clamp(Math.sin(t * 0.9) * 0.4, -BREATH.NECK_Y, BREATH.NECK_Y) - Neck.rotation.y) * Math.min(d * 3, 1);
        Neck.rotation.x += (-0.18 - Neck.rotation.x) * Math.min(d * 3, 1);
      }
      if (Head) Head.rotation.y += (Math.sin(t * 0.7) * 0.25 - Head.rotation.y) * Math.min(d * 3, 1);
      if (Jaw) Jaw.rotation.x += (jawTarget - Jaw.rotation.x) * Math.min(d * 6, 1);
    } else {
      // 巡游：平视、小幅扫视；耗氧高时同样张口喘气
      if (Neck) {
        Neck.rotation.y += (THREE.MathUtils.clamp(Math.sin(t * 0.55) * 0.22, -BREATH.NECK_Y, BREATH.NECK_Y) - Neck.rotation.y) * Math.min(d * 2, 1);
        Neck.rotation.x += (0.03 - Neck.rotation.x) * Math.min(d * 2, 1);
      }
      if (Head) Head.rotation.y += (Math.sin(t * 0.4) * 0.15 - Head.rotation.y) * Math.min(d * 2, 1);
      if (Jaw) Jaw.rotation.x += (jawTarget - Jaw.rotation.x) * Math.min(d * 6, 1);
    }
    // 颈/头解剖限位：无论走哪条分支，yaw 都钳在限位内（防外部瞄准增量把脖子拧断）
    if (Neck) Neck.rotation.y = THREE.MathUtils.clamp(Neck.rotation.y, -BREATH.NECK_Y, BREATH.NECK_Y);
    if (Head) Head.rotation.y = THREE.MathUtils.clamp(Head.rotation.y, -BREATH.NECK_Y, BREATH.NECK_Y);
    // 头颈归正（与场景侧 tiger.js 同一判据 HEAD_LEVEL）：非咆哮态不允许「下巴朝天」。
    // rotation.x 负=仰头；ROAR 是刻意昂首，豁免。回滚：HEAD_LEVEL.pitchMin 改 -Infinity。
    if (Head && state !== "ROAR" && Head.rotation.x < HEAD_LEVEL.pitchMin) {
      Head.rotation.x = HEAD_LEVEL.pitchMin;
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
    const tail1 = boneMap.get("Tail1"), tail5 = boneMap.get("Tail5");
    if (tail1) tail1.rotation.x = 0.06 + Math.cos(waveT * 2) * 0.05; // 尾根微起伏
    if (tail5) tail5.rotation.x = 0.22; // 尾尖自信上翘

    // —— 兔耳（仅 SALTATORIAL 装配）：静时微颤，跃时随蹬地冲量惯性后仰 ——
    const earL = boneMap.get("Ear_L"), earR = boneMap.get("Ear_R");
    if (earL && earR) {
      const lag = state === "WALK" ? Math.max(0, Math.sin(gait * Math.PI * 2)) * 0.35 * moving * gaitAmp : 0;
      earL.rotation.x = -0.05 - lag + Math.sin(t * 2.3) * 0.04;
      earR.rotation.x = -0.05 - lag + Math.sin(t * 2.3 + 0.3) * 0.04;
    }

    // —— 飞跃姿态：末帧统一覆盖（出膛直线，优先级最高） ——
    if (ctx.leap > 0.02) this._leapPose(boneMap, ctx.leap);
  }

  /** 猫科潜行 STALK：低重心、四拍落足、肩胛参与步长、后足尽量贴近前足轨迹。
   *  依据：猫在隐蔽接近时会降低质心与髋高，采用更均匀的四足落点来换稳定；
   *  虎是伏击型猎手，因此这里模拟“慢、低、稳、少抬爪”，而不是爬行动物式外展。 */
  static _stalk(boneMap, ctx) {
    const gait = (((ctx.gait ?? 0) % 1) + 1) % 1;
    const phase = gait * Math.PI * 2;
    const gaitAmp = THREE.MathUtils.clamp(ctx.gaitAmp ?? 0.82, 0.45, 1.15);
    const stepLen = THREE.MathUtils.clamp(ctx.stepLen ?? 0.16, 0.06, 0.28);
    const low = THREE.MathUtils.clamp(ctx.creepLow ?? 0.2, 0.08, 0.32);
    const directRegister = THREE.MathUtils.clamp(ctx.directRegister ?? 0.85, 0, 1);
    const lean = THREE.MathUtils.clamp(ctx.lean ?? 0.12, -0.05, 0.32);
    const ease = (x) => x * x * (3 - 2 * x);

    // —— 重心压低但保留胸腹离地：虎是伏击潜行，不是腹部拖地爬行 ——
    const root = boneMap.get("Root");
    if (root) {
      const ud = root.userData ?? (root.userData = {});
      if (!Number.isFinite(ud.baseY)) ud.baseY = root.position.y; // 缺 baseY 自愈，杜绝 NaN
      root.position.y = ud.baseY - low + Math.sin(phase * 2) * 0.008;
      root.rotation.x = -lean * 0.1;
    }

    // —— 脊椎：盆-胸反相小幅 S 波，肩区前送来补足潜行步长 ——
    const pelvis = boneMap.get("Pelvis");
    const mid = boneMap.get("Mid");
    const chest = boneMap.get("Chest");
    const spineWave = Math.sin(phase);
    if (pelvis) { pelvis.rotation.y = -spineWave * 0.1 * gaitAmp; pelvis.rotation.x = -0.03; }
    if (mid) { mid.rotation.y = Math.sin(phase + 0.45) * 0.14 * gaitAmp; mid.rotation.x = 0.04 + low * 0.16; }
    if (chest) { chest.rotation.y = Math.sin(phase + 0.95) * 0.12 * gaitAmp; chest.rotation.x = 0.03 + lean * 0.12; }

    // 四拍序列：同侧后足在前足之后进入摆动，形成“贴印”感。
    const hindDelay = THREE.MathUtils.lerp(0.18, 0.27, directRegister);
    const stalkLegs = [
      { k1: "FL1", k2: "FL2", kF: "FLFoot", phase: 0.0, front: true, side: -1 },
      { k1: "BL1", k2: "BL2", kF: "BLFoot", phase: hindDelay, front: false, side: -1 },
      { k1: "FR1", k2: "FR2", kF: "FRFoot", phase: 0.5, front: true, side: 1 },
      { k1: "BR1", k2: "BR2", kF: "BRFoot", phase: (0.5 + hindDelay) % 1, front: false, side: 1 },
    ];
    const swingWindow = THREE.MathUtils.lerp(0.2, 0.26, 1 - directRegister);
    const trackSplay = THREE.MathUtils.lerp(0.18, 0.08, directRegister);

    for (const L of stalkLegs) {
      const p = ((gait - L.phase) % 1 + 1) % 1;
      const inSwing = p < swingWindow;
      const s = inSwing ? ease(p / swingWindow) : ease((p - swingWindow) / (1 - swingWindow));
      const reach = stepLen * (L.front ? 2.25 : 1.9) * gaitAmp;
      const hipX = inSwing
        ? THREE.MathUtils.lerp(0.22, -reach, s)
        : THREE.MathUtils.lerp(-reach, 0.22, s);
      const lift = inSwing ? Math.sin(Math.PI * s) : 0;
      const stanceFlex = L.front ? 0.34 + low * 0.75 : 0.42 + low * 0.68;
      const fold = stanceFlex + lift * (L.front ? 0.36 : 0.32);
      const splay = trackSplay * (L.front ? 0.75 : 0.9);
      const k1 = boneMap.get(L.k1), k2 = boneMap.get(L.k2), foot = boneMap.get(L.kF);
      if (k1) {
        k1.rotation.x = hipX * (L.front ? 0.72 : 0.62);
        k1.rotation.z = L.side * splay;
      }
      if (k2) {
        k2.rotation.x = fold;
        k2.rotation.z = -L.side * splay * 0.72;
      }
      if (foot) {
        foot.rotation.x = (L.front ? 0.08 : 0.14) + lift * 0.16 - hipX * 0.16;
        foot.rotation.z = -L.side * splay * 0.28;
      }
    }

    // —— 头颈：前低、视线锁定；颈部对冲胸腰扭动，避免头像被身体甩走 ——
    const neck = boneMap.get("Neck"), head = boneMap.get("Head"), jaw = boneMap.get("Jaw");
    const midY = mid ? mid.rotation.y : 0, chestY = chest ? chest.rotation.y : 0;
    if (neck) { neck.rotation.x = 0.18 + lean * 0.42; neck.rotation.y = -(midY * 0.7 + chestY); }
    if (head) {
      const neckY = neck ? neck.rotation.y : 0;
      head.rotation.x = 0.08 + lean * 0.5;
      head.rotation.y = -neckY * 0.22;
    }
    if (jaw) jaw.rotation.x = 0.02;

    // —— 尾：低位配平，小幅相位延迟扫尾，避免潜行时尾尖过度兴奋 ——
    const tailAmp = THREE.MathUtils.clamp(ctx.tail ?? 0.18, 0, 0.5);
    for (let i = 1; i <= 5; i++) {
      const tb = boneMap.get(`Tail${i}`);
      if (!tb) break;
      tb.rotation.x = 0.2 + low * 0.45 - i * 0.012;
      tb.rotation.y = Math.sin(phase - i * 0.38) * (0.05 + i * 0.025) * tailAmp;
    }
  }

  /** 奔跃步态（rotary gallop）：大摆幅四肢 + 脊柱弓张发力 + 离地浮沉
   *  关节量程参照猫科奔袭数据：髋 45~110°、膝 50~115°（摆幅远超对角步态） */
  static _gallop(boneMap, gait, moving) {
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
      const k1 = boneMap.get(L.k1), k2 = boneMap.get(L.k2), kF = boneMap.get(L.kF);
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
    // 脊柱弓张：躯干弓起↔伸展（gallop 的核心推进器）
    const tick = gait * Math.PI * 2;
    const gMid = boneMap.get("Mid"), gChest = boneMap.get("Chest"), gPelvis = boneMap.get("Pelvis");
    if (gMid) gMid.rotation.x = Math.sin(tick) * 0.17 * moving;
    if (gChest) gChest.rotation.x = Math.sin(tick + 0.5) * 0.13 * moving;
    if (gPelvis) gPelvis.rotation.x = Math.sin(tick - 0.4) * 0.1 * moving;
    // 离地浮沉：腾空期上抛
    const gRoot = boneMap.get("Root");
    if (gRoot) gRoot.position.y += Math.max(0, Math.sin(tick)) * 0.06 * moving;
  }

  /** 飞跃姿态：前肢前探、后肢后蹬、脊柱伸展、头前指、尾拉直 —— 出膛炮弹直线 */
  static _leapPose(boneMap, k) {
    const set = (n, v) => { const b = boneMap.get(n); if (b) b.rotation.x = v * k; };
    set("FL1", -1.05); set("FL2", 0.22); set("FLFoot", 0.1); // 前掌尽量前够（扑击落点）
    set("FR1", -1.05); set("FR2", 0.22); set("FRFoot", 0.1);
    set("BL1", 0.72); set("BL2", 0.45); set("BLFoot", 0.32);
    set("BR1", 0.72); set("BR2", 0.45); set("BRFoot", 0.32);
    set("Mid", -0.09); set("Chest", -0.07);
    set("Neck", 0.18); set("Head", 0.08);
    for (let i = 1; i <= 5; i++) {
      const tb = boneMap.get(`Tail${i}`);
      if (!tb) break;
      tb.rotation.y *= 1 - k;             // 尾摆收拢
      tb.rotation.x = (0.08 + i * 0.015) * k; // 尾顺体拉直
    }
  }

  /** 跳跃行步态（兔形目）：双后肢同频蹬跃、前肢落地支撑、脊椎弓张如箭 */
  static _hop(boneMap, gait, moving) {
    const tick = gait * Math.PI * 2;          // 每个步态周期一次腾跃
    const push = Math.max(0, Math.sin(tick)); // 蹬地冲量 0→1→0
    const set = (n, v) => { const b = boneMap.get(n); if (b) b.rotation.x = v; };
    // 脊椎：弓起 ↔ 舒展（弓箭式）
    set("Mid", Math.sin(tick) * 0.16 * moving);
    set("Chest", Math.sin(tick + 0.4) * 0.1 * moving);
    // 腾空抛物线叠加于根骨呼吸浮动之上
    const hRoot = boneMap.get("Root");
    if (hRoot) hRoot.position.y += push * 0.06 * moving;
    // 双后肢同频：蹬地伸直 ↔ 腾空深折（不再镜像交替）
    const hip = (-0.1 + push * 0.4) * moving;
    const knee = (0.85 - push * 0.7) * moving;
    for (const k of ["BL1", "BR1"]) set(k, hip);
    for (const k of ["BL2", "BR2"]) set(k, knee);
    for (const k of ["BLFoot", "BRFoot"]) set(k, (0.3 - push * 0.5) * moving);
    // 前肢落地支撑，微微错开防呆板
    set("FL1", Math.cos(tick) * 0.3 * moving);
    set("FR1", Math.cos(tick + 0.25) * 0.3 * moving);
    set("FL2", Math.max(0, -Math.sin(tick)) * 0.45 * moving);
    set("FR2", Math.max(0, -Math.sin(tick + 0.25)) * 0.45 * moving);
  }

  /** 步态：趾行关节方向 —— 前肢肘只向后弯；后肢 Z 形（膝前凸、飞节后折） */
  static _gait(boneMap, gait, moving) {
    // 约定 rotation.x 为正 = 腿向后摆、为负 = 向前摆
    for (const L of LEGS) {
      const p = ((gait + L.phase) % 1 + 1) % 1;
      let hipX, fold;
      // 前腿前探极限比后腿更深（-0.62 vs -0.48）：虎掌向前跨幅更大（匍匐同走此分支）
      const fwd = L.front ? -0.62 : -0.48;
      if (p < SWING) {
        // 摆动期：腿由后向前摆（hipX +→−），关节主动折叠防爪蹭地
        const s = p / SWING;
        hipX = THREE.MathUtils.lerp(0.42, fwd, Math.pow(s, 0.75));
        fold = Math.sin(Math.PI * s); // 0→1→0，摆动中段折叠最深
      } else {
        // 支撑期：爪钉地，腿整体由前向后蹬（hipX −→+），关节舒展
        const s = (p - SWING) / (1 - SWING);
        hipX = THREE.MathUtils.lerp(fwd, 0.42, s);
        fold = 0;
      }
      hipX *= moving; fold *= moving;
      const k1 = boneMap.get(L.k1), k2 = boneMap.get(L.k2), kF = boneMap.get(L.kF);
      if (L.front) {
        if (k1) k1.rotation.x = hipX * 0.65;                  // 肩：前后摆
        if (k2) k2.rotation.x = fold * 0.95;                  // 肘：仅向后折（绝不前凸）
        if (kF) kF.rotation.x = fold * 0.4 - hipX * 0.25;     // 腕：抬爪向后收、落地放平
      } else {
        if (k1) k1.rotation.x = hipX * 0.55;                  // 髋：前后摆
        if (k2) k2.rotation.x = fold * 0.9;                   // 膝：屈曲 → 小腿后收、膝盖前凸
        if (kF) kF.rotation.x = fold * 0.55;                  // 飞节（踝）：向后折
      }
    }
  }

  /** 非行走状态：四肢缓慢回正 */
  static _legsRelax(boneMap, dt) {
    const k = Math.min((Number.isFinite(dt) ? dt : 0.016) * 4, 1);
    for (const L of LEGS) {
      for (const key of [L.k1, L.k2, L.kF]) {
        const b = boneMap.get(key);
        if (!b) continue; // 稀疏 boneMap（只有足底锚点）时静默跳过，不抛异常
        b.rotation.x += (0 - b.rotation.x) * k;
      }
    }
  }
}

// 颈/头 yaw 解剖限位（静态只读字段）：场景侧 tiger.js 在施加「瞄准/追视」增量之后还要再钳一次合计值，
// 限位判据必须与驱动器同源，否则会出现「驱动器钳过、增量又拧断」的两套标准（旧实现合计可达 ~2.6rad≈150°）。
// 回滚：tiger.js 侧 TIGER_HEAD_YAW_CLAMP=false 即不再读这些字段（退回旧「只钳增量」分支）。
FelineLocomotionController.NECK_YAW_LIMIT = BREATH.NECK_Y;   // 颈骨单独上限(rad，≈77°)
FelineLocomotionController.HEAD_YAW_LIMIT = 0.85;            // 头骨单独上限(rad，≈49°)
FelineLocomotionController.HEAD_TOTAL_YAW_LIMIT = 1.7;       // 颈+头合计上限(rad，≈97°，猫科寰枢关节极限附近)
FelineLocomotionController.HEAD_LEVEL = HEAD_LEVEL;          // 头颈归正限位（仰头/yaw/roll 三阈值）

// ==================== 运动学相位表（单一真源，场景侧 tiger.js 共用） ====================
// 回滚点：tiger.js 侧 TIGER_MOTION_FIX=false 即不再读这些静态表/方法，
//         退回「四肢与尾完全交给底层 update」的旧实现。
FelineLocomotionController.LEG_PHASES = [0.25, 0.75, 0.0, 0.5]; // [FL, FR, BL, BR] 对角步序（与 LEGS 一致）
FelineLocomotionController.SWING_RATIO = SWING;                 // 摆动期占比 0.35（支撑期 0.65）
// 奔跃相位表（监工 g21「limb gait walk/run」）：与 tiger.js PRINT_PHASES.gallop 同源，
// 骨骼髋角与地面爪印因此严格同相；回滚：tiger.js 不再读这两个字段即退回纯对角步序。
FelineLocomotionController.RUN_PHASES = [0.46, 0.53, 0.0, 0.07]; // [FL, FR, BL, BR] 后肢对先着地
FelineLocomotionController.RUN_SWING_RATIO = 0.45;               // 奔跃摆动期占比（离地占比高）
FelineLocomotionController.TAIL_LAG = 0.5;                      // 尾链行波每节相位延迟(rad)
FelineLocomotionController.TAIL_BASE = 0.05;                    // 尾根摆幅(rad)
FelineLocomotionController.TAIL_STEP = 0.045;                   // 自根到梢摆幅递增(rad/节)

// 头颈俯仰上限表（判据＝吻端世界朝向的 Y 分量 fwdY；fwdY ≤ 上限即不干预，超过则把头压回）。
// 单一真源：tiger.js 的 tick 内归正与「末帧姿态守卫 _finalGuard」共用同一判据，
// 杜绝「驱动器钳过、后续瞄准/咬合/标记增量又拧回去」的两套标准（监工 g22 翻头根因之一）。
// 回滚：tiger.js 侧 TIGER_POSE_GUARD=false 即不再读本表（退回旧「仅落地非卧息期绝对阈值」分支）。
FelineLocomotionController.HEAD_PITCH_LIMIT = {
  ROAR: 0.55,   // 咆哮：刻意昂首张吻
  REST: 0.30,   // 卧息：坐定/浅睡允许略抬，但不到下巴朝天
  AIR: 0.26,    // 飞扑腾空：头前指锁定落点，不允许白色底面朝天（旧实现此态整段跳过归正）
  GROUND: 0.06, // 落地各态（驻足/潜行/巡游/奔跃）：吻端近水平
};

// ==================== 翻头根因修复档位（监工 g23，回滚点） ====================
// 回滚：tiger.js 侧 TIGER_POSE_GUARD_V2 = false（或 config.tiger.poseGuardV2 = false）
//       → 不再读下面三组字段：档位退回上面的 HEAD_PITCH_LIMIT、无俯仰硬底、
//         _levelHeadPitch 退回「线性近似 + 0.4rad 截顶」、守卫后不再重解 V3 蒙皮、账本不对齐。
// 为什么必须收紧 ROAR/REST：tiger.js 里根本没有配套咆哮姿态（无张口、无昂首、无音效），
//   ROAR 只是 `驻足 && sin(t*0.8)>0.85` 掷出来的一个 bioState 标签（周期 7.85s、每次约 1s）。
//   旧档 0.55 等于给这一秒发「下巴上扬许可证」（asin0.55≈33°），同窗口耳态 mode 又被压到 0.12，
//   画面就是「下巴上扬 + 耳朵消失」，十余秒后窗口过去自行恢复 —— 与监工观察的时间尺度完全吻合。
FelineLocomotionController.HEAD_PITCH_LIMIT_V2 = {
  ROAR: 0.20,   // 咆哮：仍保留可见昂首（≈11.5°），但不再是朝天许可证
  REST: 0.22,   // 卧息：坐定躯干抬起 0.48rad 时由头骨补偿回水平带，不再整头朝天
  AIR: 0.20,    // 飞扑腾空：吻端前指锁定落点
  GROUND: 0.06, // 落地各态（驻足/接近/相伴/潜行/巡游/奔跃）：吻端近水平
};
// 头骨/颈枢轴俯仰硬底(rad)：rotation.x 负＝下巴朝天。**与 bioState 无关**，任何档位之后都不得低于此值。
// 这是「整块白色底面朝上」的最后防线：杜绝「状态被误判成 ROAR/REST 就放宽上限」这一类漏判。
// 取值依据：全仓所有合法姿态里头骨自身俯仰最负只到 −0.09（伸懒腰 headPitch），−0.42rad≈24° 已极宽。
FelineLocomotionController.HEAD_UP_FLOOR = { head: -0.42, neck: -0.55 };
// 单帧下压上限(rad)：旧实现 0.4 太小（仰角 >0.46rad 永远钳不住）；1.6rad≈92° 覆盖「吻端正对天空」的极端翻头。
FelineLocomotionController.HEAD_PITCH_MAX_ADD = 1.6;
