// probe-navfix-lowered-r398.mjs — 只读探针：917405214638006273 的削台台账为什么对不上
// 用法：node tools/probe-navfix-lowered-r398.mjs
// 背景：tests/nav-walk-graph.mjs 里「台账 lowered == 实际被削低的 fill 次数」这条判据在 r398 变红
//       （quad/3 台账 163 ≠ 实际 175）。island.js 刚改成先跑 generateTerrain（共享地形生成器），
//       本探针按「最内层 src 帧」归因每一次「把 top 往下改」的 fill，看多出来的 12 次到底是谁做的。
import { buildQuadGrid } from '../src/core/grid.js';
import { World } from '../src/core/world.js';
import { generateBadNorth } from '../src/badnorth/island.js';
import { generateTerrain } from '../src/terrain/generate.js';

// 与 src/badnorth/island.js 的 BN_FUSION_TERRAIN 逐字相同（那边没导出，探针只读、不改 src）。
const BN_FUSION_TERRAIN = (seed) => ({ seed, rivers: 1, caves: 1, towers: 2, softSlopes: true, softRelax: true, setback: 2, shoreSoft: 4, riverRelax: true, gateSteps: 2, steepen: 1.5 });

const ROOT = '/REACodeRefactoring/';
function innermostSrcFrame() {
  const stack = String(new Error().stack || '').split('\n').slice(1);
  for (const line of stack) {
    const m = line.match(/\(?(\/[^():]+\.(?:js|mjs)):(\d+):(\d+)\)?$/);
    if (!m) continue;
    if (!m[1].includes(ROOT)) continue;
    const rel = m[1].slice(m[1].indexOf(ROOT) + ROOT.length);
    if (rel.startsWith('tools/') || rel.startsWith('tests/')) continue;   // 探针自己的包装层
    return `${rel}:${line.trim().split(':').slice(-2).join(':')}`;
  }
  return 'unknown';
}

function instrument(world, bucket) {
  const origFill = world.fill.bind(world);
  world.fill = (c, lv, opt) => {
    const prev = world.top(c);
    const where = lv < prev ? innermostSrcFrame() : null;
    const out = origFill(c, lv, opt);
    if (where) bucket.push({ id: c.id, from: prev, to: lv, where: where.replace(/:\d+:\d+$/, m => m) });
    return out;
  };
  return () => { world.fill = origFill; };
}

const summarize = (rows) => {
  const by = {};
  for (const r of rows) {
    const key = r.where.split(':')[0];
    by[key] = by[key] || { n: 0, diffs: {} };
    by[key].n++;
    const d = r.from - r.to;
    by[key].diffs[d] = (by[key].diffs[d] || 0) + 1;
  }
  return by;
};

const out = [];
for (const seed of [3, 7, 11, 19, 23, 31]) {
  // A. 只跑地形生成器：这一段的「削低 fill」属于生成期，不属于可走性启发式
  const wA = new World(buildQuadGrid({ radius: 6, seed }));
  const terrainLowered = [];
  const restoreA = instrument(wA, terrainLowered);
  generateTerrain(wA, { ...BN_FUSION_TERRAIN(seed) });
  restoreA();

  // B. 完整 generateBadNorth：按最内层 src 帧归因
  const wB = new World(buildQuadGrid({ radius: 6, seed }));
  const allLowered = [];
  const restoreB = instrument(wB, allLowered);
  generateBadNorth(wB, seed);
  restoreB();

  const by = summarize(allLowered);
  const navN = allLowered.filter((r) => r.where.startsWith('src/badnorth/island.js')).length;
  out.push({
    seed,
    ledger: wB.bnNavFix.lowered,
    terrainOnly: terrainLowered.length,
    totalLowered: allLowered.length,
    navAttributed: navN,
    reduce: {
      byFile: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.n])),
      diffs: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.diffs])),
    },
    navDiffs: [...new Set(allLowered.filter((r) => r.where.startsWith('src/badnorth/island.js')).map((r) => r.from - r.to))],
  });
}
console.log(JSON.stringify(out, null, 1));
