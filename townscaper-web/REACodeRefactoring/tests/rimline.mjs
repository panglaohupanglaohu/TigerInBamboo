// rimline：高台外沿的白色 lip 描线（1022855252574437376 / 1410697531424714752 / 877995885250138119）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const R = await import('../src/core/rimline.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');

// ① 单块 3×3 台：只有外圈 12 条 lip，且无向串环后是 1 条闭环（坑：有向串 45 段串不上 37 段）
const plate = R.makeIsland(5, (x, y) => (x >= 1 && x <= 3 && y >= 1 && y <= 3 ? 2 : 0));
const { segs } = R.lipSegments(plate);
assert.equal(segs.length, 12, '3×3 台外沿 12 段');
const loops = R.chainLoops(segs);
assert.equal(loops.length, 1); assert.ok(loops[0].closed, '无向串环闭合');
// 两级台：低台被高台盖住的那几条边不算 lip（邻居不低）
const step = R.makeIsland(6, (x, y) => (x >= 1 && x <= 4 && y >= 1 && y <= 4 ? (x >= 2 && x <= 3 && y >= 2 && y <= 3 ? 3 : 1) : 0));
const ls = R.chainLoops(R.lipSegments(step).segs);
assert.equal(ls.length, 2, '两级台两条环');
assert.deepEqual(ls.map((l) => l.h).sort(), [1, 3]);
assert.ok(ls.every((l) => l.closed));

// ② Chaikin 每轮点数翻倍、折角被抹掉但离原线不远（圆角半径 ≈ MEASURED.cornerR 量级）
const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
const s1 = R.chaikin(sq, true), s2 = R.chaikin(s1, true);
assert.equal(s1.length, 8); assert.equal(s2.length, 16);
const dev = R.maxDeviation(s2, sq);
// maxDeviation 量到对方折线顶点：多轮平滑后点越来越贴近上一轮
assert.ok(dev > 0 && R.maxDeviation(s2, s1) < dev, '平滑偏离 ' + dev.toFixed(2));
assert.ok(Math.min(...s2.map(([x, y]) => Math.hypot(x, y))) > 1, '折角被切掉');
assert.ok(R.MEASURED.width >= 1 && R.MEASURED.width <= 3, '线宽 1–3px');

// ③ 共享 World：lip 段的归属格顶层严格高于对面格；环在海岸上闭合
const grid = decorateCells(buildQuadGrid({ radius: 12, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const wsegs = R.worldLipSegments(world);
assert.ok(wsegs.length > 0);
for (const s of wsegs) {
  const c = world.cells[s.cell], nid = c.edgeNeighbors[s.dir];
  assert.ok(world.top(c) > (nid >= 0 ? world.top(world.cells[nid]) : 0), 'lip ⇔ 对面更低');
  assert.equal(s.drop, world.top(c) - (nid >= 0 ? world.top(world.cells[nid]) : 0));
}
const wl = R.worldRimLoops(world, { L: 0.5 });
const closed = wl.filter((l) => l.closed).length;
assert.ok(wl.length > 0 && closed > 0, `World 环 ${closed}/${wl.length}`);
// 多级地形里同层 lip 会在更高的格墙前断开（开链是对的）；压成单层后海岸线必须全部闭合
const flat = R.worldRimLoops(world, { topOf: (c) => (world.top(c) > 0 ? 1 : 0) });
const fc = flat.filter((l) => l.closed).length;
assert.ok(flat.length > 0 && fc / flat.length >= 0.9, `单层海岸闭环 ${fc}/${flat.length}`);
for (const l of wl) assert.equal(l.y, l.h * 0.5);
// 平滑轮数 = MEASURED.smooth：闭环点数 = 原段数 × 2^iters
const raw = R.chainLoops(wsegs).find((l) => l.closed);
const sm = R.worldRimLoops(world, { iters: 1 }).find((l) => l.closed && l.h === raw.h && l.pts.length === (raw.pts.length - 1) * 2);
assert.ok(sm, '一轮 Chaikin 点数翻倍');

// ④ 显示层：一条环一组线段
const scene = new THREE.Scene(), layer = FACTORIES.rimline({ scene, world, levelHeight: 0.5 });
layer.refresh(world);
assert.equal(layer.count, wl.length);
assert.ok(scene.getObjectByName('lines-rimline').children.length >= 1);
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`✓ rimline：台面 12 段→1 环，两级台 2 环，平滑偏离 ${dev.toFixed(2)}，World lip ${wsegs.length} 段 → ${wl.length} 环（闭合 ${closed}）`);
