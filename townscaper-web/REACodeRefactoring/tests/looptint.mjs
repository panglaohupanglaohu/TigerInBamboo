// looptint：半边边界环逐环上色（1458921394855718917 / 1459169210752507904）——数颜色 = 数洞，合拢后换色。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const T = await import('../src/core/looptint.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');

// ① 原模块自检（经适配器跑在 R 的半边结构上）：χ、2 洞 3 环、合拢换色
const st = T.selfTest();
for (const r of st.rows) assert.ok(r.ok, r.name + '：' + r.got);
assert.ok(st.allOk);

// ② 色相跟着环的身份走：同一组顶点 → 同色；环间最小色相差 ≥ MIN_GAP
const holed = T.makePatch({ holes: [{ x: -2, y: -1.5, r: 1.2 }, { x: 2.2, y: 1.6, r: 1.1 }] });
const he = T.buildHalfEdge(holed.cells);
const t1 = T.tintLoops(he), t2 = T.tintLoops(he, t1);
assert.equal(t1.colors, 3, '3 环 3 色');
assert.ok(t1.minGap >= T.MIN_GAP, 'minGap ' + t1.minGap);
assert.equal(t2.kept, 3); assert.equal(t2.merged, 0);
assert.deepEqual(T.hueOfLoop([5, 1, 9]), T.hueOfLoop([9, 5, 1]), '顶点集合哈希与顺序无关');

// ③ 边表：边界与内部同宽（①：环上色不是描边）
const { edges } = T.tintEdges(he, (v) => holed.pos[v]);
assert.ok(edges.some((e) => e.kind === 'boundary') && edges.some((e) => e.kind === 'interior'));
assert.equal(new Set(edges.map((e) => e.w)).size, 1, '边界线不比内部线粗');
const s = T.tintStats(he);
assert.equal(s.boundaryLoops, 3); assert.ok(s.boundaryShare > 0 && s.boundaryShare < 1);

// ④ 生长时间线：最后补上缺口那一格让环数从 2 掉到 1（色数随之掉）
const full = T.makePatch({}).cells;
const hole = full.find((c) => Math.abs(c.pts[0].x + 0.5) < 0.6 && Math.abs(c.pts[0].y + 0.5) < 0.6) || full[Math.floor(full.length / 2)];
const seq = [...full.filter((c) => c !== hole), hole];
const tr = T.growthTrace(seq).slice(-2);
assert.deepEqual(tr.map((r) => r.loops), [2, 1], '补上中心格 → 2 环并成 1 环');
assert.deepEqual(tr.map((r) => r.colors), [2, 1]);

// ⑤ 共享 World：每条环都由边界半边组成；报告无拓扑错误
const grid = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const wt = T.worldLoopTint(world);
assert.ok(wt.report.ok && wt.report.ringsBroken === 0);
assert.equal(wt.loops.length, wt.report.boundaryLoops);
for (let i = 0; i < wt.loops.length; i++) assert.ok(wt.he.loopHalfEdges[wt.tint.loops[i].idx].every((h) => wt.he.hes[h].twin < 0));
assert.equal(wt.interior.length, wt.report.interiorEdges);
assert.equal(T.worldLoopTint(world, { pick: () => false }).loops.length, 0);
assert.deepEqual(T.hsvToRgb(0, 1, 1), [1, 0, 0]); assert.deepEqual(T.hsvToRgb(120, 1, 1), [0, 1, 0]);

// ⑥ 显示层：内部边 1 组 + 每环 1 组；第二次 refresh 沿用上一帧的身份（prev）
const scene = new THREE.Scene(), layer = FACTORIES.looptint({ scene, world, levelHeight: 0.5 });
layer.refresh(world);
assert.equal(layer.count, wt.loops.length);
assert.ok(scene.getObjectByName('lines-looptint').children.length >= wt.loops.length + 1);
layer.refresh(world); assert.equal(layer.count, wt.loops.length);
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`✓ looptint：selfTest 全过，3 环 minGap ${t1.minGap}°，合拢 ${tr[0].loops}→${tr[1].loops} 环，World ${wt.loops.length} 环 / 内部边 ${wt.interior.length}`);
