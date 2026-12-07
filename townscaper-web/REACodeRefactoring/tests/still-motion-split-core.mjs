// 「先静后动」core 组：fog-envelope / grass-cards / ballistic-table 三处真实拆分的逐位回归（ballistic-lut 无动层，只核金样不变）。
// 金样（fixtures/still-motion-golden-core.json）在拆分前生成：
//   (a) 合成输出与金样逐位相同；(b) 静层单独构建（dt=0，不建动层）与金样静态部分逐位相同；
//   (c) 动层构建 / 推进 N 帧前后静层 deepDigest 不变；(d) 静层构建两次逐位相同；(e) 静层源码无时间信号。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GOLDEN_CORE, sample, FOG_CASES, wispLayout, runFog, GRASS_CASES, grassStill, grassMotion,
  TARGETS, ORIG_TARGETS, flights, tableStill, EXPR_CASES, ORIG_CASES, RETUNE, FRAMES, DT,
} from './still-motion-samples-core.mjs';
import { valueDigest, deepDigest } from './still-motion-helpers.mjs';
import { classifyCode } from '../src/core/still-motion.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };
const section = (s) => console.log('✓ ' + s);

const { _note, ...golden } = JSON.parse(readFileSync(GOLDEN_CORE, 'utf8'));
eq(Object.keys(golden).length, 17, '金样 17 键（4 雾 + 3 草 + 9 弹道表 + 1 查表）');

// ── (a) 合成输出逐位相同 ─────────────────────────────────────────
const now = await sample();
for (const k of Object.keys(golden)) eq(now[k], golden[k], `拆分后合成输出与拆分前逐位相同：${k}`);
section(`(a) 合成输出 17 键与拆分前金样逐位相同（含 ballisticLut 未拆、不变）`);

// ── 1. 雾包络 ───────────────────────────────────────────────────
const fogStill = await import('../src/core/fog-envelope-still.js');
const { createFogDrift } = await import('../src/core/fog-envelope-motion.js');
{
  const rs = [];
  for (const [inner, outer] of [[0, 1], [2, 9], [5, 5.5], [0.2, 40]]) for (let r = 0; r <= 45; r += 0.25) rs.push(fogStill.fogEnvelope(r, inner, outer));
  eq({ glsl: valueDigest(fogStill.fogEnvelopeGLSL), values: valueDigest(new Float64Array(rs)) }, golden['fog.envelope'].still, '静层包络场 / GLSL 逐位相同');
}
for (const [k, c] of Object.entries(FOG_CASES)) {
  const g = golden['fog.' + k];
  const layout = fogStill.placeFogWisps(c.opts);
  eq(valueDigest(wispLayout(layout)), g.still.layout, `(b) 静层布点逐位相同：fog.${k}`);
  eq(valueDigest(fogStill.wispStats(layout)), g.still.stats, `(b) 静层统计逐位相同：fog.${k}`);
  ok(Object.isFrozen(layout) && Object.isFrozen(layout.center) && layout.wisps.every(Object.isFrozen), `静层布点冻结：fog.${k}`);
  const before = deepDigest(layout);
  const drift = runFog(createFogDrift(layout), c);
  eq({ wisps: valueDigest(drift.wisps), stats: valueDigest(fogStill.wispStats(drift)) }, g.motion, `动层只读静层即可复原漂移 ${FRAMES} 帧：fog.${k}`);
  eq(deepDigest(layout), before, `(c) 动层推进不改静层：fog.${k}`);
  eq(deepDigest(fogStill.placeFogWisps(c.opts)), before, `(d) 静层确定：fog.${k}`);
}
section('雾包络：静层布点 / 包络场逐位相同，漂移只读静层，静层冻结且确定');

// ── 2. 草卡 ─────────────────────────────────────────────────────
const grassStillMod = await import('../src/core/grass-cards-still.js');
const grassMotionMod = await import('../src/core/grass-cards-motion.js');
{
  const { testWorld } = await import('./r57-build-helpers.mjs');
  const w = testWorld(), edge = grassStillMod.edgeInfo(w, w.grid);
  for (const [k, o] of Object.entries(GRASS_CASES)) {
    const g = golden['grass.' + k];
    const plan = grassStillMod.planGrassCards(w, w.grid, o);
    eq(grassStill(plan, edge), g.still, `(b) 静层草卡布点逐位相同：grass.${k}`);
    ok(Object.isFrozen(plan) && Object.isFrozen(plan.cards) && plan.cards.every((c) => Object.isFrozen(c) && Object.isFrozen(c.uv)) && !('ms' in plan.stats), `静层草卡冻结、无计时：grass.${k}`);
    const before = deepDigest(plan);
    eq(grassMotion(plan.cards, grassMotionMod), g.motion, `动层风摆 ${FRAMES} 帧 + 视角 alpha 只读静层即可复原：grass.${k}`);
    eq(deepDigest(plan), before, `(c) 动层推进不改静层：grass.${k}`);
    eq(deepDigest(grassStillMod.planGrassCards(w, w.grid, o)), before, `(d) 静层确定：grass.${k}`);
  }
}
section('草卡：静层布点逐位相同，风摆 / 视角只读静层，静层冻结且确定');

// ── 3. 弹道表 ───────────────────────────────────────────────────
const bs = await import('../src/core/ballistic-table-still.js');
const bm = await import('../src/core/ballistic-table-motion.js');
const bt = await import('../src/core/ballistic-table.js');
const arcsFrozen = (t) => Object.isFrozen(t.arcs) && t.arcs.every((a) => Object.isFrozen(a) && Object.isFrozen(a.pts) && a.pts.every(Object.isFrozen));
{
  // 解析表：无 dt，本身就是静层；动层只拿 shot 求飞行中位置
  for (const wgt of [0.6, 1.2]) {
    const g = golden['ballistic.analytic.w' + wgt];
    const t = wgt === 0.6 ? bs.defaultBallisticTable : bs.createBallisticTable({ impactWeight: wgt });
    const grid = [];
    for (let dx = 0.07; dx < 6; dx += 0.237) for (let dy = -2.9; dy <= 2.9; dy += 0.41) grid.push(t.lookup(dx, dy));
    eq({ lookups: valueDigest(grid), gravity: bs.PROJECTILE_GRAVITY, keys: Object.keys(t).join(',') }, g.still, `(b) 静层解析表逐位相同：w${wgt}`);
    const before = deepDigest(grid);
    eq(flights(t, bm.projectileState), g.motion.flights, `动层飞行 ${FRAMES} 帧逐位相同：w${wgt}`);
    eq(deepDigest(grid), before, `(c) 飞行不改查表结果：w${wgt}`);
  }
  // 表达式表：dt 对外参数 → 静层 bakeStep
  for (const [k, o] of Object.entries(EXPR_CASES)) {
    const g = golden['ballistic.expr.' + k];
    const { dt, ...rest } = o, so = dt === undefined ? rest : { ...rest, bakeStep: dt };
    const t = bs.buildExpressionTable(so);
    const s = tableStill(t);
    eq([s.arcs, s.stats, s.candidates, s.lookups], [g.still.arcs, g.still.stats, g.still.candidates, g.still.lookups], `(b) 静层表达式表弧 / 统计 / 候选 / 查表逐位相同：expr.${k}`);
    eq(valueDigest({ costExpr: t.costExpr, validExpr: t.validExpr, drag: t.drag, gravity: t.gravity }), g.still.meta, `(b) 静层表达式表参数：expr.${k}`);
    ok(arcsFrozen(t) && TARGETS.every(([dx, dy]) => { const p = t.lookup(dx, dy); return !p || (Object.isFrozen(p) && !('sample' in p)); }), `静层弧冻结，查表只给出射计划（无 sample）：expr.${k}`);
    const before = deepDigest(t.arcs);
    const flown = bs.buildExpressionTable(so, bm.attachFlight);
    eq(flights(flown, bm.projectileState, flown.gravity), g.motion.flights, `静层 + 动层 attachFlight 飞行 ${FRAMES} 帧逐位相同：expr.${k}`);
    eq(flights(t, (from, to, plan, T, gr) => bm.projectileState(from, to, bm.attachFlight(plan, t.arcs[plan.arcId]), T, gr), t.gravity), g.motion.flights, `动层只读静层弧（按 arcId）即可复原飞行：expr.${k}`);
    eq(deepDigest(t.arcs), before, `(c) 动层推进不改静层弧：expr.${k}`);
    eq(deepDigest(bs.buildExpressionTable(so).arcs), before, `(d) 静层确定：expr.${k}`);
  }
  // 原版表：参数合并照合成器（ORIGINAL_BALLISTIC 是公开数据常量）
  const merge = (base, opts) => ({ ...base, ...opts, bounds: { ...base.bounds, ...(opts.bounds || {}) } });
  for (const [k, o] of Object.entries(ORIG_CASES)) {
    const g = golden['ballistic.original.' + k];
    const p = merge(bt.ORIGINAL_BALLISTIC, o), t = bs.buildOriginalTable(p, p.dt);
    const s = tableStill(t);
    eq([s.arcs, s.stats, s.candidates, s.lookups], [g.still.arcs, g.still.stats, g.still.candidates, g.still.lookups], `(b) 静层原版表弧 / 统计 / 候选 / 查表逐位相同：original.${k}`);
    const picks = ORIG_TARGETS.map((q) => { const r = t.pickArc(q); return { best: r.best ? { id: r.best.arc.id, cost: r.best.cost, minDist: r.best.minDist, time: r.best.time } : null, ranked: r.ranked.map((x) => [x.arc.id, x.cost, x.ok, x.minDist]), valid: r.valid, rejected: r.rejected }; });
    eq([valueDigest(t.params), valueDigest(picks), valueDigest(TARGETS.map(([dx, dy]) => t.validity(dx, dy))), valueDigest(t.retune(ORIG_TARGETS[1], RETUNE))],
      [g.still.params, g.still.picks, g.still.validity, g.still.retune], `(b) 静层原版表 params / pickArc / validity / retune 逐位相同：original.${k}`);
    ok(arcsFrozen(t), `静层原版表弧冻结：original.${k}`);
    const before = deepDigest(t.arcs);
    const flown = bs.buildOriginalTable(merge(bt.ORIGINAL_BALLISTIC, o), p.dt, bm.attachFlight);
    eq(flights(flown, bm.projectileState, flown.gravity), g.motion.flights, `静层 + 动层飞行 ${FRAMES} 帧逐位相同：original.${k}`);
    eq(deepDigest(t.arcs), before, `(c) 动层推进不改静层弧：original.${k}`);
    eq(deepDigest(bs.buildOriginalTable(merge(bt.ORIGINAL_BALLISTIC, o), p.dt).arcs), before, `(d) 静层确定：original.${k}`);
  }
  {
    const g = golden['ballistic.battleDrag'];
    const p = merge(bt.BATTLE_DRAG_BALLISTIC, {}), t = bs.buildOriginalTable(p, p.dt);
    const s = tableStill(t);
    eq([s.arcs, s.stats, s.candidates, s.lookups], [g.still.arcs, g.still.stats, g.still.candidates, g.still.lookups], '(b) 静层 Battle 阻力表逐位相同');
    const before = deepDigest(t.arcs);
    eq(flights(bt.battleDragBallisticTable(), bm.projectileState, t.gravity), g.motion.flights, `Battle 阻力表飞行 ${FRAMES} 帧逐位相同`);
    eq(deepDigest(t.arcs), before, '(c) 动层推进不改静层弧：battleDrag');
  }
  // 烘弧：静层 bakeArc / bakeOrigArc（bakeStep）与对外 bakeBallisticArc / bakeOriginalArc（dt）逐位相同
  {
    const g = golden['ballistic.bake'];
    const arcs = [[6, 40, 0], [4, 25, 0.5], [8.5, 70, 1.3]].map(([speed, angleDeg, drag]) => bs.bakeArc({ speed, angleDeg, drag }));
    eq(valueDigest(arcs), g.still.arcs, '(b) 静层 bakeArc 默认步长逐位相同');
    eq(valueDigest(bs.bakeArc({ speed: 5, angleDeg: 35, drag: 0.3, bakeStep: 1 / 24, maxTime: 3, minY: -1 })), g.still.arcsDt, '(b) 静层 bakeArc 自定步长逐位相同');
    eq(valueDigest([[6, 30], [10, 55], [3, 15]].map(([speed, angleDeg]) => bs.bakeOrigArc({ speed, angleDeg }))), g.still.orig, '(b) 静层 bakeOrigArc 默认逐位相同');
    eq(valueDigest(bs.bakeOrigArc({ speed: 7, angleDeg: 45, drag: 1, bakeStep: 1 / 50, floorY: -2, bounds: { minY: -5, maxY: 5, minZ: 0, maxZ: 9 } })), g.still.origDt, '(b) 静层 bakeOrigArc 自定步长逐位相同');
    eq(valueDigest([bs.analyticRange(6, 30, 9.8), bs.analyticRange(8, 45, 9.8, 0.1)]), g.still.analytic, '(b) 静层解析射程逐位相同');
    const a = Object.freeze({ ...bs.bakeArc({ speed: 6, angleDeg: 40, drag: 0.4 }) }), before = deepDigest(a);
    const b = new Float64Array(FRAMES * 4);
    for (let i = 0; i < FRAMES; i++) { const s = bm.sampleBakedArc(a, i * DT * 0.5 - 0.1); b.set([s.h, s.y, s.vh, s.vy], i * 4); }
    eq(valueDigest(b), g.motion.sample, '动层 sampleBakedArc 沿弧取点逐位相同');
    eq(deepDigest(a), before, '(c) 沿弧取点不改弧');
    eq(deepDigest(bs.bakeArc({ speed: 6, angleDeg: 40, drag: 0.4 })), before, '(d) 静层烘弧确定');
  }
  // 射前契约在动层：静层 + 动层直接复原 contract 键
  {
    const c = bm.createShotContract({ minRange: 0.4, maxRange: 5, landingTolerance: 0.8, samples: 48 });
    eq({ keys: Object.keys(c).join(','), consts: valueDigest({ minRange: c.minRange, maxRange: c.maxRange, landingTolerance: c.landingTolerance, samples: c.samples }) }, golden['ballistic.contract'].still, '动层射前契约形状逐位相同');
  }
  // 合成器 API 不变：dt 换算成 bakeStep、shot 仍带 sample
  {
    const shot = bt.createExpressionBallisticTable().lookup(2.5, -0.8);
    ok(typeof shot.sample === 'function' && Object.isFrozen(shot) && Object.keys(shot).at(-1) === 'sample', '合成器 shot 仍带 sample，冻结，键序不变');
    eq(bt.bakeBallisticArc({ speed: 5, angleDeg: 35, dt: 1 / 24 }), bs.bakeArc({ speed: 5, angleDeg: 35, bakeStep: 1 / 24 }), '合成器 bakeBallisticArc(dt) ≡ 静层 bakeArc(bakeStep)');
    assert.throws(() => bt.bakeOriginalArc({ speed: 5, angleDeg: 30, dt: 0 }), RangeError); n++;
    assert.throws(() => bt.createExpressionBallisticTable({ dt: -1 }), RangeError); n++;
  }
}
section('弹道表：静层建表 / 烘弧 / 查表逐位相同且弧冻结，飞行 / 契约只读静层，静层确定');

// ── (e) 静层源码无时间信号；动层确实是动的 ─────────────────────────
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const TIME_FAMILIES = ['time-uniform', 'clock', 'dt', 'step', 'animation', 'timers'];
for (const p of ['../src/core/fog-envelope-still.js', '../src/core/grass-cards-still.js', '../src/core/ballistic-table-still.js']) {
  assert.doesNotMatch(strip(src(p)), /\buTime\b|performance\.now|Date\.now|requestAnimationFrame|\bdt\b/, `${p} 无时间信号`); n++;
  const c = classifyCode(src(p));
  eq(TIME_FAMILIES.filter((f) => c.motionSignals[f]), [], `${p} 无时间 / 时钟 / 步进信号族`);
  ok(!/from '\.\/[\w-]*-motion\.js'/.test(src(p)), `${p} 不引用动层`);
}
ok(classifyCode(src('../src/core/fog-envelope-motion.js')).phase === 'motion', 'fog-envelope-motion 是动层');
ok(classifyCode(src('../src/core/ballistic-table-motion.js')).phase === 'motion', 'ballistic-table-motion 是动层');
{
  const c = classifyCode(src('../src/core/grass-cards-motion.js'));
  ok(c.still === 0, 'grass-cards-motion 无静态信号（只读卡片）');
  const card = grassStillMod.planGrassCards((await import('./r57-build-helpers.mjs')).testWorld(), (await import('./r57-build-helpers.mjs')).testWorld().grid).cards[0];
  ok(grassMotionMod.swayAngle(card, 0) !== grassMotionMod.swayAngle(card, 0.7), 'grass-cards-motion 随时间变化（风摆）');
}
section('(e) 三个静层源码无时间信号、不引用动层；动层确实随时间推进');

console.log(`✓ still-motion-split-core：${n} 条断言全部通过`);
