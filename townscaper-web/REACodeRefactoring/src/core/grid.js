/**
 * grid.js — the town grid, rebuilt the way the reference clips show it.
 *
 * Mirrors Placemaker.GridGenerator (HexToPlane / GetSubdivisions /
 * relaxationSteps / GetQuad). The steps are the ones Oskar Stålberg animates
 * in his grid clips:
 *
 *   1147881669350891521  "Fairly even irregular quads grid in a hex"
 *     1. a big hexagon filled with a regular triangle lattice
 *     2. random adjacent triangle pairs are merged into rhombi (some triangles
 *        are left over, which is fine)
 *     3. every polygon is subdivided: a triangle becomes 3 quads, a rhombus 4
 *        (corner, edge midpoint, centre, previous edge midpoint)
 *     4. the result is relaxed so every quad tries to become a square
 *
 *   1151770831619534848 / 1332410042784641026  the relaxation runs on the
 *     quads; the hex rim is pinned so the patch keeps its outline.
 *
 * The earlier version cut each hexagon into six identical kites and jittered
 * the shared corners. That is a periodic grid with noise on top — the clips
 * show something different: the irregularity comes from *topology* (where the
 * left-over triangles and the merge directions land), and the relaxation then
 * makes every cell close to square. That is why Townscaper's cells look like
 * "squares that don't line up" instead of "random quadrilaterals".
 */

const SQRT3 = Math.sqrt(3);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Signed area of a polygon in the XZ plane (positive = one winding). */
function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a * 0.5;
}

const cross2 = (ax, az, bx, bz) => ax * bz - az * bx;

function isConvex(pts, eps = 1e-6) {
  let sign = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const c = pts[(i + 2) % pts.length];
    const k = cross2(b.x - a.x, b.z - a.z, c.x - b.x, c.z - b.z);
    if (Math.abs(k) < eps) continue;
    const s = Math.sign(k);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/**
 * @param {object} o
 * @param {number} o.radius      hexagon side, in triangles
 * @param {number} o.hexSize     triangle side length (world units)
 * @param {number} o.seed
 * @param {number} o.mergeRate   fraction of merge attempts that go through
 * @param {number} o.relaxPasses
 */
export function buildQuadGrid({ radius = 14, hexSize = 1.0, seed = 1337, mergeRate = 0.92, relaxPasses = 80 } = {}) {
  const { verts, polys, addVert, ekey } = latticeAndMerge({ radius, hexSize, seed, mergeRate });

  /* ---- 3. subdivide every polygon into quads ------------------------------ */
  const midId = new Map();
  const mid = (a, b) => {
    const k = ekey(a, b);
    let m = midId.get(k);
    if (!m) {
      m = addVert((a.x + b.x) / 2, (a.z + b.z) / 2, a.pinned && b.pinned);
      midId.set(k, m);
    }
    return m;
  };
  const quads = [];
  for (const poly of polys) {
    if (signedArea(poly) < 0) poly.reverse();
    let cx = 0, cz = 0;
    for (const p of poly) { cx += p.x; cz += p.z; }
    const c = addVert(cx / poly.length, cz / poly.length);
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const prev = poly[(i + n - 1) % n];
      const cur = poly[i];
      const next = poly[(i + 1) % n];
      quads.push([cur, mid(cur, next), c, mid(prev, cur)]);
    }
  }
  // all quads now wind with positive signed area
  for (const qd of quads) if (signedArea(qd) < 0) qd.reverse();

  /* ---- 4 + 5. relax towards squares, hand off ------------------------------ */
  for (const qd of quads) if (signedArea(qd) < 0) qd.reverse();
  relaxPolygons(quads, verts, relaxPasses);
  return finishGrid(quads, verts, { radius, hexSize, kind: 'quad', triangles: polys.filter((p) => p.length === 3).length });
}

/**
 * 第三个项目的混合网格（1447494168448753667、1447496205282549761、1579483114178768898）：
 *   "The base graph is just a humble irregular triangle grid"
 *   "a mix of triangular and square tiles"
 * 和 Townscaper 网格的区别只有一处：合并完不再细分。剩下的三角形就是三角格，合并出的菱形就是方格；
 * 松弛时三角格趋向正三角形、方格趋向正方形 —— 边长一致，所以"方，又带着六边形的味道"（1471817524148940807）。
 */
export function buildMixedGrid({ radius = 22, hexSize = 0.62, seed = 1337, mergeRate = 0.55, relaxPasses = 90, rigid = 0, square = 0, stitch = 1, align = 0, weld = 0.5, edge = 0, weldCluster = 1, probe = 0, snapCap = 0, flipPasses = 8, needleProbe = 0, flipMaxEdge = 0, slitWeld = 0, stripSub = 0, phase = 0 } = {}) {
  let { verts, polys } = latticeAndMerge({ radius, hexSize, seed, mergeRate, rigid });
  for (const p of polys) if (signedArea(p) < 0) p.reverse();
  relaxPolygons(polys, verts, relaxPasses);
  /* 第 258 轮：方形档默认走「私有顶点 + 缝带」（stitchPatchSeams）。
   * stitch=0 退回老路径（共享顶点 + 等比收缩），只用于对照实验，别再当默认。 */
  let sq = null;
  if (Number.isFinite(square) && square > 0) {
    if (stitch) {
      const st = stitchPatchSeams(polys, verts, { pull: Math.min(1, square), align, weld, edge, weldCluster, probe, snapCap, flipPasses, needleProbe, flipMaxEdge, slitWeld, stripSub, phase });
      polys = st.polys;
      verts = st.verts;
      sq = { ...st.info, stitched: 1 };
    } else {
      sq = unshearPatches(polys, verts, { pull: Math.min(1, square) });
      sq.stitched = 0;
    }
  }
  const grid = finishGrid(polys, verts, { radius, hexSize, kind: 'mixed', triangles: polys.filter((p) => p.length === 3).length });
  if (Number.isFinite(rigid) && rigid > 0) {
    // cell.family 记的是**生成期点阵轴向**（0/30/60 的精确值），松弛只允许在这个轴向上找正方形。
    const fams = [...new Set(polys.filter((p) => p.familyDeg != null).map((p) => p.familyDeg))].sort((a, b) => a - b);
    grid.rigid = { block: rigid, families: fams };
  }
  if (sq) grid.square = sq;
  return grid;
}

/**
 * 补丁级方形子点阵（1459169210752507904「And another」第 230 轮）：
 * 片里每块补丁内部是**正方**（90° 角、行列严格对齐），只有补丁之间才是三角过渡带。
 * 三角点阵上把两个三角形合并只能得到 60° 菱形（r229 已验证：单向合并 + 松弛后角偏差 p50 26.55°），
 * 所以"补丁内正方形"不可能靠合并方向约束得到，必须**换基**：
 *
 * 一块补丁在拓扑上就是三角点阵里的一个方格网格（每格 = 一个菱形单胞），
 * 几何 = 单胞基矢 (u, w)（夹角 60°）的整数仿射像。把 (u, w) 换成正交等长基 (a, b)、
 * 再把顶点吸附到整数格点，同一块补丁里所有格子就同时变成正方形。每块补丁各换各的，
 * 所以补丁朝向互不相同（片里就是如此）；补丁之间的三角格是柔性的，形变由它们吸收，
 * 顶点对象仍是共享的，拓扑与接缝一条都没动。
 *
 * 为什么不是"整体乘一个仿射矩阵"：松弛已经先动过一遍，补丁是"局部半方"的折中状态
 * （角分布 60°/90°/120° 三峰），再乘一个全局 shear 会让本来已方的格子过冲成 120° → 翻面。
 * 所以取"正交基 + 整数吸附"：把松弛的折中结果丢掉，回到理想方格点阵，误差全推给补丁缝。
 *
 *   pull  0–1 强度（0 = 不动）；<1 时目标位置按比例插值，翻面风险小但方形不彻底。
 *   面积守恒：L = √(|U||W|·sinθ)（菱形单胞面积），所以换基后补丁总体不胀不小。
 *   仍翻面时整块补丁绕自身形心等比收缩（等比缩放不改角度 → 还是正方形），最多 6 次。
 * 只在 rigid>0（补丁已聚成大块）时有意义；rigid=0 的逐格碎片不做。
 */
/**
 * 补丁分组 + 每块的整数格点基（第 258 轮抽出，`unshearPatches` 与 `stitchPatchSeams` 共用）。
 *
 * 补丁 = 同族 + 共边的四边格连通块（与 grid-wireframe.patchLayout 同口径）；
 * 每块再求自己的整数方向对 → 单模反解 (i,j) → 正交等长基 (a,b)。
 * **这里只算位置，不碰任何顶点**：位移由调用方决定（老路径按 claimed 挪共享顶点，
 * 新路径给每块补丁造私有顶点）。
 */
function patchLatticeBlocks(polys) {
  const quad = polys.filter((p) => p.length === 4 && p.family != null);
  if (quad.length === 0) return { blocks: [], roundErr: 0 };

  const key = (a, b) => (a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id);
  /* 每格自己的两条**整数边方向**（无向、归一）。合并方向不同的块可能落在同一个
   * familyDeg 上（轴向 mod 90 会把不同方向折叠成同一族），那样的连通块不是一张单一点阵，
   * 混在一起换基会把其中一族切成 45° 菱形 —— 所以方向对也进连通条件。 */
  const nrm = (dq, dr) => { if (dq < 0 || (dq === 0 && dr < 0)) { dq = -dq; dr = -dr; } return dq + ',' + dr; };
  const cellDirs = quad.map((c) => {
    if (!c.every((v) => Number.isFinite(v.q) && Number.isFinite(v.r))) return null;
    const ds = [];
    for (let k = 0; k < 4; k++) {
      const dq = c[(k + 1) % 4].q - c[k].q, dr = c[(k + 1) % 4].r - c[k].r;
      if (Math.abs(dq) > 1 || Math.abs(dr) > 1) return null;
      const kk = nrm(dq, dr);
      if (!ds.includes(kk)) ds.push(kk);
    }
    return ds.length === 2 ? ds.sort().join('|') : null;
  });
  const edge = new Map();
  quad.forEach((p, i) => {
    for (let k = 0; k < 4; k++) {
      const ek = key(p[k], p[(k + 1) % 4]);
      const list = edge.get(ek);
      if (list) list.push(i); else edge.set(ek, [i]);
    }
  });
  const parent = quad.map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (const list of edge.values()) {
    if (list.length !== 2) continue;
    const [i, j] = list;
    if (quad[i].familyDeg !== quad[j].familyDeg) continue;
    if (!cellDirs[i] || cellDirs[i] !== cellDirs[j]) continue;
    const ri = find(i), rj = find(j);
    if (ri !== rj) parent[rj] = ri;
  }
  const groups = new Map();
  quad.forEach((p, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(p);
  });

  const blocks = [];
  let roundErr = 0;
  const ordered = [...groups.values()].sort((a, b) => b.length - a.length);
  for (const cells of ordered) {
    if (cells.length < 4) continue;   // 单格碎片没有"行列"可言，不做
    const usable = cells.every((c) => c.every((v) => Number.isFinite(v.q) && Number.isFinite(v.r)));
    if (!usable) continue;
    /* 合并出来的菱形边长可能沿点阵的**任意两个方向**（(1,0)/(0,1)、(1,0)/(1,-1) …），
     * 所以不能拿全局 (q,r) 当方格坐标 —— 要先看这块补丁的边落在哪两个整数方向上。
     * 方向按无向归类（v 与 −v 同族），取出现次数最多的两个。 */
    const dirs = new Map();
    const world = new Map();   // 方向 → 世界向量累加
    let area = 0;
    for (const c of cells) {
      area += Math.abs(signedArea(c.map((p) => ({ x: p.x, z: p.z }))));
      for (let k = 0; k < 4; k++) {
        const p = c[k], q = c[(k + 1) % 4];
        let dq = q.q - p.q, dr = q.r - p.r;
        const sgnE = (dq < 0 || (dq === 0 && dr < 0)) ? -1 : 1;
        dq *= sgnE; dr *= sgnE;
        if (Math.abs(dq) > 1 || Math.abs(dr) > 1) continue;   // 非单位边（不该有）
        const kk = nrm(dq, dr);
        dirs.set(kk, (dirs.get(kk) || 0) + 1);
        const w = world.get(kk) || { x: 0, z: 0, dq: 0, dr: 0 };
        w.x += (q.x - p.x) * sgnE; w.z += (q.z - p.z) * sgnE;
        w.dq = dq; w.dr = dr;
        world.set(kk, w);
      }
    }
    const top = [...dirs.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    if (top.length < 2) continue;
    const d1 = world.get(top[0][0]), d2 = world.get(top[1][0]);
    if (!d1 || !d2) continue;
    const det = d1.dq * d2.dr - d1.dr * d2.dq;   // 单模（±1）才保证 (i,j) 是整数
    if (Math.abs(det) !== 1) continue;
    const lu = Math.hypot(d1.x, d1.z), lw = Math.hypot(d2.x, d2.z);
    if (!(lu > 1e-9 && lw > 1e-9)) continue;
    const crossW = d1.x * d2.z - d1.z * d2.x;
    if (!(Math.abs(crossW) / (lu * lw) > 0.2)) continue;
    // 正交基：a 沿 d1 的世界方向，b 与 a 垂直、手性与 d2 一致；
    // 边长取 √(单格平均面积) → 面积守恒（菱形 0.866L² → 方格 L²），补丁不会胀出去
    const L = Math.sqrt(area / cells.length);
    const a = { x: (L * d1.x) / lu, z: (L * d1.z) / lu };
    const sgn = crossW >= 0 ? 1 : -1;
    const b = { x: -a.z * sgn, z: a.x * sgn };

    const vs = [];
    const inset = new Set();
    for (const c of cells) for (const v of c) if (!inset.has(v)) { inset.add(v); vs.push(v); }
    // (q,r) → (i,j)：按本补丁的方向对单模反解（整数，不会有半格误差）
    const ij = vs.map((v) => [
      (d2.dr * v.q - d2.dq * v.r) / det,
      (-d1.dr * v.q + d1.dq * v.r) / det,
    ]);
    let mi = 0, mj = 0, mx0 = 0, mz0 = 0;
    vs.forEach((v, n) => { mi += ij[n][0]; mj += ij[n][1]; mx0 += v.x; mz0 += v.z; });
    mi /= vs.length; mj /= vs.length; mx0 /= vs.length; mz0 /= vs.length;
    roundErr = Math.max(roundErr, ...ij.map(([i, j]) => Math.max(Math.abs(i - Math.round(i)), Math.abs(j - Math.round(j)))));
    blocks.push({ cells, vs, ij, mi, mj, mx0, mz0, a, b });
  }
  return { blocks, roundErr };
}

export function unshearPatches(polys, verts, { pull = 1 } = {}) {
  const { blocks: lattice, roundErr } = patchLatticeBlocks(polys);

  /** 每块补丁：求它自己的整数方向对 → 单模反解 (i,j) → 放到正交基上。 */
  const blocks = [];
  /* 顶点归属：大补丁先占（跨补丁共角只落一个位置），另一侧由缝上的三角格吸收。
   * 第 232 轮量过两条替代路径都不成立，见文件末「r232 试错账」。
   * **这是老路径的根因**：共享顶点只跟一块补丁走，另一块补丁的第一圈格子被剪歪 →
   * 第 258 轮起改走 `stitchPatchSeams`（私有顶点 + 缝带），本函数只留作对照。 */
  const claimed = new Set();
  for (const bl of lattice) {
    const { cells, vs, ij, mi, mj, a, b } = bl;
    const targets = [];
    for (let n = 0; n < vs.length; n++) {
      const v = vs[n];
      if (claimed.has(v)) continue;   // 已被更大的补丁占位
      claimed.add(v);
      const tx = bl.mx0 + (ij[n][0] - mi) * a.x + (ij[n][1] - mj) * b.x;
      const tz = bl.mz0 + (ij[n][0] - mi) * a.z + (ij[n][1] - mj) * b.z;
      targets.push({ v, x: v.x + (tx - v.x), z: v.z + (tz - v.z) });
    }
    if (targets.length === 0) continue;
    blocks.push({ cells, targets, cx: bl.mx0, cz: bl.mz0 });
  }
  if (blocks.length === 0) return { patches: 0, applied: 0, flips: 0, scale: 1, maxMove: 0, roundErr };
  const sign = new Map();
  for (const pg of polys) {
    const s = signedArea(pg);
    sign.set(pg, s === 0 ? 0 : Math.sign(s));
  }

  /* 补丁缝里的三角格是柔性层：换基后会有几个被挤翻。只对**纯三角顶点**
   * （不属于任何四边格、且没钉在外圈）做几轮拉普拉斯，四边形顶点一律不动 →
   * 方形一格都不会被拉歪，翻面的三角格则被摊平。 */
  const quadVerts = new Set();
  for (const pg of polys) if (pg.length === 4) for (const v of pg) quadVerts.add(v);
  const nbr = new Map();
  for (const pg of polys) {
    for (let i = 0; i < pg.length; i++) {
      const a = pg[i], b = pg[(i + 1) % pg.length];
      if (!quadVerts.has(a)) { const l = nbr.get(a); if (l) l.push(b); else nbr.set(a, [b]); }
      if (!quadVerts.has(b)) { const l = nbr.get(b); if (l) l.push(a); else nbr.set(b, [a]); }
    }
  }
  const smoothSeam = (passes) => {
    const movable = [...nbr.keys()].filter((v) => !v.pinned);
    for (let p = 0; p < passes; p++) {
      const move = [];
      for (const v of movable) {
        const list = nbr.get(v);
        let sx = 0, sz = 0;
        for (const o of list) { sx += o.x; sz += o.z; }
        move.push([v, sx / list.length - v.x, sz / list.length - v.z]);
      }
      for (const [v, dx, dz] of move) { v.x += dx * 0.5; v.z += dz * 0.5; }
    }
  };

  const countFlips = () => {
    let flips = 0;
    for (const pg of polys) {
      const s = signedArea(pg) * sign.get(pg);
      if (s < -1e-9) flips++;           // 真正反向（不是被摊平的薄片）
    }
    return flips;
  };
  const trial = (scale, smooth) => {
    const save = [];
    for (const bl of blocks) {
      for (const t of bl.targets) {
        const v = t.v;
        save.push([v, v.x, v.z]);
        v.x = bl.cx + (t.x - bl.cx) * scale;
        v.z = bl.cz + (t.z - bl.cz) * scale;
      }
    }
    for (const v of nbr.keys()) save.push([v, v.x, v.z]);
    if (smooth > 0) smoothSeam(smooth);
    const flips = countFlips();
    for (const [v, x, z] of save) { v.x = x; v.z = z; }
    return flips;
  };

  /* 整块补丁绕自身形心等比收缩（等比缩放不改角度 → 还是正方形），直到补丁缝不再翻面。
   * 只缩不拉：片里的补丁缝本来就是"被三角形撑开的带"，缩一点正好。 */
  let scale = 1, smooth = 0;
  let flips = trial(1, 0);
  for (let i = 0; i < 6 && flips > 0; i++) { scale *= 0.98; flips = trial(scale, 0); }   // 最多缩到 0.886

  const k = Math.min(1, Math.max(0, pull));
  let maxMove = 0;
  for (const bl of blocks) {
    for (const t of bl.targets) {
      const v = t.v;
      const tx = bl.cx + (t.x - bl.cx) * scale;
      const tz = bl.cz + (t.z - bl.cz) * scale;
      const dx = (tx - v.x) * k, dz = (tz - v.z) * k;
      maxMove = Math.max(maxMove, Math.hypot(dx, dz));
      v.x += dx;
      v.z += dz;
    }
  }

  return {
    patches: blocks.length, applied: k, flips: countFlips(), scale: +scale.toFixed(3),
    smooth, maxMove: +maxMove.toFixed(4), roundErr: +roundErr.toFixed(3),
  };
}

/**
 * 补丁缝的**独立过渡顶点表**（1459169210752507904「And another」第 258 轮）。
 *
 * 老路径（`unshearPatches`）的根因不是位移量，是**共享顶点表**：一块顶点只能落一个位置，
 * 跨补丁共角按「大补丁先占」定，另一块补丁的第一圈格子就被剪歪 —— 第 244 轮把整条收缩曲线
 * 跑到 0.545（内缩 45%）仍有 3 格反向，就是这条的证据。
 *
 * 这里换掉那个前提：
 *   1. 每块补丁给自己**全部顶点**各造一份副本，落在本补丁的整数格点上（正交基 + 整数吸附，
 *      所以补丁内每一格都是精确正方，没有任何"抢顶点"的冲突）；
 *   2. 三角格、非补丁四边格、外圈钉点**一个都不动**（原顶点对象保留）；
 *   3. 两侧顶点表不同 → 缝上出现**裂口**，按「每条原始边两侧的副本」补一条**三角带**：
 *      裂口多边形 = 本侧边 + 对侧反向边（A′B′ + B″A″），四边拆两三角，取**两片最小面积更大**
 *      的那条对角线（避免细长针；不能按"短对角线"选，r191 已经栽过）；
 *   4. 补丁↔补丁（无三角格）的缝同样走第 3 步 —— 通用按边裂口补洞，不按类型分叉。
 *
 * 返回新的 `{ polys, verts }`（**不改入参**），由 `finishGrid` 重算 edgeNeighbors/edgeTwins。
 * 拓扑会变（顶点 +副本、三角 +缝带），这是本条要的正解，不是副作用；
 * `pull` < 1 只用于调试（副本按比例插值，裂口随之变小）。
 */
export function stitchPatchSeams(polys, verts, { pull = 1, align = 0, weld = 0.5, edge = 0, weldCluster = 1, probe = 0, snapCap = 0, flipPasses = 8, needleProbe = 0, flipMaxEdge = 0, slitWeld = 0, stripSub = 0, phase = 0 } = {}) {
  /* bandWidth*（第 259 轮）：缝带**宽度**才是片里的判据（frame-0200 的绿带只有 1 格宽），
   * 而 r258 只记了 maxMove（顶点位移），位移 ≠ 缝宽 —— 记下按格计的读数，下一轮不必再猜。
   * bandDrop：会被 3 个以上面共用的缝带三角（非流形）不入网，改记数。
   * weld*（第 267 轮）：**贴合级裂口直接焊死**。r267 把缝带三角拆开量过：中位三角最长边 1.26 格、
   * 厚度只有 0.30 格、2210 片里 387 片面积 < 0.05 格² —— 「一片凌乱细针」不是带宽造成的，
   * 是位移沿缝**差分**（一端 0、一端 1 格）被填成了薄楔子。片内那条绿带是格级三角，不是针。
   * 所以：同一原始顶点上各侧落点若相差 ≤ weld 格，就认为两侧本来就是同一条缝，合成一个顶点
   * （位置取均值），不再补带；只有真裂口（> weld 格）才走三角带。weld=0 关掉，回到 r259 行为。 */
  const info = { patches: 0, applied: 0, flips: 0, splitVerts: 0, bandCells: 0, bandEdges: 0, patchedQuads: 0, maxMove: 0, roundErr: 0, slivers: 0, alignDeg: 0, alignScale: 0, cellSize: 0, bandWidth: null, bandAspect: null, bandDrop: 0, weldVerts: 0, weldEdges: 0, weldTol: 0, edge: 0, edgeVerts: 0, edgeRelief: 0, weldGroups: 0, weldCluster: 0, seamCross: 0, snapCap: 0, snapCapped: 0, snapMaxBefore: 0, snapMaxAfter: 0, snapWorst: 0, degenerate: 0, slitWelded: 0, stripFills: 0, phaseBlocks: 0, phaseShift: 0 };
  const { blocks: lattice, roundErr } = patchLatticeBlocks(polys);
  info.roundErr = roundErr;
  const k = Math.min(1, Math.max(0, pull));
  const snapCapCell = Math.max(0, snapCap);
  info.snapCap = +snapCapCell.toFixed(2);
  info.applied = k;
  if (lattice.length === 0 || k <= 0) return { polys, verts, info };
  info.patches = lattice.length;

  let nextId = 0;
  for (const v of verts) if (Number.isFinite(v.id) && v.id >= nextId) nextId = v.id + 1;

  /* ① 每块补丁一份私有顶点 → ② 把它的四边格整格改指向副本 */
  const mapped = new Map();
  const sidesAt = new Map();   // 原始顶点 → [{obj, x, z}]，各块补丁把它放到了哪（第 267 轮）
  const phaseRef = new Map();  // 原始顶点 → 已落位补丁给它的位置（第 327 轮相位对齐用）
  /* edge*（第 268 轮）：**带宽**这一条的取舍实验。缝宽 = 补丁边界顶点的位移量（原片只有 1 格），
   * 而位移是"把整块补丁按正交基重新排布"的代价 —— 边界顶点按 edge 比例保留原位置
   * （edge=1 → 边界一格不挪、补丁内部仍是精确正方）。默认 0 = r267 行为，一行不变。
   * 需要「这个顶点在补丁内被几个格用到 / 全网格被几个格用到」来判边界：patch 内部顶点=4 格，
   * 边界顶点 <4 格或被别的补丁/非补丁格共用。 */
  const globalOcc = new Map();
  for (const p of polys) for (const v of p) globalOcc.set(v, (globalOcc.get(v) || 0) + 1);
  const edgeK = Math.max(0, Math.min(1, edge));
  info.edge = +edgeK.toFixed(3);
  let blockNo = 0;
  for (const bl of lattice) {
    const { cells, vs, ij, mi, mj } = bl;
    /* 刚体对齐（第 258 轮补）：正交基只定"形状"，锚点原来取补丁形心 → 补丁证到格点上时
     * 边缘最多要挪 4 个单位，缝带就跟着宽到 2–3 格并互相穿插（首版实测 maxMove 3.93/页面 2.86）。
     * 这里只在**保持正方**的自由度里找：绕形心旋转 θ，使 Σ|p − R(θ)u|² 最小（二维 Procrustes，
     * 旋转不改角长 → 正方形一格不歪）；旋转后的残差才是真需要缝带吸收的量。 */
    const un = vs.map((v, n) => [
      (ij[n][0] - mi),
      (ij[n][1] - mj),
    ]);
    const uW = un.map(([i, j]) => [i * bl.a.x + j * bl.b.x, i * bl.a.z + j * bl.b.z]);
    let dot = 0, crs = 0;
    for (let n = 0; n < vs.length; n++) {
      const px = vs[n].x - bl.mx0, pz = vs[n].z - bl.mz0;
      dot += uW[n][0] * px + uW[n][1] * pz;
      crs += uW[n][0] * pz - uW[n][1] * px;
    }
    const useAlign = align > 0;
    const th = useAlign ? Math.atan2(crs, dot) : 0;   // u → p 的最优旋转（align=0 时关掉）
    const cs = Math.cos(th), sn = Math.sin(th);
    /* 再给一个**均匀缩放**（等比缩放不改角度 → 还是正方形）：松弛后的补丁实际格距和
     * L=√(平均面积) 差一档时，光转不平移不掉的残差会全砸到缝上。s 由最小二乘定，
     * 夹在 0.7–1.4 之间（不许靠缩放把补丁撑成两倍去"盖住"缝）。 */
    let num = 0, den = 0;
    for (let n = 0; n < vs.length; n++) {
      const rx = uW[n][0] * cs - uW[n][1] * sn;
      const rz = uW[n][0] * sn + uW[n][1] * cs;
      num += rx * (vs[n].x - bl.mx0) + rz * (vs[n].z - bl.mz0);
      den += rx * rx + rz * rz;
    }
    const sc = useAlign && den > 1e-12 ? Math.min(1.4, Math.max(0.7, num / den)) : 1;
    if (useAlign) info.alignScale = Math.max(info.alignScale, Math.abs(sc - 1));
    const A = { x: (bl.a.x * cs - bl.a.z * sn) * sc, z: (bl.a.x * sn + bl.a.z * cs) * sc };
    const B = { x: (bl.b.x * cs - bl.b.z * sn) * sc, z: (bl.b.x * sn + bl.b.z * cs) * sc };
    if (useAlign) info.alignDeg = Math.max(info.alignDeg, (Math.abs(th) * 180) / Math.PI);
    /* r267 试过「整数相位对齐」：按块内平均残差在 (A,B) 基里取整平移。实测 phase 恒为 0 ——
     * 形心锚定（mx0,mz0 取块内均值、ij 也去掉均值）已经把平均平移吃掉，均值里没有相位信息。
     * 要真做相位得按「与邻块缝上的对应点」求，属另一件事，本轮不做（别留死代码）。 */
    const copy = new Map();
    /* 块内每个顶点被几个格用到（四边格内部点恒为 4；边界点 ≤3 或与块外共用） */
    const occIn = new Map();
    for (const c of cells) for (const v of c) occIn.set(v, (occIn.get(v) || 0) + 1);
    /* 第 327 轮：**整数相位对齐**（`phase` = 搜索半径，0 关）。
     * 病根不是填法也不是位移封顶，而是**相位**：每块补丁各自把形心锚到自己的正交基上，
     * 两块补丁沿公共方向差了几格整数，缝上的同一个原始顶点就被放到隔 2.8–3.7 格的位置。
     * r323 的 `slitWeld` 量到「刀片」三边 3.75/2.78/1.00、面积 0.36 格² —— 那就是两条共线边
     * 沿缝错开 3 格的零宽长缝，任何填法都只能填出薄片。r267 注释里「要真做相位得按缝上对应点
     * 求」说的就是这里，本轮补上：整格平移**不改角度**（格点还是格点，正方一格不歪），
     * 所以是纯收益 —— 代价只在"补丁整体挪几格"，而锚点本来就任意。 */
    let phaseI = 0, phaseJ = 0;
    const phaseRad = Math.max(0, Math.round(phase));
    if (phaseRad > 0 && phaseRef.size > 0) {
      const bnd = [];
      for (let n = 0; n < vs.length; n++) {
        const v = vs[n];
        const inside = occIn.get(v) || 0;
        if (!(inside < 4 || (globalOcc.get(v) || 0) > inside)) continue;
        const r = phaseRef.get(v);
        if (r) bnd.push([n, r]);
      }
      if (bnd.length > 0) {
        let best = Infinity;
        for (let di = -phaseRad; di <= phaseRad; di++) {
          for (let dj = -phaseRad; dj <= phaseRad; dj++) {
            let c = 0;
            for (const [n, r] of bnd) {
              const tx = bl.mx0 + (un[n][0] + di) * A.x + (un[n][1] + dj) * B.x;
              const tz = bl.mz0 + (un[n][0] + di) * A.z + (un[n][1] + dj) * B.z;
              c += (tx - r.x) ** 2 + (tz - r.z) ** 2;
              if (c >= best) break;
            }
            if (c < best) { best = c; phaseI = di; phaseJ = dj; }
          }
        }
        info.phaseBlocks++;
        info.phaseShift = Math.max(info.phaseShift, Math.hypot(phaseI, phaseJ));
      }
    }
    const offX = phaseI * A.x + phaseJ * B.x;
    const offZ = phaseI * A.z + phaseJ * B.z;
    /* 第 274 轮：**先算整块的目标位置，再按块封顶位移**。
     * 病根（见 `snapCap` 注释）：个别补丁被整数格点吸附到离原位 3–4.5 格的地方，缝上就出现
     * 「两条边共线、沿缝错开 3 格」的**零宽长缝**，任何三角剖分都只能填出面积为 0 的针。
     * 位移是块级量，所以先取全块最大位移，超限就整块按比例收（`pull` 的块级语义），
     * 而不是逐点夹（逐点夹会把方块捏歪）。 */
    const tgt = [];
    let maxFull = 0;
    for (let n = 0; n < vs.length; n++) {
      const tx = bl.mx0 + un[n][0] * A.x + un[n][1] * B.x + offX;
      const tz = bl.mz0 + un[n][0] * A.z + un[n][1] * B.z + offZ;
      tgt.push([tx, tz]);
      maxFull = Math.max(maxFull, Math.hypot(tx - vs[n].x, tz - vs[n].z));
    }
    const cellBlk = Math.hypot(A.x, A.z) || 1;
    let kBlk = k;
    if (snapCapCell > 0 && maxFull > snapCapCell * cellBlk) {
      kBlk = k * ((snapCapCell * cellBlk) / maxFull);
      info.snapCapped++;
      info.snapMaxBefore = Math.max(info.snapMaxBefore, +(maxFull / cellBlk).toFixed(3));
      info.snapMaxAfter = Math.max(info.snapMaxAfter, +((maxFull * (kBlk / k)) / cellBlk).toFixed(3));
    }
    info.snapWorst = Math.max(info.snapWorst, +(maxFull / cellBlk).toFixed(3));
    /* 相位锚：把本块**边界顶点**的目标位置登记下来，供后续块对齐（先落位的块当基准，
     * 大补丁先来 → 锚点稳定；只登记边界点，内部点邻居用不到）。 */
    if (phaseRad > 0) {
      for (let n = 0; n < vs.length; n++) {
        const v = vs[n];
        const inside = occIn.get(v) || 0;
        if (!(inside < 4 || (globalOcc.get(v) || 0) > inside)) continue;
        if (!phaseRef.has(v)) phaseRef.set(v, { x: tgt[n][0], z: tgt[n][1] });
      }
    }
    for (let n = 0; n < vs.length; n++) {
      const v = vs[n];
      const [tx, tz] = tgt[n];
      /* 边界折中（第 268 轮，默认关）：边界顶点只挪 (1-edge) 的比例，缝宽随之等比收窄 */
      let kk = kBlk;
      if (edgeK > 0) {
        const inside = occIn.get(v) || 0;
        const isEdge = inside < 4 || (globalOcc.get(v) || 0) > inside;
        if (isEdge) { kk = kBlk * (1 - edgeK); info.edgeVerts++; }
      }
      const x = v.x + (tx - v.x) * kk, z = v.z + (tz - v.z) * kk;
      const d = Math.hypot(x - v.x, z - v.z);
      info.maxMove = Math.max(info.maxMove, d);
      const full = Math.hypot(tx - v.x, tz - v.z);
      info.edgeRelief = Math.max(info.edgeRelief, full - d);
      let obj = v;
      if (d >= 1e-9) {
        obj = { id: nextId++, x, z, q: v.q, r: v.r };
        info.splitVerts++;
      }
      copy.set(v, obj);
      /* 第 267 轮：记下「同一原始顶点被各块补丁放到了哪」——焊接判定要按顶点看，不能按边看
       * （按边焊会在顶点处掐出非流形）。 */
      const rec = sidesAt.get(v);
      if (rec) rec.push({ obj, x, z }); else sidesAt.set(v, [{ obj, x, z }]);
    }
    for (const c of cells) {
      const pts = c.map((v) => copy.get(v) || v);
      /* 顶点一个都没动的格子也要带上块号：否则 `patchLayout` 会把「没位移的那几格」
       * 当成另一块补丁（读数虚高）。 */
      pts.familyDeg = c.familyDeg;    // patchLayout 按这个字段分组，副本格必须带上
      /* 第 259 轮：缝带把「四边↔四边」的直接邻接切断了，`patchLayout` 靠共边连通分组会
       * 把一块补丁读成两块（r258 实测 6→12）。这里把生成期的块号写在格上，读侧优先用它。 */
      pts.patchBlock = blockNo;
      const moved = pts.some((p, i) => p !== c[i]);
      mapped.set(c, pts);
      if (moved) info.patchedQuads++;
    }
    // 格距读数：|a| = L（面积守恒的单格边长），bandWidth 用它的均值折成「格」
    info.cellSize = (info.cellSize * blockNo + Math.hypot(A.x, A.z)) / (blockNo + 1);
    blockNo++;
  }
  if (mapped.size === 0) return { polys, verts, info };
  /* 没换基的格子也要**拷数组**：后面压实会改写元素，不能动到入参 */
  const out = polys.map((p) => {
    const m = mapped.get(p);
    if (m) return m;
    const c = p.slice();
    c.familyDeg = p.familyDeg;
    return c;
  });

  /* ②b 焊接贴合级裂口（第 267 轮）：
   * 同一原始顶点上，各块补丁的落点若相差 ≤ weld 格，就合成一个顶点（取均值）——两侧本来就是
   * 同一条缝，不需要三角带。按**顶点**判、不按边判：按边焊会让顶点处只剩一半邻边被合并，
   * 掐出非流形。留在外面的（没换基的三角格/四边格）仍用原始位置，所以原始位置也算一侧。 */
  const weldMap = new Map();
  const tol = Math.max(0, weld) * (info.cellSize || 0);
  if (tol > 0) {
    info.weldTol = +tol.toFixed(4);
    const outside = new Set();
    polys.forEach((p, pi) => { if (!mapped.has(p)) for (const v of p) outside.add(v); });
    for (const [v, sides] of sidesAt) {
      /* 每个落点都带**顶点对象**（第 270 轮）：旧版把"原始位置"只当坐标点塞进来，
       * 焊接时按「全体两两最大间距 ≤ tol」一刀切 —— 一个顶点只要有一侧离得远就整组不焊，
       * 另外两侧明明贴在一起也留着缝 → 那条缝填出来的就是一根针（一侧端帽厚度 ≈0）。
       * 改成**按距离聚类**：贴在一起的先焊，离群的各自留着，各自与本侧做缝带。 */
      const pts = sides.map((s) => ({ obj: s.obj, x: s.x, z: s.z }));
      if (outside.has(v)) pts.push({ obj: v, x: v.x, z: v.z });
      if (pts.length < 2) continue;
      if (!weldCluster) {
        /* 旧口径（r267）：全体两两最大间距 ≤ tol 才焊，否则整组留缝 —— 只作对照档 */
        let spread = 0;
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
          spread = Math.max(spread, Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z));
        }
        if (spread > tol) continue;
        let ax = 0, az = 0;
        for (const p of pts) { ax += p.x; az += p.z; }
        const W = { id: nextId++, x: ax / pts.length, z: az / pts.length, q: v.q, r: v.r };
        weldMap.set(v, W);
        for (const s of sides) weldMap.set(s.obj, W);
        info.weldVerts++;
        continue;
      }
      /* 连通分量（并查集）：两两距离 ≤ tol 即同组 */
      const par = pts.map((_, i) => i);
      const find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        if (Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > tol) continue;
        const a = find(i), b = find(j);
        if (a !== b) par[b] = a;
      }
      const groups = new Map();
      for (let i = 0; i < pts.length; i++) {
        const g = find(i);
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(pts[i]);
      }
      if (weldCluster) info.weldGroups++;
      for (const g of groups.values()) {
        if (g.length < 2) continue;
        /* 并查集链式合并会让「A≈B、B≈C、A 离 C 远」也焊成一点 → 超 tol 的组退化成整组均值，
         * 只在该组直径确实 ≤ tol 时才焊（簇不能跨过缝宽） */
        let dia = 0;
        for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
          dia = Math.max(dia, Math.hypot(g[i].x - g[j].x, g[i].z - g[j].z));
        }
        if (dia > tol) continue;
        let ax = 0, az = 0;
        for (const p of g) { ax += p.x; az += p.z; }
        const W = { id: nextId++, x: ax / g.length, z: az / g.length, q: v.q, r: v.r };
        for (const p of g) weldMap.set(p.obj, W);
        info.weldVerts++;
      }
    }
  }
  const res = (p) => weldMap.get(p) || p;
  info.weldEdges = 0;
  info.weldCluster = weldCluster ? 1 : 0;

  /* ③ 按原始边找裂口：同一 key 的两侧现在可能用不同顶点对象 */
  const ekey = (a, b) => {
    const ra = res(a), rb = res(b);
    return ra.id < rb.id ? ra.id * 1e6 + rb.id : rb.id * 1e6 + ra.id;
  };
  const sidesOf = new Map();
  polys.forEach((p, pi) => {
    const np = out[pi];
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      const kk = ekey(p[i], p[j]);
      const rec = { a: np[i], b: np[j], oa: p[i], ob: p[j] };
      const list = sidesOf.get(kk);
      if (list) list.push(rec); else sidesOf.set(kk, [rec]);
    }
  });
  const area2 = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  const triArea = (p) => Math.abs(area2(p[0], p[1], p[2])) / 2;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const band = [];
  const tags = [];      // 与 band 平行：这条缝带三角来自哪种裂口（诊断用）
  const widths = [];    // 每条裂口两侧对应点的间距（世界单位），bandWidth 用
  let slivers = 0;
  /* 第 274 轮诊断档（probe=N 时记前 N 条四边裂口的真实形状）：r270 把病根写成
   * 「长 1 格 / 厚 0.07 格、端帽 1.556 vs 0.446」的扭结平行四边形，但那是**单个样本**；
   * 要定解（插点方向 / 插几点 / 要不要修边）必须知道全体四边裂口的四条边到底长什么样。
   * 只读，默认 0 不花任何代价。 */
  const probes = [];
  const rungCache = new Map();   // 横档细分点缓存（key = 顶点对），相邻裂口共用同一批点
  const segCross = (p1, p2, p3, p4) => {
    const d = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
    return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
  };
  info.seamCross = 0;
  for (const list of sidesOf.values()) {
    if (list.length !== 2) continue;                    // 边界/外圈：单侧，没有裂口
    const [s0, s1] = list;
    /* 焊接后两侧可能已经是同一个顶点对象 → 这条缝就是「焊死的」，不进 band */
    const a0 = res(s0.a), b0 = res(s0.b), a1 = res(s1.a), b1 = res(s1.b);
    const raw = [a0, b0, a1, b1];                       // 与 s0 的边向一致
    /* 焊接前这条边是否真有裂口（两侧顶点本来就不同）。只有「真裂口被焊死」才计入 weldEdges，
     * 否则「本来就没裂、只是顶点对象被合并」也会被算进去（r267 首版就这样虚报成 851 条）。 */
    const gapBefore = s0.a !== s1.b || s0.b !== s1.a;
    const ring = [];
    for (const v of raw) if (ring[ring.length - 1] !== v) ring.push(v);
    while (ring.length > 1 && ring[0] === ring[ring.length - 1]) ring.pop();
    const uniq = new Set(ring);
    if (uniq.size < 3) {
      if (gapBefore) info.weldEdges++;
      continue;
    }
    info.bandEdges++;
    const crossed = segCross(a0, b0, a1, b1);
    if (crossed) info.seamCross++;
    const tag = (ring.length === 3 ? 'tri' : 'quad') + (crossed ? '-x' : '');
    /* 缝宽 = s1 是 s0 的反向边 → 对应关系是 (s0.a ↔ s1.b, s0.b ↔ s1.a)。 */
    widths.push(Math.max(dist(a0, b1), dist(b0, a1)));
    if (ring.length === 3) {
      const t = [ring[0], ring[1], ring[2]];
      if (triArea(t) < 1e-9) { slivers++; continue; }
      if (area2(t[0], t[1], t[2]) < 0) t.reverse();     // polys 约定正面积
      band.push(t); tags.push(tag);
      continue;
    }
    /* 近共线退化（第 274 轮）：4 点鞋带面积 < 0.02 格² → 两侧边在同一条直线上、只沿缝错开，
     * 中间没有面积可填。这种缝填出来的两片面积≈0（隐形），记数即可，不做特殊处理。 */
    let degenShoe = Infinity;
    {
      const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
      let sh = 0;
      for (let i = 0; i < 4; i++) {
        const p = ring[i], q = ring[(i + 1) % 4];
        sh += (p.x - ring[0].x) * (q.z - ring[0].z) - (q.x - ring[0].x) * (p.z - ring[0].z);
      }
      degenShoe = Math.abs(sh) / 2 / cs / cs;
      if (degenShoe < 0.02) info.degenerate++;
    }
    /* 第 278 轮取舍实验（`slitWeld` 格，默认 0 关）：**区域本身没有面积，就别硬填**。
     * 实测背景：r276 之后剩下的 66 片可见针量下来是「刀片」形（三边 3.75/2.78/1.00 格、面积
     * 0.36 格²、厚 0.32 格），而 `flipMaxEdge` 限制翻转只会更多更差（66→123/205/288）——
     * 说明针不是填法/翻法造成的，是**退化缝（两侧边共线、只沿缝错开 2–3 格）本身**被硬填成薄片。
     * 做法：退化缝若**一端帽已贴合（≤ slitWeld 格）**，就把这对同源顶点焊成一个，该缝**不补带**。
     * 区域面积为 0 → 屏幕上无洞；剩下的那一端仍是 2–3 格的共线裂缝（零宽，视觉不可见）。
     * 这里只登记焊点（进 weldMap），真正的顶点合并在末尾压实阶段完成，拓扑不变形。 */
    let weldedSlit = false;
    if (slitWeld > 0 && degenShoe < 0.02 && ring.length === 4) {
      const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
      const capA = dist(ring[0], ring[3]), capB = dist(ring[1], ring[2]);
      const pair = capA <= capB ? [ring[0], ring[3]] : [ring[1], ring[2]];
      if (Math.min(capA, capB) <= slitWeld * cs && !weldMap.has(pair[0]) && !weldMap.has(pair[1])) {
        const W = { id: nextId++, x: (pair[0].x + pair[1].x) / 2, z: (pair[0].z + pair[1].z) / 2, q: pair[0].q, r: pair[0].r };
        weldMap.set(pair[0], W); weldMap.set(pair[1], W);
        weldedSlit = true;
        info.slitWelded++;
      }
    }
    if (weldedSlit) continue;   // 零面积区不补带
    /* 四边裂口：两条对角线里取「两片较小面积更大」的那条，避开针状三角 */
    const d1 = { t: [[ring[0], ring[1], ring[2]], [ring[0], ring[2], ring[3]]] };
    const d2 = { t: [[ring[0], ring[1], ring[3]], [ring[1], ring[2], ring[3]]] };
    const score = (d) => Math.min(...d.t.map((t) => triArea(t)));
    const pick = score(d1) >= score(d2) ? d1 : d2;
    if (probe && probes.length < probe) {
      const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
      const o = ring[0];
      let shoelace = 0;
      for (let i = 0; i < 4; i++) {
        const p = ring[i], q = ring[(i + 1) % 4];
        shoelace += (p.x - o.x) * (q.z - o.z) - (q.x - o.x) * (p.z - o.z);
      }
      probes.push({
        c: ring.map((v) => [+((v.x - o.x) / cs).toFixed(3), +((v.z - o.z) / cs).toFixed(3)]),
        /* 原始顶点 id 对照：判断两侧到底是「同一条边反向」还是「配对错了」 */
        oid: [s0.oa.id, s0.ob.id, s1.oa.id, s1.ob.id],
        og: [[s0.oa.q, s0.oa.r], [s0.ob.q, s0.ob.r], [s1.oa.q, s1.oa.r], [s1.ob.q, s1.ob.r]],
        w0: +(dist(a0, b1) / cs).toFixed(3),
        w1: +(dist(b0, a1) / cs).toFixed(3),
        x: crossed ? 1 : 0,
        capA: +(dist(ring[0], ring[3]) / cs).toFixed(3),
        capB: +(dist(ring[1], ring[2]) / cs).toFixed(3),
        e0: +(dist(ring[0], ring[1]) / cs).toFixed(3),
        e1: +(dist(ring[2], ring[3]) / cs).toFixed(3),
        rung: +(Math.min(dist(ring[1], ring[2]), dist(ring[3], ring[0])) / cs).toFixed(3),
        shoe: +(Math.abs(shoelace) / 2 / cs / cs).toFixed(4),
        pick: +(score(pick) / cs / cs).toFixed(4),
      });
    }
    /* 第 278 轮取舍实验（`stripSub` 格，默认 0 关）：**宽缝沿缝细分**，不整块硬填。
     * 本轮把剩下的 66 片可见针量到底（`needleProbe`）：三边 3.75/2.78/1.00 格、面积 0.36 格²，
     * 而 `probe` 里对应的裂口是一条**1.0 × 3.7 格的歪平行四边形**（两边 1.02/1.00 格近乎平行，
     * 两条横档 3.75/3.61 格，夹角 21°）—— 也就是说针不是「零宽退化缝」（那批只有 24 条、`slitWeld`
     * 焊到 2 格也只减 4 片），而是**宽缝的两片斜三角形之一与另一条边几乎共线**（2.78 + 1.00 = 3.78 ≈ 3.75）。
     * 对策：横档（rung，同源顶点两侧的连线）长度超过 `stripSub` 格时，把两条横档各按 ≈1 格细分，
     * 沿缝拉成一条**拉链带**（zipper），每片三角都回到格级；**补丁顶点一个都不动**（角偏差不会变）。
     * 横档细分点按「顶点对」缓存 → 相邻两条裂口共用同一批点，不会出 T 型接点。 */
    const rungOf = (u, v) => {
      const key = u.id < v.id ? `${u.id}:${v.id}` : `${v.id}:${u.id}`;
      let arr = rungCache.get(key);
      if (!arr) {
        const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
        const n = Math.max(1, Math.round(dist(u, v) / cs));
        arr = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          arr.push(i === 0 ? u : i === n ? v
            : { id: nextId++, x: u.x + (v.x - u.x) * t, z: u.z + (v.z - u.z) * t, q: u.q, r: u.r });
        }
        rungCache.set(key, arr);
      }
      return arr[0] === u ? arr : [...arr].reverse();
    };
    const rA = (stripSub > 0 && ring.length === 4) ? dist(ring[1], ring[2]) : 0;   // 横档 b0↔a1
    const rB = (stripSub > 0 && ring.length === 4) ? dist(ring[3], ring[0]) : 0;   // 横档 a0↔b1
    if (stripSub > 0 && Math.max(rA, rB) > stripSub * (info.cellSize || 1)) {
      const A = rungOf(ring[1], ring[2]);   // b0 → a1
      const B = rungOf(ring[0], ring[3]);   // a0 → b1
      const nA = A.length - 1, nB = B.length - 1;
      let i = 0, j = 0;
      while (i < nA || j < nB) {
        const ta = (i + 1) / nA, tb = (j + 1) / nB;
        let t;
        if (j >= nB || (i < nA && ta <= tb)) { t = [A[i], B[j], A[i + 1]]; i++; }
        else { t = [A[i], B[j], B[j + 1]]; j++; }
        if (triArea(t) < 1e-9) continue;
        if (area2(t[0], t[1], t[2]) < 0) t.reverse();
        band.push(t); tags.push(tag);
      }
      info.stripFills++;
      continue;
    }
    /* 第 270 轮：试过「针状裂口绕形心扇成 4 片」，**实测更差**（p90 35.68 → 50.72、
     * max 2747 → 38387，缝带 1608 → 1730 片）：薄四边形的形心就落在「腰」上，扇出来的
     * 三角反而更细。已回滚，别再走这条。真正的病根见下面 needleSample 的读数。 */
    for (const t of pick.t) {
      if (triArea(t) < 1e-9) { slivers++; continue; }
      if (area2(t[0], t[1], t[2]) < 0) t.reverse();
      band.push(t); tags.push(tag);
    }
  }
  /* ③b 非流形守卫（第 259 轮）：相邻裂口补出的三角会共用一条边，r258 实测 7 条边被
   * 3–4 个面共用。逐条收，某条边已满 2 面就整片丢（记 bandDrop），不为「补满」留非流形。 */
  const ecount = new Map();
  for (const p of out) for (let i = 0; i < p.length; i++) {
    const kk = ekey(p[i], p[(i + 1) % p.length]);
    ecount.set(kk, (ecount.get(kk) || 0) + 1);
  }
  const kept = [];
  const keptTags = [];
  for (let ti = 0; ti < band.length; ti++) {
    const t = band[ti];
    const ks = [ekey(t[0], t[1]), ekey(t[1], t[2]), ekey(t[2], t[0])];
    if (ks.some((kk) => (ecount.get(kk) || 0) >= 2)) { info.bandDrop++; continue; }
    for (const kk of ks) ecount.set(kk, (ecount.get(kk) || 0) + 1);
    kept.push(t); keptTags.push(tags[ti]);
  }
  /* ③c 缝带内部 Lawson 边翻转（第 276 轮）。
   * 为什么换到这里：r274/r276 把两个旋钮都量到头了 —— 位移封顶 `snapCap>0` 一律把补丁内角
   * 从 0° 打到 19–24°，`weld` 0.5→1.5 只把可见针 341→313 却让角偏差 p90 0°→10.7°。
   * 病根是**每一条裂口各自独立填两片三角**：邻接两条裂口的填法互不相干，两条填出来的三角
   * 共用一条边时那条边可能是个烂对角线（r274 看到的「放射状长针扇形」就是这么来的）。
   * 缝带内部的边只要两侧都是缝带三角，就是**自由的**：翻这条边不增删顶点、不动补丁格、
   * 不产生 T 型接点，只能改这两片三角的形状 —— 于是按 Lawson（每次翻到最小角变大）迭代。
   * 只翻「两侧都是缝带」的内部边：碰补丁格/单侧的边一律不动（那是边界，翻了会改外轮廓）。*/
  if (flipPasses > 0) {
    const minAngleDeg = (t) => {
      const A = dist(t[1], t[2]), B = dist(t[0], t[2]), C = dist(t[0], t[1]);
      const ang = (x, y, z) => {
        const c = (y * y + z * z - x * x) / (2 * y * z);
        return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
      };
      return Math.min(ang(A, B, C), ang(B, A, C), ang(C, A, B));
    };
    let totalFlips = 0;
    for (let pass = 0; pass < flipPasses; pass++) {
      /* 每次重算「边 → 面」，因为上一轮翻动会改连通关系 */
      const faceOf = new Map();
      for (let i = 0; i < kept.length; i++) {
        const t = kept[i];
        for (let e = 0; e < 3; e++) {
          const kk = ekey(t[e], t[(e + 1) % 3]);
          const arr = faceOf.get(kk);
          if (arr) arr.push(i); else faceOf.set(kk, [i]);
        }
      }
      let flips = 0;
      for (const [kk, faces] of faceOf) {
        if (faces.length !== 2) continue;
        const i0 = faces[0], i1 = faces[1];
        const t0 = kept[i0], t1 = kept[i1];
        /* 找共用边两端 a,b 与两侧的对顶点 p,q */
        let a = null, b = null;
        for (let e = 0; e < 3; e++) {
          if (ekey(t0[e], t0[(e + 1) % 3]) === kk) { a = t0[e]; b = t0[(e + 1) % 3]; break; }
        }
        if (!a) continue;
        /* 同一轮里前面的翻转会换掉 `kept[i]` 的内容，`faceOf` 是轮初快照 → 索引可能已经
         * 指向别的三角。必须确认两个面**都真的含这条边**，否则 p/q 会取错，翻出重叠三角
         * （第 276 轮首版就这样把非流形边从 0 顶到 23）。 */
        if (!t1.includes(a) || !t1.includes(b)) continue;
        const inEdge = (v) => v === a || v === b;
        const p = t0.find((v) => !inEdge(v));
        const q = t1.find((v) => !inEdge(v));
        if (!p || !q || p === q) continue;
        /* 新对角线不能已存在（否则那条边会被 3 个面共用） */
        if ((ecount.get(ekey(p, q)) || 0) >= 1) continue;
        /* 两个新三角都必须正面积（凸四边形），且绕序与 t0 一致 */
        const sign = Math.sign(area2(t0[0], t0[1], t0[2])) || 1;
        let n1 = [b, p, q], n2 = [p, a, q];
        if (Math.sign(area2(n1[0], n1[1], n1[2])) !== sign) n1 = [b, q, p];
        if (Math.sign(area2(n2[0], n2[1], n2[2])) !== sign) n2 = [p, q, a];
        const ar1 = area2(n1[0], n1[1], n1[2]) * sign, ar2 = area2(n2[0], n2[1], n2[2]) * sign;
        if (ar1 <= 1e-12 || ar2 <= 1e-12) continue;
        /* 第 278 轮：**翻转不许把三角拉长到跨两三条缝**。r276 的 Lawson 只按最小角判，
         * 而零宽退化缝的原始两片三角最小角 ≈0°，翻完之后哪怕是一根「长 3 格、厚 0.3 格」的
         * 刀片也算「变好」→ 66 片可见针里 35 片是这么来的（实测样本 3.75/2.775/1.0、面积 0.36 格²）。
         * 片内那条绿带全是**格级**三角（最长边 ≈1 格），所以给新三角加一条最长边上限：
         * 超过 `flipMaxEdge` 格一律不翻。默认 0 = 关（r276 行为不变）。 */
        if (flipMaxEdge > 0) {
          const lim = flipMaxEdge * (info.cellSize > 1e-9 ? info.cellSize : 1);
          const longest = (t) => Math.max(dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0]));
          if (longest(n1) > lim || longest(n2) > lim) continue;
        }
        const before = Math.min(minAngleDeg(t0), minAngleDeg(t1));
        const after = Math.min(minAngleDeg(n1), minAngleDeg(n2));
        if (!(after > before + 1e-6)) continue;
        kept[i0] = n1; kept[i1] = n2;
        keptTags[i0] = 'flip'; keptTags[i1] = 'flip';
        ecount.set(kk, (ecount.get(kk) || 2) - 2);
        ecount.set(ekey(p, q), 2);
        flips++; totalFlips++;
      }
      if (!flips) break;
    }
    info.flipsBand = totalFlips;
  }
  const aspects = [];
  info.needleByTag = {};
  /* 第 274 轮：针状度**必须按面积分开看**。实测最差的那批裂口是 4 点近共线
   * （sin 0.0013、面积 0.0032 格²）的**零宽长缝**——两侧边同一条直线上、沿缝错开 2–3 格，
   * 中间根本没有面积。这种缝填出来的针面积≈0，屏幕上不可见，但会把 aspect 统计顶到几百。
   * 真正影响观感的是「有面积 + 细长」的三角，所以分开记：
   *   visible = aspect > 8 且面积 ≥ 0.05 格²（能看到一根薄片）
   *   slit    = aspect > 8 且面积 < 0.05 格²（隐形缝，拓扑需要但视觉为 0） */
  info.needleVisible = 0;
  info.needleSlit = 0;
  /* 第 278 轮只读诊断（`needleProbe=N`，默认 0）：r276 把可见针压到 66 片后，只剩「几何楔子」一句
   * 结论，但**楔子的形状没人量过** —— 是「一端宽一端 0 的三角形」还是「两腰近乎平行、被拉长 3 格
   * 的薄平行四边形」，决定下一步该不该动顶点。这里把前 N 片可见针的三边（按格）与面积记下来，
   * 只读，不改任何几何。 */
  const needleSamples = [];
  const cellA = (info.cellSize > 1e-9 ? info.cellSize : 1) ** 2;
  for (let ti = 0; ti < kept.length; ti++) {
    const t = kept[ti];
    /* 针状度 = 最长边 ÷ 该边上的高（正三角 1.15；>8 就是一根针） */
    const e = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];
    const lg = Math.max(...e);
    const A2 = triArea(t) * 2;
    const asp = A2 > 1e-12 ? lg / (A2 / lg) : 999;
    aspects.push(asp);
    if (asp > 8) {
      const tg = keptTags[ti];
      info.needleByTag[tg] = (info.needleByTag[tg] || 0) + 1;
      if (triArea(t) >= 0.05 * cellA) info.needleVisible++;
      else info.needleSlit++;
      if (needleProbe && triArea(t) >= 0.05 * cellA && needleSamples.length < needleProbe) {
        const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
        const es = e.map((x) => +(x / cs).toFixed(3)).sort((a, b) => b - a);
        needleSamples.push({ e: es, a: +(triArea(t) / cellA).toFixed(4), asp: +asp.toFixed(2), tag: tg });
      }
    }
  }
  band.length = 0;
  for (const t of kept) band.push(t);
  const pct = (arr, q) => {
    if (arr.length === 0) return 0;
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))];
  };
  const cell = info.cellSize > 1e-9 ? info.cellSize : 1;
  info.bandWidth = widths.length
    ? { p50: +(pct(widths, 0.5) / cell).toFixed(3), p90: +(pct(widths, 0.9) / cell).toFixed(3), max: +(Math.max(...widths) / cell).toFixed(3), cells: widths.length }
    : null;
  info.bandAspect = aspects.length
    ? { p50: +pct(aspects, 0.5).toFixed(2), p90: +pct(aspects, 0.9).toFixed(2), max: +Math.max(...aspects).toFixed(2) }
    : null;
  info.cellSize = +cell.toFixed(4);
  info.bandCells = band.length;
  info.slivers = slivers;
  if (probe) info.probe = probes;
  if (needleProbe) info.needleSamples = needleSamples;

  const all = band.length ? out.concat(band) : out;
  /* ④ 压实顶点表：只留**被引用到**的对象，id 按首次出现重编 0..n-1（数组下标 === id，
   * 有些模块直接拿 id 当下标用，别留空洞）。 */
  const seen = new Map();
  const finalVerts = [];
  for (const p of all) {
    for (let i = 0; i < p.length; i++) {
      const v = res(p[i]);          // 焊死的顶点在这里落到同一个对象上
      let nv = seen.get(v);
      if (!nv) {
        nv = { id: finalVerts.length, x: v.x, z: v.z, q: v.q, r: v.r };
        seen.set(v, nv);
        finalVerts.push(nv);
      }
      p[i] = nv;
    }
  }
  info.verts = finalVerts.length;
  for (const p of all) if (signedArea(p) < -1e-9) info.flips++;   // 反向格（应当为 0）
  return { polys: all, verts: finalVerts, info };
}

/** 四边格第一条边的方向，折到 0–90°（与 grid-wireframe.cellAxisDeg 同式）。 */
function axisDegOf(pts) {
  const a = pts[0], b = pts[1];
  const ang = (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI;
  return ((ang % 90) + 90) % 90;
}

/**
 * 每个面趋向自己的正多边形：把各角相对形心的偏移反向旋转 i·2π/n 后取平均
 * （就是最佳拟合的正 n 边形），再把每个角拉向对应的位置。外圈顶点钉住。
 * n = 4 时与原来的"最佳拟合正方形"完全一样。
 */
/**
 * 每个面趋向自己的正多边形：把各角相对形心的偏移反向旋转 i·2π/n 后取平均
 * （就是最佳拟合的正 n 边形），再把每个角拉向对应的位置。外圈顶点钉住。
 * n = 4 时与原来的"最佳拟合正方形"完全一样。
 *
 * areaPull（第 117 轮，1302686201401442309）：拟合出来的正多边形半径是「当前偏移的均值」，
 * 一旦邻格/边界把它挤小，它只会照着更小的半径继续拟合 —— 面积就这么丢了（实测最狠的一格
 * 收缩到原始点阵的 0.46×，正是片里「没翻折的邻格被拉长去补缺口」的另一半）。
 * areaPull > 0 时把目标半径朝「与该格原始点阵面积相等的正 n 边形半径」拉：
 *   R_want = √(2·A_raw / (n·sin(2π/n)))
 * 外圈仍钉住（钉点的位移为 0），所以块边界的位置一点不变 → 接缝照样是 0。
 * areaPull = 0 时与旧行为逐位一致（其它调用方不传，行为不变）。
 */
function relaxPolygons(polys, verts, passes, areaPull = 0, axisTargets = null) {
  const fx = new Float64Array(verts.length), fz = new Float64Array(verts.length), fn = new Float64Array(verts.length);
  const pull = Number.isFinite(areaPull) && areaPull > 0 ? Math.min(1, areaPull) : 0;
  let wantR = null;
  if (pull > 0) {
    wantR = polys.map((pg) => {
      const n = pg.length;
      const A = Math.abs(signedArea(pg.map((p) => ({ x: p.x, z: p.z }))));
      return A > 0 ? Math.sqrt((2 * A) / (n * Math.sin((2 * Math.PI) / n))) : 0;
    });
  }
  for (let pass = 0; pass < passes; pass++) {
    fx.fill(0); fz.fill(0); fn.fill(0);
    for (let pi = 0; pi < polys.length; pi++) {
      const pg = polys[pi], n = pg.length;
      let cx = 0, cz = 0;
      for (const p of pg) { cx += p.x; cz += p.z; }
      cx /= n; cz /= n;
      let vx = 0, vz = 0;
      for (let i = 0; i < n; i++) {
        const a = -(i * 2 * Math.PI) / n, ca = Math.cos(a), sa = Math.sin(a);
        const ox = pg[i].x - cx, oz = pg[i].z - cz;
        vx += ox * ca - oz * sa; vz += ox * sa + oz * ca;
      }
      vx /= n; vz /= n;
      if (pull > 0 && wantR) {
        const fitR = Math.hypot(vx, vz), R = wantR[pi];
        if (fitR > 1e-9 && R > 1e-9) {
          const k2 = 1 + (R / fitR - 1) * pull;
          vx *= k2; vz *= k2;
        }
      }
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n, ca = Math.cos(a), sa = Math.sin(a);
        const tx = vx * ca - vz * sa, tz = vx * sa + vz * ca;
        const p = pg[i];
        fx[p.id] += cx + tx - p.x; fz[p.id] += cz + tz - p.z; fn[p.id] += 1;
      }
    }
    const k = pass < passes * 0.5 ? 0.45 : 0.3;
    for (const v of verts) {
      if (v.pinned || fn[v.id] === 0) continue;
      v.x += (fx[v.id] / fn[v.id]) * k;
      v.z += (fz[v.id] / fn[v.id]) * k;
    }
  }
}

/**
 * 交给体素图：任意多边形的格子。
 *   cell.n            角数（3 或 4）
 *   cell.pts[i]       第 i 个角（共享顶点），边 i = pts[i] → pts[(i+1)%n]
 *   edgeNeighbors[i]  边 i 另一侧的格子（-1 = 外圈）
 *   edgeTwins[i]      同一条边在邻居里的序号（半边结构的 twin，1458921394855718917）
 */
function finishGrid(polys, verts, { radius, hexSize, kind, triangles }) {
  const ekey = (a, b) => (a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id);
  const cells = polys.map((pg, id) => {
    // 网格生成器要求的绕序：扇形三角 (0,i,i+1) 朝 +Y
    const pts = [...pg].reverse();
    const n = pts.length;
    let cx = 0, cz = 0;
    for (const p of pts) { cx += p.x; cz += p.z; }
    return {
      id, n, pts, cx: cx / n, cz: cz / n,
      family: pg.familyDeg,
      patchBlock: pg.patchBlock,   // 第 259 轮：缝带切断邻接后 patchLayout 靠它认块
      edges: new Array(n).fill(null),
      edgeNeighbors: new Array(n).fill(-1),
      edgeTwins: new Array(n).fill(-1),
      cornerNeighbors: [],
      convex: isConvex(pts),
    };
  });
  const edgeMap = new Map();
  const vertCells = new Map();
  for (const cell of cells) {
    for (let i = 0; i < cell.n; i++) {
      const a = cell.pts[i], b = cell.pts[(i + 1) % cell.n];
      cell.edges[i] = [a.id, b.id];
      const k = ekey(a, b);
      const list = edgeMap.get(k);
      if (list) list.push([cell.id, i]); else edgeMap.set(k, [[cell.id, i]]);
      let set = vertCells.get(a.id);
      if (!set) vertCells.set(a.id, (set = new Set()));
      set.add(cell.id);
    }
  }
  for (const list of edgeMap.values()) {
    if (list.length !== 2) continue;
    const [[c0, i0], [c1, i1]] = list;
    cells[c0].edgeNeighbors[i0] = c1; cells[c0].edgeTwins[i0] = i1;
    cells[c1].edgeNeighbors[i1] = c0; cells[c1].edgeTwins[i1] = i0;
  }
  for (const set of vertCells.values()) {
    const ids = [...set];
    for (const id of ids) {
      const cell = cells[id];
      for (const other of ids) {
        if (other === id || cell.edgeNeighbors.includes(other)) continue;
        if (!cell.cornerNeighbors.includes(other)) cell.cornerNeighbors.push(other);
      }
    }
  }
  const vertexCells = new Map();
  for (const [vid, set] of vertCells) vertexCells.set(vid, [...set]);
  return { kind, cells, verts, vertexCells, radius, hexSize, cellCount: cells.length, triangles };
}

/** 1670790425232175108: "pure triangle/hex and square grids ... mixed approach".
 * A true regular square control, sharing the existing cell/half-edge contract.
 * Randomly merging all possible triangle pairs can leave triangles and rhombi;
 * it is not a pure square lattice. The main game grid choices stay unchanged.
 */
export function buildSquareGrid({radius=9, cellSize=1}={}) {
  if(!Number.isInteger(radius)||radius<0||radius>128||!Number.isFinite(cellSize)||cellSize<=0) throw new RangeError('Invalid square grid size');
  const side=radius*2+1, verts=[], polys=[];
  for(let z=0;z<=side;z++)for(let x=0;x<=side;x++)verts.push({id:verts.length,x:(x-radius-.5)*cellSize,z:(z-radius-.5)*cellSize,pinned:x===0||z===0||x===side||z===side});
  const at=(x,z)=>verts[z*(side+1)+x];
  for(let z=0;z<side;z++)for(let x=0;x<side;x++)polys.push([at(x,z),at(x+1,z),at(x+1,z+1),at(x,z+1)]);
  return finishGrid(polys,verts,{radius,hexSize:cellSize,kind:'square',triangles:0});
}

/** 1670790425232175108: "pure triangle/hex and square grids" — the pure hex control.
 * Regular pointy-top hexagon cells (n = 6) in a hexagon of `radius` rings, built through
 * the same finishGrid contract (shared vertices, half-edge twins), so World/terrain/shape
 * run on it unchanged. A comparison grid only; the main game keeps its mixed/quad grids.
 */
export function buildHexGrid({radius=6, cellSize=1}={}) {
  if(!Number.isInteger(radius)||radius<0||radius>64||!Number.isFinite(cellSize)||cellSize<=0) throw new RangeError('Invalid hex grid size');
  const verts=[],key=new Map(),polys=[];
  const vid=(x,z,rim)=>{const k=Math.round(x*1e6)+','+Math.round(z*1e6);let v=key.get(k);if(!v){v={id:verts.length,x,z,pinned:false,rimCount:0};verts.push(v);key.set(k,v);}if(rim)v.rimCount++;return v;};
  for(let q=-radius;q<=radius;q++)for(let r=-radius;r<=radius;r++){
    if(Math.abs(q+r)>radius)continue;
    const cx=cellSize*SQRT3*(q+r/2),cz=cellSize*1.5*r,rim=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))===radius;
    polys.push(Array.from({length:6},(_,k)=>{const a=Math.PI/6+k*Math.PI/3;return vid(cx+Math.cos(a)*cellSize,cz+Math.sin(a)*cellSize,rim);}));
  }
  // Boundary vertices touch fewer than three hexagons: pin them like the other generators' rim.
  const uses=new Map();for(const pg of polys)for(const v of pg)uses.set(v,(uses.get(v)||0)+1);
  for(const v of verts){v.pinned=uses.get(v)<3;delete v.rimCount;}
  return finishGrid(polys,verts,{radius,hexSize:cellSize,kind:'hex',triangles:0});
}

/** Grid-kind metrics on any shared grid (REACode gridmodes latticeStats + quadDegreeStats):
 * major edge directions (15° bins holding >= 10% of edges), vertex valence (edges) and
 * cell degree (cells per vertex) for interior vertices, interior-angle median/p05, face
 * types, planar Euler V-E+F, and the 6-cells-per-vertex defect share for quad grids
 * (1147881669350891521 "Heuristic to reduce (or eliminate) 6 quad verts").
 */
export function gridKindStats(grid) {
  const edges=new Map(),bins=new Map(),angles=[],faceTypes={},cellsPer=new Map();
  for(const c of grid.cells){
    faceTypes[c.n]=(faceTypes[c.n]||0)+1;
    for(let i=0;i<c.n;i++){
      const a=c.pts[i],b=c.pts[(i+1)%c.n],d=c.pts[(i+2)%c.n],k=a.id<b.id?a.id+':'+b.id:b.id+':'+a.id;
      cellsPer.set(a.id,(cellsPer.get(a.id)||0)+1);
      if(!edges.has(k)){edges.set(k,[a.id,b.id,c.edgeNeighbors[i]<0]);const deg=((Math.atan2(b.z-a.z,b.x-a.x)*180/Math.PI)%180+180)%180,bin=Math.round(deg/15)%12;bins.set(bin,(bins.get(bin)||0)+1);}
      const ux=a.x-b.x,uz=a.z-b.z,vx=d.x-b.x,vz=d.z-b.z;angles.push(Math.acos(Math.max(-1,Math.min(1,(ux*vx+uz*vz)/(Math.hypot(ux,uz)*Math.hypot(vx,vz)))))*180/Math.PI);
    }
  }
  const boundary=new Set(),valence=new Map();
  for(const [a,b,rim] of edges.values()){valence.set(a,(valence.get(a)||0)+1);valence.set(b,(valence.get(b)||0)+1);if(rim){boundary.add(a);boundary.add(b);}}
  const valenceHist={},cellDegreeHist={};let interior=0,six=0;
  for(const [id,v] of valence){if(boundary.has(id))continue;interior++;valenceHist[v]=(valenceHist[v]||0)+1;const d=cellsPer.get(id);cellDegreeHist[d]=(cellDegreeHist[d]||0)+1;if(d===6)six++;}
  angles.sort((x,y)=>x-y);const total=edges.size;
  return {kind:grid.kind,verts:valence.size,faces:grid.cells.length,edges:total,faceTypes,
    majorDirs:[...bins.values()].filter(v=>v/total>=.1).length,valence:valenceHist,cellDegree:cellDegreeHist,interior,
    sixPct:faceTypes[4]===grid.cells.length?+(six/Math.max(1,interior)*100).toFixed(2):null,
    angleMedian:+angles[angles.length>>1].toFixed(2),angleP05:+angles[Math.floor(angles.length*.05)].toFixed(2),
    euler:valence.size-total+grid.cells.length};
}

/** 1447494168448753667: quads cut on both diagonals into four triangles.
 * Derive a new shared-cell grid, retaining parent ownership. This supplies
 * geometry/adjacency; it does not impose a joint four-subtile WFC constraint.
 * Source uses the existing clockwise XZ cell contract and is never mutated.
 */
export function buildTriangularSubgrid(source) {
  const verts=[],byId=new Map(),polys=[],owners=[],groups=[],cellIds=new Set();
  for(const p of source.verts){
    if(!Number.isInteger(p.id)||byId.has(p.id)||!Number.isFinite(p.x)||!Number.isFinite(p.z))throw new TypeError('Invalid source vertex');
    const copy={...p,id:verts.length};byId.set(p.id,copy);verts.push(copy);
  }
  for(const c of source.cells){
    if(!Number.isInteger(c.id)||cellIds.has(c.id)||![3,4].includes(c.pts.length))throw new TypeError('Invalid source cell');
    cellIds.add(c.id);
    const pts=c.pts.map(p=>{const v=byId.get(p.id);if(!v||v.x!==p.x||v.z!==p.z)throw new TypeError('Unknown source corner');return v;});
    let area=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];area+=a.x*b.z-b.x*a.z;}
    if(!(area<0)||!isConvex(pts))throw new RangeError('Expected convex clockwise source cell');
    const children=[];
    const add=(pg,edge)=>{children.push(polys.length);polys.push([...pg].reverse());owners.push({sourceCell:c.id,sourceEdge:edge});};
    if(pts.length===3)add(pts,-1);
    else{
      const [a,b,c,d]=pts,rx=c.x-a.x,rz=c.z-a.z,sx=d.x-b.x,sz=d.z-b.z,den=rx*sz-rz*sx;
      const t=((b.x-a.x)*sz-(b.z-a.z)*sx)/den,u=((b.x-a.x)*rz-(b.z-a.z)*rx)/den;
      if(!Number.isFinite(t)||!Number.isFinite(u)||t<=0||t>=1||u<=0||u>=1)throw new RangeError('Invalid quad diagonal intersection');
      const center={id:verts.length,x:a.x+t*rx,z:a.z+t*rz,pinned:false};verts.push(center);
      for(let e=0;e<4;e++)add([pts[e],pts[(e+1)%4],center],e);
    }
    groups.push({sourceCell:c.id,children});
  }
  const grid=finishGrid(polys,verts,{radius:source.radius,hexSize:source.hexSize,kind:'tri-subtiles',triangles:polys.length});
  grid.cells.forEach((c,i)=>Object.assign(c,owners[i]));
  grid.subdivision={parentKind:source.kind,groups};return grid;
}

/** 对边：方格的第 i 条边对着 i+2；三角格没有对边（返回 -1）。直线行走、拱门都靠它。 */
export function oppositeEdge(cell, i) { return cell.n === 4 ? (i + 2) % 4 : -1; }


/** 1–2：六边形里的三角点阵 + 随机把相邻三角形两两合并成菱形（两种网格共用）。 */
function latticeAndMerge({ radius, hexSize, seed, mergeRate, rigid = 0 }) {
  const rnd = mulberry32(seed);
  const N = radius;
  const L = hexSize;

  /* ---- 1. triangle lattice inside a hexagon ------------------------------ */
  // Axial lattice points (q, r) with |q|,|r|,|q+r| <= N.
  const latticeId = new Map();
  const verts = [];          // {id, x, z, pinned}
  const lkey = (q, r) => q * 4096 + r;
  const addVert = (x, z, pinned = false) => {
    const v = { id: verts.length, x, z, pinned };
    verts.push(v);
    return v;
  };
  const inHex = (q, r) => Math.abs(q) <= N && Math.abs(r) <= N && Math.abs(q + r) <= N;
  for (let q = -N; q <= N; q++) {
    for (let r = -N; r <= N; r++) {
      if (!inHex(q, r)) continue;
      const x = L * (q + r / 2);
      const z = L * (SQRT3 / 2) * r;
      const rim = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === N;
      const v = addVert(x, z, rim);
      // 点阵整数坐标（第 230 轮：补丁换基要用它把顶点重新放到方格点阵上）
      v.q = q; v.r = r;
      latticeId.set(lkey(q, r), v);
    }
  }
  const lv = (q, r) => latticeId.get(lkey(q, r));

  // Two triangles per rhombic lattice cell: "up" (q,r)(q+1,r)(q,r+1) and
  // "down" (q+1,r)(q+1,r+1)(q,r+1).
  const tris = [];
  for (let q = -N; q < N; q++) {
    for (let r = -N; r < N; r++) {
      const a = lv(q, r), b = lv(q + 1, r), c = lv(q, r + 1), d = lv(q + 1, r + 1);
      if (a && b && c) tris.push([a, b, c]);
      if (b && d && c) tris.push([b, d, c]);
    }
  }

  /* ---- 2. merge random neighbouring triangles into rhombi ----------------- */
  const ekey = (a, b) => (a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id);
  const edgeTris = new Map();
  tris.forEach((t, ti) => {
    for (let i = 0; i < 3; i++) {
      const k = ekey(t[i], t[(i + 1) % 3]);
      const list = edgeTris.get(k);
      if (list) list.push(ti); else edgeTris.set(k, [ti]);
    }
  });

  const used = new Uint8Array(tris.length);
  const polys = [];

  /* ---- 2b. 补丁族（1459169210752507904「And another」） -------------------
   * 片里的方格不是"逐格各转一个角度"：整块补丁共用一套轴向（补丁内抖动 0°），
   * 补丁之间才出现三角形过渡带。合并时三角形的对角边方向就决定了菱形的轴向，
   * 所以"补丁级刚性"= 让同一块补丁里的合并只走同一个对角方向，其余方向留成三角格。
   *
   * rigid = 补丁块的边长（以点阵步长 hexSize 为单位，0 = 关，行为与旧版逐位一致）。
   * 块族用纯哈希取（不消耗 mulberry32 的随机流，关档时随机序列一字不差）。
   */
  const RIGID = Number.isFinite(rigid) && rigid > 0 ? rigid : 0;
  const blockFamily = (x, z) => {
    const bi = Math.floor(x / (RIGID * hexSize));
    const bj = Math.floor(z / (RIGID * hexSize * (SQRT3 / 2)));
    let h = Math.imul(bi | 0, 374761393) ^ Math.imul(bj | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) % 3);
  };
  const edgeDir = (a, b) => {
    const ang = (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI;
    return ((Math.round(ang / 60) % 3) + 3) % 3;
  };

  const order = tris.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const ti of order) {
    if (used[ti]) continue;
    const t = tris[ti];
    if (rnd() < mergeRate) {
      // candidate partners across each edge, in random order
      const cands = [];
      let fam = -1;
      if (RIGID) {
        let cx = 0, cz = 0;
        for (const v of t) { cx += v.x; cz += v.z; }
        fam = blockFamily(cx / 3, cz / 3);
      }
      for (let i = 0; i < 3; i++) {
        const k = ekey(t[i], t[(i + 1) % 3]);
        if (RIGID && edgeDir(t[i], t[(i + 1) % 3]) !== fam) continue;
        for (const o of edgeTris.get(k)) if (o !== ti && !used[o]) cands.push([o, i]);
      }
      if (cands.length > 0) {
        const [o, i] = cands[(rnd() * cands.length) | 0];
        const other = tris[o];
        const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3];
        const d = other.find((v) => v !== a && v !== b);
        // quad a-d-b-c keeps the shared edge (a,b) as its diagonal
        const q = [a, d, b, c];
        if (RIGID) {
          // 刚性档：四边格的起点统一到 id 最小的角（绕序不变、几何不变）。
          // 不统一的话，同一个对角方向会因"从哪个端点起笔"读成两个相差 30° 的轴向，
          // 补丁就会被逐格切成碎片（实测 rigid=6 仍 221 块）。
          let mi = 0;
          for (let k = 1; k < 4; k++) if (q[k].id < q[mi].id) mi = k;
          if (mi) q.push(...q.splice(0, mi));
        }
        // 轴向取 3 位小数：点阵几何算出来的 30.000000000000007 与 29.999999999999993 是同族，
        // 不取整会被 patchLayout 的 === 当成两个补丁（实测把 101 块炸成 276 块）。
        if (RIGID) { q.family = fam; q.familyDeg = Math.round(axisDegOf(q) * 1000) / 1000; }
        polys.push(q);
        used[ti] = 1;
        used[o] = 1;
        continue;
      }
    }
    used[ti] = 1;
    polys.push([...t]);
  }

  return { verts, polys, addVert, ekey };
}

// Low-level topology finalizer; callers must validate polygon geometry first.
export { signedArea, isConvex, relaxPolygons, finishGrid };

/**
 * 无限网格用的"一块"（1332410042784641026）：中心在三角点阵 (q0, r0) 的六边形块，
 * 自己的种子 → 合并 → 细分成四边形，不松弛。外圈顶点 pinned，位置就是点阵点 / 外圈边中点，
 * 所以相邻两块在公共边上的顶点坐标完全相同（用 key 合并即可）。
 */
export function quadPatchTopology({ N = 4, L = 1, q0 = 0, r0 = 0, seed = 1 } = {}) {
  const { verts, polys, addVert, ekey } = latticeAndMerge({ radius: N, hexSize: L, seed, mergeRate: 0.92 });
  const ox = L * (q0 + r0 / 2), oz = L * (SQRT3 / 2) * r0;
  for (const v of verts) { v.x += ox; v.z += oz; }
  const midId = new Map();
  const mid = (a, b) => {
    const k = ekey(a, b);
    let m = midId.get(k);
    if (!m) { m = addVert((a.x + b.x) / 2, (a.z + b.z) / 2, a.pinned && b.pinned); midId.set(k, m); }
    return m;
  };
  const quads = [];
  for (const poly of polys) {
    if (signedArea(poly) < 0) poly.reverse();
    let cx = 0, cz = 0;
    for (const p of poly) { cx += p.x; cz += p.z; }
    const c = addVert(cx / poly.length, cz / poly.length);
    const n = poly.length;
    for (let i = 0; i < n; i++) quads.push([poly[i], mid(poly[i], poly[(i + 1) % n]), c, mid(poly[(i + n - 1) % n], poly[i])]);
  }
  for (const qd of quads) if (signedArea(qd) < 0) qd.reverse();
  return { verts, quads, center: [ox, oz] };
}


/**
 * 拓扑直线（1384958097542819845 "trace topologically straight lines across the Townscaper grid … for the gamepad
 * controls and possibly some drag-to-paint mode"）：从格子 cell 的第 i 条边出去，每到一个四边形就从对边出去，
 * 碰到三角格 / 外圈就停。返回经过的格子（不含起点）。
 */
export function traceStraightReport(grid, cell, i, max = 200) {
  if(!Number.isInteger(max)||max<0||max>100000)throw new RangeError('Invalid trace budget');
  const byId=new Map(grid.cells.map(c=>[c.id,c]));
  if(byId.size!==grid.cells.length||byId.get(cell?.id)!==cell||!Number.isInteger(i)||i<0||i>=cell.n)throw new TypeError('Invalid trace origin');
  const cells=[],segments=[],seen=new Set();
  let c=cell,e=i,reason='budget',closed=false;
  const initial=cell.id+':'+i;
  const mid=(c,e)=>{const a=c.pts[e],b=c.pts[(e+1)%c.n];return [(a.x+b.x)/2,(a.z+b.z)/2];};
  for(let step=0;step<max;step++){
    const key=c.id+':'+e;
    if(seen.has(key)){reason=key===initial?'loop':'cycle';closed=key===initial;break;}
    seen.add(key);
    const nid=c.edgeNeighbors[e];
    if(nid===-1){reason='boundary';break;}
    const next=byId.get(nid),twin=c.edgeTwins[e];
    if(!next||!Number.isInteger(twin)||twin<0||twin>=next.n||next.edgeNeighbors[twin]!==c.id||next.edgeTwins[twin]!==e)throw new Error('Nonreciprocal trace edge');
    c=next;cells.push(c);
    if(c.n!==4){segments.push({cell:c.id,entry:twin,exit:null,a:mid(c,twin),b:[c.cx,c.cz]});reason='nonquad';break;}
    e=(twin+2)%4;
    segments.push({cell:c.id,entry:twin,exit:e,a:mid(c,twin),b:mid(c,e)});
    const nextKey=c.id+':'+e;
    if(seen.has(nextKey)){reason=nextKey===initial?'loop':'cycle';closed=nextKey===initial;break;}
  }
  return {cells,segments,reason,closed,steps:cells.length,max};
}

/** Compatibility array result: excludes the start unless the walk returns to it.
 * Loop detection uses a directed cell/exit state, not just a visited cell.
 */
export function traceStraight(grid, cell, i, max = 200) {
  return traceStraightReport(grid,cell,i,max).cells;
}

/* ---- r232 试错账（1459169210752507904 / 1466059785703460870 补丁缝） --------------
 * r230 的换基 + 整块等比收缩（0.886）仍是目前最好档：补丁内角偏差 0.00°，缝上 35 格反向。
 * 第 232 轮试了三条"绕开收缩"的路，全部用读数否掉，代码已回滚（现档与 r231 逐位相同）：
 *   ① 共用顶点两侧平摊（各补丁提案取均值，不再大补丁独占）→ 反向 35 → 50；
 *      两侧私有点都还钉在各自方格上，中间那圈落在谁也不认的位置，两侧一起坏。
 *   ② 换基前把"带共用顶点的四边格"沿对角线退化成三角（片里缝就是三角带）→ 反向 35 → 63，
 *      四边格 1331 → 1140、三角 242 → 624；两顶点在缝上的过渡三角照样折。
 *   ③ ①②合用 → 73；②且不收缩 → 89。说明缺口不在"格形"，而在两条正交基不一致时
 *      共用顶点无解：要真正收口得让缝上的顶点**不属于任何一块的方格**（独立过渡带的顶点表），
 *      即按补丁边界重排顶点，而不是在共享顶点表上做折中。
 * 复现命令：node -e "import('./src/core/grid.js').then(m=>console.log(m.buildMixedGrid({rigid:20,mergeRate:0.95,square:1}).square))"
 * --------------------------------------------------------------------------------- */
