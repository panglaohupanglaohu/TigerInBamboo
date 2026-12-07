/**
 * town-growth-motion.js — 水上小镇逐块长出的动层（r65 先静后动拆分，自 town-growth.js）。
 * 只读静层（town-growth-still.js 的 planTownGrowth 冻结步骤表）：按 interval（ms/步）把前 n 步
 * 落到 World 上，每帧最多重建一次网格；play / pause / seek / finish。
 */

import { solidCellsAfter } from './town-growth-still.js';

/** 把前 n 步落到 World 上（幂等：同一步重复应用结果不变）。 */
export function replayTownGrowth(town, steps, n = steps.length, from = 0) {
  const cells = town.grid.cells;
  const upto = Math.max(0, Math.min(steps.length, n | 0));
  for (let i = Math.max(0, from | 0); i < upto; i++) {
    const s = steps[i];
    const c = cells[s.id];
    if (!c) continue;
    if (s.op === 'fill') town.fill(c, s.lv);
    else if (s.op === 'solid') town.setSolid(c, s.lv, s.on);
    else if (s.op === 'color') town.color[c.id] = s.slot;
  }
  return upto;
}

/**
 * 浏览器回放：plan = planTownGrowth(...) 的冻结结果；World 此时处于一次生成的终态。
 * opts: { world, view, interval, autoplay, widen, pitch }
 */
export function startGrowthMotion(plan, { world, view, interval = 120, autoplay = true, widen = 2.0, pitch = 1.02 } = {}) {
  const { steps, stats } = plan;
  // 机位：先按最终小镇取景再拉远（原片是「孤岛 + 一圈水面」，不是贴满画面），之后回放全程不动相机
  view.frameTown?.();
  if (widen && view.distance) { view.distance *= widen; view.pitch = pitch; view.updateCamera?.(); }
  world.reset();
  view.changed();
  let cursor = 0;
  let timer = null;
  let t0 = 0;
  let running = false;

  const applyTo = (n) => {
    const target = Math.max(0, Math.min(steps.length, n | 0));
    if (target <= cursor) return cursor;
    // 一次只重算一次网格：先把所有步骤落到 World 上，再 view.changed()
    replayTownGrowth(world, steps, target, cursor);
    cursor = target;
    view.changed();
    return cursor;
  };

  const tick = () => {
    if (!running) return;
    const elapsed = performance.now() - t0;
    const want = Math.min(steps.length, Math.floor(elapsed / Math.max(1, interval)));
    if (want > cursor) applyTo(want);
    if (cursor >= steps.length) { running = false; timer = null; return; }
    timer = requestAnimationFrame(tick);
  };

  const api = {
    steps, stats, interval,
    get total() { return steps.length; },
    get cursor() { return cursor; },
    get running() { return running; },
    get progress() { return steps.length ? cursor / steps.length : 1; },
    play() { if (running || cursor >= steps.length) return api; running = true; t0 = performance.now() - cursor * interval; timer = requestAnimationFrame(tick); return api; },
    pause() { running = false; if (timer) cancelAnimationFrame(timer); timer = null; return api; },
    seek(n) { api.pause(); cursor = 0; world.reset(); applyTo(n); return cursor; },
    finish() { api.pause(); cursor = 0; world.reset(); applyTo(steps.length); view.frameTown(); return cursor; },
    /** 只读：第 i 步之后有多少格是实心的（给「逐步长出来」的断言用）。 */
    solidAfter(n, cellIndex) { return solidCellsAfter(steps, n, cellIndex); },
  };
  if (autoplay) api.play();
  return api;
}
