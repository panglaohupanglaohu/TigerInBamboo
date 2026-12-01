// 第 58 批 c3：原版 REACode/src/navgrid.js → src/badnorth/voxel-nav.js 实跑对照
// （797119718477991936 / 807135253215199233 / 817323301357948928：多层 (x,y,z) 节点图，二维寻路会穿楼板）。
import assert from 'node:assert/strict';
import * as R from '../src/badnorth/voxel-nav.js';
import * as O from '../../REACode/src/navgrid.js';
import { deepSame } from './r58-port-helpers.mjs';

let n = 0;
deepSame(R.VILLAGE, O.VILLAGE); n++;
const sR = R.buildSolid(), sO = O.buildSolid();
deepSame(sR.solid, sO.solid); n++;
const gR = new R.NavGrid(sR), gO = new O.NavGrid(sO);
deepSame(gR.nodes, gO.nodes); deepSame(gR.adj, gO.adj); n += 2;
assert.ok(gR.n > 100); n++;
// 边权：平地 1、上下一层 1.45
assert.ok(gR.adj.flat().every(([, w]) => w === 1 || w === 1.45) && gR.adj.flat().some(([, w]) => w === 1.45)); n++;
let invalid2D = 0, compared = 0, detours = [];
for (let k = 0; k < 300; k++) {
  const s = (k * 37) % gR.n, t = (k * 101 + 13) % gR.n;
  const a = gR.astar(s, t), b = gO.astar(s, t);
  deepSame(a, b);
  assert.equal(gR.isPathValid(a), gO.isPathValid(b));
  if (a) { assert.ok(gR.isPathValid(a)); compared++; }
  const a2 = gR.astar2D(s, t), b2 = gO.astar2D(s, t);
  deepSame(a2, b2);
  if (a2 && !gR.isPathValid(a2)) invalid2D++;
  if (a && a2) detours.push(a.length / a2.length);
}
n += 3;
// 原文「比想象中麻烦」：二维最短路在多层村子上会给出走不通的路
assert.ok(compared > 100 && invalid2D > 0, `3D 有路 ${compared}，2D 非法 ${invalid2D}`); n++;
assert.equal(gR.find(-1, 0, 0), -1); n++;
// Squad：同一个随机源，逐帧位置一致；速度 2.4 节点/秒
const lcg = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
const paths = [gR.astar(0, gR.n - 1), gR.astar(5, gR.n >> 1)].filter(Boolean);
const qR = new R.Squad(gR, paths, { per: 50, rng: lcg(3) }), qO = new O.Squad(gO, paths, { per: 50, rng: lcg(3) });
assert.equal(qR.speed, 2.4); n++;
for (let f = 0; f < 400; f++) { assert.equal(qR.step(1 / 30), qO.step(1 / 30)); }
deepSame(qR.agents, qO.agents); n++;
assert.ok(qR.arrived > 0); n++;
deepSame(R.Squad.posAt(gR, paths[0], 1.5), O.Squad.posAt(gO, paths[0], 1.5)); n++;
console.log(`r58-navgrid: ${n} 项断言通过（3D 路 ${compared} 条，2D 穿模 ${invalid2D} 条，平均 3D/2D 步数比 ${(detours.reduce((a, b) => a + b, 0) / detours.length).toFixed(2)}）`);
