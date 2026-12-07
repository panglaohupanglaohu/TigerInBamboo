/**
 * butterflies-orbit.js —（第 58 批 c1，实跑验证）原版 REACode engine/butterflies.js 逐字移植（town 传 R World 即可，只用 top）。
 *   1273520600221433857「loosely orbit a potential landing spot, and drift by randomly switching that spot.
 *   Additional world space noise adds variability but also coherence (without boiding)」
 *   R 主场景 life/decor.js 的蝴蝶是另一套（Decor 类内），本模块保留原版三机制供对照与显示层 butterflyorbit。
 *
 * ---- 以下为原版注释 ----
 * butterflies.js — 绕着"可能的落点"打转，靠换落点来漂移。
 *
 * 原文（x.com/OskSta/status/1273520600221433857, 2020-06-18）：
 *
 *   "Butterflies fly quite different from birds. Mine loosely orbit a potential
 *    landing spot, and drift by randomly switching that spot. Additional world
 *    space noise adds variability but also coherence (without boiding)"
 *
 * 三句话，三个机制，缺一个就不像：
 *   ① **松绕落点**：不是圆周运动，是"绕着某点晃"，半径和角速度都在变。
 *      所以轨迹是一团毛线，而不是一圈。
 *   ② **换落点来漂移**：整只蝴蝶的位移来自"目标点换了"，不是自己往前飞。
 *      换点之后一小段时间里位置是**插值**过去的，于是看起来像被风吹走。
 *   ③ **世界空间噪声**：同一位置的蝴蝶被同一个噪声场推，所以一群蝴蝶会有
 *      共同的漂移方向（"coherence"），但不是 boid 那种互相跟随（"without boiding"）。
 *      关键区别：boid 看邻居，这里只看**世界坐标**——互不相识，动作却一致。
 *
 * 画面（24 帧，看过总览）：
 *   · 蝴蝶只有 2~4 像素，白/米色，是两片微微张合的小三角，没有任何描边；
 *   · 它们全在草地/花坛上方 0.15~0.5 世界单位的高度，**不会飞到屋顶高度**；
 *   · 同一帧里三只蝴蝶的朝向互不相同，但位移方向大体一致（就是③）；
 *   · 单只的轨迹里能看到"停一下→窜一下"：换落点的瞬间是加速的。
 *
 * 「先静后动」拆分（STILL-MOTION.md 第③节）：本文件只做合成，导出名与行为不变。
 *   静层 butterflies-orbit-still.js：候选落点场、pickSpot、出生参数 seedButterflies、翅膀套件（全部冻结）；
 *   动层 butterflies-orbit-motion.js：实例化簇、松绕 / 换点插值 / 漂移场推进、统计，只读静层。
 */

import { lcg, buildButterflyField, seedButterflies, buildButterflyKit } from './butterflies-orbit-still.js';
import { animateButterflies } from './butterflies-orbit-motion.js';

/**
 * @param {object} opts
 *   town/grid  用来找落点（只取 top>0 且不是屋顶的格子）
 *   count      数量
 *   groundAt   (cell) => 世界 y（没有就用 top*0.42）
 */
export function createButterflies({ town, grid, count = 14, seed = 5, groundAt = null, scale = 1, avoid = [] } = {}) {
  const rnd = lcg(seed);
  const field = buildButterflyField({ town, grid, groundAt, avoid });
  const kit = buildButterflyKit();
  const seeds = seedButterflies(field, count, rnd);
  return animateButterflies({ field, seeds, kit, rnd, scale });
}
