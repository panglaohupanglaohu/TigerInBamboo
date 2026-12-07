/**
 * splash-rings-motion.js — 原版落水涟漪的动层（「先静后动」拆分）：环池、落水 / 木桩脉冲的待生环、逐帧推半径与淡出。
 * 只读静层套件（splash-rings-still.js 的环几何 / 模板材质 / 水面高度 / 缩放），每个环克隆一份材质写自己的不透明度。
 */
import * as THREE from 'three';
import { RING_LIFE, RING_MAX_R, FOAM_LIFE } from './splash-rings-still.js';

/** 在 group 上跑涟漪：返回 { impact, pulse, update, stats, rings }（rings = 复用池，供合成器 dispose）。 */
export function createSplashMotion(kit, group, { maxRings = 64 } = {}) {
  const pool = [];        // 活跃的环
  const rings = [];       // 复用的 mesh
  function take() {
    const r = rings.pop() || new THREE.Mesh(kit.ringGeo, kit.ringMat.clone());
    r.visible = true;
    group.add(r);
    return r;
  }
  function give(r) {
    group.remove(r);
    if (rings.length < maxRings) rings.push(r);
  }

  /**
   * 在 (x,z) 打一个水花。
   * @param {{x:number,z:number,strength?:number,delay?:number}} o
   */
  function impact({ x, z, strength = 1, delay = 0 }) {
    // 参考片里一次落水出 3 圈（内圈 + 两圈外扩），每圈错开 0.1~0.13 s
    for (let i = 0; i < 3; i++) {
      pool.push({
        kind: 'ring', x, z,
        t: -delay - i * 0.11,
        life: RING_LIFE * (0.85 + 0.15 * i),
        r0: 0.06 * strength,
        r1: RING_MAX_R * kit.scale * (0.75 + 0.25 * i) * strength,
        mesh: null,
      });
    }
    // 泡沫冠
    pool.push({ kind: 'foam', x, z, t: -delay, life: FOAM_LIFE, r0: 0.10, r1: 0.42 * kit.scale * strength, mesh: null });
  }

  /** 木桩周围那种周期性小环。 */
  function pulse({ x, z, period = 1.5, radius = 0.55 }) {
    pool.push({ kind: 'ring', x, z, t: 0, life: RING_LIFE * 0.7, r0: 0.10, r1: radius, mesh: null, soft: true });
    return { next: period };
  }

  let clock = 0;
  function update(dt) {
    clock += dt;
    for (let i = pool.length - 1; i >= 0; i--) {
      const p = pool[i];
      p.t += dt;
      if (p.t < 0) continue;                      // 还没出生
      if (!p.mesh) p.mesh = take();
      const k = Math.min(1, p.t / p.life);
      const r = p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - k, 2));   // ease-out：一开始快，之后慢
      p.mesh.position.set(p.x, kit.waterY + 0.012 + i * 1e-5, p.z);
      p.mesh.scale.set(r, 1, r);
      const a = p.kind === 'foam'
        ? Math.pow(1 - k, 2) * 0.95
        : (p.soft ? 0.35 : 0.85) * Math.pow(1 - k, 1.6);
      p.mesh.material.opacity = a;
      // 泡沫冠厚一点、环始终是细线
      p.mesh.material.opacity = p.kind === 'foam' ? a * 0.9 : a;

      if (k >= 1) { give(p.mesh); pool.splice(i, 1); }
    }
  }

  return {
    impact, pulse, update, rings,
    stats() {
      return {
        active: pool.length,
        kinds: pool.reduce((m, p) => { m[p.kind] = (m[p.kind] || 0) + 1; return m; }, {}),
        // 当前最外圈的半径（用来和参考片对比"扩到多宽"）
        maxRadius: +pool.filter((p) => p.mesh && p.kind === 'ring')
          .reduce((mx, p) => Math.max(mx, p.mesh.scale.x), 0).toFixed(3),
        clock: +clock.toFixed(2),
      };
    },
  };
}
