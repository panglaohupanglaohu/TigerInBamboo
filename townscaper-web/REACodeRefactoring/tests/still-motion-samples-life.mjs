// 「先静后动」life 组（海鸥 / 原版海鸥 / 蝴蝶群 / 蝴蝶轨道 / 原版蝴蝶）金样与拆分对照共用的采样。
// 固定网格、固定种子、固定步长；只调用五个模块拆分前就有的公开 API（不依赖拆分后的内部文件）。
// 每个键分两半：still（dt=0：几何 / 材质 / 栖位 / 落点 / 范围 / 噪声场）与 frame（推进 N 帧后的动态输出）。
import { geometryDigest, valueDigest } from './still-motion-helpers.mjs';

export const LIFE_FRAMES = 600;
export const DT = 1 / 30;
/** 步长序列：大多 1/30，每 7 帧一个 0.07（各模块都有 dt 上限钳制，也一并覆盖）。 */
export const dtAt = (f) => (f % 7 === 3 ? 0.07 : DT);

export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const LIB = { MeshLambertMaterial: 'lambert', MeshBasicMaterial: 'basic' };
/** 材质摘要：属性 + onBeforeCompile 打过补丁后的着色器源码（同一着色器源码 ⇒ 同一像素）。 */
export function materialDigest(THREE, m) {
  const lib = THREE.ShaderLib[LIB[m.type]];
  const shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} };
  m.onBeforeCompile(shader, null);
  return valueDigest({
    type: m.type, side: m.side, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, vertexColors: m.vertexColors,
    toneMapped: m.toneMapped, color: m.color ? m.color.getHexString() : null, userData: m.userData,
    vs: shader.vertexShader, fs: shader.fragmentShader, uniforms: Object.keys(shader.uniforms).sort(),
  });
}
export const meshProps = (m) => ({ renderOrder: m.renderOrder, frustumCulled: m.frustumCulled, castShadow: m.castShadow, usage: m.instanceMatrix.usage, overlayOnly: m.userData?.overlayOnly ?? null, visible: m.visible });
export const inst = (m) => valueDigest({ n: m.count, mat: m.instanceMatrix.array.slice(0, m.count * 16) });
const v3 = (v) => [v.x, v.y, v.z];

// ── 海鸥（life/birds.js，原版 src/birds.js）────────────────────────────
export const birdState = (b) => b.birds.map((x) => [x.state, ...v3(x.pos), ...v3(x.vel), x.yaw, x.yawTo, x.bank, x.wing, x.timer, x.glide, x.flapPhase, x.hop, ...v3(x.hopFrom), ...v3(x.hopTo), x.dirSign, x.lane, x.alt, x.seed, x.bob, b.perches.indexOf(x.perch)]);
export const perchList = (ps) => ps.map((p) => [p.x, p.y, p.z, p.dir, p.cell.id, p.peak]);
export function birdsKitDigest(THREE, b) {
  return {
    sit: geometryDigest(b.sit.geometry), fly: geometryDigest(b.fly.geometry),
    mats: Object.fromEntries(['sit', 'sitOutline', 'fly', 'sitRef', 'flyRef'].map((k) => [k, materialDigest(THREE, b[k].material)])),
    meshes: valueDigest(['sit', 'sitOutline', 'fly', 'sitRef', 'flyRef'].map((k) => meshProps(b[k]))),
    shared: [b.sitOutline.instanceMatrix === b.sit.instanceMatrix, b.sitRef.instanceMatrix === b.sit.instanceMatrix, b.flyRef.instanceMatrix === b.fly.instanceMatrix, b.reflection.scale.y],
  };
}
export const birdsLayoutDigest = (b, geo) => ({ ridge: geometryDigest(geo), perches: valueDigest(perchList(b.perches)), center: v3(b.center), radius: b.radius });
export const birdsFrame = (b) => ({
  birds: valueDigest(birdState(b)), sit: inst(b.sit), fly: inst(b.fly), wing: valueDigest(b.wingAttr.array.slice(0, b.fly.count)),
  counts: ['sit', 'sitOutline', 'fly', 'sitRef', 'flyRef'].map((k) => b[k].count), stats: b.stats, time: b.time,
});

// ── 原版海鸥（life/birds-orbit.js，原版 engine/birds.js）────────────────
export function orbitBirdCases(world, houses) {
  return {
    houses16: { town: world, grid: world.grid, count: 16, seed: 16, houses },
    ledge18: { town: world, grid: world.grid, count: 18, seed: 3 },
    ground8: { town: world, grid: world.grid, count: 8, seed: 9, houses, groundAt: (c) => world.top(c) * 0.42, size: 1.3 },
    world12: { world, houses, count: 12, seed: 4, levelHeight: 0.5 },
  };
}
export const orbitBirdsKit = (THREE, b) => ({
  perched: geometryDigest(b.meshes.perchedBody.geometry), flying: geometryDigest(b.meshes.flyingBody.geometry),
  mat: materialDigest(THREE, b.meshes.perchedBody.material), sameMat: b.meshes.perchedBody.material === b.meshes.flyingBody.material,
  meshes: valueDigest([meshProps(b.meshes.perchedBody), meshProps(b.meshes.flyingBody)]), group: b.group.children.length,
});

// ── 原版蝴蝶（life/butterflies-orbit.js，原版 engine/butterflies.js）──
export function orbitButterflyCases(world, houses) {
  return {
    avoid16: { town: world, grid: world.grid, count: 16, seed: 16, avoid: houses },
    plain14: { town: world, grid: world.grid, count: 14, seed: 5 },
    ground6: { town: world, grid: world.grid, count: 6, seed: 3, groundAt: (c) => world.top(c) * 0.5, scale: 1.4 },
  };
}
export const orbitButterflyKit = (THREE, b) => ({ geo: geometryDigest(b.mesh.geometry), mat: materialDigest(THREE, b.mesh.material), mesh: valueDigest(meshProps(b.mesh)), group: b.group.children.length });

// ── 蝴蝶轨道（life/butterfly-orbit.js，原版 src/butterflyorbit.js）────
export const flyState = (f) => [...f.spot, f.ang, f.rad, f.w, f.tSwitch, f.flap, f.dir, ...f.pos, ...f.prevSpot, f.baseSize];
export function fakeCtx() {
  const log = [];
  const ctx = {};
  for (const k of ['save', 'restore', 'translate', 'rotate', 'beginPath', 'ellipse', 'fill', 'moveTo', 'lineTo', 'stroke']) ctx[k] = (...a) => log.push([k, ...a]);
  for (const k of ['fillStyle', 'strokeStyle', 'lineWidth']) Object.defineProperty(ctx, k, { set: (v) => log.push(['=' + k, v]) });
  return { ctx, log };
}
export const NOISE_LATTICE = (valueNoise) => { const a = new Float64Array(41 * 41); for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) a[i * 41 + j] = valueNoise(i * 0.37 - 3.1, j * 0.53 - 2.2); return a; };
export const SWARM_CASES = {
  ref512: { n: 40, bounds: { x0: 0, x1: 512, y0: 0, y1: 512 }, seed: 91, opt: {} },
  tight: { n: 24, bounds: { x0: -40, x1: 160, y0: 10, y1: 210 }, seed: 5, opt: { radius: [6, 12], flockCoherence: 0.4 } },
};

// ── 蝴蝶群（life/butterfly-flock.js，原版 src/butterflyflock.js）──────
export const heightLattice = (f) => {
  const b = f.bounds, out = [];
  for (let x = b.x0 - 1; x <= b.x1 + 1; x += 0.37) for (let z = b.z0 - 1; z <= b.z1 + 1; z += 0.41) out.push(f.heightAt(x, z));
  return new Float64Array(out);
};
export const flockKit = (THREE, f) => ({ geo: geometryDigest(f.mesh.geometry), mat: materialDigest(THREE, f.mesh.material), mesh: valueDigest(meshProps(f.mesh)), visible: f.group.visible });
export const flockField = (f) => ({ bounds: valueDigest(f.bounds), spots: valueDigest(f.spots), heights: valueDigest(heightLattice(f)) });
export const flockFrame = (f) => ({ flies: valueDigest(f.flies.map(flyState)), o: valueDigest(f.flies[0]?.o ?? null), mesh: inst(f.mesh), stats: f.stats, time: f.time });

/** 跑全部采样，返回 { key: { still, frame } }。 */
export async function sample() {
  const { loadThree, testWorld, blankWorld } = await import('./r57-build-helpers.mjs');
  const THREE = await loadThree();
  const { mesaWorld } = await import('./r58-motion-common.mjs');
  const { buildCellIndex } = await import('../src/core/spatial.js');
  const out = {};
  const mesa = await mesaWorld();
  const worlds = { test: testWorld(), mesa: mesa.world };

  // 1. 海鸥：栖位（静）→ 鸟群状态机（动）；第 300 帧换一次栖位（城镇重建路径）
  {
    const { Birds, ridgeGeometryFromWorld, findRoofPerches } = await import('../src/life/birds.js');
    for (const [name, w] of Object.entries(worlds)) {
      const idx = buildCellIndex(w.grid);
      const geo = ridgeGeometryFromWorld(w, { levelHeight: 0.5 });
      const water = { value: new THREE.Color('#8fd0d0') };
      const b = new Birds({ town: w, grid: w.grid, index: idx, levelHeight: 0.5, water, seed: 7 });
      const kit = birdsKitDigest(THREE, b);
      b.refresh(geo);
      const still = { kit, layout: birdsLayoutDigest(b, geo) };
      const pop0 = valueDigest(birdState(b));
      for (let f = 0; f < LIFE_FRAMES; f++) {
        if (f === 300) b.refresh(geo);
        b.update(dtAt(f));
      }
      out['birds.' + name] = { still, frame: { pop0, ...birdsFrame(b) } };
    }
    const w = worlds.test, idx = buildCellIndex(w.grid);
    const { pointInQuad } = await import('../src/core/spatial.js');
    const cellAt = (x, z) => { for (const c of idx.at(x, z)) if (pointInQuad(c.pts, x, z)) return c; return null; };
    const g2 = ridgeGeometryFromWorld(w, { levelHeight: 0.42, rise: 0.9 });
    out['birds.perches'] = { still: { ridge: geometryDigest(g2), perches: valueDigest(perchList(findRoofPerches(g2, { cellAt, isRoofCell: () => true, minY: 0.3, spacing: 0.2 }))) }, frame: null };
  }

  // 2. 原版海鸥：几何（静）→ 绕岛轨道 / 停栖切换（动）
  {
    const { createBirds } = await import('../src/life/birds-orbit.js');
    for (const [name, o] of Object.entries(orbitBirdCases(mesa.world, mesa.houses))) {
      const b = createBirds(o);
      const still = orbitBirdsKit(THREE, b);
      b.update(0, 0);
      const pose0 = { perched: inst(b.meshes.perchedBody), flying: inst(b.meshes.flyingBody) };
      let t = 0;
      for (let f = 0; f < 900; f++) { t += DT; b.update(DT, t); }
      out['birdsOrbit.' + name] = { still, frame: { pose0, perched: inst(b.meshes.perchedBody), flying: inst(b.meshes.flyingBody) } };
      b.dispose();
    }
  }

  // 3. 原版蝴蝶：落点候选与首批落点（静）→ 松绕 / 换点 / 世界漂移（动）
  {
    const { createButterflies } = await import('../src/life/butterflies-orbit.js');
    for (const [name, o] of Object.entries(orbitButterflyCases(mesa.world, mesa.houses))) {
      const b = createButterflies(o);
      const still = { ...orbitButterflyKit(THREE, b), spots0: valueDigest(b.stats()) };
      let t = 0;
      for (let f = 0; f < LIFE_FRAMES; f++) { t += DT; b.update(DT, t); }
      out['butterfliesOrbit.' + name] = { still, frame: { stats: valueDigest(b.stats()), mesh: inst(b.mesh) } };
      b.dispose();
    }
  }

  // 4. 蝴蝶轨道（2D）：噪声场 / 常量 / 初始个体（静）→ 轨道推进 / 换点 / 绘制（动）
  {
    const { Butterfly, Swarm, BFLY, valueNoise } = await import('../src/life/butterfly-orbit.js');
    out['butterflyOrbit.field'] = { still: { bfly: valueDigest(BFLY), noise: valueDigest(NOISE_LATTICE(valueNoise)) }, frame: null };
    for (const [name, c] of Object.entries(SWARM_CASES)) {
      const sw = new Swarm(c.n, c.bounds, seeded(c.seed), c.opt);
      const still = { list: valueDigest(sw.list.map(flyState)), o: valueDigest(sw.list[0].o) };
      const coh = [];
      for (let f = 0; f < LIFE_FRAMES; f++) { sw.update(dtAt(f)); if (f % 60 === 59) coh.push(sw.coherence(), sw.driftCoherence()); }
      const { ctx, log } = fakeCtx();
      sw.draw(ctx, 0.6);
      out['butterflyOrbit.' + name] = { still, frame: { list: valueDigest(sw.list.map(flyState)), coh: valueDigest(coh), draw: valueDigest(log), t: sw.t } };
    }
    const r = seeded(33), one = new Butterfly(12, -7, r, { size: 1.5 });
    const s0 = valueDigest(flyState(one));
    let t = 0;
    for (let f = 0; f < 240; f++) { t += DT; one.update(DT, t, { x0: -30, x1: 30, y0: -30, y1: 30 }); }
    const { ctx, log } = fakeCtx(); one.draw(ctx);
    out['butterflyOrbit.single'] = { still: { s0 }, frame: { s: valueDigest(flyState(one)), draw: valueDigest(log) } };
  }

  // 5. 蝴蝶群（3D）：范围 / 悬停高度场 / 落点（静）→ Butterfly 群推进（动）；第 200 帧空岛 refresh（提前返回），第 300 帧同岛 refresh
  {
    const { ButterflyFlock, BFLY3D } = await import('../src/life/butterfly-flock.js');
    const blank = blankWorld();
    for (const [name, w, opt] of [['test', worlds.test, { levelHeight: 0.5 }], ['mesa', worlds.mesa, { levelHeight: 0.42, count: 12, seed: 5, visible: false }]]) {
      const idx = buildCellIndex(w.grid);
      const f = new ButterflyFlock(opt);
      const kit = flockKit(THREE, f);
      f.update(DT);   // 还没 refresh：空群，什么都不做
      const empty = [f.mesh.count, f.time];
      f.refresh(w, w.grid, idx);
      const still = { kit, field: flockField(f), bfly3d: valueDigest(BFLY3D) };
      const flies0 = valueDigest(f.flies.map(flyState));
      for (let i = 0; i < LIFE_FRAMES; i++) {
        if (i === 200) f.refresh(blank, blank.grid, buildCellIndex(blank.grid));
        if (i === 300) f.refresh(w, w.grid, idx);
        f.update(dtAt(i));
      }
      out['butterflyFlock.' + name] = { still, frame: { empty, flies0, ...flockFrame(f) } };
      f.dispose();
    }
  }
  return out;
}
