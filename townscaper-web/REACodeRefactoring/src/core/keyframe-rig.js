/**
 * 第 62 批 · combatfx 动作美术自创版：骨骼关键帧采样 + 零打滑步态 + 片段交叉淡入淡出 + 正向运动学（纯数据，不引 three）。
 *
 * 片段数据在 core/anim-clips.js（全部原创）。这里负责：
 *   · sampleAnim(name, k)：按键采样，键间按每键的 ease（smooth / linear / in / out / back）插值，缺省通道沿用前一键；
 *   · footCycle：走跑时脚在支撑段以 4A·dφ/dt 向后移动，相位按「沿朝向的实际位移 / 步长(4A)」推进 ⇒ 支撑脚对地速度为 0（不打滑）；
 *   · KeyframeRigDriver：读 CombatPoseDriver 的动作时钟（挥砍 = melee-sweep 扫掠进度，突刺 = 矛伸出量，举盾 / 受击 / 倒地 / 僵直）
 *     与单位状态（移动、被打飞、溺水、爬梯、弓手冷却 / 放箭），选片段、上下身分层、换片段时 crossfade；
 *   · rigMatrices：通道 → 躯干 / 头 / 双臂 / 双脚 / 手中武器 / 盾的局部 4×4（列主序，可直接 Matrix4.fromArray），
 *     盾挂在左臂上：静止姿态下与躯干矩阵完全一致（旧画面零变化），举盾时跟着手臂走。
 */
import { ANIM_CLIPS, CHANNELS, FULL_BODY, DEAD_POSE } from './anim-clips.js';

export { ANIM_CLIPS, CHANNELS, FULL_BODY, DEAD_POSE };
export const RIG = Object.freeze({
  pelvis: Object.freeze([0, .03, 0]), neck: Object.freeze([0, .12, 0]),
  shoulderL: Object.freeze([.043, .102, 0]), shoulderR: Object.freeze([-.043, .102, 0]),
  hipL: Object.freeze([.02, 0, 0]), hipR: Object.freeze([-.02, 0, 0]), footRestZ: .008,
  armLength: .056, restSwing: .05, restSpread: .1,
  gait: Object.freeze({ walkA: .045, runA: .06, walkLift: .018, runLift: .028, walkFrom: .04, walkSpan: .2, runFrom: .7, runSpan: .25, speedTau: .1 }),
  fade: Object.freeze({ action: .08, toLoco: .12, full: .1, death: .05 }),
});

const clamp01 = (k) => Math.max(0, Math.min(1, k));
export const smooth = (k) => k * k * (3 - 2 * k);
const EASE = {
  smooth, linear: (u) => u, in: (u) => u * u, out: (u) => 1 - (1 - u) * (1 - u),
  back: (u) => { const c = 1.4, v = u - 1; return 1 + (c + 1) * v * v * v + c * v * v; },
};

/** 预解析：每键补齐全部通道（缺省沿用前一键），校验 k 单调、ease 合法。 */
const RESOLVED = new Map();
function resolved(name) {
  let r = RESOLVED.get(name); if (r) return r;
  const clip = ANIM_CLIPS[name]; if (!clip) throw new RangeError('unknown clip ' + name);
  const cur = Object.fromEntries(CHANNELS.map((c) => [c, 0])); let lastK = -1;
  r = clip.keys.map((key) => {
    for (const c of Object.keys(key)) if (!['k', 'name', 'ease'].includes(c) && !CHANNELS.includes(c)) throw new RangeError(`clip ${name}: unknown channel ${c}`);
    if (!(key.k >= 0 && key.k <= 1) || key.k <= lastK) throw new RangeError(`clip ${name}: keys must be strictly increasing in [0,1]`);
    if (key.ease && !EASE[key.ease]) throw new RangeError(`clip ${name}: unknown ease ${key.ease}`);
    lastK = key.k; for (const c of CHANNELS) if (key[c] !== undefined) cur[c] = key[c];
    return { k: key.k, name: key.name ?? null, ease: EASE[key.ease ?? 'smooth'], v: { ...cur } };
  });
  RESOLVED.set(name, r); return r;
}

/** 采样片段 name 在归一化时刻 k（循环片段先取模）。返回 { key, k, ...通道 }。 */
export function sampleAnim(name, k) {
  if (!Number.isFinite(k)) throw new RangeError('Invalid clip time');
  const keys = resolved(name), clip = ANIM_CLIPS[name];
  k = clip.loop ? k - Math.floor(k) : clamp01(k);
  let i = 0; while (i + 2 < keys.length && keys[i + 1].k <= k) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const u = b.k > a.k ? clamp01((k - a.k) / (b.k - a.k)) : 0, w = b.ease(u);
  const out = { key: (u >= 1 ? b.name : a.name) ?? name, k };
  for (const c of CHANNELS) out[c] = a.v[c] + (b.v[c] - a.v[c]) * w;
  return out;
}

/** 单脚步态：φ∈[0,.5) 支撑（z 从 +A 匀速退到 −A，贴地），[.5,1) 摆动（抬起、smoothstep 前送）。 */
export function footCycle(phi, A, lift) {
  phi -= Math.floor(phi);
  if (phi < .5) return { z: A * (1 - 4 * phi), y: 0, stance: true };
  const u = (phi - .5) * 2;
  return { z: -A + 2 * A * smooth(u), y: lift * Math.sin(Math.PI * u), stance: false };
}

const lerpCh = (a, b, w, out = {}) => { for (const c of CHANNELS) out[c] = a[c] + (b[c] - a[c]) * w; return out; };
const pick = (s) => { const o = {}; for (const c of CHANNELS) o[c] = s[c]; return o; };
const LOWER = ['lFz', 'lFy', 'rFz', 'rFy'];

/** 武器：弓手 = 弓（左手），矛兵 = 无（矛由 battle 画），其余 = 剑 / 大个子 = 斧（右手）。 */
export function weaponOf(u) {
  if (u.squad?.archer || u.kind === 'archer') return 'bow';
  if (u.squad?.pike) return 'none';
  return u.kind === 'big' || u.bodyScale > 1.2 ? 'axe' : 'sword';
}

/**
 * 每帧驱动：step(units, dt, { poses, t }) → Map(unit → { clip, k, ch, weapon, gait, pose })。
 * poses = CombatPoseDriver.step 的结果（同一帧），t = 战斗时钟（弓手放箭事件 u.shotAt 用同一时钟）。
 */
export class KeyframeRigDriver {
  constructor({ aimWindow = .6, readyWindow = .22, recentMelee = 2.5, recentShot = 5 } = {}) {
    Object.assign(this, { aimWindow, readyWindow, recentMelee, recentShot });
    this.state = new Map();
    this.stats = { frames: 0, rigged: 0, clips: {}, fades: 0, maxSlip: 0, stanceFrames: 0 };
  }
  reset() { this.state.clear(); this.stats = { frames: 0, rigged: 0, clips: {}, fades: 0, maxSlip: 0, stanceFrames: 0 }; }
  #st(u, t) {
    let s = this.state.get(u);
    if (!s) { s = { x: u.x, z: u.z, v: 0, phase: (u.uid ?? 0) * .37 % 1, idle: (u.uid ?? 0) * .61 % 1, loopT: 0, clip: null, from: null, fadeT: 0, fadeDur: 0, last: null, meleeAt: -1e9, shotAt: null, shootT: null, lastShotT: -1e9, born: t }; this.state.set(u, s); }
    return s;
  }
  step(units, dt, { poses = new Map(), t = 0 } = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Invalid rig delta');
    const out = new Map(), G = RIG.gait; this.stats.frames++;
    for (const u of units) {
      const s = this.#st(u, t), P = poses.get(u) ?? null, wpn = weaponOf(u);
      // ---- 移动：沿朝向的位移 → 速度（指数平滑）→ 步态相位（零打滑：dφ = 位移 / 步长 4A）
      const face = u.face ?? 0, dx = u.x - s.x, dz = u.z - s.z; s.x = u.x; s.z = u.z;
      const grounded = !u.dead && !u.onBoat && !u.fall && !u.climb && !u.drown;
      const along = grounded && dt > 0 ? dx * Math.sin(face) + dz * Math.cos(face) : 0;
      const vf = dt > 0 ? along / dt : 0;
      s.v += (vf - s.v) * (dt > 0 ? 1 - Math.exp(-dt / G.speedTau) : 0);
      const sp = Math.abs(s.v), wWalk = smooth(clamp01((sp - G.walkFrom) / G.walkSpan)), wRun = smooth(clamp01((sp - G.runFrom) / G.runSpan));
      const A = G.walkA + (G.runA - G.walkA) * wRun, lift = G.walkLift + (G.runLift - G.walkLift) * wRun;
      const prevPhase = s.phase; s.phase += along / (4 * A); s.phase -= Math.floor(s.phase);
      s.idle = (s.idle + dt / ANIM_CLIPS.idle.period) % 1; s.loopT += dt;
      // 支撑脚打滑度量（右脚）：本地 z 的变化 + 身体沿朝向的位移 = 对地位移；wWalk = 1 的稳态才计
      if (wWalk >= 1 && footCycle(prevPhase, A, lift).stance && footCycle(s.phase, A, lift).stance && Math.abs(s.phase - prevPhase) < .25) {
        const slip = Math.abs(footCycle(s.phase, A, lift).z - footCycle(prevPhase, A, lift).z + along);
        this.stats.maxSlip = Math.max(this.stats.maxSlip, slip); this.stats.stanceFrames++;
      }
      // ---- 下身 + 基础上身：待机 ↔ 走 ↔ 跑
      const idle = sampleAnim('idle', s.idle), walk = sampleAnim('walk', s.phase), run = sampleAnim('run', s.phase);
      const loco = lerpCh(idle, lerpCh(walk, run, wRun), wWalk);
      const fR = footCycle(s.phase, A, lift), fL = footCycle(s.phase + .5, A, lift);
      loco.rFz = fR.z * wWalk; loco.rFy = fR.y * wWalk; loco.lFz = fL.z * wWalk; loco.lFy = fL.y * wWalk;
      // ---- 动作选择（优先级：死亡 > 溺水 / 被打飞 / 爬梯 > 受击 / 举盾 / 挥砍 / 突刺 / 僵直（CombatPoseDriver 已排好）> 弓 > 蓄势）
      let name = null, k = 0;
      if (u.shotAt != null && u.shotAt !== s.shotAt) { s.shootT = 0; s.lastShotT = t; }
      s.shotAt = u.shotAt ?? null;
      if (u.dead) { if (u.drown) { name = 'drown'; k = s.loopT / ANIM_CLIPS.drown.period; } else if (P?.clip === 'death') { name = 'death'; k = P.k; } else name = 'dead'; }
      else if (u.drown) { name = 'drown'; k = s.loopT / ANIM_CLIPS.drown.period; }
      else if (u.fall) { name = 'fall'; k = s.loopT / ANIM_CLIPS.fall.period; }
      else if (u.climb) { name = 'climb'; k = s.loopT / ANIM_CLIPS.climb.period; }
      else if (P && P.clip !== 'death') {
        if (P.clip === 'slash') { name = 'slash'; k = P.k; s.meleeAt = t; }
        else if (P.clip === 'thrust' || P.clip === 'recover') { name = 'thrust'; k = P.extend; s.meleeAt = t; }
        else if (P.clip === 'stun') { name = 'stun'; k = s.loopT / ANIM_CLIPS.stun.period; }
        else { name = P.clip; k = P.k; }
      }
      if (!name && wpn === 'bow') {
        if (s.shootT != null && s.shootT <= ANIM_CLIPS.shoot.duration) { name = 'shoot'; k = s.shootT / ANIM_CLIPS.shoot.duration; }
        else if (t - s.lastShotT < this.recentShot && u.cd > 0 && u.cd < this.aimWindow) { name = 'aim'; k = smooth(1 - u.cd / this.aimWindow); }
      }
      if (!name && wpn !== 'bow' && wpn !== 'none' && t - s.meleeAt < this.recentMelee && u.cd > 0 && u.cd < this.readyWindow) { name = 'ready'; k = .36 * smooth(1 - u.cd / this.readyWindow); }
      if (s.shootT != null) { s.shootT += dt; if (s.shootT > ANIM_CLIPS.shoot.duration) s.shootT = null; }
      // ---- 合成：全身片段不走步态；上身动作叠在步态下身上（脚 = 步态 + 片段弓步量，躯干起伏减半叠加）
      let target;
      if (name === 'dead') target = { ...DEAD_POSE };
      else if (name) {
        const a = sampleAnim(name === 'ready' ? 'slash' : name, k);
        if (FULL_BODY.has(name)) target = pick(a);
        else { target = pick(a); for (const c of LOWER) target[c] = loco[c] + a[c]; target.crouch = a.crouch + loco.crouch * .5; }
      } else target = loco;
      const clipName = name ?? (wWalk > 0 ? (wRun > .5 ? 'run' : 'walk') : 'idle'), group = name ?? 'loco';
      // ---- 换片段（含 进 / 出 动作）→ 从上一帧输出 crossfade；步态内部（idle/walk/run）本身连续，不触发
      if (s.clip !== group) {
        if (s.last) { s.from = { ...s.last }; s.fadeT = 0; s.fadeDur = group === 'death' ? RIG.fade.death : group === 'loco' ? RIG.fade.toLoco : FULL_BODY.has(group) ? RIG.fade.full : RIG.fade.action; this.stats.fades++; }
        s.clip = group;
      }
      let ch = target;
      if (s.from && s.fadeT < s.fadeDur && group !== 'dead') { ch = lerpCh(s.from, target, smooth(clamp01(s.fadeT / s.fadeDur))); s.fadeT += dt; }
      else s.from = null;
      s.last = ch;
      this.stats.rigged++; this.stats.clips[clipName] = (this.stats.clips[clipName] ?? 0) + 1;
      out.set(u, { clip: clipName, k, ch, weapon: wpn, gait: { v: s.v, phase: s.phase, A, wWalk, wRun }, pose: P });
    }
    for (const u of this.state.keys()) if (!units.includes(u)) this.state.delete(u);
    return out;
  }
}

/* ---------------------------------------------------------------- 4×4（列主序） */
export const mat = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  t: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  rx: (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  ry: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  rz: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  mul(...ms) {
    return ms.reduce((a, b) => {
      const o = new Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    });
  },
  /** 刚体逆（旋转转置 + 平移回代）。 */
  inv(m) {
    const o = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];
    for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]);
    return o;
  },
  apply: (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]],
};
/** three 的 Euler 'YXZ'：R = Ry · Rx · Rz。 */
const ryxz = (x, y, z) => mat.mul(mat.ry(y), mat.rx(x), mat.rz(z));
const about = (p, R) => mat.mul(mat.t(p[0], p[1], p[2]), R, mat.t(-p[0], -p[1], -p[2]));
const arm = (side, swing, spread) => { const S = side > 0 ? RIG.shoulderL : RIG.shoulderR; return mat.mul(mat.t(...S), mat.rx(-swing), mat.rz(side * spread)); };
const ARM_REST_INV_L = mat.inv(arm(1, RIG.restSwing, RIG.restSpread));

/**
 * 通道 → 局部矩阵（相对单位基座：脚底原点、朝 +z、未缩放）。extraTwist：挥砍时出手方向与朝向的差 + 扫掠扭转。
 * headYaw / headRoll：battle 的外部头部通道（u.headYaw/u.headRoll、headLag 晃动），在颈枢轴处叠加到片段的 turn / tilt 上。
 * 返回 { torso, head, armL, armR, footL, footR, hand, shield }；hand = 武器挂点（剑 / 斧在右手，弓在左手）。
 */
export function rigMatrices(ch, { extraTwist = 0, weapon = 'sword', headYaw = 0, headRoll = 0 } = {}) {
  const torso = mat.mul(mat.t(0, -ch.crouch, 0), about(RIG.pelvis, ryxz(ch.lean, ch.twist + extraTwist, ch.roll)));
  const head = mat.mul(torso, about(RIG.neck, ryxz(ch.nod, ch.turn + headYaw, ch.tilt + headRoll)));
  const aL = arm(1, ch.lSwing, ch.lSpread), aR = arm(-1, ch.rSwing, ch.rSpread);
  const armL = mat.mul(torso, aL), armR = mat.mul(torso, aR);
  const shield = mat.mul(armL, ARM_REST_INV_L);
  const footL = mat.t(RIG.hipL[0], ch.lFy, RIG.footRestZ + ch.lFz), footR = mat.t(RIG.hipR[0], ch.rFy, RIG.footRestZ + ch.rFz);
  const hand = weapon === 'bow' ? mat.mul(armL, mat.t(0, -RIG.armLength, 0))
    : weapon === 'none' ? null : mat.mul(armR, mat.t(0, -RIG.armLength, 0), mat.rx(-ch.wPitch));
  return { torso, head, armL, armR, footL, footR, hand, shield };
}
