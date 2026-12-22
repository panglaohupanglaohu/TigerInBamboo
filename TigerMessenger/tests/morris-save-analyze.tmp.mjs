// 离线解码莫西斯湖存档：核对最高建造层数（限高验证）
import { World } from '../src/vendor/townscaper-rea-refactoring/src/core/world.js';
import { buildQuadGrid } from '../src/vendor/townscaper-rea-refactoring/src/core/grid.js';
import { decorateCells, buildCellIndex } from '../src/vendor/townscaper-rea-refactoring/src/core/spatial.js';
import { decodeWorld } from '../src/vendor/townscaper-rea-refactoring/src/world/save.js';
import fs from 'node:fs';

const file = process.argv[2];
const str = fs.readFileSync(file, 'utf-8').trim();
// 网格重建须与运行时一致：MORRIS_TOWN_GRID_RADIUS=28
for (const radius of [28]) {
  const grid = decorateCells(buildQuadGrid({ radius, hexSize: 1 }));
  const world = new World(grid);
  try {
    decodeWorld(str, world);
    let maxLv = 0, cells = 0, total = 0;
    for (const c of world.cells) {
      const top = world.top(c);
      if (top > 0) { cells++; total += top; maxLv = Math.max(maxLv, top); }
    }
    console.log(JSON.stringify({ radius, builtCells: cells, totalLevels: total, maxLevel: maxLv }));
  } catch (e) { console.log(JSON.stringify({ radius, error: e.message })); }
}
