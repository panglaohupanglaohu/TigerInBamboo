// r408 · 「石柱」供给的专门断言（r407 留下的缺口：石柱/礁石二族只有 `bn-island-field-browser` 的
// 「候选 45」读数，没有任何专门断言）。
//
// 机制（`src/terrain/bn-island-field.js#placeIslandHouses`，规则取裁判 engine/mesa.js 第 6 步）：
// 平顶候选（4 邻同高、草顶、slope < 0.4、h ≥ 0.6）→ 随机挑 → 彼此拉开 minDist → `spire = rng() < 0.35`。
// 石柱不是独立几何体，而是**小屋的形态标记**：`bn-island-field.html` 按 `hs.spire` 抬屋顶（×1.45）并加陡坡（×1.5）。
//
// 本测试锁四件事：
//   ① 确定性与约束：同种子逐字重复；每个挑点都满足候选全部约束、两两间距 ≥ minDist；
//   ② `spireChance` 真接线（不是常量）：0 → 全 false，1 → 全 true，且**挑点位置不变**（标记不扰动布局）；
//   ③ 概率口径：0.35 在 400 个种子上落在 [0.25, 0.45]，且 true/false 两种都出现；
//   ④ 供给存在：候选数 > 0（没有候选就等于石柱永远出不来，静默失效）。
//
// 明确不在本测试范围（如实记）：**主战场 `src/badnorth/island.js` 的造房逻辑里没有 spire 这一支**
// （它自己按 rng 挑 4–5 座房，无形态标记），即「木桩/石柱」在真场景里根本没有供给。本测试只锁实验页这条链。
import assert from 'node:assert/strict';
import { buildIsland, placeIslandHouses, MATERIAL } from '../src/terrain/bn-island-field.js';

const field = buildIsland({ size: 64, seed: 7 });
const n = field.n;
const OPTS = { seed: 7, count: 4 };
const base = placeIslandHouses(field, OPTS);

// ① 确定性与约束
assert.deepEqual(placeIslandHouses(field, OPTS), base, '同种子同参数必须逐字重复（确定性）');
assert.ok(base.candidates > 0, `平顶候选不应为 0（实测 ${base.candidates}）—— 为 0 时石柱永远出不来`);
assert.ok(base.houses.length > 0 && base.houses.length <= OPTS.count, `挑点数应在 1..${OPTS.count}（实测 ${base.houses.length}）`);
for (const h of base.houses) {
  const k = h.j * n + h.i;
  assert.ok(h.h >= .6, `格 (${h.i},${h.j}) 高度 ${h.h} 低于 minH 0.6`);
  assert.ok(field.slope[k] < .4, `格 (${h.i},${h.j}) 坡度 ${field.slope[k]} 超 slopeMax 0.4`);
  assert.ok(field.mat[k] === MATERIAL.GRASS || field.mat[k] === MATERIAL.GRASS_TOP, `格 (${h.i},${h.j}) 材料 ${field.mat[k]} 不是草顶（小屋/石柱不站在沙滩或岩壁上）`);
  for (const dk of [-1, 1, -n, n]) assert.ok(Math.abs(field.h[k] - field.h[k + dk]) <= .02 + 1e-9, `格 (${h.i},${h.j}) 与邻格高差 ${Math.abs(field.h[k] - field.h[k + dk]).toFixed(4)} 超 eps 0.02（不是平顶）`);
  assert.equal(typeof h.spire, 'boolean', 'spire 必须是布尔标记');
}
for (let a = 0; a < base.houses.length; a++) for (let b = a + 1; b < base.houses.length; b++) {
  const p = base.houses[a], q = base.houses[b];
  assert.ok(Math.hypot(p.i - q.i, p.j - q.j) >= 3, `挑点 (${p.i},${p.j}) 与 (${q.i},${q.j}) 间距 ${Math.hypot(p.i - q.i, p.j - q.j).toFixed(2)} < minDist 3`);
}

// ② spireChance 真接线，且不扰动布局
for (const [chance, want] of [[0, false], [1, true]]) {
  const r = placeIslandHouses(field, { ...OPTS, spireChance: chance });
  assert.ok(r.houses.every((h) => h.spire === want), `spireChance=${chance} 时每座房都应是 ${want}（实测 ${r.houses.map((h) => h.spire)}）`);
  assert.deepEqual(r.houses.map((h) => [h.i, h.j]), base.houses.map((h) => [h.i, h.j]), `spireChance=${chance} 不应改变挑点位置（标记是附加量，不是布局输入）`);
}

// ③ 概率口径 + ④ 两种取值都真的出现
let spires = 0, total = 0;
for (let seed = 1; seed <= 400; seed++) {
  const r = placeIslandHouses(field, { seed, count: 6 });
  total += r.houses.length; spires += r.houses.filter((h) => h.spire).length;
}
const share = spires / total;
assert.ok(share > .25 && share < .45, `spire 占比 ${share.toFixed(3)}（${spires}/${total}）应贴近 0.35`);

console.log('PASS 石柱标记：同种子确定、挑点满足平顶/草顶/坡度/间距约束、spireChance 0/1 全开全关且不改布局、400 种子占比贴近 0.35', JSON.stringify({ candidates: base.candidates, picks: base.houses.length, share: +share.toFixed(3), samples: total, houses: base.houses.map((h) => [h.i, h.j, +h.h.toFixed(3), h.spire]) }));
