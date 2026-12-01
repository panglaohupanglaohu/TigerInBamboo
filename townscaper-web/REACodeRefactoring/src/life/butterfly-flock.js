// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/butterflyflock.js → R src/life/butterfly-flock.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// butterflyflock.js — 把 butterflyorbit 的"松轨道 + 换落点 + 世界噪声"接到 3D 场景里
//
// 为什么要有这个文件：
//   `src/butterflyorbit.js` 已经把 1273520600221433857 那句话拆成了四件事
//   （loosely orbit / potential landing spot / randomly switching that spot /
//    world space noise, without boiding），但它画在 2D canvas 上、单位是"512px 参考画幅的像素"。
//   `src/birds.js` 那边的海鸥是 3D 的、另一套状态机（栖息/起飞/降落）。
//   两者不能合并成一套状态机（海鸥有栖位，蝴蝶没有；蝴蝶落点是连续的 2D 点，海鸥是离散屋脊），
//   但**可以共用一个实例化簇 + 同一个 update 循环**。所以这里只做一件事：
//   把 `Butterfly` 原样拿来跑（一行行为代码都没重写），只把坐标换成世界坐标。
//
// 单位换算（本文件唯一的判断）：
//   参考画幅 512px 里一格 ≈ 24px（这也是 bird 系列一直在用的量级）→ 1px ≈ 1/24 世界单位。
//   于是：
//     radius   [14, 42] px  → [0.58, 1.75] 单位  （绕圈半径约半格到两格）
//     bobAmp   3.5 px        → 0.146 单位
//     noiseAmp 12 px         → 0.50 单位
//     noiseScale 0.004 /px   → 0.096 /单位
//     size     2.0 px        → 0.083 单位（素材单只等效直径 1.95px = 画幅 0.38%）
//   换成世界单位后，`Butterfly` 内部的 `dir` / `coherence()` / `driftCoherence()` 全部照旧可用。

import * as THREE from 'three';
import { Butterfly } from './butterfly-orbit.js';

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

function rng32(seed) {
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

export class ButterflyFlock {
  /**
   * @param {{scene?:THREE.Scene, levelHeight?:number, count?:number, seed?:number, visible?:boolean}} o
   */
  constructor({ scene = null, levelHeight = 0.5, count = BFLY3D.count, seed = 19, visible = true } = {}) {
    this.levelHeight = levelHeight;
    this.rand = rng32(seed);
    this.count = count;
    this.time = 0;
    this.bounds = { x0: -6, x1: 6, z0: -6, z1: 6 };
    this.flies = [];
    this.heightAt = () => 0;

    const geo = wingGeometry();
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fdfcf6'), side: THREE.DoubleSide,
      transparent: true, opacity: 0.95, depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 3;   // 半透明白点，画晚一点免得被叶片切掉
    this.group = new THREE.Group();
    this.group.add(this.mesh);
    this.group.visible = visible;
    if (scene) scene.add(this.group);

    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.p = new THREE.Vector3();
    this.sc = new THREE.Vector3();
  }

  set visible(on) { this.group.visible = on; }
  get visible() { return this.group.visible; }

  /** 城镇变了：重算范围、悬停高度场，蝴蝶留在原地（落点会被 clamp 回新范围） */
  refresh(town, grid, index) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const c of grid.cells) {
      if (!town.top(c)) continue;
      minX = Math.min(minX, c.cx); maxX = Math.max(maxX, c.cx);
      minZ = Math.min(minZ, c.cz); maxZ = Math.max(maxZ, c.cz);
    }
    if (!Number.isFinite(minX)) return;
    this.bounds = { x0: minX - 0.5, x1: maxX + 0.5, z0: minZ - 0.5, z1: maxZ + 0.5 };

    // 悬停高度：一格 = 一列，顶面高度 = levelHeight × top；屋顶再抬 ~0.35（够蝴蝶贴着飞）
    const L = this.levelHeight;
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
    this.heightAt = (x, z) => {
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

    const b = this.bounds;
    while (this.flies.length < this.count) {
      const x = b.x0 + this.rand() * (b.x1 - b.x0);
      const z = b.z0 + this.rand() * (b.z1 - b.z0);
      // 用同一个 rand 喂 Butterfly：群体一致度才能复现（换 Math.random 每次跑都不一样）
      this.flies.push(new Butterfly(x, z, this.rand, BFLY3D));
    }
    // 合法的"potential landing spot"：只取真有房子的格心（含顶面高度）。
    // 蝴蝶的落点会漂到水上，那不是一个能落的地方 —— 遇到就按原文
    // "drift by randomly switching that spot" 重新挑一个。
    const spots = [];
    for (const c of grid.cells) {
      const t = town.top(c);
      if (t > 0) spots.push([c.cx, c.cz, t * L + 0.35]);
    }
    this.spots = spots;
    for (const f of this.flies) {
      if (this.heightAt(f.spot[0], f.spot[1]) <= 0 && spots.length) {
        const s = spots[(this.rand() * spots.length) | 0];
        f.spot[0] = s[0]; f.spot[1] = s[1];
      }
      f.spot[0] = Math.max(b.x0, Math.min(b.x1, f.spot[0]));
      f.spot[1] = Math.max(b.z0, Math.min(b.z1, f.spot[1]));
    }
  }

  update(dt) {
    if (!this.flies.length) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const b = this.bounds;
    // Butterfly 的 bounds 用 (x0,x1,y0,y1) —— y 是**俯视平面的第二根轴**，不是高度。
    // 直接丢 {x0,x1,z0,z1} 进去，bounds.y0/y1 是 undefined → clamp() 返回 NaN，
    // 然后 spot/pos 全变 NaN、实例矩阵是 NaN，画面上什么都不出现（一行报错都没有）。
    const plane = { x0: b.x0, x1: b.x1, y0: b.z0, y1: b.z1 };
    const s = this.sc;
    let n = 0;
    for (const f of this.flies) {
      f.update(dt, this.time, plane);
      let x = f.pos[0], z = f.pos[1];
      let y = this.heightAt(x, z);
      if (y <= 0) {
        // 漂到水面上空了：换一个真能落的点（原文 "randomly switching that spot"）
        const spots = this.spots;
        if (spots && spots.length) {
          const sp = spots[(this.rand() * spots.length) | 0];
          f.spot[0] = sp[0]; f.spot[1] = sp[1];
          x = sp[0]; z = sp[1]; y = sp[2];
        } else y = BFLY3D.hover;
      }
      y += BFLY3D.hover;
      // 朝向：Butterfly 的 dir 是俯视平面角（0 = +x）→ 转成绕 Y 的 yaw（+z 为 0）
      const yaw = -f.dir + Math.PI / 2;
      // 翅开合：素材 30fps 下只有一抖，这里按 flap 相位改 x 向展幅（俯视看得见"闪"）
      const open = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(f.flap));
      this.e.set(0, yaw, 0);
      this.q.setFromEuler(this.e);
      this.p.set(x, y, z);
      s.set(f.baseSize * open, f.baseSize * 0.7, f.baseSize);
      this.m.compose(this.p, this.q, s);
      this.mesh.setMatrixAt(n++, this.m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** 群体统计：给 lab / 截图面板用（与 butterflyorbit 的 Swarm 同名同义） */
  get stats() {
    let sx = 0, sy = 0;
    for (const f of this.flies) { sx += Math.cos(f.dir); sy += Math.sin(f.dir); }
    return {
      count: this.flies.length,
      coherence: +(Math.hypot(sx, sy) / (this.flies.length || 1)).toFixed(2),
      y: this.flies.length ? +(this.heightAt(this.flies[0].pos[0], this.flies[0].pos[1])).toFixed(2) : 0,
    };
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.group.removeFromParent();
  }
}
