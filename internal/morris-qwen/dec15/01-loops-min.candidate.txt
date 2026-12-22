export function shoreline(positions, indices) {
  const undirected = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [indices[i], indices[i + 1], indices[i + 2]];
    for (let j = 0; j < 3; j++) {
      const a = tri[j];
      const b = tri[(j + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (undirected.has(key)) {
        undirected.get(key).count++;
      } else {
        undirected.set(key, { count: 1, from: a, to: b });
      }
    }
  }

  const outMap = new Map();
  const inDeg = new Map();
  for (const [, e] of undirected) {
    if (e.count !== 1) continue;
    outMap.set(e.from, e.to);
    inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1);
  }

  const loops = [];
  const visited = new Set();

  for (const [start] of outMap) {
    if (visited.has(start)) continue;
    const loop = [];
    let cur = start;
    while (true) {
      if (visited.has(cur)) break;
      visited.add(cur);
      loop.push({ x: positions[cur * 3], z: positions[cur * 3 + 2] });
      const next = outMap.get(cur);
      if (next === undefined) break;
      cur = next;
    }
    if (cur !== start || loop.length < 3) {
      return { loops: [], closed: false };
    }
    for (const [v] of inDeg) {
      if ((inDeg.get(v) || 0) > 1) {
        return { loops: [], closed: false };
      }
    }
    loop.push({ x: positions[start * 3], z: positions[start * 3 + 2] });
    loops.push(loop);
  }

  if (loops.length === 0) {
    return { loops: [], closed: false };
  }
  return { loops, closed: true };
}
