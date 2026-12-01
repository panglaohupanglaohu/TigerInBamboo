// r408 · 828984794407170048（逐人脚下高度）的接缝门禁：`stairAt` 的**侧沿**不许在一格之内掉/跳一整级。
//
// 背景（r407 留的缺口）：`house-fire-slope-browser` 里 `梯脚交界瞬沉 -0.3197 / 12 帧`。
// r408 探针把根因量清了 —— 不是「同格多梯取最大」的锅，是 `along > width/2` 这条**侧沿硬边**：
// 单位贴着墙从梯子侧面走过去时，脚高在 1 cm 内从 base 跳到整级踏面（quad s7 实测 1.0 = 一整层，
// mixed s9 实测 0.5），Battle 的缓动追不上 ⇒ err = y - footHeight 负数若干帧（读成「瞬沉」）。
//
// 修法：带宽外一个踏面进深内把踏面线性收到 base（只改高度场，不改画出来的台阶盒子、不改 nav graph）。
// 本测试锁三件事：
//   ① 格内 1 cm 相邻采样的脚高差 < 半层（0.25）—— 一整层的硬边必须消失；
//   ② 侧沿外 1 cm 与带内 1 cm 的差 ≤ 一个收角斜率（0.10），且 along = 带宽 + 一个踏面进深 时正好落回 base；
//   ③ 带内取值一字未改：同一格的踏面仍随 d 单调下降、至少三级（回归 `unit-foot-stairs` 的口径）。
import assert from 'node:assert/strict';
import { World } from './fixtures/g5-battle.mjs';
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells, buildCellIndex } = await import('../src/core/spatial.js');
const { generateBadNorth } = await import('../src/badnorth/island.js');
const { BattleNavigation, STAIR_STEP_DEPTH, STAIR_STEPS_PER_LEVEL } = await import('../src/world/battle-navigation.js');

const L = .5, SEAM = STAIR_STEP_DEPTH;
function pointInCell(c, x, z) {
  let inside = false;
  for (let i = 0, j = c.n - 1; i < c.n; j = i++) {
    const a = c.pts[i], b = c.pts[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
const frame = (s, c) => {   // 与 stairAt 同一套锚点（梯带的墙中点 + 法线 + 沿墙方向）
  const p = c.pts[s.edge], q = c.pts[(s.edge + 1) % c.n], ux = q.x - p.x, uz = q.z - p.z, len = Math.hypot(ux, uz);
  let vx = -uz / len, vz = ux / len; const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
  if ((c.cx - mx) * vx + (c.cz - mz) * vz < 0) { vx = -vx; vz = -vz; }
  return { mx, mz, ux, uz, len, vx, vz, width: Math.min(.36, len * .6), steps: (s.rise || 1) * STAIR_STEPS_PER_LEVEL, rise: s.rise || 1 };
};

const report = {};
for (const [kind, seed] of [['quad', 7], ['mixed', 9], ['quad', 13]]) {
  const tag = `${kind}-s${seed}`;
  const grid = (kind === 'mixed' ? buildMixedGrid : buildQuadGrid)({ radius: kind === 'mixed' ? 9 : 8, seed });
  decorateCells(grid);
  const world = new World(grid); generateBadNorth(world, seed, { caves: 3 });
  const nav = new BattleNavigation(world, buildCellIndex(grid), { levelHeight: L }); nav.refresh();
  const perCell = new Map();
  for (const s of nav.stairs) perCell.set(s.low.id, (perCell.get(s.low.id) || 0) + 1);
  let maxPair = 0, maxPairAt = null, cellsScanned = 0, seamChecked = 0, maxSeamDelta = 0, taperZero = 0;
  for (const [id, k] of perCell) {
    const c = world.cells[id], node = nav.graph.nodes[nav.graph.at(c, world.top(c))];
    if (!node) continue;
    const base = node.floor * L;
    // ① 全格 1 cm 网格（多梯格全扫；单梯格只扫前 40 个，够覆盖形制且省时）
    if (k > 1 || cellsScanned < 40) {
      cellsScanned++;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const pt of c.pts) { x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x); z0 = Math.min(z0, pt.z); z1 = Math.max(z1, pt.z); }
      const step = .01, H = new Map();
      for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) if (pointInCell(c, x, z)) H.set(x.toFixed(3) + ',' + z.toFixed(3), nav.surfaceHeight(x, z, node));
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
    // ② 侧沿：带内 1 cm vs 带外 1 cm；再往外一个踏面进深必须正好落回 base。
    //    只在**单梯格**上锁精确值 —— 多梯格取 max，同一点可能被另一条梯的带子接管（那不是侧沿的事，
    //    由 ① 的 1 cm 网格门禁兜）。
    if (k !== 1) continue;
    for (const s of nav.stairByLow.get(id) || []) {
      const f = frame(s, c);
      const dMid = Math.min(f.steps * SEAM * .5, .16), half = f.width / 2, tang = { x: f.ux / f.len, z: f.uz / f.len };
      const at = (along) => nav.surfaceHeight(f.mx + f.vx * dMid + tang.x * along, f.mz + f.vz * dMid + tang.z * along, node);
      const inside = at(half - .01), outside = at(half + .01), far = at(half + SEAM);
      assert.ok(Math.abs(inside - outside) <= .10, `${tag} 格 ${id}：侧沿 2 cm 内跳 ${(inside - outside).toFixed(4)}（带内 ${inside.toFixed(3)} / 带外 ${outside.toFixed(3)}）`);
      maxSeamDelta = Math.max(maxSeamDelta, Math.abs(inside - outside));
      assert.ok(far <= outside + 1e-9, `${tag} 格 ${id}：收角应向外单调收到 base（带外 ${outside.toFixed(3)} → 带外一踏面 ${far.toFixed(3)}）`);
      assert.ok(Math.abs(far - base) < 1e-3, `${tag} 格 ${id}：带宽 + 一个踏面进深处应正好落回 base（实测 ${far.toFixed(4)} vs ${base}）`);
      taperZero++;
      seamChecked++;
      // ③ 带内：沿法线走一遍仍单调下降且至少三级不同踏面（收角不许改带内取值）
      const ys = [];
      for (let d = .01; d < f.steps * SEAM; d += .01) ys.push(nav.surfaceHeight(f.mx + f.vx * d, f.mz + f.vz * d, node));
      for (let i = 1; i < ys.length; i++) assert.ok(ys[i] <= ys[i - 1] + 1e-9, `${tag} 格 ${id}：带内踏面应随 d 单调下降（${ys[i - 1]} → ${ys[i]}）`);
      assert.ok(new Set(ys.map((y) => y.toFixed(3))).size >= Math.min(3, f.steps), `${tag} 格 ${id}：带内至少 ${Math.min(3, f.steps)} 级不同踏面`);
    }
  }
  assert.ok(maxPair < .25, `${tag}：格内 1 cm 相邻脚高差应 < 半层（实测 ${maxPair.toFixed(4)} @ ${JSON.stringify(maxPairAt)}）`);
  report[tag] = { cells: cellsScanned, stairs: nav.stairs.length, seamChecked, taperZero, maxPair: +maxPair.toFixed(4), maxSeamDelta: +maxSeamDelta.toFixed(4), maxPairAt };
}
console.log('PASS 楼梯侧沿不再在一格内跳整级（1cm 网格 < 半层）、带宽外一个踏面进深落回 base、带内踏面单调不变', JSON.stringify(report));
