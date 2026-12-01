// R57 build 组：lsystem（帖子 1195463004919357443：Heighway 龙曲线 A→A+B+、B→−A−B 走格架，沿线按切比雪夫 ≥2 摆单层房，末栋绿墙 (86,150,104)）。
import assert from 'node:assert/strict';
import * as LS from '../src/build/lsystem-dragon.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { buildCellIndex } from '../src/core/spatial.js';
import { blankWorld, cellNear, testWorld } from './r57-build-helpers.mjs';

const d6 = LS.dragon(6);
assert.equal(d6.path.length, 65);
const t6 = LS.stackHouses(d6);
assert.equal(t6.houses.length, 13);
assert.equal(t6.beams.length, 64);
for (let i = 0; i < t6.houses.length; i++) for (let j = 0; j < i; j++) {
  const A = t6.houses[i], B = t6.houses[j];
  assert.ok(Math.max(Math.abs(A.x - B.x), Math.abs(A.y - B.y)) >= 2, '斜向也不贴');
}
assert.deepEqual(t6.houses.at(-1).wall, [86, 150, 104]);
assert.equal(t6.houses.filter((h) => h.terminal).length, 1);
// 龙曲线顶点会重访，但每条边只走一次（不重叠）。
const edges = new Set(d6.path.slice(1).map((p, i) => [d6.path[i].join(','), p.join(',')].sort().join('|')));
assert.equal(edges.size, 64);

// World：一块 1 层平地，龙曲线落上去。
const w = blankWorld(8), idx = buildCellIndex(w.grid);
for (const c of w.cells) if (Math.hypot(c.cx, c.cz) < 3) w.setSolid(c, 1, true, { rock: true });
const anchor = cellNear(w, 0, 0);
const plan = LS.planDragonOnWorld(w, anchor, { order: 4, pitch: 0.46, cellAt: (x, z) => idx.cellAt(x, z) });
assert.equal(plan.total, 4);
assert.equal(plan.houses.length, 4);
assert.equal(plan.houses.filter((h) => h.terminal).length, 1);

const cap = CAPS.find((c) => c.meta.id === 'build.lsystem-dragon');
const tw = testWorld(), rows = cap.match(tw, {}, {});
assert.ok(rows.length > 0);
const row = rows[0];
const locked = cap.run(tw, { targets: [row], ctx: { allowed: new Uint8Array(tw.cells.length) } });
assert.deepEqual(locked.applied, [], '全锁不许写');
const before = row.houses.map((h) => tw.top(tw.cells[h.cell]));
assert.deepEqual(cap.run(tw, { targets: [row] }).applied, [row.id]);
row.houses.forEach((h, i) => {
  assert.equal(tw.top(tw.cells[h.cell]), before[i] + 1);
  assert.ok(tw.topIsBuilt(tw.cells[h.cell]));
  assert.equal(tw.color[h.cell], h.terminal ? 2 : 7);
});
console.log('lsystem-dragon ok', { matches: rows.length, houses: row.houses.length });
