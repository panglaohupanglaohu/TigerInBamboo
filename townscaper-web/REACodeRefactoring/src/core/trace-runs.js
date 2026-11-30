/**
 * trace-runs.js — 在不规则四边形网格上逐格追踪「拓扑直线」（第 58 批 c3，移植自 REACode/src/trace.js）。
 *
 * 1384958097542819845「I wrote a script to trace topologically straight lines across the Townscaper grid.
 *   I think I'll use it for a thing in the gamepad controls and possibly some drag-to-paint mode.」
 *
 * 「拓扑直」不是「几何直」：网格不规则，一直朝同一屏幕方向走两格就离开格线了。这里直的是「走法」——
 * 从一条边进入格子，从与它最平行的那条边出去。每一步都是合法的邻格移动，所以线永远在网格上；
 * 选择按方向而不是屏幕位置，旋转 / 缩放都不变。
 *
 * 原版实测得出的两条约束（保留）：
 *   1. 只看局部平行不够：闭合外圈上每格转 ~10° 仍「最平行」，会绕 95+ 格成螺旋。所以整条线记住起始
 *      朝向，行进方向偏离它（dirCos）就停。
 *   2. 确定性规则在闭合网格上会回到走过的格子——第一次重复就停，否则「画一条线」会画成一个环。
 *
 * 与 core/grid.js 的 traceStraight（四边形对边直走，只认对边 (i+2)%4）不同：这里按 minCos / dirCos
 * 选最平行的边，三角格、五边形格也能走；traceStraightRuns 从外圈出发、按格子集合去重，
 * runAtCell 给内部格子（院子、密集城中心）自己挑最直的轴向两头走，保证每格都有一条线。
 * 默认参数 minCos 0.55、dirCos 0.82、limit 240、minLength 3 照抄原版；原版 scene.js 调用时用 0.6 / 0.7。
 */

/** 第 i 条边的单位方向（pts[i] → pts[i+1]）。 */
export function edgeDir(cell, i) {
  const n = cell.pts.length;
  const a = cell.pts[i % n];
  const b = cell.pts[(i + 1) % n];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}

/** cell 与 otherId 共用的那条边的下标，没有返回 -1。 */
function sharedEdge(cell, otherId) {
  for (let i = 0; i < cell.edgeNeighbors.length; i++) {
    if (cell.edgeNeighbors[i] === otherId) return i;
  }
  return -1;
}

/** 确定性的一步：穿过 cur，从最直的合法边出去。 */
function walker(grid) {
  const byId = new Map();
  for (const c of grid.cells) byId.set(c.id, c);

  return function walk(start, enterEdge, { minCos, dirCos, limit, head0 } = {}) {
    const path = [start];
    const dots = [];
    const visited = new Set([start.id]);
    let cur = start;
    let prevEdge = enterEdge;

    // 整条线的朝向取自进入边；之后每一步都必须大致朝这个方向走（这条杀掉螺旋）
    const d0 = head0 || edgeDir(start, enterEdge);
    const t0 = { x: -d0.z, z: d0.x };

    for (let step = 0; step < limit; step++) {
      const dIn = edgeDir(cur, prevEdge);
      let best = -1;
      let bestHead = -1;
      let bestDot = -1;
      const n = cur.pts.length;
      for (let k = 0; k < n; k++) {
        if (k === prevEdge) continue;
        if (cur.edgeNeighbors[k] < 0) continue;
        const d = edgeDir(cur, k);
        // 行进方向垂直于边，所以「直行」= 下一条边与刚穿过的边平行
        const dot = Math.abs(d.x * dIn.x + d.z * dIn.z);
        if (dot < minCos) continue;
        let tx = -d.z;
        let tz = d.x;
        if (tx * t0.x + tz * t0.z < 0) { tx = -tx; tz = -tz; }
        const head = tx * t0.x + tz * t0.z;
        if (head > bestHead) { bestHead = head; bestDot = dot; best = k; }
      }
      if (best < 0 || bestHead < dirCos) break;
      const next = byId.get(cur.edgeNeighbors[best]);
      if (!next) break;
      const nextEdge = sharedEdge(next, cur.id);
      if (nextEdge < 0) break;
      if (visited.has(next.id)) break;
      visited.add(next.id);
      dots.push(bestDot);
      path.push(next);
      cur = next;
      prevEdge = nextEdge;
    }
    return { path, dots };
  };
}

function summarise(path, dots) {
  let turn = 0;
  for (const d of dots) turn += Math.acos(Math.min(1, Math.max(-1, d)));
  return {
    cells: path.map((c) => c.id),
    centres: path.map((c) => ({ x: c.cx, z: c.cz })),
    length: path.length,
    meanTurnDeg: dots.length ? (turn / dots.length) * 180 / Math.PI : 0,
  };
}

/**
 * 追踪所有极大直线，从外圈出发：穿岛的线两头都在外圈，从外圈边所属格子向内走就能走完整条；
 * 从另一头走回来的是反向同一条，按格子集合去重丢掉。
 * 返回 { runs, byCell（格 → 经过它的最长线下标，line 画笔用）, stats }。
 */
export function traceStraightRuns(grid, { minCos = 0.55, dirCos = 0.82, limit = 240, minLength = 3 } = {}) {
  const walk = walker(grid);
  const starts = [];
  for (const c of grid.cells) {
    for (let i = 0; i < c.edgeNeighbors.length; i++) {
      if (c.edgeNeighbors[i] === -1) starts.push([c, i]);
    }
  }

  const opts = { minCos, dirCos, limit };
  const seen = new Set();
  const runs = [];
  let turnsTotal = 0;
  let longest = 0;
  let straightest = 0;

  // 长的先来：保留极大线，丢掉它的反向孪生
  const raw = starts.map(([c, i]) => walk(c, i, opts)).sort((a, b) => b.path.length - a.path.length);

  for (const { path, dots } of raw) {
    if (path.length < minLength) continue;
    const key = path.map((c) => c.id).sort((a, b) => a - b).join(',');
    if (seen.has(key)) continue;
    seen.add(key);

    const run = summarise(path, dots);
    turnsTotal += run.meanTurnDeg;
    longest = Math.max(longest, run.length);
    straightest = straightest ? Math.min(straightest, run.meanTurnDeg) : run.meanTurnDeg;
    runs.push(run);
  }

  const byCell = new Map();
  for (let i = 0; i < runs.length; i++) {
    for (const id of runs[i].cells) {
      const prev = byCell.get(id);
      if (prev === undefined || runs[prev].length < runs[i].length) byCell.set(id, i);
    }
  }

  return {
    runs,
    byCell,
    stats: {
      runs: runs.length,
      starts: starts.length,
      meanLength: runs.length ? +(runs.reduce((s, r) => s + r.length, 0) / runs.length).toFixed(2) : 0,
      longest,
      straightest: +straightest.toFixed(2),
      meanTurnDeg: runs.length ? +(turnsTotal / runs.length).toFixed(2) : 0,
      covered: byCell.size,
    },
  };
}

/**
 * 现场追踪穿过某一格的直线。外圈出发只覆盖到达外圈的线，内部格子会没有线——
 * 「半个城点了没反应的画笔比没有画笔更糟」。这里格子自己挑最平行的两条边当轴，两头各走一臂。
 */
export function runAtCell(grid, cellId, { minCos = 0.55, dirCos = 0.82, limit = 240 } = {}) {
  const cell = grid.cells[cellId];
  if (!cell) return null;
  const walk = walker(grid);
  const n = cell.pts.length;

  let bi = 0;
  let bj = 1;
  let bestDot = -1;
  for (let i = 0; i < n; i++) {
    const di = edgeDir(cell, i);
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const dj = edgeDir(cell, j);
      const d = Math.abs(di.x * dj.x + di.z * dj.z);
      if (d > bestDot) { bestDot = d; bi = i; bj = j; }
    }
  }

  const opts = { minCos, dirCos, limit };
  const a = walk(cell, bi, opts);
  const b = walk(cell, bj, opts);
  const path = [...b.path.slice(1).reverse(), ...a.path];
  const dots = [...b.dots, ...a.dots];
  return summarise(path, dots);
}

/** 调试层的折线几何（xyz 成对线段），抬到水面上方 y。 */
export function runGeometry(trace, { y = 0.055, minLength = 4 } = {}) {
  const out = [];
  for (const run of trace.runs) {
    if (run.length < minLength) continue;
    for (let i = 0; i < run.centres.length - 1; i++) {
      const a = run.centres[i];
      const b = run.centres[i + 1];
      out.push(a.x, y, a.z, b.x, y, b.z);
    }
  }
  return new Float32Array(out);
}

/** 预追踪结果里经过 cellId 的最长线（没有返回 null）。 */
export function runThrough(trace, cellId) {
  const idx = trace.byCell.get(cellId);
  if (idx === undefined) return null;
  return trace.runs[idx];
}

/**
 * 原版 scene.runForCell（drag-to-paint 的 line 画笔）：先查预追踪的外圈线，没有就现场 runAtCell
 * （参数与 scene.js 一致：minCos 0.6 / dirCos 0.7），结果按格缓存在 cache（Map）里——拖动时同一条线会反复画。
 * 返回 run 对象（{cells, centres, length, meanTurnDeg}），格子不存在返回 null。
 */
export function runForCell(grid, trace, cellId, { minCos = 0.6, dirCos = 0.7, cache = null } = {}) {
  const pre = trace ? runThrough(trace, cellId) : null;
  if (pre) return pre;
  let run = cache?.get(cellId);
  if (!run) {
    run = runAtCell(grid, cellId, { minCos, dirCos });
    if (run && cache) cache.set(cellId, run);
  }
  return run;
}
