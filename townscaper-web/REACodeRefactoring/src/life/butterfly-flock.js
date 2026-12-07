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

//
// 「先静后动」拆分（STILL-MOTION.md 第③节）：本文件只做合成，导出名与行为不变。
//   静层 butterfly-flock-still.js：BFLY3D、翅膀几何与材质（buildFlockKit）、城镇 → 范围 / 高度场 / 落点（buildFlockField），全部冻结；
//   动层 butterfly-flock-motion.js：实例化簇、补齐与换落点（seedFlock）、逐帧推进（stepFlock）、统计（flockStats），只读静层。

import * as THREE from 'three';
import { BFLY3D, rng32, buildFlockKit, buildFlockField } from './butterfly-flock-still.js';
import { createFlockMesh, seedFlock, stepFlock, flockStats } from './butterfly-flock-motion.js';

export { BFLY3D };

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

    this.mesh = createFlockMesh(buildFlockKit(), count);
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

  /** 城镇变了：重算范围、悬停高度场（静层），蝴蝶留在原地（动层：落点会被 clamp 回新范围） */
  refresh(town, grid, index) {
    const field = buildFlockField(town, grid, index, this.levelHeight);
    if (!field) return;
    this.bounds = field.bounds;
    this.heightAt = field.heightAt;
    this.spots = field.spots;
    seedFlock(this, field);
  }

  update(dt) { stepFlock(this, dt); }

  /** 群体统计：给 lab / 截图面板用（与 butterflyorbit 的 Swarm 同名同义） */
  get stats() { return flockStats(this); }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.group.removeFromParent();
  }
}
