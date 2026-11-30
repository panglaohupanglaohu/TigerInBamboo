// 第 58 批 c3：原版 REACode/src/repeatbreak.js → src/core/repeat-break.js 实跑对照
// （1061229717582475264 / 1061227418961219585：同一张贴图换四套缩放/偏移/旋转混铺，压掉自相关峰）。
import assert from 'node:assert/strict';
import * as R from '../src/core/repeat-break.js';
import * as O from '../../REACode/src/repeatbreak.js';
import { deepSame } from './r58-port-helpers.mjs';

let n = 0;
for (const opt of [{}, { size: 32, period: 8, seed: 9 }]) { deepSame(R.makePeriodicTexture(opt), O.makePeriodicTexture(opt)); n++; }
const tex = R.makePeriodicTexture();
const f = R.tileField(tex, { w: 128, h: 128 }); deepSame(f, O.tileField(tex, { w: 128, h: 128 })); n++;
const s = R.tileSingle(tex, { w: 128, h: 128 }); deepSame(s, O.tileSingle(tex, { w: 128, h: 128 })); n++;
const ac = R.autocorrX(s); deepSame(ac, O.autocorrX(s)); n++;
deepSame(R.peakCorr(ac), O.peakCorr(ac)); n++;
const au = R.audit(); deepSame(au, O.audit()); n++;
const [single, mixed] = au.rows;
assert.ok(mixed.peak < single.peak, `混铺自相关峰 ${mixed.peak} < 单铺 ${single.peak}`); n++;
console.log(`r58-repeatbreak: ${n} 项断言通过（自相关峰 单套 ${single.peak} → 四套 ${mixed.peak}）`);
