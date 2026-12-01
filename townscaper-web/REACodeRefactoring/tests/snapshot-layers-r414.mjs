// r414: 911913981731885056 f0006–f0008 的「白体 → 细黑外缘 → 亮浅外缘 → 外部淡雾」三层轮廓。
// 这里只验 CPU 孪生（与 shader 同一组 smoothstep 边界）的带序与互斥性：
//   ① 三条带都非空；② 任一像素最多落进一条带（不相交）；③ 半径次序 halo > rim > dark（外雾在最外）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const S = await import('../src/world/island-snapshot.js');

const N = 64, alpha = new Float32Array(N * N);
// 软边圆盘：边缘跨 0.42→0.58 的那一圈正好落进黑线带，和外圈过渡一起构成三层
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const d = Math.hypot(x - 31.5, y - 31.5), t = Math.max(0, Math.min(1, (20 - d) / 8));
  alpha[y * N + x] = t * t * (3 - 2 * t);
}
const L = S.snapshotLayerFields(alpha, N);
const count = (f, lo = .5) => { let c = 0; for (const v of f) if (v > lo) c++; return c; };
const extent = (f) => { let lo = Infinity, hi = -Infinity; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (f[y * N + x] > .5) { const d = Math.hypot(x - 31.5, y - 31.5); lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };

for (const k of ['body', 'dark', 'rim', 'halo']) assert(count(L[k]) > 20, `三层里的 ${k} 必须非空：${count(L[k])}`);
// 互斥：同一像素不能既算黑线又算亮边/外雾（否则画出来是一条发灰的粗边，不是三层）
let clash = 0;
for (let i = 0; i < N * N; i++) { const hits = (L.dark[i] > .5) + (L.rim[i] > .5) + (L.halo[i] > .5); if (hits > 1) clash++; }
assert.equal(clash, 0, '三条带必须互斥');
const r = { dark: extent(L.dark), rim: extent(L.rim), halo: extent(L.halo) }, bodyR = extent(L.body)[1];
assert(r.dark[1] < r.rim[1] && r.rim[1] < r.halo[1], `外半径次序必须 dark < rim < halo：${JSON.stringify(r)}`);
assert(r.dark[0] < r.rim[0] && r.rim[0] < r.halo[0], `内半径次序必须 dark < rim < halo：${JSON.stringify(r)}`);
assert(Math.abs(r.dark[1] - bodyR) < 2, `黑线必须贴在体缘上（差 < 2px）：dark ${r.dark[1]} vs body ${bodyR}`);
assert(r.halo[1] - r.dark[0] > 2 && r.halo[1] - r.dark[0] < 8, `三层总厚必须是一条细边（2–8px）：${(r.halo[1] - r.dark[0]).toFixed(2)}`);
// 负对照：全透明 / 全不透明两种极端下三条带都必须为空（否则就是常量假绿）
for (const v of [0, 1]) {
  const flat = new Float32Array(N * N).fill(v), F = S.snapshotLayerFields(flat, N);
  assert.equal(count(F.dark) + count(F.rim) + count(F.halo), 0, `常量 alpha=${v} 时三层必须全空`);
}
// 形状校验：输入尺寸不符要报错
assert.throws(() => S.snapshotLayerFields(new Float32Array(10), N), RangeError);
// 假彩色：色带范围参数必须有效
assert.throws(() => S.snapshotFalseColorMaterial({ min: 5, max: 5 }), RangeError);
const fc = S.snapshotFalseColorMaterial({ min: 3, max: 27 });
assert.equal(fc.uniforms.lo.value, 3); assert.equal(fc.uniforms.hi.value, 27);
assert(fc.fragmentShader.includes('vY'), '假彩色必须按世界高度取色');
// snapshotMaterial 的 layers 默认关（旧档逐位不变）
const plain = S.snapshotMaterial(null, { crisp: true }), withLayers = S.snapshotMaterial(null, { crisp: true, layers: true });
assert.equal(plain.uniforms.layers.value, 0); assert.equal(withLayers.uniforms.layers.value, 1);
assert.equal(plain.uniforms.crisp.value, 1);
plain.dispose(); withLayers.dispose(); fc.dispose();
console.log('PASS snapshot three-layer contour twin', { counts: { body: count(L.body), dark: count(L.dark), rim: count(L.rim), halo: count(L.halo) }, radii: r });
