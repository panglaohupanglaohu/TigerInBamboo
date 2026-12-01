/** 926834721392340992（"I built a wind system to get them flapping just right"）旗面高度标定。
 *
 * 旧实现把旗面高写死成 `H = 0.10`（battle.js `#updateFlag` 里自带注释
 * "local wider banner proportions, not an exact source measurement"）——
 * 0.10 / 0.18 = 0.556 兵高，比片内窄。
 *
 * 片内读数（r400 复核 + r416 重看 f0700 段）：旗面高 ≈ 0.6–0.7 **兵高**，取中值 0.65。
 * 兵高来自本仓自己的单位几何（battle.js 建体时同一套常量）：
 *   躯干 CylinderGeometry(.035,.055,.12) 抬到 y=0.06 ⇒ 顶 0.12；头盔球 r=.035 抬到 y=.145 ⇒ 顶 0.18。
 * 所以旗面高 = 0.18 × 0.65 = 0.117（比旧档高 17%），旗杆 0.6 不动，旗面底 0.58-0.117=0.463 仍远高于头顶 0.18。
 *
 * 纯数据模块（不依赖 three），node 可直接测。
 */
export const UNIT_BODY_H = 0.12;      // 躯干圆柱高
export const UNIT_HEAD_R = 0.035;     // 头盔球半径
export const UNIT_HEAD_Y = 0.145;     // 头盔球心高
export const UNIT_TOP = UNIT_HEAD_Y + UNIT_HEAD_R;   // 0.18 = 兵高
export const BANNER_H_RATIO = 0.65;   // 片内 0.6–0.7 兵高，取中值
export const FLAG_POLE_H = 0.6;       // #flag 的 CylinderGeometry 高
export const FLAG_HANG_Y = 0.58;      // 旗面挂点（#updateFlag 里的 top.y 偏移）

/** 旗面高度（世界单位）。scale = 旗子整体放大倍数（龙纛 ×2.5 那一路）。 */
export function bannerHeight({ unitTop = UNIT_TOP, ratio = BANNER_H_RATIO, scale = 1 } = {}) {
  if (!Number.isFinite(unitTop) || unitTop <= 0) throw new RangeError('unitTop must be > 0');
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio > 1) throw new RangeError('ratio must be (0,1]');
  if (!Number.isFinite(scale) || scale <= 0) throw new RangeError('scale must be > 0');
  return unitTop * ratio * scale;
}
/** 旗面高度 / 兵高 —— 片内判据直接比这个数。 */
export function bannerHeightRatio(opts = {}) {
  return bannerHeight({ ...opts, unitTop: 1, scale: 1 }) / 1;
}
/** 旗面下沿高度（挂点减旗面高），用于「不会盖住头盔」这类几何断言。 */
export function bannerBottomY(opts = {}) {
  const scale = opts.scale ?? 1;
  if (!Number.isFinite(scale) || scale <= 0) throw new RangeError('scale must be > 0');
  return FLAG_HANG_Y * scale - bannerHeight({ ...opts, scale });
}
