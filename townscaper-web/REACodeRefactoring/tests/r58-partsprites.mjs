// 第 58 批 c3：原版 REACode/src/partsprites.js → src/ui/part-sprites.js 实跑对照
// （847717312912211970：一张图集、一个身体、可替换部件——64 种变体不新增贴图）。node 里用记录调用的假 canvas 对照绘制序列。
import assert from 'node:assert/strict';
import { deepSame } from './r58-port-helpers.mjs';

function fakeCtx(log) {
  return new Proxy({}, {
    get(t, k) { if (k in t) return t[k]; return (...args) => { log.push([k, ...args.map((a) => (a && a.__canvas ? 'canvas' : a))]); }; },
    set(t, k, v) { log.push(['set', k, v]); t[k] = v; return true; },
  });
}
const logs = [];
globalThis.document = { createElement: () => { const log = []; logs.push(log); return { __canvas: true, width: 0, height: 0, getContext: () => fakeCtx(log) }; } };
const R = await import('../src/ui/part-sprites.js');
const O = await import('../../REACode/src/partsprites.js');
let n = 0;
deepSame(R.CELL, O.CELL); deepSame(R.SLOTS, O.SLOTS); deepSame(R.VARIANTS, O.VARIANTS); n += 3;
const aR = R.buildAtlas(), aO = O.buildAtlas();
assert.equal(logs.length, 2); n++;
deepSame(logs[0], logs[1]); n++;
assert.ok(logs[0].length > 50, '图集真画了部件'); n++;
assert.equal(R.buildAtlas(), aR, '图集只造一次'); n++;
assert.deepEqual([aR.w, aR.h], [aO.w, aO.h]); n++;
deepSame(R.allVariants(), O.allVariants()); n++;
assert.equal(R.allVariants().length, 32, 'body 恒在 + 5 个部件自由 = 2^5'); n++;
deepSame(R.atlasIdentity(), O.atlasIdentity()); n++;
for (const { variant: v } of R.allVariants()) for (const flipX of [false, true]) {
  const lR = [], lO = [];
  const rR = R.assemble(fakeCtx(lR), v, 40, 80, 1.3, { flipX }), rO = O.assemble(fakeCtx(lO), v, 40, 80, 1.3, { flipX });
  deepSame(rR, rO); deepSame(lR, lO);
  assert.equal(rR.draws, 1 + Object.values(v).filter(Boolean).length);
}
n++;
assert.equal(logs.length, 2, 'assemble 不新建 canvas'); n++;
console.log(`r58-partsprites: ${n} 项断言通过`);
