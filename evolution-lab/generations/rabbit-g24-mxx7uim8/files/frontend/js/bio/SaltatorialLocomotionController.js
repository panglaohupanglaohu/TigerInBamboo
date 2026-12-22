// SaltatorialLocomotionController — 兔科（SALTATORIAL）跳跃步态控制器（rabbit-3 实现）
// 后肢主导：髋-膝-踝 蓄(-0.5)-蹬(+0.9)-收(-0.3) 三段；前肢腾空前伸、落地支撑；
// 脊柱 S 形屈伸相位滞后 0.15 周期；耳（Ear_L/Ear_R，rabbitInk.js 实证存在）与尾（Tail1/Tail3）为表情骨。
// 骨名按候选键在 boneMap 解析实际骨骼，未命中即空值跳过该通道，绝不抛错。
// 回滚：BioEntityMesh.tick 的分派三元（SALTATORIAL_DISPATCH）——置 false 或删三元即回 Feline。

const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// —— rabbit-3 g14 回滚开关：置 false 即退回 g13 旧候选键分支（Hip_L/Knee_L/Spine1… 实测全不命中，四肢/脊柱静止）——
const REAL_BONE_KEYS = true;
// 真实键优先、旧候选键兜底；开关关闭时只走旧候选键（可还原的原始分支）
const K = (real, legacy) => (REAL_BONE_KEYS ? [real, ...legacy] : legacy);

// 按候选键取首个存在的骨骼（兼容 Map.get 与对象下标），缺失返回 null
function pickBone(boneMap, keys) {
  if (!boneMap) return null;
  for (const k of keys) {
    let b = null;
    try { b = typeof boneMap.get === "function" ? boneMap.get(k) : boneMap[k]; } catch (e) { b = null; }
    if (b && b.isObject3D) return b;
  }
  return null;
}

// 首帧记录骨骼基准姿态，之后只叠加增量，不破坏绑定姿势
// g14：armed=false（已起跳）且尚无基准时返回 null —— 由 setRotX 跳过该通道，防首帧带姿态锁偏
function baseRot(bone, axis, armed = true) {
  const key = "_saltBase" + axis;
  if (bone.userData[key] === undefined) {
    if (!armed) return null;
    bone.userData[key] = bone.rotation[axis];
  }
  return bone.userData[key];
}

// 基准+增量写入 rotation[axis]；无基准且已起跳时跳过（防逐帧累加漂移）。耳/尾仍直用 baseRot（同 g13）
function setRotX(bone, axis, delta, armed) {
  if (!bone) return;
  const b = baseRot(bone, axis, armed);
  if (b === null) return;
  bone.rotation[axis] = b + delta;
}

// 后肢三段目标角增量（rad）：蓄 0~0.09 / 蹬 0.09~0.12 / 腾 0.12~0.81 / 落 0.81~1（与 rabbit.js LEAP_CURVE 对齐）
function hindTargets(u) {
  const crouch = smooth(0.0, 0.09, u) * (1 - smooth(0.09, 0.12, u));
  const push = smooth(0.09, 0.115, u) * (1 - smooth(0.12, 0.22, u));
  const tuck = smooth(0.12, 0.30, u) * (1 - smooth(0.81, 0.95, u));
  const reach = smooth(0.81, 0.92, u) * (1 - smooth(0.95, 1.0, u));
  return {
    hip: -0.5 * crouch + 0.9 * push - 0.3 * tuck + 0.25 * reach,
    knee: 0.7 * crouch - 0.3 * push + 0.5 * tuck - 0.15 * reach,
    ankle: 0.5 * crouch - 0.6 * push + 0.3 * tuck - 0.2 * reach,
  };
}

// 前肢：腾空前伸并拢、落地支撑缓冲
function foreTargets(u) {
  const tuck = smooth(0.12, 0.30, u) * (1 - smooth(0.81, 0.95, u));
  const reach = smooth(0.81, 0.92, u) * (1 - smooth(0.95, 1.0, u));
  return {
    shoulder: -0.45 * tuck + 0.2 * reach,
    elbow: 0.35 * tuck - 0.25 * reach,
  };
}

export const SaltatorialLocomotionController = {
  update(boneMap, ctx = {}) {
    const u = (((ctx.gait ?? 0) % 1) + 1) % 1;
    const moving = clamp01(ctx.moving ?? 0);
    const time = ctx.time ?? 0;
    const alert = clamp01(ctx.alert ?? 0.5);
    const relax = clamp01(ctx.relax ?? 0);
    const armed = moving < 0.02;   // g14：仅"未起跳"帧锁定基准姿态（首帧即 IDLE，moving=0 → 基准=绑定姿势）

    // 后肢：髋-膝-踝 蓄-蹬-收（左右同相；骨骼缺失自动跳过）
    const hind = hindTargets(u);
    for (const s of ["L", "R"]) {
      const hip = pickBone(boneMap, K(`B${s}1`, [`Hip_${s}`, `HindLeg_${s}`, `Hind_${s}`, `Thigh_${s}`]));
      const knee = pickBone(boneMap, K(`B${s}2`, [`Knee_${s}`, `HindKnee_${s}`, `Shin_${s}`]));
      const ankle = pickBone(boneMap, K(`B${s}Foot`, [`Ankle_${s}`, `HindAnkle_${s}`, `Hock_${s}`, `Foot_${s}`]));
      setRotX(hip, "x", hind.hip * moving, armed);
      setRotX(knee, "x", hind.knee * moving, armed);
      setRotX(ankle, "x", hind.ankle * moving, armed);
    }

    // 前肢：腾空前伸 / 落地支撑
    const fore = foreTargets(u);
    for (const s of ["L", "R"]) {
      const sh = pickBone(boneMap, K(`F${s}1`, [`Shoulder_${s}`, `Foreleg_${s}`, `FrontLeg_${s}`, `Arm_${s}`]));
      const el = pickBone(boneMap, K(`F${s}2`, [`Elbow_${s}`, `ForeKnee_${s}`, `Forearm_${s}`]));
      const ft = pickBone(boneMap, K(`F${s}Foot`, [`ForeFoot_${s}`, `Wrist_${s}`]));
      setRotX(sh, "x", fore.shoulder * moving, armed);
      setRotX(el, "x", fore.elbow * moving, armed);
      setRotX(ft, "x", fore.elbow * 0.5 * moving, armed);
    }

    // 脊柱 S 形屈伸：相位滞后 0.15 周期，沿链交替符号
    const ph = (u - 0.15 + 1) % 1;
    const spine = [];
    for (const k of REAL_BONE_KEYS ? ["Pelvis", "Mid", "Chest"] : ["Spine1", "Spine2", "Spine3", "Spine4"]) {
      const b = pickBone(boneMap, [k]); if (b) spine.push(b);
    }
    if (!spine.length) {
      for (const k of ["Spine_1", "Spine_2", "Spine_3", "Spine"]) {
        const b = pickBone(boneMap, [k]); if (b) spine.push(b);
      }
    }
    spine.forEach((b, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      const amp = 0.11 * (1 - i * 0.2);   // 相位滞后 0.15（ph），幅度提至肉眼可见的 S 形屈伸
      setRotX(b, "x", Math.sin(ph * TAU + sign * 0.6) * amp * (0.35 + 0.65 * moving), armed);
    });

    // 耳（Ear_L/Ear_R）：alert 前竖、relax 后压贴背、侧听微转（骨名缺失则跳过，不抛错）
    // 基准只在未起跳帧锁定（armed），防首帧带姿态锁偏；未锁定则跳过本帧
    const twist = Math.sin(time * 0.9) * 0.18 * (1 - moving) * (1 - relax);
    for (const [s, sign] of [["L", -1], ["R", 1]]) {
      const ear = pickBone(boneMap, [`Ear_${s}`, `ear${s}`, `Ear${s}`]);
      if (!ear) continue;
      const bx = baseRot(ear, "x", armed);
      const by = baseRot(ear, "y", armed);
      if (bx === null || by === null) continue;
      ear.rotation.x = bx + alert * 0.55 - relax * 0.7;
      ear.rotation.y = by + twist * sign;
    }

    // 尾（Tail1/Tail3）：随落地做弹跳（幅度放大至肉眼可见，基准只在未起跳帧锁定）
    const land = smooth(0.81, 0.9, u) * (1 - smooth(0.9, 1.0, u));
    for (const k of ["Tail1", "Tail2", "Tail3"]) {
      const b = pickBone(boneMap, [k]);
      if (!b) continue;
      const bb = baseRot(b, "x", armed);
      if (bb === null) continue;
      b.rotation.x = bb + Math.sin(u * TAU) * 0.18 * moving + land * 0.28 * moving;
    }
  },
};
