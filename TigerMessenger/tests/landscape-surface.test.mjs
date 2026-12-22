import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { indexSurface } from '../src/procgen/landscape/surface-index.js';
import { locate, heightAt } from '../src/procgen/landscape/locate.js';

const R = 1, vx = [0], vz = [0];
for (let i = 0; i < 6; i++) {
  const a = Math.PI / 3 * i;
  vx.push(R * Math.cos(a)); vz.push(R * Math.sin(a));
}
const faces = [];
for (let i = 0; i < 6; i++) faces.push({ id: faces.length, v0: 0, v1: i + 1, v2: ((i + 1) % 6) + 1 });
const grid = indexSurface({ vx, vz, faces, res: 2 });

describe('surface-index', () => {
  it('center has 6 mutual neighbors', () => {
    for (let i = 1; i <= 6; i++) {
      assert(grid.neighbors[0].includes(i));
      assert(grid.neighbors[i].includes(0));
    }
  });
  it('boundary excludes center', () => {
    assert.equal(grid.boundary[0], 0);
  });
});

describe('locate', () => {
  it('face centroids locate correctly with ~1/3 weights', () => {
    for (const f of faces) {
      const cx = (vx[f.v0] + vx[f.v1] + vx[f.v2]) / 3;
      const cz = (vz[f.v0] + vz[f.v1] + vz[f.v2]) / 3;
      const loc = locate(grid, cx, cz);
      assert(loc && Math.abs(loc.u - 1/3) < 0.01 && Math.abs(loc.v - 1/3) < 0.01 && Math.abs(loc.w - 1/3) < 0.01);
    }
  });
  it('face centroids return fi equal to face id', () => {
    for (const f of faces) {
      const cx = (vx[f.v0] + vx[f.v1] + vx[f.v2]) / 3;
      const cz = (vz[f.v0] + vz[f.v1] + vz[f.v2]) / 3;
      const loc = locate(grid, cx, cz);
      assert(loc && loc.fi === f.id);
    }
  });
  it('outside returns null', () => {
    assert.equal(locate(grid, 99, 99), null);
  });
});

describe('heightAt', () => {
  it('linear plane interpolation', () => {
    const h = vx.map((x, i) => x + vz[i]);
    const loc = locate(grid, 0.5, 0);
    assert(Math.abs(heightAt(grid, 0.5, 0, h) - 0.5) < 0.01);
  });
  it('outside returns NaN', () => {
    assert(isNaN(heightAt(grid, 99, 99, [0])));
  });
});

describe('non-manifold rejection', () => {
  it('throws on shared edge >2 faces', () => {
    const bad = [
      { id: 0, v0: 0, v1: 1, v2: 2 },
      { id: 1, v0: 0, v1: 1, v2: 3 },
      { id: 2, v0: 0, v1: 1, v2: 4 }
    ];
    const bvx = [0, 1, 0, -1, 0.5, 0.5];
    const bvz = [0, 0, 1, 1, -1, 1];
    assert.throws(() => indexSurface({ vx: bvx, vz: bvz, faces: bad, res: 1 }), /non-manifold/);
  });
});