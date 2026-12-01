// 视线遮挡检测（观战镜头用）：只对视线附近、可见、不透明、尺寸适中的网格做射线检测。
// 星球表面 / 天空 / 海面这类超大网格被半径上限排除（地面另由支撑半径兜底），候选表每 4 秒重建一次。
import * as THREE from 'three';

export function createSightline(scene, { maxRadius = 160, rebuildMs = 4000 } = {}) {
  let list = [], builtAt = -1e9;
  const ray = new THREE.Raycaster();
  ray.layers.enableAll();
  const sph = new THREE.Sphere(), mid = new THREE.Vector3(), dir = new THREE.Vector3();
  const visibleChain = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const opaque = (m) => { const ms = Array.isArray(m) ? m : [m]; return ms.some((x) => x && x.visible !== false && !(x.transparent && (x.opacity ?? 1) < 0.85) && x.colorWrite !== false); };
  function rebuild() {
    list = [];
    scene.updateMatrixWorld();
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.userData?.sightIgnore || !visibleChain(o) || !opaque(o.material)) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere?.();
      if (o.isInstancedMesh && !o.boundingSphere) o.computeBoundingSphere?.();
      const bs = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
      if (!bs) return;
      sph.copy(bs).applyMatrix4(o.matrixWorld);
      if (sph.radius > maxRadius || sph.radius < 0.15) return;
      list.push({ o, c: sph.center.clone(), r: sph.radius });
    });
    builtAt = performance.now();
  }
  // 人 / 旗 / 小道具（包围球 < minR）和树叶一律不算遮挡，也不算地面
  const soft = (it, ignore, minR) => it.r < minR || /tree|leaf|foliage|canopy|grass|flower|bush/i.test(it.o.name) || (ignore && ignore(it.o, it.r));
  function cast(from, to, ignore, near, minR) {
    if (performance.now() - builtAt > rebuildMs) rebuild();
    dir.copy(to).sub(from);
    const len = dir.length();
    if (len < 1e-3) return null;
    dir.multiplyScalar(1 / len);
    mid.copy(from).addScaledVector(dir, len / 2);
    const cand = [];
    for (const it of list) if (it.c.distanceTo(mid) <= len / 2 + it.r && !soft(it, ignore, minR)) cand.push(it.o);
    if (!cand.length) return null;
    ray.set(from, dir); ray.near = near; ray.far = len;
    return ray.intersectObjects(cand, false)[0] ?? null;
  }
  /** from→to 的视线被挡住时返回离 from 的距离，否则 null（离 from 不到 near 米的命中不算：焦点脚下的街面 / 护栏） */
  function blocked(from, to, ignore = null, near = 1.5) { const h = cast(from, to, ignore, near, 1.5); return h ? h.distance : null; }
  /** 焦点处真正看得见的地面（街面 / 台地 / 护栏顶）：从上空 above 米竖直往下打，返回命中点到球心的距离，没打到返回 null */
  function groundAt(p, ignore = null, above = 60) {
    const top = p.clone().setLength(p.length() + above), bottom = p.clone().setLength(Math.max(1, p.length() - above));
    const h = cast(top, bottom, ignore, 0, 1.5);
    return h ? h.point.length() : null;
  }
  return { blocked, groundAt, rebuild, get size() { return list.length; } };
}
