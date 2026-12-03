// 高山圣城 · 融合建造（用户 2026-12：「我要的是融合方式下的编辑，而不是你的山形笔刷」）
//
// 和莫西斯湖 / 十二门徒同一套 REACodeRefactoring 融合编辑：地形岩体 + Townscaper 房子在同一个 World 里，
// 由莫西斯湖的建城菜单（morrisTownscaper.js）当作一个编辑目标来驱动——左键划动建造、Shift / 右键删块、
// 涂色、岩石、撤销 / 重做、保存，全部是同一套规则（vendor world/app.js applyAt）。
//   网格   = 圣城山体的体素网格（mountainVoxel.js，3 m 一格，层高 L = plan.terrace.level，3.5 m）
//   岩石层 = 山体体素（只读镜像）；岩石工具 / 删岩改的是 plan.h，再走 setMountainCells 重建山体 + 地面 + 存档
//   房子层 = 本模块自己的 World 位（非 rock），buildBuildings 出网格（按 REA 比例缩放：格边 0.45、层高≈0.5）
// 建筑 / 轨道 / 栈道格不能动（allowed=false）。编辑时可以像坐飞艇一样 WASD 飞（Space/Ctrl 升降、E 加速）。
import * as THREE from 'three';
import { World, MAX_LEVEL } from '../../vendor/townscaper-rea-refactoring/src/core/world.js';
import { MeshWriter } from '../../vendor/townscaper-rea-refactoring/src/core/meshwriter.js';
import { buildBuildings } from '../../vendor/townscaper-rea-refactoring/src/build/buildings.js';
import { PALETTES } from '../../vendor/townscaper-rea-refactoring/src/core/palette.js';
import { liveMountain, setMountainCells } from './mountainCandidate.js?v=mountain-r34';
import { createViewportOrbit } from '../../scene-authoring/viewport-orbit.js';

export const CITADEL_FUSION_ID = 'citadel-fusion';
const KEY = 'tm.citadelFusion.houses.v1';
const SC = 0.45;                       // REA 的格边长（单位格 → 0.45），房子细节按这个比例调过
const FLY_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'ControlLeft', 'ControlRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function createCitadelFusion({ getScene, getCamera, viewer }) {
  let fw = null, src = null, c = null, mesh = null, hover = null, Lu = 0, U = 0;
  const pending = new Map();           // 岩石改动：cell id → 新层数（攒一拍再一次重建山体）
  let flushT = 0, editing = false;
  const P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3();

  // ---------- 世界：圣城体素网格的 REA 比例副本，岩石层镜像山体，房子层自己存 ----------
  function ensure() {
    const m = liveMountain();
    if (!m?.voxelWorld || !m.mesh || !m.chart) return null;
    if (fw && c === m && src === m.voxelWorld) return fw;
    if (!fw || c !== m) {
      c = m; const g = m.voxelWorld.grid || m.voxelWorld;
      const verts = g.verts.map((v) => ({ id: v.id, x: v.x * SC, z: v.z * SC }));
      const cells = g.cells.map((q) => ({ id: q.id, n: q.n, cx: q.cx * SC, cz: q.cz * SC, pts: q.pts.map((p) => verts[p.id]), edgeNeighbors: q.edgeNeighbors }));
      fw = new World({ cells, verts, vertexCells: g.vertexCells });
      fw.palette = PALETTES.town;
      U = m.step / SC; Lu = (m.plan.terrace?.level || 3.5) / U;
      syncAnchor(); syncRock(m.voxelWorld); load(); buildMesh();
    } else syncRock(m.voxelWorld), buildMesh();
    return fw;
  }
  function syncRock(tw) {
    src = tw;
    for (let i = 0; i < fw.solid.length; i++) {
      const r = tw.rock[i], house = fw.solid[i] & ~fw.rock[i] & ~r;
      fw.rock[i] = r; fw.solid[i] = r | house;
      if (!house) fw.color[i] = -1;
    }
    fw.touch?.();
  }
  // 建城菜单的镜头（updateCamera / frameTown）按 target.anchor 的局部坐标取景：
  // 这里给出「融合世界坐标（REA 比例）→ 星球世界」在圣城场地原点处的线性近似（切向基 × U）。
  const anchorObj = new THREE.Object3D(); anchorObj.name = 'citadel-fusion-anchor'; anchorObj.matrixAutoUpdate = false;
  function syncAnchor() {
    if (!c) return;
    const o = c.chart.toWorld(0, 0, 0, new THREE.Vector3());
    const ex = c.chart.toWorld(1, 0, 0, new THREE.Vector3()).sub(o).normalize();
    const ey = c.chart.toWorld(0, 1, 0, new THREE.Vector3()).sub(o).normalize();
    const ez = c.chart.toWorld(0, 0, 1, new THREE.Vector3()).sub(o).normalize();
    anchorObj.matrix.makeBasis(ex.multiplyScalar(U), ey.multiplyScalar(U), ez.multiplyScalar(U)).setPosition(o);
    anchorObj.matrixWorld.copy(anchorObj.matrix);
  }
  const allowed = (cell) => !!c && c.cls?.[cell.id] === 0 && !c.corridorSet?.has?.(cell.id);
  const maxLevel = () => MAX_LEVEL;

  // ---------- 存档：只存房子位 + 颜色（岩石跟山体存档走 mountainV2） ----------
  function encodeHouses() {
    const rows = [];
    for (let i = 0; i < fw.solid.length; i++) { const h = fw.solid[i] & ~fw.rock[i]; if (h) rows.push([i, h, fw.color[i]]); }
    return JSON.stringify({ v: 1, n: fw.solid.length, rows });
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d || d.n !== fw.solid.length) return;
      for (const [i, h, col] of d.rows) { const free = h & ~fw.rock[i]; if (!free) continue; fw.solid[i] |= free; fw.color[i] = col; }
    } catch {}
  }
  function persist() {
    flush();
    try { localStorage.setItem(KEY, encodeHouses()); } catch { return false; }
    try { globalThis.__tmMountainV2?.save?.(); } catch {}
    return true;
  }

  // ---------- 网格：buildBuildings（REA 比例）→ 米 → 贴球 ----------
  function buildMesh() {
    const scene = getScene?.(); if (!fw || !c) return;
    const w = new MeshWriter();
    let houses = 0; for (let i = 0; i < fw.solid.length; i++) if (fw.solid[i] & ~fw.rock[i]) houses++;
    let geo;
    if (houses) { buildBuildings(w, fw, { L: Lu, debugModules: false }); geo = w.toGeometry(); }
    else geo = new THREE.BufferGeometry();
    const pos = geo.getAttribute('position');
    if (pos) {
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k) / SC * c.step, y = pos.getY(k) * U, z = pos.getZ(k) / SC * c.step;
        c.chart.toWorld(x, y, z, P); pos.setXYZ(k, P.x, P.y, P.z);
      }
      pos.needsUpdate = true; geo.deleteAttribute('normal'); geo.computeVertexNormals(); geo.computeBoundingSphere();
    }
    if (!mesh) {
      mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82, metalness: 0 }));
      mesh.name = 'citadel-fusion-houses'; mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.isCitadelGround = true; mesh.userData.authoringLabel = '高山圣城 · 融合建造房子';
    } else { mesh.geometry.dispose(); mesh.geometry = geo; }
    if (scene && mesh.parent !== scene) scene.add(mesh);
    mesh.userData.houses = houses;
  }

  // ---------- 岩石改动写回山形：plan.h = 岩层数 × L，攒一拍批量重建 ----------
  function queueRock(cell) {
    const tw = src, ground = fw.ground(cell);
    if (ground === tw.ground(cell)) { pending.delete(cell.id); return; }
    // 高度场没法表示悬空岩块：岩层必须从底连续；岩石只能落在岩顶上（不能盖过房子）
    const want = fw.rock[cell.id], full = ground ? (1 << ground) - 1 : 0;
    if (want !== full) { const keep = fw.solid[cell.id] & ~fw.rock[cell.id] & ~full; fw.rock[cell.id] = full; fw.solid[cell.id] = full | keep; }
    pending.set(cell.id, ground);
    clearTimeout(flushT); flushT = setTimeout(flush, 80);
  }
  function flush() {
    clearTimeout(flushT); flushT = 0;
    if (!pending.size || !c) return;
    const L = c.plan.terrace?.level || 3.5, list = [...pending].map(([q, lv]) => [q, lv * L]);
    pending.clear();
    const r = setMountainCells(list);
    if (r.ok && c.voxelWorld !== src) syncRock(c.voxelWorld);
    buildMesh();
  }

  // ---------- 拾取：世界射线在山体场地坐标里步进体素（3 m 格、L 层） ----------
  function cellAt(x, z) {
    const i = Math.round((x + c.half) / c.step), j = Math.round((z + c.half) / c.step);
    return i >= 0 && j >= 0 && i < c.n && j < c.n ? fw.cells[j * c.n + i] : null;
  }
  function pickWorldRay(ray) {
    if (!ensure()) return null;
    const L = c.plan.terrace?.level || 3.5, ctr = c.chart.toWorld(0, 0, 0, new THREE.Vector3());
    const R = c.half * 1.5 + MAX_LEVEL * L, oc = D.copy(ray.origin).sub(ctr), b = oc.dot(ray.direction), q = oc.lengthSq() - R * R, disc = b * b - q;
    if (disc < 0) return null;
    const t0 = Math.max(0, -b - Math.sqrt(disc)), t1 = -b + Math.sqrt(disc);
    if (t1 < 0) return null;
    let prev = null;
    for (let t = t0; t <= t1; t += 0.6) {
      ray.at(t, P); c.chart.worldToStage(P, S);
      const cell = cellAt(S.x, S.z); if (!cell) { prev = null; continue; }
      if (S.y < 0) { if (!allowed(cell)) return null; return { cell, level: 0, point: P.clone(), water: true }; }
      const level = Math.floor(S.y / L) + 1;
      if (level > MAX_LEVEL) { prev = null; continue; }
      if (fw.isSolid(cell, level)) {
        if (!allowed(cell)) return null;
        const hit = { cell, level, point: P.clone() };
        // Townscaper：点在侧墙上 → 贴着那面墙往旁边盖（同层的相邻空格）
        if (prev && prev.cell !== cell && prev.level === level && allowed(prev.cell) && !fw.isSolid(prev.cell, level)) hit.place = prev;
        return hit;
      }
      prev = { cell, level };
    }
    return null;
  }

  // ---------- 悬停框：要盖 / 要删的那一格体素描边 ----------
  function updateHover(hit, mode) {
    if (!hover) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3));
      hover = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.95 }));
      hover.name = 'citadel-fusion-hover'; hover.renderOrder = 999; hover.frustumCulled = false; hover.visible = false;
    }
    const scene = getScene?.(); if (scene && hover.parent !== scene) scene.add(hover);
    if (!hit || !fw) { hover.visible = false; return; }
    const L = c.plan.terrace?.level || 3.5;
    let cell = hit.cell, lv;
    if (mode === 'erase') { lv = hit.level || fw.top(cell); if (!lv) { hover.visible = false; return; } }
    else if (hit.place && mode !== 'paint') { cell = hit.place.cell; lv = hit.place.level; }
    else if (mode === 'paint') { lv = fw.top(cell); if (!lv) { hover.visible = false; return; } }
    else { const top = fw.top(cell), empty = hit.level >= 1 && !fw.isSolid(cell, hit.level); lv = empty ? hit.level : Math.min(MAX_LEVEL, top + 1); }
    const y0 = (lv - 1) * L + 0.05, y1 = lv * L - 0.05, pos = hover.geometry.getAttribute('position'), pts = cell.pts;
    let k = 0; const put = (p, y) => { c.chart.toWorld(p.x / SC * c.step, y, p.z / SC * c.step, P); pos.setXYZ(k++, P.x, P.y, P.z); };
    for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; put(a, y0); put(b, y0); put(a, y1); put(b, y1); put(a, y0); put(a, y1); }
    pos.needsUpdate = true;
    hover.material.color.setHex(mode === 'erase' ? 0xff6a5a : mode === 'rock' ? 0xd9c48a : 0xffffff); hover.visible = true;
  }

  // ---------- 飞艇式飞行：WASD 推环绕中心沿星球表面走（与捏山模式同一手感） ----------
  const keys = new Set(), fly = { raf: 0, last: 0 };
  const _up = new THREE.Vector3(), _up2 = new THREE.Vector3(), _fwd = new THREE.Vector3(), _off = new THREE.Vector3(), _q = new THREE.Quaternion();
  function flyStep(now) {
    fly.raf = 0; if (!editing) return;
    const dt = Math.min(0.05, (now - (fly.last || now)) / 1000); fly.last = now;
    const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    const thrust = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), turn = k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight');
    const lift = (keys.has('Space') ? 1 : 0) - (keys.has('ControlLeft') || keys.has('ControlRight') ? 1 : 0);
    const orbit = viewer.orbitInput, cam = viewer.camera || getCamera?.();
    if ((thrust || turn || lift) && orbit?.target && cam) {
      const C = orbit.target.clone(), dist = cam.position.distanceTo(C), speed = Math.max(10, Math.min(90, dist * 0.35)) * (keys.has('KeyE') ? 3 : 1);
      _up.copy(C).normalize(); _off.copy(cam.position).sub(C);
      if (turn) _off.applyAxisAngle(_up, turn * 1.3 * dt);
      _fwd.copy(_off).multiplyScalar(-1).addScaledVector(_up, _off.dot(_up));   // 视线压到地平面 = 机头方向
      if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, -1).addScaledVector(_up, -_up.z);
      _fwd.normalize();
      C.addScaledVector(_fwd, thrust * speed * dt).addScaledVector(_up, lift * speed * 0.6 * dt);
      _up2.copy(C).normalize(); _q.setFromUnitVectors(_up, _up2); _off.applyQuaternion(_q);
      cam.position.copy(C).add(_off); cam.up.copy(_up2); cam.lookAt(C); cam.updateMatrixWorld(true);
      const o = createViewportOrbit({ camera: cam, target: C, minDistance: 8, maxDistance: 900 });
      viewer.orbitInput = o; viewer.applyTownCamera = o.apply;
    }
    if (keys.size) fly.raf = requestAnimationFrame(flyStep); else fly.last = 0;
  }
  function onFlyKey(ev) {
    if (!editing || !FLY_KEYS.has(ev.code)) return;
    const tag = ev.target?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || ev.target?.isContentEditable) return;
    if (tag === 'SELECT' || tag === 'BUTTON') ev.target.blur();
    if (ev.type === 'keydown') { if (ev.metaKey) return; keys.add(ev.code); if (!fly.raf) fly.raf = requestAnimationFrame(flyStep); }
    else keys.delete(ev.code);
    ev.preventDefault(); ev.stopImmediatePropagation();
  }
  addEventListener('keydown', onFlyKey, true); addEventListener('keyup', onFlyKey, true); addEventListener('blur', () => keys.clear());

  let badge = null;
  function setBadge(on) {
    if (!badge) {
      badge = document.createElement('div'); badge.id = 'tm-citadel-fusion-badge';
      badge.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9000;pointer-events:none;padding:8px 16px;border-radius:999px;background:rgba(20,28,24,.78);color:#eaf6e8;font:600 13px/1.3 system-ui,-apple-system,"PingFang SC",sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);white-space:nowrap';
      badge.textContent = '🏘 融合建造：左键盖房（点侧墙贴着盖）· Shift/右键删块 · 「岩石」工具加山体 · WASD 飞 · Space/Ctrl 升降 · E 加速';
      document.body.append(badge);
    }
    badge.style.display = on ? 'block' : 'none';
  }

  const target = {
    id: CITADEL_FUSION_ID, kind: 'citadel', name: '高山圣城 · 融合建造', sceneId: 'citadel', replaces: 'editor:citadel',
    get world() { return ensure() || new World({ cells: [], verts: [], vertexCells: new Map() }); },
    get anchor() { ensure(); return anchorObj; }, undo: [], redo: [],
    ready: () => !!ensure(),
    allowed: (cell) => allowed(cell), maxLevel,
    pickWorldRay, updateHover,
    rebuild(hit) {
      if (!fw) return;
      const cells = hit?.cell ? [hit.cell, hit.place?.cell].filter(Boolean) : [];
      let rockChanged = false;
      for (const cell of cells) if (fw.rock[cell.id] !== src.rock[cell.id]) { queueRock(cell); rockChanged = true; }
      if (!rockChanged) buildMesh();
    },
    snapshot: () => (ensure(), fw.snapshot()),
    restore(s) {
      ensure(); fw.restore(s);
      for (const cell of fw.cells) if (fw.rock[cell.id] !== src.rock[cell.id]) queueRock(cell);
      if (!pending.size) buildMesh(); else flush();
    },
    persist,
    reset() { ensure(); for (let i = 0; i < fw.solid.length; i++) { fw.solid[i] = fw.rock[i]; fw.color[i] = -1; } fw.touch?.(); buildMesh(); persist(); },
    encode: () => (ensure(), encodeHouses()),
    setEditing(on) { editing = !!on; if (on) ensure(); else { keys.clear(); if (hover) hover.visible = false; flush(); } setBadge(editing); },
    stats: () => ({ ready: !!fw, houses: mesh?.userData.houses || 0, tris: mesh?.geometry?.index ? mesh.geometry.index.count / 3 : (mesh?.geometry?.getAttribute('position')?.count || 0) / 3, Lu, U, pending: pending.size, editing }),
    get mesh() { return mesh; },
  };
  // 开局：山体部署好就把存档里的房子盖出来（不进编辑也看得见）
  { let tries = 0; const boot = setInterval(() => { if (ensure() || ++tries > 120) clearInterval(boot); }, 2000); }
  return target;
}
