import { locate } from './locate.js';
import { hexAt, hexCenter } from './hex.js';

export function createAddressMap(grid, heights, opts) {
  const { plotSize, voxelSize, hexSize, ox = 0, oy = 0, oz = 0 } = opts;
  if (![plotSize, voxelSize, hexSize].every(v => Number.isFinite(v) && v > 0)) return null;
  if (![ox, oy, oz].every(Number.isFinite)) return null;

  const faces = grid.faces;
  const vx = grid.vx, vz = grid.vz;

  function stableFloor(t) {
    const nearest = Math.round(t);
    if (Math.abs(t - nearest) < 1e-10) return nearest === 0 ? 0 : nearest;
    return Math.floor(t);
  }

  function at(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('non-finite coordinate');
    const loc = locate(grid, x, z);
    if (loc === null) return null;
    const { fi, u, v, w } = loc;
    const f = faces[fi];
    const y = heights[f.v0] * u + heights[f.v1] * v + heights[f.v2] * w;

    if (!Number.isFinite(y)) throw new RangeError('non-finite height');

    const pi = stableFloor((x - ox) / plotSize), pk = stableFloor((z - oz) / plotSize);
    const pdx = x - ox - pi * plotSize, pdz = z - oz - pk * plotSize;

    const vi = stableFloor((x - ox) / voxelSize), vj = stableFloor((y - oy) / voxelSize), vk = stableFloor((z - oz) / voxelSize);
    const vdx = x - ox - vi * voxelSize, vdy = y - oy - vj * voxelSize, vdz = z - oz - vk * voxelSize;

    if (![pi, pk, vi, vj, vk].every(Number.isSafeInteger)) throw new RangeError('non-safe-integer index');

    const h = hexAt(x, z, hexSize, ox, oz);
    const hc = hexCenter(h.q, h.r, hexSize, ox, oz);
    const hdx = x - hc.x, hdz = z - hc.z;

    return {
      x, y, z,
      face: { fi, u, v, w },
      plot: { i: pi, k: pk, dx: pdx, dz: pdz },
      voxel: { i: vi, j: vj, k: vk, dx: vdx, dy: vdy, dz: vdz },
      hex: { q: h.q, r: h.r, dx: hdx, dz: hdz }
    };
  }

  function fromPlot(p) {
    if (!p || !Number.isSafeInteger(p.i) || !Number.isSafeInteger(p.k)) return null;
    if (![p.dx, p.dz].every(Number.isFinite)) return null;
    const x = ox + p.i * plotSize + p.dx;
    const z = oz + p.k * plotSize + p.dz;
    return at(x, z);
  }

  function fromVoxel(v) {
    if (!v || !Number.isSafeInteger(v.i) || !Number.isSafeInteger(v.j) || !Number.isSafeInteger(v.k)) return null;
    if (![v.dx, v.dy, v.dz].every(Number.isFinite)) return null;
    const x = ox + v.i * voxelSize + v.dx;
    const z = oz + v.k * voxelSize + v.dz;
    const y = oy + v.j * voxelSize + v.dy;
    const r = at(x, z);
    if (r === null) return null;
    if (Math.abs(y - r.y) > 1e-7) return null;
    return r;
  }

  function fromHex(h) {
    if (!h || !Number.isSafeInteger(h.q) || !Number.isSafeInteger(h.r)) return null;
    if (![h.dx, h.dz].every(Number.isFinite)) return null;
    const c = hexCenter(h.q, h.r, hexSize, ox, oz);
    const x = c.x + h.dx;
    const z = c.z + h.dz;
    return at(x, z);
  }

  function fromFace(f) {
    if (!f || !Number.isSafeInteger(f.fi)) return null;
    if (f.fi < 0 || f.fi >= faces.length) return null;
    const { u, v, w } = f;
    if (![u, v, w].every(Number.isFinite)) return null;
    if (u < -1e-9 || v < -1e-9 || w < -1e-9) return null;
    if (Math.abs(u + v + w - 1) > 1e-9) return null;
    const face = faces[f.fi];
    const x = vx[face.v0] * u + vx[face.v1] * v + vx[face.v2] * w;
    const z = vz[face.v0] * u + vz[face.v1] * v + vz[face.v2] * w;
    return at(x, z);
  }

  return { at, fromPlot, fromVoxel, fromHex, fromFace };
}
