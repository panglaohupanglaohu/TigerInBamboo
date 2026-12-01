// R57 build 组：candleprops（帖子 1022855252574437376）——11 根白蜡烛，杆上 30% 实心再渐隐，焰三层色，各自闪烁相位。
import assert from 'node:assert/strict';
import * as CP from '../src/life/candle-props.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { testWorld, runLayer } from './r57-build-helpers.mjs';

const spots = Array.from({ length: 11 }, (_, i) => [40 + i * 30, 200]);
const list = CP.makeCandles({ spots, scale: 1 });
assert.equal(list.length, 11);
for (const c of list) {
  assert.ok(Math.abs(c.tilt) <= CP.MEASURED.tiltMax);
  assert.ok(c.h >= CP.MEASURED.shaftH * 0.9 && c.h <= CP.MEASURED.shaftH * 1.1);
  assert.ok(c.w >= CP.MEASURED.shaftW * 0.92 && c.w <= CP.MEASURED.shaftW * 1.08);
}
assert.ok(new Set(list.map((c) => c.phase.toFixed(3))).size === 11, '闪烁不同步');
assert.deepEqual(CP.makeCandles({ spots, seed: 23 }), list, '同种子可复现');

const w = testWorld(), got = CP.candleSpotsFromWorld(w);
assert.equal(got.length, 11);
assert.equal(new Set(got.map((s) => s.cell)).size, 11, '不重复落格');
for (const s of got) { assert.ok(w.topIsBuilt(w.cells[s.cell])); assert.equal(s.y, w.top(w.cells[s.cell]) * 0.5); }

const cap = CAPS.find((c) => c.meta.id === 'build.candles');
assert.equal(cap.match(w, {}, {}).length, 11);
const { layer, meshes } = await runLayer('candles', w, 30);
assert.equal(layer.count, 11);
assert.equal(meshes.length, 11);
layer.dispose();
console.log('candle-props ok');
