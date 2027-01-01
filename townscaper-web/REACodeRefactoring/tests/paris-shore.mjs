import assert from 'node:assert/strict';
import {GRIDS,PARIS_GRIDS} from '../src/core/builderGrids.js';
import {decorateCells} from '../src/core/spatial.js';
import {World} from '../src/core/world.js';
import {sharedRelax} from '../src/core/sharedRelax.js';
import {WFCLandBuilder} from '../src/terrain/WFCLandBuilder.js';
import {shapeTerrain} from '../src/terrain/shape.js';
import chart from '../src/terrain/parisChart.js';

// Measure against independent half-grid transitions of main's sampled wet/dry mask.
const bank=[];
function wet(x,z){return !chart.rows[z]?.[x]||Math.abs(z-75-chart.banks[x])<7.1;}
for(let z=1;z<chart.rows.length;z++)for(let x=1;x<chart.banks.length;x++){
 for(const [dx,dz] of [[-1,0],[0,-1]])if(wet(x,z)!==wet(x+dx,z+dz))bank.push([x-98+dx/2,z-75+dz/2]);
}
for(const [id,def] of Object.entries({...GRIDS,...PARIS_GRIDS}))for(const strength of [0,.82,1]){
 const grid=decorateCells(def.build());sharedRelax(grid)(strength);
 const w=new World(grid);WFCLandBuilder(w,{plan:'paris',seed:7});
 const site=w.parisSite,k=site.scale,points=new Set();
 for(const c of w.cells)if(w.ground(c))c.edgeNeighbors.forEach((j,i)=>{
   if(j>=0&&!w.top(w.cells[j])){points.add(c.pts[i]);points.add(c.pts[(i+1)%c.n]);}
 });
 const error=shape=>{
   let sum=0;
   for(const p of points){
     const [x,z]=shape.at(p,1);
     let best=Infinity;
     for(const [a,b] of bank)best=Math.min(best,(a-x*k)**2+(b+z*k)**2);
     sum+=Math.sqrt(best);
   }
   return sum/points.size;
 };
 w.parisSite=null;
 const before=error(shapeTerrain(w));
 w.parisSite=site;
 const shape=shapeTerrain(w),after=error(shape);
 console.log(id,strength,points.size,before.toFixed(3),after.toFixed(3));
 assert.ok(after<before);
 for(const c of w.cells)if(w.ground(c)){
   const ring=c.pts.map(p=>shape.at(p,1));
   const area=ring.reduce((s,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return s+x*v-u*z;},0);
   const raw=c.pts.reduce((s,p,i)=>{const q=c.pts[(i+1)%c.n];return s+p.x*q.z-q.x*p.z;},0);
   assert.ok(area*raw>0);
 }
}
