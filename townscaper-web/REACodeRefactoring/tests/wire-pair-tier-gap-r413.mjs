// r413 · 彩旗绳「档距」成为可量的数（片:1212732478458343424 / 1259838941299183619）。
//
// 背景：r412 让同一对墙出 2–3 条平行绳，但每档固定下移**整一层**（tier 是整数层数）。
// 片内 f0110 3× 裁切读数：相邻两条锚点相隔 ≈60 px，左黄楼檐下→地面 ≈350 px 合 4 层
// ⇒ 档距 ≈ 0.69 层，比整一层细 31%。r413 把档距抽成 `tierGap`（默认 1 = 旧口径不变）。
//
// 本测试锁四件事：
//  ① 默认档零变化：tierGap 缺省时锚点仍「恰低 tier 个整层」（与 r412 逐位一致）；
//  ② 0.69 档真的低 0.69·tier 层，且**净空仍 0 命中**（96 段采样，与 wire-span-r412 同口径）；
//  ③ tier=0 的绳在两个档距下**逐位相同**（档距只改「第几条」，不改第一根）；
//  ④ 非法 tierGap 抛 RangeError，tier 仍必须是整数（0.5 照旧抛）—— 别把两件事混成一个数。
import assert from 'node:assert/strict';
import { generateModulePatch } from '../src/core/module-patch.js';
import { World } from '../src/core/world.js';
import { planWire } from '../src/core/wire-route.js';

const L = 0.5;
const GAP = 0.69;              // 片内读数（f0110 3× 裁切）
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

const seeds = [1, 7, 19, 41, 77, 123, 201, 333];
let bases = 0, sameTargetGap = 0, offTarget = 0, deepest = 0;

for (const seed of seeds) {
  const w = buildFixture(seed);
  let anyBase = 0;
  for (const c of w.grid.cells) {
    if (w.top(c) < 3 || !w.topIsBuilt(c)) continue;
    for (let i = 0; i < c.n; i++) {
      const r = planWire(w, c, i, { levelHeight: L });
      if (!r) continue;
      anyBase++;
      bases++;
      // ① 默认档零变化：tierGap 缺省 ⇒ 恰低 tier 个整层
      assert.equal(r.tierGap, 1, '默认档 tierGap 必须是 1（旧口径）');
      assert.equal(r.tier, 0);
      assert.equal(hits(w, r), 0, `seed ${seed} 默认档 ${r.source}→${r.target} 穿实体`);
      // ③ tier=0 在两个档距下**几何逐位相同**（档距只改「第几条」，不改第一根）；只有记录里的 tierGap 不同
      const g = planWire(w, c, i, { levelHeight: L, tierGap: GAP });
      for (const k of ['A', 'B']) assert.deepEqual(g[k], r[k], `tier=0 的 ${k} 被档距改动了`);
      for (const k of ['source', 'target', 'edge', 'tier', 'span', 'sag', 'hem', 'sway']) assert.equal(g[k], r[k], `tier=0 的 ${k} 被档距改动了`);
      assert.equal(g.tierGap, GAP, 'tier=0 也要如实记档距（复核方按它重放）');

      for (const tier of [-1, -2, -3]) {
        const q = planWire(w, c, i, { levelHeight: L, tier, tierGap: GAP });
        if (!q) continue;
        deepest = Math.max(deepest, -tier);
        assert.equal(q.tierGap, GAP, 'route 必须把档距记下来（复核方能重放）');
        assert.equal(hits(w, q), 0, `seed ${seed} 档距 ${GAP} tier ${tier} 的绳 ${r.source}→${q.target} 穿实体`);
        if (q.target !== r.target) { offTarget++; continue; }   // 低档被挡会顺延到别的墙，本片按同目标过滤
        sameTargetGap++;
        const drop = r.A[1] - q.A[1];
        assert.ok(Math.abs(drop - (-tier) * GAP * L) < 1e-12,
          `档距 ${GAP} 的 tier ${tier} 应低 ${(-tier * GAP * L).toFixed(6)}，实测 ${drop.toFixed(6)}`);
        // 与旧口径的差就是本轮要的那 31%：整一层 0.5 wu vs 0.69 层 0.345 wu
        assert.ok(Math.abs(((-tier) * L - drop) - (-tier) * (1 - GAP) * L) < 1e-12);
      }
    }
  }
  assert.ok(anyBase > 0, `seed ${seed} 没有任何跨楼绳，夹具失效（不是「0 违例」）`);
}
assert.ok(bases > 0, '没有任何基绳');
assert.ok(sameTargetGap > 0, '没有一条「同目标 + 低档」的绳 ⇒ 档距是死代码');

// ② 片内读数本身：0.69 层 = 0.345 wu（levelHeight 0.5）
const gapWu = GAP * L;
assert.ok(Math.abs(gapWu - 0.345) < 1e-12 && Math.abs((1 - GAP) * L - 0.155) < 1e-12,
  `档距换算错：0.69 层应 = 0.345 wu（实测 ${gapWu}）`);

// ④ 非法档距 / 非法 tier
for (const bad of [0, -1, 2, 1.5, NaN, '1']) {
  assert.throws(() => planWire(buildFixture(7), grid.cells[0], 0, { tierGap: bad }), RangeError, `tierGap=${bad} 应抛`);
}
assert.throws(() => planWire(buildFixture(7), grid.cells[0], 0, { tier: 0.69 }), RangeError, 'tier 必须仍是整数（档距不是 tier）');
assert.throws(() => planWire(buildFixture(7), grid.cells[0], 0, { tier: -4 }), RangeError);

console.log(`PASS ${bases} 条基绳（tierGap 缺省逐位 = r412 口径）；0.69 档同目标平行绳 ${sameTargetGap} 条（${offTarget} 条低档被挡顺延到别的墙），最深 ${deepest} 档，全部 0 次穿实体 / ${SAMPLES} 段采样；tier=0 在两档距下逐位相同；0.69 层 = 0.345 wu（旧整一层 0.5 wu，粗 ${((1 - GAP) * 100).toFixed(0)}%）；非法 tierGap 6 档 + 非整数 tier 全抛`);
