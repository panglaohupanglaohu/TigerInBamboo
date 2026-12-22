export function runoff(grid, heights, rain = 1) {
  const n = heights.length;
  if (grid.vx.length !== n || grid.vz.length !== n) throw new Error("length");
  if (grid.neighbors.length !== n) throw new Error("neighbors length");
  if (grid.boundary.length !== n) throw new Error("boundary length");
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(heights[i])) throw new Error("height");
    if (!Number.isFinite(grid.vx[i]) || !Number.isFinite(grid.vz[i])) throw new Error("coord");
  }
  const rp = typeof rain === "number" ? new Float64Array(n).fill(rain) : rain;
  if (rp.length !== n) throw new Error("rain length");
  for (let i = 0; i < n; i++) if (!Number.isFinite(rp[i]) || rp[i] < 0) throw new Error("rain val");

  const next = new Int32Array(n).fill(-1);
  const flux = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (grid.boundary[i]) continue;
    let best = -1, maxS = 0;
    const nb = grid.neighbors[i];
    for (let j = 0; j < nb.length; j++) {
      const k = nb[j];
      const dx = grid.vx[k] - grid.vx[i], dz = grid.vz[k] - grid.vz[i];
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d === 0) continue;
      const s = (heights[i] - heights[k]) / d;
      if (s > maxS || (s === maxS && s > 0 && best >= 0 && k < best)) { maxS = s; best = k; }
    }
    next[i] = best;
  }

  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => heights[b] - heights[a]);
  for (const i of order) {
    flux[i] += rp[i];
    if (next[i] >= 0) flux[next[i]] += flux[i];
  }

  const sinks = [], outlets = [];
  for (let i = 0; i < n; i++) {
    if (grid.boundary[i]) outlets.push(i);
    else if (next[i] === -1) sinks.push(i);
  }
  return { next, flux, sinks, outlets };
}