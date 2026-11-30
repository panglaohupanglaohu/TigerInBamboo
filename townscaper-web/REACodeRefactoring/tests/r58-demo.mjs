// 第 58 批 c2：原版 demo.js（1197909675443916803 / 1215642481162887168 / 1238474550511308800：石码头→
// 内院→成排房子→塔→拱→水上钢腿房）→ R src/world/townDemo.js：generateTown（本仓口径，内院两圈）
// + 第 58 批补的 generateDemo（= generateTown legacy:true，原版逐格行为）。
import { generateTown, generateDemo } from '../src/world/townDemo.js';
import { World } from '../src/core/world.js';
import { buildQuadGrid as rQuad } from '../src/core/grid.js';
import { orig, ORIG, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('demo');
const { buildQuadGrid } = await import(ORIG + '/quadgrid.js');
const { Town, decorateCells } = await import(ORIG + '/town.js');

// 原版 app.js 的网格：decorateCells(buildQuadGrid({radius:14,hexSize:1}))
const grid = decorateCells(buildQuadGrid({ radius: 14, hexSize: 1 }));
for (const [seed, scheme] of [[20261031, 0], [1, -1], [77, 3], [123456, 5], [9, -1]]) {
  const w = generateDemo(new World(grid), seed, scheme);
  const t = O.generateDemo(new Town(grid), seed, scheme);
  sameAsOriginal(Array.from(w.solid), Array.from(t.solid), `solid seed ${seed}`);
  sameAsOriginal(Array.from(w.color), Array.from(t.colors), `colors seed ${seed}`);
}
// 关键性质（原版首屏 seed 20261031 scheme 0）
const w = generateDemo(new World(grid), 20261031, 0);
const cells = grid.cells;
const quay = cells.filter((c) => w.top(c) >= 1).length;
ok(quay >= 230, '码头 ≥230 格: ' + quay);
ok(cells.some((c) => w.top(c) >= 4), '有塔（≥4 层）');
ok(cells.some((c) => w.isSolid(c, 3) && !w.isSolid(c, 2) && !w.isSolid(c, 1)), '有悬空格（拱/钢腿邻格）');
ok(cells.every((c) => w.top(c) < 2 || w.color[c.id] >= 0), '房子全上色');
// 本仓默认口径（generateTown）在 R 网格上仍可用，且与 legacy 不同（内院两圈）
const g2 = rQuad({ radius: 14, seed: 1337 });
const a = generateTown(new World(g2), 20261031, 0), b = generateDemo(new World(g2), 20261031, 0);
ok(Array.from(a.solid).some((v, i) => v !== b.solid[i]), 'R 口径与原版口径确实不同');
ok(g2.cells.filter((c) => a.top(c) >= 1).length >= 230, 'R 口径码头 ≥230');
done('r58-demo');
