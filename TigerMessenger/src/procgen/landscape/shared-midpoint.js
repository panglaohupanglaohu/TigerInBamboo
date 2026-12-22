export function sharedMidpoint(a, b, state) {
  const { vx, vz, heights, locked, edges } = state;

  if (!Number.isInteger(a) || !Number.isInteger(b)) {
    throw new Error("Indices must be integers");
  }
  if (a === b) {
    throw new Error("Indices must be distinct");
  }
  const n = vx.length;
  if (a < 0 || a >= n || b < 0 || b >= n) {
    throw new Error("Index out of range");
  }

  const key = a < b ? `${a}:${b}` : `${b}:${a}`;

  const existing = edges.get(key);
  if (existing !== undefined) {
    return existing;
  }

  const idx = vx.length;

  vx.push((vx[a] + vx[b]) * 0.5);
  vz.push((vz[a] + vz[b]) * 0.5);
  heights.push((heights[a] + heights[b]) * 0.5);
  locked.push(locked[a] === 1 && locked[b] === 1 ? 1 : 0);

  edges.set(key, idx);

  return idx;
}
