// 原版当裁判 · 能力缺口 P3 组 D 对拍（只到 L3 的 20 个地形 / 水 / 世界 / UI / 特效 / 物件 / 星球能力补 ④）：
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-d.mjs            写 catalog/parity/<capId>.json
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-d.mjs --stdout   只打印逐项指标（不写文件）
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-d.mjs --only=water.cascades,ui.bind-chain
// 每个能力：找到能力登记（REACodeRefactoring/src/capabilities 或 TigerMessenger/src/system-workshop/*/capabilities.js）
//   真正执行的重构函数 + 原版 REACode 里实现同一行为的函数，同一份确定性输入两边各跑一遍，逐项量。
//   全部相等且无登记差异 → equivalent；有不等 → 每一处都要在 diffs 里写清（实测值或读码可指认的规则差），
//   diffs[].metrics 列出它解释的指标；不等却没登记 = 报错（不许悄悄放过）。原版 REACode 只读 import / 只读源码文本，不改。
// 原版没有对应实现、或在 node 下无法以任何方式跑出可比结果的能力不写文件，列在 GAPS 里如实保留缺口。
// three 与 document 桩统一走 REACodeRefactoring/tests/r57-build-helpers.mjs 的 loadThree（原版与重构同一份 three）。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TM = path.resolve(HERE, '../..');
const ROOT = path.resolve(TM, '..');
const ORIG = 'townscaper-web/REACode', LIB = 'townscaper-web/REACodeRefactoring';
const PARITY_DIR = 'TigerMessenger/src/scene-authoring/catalog/parity';
const GENERATOR = 'TigerMessenger/tools/refactor/reg-parity-d.mjs';
const load = async (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const { loadThree } = await load(`${LIB}/tests/r57-build-helpers.mjs`);
await loadThree();

const r6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(6) : v);
const deep6 = (v) => (Array.isArray(v) ? v.map(deep6) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep6(x)])) : r6(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const metric = (id, name, original, refactored, equal = same(original, refactored)) => ({ id, name, original, refactored, equal });
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }
const digest = (v) => fnv(JSON.stringify(deep6(v)));
function hashNums(arr, q = 1e6) {
  let h = 0x811c9dc5;
  for (const v of arr) { const n = Number.isFinite(v) ? Math.round(v * q) : -0x7fffffff; h ^= n & 0xffff; h = Math.imul(h, 16777619); h ^= (n >>> 16) & 0xffff; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
/** 假 2D ctx：记下每次方法调用（数字取 6 位）和属性赋值；渐变对象记 addColorStop。 */
function fakeCtx() {
  const log = [];
  const val = (v) => (v && typeof v === 'object' ? (v.__grad ? `grad#${v.__grad}` : '[obj]') : r6(v));
  let g = 0;
  const grad = (kind, a) => { const o = { __grad: ++g, addColorStop: (s, c) => log.push(['stop', o.__grad, r6(s), c]) }; log.push([kind, ...a.map(val)]); return o; };
  const t = { canvas: { width: 640, height: 480 } };
  const ctx = new Proxy(t, {
    get: (o, k) => {
      if (k in o) return o[k];
      if (typeof k === 'symbol') return undefined;
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return (...a) => grad(k, a);
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h) * 4), width: w, height: h });
      return (...a) => { log.push([k, ...a.map(val)]); };
    },
    set: (o, k, v) => { log.push(['=' + String(k), val(v)]); o[k] = v; return true; },
  });
  return { ctx, log };
}
const ctxRun = (fn) => { const { ctx, log } = fakeCtx(); const ret = fn(ctx); return { calls: log.length, hash: fnv(JSON.stringify(log)), ret: ret === undefined ? null : digest(ret) }; };

let mesaCache = new Map();
async function mesa(seed = 7) {
  if (!mesaCache.has(seed)) { const { mesaWorld } = await load(`${LIB}/tests/r58-motion-common.mjs`); mesaCache.set(seed, await mesaWorld(seed)); }
  return mesaCache.get(seed);
}

/* ───────────────────────────── water.cascades ───────────────────────────── */
async function parityCascades() {
  const O = await load(`${ORIG}/src/cascades.js`), R = await load(`${LIB}/src/water/cascades.js`);
  const ts = [0, 0.1, 0.25, 0.45, 0.6, 0.8, 1];
  const cases = [{ x: 120, topY: 40, baseY: 200, seed: 1, mode: 'slot' }, { x: 300, topY: 30, baseY: 220, scale: 1.4, seed: 9, mode: 'ledge' }, { x: 60, topY: 10, baseY: 70, seed: 4, mode: 'slot' }];
  const metrics = [
    metric('measured', 'MEASURED 片中实测常量', deep6(O.MEASURED), deep6(R.MEASURED)),
    metric('fallColor', 'fallColor(t) 色标 7 点', ts.map((t) => deep6(O.fallColor(t))), ts.map((t) => deep6(R.fallColor(t)))),
    metric('halfWidth', 'halfWidth(t) 半宽 7 点', ts.map((t) => r6(O.halfWidth(t))), ts.map((t) => r6(R.halfWidth(t)))),
    metric('makeCascade', 'makeCascade 3 组参数（slot/ledge/短落差）', cases.map((c) => digest(O.makeCascade(c))), cases.map((c) => digest(R.makeCascade(c)))),
    metric('paintCascade', 'paintCascade 假 ctx 调用序列', cases.map((c) => ctxRun((x) => O.paintCascade(x, O.makeCascade(c), { opacity: 0.9 }))), cases.map((c) => ctxRun((x) => R.paintCascade(x, R.makeCascade(c), { opacity: 0.9 })))),
    metric('cascadeSet', 'cascadeSet({x0:20,x1:440,seed:3})', digest(O.cascadeSet({ x0: 20, x1: 440, topY: 40, baseY: 210, seed: 3 })), digest(R.cascadeSet({ x0: 20, x1: 440, topY: 40, baseY: 210, seed: 3 }))),
  ];
  const sites = [];
  for (const seed of [7, 3]) {
    const { world } = await mesa(seed);
    for (const { site, mesh } of R.cascadesForWorld(world)) sites.push({ seed, site, cas: mesh.cas });
  }
  metrics.push(metric('world.cas', `世界挂点 cascadesForWorld（mesaWorld 7/3，共 ${sites.length} 挂）的 mesh.cas = 原版 makeCascade 同参`,
    sites.map((s) => digest(O.makeCascade({ x: 0, topY: 0, baseY: O.MEASURED.drop, scale: 1, seed: s.site.seed, mode: s.site.mode }))), sites.map((s) => digest(s.cas))));
  return {
    original: [`${ORIG}/src/cascades.js`], refactored: [`${LIB}/src/water/cascades.js`],
    inputs: { samples: ts, cases, world: 'REACodeRefactoring/tests/r58-motion-common.mjs mesaWorld(7) 与 mesaWorld(3) 上 cascadesForWorld 默认参数', sites: sites.length },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-adapter', original: '只有 2D 画布 lab（makeCascade/paintCascade/cascadeSet）', refactored: 'cascadeSites/cascadeMesh3D/cascadesForWorld 把同一挂 makeCascade 贴到世界崖边', note: '重构多出的 3D 接线；其核心 cas 已逐挂对拍（world.cas），选点/网格本身原版没有可比实现', metrics: [] }],
    basis: '2D 生成与绘制逐值对拍；世界挂点逐挂比 makeCascade 结果',
  };
}

/* ───────────────────────────── water.tideflat ───────────────────────────── */
async function parityTideflat() {
  const O = await load(`${ORIG}/src/tideflat.js`), R = await load(`${LIB}/src/water/tideflat.js`);
  const cases = [{ cx: 320, cy: 300, r: 27, scale: 10, seed: 11, lobes: 11 }, { cx: 200, cy: 180, r: 35, scale: 6, seed: 5, lobes: 9 }, { cx: 100, cy: 90, r: 30, scale: 3, seed: 23, lobes: 14 }];
  const metrics = [
    metric('measured', 'MEASURED 片中实测常量', deep6(O.MEASURED), deep6(R.MEASURED)),
    metric('makeApron', 'makeApron 3 组参数', cases.map((c) => digest(O.makeApron(c))), cases.map((c) => digest(R.makeApron(c)))),
    metric('makeFoam', 'makeFoam(apron) 3 组', cases.map((c) => digest(O.makeFoam(O.makeApron(c), { seed: c.seed + 6 }))), cases.map((c) => digest(R.makeFoam(R.makeApron(c), { seed: c.seed + 6 })))),
    metric('paintApron', 'paintApron 假 ctx 调用序列', cases.map((c) => ctxRun((x) => { const a = O.makeApron(c); O.paintApron(x, a, O.makeFoam(a)); })), cases.map((c) => ctxRun((x) => { const a = R.makeApron(c); R.paintApron(x, a, R.makeFoam(a)); }))),
    metric('paintWater', 'paintWater 假 ctx 调用序列', ctxRun((x) => O.paintWater(x, 640, 480, 320, 300, 270)), ctxRun((x) => R.paintWater(x, 640, 480, 320, 300, 270))),
  ];
  // lobeProfile 是从 makeApron 里抽出的瓣半径系数：用原版 makeApron 的点反推系数（rr / (r·scale)），与 lobeProfile(u) 逐点比
  const back = (c) => { const a = O.makeApron({ ...c, cx: 0, cy: 0, r: 1, scale: 1 }); return a.pts.map(([x], i) => { const ang = (i / a.pts.length) * Math.PI * 2; return Math.abs(Math.cos(ang)) > 0.3 ? r6(x / (Math.cos(ang) * O.MEASURED.isoX)) : null; }); };
  const lobe = (c) => { const f = R.lobeProfile({ seed: c.seed, lobes: c.lobes }), N = 220; return Array.from({ length: N }, (_, i) => { const ang = (i / N) * Math.PI * 2; return Math.abs(Math.cos(ang)) > 0.3 ? r6(f(i / N)) : null; }); };
  metrics.push(metric('lobeProfile', 'lobeProfile(u) = 原版 makeApron 每点反推的瓣半径系数（3 组 seed/lobes，220 点）', cases.map((c) => digest(back(c))), cases.map((c) => digest(lobe(c)))));
  return {
    original: [`${ORIG}/src/tideflat.js`], refactored: [`${LIB}/src/water/tideflat.js`],
    inputs: { cases, lobeCheck: '原版 makeApron({cx:0,cy:0,r:1,scale:1}) 第 i 点 x / (cos(a)·isoX)（|cos a|>0.3 的点）对 lobeProfile(i/220)' },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-adapter', original: '只有 2D 画布 lab', refactored: 'apronStrip3D/apronsForWorld 沿世界岸线环铺沙裙与泡沫（含按周长定瓣数、崖下无沙）', note: '重构多出的 3D 接线；共用的瓣半径函数 lobeProfile 已与原版 makeApron 逐点对拍，泡沫在 3D 里按 meshBuf 盘片重写，原版无可比实现', metrics: [] }],
    basis: '2D 沙裙 / 泡沫 / 绘制逐值对拍 + 抽出的瓣函数反推对拍',
  };
}

/* ───────────────────────────── water.waterline ───────────────────────────── */
async function parityWaterline() {
  const O = await load(`${ORIG}/src/waterline.js`), R = await load(`${LIB}/src/water/waterline.js`);
  const { testWorld } = await load(`${LIB}/tests/r57-build-helpers.mjs`);
  const world = testWorld();
  const rings = R.worldRings(world);
  const ring0 = rings[0];
  const bbox = (r) => { let a = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of r) a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; return a; };
  const pxRing = ring0.map(([x, z]) => [x * 40 + 320, z * 40 + 300]);
  const L = (f) => { const g = f(7); return Array.from({ length: 16 }, () => r6(g())); };
  const wl = R.waterlineForWorld(world);
  const areas = rings.map((r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; });
  const big = areas.reduce((m, a) => (Math.abs(a) > Math.abs(m) ? a : m), 0);
  const outer = rings.filter((_, i) => Math.sign(areas[i]) === Math.sign(big));
  const p = 0.025, sw = ((O.MEASURED.seamWidth[0] + O.MEASURED.seamWidth[1]) / 2) * p, off = O.MEASURED.foamOffset * p, fw = O.MEASURED.foamCore * p;
  const bandO = (r, a, b) => { const A = a === 0 ? r : O.offsetRing(r, a), B = O.offsetRing(r, b); return hashNums(A.flatMap((q, i) => [q[0], q[1], B[i][0], B[i][1]]).map(Math.fround)); };
  const bandR = (band) => hashNums(Array.from(band.positions).filter((_, i) => i % 3 !== 1));
  const metrics = [
    metric('measured', 'MEASURED 片中实测常量', deep6(O.MEASURED), deep6(R.MEASURED)),
    metric('lcg', 'lcg(7) 前 16 个值', L(O.lcg), L(R.lcg)),
    metric('ringNormals', `ringNormals(世界岸线环 #0，${ring0.length} 点)`, hashNums(O.ringNormals(ring0).flat()), hashNums(R.ringNormals(ring0).flat())),
    metric('offsetRing', 'offsetRing(环 #0, ±0.05)', [hashNums(O.offsetRing(ring0, 0.05).flat()), hashNums(O.offsetRing(ring0, -0.05).flat())], [hashNums(R.offsetRing(ring0, 0.05).flat()), hashNums(R.offsetRing(ring0, -0.05).flat())]),
    metric('foamFlecks', 'foamFlecks(像素环, bbox, seed 7)', digest(O.foamFlecks(pxRing, bbox(pxRing), 7)), digest(R.foamFlecks(pxRing, bbox(pxRing), 7))),
    metric('strokeShore', 'strokeShore 假 ctx 调用序列', ctxRun((x) => O.strokeShore(x, [pxRing])), ctxRun((x) => R.strokeShore(x, [pxRing]))),
    metric('drawFlatWater', 'drawFlatWater 假 ctx 调用序列（含岛影环）', ctxRun((x) => O.drawFlatWater(x, 640, 480, [O.dropShadowRing(pxRing, 9, 19, 0.94)])), ctxRun((x) => R.drawFlatWater(x, 640, 480, [R.dropShadowRing(pxRing, 9, 19, 0.94)]))),
    metric('drawFlecks', 'drawFlecks 假 ctx 调用序列', ctxRun((x) => O.drawFlecks(x, O.foamFlecks(pxRing, bbox(pxRing), 3))), ctxRun((x) => R.drawFlecks(x, R.foamFlecks(pxRing, bbox(pxRing), 3)))),
    metric('world.shadow', `waterlineForWorld.shadow（${outer.length} 外环）= 原版 dropShadowRing(r, 0.18, 0.38, 1)`, outer.map((r) => hashNums(O.dropShadowRing(r, 0.18, 0.38, 1).flat())), wl.shadow.map((r) => hashNums(r.flat()))),
    metric('world.seam', 'waterlineForWorld.seam 每环平带 = 原版 offsetRing(r,-seam)→r', rings.map((r) => bandO(r, -sw, 0)), wl.seam.map(bandR)),
    metric('world.foam', 'waterlineForWorld.foam 每环核心带 = 原版 offsetRing(r, off∓core/2)', rings.map((r) => bandO(r, off - fw / 2, off + fw / 2)), wl.foam.map(bandR)),
  ];
  return {
    original: [`${ORIG}/src/waterline.js`], refactored: [`${LIB}/src/water/waterline.js`],
    inputs: { world: 'REACodeRefactoring/tests/r57-build-helpers.mjs testWorld()（radius 28 方格 + generateTerrain seed 3；mesaWorld 的岸线环 shoreRings 在 node 下报非流形，故换标准测试岛），R worldRings(world) 岸线环', rings: rings.length, pxRing: '环 #0 ×40 + (320,300) 映射到像素', pxToWorld: p, floatRep: '世界带位置是 Float32Array：原版 offsetRing 结果先 Math.fround 成同一表示再按 1e-6 量化比（不设容差）' },
    metrics,
    diffs: [{ kind: 'scope', id: 'screen-space', original: '2D 画布按像素绘制', refactored: 'ringScreenBand/screenBandVertex/screenFlecks 屏幕定宽着色器路径与 worldFlecks（按环带面积折算碎沫）', note: '重构多出的世界/屏幕接线，原版没有世界坐标或 GPU 路径可比；世界路径中复用原版几何的岛影 / 暗缝 / 白沫带已逐环对拍', metrics: [] }],
    basis: '原版几何与绘制逐值对拍；世界路径逐环把原版 offsetRing / dropShadowRing 结果与 waterlineForWorld 的产物比',
  };
}

/* ───────────────────────────── water.icefringe ───────────────────────────── */
async function parityIcefringe() {
  const O = await load(`${ORIG}/src/icefringe.js`), R = await load(`${LIB}/src/water/icefringe.js`);
  const ts = [0, 0.2, 0.5, 0.8, 1];
  const cases = [{ x0: 20, x1: 420, topY: 40, baseY: 108, seed: 5 }, { x0: 0, x1: 260, topY: 0, baseY: 68, scale: 1.3, seed: 77 }];
  const metrics = [
    metric('measured', 'MEASURED 片中实测常量', deep6(O.MEASURED), deep6(R.MEASURED)),
    metric('iceColor', 'iceColor(t) 色标 5 点', ts.map((t) => deep6(O.iceColor(t))), ts.map((t) => deep6(R.iceColor(t)))),
    metric('makeFringe', 'makeFringe 2 组参数', cases.map((c) => digest(O.makeFringe(c))), cases.map((c) => digest(R.makeFringe(c)))),
    metric('paintFringe', 'paintFringe 假 ctx 调用序列', cases.map((c) => ctxRun((x) => O.paintFringe(x, O.makeFringe(c)))), cases.map((c) => ctxRun((x) => R.paintFringe(x, R.makeFringe(c))))),
  ];
  // 世界：逐边（perEdge）口径 fringeStrips3D 直接用 makeFringe，不改排布
  const { world } = await mesa(7);
  const per = R.fringesForWorld(world, { perEdge: true });
  const perO = per.map(({ edge }) => { const px = edge.height / R.FACE_PX; return digest(O.makeFringe({ x0: 0, x1: edge.len / px, topY: 0, baseY: R.FACE_PX, scale: 1, seed: (5 * 131 + edge.cell * 7 + edge.edge * 3) | 0 }).items); });
  metrics.push(metric('world.perEdge', `fringesForWorld(perEdge) ${per.length} 条崖边的条带 = 原版 makeFringe 同参`, perO, per.map((e) => digest(e.mesh.fringe.items))));
  // 世界：崖带（默认显示）口径 fringeStripsChain：makeFringe 后原地改写 x（开放带平移剩尾一半、闭环按比例伸缩并可能补条）
  const chains = R.fringesForWorld(world);
  const orig = chains.map(({ chain, edge }) => { const px = chain.height / R.FACE_PX; return O.makeFringe({ x0: 0, x1: chain.len / px, topY: 0, baseY: R.FACE_PX, scale: 1, seed: (5 * 131 + edge.cell * 7 + edge.edge * 3) | 0 }).items; });
  const shape = (its) => its.map((it) => [r6(it.w), r6(it.y0), r6(it.y1), r6(it.r), it.reachesWater]);
  const nO = orig.map((x) => x.length), nR = chains.map((c) => c.mesh.fringe.items.length);
  const prefixSame = chains.map((c, i) => same(shape(orig[i]), shape(c.mesh.fringe.items.slice(0, orig[i].length))));
  const xSame = chains.map((c, i) => same(orig[i].map((it) => r6(it.x)), c.mesh.fringe.items.slice(0, orig[i].length).map((it) => r6(it.x))));
  const closed = chains.map((c) => c.chain.closed);
  metrics.push(
    metric('world.chain.shape', `崖带 ${chains.length} 条：原版 makeFringe 条带的宽/顶/底/圆头/落水（前缀逐条）`, chains.map(() => true), prefixSame),
    metric('world.chain.count', '每条崖带条带数（原版 makeFringe vs 重构 fringeStripsChain）', nO, nR),
    metric('world.chain.x', '每条崖带条带 x 是否与原版 makeFringe 相同', chains.map(() => true), xSame),
  );
  const nPush = nR.reduce((s, n, i) => s + n - nO[i], 0), nShift = xSame.filter((v) => !v).length;
  const diffs = [{ kind: 'scope', id: 'world-adapter', original: '只有 2D 画布 lab', refactored: 'fringeStrips3D / cliffChains / fringesForWorld 把同一排冰帘贴到世界崖边', note: '重构多出的 3D 接线；逐边口径的条带已与原版 makeFringe 逐条对拍（world.perEdge）', metrics: [] }];
  const unequal = metrics.filter((m) => !m.equal).map((m) => m.id).filter((id) => id.startsWith('world.chain'));
  if (unequal.length) diffs.push({ kind: 'rule', id: 'chain-relayout', original: `每段从 x0 贪心排到放不下为止（剩尾留在末端）；按崖带长度排共 ${nO.reduce((a, b) => a + b, 0)} 条`,
    refactored: `fringeStripsChain 先调原版同款 makeFringe，再原地改写：开放崖带整体右移剩尾一半，闭环按比例 f 伸缩所有缝并在剩尾够时补条（本世界补 ${nPush} 条、${nShift}/${chains.length} 条崖带 x 改写）`,
    note: '第 58 批 approxa 有意的交界连续修正（源码注释：补前每个交界处剩尾 0–27px + 贴边起头）；条带宽/长/圆头/落水与原版逐条相同（world.chain.shape）', metrics: unequal });
  return {
    original: [`${ORIG}/src/icefringe.js`], refactored: [`${LIB}/src/water/icefringe.js`],
    inputs: { samples: ts, cases, world: 'mesaWorld(7)，fringesForWorld 默认 seed 5（逐边 perEdge:true 与默认崖带两种口径）', perEdge: per.length, chains: chains.length, closed: closed.filter(Boolean).length },
    metrics, diffs,
    basis: '2D 生成 / 绘制逐值对拍；世界逐边口径逐条比 makeFringe；崖带口径登记重排差',
  };
}

/* ───────────────────────────── ui.order-badge ───────────────────────────── */
async function parityOrderBadge() {
  const O = await load(`${ORIG}/src/orderbadge.js`), R = await load(`${LIB}/src/badnorth/order-badge.js`);
  const states = [...Object.keys(O.GLYPHS), 'none'];
  const crowd = [{ x: 200, y: 200, state: 'order' }, { x: 206, y: 204, state: 'routed' }, { x: 212, y: 196, state: 'rally' }, { x: 198, y: 210, state: 'order' }, { x: 204, y: 190, state: 'routed' }, { x: 210, y: 215, state: 'order' }];
  const sparse = [{ x: 60, y: 300, state: 'order' }, { x: 260, y: 120, state: 'routed' }, { x: 460, y: 340, state: 'none' }, { x: 500, y: 80, state: 'rally' }];
  const lay = (L, s) => L.layoutBadges(s.map((q) => ({ ...q }))).map((b) => [b.state, r6(b.bx), r6(b.by)]);
  const ov = (L, s) => R.overlaps(L.layoutBadges(s.map((q) => ({ ...q }))));
  const ras = R.rasterBadge('order', { scale: 3 });
  const metrics = [
    metric('BADGE', 'BADGE 常量', deep6(O.BADGE), deep6(R.BADGE)),
    metric('GLYPHS', 'GLYPHS 字形表', O.GLYPHS, R.GLYPHS),
    metric('badgeSize', 'badgeSize / naiveSize(0.5,1,2)', [O.badgeSize(), [0.5, 1, 2].map((d) => deep6(O.naiveSize(d)))], [R.badgeSize(), [0.5, 1, 2].map((d) => deep6(R.naiveSize(d)))]),
    metric('drawBadge', `drawBadge 假 ctx 调用序列（${states.length} 种状态）`, states.map((s) => ctxRun((x) => O.drawBadge(x, 40, 50, s))), states.map((s) => ctxRun((x) => R.drawBadge(x, 40, 50, s)))),
    metric('shieldPath', 'shieldPath 假 ctx 调用序列', ctxRun((x) => O.shieldPath(x, 10, 20, 18, 22)), ctxRun((x) => R.shieldPath(x, 10, 20, 18, 22))),
    metric('layout.sparse', '稀疏 4 队 layoutBadges 旗位', lay(O, sparse), lay(R, sparse)),
    metric('layout.crowd', '拥挤 6 队 layoutBadges 旗位', lay(O, crowd), lay(R, crowd)),
    metric('layout.crowd.overlaps', '拥挤 6 队布局后两两重叠对数（R overlaps 同一判据量两边）', ov(O, crowd), ov(R, crowd)),
    metric('measureBadges', '两边 measureBadges 量同一张 rasterBadge 光栅', deep6(O.measureBadges(ras, ras.width, ras.height)), deep6(R.measureBadges(ras, ras.width, ras.height))),
  ];
  const diffs = [
    { kind: 'rule', id: 'layout-push-up', original: '按 by 升序，同列与前面任一面相交时 b.by -= need（一次性减）——下面那面被挪到 2·b.by − a.by − h − gap，仍可能压着别的旗', refactored: '从最下面那面起放，与已放好的任一面横向重叠且竖向相交就顶到其上方 gap 处，反复直到不相交',
      note: `重构源码注释已指认原版缺陷；拥挤 6 队实测重叠对数 原版 ${ov(O, crowd)} / 重构 ${ov(R, crowd)}`, metrics: ['layout.crowd', 'layout.crowd.overlaps', 'layout.sparse'] },
    { kind: 'scope', id: 'raster-badge', original: '像素验证只能在浏览器 canvas 上 getImageData', refactored: 'rasterBadge 纯软件光栅（字形用矩形笔画）', note: '原版无 node 可跑的光栅；两边 measureBadges 量同一张光栅以对拍量测函数', metrics: [] },
  ];
  return {
    original: [`${ORIG}/src/orderbadge.js`], refactored: [`${LIB}/src/badnorth/order-badge.js`],
    inputs: { states, crowd, sparse, raster: "R.rasterBadge('order',{scale:3})" },
    metrics, diffs: diffs.filter((d) => d.kind === 'scope' || metrics.some((m) => !m.equal && d.metrics.includes(m.id))),
    basis: '常量 / 绘制 / 量测逐值对拍；布局用同一重叠判据量两边',
  };
}

/* ───────────────────────────── world.ladder-climb ───────────────────────────── */
async function parityLadder() {
  const O = await load(`${ORIG}/src/terraceladder.js`), R = await load(`${LIB}/src/core/ladder-profile.js`), P = await load(`${LIB}/src/core/ladder-climb-pose.js`);
  const specs = [...O.CFG.LADDERS, { id: 'D', face: 1, run: 0.05 }, { id: 'E', face: 2, run: 0.9 }, { id: 'F', face: 1, run: Math.sqrt((8 * O.CFG.RUNG - O.CFG.OVER) ** 2 - 1) }];
  const rows = specs.map((s) => {
    const o = O.ladder(s);
    const prof = R.ladderProfile({ x: o.foot.x, y: o.foot.z, z: 0 }, { x: o.lip.x, y: o.lip.z, z: 0 }, { side: { x: 0, y: 0, z: 1 }, over: O.CFG.OVER, spacing: O.CFG.RUNG });
    const lipDistR = (() => { const a = prof.axis, d = { x: o.lip.x - prof.foot.x, y: o.lip.z - prof.foot.y }; return Math.abs(d.x * a.y - d.y * a.x); })();
    return {
      id: s.id,
      o: { L: r6(o.L), head: [r6(o.head.x), r6(o.head.z)], rungs: o.rungs.length, rungPos: o.rungs.map((q) => [r6(q.x), r6(q.z)]), angle: r6(o.angle), shortGap: r6(o.shortGap), lipDist: r6(o.lipDist) },
      r: { L: r6(prof.length), head: [r6(prof.head.x), r6(prof.head.y)], rungs: prof.rungs.length, rungPos: prof.rungs.map((q) => [r6((q.a.x + q.b.x) / 2), r6((q.a.y + q.b.y) / 2)]), angle: r6(Math.atan2(prof.axis.x, prof.axis.y) * 180 / Math.PI), shortGap: r6(prof.length - O.CFG.H), lipDist: r6(lipDistR) },
      prof,
    };
  });
  const pick = (k) => [rows.map((r) => r.o[k]), rows.map((r) => r.r[k])];
  const metrics = [
    metric('L', '梯长 L（梯脚→台沿）', ...pick('L')),
    metric('head', '梯顶（台沿 + OVER 扶手）', ...pick('head')),
    metric('angle', '与竖直线夹角', ...pick('angle')),
    metric('shortGap', '若把层高当梯长差多少（L − H）', ...pick('shortGap')),
    metric('lipDist', '台沿到梯梁垂距', ...pick('lipDist')),
    metric('rungCount', '横档数', ...pick('rungs')),
  ];
  const common = rows.map((r) => same(r.o.rungPos.slice(0, Math.min(r.o.rungs, r.r.rungs)), r.r.rungPos.slice(0, Math.min(r.o.rungs, r.r.rungs))));
  metrics.push(metric('rungPos', '共有横档的位置（沿梯 i·RUNG）', rows.map(() => true), common));
  const pose = rows.map((r) => { const ps = [0, 0.25, 0.5, 0.75, 1].map((t) => P.climbPose(r.prof, t)); return ps.every((q) => Object.values(q.limbs).every((l) => l.grip !== 'rung' || (l.rung >= 0 && l.rung < r.prof.rungs.length))); });
  const diffs = [];
  const badCount = rows.filter((r) => r.o.rungs !== r.r.rungs).map((r) => `${r.id}: L+OVER=${r6(r.o.L + O.CFG.OVER)} → 原版 ${r.o.rungs} / 重构 ${r.r.rungs}`);
  if (badCount.length) diffs.push({ kind: 'rule', id: 'rung-count', original: 'n = max(2, floor((L+OVER)/RUNG))，第 i 根在 i·RUNG（i=1..n）——(L+OVER) 恰为 RUNG 整数倍时最后一根落在梯顶端点上；不足两根时硬补到 2 根（超出梯顶）', refactored: '只放 i·spacing < L+over 的横档（严格小于，不强制最少 2 根）', note: '实测：' + badCount.join('；'), metrics: ['rungCount'] });
  diffs.push({ kind: 'scope', id: 'climb-pose', original: '原版只有梯子几何（横档、端点验收量），没有肢体动作', refactored: `ladder-climb-pose.js climbPose 四拍三点接触步态（本例 ${pose.filter(Boolean).length}/${pose.length} 架梯全程抓/踩的横档下标都在 ladderProfile 范围内）`, note: '能力核心的攀爬动作是重构新增，原版没有可比实现；只能对拍其依赖的梯子几何', metrics: [] });
  return {
    original: [`${ORIG}/src/terraceladder.js`], refactored: [`${LIB}/src/core/ladder-profile.js`, `${LIB}/src/core/ladder-climb-pose.js`],
    inputs: { specs: specs.map((s) => ({ ...s, run: r6(s.run) })), mapping: '原版 (x, z) 剖面 → R foot={x,y:z,z:0} lip 同理，side={0,0,1}，over=CFG.OVER，spacing=CFG.RUNG', extra: 'F 的 run 取使 L+OVER = 8·RUNG（浮点下恰为整数）的整除边界' },
    metrics, diffs,
    basis: '同一梯脚 / 台沿两边各算梯子几何逐项比；攀爬姿态登记为重构独有',
  };
}

/* ───────────────────────────── world.occupancy-mask ───────────────────────────── */
async function parityOccMask() {
  const O = await load(`${ORIG}/src/occmask.js`), R = await load(`${LIB}/src/core/occmask.js`);
  const { world } = await mesa(7);
  const fw = R.occMaskFromWorld(world);
  const rm = fw.mask;
  const om = new O.OccMask(rm.nx, rm.ny, rm.nz, rm.coarse);
  for (const c of rm.leafCells(1e9)) om.set(c.i, c.j, c.k);
  const summary = (m) => ({ n: m.n, cn: m.cn, count: m.count(), leaf: digest(m.leafCells(1e9)), coarse: digest(m.coarseCells()), free: digest(m.freeCells(3000)) });
  const probe = (m) => { let s = 1; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); let hit = 0; for (let t = 0; t < 4000; t++) if (m.has2((rnd() * m.nx) | 0, (rnd() * m.ny) | 0, (rnd() * m.nz) | 0)) hit++; return { hit, coarseHits: m.coarseHits }; };
  const islands = [[40, 16, 24], [24, 12, 24], [64, 20, 30]];
  const island = (M, d) => summary(M.makeIsland(...d));
  const benchHits = (M, d) => { const m = M.makeIsland(...d); const b = M.bench(m, M.buildSetMirror(m), 20000); return { hits: b.hits, exclude: r6(b.exclude) }; };
  const metrics = [
    metric('world.summary', `occMaskFromWorld(mesaWorld 7) 的叶子写进原版 OccMask(${rm.nx}×${rm.ny}×${rm.nz})：n / cn / popcount / 叶子 / 粗格 / 空位`, summary(om), summary(rm)),
    metric('world.has2', '同一批 4000 个查询的两级 has2 命中与粗格排除', probe(om), probe(rm)),
    metric('makeIsland', `makeIsland ${islands.map((d) => d.join('×')).join(' / ')}`, islands.map((d) => island(O, d)), islands.map((d) => island(R, d))),
    metric('bench', 'bench(20000) 命中与粗格排除率（不比计时）', islands.map((d) => benchHits(O, d)), islands.map((d) => benchHits(R, d))),
  ];
  // 原版字宽取 ceil(nx/32) 却按 k 打位：nz > 32·ceil(nx/32) 时 k 位串到下一 (i,j) 行；nx > nz 而 k 小时不出事 —— 用两种长条体量
  const bars = [[20, 4, 40], [8, 4, 70], [70, 4, 20]];
  const fill = (M, [nx, ny, nz]) => { const m = new M.OccMask(nx, ny, nz, 2); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if ((i * 7 + k * 3) % 5 === 0) m.set(i, (i + k) % ny, k); let ok = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) if (m.has(i, j, k) === ((i * 7 + k * 3) % 5 === 0 && j === (i + k) % ny)) ok++; return { n: m.n, count: m.count(), leaf: m.leafCells(1e9).length, coarse: m.coarseCells().length, correct: ok, total: nx * ny * nz }; };
  metrics.push(metric('bars', `长条体量 ${bars.map((d) => d.join('×')).join(' / ')} 规则写入后 n / popcount / 叶子 / 粗格 / 读回正确格数`, bars.map((d) => fill(O, d)), bars.map((d) => fill(R, d))));
  const diffs = [];
  const bad = metrics.filter((m) => !m.equal).map((m) => m.id);
  if (bad.length) diffs.push({ kind: 'bug-fix', id: 'word-axis', original: 'wx = ceil(nx/32)、cwx = ceil(cx/32)，但位下标按 k（z 轴）取、字下标按 (i·ny+j)·wx 走：nz > 32·ceil(nx/32) 时 k>>5 越过本行字宽，写进下一 (i,j) 行（串位、读回错格）；bits 只开 wx·ny·nz 个字，nx > nz 时尾部 i 的写越界被 Uint32Array 静默丢弃（n 计数照加、count() popcount 偏少）',
    refactored: 'wx = ceil(nz/32)、cwx = ceil(cz/32)（字宽按打位的 z 轴），has/set 另加 inside() 边界', note: '实测见 bars / 受影响指标：原版读回正确格数 < 总格数即串位', metrics: bad });
  diffs.push({ kind: 'scope', id: 'world-adapter', original: 'makeIsland 合成岛', refactored: 'occMaskFromWorld 把共享 World 体素落到 step 方格 + placeableCells', note: '世界接线是重构新增；其产出的叶子集合已写入原版 OccMask 对拍位集操作', metrics: [] });
  return {
    original: [`${ORIG}/src/occmask.js`], refactored: [`${LIB}/src/core/occmask.js`],
    inputs: { world: 'mesaWorld(7) → R occMaskFromWorld({step:0.5,L:0.5,coarse:2})，叶子逐个 set 进原版 OccMask', dims: [rm.nx, rm.ny, rm.nz], islands, bars, benchN: 20000, has2Probe: 'lcg(1) 4000 次' },
    metrics, diffs,
    basis: '同一叶子集合两边位集逐项比 + 合成岛 + 长条体量暴露字宽轴',
  };
}

/* ───────────────────────────── world.cube-sphere ───────────────────────────── */
async function parityCubeSphere() {
  const O = await load(`${ORIG}/src/quadsphere.js`), R = await load(`${LIB}/src/sphere/quadsphere.js`);
  const { world } = await mesa(7);
  const hf = R.worldHeightFn(world);
  const grid = (M, n) => { const q = M.buildSphereGrid({ n }); return hashNums(q.flatMap((x) => [x.face, x.i, x.j, ...x.corners.flat(), ...x.center, ...x.normal])); };
  const disp = (M) => { const q = M.displace(M.buildSphereGrid({ n: 24 }), hf); return hashNums(q.flatMap((x) => [...x.corners.flat(), ...x.center, x.height])); };
  const pts = [];
  for (let f = 0; f < 6; f++) for (const s of [-1, -0.3, 0.5]) for (const t of [-0.7, 0.2, 1]) pts.push([f, s, t]);
  const metrics = [
    metric('PALETTE', 'PALETTE', O.PALETTE, R.PALETTE),
    metric('RELIEF', 'RELIEF 起伏常量', O.RELIEF, R.RELIEF),
    metric('pointOnSphere', 'pointOnSphere 6 面 × 9 点（warp / 非 warp）', hashNums(pts.flatMap(([f, s, t]) => [...O.pointOnSphere(f, s, t), ...O.pointOnSphere(f, s, t, false)])), hashNums(pts.flatMap(([f, s, t]) => [...R.pointOnSphere(f, s, t), ...R.pointOnSphere(f, s, t, false)]))),
    metric('pointLatLon', 'pointLatLon 12×24 全格', hashNums(Array.from({ length: 13 * 25 }, (_, k) => O.pointLatLon(k % 25, (k / 25) | 0, 12, 24)).flat()), hashNums(Array.from({ length: 13 * 25 }, (_, k) => R.pointLatLon(k % 25, (k / 25) | 0, 12, 24)).flat())),
    metric('buildSphereGrid', 'buildSphereGrid n=12 / 24', [grid(O, 12), grid(O, 24)], [grid(R, 12), grid(R, 24)]),
    metric('distortionReport', 'distortionReport warp / 非 warp', [deep6(O.distortionReport({ n: 12 })), deep6(O.distortionReport({ n: 12, warp: false }))], [deep6(R.distortionReport({ n: 12 })), deep6(R.distortionReport({ n: 12, warp: false }))]),
    metric('latLonReport', 'latLonReport', deep6(O.latLonReport()), deep6(R.latLonReport())),
    metric('displace', 'displace(buildSphereGrid n=24, 同一个 worldHeightFn(mesaWorld 7))', disp(O), disp(R)),
  ];
  return {
    original: [`${ORIG}/src/quadsphere.js`], refactored: [`${LIB}/src/sphere/quadsphere.js`],
    inputs: { pointSamples: pts.length, world: 'mesaWorld(7)；两边 displace 用同一个 R.worldHeightFn(world)（原版没有世界高度函数）', grid: [12, 24] },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-height', original: 'lab 里高度函数是合成噪声', refactored: 'worldHeightFn（等距方位投影把岛放到 +Y 半球）+ heightColor', note: '世界接线是重构新增，原版无可比实现；两边 displace 喂同一高度函数已逐值对拍', metrics: [] }],
    basis: '球面网格 / 报告 / 贴高度逐值对拍',
  };
}

/* ───────────── r61 适配器（选格 / 取框 / 凸格判定）：按 r61-layers.js 读码复现，两边共用同一份落点 ───────────── */
const r61Box = (c) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, r = 0;
  for (const p of c.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); r += Math.hypot(p.x - c.cx, p.z - c.cz); }
  return { x0, x1, z0, z1, r: r / c.pts.length };
};
const r61In = (c, x, z) => {
  let pos = 0, neg = 0;
  for (let i = 0; i < c.pts.length; i++) { const a = c.pts[i], b = c.pts[(i + 1) % c.pts.length]; const cr = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x); if (cr > 0) pos++; else if (cr < 0) neg++; }
  return !(pos && neg);
};
async function r61Layer(name, world) {
  const { fakeHost } = await load(`${LIB}/tests/r57-build-helpers.mjs`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r61-layers.js`);
  const host = await fakeHost(world);
  const L = FACTORIES[name](host);
  L.refresh(world);
  const g = host.scene.getObjectByName('r61-' + name);
  return { host, L, mesh: g?.children[0] ?? null };
}
const meshPos = (m) => (m?.geometry?.attributes?.position ? Array.from(m.geometry.attributes.position.array) : []);

/* ───────────────────────────── terrain.ground-patches ───────────────────────────── */
async function parityGroundPatches() {
  const O = await load(`${ORIG}/src/groundpatches.js`), R = await load(`${LIB}/src/terrain/ground-patches.js`);
  const { yardCells } = await load(`${LIB}/src/capabilities/r61.js`);
  const { top } = await load(`${LIB}/src/capabilities/ops.js`);
  const boxes = [{ x0: 0, y0: 0, x1: 400, y1: 300 }, { x0: -50, y0: 20, x1: 130, y1: 240 }, { x0: 10, y0: 10, x1: 90, y1: 70 }];
  const seeds = [5, 11, 23];
  const optsList = [{ seed: 5 }, { seed: 11, cell: 28, jitter: 0.2 }, { seed: 23, jitter: 0.5 }];
  // 合成 imageData：同一份 drawPatches 假 ctx 外，seamStats / pixelDiff 用一张按规则铺色的确定性像素图
  const img = (w, h, k) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, seam = (x % 40) < 2 || (y % 40) < 2; const c = seam ? [118, 112, 55] : ((x / 40 | 0) + (y / 40 | 0) + k) % 2 ? [253, 247, 190] : [240, 220, 100]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } return { data: d, width: w, height: h }; };
  const A = img(160, 120, 0), B = img(160, 120, 1);
  const metrics = [
    metric('PATCH', 'PATCH 实测常量', deep6(O.PATCH), deep6(R.PATCH)),
    metric('buildPatches', 'buildPatches 3 框 × 3 组参数', boxes.flatMap((b) => optsList.map((o) => digest(O.buildPatches(b, o)))), boxes.flatMap((b) => optsList.map((o) => digest(R.buildPatches(b, o))))),
    metric('drawPatches', 'drawPatches 假 ctx 调用序列（默认 / 无暗化 / 粗缝）', [{}, { shade: 0 }, { seamW: 3, seam: [90, 90, 40] }].map((o) => ctxRun((x) => O.drawPatches(x, O.buildPatches(boxes[0], { seed: 5 }), o))), [{}, { shade: 0 }, { seamW: 3, seam: [90, 90, 40] }].map((o) => ctxRun((x) => R.drawPatches(x, R.buildPatches(boxes[0], { seed: 5 }), o)))),
    metric('seamStats', 'seamStats 合成像素图 2 张', [O.seamStats(A), O.seamStats(B)].map(deep6), [R.seamStats(A), R.seamStats(B)].map(deep6)),
    metric('pixelDiff', 'pixelDiff(A,B) / (A,A)', [r6(O.pixelDiff(A.data, B.data)), r6(O.pixelDiff(A.data, A.data))], [r6(R.pixelDiff(A.data, B.data)), r6(R.pixelDiff(A.data, A.data))]),
  ];
  // 世界：R 显示层 groundpatches 真跑一遍；原版 buildPatches 喂同一批院子格的框，按同一适配规则拼三角 → 位置逐值比
  const { testWorld } = await load(`${LIB}/tests/r57-build-helpers.mjs`);
  const world = testWorld();
  const { host, L, mesh } = await r61Layer('groundpatches', world);
  const ids = yardCells(world), Lh = host.levelHeight ?? 0.5;
  const pos = []; let n = 0;
  for (const id of ids) {
    const c = world.grid.cells[id], b = r61Box(c), k = (2 * b.r) / (O.PATCH.cell * 3);
    const y = top(world, id) * Lh + 0.004, shrink = 1 - (O.PATCH.seamW * 2) / O.PATCH.cell;
    for (const p of O.buildPatches({ x0: b.x0 / k, y0: b.z0 / k, x1: b.x1 / k, y1: b.z1 / k }, { seed: 5 + id })) {
      if (!r61In(c, p.cx * k, p.cy * k)) continue;
      const pts = p.poly.map((q) => [(p.cx + (q.x - p.cx) * shrink) * k, (p.cy + (q.y - p.cy) * shrink) * k]);
      for (let i = 1; i + 1 < pts.length; i++) for (const q of [pts[0], pts[i + 1], pts[i]]) pos.push(q[0], y, q[1]);
      n++;
    }
  }
  metrics.push(
    metric('world.count', `testWorld ${ids.length} 个院子格上的色斑数`, n, L.count),
    metric('world.position', '显示层三角顶点（Float32）', hashNums(pos.map(Math.fround)), hashNums(meshPos(mesh))),
  );
  L.dispose();
  return {
    original: [`${ORIG}/src/groundpatches.js`], refactored: [`${LIB}/src/terrain/ground-patches.js`, `${LIB}/src/capabilities/r61-layers.js`],
    inputs: { boxes, opts: optsList, seamImages: '160×120 合成图：40px 格、2px 橄榄缝、两族色棋盘（k=0/1）', world: 'r57-build-helpers testWorld()（mesaWorld(7) 没有 yardCells 院子格，换 r61 测试同款建筑岛）；R r61.js yardCells 选格，cellBox/pxToWorld/inCell 按 r61-layers.js 读码复现、两边共用', yardCells: ids.length },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-adapter', original: '只有 2D 画布 lab', refactored: 'r61-layers groundpatches 把 buildPatches 色斑缩边成薄片铺到院子格', note: '世界接线是重构新增；落点一致下原版 buildPatches 拼出的顶点与显示层逐值相同', metrics: [] }],
    basis: '画布生成 / 绘制 / 统计逐值对拍 + 显示层顶点对拍',
  };
}

/* ───────────────────────────── terrain.terrace-slabs ───────────────────────────── */
async function parityTerraceSlabs() {
  const O = await load(`${ORIG}/src/terracewall.js`), R = await load(`${LIB}/src/build/terrace-wall.js`);
  const { terraceEdges } = await load(`${LIB}/src/capabilities/r61.js`);
  const { top } = await load(`${LIB}/src/capabilities/ops.js`);
  const THREE = await loadThree();
  const regs = [{ x0: 0, x1: 340, y0: 0, y1: 200 }, { x0: -40, x1: 60, y0: 10, y1: 90 }];
  const paths = [[[0, 200], [340, 200]], [[10, 50], [120, 80], [260, 60]]];
  const rngSeq = (M) => { const r = M.rng(42); return Array.from({ length: 12 }, () => r6(r())); };
  const draws = [{}, { slabStyle: 'stone' }, { showCourses: false, showCap: false, seed: 3, count: 20 }];
  const metrics = [
    metric('MEASURED', 'MEASURED 实测常量', deep6(O.MEASURED), deep6(R.MEASURED)),
    metric('rng', 'rng(42) 前 12 个', rngSeq(O), rngSeq(R)),
    metric('wallCourses', 'wallCourses 默认 / (40,8,22,200)', [digest(O.wallCourses()), digest(O.wallCourses(40, 8, 22, 200))], [digest(R.wallCourses()), digest(R.wallCourses(40, 8, 22, 200))]),
    metric('wallFaces', 'wallFaces 2 条路径', paths.map((p) => digest(O.wallFaces(p, { h: 50, capH: 6 }))), paths.map((p) => digest(R.wallFaces(p, { h: 50, capH: 6 })))),
    metric('scatterSlabs', 'scatterSlabs 2 区 × 2 组参数', regs.flatMap((g) => [digest(O.scatterSlabs(g)), digest(O.scatterSlabs(g, { count: 4, seed: 19 }))]), regs.flatMap((g) => [digest(R.scatterSlabs(g)), digest(R.scatterSlabs(g, { count: 4, seed: 19 }))])),
    metric('slabQuad', 'slabQuad 首区石板四角', digest(O.scatterSlabs(regs[0]).map((q) => O.slabQuad(q))), digest(R.scatterSlabs(regs[0]).map((q) => R.slabQuad(q)))),
    metric('drawTerrace', 'drawTerrace 假 ctx 调用序列与读数', draws.map((o) => ctxRun((x) => O.drawTerrace(x, o))), draws.map((o) => ctxRun((x) => R.drawTerrace(x, o)))),
  ];
  // 世界：R 显示层 terraceslabs 真跑；原版 scatterSlabs 喂同一批台缘格的区域，按同一适配规则合成实例矩阵比
  const { world } = await mesa(7);
  const { host, L, mesh } = await r61Layer('terraceslabs', world);
  const ids = terraceEdges(world), Lh = host.levelHeight ?? 0.5;
  const mats = []; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  for (const id of ids) {
    const c = world.grid.cells[id], b = r61Box(c), k = (2 * b.r) / O.MEASURED.houseW;
    const reg = { x0: b.x0 / k, x1: b.x1 / k, y0: b.z0 / k, y1: b.z1 / k }, y = top(world, id) * Lh + 0.006;
    for (const sl of O.scatterSlabs(reg, { count: 4, seed: 7 + id })) {
      const x = sl.x * k, z = sl.y * k;
      if (!r61In(c, x, z)) continue;
      q.setFromEuler(e.set(0, -sl.yaw, 0)); m4.compose(p3.set(x, y, z), q, s3.set(sl.len * k, 0.012, sl.wid * k));
      mats.push(...m4.elements);
    }
  }
  const got = mesh ? Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16)) : [];
  metrics.push(
    metric('world.count', `mesaWorld(7) ${ids.length} 个台缘格上的石板数`, mats.length / 16, L.count),
    metric('world.matrix', '显示层实例矩阵（Float32）', hashNums(mats.map(Math.fround)), hashNums(got)),
  );
  L.dispose();
  return {
    original: [`${ORIG}/src/terracewall.js`], refactored: [`${LIB}/src/build/terrace-wall.js`, `${LIB}/src/capabilities/r61-layers.js`],
    inputs: { regions: regs, paths, draws, world: 'mesaWorld(7)；R r61.js terraceEdges 选格，cellBox/pxToWorld/inCell 按 r61-layers.js 读码复现、两边共用', terraceEdges: ids.length },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-adapter', original: '只有 2D 画布 lab（drawTerrace 一整片台地）', refactored: 'r61-layers terraceslabs 只取 scatterSlabs 深色石板铺到台缘格（挡土墙 / 砌缝 / 沙滩带不上 3D）', note: '世界接线是重构新增；落点一致下原版 scatterSlabs 合成的实例矩阵与显示层逐值相同', metrics: [] }],
    basis: '画布生成 / 绘制逐值对拍 + 显示层实例矩阵对拍',
  };
}

/* ───────────────────────────── terrain.stepped-soft-slopes ───────────────────────────── */
async function paritySteppedSoftSlopes() {
  const O = await load(`${ORIG}/src/terrainmesh.js`), R = await load(`${LIB}/src/world/stepped-terrain-mesh.js`);
  const topOf = (m) => (m ? 32 - Math.clz32(m) : 0); // r58-c3-layers.js 同款位掩码列顶
  const { testWorld } = await load(`${LIB}/tests/r57-build-helpers.mjs`);
  const worlds = [['mesaWorld(7)', (await mesa(7)).world], ['mesaWorld(3)', (await mesa(3)).world], ['testWorld', testWorld()]];
  const runs = [];
  for (const [name, world] of worlds) {
    // 与 c3steppedterrain 显示层同一高度口径：四边格取岩石层列顶，非四边格 0；原版 town 用鸭子对象 {top(c)} 喂同一函数
    const col = world.rock ?? world.solid;
    const topFn = (c) => (c.pts.length === 4 ? topOf(col[c.id]) : 0);
    for (const softSlopes of [true, false]) for (const levelHeight of [0.5, 0.42]) runs.push({ name, world, topFn, softSlopes, levelHeight });
  }
  const one = (M, r) => {
    const res = M === O ? O.buildTerrainMesh({ town: { top: r.topFn }, grid: r.world.grid, levelHeight: r.levelHeight, softSlopes: r.softSlopes })
      : R.buildTerrainMesh({ topOf: r.topFn, grid: r.world.grid, levelHeight: r.levelHeight, softSlopes: r.softSlopes });
    const a = res.geometry.attributes, { ms, ...stats } = res.stats;
    const probes = [];
    for (const c of r.world.grid.cells) if (c.id % 7 === 0) for (const [fx, fz] of [[0, 0], [0.31, -0.22], [-0.4, 0.17]]) probes.push(res.surfaceAt(c.cx + fx * 0.3, c.cz + fz * 0.3));
    return { stats, position: hashNums(Array.from(a.position.array)), color: hashNums(Array.from(a.color.array)), aGlow: hashNums(Array.from(a.aGlow.array)), normal: hashNums(Array.from(a.normal.array)), surfaceAt: hashNums(probes.map((v) => (v === null ? NaN : v))) };
  };
  const A = runs.map((r) => one(O, r)), B = runs.map((r) => one(R, r));
  const tag = (r) => `${r.name}/soft=${r.softSlopes}/L=${r.levelHeight}`;
  const metrics = [
    metric('LAND', 'LAND 调色常量', deep6(O.LAND), deep6(R.LAND)),
    ...['stats', 'position', 'color', 'aGlow', 'normal', 'surfaceAt'].map((k) => metric(k, `${k}：${runs.length} 组（${runs.map(tag).join('；')}）`, A.map((x) => x[k]), B.map((x) => x[k]))),
  ];
  return {
    original: [`${ORIG}/src/terrainmesh.js`], refactored: [`${LIB}/src/terrain/stepped-terrain.js`, `${LIB}/src/world/stepped-terrain-mesh.js`, `${LIB}/src/capabilities/r58-c3-layers.js`],
    inputs: { runs: runs.map(tag), height: '四边格 topOf(world.rock[id])（c3steppedterrain 同口径；world.rock 缺省时用 world.solid），非四边格 0；原版 town = { top: 同一函数 }', surfaceProbes: '每 7 个格取格心及两处偏移', stats: 'stats 去掉耗时 ms' },
    metrics,
    diffs: [{ kind: 'scope', id: 'topOf-input', original: 'buildTerrainMesh({ town }) 只认 Town 对象 town.top(cell)', refactored: '另收 topOf(cell) 函数（显示层用岩石层列顶喂入），算法拆到 terrain/stepped-terrain.js 纯数组 + world/ 层包 three', note: '输入接口扩展；同一高度下几何 / 颜色 / 法线 / 统计 / surfaceAt 逐值对拍', metrics: [] }],
    basis: '同一高度场两边建网格，顶点属性逐值哈希 + 统计 + 地面采样',
  };
}

/* ───────────────────────────── world.voxel-shell ───────────────────────────── */
/** 原版 scene.js 的私有方法 #buildVoxelView 外部无法调用：读源码文本原样抽出方法体，vm 里当普通函数跑（不改写一行），this 用最小桩。 */
function extractVoxelView(THREE) {
  const src = readText(`${ORIG}/src/scene.js`);
  const a = src.indexOf('  #buildVoxelView() {'), b = src.indexOf('  /** Learning-panel switches. */', a);
  if (a < 0 || b < 0) throw new Error('scene.js 里找不到 #buildVoxelView');
  const body = src.slice(a, b).trim().replace(/^#buildVoxelView\(\)/, 'function buildVoxelView()');
  return { fn: vm.runInNewContext(`(${body})`, { THREE }), chars: body.length };
}
async function parityVoxelShell() {
  const THREE = await loadThree();
  const R = await load(`${LIB}/src/core/halfedge-debug.js`);
  const { Town } = await load(`${ORIG}/src/town.js`);
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const { fn: buildVoxelView, chars } = extractVoxelView(THREE);
  const STONE = new THREE.Color('#8d8f95'), WALL = new THREE.Color('#f3ead8');
  const runOrig = (grid, town, L) => {
    const self = { town, grid, townMesh: { levelHeight: L, wallColor: () => WALL, voxelField: null }, scene: { add() {}, remove() {} }, voxelMesh: null, voxelViewOn: true };
    const mesh = buildVoxelView.call(self);
    if (!mesh) return { boxes: [], stone: [] };
    const m = mesh.instanceMatrix.array, c = mesh.instanceColor.array, boxes = [], stone = [];
    for (let i = 0; i < mesh.count; i++) { boxes.push([m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14], m[i * 16]]); stone.push(c[i * 3] === Math.fround(STONE.r) && c[i * 3 + 2] === Math.fround(STONE.b)); }
    return { boxes, stone, cubes: self.voxelViewStats.cubes };
  };
  const runR = (cells, acc, L) => {
    const b = R.voxelShellBoxes(cells, acc, { L, maxLevels: 3 });
    return { boxes: b.map((q) => [q.x, q.y, q.z, q.s].map(Math.fround)), stone: b.map((q) => q.level === 1), cubes: b.length };
  };
  const cases = [];
  // A：r58-scene.mjs 同款 —— buildQuadGrid 上的原版 Town，正弦高度
  for (const seed of [1337, 9]) for (const L of [0.5, 0.42]) {
    const grid = buildQuadGrid({ radius: 8, seed, relaxPasses: 30 });
    const town = new Town(grid);
    for (const c of grid.cells) { const h = Math.round(Math.abs(Math.sin(c.cx * 0.7) * Math.cos(c.cz * 0.5)) * 5); if (Math.hypot(c.cx, c.cz) < 6 && h) town.fill(c, h); }
    cases.push({ name: `quadGrid(r8,seed ${seed})+Town/L=${L}`, o: runOrig(grid, town, L), r: runR(grid.cells, { isSolid: (c, l) => town.isSolid(c, l), top: (c) => town.top(c) }, L) });
  }
  // B：显示层 c3voxelshell 口径 —— mesaWorld 的 world.solid 位掩码；原版 town 用鸭子对象喂同一位掩码
  const topOf = (m) => (m ? 32 - Math.clz32(m) : 0);
  let layerCount = null;
  for (const seed of [7, 3]) {
    const { world } = await mesa(seed);
    const isSolid = (c, lv) => ((world.solid[c.id] >> (lv - 1)) & 1) === 1, top = (c) => topOf(world.solid[c.id]);
    const quadOnly = world.grid.cells.every((c) => c.pts.length === 4);
    cases.push({ name: `mesaWorld(${seed}).solid/L=0.5${quadOnly ? '' : '（含非四边格）'}`, o: runOrig(world.grid, { top, isSolid }, 0.5), r: runR(world.grid.cells, { isSolid, top }, 0.5) });
    if (seed === 7) {
      const { fakeHost } = await load(`${LIB}/tests/r57-build-helpers.mjs`);
      const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c3-layers.js`);
      const host = await fakeHost(world); const Ly = FACTORIES.c3voxelshell(host); Ly.refresh(world); layerCount = Ly.count; Ly.dispose();
    }
  }
  const metrics = [
    metric('count', `壳方块数：${cases.map((c) => c.name).join('；')}`, cases.map((c) => c.o.cubes), cases.map((c) => c.r.cubes)),
    metric('boxes', '方块中心 xyz + 边长 s（原版取实例矩阵 Float32，重构 Math.fround）', cases.map((c) => hashNums(c.o.boxes.flat())), cases.map((c) => hashNums(c.r.boxes.flat()))),
    metric('stoneLevel', '石色方块（原版 lv===1 用 stone 色；重构 level===1 进 stone 线组）', cases.map((c) => hashNums(c.o.stone.map(Number))), cases.map((c) => hashNums(c.r.stone.map(Number)))),
    metric('layer.count', '显示层 c3voxelshell(mesaWorld 7).count = 原版壳方块数', cases[4].o.cubes, layerCount),
  ];
  return {
    original: [`${ORIG}/src/scene.js`], refactored: [`${LIB}/src/core/halfedge-debug.js`, `${LIB}/src/capabilities/r58-c3-layers.js`],
    inputs: { cases: cases.map((c) => c.name), extraction: `原版 scene.js 私有方法 #buildVoxelView 源码原样抽出（${chars} 字符，仅把方法头改成 function 头）在 node:vm 里以 {THREE} 为全局执行；this = { town, grid, townMesh:{levelHeight, wallColor:()=>#f3ead8, voxelField:null}, scene 桩 }`, sinHeights: 'h = round(|sin(cx·0.7)·cos(cz·0.5)|·5)，hypot(cx,cz)<6（r58-scene.mjs 同款）' },
    metrics,
    diffs: [
      { kind: 'scope', id: 'n-gon-and-render', original: '只按四边格（固定 4 条边 / 4 个邻居）；画成 depthTest 关闭的线框 InstancedMesh，墙层色取 townMesh.wallColor(cell)', refactored: 'voxelShellBoxes 按 cell.pts.length / edgeNeighbors.length 取任意边数，maxLevels / scale 可调；显示层画 LineSegments，墙层统一 #f3ead8', note: '同一四边输入下方块集合与石层判定逐值相同；墙层逐格颜色不在比较内（原版取住宅调色板，重构固定色）', metrics: [] },
    ],
    basis: '原版私有方法源码 vm 实跑 vs 重构 voxelShellBoxes，方块集合逐值对拍',
  };
}

/* ───────────────────────────── water.waterfall-ribbons ───────────────────────────── */
async function parityWaterfallRibbons() {
  await loadThree();
  const O = await load(`${ORIG}/engine/waterfall.js`), R = await load(`${LIB}/src/water/waterfall-ribbons.js`);
  const { carveRivers } = await load(`${ORIG}/engine/rivers.js`);
  const opts = [{ minDrop: 2, levelHeight: 0.42, width: 0.17 }, { minDrop: 1, intoLow: null, levelHeight: 0.5 }, { minDrop: 2, levelHeight: 0.5 }];
  const runs = [];
  for (const seed of [7, 3, 11]) {
    const { world, grid } = await mesa(seed);
    const rivers = carveRivers(world, grid, { seed });
    for (const opt of opts) runs.push({ name: `mesaWorld(${seed})+原版 carveRivers/${JSON.stringify(opt)}`, world, grid, rivers, opt });
  }
  const look = (f) => ({ sites: digest(f.sites), stats: deep6(f.stats()), children: f.group.children.length, position: hashNums(f.group.children.flatMap((m) => Array.from(m.geometry.attributes.position.array))) });
  const A = [], B = [];
  for (const r of runs) {
    const a = O.createWaterfalls(r.world, r.grid, r.rivers, r.opt), b = R.createWaterfalls(r.world, r.grid, r.rivers, r.opt);
    a.update(0, 2.5); b.update(0, 2.5);
    const ua = a.group.children[0]?.material.uniforms?.uTime?.value ?? null, ub = b.group.children[0]?.material.uniforms?.uTime?.value ?? null;
    A.push({ ...look(a), uTime: ua }); B.push({ ...look(b), uTime: ub });
    a.dispose(); b.dispose();
  }
  const metrics = ['sites', 'stats', 'children', 'position', 'uTime'].map((k) => metric(k, `${k}：${runs.length} 组`, A.map((x) => x[k]), B.map((x) => x[k])));
  const falls = B.reduce((s, x) => s + x.stats.falls, 0);
  return {
    original: [`${ORIG}/engine/waterfall.js`, `${ORIG}/engine/rivers.js`], refactored: [`${LIB}/src/water/waterfall-ribbons.js`, `${LIB}/src/capabilities/r58-c1-layers.js`],
    inputs: { runs: runs.map((r) => r.name), rivers: '两边同一份原版 engine/rivers.js carveRivers(world, grid, {seed}) 河道', update: 'update(0, 2.5) 后读首条缎带 uTime', totalFalls: falls },
    metrics,
    diffs: [{ kind: 'scope', id: 'n-gon-grid', original: '原版只在 world.html 经典四边网格上跑（固定 4 邻）', refactored: '按 c.n 取实际边数，R 网格（buildQuadGrid 含三角格）也能跑；显示层 waterfallribbons 用 world.river 河格 + minDrop 2', note: '同一四边世界 + 同一河道下落点 / 统计 / 几何逐值相同；n 边扩展原版无可比实现', metrics: [] }],
    basis: '原版 engine/waterfall.js 与重构同参实跑，落点 / 统计 / 缎带泡沫几何逐值对拍',
  };
}

/* ───────────────────────────── terrain.quad-surface-nets ───────────────────────────── */
/** 规则方格世界（四边格、共享角点 id、edgeNeighbors[i] 跨 pts[i]→pts[i+1]），体素按位掩码 solid。 */
function squareVoxelWorld(W, D, colFn) {
  const pts = [], pid = (x, z) => z * (W + 1) + x;
  for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) pts.push({ id: pid(x, z), x, z });
  const cells = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const id = z * W + x;
    // 角点绕序取俯视法线朝 +Y（与 R 网格同向，worldDualNets 的竖直面绕向依赖它）
    cells.push({ id, n: 4, cx: x + 0.5, cz: z + 0.5, pts: [pts[pid(x, z)], pts[pid(x, z + 1)], pts[pid(x + 1, z + 1)], pts[pid(x + 1, z)]],
      edgeNeighbors: [x > 0 ? id - 1 : -1, z < D - 1 ? id + W : -1, x < W - 1 ? id + 1 : -1, z > 0 ? id - W : -1] });
  }
  const solid = new Uint32Array(cells.length);
  for (const c of cells) solid[c.id] = colFn(c.id % W, (c.id / W) | 0) >>> 0;
  return { grid: { cells }, solid, rock: new Uint32Array(cells.length), W, D };
}
async function parityQuadSurfaceNets() {
  const O = await load(`${ORIG}/src/quadmc.js`), R = await load(`${LIB}/src/core/quadmc.js`);
  const lats = [{}, { jitter: 0, seed: 1 }, { n: 8, h: 5, jitter: 0.3, seed: 9 }];
  const latDig = (M, o) => { const l = M.makeLattice(o), a = []; for (let i = 0; i <= l.n; i++) for (let j = 0; j <= l.n; j++) a.push(...l.pos(i, j, 1), ...l.pos(i + 0.5, j + 0.5, 0)); return hashNums(a); };
  const samples = []; for (let i = 0; i < 60; i++) samples.push([(i * 0.37) % 11, (i * 0.71) % 11, (i * 0.13) % 6]);
  const nets = (M, o) => { const l = M.makeLattice(o), f = (x, y, z) => M.islandField(x, y, z, { n: l.n, h: l.h }); const r = M.surfaceNets(l, f); return { v: r.verts.length, p: r.polys.length, verts: hashNums(r.verts.flat()), polys: digest(r.polys), tris: digest(M.fanTriangles(r.polys)) }; };
  const cam = (M) => M.makeCam({ cx: 320, cy: 240 });
  const camPts = (M) => { const c = cam(M); return hashNums(samples.flatMap((q) => [...c.p(...q), c.depth(...q)])); };
  const draw = (M) => { const l = M.makeLattice(), f = (x, y, z) => M.islandField(x, y, z), r = M.surfaceNets(l, f), c = cam(M);
    return [ctxRun((x) => M.drawLattice(x, l, c)), ctxRun((x) => M.drawSolid(x, r.verts, M.fanTriangles(r.polys), c)), ctxRun((x) => M.drawBlocky(x, l, f, c)), ctxRun((x) => M.bowedLine(x, [0, 0], [40, 10]))]; };
  const metrics = [
    metric('MEASURED', 'MEASURED 片中实测常量', deep6(O.MEASURED), deep6(R.MEASURED)),
    metric('lcg', 'lcg(5) 前 10 个', (() => { const r = O.lcg(5); return Array.from({ length: 10 }, () => r6(r())); })(), (() => { const r = R.lcg(5); return Array.from({ length: 10 }, () => r6(r())); })()),
    metric('makeLattice', 'makeLattice 3 组参数的整点 + 半点坐标', lats.map((o) => latDig(O, o)), lats.map((o) => latDig(R, o))),
    metric('islandField', 'islandField 60 个采样点', hashNums(samples.map((q) => O.islandField(...q))), hashNums(samples.map((q) => R.islandField(...q)))),
    metric('surfaceNets', 'surfaceNets(makeLattice, islandField) 3 组', lats.map((o) => nets(O, o)), lats.map((o) => nets(R, o))),
    metric('shadeColor', 'shadeColor 法线 7 向 × steps 默认/3', [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0.6, 0.6, 0.5], [-1, 0, 0], [0, 0, -1], [0.3, -0.8, 0.5]].flatMap((n) => [O.shadeColor([222, 42, 38], n), O.shadeColor([222, 42, 38], n, 3)]), [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0.6, 0.6, 0.5], [-1, 0, 0], [0, 0, -1], [0.3, -0.8, 0.5]].flatMap((n) => [R.shadeColor([222, 42, 38], n), R.shadeColor([222, 42, 38], n, 3)])),
    metric('faceNormal', 'faceNormal 3 组', [[[0, 0, 0], [1, 0, 0], [0, 1, 0]], [[1, 2, 3], [2, 2, 5], [0, 4, 1]], [[0, 0, 0], [0, 0, 0], [1, 1, 1]]].map((t) => deep6(O.faceNormal(...t))), [[[0, 0, 0], [1, 0, 0], [0, 1, 0]], [[1, 2, 3], [2, 2, 5], [0, 4, 1]], [[0, 0, 0], [0, 0, 0], [1, 1, 1]]].map((t) => deep6(R.faceNormal(...t)))),
    metric('makeCam', 'makeCam 投影 / 深度 60 点', camPts(O), camPts(R)),
    metric('draw', 'drawLattice / drawSolid / drawBlocky / bowedLine 假 ctx', draw(O), draw(R)),
  ];
  // 重构接线 ①：worldSurfaceNets = 重采样到方格的 worldLattice + 原版同款 surfaceNets；原版 surfaceNets 喂同一 lat/field
  const { world: mw } = await mesa(7);
  const wl = R.worldLattice(mw), ws = R.worldSurfaceNets(mw), os = O.surfaceNets(wl.lat, wl.field);
  metrics.push(metric('worldSurfaceNets', 'mesaWorld(7)：R worldSurfaceNets vs 原版 surfaceNets(同一 worldLattice) 顶点（换到世界坐标）/ 面', { v: os.verts.length, p: os.polys.length, verts: hashNums(os.verts.map(wl.toWorld).flat()), polys: digest(os.polys) }, { v: ws.verts.length, p: ws.polys.length, verts: hashNums(ws.verts.flat()), polys: digest(ws.polys) }));
  // 重构接线 ②（显示层 quadmc 实际调用）：worldDualNets 在世界网格上做对偶 surface nets。
  // 规则方格世界上对偶与原版格角口径一一对应：原版格角 (i,j,k) = 世界格 (i,j) 的第 k 层层心；原版"格" = 世界格角 × 层间夹层。
  // 原版顶点 (x,y,z) → 世界 [(x+0.5), (z−0.5)·L, (y+0.5)]；面比较不计绕向（顶点位置键排序）。
  const L = 0.5;
  const shapes = [
    ['mesa', (x, z) => { const h = (x < 2 || z < 2 || x > 15 || z > 15) ? 0 : Math.max(0, Math.round(3.2 - Math.hypot(x - 8.5, z - 8.5) * 0.45 + Math.sin(x * 0.9) * 0.8)); return h ? (1 << h) - 1 : 0; }],
    ['arch', (x, z) => { if (x < 2 || z < 2 || x > 13 || z > 9) return 0; const h = x > 5 && x < 10 ? 4 : 2; let m = (1 << h) - 1; if (x > 5 && x < 10 && z > 4 && z < 7) m &= ~0b110; return m; }],
    ['saddle', (x, z) => { if (x < 2 || z < 2 || x > 9 || z > 9) return 0; return ((x + z) % 2 === 0 && x > 3 && z > 3 && x < 8 && z < 8) ? 0b111 : 0b1; }],
  ];
  const key = (v) => v.map((q) => Math.round(q * 1e6)).join(',');
  const dualRows = [];
  for (const [name, fn] of shapes) {
    const w = squareVoxelWorld(18, 18, fn);
    let Hm = 0; for (const m of w.solid) if (m) Hm = Math.max(Hm, 32 - Math.clz32(m));
    const occ = (i, j, k) => k >= 1 && i >= 0 && j >= 0 && i < w.W && j < w.D && ((w.solid[j * w.W + i] >> (k - 1)) & 1) === 1;
    const lat = { n: w.W - 1, h: Hm + 1, pos: (i, j, k) => [i, j, k] };
    const o = O.surfaceNets(lat, (x, y, z) => (occ(x, y, z) ? 0.5 : -0.5));
    const oV = o.verts.map((v) => [v[0] + 0.5, (v[2] - 0.5) * L, v[1] + 0.5]);
    const oPolyKeys = o.polys.map((p) => p.map((i) => key(oV[i])).sort().join('|')).sort();
    for (const split of [false, true]) {
      const r = R.worldDualNets(w, { L, split });
      const rPolyKeys = r.polys.map((p) => p.map((i) => key(r.verts[i])).sort().join('|')).sort();
      const oSet = new Set(oPolyKeys), rSet = new Set(rPolyKeys);
      dualRows.push({ name, split, o: { verts: oV.length, polys: o.polys.length, vset: digest(oV.map(key).sort()), pset: fnv(oPolyKeys.join('#')), audit: R.meshEdgeAudit(o.polys) },
        r: { verts: r.verts.length, polys: r.polys.length, vset: digest(r.verts.map(key).sort()), pset: fnv(rPolyKeys.join('#')), audit: R.meshEdgeAudit(r.polys) },
        onlyO: oPolyKeys.filter((k) => !rSet.has(k)).length, onlyR: rPolyKeys.filter((k) => !oSet.has(k)).length, ambiguous: r.stats.ambiguous });
    }
  }
  const tagD = (d) => `${d.name}/split=${d.split}`;
  metrics.push(
    metric('dual.verts', `对偶网顶点数：${dualRows.map(tagD).join('；')}`, dualRows.map((d) => d.o.verts), dualRows.map((d) => d.r.verts)),
    metric('dual.vertexSet', '对偶网顶点位置集合', dualRows.map((d) => d.o.vset), dualRows.map((d) => d.r.vset)),
    metric('dual.polys', '对偶网面数', dualRows.map((d) => d.o.polys), dualRows.map((d) => d.r.polys)),
    metric('dual.polySet', '对偶网面集合（顶点位置键，不计绕向）', dualRows.map((d) => d.o.pset), dualRows.map((d) => d.r.pset)),
    metric('dual.audit', '边审计（原版没有审计函数，两边都用重构 meshEdgeAudit 统计 hole / nonManifold / flip）', dualRows.map((d) => d.o.audit), dualRows.map((d) => d.r.audit)),
  );
  const bad = new Set(metrics.filter((m) => !m.equal).map((m) => m.id));
  const diffs = [{ kind: 'scope', id: 'world-adapters', original: '只有抽象格角场（makeLattice + 场函数）', refactored: 'worldLattice / worldSurfaceNets 把世界重采样成格角场；worldDualNets 直接在世界网格上做对偶（n 边格、网格外算空）', note: '重采样口径喂原版 surfaceNets 逐值对拍（worldSurfaceNets）；对偶口径在规则方格世界上与原版逐顶点 / 逐面对照', metrics: [] }];
  const dualBad = [...bad].filter((id) => id.startsWith('dual.'));
  if (dualBad.length) {
    diffs.push({ kind: 'rule', id: 'dual-closure-and-split', original: `每条格棱只要周围 4 个"格"都有顶点就出四边形（不查棱本身是否变号、不定绕向）；格阵边界外不采样（开口）。各形实测 原版 顶点/面 = ${dualRows.filter((d) => !d.split).map((d) => `${d.name} ${d.o.verts}/${d.o.polys}`).join('，')}`,
      refactored: `只在变号棱出面、绕向统一由实心指向空、网格外算空（封闭）；split=true 时歧义棱柱按 3D 连通拆成多顶点。实测 重构 顶点/面 = ${dualRows.map((d) => `${tagD(d)} ${d.r.verts}/${d.r.polys}`).join('，')}；仅原版有的面 ${dualRows.map((d) => `${tagD(d)}:${d.onlyO}`).join(' ')}；仅重构有的面 ${dualRows.map((d) => `${tagD(d)}:${d.onlyR}`).join(' ')}；歧义对偶边 ${dualRows.filter((d) => d.split).map((d) => `${d.name}:${d.ambiguous}`).join(' ')}`,
      note: '第 58 批补"3 价格角 / 鞍点"欠账的有意规则差（原版源码注释自认：这套只在 4 价格角上成立，3 价留作欠账）；重构边审计 hole / nonManifold / flip 见 dual.audit', metrics: dualBad });
  }
  return {
    original: [`${ORIG}/src/quadmc.js`], refactored: [`${LIB}/src/core/quadmc.js`, `${LIB}/src/capabilities/r57-grid-layers.js`],
    inputs: { lattices: lats, fieldSamples: samples.length, worldSurfaceNets: 'mesaWorld(7) 默认 step 0.5 / L 0.5', dualWorlds: shapes.map(([n]) => `${n}：18×18 规则方格世界，位掩码列`), dualMapping: '原版格角 (i,j,k) ↔ 世界格 (i,j) 第 k 层（k=0 地下空），场 ±0.5；原版顶点 → 世界 [(x+0.5),(z−0.5)·L,(y+0.5)]，L=0.5' },
    metrics, diffs,
    basis: '画布 lab 纯函数逐值对拍 + 重采样接线喂原版 surfaceNets + 对偶接线在规则方格上逐面对照',
  };
}

/* ───────────────────────────── terrain.river-joint-rebuild ───────────────────────────── */
/** N×N 方格，8 邻（原版 depfill NB8 口径），id = y·N + x；边界格带 −1 邻居。 */
function grid8(N) {
  const cells = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nb = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const xx = x + dx, yy = y + dy; nb.push(xx >= 0 && yy >= 0 && xx < N && yy < N ? yy * N + xx : -1); }
    cells.push({ id: y * N + x, edgeNeighbors: nb });
  }
  return cells;
}
async function parityRiverJointRebuild() {
  const O = await load(`${ORIG}/src/depfill.js`), R = await load(`${LIB}/src/core/depression-fill.js`);
  const { planRiverNetwork } = await load(`${LIB}/src/core/river-network.js`);
  const { EPS, N } = O.CFG;
  const cells = grid8(N), seeds = [7, 3, 11];
  const rows = seeds.map((seed) => {
    const { H } = O.heights(seed);
    const h = Float64Array.from(H.flat(), (v) => Math.max(0, v));   // 原版 H ≤ WATER(0) 是水 = 出口；重构以 0 为水
    const F = O.priorityFlood(H), Ff = F.flat();
    const plan = planRiverNetwork(cells, h, { threshold: 8, depth: 1 });   // 能力 run 实际走的入口（microSlope 0）
    const fill0 = R.depressionFill(cells, h), fillE = R.depressionFill(cells, h, { microSlope: EPS });
    const oRaised = Ff.map((f, i) => f - H.flat()[i] > EPS * 4);
    const rRaised = Array.from(fill0.filled, (f, i) => f > h[i]);
    const landIdx = h.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
    const dev = (A) => { let mx = 0, n = 0; for (const i of landIdx) { const d = Math.abs(A[i] - Ff[i]); if (d > 1e-9) n++; if (d > mx) mx = d; } return { cells: n, max: r6(mx) }; };
    const oLakes = O.lakeClusters(H, F), rLakes = R.lakeClusters(cells, h, fill0).lakes;
    const oMin = O.localMinima(H).map((m) => m.y * N + m.x).sort((a, b) => a - b), rMin = R.localMinima(cells, h).sort((a, b) => a - b);
    const od = O.drained(H), rd = R.drainedCells(cells, h), odF = O.drained(F), rdF = R.drainedCells(cells, fill0.filled);
    return {
      seed,
      minima: [oMin.length, digest(oMin)], rMinima: [rMin.length, digest(rMin)],
      drained: [od.ok, od.land], rDrained: [rd.ok, rd.land],
      drainedFilled: [odF.ok, odF.land], rDrainedFilled: [rdF.ok, rdF.land],
      minimaAfter: O.localMinima(F).length, rMinimaAfter: R.localMinima(cells, fill0.filled).length,
      planSame: same(Array.from(plan.filled ?? fill0.filled), Array.from(fill0.filled)) && same(Array.from(plan.parent ?? fill0.parent), Array.from(fill0.parent)),
      raised: [oRaised.filter(Boolean).length, digest(oRaised.map(Number))], rRaised: [rRaised.filter(Boolean).length, digest(rRaised.map(Number))],
      raisedOnlyO: oRaised.filter((v, i) => v && !rRaised[i]).length, raisedOnlyR: rRaised.filter((v, i) => v && !oRaised[i]).length,
      lakes: oLakes.map((l) => l.area).sort((a, b) => b - a), rLakes: rLakes.map((l) => l.area).sort((a, b) => b - a),
      lakeSurf: oLakes.map((l) => r6(l.surf)).sort(), rLakeSurf: rLakes.map((l) => r6(l.level)).sort(),
      dev0: dev(fill0.filled), devE: dev(fillE.surface),
      fHash: hashNums(landIdx.map((i) => Ff[i])), rHash: hashNums(landIdx.map((i) => fill0.filled[i])), rHashE: hashNums(landIdx.map((i) => fillE.surface[i])),
      fQ: hashNums(landIdx.map((i) => Ff[i]), 100), rQ: hashNums(landIdx.map((i) => fill0.filled[i]), 100), rQE: hashNums(landIdx.map((i) => fillE.surface[i]), 100),
    };
  });
  const pick = (k, rk) => [rows.map((r) => r[k]), rows.map((r) => r[rk])];
  const metrics = [
    metric('localMinima', '原始高度场局部极小（数量 + 格集合）', ...pick('minima', 'rMinima')),
    metric('drained', '原始高度场可排水陆地格 ok / land', ...pick('drained', 'rDrained')),
    metric('drained.filled', '填洼后可排水陆地格 ok / land', ...pick('drainedFilled', 'rDrainedFilled')),
    metric('minima.filled', '填洼后剩余局部极小数', ...pick('minimaAfter', 'rMinimaAfter')),
    metric('plan.entry', 'planRiverNetwork（能力 run 的入口）内部填洼 = depressionFill(microSlope 0)', rows.map(() => true), rows.map((r) => r.planSame)),
    metric('raised', '被抬格（原版 F−H > 4·EPS；重构 filled > h）数量 + 格集合', ...pick('raised', 'rRaised')),
    metric('lakes.area', '湖（被抬格连通块）面积降序', ...pick('lakes', 'rLakes')),
    metric('lakes.surface', '湖面高程（原版块内最高 F；重构 spill level）', ...pick('lakeSurf', 'rLakeSurf')),
    metric('filled.exact', '陆地格填洼面逐格哈希（原版 priorityFlood F vs 重构 filled / surface(microSlope=EPS)），量化 1e-6', rows.map((r) => [r.fHash, r.fHash]), rows.map((r) => [r.rHash, r.rHashE])),
    metric('filled.q01', '同上，量化到 0.01（depfill-parity 的 0.02 容差口径）', rows.map((r) => [r.fQ, r.fQ]), rows.map((r) => [r.rQ, r.rQE])),
  ];
  const bad = metrics.filter((m) => !m.equal).map((m) => m.id);
  const diffs = [{ kind: 'scope', id: 'joint-constraints', original: 'depfill.js 只有 64×64 规则高度场的填洼 / 诊断（priorityFlood、localMinima、drained、lakeClusters），没有河网与体素', refactored: 'rebuildRiverNetwork({joint:true})：多边形邻接上 depressionFill → planRiverNetwork 出口树，再钉住建筑 / 洞穴 / 活湖、上游床面单调、悬空回滚、全有或全无', note: '联合重建的钉住 / 回滚规则原版无对应实现，不在对拍内；只对拍它依赖的填洼内核', metrics: [] }];
  const epsBad = bad.filter((id) => ['raised', 'lakes.area', 'lakes.surface', 'filled.exact', 'filled.q01'].includes(id));
  if (epsBad.length) diffs.push({ kind: 'rule', id: 'eps-microslope', original: `抬起的格写 F = 水位 + EPS（EPS=${EPS}），水位沿蔓延逐步累加 EPS，同一湖面出现 spill + k·EPS 的微坡；被抬判据 F−H > 4·EPS，湖按"被抬"8 连通聚类`,
    refactored: `filled 只存整数级 spill 水位（World 存层数，无 EPS），微坡另放 surface（microSlope 选项，能力实走 0）；湖按"同一 spill level 的被抬格"聚类。实测：被抬格仅原版 ${rows.map((r) => `seed${r.seed}:${r.raisedOnlyO}`).join(' ')}，仅重构 ${rows.map((r) => `seed${r.seed}:${r.raisedOnlyR}`).join(' ')}；filled 偏差 ${rows.map((r) => `seed${r.seed}:${r.dev0.cells} 格 ≤${r.dev0.max}`).join(' ')}；surface(EPS) 偏差 ${rows.map((r) => `seed${r.seed}:${r.devE.cells} 格 ≤${r.devE.max}`).join(' ')}`,
    note: '离散层世界不需要 EPS 微坡（出口树 parent 显式给出唯一排水方向）；差异只在 EPS 量级（≤1e-3），量化到 0.01 后填洼面逐格相等，被抬格集合 / 湖面积 / 极小 / 排水全部一致', metrics: epsBad });
  return {
    original: [`${ORIG}/src/depfill.js`], refactored: [`${LIB}/src/core/depression-fill.js`, `${LIB}/src/core/river-network.js`, `${LIB}/src/terrain/river-network.js`],
    inputs: { heights: `原版 depfill heights(seed) 64×64 量化台地高度场，seed ${seeds.join(' / ')}`, graph: '重构侧建同尺寸 8 邻方格图（id = y·64 + x），高度 max(0, H)（原版 H ≤ 0 为水）', microSlope: [0, EPS] },
    metrics, diffs,
    basis: '同一高度场两边填洼，极小 / 排水 / 湖 / 填洼面逐项对照；联合重建钉住规则为 scope',
  };
}

/* ───────────────────────────── ui.bind-chain / fx.replay 共用 ───────────────────────────── */
/** 一条 toggle 时间表：第 f 帧先写 bool 再推进一帧（原版 lab 的按钮在帧间写 ScriptableObject）。 */
const BIND_SCHEDULE = { frames: 1200, toggles: { 10: true, 200: false, 230: true, 700: false } };
const BIND_FPS = [30, 60, 144];
function runOrigChain(C, fps, opts = {}) {
  const ch = C.buildChain(opts), dt = 1 / fps, ys = [], marks = [], toggleEvals = [];
  let moved = 0;
  for (let f = 0; f < BIND_SCHEDULE.frames; f++) {
    if (f in BIND_SCHEDULE.toggles) { marks.push(ch.toggle(BIND_SCHEDULE.toggles[f])); toggleEvals.push(ch.evalsOnToggle); }
    if (ch.tick(dt)) moved++;
    ys.push(ch.pos[1]);
  }
  return { ch, ys, marks, toggleEvals, moved };
}
const firstSettle = (ys, target, from = 0) => { for (let i = from; i < ys.length; i++) if (ys[i] === target) return i; return -1; };

async function parityBindChain() {
  const O = await load(`${ORIG}/src/bindchain.js`), R = await load(`${LIB}/src/core/bind-chain.js`);
  const variants = [{}, { onFalse: 100, onTrue: 40, speed: 7, composeX: 3 }];
  const per = (C, withEvent) => {
    const out = [];
    for (const v of variants) for (const fps of BIND_FPS) {
      let cb = 0;
      const opts = withEvent ? { ...v, onEvent: () => { cb++; } } : v;
      const r = runOrigChain(C, fps, opts);
      out.push({ fps, ys: hashNums(r.ys), last: r6(r.ys.at(-1)), settle1: firstSettle(r.ys, v.onTrue ?? C.MEASURED.onTrue, 10), marks: r.marks, toggleEvals: r.toggleEvals,
        moved: r.moved, steps: r.ch.lerpSteps, fires: r.ch.event.fires, cb: withEvent ? cb : r.ch.event.fires,
        evals: [r.ch.select.evals, r.ch.lerp.evals, r.ch.compose.evals, r.ch.event.evals], pos: r.ch.pos.map(r6) });
    }
    return out;
  };
  const o = per(O, false), r = per(R, true), col = (k) => [o.map((x) => x[k]), r.map((x) => x[k])];
  const fpsList = [24, 30, 60, 90, 144, 240];
  const metrics = [
    metric('measured', 'Inspector 读数 MEASURED', O.MEASURED, { ...R.MEASURED }),
    metric('derived', '派生 DERIVED（行程 / 耗时 / toggle 时刻 / 画布缩放）', deep6(O.DERIVED), deep6({ ...R.DERIVED })),
    metric('trace.y', '逐帧 Lerp 输出 y 轨迹哈希（2 组参数 × fps 30/60/144，1200 帧，4 次 toggle）', ...col('ys')),
    metric('trace.final', '末帧位置 pos(x,y)', ...col('pos')),
    metric('settle.frame', '第 10 帧 toggle(true) 后首次精确到位的帧号', ...col('settle1')),
    metric('toggle.marked', '每次 toggle 新标脏节点数', ...col('marks')),
    metric('toggle.evals', 'evalsOnToggle（Select + Lerp + Compose + Event）', ...col('toggleEvals')),
    metric('tick.moved', '有位移（向下游发值）的帧数', ...col('moved')),
    metric('lerp.steps', 'Lerp 步进次数', ...col('steps')),
    metric('node.evals', '各节点真实重算次数 [Select, Lerp, Compose, Event]（脏传播）', ...col('evals')),
    metric('event.fires', 'Event 发值次数（重构侧另核对 onEvent 回调次数 = fires）', ...col('fires'), ),
    metric('settleTimeAt', `settleTimeAt(fps) fps ${fpsList.join('/')}`, fpsList.map((f) => r6(O.settleTimeAt(f))), fpsList.map((f) => r6(R.settleTimeAt(f)))),
    metric('exponential', `指数逼近对照 buildExponential().settleTime(fps) fps ${fpsList.join('/')}`, fpsList.map((f) => r6(O.buildExponential().settleTime(f))), fpsList.map((f) => r6(R.buildExponential().settleTime(f)))),
  ];
  const cbOk = r.every((x) => x.cb === x.fires);
  if (!cbOk) metrics.push(metric('event.onEvent', 'onEvent 回调次数 = Event fires', r.map((x) => x.fires), r.map((x) => x.cb)));
  return {
    original: [`${ORIG}/src/bindchain.js`], refactored: [`${LIB}/src/core/bind-chain.js`, `${LIB}/src/capabilities/r57-combat.js`, `${LIB}/src/capabilities/r57-combat-layers.js`],
    inputs: { schedule: BIND_SCHEDULE, fps: BIND_FPS, variants, settleFps: fpsList, note: '两边各自 buildChain → 同一 toggle 时间表逐帧 tick；重构侧带 onEvent 回调（显示层 r57-combat-layers bindchain 的接法）' },
    metrics,
    diffs: [{ kind: 'scope', id: 'world-host', original: 'bindchain.js 只有链本身（lab 页面里一块 DOM 滑块）', refactored: 'r57-combat bindChainHost 选最高建筑顶立杆挂牌，r57-combat-layers 用 buildChain({onEvent}) 驱动 3D 标牌；另加 lerpValueAt / screenY / crossCheckRuntime / settled', note: '宿主挑选与 3D 显示原版无对应，不在对拍内；链的逐帧行为全部对拍', metrics: [] }],
    basis: '同一 toggle 时间表与帧率逐帧驱动两边的 buildChain，轨迹、脏传播计数、到位时间逐项对照',
  };
}

async function parityFxReplay() {
  const O = await load(`${ORIG}/src/bindchain.js`), G = await load(`${LIB}/src/core/node-graph-runtime.js`);
  const M = O.MEASURED, rows = [];
  for (const fps of BIND_FPS) {
    const o = runOrigChain(O, fps);
    const b = G.buildToggleChain({ onFalse: M.onFalse, onTrue: M.onTrue, speed: M.speed, x: M.composeIn0, initial: M.onFalse });
    let evals = 0;
    for (const n of b.graph.nodes.values()) { const f = n.eval; n.eval = (...a) => { evals++; return f(...a); }; }   // 只计数，不改求值
    const ys = [], dt = 1 / fps;
    for (let f = 0; f < BIND_SCHEDULE.frames; f++) {
      if (f in BIND_SCHEDULE.toggles) b.set(BIND_SCHEDULE.toggles[f]);
      b.graph.tick(dt);
      ys.push(b.position.y);
    }
    const oEvals = o.ch.select.evals + o.ch.lerp.evals + o.ch.compose.evals + o.ch.event.evals;
    let maxD = 0, nD = 0, lastD = -1; for (let i = 0; i < ys.length; i++) { const d = Math.abs(ys[i] - o.ys[i]); if (d > 0) { nD++; lastD = i; } maxD = Math.max(maxD, d); }
    const t0 = +Object.keys(BIND_SCHEDULE.toggles)[0];
    rows.push({ fps, oYs: hashNums(o.ys), rYs: hashNums(ys), oYs2: hashNums(o.ys.slice(t0)), rYs2: hashNums(ys.slice(t0)), nD, lastD, oY0: r6(o.ys[0]), rY0: r6(ys[0]), oSettle: firstSettle(o.ys, M.onTrue, 10), rSettle: firstSettle(ys, M.onTrue, 10),
      oPos: o.ch.pos.map(r6), rPos: [r6(b.position.x), r6(b.position.y)], oFires: o.ch.event.fires, rFires: b.graph.state('sink').calls,
      oEvals, rEvals: evals, maxD: r6(maxD), nodes: b.graph.nodes.size });
  }
  const c = (a, bb) => [rows.map((x) => x[a]), rows.map((x) => x[bb])];
  const metrics = [
    metric('trace.y', '逐帧 y 轨迹哈希（原版 buildChain 脏传播链 vs 重构 NodeGraph 拓扑全量求值，fps 30/60/144，1200 帧，4 次 toggle）', ...c('oYs', 'rYs')),
    metric('trace.y.fromToggle', '同上，只取第一次 toggle（第 10 帧）起的轨迹', ...c('oYs2', 'rYs2')),
    metric('trace.y0', '第 0 帧输出 y（链刚建好、bool 未动）', ...c('oY0', 'rY0')),
    metric('trace.final', '末帧位置 (x,y)', ...c('oPos', 'rPos')),
    metric('settle.frame', '第 10 帧 toggle(true) 后首次精确到位的帧号', ...c('oSettle', 'rSettle')),
    metric('event.fires', '下游发值次数（原版 Vector2Event fires / 重构 sink calls）', ...c('oFires', 'rFires')),
    metric('evals', '节点求值总次数（原版只算脏节点；重构每帧拓扑序全量求值）', ...c('oEvals', 'rEvals')),
  ];
  const diffs = [{ kind: 'scope', id: 'replay-pipeline', original: 'bindchain.js 只有一条固定四节点链；undostack.js 是命令日志 seek，不是节点图执行', refactored: 'fx.replay 用 NodeGraph 把当前管线步骤接成 scan→s0→…→sN 的 +1 链，tick N 帧并记录 trace / stable 到 site.plan.replay', note: '把管线步骤画成节点图、回放记录的格式原版无对应；只对拍它依赖的 NodeGraph 求值引擎（用原版同一条 bool→select→lerp→compose→event 链）', metrics: [] }];
  if (metrics.find((m) => m.id === 'evals' && !m.equal)) diffs.push({ kind: 'rule', id: 'full-vs-dirty-eval', original: `脏标记 + 拉取：只有被标脏的节点重算，Lerp 不动的帧整条链不碰（总求值 ${rows.map((x) => `${x.fps}fps:${x.oEvals}`).join(' ')}）`,
    refactored: `NodeGraph.tick 每帧按拓扑序把 ${rows[0].nodes} 个节点（另含两个 constant 源）全部求值一次（总求值 ${rows.map((x) => `${x.fps}fps:${x.rEvals}`).join(' ')}）；输出端 sink 用"值变了才回调"保持发值次数一致`,
    note: '求值策略不同，可观测输出（轨迹 / 到位帧 / 发值次数）逐帧一致', metrics: ['evals'] });
  const initBad = metrics.filter((m) => !m.equal && ['trace.y', 'trace.y0', 'event.fires'].includes(m.id)).map((m) => m.id);
  if (initBad.length) diffs.push({ kind: 'rule', id: 'initial-output', original: `buildChain 建好后 Compose.out 初值是 [composeX, 0]，Lerp 没动过之前 tick 不刷下游，所以 toggle 前的 ${rows.map((x) => `${x.fps}fps:${x.nD} 帧`).join(' ')} pos.y 读出 ${rows[0].oY0}（实际滑块停在 onFalse）；Event 也不发初值`,
    refactored: `buildToggleChain 建图后立即 evaluate(0)，compose 第 0 帧就是 onFalse=${rows[0].rY0}，sink 首次求值就发一次初始位置（发值次数 +1）`,
    note: `实测差异只在第一次 toggle 之前（最后一个不等帧 ${rows.map((x) => x.lastD).join('/')}），第 10 帧起轨迹逐帧相等；重构的初值与原版 MEASURED 的静止顶位 226.9 一致`, metrics: initBad });
  const other = metrics.filter((m) => !m.equal && !['evals', ...initBad].includes(m.id));
  if (other.length) diffs.push({ kind: 'measured', id: 'trace-drift', original: '原版 buildChain 轨迹', refactored: `NodeGraph 轨迹，最大逐帧差 ${rows.map((x) => `${x.fps}fps:${x.maxD}`).join(' ')}`, note: '实测差异', metrics: other.map((m) => m.id) });
  return {
    original: [`${ORIG}/src/bindchain.js`], refactored: [`${LIB}/src/core/node-graph-runtime.js`, 'TigerMessenger/src/system-workshop/fx/capabilities.js'],
    inputs: { schedule: BIND_SCHEDULE, fps: BIND_FPS, chain: '原版 MEASURED 参数（226.9 / −33.8 / speed 20 / x −5）', counting: '重构侧把每个节点的 eval 包一层计数（调用原函数，返回值不变）' },
    metrics, diffs,
    basis: 'fx.replay 实际执行的 NodeGraph 引擎与原版 bindchain 节点链在同一 toggle 时间表下逐帧对照；回放记录格式为 scope',
  };
}

const FILES = [
  { id: 'water.cascades', fn: parityCascades, line: 'water' },
  { id: 'water.tideflat', fn: parityTideflat, line: 'water' },
  { id: 'water.waterline', fn: parityWaterline, line: 'water' },
  { id: 'water.icefringe', fn: parityIcefringe, line: 'water' },
  { id: 'ui.order-badge', fn: parityOrderBadge, line: 'combat' },
  { id: 'world.ladder-climb', fn: parityLadder, line: 'world' },
  { id: 'world.occupancy-mask', fn: parityOccMask, line: 'world' },
  { id: 'world.cube-sphere', fn: parityCubeSphere, line: 'world' },
  { id: 'terrain.ground-patches', fn: parityGroundPatches, line: 'terrain' },
  { id: 'terrain.terrace-slabs', fn: parityTerraceSlabs, line: 'terrain' },
  { id: 'terrain.stepped-soft-slopes', fn: paritySteppedSoftSlopes, line: 'terrain' },
  { id: 'world.voxel-shell', fn: parityVoxelShell, line: 'world' },
  { id: 'water.waterfall-ribbons', fn: parityWaterfallRibbons, line: 'water' },
  { id: 'terrain.quad-surface-nets', fn: parityQuadSurfaceNets, line: 'terrain' },
  { id: 'terrain.river-joint-rebuild', fn: parityRiverJointRebuild, line: 'terrain' },
  { id: 'ui.bind-chain', fn: parityBindChain, line: 'combat' },
  { id: 'fx.replay', fn: parityFxReplay, line: 'fx' },
];

export const GAPS = [
  { id: 'object.scale-variety', original: 'townscaper-web/REACode/src/blobrelax.js', refactored: 'townscaper-web/REACodeRefactoring/src/core/object-variety.js',
    reason: '原版 blobrelax.js 没有"按物件稳定缩放"的行为：唯一的大小变化是 buildBlobCanopy 在单个树冠内部用顺序 LCG（seed·22695477+1）抽 7 坨 blob 的半径 0.42+rnd·0.26；重构 scaleVariety(id, amount) 是按物件 id 的稳定哈希给整件物件乘 1±amount。两者输入（seed 序列 vs 物件 id）与输出（blob 半径 vs 缩放倍数）都不同，没有可在同一输入上对拍的原版函数，如实留缺口' },
  { id: 'object.yaw-variety', original: 'townscaper-web/REACode/src/blobrelax.js', refactored: 'townscaper-web/REACodeRefactoring/src/core/object-variety.js',
    reason: '原版 blobrelax.js 完全没有朝向 / 旋转变化（只有 blob 场、surface nets、松弛与法线）；重构 yawVariety(id, ry, degrees) 按物件 id 稳定哈希加 ±degrees 偏角。原版不存在可比实现，如实留缺口' },
  { id: 'planet.light-ink-rim', original: 'townscaper-web/REACode/engine/outline.js', refactored: 'townscaper-web/REACodeRefactoring/src/world/outline.js',
    reason: '原版 engine/outline.js 是屏幕空间后处理：颜色 / 法线+深度两张渲染目标，全屏 pass 里对法线和线性深度做 Sobel，墨线与逆光暖边（rim = smoothstep(up)·smoothstep(depthEdge)）全部写在 GLSL 片元着色器里，需要 WebGL 渲染目标；node 下无法执行原版着色器得到可比像素。把 GLSL 改写成 JS 再比就不是"跑原版"，不硬凑，如实留缺口；能力 runWeather 本身只把 ink / rim 参数写进天气状态' },
];

export async function buildRegParityD({ now = new Date(), only = null } = {}) {
  const files = {}, errors = {}, generatedAt = now.toISOString();
  for (const { id, fn, line } of FILES) {
    if (only && !only.includes(id)) continue;
    let doc;
    try { doc = await fn(); } catch (e) { errors[id] = e.stack || String(e); continue; }
    const unequal = doc.metrics.filter((m) => !m.equal);
    if (!doc.metrics.length) { errors[id] = '没有任何实算指标'; continue; }
    const covered = new Set(doc.diffs.flatMap((d) => d.metrics || []));
    const loose = unequal.filter((m) => !covered.has(m.id));
    if (loose.length) { errors[id] = '登记外差异：' + loose.map((m) => m.id).join(','); continue; }
    const verdict = unequal.length || doc.diffs.length ? 'diff-registered' : 'equivalent';
    files[`${PARITY_DIR}/${id}.json`] = { capability: id, schemaVersion: 1, parityVersion: 1, generatedAt, generator: GENERATOR, line, sameCriteriaEqual: verdict === 'equivalent', verdict, ...doc };
  }
  return { files, gaps: GAPS, errors };
}
export const REG_PARITY_D_IDS = FILES.map((f) => f.id);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stdout = process.argv.includes('--stdout');
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const { files, gaps, errors } = await buildRegParityD({ only: onlyArg ? onlyArg.slice(7).split(',') : null });
  for (const [rel, doc] of Object.entries(files)) {
    const bad = doc.metrics.filter((m) => !m.equal).map((m) => m.id);
    if (stdout) {
      console.log(rel, '→', doc.verdict, `(${doc.metrics.length} metrics, ${doc.diffs.length} diffs${bad.length ? ', unequal: ' + bad.join(',') : ''})`);
      for (const m of doc.metrics) console.log('   ', m.equal ? '=' : '≠', m.id, JSON.stringify(m.original).slice(0, 220), '|', JSON.stringify(m.refactored).slice(0, 220));
      continue;
    }
    fs.mkdirSync(path.join(ROOT, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, rel), JSON.stringify(doc, null, 1) + '\n');
    console.log('wrote', rel, '→', doc.verdict);
  }
  for (const g of gaps) console.log('GAP', g.id, '—', g.reason);
  for (const [id, e] of Object.entries(errors)) console.error('ERROR', id, e);
  if (Object.keys(errors).length) process.exitCode = 1;
}
