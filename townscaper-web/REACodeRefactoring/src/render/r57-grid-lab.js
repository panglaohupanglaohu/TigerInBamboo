/**
 * r57-grid-lab.js — grid 组 8 个实验页共用的小舞台：测试岛 + 拖拽环绕相机 + 底岛网格 + 显示层 host。
 * 只给实验页用；能力库本身不依赖它。
 */
import * as THREE from 'three';
import { buildQuadGrid, buildMixedGrid } from '../core/grid.js';
import { decorateCells, buildCellIndex } from '../core/spatial.js';
import { World } from '../core/world.js';
import { generateTerrain } from '../terrain/generate.js';
import { worldModules, mergeGeometries, toBufferGeometry } from '../core/meshmerge.js';

/** 测试岛：地形 + 成片的 1–3 层建筑（按 3×3 区块成簇，普查才会出现拐角 / 直通 / T 字）。 */
export function labIsland({ radius = 16, seed = 3, density = 0.45, mixed = false } = {}) {
  const grid = decorateCells(mixed ? buildMixedGrid({ radius, hexSize: 1, seed }) : buildQuadGrid({ radius, hexSize: 1 }));
  const world = new World(grid);
  generateTerrain(world, { seed });
  for (const c of grid.cells) {
    const t = world.top(c);
    if (t < 1 || t > 3) continue;
    const bx = Math.floor(c.cx / 3), bz = Math.floor(c.cz / 3);
    const h = Math.abs((bx * 73856093) ^ (bz * 19349663)) % 100;
    if (h >= density * 100) continue;
    const stories = 1 + ((c.id + h) % 3);
    for (let k = 1; k <= stories; k++) world.setSolid(c, t + k, true);
    world.color[c.id] = c.id % 6;
  }
  return { grid, world, index: buildCellIndex(grid) };
}

/** 舞台：渲染器 + 环绕相机（左键拖转、滚轮缩放）+ 底岛（岩石沙绿 / 建筑米白）+ 海面。 */
export function makeStage(canvas, { bg = 0x8fb4c0, levelHeight = 0.5 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667766, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-6, 12, 5); scene.add(sun);
  const orbit = { yaw: 0.7, pitch: 0.75, dist: 30, target: new THREE.Vector3() };
  const place = () => {
    const { yaw, pitch, dist, target } = orbit;
    camera.position.set(target.x + dist * Math.cos(pitch) * Math.sin(yaw), target.y + dist * Math.sin(pitch), target.z + dist * Math.cos(pitch) * Math.cos(yaw));
    camera.lookAt(target);
  };
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    orbit.yaw -= (e.clientX - drag[0]) * 0.006; orbit.pitch = Math.min(1.5, Math.max(0.05, orbit.pitch + (e.clientY - drag[1]) * 0.006));
    drag = [e.clientX, e.clientY]; place();
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); orbit.dist = Math.min(200, Math.max(3, orbit.dist * (1 + Math.sign(e.deltaY) * 0.08))); place(); }, { passive: false });
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  let base = null;
  const sea = new THREE.Mesh(new THREE.CircleGeometry(80, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5f97a8 }));
  sea.position.y = -0.02; scene.add(sea);
  /** 底岛：用 worldModules（全体素）按岩石 / 建筑分两张合并网格。 */
  function setWorld(world, { show = true } = {}) {
    if (base) { scene.remove(base); base.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
    base = new THREE.Group(); base.visible = show;
    const mods = worldModules(world, { L: levelHeight, builtOnly: false });
    const isRock = (m) => ((world.rock[m.cell] >> (m.lv - 1)) & 1) === 1;
    for (const [list, color] of [[mods.filter(isRock), 0xb9c48a], [mods.filter((m) => !isRock(m)), 0xf1ece0]]) {
      if (!list.length) continue;
      base.add(new THREE.Mesh(toBufferGeometry(THREE, mergeGeometries(list)), new THREE.MeshLambertMaterial({ color })));
    }
    scene.add(base);
    const cells = world.grid.cells; let cx = 0, cz = 0, R = 0;
    for (const c of cells) { cx += c.cx; cz += c.cz; }
    cx /= cells.length || 1; cz /= cells.length || 1;
    for (const c of cells) R = Math.max(R, Math.hypot(c.cx - cx, c.cz - cz));
    orbit.target.set(cx, 1, cz); orbit.dist = R * 2.1; place();
    return base;
  }
  const hooks = [];
  let last = performance.now();
  const loop = (t) => { const dt = Math.min(0.1, (t - last) / 1000); last = t; for (const f of hooks) f(dt); renderer.render(scene, camera); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  place();
  return { renderer, scene, camera, orbit, place, setWorld, onFrame: (f) => hooks.push(f), get base() { return base; }, levelHeight };
}

/** 显示层 host（同 layers.js 口径）。 */
export function layerHost(stage, world, index) {
  return { scene: stage.scene, world, index, levelHeight: stage.levelHeight, uTime: { value: 0 }, uNight: { value: 0 }, camera: stage.camera, chimneys: () => [] };
}
