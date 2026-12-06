/**
 * unit-kit.js — 战斗单位的**静层**（r65 先静后动）：小兵 / 武器 / 血 / 箭 / 水花 / 选中圈的几何、阵营配色与
 * 血浸透的高度带。全部是常量与纯几何构造，不读时间、不读战局；`buildUnitKit` 返回冻结的套件。
 *
 * 动层是 battle.js 的 update()：只往 InstancedMesh 写实例矩阵 / 颜色 / aSoak，不改这里任何一块几何
 * （tests/still-motion-split.mjs 在 360 帧战斗前后比对套件摘要，且套件摘要与拆分前逐位相同）。
 *
 * 尺寸出处（battle.js 头注）：蓝衣小队 / 红衣维京人（badnorth.com summer1、dawn1），
 * 矛杆偏粉、矛头一点白（903647529203634176），僵直头顶小黄星（984813819280191488），
 * 血浸透的三段高度带：躯干 = 单位空间、头 / 盾 = 部件空间（999185422403055616 / 984813819280191488）。
 */

import * as THREE from 'three';

export const MAX = 260;
export const TEAM = Object.freeze({ DEF: 0, VIK: 1 });
export const COL = Object.freeze({ hullWood: new THREE.Color('#6a4a52'), hullBlood: new THREE.Color('#7a1c22'), spearShaft: new THREE.Color('#e2a59c'), spearTip: new THREE.Color('#f7f4ee'), def: new THREE.Color('#3f5f8f'), defArcher: new THREE.Color('#4d6fa0'), vik: new THREE.Color('#8e3b3b'), cream: new THREE.Color('#e8dcc0'), shieldV: new THREE.Color('#f0a35e'), shieldD: new THREE.Color('#d9e2ec'), corpse: new THREE.Color('#5a4048'), boatCorpse: new THREE.Color('#efe9dd') });
export const FLAG = Object.freeze(['#7fc6e0', '#f0a35e', '#9be0c8']);
// r417：三队布底（10× 放大 f0760 实读：薄荷队四周白边、橙队靠杆亮带、红队白边 + 两枚小圆点）
export const FLAG_PATTERNS = Object.freeze(['frame', 'hoist', 'dots']);

/** 血浸透高度带：y0 起浸、ys 浸满跨度、pivot = 部件空间原点（无 pivot = 单位空间）。 */
export const SOAK_BANDS = Object.freeze({
  body: Object.freeze({ y0: 0.05, ys: 0.12, pivot: null }),
  head: Object.freeze({ y0: 0.115, ys: 0.07, pivot: Object.freeze([0, 0.145, 0]) }),
  // 盾是绕 X 转 90° 的圆柱，局部 y 区间是半径 ±0.04 再抬到 0.07，所以从 0.03 浸到 0.11
  shield: Object.freeze({ y0: 0.030, ys: 0.080, pivot: Object.freeze([0, 0.07, 0.05]) }),
});

/**
 * 单位套件几何。构造顺序与 battle.js 拆分前一致（three 的 generateUUID 吃 Math.random，构造次数不变 → 种子化战局不分叉）。
 * @param {{bloodTex?: boolean}} opts bloodTex=true 时血迹用 2×2 贴花平面，否则 9 边圆片
 */
export function buildUnitKit({ bloodTex = false } = {}) {
  const splash = new THREE.RingGeometry(0.82, 1, 24);
  const body = new THREE.CylinderGeometry(0.035, 0.055, 0.12, 7); body.translate(0, 0.06, 0);
  const head = new THREE.SphereGeometry(0.035, 8, 6); head.translate(0, 0.145, 0);
  const shield = new THREE.CylinderGeometry(0.04, 0.04, 0.01, 10); shield.rotateX(Math.PI / 2); shield.translate(0, 0.07, 0.05);
  // Unit-length local +Z shaft; each instance scales to its active collision reach.
  const spear = new THREE.BoxGeometry(0.006, 0.006, 1); spear.translate(0, 0, 0.5);
  const tip = new THREE.ConeGeometry(0.009, 0.05, 5); tip.rotateX(Math.PI / 2); tip.translate(0, 0, 0.025);
  const stun = new THREE.OctahedronGeometry(0.011, 0);
  const splat = bloodTex ? new THREE.PlaneGeometry(2, 2) : new THREE.CircleGeometry(1, 9); splat.rotateX(-Math.PI / 2);
  const arrow = new THREE.BoxGeometry(0.008, 0.008, 0.16);
  const ring = new THREE.RingGeometry(0.42, 0.5, 32).rotateX(-Math.PI / 2);
  return Object.freeze({ splash, body, head, shield, spear, tip, stun, splat, arrow, ring });
}
