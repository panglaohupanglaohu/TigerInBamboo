资产 id: tiger-motion
资产: 斑阑·虎 —— 动作（步态/姿态/呼吸/扑击）
需覆盖维度: motion, skeleton

输出 JSON 结构：
{"asset":"<id>","name":"<中文名>","summary":"<一句话总评原设计>",
 "issues":[{"id":"<asset>-1","dimension":"model|material|color|skeleton|motion|habit","title":"<缺陷标题>",
   "evidence":{"file":"<相对仓库路径>","function":"<函数/方法名>","quote":"<逐字引用的一小段原代码，≤160字符>"},
   "why_wrong":"<为什么不对：解剖/美术/动画/行为学依据>","goal":"<进化目标>",
   "change":{"file":"<文件>","function":"<函数>","approach":"<具体改法：参数/算法/结构>"},
   "visible_effect":"<进化后在画面中肉眼能看到什么>","priority":1-3,"risk":"<风险与回滚点>"}],
 "first_generation":"<建议第一代先进化哪一条 issue id 及理由>"}
要求：issues 4~7 条，覆盖本资产列出的每个维度至少 1 条；evidence.quote 必须真实存在于给你的代码中。

# 真实源码

### frontend/js/bio/FelineLocomotionController.js 第1-364行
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
      else this._gait(boneMap, gait, moving * gaitAmp);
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
        k1.rotation.x = hipX * 0.65;                  // 肩：前后摆
        k2.rotation.x = fold * 0.95;                  // 肘：仅向后折（绝不前凸）
        kF.rotation.x = fold * 0.4 - hipX * 0.25;     // 腕：抬爪向后收、落地放平
      } else {
        k1.rotation.x = hipX * 0.55;                  // 髋：前后摆
        k2.rotation.x = fold * 0.9;                   // 膝：屈曲 → 小腿后收、膝盖前凸
        kF.rotation.x = fold * 0.55;                  // 飞节（踝）：向后折
      }
    }
  }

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

### frontend/js/tiger.js 第448-660行
  update(dt, time, grove, rabbit) {
    const cfg = this.config.tiger;
    const baseSpeed = 1.15 * cfg.speed;

    // 帧首撤销上帧的头颈瞄准增量：让步态驱动器从干净基线插值，瞄准量不逐帧累积
    if (this._aimApplied) {
      const a = this._aimApplied;
      a.neck?.rotation && (a.neck.rotation.y -= a.ny);
      if (a.head) { a.head.rotation.y -= a.hy; a.head.rotation.x -= a.hx; }
      this._aimApplied = null;
    }

    // —— 捕食（音乐触发）：潜行 → 爆发 → 飞扑 → 叼起献母，优先于觅母与巡游 ——
    this._mother = rabbit;
    const huntCtl = this._huntStep(dt, baseSpeed);

    // —— 觅母：发现母亲（雪兔）则缓步接近（不扑不快）；
    // 近身相伴片刻后回归巡游，跟丢了也放弃 ——
    this._approachCd = Math.max(0, (this._approachCd ?? 0) - dt);
    let stalk = null;
    let motherDistance = Infinity;
    if (!huntCtl && rabbit && rabbit.group.visible !== false) {
      const rd = this.group.position.distanceTo(rabbit.group.position);
      motherDistance = rd;
      if ((this._with ?? 0) > 0) {
        this._with -= dt;
        stalk = "stay";
        if (this._with <= 0 || rd > 4.5) { this._with = 0; this._approachCd = 30; stalk = null; }
      } else if (this._approachCd <= 0 && rd < 7) {
        stalk = rd < 2.0 ? "stay" : "approach";
        if (stalk === "stay") this._with = 6;
      }
    }
    this._dialogIntentCd = Math.max(0, this._dialogIntentCd - dt);
    const dialogStart = this.config.dialog?.startDistance ?? 2.0;
    const motherHoriz = rabbit
      ? Math.hypot(this.group.position.x - rabbit.group.position.x, this.group.position.z - rabbit.group.position.z)
      : Infinity;
    if (!huntCtl && stalk === "stay" && motherHoriz <= dialogStart && this._dialogIntentCd <= 0) {
      const after = this._afterHuntDialog;
      this.mind.signal("dialog", {
        target: rabbit?.mind?.identity?.id || "rabbit-mother",
        reason: after?.reason || "proximity",
        context: after?.context || "竹林里与母亲相伴",
      });
      this._dialogIntentCd = 4;
    }

    // —— 行为层：捕食 / 觅母 / 巡游 / 驻足观望（内驱力计时器） ——
    let targetSpeed = baseSpeed;
    if (huntCtl) {
      targetSpeed = huntCtl.targetSpeed;
      this.state = huntCtl.label;
    } else if (stalk === "approach") {
      targetSpeed = baseSpeed * 0.35; // 有意接近，但不要太快
      this.state = "接近";
    } else if (stalk === "stay") {
      targetSpeed = 0;
      this.state = "相伴";
    } else if (this._pauseLeft > 0) {
      this._pauseLeft -= dt;
      targetSpeed = 0;
      this.state = "驻足";
    } else {
      this._pauseTimer -= dt;
      if (this._pauseTimer <= 0) {
        this._pauseLeft = cfg.pauseDuration ?? 2.4;
        this._pauseTimer = (cfg.pauseInterval ?? 16) * (0.8 + Math.random() * 0.6);
      }
      this.state = "巡游";
    }
    this._speedCur += (targetSpeed - this._speedCur) * Math.min(dt * 3, 1);
    const moving = THREE.MathUtils.clamp(this._speedCur / baseSpeed, 0, 1);

    // —— 运动层：捕食直趋猎物 / 觅母直趋 / 沿巡游路径 ——
    const gp = this.group.position;
    let targetYaw;
    if (huntCtl) {
      if (!huntCtl.locked) {
        const dir = huntCtl.dir;
        const dist = dir.length();
        if (dist > 1.2) {
          dir.normalize();
          gp.x += dir.x * this._speedCur * dt;
          gp.z += dir.z * this._speedCur * dt;
        }
        this._resolveRocksPoint(gp, 0.55, dir.x, dir.z); // 岩石刚体：绕石而行
        gp.y = groundHeight(gp.x, gp.z);
      }
      // 匍匐深压由骨骼控制器处理；根节点不再下沉，避免虎身穿入地表。
      targetYaw = Math.atan2(huntCtl.dir.x, huntCtl.dir.z);
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
      this._syncPathT(gp); // 巡游相位跟到最近点，收兵回归时不瞬移
    } else if (stalk) {
      const rp = rabbit.group.position;
      const dir = new THREE.Vector3(rp.x - gp.x, 0, rp.z - gp.z);
      const dist = dir.length();
      if (stalk === "approach" && dist > 1.6) {
        dir.normalize();
        gp.x += dir.x * this._speedCur * dt;
        gp.z += dir.z * this._speedCur * dt;
      }
      this._resolveRocksPoint(gp, 0.55, dir.x, dir.z); // 岩石刚体：绕石而行
      gp.y = groundHeight(gp.x, gp.z);
      targetYaw = Math.atan2(dir.x, dir.z);
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
      this._syncPathT(gp); // 巡游相位跟到最近点，回归路径时不瞬移
    } else {
      this.pathT = (this.pathT + (this._speedCur * dt) / this.pathLength) % 1;
      const p = this.path.getPointAt(this.pathT);
      const offPath = Math.hypot(p.x - gp.x, p.z - gp.z);
      if (offPath > 1.6) {
        // 离径（捕猎/觅母/思量之后）：径直走回路径附近，虎不瞬移、不消失重生
        const d = Math.max(offPath, 1e-4);
        const nx = (p.x - gp.x) / d, nz = (p.z - gp.z) / d;
        gp.x += nx * this._speedCur * dt;
        gp.z += nz * this._speedCur * dt;
        this._resolveRocksPoint(gp, 0.55, nx, nz); // 岩石刚体：绕石而行
        gp.y = groundHeight(gp.x, gp.z);
        targetYaw = Math.atan2(p.x - gp.x, p.z - gp.z);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
      } else {
        const tan = this.path.getTangentAt(this.pathT);
        const y = groundHeight(p.x, p.z);
        const ahead = this.path.getPointAt((this.pathT + 0.01) % 1);
        const slope = (groundHeight(ahead.x, ahead.z) - y) * 0.8;
        gp.set(p.x, y, p.z);
        this._resolveRocksPoint(gp, 0.55, tan.x, tan.z); // 岩石刚体：路径穿石处滑绕而过
        gp.y = groundHeight(gp.x, gp.z);
        targetYaw = Math.atan2(tan.x, tan.z);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, THREE.MathUtils.clamp(slope, -0.2, 0.2), 0.1);
      }
    }
    // 捕食全程身体跟踪猎物当前位置（跃起未擒时也随猎物移动修正朝向；思量/空擒转体除外）
    const huntPrey = this._hunt?.prey;
    const trackPrey = huntCtl && huntPrey && !this._hunt.caught
      && huntPrey.state !== "被获" && !["ponder", "carry"].includes(this._hunt.stage);
    if (trackPrey) targetYaw = Math.atan2(huntPrey.pos.x - gp.x, huntPrey.pos.z - gp.z);
    this.group.rotation.y += shortestAngle(this.group.rotation.y, targetYaw) * Math.min(dt * (trackPrey ? 7 : 4), 1);

    // 全状态最终裁决：成功捕获、扑空、献获、进食、思量、觅母和巡游均不得低于地表。
    // 飞扑弧线的 y 高于 floorY 时保持原高度，落地时恰好钳回地面。
    enforceTigerGroundFloor(gp);

    // 物理刚体随动：kinematic 体需要速度量才能正确推挤竹竿（限速防脉冲）
    if (this.body) {
      const bp = this.body.position;
      const inv = 1 / Math.max(dt, 1e-4);
      const vx = THREE.MathUtils.clamp((gp.x - bp.x) * inv, -4, 4);
      const vz = THREE.MathUtils.clamp((gp.z - bp.z) * inv, -4, 4);
      this.body.velocity.set(vx, 0, vz);
      bp.set(gp.x, gp.y, gp.z);
      this.body.quaternion.setFromEuler(0, this.group.rotation.y, 0);
    }

    // —— 骨骼动画（状态机驱动器） ——
    // 步态相位按速度积分；匍匐时叠加 cadence（小步快走），使脚下与位移严格同步、不打滑
    this._gaitCyc = (this._gaitCyc + (this._speedCur / 1.25) * (huntCtl?.cadence ?? 1) * dt) % 1;
    // 状态映射：行进→WALK；驻足→IDLE；驻足偶发咆哮→ROAR
    const roar = this.state === "驻足" && Math.sin(time * 0.8) > 0.85;
    const bioState = huntCtl?.bioState ?? (moving > 0.25 ? "WALK" : roar ? "ROAR" : "IDLE");
    this.entity.setBehaviorState(bioState);
    this.entity.tick({
      time, dt, gait: this._gaitCyc, moving,
      gaitAmp: huntCtl?.gaitAmp ?? 1,
      locomotion: huntCtl?.stage === "sprint" ? "gallop" : undefined, // 爆发切奔跃步态
      leap: huntCtl?.leap ?? 0,       // 飞跃姿态（出膛直线）
      air: huntCtl?.air ?? 0,         // 腾空弧度相位（0 起跳→1 弧顶→0 落地）
      arc: huntCtl?.arc ?? 0,         // 飞扑进度（0 起跳→0.55 弧顶→1 落地）
      crouch: huntCtl?.crouch ?? 0,   // 匍匐膝折身沉
    });

    // 虎头锁定猎物：身体未转足的偏角由颈/头骨补足（无论匍匐、奔跑、跃起；
    // 空擒转体/献获/思量除外——猎物已入爪口或已脱离追击）。
    // 增量记在 _aimApplied，下一帧首撤销，避免与驱动器插值叠加累积。
    if (trackPrey) {
      const dx = huntPrey.pos.x - gp.x, dz = huntPrey.pos.z - gp.z;
      const dy = huntPrey.pos.y - (gp.y + 1.0); // 猎物相对头高（≈1m）的仰角
      const yawErr = shortestAngle(this.group.rotation.y, Math.atan2(dx, dz));
      const pitchErr = Math.atan2(dy, Math.max(Math.hypot(dx, dz), 1e-3));
      const neck = this.entity.boneMap.get("Neck"), head = this.entity.boneMap.get("Head");
      const ay = THREE.MathUtils.clamp(yawErr, -0.9, 0.9);
      const ap = THREE.MathUtils.clamp(-pitchErr, -0.55, 0.55); // 骨局部绕 +X 正转为低头
      const applied = { neck, head, ny: ay * 0.3, hy: ay * 0.7, hx: ap * 0.7 };
      if (neck) neck.rotation.y += applied.ny;
      if (head) {
        head.rotation.y += applied.hy;
        head.rotation.x += applied.hx;
      }
      this._aimApplied = applied;
    }

    // 虎眼生理联动：驻足细缝、行走微张、咆哮怒目浑圆 + 照膜金光
    if (this._eyeUniforms) {
      const u = this._eyeUniforms;
      const tD = bioState === "ROAR" ? 0.85 : bioState === "WALK" ? 0.3 : 0.15;
      const tG = bioState === "ROAR" ? 1.8 : 1.0;
      const k = Math.min(dt * 4, 1);
      u.uPupilDilate.value += (tD - u.uPupilDilate.value) * k;
      u.uGlowIntensity.value += (tG - u.uGlowIntensity.value) * k;
    }

    // 匍匐姿态完全由 FelineLocomotionController._stalk 自管（四肢小步快走 / 脊柱 S 扭 / 尾低垂扫摆），
    // 此处不再手动覆盖骨骼，避免打断尾与躯干的连贯动作。

    // —— 足迹：落地瞬间留印，5 米外消逝 ——
    this._updatePrints(moving);

    // —— 尾：缠竹叠加（在驱动器默认摆动之上） ——
    this._updateTailCurl(dt, grove);
  }

  /** 足迹：四腿进入支撑期（爪落地）时在爪位留下爪印；距虎超 5 米即移除 */
### frontend/assets/swampTiger/tigerCoralGait.js 第1-29行
// Lake-specific character decisions, not a reconstruction of Sable's shaders.
export const TIGER_CORAL_PALETTE=Object.freeze({coat:'#CD8F48',stripe:'#34333D',ink:'#47434F',ivory:'#F2E8D3',nose:'#B97882',eye:'#C8A66E'});
export const TIGER_WALK=Object.freeze({stanceFraction:.65,reach:.95,clearance:.36,phaseOffsets:[.25,.75,0,.5]});
// A grounded foot travels backwards at exactly the actor's forward speed:
// d(local foot)/d(distance) = -1 / actorScale during the stance interval.
export function tigerStrideLength(actorScale){return 2*TIGER_WALK.reach*Math.abs(actorScale)/TIGER_WALK.stanceFraction;}
export function sampleTigerWalk(phase,index,walking=true){
 const u=((phase+TIGER_WALK.phaseOffsets[index])%1+1)%1;
 const s=u<TIGER_WALK.stanceFraction?0:(u-TIGER_WALK.stanceFraction)/(1-TIGER_WALK.stanceFraction);
 // Match the -body-speed stance derivative at both swing boundaries.
 // This is a foot trajectory, not fixed-bone-length anatomical IK.
 const stance=u<TIGER_WALK.stanceFraction;
 const boundarySpeed=-2*TIGER_WALK.reach*(1-TIGER_WALK.stanceFraction)/TIGER_WALK.stanceFraction;
 const ease=s*s*s*(10+s*(-15+6*s));
 const travel=stance?TIGER_WALK.reach-2*TIGER_WALK.reach*u/TIGER_WALK.stanceFraction:
  -TIGER_WALK.reach+boundarySpeed*s+(2*TIGER_WALK.reach-boundarySpeed)*ease;
 // Zero vertical speed at release/contact, same sole datum and peak lift.
 const lift=Math.sin(s*Math.PI)**2;
 return {phase:u,swing:walking?lift:0,travel:walking?travel:0,stance:!walking||stance};
}
// Elliptical muscle envelopes: shoulder/thigh, elbow/knee, wrist/hock, ankle.
// Different profiles prevent the former monotonically tapered tube silhouette.
export function tigerLimbRadius(u,rear=false){
 const p=rear?[[0,.49,.48],[.16,.56,.57],[.40,.37,.40],[.66,.22,.25],[.81,.245,.27],[1,.21,.235]]:[[0,.45,.46],[.17,.48,.50],[.42,.355,.385],[.65,.30,.325],[.84,.225,.25],[1,.215,.24]];
 let i=0;while(i<p.length-2&&u>p[i+1][0])i++;
 const a=p[i],b=p[i+1],t=Math.min(1,Math.max(0,(u-a[0])/(b[0]-a[0]))),s=t*t*(3-2*t);
 return [a[1]+(b[1]-a[1])*s,a[2]+(b[2]-a[2])*s];
}
