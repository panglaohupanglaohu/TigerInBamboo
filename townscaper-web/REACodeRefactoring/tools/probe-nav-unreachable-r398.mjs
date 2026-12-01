// probe-nav-unreachable-r398.mjs — 只读探针：quad/23 剩 2 块「可走却走不到」的格到底是什么
import { buildQuadGrid } from '../src/core/grid.js';
import { World } from '../src/core/world.js';
import { generateBadNorth } from '../src/badnorth/island.js';
import { buildNav } from '../src/world/navgraph.js';

const world = new World(buildQuadGrid({ radius: 6, seed: 23 }));
generateBadNorth(world, 23);
const cells = world.cells;
const shore = cells.filter((c) => world.top(c) > 0 && c.edgeNeighbors.some((id) => id >= 0 && world.top(cells[id]) === 0));
const beach = shore.find((c) => world.top(c) === 1) || shore.find((c) => world.top(c) === Math.min(...shore.map((x) => world.top(x))));
const nav = buildNav(world, { start: beach });
const stuck = cells.filter((c) => nav.walk[c.id] && nav.hgt[c.id] >= 2 && !Number.isFinite(nav.tree.time[c.id]));
const caveCells = new Set();
for (const ch of world.bnCaves || []) for (const cc of ch.cells || []) caveCells.add(typeof cc === 'object' ? cc.id : cc);
console.log('bnNavFix', world.bnNavFix);
console.log('caves', (world.bnCaves || []).length, 'falls', world.bnFalls?.channels?.length ?? 0, 'softTops', world.softTops);
console.log('beach', beach?.id, 'top', beach && world.top(beach));
console.log('stuck', stuck.length);
for (const c of stuck) {
  const nb = c.edgeNeighbors.map((id) => (id >= 0 ? `${id}:top${world.top(cells[id])}/walk${nav.walk[id]}` : 'X'));
  console.log(JSON.stringify({
    id: c.id, top: world.top(c), ground: world.ground(c), isRock2: world.isRock(c, 2),
    cave: caveCells.has(c.id), region: nav.region[c.id],
    neighbors: nb,
  }));
}
// 同高平台的可达性：这些格所属 region 是否有别的格到达
const reached = new Set();
for (const c of cells) if (Number.isFinite(nav.tree.time[c.id])) reached.add(nav.region[c.id]);
for (const c of stuck) console.log('region', nav.region[c.id], 'reached?', reached.has(nav.region[c.id]));
