/**
 * halfedge-debug.js — 原版 REACode/src/halfedge.js 的调试口径半边结构 + scene.js 'voxels' 视图的数据部分（第 58 批 c3）。
 * 半边用原版口径单独建（buildHalfEdgeDebug：hes / from / to / face / loops / ringsOk / nonManifold），与 core/halfedge.js
 * （origin / dest / cell，会把顺时针格翻正、遇到同向重复边直接抛错）并存、互不影响。
 *
 * 1458921394855718917「I'm exploring the Half Edge data structure. Feels like a really lightweight, powerful and
 *   versatile way of representing topology.」
 * 1584623053061099520「You can kinda see the structure of my mesh system and mesh algoritms by how the yellow lines
 *   are rotating around the verts.」——绕顶点转一圈就是 he.twin.next；黄色风车（ringArrows）画的就是这个旋转顺序，
 *   twin 指错或环不闭合时风车会乱掉。
 * 1447494168448753667「a mix of triangular and square tiles (the squares are cut along each diagonal to create
 *   4 triangles though)」——把一部分四边形沿对角线切开，同一套半边结构仍闭合（mixedTopologyCheck）。
 *
 * 原版默认值照抄：ringArrows sample 90、radius 0.13（原版未用）、y 0.02、chevron 0.055（箭头翼 0.7×）；
 * boundaryLines y 0.03；mixedWire share 0.45、seed 7、y 0.02；splitToMixed 用 LCG 1664525 / 1013904223，一格一次随机，
 * 固定沿 p0–p2 对角线切（core/halfedge.js 的 splitQuads 多抽一次随机选对角线，分割结果不同，这里保留原版口径）。
 */

/** 原版 buildHalfEdge：半边按格角点顺序成环，twin 按无向端点对配对，pairUse > 2 计为非流形。 */
export function buildHalfEdgeDebug(cells) {
  const hes = [];
  const edgeKey = new Map();
  const pairUse = new Map();
  const outgoing = new Map();
  const polySizes = { 3: 0, 4: 0, more: 0 };
  for (const cell of cells) {
    const n = cell.pts.length;
    if (n === 3) polySizes[3]++;
    else if (n === 4) polySizes[4]++;
    else polySizes.more++;
    const base = hes.length;
    for (let i = 0; i < n; i++) {
      const from = cell.pts[i].id, to = cell.pts[(i + 1) % n].id, id = base + i;
      hes.push({ id, from, to, face: cell.id, next: base + ((i + 1) % n), prev: base + ((i + n - 1) % n), twin: -1 });
      let out = outgoing.get(from);
      if (!out) outgoing.set(from, (out = []));
      out.push(id);
      const k = from < to ? from + ':' + to : to + ':' + from;
      pairUse.set(k, (pairUse.get(k) || 0) + 1);
      const other = edgeKey.get(k);
      if (other === undefined) edgeKey.set(k, id);
      else if (hes[other].twin === -1) { hes[other].twin = id; hes[id].twin = other; }
    }
  }
  // 边界：没有 twin 的半边在岛沿；沿边界走 = 进面后遇内边就跨过去（「每条内边都左转」）
  const boundary = [];
  for (const he of hes) if (he.twin === -1) boundary.push(he.id);
  const loopOf = new Map();
  const loops = [];
  for (const start of boundary) {
    if (loopOf.has(start)) continue;
    const loop = [];
    let h = start, guard = 0;
    while (h !== undefined && guard++ < hes.length + 8) {
      loopOf.set(h, loops.length);
      loop.push(h);
      let e = hes[h].next, steps = 0;
      while (hes[e].twin !== -1 && steps++ < hes.length) e = hes[hes[e].twin].next;
      if (hes[e].twin !== -1) break;
      h = e;
      if (h === start) break;
    }
    loops.push(loop);
  }
  // 顶点环：rotate(he) = he.twin.next；岸边顶点的扇是条带，走到边界停下不算断
  let ringsOk = 0, ringsBroken = 0, boundaryVerts = 0;
  for (const [, out] of outgoing) {
    const start = out[0];
    let h = start, len = 0, closed = false, hitRim = false;
    while (h !== undefined && len <= out.length + 2) {
      const t = hes[h].twin;
      if (t === -1) { hitRim = true; break; }
      h = hes[t].next;
      len++;
      if (h === start) { closed = true; break; }
    }
    if (closed) ringsOk++;
    else if (hitRim) boundaryVerts++;
    else ringsBroken++;
  }
  const interiorEdges = (hes.length - boundary.length) / 2;
  let nonManifold = 0;
  for (const v of pairUse.values()) if (v > 2) nonManifold++;
  return {
    hes, cells: cells.length, verts: outgoing.size, interiorEdges, boundaryEdges: boundary.length,
    boundaryLoops: loops.length, loops: loops.map((l) => l.map((id) => hes[id].from)),
    ringsOk, ringsBroken, boundaryVerts, nonManifold, polySizes, outgoing,
  };
}

/** 人能读的检查（原版口径）：V−E+F（圆盘 = 1）、边界环数、环闭合数。 */
export function halfEdgeReport(he) {
  const euler = he.verts - he.interiorEdges - he.boundaryEdges + he.cells;
  return {
    cells: he.cells, verts: he.verts, halfEdges: he.hes.length, interiorEdges: he.interiorEdges,
    boundaryEdges: he.boundaryEdges, boundaryLoops: he.boundaryLoops, ringsOk: he.ringsOk,
    ringsBroken: he.ringsBroken, nonManifold: he.nonManifold, euler,
    ok: he.ringsBroken === 0 && he.nonManifold === 0 && he.boundaryLoops >= 1,
  };
}

/** 风车几何：抽样顶点，沿环把相邻扇边中点连起来，每段终点画人字箭头（顺序 = he.twin.next）。 */
export function ringArrows(he, verts, { sample = 90, radius = 0.13, y = 0.02, chevron = 0.055 } = {}) {
  void radius;
  const posById = new Map();
  for (const v of verts) posById.set(v.id, v);
  const picks = [];
  const step = Math.max(1, Math.floor(he.outgoing.size / sample));
  let i = 0;
  for (const [vid, out] of he.outgoing) {
    if (i++ % step) continue;
    if (out.length < 3) continue;
    picks.push(vid);
    if (picks.length >= sample) break;
  }
  const out = [];
  let arrows = 0;
  for (const vid of picks) {
    const v = posById.get(vid);
    if (!v) continue;
    const out0 = he.outgoing.get(vid);
    const mids = [];
    let h = out0[0];
    for (let guard = 0; guard < out0.length + 2; guard++) {
      const t = he.hes[h].twin;
      if (t === -1) break;
      const to = posById.get(he.hes[h].to);
      if (!to) break;
      mids.push({ x: (v.x + to.x) / 2, z: (v.z + to.z) / 2 });
      h = he.hes[t].next;
      if (h === out0[0]) break;
    }
    if (mids.length < 3) continue;
    for (let k = 0; k < mids.length; k++) {
      const a = mids[k], b = mids[(k + 1) % mids.length];
      out.push(a.x, y, a.z, b.x, y, b.z);
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
      const bx = b.x - ux * chevron, bz = b.z - uz * chevron;
      out.push(b.x, y, b.z, bx + nx * chevron * 0.7, y, bz + nz * chevron * 0.7);
      out.push(b.x, y, b.z, bx - nx * chevron * 0.7, y, bz - nz * chevron * 0.7);
      arrows++;
    }
  }
  return { positions: new Float32Array(out), arrows, verts: picks.length };
}

/** 每条边界环画成闭合折线（线段对），略高于水面。 */
export function boundaryLines(he, verts, { y = 0.03 } = {}) {
  const posById = new Map();
  for (const v of verts) posById.set(v.id, v);
  const out = [];
  for (const loop of he.loops) {
    if (loop.length < 2) continue;
    for (let i = 0; i < loop.length; i++) {
      const a = posById.get(loop[i]), b = posById.get(loop[(i + 1) % loop.length]);
      if (!a || !b) continue;
      out.push(a.x, y, a.z, b.x, y, b.z);
    }
  }
  return new Float32Array(out);
}

/** 按原版口径把一部分四边形沿 p0–p2 对角线切成两个三角（角点对象共享，不改原网格）。 */
export function splitToMixed(cells, { share = 0.45, seed = 1 } = {}) {
  let s = (seed >>> 0) || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const out = [];
  let tris = 0, quads = 0;
  for (const c of cells) {
    const p = c.pts;
    if (p.length === 4 && rnd() < share) {
      out.push({ id: out.length, pts: [p[0], p[1], p[2]] });
      out.push({ id: out.length, pts: [p[0], p[2], p[3]] });
      tris += 2;
    } else {
      out.push({ id: out.length, pts: p });
      quads++;
    }
  }
  return { cells: out, tris, quads };
}

/** 第 0 步的证明：三角 + 四边混合格上建同一套半边，拓扑仍闭合（mixedOk）。 */
export function mixedTopologyCheck(gridCells, { share = 0.45, seed = 1 } = {}) {
  const mixed = splitToMixed(gridCells, { share, seed });
  const he = buildHalfEdgeDebug(mixed.cells);
  const rep = halfEdgeReport(he);
  return { ...rep, tris: mixed.tris, quads: mixed.quads, polySizes: he.polySizes, mixedOk: rep.ok && mixed.tris > 0 && mixed.quads > 0 };
}

/** 混合三角 / 四边格的线框（去重边 + 切开的对角线）。 */
export function mixedWire(gridCells, { share = 0.45, seed = 7, y = 0.02 } = {}) {
  const { cells, tris, quads } = splitToMixed(gridCells, { share, seed });
  const seen = new Set();
  const out = [];
  for (const c of cells) {
    const n = c.pts.length;
    for (let i = 0; i < n; i++) {
      const a = c.pts[i], b = c.pts[(i + 1) % n];
      const k = a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(a.x, y, a.z, b.x, y, b.z);
    }
  }
  return { positions: new Float32Array(out), cells: cells.length, tris, quads, edges: seen.size };
}

/**
 * 原版 scene 'voxels' 视图（931196707236392960「共享体素空间：画出占用栅格本身」）：每格每个实心层一只轴对齐线框盒，
 * 只画「壳」——上面一层是空的，或四条边任一邻居在这一层缺格（全画的话几十层半透明方块叠成雾）。
 * 只看最下面 maxLevels 层（原版 3：「再高就糊住屋顶了」）。盒边长 s = 四条边平均长 × 1.14
 * （「方块必须比格子大一点，才能从墙里探出头来」），中心 (cx, (lv − 0.5)·L, cz)，盒高 L × 1.02。
 * 第 1 层用石色 #8d8f95，上面用墙色（由显示层决定）。纯数据：[{ cell, level, x, y, z, s }]。
 * isSolid(cell, level) 由调用方给（World / Town 都行），level 从 1 开始；top(cell) 同理。
 */
export function voxelShellBoxes(cells, { isSolid, top }, { L = 0.5, maxLevels = 3, scale = 1.14 } = {}) {
  const out = [];
  for (const cell of cells) {
    const t = top(cell);
    if (!t) continue;
    let e = 0;
    const n = cell.pts.length;
    for (let i = 0; i < n; i++) { const a = cell.pts[i], b = cell.pts[(i + 1) % n]; e += Math.hypot(b.x - a.x, b.z - a.z); }
    const s = (e / n) * scale;
    for (let lv = 1; lv <= Math.min(t, maxLevels); lv++) {
      if (!isSolid(cell, lv)) continue;
      let shell = !isSolid(cell, lv + 1);
      for (let i = 0; i < cell.edgeNeighbors.length && !shell; i++) {
        const nb = cell.edgeNeighbors[i] >= 0 ? cells[cell.edgeNeighbors[i]] : null;
        if (!nb || !isSolid(nb, lv)) shell = true;
      }
      if (!shell) continue;
      out.push({ cell: cell.id, level: lv, x: cell.cx, y: (lv - 0.5) * L, z: cell.cz, s });
    }
  }
  return out;
}
