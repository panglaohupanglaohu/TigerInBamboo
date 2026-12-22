export function blockedViews(views, buildings) {
  return views.map(({ from: o, to: e }) => {
    const d = [e.x - o.x, e.y - o.y, e.z - o.z];
    let best = Infinity, hit = null;
    for (const b of buildings) {
      let tmin = 0, tmax = 1;
      for (let i = 0; i < 3; i++) {
        const lo = [b.min.x, b.min.y, b.min.z][i];
        const hi = [b.max.x, b.max.y, b.max.z][i];
        const origin = [o.x, o.y, o.z][i];
        if (Math.abs(d[i]) < 1e-12) {
          if (origin < lo || origin > hi) { tmin = 2; break; }
        } else {
          const inv = 1 / d[i];
          let t1 = (lo - origin) * inv;
          let t2 = (hi - origin) * inv;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          if (t1 > tmin) tmin = t1;
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) break;
        }
      }
      if (tmin <= tmax && tmin < best) { best = tmin; hit = b.id; }
    }
    return hit;
  });
}