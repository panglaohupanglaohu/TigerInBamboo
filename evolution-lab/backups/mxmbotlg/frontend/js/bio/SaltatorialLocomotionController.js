// SaltatorialLocomotionController — 兔科（SALTATORIAL）跳跃步态控制器（rabbit-3 实现）
// 后肢主导：髋-膝-踝 蓄(-0.5)-蹬(+0.9)-收(-0.3) 三段；前肢腾空前伸、落地支撑；
// 脊柱 S 形屈伸相位滞后 0.15 周期；耳（Ear_L/Ear_R，rabbitInk.js 实证存在）与尾（Tail1/Tail3）为表情骨。
// 骨名按候选键在 boneMap 解析实际骨骼，未命中即空值跳过该通道，绝不抛错。
// 回滚：BioEntityMesh.tick 的分派三元（SALTATORIAL_DISPATCH）——置 false 或删三元即回 Feline。

const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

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
function baseRot(bone, axis) {
  const key = "_saltBase" + axis;
  if (bone.userData[key] === undefined) bone.userData[key] = bone.rotation[axis];
  return bone.userData[key];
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

    // 后肢：髋-膝-踝 蓄-蹬-收（左右同相；骨骼缺失自动跳过）
    const hind = hindTargets(u);
    for (const s of ["L", "R"]) {
      const hip = pickBone(boneMap, [`Hip_${s}`, `HindLeg_${s}`, `Hind_${s}`, `Thigh_${s}`]);
      const knee = pickBone(boneMap, [`Knee_${s}`, `HindKnee_${s}`, `Shin_${s}`]);
      const ankle = pickBone(boneMap, [`Ankle_${s}`, `HindAnkle_${s}`, `Hock_${s}`, `Foot_${s}`]);
      if (hip) hip.rotation.x = baseRot(hip, "x") + hind.hip * moving;
      if (knee) knee.rotation.x = baseRot(knee, "x") + hind.knee * moving;
      if (ankle) ankle.rotation.x = baseRot(ankle, "x") + hind.ankle * moving;
    }

    // 前肢：腾空前伸 / 落地支撑
    const fore = foreTargets(u);
    for (const s of ["L", "R"]) {
      const sh = pickBone(boneMap, [`Shoulder_${s}`, `Foreleg_${s}`, `FrontLeg_${s}`, `Arm_${s}`]);
      const el = pickBone(boneMap, [`Elbow_${s}`, `ForeKnee_${s}`, `Forearm_${s}`]);
      if (sh) sh.rotation.x = baseRot(sh, "x") + fore.shoulder * moving;
      if (el) el.rotation.x = baseRot(el, "x") + fore.elbow * moving;
    }

    // 脊柱 S 形屈伸：相位滞后 0.15 周期，沿链交替符号
    const ph = (u - 0.15 + 1) % 1;
    const spine = [];
    for (const k of ["Spine1", "Spine2", "Spine3", "Spine4"]) {
      const b = pickBone(boneMap, [k]); if (b) spine.push(b);
    }
    if (!spine.length) {
      for (const k of ["Spine_1", "Spine_2", "Spine_3", "Spine"]) {
        const b = pickBone(boneMap, [k]); if (b) spine.push(b);
      }
    }
    spine.forEach((b, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      const amp = 0.12 * (1 - i * 0.18);
      b.rotation.x = baseRot(b, "x") + Math.sin(ph * TAU + sign * 0.6) * amp * (0.35 + 0.65 * moving);
    });

    // 耳（Ear_L/Ear_R）：alert 前竖、relax 后压贴背、侧听微转（骨名缺失则跳过，不抛错）
    const twist = Math.sin(time * 0.9) * 0.12 * (1 - moving) * (1 - relax);
    for (const [s, sign] of [["L", -1], ["R", 1]]) {
      const ear = pickBone(boneMap, [`Ear_${s}`, `ear${s}`, `Ear${s}`]);
      if (!ear) continue;
      ear.rotation.x = baseRot(ear, "x") + alert * 0.55 - relax * 0.7;
      ear.rotation.y = baseRot(ear, "y") + twist * sign;
    }

    // 尾（Tail1/Tail3）：随落地做弹跳
    const land = smooth(0.81, 0.9, u) * (1 - smooth(0.9, 1.0, u));
    for (const k of ["Tail1", "Tail2", "Tail3"]) {
      const b = pickBone(boneMap, [k]);
      if (!b) continue;
      b.rotation.x = baseRot(b, "x") + Math.sin(u * TAU) * 0.05 + land * 0.1 * moving;
    }
  },
};
