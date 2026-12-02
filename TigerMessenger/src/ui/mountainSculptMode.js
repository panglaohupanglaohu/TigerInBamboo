// 高山圣城 v2 捏山（Townscaper 鼠标方式，没有参数面板）：
//   T 进出捏山 · 左键点 = 抬一层 · 右键点 = 降一层 · 按住 Shift = 单格（默认 3×3）· ⌘/Ctrl+Z 撤销
//   拖拽照常转镜头（按下到抬起移动 < 6 px 且 < 350 ms 才算一次点）；建筑 / 轨道 / 栈道格光标变红，点了也不动。
//   像坐飞艇一样边飞边捏：W/S 前进后退 · A/D 左右转 · Space/Ctrl 升降 · 按住 E 加速（捏山时这些键不再驱动人物 / 飞艇）
import * as THREE from 'three';
import { editMountainBrush, liveMountain, setMountainCells } from '../world/rea/mountainCandidate.js?v=mountain-r33';
import { morrisViewer } from '../world/morrisViewer.js';
import { createViewportOrbit } from '../scene-authoring/viewport-orbit.js';

const FLY_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'ControlLeft', 'ControlRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const TURN_SPEED = 1.3, BOOST = 3;

export function installMountainSculpt({ getCamera = () => globalThis.__tm?.camera, getRenderer = () => globalThis.__tm?.renderer, getScene = () => globalThis.__tm?.scene } = {}) {
  if (globalThis.__tmMountainSculpt) return globalThis.__tmMountainSculpt;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const undo = [], st = { on: false, hover: null, last: null, edits: 0 };
  let cursor = null, badge = null, down = null, hoverAt = 0, pend = null;
  const keys = new Set(), fly = { raf: 0, last: 0, own: null };
  const _up = new THREE.Vector3(), _up2 = new THREE.Vector3(), _fwd = new THREE.Vector3(), _off = new THREE.Vector3(), _q = new THREE.Quaternion();

  const el = () => getRenderer()?.domElement;
  // 只处理落在 3D 画布上的鼠标事件：面板 / 按钮（如「保存当前场景」）背后即使是山，也不能被捏山吞掉
  const onCanvas = (ev) => { const d = el(); return !!d && ev.target === d; };
  function ensureBadge() {
    if (badge) return badge;
    badge = document.createElement('div');
    badge.id = 'tm-mountain-sculpt-badge';
    badge.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9000;pointer-events:none;padding:8px 16px;border-radius:999px;'
      + 'background:rgba(20,28,24,.78);color:#eaf6e8;font:600 13px/1.3 system-ui,-apple-system,"PingFang SC",sans-serif;letter-spacing:.5px;'
      + 'box-shadow:0 6px 24px rgba(0,0,0,.35),inset 0 0 0 1px rgba(160,220,150,.35);backdrop-filter:blur(6px);transition:opacity .2s;white-space:nowrap;display:none';
    document.body.appendChild(badge);
    return badge;
  }
  function say(extra = '') {
    const b = ensureBadge();
    b.innerHTML = `⛰ 左键抬 · 右键降 · Shift 单格 · ⌘Z 撤销 · WASD 飞 · Space/Ctrl 升降 · E 加速 · T 退出${extra ? `<span style="opacity:.75;margin-left:10px">${extra}</span>` : ''}`;
  }
  function ensureCursor() {
    if (cursor) return cursor;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 64), 3));
    cursor = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x7dff8a, depthTest: false, transparent: true, opacity: 0.95 }));
    cursor.name = 'mountain-sculpt-cursor'; cursor.renderOrder = 999; cursor.frustumCulled = false; cursor.visible = false;
    return cursor;
  }
  function pick(ev) {
    const c = liveMountain(), cam = getCamera(), dom = el();
    if (!c?.mesh || !cam || !dom) return null;
    const r = dom.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObject(c.mesh, false)[0];
    return hit ? hit.point.clone() : null;
  }
  const radius = (ev) => (ev.shiftKey ? 0 : 1);
  function drawCursor(point, info, r) {
    const c = liveMountain(), cur = ensureCursor(); if (!c || !info?.cell) { cur.visible = false; return; }
    const scene = getScene(); if (scene && cur.parent !== scene) scene.add(cur);
    const { step, half, chart } = c, [ci, cj] = info.cell;
    chart.worldToStage(point, S);
    const y = S.y + 0.35, x0 = (ci - r) * step - half - step / 2, x1 = (ci + r) * step - half + step / 2, z0 = (cj - r) * step - half - step / 2, z1 = (cj + r) * step - half + step / 2;
    const pos = cur.geometry.attributes.position, pts = [];
    const edge = (ax, az, bx, bz, k) => { for (let t = 0; t < k; t++) pts.push([ax + ((bx - ax) * t) / k, az + ((bz - az) * t) / k]); };
    edge(x0, z0, x1, z0, 15); edge(x1, z0, x1, z1, 16); edge(x1, z1, x0, z1, 16); edge(x0, z1, x0, z0, 16); pts.push([x0, z0]);
    for (let k = 0; k < 64; k++) { const [x, z] = pts[Math.min(k, pts.length - 1)]; chart.toWorld(x, y, z, P); pos.setXYZ(k, P.x, P.y, P.z); }
    pos.needsUpdate = true; cur.geometry.computeBoundingSphere();
    const bad = info.blocked || !info.cells;
    cur.material.color.setHex(bad ? 0xff5a4e : 0x7dff8a); cur.visible = true;
    say(bad ? (info.reason || '这里不能再改') : `第 ${info.level} 层 · ${info.cells} 格可改`);
  }
  function onMove(ev) {
    if (!st.on) return;
    if (ev.target && !onCanvas(ev)) { if (cursor) cursor.visible = false; return; }
    pend = ev; const now = performance.now(); if (now - hoverAt < 40) return; hoverAt = now;
    const p = pick(pend); if (!p) { if (cursor) cursor.visible = false; st.hover = null; return; }
    const r = radius(pend), info = editMountainBrush(p, 1, { radius: r, dry: true });
    st.hover = info; drawCursor(p, info, r);
  }
  function onDown(ev) { if (!st.on || !onCanvas(ev) || (ev.button !== 0 && ev.button !== 2)) return; down = { x: ev.clientX, y: ev.clientY, t: performance.now(), b: ev.button }; }
  function onUp(ev) {
    if (!st.on || !down || ev.button !== down.b) return;
    if (!onCanvas(ev)) { down = null; return; }
    const d = down; down = null;
    if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 6 || performance.now() - d.t > 350) return;
    const p = pick(ev); if (!p) return;
    const r = editMountainBrush(p, d.b === 2 ? -1 : 1, { radius: radius(ev) });
    st.last = r;
    if (r.ok) { undo.push(r.undo); if (undo.length > 60) undo.shift(); st.edits++; ev.stopPropagation(); ev.preventDefault(); }
    onMove(ev); hoverAt = 0;
  }
  function onClick(ev) { if (st.on && onCanvas(ev) && liveMountain()?.mesh && pick(ev)) { ev.stopPropagation(); ev.preventDefault(); } }
  function onMenu(ev) { if (st.on && onCanvas(ev)) ev.preventDefault(); }
  function onKey(ev) {
    const tag = ev.target?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || ev.target?.isContentEditable) return;
    if (st.on && (ev.metaKey || ev.ctrlKey) && (ev.key === 'z' || ev.key === 'Z')) {
      const u = undo.pop(); if (u) { const r = setMountainCells(u); say(r.ok ? `已撤销 ${r.changed} 格` : r.reason); }
      ev.preventDefault(); ev.stopPropagation(); return;
    }
    if (ev.key === 't' || ev.key === 'T') { if (ev.metaKey || ev.ctrlKey || ev.altKey) return; toggle(); ev.stopPropagation(); }
  }
  // 飞行镜头：沿用编辑器的环绕镜头（右键拖转 / 滚轮远近仍可用），WASD 移动的是环绕中心；中心沿星球表面走，镜头的「上」跟着法线转
  function ensureOrbit() {
    const cam = morrisViewer.camera || getCamera(); if (!cam) return null;
    if (morrisViewer.applyTownCamera && morrisViewer.orbitInput?.target) return morrisViewer.orbitInput;
    // 不在编辑器镜头里（直接按 T 进来）：以屏幕中心看到的山体 / 前方 60 m 为中心建一个环绕镜头，退出时还原
    fly.own ||= { planetCamera: morrisViewer.planetCamera, apply: morrisViewer.applyTownCamera, orbit: morrisViewer.orbitInput, up: cam.up.clone(), fov: cam.fov };
    const c = liveMountain(); cam.updateMatrixWorld(true);
    ray.setFromCamera(ndc.set(0, 0), cam);
    const hit = c?.mesh ? ray.intersectObject(c.mesh, false)[0] : null;
    const center = hit ? hit.point.clone() : cam.position.clone().addScaledVector(cam.getWorldDirection(_fwd), 60);
    cam.up.copy(center).normalize(); cam.lookAt(center);
    return mountOrbit(cam, center);
  }
  function mountOrbit(cam, center) {
    const orbit = createViewportOrbit({ camera: cam, target: center, minDistance: 12, maxDistance: 900 });
    morrisViewer.orbitInput = orbit; morrisViewer.applyTownCamera = orbit.apply;
    if (!morrisViewer.planetCamera) morrisViewer.planetCamera = { scene: 'citadel', sculptFly: true };
    return orbit;
  }
  function flyStep(now) {
    fly.raf = 0; if (!st.on) return;
    const dt = Math.min(0.05, (now - (fly.last || now)) / 1000); fly.last = now;
    const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    const thrust = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), turn = k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight');
    const lift = (keys.has('Space') ? 1 : 0) - (keys.has('ControlLeft') || keys.has('ControlRight') ? 1 : 0);
    if (thrust || turn || lift) {
      const orbit = ensureOrbit(), cam = morrisViewer.camera || getCamera();
      if (orbit && cam) {
        const C = orbit.target, dist = cam.position.distanceTo(C), speed = Math.max(10, Math.min(90, dist * 0.35)) * (keys.has('KeyE') ? BOOST : 1);
        _up.copy(C).normalize(); _off.copy(cam.position).sub(C);
        if (turn) _off.applyAxisAngle(_up, turn * TURN_SPEED * dt);
        _fwd.copy(_off).multiplyScalar(-1).addScaledVector(_up, _off.dot(_up)); // 视线方向压到地平面 = 机头方向
        if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, -1).addScaledVector(_up, -_up.z);
        _fwd.normalize();
        C.addScaledVector(_fwd, thrust * speed * dt).addScaledVector(_up, lift * speed * 0.6 * dt);
        _up2.copy(C).normalize(); _q.setFromUnitVectors(_up, _up2); _off.applyQuaternion(_q);
        cam.position.copy(C).add(_off); cam.up.copy(_up2); cam.lookAt(C); cam.updateMatrixWorld(true);
        mountOrbit(cam, C.clone());
        if (pend) { hoverAt = 0; onMove(pend); }
      }
    }
    if (keys.size) fly.raf = requestAnimationFrame(flyStep); else fly.last = 0;
  }
  function onFlyKey(ev) {
    if (!st.on || !FLY_KEYS.has(ev.code)) return;
    const tag = ev.target?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || ev.target?.isContentEditable) return;
    if (tag === 'SELECT' || tag === 'BUTTON') ev.target.blur(); // 刚从「场景选择」/按钮进来焦点还在控件上：WASD 不该去切选项
    if (ev.type === 'keydown') { if (ev.metaKey) return; keys.add(ev.code); if (!fly.raf) fly.raf = requestAnimationFrame(flyStep); }
    else keys.delete(ev.code);
    ev.preventDefault(); ev.stopImmediatePropagation();
  }
  function releaseFly() {
    keys.clear(); if (fly.raf) cancelAnimationFrame(fly.raf); fly.raf = 0; fly.last = 0;
    const p = fly.own; fly.own = null; if (!p) return;
    const cam = morrisViewer.camera || getCamera();
    morrisViewer.planetCamera = p.planetCamera; morrisViewer.applyTownCamera = p.apply; morrisViewer.orbitInput = p.orbit;
    if (cam) { cam.up.copy(p.up); cam.fov = p.fov; cam.updateProjectionMatrix(); }
  }
  function toggle(on = !st.on) {
    if (on && !liveMountain()?.mesh) { const b = ensureBadge(); b.textContent = '⛰ 捏山：先进入高山圣城（v2 山体还没部署）'; b.style.display = 'block'; setTimeout(() => { if (!st.on) b.style.display = 'none'; }, 2200); return st; }
    st.on = on; const b = ensureBadge(); b.style.display = on ? 'block' : 'none'; if (on) say();
    if (!on && cursor) cursor.visible = false;
    if (!on) releaseFly();
    else { const ae = document.activeElement; if (ae && /^(SELECT|BUTTON)$/.test(ae.tagName)) setTimeout(() => ae.blur(), 0); }
    return st;
  }
  addEventListener('pointermove', onMove, true);
  addEventListener('pointerdown', onDown, true);
  addEventListener('pointerup', onUp, true);
  addEventListener('click', onClick, true);
  addEventListener('contextmenu', onMenu, true);
  addEventListener('keydown', onKey, true);
  addEventListener('keydown', onFlyKey, true);
  addEventListener('keyup', onFlyKey, true);
  addEventListener('blur', () => keys.clear());
  const api = { state: st, toggle, fly: () => ({ keys: [...keys], own: !!fly.own, center: morrisViewer.orbitInput?.target?.toArray?.().map((v) => +v.toFixed(2)) || null }), undo: () => { const u = undo.pop(); return u ? setMountainCells(u) : { ok: false, reason: '没有可撤销的' }; },
    // 验收 / 自动化：以世界坐标模拟一次点（dLv=+1 抬 / -1 降）
    clickAt: (point, dLv = 1, r = 1) => { const res = editMountainBrush(point, dLv, { radius: r }); if (res.ok) undo.push(res.undo); return res; } };
  globalThis.__tmMountainSculpt = api;
  return api;
}
