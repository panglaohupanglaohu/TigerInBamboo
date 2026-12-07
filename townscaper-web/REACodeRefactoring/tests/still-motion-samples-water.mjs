// 「先静后动」water 组金样采样：瀑布（主场景水帘 / 原版缎带）、SDF 叠层浅水、两种水花、浓烟及其外挂层。
// 只调用各模块拆分前就有的公开 API；固定网格、固定种子、固定步长。每个键分 still（dt=0，刚构建 / 刚刷新）与 motion（推进 N 帧后）两部分。
import { THREE } from './fixtures/g5-battle.mjs';
import { geometryDigest, valueDigest } from './still-motion-helpers.mjs';
import { seeded } from './still-motion-samples.mjs';

export const FRAMES = 120;
export const GOLDEN_WATER = new URL('./fixtures/still-motion-golden-water.json', import.meta.url);

/** 着色器源码 + defines + uniform 名单 —— 同一份源码 ⇒ 同样的 GPU 程序。 */
export const shaderDigest = (m) => valueDigest({ type: m.type, vs: m.vertexShader ?? null, fs: m.fragmentShader ?? null, defines: m.defines ?? null, uniforms: m.uniforms ? Object.keys(m.uniforms) : null, transparent: m.transparent, depthWrite: m.depthWrite, side: m.side, blending: m.blending });
const meshState = (o) => valueDigest({ type: o.type, p: o.position.toArray(), r: o.rotation.toArray().slice(0, 3), s: o.scale.toArray(), ro: o.renderOrder, fc: o.frustumCulled, vis: o.visible, ud: o.userData, count: o.count ?? null });
const plainMat = (m) => valueDigest({ type: m.type, color: m.color ? m.color.toArray() : null, opacity: m.opacity, transparent: m.transparent, side: m.side, depthWrite: m.depthWrite, blending: m.blending, size: m.size ?? null });

// ── 世界夹具 ───────────────────────────────────────────────────────
/** 一条崖边的最小 world（与 tests/waterfall-curtain.mjs 同形）。 */
export function cliffWorld({ lowerTop = 0, lowerRiver = false } = {}) {
  const pts = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: -1 }, { x: 0, z: -1 }];
  const A = { id: 1, n: 4, pts, cx: 0.5, cz: -0.5 }, B = { id: 2, n: 4, pts, cx: 0.5, cz: -1.5 };
  const ground = new Map([[1, 3], [2, lowerTop]]);
  const river = { 1: true }; if (lowerRiver) river[2] = true;
  return { cells: [A, B], river, ground: (c) => ground.get(c.id), top: (c) => ground.get(c.id), neighbor: (c, i) => (c.id === 1 && i === 0 ? B : null) };
}
let _bn = null;
/** 北境岛 + 落崖河（seed 7，falls 2）：真实的多道水帘。 */
export async function fallsWorld() {
  if (_bn) return _bn;
  const { World } = await import('../src/core/world.js');
  const { buildQuadGrid } = await import('../src/core/grid.js');
  const { generateBadNorth } = await import('../src/badnorth/island.js');
  const w = new World(buildQuadGrid({ radius: 14, hexSize: 1.0 }));
  generateBadNorth(w, 7, { falls: 2, caves: 0 });
  return (_bn = w);
}
/** 形变桩：at() 各向异性；edgeAt() 沿两端点插值再按 s 扭一点（覆盖弯边分支）。 */
export function fakeShapes(world) {
  const P = new Map();
  for (const c of world.cells) for (const p of c.pts) if (p.id != null) P.set(p.id, p);
  const at = (p, y) => [p.x * 1.03 + 0.05 * Math.sin(p.z * 1.3 + y), p.z * 0.97 + 0.04 * Math.cos(p.x * 0.7)];
  const edgeAt = (a, b, s, t) => { const A = P.get(a), B = P.get(b); return [A.x + (B.x - A.x) * t + 0.03 * Math.sin(s * 2.1 + t * 3), A.z + (B.z - A.z) * t + 0.02 * Math.cos(s * 1.7)]; };
  return { at: { at }, edge: { at, edgeAt } };
}

// ── 1. 主场景水帘 src/water/waterfall.js ─────────────────────────
export function waterfallDigest(wf) {
  return {
    still: { count: wf.count, sheet: geometryDigest(wf.sheet.geometry), notch: geometryDigest(wf.notch.geometry), foam: geometryDigest(wf.foam.geometry), notchMat: shaderDigest(wf.notchMat), meshes: [wf.notch, wf.sheet, wf.foam].map(meshState) },
    motion: { mat: shaderDigest(wf.mat), foamMat: shaderDigest(wf.foamMat), sharedClock: wf.mat.uniforms.uTime === wf.uTime && wf.foamMat.uniforms.uTime === wf.uTime, t: wf.mat.uniforms.uTime.value },
  };
}
async function sampleWaterfall(out) {
  const { Waterfalls } = await import('../src/water/waterfall.js');
  const run = (world, shape, L = 0.5) => {
    const uTime = { value: 0 }, wf = new Waterfalls({ scene: new THREE.Scene(), levelHeight: L, uTime });
    wf.refresh(world, shape);
    const d = waterfallDigest(wf);
    for (let i = 0; i < FRAMES; i++) uTime.value += 1 / 60;   // 动层只有 uTime；CPU 侧几何不随时间变
    d.motion.after = waterfallDigest(wf).still;
    d.motion.t = +uTime.value.toFixed(6);
    return d;
  };
  out['waterfall.cliff'] = run(cliffWorld(), null);
  out['waterfall.cliffRiver'] = run(cliffWorld({ lowerTop: 1, lowerRiver: true }), null, 0.42);
  const bn = await fallsWorld(), sh = fakeShapes(bn);
  out['waterfall.bn7'] = run(bn, null);
  out['waterfall.bn7.at'] = run(bn, sh.at);
  out['waterfall.bn7.edge'] = run(bn, sh.edge);
}

// ── 2. 原版缎带 src/water/waterfall-ribbons.js ───────────────────
export function ribbonsDigest(f) {
  const kids = f.group.children;
  return {
    still: {
      sites: valueDigest(f.sites), stats: valueDigest(f.stats()), n: kids.length,
      geos: valueDigest(kids.map((m) => geometryDigest(m.geometry))), meshes: valueDigest(kids.map(meshState)),
      foamMats: valueDigest(kids.filter((m) => m.material.type !== 'ShaderMaterial').map((m) => plainMat(m.material))),
    },
    motion: { mat: kids[0] ? shaderDigest(kids[0].material) : null, u: kids[0] ? valueDigest({ c: kids[0].material.uniforms.uColor.value.toArray(), o: kids[0].material.uniforms.uOpacity.value, t: kids[0].material.uniforms.uTime.value }) : null },
  };
}
async function sampleRibbons(out) {
  const { createWaterfalls } = await import('../src/water/waterfall-ribbons.js');
  const { mesaWorld } = await import('./r58-motion-common.mjs');
  const { carveRivers: classicRivers } = await import('../../REACode/engine/rivers.js');
  const { world, grid } = await mesaWorld(7);
  const rivers = classicRivers(world, grid, { seed: 7 });
  const opts = { a: { minDrop: 2, levelHeight: 0.42, width: 0.17 }, b: { minDrop: 1, intoLow: null, levelHeight: 0.5 }, c: { minDrop: 1, intoLow: null, segments: 9, foamRadius: 0.4, opacity: 0.7 } };
  for (const [k, o] of Object.entries(opts)) {
    const f = createWaterfalls(world, grid, rivers, o);
    const d = ribbonsDigest(f);
    let t = 0;
    for (let i = 0; i < FRAMES; i++) { t += 1 / 60; f.update(1 / 60, t); }
    const after = ribbonsDigest(f);
    d.motion.after = after.motion.u; d.motion.stillAfter = valueDigest(after.still);
    out['ribbons.mesa7.' + k] = d;
    f.dispose();
  }
  const { testWorld } = await import('./r57-build-helpers.mjs');
  const { carveRivers } = await import('../src/terrain/generate.js');
  const w = testWorld(); carveRivers(w, { seed: 2 });
  const r = createWaterfalls(w, w.grid, { cells: w.cells.filter((c) => w.river[c.id]).map((c) => c.id) }, { minDrop: 1, intoLow: null, levelHeight: 0.5 });
  const d = ribbonsDigest(r); r.update(0.1, 3.25); d.motion.after = ribbonsDigest(r).motion.u;
  out['ribbons.rgrid'] = d;
  r.dispose();
}

// ── 3. SDF 叠层浅水 src/water/watervol.js ─────────────────────────
export function watervolDigest(v) {
  const kids = v.group.children;
  return {
    still: {
      field: v.field ? valueDigest(v.field) : null, tex: v.tex ? valueDigest({ d: v.tex.image.data, w: v.tex.image.width, h: v.tex.image.height, f: v.tex.format, mag: v.tex.magFilter, min: v.tex.minFilter }) : null,
      n: kids.length, geo: kids[0] ? geometryDigest(kids[0].geometry) : null, sharedGeo: kids.every((m) => m.geometry === kids[0].geometry),
      meshes: valueDigest(kids.map(meshState)),
      layers: valueDigest(kids.map((m) => { const u = m.material.uniforms; return { lim: u.uLimit.value, col: u.uCol.value.toArray(), layer: u.uLayer.value, box: u.uBox.value.toArray(), tex: u.uSdf.value === v.tex }; })),
    },
    motion: { mats: valueDigest(kids.map((m) => shaderDigest(m.material))), sharedClock: kids.every((m) => m.material.uniforms.uTime === v.uTime), t: v.uTime.value },
  };
}
async function sampleWatervol(out) {
  const { WaterVolume } = await import('../src/water/watervol.js');
  const { testWorld, blankWorld } = await import('./r57-build-helpers.mjs');
  const { buildCellIndex } = await import('../src/core/spatial.js');
  const w = testWorld(), idx = buildCellIndex(w.grid);
  const b = blankWorld(), bidx = buildCellIndex(b.grid);
  for (const [k, world, index, layers] of [['test6', w, idx, 6], ['test3', w, idx, 3], ['blank', b, bidx, 6]]) {
    const uTime = { value: 0 }, v = new WaterVolume({ scene: new THREE.Scene(), uTime, layers });
    v.refresh(world, index);
    const d = watervolDigest(v);
    for (let i = 0; i < FRAMES; i++) { uTime.value += 1 / 60; v.refresh(world, index); }   // 版本未变 → 不重建
    const a = watervolDigest(v);
    d.motion.stillAfter = valueDigest(a.still); d.motion.t = +uTime.value.toFixed(6);
    out['watervol.' + k] = d;
    v.dispose();
  }
}

// ── 4. 原版落水涟漪 src/life/splash-rings.js ────────────────────
const ringSnap = (g) => g.children.map((m) => [...m.position.toArray(), m.scale.x, m.scale.z, m.material.opacity, m.visible ? 1 : 0]);
async function sampleSplashRings(out) {
  const { createSplash } = await import('../src/life/splash-rings.js');
  for (const [k, o] of Object.entries({ default: {}, scaled: { waterY: 0.1, scale: 1.2, maxRings: 4 } })) {
    const s = createSplash(new THREE.Scene(), o);
    const still0 = { n: s.group.children.length, stats: valueDigest(s.stats()), ro: s.group.renderOrder };
    s.impact({ x: 1, z: -2 }); s.impact({ x: -3, z: 0.5, strength: 0.6, delay: 0.3 }); s.pulse({ x: 0, z: 0 });
    s.update(0);
    const m0 = s.group.children[0];
    const still = { ...still0, geo: geometryDigest(m0.geometry), mat: plainMat(m0.material), sharedGeo: s.group.children.every((m) => m.geometry === m0.geometry) };
    const frames = [];
    for (let f = 0; f < FRAMES; f++) {
      s.update(1 / 60);
      if (f === 40) s.impact({ x: 2, z: 2, strength: 1.3 });
      frames.push([ringSnap(s.group), s.stats()]);
    }
    s.impact({ x: 0, z: 0 }); s.update(0.2);
    out['splashRings.' + k] = { still, motion: { frames: valueDigest(frames), reuse: valueDigest([ringSnap(s.group), s.stats()]) } };
    s.dispose();
  }
}

// ── 5. 冠状水花 src/life/splash-c07.js ─────────────────────────
export function crownDigest(c) {
  return {
    crown: valueDigest({ m: c.crown.instanceMatrix.array, n: c.crown.count, s: c.cStart.array, a: c.cAng.array }),
    rings: valueDigest({ m: c.rings.instanceMatrix.array, n: c.rings.count, s: c.rStart.array, i: c.rIdx.array }),
    drops: valueDigest({ p: c.p, v: c.v, life: c.life, next: c.next, live: c.drops }), log: valueDigest(c.log),
  };
}
async function sampleCrown(out) {
  const SP = await import('../src/life/splash-c07.js');
  const curves = [];
  for (let a = -0.1; a < 4.2; a += 0.05) curves.push([SP.crownHeight(a), SP.crownHeight(a, 0.9), ...SP.ringState(a, 0), ...SP.ringState(a, 1, 1.3), ...SP.ringState(a, 2)]);
  out['crown.curves'] = { consts: valueDigest([SP.CROWN_STRIPS, SP.CROWN_LIFE, SP.RING_LIFE, SP.RING_DELAYS]), curves: valueDigest(curves) };
  const uTime = { value: 0 }, c = new SP.CrownSplash({ scene: new THREE.Scene(), uTime, random: seeded(77) });
  const still = {
    crownGeo: geometryDigest(c.crown.geometry), ringGeo: geometryDigest(c.rings.geometry), pointsGeo: geometryDigest(c.points.geometry),
    meshes: valueDigest([c.crown, c.rings, c.points].map(meshState)), points: plainMat(c.points.material),
    stats: valueDigest(c.stats(0)),
  };
  const shaders = { crown: shaderDigest(c.crown.material), rings: shaderDigest(c.rings.material), clock: c.crown.material.uniforms.uTime === uTime && c.rings.material.uniforms.uTime === uTime };
  const cells = [{ id: 3, cx: 1, cz: 2, minX: 0.5, maxX: 1.5, minZ: 1.5, maxZ: 2.5 }, { id: 9, cx: -2, cz: 0.5, minX: -3, maxX: -1, minZ: 0, maxZ: 1 }, { id: 12, cx: 4, cz: -1, minX: 3.9, maxX: 4.1, minZ: -1.1, maxZ: -0.9 }];
  const frames = [], spawns = [];
  for (let f = 0; f < FRAMES * 2; f++) {
    if (f === 0 || f === 30 || f === 31 || f === 150) spawns.push(c.spawn(cells[spawns.length % cells.length]));
    uTime.value += 1 / 60; c.update(1 / 60);
    if (f === 100) c.update(0.2);   // 钳到 0.05
    if (f % 20 === 19) frames.push([crownDigest(c), c.stats()]);
  }
  for (let e = 0; e < 26; e++) c.spawn(cells[e % 3], 5 + e * 0.01);   // 事件环形复用
  out['crown.c07'] = { still, motion: { shaders, spawns: valueDigest(spawns), frames: valueDigest(frames), wrap: crownDigest(c), statsAt: valueDigest([c.stats(5.3), c.stats(9)]) } };
  c.dispose();
}

// ── 6. 浓烟 src/life/smoke.js ───────────────────────────────────
export function smokeDigest(s) {
  const n = s.back.count;
  return {
    n, back: valueDigest(s.back.instanceMatrix.array), front: valueDigest(s.front.instanceMatrix.array),
    attrs: valueDigest({ age: s.aAge.array, seed: s.aSeed.array, dir: s.aDir.array, flow: s.aFlow.array, uv: s.aUv.array, crown: s.aCrown.array }),
    order: valueDigest(s.drawOrder ?? null), p: valueDigest(s.p), crownStats: valueDigest(s.crownStats ?? null), fireStats: valueDigest(s.fireStats ?? null),
    tiers: valueDigest(s.tierStats()), burst: valueDigest(s.burstStats ?? null), fireAt: valueDigest(s.sources.map((_, i) => s.fireAt(i))),
    haze: valueDigest({ n: s.haze.count, m: s.haze.instanceMatrix.array, seed: s.hazeSeedAttr.array, k: s.hazeKAttr.array, stats: s.hazeStats, vis: s.haze.visible, op: s.haze.material.uniforms.uOpacity.value, key: s.hazeKey ?? null }),
    misc: valueDigest({ clock: s.clock, serial: s.serial, crownCount: s.crownCount, fsm: s.fireSizeMax ?? null, acc: s.acc, u: ['uCore', 'uLobe', 'uScroll', 'uMip', 'uDebug'].map((k) => [s.back.material.uniforms[k].value, s.front.material.uniforms[k].value]), vis: [s.back.visible, s.front.visible] }),
  };
}
export function smokeStill(s) {
  const t = s.back.material.uniforms.uNoise.value, ck = s.checkerTexture;
  const tx = (x) => valueDigest({ d: x.image.data, w: x.image.width, ws: x.wrapS, wt: x.wrapT, mip: x.generateMipmaps, min: x.minFilter, mag: x.magFilter, f: x.format });
  return {
    geo: geometryDigest(s.back.geometry), sharedGeo: s.front.geometry === s.back.geometry, hazeGeo: geometryDigest(s.haze.geometry),
    noise: tx(t), checker: tx(ck), sharedNoise: s.front.material.uniforms.uNoise.value === t && s.haze.material.uniforms.uNoise.value === t && s.back.material.uniforms.uChecker.value === ck,
    meshes: valueDigest([s.back, s.front, s.haze].map(meshState)),
    styles: valueDigest({ fine: s.setLobeStyle('fine'), big: s.setLobeStyle('big') }),
  };
}
export const SMOKE_CASES = {
  fine: { setup: () => {} },
  big: { setup: (s) => { s.setLobeStyle('big'); s.setTopBreak(true); s.setCrown(true); s.setHaze(true); } },
  topBreakNoCrown: { setup: (s) => { s.setTopBreak(true); s.setCrown(false); } },
  plain: { ctor: { lobes: false }, setup: (s) => { s.setSolidBase(false); s.setSampling({ scroll: false, mip: false }); s.setDebug('cards'); } },
  fire: { sources: 2, setup: () => {}, at: { 20: (s) => s.ignite(0, 1.5), 70: (s) => s.setFireBurst({ count: 3 }), 71: (s) => s.ignite(1), 100: (s) => s.setFireCoupling(false) } },
  noCamera: { camera: false, wind: null, setup: (s) => s.setPasses({ back: true, front: false }), at: { 60: (s) => s.setLobes(false), 90: (s) => s.setLobes(true) } },
};
export function runSmoke(Smoke, k, { frames = FRAMES, hook = null } = {}) {
  const c = SMOKE_CASES[k], uTime = { value: 0 };
  const s = new Smoke({ scene: new THREE.Group(), uTime, random: seeded(1234), ...(c.ctor || {}) });
  hook?.(s);
  s.sources = c.sources === 2 ? [{ x: 0, y: 0, z: 0 }, { x: 3, y: 0.5, z: -1 }] : [{ x: 0, y: 0, z: 0 }];
  c.setup(s);
  const cam = c.camera === false ? null : new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  if (cam) { cam.position.set(2, 1, 5); cam.lookAt(1, 1.3, 0); cam.updateMatrixWorld(); }
  const wind = c.wind === null ? undefined : new THREE.Vector3(1, 0, 0.2);
  const marks = [];
  for (let i = 0; i < frames; i++) {
    c.at?.[i]?.(s);
    uTime.value += 0.05; s.update(i === 50 ? 0.3 : 0.05, wind, cam);
    if (i % 30 === 29) marks.push(smokeDigest(s));
  }
  return { s, marks };
}
async function sampleSmoke(out) {
  const { Smoke, HAZE_STYLE, CROWN_STYLE } = await import('../src/life/smoke.js');
  out['smoke.consts'] = { haze: valueDigest(HAZE_STYLE), crown: valueDigest(CROWN_STYLE) };
  {
    const s = new Smoke({ scene: new THREE.Group(), uTime: { value: 0 }, random: seeded(1) });
    out['smoke.kit'] = { still: smokeStill(s), motion: { back: shaderDigest(s.back.material), front: shaderDigest(s.front.material), haze: shaderDigest(s.haze.material), dt0: smokeDigest(s) } };
    s.dispose();
  }
  for (const k of Object.keys(SMOKE_CASES)) {
    const { s, marks } = runSmoke(Smoke, k);
    out['smoke.' + k] = { marks: valueDigest(marks), last: smokeDigest(s) };
    s.dispose();
  }
}

// ── 7. 浓烟外挂层 src/life/smoke-c01.js ────────────────────────
async function sampleSmokeC01(out) {
  const { Smoke } = await import('../src/life/smoke.js');
  const { installSmokeShape, lobeFactor } = await import('../src/life/smoke-c01.js');
  const lf = [];
  for (let ser = 0; ser < 6; ser++) for (const clock of [0.5, 2.9, 3.0, 3.7, 7.1]) for (const age of [0, 0.3, 0.9]) for (const o of [{}, { bigLobes: true }, { detach: true }, { bigLobes: true, detach: true }]) lf.push(lobeFactor({ serial: ser, age, life: 4 }, clock, o));
  out['smokeC01.lobeFactor'] = valueDigest(lf);
  for (const [k, o] of Object.entries({ off: { bigLobes: false, detach: false, haze: false }, on: { bigLobes: true, detach: true, haze: true }, detach: { detach: true }, haze: { haze: true } })) {
    let shape = null, still = null;
    const { s, marks } = runSmoke(Smoke, 'fine', { hook: (sm) => { shape = installSmokeShape(sm); still = { geo: geometryDigest(shape.mesh.geometry), mat: shaderDigest(shape.mesh.material), mesh: meshState(shape.mesh), idem: installSmokeShape(sm) === shape, set: valueDigest(shape.set(o)) }; } });
    const h = shape.mesh;
    out['smokeC01.' + k] = { still, motion: { marks: valueDigest(marks), shape: valueDigest({ hidden: shape.hidden, drawn: shape.drawn, hazeCards: shape.hazeCards, clock: shape.clock }), haze: valueDigest({ n: h.count, m: h.instanceMatrix.array, a: h.geometry.attributes.aA.array }) } };
    s.dispose();
  }
}

/** 跑全部采样，返回 { key: digest }。 */
export async function sample() {
  const out = {};
  await sampleWaterfall(out);
  await sampleRibbons(out);
  await sampleWatervol(out);
  await sampleSplashRings(out);
  await sampleCrown(out);
  await sampleSmoke(out);
  await sampleSmokeC01(out);
  return out;
}
