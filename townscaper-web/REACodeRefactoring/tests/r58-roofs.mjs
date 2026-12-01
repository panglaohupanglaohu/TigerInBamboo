// 第 58 批 c1：原版 engine/roofs.js → R src/build/roof-gable.js；同一批台地平顶小屋逐顶点对照。
// 陡双坡顶 + 端头墙色山墙三角（1197909675443916803 / 1189908238566903808）；门窗走 wall-props（1205416648397721601）。
import assert from 'node:assert/strict';
import { loadThree } from './r58-c1-helpers.mjs';
const THREE = await loadThree();
const REF = await import('../../REACode/engine/roofs.js');
const { buildMesa } = await import('../../REACode/engine/mesa.js');
const R = await import('../src/build/roof-gable.js');

const { town, houses } = buildMesa({ seed: 7, houses: 8 });
assert.ok(houses.length >= 4);
const same = (a, b, msg) => { assert.equal(a.length, b.length, msg); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail(`${msg} 第 ${i} 位`); };
for (const opts of [{}, { levelHeight: 0.5, rows: 5, roofHex: '#b0574a' }]) {
  const a = REF.buildHouseRoofs(town, houses, opts);
  const b = R.buildHouseRoofs(town, houses, { ...opts, convertSRGB: true });
  same(b.getAttribute('position').array, a.getAttribute('position').array, '顶点一致');
  same(b.getAttribute('color').array, a.getAttribute('color').array, 'convertSRGB 时颜色一致');
  // R 默认不转线性：颜色 = 原版颜色未转换前的值
  const c = R.buildHouseRoofs(town, houses, opts);
  same(c.getAttribute('position').array, a.getAttribute('position').array, '默认档顶点一致');
  assert.ok(c.getAttribute('color').array[0] >= a.getAttribute('color').array[0], '默认档不做 sRGB→线性（更亮）');
}
// 行为：屋脊高于墙顶，且屋脊高度 = min(0.62·size, 短边半宽·1.15)
const rb = new R.RoofBuilder({ levelHeight: 0.5 });
const h = houses[0], wall = rb.colorOf('#e7dfcc');
rb.gable(h.cell, h.top, { wallColor: wall, roofColor: rb.colorOf('#cf8672') });
const ys = rb.pos.filter((_, i) => i % 3 === 1);
assert.ok(Math.max(...ys) > h.top * 0.5 + 0.1, '陡坡顶高出墙顶');
assert.ok(rb.pos.length / 9 > 20, '瓦带 + 暗缝 + 山墙 + 脊帽成三角');
const tri = new R.RoofBuilder(); tri.tri([0, 0, 0], [1, 0, 0], [0, 0, 1], wall, 1, [0, 1, 0]);
const p = tri.pos, nY = (p[5] - p[2]) * (p[6] - p[0]) - (p[3] - p[0]) * (p[8] - p[2]);
assert.ok(nY > 0, '按 hint 自动翻转绕序，法线朝外');
console.log('r58-roofs ok', houses.length);
