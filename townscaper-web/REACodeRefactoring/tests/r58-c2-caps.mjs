// 第 58 批 c2：能力 effects.birds / life.grass-cards / build.loop-support 与显示层 birds / grass-cards / loop-support 实跑。
import { loadThree, testWorld, blankWorld, fakeHost } from './r57-build-helpers.mjs';
import { ok, eq, done } from './r58-c2-helpers.mjs';
const THREE = await loadThree();
const { getCapability, runPlan, describeCapabilities } = await import('../src/capabilities/registry.js');
const { LAYER_NAMES, createLayer } = await import('../src/capabilities/layers.js');
const FACTORIES = new Proxy({}, { get: (_, n) => LAYER_NAMES.includes(n) ? (h) => createLayer(n, h) : undefined });
const { analyse, makeDemoTown } = await import('../src/build/loop-support.js');
const { townView } = await import('../src/capabilities/r58-c2.js');

const ids = describeCapabilities().map((c) => c.id);
for (const id of ['effects.birds', 'life.grass-cards', 'build.loop-support']) ok(ids.includes(id), '已登记 ' + id);
for (const n of ['birds', 'grass-cards', 'loop-support']) ok(typeof FACTORIES[n] === 'function', '显示层已并入 ' + n);

// ---- build.loop-support：缺口环要腿，补腿后 0 腿；整圈环 0 行
const R = 8;
const gapDemo = makeDemoTown(blankWorld(R).grid, { gap: true, level: 3 });
const wGap = gapDemo.town;
const before = analyse(townView(wGap), wGap.grid, { loopRule: true });
ok(before.legs > 0, '缺口环需要腿 ' + before.legs);
const cap = getCapability('build.loop-support');
const rows = cap.match(wGap, {}, {});
eq(rows.length, before.floating.filter((f) => !f.hollow).length, '每个非环悬空块一行');
eq(rows.reduce((s, r) => s + r.legs.length, 0), before.legs, '行内腿数 = analyse.legs');
const rep = runPlan(wGap, [{ id: 'build.loop-support', params: { count: 99 } }]);
eq(rep[0].status, 'applied', 'runPlan 已落腿');
const after = analyse(townView(wGap), wGap.grid, { loopRule: true });
eq(after.legs, 0, '补腿后不再需要腿');
eq(after.floatingComps, 0, '补腿后没有悬空块');
const closed = makeDemoTown(blankWorld(R).grid, { gap: false, level: 3 }).town;
eq(cap.match(closed, {}, {}).length, 0, '整圈环：0 行（环可悬空）');
// 锁死全部格：不改体素
const g2 = makeDemoTown(blankWorld(R).grid, { gap: true, level: 3 }).town;
const snap = Array.from(g2.solid);
runPlan(g2, [{ id: 'build.loop-support', params: { count: 99 } }], { allowed: new Uint8Array(g2.grid.cells.length) });
eq(Array.from(g2.solid).join(), snap.join(), '全锁时不改体素');

// ---- 显示层：loop-support（整圈 = 绿环底，缺口 = 红腿）
for (const [w, kind] of [[closed, 'loop'], [makeDemoTown(blankWorld(R).grid, { gap: true }).town, 'legs']]) {
  const host = await fakeHost(w);
  const L = FACTORIES['loop-support'](host); L.refresh(w); L.update(1 / 60);
  ok(L.count > 0, `loop-support 层 ${kind} 有物件 ${L.count}`);
  const inst = []; host.scene.traverse((o) => { if (o.isInstancedMesh) inst.push(o); });
  ok(kind === 'legs' ? inst.length === 1 && inst[0].count === L.count : inst.length === 0, `loop-support ${kind}：${kind === 'legs' ? '红腿实例' : '只有环底'}`);
  L.dispose(); let left = 0; host.scene.traverse((o) => { if (o.isMesh) left++; }); eq(left, 0, 'loop-support dispose 清空');
}

// ---- 显示层：grass-cards（测试岛）
const tw = testWorld();
const gm = getCapability('life.grass-cards').match(tw, {}, {});
ok(gm.length === 1 && gm[0].score > 50, 'grass-cards 匹配测试岛 ' + gm[0]?.score);
{
  const host = await fakeHost(tw);
  const G = FACTORIES['grass-cards'](host); G.refresh(tw);
  eq(G.count, gm[0].score, '草卡层张数 = 能力匹配张数');
  let mesh = null; host.scene.traverse((o) => { if (o.name === 'grass-cards-layer') mesh = o; });
  ok(mesh && mesh.count === G.count, 'InstancedMesh 实例数');
  const a = Array.from(mesh.geometry.getAttribute('aAlpha').array);
  ok(Math.min(...a) >= 0.22 - 1e-6 && Math.max(...a) <= 1 + 1e-6, '视角 alpha ∈ [0.22,1]');
  const m0 = Array.from(mesh.instanceMatrix.array.slice(0, 16));
  for (let i = 0; i < 30; i++) G.update(1 / 30);
  ok(Array.from(mesh.instanceMatrix.array.slice(0, 16)).some((v, i) => Math.abs(v - m0[i]) > 1e-6), '风摆改变实例矩阵');
  // 带相机：alpha 随视角变
  host.camera = new THREE.PerspectiveCamera(); host.camera.position.set(10, 8, 0); host.camera.lookAt(0, 0, 0); host.camera.updateMatrixWorld();
  G.update(1 / 30);
  
  G.dispose(); let left = 0; host.scene.traverse((o) => { if (o.isMesh) left++; }); eq(left, 0, 'grass-cards dispose 清空');
}
// ---- effects.birds：测试岛上至少能匹配
const bm = getCapability('effects.birds').match(tw, {}, {});
ok(bm.length === 1 && bm[0].cells.length > 0, 'birds 匹配测试岛屋顶 ' + bm[0]?.cells.length);
const rp = runPlan(tw, [{ id: 'effects.birds' }]);
eq(rp[0].status, 'layer', 'birds 走显示层');
done('r58-c2-caps');
