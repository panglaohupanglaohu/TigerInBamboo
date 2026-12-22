import { sharedMidpoint } from './shared-midpoint.js';
import { indexSurface } from './surface-index.js';

export function refine(grid, heights, locked) {
  const state = {
    vx: Array.from(grid.vx),
    vz: Array.from(grid.vz),
    heights: Array.from(heights),
    locked: Array.from(locked),
    edges: new Map()
  };

  const children = [];
  const parentFace = [];

  for (let i = 0; i < grid.faces.length; i++) {
    const f = grid.faces[i];
    const v0 = f.v0, v1 = f.v1, v2 = f.v2;

    const e01 = sharedMidpoint(v0, v1, state);
    const e12 = sharedMidpoint(v1, v2, state);
    const e20 = sharedMidpoint(v2, v0, state);

    children.push({ id: children.length, v0: v0, v1: e01, v2: e20 });
    parentFace.push(i);

    children.push({ id: children.length, v0: e01, v1: v1, v2: e12 });
    parentFace.push(i);

    children.push({ id: children.length, v0: e20, v1: e12, v2: v2 });
    parentFace.push(i);

    children.push({ id: children.length, v0: e01, v1: e12, v2: e20 });
    parentFace.push(i);
  }

  const n = state.vx.length;
  if (n > 1000000) {
    throw new RangeError('Vertex count exceeds limit of 1000000');
  }

  const outHeights = new Float64Array(state.heights);
  const outLocked = new Uint8Array(state.locked);
  const outParentFace = new Uint32Array(parentFace);

  if (outHeights.length !== n || outLocked.length !== n) {
    throw new RangeError('Property arrays must have equal length to vertex count');
  }

  return {
    grid: indexSurface({
      vx: state.vx,
      vz: state.vz,
      faces: children,
      res: grid.res / 2
    }),
    heights: outHeights,
    locked: outLocked,
    parentFace: outParentFace
  };
}
