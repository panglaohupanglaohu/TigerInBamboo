export function locate(grid, x, z) {
  const r = grid.res;
  const bx = Math.floor(x / r);
  const bz = Math.floor(z / r);
  const ids = grid.buckets.get(bx + ',' + bz);
  if (!ids) return null;
  for (let i = 0; i < ids.length; i++) {
    const f = grid.faces[ids[i]];
    const ax = grid.vx[f.v0], az = grid.vz[f.v0];
    const bx2 = grid.vx[f.v1], bz2 = grid.vz[f.v1];
    const cx = grid.vx[f.v2], cz = grid.vz[f.v2];
    const d = (bz2 - cz) * (ax - cx) + (cx - bx2) * (az - cz);
    if (d === 0) continue;
    const u = ((bz2 - cz) * (x - cx) + (cx - bx2) * (z - cz)) / d;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    const w = 1 - u - v;
    if (u >= -1e-9 && v >= -1e-9 && w >= -1e-9) return { fi: f.id, u, v, w };
  }
  return null;
}

export function heightAt(grid, x, z, heights) {
  const loc = locate(grid, x, z);
  if (!loc) return NaN;
  const f = grid.faces[loc.fi];
  return heights[f.v0] * loc.u + heights[f.v1] * loc.v + heights[f.v2] * loc.w;
}
