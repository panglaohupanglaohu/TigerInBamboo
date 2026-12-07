// butterfly-flock-still.js —「先静后动」静层：3D 蝴蝶群（原版 REACode src/butterflyflock.js）里与时间无关的部分。
//   单位换算与 BFLY3D、翅膀剪影几何与材质（buildFlockKit）、由城镇算出的飞行范围 / 悬停高度场 / 合法落点（buildFlockField）。
//   交给动层（butterfly-flock-motion.js）的数据全部冻结；本文件不读时间。

import * as THREE from 'three';

const PX = 1 / 24;            // 1 参考像素 = 多少世界单位
const S = (v) => v * PX;      // 标量换算
const R = ([a, b]) => [S(a), S(b)];

/** butterflyorbit.BFLY 的世界单位版本（同名同义，只换单位） */
export const BFLY3D = Object.freeze({
  size: S(2.0),
  radius: R([14, 42]),
  angSpeed: [0.55, 1.35],       // rad/s，与长度单位无关
  switchEvery: [1.5, 4.0],      // s
  switchProb: 0.55,
  bobAmp: S(3.5),
  bobHz: 0.7,
  noiseAmp: S(12),
  noiseScale: 0.004 / PX,       // 1/单位
  flockCoherence: 0.75,
  count: 40,                    // 素材 1270725616430530566/f020（512²）白连通块 112 个 ≥2px，
                                // 扣掉停着的海鸥与水面倒影后取 40 —— 这是下限，不是估计的中点
  hover: 0.30,                  // 离最近屋顶多高才算"飞"（单位）
});

export function rng32(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 一对翅膀的剪影：4 个三角拼成"蝴蝶结"，俯视是两片翅 + 一条身体 */
function wingGeometry() {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  // 身体轴沿 +z，翅展沿 ±x；翅根窄、翅尖宽
  const root0 = [0, 0, 0.10], root1 = [0, 0, -0.12];
  const tipF = 0.62, tipB = 0.48;
  for (const s of [1, -1]) {
    tri(root0, [s * tipF, 0, 0.34], [s * tipF * 0.35, 0, 0.02]);
    tri([s * tipF * 0.35, 0, 0.02], [s * tipB, 0, -0.30], root1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 翅膀几何 + 半透明白材质（冻结的套件；实例矩阵由动层写）。 */
export function buildFlockKit() {
  const geometry = wingGeometry();
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fdfcf6'), side: THREE.DoubleSide,
    transparent: true, opacity: 0.95, depthWrite: false,
  });
  return Object.freeze({ geometry, material });
}

/**
 * 城镇 → 蝴蝶群的静态场：飞行范围 bounds、悬停高度场 heightAt(x, z)、合法落点 spots（[x, z, y]）。
 * 城镇里一格房子都没有时返回 null（合成器据此保留原范围，与原版 refresh 提前返回一致）。
 */
export function buildFlockField(town, grid, index, levelHeight) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const c of grid.cells) {
    if (!town.top(c)) continue;
    minX = Math.min(minX, c.cx); maxX = Math.max(maxX, c.cx);
    minZ = Math.min(minZ, c.cz); maxZ = Math.max(maxZ, c.cz);
  }
  if (!Number.isFinite(minX)) return null;
  const bounds = Object.freeze({ x0: minX - 0.5, x1: maxX + 0.5, z0: minZ - 0.5, z1: maxZ + 0.5 });

  // 悬停高度：一格 = 一列，顶面高度 = levelHeight × top；屋顶再抬 ~0.35（够蝴蝶贴着飞）
  const L = levelHeight;
  const tops = new Map();
  for (const c of grid.cells) tops.set(c.id, town.top(c));
  const cellAt = (x, z) => {
    if (!index || !index.at) return null;
    for (const c of index.at(x, z)) {
      const q = c.pts;
      // 点在四边形内（与 town.pointInQuad 同判据的轻量版：叉积同号）
      // mixed 网格含三角/五边形格：按实际边数判，不能写死 4
      const n = q.length;
      let pos = 0, neg = 0;
      for (let i = 0; i < n; i++) {
        const a = q[i], b = q[(i + 1) % n];
        const cr = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
        if (cr > 0) pos++; else if (cr < 0) neg++;
      }
      if (pos === n || neg === n) return c;
    }
    return null;
  };
  const heightAt = (x, z) => {
    // 3×3 邻域取最高：蝴蝶绕的是"落点上空"，贴着最高的那片屋顶飞，才不会钻进山墙
    let best = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = cellAt(x + dx * 0.55, z + dz * 0.55);
      if (!c) continue;
      const t = tops.get(c.id) || 0;
      if (t) best = Math.max(best, t * L + 0.35);
    }
    return best;
  };

  // 合法的"potential landing spot"：只取真有房子的格心（含顶面高度）。
  const spots = [];
  for (const c of grid.cells) {
    const t = town.top(c);
    if (t > 0) spots.push(Object.freeze([c.cx, c.cz, t * L + 0.35]));
  }
  return Object.freeze({ bounds, heightAt, spots: Object.freeze(spots) });
}
