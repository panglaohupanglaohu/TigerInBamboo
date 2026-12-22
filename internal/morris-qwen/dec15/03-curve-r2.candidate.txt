export function shapeCoast(points, { iterations = 3, maxMove = 0.5, closed = false } = {}) {
  const n = points.length;
  if (n < 2) return points.map(p => ({ ...p }));
  const src = points.map(p => ({ ...p }));
  let cur = src.map(p => ({ x: p.x, z: p.z }));
  const movable = src.map((p, i) => p.kind === 'sand' && !p.locked && (closed || (i > 0 && i < n - 1)));
  for (let iter = 0; iter < iterations; iter++) {
    const next = cur.map(c => ({ ...c }));
    for (let i = 0; i < n; i++) {
      if (!movable[i]) continue;
      const prev = closed ? (i - 1 + n) % n : (i > 0 ? i - 1 : -1);
      const nxt = closed ? (i + 1) % n : (i < n - 1 ? i + 1 : -1);
      let sx = 0, sz = 0, cnt = 0;
      if (prev >= 0) { sx += cur[prev].x; sz += cur[prev].z; cnt++; }
      if (nxt >= 0) { sx += cur[nxt].x; sz += cur[nxt].z; cnt++; }
      if (cnt === 0) continue;
      const avgX = sx / cnt, avgZ = sz / cnt;
      let dx = avgX - src[i].x, dz = avgZ - src[i].z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > maxMove) {
        const scale = maxMove / dist;
        dx *= scale;
        dz *= scale;
      }
      next[i].x = src[i].x + dx;
      next[i].z = src[i].z + dz;
    }
    cur = next;
  }
  return points.map((p, i) => ({ ...p, x: cur[i].x, z: cur[i].z }));
}