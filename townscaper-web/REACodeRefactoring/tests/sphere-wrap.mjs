import assert from 'node:assert/strict'; import fs from 'node:fs';
import { makeSpherePatch, mapPoint } from '../src/sphere/world-sphere.js';
import { makeWrapPatch, bendPositions, bendNormals, wrapStats, wrapGeometry } from '../src/sphere/sphere-wrap.js';

const R = 12, patch = makeWrapPatch({ R });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

// A. 北极点与径向恒等式：平面 (0,0,0) → 球面北极 (0,0,0)；任意 (x,y,z) 贴球后 |p-center| = R+y
{ const src = new Float32Array([0, 0, 0]);
  const bent = bendPositions(src, patch);
  assert.ok(len([bent[0], bent[1], bent[2]]) < 1e-12, '平面原点是球面北极');
  let maxErr = 0;
  const big = new Float32Array(3000);
  for (let i = 0; i < 1000; i++) { big[i * 3] = Math.sin(i * 1.7) * 5.5; big[i * 3 + 1] = (i % 7) * 0.5; big[i * 3 + 2] = Math.cos(i * 0.9) * 5.5; }
  const bb = bendPositions(big, patch);
  for (let i = 0; i < 1000; i++) {
    const p = [bb[i * 3], bb[i * 3 + 1], bb[i * 3 + 2]];
    const c = [0, -R, 0];
    maxErr = Math.max(maxErr, Math.abs(len([p[0] - c[0], p[1] - c[1], p[2] - c[2]]) - (R + big[i * 3 + 1])));
  }
  assert.ok(maxErr < 1e-5, '径向恒等式 |p-center|=R+y，最大偏差 ' + maxErr);
  console.log('PASS 北极与径向恒等式：1000 点 maxΔ=' + maxErr.toExponential(2) + '（原点即北极）'); }

// B. 等距映射：平面沿 x 走 d ⇒ 与 up 的球面角距 = d/R；且与 mapPoint 严格同值
{ let maxAng = 0, maxSame = 0;
  for (const d of [0.5, 1, 2.5, 5, 7.9]) {
    const p = mapPoint(patch, d, 0, { mode: 'sphere' });
    const rel = [p[0], p[1] + R, p[2]];   // 相对球心 (0,-R,0) 的径向
    const ang = Math.acos(Math.max(-1, Math.min(1, dot([rel[0] / len(rel), rel[1] / len(rel), rel[2] / len(rel)], [0, 1, 0]))));
    maxAng = Math.max(maxAng, Math.abs(ang - d / R));
    const viaArr = bendPositions(new Float32Array([d, 0, 0]), patch);
    maxSame = Math.max(maxSame, Math.abs(viaArr[0] - p[0]) + Math.abs(viaArr[1] - p[1]) + Math.abs(viaArr[2] - p[2]));
  }
  assert.ok(maxAng < 1e-6, '等距角距 d/R，最大偏差 ' + maxAng);
  assert.ok(maxSame < 1e-5, '与 mapPoint 同值（Float32Array 存回，容差 1e-5），最大差 ' + maxSame);
  console.log('PASS 等距映射：σ=d/R maxΔ=' + maxAng.toExponential(2) + '，与 mapPoint 同值 maxΔ=' + maxSame.toExponential(2)); }

// C. 接缝：相邻格共享的同一角点必须贴到同一点；量具能抓到被破坏的那一个
{ const src = new Float32Array([
      0, 0, 0, 1, 0, 0, 0, 0, 1,      // 三角 A
      1, 0, 0, 1, 0, 1, 0, 0, 1,      // 三角 B：与前一个共用 (1,0,0) 与 (0,0,1)
      2, 0, 2, 2, 0.5, 2, 1, 0.5, 2,  // 三角 C：孤立（含不同高度）
    ]);
  const nrm = new Float32Array(src.length).fill(0).map((v, i) => (i % 3 === 1 ? 1 : 0));
  const bent = bendPositions(src, patch), bentN = bendNormals(src, nrm, patch);
  const st = wrapStats(src, nrm, bent, bentN, patch);
  assert.equal(st.seamMismatch, 0, '共享角点贴球后逐位相同');
  assert.equal(st.sharedVertices, 2, '本样本应检出 2 个重复顶点（实际 ' + st.sharedVertices + '）');
  const broken = Float32Array.from(bent); broken[3] += 1e-3;   // 手工破坏一个共享点
  assert.ok(wrapStats(src, nrm, broken, bentN, patch).seamMismatch > 0, '量具必须抓到被破坏的接缝');
  console.log('PASS 接缝：共享顶点 ' + st.sharedVertices + ' / 不符 ' + st.seamMismatch + '，破坏后量具报 ' + wrapStats(src, nrm, broken, bentN, patch).seamMismatch); }

// D. 法线换基：平面 +Y 法线 ⇒ 该点径向单位向量（球面法线），单位长不变
{ const src = new Float32Array([0, 0, 0, 3, 0, 0, 0, 1.5, 4]);
  const nrm = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const bentN = bendNormals(src, nrm, patch);
  let maxErr = 0, maxUnit = 0;
  for (let i = 0; i < 3; i++) {
    const n = [bentN[i * 3], bentN[i * 3 + 1], bentN[i * 3 + 2]];
    const p = mapPoint(patch, src[i * 3], src[i * 3 + 2], { mode: 'sphere', y: src[i * 3 + 1] });
    const rel = [p[0], p[1] + R, p[2]];
    const radial = [rel[0] / len(rel), rel[1] / len(rel), rel[2] / len(rel)];
    maxErr = Math.max(maxErr, Math.abs(dot(n, radial) - 1));
    maxUnit = Math.max(maxUnit, Math.abs(len(n) - 1));
  }
  assert.ok(maxErr < 1e-6, '平面 up 法线 → 球面径向法线（Float32 存回，容差 1e-6），偏差 ' + maxErr);
  assert.ok(maxUnit < 1e-6, '法线仍单位长，偏差 ' + maxUnit);
  console.log('PASS 法线换基：up→径向 maxΔ=' + maxErr.toExponential(2) + '，单位长 maxΔ=' + maxUnit.toExponential(2)); }

// E. bend 模式与 apostles 同口径：y=0 且 (x,z)≠0 时仍严格落在球面上（抛物面一阶近似，此处只验端点）
{ const p = mapPoint(patch, 0, 0, { mode: 'bend', y: 0 });
  assert.ok(Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) < 1e-12, 'bend 模式原点也在北极');
  const q = bendPositions(new Float32Array([2, 0, 0]), patch, { mode: 'bend' });
  assert.ok(Math.abs(q[1] + 4 / (2 * R)) < 1e-6, 'bend 模式下沉 d²/(2R)，实得 ' + q[1]);
  console.log('PASS bend 模式：原点在北极，x=2 下沉 ' + q[1].toFixed(6) + '（应 ' + (-4 / (2 * R)).toFixed(6) + '）'); }

// F. 坏输入：半径/模式/长度
{ assert.throws(() => makeWrapPatch({ R: 0 }), RangeError);
  assert.throws(() => makeWrapPatch({ R: NaN }), RangeError);
  assert.throws(() => bendPositions(new Float32Array([1, 2]), patch), RangeError);
  assert.throws(() => bendPositions(new Float32Array([1, 2, 3]), patch, { mode: 'flat' }), RangeError);
  assert.throws(() => bendNormals(new Float32Array([0, 0, 0]), new Float32Array([0, 0]), patch), RangeError);
  console.log('PASS 坏输入：半径 0/NaN、长度非 3 倍数、非法模式、法线长度不符全部拒绝'); }

// G. 接线判据：view.js 真的把贴球套在 mesh/reflection/outline 上，且 rebuild 后重套
{ const view = fs.readFileSync(new URL('../src/world/view.js', import.meta.url), 'utf8');
  // r301：判据从「整行字面相同」改成「锚点」——r285/r286 给 setSphereWrap 追加了 sea/radialUp/props 三个选项、
  // 给贴球模块的导入追加了 upClassDiff，字面全量比会假红（本条自 r286 起挂红，等于没在守）。
  assert.ok(/setSphereWrap\(\{\s*on = true, R = 12, mode = 'sphere'/.test(view),
    'view.js 缺 setSphereWrap 签名（on / R=12 / mode）');
  assert.ok(/import \{[^}]*\bmakeWrapPatch\b[^}]*\bwrapGeometry\b[^}]*\} from '\.\.\/sphere\/sphere-wrap\.js';/.test(view),
    'view.js 缺 sphere-wrap 导入（makeWrapPatch + wrapGeometry）');
  for (const frag of ['this.mesh.geometry = bg', 'this.reflection.geometry = bg', 'this.outline.setGeometry(bg)',
    'if (this.sphereWrap) this.#applySphereWrap();'])
    assert.ok(view.includes(frag), 'view.js 缺接线片段: ' + frag);
  const page = fs.readFileSync(new URL('../sphere-runtime.html', import.meta.url), 'utf8');
  for (const frag of ['setSphereWrap', 'index.html?scene=terrain', 'geometry?.attributes?.position'])
    assert.ok(page.includes(frag), 'sphere-runtime.html 缺 ' + frag);
  console.log('PASS 接线判据：view.js setSphereWrap + rebuild 重套 + 页面真实场景入口'); }
