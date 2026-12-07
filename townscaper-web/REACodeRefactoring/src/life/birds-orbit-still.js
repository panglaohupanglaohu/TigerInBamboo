// birds-orbit-still.js —「先静后动」静层：原版 REACode engine/birds.js 里与时间无关的部分。
//   停栖实心体 / 飞行弯缎带两套几何（法线经 core/normal-smooth.js 平滑）+ 羽色材质（buildOrbitBirdKit）、
//   栖位候选（屋顶优先、否则 ≥4 层高台；findOrbitPerches）、每只鸟的出生参数（seedOrbitBirds）。
//   交给动层（birds-orbit-motion.js）的数据全部冻结；本文件不读时间。

import * as THREE from 'three';
import { smoothTerrainNormals } from '../core/normal-smooth.js';

export const LEVEL = 0.42;

/** Concatenate non-indexed position arrays. Small helper, no addons needed. */
function mergePositions(geometries) {
  const parts = geometries.map((g) => {
    const flat = g.index ? g.toNonIndexed() : g;
    return flat.getAttribute('position').array;
  });
  const total = parts.reduce((n, a) => n + a.length, 0);
  const buf = new Float32Array(total);
  let offset = 0;
  for (const a of parts) {
    buf.set(a, offset);
    offset += a.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(buf, 3));
  out.computeVertexNormals();
  return out;
}

/** A squatting pigeon: flat body, lifted head, fan tail, wings folded in. */
function perchedGeometry() {
  const body = new THREE.IcosahedronGeometry(0.041, 1);
  body.scale(1.0, 0.76, 1.75);
  body.translate(0, 0.050, 0.004);

  const head = new THREE.IcosahedronGeometry(0.024, 1);
  head.scale(1.0, 1.0, 1.1);
  head.translate(0, 0.078, 0.062);

  // tail: a flat fan tipped up — most of the perched silhouette is this
  const tail = new THREE.IcosahedronGeometry(0.024, 1);
  tail.scale(1.35, 0.20, 1.85);
  tail.rotateX(-0.30);
  tail.translate(0, 0.058, -0.076);

  // folded wings: thin slabs hugging the flanks
  const wingL = new THREE.IcosahedronGeometry(0.029, 1);
  wingL.scale(0.26, 0.92, 1.30);
  wingL.rotateZ(0.14);
  wingL.translate(-0.038, 0.052, -0.006);
  const wingR = wingL.clone();
  wingR.scale(-1, 1, 1);
  wingR.translate(0.076, 0, 0);

  const geo = mergePositions([body, head, tail, wingL, wingR]);
  // Radii here are bird-sized, not voxel-sized: 0.03 spans the gaps between
  // body/head/tail, and blend 1 keeps no hard edges (a bird has none).
  smoothTerrainNormals(geo, { radius: 0.03, blend: 1.0, hardLo: 0.95, hardHi: 1.0 });
  return geo;
}

/**
 * A banked bird: two wings on different heights, each bent in two segments so
 * the silhouette hooks instead of forming a flat V.
 */
function flyingGeometry() {
  const v = [];
  const tri = (a, b, c) => v.push(...a, ...b, ...c);

  // high wing (left), rising and swept back
  const shoulderL = [0, 0.006, 0.016];
  const elbowL = [-0.085, 0.052, -0.012];
  const tipL = [-0.150, 0.086, -0.085];
  tri(shoulderL, elbowL, tipL);
  tri(shoulderL, tipL, [-0.060, 0.030, -0.070]);

  // low wing (right), dipping and swept back
  const shoulderR = [0, 0.006, 0.016];
  const elbowR = [0.085, -0.014, -0.012];
  const tipR = [0.148, -0.048, -0.082];
  tri(shoulderR, tipR, elbowR);
  tri(shoulderR, [0.058, 0.004, -0.072], tipR);

  // slim body running back from the shoulders
  tri([0, 0.006, 0.016], [0.016, 0.004, -0.010], [0, 0.004, -0.078]);
  tri([0, 0.006, 0.016], [0, 0.004, -0.078], [-0.016, 0.004, -0.010]);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  g.computeVertexNormals();
  smoothTerrainNormals(g, { radius: 0.03, blend: 1.0, hardLo: 0.95, hardHi: 1.0 });
  return g;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 两套几何 + 一份羽色材质（冻结套件）：创建顺序与原版相同（停栖 → 飞行 → 材质）。 */
export function buildOrbitBirdKit() {
  const perchedGeo = perchedGeometry();
  const flyingGeo = flyingGeometry();
  const feather = new THREE.MeshLambertMaterial({
    color: '#f8f7f1',
    side: THREE.DoubleSide,
  });
  return Object.freeze({ perchedGeo, flyingGeo, feather });
}

/** Perch candidates: roofs first, then any tall ledge. 冻结数组，每个栖位也冻结。 */
export function findOrbitPerches({ town, grid, houses = [] }) {
  const perches = [];
  for (const h of houses) if (h.cell) perches.push(Object.freeze({ cell: h.cell, top: h.top, roof: true }));
  if (perches.length === 0) {
    for (const cell of grid.cells) {
      const top = town.top(cell);
      if (top >= 4) perches.push(Object.freeze({ cell, top, roof: false }));
      if (perches.length > 18) break;
    }
  }
  return Object.freeze(perches);
}

/** 每只鸟出生时的参数（起始栖位、停留计时、偏移、朝向、轨道 / 高度 / 扇翅相位 / 倾侧方向），rng 顺序与原版逐个相同。 */
export function seedOrbitBirds(perches, count, rng) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const p = perches.length ? perches[i % perches.length] : null;
    out.push(Object.freeze({
      state: 'perched',
      timer: 2 + rng() * 6,
      perch: p,
      offX: (rng() - 0.5) * 0.30,
      offZ: (rng() - 0.5) * 0.30,
      yaw: rng() * Math.PI * 2,
      shuffle: rng() * 10,
      orbit: 10 + rng() * 6,
      phase: rng() * Math.PI * 2,
      speed: 0.18 + rng() * 0.22,
      height: 4.4 + rng() * 2.6,
      flap: rng() * 10,
      bank: rng() < 0.5 ? 1 : -1,
    }));
  }
  return Object.freeze(out);
}
