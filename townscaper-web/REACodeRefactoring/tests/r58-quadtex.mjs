// 第 58 批 c3：原版 REACode/src/quadtex.js → src/core/quad-tex.js 实跑对照
// （1015149712469524480 / 999185422403055616：每张卡片一份 UV 偏移 / 流动，打散同一贴图的重复感；接缝证明只能用在 billboard 上）。
import assert from 'node:assert/strict';
import * as R from '../src/core/quad-tex.js';
import * as O from '../../REACode/src/quadtex.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { deepSame } from './r58-port-helpers.mjs';

let n = 0;
for (const [s, r] of [[7, 8], [3, 16]]) { deepSame(R.makeNoise(s, r), O.makeNoise(s, r)); n++; }
for (const opt of [{}, { seed: 5, period: 2, flowScale: 0.5 }]) { deepSame(R.buildCards(30, opt), O.buildCards(30, opt)); n++; }
const card = R.buildCards(4)[2];
for (const mode of ['uniform', 'offset', 'flow']) for (const t of [0, 1.3]) deepSame(R.cardUV(card, 0.2, 0.7, t, mode), O.cardUV(card, 0.2, 0.7, t, mode));
n++;
const sims = {};
for (const mode of ['uniform', 'offset', 'flow']) { const a = R.similarity({ mode }); deepSame(a, O.similarity({ mode })); sims[mode] = a; n++; }
deepSame(R.stretchTable(), O.stretchTable()); n++;
const grid = buildQuadGrid({ radius: 6, seed: 7 });
for (const mode of ['uniform', 'offset']) { deepSame(R.seamShare({ cells: grid.cells, mode }), O.seamShare({ cells: grid.cells, mode })); n++; }
const seamU = R.seamShare({ cells: grid.cells, mode: 'uniform' }), seamO = R.seamShare({ cells: grid.cells, mode: 'offset' });
assert.equal(seamU.seams, 0, '世界 UV 无接缝'); assert.ok(seamO.share > 0.3, `偏移后接缝占比 ${seamO.share.toFixed(2)}`); n += 2;
const au = R.audit({ cells: grid.cells }); deepSame(au, O.audit({ cells: grid.cells })); n++;
assert.equal(au.similarity[0].mean, 1); assert.ok(au.similarity[1].mean < 0.1, '偏移后认不出同一贴图'); n++;
console.log(`r58-quadtex: ${n} 项断言通过（相似度 ${au.similarity.map((s) => s.mode + '=' + s.mean.toFixed(3)).join(' ')}；offset 接缝 ${(seamO.share * 100).toFixed(0)}%）`);
