// piercefloor (802496920790777856, video only): the opening eats only its own storey; slab/cornice above stays continuous.
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const { archFloorBudget, openingPierce } = await import('../src/core/arch-floor-budget.js');
// REACode CFG contrast: storey 3.2, slab .42, rise 4.4 from ground -> raw cutter crosses the first slab, clipped does not
const b0 = archFloorBudget({ base: 3.2, floor: 0, storey: 3.2, slab: .42 });
const clip = openingPierce(b0, { storey: 3.2 }), raw = openingPierce({ ...b0, spring: 0 }, { storey: 3.2, raw: true, rawRise: 4.4 });
assert.equal(clip.slabsCut, 0); assert.ok(clip.corniceContinuous && clip.overSlab <= 0);
assert.equal(raw.slabsCut, 1); assert.ok(!raw.corniceContinuous && Math.abs(raw.overSlab - (4.4 - 2.78)) < 1e-9);
for (let i = 1; i <= 500; i++) {
  const storey = .2 + i / 500, floor = (i % 5) * storey, base = floor + (1 + i % 4) * storey, slab = storey * (.05 + (i % 9) / 20);
  const b = archFloorBudget({ base, floor, storey, slab }), p = openingPierce(b, { storey });
  assert.equal(p.slabsCut, 0); assert.ok(p.corniceContinuous);
  const r = openingPierce(b, { storey, raw: true, rawRise: base - floor + storey * .5 });
  assert.ok(r.slabsCut >= 1 && !r.corniceContinuous);
}
assert.throws(() => openingPierce(b0, { storey: 0 }));
// real World: every drawn arch soffit vertex stays under base-slab, the storey wall above is drawn in full
// r381 · 口径 221：原来的 `arches >= 10` 把「世界生成器给几个拱」当成常数。世界重建后融合场景的拱供给
// 只剩「每 12 个种子里 0–2 个」（quad: s2=1/s5=2；mixed: s4/s9/s10/s12=1），10 这条线永远不可能满足
// —— 与 r366 在 `arch-voussoirs.mjs` 抓到的 `arches>=10` 是同一族。改成结构判据：种子扫满 1..12、
// 每个拱自己验不变量、「raw 一律切穿」（机会 == 实现）、每种网格至少见到 1 个拱（防空跑过）。
let arches = 0, rawCuts = 0;
const seen = { quad: 0, mixed: 0 }, perSeed = [];
for (const kind of ['quad', 'mixed']) for (let seed = 1; seed <= 12; seed++) for (const slab of [.05, .2]) {
  const w = F.world(kind, 'fusion', seed), before = F.voxels(w);
  const { r } = F.build(w, { archSlab: slab });
  assert.deepEqual(F.voxels(w), before);
  for (const b of r.archBudgets) {
    assert.equal(b.slabsCut, 0); assert.ok(b.corniceContinuous); assert.ok(b.crown <= b.base - slab + 1e-12);
    assert.ok(Math.abs(b.base - (b.level - 1) * F.L) < 1e-9, 'supported voxel base is the global level line');
    if (openingPierce(b, { storey: F.L, raw: true, rawRise: b.base - b.floor }).slabsCut) rawCuts++;
    arches++;
  }
  if (slab === .05) { seen[kind] += r.archBudgets.length; if (r.archBudgets.length) perSeed.push(`${kind}:${seed}=${r.archBudgets.length}`); }
}
assert.ok(seen.quad > 0 && seen.mixed > 0, `两种网格都要见到拱（quad ${seen.quad} / mixed ${seen.mixed}）`);
assert.equal(rawCuts, arches, 'raw 切割器对每个拱都切穿 ≥1 层楼板');
console.log('PASS pierce budget clipped vs raw cutter (500 logic) and World arches', { arches, rawCuts, perSeed });

