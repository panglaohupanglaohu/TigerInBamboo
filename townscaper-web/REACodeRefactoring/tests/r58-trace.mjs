// 第 58 批 c3：原版 REACode/src/trace.js → src/core/trace-runs.js 实跑对照（1384958097542819845 直线追踪）。
import assert from 'node:assert/strict';
import { buildQuadGrid } from '../src/core/grid.js';
import * as R from '../src/core/trace-runs.js';
import * as O from '../../REACode/src/trace.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
for (const seed of [1337, 7, 42]) {
  const grid = buildQuadGrid({ radius: 8, seed, relaxPasses: 30 });
  for (const opt of [{}, { minCos: 0.6, dirCos: 0.7, minLength: 3, limit: 240 }]) {
    const a = R.traceStraightRuns(grid, opt), b = O.traceStraightRuns(grid, opt);
    ok(a.runs.length === b.runs.length && a.runs.length > 0, `runs 数一致 seed ${seed}: ${a.runs.length}/${b.runs.length}`);
    assert.deepEqual(a.runs.map((r) => r.cells), b.runs.map((r) => r.cells)); n++;
    assert.deepEqual(a.stats, b.stats); n++;
    const ga = R.runGeometry(a, { minLength: 4 }), gb = O.runGeometry(b, { minLength: 4 });
    ok(ga.length === gb.length && ga.every((v, i) => v === gb[i]), 'runGeometry 逐值一致');
    for (const c of [0, 5, 17, grid.cells.length >> 1, grid.cells.length - 1]) {
      const ra = R.runAtCell(grid, c, opt), rb = O.runAtCell(grid, c, opt);
      assert.deepEqual(ra?.cells, rb?.cells); n++;
      assert.deepEqual(R.runThrough(a, c)?.cells, O.runThrough(b, c)?.cells); n++;
    }
  }
  // runForCell = 原版 scene.runForCell：外圈线优先，否则现场追踪并缓存
  const tr = R.traceStraightRuns(grid, { minCos: 0.6, dirCos: 0.7, minLength: 3, limit: 240 });
  const cache = new Map();
  const inner = grid.cells.findIndex((c) => !R.runThrough(tr, c.id));
  const r1 = R.runForCell(grid, tr, inner, { cache });
  ok(r1 && r1.cells.includes(inner) && cache.get(inner) === r1, '内部格现场追踪并缓存');
  ok(R.runForCell(grid, tr, inner, { cache }) === r1, '第二次取缓存');
  assert.deepEqual(r1.cells, O.runAtCell(grid, inner, { minCos: 0.6, dirCos: 0.7 }).cells); n++;
  const rim = tr.runs[0].cells[0];
  ok(R.runForCell(grid, tr, rim, { cache }) === R.runThrough(tr, rim), '外圈格直接用预追踪线');
}
console.log(`r58-trace: ${n} 项断言通过`);
