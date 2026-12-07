// 「先静后动」life 组：海鸥 / 原版海鸥 / 蝴蝶群 / 蝴蝶轨道 / 原版蝴蝶 五处真实拆分的逐位回归。
// 金样（fixtures/still-motion-golden-life.json）在拆分前的 HEAD 上生成：
//   (a) 拆分后合成输出与金样逐位相同；(b) 静层单独构建（dt=0，不建动层）与金样静态部分逐位相同；
//   (c) 动层构建并推进 N 帧前后静层 deepDigest 不变；(d) 静层构建两次逐位相同；(e) 静层源码无时间信号。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  sample, LIFE_FRAMES, DT, dtAt, seeded, materialDigest, perchList, birdsFrame, birdState, orbitBirdCases,
  orbitButterflyCases, flyState, NOISE_LATTICE, SWARM_CASES, heightLattice, flockField, inst,
} from './still-motion-samples-life.mjs';
import { geometryDigest, valueDigest, deepDigest } from './still-motion-helpers.mjs';
import { classifyCode } from '../src/core/still-motion.js';

let n = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };
const ok = (v, msg) => { assert.ok(v, msg); n++; };

const golden = JSON.parse(readFileSync(new URL('./fixtures/still-motion-golden-life.json', import.meta.url), 'utf8'));
delete golden._note;
eq(Object.keys(golden).length, 16, '金样 16 键（3 海鸥 + 4 原版海鸥 + 3 原版蝴蝶 + 4 蝴蝶轨道 + 2 蝴蝶群）');

// ── (a) 合成输出逐位相同 ───────────────────────────────────────
const now = JSON.parse(JSON.stringify(await sample()));
for (const k of Object.keys(golden)) eq(now[k], golden[k], `拆分后合成输出与拆分前逐位相同：${k}`);
console.log('✓ (a) 16 键合成输出（静 + 动）与拆分前金样逐位相同');

const { loadThree, testWorld, blankWorld } = await import('./r57-build-helpers.mjs');
const THREE = await loadThree();
const { mesaWorld } = await import('./r58-motion-common.mjs');
const { buildCellIndex, pointInQuad } = await import('../src/core/spatial.js');
const mesa = await mesaWorld();
const worlds = { test: testWorld(), mesa: mesa.world };
const v3 = (v) => [v.x, v.y, v.z];
const noAWing = (d) => ({ ...d, attr: Object.fromEntries(Object.entries(d.attr).filter(([k]) => k !== 'aWing')) });
const kitDigest = (kit) => deepDigest(Object.fromEntries(Object.entries(kit).map(([k, v]) => [k,
  v?.isBufferGeometry ? geometryDigest(v) : v?.isMaterial ? materialDigest(THREE, v)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([kk, m]) => [kk, materialDigest(THREE, m)])) : v])));

// ── 1. 海鸥 Birds（birds-still / birds-motion / birds.js）─────────
{
  const S = await import('../src/life/birds-still.js');
  const M = await import('../src/life/birds-motion.js');
  const C = await import('../src/life/birds.js');
  eq(C.findRoofPerches, S.findRoofPerches, '合成器重新导出静层 findRoofPerches');
  eq(C.ridgeGeometryFromWorld, S.ridgeGeometryFromWorld, '合成器重新导出静层 ridgeGeometryFromWorld');
  for (const [name, w] of Object.entries(worlds)) {
    const g = golden['birds.' + name], idx = buildCellIndex(w.grid);
    const water = { value: new THREE.Color('#8fd0d0') };
    // (b) dt=0：只建静层
    const kit = S.buildBirdKit({ water });
    eq(geometryDigest(kit.sitGeo), g.still.kit.sit, `静层停鸟几何：${name}`);
    eq(geometryDigest(kit.flyGeo), noAWing(g.still.kit.fly), `静层飞鸟几何（aWing 属动层）：${name}`);
    ok(!kit.flyGeo.getAttribute('aWing'), '静层飞鸟几何不带动层的 aWing');
    for (const k of ['sit', 'sitOutline', 'fly', 'sitRef', 'flyRef']) eq(materialDigest(THREE, kit.mats[k]), g.still.kit.mats[k], `静层材质着色器 ${k}：${name}`);
    const geo = S.ridgeGeometryFromWorld(w, { levelHeight: 0.5 });
    eq(geometryDigest(geo), g.still.layout.ridge, `静层屋脊几何：${name}`);
    const town = { town: w, grid: w.grid, index: idx, levelHeight: 0.5 };
    const layout = S.buildPerchLayout(town, geo);
    eq(valueDigest(perchList(layout.perches)), g.still.layout.perches, `静层栖位：${name}`);
    eq(v3(layout.center), g.still.layout.center, `静层大圈中心：${name}`);
    eq(layout.radius, g.still.layout.radius, `静层大圈半径：${name}`);
    ok(Object.isFrozen(kit) && Object.isFrozen(kit.mats) && Object.isFrozen(layout) && Object.isFrozen(layout.perches)
      && layout.perches.every(Object.isFrozen) && Object.isFrozen(layout.center), `交给动层的套件 / 栖位冻结：${name}`);
    // (c) 动层只读静层：直接用静层 + 动层复现合成器（含第 300 帧换栖位），且静层不被改动
    const kitBefore = kitDigest(kit), layoutBefore = deepDigest(layout);
    const st = {
      max: 96, rng: S.rng32(7), time: 0, perches: [], taken: new Map(), birds: [], center: new THREE.Vector3(), radius: 6, size: 1.0,
      ...M.createBirdRig(kit, 96), m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), s: new THREE.Vector3(), p: new THREE.Vector3(),
      get stats() { return M.birdStats(this); },
    };
    eq(geometryDigest(st.fly.geometry), g.still.kit.fly, `动层包装几何 = 静层飞鸟几何 + aWing：${name}`);
    M.placeBirds(st, layout.perches, layout);
    eq(valueDigest(birdState(st)), g.frame.pop0, `静层栖位 + 动层安置 = 拆分前首批鸟：${name}`);
    for (let f = 0; f < LIFE_FRAMES; f++) {
      if (f === 300) { const l2 = S.buildPerchLayout(town, geo); M.placeBirds(st, l2.perches, l2); }
      M.stepBirds(st, dtAt(f));
    }
    const { pop0, ...frame } = g.frame;
    eq(JSON.parse(JSON.stringify(birdsFrame(st))), frame, `静层 + 动层直接复现拆分前 ${LIFE_FRAMES} 帧：${name}`);
    eq(kitDigest(kit), kitBefore, `动层推进 ${LIFE_FRAMES} 帧不改静层套件：${name}`);
    eq(deepDigest(layout), layoutBefore, `动层推进 ${LIFE_FRAMES} 帧不改静层栖位：${name}`);
    // (d) 静层确定
    eq(kitDigest(S.buildBirdKit({ water })), kitBefore, `静层套件确定：${name}`);
    eq(deepDigest(S.buildPerchLayout(town, geo)), layoutBefore, `静层栖位确定：${name}`);
  }
  const w = worlds.test, idx = buildCellIndex(w.grid);
  const cellAt = (x, z) => { for (const c of idx.at(x, z)) if (pointInQuad(c.pts, x, z)) return c; return null; };
  const g2 = S.ridgeGeometryFromWorld(w, { levelHeight: 0.42, rise: 0.9 });
  eq({ ridge: geometryDigest(g2), perches: valueDigest(perchList(S.findRoofPerches(g2, { cellAt, isRoofCell: () => true, minY: 0.3, spacing: 0.2 }))) }, golden['birds.perches'].still, '静层 findRoofPerches 自定参数');
  console.log('✓ 海鸥：套件 / 屋脊 / 栖位 / 大圈静层单独逐位相同，静层 + 动层直接复现 600 帧，动层不改静层，静层确定');
}

// ── 2. 原版海鸥 createBirds（birds-orbit-still / -motion / birds-orbit.js）──
{
  const S = await import('../src/life/birds-orbit-still.js');
  const M = await import('../src/life/birds-orbit-motion.js');
  for (const [name, o] of Object.entries(orbitBirdCases(mesa.world, mesa.houses))) {
    const g = golden['birdsOrbit.' + name];
    const town = o.town || o.world, grid = o.grid || town.grid, count = o.count;
    // (b)
    const kit = S.buildOrbitBirdKit();
    eq(geometryDigest(kit.perchedGeo), g.still.perched, `静层停栖几何：${name}`);
    eq(geometryDigest(kit.flyingGeo), g.still.flying, `静层飞行几何：${name}`);
    eq(materialDigest(THREE, kit.feather), g.still.mat, `静层羽色材质：${name}`);
    const perches = S.findOrbitPerches({ town, grid, houses: o.houses });
    const rng = S.mulberry(o.seed * 7919 + 13);
    const seeds = S.seedOrbitBirds(perches, count, rng);
    ok(Object.isFrozen(kit) && Object.isFrozen(perches) && perches.every(Object.isFrozen) && Object.isFrozen(seeds) && seeds.every(Object.isFrozen), `静层冻结：${name}`);
    // (c)
    const before = deepDigest({ perches, seeds }), kitBefore = kitDigest(kit);
    const b = M.animateOrbitBirds({ kit, perches, seeds, rng, count, groundAt: o.groundAt ?? null, size: o.size ?? 1, levelHeight: o.levelHeight ?? S.LEVEL });
    b.update(0, 0);
    eq({ perched: inst(b.meshes.perchedBody), flying: inst(b.meshes.flyingBody) }, g.frame.pose0, `静层出生参数 + 动层 t=0 姿态：${name}`);
    let t = 0;
    for (let f = 0; f < 900; f++) { t += DT; b.update(DT, t); }
    eq(inst(b.meshes.perchedBody), g.frame.perched, `静层 + 动层直接复现 900 帧（停）：${name}`);
    eq(inst(b.meshes.flyingBody), g.frame.flying, `静层 + 动层直接复现 900 帧（飞）：${name}`);
    eq(deepDigest({ perches, seeds }), before, `动层推进 900 帧不改静层栖位 / 出生参数：${name}`);
    eq(kitDigest(kit), kitBefore, `动层不改静层套件：${name}`);
    // (d)
    const perches2 = S.findOrbitPerches({ town, grid, houses: o.houses });
    eq(deepDigest({ perches: perches2, seeds: S.seedOrbitBirds(perches2, count, S.mulberry(o.seed * 7919 + 13)) }), before, `静层确定：${name}`);
    eq(kitDigest(S.buildOrbitBirdKit()), kitBefore, `静层套件确定：${name}`);
  }
  console.log('✓ 原版海鸥：几何 / 材质 / 栖位 / 出生参数静层单独逐位相同，静层 + 动层直接复现 900 帧，动层不改静层，静层确定');
}

// ── 3. 原版蝴蝶 createButterflies（butterflies-orbit-still / -motion / butterflies-orbit.js）──
{
  const S = await import('../src/life/butterflies-orbit-still.js');
  const M = await import('../src/life/butterflies-orbit-motion.js');
  const spotsOf = (seeds) => ({ count: seeds.length, spots: seeds.map((k) => ({ x: +k.spot.x.toFixed(2), y: +k.spot.y.toFixed(2), z: +k.spot.z.toFixed(2) })) });
  for (const [name, o] of Object.entries(orbitButterflyCases(mesa.world, mesa.houses))) {
    const g = golden['butterfliesOrbit.' + name];
    // (b)
    const kit = S.buildButterflyKit();
    eq(geometryDigest(kit.geometry), g.still.geo, `静层翅膀几何：${name}`);
    eq(materialDigest(THREE, kit.material), g.still.mat, `静层材质：${name}`);
    const field = S.buildButterflyField(o);
    const rnd = S.lcg(o.seed);
    const seeds = S.seedButterflies(field, o.count, rnd);
    eq(valueDigest(spotsOf(seeds)), g.still.spots0, `静层首批落点：${name}`);
    ok(Object.isFrozen(field) && Object.isFrozen(field.cand) && Object.isFrozen(seeds) && seeds.every((k) => Object.isFrozen(k) && Object.isFrozen(k.spot)), `静层冻结：${name}`);
    // (c)
    const before = deepDigest({ cand: field.cand, seeds }), kitBefore = kitDigest(kit);
    const b = M.animateButterflies({ field, seeds, kit, rnd, scale: o.scale ?? 1 });
    let t = 0;
    for (let f = 0; f < LIFE_FRAMES; f++) { t += DT; b.update(DT, t); }
    eq({ stats: valueDigest(b.stats()), mesh: inst(b.mesh) }, g.frame, `静层 + 动层直接复现 ${LIFE_FRAMES} 帧：${name}`);
    eq(deepDigest({ cand: field.cand, seeds }), before, `动层推进不改静层落点 / 出生参数：${name}`);
    eq(kitDigest(kit), kitBefore, `动层不改静层套件：${name}`);
    // (d)
    const f2 = S.buildButterflyField(o);
    eq(deepDigest({ cand: f2.cand, seeds: S.seedButterflies(f2, o.count, S.lcg(o.seed)) }), before, `静层确定：${name}`);
  }
  console.log('✓ 原版蝴蝶：候选落点 / 首批落点 / 套件静层单独逐位相同，静层 + 动层直接复现 600 帧，动层不改静层，静层确定');
}

// ── 4. 蝴蝶轨道 Butterfly / Swarm（butterfly-orbit-still / -motion / butterfly-orbit.js）──
{
  const S = await import('../src/life/butterfly-orbit-still.js');
  const M = await import('../src/life/butterfly-orbit-motion.js');
  const C = await import('../src/life/butterfly-orbit.js');
  eq([C.valueNoise, C.BFLY, C.Butterfly, C.Swarm], [S.valueNoise, S.BFLY, M.Butterfly, M.Swarm], '合成器导出 = 静层 valueNoise / BFLY + 动层 Butterfly / Swarm');
  const gf = golden['butterflyOrbit.field'].still;
  eq(valueDigest(S.BFLY), gf.bfly, '静层 BFLY 常量');
  eq(valueDigest(NOISE_LATTICE(S.valueNoise)), gf.noise, '静层世界噪声场');
  ok(Object.isFrozen(S.BFLY) && Object.isFrozen(S.BFLY.radius), 'BFLY 冻结');
  const traitState = (k) => [k.x, k.y, k.ang, k.rad, k.w, k.tSwitch, k.flap, 0, k.x, k.y, k.x, k.y, k.baseSize];
  for (const [name, c] of Object.entries(SWARM_CASES)) {
    const g = golden['butterflyOrbit.' + name];
    const rand = seeded(c.seed);
    const layout = S.swarmLayout(c.n, c.bounds, rand, c.opt);
    eq({ list: valueDigest(layout.map(traitState)), o: valueDigest(layout[0].o) }, g.still, `静层初始散布 / 个体参数：${name}`);
    ok(Object.isFrozen(layout) && layout.every((k) => Object.isFrozen(k) && Object.isFrozen(k.o)), `静层冻结：${name}`);
    const before = deepDigest(layout);
    const sw = new M.Swarm(c.n, c.bounds, rand, c.opt, layout);
    eq(valueDigest(sw.list.map(flyState)), g.still.list, `动层从静层散布起步：${name}`);
    for (let f = 0; f < LIFE_FRAMES; f++) sw.update(dtAt(f));
    eq(valueDigest(sw.list.map(flyState)), g.frame.list, `静层 + 动层直接复现 ${LIFE_FRAMES} 帧：${name}`);
    eq(deepDigest(layout), before, `动层推进不改静层：${name}`);
    eq(deepDigest(S.swarmLayout(c.n, c.bounds, seeded(c.seed), c.opt)), before, `静层确定：${name}`);
  }
  const k = S.butterflyTraits(12, -7, seeded(33), { size: 1.5 });
  eq(valueDigest(traitState(k)), golden['butterflyOrbit.single'].still.s0, '静层单只个体参数');
  console.log('✓ 蝴蝶轨道：噪声场 / 常量 / 个体参数 / 初始散布静层单独逐位相同，动层直接复现 600 帧，动层不改静层，静层确定');
}

// ── 5. 蝴蝶群 ButterflyFlock（butterfly-flock-still / -motion / butterfly-flock.js）──
{
  const S = await import('../src/life/butterfly-flock-still.js');
  const M = await import('../src/life/butterfly-flock-motion.js');
  const blank = blankWorld();
  eq(S.buildFlockField(blank, blank.grid, buildCellIndex(blank.grid), 0.5), null, '空岛：静层无场（合成器保留原范围）');
  for (const [name, w, L, count, seed] of [['test', worlds.test, 0.5, 40, 19], ['mesa', worlds.mesa, 0.42, 12, 5]]) {
    const g = golden['butterflyFlock.' + name], idx = buildCellIndex(w.grid);
    // (b)
    const kit = S.buildFlockKit();
    eq(geometryDigest(kit.geometry), g.still.kit.geo, `静层翅膀几何：${name}`);
    eq(materialDigest(THREE, kit.material), g.still.kit.mat, `静层材质：${name}`);
    eq(valueDigest(S.BFLY3D), g.still.bfly3d, `静层 BFLY3D：${name}`);
    const field = S.buildFlockField(w, w.grid, idx, L);
    eq(flockField(field), g.still.field, `静层范围 / 落点 / 悬停高度场：${name}`);
    ok(Object.isFrozen(field) && Object.isFrozen(field.bounds) && Object.isFrozen(field.spots) && field.spots.every(Object.isFrozen), `静层冻结：${name}`);
    // (c)
    const fieldDigest = (fl) => deepDigest({ bounds: fl.bounds, spots: fl.spots, h: heightLattice(fl) });
    const before = fieldDigest(field), kitBefore = kitDigest(kit);
    const st = {
      count, rand: S.rng32(seed), time: 0, flies: [], bounds: field.bounds, heightAt: field.heightAt, spots: field.spots,
      mesh: M.createFlockMesh(kit, count), m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), p: new THREE.Vector3(), sc: new THREE.Vector3(),
    };
    M.seedFlock(st, field);
    for (let f = 0; f < LIFE_FRAMES; f++) M.stepFlock(st, dtAt(f));
    ok(st.mesh.count === count && M.flockStats(st).count === count, `动层推进：${name}`);
    eq(fieldDigest(field), before, `动层推进 ${LIFE_FRAMES} 帧不改静层场：${name}`);
    eq(kitDigest(kit), kitBefore, `动层不改静层套件：${name}`);
    // (d)
    eq(fieldDigest(S.buildFlockField(w, w.grid, idx, L)), before, `静层确定：${name}`);
  }
  console.log('✓ 蝴蝶群：套件 / 范围 / 落点 / 悬停高度场静层单独逐位相同，动层不改静层，静层确定');
}

// ── (e) 静层源码无时间信号，动层确实是动的，合成器两层都接 ───────────
{
  const TIME = /\buTime\b|performance\.now|Date\.now|requestAnimationFrame|\bdt\b/;
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
  const read = (f) => readFileSync(new URL(`../src/life/${f}.js`, import.meta.url), 'utf8');
  for (const m of ['birds', 'birds-orbit', 'butterflies-orbit', 'butterfly-orbit', 'butterfly-flock']) {
    const still = read(m + '-still'), motion = read(m + '-motion'), comp = read(m);
    ok(!TIME.test(strip(still)), `${m}-still.js 无时间信号`);
    ok(classifyCode(still).motion < 3, `${m}-still.js 代码信号不是动态（motion=${classifyCode(still).motion}）`);
    ok(classifyCode(motion).motion >= 3, `${m}-motion.js 是动层（motion=${classifyCode(motion).motion}）`);
    ok(comp.includes(`'./${m}-still.js'`) && comp.includes(`'./${m}-motion.js'`), `${m}.js 是合成器（同时接静层与动层）`);
  }
  console.log('✓ (e) 5 个静层源码无 uTime / performance.now / Date.now / requestAnimationFrame / dt，代码信号不为动态；5 个合成器两层都接');
}

console.log(`still-motion-split-life: ${n} 条断言全部通过`);
