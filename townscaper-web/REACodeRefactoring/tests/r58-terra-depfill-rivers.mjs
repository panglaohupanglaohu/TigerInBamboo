// 第 58 批 terra · depfill（1447488323845509121 "Erosion valid terrain with no local minimums"）+ 河网联合重建
// （1769691526924292506 "collapsing them depth-first … the rest is collapsed breadth-first, making nice gentle slopes"、
// 1795831296952041691）。每一段断言都对应 GAP 里的一条缺口：缺口回来（不传选项 / 旧行为）就会失败。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const DG = await import('../src/terrain/depfill-grid.js');
const O = await import('../../REACode/src/depfill.js');
const { World, MAX_LEVEL } = await import('../src/core/world.js');
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { fillTerrainDepressions, liveLakes } = await import('../src/terrain/drainage.js');
const { rebuildRiverNetwork } = await import('../src/terrain/river-network.js');
const { riverCollapseStats } = await import('../src/terrain/river-collapse-c09.js');
const P = await import('../src/sphere/planet.js'), T = await import('../src/sphere/planet-town.js');
const out = {};
const NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/* ---- 1. 方格原规则：EPS 微坡链 / 8 邻湖 / 容差排水 / 侵蚀 ---- */
for (const seed of [7, 3, 11]) {
  const { H } = O.heights(seed), N = H.length, Fo = O.priorityFlood(H);
  const maxDiff = (F) => { let m = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) m = Math.max(m, Math.abs(F[y][x] - Fo[y][x])); return m; };
  // 无出水方向的湖格：被抬起、却没有一个严格更低的邻居（微坡缺失时整片湖面是死平的）
  const flatLake = (F) => { let k = 0; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (F[y][x] - H[y][x] > 4e-4 && !NB8.some(([dx, dy]) => F[y + dy][x + dx] < F[y][x])) k++; return k; };
  const Fd = DG.priorityFlood(H), Fn = DG.priorityFlood(H, { original: true });
  const before = { diff: maxDiff(Fd), flat: flatLake(Fd) }, after = { diff: maxDiff(Fn), flat: flatLake(Fn) };
  assert.ok(before.diff > 1e-4 && before.flat > 50, '默认口径确实缺微坡（基线）');
  assert.equal(after.diff, 0, '原版 EPS 微坡链逐值相等');
  assert.equal(after.flat, 0, '每个湖格都有唯一更低的出水方向');
  const strip = (ls) => ls.map((l) => [l.area, l.surf, l.deep, l.cx, l.cy]);
  assert.deepEqual(strip(DG.lakeClusters(H, Fn)), strip(O.lakeClusters(H, Fo)), '8 邻连通湖与原版逐项相等');
  const mo = O.measure(seed), mn = DG.measure(seed, { original: true });
  for (const k of ['raw', 'naive', 'flood']) {
    assert.equal(mn[k].minima, mo[k].minima); assert.equal(mn[k].drain.ok, mo[k].drain.ok); assert.equal(mn[k].land, mo[k].land);
    assert.deepEqual(mn[k].lift, mo[k].lift); assert.equal(mn[k].steps, mo[k].steps);
  }
  const e = DG.erodeGrid(H, { passes: 4 });
  assert.ok(e.lowered > 0 && e.volume > 0, '方格侵蚀真的削低了');
  assert.equal(e.minimaAfterFill, 0); assert.equal(DG.localMinima(e.F).length, 0, '侵蚀 + 原版填洼后零局部极小');
  assert.equal(O.drained(e.F).pct, 100, '原版排水判定 100%');
  out['grid' + seed] = { maxDiff: `${before.diff.toExponential(1)}→${after.diff}`, flatLakeCells: `${before.flat}→${after.flat}`, lakes: mn.lakes.length, erodeLowered: e.lowered };
}

/* ---- 2. World：湖水模式 + 河道重算 ---- */
const GRIDS = { quad: () => buildQuadGrid({ radius: 14, hexSize: 1 }), mixed: () => buildMixedGrid({ radius: 22, hexSize: 0.62 }) };
function downstreamOk(w, r, lakeOf) {
  let bad = 0;
  for (const c of w.cells) if (w.river[c.id]) {
    let a = c.id, k = 0;
    while (k++ < w.cells.length) {
      const p = r.parent[a]; if (p < 0) break;
      if (lakeOf && lakeOf[p] >= 0) break;
      if (w.ground(w.cells[p]) > w.ground(w.cells[a])) { bad++; break; }
      if (w.ground(w.cells[p]) === 0) break;
      a = p;
    }
  }
  return bad;
}
for (const kind of ['quad', 'mixed']) for (const seed of [7, 11]) {
  const mk = () => { const w = new World(decorateCells(GRIDS[kind]())); generateTerrain(w, { seed, basins: 1, rivers: 2 }); return w; };
  const w0 = mk(), stale = w0.river.slice();
  fillTerrainDepressions(w0, { lakes: 'water' });
  const w = mk(), r = fillTerrainDepressions(w, { lakes: 'water', rivers: 'replan', riverOptions: { threshold: 6 } });
  assert.ok(r.riverNetwork && r.riverNetwork.joint, '湖水模式下 replan 真的重算了河网');
  const rn = r.riverNetwork, lakeOf = w.lakes.lakeOf;
  assert.ok(rn.riverCells > 0);
  assert.equal(liveLakes(w).length, w.lakes.lakes.length, '重算河道后所有湖仍然 live（湖岸没被挖低）');
  for (const c of w.cells) if (lakeOf[c.id] >= 0) assert.equal(w.river[c.id], 0, '湖格不标河');
  assert.equal(downstreamOk(w, rn, lakeOf), 0, '河沿出口树到海/湖不爬升');
  const kept = stale.reduce((a, v, i) => a + (v && w0.river[i] ? 1 : 0), 0);
  out[`${kind}${seed}-lakeReplan`] = { lakes: w.lakes.lakes.length, riversBefore: `${kept}(旧河标原样留着)`, riversAfter: rn.riverCells, lakesLive: liveLakes(w).length };
}

/* ---- 3. 建筑 + 洞穴 + 湖 联合重建（平面 plan / 球面 collapse）---- */
function decorate(w, seed) {
  const land = w.cells.filter((c) => w.ground(c) >= 3);
  let built = 0, caves = 0;
  for (let i = 0; i < land.length; i += 9) { const c = land[i], g = w.ground(c); w.setSolid(c, g + 1, true); w.setSolid(c, g + 2, true); built += 2; }
  for (let i = 4; i < land.length; i += 13) { const c = land[i]; if (w.isBuilt(c, w.ground(c) + 1)) continue; w.setSolid(c, 1, false); caves++; }
  return { built, caves };
}
for (const kind of ['quad', 'mixed']) {
  const w = new World(decorateCells(GRIDS[kind]())); generateTerrain(w, { seed: 7, basins: 1, rivers: 2 });
  fillTerrainDepressions(w, { lakes: 'water' });
  const d = decorate(w, 7);
  const snap = JSON.stringify(w.snapshot());
  assert.throws(() => rebuildRiverNetwork(w), RangeError, '默认仍拒绝（旧行为保持）');
  assert.equal(JSON.stringify(w.snapshot()), snap);
  const r = rebuildRiverNetwork(w, { joint: true, threshold: 6 });
  assert.ok(r.builtPreserved && r.cavesPreserved, '建筑体素与洞腔一个不少');
  assert.ok(r.keptBuilt >= d.built && r.keptGaps >= d.caves);
  assert.ok(r.riverCells > 0, '带建筑/洞穴的 World 也重建出河网');
  assert.equal(r.lakesLive, r.lakesBefore, '湖仍 live');
  for (const c of w.cells) if (w.river[c.id]) assert.ok(!((w.solid[c.id] & ~w.rock[c.id])), '河不压在房子上');
  assert.equal(downstreamOk(w, r, w.lakes?.lakeOf), 0);
  assert.equal(r.floatingAdded, 0, '承托：重建后没有新增悬空体素（外挑 / 洞顶的旁托列被挖低时恢复原样）');
  out[kind + '-joint'] = { built: r.keptBuilt, caveGaps: r.keptGaps, river: `throw→${r.riverCells}`, changed: r.changed, lakes: `${r.lakesLive}/${r.lakesBefore}`, supportRestored: r.supportRestored };
}
{
  const planet = P.buildPlanet(P.buildSphere({ n: 2500, seed: 3 }), { L: 0.16 }), pw = T.planetWorld(planet);
  const d = decorate(pw, 3);
  assert.throws(() => rebuildRiverNetwork(pw), RangeError);
  const r = rebuildRiverNetwork(pw, { joint: true, method: 'collapse', collapse: { seed: 3, rivers: 16, run: 8 } });
  assert.ok(r.builtPreserved && r.cavesPreserved, '球面坍缩也不动建筑/洞穴');
  const st = riverCollapseStats(pw, r);
  assert.equal(st.riverUphill, 0); assert.equal(st.riverBroken, 0, '每条河都到海');
  assert.ok(st.longest >= 20 && st.confluences > 3, 'DFS 河道 wiggle 且有汇流');
  // 缓坡只统计参与坍缩的格之间的边（钉住的建筑/洞穴列保持原高，四周被 BFS 削低后自然成崖）
  let free = 0, steep = 0;
  for (const c of pw.cells) for (const o of c.edgeNeighbors) if (o > c.id && r.fixedCells[c.id] < 0 && r.fixedCells[o] < 0 && pw.ground(c) && pw.ground(pw.cells[o])) { free++; if (Math.abs(pw.ground(c) - pw.ground(pw.cells[o])) > 1) steep++; }
  assert.ok(steep / free < 0.1 && steep > 0, 'BFS 缓坡为主、偶有陡崖 ' + steep + '/' + free);
  out.sphereCollapse = { built: d.built, caves: d.caves, fixed: r.fixedCells.filter((v) => v >= 0).length, river: `throw→${st.riverCells}`, longest: st.longest, steepFree: +(steep / free).toFixed(3) };
}
console.log('r58-terra-depfill-rivers PASS', JSON.stringify(out));
