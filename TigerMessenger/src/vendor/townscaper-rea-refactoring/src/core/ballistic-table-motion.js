/* ballistic-table-motion.js —— 弹道的动层（先静后动）：箭离手后按飞行时间沿弧取点。
 * 只读静层 ballistic-table-still.js 的冻结弧与出射计划：
 *   attachFlight(plan, arc)  给出射计划挂上 sample(t)（按时间在烘好的折线上插值），即原来表里返回的 shot；
 *   sampleBakedArc / projectileState  飞行中第 T 秒的位置与朝向（解析 shot 与烘表 shot 通用）；
 *   createShotContract  射前沿飞行时间采样整条弧做遮挡 / 射程 / 落点判定。
 */
import { PROJECTILE_GRAVITY } from './ballistic-table-still.js';

/** 出射计划 → 可飞的 shot：键序与拆分前相同（th…arcId, sample），整体冻结。 */
export function attachFlight(plan, arc) {
  const T = plan.time;
  return Object.freeze({ ...plan, sample(tt) { return sampleBakedArc(arc, Math.max(0, Math.min(T, tt))); } });
}

export function sampleBakedArc(arc, t) {
  const P = arc.pts;
  let lo = 0, hi = P.length - 1;
  if (t <= 0) return { h: 0, y: 0, vh: P[0].vh, vy: P[0].vy };
  while (lo < hi - 1) { const m = (lo + hi) >> 1; if (P[m].t <= t) lo = m; else hi = m; }
  const a = P[lo], b = P[hi], u = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
  return { h: a.h + (b.h - a.h) * u, y: a.y + (b.y - a.y) * u, vh: a.vh + (b.vh - a.vh) * u, vy: a.vy + (b.vy - a.vy) * u };
}

/** 箭在飞行时间 T 的世界位置 + 朝向参考点。无阻力解析 shot 与烘表 shot（带 sample）通用。 */
export function projectileState(from, to, shot, T, gravity = PROJECTILE_GRAVITY) {
  const dirx = to[0] - from[0], dirz = to[2] - from[2], dl = Math.hypot(dirx, dirz) || 1, ux = dirx / dl, uz = dirz / dl;
  if (typeof shot.sample === 'function') {
    const s = shot.sample(T);
    const x = from[0] + ux * s.h, y = from[1] + s.y, z = from[2] + uz * s.h;
    return { x, y, z, look: [x + ux * s.vh, y + s.vy, z + uz * s.vh] };
  }
  const t = shot.time > 0 ? T / shot.time : 1;
  const x = from[0] + dirx * t, z = from[2] + dirz * t;
  const vx0 = shot.v * Math.cos(shot.th), vy0 = shot.v * Math.sin(shot.th);
  const y = from[1] + vy0 * T - .5 * gravity * T * T;
  return { x, y, z, look: [x + ux * vx0, y + (vy0 - gravity * T), z + uz * vx0] };
}

/* ------------------------------------------------------------------------------------------------
 * 987267068495003648 补学（TigerMessenger 补学队列）：Validity 契约 —— 「什么算一条合法弹道」。
 * 原 Inspector 的 Valid 表达式只管「弧线离目标够不够近」，不管世界语义；这里补三件原作里就有的判据：
 *   ① 射程环：水平距离必须落在 [minRange, maxRange]（Bad North 弓手内外圈，太近不射、超程不射）；
 *   ② 遮挡：沿弧线按 projectileState 采样，任一点落进 blockedAt 就判 occluded
 *      （高抛弧可以越过矮墙，所以契约是「逐条弧判」，不是「一条视线判」——配合表达式表的 accept 换弧）；
 *   ③ 落点有效：groundAt 给出目标处地表高度，与瞄准点差超过 landingTolerance（或根本没有地表）即拒。
 * 契约与真实目标/碰撞校验是两层：它只在「射前」拦，不替换飞行中的 clearSegment 与落点命中判定。
 * ---------------------------------------------------------------------------------------------- */
export function createShotContract({ minRange = 0, maxRange = Infinity, blockedAt = null, groundAt = null, landingTolerance = .3, samples = 32 } = {}) {
  if (!Number.isFinite(minRange) || minRange < 0 || !(maxRange > minRange)) throw new RangeError('invalid range ring');
  if (!(landingTolerance >= 0) || !Number.isFinite(landingTolerance)) throw new RangeError('landingTolerance must be >= 0');
  if (!Number.isInteger(samples) || samples < 4 || samples > 512) throw new RangeError('samples must be an integer 4..512');
  if (blockedAt != null && typeof blockedAt !== 'function') throw new TypeError('blockedAt must be a function');
  if (groundAt != null && typeof groundAt !== 'function') throw new TypeError('groundAt must be a function');
  const validate = (from, to, shot, gravity = PROJECTILE_GRAVITY) => {
    if (!from || !to || ![from[0], from[1], from[2], to[0], to[1], to[2]].every(Number.isFinite)) return { ok: false, reason: 'invalid-input' };
    if (!shot || !(shot.time > 0)) return { ok: false, reason: 'no-solution' };
    const dist = Math.hypot(to[0] - from[0], to[2] - from[2]);
    if (dist < minRange) return { ok: false, reason: 'inside-min-ring', dist };
    if (dist > maxRange) return { ok: false, reason: 'beyond-max-ring', dist };
    if (groundAt) {
      const g = groundAt(to[0], to[2]);
      if (!Number.isFinite(g) || Math.abs(to[1] - g) > landingTolerance) return { ok: false, reason: 'bad-landing', ground: Number.isFinite(g) ? g : null };
    }
    if (blockedAt) {
      for (let i = 1; i < samples; i++) {           // 端点不采：出射点贴着弓手自己、落点贴着目标/地面
        const T = shot.time * i / samples, p = projectileState(from, to, shot, T, gravity);
        if (blockedAt(p.x, p.y, p.z)) return { ok: false, reason: 'occluded', at: { x: p.x, y: p.y, z: p.z }, t: T };
      }
    }
    return { ok: true, dist };
  };
  return Object.freeze({ minRange, maxRange, landingTolerance, samples, validate });
}
