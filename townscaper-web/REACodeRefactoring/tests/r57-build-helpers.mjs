// R57 build 组测试公用：测试岛（与 tools/test-capabilities.mjs 同口径）、手搭小世界、three 的 node 加载与假 host。
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells, buildCellIndex } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** 测试岛：radius 28 四边形网格 + seed 3 地形 + 25 根加高 2 层的楼。 */
export function testWorld() {
  const grid = decorateCells(buildQuadGrid({ radius: 28, hexSize: 1 }));
  const w = new World(grid);
  generateTerrain(w, { seed: 3 });
  let b = 0;
  for (const c of grid.cells) { const t = w.top(c); if (t >= 1 && t <= 2 && c.id % 37 === 0 && b < 25) { w.setSolid(c, t + 1, true); w.setSolid(c, t + 2, true); w.color[c.id] = c.id % 6; b++; } }
  return w;
}

/** 空白小世界（全是水），供手搭场景。 */
export function blankWorld(radius = 8) {
  return new World(decorateCells(buildQuadGrid({ radius, hexSize: 1 })));
}

/** 离 (x,z) 最近的格。 */
export function cellNear(w, x, z) {
  let best = null, bd = Infinity;
  for (const c of w.cells) { const d = Math.hypot(c.cx - x, c.cz - z); if (d < bd) { bd = d; best = c; } }
  return best;
}

let THREE = null;
/** 在 node 里把 'three' 解析到 vendor/three.module.js，并给 document/canvas 一个够用的假实现。 */
export async function loadThree() {
  if (THREE) return THREE;
  register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
  const grad = () => ({ addColorStop() {} });
  const ctx2d = new Proxy({ calls: [] }, { get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? grad : (...a) => { t.calls.push(k); }), set: (t, k, v) => { t[k] = v; return true; } });
  const el = () => ({ style: {}, appendChild() {}, remove() {}, addEventListener() {}, getContext: () => ctx2d, width: 0, height: 0 });
  globalThis.document ??= new Proxy({ createElement: el, body: el(), createElementNS: el, getElementById: () => el() }, { get: (t, k) => (k in t ? t[k] : () => el()) });
  THREE = await import('three');
  return THREE;
}

/** 显示层工厂需要的 host。 */
export async function fakeHost(world) {
  const T = await loadThree();
  return { scene: new T.Scene(), world, index: buildCellIndex(world.grid), levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [] };
}

/** 建一个层、refresh、跑几帧，返回 {layer, host, meshes}。 */
export async function runLayer(name, world, frames = 30) {
  const host = await fakeHost(world);
  const { FACTORIES } = await import('../src/capabilities/r57-build-layers.js');
  const layer = FACTORIES[name](host);
  layer.refresh(world);
  for (let i = 0; i < frames; i++) layer.update(1 / 60);
  const meshes = [];
  host.scene.traverse((o) => { if (o.isMesh || o.isLine || o.isSprite) meshes.push(o); });
  return { layer, host, meshes };
}
