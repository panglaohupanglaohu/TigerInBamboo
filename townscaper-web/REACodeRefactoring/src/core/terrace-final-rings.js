/**
 * terrace-final-rings.js — r57 · REACode src/islandpasses.js 缺口「完整环追踪 + 最终倒角一致性」收口。
 *
 * 1669315384619540487（islandpasses 同帖）：等高线 pass / 线框 pass / 最终渲染是同一套格边——
 *   原版 traceRings 把量化台阶边串成闭合环，interpContour 是对照用的插值版（切角，更短）。
 * R 已有：core/terrace-edges.js traceTerraceRings（每层闭合环，只有 xz 顶点）、finalSegments（逐段放到网格边沿）。
 * 缺的一环：**整条环**放到最终网格上仍闭合、且每条环边都是网格里真实画出来的一条边。这里补上：
 *   finalRings    每层 k 的闭合环逐顶点放到 [shape.at(p, k), k·L]——这正是 terrain/terrainmesh.js
 *                 第 k 层崖壁四边形的上沿顶点（P(a, k, k·L)），环顶层 = 顶面扇形外沿。所以同一顶点在环里只有一个 3D 点，
 *                 环在 3D 里首尾相接；soft tops（terrain/soft-tops.js）改过角高的边网格里没有这条水平边，
 *                 环在那里断开成开链（softBreaks），而不是假装闭合。
 *   meshEdgeIndex 把 world.terrainSurface（buildTerrain 时 world.terrainCollide = true 记录）的崖壁四边形水平边
 *                 与顶面扇形外沿做成边索引，用来逐边核对「环边 = 网格边」。
 * 纯函数，只读 World；不 import three。
 */
import { terraceEdges } from './terrace-edges.js';

const pkey = (p) => (p.id === undefined ? `${p.x},${p.z}` : String(p.id));
const r9 = (v) => Math.round(v * 1e7) / 1e7;
const vkey = (v) => `${r9(v[0])},${r9(v[1])},${r9(v[2])}`;
const ekey = (a, b) => { const x = vkey(a), y = vkey(b); return x < y ? x + '|' + y : y + '|' + x; };

/**
 * 每层闭合环（带每条边的来源台阶 {cell, edge}），并放到最终网格。
 * opts.at(p, slice) → [x, z]：与 buildTerrain 同一个 shape.at；L：层高；soft：softCorners(world,{L}) 或 null。
 * 返回 { levels: [{level, rings:[{level, closed, edges:[{s, a, b}], points3, chains}]}], rings, closed, closed3, softBreaks, segments }。
 *   closed：xz 拓扑上闭合；closed3：3D 首尾相接且相邻边共用同一 3D 顶点；chains：被 soft 边切开后的 3D 开链。
 */
export function finalRings(world, { at = (p) => [p.x, p.z], L = 1, soft = null, edges = terraceEdges(world) } = {}) {
  let maxLevel = 0; for (const s of edges.steps) maxLevel = Math.max(maxLevel, s.level);
  const P3 = (p, k) => { const [x, z] = at(p, k); return [x, k * L, z]; };
  const softEdge = (s) => !!soft && (soft.has(s.cell, s.a.id) || soft.has(s.cell, s.b.id) || (() => { const o = world.cells[s.cell].edgeNeighbors[s.edge]; return o >= 0 && (soft.has(o, s.a.id) || soft.has(o, s.b.id)); })());
  const levels = [];
  let rings = 0, closed = 0, closed3 = 0, softBreaks = 0, segments = 0;
  for (let k = 1; k <= maxLevel; k++) {
    const segs = edges.steps.filter((s) => s.level >= k && s.otherLevel < k), at2 = new Map(), used = new Uint8Array(segs.length), list = [];
    segs.forEach((s, i) => { for (const p of [s.a, s.b]) { const q = pkey(p); if (!at2.has(q)) at2.set(q, []); at2.get(q).push(i); } });
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      const start = pkey(segs[i].a), chain = [{ s: segs[i], from: segs[i].a, to: segs[i].b }];
      let cur = pkey(segs[i].b); used[i] = 1;
      while (cur !== start) {
        const j = at2.get(cur).find((x) => !used[x]); if (j === undefined) break;
        used[j] = 1; const s = segs[j], fwd = pkey(s.a) === cur;
        chain.push({ s, from: fwd ? s.a : s.b, to: fwd ? s.b : s.a }); cur = pkey(fwd ? s.b : s.a);
      }
      const isClosed = cur === start;
      const E = chain.map(({ s, from, to }) => ({ s, soft: softEdge(s), hollow: !!world.isRock && !world.isRock(world.cells[s.cell], k), a: P3(from, k), b: P3(to, k) }));
      // 3D 连续：相邻环边共用同一个 3D 顶点；闭合环最后一条的终点 = 第一条的起点
      let cont = true;
      for (let j = 0; j + 1 < E.length; j++) if (vkey(E[j].b) !== vkey(E[j + 1].a)) cont = false;
      const c3 = isClosed && cont && vkey(E[E.length - 1].b) === vkey(E[0].a) && !E.some((e) => e.soft);
      // soft 边：网格里那里没有水平边（被角高拉成斜坡），在那里断开
      const chains = []; let curChain = null;
      for (const e of E) { if (e.soft) { softBreaks++; curChain = null; continue; } if (!curChain) { curChain = [e.a]; chains.push(curChain); } curChain.push(e.b); }
      if (isClosed && chains.length > 1 && !E[0].soft && !E[E.length - 1].soft) { const first = chains.shift(); chains[chains.length - 1].push(...first.slice(1)); }
      const points3 = [E[0].a, ...E.map((e) => e.b)];
      list.push({ level: k, closed: isClosed, closed3: c3, edges: E, points3, chains });
      rings++; segments += E.length; if (isClosed) closed++; if (c3) closed3++;
    }
    levels.push({ level: k, segments: segs.length, rings: list });
  }
  return { version: world.version, levels, rings, closed, closed3, softBreaks, segments };
}

/** world.terrainSurface（buildTerrain + world.terrainCollide）→ 网格水平边索引：崖壁四边形上下沿 + 顶面扇形外沿。 */
export function meshEdgeIndex(surface) {
  if (!surface?.walls || !surface?.tops) throw new TypeError('需要 world.terrainSurface（buildTerrain 前设 world.terrainCollide = true）');
  const set = new Set();
  for (const w of surface.walls) { const q = w.q; set.add(ekey(q[0], q[1])); set.add(ekey(q[3], q[2])); }
  for (const t of surface.tops) set.add(ekey(t.t[1], t.t[2]));
  return { has: (a, b) => set.has(ekey(a, b)), size: set.size };
}

/**
 * 逐环边核对：每条非 soft、非 hollow 环边都是网格里画出来的一条水平边。
 * hollow = 该层在本格不是岩石（洞穴 / 拱 / 被挖空的层，terrainmesh 第 154 行 !isRock 不出崖壁）——环在拓扑上照样经过，
 * 但网格那一层没有墙沿可对，单独计数而不算缺失。返回 { checked, matched, hollow, missing:[{level, cell, edge}] }。
 */
export function auditFinalRings(fr, index, { skip = () => false } = {}) {
  let checked = 0, matched = 0, hollow = 0; const missing = [];
  for (const lv of fr.levels) for (const r of lv.rings) for (const e of r.edges) {
    if (e.soft || skip(e.s, r.level)) continue;
    if (e.hollow) { hollow++; continue; }
    checked++;
    if (index.has(e.a, e.b)) matched++; else missing.push({ level: r.level, cell: e.s.cell, edge: e.s.edge });
  }
  return { checked, matched, hollow, missing };
}
