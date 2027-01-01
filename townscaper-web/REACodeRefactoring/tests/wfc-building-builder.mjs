import assert from 'node:assert/strict';
import {parcels,solve,WFCBuildingBuilder} from '../src/build/WFCBuildingBuilder.js';
import {buildQuadGrid} from '../src/core/grid.js';
const mesh=parcels(3,71);
assert.deepEqual([...new Set(mesh.map(p=>p.pts.length))].sort(),[3,4,6]);
for(const p of mesh) for(const n of p.neighbors)assert(mesh[n].neighbors.includes(p.id));
const pair=[{id:0,neighbors:[1]},{id:1,neighbors:[0]}];
assert.equal(solve(pair,[[3],[1]],0),null);
assert.deepEqual(solve(pair,[[3],[1,2]],0),[3,2]);
const grid=buildQuadGrid({radius:28});
for (const recipe of ['morris','oldCity','apostles']){
 const run=()=>WFCBuildingBuilder({grid,recipe,plots:[[0,0]],allowed:c=>c.cx<4});
 const a=run();
 assert.deepEqual(a,run());
 assert(Object.values(a.shapes).every(n=>n>0));
 assert(a.columns.every(({cell})=>cell.cx<4));
 console.log(recipe,a.shapes);
}
import {World} from '../src/core/world.js';
import {seedMorrisQuays} from '../src/build/morrisQuays.js';
const world=new World(grid);
const result=seedMorrisQuays(world,c=>Math.hypot(c.cx,c.cz)<15);
console.log(result);
assert(result.count>0);
const before=world.solid.slice();
assert(seedMorrisQuays(world,()=>true).skipped);
assert.deepEqual(world.solid,before);
