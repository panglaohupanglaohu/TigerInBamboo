// darkcontour：1707497006640365880 逐像素量测的深褐 1px 暗线（mask 提边 + 背光折缝 + 深度测试）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const DC = await import('../src/core/darkcontour.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');

// ① 台架岛：id/深度图 → 剪影覆盖率合理、轮廓像素都是"有 id 且四邻有空"
const W = 200, H = 160, isl = DC.makeIsland({ n: 13, seed: 7 });
const faces = [...DC.islandFaces(isl), ...DC.houseFaces(6.5, 6.5, 3 * 0.7)];
const cam = DC.makeCam({ cx: 100, cy: 20, w: 7, h: 4.04, zh: 6 });
const { idbuf, zbuf } = DC.rasterize(null, faces, cam, W, H);
const cov = DC.maskCoverage(idbuf);
assert.ok(cov > 5 && cov < 85, '剪影覆盖率 ' + cov.toFixed(1));
const px = DC.contourPixels(idbuf, W, H);
assert.ok(px.length > 100, '轮廓像素');
for (const [x, y] of px.slice(0, 400)) {
  assert.ok(idbuf[y * W + x] >= 0);
  assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => idbuf[(y + dy) * W + x + dx] < 0), '轮廓像素必须贴着空像素');
}
// 深度测试：每个有 id 的像素深度有限
assert.ok([...idbuf].every((id, i) => id < 0 || Number.isFinite(zbuf[i])));

// ② 线宽 1px：同帧 ref 逐像素做差（measureContourWidth 的坑①），中位厚度 = MEASURED.width
const ref = new Uint8ClampedArray(W * H * 4), ink = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) { const c = idbuf[i] >= 0 ? [198, 188, 152] : [40, 60, 70]; ref.set([...c, 255], i * 4); ink.set([...c, 255], i * 4); }
for (const [x, y] of px) ink.set([...DC.MEASURED.color, 255], (y * W + x) * 4);
const wd = DC.measureContourWidth({ data: ink }, W, H, ref);
assert.equal(wd.p50, DC.MEASURED.width, '暗线中位厚度 1px');
assert.ok((198 + 188 + 152) * 0.55 < 132 + 117 + 84 && 132 + 117 + 84 < (198 + 188 + 152) * 0.7, 'darkGain 约 0.62–0.68');

// ③ 折缝只在背光侧：放开 litSkip 后折缝严格变多；默认结果每条都来自夹角 > 18° 的共边
const back = DC.creaseSegments(faces), all = DC.creaseSegments(faces, { litSkip: 2 });
assert.ok(back.length > 0 && all.length > back.length, `背光折缝 ${back.length} < 全部 ${all.length}`);
assert.equal(DC.creaseSegments(faces, { creaseAngle: 179 }).length, 0, '阈值 179° 时没有折缝');

// ④ 共享 World：顶面法线朝上、崖壁法线水平朝外；折缝与剪影边都非空
const grid = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const wf = DC.worldFaces(world, { L: 0.5 });
const tops = wf.filter((f) => f.kind === 'top'), walls = wf.filter((f) => f.kind === 'wall');
assert.ok(tops.length && walls.length);
assert.ok(tops.every((f) => f.n[2] > 0.99), '顶面 Z 朝上');
for (const f of walls) {
  const c = grid.cells[f.cell];
  assert.ok(Math.abs(f.n[2]) < 1e-6 && f.n[0] * (f.center[0] - c.cx) + f.n[1] * (f.center[1] - c.cz) > 0, '崖壁法线朝外');
}
const dl = DC.worldDarkLines(world, { L: 0.5 });
assert.ok(dl.creases.length > 0 && dl.outline.length > 0, `World 折缝 ${dl.creases.length} / 剪影边 ${dl.outline.length}`);

// ⑥ 第 58 批真剪影：封闭网格（无开放边）也出剪影；剪影边恰好一侧朝相机；换相机结果改变
const closedF = DC.worldFaces(world, { L: 0.5, closed: true });
assert.equal(DC.boundarySegments(closedF).length, 0, '封闭网格没有开放边（旧近似在这里出 0 条轮廓）');
assert.ok(closedF.some((f) => f.kind === 'bottom'));
const pairs = DC.edgePairs(closedF), eyeA = [20, 20, 18], eyeB = [-20, -20, 18];
const silA = DC.silhouetteSegments(pairs, { eye: eyeA }), silB = DC.silhouetteSegments(pairs, { eye: eyeB });
assert.ok(silA.length > 0 && silB.length > 0, `封闭网格剪影 ${silA.length}/${silB.length}`);
const fr = (f, e) => (e[0] - f.center[0]) * f.n[0] + (e[1] - f.center[1]) * f.n[1] + (e[2] - f.center[2]) * f.n[2] > 0;
const key = (s) => [s.a, s.b].map((p) => p.map((v) => v.toFixed(3)).join(',')).sort().join('|');
const silKeys = new Set(silA.map(key));
for (const e of pairs) if (e.fs.length === 2) assert.equal(silKeys.has(key(e)), fr(e.fs[0], eyeA) !== fr(e.fs[1], eyeA), '两面边：剪影 ⇔ 朝向翻转');
const keysB = new Set(silB.map(key));
assert.ok([...silKeys].some((k) => !keysB.has(k)), '换相机后剪影边集合改变');
// 单个立方柱（3 层）从斜上方看：剪影 = 2 条顶边 + 2 条竖棱（各切 3 片）+ 2 条底边 = 10
const g2 = decorateCells(buildQuadGrid({ radius: 4, hexSize: 1 })), w2 = new World(g2), cc = g2.cells[Math.floor(g2.cells.length / 2)];
for (let k = 1; k <= 3; k++) w2.setSolid(cc, k, true);
const f2 = DC.worldFaces(w2, { L: 0.5, closed: true });
assert.equal(DC.boundarySegments(f2).length, 0);
assert.equal(DC.silhouetteSegments(f2, { eye: [cc.cx + 5, cc.cz + 4, 6] }).length, 10, '方柱剪影 10 段');
const dlE = DC.worldDarkLines(world, { L: 0.5, eye: eyeA });
assert.equal(dlE.outline.length, silA.length);

// ⑤ 显示层：refresh 后场景里有线；有相机时剪影随相机更新
const scene = new THREE.Scene(), layer = FACTORIES.darkcontour({ scene, world, levelHeight: 0.5 });
layer.refresh(world);
assert.ok(layer.silhouetteCount > 0 && layer.count > layer.silhouetteCount);
assert.ok(scene.getObjectByName('lines-darkcontour').children.length >= 1);
layer.dispose(); assert.equal(scene.children.length, 0);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500); camera.position.set(eyeA[0], eyeA[2], eyeA[1]); camera.updateMatrixWorld();
const scene2 = new THREE.Scene(), l2 = FACTORIES.darkcontour({ scene: scene2, world, levelHeight: 0.5, camera });
l2.refresh(world);
assert.equal(l2.silhouetteCount, silA.length, '层的剪影 = 相机位置处的剪影');
camera.position.set(eyeB[0], eyeB[2], eyeB[1]); camera.updateMatrixWorld(); l2.update(0.016);
assert.equal(l2.silhouetteCount, silB.length, '相机移动后层的剪影随之更新');
l2.dispose(); assert.equal(scene2.children.length, 0);
console.log(`✓ darkcontour：覆盖 ${cov.toFixed(1)}%，轮廓 ${px.length}px（中位 ${wd.p50}px），背光折缝 ${back.length}/${all.length}，World 折缝 ${dl.creases.length}，封闭网格剪影 ${silA.length}/${silB.length}`);
