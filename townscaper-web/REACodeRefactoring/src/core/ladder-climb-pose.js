/**
 * ladder-climb-pose.js — r57 · REACode src/terraceladder.js 缺口「攀爬动作」收口。
 *
 * 781957658597269506（109 帧木梯，仅画面）：梯脚踩下层台面、梯顶搭上层台沿；R 已有梯长 / 端点体积接触 /
 * 薄悬平台（core/ladder-profile.js ladderContact、world/climb-route.js、battle-navigation avoidThinLadders），
 * battle-g3 #climbPose 只把整个身体按进度左右摆。缺的是**肢体级**的攀爬动作：手抓横档、脚踩横档、
 * 一次只挪一只（三点接触），挪的那只离开梯面画个小弧再落到上面第 N 根横档。这里给纯函数版本：
 *
 *   四拍步态  右手 → 左脚 → 左手 → 右脚，每肢每周期上移 cycle = 4·stride·spacing，相位错开 cycle/4，
 *             每肢只在自己周期的最后 1/4 移动 → 任一时刻至多一肢在动，其余三肢都抓/踩在实处。
 *   落点      每肢落点 = 相位 + k·cycle，都是 spacing 的整数倍 → 正好是 ladderProfile 的某根横档；
 *             脚低于第一根横档 = 踩下层台面（ground），高过梯长 = 踩上层台沿（lip）；手最高抓最上一根横档。
 *   身体      骨盆在中轴 d + hip 处、往离墙方向退 back；肩在骨盆上 torso；肢长 legLen / armLen 由步幅推出，
 *             测试逐帧核对「髋→脚 ≤ 腿长」「肩→手 ≤ 臂长」。
 * 纯函数，不 import three；profile = ladderProfile(...) 的返回值。
 */

export const CLIMB_CFG = { stride: 1, hip: 0.2, torso: 0.2, reach: 0.42, back: 0.09, lift: 0.06, gripSpread: 0.36, footSpread: 0.22 };
export const LIMBS = ['rightHand', 'leftFoot', 'leftHand', 'rightFoot'];
const SIDE = { rightHand: 1, leftFoot: -1, leftHand: -1, rightFoot: 1 };
const smooth = (x) => x * x * (3 - 2 * x);
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** 梯子局部坐标系：axis 沿梯，side 沿横档（rails[0]→rails[1]），away = 离墙（攀爬者所在一侧）。 */
export function ladderFrame(profile) {
  const ax = profile.axis, r0 = profile.rails[0].a, r1 = profile.rails[1].a;
  const sl = Math.hypot(r1.x - r0.x, r1.y - r0.y, r1.z - r0.z), side = { x: (r1.x - r0.x) / sl, y: (r1.y - r0.y) / sl, z: (r1.z - r0.z) / sl };
  // 梯面法线 = side × axis，取水平分量指向梯脚一侧（墙在 lip 那边）
  let n = { x: side.y * ax.z - side.z * ax.y, y: side.z * ax.x - side.x * ax.z, z: side.x * ax.y - side.y * ax.x };
  if (n.x * ax.x + n.z * ax.z > 0) n = { x: -n.x, y: -n.y, z: -n.z };
  const nl = Math.hypot(n.x, n.y, n.z);
  return { axis: ax, side, away: { x: n.x / nl, y: n.y / nl, z: n.z / nl } };
}

/** 中轴上距梯脚 d、横向偏 lat、离梯面 off 的点。 */
const onLadder = (profile, F, d, lat = 0, off = 0) => add(add(add(profile.foot, F.axis, d), F.side, lat), F.away, off);

/**
 * t∈[0,1] 的全身姿态。返回
 *   { t, d, pelvis, shoulder, head, limbs:{rightHand,…:{pos, grip:'rung'|'ground'|'lip'|null, rung, moving, along}},
 *     moving:[name], planted, legLen, armLen, cycle, onTop }
 *   grip=null 只出现在正在挪动的那一肢；rung = profile.rungs 的下标（ground / lip 为 -1）。
 */
export function climbPose(profile, t, opts = {}) {
  if (!Number.isFinite(t) || t < 0 || t > 1) throw new RangeError('climb t');
  const C = { ...CLIMB_CFG, ...opts }, sp = profile.spacing, D = profile.length;
  if (!Number.isInteger(C.stride) || C.stride < 1) throw new RangeError('stride');
  // 身体进度多走一个周期：到 t=1 时两脚都已踩上台沿（lip），双手停在最上一根横档
  const cycle = 4 * C.stride * sp, F = ladderFrame(profile), d = (D + cycle) * t;
  const topRung = profile.rungs.length - 1, topRungD = profile.rungs[topRung]?.distance ?? D;
  // 肢长上界：落点最多落后目标 0.75 周期，smoothstep 起步慢再多落后 ≈0.0054 周期 → 取 0.76
  const reachD = Math.round(C.reach / sp) * sp;
  const legLen = Math.hypot(C.hip + cycle * 0.76, C.back, profile.width * C.footSpread) + 1e-9;
  const armLen = Math.hypot(Math.max(C.hip + C.torso - reachD + cycle * 0.76, reachD - C.hip - C.torso + cycle * 0.25), C.back + C.lift, profile.width * C.gripSpread) + 1e-9;
  const limbs = {}, moving = [];
  LIMBS.forEach((name, i) => {
    // 计时都在身体进度 d 上算（四肢相位严格错开 1/4 周期）；手的落点整体上移 reach（取整到横档间距）
    const hand = name.endsWith('Hand'), phase = (i * cycle) / 4, off = hand ? Math.round(C.reach / sp) * sp : 0;
    const u = (d - phase) / cycle, k = Math.floor(u), fr = u - k;
    const from = off + phase + k * cycle, to = from + cycle;
    const lo = hand ? sp : 0, hi = hand ? topRungD : D, clamp = (v) => Math.max(lo, Math.min(hi, v));
    const a = clamp(from), b = clamp(to);
    const isMoving = fr > 0.75 && b - a > 1e-9;
    const s = isMoving ? smooth((fr - 0.75) / 0.25) : 0, along = isMoving ? a + (b - a) * s : a;
    const lat = SIDE[name] * profile.width * (hand ? C.gripSpread : C.footSpread);
    const pos = onLadder(profile, F, along, lat, isMoving ? C.lift * Math.sin(Math.PI * s) : 0);
    let grip = null, rung = -1;
    if (!isMoving) {
      if (!hand && along <= 1e-9) grip = 'ground';
      else if (!hand && along >= D - 1e-9) grip = 'lip';
      else { rung = Math.round(along / sp) - 1; grip = 'rung'; }
    }
    if (isMoving) moving.push(name);
    limbs[name] = { pos, grip, rung, moving: isMoving, along };
  });
  // 到顶：手已抓住最上一根横档不再上移，骨盆也随之停住（肩不越过手的够得着范围）
  const pelvis = onLadder(profile, F, Math.min(d + C.hip, topRungD - reachD + C.hip + cycle * 0.25), 0, C.back);
  const shoulder = add(pelvis, F.axis, C.torso), head = add(shoulder, F.axis, C.torso * 0.45);
  return { t, d, pelvis, shoulder, head, limbs, moving, planted: 4 - moving.length, legLen, armLen, cycle, onTop: t === 1, frame: F };
}

/** 落点核对：抓/踩着的肢体到所在横档线段（或梯脚 / 台沿横线）的距离。 */
export function gripError(profile, pose) {
  let worst = 0;
  const F = pose.frame ?? ladderFrame(profile);
  for (const L of Object.values(pose.limbs)) {
    if (!L.grip) continue;
    let a, b;
    if (L.grip === 'rung') ({ a, b } = profile.rungs[L.rung]);
    else { const dd = L.grip === 'ground' ? 0 : profile.length; a = onLadder(profile, F, dd, -profile.width); b = onLadder(profile, F, dd, profile.width); }
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l2 = ab.x ** 2 + ab.y ** 2 + ab.z ** 2;
    const s = Math.max(0, Math.min(1, ((L.pos.x - a.x) * ab.x + (L.pos.y - a.y) * ab.y + (L.pos.z - a.z) * ab.z) / l2));
    worst = Math.max(worst, dist(L.pos, add(a, ab, s)));
  }
  return worst;
}

/** 肢长核对：髋→脚、肩→手的最大比值（≤ 1 即够得着）。 */
export function reachRatio(pose) {
  let r = 0;
  for (const [name, L] of Object.entries(pose.limbs)) r = Math.max(r, dist(name.endsWith('Hand') ? pose.shoulder : pose.pelvis, L.pos) / (name.endsWith('Hand') ? pose.armLen : pose.legLen));
  return r;
}

/** 火柴人线段（显示层直接用）：躯干、头、四肢各一段 [x0,y0,z0,x1,y1,z1]。 */
export function poseSegments(pose) {
  const P = (p) => [p.x, p.y, p.z], out = [[...P(pose.pelvis), ...P(pose.shoulder)], [...P(pose.shoulder), ...P(pose.head)]];
  for (const [name, L] of Object.entries(pose.limbs)) out.push([...P(name.endsWith('Hand') ? pose.shoulder : pose.pelvis), ...P(L.pos)]);
  return out;
}
