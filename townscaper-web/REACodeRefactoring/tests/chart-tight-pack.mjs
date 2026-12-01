// r57 F 组：engine/spritepack.js 缺口——「填充率 < 0.5、未接 View」。
// 紧打包 tightChartPack（最小外接矩形转正 + 保守栅格足迹 + 单侧膨胀 + 位图左下优先）：
// ① uv-bake 典型页（混合网格 radius 6）与四边形网格页填充 ≥ 0.5、0 重叠；同片间空隙下胜过径向版；
// ② 片间空隙（几何精确）：不同片之间切比雪夫距离 ≥ gap·cell；接 bakeChartPage 后重心像素不被别片覆写；
// ③ 与 radialChartPack 同口径：UV 全在 [0,1]；确定性；参数校验；旋转卡壳转正；
// ④ 能力 asset.uv-tight-pack + 工厂 uvtightbake 已注册，实验页接入。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { buildMixedGrid, buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { MeshWriter } = await import('../src/core/meshwriter.js');
const { buildTerrain } = await import('../src/terrain/terrainmesh.js');
const { weldSoup, buildCharts, radialChartPack, countChartOverlaps } = await import('../src/core/uv-charts.js');
const { bakeChartPage } = await import('../src/core/uv-bake.js');
const { tightChartPack, minAreaRectAngle } = await import('../src/core/chart-tight-pack.js');

const page = (grid) => { decorateCells(grid); const world = new World(grid); generateTerrain(world, { seed: 5 }); const w = new MeshWriter(); buildTerrain(w, world, { L: 0.5, shape: shapeTerrain(world) }); const mesh = weldSoup(w.pos); return { mesh, ...buildCharts(mesh, { maxAngle: 40 }) }; };
const { mesh, charts, owner: chartOf } = page(buildMixedGrid({ radius: 6, seed: 3 }));
const area = charts.reduce((s, c) => s + c.area, 0);

// ① 填充率
const tight = tightChartPack(charts);
assert.equal(countChartOverlaps(tight), 0, '0 重叠');
assert.ok(tight.fill >= 0.5, '典型页填充 ≥ 0.5：' + tight.fill.toFixed(3));
const a2 = (t) => Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])) / 2;
const used = tight._placedTris.reduce((s, { t }) => s + a2(t), 0), uvArea = charts.reduce((s, c) => s + c.triangles.reduce((u, t) => u + a2(c.uv.get(t)), 0), 0);
assert.ok(Math.abs(used - uvArea) < 1e-6 * uvArea && uvArea <= area + 1e-9, '转正 / 旋转保 UV 面积');
const oldDefault = radialChartPack(charts, { cell: 0.1, gap: 1, footprint: 'raster' });
assert.ok(tight.fill > oldDefault.fill * 1.7, `比旧默认径向页紧：${oldDefault.fill.toFixed(3)} → ${tight.fill.toFixed(3)}`);
// 同片间空隙（cell .1：径向 gap 1 两侧膨胀 = 片间空 2 格 = 紧打包 gap 2）
const t10 = tightChartPack(charts, { cell: 0.1, gap: 2 });
assert.equal(countChartOverlaps(t10), 0);
assert.ok(t10.fill > oldDefault.fill, `同空隙紧打包胜径向 ${t10.fill.toFixed(3)} > ${oldDefault.fill.toFixed(3)}`);
assert.ok(tightChartPack(charts, { cell: 0.1, gap: 1 }).fill > t10.fill, 'gap 越小越紧');
// 第二个典型网格：四边形网格
const q = page(buildQuadGrid({ radius: 5, seed: 3 })), tq = tightChartPack(q.charts);
assert.equal(countChartOverlaps(tq), 0); assert.ok(tq.fill >= 0.5, '四边形网格页填充 ≥ 0.5：' + tq.fill.toFixed(3));

// ② 片间空隙（几何精确）：任一片的三角按切比雪夫距离 d = gap·cell 外扩（⊕ 正方形）后，与别片的三角都不相交
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const v of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], v) <= 0) lo.pop(); lo.push(v); }
  for (let i = p.length - 1; i >= 0; i--) { const v = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], v) <= 0) up.pop(); up.push(v); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function convexOverlap(A, B, eps = 1e-9) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], nx = -(q[1] - p[1]), ny = q[0] - p[0], l = Math.hypot(nx, ny); if (!l) continue;
    const pa = A.map((v) => (v[0] * nx + v[1] * ny) / l), pb = B.map((v) => (v[0] * nx + v[1] * ny) / l);
    if (Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)) <= eps) return false;
  }
  return true;
}
function gapViolations(pack, d) {
  const T = pack._placedTris, box = T.map(({ t }) => [Math.min(...t.map((p) => p[0])), Math.min(...t.map((p) => p[1])), Math.max(...t.map((p) => p[0])), Math.max(...t.map((p) => p[1]))]);
  const idx = [...T.keys()].sort((a, b) => box[a][0] - box[b][0]); let bad = 0;
  for (let ii = 0; ii < idx.length; ii++) {
    const i = idx[ii], grown = hull(T[i].t.flatMap(([x, y]) => [[x - d, y - d], [x + d, y - d], [x + d, y + d], [x - d, y + d]]));
    for (let jj = ii + 1; jj < idx.length; jj++) {
      const j = idx[jj]; if (box[j][0] >= box[i][2] + d) break;
      if (T[i].chart === T[j].chart || box[i][3] + d <= box[j][1] || box[j][3] <= box[i][1] - d) continue;
      if (convexOverlap(grown, T[j].t)) bad++;
    }
  }
  return bad;
}
assert.equal(gapViolations(tight, 0.08 * (1 - 1e-6)), 0, '片间切比雪夫空隙 ≥ gap·cell = 0.08');
assert.ok(gapViolations(tight, 0.12) > 0, '空隙确实是紧的（不是靠留大空白凑出来的）');
// 接 bakeChartPage：重心像素归本片
const texels = Math.ceil(tight.bounds.side * 40);   // 0.08 世界单位 ≈ 3.2 px
const bake = bakeChartPage(mesh, tight, { texels, gutter: 1, key: 'tight' });
let n = 0, own = 0;
for (let t = 0; t < mesh.triangles.length; t++) {
  const u = tight.uv(t); for (const [a, b] of u) assert.ok(a >= -1e-9 && a <= 1 + 1e-9 && b >= -1e-9 && b <= 1 + 1e-9, 'UV 在 [0,1]');
  const cx = (u[0][0] + u[1][0] + u[2][0]) / 3 * (texels - 1) + 0.5, cy = (u[0][1] + u[1][1] + u[2][1]) / 3 * (texels - 1) + 0.5, o = bake.owner[Math.floor(cy) * texels + Math.floor(cx)];
  n++; if (o >= 0 && chartOf[o] === chartOf[t]) own++;
}
assert.ok(own / n > 0.97, `重心像素归本片 ${own}/${n}`);
assert.ok(bake.texelFill > 0.35, '像素覆盖率 ' + bake.texelFill.toFixed(3));

// ③ 口径 / 确定性 / 校验
assert.deepEqual(tightChartPack(q.charts).placements, tq.placements, '确定性');
assert.ok(tight.placements.every((p) => p.rotation >= 0 && p.rotation < 4 && p.cells >= p.core && p.core > 0));
assert.throws(() => tightChartPack([]), RangeError);
assert.throws(() => tightChartPack(charts, { gap: 1.5 }), RangeError);
assert.throws(() => tightChartPack(charts, { order: 'x' }), RangeError);
// 旋转卡壳：斜 30° 的 2×0.5 矩形 → 对齐角 ≡ 30°（mod 90°）
const th = Math.PI / 6, R = (x, y) => [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];
const ang = minAreaRectAngle([R(0, 0), R(2, 0), R(2, 0.5), R(0, 0.5)]);
assert.ok(Math.abs(((ang - th) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2)) < 1e-9 || Math.abs((((ang - th) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) - Math.PI / 2) < 1e-9, '对齐角 ' + ang);
// 斜放单片：转正后足迹显著变小
const quad = [R(0, 0), R(2, 0), R(2, 0.5), R(0, 0.5)], chart = { id: 0, area: 1, triangles: [0, 1], uv: new Map([[0, [quad[0], quad[1], quad[2]]], [1, [quad[0], quad[2], quad[3]]]]) };
assert.ok(tightChartPack([chart], { cell: 0.1, gap: 0 }).placements[0].cells < tightChartPack([chart], { cell: 0.1, gap: 0, align: false }).placements[0].cells * 0.8, '最小外接矩形转正');
assert.equal(tightChartPack([chart], { cell: 0.1, gap: 0 }).placements[0].cells, 100, '转正后 2×0.5 正好 20×5 格');

// ④ 能力 + 工厂 + 页面
const { CAPS } = await import('../src/capabilities/r57-partial.js');
const cap = CAPS.find((c) => c.meta.id === 'asset.uv-tight-pack');
assert.ok(cap && cap.meta.layer3d === 'uvtightbake');
const { FACTORIES } = await import('../src/capabilities/r57-partial-layers.js');
assert.equal(typeof FACTORIES.uvtightbake, 'function');
const html = readFileSync(join(root, 'chart-tight-pack.html'), 'utf8');
assert.ok(html.includes('pipeline.html') && html.includes('tightChartPack') && html.includes('bakeChartPage'));
console.log('chart-tight-pack ok', { fill: +tight.fill.toFixed(3), quad: +tq.fill.toFixed(3), sameGap: +t10.fill.toFixed(3), radialOld: +oldDefault.fill.toFixed(3), texelFill: +bake.texelFill.toFixed(3) });
