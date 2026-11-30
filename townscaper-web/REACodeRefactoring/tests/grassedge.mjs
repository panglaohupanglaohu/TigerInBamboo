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

// ⑤ 显示层：InstancedMesh 一卡一实例，转相机后重着色
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
const layer = FACTORIES.grassedge({ scene, world, camera, levelHeight: L });
layer.refresh(world);
const mesh = scene.getObjectByName('lines-grassedge').children[0];
assert.equal(mesh.count, layer.count);
const c0 = mesh.instanceColor.array.slice();
camera.lookAt(0, 0, 1); camera.updateMatrixWorld(); layer.update(0.016);
assert.ok(mesh.instanceColor.array.some((v, i) => v !== c0[i]), '转向后颜色更新');
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`✓ grassedge：草卡 ${cards.length}，描到 ${(a.coveredFrac * 100).toFixed(0)}%，抖动 field ${a.jitterField.toFixed(3)} vs occ ${a.jitterOcclusion.toFixed(3)}，翻转 ${a.flipField.toFixed(3)} vs ${a.flipOcclusion.toFixed(3)}`);
