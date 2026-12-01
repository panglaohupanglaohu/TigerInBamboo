// grassedge：草卡"朝背景投一条射线"取对比度的描边（1590674061092212738 草边对比场；转向不抖）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const G = await import('../src/core/grassedge.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');

const grid = decorateCells(buildQuadGrid({ radius: 12, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const L = 0.5;

// ① 对比场：直接吃共享 World；场值有限、界外 inside=false
const field = G.buildContrastField(world, grid, { res: 96, levelHeight: L });
const land = world.cells.filter((c) => world.top(c) > 0);
assert.ok(land.length > 20);
assert.ok(land.every((c) => Number.isFinite(field.sample(c.cx, c.cz))));
assert.equal(field.inside(1e4, 1e4), false);

// ② 沿边撒卡：每张卡所在格顶层 > 0、不在房顶上、卡高 = 顶层 × L；朝向贴着边切线（±0.3rad）
const cards = G.scatterEdgeCards(world, grid, { levelHeight: L });
assert.ok(cards.length > 30, '草卡 ' + cards.length);
for (const c of cards) {
  const cell = world.cells[c.cell];
  assert.ok(world.top(cell) > 0 && !world.topIsBuilt(cell));
  assert.equal(c.y, world.top(cell) * L);
}
assert.equal(G.scatterEdgeCards(world, grid, { levelHeight: L }).length, cards.length, '同种子可复现');
assert.ok(G.scatterEdgeCards(world, grid, { maxCards: 10 }).length < cards.length);

// ③ 强度：0..1；俯视（elevation→π/2）时退后距离→0、强度→0
const s = G.cardStrengths(cards, field, { x: 1, z: 0 });
assert.ok(s.every((v) => v >= 0 && v <= 1));
assert.ok(s.some((v) => v > 0.08), '至少有草被描');
const top = G.cardStrengths(cards, field, { x: 1, z: 0 }, { elevation: Math.PI / 2 - 1e-4 });
assert.ok(Math.max(...top) < 0.05, '正上方看几乎没有描边');

// ④ 不抖：连续场的转向抖动低于二值遮挡判定（原 audit 的核心结论）
const a = G.audit({ field, cards: cards.slice(0, 400), town: world, grid, azimuths: 16, heightScale: L });
assert.ok(a.jitterField < a.jitterOcclusion || a.flipField < a.flipOcclusion, `field 抖动 ${a.jitterField.toFixed(3)} / occ ${a.jitterOcclusion.toFixed(3)}`);
assert.ok(a.flipField <= a.flipOcclusion, `逐叶翻转 ${a.flipField.toFixed(3)} ≤ ${a.flipOcclusion.toFixed(3)}`);

// ⑤ 第 58 批：原实验页的完整撒卡 = R grass-cards.placeCards（沿边 + 灌木 + 面内矮草），房顶不长
//    补前 scatterEdgeCards 只有沿边卡：面内 0、灌木 0
const full = G.scatterGrassCards(world, grid, { levelHeight: L });
const { placeCards, edgeInfo } = await import('../src/core/grass-cards.js');
assert.deepEqual(full.cards, placeCards(world, grid, { seed: 1590674, perEdge: 5, perInner: 3, levelHeight: L }).cards.filter((c) => !world.topIsBuilt(world.cells[c.cell])));
assert.ok(full.stats.inner > 50 && full.stats.shrub > 200, `面内 ${full.stats.inner}、灌木 ${full.stats.shrub}`);
assert.ok(cards.every((c) => !c.kind), '旧沿边卡没有 kind（补前口径）');
const info = edgeInfo(world, grid);
assert.ok(full.cards.filter((c) => !info.get(c.cell).edge).every((c) => c.h <= 0.34 * 0.62 * 1.3 + 1e-9), '面内卡是矮草');
assert.equal(G.scatterGrassCards(world, grid, { maxCards: 7 }).cards.length, 7);
// 描边笔触常数 = 原页 drawCards
assert.deepEqual([G.outlineStroke(0.02).on, G.outlineStroke(0.5).sides, G.outlineStroke(0.6).sides], [false, false, true]);
assert.ok(Math.abs(G.outlineStroke(1).alpha - 0.92) < 1e-9 && Math.abs(G.outlineStroke(0.2).thickPx - 0.98) < 1e-9);
// 相机：cam 指向相机（背景点在远处），俯角来自真实俯仰
const cv = G.cameraForCards([-1, -1, -1]);
assert.ok(cv.cam.x > 0.7 && cv.cam.z > 0.7 && Math.abs(cv.elevation - Math.asin(1 / Math.sqrt(3))) < 1e-9);
const wa = G.worldGrassAudit(world, { maxCards: 600, azimuths: 12 });
assert.ok(wa.audit.flipField <= wa.audit.flipOcclusion && wa.stats.inner > 0);

// ⑥ 显示层：卡 / 描边条 / 侧边三套实例；强度按真实相机算，转相机后描边更新，俯视几乎不描，开关可关
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
camera.position.set(20, 14, 20); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
const host = { scene, world, camera, levelHeight: L };
const layer = FACTORIES.grassedge(host);
layer.refresh(world);
const [mesh, band, side] = scene.getObjectByName('lines-grassedge').children;
assert.equal(mesh.count, layer.count); assert.equal(band.count, layer.count); assert.equal(side.count, 2 * layer.count);
assert.equal(layer.count, full.stats.cards, '三维层用完整撒卡');
const d = new THREE.Vector3(); camera.getWorldDirection(d);
const want = G.cameraForCards(d);
assert.deepEqual([...layer.strengths], [...G.cardStrengths(layer.cards, layer.field, want.cam, { elevation: want.elevation })], '强度 = 真实相机朝向 + 俯角');
assert.equal(layer.stats.inked, [...layer.strengths].filter((v) => v > 0.03).length);
assert.ok(layer.stats.inked > 100 && layer.stats.sided > 0, `描边 ${layer.stats.inked}，侧边 ${layer.stats.sided}`);
const b0 = band.instanceMatrix.array.slice(), inked0 = layer.stats.inked;
camera.position.set(-20, 14, -20); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); layer.update(0.016);
assert.ok(band.instanceMatrix.array.some((v, i) => v !== b0[i]), '转向后描边更新');
camera.position.set(0.01, 40, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); layer.update(0.016);
assert.ok(layer.stats.inked < inked0 * 0.2, `俯视描边 ${layer.stats.inked} ≪ 斜视 ${inked0}（补前固定俯角 0.62 不变）`);
layer.setOutline(false); assert.equal(layer.stats.inked, 0);
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`  完整撒卡 ${full.stats.cards}（沿边 ${full.stats.edge} / 面内 ${full.stats.inner} / 灌木 ${full.stats.shrub}；补前沿边 ${cards.length}），三维描边 ${inked0} / 侧边 → 俯视 ≪`);
console.log(`✓ grassedge：草卡 ${cards.length}，描到 ${(a.coveredFrac * 100).toFixed(0)}%，抖动 field ${a.jitterField.toFixed(3)} vs occ ${a.jitterOcclusion.toFixed(3)}，翻转 ${a.flipField.toFixed(3)} vs ${a.flipOcclusion.toFixed(3)}`);
