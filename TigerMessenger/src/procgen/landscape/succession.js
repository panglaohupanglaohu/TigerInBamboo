export function growEdges(neighbors, seed, eligible, rounds = 2) {
  if (!Array.isArray(neighbors) || !Array.isArray(seed) || !Array.isArray(eligible)) throw new TypeError('arrays required');
  const n = seed.length;
  if (n === 0 || neighbors.length !== n || eligible.length !== n) throw new RangeError('length mismatch');
  if (!Number.isInteger(rounds) || rounds < 0 || rounds > 32) throw new RangeError('rounds 0-32');
  for (let i = 0; i < n; i++) {
    if (seed[i] !== 0 && seed[i] !== 1) throw new TypeError('seed 0/1');
    if (eligible[i] !== 0 && eligible[i] !== 1) throw new TypeError('eligible 0/1');
    const nb = neighbors[i];
    if (!Array.isArray(nb)) throw new TypeError('neighbors entry');
    const s = new Set();
    for (const j of nb) {
      if (!Number.isInteger(j) || j < 0 || j >= n || j === i || s.has(j)) throw new RangeError('bad neighbor');
      s.add(j);
    }
  }
  const cur = seed.map((v, i) => v & eligible[i]);
  for (let r = 0; r < rounds; r++) {
    const cnt = new Int32Array(n);
    for (let i = 0; i < n; i++) for (const j of neighbors[i]) if (cur[j]) cnt[i]++;
    const next = new Array(n);
    for (let i = 0; i < n; i++) next[i] = cur[i] || (eligible[i] && cnt[i] >= 2) ? 1 : 0;
    cur.splice(0, n, ...next);
  }
  return cur;
}
