// p4c-rebuilds.test.mjs — P4c「真缺重建」新模块的纯函数单测：方阵站位 / 手绘木屋笔触 mip / 锯齿草片 / 语言胶囊。
// 只测确定性与关键不变式（视频依据见各模块文件头与 src/capabilities/p4c.js）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../townscaper-web/REACodeRefactoring');
const load = (p) => import(pathToFileURL(path.join(R, p)).href);
const PF = await load('src/badnorth/phalanx-formation.js');
const PC = await load('src/build/painted-cabin.js');
const JG = await load('src/terrain/jagged-grass.js');
const LC = await load('src/ui/lang-capsule.js');

test('方阵：3×3 九槽确定性、互不重叠、全队同朝向、第 0 排在最前', () => {
  const opts = { x: 2, y: 1, z: -3, facing: 0.7 };
  const s = PF.phalanxSlots(opts);
  assert.equal(s.length, 9);
  assert.deepEqual(PF.phalanxSlots(opts), s);
  assert.ok(PF.minSlotGap(s) >= PF.UNIT.bodyW, '槽间距小于兵身宽');
  assert.ok(Math.abs(PF.minSlotGap(s) - PF.PHALANX.spacing) < 1e-9);
  assert.ok(s.every((q) => q.facing === opts.facing));
  const ahead = (q) => (q.x - opts.x) * Math.sin(opts.facing) + (q.z - opts.z) * Math.cos(opts.facing);
  const byRow = [0, 1, 2].map((r) => s.filter((q) => q.row === r).map(ahead));
  assert.ok(Math.min(...byRow[0]) > Math.max(...byRow[1]) && Math.min(...byRow[1]) > Math.max(...byRow[2]));
  assert.throws(() => PF.phalanxSlots({ spacing: 0 }), RangeError);
});

test('方阵：分层兵模零件按层序叠，披风在身后逐片变宽；朝向 gizmo 箭头沿朝向', () => {
  const [slot] = PF.phalanxSlots({ facing: 1.2 });
  const parts = PF.unitLayers(slot);
  assert.deepEqual(parts.map((p) => p.layer), [0, 1, 2, 3, 4, 5]);
  const f = [Math.sin(1.2), Math.cos(1.2)], back = (p) => -((p.center[0] - slot.x) * f[0] + (p.center[2] - slot.z) * f[1]);
  const cloaks = parts.filter((p) => p.name.startsWith('cloak'));
  for (let i = 1; i < cloaks.length; i++) { assert.ok(back(cloaks[i]) > back(cloaks[i - 1])); assert.ok(cloaks[i].size[0] > cloaks[i - 1].size[0]); }
  assert.ok(back(cloaks[0]) > PF.UNIT.bodyD / 2);
  const g = PF.facingGizmo(slot), [b, t] = g.shaft;
  assert.ok(Math.abs(Math.atan2(t[0] - b[0], t[2] - b[2]) - 1.2) < 1e-9);
  assert.ok(g.stem[0][1] >= PF.headTop(slot) - 1e-12 && g.stem[1][1] > g.stem[0][1]);
});

test('方阵：navmesh 三角化面积守恒，共享边去重', () => {
  const quad = { pts: [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1.3, z: 1 }, { x: 0, z: 1 }], y: 0 };
  const pent = { pts: [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2.5, z: 1 }, { x: 1, z: 2 }, { x: -0.5, z: 1 }], y: 0 };
  const shoelace = (p) => Math.abs(p.pts.reduce((s, a, i) => { const b = p.pts[(i + 1) % p.pts.length]; return s + a.x * b.z - b.x * a.z; }, 0)) / 2;
  for (const p of [quad, pent]) {
    const t = PF.navTriangles([p]);
    assert.equal(t.length, p.pts.length - 2);
    assert.ok(Math.abs(t.reduce((s, x) => s + PF.triArea(x), 0) - shoelace(p)) < 1e-9);
  }
  assert.equal(PF.triangleEdges(PF.navTriangles([quad])).length, 5);
});

test('手绘木屋：笔触 mip 链逐级尺寸减半、确定性，中景笔触保持率高于 box 且远级平均不偏', () => {
  const L = PC.paintWall({ size: 64, seed: 3, window: true });
  assert.deepEqual(Array.from(PC.paintWall({ size: 64, seed: 3, window: true }).ink), Array.from(L.ink));
  const S = PC.strokeMips(L), B = PC.boxMips(L);
  assert.deepEqual(S.map((l) => l.w), [64, 32, 16, 8, 4, 2, 1]);
  for (let i = 1; i < S.length; i++) assert.equal(S[i].w, S[i - 1].w >> 1);
  assert.deepEqual(Array.from(PC.strokeMips(L)[2].data), Array.from(S[2].data));
  const r1 = PC.strokeRetention(S[1]), b1 = PC.strokeRetention(S[1], B[1]);
  assert.ok(r1 >= 0.6, 'level1 保持率 ' + r1);
  assert.ok(r1 > b1 + 0.1, `level1 ${r1} vs box ${b1}`);
  assert.ok(PC.strokeRetention(S[2]) > PC.strokeRetention(S[2], B[2]));
  const far = S.length - 1;
  assert.ok(Math.abs(PC.strokeContrast(S[far]).mean - PC.strokeContrast(B[far]).mean) < 0.02, '远级平均亮度偏离 box');
  const roof = PC.strokeMips(PC.paintRoof({ seed: 2 }));
  assert.ok(PC.strokeRetention(roof[1]) > PC.strokeRetention(roof[1], PC.boxMips(PC.paintRoof({ seed: 2 }))[1]));
});

// 两个相邻单位方格：A=(0..1)×(0..1)，B=(1..2)×(0..1)，共享边 p1–p2。
const P = [[0, 0], [1, 0], [1, 1], [0, 1], [2, 0], [2, 1]].map(([x, z], id) => ({ id, x, z }));
const twoCells = (aRev = false) => {
  const A = { id: 0, n: 4, cx: 0.5, cz: 0.5, pts: [P[0], P[1], P[2], P[3]], edgeNeighbors: [-1, 1, -1, -1] };
  if (aRev) { A.pts = [P[0], P[3], P[2], P[1]]; A.edgeNeighbors = [-1, -1, 1, -1]; }
  return [A, { id: 1, n: 4, cx: 1.5, cz: 0.5, pts: [P[1], P[4], P[5], P[2]], edgeNeighbors: [-1, -1, -1, 0] }];
};

test('锯齿草片：只在外缘出齿，齿尖全在格外，齿数 = Σceil(边长/齿长)，与遍历方向无关', () => {
  const cells = twoCells();
  const flat = JG.grassBoundary(cells, () => true, () => 1);
  assert.equal(flat.length, 6, '同高共享边不该出齿');
  const lower = JG.grassBoundary(cells, (id) => id === 0, (id) => (id === 0 ? 2 : 1));
  assert.equal(lower.length, 4, 'B 更低 → A 的共享边也是外缘');
  const shared = lower.find((e) => Math.min(e.a.id, e.b.id) === 1 && Math.max(e.a.id, e.b.id) === 2);
  assert.ok(shared && shared.nx > 0.99, '共享边法线朝 +x（指向格外）');
  const teeth = JG.jaggedTeeth(lower, { tooth: 0.11 });
  assert.equal(teeth.length, 4 * Math.ceil(1 / 0.11));
  for (const t of teeth) {
    const E = lower[t.edge], out = (t.tip[0] - (t.base0[0] + t.base1[0]) / 2) * E.nx + (t.tip[1] - (t.base0[1] + t.base1[1]) / 2) * E.nz;
    assert.ok(out > 0 && t.depth >= JG.GRASS_STYLE.depth * JG.GRASS_STYLE.minK - 1e-12 && t.depth <= JG.GRASS_STYLE.depth + 1e-12);
  }
  assert.deepEqual(JG.jaggedTeeth(lower), JG.jaggedTeeth(lower));
  const key = (ts) => ts.map((t) => t.tip.map((v) => v.toFixed(9)).join(',')).sort();
  const rev = JG.jaggedTeeth(JG.grassBoundary(twoCells(true), (id) => id === 0, (id) => (id === 0 ? 2 : 1)));
  assert.deepEqual(key(rev), key(teeth), '正反遍历齿形不同');
});

test('语言胶囊：11 种语言按片中帧序，next×11 / prev×11 回到起点，外框与标签无关', () => {
  assert.equal(LC.CAPSULE_LANGS.length, 11);
  assert.deepEqual(LC.CAPSULE_LANGS.map((l) => l.label), ['English', 'Français', 'Italiano', 'Deutsch', 'Español', '日本語', 'Português', 'Русский', '简体中文', '繁體中文', '한국어']);
  assert.ok(LC.CAPSULE_LANGS.every((l, i) => i === 0 || l.frame > LC.CAPSULE_LANGS[i - 1].frame) && LC.WRAP_FRAME > LC.CAPSULE_LANGS.at(-1).frame);
  let s = LC.initState(3), seen = new Set();
  for (let i = 0; i < 11; i++) { s = LC.reduce(s, { type: 'next' }); seen.add(LC.labelOf(s)); }
  assert.equal(s.index, 3); assert.equal(seen.size, 11); assert.equal(s.clicks, 11);
  for (let i = 0; i < 11; i++) s = LC.reduce(s, { type: 'prev' });
  assert.equal(s.index, 3);
  assert.equal(LC.reduce(LC.initState(10), { type: 'next' }).index, 0);
  assert.equal(LC.reduce(LC.initState(0), { type: 'prev' }).index, 10);
  assert.equal(LC.reduce(s, { type: 'nope' }), s);
  const d = LC.measuredDwells();
  assert.equal(d.frames.reduce((a, b) => a + b, 0), LC.WRAP_FRAME);
  assert.equal(d.medianFrames, 10);
  assert.equal(LC.autoIndexAt(0, 0.3), 0); assert.equal(LC.autoIndexAt(0.3 * 11, 0.3), 0); assert.equal(LC.autoIndexAt(0.3 * 12.5, 0.3), 1);
  const layouts = LC.CAPSULE_LANGS.map((l) => LC.capsuleLayout(l.label));
  for (const L of layouts) {
    assert.deepEqual(L.outline, layouts[0].outline); assert.deepEqual(L.leftArrow, layouts[0].leftArrow); assert.deepEqual(L.rightArrow, layouts[0].rightArrow);
    assert.ok(L.text.x0 > L.leftArrow[1][0] && L.text.x1 < L.rightArrow[1][0], '文字压到箭头');
    assert.ok(Math.abs((L.text.x0 + L.text.x1) / 2 - L.w / 2) < 1e-9);
  }
  assert.equal(LC.textAdvance('日本語', 10), 30); assert.equal(LC.textAdvance('English', 10), 42);
  assert.equal(LC.hitArrow(3, 13), 'prev'); assert.equal(LC.hitArrow(150, 13), 'next'); assert.equal(LC.hitArrow(77, 13), null);
});
