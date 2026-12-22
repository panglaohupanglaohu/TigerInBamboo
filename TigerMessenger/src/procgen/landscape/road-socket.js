export function roadSocket(pos, i) {
  const count = pos.count;
  if (count % 5 !== 0) throw new Error('Invalid vertex count');
  const rows = count / 5;
  if (!Number.isInteger(i) || i < 0 || i >= rows) throw new Error('Invalid row index');

  const base = i * 5;
  const vals = [];
  for (let v = 0; v < 5; v++) {
    const x = pos.getX(base + v);
    const y = pos.getY(base + v);
    const z = pos.getZ(base + v);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z))
      throw new Error('Non-finite vertex at row ' + i);
    vals.push({ x, y, z });
  }

  const v0 = vals[0];
  const v4 = vals[4];
  const v2 = vals[2];

  const d0 = Math.sqrt(v0.x * v0.x + v0.z * v0.z);
  const d4 = Math.sqrt(v4.x * v4.x + v4.z * v4.z);

  const lakeIsV0 = d0 <= d4;
  const lake = lakeIsV0 ? v0 : v4;
  const adj = lakeIsV0 ? vals[1] : vals[3];

  const dx = v2.x - lake.x;
  const dz = v2.z - lake.z;
  const len = Math.sqrt(dx * dx + dz * dz);

  if (len < 0.08) throw new Error('Horizontal length too short at row ' + i);

  const nx = dx / len;
  const nz = dz / len;

  const adjDx = adj.x - lake.x;
  const adjDz = adj.z - lake.z;
  const adjLen = Math.sqrt(adjDx * adjDx + adjDz * adjDz);

  if (adjLen < 0.08) throw new Error('Adjacent point too close at row ' + i);

  const t = 0.08 / adjLen;
  const y = lake.y + t * (adj.y - lake.y);

  return {
    x: lake.x + nx * 0.08,
    y,
    z: lake.z + nz * 0.08,
    nx,
    nz
  };
}
