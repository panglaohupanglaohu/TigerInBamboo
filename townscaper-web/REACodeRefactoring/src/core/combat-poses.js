/**
 * 第 58 批 nav 组 · combatfx 旧缺口「原作动作美术（版权资产）」的仓库内最佳近似：程序化动作姿态关键帧 + 刃迹拖尾。
 *
 * 1022573208590057472 "The look and feel of the basic meat and potato melee combat is one of the things I'm most proud of"；
 * 984813819280191488「a proper stun state for the little ones」；903647529203634176（矛 = 平移线段）。
 * 原作的挥砍 / 突刺 / 举盾 / 受击是手做的骨骼动画，拿不到；这里把每个动作写成少量命名关键帧（刚体通道：
 * 前倾 lean、侧滚 roll、下蹲 crouch、盾抬升 lift / 前推 fwd、刃仰角 raise），关键帧之间按 smoothstep 过渡。
 * 时序与判定共用一个时钟：
 *   · 挥砍：刃的偏航**就是** melee-sweep 的扫掠角（a0 + (a1−a0)·smoothstep(age/duration)，被墙卡住时停在 blockedAt），
 *     关键帧 windup / contact / follow 落在 k = 0 / .5 / 1，contact 那一刻刃正对出手方向（smoothstep(.5) = .5）；
 *     躯干扭转 = twistGain ×（刃角 − 出手方向），刃到哪身子跟到哪；
 *   · 突刺：伸出量 = thrust.age / thrust.duration（与 spear-thrust 的碰撞长度、battle 画的矛长同一比例），收矛按 spearRecovery；
 *   · 举盾：shieldBlock 写 shieldReadyAt 的那一帧起 .35 s；受击：hp 下降那一帧起 .3 s。
 * 刃迹：最近 trailSpan（归一化时长）里的刃角序列，同一个扫掠公式回算，不存历史。
 * 纯数据层（不引 three）：Battle 侧由 battle-g3.js 读 pose 改写身体 / 头 / 盾实例矩阵、画刃与拖尾。
 */
import { beginSweep } from './melee-sweep.js';

export const smooth = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const CHANNELS = ['lean', 'roll', 'crouch', 'lift', 'fwd', 'raise', 'topple'];

export const POSE_CLIPS = Object.freeze({
  slash: Object.freeze({ twistGain: .45, trailSpan: .35, keys: Object.freeze([
    { k: 0, name: 'windup', lean: -.06, crouch: .004, raise: .85 },
    { k: .5, name: 'contact', lean: .2, crouch: .012, raise: 0 },
    { k: 1, name: 'follow', lean: .08, crouch: .006, raise: -.3 }]) }),
  thrust: Object.freeze({ keys: Object.freeze([
    { k: 0, name: 'chamber', lean: -.05, crouch: 0 },
    { k: 1, name: 'extend', lean: .24, crouch: .012 }]) }),
  block: Object.freeze({ duration: .35, keys: Object.freeze([
    { k: 0, name: 'rest', lean: 0, lift: 0, fwd: 0 },
    { k: .25, name: 'raise', lean: -.12, lift: .05, fwd: .025 },
    { k: .7, name: 'hold', lean: -.1, lift: .05, fwd: .025 },
    { k: 1, name: 'lower', lean: 0, lift: 0, fwd: 0 }]) }),
  hit: Object.freeze({ duration: .3, keys: Object.freeze([
    { k: 0, name: 'impact', lean: 0, roll: 0, crouch: 0 },
    { k: .2, name: 'recoil', lean: -.38, roll: .18, crouch: .01 },
    { k: 1, name: 'recover', lean: 0, roll: 0, crouch: 0 }]) }),
  // 第 59 批：倒地（死亡那一帧起 .45 s）—— topple 0→1 的进度（battle-g3 用它在"站姿 → 尸体姿"两个四元数间 slerp，
  // 末端与 battle 的尸体矩阵同一朝向，交接无跳变）；impact 段略过冲再落回（一次回弹）
  death: Object.freeze({ duration: .45, keys: Object.freeze([
    { k: 0, name: 'buckle', topple: 0, crouch: 0 },
    { k: .3, name: 'buckle', topple: .12, crouch: .02 },
    { k: .78, name: 'impact', topple: 1.06, crouch: .01 },
    { k: 1, name: 'rest', topple: 1, crouch: 0 }]) }),
  // 第 59 批：僵直（stunRemaining > 0）—— 后仰 + 下沉 + 与旧渲染同频（28 rad/s）的左右晃；包络在最后 .15 s 收回
  stun: Object.freeze({ lean: -.14, crouch: .008, roll: .13, freq: 28, release: .15 }),
});

/** 关键帧采样：通道缺省 0；两键之间 smoothstep 过渡；key = 当前所在段起点的关键帧名。 */
export function sampleClip(clip, k) {
  if (!Number.isFinite(k)) throw new RangeError('Invalid clip time');
  const keys = clip.keys; k = clamp01(k);
  let i = 0; while (i + 2 < keys.length && keys[i + 1].k <= k) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], u = b.k > a.k ? smooth(clamp01((k - a.k) / (b.k - a.k))) : 0;
  const out = { k, key: u >= 1 ? b.name : a.name };
  for (const c of CHANNELS) out[c] = (a[c] ?? 0) + ((b[c] ?? 0) - (a[c] ?? 0)) * u;
  return out;
}

/** 扫掠在归一化时刻 k 的刃角（与 stepSweep 同式），被墙卡住时不越过 blockedAt。 */
export function sweepAngleAt(sweep, k) {
  let a = sweep.a0 + (sweep.a1 - sweep.a0) * smooth(clamp01(k));
  if (sweep.blockedAt != null) a = sweep.side * (a - sweep.blockedAt) > 0 ? sweep.blockedAt : a;
  return a;
}

/** 挥砍姿态：刃角取 sweep.angle 本身（判定用的那个角），躯干扭转跟刃走；trail 为最近 trailSpan 的刃尖角序列。 */
export function slashPose(sweep, { segments = 8 } = {}) {
  const clip = POSE_CLIPS.slash, k = clamp01(sweep.age / sweep.duration), dir = (sweep.a0 + sweep.a1) / 2;
  const ch = sampleClip(clip, k), bladeYaw = sweep.angle;
  const trail = [];
  for (let i = 0; i <= segments; i++) {
    const kk = Math.max(0, k - clip.trailSpan * (1 - i / segments));
    trail.push({ yaw: i === segments ? bladeYaw : sweepAngleAt(sweep, kk), raise: sampleClip(clip, kk).raise, fade: i / segments });
  }
  return { clip: 'slash', ...ch, twist: clip.twistGain * (bladeYaw - dir), dir, bladeYaw, reach: sweep.reach, trail };
}

/** 突刺 / 收矛：extend 与矛的碰撞长度同比例（thrust.length·age/duration）。 */
export function thrustPose(thrust, recovery) {
  const extend = thrust ? clamp01(thrust.age / thrust.duration) : recovery ? clamp01(recovery.remaining / recovery.duration) : 0;
  return { clip: thrust ? 'thrust' : 'recover', ...sampleClip(POSE_CLIPS.thrust, extend), twist: 0, extend };
}

/**
 * 每帧驱动：读 Battle 单位状态（u.sweep / u.thrust / u.spearRecovery / hp / shieldReadyAt）给出姿态。
 * 优先级：受击 > 举盾 > 挥砍 > 突刺。没有扫掠判定（meleeFx 关）时 noteMelee 补一条只画不判的扫掠：
 * 伤害已在出手那帧结算，所以从 instantAge 起播，contact 关键帧离伤害帧只差 (.5 − instantAge)·duration。
 */
export class CombatPoseDriver {
  constructor({ instantAge = .45 } = {}) {
    this.instantAge = instantAge; this.state = new Map();
    this.stats = { frames: 0, posed: 0, slash: 0, thrust: 0, block: 0, hit: 0, visualSlash: 0, trails: 0, death: 0, stun: 0 };
  }
  #st(u) { let s = this.state.get(u); if (!s) { s = { hp: u.hp, shield: u.shieldReadyAt, hit: null, block: null, visual: null, death: null, dead: !!u.dead, stunT: 0 }; this.state.set(u, s); } return s; }
  noteMelee(u, foe, { big = false } = {}) {
    if (u.sweep) return null;
    const sw = beginSweep(u, Math.atan2(foe.x - u.x, foe.z - u.z), { reach: big ? .42 : .3, arc: big ? Math.PI * 1.1 : Math.PI * .8, duration: big ? .34 : .24, side: (u.uid & 1) ? 1 : -1 });
    sw.age = sw.duration * this.instantAge; sw.angle = sweepAngleAt(sw, this.instantAge); sw.visual = true;
    this.#st(u).visual = sw; this.stats.visualSlash++; return sw;
  }
  reset() { this.state.clear(); }
  /** 推进 dt，返回 Map(unit → pose)。 */
  step(units, dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Invalid pose delta');
    const out = new Map(); this.stats.frames++;
    for (const u of units) {
      const s = this.#st(u);
      if (u.dead) {
        s.hit = s.block = s.visual = null; s.hp = u.hp;
        // 第 59 批：死亡那一帧起播倒地；船上 / 溺水 / 被打飞的尸体由 battle 自己的锚点 / 下沉 / 翻滚路径接管
        if (!s.dead) { s.dead = true; if (!u.onBoat && !u.drowned && !u.drown && !u.fall) { s.death = { t: 0 }; this.stats.death++; } }
        if (s.death) {
          const k = Math.min(1, s.death.t / POSE_CLIPS.death.duration), c = sampleClip(POSE_CLIPS.death, k);
          out.set(u, { clip: 'death', ...c, twist: 0 }); this.stats.posed++;
          if (k >= 1) s.death = null; else s.death.t += dt;   // 末帧必采在 k=1（topple=1 = 尸体姿），下一帧 battle 接管
        }
        continue;
      }
      s.dead = false;
      if (u.hp < s.hp) { s.hit = { t: 0 }; this.stats.hit++; }
      if (u.shieldReadyAt !== s.shield && u.shieldReadyAt != null) { s.block = { t: 0 }; this.stats.block++; }
      s.hp = u.hp; s.shield = u.shieldReadyAt;
      if (s.visual) { s.visual.age = Math.min(s.visual.duration, s.visual.age + dt); s.visual.angle = sweepAngleAt(s.visual, s.visual.age / s.visual.duration); }
      let pose = null;
      if (s.hit && s.hit.t <= POSE_CLIPS.hit.duration) pose = { clip: 'hit', ...sampleClip(POSE_CLIPS.hit, s.hit.t / POSE_CLIPS.hit.duration), twist: 0 };
      else if (s.block && s.block.t <= POSE_CLIPS.block.duration) pose = { clip: 'block', ...sampleClip(POSE_CLIPS.block, s.block.t / POSE_CLIPS.block.duration), twist: 0 };
      else if (u.sweep || s.visual) pose = slashPose(u.sweep ?? s.visual);
      else if (u.thrust || u.spearRecovery) pose = thrustPose(u.thrust, u.spearRecovery);
      else if (u.stunRemaining > 0) {
        const S = POSE_CLIPS.stun, env = smooth(clamp01(u.stunRemaining / S.release)); s.stunT += dt;
        pose = { clip: 'stun', key: 'stagger', k: env, lean: S.lean * env, roll: Math.sin(s.stunT * S.freq) * S.roll, crouch: S.crouch * env, lift: 0, fwd: 0, raise: 0, topple: 0, twist: 0 };
      }
      if (!(u.stunRemaining > 0)) s.stunT = 0;
      if (s.hit) { s.hit.t += dt; if (s.hit.t > POSE_CLIPS.hit.duration) s.hit = null; }
      if (s.block) { s.block.t += dt; if (s.block.t > POSE_CLIPS.block.duration) s.block = null; }
      if (s.visual && s.visual.age >= s.visual.duration) s.visual = null;
      if (!pose) continue;
      out.set(u, pose); this.stats.posed++;
      if (pose.clip === 'slash') { this.stats.slash++; this.stats.trails++; } else if (pose.clip === 'thrust') this.stats.thrust++; else if (pose.clip === 'stun') this.stats.stun++;
    }
    for (const u of this.state.keys()) if (!units.includes(u)) this.state.delete(u);
    return out;
  }
}
