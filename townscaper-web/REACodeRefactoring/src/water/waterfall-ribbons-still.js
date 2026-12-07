/**
 * waterfall-ribbons-still.js — 原版缎带瀑布的静层（「先静后动」拆分，见 STILL-MOTION.md 第③节）。
 * 落点判据（河格向低邻格掉 ≥ minDrop 级、落进 ≤ intoLow 级低处，每条棱一次）与每处的缎带几何 / 落水泡沫盘几何，
 * 同一 town + grid + rivers + 参数 ⇒ 逐位相同。动层 waterfall-ribbons-motion.js 只给缎带挂滚动条纹材质并推进相位。
 * 规则与原版注释见合成器 waterfall-ribbons.js。
 */
import * as THREE from 'three';

/** 找出所有"河床掉 ≥ minDrop 级"的台阶 → 冻结的落点表（每项是普通对象，与原版 engine/waterfall.js 的 sites 逐项相等）。 */
export function findFallSites(town, grid, rivers, { minDrop = 2, intoLow = 1, levelHeight = 0.42 } = {}) {
  const cells = grid.cells;
  const riverSet = new Set(rivers && rivers.cells ? rivers.cells : []);
  const sites = [];
  const seen = new Set();

  for (const id of riverSet) {
    const c = cells[id];
    if (!c) continue;
    const h = town.top(c);
    const n = c.n || 4;   // R：网格格子边数取 c.n（原版恒为 4）
    for (let e = 0; e < n; e++) {
      const nid = c.edgeNeighbors[e];
      if (nid < 0) continue;
      const nb = cells[nid];
      const drop = h - town.top(nb);
      if (drop < minDrop) continue;
      if (intoLow !== null && town.top(nb) > intoLow) continue;
      // 同一条棱只建一次（两个方向都会走到）
      const key = id < nid ? id + ':' + nid : nid + ':' + id;
      if (seen.has(key)) continue;
      seen.add(key);
      const a = c.pts[e], b = c.pts[(e + 1) % n];
      const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
      // 缎带要贴在**崖面外侧**：从棱中点朝"下游那格的中心"推出去一点。
      // 第一版直接放在棱上，结果整条瀑布埋在两格之间的石缝里，全景一张都看不见。
      let ox = nb.cx - mx, oz = nb.cz - mz;
      const ol = Math.hypot(ox, oz) || 1;
      ox = ox / ol * 0.26; oz = oz / ol * 0.26;
      // 缎带的"横向" = 这条棱的方向；缎带就挂在这条棱上
      const ex = b.x - a.x, ez = b.z - a.z;
      const el = Math.hypot(ex, ez) || 1;
      sites.push({
        x: mx + ox, z: mz + oz,
        ux: ex / el, uz: ez / el,       // 沿棱
        topY: h * levelHeight,
        // 落水点：低于 1 级的格子就直接落到水面（0），否则落在下游河床
        bottomY: Math.max(0, town.top(nb) * levelHeight),
        drop: drop * levelHeight,
        edgeLen: el,
      });
    }
  }

  for (const s of sites) Object.freeze(s);
  return Object.freeze(sites);
}

/** 一处落点的缎带几何：segments 段竖条，底部稍外扩、横向一点点摆；带 aT（0 顶 … 1 底）/ aSide（±1）。 */
export function buildRibbonGeometry(s, width = 0.16, segments = 6) {
  const w = Math.min(width, s.edgeLen * 0.30);
  const pos = [], aT = [], aSide = [], idx = [];
  // 缎带：segments 段竖条，底部稍微外扩（水花张开的形状）
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = s.topY + (s.bottomY - s.topY) * t;
    const spread = 1 + t * 0.55;
    // 每段横向有一点点摆（不是笔直的刀片）
    const wob = Math.sin(t * 5.0 + s.x * 3.1) * 0.02 * t;
    for (const side of [-1, 1]) {
      const off = side * w * spread * 0.5;
      pos.push(
        s.x + s.ux * off + s.uz * wob,
        y,
        s.z + s.uz * off - s.ux * wob,
      );
      aT.push(t);
      aSide.push(side);
    }
    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(aSide, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** 落水泡沫盘半径（随棱长略放大）。 */
export const foamDiscRadius = (s, foamRadius = 0.30) => Math.max(0.12, foamRadius * (0.8 + s.edgeLen * 0.4));
/** 泡沫盘几何（14 段圆盘，未旋转；合成器把网格 rotation.x 设为 -π/2 平铺到水面）。 */
export const buildFoamDiscGeometry = (s, foamRadius = 0.30) => new THREE.CircleGeometry(foamDiscRadius(s, foamRadius), 14);
/** 泡沫盘材质：半透明白、不写深度，不随时钟变。 */
export const makeFoamDiscMaterial = () => new THREE.MeshBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0.5, depthWrite: false });

/** 全部落点的静层套件：冻结的 { sites, pieces:[{ ribbon, foam, foamAt:[x,y,z] }] }（只含几何与数据，不含网格 / 材质）。 */
export function buildFallKit(town, grid, rivers, { minDrop = 2, intoLow = 1, levelHeight = 0.42, width = 0.16, segments = 6, foamRadius = 0.30 } = {}) {
  const sites = findFallSites(town, grid, rivers, { minDrop, intoLow, levelHeight });
  const pieces = sites.map((s) => Object.freeze({
    ribbon: buildRibbonGeometry(s, width, segments),
    foam: buildFoamDiscGeometry(s, foamRadius),
    foamAt: Object.freeze([s.x, s.bottomY + 0.012, s.z]),
  }));
  return Object.freeze({ sites, pieces: Object.freeze(pieces) });
}
