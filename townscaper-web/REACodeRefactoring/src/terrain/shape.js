import {fitShore} from './parisSite.js';
/**
 * shape.js — 地形的"形"：把方方正正的体素轮廓变成自然的崖壁和海岸。
 *
 * 依据（原文）：
 *   1670720537662836736 "I smooth my mesh according to an edge type hierarchy. Black is hard,
 *     red is game-tile-border and blue is material-border. Verts only get to pull at equal or
 *     lower order verts, and only along the appropriate edges"
 *   1670725072540106755 no- / dumb- / hierarchical smoothing：层级平滑"preserve the intent of
 *     the input-tiles while smoothing out the jankyness from the weird underlying grid"
 *     （原片依次切换三种模式；代码切面崖顶/崖脚等级为本地近似，非原作全部mesh边类型）
 *   1579478470098243584 "radical cage deformation on the cells" —— 崖壁收分、扭动，不再是直柱
 *
 * 做法：
 *   一个"切面" s = 高度 s·L 处的水平面。每个网格顶点在每个切面上有自己的 (x, z)。
 *   崖壁第 lv 段从切面 lv-1 连到切面 lv；台地顶在切面 top；所以只要大家都用 at(p, s)，网格就是闭合的。
 *
 *   每个切面上给边和顶点分级（数字大 = 级别高 = 更"硬"）：
 *     3 钉住：六边形外圈、房子占的格（建筑是预制 tile，不许动）、轮廓分叉点
 *     2 崖顶线：R_s 的轮廓（R_s = 第 s 层是实心的格子）
 *     1 崖脚线：R_{s+1} 的轮廓（上一段崖壁的脚）
 *     0 内部
 *   顶点只被"同级或更高级"的邻居拉，而且只沿同级的边拉：
 *     轮廓点只沿轮廓走（圆滑成曲线，但不会被内部点拖走），内部点跟着所有邻居走（吸收位移）。
 *   用 Taubin（λ / μ 交替）代替普通拉普拉斯，海岸不会越平滑越缩。
 *
 *   之后做"笼形变形"：轮廓点沿外法线 ——
 *     高处的崖顶略向内收（崖壁下宽上窄），再加一点随高度缓慢变化的噪声（崖壁扭动）。
 *   位移有上限，并对每切面格子面积/边长/三角扇朝向做回退约束；不保证所有3D侧壁互不相交。
 */

import { fbm } from '../core/noise.js';
import {guardDeformation} from '../core/deformation-guard.js';

const DEFAULTS = {
  passes: 10,        // Taubin 对数
  lambda: 0.55,
  mu: -0.58,
  interior: 0.45,    // 内部点每遍向邻居平均移动的比例
  interiorPasses: 4,
  taper: 0.075,      // 每往上一层，崖顶向内收多少（2026-11-29：0.055→0.075，崖顶内收要看得出来）
  taperMax: 0.24,    // 0.16→0.24：高崖收分能累计到明显下宽上窄；仍在 maxShift 0.24 上限内
  topRelief: 0.5,    // 顶部一层"面向内缩小的小一些"：顶点最高的崖顶切面 taper 回退一半，顶面不会被收得只剩尖
  wobble: 0.11,      // 径向笼形变形噪声幅度（0.09→0.11：崖壁随高度鼓凹 S 形）
  twist: 0.12,       // 切向噪声幅度：轮廓点沿轮廓方向扭，崖壁棱线随高度斜走（1579478470098243584 线框的斜棱）
  footBulge: 0.10,   // 崖脚线向外鼓出的量：每层台肩底部外凸、顶部内收 → 一段段外凸"圆肩"剖面（1579478470098243584 平滑档）
  topSpline: true,   // 顶沿 B 样条重采样：每切面 R_s 轮廓转 cubic B 样条（J=(u+4v+w)/6、边中点 M），多边形折角消失
  guardCells: true,
  minAreaRatio: .3,
  minEdgeRatio: .35,
  minFanRatio: .2,
  maxShift: 0.24,    // 总位移上限
  contourAreaFloor: 0.55,  // 简单闭环轮廓每切面的面积下限（占平滑前面积的比例，见 4c）
};

const adjacencyCache = new WeakMap();

/**
 * 网格顶点邻接 + 边编号（按网格缓存）：
 *   nbr[v] = 相邻顶点，eid[v] = 对应的边号，cellEdge[c*4+i] = 格子 c 第 i 条边的边号
 */
function adjacency(grid) {
  let adj = adjacencyCache.get(grid);
  if (adj) return adj;
  const n = grid.verts.length;
  const maps = Array.from({ length: n }, () => new Map());
  // 每格的边在 cellEdge 里的起点（格子可以是三角形或四边形）
  const off = new Int32Array(grid.cells.length + 1);
  for (const c of grid.cells) off[c.id + 1] = off[c.id] + c.n;
  const cellEdge = new Int32Array(off[grid.cells.length]);
  let E = 0;
  for (const c of grid.cells) {
    for (let i = 0; i < c.n; i++) {
      const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
      let e = maps[a].get(b);
      if (e === undefined) { e = E++; maps[a].set(b, e); maps[b].set(a, e); }
      cellEdge[off[c.id] + i] = e;
    }
  }
  const BX = new Float32Array(n), BZ = new Float32Array(n);
  for (let v = 0; v < n; v++) { BX[v] = grid.verts[v].x; BZ[v] = grid.verts[v].z; }
  adj = {
    E, cellEdge, off, BX, BZ,
    nbr: maps.map((m) => Int32Array.from(m.keys())),
    eid: maps.map((m) => Int32Array.from(m.values())),
  };
  adjacencyCache.set(grid, adj);
  return adj;
}

/**
 * @param {import('../core/world.js').World} world
 * @returns {{ at(p:{id:number,x:number,z:number}, s:number): number[], slices:number, order(vid:number, s:number):number, ms:number, enabled:boolean }}
 */
const lastResult = new WeakMap();   // world → { key, api }：体素没变就直接复用（例如只刷了颜色）

export function shapeTerrain(world, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const t0 = performance.now();
  const grid = world.grid;
  const verts = grid.verts;
  const n = verts.length;
  const { E, cellEdge, off, nbr, eid, BX, BZ } = adjacency(grid);
  // 1670720537662836736: "Black is hard ... only along the appropriate edges".
  // Explicit hard grid-edge endpoints stay at original coordinates on all slices.
  // This is not a classification of original module/material triangle-mesh edges.
  // 1670725072540106755 "no-, dumb- and hierarchical smoothing": the clip's three panels as one switch.
  const mode = opts.mode ?? 'hierarchical';
  if (!['hierarchical', 'dumb', 'none'].includes(mode)) throw new RangeError('mode must be hierarchical, dumb or none');
  // "blue is material-border": optional third edge class below the cliff lines. 'river' derives it
  // from World.river on equal-ground top surfaces; an array gives explicit vertex-ID pairs.
  const materials = opts.materials ?? null;
  if (materials !== null && materials !== 'river' && !Array.isArray(materials)) throw new TypeError("materials must be null, 'river' or vertex ID pairs");
  const hardEdges = opts.hardEdges ?? [];
  if (!Array.isArray(hardEdges)) throw new TypeError('hardEdges must be vertex ID pairs');
  const explicitHard = new Set();
  for (const pair of hardEdges) {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(id => Number.isInteger(id) && id >= 0 && id < n) ||
        !nbr[pair[0]].includes(pair[1])) throw new RangeError('hardEdges must reference adjacent vertices');
    explicitHard.add(pair[0]); explicitHard.add(pair[1]);
  }

  // 网格松弛会改变顶点位置，即使体素位图不变也要重建
  let h = 2166136261 >>> 0;
  for (let i = 0; i < world.solid.length; i++) h = Math.imul(h ^ (world.solid[i] * 65536 + world.rock[i]), 16777619) >>> 0;
  const key = h + '|' + !!world.parisSite + '|' + world.grid.relaxation?.strength + '|' + !!world.relaxedLand + '|' + JSON.stringify(opts);
  const last = lastResult.get(world);
  if (last && last.key === key) { last.api.ms = +(performance.now() - t0).toFixed(1); return last.api; }

  let maxTop = 0;
  for (const c of grid.cells) maxTop = Math.max(maxTop, world.top(c));
  const S = maxTop + 1;                       // 切面 0..maxTop
  const X = new Float32Array(n * S), Z = new Float32Array(n * S);
  const ORD = new Uint8Array(n * S), MAT = new Uint8Array(n * S);
  const OUTX = new Float32Array(n * S), OUTZ = new Float32Array(n * S);   // 顶点级外法线（顶面 taper 回退用）
  const EMX = new Float32Array(E * S), EMZ = new Float32Array(E * S);     // 顶沿 B 样条边中点（NaN = 该边不弯）
  const explicitMat = new Map();
  if (Array.isArray(materials)) for (const pair of materials) {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(id => Number.isInteger(id) && id >= 0 && id < n) || !nbr[pair[0]].includes(pair[1])) throw new RangeError('materials must reference adjacent vertices');
    const e = eid[pair[0]][nbr[pair[0]].indexOf(pair[1])]; explicitMat.set(e, true);
  }
  for (let s = 0; s < S; s++) { X.set(BX, s * n); Z.set(BZ, s * n); }
  EMX.fill(NaN); EMZ.fill(NaN);

  const api = {
    slices: S,
    continuous: true,
    explicitHardVertices: [...explicitHard].sort((a,b)=>a-b),
    guard: {slices:[],guardedSlices:0,minBlend:1},
    // 4c 读数：简单闭环条数 / 被面积下限放回的条数 / 放回前最小面积比（1 = 没收缩）
    contourFloor: {loops:0, restored:0, minRatio:1, floor:o.contourAreaFloor},
    enabled: opts.enabled !== false,
    // 1579478470098243584: "cage deformation on the cells".
    // Local continuous corner sampler between existing slice handles; this does
    // not interpolate the interior of a twisted wall or provide a collision SDF.
    // 层间用 Catmull-Rom（整数切面仍精确穿过）：崖壁细分采样后，收分/扭动在垂直方向
    // 是连续 S 曲线而不是逐层直线（SGC 讲座平滑档的圆石状崖柱剪影）。
    at(p, s) {
      if (!Number.isFinite(s)) throw new RangeError('Invalid cage slice');
      if (!api.enabled) return [p.x, p.z];
      if (!Number.isInteger(p.id) || p.id < 0 || p.id >= n) throw new RangeError('Invalid cage vertex');
      s = Math.max(0, Math.min(S - 1, s));
      const lo=Math.floor(s), hi=Math.ceil(s), t=s-lo;
      const i0=Math.max(0,lo-1)*n+p.id, i1=lo*n+p.id, i2=hi*n+p.id, i3=Math.min(S-1,hi+1)*n+p.id;
      const t2=t*t, t3=t2*t;
      const cr=(a,b,c,d)=>0.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);
      return [cr(X[i0],X[i1],X[i2],X[i3]), cr(Z[i0],Z[i1],Z[i2],Z[i3])];
    },
    // Conservative diagnostic rank over the bracketing planes.
    order(vid, s) {
      if (!Number.isInteger(vid) || vid < 0 || vid >= n || !Number.isFinite(s)) throw new RangeError('Invalid cage order query');
      s=Math.max(0,Math.min(S-1,s));
      return Math.max(ORD[Math.floor(s)*n+vid],ORD[Math.ceil(s)*n+vid]);
    },
    /** Edge-hierarchy class of a vertex on an integer slice: pinned > cliff-top > cliff-foot > material > free. */
    rank(vid, s) {
      if (!Number.isInteger(vid) || vid < 0 || vid >= n || !Number.isInteger(s) || s < 0 || s >= S) throw new RangeError('Invalid rank query');
      const o = ORD[s*n+vid];
      return o === 3 ? 'pinned' : o === 2 ? 'cliff-top' : o === 1 ? 'cliff-foot' : MAT[s*n+vid] ? 'material' : 'free';
    },
    // 顶沿 B 样条弯边中点：边 (a,b) 在整数切面 s 上的 M，没有 = 该边此切面不弯。
    edgeMid(aId, bId, s) {
      if (!Number.isInteger(s)) throw new RangeError('edgeMid needs an integer slice');
      const qi = nbr[aId].indexOf(bId);
      if (qi < 0) return null;
      const e = eid[aId][qi], mx = EMX[e * S + s];
      return Number.isFinite(mx) ? [mx, EMZ[e * S + s]] : null;
    },
    // 边 (a,b) 在切面 s（可小数）上参数 t∈[0,1] 的位置：弯边走 J(a)→M→J(b)，直边线性。
    // J 已烘进 X/Z，端点永远等于 at()，和顶面/墙/亮边共用同一条曲线。
    edgeAt(aId, bId, s, t) {
      s = Math.max(0, Math.min(S - 1, s));
      if (!Number.isInteger(s)) {
        const s0 = Math.floor(s), f = s - s0;
        const p0 = api.edgeAt(aId, bId, s0, t), p1 = api.edgeAt(aId, bId, s0 + 1, t);
        return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
      }
      const base = s * n;
      const ax = X[base + aId], az = Z[base + aId], bx = X[base + bId], bz = Z[base + bId];
      const qi = nbr[aId].indexOf(bId), mx = qi >= 0 ? EMX[eid[aId][qi] * S + s] : NaN;
      if (!Number.isFinite(mx)) return [ax + (bx - ax) * t, az + (bz - az) * t];
      const mz = EMZ[eid[aId][qi] * S + s];
      if (t < 0.5) { const u = t * 2; return [ax + (mx - ax) * u, az + (mz - az) * u]; }
      const u = (t - 0.5) * 2; return [mx + (bx - mx) * u, mz + (bz - mz) * u];
    },
    mode,
    ms: 0,
  };
  if (!api.enabled) { lastResult.set(world, { key, api }); return api; }

  // 钉住：外圈格子、有建筑体素的格子（房子是预制 tile，不许动）
  const pinned = new Uint8Array(n);
  for (const id of explicitHard) pinned[id] = 1;
  for (const c of grid.cells) {
    const built = world.solid[c.id] & ~world.rock[c.id];          // 这一列里有建筑体素
    const rim = c.edgeNeighbors.some((e) => e < 0);                // 六边形外圈
    if (built || rim) for (const p of c.pts) pinned[p.id] = 1;
  }

  const solidAt = (c, lv) => c !== null && (lv <= 0 ? true : world.isSolid(c, lv));
  // 顶点最高的崖顶切面（"高处第一层"）：顶面少收在变形内部生效，guard/EM 都一致。
  const top2 = new Int16Array(n).fill(-1);
  if (o.topRelief > 0) {
    for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
      const nb = c.edgeNeighbors[i] >= 0 ? grid.cells[c.edgeNeighbors[i]] : null;
      for (let s = 1; s < S; s++) {
        if (!solidAt(c, s) || solidAt(nb, s)) continue;
        const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
        if (s > top2[a]) top2[a] = s; if (s > top2[b]) top2[b] = s;
      }
    }
  }
  const edgeOrd = new Uint8Array(E);
  const edgeA = new Int32Array(E), edgeB = new Int32Array(E);
  for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
    const e = cellEdge[off[c.id] + i]; edgeA[e] = c.pts[i].id; edgeB[e] = c.pts[(i + 1) % c.n].id;
  }
  // 只读诊断（r342）：边号 → 顶点对 / 格边 → 边号。查「EM 存在对面边的槽里」这类错位时，
  // 只看半径和方位角看不出来（正多边形上四条边中点半径相同），必须能对着边号看配对。
  api.edgeTable = { A: edgeA, B: edgeB, E, cellEdge, off };
  const ord = new Uint8Array(n);
  const mark = new Uint32Array(n);
  let stamp = 0;
  const outX = new Float32Array(n), outZ = new Float32Array(n);
  const bN = new Int32Array(n * 2), bDeg = new Uint8Array(n);         // R_s 边界邻接（顶沿 B 样条）
  const lpN = new Int32Array(n * 2), lpDeg = new Uint8Array(n), lpAll = new Uint8Array(n);
  const lpUsed = new Uint32Array(n), lpIds = new Int32Array(4096);    // 4c 简单闭环面积下限
  let lpStamp = 0;
  const jx = new Float32Array(n), jz = new Float32Array(n);

  for (let s = 0; s < S; s++) {
    const base = s * n;
    let splineSlice = false;      // 本切面是否跑了 4b（决定要不要在第 6 步后写 EM）
    edgeOrd.fill(0);
    ord.fill(0); outX.fill(0); outZ.fill(0);

    // 1. 边分级 + 轮廓外法线
    for (const c of grid.cells) {
      for (let i = 0; i < c.n; i++) {
        const nid = c.edgeNeighbors[i];
        const nb = nid >= 0 ? grid.cells[nid] : null;
        const a = c.pts[i], b = c.pts[(i + 1) % c.n];
        let k = 0;
        // 崖顶线：c 在 R_s 里、邻居不在
        if (s >= 1 && solidAt(c, s) && !solidAt(nb, s)) k = 2;
        // 崖脚线：c 在 R_{s+1} 里、邻居不在
        else if (solidAt(c, s + 1) && !solidAt(nb, s + 1)) k = 1;
        if (!k) continue;
        const e = cellEdge[off[c.id] + i];
        if (k > edgeOrd[e]) edgeOrd[e] = k;
        // 外法线（从 c 指向邻居）
        let nx = -(b.z - a.z), nz = b.x - a.x;
        if (nx * ((a.x + b.x) / 2 - c.cx) + nz * ((a.z + b.z) / 2 - c.cz) < 0) { nx = -nx; nz = -nz; }
        const l = Math.hypot(nx, nz) || 1;
        outX[a.id] += nx / l; outZ[a.id] += nz / l; outX[b.id] += nx / l; outZ[b.id] += nz / l;
      }
    }
    // 2. 顶点分级 = 相连边的最高级
    //    注：同级边 >2 条的"分叉点"不再钉死——混合网格上轮廓分叉极多，钉死=整片轮廓不平滑=锯齿；
    //    它们照常按自己的级别被同级/更高级邻居拉（1670720537662836736 层级平滑），
    //    拓扑安全交给第 6 步的格子回退护栏。只有显式硬点（外圈/房子/hardEdges）钉住。
    const deg = new Uint8Array(n);
    for (let e = 0; e < E; e++) {
      const k = edgeOrd[e];
      if (!k) continue;
      const a = edgeA[e], b = edgeB[e];
      if (k > ord[a]) { ord[a] = k; deg[a] = 1; } else if (k === ord[a]) deg[a]++;
      if (k > ord[b]) { ord[b] = k; deg[b] = 1; } else if (k === ord[b]) deg[b]++;
    }
    const curve = [];
    for (let v = 0; v < n; v++) {
      if (pinned[v]) ord[v] = 3;
      ORD[base + v] = ord[v];
      if (ord[v] === 1 || ord[v] === 2) curve.push(v);
    }
    // Material borders (ord 0 only: a cliff line always outranks a material line).
    const matCurve = [], matEdge = new Uint8Array(E);
    if (materials !== null) {
      for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
        const e = cellEdge[off[c.id] + i];
        if (explicitMat.has(e)) { if (s >= 1 && solidAt(c, s) && !solidAt(c, s + 1)) matEdge[e] = 1; continue; }
        if (materials !== 'river') continue;
        const nid = c.edgeNeighbors[i]; if (nid < 0) continue; const nb = grid.cells[nid];
        if (s >= 1 && world.ground(c) === s && world.ground(nb) === s && world.top(c) === s && world.top(nb) === s && world.river[c.id] !== world.river[nid]) matEdge[e] = 1;
      }
      const mdeg = new Uint8Array(n);
      for (let e = 0; e < E; e++) if (matEdge[e] && !edgeOrd[e]) { mdeg[edgeA[e]]++; mdeg[edgeB[e]]++; }
      for (let v = 0; v < n; v++) if (mdeg[v] && ord[v] === 0) { MAT[base + v] = 1; matCurve.push(v); }
    }
    if (mode === 'none') continue;   // panel 1: no smoothing at all
    if (!curve.length && !matCurve.length) continue;   // 这个切面没有轮廓（例如整片都是房子）

    // 3. 轮廓点 Taubin：只沿同级边、只被同级或更高级的邻居拉。
    //    不再要求"恰好 2 个同级邻居"：分叉点（≥3）和端点（1）同样平滑——
    //    它们向所有同级边邻居的质心移动；端点减一半劲，别把半岛尖吃掉。
    const cx = new Float32Array(curve.length), cz = new Float32Array(curve.length);
    // Panel 2 ("dumb"): every outline vertex is pulled by ALL its neighbours, ignoring edge classes.
    const dumbStep = (f) => {
      for (let j = 0; j < curve.length; j++) {
        const v = curve[j], nb = nbr[v]; let sx = 0, sz = 0;
        for (const u of nb) { sx += X[base + u]; sz += Z[base + u]; }
        cx[j] = X[base + v] + f * (sx / nb.length - X[base + v]); cz[j] = Z[base + v] + f * (sz / nb.length - Z[base + v]);
      }
      for (let j = 0; j < curve.length; j++) { X[base + curve[j]] = cx[j]; Z[base + curve[j]] = cz[j]; }
    };
    const curveStep = (f) => {
      for (let j = 0; j < curve.length; j++) {
        const v = curve[j], k = ord[v], nb = nbr[v], ed = eid[v];
        let sx = 0, sz = 0, m = 0;
        for (let q = 0; q < nb.length; q++) {
          if (edgeOrd[ed[q]] !== k || ord[nb[q]] < k) continue;
          sx += X[base + nb[q]]; sz += Z[base + nb[q]]; m++;
        }
        cx[j] = X[base + v]; cz[j] = Z[base + v];
        if (!m) continue;
        const g = m === 1 ? f * 0.5 : f;
        cx[j] += g * (sx / m - X[base + v]);
        cz[j] += g * (sz / m - Z[base + v]);
      }
      for (let j = 0; j < curve.length; j++) { X[base + curve[j]] = cx[j]; Z[base + curve[j]] = cz[j]; }
    };
    if (mode === 'dumb') for (let it = 0; it < o.passes; it++) { dumbStep(o.lambda); dumbStep(o.mu); }
    else for (let it = 0; it < o.passes; it++) { curveStep(o.lambda); curveStep(o.mu); }
    // Material line: Taubin along material edges only, pulled by material or harder vertices.
    if (matCurve.length) {
      const mp = new Int32Array(matCurve.length * 2).fill(-1);
      matCurve.forEach((v, j) => { let m = 0; const nb = nbr[v], ed = eid[v];
        for (let q = 0; q < nb.length; q++) { if (!matEdge[ed[q]] || (ord[nb[q]] === 0 && !MAT[base + nb[q]])) continue; if (m < 2) mp[j * 2 + m] = nb[q]; m++; }
        if (m !== 2 || pinned[v]) mp[j * 2] = -1; });
      const mx = new Float32Array(matCurve.length), mz = new Float32Array(matCurve.length);
      const matStep = (f) => {
        for (let j = 0; j < matCurve.length; j++) { const v = matCurve[j], u0 = mp[j * 2], u1 = mp[j * 2 + 1]; mx[j] = X[base + v]; mz[j] = Z[base + v]; if (u0 < 0) continue;
          mx[j] += f * ((X[base + u0] + X[base + u1]) * 0.5 - X[base + v]); mz[j] += f * ((Z[base + u0] + Z[base + u1]) * 0.5 - Z[base + v]); }
        for (let j = 0; j < matCurve.length; j++) { X[base + matCurve[j]] = mx[j]; Z[base + matCurve[j]] = mz[j]; }
      };
      for (let it = 0; it < o.passes; it++) { matStep(o.lambda); matStep(o.mu); }
    }

    // 4. 笼形变形（1579478470098243584 "radical cage deformation on the cells"）：
    //   崖顶线内收（下宽上窄）、崖脚线外鼓（台肩圆凸）、径向噪声鼓凹、切向噪声扭转。
    //   每条轮廓线只沿自己的外法线/切线动，不同级的线互不借用。
    for (const v of curve) {
      const k = ord[v];
      const l = Math.hypot(outX[v], outZ[v]);
      if (l < 1e-6) continue;
      const nx = outX[v] / l, nz = outZ[v] / l;
      const tx = -nz, tz = nx;                        // 轮廓切向（逆时针 90°）
      const p = verts[v];
      // 径向：崖顶内收 taper·s（顶点最高的崖顶切面回退 topRelief——"高处第一层面向内缩小的小一些"）；
      //      崖脚外鼓 footBulge（台阶底部凸出 → 圆肩剖面）
      const taperAmt = Math.min(o.taperMax, o.taper * s) * (s === top2[v] ? 1 - o.topRelief : 1);
      const radial = (k === 2 ? -taperAmt : o.footBulge)
        + (fbm(p.x * 0.55 + 3.1, p.z * 0.55 + s * 0.5, { octaves: 2, freq: 1.2, seed: 41 }) - 0.5) * 2 * o.wobble;
      // 切向：崖壁扭转 —— 随切面缓慢换相的噪声，竖棱随高度斜走
      const lean = (fbm(p.x * 0.4 + 17, p.z * 0.4 + s * 0.6, { octaves: 2, freq: 1.1, seed: 137 }) - 0.5) * 2 * o.twist;
      OUTX[base + v] = nx; OUTZ[base + v] = nz;
      X[base + v] += nx * radial + tx * lean;
      Z[base + v] += nz * radial + tz * lean;
    }

    // 4b. 顶沿 B 样条重采样（用户 2026-11-30）：本切面 R_s 轮廓转成 cubic B 样条折线。
    //    顶点接缝 J=(u+4v+w)/6 按体素边界唯一确定，共享顶点的格/墙/顶面算出来都一致；
    //    J 直接烘回 X/Z → at() 之后的一切（墙、顶、软坡、亮边、垂草）自动走弯曲线，不裂缝。
    //    弯边中点 M=(u+23a+23b+w)/48 存 EM，emission 沿 J→M→J 横分。分叉/端点（deg≠2）保持原样。
    if (o.topSpline && mode === 'hierarchical') {
      bN.fill(-1); bDeg.fill(0);
      for (let e = 0; e < E; e++) {
        if (edgeOrd[e] !== 2) continue;
        const a = edgeA[e], b = edgeB[e];
        if (bDeg[a] < 2) bN[a * 2 + bDeg[a]] = b; bDeg[a]++;
        if (bDeg[b] < 2) bN[b * 2 + bDeg[b]] = a; bDeg[b]++;
      }
      for (let v = 0; v < n; v++) {
        if (bDeg[v] !== 2 || ord[v] === 3) { jx[v] = NaN; continue; }
        const u = bN[v * 2], w2 = bN[v * 2 + 1];
        jx[v] = (X[base + u] + 4 * X[base + v] + X[base + w2]) / 6;
        jz[v] = (Z[base + u] + 4 * Z[base + v] + Z[base + w2]) / 6;
      }
      for (let v = 0; v < n; v++) if (jx[v] === jx[v]) { X[base + v] = jx[v]; Z[base + v] = jz[v]; }
      splineSlice = true;   // 本切面的 bN/bDeg 可用；EM 留到第 6 步之后统一写（见 4d）
    }

    // 4c. 简单闭环的截面下限（1671808851895627776 · r339 门禁红 `mixed slot blocked at level 3`）：
    //   层级 Taubin + 顶沿 B 样条对「每个顶点恰好 2 个同级轮廓邻居」的小闭环**没有下限** ——
    //   一根 1 格柱的 4 个角各被两个同类邻居拉向中心（方向就是指向质心），B 样条再把角点压到
    //   0.667 倍，面积一路塌到 15%：侧壁三角翻面（法线朝内、正面剔除后柱身是空的），柱被收成针。
    //   r339 读数：柱半边宽 0.285 → L2 0.10 / L3 0.045 / L4 0.087（片内 frame-0040 柱中段是满宽）。
    //   这里只对**简单闭环**（全部顶点 deg=2、无钉住点）按面积钳底：闭环面积不低于平滑前的
    //   contourAreaFloor 倍，按质心等比放回；翻面（有向面积变号）先镜像再放回。
    //   带分叉/凹口的大轮廓（岛缘、带半岛的崖线）不在此口径内，行为逐位不变。
    if (o.contourAreaFloor > 0 && curve.length) {
      const useSpline = o.topSpline && mode === 'hierarchical';
      for (const rank of [2, 1]) {
        lpDeg.fill(0); lpAll.fill(0);
        for (let e = 0; e < E; e++) {
          if (edgeOrd[e] !== rank) continue;
          const a = edgeA[e], b = edgeB[e];
          if (ord[a] !== rank || ord[b] !== rank) continue;
          if (lpDeg[a] < 2) lpN[a * 2 + lpDeg[a]] = b; lpDeg[a]++; lpAll[a]++;
          if (lpDeg[b] < 2) lpN[b * 2 + lpDeg[b]] = a; lpDeg[b]++; lpAll[b]++;
        }
        lpStamp++;
        for (const v0 of curve) {
          if (ord[v0] !== rank || lpAll[v0] !== 2 || pinned[v0] || lpUsed[v0] === lpStamp) continue;
          // 沿闭环走一圈（每个顶点恰好 2 个同级邻居 ⇒ 一定回到起点）
          let m = 0, prev = v0, cur = lpN[v0 * 2], ok = true;
          lpIds[m++] = v0;
          while (cur !== v0) {
            if (lpAll[cur] !== 2 || pinned[cur] || lpUsed[cur] === lpStamp || m >= lpIds.length) { ok = false; break; }
            lpIds[m++] = cur;
            const a = lpN[cur * 2], b = lpN[cur * 2 + 1];
            const nxt = a === prev ? b : a;
            prev = cur; cur = nxt;
          }
          if (!ok || m < 3) continue;
          for (let i = 0; i < m; i++) lpUsed[lpIds[i]] = lpStamp;
          // 有向面积（平滑前 / 平滑后）
          let a0 = 0, a1 = 0, cx = 0, cz = 0;
          for (let i = 0; i < m; i++) {
            const p = lpIds[i], q = lpIds[(i + 1) % m];
            a0 += BX[p] * BZ[q] - BX[q] * BZ[p];
            a1 += X[base + p] * Z[base + q] - X[base + q] * Z[base + p];
            cx += X[base + p]; cz += Z[base + p];
          }
          a0 *= 0.5; a1 *= 0.5; cx /= m; cz /= m;
          const abs0 = Math.abs(a0), abs1 = Math.abs(a1);
          if (abs0 < 1e-9) continue;
          const ratio = abs1 / abs0;
          api.contourFloor.loops++;
          if (ratio < api.contourFloor.minRatio) api.contourFloor.minRatio = +ratio.toFixed(4);
          if ((a1 < 0) !== (a0 < 0) || ratio < o.contourAreaFloor) {
            const flip = (a1 < 0) !== (a0 < 0);
            const k = Math.sqrt(o.contourAreaFloor * abs0 / Math.max(abs1, 1e-12));
            for (let i = 0; i < m; i++) {
              const p = lpIds[i];
              let dx = X[base + p] - cx, dz = Z[base + p] - cz;
              if (flip) { dx = -dx; dz = -dz; }
              X[base + p] = cx + dx * k; Z[base + p] = cz + dz * k;
            }
            // 顶沿 B 样条中点**不在这里重算**（r342）：第 6 步的 maxShift 钳制和 guardDeformation
            // 还会继续移动这批 J，早算一样是旧位置。统一在第 6 步之后写（见 4d）。
            api.contourFloor.restored++;
          }
        }
      }
    }

    // 5. 内部点：被所有邻居拉（吸收轮廓的位移，顺便抹掉网格的别扭）
    //    只处理轮廓附近 3 圈以内的内部点 —— 更远的点位移本来就是 0
    stamp++;
    const active = [];
    let frontier = curve.concat(matCurve);
    for (let ring = 0; ring < 3; ring++) {
      const next = [];
      for (const v of frontier) for (const u of nbr[v]) {
        if (mark[u] === stamp || ord[u] !== 0 || MAT[base + u]) continue;
        mark[u] = stamp; active.push(u); next.push(u);
      }
      frontier = next;
    }
    const ax = new Float32Array(active.length), az = new Float32Array(active.length);
    for (let it = 0; it < o.interiorPasses; it++) {
      for (let j = 0; j < active.length; j++) {
        const v = active[j];
        let sx = 0, sz = 0, m = 0;
        for (const u of nbr[v]) { sx += X[base + u] - BX[u]; sz += Z[base + u] - BZ[u]; m++; }
        // 只传递"位移"，不做纯拉普拉斯（否则内部网格会被抹平变形）
        ax[j] = BX[v] + (X[base + v] - BX[v]) * (1 - o.interior) + (sx / m) * o.interior;
        az[j] = BZ[v] + (Z[base + v] - BZ[v]) * (1 - o.interior) + (sz / m) * o.interior;
      }
      for (let j = 0; j < active.length; j++) { X[base + active[j]] = ax[j]; Z[base + active[j]] = az[j]; }
    }

    if(s<=1&&world.parisSite)fitShore(world,curve,pinned,X,Z,base,o.maxShift);
    // 6. 位移上限（只有轮廓点和它附近的点会动）
    for (const list of [curve, matCurve, active]) for (const v of list) {
      const dx = X[base + v] - BX[v], dz = Z[base + v] - BZ[v];
      const d = Math.hypot(dx, dz);
      if (d > o.maxShift) { X[base + v] = BX[v] + dx / d * o.maxShift; Z[base + v] = BZ[v] + dz / d * o.maxShift; }
    }
    // Pull each successive slice towards the rock interior. Every shared
    // vertex moves once, and the cell guard below still bounds deformation.
    if(world.relaxedLand && s>1){
      for(const v of curve){
        const ids=grid.vertexCells.get(v);
        if(!ids||ids.some(id=>world.topIsBuilt(grid.cells[id])))continue;
        let dx=0,dz=0,count=0;
        for(const id of ids){
          const c=grid.cells[id];
          if(world.ground(c)<s)continue;
          dx+=c.cx-BX[v];dz+=c.cz-BZ[v];count++;
        }
        if(!count||count===ids.length)continue;
        const t=Math.min(.63,(s-1)*.095)/count;
        X[base+v]+=dx*t;Z[base+v]+=dz*t;
      }
    }
    // A displacement bound alone cannot prevent tiny cells/overhangs collapsing.
    // Backtrack this shared slice, keeping all incident polygons stitched.
    if(o.guardCells){
      const occupied=grid.cells.filter(c=>solidAt(c,s)||solidAt(c,s+1));
      const report=guardDeformation(occupied,BX,BZ,X,Z,base,o);
      api.guard.slices.push({slice:s,...report});
      if(report.blend<1)api.guard.guardedSlices++;
      api.guard.minBlend=Math.min(api.guard.minBlend,report.blend);
    }

    // 4d. 弯边中点 EM = (J_u + 23·J_a + 23·J_b + J_w)/48 —— 必须在本切面**所有**位移定稿之后才写（r342）。
    //     r340/r341 的门禁红 `overhang-soffit` "mixed slot blocked at level 3" 就是这里错的：
    //     EM 原先在 4b 里就写死，而第 6 步 maxShift 钳制（line 513）与 guardDeformation 之后还会再移动 J，
    //     于是墙面拿到的是「J 是定稿值、M 还是钳制前的位置」→ 三角从 J 拉到旧 M 再拉到 J，跨过格心，
    //     近壁成了法线朝内的薄片（正面剔除后柱身是空的）；柱的 1 格宽特征上位移钳制天天触发，所以最明显。
    //     读数（tests/shape-edgeat-mid.mjs）：混合岛 9 个切面 241 条弯边，修前 112 条中点落在 A→B 弦外
    //     （最差 proj 偏离 0.605），修后 0 条。
    if (splineSlice) {
      for (let e = 0; e < E; e++) {
        if (edgeOrd[e] !== 2) continue;
        const a = edgeA[e], b = edgeB[e];
        if (bDeg[a] !== 2 || bDeg[b] !== 2) continue;
        const u = bN[a * 2] === b ? bN[a * 2 + 1] : bN[a * 2];
        const w2 = bN[b * 2] === a ? bN[b * 2 + 1] : bN[b * 2];
        EMX[e * S + s] = (X[base + u] + 23 * X[base + a] + 23 * X[base + b] + X[base + w2]) / 48;
        EMZ[e * S + s] = (Z[base + u] + 23 * Z[base + a] + 23 * Z[base + b] + Z[base + w2]) / 48;
      }
    }
  }

  api.ms = +(performance.now() - t0).toFixed(1);
  lastResult.set(world, { key, api });
  return api;
}

/** Clip-comparison numbers (REACode edgesmooth regularity / borderKink / areaDrift) on one slice of a
 * shapeTerrain result: regularity = mean |corner angle − regular angle| of the slice's solid cells;
 * kink(rank) = mean turning angle at simple-curve vertices of that rank (0 = dead straight);
 * areaDrift = relative change of the slice's solid area vs. the raw grid. */
export function smoothingMetrics(world, api, s) {
  if (!Number.isInteger(s) || s < 0 || s >= api.slices) throw new RangeError('Invalid slice');
  const grid = world.grid, P = (v) => api.at(v, s), solid = grid.cells.filter((c) => s === 0 || world.isSolid(c, s));
  let dev = 0, corners = 0, area = 0, raw = 0;
  for (const c of solid) {
    const pts = c.pts.map(P), ideal = 180 - 360 / c.n;
    for (let i = 0; i < c.n; i++) { const a = pts[(i + c.n - 1) % c.n], b = pts[i], d = pts[(i + 1) % c.n], ux = a[0] - b[0], uz = a[1] - b[1], vx = d[0] - b[0], vz = d[1] - b[1];
      dev += Math.abs(Math.acos(Math.max(-1, Math.min(1, (ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz))))) * 180 / Math.PI - ideal); corners++; }
    for (let i = 0; i < c.n; i++) { const p = pts[i], q = pts[(i + 1) % c.n], r0 = c.pts[i], r1 = c.pts[(i + 1) % c.n]; area += p[0] * q[1] - q[0] * p[1]; raw += r0.x * r1.z - r1.x * r0.z; }
  }
  // Outline vertices per rank, connected through same-rank neighbours (two of them = simple curve).
  const n = grid.verts.length, nb = Array.from({ length: n }, () => new Set());
  for (const c of grid.cells) for (let i = 0; i < c.n; i++) { const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id; nb[a].add(b); nb[b].add(a); }
  const kink = {};
  for (const rank of ['cliff-top', 'cliff-foot', 'material']) {
    let sum = 0, k = 0;
    for (let v = 0; v < n; v++) { if (api.rank(v, s) !== rank) continue; const ns = [...nb[v]].filter((u) => api.rank(u, s) === rank); if (ns.length !== 2) continue;
      const a = P(grid.verts[ns[0]]), b = P(grid.verts[v]), c = P(grid.verts[ns[1]]), t = Math.acos(Math.max(-1, Math.min(1, ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1])))));
      sum += t * 180 / Math.PI; k++; }
    kink[rank] = k ? sum / k : null;
  }
  return { slice: s, cells: solid.length, regularity: corners ? dev / corners : 0, kink, areaDrift: raw ? Math.abs(area - raw) / Math.abs(raw) : 0 };
}
