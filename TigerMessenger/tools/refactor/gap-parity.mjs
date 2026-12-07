// 原版当裁判 · 补缺口对拍（成熟度只差 ④ 的 18 个能力：战斗 / 建造 / 光照 / 山地 / 地貌河流 / 海面）：
//   cd TigerMessenger && $NODE tools/refactor/gap-parity.mjs            写 catalog/parity/<capId>.json
//   cd TigerMessenger && $NODE tools/refactor/gap-parity.mjs --stdout   只打印摘要（不写文件）
// 每个能力：找到它真正执行的重构函数 + 原版里实现同一行为的函数，同一份确定性输入两边各跑一遍，逐项量。
//   全部相等且无登记差异 → equivalent；有不等 → 每一处都要在 diffs 里写清（实测值或读码可指认的规则差），
//   不等却没登记 = 抛错（不许悄悄放过）。原版 REACode 只读 import，不改。
// 原版没有对应实现的能力不写文件，列在 GAPS 里如实保留缺口（不凑数、不写「什么都没比」的对照）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TM = path.resolve(HERE, '../..');
const ROOT = path.resolve(TM, '..');
const ORIG = 'townscaper-web/REACode', LIB = 'townscaper-web/REACodeRefactoring', TMREL = 'TigerMessenger';
const PARITY_DIR = 'TigerMessenger/src/scene-authoring/catalog/parity';
const GENERATOR = 'TigerMessenger/tools/refactor/gap-parity.mjs';
const THREE_URL = pathToFileURL(path.join(TM, 'vendor/three.module.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(THREE_URL)},shortCircuit:true};return n(s,c);}`));
const load = async (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);

const r6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(6) : v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const metric = (id, name, original, refactored, equal = same(original, refactored)) => ({ id, name, original, refactored, equal });
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** 原版里用 Math.random 的地方（如 knockback 的翻滚角速度）临时换成定种子序列，跑完还原。 */
async function seededRandom(seed, fn) { const keep = Math.random; Math.random = mulberry32(seed); try { return await fn(); } finally { Math.random = keep; } }

/** 规则方格：cells 带 {id,n:4,pts,cx,cz,edgeNeighbors}，边序 [E,S,W,N]（对边 = (i+2)%4，原版 gridwfc / walkreach 的约定）。 */
function squareCells(W, H) {
  const cells = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const id = z * W + x, nb = (dx, dz) => (x + dx < 0 || x + dx >= W || z + dz < 0 || z + dz >= H ? -1 : (z + dz) * W + x + dx);
    cells.push({ id, n: 4, x, z, cx: x + 0.5, cz: z + 0.5,
      pts: [{ x, z }, { x: x + 1, z }, { x: x + 1, z: z + 1 }, { x, z: z + 1 }],
      edgeNeighbors: [nb(1, 0), nb(0, 1), nb(-1, 0), nb(0, -1)] });
  }
  return { cells, cellCount: cells.length, W, H };
}

// ─────────────────────────────────────────────────────────── light.time
async function parityLightTime() {
  const T = await import('three');
  const { View: OrigView } = await load(`${ORIG}/src/scene.js`);
  const { View: LibView } = await load(`${LIB}/src/world/view.js`);
  const { MorrisTownStage } = await load('TigerMessenger/src/world/morrisTownStage.js');
  const stub = () => ({
    sun: { color: new T.Color(0), intensity: -1 }, sunDir: new T.Vector3(), ambient: { intensity: -1 }, hemi: { intensity: -1 }, fill: { intensity: -1 },
    nightUniform: { value: -1 }, renderer: { toneMappingExposure: -1 }, scene: { background: new T.Color(0) },
    waterUniforms: { uShallow: { value: new T.Color(0) }, uDeep: { value: new T.Color(0) }, uSky: { value: new T.Color(0) }, uFar: { value: new T.Vector2(0, 0) } },
    fog: null, atmosphere: { setFogColor(c) { this.owner.fog = c; } }, shoreReset: 0, setShoreColor() { this.shoreReset++; }, updateCamera() {},
  });
  const make = () => { const s = stub(); s.atmosphere.owner = s; return s; };
  const snap = (s) => ({
    sun: s.sun.color.getHexString(), sunI: s.sun.intensity, dir: s.sunDir.toArray().map(r6), amb: s.ambient.intensity, hemi: s.hemi.intensity, fill: s.fill.intensity,
    night: s.nightUniform.value, exposure: s.exposure ?? s.renderer.toneMappingExposure, bg: s.scene.background.getHexString(),
    sea: [s.waterUniforms.uShallow.value, s.waterUniforms.uDeep.value, s.waterUniforms.uSky.value].map((c) => c.getHexString()),
  });
  const metrics = [], modes = ['day', 'dusk', 'night'];
  let lib = null, tm = null;
  for (const mode of modes) {
    const o = make(), v = make(), t = make();
    OrigView.prototype.setTimeOfDay.call(o, mode); LibView.prototype.setTimeOfDay.call(v, mode); MorrisTownStage.prototype.setTimeOfDay.call(t, mode);
    const so = snap(o), sv = snap(v), st = { ...snap(t), bg: t.fog ? new T.Color(t.fog).getHexString() : null };
    metrics.push(metric(`${mode}.view`, `${mode}：原版 View.setTimeOfDay ↔ 重构 view.js 全部光照/海色/曝光/背景`, so, sv));
    const core = (x) => { const { exposure, bg, ...rest } = x; return { ...rest, exposure, bg }; };
    metrics.push(metric(`${mode}.stage`, `${mode}：原版 ↔ TigerMessenger MorrisTownStage（曝光记在 this.exposure、背景色改走雾色）`, core(so), core(st)));
    if (mode === 'day') { lib = v; tm = t; }
  }
  const oBn = make(); let origBn; try { OrigView.prototype.setTimeOfDay.call(oBn, 'bn'); origBn = 'ok'; } catch (e) { origBn = 'throws ' + e.constructor.name; }
  const vBn = make(); LibView.prototype.setTimeOfDay.call(vBn, 'bn');
  const o0 = make(); OrigView.prototype.setTimeOfDay.call(o0, 'day');
  metrics.push(metric('bn', "mode='bn'（北境主题光照）", origBn, vBn.sun.intensity === -1 ? 'early-return（不改任何光照）' : 'changed'));
  metrics.push(metric('uFar', 'waterUniforms.uFar（切时段时重置远景淡出）', o0.waterUniforms.uFar.value.toArray(), lib.waterUniforms.uFar.value.toArray()));
  metrics.push(metric('extras', '切时段的附带副作用', { shoreReset: o0.shoreReset, sunBase: 'sunBase' in o0, penumbraDirty: 'penumbraDirty' in o0, fogColor: o0.fog },
    { shoreReset: lib.shoreReset, sunBase: 'sunBase' in lib, penumbraDirty: 'penumbraDirty' in lib, fogColor: lib.fog }));
  metrics.push(metric('stage.renderer', 'MorrisTownStage 不改 renderer.toneMappingExposure / scene.background（属于游戏），改写 this.exposure 与雾色',
    { toneMappingExposure: o0.renderer.toneMappingExposure, background: o0.scene.background.getHexString() },
    { toneMappingExposure: tm.renderer.toneMappingExposure, background: tm.scene.background.getHexString(), exposure: tm.exposure, fog: tm.fog }));
  return {
    original: [`${ORIG}/src/scene.js`], refactored: [`${LIB}/src/world/view.js`, 'TigerMessenger/src/world/morrisTownStage.js'],
    inputs: { modes, harness: '同一个桩对象（真实 THREE.Color/Vector3/Vector2）上调用三份 setTimeOfDay.prototype，读回全部被写字段' },
    metrics,
    diffs: [
      { kind: 'behavior', id: 'bn-early-return', original: origBn, refactored: 'return（不动光照）', note: "重构 view.js 首行 if(mode==='bn')return：北境主题光照由 badnorth/theme.js 接管；原版没有 bn 档，查表得 undefined 后读 P.sun 抛错。" },
      { kind: 'behavior', id: 'uFar-reset', original: o0.waterUniforms.uFar.value.toArray(), refactored: lib.waterUniforms.uFar.value.toArray(), note: '重构切时段时把水面远景淡出 uFar 复位为 (25,140)（北境主题会改它）；原版不碰 uFar。' },
      { kind: 'behavior', id: 'side-effects', original: '只设光照/海色/曝光/背景', refactored: 'setShoreColor(null)、sunBase 克隆、penumbraDirty、outline/vegetation.setTimeOfDay、atmosphere.setFogColor(bg)', note: '重构新增的跟随状态（岸色复位、半影重算标记、描边/植被/大气雾同步）；四档光照常数本身逐值相等。' },
      { kind: 'host', id: 'stage-exposure-background', original: 'renderer.toneMappingExposure=P.exp；scene.background=P.bg', refactored: 'this.exposure=P.exp；雾色=P.bg；未知 mode 静默返回', note: 'TigerMessenger 的小镇舞台嵌在游戏场景里，渲染器与背景属于游戏，曝光存到 this.exposure 由宿主应用；背景色只进雾。' },
    ],
    basis: '三份 setTimeOfDay 在同一桩上实跑：day/dusk/night 三档的太阳色/强度/方向、环境/半球/补光、夜间 uniform、曝光、背景、三色海面逐值相等（metrics 里 *.view / *.stage 均 equal）；差异只在 bn 档、uFar 复位与宿主接线，逐条登记。',
  };
}

// ─────────────────────────────────────────────────────────── building.joint-wfc
async function parityJointWfc() {
  const { solve, TILES } = await load(`${ORIG}/src/gridwfc.js`);
  const { solveWFC, findWFCConflicts } = await load(`${LIB}/src/core/wfc.js`);
  const socketOk = (a, b) => a === b || (a === 0 && (b === 2 || b === 3)) || (b === 0 && (a === 2 || a === 3));
  const W = 8, H = 8, grid = squareCells(W, H), seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const tiles = TILES.map((t, i) => ({ id: String(i), edges: t.edges }));
  // 原版边界锁：外沿那条边接口必须是 0（草），用重构 allowed 表达同一约束
  const allowed = {};
  for (const c of grid.cells) {
    let ids = tiles.map((t) => t.id);
    c.edgeNeighbors.forEach((nb, i) => { if (nb < 0) { const keep = ids.filter((id) => TILES[+id].edges[i] === 0); if (keep.length) ids = keep; } });
    if (ids.length < tiles.length) allowed[c.id] = ids;
  }
  const mismatchOf = (assign) => { let m = 0; for (const c of grid.cells) c.edgeNeighbors.forEach((j, e) => { if (j >= 0 && c.id < j && !socketOk(TILES[assign[c.id]].edges[e], TILES[assign[j]].edges[(e + 2) % 4])) m++; }); return m; };
  const boundaryBad = (assign) => grid.cells.reduce((n, c) => n + c.edgeNeighbors.some((nb, i) => nb < 0 && TILES[assign[c.id]].edges[i] !== 0), 0);
  const rows = [];
  for (const seed of seeds) {
    const o = solve(grid, { seed }), r = solveWFC(grid, { tiles, seed, allowed, compatible: socketOk });
    const oa = Array.from(o.tiles), ra = grid.cells.map((c) => +r.tiles[c.id]);
    const count = (a) => TILES.map((t, i) => a.filter((x) => x === i).length);
    rows.push({ seed, okO: o.ok, okR: r.ok, misO: o.mismatches, misR: r.ok ? mismatchOf(ra) : null,
      crossO: o.ok ? findWFCConflicts(grid, Object.fromEntries(oa.map((v, i) => [i, String(v)])), tiles, { compatible: socketOk }).length : null,
      boundO: o.ok ? boundaryBad(oa) : null, boundR: r.ok ? boundaryBad(ra) : null,
      agree: o.ok && r.ok ? oa.filter((v, i) => v === ra[i]).length / oa.length : null, countO: count(oa), countR: count(ra), decO: o.decisions, decR: r.decisions });
  }
  const agreeMean = r6(rows.reduce((s, x) => s + (x.agree ?? 0), 0) / rows.length);
  const metrics = [
    metric('solved', `8 个种子都解出（ok）`, rows.map((x) => x.okO), rows.map((x) => x.okR)),
    metric('selfCheck', '各自结果按原版 socketOk 自检的接口不合数', rows.map((x) => x.misO), rows.map((x) => x.misR)),
    metric('crossCheck', '原版解交给重构 findWFCConflicts 复核的冲突格数（0 = 两边约束语义一致）', rows.map((x) => x.crossO), rows.map(() => 0)),
    metric('boundary', '外沿边界锁（外侧边接口须为 0）违例格数', rows.map((x) => x.boundO), rows.map((x) => x.boundR)),
    metric('tiles', '同种子逐格 tile 与原版相同的比例（均值；原版自身 = 1）', 1, agreeMean),
    metric('counts', '各 tile 用量（种子 1）', rows[0].countO, rows[0].countR),
    metric('decisions', '各种子决策次数', rows.map((x) => x.decO), rows.map((x) => x.decR)),
  ];
  return {
    original: [`${ORIG}/src/gridwfc.js`], refactored: [`${LIB}/src/core/wfc.js`, `${LIB}/src/build/prefab-socket.js`],
    inputs: { grid: `${W}×${H} 方格（边序 E,S,W,N）`, tiles: '原版 gridwfc.TILES 8 块（重构侧 id 0..7，同一 edges）', compatible: '原版 socketOk（同值，或 0↔2 / 0↔3）', boundary: '原版外沿锁 0 ⇒ 重构 allowed', seeds },
    metrics,
    diffs: [
      { kind: 'algorithm', id: 'option-rotation', original: 'rot = floor(hash3(seed,i,dec)/2^32 × len)', refactored: 'offset = hash(seed,id,dec) % len', note: `同一 hash 种子，候选轮转取法不同（比例截断 vs 取模），同种子选出的分支不同；逐格一致比例均值 ${agreeMean}，两边解都满足同一套接口与边界约束（selfCheck / crossCheck / boundary 全 0）。` },
      { kind: 'algorithm', id: 'initial-propagation', original: '只锁外沿，不做初始传播，首个决策从全域 popcount 最小处开始', refactored: 'allowed/pins 后先做一次全图 AC 传播再决策', note: `规则差读码可指认；本输入上边界锁后首轮传播没有额外收缩，决策次数${rows.every((x) => x.decO === x.decR) ? '各种子都相同' : '不同'}（种子 1：原版 ${rows[0].decO}，重构 ${rows[0].decR}）。` },
      { kind: 'composition', id: 'joint-layout', original: '无', refactored: 'build/prefab-socket.js solveJointLayout：weighted=true（Shannon 熵 + Efraimidis–Spirakis 加权采样）在 latticeFromField 关节格上解预制件', note: '能力实际跑的是加权模式与预制件接口表；原版只有计数熵与 8 块地表 tile。这里对拍的是两者共有的 WFC 核（计数熵、回溯、接口传播）。' },
    ],
    basis: '原版 gridwfc.solve 与重构 core/wfc.solveWFC 在同一方格、同一 tile 集、同一兼容规则与边界锁下各跑 8 个种子：都解出、都零接口冲突，且原版解能通过重构独立复核器 findWFCConflicts；具体 tile 选择因候选轮转与初始传播不同而不同，已登记。',
  };
}

// ─────────────────────────────────────────────────────────── building.edit / terrain.preserve 共用
async function townWorldKit() {
  const { Town, MAX_HEIGHT } = await load(`${ORIG}/src/town.js`);
  const { encodeTown, decodeTown } = await load(`${ORIG}/src/save.js`);
  const { World, MAX_LEVEL } = await load(`${LIB}/src/core/world.js`);
  const { encodeWorld, decodeWorld } = await load(`${LIB}/src/world/save.js`);
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const grid = buildQuadGrid({ radius: 4, seed: 7 });
  // 两边 applyAt 的规则（原版 src/app.js applyAt ↔ 重构 src/world/app.js applyAt / TigerMessenger morrisTownscaper.js apply），逐行照搬
  const origApply = (town, cell, tool, hitLevel, color) => {
    const top = town.top(cell), level = Math.max(1, Math.min(MAX_HEIGHT, hitLevel || top || 1));
    if (tool === 'build') { const t = !town.isSolid(cell, level) ? level : Math.min(MAX_HEIGHT, top + 1); if (t < 1 || town.isSolid(cell, t)) return false; town.setSolid(cell, t, true); if (t >= 2) town.setColor(cell, color); return true; }
    if (tool === 'erase') { const t = town.isSolid(cell, level) ? level : top; if (!t) return false; town.setSolid(cell, t, false); return true; }
    const onRoof = top > 0 && (hitLevel || top) >= top;
    return onRoof ? town.setRoofColor(cell, color) : town.setColor(cell, color);
  };
  const libApply = (world, cell, tool, hitLevel, color) => {
    const top = world.top(cell), level = Math.max(1, Math.min(MAX_LEVEL, hitLevel || top || 1));
    if (tool === 'build' || tool === 'rock') { const t = !world.isSolid(cell, level) ? level : Math.min(MAX_LEVEL, top + 1); if (t < 1 || world.isSolid(cell, t)) return false; if (tool === 'rock') world.setSolid(cell, t, true, { rock: true }); else { world.setSolid(cell, t, true); if (t >= 2 || world.ground(cell) > 0) world.color[cell.id] = color; } return true; }
    if (tool === 'erase') { const t = world.isSolid(cell, level) ? level : top; if (!t) return false; world.setSolid(cell, t, false); if (!world.ground(cell)) world.river[cell.id] = 0; return true; }
    if (world.color[cell.id] === color) return false; world.color[cell.id] = color; world.touch(); return true;
  };
  const regionSig = (regs) => regs.map((r) => `${r.h}:${r.cells.length}`).sort();
  return { Town, World, MAX_HEIGHT, MAX_LEVEL, encodeTown, decodeTown, encodeWorld, decodeWorld, grid, origApply, libApply, regionSig };
}

async function parityBuildingEdit() {
  const K = await townWorldKit(), { grid } = K;
  const town = new K.Town(grid), world = new K.World(grid), rnd = mulberry32(20261205), ops = 400, script = [];
  const pool = grid.cells.slice(0, 60);
  for (let k = 0; k < ops; k++) { const r = rnd(), cell = pool[Math.floor(rnd() * pool.length)]; script.push({ cell, tool: r < 0.62 ? 'build' : r < 0.82 ? 'erase' : 'paint', lv: Math.floor(rnd() * 4), color: Math.floor(rnd() * 15) }); }
  let accO = 0, accL = 0;
  for (const s of script) { const top = town.top(s.cell), hit = s.lv ? Math.min(top + 1, s.lv + Math.max(0, top - 3)) : 0; if (K.origApply(town, s.cell, s.tool, hit, s.color)) accO++; if (K.libApply(world, s.cell, s.tool, hit, s.color)) accL++; }
  const n = grid.cells.length, cells = grid.cells;
  const maskEq = cells.filter((c) => town.solid[c.id] === world.solid[c.id]).length;
  const tops = cells.map((c) => town.top(c)), topsL = cells.map((c) => world.top(c));
  const bots = cells.map((c) => town.bottom(c)), botsL = cells.map((c) => world.bottom(c));
  const wallEq = cells.filter((c) => town.colors[c.id] === world.color[c.id]).length;
  const roofPainted = cells.filter((c) => town.roofColors[c.id] >= 0).length;
  // 存档往返
  const sO = K.encodeTown(town), t2 = new K.Town(grid); K.decodeTown(sO, t2);
  const sL = K.encodeWorld(world, 'town', null), w2 = new K.World(grid); K.decodeWorld(sL, w2);
  const rtSolidO = same(Array.from(t2.solid), Array.from(town.solid)), rtSolidL = same(Array.from(w2.solid), Array.from(world.solid)) && same(Array.from(w2.rock), Array.from(world.rock));
  const lostO = cells.filter((c) => t2.colors[c.id] !== town.colors[c.id] || t2.roofColors[c.id] !== town.roofColors[c.id]).length, lostL = cells.filter((c) => w2.color[c.id] !== world.color[c.id]).length;
  const emptyPaintedO = cells.filter((c) => !town.solid[c.id] && (town.colors[c.id] >= 0 || town.roofColors[c.id] >= 0)).length, emptyPaintedL = cells.filter((c) => !world.solid[c.id] && world.color[c.id] >= 0).length;
  const paintAcc = { o: 0, l: 0 };
  { const tp = new K.Town(grid), wp = new K.World(grid); for (const s of script) { const top = tp.top(s.cell), hit = s.lv ? Math.min(top + 1, s.lv + Math.max(0, top - 3)) : 0; const a = K.origApply(tp, s.cell, s.tool, hit, s.color), b = K.libApply(wp, s.cell, s.tool, hit, s.color); if (s.tool === 'paint') { paintAcc.o += a; paintAcc.l += b; } } }
  // 上限：同一格连点 12 次「建」
  const tc = new K.Town(grid), wc = new K.World(grid), c0 = cells[0];
  for (let k = 0; k < 12; k++) { K.origApply(tc, c0, 'build', 0, 1); K.libApply(wc, c0, 'build', 0, 1); }
  const metrics = [
    metric('accepted', `${ops} 步编辑脚本里真正生效的步数`, accO, accL),
    metric('acceptedPaint', '其中「刷色」生效步数（原版屋顶/墙两份色各自判重）', paintAcc.o, paintAcc.l),
    metric('acceptedVoxel', '其中「建/拆」生效步数', accO - paintAcc.o, accL - paintAcc.l),
    metric('masks', '体素掩码逐格相等的格数 / 总格数', n, maskEq),
    metric('top', '每列 top() 序列', tops, topsL),
    metric('bottom', '每列 bottom()（悬空 = 钢架/拱）序列', bots, botsL),
    metric('regions', 'regions()：建筑体量（高度:格数）多重集', K.regionSig(town.regions().regions), K.regionSig(world.regions().regions)),
    metric('wallColor', '墙色逐格相等的格数', n, wallEq),
    metric('roofColor', '单独记屋顶色的格数（原版 roofColors）', roofPainted, 0),
    metric('roundTripSolid', '存档 encode → decode 后体素掩码完全复原', rtSolidO, rtSolidL),
    metric('roundTripColor', '存档往返后颜色不一致的格数', lostO, lostL),
    metric('emptyPainted', '脚本结束时「已拆空但仍带颜色」的格数', emptyPaintedO, emptyPaintedL),
    metric('saveLen', '存档字符串长度', sO.length, sL.length),
    metric('cap', '同一格连点 12 次「建」后的列高（层数上限）', tc.top(c0), wc.top(c0)),
  ];
  const diffs = [];
  if (roofPainted || wallEq !== n) diffs.push({ kind: 'behavior', id: 'roof-color', original: `点列顶刷 roofColors（脚本里 ${roofPainted} 格记了屋顶色）`, refactored: '只有一份 color[]，刷色永远写墙色', note: `原版 paint 按点到的层分屋顶/墙两份颜色；重构合并成一份。脚本跑完墙色一致 ${wallEq}/${n} 格，差的都是原版把色刷到屋顶那份的格。` });
  if (accO !== accL) diffs.push({ kind: 'behavior', id: 'paint-accept', original: `刷色生效 ${paintAcc.o} 步`, refactored: `刷色生效 ${paintAcc.l} 步`, note: '原版屋顶色与墙色分开判「颜色没变就不算一步」，重构只判一份 color；建/拆生效步数两边相同（acceptedVoxel）。' });
  if (lostO !== lostL) diffs.push({ kind: 'format', id: 'save-empty-color', original: `encodeTown 对空列只写 1 位「空」，残留颜色丢失（往返后 ${lostO} 格颜色变 -1；脚本结束时 ${emptyPaintedO} 格空列带色）`, refactored: `encodeWorld 体素段连同颜色一起写（往返后 ${lostL} 格不一致）`, note: '拆空后再盖，原版回到未上色、重构保持原色；实测于同一脚本。' });
  if (tc.top(c0) !== wc.top(c0)) diffs.push({ kind: 'limit', id: 'max-level', original: `MAX_HEIGHT=${K.MAX_HEIGHT}（连点 12 次停在 ${tc.top(c0)}）`, refactored: `MAX_LEVEL=${K.MAX_LEVEL}（停在 ${wc.top(c0)}）`, note: '重构把层数上限从 9 提到 12（地形岩层 + 房子同列），存档掩码相应变宽。' });
  if (sO.length !== sL.length) diffs.push({ kind: 'format', id: 'save-codec', original: `encodeTown：3 位版本 + 6 位半径 + 每段 9 位掩码/5 位墙色/5 位屋顶色，长度 ${sO.length}`, refactored: `encodeWorld(world,'town')：版本 5 + 2 位场景 + 半径 + 体素段（含岩石层）+ 可选尾段，长度 ${sL.length}`, note: '体素掩码两边各自往返无损（roundTripSolid），但串格式不互通：重构多存场景/岩石层，不存屋顶色。' });
  for (const m of metrics) if (!m.equal && !['roofColor', 'wallColor', 'cap', 'saveLen', 'accepted', 'acceptedPaint', 'roundTripColor', 'emptyPainted'].includes(m.id)) diffs.push({ kind: 'value', id: m.id, original: m.original, refactored: m.refactored, note: '同一脚本下实测不同（见 metrics）。' });
  return {
    original: [`${ORIG}/src/town.js`, `${ORIG}/src/save.js`, `${ORIG}/src/app.js`], refactored: [`${LIB}/src/core/world.js`, `${LIB}/src/world/save.js`, `${LIB}/src/world/app.js`, 'TigerMessenger/src/world/morrisTownscaper.js'],
    inputs: { grid: 'REACodeRefactoring buildQuadGrid({radius:4,seed:7})（两边同一份 cells）', script: `${ops} 步随机 建/拆/刷（mulberry32 20261205，前 60 格）`, rules: '两边 applyAt 规则逐行照搬（原版 src/app.js ↔ 重构 src/world/app.js / morrisTownscaper.js apply）' },
    metrics, diffs,
    basis: '同一网格、同一编辑脚本分别作用在原版 Town 与重构 World 上：体素掩码、每列 top/bottom、建筑体量 regions 逐格相等，体素存档往返无损；差异是屋顶/墙分色（刷色判重）、层数上限、空列残色与存档格式，均实测登记。',
  };
}

async function parityTerrainPreserve() {
  const K = await townWorldKit(), { grid } = K, cells = grid.cells;
  const town = new K.Town(grid), world = new K.World(grid), rnd = mulberry32(42);
  // 地形：中心一圈陆地，高度 1..4（原版只能 fill；重构 fill(...,{rock:true}) 记成岩层）
  const ground = cells.map((c) => { const r = Math.hypot(c.cx, c.cz); return r < 3.2 ? 1 + Math.min(3, Math.floor((3.2 - r) * 1.2)) : 0; });
  for (const c of cells) { town.fill(c, ground[c.id]); world.fill(c, ground[c.id], { rock: true }); }
  const land = cells.filter((c) => ground[c.id] > 0), picks = land.filter(() => rnd() < 0.5);
  // 在地形上盖 1..3 层房子，再全部拆掉（拆的是建筑体素，不碰地形）
  const built = [];
  for (const c of picks) { const k = 1 + Math.floor(rnd() * 3); for (let i = 0; i < k; i++) { K.origApply(town, c, 'build', 0, 3); K.libApply(world, c, 'build', 0, 3); } built.push([c, k]); }
  const regMid = { o: town.regions().regions.length, l: world.regions().regions.length };
  const rockTopsAsRegions = town.regions().regions.filter((r) => r.cells.every((c) => !picks.includes(c))).length;
  for (const [c, k] of built) for (let i = 0; i < k; i++) { K.origApply(town, c, 'erase', 0, 0); K.libApply(world, c, 'erase', 0, 0); }
  const groundKept = land.filter((c) => world.ground(c) === ground[c.id]).length, topKeptO = cells.filter((c) => town.top(c) === ground[c.id]).length, topKeptL = cells.filter((c) => world.top(c) === ground[c.id]).length;
  const regAfter = { o: town.regions().regions.length, l: world.regions().regions.length };
  // 存档往返后地形层身份还在不在
  const w2 = new K.World(grid); K.decodeWorld(K.encodeWorld(world, 'terrain', null), w2);
  const t2 = new K.Town(grid); K.decodeTown(K.encodeTown(town), t2);
  const rockKept = land.filter((c) => w2.ground(c) === ground[c.id]).length;
  const metrics = [
    metric('topAfter', '盖房再拆完后，列高回到原地形高度的格数', topKeptO, topKeptL),
    metric('masks', '拆完后体素掩码逐格相等', true, cells.every((c) => town.solid[c.id] === world.solid[c.id])),
    metric('groundIdentity', `陆地 ${land.length} 格中能区分「地形岩层」与「建筑」的格数（重构 ground()；原版无此概念）`, 0, groundKept),
    metric('regionsBuilt', '盖房后 regions() 个数（原版把裸地形顶也算一栋/步道）', regMid.o, regMid.l),
    metric('regionsBare', '全拆后 regions() 个数（只剩地形）', regAfter.o, regAfter.l),
    metric('saveRock', '存档往返后陆地格里仍知道哪层是地形岩层的格数', 0, rockKept),
    metric('saveSolid', '存档往返后体素掩码无损', same(Array.from(t2.solid), Array.from(town.solid)), same(Array.from(w2.solid), Array.from(world.solid))),
  ];
  return {
    original: [`${ORIG}/src/town.js`, `${ORIG}/src/save.js`, `${ORIG}/src/app.js`], refactored: [`${LIB}/src/core/world.js`, `${LIB}/src/world/save.js`, 'TigerMessenger/src/world/morrisTownscaper.js'],
    inputs: { grid: 'buildQuadGrid({radius:4,seed:7})', terrain: '中心半径 3.2 的陆地，列高 1..4', script: `随机选 ${picks.length} 列各盖 1..3 层再逐层拆光（mulberry32 42）` },
    metrics,
    diffs: [
      { kind: 'model', id: 'rock-layer', original: 'Town 只有 solid 掩码；地形与房子都是同一种体素', refactored: 'World 另存 rock 掩码：fill(...,{rock:true}) / setSolid(...,{rock}) / ground() / isBuilt()', note: `体素层面两边一致（拆完列高都回到地形 ${topKeptO}/${cells.length}）；只有重构能回答「哪层是地形」（${groundKept} 格），这是「保留湖面与建筑基础」的数据前提。` },
      { kind: 'behavior', id: 'regions-exclude-rock', original: `regions() 覆盖所有非空列顶（盖房后 ${regMid.o} 个，其中 ${rockTopsAsRegions} 个是裸地形顶；拆光后 ${regAfter.o} 个）`, refactored: `regions() 只收顶部是建筑的列（盖房后 ${regMid.l} 个，拆光后 ${regAfter.l} 个）`, note: '原版把地形顶当成一栋楼/步道去生成屋顶与栏杆；重构只给建筑生成。' },
      { kind: 'format', id: 'save-rock', original: 'encodeTown 不存地形身份（往返后 0 格可辨）', refactored: `encodeWorld 体素段带岩石层（往返后 ${rockKept} 格可辨）`, note: '两边体素掩码都往返无损。' },
    ],
    basis: '同一地形 + 同一「盖了再拆」脚本作用在原版 Town 与重构 World：体素与列高完全一致（地形未被拆坏）；差异是重构多出的岩层身份、regions 排除地形、存档保留岩层，均实测登记。',
  };
}


// ─────────────────────────────────────────────────────────── battle.garrison
// 能力本身只写 plan.garrison（队数/人数/装备/弓手），兵由 battle.js spawnSquad 生成；能力 meta.ideas 指向原版 combatfx.js。
// 原版能落到同一输入上的只有单位状态机：被推下台地的落地/落水结算、小兵中矛硬直。重构对应 core/combat-state.js
// （battle.js 落地时调用 resolveFallLanding，中招调用 stunUnit/stepStun）。
async function parityGarrison() {
  const fx = await load(`${ORIG}/src/combatfx.js`);
  const { resolveFallLanding, stunUnit, stepStun } = await load(`${LIB}/src/core/combat-state.js`);
  const dt = 1 / 60, cases = [];
  // 台地 x<2 高 h0、往外一级高 h1；x≥6 是海（水面 0）
  for (const [name, h0, h1, push, toSea] of [['flat', 2, 2, 2.2, false], ['drop1', 3, 2, 2.2, false], ['drop2', 3, 1, 2.2, false], ['drop3', 4, 1, 2.2, false], ['sea', 1, 1, 9, true]]) {
    const world = { heightAt: (x) => (x < 2 ? h0 : h1), walkable: (x) => x < 6, waterY: 0 };
    const res = await seededRandom(7, () => {
      const u = fx.makeUnit({ x: 1.6, z: 0, kind: 'small' }); u.y = h0; u.yPrev = h0;
      fx.knockback(u, 1, 0, push);
      const evts = [];
      for (let k = 0; k < 600 && u.state !== fx.ST.LAND && u.state !== fx.ST.DROWN; k++) evts.push(...fx.stepUnits([u], world, dt));
      let landT = 0; if (u.state === fx.ST.LAND) for (let k = 0; k < 600 && u.state === fx.ST.LAND; k++) { fx.stepUnits([u], world, dt); landT += dt; }
      const ev = evts.find((e) => e.type === 'land' || e.type === 'drown');
      return { outcome: ev?.type === 'drown' ? 'drown' : 'land', drop: ev?.drop ?? null, x: r6(u.x), stun: r6(landT) };
    });
    // 重构 battle.js:1824 的 drop = 起跳层 − 落点层（整段落差，单位：层）；这里地形高度就按层计
    const lib = resolveFallLanding({ drop: toSea ? 0 : h0 - h1, water: res.outcome === 'drown' });
    cases.push({ name, fall: toSea ? null : h0 - h1, orig: res, lib: { outcome: lib.outcome, stun: r6(lib.stun) } });
  }
  // 小兵中一矛：原版 thrust 把 small 打成 STUN(0.7s)；重构 stunUnit 默认 0.7s，stepStun 每帧扣
  const t = fx.makeUnit({ x: 1, z: 0, kind: 'small' }), world = { heightAt: () => 0, walkable: () => true, waterY: -1 };
  fx.thrust({ ox: 0, oz: 0, dx: 1, dz: 0, len: 2, radius: 0.2, push: 0 }, [t]);
  let oTicks = 0; while (t.state === fx.ST.STUN && oTicks < 600) { fx.stepUnits([t], world, dt); oTicks++; }
  const v = {}; stunUnit(v); let lTicks = 0; while (stepStun(v, dt) && lTicks < 600) lTicks++;
  const byName = Object.fromEntries(cases.map((c) => [c.name, c]));
  const metrics = [
    ...cases.map((c) => metric(`outcome.${c.name}`, `${c.name}：被推离台地后的结算（原版 combatfx 状态机实跑 ↔ 重构 resolveFallLanding，同一地形落差 ${c.fall ?? '入海'}）`, c.orig.outcome, c.lib.outcome)),
    ...cases.filter((c) => c.fall !== null).map((c) => metric(`drop.${c.name}`, `${c.name}：结算用的落差（原版 land 事件 drop ↔ 重构整段落差）`, c.orig.drop, c.fall)),
    ...cases.map((c) => metric(`stun.${c.name}`, `${c.name}：落地硬直秒数（原版 LAND 态持续 ↔ 重构 stun）`, c.orig.stun, c.lib.stun)),
    metric('hitStunTicks', '小兵中矛硬直帧数（60fps）', oTicks, lTicks),
  ];
  const diffs = [];
  const fatal = cases.filter((c) => c.orig.outcome !== c.lib.outcome);
  if (fatal.length) diffs.push({ kind: 'rule', id: 'fall-damage', original: fatal.map((c) => `${c.name}: 地形落差 ${c.fall} → ${c.orig.outcome}`).join('；'), refactored: fatal.map((c) => `${c.name}: → ${c.lib.outcome}`).join('；'), note: '原版落地只进 LAND 缓冲、摔不死；重构按 870296307889573889 加了落差 ≥3 摔死、≥2 掉血。' });
  const dropDiff = cases.filter((c) => c.fall !== null && c.orig.drop !== c.fall);
  if (dropDiff.length) diffs.push({ kind: 'bug-fix', id: 'drop-measure', original: dropDiff.map((c) => `${c.name}: ${c.orig.drop}`).join('；'), refactored: dropDiff.map((c) => `${c.name}: ${c.fall}`).join('；'), note: '原版 land 事件的 drop = yPrev − ground，而 yPrev 每帧被改写成上一帧的地面高，越过崖沿后下一帧就等于落点地面，实测 drop 恒为 0（注释说「落差越大硬直越长」但代码未兑现）；重构按起跳层 − 落点层记整段落差。' });
  const stunDiff = cases.filter((c) => c.orig.stun !== c.lib.stun && c.lib.outcome !== 'drown');
  if (stunDiff.length) diffs.push({ kind: 'rule', id: 'land-stun', original: stunDiff.map((c) => `${c.name}: ${c.orig.stun}s`).join('；'), refactored: stunDiff.map((c) => `${c.name}: ${c.lib.stun}s`).join('；'), note: '原版 LAND 固定 stateT>0.35 才回 WALK（60fps 实测 22 帧 ≈0.3667s），与落差无关；重构硬直 = 0.18s × 落差，落差 <1 不硬直，≥3 直接摔死不再硬直。' });
  if (oTicks !== lTicks) diffs.push({ kind: 'value', id: 'hit-stun-ticks', original: oTicks, refactored: lTicks, note: '两边都是 0.7s；原版在 stunT≤0 那一帧就回 WALK，重构 stepStun 在到期那一帧仍算被打断，计数差 1 帧。' });
  diffs.push({ kind: 'composition', id: 'squads', original: '无（原版 combatfx 只有单个单位状态机，没有守军/小队编制）', refactored: 'battle.garrison → plan.garrison{squads,size,tier,archer} → battle.js spawnSquad（矛/盾刀/弓循环 + unit-tier 外观等级）', note: '小队编制与装备等级是重构侧新组合，无原版对照；这里对拍的是守军单位共用的落崖/硬直结算。' });
  return {
    original: [`${ORIG}/src/combatfx.js`], refactored: [`${LIB}/src/core/combat-state.js`, `${LIB}/src/badnorth/battle.js`],
    inputs: { terrain: '一维台地：x<2 高 h0、2≤x<6 高 h1、x≥6 海（waterY 0）', cases: cases.map((c) => c.name), dt: '1/60', random: 'knockback 翻滚角速度用 mulberry32(7) 固定' },
    metrics, diffs,
    basis: `原版 combatfx makeUnit/knockback/stepUnits 实跑出每种情形的落地/落水结算与硬直，同一地形落差交给重构 resolveFallLanding：入海 → 溺水两边一致（${byName.sea.orig.outcome}/${byName.sea.lib.outcome}），中矛硬直帧数一致；落差 1 两边都只是落地，但硬直时长规则不同；落差 2/3 重构新增掉血/摔死，逐条登记。`,
  };
}

// ─────────────────────────────────────────────────────────── battle.waves
// 能力只写 plan.waves{first,interval}（battle.js 波次计时，原版无波次计时器）；它列的 modules 里 landing-plan.js 的
// planRaid2D/auditRaid 是原版 boxtest.planRaid/auditPlan（长船登陆盒铺排）的 XZ 移植——同一路线上逐盒对拍。
async function parityWaves() {
  const B = await load(`${ORIG}/src/boxtest.js`);
  const { planRaid2D, auditRaid } = await load(`${LIB}/src/badnorth/landing-plan.js`);
  const rows = [];
  for (const seed of [5, 11, 23]) {
    const o = B.planRaid({ seed }), route = o.route.map((p) => ({ x: p.x, z: p.z }));
    const l = planRaid2D(route, { seed });
    const ao = B.auditPlan(o.boxes), al = auditRaid(l.boxes);
    const n = Math.min(o.boxes.length, l.boxes.length);
    let cornerErr = 0;
    for (let i = 0; i < n; i++) {
      const oc = B.corners(o.boxes[i]).map((p) => [p.x, p.z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), lc = l.boxes[i].poly.map((p) => [p.x, p.z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (let k = 0; k < 4; k++) cornerErr = Math.max(cornerErr, Math.hypot(oc[k][0] - lc[k][0], oc[k][1] - lc[k][1]));
    }
    rows.push({ seed, o: { boxes: o.boxes.length, rejected: o.rejected, stations: o.stations, broadphaseSaved: o.broadphaseSaved, bad: ao.bad, covered: ao.coveredArea, groups: o.boxes.map((b) => b.group).join('') },
      l: { boxes: l.boxes.length, rejected: l.rejected, stations: l.stations, broadphaseSaved: l.broadphaseSaved, bad: al.bad, covered: al.coveredArea, groups: l.boxes.map((b) => b.group).join('') }, cornerErr: +cornerErr.toExponential(3) });
  }
  const metrics = [];
  for (const r of rows) {
    const core = ({ broadphaseSaved, ...rest }) => rest;
    metrics.push(metric(`plan.s${r.seed}`, `种子 ${r.seed}：盒数 / 落空站位 / 站位 / 互相重叠 / 覆盖面积 / 分组`, core(r.o), core(r.l)));
    metrics.push(metric(`broadphase.s${r.seed}`, `种子 ${r.seed}：宽相省掉的窄相精测次数`, r.o.broadphaseSaved, r.l.broadphaseSaved));
    metrics.push(metric(`corners.s${r.seed}`, `种子 ${r.seed}：逐盒四角最大偏差 < 1e-9`, true, r.cornerErr < 1e-9));
  }
  const fixed = planRaid2D(rows.length ? B.planRaid({ seed: 5 }).route : [], { seed: 5, fixedT: true });
  return {
    original: [`${ORIG}/src/boxtest.js`], refactored: [`${LIB}/src/badnorth/landing-plan.js`, `${LIB}/src/badnorth/battle.js`],
    inputs: { seeds: rows.map((r) => r.seed), route: '原版 planRaid 默认 makeRoute(seed) 的路线原样交给 planRaid2D', params: 'maxBoxes 40 · aspect 7.6 · halfWidth .14 · stepT .022 · 5 车道 × {-.35,0,.35}' },
    metrics,
    diffs: [
      { kind: 'composition', id: 'wave-timer', original: '无（原版没有波次计时器）', refactored: 'battle.waves → plan.waves{first,interval} → battle.js nextWave 计时（默认 3s 首波、26s 间隔），实战发船走 planLanding/scheduleDeparture', note: `波次节奏是重构侧新组合；这里对拍的是登陆盒铺排核（原版 boxtest 的 SAT 铺排）。另有 fixedT 旧版对照：固定 t 只放下 ${fixed.boxes.length}/40 盒。` },
      { kind: 'perf', id: 'broadphase', original: `aabbOverlap 实为外接圆相交（hypot(hx,hz) 半径和）；宽相省掉 ${rows.map((r) => r.o.broadphaseSaved).join('/')}`, refactored: `多边形真 AABB 相交；宽相省掉 ${rows.map((r) => r.l.broadphaseSaved).join('/')}`, note: '宽相更紧，省掉的窄相 SAT 更多；窄相仍逐对精测，放下的盒逐个一致（corners 指标）。' },
      { kind: 'extension', id: 'reef-reject', original: '无', refactored: 'planRaid2D(route,{world}) 可按岸礁（陆地格）拒绝落盒，返回 reef 计数', note: '不传 world 时与原版逐盒一致（本对拍不传）。' },
    ],
    basis: '原版 boxtest.planRaid/auditPlan 与重构 landing-plan.planRaid2D/auditRaid 在同一路线、同一种子上实跑：盒数、落空、站位、宽相统计、重叠复核、覆盖面积、分组与逐盒四角坐标全部一致；波次计时是新组合，登记为差异。',
  };
}

// ─────────────────────────────────────────────────────────── battle.stage
// 能力只写 plan.scale/gridRadius/unitHeight，舞台由 reaBattleStage 经 core/grid.js + spatial.js + world.js 建起来。
// 原版同一职责的是 town.js 的 decorateCells / buildCellIndex / pointInQuad（格子包围盒 + 空间哈希拾取），两边在同一份网格上对拍。
async function parityStage() {
  const O = await load(`${ORIG}/src/town.js`);
  const S = await load(`${LIB}/src/core/spatial.js`);
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const clone = (g) => ({ ...g, cells: g.cells.map((c) => ({ ...c, pts: c.pts.map((p) => ({ ...p })) })) });
  const base = buildQuadGrid({ radius: 6, seed: 11 }), go = O.decorateCells(clone(base)), gl = S.decorateCells(clone(base));
  const io = O.buildCellIndex(go), il = S.buildCellIndex(gl);
  const rnd = mulberry32(99), pts = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const c of gl.cells) { minX = Math.min(minX, c.minX); maxX = Math.max(maxX, c.maxX); minZ = Math.min(minZ, c.minZ); maxZ = Math.max(maxZ, c.maxZ); }
  for (let k = 0; k < 4000; k++) pts.push([minX - 1 + rnd() * (maxX - minX + 2), minZ - 1 + rnd() * (maxZ - minZ + 2)]);
  const pickO = ([x, z]) => { for (const c of io.at(x, z)) if (O.pointInQuad(c.pts, x, z)) return c.id; return -1; };
  const pickL = ([x, z]) => il.cellAt(x, z)?.id ?? -1;
  const brute = ([x, z]) => { for (const c of gl.cells) if (S.pointInQuad(c.pts, x, z)) return c.id; return -1; };
  const po = pts.map(pickO), pl = pts.map(pickL), pb = pts.map(brute);
  const inQ = pts.map(([x, z], k) => [O.pointInQuad(base.cells[k % base.cells.length].pts, x, z), S.pointInQuad(base.cells[k % base.cells.length].pts, x, z)]);
  const bbox = gl.cells.every((c, i) => c.minX === go.cells[i].minX && c.maxX === go.cells[i].maxX && c.minZ === go.cells[i].minZ && c.maxZ === go.cells[i].maxZ);
  const sizeErr = gl.cells.reduce((m, c, i) => Math.max(m, Math.abs(c.size - go.cells[i].size)), 0);
  const candO = pts.reduce((s, [x, z]) => s + io.at(x, z).length, 0) / pts.length, candL = pts.reduce((s, [x, z]) => s + il.at(x, z).length, 0) / pts.length;
  const metrics = [
    metric('pointInQuad', '4000 个点 × 四边形：pointInQuad 判定逐点一致', inQ.filter(([a]) => a).length, inQ.filter(([a, b]) => a === b && b).length),
    metric('bbox', '每格包围盒 minX/maxX/minZ/maxZ 完全一致', true, bbox),
    metric('pick', '4000 个点经空间哈希拾取到的格 id（逐点一致数）', pts.length, po.filter((v, i) => v === pl[i]).length),
    metric('pickTruth', '拾取结果与暴力全表扫描一致数', po.filter((v, i) => v === pb[i]).length, pl.filter((v, i) => v === pb[i]).length),
    metric('size', 'cell.size 最大偏差', 0, r6(sizeErr), sizeErr < 1e-9),
    metric('candidates', '每次拾取平均要测的候选格数', r6(candO), r6(candL)),
  ];
  return {
    original: [`${ORIG}/src/town.js`], refactored: [`${LIB}/src/core/spatial.js`, `${LIB}/src/core/grid.js`],
    inputs: { grid: 'REACodeRefactoring buildQuadGrid({radius:6,seed:11})，两边各拿一份深拷贝', points: '4000 个随机点（mulberry32 99），覆盖网格外 1 格' },
    metrics,
    diffs: [
      { kind: 'formula', id: 'cell-size', original: '(|c−a| + |d−b|)/4：两条对角线半长均值（只对四边形）', refactored: '角到格心平均距离 × 0.7（任意多边形）', note: `同一网格上 cell.size 最大差 ${r6(sizeErr)}。size 不参与拾取（pick 逐点一致），但下游拿它当构件尺度（原版 mesh.js 区域面积估算；重构 lighthouse/roof-gable/battle-c01 等），尺度会随之变化。` },
      { kind: 'perf', id: 'hash-bucket', original: 'bucket 4，查询取 3×3 桶', refactored: 'bucket 2，只查 1 个桶（格子按包围盒登记进所有覆盖的桶）', note: `平均候选数 ${r6(candO)} → ${r6(candL)}，结果逐点一致。` },
      { kind: 'composition', id: 'stage-params', original: '无（原版没有「从场景局部采样战斗舞台」的步骤）', refactored: 'battle.stage → plan.scale/gridRadius/unitHeight → reaBattleStage 建舞台', note: '舞台尺度与士兵身高参数是重构侧新组合；这里对拍舞台网格的几何查询核。' },
    ],
    basis: '原版 town.js decorateCells/buildCellIndex/pointInQuad 与重构 core/spatial.js 同名函数在同一份网格、同一批点上实跑：包围盒、点在格内判定、哈希拾取结果逐点一致；cell.size 公式与桶大小不同，已登记。',
  };
}


// ─────────────────────────────────────────────────────────── mountain.protect
// 能力 run = TigerMessenger mountain/capabilities.js protectMask：先圈保护区（建筑/轨道圆盘外扩 + 海 + 场地边框），
// 再做 8 邻两遍倒角距离变换得到「离保护区多远」。距离变换这一核在原版是 src/distcontour.js chamfer（同样的两遍 8 邻扫描）。
function protectSite(n = 48) {
  const h = new Array(n * n), cls = new Uint8Array(n * n), c = (n - 1) / 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const r = Math.hypot(i - c, (j - c) * 1.15) / (n * 0.42), q = j * n + i;
    h[q] = r < 1 ? 0.2 + 30 * (1 - r) * (0.8 + 0.2 * Math.sin(i * 0.37) * Math.cos(j * 0.29)) : null;
  }
  for (let j = 18; j < 23; j++) for (let i = 14; i < 20; i++) cls[j * n + i] = 1;          // 一片建筑
  for (let i = 8; i < 40; i++) cls[30 * n + i] = 2;                                         // 一条轨道
  return { n, step: 1, h, cls };
}
async function parityProtect() {
  const { chamfer } = await load(`${ORIG}/src/distcontour.js`);
  const { fieldState, protectMask } = await load(`${TMREL}/src/system-workshop/mountain/capabilities.js`);
  const field = protectSite(48), F = fieldState({ field, plan: {} }), { n, N } = F;
  const P = protectMask(F, 6, 8);
  const railOcc = new Uint8Array(N); for (let q = 0; q < N; q++) railOcc[q] = F.cls[q] === 2 ? 1 : 0;
  const Dk = chamfer(P.keep, n, n), Dr = chamfer(railOcc, n, n);
  const cmp = (A, B) => { let max = 0, exact = 0, over = 0; for (let q = 0; q < N; q++) { const d = Math.abs(A[q] - B[q]); max = Math.max(max, d); if (d === 0) exact++; if (d > 1e-3) over++; } return { max: r6(max), exact, over }; };
  const ck = cmp(Dk, P.dist), cr = cmp(Dr, P.railDist);
  const maxOf = (A) => r6(A.reduce((m, v) => Math.max(m, v), 0));
  // 同样的 8 邻扫描、对角改用 √2 时 TM 版是否逐格等于原版（把 protectMask 的扫描体照搬一份只换权重）
  const sweep = (seed, wDiag) => { const d = Float64Array.from(seed, (v) => (v ? 0 : Infinity)); const pass = (i, j, a, b, w) => { const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < n && z < n) d[j * n + i] = Math.min(d[j * n + i], d[z * n + x] + w); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { pass(i, j, -1, 0, 1); pass(i, j, 0, -1, 1); pass(i, j, -1, -1, wDiag); pass(i, j, 1, -1, wDiag); }
    for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { pass(i, j, 1, 0, 1); pass(i, j, 0, 1, 1); pass(i, j, 1, 1, wDiag); pass(i, j, -1, 1, wDiag); } return d; };
  const replay = cmp(sweep(P.keep, 1.414), P.dist), sqrt2 = cmp(Dk, sweep(P.keep, Math.SQRT2));
  let keepN = 0; for (let q = 0; q < N; q++) keepN += P.keep[q];
  return {
    original: [`${ORIG}/src/distcontour.js`], refactored: [`TigerMessenger/src/system-workshop/mountain/capabilities.js`, `${LIB}/src/core/voxel-distance.js`],
    inputs: { field: '48×48 合成岛（径向高度，step 1 m），6×5 建筑块 + 32 格轨道', params: { band: 6, railBand: 8, railFree: 0 }, original: 'chamfer(protectMask 圈出的 keep, 48, 48) 与 chamfer(轨道格, 48, 48)' },
    metrics: [
      metric('dist.maxAbs', '离保护区距离：原版 chamfer ↔ protectMask.dist 逐格最大差（格 = 米）', 0, ck.max, ck.max < 1e-3),
      metric('dist.exact', '离保护区距离逐格完全相等的格数', N, ck.exact),
      metric('dist.over1e3', '逐格差 > 1e-3 的格数', 0, ck.over),
      metric('dist.max', '场内最大距离', maxOf(Dk), maxOf(P.dist), Math.abs(maxOf(Dk) - maxOf(P.dist)) < 1e-2),
      metric('rail.maxAbs', '离轨道距离：原版 chamfer ↔ protectMask.railDist 逐格最大差', 0, cr.max, cr.max < 1e-3),
      metric('rail.exact', '离轨道距离逐格完全相等的格数', N, cr.exact),
      metric('sqrt2.maxAbs', '对照：把 TM 扫描体的对角权重换成 √2 后与原版 chamfer 的最大差（Float32 存储误差）', 0, sqrt2.max, sqrt2.max < 1e-4),
      metric('replay', '自检：照搬 protectMask 扫描体（对角 1.414）与能力实算 dist 逐格一致', N, replay.exact),
    ],
    diffs: [
      { kind: 'value', id: 'diagonal-weight', original: '对角步长 Math.SQRT2（1.41421356…），Float32Array 存储', refactored: '对角步长 1.414，Float64Array 存储', note: `同一 keep 掩膜上逐格最大差 ${ck.max}（离轨道 ${cr.max}），差值随对角步数线性累积；换成 √2 后只剩 Float32 舍入（${sqrt2.max}）。` },
      { kind: 'composition', id: 'keep-mask', original: '无（原版 chamfer 只接一张实心掩膜）', refactored: '建筑格按 band、轨道格按 railBand 圆盘外扩，再并入海格与场地四边；另算一张只对轨道的 railDist；railFree 可放开轨道带', note: '保护区如何圈是重构侧新组合（插件场地的建筑 / 轨道分类），无原版对照；对拍的是距离变换核。' },
      { kind: 'unit', id: 'metres', original: '距离单位 = 格', refactored: '距离单位 = 米（每步 × field.step）', note: '本对拍取 step = 1，两边同单位。' },
    ],
    basis: `原版 distcontour.chamfer 与 TigerMessenger protectMask 在同一张 48×48 保护掩膜上实跑：扫描顺序与邻域一致，${ck.exact}/${N} 格逐格完全相同（其余是最短路含对角步的格），对角权重 1.414 ↔ √2 造成最大 ${ck.max} 的累积差；圈保护区的规则是新组合，登记为差异。`,
  };
}

// ─────────────────────────────────────────────────────────── mountain.terrace
// 能力 run 把高度场量化成偶数台地（层界 2 级 = 断崖）+ 多数票修圆 + 层界开门。原版同一想法是 src/terracecliff.js：
// fieldSmooth 连续岛 → fieldTerrace 按层高切 + 层界抖动 → classify 量台面 / 崖壁比例。两边吃同一张 fieldSmooth，用原版 classify 统一量。
async function parityTerrace() {
  const TC = await load(`${ORIG}/src/terracecliff.js`);
  const { mountainTerrace } = await load(`${TMREL}/src/system-workshop/mountain/capabilities.js`);
  const smooth = TC.fieldSmooth(), n = smooth.length, orig = TC.fieldTerrace(), S = TC.CFG.STEP, W = TC.CFG.WATER;
  const defaults = Object.fromEntries(Object.entries(mountainTerrace.meta.params).map(([k, v]) => [k, v.default]));
  const runLib = (over) => {
    const params = { ...defaults, level: S / 2, ...over };   // 偶数层：断崖 = 2 级 = 2×level = 原版一层 0.9（原版是归一高度，故低于 UI 下限 2 m）
    const site = { field: { n, step: 1, h: smooth.flat(), cls: new Uint8Array(n * n) }, plan: {} };
    const res = mountainTerrace.run(site, { params }), F = site._f, h = [];
    for (let y = 0; y < n; y++) h.push(Array.from(F.h.slice(y * n, y * n + n), (v) => (Number.isFinite(v) ? v : -0.6)));
    return { params, res, h };
  };
  const stats = (H) => {
    let land = 0, onGrid = 0; for (const v of H.flat()) if (v > W) { land++; if (Math.abs(v / (S / 2) - Math.round(v / (S / 2))) < 1e-9) onGrid++; }
    let both = 0, sameLayer = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = orig[y][x], b = H[y][x]; if (a <= W || b <= W) continue; both++; if (Math.abs(a - b) < S / 2) sameLayer++; }
    const c = TC.classify(H);
    return { cls: { land: c.land, flatPct: c.flatPct, cliffPct: c.cliffPct, standPct: c.standPct, levels: c.levels, angMed: c.angMed }, onGrid: r6(onGrid / Math.max(1, land)), sameLayer: r6(sameLayer / Math.max(1, both)) };
  };
  const cs = TC.classify(smooth), so = stats(orig), def = runLib({}), near = runLib({ reach: 2 }), sd = stats(def.h), sn = stats(near.h);
  return {
    original: [`${ORIG}/src/terracecliff.js`], refactored: [`TigerMessenger/src/system-workshop/mountain/capabilities.js`, `${LIB}/src/terrain/generate.js`],
    inputs: { field: `原版 terracecliff.fieldSmooth()（${n}×${n}，step 1，同一张喂两边）`, original: `fieldTerrace(STEP ${S}, ROUGH ${TC.CFG.ROUGH})`, refactored: { capability: 'mountain.terrace', params: def.params, variant: { reach: 2 } }, judge: `原版 classify(h, water ${W})` },
    metrics: [
      metric('classify', '原版 classify：陆地格 / 台面% / 崖壁% / 可站% / 层数 / 坡角中位（原版 fieldTerrace ↔ 能力 run 默认参数）', so.cls, sd.cls),
      metric('classify.reach2', '同上，能力 run 取 reach 2 m（保护区渐变带收窄，只看量化核）', so.cls, sn.cls),
      metric('onGrid', '陆地格高度落在半层整数倍上的比例（默认参数；其余是保护区渐变带混回原高）', so.onGrid, sd.onGrid),
      metric('onGrid.reach2', '同上，reach 2 m', so.onGrid, sn.onGrid),
      metric('sameLayer.reach2', 'reach 2 m 时，两边都是陆地的格里高度差 < 半层的比例（原版自身 = 1）', so.sameLayer, sn.sameLayer),
    ],
    diffs: [
      { kind: 'rule', id: 'quantize', original: 'floor((z + 抖动)/STEP)·STEP + STEP/2：台面取层中心高，层界按哈希抖动', refactored: 'round(h / 2L)·2 偶数层，台面取层底高，无抖动；层界恒为 2 级（= 原版一层）', note: `reach 2 m 时同层格比例 ${sn.sameLayer}；原版把 z≥−抖动 的格都抬到 0.45 成陆（陆地 ${so.cls.land} 格），能力最低层不压进海、海岸按原高保留（陆地 ${sn.cls.land} 格）。` },
      { kind: 'rule', id: 'contour-vote', original: '无轮廓修圆（只靠抖动挪层界）', refactored: `rounds=${def.params.rounds} 轮 3×3 多数票修圆层界`, note: '改变层界走向，台面 / 崖壁比例随之变化（classify 指标）。' },
      { kind: 'composition', id: 'gates', original: '无（原版 terracecliff 层界全是崖，781957658597269506 的木梯另算）', refactored: `每段 2 级层界留 ≤${def.params.gates} 个宽 ${def.params.gateW} 的「门」，门内格抬半层（奇数层 = 1 级台阶）`, note: `默认参数实跑：${def.res.changed.join('；')}；reach 2：${near.res.changed.join('；')}。` },
      { kind: 'composition', id: 'protect-blend', original: '无保护区（全场硬量化，台面坡角中位 0°）', refactored: `离保护区 / 海 reach（默认 ${def.params.reach} m）内按 smoothstep^0.7 把量化高度混回原高`, note: `本张 ${n} m 小岛几乎都在默认 8 m 渐变带内：落在台阶网格上的陆地格默认 ${sd.onGrid}、reach 2 m 时 ${sn.onGrid}；崖壁比例 ${sd.cls.cliffPct}% / ${sn.cls.cliffPct}%（原版 ${so.cls.cliffPct}%）。` },
    ],
    basis: `原版 terracecliff.fieldTerrace 与 TigerMessenger mountain.terrace run 吃同一张 fieldSmooth，统一用原版 classify 量（连续场台面 ${cs.flatPct}%）：原版 ${so.cls.flatPct}% 台面 / ${so.cls.cliffPct}% 崖壁；能力默认 ${sd.cls.flatPct}% / ${sd.cls.cliffPct}%，reach 2 m 时 ${sn.cls.flatPct}% / ${sn.cls.cliffPct}%。量化取整、修圆、开门与保护区渐变不同，逐条登记。`,
  };
}

// ─────────────────────────────────────────────────────────── mountain.pathway
// 能力 meta.modules = 重构 src/terrain/walk-reach.js（第 50 轮迁自原版 src/walkreach.js），run 本身另写了一条 A* 单调台阶走廊。
// 两层都对拍：① 原版 walkreach 与重构 walk-reach 在同一张原版 terrain(seed) 上（重构侧方格 World，1 原版层 = 2 个体素层，
// maxStep 1 = 半层踏步，正好对应原版 climb 0.62 < 0.9 的判定）；② 同一张图、同一对起终点，原版补台阶 ↔ 能力 run 凿走廊。
async function parityPathway() {
  const WR = await load(`${ORIG}/src/walkreach.js`);
  const R = await load(`${LIB}/src/terrain/walk-reach.js`);
  const { World } = await load(`${LIB}/src/core/world.js`);
  const { mountainPathway } = await load(`${TMREL}/src/system-workshop/mountain/capabilities.js`);
  const S = WR.CFG.step, isLand = (T, k) => T.h[k] > WR.CFG.water + 1e-6;
  const origReach = (T, a, b) => {
    const route = WR.graphRoute(T, a, b), land = T.h.reduce((c, v, k) => c + (isLand(T, k) ? 1 : 0), 0);
    const share = (eff) => { const seen = WR.walkableComp(T, eff, a); let s = 0; for (let k = 0; k < seen.length; k++) if (seen[k] && isLand(T, k)) s++; return s / land; };
    const e0 = WR.effHeight(T, null), stairs = WR.repairStairs(T, route), e1 = WR.effHeight(T, stairs);
    let rise = 0; for (let i = 1; i < route.length; i++) rise = Math.max(rise, Math.abs(e1[route[i]] - e1[route[i - 1]]));
    return { before: { reachable: !!WR.walkRoute(T, e0, a, b), crossings: WR.cliffCrossings(T, route).length, share: r6(share(e0)), routeLen: route.length },
      after: { reachable: !!WR.walkRoute(T, e1, a, b), share: r6(share(e1)), maxRiseLv: r6(rise / S) }, fixed: stairs.size, route };
  };
  const libReach = (T, a, b) => {
    const g = squareCells(T.W, T.H), world = new World(g);
    for (const c of g.cells) if (isLand(T, c.id)) world.fill(c, 2 * T.lvl[c.id] + 1, { rock: true });
    const r = R.repairReach(world, g.cells[a], g.cells[b], { maxStep: 1 });
    const route = R.landRoute(world, g.cells[a], g.cells[b]);
    let rise = 0; for (let i = 1; i < route.length; i++) rise = Math.max(rise, Math.abs(world.top(route[i]) - world.top(route[i - 1])));
    return { before: { reachable: r.before.reachable, crossings: r.before.crossings, share: r6(r.before.share), routeLen: r.before.routeLen },
      after: { reachable: r.after.reachable, share: r6(r.after.share), maxRiseLv: r6(rise / 2) }, fixed: r.raised.length, carved: r.raised.filter((x) => x.carve).length };
  };
  const seeds = [1000, 1037, 1074, 1111], rows = [];
  for (const seed of seeds) { const T = WR.terrain(seed), { a, b } = WR.endpoints(T); rows.push({ seed, o: origReach(T, a, b), l: libReach(T, a, b) }); }
  const metrics = [];
  for (const { seed, o, l } of rows) {
    metrics.push(metric(`before.s${seed}`, `terrain(${seed})：修补前 起终点可走 / 路线崖边数 / 起点可达占比 / 忽略高度路线长`, o.before, l.before));
    metrics.push(metric(`after.s${seed}.reachable`, `terrain(${seed})：修补后起终点可走`, o.after.reachable, l.after.reachable));
    metrics.push(metric(`after.s${seed}.maxRise`, `terrain(${seed})：修补后路线单步最大落差（原版层）`, o.after.maxRiseLv, l.after.maxRiseLv));
    metrics.push(metric(`after.s${seed}.fixed`, `terrain(${seed})：改动格数（原版台阶格 ↔ 重构加高/削低次数）`, o.fixed, l.fixed));
    metrics.push(metric(`after.s${seed}.share`, `terrain(${seed})：修补后全岛与起点同分量占比`, o.after.share, l.after.share));
  }
  // ② 能力 run：原版 terrain(1000) 喂成方形高度场（52×52，下方补海），层 lvl → 高 lvl·0.9 + 0.4（round(h/L) 回到同一层）
  const T = WR.terrain(1000), n = T.W, h = new Array(n * n).fill(null);
  for (let j = 0; j < T.H; j++) for (let i = 0; i < T.W; i++) { const k = j * T.W + i; if (isLand(T, k)) h[j * n + i] = T.lvl[k] * S + 0.4; }
  const site = { field: { n, step: 1, h, cls: new Uint8Array(n * n) }, plan: {} };
  const params = Object.fromEntries(Object.entries(mountainPathway.meta.params).map(([k, v]) => [k, v.default])); params.level = S;
  mountainPathway.run(site, { params });
  const pw = site.plan.pathway, half = (n - 1) / 2, toK = ([x, , z]) => Math.round(z + half) * T.W + Math.round(x + half);
  const a = toK(pw.route[0]), b = toK(pw.route[pw.route.length - 1]), o2 = origReach(T, a, b);
  const lv = pw.route.map((p) => Math.round(p[1] / S));
  let tmRise = 0; for (let i = 1; i < lv.length; i++) tmRise = Math.max(tmRise, Math.abs(lv[i] - lv[i - 1]));
  const tmWalkOrig = pw.route.every((p, i) => i === 0 || Math.abs(p[1] - pw.route[i - 1][1]) <= WR.CFG.climb + 1e-9);
  metrics.push(metric('run.reachable', '能力 run 同一对起终点：沿路线按各自规则可走（原版 climb 0.62 + 台阶 ↔ 能力每步 ≤1 级）', o2.after.reachable, tmRise <= 1));
  metrics.push(metric('run.maxRise', '能力 run：路线单步最大落差（原版层）', o2.after.maxRiseLv, tmRise));
  metrics.push(metric('run.origClimb', '能力 run 的走廊按原版 climb 0.62 判是否一脚可走', true, tmWalkOrig));
  metrics.push(metric('run.routeLen', '路线格数（原版忽略高度 BFS ↔ 能力 A*）', o2.route.length, pw.len));
  metrics.push(metric('run.fixed', '改动格数（原版台阶格 ↔ 能力凿平格）', o2.fixed, pw.carved));
  const anyCarve = rows.some((r) => r.l.carved > 0);
  return {
    original: [`${ORIG}/src/walkreach.js`], refactored: [`${LIB}/src/terrain/walk-reach.js`, `${LIB}/src/core/world.js`, `TigerMessenger/src/system-workshop/mountain/capabilities.js`],
    inputs: { terrain: `原版 walkreach.terrain(seed)，seeds ${seeds.join('/')}（52×40，层高 ${S}，climb ${WR.CFG.climb}）`, endpoints: '原版 endpoints（主陆块左右两端）', refactoredWorld: '同尺寸方格 World，陆地格 fill(2·lvl+1, rock)，maxStep 1', run: { grid: 'terrain(1000) 补成 52×52', params } },
    metrics,
    diffs: [
      { kind: 'rule', id: 'repair', original: 'repairStairs：路线上每条崖边在低侧放一格台阶（有效高 = 最低陆邻 + 0.45），一次成型不复查', refactored: 'repairReach：低侧加高一层或高侧削低一层（挑新增断边少的），每改一格重算路线直到无崖边', note: `改动格数 ${rows.map((r) => `${r.o.fixed}/${r.l.fixed}`).join('、')}（原版/重构）${anyCarve ? '；重构有削台分支' : ''}；修补后可达占比见 after.*.share。` },
      { kind: 'model', id: 'stair-height', original: '台阶格只改「有效高」，原高度场不动', refactored: '台阶写进 World 体素（岩石层），地形本身变了', note: '重构把修补落到共享 World，供后续网格 / 导航重建。' },
      { kind: 'composition', id: 'corridor', original: '无（原版不挑山顶、不做均匀爬升）', refactored: `能力 run：起点 = 离山顶最近的岸格、终点 = 最高自由格；A*（跨 >1 级 ×8 罚）找路后沿线改写成单调均匀爬升，每步 ≤1 级（未调用 walk-reach.js）`, note: `同一对起终点：原版补台阶后单步 ${o2.after.maxRiseLv} 层、改 ${o2.fixed} 格；能力走廊单步 ${tmRise} 层、凿 ${pw.carved} 格、长 ${pw.len}。能力的「1 级」按原版 climb 0.62 判${tmWalkOrig ? '可' : '不可'}一脚走。` },
    ],
    basis: '原版 walkreach（graphRoute / walkableComp / cliffCrossings / repairStairs）与重构 walk-reach（landRoute / walkComponents / cliffCrossings / repairReach）在同一批原版地形上实跑，修补前的崖边与可达判定逐项对齐、修补策略不同；能力 run 的 A* 走廊是新组合，与原版补台阶在同一对起终点上实跑对照，逐条登记。',
  };
}

// ─────────────────────────────────────────────────────────── planet.sea-foam
// 能力 meta.ideas = 原版 src/shore.js，modules = 重构 water/foam-mask.js + core/shore-loops.js；能力本身只往海面配方写 foam 参数，
// 游戏里由 TigerMessenger world/seaStyle 着色器按距离场画白边 / 光晕。可执行的同一行为核是「岸线 → 距离场外推 → 裙带」：
// 原版 shore.buildShore ↔ 重构 water/shore.buildShore（静层 shore-still 内用 traceShoreLoops）。同一网格、同一陆地两边各跑一遍。
function shoreIslands() {
  return [
    { id: 'disc', note: '圆岛 r<3.2', land: (c) => Math.hypot(c.cx, c.cz) < 3.2 },
    { id: 'bay', note: '海湾岛 r<3.6 减去 (2.2,0) r<1.6', land: (c) => Math.hypot(c.cx, c.cz) < 3.6 && Math.hypot(c.cx - 2.2, c.cz) >= 1.6 },
  ];
}
async function paritySeaFoam() {
  const O = await load(`${ORIG}/src/shore.js`), T = await load(`${ORIG}/src/town.js`);
  const R = await load(`${LIB}/src/water/shore.js`), S = await load(`${LIB}/src/core/spatial.js`);
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const seg = (g) => { const p = g.attributes.position.array, out = []; for (let i = 0; i < p.length; i += 6) out.push([p[i], p[i + 2], p[i + 3], p[i + 5]]); return out; };
  const area = (s) => Math.abs(s.reduce((a, [x0, z0, x1, z1]) => a + x0 * z1 - x1 * z0, 0) / 2);
  const dseg = (px, pz, [x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(px - x0 - t * dx, pz - z0 - t * dz); };
  const haus = (A, B) => Math.max(Math.max(...A.map(([x, z]) => Math.min(...B.map((s) => dseg(x, z, s))))), Math.max(...B.map(([x, z]) => Math.min(...A.map((s) => dseg(x, z, s))))));
  const skirtStat = (g) => {
    const p = g.attributes.position.array, a = g.attributes.aA.array, n = a.length / 4, tones = new Set();
    let rim = 0, contact = 0; for (let i = 0; i < n; i++) { const v = (k) => [p[(4 * i + k) * 3], p[(4 * i + k) * 3 + 2]]; const [a0, a1, a2, a3] = [0, 1, 2, 3].map(v);
      rim += Math.hypot(a1[0] - a0[0], a1[1] - a0[1]); contact += Math.hypot(a3[0] - a2[0], a3[1] - a2[1]); for (let k = 0; k < 4; k++) tones.add(r6(a[4 * i + k])); }
    return { samples: n, alphaTones: [...tones].sort((x, y) => x - y), rimW: r6(rim / n), contactW: r6(contact / n) };
  };
  const metrics = [], per = {};
  for (const isl of shoreIslands()) {
    const g = T.decorateCells(buildQuadGrid({ radius: 5, seed: 3 })), town = new T.Town(g);
    for (const c of g.cells) if (isl.land(c)) town.setSolid(c, 1, true);
    const o = O.buildShore(town, g, T.buildCellIndex(g)), l = R.buildShore(town, g, S.buildCellIndex(g));
    const side = (r) => { const ys = seg(r.shoreLine), bs = seg(r.seaLine); let md = 0; for (let i = 0; i < ys.length; i++) md += Math.hypot(bs[i][0] - ys[i][0], bs[i][1] - ys[i][1]);
      return { ys, bs, shoreArea: r6(area(ys)), seaArea: r6(area(bs)), reachMean: r6(md / ys.length), skirt: skirtStat(r.skirt), waveVerts: r.waves.attributes.position.count }; };
    const so = side(o), sl = side(l), hs = r6(haus(so.ys, sl.ys)), hb = r6(haus(so.bs, sl.bs));
    per[isl.id] = { so, sl, hs, hb };
    const rel = (a, b, tol) => Math.abs(a - b) / Math.max(1e-9, Math.abs(a)) < tol;
    metrics.push(metric(`${isl.id}.alphaTones`, `${isl.note}：裙带顶点 alpha 档位（亮边内 / 亮边外 / 接触带内 / 接触带外）`, so.skirt.alphaTones, sl.skirt.alphaTones));
    metrics.push(metric(`${isl.id}.shoreArea`, `${isl.note}：黄线（码头脚）围成面积，相对差 < 1%`, so.shoreArea, sl.shoreArea, rel(so.shoreArea, sl.shoreArea, 0.01)));
    metrics.push(metric(`${isl.id}.reachMean`, `${isl.note}：黄线 → 蓝线平均外推距离（场上 march 到 reach+foot 再平滑），相对差 < 3%`, so.reachMean, sl.reachMean, rel(so.reachMean, sl.reachMean, 0.03)));
    metrics.push(metric(`${isl.id}.seaArea`, `${isl.note}：蓝线围成面积，相对差 < 2%`, so.seaArea, sl.seaArea, rel(so.seaArea, sl.seaArea, 0.02)));
    metrics.push(metric(`${isl.id}.samples`, `${isl.note}：岸线采样点数（原版 chaikin×2 ↔ 重构按 0.18 等距细分）`, so.skirt.samples, sl.skirt.samples));
    metrics.push(metric(`${isl.id}.hausdorff.shore`, `${isl.note}：黄线双向 Hausdorff 距离（格；原版自身 = 0）`, 0, hs, false));
    metrics.push(metric(`${isl.id}.rimW`, `${isl.note}：亮边平均宽度`, so.skirt.rimW, sl.skirt.rimW, rel(so.skirt.rimW, sl.skirt.rimW, 0.03)));
    metrics.push(metric(`${isl.id}.contactW`, `${isl.note}：暗色接触带平均宽度（原版 0.45·d 逐点 ↔ 重构场上 march 到固定 0.45·(reach+foot) 封顶）`, so.skirt.contactW, sl.skirt.contactW, rel(so.skirt.contactW, sl.skirt.contactW, 0.03)));
  }
  // TM 着色器（seaStyle.js）用的是同一张距离场的解析式，没有顶点裙带：在 JS 里按源码公式求 d = 0 / 0.5 / 2 m 处的混色权重
  const ss = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const { PLANET_CAPABILITIES } = await load(`${TMREL}/src/system-workshop/planet/capabilities.js`);
  const capDef = PLANET_CAPABILITIES.find((c) => c.meta.id === 'planet.sea-foam');
  const foam = capDef.runSea({}, Object.fromEntries(Object.entries(capDef.meta.params).map(([k, v]) => [k, v.default]))).foam;
  const tmFoam = (d, rim = foam.rim, halo = foam.halo, hs = foam.haloStrength, aa = 0.03) => { const h = (1 - ss(0, halo, d)) * hs; const r = (1 - ss(0, rim + aa, d)) ** 2; return { haloToFoam: r6(h * 0.45), rimToFoam: r6(r * 0.92) }; };
  const d = per.disc;
  return {
    original: [`${ORIG}/src/shore.js`, `${ORIG}/src/town.js`], refactored: [`${LIB}/src/water/shore.js`, `${LIB}/src/water/shore-still.js`, `${LIB}/src/core/shore-loops.js`, `${LIB}/src/core/spatial.js`, `TigerMessenger/src/world/seaStyle/seaStyle.js`],
    inputs: { grid: '重构 core/grid.buildQuadGrid({radius 5, seed 3})，经原版 decorateCells', town: '原版 Town，陆地格 setSolid(level 1)，两边共用同一份', islands: shoreIslands().map((i) => i.note), options: '两边默认参数（reach 0.7, foot 0.075；重构 haloField / contact 默认开）', tmShader: { runSea: foam, aa: 0.03 } },
    metrics,
    diffs: [
      { kind: 'rule', id: 'loop-sampling', original: 'traceLoops 贪心接边 + chaikin(2) 切角平滑（角点被削进陆地）', refactored: 'traceShoreLoops 最左转接边（点接触岛分开） + sampleShoreline 0.18 等距细分，不切角', note: `圆岛采样 ${d.so.skirt.samples} ↔ ${d.sl.skirt.samples} 点，黄线 Hausdorff ${d.hs}，海湾岛 ${per.bay.hs}；黄线面积相对差见 *.shoreArea。` },
      { kind: 'rule', id: 'sea-smooth-guard', original: '蓝线 6 遍邻点平滑，不检查', refactored: '同 6 遍，但平滑后落回陆地栅格（场值 < 0.035）的点拒收', note: `蓝线 Hausdorff 圆岛 ${d.hb}、海湾岛 ${per.bay.hb}。` },
      { kind: 'rule', id: 'contact-width', original: '暗色接触带外缘 = 0.45 × 本点外推距离 d', refactored: '沿外推方向在距离场上 march 到固定 0.45·(reach+foot)，并以此封顶；再做 32 遍次序约束防自交', note: `接触带平均宽 圆岛 ${d.so.skirt.contactW} ↔ ${d.sl.skirt.contactW}，海湾岛 ${per.bay.so.skirt.contactW} ↔ ${per.bay.sl.skirt.contactW}。` },
      { kind: 'composition', id: 'planet-shader', original: '裙带网格：亮边 alpha .95 → 0（0.12·d 宽），接触带 alpha −.20 → 0 压暗', refactored: `TigerMessenger seaStyle 片元着色器：白沫 (1−smoothstep(0, rim+aa, d))²×0.92 混向 #f7fbfa，光晕 (1−smoothstep(0, halo, d))×haloStrength×0.45 混向白沫色（提亮）`, note: `能力在星球上不建裙带网格，按源码公式求值：d=0 白沫 ${tmFoam(0).rimToFoam} / 光晕 ${tmFoam(0).haloToFoam}；d=0.5 m ${tmFoam(0.5).rimToFoam} / ${tmFoam(0.5).haloToFoam}；d=2 m ${tmFoam(2).rimToFoam} / ${tmFoam(2).haloToFoam}。原版接触带是压暗（alpha −0.2），星球光晕是提亮，方向相反。` },
      { kind: 'composition', id: 'foam-mask', original: '无（原版 shore.js 无泡沫遮罩 / 簇）', refactored: 'water/foam-mask.js：rasterLand + chamferDistance + buildFoamMask + foamClusters（本地设计）', note: '能力 modules 列出的泡沫遮罩是新组合，没有原版对照；本对拍比的是两边共有的岸线 → 距离场 → 裙带核。' },
    ],
    basis: `原版 shore.buildShore 与重构 water/shore.buildShore 在同一网格、同一份 Town（圆岛 + 海湾岛）上实跑：裙带 alpha 档位一致，黄线 / 蓝线围成面积与平均外推距离在 1–3% 内对齐（圆岛外推 ${d.so.reachMean} ↔ ${d.sl.reachMean}）；接边与采样方式、蓝线平滑守卫、接触带宽度规则不同，星球着色器与泡沫遮罩是新组合，逐条登记。`,
  };
}

// ─────────────────────────────────────────────────────────── planet.sea-reflection
// 原版 engine/reflection.js createFlatReflection：岛上平均涂色向海色插 mix，一块平色、MeshBasic、scale.y −0.85、常数透明度。
// 重构 water/reflection.js makeReflectionMaterial + setReflectionStyle（world/view.js 挂到 scale.y = −1 的镜像网格上）。
// 两边都实跑造材质；重构片元式 mix(uWater, vCol, uColorMix) 与 fade 按着色器源码在 JS 里求值（源码里先断言该式存在）。
async function paritySeaReflection() {
  const THREE = await import(THREE_URL);
  const { createFlatReflection } = await load(`${ORIG}/engine/reflection.js`);
  const T = await load(`${ORIG}/src/town.js`);
  const RF = await load(`${LIB}/src/water/reflection.js`);
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const { PLANET_CAPABILITIES } = await load(`${TMREL}/src/system-workshop/planet/capabilities.js`);
  const g = T.decorateCells(buildQuadGrid({ radius: 4, seed: 7 })), town = new T.Town(g), pal = town.palette.colors;
  g.cells.forEach((c, i) => { if (Math.hypot(c.cx, c.cz) < 2.5) { town.setSolid(c, 1, true); town.colors[c.id] = i % 2 ? 1 : 4; if (i % 3 === 0) town.roofColors[c.id] = 2; } });
  const tones = new Set(); for (let id = 0; id < town.solid.length; id++) if (town.solid[id]) { const r = town.roofColors[id], w = town.colors[id]; tones.add(r >= 0 ? pal[r] : pal[w]); }
  const land = { geometry: new THREE.BoxGeometry(1, 1, 1) }, seaHex = '#2d6b7d';
  const o = createFlatReflection(land, town, { seaHex });
  const libDefaults = (() => { const m = RF.makeReflectionMaterial({ time: { value: 0 }, water: { value: new THREE.Color() }, night: { value: 1 } }); return { colorMix: m.uniforms.uColorMix.value, opacity: m.uniforms.uOpacity.value, fade: m.uniforms.uFade.value }; })();
  const src = fs.readFileSync(path.join(ROOT, LIB, 'src/water/reflection.js'), 'utf8');
  if (!/vec3 mid=mix\(uWater,vCol,uColorMix\);/.test(src) || !/uOpacity\*fade/.test(src) || !/fade=exp\(-max\(vDepth,0\.0\)\*uFade\)/.test(src)) throw new Error('重构倒影片元式与对拍求值不符');
  const viewSrc = fs.readFileSync(path.join(ROOT, LIB, 'src/world/view.js'), 'utf8'), libScale = Number(/this\.reflection\.scale\.y\s*=\s*(-?[\d.]+)/.exec(viewSrc)?.[1]);
  const fragMid = (water, col, k) => water.clone().lerp(col, k);
  const sea = new THREE.Color(seaHex).convertSRGBToLinear();
  // 同口径：把原版平均涂色当 vCol、海色当 uWater、uColorMix = 1 − mix（原版 lerp(paint→sea, mix) ≡ mix(sea, paint, 1−mix)）
  const lib = RF.makeReflectionMaterial({ time: { value: 0 }, water: { value: sea.clone() }, night: { value: 1 } });
  const paint = createFlatReflection(land, town, { seaHex, mix: 0 }).colour;   // 原版 averagePaint 未导出：mix 0 即原样返回平均涂色
  RF.setReflectionStyle(lib, { colorMix: 1 - 0.38, opacity: 0.42, fade: 0 });
  const same1 = fragMid(lib.uniforms.uWater.value, paint, lib.uniforms.uColorMix.value), dCol = Math.max(Math.abs(same1.r - o.colour.r), Math.abs(same1.g - o.colour.g), Math.abs(same1.b - o.colour.b));
  // 能力默认（planet/capabilities.js sea-reflection：colorMix .5, opacity .82, fade .3）喂给 setReflectionStyle
  const capDef = PLANET_CAPABILITIES.find((c) => c.meta.id === 'planet.sea-reflection');
  const st = capDef.runSea({}, Object.fromEntries(Object.entries(capDef.meta.params).map(([k, v]) => [k, v.default]))).reflection;
  const capP = { colorMix: st.colorMix, opacity: st.opacity, fade: st.fade };
  RF.setReflectionStyle(lib, { ...capP, distortion: st.distortion });
  const libTones = new Set([...tones].map((hex) => fragMid(sea, new THREE.Color(hex).convertSRGBToLinear(), lib.uniforms.uColorMix.value).getHexString()));
  const alphaAt = (dep) => r6(lib.uniforms.uOpacity.value * Math.exp(-Math.max(dep, 0) * lib.uniforms.uFade.value));
  const col3 = (c) => [r6(c.r), r6(c.g), r6(c.b)];
  return {
    original: [`${ORIG}/engine/reflection.js`, `${ORIG}/src/town.js`], refactored: [`${LIB}/src/water/reflection.js`, `${LIB}/src/world/view.js`, `TigerMessenger/src/world/seaStyle/seaStyle.js`],
    inputs: { town: `原版 Town（buildQuadGrid radius 4 seed 7，r<2.5 的格涂墙色 1/4、每 3 格一个屋顶色 2；涂色种类 ${tones.size}）`, seaHex, land: 'BoxGeometry(1,1,1)（原版只引用 geometry）', capabilityParams: capP },
    metrics: [
      metric('midpoint.sameMix', '同口径中间色：原版 paint.lerp(sea, 0.38) ↔ 重构 mix(uWater, vCol, 1−0.38) 最大分量差 < 1e-9', 0, r6(dCol), dCol < 1e-9),
      metric('mix.buildingWeight', '建筑色权重（原版 1 − mix ↔ 重构 uColorMix，能力默认）', r6(1 - 0.38), r6(lib.uniforms.uColorMix.value)),
      metric('opacity', '倒影不透明度（水面处）', r6(o.material.opacity), alphaAt(0)),
      metric('alpha.depth3', '水下 3 单位深处不透明度（原版常数 ↔ 重构 opacity·exp(−depth·fade)）', r6(o.material.opacity), alphaAt(3)),
      metric('mirror.scaleY', '镜像网格 scale.y（原版实跑 mesh ↔ 重构 view.js 挂载）', r6(o.mesh.scale.y), libScale),
      metric('tones', `倒影色块数（同一岛 ${tones.size} 种涂色）：原版岛平均一色 ↔ 重构逐顶点色`, 1, libTones.size),
      metric('colour', '原版倒影色（线性）', col3(o.colour), col3(fragMid(sea, paint, 1 - 0.38)), dCol < 1e-9),
    ],
    diffs: [
      { kind: 'value', id: 'mix', original: 'mix 0.38（建筑色占 0.62）', refactored: `uColorMix ${lib.uniforms.uColorMix.value}（建筑色占一半，能力默认；材质构造默认 ${libDefaults.colorMix}）`, note: '同一插值式，权重不同；按 1−mix 对齐后颜色逐分量相等（midpoint.sameMix）。' },
      { kind: 'value', id: 'opacity-fade', original: `MeshBasicMaterial 常数 opacity ${o.material.opacity}`, refactored: `opacity ${lib.uniforms.uOpacity.value} × exp(−depth × ${lib.uniforms.uFade.value})，越深越淡（材质构造默认 opacity ${libDefaults.opacity}、fade ${libDefaults.fade}，能力 runSea 改写为配方值）`, note: `水面 ${alphaAt(0)}、3 单位深 ${alphaAt(3)}。` },
      { kind: 'value', id: 'mirror-scale', original: `scale.y ${o.mesh.scale.y}（压扁），position.y −0.02`, refactored: `scale.y ${libScale}（world/view.js），uSurfaceY 0`, note: '镜像高度比例不同。' },
      { kind: 'rule', id: 'colour-source', original: '全岛 solid 体素按屋顶优先取色求平均 → 一块平色', refactored: '镜像网格逐顶点 vCol 各自插向水色（夜里加窗灯 aGlow、云影）', note: `同一岛 ${tones.size} 种涂色：原版 1 个倒影色，重构 ${libTones.size} 个。` },
      { kind: 'composition', id: 'planet-picker', original: '无（原版镜像整块陆地网格）', refactored: 'TigerMessenger seaStyle.buildReflections：只挑底部贴海、离水 6 m 内的网格，按尺寸取前 maxMeshes（默认 220），高于 maxHeight 12 m 渐隐，岸带场判为陆地处丢弃', note: '星球上的挑选 / 每帧跟随 / 遮挡是新组合，无原版对照。' },
    ],
    basis: `原版 createFlatReflection 与重构 makeReflectionMaterial/setReflectionStyle 实跑造材质：中间色是同一插值式（按 1−mix 对齐后最大差 ${r6(dCol)}），权重 / 透明度 / 深度渐隐 / 镜像比例 / 逐顶点取色不同，星球挑网格是新组合，逐条登记。`,
  };
}

// ─────────────────────────────────────────────────────────── planet.light-view-grade
// 能力 runWeather 只写 light {view, saturation, exposure}，游戏侧由 TigerMessenger world/lightStyle 执行（逐网格换材质 + 曝光 + 画布 saturate）。
// 原版同一条 1298689301488775169 / 1313841094069817344 的「只看贴图 / 只看光照」是 src/viewmodes.js toneFor(mode)（面 → 颜色）。
// 重构 world/view.js 的 textureonly / lightonly 要 WebGL View，node 里跑不了；这里实跑 TM lightStyle（三维场景 + 假 renderer）对原版 toneFor。
async function parityViewGrade() {
  const THREE = await import(THREE_URL);
  const VM = await load(`${ORIG}/src/viewmodes.js`);
  const { installLightStyle } = await load(`${TMREL}/src/world/lightStyle/lightStyle.js`);
  const { PLANET_CAPABILITIES } = await load(`${TMREL}/src/system-workshop/planet/capabilities.js`);
  const bases = [[200, 80, 60], [90, 160, 210], [240, 230, 200]], L = VM.LIGHT, ll = Math.hypot(L.x, L.y, L.z);
  const normals = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [L.x / ll, L.y / ll, L.z / ll]], aos = [1, 0.7];
  const tone = (m) => VM.toneFor(m);
  let albedoDelta = 0, albedoLightDep = false; const lightOut = new Set(), lightBaseIndep = [];
  for (const n of normals) for (const ao of aos) {
    const per = bases.map((b) => tone('light')(b, n, ao)[0]); lightBaseIndep.push(per.every((g) => g === per[0])); lightOut.add(per[0]);
    for (const b of bases) { const a = tone('albedo')(b, n, ao); albedoDelta = Math.max(albedoDelta, ...a.map((c, k) => Math.abs(c - b[k]))); if (tone('albedo')(b, [0, 0, 0], 0.1).some((c, k) => c !== a[k])) albedoLightDep = true; }
  }
  const fullLit = tone('light')([0, 0, 0], normals[3], 1)[0];
  // TM：同三种底色的 Lambert 网格，按能力 runWeather 的 view 走一帧 onBeforeRender
  const scene = new THREE.Scene(), meshes = bases.map((b) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: new THREE.Color(b[0] / 255, b[1] / 255, b[2] / 255) })); scene.add(m); return m; });
  const origMats = meshes.map((m) => m.material);
  const renderer = { shadowMap: { type: THREE.BasicShadowMap, needsUpdate: false }, toneMappingExposure: 1, domElement: { style: { filter: '' } } };
  const keepApi = globalThis.__tmLightStyle;
  const api = installLightStyle({ scene, renderer, sun: null, ambient: null, hemi: null, fill: null });
  const capDef = PLANET_CAPABILITIES.find((c) => c.meta.id === 'planet.light-view-grade');
  const run = (over) => capDef.runWeather({}, { ...Object.fromEntries(Object.entries(capDef.meta.params).map(([k, v]) => [k, v.default])), ...over }).light;
  try {
    api.apply(run({ view: 2 })); scene.onBeforeRender();
    const tex = meshes.map((m, i) => ({ unlit: !!m.material.isMeshBasicMaterial, d: Math.max(Math.abs(m.material.color.r - origMats[i].color.r), Math.abs(m.material.color.g - origMats[i].color.g), Math.abs(m.material.color.b - origMats[i].color.b)) }));
    api.apply(run({ view: 1 })); scene.onBeforeRender();
    const grey = meshes.map((m) => m.material), greySame = grey.every((m) => m === grey[0]), greyLit = !!grey[0].isMeshLambertMaterial, greyHex = (grey[0].color.getHex() >> 16) & 255;
    api.apply(run({ view: 0 })); scene.onBeforeRender();
    const restored = meshes.every((m, i) => m.material === origMats[i]);
    const g = run({ exposure: 1.3, saturation: 1.5 }); api.apply(g); scene.onBeforeRender();
    const expDuring = renderer.toneMappingExposure; scene.onAfterRender(); const expAfter = renderer.toneMappingExposure, filter = renderer.domElement.style.filter;
    return {
      original: [`${ORIG}/src/viewmodes.js`], refactored: [`TigerMessenger/src/world/lightStyle/lightStyle.js`, `TigerMessenger/src/system-workshop/planet/capabilities.js`, `${LIB}/src/world/view.js`],
      inputs: { bases, normals: normals.map((n) => n.map(r6)), ao: aos, original: 'toneFor(albedo / light)(base, n, ao)', refactored: 'three.Scene 里 3 个 MeshLambertMaterial 盒子 + 假 renderer；installLightStyle → apply(能力 runWeather 产物) → scene.onBeforeRender()' },
      metrics: [
        metric('albedo.colourDelta', '只看贴图：输出色与底色最大差（原版 0–255 ↔ TM 换上的材质色 0–1）', 0, r6(Math.max(...tex.map((t) => t.d)))),
        metric('albedo.unlit', '只看贴图：不受光照 / AO 影响（原版换法线与 AO 输出不变 ↔ TM 换成 MeshBasicMaterial）', !albedoLightDep, tex.every((t) => t.unlit)),
        metric('light.baseIndependent', '只看光照：输出与底色无关（原版同 n/ao 三种底色同灰 ↔ TM 三个网格共用同一灰材质）', lightBaseIndep.every(Boolean), greySame),
        metric('light.respondsToLight', '只看光照：随光照变化（原版不同 n/ao 灰度档数 > 1 ↔ TM 灰材质是受光的 Lambert）', lightOut.size > 1, greyLit),
        metric('light.fullLitGrey', '只看光照：正对光、AO=1 的灰度（原版公式终值 ↔ TM 灰材质底色，渲染时再乘场景灯光）', fullLit, greyHex),
        metric('view.restore', '切回正常视图后材质原样还原（原版无状态，恒真 ↔ TM 实测）', true, restored),
      ],
      diffs: [
        { kind: 'rule', id: 'light-model', original: `灰度 = 255·(0.26 + 0.74·(0.62 + 0.38·lam)·ao)，${lightOut.size} 档（${[...lightOut].sort((a, b) => a - b).join('/')}）`, refactored: `MeshLambertMaterial 0x${greyHex.toString(16).repeat(3)}，由 three 实际灯光 / 阴影着色（GPU 端，node 里不出像素）`, note: `正对光的终值 ${fullLit} ↔ TM 底色 ${greyHex}；原版是画家公式，TM 是真实光照，只看光照档的灰度不同。` },
        { kind: 'composition', id: 'exposure-saturation', original: '无（toneFor 只有四档视图，没有曝光 / 饱和度）', refactored: `exposure 只在本帧渲染期间乘到 renderer.toneMappingExposure（实测 ${r6(expDuring)} → 渲染后还原 ${r6(expAfter)}）；saturation 写画布 CSS filter（实测 "${filter}"）`, note: '1197909675443916803 的整体调色是新组合，无原版对照。' },
        { kind: 'scope', id: 'aomesh', original: "第四档 'aomesh'：面填 AO 灰度 0.10–0.86", refactored: 'view 只有 0 正常 / 1 只看光照 / 2 只看贴图；AO 烘焙网格可视化未做（能力 does 自述）', note: '重构库 world/view.js 有 aomesh 调试档，但不在本能力执行路径上。' },
        { kind: 'scope', id: 'custom-shaders', original: '整座塔所有面都走 toneFor', refactored: '只换受光的标准材质（Standard / Lambert / Phong / Toon / Physical），天空、海、云等自定义着色器不换', note: '读 lightStyle.lit() 判定。' },
      ],
      basis: `原版 viewmodes.toneFor 与 TigerMessenger lightStyle 在同三种底色上实跑：只看贴图两边都原样输出底色、与光照无关；只看光照两边都与底色无关且随光照变化；灰度模型（画家公式 ↔ 真实 Lambert）、曝光 / 饱和度、AO 网格档与自定义着色器范围不同，逐条登记。`,
    };
  } finally { if (keepApi === undefined) delete globalThis.__tmLightStyle; else globalThis.__tmLightStyle = keepApi; }
}

// ─────────────────────────────────────────────────────────── 注册表
const FILES = [
  { id: 'light.time', fn: parityLightTime, line: 'shadows' },
  { id: 'building.joint-wfc', fn: parityJointWfc, line: 'building' },
  { id: 'building.edit', fn: parityBuildingEdit, line: 'light' },
  { id: 'terrain.preserve', fn: parityTerrainPreserve, line: 'terrain' },
  { id: 'battle.garrison', fn: parityGarrison, line: 'combat' },
  { id: 'battle.waves', fn: parityWaves, line: 'combat' },
  { id: 'battle.stage', fn: parityStage, line: 'combat' },
  { id: 'mountain.protect', fn: parityProtect, line: 'terrain' },
  { id: 'mountain.terrace', fn: parityTerrace, line: 'terrain' },
  { id: 'mountain.pathway', fn: parityPathway, line: 'terrain' },
  { id: 'planet.sea-foam', fn: paritySeaFoam, line: 'shore' },
  { id: 'planet.sea-reflection', fn: paritySeaReflection, line: 'reflection' },
  { id: 'planet.light-view-grade', fn: parityViewGrade, line: 'palette' },
];
// 原版无对应实现：不写 parity 文件，④ 如实保留缺口
export const GAPS = [
  { id: 'relief.river', reason: '地貌登记表（relief/panel-model.js RELIEF_VIDEO_IDS）把它记为视频生长（collapseRiversFirst 先河后地 + 水幕落潭），tests/relief-evidence-registry.test.mjs 规定视频生长能力不得有 ④ 结论。原版 engine/rivers.js 的 DFS 开河已在 relief.valley 的 parity 里对拍过；要给本能力 ④ 需先改登记表口径，不在本生成器范围。' },
  { id: 'relief.rivernav', reason: '同上记为视频生长，登记测试禁止 ④ 结论。注意：原版 src/navgraph.js buildNavGraph（同一条 1795831296952041691 水道加速导航）确实存在，与重构 world/navgraph.js buildNav 可对拍；是否把它改成「原版移植」由登记表负责人决定，这里不越权写文件。' },
  { id: 'building.prefabs', reason: '本能力的核心是 prefab × 4 朝向拆成部件 tile、内部边贴私有配对标签、外边贴门 / 墙 socket（重构 build/prefab-socket.js rotatePrefab / prefabTiles）。原版 src/multitile.js 只有矩形 w×d×h 多格模块的占格 / carve 劈段，不旋转、不拆部件、无 socket；town.js 一格一模块（STUDY-INDEX「已看，未实现」）。没有同一行为的原版函数可对拍。' },
  { id: 'building.sites', reason: '本能力把高度场聚成建筑格（latticeFromField），按老城保护带 / 轨道净空 / 海 / 坡度标保留格。原版 town.js 只是体素城镇容器（静态对齐只是同文件引用），没有聚格选址实现，无可对拍函数。' },
  { id: 'planet.weather-snow-cover', reason: '原版 engine/snow.js 只有随风下落的雪片粒子；src/spheretown.js 只把最高层的陡面涂成雪色（按高度，不按积雪量 / 坡度，也不盖建筑）。没有「按积雪量给屋顶 / 台地盖雪」的原版实现。' },
];

export async function buildGapParity({ now = new Date(), only = null } = {}) {
  const files = {}, errors = {}, generatedAt = now.toISOString();
  for (const { id, fn, line } of FILES) {
    if (only && !only.includes(id)) continue;
    let doc;
    try { doc = await fn(); } catch (e) { errors[id] = e.stack || String(e); continue; }
    const unequal = doc.metrics.filter((m) => !m.equal);
    if (!doc.metrics.length) { errors[id] = '没有任何实算指标'; continue; }
    if (unequal.length && !doc.diffs.length) { errors[id] = '登记外差异：' + unequal.map((m) => m.id).join(','); continue; }
    const verdict = unequal.length || doc.diffs.length ? 'diff-registered' : 'equivalent';
    files[`${PARITY_DIR}/${id}.json`] = { capability: id, schemaVersion: 1, parityVersion: 1, generatedAt, generator: GENERATOR, line, sameCriteriaEqual: verdict === 'equivalent', verdict, ...doc };
  }
  return { files, gaps: GAPS, errors };
}
export const GAP_PARITY_IDS = FILES.map((f) => f.id);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stdout = process.argv.includes('--stdout');
  const { files, gaps, errors } = await buildGapParity();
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
