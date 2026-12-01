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
 */

import { generateTown } from './townDemo.js';

/** 记录下来的一次生成：返回步骤表（并把 World 留在最终态）。 */
export function recordTownGrowth(town, seed, schemeIndex = -1) {
  const steps = [];
  generateTown(town, seed, schemeIndex, { record: steps });
  return steps;
}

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
 * 把「按生成阶段」排的写入重排成「按格出现」排：某个格第一次出现时，把它后面的
 * 填高/上色一起落下去 —— 片子里块是**整块带屋顶带颜色**出现的，不是先铺一片白地再补房子。
 * 格内相对顺序不变，所以终态与原始步骤表逐体素相同（tests/town-growth.mjs 断言）。
 */
export function interleaveGrowth(steps) {
  const out = [];
  const pending = new Map();        // id → 还没吐出来的后续写入
  for (const s of steps) {
    if (!pending.has(s.id)) pending.set(s.id, []);
    pending.get(s.id).push(s);
  }
  const emitted = new Set();
  for (const s of steps) {
    if (emitted.has(s.id)) continue;
    emitted.add(s.id);
    for (const w of pending.get(s.id)) out.push(w);
  }
  return out;
}

/** 步骤表统计：给读数/断言用（不猜、直接数）。 */
export function growthStats(steps) {
  let fill = 0, solid = 0, color = 0;
  const touched = new Set();
  for (const s of steps) {
    if (s.op === 'fill') fill++;
    else if (s.op === 'solid') solid++;
    else if (s.op === 'color') color++;
    touched.add(s.id);
  }
  return { total: steps.length, fill, solid, color, cells: touched.size };
}

/**
 * 浏览器回放：按 interval（ms/步）把 steps 喂给 World，每帧最多重建一次网格。
 * opts: { world, view, seed, schemeIndex, interval, autoplay }
 */
export function startGrowth({ world, view, seed = 7, schemeIndex = 0, interval = 120, autoplay = true, widen = 2.0, pitch = 1.02 } = {}) {
  const raw = recordTownGrowth(world, seed, schemeIndex);
  const steps = interleaveGrowth(raw);
  const stats = { ...growthStats(steps), raw: raw.length };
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
    solidAfter(n, cellIndex) {
      const scratch = new Uint8Array(cellIndex.length);
      const upto = Math.max(0, Math.min(steps.length, n | 0));
      for (let i = 0; i < upto; i++) { const s = steps[i]; if (s.op === 'fill' || (s.op === 'solid' && s.on)) scratch[s.id] = 1; }
      let k = 0; for (const v of scratch) if (v) k++;
      return k;
    },
  };
  if (autoplay) api.play();
  return api;
}
