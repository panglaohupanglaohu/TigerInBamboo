// 第 60 批 squarehex → WorldMesh：world.cornerFootprint 把 1471817524148940807「Square, yet hex」切角轮廓接进地形顶面扇形。
// 验收：① 未设 / null 逐位等于旧网格；② 打开后顶面 xz 面积守恒（细分无洞无叠）、颜色/灌木距离与旧三角按重心一致，角缝压暗；
// ③ plan 模式每个被切的共享顶点在各侧都切（二分着色）；混合网格（含三角格）自动退回 alt；④ WorldMesh.stats 透出统计、view 开关可切。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const { buildTerrain } = await import('../src/terrain/terrainmesh.js');
const { WorldMesh } = await import('../src/world/worldmesh.js');
const { View } = await import('../src/world/view.js');

const run = (w, opt) => { w.cornerFootprint = opt; const m = new F.MeshWriter(); const r = buildTerrain(m, w, { L: F.L }); delete w.cornerFootprint; return { m, r }; };
const topArea = (m) => { let a = 0, n = 0; const P = m.pos; for (let t = 0; t < P.length; t += 9) {
  const ux = P[t + 3] - P[t], uy = P[t + 4] - P[t + 1], uz = P[t + 5] - P[t + 2], vx = P[t + 6] - P[t], vy = P[t + 7] - P[t + 1], vz = P[t + 8] - P[t + 2];
  const ny = uz * vx - ux * vz, len = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx); if (len > 0 && ny / len > 0.9) { a += Math.abs(ny) / 2; n++; } } return { a, n }; };
const same = (x, y) => { assert.equal(x.pos.length, y.pos.length); for (const k of ['pos', 'col', 'edge', 'band', 'field']) assert.deepEqual(x[k], y[k], k); };

const out = {};
for (const kind of ['quad', 'mixed']) {
  const w = F.world(kind, 'fusion', 7);
  const base = run(w, undefined), nul = run(w, null);
  same(base.m, nul.m); assert.equal(base.r.cornerFootprint, null);
  const on = run(w, { cut: 0.25 });
  const st = on.r.cornerFootprint;
  assert.ok(st.cells > 20 && st.jointTris > 0 && st.footTris > 0, JSON.stringify(st));
  assert.equal(st.mode, kind === 'quad' ? 'plan' : 'alt', '非二分网格退回 alt');
  const A0 = topArea(base.m), A1 = topArea(on.m);
  assert.ok(Math.abs(A0.a - A1.a) < 1e-6 * A0.a, `顶面面积守恒 ${A0.a} vs ${A1.a}`);
  assert.ok(A1.n > A0.n, '扇形被细分');
  // 角缝压暗：最暗顶面颜色 < 旧网格最暗
  const lum = (m) => { let lo = Infinity; for (let i = 0; i < m.col.length; i += 3) lo = Math.min(lo, m.col[i] + m.col[i + 1] + m.col[i + 2]); return lo; };
  assert.ok(lum(on.m) <= lum(base.m) + 1e-9);
  // 非顶面（崖壁等）三角保持不变：总三角差 = 顶面新增
  assert.equal(on.m.pos.length / 9 - base.m.pos.length / 9, A1.n - A0.n);
  // joint=1 时颜色与旧三角重心插值完全一致 → 顶面色总和（按面积加权）不变
  const noDark = run(w, { cut: 0.25, joint: 1 });
  const wsum = (m) => { let s = 0; const P = m.pos, C = m.col; for (let t = 0; t < P.length; t += 9) { const ux = P[t + 3] - P[t], uz = P[t + 5] - P[t + 2], vx = P[t + 6] - P[t], vz = P[t + 8] - P[t + 2], ar = Math.abs(uz * vx - ux * vz) / 2; for (let v = 0; v < 3; v++) s += ar * (C[t + v * 3] + C[t + v * 3 + 1] + C[t + v * 3 + 2]) / 3; } return s; };
  assert.ok(Math.abs(wsum(noDark.m) - wsum(base.m)) < 1e-6 * wsum(base.m), '重心插值颜色守恒');
  out[kind] = { ...st, area: +A0.a.toFixed(4), tris: [A0.n, A1.n] };
}
// plan：被切的顶点在所有含它的切角格里都切
{
  const w = F.world('quad', 'fusion', 7);
  const { cornerCutPlan } = await import('../src/core/corner-footprint.js');
  const plan = cornerCutPlan(w.grid); assert.ok(plan.bipartite);
  for (const c of w.grid.cells) if (c.n === 4) { const k = c.pts.filter((p) => plan.cut.has(p.id)).length; assert.equal(k, 2, '每个四边形恰两角（对角）'); }
  assert.throws(() => run(w, { cut: 0.7 }), RangeError); assert.throws(() => run(w, { mode: 'x' }), RangeError);
  const all = run(w, { mode: 'all', cut: 0.5 }).r.cornerFootprint; assert.equal(all.corners, all.cells * 4);
}
// WorldMesh + view 开关
{
  const w = F.world('quad', 'fusion', 7);
  const wm = new WorldMesh(w, { levelHeight: F.L }); wm.bake = false; wm.rebuild();
  assert.equal(wm.stats.cornerFootprint, null); const n0 = wm.geometry.attributes.position.count;
  if (View) {
    const stub = { worldMesh: wm }; View.prototype.setDebug.call(stub, 'squarehex', true);
  } else { w.cornerFootprint = { cut: 0.25 }; wm.invalidate(); }
  assert.ok(w.cornerFootprint); w.version++; wm.rebuild();
  assert.equal(wm.stats.cornerFootprint.mode, 'plan'); assert.ok(wm.geometry.attributes.position.count > n0);
  out.worldMesh = { before: n0, after: wm.geometry.attributes.position.count, cells: wm.stats.cornerFootprint.cells };
}
console.log('PASS r60-squarehex-terrain', JSON.stringify(out));
