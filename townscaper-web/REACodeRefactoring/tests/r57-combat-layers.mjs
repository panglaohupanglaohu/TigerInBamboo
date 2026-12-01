// 第 57 批 combat 组显示层（r57-combat-layers.js）在 Node 里实跑：六个工厂都能建、refresh 出东西、update 推进、dispose 清干净。
// 来源：816332161036984320 弹道表 / 1724449858369568780 节点链 / 1670064751181791233 共享时钟 /
//       827561690896162816 命令旗 / 912691357440978945 血迹 / 1427721874490933250 贴花 boil。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { createLayer, LAYER_NAMES } = await import('../src/capabilities/layers.js');
const { describeCapabilities, runPlan } = await import('../src/capabilities/registry.js');
const { BADGE } = await import('../src/badnorth/order-badge.js');
const { DERIVED } = await import('../src/core/bind-chain.js');
const { tileSeam } = await import('../src/core/decal-field.js');

const world = new World(decorateCells(buildQuadGrid({ radius: 20, hexSize: 1 })));
generateTerrain(world, { seed: 3 });
// 加几栋 2~3 层的楼，给弹道发射点与滑块杆
let b = 0;
for (const c of world.grid.cells) { const t = world.top(c); if (t >= 1 && t <= 2 && c.id % 29 === 0 && b < 12) { world.setSolid(c, t + 1, true); world.setSolid(c, t + 2, true); b++; } }
const before = Array.from(world.solid);

const pairs = { 'combat.ballistic-lut': 'ballisticlut', 'ui.bind-chain': 'bindchain', 'debug.job-clock': 'jobclock', 'ui.order-badge': 'orderbadge', 'effects.blood-field': 'bloodfield', 'effects.decal-boil': 'decalboil' };
const metas = describeCapabilities();
for (const [id, layer] of Object.entries(pairs)) {
  const m = metas.find((x) => x.id === id);
  assert.ok(m && m.kind2 === 'layer' && m.layer3d === layer && m.sources.length, id + ' 登记了 meta');
  assert.ok(LAYER_NAMES.includes(layer), layer + ' 工厂已登记');
  const [rep] = runPlan(world, [{ id }]);
  assert.equal(rep.status, 'layer', id + ' 计划执行只发显示层');
}
assert.deepEqual(Array.from(world.solid), before, '显示层不改体素');

const mk = (name, extra = {}) => { const scene = new THREE.Scene(); const layer = createLayer(name, { scene, world, levelHeight: 0.5, ...extra }); layer.refresh(world); return { scene, layer }; };
const objCount = (scene) => { let n = 0; scene.traverse(() => n++); return n; };

// 弹道：每个发射点一把扇面，落点误差小于半格，弹丸沿高亮弧移动
{
  const { scene, layer } = mk('ballisticlut');
  assert.ok(layer.count >= 1, '至少一个发射点');
  for (const s of layer.shots) { assert.ok(s.landErr < 0.05, `查表 + 二分后落点误差 ${s.landErr.toFixed(3)}（${s.angle.toFixed(1)}°）`); }
  const ball = scene.getObjectByName('r57-ballistic-lut').children.find((o) => o.isMesh);
  const p0 = ball.position.clone(); layer.update(0.1); assert.ok(ball.position.distanceTo(p0) > 0, '弹丸在飞');
  layer.dispose(); assert.equal(objCount(scene), 1, 'dispose 清干净');
}
// 节点链：先停 toggleAt 秒再翻，定速 13.035s 到底，再停再翻回来
{
  const { scene, layer } = mk('bindchain');
  const plate = scene.getObjectByName('r57-bind-chain').children[1];
  const top = plate.position.y;
  for (let t = 0; t < DERIVED.toggleAt + DERIVED.travel + 0.2; t += 1 / 60) layer.update(1 / 60);
  assert.ok(layer.chain.settled && plate.position.y < top - 1, `标牌到底：${top.toFixed(2)} → ${plate.position.y.toFixed(2)}`);
  assert.ok(layer.count > 700, 'Event 逐帧发值（值变了才发）：' + layer.count);
  const low = plate.position.y;
  for (let t = 0; t < DERIVED.toggleAt + 1; t += 1 / 60) layer.update(1 / 60);
  assert.ok(plate.position.y > low, '停够之后翻回去');
  layer.dispose(); assert.equal(objCount(scene), 1);
}
// 共享时钟：步数只取决于时间，不取决于帧数（同 10s，30fps 与 120fps 拆的三角形一样多）
{
  const steps = (fps) => { const { layer } = mk('jobclock'); for (let i = 0; i < fps * 10; i++) layer.update(1 / fps); const s = layer.refiner.step; layer.dispose(); return s; };
  const a = steps(30), c = steps(120);
  // 帧驱动会差 4 倍（300 帧 vs 1200 帧）；时钟驱动只差浮点累加的最后一步
  assert.ok(Math.abs(a - c) <= 1, `30fps ${a} 步 vs 120fps ${c} 步`);
  assert.ok(Math.abs(a - 22) <= 1, '2.2 步/秒 × 10s ≈ 22：' + a);
  const { scene, layer } = mk('jobclock'); const e0 = layer.count; for (let i = 0; i < 60; i++) layer.update(1 / 20);
  assert.ok(layer.count > e0, '线框在加密'); layer.dispose(); assert.equal(objCount(scene), 1);
}
// 命令旗：sizeAttenuation:false、屏幕定尺；有相机时同列的旗被竖向顶开
{
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200); camera.position.set(0, 40, 0.001); camera.lookAt(0, 0, 0);
  const { scene, layer } = mk('orderbadge', { camera, viewportHeight: () => 800, viewportWidth: () => 800 });
  assert.ok(layer.count >= 3, '至少 3 面旗');
  for (const it of layer.items) {
    assert.equal(it.sprite.material.sizeAttenuation, false);
    assert.equal(it.sprite.material.depthTest, false);
  }
  const sy = layer.items[0].sprite.scale.y, px = (sy * 800 / Math.tan(25 * Math.PI / 180)) / 2;
  assert.ok(Math.abs(px - (BADGE.h + BADGE.barH + 3)) < 0.5, '屏幕高度 = 旗高（像素）：' + px.toFixed(2));
  // 把两面旗挪到同一处：避让后它们的 extra 不同
  layer.items[1].sprite.position.copy(layer.items[0].sprite.position);
  layer.update(1 / 60);
  assert.ok(Math.abs(layer.items[0].extra - layer.items[1].extra) >= BADGE.h, '重叠的两面旗被竖向顶开');
  layer.dispose(); assert.equal(objCount(scene), 1);
}
// 血迹：乘性混合、颜色不超过 1、确有深色（核心档附近）
{
  const { scene, layer } = mk('bloodfield');
  assert.ok(layer.count > 5, '染血格数：' + layer.count);
  const mesh = scene.getObjectByName('r57-blood-field');
  assert.equal(mesh.material.blending, THREE.MultiplyBlending);
  const col = mesh.geometry.getAttribute('color').array;
  // 第 58 批：显示层随 update(dt) 演化（补前一 refresh 就是终态）。开战时干净 → 中途部分 → 放完与静态终态逐值相同
  const minOf = () => { let m = 1; for (const v of mesh.geometry.getAttribute('color').array) { assert.ok(v >= 0 && v <= 1); m = Math.min(m, v); } return m; };
  const darkPx = () => mesh.geometry.getAttribute('color').array.reduce((n, v) => n + (v < 0.5 ? 1 : 0), 0);
  assert.ok(minOf() > 0.999, '开战时地面无血：' + minOf().toFixed(3));
  for (let t = 0; t < 6; t += 1 / 60) layer.update(1 / 60);
  const mid = darkPx();
  assert.ok(mid > 0, '6s 时已有血');
  for (let t = 0; t < 30; t += 1 / 30) layer.update(1 / 30);
  assert.ok(layer.settled && darkPx() > mid * 1.5, `覆盖随时间涨：6s ${mid} → 终 ${darkPx()}`);
  const min = minOf();
  assert.ok(min < 0.2, '有接近核心档的深色：' + min.toFixed(3));
  const animated = Array.from(mesh.geometry.getAttribute('color').array);
  layer.dispose(); assert.equal(objCount(scene), 1);
  const st = mk('bloodfield', { animate: false });
  const sc = st.scene.getObjectByName('r57-blood-field').geometry.getAttribute('color').array;
  assert.equal(sc.length, animated.length);
  assert.ok(animated.every((v, i) => Math.abs(v - sc[i]) < 1e-6), '放完 = 静态终态');
  st.layer.dispose();
}
// 贴花 boil：按 12fps 定格 step，贴图在变（boil），数量封顶
{
  const { scene, layer } = mk('decalboil');
  const mesh = scene.getObjectByName('r57-decal-boil');
  assert.ok(layer.count > 20 && mesh.geometry.getAttribute('uv').count > 0, '裸露地面格：' + layer.count);
  const snap = Array.from(mesh.material.map.image.data.slice(0, 40000));
  const f0 = layer.field.frame;
  for (let i = 0; i < 30; i++) layer.update(1 / 60);
  assert.ok(layer.field.frame - f0 >= 5 && layer.field.frame - f0 <= 7, '0.5s 内约 6 次定格');
  const now = mesh.material.map.image.data.slice(0, 40000);
  assert.ok(snap.some((v, i) => v !== now[i]), '贴图像素在变');
  for (let i = 0; i < 300; i++) layer.update(1 / 12);
  assert.ok(layer.field.decals.length <= 900, '贴花数封顶');
  // 第 58 批：贴图按 16 格 RepeatWrapping 重复，图边首尾相接处不能出线（周期边界渲染）
  assert.ok(tileSeam(mesh.material.map.image).ratio < 1.5, '16 格重复处无缝：' + tileSeam(mesh.material.map.image).ratio.toFixed(2));
  layer.dispose(); assert.equal(objCount(scene), 1);
}
console.log('✓ r57-combat 六个显示层：登记 / 不改体素 / refresh / update / dispose 全部通过');
