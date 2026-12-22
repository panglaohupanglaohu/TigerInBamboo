import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockedViews } from '../src/procgen/landscape/view-corridor.js';

test('parallel axis view blocked by nearest building', () => {
  const views = [{ from: { x: 0, y: 0, z: 0 }, to: { x: 10, y: 0, z: 0 } }];
  const buildings = [
    { id: 'far', min: { x: 7, y: -1, z: -1 }, max: { x: 9, y: 1, z: 1 } },
    { id: 'near', min: { x: 3, y: -1, z: -1 }, max: { x: 5, y: 1, z: 1 } },
  ];
  assert.deepEqual(blockedViews(views, buildings), ['near']);
});

test('reversed building order still selects nearest', () => {
  const views = [{ from: { x: 0, y: 0, z: 0 }, to: { x: 10, y: 0, z: 0 } }];
  const buildings = [
    { id: 'near', min: { x: 3, y: -1, z: -1 }, max: { x: 5, y: 1, z: 1 } },
    { id: 'far', min: { x: 7, y: -1, z: -1 }, max: { x: 9, y: 1, z: 1 } },
  ];
  assert.deepEqual(blockedViews(views, buildings), ['near']);
});

test('low building and behind-target building do not block', () => {
  const views = [{ from: { x: 0, y: 5, z: 0 }, to: { x: 10, y: 5, z: 0 } }];
  const buildings = [
    { id: 'low', min: { x: 4, y: -1, z: -1 }, max: { x: 6, y: 2, z: 1 } },
    { id: 'behind', min: { x: 12, y: 0, z: -1 }, max: { x: 14, y: 10, z: 1 } },
  ];
  assert.deepEqual(blockedViews(views, buildings), [null]);
});

test('diagonal view blocked by intersecting building', () => {
  const views = [{ from: { x: 0, y: 0, z: 0 }, to: { x: 10, y: 10, z: 0 } }];
  const buildings = [
    { id: 'diag', min: { x: 4, y: 4, z: -1 }, max: { x: 6, y: 6, z: 1 } },
  ];
  assert.deepEqual(blockedViews(views, buildings), ['diag']);
});

test('id=0 is a valid building id', () => {
  const views = [{ from: { x: 0, y: 0, z: 0 }, to: { x: 10, y: 0, z: 0 } }];
  const buildings = [
    { id: 0, min: { x: 4, y: -1, z: -1 }, max: { x: 6, y: 1, z: 1 } },
  ];
  assert.deepEqual(blockedViews(views, buildings), [0]);
});
