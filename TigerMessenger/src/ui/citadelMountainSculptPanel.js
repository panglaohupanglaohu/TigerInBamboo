// 高山圣城 · 山形笔刷面板（取代原「古堡 · 搭建」里的高山圣城入口）。
// 面板打开时：左键在山上按住拖动 = 用当前笔刷改山形；旧城 / 新城建筑与台面在锁定区内（红点），笔刷不改。
// 松手后重建体素外观并刷新行走缓存；保存写 localStorage（Ctrl+S），撤销 Ctrl+Z。
import * as THREE from "three";
import { makePanelDraggable } from "./dragPanel.js";

const MODES = [
  { id: "raise", label: "抬升" },
  { id: "lower", label: "压低" },
  { id: "smooth", label: "抹平" },
  { id: "flatten", label: "找平" },
];

/**
 * @param {object} o
 * @param {HTMLElement} o.dom 画布
 * @param {THREE.Camera} o.camera
 * @param {THREE.Scene} o.scene
 * @param {() => any} o.getSculpt 返回 attachCitadelMountainSculpt 的结果（山体加载完成前为 null）
 * @param {() => boolean} [o.canEdit]
 * @param {(msg: string, sec?: number) => void} [o.toast]
 * @param {() => void} [o.onOpen]
 * @param {() => void} [o.onClose]
 */
export function createCitadelMountainSculptPanel({ dom, camera, scene, getSculpt, canEdit = () => true, toast = () => {}, onOpen = () => {}, onClose = () => {} }) {
  let mode = "raise", radius = 12, strength = 4, showLock = true, open = false;
  const panel = document.createElement("div");
  panel.id = "citadel-sculpt-panel";
  panel.style.cssText =
    "position:fixed;right:16px;top:64px;z-index:40;width:300px;display:none;" +
    "background:rgba(255,255,255,.94);border:1px solid #c3ccd4;border-radius:10px;" +
    "box-shadow:0 6px 24px rgba(30,40,50,.18);font:13px/1.5 -apple-system,'PingFang SC',sans-serif;color:#2a2b2d;overflow:hidden;";
  panel.innerHTML = `
    <div id="cs-head" style="display:flex;align-items:center;gap:6px;padding:7px 10px;background:#4a3a1a;color:#fff;">
      <strong style="flex:1;font-size:13px;">高山圣城 · 山形笔刷</strong>
      <button type="button" id="cs-close" title="关闭" style="background:none;border:none;color:#fff;cursor:pointer;font-size:13px;">✕</button>
    </div>
    <div style="padding:10px 12px 12px;">
      <div id="cs-modes" style="display:flex;gap:5px;flex-wrap:wrap;"></div>
      <label style="display:flex;align-items:center;gap:6px;margin-top:8px;">半径 <input id="cs-radius" type="range" min="4" max="40" step="1" value="${radius}" style="flex:1"><span id="cs-radius-v">${radius} m</span></label>
      <label style="display:flex;align-items:center;gap:6px;">力度 <input id="cs-strength" type="range" min="1" max="12" step="1" value="${strength}" style="flex:1"><span id="cs-strength-v">${strength}</span></label>
      <label style="display:flex;align-items:center;gap:6px;"><input id="cs-lock" type="checkbox" checked> 显示锁定区（旧城 / 新城台面）</label>
      <div style="margin-top:6px;color:#5a6570;font-size:11px;">在山上按住左键拖动改山形 · 红点区域是旧城、新城的建筑与台面，保持不动 · Ctrl+Z 撤销 · Ctrl+S 保存</div>
      <div style="display:flex;gap:5px;margin-top:8px;flex-wrap:wrap;">
        <button type="button" id="cs-save" title="保存山形（Ctrl+S）">保存</button>
        <button type="button" id="cs-undo" title="撤销（Ctrl+Z）">撤销</button>
        <button type="button" id="cs-redo" title="重做（Ctrl+Y）">重做</button>
        <button type="button" id="cs-reset" title="恢复生成的原山形（保存后生效）">恢复原山形</button>
      </div>
      <div id="cs-status" style="margin-top:7px;color:#4a5560;font:11px/1.5 monospace;"></div>
    </div>`;
  document.body.appendChild(panel);
  const btnStyle = "border:1px solid #9aa4ad;background:#fff;border-radius:6px;padding:2px 9px;cursor:pointer;font:inherit;";
  panel.querySelectorAll("button").forEach((b) => { if (b.id !== "cs-close") b.style.cssText = btnStyle; });
  const modesEl = panel.querySelector("#cs-modes");
  for (const m of MODES) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.mode = m.id; b.textContent = m.label; b.style.cssText = btnStyle;
    b.addEventListener("click", () => { mode = m.id; paintModes(); });
    modesEl.appendChild(b);
  }
  function paintModes() { for (const b of modesEl.children) { const on = b.dataset.mode === mode; b.style.background = on ? "#4a3a1a" : "#fff"; b.style.color = on ? "#fff" : "#2a2b2d"; } }
  paintModes();
  makePanelDraggable(panel, panel.querySelector("#cs-head"), "tm.citadel-sculpt-panel.pos");
  const statusEl = panel.querySelector("#cs-status");
  const bind = (id, fn) => panel.querySelector("#" + id).addEventListener("click", fn);
  panel.querySelector("#cs-radius").addEventListener("input", (e) => { radius = +e.target.value; panel.querySelector("#cs-radius-v").textContent = radius + " m"; });
  panel.querySelector("#cs-strength").addEventListener("input", (e) => { strength = +e.target.value; panel.querySelector("#cs-strength-v").textContent = strength; });
  panel.querySelector("#cs-lock").addEventListener("change", (e) => { showLock = e.target.checked; refreshLockOverlay(); });
  bind("cs-close", () => close());
  bind("cs-save", () => save());
  bind("cs-undo", () => { if (!getSculpt()?.undo()) toast("没有可撤销的笔画", 1.4); refreshStatus(); });
  bind("cs-redo", () => { if (!getSculpt()?.redo()) toast("没有可重做的笔画", 1.4); refreshStatus(); });
  bind("cs-reset", () => { const s = getSculpt(); if (!s) return; s.reset(); toast("已恢复原山形（保存后写入存档）", 2); refreshStatus(); });

  function refreshStatus() {
    const s = getSculpt();
    if (!s) { statusEl.textContent = "山体还在加载…"; return; }
    const st = s.state();
    statusEl.textContent = `已改 ${st.editedCells} m² · ${st.dirty ? "未保存" : "已保存"} · 锁定 ${s.report.lockedCells} m²`;
  }
  function save() {
    const s = getSculpt(); if (!s) return false;
    const ok = s.save(); toast(ok ? "山形已保存" : "山形保存失败", 1.6); refreshStatus(); return ok;
  }

  // 笔刷圈 + 锁定区点阵
  const ringGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(65 * 3), 3));
  const ring = new THREE.Line(ringGeo, new THREE.LineBasicMaterial({ color: 0xffe08a, depthTest: false, transparent: true }));
  ring.name = "citadel-sculpt-brush"; ring.renderOrder = 999; ring.visible = false; ring.frustumCulled = false; ring.raycast = () => {};
  scene.add(ring);
  let lockPoints = null;
  function refreshLockOverlay() {
    const s = getSculpt();
    if (!s) return;
    if (!lockPoints) {
      const pts = [], w = new THREE.Vector3();
      for (const [k, wgt] of s.lockBins) {
        if (wgt < 1) continue;
        const ix = Math.round(k / 100003), iz = k - ix * 100003, x = (ix + 0.5) * s.lockBin, z = (iz + 0.5) * s.lockBin, h = s.heightAt(x, z);
        if (h == null) continue;
        s.toWorld(x, h + 0.6, z, w); pts.push(w.x, w.y, w.z);
      }
      const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      lockPoints = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe0453a, size: 6, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
      lockPoints.name = "citadel-sculpt-lock-overlay"; lockPoints.raycast = () => {}; lockPoints.frustumCulled = false;
      scene.add(lockPoints);
    }
    lockPoints.visible = open && showLock;
  }
  const tmp = new THREE.Vector3();
  function placeRing(x, z, locked) {
    const s = getSculpt(), arr = ringGeo.attributes.position.array;
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2, px = x + Math.cos(a) * radius, pz = z + Math.sin(a) * radius, h = s.heightAt(px, pz) ?? s.heightAt(x, z) ?? 0;
      s.toWorld(px, h + 0.5, pz, tmp); arr[i * 3] = tmp.x; arr[i * 3 + 1] = tmp.y; arr[i * 3 + 2] = tmp.z;
    }
    ringGeo.attributes.position.needsUpdate = true; ringGeo.computeBoundingSphere();
    ring.material.color.set(locked >= 1 ? 0xe0453a : 0xffe08a);
    ring.visible = true;
  }

  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster();
  function pickAt(e) {
    const s = getSculpt(); if (!s) return null;
    const rect = dom.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return s.pick(ray.ray.origin, ray.ray.direction);
  }
  let painting = false, last = 0, lastVoxel = 0, lastHit = null;
  const active = () => open && canEdit() && !!getSculpt();
  dom.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !active() || e.target !== dom) return;
    const hit = pickAt(e); if (!hit) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const s = getSculpt();
    painting = true; last = performance.now(); lastVoxel = last; lastHit = hit;
    s.beginStroke(hit.x, hit.z);
    s.stroke(hit.x, hit.z, { mode, radius, strength, dt: 1 / 30 });
    s.apply();
    dom.setPointerCapture?.(e.pointerId);
  }, true);
  dom.addEventListener("pointermove", (e) => {
    if (!active()) { ring.visible = false; return; }
    const hit = pickAt(e);
    if (!hit) { ring.visible = false; return; }
    lastHit = hit;
    placeRing(hit.x, hit.z, hit.locked);
    if (!painting) return;
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    const s = getSculpt();
    s.stroke(hit.x, hit.z, { mode, radius, strength, dt });
    s.apply();
    // 拖动中每 0.6 s 重建一次体素外观，松手时完整刷新
    if (now - lastVoxel > 600) { lastVoxel = now; s.commit({ terrain: false }); }
  });
  const endStroke = () => {
    if (!painting) return;
    painting = false;
    getSculpt()?.commit();
    refreshStatus();
  };
  dom.addEventListener("pointerup", (e) => { if (e.button === 0) endStroke(); });
  dom.addEventListener("pointercancel", endStroke);
  // 按住时持续施力（鼠标不动也继续抬 / 压）
  let holdTimer = 0;
  function tick() {
    if (!painting || !lastHit) return;
    const s = getSculpt(), now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    s.stroke(lastHit.x, lastHit.z, { mode, radius, strength, dt }); s.apply();
    if (now - lastVoxel > 600) { lastVoxel = now; s.commit({ terrain: false }); }
  }
  window.addEventListener("keydown", (e) => {
    if (!open) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "s") { e.preventDefault(); save(); }
    else if ((e.ctrlKey || e.metaKey) && k === "z" && !e.shiftKey) { e.preventDefault(); getSculpt()?.undo(); refreshStatus(); }
    else if ((e.ctrlKey || e.metaKey) && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); getSculpt()?.redo(); refreshStatus(); }
  });

  function openPanel() {
    if (open) return;
    open = true; panel.style.display = "block";
    holdTimer = setInterval(tick, 50);
    refreshLockOverlay(); refreshStatus(); onOpen();
    if (!getSculpt()) toast("高山圣城山体还在加载，稍后即可用笔刷", 2.2);
  }
  function close() {
    if (!open) return;
    endStroke();
    open = false; panel.style.display = "none"; ring.visible = false;
    clearInterval(holdTimer);
    if (lockPoints) lockPoints.visible = false;
    onClose();
  }
  return { open: openPanel, close, isOpen: () => open, save, isEditing: () => open && painting, element: panel, refresh: refreshStatus };
}
