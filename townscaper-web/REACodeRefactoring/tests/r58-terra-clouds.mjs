// 第 58 批 terra · clouddeck（1243228419162341379 "Some moody clouds"；原版 REACode clouddeck.js LAYERS blur 26/17/11、SHADOW_STRENGTH .46）
// 缺口：云影边缘是固定 smoothstep(.05,.55)，与云层高度、云到接收面的距离无关 —— 远层/近层、屋顶/水面的影子一样硬。
// 补后：半影 = 层模糊（∝ 云高，即原版「模糊 ∝ 深度」）+ 射线扩散（∝ 云到接收面的距离）；水面 / 植被 / 倒影同一份 uniform 接收。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const el = () => ({ style: {}, appendChild() {}, remove() {}, addEventListener() {}, getContext: () => null, width: 0, height: 0 });
globalThis.document = new Proxy({ createElement: el, body: el(), createElementNS: el, getElementById: () => el() }, { get: (t, k) => k in t ? t[k] : () => el() });
const THREE = await import('three');
const { cloudShadowToneCPU, CLOUD_SHADOW_GLSL, CloudShadow } = await import('../src/light/cloud-shadow.js');
const { CloudDeckLayer } = await import('../src/world/cloud-deck-layer.js');
const { CLOUD_DECK_LAYERS } = await import('../src/core/cloud-depth.js');

const sun = (() => { const v = [.25, .85, .15], n = Math.hypot(...v); return v.map((x) => x / n); })();
// 10–90% 边宽（世界单位）：沿 x 扫过一个团块的影子，测 tone 从 1 降到最低的过渡宽度
function edgeWidth({ layer, recvY, penumbra, blurY, w = 9 }) {
  const L = CLOUD_DECK_LAYERS[layer], far = layer === 0, c = [0, L.height, 0, w];
  const s = { puffs: far ? [] : [c], far: far ? [c] : [], strength: .46, farRatio: .42, sun, penumbra, blurY };
  const d = (L.height - recvY) / sun[1], ox = -sun[0] * d, oz = -sun[2] * d;   // 影子中心
  const xs = [], ts = [];
  for (let x = ox; x <= ox + w; x += w / 4000) { xs.push(x - ox); ts.push(cloudShadowToneCPU(s, [x, recvY, oz])); }
  const lo = Math.min(...ts), drop = 1 - lo, at = (f) => xs[ts.findIndex((t) => t >= 1 - drop * (1 - f))];
  return at(.9) - at(.1);
}
const OLD = { penumbra: 0, blurY: 0 };
const deckLayer = new CloudDeckLayer({ scene: new THREE.Scene() });
const NEW = { penumbra: deckLayer.penumbra, blurY: deckLayer.blurY };
const table = {};
for (const [tag, P] of [['before', OLD], ['after', NEW]]) for (const li of [0, 1, 2]) for (const y of [0, 2.5]) table[`${tag}.${CLOUD_DECK_LAYERS[li].name}.y${y}`] = +edgeWidth({ layer: li, recvY: y, ...P }).toFixed(3);
console.log(table);
// 补前：近 / 中层同一 ramp → 同宽；接收面高低（水面 y0 vs 屋顶 y2.5）不改变边宽 —— 缺口重现
assert.ok(Math.abs(table['before.mid.y0'] - table['before.near.y0']) < 1e-6, '补前近/中层边宽相同');
assert.ok(Math.abs(table['before.near.y0'] - table['before.near.y2.5']) < 1e-6, '补前与接收面高度无关');
// 补后：远 > 中 > 近；离云越远（水面）越糊
for (const y of [0, 2.5]) assert.ok(table[`after.far.y${y}`] > table[`after.mid.y${y}`] && table[`after.mid.y${y}`] > table[`after.near.y${y}`], `补后 远>中>近 @y${y}`);
for (const n of ['far', 'mid', 'near']) assert.ok(table[`after.${n}.y0`] > table[`after.${n}.y2.5`] * 1.05, `补后 ${n} 水面比屋顶更糊`);
// 第 59 批：层模糊按 CLOUD_DECK_LAYERS blur（= 原版 26/17/11）随云高取值 → 远/近比 1.92 → ≈2.43（原版 26/11 = 2.36），近层边宽不变
const fn = table['after.far.y0'] / table['after.near.y0'];
assert.ok(Math.abs(fn - 26 / 11) < 0.2, `远/近边宽比 ${fn.toFixed(3)} ≈ 原版 blur 26/11 = 2.364`);
assert.ok(Math.abs(table['after.near.y0'] - 0.734) < 0.01, '近层边宽保持（归一到近层 blur×高 = 旧口径）');
// 默认（未开 clouddeck）= 旧固定轮廓：向后兼容
const cs = new CloudShadow({ vegetation: null, sunDir: new THREE.Vector3(0, 1, 0), waterUniforms: { uTime: { value: 0 } } });
cs.update(); assert.equal(cs.uniforms.uCloudPenumbra.value, 0); assert.equal(cs.uniforms.uCloudBlurY.value, 0);
// GLSL 两个循环（近中 / 远）都走 cloudEdge，且以射线长度 d 为参数
assert.equal((CLOUD_SHADOW_GLSL.match(/cloudEdge\(a,/g) || []).length, 2);
assert.match(CLOUD_SHADOW_GLSL, /uCloudBlurY\*cloudLayerBlur\(c\.y\)\+uCloudPenumbra\*d/);
assert.match(CLOUD_SHADOW_GLSL, /float cloudLayerBlur\(float y\)/);
// clouddeck 开时写入半影参数
const cells = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) cells.push({ id: cells.length, minX: i - 4.5, maxX: i - 3.5, minZ: j - 4.5, maxZ: j - 3.5 });
const view = { scene: new THREE.Scene(), town: { version: 1, cells, top: () => 2 }, distance: 30, sunDir: new THREE.Vector3(...sun), waterUniforms: { uTime: { value: 3 } }, cloudShadow: cs };
const layer = new CloudDeckLayer(view); layer.setEnabled(true); layer.update();
assert.equal(cs.uniforms.uCloudPenumbra.value, layer.penumbra); assert.ok(cs.uniforms.uCloudCountFar.value > 0, '远层团块喂进远云影');
assert.equal(layer.rings.length, 3, '三层高耸云体');
// 接收面：水面（view.js）、植被（vegetation.js）、倒影（reflection.js）都复用 CLOUD_SHADOW_GLSL + 同一 uniform 对象（含远层与半影）
const src = (p) => readFileSync(join(root, p), 'utf8');
assert.match(src('src/world/view.js'), /Object\.assign\(this\.waterUniforms, this\.cloudShadow\.uniforms\)[\s\S]*col \*= cloudShadowTone\(vWorld\)/);
assert.match(src('src/life/vegetation.js'), /Object\.assign\(shader\.uniforms, CLOUD_UNIFORMS\)[\s\S]*cloudShadowTone\(vCldW\)/);
assert.match(src('src/water/reflection.js'), /Object\.assign\(m\.uniforms, cloud\)/);
// 水面点：远云影确有贡献
const s = { puffs: [], far: [[0, 9, 0, 12]], strength: .46, farRatio: .42, sun: [0, 1, 0], ...NEW };
assert.ok(cloudShadowToneCPU(s, [0, 0, 0]) < .85, '水面接收远层云影');
console.log('PASS r58-terra-clouds');
