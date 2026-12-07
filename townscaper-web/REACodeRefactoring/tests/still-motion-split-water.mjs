// 「先静后动」water 组：瀑布水帘 / 原版缎带 / SDF 叠层浅水 / 原版涟漪 / 冠状水花 / 浓烟 / 浓烟外挂层 七处真实拆分的逐位回归。
// 金样（fixtures/still-motion-golden-water.json）在拆分前的 HEAD 上生成（tools/still-motion-golden-water.mjs）。
// 每个拆分断言：(a) 合成输出与金样逐位相同；(b) 静层单独构建（dt=0，不建动层）与金样静态部分逐位相同；
// (c) 动层构建并推进 N 帧前后静层摘要不变；(d) 静层构建两次逐位相同；(e) 静层源码无时间信号。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from './fixtures/g5-battle.mjs';
import { geometryDigest, valueDigest, deepDigest } from './still-motion-helpers.mjs';
import { seeded } from './still-motion-samples.mjs';
import { sample, GOLDEN_WATER, FRAMES, shaderDigest, cliffWorld, fallsWorld, fakeShapes, SMOKE_CASES, runSmoke, smokeDigest } from './still-motion-samples-water.mjs';
import { classifyCode } from '../src/core/still-motion.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };
const plainMat = (m) => valueDigest({ type: m.type, color: m.color ? m.color.toArray() : null, opacity: m.opacity, transparent: m.transparent, side: m.side, depthWrite: m.depthWrite, blending: m.blending, size: m.size ?? null });
/**
 * 动层包装几何 = 静层几何的同一批 BufferAttribute / index + 动层自己的逐实例属性。
 * 金样摘要的是合成后网格的几何；静层单独构建时：静层全部属性 + 包装独有属性（按集合差求得，不按名字列）必须拼回金样，
 * index / 包围球也逐位相同；且包装共享的每个属性与静层是同一对象、静层几何不含任何包装独有属性。
 */
function wrapsStill(still, wrapper, golden, msg) {
  const sd = geometryDigest(still), wd = geometryDigest(wrapper);
  const own = Object.fromEntries(Object.entries(wd.attr).filter(([k]) => !(k in still.attributes)));
  ok(Object.keys(own).length > 0 && Object.entries(still.attributes).every(([k, a]) => wrapper.attributes[k] === a) && wrapper.index === still.index, `${msg}：包装几何共享静层属性对象，逐实例属性只在包装上`);
  eq({ ...sd, attr: { ...sd.attr, ...own } }, golden, `${msg}：静层几何 + 动层逐实例属性 = 金样（逐位）`);
}

const { _note, ...golden } = JSON.parse(readFileSync(GOLDEN_WATER, 'utf8'));
eq(Object.keys(golden).length, 29, '金样 29 键');

// ── (a) 合成输出与拆分前逐位相同 ─────────────────────────────────
{
  const now = await sample();
  for (const k of Object.keys(golden)) eq(now[k], golden[k], `合成输出逐位相同：${k}`);
  console.log(`✓ (a) 合成输出与金样逐位相同（${Object.keys(golden).length} 键）`);
}

// ── 1. 主场景水帘 water/waterfall.js ────────────────────────────
{
  const { buildWaterfallGeometry, makeNotchMaterial } = await import('../src/water/waterfall-still.js');
  const { makeCurtainMaterial, makeFoamMaterial } = await import('../src/water/waterfall-motion.js');
  const bn = await fallsWorld(), sh = fakeShapes(bn);
  const cases = { cliff: [cliffWorld(), null, 0.5], cliffRiver: [cliffWorld({ lowerTop: 1, lowerRiver: true }), null, 0.42], bn7: [bn, null, 0.5], 'bn7.at': [bn, sh.at, 0.5], 'bn7.edge': [bn, sh.edge, 0.5] };
  for (const [k, [world, shp, L]] of Object.entries(cases)) {
    const g = golden['waterfall.' + k].still, kit = buildWaterfallGeometry(world, shp, L);
    ok(Object.isFrozen(kit), `水帘套件冻结：${k}`);
    eq(kit.count, g.count, `静层道数：${k}`);
    for (const p of ['sheet', 'notch', 'foam']) eq(geometryDigest(kit[p]), g[p], `静层 ${p} 几何逐位相同：${k}`);
    eq(shaderDigest(makeNotchMaterial()), g.notchMat, `静层壁龛材质：${k}`);
    const before = deepDigest(kit);
    const uTime = { value: 0 }, grp = new THREE.Group();
    grp.add(new THREE.Mesh(kit.sheet, makeCurtainMaterial(uTime)), new THREE.Mesh(kit.foam, makeFoamMaterial(uTime)));
    for (let i = 0; i < FRAMES; i++) uTime.value += 1 / 60;
    eq(deepDigest(kit), before, `动层推进 ${FRAMES} 帧不改静层：${k}`);
    eq(deepDigest(buildWaterfallGeometry(world, shp, L)), before, `静层确定：${k}`);
  }
  console.log('✓ waterfall：静层几何 / 壁龛材质逐位、动层只读、静层确定');
}

// ── 2. 原版缎带 water/waterfall-ribbons.js ──────────────────────
{
  const { buildFallKit, makeFoamDiscMaterial } = await import('../src/water/waterfall-ribbons-still.js');
  const { makeRibbonMaterial, advanceRibbons } = await import('../src/water/waterfall-ribbons-motion.js');
  const { mesaWorld } = await import('./r58-motion-common.mjs');
  const { carveRivers: classicRivers } = await import('../../REACode/engine/rivers.js');
  const { world, grid } = await mesaWorld(7);
  const rivers = classicRivers(world, grid, { seed: 7 });
  const { testWorld } = await import('./r57-build-helpers.mjs');
  const { carveRivers } = await import('../src/terrain/generate.js');
  const w = testWorld(); carveRivers(w, { seed: 2 });
  const rr = { cells: w.cells.filter((c) => w.river[c.id]).map((c) => c.id) };
  const cases = {
    'mesa7.a': [world, grid, rivers, { minDrop: 2, levelHeight: 0.42, width: 0.17 }],
    'mesa7.b': [world, grid, rivers, { minDrop: 1, intoLow: null, levelHeight: 0.5 }],
    'mesa7.c': [world, grid, rivers, { minDrop: 1, intoLow: null, segments: 9, foamRadius: 0.4 }],
    rgrid: [w, w.grid, rr, { minDrop: 1, intoLow: null, levelHeight: 0.5 }],
  };
  for (const [k, [t, gr, rv, o]] of Object.entries(cases)) {
    const g = golden['ribbons.' + k].still, kit = buildFallKit(t, gr, rv, o);
    ok(Object.isFrozen(kit) && Object.isFrozen(kit.sites) && kit.sites.every(Object.isFrozen) && kit.pieces.every(Object.isFrozen), `缎带套件冻结：${k}`);
    eq(valueDigest(kit.sites), g.sites, `静层落点逐位相同：${k}`);
    eq(valueDigest(kit.pieces.flatMap((p) => [geometryDigest(p.ribbon), geometryDigest(p.foam)])), g.geos, `静层缎带 / 泡沫几何逐位相同：${k}`);
    eq(valueDigest(kit.pieces.map(() => plainMat(makeFoamDiscMaterial()))), g.foamMats, `静层泡沫材质：${k}`);
    const before = deepDigest(kit), mat = makeRibbonMaterial(0.92);
    for (const p of kit.pieces) new THREE.Mesh(p.ribbon, mat);
    let tt = 0;
    for (let i = 0; i < FRAMES; i++) { tt += 1 / 60; advanceRibbons(mat, 1 / 60, tt); }
    eq(deepDigest(kit), before, `动层推进 ${FRAMES} 帧不改静层：${k}`);
    eq(deepDigest(buildFallKit(t, gr, rv, o)), before, `静层确定：${k}`);
  }
  console.log('✓ waterfall-ribbons：落点 / 几何 / 泡沫材质逐位、动层只读、静层确定');
}

// ── 3. SDF 叠层浅水 water/watervol.js ──────────────────────────
{
  const { buildWaterVolume } = await import('../src/water/watervol-still.js');
  const { makeVolumeLayerMaterial } = await import('../src/water/watervol-motion.js');
  const { testWorld, blankWorld } = await import('./r57-build-helpers.mjs');
  const { buildCellIndex } = await import('../src/core/spatial.js');
  const w = testWorld(), b = blankWorld();
  const kitDigest = (v) => ({ field: v.field ? valueDigest(v.field) : null, kit: v.kit ? deepDigest({ tex: { d: v.kit.texture.image.data, w: v.kit.texture.image.width }, geometry: v.kit.geometry, box: v.kit.box, layers: v.kit.layers }) : null });
  for (const [k, world, layers] of [['test6', w, 6], ['test3', w, 3], ['blank', b, 6]]) {
    const index = buildCellIndex(world.grid), g = golden['watervol.' + k].still, v = buildWaterVolume(world, index, layers);
    ok(Object.isFrozen(v) && (!v.kit || (Object.isFrozen(v.kit) && Object.isFrozen(v.kit.layers) && v.kit.layers.every(Object.isFrozen))), `浅水套件冻结：${k}`);
    eq(v.field ? valueDigest(v.field) : null, g.field, `静层距离场逐位相同：${k}`);
    const t = v.kit?.texture;
    eq(t ? valueDigest({ d: t.image.data, w: t.image.width, h: t.image.height, f: t.format, mag: t.magFilter, min: t.minFilter }) : null, g.tex, `静层 SDF 贴图逐位相同：${k}`);
    eq(v.kit ? geometryDigest(v.kit.geometry) : null, g.geo, `静层水面方片：${k}`);
    eq(valueDigest((v.kit?.layers ?? []).map((s) => ({ lim: s.limit, col: [...s.col], layer: s.layer, box: [...v.kit.box], tex: true }))), g.layers, `静层各层规格：${k}`);
    const before = kitDigest(v);
    if (v.kit) {
      const uTime = { value: 0 };
      for (const s of v.kit.layers) new THREE.Mesh(v.kit.geometry, makeVolumeLayerMaterial(v.kit, s, uTime));
      for (let i = 0; i < FRAMES; i++) uTime.value += 1 / 60;
    }
    eq(kitDigest(v), before, `动层推进 ${FRAMES} 帧不改静层：${k}`);
    eq(kitDigest(buildWaterVolume(world, index, layers)), before, `静层确定：${k}`);
  }
  console.log('✓ watervol：距离场 / 贴图 / 方片 / 层规格逐位、动层只读、静层确定');
}

// ── 4. 原版落水涟漪 life/splash-rings.js ────────────────────────
{
  const { buildSplashKit } = await import('../src/life/splash-rings-still.js');
  const { createSplashMotion } = await import('../src/life/splash-rings-motion.js');
  const kd = (kit) => valueDigest({ geo: geometryDigest(kit.ringGeo), ring: plainMat(kit.ringMat), foam: plainMat(kit.foamMat), waterY: kit.waterY, scale: kit.scale });
  for (const [k, o] of Object.entries({ default: {}, scaled: { waterY: 0.1, scale: 1.2, maxRings: 4 } })) {
    const g = golden['splashRings.' + k].still, kit = buildSplashKit(o);
    ok(Object.isFrozen(kit), `涟漪套件冻结：${k}`);
    eq(geometryDigest(kit.ringGeo), g.geo, `静层环几何逐位相同：${k}`);
    const before = deepDigest(kit), pristine = kd(kit), group = new THREE.Group(), m = createSplashMotion(kit, group, o);
    m.impact({ x: 1, z: -2 }); m.pulse({ x: 0, z: 0 });
    const seen = new Set();
    for (let i = 0; i < FRAMES; i++) { m.update(1 / 60); if (i === 40) m.impact({ x: 2, z: 2, strength: 1.3 }); for (const r of group.children) seen.add(r); }
    ok(seen.size > 0 && [...seen].every((r) => r.geometry === kit.ringGeo && r.material !== kit.ringMat), `动层环复用静层几何、各自克隆材质：${k}`);
    eq(deepDigest(kit), before, `动层推进 ${FRAMES} 帧不改静层（完整 deepDigest）：${k}`);
    eq(kd(buildSplashKit(o)), pristine, `静层确定：${k}`);
  }
  console.log('✓ splash-rings：环几何逐位、动层只读、静层确定');
}

// ── 5. 冠状水花 life/splash-c07.js ─────────────────────────────
{
  const { buildCrownKit } = await import('../src/life/splash-c07-still.js');
  const { attachCrownMotion, spawnCrown, advanceCrownDrops } = await import('../src/life/splash-c07-motion.js');
  const g = golden['crown.c07'].still;
  const kd = (kit) => valueDigest({ strip: geometryDigest(kit.strip), ring: geometryDigest(kit.ring), drop: plainMat(kit.dropMaterial) });
  const kit = buildCrownKit();
  ok(Object.isFrozen(kit), '冠状水花套件冻结');
  eq(plainMat(kit.dropMaterial), g.points, '静层飞沫点材质');
  const before = deepDigest(kit), pristine = kd(kit), uTime = { value: 0 };
  const cs = { uTime, random: seeded(77), n: 0, group: new THREE.Group(), log: [] };
  attachCrownMotion(cs, kit, uTime);
  wrapsStill(kit.strip, cs.crown.geometry, g.crownGeo, '冠条');
  wrapsStill(kit.ring, cs.rings.geometry, g.ringGeo, '环');
  ok(cs.points.material === kit.dropMaterial, '动层点云用静层点材质');
  const cell = { id: 3, cx: 1, cz: 2, minX: 0.5, maxX: 1.5, minZ: 1.5, maxZ: 2.5 };
  for (let f = 0; f < FRAMES; f++) { if (f % 40 === 0) spawnCrown(cs, cell, uTime.value); uTime.value += 1 / 60; advanceCrownDrops(cs, 1 / 60); }
  eq(deepDigest(kit), before, `动层推进 ${FRAMES} 帧不改静层（完整 deepDigest，含属性名列表）`);
  eq(kd(buildCrownKit()), pristine, '静层确定');
  console.log('✓ splash-c07：冠条 / 环几何 / 点材质逐位、动层只读、静层确定');
}

// ── 6. 浓烟 life/smoke.js ──────────────────────────────────────
{
  const S = await import('../src/life/smoke-still.js');
  const { attachSmokeCards, attachSmokeHaze } = await import('../src/life/smoke-motion.js');
  const { Smoke } = await import('../src/life/smoke.js');
  const g = golden['smoke.kit'].still;
  const tx = (x) => valueDigest({ d: x.image.data, w: x.image.width, ws: x.wrapS, wt: x.wrapT, mip: x.generateMipmaps, min: x.minFilter, mag: x.magFilter, f: x.format });
  const kd = (kit) => valueDigest({ card: geometryDigest(kit.card), haze: geometryDigest(kit.hazeCard), noise: tx(kit.noise), checker: tx(kit.checker) });
  eq({ haze: valueDigest(S.HAZE_STYLE), crown: valueDigest(S.CROWN_STYLE) }, golden['smoke.consts'], '静层口径常量逐位相同');
  ok([S.HAZE_STYLE, S.CROWN_STYLE, S.LOBE_STYLE, S.LOBE_STYLE.fine, S.LOBE_STYLE.big].every(Object.isFrozen), '口径表冻结');
  eq(valueDigest({ fine: S.LOBE_STYLE.fine, big: S.LOBE_STYLE.big }), g.styles, '静层瓣尺度口径表逐位相同');
  const kit = S.buildSmokeKit();
  ok(Object.isFrozen(kit), '浓烟套件冻结');
  eq(tx(kit.noise), g.noise, '静层噪声贴图逐位相同');
  eq(tx(kit.checker), g.checker, '静层棋盘贴图逐位相同');
  const srcs = [{ x: 0, y: 0, z: 0 }, { x: 3, y: 0.5, z: -1 }];
  const lay = S.layoutHazeCards(srcs, seeded(5));
  ok(Object.isFrozen(lay) && lay.cards.every(Object.isFrozen) && lay.cards.length === S.NH, '薄雾布局冻结、不超过 NH 片');
  eq(deepDigest(S.layoutHazeCards(srcs, seeded(5))), deepDigest(lay), '薄雾布局确定');
  // 动层只拿一份静层套件就能复原拆分前的全部烟（同构造顺序；不经 Smoke 构造器）
  const fromKit = (k) => function KitSmoke({ scene, uTime, random = Math.random, lobes = true }) {
    const sm = Object.create(Smoke.prototype);
    Object.assign(sm, { random, serial: 0, uTime, sources: [], lobes });
    attachSmokeCards(sm, k, scene, uTime, lobes);
    sm.setSolidBase(true);
    Object.assign(sm, { lobeStyle: 'fine', topBreak: false, crownOn: true, crownCount: 0, clock: 0 });
    attachSmokeHaze(sm, k, scene);
    sm.p = []; sm.acc = 0;
    return sm;
  };
  for (const k of Object.keys(SMOKE_CASES)) {
    const kk = S.buildSmokeKit(), before = deepDigest(kk);
    const { s, marks } = runSmoke(fromKit(kk), k, { hook: (sm) => {   // dt=0 刚构建：与金样 smoke.kit 同一时刻
      wrapsStill(kk.card, sm.back.geometry, g.geo, `烟卡方片 ${k}`);
      wrapsStill(kk.hazeCard, sm.haze.geometry, g.hazeGeo, `薄雾方片 ${k}`);
    } });
    ok(s.front.geometry === s.back.geometry && s.back.material.uniforms.uNoise.value === kk.noise, `两遍烟共用一份包装几何、噪声贴图取自静层：${k}`);
    eq({ marks: valueDigest(marks), last: smokeDigest(s) }, golden['smoke.' + k], `动层只读静层套件即复原金样：${k}`);
    eq(deepDigest(kk), before, `动层推进 ${FRAMES} 帧不改静层（完整 deepDigest）：${k}`);
  }
  eq(kd(S.buildSmokeKit()), kd(kit), '静层确定');
  console.log('✓ smoke：口径表 / 方片 / 噪声与棋盘贴图逐位、薄雾布局确定、动层只读静层复原金样');
}

// ── 7. 浓烟外挂层 life/smoke-c01.js ────────────────────────────
{
  const { buildSmokeShapeKit } = await import('../src/life/smoke-c01-still.js');
  const { attachSmokeShape } = await import('../src/life/smoke-c01-motion.js');
  const { Smoke } = await import('../src/life/smoke.js');
  const g = golden['smokeC01.on'].still;
  const kd = (kit) => valueDigest({ geo: geometryDigest(kit.geometry), mat: shaderDigest(kit.material) });
  const kit = buildSmokeShapeKit();
  ok(Object.isFrozen(kit), '外挂层套件冻结');
  eq(shaderDigest(kit.material), g.mat, '静层薄雾卡着色器逐位相同');
  const before = deepDigest(kit), pristine = kd(kit);
  const { s } = runSmoke(Smoke, 'fine', { hook: (sm) => { const st = attachSmokeShape(sm, kit); wrapsStill(kit.geometry, st.mesh.geometry, g.geo, '薄雾卡方片'); st.set({ bigLobes: true, detach: true, haze: true }); } });
  ok(s.shape.mesh.material === kit.material && s.shape.hazeCards > 0, '动层薄雾网格用静层着色器并铺卡');
  eq(deepDigest(kit), before, `动层推进 ${FRAMES} 帧不改静层（完整 deepDigest，含属性名列表）`);
  eq(kd(buildSmokeShapeKit()), pristine, '静层确定');
  console.log('✓ smoke-c01：薄雾卡方片 / 着色器逐位、动层只读、静层确定');
}

// ── (e) 静层源码不含时间信号；动层确实是动的 ──────────────────────
{
  const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const STILL = ['water/waterfall-still', 'water/waterfall-ribbons-still', 'water/watervol-still', 'life/splash-rings-still', 'life/splash-c07-still', 'life/smoke-still', 'life/smoke-c01-still'];
  for (const f of STILL) {
    const p = `../src/${f}.js`, c = classifyCode(src(p));
    ok(c.motion < 3, `${p} 是静层（motion=${c.motion} ${JSON.stringify(c.motionSignals)}）`);
    assert.doesNotMatch(src(p).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /\buTime\b|performance\.now|Date\.now|requestAnimationFrame|\bdt\b/, `${p} 无时间信号`); n++;
  }
  for (const f of ['water/waterfall-motion', 'water/waterfall-ribbons-motion', 'water/watervol-motion', 'life/splash-rings-motion', 'life/splash-c07-motion', 'life/smoke-motion', 'life/smoke-c01-motion'])
    ok(classifyCode(src(`../src/${f}.js`)).motion >= 3, `${f}.js 是动层`);
  console.log(`✓ (e) ${STILL.length} 个静层源码无时间信号，7 个动层确有动信号`);
}

console.log('still-motion-split-water ok', { golden: Object.keys(golden).length, assertions: n });
