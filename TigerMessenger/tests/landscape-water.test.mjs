import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { connectedWater } from '../src/procgen/landscape/connected-water.js';
import { shoreline } from '../src/procgen/landscape/shoreline.js';

describe('connectedWater', () => {
  const grid = { vx: [0,1,2,3,4], neighbors: [[1],[0,2],[1,3],[2,4],[3]], boundary: [1,0,0,0,1] };
  it('floods from interior seed without overflow', () => {
    const { wet, overflow } = connectedWater(grid, [1,-1,-1,0,-2], 0, 1);
    assert.deepStrictEqual(Array.from(wet), [0,1,1,0,0]);
    assert.ok(!overflow);
  });
  it('overflows from boundary seed', () => {
    const { overflow } = connectedWater(grid, [1,-1,-1,0,-2], 0, 4);
    assert.ok(overflow);
  });
  it('dry seed yields no wet vertices', () => {
    const { wet, overflow } = connectedWater(grid, [1,-1,-1,0,-2], 0, 0);
    assert.deepStrictEqual(Array.from(wet), [0,0,0,0,0]);
    assert.ok(!overflow);
  });
});

describe('shoreline', () => {
  const pos = new Float64Array([0,0,0, 1,0,0, 1,0,1, 0,0,1]);
  it('closed square loop of 5 points with no diagonal', () => {
    const { loops, closed } = shoreline(pos, [0,1,2, 0,2,3]);
    assert.ok(closed);
    assert.strictEqual(loops.length, 1);
    assert.strictEqual(loops[0].length, 5);
    for (let i = 0; i < loops[0].length - 1; i++) {
      const ax = loops[0][i].x, az = loops[0][i].z;
      const bx = loops[0][i+1].x, bz = loops[0][i+1].z;
      assert.ok(ax===bx||az===bz, 'no diagonal segment');
    }
    assert.deepStrictEqual(loops[0][0], loops[0][4]);
  });
  it('empty face is not closed', () => {
    const { closed } = shoreline(pos, []);
    assert.ok(!closed);
  });
  it('two triangles sharing only one vertex form a fork, not closed', () => {
    const p2 = new Float64Array([0,0,0, 1,0,0, 0,0,1, -1,0,0, 0,0,-1]);
    const { closed } = shoreline(p2, [0,1,2, 0,3,4]);
    assert.ok(!closed);
  });
});