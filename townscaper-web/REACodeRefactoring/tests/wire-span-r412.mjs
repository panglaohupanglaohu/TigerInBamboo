// r412 · 彩旗绳/晾衣绳的两道常驻门禁（片:1212732478458343424 / 1259838941299183619）。
//
// ① 逐段净空：`planWire` 对每个挡路格只取一个采样点（该格区间靠近中点处）判遮挡，弦是抛物线。
//    本测试把每条 route 按 96 段采样，查采样点所在格在该层的 solid 位 —— 断言 **0 次命中**。
//    这是「单点判定够不够」的常驻反证：以后谁改判定收严/放宽，这里会先红。
// ② tier 语义：`tier` 只把锚点整体降整层（y 恰低 tier·L），落点/目标/遮挡判定走同一套；
//    非法 tier（正数、非整、过深）必须抛 RangeError，且 tier<0 的 route 在同样采样下依然 0 命中。
// ③ 供给非空：至少一个世界能出 tier -1 的平行绳 —— 否则「每跨 2–4 条」是死代码。
import assert from 'node:assert/strict';
import { generateModulePatch } from '../src/core/module-patch.js';
import { World } from '../src/core/world.js';
import { planWire } from '../src/core/wire-route.js';

const L = 0.5;
const N = 8;
const vertices = [], faces = [];
for (let x = 0; x <= N; x++) for (let z = 0; z <= N; z++) vertices.push([x, z]);
for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
  const a = x * (N + 1) + z;
  faces.push([a, a + N + 1, a + N + 2, a + 1]);
}
const grid = generateModulePatch({ vertices, faces });

function rng32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function buildFixture(seed) {
  const w = new World(grid), rnd = rng32(seed);
  for (const c of grid.cells) {
    const inner = c.cx > 2.5 && c.cx < 5.5 && c.cz > 2.5 && c.cz < 5.5;
    if (inner) { if (rnd() < 0.2) w.fill(c, 2 + ((rnd() * 3) | 0)); continue; }
    if (rnd() < 0.85) w.fill(c, 3 + ((rnd() * 5) | 0));
  }
  return w;
}
function inPoly(p, pts) {
  let pos = 0, neg = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const d = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    if (d > 1e-9) pos++; else if (d < -1e-9) neg++;
  }
  return pos === 0 || neg === 0;
}
function cellAt(w, x, z) {
  for (const c of w.grid.cells) {
    if (Number.isFinite(c.minX) && (x < c.minX - 1e-6 || x > c.maxX + 1e-6 || z < c.minZ - 1e-6 || z > c.maxZ + 1e-6)) continue;
    if (inPoly({ x, z }, c.pts)) return c;
  }
  return null;
}
const SAMPLES = 96;
function hits(w, r) {
  const [ax, ay, az] = r.A, [bx, , bz] = r.B;
  let n = 0;
  for (let k = 2; k < SAMPLES - 1; k++) {
    const t = k / (SAMPLES - 1);
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    const y = ay - r.sag * 4 * t * (1 - t);
    const c = cellAt(w, x, z);
    if (!c || c.id === r.source || c.id === r.target) continue;
    const lv = Math.floor(y / L) + 1;
    if (lv >= 1 && w.isSolid(c, lv)) n++;
  }
  return n;
}

const seeds = [1, 7, 19, 41, 77, 123];
let totalRoutes = 0, totalBad = 0, tierRoutes = 0, multiPairs = 0, retargets = 0;

for (const seed of seeds) {
  const w = buildFixture(seed);
  const seen = new Set(), routes = [];
  for (const c of w.grid.cells) {
    if (w.top(c) < 3 || !w.topIsBuilt(c)) continue;
    for (let i = 0; i < c.n; i++) {
      const r = planWire(w, c, i, { levelHeight: L });
      if (!r) continue;
      const key = Math.min(r.source, r.target) + ':' + Math.max(r.source, r.target);
      if (seen.has(key)) continue;
      seen.add(key);
      routes.push({ r, cell: c, edge: i });
    }
  }
  assert.ok(routes.length > 0, `seed ${seed} 没有任何跨楼绳，夹具失效（不是「0 违例」）`);

  for (const { r, cell, edge } of routes) {
    totalRoutes++;
    const v = hits(w, r);
    if (v) totalBad++;
    assert.equal(v, 0, `seed ${seed} ${r.source}→${r.target} 有 ${v} 个采样点落进实体（单点判定漏了）`);
    assert.equal(r.tier, 0, 'tier 默认必须是 0');

    // ② 每对墙往下试两层：同目标时必须「恰低一层」且同样 0 命中；
    //    换目标也合法（低层那一格被挡时会顺延到下一个候选墙），但也要 0 命中 ——
    //    decor 侧只把「同目标」的当成平行绳，换目标的整条丢弃（不冒充同一跨）。
    for (const tier of [-1, -2]) {
      const q = planWire(w, cell, edge, { levelHeight: L, tier });
      if (!q) continue;
      tierRoutes++;
      assert.equal(q.tier, tier);
      if (q.target === r.target) {
        assert.ok(Math.abs((r.A[1] - q.A[1]) + tier * L) < 1e-12, `tier ${tier} 的锚点应恰低 ${-tier} 层（实测差 ${(r.A[1] - q.A[1]).toFixed(6)}，期望 ${(-tier * L).toFixed(6)}）`);
      } else {
        retargets++;
        // 换了目标 ⇒ 高度基准改成「新目标与源头的较矮者」，锚点不一定更低（不许拿 y 判）。
        // 只锁：同参数逐字重复（不是随机漂移），且仍 0 命中。
        assert.deepEqual(planWire(w, cell, edge, { levelHeight: L, tier }), q, 'tier 路由必须确定性');
      }
      assert.equal(hits(w, q), 0, `tier ${tier} 的绳 ${r.source}→${r.target} 有采样点落进实体`);
    }
    const deep = planWire(w, cell, edge, { levelHeight: L, tier: -3 });
    if (deep) multiPairs++;
  }
}
assert.ok(totalBad === 0, `合计 ${totalBad}/${totalRoutes} 条绳埋进实体`);
assert.ok(tierRoutes > 0, '没有任何 tier<0 的绳 ⇒ 「每跨 2–4 条」是死代码');

// ③ 非法 tier
for (const bad of [1, 0.5, -4, NaN, '0']) assert.throws(() => planWire(buildFixture(7), grid.cells[0], 0, { tier: bad }), RangeError);
// ④ 层高非法仍抛（老口径），tier 不掩盖参数校验
assert.throws(() => planWire(buildFixture(7), grid.cells[0], 0, { levelHeight: 0 }), RangeError);

console.log(`PASS ${totalRoutes} 条绳 × ${SAMPLES} 段采样 0 次穿实体；tier -1/-2 合法 ${tierRoutes} 条全 0 命中（其中 ${retargets} 条因低层被挡顺延到别的墙，decor 侧按「同目标」过滤）；${multiPairs} 条可再降到 -3 层；非法 tier 5 档全抛`);
