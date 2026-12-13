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
// —— 步态占空比 / 步幅解算（回滚开关）——
// SOLVE_STRIDE=false → 完全退回原始行为：SWING 恒 0.35、步幅恒 1.25m（旧硬编码）
const SOLVE_STRIDE = true;
const LEGACY_SWING = 0.35;   // 旧常量摆动期占比
const LEGACY_STRIDE = 1.25;  // 旧硬编码步幅(m)
// 髋摆弧长基准：前肢 (0.42−(−0.62))×0.65 = 0.676rad；后肢按同弧长归一，
// 使四足支撑期足端扫过的弧长一致 → 单一 stride 对所有腿都成立
const HIP_REST = 0.42, REACH_F = -0.62, REACH_H = -0.48;
const HIP_SCALE_F = 0.65;
const SWEEP = (HIP_REST - REACH_F) * HIP_SCALE_F;
const HIP_SCALE_H = SWEEP / (HIP_REST - REACH_H);
const LEG_LEN = 1.0;        // 髋→爪有效腿长(m)，与足底锚点尺度一致
const ANKLE_ROLL_K = 1.7;   // 支撑期踝部滚动补偿增益（抵消残余前滑）

export class FelineLocomotionController {
  /**
   * @param {Map} boneMap - 装配器输出的 name → Bone 索引
   * @param {Object} ctx - { time, dt, state, gait, moving }
   *   time: 累计时钟(s)；dt: 帧间隔；state: 'IDLE'|'WALK'|'ROAR'
   *   gait: 步态周期相位 0..1（由移动速度积分）；moving: 移动混合因子 0..1
   */
  static update(boneMap, ctx) {
    if (!boneMap || boneMap.size === 0) return;
    const { time: t, dt, state, gait, moving = 1, anatomyType = "DIGITIGRADE",
            gaitAmp = 1, spineAmp = 1, tailAmp = 1 } = ctx;

    // 匍匐潜行 / 实验室匍匐：独立状态分支，完全自管姿态（避开行走/匍匐通用逻辑冲突）
    if (state === "STALK" || state === "CREEP") { this._stalk(boneMap, { ...ctx, state: "STALK" }); return; }

    // —— 脊椎：行进时沿体长轻微 S 形波动，呼吸浮动 ——
    const wave = Math.sin(gait * Math.PI * 2);
    const sway = state === "WALK" ? moving : 0;
    boneMap.get("Pelvis").rotation.y = wave * 0.04 * sway * spineAmp;
    boneMap.get("Mid").rotation.y = Math.sin(gait * Math.PI * 2 - 0.6) * 0.05 * sway * spineAmp;
    boneMap.get("Chest").rotation.y = Math.sin(gait * Math.PI * 2 - 1.2) * 0.04 * sway * spineAmp;
    const root = boneMap.get("Root");
    root.position.y = root.userData.baseY + Math.sin(t * 1.7) * 0.008 + Math.abs(wave) * 0.02 * sway * spineAmp;
    root.rotation.x *= Math.max(0, 1 - (dt ?? 0.016) * 5);

    // —— 四肢（leap 姿态在末尾统一覆盖） ——
    if (state === "WALK" && !(ctx.leap > 0.02)) {
      if (anatomyType === "SALTATORIAL") this._hop(boneMap, gait, moving * gaitAmp);
      else if (ctx.locomotion === "gallop") this._gallop(boneMap, gait, moving * gaitAmp);
      else this._gait(boneMap, gait, moving * gaitAmp, ctx);
    } else if (!(ctx.leap > 0.02)) this._legsRelax(boneMap, dt);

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
      root.position.y -= cz * 0.08;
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
    if (onSnow && state === "WALK") {
      const skid = Math.sin(t * 6.3) * slick * 0.5;        // 周期性侧向打滑
      const lean = Math.sin(t * 4.1 + 0.7) * slick * 0.06; // 躯干轻微侧倾
      if (root) root.rotation.z = lean;
      for (const L of LEGS) {
        const foot = boneMap.get(L.kF);
        if (foot) foot.rotation.z = skid * (L.k1[1] === "L" ? -1 : 1);
      }
    } else if (root) {
      const kz = Math.max(0, 1 - (dt ?? 0.016) * 6);
      root.rotation.z *= kz;
      for (const L of LEGS) { const foot = boneMap.get(L.kF); if (foot) foot.rotation.z *= kz; }
    }

    // —— 头颈 ——
    const Neck = boneMap.get("Neck"), Head = boneMap.get("Head"), Jaw = boneMap.get("Jaw");
    if (state === "ROAR") {
      // 咆哮：昂首 + 下颌大张
      Neck.rotation.x += (-0.22 - Neck.rotation.x) * Math.min(dt * 3, 1);
      Neck.rotation.y += (0 - Neck.rotation.y) * Math.min(dt * 3, 1);
      Head.rotation.x += (-0.15 - Head.rotation.x) * Math.min(dt * 3, 1);
      Jaw.rotation.x += (0.45 - Jaw.rotation.x) * Math.min(dt * 6, 1);
    } else if (state === "IDLE") {
      // 驻足：昂首远眺、缓慢扫视；下颌随呼吸微张
      Neck.rotation.y += (Math.sin(t * 0.9) * 0.4 - Neck.rotation.y) * Math.min(dt * 3, 1);
      Neck.rotation.x += (-0.18 - Neck.rotation.x) * Math.min(dt * 3, 1);
      Head.rotation.y += (Math.sin(t * 0.7) * 0.25 - Head.rotation.y) * Math.min(dt * 3, 1);
      Jaw.rotation.x += (0.03 + Math.sin(t * 1.7) * 0.015 - Jaw.rotation.x) * Math.min(dt * 6, 1);
    } else {
      // 巡游：平视、小幅扫视
      Neck.rotation.y += (Math.sin(t * 0.55) * 0.22 - Neck.rotation.y) * Math.min(dt * 2, 1);
      Neck.rotation.x += (0.03 - Neck.rotation.x) * Math.min(dt * 2, 1);
      Head.rotation.y += (Math.sin(t * 0.4) * 0.15 - Head.rotation.y) * Math.min(dt * 2, 1);
      Jaw.rotation.x += (0.03 + Math.sin(t * 1.7) * 0.015 - Jaw.rotation.x) * Math.min(dt * 6, 1);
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
    boneMap.get("Tail1").rotation.x = 0.06 + Math.cos(waveT * 2) * 0.05; // 尾根微起伏
    boneMap.get("Tail5").rotation.x = 0.22; // 尾尖自信上翘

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
      root.position.y = root.userData.baseY - low + Math.sin(phase * 2) * 0.008;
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
        k1.rotation.x = hipX * 0.8;
        k2.rotation.x = fold * 0.9;
        kF.rotation.x = fold * 0.45 - hipX * 0.3;
      } else {
        k1.rotation.x = hipX * 0.75;
        k2.rotation.x = fold * 1.0;
        kF.rotation.x = fold * 0.6;
      }
    }
    // 脊柱弓张：躯干弓起↔伸展（gallop 的核心推进器）
    const tick = gait * Math.PI * 2;
    boneMap.get("Mid").rotation.x = Math.sin(tick) * 0.17 * moving;
    boneMap.get("Chest").rotation.x = Math.sin(tick + 0.5) * 0.13 * moving;
    boneMap.get("Pelvis").rotation.x = Math.sin(tick - 0.4) * 0.1 * moving;
    // 离地浮沉：腾空期上抛
    boneMap.get("Root").position.y += Math.max(0, Math.sin(tick)) * 0.06 * moving;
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
    // 脊椎：弓起 ↔ 舒展（弓箭式）
    boneMap.get("Mid").rotation.x = Math.sin(tick) * 0.16 * moving;
    boneMap.get("Chest").rotation.x = Math.sin(tick + 0.4) * 0.1 * moving;
    // 腾空抛物线叠加于根骨呼吸浮动之上
    boneMap.get("Root").position.y += push * 0.06 * moving;
    // 双后肢同频：蹬地伸直 ↔ 腾空深折（不再镜像交替）
    const hip = (-0.1 + push * 0.4) * moving;
    const knee = (0.85 - push * 0.7) * moving;
    for (const k of ["BL1", "BR1"]) boneMap.get(k).rotation.x = hip;
    for (const k of ["BL2", "BR2"]) boneMap.get(k).rotation.x = knee;
    for (const k of ["BLFoot", "BRFoot"]) boneMap.get(k).rotation.x = (0.3 - push * 0.5) * moving;
    // 前肢落地支撑，微微错开防呆板
    boneMap.get("FL1").rotation.x = Math.cos(tick) * 0.3 * moving;
    boneMap.get("FR1").rotation.x = Math.cos(tick + 0.25) * 0.3 * moving;
    boneMap.get("FL2").rotation.x = Math.max(0, -Math.sin(tick)) * 0.45 * moving;
    boneMap.get("FR2").rotation.x = Math.max(0, -Math.sin(tick + 0.25)) * 0.45 * moving;
  }

  /** 摆动期占比：低速占空比↑（步幅短、步频高），高速摆动期↑。
   *  回滚：SOLVE_STRIDE=false 时恒返回旧常量 0.35。 */
  static swingRatio(moving = 1) {
    if (!SOLVE_STRIDE) return LEGACY_SWING;
    return THREE.MathUtils.lerp(0.28, 0.42, THREE.MathUtils.clamp(moving, 0, 1));
  }

  /** 步幅解算量：髋摆弧长 × 有效腿长 ÷ (1−swing)。
   *  支撑期足端相对躯干扫过的弧长必须等于躯干在支撑期的位移，否则接触点必滑。
   *  回滚：SOLVE_STRIDE=false 时返回旧硬编码 1.25。 */
  static strideLen({ actorScale = 1, legLen = LEG_LEN, moving = 1 } = {}) {
    if (!SOLVE_STRIDE) return LEGACY_STRIDE;
    const swing = FelineLocomotionController.swingRatio(moving);
    return THREE.MathUtils.clamp((SWEEP * legLen * actorScale) / (1 - swing), 0.3, 2.4);
  }

  /** 步态：趾行关节方向 —— 前肢肘只向后弯；后肢 Z 形（膝前凸、飞节后折）
   *  支撑期附加踝部滚动补偿，使足底 world 切向速度 ≈ 0（爪钉在雪面上） */
  static _gait(boneMap, gait, moving, ctx = {}) {
    const mv = THREE.MathUtils.clamp(moving, 0, 1);
    const swing = FelineLocomotionController.swingRatio(ctx.moving ?? mv);
    const actorScale = ctx.actorScale ?? 1;
    // 约定 rotation.x 为正 = 腿向后摆、为负 = 向前摆
    for (const L of LEGS) {
      const p = ((gait + L.phase) % 1 + 1) % 1;
      let hipX, fold, ankleRoll = 0;
      // 前腿前探极限比后腿更深（-0.62 vs -0.48）：虎掌向前跨幅更大（匍匐同走此分支）
      const fwd = L.front ? REACH_F : REACH_H;
      const hipScale = (L.front ? HIP_SCALE_F : HIP_SCALE_H) * actorScale;
      if (p < swing) {
        // 摆动期：腿由后向前摆（hipX +→−），关节主动折叠防爪蹭地
        const s = p / swing;
        hipX = THREE.MathUtils.lerp(HIP_REST, fwd, Math.pow(s, 0.75));
        fold = Math.sin(Math.PI * s); // 0→1→0，摆动中段折叠最深
      } else {
        // 支撑期：爪钉地，腿整体由前向后蹬（hipX −→+），关节舒展
        const s = (p - swing) / (1 - swing);
        hipX = THREE.MathUtils.lerp(fwd, HIP_REST, s);
        fold = 0;
        // —— 支撑期导数匹配：髋角速度按弦长折算后与躯干速度残差 → 踝部滚动补偿 ——
        // 足端水平位置 ≈ legLen·sin(hipTotal)，其导数含 cos 衰减；残差即残余前滑比例。
        const hipTotal = hipX * hipScale;
        const slip = 1 - Math.cos(hipTotal);            // 0.03~0.08 的残余前滑
        const roll = (s - 0.5) * 2;                     // −1(触地) → +1(蹬离)
        ankleRoll = (ANKLE_ROLL_K * slip + 0.05 * roll) * mv;
      }
      hipX *= moving; fold *= moving;
      const k1 = boneMap.get(L.k1), k2 = boneMap.get(L.k2), kF = boneMap.get(L.kF);
      if (L.front) {
        k1.rotation.x = hipX * hip

  /** 非行走状态：四肢缓慢回正 */
  static _legsRelax(boneMap, dt) {
    const k = Math.min(dt * 4, 1);
    for (const L of LEGS) {
      for (const key of [L.k1, L.k2, L.kF]) {
        const b = boneMap.get(key);
        b.rotation.x += (0 - b.rotation.x) * k;
      }
    }
  }
}
