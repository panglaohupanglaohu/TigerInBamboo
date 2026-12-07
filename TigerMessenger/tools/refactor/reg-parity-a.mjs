// 原版当裁判 · 补缺口对拍 组 A（P3：只到 L3 的 17 个能力补 ④「与原版行为对拍 / 差异登记」）：
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-a.mjs            写 catalog/parity/<capId>.json
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-a.mjs --stdout   只打印摘要（不写文件）
// 每个能力：能力登记（REACodeRefactoring/src/capabilities/*.js）里 match/run/显示层真正调用的重构函数
//   + 原版 REACode 里实现同一行为的函数，同一份确定性输入两边各跑一遍，逐项量。
//   全部相等且无登记差异 → equivalent；有不等 → 每一处都要在 diffs 里写清（实测值或读码可指认的规则差），
//   不等却没登记 = 抛错。R 新增、原版没有的世界适配 / 选址登记为 kind:'scope'（原版无此代码，如实写明不可对拍的范围）。
// 画布类函数用记录型 2D ctx 桩（记下每次方法调用与属性赋值，数字取 4 位），两边比调用日志条数与 sha1。
// 原版 REACode 只读 import，不改。原版没有对应实现的能力不写文件，列在 GAPS 里如实保留缺口。
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TM = path.resolve(HERE, '../..');
const ROOT = path.resolve(TM, '..');
const ORIG = 'townscaper-web/REACode', LIB = 'townscaper-web/REACodeRefactoring';
const PARITY_DIR = 'TigerMessenger/src/scene-authoring/catalog/parity';
const GENERATOR = 'TigerMessenger/tools/refactor/reg-parity-a.mjs';
const THREE_URL = pathToFileURL(path.join(TM, 'vendor/three.module.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(THREE_URL)},shortCircuit:true};return n(s,c);}`));
const load = async (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);

const sha = (s) => createHash('sha1').update(typeof s === 'string' ? s : Buffer.from(s.buffer ?? s)).digest('hex').slice(0, 16);
const TIMING = new Set(['ms', 'totalMs', 'tookMs']);
/** 可比较的纯数据：数字取 6 位、typed array / Map / Set 展开、函数与计时字段丢掉、带 __tag 的桩对象换成标签。 */
function norm(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? +v.toFixed(6) : String(v);
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
  if (v.__tag) return v.__tag;
  if (ArrayBuffer.isView(v)) return Array.from(v, norm);
  if (v instanceof Map) return [...v].map(([k, x]) => [norm(k), norm(x)]);
  if (v instanceof Set) return [...v].map(norm);
  if (Array.isArray(v)) return v.map(norm);
  const o = {};
  for (const k of Object.keys(v)) { if (TIMING.has(k)) continue; const x = norm(v[k]); if (x !== undefined) o[k] = x; }
  return o;
}
const js = (v) => JSON.stringify(norm(v));
/** 小值原样记，大值记 {sha1, bytes}（两边同口径）。 */
const summ = (v) => { const s = js(v); return s === undefined ? null : s.length <= 240 ? JSON.parse(s) : { sha1: sha(s), bytes: s.length }; };
const metric = (id, name, original, refactored, equal) => ({ id, name, original, refactored, equal });
const cmp = (id, name, o, r) => metric(id, name, summ(o), summ(r), js(o) === js(r));
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 记录型 2D ctx 桩：方法调用与属性赋值都进日志；渐变 / pattern 返回带标签对象；image data 全零。 */
function recCtx(W = 512, H = 512, tag = 'ctx') {
  const log = [], images = [];
  let gid = 0;
  const f = (v) => (typeof v === 'number' ? +v.toFixed(4) : v && typeof v === 'object' ? (v.__tag || (ArrayBuffer.isView(v) ? 'typed' : 'obj')) : typeof v === 'function' ? 'fn' : v);
  const state = { canvas: { width: W, height: H }, globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, fillStyle: '#000000', strokeStyle: '#000000',
    font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter', filter: 'none', shadowBlur: 0, shadowColor: 'rgba(0, 0, 0, 0)',
    shadowOffsetX: 0, shadowOffsetY: 0, imageSmoothingEnabled: true, lineDashOffset: 0, miterLimit: 10 };
  const mkImg = (w, h) => { const img = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; images.push(img); return img; };
  const grad = (k) => (...a) => { const t = `${k}#${gid++}`; log.push([k, ...a.map(f)]); return { __tag: t, addColorStop: (o, c) => log.push([t + '.addColorStop', f(o), c]) }; };
  const special = {
    createLinearGradient: grad('createLinearGradient'), createRadialGradient: grad('createRadialGradient'), createConicGradient: grad('createConicGradient'),
    createPattern: (...a) => { log.push(['createPattern', ...a.map(f)]); return { __tag: 'pattern#' + gid++ }; },
    createImageData: (w, h) => { log.push(['createImageData', f(w.width ?? w), f(h)]); return mkImg(w.width ?? w, h); },
    getImageData: (x, y, w, h) => { log.push(['getImageData', x, y, w, h]); return mkImg(w, h); },
    putImageData: (img, x, y) => { log.push(['putImageData', img.width, img.height, f(x), f(y), sha(img.data)]); },
    measureText: (s) => ({ width: String(s).length * 6 }),
    getLineDash: () => [], isPointInPath: () => false,
  };
  return new Proxy({}, {
    get(_, k) {
      if (k === '__log') return log; if (k === '__images') return images; if (k === '__tag') return tag;
      if (typeof k === 'symbol' || k === 'then' || k === 'toJSON') return undefined;
      if (k in special) return special[k]; if (k in state) return state[k];
      return (...a) => { log.push([k, ...a.map(f)]); };
    },
    set(_, k, v) { state[k] = v; log.push(['=' + String(k), f(v)]); return true; },
  });
}
const logSig = (ctx) => ({ calls: ctx.__log.length, sha1: sha(JSON.stringify(ctx.__log)) });
/** 同一段画法在两边各用一个新 ctx 跑，比调用日志。 */
function cmpDraw(id, name, draw, O, R, W, H) {
  const a = recCtx(W, H), b = recCtx(W, H);
  const ra = draw(O, a), rb = draw(R, b);
  const o = { log: logSig(a), ret: summ(ra) }, r = { log: logSig(b), ret: summ(rb) };
  return metric(id, name, o, r, js(a.__log) === js(b.__log) && js(ra) === js(rb));
}
/** 桩 canvas：getContext 返回记录 ctx（同一张 canvas 同一个 ctx）。 */
function stubCanvas(tag, W = 32, H = 32) { let ctx = null; return { __tag: tag, width: W, height: H, getContext() { return (ctx ||= recCtx(this.width, this.height, tag + '.ctx')); } }; }

// ─────────────────────────────────────────────────────────── 共享测试岛（与 REACodeRefactoring/tests/r57-build-helpers.mjs testWorld 同口径）
async function worldKit() {
  const { buildQuadGrid, buildSquareGrid } = await load(`${LIB}/src/core/grid.js`);
  const { decorateCells, buildCellIndex } = await load(`${LIB}/src/core/spatial.js`);
  const { World } = await load(`${LIB}/src/core/world.js`);
  const { generateTerrain } = await load(`${LIB}/src/terrain/generate.js`);
  const { runPlan, getCapability } = await load(`${LIB}/src/capabilities/registry.js`);
  /** 能力的全部匹配行（不重叠格）一次 runPlan 执行：让外挑类能力在测试岛上多造几栋样本。 */
  const applyAll = (w, id) => { const used = new Set(); const targets = getCapability(id).match(w).filter((r) => r.cells.every((c) => !used.has(c)) && (r.cells.forEach((c) => used.add(c)), true)); runPlan(w, [{ id, targets }]); return targets.length; };
  const testWorld = () => {
    const grid = decorateCells(buildQuadGrid({ radius: 28, hexSize: 1 }));
    const w = new World(grid);
    generateTerrain(w, { seed: 3 });
    let b = 0;
    for (const c of grid.cells) { const t = w.top(c); if (t >= 1 && t <= 2 && c.id % 37 === 0 && b < 25) { w.setSolid(c, t + 1, true); w.setSolid(c, t + 2, true); w.color[c.id] = c.id % 6; b++; } }
    return w;
  };
  const squareWorld = (radius = 5) => new World(decorateCells(buildSquareGrid({ radius, cellSize: 1 })));
  return { testWorld, squareWorld, buildCellIndex, runPlan, applyAll, World };
}
const TEST_WORLD = 'REACodeRefactoring 测试岛：decorateCells(buildQuadGrid({radius:28,hexSize:1})) + generateTerrain seed 3 + 25 根 id%37 的楼各加 2 层（与 tests/r57-build-helpers.mjs testWorld 同口径）';

// ─────────────────────────────────────────────────────────── build.tower-crown
async function parityTowerCrown() {
  const O = await load(`${ORIG}/src/towercrown.js`), R = await load(`${LIB}/src/build/tower-crown.js`);
  const { towerTops } = await load(`${LIB}/src/capabilities/r61.js`);
  const { testWorld } = await worldKit();
  const w = testWorld(), tops = towerTops(w);
  // 显示层 r61-layers towercrown：shaft = MEASURED.shaftW × (2·格半径 / 100)；格半径 = 格心到角点平均距离
  const rOf = (c) => c.pts.reduce((s, p) => s + Math.hypot(p.x - c.cx, p.z - c.cz), 0) / c.pts.length;
  const ks = [1, ...tops.slice(0, 6).map((id) => (2 * rOf(w.grid.cells[id])) / 100)];
  const prof = (M) => ks.map((k) => { const shaft = M.MEASURED.shaftW * k, p = M.crownProfile(shaft), topW = shaft + 2 * p.at(-1).dw; return { p, m: M.merlons(topW, M.MEASURED.merlonPitch * k, M.MEASURED.merlonH * k) }; });
  const wires = (M) => [M.wirePoints(), M.wirePoints(150, 8, { droop: 3, sway: 0.02, phase: 1, t: 0.4 }), M.wirePoints(220, 16, { droop: 0, sway: 0.021, t: 2 })];
  const metrics = [
    cmp('measured', 'MEASURED 塔冠常数', O.MEASURED, R.MEASURED),
    cmp('clamp-lerp', 'clamp / lerp', [O.clamp(5, 0, 3), O.clamp(-1, 0, 3), O.lerp(2, 6, 0.25)], [R.clamp(5, 0, 3), R.clamp(-1, 0, 3), R.lerp(2, 6, 0.25)]),
    cmp('profile-merlons', `crownProfile + merlons（显示层口径，k = 1 与测试岛 ${ks.length - 1} 个塔顶格）`, prof(O), prof(R)),
    cmp('wire-points', 'wirePoints 三组参数', wires(O), wires(R)),
    cmpDraw('draw-default', 'drawTower(ctx, {}) 调用日志', (M, c) => M.drawTower(c, {}), O, R),
    cmpDraw('draw-variant', 'drawTower(ctx, {x:200,y:420,shaftW:85,shaftH:240,wireT:0.5,seed:9}) 调用日志', (M, c) => M.drawTower(c, { x: 200, y: 420, shaftW: 85, shaftH: 240, wireT: 0.5, seed: 9 }), O, R),
  ];
  return {
    original: [`${ORIG}/src/towercrown.js`],
    refactored: [`${LIB}/src/build/tower-crown.js`, `${LIB}/src/capabilities/r61.js`, `${LIB}/src/capabilities/r61-layers.js`],
    inputs: { world: TEST_WORLD, towerTops: tops.length, scales: ks.map((k) => +k.toFixed(6)), draw: '记录型 2D ctx 桩 512²' },
    metrics,
    diffs: [{ kind: 'scope', id: 'tower-tops', original: '原版只有 2D 画法（towercrownlab 里手放一根塔），没有在岛上选塔的代码', refactored: `r61.js towerTops(w, minTop=4)：top ≥ 4、顶是建筑、高于全部边邻格；测试岛上命中 ${tops.length} 格`, note: '选址是 R 新增的世界适配，原版无同一行为可对拍；剖面 / 垛口 / 垂线 / 画法与原版逐项相等' }],
    basis: '原版 towercrown.js 与重构 build/tower-crown.js 在同一组塔宽（含显示层按格半径换算的尺度）、垂线参数和画布调用上逐项实跑；R 只多了 r61 的选塔规则。',
  };
}

// ─────────────────────────────────────────────────────────── build.lighthouse-site
async function parityLighthouse() {
  const O = await load(`${ORIG}/src/lighthouse.js`), R = await load(`${LIB}/src/build/lighthouse-tower.js`);
  const { lighthouseSite } = await load(`${LIB}/src/capabilities/r61.js`);
  const { testWorld } = await worldKit();
  const site = lighthouseSite(testWorld());
  const metrics = [
    cmp('lh', 'LH 灯塔常数（4 节、灯室 1.57×、配色）', O.LH, R.LH),
    cmpDraw('draw-lighthouse', 'drawLighthouse(ctx,{x:256,y:470,s:35}) 调用日志', (M, c) => M.drawLighthouse(c, { x: 256, y: 470, s: 35 }), O, R),
    cmpDraw('draw-lighthouse-var', 'drawLighthouse(ctx,{x:120,y:400,s:22,segs:3,h:180}) 调用日志', (M, c) => M.drawLighthouse(c, { x: 120, y: 400, s: 22, segs: 3, h: 180 }), O, R),
    cmpDraw('draw-house', 'drawHouse(ctx,{x:330,y:470}) + drawHouse(ctx,{x:60,y:470,w:70,h:50,d:0.4}) 调用日志', (M, c) => { M.drawHouse(c, { x: 330, y: 470 }); M.drawHouse(c, { x: 60, y: 470, w: 70, h: 50, d: 0.4 }); }, O, R),
  ];
  return {
    original: [`${ORIG}/src/lighthouse.js`],
    refactored: [`${LIB}/src/build/lighthouse-tower.js`, `${LIB}/src/capabilities/r61.js`, `${LIB}/src/capabilities/r61-layers.js`],
    inputs: { world: TEST_WORLD, site, draw: '记录型 2D ctx 桩 512²' },
    metrics,
    diffs: [{ kind: 'scope', id: 'lighthouse-site', original: '原版 lighthouse.js 只有画法；选址只在 REACode/STUDY-INDEX.md 第 51.3 节写成文字（「岸线格 ∧ top≥3 里 top 最大者，同分时取距水面最近的」，落点 src/landmark.js 未写出）', refactored: `r61.js lighthouseSite(w, minTop=3)：岸线格 ∧ top≥3 里 top 最大，同分取离陆地质心最远；测试岛选中格 ${site}`, note: '选址无原版代码可跑，只能读文字对照：同分规则用「离陆地质心最远」近似「距水面最近」，二者口径不同，如实登记；LH 常数与 2D 画法与原版逐项相等。3D 显示层（圆柱四节 + 灯室 + 锥顶）是 R 新增，只取 LH 常数' }],
    basis: '原版 lighthouse.js 与重构 build/lighthouse-tower.js 在同一组参数的画布调用上实跑逐项相等；岛上选址是 R 新增（原版只有文字规则），按规则差登记。',
  };
}

// ─────────────────────────────────────────────────────────── build.loop-support
async function parityLoopSupport() {
  const O = await load(`${ORIG}/src/looptown.js`), R = await load(`${LIB}/src/build/loop-support.js`);
  const { townView } = await load(`${LIB}/src/capabilities/r58-c2.js`);
  const { buildQuadGrid: origQuad } = await load(`${ORIG}/src/quadgrid.js`);
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const { testWorld } = await worldKit();
  const og = origQuad({ radius: 8, hexSize: 1, seed: 99 });
  const metrics = [];
  for (const level of [2, 3, 4]) metrics.push(cmp('audit-l' + level, `audit({grid: 原版 quadgrid r8 seed99, level:${level}})`, O.audit({ grid: og, level }), R.audit({ grid: og, level })));
  for (const gap of [false, true]) {
    const o = O.makeDemoTown(og, { gap, level: 3 }), r = R.makeDemoTown(og, { gap, level: 3 });
    metrics.push(cmp('demo-' + (gap ? 'open' : 'closed'), `makeDemoTown gap=${gap}：ring + solid`, { ring: o.ring, solid: o.town.solid }, { ring: r.ring, solid: r.town.solid }));
    metrics.push(cmp('enclosed-' + (gap ? 'open' : 'closed'), `findEnclosed gap=${gap} level 3`, O.findEnclosed(o.town, og, 3), R.findEnclosed(r.town, og, 3)));
  }
  // 能力口径：analyse(townView(w), w.grid, {loopRule:true, maxLevel:11, withMembers:true})；同一 townView 喂给原版 analyse
  const rg = buildQuadGrid({ radius: 8, seed: 99 });
  const worlds = [['test-island', testWorld()], ['ring-closed', R.makeDemoTown(rg, { gap: false, level: 3 }).town], ['ring-open', R.makeDemoTown(rg, { gap: true, level: 3 }).town]];
  const strip = (res) => ({ ...res, floating: res.floating.map(({ members, feet, lowest, cyclic, grounded, ...f }) => f) });
  let extra = 0;
  for (const [name, w] of worlds) {
    const view = townView(w);
    for (const loopRule of [true, false]) {
      const o = O.analyse(view, w.grid, { loopRule, maxLevel: 11 });
      const r = R.analyse(view, w.grid, { loopRule, maxLevel: 11, withMembers: true });
      extra += r.floating.length;
      metrics.push(cmp(`analyse-${name}-${loopRule ? 'rule' : 'norule'}`, `analyse(townView(${name}), {loopRule:${loopRule}, maxLevel:11})（R 的 withMembers 附加字段去掉后比）`, o, strip(r)));
      metrics.push(cmp(`analyse-${name}-${loopRule ? 'rule' : 'norule'}-default`, `同上，R withMembers 关（默认）直接比`, o, R.analyse(view, w.grid, { loopRule, maxLevel: 11 })));
    }
  }
  return {
    original: [`${ORIG}/src/looptown.js`, `${ORIG}/src/quadgrid.js`],
    refactored: [`${LIB}/src/build/loop-support.js`, `${LIB}/src/capabilities/r58-c2.js`],
    inputs: { grid: '原版 quadgrid.buildQuadGrid({radius:8,hexSize:1,seed:99})（原版实验页口径）', worlds: worlds.map(([n]) => n), world: TEST_WORLD, ringWorlds: 'R makeDemoTown(R buildQuadGrid({radius:8,seed:99}), {gap, level:3}).town', timingStripped: [...TIMING] },
    metrics,
    diffs: [
      { kind: 'scope', id: 'with-members', original: 'analyse 的 floating[] 每项只有 {cells, hollow, loops}', refactored: `withMembers:true 时每项再带 members / feet / lowest / cyclic（能力落腿用）；本次三个世界共 ${extra} 个悬空块带了附加字段`, note: '附加字段只在能力调用时打开，默认关与原版逐字段相同（-default 指标）；feet/lowest/cyclic 是原版函数内部已算出、未导出的中间量' },
      { kind: 'scope', id: 'world-adapter', original: '原版 Town 容器（town.js）', refactored: 'R World + r58-c2.js townView(w)（top/bottom/isSolid 走 ops.js）', note: '同一 townView 喂两边 analyse，输出相等；适配层本身是 R 新增' },
    ],
    basis: '原版 looptown.js 与重构 build/loop-support.js：audit / makeDemoTown / findEnclosed 在原版 quadgrid 上逐值相等；能力口径 analyse(townView) 在测试岛和闭环 / 开环世界上去掉附加字段后逐值相等。',
  };
}

// ─────────────────────────────────────────────────────────── build.candles
async function parityCandles() {
  const O = await load(`${ORIG}/src/candleprops.js`), R = await load(`${LIB}/src/life/candle-props.js`);
  const { testWorld } = await worldKit();
  const w = testWorld();
  const spots = R.candleSpotsFromWorld(w, { levelHeight: 0.5, count: R.MEASURED.count });
  const xz = spots.map((s) => [s.x, s.z]);
  const tex = (M, ctx) => { const [c] = M.makeCandles({ spots: [[32, 150]], scale: 3, seed: 23 }); c.x = 32; c.tilt = 0; M.paintCandle(ctx, c, { t: 0, scale: 3 }); return c; };
  const metrics = [
    cmp('measured', 'MEASURED 蜡烛常数', O.MEASURED, R.MEASURED),
    cmp('make-texture', 'makeCandles({spots:[[32,150]],scale:3,seed:23})（显示层贴图口径）', O.makeCandles({ spots: [[32, 150]], scale: 3, seed: 23 }), R.makeCandles({ spots: [[32, 150]], scale: 3, seed: 23 })),
    cmp('make-world', `makeCandles({spots: 测试岛 ${xz.length} 个落点 [x,z], seed:23})（显示层取倾角 / 相位口径）`, O.makeCandles({ spots: xz, seed: 23 }), R.makeCandles({ spots: xz, seed: 23 })),
    cmpDraw('paint-texture', 'paintCandle 贴图（64×160，t 0，scale 3，显示层口径）调用日志', tex, O, R, 64, 160),
    cmpDraw('paint-list', 'paintCandles(11 根, t 0.7, scale 1.5) 调用日志', (M, c) => M.paintCandles(c, M.makeCandles({ spots: Array.from({ length: 11 }, (_, i) => [40 + i * 38, 300 + (i % 3) * 20]), scale: 1.5, seed: 5 }), { t: 0.7, scale: 1.5 }), O, R),
    cmpDraw('paint-wrong', 'paintCandle 反测错法（ghostBase:false, haloMode:alpha, flatFlame, flameScale[1.4,0.7]）调用日志', (M, c) => { const [k] = M.makeCandles({ spots: [[100, 200]], scale: 2 }); M.paintCandle(c, k, { t: 1.3, scale: 2, ghostBase: false, haloMode: 'alpha', flatFlame: true, flameScale: [1.4, 0.7] }); }, O, R),
  ];
  return {
    original: [`${ORIG}/src/candleprops.js`],
    refactored: [`${LIB}/src/life/candle-props.js`, `${LIB}/src/capabilities/r57-build.js`, `${LIB}/src/capabilities/r57-build-layers.js`],
    inputs: { world: TEST_WORLD, spots: spots.length, seed: 23, draw: '记录型 2D ctx 桩' },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-spots', original: '原版落点由 lab 手给屏幕坐标', refactored: `candleSpotsFromWorld：lcg(23) 从顶为建筑的格里无放回抽 ${R.MEASURED.count} 个；测试岛抽到 ${spots.length} 个`, note: '抽样是 R 新增的世界适配；抽到的落点再喂两边 makeCandles，结果相等' }],
    basis: '原版 candleprops.js 与重构 life/candle-props.js：常数、makeCandles（贴图口径与测试岛落点）与 paintCandle / paintCandles 的画布调用逐项相等；只有岛上落点抽样是 R 新增。',
  };
}

// ─────────────────────────────────────────────────────────── build.italian-wires
async function parityWires() {
  const O = await load(`${ORIG}/src/italianwires.js`), R = await load(`${LIB}/src/life/italian-wires.js`);
  const { testWorld } = await worldKit();
  const spans = R.worldWireSpans(testWorld(), { levelHeight: 0.5 });
  const M0 = O.MEASURED, local = (M) => M.makeSpan({ a: [0, 0], b: [M.MEASURED.spanPx, 0], sagRatio: M.MEASURED.sagRatio, strands: M.MEASURED.strands, sep: [M.MEASURED.sep0, M.MEASURED.sep1] });
  // 每一跨：R 输出的 sag/span 与股数 vs 原版 makeSpan 在同一局部跨（wireSpan3D 的口径）上的 sag/span 与股数
  const per = (src) => spans.map((sp) => src === 'o'
    ? { sagRatio: local(O).sag / local(O).span, strands: local(O).lines.length, pts: local(O).lines.map((L) => L.pts.length) }
    : { sagRatio: sp.sag / sp.span, strands: sp.strands.length, pts: sp.strands.map((s) => s.length) });
  const metrics = [
    cmp('measured', 'MEASURED 电线常数', O.MEASURED, R.MEASURED),
    cmp('rgb-css', 'rgbCss', [O.rgbCss([10, 20, 30]), O.rgbCss([1, 2, 3, 0.5])], [R.rgbCss([10, 20, 30]), R.rgbCss([1, 2, 3, 0.5])]),
    cmp('strand', 'strand 三组参数（含函数 offset）', [O.strand({ a: [0, 0], b: [100, 10], sag: 4 }), O.strand({ a: [10, 50], b: [200, 20], sag: 2, offset: 3, n: 12 }), O.strand({ a: [0, 0], b: [80, 0], offset: (t) => 2 + 2 * t })],
      [R.strand({ a: [0, 0], b: [100, 10], sag: 4 }), R.strand({ a: [10, 50], b: [200, 20], sag: 2, offset: 3, n: 12 }), R.strand({ a: [0, 0], b: [80, 0], offset: (t) => 2 + 2 * t })]),
    cmp('span-local', 'makeSpan 局部跨（wireSpan3D 口径：[0,0]→[spanPx,0] + MEASURED 参数）', local(O), local(R)),
    cmp('span-vars', 'makeSpan 其它参数（默认 / 单股 / 斜跨无牌）', [O.makeSpan({ a: [0, 0], b: [120, 30] }), O.makeSpan({ a: [5, 5], b: [60, 5], strands: 1 }), O.makeSpan({ a: [0, 40], b: [150, 0], sep: [1, 6], tag: false })],
      [R.makeSpan({ a: [0, 0], b: [120, 30] }), R.makeSpan({ a: [5, 5], b: [60, 5], strands: 1 }), R.makeSpan({ a: [0, 40], b: [150, 0], sep: [1, 6], tag: false })]),
    cmpDraw('paint-span', 'paintSpan 两跨（scale 1 / 2.5）调用日志', (M, c) => { M.paintSpan(c, M.makeSpan({ a: [40, 120], b: [300, 140] })); M.paintSpan(c, M.makeSpan({ a: [20, 300], b: [420, 260] }), { scale: 2.5 }); }, O, R),
    cmp('world-spans', `测试岛 ${spans.length} 跨：sag/span、股数、每股点数（R 世界跨 vs 原版同一局部跨）`, per('o'), per('r')),
  ];
  return {
    original: [`${ORIG}/src/italianwires.js`],
    refactored: [`${LIB}/src/life/italian-wires.js`, `${LIB}/src/core/wire-route.js`, `${LIB}/src/capabilities/r57-build.js`, `${LIB}/src/capabilities/r57-build-layers.js`],
    inputs: { world: TEST_WORLD, spans: spans.length, sagRatio: M0.sagRatio, draw: '记录型 2D ctx 桩 512²' },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-route', original: '原版跨的两端由 lab 手给屏幕点', refactored: `worldWireSpans → core/wire-route.js planWire 在 top≥3 建筑格之间找跨，wireSpan3D 把局部跨按 span/spanPx 缩放到 3D；测试岛 ${spans.length} 跨`, note: '找跨与 3D 映射是 R 新增；每跨的下垂比 / 股数 / 点数与原版 makeSpan 同口径相等' }],
    basis: '原版 italianwires.js 与重构 life/italian-wires.js：常数、strand / makeSpan / paintSpan 逐项相等；测试岛每一跨的下垂比、股数与原版局部跨一致；跨的选取是 R 新增。',
  };
}

// ─────────────────────────────────────────────────────────── build.lightcap
async function parityLightcap() {
  const O = await load(`${ORIG}/src/lightcap.js`), R = await load(`${LIB}/src/build/light-cap.js`);
  const { testWorld, squareWorld } = await worldKit();
  const metrics = [
    cmp('measured', 'MEASURED + ISO', [O.MEASURED, O.ISO], [R.MEASURED, R.ISO]),
    cmp('cap-plan', 'capPlan × {lantern, turret, roof} × W {88, 40, 0.8}', ['lantern', 'turret', 'roof'].flatMap((k) => [88, 40, 0.8].map((W) => O.capPlan(k, W))), ['lantern', 'turret', 'roof'].flatMap((k) => [88, 40, 0.8].map((W) => R.capPlan(k, W)))),
  ];
  const grid = (M) => { const out = []; for (let s = -1; s <= 9; s++) for (const wet of [false, true]) for (const requireWater of [true, false]) out.push(M.capFor({ stories: s, waterAdjacent: wet }, { requireWater })); return out; };
  metrics.push(cmp('cap-for', 'capFor：stories −1…9 × 临水 × requireWater', grid(O), grid(R)));
  // 测试岛：R worldColumnStore 的整岛列表同时喂两边 resolveCaps（waterAround = 列的临水标记）
  const w = testWorld(), store = R.worldColumnStore(w);
  for (const requireWater of [true, false]) {
    const opts = { requireWater, waterAround: (k) => store.get(k).waterAdjacent };
    metrics.push(cmp('island-caps-' + (requireWater ? 'wet' : 'any'), `测试岛 ${store.size} 根孤柱 resolveCaps（requireWater ${requireWater}）`, O.resolveCaps(store, opts), R.resolveCaps(store, opts)));
    const fromOrig = [...O.resolveCaps(store, opts).caps].filter(([, k]) => k === 'lantern' || k === 'turret').map(([k, kind]) => ({ cell: store.get(k).cell, kind, stories: store.get(k).stories, top: store.get(k).top }));
    metrics.push(cmp('world-caps-' + (requireWater ? 'wet' : 'any'), 'worldCaps 输出 vs 原版 resolveCaps 同一 store 过滤 lantern/turret', fromOrig, R.worldCaps(w, { requireWater })));
  }
  // 方格世界：格 id ↔ 'x,z' 一一对应，edgeNeighbors = 4 邻，能直接把 worldOnEdit 与原版 onEdit 放同一口径
  const sq = squareWorld(5), rnd = mulberry32(11);
  for (const c of sq.cells) { const h = rnd() < 0.35 ? 1 + Math.floor(rnd() * 7) : 0; for (let lv = 1; lv <= h; lv++) sq.setSolid(c, lv, true, { rock: lv === 1 }); }
  const sqStore = R.worldColumnStore(sq), xz = (c) => `${Math.round(c.cx)},${Math.round(c.cz)}`;
  const xzStore = new Map([...sqStore].map(([k, v]) => [xz(sq.cells[+k]), v]));
  const edits = sq.cells.filter((c, i) => i % 7 === 0).map((c) => c.id);
  const oe = edits.map((id) => { const r = O.onEdit(xzStore, xz(sq.cells[id]), { waterAround: (k) => xzStore.get(k).waterAdjacent }); return { touched: [...r.touched].sort(), caps: [...r.caps].sort() }; });
  const re = edits.map((id) => { const r = R.worldOnEdit(sq, id); return { touched: r.touched.map((t) => xz(sq.cells[t])).sort(), caps: [...r.caps].map(([k, v]) => [xz(sq.cells[+k]), v]).sort() }; });
  const inStore = (list, edit) => list.map((e, i) => ({ ...e, touched: e.touched.filter((k) => k === xz(sq.cells[edits[i]]) || xzStore.has(k)) }));
  metrics.push(cmp('onedit-caps', `方格世界 ${edits.length} 次编辑：重解出的顶冠（键换成 x,z）`, oe.map((e) => e.caps), re.map((e) => e.caps)));
  metrics.push(cmp('onedit-touched-columns', '同上：touched 里属于柱表的格', inStore(oe).map((e) => e.touched), inStore(re).map((e) => e.touched)));
  metrics.push(cmp('onedit-touched-raw', '同上：touched 原样（含不是柱的邻格）', oe.map((e) => e.touched), re.map((e) => e.touched)));
  metrics.push(cmpDraw('draw-column', 'drawColumn lantern 6 层 / turret 4 层 / roof 2 层 / capAt 错法 调用日志', (M, c) => {
    const cam = { p: 88, pt: (u, v) => [120 + u * 88, 460 + v * 20] };
    M.drawColumn(c, cam, 0, 0, { stories: 6, kind: 'lantern' }); M.drawColumn(c, cam, 1.5, 0, { stories: 4, kind: 'turret' });
    M.drawColumn(c, cam, 3, 0, { stories: 2, kind: 'roof' }); M.drawColumn(c, cam, 4, 0.5, { stories: 5, kind: 'lantern', capAt: 3, noCollar: true });
  }, O, R));
  const rawDiff = metrics.find((m) => m.id === 'onedit-touched-raw');
  return {
    original: [`${ORIG}/src/lightcap.js`],
    refactored: [`${LIB}/src/build/light-cap.js`, `${LIB}/src/capabilities/r57-build.js`, `${LIB}/src/capabilities/r57-build-layers.js`],
    inputs: { world: TEST_WORLD, islandColumns: store.size, squareWorld: 'R buildSquareGrid({radius:5}) + mulberry32(11) 随机柱（35% 的格 1–7 层，第 1 层岩石）', edits: edits.length },
    metrics,
    diffs: [
      { kind: 'scope', id: 'world-store', original: "原版柱表 Map<'x,z', {stories}> 由 lab 手搭，临水由 waterAround 回调给", refactored: 'worldColumnStore：只收「顶是建筑且高于全部邻格」的孤柱，键 = 格 id，临水 = 任一邻格空 / 出界，stories = top − ground', note: '世界适配是 R 新增；同一 store 喂两边 resolveCaps 结果相等' },
      ...(rawDiff.equal ? [] : [{ kind: 'rule', id: 'onedit-touched-raw', original: "onEdit：touched = 被改格 + 4 邻里在柱表中的格（解析 'x,z' 键）", refactored: 'worldOnEdit：touched = 被改格 + 全部 edgeNeighbors（含不是柱的格、不按柱表过滤），只在重解时按柱表过滤', note: '实测：方格世界上重解出的顶冠与「touched 里属于柱表的格」两边相等；只是 R 的 touched 列表多报了非柱邻格（不影响结果，影响「脏传播只碰 O(1) 柱」的计数口径）' }]),
    ],
    basis: '原版 lightcap.js 与重构 build/light-cap.js：常数、capPlan、capFor、resolveCaps（测试岛整岛柱表）与 drawColumn 逐项相等；方格世界上 worldOnEdit 与原版 onEdit 重解结果相等，touched 列表口径差已登记。',
  };
}

// ─────────────────────────────────────────────────────────── build.stilts
async function parityStilts() {
  const O = await load(`${ORIG}/src/stilts.js`), R = await load(`${LIB}/src/build/stilts.js`);
  const { cellPitch } = await load(`${LIB}/src/build/backyard.js`);
  const { testWorld, applyAll } = await worldKit();
  const w = testWorld(), applied = applyAll(w, 'build.stilts');
  const pitch = cellPitch(w), st = R.worldStilts(w, { levelHeight: 0.5, pitch });
  const legW = pitch * (R.MEASURED.legW / 88);
  const fromOrig = st.map((s) => O.postsForFootprint({ x0: -pitch / 2, x1: pitch / 2, floorY: -s.floorY, waterY: -s.waterY, legW, span: 4 }).map((p) => ({ w: p.w, len: p.len, gradient: p.gradient, refl: p.refl })));
  const fromR = st.map((s) => s.posts.map((p) => ({ w: p.w, len: p.len, gradient: p.gradient, refl: p.refl })));
  const post = (M) => M.makePost({ x: 120, floorY: 200, waterY: 268 });
  const metrics = [
    cmp('measured', 'MEASURED + HOLIDAY', [O.MEASURED, O.HOLIDAY], [R.MEASURED, R.HOLIDAY]),
    cmp('leg-shade', 'legShade t = 0…1（11 点）+ rgbCss', [...Array(11)].map((_, i) => O.legShade(i / 10)).concat([O.rgbCss([1, 2, 3])]), [...Array(11)].map((_, i) => R.legShade(i / 10)).concat([R.rgbCss([1, 2, 3])])),
    cmp('make-post', 'makePost 两组', [post(O), O.makePost({ x: 30, floorY: 50, waterY: 140, w: 6, scale: 2 })], [post(R), R.makePost({ x: 30, floorY: 50, waterY: 140, w: 6, scale: 2 })]),
    cmp('reflection', 'reflectionRamp', [O.reflectionRamp([60, 50, 40], [100, 140, 145]), O.reflectionRamp([200, 90, 80], [90, 130, 150], 9)], [R.reflectionRamp([60, 50, 40], [100, 140, 145]), R.reflectionRamp([200, 90, 80], [90, 130, 150], 9)]),
    cmp('posts-footprint', 'postsForFootprint 三组', [O.postsForFootprint({ x0: 0, x1: 200, floorY: 100, waterY: 180 }), O.postsForFootprint({ x0: -40, x1: 40, floorY: 10, waterY: 60, legW: 4, span: 2 }), O.postsForFootprint({ x0: 0, x1: 30, floorY: 0, waterY: 5 })],
      [R.postsForFootprint({ x0: 0, x1: 200, floorY: 100, waterY: 180 }), R.postsForFootprint({ x0: -40, x1: 40, floorY: 10, waterY: 60, legW: 4, span: 2 }), R.postsForFootprint({ x0: 0, x1: 30, floorY: 0, waterY: 5 })]),
    cmp('ghost-alpha', 'ghostFill / ghostEdge / solveAlpha / footprintFloorY', [O.ghostFill(), O.ghostEdge(0.4), O.solveAlpha([180, 190, 200], [100, 140, 145]), O.footprintFloorY({ cx: 100, cy: 80, d: 30 })], [R.ghostFill(), R.ghostEdge(0.4), R.solveAlpha([180, 190, 200], [100, 140, 145]), R.footprintFloorY({ cx: 100, cy: 80, d: 30 })]),
    cmpDraw('paint', 'paintWater(seed 7) + paintPost + paintIsoBox 调用日志', (M, c) => { M.paintWater(c, 240, 160, 90, 7); M.paintPost(c, M.makePost({ x: 120, floorY: 60, waterY: 120 })); M.paintIsoBox(c, { cx: 120, cy: 50, w: 60, d: 30, h: 40, top: '#eee', left: '#ccc', right: '#aaa', alpha: 0.5 }); }, O, R, 240, 160),
    cmp('world-posts', `测试岛跑 build.stilts 后 ${st.length} 栋水上楼：每栋柱（w/len/gradient/refl）vs 原版 postsForFootprint 同参数`, fromOrig, fromR),
  ];
  return {
    original: [`${ORIG}/src/stilts.js`],
    refactored: [`${LIB}/src/build/stilts.js`, `${LIB}/src/capabilities/r57-build.js`, `${LIB}/src/capabilities/r57-build-layers.js`],
    inputs: { world: TEST_WORLD + '，再把 build.stilts 的全部匹配行（格不重叠）作 targets 一次 runPlan（外挑到水上）', appliedRows: applied, stilts: st.length, pitch: +pitch.toFixed(6), footprint: 'x0=−pitch/2, x1=pitch/2, floorY=−floorY, waterY=−waterY, legW=pitch·legW/88, span 4（worldStilts 的换算）' },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-stilts', original: '原版高脚柱的楼底 / 水面高度由 lab 手给', refactored: 'worldStilts（顶段建筑、往下第一层实心 solidBelow 为 0 → 水上，R58 改成按实心支撑面）+ stiltOverhangs（把高楼外挑到水格）', note: `选楼与外挑是 R 新增；测试岛跑能力后 ${st.length} 栋水上楼的柱子与原版 postsForFootprint 同参数输出相等` }],
    basis: '原版 stilts.js 与重构 build/stilts.js：常数、柱 / 反光 / 幽灵块函数与三段画法逐项相等；测试岛跑能力后每栋水上楼的柱列与原版同参数输出相等；选楼与外挑是 R 新增。',
  };
}

// ─────────────────────────────────────────────────────────── build.timberframe
async function parityTimber() {
  const O = await load(`${ORIG}/src/timberframe.js`), R = await load(`${LIB}/src/build/timber-frame.js`);
  const { cellPitch } = await load(`${LIB}/src/build/backyard.js`);
  const { testWorld, applyAll } = await worldKit();
  const w = testWorld(), applied = applyAll(w, 'build.timberframe');
  const pitch = cellPitch(w), frames = R.worldFrames(w, { levelHeight: 0.5, pitch });
  const metrics = [
    cmp('ratio-stage', 'RATIO + STAGE', [O.RATIO, O.STAGE], [R.RATIO, R.STAGE]),
    cmp('build-frame', 'buildFrame span {1, 185, 0.9, 2.5}', [1, 185, 0.9, 2.5].map(O.buildFrame), [1, 185, 0.9, 2.5].map(R.buildFrame)),
    cmp('verify', 'verify(185) / verify(100)', [O.verify(185), O.verify(100)], [R.verify(185), R.verify(100)]),
    cmpDraw('draw-stages', 'drawFrame stage 0…4 调用日志', (M, c) => { const f = M.buildFrame(185); for (let s = 0; s <= 4; s++) M.drawFrame(c, f, 60 + s * 90, 400, { stage: s }); M.drawFrame(c, M.buildFrame(90), 300, 200, { stage: 4, color: '#111', wall: '#3a6', roof: '#a33' }); }, O, R),
    cmp('world-frames', `测试岛跑 build.timberframe 后 ${frames.length} 架：buildFrame(pitch) 结果`, frames.map(() => O.buildFrame(pitch)), frames.map((f) => f.frame)),
    cmp('layer-frames', '显示层口径 pitch·0.9', O.buildFrame(pitch * 0.9), R.worldFrames(w, { levelHeight: 0.5, pitch: pitch * 0.9 })[0]?.frame ?? null),
  ];
  return {
    original: [`${ORIG}/src/timberframe.js`],
    refactored: [`${LIB}/src/build/timber-frame.js`, `${LIB}/src/capabilities/r57-build.js`, `${LIB}/src/capabilities/r57-build-layers.js`],
    inputs: { world: TEST_WORLD + '，再把 build.timberframe 的全部匹配行（格不重叠）作 targets 一次 runPlan（外挑到陆地上空）', appliedRows: applied, frames: frames.length, pitch: +pitch.toFixed(6), draw: '记录型 2D ctx 桩 512²' },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-frames', original: '原版只有一架 lab 木构（span 手给）', refactored: 'worldFrames（顶段建筑、底下空当、支撑面为陆地 / 码头 / 矮楼）+ frameOverhangs（把高楼外挑到相邻低地上空）', note: `选楼与外挑是 R 新增；测试岛跑能力后 ${frames.length} 架的构件与原版 buildFrame(pitch) 相等` }],
    basis: '原版 timberframe.js 与重构 build/timber-frame.js：比例 / 阶段常数、buildFrame、verify 与各阶段画法逐项相等；测试岛每架木构与原版同跨度输出相等；选楼与外挑是 R 新增。',
  };
}

// ─────────────────────────────────────────────────────────── build.lsystem-dragon
async function parityDragon() {
  const O = await load(`${ORIG}/src/lsystem.js`), R = await load(`${LIB}/src/build/lsystem-dragon.js`);
  const { cellPitch } = await load(`${LIB}/src/build/backyard.js`);
  const { testWorld, buildCellIndex } = await worldKit();
  const w = testWorld(), index = buildCellIndex(w.grid), pitch = cellPitch(w);
  const metrics = [
    cmp('measured', 'MEASURED', O.MEASURED, R.MEASURED),
    cmp('dragon', 'dragon(order 1…6)', [1, 2, 3, 4, 5, 6].map(O.dragon), [1, 2, 3, 4, 5, 6].map(R.dragon)),
    cmp('stack-houses', 'stackHouses(dragon 2…6) + skip 3 / level 2', [2, 3, 4, 5, 6].map((k) => O.stackHouses(O.dragon(k))).concat([O.stackHouses(O.dragon(5), { skip: 3, level: 2 })]), [2, 3, 4, 5, 6].map((k) => R.stackHouses(R.dragon(k))).concat([R.stackHouses(R.dragon(5), { skip: 3, level: 2 })])),
    cmp('cam', 'makeCam p/depth 采样', (() => { const c = O.makeCam({ cx: 256, cy: 120 }); return [c.p(1, 2, 0.5), c.p(-3, 4, 2), c.depth(1, 2, 3)]; })(), (() => { const c = R.makeCam({ cx: 256, cy: 120 }); return [c.p(1, 2, 0.5), c.p(-3, 4, 2), c.depth(1, 2, 3)]; })()),
    cmpDraw('draw-town', 'drawTown(order 4) 调用日志', (M, c) => M.drawTown(c, M.makeCam({ cx: 256, cy: 140 }), M.stackHouses(M.dragon(4)), 16), O, R),
  ];
  // 能力口径：以 anchorsOf（每 41 格一个）为心，planDragonOnWorld 的曲线 / 梁 / 总房数 vs 原版 dragon + stackHouses
  const anchors = w.grid.cells.filter((c, i) => i % 41 === 0 && w.top(c) >= 1 && w.isRock(c, w.top(c)));
  const plans = anchors.map((a) => R.planDragonOnWorld(w, a, { order: 4, pitch, cellAt: (x, z) => index.cellAt(x, z) }));
  const town4 = O.stackHouses(O.dragon(4));
  metrics.push(cmp('world-curve', `测试岛 ${anchors.length} 个锚点：planDragonOnWorld 的 curve / beams / total`, plans.map(() => ({ curve: O.dragon(4), beams: town4.beams, total: town4.houses.length })), plans.map((p) => ({ curve: p.curve, beams: p.beams, total: p.total }))));
  const placed = plans.reduce((s, p) => s + p.houses.length, 0), total = plans.reduce((s, p) => s + p.total, 0);
  return {
    original: [`${ORIG}/src/lsystem.js`],
    refactored: [`${LIB}/src/build/lsystem-dragon.js`, `${LIB}/src/capabilities/r57-build.js`],
    inputs: { world: TEST_WORLD, anchors: anchors.length, order: 4, pitch: +pitch.toFixed(6), draw: '记录型 2D ctx 桩 512²' },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-placement', original: '原版把房子画在自己的等距格上，不落地图', refactored: `planDragonOnWorld：曲线按格距映射到岛上，丢掉落在非岩石 / 河道 / 已占 / top≥11 格的房；末端绿墙跟「实际落下的最后一栋」走。测试岛 ${anchors.length} 个锚点共落下 ${placed}/${total} 栋`, note: `落地过滤与末端改派是 R 新增（原版每栋都画）；曲线、梁、应有房数与原版相等` }],
    basis: '原版 lsystem.js 与重构 build/lsystem-dragon.js：龙曲线、叠房、相机与画法逐项相等；测试岛上每个锚点的曲线 / 梁 / 应有房数与原版一致，落地过滤是 R 新增。',
  };
}

// ─────────────────────────────────────────────────────────── build.buildanim
async function parityBuildAnim() {
  const O = await load(`${ORIG}/src/buildanim.js`), R = await load(`${LIB}/src/build/build-anim.js`);
  const { testWorld } = await worldKit();
  const { modules } = R.worldBuildModules(testWorld());
  const consts = (M) => ({ PASSES: M.PASSES, MEASURED: M.MEASURED, INTERIOR: M.INTERIOR, INTERIOR_DARK: M.INTERIOR_DARK, FOAM: M.FOAM, PALETTES: M.PALETTES, WEIGHT: M.WEIGHT });
  const play = (M, plan, opts, frames = 260) => { const st = M.createBuild(plan, opts), out = []; for (let i = 0; i < frames; i++) { const placed = M.stepBuild(st, 1 / 60); out.push([st.cursor, placed.length, M.passIndexOf(st), M.isOpenTop(st), M.foamVisible(st), M.areaPct(st)]); } return out; };
  const curves = (M, plan) => Object.entries(M.MEASURED).map(([k, m]) => [k, M.compareCurve(plan, m, 3), M.compareCurve(plan, m, 3, { baseline: 'equal' }), M.compareCurve(plan, m, 3, { baseline: 'linear' })]);
  const town = (M) => M.makeTown(7);
  const wmods = () => modules.map((m) => ({ ...m }));
  const metrics = [
    cmp('consts', 'PASSES / MEASURED / INTERIOR / FOAM / PALETTES / WEIGHT', consts(O), consts(R)),
    cmp('make-town', 'makeTown(7) / makeTown(3)', [O.makeTown(7), O.makeTown(3)], [R.makeTown(7), R.makeTown(3)]),
    cmp('plan-town', 'planBuild(makeTown(7).modules)', O.planBuild(town(O).modules), R.planBuild(town(R).modules)),
    cmp('calibrate', 'calibrate rebuild / drag × 3 s / 5 s', [3, 5].flatMap((d) => ['rebuild', 'drag'].map((m) => O.calibrate(O.planBuild(town(O).modules), d, m))), [3, 5].flatMap((d) => ['rebuild', 'drag'].map((m) => R.calibrate(R.planBuild(town(R).modules), d, m)))),
    cmp('play-town', 'createBuild(rebuild, 3 s) + stepBuild 260 帧：cursor / 本帧块数 / 趟 / 敞口 / 泡沫 / 面积%', play(O, O.planBuild(town(O).modules), { mode: 'rebuild', duration: 3 }), play(R, R.planBuild(town(R).modules), { mode: 'rebuild', duration: 3 })),
    cmp('curves', 'compareCurve 两条实测曲线 × baseline {pass, equal, linear}', curves(O, O.planBuild(town(O).modules)), curves(R, R.planBuild(town(R).modules))),
    cmp('curve-of', 'curveOf(plan, 3 s, 30)', O.curveOf(O.planBuild(town(O).modules), 3, 30), R.curveOf(R.planBuild(town(R).modules), 3, 30)),
    cmp('mix-palette', 'mixPalette terracotta→lilac / lilac→mint t {0, .3, .5, 1}', [0, 0.3, 0.5, 1].flatMap((t) => [O.mixPalette(O.PALETTES.terracotta, O.PALETTES.lilac, t), O.mixPalette(O.PALETTES.lilac, O.PALETTES.mint, t)]), [0, 0.3, 0.5, 1].flatMap((t) => [R.mixPalette(R.PALETTES.terracotta, R.PALETTES.lilac, t), R.mixPalette(R.PALETTES.lilac, R.PALETTES.mint, t)])),
    cmp('plan-world', `能力口径：测试岛 worldBuildModules ${modules.length} 块喂两边 planBuild`, O.planBuild(wmods()), R.planBuild(wmods())),
    cmp('play-world', '显示层口径：测试岛 plan 上 createBuild({mode:rebuild, duration:3}) + 260 帧', play(O, O.planBuild(wmods()), { mode: 'rebuild', duration: 3 }), play(R, R.planBuild(wmods()), { mode: 'rebuild', duration: 3 })),
  ];
  const frozen = [Object.isFrozen(O.planBuild(wmods())), Object.isFrozen(R.planBuild(wmods()))];
  metrics.push(metric('plan-frozen', 'planBuild 返回对象是否冻结', frozen[0], frozen[1], frozen[0] === frozen[1]));
  return {
    original: [`${ORIG}/src/buildanim.js`],
    refactored: [`${LIB}/src/build/build-anim.js`, `${LIB}/src/build/build-plan.js`, `${LIB}/src/build/build-grow.js`, `${LIB}/src/capabilities/r57-build.js`, `${LIB}/src/capabilities/r57-build-layers.js`],
    inputs: { world: TEST_WORLD, worldModules: modules.length, frames: '260 帧 × 1/60 s', towns: [7, 3] },
    metrics,
    diffs: [
      { kind: 'scope', id: 'world-modules', original: '原版模块来自 makeTown(seed) 的 10×10 合成小镇', refactored: `worldBuildModules：每块陆地一块底板、每个建筑体素一块墙、建筑列顶盖板 + 线脚、陆地朝水边一段泡沫；测试岛 ${modules.length} 块`, note: '世界拆模块是 R 新增；拆出的模块喂两边 planBuild / createBuild / stepBuild 结果逐帧相等' },
      ...(frozen[0] === frozen[1] ? [] : [{ kind: 'api', id: 'plan-frozen', original: 'planBuild 返回普通可变对象', refactored: 'planBuild 返回 Object.freeze 的对象（order 每项也冻结）', note: '数据逐值相等，只是 R 不许调用方改 plan；createBuild / stepBuild 只读 plan，所以逐帧结果相同' }]),
    ],
    basis: '原版 buildanim.js 与重构 build-anim.js（→ build-plan.js / build-grow.js）：常数、makeTown、planBuild、calibrate、逐帧生长、曲线对照与调色板混合逐项相等；测试岛拆出的模块喂两边结果相同；R 的 plan 冻结与世界拆模块已登记。',
  };
}

// ─────────────────────────────────────────────────────────── build.backyard
async function parityBackyard() {
  const O = await load(`${ORIG}/src/courtyard.js`), R = await load(`${LIB}/src/build/backyard.js`);
  const { testWorld, buildCellIndex } = await worldKit();
  const metrics = [cmp('consts', 'STAGES / YARD / RING_PTS', [O.STAGES, O.YARD, O.RING_PTS], [R.STAGES, R.YARD, R.RING_PTS])];
  const ring = (M) => [[64, 48, false], [64, 48, true], [40, 40, false]].map(([W, H, gap]) => { const e = M.exampleRing(W, H, { gap }); const solid = e.solid ?? e; const it = M.detectInterior(W, H, solid); return { e, it, depth: M.depthFromWalls(W, H, solid, it.interior ?? it) }; });
  metrics.push(cmp('example-ring', 'exampleRing 64×48 闭 / 开口、40×40 + detectInterior + depthFromWalls', ring(O), ring(R)));
  const PTS = [[0, 0], [14, 14], [7, 5.5], [24, 11], [26, 20], [5, 20], [20, 4.5], [4.5, 12], [12, 26], [30, 30], [19.5, 24]];
  metrics.push(cmp('point-in-ring', `pointInRing ${PTS.length} 点（默认 RING_PTS，内 / 外 / 贴边）`, PTS.map(([x, y]) => O.pointInRing(x, y)), PTS.map(([x, y]) => R.pointInRing(x, y))));
  const plans = (M) => [7, 11].flatMap((seed) => [[64, 48, false], [64, 48, true]].map(([W, H, gap]) => { const e = M.exampleRing(W, H, { gap }); return M.planBackyard(W, H, e.solid ?? e, { seed, pathWidth: 1, treeDensity: 0.55 }); }));
  metrics.push(cmp('plan-example', 'planBackyard on exampleRing × seed {7, 11} × 闭 / 开口', plans(O), plans(R)));
  // 能力口径：findWorldYards + enclosableYards(size 6) 的院子 → worldBackyard 栅格化 → planBackyard；同一张栅格喂原版
  const w = testWorld(), index = buildCellIndex(w.grid), pitch = R.cellPitch(w);
  const yards = [...R.findWorldYards(w).map((y) => ['closed', y.cells]), ...R.enclosableYards(w, { size: 6 }).slice(0, 40).map((y) => ['enclosable', y.cells])];
  const raster = (cells, by) => {
    const set = new Set(cells), step = by.step, solid = new Uint8Array(by.w * by.h).fill(1);
    for (let y = 0; y < by.h; y++) for (let x = 0; x < by.w; x++) { const c = index.cellAt(by.x0 + (x + 0.5) * step, by.z0 + (y + 0.5) * step); if (c && set.has(c.id) && x > 0 && y > 0 && x < by.w - 1 && y < by.h - 1) solid[y * by.w + x] = 0; }
    return solid;
  };
  const rows = yards.map(([kind, cells]) => { const by = R.worldBackyard(w, cells, { index, seed: 7, treeDensity: 0.55 }); return { kind, by, solid: raster(cells, by) }; });
  metrics.push(cmp('raster-sanity', '栅格重建自检：同一栅格再跑 R planBackyard 与 worldBackyard 内的 plan 相等', rows.map((r) => r.by.plan), rows.map((r) => R.planBackyard(r.by.w, r.by.h, r.solid, { seed: 7, pathWidth: 1, treeDensity: 0.55 }))));
  metrics.push(cmp('world-plans', `测试岛 ${rows.length} 个院子（已围 ${rows.filter((r) => r.kind === 'closed').length} + 可围 ${rows.filter((r) => r.kind === 'enclosable').length}）：原版 planBackyard vs worldBackyard.plan`, rows.map((r) => O.planBackyard(r.by.w, r.by.h, r.solid, { seed: 7, pathWidth: 1, treeDensity: 0.55 })), rows.map((r) => r.by.plan)));
  return {
    original: [`${ORIG}/src/courtyard.js`],
    refactored: [`${LIB}/src/build/backyard.js`, `${LIB}/src/capabilities/r57-build.js`, `${LIB}/src/capabilities/r57-build-layers.js`],
    inputs: { world: TEST_WORLD, yards: rows.length, pitch: +pitch.toFixed(6), raster: 'worldBackyard 的栅格（px 4，四周留 2 步、边框为墙）按同一公式重建后喂原版；自检指标确认重建栅格与 R 内部一致', planOpts: { seed: 7, pathWidth: 1, treeDensity: 0.55 } },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-yards', original: '原版院子是 lab 的像素环（exampleRing / 手画）', refactored: 'cellPitch / findWorldYards（铺地院 + 裸地院）/ worldBackyard（格 → 像素栅格 → 回世界点与小屋格）/ enclosableYards（补墙围院，R58）', note: `找院、栅格化、补墙是 R 新增；测试岛 ${rows.length} 个院子的栅格喂两边 planBackyard 结果相等` }],
    basis: '原版 courtyard.js 与重构 build/backyard.js：常数、示例环、内院检测、离墙距离与后院规划逐项相等；测试岛每个院子的栅格在两边规划结果相同；找院 / 围院是 R 新增。',
  };
}

// ─────────────────────────────────────────────────────────── build.mesh-merge
async function parityMeshMerge() {
  const O = await load(`${ORIG}/src/meshmerge.js`), R = await load(`${LIB}/src/core/meshmerge.js`);
  const THREE = await import('three');
  const { testWorld } = await worldKit();
  const mods = R.worldModules(testWorld(), { L: 0.5 });
  const geo = (g) => ({ position: g.attributes.position.array, normal: g.attributes.normal.array, uv: g.attributes.uv.array, index: g.index?.array ?? null });
  const mg = (M, opts) => M.mergeGeometries(mods, opts);
  const oMod = geo(O.moduleGeometry(THREE)), rMod = geo(R.moduleGeometry(THREE));
  const metrics = [
    cmp('measured', 'MEASURED', O.MEASURED, R.MEASURED),
    cmp('merge-world', `能力口径：测试岛 worldModules ${mods.length} 块 mergeGeometries（焊接）`, mg(O), mg(R)),
    cmp('merge-world-noweld', '同上 weld:false', mg(O, { weld: false }), mg(R, { weld: false })),
    cmp('merge-world-quant', '同上 quant 100（粗量化）', mg(O, { quant: 100 }), mg(R, { quant: 100 })),
    cmp('to-buffer', 'toBufferGeometry(merged) 属性数组', geo(O.toBufferGeometry(THREE, mg(O))), geo(R.toBufferGeometry(THREE, mg(R)))),
    cmp('town-layout', 'townLayout(30,30) / (5,4,1.2)', [O.townLayout(), O.townLayout(5, 4, 1.2)], [R.townLayout(), R.townLayout(5, 4, 1.2)]),
    metric('module-counts', 'moduleGeometry(THREE) 顶点数 / 三角数', { verts: oMod.position.length / 3, tris: (oMod.index?.length ?? oMod.position.length / 3) / 3 }, { verts: rMod.position.length / 3, tris: (rMod.index?.length ?? rMod.position.length / 3) / 3 }, (oMod.position.length === rMod.position.length) && ((oMod.index?.length ?? 0) === (rMod.index?.length ?? 0))),
    cmp('module-geometry', 'moduleGeometry(THREE) 属性数组', oMod, rMod),
  ];
  const md = metrics.find((m) => m.id === 'module-geometry'), mc = metrics.find((m) => m.id === 'module-counts');
  const diffs = [{ kind: 'scope', id: 'world-modules', original: '原版模块是 moduleGeometry 的盒子 + 双坡顶，按 townLayout 摆 30×30', refactored: 'worldModules：每个建筑体素一块（暴露侧面 / 顶 / 底按格多边形扇形三角化），wireSegments 画三角线框；expandTriangles / moduleArrays / fromBufferGeometry 为 R 新增工具', note: `世界拆模块是 R 新增；拆出的 ${mods.length} 块喂两边 mergeGeometries（焊接 / 不焊 / 粗量化）结果相等` }];
  if (!md.equal || !mc.equal) diffs.push({ kind: 'implementation', id: 'module-geometry', original: `moduleGeometry 内部用 mergeModule 拼 THREE.BoxGeometry + 两片屋顶：${mc.original.verts} 顶点 / ${mc.original.tris} 三角`, refactored: `moduleGeometry = toBufferGeometry(mergeGeometries([BoxGeometry, 屋顶].map(fromBufferGeometry)))：${mc.refactored.verts} 顶点 / ${mc.refactored.tris} 三角`, note: '两边同一盒子 + 同一双坡顶，R 改走本模块自己的 mergeGeometries（会焊接同位同法线同 UV 的点），所以顶点数 / 数组与原版 mergeModule 结果不同；能力与显示层不调用 moduleGeometry（走 worldModules），不影响上面的合并对拍' });
  return {
    original: [`${ORIG}/src/meshmerge.js`],
    refactored: [`${LIB}/src/core/meshmerge.js`, `${LIB}/src/capabilities/r57-grid.js`, `${LIB}/src/capabilities/r57-grid-layers.js`],
    inputs: { world: TEST_WORLD, modules: mods.length, L: 0.5, three: 'TigerMessenger/vendor/three.module.js' },
    metrics,
    diffs,
    basis: '原版 meshmerge.js 与重构 core/meshmerge.js：测试岛拆出的体素模块在两边 mergeGeometries（焊接 / 不焊 / 粗量化）与 toBufferGeometry 上逐值相等；moduleGeometry 的拼法差与世界拆模块已登记。',
  };
}

// ─────────────────────────────────────────────────────────── build.module-census
async function parityCensus() {
  const O = await load(`${ORIG}/src/modulecensus.js`), R = await load(`${LIB}/src/build/module-census.js`);
  const { testWorld, squareWorld } = await worldKit();
  const masks = [...Array(256).keys()];
  const orbits = (M) => { const r = M.maskOrbits(); return { ...r, orbits: [...r.orbits].sort((a, b) => a[0] - b[0]) }; };
  const towns = (M) => Object.entries(M.sampleTowns()).map(([k, t]) => [k, M.census(t)]);
  const rnd = mulberry32(5), rtowns = [...Array(12)].map((_, i) => { const n = 6 + i; const cells = []; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) if (rnd() < 0.55) cells.push([x, z]); return cells; });
  const mk = (cells) => new Map(cells.map(([x, z]) => [x + ',' + z, { stories: 1 }]));
  const metrics = [
    cmp('consts', 'RING / EDGE / N', [O.RING, O.EDGE, O.N], [R.RING, R.EDGE, R.N]),
    cmp('transform', 'transformMask 256 掩码 × D4 8 变换', masks.map((m) => O.D4.map((f) => O.transformMask(m, f))), masks.map((m) => R.D4.map((f) => R.transformMask(m, f)))),
    cmp('canon', 'canonMask 256', masks.map(O.canonMask), masks.map(R.canonMask)),
    cmp('orbits', 'maskOrbits（轨道表 / 按位数 / 总数）', orbits(O), orbits(R)),
    cmp('labels', 'maskLabel 256', masks.map(O.maskLabel), masks.map(R.maskLabel)),
    cmp('sample-towns', 'sampleTowns 六个小镇 census', towns(O), towns(R)),
    cmp('random-towns', '12 个 mulberry32(5) 随机城（6×6…17×17，55% 占格）census', rtowns.map((c) => O.census(mk(c))), rtowns.map((c) => R.census(mk(c)))),
  ];
  // 方格世界：censusWorld（格 id·64+层、edgeNeighbors 前 4 条）vs 原版 census 逐层（'x,z' 键）再合并
  const sq = squareWorld(6), r2 = mulberry32(17);
  for (const c of sq.cells) { const t = r2() < 0.6 ? 1 + Math.floor(r2() * 4) : 0; for (let lv = 1; lv <= t; lv++) sq.setSolid(c, lv, true, { rock: lv === 1 }); }
  const xz = (c) => `${Math.round(c.cx)},${Math.round(c.cz)}`;
  const byLevel = [];
  for (let lv = 1; lv <= 8; lv++) { const t = new Map(); for (const c of sq.cells) if (sq.isSolid(c, lv) && !sq.isRock(c, lv)) t.set(xz(c), { stories: 1 }); if (t.size) byLevel.push(O.census(t)); }
  const merged = (() => { const h = new Map(); for (const r of byLevel) for (const e of r.hist) h.set(e.mask, (h.get(e.mask) || 0) + e.n); return { pieces: byLevel.reduce((s, r) => s + r.pieces, 0), clusters: byLevel.reduce((s, r) => s + r.clusters, 0), pieceCases: h.size, biggest: Math.max(0, ...byLevel.map((r) => r.biggest)), hist: [...h].map(([mask, n]) => ({ mask, n, label: O.maskLabel(mask) })).sort((a, b) => a.mask - b.mask) }; })();
  const cw = R.censusWorld(sq);
  metrics.push(cmp('square-world', `方格世界（radius 6，mulberry32(17) 随机 1–4 层，岩石底层不计）：censusWorld vs 原版逐层 census 合并`, merged, { pieces: cw.pieces, clusters: cw.clusters, pieceCases: cw.pieceCases, biggest: cw.biggest, hist: [...cw.hist].sort((a, b) => a.mask - b.mask) }));
  const tw = R.censusWorld(testWorld());
  return {
    original: [`${ORIG}/src/modulecensus.js`],
    refactored: [`${LIB}/src/build/module-census.js`, `${LIB}/src/capabilities/r57-grid.js`, `${LIB}/src/capabilities/r57-grid-layers.js`],
    inputs: { masks: 256, randomTowns: '12 个，mulberry32(5)', squareWorld: 'R buildSquareGrid({radius:6})', world: TEST_WORLD, testIsland: { pieces: tw.pieces, pieceCases: tw.pieceCases, nonQuad: tw.nonQuad } },
    metrics,
    diffs: [{ kind: 'scope', id: 'census-world', original: "原版 census 只吃单层 Map<'x,z'>、水平 4 邻", refactored: `census 改走 censusGraph（节点 + 邻接回调）；censusWorld 把 World 每层每个建筑体素当一件（键 = 格 id·64 + 层，邻接 = edgeNeighbors 前 4 条，非四边格记 nonQuad），另给 pieceMask / fourNbrOrbits / gap。测试岛 ${tw.pieces} 件、${tw.pieceCases} 类、nonQuad ${tw.nonQuad}`, note: '方格世界上 censusWorld 与原版逐层 census 合并后逐项相等；不规则四边网格上的邻接口径（edgeNeighbors 顺序）原版没有，无法对拍' }],
    basis: '原版 modulecensus.js 与重构 build/module-census.js：D4 变换、规范形、轨道表、标签、样例小镇与随机城普查逐项相等；方格世界上 censusWorld 与原版逐层普查合并相等；不规则网格口径是 R 新增。',
  };
}

// ─────────────────────────────────────────────────────────── build.palette-author
async function parityPalette() {
  const O = await load(`${ORIG}/src/paletteauthor.js`), R = await load(`${LIB}/src/core/palette-author.js`);
  const { testWorld } = await worldKit();
  const shared = (M) => ({ corners: M.MEASURED.corners, jitter: M.MEASURED.jitter, bias: M.MEASURED.bias });
  const film = { jitter: R.MEASURED.jitterFilm, bias: R.MEASURED.biasFilm };
  const rasterO = (vol, opt) => { const c = recCtx(); O.rasterize(c, vol, opt); return c.__images[0].data; };
  const filmO = O.buildVolume({ ...film }), filmR = R.buildFilmVolume();
  const defO = O.buildVolume(), defR = R.buildVolume();
  const meanAbs = (a, b) => { let s = 0, n = 0; a.verts.forEach((v, i) => v.c.forEach((x, k) => { s += Math.abs(x - b.verts[i].c[k]); n++; })); return +(s / n).toFixed(3); };
  const metrics = [
    cmp('measured', 'MEASURED 共有键（corners / jitter / bias）', shared(O), shared(R)),
    cmp('bilinear', 'bilinear 9 点', [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => O.bilinear(O.MEASURED.corners, u, v))), [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => R.bilinear(R.MEASURED.corners, u, v)))),
    cmp('volume-default', 'buildVolume() 默认参数', defO, defR),
    cmp('volume-seeds', 'buildVolume seed {1, 9} × rows {6, 20} × cols {2, 4}', [1, 9].flatMap((seed) => [[6, 2], [20, 4]].map(([rows, cols]) => O.buildVolume({ seed, rows, cols }))), [1, 9].flatMap((seed) => [[6, 2], [20, 4]].map(([rows, cols]) => R.buildVolume({ seed, rows, cols })))),
    cmp('volume-film', '能力口径：原版 buildVolume({jitter: jitterFilm, bias: biasFilm}) vs R buildFilmVolume()', filmO, filmR),
    cmp('raster-default', '原版 rasterize(ctx 桩) 的 ImageData vs R rasterizeData（88×328，默认体积）', rasterO(defO, { w: 88, h: 328 }), R.rasterizeData(defR, { w: 88, h: 328 }).data),
    cmp('raster-film', '同上，片中体积 + 60×200 偏移 (10,20)', rasterO(filmO, { x: 10, y: 20, w: 60, h: 200 }), R.rasterizeData(filmR, { w: 60, h: 200 }).data),
    cmp('readout', 'truncReadout / byteFloat / rgbToHsl / hslToRgb / readChannels', [O.truncReadout(0.123456789), O.truncReadout(1 / 3, 3), O.byteFloat(200), O.rgbToHsl([200, 120, 40]), O.hslToRgb([0.3, 0.5, 0.4]), O.readChannels([200, 120, 40]), O.readChannels([200, 120, 40], 'hsl')],
      [R.truncReadout(0.123456789), R.truncReadout(1 / 3, 3), R.byteFloat(200), R.rgbToHsl([200, 120, 40]), R.hslToRgb([0.3, 0.5, 0.4]), R.readChannels([200, 120, 40]), R.readChannels([200, 120, 40], 'hsl')]),
  ];
  const lab = metric('lab-vs-capability', '原版 lab 默认体积 vs 能力实际体积（顶点颜色平均绝对差，0 = 相同）', 0, meanAbs(defO, filmR), meanAbs(defO, filmR) === 0);
  metrics.push(lab);
  const cols = R.worldVolumeColors(testWorld(), filmR);
  return {
    original: [`${ORIG}/src/paletteauthor.js`],
    refactored: [`${LIB}/src/core/palette-author.js`, `${LIB}/src/capabilities/r57-grid.js`, `${LIB}/src/capabilities/r57-grid-layers.js`],
    inputs: { film, rasterStub: '原版 rasterize 用记录 ctx 桩的 createImageData 收像素', world: TEST_WORLD, worldColors: cols.size },
    metrics,
    diffs: [
      { kind: 'parameter', id: 'lab-vs-capability', original: `lab 默认 buildVolume()：jitter ${JSON.stringify(O.MEASURED.jitter)}、bias ${JSON.stringify(O.MEASURED.bias)}`, refactored: `能力 / 显示层用 buildFilmVolume()：jitter ${JSON.stringify(R.MEASURED.jitterFilm)}、bias ${JSON.stringify(R.MEASURED.biasFilm)}（R 按 1712088611934371876 片中本体残差 σ 在种子 1…32 上数值标定）`, note: `参数不同导致顶点颜色平均差 ${lab.refactored}；同一组参数喂原版 buildVolume 与 R buildFilmVolume 逐值相等（volume-film）` },
      { kind: 'scope', id: 'world-colors', original: '原版体积只画成 lab 色带', refactored: `sampleVolume（重心插值取色）+ worldVolumeColors（格心横向位置 / 高度 → 体积坐标）；测试岛 ${cols.size} 格建筑顶取色；另有 stripStats 反测`, note: '体积取色落到岛上是 R 新增，原版无同一行为' },
      { kind: 'api', id: 'rasterize-split', original: 'rasterize(ctx, vol, rect) 直接在 ctx 上建 ImageData', refactored: '拆出纯函数 rasterizeData(vol, {w,h})，rasterize 改为调用它再 putImageData', note: '像素逐值相等（raster-*）；拆分只为 node 下可测' },
    ],
    basis: '原版 paletteauthor.js 与重构 core/palette-author.js：常数、双线性、体积构建（默认与片中参数）、光栅化像素与读数逐项相等；能力用片中重标的抖动 / 偏置（与 lab 默认不同）与岛上取色是登记差异。',
  };
}

// ─────────────────────────────────────────────────────────── build.texture-slots
async function parityTextureSlots() {
  const O = await load(`${ORIG}/src/textureslots.js`), R = await load(`${LIB}/src/core/texture-slots.js`);
  const { testWorld } = await worldKit();
  const keep = globalThis.document;
  globalThis.document = { createElement: (t) => (t === 'canvas' ? stubCanvas('sub') : {}) };
  try {
    const script = (TS, opts) => {
      const A = stubCanvas('atlasA', 256, 256), B = stubCanvas('atlasB', 256, 256), ctx = recCtx(64, 64, 'paint');
      const subs = [];
      const make = () => { const c = stubCanvas('sub#' + subs.length); subs.push(c); return c; };
      if (opts) opts.createCanvas = make; else globalThis.document = { createElement: () => make() };
      const ts = opts ? new TS(A, opts) : new TS(A);
      ts.buildGeometry();
      const steps = [];
      const pat = (slot, scale, atlas) => steps.push(['pattern', slot, scale, norm(atlas ? ts.pattern(ctx, slot, scale, atlas) : ts.pattern(ctx, slot, scale)), ts.patterns.size]);
      pat('stone', 1); pat('stone', 1); pat('plaster', 2); pat('roof', 1, B);
      steps.push(['setAtlas', ts.setAtlas(B, { dirty: ['stone', 'plaster'] }), ts.patterns.size]);
      pat('stone', 1); pat('glass', 0.5); pat('wood', 1); pat('grass', 2); pat('stone', 1, A); pat('wood', 1, A);
      steps.push(['ids', ts.idOf(A), ts.idOf(B), ts.idOf(null)]);
      steps.push(['setAtlas', ts.setAtlas(A), ts.stats]);
      return { steps, keys: [...ts.patterns.keys()], stats: ts.stats, paint: ctx.__log, subs: subs.map((s) => s.getContext().__log) };
    };
    const o = script(O.TextureSlots, null), r = script(R.TextureSlots, {});
    const rf = script(R.TextureSlots, { layout: R.FILM_ATLAS });
    const metrics = [
      cmp('slots-atlas', 'SLOTS + ATLAS 布局（256² / 32px / 8 列）', [O.SLOTS, O.ATLAS], [R.SLOTS, R.ATLAS]),
      cmp('swap-script', '换图集脚本：pattern 缓存（按图集身份分桶）/ setAtlas 版本号 / idOf / stats（geometryBuilds 恒 1）', { steps: o.steps, keys: o.keys, stats: o.stats }, { steps: r.steps, keys: r.keys, stats: r.stats }),
      cmp('swap-draws', '同上：createPattern 与每张子画布 drawImage 的调用日志', { paint: o.paint, subs: o.subs }, { paint: r.paint, subs: r.subs }),
      cmp('film-layout-draws', '能力口径：R 用 FILM_ATLAS 布局时的子画布 drawImage 调用日志 vs 原版 ATLAS', { paint: o.paint, subs: o.subs }, { paint: rf.paint, subs: rf.subs }),
    ];
    const film = metrics.at(-1);
    const ws = R.worldSlots(testWorld());
    return {
      original: [`${ORIG}/src/textureslots.js`],
      refactored: [`${LIB}/src/core/texture-slots.js`, `${LIB}/src/capabilities/r57-grid.js`, `${LIB}/src/capabilities/r57-grid-layers.js`],
      inputs: { canvas: '原版 document.createElement 与 R createCanvas 都指向同一种桩 canvas（getContext → 记录 ctx）；图集 A / B 为两张 256² 桩 canvas', world: TEST_WORLD, worldFaces: ws.faces.length },
      metrics,
      diffs: [
        ...(film.equal ? [] : [{ kind: 'parameter', id: 'film-layout-draws', original: `ATLAS：${O.ATLAS.size}² 图集、${O.ATLAS.cell}px 块、${O.ATLAS.cols} 列，六槽排在第 0 行`, refactored: `能力 / 显示层用 FILM_ATLAS：${R.FILM_ATLAS.size}² 图集、${R.FILM_ATLAS.cell} 纹素块、${R.FILM_ATLAS.cols} 列（wood / grass 换到第 1 行），按 1430227487376781317 片中编辑器窗口重标`, note: '同一换图集脚本在 FILM_ATLAS 下子画布取块坐标不同（实测调用日志不同）；缓存 / 版本号 / geometryBuilds 逻辑与原版相等' }]),
        { kind: 'unmeasured', id: 'atlas-pixels', original: 'makeAtlas 用 document canvas 的 2D API 画六槽（node 下没有真画布，取不到像素）', refactored: 'makeAtlasData 自带软件光栅（alpha 混合 fillRect / 线 / 椭圆 / 凸多边形），makeAtlas 只把像素 putImageData', note: '图集像素无法在 node 下拿原版跑出来对比，如实不量；槽位布局与换图集不变量已对拍' },
        { kind: 'scope', id: 'world-slots', original: '原版槽位只在 lab 的 2D 立面上铺 pattern', refactored: `worldSlots：按体素面（顶 / 侧、岩石 / 建筑、顶层 / 中间）选槽，slotUV 给 UV；测试岛 ${ws.faces.length} 个面`, note: '体素面选槽是 R 新增' },
      ],
      basis: '原版 textureslots.js 与重构 core/texture-slots.js：槽位与 ATLAS 布局、换图集脚本（缓存分桶、版本号、geometryBuilds）与子画布取块调用逐项相等；能力用片中 FILM_ATLAS 布局（实测取块坐标不同）、图集像素不可量、岛上选槽为 R 新增，逐条登记。',
    };
  } finally { if (keep === undefined) delete globalThis.document; else globalThis.document = keep; }
}

// ─────────────────────────────────────────────────────────── asset.uv-tight-pack
async function parityUvTightPack() {
  const { radialPack } = await load(`${ORIG}/engine/spritepack.js`);
  const { tightChartPack } = await load(`${LIB}/src/core/chart-tight-pack.js`);
  const { countChartOverlaps } = await load(`${LIB}/src/core/uv-charts.js`);
  const cell = 0.04, rnd = mulberry32(42);
  // 同一组轴对齐矩形片（单位：栅格格；每片两三角），原版按像素 = 格吃 {w,h}，R 按 UV = 格 × cell 吃三角
  const rects = [...Array(36)].map((_, i) => ({ id: i, w: 2 + Math.floor(rnd() * 13), h: 2 + Math.floor(rnd() * 9) }));
  let tid = 0;
  const charts = rects.map((r) => { const W = r.w * cell, H = r.h * cell, a = tid++, b = tid++; return { id: r.id, area: W * H, triangles: [a, b], uv: new Map([[a, [[0, 0], [W, 0], [W, H]]], [b, [[0, 0], [W, H], [0, H]]]]) }; });
  let size = 32, orig;
  while (!orig || orig.skipped) { size *= 2; orig = radialPack(rects, { size, gap: 1 }); }
  const tight = tightChartPack(charts, { cell, gap: 2 });
  // 原版输出换成与 tightChartPack 同口径：包围方框 side（不含 gap）、fill = 片面积和 / side²、最大片离方框中心 / side、两两最小间隔（格）
  const oBox = orig.placed.reduce((b, p) => [Math.min(b[0], p.x), Math.min(b[1], p.y), Math.max(b[2], p.x + p.w), Math.max(b[3], p.y + p.h)], [Infinity, Infinity, -Infinity, -Infinity]);
  const oSide = Math.max(oBox[2] - oBox[0], oBox[3] - oBox[1]), oUsed = orig.placed.reduce((s, p) => s + p.w * p.h, 0);
  const big = orig.placed[0], oOff = Math.hypot(big.x + big.w / 2 - (oBox[0] + oBox[2]) / 2, big.y + big.h / 2 - (oBox[1] + oBox[3]) / 2) / oSide;
  const rBox = tight.placements.map((p) => { const ts = tight._placedTris.filter((t) => t.chart === p.chart).flatMap((t) => t.t); return [Math.min(...ts.map((q) => q[0])), Math.min(...ts.map((q) => q[1])), Math.max(...ts.map((q) => q[0])), Math.max(...ts.map((q) => q[1]))].map((v) => v / cell); });
  const b = tight.bounds, rBig = rBox[0], rOff = Math.hypot((rBig[0] + rBig[2]) / 2 - (b.minX + b.maxX) / 2 / cell, (rBig[1] + rBig[3]) / 2 - (b.minY + b.maxY) / 2 / cell) / (b.side / cell);
  const gapOf = (boxes) => { let g = Infinity; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const A = boxes[i], B = boxes[j]; const dx = Math.max(A[0] - B[2], B[0] - A[2]), dy = Math.max(A[1] - B[3], B[1] - A[3]); g = Math.min(g, Math.max(dx, dy)); } return +g.toFixed(6); };
  const oBoxes = orig.placed.map((p) => [p.x, p.y, p.x + p.w, p.y + p.h]);
  const metrics = [
    metric('placed', '放进页的片数', orig.placed.length, tight.placements.length, orig.placed.length === tight.placements.length),
    metric('overlaps', '片间重叠数', 0 + oBoxes.reduce((n, A, i) => n + oBoxes.slice(i + 1).filter((B) => A[0] < B[2] && B[0] < A[2] && A[1] < B[3] && B[1] < A[3]).length, 0), countChartOverlaps(tight), true),
    metric('min-gap', '两两最小间隔（格）≥ 2', gapOf(oBoxes) >= 2, gapOf(rBox) >= 2 - 1e-9, (gapOf(oBoxes) >= 2) === (gapOf(rBox) >= 2 - 1e-9)),
    metric('fill', '填充率 = 片面积和 / 包围方框面积', +(oUsed / (oSide * oSide)).toFixed(4), +tight.fill.toFixed(4), false),
    metric('big-offset', '最大片中心离包围方框中心 / 方框边长', +oOff.toFixed(4), +rOff.toFixed(4), false),
  ];
  metrics[1].equal = metrics[1].original === metrics[1].refactored;
  metrics[3].equal = metrics[3].original === metrics[3].refactored;
  metrics[4].equal = metrics[4].original === metrics[4].refactored;
  return {
    original: [`${ORIG}/engine/spritepack.js`],
    refactored: [`${LIB}/src/core/chart-tight-pack.js`, `${LIB}/src/core/uv-charts.js`, `${LIB}/src/capabilities/r57-partial.js`],
    inputs: { charts: rects.length, generator: 'mulberry32(42)：w 2–14 × h 2–10 格的轴对齐矩形，每片两三角', cell, gaps: '原版 radialPack gap 1（两侧各膨胀 1 → 片间 2 格）↔ R tightChartPack gap 2（片间 ≥ 2 格）', origPageSize: size, origNote: '原版页边长取 64、128… 中第一个能放下全部片的', derived: '原版 placed 换算成与 R 相同口径的包围方框 / 填充率 / 中心偏移（R 用 _placedTris 与 bounds）' },
    metrics,
    diffs: [
      { kind: 'algorithm', id: 'fill', original: `radialPack：大→小，最大片放正中、其余沿阿基米德螺旋找空位；本组 fill ${metrics[3].original}`, refactored: `tightChartPack：最小外接矩形转正 + 保守栅格足迹 + bottom-left 首次适配，页宽试 3 档取最小方框；本组 fill ${metrics[3].refactored}`, note: 'R 文件头写明「不是原作算法，是补缺口的工程做法」：能力目标就是把原版径向摆放的低填充率（典型 0.28）提到 ≥ 0.5，填充率差是有意的' },
      { kind: 'algorithm', id: 'big-offset', original: `径向：最大片在页中心（偏移 ${metrics[4].original}）`, refactored: `左下优先：最大片在页角（偏移 ${metrics[4].refactored}）`, note: '原文要的「大片居中」在紧排里被放弃，换填充率；同一组片两边都 0 重叠、片间 ≥ 2 格' },
    ],
    basis: '原版 engine/spritepack.js radialPack 与重构 core/chart-tight-pack.js tightChartPack 在同一组 36 片矩形、同一片间空隙上实跑：两边都全部放下、0 重叠、间隔 ≥ 2 格；填充率与大片居中度是有意的算法差，实测值登记。',
  };
}

// ─────────────────────────────────────────────────────────── 注册表
const FILES = [
  { id: 'build.tower-crown', fn: parityTowerCrown, line: 'building' },
  { id: 'build.lighthouse-site', fn: parityLighthouse, line: 'building' },
  { id: 'build.loop-support', fn: parityLoopSupport, line: 'building' },
  { id: 'build.candles', fn: parityCandles, line: 'building' },
  { id: 'build.italian-wires', fn: parityWires, line: 'building' },
  { id: 'build.lightcap', fn: parityLightcap, line: 'building' },
  { id: 'build.stilts', fn: parityStilts, line: 'building' },
  { id: 'build.timberframe', fn: parityTimber, line: 'building' },
  { id: 'build.lsystem-dragon', fn: parityDragon, line: 'building' },
  { id: 'build.buildanim', fn: parityBuildAnim, line: 'building' },
  { id: 'build.backyard', fn: parityBackyard, line: 'building' },
  { id: 'build.mesh-merge', fn: parityMeshMerge, line: 'building' },
  { id: 'build.module-census', fn: parityCensus, line: 'building' },
  { id: 'build.palette-author', fn: parityPalette, line: 'building' },
  { id: 'build.texture-slots', fn: parityTextureSlots, line: 'building' },
  { id: 'asset.uv-tight-pack', fn: parityUvTightPack, line: 'terrain' },
];
// 原版无对应实现：不写 parity 文件，④ 如实保留缺口
export const GAPS = [
  { id: 'build.multitile-tower', reason: '能力 run 实际执行的是 build/multitile-wfc.js solveMultitile（多格 tile 拆部件、内部边私有配对的 3D WFC）+ multitileIntoWorldLocal 写回 World。登记的原版 src/voxelao.js 只有 buildVoxelAO（高度场顶点 AO），同轮的 src/multitile.js 只有手摆的一座塔（buildTower 固定 place 6 次）+ 矩形多格模块的占格 / carve 劈段 + 顶面 AO——它已由 R build/multitile-ao.js 移植并登记为另一个能力 build.multitile-ao，本能力的 match/run 不调用它；原版没有 WFC 求解器、不拆部件、无私有面标签（与 gap-parity 里 building.prefabs 的缺口同因）。没有同一行为的原版函数可对拍，如实留缺口。' },
];

export async function buildRegParityA({ now = new Date(), only = null } = {}) {
  const files = {}, errors = {}, generatedAt = now.toISOString();
  for (const { id, fn, line } of FILES) {
    if (only && !only.includes(id)) continue;
    let doc;
    try { doc = await fn(); } catch (e) { errors[id] = e.stack || String(e); continue; }
    const unequal = doc.metrics.filter((m) => !m.equal);
    if (!doc.metrics.length) { errors[id] = '没有任何实算指标'; continue; }
    const unregistered = unequal.filter((m) => !doc.diffs.some((d) => d.id === m.id));
    if (unregistered.length) { errors[id] = '登记外差异：' + unregistered.map((m) => m.id).join(','); continue; }
    const verdict = unequal.length || doc.diffs.length ? 'diff-registered' : 'equivalent';
    files[`${PARITY_DIR}/${id}.json`] = { capability: id, schemaVersion: 1, parityVersion: 1, generatedAt, generator: GENERATOR, line, sameCriteriaEqual: !unequal.length, verdict, ...doc };
  }
  return { files, gaps: GAPS, errors };
}
export const REG_PARITY_A_IDS = FILES.map((f) => f.id);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stdout = process.argv.includes('--stdout');
  const { files, gaps, errors } = await buildRegParityA();
  for (const [rel, doc] of Object.entries(files)) {
    const bad = doc.metrics.filter((m) => !m.equal).map((m) => m.id);
    if (stdout) { console.log(rel, '→', doc.verdict, `(${doc.metrics.length} metrics, ${doc.diffs.length} diffs${bad.length ? ', unequal: ' + bad.join(',') : ''})`); continue; }
    fs.mkdirSync(path.join(ROOT, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, rel), JSON.stringify(doc, null, 1) + '\n');
    console.log('wrote', rel, '→', doc.verdict);
  }
  for (const g of gaps) console.log('gap', g.id, '—', g.reason);
  for (const [id, e] of Object.entries(errors)) console.error('ERROR', id, e);
  if (Object.keys(errors).length) process.exitCode = 1;
}
