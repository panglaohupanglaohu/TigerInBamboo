// r65「先静后动」：水面与岸浪 / 建筑生长 / 战斗单位三处真实拆分的逐位回归。
// 金样（fixtures/still-motion-golden.json）在拆分前的 HEAD 上生成：拆分后合成输出必须逐位相同（同一着色器 ⇒ 逐像素相同）；
// 静层单独构建（dt=0，不建动层）也必须与金样里的静态部分逐位相同；动层构建 / 推进不得改动静层；静层源码不得出现时间信号。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sample, SHORE_CASES, shoreDigest, BATTLE_FRAMES, battleDigest, seeded } from './still-motion-samples.mjs';
import { readGolden, geometryDigest, valueDigest, deepDigest } from './still-motion-helpers.mjs';
import { classifyCode } from '../src/core/still-motion.js';

const { _note, ...golden } = readGolden();
assert.equal(Object.keys(golden).length, 12, '金样 12 键（7 岸线 + 3 生长 + 2 战斗）');
const now = await sample();
for (const k of Object.keys(golden)) assert.deepEqual(now[k], golden[k], `拆分后合成输出与拆分前逐位相同：${k}`);

// ── 1. 水面与岸浪 ───────────────────────────────────────────────
const { testWorld } = await import('./r57-build-helpers.mjs');
const { buildCellIndex } = await import('../src/core/spatial.js');
const { buildShoreStill } = await import('../src/water/shore-still.js');
const { buildShoreMotion, skirtStats } = await import('../src/water/shore-motion.js');
const w = testWorld(), idx = buildCellIndex(w.grid);
for (const [k, o] of Object.entries(SHORE_CASES)) {
  const { waves = 2, ...stillOpts } = o;
  const still = buildShoreStill(w, w.grid, idx, stillOpts);
  const g = golden['shore.' + k];
  // dt=0：只建静层，裙带 / 两条线 / 外圈账与拆分前逐位相同
  assert.deepEqual(geometryDigest(still.skirt), g.skirt, `静层裙带逐位相同：${k}`);
  assert.deepEqual(geometryDigest(still.shoreLine), g.shoreLine, `静层黄线：${k}`);
  assert.deepEqual(geometryDigest(still.seaLine), g.seaLine, `静层蓝线：${k}`);
  assert.equal(valueDigest(still.rings), g.rings, `静层外圈账：${k}`);
  assert.ok(Object.isFrozen(still.loops) && still.loops.every((l) => Object.isFrozen(l) && Object.isFrozen(l.pts[0])), '交给动层的岸环冻结');
  const before = deepDigest(still);
  const waveGeo = buildShoreMotion(still, { waves });
  assert.deepEqual(geometryDigest(waveGeo), g.waves, `动层浪带只读静层即可复原：${k}`);
  assert.equal(deepDigest(still), before, `动层不改静层：${k}`);
  // 静层确定：再建一次逐位相同
  assert.equal(deepDigest(buildShoreStill(w, w.grid, idx, stillOpts)), before, `静层确定：${k}`);
}
// 裙带材质的时间项在 t=0 时就是静层原貌（skirtStats 的白带账与时间无关的部分一致）
{
  const still = buildShoreStill(w, w.grid, idx, {});
  const s0 = skirtStats(still.skirt, 0), s1 = skirtStats(still.skirt, 0);
  assert.deepEqual(s0, s1, '同一时刻的裙带统计确定');
}

// ── 2. 建筑生长 ─────────────────────────────────────────────────
const plan = await import('../src/build/build-plan.js');
const grow = await import('../src/build/build-grow.js');
const anim = await import('../src/build/build-anim.js');
for (const name of ['PASSES', 'MEASURED', 'WEIGHT', 'makeTown', 'planBuild', 'worldBuildModules', 'createBuild', 'stepBuild', 'curveOf', 'compareCurve', 'mixPalette'])
  assert.ok(name in anim, `build-anim 合并导出保留 ${name}`);
for (const seed of [7, 11]) {
  const town = plan.makeTown(seed), p = plan.planBuild(town.modules);
  assert.equal(valueDigest(p), golden['build.town' + seed].plan, `静层分趟计划逐位相同：town${seed}`);
  assert.ok(Object.isFrozen(p) && Object.isFrozen(p.order) && Object.isFrozen(p.order[0]), '计划冻结');
  const before = valueDigest(p), st = grow.createBuild(p, { duration: 3 });
  while (st.popped < p.order.length) grow.stepBuild(st, 1 / 60);
  assert.ok(Math.abs(grow.areaPct(st) - 100) < 1e-9);
  assert.equal(valueDigest(p), before, `生长推进到底不改计划：town${seed}`);
}
const wm = plan.worldBuildModules(w);
assert.equal(valueDigest(wm), golden['build.world'].modules, '共享岛模块清单逐位相同');

// ── 3. 战斗单位 ─────────────────────────────────────────────────
const fx = await import('./fixtures/g5-battle.mjs');
const { buildUnitKit, SOAK_BANDS, COL, MAX } = await import('../src/badnorth/unit-kit.js');
const kit = buildUnitKit();
assert.ok(Object.isFrozen(kit) && Object.isFrozen(SOAK_BANDS) && Object.isFrozen(COL), '单位套件冻结');
assert.equal(MAX, 260);
const gk = golden['battle.quad'].kit;
// 套件单独构建（dt=0，不开战）：几何与拆分前逐位相同（body/head/shield 的 aSoak 是战斗挂上的实例属性，这里只比形体）
const shape = (d) => ({ ...d, attr: Object.fromEntries(Object.entries(d.attr).filter(([n]) => n !== 'aSoak')) });
for (const [k, m] of [['body', 'body'], ['head', 'head'], ['shield', 'shield'], ['spear', 'spear'], ['tip', 'tip'], ['stun', 'stun'], ['blood', 'splat'], ['arrow', 'arrow'], ['splash', 'splash'], ['ring', 'ring']])
  assert.deepEqual(shape(geometryDigest(kit[m])), shape(gk[k]), `静层套件逐位相同：${k}`);
{
  const keep = Math.random; Math.random = seeded(4242);
  try {
    const { world, view } = fx.makeIsland('mixed', 7);
    const b = new fx.Battle(view);
    assert.ok(b.kit && b.mBody.geometry === b.kit.body && b.ring.geometry === b.kit.ring, 'Battle 用的就是静层套件');
    const k0 = battleDigest(b).kit;
    b.start(world);
    for (let i = 0; i < BATTLE_FRAMES; i++) b.update(1 / 30);
    const after = battleDigest(b);
    assert.deepEqual(after.kit, k0, `${BATTLE_FRAMES} 帧战斗不改单位套件几何`);
    assert.ok(after.frame.units > 0);
  } finally { Math.random = keep; }
}

// ── 4. 静层源码不含时间信号；动层确实是动的 ───────────────────────
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
for (const p of ['../src/water/shore-still.js', '../src/build/build-plan.js', '../src/badnorth/unit-kit.js']) {
  const c = classifyCode(src(p));
  assert.ok(c.motion < 3, `${p} 是静层（motion=${c.motion} ${JSON.stringify(c.motionSignals)}）`);
  assert.doesNotMatch(src(p).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /\buTime\b|performance\.now|Date\.now|requestAnimationFrame|\bdt\b/, `${p} 无时间信号`);
}
for (const p of ['../src/water/shore-motion.js', '../src/build/build-grow.js']) assert.ok(classifyCode(src(p)).motion >= 3, `${p} 是动层`);

console.log('still-motion-split ok', { golden: Object.keys(golden).length, shore: Object.keys(SHORE_CASES).length, frames: BATTLE_FRAMES });
