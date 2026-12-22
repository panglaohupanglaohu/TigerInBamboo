export function indexSurface({ vx, vz, faces, res }) {
  if (!Number.isFinite(res) || res <= 0) {
    throw new Error("res must be a finite positive number");
  }

  const n = vx.length;

  if (n > 1_000_000) {
    throw new Error("vertex count exceeds maximum of 1,000,000");
  }

  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(vx[i]) || !Number.isFinite(vz[i])) {
      throw new Error(`vertex ${i} has non-finite coordinate`);
    }
  }

  const neighbors = Array.from({ length: n }, () => []);
  const edgeMap = new Map();

  for (let fi = 0; fi < faces.length; fi++) {
    const f = faces[fi];
    const edges = [
      [f.v0, f.v1],
      [f.v1, f.v2],
      [f.v2, f.v0]
    ];

    for (const [a, b] of edges) {
      if (a === b) continue;

      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const key = lo * 4294967296 + hi;

      if (!edgeMap.has(key)) edgeMap.set(key, []);
      edgeMap.get(key).push(fi);
    }
  }

  for (const [encKey, fids] of edgeMap) {
    if (fids.length > 2) throw new Error("non-manifold edge");

    const lo = Math.floor(encKey / 4294967296);
    const hi = encKey % 4294967296;

    if (!neighbors[lo].includes(hi)) neighbors[lo].push(hi);
    if (!neighbors[hi].includes(lo)) neighbors[hi].push(lo);
  }

  const boundary = new Uint8Array(n);

  for (const [encKey, fids] of edgeMap) {
    if (fids.length === 1) {
      const lo = Math.floor(encKey / 4294967296);
      const hi = encKey % 4294967296;

      boundary[lo] = 1;
      boundary[hi] = 1;
    }
  }

  const buckets = new Map();

  for (let fi = 0; fi < faces.length; fi++) {
    const f = faces[fi];

    let minX = vx[f.v0];
    let maxX = vx[f.v0];
    let minZ = vz[f.v0];
    let maxZ = vz[f.v0];

    for (const vi of [f.v1, f.v2]) {
      if (vx[vi] < minX) minX = vx[vi];
      if (vx[vi] > maxX) maxX = vx[vi];
      if (vz[vi] < minZ) minZ = vz[vi];
      if (vz[vi] > maxZ) maxZ = vz[vi];
    }

    const bx0 = Math.floor(minX / res);
    const bx1 = Math.floor(maxX / res);
    const bz0 = Math.floor(minZ / res);
    const bz1 = Math.floor(maxZ / res);

    for (let bx = bx0; bx <= bx1; bx++) {
      for (let bz = bz0; bz <= bz1; bz++) {
        const key = `${bx},${bz}`;

        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(fi);
      }
    }
  }

  return {
    vx,
    vz,
    faces,
    res,
    version: 1,
    neighbors,
    boundary,
    buckets
  };
}