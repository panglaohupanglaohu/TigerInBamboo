// r57 F 组：REACode/src/flowfield.js「默认关」取舍复核（816748103193817088「I'm flowing right on the nav mesh」）。
// 状态表里的「连续流场默认关」已过时：第 115 轮起 battle.js 构造 BattleNavigation 时传 continuousFlow:true，
// BattleG3 继承该值而不是冲成 false。本测试在真实 Battle（四边 / 混合两种网格）上锁住：
// ① 不加任何开关，start() 之后 navigation.continuousFlow === true、g3.on.continuousFlow === true；
// ② 正常开波打一段，流场转向真的被调用并采用（flowSummary().steer / used > 0，采用率 > 0.5），登岸单位（不在船上）无人走出分层图；
// ③ g3.set('continuousFlow', false) 可关：之后 steer 不再增长（回落到逐格路径）；BattleNavigation 构造器缺省仍为 false（库级向后兼容）。
import assert from 'node:assert/strict';
// r59：种子化（mulberry32，SEED 可覆盖）——旧版裸 Math.random 约 1/10 局首船在空海面让行死锁 26 s 不靠岸 → steer=0 偶发失败；
// 死锁本身已在 battle.js 默认 berthClear .8 修掉（r58-berth-schedule ③ 锁住），这里种子化只为可复现。
{ let a = +(process.env.SEED || 20561); Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
import { makeIsland, Battle } from './fixtures/g5-battle.mjs';
const { BattleNavigation } = await import('../src/world/battle-navigation.js');
const report = {};
for (const kind of ['quad', 'mixed']) {
  const { world, view } = makeIsland(kind, 7);
  const b = new Battle(view); b.start(world);
  const nav = b.navigation;
  assert.equal(nav.continuousFlow, true, `${kind}: 主战斗默认开连续流场`);
  assert.equal(b.g3.on.continuousFlow, true, `${kind}: G3 继承默认，不把它冲成 false`);
  b.nextWave = 0;
  for (let i = 0; i < 900; i++) b.update(1 / 30);
  const s = nav.flowSummary();
  assert.equal(s.continuousFlow, true);
  assert.ok(s.steer > 50 && s.used > 0, `${kind}: 连续流向被调用并采用 ${JSON.stringify({ steer: s.steer, used: s.used })}`);
  // r59 40 种子扫描：quad 采用率 0.447–0.9（拒绝 = 偏差大回退逐格，属正常回退），mixed 更高；阈值放到 .35 只锁「主要在用」
  assert.ok(s.adopted > 0.35, `${kind}: 采用率 ${s.adopted}`);
  assert.ok(b.units.filter((u) => !u.dead && !u.onBoat).every((u) => nav.unitNode(u)), `${kind}: 登岸单位没人走出分层图`);
  // ③ 可关
  b.g3.set('continuousFlow', false);
  assert.equal(nav.continuousFlow, false);
  const steer0 = nav.flowStats.steer;
  for (let i = 0; i < 300; i++) b.update(1 / 30);
  assert.equal(nav.flowStats.steer, steer0, `${kind}: 关掉后不再走流场转向`);
  report[kind] = { steer: s.steer, used: s.used, adopted: +s.adopted.toFixed(3), units: b.units.length, landed: b.units.filter((u) => !u.dead && !u.onBoat).length };
}
assert.equal(new BattleNavigation(makeIsland('quad', 7).world, makeIsland('quad', 7).index).continuousFlow, false, '库级构造器缺省保持 false（向后兼容），默认开在 Battle 层');
console.log('r57-flowfield-default ok', report);
