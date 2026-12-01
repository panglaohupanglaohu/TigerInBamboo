// 节点链绑定（bind-chain.js）纯算法测试。来源：1724449858369568780（Select→LerpTowards→Compose→Event 四节点链）。
import assert from 'node:assert/strict';
import { MEASURED, DERIVED, buildChain, buildExponential, settleTimeAt, lerpValueAt, screenY, crossCheckRuntime } from '../src/core/bind-chain.js';

// 推导量：span = |226.9 − (−33.8)| = 260.7，全程 13.035s
assert.ok(Math.abs(DERIVED.span - 260.7) < 1e-9);
assert.ok(Math.abs(DERIVED.travel - 13.035) < 1e-9);
// f020 实测 Lerp=210.8688 → 反推 toggle 后 0.8016s
assert.ok(Math.abs(lerpValueAt(0.80156) - 210.8688) < 1e-3, 'lerpValueAt 还原 210.8688');
assert.equal(lerpValueAt(100), MEASURED.onTrue, '定速逼近最后精确吸附');

// 定速链：到位时间与帧率无关（≈ span/speed，误差不超过一帧）
for (const fps of [24, 30, 60, 144]) {
  const t = settleTimeAt(fps);
  assert.ok(Math.abs(t - DERIVED.travel) <= 1 / fps + 1e-6, `${fps}fps 到位 ${t.toFixed(3)}s`);
}
// 对照：指数逼近的到位时间随帧率漂
const ex = buildExponential();
assert.ok(Math.abs(ex.settleTime(15) - ex.settleTime(144)) > 0.05, '指数逼近到位时间随帧率变');

// 与 node-graph-runtime 全量求值逐帧一致
const cc = crossCheckRuntime();
assert.equal(cc.maxDiff, 0);
assert.equal(cc.settleA, cc.settleB);

// 脏传播：toggle 标脏 Select+下游；到位后 tick 不再发 Event；Event 次数 = Lerp 真动的帧数
const seen = [];
const ch = buildChain({ onEvent: (v) => seen.push(v[1]) });
assert.equal(ch.toggle(true), 1, 'Select 本帧同帧求值，下游 Lerp 原本干净 → 只计 Select 自己（Lerp 另由 setTarget 标脏）');
assert.equal(ch.toggle(true), 0, '同值不重复标脏');
let ticks = 0;
while (!ch.settled) { ch.tick(1 / 60); ticks++; }
assert.equal(ch.event.fires, ticks);
assert.equal(seen.length, ticks);
assert.equal(seen[seen.length - 1], MEASURED.onTrue);
assert.deepEqual(ch.pos, [MEASURED.composeIn0, MEASURED.onTrue]);
const firesBefore = ch.event.fires, evalsBefore = ch.compose.evals;
for (let i = 0; i < 30; i++) assert.equal(ch.tick(1 / 60), false);
assert.equal(ch.event.fires, firesBefore, '静止不发 Event');
assert.equal(ch.compose.evals, evalsBefore, '静止不重算 Compose');

// 屏幕映射：顶位/底位端点
assert.equal(screenY(MEASURED.onFalse), MEASURED.screenTopCy);
assert.equal(screenY(MEASURED.onTrue), MEASURED.screenBotCy);
console.log('✓ bind-chain：推导量 / 帧率无关 / 与 runtime 交叉 / 脏传播 / 屏幕映射');
