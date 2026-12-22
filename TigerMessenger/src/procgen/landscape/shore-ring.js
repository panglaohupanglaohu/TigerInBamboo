export function shoreRing(points, { index, grid, scale, world, allowed }, depth = 1) {
  if (!Number.isInteger(depth) || depth < 1 || depth > 4) {
    throw Error(`shoreRing: depth must be integer 1..4, got ${depth}`);
  }

  const hitIds = new Set();
  for (const p of points) {
    const c = index.cellAt(p.x / scale, p.z / scale);
    if (c !== null && c !== undefined) hitIds.add(c.id);
  }

  // BFS from hit cells up to depth rings
  const dist = new Map();
  let frontier = [...hitIds];
  for (const id of frontier) dist.set(id, 0);

  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const id of frontier) {
      const cell = grid.cells[id];
      if (!cell) throw Error(`shoreRing: missing cell ${id}`);
      for (const n of cell.edgeNeighbors) {
        if (n === -1) continue;
        const nc = grid.cells[n];
        if (!nc) throw Error(`shoreRing: non-reciprocal or missing neighbor ${n} from ${id}`);
        if (!nc.edgeNeighbors.includes(id)) {
          throw Error(`shoreRing: non-reciprocal edge ${id} -> ${n}`);
        }
        if (!dist.has(n)) {
          dist.set(n, d);
          next.push(n);
        }
      }
    }
    frontier = next;
  }

  const polygons = [];
  for (const [id, distance] of dist) {
    const c = grid.cells[id];
    if (!c) throw Error(`shoreRing: missing cell ${id}`);
    polygons.push({
      id,
      hit: distance === 0,
      allowed: !!allowed(c),
      occupied: world.solid[id] !== 0,
      pts: c.pts.map(p => [p.x * scale, p.z * scale]),
      distance
    });
  }

  // freeNeighbors: first ring only (distance === 1)
  const freeNeighbors = polygons.filter(
    p => p.distance === 1 && p.allowed && !p.occupied
  ).length;

  // freeByRing: index 0 = ring 1, index 1 = ring 2, etc.
  const freeByRing = [];
  for (let r = 1; r <= depth; r++) {
    freeByRing.push(
      polygons.filter(p => p.distance === r && !p.occupied && p.allowed).length
    );
  }

  return { line: points.map(p => [p.x, p.z]), polygons, freeNeighbors, freeByRing };
}
