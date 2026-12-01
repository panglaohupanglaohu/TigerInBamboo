// 第 58 批 c2：原版 contrast.js（1482346496460828674 "an iterative simulation on the triangles that starts random and
// then tries to make contrasted edges different, and non-contrasted edges similar"）→ R src/core/contrast-cells.js。
// 与 R 已有 core/contrast-field.js（Jacobi 版）口径不同：这里是原版逐边 Gauss-Seidel + LCG 随机起点。
import * as R from '../src/core/contrast-cells.js';
import { testWorld } from './r57-build-helpers.mjs';
import { orig, sameAsOriginal, ok, done } from './r58-c2-helpers.mjs';
const O = await orig('contrast');

const w = testWorld();
const grid = w.grid;
const isContrasted = (a, b) => w.top(a) !== w.top(b) || (w.color[a.id] >= 0) !== (w.color[b.id] >= 0);
for (const opts of [{}, { seed: 7, passes: 40 }, { gap: 0.8, flat: 0.02, rate: 0.5 }]) {
  const r = R.contrastField(grid, { isContrasted, ...opts });
  const o = O.contrastField(grid, { isContrasted, ...opts });
  sameAsOriginal(r, o, '场一致 ' + JSON.stringify(opts));
  sameAsOriginal(r.paletteOf(), o.paletteOf(), 'paletteOf(9)');
  ok(R.bucketSpread(r, grid, isContrasted) === O.bucketSpread(o, grid, isContrasted), 'bucketSpread');
}
// 子集求解（cells 参数）：两端都在子集里的边才参与，均值不出 NaN
const land = grid.cells.filter((c) => w.top(c) > 0);
const sub = R.contrastField(grid, { isContrasted, cells: land });
sameAsOriginal(sub, O.contrastField(grid, { isContrasted, cells: land }), '子集一致');
ok(Number.isFinite(sub.after.separation), '子集分离度有限');
// 关键性质：从随机起点出发，分离度（反差边均差 − 平边均差）明显增长
const f = R.contrastField(grid, { isContrasted });
ok(Math.abs(f.before.separation) < 0.05, '随机起点分离度≈0: ' + f.before.separation);
ok(f.after.separation > 0.2, '迭代后分离度 > 0.2: ' + f.after.separation);
ok(f.history.length === 8 && f.history[7] >= f.history[0], '每 10 遍记一次，单调抬升趋势');
ok(R.bucketSpread(f, grid, isContrasted) > 1, '相邻反差格调色桶差 >1');
done('r58-contrast');
