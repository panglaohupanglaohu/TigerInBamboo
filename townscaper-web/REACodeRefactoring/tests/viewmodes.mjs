// viewmodes：四档调试视图 albedo / shaded / light / aomesh（1298689301488775169）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const V = await import('../src/core/viewmodes.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');
const gray = (c) => c[0] === c[1] && c[1] === c[2];

// ① 塔台：顶点 AO 必须给出面内梯度（悬挑下的墙比塔顶暗）——第一版面级 AO 量出 flatB=0
const tower = V.buildTower();
const has = new Set(tower.map((v) => `${v.x},${v.y},${v.z}`));
const dirs = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]];
let graded = 0, faces = 0;
for (const v of tower) for (const [n, d1, d2] of dirs) {
  if (has.has(`${v.x + n[0]},${v.y + n[1]},${v.z + n[2]}`)) continue;
  const ao = V.cornerAO(tower, v, n, d1, d2); faces++;
  assert.ok(ao.every((k) => k >= 0.25 && k <= 1));
  if (Math.max(...ao) - Math.min(...ao) > 0.02) graded++;
}
assert.ok(graded > faces * 0.05, `有梯度的面 ${graded}/${faces}`);

// ② 四档上色规则
const base = V.PALETTE.left, n = [0, -1, 0];
assert.deepEqual(V.toneFor('albedo')(base, n, 0.3), base, 'albedo 不乘光不乘 AO');
assert.ok(gray(V.toneFor('light')(base, n, 0.7)) && gray(V.toneFor('aomesh')(base, n, 0.7)));
assert.ok(V.toneFor('aomesh')(base, n, 1)[0] <= Math.round(255 * 0.86), 'aomesh 压到 0.10–0.86，留出网格线对比');
assert.ok(V.toneFor('shaded')(base, LIGHTn(), 1)[0] > V.toneFor('shaded')(base, n, 1)[0], '朝光面更亮');
function LIGHTn() { const l = Math.hypot(V.LIGHT.x, V.LIGHT.y, V.LIGHT.z); return [V.LIGHT.x / l, V.LIGHT.y / l, V.LIGHT.z / l]; }

// ③ 共享 World 外露壳：侧面贴着空邻格、顶面上方空；墙根比墙顶暗
const grid = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const col = world.cells.find((c) => world.top(c) > 0 && c.n === 4);
for (let lv = world.top(col) + 1; lv <= world.top(col) + 3; lv++) world.setSolid(col, lv, true);
const shell = V.worldShellFaces(world, { L: 0.5 });
assert.ok(shell.length > 0);
for (const f of shell) {
  const c = world.cells[f.cell];
  assert.ok(world.isSolid(c, f.lv));
  if (!f.side) assert.ok(!world.isSolid(c, f.lv + 1), '顶面上方必须空');
  assert.equal(f.ao.length, f.pts.length);
}
const wall = shell.find((f) => f.cell === col.id && f.side && f.lv > 1);
assert.ok(wall.ao[0] < wall.ao[3], '墙根（下两角）比墙顶暗');
// 每档颜色：albedo 面内零梯度；aomesh/light 灰度；shaded 墙根暗
for (const f of shell.slice(0, 500)) {
  const a = V.worldFaceColors(f, 'albedo');
  assert.ok(a.every((c) => c.join() === a[0].join()), 'albedo 面内零梯度');
  assert.ok(V.worldFaceColors(f, 'aomesh').every(gray));
}
const sh = V.worldFaceColors(wall, 'shaded');
assert.ok(sh[0][0] < sh[3][0]);
const roof = shell.find((f) => f.cell === col.id && !f.side);
assert.deepEqual(roof.base, V.PALETTE.roof, '建筑顶 = 屋顶色');

// ④ 显示层：一面一组顶点色，setMode 切档；aomesh 档显示网格线
const scene = new THREE.Scene(), layer = FACTORIES.viewmodes({ scene, world, levelHeight: 0.5 });
layer.refresh(world);
assert.equal(layer.count, shell.length);
const [mesh, wire] = scene.getObjectByName('lines-viewmodes').children;
const before = mesh.geometry.getAttribute('color').array.slice();
assert.equal(layer.mode, 'aomesh'); assert.ok(wire.visible);
layer.setMode('albedo');
assert.equal(layer.mode, 'albedo'); assert.equal(wire.visible, false);
assert.ok(mesh.geometry.getAttribute('color').array.some((v, i) => v !== before[i]), '切档后重新上色');
layer.setMode('bogus'); assert.equal(layer.mode, 'albedo');
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`✓ viewmodes：塔台梯度面 ${graded}/${faces}，World 外露面 ${shell.length}，墙根 AO ${wall.ao[0].toFixed(2)} < ${wall.ao[3].toFixed(2)}`);
