/**
 * delaunay-2d.js — 平面 Delaunay（Bowyer–Watson，按到原点半径顺序逐点插入）。第 58 批 c3 迁自 REACode/engine/sphere.js 的
 * circumcircle + delaunay2D（原版 triisland.js 的三角岛靠它；1654401054828638214 / 1258005604066627586：只有松弛过的
 * Delaunay 会自然收敛到近等边）。输入 [[x, y], …]，返回三角形 [i, j, k]（索引指回输入）。逐字保留，tests/r58-triisland.mjs 对照原版。
 */

export function circumcircle(a, b, c) {
  const ax = a[0], ay = a[1], bx = b[0], by = b[1], cx = c[0], cy = c[1];
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-12) return null;        // 三点共线：没有外接圆
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const r2 = (ax - ux) ** 2 + (ay - uy) ** 2;
  return { x: ux, y: uy, r2 };
}

/**
 * 在 2D 点上做 Delaunay。返回三角形 [i,j,k]（索引指回输入数组）。
 *
 * 用超级三角形包住所有点，逐点插入；插入前把点按**到投影中心的半径**排序，
 * 这样绝大多数情况下新点都在已建成的凸包之外，只有可见面需要重建。
 */
export function delaunay2D(pts, { order = null } = {}) {
  const n = pts.length;
  if (n < 3) return [];

  // 超级三角形
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const dmax = Math.max(dx, dy) * 20;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const verts = pts.concat([[midX - dmax, midY - dmax], [midX + dmax, midY - dmax], [midX, midY + dmax]]);
  const si = [n, n + 1, n + 2];

  let tris = [{ v: si.slice(), c: circumcircle(verts[si[0]], verts[si[1]], verts[si[2]]) }];

  const idx = order || [...Array(n).keys()].sort(
    (a, b) => Math.hypot(pts[a][0], pts[a][1]) - Math.hypot(pts[b][0], pts[b][1]),
  );

  for (const pi of idx) {
    const p = verts[pi];
    const bad = [];
    for (const t of tris) {
      if (!t.c) continue;
      const dxp = p[0] - t.c.x;
      const dyp = p[1] - t.c.y;
      if (dxp * dxp + dyp * dyp < t.c.r2) bad.push(t);
    }
    if (!bad.length) continue;      // 落在所有圆外（数值上罕见）：跳过

    // 找边界边：在坏三角形里出现一次的边
    const count = new Map();
    const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
    for (const t of bad) {
      const [a, b, c] = t.v;
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        const k = key(u, v);
        count.set(k, (count.get(k) || 0) + 1);
      }
    }
    const keep = tris.filter((t) => !bad.includes(t));
    for (const [k, c] of count) {
      if (c !== 1) continue;
      const [a, b] = k.split(',').map(Number);
      const tri = { v: [a, b, pi], c: circumcircle(verts[a], verts[b], p) };
      keep.push(tri);
    }
    tris = keep;
  }

  // 去掉沾到超级三角形顶点的三角形
  return tris.filter((t) => t.v.every((i) => i < n)).map((t) => t.v);
}
