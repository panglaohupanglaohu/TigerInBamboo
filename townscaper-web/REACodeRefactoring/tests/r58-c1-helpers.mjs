// 第 58 批 c1 组测试公用：用原版 REACode 网格（src/grid.js buildGrid + town.js decorateCells）建一个 R World，
// 让 R 移植与原版在"同一张网格"上逐格对照；three 的 node 加载沿用 r57-build-helpers.mjs。
import { World } from '../src/core/world.js';
import { buildGrid } from '../../REACode/src/grid.js';
import { decorateCells, Town } from '../../REACode/src/town.js';
export { loadThree, testWorld, blankWorld, cellNear, fakeHost } from './r57-build-helpers.mjs';

/** 原版网格 + 空 R World（格子补上 n = 4，原版网格全是四边形）。 */
export function classicWorld({ radius = 11, hexSize = 1, jitter = 0.22 } = {}) {
  const grid = decorateCells(buildGrid({ radius, hexSize, jitter }));
  for (const c of grid.cells) c.n ??= c.pts.length;
  return { grid, world: new World(grid), Town };
}

/** 逐格比较顶层与色槽，返回不一致的格数。 */
export function diffTops(cells, a, b, colorA = (c) => a.color[c.id], colorB = (c) => b.colors[c.id]) {
  let tops = 0, colors = 0;
  for (const c of cells) { if (a.top(c) !== b.top(c)) tops++; if (colorA(c) !== colorB(c)) colors++; }
  return { tops, colors };
}

/** R 真实世界网格（WorldMesh 非索引三角汤），测试岛 + 默认城镇色板，不烘焙光照。 */
export async function worldGeometry(world = null) {
  const { loadThree, testWorld } = await import('./r57-build-helpers.mjs');
  await loadThree();
  const { WorldMesh } = await import('../src/world/worldmesh.js');
  const { PALETTES } = await import('../src/core/palette.js');
  const w = world || testWorld();
  w.palette ??= PALETTES.town;
  const wm = new WorldMesh(w); wm.bake = false; wm.rebuild();
  return wm.geometry;
}
