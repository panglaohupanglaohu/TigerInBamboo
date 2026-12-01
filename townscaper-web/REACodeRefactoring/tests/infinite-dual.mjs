// 1151770831619534848「the black and the white grid are *dual* to each other」—— 对偶的硬判据（不靠肉眼）。
// 判据三条：
//   ① 对偶顶点数 = 主格数（一主格一个对偶顶点 = 主格形心），且对偶顶点落不到任何主顶点上（min 距离 > 0.15 格）；
//   ② 对偶面数 = 内部主顶点数（一内部主顶点一个对偶面）；
//   ③ 每一条对偶边**恰好穿过一条主边**（真穿越 = 两段端点分居两侧），既不许零穿越（那是对偶画错了格）也不许多穿越。
import assert from 'node:assert/strict';
import { buildInfinite, quadDual } from '../src/core/infinite.js';

const inf = buildInfinite({ N: 4, L: 1, rings: 2 });
const at = inf.versions.blend;
const dual = quadDual(inf.quads, at);

// 主边去重
const pe = new Map();
for (const qd of inf.quads) for (let i = 0; i < 4; i++) {
  const a = qd[i], b = qd[(i + 1) % 4];
  const k = a.id < b.id ? a.id + ',' + b.id : b.id + ',' + a.id;
  if (!pe.has(k)) pe.set(k, [at(a), at(b)]);
}
const P = [...pe.values()];

// 内部主顶点 = 不落在「只被一个格用到的边」上的顶点（即不靠外圈的顶点）；与 quadDual 的口径一致
const use = new Map();
for (const qd of inf.quads) for (let i = 0; i < 4; i++) {
  const a = qd[i], b = qd[(i + 1) % 4];
  const k = a.id < b.id ? a.id + ',' + b.id : b.id + ',' + a.id;
  use.set(k, (use.get(k) || 0) + 1);
}
const rim = new Set();
for (const [k, n] of use) if (n === 1) for (const id of k.split(',')) rim.add(+id);
const interior = [...new Set(inf.quads.flat().map((v) => v.id))].filter((id) => !rim.has(id)).length;

const cross = (p, q, r, s) => {
  const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return d(r, s, p) * d(r, s, q) < 0 && d(p, q, r) * d(p, q, s) < 0;
};

assert.equal(dual.vertices.length, inf.quads.length, '一个主格一个对偶顶点');
assert.equal(dual.faces.length, interior, `对偶面 ${dual.faces.length} != 内部主顶点 ${interior}`);

let dualEdges = 0, one = 0, none = 0, many = 0;
for (const f of dual.faces) {
  for (let i = 0; i < f.pts.length; i++) {
    const p = f.pts[i], q = f.pts[(i + 1) % f.pts.length];
    dualEdges++;
    let n = 0;
    for (const [a, b] of P) if (cross(p, q, a, b)) n++;
    if (n === 0) none++; else if (n === 1) one++; else many++;
  }
}
assert.equal(none, 0, `有 ${none} 条对偶边没穿过任何主边（画错格）`);
assert.equal(many, 0, `有 ${many} 条对偶边穿过多条主边`);
assert.equal(one, dualEdges, `穿越 ${one}/${dualEdges}`);

let minToVertex = Infinity;
for (const c of dual.vertices) {
  let best = Infinity;
  for (const v of inf.verts) { const [x, z] = at(v); best = Math.min(best, Math.hypot(x - c[0], z - c[1])); }
  minToVertex = Math.min(minToVertex, best);
}
assert.ok(minToVertex > 0.15, `对偶顶点离主顶点只有 ${minToVertex.toFixed(4)} 格（应落在主格内部）`);

// 每个对偶面都是凸的简单多边形（角度同号），否则「黑网」会出现自交
let nonConvex = 0;
for (const f of dual.faces) {
  const pts = f.pts, n = pts.length;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], c = pts[(i + 2) % n];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cr) < 1e-12) continue;
    const s = Math.sign(cr);
    if (!sign) sign = s; else if (s !== sign) { nonConvex++; break; }
  }
}
assert.equal(nonConvex, 0, `有 ${nonConvex} 个对偶面非凸/自交`);

console.log('PASS infinite-dual', JSON.stringify({
  quads: inf.quads.length, dualVerts: dual.vertices.length, dualFaces: dual.faces.length,
  interiorPrimalVerts: interior, dualEdges, crossings: one, minDualToPrimalVertex: +minToVertex.toFixed(4), nonConvex,
}));
