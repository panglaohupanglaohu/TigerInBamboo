// 第 58 批 nav：5 个显示层工厂（r58-nav-layers.js）在共享测试岛上实跑：建得出几何、count 合理、dispose 干净。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import('three');
const { FACTORIES } = await import('../src/capabilities/r58-nav-layers.js');
const { CAPS } = await import('../src/capabilities/r58-nav.js');
const { createLayer } = await import('../src/capabilities/layers.js');
const { labIsland } = await import('../src/render/r57-grid-lab.js');

const { world, index } = labIsland({ radius: 10, seed: 3 });
const scene = new THREE.Scene();
const host = { scene, world, index, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 } };
let n = 0;
// 每层的行为断言：跑的是 Battle 开关背后的同一套实现，所以数值要说明「真的在做那件事」
const CHECK = {
  crowdfluid: (s) => assert.ok(s.steps === 90 && s.peakRho > 0 && s.left === 0, `人群在网内流动 ${JSON.stringify(s)}`),
  polyflow: (s) => assert.ok(s.arrows > 50 && s.paths >= 1, `面级出口箭头 + 漏斗路径 ${JSON.stringify(s)}`),
  berthschedule: (s) => assert.ok(s.boats >= 2 && s.conflicts === 0 && (s.conflicts0 === 0 || s.delayed > 0), `调度后零冲突 ${JSON.stringify(s)}`),
  ballisticcandidates: (s) => assert.ok(s.shots >= 1 && s.valid > 0 && s.rejectedExpr > 0 && s.noBest === 0, `候选弧有合法 / 被 Valid 拒 ${JSON.stringify(s)}`),
  meleeposes: (s) => assert.ok(s.slash > 0 && s.block > 0 && s.hit > 0 && s.trails > 0, `挥砍 / 举盾 / 受击 / 刃迹 ${JSON.stringify(s)}`),
};
const out = [];
for (const cap of CAPS) {
  assert.ok(FACTORIES[cap.meta.layer3d], cap.meta.layer3d); n++;
  assert.ok(cap.match(world).length >= 1, cap.meta.id + ' match'); n++;
  const layer = createLayer(cap.meta.layer3d, host);
  layer.refresh(world); for (let i = 0; i < 90; i++) layer.update(1 / 30);
  let verts = 0;
  scene.traverse((o) => { if (o.geometry) verts += o.geometry.getAttribute('position').count; });
  assert.ok(layer.count > 0 && verts > 0, `${cap.meta.layer3d} count=${layer.count} verts=${verts}`); n++;
  scene.traverse((o) => { if (o.geometry) { const a = o.geometry.getAttribute('position').array; for (const v of a) assert.ok(Number.isFinite(v)); } });
  n++;
  out.push(`${cap.meta.layer3d}=${layer.count}`);
  const st = layer.stats; out.push(JSON.stringify(st));
  CHECK[cap.meta.layer3d](st); n++;
  layer.dispose();
  assert.equal(scene.children.length, 0, 'dispose 后场景干净'); n++;
}
console.log(`r58-nav-layers: ${n} 项断言通过（${out.join(' ')}）`);
