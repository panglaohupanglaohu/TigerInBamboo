// rimline：高台外沿的白色 lip 描线（1022855252574437376 / 1410697531424714752 / 877995885250138119）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const R = await import('../src/core/rimline.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');

// ① 单块 3×3 台：只有外圈 12 条 lip，且无向串环后是 1 条闭环（坑：有向串 45 段串不上 37 段）
const plate = R.makeIsland(5, (x, y) => (x >= 1 && x <= 3 && y >= 1 && y <= 3 ? 2 : 0));
const { segs } = R.lipSegments(plate);
assert.equal(segs.length, 12, '3×3 台外沿 12 段');
const loops = R.chainLoops(segs);
assert.equal(loops.length, 1); assert.ok(loops[0].closed, '无向串环闭合');
// 两级台：低台被高台盖住的那几条边不算 lip（邻居不低）
const step = R.makeIsland(6, (x, y) => (x >= 1 && x <= 4 && y >= 1 && y <= 4 ? (x >= 2 && x <= 3 && y >= 2 && y <= 3 ? 3 : 1) : 0));
const ls = R.chainLoops(R.lipSegments(step).segs);
assert.equal(ls.length, 2, '两级台两条环');
assert.deepEqual(ls.map((l) => l.h).sort(), [1, 3]);
assert.ok(ls.every((l) => l.closed));

// ② Chaikin 每轮点数翻倍、折角被抹掉但离原线不远（圆角半径 ≈ MEASURED.cornerR 量级）
const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
const s1 = R.chaikin(sq, true), s2 = R.chaikin(s1, true);
assert.equal(s1.length, 8); assert.equal(s2.length, 16);
const dev = R.maxDeviation(s2, sq);
// maxDeviation 量到对方折线顶点：多轮平滑后点越来越贴近上一轮
assert.ok(dev > 0 && R.maxDeviation(s2, s1) < dev, '平滑偏离 ' + dev.toFixed(2));
assert.ok(Math.min(...s2.map(([x, y]) => Math.hypot(x, y))) > 1, '折角被切掉');
assert.ok(R.MEASURED.width >= 1 && R.MEASURED.width <= 3, '线宽 1–3px');

// ③ 共享 World：lip 段的归属格顶层严格高于对面格；环在海岸上闭合
const grid = decorateCells(buildQuadGrid({ radius: 12, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const wsegs = R.worldLipSegments(world);
assert.ok(wsegs.length > 0);
for (const s of wsegs) {
  const c = world.cells[s.cell], nid = c.edgeNeighbors[s.dir];
  assert.ok(world.top(c) > (nid >= 0 ? world.top(world.cells[nid]) : 0), 'lip ⇔ 对面更低');
  assert.equal(s.drop, world.top(c) - (nid >= 0 ? world.top(world.cells[nid]) : 0));
}
const wl = R.worldRimLoops(world, { L: 0.5 });
const closed = wl.filter((l) => l.closed).length;
assert.ok(wl.length > 0 && closed > 0, `World 环 ${closed}/${wl.length}`);
// 多级地形里同层 lip 会在更高的格墙前断开（开链是对的）；压成单层后海岸线必须全部闭合
const flat = R.worldRimLoops(world, { topOf: (c) => (world.top(c) > 0 ? 1 : 0) });
const fc = flat.filter((l) => l.closed).length;
assert.ok(flat.length > 0 && fc / flat.length >= 0.9, `单层海岸闭环 ${fc}/${flat.length}`);
for (const l of wl) assert.equal(l.y, l.h * 0.5);
// 平滑轮数 = MEASURED.smooth：闭环点数 = 原段数 × 2^iters（inset 0：鞍点角拆点会多出点）
const raw = R.chainLoops(wsegs).find((l) => l.closed);
const sm = R.worldRimLoops(world, { iters: 1, inset: 0 }).find((l) => l.closed && l.h === raw.h && l.pts.length === (raw.pts.length - 1) * 2);
assert.ok(sm, '一轮 Chaikin 点数翻倍');

// ⑤ 第 58 批几何内收（837027901853810688 "往陆地内收 <1px"）：线点落在顶层 ≥ h 的格内、离 lip 约 inset
const inCellT = (x, z, c) => { let r = false; for (let i = 0, j = c.pts.length - 1; i < c.pts.length; j = i++) { const a = c.pts[i], b = c.pts[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) r = !r; } return r; };
const dSeg = (x, z, q) => { const ex = q.x1 - q.x0, ez = q.y1 - q.y0, t = Math.max(0, Math.min(1, ((x - q.x0) * ex + (z - q.y0) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - q.x0 - t * ex, z - q.y0 - t * ez); };
const rimAudit = (loops) => {
  let n = 0, inside = 0, onLip = 0, sum = 0;
  for (const l of loops) for (const [x, z] of l.pts) {
    n++;
    const c = world.cells.find((cc) => inCellT(x, z, cc));
    if (c && world.top(c) >= l.h) inside++;
    const d = Math.min(...wsegs.filter((q) => q.h === l.h).map((q) => dSeg(x, z, q)));
    if (d < 1e-9) onLip++; sum += d;
  }
  return { n, inside: inside / n, onLip, mean: sum / n };
};
const I = R.MEASURED.insetCell;
assert.ok(I > 0 && I < 0.05, 'inset = 0.6px ÷ 30px/格');
const before = rimAudit(R.worldRimLoops(world, { inset: 0 })), after = rimAudit(R.worldRimLoops(world));
assert.ok(before.onLip > 0 && before.inside < 0.8, `inset 0（旧近似）：线压在 lip 上 ${before.onLip} 点、落在高格内 ${(before.inside * 100).toFixed(0)}%`);
assert.equal(after.onLip, 0, '内收后没有点压在 lip 上');
assert.ok(after.inside >= 0.98, `内收后落在顶层 ≥ h 格内 ${(after.inside * 100).toFixed(1)}%`);
// Chaikin 之前（iters 0）每个内收点都严格落在高格内、不压 lip；离 lip 的中位距离 ≈ inset
const raw0 = rimAudit(R.worldRimLoops(world, { iters: 0 }));
assert.equal(raw0.inside, 1, '内收折线点全部在高格内');
assert.equal(raw0.onLip, 0);
const d0 = R.worldRimLoops(world, { iters: 0 }).flatMap((l) => l.pts.map(([x, z]) => Math.min(...wsegs.filter((q) => q.h === l.h).map((q) => dSeg(x, z, q))))).sort((a, b) => a - b);
assert.ok(Math.abs(d0[d0.length >> 1] - I) < 0.25 * I, `内收中位距离 ${d0[d0.length >> 1].toFixed(4)} ≈ ${I}`);
assert.ok(Math.abs(after.mean - I) < I, `平均离 lip ${after.mean.toFixed(4)} ≈ inset ${I}`);

// ④ 显示层：一条环一组线段
const scene = new THREE.Scene(), layer = FACTORIES.rimline({ scene, world, levelHeight: 0.5 });
layer.refresh(world);
assert.equal(layer.count, wl.length);
assert.ok(scene.getObjectByName('lines-rimline').children.length >= 1);
const rimMats = scene.getObjectByName('lines-rimline').children.map((o) => o.material.uniforms.uBias.value);
assert.ok(rimMats.every((b) => b === 0), '几何内收后不再靠深度偏移');
layer.dispose(); assert.equal(scene.children.length, 0);
const legacy = FACTORIES.rimline({ scene, world, levelHeight: 0.5, rimInset: 0 }); legacy.refresh(world);
assert.ok(scene.getObjectByName('lines-rimline').children.every((o) => o.material.uniforms.uBias.value === 0.0004), '可选：inset 0 → 旧的深度偏移');
legacy.dispose();
console.log(`✓ rimline：内收前 lip 上 ${before.onLip} 点 / 高格内 ${(before.inside * 100).toFixed(0)}% → 内收后 ${after.onLip} / ${(after.inside * 100).toFixed(1)}%；台面 12 段→1 环，两级台 2 环，平滑偏离 ${dev.toFixed(2)}，World lip ${wsegs.length} 段 → ${wl.length} 环（闭合 ${closed}）`);
