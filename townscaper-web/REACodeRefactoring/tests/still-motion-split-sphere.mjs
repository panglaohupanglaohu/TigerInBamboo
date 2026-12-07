// r65「先静后动」sphere 组：星球阶段时间线 / 防蘑菇松弛回放 / 小镇生长回放 / 构建线框换岛四处真实拆分的逐位回归。
// 金样（fixtures/still-motion-golden-sphere.json）在拆分前的 HEAD 上生成：
//   (a) 拆分后合成器输出与金样逐位相同；(b) 静层单独构建（dt=0，不建动层）与金样静态部分逐位相同；
//   (c) 动层构建并推进 N 帧前后静层 deepDigest 不变；(d) 静层构建两次逐位相同；(e) 静层源码无时间信号。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  THREE, sampleSphere, STAGE_SPHERES, STAGE_FRAMES, stagePrepDigest, stageFramesDigest,
  RELAX_PLANET, relaxFramesDigest, relaxAnimDigest,
  GROW_CASES, makeTownWorld, worldBits, growthAnimDigest,
  REEL_CASES, makeReelView, reelDigest,
} from './still-motion-samples-sphere.mjs';
import { geometryDigest, valueDigest, deepDigest } from './still-motion-helpers.mjs';
import { classifyCode } from '../src/core/still-motion.js';

let n = 0;
const ok = (msg) => { n++; console.log('✓ ' + msg); };
const { _note, ...golden } = JSON.parse(readFileSync(new URL('./fixtures/still-motion-golden-sphere.json', import.meta.url), 'utf8'));
assert.equal(Object.keys(golden).length, 11, '金样 11 键（2 阶段 + 1 松弛 + 3 生长 + 5 换岛）');

// ── (a) 合成器：原导出名、原行为 ────────────────────────────────
const now = await sampleSphere();
for (const k of Object.keys(golden)) assert.deepEqual(JSON.parse(JSON.stringify(now[k])), golden[k], `拆分后合成输出与拆分前逐位相同：${k}`);
ok(`合成器输出与拆分前金样逐位相同（${Object.keys(golden).length} 键）`);
const EXPORTS = {
  '../src/sphere/sphere-stages.js': ['STAGES', 'prepareStages', 'sphereStageFrame'],
  '../src/sphere/planet-relax-c08.js': ['RELAX_STEPS', 'cellOutlineSegments', 'installRelaxAnim', 'relaxFrames'],
  '../src/world/town-growth.js': ['growthStats', 'interleaveGrowth', 'recordTownGrowth', 'replayTownGrowth', 'startGrowth'],
  '../src/world/build-reel-c09.js': ['REEL_PRESETS', 'attachBuildReel', 'meshEdgeSegments'],
};
for (const [p, names] of Object.entries(EXPORTS)) assert.deepEqual(Object.keys(await import(p)).sort(), [...names].sort(), `${p} 导出名不变`);
ok('四个合成器导出名与拆分前相同');

const PL = await import('../src/sphere/planet.js');

// ── 1. 星球阶段时间线 ──────────────────────────────────────────
{
  const SS = await import('../src/sphere/sphere-stages-still.js');
  const SM = await import('../src/sphere/sphere-stages-motion.js');
  for (const [k, o] of Object.entries(STAGE_SPHERES)) {
    const g = golden['stages.' + k], sphere = PL.buildSphere(o);
    const prep = SS.prepareStages(sphere);
    assert.equal(stagePrepDigest(prep), g.still.prep, `(b) 静层单独构建逐位相同：${k}`);
    assert.equal(valueDigest(SS.STAGES), g.still.stages);
    assert.ok(Object.isFrozen(prep) && Object.isFrozen(prep.reveal) && Object.isFrozen(prep.fixed) && prep.fixed.tris.every(Object.isFrozen) && prep.badEdges.every(Object.isFrozen) && Object.isFrozen(SS.STAGES) && SS.STAGES.every(Object.isFrozen), '交给动层的数据冻结');
    const before = deepDigest(prep), sphereBefore = deepDigest(sphere);
    assert.equal(stageFramesDigest((t) => SM.sphereStageFrame(sphere, prep, t)), g.motion.frames, `动层只读静层推进 ${STAGE_FRAMES} 帧逐位相同：${k}`);
    assert.equal(valueDigest([-1, 7, 5].map((t) => SM.sphereStageFrame(sphere, prep, t))), g.motion.clamp);
    assert.equal(deepDigest(prep), before, `(c) 动层不改静层：${k}`);
    assert.equal(deepDigest(sphere), sphereBefore, '动层不改输入球');
    assert.equal(deepDigest(SS.prepareStages(PL.buildSphere(o))), before, `(d) 静层确定：${k}`);
    ok(`sphere-stages ${k}：静层单建 / 冻结 / 动层 ${STAGE_FRAMES} 帧不改静层 / 静层两次逐位相同`);
  }
}

// ── 2. 防蘑菇松弛回放 ──────────────────────────────────────────
{
  const RS = await import('../src/sphere/planet-relax-still.js');
  const RM = await import('../src/sphere/planet-relax-motion.js');
  const g = golden['relax.p300'];
  const planet = PL.buildPlanet(PL.buildSphere(RELAX_PLANET.sphere), RELAX_PLANET.planet);
  const still = RS.buildRelaxStill(planet);
  assert.equal(relaxFramesDigest(planet, still.frames, RS.cellOutlineSegments), g.still.spring, '(b) 静层快照表单独构建逐位相同');
  assert.equal(relaxFramesDigest(planet, RS.relaxFrames(planet, { finalSolver: 'shape', steps: [0, 2, 5, 9] }), RS.cellOutlineSegments), g.still.shape);
  assert.equal(valueDigest(RS.RELAX_STEPS), g.still.steps);
  assert.ok(Object.isFrozen(still) && Object.isFrozen(still.frames) && still.frames.every((f) => Object.isFrozen(f) && Object.isFrozen(f.report)) && Object.isFrozen(RS.RELAX_STEPS), '交给动层的快照表冻结');
  // dt=0 的陆地 / 线框几何只由静层决定：静层第 i 帧网格 = 金样里动画末帧的几何
  const last = g.motion.play.last, fm = RS.relaxFrameMesh(still, last.i);
  const land = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'color']) land.setAttribute(a, new THREE.Float32BufferAttribute(fm.mesh[a], 3));
  const ol = new THREE.BufferGeometry();
  for (const a of ['position', 'color']) ol.setAttribute(a, new THREE.Float32BufferAttribute(fm.outline[a], 3));
  assert.deepEqual(geometryDigest(land), g.motion.play.land, '(b) 静层陆地网格逐位相同');
  assert.deepEqual(geometryDigest(ol), g.motion.play.outline, '(b) 静层顶环线框逐位相同');
  assert.deepEqual(fm.outline.counts, last.counts);
  const before = [deepDigest(still), relaxFramesDigest(planet, still.frames, RS.cellOutlineSegments)];
  const install = (args) => RM.installRelaxMotion(args, still);
  assert.deepEqual(JSON.parse(JSON.stringify(relaxAnimDigest(install, planet, ''))), g.motion.play, '动层只读静层推进 420 帧逐位相同');
  assert.deepEqual(JSON.parse(JSON.stringify(relaxAnimDigest(install, planet, 'relaxT=0.5', { frames: 120, toggleAt: 30 }))), g.motion.freeze, '动层定格 / 切换播放逐位相同');
  assert.deepEqual([deepDigest(still), relaxFramesDigest(planet, still.frames, RS.cellOutlineSegments)], before, '(c) 动层不改静层');
  const shapeStill = RS.buildRelaxStill(planet, { finalSolver: 'shape' }), shapeBefore = relaxFramesDigest(planet, shapeStill.frames, RS.cellOutlineSegments);
  assert.deepEqual(JSON.parse(JSON.stringify(relaxAnimDigest((a) => RM.installRelaxMotion(a, shapeStill), planet, 'solver=shape', { frames: 200 }))), g.motion.shape, '动层 shape 末帧逐位相同');
  assert.equal(relaxFramesDigest(planet, shapeStill.frames, RS.cellOutlineSegments), shapeBefore, '(c) 动层不改 shape 静层');
  assert.deepEqual([deepDigest(RS.buildRelaxStill(planet)), relaxFramesDigest(planet, RS.buildRelaxStill(planet).frames, RS.cellOutlineSegments)], before, '(d) 静层确定');
  ok('planet-relax p300：静层快照 / 网格 / 线框单建 / 冻结 / 动层 420 帧不改静层 / 静层两次逐位相同');
}

// ── 3. 小镇生长回放 ────────────────────────────────────────────
{
  const GS = await import('../src/world/town-growth-still.js');
  const GM = await import('../src/world/town-growth-motion.js');
  for (const [k, [kind, seed]] of Object.entries(GROW_CASES)) {
    const g = golden['growth.' + k];
    const w = makeTownWorld(kind), plan = GS.planTownGrowth(w, seed, 0);
    assert.equal(valueDigest(plan.steps), g.still.inter, `(b) 静层步骤表单独构建逐位相同：${k}`);
    assert.equal(valueDigest(GS.growthStats(plan.steps)), g.still.statsInter);
    assert.equal(worldBits(w), g.still.final, '静层把 World 留在一次生成的终态');
    if (g.motion.anim) assert.deepEqual({ ...plan.stats }, g.motion.anim.stats, `静层统计：${k}`);
    assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.steps) && plan.steps.every(Object.isFrozen) && Object.isFrozen(plan.stats), '交给动层的步骤表冻结');
    assert.equal(deepDigest(GS.planTownGrowth(makeTownWorld(kind), seed, 0)), deepDigest(plan), `(d) 静层确定：${k}`);
    if (!g.motion.anim) { ok(`town-growth ${k}：静层单建 / 冻结 / 两次逐位相同`); continue; }
    let built = null, before = null;
    const G = { startGrowth: (o) => { built = GS.planTownGrowth(o.world, o.seed, o.schemeIndex); before = deepDigest(built); return GM.startGrowthMotion(built, o); } };
    const anim = growthAnimDigest(G, kind, seed, k === 'mixed7' ? 60 : 120);
    assert.deepEqual(JSON.parse(JSON.stringify(anim)), g.motion.anim, `动层只读静层推进 ${anim.frames} 帧逐位相同：${k}`);
    assert.equal(deepDigest(built), before, `(c) 动层不改静层：${k}`);
    assert.equal(before, deepDigest(plan), '同种子静层与独立构建相同');
    ok(`town-growth ${k}：静层单建 / 冻结 / 动层 ${anim.frames} 帧 + seek/finish 不改静层 / 静层两次逐位相同`);
  }
}

// ── 4. 构建线框 → 着色 → 换岛 ──────────────────────────────────
{
  const BS = await import('../src/world/build-reel-still.js');
  const BM = await import('../src/world/build-reel-motion.js');
  const roundDigest = (rd, world, view) => ({ seed: rd.seed, round: rd.round, strokes: valueDigest(rd.strokes), segments: rd.segCount, world: worldBits(world), version: world.version, mesh: geometryDigest(view.worldMesh.geometry) });
  assert.equal(golden['reel.edges'].presets, valueDigest(BS.REEL_PRESETS));
  assert.ok(Object.isFrozen(BS.REEL_PRESETS) && Object.values(BS.REEL_PRESETS).every((p) => Object.isFrozen(p) && Object.isFrozen(p.seeds)), '预设冻结');
  for (const [k, [preset, over]] of Object.entries(REEL_CASES)) {
    const g = golden['reel.' + k];
    const plan = BS.reelPlan(preset, over);
    assert.equal(valueDigest(plan.phases), g.still.phases);
    assert.equal(plan.roundLen, g.still.roundLen);
    assert.equal(valueDigest(plan.P), g.still.preset);
    assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.P) && Object.isFrozen(plan.phases) && plan.phases.every(Object.isFrozen), '计划冻结');
    // dt=0：不建动层，只跑静层第 0 轮
    const a = await makeReelView();
    const kidsBefore = a.view.scene.children.length;
    const r0 = BS.assembleReelRound(a.view, a.world, plan, 0);
    assert.deepEqual(roundDigest(r0, a.world, a.view), g.still.r0, `(b) 静层第 0 轮单独构建逐位相同：${k}`);
    assert.equal(a.view.scene.children.length, kidsBefore, '静层不往场景里加动层对象');
    assert.ok(Object.isFrozen(r0) && Object.isFrozen(r0.strokes) && r0.strokes.every(Object.isFrozen), '交给动层的笔画冻结');
    // 每个定格轮次的岛也只由（预设, 轮次）决定（world.version 随历史累加，不属于岛本身）
    for (const [key, gs] of Object.entries(g.roundStill)) {
      const b = await makeReelView(), rd = BS.assembleReelRound(b.view, b.world, plan, +key.split('.')[0]);
      const { version, ...rest } = roundDigest(rd, b.world, b.view), { version: gv, ...grest } = gs;
      assert.deepEqual(rest, grest, `(b) 静层第 ${key} 轮单独构建逐位相同：${k}`);
    }
    // (d) 静层确定
    const c = await makeReelView();
    assert.equal(deepDigest(BS.assembleReelRound(c.view, c.world, plan, 0)), deepDigest(r0), `(d) 静层确定：${k}`);
    // (c) 动层构建 + 推进 300 帧 + 定格 + 播放 + 释放，前后每轮静层 deepDigest 不变
    const made = [];
    const attach = (view, world, p, o) => {
      const pl = BS.reelPlan(p, o), planBefore = deepDigest(pl);
      made.push({ s: pl, d: planBefore });
      return BM.attachReelMotion(view, pl, (r) => { const s = BS.assembleReelRound(view, world, pl, r); made.push({ s, d: deepDigest(s) }); return s; });
    };
    assert.deepEqual(JSON.parse(JSON.stringify(await reelDigest(attach, preset, over))), g, `动层只读静层推进逐位相同：${k}`);
    assert.ok(made.length >= 2 && made.every(({ s, d }) => deepDigest(s) === d), `(c) 动层不改静层（${made.length - 1} 轮）：${k}`);
    ok(`build-reel ${k}：静层计划 / ${1 + Object.keys(g.roundStill).length} 轮岛单建 / 冻结 / 动层 300 帧 + 播放不改静层 / 静层两次逐位相同`);
  }
}

// ── (e) 静层源码无时间信号；动层是动层 ─────────────────────────
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const STILL = ['../src/sphere/sphere-stages-still.js', '../src/sphere/planet-relax-still.js', '../src/world/town-growth-still.js', '../src/world/build-reel-still.js'];
for (const p of STILL) {
  const c = classifyCode(src(p));
  assert.ok(c.motion < 3 && c.phase !== 'motion' && c.phase !== 'mixed', `${p} 是静层：${JSON.stringify(c.motionSignals)}`);
  assert.doesNotMatch(src(p).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /\buTime\b|performance\.now|Date\.now|requestAnimationFrame|\bdt\b/, `${p} 无时间信号`);
}
ok('四个静层源码无 uTime / performance.now / Date.now / requestAnimationFrame / dt');
for (const p of ['../src/sphere/planet-relax-motion.js', '../src/world/town-growth-motion.js', '../src/world/build-reel-motion.js']) assert.ok(classifyCode(src(p)).motion >= 3, `${p} 是动层`);
for (const p of ['../src/sphere/sphere-stages-motion.js', '../src/sphere/planet-relax-motion.js', '../src/world/town-growth-motion.js', '../src/world/build-reel-motion.js'])
  if (p.includes('build-reel')) assert.doesNotMatch(src(p), /buildScene|terrainStrokes/, `${p} 不自建岛，只经 buildRound 读静层`);
  else assert.match(src(p), /from '\.\/[a-z-]+-still\.js'/, `${p} 读静层`);
ok('动层源码含时间信号并只从静层取数据');
for (const p of ['../src/sphere/sphere-stages.js', '../src/sphere/planet-relax-c08.js', '../src/world/town-growth.js', '../src/world/build-reel-c09.js']) {
  const s = src(p).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.match(s, /-still\.js'/); assert.match(s, /-motion\.js'/);
  assert.doesNotMatch(s, /performance\.now|requestAnimationFrame/, `${p} 合成器只装配`);
}
ok('四个原文件成为合成器（静层 + 动层装配，不含自身时间循环）');
console.log(`still-motion-split-sphere: ${n} 组断言全过`);
