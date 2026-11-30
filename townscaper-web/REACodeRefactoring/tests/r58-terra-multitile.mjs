// 第 58 批 terra · multitile（793545297376972801「I got multi tiles and voxel AO working」）
// 缺口：multitileIntoWorld 默认 world.reset() 清场、无视可编辑范围、压在已有建筑上；未登记能力。
// 补后：multitileIntoWorldLocal 只改占地 + 平台、遵守 allowed、跳过建筑 / 河 / 海、删悬空；build.multitile-tower 能力 run→verify。
import assert from 'node:assert/strict';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { solveMultitile } from '../src/build/multitile-wfc.js';
import { multitileIntoWorld, multitileIntoWorldLocal, multitileFootprint } from '../src/build/multitile-world.js';
import { verifyCandidate } from '../src/capabilities/verify.js';
import { runPlan } from '../src/capabilities/registry.js';
const grid = decorateCells(buildQuadGrid({ radius: 28, hexSize: 1 }));
const base = new World(grid); generateTerrain(base, { seed: 3 });
let b = 0; for (const c of grid.cells) { const t = base.top(c); if (t >= 1 && t <= 2 && c.id % 37 === 0 && b < 25) { base.setSolid(c, t + 1, true); base.setSolid(c, t + 2, true); b++; } }
const fresh = () => { const w = new World(grid); w.restore(base.snapshot()); return w; };
const index = { cellAt: (x, z) => { let best = null, bd = .6; for (const c of grid.cells) { const d = Math.hypot(c.cx - x, c.cz - z); if (d < bd) { bd = d; best = c; } } return best; } };
// 锚：陆地上一格，占地里含一栋已有小楼
const builtCell = grid.cells.find((c) => base.isBuilt(c, base.top(c)) && grid.cells.filter((o) => Math.hypot(o.cx - c.cx, o.cz - c.cz) < 3 && base.ground(o) >= 1).length > 20);
const anchor = builtCell;   // 占地正中压着一栋已有小楼
const res = solveMultitile({ size: [5, 6, 5], seed: 3 }); assert.ok(res.ok);
// 可编辑范围：锚周围半径 2.2 的格，再锁掉 x<锚 的一半
const allowed = new Uint8Array(grid.cells.length); for (const c of grid.cells) if (Math.hypot(c.cx - anchor.cx, c.cz - anchor.cz) < 3.4 && c.cx >= anchor.cx - .1) allowed[c.id] = 1;
const failsOf = (v) => v.checks.filter((c) => c.status === 'fail').map((c) => c.id);
const rows = {};
{ // 补前 A：旧默认（清场）
  const w = fresh(), before = fresh(); const r = multitileIntoWorld(res, w, index, { center: { x: anchor.cx, z: anchor.cz } });
  const v = verifyCandidate(before, w, { allowed, touchesBuilt: true });
  rows.oldReset = { changedCells: v.changedCells.length, outside: v.checks[0].value, builtLost: v.checks[1].value, fails: failsOf(v) };
  assert.ok(failsOf(v).includes('bounds') && failsOf(v).includes('built'), '旧路径清场：越界 + 删建筑');
}
{ // 补前 B：旧 clear:false —— 仍无视 allowed、压在建筑格上
  const w = fresh(), before = fresh(); multitileIntoWorld(res, w, index, { center: { x: anchor.cx, z: anchor.cz }, clear: false });
  const v = verifyCandidate(before, w, { allowed, touchesBuilt: false });
  rows.oldNoClear = { changedCells: v.changedCells.length, outside: v.checks[0].value, builtTouched: v.checks[1].value, floating: v.checks[2].value, fails: failsOf(v) };
  assert.ok(v.checks[0].value > 0 && v.checks[1].value > 0, '旧路径写进锁定格、压在已有建筑上');
}
{ // 补后
  const w = fresh(), before = fresh(); const r = multitileIntoWorldLocal(res, w, anchor, { allowed });
  const v = verifyCandidate(before, w, { allowed, touchesBuilt: false });
  rows.local = { changedCells: v.changedCells.length, outside: v.checks[0].value, builtTouched: v.checks[1].value, floating: v.checks[2].value, voxels: r.voxels, pruned: r.pruned, skip: r.skip, status: v.status };
  assert.equal(v.checks[0].value, 0); assert.equal(v.checks[1].value, 0); assert.equal(v.checks[2].value, 0);
  assert.notEqual(v.status, 'fail'); assert.ok(r.voxels > 10, '确实落了楼'); assert.ok(r.skip.locked > 0 && r.skip.built > 0, '锁定列 / 建筑列被跳过');
  // 全锁：一格不动
  const z = fresh(); const r0 = multitileIntoWorldLocal(res, z, anchor, { allowed: new Uint8Array(grid.cells.length) });
  assert.equal(r0.voxels, 0); assert.deepEqual([...z.solid], [...before.solid]);
  // 不限范围：整块占地
  const u = fresh(), ru = multitileIntoWorldLocal(res, u, anchor); assert.ok(multitileFootprint(u, anchor, 5, 5).length >= 22, "松弛网格上同格去重后仍覆盖绝大部分占地");
  const vu = verifyCandidate(before, u, {}); assert.equal(vu.checks[2].value, 0); assert.equal(vu.checks[1].value, 0);
  rows.unrestricted = { voxels: ru.voxels, pruned: ru.pruned, skip: ru.skip, status: vu.status };
}
{ // 能力 run → verify
  const w = fresh(), before = fresh(); const [rep] = runPlan(w, [{ id: 'build.multitile-tower' }]);
  assert.equal(rep.status, 'applied'); const v = verifyCandidate(before, w, { touchesBuilt: true }); assert.notEqual(v.status, 'fail');
  rows.capability = { status: rep.status, verify: v.status, changed: v.changedCells.length };
}
console.log(JSON.stringify(rows, null, 1));
console.log('PASS r58-terra-multitile');
