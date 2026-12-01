// 第 58 批 c3：5 个显示层工厂（r58-c3-layers.js）在共享测试岛上实跑：建得出几何、count 合理、dispose 干净。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import('three');
const { FACTORIES } = await import('../src/capabilities/r58-c3-layers.js');
const { CAPS } = await import('../src/capabilities/r58-c3.js');
const { createLayer } = await import('../src/capabilities/layers.js');
const { labIsland } = await import('../src/render/r57-grid-lab.js');

const { world, index } = labIsland({ radius: 10, seed: 3 });
const scene = new THREE.Scene();
const host = { scene, world, index, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 } };
let n = 0;
const out = [];
for (const cap of CAPS) {
  assert.ok(FACTORIES[cap.meta.layer3d], cap.meta.layer3d); n++;
  assert.equal(cap.match(world).length, 1); n++;
  const layer = createLayer(cap.meta.layer3d, host);
  layer.refresh(world); layer.update(0.016);
  let verts = 0;
  scene.traverse((o) => { if (o.geometry) verts += o.geometry.getAttribute('position').count; });
  assert.ok(layer.count > 0 && verts > 0, `${cap.meta.layer3d} count=${layer.count} verts=${verts}`); n++;
  scene.traverse((o) => { if (o.geometry) { const a = o.geometry.getAttribute('position').array; for (const v of a) assert.ok(Number.isFinite(v)); } });
  n++;
  out.push(`${cap.meta.layer3d}=${layer.count}`);
  if (layer.stats?.ok !== undefined) { assert.ok(layer.stats.ok, '半边环全闭合'); n++; }
  layer.dispose();
  assert.equal(scene.children.length, 0, 'dispose 后场景干净'); n++;
}
console.log(`r58-c3-layers: ${n} 项断言通过（${out.join(' ')}）`);
