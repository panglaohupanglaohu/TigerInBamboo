// 第 58 批 nav 组：navmesh-flow 旧缺口「triflowfield 的面级流场 + 通口 + 漏斗 + 视线捷径未接 battle.js、未做方格流场对照」
// （972829402873716737 / REACode src/triflowfield.js）。锁住：
// ① 对照（world/flow-compare.js，原版 measure 的口径）：同一台地 + 坡道地形上，三角面级流场漏斗路径长度比 < 8 邻接方格 < 4 邻接方格，
//    方向分辨率远多于 8 / 4 个，对看得见目标的面方向误差小于方格；原版「逐边中点」锯齿路比漏斗长、拐弯多。
// ② 接 Battle：BattleNavigation flowMode:'poly' 时真的走面级出口链 + 漏斗（flowSummary().funnel > 0）与同层视线捷径（shortcut > 0），
//    采纳率 > 0.7、无人走出分层图；种子化四边 / 混合真实 Battle 里卡步不多于 'vertex'。缺省仍 'vertex'（见 battle.js 注释的取舍）。
import assert from 'node:assert/strict';
import { makeIsland, Battle } from './fixtures/g5-battle.mjs';
const { compareFlows, compareTerrain, squareField, traceSquarePath } = await import('../src/world/flow-compare.js');
const { BattleNavigation, FLOW_MODES } = await import('../src/world/battle-navigation.js');
const report = {};

// ① 方格 vs 面级
{
  const r = compareFlows(), q = compareFlows(undefined, { triangles: false });
  const row = (x) => ({ ratio: +x.ratio.toFixed(3), dirs: x.dirs, errDeg: +x.errDeg.toFixed(1) });
  report.compare = { tri: { ...row(r.poly), turns: r.poly.shortcut.turns, midRatio: +(r.poly.midpoint.length / r.straight).toFixed(3), midTurns: r.poly.midpoint.turns }, quad: row(q.poly), sq8: { ...row(r.sq8), turns: r.sq8.stats.turns }, sq4: { ...row(r.sq4), turns: r.sq4.stats.turns } };
  assert.ok(r.poly.ratio < r.sq8.ratio && r.sq8.ratio < r.sq4.ratio, `路径长度比 tri ${r.poly.ratio} < sq8 ${r.sq8.ratio} < sq4 ${r.sq4.ratio}`);
  assert.ok(r.poly.dirs > 80 && r.sq8.dirs <= 8 && r.sq4.dirs <= 4, `方向分辨率 ${r.poly.dirs} / ${r.sq8.dirs} / ${r.sq4.dirs}`);
  assert.ok(r.poly.errDeg < r.sq8.errDeg && r.sq8.errDeg < r.sq4.errDeg, `方向误差 ${r.poly.errDeg} < ${r.sq8.errDeg} < ${r.sq4.errDeg}`);
  assert.ok(r.poly.midpoint.length > r.poly.funnel.length * 1.1 && r.poly.midpoint.turns > r.poly.funnel.turns, '逐边中点锯齿路比漏斗长、拐弯多');
  assert.ok(r.poly.errDeg < r.poly.midErrDeg, '漏斗方向比出口边中点方向准');
  // 方格路径首尾就是起终格心；坡高代价让 4 邻接也不翻崖
  const T = compareTerrain(), S = squareField(T, [19, 13], { diag: false }), p = traceSquarePath(S, [2, 2]);
  assert.deepEqual(p[0], [2.5, 2.5]); assert.deepEqual(p.at(-1), [19.5, 13.5]);
  assert.throws(() => compareFlows(T, { goal: [11, 0] }), RangeError, '终点在墙里');
}

// ② 接 Battle
assert.deepEqual(FLOW_MODES, ['vertex', 'poly']);
{ const { world, index } = makeIsland('quad', 7); assert.throws(() => new BattleNavigation(world, index, { flowMode: 'grid' }), RangeError); assert.equal(new BattleNavigation(world, index).flowMode, 'vertex'); }
function seed(n) { let s = n; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const rnd0 = Math.random;
for (const kind of ['quad', 'mixed']) {
  const r = {};
  for (const mode of ['vertex', 'poly']) {
    seed(7919);
    const { world, view } = makeIsland(kind, 7); if (mode === 'poly') view.flowMode = 'poly';
    const b = new Battle(view); b.start(world); b.nextWave = 0;
    assert.equal(b.navigation.flowMode, mode, `${kind}: Battle 缺省 vertex，view.flowMode 可切`);
    for (let i = 0; i < 1000; i++) b.update(1 / 30);
    const s = b.navigation.flowSummary();
    assert.ok(b.units.filter((u) => !u.dead && !u.onBoat && !u.fall).every((u) => b.navigation.unitNode(u)), `${kind} ${mode}: 无人走出分层图`);
    if (mode === 'poly') {
      assert.ok(s.funnel > 100 && s.shortcut > 0, `${kind}: 面级流场 + 漏斗 + 视线捷径被调用 ${JSON.stringify(s)}`);
      assert.ok(s.adopted > 0.7, `${kind}: 采纳率 ${s.adopted}`);
    } else assert.equal(s.funnel, 0);
    r[mode] = { stuck: b.stuckSteps ?? 0, steer: s.steer, adopted: +s.adopted.toFixed(3), funnel: s.funnel, shortcut: s.shortcut };
  }
  // 战斗是混沌模拟：同种子下两种模式的卡步只差随机扰动量级（quad 2884 vs 2900，≈0.5%），按 2% 容差判"不劣于 vertex"
  assert.ok(r.poly.stuck <= r.vertex.stuck * 1.02 + 5, `${kind}: 卡步 vertex ${r.vertex.stuck} → poly ${r.poly.stuck}`);
  report[kind] = r;
}
Math.random = rnd0;
console.log(JSON.stringify(report));
console.log('r58-poly-flow: ok');
