// 「先静后动」sphere 组采样：星球阶段时间线 / 防蘑菇松弛回放 / 小镇生长回放 / 构建线框转镜换岛。
// 只调公开 API（原文件导出名），固定种子 / 固定网格 / 固定步长；每个键分 still（dt=0 静态输出）与 motion（推进 N 帧后）两半。
// 金样由 tools/still-motion-golden-sphere.mjs 在拆分前生成，tests/still-motion-split-sphere.mjs 逐位比对。
import * as F from './fixtures/g2-build.mjs';   // 注册 three 解析
import { geometryDigest, valueDigest } from './still-motion-helpers.mjs';

export const THREE = await import('three');
export const STAGE_FRAMES = 151;          // t = i/30，i = 0..150 → 走完 0..5 全程
export const RELAX_FRAMES = 420;          // 60fps：t 每帧 +1/300，过 1.25 回卷一次
export const GROW_FRAME_MS = 1000 / 60;
export const REEL_FRAMES = 300;           // 30fps：10s
export const REEL_PLAY_FRAMES = 90;

/* ---------- 浏览器桩：document / window / rAF / performance.now，采样期间临时替换 ---------- */
export function browserStubs() {
  const saved = { document: globalThis.document, window: globalThis.window, raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame, now: Object.getOwnPropertyDescriptor(performance, 'now') };
  let now = 1000, id = 0;
  const queue = new Map(), labels = [];
  const el = () => { const e = { style: {}, children: [], appendChild(c) { this.children.push(c); }, remove() {}, addEventListener() {}, _html: '' }; Object.defineProperty(e, 'innerHTML', { get() { return this._html; }, set(v) { this._html = String(v); } }); return e; };
  globalThis.document = { createElement: () => { const e = el(); labels.push(e); return e; }, body: el(), getElementById: () => el() };
  globalThis.window = {};
  globalThis.requestAnimationFrame = (cb) => { queue.set(++id, cb); return id; };
  globalThis.cancelAnimationFrame = (k) => { queue.delete(k); };
  performance.now = () => now;
  return {
    labels,
    get now() { return now; },
    get pending() { return queue.size; },
    /** 推进一帧：时钟 +ms，按注册顺序跑完当前排队的回调（回调里新注册的留到下一帧）。 */
    frame(ms) { now += ms; const cbs = [...queue.values()]; queue.clear(); for (const cb of cbs) cb(now); },
    restore() {
      for (const [k, v] of [['document', saved.document], ['window', saved.window], ['requestAnimationFrame', saved.raf], ['cancelAnimationFrame', saved.caf]]) { if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
      delete performance.now;
      if (saved.now) Object.defineProperty(performance, 'now', saved.now);
    },
  };
}

/* ---------- ① 星球阶段时间线（sphere-stages）---------- */
export const STAGE_SPHERES = { s400: { n: 400, seed: 5, spacing: 12, relax: 10, history: true }, s900: { history: true } };
export const stagePrepDigest = (prep) => valueDigest(prep);
export function stageFramesDigest(frameAt) {
  const per = [];
  for (let i = 0; i < STAGE_FRAMES; i++) per.push(valueDigest(frameAt(i / 30)));
  return valueDigest(per);
}

/* ---------- ② 防蘑菇松弛（planet-relax-c08）---------- */
export const RELAX_PLANET = { sphere: { n: 300, spacing: 8, relax: 8 }, planet: { R: 3, L: .4 } };
export function atDigest(planet, at) {
  const maxH = Math.max(...planet.H), out = new Float64Array(planet.corners.length * (maxH + 1) * 3);
  let o = 0;
  for (let k = 0; k < planet.corners.length; k++) for (let l = 0; l <= maxH; l++) { const p = at(k, l); out[o++] = p[0]; out[o++] = p[1]; out[o++] = p[2]; }
  return valueDigest(out);
}
export function relaxFramesDigest(planet, frames, cellOutlineSegments) {
  return valueDigest(frames.map((f) => ({ iters: f.iters, solver: f.solver, ratio: f.ratio, report: valueDigest(f.report), at: atDigest(planet, f.at), outline: valueDigest(cellOutlineSegments(planet, f.at)), keys: Object.keys(f).join(',') })));
}
/** installRelaxAnim 在桩里跑 RELAX_FRAMES 帧：每帧记 api.current，末帧记陆地 / 线框几何与标签。 */
export function relaxAnimDigest(install, planet, query, { frames = RELAX_FRAMES, toggleAt = -1 } = {}) {
  const S = browserStubs();
  try {
    const demo = { planet, land: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), world: new THREE.Group() };
    const api = install({ THREE, demo, Q: new URLSearchParams(query) });
    const per = [valueDigest({ cur: api.current, playing: api.playing })];
    for (let i = 0; i < frames; i++) {
      if (i === toggleAt) api.playing = !api.playing;
      S.frame(1000 / 60);
      per.push(valueDigest({ cur: api.current, playing: api.playing }));
    }
    const outline = demo.world.children.find((o) => o.isLineSegments);
    return { frames: valueDigest(per), count: per.length, nFrames: api.frames.length, last: api.current, land: geometryDigest(demo.land.geometry), outline: geometryDigest(outline?.geometry), label: valueDigest(S.labels.map((l) => [l.style.cssText, l.innerHTML])), pending: S.pending, global: typeof window.planetRelaxAnim };
  } finally { S.restore(); }
}

/* ---------- ③ 小镇生长（town-growth）---------- */
export const GROW_CASES = { quad7: ['quad', 7], mixed7: ['mixed', 7], quad12345: ['quad', 12345] };
export const makeTownWorld = (kind) => { const w = new F.World(F.grid(kind)); w.palette = F.PALETTES.town; return w; };
export const worldBits = (w) => valueDigest({ solid: w.solid, rock: w.rock, color: w.color, river: w.river });
export function growthStillDigest(G, kind, seed) {
  const w = makeTownWorld(kind), steps = G.recordTownGrowth(w, seed, 0), inter = G.interleaveGrowth(steps);
  return { steps: valueDigest(steps), inter: valueDigest(inter), stats: valueDigest(G.growthStats(steps)), statsInter: valueDigest(G.growthStats(inter)), final: worldBits(w) };
}
export function growthReplayDigest(G, kind, seed) {
  const steps = G.recordTownGrowth(makeTownWorld(kind), seed, 0), inter = G.interleaveGrowth(steps);
  const per = [];
  for (const seq of [steps, inter]) {
    const w = makeTownWorld(kind); w.reset();
    let cur = 0;
    for (let n = 1; n <= seq.length + 3; n += 7) { per.push(G.replayTownGrowth(w, seq, n, cur)); cur = n; per.push(worldBits(w)); }
    per.push(G.replayTownGrowth(w, seq)); per.push(worldBits(w));
  }
  return valueDigest(per);
}
/** startGrowth 在桩里按 60fps 推进到长满：每帧记 cursor / progress，末尾测 seek / finish / solidAfter。 */
export function growthAnimDigest(G, kind, seed, interval = 120) {
  const S = browserStubs();
  try {
    const w = makeTownWorld(kind), log = [];
    const view = { distance: 10, pitch: .8, changed() { log.push('c' + w.version); }, frameTown() { log.push('f'); }, updateCamera() { log.push('u' + this.distance + ':' + this.pitch); } };
    const api = G.startGrowth({ world: w, view, seed, schemeIndex: 0, interval });
    const per = [valueDigest({ cursor: api.cursor, running: api.running, total: api.total, stats: api.stats })];
    let frames = 0;
    while (api.running && frames < 20000) { S.frame(GROW_FRAME_MS); frames++; per.push(api.cursor); }
    per.push(worldBits(w));
    api.seek(37); per.push(worldBits(w), api.cursor, api.running);
    api.play(); for (let i = 0; i < 30; i++) S.frame(GROW_FRAME_MS); per.push(api.cursor);
    api.pause(); per.push(api.running, S.pending);
    api.finish(); per.push(worldBits(w), api.cursor, api.progress);
    const solid = [0, 1, 10, 50, api.total, api.total + 5].map((n) => api.solidAfter(n, w.grid.cells));
    return { frames, perFrame: valueDigest(per), solid, steps: valueDigest(api.steps), stats: api.stats, view: valueDigest({ log, d: view.distance, p: view.pitch }), interval: api.interval };
  } finally { S.restore(); }
}

/* ---------- ④ 构建线框 → 着色 → 转镜 → 换岛（build-reel-c09）---------- */
export const REEL_GRID = 'quad';
export async function makeReelView() {
  const { WorldMesh } = await import('../src/world/worldmesh.js');
  const world = makeTownWorld(REEL_GRID), wm = new WorldMesh(world, { levelHeight: .5 });
  wm.bake = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#87ceeb');
  const mesh = new THREE.Mesh(wm.geometry, new THREE.MeshBasicMaterial()), water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
  water.visible = false;
  scene.add(mesh, water);
  const log = [];
  const view = {
    levelHeight: .5, scene, yaw: .6, pitch: .9, worldMesh: wm, dirty: false, mesh,
    changed() { this.dirty = true; log.push('c' + world.version); },
    render(x) { log.push('r' + x); if (wm.rebuild()) mesh.geometry = wm.geometry; },
    frameTown() { log.push('f' + world.version); },
    updateCamera() { log.push('u'); },
  };
  return { world, view, log, mesh, water };
}
export function reelState(reel, view, extra = {}) {
  const lines = reel.group.children[0], g = lines.geometry, pos = g.attributes.position;
  return valueDigest({ info: reel.info, buf: pos ? pos.array : null, range: [g.drawRange.start, g.drawRange.count], op: lines.material.opacity, vis: lines.visible, yaw: view.yaw, pitch: view.pitch, bg: view.scene.background?.getHexString(), kids: view.scene.children.map((o) => o.visible), ...extra });
}
/** 静态部分：每轮重建的岛（世界体素 + 网格）和笔画表，与时间无关。 */
export function reelRoundDigest(reel, world, view) {
  return { seed: reel.info.seed, round: reel.info.round, strokes: valueDigest(reel.strokes), segments: reel.info.segments, world: worldBits(world), version: world.version, mesh: geometryDigest(view.worldMesh.geometry) };
}
export const REEL_CASES = { cage: ['cage', {}], two: ['two', {}], reel: ['reel', {}], shortWire: ['two', { wire: 1.5, color: 2, orbit: .5 }] };
export async function reelDigest(attachBuildReel, preset, over) {
  const S = browserStubs();
  try {
    const { world, view, log } = await makeReelView();
    const reel = attachBuildReel(view, world, preset, over);
    const still = { r0: reelRoundDigest(reel, world, view), phases: valueDigest(reel.phases), roundLen: reel.roundLen, preset: valueDigest(reel.preset) };
    const per = [reelState(reel, view)];
    for (let i = 1; i <= REEL_FRAMES; i++) { reel.seek(i / 30); per.push(reelState(reel, view)); }
    const rounds = {};
    for (const [r, ph, q] of [[1, 'wire', .5], [1, 'color', .9], [2, 'hold', .3], [0, 'color', .2], [3, 'wire', .1]]) {
      reel.seek(reel.timeOf(r, ph, q));
      rounds[`${r}.${ph}.${q}`] = { state: reelState(reel, view), still: reelRoundDigest(reel, world, view) };
    }
    reel.seek(0);
    reel.play();
    const play = [];
    for (let i = 0; i < REEL_PLAY_FRAMES; i++) { S.frame(1000 / 30); play.push(reelState(reel, view)); }
    reel.pause();
    play.push(S.pending);
    let bad = null; try { reel.timeOf(0, 'nope'); } catch (e) { bad = e.constructor.name + ':' + e.message; }
    reel.dispose();
    const after = valueDigest({ kids: view.scene.children.map((o) => o.visible), n: view.scene.children.length, bg: view.scene.background.getHexString(), yaw: view.yaw, pitch: view.pitch, pending: S.pending });
    return { still, motion: { frames: valueDigest(per), rounds: valueDigest(rounds), play: valueDigest(play), after, bad, log: valueDigest(log) }, roundStill: Object.fromEntries(Object.entries(rounds).map(([k, v]) => [k, v.still])) };
  } finally { S.restore(); }
}
export async function meshEdgeDigest(meshEdgeSegments) {
  const { world, view } = await makeReelView();
  const { buildScene } = await import('../src/world/scenes.js');
  buildScene(world, 'fusion', 11); view.render(0);
  return { a35: valueDigest(meshEdgeSegments(view.worldMesh.geometry)), a20: valueDigest(meshEdgeSegments(view.worldMesh.geometry, 20)) };
}

/** 跑全部采样，返回 { key: digest }。 */
export async function sampleSphere() {
  const out = {};
  const PL = await import('../src/sphere/planet.js');

  const SS = await import('../src/sphere/sphere-stages.js');
  for (const [k, o] of Object.entries(STAGE_SPHERES)) {
    const sphere = PL.buildSphere(o), prep = SS.prepareStages(sphere);
    out['stages.' + k] = { still: { prep: stagePrepDigest(prep), stages: valueDigest(SS.STAGES) }, motion: { frames: stageFramesDigest((t) => SS.sphereStageFrame(sphere, prep, t)), clamp: valueDigest([-1, 7, 5].map((t) => SS.sphereStageFrame(sphere, prep, t))) } };
  }

  const PR = await import('../src/sphere/planet-relax-c08.js');
  const planet = PL.buildPlanet(PL.buildSphere(RELAX_PLANET.sphere), RELAX_PLANET.planet);
  out['relax.p300'] = {
    still: { steps: valueDigest(PR.RELAX_STEPS), spring: relaxFramesDigest(planet, PR.relaxFrames(planet), PR.cellOutlineSegments), shape: relaxFramesDigest(planet, PR.relaxFrames(planet, { finalSolver: 'shape', steps: [0, 2, 5, 9] }), PR.cellOutlineSegments), lift: valueDigest(PR.cellOutlineSegments(planet, PR.relaxFrames(planet, { steps: [3] })[0].at, { lift: .02 })) },
    motion: { play: relaxAnimDigest(PR.installRelaxAnim, planet, ''), shape: relaxAnimDigest(PR.installRelaxAnim, planet, 'solver=shape', { frames: 200 }), freeze: relaxAnimDigest(PR.installRelaxAnim, planet, 'relaxT=0.5', { frames: 120, toggleAt: 30 }) },
  };

  const G = await import('../src/world/town-growth.js');
  for (const [k, [kind, seed]] of Object.entries(GROW_CASES)) out['growth.' + k] = { still: growthStillDigest(G, kind, seed), motion: { replay: growthReplayDigest(G, kind, seed), anim: k === 'quad12345' ? null : growthAnimDigest(G, kind, seed, k === 'mixed7' ? 60 : 120) } };

  const R = await import('../src/world/build-reel-c09.js');
  out['reel.edges'] = { still: await meshEdgeDigest(R.meshEdgeSegments), presets: valueDigest(R.REEL_PRESETS) };
  for (const [k, [preset, over]] of Object.entries(REEL_CASES)) out['reel.' + k] = await reelDigest(R.attachBuildReel, preset, over);
  return out;
}
