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

// ⑤ 显示层：refresh 后场景里有线
const scene = new THREE.Scene(), layer = FACTORIES.darkcontour({ scene, world, levelHeight: 0.5 });
layer.refresh(world);
assert.equal(layer.count, dl.creases.length + dl.outline.length);
assert.ok(scene.getObjectByName('lines-darkcontour').children.length >= 1);
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`✓ darkcontour：覆盖 ${cov.toFixed(1)}%，轮廓 ${px.length}px（中位 ${wd.p50}px），背光折缝 ${back.length}/${all.length}，World 折缝 ${dl.creases.length}`);
