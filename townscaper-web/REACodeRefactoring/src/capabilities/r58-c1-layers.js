/**
 * r58-c1-layers.js — 第 58 批 c1 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 *
 * 五层都只加几何不改体素，实现全部是原版 REACode engine/ 模块的移植（node 测试逐位对照原版）：
 *   backlitrim        逆光反向外壳（core/backlit-rim.js，1751945034851570056）
 *   birdsorbit        原版海鸥（life/birds-orbit.js，1244892370392489989）
 *   butterflyorbit    原版蝴蝶（life/butterflies-orbit.js，1273520600221433857）
 *   waterfallribbons  原版瀑布缎带（water/waterfall-ribbons.js，1007587812462530561）
 *   splashrings       原版落水涟漪（life/splash-rings.js，1258421104756097029）
 */
import * as THREE from 'three';
import { createBacklitRim } from '../core/backlit-rim.js';
import { createBirds } from '../life/birds-orbit.js';
import { createButterflies } from '../life/butterflies-orbit.js';
import { createWaterfalls } from '../water/waterfall-ribbons.js';
import { createSplash } from '../life/splash-rings.js';
import { top, topIsBuilt } from './ops.js';

const Lh = (host) => host.levelHeight ?? 0.5;
const houseList = (w) => w.grid.cells.filter((c) => topIsBuilt(w, c.id)).map((c) => ({ cell: c, top: top(w, c.id) }));
const riverCells = (w) => (w.river ? w.grid.cells.filter((c) => w.river[c.id]).map((c) => c.id) : []);
/** 场景里的世界网格（WorldMesh 的几何带 aEdge 属性）。 */
const findLand = (host, skip) => { let g = null; host.scene.traverse((o) => { if (!g && o !== skip && o.isMesh && !o.userData.isBacklitRim && o.geometry?.getAttribute?.('aEdge')) g = o; }); return g; };

/** 一个移植对象（有 group / update / dispose）在 refresh 时整体重建。 */
function rebuildLayer(host, make, countOf) {
  let cur = null, t = 0;
  const drop = () => { if (!cur) return; cur.group?.parent?.remove(cur.group); cur.dispose(); cur = null; };
  return {
    refresh(w) { drop(); cur = make(w); if (cur?.group && !cur.group.parent) host.scene.add(cur.group); },
    update(dt = 1 / 60) { t += dt; cur?.update(dt, t); },
    dispose: drop,
    get count() { return cur ? countOf(cur) : 0; },
  };
}

export const FACTORIES = {
  backlitrim(host) {
    let rim = null, src = null;
    const attach = () => {
      src = findLand(host, rim?.mesh);
      rim?.dispose(); rim = null;
      if (!src) return;
      rim = createBacklitRim(src);
      rim.mesh.matrixAutoUpdate = false; rim.mesh.matrix.copy(src.matrixWorld);
      host.scene.add(rim.mesh);
    };
    return {
      refresh: attach,
      update() { const s = findLand(host, rim?.mesh); if (s !== src || (s && rim && rim.mesh.geometry !== s.geometry)) attach(); else if (s && rim) rim.mesh.matrix.copy(s.matrixWorld); },
      dispose() { rim?.dispose(); rim = null; },
      get count() { return rim ? 1 : 0; },
    };
  },
  birdsorbit(host) {
    return rebuildLayer(host, (w) => createBirds({ world: w, houses: houseList(w), count: 16, seed: 4, levelHeight: Lh(host) }),
      (b) => b.meshes.perchedBody.count + b.meshes.flyingBody.count);
  },
  butterflyorbit(host) {
    return rebuildLayer(host, (w) => createButterflies({ town: w, grid: w.grid, count: 14, seed: 5, avoid: houseList(w), groundAt: (c) => top(w, c.id) * Lh(host) }),
      (b) => b.stats().count);
  },
  waterfallribbons(host) {
    return rebuildLayer(host, (w) => createWaterfalls(w, w.grid, { cells: riverCells(w) }, { levelHeight: Lh(host), minDrop: 2 }),
      (f) => f.sites.length);
  },
  splashrings(host) {
    const sp = createSplash(host.scene, { waterY: 0 });
    let sites = [], clock = 0, next = 0;
    return {
      refresh(w) {
        const falls = createWaterfalls(w, w.grid, { cells: riverCells(w) }, { levelHeight: Lh(host), minDrop: 2 });
        sites = falls.sites.filter((s) => s.bottomY === 0).map((s) => ({ x: s.x, z: s.z }));
        falls.dispose();
        // 贴岸水格（每 7 格取一）补足落点：原版参考片里屋檐滴水落进运河
        const T = (id) => (id >= 0 ? top(w, id) : 0);
        w.grid.cells.forEach((c, i) => { if (i % 7 === 0 && T(c.id) === 0 && c.edgeNeighbors.some((n) => T(n) > 0)) sites.push({ x: c.cx, z: c.cz }); });
      },
      update(dt = 1 / 60) {
        clock += dt;
        if (sites.length && clock >= next) {
          const s = sites[(Math.random() * sites.length) | 0];
          sp.impact({ x: s.x, z: s.z, strength: 0.7 + Math.random() * 0.3 });
          next = clock + 0.45 + Math.random() * 0.5;
        }
        sp.update(dt);
      },
      dispose() { sp.dispose(); },
      get count() { return sites.length; },
    };
  },
};
