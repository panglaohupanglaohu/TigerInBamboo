// 原版当裁判 · 能力缺口 P3 组 B 对拍（只到 L3 的 18 个弹道 / 导航 / 特效 / 调试能力补 ④）：
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-b.mjs            写 catalog/parity/<capId>.json
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-b.mjs --stdout   只打印摘要（不写文件）
//   加 --only=<capId>[,<capId>…] 只跑指定能力
// 每个能力：找到能力登记里真正执行的重构函数 + 原版 REACode 里实现同一行为的函数，同一份确定性输入两边各跑一遍，逐项量。
//   全部相等且无登记差异 → equivalent；有不等 → 每一处都要在 diffs 里写清（实测值或读码可指认的规则差），
//   diffs[].metrics 列出它解释的指标；不等却没登记 = 抛错（不许悄悄放过）。原版 REACode 只读 import / 只读源码文本，不改。
// 原版只在 lab HTML 的内联脚本里的函数：读 HTML 文本，抽出 <script type="module"> 原样交给 node:vm 跑（import 行换成
//   真实 import 的原版模块绑定，DOM 只给最小桩），inputs 里写明抽取方式。
// 原版没有对应实现、或在 node 下无法以任何方式跑出可比结果的能力不写文件，列在 GAPS 里如实保留缺口。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TM = path.resolve(HERE, '../..');
const ROOT = path.resolve(TM, '..');
const ORIG = 'townscaper-web/REACode', LIB = 'townscaper-web/REACodeRefactoring';
const PARITY_DIR = 'TigerMessenger/src/scene-authoring/catalog/parity';
const GENERATOR = 'TigerMessenger/tools/refactor/reg-parity-b.mjs';
const THREE_URL = pathToFileURL(path.join(TM, 'vendor/three.module.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(THREE_URL)},shortCircuit:true};return n(s,c);}`));
const load = async (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const r6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(6) : v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const metric = (id, name, original, refactored, equal = same(original, refactored)) => ({ id, name, original, refactored, equal });
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** 原版里用 Math.random 的地方临时换成定种子序列，跑完还原。 */
async function seededRandom(seed, fn) { const keep = Math.random; Math.random = mulberry32(seed); try { return await fn(); } finally { Math.random = keep; } }
/** FNV-1a over a numeric array (quantised to 1e-6) — compact fingerprint for big buffers. */
function hashNums(arr, q = 1e6) {
  let h = 0x811c9dc5;
  for (const v of arr) { const n = Number.isFinite(v) ? Math.round(v * q) : -0x7fffffff; h ^= n & 0xffff; h = Math.imul(h, 16777619); h ^= (n >>> 16) & 0xffff; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
const maxAbsDiff = (a, b) => { let m = 0; const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) m = Math.max(m, Math.abs((a[i] ?? NaN) - (b[i] ?? NaN)) || (a[i] === b[i] ? 0 : Infinity)); return m; };

/** 标准测试岛（与 REACodeRefactoring/tests/distcontour.mjs 同口径）：半径 28 方格 + generateTerrain seed 3。 */
let islandCache = null;
async function testIsland() {
  if (islandCache) return islandCache;
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const { decorateCells } = await load(`${LIB}/src/core/spatial.js`);
  const { World } = await load(`${LIB}/src/core/world.js`);
  const { generateTerrain } = await load(`${LIB}/src/terrain/generate.js`);
  const world = new World(decorateCells(buildQuadGrid({ radius: 28, hexSize: 1 })));
  generateTerrain(world, { seed: 3 });
  return (islandCache = world);
}
const ISLAND = 'REACodeRefactoring World(decorateCells(buildQuadGrid({radius:28,hexSize:1}))) + generateTerrain({seed:3})';

/**
 * 原版 lab HTML 的内联模块脚本原样放进 node:vm：import 行删掉、换成真实 import 的原版模块导出（同名绑定注入沙箱），
 * DOM 用调用方给的最小桩。返回沙箱（脚本顶层 function 声明会落在沙箱全局上）。
 */
function runLabScript(rel, { bindings = {}, globals = {}, tail = '' } = {}) {
  const html = readText(rel);
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no module script in ' + rel);
  const src = m[1].replace(/^\s*import[\s\S]*?from\s*['"][^'"]+['"];?\s*$/gm, '');
  const ctx = vm.createContext({ Math, Float32Array, Float64Array, Uint8Array, Uint8ClampedArray, Int32Array, Uint32Array, Array, Object, Number, String, JSON, Map, Set, performance, console: { log() {}, warn() {}, error() {} }, ...bindings, ...globals });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(src + '\n' + tail, ctx, { filename: rel });
  return ctx;
}

// ─────────────────────────────────────────────────────────── combat.ballistic-candidates
async function parityBallisticCandidates() {
  const O = await load(`${ORIG}/src/ballistic.js`);
  const R = await load(`${LIB}/src/core/ballistic-table.js`);
  const B = R.BATTLE_DRAG_BALLISTIC;
  // 原版 bakeLUT 吃同一组 Inspector 参数（地面只能是 y=0 写死）；validExpr 走 pickArc 的 opts
  const params = { gravity: B.gravity, drag: B.drag, startOffset: B.startOffset, minSpeed: B.minSpeed, maxSpeed: B.maxSpeed, speedSteps: B.speedSteps, angleSteps: B.angleSteps,
    minAngle: B.minAngle, maxAngle: B.maxAngle, dt: B.dt, maxTime: B.maxTime, bounds: { ...B.bounds }, maxValidRadius: B.maxValidRadius };
  const lut = O.bakeLUT(params);
  const flat = R.createOriginalBallisticTable({ ...B, floorY: 0 });   // 同参数、地面同原版（y=0）
  const battle = R.battleDragBallisticTable();                        // 能力层真正用的表（floorY -3）
  const opts = { costExpr: B.costExpr, validExpr: B.validExpr };
  const up = [], down = [];
  for (let z = 0.3; z <= 4.5 + 1e-9; z += 0.3) {
    for (let y = 0; y <= 2.4 + 1e-9; y += 0.3) up.push({ z: r6(z), y: r6(y) });
    for (let y = -0.3; y >= -2.7 - 1e-9; y -= 0.3) down.push({ z: r6(z), y: r6(y) });
  }
  const pickSig = (p) => ({ best: p.best ? p.best.arc.id ?? null : null, valid: p.valid, rejected: p.rejected, cost: p.best ? r6(p.best.cost) : null });
  const origIds = new Map(lut.arcs.map((a, i) => [a, i]));
  const oSig = (t) => { const p = O.pickArc(lut, t, opts); return { ...pickSig(p), best: p.best ? origIds.get(p.best.arc) : null }; };
  const cmp = (table, list) => { let match = 0; const o = [], r = []; for (const t of list) { const a = oSig(t), b = pickSig(table.pickArc(t)); o.push(a); r.push(b); if (same(a, b)) match++; } return { match, o, r }; };
  const flatUp = cmp(flat, up), flatDown = cmp(flat, down), battleUp = cmp(battle, up), battleDown = cmp(battle, down);
  const anyValid = (rows) => rows.filter((s) => s.valid > 0).length;
  // validity()：原版没有独立 Validity，只能用 pickArc 的 ranked.ok 计数对照（同一判据：半径 + Valid + Cost 有限）
  let validityMatch = 0;
  for (const t of up) { const V = flat.validity(t.z, t.y - B.startOffset), p = O.pickArc(lut, t, opts); if (V.ok === p.valid && V.reasons.radius === p.rejected) validityMatch++; }
  const oSamples = lut.arcs.reduce((s, a) => s + a.pts.length, 0);
  return {
    original: [`${ORIG}/src/ballistic.js`], refactored: [`${LIB}/src/core/ballistic-table.js`, `${LIB}/src/capabilities/r58-nav-layers.js`],
    inputs: { params: { ...params, costExpr: B.costExpr, validExpr: B.validExpr }, targetsUp: `${up.length} 个原版地面系目标 z 0.3..4.5 步 0.3 × y 0..2.4 步 0.3`, targetsDown: `${down.length} 个下坡目标 y −0.3..−2.7`,
      original: 'bakeLUT(params) + pickArc(lut, target, {costExpr, validExpr})', refactored: 'createOriginalBallisticTable({...BATTLE_DRAG_BALLISTIC, floorY:0}) 与能力层 battleDragBallisticTable()（floorY −3）的 pickArc / validity' },
    metrics: [
      metric('arcs', '烘焙弧数（41 速 × 13 角）', lut.stats.arcs, battle.stats.arcs),
      metric('flat.samples', '地面 y=0 时全部弧采样点数', oSamples, flat.stats.samples),
      metric('flat.pickUp', `地面 y=0：${up.length} 个上方目标 best 弧 / 合法数 / 半径拒绝 / cost 逐个一致数`, up.length, flatUp.match),
      metric('flat.pickDown', `地面 y=0：${down.length} 个下坡目标逐个一致数`, down.length, flatDown.match),
      metric('flat.validity', `validity() 的 ok / radius 计数 = 原版 pickArc 的 valid / rejected（${up.length} 目标一致数）`, up.length, validityMatch),
      metric('battle.pickUp', `能力层表（floorY −3）：上方目标与原版逐个一致数`, up.length, battleUp.match),
      metric('battle.samples', '能力层表全部弧采样点数（地面下移后弧更长）', oSamples, battle.stats.samples),
      metric('battle.maxRange', '最远射程（落地点 z）', r6(lut.stats.maxRange), r6(battle.stats.maxRange)),
      metric('battle.downReachable', `下坡目标里有合法弧的个数（共 ${down.length}）`, anyValid(flatDown.o), anyValid(battleDown.r)),
    ],
    diffs: [
      { kind: 'rule', id: 'floor-y', metrics: ['battle.pickUp', 'battle.samples', 'battle.maxRange', 'battle.downReachable'],
        original: `bakeArc 落地判 p.y <= 0 写死：下坡目标 ${anyValid(flatDown.o)}/${down.length} 有合法弧，最远射程 ${r6(lut.stats.maxRange)}`,
        refactored: `BATTLE_DRAG_BALLISTIC.floorY = −3：弧继续下落到出射点下 3，下坡目标 ${anyValid(battleDown.r)}/${down.length} 有合法弧，最远射程 ${r6(battle.stats.maxRange)}，上方目标 ${battleUp.match}/${up.length} 与原版同选`,
        note: 'Battle 弓手常站高处，原版地面写死会把下坡目标全判无弧；地面参数化后同参数 floorY=0 与原版逐目标一致（flat.* 指标），差异只来自地面下移让弧变长、候选变多。' },
      { kind: 'composition', id: 'validity-split', metrics: [],
        original: 'pickArc 一次给出 ranked（ok 混合半径 / Valid / Cost 有限三条判据），没有逐弧拒绝原因',
        refactored: 'validity(dx,dy) 单独跑半径 + Valid + Cost 有限，逐弧给 reason（radius / expr / cost），能力层用它画候选弧颜色',
        note: `计数口径与原版一致（flat.validity ${validityMatch}/${up.length}），拆分是新增可视化接口。` },
    ],
    basis: `原版 ballistic.js bakeLUT + pickArc 与重构 createOriginalBallisticTable 在同一组 Battle 参数（41 速 × 13 角、drag 2、Valid minDist<0.06、半径 1.5）上实跑 ${up.length + down.length} 个目标：地面同为 y=0 时 best 弧 / 合法数 / 拒绝数 / cost 逐个一致；能力层把地面下移到 −3（下坡可射）与拆出独立 Validity 两处差异实测登记。`,
  };
}

// ─────────────────────────────────────────────────────────── combat.ballistic-lut
async function parityBallisticLut() {
  const O = await load(`${ORIG}/src/ballisticlut.js`);
  const R = await load(`${LIB}/src/core/ballistic-lut.js`);
  const params = { speed: R.MEASURED.startSpeed, drag: R.MEASURED.drag, g: 9.81 };
  const flatTable = (lut) => lut.table.flatMap((t) => t.flat());
  const oL = O.buildLUT({ ...params, spacing: 0.08 }), rL = R.buildLUT({ ...params, spacing: 0.08 });
  const angles = [5, 15, 30, 45, 60, 75, 85];
  const oInt = angles.flatMap((a) => O.integrate({ ...params, angleDeg: a }).flat()), rInt = angles.flatMap((a) => R.integrate({ ...params, angleDeg: a }).flat());
  const oF = O.elevationField(O.buildLUT()), rF = R.elevationField(R.buildLUT());
  const fieldSig = (f) => f.cells.flatMap((c) => [c.elev, c.normal, c.d]);
  // f02 逐支实测 77 支：原版唯一的格点读法 = nearestTangent（同 lab 的 elevationField 语义），格点换算同重构测试（PX_PER_M）
  const arrows = R.MEASURED_F02.arrows, wpt = (i, j) => [i * R.MEASURED_F02.lattice[0] / R.PX_PER_M, -j * R.MEASURED_F02.lattice[1] / R.PX_PER_M];
  const oLut = O.buildLUT({ speed: R.MEASURED_F02.startSpeed, drag: R.MEASURED_F02.drag });
  const oFit = R.fitAgainstArrows((i, j) => O.nearestTangent(oLut, wpt(i, j)).elev, arrows);
  const cell = R.bakeCellLUT(), rFit = R.fitAgainstArrows((i, j) => cell.get(i, -j), arrows);
  const residual = rFit.errs.map((e, k) => ({ e: arrows[k][2], i: arrows[k][0], j: arrows[k][1], got: cell.get(arrows[k][0], -arrows[k][1]), err: r6(e) })).filter((x) => x.err > 1.5);
  const within = (f) => f.errs.filter((e) => e <= 1.5).length, oneStep = (f) => f.errs.filter((e) => e > 1.5 && Math.abs(e - 8) <= 2).length;
  return {
    original: [`${ORIG}/src/ballisticlut.js`], refactored: [`${LIB}/src/core/ballistic-lut.js`, `${LIB}/src/capabilities/r57-combat-layers.js`],
    inputs: { params, spacing: 0.08, integrateAngles: angles, field: 'elevationField(buildLUT()) 11×10 默认格', arrows: 'MEASURED_F02.arrows 77 支（f02 帧逐支实测仰角），格点 → 米：i·42.2/118, −j·41.8/118',
      original: 'buildLUT / integrate / elevationField / nearestTangent（f02 读法用原版 buildLUT({speed:7.61,drag:.83}) + nearestTangent.elev）', refactored: '同名函数 + bakeCellLUT().get(i,−j)（第 58 批烘表读法）' },
    metrics: [
      metric('lut.table', '能力层 buildLUT({6.7,.83,g 9.81,spacing .08}) 19 条弧全部采样指纹', hashNums(flatTable(oL)), hashNums(flatTable(rL))),
      metric('lut.samples', '同上采样点总数', oL.table.reduce((s, t) => s + t.length, 0), rL.table.reduce((s, t) => s + t.length, 0)),
      metric('integrate', `integrate 7 个仰角逐点最大差`, 0, maxAbsDiff(oInt, rInt)),
      metric('field', '默认 11×10 elevationField（elev / normal / d）指纹', hashNums(fieldSig(oF)), hashNums(fieldSig(rF))),
      metric('apex', 'apexAnalytic 顶点（t,h）', [r6(O.apexAnalytic(params).t), r6(O.apexAnalytic(params).h)], [r6(R.apexAnalytic(params).t), r6(R.apexAnalytic(params).h)]),
      metric('f02.within1_5', 'f02 77 支实测箭头：读表角与实测差 ≤1.5° 的支数', within(oFit), within(rFit)),
      metric('f02.meanErr', 'f02 77 支平均误差（°）', r6(oFit.mean), r6(rFit.mean)),
      metric('f02.over1_5', 'f02 里误差 >1.5° 的支数', 77 - within(oFit), 77 - within(rFit)),
      metric('f02.oneStep', 'f02 里恰差一个 8° 量化档（8°±2）的支数', oneStep(oFit), oneStep(rFit)),
    ],
    diffs: [
      { kind: 'rule', id: 'arrow-readout', metrics: ['f02.within1_5', 'f02.meanErr', 'f02.over1_5', 'f02.oneStep'],
        original: `原版格点读法只有最近切线（nearestTangent / elevationField），在 f02 77 支上平均 ${r6(oFit.mean)}°、≤1.5° 的 ${within(oFit)} 支（原版 MEASURED.fitError 自注「最近切线规则未通过」）`,
        refactored: `第 58 批加 bakeCellLUT：23 条 90−8k 轨迹逐采样点写格子、后写覆盖、格点直接读角；平均 ${r6(rFit.mean)}°，${within(rFit)}/77 在 1.5° 内，超出的 ${77 - within(rFit)} 支：${residual.map((x) => `(${x.i},${x.j}) 实测 ${x.e}° 读 ${x.got}°`).join('；')}`,
        note: `已知残差 ${77 - within(rFit)}/77：其中 ${oneStep(rFit)} 支落在两档分界格子上恰差一个 8° 档，其余为实测角本身离最近 90−8k 档 >1.5°（此前已穷举约 1400 种积分 / 格距 / 覆盖次序变体都消不掉），如实登记，不放宽。` },
      { kind: 'composition', id: 'layer-continue', metrics: [],
        original: 'integrate 在 y<−0.01 截断，查表只到发射高度',
        refactored: '能力层 continueTo 以 dt 1/120 把每条弧续积分到目标高度 yStop，再在夹住目标的相邻两档之间二分 24 次细化出射角',
        note: '表本身（lut.table）与原版逐点一致；续积分与二分细化是显示层为「落到岸格」加的新组合，原版无对应。' },
    ],
    basis: '原版 ballisticlut.js 与重构 ballistic-lut.js 的 integrate / buildLUT / elevationField / apexAnalytic 在同参数下逐点一致；差异是重构新增的烘表格点读法（f02 77 支实测，含 8 支差一档的已知残差）与能力层的续积分细化，实测登记。',
  };
}

// ─────────────────────────────────────────────────────────── combat.berth-schedule
async function parityBerthSchedule() {
  const O = await load(`${ORIG}/src/boxtest.js`);
  const R = await load(`${LIB}/src/badnorth/landing-plan.js`);
  const OBB = await load(`${LIB}/src/core/obb.js`);
  const rnd = mulberry32(974325), N = 4000, CLEAR = 0.4;
  let ovMatch = 0, ovCount = 0, depthOverlapMax = 0, sepN = 0, sepEqual = 0, clearMatch = 0, clipMax = 0;
  const clearMis = [];
  for (let k = 0; k < N; k++) {
    const mk = () => ({ cx: (rnd() - 0.5) * 4, cz: (rnd() - 0.5) * 4, hx: 0.2 + rnd(), hz: 0.05 + rnd() * 0.35, rot: (rnd() * 2 - 1) * Math.PI });
    const a = mk(), b = mk();
    const A = O.makeBox(a.cx, a.cz, a.hx, a.hz, a.rot), B = O.makeBox(b.cx, b.cz, b.hx, b.hz, b.rot);
    // 能力层 sweptConflicts 的船体：hullFootprint(x,z,dir,bs,{half,width})；原版 makeBox 的局部 +X = (cos rot, −sin rot)
    const P = R.hullFootprint(a.cx, a.cz, [Math.cos(a.rot), -Math.sin(a.rot)], 1, { half: a.hx, width: a.hz });
    const Q = R.hullFootprint(b.cx, b.cz, [Math.cos(b.rot), -Math.sin(b.rot)], 1, { half: b.hx, width: b.hz });
    const d0 = O.satDepth(A, B), d1 = OBB.convexDepthXZ(P, Q);
    const o0 = O.overlaps(A, B), o1 = d1 > 1e-6;                     // sweptConflicts 默认 eps 1e-6、clear 0
    if (o0 === o1) ovMatch++;
    if (o0) { ovCount++; depthOverlapMax = Math.max(depthOverlapMax, Math.abs(d0 - d1)); } else { sepN++; if (Math.abs(d0 - d1) < 1e-9) sepEqual++; }
    const c0 = d0 > 1e-6 - CLEAR, c1 = d1 > 1e-6 - CLEAR;                // 航行船之间的 .4 净距判据（同一公式代入两边的 depth）
    if (c0 === c1) clearMatch++; else if (clearMis.length < 3) clearMis.push({ d0: r6(d0), d1: r6(d1) });
    clipMax = Math.max(clipMax, Math.abs(O.clipArea(A, B) - OBB.clipAreaXZ(P, Q)));
  }
  // planRaid（原版规划器）↔ planRaid2D（同模块 XZ 版），同一条原版 makeRoute 航线、同种子
  const raids = [5, 11, 23].map((seed) => {
    const o = O.planRaid({ seed }), r = R.planRaid2D(o.route, { seed });
    const oc = o.boxes.flatMap((b) => [b.cx, b.cz, b.hx, b.rot]);
    const rc = r.boxes.flatMap((b) => { const p = b.poly, cx = (p[0].x + p[2].x) / 2, cz = (p[0].z + p[2].z) / 2; return [cx, cz, b.hx]; });
    const oc3 = o.boxes.flatMap((b) => [b.cx, b.cz, b.hx]);
    const ao = O.auditPlan(o.boxes), ar = R.auditRaid(r.boxes);
    return { seed, o: { boxes: o.boxes.length, rejected: o.rejected, stations: o.stations, broad: o.broadphaseSaved, centers: hashNums(oc3), bad: ao.bad, covered: ao.coveredArea, _oc: oc },
      r: { boxes: r.boxes.length, rejected: r.rejected, stations: r.stations, broad: r.broadphaseSaved, centers: hashNums(rc), bad: ar.bad, covered: ar.coveredArea } };
  });
  const pick = (side, k) => raids.map((x) => x[side][k]);
  return {
    original: [`${ORIG}/src/boxtest.js`], refactored: [`${LIB}/src/badnorth/landing-plan.js`, `${LIB}/src/core/obb.js`, `${LIB}/src/capabilities/r58-nav-layers.js`],
    inputs: { pairs: `${N} 对随机有向盒（mulberry32 974325）：中心 ±2、半长 .2–1.2 × .05–.4、转角 ±π`, clear: CLEAR, raidSeeds: [5, 11, 23],
      original: 'makeBox + satDepth / overlaps / clipArea；planRaid({seed}) + auditPlan', refactored: 'hullFootprint(cx,cz,[cos rot,−sin rot],1,{half,width}) + convexDepthXZ（sweptConflicts 每个时间样本用的判据）/ clipAreaXZ；planRaid2D(原版 route,{seed}) + auditRaid' },
    metrics: [
      metric('pair.overlap', `${N} 对盒相交判定（eps 1e-6）一致数`, N, ovMatch),
      metric('pair.depthOverlap', `相交的 ${ovCount} 对：穿透深度最大差（≤1e-9 记 0）`, 0, depthOverlapMax <= 1e-9 ? 0 : r6(depthOverlapMax)),
      metric('pair.clip', `${N} 对裁剪面积最大差（≤1e-9 记 0）`, 0, clipMax <= 1e-9 ? 0 : r6(clipMax)),
      metric('pair.sepDepth', `分离的 ${sepN} 对：返回的负深度相同的对数`, sepN, sepEqual),
      metric('pair.clear', `同一净距判据 depth > 1e-6 − ${CLEAR} 代入两边结果一致数`, N, clearMatch),
      metric('raid.boxes', '3 个种子 planRaid 放下的盒数', pick('o', 'boxes'), pick('r', 'boxes')),
      metric('raid.rejected', '放不下的站位数', pick('o', 'rejected'), pick('r', 'rejected')),
      metric('raid.stations', '站位数', pick('o', 'stations'), pick('r', 'stations')),
      metric('raid.centers', '盒中心 + 半长指纹', pick('o', 'centers'), pick('r', 'centers')),
      metric('raid.audit', '对账：裁剪面积 >1e-6 的坏对数 / 覆盖面积', raids.map((x) => [x.o.bad, x.o.covered]), raids.map((x) => [x.r.bad, x.r.covered])),
      metric('raid.broadphase', '粗筛省掉的精测次数', pick('o', 'broad'), pick('r', 'broad')),
    ],
    diffs: [
      { kind: 'rule', id: 'separated-depth', metrics: ['pair.sepDepth', 'pair.clear'],
        original: 'satDepth 遇到第一条分离轴就早退，返回该轴上的负深度（分离量不是最小值）',
        refactored: 'convexDepthXZ 扫完两边全部 8 条边法线取最小（分离时 = 最大分离轴的负值）',
        note: `相交时两边逐对一致；分离的 ${sepN} 对里 ${sepEqual} 对返回值相同。能力层 sweptConflicts 用 depth > eps − clear 判「净距不足」，同一判据代入两边 ${N} 对有 ${N - clearMatch} 对结论不同${clearMis.length ? '（例 ' + clearMis.map((m) => `原 ${m.d0} / 重 ${m.d1}`).join('，') + '）' : ''}：原版早退值偏小，会把实际隔得很远但首轴只隔一点的盒判成净距不足。` },
      { kind: 'rule', id: 'overlap-depth', metrics: ['pair.depthOverlap'],
        original: 'satDepth 每轴量 ra + rb − |Δc·n|（把两盒推开所需的穿透量）',
        refactored: 'convexDepthXZ 每轴量两段投影区间的交集长度 min(p1,q1) − max(p0,q0)',
        note: `一盒投影完全包住另一盒时两者不同（区间交集 ≤ 较短区间长度），相交的 ${ovCount} 对最大差 ${r6(depthOverlapMax)}；只用作「>eps」判定时两边 ${ovMatch}/${N} 一致，数值本身不是同一个量。` },
      { kind: 'rule', id: 'broadphase', metrics: ['raid.broadphase'],
        original: 'aabbOverlap 实为外接圆粗筛（hypot(hx,hz) 半径和）',
        refactored: 'planRaid2D 用船体四角的轴对齐包围盒粗筛',
        note: '只影响「省掉几次精测」的计数，放下的盒、拒绝数、坐标与对账逐项一致。' },
      { kind: 'composition', id: 'time-schedule', metrics: [],
        original: 'boxtest 只有静态站位规划（planRaid 沿航线逐站摆盒），没有时间维',
        refactored: '能力层 scheduleDeparture：boatTrack 入港 9 s → 卸兵 4 s → 退场的时间参数化轨迹，与在航船每 .1 s 做一次上面的 SAT，出发延迟 .5 s 步进挑零冲突',
        note: '974325184525201409 的调度是新组合；其中每个时间样本的相交判据就是上面逐对对拍的 SAT。' },
    ],
    basis: `原版 boxtest.js 的 SAT / 裁剪面积 / planRaid 与重构 landing-plan + obb 在 ${N} 对随机盒和 3 个种子航线上实跑：相交判定、穿透深度、裁剪面积、规划结果与对账逐项一致；分离时的负深度口径（早退 ↔ 全轴最小）与粗筛形状不同，时间参数化出发调度是新组合，实测登记。`,
  };
}

// ─────────────────────────────────────────────────────────── combat.poly-flow
async function parityPolyFlow() {
  const O = await load(`${ORIG}/src/triflowfield.js`);
  const R = await load(`${LIB}/src/world/navmesh-flow.js`);
  const M = O.buildMesh();
  // 同一张原版三角网交给重构：原版 (x, y, h) → 重构 (x, z, y=h)
  const mesh = R.buildNavMesh(M.V.map((v) => ({ x: v.x, y: v.h, z: v.y })), M.T.map((t) => t.v.slice()));
  const cen = (t) => M.T[t].centroid;
  // 目标：最高的三角（能力层同样取「最高陆地格」）
  let goal = 0; for (const t of M.T) if (t.h > M.T[goal].h) goal = t.id;
  const Fo = O.buildField(M, goal), Fr = R.buildPolyField(mesh, goal, null, { slow: O.CFG.SLOW });
  const G = [cen(goal)[0], cen(goal)[1]];
  const Fg = R.buildPolyField(mesh, goal, G, { slow: O.CFG.SLOW });   // 能力层调用口径（给目标点 → 顶点场挑走廊）
  const reachedR = [...Fr.dist].filter(Number.isFinite).length;
  let exitSame = 0, exitSameG = 0, n = 0;
  for (let t = 0; t < M.T.length; t++) { if (t === goal || !Number.isFinite(Fo.dist[t])) continue; n++; if (Fo.exitTo[t] === Fr.exitTo[t]) exitSame++; if (Fo.exitTo[t] === Fg.exitTo[t]) exitSameG++; }
  // 起点：每隔 7 个三角取一个（确定性），两边各自沿自己的场取通口，再各自拉直
  const starts = M.T.filter((t) => t.id !== goal && t.id % 7 === 3 && Number.isFinite(Fo.dist[t.id])).map((t) => t.id);
  let portalsSame = 0, funnelSameOnOrig = 0, funnelDupEnd = 0, pathSame = 0, pathSameG = 0, lenO = 0, lenR = 0, lenG = 0;
  const xy = (P) => P.map(([a, b]) => [[a[0], a[1]], [b[0], b[1]]]);
  const close = (a, b) => a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-9 && Math.abs(p[1] - b[i][1]) < 1e-9);
  for (const s of starts) {
    const S = [cen(s)[0], cen(s)[1]];
    const Po = xy(O.portals(M, Fo, s)), Pr = R.portalsAlong(mesh, Fr, S, G), Pg = R.portalsAlong(mesh, Fg, S, G);
    if (Pr && close(Po.flat(), Pr.flat())) portalsSame++;
    const fo = O.funnel(Po), frSame = R.funnelPath(Po);
    const dedup = fo.filter((p, i) => i < fo.length - 1 || !(Math.abs(p[0] - fo[i - 1][0]) < 1e-9 && Math.abs(p[1] - fo[i - 1][1]) < 1e-9));
    if (dedup.length < fo.length) funnelDupEnd++;
    if (close(dedup, frSame)) funnelSameOnOrig++;
    const fr = Pr ? R.funnelPath(Pr) : [], fg = Pg ? R.shortcutPath(mesh, R.funnelPath(Pg)) : [];
    if (close(dedup, fr)) pathSame++;
    if (close(dedup, fg)) pathSameG++;
    lenO += R.pathStats(dedup).length; lenR += R.pathStats(fr).length; lenG += R.pathStats(fg).length;
  }
  // 代价口径：同一条边原版 step/speed + .001（俯视距离），重构 3D 距离 ×(1+slow·|Δy|)
  let costMax = 0;
  for (const e of M.edges.values()) { if (e.tris.length !== 2) continue; const [a, b] = e.tris, dh = Math.abs(M.T[a].h - M.T[b].h);
    const co = Math.hypot(cen(a)[0] - cen(b)[0], cen(a)[1] - cen(b)[1]) * (1 + O.CFG.SLOW * dh) + 0.001, cr = Math.hypot(cen(a)[0] - cen(b)[0], dh, cen(a)[1] - cen(b)[1]) * (1 + O.CFG.SLOW * dh);
    costMax = Math.max(costMax, Math.abs(co - cr)); }
  return {
    original: [`${ORIG}/src/triflowfield.js`], refactored: [`${LIB}/src/world/navmesh-flow.js`, `${LIB}/src/capabilities/r58-nav-layers.js`],
    inputs: { mesh: `原版 buildMesh()（CFG ${O.CFG.C}×${O.CFG.R} 格、抖动 ${O.CFG.JIT}），${M.T.length} 个三角原样交给 buildNavMesh（x,y,h → x,z,y）`, goalTri: goal, slow: O.CFG.SLOW, starts: starts.length,
      original: 'buildField / portals / funnel', refactored: 'buildPolyField(mesh, goal, null|G, {slow}) / portalsAlong / funnelPath；能力层口径 = 给目标点 G（顶点场挑走廊）' },
    metrics: [
      metric('mesh.polys', '导航面数', M.T.length, mesh.polys.length),
      metric('field.reached', '可达面数', Fo.reached, reachedR),
      metric('field.exit', `面级 Dijkstra（不给目标点）：${n} 个可达面的出口面一致数`, n, exitSame),
      metric('portals', `${starts.length} 个起点：通口序列逐点一致数`, starts.length, portalsSame),
      metric('funnel.sameInput', `同一组原版通口喂两边漏斗：拉直折线一致数（原版末点重复已去掉）`, starts.length, funnelSameOnOrig),
      metric('funnel.endDup', '原版漏斗末点重复推入的条数（重构 eq 判重后不推）', funnelDupEnd, 0),
      metric('path.noGoal', '各自场 + 各自通口 + 各自漏斗：最终折线一致数', starts.length, pathSame),
      metric('path.layer', '能力层口径（给目标点 G、漏斗后再 shortcutPath）：最终折线与原版一致数', starts.length, pathSameG),
      metric('path.length', '全部起点折线总长（原版 / 能力层口径）', r6(lenO), r6(lenG)),
      metric('field.exitLayer', '能力层口径：出口面与原版一致数', n, exitSameG),
      metric('cost.edgeMax', '同一条边代价最大差（原版 +.001、俯视距离 ↔ 重构 3D 距离）', 0, r6(costMax)),
    ],
    diffs: [
      { kind: 'rule', id: 'edge-cost', metrics: ['cost.edgeMax', 'field.exit', 'portals', 'path.noGoal'],
        original: 'step/speed + 0.001，step = 面心俯视距离，speed = 1/(1+2.2·dh)',
        refactored: '面心 3D 距离 ×(1 + slow·|Δy|)，不加 .001',
        note: `坡高惩罚同为 1+2.2·dh；差在 3D 距离把 Δy 也算进长度、以及每步 .001 的平局偏置。同一条边代价最大差 ${r6(costMax)}；不给目标点时出口面 ${exitSame}/${n} 一致、通口序列 ${portalsSame}/${starts.length} 一致、最终折线 ${pathSame}/${starts.length} 一致。` },
      { kind: 'format', id: 'funnel-end', metrics: ['funnel.endDup'],
        original: 'funnel 末尾无条件再推一次终点（终点已是拐点时折线末尾出现重复点）',
        refactored: 'funnelPath 末点与已有末点相同就不推',
        note: `${funnelDupEnd}/${starts.length} 条原版折线末尾有重复点；去重后同输入两边折线 ${funnelSameOnOrig}/${starts.length} 一致。` },
      { kind: 'rule', id: 'vertex-corridor', metrics: ['path.layer', 'path.length', 'field.exitLayer'],
        original: '走廊 = 面心 Dijkstra 的 exitTo',
        refactored: '能力层给目标点 G：buildVertexField 顶点测地距离场改挑出口（每面从两端点距离均值最小且更近的边出去），再 shortcutPath 视线捷径',
        note: `用于消除方格类导航面上斜向 / L 形等长的平局。原版网上出口面 ${exitSameG}/${n} 与原版一致，折线 ${pathSameG}/${starts.length} 相同，总长 ${r6(lenO)} → ${r6(lenG)}。` },
    ],
    basis: `原版 triflowfield.buildMesh 的同一张三角网（${M.T.length} 面）喂给两边：漏斗算法同输入去掉末点重复后逐点一致，通口取向规则一致；面级 Dijkstra 的边代价（3D 长度 / .001 偏置）与能力层顶点场挑走廊两处规则差异实测登记。`,
  };
}

// ─────────────────────────────────────────────────────────── combat.crowd-fluid
async function parityCrowdFluid() {
  const O = await load(`${ORIG}/src/flowfield.js`);
  const R = await load(`${LIB}/src/world/navmesh-flow.js`);
  const N = await load(`${LIB}/src/capabilities/r58-nav.js`);
  const w = await testIsland();
  const nav = N.islandTerraceMesh(w, { size: .5, levelHeight: .5 }), mesh = nav.mesh, V = mesh.verts;
  const g = N.rallyCell(w), cell = (id) => w.grid.cells[id];
  // 目标选取与能力层 navTargets（未导出）同规则：登陆点所在最大连通块里最高的面（同高取离 rallyCell 最近）的面心
  const comp = new Int32Array(mesh.polys.length).fill(-1), size = [];
  for (let s0 = 0; s0 < mesh.polys.length; s0++) if (comp[s0] < 0) { const q = [s0]; comp[s0] = size.length; for (let i = 0; i < q.length; i++) for (const m of mesh.polys[q[i]].nb) if (m >= 0 && comp[m] < 0) { comp[m] = size.length; q.push(m); } size.push(q.length); }
  const sp = N.landingCells(w).map((id) => [cell(id).cx, cell(id).cz, R.locate(mesh, cell(id).cx, cell(id).cz)]).filter((s) => s[2] >= 0);
  let C = -1; for (const s of sp) if (C < 0 || size[comp[s[2]]] > size[C]) C = comp[s[2]];
  let best = -1, bh = -Infinity, bd = Infinity;
  for (const P of mesh.polys) if (comp[P.id] === C) { const h = Math.round(R.heightAt(mesh, P.id, P.cx, P.cz) * 100), d = Math.hypot(P.cx - cell(g.id).cx, P.cz - cell(g.id).cz); if (h > bh || (h === bh && d < bd)) { best = P.id; bh = h; bd = d; } }
  const goal = { x: mesh.polys[best].cx, z: mesh.polys[best].cz, r: .45 }, slow = R.CROWD_FLUID.slow;
  const Fr = R.buildVertexField(mesh, { goal, slow });
  // 同一张导航网导出成原版 adj 格式：面内两两顶点 + links（重构建图规则），代价对称；
  // 原版单目标 → 加一个虚拟目标节点 T，种子顶点 → T 的有向代价 = 种子到目标圆的距离（与重构种子初值同口径）。
  const n = V.length, T = n, adj = Array.from({ length: n + 1 }, () => new Map());
  const link = (a, b, c) => { if (!adj[a].has(b) || adj[a].get(b) > c) { adj[a].set(b, c); adj[b].set(a, c); } };
  for (const p of mesh.polys) for (let i = 0; i < p.vs.length; i++) for (let j = i + 1; j < p.vs.length; j++) { const a = p.vs[i], b = p.vs[j]; link(a, b, Math.hypot(V[a].x - V[b].x, V[a].y - V[b].y, V[a].z - V[b].z) * (1 + slow * Math.abs(V[a].y - V[b].y))); }
  for (const [a, b, c] of mesh.links || []) link(a, b, c);
  let seeds = V.map((v, i) => i).filter((i) => Math.hypot(V[i].x - goal.x, V[i].z - goal.z) <= goal.r);
  for (const s of seeds) { adj[s].set(T, Math.max(0, Math.hypot(V[s].x - goal.x, V[s].z - goal.z) - goal.r)); adj[T].set(s, Infinity); }
  const graph = { adj: adj.map((m) => [...m].map(([id, cost]) => ({ id, cost }))) };
  const Fo = O.buildFlowField(graph, T);
  const dO = Array.from(Fo.dist).slice(0, n), dR = Array.from(Fr.dist);
  const fin = (a) => a.filter(Number.isFinite).length;
  let dMax = 0; for (let i = 0; i < n; i++) if (Number.isFinite(dO[i]) && Number.isFinite(dR[i])) dMax = Math.max(dMax, Math.abs(dO[i] - dR[i]));
  // 群体：48 个起点（能力层同口径：登陆格心 + 黄金角小圆散开）
  const L = sp.filter((s) => comp[s[2]] === C && mesh.polys[s[2]].vs.some((v) => Number.isFinite(Fr.dist[v]))).map(([x, z]) => [x, z]);
  const agents = [];
  for (let i = 0; i < 48; i++) { const s = L[i % L.length], r = .35 * Math.sqrt(((i * 7919) % 97) / 97), t = i * 2.399; let x = s[0] + Math.cos(t) * r, z = s[1] + Math.sin(t) * r, p = R.locate(mesh, x, z); if (p < 0) { [x, z] = s; p = R.locate(mesh, x, z); } agents.push({ id: i, x, z, vx: 0, vz: 0, poly: p, y: R.heightAt(mesh, p, x, z) }); }
  // 原版：每人从所在面里离自己最近的顶点出发，按 dir 逐节点跳（flowCrowd）
  const startV = agents.map((a) => mesh.polys[a.poly].vs.reduce((b, v) => (Math.hypot(V[v].x - a.x, V[v].z - a.z) < Math.hypot(V[b].x - a.x, V[b].z - a.z) ? v : b)));
  const oc = O.flowCrowd(Fo, startV, { maxSteps: 4096 });
  const fd = R.buildFaceDirs(mesh, Fr), pf = R.buildPolyField(mesh, best, null, { slow }); let arrived = 0, left = 0, peakRho = 0, steps = 0;
  const live = agents.slice();
  for (; steps < 1200 && live.length; steps++) {
    const r = R.stepCrowd(mesh, Fr, live, 1 / 20, { speed: .9, faceDirs: fd, polyField: pf, align: R.CROWD_FLUID.align, pressure: R.CROWD_FLUID.pressure, rest: R.CROWD_FLUID.rest, slow });
    left += r.left; peakRho = Math.max(peakRho, r.peakRho);
    for (let i = live.length - 1; i >= 0; i--) { const a = live[i]; if (a.poly < 0) live.splice(i, 1); else if (Math.hypot(a.x - goal.x, a.z - goal.z) < goal.r) { arrived++; live.splice(i, 1); } }
  }
  return {
    original: [`${ORIG}/src/flowfield.js`], refactored: [`${LIB}/src/world/navmesh-flow.js`, `${LIB}/src/capabilities/r58-nav.js`, `${LIB}/src/capabilities/r58-nav-layers.js`],
    inputs: { island: ISLAND, nav: `islandTerraceMesh(size .5, levelHeight .5)：${mesh.polys.length} 面 ${n} 顶点`, goal: { x: r6(goal.x), z: r6(goal.z), r: goal.r, rule: '登陆点所在连通块最高面心（能力层 navTargets 同规则）' }, slow,
      graph: '同一导航网按重构建图规则导出成原版 adj（面内两两顶点 3D 长度×(1+slow·|Δy|) + links，对称代价）；原版单目标 = 虚拟节点 T，种子 → T 代价 = 到目标圆距离', agents: 48, crowdSteps: '最多 1200 步，dt 1/20，speed .9，faceDirs + polyField（面邻接 Dijkstra 树兜底），与能力层同参' },
    metrics: [
      metric('field.reachable', '有限距离顶点数', fin(dO), fin(dR)),
      metric('field.distMax', '同一顶点距离最大差', 0, r6(dMax)),
      metric('field.hash', '距离场指纹（1e-6 量化）', hashNums(dO.map((d) => (Number.isFinite(d) ? d : -1))), hashNums(dR.map((d) => (Number.isFinite(d) ? d : -1)))),
      metric('crowd.reached', '48 人到达目标数（原版 flowCrowd 逐节点跳 / 重构 stepCrowd 连续步进）', oc.filter((o) => o.reached).length, arrived),
      metric('crowd.left', '走出导航面次数', 0, left),
    ],
    diffs: [
      { kind: 'composition', id: 'continuous-fluid', metrics: ['crowd.reached', 'crowd.left'],
        original: 'flowCrowd：每格 dir = argmin(cost+dist) 邻居，单位逐节点跳格，无体积、无相互作用',
        refactored: 'buildFaceDirs 面内梯度连续流向（guardedFlowAt 面级树兜底）+ stepCrowd：SPH 密度压力（rest 1.2 / pressure .6）、速度对齐 .35、坡高减速 2.2、分离、限速、约束回导航面',
        note: `距离场同解；移动方式是重构新增的连续流体（816743289500106752 人群收窄 / 摊开），原版没有。实测原版逐节点跳 ${oc.filter((o) => o.reached).length}/48 到达；重构 ${steps} 步内 ${arrived}/48 到达，出网 ${left} 次，峰值密度 ${r6(peakRho)}。` },
      { kind: 'rule', id: 'directed-cost', metrics: [],
        original: 'adj 支持有向代价（navgraph 顺流 .35 / 逆流 1.35），反向 Dijkstra 用 cost(u→v)',
        refactored: 'buildVertexField 只接无向代价（面内连边对称；links 对称写入）',
        note: '本输入代价对称，两边距离场可比；原版的有向河流代价在重构导航网里没有对应输入，读码登记。' },
    ],
    basis: `同一张岛面台地导航网（${n} 顶点）导出成原版 adj 后跑原版 buildFlowField，与重构 buildVertexField 的距离场逐顶点对比；人群移动是重构新增的连续流体，实测到达数登记为组合差异。`,
  };
}

// ─────────────────────────────────────────────────────────── grid.halfedge-arrows
async function parityHalfedgeArrows() {
  const O = await load(`${ORIG}/src/halfedge.js`);
  const R = await load(`${LIB}/src/core/halfedge-debug.js`);
  const w = await testIsland(), cells = w.grid.cells, verts = w.grid.verts.map((v) => ({ id: v.id, x: v.x, z: v.z }));
  const ho = O.buildHalfEdge(cells), hr = R.buildHalfEdgeDebug(cells);
  const strip = (he) => he.hes.map((h) => [h.from, h.to, h.face, h.next, h.prev, h.twin]);
  const ao = O.ringArrows(ho, verts, { sample: 90 }), ar = R.ringArrows(hr, verts, { sample: 90 });
  const bo = Array.from(O.boundaryLines(ho, verts)), br = Array.from(R.boundaryLines(hr, verts));
  const mo = O.mixedTopologyCheck(cells, { share: .45, seed: 1 }), mr = R.mixedTopologyCheck(cells, { share: .45, seed: 1 });
  const wo = O.mixedWire(cells, { share: .45, seed: 7 }), wr = R.mixedWire(cells, { share: .45, seed: 7 });
  const wireNums = (x) => ({ positions: hashNums(Array.from(x.positions)), cells: x.cells, tris: x.tris, quads: x.quads, edges: x.edges });
  return {
    original: [`${ORIG}/src/halfedge.js`, `${ORIG}/src/scene.js`], refactored: [`${LIB}/src/core/halfedge-debug.js`, `${LIB}/src/capabilities/r58-c3-layers.js`],
    inputs: { island: ISLAND, cells: cells.length, verts: verts.length, ringArrows: { sample: 90 }, mixed: { share: .45, seeds: [1, 7] }, call: '能力层同口径：grid.cells / grid.verts(x,z) 原样喂两边' },
    metrics: [
      metric('he.count', '半边数', ho.hes.length, hr.hes.length),
      metric('he.links', '半边 from/to/face/next/prev/twin 指纹', hashNums(strip(ho).flat()), hashNums(strip(hr).flat())),
      metric('report', 'halfEdgeReport', O.halfEdgeReport(ho), R.halfEdgeReport(hr)),
      metric('arrows.count', '风车箭头数', ao.arrows, ar.arrows),
      metric('arrows.positions', '箭头线段坐标指纹', hashNums(Array.from(ao.positions)), hashNums(Array.from(ar.positions))),
      metric('boundary.positions', '边界环线段坐标指纹', hashNums(bo), hashNums(br)),
      metric('boundary.count', '边界线段坐标数', bo.length, br.length),
      metric('mixed.check', 'mixedTopologyCheck(seed 1)', mo, mr),
      metric('mixed.wire', 'mixedWire(seed 7) 输出指纹', wireNums(wo), wireNums(wr)),
    ],
    diffs: [],
    basis: `测试岛 ${cells.length} 格原样喂原版 halfedge.js 与重构 halfedge-debug.js：半边连接、报告、风车箭头、边界环、混合网格拓扑检查逐项对比。`,
  };
}

// ─────────────────────────────────────────────────────────── debug.job-clock
async function parityJobClock() {
  const O = await load(`${ORIG}/src/jobclock.js`);
  const R = await load(`${LIB}/src/core/job-clock.js`);
  const w = await testIsland();
  const land = w.grid.cells.filter((c) => w.solid[c.id] !== 0);   // 能力层 topOf > 0
  const hull = R.convexHull(land.map((c) => [c.cx, c.cz]));
  // 帧时间：9000 帧 60fps ± 抖动（mulberry32 种子 17），第 3000 帧插一次 2.5s 挂起；约 155s，跨过「拆满 240 步换代」
  const rnd = mulberry32(17), dts = Array.from({ length: 9000 }, (_, i) => (i === 3000 ? 2.5 : (1 / 60) * (0.5 + rnd() * 1.5)));
  // 能力层 update(dt) 的同一驱动：t += dt → clock.write(t) → 本帧步数 → 逐步 splitOnce → 到 240 步换代
  const drive = (M, shared) => {
    const clock = new M.ClockCell({ shared }); let t = 0, refiner = new M.Refiner(hull), pace; const restart = () => { refiner = new M.Refiner(hull); clock.reset(t); pace = new M.Pace(clock, { stepPerSec: M.MEASURED.stepPerSec }); };
    restart(); const per = [], gens = []; let total = 0;
    for (const dt of dts) { t += dt; clock.write(t); const n = pace.advanceTo(clock.now()); per.push(n); for (let i = 0; i < n; i++) if (refiner.splitOnce()) { clock.bumpStep(); total++; } if (refiner.step >= 240) { gens.push(refiner.step); restart(); } }
    const rec = []; const ctx = { set lineWidth(v) { rec.push(['lw', v]); }, set strokeStyle(v) { rec.push(['ss', v]); }, beginPath() { rec.push(['bp']); }, moveTo(x, y) { rec.push(['m', x, y]); }, lineTo(x, y) { rec.push(['l', x, y]); }, stroke() { rec.push(['s']); } };
    M.drawWire(ctx, refiner);
    return { per, total, gens: gens.length, steps: clock.steps(), verts: hashNums(refiner.verts.flat()), tris: hashNums(refiner.tris.flat()), edges: refiner.edges().length, draw: hashNums(rec.flatMap((r) => r.slice(1).map((v) => (typeof v === 'number' ? v : v.length)))), drawHead: rec.slice(0, 2) };
  };
  const o = drive(O, false), r = drive(R, false);
  const sharedNow = (M) => { const c = new M.ClockCell({ shared: true }); c.write(12.5); try { return { crossThread: c.crossThread, now: c.now() }; } catch (e) { return { crossThread: c.crossThread, throws: e.constructor.name }; } };
  const so = sharedNow(O), sr = sharedNow(R);
  return {
    original: [`${ORIG}/src/jobclock.js`], refactored: [`${LIB}/src/core/job-clock.js`, `${LIB}/src/capabilities/r57-combat-layers.js`],
    inputs: { island: ISLAND, hull: `重构 convexHull(陆地格心) → ${hull.length} 点（两边同一外轮廓）`, frames: '9000 帧，dt = 1/60 × U(0.5, 2)（mulberry32 种子 17），第 3000 帧 2.5s 挂起', stepPerSec: R.MEASURED.stepPerSec, maxSteps: 240, shared: '同线程 ClockCell 跑驱动；shared:true 单独量 now()' },
    metrics: [
      metric('measured', 'MEASURED 常量', { ...O.MEASURED }, JSON.parse(JSON.stringify(R.MEASURED))),
      metric('pace.perFrame', '每帧步数序列指纹', hashNums(o.per), hashNums(r.per)),
      metric('pace.total', '有效细分总步数', o.total, r.total),
      metric('clock.steps', 'ClockCell 步数计数（末代）', o.steps, r.steps),
      metric('refiner.generations', '拆满 240 步换代次数', o.gens, r.gens),
      metric('refiner.verts', '末代顶点指纹', o.verts, r.verts),
      metric('refiner.tris', '末代三角指纹', o.tris, r.tris),
      metric('refiner.edges', '末代唯一边数', o.edges, r.edges),
      metric('drawWire', 'drawWire 画布命令流指纹', o.draw, r.draw),
      metric('shared.now', 'ClockCell({shared:true}).now()（Node 有 SharedArrayBuffer）', so, sr),
    ],
    diffs: [
      { kind: 'rule', id: 'shared-read', metrics: ['shared.now'],
        original: 'crossThread 时 now() = Atomics.load(new Float64Array(buf), 0)',
        refactored: 'crossThread 时直接读 new Float64Array(buf)[0]',
        note: `Atomics 只接受整数类型数组，原版在 SharedArrayBuffer 可用的环境（Node、跨源隔离页面）里 now() 抛 ${so.throws ?? '—'}；能力层正是 new ClockCell({shared:true})，重构改成直接读共享内存，读到 ${sr.now}。` },
      { kind: 'composition', id: 'layer-helpers', metrics: [],
        original: '无',
        refactored: 'Pace.advance()（= advanceTo(clock.now())）、convexHull（岛格心外轮廓）、ClockCell.generation()、Refiner.totalLength()、simulate()',
        note: '能力层用 advance() 与 convexHull 把原版调度器铺到共享岛上；advance 与原版 advanceTo(clock.now()) 同值（上面的驱动即按此调用）。' },
    ],
    basis: '同一外轮廓、同一抖动帧序列按能力层 update 驱动原版与重构 ClockCell / Pace / Refiner / drawWire：步数、细分几何、画布命令逐项相等；唯一实测差异是 shared:true 时原版 Atomics.load(Float64Array) 抛错。',
  };
}

// ─────────────────────────────────────────────────────────── effects.blood-field
async function parityBloodField() {
  const O = await load(`${ORIG}/src/bloodfield.js`);
  const R = await load(`${LIB}/src/badnorth/blood-field.js`);
  const w = await testIsland();
  const img = (W, H) => { const data = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) data.set([...O.GROUND, 255], i * 4); return { data }; };
  // ① 原版 lab 口径：默认种子 0x5eed、scatterFight 默认参数
  const fo = O.scatterFight(new O.BloodField(256, 160), 60), fr = R.scatterFight(new R.BloodField(256, 160), 60);
  const io = img(256, 160), ir = img(256, 160); fo.applyTo(io); fr.applyTo(ir);
  // ② 能力层口径：worldBloodField(world)（种子 912691、3 场仗 × 40 滩），原版按同一包围盒 / 同一交战点 / 同一种子逐场 scatterFight
  const res = R.worldBloodField(w), b = res.field ? res.bounds : null, W = res.field.w, H = res.field.h;
  const go = new O.BloodField(W, H); go.rng = O.mulberry32(912691);   // 原版构造写死 0x5eed；注入同种子的原版 mulberry32
  for (const f of res.fights) O.scatterFight(go, 40, { cx: (f.to[0] - b.x0) / (b.x1 - b.x0), cy: (f.to[1] - b.z0) / (b.z1 - b.z0), spread: 0.06 });
  // ③ 时间演化：同种子全部 spawn 后放够久，应与原版全部 splat 逐像素相同
  const timed = R.worldBloodField(w, { battleSeconds: 6 }); timed.field.advance(6 + R.BLOOD.settleSeconds + 0.01);
  const mid = R.worldBloodField(w, { battleSeconds: 6 }); mid.field.advance(3);
  const dh = (f) => hashNums(Array.from(f.d));
  return {
    original: [`${ORIG}/src/bloodfield.js`], refactored: [`${LIB}/src/badnorth/blood-field.js`, `${LIB}/src/capabilities/r57-combat-layers.js`],
    inputs: { lab: 'BloodField(256,160) + scatterFight(60) 默认参数（种子 0x5eed）', island: ISLAND, layer: `worldBloodField(world)：${W}×${H}、种子 912691、3 场 × 40 滩，交战点取重构结果的 fights[].to，原版同包围盒同参数 scatterFight（spread .06）`, timed: 'worldBloodField(world,{battleSeconds:6}) → advance(6+settleSeconds+.01) / advance(3)' },
    metrics: [
      metric('lab.density', 'lab 口径密度场指纹', dh(fo), dh(fr)),
      metric('lab.stamps', 'lab 口径滩数', fo.stamps.length, fr.stamps.length),
      metric('lab.audit', 'audit()（中档 / 核心色差、覆盖率）', fo.audit(), fr.audit()),
      metric('lab.applyTo', 'applyTo 到岩台底色的像素指纹', hashNums(Array.from(io.data)), hashNums(Array.from(ir.data))),
      metric('layer.density', '能力层口径密度场指纹', dh(go), dh(res.field)),
      metric('layer.coverage', '能力层口径覆盖率', r6(go.coverage()), r6(res.field.coverage())),
      metric('timed.settled', '时间演化放够久后密度场指纹（原版一次 splat）', dh(go), dh(timed.field)),
      metric('timed.mid', '交战中途（t=3s）密度场覆盖率', r6(go.coverage()), r6(mid.field.coverage())),
    ],
    diffs: [
      { kind: 'rule', id: 'seed-option', metrics: [],
        original: 'BloodField 构造里 rng 写死 mulberry32(0x5eed)',
        refactored: 'opts.seed（缺省 0x5eed），能力层传 912691',
        note: '对拍时给原版实例注入同种子的原版 mulberry32；缺省种子下 lab 口径逐像素相同。' },
      { kind: 'composition', id: 'time-evolution', metrics: ['timed.mid'],
        original: 'splat 立即到终态，没有时间维度',
        refactored: 'spawn + advance(dt)：bloodEvolution 渗开（growSeconds 2.4、growScale 1.42）、上色（inkSeconds .335）、卫星滴延迟；settleSeconds 后落进底图',
        note: `随机量与 splat 同序，放够久后与原版一次 splat 逐像素相同（见 timed.settled）；中途是重构新增的演化态（t=3s 覆盖率 ${r6(mid.field.coverage())}，终态 ${r6(go.coverage())}）。` },
      { kind: 'composition', id: 'world-mapping', metrics: [],
        original: 'lab 画布上 scatterFight 的交战点是画布比例常数',
        refactored: 'worldBloodField 在岛包围盒上取 res=4 的场、从岸格挑交战点（种子 912691^0x9e37）、按格心双线性 sample 给逐格密度',
        note: '交战点挑选与 sample 是重构把原版密度场铺到共享岛的新增部分；挑出的交战点原样喂给原版后密度场逐像素相同。' },
    ],
    basis: '原版与重构 BloodField / scatterFight 在 lab 默认口径与能力层口径（同包围盒同交战点同种子）下密度场、audit、applyTo 逐像素相同；时间演化放够久后与原版终态相同，中途态为重构新增。',
  };
}

// ─────────────────────────────────────────────────────────── grid.distcontour
async function parityDistcontour() {
  const O = await load(`${ORIG}/src/distcontour.js`);
  const R = await load(`${LIB}/src/core/distcontour.js`);
  const w = await testIsland(), res = 2;
  const segHash = (lines) => hashNums(lines.flatMap((L) => [L.level, ...L.segs.flat()]));
  const segN = (lines) => lines.reduce((s, L) => s + L.segs.length, 0);
  const opt = { interval: res, max: 12 * res, from: res };
  const rec = (M, lines) => { const out = []; const ctx = new Proxy({}, { get: (_, k) => (...a) => out.push(String(k) + '(' + a.map((v) => (typeof v === 'number' ? r6(v) : v)).join(',') + ')'), set: (_, k, v) => { out.push(String(k) + '=' + v); return true; } }); M.drawContours(ctx, lines); return { n: out.length, hash: hashNums(Array.from(out.join(';'), (c) => c.charCodeAt(0))) }; };
  // 能力层口径：boundary 'none'（世界外不当源）
  const ra = R.worldRaster(w, { res }), Fo = O.chamfer(ra.occ, ra.w, ra.h), Fr = R.distanceGrid(ra.occ, ra.w, ra.h, { frame: false });
  const lo = O.isoLines(Fo, ra.w, ra.h, opt), lr = R.isoLines(Fr, ra.w, ra.h, { ...opt, valid: ra.valid });
  // 补前对照口径：boundary 'source'（世界外也是源，不传 valid）
  const rb = R.worldRaster(w, { res, boundary: 'source' }), lbo = O.isoLines(O.chamfer(rb.occ, rb.w, rb.h), rb.w, rb.h, opt), wcb = R.worldContours(w, { levelHeight: .5, boundary: 'source' });
  const outside = (L) => L.flatMap((x) => x.segs).filter((s) => [[s[0], s[1]], [s[2], s[3]]].some(([x, y]) => { const ix = Math.min(ra.w - 1, Math.round(x)), iy = Math.min(ra.h - 1, Math.round(y)); return !ra.valid[iy * ra.w + ix]; })).length;
  return {
    original: [`${ORIG}/src/distcontour.js`], refactored: [`${LIB}/src/core/distcontour.js`, `${LIB}/src/capabilities/r57-water-layers.js`],
    inputs: { island: ISLAND, raster: `重构 worldRaster(world,{res:2}) → ${ra.w}×${ra.h} occ（水格 / 岛外 = 源），两边同一张 occ`, isoLines: opt, legacy: "boundary:'source'（世界外也当源）只作对照" },
    metrics: [
      metric('measured', 'MEASURED 常量', { ...O.MEASURED }, { ...R.MEASURED }),
      metric('chamfer', 'chamfer 距离场指纹', hashNums(Array.from(Fo)), hashNums(Array.from(Fr))),
      metric('legacy.lines', "boundary:'source' 口径：原版 isoLines vs 重构 worldContours 等值线指纹", segHash(lbo), segHash(wcb.lines)),
      metric('legacy.length', "boundary:'source' 口径：totalLength（栅格单位）", r6(O.totalLength(lbo)), r6(R.totalLength(wcb.lines))),
      metric('draw', 'drawContours 画布命令流（同一组线）', rec(O, lbo), rec(R, lbo)),
      metric('layer.segments', '能力层口径：等值线段数（原版无 valid / 重构 valid 跳过世界外方格）', segN(lo), segN(lr)),
      metric('layer.outside', '能力层口径：端点落在世界外栅格的线段数', outside(lo), outside(lr)),
    ],
    diffs: [
      { kind: 'rule', id: 'world-boundary', metrics: ['layer.segments', 'layer.outside'],
        original: 'marchingSquares 不知道世界边界：岛外 pad 区（不属于任何格）也出线',
        refactored: "marchingSquares(valid)：四角任一在世界外的方格不出线（第 58 批 approxa，世界边界不是等值线的来源）；boundary:'source' 保留补前口径",
        note: `原版在 distcontourlab 画布上源只有岛、画幅边不出线；放到共享世界的栅格上，原版会沿世界外 pad 区多出 ${outside(lo)} 段，重构 valid 掩码把它们去掉（${segN(lo)} → ${segN(lr)} 段）。boundary:'source' 口径下两边逐段一致。` },
      { kind: 'composition', id: 'world-raster', metrics: [],
        original: 'lab 画布上手画 occ',
        refactored: 'worldRaster（格网 → 栅格 occ / top / valid）、distanceGrid（chamfer | edt）、worldContours（世界坐标线段 + 贴格顶高度）',
        note: '栅格化与世界坐标换算是重构接共享岛的新增部分；同一张 occ 下 chamfer 场逐格一致。' },
    ],
    basis: '重构 worldRaster 的同一张 occ 喂两边：chamfer 场、MEASURED、drawContours 命令流相同；世界外不出线的 valid 掩码是登记的规则差异，关掉（boundary:source）后等值线逐段一致。',
  };
}

// ─────────────────────────────────────────────────────────── effects.decal-boil
// 最小 DOM 桩：document.createElement('canvas') 返回带编号的画布，getContext('2d') 是记录调用 / 赋值的上下文
function withRecordingDocument(fn) {
  const log = []; let nextId = 0;
  const fmt = (v) => (typeof v === 'number' ? r6(v) : v && v.__canvas !== undefined ? `canvas#${v.__canvas}` : v && v.__grad !== undefined ? `grad#${v.__grad}` : v);
  const mkCtx = (cid) => new Proxy({}, {
    has: () => true,
    get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient')
      ? (...a) => { const g = { __grad: nextId++, addColorStop: (...b) => log.push([`grad#${g.__grad}.addColorStop`, ...b.map(fmt)]) }; log.push([`c${cid}.${k}`, ...a.map(fmt)]); return g; }
      : (...a) => log.push([`c${cid}.${String(k)}`, ...a.map(fmt)]),
    set: (_, k, v) => { log.push([`c${cid}.${String(k)}=`, fmt(v)]); return true; },
  });
  const prev = globalThis.document;
  globalThis.document = { createElement: () => { const id = nextId++, ctx = mkCtx(id); return { __canvas: id, width: 0, height: 0, getContext: () => ctx }; } };
  try { return { value: fn(mkCtx), log }; } finally { if (prev === undefined) delete globalThis.document; else globalThis.document = prev; }
}

async function parityDecalBoil() {
  const O = await load(`${ORIG}/src/decalfield.js`);
  const R = await load(`${LIB}/src/core/decal-field.js`);
  // 能力层 decalboil 的参数：16×16 格、tilePx 16、stampSize 24、scale .55、warmup 100 步，maxDecals 900
  const cfg = { cols: 16, rows: 16, tilePx: 16, stampSize: 24, scale: 0.55 };
  const stateHash = (f) => hashNums(f.decals.flatMap((d) => [d.cx, d.cz, d.u, d.v, d.rot, d.size, d.alpha, d.color.length, parseInt(d.color.slice(1), 16), d.seed]));
  const logHash = (log) => ({ n: log.length, hash: hashNums(Array.from(log.map((r) => r.join(',')).join(';'), (c) => c.charCodeAt(0))) });
  // 笔刷（DOM 路径）：原版构造时 makeStamp，重构 .stamp 懒加载 —— 两边各在记录画布上跑一遍
  const so = withRecordingDocument(() => O.makeStamp(24, { edge: 0.62, seed: 1427721 }));
  const sr = withRecordingDocument(() => R.makeStamp(24, { edge: 0.62, seed: 1427721 }));
  // 贴花状态：100 步（能力层 warmup）与 400 步（超过 maxDecals 900 之后）
  let fo, fr, frCap;
  withRecordingDocument(() => { fo = new O.DecalField(cfg); });
  fr = new R.DecalField(cfg); frCap = new R.DecalField({ ...cfg, maxDecals: 900 });
  const at = {};
  for (let i = 1; i <= 400; i++) {
    fo.step(); fr.step(); frCap.step();
    if (i === 100) at.w = [stateHash(fo), stateHash(fr), stateHash(frCap), fo.decals.length, fr.decals.length, frCap.decals.length];
  }
  // DOM 渲染命令流：同一组贴花（100 步时状态）、pad=2 / pad=0
  const f100o = (() => { let f; withRecordingDocument(() => { f = new O.DecalField(cfg); }); for (let i = 0; i < 100; i++) f.step(); return f; })();
  const f100r = new R.DecalField(cfg); withRecordingDocument(() => f100r.stamp); for (let i = 0; i < 100; i++) f100r.step();   // 与原版构造时建笔刷同序
  const ro = withRecordingDocument((mk) => { f100o.render(mk('main'), { pad: 2 }); f100o.render(mk('main0'), { pad: 0, showSeams: true }); });
  const rr = withRecordingDocument((mk) => { f100r.render(mk('main'), { pad: 2 }); f100r.render(mk('main0'), { pad: 0, showSeams: true }); });
  return {
    original: [`${ORIG}/src/decalfield.js`], refactored: [`${LIB}/src/core/decal-field.js`, `${LIB}/src/capabilities/r57-combat-layers.js`],
    inputs: { field: { ...cfg, seed: 1427721, rate: 3, jitter: 0.09 }, steps: '100（能力层 warmup）/ 400', render: "DOM render(ctx,{pad:2}) + render(ctx,{pad:0,showSeams:true})，在最小 DOM 桩（编号画布 + 记录调用的 2d 上下文）上跑，比命令流", layerCap: 'maxDecals 900（能力层）' },
    metrics: [
      metric('stamp.commands', 'makeStamp 画布命令流（方片轮廓 + blur 滤镜两遍）', logHash(so.log), logHash(sr.log)),
      metric('step100.state', '100 步贴花状态指纹（无上限）', at.w[0], at.w[1]),
      metric('step400.state', '400 步贴花状态指纹（无上限）', stateHash(fo), stateHash(fr)),
      metric('step400.count', '400 步贴花数（无上限）', fo.decals.length, fr.decals.length),
      metric('render.commands', 'DOM render 命令流（pad 2 + pad 0 / showSeams）', logHash(ro.log), logHash(rr.log)),
      metric('layer.step100', '能力层口径（maxDecals 900）100 步状态指纹', at.w[0], at.w[2]),
      metric('layer.count400', '能力层口径（maxDecals 900）400 步贴花数', fo.decals.length, frCap.decals.length),
      metric('layer.step400', '能力层口径（maxDecals 900）400 步状态指纹', stateHash(fo), stateHash(frCap)),
    ],
    diffs: [
      { kind: 'rule', id: 'max-decals', metrics: ['layer.count400', 'layer.step400'],
        original: '贴花只加不删（数组无限长）',
        refactored: 'maxDecals（能力层 900）：超出淘汰最老的；之后每帧抖动循环少走被删的贴花，随机序列从此与原版分叉',
        note: `第 300 步达到 900 张前两边逐项相同（100 步时状态一致），400 步原版 ${fo.decals.length} 张、重构 ${frCap.decals.length} 张。缺省 maxDecals=Infinity 时 400 步逐项相同。` },
      { kind: 'composition', id: 'software-raster', metrics: [],
        original: '笔刷、染色、渲染、boil/seamStep/audit 全靠 DOM canvas（Node 跑不了，像素依赖浏览器光栅器）',
        refactored: '补 stampMask（多边形覆盖 + 三次盒式模糊近似 blur）+ renderToBuffer（逆旋转双线性采样、source-over、wrap 周期平铺）+ tileSeam / coverPct；能力层只用 renderToBuffer(pad 2, wrap)',
        note: '原版像素来自浏览器 canvas 光栅器，Node 下无法产出可比像素；能比的是两边同一 DOM 路径的命令流（相同）与贴花状态（相同），软件光栅本身没有原版对照。' },
      { kind: 'composition', id: 'lazy-stamp', metrics: [],
        original: '构造函数里立即 makeStamp（需要 document）',
        refactored: '.stamp 懒加载，Node 构造不碰 DOM；笔刷轮廓抽成 stampOutline 与 stampMask 共用同一随机序列',
        note: '命令流相同（stamp.commands），只是调用时机不同。' },
    ],
    basis: '原版与重构 DecalField 在能力层参数下 step 状态、makeStamp / render DOM 命令流逐项相同；maxDecals 上限是登记的规则差异，软件光栅是无原版对照的新增部分。',
  };
}

// ─────────────────────────────────────────────────────────── effects.planetatmo
// 原版 planetatmolab.html 的 draw() 原样在 vm 里跑：滑杆 / 勾选框用最小元素桩，画布上下文收 putImageData 的像素
function planetLab(O) {
  const els = { r: { value: 157 }, t: { value: 0 }, atm: { checked: true }, cld: { checked: true } };
  let last = null;
  const ctx2d = { createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData: (img) => { last = img.data; } };
  const el = (id) => els[id] ?? (els[id] = { width: 0, height: 0, getContext: () => ctx2d, addEventListener() {} });
  for (const k of ['r', 't', 'atm', 'cld']) els[k].addEventListener = () => {};
  const ctx = runLabScript(`${ORIG}/planetatmolab.html`, { bindings: { ATMO: O.ATMO, haloAlpha: O.haloAlpha, haloColor: O.haloColor, cloudField: O.cloudField, terrainColor: O.terrainColor, sphereShade: O.sphereShade, smoothstep: O.smoothstep }, globals: { document: { getElementById: el } } });
  return { draw: ({ t = 0, atm = true, cld = true } = {}) => { els.atm.checked = atm; els.cld.checked = cld; const probe = ctx.__setT(t); return { px: last, probe: { half: probe.half, end: probe.end, edgeL: probe.edgeL, bg: probe.bg } }; } };
}

async function parityPlanetAtmo() {
  const O = await load(`${ORIG}/src/planetatmo.js`);
  const R = await load(`${LIB}/src/sphere/planet-atmo.js`);
  const lab = planetLab(O);
  const cases = [{ t: 0 }, { t: 162 }, { t: 324 }, { t: 600 }, { t: 162, atm: false }, { t: 162, cld: false }];
  const rows = cases.map((c) => {
    const o = lab.draw(c), r = R.renderPlanetPixels(400, 157, c.t, { atm: c.atm ?? true, clouds: c.cld ?? true });
    let diff = 0; for (let i = 0; i < r.length; i++) if (o.px[i] !== r[i]) diff++;
    const p = R.probeHalo(r, 400, 157);
    return { c, o, r, diff, p };
  });
  const tag = (c) => `t${c.t}${c.atm === false ? '.noAtm' : ''}${c.cld === false ? '.noCloud' : ''}`;
  const profO = Array.from({ length: 32 }, (_, i) => { const d = (O.ATMO.HALO[O.ATMO.HALO.length - 1][0] * i) / 31; return [d, O.haloAlpha(d)]; });
  return {
    original: [`${ORIG}/src/planetatmo.js`, `${ORIG}/planetatmolab.html`], refactored: [`${LIB}/src/sphere/planet-atmo.js`, `${LIB}/src/capabilities/r57-water-layers.js`],
    inputs: { lab: '读 planetatmolab.html 的 module 脚本原文、去掉 import 行，在 node:vm 里跑原版 draw()（import 绑定指向原版 src/planetatmo.js；#r=157、#t / #atm / #cld 用元素桩，像素取 putImageData 的 ImageData）；window.__setT(t) 驱动', refactored: 'renderPlanetPixels(400, 157, t, {atm, clouds}) + probeHalo', cases: cases.map(tag) },
    metrics: [
      metric('atmo', 'ATMO 常量表', JSON.parse(JSON.stringify(O.ATMO)), JSON.parse(JSON.stringify(R.ATMO))),
      ...rows.map(({ c, o, r }) => metric(`pixels.${tag(c)}`, `400² 像素指纹 ${tag(c)}`, hashNums(Array.from(o.px)), hashNums(Array.from(r)))),
      metric('pixels.diffCount', '各例逐字节不等数', rows.map(() => 0), rows.map((x) => x.diff)),
      ...rows.filter(({ c }) => c.atm !== false).map(({ c, o, p }) => metric(`probe.${tag(c)}`, `12 点竖扫探针（半宽 / 终点 / 轮廓亮度 / 背景）${tag(c)}`, { half: r6(o.probe.half), end: r6(o.probe.end), edgeL: r6(o.probe.edgeL), bg: r6(o.probe.bg) }, { half: r6(p.half), end: r6(p.end), edgeL: r6(p.edgeL), bg: r6(p.bg) })),
      metric('haloProfile', '边光曲线 32 点采样（原版 haloAlpha 同式采样 vs haloProfile）', profO.map((x) => x.map(r6)), R.haloProfile(32).map((x) => x.map(r6))),
    ],
    diffs: [
      { kind: 'composition', id: 'alpha-sprite', metrics: [],
        original: 'lab 画布背景不透明（alpha 恒 255），画布 400²、R 由滑杆给',
        refactored: 'renderPlanetPixels 的 alphaBg：背景 RGB 取边光色、alpha = 255·haloAlpha，给 3D 精灵贴图；能力层用 128²、R=51、t·20，每 0.5s 重算',
        note: 'alphaBg 只改球外背景像素的 RGB 与 alpha，原版 lab 没有这条路径，无可比原版输出；不开 alphaBg 时与原版 draw() 逐字节相同。' },
    ],
    basis: '原版 planetatmolab.html 的 draw() 在 node:vm 里原样执行，与重构 renderPlanetPixels 在 6 组 t / 边光 / 云壳组合下逐字节相同，探针读数相同；alphaBg 精灵贴图是重构新增路径。',
  };
}

// ─────────────────────────────────────────────────────────── effects.skyfilm
async function paritySkyfilm() {
  const O = await load(`${ORIG}/src/skyfilm.js`);
  const R = await load(`${LIB}/src/core/skyfilm.js`);
  const imgs = [];
  const ctx2d = { createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData: (img) => imgs.push(img.data) };
  const lab = runLabScript(`${ORIG}/engine/skylab.html`, {
    bindings: { renderSky: O.renderSky, probeDrift: O.probeDrift, autocorrHalfWidth: O.autocorrHalfWidth, lumStats: O.lumStats, FILM: O.FILM },
    globals: { document: { getElementById: (id) => (id === 'c' ? { getContext: () => ctx2d } : {}) } },
    tail: 'globalThis.__out = { s, drift, half, top, hor };',
  });
  const o = lab.__out, r = R.runSkyProbe({ size: 512 });
  const pxB = R.skyPixels(512, 512, 11.08), pxA = R.skyPixels(512, 512, 0);
  // 能力层穹顶：128×48、v ∈ [0, 230/512]，每秒重算 —— 两边 skyRGB 同一网格逐点比
  const W = 128, H = 48, VSPAN = 230 / 512, dome = (f, t) => { const out = []; for (let y = 0; y < H; y++) { const v = (1 - y / (H - 1)) * VSPAN; for (let x = 0; x < W; x++) out.push(...f(x / W, v, t)); } return out; };
  const domeO = [0, 1, 7, 30].map((t) => hashNums(dome(O.skyRGB, t))), domeR = [0, 1, 7, 30].map((t) => hashNums(dome(R.skyRGB, t)));
  return {
    original: [`${ORIG}/src/skyfilm.js`, `${ORIG}/engine/skylab.html`], refactored: [`${LIB}/src/core/skyfilm.js`, `${LIB}/src/capabilities/r57-water-layers.js`],
    inputs: { lab: '读 engine/skylab.html 的 module 脚本原文、去掉 import 行，在 node:vm 里原样执行（import 绑定指向原版 src/skyfilm.js；画布上下文桩收 putImageData），脚本尾追加一行把 s / drift / half / top / hor 读出', refactored: 'runSkyProbe({size:512}) + skyPixels(512,512,t)', dome: '能力层穹顶 128×48、v=(1−y/47)·230/512，t ∈ {0,1,7,30}' },
    metrics: [
      metric('film', 'FILM 常量表', { ...O.FILM }, { ...R.FILM }),
      metric('pixels.t11', 'skylab 先渲的 t=11.08 帧像素指纹', hashNums(Array.from(imgs[0])), hashNums(Array.from(pxB))),
      metric('pixels.t0', 'skylab t=0 帧像素指纹', hashNums(Array.from(imgs[1])), hashNums(Array.from(pxA))),
      metric('lumStats', '亮度统计（天空带 230 行）', Object.fromEntries(Object.entries(o.s).map(([k, v]) => [k, r6(v)])), (() => { const s = R.lumStats(R.skyLum(pxA, 512, 230)); return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, r6(v)])); })()),
      metric('drift', 'probeDrift 最佳平移与相关', { dx: o.drift.dx, dy: o.drift.dy, corr: r6(o.drift.corr) }, { dx: r.drift.dx, dy: r.drift.dy, corr: r6(r.drift.corr) }),
      metric('autocorr', '团块自相关半宽（px）', o.half, r.half),
      metric('rowMean', '顶 / 地平线行均值', [r6(o.top), r6(o.hor)], [r6(r.top), r6(r.hor)]),
      metric('dome', '能力层穹顶网格 skyRGB 指纹（t 0/1/7/30）', domeO, domeR),
    ],
    diffs: [
      { kind: 'composition', id: 'headless-probe', metrics: [],
        original: 'renderSky 写 canvas ImageData，skylab.html 在页面里做探针闭环、HUD 标红',
        refactored: 'skyPixels / skyLum / runSkyProbe 把同一闭环收成纯函数并给 checks / pass（判据与 HUD 同），能力层 skyRGB 逐格写 DataTexture',
        note: '算法与常数原样；闭环读数与原版 skylab 执行结果相同，判据布尔化是重构新增。' },
    ],
    basis: '原版 skylab.html 的探针闭环在 node:vm 里原样执行，与重构 runSkyProbe 的像素、亮度统计、漂移、自相关半宽、行均值全部相同；能力层穹顶网格上两边 skyRGB 逐点相同。',
  };
}

// ─────────────────────────────────────────────────────────── effects.splash-rings
async function paritySplashRings() {
  const THREE = await import('three');
  const O = await load(`${ORIG}/engine/splash.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c1-layers.js`);
  const R = await load(`${LIB}/src/life/splash-rings.js`);
  const { top } = await load(`${LIB}/src/capabilities/ops.js`);
  const { createWaterfalls } = await load(`${LIB}/src/water/waterfall-ribbons.js`);
  const w = await testIsland(), FR = 600, DT = 1 / 60, SEED = 1258421;
  const snap = (g) => g.children.map((m) => [...m.position.toArray(), m.scale.x, m.scale.z, m.material.opacity].map(r6));
  // 重构：真实跑能力层 splashrings（refresh → update），定种子替换 Math.random
  const host = { scene: new THREE.Scene(), levelHeight: 0.5 };
  const layerFrames = [], layerStats = [];
  let layerCount = 0;
  await seededRandom(SEED, () => {
    const L = FACTORIES.splashrings(host); L.refresh(w); layerCount = L.count;
    const g = host.scene.children[0];
    for (let f = 0; f < FR; f++) { L.update(DT); layerFrames.push(snap(g)); }
    layerStats.push(g.children.length); L.dispose();
  });
  // 原版：照层 refresh 的落点规则（瀑布脚 bottomY 0 + 贴岸水格每 7 取 1）、同一随机抽取顺序驱动原版 createSplash
  const T = (id) => (id >= 0 ? top(w, id) : 0);
  const riverIds = w.river ? w.grid.cells.filter((c) => w.river[c.id]).map((c) => c.id) : [];
  let sites = [], fallSites = 0;
  const drive = (create, scene = new THREE.Scene()) => seededRandom(SEED, () => {   // 场景在定种子之外建，与层的 host.scene 同
    const sp = create(scene, { waterY: 0 }), frames = [], stats = [];
    // three 建对象时 generateUUID 也吃 Math.random：瀑布须与层 refresh 同序建一遍再丢掉，随机序列才与层对齐
    const falls = createWaterfalls(w, w.grid, { cells: riverIds }, { levelHeight: 0.5, minDrop: 2 });
    sites = falls.sites.filter((q) => q.bottomY === 0).map((q) => ({ x: q.x, z: q.z })); fallSites = sites.length;
    falls.dispose();
    w.grid.cells.forEach((c, i) => { if (i % 7 === 0 && T(c.id) === 0 && c.edgeNeighbors.some((n) => T(n) > 0)) sites.push({ x: c.cx, z: c.cz }); });
    let clock = 0, next = 0, impacts = 0;
    for (let f = 0; f < FR; f++) {
      clock += DT;
      if (sites.length && clock >= next) { const s = sites[(Math.random() * sites.length) | 0]; sp.impact({ x: s.x, z: s.z, strength: 0.7 + Math.random() * 0.3 }); next = clock + 0.45 + Math.random() * 0.5; impacts++; }
      sp.update(DT); frames.push(snap(sp.group));
      if (f % 60 === 59) stats.push(sp.stats());
    }
    sp.dispose();
    return { frames, stats, impacts, left: scene.children.length };
  });
  const o = await drive(O.createSplash), r = await drive(R.createSplash);
  const flat = (fr) => hashNums(fr.flat(2));
  const firstDiff = (a, b) => a.findIndex((x, i) => !same(x, b[i]));
  // 补充：原版 r58-splash 用例口径（scale 1.2、waterY .1、两次落水 + 一次 pulse）
  const unit = (create) => { const sc = new THREE.Scene(), s = create(sc, { waterY: 0.1, scale: 1.2 }); s.impact({ x: 1, z: -2 }); s.impact({ x: -3, z: 0.5, strength: 0.6, delay: 0.3 }); s.pulse({ x: 0, z: 0 }); const fr = []; for (let f = 0; f < 120; f++) { s.update(DT); fr.push(snap(s.group)); } return { hash: flat(fr), stats: s.stats() }; };
  return {
    original: [`${ORIG}/engine/splash.js`], refactored: [`${LIB}/src/life/splash-rings.js`, `${LIB}/src/capabilities/r58-c1-layers.js`],
    inputs: { island: ISLAND, sites: `瀑布脚（bottomY 0）${fallSites} 处 + 贴岸水格每 7 取 1，共 ${sites.length} 处（河道 ${riverIds.length} 格）`, layer: `重构侧真实运行能力层 FACTORIES.splashrings(host).refresh / update(1/60) × ${FR} 帧，Math.random 换成 mulberry32(${SEED})`, original: '原版 createSplash 由同一落点表、同一随机抽取顺序（落点 / 强度 / 间隔）驱动，与层的 update 同式；three 的 generateUUID 也消耗 Math.random，故照层 refresh 同序建一遍瀑布（取落点后丢掉）对齐随机序列', unit: '另跑 r58-splash 口径：scale 1.2、waterY .1、两次 impact + 一次 pulse，120 帧' },
    metrics: [
      metric('sites', '落点数（层 count vs 原版驱动用的落点表）', sites.length, layerCount),
      metric('impacts', `${FR} 帧内落水次数`, o.impacts, r.impacts),
      metric('frames.layer', `${FR} 帧逐帧环 mesh 位置 / 缩放 / 不透明度指纹（原版 vs 能力层）`, flat(o.frames), flat(layerFrames)),
      metric('frames.firstDiff', '第一处不等帧（−1 = 无）', -1, firstDiff(o.frames, layerFrames)),
      metric('frames.module', '同一驱动下原版 vs 重构模块逐帧指纹', flat(o.frames), flat(r.frames)),
      metric('stats', '每秒 stats()（active / kinds / maxRadius / clock）', o.stats, r.stats),
      metric('dispose', 'dispose 后场景残留', o.left, r.left),
      metric('unit', 'r58-splash 口径 120 帧指纹与 stats', unit(O.createSplash), unit(R.createSplash)),
    ],
    diffs: [],
    basis: '重构 splash-rings.js 是原版 engine/splash.js 的逐字移植；能力层真实运行的逐帧环状态与原版在同一落点 / 随机序列下逐帧相同。',
  };
}

// ─────────────────────────────────────────────────────────── effects.vox-debug
async function parityVoxDebug() {
  const O = await load(`${ORIG}/src/voxdebug.js`);
  const R = await load(`${LIB}/src/render/voxdebug.js`);
  const w = await testIsland();
  const logHash = (log) => ({ n: log.length, hash: hashNums(Array.from(log.map((r) => r.join(',')).join(';'), (c) => c.charCodeAt(0))) });
  // voxdebug.html 口径：24³ 灌球 (15,8,12,r 9.6)，S 8.4，画幅 420
  const S = 8.4, OX = 210 - 12 * S * 0.866 + 12 * S * 0.866, OY = 150;
  const lab = (M) => withRecordingDocument((mk) => {
    const grid = new M.VoxGrid(24, 24, 24); grid.sphere(15, 8, 12, 9.6);
    const ctx = mk('c'), lat = M.drawLattice(ctx, grid, S, OX, OY), surf = M.drawSurfaceWire(ctx, grid, S, OX, OY);
    const [sx, sy] = M.iso(15, 8, 12, S, OX, OY); const ring = M.drawHUD(ctx, 210, 210, 420, { x: sx, y: sy });
    return { lat, surf, ring: r6(ring), cells: hashNums(Array.from(grid.d)) };
  });
  const lo = lab(O), lr = lab(R);
  // 共享岛：重构 voxGridFromWorld 把不规则格落到规则体素（两边吃同一张 VoxGrid），再走两边的 2D 画法
  const { grid: vg } = R.voxGridFromWorld(w);
  const toOrig = new O.VoxGrid(...vg.dim); toOrig.d.set(vg.d);
  const isl = (M, g) => withRecordingDocument((mk) => { const ctx = mk('c'); return { lat: M.drawLattice(ctx, g, 4, 400, 40), surf: M.drawSurfaceWire(ctx, g, 4, 400, 40) }; });
  const io = isl(O, toOrig), ir = isl(R, vg);
  // 能力层口径：worldVoxEdges（3D、不规则格、全部暴露面）。同一个球按方格世界（列 = 格、位 = 层，L = 1）喂进去，与原版 2D 画法的棱数并列
  const sphere = new O.VoxGrid(24, 24, 24); sphere.sphere(15, 8, 12, 9.6);
  const [nx, ny, nz] = sphere.dim, cells = [], solid = new Uint32Array(nx * nz);
  const id = (x, z) => (x < 0 || z < 0 || x >= nx || z >= nz ? -1 : z * nx + x);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    cells.push({ id: id(x, z), cx: x + 0.5, cz: z + 0.5, pts: [{ x, z }, { x: x + 1, z }, { x: x + 1, z: z + 1 }, { x, z: z + 1 }], edgeNeighbors: [id(x, z - 1), id(x + 1, z), id(x, z + 1), id(x - 1, z)] });
    for (let y = 0; y < ny; y++) if (sphere.get(x, y, z)) solid[id(x, z)] |= 1 << y;
  }
  const ve = R.worldVoxEdges({ grid: { cells }, solid, rock: new Uint32Array(nx * nz) }, { L: 1 });
  const exposedFaces = (() => { let n = 0; for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) if (sphere.get(x, y, z)) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) if (!sphere.get(x + dx, y + dy, z + dz)) n++; return n; })();
  const wl = R.worldVoxEdges(w, { L: 0.5 });
  return {
    original: [`${ORIG}/src/voxdebug.js`, `${ORIG}/engine/voxdebug.html`], refactored: [`${LIB}/src/render/voxdebug.js`, `${LIB}/src/capabilities/r57-grid.js`, `${LIB}/src/capabilities/r57-grid-layers.js`],
    inputs: { lab: 'voxdebug.html 口径：VoxGrid 24³ + sphere(15,8,12,9.6)，S 8.4、原点 (210,150)，drawLattice → drawSurfaceWire → drawHUD(210,210,420,选中格)，最小 DOM 桩记录画布命令流', island: `${ISLAND}；重构 voxGridFromWorld 落成 ${vg.dim.join('×')} 体素，同一张体素喂两边 2D 画法（s 4）`, layer: `同一个 24³ 球按方格世界（列=格、位=层、L 1）喂 worldVoxEdges；共享岛上能力层 worldVoxEdges(L .5) 暗格 ${wl.lattice.length} / 亮面 ${wl.surface.length} 段` },
    metrics: [
      metric('voxhud', 'VOXHUD 常量表', { ...O.VOXHUD }, { ...R.VOXHUD }),
      metric('lab.grid', '灌球体素指纹', lo.value.cells, lr.value.cells),
      metric('lab.counts', 'lab 口径暗格 / 亮面棱数与环半径', { lat: lo.value.lat, surf: lo.value.surf, ring: lo.value.ring }, { lat: lr.value.lat, surf: lr.value.surf, ring: lr.value.ring }),
      metric('lab.commands', 'lab 口径画布命令流', logHash(lo.log), logHash(lr.log)),
      metric('island.counts', '共享岛体素上暗格 / 亮面棱数', io.value, ir.value),
      metric('island.commands', '共享岛体素上画布命令流', logHash(io.log), logHash(ir.log)),
      metric('layer.surface', '同一球：亮面棱数（原版 2D 屏幕去重、只画 top/+x/+z vs 能力层 worldVoxEdges 3D 全部暴露面）', lo.value.surf, ve.surface.length),
      metric('layer.lattice', '同一球：暗格棱数（原版 top/+x/+z 三向外壳、屏幕去重 vs worldVoxEdges 每格第一空层底面轮廓）', lo.value.lat, ve.lattice.length),
    ],
    diffs: [
      { kind: 'rule', id: '3d-all-faces', metrics: ['layer.surface', 'layer.lattice'],
        original: '2D 等距画布：亮面只画三个朝镜头的面（top / +x / +z），暗格是三向"从外往里第一个空格"的外壳；棱按投影后屏幕坐标 0.1px 去重（不同 3D 棱投影重合只画一次）',
        refactored: `worldVoxEdges 出 3D 世界坐标线段给 three：亮面 = 全部暴露面（含 −x / −z / 侧邻出界，底面除外），暗格 = 每格第一空层的底面轮廓（只有顶向一层壳），棱按 3D 端点 1e-3 去重；同一球 ${exposedFaces} 个非底暴露面`,
        note: `3D 显示层可旋转视角，故不能只画固定朝向的三个面，也不能按某一投影去重；原版 2D 画法在重构里逐行保留（lab / 共享岛体素两种输入下命令流相同）。同一球上原版暗格 ${lo.value.lat} / 亮面 ${lo.value.surf}，worldVoxEdges 暗格 ${ve.lattice.length} / 亮面 ${ve.surface.length}。` },
      { kind: 'composition', id: 'world-adapters', metrics: [],
        original: '只有 VoxGrid 规则体素容器',
        refactored: 'voxGridFromWorld（不规则格按格心落到规则体素）与 worldVoxEdges（直接在不规则格上出 3D 线段）两个世界接线',
        note: '接线是重构新增；voxGridFromWorld 的输出原样喂原版画法可跑通（island.*）。' },
    ],
    basis: '原版 voxdebug.js 的 2D 画法在 lab 与共享岛体素两种输入下与重构逐命令相同；能力层改用 3D worldVoxEdges（全部暴露面、3D 去重），棱数差异按同一球实测登记。',
  };
}

// ─────────────────────────────────────────────────────────── effects.birds
async function parityBirds() {
  const THREE = await import("three");
  const O = await load(`${ORIG}/src/birds.js`);
  const OT = await load(`${ORIG}/src/town.js`);
  const R = await load(`${LIB}/src/life/birds.js`);
  const RS = await load(`${LIB}/src/core/spatial.js`);
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const { World } = await load(`${LIB}/src/core/world.js`);
  const { generateDemo } = await load(`${LIB}/src/world/townDemo.js`);
  const w = generateDemo(new World(RS.decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }))), 20261031, 0);
  const wi = await testIsland();
  const water = { value: new THREE.Color('#8fd0d0') };
  const geo = R.ridgeGeometryFromWorld(w, { levelHeight: 0.5 });
  // 原版城镇接口只读 town.top(cell)；共享 World 自带同名方法，直接喂给原版
  const mk = (M, idx) => new M.Birds({ town: w, grid: w.grid, index: idx, levelHeight: 0.5, water, seed: 7 });
  const ob = mk(O, OT.buildCellIndex(w.grid)), rb = mk(R, RS.buildCellIndex(w.grid));
  ob.refresh(geo); rb.refresh(geo);
  const P = (b) => hashNums(b.perches.flatMap((p) => [p.x, p.y, p.z, p.dir, p.cell.id, p.peak ? 1 : 0]));
  const S = (b) => ({ n: b.birds.length, states: b.birds.map((x) => x.state[0]).join(''), hash: hashNums(b.birds.flatMap((x) => [x.pos.x, x.pos.y, x.pos.z, x.yaw])) });
  const M = (b) => ({ sit: b.sit.count, fly: b.fly.count, sitHash: hashNums(b.sit.instanceMatrix.array.slice(0, b.sit.count * 16)), flyHash: hashNums(b.fly.instanceMatrix.array.slice(0, b.fly.count * 16)), wing: hashNums(b.wingAttr.array.slice(0, b.fly.count)) });
  const init = [S(ob), S(rb)];
  const seen = [new Set(), new Set()];
  for (let f = 0; f < 1200; f++) { ob.update(1 / 30); rb.update(1 / 30); ob.birds.forEach((b) => seen[0].add(b.state)); rb.birds.forEach((b) => seen[1].add(b.state)); }
  // 岩石台地：给岩石顶也造屋顶几何（topIsBuilt 恒真），看两边谁把它当屋顶
  const rockIds = new Set(wi.grid.cells.filter((c) => wi.top(c) >= 2 && !wi.topIsBuilt(c)).map((c) => c.id));
  const fakeGeo = R.ridgeGeometryFromWorld({ grid: wi.grid, top: (c) => wi.top(c), topIsBuilt: () => true }, { levelHeight: 0.5 });
  const mk2 = (M, idx) => new M.Birds({ town: wi, grid: wi.grid, index: idx, levelHeight: 0.5, water, seed: 7 });
  const ob2 = mk2(O, OT.buildCellIndex(wi.grid)), rb2 = mk2(R, RS.buildCellIndex(wi.grid));
  ob2.refresh(fakeGeo); rb2.refresh(fakeGeo);
  const onRock = (b) => ({ perches: b.perches.length, onRock: b.perches.filter((p) => rockIds.has(p.cell.id)).length, birds: b.birds.length });
  // pointInQuad：岛上全部格 × 格心与四角内缩点（四边格），另加一个五边形
  const probes = [];
  for (const c of w.grid.cells) { probes.push([c.pts, c.cx, c.cz]); for (const p of c.pts) probes.push([c.pts, p.x + (c.cx - p.x) * 0.05, p.z + (c.cz - p.z) * 0.05], [c.pts, p.x - (c.cx - p.x) * 0.05, p.z - (c.cz - p.z) * 0.05]); }
  const pq = (f) => probes.map(([pts, x, z]) => (f(pts, x, z) ? 1 : 0));
  const pent = [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 1.5 }, { x: 1, z: 3 }, { x: -1, z: 1.5 }];
  const pentPts = [[1, 1.5], [-0.5, 1.5], [-0.2, 1.2], [0.3, 2.4], [2.6, 2.2], [1, -0.5]];
  const pentRes = (f) => pentPts.map(([x, z]) => (f(pent, x, z) ? 1 : 0)).join('');
  const sides = new Set(w.grid.cells.map((c) => c.pts.length));
  const mats = (b) => [b.sit, b.sitOutline, b.fly, b.sitRef, b.flyRef].map((m) => ({ type: m.material.type, color: m.material.color?.getHexString(), side: m.material.side, transparent: m.material.transparent, depthWrite: m.material.depthWrite, renderOrder: m.renderOrder, castShadow: m.castShadow, frustumCulled: m.frustumCulled }));
  const out = {
    original: [`${ORIG}/src/birds.js`, `${ORIG}/src/town.js`], refactored: [`${LIB}/src/life/birds.js`, `${LIB}/src/core/spatial.js`, `${LIB}/src/capabilities/r58-c2.js`, `${LIB}/src/capabilities/r58-c2-layers.js`],
    inputs: { town: `原版首屏小镇：重构 World(decorateCells(buildQuadGrid({radius:10,hexSize:1}))) + generateDemo(seed 20261031, scheme 0)（legacy 口径，与原版 demo.js 逐格同，见 REACodeRefactoring/tests/r58-demo.mjs），同一个 World 喂两边`, island: `岩石台地对照：${ISLAND}`, geometry: '两边吃同一份屋顶几何：重构 ridgeGeometryFromWorld(levelHeight .5)（原版用烘好的城镇网格，node 下没有，故用能力层同款几何）', birds: 'new Birds({town: 共享 World, grid, index: 各自 buildCellIndex, levelHeight .5, seed 7})，refresh(同一几何) 后 update(1/30) × 1200 帧', rock: `岩石台地 ${rockIds.size} 格：把 topIsBuilt 恒真造一份含岩石顶的屋顶几何再 refresh`, pointInQuad: `小镇 ${w.grid.cells.length} 格（边数 ${[...sides].join('/')}）× 格心 + 角点内外 5% 共 ${probes.length} 个探针；另加一个五边形 6 个探针` },
    metrics: [
      metric('perches', '同一几何上的栖位（xyz / dir / cell / peak）', { n: ob.perches.length, hash: P(ob) }, { n: rb.perches.length, hash: P(rb) }),
      metric('birds.init', 'refresh 后鸟群（数量 / 状态 / 位置 / 朝向）', init[0], init[1]),
      metric('birds.t40', '40 秒后鸟群逐只', S(ob), S(rb)),
      metric('instances.t40', '40 秒后停鸟 / 飞鸟实例矩阵与翅膀属性', M(ob), M(rb)),
      metric('stats', 'stats', ob.stats, rb.stats),
      metric('states.seen', '40 秒内走过的状态', [...seen[0]].sort(), [...seen[1]].sort()),
      metric('materials', '五个实例网格的材质与网格标志', mats(ob), mats(rb)),
      metric('reflection', '倒影组镜像', ob.reflection.scale.y, rb.reflection.scale.y),
      metric('pointInQuad.island', '小镇网格格点内判定', hashNums(pq(OT.pointInQuad)), hashNums(pq(RS.pointInQuad))),
      metric('rock.perches', '含岩石顶的几何：栖位数 / 落在岩石台地上的栖位 / 鸟数', onRock(ob2), onRock(rb2)),
      metric('pointInQuad.pentagon', '五边形探针内判定', pentRes(OT.pointInQuad), pentRes(RS.pointInQuad)),
    ],
    diffs: [
      { kind: 'rule', id: 'rock-not-roof', metrics: ['rock.perches'],
        original: 'findRoofPerches 的 isRoofCell = town.top(c) ≥ 2（岩石台地顶也算屋顶）',
        refactored: 'isRoofCell = top(c) ≥ 2 且 topIsBuilt(c)（只停房顶，不停岩石台地）',
        note: `同一份含岩石顶的几何：原版 ${onRock(ob2).onRock} 个栖位落在岩石台地上，重构 ${onRock(rb2).onRock}；栖位少了鸟数也跟着少（min(96, 0.75·栖位+8)）。` },
      { kind: 'rule', id: 'point-in-polygon', metrics: ['pointInQuad.pentagon'],
        original: 'town.js pointInQuad 只看前 4 条边（i < 4，pts[(i+1)%4]）',
        refactored: 'core/spatial.js pointInQuad 看全部 n 条边',
        note: `四边格上逐探针相同（pointInQuad.island）；只在非四边形上不同。小镇网格的格边数为 ${[...sides].join('/')}，鸟群对拍不受影响。` },
      { kind: 'composition', id: 'render-mode', metrics: [],
        original: '材质是裸 ShaderMaterial',
        refactored: '停鸟 / 飞鸟的 Lambert / Basic 材质经 attachRenderMode 挂 onBeforeCompile（接重构的白模 / 反照率显示模式开关）；材质类型、颜色与网格标志不变（materials 相同）',
        note: '显示模式默认关（RENDER_MODE 0），默认渲染与原版同；开白模 / 反照率时才不同，是重构新增的全局调试开关。' },
      { kind: 'composition', id: 'world-ridge-geometry', metrics: [],
        original: '栖位从烘好的城镇网格顶点找',
        refactored: '没有 WorldMesh 时用 ridgeGeometryFromWorld 按 World 造最小屋顶几何（两坡 / 尖顶）；显示层有 WorldMesh 时仍用其顶点',
        note: '本对拍两边吃同一份 ridgeGeometryFromWorld 几何，所以栖位 / 鸟群比较的是同一输入下的 findRoofPerches 与 Birds 状态机。' },
    ],
    basis: '同一几何、同一种子下栖位、鸟群初态、40 秒逐只状态与实例矩阵全部相同；登记岩石台地不当屋顶与多边形判定两条规则差。',
  };
  for (const b of [ob, rb, ob2, rb2]) b.dispose();
  geo.dispose(); fakeGeo.dispose();
  return out;
}

// ─────────────────────────────────────────────────────────── effects.backlit-rim
async function parityBacklitRim() {
  const THREE = await import('three');
  const O = await load(`${ORIG}/engine/backlit.js`);
  const R = await load(`${LIB}/src/core/backlit-rim.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c1-layers.js`);
  const strip = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '');
  // 一块带 aEdge 属性的网格当 WorldMesh（显示层按 aEdge 找世界网格），两边都套在它上
  const geo = new THREE.BoxGeometry(2, 1, 3, 2, 1, 2);
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1));
  const src = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  src.position.set(1, 2, 3); src.updateMatrixWorld(true);
  const view = (rim) => {
    const m = rim.mesh.material, u = m.uniforms;
    return {
      vert: hashNums(Array.from(strip(m.vertexShader), (c) => c.charCodeAt(0))), frag: hashNums(Array.from(strip(m.fragmentShader), (c) => c.charCodeAt(0))),
      flags: { side: m.side, blending: m.blending, depthWrite: m.depthWrite, transparent: m.transparent },
      uniforms: { uSun: u.uSun.value.toArray().map(r6), uWidth: u.uWidth.value, uStrength: u.uStrength.value, uBias: u.uBias.value },
      mesh: { renderOrder: rim.mesh.renderOrder, frustumCulled: rim.mesh.frustumCulled, isBacklitRim: rim.mesh.userData.isBacklitRim, sharesGeometry: rim.mesh.geometry === geo },
      colour: u.uColour.value.toArray().map(r6),
    };
  };
  const api = (rim) => {
    const g = new THREE.Group(); g.add(rim.mesh);
    rim.setSun(new THREE.Vector3(0, 0, 2)); const sun = rim.mesh.material.uniforms.uSun.value.toArray();
    rim.setStrength(3); const st = rim.mesh.material.uniforms.uStrength.value;
    rim.dispose();
    return { sun, strength: st, removed: rim.mesh.parent === null };
  };
  const od = view(O.createBacklitRim(src)), rd = view(R.createBacklitRim(src));
  const opt = { colour: '#88aaff', width: 0.05, strength: 1.3, sunDir: new THREE.Vector3(-1, 0.4, 0.2) };
  const oo = view(O.createBacklitRim(src, opt)), ro = view(R.createBacklitRim(src, opt));
  const rs = view(R.createBacklitRim(src, { ...opt, convertSRGB: true }));
  const oa = api(O.createBacklitRim(src)), ra = api(R.createBacklitRim(src));
  // 能力显示层：场景里放 WorldMesh，refresh 后挂上的外壳 vs 原版同一源网格
  const scene = new THREE.Scene(); scene.add(src);
  const layer = FACTORIES.backlitrim({ scene, levelHeight: 0.5 });
  layer.refresh(null);
  let lr = null; scene.traverse((o) => { if (o.userData?.isBacklitRim) lr = o; });
  const lv = lr ? view({ mesh: lr }) : null;
  const followBefore = lr ? lr.matrix.toArray().map(r6) : null;
  src.position.set(-4, 0, 1); src.updateMatrixWorld(true); layer.update(1 / 60);
  const follow = lr ? { before: followBefore, after: lr.matrix.toArray().map(r6), src: src.matrixWorld.toArray().map(r6) } : null;
  layer.dispose(); geo.dispose();
  const noColour = (v) => { const { colour, ...rest } = v; return rest; };
  const linear = new THREE.Color('#ffd9a8').toArray().map(r6);
  return {
    original: [`${ORIG}/engine/backlit.js`], refactored: [`${LIB}/src/core/backlit-rim.js`, `${LIB}/src/capabilities/r58-c1.js`, `${LIB}/src/capabilities/r58-c1-layers.js`],
    inputs: { source: 'THREE.BoxGeometry(2,1,3,2,1,2) + aEdge 属性（显示层按它认 WorldMesh），位置 (1,2,3)', defaults: '两边 createBacklitRim(src) 默认参数', options: "{colour '#88aaff', width .05, strength 1.3, sunDir (-1,.4,.2)}；重构另加 convertSRGB:true 一档", api: 'setSun((0,0,2)) / setStrength(3) / dispose', layer: 'FACTORIES.backlitrim({scene 含该网格}).refresh() 挂上的外壳；之后把源网格挪到 (-4,0,1) 再 update', shader: '着色器去注释去空白后逐字比（FNV 指纹）', three: `vendor/three.module.js（ColorManagement 开：new Color('#ffd9a8') 已是线性 ${JSON.stringify(linear)}）` },
    metrics: [
      metric('shader.default', '默认档：顶点 / 片元着色器指纹、混合与深度标志、uSun / uWidth / uStrength / uBias、网格标志', noColour(od), noColour(rd)),
      metric('shader.options', '自定参数档（除颜色）', noColour(oo), noColour(ro)),
      metric('api', 'setSun 归一 / setStrength / dispose 摘下', oa, ra),
      metric('layer.material', '能力显示层挂上的外壳（除颜色） vs 原版同源网格', noColour(od), lv && noColour(lv)),
      metric('colour.srgb', '颜色档：原版默认 vs 重构 convertSRGB:true（自定颜色）', oo.colour, rs.colour),
      metric('colour.default', '默认 uColour（线性分量）', od.colour, rd.colour),
      metric('colour.layer', '能力显示层 uColour', od.colour, lv && lv.colour),
    ],
    diffs: [
      { kind: 'rule', id: 'colour-no-double-linear', metrics: ['colour.default', 'colour.layer'],
        original: `uColour = new Color(colour).convertSRGBToLinear()；three 开了 ColorManagement 时 new Color(hex) 已经转成线性，再转一次 = 两次 sRGB→线性，实测 #ffd9a8 → ${JSON.stringify(od.colour)}`,
        refactored: `默认 convertSRGB:false，只做 new Color(colour) 一次转换 → ${JSON.stringify(rd.colour)}；convertSRGB:true 时与原版逐位相同（colour.srgb 相等）`,
        note: '着色器输出 uColour·strength·rim，故逆光边在同一 rim 下各通道亮度按上述比例不同（原版更暗更偏橙）；重构约定颜色只转一次。' },
      { kind: 'composition', id: 'layer-follows-worldmesh', metrics: [],
        original: '调用方自己把 mesh add 到源网格所在场景（外壳几何在源网格局部坐标，跟源网格的变换走由调用方保证）',
        refactored: `显示层在场景里按 aEdge 找 WorldMesh 自动挂，外壳 matrixAutoUpdate=false 并每帧拷源网格 matrixWorld；源网格换几何时重挂。实测挪动后外壳矩阵 = 源 matrixWorld：${follow ? same(follow.after, follow.src) : '无外壳'}`,
        note: '外壳材质与原版同（layer.material 相同），只是挂接方式是重构新增。' },
    ],
    basis: '原版 backlit.js 与重构 backlit-rim.js 在默认 / 自定参数下着色器逐字、混合深度标志、uniform、网格标志与 API 行为一致，能力显示层挂的外壳亦同；唯一差异是重构默认不对颜色二次做 sRGB→线性，实测登记。',
  };
}

// ─────────────────────────────────────────────────────────── 注册表
const FILES = [
  { id: 'combat.ballistic-candidates', fn: parityBallisticCandidates, line: 'projectiles' },
  { id: 'combat.ballistic-lut', fn: parityBallisticLut, line: 'projectiles' },
  { id: 'combat.berth-schedule', fn: parityBerthSchedule, line: 'combat' },
  { id: 'combat.poly-flow', fn: parityPolyFlow, line: 'navigation' },
  { id: 'combat.crowd-fluid', fn: parityCrowdFluid, line: 'navigation' },
  { id: 'grid.halfedge-arrows', fn: parityHalfedgeArrows, line: 'grid' },
  { id: 'debug.job-clock', fn: parityJobClock, line: 'tools' },
  { id: 'effects.blood-field', fn: parityBloodField, line: 'combat' },
  { id: 'grid.distcontour', fn: parityDistcontour, line: 'navigation' },
  { id: 'effects.decal-boil', fn: parityDecalBoil, line: 'lines' },
  { id: 'effects.planetatmo', fn: parityPlanetAtmo, line: 'sphere' },
  { id: 'effects.skyfilm', fn: paritySkyfilm, line: 'animals' },
  { id: 'effects.splash-rings', fn: paritySplashRings, line: 'animals' },
  { id: 'effects.vox-debug', fn: parityVoxDebug, line: 'navigation' },
  { id: 'effects.birds', fn: parityBirds, line: 'animals' },
  { id: 'effects.backlit-rim', fn: parityBacklitRim, line: 'lines' },
];
// 原版无对应实现：不写 parity 文件，④ 如实保留缺口
export const GAPS = [
  { id: 'combat.keyframe-rig', reason: '本能力是原创骨骼关键帧动作：core/anim-clips.js 的 14 段动作 × 17 个关节通道 + 四肢 / 武器正向运动学（能力登记 r62.js）。原版 REACode 没有任何关键帧 / 骨骼 / 姿态动画：src/combatfx.js 只有单位状态机（walk/air/fall/land/stun/dead）、击退、长矛一次性线段命中、贴花与血浸透；src/meleeblood.js / src/dirsprites.js 只画静态 2D 单位剪影与血贴花。原作 Bad North 的动作是手做骨骼动画（版权美术资产），仓库里没有。全仓 grep keyframe / skeleton / pose / swing / windup 无对应实现，没有同一行为的原版函数可对拍。' },
  { id: 'combat.melee-poses', reason: '本能力是程序化近战姿态：core/combat-poses.js 把挥砍按 melee-sweep 扫掠角采 windup / contact / follow 关键帧（smoothstep 过渡）、突刺伸出量随 age/duration 变化、举盾 / 受击定时姿态与刃迹拖尾。原版 src/combatfx.js 的 thrust(spear, targets) 是单帧点到线段命中（无时间进程、无扫掠角、无姿态采样），也没有挥砍扫掠与刃迹；全仓无姿态 / 关键帧实现。没有同一行为的原版函数可对拍。' },
];

export async function buildRegParityB({ now = new Date(), only = null } = {}) {
  const files = {}, errors = {}, generatedAt = now.toISOString();
  for (const { id, fn, line } of FILES) {
    if (only && !only.includes(id)) continue;
    let doc;
    try { doc = await fn(); } catch (e) { errors[id] = e.stack || String(e); continue; }
    const unequal = doc.metrics.filter((m) => !m.equal);
    if (!doc.metrics.length) { errors[id] = '没有任何实算指标'; continue; }
    const covered = new Set(doc.diffs.flatMap((d) => d.metrics || []));
    const loose = unequal.filter((m) => !covered.has(m.id));
    if (loose.length) { errors[id] = '登记外差异：' + loose.map((m) => `${m.id}(${JSON.stringify(m.original)} | ${JSON.stringify(m.refactored)})`).join(', '); continue; }
    // diff 里列出的指标只保留实测确实不等的（候选清单里实测相等的去掉，免得把相等项登记成差异）
    const uneqIds = new Set(unequal.map((m) => m.id)), known = new Set(doc.metrics.map((m) => m.id));
    for (const d of doc.diffs) { if (d.metrics) { const bogus = d.metrics.filter((x) => !known.has(x)); if (bogus.length) throw new Error(`${id} diff ${d.id} 引用了不存在的指标 ${bogus}`); d.metrics = d.metrics.filter((x) => uneqIds.has(x)); } }
    const verdict = unequal.length || doc.diffs.length ? 'diff-registered' : 'equivalent';
    files[`${PARITY_DIR}/${id}.json`] = { capability: id, schemaVersion: 1, parityVersion: 1, generatedAt, generator: GENERATOR, line, sameCriteriaEqual: verdict === 'equivalent', verdict, ...doc };
  }
  return { files, gaps: GAPS, errors };
}
export const REG_PARITY_B_IDS = FILES.map((f) => f.id);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stdout = process.argv.includes('--stdout');
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const { files, gaps, errors } = await buildRegParityB({ only: onlyArg ? onlyArg.slice(7).split(',') : null });
  for (const [rel, doc] of Object.entries(files)) {
    const bad = doc.metrics.filter((m) => !m.equal).map((m) => m.id);
    if (stdout) { console.log(rel, '→', doc.verdict, `(${doc.metrics.length} metrics, ${doc.diffs.length} diffs${bad.length ? ', unequal: ' + bad.join(',') : ''})`); for (const m of doc.metrics) console.log('   ', m.equal ? '=' : '≠', m.id, JSON.stringify(m.original), '|', JSON.stringify(m.refactored)); continue; }
    fs.mkdirSync(path.join(ROOT, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, rel), JSON.stringify(doc, null, 1) + '\n');
    console.log('wrote', rel, '→', doc.verdict);
  }
  for (const g of gaps) console.log('gap', g.id, '—', g.reason);
  for (const [id, e] of Object.entries(errors)) console.error('ERROR', id, e);
  if (Object.keys(errors).length) process.exitCode = 1;
}
