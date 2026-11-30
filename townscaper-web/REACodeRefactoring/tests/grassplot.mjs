// grassplot：成片草地块的"路缘 + 内缩草面 + 1px 外描线"（1178731576982724611）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const P = await import('../src/build/grassplot.js');
const { chainLoops } = await import('../src/core/rimline.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);

// ① 格子并集 → 边界：3×3 块 12 条边串成 1 个闭环；挖掉中心 → 外环 + 洞环
const block = new Set(); for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) block.add(x + ',' + y);
const l1 = chainLoops(P.plotEdges(block));
assert.equal(P.plotEdges(block).length, 12); assert.equal(l1.length, 1); assert.ok(l1[0].closed);
const ring = new Set(block); ring.delete('1,1');
const l2 = chainLoops(P.plotEdges(ring));
assert.equal(l2.length, 2, '环形地块 = 外环 + 洞'); assert.ok(l2.every((l) => l.closed));

// ② 磨角 + 内缩：Chaikin cornerRound 次 → 点数 ×4；路缘内缩让面积变小、外扩让面积变大
const sq = l1[0].pts.slice(0, -1);
const rounded = P.chaikin(sq, true, P.MEASURED.cornerRound);
assert.equal(rounded.length, sq.length * 4);
assert.ok(area(rounded) < area(sq) && area(rounded) > area(sq) * 0.9, '磨角只削一点面积');
const curb = P.MEASURED.curbW / P.MEASURED.tilePitch;
assert.ok(area(P.insetToward(rounded, curb, true)) < area(rounded));
assert.ok(area(P.insetToward(rounded, curb, false)) > area(rounded));
// 凹角 miter 被夹住：内缩后的点离原环最多 1.6w
const ins = P.insetLoop(rounded, curb);
assert.ok(ins.every((p, i) => Math.hypot(p[0] - rounded[i][0], p[1] - rounded[i][1]) <= curb * 1.6 + 1e-9));

// ③ 共享 World：每块同层、≥minCells、不含房顶；草面在外环之内
const grid = decorateCells(buildQuadGrid({ radius: 12, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const plots = P.worldPlots(world);
assert.ok(plots.length > 0, '地块数 ' + plots.length);
for (const p of plots) {
  assert.ok(p.cells.length >= 3);
  assert.ok(p.cells.every((id) => world.top(world.cells[id]) === p.top && !world.topIsBuilt(world.cells[id])));
  assert.ok(area(p.inner) < area(p.outer), '草面内缩');
  assert.equal(p.holeInner.length, p.holes.length);
  assert.ok(p.area > 0);
  assert.ok(Math.abs(p.curbW - curb) < 1e-12);
}
// 盖楼会把格子从地块里剔掉
const big = plots.reduce((a, b) => (a.cells.length > b.cells.length ? a : b));
const victim = world.cells[big.cells[0]]; world.setSolid(victim, world.top(victim), true);
const after = P.worldPlots(world).flatMap((p) => p.cells);
assert.ok(!after.includes(victim.id), '房顶格不再算草地'); world.setSolid(victim, world.top(victim) - 1, false);

// ④ 显示层：每块 = 草面 + 路缘两张网格，外描线 + 暗缝两组线
const scene = new THREE.Scene(), layer = FACTORIES.grassplot({ scene, world, levelHeight: 0.5 });
layer.refresh(world);
assert.equal(layer.count, P.worldPlots(world).length);
assert.ok(scene.getObjectByName('lines-grassplot').children.length >= layer.count * 2 + 2);
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`✓ grassplot：3×3→1 环，环形→2 环，路缘 ${curb.toFixed(3)} 格，World 地块 ${plots.length}（最大 ${big.cells.length} 格）`);
