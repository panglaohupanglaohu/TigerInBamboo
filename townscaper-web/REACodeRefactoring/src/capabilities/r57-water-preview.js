/**
 * r57-water-preview.js — water 组实验页共用的小型 3D 预览（只给 R/<name>.html 用，不进管线）。
 * 生成一座四边形网格岛（generateTerrain），按体素顶层拉成棱柱（岩石灰白 / 草绿顶），
 * 平色水面 (91,123,129)（1666429884208381953 实测水色），再挂上 r57-water-layers 的某个工厂。
 */
import * as THREE from 'three';
import { buildQuadGrid } from '../core/grid.js';
import { decorateCells } from '../core/spatial.js';
import { World } from '../core/world.js';
import { generateTerrain } from '../terrain/generate.js';
import { FACTORIES } from './r57-water-layers.js';

const topOf = (w, id) => { const m = w.solid[id]; return m === 0 ? 0 : 32 - Math.clz32(m); };

export function makePreviewWorld({ radius = 13, seed = 3 } = {}) {
  const world = new World(decorateCells(buildQuadGrid({ radius, hexSize: 1 })));
  generateTerrain(world, { seed });
  return world;
}

function landMesh(world, L, { rock = [201, 210, 209], rockLit = [232, 237, 236], grass = [169, 195, 154] } = {}) {
  const pos = [], col = [];
  const push = (p, c) => { pos.push(...p); col.push(c[0] / 255, c[1] / 255, c[2] / 255); };
  for (const c of world.grid.cells) {
    const t = topOf(world, c.id); if (!t) continue;
    const y = t * L, pts = c.pts;
    for (let i = 1; i < pts.length - 1; i++) { push([pts[0].x, y, pts[0].z], grass); push([pts[i + 1].x, y, pts[i + 1].z], grass); push([pts[i].x, y, pts[i].z], grass); }
    c.edgeNeighbors.forEach((nb, k) => {
      const tn = nb >= 0 ? topOf(world, nb) : 0; if (tn >= t) return;
      const [ia, ib] = c.edges[k]; const a = pts.find((p) => p.id === ia), b = pts.find((p) => p.id === ib);
      const shade = Math.abs((b.x - a.x)) > Math.abs(b.z - a.z) ? rockLit : rock, y0 = tn * L;
      push([a.x, y0, a.z], shade); push([b.x, y0, b.z], shade); push([b.x, y, b.z], shade);
      push([a.x, y0, a.z], shade); push([b.x, y, b.z], shade); push([a.x, y, a.z], shade);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} factory r57-water-layers 的工厂名
 * @returns {{world, layer, scene, camera, renderer, setLayer(on:boolean), frames:number}}
 */
export function mountPreview(canvas, factory, { radius = 13, seed = 3, palette, sky = 0xd7e3e4, dist = 22, height = 14, spin = 0.08, look = [0, 0.8, 0], angle = 0.7 } = {}) {
  const L = 0.5;
  const world = makePreviewWorld({ radius, seed });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height, false);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(sky);
  const camera = new THREE.PerspectiveCamera(35, (canvas.clientWidth || canvas.width) / (canvas.clientHeight || canvas.height), 0.1, 900);
  scene.add(landMesh(world, L, palette));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: new THREE.Color('rgb(91,123,129)') }));
  water.rotation.x = -Math.PI / 2; scene.add(water);
  const host = { scene, world, index: null, levelHeight: L, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [], camera };
  const layer = FACTORIES[factory](host); layer.refresh(world);
  const out = { world, layer, scene, camera, renderer, frames: 0, angle, spin };
  out.setLayer = (on) => { const g = scene.getObjectByName('r57-' + factory); if (g) g.visible = on; };
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    out.angle += dt * out.spin;
    camera.position.set(Math.cos(out.angle) * dist, height, Math.sin(out.angle) * dist); camera.lookAt(look[0], look[1], look[2]);
    layer.update(dt); renderer.render(scene, camera); out.frames++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return out;
}
