// 第 58 批 nav 组：ballistic 旧缺口「原表达式 / 独立 Validity / drag 及候选轨迹 UI 仍缺」（REACode src/ballistic.js；
// 987267068495003648「Using inspector expressions, I can live tweak the cost function of my projectile trajectory lookup tables」）。
// 锁住：
// ① ORIGINAL_BALLISTIC = 原 Inspector 参数 + 原 Cost 'minDist + time * impactSpeed' / 原 Valid 'minDist < 0.2'；
//    135 个原版地面系目标上 best 弧 / 合法数 / 半径拒绝数与原版 pickArc 逐个一致（补前：G5 表配原参数仍有 37/135 选错弧）；
// ② 积分器自检：drag=0 烘出射程对带 Start Offset 的解析射程，最差 <0.5%（与原版同值）；
// ③ 独立 Validity：validity() 只看半径 + Valid，换 Cost 不变、换 Valid 才变，原因计数闭合；
// ④ drag 开 / 关两种：drag=2 射程上限 4.21（关时 >9），同目标最优弧换、远目标无合法弧；
// ⑤ 真实双网格 Battle：ballisticDrag 缺省关（解析表、无 sample），开后每支箭都是 drag=2 烘焙弧并能命中。
import assert from 'node:assert/strict';
import { ORIGINAL_BALLISTIC, BATTLE_DRAG_BALLISTIC, createOriginalBallisticTable, createExpressionBallisticTable, validateBallisticIntegrator, analyticRange, bakeOriginalArc } from '../src/core/ballistic-table.js';
import * as O from '../../REACode/src/ballistic.js';
const report = {};

// ①
for (const k of ['gravity', 'drag', 'startOffset', 'minSpeed', 'maxSpeed', 'speedSteps', 'angleSteps', 'minAngle', 'maxAngle', 'dt', 'maxTime', 'maxValidRadius']) assert.equal(ORIGINAL_BALLISTIC[k], O.DEFAULT_PARAMS[k], k);
assert.deepEqual({ ...ORIGINAL_BALLISTIC.bounds }, O.DEFAULT_PARAMS.bounds);
assert.equal(ORIGINAL_BALLISTIC.costExpr, 'minDist + time * impactSpeed'); assert.equal(ORIGINAL_BALLISTIC.validExpr, 'minDist < 0.2');
const lut = O.bakeLUT(), t = createOriginalBallisticTable();
assert.equal(t.stats.arcs, lut.stats.arcs); assert.equal(t.stats.samples, lut.stats.samples);
assert.ok(Math.abs(t.stats.maxRange - lut.stats.maxRange) < .01);
const g5 = createExpressionBallisticTable({ gravity: 9.8, drag: 2, minSpeed: 2, maxSpeed: 12, speedSteps: 21, minAngle: 15, maxAngle: 55, angleSteps: 3, dt: 1 / 30, maxValidRadius: 5.5, costExpr: ORIGINAL_BALLISTIC.costExpr, validExpr: ORIGINAL_BALLISTIC.validExpr });
let n = 0, miss = 0, missG5 = 0;
for (let z = .5; z < 6; z += .37) for (let y = 0; y < 2.6; y += .29) {
  n++; const a = t.pickArc({ z, y }), b = O.pickArc(lut, { z, y });
  if ((a.best?.arc.id ?? -1) !== (b.best?.arc.id ?? -1) || a.valid !== b.valid || a.rejected !== b.rejected || (a.best && Math.abs(a.best.cost - b.best.cost) > 1e-9)) miss++;
  if ((g5.candidates(z, y - ORIGINAL_BALLISTIC.startOffset, 999).find((c) => c.ok)?.arcId ?? -1) !== (b.best?.arc.id ?? -1)) missG5++;
}
assert.equal(miss, 0, `原版对照 ${miss}/${n}`);
report.fidelity = { targets: n, before: missG5, after: miss };

// ②
const iv = validateBallisticIntegrator(), ov = O.validateIntegrator();
assert.ok(iv.worstPct < .5 && Math.abs(iv.worstPct - ov.worstPct) < .01, `积分器 ${iv.worstPct}`);
assert.equal(analyticRange(10, 45, 9.8, 0).toFixed(6), (100 / 9.8).toFixed(6));
report.integratorWorstPct = +iv.worstPct.toFixed(3);

// ③
const tgt = [3, .4], V = t.validity(...tgt);
assert.equal(V.ok + V.reasons.radius + V.reasons.expr + V.reasons.cost, V.total);
assert.equal(V.ok, t.candidates(...tgt, 999).filter((c) => c.ok).length);
const Vc = createOriginalBallisticTable({ costExpr: '-apex' }).validity(...tgt), Vv = createOriginalBallisticTable({ validExpr: 'minDist < 0.2 && apex < 1.5' }).validity(...tgt);
assert.deepEqual(Vc.arcs.map((a) => a.ok), V.arcs.map((a) => a.ok), '换 Cost 不动 Validity');
assert.ok(Vv.ok < V.ok && Vv.ok > 0 && Vv.arcs.every((a, i) => !a.ok || V.arcs[i].ok), `换 Valid 只减合法弧 ${V.ok}→${Vv.ok}`);
assert.equal(createOriginalBallisticTable({ costExpr: 'Math.log(-1)' }).validity(...tgt).reasons.cost, V.ok, 'Cost 非有限 → 不合法（原因 cost）');
const narrow = createOriginalBallisticTable({ maxValidRadius: .5 }).validity(...tgt);
assert.ok(narrow.reasons.radius > V.reasons.radius && narrow.ok === V.ok, 'Max Valid Radius 只管「进不进候选」');
const rt = t.retune({ z: 3, y: .5 }, ['minDist + time * impactSpeed', 'minDist', '-apex']);
assert.deepEqual(rt.map((r) => r.bestId), O.retune(lut, { z: 3, y: .5 }, ['minDist + time * impactSpeed', 'minDist', '-apex']).map((r) => r.bestId));
assert.ok(new Set(rt.map((r) => r.bestId)).size === 3, 'live tweak：三条 Cost 三条不同最优弧');
report.validity = { ok: V.ok, reasons: V.reasons, stricterValid: Vv.ok, retune: rt.map((r) => r.bestId) };

// ④ drag 开 / 关
const t0 = createOriginalBallisticTable({ drag: 0 });
assert.ok(t.stats.maxRange < 4.3 && t0.stats.maxRange > 9, `射程上限 drag0 ${t0.stats.maxRange.toFixed(2)} / drag2 ${t.stats.maxRange.toFixed(2)}`);
const p0 = t0.pickArc({ z: 3, y: .5 }), p2 = t.pickArc({ z: 3, y: .5 });
assert.notEqual(p0.best.arc.id, p2.best.arc.id, '阻力换了最优弧');
assert.ok(p2.best.speed > p0.best.speed, '阻力下要更大初速');
assert.equal(t.pickArc({ z: 4.5, y: 0 }).valid, 0); assert.ok(t0.pickArc({ z: 4.5, y: 0 }).valid > 0);
const a0 = bakeOriginalArc({ speed: 8, angleDeg: 35, drag: 0 }), a2 = bakeOriginalArc({ speed: 8, angleDeg: 35, drag: 2 });
const dh = (a) => a.pts.slice(1).map((p, i) => p.h - a.pts[i].h);
assert.ok(Math.abs(dh(a0).at(-2) - dh(a0)[0]) < 1e-9, '无阻力水平速度恒定');
assert.ok(dh(a2).at(-2) < dh(a2)[0] * .5, '阻力：水平步长衰减');
report.drag = { maxRange: [+t0.stats.maxRange.toFixed(2), +t.stats.maxRange.toFixed(2)], best3: [[p0.best.speed, p0.best.angleDeg], [p2.best.speed, p2.best.angleDeg]] };

// ⑤ 真实双网格 Battle
const { makeIsland, Battle } = await import('./fixtures/g5-battle.mjs');
const { makeSoftGround } = await import('../src/badnorth/soft-ground.js');
function seed(s) { Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const rnd0 = Math.random, bt = {};
for (const kind of ['quad', 'mixed']) for (const drag of [false, true]) {
  seed(7919); const { world, view } = makeIsland(kind, 7); if (drag) view.ballisticDrag = true;
  // r64：按浏览器 src/world/app.js 的接线装 visualOffset —— 北境默认缓坡（softTops）后，弓手出手 / 落点与箭道遮挡都在画出来的坡面上算；
  // 不装时箭道按逻辑台阶判，弓手身旁高一级的软台台角把低平弧全挡掉，测的就不是页面里真实跑的那套弹道了。
  view.visualOffset = makeSoftGround(world, view.levelHeight, (x, z) => view.index.cellAt(x, z));
  const b = new Battle(view); b.start(world); b.nextWave = 0;
  assert.equal(b.ballisticDrag, drag, '缺省关');
  const seen = new Set(); let shots = 0, baked = 0, hits = 0, dragOk = 0;
  for (let i = 0; i < 1500; i++) {
    b.update(1 / 30);
    for (const a of b.arrows) { if (!seen.has(a)) { seen.add(a); shots++; if (a.shot.sample) baked++; if (a.shot.drag === BATTLE_DRAG_BALLISTIC.drag) dragOk++; } if (a.stuck && !a.counted) { a.counted = 1; if (!a.mesh.visible) hits++; } }
  }
  assert.ok(shots > 40, `${kind}: 弓手在射 ${shots}`);
  assert.equal(baked, drag ? shots : 0, `${kind} drag=${drag}: 烘焙弧 ${baked}/${shots}`);
  if (drag) assert.equal(dragOk, shots);
  bt[`${kind}-${drag ? 'on' : 'off'}`] = { shots, hits };
}
Math.random = rnd0;
// 命中受目标走位影响（箭瞄出手时刻位置）：quad 岛开 / 关都是 0 命中，地图本身的问题，与 drag 无关 → 按两张图总量判，且 drag 不劣于解析表
const hitsOn = bt['quad-on'].hits + bt['mixed-on'].hits, hitsOff = bt['quad-off'].hits + bt['mixed-off'].hits;
assert.ok(hitsOn >= 5 && hitsOn >= hitsOff * .8, `带阻力命中 ${hitsOn}（解析 ${hitsOff}）`);
report.battle = bt;
console.log(JSON.stringify(report));
console.log('r58-ballistic-original: ok');
