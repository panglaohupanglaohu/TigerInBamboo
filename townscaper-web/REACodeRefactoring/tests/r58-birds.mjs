// 第 58 批 c2：原版 birds.js（1244892370392489989 "Better Birdies: More bird shaped / Only has outlines when sitting /
// Shuffle about more / Has reflections / Flowier flight"）→ R src/life/birds.js（view.js 已用；第 58 批补
// ridgeGeometryFromWorld 与能力 effects.birds + 显示层 birds）。
import { loadThree, testWorld, fakeHost } from './r57-build-helpers.mjs';
import { orig, ORIG, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const THREE = await loadThree();
const R = await import('../src/life/birds.js');
const O = await orig('birds');
const { buildQuadGrid } = await import(ORIG + '/quadgrid.js');
const { Town, decorateCells, buildCellIndex: oIndex } = await import(ORIG + '/town.js');
const { World } = await import('../src/core/world.js');
const { buildCellIndex } = await import('../src/core/spatial.js');
const { generateDemo } = await import('../src/world/townDemo.js');
const D = await orig('demo');

// 同一座原版首屏小镇（原版网格 + 原版 demo）：R World vs 原版 Town
const grid = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }));
const world = generateDemo(new World(grid), 20261031, 0);
const town = D.generateDemo(new Town(grid), 20261031, 0);
const geo = R.ridgeGeometryFromWorld(world, { levelHeight: 0.5 });
ok(geo.getAttribute('position').count > 0, '屋顶几何有顶点');
const water = { value: new THREE.Color('#8fd0d0') };
const mk = (M, t, idx) => new M.Birds({ town: t, grid, index: idx, levelHeight: 0.5, water, seed: 7 });
const rb = mk(R, world, buildCellIndex(grid)), ob = mk(O, town, oIndex(grid));
rb.refresh(geo); ob.refresh(geo);
const P = (b) => b.perches.map((p) => ({ x: p.x, y: p.y, z: p.z, dir: p.dir, cell: p.cell.id, peak: p.peak }));
sameAsOriginal(P(rb), P(ob), 'refresh 栖位一致');
ok(rb.perches.length > 20, '栖位数 ' + rb.perches.length);
eq(rb.birds.length, Math.min(96, Math.round(rb.perches.length * 0.75) + 8), '鸟数 = min(96, 0.75·栖位+8)');
const S = (b) => b.birds.map((x) => [x.state, +x.pos.x.toFixed(9), +x.pos.y.toFixed(9), +x.pos.z.toFixed(9), +x.yaw.toFixed(9)]);
sameAsOriginal(S(rb), S(ob), '初始鸟群一致');
const seen = new Set();
for (let f = 0; f < 1200; f++) { rb.update(1 / 30); ob.update(1 / 30); for (const b of rb.birds) seen.add(b.state); }
sameAsOriginal(S(rb), S(ob), '40 秒后鸟群逐只一致');
sameAsOriginal(Array.from(rb.sit.instanceMatrix.array.slice(0, rb.sit.count * 16)), Array.from(ob.sit.instanceMatrix.array.slice(0, ob.sit.count * 16)), '停鸟实例矩阵一致');
sameAsOriginal(rb.stats, ob.stats, 'stats 一致');
ok(['sit', 'takeoff', 'fly', 'land'].every((s) => seen.has(s)), '状态机走遍 sit/takeoff/fly/land: ' + [...seen]);
ok(rb.fly.castShadow === false && rb.sit.castShadow === true, '飞鸟不投影、停鸟投影');
eq(rb.reflection.scale.y, -1, '倒影沿水面镜像');
// 停着的鸟都在屋脊上（栖位 y ≥ 1.5 层高）
ok(rb.birds.filter((b) => b.state === 'sit').every((b) => b.pos.y >= 0.75 - 1e-6), '停鸟在 1.5 层以上');
// R 差异：岩石台地顶不当屋顶（原版只判 top≥2）
const w = testWorld();
const rock = w.grid.cells.filter((c) => w.top(c) >= 2 && !w.topIsBuilt(c));
ok(rock.length > 0, '测试岛有岩石台地');
const gw = R.ridgeGeometryFromWorld(w);
const rw = new R.Birds({ town: w, grid: w.grid, index: buildCellIndex(w.grid), levelHeight: 0.5, water });
// 给岩石格也造屋顶几何，验证 R 的 isRoofCell 把它们排除
const fake = { grid: w.grid, top: (c) => w.top(c), topIsBuilt: () => true };
rw.refresh(R.ridgeGeometryFromWorld(fake));
const rockIds = new Set(rock.map((c) => c.id));
ok(rw.perches.length > 0 && rw.perches.every((p) => !rockIds.has(p.cell.id)), '岩石台地上没有栖位');
// 显示层工厂
const { FACTORIES } = await import('../src/capabilities/r58-c2-layers.js');
const host = await fakeHost(w);
const layer = FACTORIES.birds(host);
layer.refresh(w);
for (let i = 0; i < 60; i++) layer.update(1 / 30);
ok(layer.count > 0, '显示层 birds 有鸟: ' + layer.count);
let meshes = 0; host.scene.traverse((o) => { if (o.isInstancedMesh && o.count > 0) meshes++; });
ok(meshes >= 2, '场景里有实例化鸟网格');
layer.dispose();
let left = 0; host.scene.traverse((o) => { if (o.isInstancedMesh) left++; });
eq(left, 0, 'dispose 移除');
geo.dispose(); gw.dispose();
done('r58-birds');
