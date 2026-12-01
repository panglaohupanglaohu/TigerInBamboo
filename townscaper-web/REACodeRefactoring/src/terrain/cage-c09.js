/**
 * cage-c09.js — 第 56 批 C09-D · 1579478470098243584
 * "To make the cliffs look more organic, I'm doing some pretty radical cage deformation on the cells."
 *
 * shape.js 的 at(p, s) 给出「笼角点」在连续层高 s 处的位置 —— 注意它**层间是 Catmull-Rom**
 * （shape.js:162-166 的 cr()），而画出来/参与碰撞的墙每层用的是 edgeAt（**同一层内 s 线性**）。
 * 这两条曲线在层间最多差 2.1 cm（r344 实测 quad 0.01768 / mixed 0.02100），不是同一张面。
 * 本文件原先的注释写「at 是相邻切面线性插值」是过期前提（r343 已同一族），
 * ⇒ cageWallPoint 与 terrain-collide.cut() 错开 0.01557；r344 起本文件一律走 edgeAt 的角点。
 * 平面内仍取**弦**（cut() 的口径）：画出来的墙在层肩按 M 横分成两片，弦与弯边差 ≤1.5 cm，
 * 碰撞必须和 terrain-collide 同一张面，而不是各自近似那张画出来的面。
 *
 *   cageWallPoint(shape, a, b, lv, u, v, L)
 *     崖壁第 lv 段（切面 lv-1 → lv）内部任意点：沿边 a→b 取 u、沿高度取 v，
 *     与 terrainmesh 发出的墙四边形、以及 terrain-collide 按高度切墙的做法**同一张面**（maxDev 4.4e-16）。
 *   cageSlice(shape, cell, s)
 *     连续层高 s 处整格的笼截面多边形（每个角点 = edgeAt(…, 0)，即墙四角在该高度的位置）。
 *   insideCage(shape, cell, x, y, z, L)
 *     3D 点是否落在「已形变的格笼」内：按 y 取连续截面，再做点在多边形内判定。
 *   cageCollider(shape, world, L)
 *     对所有岩石列建立形变笼的 3D 包含 / 推出：pushOut(x,y,z,r) 把半径 r 的竖柱推到形变后的崖面外。
 *     与 terrain/terrain-collide.js（按实际画出的墙四边形碰撞）互为校验。
 */

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * 顶点 p 在连续层高 s 处的位置，口径 = 画出来的墙（edgeAt 的 t=0 / t=1 端）。
 * edgeAt 不存在（未形变 / 老 shape）时退回 at()。
 * r344：不能用 at() 直接当墙 —— at() 层间 Catmull-Rom，墙层间线性，差 ≤2.1 cm。
 */
function cornerAt(shape, p, next, s) {
  if (shape.edgeAt && Number.isInteger(p.id) && next && Number.isInteger(next.id)) return shape.edgeAt(p.id, next.id, s, 0);
  return shape.at(p, s);
}

/** 崖壁内部点：u ∈[0,1] 沿 a→b，v ∈[0,1] 从切面 lv-1 到切面 lv。返回 [x, y, z]。 */
export function cageWallPoint(shape, a, b, lv, u, v, L) {
  if (!(lv >= 1)) throw new RangeError('wall level must be ≥ 1');
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) throw new RangeError('u, v must be in [0,1]');
  const s = lv - 1 + v;                       // 连续层高
  // 口径 = terrain-collide 的 cut()：墙四边形只由**两个角的曲线上的点**围成，cut 在该高度取弦。
  // 所以这里必须「角点走 edgeAt（层间线性）+ 平面内取弦」，不能沿 edgeAt 的 t 穿过 M（那样比画/切的口径多弯 1.5 cm）。
  if (shape.edgeAt && Number.isInteger(a.id) && Number.isInteger(b.id)) {
    const pa = shape.edgeAt(a.id, b.id, s, 0), pb = shape.edgeAt(a.id, b.id, s, 1);
    return [lerp(pa[0], pb[0], u), s * L, lerp(pa[1], pb[1], u)];
  }
  const pa = shape.at(a, s), pb = shape.at(b, s);
  return [lerp(pa[0], pb[0], u), s * L, lerp(pa[1], pb[1], u)];
}

/** 连续层高 s 处整格的形变截面（[[x,z],…]，与 cell.pts 同序）。 */
export function cageSlice(shape, cell, s) {
  return cell.pts.map((p, i) => cornerAt(shape, p, cell.pts[(i + 1) % cell.pts.length], s));
}

function pointInPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** 3D 点是否在该格（已形变）的笼里，只看高度 y 落在第几段；不看体素是否实心。 */
export function insideCage(shape, cell, x, y, z, L) {
  if (y < 0) return false;
  return pointInPoly(cageSlice(shape, cell, y / L), x, z);
}

function closestOnSeg(p, q, x, z) {
  const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz;
  const t = l2 < 1e-14 ? 0 : Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / l2));
  return [p[0] + dx * t, p[1] + dz * t];
}

/**
 * 岩石列的形变笼碰撞。实心判定：高度 y 所在层 lv=ceil(y/L) 在该格是岩石。
 *
 * 墙集来源（r345）：**优先用 `world.terrainSurface.walls`（terrainmesh 真发出去的那批四边形）**。
 * 原先按 `isRock(c,lv) && !isRock(o,lv)` 自己生成，在软坡（`terrainmesh.js:122` 的 `altered` 分支）
 * 会整批漏掉：那一支**不看 isRock**，把墙从邻格地表 `Yb` 拉到自己地表 `Yt`（lv = og+1 … g）。
 * 实测 quad 格 736 在 lv6–9 的 `isRock` 是 0，却有 lv6–10 的画出来的墙 ⇒ 旧口径下 `wallsAt` 为空、
 * `pushOut` 一次不接触（contacts=0），而 terrain-collide 按画出来的墙判定「仍在岩石内」。
 * 现在按记录墙切面（与 terrain-collide.cut() 同一套梯形保守切法），无 surface 时退回解析笼。
 */
export function cageCollider(shape, world, L) {
  const cells = world.cells;
  const solidAt = (c, y) => {
    if (!c) return false;
    const lv = Math.max(1, Math.ceil(y / L - 1e-9));
    return world.isRock(c, lv);
  };
  const surf = world.terrainSurface && Array.isArray(world.terrainSurface.walls)
    && world.terrainSurface.version === world.version ? world.terrainSurface : null;
  // 记录墙的空间分桶（口径同 terrain-collide：1 世界单位一桶）
  const CELL = 1.0;
  const wbin = new Map();
  if (surf) surf.walls.forEach((w, k) => {
    const xs = w.q.map((p) => p[0]), zs = w.q.map((p) => p[2]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++)
      for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) {
        const key = i * 73856093 ^ j * 19349663; let a = wbin.get(key); if (!a) wbin.set(key, a = []); a.push(k);
      }
  });
  const wallKeysNear = (x, z, r) => {
    const out = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
        for (const k of wbin.get(i * 73856093 ^ j * 19349663) ?? []) out.add(k);
    return out;
  };
  /** 记录墙 k 在高度 y 处的水平切段（梯形只取两条侧边都跨过 y 的部分，与 cut() 一致）。 */
  function cutRec(k, y) {
    const wq = surf.walls[k], [A, B, C, D] = wq.q;
    const ta = D[1] - A[1], tb = C[1] - B[1];
    if (y < Math.min(A[1], B[1]) - 1e-9 || y > Math.max(D[1], C[1]) + 1e-9) return null;
    const fa = ta > 1e-12 ? (y - A[1]) / ta : NaN, fb = tb > 1e-12 ? (y - B[1]) / tb : NaN;
    const ok = (f) => f >= -1e-9 && f <= 1 + 1e-9;
    if (!ok(fa) || !ok(fb)) return null;
    const p = [A[0] + (D[0] - A[0]) * fa, A[2] + (D[2] - A[2]) * fa];
    const q = [B[0] + (C[0] - B[0]) * fb, B[2] + (C[2] - B[2]) * fb];
    let nx = q[1] - p[1], nz = -(q[0] - p[0]);
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * wq.out[0] + nz * wq.out[2] < 0) { nx = -nx; nz = -nz; }
    return { cell: wq.cell, edge: wq.edge, p, q, n: [nx, nz] };
  }
  /** 高度 y 处所有暴露的形变墙段（外法线指向空气）。 */
  function wallsAt(y, x = null, z = null, r = 0) {
    const out = [];
    if (surf) {
      const ids = x === null ? surf.walls.keys() : wallKeysNear(x, z, r + CELL);
      for (const k of ids) { const s = cutRec(k, y); if (s) out.push(s); }
      return out;
    }
    const s = y / L;
    for (const c of cells) {
      if (x !== null && Math.hypot(c.cx - x, c.cz - z) > r + 2.5) continue;
      if (!solidAt(c, y)) continue;
      for (let i = 0; i < c.n; i++) {
        const o = world.neighbor(c, i);
        if (solidAt(o, y)) continue;
        // 与 cageWallPoint / terrain-collide.cut() 同口径：角点走 edgeAt（层间线性），平面内取弦。
        // （画出来的墙在层肩按 M 横分成两片，`cut()` 只按四角取弦，弦与弯边差 ≤1.5 cm —— 碰撞统一按弦，
        //   这样「我方的墙」和「terrain-collide 的墙」是同一张面，而不是各自近似画出来的那张。）
        const a = c.pts[i], b = c.pts[(i + 1) % c.n];
        const p = cornerAt(shape, a, b, s), q = cornerAt(shape, b, c.pts[(i + 2) % c.n], s);
        const ctr = cageSlice(shape, c, s).reduce((m, v) => [m[0] + v[0] / c.n, m[1] + v[1] / c.n], [0, 0]);
        let nx = q[1] - p[1], nz = -(q[0] - p[0]);
        const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        if ((p[0] - ctr[0]) * nx + (p[1] - ctr[1]) * nz < 0) { nx = -nx; nz = -nz; }
        out.push({ cell: c.id, edge: i, p, q, n: [nx, nz] });
      }
    }
    return out;
  }
  function cellAt(x, y, z) {
    for (const c of cells) {
      if (Math.hypot(c.cx - x, c.cz - z) > 2.5) continue;
      if (insideCage(shape, c, x, y, z, L)) return c;
    }
    return null;
  }
  /** 点是否在形变后的岩石内。 */
  function solid(x, y, z) {
    const c = cellAt(x, y, z);
    return !!c && solidAt(c, y);
  }
  function wallDistance(x, y, z, r = 1) {
    let best = Infinity;
    for (const s of wallsAt(y, x, z, r)) {
      const [cx, cz] = closestOnSeg(s.p, s.q, x, z);
      best = Math.min(best, Math.hypot(x - cx, z - cz));
    }
    return { d: best, inside: solid(x, y, z) };
  }
  function pushOut(x, y, z, r, { iterations = 24 } = {}) {
    let px = x, pz = z, contacts = 0;
    for (let it = 0; it < iterations; it++) {
      let moved = false;
      const inRock = solid(px, y, pz);
      for (const s of wallsAt(y, px, pz, r)) {
        const [cx, cz] = closestOnSeg(s.p, s.q, px, pz), dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
        const side = dx * s.n[0] + dz * s.n[1];
        if (!inRock && d >= r - 1e-9) continue;
        if (inRock && side > 0 && d >= r - 1e-9) continue;
        const [ux, uz] = !inRock && side >= 0 && d > 1e-12 ? [dx / d, dz / d] : s.n;
        if (inRock && side < 0 && d > r * 4) continue;      // 远处的墙不管，只推最近的出口
        px = cx + ux * r; pz = cz + uz * r; moved = true; contacts++;
        break;
      }
      if (!moved) break;
    }
    const after = wallDistance(px, y, pz, r);
    return { x: px, z: pz, contacts, inside: after.inside, clearance: after.d };
  }
  return { wallsAt, cellAt, solid, wallDistance, pushOut };
}
