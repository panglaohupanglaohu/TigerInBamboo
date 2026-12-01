/**
 * r417 / 1078792665980915714 f0580：绿毯剩下的**灰白块是连片的多边形块**，两端都已绿、白块夹在中间
 * （原尺寸 580×400 上图：x≈370–620 一段白，左右两侧皆绿）。r416 的 `carpetSweep` 只有一个空间前沿，
 * 永远做不出「夹在中间的孤岛」。本门禁钉四件事：
 *   ① 块划分完备且不重（每条候选边正好落一块）；
 *   ② 每一帧「块内要么全亮、要么全灭」——不许把一块画成半亮；
 *   ③ 中途必须有**夹在中间的孤岛**（左右两侧都已有亮块），这是旧前沿档做不到的性质；
 *   ④ 末帧全亮；`order:'right'` 退回单向前沿（对照档不得出孤岛）。
 */
import assert from 'node:assert/strict';
import { carpetBlockSweep, carpetBlocks, carpetSweep, generateCampaign } from '../src/campaign/campaign.js';

const C = generateCampaign({ seed: 7, nodes: 24 });
const all = new Set(C.steps.tri.map(([a, b]) => Math.min(a, b) + ':' + Math.max(a, b)));

// ① 块划分完备 / 不重
const B = carpetBlocks(C, { bands: 6 });
assert(B.bands >= 2, `至少要能分出 2 块，实测 ${B.bands}`);
const seen = new Set();
for (const b of B.list) for (const e of b.edges) { assert(!seen.has(e), '边不许落在两块'); seen.add(e); }
assert.equal(seen.size, all.size, `块必须覆盖全部 ${all.size} 条候选边，实测 ${seen.size}`);

// ② 每帧块内同态
const bandOf = new Map();
for (const [i, b] of B.list.entries()) for (const e of b.edges) bandOf.set(e, i);
for (let f = 0; f <= 8; f++) {
  const s = carpetBlockSweep(C, { frame: f, frames: 8, bands: 6 });
  assert.equal(s.closed, true, `frame ${f}：亮集 ∪ 灭集 必须等于全集`);
  const state = new Map();
  for (const e of s.lit) state.set(e, 1);
  for (const e of s.unlit) state.set(e, 0);
  const perBand = new Map();
  for (const [e, v] of state) {
    const b = bandOf.get(e);
    if (perBand.has(b) && perBand.get(b) !== v) assert.fail(`frame ${f}：块 ${b} 被切半（同块既有亮又有灭）`);
    perBand.set(b, v);
  }
  assert.equal(s.litCount + s.unlitCount, all.size, `frame ${f}：计数必须闭合`);
}

// ③ 中途要有孤岛
let islandFrames = 0, maxIslands = 0;
for (let f = 0; f <= 8; f++) {
  const s = carpetBlockSweep(C, { frame: f, frames: 8, bands: 6 });
  if (s.islands.length) islandFrames++;
  maxIslands = Math.max(maxIslands, s.islands.length);
}
assert(islandFrames >= 1, 'outsideIn 档中途必须出现夹在中间的孤岛');
assert(maxIslands >= 1, '孤岛数应 ≥ 1');
// 旧档在同一夹具上一帧的「孤岛」必为 0（单向前沿的性质）—— 作为负对照写死
for (let f = 0; f <= 8; f++) {
  const old = carpetSweep(C, { frame: f, frames: 8 });
  const litX = old.lit.map((k) => Math.max(C.nodes[+k.split(':')[0]].x, C.nodes[+k.split(':')[1]].x));
  const unlitX = old.unlit.map((k) => Math.max(C.nodes[+k.split(':')[0]].x, C.nodes[+k.split(':')[1]].x));
  if (!litX.length || !unlitX.length) continue;
  assert(Math.min(...unlitX) <= Math.max(...litX) + 1e-9, `frame ${f}：旧单向前沿不该出现「中间留白」`);
}

// ④ 末帧全亮；0 帧不许全亮（除非只有 1 块）
const last = carpetBlockSweep(C, { frame: 8, frames: 8, bands: 6 });
assert.equal(last.done, true);
assert.equal(last.unlitCount, 0);
assert.equal(last.litCount, all.size);
const first = carpetBlockSweep(C, { frame: 0, frames: 8, bands: 6 });
if (B.bands > 1) assert(first.unlitCount > 0, '第 0 帧不许已经全亮');

// 单调：亮块数不下降
let prev = -1;
for (let f = 0; f <= 8; f++) {
  const s = carpetBlockSweep(C, { frame: f, frames: 8, bands: 6 });
  assert(s.litBands.length >= prev, `frame ${f}：亮块数不许回退`);
  prev = s.litBands.length;
}

// 对照档：order='right' 是单向前沿，孤岛恒 0
for (let f = 0; f <= 8; f++) {
  const s = carpetBlockSweep(C, { frame: f, frames: 8, bands: 6, order: 'right' });
  assert.equal(s.islands.length, 0, `order=right 的 frame ${f} 不许出孤岛`);
}

// 确定性
assert.deepEqual(carpetBlockSweep(C, { frame: 3, frames: 8 }).lit, carpetBlockSweep(C, { frame: 3, frames: 8 }).lit);

// 非法参数
for (const bad of [{ frame: -1 }, { frame: 9 }, { frames: 0 }, { bands: 0 }, { bands: 99 }, { order: 'middle' }]) {
  assert.throws(() => carpetBlockSweep(C, { frames: 8, ...bad }), RangeError, `${JSON.stringify(bad)} 应抛`);
}
assert.throws(() => carpetBlockSweep(null), RangeError);

const mid = carpetBlockSweep(C, { frame: 4, frames: 8, bands: 6 });
console.log('campaign-carpet-blocks-r417 PASS', JSON.stringify({
  total: all.size, bands: B.bands, islandFrames, maxIslands,
  mid: { lit: mid.litCount, unlit: mid.unlitCount, bands: mid.litBands.length, islands: mid.islands.length },
}));
