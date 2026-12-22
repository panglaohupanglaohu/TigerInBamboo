import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runoff } from '../src/procgen/landscape/runoff.js';

const mkGrid = () => ({ vx: [0,1,2,3,4], vz: [0,0,0,0,0], neighbors: [[1],[0,2],[1,3],[2,4],[3]], boundary: [1,0,0,0,1] });
const clone = (h) => Float64Array.from(h);

describe('runoff', () => {
  it('basic downhill flow and flux conservation at outlets', () => {
    const g = mkGrid(), h = clone([0,1,2,1,0]);
    const r = runoff(g, h, 1);
    assert.deepEqual(Array.from(r.next), [-1,0,1,4,-1]);
    assert.deepEqual(Array.from(r.flux), [3,2,1,1,2]);
    assert.equal(r.outlets.reduce((s,i)=>s+r.flux[i],0), 5);
    assert.ok(r.outlets.includes(0) && r.outlets.includes(4));
  });

  it('elevation change redirects midpoint flow', () => {
    const g = mkGrid(), h = clone([0,1.5,2,1,0]);
    const r = runoff(g, h, 1);
    assert.equal(r.next[2], 3);
  });

  it('depression accumulates water and conserves at sinks', () => {
    const g = mkGrid(), h = clone([0,2,-1,2,0]);
    const r = runoff(g, h, [1,2,3,4,5]);
    assert.ok(r.sinks.includes(2));
    assert.equal(r.flux[2], 9);
    assert.equal(
      r.sinks.reduce((s,i)=>s+r.flux[i],0) + r.outlets.reduce((s,i)=>s+r.flux[i],0),
      15
    );
  });

  it('non-uniform distance, immutability, and input validation', () => {
    const g = mkGrid(), h = clone([0,1,2,1,0]);
    runoff(g, h, 1);
    assert.deepEqual(Array.from(h), [0,1,2,1,0]);
    assert.throws(() => runoff(g, h, -1));
    assert.throws(() => runoff(g, clone([NaN,1,2,1,0]), 1));

    const g2 = { vx: [0,1,3,4,5], vz: [0,0,0,0,0], neighbors: [[1],[0,2],[1,3],[2,4],[3]], boundary: [1,0,0,0,1] };
    const h2 = clone([0,1,2,1,0]);
    const r2 = runoff(g2, h2, 1);
    assert.equal(r2.next[2], 3);
  });
});
