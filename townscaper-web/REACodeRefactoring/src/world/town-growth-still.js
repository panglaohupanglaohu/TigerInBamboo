/**
 * town-growth-still.js — 水上小镇逐块长出的静层（r65 先静后动拆分，自 town-growth.js）。
 * 一次真实生成录下写入顺序 → 按格归组重排 → 计数：只由（seed, 配色）决定，与回放时刻无关。
 * planTownGrowth 交给动层的步骤表 / 统计全部冻结；动层（town-growth-motion.js）只读它落体素。
 */

import { generateTown } from './townDemo.js';

/** 记录下来的一次生成：返回步骤表（并把 World 留在最终态）。 */
export function recordTownGrowth(town, seed, schemeIndex = -1) {
  const steps = [];
  generateTown(town, seed, schemeIndex, { record: steps });
  return steps;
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

/** 只读：前 n 步之后有多少格是实心的（纯函数，只看步骤表）。 */
export function solidCellsAfter(steps, n, cellIndex) {
  const scratch = new Uint8Array(cellIndex.length);
  const upto = Math.max(0, Math.min(steps.length, n | 0));
  for (let i = 0; i < upto; i++) { const s = steps[i]; if (s.op === 'fill' || (s.op === 'solid' && s.on)) scratch[s.id] = 1; }
  let k = 0; for (const v of scratch) if (v) k++;
  return k;
}

/** 静层整体：录制 + 按格重排 + 统计，冻结后交给动层（World 留在一次生成的终态，供取景）。 */
export function planTownGrowth(world, seed, schemeIndex) {
  const raw = recordTownGrowth(world, seed, schemeIndex);
  const steps = interleaveGrowth(raw);
  const stats = Object.freeze({ ...growthStats(steps), raw: raw.length });
  for (const s of steps) Object.freeze(s);
  return Object.freeze({ steps: Object.freeze(steps), stats });
}
