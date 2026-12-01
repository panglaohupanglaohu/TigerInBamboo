// probe-falls-default-r406.mjs — 只读探针：默认北境世界到底有没有河/帘（r406 归因用）
//
// 背景：`island.js` 被外部改成 `generateTerrain(BN_FUSION_TERRAIN)`（含 `rivers: 1`），
// 于是「默认档 0 河格 / 0 道帘」这个 r306 立的前提可能已经不成立。本探针把三种档位
// 逐种子量出来，不改任何 src：
//   A 默认（融合地形，falls=0）
//   B 旧椭圆地形（`?bnsoft=0`，falls=0）—— 原缺口档，作负对照
//   C 旧椭圆地形 + falls=2 —— r307 立此测试时的场景
// 用法：node tools/probe-falls-default-r406.mjs [--json]
import { buildQuadGrid } from '../src/core/grid.js';
import { World } from '../src/core/world.js';
import { generateBadNorth } from '../src/badnorth/island.js';
import { countCurtains } from '../src/badnorth/island-falls.js';

const SEEDS = [7, 3, 11, 23, 41];
const riverCount = (w) => [...w.river].reduce((a, b) => a + (b ? 1 : 0), 0);

function mk(seed, { soft, falls }) {
  const hadLoc = Object.prototype.hasOwnProperty.call(globalThis, 'location');
  const prev = globalThis.location;
  if (!soft) globalThis.location = { search: '?bnsoft=0' };
  else if (hadLoc) delete globalThis.location;
  try {
    const world = new World(buildQuadGrid({ radius: 14, hexSize: 1.0 }));
    generateBadNorth(world, seed, { caves: 0, falls });
    return world;
  } finally {
    if (!soft) { if (hadLoc) globalThis.location = prev; else delete globalThis.location; }
  }
}

const rows = [];
for (const seed of SEEDS) {
  const fused = mk(seed, { soft: true, falls: 0 });
  const legacy = mk(seed, { soft: false, falls: 0 });
  const legacyOn = mk(seed, { soft: false, falls: 2 });
  const fusedOn = mk(seed, { soft: true, falls: 2 });
  const cur = (w) => countCurtains(w);
  rows.push({
    seed,
    fused: { river: riverCount(fused), curtains: cur(fused).length, twoLevel: cur(fused).filter((x) => x.og > 0).length, bnFalls: fused.bnFalls },
    legacy: { river: riverCount(legacy), curtains: cur(legacy).length, bnFalls: legacy.bnFalls },
    legacyOn: { river: riverCount(legacyOn), channels: legacyOn.bnFalls?.channels.length ?? 0, curtains: cur(legacyOn).length },
    fusedOn: { river: riverCount(fusedOn), channels: fusedOn.bnFalls?.channels.length ?? 0, curtains: cur(fusedOn).length },
  });
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(rows, (k, v) => (k === 'bnFalls' ? (v ? 'set' : null) : v), 2));
} else {
  for (const r of rows) {
    console.log(`seed ${r.seed}`);
    console.log(`  A 融合默认   河 ${r.fused.river} · 帘 ${r.fused.curtains}（其中两级 ${r.fused.twoLevel}）· bnFalls ${r.fused.bnFalls ? 'set' : 'null'}`);
    console.log(`  B 旧地形默认 河 ${r.legacy.river} · 帘 ${r.legacy.curtains} · bnFalls ${r.legacy.bnFalls ? 'set' : 'null'}`);
    console.log(`  C 旧地形+2   河 ${r.legacyOn.river} · 河道 ${r.legacyOn.channels} · 帘 ${r.legacyOn.curtains}`);
    console.log(`  D 融合+2     河 ${r.fusedOn.river} · 河道 ${r.fusedOn.channels} · 帘 ${r.fusedOn.curtains}`);
  }
}
