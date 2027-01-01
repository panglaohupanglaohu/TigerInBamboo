import assert from 'node:assert/strict';
import {buildQuadGrid,buildMixedGrid} from '../src/core/grid.js';
import {decorateCells} from '../src/core/spatial.js';
import {World} from '../src/core/world.js';
import {WFCLandBuilder,landscapes} from '../src/terrain/WFCLandBuilder.js';
import {buildNav} from '../src/world/navgraph.js';
import {softCorners} from '../src/terrain/soft-tops.js';
let cases=0;
for(const grid of [buildQuadGrid(),buildMixedGrid()]){
 const w=new World(decorateCells(grid));
 for(const plan in landscapes)for(const seed of [0,7,11,31,128]){
  const options={plan,seed};
  const stats=WFCLandBuilder(w,options);
  const prev=w.snapshot();
  assert(stats.decisions>0 && stats.removed>0 && stats.sand>0);
  assert.equal(stats.rivers,landscapes[plan][2]);
  assert(stats.peak<=landscapes[plan][1]);
  WFCLandBuilder(w,options);
  assert.deepEqual(w.snapshot(),prev);
  const {flowTo}=w.riverFlow;
  for(const c of w.cells){
   if(c.edgeNeighbors.includes(-1))assert.equal(w.top(c),0);
   if(!w.river[c.id])continue;
   const j=flowTo[c.id];
   assert(c.edgeNeighbors.includes(j));
   assert(w.ground(c)>=w.ground(w.cells[j]));
   const visited=new Set();
   let i=c.id;
   while(w.river[i]){assert(!visited.has(i));visited.add(i);i=flowTo[i];}
   assert.equal(w.ground(w.cells[i]),0);
  }
  const nav=buildNav(w);
  assert.equal(nav.stairs.length,0);
  let slopes=0;
  for(const c of w.cells)for(const j of c.edgeNeighbors){
   if(j<0||!nav.walk[c.id]||!nav.walk[j]||w.river[j]||w.river[c.id])continue;
   if(Math.abs(w.ground(c)-w.ground(w.cells[j]))!==1)continue;
   assert(Number.isFinite(nav.cost(c,w.cells[j])));slopes++;
  }
  assert(slopes>0);
  const soft=softCorners(w);
  for(const c of w.cells)for(const p of c.pts){
   const y=soft.y(c.id,p.id);
   if(y!==undefined)assert(Number.isFinite(y)&&y>0);
  }
  for(const [vid,ids] of w.grid.vertexCells){
   if(!ids.some(i=>!w.ground(w.cells[i])))continue;
   const dry=ids.filter(i=>w.ground(w.cells[i]));
   if(!dry.every(i=>soft.plain[i] && w.ground(w.cells[i])<=2))continue;
   if(dry.some(i=>w.ground(w.cells[i])===1)&&dry.some(i=>w.ground(w.cells[i])===2))
    for(const i of dry)assert.equal(soft.y(i,vid),.5);
  }
  cases++;
 }
}
console.log('PASS',cases,'landscapes');

import {buildSettlementLand} from '../src/terrain/WFCLandBuilder.js';
const cols=96,rows=72,mask=new Int8Array(cols*rows);
for(let i=0;i<mask.length;i++){
 const x=i%cols,z=Math.floor(i/cols);
 if(Math.abs(x-48)<5)mask[i]=-1;
 else if(Math.abs(x-48)<27&&Math.abs(z-36)<17)mask[i]=1;
}
const build=()=>buildSettlementLand({cols,rows,mask,seed:731,reach:16});
const {heights,decisions}=build();
assert(decisions>0 && Math.max(...heights)>2);
assert.deepEqual(build().heights,heights);
for(let i=0;i<heights.length;i++){
 if(mask[i]<0)assert(heights[i]<0);
 if(mask[i]>0)assert.equal(heights[i],1);
 assert(Number.isFinite(heights[i]));
}
console.log('PASS settlement foundations and river corridor');
