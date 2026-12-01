/**
 * soft-tops.js — continuous soft-slope surface on top of the integer World (r55).
 *
 * 1447488323845509121 "Properly combine seamless soft slopes with distinct sharp cliffs" /
 * REACode overhangterrain heightField + terracecliff fieldSmooth: the World stores whole levels only,
 * so the continuous field lives in the terrain-mesh layer. At every grid vertex whose surrounding cells
 * are all plain rock tops (no sea, river, lake, building, splice, cave or overhang), the cells are
 * grouped by "soft links" — same level, or a one-level step where both cells sit in the soft
 * province of World.slopeMask (no mask = every one-level step is soft). Each group shares one corner
 * height (the mean of its levels) so linked neighbours meet edge-to-edge with no wall: the 1-level
 * terrace steps melt into a continuous piecewise-linear slope, while unlinked steps (≥2 levels or
 * sharp province) keep their vertical cliff, stretched to the new corner heights. A group may never
 * span more than one level (r353): a fan that chains 4→3→2 by 1-level links would otherwise melt the
 * 2-level drop between its ends, which is exactly the "distinct sharp cliff" the片 keeps.
 * Vertices touching water or an open map border keep the exact level heights, so coastlines are
 * untouched. Land cells that are not plain tops (river, lake, spliced, partial column) keep their own
 * corner heights but no longer veto the whole vertex: plain cells around them still melt, and the
 * terrain-mesh wall pass fills the resulting same-level gaps.
 */
import { liveLakes } from './drainage.js';

export function softCorners(world, { L = 0.5 } = {}) {
  const cells = world.cells, grid = world.grid, mask = world.slopeMask ?? null;
  const lakeCell = new Set(liveLakes(world).flatMap((l) => l.cells));
  const plain = new Uint8Array(cells.length);
  for (const c of cells) {
    const g = world.ground(c);
    if (!g || world.river[c.id] || lakeCell.has(c.id) || world.splicedHouses?.get?.(c.id)) continue;
    const top = 1 << (g - 1);
    if (!(world.solid[c.id] & top) || !(world.rock[c.id] & top)) continue;   // bare rock top layer only (hollows below are walls' business)
    plain[c.id] = 1;
  }
  const soft = (id) => !mask || mask[id] < 0.5;
  const linked = (a, b) => {
    if (!plain[a.id] || !plain[b.id]) return false;
    const d = Math.abs(world.ground(a) - world.ground(b));
    return d === 0 || (d === 1 && soft(a.id) && soft(b.id));
  };
  const Y = new Map(), key = (cid, vid) => cid * 1048576 + vid;
  let vertices = 0, groups = 0;
  for (const [vid, ids] of grid.vertexCells) {
    if (ids.length < 2 || ids.some((id) => !world.ground(cells[id]))) continue;   // water/void at the vertex: keep coastline exact
    if (ids.some((id) => { const c = cells[id]; return c.edgeNeighbors.some((o, i) => o < 0 && (c.pts[i].id === vid || c.pts[(i + 1) % c.n].id === vid)); })) continue;
    // all cells around this vertex must exist (no open map border) for a closed fan
    const vcells = ids.filter((id) => plain[id]).map((id) => cells[id]);
    if (!vcells.length) continue;
    const par = new Map(vcells.map((c) => [c.id, c.id]));
    const gLo = new Map(vcells.map((c) => [c.id, world.ground(c)]));
    const gHi = new Map(vcells.map((c) => [c.id, world.ground(c)]));
    // r353：**扇内一个组的层高极差必须 ≤1**。r352 记的漂移（4 层格贴着 2 层格，两角被焊成同高
    // 1.917、2 层墙 2→0）经 `tools/probe-cliff-groups-r353.cjs` 实测**不是**「不同组均值巧合同高」
    // （4 条 welded 边两端都判为**同一组**，组内层高甚至跨到 2..5），而是 4→3→2 传递链把 2 层差
    // 并进了同一个组，组均值把崖一起抹平。故合并要带极差约束，且**同层（Δ=0）链接先并** ——
    // 同层邻格必须共高，否则顶面直接开口（没有墙可盖）；Δ=1 的链接只在「并完极差仍 ≤1」时才并。
    // 被拒的 Δ=1 链接会留一条 ≤0.5 层高的短墙（terrainmesh 的墙面循环本来就会画），不是裂缝。
    const find = (x) => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
    const pairs = [];
    for (const c of vcells) for (let i = 0; i < c.n; i++) {
      const o = c.edgeNeighbors[i];
      if (o < 0 || !par.has(o)) continue;
      const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
      if (a !== vid && b !== vid) continue;
      if (!linked(c, cells[o])) continue;
      pairs.push([c.id, o, Math.abs(world.ground(c) - world.ground(o))]);
    }
    pairs.sort((x, y) => x[2] - y[2]);
    for (const [x, y] of pairs) {
      const rx = find(x), ry = find(y);
      if (rx === ry) continue;
      const lo = Math.min(gLo.get(rx), gLo.get(ry)), hi = Math.max(gHi.get(rx), gHi.get(ry));
      if (hi - lo > 1) continue;   // 扇内跨 ≥2 层：这两格之间本来就是一道真崖，不能共用同一个角高
      par.set(rx, ry); gLo.set(ry, lo); gHi.set(ry, hi);
    }
    const byRoot = new Map();
    for (const id of par.keys()) { const r = find(id); if (!byRoot.has(r)) byRoot.set(r, []); byRoot.get(r).push(id); }
    let touched = false;
    for (const members of byRoot.values()) {
      const lv = members.map((id) => world.ground(cells[id]));
      if (Math.min(...lv) === Math.max(...lv)) continue;
      const y = (lv.reduce((s, v) => s + v, 0) / lv.length) * L;
      for (const id of members) Y.set(key(id, vid), y);
      groups++; touched = true;
    }
    if (touched) vertices++;
  }
  return {
    vertices, groups, plain, linked,
    /** corner height of cell c at grid vertex p, or undefined when it is the exact level height */
    y: (cid, vid) => Y.get(key(cid, vid)),
    has: (cid, vid) => Y.has(key(cid, vid)),
  };
}
