// r416: 1078792665980915714 f0575→f0592 的「逐条整边点亮」—— r415 的窗口档边界是**空间线**，会把一条边切成半白半绿；
// 片中读到的却是：每一帧有一批**整条**边由白变绿，边界落在两条边之间。判据只认「整边划分」与「帧序单调」：
//   ① 任何一帧，每条 tri 边必须**恰好**落在 lit 或 unlit 之一（不重不漏）；
//   ② litCount 帧序严格增（第 0 帧不是全白、末帧必须全亮）；
//   ③ 方向：右→左，边界 x 单调左移（from='left' 时镜像）；
//   ④ 确定性 + 参数校验。
import assert from 'node:assert/strict';
import { carpetSweep, generateCampaign } from '../src/campaign/campaign.js';

const C = generateCampaign({ seed: 4 });
const tri = C.steps.tri.length;
const key = (a, b) => Math.min(a, b) + ':' + Math.max(a, b);
const allKeys = new Set(C.steps.tri.map(([a, b]) => key(a, b)));

// ① 整边划分：不重不漏
for (let f = 0; f <= 8; f++) {
  const s = carpetSweep(C, { frame: f, frames: 8 });
  assert.equal(s.litCount + s.unlitCount, tri, `帧 ${f}：lit+unlit 必须等于总边数`);
  assert.equal(s.lit.length, s.litCount);
  assert.equal(s.unlit.length, s.unlitCount);
  const union = new Set([...s.lit, ...s.unlit]);
  assert.equal(union.size, tri, `帧 ${f}：lit∪unlit 覆盖 ${union.size}/${tri}`);
  for (const k of union) assert(allKeys.has(k), `帧 ${f}：出现了不存在的边 ${k}`);
  assert.equal(new Set(s.lit).size, s.litCount, 'lit 不许有重复');
}

// ② 帧序单调：条数严格增，第 0 帧不是全白，末帧全亮
const series = [];
let prev = 0;
for (let f = 0; f <= 8; f++) {
  const s = carpetSweep(C, { frame: f, frames: 8 });
  assert(s.litCount >= prev, `帧 ${f} 的 litCount 不许回落：${prev} → ${s.litCount}`);
  assert(s.litCount > prev || f === 0, `帧 ${f} 必须真的多点亮几条：${prev} → ${s.litCount}`);
  series.push({ frame: f, litCount: s.litCount, unlitCount: s.unlitCount, boundaryX: +s.boundaryX.toFixed(3), litNodes: s.litNodes.length });
  prev = s.litCount;
}
assert(series[0].litCount > 0, '第 0 帧不许是全白（片内 f0575 右半已绿）');
assert(series[0].litCount < tri, '第 0 帧不许已经全绿（那就没有渐进）');
assert.equal(series[8].litCount, tri, '末帧必须全亮');
assert.equal(series[8].unlitCount, 0);
assert.equal(carpetSweep(C, { frame: 8, frames: 8 }).done, true);
assert.equal(carpetSweep(C, { frame: 0, frames: 8 }).done, false);

// ③ 方向：右→左时边界 x 单调左移；from='left' 是镜像
for (let f = 1; f <= 8; f++) {
  const a = carpetSweep(C, { frame: f - 1, frames: 8 }), b = carpetSweep(C, { frame: f, frames: 8 });
  assert(b.boundaryX <= a.boundaryX + 1e-9, `帧 ${f}：边界必须向左移（不切边地推进）：${a.boundaryX} → ${b.boundaryX}`);
}
const s0 = carpetSweep(C, { frame: 0, frames: 8 });
const firstLitXs = s0.lit.map((k) => { const [a, b] = k.split(':').map(Number); return Math.max(C.nodes[a].x, C.nodes[b].x); });
assert(Math.min(...firstLitXs) >= s0.maxX - s0.span * 0.35, `第一批必须落在最右端（片内右半先绿）：min x ${Math.min(...firstLitXs).toFixed(2)} vs maxX ${s0.maxX.toFixed(2)}`);
const mirror = carpetSweep(C, { frame: 0, frames: 8, from: 'left' });
const mirrorXs = mirror.lit.map((k) => { const [a, b] = k.split(':').map(Number); return Math.min(C.nodes[a].x, C.nodes[b].x); });
assert(Math.max(...mirrorXs) <= mirror.minX + mirror.span * 0.35, 'from=left 必须从最左端开始（镜像）');
assert(mirror.front <= s0.front - 1e-6, `两个方向的前沿必须不同（否则方向参数是假的）：右 ${s0.front.toFixed(2)} / 左 ${mirror.front.toFixed(2)}`);

// ④ 确定性：同参数两次逐条相同
assert.deepEqual(carpetSweep(C, { frame: 3, frames: 8 }).lit, carpetSweep(C, { frame: 3, frames: 8 }).lit);

// ⑤ 负对照：frames 越少每帧点亮越多（批大小随帧数变化，不是常数假绿）
const fast = carpetSweep(C, { frame: 1, frames: 2 });
assert(fast.litCount > carpetSweep(C, { frame: 1, frames: 8 }).litCount, `frames 少时单帧必须点亮更多：${fast.litCount} vs ${carpetSweep(C, { frame: 1, frames: 8 }).litCount}`);

// ⑥ 参数校验
for (const bad of [{ frame: -1 }, { frame: 9 }, { frame: 1.5 }, { frames: 0 }, { from: 'up' }]) {
  assert.throws(() => carpetSweep(C, { frames: 8, ...bad }), RangeError, `${JSON.stringify(bad)} 应抛`);
}
assert.throws(() => carpetSweep(null), RangeError);

console.log('PASS campaign carpet per-edge sweep (r416)', { tri, series });
