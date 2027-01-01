/**
 * smoothcliff.js — gray island with smooth cliff walls, not quantized terraces.
 *
 * Post 832633189277409280 (2017-02-17):
 *   "aimed for the Iron Islands ended up in Gotland"
 * Frames: gray-white untextured island, cliff faces that curve and shade
 * smoothly, grass tufts, gable houses, a white foam ring at the waterline.
 *
 * terracecliff.js quantizes the same kind of height field into stacked
 * plateaus. That is the opposite of this clip: here the height stays
 * continuous, cliff faces are steep but unstepped, and lighting uses shared
 * vertex normals so a wall reads as one smooth surface.
 */

import { CFG } from './terracecliff.js';

const GRAY = [0.70, 0.71, 0.73];
const GRAY_DARK = [0.48, 0.50, 0.53];

const H = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) * 1274126177 | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Continuous height field with steep but unstepped cliffs.
 * Plateaus stay continuous; drops use a smooth sigmoid so the wall is
 * steep and smoothly shaded, never a stack of terrace treads.
 */
export function fieldGray(n = CFG.N) {
  const h = [];
  const plateaus = [
    { x: 0.50, y: 0.48, r: 0.34, z: 3.4 },
    { x: 0.30, y: 0.62, r: 0.20, z: 2.2 },
    { x: 0.68, y: 0.36, r: 0.18, z: 1.7 },
  ];
  for (let y = 0; y < n; y++) {
    h.push([]);
    for (let x = 0; x < n; x++) {
      const u = x / (n - 1), v = y / (n - 1);
      const cx = (u - 0.5) * 2, cy = (v - 0.5) * 2;
      const island = 1 - smoothstep(0.72, 0.98, Math.hypot(cx, cy * 1.04));
      let z = 0.42;
      for (const p of plateaus) {
        const d = Math.hypot(u - p.x, v - p.y);
        // narrow transition = steep cliff; smoothstep keeps it unstepped
        z = Math.max(z, p.z * (1 - smoothstep(p.r, p.r + 0.055, d)));
      }
      z += (H(x, y) - 0.5) * 0.06;
      h[y].push(island < 0.02 ? -0.4 : z * island);
    }
  }
  return h;
}

function heightAt(h, x, y, water) {
  const n = h.length;
  if (x < 0 || y < 0 || x >= n || y >= n) return water - 1;
  return h[y][x];
}

/**
 * Build an indexed triangle mesh. Vertices are shared, so
 * computeVertexNormals() yields smooth cliff shading.
 */
export function buildSmoothCliffMesh(h = fieldGray(), { water = CFG.WATER } = {}) {
  const n = h.length;
  const positions = [];
  const colors = [];
  const index = [];
  const vid = (x, y) => y * n + x;

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const z = h[y][x];
      positions.push(x, Math.max(z, water - 0.15), y);
      const land = z > water;
      const c = land ? GRAY : GRAY_DARK;
      colors.push(c[0], c[1], c[2]);
    }
  }

  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const a = vid(x, y), b = vid(x + 1, y), c = vid(x + 1, y + 1), d = vid(x, y + 1);
      const ha = h[y][x], hb = h[y][x + 1], hc = h[y + 1][x + 1], hd = h[y + 1][x];
      if (Math.max(ha, hb, hc, hd) <= water) continue;
      // From above, a→b→c is clockwise, so the top would be culled.
      // Reverse so the plateau faces the camera.
      index.push(a, c, b, a, d, c);
    }
  }

  return { positions, colors, index, n, water };
}

/** Foam samples: land cells whose neighbour is water. */
export function foamRing(h, water = CFG.WATER) {
  const n = h.length;
  const pts = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (h[y][x] <= water) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (heightAt(h, x + dx, y + dy, water) <= water) {
          pts.push({ x: x + dx * 0.5, z: y + dy * 0.5 });
          break;
        }
      }
    }
  }
  return pts;
}

/** Flat-enough land cells for a gable house. */
export function housePads(h, water = CFG.WATER) {
  const n = h.length;
  const pads = [];
  for (let y = 2; y < n - 2; y++) {
    for (let x = 2; x < n - 2; x++) {
      const z = h[y][x];
      if (z <= water + 0.35) continue;
      let g = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        g = Math.max(g, Math.abs(z - heightAt(h, x + dx, y + dy, water)));
      }
      if (g < 0.16 && z > water + 0.8) pads.push({ x, z: y, h: z, g });
    }
  }
  pads.sort((a, b) => a.g - b.g);
  const picked = [];
  for (const p of pads) {
    if (picked.length >= 5) break;
    if (picked.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6)) continue;
    picked.push(p);
  }
  return picked;
}

/** Grass tufts on moderate slopes, matching the gray-island frames. */
export function grassTufts(h, water = CFG.WATER) {
  const n = h.length;
  const tufts = [];
  for (let y = 1; y < n - 1; y++) {
    for (let x = 1; x < n - 1; x++) {
      const z = h[y][x];
      if (z <= water + 0.08) continue;
      let g = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        g = Math.max(g, Math.abs(z - heightAt(h, x + dx, y + dy, water)));
      }
      if (g > 0.04 && g < 0.85 && ((x * 13 + y * 7) % 4 === 0)) {
        tufts.push({ x, z: y, h: z });
      }
    }
  }
  return tufts;
}

/**
 * Quantify "smooth cliff" vs terrace:
 * unique land heights, and the share of land cells whose 4-neighbour drop
 * sits on a single terrace step.
 */
export function measureSmooth(h = fieldGray(), water = CFG.WATER) {
  const n = h.length;
  const uniq = new Set();
  let land = 0, stepped = 0, steep = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const z = h[y][x];
      if (z <= water) continue;
      land++;
      uniq.add(z.toFixed(3));
      let g = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        g = Math.max(g, Math.abs(z - heightAt(h, x + dx, y + dy, water)));
      }
      if (g >= CFG.STEP * 0.9) stepped++;
      if (g >= 0.28) steep++;
    }
  }
  return {
    land,
    uniqueHeights: uniq.size,
    steppedPct: +((stepped / (land || 1)) * 100).toFixed(1),
    steepPct: +((steep / (land || 1)) * 100).toFixed(1),
    foam: foamRing(h, water).length,
    houses: housePads(h, water).length,
    tufts: grassTufts(h, water).length,
  };
}
