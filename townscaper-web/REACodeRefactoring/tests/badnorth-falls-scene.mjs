// badnorth-falls-scene.mjs — 1007587812462530561「落崖河入口」逻辑验收（不开浏览器）
//
// r406 改判据：`src/badnorth/island.js` 已经改成与「融合」同一台地形生成器
// （`BN_FUSION_TERRAIN` 含 `rivers: 1`），**默认世界自己就有天然河道**，于是 r306 立的
// 「默认档 0 河格 / 0 道帘」这个前提不再成立（探针 `tools/probe-falls-default-r406.mjs`
// 实测融合默认 5–9 道帘、旧椭圆地形 0 道）。所以本支改成两档并存的判据：
//   A. 融合默认（不带参数）→ `bnFalls === null`（落崖河变体没开），但**帘数 = 地形天然河道给出的帘数**，
//      且至少一道落海、至少一道两级 —— 这是「自然水」而不是「悄悄开了变体」；
//   A2. 旧椭圆地形（`?bnsoft=0`）→ 仍然 0 河格 / 0 道帘 —— 保留 r306 原缺口的负对照；
//   B. `?waterfall=1|2` → 在天然河道之外再拉出 ≥1 条河道，帘数增加；
//   C. 河道只标 river，**一个体素都不改**（solid/rock/color 与 falls=0 逐格相同）；
//   D. 河道自己必须单调不升、长度 ≤ 7、终点是海（顶高 0）；
//   E. countCurtains 的判据与 waterfall.js refresh() 一致（og>0 时必须也是河格、帘高 = 台阶差）。
import assert from 'node:assert/strict';
import { buildQuadGrid } from '../src/core/grid.js';
import { World } from '../src/core/world.js';
import { generateBadNorth } from '../src/badnorth/island.js';
import { carveBadNorthFalls, countCurtains, descendToSea } from '../src/badnorth/island-falls.js';

const SEEDS = [7, 3, 11, 23, 41];

// `?bnsoft=0` 的旧椭圆地形：node 里没有 location，临时塞一个假的让 bnSoftFromUrl() 读到 0。
const mk = (seed, opts, { legacy = false } = {}) => {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'location');
  const prev = globalThis.location;
  if (legacy) globalThis.location = { search: '?bnsoft=0' };
  try {
    const world = new World(buildQuadGrid({ radius: 14, hexSize: 1.0 }));
    generateBadNorth(world, seed, opts);
    return world;
  } finally {
    if (legacy) { if (had) globalThis.location = prev; else delete globalThis.location; }
  }
};

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// 0. node 里没有 location → 落崖河变体默认关（fallsFromUrl 在 island.js 里取值）
{
  const w = mk(7, { caves: 0 });
  ok(w.bnFalls === null, `node 默认档 bnFalls 必须是 null（读到 ${w.bnFalls ? 'set' : 'null'}）`);
}

const report = [];
for (const seed of SEEDS) {
  const base = mk(seed, { falls: 0, caves: 0 });                 // A 融合默认
  const legacy = mk(seed, { falls: 0, caves: 0 }, { legacy: true }); // A2 旧地形默认
  const on = mk(seed, { falls: 2, caves: 0 });                   // B 融合 + 落崖河变体
  const baseCur = countCurtains(base);
  const legacyCur = countCurtains(legacy);

  // A：融合默认 —— 天然河道给出的水帘（不再是 0）
  const baseRiver = [...base.river].reduce((a, b) => a + (b ? 1 : 0), 0);
  ok(base.bnFalls === null, `seed ${seed}：默认档不该开落崖河变体`);
  ok(baseRiver > 0, `seed ${seed}：融合地形默认就该有天然河格（读到 ${baseRiver}）`);
  ok(baseCur.length >= 3, `seed ${seed}：融合默认帘数应成片（读到 ${baseCur.length}）`);
  ok(baseCur.some((x) => x.og === 0), `seed ${seed}：至少要有一道天然帘直接落进海`);
  ok(baseCur.some((x) => x.og > 0), `seed ${seed}：片内 f0340 是两级落差，默认档也该有至少一道两级（读到 ${baseCur.filter((x) => x.og > 0).length}）`);

  // A2：旧椭圆地形 —— r306 原缺口仍在（负对照，防止「默认世界被悄悄改」）
  ok([...legacy.river].every((v) => v === 0), `seed ${seed}：旧地形默认不该有任何河格`);
  ok(legacyCur.length === 0, `seed ${seed}：旧地形默认必须 0 道帘（读到 ${legacyCur.length}）`);

  // B：变体档在天然河道之外再加河道，帘数必须变多
  const ch = on.bnFalls?.channels ?? [];
  const cur = countCurtains(on);
  ok(ch.length >= 1, `seed ${seed}：?waterfall=2 至少要拉出 1 条河道（${ch.length}）`);
  ok(cur.length > baseCur.length, `seed ${seed}：变体档帘数必须多于默认档（${cur.length} vs ${baseCur.length}）`);
  ok(cur.length >= 2, `seed ${seed}：至少 2 道帘（${cur.length}）`);
  ok(cur.some((x) => x.og === 0), `seed ${seed}：至少要有一道直接落进海（帘 ${JSON.stringify(cur.map((x) => x.g + '→' + x.og))}）`);

  // C：体素零改动（falls 变体只标 river）
  let vox = 0;
  for (let i = 0; i < base.cells.length; i++) {
    if (base.solid[i] !== on.solid[i] || base.rock[i] !== on.rock[i] || base.color[i] !== on.color[i]) vox++;
  }
  ok(vox === 0, `seed ${seed}：拉河不能改体素（改动 ${vox} 格）`);

  // D：河道形态
  for (const c of ch) {
    const lv = c.levels;
    ok(lv.length >= 3 && lv.length <= 7, `seed ${seed}：河道长度 ${lv.length}（3–7）`);
    ok(lv[lv.length - 1] === 0, `seed ${seed}：河道终点必须是海（末格顶高 ${lv[lv.length - 1]}）`);
    for (let i = 1; i < lv.length; i++) ok(lv[i] <= lv[i - 1], `seed ${seed}：河道不允许爬高 ${lv.join('→')}`);
    for (const id of c.cells) ok(on.river[id] === 1, `seed ${seed}：河道格 ${id} 必须标了 river`);
    ok(lv[0] >= 4, `seed ${seed}：河源必须在高台（${lv[0]}）`);
  }
  report.push({
    seed,
    fused: { river: baseRiver, curtains: baseCur.length, twoLevel: baseCur.filter((x) => x.og > 0).length },
    legacy: { river: 0, curtains: legacyCur.length },
    vari: { channels: ch.length, curtains: cur.length, profile: ch.map((c) => c.levels.join('-')) },
  });
}

// E：判据一致 —— 每道帘的落点若在高处，必须也是河格；帘高 = 顶差（以 LEVEL=0.5 计，海面按 0）
for (const seed of SEEDS) {
  const on = mk(seed, { falls: 2, caves: 0 });
  for (const x of countCurtains(on)) {
    if (x.og > 0) ok(on.river[x.to] === 1, `seed ${seed}：落点 ${x.to} 在高处却不是河格`);
    ok(Math.abs(x.h - ((x.g * 0.5 - 0.06) - (x.og > 0 ? x.og * 0.5 - 0.06 : 0))) <= 1e-9, `seed ${seed}：帘高与台阶差不等（${x.h}）`);
  }
}

// F：手动再拉一次不会把已有河道搞坏（幂等入口：count=0 时原样返回）
{
  const w = mk(3, { falls: 0, caves: 0 });
  const r0 = carveBadNorthFalls(w, 3, { count: 0 });
  ok(r0.channels.length === 0, 'count=0 必须什么都不做');
  // r406：融合地形是缓坡（softSlopes），「第一个崖唇」未必有 ≤7 格的单调下水路 ——
  //   旧写法取 find() 第一条就断言，等于假设「随便哪个唇都能下」。改成逐唇试，至少要有一条能下。
  const lips = w.cells.filter((c) => w.ground(c) >= 4 && w.top(c) === w.ground(c) && c.edgeNeighbors.some((id) => id >= 0 && w.top(w.cells[id]) < w.ground(c)));
  const tried = lips.map((lip) => ({ lip, path: descendToSea(w, lip, 7) })).filter((x) => x.path);
  ok(tried.length > 0, `descendToSea 单独可用（${lips.length} 个崖唇里 ${tried.length} 个能 ≤7 格下到海）`);
  const best = tried[0].path;
  ok(best.length >= 3 && w.top(best[best.length - 1]) === 0, 'descendToSea 终点必须是海（顶高 0）');
  // 旧地形也要能单独拉河（r307 的原始场景仍成立）
  const lw = mk(3, { falls: 0, caves: 0 }, { legacy: true });
  const lr = carveBadNorthFalls(lw, 3, { count: 2 });
  ok(lr.channels.length === 2 && lr.curtains.length >= 2, `旧地形 + 变体仍要能拉 2 条河（${lr.channels.length} 条 / ${lr.curtains.length} 帘）`);
}

console.log('SEEDS', JSON.stringify(report, null, 0));
console.log(`ALL PASS · ${checks} checks · ${SEEDS.length} seeds × (融合默认天然帘 + 旧地形 0 帘 + 变体加河 + 体素零改动)`);
