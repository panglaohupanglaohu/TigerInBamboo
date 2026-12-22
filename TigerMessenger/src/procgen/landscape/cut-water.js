// MORRIS-01 · Astra. The caller supplies connectedWater().wet, not a height mask.
// Preserve source topology: coincident points from separate sheets must not weld.
export function cutWater({ vx, vz, faces }, heights, level, wet) {
  const n = vx.length;
  if (![vz, heights, wet].every(a => a.length === n) || !Number.isFinite(level))
    throw new RangeError('Invalid water level or vertex array lengths');
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(vx[i]) || !Number.isFinite(vz[i]) || !Number.isFinite(heights[i]) ||
        (wet[i] !== 0 && wet[i] !== 1) || (wet[i] && heights[i] >= level))
      throw new RangeError('Invalid water input at vertex ' + i);
  }

  const positions = [], indices = [], waterMask = new Uint8Array(faces.length);
  const originals = new Int32Array(n).fill(-1), crossings = new Map();
  function vertex(i) {
    if (originals[i] < 0) {
      originals[i] = positions.length / 3;
      positions.push(vx[i], level, vz[i]);
    }
    return originals[i];
  }
  function intersection(a, b) {
    if (heights[a] === level) return vertex(a);
    if (heights[b] === level) return vertex(b);
    if (heights[a] < level && heights[b] < level)
      throw new RangeError('Connected wet mask splits a submerged edge');
    const key = a < b ? a + ':' + b : b + ':' + a;
    if (!crossings.has(key)) {
      const t = (level - heights[a]) / (heights[b] - heights[a]);
      crossings.set(key, positions.length / 3);
      positions.push(vx[a] + t * (vx[b] - vx[a]), level, vz[a] + t * (vz[b] - vz[a]));
    }
    return crossings.get(key);
  }

  for (let fi = 0; fi < faces.length; fi++) {
    const { v0, v1, v2 } = faces[fi];
    const tri = [v0, v1, v2];
    if (tri.some(i => !Number.isInteger(i) || i < 0 || i >= n))
      throw new RangeError('Invalid face ' + fi);
    if (!wet[v0] && !wet[v1] && !wet[v2]) continue;
    const polygon = [];
    for (let j = 0; j < 3; j++) {
      const a = tri[j], b = tri[(j + 1) % 3];
      if (wet[a]) polygon.push(vertex(a));
      // Both entering and leaving the water contribute a shoreline point.
      if (wet[a] !== wet[b]) polygon.push(intersection(a, b));
    }
    for (let j = 1; j + 1 < polygon.length; j++) {
      const a = polygon[0], b = polygon[j], c = polygon[j + 1];
      const x = positions[3*a], z = positions[3*a+2];
      const cross = (positions[3*b]-x)*(positions[3*c+2]-z) -
                    (positions[3*c]-x)*(positions[3*b+2]-z);
      if (!Number.isFinite(cross)) throw new RangeError('Non-finite water triangle');
      if (cross === 0) continue;
      if (cross < 0) indices.push(a,b,c);
      else indices.push(a,c,b);
      waterMask[fi] = 1;
    }
  }
  return { positions: Float64Array.from(positions), indices: Uint32Array.from(indices), waterMask };
}
