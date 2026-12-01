// r349 · src/build/splice-polygon-c09.js 的纯逻辑最小用例（不依赖浏览器 / World）。
// 背景：这条模块原来只有 tests/splice-polygon-c09-browser.cjs 一支验收，而那支要真实地形的
// 「大块同层平顶」，实验页的默认世界已经没有这种台地（见 artifacts/coverage/1584623053061099520-review-r349.md），
// 于是模块的成功路径没有任何可重跑的测试。这里手搓一块 10×10 的平整方格顶面（角点 id 共享、格心扇三角，
// 与 terrainmesh 同口径）直接喂 spliceFootprint，把「任意轮廓拼进平面网格」这段纯几何钉住。
import assert from 'node:assert/strict';
import { spliceFootprint, ringArea2, pointInPoly } from '../src/build/splice-polygon-c09.js';

const U = 0.5;                                    // 格边长（世界单位）
const N = 10;                                     // 10×10 格 ⇒ 5×5 的平顶
const vid = new Map();
const verts = [], tris = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  // 四个角点（世界坐标 x / z），共享 id 才能共形
  const ring = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => {
    const k = a + ',' + b;
    if (!vid.has(k)) { vid.set(k, verts.length); verts.push([(a - N / 2) * U, (b - N / 2) * U]); }
    return vid.get(k);
  });
  const ci = verts.length;
  verts.push([ring.reduce((s, k) => s + verts[k][0], 0) / 4, ring.reduce((s, k) => s + verts[k][1], 0) / 4]);
  for (let e = 0; e < 4; e++) tris.push([ci, ring[e], ring[(e + 1) % 4]]);
}

// 片子里那块白框：6 点、1 个凹口、横跨多格
const SHAPE = [[-0.8, -0.55], [0.8, -0.55], [0.8, 0.1], [0.25, 0.1], [0.25, 0.55], [-0.8, 0.55]];

const res = spliceFootprint({ verts, tris }, SHAPE);
const T = (t) => t.map((k) => res.verts[k]);
const area = (t) => { const [a, b, c] = T(t); return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; };
const sumRemoved = res.removed.reduce((s, t) => s + area(res.tris[t]), 0);
const sumFresh = res.fresh.reduce((s, t) => s + area(t), 0);

// ① 面积守恒：被替换掉的扇形面积 = 新三角 + 占地洞（口径同浏览器测试的 areaCheck）
const areaCheck = res.areaR - res.areaNew - res.areaPoly;
assert.ok(Math.abs(areaCheck) < 1e-9, `面积守恒 ${areaCheck}`);
assert.ok(Math.abs(sumRemoved - res.areaR) < 1e-9, `removed 面积对账 ${sumRemoved} vs ${res.areaR}`);
assert.ok(Math.abs(sumFresh - res.areaNew) < 1e-9, `fresh 面积对账 ${sumFresh} vs ${res.areaNew}`);

// ② 占地原样进洞：6 点、1 个凹口、点都在包里
assert.equal(res.poly.length, 6, '占地 6 点');
let concave = 0;
for (let i = 0; i < res.poly.length; i++) {
  const a = res.poly[(i + res.poly.length - 1) % res.poly.length], b = res.poly[i], c = res.poly[(i + 1) % res.poly.length];
  if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-9) concave++;
}
assert.equal(concave, 1, '1 个凹口');
assert.ok(Math.abs(ringArea2(res.poly) - Math.abs(ringArea2(SHAPE))) < 1e-12, '占地面积不变');
for (const p of res.poly) assert.ok(pointInPoly(p, SHAPE) || SHAPE.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-12), '占地点没跑出原多边形');

// ③ 三类三角都在、R 外原样保留、没有夹点式退化
assert.ok(res.removed.length > 0 && res.fresh.length > 0 && res.kept.length > 0, '三类三角都有');
assert.equal(res.kept.length + res.removed.length, tris.length, 'kept + removed == 输入三角数');
assert.ok(res.minAngleDeg > 1, `最小角 ${res.minAngleDeg}°`);
assert.ok(res.outer.length >= 8, `外环 ${res.outer.length} 点`);

// ④ 幂等：同一输入再跑一遍读数一致
const res2 = spliceFootprint({ verts, tris }, SHAPE);
assert.equal(res2.fresh.length, res.fresh.length, '重复调用 fresh 数一致');
assert.equal(res2.kept.length, res.kept.length, '重复调用 kept 数一致');
assert.equal(res2.grown, res.grown, '重复调用 grown 一致');

// ⑤ 失败路径要带 reason（口径 201：闸门必须输出闸门名与原因）
//    把占地挪到平面网格外面 —— 应该抛 footprint off mesh，而不是静默成功
assert.throws(() => spliceFootprint({ verts, tris }, SHAPE.map(([x, z]) => [x + 40, z])), /footprint off mesh/, '越界占地要报错');

console.log('PASS splice-polygon-c09 flat', JSON.stringify({
  trisIn: tris.length, kept: res.kept.length, removed: res.removed.length, fresh: res.fresh.length,
  outer: res.outer.length, hole: res.hole.length, grown: res.grown, minAngle: +res.minAngleDeg.toFixed(2),
  areaR: +res.areaR.toFixed(4), areaNew: +res.areaNew.toFixed(4), areaPoly: +res.areaPoly.toFixed(4), areaCheck,
}));
