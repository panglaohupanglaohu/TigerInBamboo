/**
 * 地貌管线 · 能力库（R46，Worker 安全：纯数据）。一条管线做出「软坡 + 硬崖 + 河谷 + 悬垂 + 薄台攀爬 + 三遍等高线」的完整山体。
 *
 * 输入 site = 方格高度采样（擂台岛 terrain/arena-generic.js arenaSite()，或游戏里 relief.probe 采的实景，src/world/rea/reliefCandidate.js）：
 *   { ok, scene, label, n, cell（格宽米）, h:[n²]（离海面米，海 / 场外 = NaN 或 null）, cls:[n²]（0 可改地形 1 建筑 2 轨道 / 保护）, seed, source }
 * 每个能力 meta 带 §5.3 的 id / name / domain / line / requires / modules；modules = run() 里真正 import 并调用的 REACodeRefactoring 模块：
 *   relief.soft     软坡     overhang-terrain.js sharpMaskFor + softenField   缓坡省几轮邻域平均，陡崖省不动，交界按掩码渐变（1447488323845509121）
 *   relief.cliff    硬崖     overhang-terrain.js mixSoftSharp                 陡崖省按 step 米取整成台阶（原版 heightField 的 mix 公式）
 *   relief.valley   河谷     river-valley.js carveValleys（core/river-network.js planRiverNetwork + core/depression-fill.js） 开河 + V 形两岸 + 填洼成湖
 *   relief.overhang 悬垂     overhang-terrain.js cliffLips / lipStats          陡崖边伸出岩檐，檐下是空的（1671808851895627776）
 *   relief.ledge    薄台攀爬 terrace-ladder.js fieldLadders / thinLedges / climbShare  崖边放梯子（梯长 √(H²+run²)），薄岩檐记为薄台（781957658597269506，补学 #7）
 *   relief.passes   三遍     island-passes.js contourSegs / traceRings / rowsOf 等高线 = 层界格边（1669315384619540487）
 * 视频生长（origin: 'video'，没有原版文件可对照，证据只走擂台 ⑦ + 测试）：
 *   relief.river    河流构建 river-collapse-c09.js collapseRiversFirst + river-valley.js gridWorld   先河后地：海岸深度优先长河，顺河往上游按层取整，跨层 = 水幕落潭（1769691526924292506 / 1798310423554658732 ④）
 *   relief.fields   田块人字纹 core/field-plots.js partitionPlots / plotBorderCells / borderAngleSpread   平地分块、各块主轴人字垄、块界田埂（1798310423554658732 ①②③）
 *   relief.rivernav 沿河导航 world/navgraph.js buildNav / riverRouteStats   河道加权导航：顺流 0.3、逆流 0.65，同层按开河顺序判流向（1795831296952041691）
 * 保护：cls ≠ 0 的格及其外扩 1 圈（protectRing）不改；海陆不变（陆地最低 0.3 m）；plan.persist 恒为 false（不写存档、不改默认）。
 * 验证在 verify.js（独立复算）；擂台在 arena.js；预览在游戏侧 reliefCandidate.js（候选，不设默认）。
 */
import { sharpMaskFor, softenField, mixSoftSharp, cliffLips, lipStats, protectRing } from '../../../../townscaper-web/REACodeRefactoring/src/terrain/overhang-terrain.js';
import { carveValleys } from '../../../../townscaper-web/REACodeRefactoring/src/terrain/river-valley.js';
import { fieldLadders, thinLedges, climbShare } from '../../../../townscaper-web/REACodeRefactoring/src/terrain/terrace-ladder.js';
import { contourSegs, traceRings, rowsOf } from '../../../../townscaper-web/REACodeRefactoring/src/terrain/island-passes.js';
import { gridWorld } from '../../../../townscaper-web/REACodeRefactoring/src/terrain/river-valley.js';
import { collapseRiversFirst } from '../../../../townscaper-web/REACodeRefactoring/src/terrain/river-collapse-c09.js';
import { buildNav, riverRouteStats } from '../../../../townscaper-web/REACodeRefactoring/src/world/navgraph.js';
import { partitionPlots, plotBorderCells, borderAngleSpread } from '../../../../townscaper-web/REACodeRefactoring/src/core/field-plots.js';

export const RELIEF_VERSION = 1;
export const RELIEF_LAYER = 1.5;   // 一层多少米（河床 / 岸坡 / 等高线默认层高）
const LIB = 'townscaper-web/REACodeRefactoring/';
const ORIG = 'townscaper-web/REACode/';
// 新能力只往后接：前六个的擂台「上一代」链和登记成绩不变；河流构建改高度后自己复算等高线、绕开岩檐 / 梯子。
export const RELIEF_ORDER = Object.freeze(['relief.soft', 'relief.cliff', 'relief.valley', 'relief.overhang', 'relief.ledge', 'relief.passes', 'relief.river', 'relief.fields', 'relief.rivernav']);

const land = (v) => Number.isFinite(v) && v > 0;
const num = (v, d, lo, hi) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const usable = (site) => !!site && site.ok !== false && Number.isInteger(site.n) && site.n >= 8 && Array.isArray(site.h) && site.h.length === site.n * site.n;
const freeLand = (site) => { let c = 0; for (let k = 0; k < site.h.length; k++) if (land(site.h[k]) && !(site.cls?.[k])) c++; return c; };
export function lockOf(site) {
  const n = site.n, p = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) if (site.cls?.[k]) p[k] = 1;
  return protectRing(n, p, 1);
}
export function freshPlan(site) {
  return { version: RELIEF_VERSION, scene: site.scene || null, n: site.n, cell: site.cell || 3, layer: RELIEF_LAYER, step: null, seed: Number.isFinite(site.seed) ? site.seed : 7,
    base: site.h.map((v) => (land(v) ? +v : null)), h: site.h.map((v) => (land(v) ? +v : null)), sharp: null, lips: [], valley: null, ladders: [], ledges: [], contours: null, river2: null, fields: null, nav: null,
    applied: [], persist: false, metrics: {} };
}
const plan = (site) => (site.plan ||= freshPlan(site));
const H = (p) => p.h.map((v) => (v == null ? NaN : v));
const back = (arr) => Array.from(arr, (v) => (land(v) ? +v : null));   // 不取整：河谷 / 湖面的排水判定靠精确的大小关系
const sharpOf = (site, p) => (p.sharp ||= Array.from(sharpMaskFor(p.n, p.seed, { h: H(p) }), (v) => +v.toFixed(5)));
function changed(before, after) { let c = 0, s = 0, mx = 0; for (let k = 0; k < after.length; k++) { if (before[k] == null || after[k] == null) continue; const d = Math.abs(after[k] - before[k]); if (d > 1e-6) { c++; s += d; mx = Math.max(mx, d); } } return { cells: c, mean: c ? +(s / c).toFixed(3) : 0, max: +mx.toFixed(3) }; }
const matchLand = (site, why) => { if (!usable(site)) return []; const c = freeLand(site); return c ? [{ id: site.scene || 'site', count: c, reason: `${site.label || site.scene || '采样'}：可改陆地 ${c} 格 · ${why}` }] : []; };

const meta = (o) => ({ domain: 'relief', line: 'terrain', keywords: [], params: {}, ...o });

export const reliefSoft = {
  meta: meta({ id: 'relief.soft', name: '软坡（缓坡省连续）', requires: [],
    does: '按低频「陡崖省」掩码把地形分成缓坡省 / 陡崖省；缓坡省做几轮邻域平均成连续软坡，陡崖省原样，交界按掩码渐变，没有直线缝。',
    keywords: ['软坡', '缓坡', '平滑', '柔和', 'soft', 'slope'], params: { passes: { min: 0, max: 6, step: 1, default: 3, label: '平滑轮数' } },
    modules: ['src/terrain/overhang-terrain.js'], sources: [LIB + 'src/terrain/overhang-terrain.js'], ideas: [ORIG + 'src/overhangterrain.js'], learn: ['1447488323845509121'],
    reads: ['heightfield', 'buildingMask', 'railMask'], writes: ['heightfield'], preserves: ['buildingBuffer', 'railClearance', 'coastline', 'userSaves', 'originalTerrain'] }),
  match: (site) => matchLand(site, '缓坡省平滑'),
  run(site, { params = {} } = {}) {
    const p = plan(site), passes = Math.round(num(params.passes, 3, 0, 6)), before = p.h.slice();
    p.h = back(softenField(H(p), p.n, sharpOf(site, p), { passes, protect: lockOf(site) }));
    const ch = changed(before, p.h); p.metrics.soft = { passes, ...ch };
    return { applied: ['soft'], changed: [`缓坡省平滑 ${passes} 轮：改了 ${ch.cells} 格，平均 ${ch.mean} m、最多 ${ch.max} m`] };
  },
};
export const reliefCliff = {
  meta: meta({ id: 'relief.cliff', name: '硬崖（陡崖省台阶）', requires: [],
    does: '陡崖省按层高取整成台阶，台面平、台阶之间是近乎竖直的崖；缓坡省保留连续值（原版 overhangterrain heightField 的混合公式）。',
    keywords: ['硬崖', '陡崖', '台地', '台阶', 'cliff', 'terrace'], params: { step: { min: 3, max: 12, step: 0.5, default: 6, label: '台阶高（米）' } },
    modules: ['src/terrain/overhang-terrain.js'], sources: [LIB + 'src/terrain/overhang-terrain.js'], ideas: [ORIG + 'src/overhangterrain.js', ORIG + 'src/terracecliff.js'], learn: ['1447488323845509121'],
    reads: ['heightfield', 'buildingMask', 'railMask'], writes: ['heightfield'], preserves: ['buildingBuffer', 'railClearance', 'coastline', 'userSaves', 'originalTerrain'] }),
  match: (site) => matchLand(site, '陡崖省取整'),
  run(site, { params = {} } = {}) {
    const p = plan(site), step = num(params.step, 6, 3, 12), before = p.h.slice();
    p.h = back(mixSoftSharp(H(p), sharpOf(site, p), step, { protect: lockOf(site) })); p.step = step;
    const ch = changed(before, p.h); p.metrics.cliff = { step, ...ch };
    return { applied: ['cliff'], changed: [`陡崖省按 ${step} m 取整：改了 ${ch.cells} 格（平均 ${ch.mean} m）`] };
  },
};
export const reliefValley = {
  meta: meta({ id: 'relief.valley', name: '河谷（开河 + 填洼）', requires: [],
    does: '汇流累积到阈值的格成河（无环出口树），河床比溢出面低一层，两岸按离河距离削成 V 形河谷，排不出去的洼地按溢出面填成湖；处处能排到海。',
    keywords: ['河', '河谷', '河流', '排水', '湖', '填洼', 'river', 'valley', 'drainage'], params: { threshold: { min: 6, max: 120, step: 1, default: 24, label: '成河汇流格数' }, depth: { min: 0, max: 3, step: 1, default: 1, label: '河床下切（层）' }, bank: { min: 0.5, max: 3, step: 0.5, default: 1, label: '岸坡（层 / 格）' } },
    modules: ['src/terrain/river-valley.js', 'src/core/river-network.js', 'src/core/depression-fill.js'],
    sources: [LIB + 'src/terrain/river-valley.js', LIB + 'src/core/river-network.js', LIB + 'src/core/depression-fill.js'], ideas: [ORIG + 'engine/rivers.js', ORIG + 'src/depfill.js'], learn: ['1769691526924292506', '1447488323845509121'],
    reads: ['heightfield', 'buildingMask', 'railMask'], writes: ['heightfield'], preserves: ['buildingBuffer', 'railClearance', 'coastline', 'userSaves', 'originalTerrain'] }),
  match: (site) => matchLand(site, '汇流成河'),
  run(site, { params = {} } = {}) {
    const p = plan(site), threshold = Math.round(num(params.threshold, 24, 6, 120)), depth = Math.round(num(params.depth, 1, 0, 3)), bank = num(params.bank, 1, 0.5, 3);
    const r = carveValleys(H(p), p.n, { layer: p.layer, threshold, depth, bank, rings: 2, protect: lockOf(site) });
    p.h = back(r.h); p.valley = { threshold, depth, bank, river: r.river, lakes: r.lakes, outlets: r.outlets, lowered: r.lowered, raised: r.raised, maxArea: r.maxArea };
    p.metrics.valley = { river: r.river.length, lakes: r.lakes.length, outlets: r.outlets.length, lowered: r.lowered, raised: r.raised };
    return { applied: ['valley'], changed: [`河格 ${r.river.length}（出口 ${r.outlets.length}）· 湖格 ${r.lakes.length} · 削低 ${r.lowered} 格`] };
  },
};
export const reliefOverhang = {
  meta: meta({ id: 'relief.overhang', name: '悬垂（崖顶岩檐）', requires: ['relief.cliff'],
    does: '陡崖省里落差够大的崖边伸出一块岩檐：顶上还有实心、檐下是空的——高度场画不出来的东西，单独给出几何（游戏里画成带暗色底面的檐板）。',
    keywords: ['悬垂', '岩檐', '崖檐', '海蚀洞', 'overhang', 'ledge', 'soffit'], params: { maxLips: { min: 0, max: 160, step: 4, default: 48, label: '岩檐上限' }, minDrop: { min: 3, max: 15, step: 0.5, default: 4, label: '最小落差（米）' } },
    modules: ['src/terrain/overhang-terrain.js'], sources: [LIB + 'src/terrain/overhang-terrain.js'], ideas: [ORIG + 'src/overhangterrain.js'], learn: ['1671808851895627776'],
    reads: ['heightfield', 'buildingMask', 'railMask'], writes: ['terrainMesh'], preserves: ['buildingBuffer', 'railClearance', 'coastline', 'userSaves', 'originalTerrain'] }),
  match: (site) => matchLand(site, '崖边岩檐'),
  run(site, { params = {} } = {}) {
    const p = plan(site), maxLips = Math.round(num(params.maxLips, 48, 0, 160)), minDrop = num(params.minDrop, 4, 3, 15);
    p.lips = cliffLips(H(p), p.n, sharpOf(site, p), { minDrop, thick: 1.5, reach: 0.45, clear: 1.5, maxLips, protect: lockOf(site), seed: p.seed });
    const st = lipStats(p.lips, { cell: p.cell }); p.metrics.overhang = { maxLips, minDrop, ...st };
    return { applied: ['overhang'], changed: [`岩檐 ${st.lips} 块 · 檐下面积 ${st.soffitArea} m² · 平均净空 ${st.meanClear} m · 薄檐 ${st.thinLedges}`] };
  },
};
export const reliefLedge = {
  meta: meta({ id: 'relief.ledge', name: '薄台与攀爬（崖边梯子）', requires: ['relief.cliff'],
    does: '2–9 m 的崖边，下面 6 步以内走不上去时放一把梯子：梯脚踩下层台面、梯顶搭上层台沿，梯长 √(H²+run²)；岩檐里 ≤ 2 m 厚的记为薄台。看崖边攀爬率涨没涨。',
    keywords: ['梯子', '攀爬', '薄台', '平台', 'ladder', 'climb', 'platform'], params: { maxLadders: { min: 0, max: 48, step: 1, default: 16, label: '梯子上限' } },
    modules: ['src/terrain/terrace-ladder.js'], sources: [LIB + 'src/terrain/terrace-ladder.js'], ideas: [ORIG + 'src/terraceladder.js'], learn: ['781957658597269506'],
    reads: ['heightfield', 'buildingMask', 'railMask'], writes: ['ornament'], preserves: ['buildingBuffer', 'railClearance', 'coastline', 'userSaves', 'originalTerrain'] }),
  match: (site) => matchLand(site, '崖边梯子'),
  run(site, { params = {} } = {}) {
    const p = plan(site), maxLadders = Math.round(num(params.maxLadders, 16, 0, 48)), h = H(p), blocked = Uint8Array.from(site.cls || [], (c) => (c ? 1 : 0));
    const before = climbShare(h, p.n, { cell: p.cell, walkSlope: 35, blocked });
    p.ladders = fieldLadders(h, p.n, { cell: p.cell, walkSlope: 35, minDrop: 2, maxDrop: 9, runFrac: 0.35, maxLadders, blocked, sharp: sharpOf(site, p), seed: p.seed });
    p.ledges = thinLedges(p.lips, { maxThick: 2 });
    const after = climbShare(h, p.n, { cell: p.cell, walkSlope: 35, blocked, links: p.ladders.map((l) => [l.a, l.b]) });
    p.metrics.ledge = { ladders: p.ladders.length, ledges: p.ledges.length, cliffPairs: before.pairs, climbBefore: +before.share.toFixed(4), climbAfter: +after.share.toFixed(4) };
    return { applied: ['ledge'], changed: [`梯子 ${p.ladders.length} 把 · 薄台 ${p.ledges.length} 块 · 崖边 6 步内上得去 ${(before.share * 100).toFixed(1)}% → ${(after.share * 100).toFixed(1)}%（${before.pairs} 对崖边）`] };
  },
};
export const reliefPasses = {
  meta: meta({ id: 'relief.passes', name: '三遍（等高线 = 层界格边）', requires: [],
    does: '同一份高度场过三遍：等高线（相邻两格层号不同时它们共享的格边）、线框、成图。等高线贴在层界上是构造保证，不是插值曲线；游戏预览里可以叠一层等高线看层界。',
    keywords: ['等高线', '层界', '线框', '轮廓', 'contour', 'passes'], params: {},
    modules: ['src/terrain/island-passes.js'], sources: [LIB + 'src/terrain/island-passes.js'], ideas: [ORIG + 'src/islandpasses.js'], learn: ['1669315384619540487'],
    reads: ['heightfield'], writes: ['ornament'], preserves: ['userSaves', 'originalTerrain'] }),
  match: (site) => matchLand(site, '等高线'),
  run(site) {
    const p = plan(site), step = p.step || p.layer * 2, cfg = { WATER: 0, STEP: step };
    const segs = contourSegs(rowsOf(H(p), p.n, 0), cfg), rings = traceRings(segs);
    const onGrid = segs.filter((s) => s.a.every(Number.isInteger) && s.b.every(Number.isInteger)).length;
    p.contours = { step, segs: segs.map((s) => [s.a[0], s.a[1], s.b[0], s.b[1], s.k]), rings: rings.length, closed: rings.filter((r) => r.closed).length, onGrid: segs.length ? +(onGrid / segs.length).toFixed(4) : 1 };
    p.metrics.passes = { segs: segs.length, rings: p.contours.rings, closed: p.contours.closed, onGrid: p.contours.onGrid };
    return { applied: ['passes'], changed: [`等高线（层高 ${step} m）${segs.length} 段 · ${p.contours.rings} 个环（闭合 ${p.contours.closed}）· 在格边上 ${(p.contours.onGrid * 100).toFixed(1)}%`] };
  },
};

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const nb4 = (n, k) => { const i = k % n, j = (k - i) / n, o = []; for (const [di, dj] of D4) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < n && b < n) o.push(b * n + a); } return o; };
const KEEP = ['buildingBuffer', 'railClearance', 'coastline', 'userSaves', 'originalTerrain'];

/** 河流构建：C09 先长河道（只取布局），再顺河往上游把每格按自己的层取整——只往下切、≤ 一层、下游不高于上游。 */
export const reliefRiver = {
  meta: meta({ id: 'relief.river', name: '河流构建（先河后地 · 水幕落潭）', requires: [], origin: 'video',
    does: '学「Mega river」先河后地：从海岸深度优先长出弯曲河道（C09 river-collapse），再顺河往上游把每个河格按层高取整——同层是平缓河段，跨一层是跌水，落差够「成瀑落差」就是一道竖直水幕，幕脚落进下一级小潭（614 机制 ④）。每格最多下切一层（默认 1.5 m，两岸仍可走）、下游永不高于上游；保护格 / 岩檐 / 梯子 / 湖不碰；有等高线就按新高度复算。',
    keywords: ['河流', '河流构建', '河道', '瀑布', '水幕', '潭', '叠瀑', '先河后地', 'river', 'waterfall', 'pool', 'mega river'],
    params: { rivers: { min: 1, max: 16, step: 1, default: 6, label: '河口数' }, share: { min: 0.04, max: 0.3, step: 0.02, default: 0.14, label: '河道占陆地' }, wiggle: { min: 0, max: 1.5, step: 0.1, default: 0.7, label: '弯曲度' }, layer: { min: 1, max: 6, step: 0.5, default: 1.5, label: '河段层高（米）' }, fall: { min: 1.5, max: 12, step: 0.5, default: 3, label: '成瀑落差（米）' } },
    modules: ['src/terrain/river-collapse-c09.js', 'src/terrain/river-valley.js'], sources: [LIB + 'src/terrain/river-collapse-c09.js', LIB + 'src/terrain/river-valley.js'], ideas: [],
    learn: ['1769691526924292506', '1798310423554658732', '1795831296952041691'],
    reads: ['heightfield', 'buildingMask', 'railMask'], writes: ['heightfield', 'water'], preserves: KEEP }),
  match: (site) => matchLand(site, '海岸长河、跨层落潭'),
  run(site, { params = {} } = {}) {
    const p = plan(site), n = p.n, N = n * n, L = num(params.layer, 1.5, 1, 6), FALL = Math.max(L, num(params.fall, 3, 1.5, 12)), h = H(p), lock = lockOf(site), keep = new Uint8Array(N);
    for (let k = 0; k < N; k++) if (lock[k]) keep[k] = 1;
    for (const l of p.lips || []) { keep[l.j * n + l.i] = 1; keep[(l.j + l.dj) * n + l.i + l.di] = 1; }
    for (const l of p.ladders || []) { keep[l.a] = 1; keep[l.b] = 1; }
    for (const id of p.valley?.lakes || []) keep[id] = 1;
    const lv = h.map((v) => (land(v) ? Math.max(1, Math.round(v / L)) : 0)), world = gridWorld(n, lv);
    const res = collapseRiversFirst(world, { seed: p.seed + 31, rivers: Math.round(num(params.rivers, 6, 1, 16)), riverShare: num(params.share, 0.14, 0.04, 0.3), wiggle: num(params.wiggle, 0.7, 0, 1.5), run: 7, maxLevel: 12,
      land: Uint8Array.from(lv, (v) => (v > 0 ? 1 : 0)), fixed: Int32Array.from(lv, (v, k) => (keep[k] && v > 0 ? v : -1)) });
    const val = (v) => Math.min(v, Math.max(0.3, Math.floor(v / L + 1e-6) * L));
    const kids = Array.from({ length: N }, () => []); for (let i = 0; i < N; i++) if (res.river[i] && res.flowTo[i] >= 0) kids[res.flowTo[i]].push(i);
    const out = new Float64Array(N).fill(NaN), flow = new Int32Array(N).fill(-1), mouths = [], cells = [];
    for (const m of res.mouths) {
      if (!land(h[m]) || keep[m]) continue;
      const tree = [m], o = new Map([[m, val(h[m])]]), f = new Map([[m, -1]]);
      for (let q = 0; q < tree.length; q++) for (const c of kids[tree[q]]) { if (keep[c] || !land(h[c])) continue; const v = val(h[c]); if (v + 1e-9 < o.get(tree[q])) continue; o.set(c, v); f.set(c, tree[q]); tree.push(c); }
      if (tree.length < 4) continue;   // 太短的不算河
      mouths.push(m); for (const c of tree) { out[c] = o.get(c); flow[c] = f.get(c); cells.push(c); }
    }
    const before = p.h.slice(), falls = [], pools = [];
    for (const c of cells) p.h[c] = out[c];
    for (const c of cells) {
      const f = flow[c];
      if (f >= 0) { const drop = out[c] - out[f]; if (drop >= FALL - 1e-6) { falls.push({ a: c, b: f, top: out[c], bottom: out[f], drop: +drop.toFixed(3), sea: false }); if (!pools.includes(f)) pools.push(f); } }
      else if (out[c] >= FALL - 1e-6) { const s = nb4(n, c).find((k) => !land(h[k])); if (s != null) falls.push({ a: c, b: s, top: out[c], bottom: 0, drop: +out[c].toFixed(3), sea: true }); }
    }
    let uphill = 0; for (const c of cells) if (flow[c] >= 0 && out[flow[c]] > out[c] + 1e-9) uphill++;
    const ch = changed(before, p.h);
    p.river2 = { layer: L, fall: FALL, cells, flow: cells.map((c) => flow[c]), pre: cells.map((c) => +before[c]), falls, pools, mouths, paths: res.paths.length, lowered: ch.cells };
    p.metrics.river = { cells: cells.length, mouths: mouths.length, falls: falls.length, pools: pools.length, uphill, lowered: ch.cells, maxCut: ch.max };
    if (p.contours) reliefPasses.run(site);   // 高度改了：等高线按新高度复算（verify 独立复算会核对）
    return { applied: cells.length ? ['river'] : [], changed: [cells.length ? `河道 ${cells.length} 格（河口 ${mouths.length}）· 水幕 ${falls.length} 道 · 潭 ${pools.length} 个 · 下切 ${ch.cells} 格（最多 ${ch.max} m）` : '没长出够长的河（海岸都被保护或太陡）'] };
  },
};

/** 田块人字纹（614 重构）：平地按同高连片分块（2–8 格），每块主轴定垄向，垄线 row = v − skew·|u| 两侧镜像成人字；块界是田埂。只加纹样不改高度。 */
export const reliefFields = {
  meta: meta({ id: 'relief.fields', name: '田块人字纹（分块 · 改向 · 田埂）', requires: [], origin: 'video',
    does: '614 帧田地片重构：平缓低地按同高连片分成 2–8 格的地块，每块取主轴当垄向，垄线两侧镜像成人字（中间一道折痕）；相邻地块垄向不同、块界一圈田埂，垄沟到田埂前收住。只加地表纹样，不改高度。',
    keywords: ['田', '田地', '农田', '田块', '人字纹', '垄', '田埂', 'field', 'plot', 'chevron', 'farm'],
    params: { maxStep: { min: 0.2, max: 2, step: 0.1, default: 0.8, label: '平地高差上限（米）' }, maxCells: { min: 2, max: 16, step: 1, default: 8, label: '单块最多格数' }, join: { min: 0.2, max: 1, step: 0.05, default: 0.55, label: '连块概率' }, skew: { min: 0, max: 1, step: 0.05, default: 0.35, label: '人字斜度' } },
    modules: ['src/core/field-plots.js'], sources: [LIB + 'src/core/field-plots.js'], ideas: [], learn: ['1798310423554658732'],
    reads: ['heightfield', 'buildingMask', 'railMask'], writes: ['ornament'], preserves: [...KEEP, 'heightfield'] }),
  match: (site) => matchLand(site, '平地分块种田'),
  run(site, { params = {} } = {}) {
    const p = plan(site), n = p.n, h = H(p), lock = lockOf(site), maxStep = num(params.maxStep, 0.8, 0.2, 2), skew = num(params.skew, 0.35, 0, 1), width = 0.5;
    const wet = new Set([...(p.valley?.river || []), ...(p.valley?.lakes || []), ...(p.river2?.cells || []), ...(p.river2?.pools || [])]);
    const ok = new Uint8Array(n * n);
    for (let k = 0; k < n * n; k++) { if (!land(h[k]) || lock[k] || wet.has(k) || h[k] < 0.8) continue; const nb = nb4(n, k); if (nb.length === 4 && nb.every((o) => land(h[o]) && Math.abs(h[o] - h[k]) <= maxStep)) ok[k] = 1; }
    const all = []; for (let k = 0; k < n * n; k++) if (ok[k]) all.push({ id: k, cx: k % n, cz: Math.floor(k / n) });
    if (all.length < 2) { p.fields = { plots: [], borders: [], rows: [], ridges: [], skew, width }; p.metrics.fields = { plots: 0, cells: 0 }; return { applied: [], changed: ['没有够平的空地'] }; }
    const byId = new Map(all.map((c) => [c.id, c])), neighbors = (c) => nb4(n, c.id).filter((o) => ok[o]).map((o) => byId.get(o));
    const r = partitionPlots({ cells: all, neighbors, seed: p.seed + 59, joinChance: num(params.join, 0.55, 0.2, 1), maxCells: Math.round(num(params.maxCells, 8, 2, 16)), same: (a, b) => Math.abs(h[a.id] - h[b.id]) <= maxStep });
    const plotOf = new Map(), keptIdx = [];
    for (const pl of r.plots) if (pl.cells.length >= 2) { keptIdx.push(pl.index); for (const id of pl.cells) plotOf.set(id, pl.index); }
    const cells = all.filter((c) => plotOf.has(c.id)), borders = plotBorderCells({ cells, neighbors, plotOf }), spread = borderAngleSpread({ cells, neighbors, plots: r.plots, plotOf });
    // 垄线：每块沿主轴 u 采样，row = band·width + skew·|u|；端点都落在本块非田埂格里才画（垄沟到田埂前收住）
    const rows = [], ridges = [], cellOf = (x, z) => { const i = Math.round(x), j = Math.round(z); return i >= 0 && j >= 0 && i < n && j < n ? j * n + i : -1; };
    for (const idx of keptIdx) {
      const pl = r.plots[idx], ux = Math.cos(pl.axis), uz = Math.sin(pl.axis), R = pl.len / 2 + 1, V = pl.wide / 2 + 1 + skew * R, inside = (k) => plotOf.get(k) === idx && !borders.has(k);
      for (let row = -Math.ceil(V / width) * width; row <= V; row += width) {
        let prev = null;
        for (let u = -R; u <= R + 1e-9; u += 0.25) {
          const v = row + skew * Math.abs(u), x = pl.cx + u * ux - v * uz, z = pl.cz + u * uz + v * ux, k = cellOf(x, z), pt = inside(k) ? [x, z] : null;
          if (pt && prev) rows.push(+prev[0].toFixed(3), +prev[1].toFixed(3), +pt[0].toFixed(3), +pt[1].toFixed(3));
          prev = pt;
        }
      }
    }
    for (const c of cells) for (const [di, dj] of D4) {
      const a = c.cx + di, b = c.cz + dj, o = a >= 0 && b >= 0 && a < n && b < n ? b * n + a : -1;
      if (o >= 0 && plotOf.get(o) === plotOf.get(c.id)) continue;
      if (o >= 0 && plotOf.has(o) && o < c.id) continue;   // 两块之间的埂只记一次
      const ex = c.cx + di / 2, ez = c.cz + dj / 2; ridges.push(ex - dj / 2, ez - di / 2, ex + dj / 2, ez + di / 2);
    }
    p.fields = { plots: keptIdx.map((i) => { const pl = r.plots[i]; return { cells: pl.cells, axis: +pl.axis.toFixed(4), cx: +pl.cx.toFixed(3), cz: +pl.cz.toFixed(3) }; }), borders: [...borders], rows, ridges, skew, width, spread: +spread.median.toFixed(2) };
    p.metrics.fields = { plots: keptIdx.length, cells: cells.length, meanSize: keptIdx.length ? +(cells.length / keptIdx.length).toFixed(2) : 0, rows: rows.length / 4, ridges: ridges.length / 4, angleMedian: +spread.median.toFixed(2) };
    return { applied: keptIdx.length ? ['fields'] : [], changed: [`地块 ${keptIdx.length} 块（${cells.length} 格，平均 ${p.metrics.fields.meanSize} 格）· 垄线 ${rows.length / 4} 段 · 田埂 ${ridges.length / 4} 段 · 相邻块垄向夹角中位 ${p.metrics.fields.angleMedian}°`] };
  },
};

/** 沿河导航（598 重构）：在河流构建的结果上建导航图，河格顺流 ×0.3、逆流 ×0.65；同层河段按开河顺序（flow）判流向。 */
export const reliefRiverNav = {
  meta: meta({ id: 'relief.rivernav', name: '沿河导航（顺流快 · 逆流慢）', requires: ['relief.river'], origin: 'video',
    does: '598 帧河流导航片重构：把河流构建的河道接进导航图——河格之间顺流代价 ×0.3、逆流 ×0.65，先按高度判流向，同层河段按开河顺序判；从最长的一条河源头算到河口，给出沿河路线和提速比。只读高度，不改地形。',
    keywords: ['导航', '寻路', '沿河', '顺流', '逆流', '河道', 'nav', 'river route', 'pathfinding'], params: {},
    modules: ['src/world/navgraph.js', 'src/terrain/river-valley.js'], sources: [LIB + 'src/world/navgraph.js'], ideas: [], learn: ['1795831296952041691'],
    reads: ['heightfield', 'water'], writes: ['navigation'], preserves: [...KEEP, 'heightfield'] }),
  match: (site) => matchLand(site, '沿河路线'),
  run(site) {
    const p = plan(site), r2 = p.river2;
    if (!r2?.cells?.length) { p.nav = null; return { applied: [], changed: ['没有河道：河流构建没长出河'] }; }
    const n = p.n, h = H(p), L = r2.layer, world = gridWorld(n, h.map((v) => (land(v) ? Math.min(127, Math.max(1, Math.round(v / L))) : 0)));
    world.isRock = () => false;
    for (const c of r2.cells) world.river[c] = 1;
    const flowTo = new Int32Array(n * n).fill(-1); r2.cells.forEach((c, i) => { flowTo[c] = r2.flow[i]; });
    world.riverFlow = { flowTo, version: world.version };
    const nav = buildNav(world, { slopeStep: 1 });
    // 源头 = 没有上游的河格，按到河口的步数从长到短试
    const hasUp = new Set(r2.flow.filter((f) => f >= 0)), toMouth = (c) => { let s = 0, x = c; while (flowTo[x] >= 0 && s < n * n) { x = flowTo[x]; s++; } return [x, s]; };
    const srcs = r2.cells.filter((c) => !hasUp.has(c)).map((c) => [c, ...toMouth(c)]).sort((a, b) => b[2] - a[2]).slice(0, 6);
    let best = null;
    for (const [s, m] of srcs) { const st = riverRouteStats(world, nav, world.cells[s], world.cells[m]); if (st && st.riverCells >= 3) { best = st; break; } }
    if (!best) { p.nav = null; p.metrics.nav = { routes: 0 }; return { applied: [], changed: ['河源到河口走不通（水幕太高、两岸没台阶）'] }; }
    const fix = (v) => (Number.isFinite(v) ? +v.toFixed(3) : null);
    p.nav = { from: best.from, to: best.to, path: best.path, steps: best.steps, riverCells: best.riverCells, speedup: fix(best.speedup), detour: fix(best.detour), upDownRatio: fix(best.upDownRatio) };
    p.metrics.nav = { routes: 1, steps: best.steps, riverCells: best.riverCells, speedup: p.nav.speedup, detour: p.nav.detour, upDownRatio: p.nav.upDownRatio };
    return { applied: ['rivernav'], changed: [`源头 → 河口 ${best.steps} 步（河段 ${best.riverCells} 格）· 顺流提速 ×${p.nav.speedup} · 逆流 / 顺流 = ${p.nav.upDownRatio} · 绕路 ×${p.nav.detour}`] };
  },
};

export const RELIEF_CAPABILITIES = [reliefSoft, reliefCliff, reliefValley, reliefOverhang, reliefLedge, reliefPasses, reliefRiver, reliefFields, reliefRiverNav];
const byId = new Map(RELIEF_CAPABILITIES.map((c) => [c.meta.id, c]));
export function describeReliefCapabilities() { return RELIEF_CAPABILITIES.map(({ meta: m }) => ({ ...m, params: m.params || {}, executable: true })); }
export function matchAll(site) {
  return RELIEF_CAPABILITIES.map((cap) => { let rows = []; try { rows = cap.match(site); } catch (e) { return { id: cap.meta.id, error: e.message, count: 0, targets: [] }; } return { id: cap.meta.id, count: rows.length, targets: rows }; });
}
/** 默认参数（params 的 default） */
export const defaultParams = (id) => Object.fromEntries(Object.entries(byId.get(id)?.meta.params || {}).map(([k, v]) => [k, v.default]));

/** 执行：按 RELIEF_ORDER 固定顺序在 site 的私有计划上算；requires 没满足的步骤跳过并写原因。报告按调用方步骤顺序。 */
export function runPlan(site, steps, onStep = () => {}) {
  const report = [];
  if (!usable(site)) throw Error('地貌管线：采样不可用（' + (site?.reason || '缺 n / h') + '）');
  site.plan = freshPlan(site);
  const sorted = [...steps].sort((a, b) => RELIEF_ORDER.indexOf(a.id) - RELIEF_ORDER.indexOf(b.id)), have = new Set(sorted.map((s) => s.id));
  for (const step of sorted) {
    const cap = byId.get(step.id); if (!cap) { report.push({ id: step.id, status: 'error', error: '能力库里没有这个能力' }); continue; }
    const miss = cap.meta.requires.filter((r) => !have.has(r));
    if (miss.length) { report.push({ id: step.id, line: cap.meta.line, status: 'no-target', applied: [], changed: ['缺前置能力：' + miss.join('、')], params: step.params || {} }); continue; }
    onStep(step.id); const t0 = Date.now(), params = { ...defaultParams(step.id), ...(step.params || {}) }, out = cap.run(site, { params });
    site.plan.applied.push(step.id);
    report.push({ id: step.id, line: cap.meta.line, status: out.applied.length ? 'applied' : 'no-target', applied: out.applied, changed: out.changed || [], ms: Date.now() - t0, params });
  }
  const pos = new Map(steps.map((s, i) => [s.id, i])); report.sort((a, b) => (pos.get(a.id) ?? 99) - (pos.get(b.id) ?? 99));
  return report;
}
