import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shapeCoast } from '../src/procgen/landscape/coast-curve.js';

test('shapeCoast smooths sand points, preserves others, respects constraints', () => {
  const pts = [
    { x: 0, z: 0, kind: 'rock', locked: false },
    { x: 1, z: 5, kind: 'sand', locked: false },
    { x: 2, z: 0, kind: 'sand', locked: false },
    { x: 3, z: 5, kind: 'sand', locked: false },
    { x: 4, z: 0, kind: 'rock', locked: false },
  ];
  const frozen = JSON.parse(JSON.stringify(pts));
  const out = shapeCoast(pts, { iterations: 3, maxMove: 0.5 });

  assert.equal(out.length, pts.length);
  assert.deepEqual(pts, frozen, 'input not mutated');

  for (let i = 0; i < out.length; i++) {
    if (pts[i].kind !== 'sand' || pts[i].locked) {
      assert.equal(out[i].x, pts[i].x);
      assert.equal(out[i].z, pts[i].z);
    }
  }

  for (let i = 0; i < out.length; i++) {
    const d = Math.hypot(out[i].x - pts[i].x, out[i].z - pts[i].z);
    assert.ok(d <= 0.5 + 1e-9, `point ${i} moved ${d}`);
  }

  const spikeBefore = pts[1].z;
  const spikeAfter = out[1].z;
  assert.ok(Math.abs(spikeAfter) < Math.abs(spikeBefore), 'spike reduced');

  const closed = [
    { x: 0, z: 5, kind: 'sand', locked: false },
    { x: 1, z: 0, kind: 'sand', locked: false },
    { x: 2, z: 5, kind: 'sand', locked: false },
  ];
  const cOut = shapeCoast(closed, { closed: true });
  assert.notEqual(cOut[0].z, closed[0].z, 'closed first point smoothed');
});

test('shapeCoast keeps open endpoints and locked sand points absolutely fixed', () => {
  const pts = [
    { x: 0, z: 3, kind: 'sand', locked: false },
    { x: 1, z: 7, kind: 'sand', locked: false },
    { x: 2, z: 4, kind: 'sand', locked: true },
    { x: 3, z: 8, kind: 'sand', locked: false },
    { x: 4, z: 2, kind: 'sand', locked: false },
  ];
  const frozen = JSON.parse(JSON.stringify(pts));
  const out = shapeCoast(pts, { iterations: 3, maxMove: 0.5 });

  assert.equal(out.length, pts.length);
  assert.deepEqual(pts, frozen, 'input not mutated');

  // Open endpoints (index 0 and last) must be absolutely fixed
  assert.equal(out[0].x, pts[0].x, 'open first endpoint x unchanged');
  assert.equal(out[0].z, pts[0].z, 'open first endpoint z unchanged');
  const last = pts.length - 1;
  assert.equal(out[last].x, pts[last].x, 'open last endpoint x unchanged');
  assert.equal(out[last].z, pts[last].z, 'open last endpoint z unchanged');

  // Locked sand point (index 2) must be absolutely fixed
  assert.equal(out[2].x, pts[2].x, 'locked sand point x unchanged');
  assert.equal(out[2].z, pts[2].z, 'locked sand point z unchanged');

  // Non-locked interior sand points should still respect maxMove
  for (let i = 0; i < out.length; i++) {
    if ((i === 0 || i === last) || pts[i].locked) continue;
    const d = Math.hypot(out[i].x - pts[i].x, out[i].z - pts[i].z);
    assert.ok(d <= 0.5 + 1e-9, `point ${i} moved ${d}`);
  }

  // Spike at index 3 should be reduced
  const spikeBefore = pts[3].z;
  const spikeAfter = out[3].z;
  assert.ok(Math.abs(spikeAfter) < Math.abs(spikeBefore), 'spike reduced');
});