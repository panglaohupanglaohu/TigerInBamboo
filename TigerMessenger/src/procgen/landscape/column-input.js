export function columnInput(points, { scale, grid, world, restored, allowed }) {
  if (!(scale > 0) || !Number.isFinite(scale)) throw new Error('invalid scale');
  const copy = (s) => ({ solid: s.solid.slice(), rock: s.rock.slice(), river: s.river.slice(), color: s.color.slice() });
  const cells = [];
  for (const c of grid.cells) {
    const pts = c.pts.map(p => {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) throw new Error('invalid coord');
      if (Math.abs(p.x) > 100000 || Math.abs(p.z) > 100000) throw new Error('coord out of range');
      return { x: p.x, z: p.z };
    });
    if (pts.length < 3 || pts.length > 8) throw new Error('pts count must be 3–8');
    const xs = pts.map(p => p.x), zs = pts.map(p => p.z);
    if (Math.max(...xs) - Math.min(...xs) > 128 || Math.max(...zs) - Math.min(...zs) > 128) throw new Error('bbox too large');
    cells.push({ id: c.id, cx: c.cx, cz: c.cz, pts, edgeNeighbors: Array.from(c.edgeNeighbors), allowed: allowed(c) });
  }
  return { points, scale, cells, world: copy(world), restored: copy(restored) };
}
