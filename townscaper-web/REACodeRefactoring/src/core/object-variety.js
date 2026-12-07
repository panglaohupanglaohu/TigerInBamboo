/**
 * object-variety.js — 同类物件的稳定差异（尺寸 / 朝向）与占地圆松弛。纯数据，不 import three。
 *
 * 学自 1580158269267406849（同帖按格心摆 N 坨，逐坨大小/色相差：REACode src/blobrelax.js）与
 * 797844857821732864（碰撞查询走树的无重叠落点：REACode src/rectpack.js）。
 * 三件事都"按 id 取种子"，重跑结果不变：物件工坊 object.scale-variety / yaw-variety / spacing-relax 的实现落点。
 */

/** FNV-1a（32 位）→ [0,1)，取 5 位小数精度（%100000），与物件工坊历史输出逐位一致。 */
export function stableHash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

/** 尺寸系数：1 ± amount，按 id 稳定；保留 3 位小数。 */
export const scaleVariety = (id, amount, hash = stableHash01) => +(1 + amount * (hash(id + ':s') * 2 - 1)).toFixed(3);

/** 朝向：在原 ry 上加 ±degrees 的稳定偏角（弧度），保留 4 位小数。 */
export const yawVariety = (id, ry, degrees, hash = stableHash01) => +(ry + (hash(id + ':r') - 0.5) * 2 * degrees * Math.PI / 180).toFixed(4);

/**
 * 占地圆松弛：items [{ id, x, z, r, hidden, movable }]，两两中心距 < (ra+rb)·factor 就各推一半；
 * 一方不可动则另一方推满；每个物件相对起点的位移不超过 maxMove。返回 Map(id → [x, z])。
 * 重合点用两 id 拼接的哈希取一个稳定方向，不引入随机。
 */
export function relaxDiscs(items, { iterations = 24, factor = 0.82, maxMove = 0.35, hash = stableHash01 } = {}) {
  const pos = new Map(items.map((r) => [r.id, [r.x, r.z]])), start = new Map(items.map((r) => [r.id, [r.x, r.z]]));
  for (let it = 0; it < iterations; it++) for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j]; if (a.hidden || b.hidden) continue;
    const pa = pos.get(a.id), pb = pos.get(b.id), want = (a.r + b.r) * factor;
    let dx = pb[0] - pa[0], dz = pb[1] - pa[1], d = Math.hypot(dx, dz); if (d >= want) continue;
    if (d < 1e-6) { dx = hash(a.id + b.id) - 0.5; dz = 0.5 - hash(b.id + a.id); d = Math.hypot(dx, dz); }
    const push = (want - d) / 2, ma = a.movable, mb = b.movable; if (!ma && !mb) continue;
    const ka = ma ? (mb ? 1 : 2) : 0, kb = mb ? (ma ? 1 : 2) : 0;
    pa[0] -= dx / d * push * ka; pa[1] -= dz / d * push * ka; pb[0] += dx / d * push * kb; pb[1] += dz / d * push * kb;
    for (const [r, q] of [[a, pa], [b, pb]]) { const s = start.get(r.id), m = Math.hypot(q[0] - s[0], q[1] - s[1]); if (m > maxMove) { q[0] = s[0] + (q[0] - s[0]) * maxMove / m; q[1] = s[1] + (q[1] - s[1]) * maxMove / m; } }
  }
  return pos;
}
