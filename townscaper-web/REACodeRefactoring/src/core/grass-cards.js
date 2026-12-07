/* 第 58 批（c2）：原版 REACode/src/grasscards.js 的逐行移植（实跑验证：tests/r58-grasscards.mjs 与原版逐值对照）。
 * 算法、MEASURED 常量与原注释保持不变；R 中调用方见文件末尾导出。 */
/* 先静后动（合成器）：静层 grass-cards-still.js（布点，冻结）+ 动层 grass-cards-motion.js（视角 alpha / 风摆）。
 * 对外导出名与行为与拆分前相同：placeCards 仍返回可变的卡片副本，stats.ms 计时只在这里量。 */
import { planGrassCards } from './grass-cards-still.js';
import { viewAlpha, viewAlphaRaw } from './grass-cards-motion.js';

export { pointInPoly, edgeInfo, planGrassCards } from './grass-cards-still.js';
export { viewAlphaRaw, viewAlpha, swayAngle } from './grass-cards-motion.js';

/** 摆卡片（静层 planGrassCards）+ 计时；返回与拆分前同形的可变副本 { cards, stats:{ ..., ms } }。 */
export function placeCards(town, grid, opts = {}) {
  const t0 = performance.now();
  const plan = planGrassCards(town, grid, opts);
  const ms = performance.now() - t0;
  return { cards: plan.cards.map((c) => ({ ...c, uv: [...c.uv] })), stats: { ...plan.stats, ms } };
}

/**
 * 一键体检：摆一遍 + 按 8 个方位角统计"侧看会淡到什么程度"。
 *
 * 为什么要按方位角扫而不是按俯仰：卡片的朝向跟着边线走，所以真正决定它变薄与否的
 * 是**相机绕岛转的角度**，不是俯仰。俯仰只影响卡片在屏幕上的投影高度（另算）。
 */
export function audit({ town, grid, levelHeight = 1, seed = 1590669, azimuths = 8 } = {}) {
  const t0 = performance.now();
  const placed = placeCards(town, grid, { levelHeight, seed });
  const rows = [];
  for (let a = 0; a < azimuths; a++) {
    const ang = (a / azimuths) * Math.PI * 2;
    const camDir = { x: Math.cos(ang), z: Math.sin(ang) };
    let sum = 0;
    let sumRaw = 0;
    let loRaw = 1;
    let culled = 0;
    for (const c of placed.cards) {
      sum += viewAlpha(c, camDir);
      const raw = viewAlphaRaw(c, camDir);
      sumRaw += raw;
      if (raw < loRaw) loRaw = raw;
      if (raw < 0.15) culled++;
    }
    const n = placed.cards.length || 1;
    rows.push({
      deg: Math.round((ang * 180) / Math.PI),
      mean: sum / n,
      meanRaw: sumRaw / n,
      minRaw: loRaw,
      // 换成"raw < 0.15 直接剔除"这种硬判定，会一次性消失多少片
      hardCull: culled,
      hardCullShare: culled / n,
    });
  }
  const anys = rows.map((r) => r.mean);
  const rawAnys = rows.map((r) => r.meanRaw);
  return {
    stats: placed.stats,
    alpha: rows,
    alphaSpread: Math.max(...anys) - Math.min(...anys),
    rawSpread: Math.max(...rawAnys) - Math.min(...rawAnys),
    cullShareRange: [
      Math.min(...rows.map((r) => r.hardCullShare)),
      Math.max(...rows.map((r) => r.hardCullShare)),
    ],
    totalMs: performance.now() - t0,
    triangles: placed.cards.length * 2,
  };
}
