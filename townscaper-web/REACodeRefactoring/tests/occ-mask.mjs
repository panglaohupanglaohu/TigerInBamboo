// 占据位集 + 两级粗格（794993371261665280：白色线框大盒套小盒、黄片 = 空位）
import assert from 'node:assert/strict';
import { OccMask, buildSetMirror, bench, makeIsland, occMaskFromWorld } from '../src/core/occmask.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';
const m = new OccMask(40, 8, 70, 2);           // nx ≠ nz：原模块按 nx 算字数会串位，这里必须对
m.set(39, 7, 69); m.set(0, 0, 33); m.set(1, 1, 1);
assert.ok(m.has(39, 7, 69) && m.has(0, 0, 33) && m.has(1, 1, 1));
assert.ok(!m.has(39, 7, 68) && !m.has(0, 0, 1) && !m.has(-1, 0, 0));
assert.equal(m.count(), 3); assert.equal(m.n, 3); assert.equal(m.cn, 3);
m.set(0, 0, 0); assert.equal(m.cn, 3, '同一粗格不重复计数');
m.set(1, 1, 1, false); assert.equal(m.cn, 3, '粗格里还有叶子 → 不降级');
m.set(0, 0, 0, false); assert.equal(m.cn, 2, '整块空 → 粗格降级');
assert.equal(m.coarseCells().length, m.cn); assert.equal(m.leafCells().length, 2);
assert.equal(m.freeCells(1e9).length, 40 * 8 * 70 - 2);
const isl = makeIsland(24, 16, 24);
const set = buildSetMirror(isl); assert.equal(set.size, isl.count());
for (let t = 0; t < 2000; t++) { const i = (t * 7) % 24, j = (t * 3) % 16, k = (t * 11) % 24; assert.equal(isl.has2(i, j, k), set.has(`${i},${j},${k}`)); }
const r = bench(isl, set, 20000); assert.equal(r.hits[0], r.hits[1]); assert.ok(r.exclude > 0.2, '粗格应排除相当比例的查询');
// 黄片 = 可放位：空、正下方被占
for (const c of isl.placeableCells()) { assert.ok(!isl.has(c.i, c.j, c.k)); assert.ok(c.j > 0 && isl.has(c.i, c.j - 1, c.k)); }
// 共享 World：占据数 ≥ 实心体素数，层向一致
const grid = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }));
const w = new World(grid); generateTerrain(w, { seed: 3 });
const o = occMaskFromWorld(w, { step: 0.5 });
let vox = 0;
for (const c of grid.cells) for (let lv = 1; lv <= w.top(c); lv++) {
  if (!w.isSolid(c, lv)) continue; vox++;
  const i0 = Math.floor((c.minX - o.origin[0]) / o.step), i1 = Math.ceil((c.maxX - o.origin[0]) / o.step);
  const k0 = Math.floor((c.minZ - o.origin[1]) / o.step), k1 = Math.ceil((c.maxZ - o.origin[1]) / o.step);
  let hit = false; for (let i = i0; i <= i1 && !hit; i++) for (let k = k0; k <= k1; k++) if (o.mask.has(i, lv - 1, k)) { hit = true; break; }
  assert.ok(hit, '每个体素至少落一格');
}
const c = grid.cells.find((x) => w.top(x) >= 2);
const [x, y, z] = o.toWorld(Math.round((c.cx - o.origin[0]) / o.step), w.top(c) - 1, Math.round((c.cz - o.origin[1]) / o.step));
assert.equal(y, (w.top(c) - 1) * 0.5); assert.ok(Math.abs(x - c.cx) <= 0.25 && Math.abs(z - c.cz) <= 0.25);
assert.ok(o.mask.has(Math.round((c.cx - o.origin[0]) / o.step), w.top(c) - 1, Math.round((c.cz - o.origin[1]) / o.step)));
console.log('PASS occ-mask', { leaves: o.mask.count(), coarse: o.mask.cn, voxels: vox, bitsetNs: +r.bitsetNs.toFixed(1), setNs: +r.setNs.toFixed(1) });
