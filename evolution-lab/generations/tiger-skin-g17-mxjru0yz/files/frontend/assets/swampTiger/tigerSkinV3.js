    shell.matrix.identity();
    shell.matrixWorldNeedsUpdate = true;
    shell.userData.follow = o;
  }
  tiger.add(root);

  // ---- old rig handles ----
  const nodes = new Map(); tiger.traverse(n => { if (n.userData.blenderSourceNode) nodes.set(n.userData.blenderSourceNode, n); });
  const oldBody = nodes.get('n1'), oldHead = nodes.get('n8');
  const oldLegs = LEG_IDS.map(id => nodes.get(id)), oldPaws = PAW_IDS.map(id => nodes.get(id));
  const oldRest = OLD.legs.map(p => new THREE.Vector3(...p).add(OLD.sole));
  const hidden = [];
  tiger.traverse(o => { if ((o.isMesh || o.isLine || o.isPoints) && !isUnder(o, root)) hidden.push(o); });
  const hideOld = on => { for (const o of hidden) o.visible = !on; };
  hideOld(true);

  // ---- new rig ----
  const B = n => bone(root, n);
  const names = ['root', 'pelvis', 'spine', 'chest', 'neck0', 'neck1', 'head', 'jaw', 'ear.L', 'ear.R',
    ...['L', 'R'].flatMap(s => ['scap', 'hum', 'rad', 'mc', 'fpaw', 'hip', 'fem', 'tib', 'mt', 'hpaw'].map(b => `${b}.${s}`)),
    ...Array.from({ length: 8 }, (_, i) => `tail${i}`)];
  const bones = {}; for (const n of names) bones[n] = B(n);
  root.updateMatrixWorld(true); tiger.updateWorldMatrix(true, false);
  const tigerInv0 = tiger.matrixWorld.clone().invert();
  const rest = {}; for (const n of names) rest[n] = tigerLocal(bones[n], tigerInv0);
  const restLocal = {}; for (const n of names) restLocal[n] = bones[n].quaternion.clone();
  const P = m => new THREE.Vector3().setFromMatrixPosition(m);
  const legs = ['L', 'R'].flatMap(s => [
    { s, fore: true, g: `scap.${s}`, a: `hum.${s}`, b: `rad.${s}`, c: `mc.${s}`, paw: `fpaw.${s}` },
    { s, fore: false, g: `hip.${s}`, a: `fem.${s}`, b: `tib.${s}`, c: `mt.${s}`, paw: `hpaw.${s}` },
  ]);
  for (const L of legs) {
    L.L1 = P(rest[L.a]).distanceTo(P(rest[L.b])); L.L2 = P(rest[L.b]).distanceTo(P(rest[L.c]));
    // 腰带骨（肩胛/髋）到第一关节的长度：腰带偏移按它归一，转角才不会失控
    L.L0 = Math.max(0.12, P(rest[L.g]).distanceTo(P(rest[L.a])));
    L.pawRest = P(rest[L.paw]); L.cRest = P(rest[L.c]);
    // 脚掌骨的 rest 缩放：驱动时必须原样保留，否则脚掌蒙皮被缩成一点 → 四肢不可见/腿成短截
    L.pawS = new THREE.Vector3(); rest[L.paw].decompose(new THREE.Vector3(), new THREE.Quaternion(), L.pawS);
    if (!(L.pawS.x > 1e-4 && L.pawS.y > 1e-4 && L.pawS.z > 1e-4)) L.pawS.set(1, 1, 1);
    L.old = LEG_SIDE.findIndex((s, i) => s === L.s && (i < 2) === L.fore);
  }
  // body geometry for terrain pitch / roll: paw spans and the pivot between shoulders and hips
  const gait = (() => {
    const fz = legs.filter(L => L.fore).map(L => L.pawRest.z), hz = legs.filter(L => !L.fore).map(L => L.pawRest.z), xs = legs.map(L => L.pawRest.x);
    const sh = legs.map(L => P(rest[L.a])), pivot = sh.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / sh.length);
    return { foreZ: fz.reduce((a, v) => a + v, 0) / fz.length, hindZ: hz.reduce((a, v) => a + v, 0) / hz.length, width: Math.max(...xs) - Math.min(...xs), pivot };
  })();

  let skinMesh = null; root.traverse(o => { if (o.isSkinnedMesh && o.material === coat) skinMesh = o; });
  const whiskers = skinMesh ? buildWhiskers(skinMesh.geometry, bones.head, rest.head) : null;
  const eyes = skinMesh ? buildEyes(skinMesh.geometry, bones.head, rest.head) : null;
  const tailRestQ = Array.from({ length: 8 }, (_, i) => restLocal[`tail${i}`]);
  const oldTailRoot = tiger.userData.tailRoot, oldTail = tiger.userData.tailSegs || [];
  // Hanging tail: bends per bone about the local X axis (sagittal plane).
  const TAIL_HANG = [-0.28, -0.22, -0.14, -0.06, 0.04, 0.12, 0.2, 0.24];

  const state = { mood: 'relaxed', moodT: 0, look: 0, lookTarget: 0, lookT: 0, earT: [0, 0], earFlick: [0, 0], still: 0 };
  const api = { root, whiskers, bones, rest, state, hideOld, sideMap, faceMap, setMood: m => { state.mood = m; state.moodT = 0; } };
  tiger.userData.tigerV3 = api;

  // ---- 形状硬门（坐标计算层，可回滚）----
  // SHAPE_GUARD_ON = false 即完全恢复 g16 行为（三处守卫全部短路，其余逻辑零改动）。
  const SHAPE_GUARD_ON = true;
  const AXIS_MAX_TILT = 0.62;    // 体轴（头→尾）与水平面最大夹角：杜绝 walk-top / pounce-top 的竖直细长黑柱
  const ROOT_SCALE_TOL = 1.06;   // root 骨骼缩放相对 rest 的各向同性容差：抹平压扁贴地 / 单向拉长
  const GIRDLE_MAX = 0.55;       // 肩胛/髋骨尖相对骨根的位移上限（×L0）：肩背不再被拉成黑条（t16u）
  // 守卫1/2 的实现内联在 drive 内（体轴回正、root 缩放各向同性化），此处只留阈值常量。

  const drive = (dt, t) => {
    tiger.updateWorldMatrix(true, false);
    const inv = tiger.matrixWorld.clone().invert();
    // ---- tiger 节点自身的非均匀缩放：蒙皮根骨骼上精确抵消 ----
    // 幼虎"压扁贴地横向拉长"、母虎"腾跃拉长/俯视成细长黑柱"都来自这一层：
    // 它在骨骼链之外，root 骨骼以下的任何钳制都无效。这里只抵消缩放分量，
    // 平移与旋转原样保留，步态、地面求解、行为驱动全不受影响。
    let unscale = null;
    if (UNSCALE_ON) {
      tiger.matrixWorld.decompose(_up, _uq, _us);
      const mx = Math.max(_us.x, _us.y, _us.z), mn = Math.min(_us.x, _us.y, _us.z);
      if (mx > 1e-4 && mn > 1e-4 && mx / mn > 1.02) unscale = new THREE.Matrix4().makeScale(1 / _us.x, 1 / _us.y, 1 / _us.z);
    }
    // body: rigid delta of the old body group
    const body = tigerLocal(oldBody, inv), bodyD = body.clone().multiply(OLD.body.clone().invert());
    // 外壳是蒙皮网格的子节点且本地矩阵恒等 → 世界矩阵自动同帧一致，只需强制刷新子树
    if (SHELL_ON) for (const [o] of outlines) o.updateMatrixWorld(true);
    // 保形：去掉旧关节增量里的剪切与非均匀缩放，幼虎不再被压扁贴地或单向拉长
    if (SHAPE_ON) orthoDelta(bodyD, INTEG ? BODY_LIM : SHAPE_LIM);
    // 姿态硬钳：旧 body 节点的大俯仰/横滚不再整只竖成细长黑柱（pounce-top / t15u）
    if (POSE_ON) clampBodyPose(bodyD);
    // ---- moods (from behaviour state) ----
    const ud = tiger.userData, walking = !!ud._walking && !ud._drinking;
    state.still = walking ? 0 : state.still + dt;
    const mood = ud._greeting ? 'ready' : ud._companion ? 'relaxed' : (ud._mode === 'drink' || ud._drinking) ? 'calm' : walking ? 'relaxed' : (state.still > 6 ? 'irritated' : 'relaxed');
    if (mood !== state.mood) { state.mood = mood; state.moodT = 0; }
    state.moodT += dt;
    // spine: small breathing / lateral flex with stride
    // ---- leg targets first. On uneven ground (stairs, a step edge) the body follows the paws like a real cat:
    //      pitch (front lower going down a stair), roll (toward the lower side), then lower the body for what is left.
    //      Legs are then clamped to their real length, so one side can never stretch. ----
    const swing = ud.targetGait?.swing || [0, 0, 0, 0];
    const yawQ = new THREE.Quaternion().setFromRotationMatrix(bodyD);
    const plans = legs.map(L => {
      const i = L.old, oldPaw = oldLegs[i].localToWorld(_v2.copy(OLD.sole)).applyMatrix4(inv);
      const target = L.pawRest.clone().add(oldPaw.sub(oldRest[i]));
      // 完整性：落点相对静止位的偏移钳在真实腿长内，四肢不会被拖成短截或细断
      if (INTEG) {
        // 落点钳制放宽到 1.15×腿长：旧关节的瞬时大位移不再把四肢拖成短截/细断
        const maxOff = 1.15 * (L.L1 + L.L2);
        _v.copy(target).sub(L.pawRest);
        const dl = _v.length();
        if (dl > maxOff && dl > 1e-6) target.copy(L.pawRest).addScaledVector(_v.multiplyScalar(1 / dl), maxOff);
      }
      const sw = THREE.MathUtils.clamp(swing[i] || 0, 0, 1);
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (L.fore ? 1.0 : 0.55) * sw);
      const cOff = L.cRest.clone().sub(L.pawRest).applyQuaternion(tilt).applyQuaternion(yawQ);
      return { L, target, sw, cOff, dy: target.y - L.pawRest.y };
    });
    // stance paws carry the ground height; a swinging paw is lifted on purpose and should not tilt the body
    const groundY = (f) => { let s = 0, w = 0; for (const p of plans) if (f(p.L)) { const k = 1 - 0.85 * p.sw; s += p.dy * k; w += k; } return w ? s / w : 0; };
    const foreY = groundY(L => L.fore), hindY = groundY(L => !L.fore), posY = groundY(L => L.pawRest.x > 0), negY = groundY(L => L.pawRest.x < 0);
    const bodyLen = Math.max(0.5, gait.foreZ - gait.hindZ), bodyWid = Math.max(0.3, gait.width);
    const pitchWant = THREE.MathUtils.clamp(Math.atan2(hindY - foreY, bodyLen), -0.42, 0.42);
    const rollWant = THREE.MathUtils.clamp(Math.atan2(posY - negY, bodyWid) * 0.6, -0.22, 0.22);
    const ease = Math.min(1, (dt || 1) * 8);
    state.pitch = (state.pitch ?? 0) + (pitchWant - (state.pitch ?? 0)) * ease;
    state.roll = (state.roll ?? 0) + (rollWant - (state.roll ?? 0)) * ease;
    const pivot = gait.pivot.clone().applyMatrix4(bodyD);
    const tiltM = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(state.pitch, 0, state.roll, 'XZY')))
      .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    // also sink the whole body by the average ground drop under it (both sides of a step), before checking reach
    const avgDrop = Math.max(0, -Math.min(0, (foreY + hindY) / 2)) * 0.5;
    const over = Math.max(0, ...plans.map(p => {
      const S0 = P(rest[p.L.a]).applyMatrix4(bodyD).applyMatrix4(tiltM); S0.y -= avgDrop;
      return S0.distanceTo(p.target.clone().add(p.cOff)) - 0.94 * (p.L.L1 + p.L.L2);
    }));
    // 下沉上限收紧：旧上限 0.6K 足以让幼虎整只贴地被"压扁"
    const want = THREE.MathUtils.clamp(avgDrop + over * 0.8, 0, (POSE_ON ? 0.3 : 0.6) * TIGER_V3_K);
    state.drop = (state.drop ?? 0) + (want - (state.drop ?? 0)) * Math.min(1, (dt || 1) * 10);
    const adj = new THREE.Matrix4().makeTranslation(0, -state.drop, 0).multiply(tiltM);
    const bodyA = adj.clone().multiply(bodyD);
    // 最终姿态二次钳：bodyD 的钳制 + 地面贴合 tilt 叠加后仍可能接近直立（pounce-top 竖直细柱）
    if (POSE2_ON) clampBodyPose(bodyA, POSE_TOTAL, POSE_TOTAL * 0.7);
    // 形状硬门1：体轴回正 —— 头尾轴一旦接近竖直，整只虎就在俯视里成"细长黑柱"（t15u / walk-top / pounce-top）
    if (SHAPE_GUARD_ON) {
      const gAx = new THREE.Vector3(0, 0, 1).transformDirection(bodyA);
      if (gAx.lengthSq() > 1e-8) {
        gAx.normalize();
        const gHl = Math.hypot(gAx.x, gAx.z);
        const gMaxUp = AXIS_MAX_TILT * gHl;
        if (gHl > 1e-4 && Math.abs(gAx.y) > gMaxUp) {
          const gWant = new THREE.Vector3(gAx.x, Math.sign(gAx.y) * gMaxUp, gAx.z).normalize();
          const gPv = gait.pivot.clone().applyMatrix4(bodyA);
          const gRot = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(gAx, gWant));
          const gT1 = new THREE.Matrix4().makeTranslation(gPv.x, gPv.y, gPv.z);
          const gT2 = new THREE.Matrix4().makeTranslation(-gPv.x, -gPv.y, -gPv.z);
          bodyA.premultiply(gT1.multiply(gRot).multiply(gT2));
        }
      }
    }
    const rootM = bodyA.clone().multiply(rest.root);
    if (unscale) rootM.premultiply(unscale);
    // 形状硬门2：root 骨骼缩放各向同性化 —— 幼虎"压扁贴地横向拉长"的最后一层残留在此抹平
    if (SHAPE_GUARD_ON && rest.root) {
      const gRs = new THREE.Vector3();
      rest.root.decompose(new THREE.Vector3(), new THREE.Quaternion(), gRs);
      if (gRs.x > 1e-5 && gRs.y > 1e-5 && gRs.z > 1e-5) {
        const gP = new THREE.Vector3();
        const gQ = new THREE.Quaternion();
        const gS = new THREE.Vector3();
        rootM.decompose(gP, gQ, gS);
        const rx = gS.x / gRs.x;
        const ry = gS.y / gRs.y;
        const rz = gS.z / gRs.z;
        const gMx = Math.max(rx, ry, rz);
        const gMn = Math.min(rx, ry, rz);
        if (gMx > 1e-5 && gMn > 1e-5 && gMx / gMn > ROOT_SCALE_TOL) {
          const gAvg = (rx + ry + rz) / 3;
          rootM.compose(gP, gQ, new THREE.Vector3(gRs.x * gAvg, gRs.y * gAvg, gRs.z * gAvg));
        }
      }
    }
    setBoneTigerLocal(bones.root, inv, rootM);
    const phase = ud.targetGait?.phase ?? 0;
    const flex = walking ? 0.05 * Math.sin(phase * Math.PI * 2) : 0;
    bones.spine.quaternion.copy(restLocal.spine).multiply(_q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), flex));
    bones.chest.quaternion.copy(restLocal.chest).multiply(_q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -flex * 0.6));
    // 骨盆摆胯：猫科行走时后躯随对侧后肢左右拧转，胯部皮肤因此跟着走
    if (SCAP_ON && bones.pelvis) {
      const hipSway = walking ? GIRDLE.pelvis * Math.sin(phase * Math.PI * 2) : 0;
      bones.pelvis.quaternion.copy(restLocal.pelvis).multiply(_q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hipSway));
      bones.pelvis.updateMatrixWorld(true);
    }
    bones.root.updateMatrixWorld(true);
    // ---- head & neck follow old head (+ idle look-around) ----
    const headNow = tigerLocal(oldHead, inv), headD = headNow.clone().multiply(OLD.head.clone().invert());
    // strip the old head's scale out of the delta
    if (SHAPE_ON) orthoDelta(headD, INTEG ? BODY_LIM : SHAPE_LIM);   // 头骨增量同样保形：扑跃/落地时头不再被拉长或压扁
    const hp = new THREE.Vector3(), hq = new THREE.Quaternion(), hs = new THREE.Vector3(); headD.decompose(hp, hq, hs);
    // 头增量只去剪切（orthoDelta 已做），不再各向同性化：头面比例保持可读，不与身体糊成一团
    if (!walking && state.still > 1.5 && !ud._drinking) {
      state.lookT -= dt; if (state.lookT <= 0) { state.lookTarget = (Math.random() * 2 - 1) * 0.55; state.lookT = 2 + Math.random() * 3; }
    } else state.lookTarget = 0;
    state.look += (state.lookTarget - state.look) * Math.min(1, dt * 2.2);
    const look = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), state.look);
    const headRestPos = P(rest.head);
    const headRestS = new THREE.Vector3(); rest.head.decompose(_v2, _q, headRestS);
    const headM = adj.clone().multiply(new THREE.Matrix4().compose(headRestPos.clone().applyQuaternion(hq).add(hp), hq.clone().multiply(look).multiply(new THREE.Quaternion().setFromRotationMatrix(rest.head)), headRestS));
    let headPos = P(headM);
    // 完整性：头颈链长度钳制——头既不会被旧关节拖离肩背（脱节），也不会顶进身体（糊成一团）
    if (INTEG) {
      const n1 = P(tigerLocal(bones.neck1, inv));
      const maxNeck = 1.25 * Math.max(0.2, P(rest.neck1).distanceTo(headRestPos));
      _v.copy(headPos).sub(n1);
      const dl = _v.length();
      if (dl > maxNeck && dl > 1e-6) {
        _v.multiplyScalar(maxNeck / dl);
        headM.setPosition(n1.x + _v.x, n1.y + _v.y, n1.z + _v.z);
        headPos = P(headM);
      }
      // 最小距离钳：头既不被拖离肩背（脱节），也不塌进颈根（头面糊成一团）
      const minNeck = 0.45 * Math.max(0.2, P(rest.neck1).distanceTo(headRestPos));
      _v.copy(headPos).sub(n1);
      const dl2 = _v.length();
      if (dl2 < minNeck) {
        if (dl2 > 1e-6) _v.multiplyScalar(minNeck / dl2); else _v.set(0, 0, minNeck);
        headM.setPosition(n1.x + _v.x, n1.y + _v.y, n1.z + _v.z);
        headPos = P(headM);
      }
    }
    const n0 = P(tigerLocal(bones.neck0, inv));
    const mid = n0.clone().lerp(headPos, 0.5); mid.y += 0.06 * TIGER_V3_K;
    setBoneTigerLocal(bones.neck0, inv, aimMatrix(bodyA.clone().multiply(rest.neck0), n0, mid));
    setBoneTigerLocal(bones.neck1, inv, aimMatrix(bodyA.clone().multiply(rest.neck1), P(tigerLocal(bones.neck1, inv)), headPos));
    setBoneTigerLocal(bones.head, inv, headM);
    // jaw: drinking laps
    const jawA = ud.drinkDetail?.active ? Math.max(0, ud.drinkDetail.jawAngle || 0) * 1.4 : 0;
    bones.jaw.quaternion.copy(restLocal.jaw).multiply(_q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), jawA)); bones.jaw.updateMatrixWorld(true);
    // ears: occasional flicks, flattened back a little when irritated
    for (const [i, s] of [[0, 'L'], [1, 'R']]) {
      state.earT[i] -= dt; if (state.earT[i] <= 0) { state.earFlick[i] = 1; state.earT[i] = 2.5 + Math.random() * 5; }
      state.earFlick[i] = Math.max(0, state.earFlick[i] - dt * 5);
      const back = state.mood === 'irritated' ? 0.35 : state.mood === 'ready' ? -0.15 : 0;
      const e = bones[`ear.${s}`]; e.quaternion.copy(restLocal[`ear.${s}`]).multiply(_q.setFromEuler(new THREE.Euler(back + 0.5 * Math.sin(state.earFlick[i] * Math.PI * 3) * state.earFlick[i], 0, 0)));
      e.updateMatrixWorld(true);
    }
    // ---- girdles: 肩胛/髋才是四肢的"第一关节"。落点相对静止位的前后量 pz 驱动它们，
    //      肩背与胯下的蒙皮随之滑移，不再被上臂/大腿硬拉出糖果纸褶皱。----
    const fwdAxis = new THREE.Vector3(0, 0, 1).transformDirection(bodyA);
    const girdleLen = Math.max(.4, gait.foreZ - gait.hindZ);
    for (const { L, target } of plans) {
      const pz = THREE.MathUtils.clamp((target.z - L.pawRest.z) / girdleLen, -1, 1);
      L.pz = pz;
      L.gShift = (L.fore ? GIRDLE.shoulder : -GIRDLE.shoulder) * pz;
      if (!SCAP_ON) continue;
      const g = bones[L.g]; if (!g) continue;
      const restM = bodyA.clone().multiply(rest[L.g]);
      const dir0 = new THREE.Vector3(0, 1, 0).transformDirection(restM);   // 骨骼轴向自适应，不猜轴
      const sc = P(rest[L.g]).applyMatrix4(bodyA);
      const amp = (L.fore ? GIRDLE.fore : GIRDLE.hind) * pz;               // 前肢同向、后肢反向
      const tip = sc.clone()
        .addScaledVector(dir0, L.L0)
        .addScaledVector(fwdAxis, L.L0 * amp)
        .addScaledVector(_v2.set(0, -1, 0), L.L0 * GIRDLE.sink * Math.abs(pz));
      // 形状硬门3：骨尖位移钳制 —— 肩胛/髋被甩得过远会把肩背蒙皮拉成"脊到肩的黑长条"（t16u）
      if (SHAPE_GUARD_ON) {
        _gAx.copy(tip).sub(sc);
        const gl = _gAx.length(), gmax = L.L0 * (1 + GIRDLE_MAX);
        if (gl > gmax && gl > 1e-6) tip.copy(sc).addScaledVector(_gAx.multiplyScalar(1 / gl), gmax);
      }
      setBoneTigerLocal(g, inv, aimMatrix(restM, sc, tip));
    }
    // ---- legs: IK onto the old paws' motion, never longer than the real leg ----
    for (const { L, target, sw, cOff } of plans) {
      const S = P(tigerLocal(bones[L.a], inv));
      // 肩点随肩胛/髋的滑动同步沿体轴进退，上臂/大腿根部不脱开
      if (SCAP_ON) S.addScaledVector(fwdAxis, L.gShift || 0);
      let cPos = target.clone().add(cOff);
      const reach = 0.96 * (L.L1 + L.L2), dist = cPos.distanceTo(S);
      if (dist > reach) { const pull = cPos.clone().sub(S).multiplyScalar(reach / dist).add(S).sub(cPos); cPos.add(pull); target.add(pull); }
      const pole = new THREE.Vector3(0, 0, L.fore ? -1 : 1).applyQuaternion(yawQ);
      const E = solveTwoBone(S, cPos, L.L1, L.L2, pole, new THREE.Vector3());
      setBoneTigerLocal(bones[L.a], inv, aimMatrix(bodyA.clone().multiply(rest[L.a]), S, E));
      setBoneTigerLocal(bones[L.b], inv, aimMatrix(bodyA.clone().multiply(rest[L.b]), E, cPos));
      setBoneTigerLocal(bones[L.c], inv, aimMatrix(bodyA.clone().multiply(rest[L.c]), cPos, target));
      const curl = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (L.fore ? 0.9 : 0.6) * sw);
      // 脚掌骨必须沿用 rest 缩放 L.pawS：写成 (1,1,1) 会把脚掌蒙皮缩成一点 → 四肢不可见/腿成短截
      setBoneTigerLocal(bones[L.paw], inv, new THREE.Matrix4().compose(target, yawQ.clone().multiply(curl).multiply(new THREE.Quaternion().setFromRotationMatrix(rest[L.paw])), L.pawS));
    }
    // ---- tail: hang + old tail motion + mood ----
    const m = state.mood, mt = state.moodT;
    for (let i = 0; i < 8; i++) {
      const u = i / 7, b = bones[`tail${i}`];
      let bend = TAIL_HANG[i], sway = 0, lift = 0;
      const old = oldTail[i];
      if (old) { sway += (old.rotation.z - (old.userData.baseRot?.z || 0)) + (old.rotation.y - (old.userData.baseRot?.y || 0)); }
      if (i === 0 && oldTailRoot) sway += oldTailRoot.rotation.z * 0.5;
      if (m === 'relaxed') sway += 0.10 * Math.sin(t * 1.6 - u * 2.2) * (0.3 + u);
      else if (m === 'calm') sway += 0.05 * Math.sin(t * 1.1 - u * 2) * u;
      else if (m === 'irritated') { // horizontal whip left-right
        lift = i < 4 ? 0.22 : 0; sway += 0.32 * Math.sin(t * 6.5 - u * 3.2) * (0.25 + u);
      } else if (m === 'ready') { // horizontal, only the end twitching
        lift = i < 4 ? 0.24 : 0.05; sway += (u > 0.7 ? 0.25 * Math.sin(t * 18) * (u - 0.7) / 0.3 : 0);
      }
      b.quaternion.copy(tailRestQ[i]).multiply(_q.setFromEuler(new THREE.Euler(bend + lift, 0, sway)));
    }
    bones.tail0.updateMatrixWorld(true);
    // ---- 逐骨安全网：任何一骨的最终缩放越界/NaN 都钳回 rest 比例，杜绝塌缩与单向拉长 ----
    if (POSE_ON) {
      // root 骨骼带着 tiger 缩放的抵消量，豁免安全网，否则抵消会被钳回、压扁照旧
      for (const n of names) { if (n === 'root' && unscale) continue; guardBoneScale(bones[n], rest[n], inv, BONE_LIM); }
      bones.root.updateMatrixWorld(true);
    }
  };
  const prev = tiger.userData.update;
  tiger.userData.update = function (dt, t, runtime) {
    prev?.call(this, dt, t, runtime);
    hideOld(true);
    drive(dt || 0, t || 0);
  };
  api.drive = drive;
  api.detach = () => { tiger.userData.update = prev; };
  drive(0, 0);
  return api;
}
function isUnder(o, root) { for (let p = o; p; p = p.parent) if (p === root) return true; return false; }
export function revertTigerV3(tiger) {
  const api = tiger.userData.tigerV3; if (!api) return;
  api.root.removeFromParent(); api.hideOld(false); api.detach(); delete tiger.userData.tigerV3; delete tiger.userData.tigerV3Pending;
}
