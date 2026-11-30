// 第 58 批 c1：原版 engine/props.js → R src/core/wall-props.js 逐项对照。
// 1205416648397721601「place as many props as it can without overlap … no longer skewed when placed on skewed tiles」；
// 1205422438437273601「stencil buffer shenanigans to punch holes in the zbuffer」。
import assert from 'node:assert/strict';
import { loadThree } from './r58-c1-helpers.mjs';
const THREE = await loadThree();
const REF = await import('../../REACode/engine/props.js');
const R = await import('../src/core/wall-props.js');

for (const k of Object.keys(REF)) assert.equal(typeof R[k], typeof REF[k], `原版导出 ${k} 在 R 中可用`);
assert.equal(R.placeWallProps, R.placeProps);
let n = 0, doors = 0;
for (let i = 0; i < 300; i++) {
  const a = { x: Math.sin(i) * 2, z: Math.cos(i * 1.3) }, b = { x: a.x + 0.2 + (i % 9) * 0.12, z: a.z + ((i % 5) - 2) * 0.17 };
  const fa = REF.wallFrame(a, b), fb = R.wallFrame(a, b);
  for (const k of ['len', 'ux', 'uz', 'nx', 'nz']) assert.equal(fb[k], fa[k]);
  const y0 = (i % 4) * 0.5, y1 = y0 + 0.1 + (i % 7) * 0.12;
  const opts = { seed: i, door: i % 2 === 0, margin: 0.035 + (i % 3) * 0.01 };
  const pa = REF.placeProps(fa, y0, y1, opts), pb = R.placeProps(fb, y0, y1, opts);
  assert.deepEqual(pb, pa, `第 ${i} 面墙摆放一致`);
  for (const r of pb) {
    assert.deepEqual(R.rectCorners(fb, r, 0.01), REF.rectCorners(fa, r, 0.01));
    // "no longer skewed"：竖边与重力平行（同 xz），底边水平（同 y）
    const c = R.rectCorners(fb, r);
    assert.ok(c[0][0] === c[1][0] && c[0][2] === c[1][2] && c[0][1] === c[3][1]);
    if (r.kind === 'door') { doors++; assert.equal(r.y0, y0, '门在墙脚'); }
  }
  // 不重叠（含 margin）
  for (let p = 0; p < pb.length; p++) for (let q = p + 1; q < pb.length; q++) {
    const A = pb[p], B = pb[q];
    assert.ok(!(A.u1 > B.u0 && A.u0 < B.u1 && A.y1 > B.y0 && A.y0 < B.y1), '道具不重叠');
  }
  n += pb.length;
}
assert.ok(n > 300 && doors > 20, `共摆 ${n} 个、门 ${doors}`);
const h0 = REF.makeHolePair(), h1 = R.makeHolePair();
for (const k of ['colorWrite', 'depthWrite', 'stencilWrite', 'stencilRef', 'stencilFunc', 'stencilZPass']) assert.equal(h1.cutter[k], h0.cutter[k], `cutter.${k}`);
for (const k of ['stencilWrite', 'stencilRef', 'stencilFunc', 'stencilFail', 'stencilZFail', 'stencilZPass']) assert.equal(h1.wall[k], h0.wall[k], `wall.${k}`);
assert.equal(h1.wall.stencilFunc, THREE.NotEqualStencilFunc, '墙在洞口处 stencil NotEqual 拒绘');
console.log('r58-props ok', n, doors);
