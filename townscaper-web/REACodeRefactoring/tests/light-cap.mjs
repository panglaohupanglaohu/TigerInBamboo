// R57 build 组：lightcap（灯塔帽 / 炮塔帽：临水孤柱 ≥3 层 → 灯笼帽，2 层 → 炮塔帽，否则普通屋顶；改一格只重算它和邻格）。
import assert from 'node:assert/strict';
import * as LC from '../src/build/light-cap.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { blankWorld, cellNear, testWorld, runLayer } from './r57-build-helpers.mjs';

assert.equal(LC.capFor({ stories: 3, waterAdjacent: true }), 'lantern');
assert.equal(LC.capFor({ stories: 2, waterAdjacent: true }), 'turret');
assert.equal(LC.capFor({ stories: 5, waterAdjacent: false }), 'roof');
assert.equal(LC.capFor({ stories: 1, waterAdjacent: true }), 'roof');
assert.deepEqual(LC.capPlan('roof'), []);

// 灯笼帽从下到上：环台 → 栏杆 → 白鼓 → 玻璃 → 檐 → 锥顶 → 尖球。
const L = LC.capPlan('lantern');
for (const part of L) assert.ok(part.y1 > part.y0, part.shape);
const y = (mat, shape) => L.find((p) => p.mat === mat && (!shape || p.shape === shape));
assert.ok(y('wall', 'cyl').y0 < y('glass').y0, '鼓在玻璃下');
assert.ok(y('glass').y1 <= y('roof').y0, '玻璃在锥顶下');
assert.ok(!LC.capPlan('turret').some((p) => p.mat === 'glass'), '炮塔没有玻璃');

// World：水里一根 3 层孤柱 + 一根 2 层孤柱 + 一块陆上 4 层楼（不临水）。
const w = blankWorld(8), a = cellNear(w, 0, 0), b = cellNear(w, 2.5, 0), c = cellNear(w, -2.5, 0);
for (let lv = 1; lv <= 3; lv++) w.setSolid(a, lv, true);
for (let lv = 1; lv <= 2; lv++) w.setSolid(b, lv, true);
for (const cell of [c, ...c.edgeNeighbors.map((id) => w.cells[id])]) w.setSolid(cell, 1, true, { rock: true });
for (let k = 0; k < c.edgeNeighbors.length; k++) for (const id of w.cells[c.edgeNeighbors[k]].edgeNeighbors) if (id >= 0 && w.top(w.cells[id]) === 0) w.setSolid(w.cells[id], 1, true, { rock: true });
for (let lv = 2; lv <= 5; lv++) w.setSolid(c, lv, true);
const caps = LC.worldCaps(w);
const kindOf = (id) => caps.find((q) => q.cell === id)?.kind;
assert.equal(kindOf(a.id), 'lantern');
assert.equal(kindOf(b.id), 'turret');
assert.equal(kindOf(c.id), undefined, '不临水不戴帽');

const ed = LC.worldOnEdit(w, a.id);
assert.ok(ed.touched.length <= 5 && ed.touched.includes(a.id));
assert.equal(ed.caps.get(String(a.id)), 'lantern');

assert.ok(CAPS.find((q) => q.meta.id === 'build.lightcap').match(testWorld(), {}, {}).length >= 1);
const { layer, meshes } = await runLayer('light-cap', w, 5);
assert.equal(layer.count, 2);
assert.ok(meshes.length >= L.length);
layer.dispose();
console.log('light-cap ok', caps);
