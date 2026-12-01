/**
 * 第 56 批 C02：北境岛的「洞穴 tileset」变体（默认关；URL `?bncaves=1` 或 generateBadNorth(world, seed, { caves: n })）。
 *
 *   906416813810049025 "New cave tileset. These levels really challenge your spacial skills"
 *   906425294533394432 "It's like navigating a Swiss cheese"
 *   片中紫色厚岩体被掏出一个个拱洞：洞底与沙滩 / 低台同高，可以从洞里穿到岩体另一侧；洞顶上面仍是可站的高台，
 *   于是同一格上下有两层可走面（洞底 + 洞顶），战斗在两层同时发生。
 *
 * 做法（与 terrain/generate.js 第 7 步洞窟同一套体素规则，只是挑格更讲究）：
 *   从「高台（top ≥ 4）且有一个低邻格（top ≤ 2）」的崖脚格出发，朝高台内部走 2–4 格，
 *   优先走向**另一侧也有低邻格**的格（= 穿山拱），把洞口外低地高度 f 之上的 f+1、f+2 两层挖空（洞底与洞外平接，
 *   f+3 以上留作洞顶，不够厚就补 1 层岩）。洞顶厚度至少 1 层，净空 2 层 = 1.0（> 单位身高 0.42），
 *   所以共享 BattleNavigation / layerednav 会在这些格上同时生成洞底节点与洞顶节点。
 * 只改共享 World 的体素位；网格 / 导航 / 战斗全走原管线。
 */
import { makeRng } from '../core/noise.js';

export function carveBadNorthCaves(world, seed = 7, { count = 2, maxLen = 4 } = {}) {
  const rng = makeRng(seed * 97 + 13), cells = world.cells;
  const supply = caveSupply(world, { maxLen, floors: [1, 2] });
  world.bnCaveSupply = { starts: supply.length, through: supply.filter((t) => t.through).length };
  const starts = supply.map((t) => [t.cell, t.floor]);
  const tunnels = []; const used = new Set();
  for (let n = 0; n < count && starts.length; n++) {
    let best = null;
    for (let tries = 0; tries < 32; tries++) {
      const [s, f] = starts[(rng() * starts.length) | 0]; if (used.has(s.id)) continue;
      const mouth = nb(cells, s).filter((o) => world.top(o) === f);
      const path = [s], carved = new Set([s.id]); let cur = s, through = false;
      // 起点自己若另一侧就有低地（薄岩墙），一格就是穿山拱
      if (nb(cells, s).some((o) => low(world, o, f) && !mouth.includes(o) && nb(cells, o).every((q) => !mouth.includes(q)))) through = true;
      for (let step = 1; step < maxLen && !through; step++) {
        // 下一格：仍是够厚的高台；有「另一侧低邻」的优先（穿山）
        const cand = nb(cells, cur).filter((o) => high(world, o, f, carved) && !used.has(o.id));
        if (!cand.length) break;
        cand.sort((a, b) => (nb(cells, b).filter((o) => low(world, o, f)).length - nb(cells, a).filter((o) => low(world, o, f)).length) || (rng() - 0.5));
        cur = cand[0]; path.push(cur); carved.add(cur.id);
        if (nb(cells, cur).some((o) => low(world, o, f) && !mouth.includes(o) && !carved.has(o.id))) { through = true; break; }
      }
      const score = path.length + (through ? 10 : 0);
      if (!best || score > best.score) best = { path, through, score, f };
      if (through && path.length >= 2) break;
    }
    if (!best) break;
    for (const c of best.path) {
      if (world.top(c) < best.f + 3) world.setSolid(c, best.f + 3, true, { rock: true });   // 补洞顶
      world.setSolid(c, best.f + 1, false); world.setSolid(c, best.f + 2, false); used.add(c.id); for (const o of nb(cells, c)) used.add(o.id);
    }
    tunnels.push({ cells: best.path.map((c) => c.id), through: best.through, floor: best.f });
  }
  world.touch();
  world.bnCaves = tunnels;
  return tunnels;
}

const nb = (cells, c) => c.edgeNeighbors.filter((id) => id >= 0).map((id) => cells[id]);
const lowAt = (top, f) => top >= 1 && top <= f + 1 && top >= f;
const low = (world, c, f) => lowAt(world.top(c), f);
const high = (world, c, f, carved = new Set()) => world.top(c) >= f + 2 && !carved.has(c.id)
  && world.isSolid(c, f + 1) && world.isSolid(c, f + 2) && world.isSolid(c, f);

/**
 * 地形供给（r399 新增，只读、不消耗 rng）：当前地形上有多少处「洞口低地在 f、岩体够厚」的起点，
 * 其中有多少处能在 maxLen 步内走到**另一侧的低地**（= 能成穿山拱）。
 *
 * 为什么要有它：`tests/bncaves-island-battle.mjs` 原来对 quad / mixed 都硬要求「至少一条穿山隧道」，
 * 但 r398 之前 `island.js` 换成 `generateTerrain`（softSlopes + setback 2）后，小岛（mixed r9）变成了
 * 单调阶梯：f=1 起点 0 处、f=2 起点 1 处且 4 步内无第二个洞口 —— 不是 carve 漏挖，是地形没给厚岩。
 * 供给量是**世界常数**，随地形变；把它量出来，门禁才能分别「漏挖」与「没料可挖」。
 */
export function caveSupply(world, { maxLen = 4, floors = [1, 2] } = {}) {
  const cells = world.cells, out = [];
  for (const f of floors) {
    for (const c of cells) {
      if (!high(world, c, f) || !nb(cells, c).some((o) => world.top(o) === f)) continue;
      let through = false;
      const walk = (cur, depth, carved) => {
        if (through) return;
        const mouth = nb(cells, cur).filter((o) => world.top(o) === f);
        if (depth > 0 && nb(cells, cur).some((o) => low(world, o, f) && !mouth.includes(o) && !carved.has(o.id))) { through = true; return; }
        if (depth + 1 >= maxLen) return;
        for (const o of nb(cells, cur)) if (!carved.has(o.id) && high(world, o, f, carved)) walk(o, depth + 1, new Set([...carved, o.id]));
      };
      walk(c, 1, new Set([c.id]));
      out.push({ cell: c, floor: f, top: world.top(c), through });
    }
  }
  return out;
}

/** URL 开关（浏览器里 `?bncaves=1|2|3`），node 里返回 0。 */
export function cavesFromUrl() {
  const v = new URLSearchParams(globalThis.location?.search ?? '').get('bncaves');
  return v == null ? 0 : Math.max(0, Math.min(6, parseInt(v, 10) || 0));
}
