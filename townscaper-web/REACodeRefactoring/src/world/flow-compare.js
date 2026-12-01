/**
 * flow-compare.js — 第 58 批 nav：方格流场 vs 面级流场对照（972829402873716737「the triangular flow fields we use for
 * pathfinding and combat」；迁自 REACode src/triflowfield.js 的 squareField / traceSquarePath / measure）。
 *
 * 同一块台地 + 坡道地形（levelAt / rampAt 与 navmesh-flow.navMeshFromTerraces 同一套）上比：
 *   方格：格心 Dijkstra（8 邻接 = 已补斜向；4 邻接 = 经典方格流场），代价 = 步长 × (1 + SLOW·|Δh|)，梯度下降走格心；
 *   面级：导航面（四边或拆三角）面心 Dijkstra（同一坡高代价）→ 出口链通口 → 漏斗拉直 → 视线捷径。
 * 量：路径长度 / 直线距离、拐弯数、方向分辨率（0.5° 桶里出现的不同方向数）、对「看得见目标」的格 / 面的方向误差（度）。
 * 原版的结论是三角面方向误差小一个量级（方格被锁在 0~22.5°）；这里用实测数据而不是复述。
 */
import { buildNavMesh, navMeshFromTerraces, buildPolyField, portalsAlong, funnelPath, shortcutPath, pathStats, locate } from './navmesh-flow.js';

export const FLOW_COMPARE_SLOW = 2.2;   // 原版 CFG.SLOW

/** 演示地形：两层台地 + 一道带缺口的墙 + 两条坡道（确定性，页面与测试共用）。 */
export function compareTerrain({ nx = 24, nz = 16 } = {}) {
  const levelAt = (i, j) => {
    if (i === 11 && j !== 4 && j !== 11) return null;            // 墙，两个缺口
    if (i >= 15 && j >= 6 && j <= 10) return 1;                   // 右侧高台
    if (i >= 4 && i <= 7 && j >= 9 && j <= 13 && !(i === 4)) return 1;   // 左侧高台
    return 0;
  };
  const rampAt = (i, j) => (i === 14 && j >= 7 && j <= 9) ? 'x+' : (i === 4 && j >= 10 && j <= 12) ? 'x+' : false;
  return { nx, nz, size: 1, L: 0.6, levelAt, rampAt };
}

/** 四边导航面拆成三角（交替对角线，原版「方格翻对角线」的直角三角网格）。 */
export function triangulateMesh(mesh) {
  const tris = [];
  for (const p of mesh.polys) {
    if (p.vs.length === 3) { tris.push(p.vs.slice()); continue; }
    const flip = ((Math.floor(p.cx) + Math.floor(p.cz)) & 1) === 1, v = p.vs;
    if (!flip) for (let k = 1; k < v.length - 1; k++) tris.push([v[0], v[k], v[k + 1]]);
    else { const w = [...v.slice(1), v[0]]; for (let k = 1; k < w.length - 1; k++) tris.push([w[0], w[k], w[k + 1]]); }
  }
  return buildNavMesh(mesh.verts, tris);
}

/** 方格流场（原版 squareField）：格心高度 = 平台层 × L，坡道取中；斜向要求两条正交邻格都可走（不穿墙角）。 */
export function squareField(T, goal, { diag = true, slow = FLOW_COMPARE_SLOW } = {}) {
  const { nx, nz, L, levelAt, rampAt } = T, N = nx * nz, id = (i, j) => i + nx * j;
  const h = new Float64Array(N).fill(NaN);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const lv = levelAt(i, j); if (lv != null) h[id(i, j)] = (lv + (rampAt(i, j) ? 0.5 : 0)) * L; }
  const NB = diag ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const ok = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && !Number.isNaN(h[id(i, j)]);
  // 坡道格只能沿坡向进出，平台与平台之间高差 ≥ 1 层视为崖
  const step = (ci, cj, ni, nj) => {
    const a = h[id(ci, cj)], b = h[id(ni, nj)];
    if (Math.abs(a - b) > L * 0.51) return false;
    for (const [i, j, oi, oj] of [[ci, cj, ni, nj], [ni, nj, ci, cj]]) { const r = rampAt(i, j); if (r) { const ax = r[0] === 'x'; if (ax ? j !== oj : i !== oi) return false; } }
    return true;
  };
  const dist = new Float64Array(N).fill(Infinity), g = id(goal[0], goal[1]); dist[g] = 0;
  const done = new Uint8Array(N), q = [[0, g]];
  while (q.length) {
    let k = 0; for (let m = 1; m < q.length; m++) if (q[m][0] < q[k][0]) k = m;
    const [d, c] = q.splice(k, 1)[0]; if (done[c]) continue; done[c] = 1;
    const ci = c % nx, cj = Math.floor(c / nx);
    for (const [di, dj] of NB) {
      const ni = ci + di, nj = cj + dj; if (!ok(ni, nj) || !step(ci, cj, ni, nj)) continue;
      if (di && dj && (!ok(ci + di, cj) || !ok(ci, cj + dj) || !step(ci, cj, ci + di, cj) || !step(ci, cj, ci, cj + dj))) continue;
      const n = id(ni, nj), nd = d + Math.hypot(di, dj) * (1 + slow * Math.abs(h[n] - h[c]));
      if (nd < dist[n]) { dist[n] = nd; q.push([nd, n]); }
    }
  }
  return { nx, nz, size: T.size, h, dist, goal: g, NB, diag };
}

/** 方格梯度下降路径（原版 traceSquarePath）：格心序列，世界坐标 [x, z]。 */
export function traceSquarePath(S, start) {
  const { nx, size } = S, pts = []; let c = start[0] + nx * start[1], guard = 0;
  while (c !== S.goal && guard++ < 4000) {
    const ci = c % nx, cj = Math.floor(c / nx); pts.push([(ci + 0.5) * size, (cj + 0.5) * size]);
    const bn = squareNext(S, c); if (bn < 0) break; c = bn;
  }
  pts.push([(S.goal % nx + 0.5) * size, (Math.floor(S.goal / nx) + 0.5) * size]);
  return pts;
}
function squareNext(S, c) {
  const { nx, nz } = S, ci = c % nx, cj = Math.floor(c / nx); let bn = -1, bd = S.dist[c];
  for (const [di, dj] of S.NB) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue; const n = ni + nx * nj; if (S.dist[n] < bd) { bd = S.dist[n]; bn = n; } }
  return bn;
}

/** 面级：出口链 → 通口 → 漏斗 → 视线捷径。返回各阶段折线。 */
export function polyRoute(mesh, F, start, goal) {
  const P = portalsAlong(mesh, F, start, goal); if (!P) return null;
  const mid = P.map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), funnel = funnelPath(P);
  return { portals: P, midpoint: mid, funnel, shortcut: shortcutPath(mesh, funnel) };
}

/** 视线：整段逐 step 采样都在导航面内，且相邻采样所在面相同或相邻（不跨崖缝 / 不跳层）。 */
export function lineClear(mesh, a, b, step = 0.05) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); let prev = locate(mesh, a[0], a[1]);
  if (prev < 0) return false;
  for (let k = 1; k <= n; k++) {
    const p = locate(mesh, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, prev);
    if (p < 0 || (p !== prev && !mesh.polys[prev].nb.includes(p))) return false; prev = p;
  }
  return true;
}
const angBucket = (dx, dz) => Math.round(Math.atan2(dz, dx) * 360 / Math.PI) / 2;
const angDeg = (ax, az, bx, bz) => Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1)))) * 180 / Math.PI;

/** 原版 measure 的对照量，start / goal 是格坐标 [i, j]。 */
export function compareFlows(T = compareTerrain(), { start = [2, 2], goal = [19, 13], slow = FLOW_COMPARE_SLOW, triangles = true } = {}) {
  const quad = navMeshFromTerraces(T), mesh = triangles ? triangulateMesh(quad) : quad;
  const s = [(start[0] + 0.5) * T.size, (start[1] + 0.5) * T.size], g = [(goal[0] + 0.5) * T.size, (goal[1] + 0.5) * T.size];
  const gp = locate(mesh, g[0], g[1]), sp = locate(mesh, s[0], s[1]);
  if (gp < 0 || sp < 0) throw new RangeError('start / goal off mesh');
  const F = buildPolyField(mesh, gp, null, { slow }), route = polyRoute(mesh, F, s, g);
  const clearTo = (x, z) => lineClear(mesh, [x, z], g);
  // 面级方向：每面从面心按漏斗第一拐点（连续），与原版「出口边中点」方向分别统计
  const triAng = new Set(), midAng = new Set(); let eFun = 0, eMid = 0, nVis = 0, nFaces = 0;
  for (const p of mesh.polys) {
    if (p.id === gp || !Number.isFinite(F.dist[p.id]) || F.exitEdge[p.id] < 0) continue; nFaces++;
    const a = mesh.verts[p.vs[F.exitEdge[p.id]]], b = mesh.verts[p.vs[(F.exitEdge[p.id] + 1) % p.vs.length]];
    const mdx = (a.x + b.x) / 2 - p.cx, mdz = (a.z + b.z) / 2 - p.cz; midAng.add(angBucket(mdx, mdz));
    const P = portalsAlong(mesh, F, [p.cx, p.cz], g); const fp = P ? funnelPath(P) : null; if (!fp || fp.length < 2) continue;
    const fdx = fp[1][0] - p.cx, fdz = fp[1][1] - p.cz; triAng.add(angBucket(fdx, fdz));
    if (clearTo(p.cx, p.cz)) { const tx = g[0] - p.cx, tz = g[1] - p.cz; eFun += angDeg(fdx, fdz, tx, tz); eMid += angDeg(mdx, mdz, tx, tz); nVis++; }
  }
  const out = { mesh, F, route, start: s, goal: g, faces: nFaces, straight: Math.hypot(g[0] - s[0], g[1] - s[1]) };
  out.poly = { funnel: pathStats(route.funnel), shortcut: pathStats(route.shortcut), midpoint: pathStats(route.midpoint), dirs: triAng.size, midDirs: midAng.size, errDeg: nVis ? eFun / nVis : null, midErrDeg: nVis ? eMid / nVis : null, visible: nVis };
  for (const diag of [true, false]) {
    const S = squareField(T, goal, { diag, slow }), pts = traceSquarePath(S, start), ang = new Set(); let e = 0, n = 0;
    for (let c = 0; c < S.dist.length; c++) {
      if (!Number.isFinite(S.dist[c]) || c === S.goal) continue; const bn = squareNext(S, c); if (bn < 0) continue;
      const cx = (c % S.nx + 0.5) * T.size, cz = (Math.floor(c / S.nx) + 0.5) * T.size, dx = (bn % S.nx) - (c % S.nx), dz = Math.floor(bn / S.nx) - Math.floor(c / S.nx);
      ang.add(angBucket(dx, dz));
      const q = locate(quad, cx, cz); if (q >= 0 && clearTo(cx, cz)) { e += angDeg(dx, dz, g[0] - cx, g[1] - cz); n++; }
    }
    out[diag ? 'sq8' : 'sq4'] = { field: S, path: pts, stats: pathStats(pts), dirs: ang.size, errDeg: n ? e / n : null, visible: n };
  }
  for (const k of ['sq8', 'sq4']) out[k].ratio = out[k].stats.length / out.straight;
  out.poly.ratio = out.poly.shortcut.length / out.straight;
  return out;
}

