// 1671808851895627776（303 帧 · 悬挑/柱）· 顶沿 B 样条「弯边中点」的落位口径（r342）
// 片子里的柱侧壁是满宽、连续的；门禁 `overhang-soffit` 停在 `mixed slot blocked at level 3`（射线越过柱心才命中）。
// 口径：曲线上「半径一样」证明不了位置对 —— 正多边形四条边的中点半径逐位相同，边号错到对面边时半径不变、只有方位角变。
// 所以这里只判两件事，都跟边号无关、只跟几何走廊有关：
//   ① 边中点 M 在 A→B 弦的投影参数必须落在 [0.35, 0.65]（落在对面边上时 ≈ -0.5 / 1.5）；
//   ② M 到弦的垂距必须 ≤ 0.35·|AB|（弯边是微弯，不是跨格心的弦）；
//   ③ edgeAt(a,b,s,0) == at(a,s)、edgeAt(a,b,s,1) == at(b,s)（端点必须钉死）；
//   ④ 反查：边号 → 顶点对 必须与格边表一致，且同一顶点对不许有两个边号。
import assert from 'node:assert/strict';
import { World } from '../src/core/world.js';
import { buildMixedGrid } from '../src/core/grid.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { shapeTerrain } from '../src/terrain/shape.js';

const grid = buildMixedGrid({ radius: 7, seed: 7 });
const world = new World(grid);
generateTerrain(world, { seed: 7, softSlopes: true, drainage: true });
const shape = shapeTerrain(world, { enabled: true });
const { A, B, E, cellEdge, off } = shape.edgeTable;

// ④ 边表自洽：每个顶点对唯一一个边号；格边表指到的边号必须正是该格的那条边
{
  let checked = 0;
  const seen = new Map();
  for (const c of grid.cells) {
    for (let i = 0; i < c.n; i++) {
      const e = cellEdge[off[c.id] + i];
      const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
      const got = [A[e], B[e]].sort((x, y) => x - y);
      assert.deepEqual(got, [a, b].sort((x, y) => x - y), `cell ${c.id} edge ${i} → e${e} 的顶点对不是该格的那条边`);
      const key = got.join('-');
      if (seen.has(key)) assert.equal(seen.get(key), e, `顶点对 ${key} 有两个边号`);
      seen.set(key, e);
      checked++;
    }
  }
  assert.ok(checked > 200, `样本太少：${checked}`);
}

// ①②③ 逐切片查每条「弯边」的中点落位
const report = { edges: 0, curved: 0, badProj: 0, badPerp: 0, badEnd: 0, samples: [] };
for (let s = 2; s < shape.slices; s++) {
  for (let e = 0; e < E; e++) {
    const a = A[e], b = B[e];
    if (a === b) continue;
    const M = shape.edgeMid(a, b, s);
    if (!M) continue;                       // 该边此切面不弯
    report.curved++;
    const pA = shape.at({ id: a }, s), pB = shape.at({ id: b }, s);
    const dx = pB[0] - pA[0], dz = pB[1] - pA[1];
    const len2 = dx * dx + dz * dz;
    if (len2 < 1e-12) continue;
    const proj = ((M[0] - pA[0]) * dx + (M[1] - pA[1]) * dz) / len2;
    const perp = Math.abs((M[0] - pA[0]) * dz - (M[1] - pA[1]) * dx) / Math.sqrt(len2);
    const chord = Math.sqrt(len2);
    if (proj < 0.35 || proj > 0.65) { report.badProj++; if (report.samples.length < 8) report.samples.push({ s, e, a, b, proj: +proj.toFixed(3), perp: +(perp / chord).toFixed(3) }); }
    else if (perp > 0.35 * chord) { report.badPerp++; if (report.samples.length < 8) report.samples.push({ s, e, a, b, proj: +proj.toFixed(3), perp: +(perp / chord).toFixed(3) }); }
    // 端点：t=0 / t=1 必须回到 at()
    const q0 = shape.edgeAt(a, b, s, 0), q1 = shape.edgeAt(a, b, s, 1);
    if (Math.hypot(q0[0] - pA[0], q0[1] - pA[1]) > 1e-5 || Math.hypot(q1[0] - pB[0], q1[1] - pB[1]) > 1e-5) report.badEnd++;
  }
}
console.log('EDGE-MID', JSON.stringify(report));
assert.equal(report.badProj, 0, `弯边中点跑到弦外 ${report.badProj}/${report.curved} 片（对面边错位）`);
assert.equal(report.badPerp, 0, `弯边中点离弦太远 ${report.badPerp}/${report.curved} 片`);
assert.equal(report.badEnd, 0, `edgeAt 端点没回到 at() ${report.badEnd} 次`);
assert.ok(report.curved > 100, `弯边样本太少：${report.curved}`);
console.log('PASS shape edgeAt 中点落位 / 端点钉死 / 边表自洽');
