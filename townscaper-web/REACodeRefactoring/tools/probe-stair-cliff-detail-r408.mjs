// r408 探针②（只读）：把「格内相邻采样高差 > 半个踏面」的点逐条打成明细 —— 每个候选梯的 rise / d / k / tread，
// 用来看清 cliff 到底出在「同格多梯取最大」还是「侧向进入梯带（along 边缘）」。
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
// 逐梯明细（复刻 stairAt 的几何，但**不取 max**）
function detail(nav, node, x, z) {
  const base = node.floor * L, out = [];
  for (const s of nav.stairByLow.get(node.cell.id) ?? []) {
    const c = s.low, p = c.pts[s.edge], q = c.pts[(s.edge + 1) % c.n], ux = q.x - p.x, uz = q.z - p.z, len = Math.hypot(ux, uz);
    if (len < .2) continue;
    let vx = -uz / len, vz = ux / len; const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    if ((c.cx - mx) * vx + (c.cz - mz) * vz < 0) { vx = -vx; vz = -vz; }
    const rise = s.rise || 1, steps = rise * STAIR_STEPS_PER_LEVEL, width = Math.min(.36, len * .6);
    const d = (x - mx) * vx + (z - mz) * vz, along = Math.abs((x - mx) * ux / len + (z - mz) * uz / len);
    const inBand = d >= 0 && d < steps * STAIR_STEP_DEPTH && along <= width / 2;
    const k = Math.floor(d / STAIR_STEP_DEPTH);
    out.push({ rise, stepTo: `${s.low.id}>${s.high.id}`, d: +d.toFixed(3), along: +along.toFixed(3), halfW: +(width / 2).toFixed(3), k, inBand, tread: inBand ? +(base + rise * L * (steps - k) / steps).toFixed(3) : null });
  }
  return { base, cands: out };
}

for (const [kind, seed] of [['quad', 7], ['mixed', 9]]) {
  const grid = (kind === 'mixed' ? buildMixedGrid : buildQuadGrid)({ radius: kind === 'mixed' ? 9 : 8, seed });
  decorateCells(grid);
  const world = new World(grid); generateBadNorth(world, seed, { caves: 3 });
  const nav = new BattleNavigation(world, buildCellIndex(grid), { levelHeight: L }); nav.refresh();
  const multi = new Map();
  for (const s of nav.stairs) multi.set(s.low.id, (multi.get(s.low.id) || 0) + 1);
  console.log(`\n== ${kind} seed ${seed}：格 ${world.cells.length} · 梯 ${nav.stairs.length} · 同格多梯 ${[...multi.values()].filter((v) => v > 1).length}`);
  let shown = 0;
  for (const [id, k] of multi) {
    if (k < 2 || shown >= 3) continue;
    const c = world.cells[id], node = nav.graph.nodes[nav.graph.at(c, world.top(c))]; if (!node) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const pt of c.pts) { x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x); z0 = Math.min(z0, pt.z); z1 = Math.max(z1, pt.z); }
    const step = .01, H = new Map();
    for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) if (pointInCell(c, x, z)) H.set(x.toFixed(3) + ',' + z.toFixed(3), nav.surfaceHeight(x, z, node));
    let worst = { dh: 0 };
    for (const [key, h] of H) {
      const [xs, zs] = key.split(',');
      for (const [dx, dz] of [[step, 0], [0, step]]) {
        const k2 = (+xs + dx).toFixed(3) + ',' + (+zs + dz).toFixed(3), h2 = H.get(k2);
        if (h2 != null && Math.abs(h2 - h) > worst.dh) worst = { dh: Math.abs(h2 - h), a: [+xs, +zs, h], b: [+xs + dx, +zs + dz, h2] };
      }
    }
    if (worst.dh < .2) continue;
    shown++;
    console.log(`格 ${id}（${k} 条梯，cell 边长 ${Math.hypot(c.pts[1].x - c.pts[0].x, c.pts[1].z - c.pts[0].z).toFixed(3)}）最大高差 ${worst.dh.toFixed(3)} @ [${worst.a}]→[${worst.b}]`);
    console.log('  A:', JSON.stringify(detail(nav, node, worst.a[0], worst.a[1])));
    console.log('  B:', JSON.stringify(detail(nav, node, worst.b[0], worst.b[1])));
  }
}
