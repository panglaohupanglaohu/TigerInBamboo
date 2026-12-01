// 第 58 批 c1：五个显示层工厂在 R 测试岛上实跑（backlitrim 1751945034851570056 / birdsorbit 1244892370392489989 /
// butterflyorbit 1273520600221433857 / waterfallribbons 1007587812462530561 / splashrings 1258421104756097029）。
import assert from 'node:assert/strict';
import { loadThree, testWorld, fakeHost } from './r58-c1-helpers.mjs';
const THREE = await loadThree();
const { FACTORIES } = await import('../src/capabilities/r58-c1-layers.js');
const { CAPS } = await import('../src/capabilities/r58-c1.js');
const { WorldMesh } = await import('../src/world/worldmesh.js');
const { PALETTES } = await import('../src/core/palette.js');
const { carveRivers } = await import('../src/terrain/generate.js');
const w = testWorld(); carveRivers(w, { seed: 5, count: 3 }); w.palette = PALETTES.town;
for (const c of CAPS) assert.ok(FACTORIES[c.meta.layer3d], '每个能力都有显示层工厂 ' + c.meta.id);
const host = await fakeHost(w);
const wm = new WorldMesh(w); wm.bake = false; wm.rebuild();
const land = new THREE.Mesh(wm.geometry, new THREE.MeshBasicMaterial()); land.position.y = 0.25; land.updateMatrixWorld();
host.scene.add(land);
const counts = {};
for (const name of Object.keys(FACTORIES)) {
  const L = FACTORIES[name](host);
  L.refresh(w);
  for (let i = 0; i < 120; i++) L.update(1 / 30);
  counts[name] = L.count;
  if (name === 'backlitrim') {
    const rims = []; host.scene.traverse((o) => o.userData.isBacklitRim && rims.push(o));
    assert.equal(rims.length, 1); assert.equal(rims[0].geometry, land.geometry, '外壳复用世界网格');
    assert.equal(rims[0].matrix.elements[13], 0.25, '跟随世界网格的变换');
  }
  if (name === 'waterfallribbons') for (const m of host.scene.children.at(-1).children) assert.ok(m.isMesh);
  L.dispose();
  const left = []; host.scene.traverse((o) => o !== land && o !== host.scene && left.push(o));
  assert.equal(left.length, 0, name + ' dispose 后场景干净');
}
assert.ok(counts.backlitrim === 1 && counts.birdsorbit === 16 && counts.butterflyorbit === 14, JSON.stringify(counts));
assert.ok(counts.splashrings > 0 && counts.waterfallribbons > 0, '有落水点、有瀑布');
console.log('r58-c1-layers ok', counts);
