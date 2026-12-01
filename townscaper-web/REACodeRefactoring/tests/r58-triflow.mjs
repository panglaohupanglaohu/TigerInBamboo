// 第 58 批 c3：原版 REACode/src/triflow.js → src/badnorth/tri-flow.js 实跑对照
// （810157485638189056 三角图上的「流体」寻路；816743289500106752 三组各 100 兵的流场）。
import assert from 'node:assert/strict';
import * as R from '../src/badnorth/tri-flow.js';
import * as O from '../../REACode/src/triflow.js';
import { deepSame } from './r58-port-helpers.mjs';

let n = 0;
deepSame(R.CORRIDOR_SPEC, O.CORRIDOR_SPEC); n++;
const W = 48, H = 48;
const mR = R.makeMask(W, H), mO = O.makeMask(W, H);
deepSame(mR, mO); n++;
const fR = new R.TriField(W, H, mR), fO = new O.TriField(W, H, mO);
deepSame(fR, fO, '$', new Set(['mask'])); n++;
assert.ok(fR.n > 500); n++;
const goalsR = [fR.locate(0.85 * W, 0.44 * H)], goalsO = [fO.locate(0.85 * W, 0.44 * H)];
assert.equal(goalsR[0], goalsO[0]); assert.ok(goalsR[0] >= 0); n += 2;
for (const mode of ['fluid', 'discrete']) {
  const flR = new R.FlowField(fR, goalsR, { mode }), flO = new O.FlowField(fO, goalsO, { mode });
  deepSame(flR.dist, flO.dist); deepSame(flR.dir, flO.dir); n += 2;
  assert.ok(flR.dist instanceof Float64Array, 'dijkstra 用 Float64'); n++;
  for (const st of [[0.12 * W, 0.18 * H], [0.30 * W, 0.78 * H], [0.44 * W, 0.40 * H]]) {
    const wR = R.walk(fR, flR, st), wO = O.walk(fO, flO, st);
    deepSame(wR, wO); n++;
  }
}
const flowsR = [0.88, 0.10, 0.30].map((x, i) => new R.FlowField(fR, [fR.locate(x * W, [0.44, 0.18, 0.78][i] * H)]));
const flowsO = [0.88, 0.10, 0.30].map((x, i) => new O.FlowField(fO, [fO.locate(x * W, [0.44, 0.18, 0.78][i] * H)]));
const cR = new R.Crowd(fR, flowsR, { groups: 3, per: 60, seed: 4 }), cO = new O.Crowd(fO, flowsO, { groups: 3, per: 60, seed: 4 });
for (let f = 0; f < 240; f++) { cR.step(1 / 60); cO.step(1 / 60); }
deepSame(cR.agents, cO.agents); n++;
assert.deepEqual([cR.arrived, cR.minSep, cR.t], [cO.arrived, cO.minSep, cO.t]); n++;
console.log(`r58-triflow: ${n} 项断言通过（三角 ${fR.n}，到达 ${cR.arrived}/${cR.agents.length}）`);
