// terrain-rim-bend.mjs —— 第 346 轮：核实 r343/r345 挂的「`terrain-strokes-c09.js:25` 用 `t.t[1], t.t[2]`
// 画沿口线，弯边拆扇后是两段半条边（疑似重复/缺口）」。
//
// 结论先写在判据里（口径 195：记录型 API 必须带几何身份）：
//   ① 弯边（有 M = 顶沿 B 样条中点）在 `tops` 里是**两条记录**，各 `t = [ctr, J, M]` / `[ctr, M, K]`，
//      取 `t[1], t[2]` 得到 J→M 与 M→K 两段半条边，合起来正好是**整条弯边**（在 M 处相接，无缺口）；
//   ② 直边只有一条记录 `[ctr, J, K]`，取到的是整条边 ⇒ 两种记录的 `t[1],t[2]` 语义统一，不存在位序错。
//   ③ 反过来，若强行把弯边当直线画（J→K），会与真实顶面轮廓差一个可量测的量（本测试同时量出这个量），
//      所以「改成整条边」才是错的。
// 本测试把这三条变成可复跑的结构判据，并顺手数重复段/缺口。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));

const { World } = await import('../src/core/world.js');
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { buildTerrain } = await import('../src/terrain/terrainmesh.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { MeshWriter } = await import('../src/core/meshwriter.js');
const TS = await import('../src/terrain/terrain-strokes-c09.js');

const L = 0.5, k3 = (p) => p.map((v) => Math.round(v * 1e4)).join(',');
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const len3 = (a, b) => d3(a, b);
const GRIDS = { quad: () => buildQuadGrid({ radius: 14, hexSize: 1 }), mixed: () => buildMixedGrid({ radius: 22, hexSize: 0.62 }) };
const out = {};

for (const kind of ['quad', 'mixed']) {
  const w = new World(decorateCells(GRIDS[kind]()));
  generateTerrain(w, { seed: 7 });
  const shape = shapeTerrain(w, {});
  w.terrainCollide = true;
  buildTerrain(new MeshWriter(), w, { L, shape });
  const surf = w.terrainSurface;
  const rim = TS.surfaceSegments(surf, { strata: false, verticals: false, rims: true });

  // ① 每个 tops 记录的沿口段就是 t[1] → t[2]，逐条比对（口径 195：位序固定，不许换成 id 推断）
  const norm = (p) => (p[0] < p[1] ? p.join('|') : p[1] + '|' + p[0]);
  const raw = surf.tops.map((t) => [t.t[1], t.t[2]]);
  const got = rim.map((s) => [k3(s[0]), k3(s[1])]);
  const gotSet = new Set(got.map(norm));
  // surfaceSegments 末尾会 dedupeSegments：重复只在「相邻两面同层台地共边」时出现，去重后条数会变少。
  const rawSet = new Set(raw.map((s) => norm([k3(s[0]), k3(s[1])])));
  assert.equal(rim.length, rawSet.size, `沿口段 = tops 记录去重后的集合（${rim.length} vs ${rawSet.size}）`);
  assert.equal(gotSet.size, got.length, `沿口线段必须互不重复（${got.length} 条 / ${gotSet.size} 个唯一端点对）`);
  for (const k of rawSet) assert.ok(gotSet.has(k), '每段沿口线必须来自 t[1]→t[2]');

  // ①b 去重掉的必须是「整条边」（共边），绝不能是半条边 —— 否则说明半条边被画了两遍
  const seen = new Map();
  for (const t of surf.tops) { const k = norm([k3(t.t[1]), k3(t.t[2])]); seen.set(k, (seen.get(k) || 0) + 1); }
  const dups = [...seen].filter(([, n]) => n > 1);
  let dupHalf = 0;
  for (const [k] of dups) {
    const recs = surf.tops.filter((t) => norm([k3(t.t[1]), k3(t.t[2])]) === k);
    const cells = new Set(recs.map((t) => t.cell));
    if (recs.length === 2 && cells.size === 1) dupHalf++;   // 同格同边重复 = 半条边画两遍
  }
  assert.equal(dupHalf, 0, `同一条边在同格内不许出两次（半条边重复 ${dupHalf} 处）`);

  // ② 按 (格, 边) 归组：弯边应被两段半条覆盖，直边一段覆盖整条
  const byEdge = new Map();
  for (const t of surf.tops) {
    const key = `${t.cell}:${t.edge}:${t.level}`;
    (byEdge.get(key) || byEdge.set(key, []).get(key)).push(t);
  }
  let bentEdges = 0, straightEdges = 0, gapWorst = 0, dupSegs = 0, offGeom = 0, chordDev = 0, chordDevAt = null;
  // 该格该层「实际发出的顶点」集合（顶面扇形 + 墙四角）—— 沿口线端点必须是其中之一，不许落在插值点上
  const emitted = new Map();
  const put = (cid, p) => { const s = emitted.get(cid) || emitted.set(cid, new Set()).get(cid); s.add(k3(p)); };
  for (const t of surf.tops) for (const p of t.t) put(t.cell, p);
  for (const q of surf.walls) for (const p of q.q) put(q.cell, p);
  for (const [key, recs] of byEdge) {
    const cid = Number(key.split(':')[0]);
    const segs = recs.map((t) => [t.t[1], t.t[2]]);
    const bent = recs.length === 2;
    if (bent) { bentEdges++; assert.ok(d3(segs[0][1], segs[1][0]) < 1e-9, `弯边 ${key} 的两段半条必须在 M 处相接（缺口 ${d3(segs[0][1], segs[1][0])}）`); }
    else straightEdges++;
    // 端点必须落在该格该层实际发出的顶点上
    for (const s of segs) for (const p of s) if (!emitted.get(cid).has(k3(p))) offGeom++;
    // 段长和 vs 端点直线距离：弯边必然 > 弦（这就是「按弯边画」与「按弦画」的差）
    const chain = segs.reduce((n, s) => n + len3(s[0], s[1]), 0);
    const endToEnd = bent ? len3(segs[0][0], segs[1][1]) : len3(segs[0][0], segs[0][1]);
    const dev = chain - endToEnd;
    if (dev > chordDev) { chordDev = dev; chordDevAt = key; }
    if (bent) gapWorst = Math.max(gapWorst, chain - (len3(segs[0][0], segs[0][1]) + len3(segs[1][0], segs[1][1])));
    // 重复：两段半条指向同一对点 = 白画一遍
    if (bent && norm([k3(segs[0][0]), k3(segs[0][1])]) === norm([k3(segs[1][0]), k3(segs[1][1])])) dupSegs++;
  }
  assert.equal(offGeom, 0, '沿口线端点必须落在该格该层实际发出的顶点上（不许落在插值点）');
  assert.equal(dupSegs, 0, '不许出现两条半条指向同一对点（重复段）');

  out[kind] = {
    tops: surf.tops.length, rimSegs: rim.length,
    bentEdges, straightEdges, halfEdges: bentEdges * 2 + straightEdges,
    gapWorst, dupSegs, offGeom,
    chordDev: +chordDev.toFixed(6), chordDevAt,
  };
  console.log(`  [${kind}] tops ${surf.tops.length} → 沿口 ${rim.length} 段 · 弯边 ${bentEdges}（各 2 段）· 直边 ${straightEdges}（各 1 段）· 缺口 ${gapWorst.toExponential(2)} · 重复 ${dupSegs} · 端点不在实际顶点 ${offGeom} · 弦-弯差 ${chordDev.toFixed(5)}`);
}

// ③ 两条地形都真含弯边（否则本测试没在测弯）
assert.ok(out.quad.bentEdges > 5 && out.mixed.bentEdges > 5, `两种网格都要有弯边（quad ${out.quad.bentEdges} / mixed ${out.mixed.bentEdges}）`);
// ④ 弯边的段长和确实大于端点直线距离（「按整条边画」会与真实轮廓差一个可量测的量）
assert.ok(out.quad.chordDev > 0.001 && out.mixed.chordDev > 0.001, `弯边弦差必须可量测（quad ${out.quad.chordDev} / mixed ${out.mixed.chordDev}）`);

console.log('terrain-rim-bend PASS', JSON.stringify(out));
