import { solveWfc } from '../wfc/solver.js';
import { BitSet } from '../core/bitSet.js';

export function collapse({ neighbors, domains, allowed, seed = 1, maxBacktrack = 32 }) {
  const cellCount = domains.length;

  if (cellCount === 0) {
    return { ok: false, values: null, reason: 'empty domain set' };
  }

  for (let i = 0; i < cellCount; i++) {
    if (!Array.isArray(domains[i]) || domains[i].length === 0) {
      return { ok: false, values: null, reason: `cell ${i} has empty domain` };
    }
  }

  const variantSet = new Set();
  for (let i = 0; i < cellCount; i++) {
    for (const v of domains[i]) {
      variantSet.add(v);
    }
  }
  const variants = Array.from(variantSet).sort();
  const typeIndex = new Map();
  for (let t = 0; t < variants.length; t++) {
    typeIndex.set(variants[t], t);
  }

  const typeCount = variants.length;

  const compiled = {
    variants: variants.map((key) => ({ key, weight: 1 }))
  };

  const compatRaw = {};
  if (allowed && typeof allowed === 'object') {
    for (const k of Object.keys(allowed)) {
      compatRaw[k] = new Set(allowed[k]);
    }
  }

  function areCompatible(a, b) {
    const setA = compatRaw[a];
    if (!setA || !setA.has(b)) return false;
    const setB = compatRaw[b];
    if (!setB || !setB.has(a)) return false;
    return true;
  }

  const table = { compatible: { near: [] } };
  for (let t = 0; t < typeCount; t++) {
    const bs = new BitSet(typeCount, false);
    for (let u = 0; u < typeCount; u++) {
      if (areCompatible(variants[t], variants[u])) {
        bs.set(u);
      }
    }
    table.compatible.near.push(bs);
  }

  const pins = [];
  for (let i = 0; i < cellCount; i++) {
    if (domains[i].length === 1) {
      pins.push({ cell: i, variant: typeIndex.get(domains[i][0]) });
    }
  }

  const bans = [];
  for (let i = 0; i < cellCount; i++) {
    const domainSet = new Set(domains[i]);
    for (let t = 0; t < typeCount; t++) {
      if (!domainSet.has(variants[t])) {
        bans.push({ cell: i, variant: t });
      }
    }
  }

  // Fix 1: neighbors is already adjacency list — neighbors[i] is array of neighbor indices for cell i.
  const adjList = neighbors;

  const graph = {
    cellCount,
    cells() {
      return Array.from({ length: cellCount }, (_, i) => ({ id: i, index: i }));
    },
    neighborsOf(i) {
      return adjList[i].map((to) => ({ to, direction: 'near' }));
    }
  };

  const result = solveWfc({ graph, compiled, table, seed, pins, bans, maxBacktrack });

  if (!result || !result.ok || !result.assignment) {
    return { ok: false, values: null, reason: (result && result.reason) || 'solver failed' };
  }

  // Fix 2: assignment is Int32Array — convert to plain Array before .map()
  const assignment = Array.from(result.assignment);

  for (let i = 0; i < cellCount; i++) {
    if (typeof assignment[i] !== 'number' || assignment[i] < 0 || assignment[i] >= typeCount) {
      return { ok: false, values: null, reason: `cell ${i} has invalid assignment` };
    }
    const assignedVariant = variants[assignment[i]];
    if (!domains[i].includes(assignedVariant)) {
      return { ok: false, values: null, reason: `cell ${i} assigned variant outside domain` };
    }
  }

  for (let i = 0; i < cellCount; i++) {
    for (const j of adjList[i]) {
      if (!areCompatible(variants[assignment[i]], variants[assignment[j]])) {
        return { ok: false, values: null, reason: `incompatible adjacency ${i}-${j}` };
      }
    }
  }

  const values = assignment.map((idx) => variants[idx]);
  return { ok: true, values, reason: 'ok' };
}
