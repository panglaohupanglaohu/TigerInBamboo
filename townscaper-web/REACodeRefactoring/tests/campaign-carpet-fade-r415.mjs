// r415: 1078792665980915714 f0569 之后左端「白线残留 + 逐帧淡出」—— r414 的绿毯是硬切，没有残留也没有过渡。
// 判据只认量出来的数：残留只取「不在 used 子图里」的候选边（不许和绿毯抢线）、只出现在最左端窗口、
// 帧序上条数与 alpha 单调不增、到 frames 帧必须彻底归零（否则就是常量假绿）。
import assert from 'node:assert/strict';
import { carpetResidue, generateCampaign } from '../src/campaign/campaign.js';

const C = generateCampaign({ seed: 4 });
const full = carpetResidue(C, { frame: 0, frames: 8 });

assert.equal(full.alpha, 1, '第 0 帧残留必须是不透明的');
assert(full.count > 0, `第 0 帧必须真的有残留白线：${full.count}`);
assert(full.count < C.steps.tri.length, '残留必须是少数几段（不是整条赛道都白着）');
// ① 不许和绿毯抢同一段：残留边的两端都不在 used 子图里
const used = new Set(C.used);
for (const e of full.edges) assert(!used.has(e.a) && !used.has(e.b), `残留边 ${e.a}-${e.b} 落在 used 子图里，会盖掉绿毯`);
// ② 只出现在最左端窗口
const span = full.maxX - full.minX;
for (const e of full.edges) {
  const lx = Math.min(C.nodes[e.a].x, C.nodes[e.b].x);
  assert(lx <= full.cut + 1e-9, `残留边 ${e.a}-${e.b} 超出左端窗口：${lx.toFixed(2)} > ${full.cut.toFixed(2)}`);
}
assert(full.cut - full.minX <= span * 0.3 + 1e-9, '第 0 帧窗口不得超过左端 30% 跨度');
// ③ 帧序单调：条数与 alpha 不增，到 frames 帧归零
let prev = Infinity;
const series = [];
for (let f = 0; f <= 8; f++) {
  const r = carpetResidue(C, { frame: f, frames: 8 });
  series.push({ frame: f, count: r.count, alpha: +r.alpha.toFixed(3), cutPct: +((r.cut - r.minX) / span * 100).toFixed(1) });
  assert(r.count <= prev, `帧 ${f} 的残留条数不许回升：${prev} → ${r.count}`);
  assert(Math.abs(r.alpha - (1 - f / 8)) < 1e-9, `帧 ${f} 的 alpha 必须是线性淡出：${r.alpha}`);
  prev = r.count;
}
assert.equal(series[8].count, 0, '末帧残留必须为 0（不能永远留一条）');
assert.equal(series[8].alpha, 0);
assert(series[0].count > series[4].count, `中途必须真的在收：${series[0].count} → ${series[4].count}`);
// ④ 确定性：同参数两次结果逐条相同（不许有隐藏随机）
const again = carpetResidue(C, { frame: 3, frames: 8 });
const once = carpetResidue(C, { frame: 3, frames: 8 });
assert.deepEqual(again.edges, once.edges, '同参数必须逐条复现');
// ⑤ 负对照：xSpan 越小窗口越窄，条数必须不增（否则窗口没起作用）
const narrow = carpetResidue(C, { frame: 0, frames: 8, xSpan: 0.05 });
assert(narrow.count <= full.count, `窗口收窄后条数不许变多：${narrow.count} > ${full.count}`);
assert(narrow.count < full.count, '窗口从 30% 收到 5% 必须真的少几段（负对照要有区分力）');
// ⑥ 参数校验
for (const bad of [{ frame: -1 }, { frame: 9 }, { frame: 1.5 }, { frames: 0 }, { xSpan: 0 }, { xSpan: 1.5 }]) {
  assert.throws(() => carpetResidue(C, { frames: 8, ...bad }), RangeError, `${JSON.stringify(bad)} 应抛`);
}
assert.throws(() => carpetResidue(null), RangeError);

console.log('PASS campaign carpet residue + per-frame fade (r415)', { series, span: +span.toFixed(2), triTotal: C.steps.tri.length, usedTotal: C.used.length });
