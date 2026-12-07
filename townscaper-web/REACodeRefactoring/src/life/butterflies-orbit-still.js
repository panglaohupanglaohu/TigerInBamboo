// butterflies-orbit-still.js —「先静后动」静层：原版 REACode engine/butterflies.js 里与时间无关的部分。
//   候选落点（只取草地/花坛，剔掉房子周围）、落点地面高度、按随机流挑落点 pickSpot、每只出生参数 seedButterflies、
//   翅膀几何 + 纯亮色材质（buildButterflyKit）。交给动层（butterflies-orbit-motion.js）的数据全部冻结；本文件不读时间。

import * as THREE from 'three';

export const LEVEL = 0.42;

function hash2(x, z, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
void hash2; // 原版保留未用

/** 原版的线性同余随机流（种子 0 视作 1）；静层播种与动层换点共用同一条流。 */
export function lcg(seed) {
  let s = (seed | 0) || 1;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) | 0;
    return ((s >>> 8) & 0xffff) / 0xffff;
  };
}

/** 两片小三角 + 一点身体：远看就是一张会张合的纸片。 */
function wingGeometry() {
  const g = new THREE.BufferGeometry();
  // 两片翅膀（左右各一）在内侧留一条缝，中间那道缝就是"身体"
  const v = new Float32Array([
    0, 0, -0.5, -1, 0, 0.5, 0, 0, 0.5,     // 左翅
    0, 0, -0.5, 0, 0, 0.5, 1, 0, 0.5,      // 右翅
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/** 翅膀几何 + 材质（冻结套件）。 */
export function buildButterflyKit() {
  const geometry = wingGeometry();
  const material = new THREE.MeshBasicMaterial({
    color: '#fdfaf0',
    side: THREE.DoubleSide,
    // 蝴蝶太小，进光照会变成灰点；原文里它们就是纯亮色块
    toneMapped: false,
  });
  return Object.freeze({ geometry, material });
}

/**
 * 候选落点场：cand（冻结格子列表）+ ground(cell)（落点地面 y；没有 groundAt 就用 top*0.42）。
 * 落点只取"草地/花坛"：房子周围的格子剔掉（原文里蝴蝶全在屋外的绿地上，没有一只停在屋顶或屋檐上）。avoid 是房子中心点列表。
 */
export function buildButterflyField({ town, grid, groundAt = null, avoid = [] }) {
  const cand = grid.cells.filter((c) => {
    if (town.top(c) <= 0) return false;
    for (const h of avoid) {
      const hc = h.cell || h;
      if ((hc.cx - c.cx) ** 2 + (hc.cz - c.cz) ** 2 < 1.1) return false;
    }
    return true;
  });
  const ground = (c) => (groundAt ? groundAt(c) : town.top(c) * LEVEL);
  return Object.freeze({ cand: Object.freeze(cand), ground });
}

/** 按随机流从候选里挑一个落点（返回冻结的 {x, y, z, cell}；rnd 消耗顺序与原版相同）。 */
export function pickSpot(field, rnd) {
  const cand = field.cand;
  const c = cand.length ? cand[(rnd() * cand.length) | 0] : null;
  if (!c) return Object.freeze({ x: 0, y: 1, z: 0, cell: null });
  const y = field.ground(c);
  return Object.freeze({ x: c.cx + (rnd() - 0.5) * 0.5, y: y + 0.12 + rnd() * 0.4, z: c.cz + (rnd() - 0.5) * 0.5, cell: c });
}

/** 每只蝴蝶的出生参数（落点 + 轨道 / 起伏 / 计时 / 朝向 / 翅相位），冻结数组；rnd 顺序与原版逐个相同。 */
export function seedButterflies(field, count, rnd) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const spot = pickSpot(field, rnd);
    list.push(Object.freeze({
      spot,
      orbitR: 0.22 + rnd() * 0.55,
      orbitS: (0.6 + rnd() * 1.4) * (rnd() < 0.5 ? -1 : 1),
      phase: rnd() * Math.PI * 2,
      bob: 0.05 + rnd() * 0.10,
      bobF: 1.4 + rnd() * 1.6,
      timer: 1.5 + rnd() * 4,
      yaw: rnd() * Math.PI * 2,
      flap: rnd() * 10,
    }));
  }
  return Object.freeze(list);
}
