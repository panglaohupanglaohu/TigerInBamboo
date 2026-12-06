// nav-walk-graph.mjs — 917405214638006273 "a heuristic for deliberately generating navigable levels"
// 片子：灰模上叠一层「每格一个点 + 黄线连邻格」的可走图，塔身上有竖着的连线（跨台阶的那几根）；
//       岛一代代重新生成，每次都能从沙滩走遍所有台地。
// 验收：四边网格多个 seed 的岛，从沙滩出发的最短路树覆盖所有 top>=2 的可走格（没有够不着的台地）；
//       削台账（world.bnNavFix）自洽：passes<=6、lowered 等于**启发式自己**削低的 fill 次数（按调用方归因，
//       生成期地形下调不计）、每次只削一道崖（2 层）。
// 附记（本轮实测，写进 next 的缺口）：三角网格下岛的半径口径不匹配——R=5.4 把 radius 6 的网格铺满，
//       整片没有 0 层海格，既无沙滩也无岸格，启发式只能空转（passes=0）。这里把它当断言固定下来，别再假装验过。
import assert from 'node:assert/strict';
import { buildQuadGrid, buildMixedGrid } from '../src/core/grid.js';
import { World } from '../src/core/world.js';
import { generateBadNorth } from '../src/badnorth/island.js';
import { buildNav } from '../src/world/navgraph.js';

// 归因：取栈里**最内层**的 src 帧（跳过 tests/ 与 tools/）——「这次下调是谁做的」。
const ROOT = '/REACodeRefactoring/';
function callerFile() {
  const stack = String(new Error().stack || '').split('\n').slice(1);
  for (const line of stack) {
    const m = line.match(/\(?(\/[^():]+\.(?:js|mjs)):(\d+):(\d+)\)?$/);
    if (!m) continue;
    if (!m[1].includes(ROOT)) continue;
    const rel = m[1].slice(m[1].indexOf(ROOT) + ROOT.length);
    if (rel.startsWith('tests/') || rel.startsWith('tools/')) continue;
    return rel;
  }
  return 'unknown';
}

const gen = (make, seed) => {
  const world = new World(make({ radius: 6, seed }));
  // 记账要对上「真的被削低的格」。r398：island.js 已改成先跑 generateTerrain（共享地形生成器）再叠玩法层，
  // 生成期本身就会把某些格往低写（setback / 侵蚀回填，实测 7–27 次、差 1/2/3/5 层）。旧判据「凡是向下的
  // fill 都是第 3 步削台」于是变成假红（quad/3 台账 163 ≠ 实际 175）。改成按调用方归因后，只有落在
  // island.js 的才算启发式削台，生成期那几次留下来当负对照（证明归因不是空转）。
  const loweredFills = [];
  const origFill = world.fill.bind(world);
  world.fill = (c, lv, opt) => {
    const prev = world.top(c);
    const by = lv < prev ? callerFile() : null;
    const out = origFill(c, lv, opt);
    if (by) loweredFills.push({ id: c.id, from: prev, to: lv, by });
    return out;
  };
  generateBadNorth(world, seed);
  world.fill = origFill;
  return { world, loweredFills };
};

const rows = [];
for (const seed of [3, 7, 11, 19, 23, 31]) {
  const { world, loweredFills } = gen(buildQuadGrid, seed);
  const shore = world.cells.filter((c) => world.top(c) > 0 && c.edgeNeighbors.some((id) => id >= 0 && world.top(world.cells[id]) === 0));
  assert.ok(shore.length, `quad/${seed} 应该有岸格`);
  // r64：融合地形（softTops）会在主岛外长出零星小陆块，单起点会把别的陆块整片误判为「走不上去」
  //   （quad/7：陆块 135/6/2/4 格，旧判据的 beach 落在 6 格小陆块上 → 主岛 126 格假红）。
  //   改成逐陆块验：每块有岸线的陆块，从它自己的沙滩（无沙滩取最低岸格）出发都要走遍全部台地——比单起点更严。
  const comp = new Int32Array(world.cells.length).fill(-1);
  let nComp = 0;
  for (const c0 of world.cells) {
    if (world.top(c0) <= 0 || comp[c0.id] >= 0) continue;
    const st = [c0]; comp[c0.id] = nComp;
    while (st.length) { const c = st.pop(); for (const id of c.edgeNeighbors) if (id >= 0 && comp[id] < 0 && world.top(world.cells[id]) > 0) { comp[id] = nComp; st.push(world.cells[id]); } }
    nComp++;
  }
  let terraces = [], stuck = [];
  for (let k = 0; k < nComp; k++) {
    const sh = shore.filter((c) => comp[c.id] === k);
    if (!sh.length) continue;
    const beach = sh.find((c) => world.top(c) === 1) || sh.find((c) => world.top(c) === Math.min(...sh.map((x) => world.top(x))));
    const nav = buildNav(world, { start: beach });
    const t = world.cells.filter((c) => comp[c.id] === k && nav.walk[c.id] && nav.hgt[c.id] >= 2);
    terraces = terraces.concat(t);
    stuck = stuck.concat(t.filter((c) => !Number.isFinite(nav.tree.time[c.id])));
  }
  assert.ok(terraces.length, `quad/${seed} 应该有台地`);
  assert.equal(stuck.length, 0, `quad/${seed} 还有 ${stuck.length} 块台地走不上去`);

  const fix = world.bnNavFix;
  assert.ok(fix, `quad/${seed} 应写下削台账`);
  assert.ok(fix.passes >= 1 && fix.passes <= 6, `quad/${seed} passes=${fix.passes}`);
  assert.equal(fix.unreachableAfter, 0, `quad/${seed} unreachableAfter=${fix.unreachableAfter}`);
  const navLowered = loweredFills.filter((f) => f.by.endsWith('badnorth/island.js'));
  const genLowered = loweredFills.filter((f) => !f.by.endsWith('badnorth/island.js'));
  assert.equal(navLowered.length + genLowered.length, loweredFills.length, `quad/${seed} 有 fill 归不到调用方`);
  assert.equal(genLowered.length > 0 || fix.lowered === loweredFills.length, true,
    `quad/${seed} 归因把生成期下调全吃了（${genLowered.length} 次），判据可疑`);
  assert.equal(fix.lowered, navLowered.length, `quad/${seed} 台账 ${fix.lowered} ≠ 启发式削台 ${navLowered.length}（生成期另有 ${genLowered.length} 次下调，不计）`);
  for (const f of navLowered) assert.equal(f.from - f.to, 2, `quad/${seed} 格 ${f.id} 一次削了 ${f.from - f.to} 层，应只削一道崖`);
  rows.push({ kind: 'quad', seed, terraces: terraces.length, lowered: navLowered.length, genLowered: genLowered.length, passes: fix.passes, start: fix.start });
}

// 三角网格：固定「没有海格 → 启发式空转」这个事实（要么真的修好，要么一直报出来）
const mixed = gen(buildMixedGrid, 3).world;
const seaCells = mixed.cells.filter((c) => mixed.top(c) === 0).length;
if (seaCells === 0) {
  assert.equal(mixed.bnNavFix.passes, 0, '没有海格时不该硬跑启发式');
  rows.push({ kind: 'mixed', seed: 3, seaCells, passes: 0, note: '无海格：岛铺满网格，可走性启发式无起点' });
} else {
  const shore = mixed.cells.filter((c) => mixed.top(c) > 0 && c.edgeNeighbors.some((id) => id >= 0 && mixed.top(mixed.cells[id]) === 0));
  const beach = shore.find((c) => mixed.top(c) === 1) || shore[0];
  const nav = buildNav(mixed, { start: beach });
  const stuck = mixed.cells.filter((c) => nav.walk[c.id] && nav.hgt[c.id] >= 2 && !Number.isFinite(nav.tree.time[c.id]));
  assert.equal(stuck.length, 0, `mixed/3 还有 ${stuck.length} 块台地走不上去`);
  rows.push({ kind: 'mixed', seed: 3, seaCells, stuck: stuck.length, passes: mixed.bnNavFix.passes });
}

assert.ok(rows.some((r) => r.kind === 'quad' && r.lowered > 0), '至少有一个 seed 该触发过削台，否则这个启发式没被验到');
console.log(JSON.stringify(rows, null, 1));
const mixedNote = rows[rows.length - 1].note ? '；三角网格：' + rows[rows.length - 1].note : '';
console.log('PASS navigable levels: ' + rows.filter((r) => r.kind === 'quad').length + ' 个四边网格岛全部可从沙滩走到每块台地，共削台 ' +
  rows.filter((r) => r.kind === 'quad').reduce((n, r) => n + r.lowered, 0) + ' 格' + mixedNote);
