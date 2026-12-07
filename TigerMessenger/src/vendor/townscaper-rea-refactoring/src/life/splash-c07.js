/**
 * splash-c07.js — 第 56 批 C07：「splashier splashes」的冠状水帘 + 多圈长寿命泡沫环（1258421104756097029）。
 *
 * 原文「We were long overdue for some splashier splashes」。逐帧（见 1258421104756097029-review.md）：
 *   ① 一圈 8–10 根竖直白条围成冠状（约 0.5–0.7 格高，几乎不外抛），约 0.4s 内竖起、再塌落；
 *   ② 2–3 圈同心泡沫环向外扩、边缘不规则，末帧（事件后 ~3.2s）仍有淡环（这里寿命 3.8s）；
 *   ③ 9–12 颗飞沫，偏竖直，落回水面即灭。
 * 触发口径沿用 life/effects.js 的 onEdit（第一块落水 / 拆到水面），这里只负责形态。默认关：view-c07 打开 splash 时
 * 包一层 effects.onEdit，并把原来那一圈 1.1s 的环和 26 颗外抛飞沫换成本模块（不改 effects.js）。
 *
 * 形态全在 GPU 上按「出生时间」算，CPU 只写实例属性；年龄 → 形状的函数同时导出给 node 测试。
 *
 * 「先静后动」拆分后本文件是合成器：静层 splash-c07-still.js（形态常量、冠条 / 环几何、飞沫点材质），
 * 动层 splash-c07-motion.js（年龄曲线、uTime 着色器、spawn / 飞沫积分 / 探针）。导出名与行为不变。
 */
import * as THREE from 'three';
import { CROWN_STRIPS, CROWN_LIFE, RING_LIFE, RING_DELAYS, buildCrownKit } from './splash-c07-still.js';
import { crownHeight, ringState, attachCrownMotion, spawnCrown, advanceCrownDrops, liveDrops, crownStats } from './splash-c07-motion.js';

export { CROWN_STRIPS, CROWN_LIFE, RING_LIFE, RING_DELAYS, crownHeight, ringState };

export class CrownSplash {
  constructor({ scene, uTime, random = Math.random }) {
    this.uTime = uTime; this.random = random; this.n = 0; this.group = new THREE.Group(); scene.add(this.group);
    this.log = [];
    attachCrownMotion(this, buildCrownKit(), uTime);
  }
  /** 一次落水 / 拆到水面：在格心起一个水花；scale ≈ 格宽 */
  spawn(cell, t = this.uTime.value) { return spawnCrown(this, cell, t); }
  update(dt) { advanceCrownDrops(this, dt); }
  /** 当前活着的飞沫数（测试 / 截图度量） */
  get drops() { return liveDrops(this); }
  /** 只读探针：最近一次事件在 t 时刻的形态（条数 / 高度 / 各圈半径与不透明度 / 飞沫）。 */
  stats(t = this.uTime.value) { return crownStats(this, t); }
  dispose() { this.group.removeFromParent(); for (const o of [this.crown, this.rings, this.points]) { o.geometry.dispose(); o.material.dispose(); } this.kit.strip.dispose(); this.kit.ring.dispose(); }
}
