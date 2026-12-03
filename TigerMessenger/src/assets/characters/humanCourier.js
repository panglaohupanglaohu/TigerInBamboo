import * as THREE from 'three';
import { COURIER_SCALE } from '../../core/characterScale.js';
import { COURIER_HEIGHT } from '../../core/characterScale.js';
import { buildExpeditionCourier } from './courierExpedition.js';
import { buildMoebiusCourier } from './courierMoebius.js';

// Preserve the caller's scale contract while fitting the revised silhouette.
// The original builder remains in courierCodrops.js for reference/recovery.
export function buildHumanCourier({ scale = COURIER_SCALE, style = 'moebius' } = {}) {
  const root = style === 'expedition' ? buildExpeditionCourier() : buildMoebiusCourier();
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root, true);
  const fittedScale = COURIER_HEIGHT / (bounds.max.y - bounds.min.y) * (scale / COURIER_SCALE);
  root.scale.setScalar(fittedScale);
  root.position.y = -bounds.min.y * fittedScale;
  return root;
}

/**
 * Codrops 教程交互：光标 / 目标视线驱动头部与上半身程序化转向 (moveJoint)
 * @param {Object} player 玩家状态（包含 lookTarget: { x, y }）
 * @param {THREE.Group} root 信使根节点
 * @param {number} dt 时间增量
 */
export function updateCourierLookAt(player, root, dt) {
  const u = root.userData;
  if (!u || !u.head || !u.body) return;

  const blend = 1 - Math.exp(-8 * Math.min(dt, 0.1));
  const speed = player.velocity ? player.velocity.length() : 0;
  const sprinting = speed > 8;

  // 疾跑冲刺时视线收敛朝前，其余状态跟随光标注视
  const rawTarget = (!sprinting && player.lookTarget) ? player.lookTarget : { x: 0, y: 0 };
  const tx = THREE.MathUtils.clamp(rawTarget.x || 0, -1, 1);
  const ty = THREE.MathUtils.clamp(rawTarget.y || 0, -1, 1);

  // Codrops 角度约束：颈部最大左右 45°、上下 25°；腰部最大左右 20°、上下 10°
  const headTargetY = -tx * THREE.MathUtils.degToRad(45); // 左右偏转 yaw
  const headTargetX = -ty * THREE.MathUtils.degToRad(25) - (u.gaitHeadComp || 0); // 上下俯仰 pitch（减去步态前倾，头部稳像）

  const bodyTargetY = -tx * THREE.MathUtils.degToRad(20);
  // 跑动时躯干微前倾（疾跑更明显），注视俯仰叠加其上
  const bodyTargetX = -ty * THREE.MathUtils.degToRad(10) + (sprinting ? 0.10 : speed > 0.5 ? 0.03 : 0);

  u.head.rotation.y = THREE.MathUtils.lerp(u.head.rotation.y, headTargetY, blend);
  u.head.rotation.x = THREE.MathUtils.lerp(u.head.rotation.x, headTargetX, blend);

  u.body.rotation.y = THREE.MathUtils.lerp(u.body.rotation.y, bodyTargetY, blend);
  u.body.rotation.x = THREE.MathUtils.lerp(u.body.rotation.x, bodyTargetX, blend);
}

// ---------------------------------------------------------------------------
// 步态系统 v2（主人：「让信使奔跑起来，参考业界做法」；W/S/A/D = 慢跑，按住左Shift = 全力奔跑）
//  · 支撑脚锁定 + 两骨 IK（UE Foot Locking / Leg IK、Overgrowth 程序动画）：支撑期脚钉在地面，
//    大腿 / 膝角由解析 IK 求出，从根本上消除滑步；
//  · 距离匹配 + 步幅调整（UE Distance Matching / Stride Warping）：步频 = 速度 × 支撑占比 / 支撑步幅，
//    速度越快步子越大、步频越高，而不是固定节拍；
//  · 速度混合（Blend Space）：走 → 慢跑 → 冲刺按速度与 Shift 意图连续混合；
//  · 摆动期按跑步关键姿势（Richard Williams）：蹬离 → 踢臀折叠 → 高抬膝 → 回扒落地；
//  · 骨盆两次/周期起伏（跑：支撑中段最低、腾空最高；走：倒摆，支撑中段最高）；
//  · 手臂与对侧腿反相摆、屈肘约 90°；起跑前倾、急停后仰、转弯向内压弯，头部稳像。
// ---------------------------------------------------------------------------
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const _up = new THREE.Vector3(), _f = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3();
const _L = { a: 0, kn: 0 }, _R = { a: 0, kn: 0 };

function gaitState(root) {
  const u = root.userData;
  if (u.gait) return u.gait;
  const Lt = Math.abs(u.kneeL?.position.y || 0.47);
  const hip0 = u.legL?.position.y || 0.99;
  return (u.gait = {
    Lt, Ls: Math.max(0.3, hip0 - Lt), H0: hip0, toe: 0.15,
    legBaseY: [u.legL?.position.y ?? hip0, u.legR?.position.y ?? hip0],
    cycle: 0, speed: 0, run: 0, sprint: 0, accel: 0, lastSpeed: 0, hip: hip0, lean: 0, bank: 0, yawRate: 0,
    prevFacing: null, D: 0.6, delta: 0.5,
  });
}

/** 两骨 IK（矢状面）：髋在原点，目标 (z 向前, y 向上)；返回 a = 大腿离竖直向前的角度，kn = 膝后屈角 */
function legIK(g, z, y, out) {
  const { Lt, Ls } = g;
  // 脚在身后时允许踮脚（脚跟抬起），等效腿长加长
  const reach = (Lt + Ls) * 0.999 + g.toe * smooth(-z, 0.05, 0.35);
  let d = Math.hypot(z, y);
  if (d > reach) { z *= reach / d; y *= reach / d; d = reach; }
  const Lsx = Ls + (d > Lt + Ls ? d - Lt - Ls : 0);
  const cosK = THREE.MathUtils.clamp((Lt * Lt + Lsx * Lsx - d * d) / (2 * Lt * Lsx), -1, 1);
  const cosA = THREE.MathUtils.clamp((Lt * Lt + d * d - Lsx * Lsx) / (2 * Lt * Math.max(d, 1e-4)), -1, 1);
  out.a = Math.atan2(z, -y) + Math.acos(cosA);
  out.kn = Math.PI - Math.acos(cosK);
  return out;
}

/** 腿在步态循环 u 上的姿态；hipY 为髋离地高度（rig 单位），一周期分支撑 [0,D) 与摆动 [D,1) */
function legPose(g, u, hipY, run, sprint, out) {
  // 整身前倾绕根节点旋转：在根坐标系里，地面线变成 y = z·tan(lean)，IK 目标贴着它走
  const tl = Math.tan(g.lean);
  u = ((u % 1) + 1) % 1;
  const { D, delta } = g;
  const zTD = delta * mix(0.45, 0.32, run), zLO = zTD - delta; // 落脚在身体下方略靠前，避免伸直腿大跨步
  if (u < D) {
    // 支撑：脚相对髋匀速后移（= 地面速度），IK 求解
    const z = mix(zTD, zLO, u / D);
    legIK(g, z, z * tl - hipY, out);
    return out;
  }
  // 摆动（关键姿势）：蹬离后大腿立即前摆、小腿折叠踢臀（s≈0.38 最紧）→ 高抬膝（s≈0.7）→ 回扒伸膝落地
  const s = (u - D) / (1 - D);
  legIK(g, zLO, zLO * tl - hipY, out); const aLO = out.a, kLO = out.kn;
  legIK(g, zTD, zTD * tl - hipY, out); const aTD = out.a, kTD = out.kn;
  const aPeak = aTD + mix(0.2, 0.48, run) + 0.28 * sprint;
  const kPeak = mix(1.0, 1.75, run) + 0.4 * sprint;
  out.a = s < 0.7 ? mix(aLO, aPeak, smooth(s, 0, 0.7)) : mix(aPeak, aTD, smooth(s, 0.7, 1));
  out.kn = s < 0.38 ? mix(kLO, kPeak, smooth(s, 0, 0.38)) : mix(kPeak, kTD, smooth(s, 0.38, 0.96));
  return out;
}

export function animateHumanCourier(player, root, dt, moving) {
  const u = root.userData;
  if (!u) return;
  const g = gaitState(root);
  dt = Math.min(dt, 0.1);

  const blend = 1 - Math.exp(-12 * dt);
  const v = player.velocity;
  // 只算贴地切向速度：跳跃 / 下落的径向分量不能让腿乱蹬
  let speed = v ? v.length() : 0;
  if (v && player.position && player.position.lengthSq() > 1) {
    _up.copy(player.position).normalize();
    speed = Math.sqrt(Math.max(0, v.lengthSq() - v.dot(_up) ** 2));
  } else _up.set(0, 1, 0);
  const seated = player.riding && !player.boardingOnFoot;
  const walk = !!((moving || (player.boardingOnFoot && speed > 0.01)) && player.onGround && !seated);

  // 速度混合：慢跑由速度决定，冲刺由 Shift 意图 + 速度共同决定（涉水减速时按 Shift 仍是奔跑姿态）
  const k6 = 1 - Math.exp(-6 * dt);
  g.speed += ((walk ? speed : 0) - g.speed) * (1 - Math.exp(-10 * dt));
  const sprintIntent = walk && (player.sprinting ? smooth(g.speed, 3, 6) : smooth(g.speed, 8.4, 10.2));
  g.run += (smooth(g.speed, 2.2, 4.4) - g.run) * k6;
  g.sprint += (sprintIntent - g.sprint) * k6;
  const run = g.run, sprint = g.sprint;
  const rawAccel = (g.speed - g.lastSpeed) / Math.max(dt, 1e-4);
  g.lastSpeed = g.speed;
  g.accel += (rawAccel - g.accel) * (1 - Math.exp(-5 * dt));

  // 世界速度换算到 rig 单位（root 被拟合缩放到 COURIER_HEIGHT）
  root.getWorldScale(_c);
  const ws = Math.max(1e-3, Math.abs(_c.y) || 1);
  const spLocal = g.speed / ws;
  const Lmax = g.Lt + g.Ls;
  // 支撑占比：走 0.6 → 跑 0.24 → 冲刺 0.2（腾空更长）；支撑步幅随速度放大，低速时步子变小
  g.D = mix(mix(0.6, 0.24, run), 0.2, sprint);
  const deltaMax = Lmax * (mix(0.72, 1.0, run) + 0.08 * sprint);
  const fMin = mix(0.85, 1.5, run);               // 最低步态频率（周期 / 秒）
  g.delta = Math.min(deltaMax, spLocal * g.D / fMin);
  const freq = g.delta > 1e-4 ? spLocal * g.D / g.delta : fMin;
  if (walk) g.cycle += dt * freq;
  player.animPhase = (player.animPhase || 0) + dt * (walk ? 0 : 2.2);
  player.gaitCycle = g.cycle;
  const phase = player.animPhase;
  const cu = g.cycle;

  const pose = (o, x, y, z, b = blend) => {
    if (!o) return;
    if (x !== undefined) o.rotation.x = THREE.MathUtils.lerp(o.rotation.x, x, b);
    if (y !== undefined) o.rotation.y = THREE.MathUtils.lerp(o.rotation.y, y, b);
    if (z !== undefined) o.rotation.z = THREE.MathUtils.lerp(o.rotation.z, z, b);
  };
  // 步态逐帧解算，混合只用于进出状态（行进中几乎直接贴合解算结果，避免把蹬地抹平）
  g.engage = (g.engage || 0) + ((walk ? 1 : 0) - (g.engage || 0)) * (1 - Math.exp(-10 * dt));
  const gaitBlend = mix(1 - Math.exp(-30 * dt), 1, g.engage * g.engage);

  // 骨盆高度：跑步每只脚支撑中段压到最低、腾空最高；走路相反（倒立摆）
  const hipBase = Lmax * (mix(0.985, 0.94, run) - 0.015 * sprint);
  const hipAmp = Lmax * (mix(-0.012, 0.028, run) + 0.01 * sprint);
  const hipTarget = walk ? hipBase - hipAmp * Math.cos(4 * Math.PI * (cu - g.D / 2)) : g.H0;
  g.hip += (hipTarget - g.hip) * (walk ? gaitBlend : blend);
  const hipDrop = g.hip - g.H0;

  let aL = 0, aR = 0;
  if (seated) {
    pose(u.legL, -1.15, 0, 0); pose(u.legR, -1.15, 0, 0);
    pose(u.kneeL, 1.3, 0, 0); pose(u.kneeR, 1.3, 0, 0);
  } else if (!player.onGround) {
    // 腾空/跳跃：前腿收、后腿伸
    pose(u.legL, -0.28, 0, 0); pose(u.legR, 0.22, 0, 0);
    pose(u.kneeL, 0.45, 0, 0); pose(u.kneeR, 0.65, 0, 0);
  } else if (walk) {
    legPose(g, cu, g.hip, run, sprint, _L); legPose(g, cu + 0.5, g.hip, run, sprint, _R);
    aL = _L.a; aR = _R.a;
    pose(u.legL, -_L.a, 0, 0, gaitBlend); pose(u.legR, -_R.a, 0, 0, gaitBlend);
    pose(u.kneeL, _L.kn, 0, 0, gaitBlend); pose(u.kneeR, _R.kn, 0, 0, gaitBlend);
  } else {
    pose(u.legL, 0, 0, 0); pose(u.legR, 0, 0, 0);
    pose(u.kneeL, 0.02, 0, 0); pose(u.kneeR, 0.02, 0, 0);
  }
  // 腿挂在根节点上：骨盆升降时两腿和躯干一起动，支撑脚才真的「踩」在地上
  if (u.legL) u.legL.position.y = g.legBaseY[0] + hipDrop;
  if (u.legR) u.legR.position.y = g.legBaseY[1] + hipDrop;

  // 手臂：与对侧腿反相摆（左臂跟右腿），慢跑屈肘 ~75°、冲刺 ~95°；前摆时手收到下巴高度，后摆时肘略打开
  if (seated) {
    pose(u.armL, -0.48, 0, 0.05);
    pose(u.armR, player.holdingLetter ? -0.58 : -0.48, 0, -0.05);
    pose(u.elbowL, -0.68, 0, 0);
    pose(u.elbowR, player.holdingLetter ? -0.78 : -0.68, 0, 0);
  } else if (walk) {
    // 以两腿前后差驱动，左右对称、以身体为中心摆（左臂跟右腿同向）
    const kA = mix(0.6, 0.85, run) + 0.2 * sprint;
    const swingL = THREE.MathUtils.clamp(-(aR - aL) * 0.5 * kA - 0.06 * run, -1.1, 0.8);
    const elbow = (x) => -Math.min(2.0, mix(0.25, 1.3, run) + 0.2 * sprint + Math.max(0, -x) * 0.35 - Math.max(0, x) * 0.35 * run);
    const xL = swingL, xR = -swingL - 0.12 * run;
    pose(u.armL, xL, 0, 0.05 - 0.06 * run, gaitBlend);
    pose(u.elbowL, elbow(xL), 0, 0, gaitBlend);
    if (u.handL) pose(u.handL, -0.12 * run, 0, 0, gaitBlend);
    if (player.holdingLetter) {
      pose(u.armR, -0.62, -0.15, -0.22); pose(u.elbowR, -0.72, 0.12, 0); pose(u.handR, 0.22, 0, 0);
    } else {
      pose(u.armR, xR, 0, -0.05 + 0.06 * run, gaitBlend);
      pose(u.elbowR, elbow(xR), 0, 0, gaitBlend);
      if (u.handR) pose(u.handR, -0.12 * run, 0, 0, gaitBlend);
    }
  } else if (player.holdingLetter) {
    pose(u.armL, 0, 0, 0.05); pose(u.elbowL, -0.12, 0, 0);
    pose(u.armR, -0.62, -0.15, -0.22); pose(u.elbowR, -0.72, 0.12, 0); pose(u.handR, 0.22, 0, 0);
  } else {
    const breath = Math.sin(phase * 1.5);
    pose(u.armL, breath * 0.018, 0, 0.04 + breath * 0.010);
    pose(u.armR, breath * 0.018, 0, -0.04 - breath * 0.010);
    pose(u.elbowL, -0.10, 0, 0); pose(u.elbowR, -0.10, 0, 0);
    if (u.handL) pose(u.handL, 0, 0, 0);
    if (u.handR) pose(u.handR, 0, 0, 0);
  }

  // 躯干：随骨盆升降；重心左右摆向支撑脚；胸腔与骨盆反向扭转（左腿在前 → 右肩在前）
  const tw = 2 * Math.PI * cu;
  const idleBob = walk ? 0 : Math.sin(phase * 1.5) * 0.004;
  u.body.position.y = (u.bodyBaseY || 0.94) + hipDrop + idleBob;
  u.body.position.x = (u.bodyBaseX || 0) + (walk ? Math.cos(tw - Math.PI * g.D) * mix(0.014, 0.006, run) : Math.sin(phase * 0.75) * 0.003);
  const pelvicTiltZ = walk ? Math.cos(tw - Math.PI * g.D) * mix(0.03, 0.02, run) : 0;
  const torsoCounterY = walk ? (aL - aR) * mix(0.07, 0.11, run) : 0;
  if (!player.lookTarget || Math.abs(player.lookTarget.x || 0) < 0.15) {
    u.body.rotation.y = THREE.MathUtils.lerp(u.body.rotation.y, torsoCounterY, gaitBlend);
  }
  u.body.rotation.z = THREE.MathUtils.lerp(u.body.rotation.z, pelvicTiltZ, gaitBlend);

  // 整身前倾（从脚踝倾）：慢跑 ~6°，冲刺 ~11°；起跑加速再压低，急停时后仰制动
  const grounded = player.onGround && !seated;
  const leanTarget = grounded ? 0.1 * run + 0.1 * sprint + THREE.MathUtils.clamp(g.accel * 0.012, -0.14, 0.16) : 0;
  g.lean += (leanTarget - g.lean) * (1 - Math.exp(-8 * dt));
  // 转弯压弯：倾角 ≈ atan(v·ω / g)，按卡通比例取 0.35
  const facing = player.facing || player.forward;
  if (facing && facing.lengthSq() > 1e-6) {
    _f.copy(facing).addScaledVector(_up, -facing.dot(_up));
    if (_f.lengthSq() > 1e-8) {
      _f.normalize();
      if (g.prevFacing) {
        const ang = Math.atan2(_c.crossVectors(g.prevFacing, _f).dot(_up), THREE.MathUtils.clamp(g.prevFacing.dot(_f), -1, 1));
        g.yawRate += (ang / Math.max(dt, 1e-4) - g.yawRate) * (1 - Math.exp(-10 * dt));
      } else g.prevFacing = new THREE.Vector3();
      g.prevFacing.copy(_f);
    }
  }
  const bankTarget = grounded && walk ? -THREE.MathUtils.clamp(Math.atan(g.speed * g.yawRate / 9.8) * 0.35, -0.28, 0.28) : 0;
  g.bank += (bankTarget - g.bank) * (1 - Math.exp(-8 * dt));
  root.rotation.x = g.lean;
  root.rotation.z = g.bank;
  // 头部稳像：身体前倾时头往回收一部分，视线保持水平
  u.gaitHeadComp = g.lean * 0.7;

  const capeTilt = walk
    ? 0.12 + 0.3 * run + 0.12 * sprint + Math.sin(tw * 2) * (0.03 + 0.05 * run)
    : 0.02 + Math.sin(phase * 1.2) * 0.015;
  pose(u.cape, capeTilt, 0, Math.cos(tw) * 0.015);

  for (const [i, tail] of (u.headbandTails || []).entries()) {
    const fp = walk ? tw * 2 : phase * 0.8;
    tail.rotation.x = Math.sin(fp + i) * (0.13 + 0.12 * run);
    tail.rotation.y = Math.sin(fp * 0.7 + i) * .10;
  }

  if (u.letter) u.letter.visible = !!player.holdingLetter;
  u.updatePostalPod?.(player, dt);
  updateCourierLookAt(player, root, dt);
  if (player.holdingLetter && player.inspectLetter && u.head) {
    u.head.rotation.x += 0.16;
    u.head.rotation.y -= 0.12;
  }
}
