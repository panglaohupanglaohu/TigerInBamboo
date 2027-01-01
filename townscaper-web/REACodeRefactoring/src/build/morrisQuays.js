import {WFCBuildingBuilder} from './WFCBuildingBuilder.js';

// Glimmer's three proposals, validated against actual shared edges before painting.
function connected(cols){
 const open=new Map(cols.filter(c=>c.level===1).map(c=>[c.cell.id,c.cell]));
 const queue=[open.values().next().value];
 if(!queue[0])return false;
 open.delete(queue[0].id);
 for(const c of queue)for(const id of c.edgeNeighbors){
   if(open.has(id)){queue.push(open.get(id));open.delete(id);}
 }
 return !open.size;
}
export function seedMorrisQuays(world,allowed){
 if(world.solid.some(Boolean))return {count:0,skipped:true};
 let best=null;
 for(const [seed,x] of [[11,5.5],[23,5.7],[37,5.9]]){
   const {columns,shapes}=WFCBuildingBuilder({recipe:'morris',seed,plots:[[-x,0],[x,0]],grid:world.grid,allowed});
   if(!Object.values(shapes).every(Boolean)||!connected(columns))continue;
   const homes=columns.filter(c=>c.level>1).length;
   const score=new Set(columns.map(c=>c.color)).size*5+new Set(columns.map(c=>c.level)).size*5
     -Math.abs(homes/columns.length-.29)*100-columns.length*.01;
   if(!best||score>best.score)best={seed,score,columns,shapes};
 }
 if(!best)return {count:0};
 for(const c of best.columns){
   if(c.gate){world.fill(c.cell,1);world.setSolid(c.cell,3,true);}
   else world.fill(c.cell,c.level);
   world.color[c.cell.id]=c.color;
 }
 return {seed:best.seed,shapes:best.shapes,count:best.columns.length};
}
