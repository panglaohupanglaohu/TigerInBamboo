/**
 * town-growth.js — 水上小镇「从空水面逐块长出来」的回放（1215642481162887168）。
 *
 * 片子（330 帧 / 9.94fps / 33s）里没有一次性出现的建筑：0000–0002 是纯水面，0003 起
 * 塔楼墙身整块出现，0035 起钢腿码头一段段往外接，0070 起第二栋、拱口、黄塔依次接上，
 * 到 0300 才稳定成形。块是**整块**出现/升高的（没有高度插值动画），间隔约 1–3 帧（0.1–0.3s）。
 *
 * 本仓 `generateTown` 是「一次算完」的，所以这里不改生成结果，只把它的写入顺序录下来再回放：
 *   generateTown(world, seed, scheme, {record})  →  steps（真实写入顺序）
 *   replayTownGrowth(world, steps, n)            →  把前 n 步落到同一个 World 上
 * 同一 seed 下 steps 可复现，回放到 n=total 时与一次性生成的 World 逐体素相同（tests/town-growth.mjs 断言）。
 *
 * r65 先静后动：本文件是合成器，导出名不变。
 *   静层 town-growth-still.js   recordTownGrowth / interleaveGrowth / growthStats / planTownGrowth（冻结步骤表）
 *   动层 town-growth-motion.js  replayTownGrowth / startGrowthMotion（计时回放，只读静层）
 */

import { planTownGrowth } from './town-growth-still.js';
import { startGrowthMotion } from './town-growth-motion.js';

export { recordTownGrowth, interleaveGrowth, growthStats } from './town-growth-still.js';
export { replayTownGrowth } from './town-growth-motion.js';

/**
 * 浏览器回放：按 interval（ms/步）把 steps 喂给 World，每帧最多重建一次网格。
 * opts: { world, view, seed, schemeIndex, interval, autoplay }
 */
export function startGrowth({ world, view, seed = 7, schemeIndex = 0, interval = 120, autoplay = true, widen = 2.0, pitch = 1.02 } = {}) {
  return startGrowthMotion(planTownGrowth(world, seed, schemeIndex), { world, view, interval, autoplay, widen, pitch });
}
