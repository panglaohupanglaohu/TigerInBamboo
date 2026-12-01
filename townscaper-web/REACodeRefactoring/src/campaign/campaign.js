/**
 * campaign.js — Bad North 战役地图生成。
 *
 * 依据：
 *   1042732450730913793 "The graph generator I ended up using for the Bad North campaign maps:
 *     1. Create nodes of varying sizes and spread them out 2. Cull nodes outside bounds
 *     3. Do a random walk from start to finish 4. Do some more random walks 5. Pick some more random nodes"
 *     全帧复核：一长条圆圈 → 青色的路径 → 黄色的支路；多次重新生成。
 *   938405900573986816 "Islands get spread apart and divided into regions"
 *     画面：竖长条里的星图，按颜色分成几片区域，顶上一个起点、底下一个终点。
 *   911913981731885056 "Saving island snapshots to 64² textures and then crisping them back up with some shader magic"
 *     画面：海上一个个白色小岛图标，点线相连。→ snapshot()：岛画进 64² 小图、模糊，放大时用阈值把边"收脆"。
 */

import { makeRng } from '../core/noise.js';
import { campaignGraph, campaignWalk } from '../core/campaign-graph.js';
import { groupByConnection, spreadCircles } from '../core/region-groups.js';

/** r419 配色标定（1042732450730913793 f0500 原尺寸 452×284，逐像素取黄支路的饱和像素）：
 * 支路线 `#f2c14e` 的色相是 **42.1°**（琥珀），片内最亮 5 个黄像素 `(247,243,74) (244,235,82)`
 * `(239,235,84) (233,232,88) (228,230,85)` 色相 **56.7–60.8°（均值 58.4°）** ⇒ 是**纯黄**不是琥珀，
 * 差 16°。支路端点还带一圈**同色系深黄细环**（片内是暗橄榄环，本仓原来统一画白圈）。
 */
export const CAMPAIGN_COLORS = Object.freeze({
  main: '#3fd6d0',        // 主路：青
  branch: '#f7f34a',      // 支路：片内 (247,243,74) = 色相 58.5°、sat .70
  extra: '#e98fa6',       // 补边：粉
  branchRing: '#b9ae22',  // 支路端点环：同色系深黄
  node: '#eee',
  nodeDim: 'rgba(255,255,255,.25)',
});

export function generateCampaign({ seed = 4, n = 260, W = 6, H = 26, regions = 6 } = {}) {
  if (!Number.isInteger(n) || n < 2 || n > 512 || !Number.isFinite(seed) ||
      ![W, H].every(v => Number.isFinite(v) && v > 0 && v <= 10000) ||
      !Number.isInteger(regions) || regions < 1 || regions > 512) throw new RangeError('invalid campaign parameters');
  const rng = makeRng(seed);
  const steps = {};
  // 1. 大小不一的节点，斥力散开
  let nodes = [];
  for (let i = 0; i < n; i++) nodes.push({ x: (rng() - 0.5) * W * 1.6, y: (rng() - 0.5) * H * 1.3, r: 0.22 + rng() * rng() * 0.45 });
  nodes = spreadCircles(nodes);
  const spread = nodes.map((p) => ({ ...p }));
  // 2. 剔除边界外
  nodes = nodes.filter((p) => Math.abs(p.x) < W / 2 && Math.abs(p.y) < H / 2);
  nodes.forEach((p, i) => (p.id = i));
  if (nodes.length < 2) throw new RangeError('campaign bounds retained fewer than two nodes');
  // 1078792665980915714: progressive graph/route display. Exact original
  // adjacency is unknown; preserve Delaunay approximation and expose repairs.
  const graph = campaignGraph(nodes), nb = graph.nb;
  steps.tri = graph.tri;
  steps.nearest = graph.nearest;
  steps.bridges = graph.bridges;
  steps.componentsBeforeRepair = graph.componentsBeforeRepair;
  const start = nodes.reduce((a, b) => (b.y > a.y ? b : a)).id;
  const end = nodes.reduce((a, b) => (b.y < a.y ? b : a)).id;
  const walk = (from, to) => campaignWalk(nodes, nb, from, to, rng);
  const used = new Set();
  const edges = new Set();
  const addPath = (p, kind) => { for (let i = 0; i < p.length; i++) { used.add(p[i]); if (i) edges.add(Math.min(p[i - 1], p[i]) + ':' + Math.max(p[i - 1], p[i]) + ':' + kind); } };
  const main = walk(start, end); addPath(main, 'main');
  // 4. 再走几条：从主路上的点出发，走到主路上更远的点
  for (let k = 0; k < 4; k++) {
    const a = main[(rng() * main.length * 0.6) | 0], b = main[Math.min(main.length - 1, main.indexOf(a) + 6 + ((rng() * 10) | 0))];
    addPath(walk(a, b), 'branch');
  }
  // 5. 再挑一些和已用节点相邻的
  const extra = [];
  for (let k = 0; k < nodes.length * 0.12; k++) {
    const u = [...used][(rng() * used.size) | 0];
    const o = nb[u][(rng() * nb[u].length) | 0];
    if (o !== undefined && !used.has(o)) { used.add(o); extra.push(o); edges.add(Math.min(u, o) + ':' + Math.max(u, o) + ':extra'); }
  }
  // 区域（938422757288792064 "a sort of cellular automaton where nodes get eaten by the neighbor group to which they
  // are most connected"）：每个用到的节点先自成一组；反复挑最小的一组，整组并进和它连边最多的邻组，直到剩 regions 组。再按局部连接权重转移边界节点，保持每个区域连通。
  const region = groupRegions([...used], nb, regions, { relaxPasses: 8 });
  steps.groups = region.history;
  return { nodes, spread, steps, nb, start, end, used: [...used], edges: [...edges].map((e) => { const [a, b, kind] = e.split(':'); return { a: +a, b: +b, kind }; }), region, main };
}

// Keep the historical Map/history API while using the shared validated graph.
export function groupRegions(ids, nb, target, options) {
  return groupByConnection(ids, nb, target, options);
}

/**
 * 1078792665980915714 f0569–f0592 的最后一层：整带转绿的那一帧**左端仍留着几段白线**，随后逐帧淡出
 * （r414 的绿毯是硬切，没有残留也没有过渡）。这里不猜原作的规则，只按片内读到的三件事复刻形制：
 *   ① 残留只出现在**最左端**一段（片中右边一直是绿的）；
 *   ② 残留是**候选边**里既不在 used 子图、也不在绿毯重点上的那几段（所以不会和绿毯抢同一段线）；
 *   ③ 逐帧淡出：第 0 帧 alpha=1，到 `frames` 帧归零，同时左端窗口同时向左收。
 * 返回纯数据，页面只负责照着画（node 侧可独立断言）。
 */
export function carpetResidue(C, { frame = 0, frames = 8, xSpan = 0.3 } = {}) {
  if (!C || !Array.isArray(C.nodes) || !C.steps || !Array.isArray(C.steps.tri)) throw new RangeError('invalid campaign for residue');
  if (!Number.isInteger(frame) || frame < 0 || !Number.isInteger(frames) || frames < 1 || frame > frames) throw new RangeError('frame must be an integer in 0..frames');
  if (!(xSpan > 0) || xSpan > 1) throw new RangeError('xSpan must be (0,1]');
  const xs = C.nodes.map((p) => p.x), minX = Math.min(...xs), maxX = Math.max(...xs), span = Math.max(maxX - minX, 1e-9);
  const used = new Set(C.used);
  const t = frame / frames;
  // 第 0 帧窗口 = 左端 xSpan 段；随帧收窄，到 frames 帧窗口宽度为 0
  const cut = minX + span * xSpan * (1 - t);
  const alpha = 1 - t;
  const edges = [];
  if (alpha > 0) {
    for (const [a, b] of C.steps.tri) {
      if (used.has(a) || used.has(b)) continue;          // 不许和绿毯/子图抢同一段
      // 取「靠左那一端」判窗口：片中残留是左端最外侧的几段线
      const lx = Math.min(C.nodes[a].x, C.nodes[b].x);
      if (lx > cut) continue;
      edges.push({ a, b, alpha });
    }
  }
  return { frame, frames, alpha, cut, minX, maxX, span, edges, count: edges.length };
}

/**
 * 1078792665980915714 f0575→f0592 的另一半：转绿不是「一条空间线扫过去把边切成两半」，而是**逐条点亮**
 * —— 每一帧有一批整条边由白变绿，边界落在两条边之间，从不把一条边画成半白半绿。
 * r415 的窗口档（`carpetResidue`）边界是空间线，会切边，所以只能算「渐变」；本档按整条边分批。
 *
 * 口径（不猜原作规则，只复刻片内读到的两件事）：
 *   ① 方向：右→左（f0575 右半已绿、左端整段仍白；f0592 左端只剩几段淡白）；
 *   ② 每帧点亮一批整边，第 0 帧就已亮最靠右的一批（片中开局不是全白），末帧必须全亮。
 * `order` 按边的**靠右端点**（min x 的上端，即更靠右那端）降序排，同值按 key 字典序定序以保证确定性。
 */
export function carpetSweep(C, { frame = 0, frames = 8, from = 'right' } = {}) {
  if (!C || !Array.isArray(C.nodes) || !C.steps || !Array.isArray(C.steps.tri)) throw new RangeError('invalid campaign for sweep');
  if (!Number.isInteger(frame) || frame < 0 || !Number.isInteger(frames) || frames < 1 || frame > frames) throw new RangeError('frame must be an integer in 0..frames');
  if (from !== 'right' && from !== 'left') throw new RangeError("from must be 'right' or 'left'");
  const xs = C.nodes.map((p) => p.x), minX = Math.min(...xs), maxX = Math.max(...xs), span = Math.max(maxX - minX, 1e-9);
  const keyOf = (a, b) => Math.min(a, b) + ':' + Math.max(a, b);
  const order = C.steps.tri
    .map(([a, b]) => ({ key: keyOf(a, b), x: Math.max(C.nodes[a].x, C.nodes[b].x), lx: Math.min(C.nodes[a].x, C.nodes[b].x) }))
    .sort((p, q) => (from === 'right' ? q.x - p.x : p.x - q.x) || (p.key < q.key ? -1 : p.key > q.key ? 1 : 0));
  const total = order.length;
  const per = total / (frames + 1);
  const litCount = Math.min(total, Math.round(per * (frame + 1)));
  const lit = order.slice(0, litCount), unlit = order.slice(litCount);
  // 前沿：还没点亮的那一侧，「最靠近前沿」的边所在位置（右→左时前沿向左移，左→右时向右移）
  const front = unlit.length
    ? (from === 'right' ? Math.max(...unlit.map((e) => e.x)) : Math.min(...unlit.map((e) => e.lx)))
    : (from === 'right' ? minX : maxX);
  const litNodes = new Set();
  for (const e of lit) for (const n of e.key.split(':').map(Number)) litNodes.add(n);
  return {
    frame, frames, from, total, litCount, unlitCount: total - litCount,
    lit: lit.map((e) => e.key), unlit: unlit.map((e) => e.key),
    batch: Math.max(1, Math.round(per)), front, boundaryX: front, minX, maxX, span,
    litNodes: [...litNodes].sort((a, b) => a - b),
    done: litCount === total,
  };
}

/**
 * 1078792665980915714 f0580（原尺寸 580×400）：绿毯剩下的**灰白块不是一条从左往右的窄条**，
 * 而是**连片的多边形块**，而且两端都已经绿、白块是**夹在中间的一块块孤岛**
 * （上图 f0580：x≈370–620 一段白，左右两侧都已绿；下图还有两处白块）。
 * r416 的 `carpetSweep` 只有「一个空间前沿」——前沿只能从一端推进，永远做不出「中间留孤岛」。
 *
 * 本档按**块**推进（不猜原作顺序，只复刻片内读到的形状）：
 *   ① 候选边按靠右端点 x 分成 `bands` 个**连片块**（每块内的边在 x 上相邻，画出来就是一段多边形）；
 *   ② 块序默认 `outsideIn`：从两端往里点亮 ⇒ 中段最后亮，中途必然留下**夹在中间的孤岛**；
 *      传 `order:'right'` 退回「从右端往里」的单向前沿（对照用）。
 */
export function carpetBlocks(C, { bands = 6 } = {}) {
  if (!C || !Array.isArray(C.nodes) || !C.steps || !Array.isArray(C.steps.tri)) throw new RangeError('invalid campaign for blocks');
  if (!Number.isInteger(bands) || bands < 1 || bands > 24) throw new RangeError('bands must be an integer in 1..24');
  const keyOf = (a, b) => Math.min(a, b) + ':' + Math.max(a, b);
  // 按**边中点**排序再等分（按 max-x 排会让块在 x 上互相穿插 —— r417 实测块 1 覆盖 −2.94..−0.35、
  // 块 2 覆盖 −1.89..0.53，「左边整块在右块左边」就不成立了，孤岛判据会假 0）
  const rows = C.steps.tri
    .map(([a, b]) => {
      const x0 = Math.min(C.nodes[a].x, C.nodes[b].x), x1 = Math.max(C.nodes[a].x, C.nodes[b].x);
      return { key: keyOf(a, b), x: x1, mx: (x0 + x1) / 2, lx: x0, x0 };
    })
    .sort((p, q) => p.mx - q.mx || (p.key < q.key ? -1 : p.key > q.key ? 1 : 0));
  const k = Math.min(bands, Math.max(1, rows.length));
  const out = Array.from({ length: k }, () => ({ edges: [], x0: Infinity, x1: -Infinity }));
  rows.forEach((e, i) => {
    const b = Math.min(k - 1, Math.floor((i * k) / rows.length));
    out[b].edges.push(e.key);
    out[b].x0 = Math.min(out[b].x0, e.x0); out[b].x1 = Math.max(out[b].x1, e.x);
  });
  const list = out.filter((b) => b.edges.length);
  const mid = (list[0].x0 + list[list.length - 1].x1) / 2;
  // 块按中点序排（left→right），`central` 用块中点离画面中轴多远
  list.forEach((b) => { b.cx = (b.x0 + b.x1) / 2; b.central = Math.abs(b.cx - mid); });
  const seen = new Set();
  for (const b of list) for (const e of b.edges) { if (seen.has(e)) throw new Error('edge in two blocks: ' + e); seen.add(e); }
  return { bands: list.length, total: rows.length, list, mid };
}

export function carpetBlockSweep(C, { frame = 0, frames = 8, bands = 6, order = 'outsideIn' } = {}) {
  if (!Number.isInteger(frame) || frame < 0 || !Number.isInteger(frames) || frames < 1 || frame > frames) throw new RangeError('frame must be an integer in 0..frames');
  if (order !== 'outsideIn' && order !== 'right') throw new RangeError("order must be 'outsideIn' or 'right'");
  const B = carpetBlocks(C, { bands });
  // 块序：outsideIn = 离中轴远的先亮（保证中途有夹在中间的孤岛）；right = 靠右的先亮
  const rank = new Map(B.list.map((b) => [b, order === 'outsideIn' ? -b.central : -b.cx]));
  const seq = [...B.list].sort((p, q) => (rank.get(p) - rank.get(q)) || (p.x0 - q.x0));
  const per = seq.length / (frames + 1);
  const litBands = Math.min(seq.length, Math.round(per * (frame + 1)));
  const lit = seq.slice(0, litBands), unlit = seq.slice(litBands);
  const litEdges = lit.flatMap((b) => b.edges), unlitEdges = unlit.flatMap((b) => b.edges);
  const litSet = new Set(litEdges);
  // 孤岛：还没亮的块，**块序上左右两侧都已有亮块**（块已按中点从左到右排，故序号即左右）
  const idxOf = new Map(B.list.map((b, i) => [b, i]));   // 空间序号（左→右），不是扫描序号
  const litIdx = lit.map((b) => idxOf.get(b));
  const islands = unlit.filter((b) => { const i = idxOf.get(b); return litIdx.some((j) => j < i) && litIdx.some((j) => j > i); });
  const litNodes = new Set();
  for (const e of litEdges) for (const n of e.split(':').map(Number)) litNodes.add(n);
  return {
    frame, frames, order, bands: B.bands, total: B.total,
    litCount: litEdges.length, unlitCount: unlitEdges.length,
    lit: litEdges, unlit: unlitEdges,
    litBands: lit.map((b) => ({ x0: b.x0, x1: b.x1, n: b.edges.length })),
    unlitBands: unlit.map((b) => ({ x0: b.x0, x1: b.x1, n: b.edges.length })),
    islands: islands.map((b) => ({ x0: b.x0, x1: b.x1, n: b.edges.length })),
    litNodes: [...litNodes].sort((a, b) => a - b),
    closed: litSet.size + new Set(unlitEdges).size === B.total,
    done: unlit.length === 0,
  };
}

/**
 * 岛屿快照：岛的形状画进 64² 小图（这里用几个圆 + 噪声边），放大显示时用"阈值 + 窄过渡"把模糊边收脆，
 * 再描一圈边 —— 小图存得少，放大后边缘依然干净（911913981731885056 "crisping them back up"）。
 * 返回一个 canvas（size × size）。
 */
export function islandSnapshot(seed, size = 96) {
  const rng = makeRng(seed * 31 + 7);
  const S = 64;
  const small = document.createElement('canvas'); small.width = small.height = S;
  const g = small.getContext('2d');
  g.filter = 'blur(2.5px)';
  g.fillStyle = '#fff';
  const blobs = 3 + ((rng() * 4) | 0);
  for (let i = 0; i < blobs; i++) {
    const x = S / 2 + (rng() - 0.5) * 22, y = S / 2 + (rng() - 0.5) * 22, r = 8 + rng() * 10;
    g.beginPath(); g.roundRect ? g.roundRect(x - r, y - r, r * 2, r * 2, r * 0.45) : g.arc(x, y, r, 0, 7); g.fill();
  }
  // 放大 + 收脆
  const big = document.createElement('canvas'); big.width = big.height = size;
  const b = big.getContext('2d');
  b.imageSmoothingEnabled = true;
  b.drawImage(small, 0, 0, size, size);
  const img = b.getImageData(0, 0, size, size), d = img.data;
  const out = b.createImageData(size, size), o = out.data;
  const a = (x, y) => d[((Math.max(0, Math.min(size - 1, y)) * size + Math.max(0, Math.min(size - 1, x))) * 4) + 3] / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = a(x, y);
    const k = (y * size + x) * 4;
    const land = smooth(0.46, 0.54, v);            // 阈值收脆
    const rim = smooth(0.30, 0.36, v) - land;       // 外圈白边（浪）
    const cliff = smooth(0.54, 0.62, v) - smooth(0.70, 0.78, v);   // 崖边一圈深色
    const top = 236 - cliff * 120;
    o[k] = top; o[k + 1] = top; o[k + 2] = top - 4;
    o[k + 3] = Math.max(land, rim * 0.9) * 255;
    if (rim > land) { o[k] = o[k + 1] = o[k + 2] = 250; }
  }
  b.putImageData(out, 0, 0);
  return big;
}
function smooth(e0, e1, x) { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
