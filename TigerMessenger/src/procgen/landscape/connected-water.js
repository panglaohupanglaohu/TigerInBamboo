// TigerMessenger/src/procgen/landscape/connected-water.js

/**
 * Flood-fill connected water from a seed vertex.
 * Traverses only via neighbors (no face scan).
 * Overflow when a wet vertex sits on the boundary.
 *
 * @param {{vx:number[],vz:number[],faces:Array,neighbors:number[][],boundary:number[]}} grid
 * @param {Float64Array|number[]} heights  – one height per vertex
 * @param {number} level                   – water level (strictly-greater-than check)
 * @param {number} seedVertex              – index of the seed vertex
 * @returns {{wet:Uint8Array,overflow:boolean}}
 */
export function connectedWater(grid, heights, level, seedVertex) {
  const n = grid.vx.length;
  const wet = new Uint8Array(n);
  if (seedVertex < 0 || seedVertex >= n || !(heights[seedVertex] < level)) {
    return { wet, overflow: false };
  }
  let overflow = false;
  const queue = [seedVertex];
  wet[seedVertex] = 1;
  if (grid.boundary[seedVertex]) overflow = true;
  for (let head = 0; head < queue.length; head++) {
    for (const nb of grid.neighbors[queue[head]]) {
      if (!wet[nb] && heights[nb] < level) {
        wet[nb] = 1;
        queue.push(nb);
        if (grid.boundary[nb]) overflow = true;
      }
    }
  }
  return { wet, overflow };
}
