// r408 探针（只读）：量 `BattleNavigation.stairAt` 在「同格多条梯 / 高落差梯」上的空间不连续。
// 背景：r407 houses 族复判发现「梯脚交界瞬沉 -0.3197 / 12 帧」（house-fire-slope-browser 读数），
// 归因为 stairAt 的两条规则：① 同格多条梯取 **最大踏面**；② 梯脚最后一阶到平地是**跳变**（最后一级踏面 > base）。
// 本探针不修代码，只把两件事量成数字：每个格内相邻采样点的最大高差、梯脚最后一阶相对 base 的落差。
// 用法：node tools/probe-stair-seam-r408.mjs [--json]
import { World } from '../tests/fixtures/g5-battle.mjs';
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells, buildCellIndex } = await import('../src/core/spatial.js');
const { generateBadNorth } = await import('../src/badnorth/island.js');
const { BattleNavigation, STAIR_STEP_DEPTH, STAIR_STEPS_PER_LEVEL } = await import('../src/world/battle-navigation.js');
const L = .5;

function pointInCell(c, x, z) {
  let inside = false;
  for (let i = 0, j = c.n - 1; i < c.n; j = i++) {
    const a = c.pts[i], b = c.pts[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function scan(kind, seed, tag) {
  const grid = (kind === 'mixed' ? buildMixedGrid : buildQuadGrid)({ radius: kind === 'mixed' ? 9 : 8, seed });
  decorateCells(grid);
  const world = new World(grid);
  generateBadNorth(world, seed, { caves: 3 });
  const index = buildCellIndex(grid);
  const nav = new BattleNavigation(world, index, { levelHeight: L }); nav.refresh();
  const multi = new Map();
  for (const s of nav.stairs) multi.set(s.low.id, (multi.get(s.low.id) || 0) + 1);
  let multiCells = 0, highRise = 0, maxSeam = 0, seamSum = 0, seamN = 0;
  let maxPair = 0, maxPairAt = null;
  const seamByRise = new Map();
  for (const [id, k] of multi) {
    if (k > 1) multiCells++;
    const node = nav.graph.nodes[nav.graph.at(world.cells[id], world.top(world.cells[id]))];
    if (!node) continue;
    const c = world.cells[id], base = node.floor * L;
    // ① 梯脚：沿每条梯的法线（墙 → 格心）逐点走，记录最后一阶踏面与 base 的差
    for (const s of nav.stairByLow.get(id) || []) {
      const rise = s.rise || 1;
      const p = c.pts[s.edge], q = c.pts[(s.edge + 1) % c.n], ux = q.x - p.x, uz = q.z - p.z, len = Math.hypot(ux, uz);
      if (len < .2) continue;
      let vx = -uz / len, vz = ux / len; const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
      if ((c.cx - mx) * vx + (c.cz - mz) * vz < 0) { vx = -vx; vz = -vz; }
      if (rise >= 2) highRise++;
      let last = null;
      for (let d = 0; d < rise * STAIR_STEPS_PER_LEVEL * STAIR_STEP_DEPTH - 1e-9; d += .004) {
        const t = nav.stairAt(mx + vx * d, mz + vz * d, node);
        if (t) last = t.tread;
      }
      if (last != null) {
        const seam = last - base; seamSum += seam; seamN++; maxSeam = Math.max(maxSeam, seam);
        const key = rise; const rec = seamByRise.get(key) || { n: 0, max: 0 }; rec.n++; rec.max = Math.max(rec.max, seam); seamByRise.set(key, rec);
      }
    }
    // ② 格内最大相邻高差（0.01 网格，四邻）
    if (k > 1) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const pt of c.pts) { x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x); z0 = Math.min(z0, pt.z); z1 = Math.max(z1, pt.z); }
      const step = .01, H = new Map();
      for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) {
        if (!pointInCell(c, x, z)) continue;
        H.set(x.toFixed(3) + ',' + z.toFixed(3), nav.surfaceHeight(x, z, node));
      }
      for (const [key, h] of H) {
        const [xs, zs] = key.split(',');
        for (const [dx, dz] of [[step, 0], [0, step]]) {
          const h2 = H.get((+xs + dx).toFixed(3) + ',' + (+zs + dz).toFixed(3));
          if (h2 == null) continue;
          const dh = Math.abs(h2 - h);
          if (dh > maxPair) { maxPair = dh; maxPairAt = { cell: id, stairs: k, x: +xs, z: +zs, from: +h.toFixed(4), to: +h2.toFixed(4) }; }
        }
      }
    }
  }
  return { tag, cells: world.cells.length, stairs: nav.stairs.length, multiCells, highRise,
    maxSeam: +maxSeam.toFixed(4), meanSeam: +(seamSum / Math.max(1, seamN)).toFixed(4), seamN,
    seamByRise: [...seamByRise].sort((a, b) => a[0] - b[0]).map(([rise, r]) => ({ rise, cells: r.n, maxSeam: +r.max.toFixed(4) })),
    maxPair: +maxPair.toFixed(4), maxPairAt };
}

const out = [scan('quad', 7, 'badnorth-quad-r8-s7'), scan('mixed', 9, 'badnorth-mixed-r9-s7'), scan('quad', 13, 'badnorth-quad-r8-s13')];
if (process.argv.includes('--json')) { console.log(JSON.stringify(out, null, 2)); }
else for (const r of out) {
  console.log(`${r.tag}: 格 ${r.cells} · 梯 ${r.stairs} · 同格多梯 ${r.multiCells} · rise≥2 梯 ${r.highRise}`);
  console.log(`  梯脚最后一阶相对 base：max ${r.maxSeam} · mean ${r.meanSeam} (${r.seamN} 条) · 分档 ${JSON.stringify(r.seamByRise)}`);
  console.log(`  格内相邻采样最大高差：${r.maxPair} @ ${JSON.stringify(r.maxPairAt)}`);
}
