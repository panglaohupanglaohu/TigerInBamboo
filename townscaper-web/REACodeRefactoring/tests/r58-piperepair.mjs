// 第 58 批 c3：原版 REACode/src/piperepair.js → src/core/pipe-repair.js（算法）+ src/ui/pipe-repair-draw.js（画图）实跑对照
// （793806535898136576：一套很难用的管子模块集，靠自修复收敛到无漏口）。
import assert from 'node:assert/strict';
import * as R from '../src/core/pipe-repair.js';
import * as D from '../src/ui/pipe-repair-draw.js';
import * as O from '../../REACode/src/piperepair.js';
import { deepSame } from './r58-port-helpers.mjs';

let n = 0;
deepSame(R.DIRS, O.DIRS); n++;
for (const kind of ['normal', 'hard']) { deepSame(R.makeLibrary(kind), O.makeLibrary(kind)); n++; }
deepSame(R.makeGrid(), O.makeGrid()); n++;
for (const seed of [3, 4, 5]) for (const corrupt of [0, 0.25]) {
  const gR = R.generate({ seed, corrupt }), gO = O.generate({ seed, corrupt });
  deepSame(gR, gO); n++;
  const leaks = R.findLeaks(gR.g, gR.lib);
  deepSame(leaks, O.findLeaks(gO.g, gO.lib)); n++;
  if (corrupt) assert.ok(leaks.length > 0, '打乱后有漏口');
}
const rep = R.repairReport(), repO = O.repairReport();
deepSame(rep, repO, '$', new Set(['ms'])); n++;
assert.ok(rep.totalLeaksAfter < rep.totalLeaksBefore, `修复后漏口变少 ${rep.totalLeaksBefore}→${rep.totalLeaksAfter}`); n++;
// 修复 + 重连 + 统计 在同一张图上逐步对照
const gR = R.generate({ seed: 6, corrupt: 0.25 }), gO = O.generate({ seed: 6, corrupt: 0.25 });
const lib = gR.lib, libO = gO.lib;
const GR = gR.g, GO = gO.g;
const leaks0 = R.findLeaks(GR, lib);
deepSame(R.repair(GR, lib), O.repair(GO, libO), '$', new Set(['ms'])); n++;
deepSame(R.reconnect(GR, lib), O.reconnect(GO, libO), '$', new Set(['ms'])); n++;
deepSame(R.largestComponent(GR, lib), O.largestComponent(GO, libO)); n++;
deepSame(R.componentStats(GR, lib), O.componentStats(GO, libO)); n++;
deepSame(GR, GO); n++;
for (const [must, sb] of [[1, 0], [5, 2], [12, 1]]) { assert.equal(R.bestModule(lib, must, sb), O.bestModule(libO, must, sb)); }
n++;
// 画图：同一串 canvas 调用
const rec = (log) => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => log.push([k, ...a])), set: (t, k, v) => { log.push(['set', k, v]); t[k] = v; return true; } });
const l1 = [], l2 = [];
const leaks = leaks0;
D.drawPipes(rec(l1), GR, lib, { ox: 200, oy: 40, leaks, select: 3 });
O.drawPipes(rec(l2), GO, libO, { ox: 200, oy: 40, leaks, select: 3 });
deepSame(l1, l2); assert.ok(l1.length > 100); n += 2;
deepSame(D.project(1, 2, 3), O.project(1, 2, 3)); n++;
console.log(`r58-piperepair: ${n} 项断言通过（5 个种子漏口 ${rep.totalLeaksBefore}→${rep.totalLeaksAfter}，修好 ${rep.fixedPct}%）`);
