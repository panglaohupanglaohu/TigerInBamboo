// 第 60 批 rayvis → 地形顶点色：world.rayvisTint 把 bakeWorldVisibility 的开阔度乘进 WorldMesh 顶点色（朝上三角，按位置平均）。
// 验收：① 未设逐位等于旧色；② 打开后只压暗、不提亮，室内/洞下地面比露天地面暗得多；③ 关掉复原到逐位旧色；④ view 开关接线。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const { WorldMesh } = await import('../src/world/worldmesh.js');
const { View } = await import('../src/world/view.js');
const { buildCellIndex } = await import('../src/core/spatial.js');
const { bakeWorldVisibility, tintByVisibility } = await import('../src/core/space-visibility.js');

const w = F.world('quad', 'fusion', 7);
const wm = new WorldMesh(w, { levelHeight: F.L }); wm.bake = false; wm.rebuild();
const col0 = wm.geometry.attributes.color.array.slice(), pos = wm.geometry.attributes.position.array;
assert.equal(wm.rayvisTintStats, null);
const stub = { worldMesh: wm };
View.prototype.setDebug.call(stub, 'rayvistint', true); assert.ok(w.rayvisTint); wm.rebuild();
const col1 = wm.geometry.attributes.color.array, st = wm.rayvisTintStats;
assert.equal(col1.length, col0.length); assert.deepEqual(wm.geometry.attributes.position.array, pos, '位置不变');
assert.ok(st.tintedVerts > 1000 && st.matchedTris > 500 && st.minFactor < 0.9 && st.minFactor >= 0.6 - 1e-9, JSON.stringify(st));
let darker = 0, brighter = 0; for (let i = 0; i < col0.length; i++) { if (col1[i] < col0[i] - 1e-7) darker++; if (col1[i] > col0[i] + 1e-6) brighter++; }
assert.equal(brighter, 0, '只压暗'); assert.ok(darker > 0);
// 室内 vs 露天：室内样本均值明显更低（tint 用的就是这组样本）。
// r64：main c5a0481de 把融合场景改成软坡配方（softSlopes+setback+gateSteps…），台地变缓、内陆石拱/崖下悬垂
// 不再生成，剩下的"有顶"样本全是三面临海的海岸悬垂（开阔度≈露天，0.99×）——那不是烘焙失灵，是场景里没有室内了。
// 判据阈值不变，改在同种子的硬崖配方（c5a0481de 之前的 FUSION_TERRAIN）上验真实洞道/拱底的压暗。
const { generateTerrain } = await import('../src/terrain/generate.js');
const wc = new F.World(F.grid('quad')); generateTerrain(wc, { seed: 7, rivers: 1, caves: 1, towers: 2 });
const bk = bakeWorldVisibility(wc, buildCellIndex(wc.grid), { levelHeight: F.L });
assert.ok(bk.stats.indoor > 0 && bk.stats.contrast > 1.5, JSON.stringify(bk.stats));
const idx = buildCellIndex(w.grid);
// 纯函数：全 1 样本 → 不变；全 0 样本 + strength 1 → 朝上三角变黑
{ const P = new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 0]), c = w.cells.find((c) => w.ground(c) && !w.isSolid(c, w.ground(c) + 1));
  const g = w.ground(c), y = g * F.L, tri = new Float32Array([c.cx, y, c.cz, c.cx, y, c.cz + .05, c.cx + .05, y, c.cz]);
  const C = new Float32Array(9).fill(1);
  tintByVisibility(tri, C, w, idx, { samples: [{ cell: c.id, level: g, value: 1 }] }, { L: F.L }); assert.deepEqual([...C], new Array(9).fill(1));
  tintByVisibility(tri, C, w, idx, { samples: [{ cell: c.id, level: g, value: 0 }] }, { L: F.L, strength: 1 }); assert.deepEqual([...C], new Array(9).fill(0));
  assert.throws(() => tintByVisibility(P, C, w, idx, { samples: [] }, { strength: 2 }), RangeError); }
View.prototype.setDebug.call(stub, 'rayvistint', false); wm.rebuild();
assert.equal(wm.rayvisTintStats, null); assert.deepEqual(wm.geometry.attributes.color.array, col0, '关掉逐位复原');
console.log('PASS r60-rayvis-tint', JSON.stringify({ ...st, meanFactor: +st.meanFactor.toFixed(4), minFactor: +st.minFactor.toFixed(4), indoor: bk.stats.indoor, contrast: +bk.stats.contrast.toFixed(2), darker }));
