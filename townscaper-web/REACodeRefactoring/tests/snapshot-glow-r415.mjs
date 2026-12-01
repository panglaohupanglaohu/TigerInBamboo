// r415: 911913981731885056 剩下的两条显示档 —— ① f0006 的**粗黑描边**（定宽带只能出细线）；
// ② f0008 的**贴片外模糊光圈**（r414 写明「单遍 fragment 做不出模糊，需要第二遍/额外缓冲」）。
// 这轮改法是：描边用「离边多少纹素」（双线性 alpha 每纹素走 1.0 ⇒ |raw-.5| 就是纹素距离）取同心带；
// 外晕走 CPU 可分离 box-blur，把模糊场单独贴成一张大一圈的发光层。
// 判据全部是量出来的数：描边厚度按纹素、blur 保能量、光圈溢出轮廓的像素与能量随半径单调。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const S = await import('../src/world/island-snapshot.js');

const N = 64, R = 20;
// 64² 上抓到的 alpha 是**硬边**（0/1），显示侧的过渡来自双线性放大 —— 与大景里的真实口径一致（r414 口径 275）。
// 所以描边档必须在「放大后的场」上量：4× 放大 ⇒ 1 个源纹素 = 4 个显示像素 = 1.0 alpha。
const hard = new Float32Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) hard[y * N + x] = Math.hypot(x - 31.5, y - 31.5) <= R ? 1 : 0;
const M = N * 4, disc = S.upsampleBilinear(hard, N, M);
const count = (f, lo = .5) => { let c = 0; for (const v of f) if (v > lo) c++; return c; };
// 沿过圆心的**一条扫描线**量（斜向的双线性过渡更宽，用全环 min/max 会把带子量胖一倍）
// 环被扫描线穿两次（左右各一次），只量右半边那一处穿过：[内沿, 外沿]（相对圆心的 px）
const scan = (f) => { const y = (M - 1) / 2 | 0, c = (M - 1) / 2; let lo = Infinity, hi = -Infinity; for (let x = Math.ceil(c) + 1; x < M; x++) if (f[y * M + x] > .5) { lo = Math.min(lo, x - c); hi = Math.max(hi, x - c); } return [lo, hi]; };
const sum = (f) => { let s = 0; for (const v of f) s += v; return s; };

// ── ① 粗描边档：厚度必须是整数纹素，且随 edgeWidth 单调 ──────────────────────────────
// 带子太窄时单行扫描会落到样点之间，套叠关系改用 2D 平均半径（按面积加权，抗量化）
const meanR = (f) => { let n = 0, s1 = 0; for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (f[y * M + x] > .5) { n++; s1 += Math.hypot(x - (M - 1) / 2, y - (M - 1) / 2); } return n ? s1 / n : NaN; };
const thin = S.snapshotEdgeFields(disc, M, { edgeWidth: .25 }), thick = S.snapshotEdgeFields(disc, M, { edgeWidth: .45 });
for (const [name, L] of [['thin', thin], ['thick', thick]]) {
  for (const k of ['body', 'dark', 'rim', 'halo']) assert(count(L[k]) > 0, `${name} 的 ${k} 必须非空：${count(L[k])}`);
  let clash = 0;
  for (let i = 0; i < M * M; i++) if ((L.dark[i] > .5) + (L.rim[i] > .5) + (L.halo[i] > .5) > 1) clash++;
  assert.equal(clash, 0, `${name} 三条带必须互斥`);
  const r = { dark: meanR(L.dark), rim: meanR(L.rim), halo: meanR(L.halo) };
  assert(r.dark < r.rim && r.rim < r.halo, `${name} 三条带必须同心套叠（外雾在最外）：${JSON.stringify(r)}`);
}
assert(count(thin.dark) > 100 && count(thin.rim) > 20 && count(thin.halo) > 5, `细档三层应可数：${JSON.stringify({ dark: count(thin.dark), rim: count(thin.rim), halo: count(thin.halo) })}`);
const wThin = scan(thin.dark)[1] - scan(thin.dark)[0], wThick = scan(thick.dark)[1] - scan(thick.dark)[0];
// 黑线全宽 = 2·edgeWidth 个源纹素；显示侧 1 纹素 = 4 px ⇒ 0.25→2 px、0.45→3.6 px（f0006 的 3–4 px 黑边）
assert(Math.abs(wThin - 2) < 1.2, `edgeWidth .25 的黑线全宽应 ≈2 px：${wThin.toFixed(2)}`);
assert(Math.abs(wThick - 3.6) < 1.2, `edgeWidth .45 的黑线全宽应 ≈3.6 px：${wThick.toFixed(2)}`);
assert(wThick > wThin * 1.3, `粗描边档必须真的更粗：${wThin.toFixed(2)} → ${wThick.toFixed(2)}`);
for (const bad of [0, .5, .6, -1, NaN]) assert.throws(() => S.snapshotEdgeFields(disc, N, { edgeWidth: bad }), RangeError, `edgeWidth=${bad} 应抛`);
assert.throws(() => S.snapshotEdgeFields(new Float32Array(3), N), RangeError);
// edgeWidth 默认 0 ⇒ 旧档逐位不变（r414 的三层轮廓测试仍走这条）
const plain = S.snapshotMaterial(null, { crisp: true, layers: true });
assert.equal(plain.uniforms.edgeWidth.value, 0, 'edgeWidth 默认必须是 0（旧档逐位不变）');
assert.equal(plain.uniforms.layers.value, 1);
const wide = S.snapshotMaterial(null, { edgeWidth: .45 });
assert.equal(wide.uniforms.edgeWidth.value, .45);
assert(wide.fragmentShader.includes('edgeWidth'), 'shader 必须真的吃 edgeWidth');
for (const bad of [-.1, .6, NaN]) assert.throws(() => S.snapshotMaterial(null, { edgeWidth: bad }), RangeError);
plain.dispose(); wide.dispose();

// ── ② 外发光：blur 保能量 + 光圈真的溢出到实心轮廓外 ────────────────────────────────
const before = sum(hard);
const b2 = S.blurAlphaField(hard, N, { radius: 2, passes: 2 }), b6 = S.blurAlphaField(hard, N, { radius: 6, passes: 2 });
assert(Math.abs(sum(b2) - before) / before < 2e-3, `box-blur 必须保能量：${before.toFixed(2)} → ${sum(b2).toFixed(2)}`);
assert(Math.abs(sum(b6) - before) / before < 2e-3, `大半径也必须保能量：${sum(b6).toFixed(2)}`);
assert.deepEqual(Array.from(hard.slice(0, 4)), [1, 1, 1, 1].map((_, i) => hard[i]), '输入场不许被就地改');
const hardCopy = Float32Array.from(hard); S.blurAlphaField(hard, N, { radius: 4, passes: 3 });
let drift = 0; for (let i = 0; i < N * N; i++) drift = Math.max(drift, Math.abs(hard[i] - hardCopy[i]));
assert(drift === 0, '输入场必须保持不变（纯函数）');
// 光圈溢出：轮廓外（alpha<.01）模糊场仍 >.02 的像素，半径越大越多，且必须 >0
const g2 = S.snapshotGlowStats(hard, b2, N), g6 = S.snapshotGlowStats(hard, b6, N);
assert(g2.outside > 20 && g6.outside > g2.outside, `光圈必须溢出到轮廓外且随半径增大：${g2.outside} → ${g6.outside}`);
assert(g6.outsideEnergy > g2.outsideEnergy, `轮廓外能量必须随半径增大：${g2.outsideEnergy.toFixed(2)} → ${g6.outsideEnergy.toFixed(2)}`);
// 负对照：不 blur 时轮廓外一个像素都不能有（贴边细带做不到「外」）
const g0 = S.snapshotGlowStats(hard, hard, N);
assert.equal(g0.outside, 0, '不模糊时轮廓外必须为 0（否则判据没有区分力）');
// 多遍更平滑：最大梯度必须下降
const grad = (f) => { let m = 0; for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) { const i = y * N + x; m = Math.max(m, Math.abs(f[i] - f[i - 1]), Math.abs(f[i] - f[i - N])); } return m; };
const p1 = S.blurAlphaField(hard, N, { radius: 6, passes: 1 }), p4 = S.blurAlphaField(hard, N, { radius: 6, passes: 4 });
assert(grad(p4) < grad(p1), `多遍必须更平滑：${grad(p1).toFixed(4)} → ${grad(p4).toFixed(4)}`);
for (const bad of [{ radius: 0 }, { radius: 1.5 }, { radius: 40 }, { passes: 0 }, { passes: 5 }]) assert.throws(() => S.blurAlphaField(hard, N, bad), RangeError, `${JSON.stringify(bad)} 应抛`);
// 贴图与材质
const tex = S.snapshotFieldTexture(b6, N);
assert.equal(tex.image.width, N); assert.equal(tex.image.data[3], Math.round(Math.min(1, b6[0]) * 255));
assert.throws(() => S.snapshotFieldTexture(new Float32Array(5), N), RangeError);
const glow = S.snapshotGlowMaterial(tex, { gain: 1.6 });
assert.equal(glow.blending, 2, '发光层必须是加色混合（THREE.AdditiveBlending === 2）');
assert.equal(glow.uniforms.gain.value, 1.6);
assert.throws(() => S.snapshotGlowMaterial(tex, { gain: 9 }), RangeError);
glow.dispose(); tex.dispose();

console.log('PASS snapshot thick-stroke + outer-glow (r415)', {
  strokePx: { thin: +wThin.toFixed(2), thick: +wThick.toFixed(2) },
  glow: { radius2: { outside: g2.outside, energy: +g2.outsideEnergy.toFixed(2) }, radius6: { outside: g6.outside, energy: +g6.outsideEnergy.toFixed(2) }, noBlur: g0.outside },
  gradient: { onePass: +grad(p1).toFixed(4), fourPass: +grad(p4).toFixed(4) },
});
