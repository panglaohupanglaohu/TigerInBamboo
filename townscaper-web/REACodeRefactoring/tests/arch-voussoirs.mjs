// archvoid (806904557502464000 / 802496920790777856): wedge ring + keystone + measure + deformed-space error on real buildings.
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const { archVoussoirs, measureArch, archProfile, deformedArchError, archClearance } = await import('../src/core/arch-profile.js');
// 1) analytic ring: shared joints, no overlap, keystone at crown, semicircle wedges identical, flat arches uneven
for (const [ratio, count] of [[.5, 15], [.38, 15], [.28, 15], [.5, 9], [.33, 7]]) {
  const span = 2, ring = archVoussoirs(span, span * ratio, { thickness: .1, count }), m = measureArch(ring);
  assert.ok(m.jointGapMax < 1e-12); assert.equal(m.overlapPairs, 0); assert.equal(m.keystone, (count - 1) / 2);
  const k = ring.keystone; assert.ok(k.t0 < Math.PI / 2 && k.t1 > Math.PI / 2);
  { const top = Math.max(...ring.wedges.flatMap(w => w.quad.map(q => q.y))); assert.ok(top <= ring.crownOuter + 1e-12 && top > ring.rise * .9); }
  if (ratio === .5) assert.ok(m.aspectSpread < 1 + 1e-9); else assert.ok(m.aspectSpread > 1.05);
  assert.ok(Math.abs(m.clearCenter - span * ratio) < 1e-12 && m.clearQuarter < m.clearCenter);
  for (const w of ring.wedges) for (const q of w.quad) assert.ok(q.u >= -1e-12 - .1 / span && q.u <= 1 + .1 / span + 1e-12);
}
assert.equal(archVoussoirs(1, .5, { count: 8 }).keystone, null);
for (const bad of [[0, 1], [1, 1, { count: 2 }], [1, 1, { thickness: -1 }]]) assert.throws(() => archVoussoirs(...bad));
// 2) deformed-space chord error: affine skew keeps error within the profile bound scaled by the face/span ratio
const prof = archProfile(1, .4, { tolerance: .002 });
const flat = deformedArchError(prof, .4, (u, y) => [u, y, 0]);
assert.ok(flat <= prof.errorBound + 1e-12 && flat > 0);
assert.equal(archClearance(1, .4, .6), 0);
// 3) real World: town + fusion, quad + mixed, 8 seeds
//    r366：旧版 3 种子（7/11/23）的 `arches>=10` 已红 —— 不是拱坏了，而是世界生成器在 r3xx 之后
//    改变了「悬挑层 + 对边同层都实心」的机会供给：12 个夹具世界里只剩 3 个机会（旧阈值 10 是 r123 的世界读数）。
//    这里不降阈值：种子扩到 8 个把样本补回 ≥10 个拱，另加**结构判据**——每个「本层已建、下层空、四边格对边
//    下层都实心」的格必须恰好出一个拱（漏一个就红），这样机会变少时测试照样有牙。
let arches = 0, wedges = 0, keys = 0;
for (const kind of ['quad', 'mixed']) for (const scene of ['town', 'fusion']) for (const seed of [5, 7, 11, 13, 17, 19, 41, 43]) {
  const w = F.world(kind, scene, seed), before = F.voxels(w);
  const off = F.build(w), on = F.build(w, { archVoussoirs: true });
  assert.deepEqual(F.voxels(w), before, 'build must not edit World');
  assert.equal(F.build(w).verts, off.verts, 'flag off restores geometry');
  assert.equal(on.r.archCount, off.r.archCount);
  for (const b of off.r.archBudgets) assert.ok(b.deformedError <= b.errorBound + 1e-12, 'world-space error within bound');
  const faces = new Set(on.r.archVoussoirLog.map(v => v.cell + ':' + v.face));
  assert.equal(on.r.archWedges, faces.size * 9);
  for (const v of on.r.archVoussoirLog) assert.ok(v.maxY <= v.base + 1e-9, 'ring stays under the supported slab');
  // 结构判据：机会 == 拱数（用 isBuilt，与 buildings.js 的 `if (!world.isBuilt(c,lv)) continue` 同口径；
  // 用 isSolid 会把「实心但是岩石」的格算成机会 → 假差异，r366 实测 quad/fusion/23 那一例就是岩石格）。
  // 楔石面数同样按 buildings.js 的开口规则算：拱的两个立面在 (i+3)/(i+1) 两条边上，邻格下层实心就是墙堵着、
  // 那一面不画环（两面都堵 = 完全内腔的拱腹，楔石 0 块、顶点 0 增量，r366 实测 quad/town/19）。
  let opp = 0, facesOpp = 0;
  for (const c of w.cells) for (let lv = 2; lv <= w.top(c); lv++) {
    if (!w.isBuilt(c, lv) || w.isSolid(c, lv - 1)) continue;
    if (c.n !== 4) continue;
    const below = lv - 1;
    const axis = [0, 1].find(i => w.isSolid(w.neighbor(c, i), below) && w.isSolid(w.neighbor(c, i + 2), below));
    if (axis === undefined) continue;
    opp++;
    for (const ei of [(axis + 3) % 4, (axis + 1) % 4]) if (!w.isSolid(w.neighbor(c, ei), below)) facesOpp++;
  }
  assert.equal(on.r.archCount, opp, `arch count must equal supported cantilever opportunities (${kind}/${scene}/${seed})`);
  assert.equal(on.r.archWedges, facesOpp * 9, `one 9-wedge ring per open arch face (${kind}/${scene}/${seed})`);
  keys += on.r.archVoussoirLog.filter(v => v.keystone).length; arches += on.r.archCount; wedges += on.r.archWedges;
  if (facesOpp > 0) assert.ok(on.verts > off.verts, 'rings must add vertices');
}
assert.ok(arches >= 10 && wedges > 0 && keys * 9 === wedges);
console.log('PASS voussoir ring/keystone/measure/deformed error; World', { arches, wedges, keys });
