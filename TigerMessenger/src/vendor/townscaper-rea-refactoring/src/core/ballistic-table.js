/** Shared zero-drag table from the existing Battle implementation.
 * Cost weight is editable, but not the original Inspector expression language.
 * Quantization selects an angle; velocity/time are solved for the exact target.
 *
 * 先静后动（合成器）：静层 ballistic-table-still.js（解析表 / 表达式编译 / 烘弧 / 建表与查表，弧全部冻结）
 * + 动层 ballistic-table-motion.js（沿弧按飞行时间取点、projectileState、射前契约）。
 * 对外导出名与行为与拆分前相同：这里只把公开参数名 dt（烘表积分步长）换算成静层的 bakeStep，
 * 并把动层的 attachFlight 交给静层表，查表返回的 shot 仍带 sample(t)。
 */
import { bakeArc, bakeOrigArc, buildExpressionTable, buildOriginalTable, analyticRange, ORIGINAL_BOUNDS } from './ballistic-table-still.js';
import { attachFlight } from './ballistic-table-motion.js';

export { PROJECTILE_GRAVITY, createBallisticTable, defaultBallisticTable, BALLISTIC_EXPR_PARAMS, compileBallisticExpr, pickBallisticShot, analyticRange,
  bakeArc, bakeOrigArc, buildExpressionTable, buildOriginalTable, ORIGINAL_BOUNDS } from './ballistic-table-still.js';
export { sampleBakedArc, projectileState, createShotContract, attachFlight } from './ballistic-table-motion.js';

/** 一条烘好的轨迹：起点 (0,0)，水平 h / 竖直 y，速度 Verlet（前后速度均值推位置，重力项精确）。 */
export function bakeBallisticArc({ dt = 1 / 60, ...opts }) {
  return bakeArc({ ...opts, bakeStep: dt });
}

/** 第 53 批（G5）表达式弹道表：静层建表 + 动层给 shot 挂 sample（见 ballistic-table-still.js 的 G5 说明）。 */
export function createExpressionBallisticTable({ dt = 1 / 60, ...opts } = {}) {
  return buildExpressionTable({ ...opts, bakeStep: dt }, attachFlight);
}

/* 第 58 批（nav）原版弹道表的公开参数（逐项照原版 Inspector；说明见 ballistic-table-still.js）。 */
export const ORIGINAL_BALLISTIC = Object.freeze({
  gravity: 9.8, drag: 2, startOffset: .1, minSpeed: 2, maxSpeed: 12, speedSteps: 21, angleSteps: 3,
  minAngle: 15, maxAngle: 55, dt: 1 / 30, maxTime: 4, bounds: ORIGINAL_BOUNDS,
  maxValidRadius: 5.5, costExpr: 'minDist + time * impactSpeed', validExpr: 'minDist < 0.2', floorY: 0,
});
/** Battle 用的阻力变体（ballisticDrag 开关）：原版 g/drag/速度区间/原 Cost 表达式不动；
 *  ① 地面改成出射点下 3（Battle 里弓手常站高处，原版 y<=0 即落地会把下坡目标全判无弧）；
 *  ② 仰角 15..75 共 13 档（原版 3 档在 Battle 的 0.5..4.5 射程带里留下大片无弧空洞）；
 *  ③ Valid 收到 0.06（命中判定半径 0.18，原 0.2 会让最近点就在身体外）。 */
export const BATTLE_DRAG_BALLISTIC = Object.freeze({ ...ORIGINAL_BALLISTIC, floorY: -3, angleSteps: 13, maxAngle: 75, speedSteps: 41, validExpr: 'minDist < 0.06', maxValidRadius: 1.5,
  bounds: Object.freeze({ minY: -3.5, maxY: 3, minZ: 0, maxZ: 7 }) });
let battleDragTable = null;
/** Battle ballisticDrag 共享一张（533 弧，烘一次约几 ms）。 */
export function battleDragBallisticTable() { return battleDragTable ??= createOriginalBallisticTable(BATTLE_DRAG_BALLISTIC); }

export function bakeOriginalArc({ dt = 1 / 30, ...opts }) {
  return bakeOrigArc({ ...opts, bakeStep: dt });
}

/** drag=0 时烘出的射程对解析解（带 Start Offset 起射高度）；原版自检 <0.5%。 */
export function validateBallisticIntegrator({ speeds = [4, 6, 8, 10, 12], angles = [15, 30, 45, 60], dt = 1 / 30, params = ORIGINAL_BALLISTIC } = {}) {
  let worst = 0; const rows = [];
  for (const speed of speeds) for (const angleDeg of angles) {
    const arc = bakeOriginalArc({ ...params, speed, angleDeg, drag: 0, dt, maxTime: 8, bounds: { minY: -1e9, maxY: 1e9, minZ: -1e9, maxZ: 1e9 }, floorY: 0 });
    const exact = analyticRange(speed, angleDeg, params.gravity, params.startOffset), err = Math.abs(arc.range - exact) / exact;
    worst = Math.max(worst, err); rows.push({ speed, angleDeg, baked: arc.range, exact, errPct: err * 100 });
  }
  return { rows, worstPct: worst * 100, dt };
}

export function createOriginalBallisticTable(opts = {}) {
  const p = { ...ORIGINAL_BALLISTIC, ...opts, bounds: { ...ORIGINAL_BALLISTIC.bounds, ...(opts.bounds || {}) } };
  return buildOriginalTable(p, p.dt, attachFlight);
}
